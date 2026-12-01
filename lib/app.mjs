import {authenticatedUser, authRoute, requireRole} from './auth.mjs';
const CAMERAS = ['lpr-gate-01', 'mock-gate-01', 'laptop-webcam', 'image-test', 'sample-plate'];
const encoder = new TextEncoder();
export const SECURITY = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store', 'X-Frame-Options': 'SAMEORIGIN',
  'Cross-Origin-Opener-Policy':'same-origin', 'Cross-Origin-Embedder-Policy':'require-corp', 'Cross-Origin-Resource-Policy':'same-origin',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'"
};
export function assetSecurity(path){
  if(path==='/vendor/alpr/alpr-worker.js')return {...SECURITY,'Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self' blob:; base-uri 'none'"};
  if(path!=='/vendor/paddle/plate-worker.js')return SECURITY;
  // OpenCV's embind runtime generates JavaScript invokers. Permit that only in
  // this dedicated OCR worker, with no DOM and no external network destinations.
  return {...SECURITY,'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self' data:; worker-src 'self'; base-uri 'none'"};
}
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
function json(value, status = 200) { return new Response(JSON.stringify(value), { status, headers: { ...SECURITY, 'Content-Type': 'application/json; charset=utf-8' } }); }
async function digest(value) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function matches(a, b) { const x = await digest(a), y = await digest(b); let diff = 0; for (let i=0;i<x.length;i++) diff |= x.charCodeAt(i)^y.charCodeAt(i); return diff === 0; }
async function body(req) {
  if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) fail(415, 'Use Content-Type: application/json.');
  if (Number(req.headers.get('content-length')) > 16384) fail(413, 'Payload exceeds 16 KiB.');
  const reader = req.body?.getReader(); if (!reader) fail(400, 'A JSON object is required.');
  let bytes=0, chunks=[];
  while (true) { const {value,done}=await reader.read(); if(done)break; bytes+=value.length; if(bytes>16384){await reader.cancel(); fail(413,'Payload exceeds 16 KiB.');} chunks.push(value); }
  let value; try { value=JSON.parse(new TextDecoder().decode(Uint8Array.from(chunks.flatMap(x=>[...x])))); } catch { fail(400,'Invalid JSON.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(400, 'A JSON object is required.');
  return value;
}
export function normalizePlate(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^[a-zA-Z0-9 -]{1,16}$/.test(value)) fail(400, 'Plate must contain 1–16 letters, numbers, spaces or hyphens.');
  const plate = value.toUpperCase().replace(/[ -]/g, '');
  if (!plate) fail(400, 'Plate cannot be empty.'); return plate;
}
export async function storeEvent(db, input, simulated = false, provenance = {}) {
  if (typeof input.eventId !== 'string' || !/^[A-Za-z0-9_.:-]{1,100}$/.test(input.eventId)) fail(400, 'A stable eventId is required (up to 100 characters).');
  if (!CAMERAS.includes(input.cameraId)) fail(400, 'Unknown cameraId.');
  if (!['entry','exit'].includes(input.direction)) fail(400, 'direction must be entry or exit.');
  if (typeof input.occurredAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(input.occurredAt) || !Number.isFinite(Date.parse(input.occurredAt))) fail(400, 'occurredAt must be an ISO 8601 timestamp with timezone.');
  const parts=input.occurredAt.slice(0,19).split(/[-T:]/).map(Number);
  const calendar=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
  if(calendar.getUTCFullYear()!==parts[0]||calendar.getUTCMonth()!==parts[1]-1||calendar.getUTCDate()!==parts[2]||parts[3]>23||parts[4]>59||parts[5]>59) fail(400,'occurredAt contains an invalid calendar date or time.');
  const occurredAt = new Date(input.occurredAt).toISOString();
  if (Date.parse(occurredAt) > Date.now()+300000) fail(400, 'Event timestamp is more than five minutes in the future.');
  if (typeof input.confidence !== 'number' || !Number.isFinite(input.confidence) || input.confidence<0 || input.confidence>1) fail(400, 'confidence must be a number between 0 and 1.');
  const plate = normalizePlate(input.plate);
  const sourceKind=provenance.sourceKind || (simulated?'simulated':'external-unverified');
  const ocrText=provenance.ocrText??null, recognizedPlate=provenance.recognizedPlate??null;
  const plateEdited=sourceKind.endsWith('-poc')&&recognizedPlate!==plate?1:0;
  const sameProvenance=e=>(e.source_kind==='legacy'||(e.source_kind===sourceKind&&e.ocr_text===ocrText&&e.recognized_plate===recognizedPlate&&e.plate_edited===plateEdited));
  const fingerprint = await digest(JSON.stringify([input.cameraId, occurredAt, plate, input.direction, simulated]));
  const existing = await db.prepare('SELECT * FROM events WHERE camera_id=? AND external_id=?').bind(input.cameraId, input.eventId).first();
  if (existing) {
    if (existing.fingerprint !== fingerprint || existing.confidence !== input.confidence || !sameProvenance(existing)) fail(409, 'eventId already exists with different content.');
    return { duplicate: true, event: existing };
  }
  const vehicle = plate ? await db.prepare('SELECT * FROM vehicles WHERE plate=?').bind(plate).first() : null;
  const event = { id: crypto.randomUUID(), camera_id: input.cameraId, external_id: input.eventId, fingerprint, plate, direction: input.direction, occurred_at: occurredAt, received_at: new Date().toISOString(), confidence: input.confidence, vehicle_name: vehicle?.name ?? null, category: vehicle?.category ?? null, is_unknown: vehicle ? 0 : 1, is_simulated: simulated ? 1 : 0, acknowledged_at: null };
  Object.assign(event,{source_kind:sourceKind,ocr_text:ocrText,recognized_plate:recognizedPlate,plate_edited:plateEdited});
  const keys = Object.keys(event);
  const result = await db.prepare(`INSERT INTO events (${keys.join(',')}) VALUES (${keys.map(()=>'?').join(',')}) ON CONFLICT DO NOTHING`).bind(...Object.values(event)).run();
  if (!result.meta.changes) {
    const saved = await db.prepare('SELECT * FROM events WHERE (camera_id=? AND external_id=?) OR fingerprint=? ORDER BY CASE WHEN external_id=? THEN 0 ELSE 1 END LIMIT 1').bind(input.cameraId,input.eventId,fingerprint,input.eventId).first();
    if (!saved || saved.fingerprint!==fingerprint || saved.confidence!==input.confidence || !sameProvenance(saved)) fail(409,'Event conflicts with an existing record.');
    return { duplicate: true, event: saved };
  }
  return { duplicate: false, event };
}
const VEHICLES = [ ['ARS101','ARS site team','Staff'], ['ARS204','Project management','Staff'], ['CON482','Apex Civil','Contractor'], ['TRK712','Concrete supply','Delivery'], ['DLV308','Materials delivery','Delivery'], ['CON619','Electrical contractor','Contractor'] ];
export async function seedDemo(db) {
  const now = new Date().toISOString();
  await db.batch(VEHICLES.map(v=>db.prepare('INSERT INTO vehicles (plate,name,category,created_at) VALUES (?,?,?,?) ON CONFLICT DO NOTHING').bind(...v,now)));
  // Deterministic IDs and fingerprints make this operation safe to retry.
  const statements=[]; const day=new Date(); day.setUTCHours(0,0,0,0);
  for(let i=0;i<96;i++) {
    const date=new Date(day.getTime()-Math.floor(i/16)*86400000 + (6+i%12)*3600000 + (i*7%60)*60000);
    if(date.getTime()>Date.now()) date.setUTCDate(date.getUTCDate()-1);
    const unknown=i%7===0; const vehicle=VEHICLES[i%VEHICLES.length]; const plate=unknown?(i%14===0?null:['VIS932','TMP847','UNK516'][i%3]):vehicle[0];
    const direction=(i+Math.floor(i/6))%3===0?'exit':'entry', id=`demo-v0-${i}`;
    const fingerprint=await digest(JSON.stringify(['mock-gate-01',date.toISOString(),plate,direction,true]));
    statements.push(db.prepare('INSERT INTO events (id,camera_id,external_id,fingerprint,plate,direction,occurred_at,received_at,confidence,vehicle_name,category,is_unknown,is_simulated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(id,'mock-gate-01',id,fingerprint,plate,direction,date.toISOString(),now,unknown?0.83:0.97,unknown?null:vehicle[1],unknown?null:vehicle[2],unknown?1:0,1));
  }
  const result=await db.batch(statements); return { inserted: result.reduce((n,r)=>n+(r.meta.changes||0),0) };
}
function filters(url) {
  const p=url.searchParams, where=[], values=[];
  const add=(s,v)=>{where.push(s); values.push(v);};
  const q=p.get('q')?.trim(); if(q){if(q.length>100)fail(400,'Search is too long.'); const escaped=q.toUpperCase().replace(/[\\%_]/g,'\\$&');where.push("(COALESCE(plate,'UNREADABLE') LIKE ? ESCAPE '\\' OR UPPER(COALESCE(vehicle_name,'')) LIKE ? ESCAPE '\\')");values.push('%'+escaped+'%','%'+escaped+'%');}
  for(const [param,op] of [['from','>='],['to','<']]) if(p.get(param)){const value=p.get(param);if(!Number.isFinite(Date.parse(value)))fail(400,'Invalid date filter.');add(`occurred_at ${op} ?`,new Date(value).toISOString());}
  if(p.get('from')&&p.get('to')&&Date.parse(p.get('from'))>=Date.parse(p.get('to')))fail(400,'Start date must precede end date.');
  if(p.get('direction')){if(!['entry','exit'].includes(p.get('direction')))fail(400,'Invalid event filter.');add('direction=?',p.get('direction'));}
  if(p.get('vehicle')){if(!['known','unknown','Staff','Contractor','Delivery'].includes(p.get('vehicle')))fail(400,'Invalid vehicle filter.');if(['known','unknown'].includes(p.get('vehicle')))add('is_unknown=?',p.get('vehicle')==='unknown'?1:0);else add('category=?',p.get('vehicle'));}
  if(p.get('source')){const source=p.get('source');if(!['simulated','external','poc'].includes(source))fail(400,'Invalid source filter.');if(source==='poc')where.push("source_kind IN ('webcam-poc','image-poc','webcam-auto-unreviewed')");else if(source==='external')where.push("is_simulated=0 AND source_kind NOT IN ('webcam-poc','image-poc','sample-poc','webcam-auto-unreviewed')");else where.push('is_simulated=1');}
  if(p.get('alert')){if(!['open','reviewed'].includes(p.get('alert')))fail(400,'Invalid alert filter.');where.push(`is_unknown=1 AND acknowledged_at IS ${p.get('alert')==='open'?'':'NOT '}NULL`);}
  return { sql:where.length?' WHERE '+where.join(' AND '):'', values };
}
function pageNumber(raw, fallback, max) { if(raw===null)return fallback; if(!/^\d+$/.test(raw)||Number(raw)<1||Number(raw)>max)fail(400,'Invalid pagination.'); return Number(raw); }
const csvCell=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
export async function handleApi(req, env) {
  try {
    const url=new URL(req.url), path=url.pathname;
    if(path==='/api/health'&&req.method==='GET') {await env.DB.prepare('SELECT 1 AS ok').first(); return json({ok:true,version:'0.5.4',adapter:'mock + browser plate detection/OCR',cameraCompatibility:'unverified'});}
    const ingest=path==='/api/ingest/lpr';
    if(ingest) {
      if(req.method!=='POST')return json({error:'Method not allowed.'},405);
      if(!env.INGEST_API_KEY||env.INGEST_API_KEY.length<32)fail(503,'Ingest is disabled until a 32+ character INGEST_API_KEY is configured.');
      if(!await matches(req.headers.get('authorization')||'',`Bearer ${env.INGEST_API_KEY}`))fail(401,'Invalid ingest credential.');
      const input=await body(req);
      if(input.isSimulated!==undefined&&typeof input.isSimulated!=='boolean')fail(400,'isSimulated must be boolean.');
      if(!['lpr-gate-01','mock-gate-01'].includes(input.cameraId))fail(400,'Use a configured external cameraId.');
      const result=await storeEvent(env.DB,input,input.isSimulated===true);return json(result,result.duplicate?200:201);
    }
    const user=await authenticatedUser(req,env);
    if(!['GET','HEAD'].includes(req.method)) {
      if(req.headers.get('origin')!==url.origin)fail(403,'A same-origin request is required.');
      if(req.headers.get('x-ars-request')!=='dashboard')fail(403,'Missing dashboard request header.');
    }
    if(path.startsWith('/api/auth/')) {
      const result=await authRoute(req,env,user,['POST','PATCH'].includes(req.method)?await body(req):undefined);
      const response=json(result.body,result.status||200);
      for(const [key,value] of Object.entries(result.headers||{}))response.headers.set(key,value);
      return response;
    }
    requireRole(user,['admin','operator','viewer']);
    if(!['GET','HEAD'].includes(req.method))requireRole(user,path==='/api/vehicles'||path==='/api/demo/seed'?['admin']:['admin','operator']);
    if(path==='/api/auto/events'&&req.method==='POST') {
      const b=await body(req),plate=normalizePlate(b.plate);
      if(b.reviewed!==false||b.automatic!==true)fail(400,'Automatic events must be explicitly unreviewed.');
      if(!plate||plate!==normalizePlate(b.recognizedPlate)||typeof b.ocrText!=='string'||b.ocrText!==plate||typeof b.confidence!=='number'||b.confidence<.97||b.confidence>1)fail(400,'A high-confidence complete recognition is required.');
      if(!['entry','exit'].includes(b.direction))fail(400,'Invalid direction.');
      const recent=await env.DB.prepare("SELECT * FROM events WHERE camera_id='laptop-webcam' AND source_kind='webcam-auto-unreviewed' AND plate=? AND direction=? AND received_at>=? ORDER BY received_at DESC LIMIT 1").bind(plate,b.direction,new Date(Date.now()-30000).toISOString()).first();
      if(recent)return json({duplicate:true,event:recent});
      const result=await storeEvent(env.DB,{eventId:b.eventId,cameraId:'laptop-webcam',plate,direction:b.direction,occurredAt:b.occurredAt,confidence:b.confidence},false,{sourceKind:'webcam-auto-unreviewed',ocrText:b.ocrText,recognizedPlate:plate});
      return json(result,result.duplicate?200:201);
    }
    if(path==='/api/poc/events'&&req.method==='POST') {
      const b=await body(req), kinds={webcam:['laptop-webcam','webcam-poc'],image:['image-test','image-poc'],sample:['sample-plate','sample-poc']};
      if(!Object.hasOwn(kinds,b.source))fail(400,'source must be webcam, image or sample.');
      if(b.reviewed!==true)fail(400,'Review the recognized plate before saving.');
      if(typeof b.ocrText!=='string'||b.ocrText.length>500)fail(400,'ocrText must be at most 500 characters.');
      const recognizedPlate=normalizePlate(b.recognizedPlate);
      if(!normalizePlate(b.plate))fail(400,'A reviewed plate is required.');
      const [cameraId,sourceKind]=kinds[b.source];
      const result=await storeEvent(env.DB,{eventId:b.eventId,cameraId,plate:b.plate,direction:b.direction,occurredAt:b.occurredAt,confidence:b.confidence},b.source==='sample',{sourceKind,ocrText:b.ocrText,recognizedPlate});
      return json(result,result.duplicate?200:201);
    }
    if(path==='/api/events'&&req.method==='GET') {
      const f=filters(url),page=pageNumber(url.searchParams.get('page'),1,100000),size=pageNumber(url.searchParams.get('pageSize'),12,100);
      const [count, events]=await Promise.all([env.DB.prepare('SELECT COUNT(*) AS total FROM events'+f.sql).bind(...f.values).first(),env.DB.prepare('SELECT * FROM events'+f.sql+' ORDER BY occurred_at DESC,id DESC LIMIT ? OFFSET ?').bind(...f.values,size,(page-1)*size).all()]);
      return json({events:events.results,total:count.total,page,pageSize:size});
    }
    if(path==='/api/summary'&&req.method==='GET') {
      const f=filters(url);
      const summary=await env.DB.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(direction='entry'),0) AS entries, COALESCE(SUM(direction='exit'),0) AS exits, COALESCE(SUM(is_unknown),0) AS unknown, COUNT(DISTINCT CASE WHEN is_unknown=1 THEN plate END) AS unknownPlates, COALESCE(SUM(plate IS NULL),0) AS unreadable, COALESCE(SUM(is_simulated),0) AS simulated, COALESCE(SUM(is_unknown=1 AND acknowledged_at IS NULL),0) AS openAlerts, COUNT(DISTINCT plate) AS uniqueVehicles FROM events${f.sql}`).bind(...f.values).first();
      const activity=await env.DB.prepare(`SELECT substr(occurred_at,1,13)||':00:00.000Z' AS hour, SUM(direction='entry') AS entries, SUM(direction='exit') AS exits FROM events${f.sql} GROUP BY substr(occurred_at,1,13) ORDER BY hour`).bind(...f.values).all();
      const poc=await env.DB.prepare("SELECT COUNT(*) AS total FROM events"+f.sql+(f.sql?' AND ':' WHERE ')+"source_kind IN ('webcam-poc','image-poc','webcam-auto-unreviewed')").bind(...f.values).first();
      return json({...summary,poc:poc.total,activity:activity.results});
    }
    if(path==='/api/export'&&req.method==='GET') {
      const f=filters(url), count=await env.DB.prepare('SELECT COUNT(*) AS total FROM events'+f.sql).bind(...f.values).first();
      if(count.total>50000)fail(422,'Export is limited to 50,000 events. Narrow the date filters.');
      const rows=await env.DB.prepare('SELECT * FROM events'+f.sql+' ORDER BY occurred_at DESC,id DESC LIMIT 50000').bind(...f.values).all();
      const keys=['id','occurred_at','plate','direction','vehicle_name','category','is_unknown','confidence','camera_id','is_simulated','source_kind','recognized_plate','ocr_text','plate_edited','acknowledged_at'];
      const csv='\uFEFF'+[keys.map(csvCell).join(','),...rows.results.map(r=>keys.map(k=>csvCell(r[k])).join(','))].join('\r\n');
      return new Response(csv,{headers:{...SECURITY,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="ars-vehicle-events.csv"'}});
    }
    if(path==='/api/vehicles'&&req.method==='GET')return json((await env.DB.prepare('SELECT * FROM vehicles ORDER BY name').all()).results);
    if(path==='/api/vehicles'&&req.method==='POST') {
      const b=await body(req),plate=normalizePlate(b.plate); if(!plate)fail(400,'Plate is required.');
      if(typeof b.name!=='string'||b.name.trim().length<2||b.name.trim().length>80)fail(400,'Name must be 2–80 characters.');
      if(!['Staff','Contractor','Delivery'].includes(b.category))fail(400,'Choose a valid category.');
      const r=await env.DB.prepare('INSERT INTO vehicles (plate,name,category,created_at) VALUES (?,?,?,?) ON CONFLICT DO NOTHING').bind(plate,b.name.trim(),b.category,new Date().toISOString()).run();
      if(!r.meta.changes)fail(409,'That plate is already registered.');return json({plate},201);
    }
    if(path==='/api/demo/seed'&&req.method==='POST')return json(await seedDemo(env.DB));
    if(path==='/api/demo/simulate'&&req.method==='POST') {
      const b=await body(req); const input={...b,eventId:'sim-'+crypto.randomUUID(),cameraId:'mock-gate-01',occurredAt:new Date().toISOString(),confidence:0.96};
      return json(await storeEvent(env.DB,input,true),201);
    }
    const ack=path.match(/^\/api\/alerts\/([a-zA-Z0-9-]+)\/acknowledge$/);
    if(ack&&req.method==='POST') {
      const r=await env.DB.prepare('UPDATE events SET acknowledged_at=COALESCE(acknowledged_at,?) WHERE id=? AND is_unknown=1').bind(new Date().toISOString(),ack[1]).run();
      if(!r.meta.changes)fail(404,'Unknown-vehicle alert not found.');return json({ok:true});
    }
    if(path==='/api/status'&&req.method==='GET')return json({adapter:'Mock adapter + plate-first browser detection/OCR',liveIntegration:false,ingestConfigured:!!env.INGEST_API_KEY&&env.INGEST_API_KEY.length>=32,cameras:[{id:'one-camera-pilot',name:'One fixed entrance camera',status:'Hardware not purchased · adapter unverified'},{id:'laptop-webcam',name:'Laptop camera lab',status:'Local preview + reviewed OCR test events'}]});
    return json({error:'Endpoint or method not found.'},404);
  } catch(e) { if(!e.status)console.error('API failure:',e.message);return json({error:e.status?e.message:'Storage or server unavailable. Please retry.'},e.status||500); }
}
