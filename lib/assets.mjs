import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain; charset=utf-8','.wasm':'application/wasm','.tar':'application/x-tar'};
export function loadAssets(root='public') {
 const assets={};
 function walk(dir){for(const item of readdirSync(dir,{withFileTypes:true})){const file=join(dir,item.name);if(item.isDirectory())walk(file);else{const key='/'+relative(root,file).replaceAll('\\','/'),ext=item.name.slice(item.name.lastIndexOf('.'));assets[key]=[readFileSync(file).toString('base64'),types[ext]||'application/octet-stream'];}}}
 walk(root);assets['/']=assets['/index.html'];assets['/camera-test']=assets['/camera-test.html'];return assets;
}
export function createAssetBinding(root='public'){
 const files=new Map();
 function walk(dir){for(const item of readdirSync(dir,{withFileTypes:true})){const file=join(dir,item.name);if(item.isDirectory())walk(file);else files.set('/'+relative(root,file).replaceAll('\\','/'),[file,types[item.name.slice(item.name.lastIndexOf('.'))]||'application/octet-stream']);}}
 walk(root);
 return {async fetch(req){let path=new URL(req.url).pathname;if(path==='/')path='/index.html';if(path==='/camera-test')path='/camera-test.html';const entry=files.get(path);if(!entry)return new Response('Not found',{status:404});return new Response(req.method==='HEAD'?null:readFileSync(entry[0]),{headers:{'Content-Type':entry[1]}});}};
}
