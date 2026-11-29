import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { openDatabase } from './lib/sqlite.mjs';
import { handleApi, SECURITY,assetSecurity } from './lib/app.mjs';
import { createAssetBinding } from './lib/assets.mjs';
import { bootstrapAdmin } from './lib/auth.mjs';

if (existsSync('.env')) process.loadEnvFile('.env');
const host=process.env.HOST||'127.0.0.1', port=Number(process.env.PORT||4317);
if (!['127.0.0.1','localhost','::1'].includes(host)) throw new Error('The standalone demo must bind to loopback. Use the authenticated Worker deployment for remote access.');
const db=openDatabase(resolve(process.env.DB_PATH||'data/ars.sqlite'));
const env={DB:db,INGEST_API_KEY:process.env.INGEST_API_KEY,ADMIN_EMAIL:process.env.ADMIN_EMAIL,ADMIN_PASSWORD:process.env.ADMIN_PASSWORD,LOCAL_TRUSTED:process.env.ARS_LOCAL_TRUSTED==='1'};
await bootstrapAdmin(env);
const assets=createAssetBinding();
const server=http.createServer(async (incoming,out)=>{
  try {
    const origin=`http://${incoming.headers.host}`;
    if(![`${host}:${port}`,`localhost:${port}`,`127.0.0.1:${port}`].includes(incoming.headers.host)){out.writeHead(403);out.end('Invalid host');return;}
    const options={method:incoming.method,headers:incoming.headers};
    if(!['GET','HEAD'].includes(incoming.method)){options.body=incoming;options.duplex='half';}
    const req=new Request(new URL(incoming.url,origin),options); const path=new URL(req.url).pathname;
    let res;
    if(path.startsWith('/api/'))res=await handleApi(req,env);
    else if(['GET','HEAD'].includes(req.method)){const asset=await assets.fetch(req);res=new Response(asset.body,asset);for(const[key,value]of Object.entries(assetSecurity(path)))res.headers.set(key,value);}
    else res=new Response('Not found',{status:404});
    out.writeHead(res.status,Object.fromEntries(res.headers));out.end(Buffer.from(await res.arrayBuffer()));
  }catch(e){console.error(e.message);out.writeHead(500);out.end('Server error');}
});
server.listen(port,host,()=>console.log(`ARS Site Intelligence: http://${host}:${port}\nStorage: ${resolve(process.env.DB_PATH||'data/ars.sqlite')}\nLocal demo access: loopback only. Camera adapter: mock.`));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{db.close();process.exit(0);}));
