import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createWorker} from 'tesseract.js';
import {plateImageVariants,pgmBytes,grayscale} from '../public/plate-image.mjs';
import {readPlatePixels,selectPlateReading} from '../public/plate-ocr.mjs';

function fixture(name){const bytes=readFileSync('test/fixtures/'+name+'.pgm'),m=bytes.toString('ascii',0,100).match(/^P5\s+(\d+)\s+(\d+)\s+255\s/);assert.ok(m);return {width:+m[1],height:+m[2],data:bytes.subarray(m[0].length)};}
test('pixel geometry isolates the handwritten row and retains unmodified evidence',()=>{const input=fixture('handwritten-tilted'),p=plateImageVariants(input);assert.equal(p.regionFound,true);assert.equal(p.componentCount,7);assert.ok(p.angleDegrees>8&&p.angleDegrees<14);assert.ok(p.variants.filter(v=>!v.name.startsWith('original')).every(v=>v.width>v.height*3));assert.equal(p.variants.length,9);const original=p.variants.find(v=>v.name==='original grayscale');assert.equal(original.width,input.width);assert.ok(Buffer.from(original.pixels).equals(input.data));});
test('invalid pixel buffers fail early, RGBA and grayscale share the same luminance',()=>{assert.throws(()=>grayscale({width:20,height:20,data:new Uint8Array(3)}));assert.deepEqual([...grayscale({width:2,height:1,data:new Uint8Array([20,20,20,255,220,220,220,255])}).pixels],[20,220]);});
test('selection rejects a truncated high-score reading and two similarly supported conflicting strings',()=>{const partial=selectPlateReading([{text:'ARSS6',confidence:98},{text:'ARSS6',confidence:97}],7);assert.equal(partial.partial,true);assert.equal(partial.accepted,false);const conflict=selectPlateReading([{text:'ABC123',confidence:90},{text:'ABC123',confidence:89},{text:'ABC128',confidence:91},{text:'ABC128',confidence:88}],6);assert.equal(conflict.ambiguous,true);assert.equal(conflict.accepted,false);assert.equal(selectPlateReading([{text:'NOISE',confidence:18}],0).accepted,false);});
test('actual OCR fixes the supplied handwritten image, handles other plates and abstains on disagreement', {timeout:60000},async()=>{
 const w=await createWorker('eng',1,{langPath:resolve('public/vendor/lang'),cacheMethod:'none'});try{
  await w.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-',tessedit_pageseg_mode:'7',user_defined_dpi:'300'});
  const user=fixture('handwritten-tilted'),baseline=(await w.recognize(pgmBytes({width:user.width,height:user.height,pixels:user.data}))).data;
  assert.notEqual(baseline.text.replace(/[^A-Z0-9]/g,''),'ARS5678');
  for(const [name,expected]of [['handwritten-tilted','ARS5678'],['handwritten-lowcontrast','ARS5678'],['XYZ9123-scene','XYZ9123'],['QZ7491-scene','QZ7491']]){const r=await readPlatePixels(w,fixture(name));assert.equal(r.candidate,expected,name);assert.equal(r.accepted,true,name);assert.ok(r.attempts.length>=5);assert.ok(r.confidence>=60);}
  const hard=await readPlatePixels(w,fixture('CON482-scene'));assert.equal(hard.candidate,'CON482');assert.equal(hard.accepted,false);assert.equal(hard.ambiguous,true);
  const blank=await readPlatePixels(w,{width:400,height:120,data:new Uint8Array(48000).fill(255)});assert.equal(blank.candidate,'');assert.equal(blank.accepted,false);
 }finally{await w.terminate();}
});
test('changing the capture cancels remaining OCR passes',async()=>{let current=true,calls=0;const w={async setParameters(){},async recognize(){calls++;current=false;return {data:{text:'ANY123',confidence:99}};}};await assert.rejects(()=>readPlatePixels(w,fixture('handwritten-tilted'),()=>{},()=>current),/Capture changed/);assert.equal(calls,1);});
