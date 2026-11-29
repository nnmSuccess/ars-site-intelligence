import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.mjs';
test('Cloudflare camera deep link fetches root HTML without a canonical redirect',async()=>{
  const ASSETS={async fetch(req){const path=new URL(req.url).pathname;return path==='/index.html'?Response.redirect('https://ars.test/',302):new Response('camera shell',{headers:{'Content-Type':'text/html'}});}};
  for(const path of ['/camera','/camera/']){const response=await worker.fetch(new Request('https://ars.test'+path),{ASSETS});assert.equal(response.status,200);assert.equal(response.headers.get('location'),null);assert.equal(await response.text(),'camera shell');assert.match(response.headers.get('permissions-policy'),/camera=\(self\)/);}
});
test('production Worker fails clearly when its database binding is absent',async()=>{assert.equal((await worker.fetch(new Request('https://ars.test/api/events'),{})).status,503);});
test('OpenCV dynamic execution is confined to its dedicated worker policy',async()=>{
  const ASSETS={async fetch(){return new Response('asset');}};
  const page=await worker.fetch(new Request('https://ars.test/'),{ASSETS});assert.ok(!page.headers.get('content-security-policy').includes("'unsafe-eval'"));
  const ocr=await worker.fetch(new Request('https://ars.test/vendor/paddle/plate-worker.js'),{ASSETS});assert.match(ocr.headers.get('content-security-policy'),/connect-src 'self' data:/);assert.match(ocr.headers.get('permissions-policy'),/camera=\(\)/);
});
