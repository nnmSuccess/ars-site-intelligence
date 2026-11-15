import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { loadAssets } from '../lib/assets.mjs';
const app=readFileSync('lib/app.mjs','utf8');
const worker=`${app}\nconst assets=${JSON.stringify(loadAssets())};\nexport default {async fetch(req,env){const path=new URL(req.url).pathname;if(path.startsWith('/api/'))return handleApi(req,env);if(Object.hasOwn(assets,path)&&['GET','HEAD'].includes(req.method)){const [content,type]=assets[path];return new Response(req.method==='HEAD'?null:Uint8Array.from(atob(content),c=>c.charCodeAt(0)),{headers:{...SECURITY,'Content-Type':type}});}return new Response('Not found',{status:404});}};\n`;
const compressed=gzipSync(worker).length;
if(compressed>10*1024*1024)throw new Error('Worker exceeds 10 MiB compressed deployment limit.');
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});writeFileSync('dist/server/index.js',worker);copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log(`Built Worker with self-hosted OCR: ${Buffer.byteLength(worker)} bytes; ${compressed} bytes gzip.`);
