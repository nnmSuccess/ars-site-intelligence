import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../worker.mjs';

test('Cloudflare previews and their migrations cannot target the production database',()=>{
  const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
  const migrations=JSON.parse(readFileSync(new URL('../wrangler.preview-migrations.jsonc',import.meta.url),'utf8'));
  const production=config.d1_databases.find(db=>db.binding==='DB');
  const preview=config.previews.d1_databases.find(db=>db.binding==='DB');
  const target=migrations.d1_databases.find(db=>db.binding==='PREVIEW_DB');
  assert.ok(production.database_id&&preview.database_id&&target.database_id);
  assert.notEqual(preview.database_id,production.database_id);
  assert.equal(target.database_id,preview.database_id);
  assert.equal(target.database_name,preview.database_name);
  assert.equal(target.migrations_dir,production.migrations_dir);
});
test('public camera and protected dashboard resolve distinct shells without redirects',async()=>{
  const ASSETS={async fetch(req){const path=new URL(req.url).pathname;return path==='/index.html'?Response.redirect('https://ars.test/',302):new Response(path,{headers:{'Content-Type':'text/html'}});}};
  for(const path of ['/','/camera','/camera/','/dashboard','/dashboard/']){const response=await worker.fetch(new Request('https://ars.test'+path),{ASSETS});assert.equal(response.status,200);assert.equal(response.headers.get('location'),null);assert.equal(await response.text(),path.startsWith('/dashboard')?'/':'/camera-test');assert.match(response.headers.get('permissions-policy'),/camera=\(self\)/);}
});
test('production Worker fails clearly when its database binding is absent',async()=>{assert.equal((await worker.fetch(new Request('https://ars.test/api/events'),{})).status,503);});
test('OpenCV dynamic execution is confined to its dedicated worker policy',async()=>{
  const ASSETS={async fetch(){return new Response('asset');}};
  const page=await worker.fetch(new Request('https://ars.test/'),{ASSETS});assert.ok(!page.headers.get('content-security-policy').includes("'unsafe-eval'"));
  const ocr=await worker.fetch(new Request('https://ars.test/vendor/paddle/plate-worker.js'),{ASSETS});assert.match(ocr.headers.get('content-security-policy'),/connect-src 'self' data:/);assert.match(ocr.headers.get('permissions-policy'),/camera=\(\)/);
});

test('plate worker has scoped WASM policy and cross-origin isolation without page JavaScript eval',async()=>{
  const ASSETS={async fetch(){return new Response('asset');}};
  const page=await worker.fetch(new Request('https://ars.test/camera'),{ASSETS});
  assert.equal(page.headers.get('cross-origin-opener-policy'),'same-origin');
  assert.equal(page.headers.get('cross-origin-embedder-policy'),'require-corp');
  assert.ok(!page.headers.get('content-security-policy').includes("'unsafe-eval'"));
  const response=await worker.fetch(new Request('https://ars.test/vendor/alpr/alpr-worker.js'),{ASSETS});
  const policy=response.headers.get('content-security-policy');
  assert.match(policy,/script-src 'self' 'wasm-unsafe-eval'/);
  assert.match(policy,/worker-src 'self' blob:/);
  assert.match(policy,/connect-src 'self';/);
  assert.ok(!policy.includes("'unsafe-eval'"));
  assert.match(response.headers.get('permissions-policy'),/camera=\(\)/);
});
