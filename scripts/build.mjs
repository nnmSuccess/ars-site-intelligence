import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
const html=readFileSync('public/index.html','utf8'),css=readFileSync('public/app.css','utf8'),js=readFileSync('public/app.js','utf8');
const app=readFileSync('lib/app.mjs','utf8');
const worker=`${app}\nconst assets=${JSON.stringify({'/':[html,'text/html'],'/app.css':[css,'text/css'],'/app.js':[js,'text/javascript']})};\nexport default {async fetch(req,env){const path=new URL(req.url).pathname;if(path.startsWith('/api/'))return handleApi(req,env);if(assets[path]&&['GET','HEAD'].includes(req.method)){const [content,type]=assets[path];return new Response(content,{headers:{...SECURITY,'Content-Type':type+'; charset=utf-8'}});}return new Response('Not found',{status:404});}};\n`;
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});writeFileSync('dist/server/index.js',worker);copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log(`Built standalone Worker (${Buffer.byteLength(worker)} bytes) with DB binding and external frontend assets served by the Worker.`);
