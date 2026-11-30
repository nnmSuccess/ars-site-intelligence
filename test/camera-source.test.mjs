import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as core from '../public/alpr-core.mjs';

// Exercise the shipped worker at the model boundary. Browser tests separately
// run the actual ONNX models, video API, transfer buffers and controller.
function workerFixture({boxes=[[20,10,180,50,.99,0]],blank=false,fail=false}={}){
  const width=200,height=60,pixels=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4,v=blank?255:((Math.floor(x/3)+Math.floor(y/3))%2?15:240);pixels[i]=pixels[i+1]=pixels[i+2]=v;pixels[i+3]=255;}
  const transform=core.detectorInput({width,height,data:pixels}),rows=[];
  for(const[x1,y1,x2,y2,score,category]of boxes)rows.push(0,x1*transform.scale+transform.padX,y1*transform.scale+transform.padY,x2*transform.scale+transform.padX,y2*transform.scale+transform.padY,category,score);
  let ocrCalls=0,disposed=0;const messages=[];
  const tensor=(data,dims)=>({data,dims,dispose(){disposed++;}});
  const detector={inputNames:['images'],outputNames:['detections'],async run(){if(fail)throw new Error('Test model failed.');return {detections:tensor(new Float32Array(rows),[boxes.length,7])};}};
  const recognizer={inputNames:['input'],async run(){ocrCalls++;const data=new Float32Array(370),text='ABC1234___';for(let n=0;n<10;n++)data[n*37+core.ALPHABET.indexOf(text[n])]=.99;return {plate:tensor(data,[1,10,37])};}};
  const self={location:{origin:'https://ars.test'},navigator:{hardwareConcurrency:4},crossOriginIsolated:false,postMessage(message){messages.push(message);}};
  const ort={env:{wasm:{}},Tensor:class{constructor(type,data,dims){this.type=type;this.data=data;this.dims=dims;}dispose(){disposed++;}},InferenceSession:{async create(url){return url.includes('detector')?detector:recognizer;}}};
  vm.runInNewContext(readFileSync('browser/alpr-worker.mjs','utf8').replace(/^import[^\n]+\n/gm,''),{...core,ort,self,URL,Uint8ClampedArray,performance,console});
  return {pixels,width,height,messages,get ocrCalls(){return ocrCalls;},get disposed(){return disposed;},async run(){await self.onmessage({data:{id:1,width,height,pixels:pixels.buffer,type:'frame'}});return messages.at(-1);}};
}
test('a scene without a plate runs no character recognition and returns no captured pixels',async()=>{
 const f=workerFixture({boxes:[]}),message=await f.run();assert.equal(message.result.status,'no-plate');assert.equal(f.ocrCalls,0);assert.equal(message.result.ocrCalls,0);assert.equal(message.result.crop,undefined);assert.ok(!JSON.stringify(message).includes('pixels'));
});
test('other detected classes cannot become plate captures',async()=>{
 const f=workerFixture({boxes:[[20,10,180,50,.99,1]]}),message=await f.run();assert.equal(message.result.status,'no-plate');assert.equal(f.ocrCalls,0);
});
test('blank and featureless plate rectangles do not reach OCR or capture',async()=>{
 const f=workerFixture({blank:true}),message=await f.run();assert.equal(message.result.status,'quality');assert.equal(f.ocrCalls,0);assert.equal(message.result.crop,undefined);
});
test('only detected plate pixels are returned for review and the full scene is excluded',async()=>{
 const f=workerFixture(),message=await f.run(),result=message.result;assert.equal(result.status,'plate');assert.equal(result.reading.candidate,'ABC1234');assert.equal(f.ocrCalls,1);assert.equal(result.crop.width,160);assert.equal(result.crop.height,40);assert.equal(result.crop.pixels.byteLength,160*40*4);assert.ok(result.crop.pixels.byteLength<f.pixels.byteLength);assert.equal(result.pixels,undefined);assert.ok(f.disposed>=4);
 const crop=new Uint8ClampedArray(result.crop.pixels);for(let y=0;y<40;y++)for(let x=0;x<160;x++)for(let c=0;c<4;c++)assert.equal(crop[(y*160+x)*4+c],f.pixels[((y+10)*200+x+20)*4+c]);
});
test('multiple distinct plates require reframing and cannot mix characters from different vehicles',async()=>{
 const f=workerFixture({boxes:[[0,5,90,40,.99,0],[110,5,200,40,.98,0]]}),message=await f.run();assert.equal(message.result.status,'multiple-plates');assert.equal(f.ocrCalls,0);assert.equal(message.result.crop,undefined);
});
test('detector failures fail closed without an unrestricted text or image fallback',async()=>{
 const f=workerFixture({fail:true}),message=await f.run();assert.equal(message.error,'Test model failed.');assert.equal(message.result,undefined);assert.equal(f.ocrCalls,0);assert.ok(!JSON.stringify(message).includes('pixels'));
});
