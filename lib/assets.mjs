import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain; charset=utf-8'};
export function loadAssets(root='public') {
 const assets={};
 function walk(dir){for(const item of readdirSync(dir,{withFileTypes:true})){const file=join(dir,item.name);if(item.isDirectory())walk(file);else{const key='/'+relative(root,file).replaceAll('\\','/'),ext=item.name.slice(item.name.lastIndexOf('.'));assets[key]=[readFileSync(file).toString('base64'),types[ext]||'application/octet-stream'];}}}
 walk(root);assets['/']=assets['/index.html'];assets['/camera']=assets['/index.html'];return assets;
}
