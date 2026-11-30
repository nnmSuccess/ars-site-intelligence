import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { plateCandidates } from '../public/plate-utils.mjs';

// Execute the shipped camera module with controlled media/DOM boundaries. This tests
// source ownership and asynchronous races; it does not claim real-browser video QA.
function lab(cameraOnly=false){
 const nodes=new Map(),timers=new Map(),recognized=[],posts=[];let timerId=0;
 class Element{
  constructor(id){this.id=id;this.value='';this.hidden=false;this.disabled=false;this.checked=false;this.textContent='';this.style={};this.handlers={};this._pixels='';this.files=[];this.readyState=4;this.paused=false;this.currentTime=0;this.videoWidth=1280;this.videoHeight=720;this.naturalWidth=1000;this.naturalHeight=560;}
  set src(value){this._src=value;this._pixels=value==='/sample-plate.svg'?'ARS204':'';}get src(){return this._src;}
  addEventListener(name,fn){(this.handlers[name]??=[]).push(fn);}
  removeAttribute(name){this[name]='';}
  replaceChildren(){}getBoundingClientRect(){return {left:0,top:0,width:1000,height:560};}setPointerCapture(){}
  getContext(){return {getImageData:()=>({_pixels:this._pixels}),clearRect:()=>{this._pixels='';},fillRect(){},drawImage:input=>{this._pixels=input._pixels;}};}
  toDataURL(){return 'data:image/png;base64,test';}async decode(){}async play(){this.paused=false;}
  requestVideoFrameCallback(fn){queueMicrotask(()=>{this.currentTime+=.04;fn();});return 1;}cancelVideoFrameCallback(){}
 }
 const node=id=>{if(!nodes.has(id))nodes.set(id,new Element(id));return nodes.get(id);};
 const track={label:'Test laptop webcam',readyState:'live',stop(){this.readyState='ended';},getSettings:()=>({deviceId:'webcam-1'}),addEventListener(){}};
 const stream={get active(){return track.readyState==='live';},getTracks:()=>[track],getVideoTracks:()=>[track]};
 const media={getUserMedia:async()=>stream,enumerateDevices:async()=>[{kind:'videoinput',deviceId:'webcam-1',label:track.label}]};
 const worker={async setParameters(){},async recognize(canvas){recognized.push(canvas._pixels);return {data:{text:canvas._pixels,confidence:92}};},async terminate(){}};
 const Tesseract={createWorker:async()=>worker};
 const document={body:{dataset:{cameraOnly:String(cameraOnly)}},querySelector:s=>node(s.slice(1)),addEventListener(){},dispatchEvent(){},hidden:false};
 const sandbox={document,navigator:{mediaDevices:media},window:{Tesseract,addEventListener(){}},Tesseract,plateCandidates,readPlatePixels:async(worker,image)=>{const {data}=await worker.recognize(image);const candidate=plateCandidates(data.text)[0]||'';return {candidate,text:data.text,confidence:data.confidence,accepted:!!candidate&&data.confidence>=60,alternatives:[],attempts:[{variant:'test media boundary',text:data.text,confidence:data.confidence}],angleDegrees:0,regionFound:false};},console,crypto,URL,Blob,CustomEvent:class{},Option:class{},location:{origin:'https://ars.test'},setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),fetch:async(...args)=>{posts.push(args);throw new Error('Unexpected save');}};
 sandbox.readPaddlePixels=(image,report,isCurrent)=>sandbox.readPlatePixels(worker,image,report,isCurrent);sandbox.stopPaddle=()=>{};
 vm.runInNewContext(readFileSync('public/camera.mjs','utf8').replace(/^import[^\n]+\n/gm,''),sandbox);
 const click=async(id,event={})=>{for(const fn of node(id).handlers.click||[])await fn(event);await flush();};
 async function flush(){await new Promise(setImmediate);await new Promise(setImmediate);}
 return {node,media,worker,recognized,posts,stream,track,timers,click,flush,async tick(ms){const pending=[...timers].find(([,t])=>t.ms===ms);assert.ok(pending,'Expected scheduled timer '+ms);timers.delete(pending[0]);pending[1].fn();await flush();}};
}
test('camera permission failure after a sample clears it and cannot keep reading the sample',async()=>{
 const l=lab();await l.click('camera-sample');await l.click('camera-read');assert.equal(l.node('reviewed-plate').value,'ARS204');assert.match(l.node('camera-read').textContent,/synthetic/);
 l.media.getUserMedia=async()=>{throw Object.assign(new Error('denied'),{name:'NotAllowedError'});};await l.click('camera-start');
 assert.equal(l.node('camera-image').hidden,true);assert.equal(l.node('camera-read').disabled,true);assert.equal(l.node('camera-live').disabled,true);assert.equal(l.node('reviewed-plate').value,'');assert.equal(l.node('camera-reading').textContent,'No frame read');assert.match(l.node('camera-message').textContent,/No sample/);
 await l.click('camera-read');assert.deepEqual(l.recognized,['ARS204']);
});
test('successive camera captures use new video pixels, retain the full source frame and clear a blank reading',async()=>{
 const l=lab();await l.click('camera-sample');await l.click('camera-start');assert.equal(l.node('camera-image').hidden,true);assert.equal(l.node('camera-state').textContent,'LIVE · LOCAL');
 l.node('camera-video')._pixels='ARS-5678';await l.click('camera-read');assert.equal(l.node('camera-reading').textContent,'ARS-5678');assert.equal(l.node('frame-snapshot')._pixels,'ARS-5678');assert.match(l.node('frame-meta').textContent,/LIVE CAMERA · captured/);assert.equal(l.node('ocr-source').textContent,'WEBCAM · TEST');
 l.node('camera-video')._pixels='XYZ9123';await l.click('camera-read');assert.equal(l.node('camera-reading').textContent,'XYZ9123');
 l.node('camera-video')._pixels='';await l.click('camera-read');assert.equal(l.node('camera-reading').textContent,'No readable plate');assert.equal(l.node('reviewed-plate').value,'');assert.deepEqual(l.recognized,['ARS-5678','XYZ9123','']);assert.equal(l.posts.length,0);
});
test('a delayed sample decode cannot replace a camera selected while it was loading',async()=>{
 const l=lab();let decoded;l.node('camera-image').decode=()=>new Promise(resolve=>{decoded=resolve;});const sample=l.click('camera-sample');await l.flush();await l.click('camera-start');decoded();await sample;
 assert.equal(l.node('camera-image').hidden,true);assert.equal(l.node('camera-state').textContent,'LIVE · LOCAL');assert.equal(l.node('camera-read').textContent,'Capture one camera frame');
 l.node('camera-video')._pixels='NEW7312';await l.click('camera-read');assert.deepEqual(l.recognized,['NEW7312']);
});
test('live reads follow changed frames, pause for review and never save automatically',async()=>{
 const l=lab();await l.click('camera-start');l.node('camera-video')._pixels='FIRST123';await l.click('camera-live');assert.equal(l.node('camera-reading').textContent,'FIRST123');assert.equal(l.node('camera-save').disabled,true);assert.equal(l.node('camera-live').textContent,'Pause live reading');
 l.node('camera-video')._pixels='NEXT456';await l.tick(2500);assert.equal(l.node('camera-reading').textContent,'NEXT456');assert.deepEqual(l.recognized,['FIRST123','NEXT456']);
 await l.click('camera-live');assert.equal(l.node('camera-save').disabled,false);assert.equal([...l.timers.values()].filter(t=>t.ms===2500).length,0);assert.equal(l.posts.length,0);
});
test('an OCR result finishing after camera stop cannot restore a stale plate',async()=>{
 const l=lab();await l.click('camera-start');let done;l.worker.recognize=()=>new Promise(resolve=>{done=resolve;});const reading=l.click('camera-read');await l.flush();await l.click('camera-stop');done({data:{text:'STALE123',confidence:99}});await reading;assert.equal(l.node('camera-reading').textContent,'No frame read');assert.equal(l.node('reviewed-plate').value,'');assert.equal(l.node('camera-save').disabled,true);
});
test('paused or stalled video produces no OCR instead of returning sample or last text',async()=>{
 const l=lab();await l.click('camera-start');l.node('camera-video').paused=true;await l.click('camera-read');assert.equal(l.recognized.length,0);assert.equal(l.node('camera-reading').textContent,'Unable to read this frame');
 l.node('camera-video').paused=false;l.node('camera-video').requestVideoFrameCallback=()=>1;const pending=l.click('camera-read');await l.flush();await l.tick(1800);await pending;assert.equal(l.recognized.length,0);assert.match(l.node('camera-message').textContent,/No fresh camera frame/);
});

test('weak OCR is shown as needing review rather than a claimed plate reading',async()=>{
 const l=lab();await l.click('camera-start');l.worker.recognize=async()=>({data:{text:'WRONG123',confidence:15}});await l.click('camera-read');assert.equal(l.node('camera-reading').textContent,'No reliable reading · review needed');assert.match(l.node('ocr-candidates').textContent,/Possible OCR: WRONG123/);assert.equal(l.posts.length,0);
});
test('public camera keeps recognition and correction available but cannot submit events',async()=>{
 const l=lab(true);await l.click('camera-start');l.node('camera-video')._pixels='ABC1234';await l.click('camera-read');assert.equal(l.node('reviewed-plate').value,'ABC1234');assert.equal(l.node('reviewed-plate').disabled,false);assert.equal(l.node('camera-save').disabled,true);l.node('camera-reviewed').checked=true;for(const submit of l.node('camera-save-form').handlers.submit)await submit({preventDefault(){}});assert.equal(l.posts.length,0);
});
