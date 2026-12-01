'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icons={grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',history:'<path d="M3 11a9 9 0 1 1 2.6 7M3 4v7h7m2-5v6l4 2"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',car:'<path d="m5 7 2-4h10l2 4 2 3v8H3v-8l2-3Zm0 0h14M3 12h18M6 16h2m8 0h2M5 18v3m14-3v3"/>',camera:'<rect x="2" y="5" width="15" height="14" rx="3"/><path d="m17 10 5-3v10l-5-3"/><circle cx="9.5" cy="12" r="3"/>',building:'<path d="M4 21V5h10v16M14 10h6v11M2 21h20M7 8h4m-4 4h4m-4 4h4m6-3h1m-1 4h1"/>',entry:'<path d="M16 3H5v16h11M21 12H9m4-4-4 4 4 4"/>',exit:'<path d="M12 3H3v18h9M8 12h13m-4-4 4 4-4 4"/>',shield:'<path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5l8-3Zm0 5v6m0 4h.01"/>',activity:'<path d="M2 12h4l3-8 6 16 3-8h4"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',plus:'<path d="M12 4v16M4 12h16"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',reset:'<path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>',flask:'<path d="M9 3h6m-5 0v7L4 20q0 1 2 1h12q2 0 2-1l-6-10V3M8 14h8"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>'};
function icon(name){return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]||icons.car}</svg>`;}
function hydrateIcons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat();
const dateFmt=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'}),timeFmt=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const dayFmt=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'});
const state={page:'overview',number:1,pageSize:12,total:0,events:[],vehicles:[],alerts:[],generation:0,busy:false,ready:false};
const pageMeta={camera:['Camera lab','From frame to event','Test plate reading and security video with your laptop camera.'],overview:['Overview','Vehicle intelligence','A clearer view of every arrival and departure.'],events:['Event history','Every movement, recorded','Search the durable history of site vehicle events.'],alerts:['Unknown alerts','A closer look at the unknown','Review unregistered vehicles and unreadable license plates.'],vehicles:['Vehicle register','Know who’s coming through','Manage the vehicles recognized by your site.'],devices:['Cameras & API','Connected by design','A practical foundation for your future camera integration.']};
async function api(path,options={}){
  const response=await fetch(path,{...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),'X-ARS-Request':'dashboard',...options.headers}});
  const data=await response.json();if(response.status===401){state.ready=false;document.dispatchEvent(new CustomEvent('ars:sign-in-required'));}if(!response.ok)throw new Error(data.error||`Request failed (${response.status}).`);return data;
}
let toastTimer;
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,6000);}
function localDay(date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
function query(){
  const p=new URLSearchParams(), range=$('#date-range').value, now=new Date();
  if(range==='custom'){
    const from=$('#date-from').value,to=$('#date-to').value;
    if(!from||!to)throw new Error('Choose both dates for the custom date range.');
    if(from>to)throw new Error('Start date must be on or before the end date.');
    p.set('from',new Date(from+'T00:00:00').toISOString());const end=new Date(to+'T00:00:00');end.setDate(end.getDate()+1);p.set('to',end.toISOString());
  }else if(range!=='all'){
    const from=new Date(now);from.setHours(0,0,0,0);if(range!=='today')from.setDate(from.getDate()-Number(range)+1);
    const to=new Date(now);to.setHours(0,0,0,0);to.setDate(to.getDate()+1);p.set('from',from.toISOString());p.set('to',to.toISOString());
  }
  for(const [param,id]of [['q','search'],['vehicle','vehicle-filter'],['direction','event-filter'],['source','source-filter']])if($('#'+id).value)p.set(param,$('#'+id).value.trim());
  if(state.page==='alerts'){p.set('vehicle','unknown');if($('#alert-filter').value)p.set('alert',$('#alert-filter').value);}
  return p;
}
function setPage(page){
  if(!pageMeta[page])return;state.page=page;state.number=1;
  $$('.nav-item').forEach(el=>{el.classList.toggle('active',el.dataset.page===page);if(el.dataset.page===page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
  const [label,title,description]=pageMeta[page];$('#breadcrumb-current').textContent=label;$('#page-title').innerHTML=esc(title)+'<span class="title-dot">.</span>';$('#page-description').textContent=description;
  $('#monitoring-view').hidden=['vehicles','devices','camera'].includes(page);$('#camera-view').hidden=page!=='camera';document.dispatchEvent(new CustomEvent('ars:page',{detail:page}));$('#vehicles-view').hidden=page!=='vehicles';$('#devices-view').hidden=page!=='devices';$('#overview-panels').hidden=page!=='overview';$('#alert-filter-row').hidden=page!=='alerts';
  $('#events-title').textContent=page==='alerts'?'Unknown vehicle event history':'Vehicle event history';$('#events-subtitle').textContent=page==='alerts'?'Review and acknowledge alerts. Classifications are preserved.':'Search, filter and inspect every movement.';
  $('#export-button').hidden=['vehicles','devices','camera'].includes(page);$('#sidebar').classList.remove('open');
  if(page==='vehicles')loadVehicles().catch(e=>toast(e.message));else if(page==='devices')loadDevices().catch(e=>toast(e.message));
  refresh();
}
function sourceLabel(e){return ({'webcam-auto-unreviewed':'AUTO · UNREVIEWED','webcam-poc':'WEBCAM · TEST','image-poc':'PHOTO · TEST','sample-poc':'SAMPLE · SIMULATED'})[e.source_kind]||(e.is_simulated?'SIMULATED':'EXTERNAL · UNVERIFIED');}
function plateMarkup(e){return `<div class="plate-cell"><span class="vehicle-icon">${icon('car')}</span><div><strong class="plate-value">${esc(e.plate||'UNREADABLE')}</strong><span class="vehicle-sub">${esc(e.vehicle_name||'Unregistered vehicle')}</span></div></div>`;}
function renderEvents(data){
  state.events=data.events;state.total=data.total;
  $('#events-body').innerHTML=data.events.length?data.events.map(e=>`<tr><td>${plateMarkup(e)}</td><td><span class="badge ${e.direction==='entry'?'entry-badge':'exit-badge'}">${e.direction==='entry'?'↙ Entry':'↗ Exit'}</span></td><td><div class="cell-date">${esc(dateFmt.format(new Date(e.occurred_at)))}</div><div class="cell-time">${esc(timeFmt.format(new Date(e.occurred_at)))}</div></td><td><span class="badge ${e.is_unknown?'unknown-badge':'known-badge'}">${e.is_unknown?'● Unknown':esc(e.category)}</span>${state.page==='alerts'?`<div class="cell-time">${e.acknowledged_at?'Reviewed':'Needs review'}</div>`:''}</td><td><span class="badge ${e.is_simulated?'simulated':'external'}">${sourceLabel(e)}</span></td><td><button class="event-arrow" data-detail="${esc(e.id)}" aria-label="View event ${esc(e.plate||'unreadable plate')}">↗</button></td></tr>`).join(''):'<tr><td colspan="6" class="empty-state">No events match these filters.<p>Try another plate, date range or event type.</p></td></tr>';
  const start=data.total?(data.page-1)*data.pageSize+1:0,end=Math.min(data.page*data.pageSize,data.total);
  $('#results-count').textContent=`Showing ${fmt.format(start)}–${fmt.format(end)} of ${fmt.format(data.total)} events`;
  $('#page-indicator').textContent=`Page ${data.page} of ${Math.max(1,Math.ceil(data.total/data.pageSize))}`;
  $('#previous-page').disabled=data.page<=1;$('#next-page').disabled=end>=data.total;
}
function renderSummary(s,p){
  for(const key of ['entries','exits','unknown','total'])$('#metric-'+key).textContent=fmt.format(s[key]);
  $('#unknown-detail').textContent=`${s.unknownPlates} distinct unknown plates · ${s.unreadable} unreadable`;
  $('#unique-detail').textContent=`${fmt.format(s.uniqueVehicles)} distinct readable plates`;
  $('#simulated-detail').textContent=`${fmt.format(s.simulated)} simulated · ${fmt.format(s.poc||0)} POC · ${fmt.format(s.total-s.simulated-(s.poc||0))} external`;
  const range=$('#date-range');$('#chart-range').textContent=range.options[range.selectedIndex].text.toUpperCase();
  renderChart(s.activity,p);
  $('#activity-insight').textContent=s.total?`${fmt.format(s.entries)} arrivals and ${fmt.format(s.exits)} departures in the selected period.`:'No activity in the selected period.';
}
function renderChart(rows,p){
  let from=p.get('from')?new Date(p.get('from')):(rows.length?new Date(rows[0].hour):new Date());
  let to=p.get('to')?new Date(new Date(p.get('to')).getTime()-1):(rows.length?new Date(rows.at(-1).hour):new Date());
  from.setHours(0,0,0,0);to.setHours(0,0,0,0);
  const days=Math.max(1,Math.round((to-from)/86400000)+1),groupSize=Math.ceil(days/14),groups=[];
  for(let i=0;i<days;i+=groupSize){const d=new Date(from);d.setDate(from.getDate()+i);const end=new Date(d);end.setDate(d.getDate()+groupSize);groups.push({date:d,end,entries:0,exits:0});}
  for(const row of rows){const t=new Date(row.hour);const group=groups.find(g=>t>=g.date&&t<g.end);if(group){group.entries+=row.entries;group.exits+=row.exits;}}
  const max=Math.max(4,...groups.flatMap(g=>[g.entries,g.exits])),ceiling=Math.ceil(max/4)*4;
  const width=640,height=188,left=30,right=13,top=12,bottom=33,plot=height-top-bottom,step=(width-left-right)/groups.length,bw=Math.min(18,step*.23);
  let content='';
  for(let i=0;i<=4;i++){const y=top+plot-i*plot/4;content+=`<line x1="${left}" y1="${y}" x2="${width-right}" y2="${y}" stroke="#edf0e6" stroke-dasharray="3 4"/><text x="${left-9}" y="${y+3}" text-anchor="end" fill="#a0aa92" font-size="8">${ceiling*i/4}</text>`;}
  groups.forEach((g,i)=>{const x=left+step*(i+.5),label=dayFmt.format(g.date);for(const [key,offset,color]of [['entries',-bw-2,'#7d9257'],['exits',2,'#d7e2c4']]){const h=g[key]/ceiling*plot;content+=`<rect x="${x+offset}" y="${top+plot-h}" width="${bw}" height="${h}" rx="3" fill="${color}"><title>${esc(label)}${groupSize>1?' (grouped)':''}: ${g[key]} ${key}</title></rect>`;}content+=`<text x="${x}" y="${height-13}" text-anchor="middle" fill="#97a28b" font-size="8">${esc(label)}</text>`;});
  $('#activity-chart').innerHTML=`<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="presentation">${content}</svg>`;
  $('#activity-chart').setAttribute('aria-label',groups.map(g=>`${dayFmt.format(g.date)}: ${g.entries} entries, ${g.exits} exits`).join('; '));
  $('.chart-unit').textContent=groupSize===1?'Events / day':`Events / ${groupSize} days`;
}
function renderAlerts(data,total){
  state.alerts=data.events;$('#alert-count').textContent=total;$('#open-alert-number').textContent=total;$('.notification-dot').hidden=total===0;
  $('#alert-preview').innerHTML=data.events.length?data.events.map(e=>`<button class="alert-item" data-detail="${esc(e.id)}"><span class="alert-car">${icon('car')}</span><span class="alert-info"><strong>${esc(e.plate||'UNREADABLE')}</strong><small>${e.plate?'Unregistered vehicle':'Plate could not be read'} · ${sourceLabel(e)}</small></span><span class="alert-time">${esc(dayFmt.format(new Date(e.occurred_at)))}<br>${esc(new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit'}).format(new Date(e.occurred_at)))}</span></button>`).join(''):'<div class="empty-state">All caught up.<p>No open unknown-vehicle alerts.</p></div>';
}
async function refresh(){
  if(!state.ready)return;let p;try{p=query();}catch(e){$('#error-banner').textContent=e.message;$('#error-banner').hidden=false;return;}
  const generation=++state.generation;p.set('page',state.number);p.set('pageSize',state.pageSize);
  try{
    const [events,summary,alerts]=await Promise.all([api('/api/events?'+p),api('/api/summary?'+p),api('/api/events?alert=open&pageSize=3')]);
    if(generation!==state.generation)return;
    renderEvents(events);renderSummary(summary,p);renderAlerts(alerts,alerts.total);
    $('#error-banner').hidden=true;$('#sync-label').textContent='Dashboard synced to durable storage';$('#sync-dot').style.background='';$('#last-updated').textContent='Updated '+timeFmt.format(new Date())+' · refreshes every 5s';
  }catch(e){if(generation!==state.generation)return;$('#error-banner').textContent=e.message+' Displayed data may be stale.';$('#error-banner').hidden=false;$('#sync-label').textContent='Connection interrupted';$('#sync-dot').style.background='#c17c4b';}
}
async function loadVehicles(){
  state.vehicles=await api('/api/vehicles');
  $('#vehicles-body').innerHTML=state.vehicles.map(v=>`<tr><td><strong class="plate-value">${esc(v.plate)}</strong></td><td>${esc(v.name)}</td><td><span class="badge known-badge">${esc(v.category)}</span></td><td>${esc(dateFmt.format(new Date(v.created_at)))}</td></tr>`).join('')||'<tr><td colspan="4" class="empty-state">No registered vehicles.</td></tr>';
  $('#sim-known').innerHTML=state.vehicles.map(v=>`<option value="${esc(v.plate)}">${esc(v.plate)} · ${esc(v.name)}</option>`).join('');
}
async function loadDevices(){
  const s=await api('/api/status');
  $('#device-cards').innerHTML=s.cameras.map((c,i)=>`<article class="card device-card"><div class="device-visual">${icon('camera')}</div><h3>${esc(c.name)}</h3><p>${i===0?'One view for gate security and plate reading · field pilot required':'Guided plate-region OCR + local video clip test'}</p><span class="badge ${i===0?'unknown-badge':'simulated'}">${esc(c.status)}</span></article>`).join('');
  $('#ingest-status').textContent=s.ingestConfigured?'Bearer authentication configured. Payload validation and duplicate protection are active.':'Ingest disabled until INGEST_API_KEY is configured on the server. Simulation still works.';
}
function showDetail(id){
  const e=[...state.events,...state.alerts].find(e=>e.id===id);if(!e)return;
  const detail=[['Movement',e.direction==='entry'?'Entry':'Exit'],['Classification',e.is_unknown?'Unknown':e.category],['Event time',dateFmt.format(new Date(e.occurred_at))+' '+timeFmt.format(new Date(e.occurred_at))],['Received',dateFmt.format(new Date(e.received_at))+' '+timeFmt.format(new Date(e.received_at))],['Camera',e.camera_id],['Reported score',Math.round(e.confidence*100)+'%'+(e.is_simulated?' · simulated':' · unverified')],['OCR review',e.source_kind==='webcam-auto-unreviewed'?'Automatically saved · not operator reviewed':'Operator workflow / adapter record'],['Review status',e.is_unknown?(e.acknowledged_at?'Reviewed '+timeFmt.format(new Date(e.acknowledged_at)):'Needs review'):'No unknown alert'],['Source',sourceLabel(e)],['Raw OCR',e.ocr_text??'Not available'],['Original OCR candidate',e.recognized_plate??'Not available'],['Operator correction',e.plate_edited?'Yes':'No']];
  $('#event-detail').innerHTML=`<div class="detail-hero"><span>${icon('car')}</span><div><strong>${esc(e.plate||'UNREADABLE')}</strong><p>${esc(e.vehicle_name||'Unregistered vehicle')}</p></div></div><dl class="detail-grid">${detail.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="detail-id">Event ID: ${esc(e.id)}<br>Camera event ID: ${esc(e.external_id)}</div><p class="detail-note">No camera image or video is attached. Classification is a snapshot of the register when this event was stored. Confidence is supplied by the adapter, not independently verified.</p>${e.is_unknown&&!e.acknowledged_at?`<button class="btn btn-primary detail-ack" id="ack-button" data-ack="${esc(e.id)}">Mark alert as reviewed</button>`:''}`;
  $('#detail-dialog').showModal();
}
function resetFilters(){for(const id of ['search','vehicle-filter','event-filter','source-filter'])$('#'+id).value='';$('#date-range').value='7';$('#custom-dates').hidden=true;$('#alert-filter').value='open';state.number=1;refresh();}
function scenario(){const value=$('#sim-scenario').value;$('#sim-plate-label').hidden=value!=='unknown';$('#sim-plate').required=value==='unknown';$('#sim-known-label').hidden=value!=='known';$('#sim-plate').disabled=value!=='unknown';}
hydrateIcons();
$('#timezone-label').textContent='· '+Intl.DateTimeFormat().resolvedOptions().timeZone;
$('#filter-form').addEventListener('submit',e=>e.preventDefault());
$$('.nav-item').forEach(b=>b.addEventListener('click',()=>setPage(b.dataset.page)));
for(const id of ['top-alerts','view-alerts'])$('#'+id).addEventListener('click',()=>setPage('alerts'));
$('#integration-link').addEventListener('click',()=>setPage('devices'));
$('#menu-button').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
let searchTimer;$('#search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{state.number=1;refresh();},250);});
for(const id of ['date-range','vehicle-filter','event-filter','source-filter','date-from','date-to','alert-filter'])$('#'+id).addEventListener('change',()=>{$('#custom-dates').hidden=$('#date-range').value!=='custom';state.number=1;refresh();});
const today=localDay(new Date());$('#date-from').value=today;$('#date-to').value=today;
$('#reset-filters').addEventListener('click',resetFilters);
$('#previous-page').addEventListener('click',()=>{state.number--;refresh();});$('#next-page').addEventListener('click',()=>{state.number++;refresh();});
$('#simulate-button').addEventListener('click',async()=>{try{await loadVehicles();$('#simulation-error').textContent='';scenario();$('#simulation-dialog').showModal();}catch(e){toast(e.message);}});
$('#sim-scenario').addEventListener('change',scenario);
$$('.close-dialog').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
$$('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
$('#simulation-form').addEventListener('submit',async e=>{
  e.preventDefault();const button=$('#simulate-submit');button.disabled=true;$('#simulation-error').textContent='';
  try{const scenario=$('#sim-scenario').value,plate=scenario==='unreadable'?null:scenario==='known'?$('#sim-known').value:$('#sim-plate').value;
    if(scenario==='unknown'&&state.vehicles.some(v=>v.plate===String(plate).toUpperCase().replace(/[ -]/g,'')))throw new Error('That plate is registered. Choose another plate or the registered scenario.');
    const result=await api('/api/demo/simulate',{method:'POST',body:JSON.stringify({plate,direction:$('input[name="sim-direction"]:checked').value})});
    $('#simulation-dialog').close();state.page==='overview'||setPage('overview');resetFilters();await refresh();toast('Simulated '+result.event.direction+' saved. '+(result.event.is_unknown?'Unknown-vehicle alert created.':'Registered vehicle recognized.'));
  }catch(e){$('#simulation-error').textContent=e.message;}finally{button.disabled=false;}
});
$('#add-vehicle').addEventListener('click',()=>{$('#vehicle-form').reset();$('#vehicle-error').textContent='';$('#vehicle-dialog').showModal();});
$('#vehicle-form').addEventListener('submit',async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;try{const data=Object.fromEntries(new FormData(e.target));await api('/api/vehicles',{method:'POST',body:JSON.stringify(data)});$('#vehicle-dialog').close();await loadVehicles();toast('Vehicle registered. Future events will use this classification.');}catch(e){$('#vehicle-error').textContent=e.message;}finally{button.disabled=false;}});
$('#export-button').addEventListener('click',async()=>{const b=$('#export-button');b.disabled=true;try{const response=await fetch('/api/export?'+query());if(!response.ok){const data=await response.json();throw new Error(data.error);}const blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ars-vehicle-events.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('CSV exported with the active filters and simulated-source labels.');}catch(e){toast(e.message);}finally{b.disabled=false;}});
document.addEventListener('click',async e=>{const details=e.target.closest('[data-detail]');if(details)showDetail(details.dataset.detail);const ack=e.target.closest('[data-ack]');if(ack){ack.disabled=true;try{await api(`/api/alerts/${encodeURIComponent(ack.dataset.ack)}/acknowledge`,{method:'POST'});$('#detail-dialog').close();await refresh();toast('Alert marked as reviewed. Acknowledgement saved.');}catch(e){toast(e.message);ack.disabled=false;}}});
async function init(){try{state.ready=true;$('#error-banner').hidden=true;await refresh();await loadVehicles();}catch(e){$('#error-banner').textContent=e.message+' Reload the page to reconnect.';$('#error-banner').hidden=false;$('#sync-label').textContent='Connection interrupted';}}
document.addEventListener('ars:event-saved',()=>refresh());document.addEventListener('ars:show-history',()=>{setPage('events');resetFilters();$('#source-filter').value='';refresh();});
if(location.pathname==='/camera'||new URLSearchParams(location.search).get('view')==='camera')setPage('camera');
document.addEventListener('ars:authenticated',init);document.addEventListener('ars:sign-in-required',()=>state.ready=false);setInterval(()=>{if(state.ready&&!document.hidden)refresh();},5000);document.addEventListener('visibilitychange',()=>{if(state.ready&&!document.hidden)refresh();});
