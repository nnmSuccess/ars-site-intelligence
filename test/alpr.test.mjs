import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ALPHABET,detectorInput,plateBoxes,resizeRgb,cropPlate,plateQuality,decodePlate,PlateConsensus} from '../public/alpr-core.mjs';
function image(width=200,height=60,pattern=true){const data=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=(y*width+x)*4,v=pattern?((Math.floor(x/3)+Math.floor(y/3))%2?20:230):255;data[p]=data[p+1]=data[p+2]=v;data[p+3]=255;}return {width,height,data};}
test('detector normalization and crop coordinates preserve the source image',()=>{
 const frame=image(200,100),copy=new Uint8ClampedArray(frame.data),input=detectorInput(frame,512);assert.equal(input.values.length,3*512*512);assert.equal(input.padY,128);assert.equal(input.padX,0);
 const row=new Float32Array([0,128,192,384,320,0,.95]);const boxes=plateBoxes({data:row,dims:[1,7]},input,frame);assert.equal(boxes.length,1);assert.equal(boxes[0].x,50);assert.equal(boxes[0].y,25);assert.equal(boxes[0].w,100);assert.equal(cropPlate(frame,boxes[0]).width,100);assert.deepEqual(frame.data,copy);assert.equal(resizeRgb(frame,128,64).length,128*64*3);
});
test('detector ignores low scores, other classes, invalid shapes and duplicate boxes',()=>{
 const frame=image(),input=detectorInput(frame),rows=new Float32Array([0,10,200,300,300,0,.95,0,10,200,300,300,0,.9,0,10,200,300,300,1,.99,0,10,200,300,300,0,.1]);assert.equal(plateBoxes({data:rows,dims:[4,7]},input,frame).length,1);assert.throws(()=>plateBoxes({data:rows,dims:[4,6]},input,frame));
});
test('quality rejects blank rectangles and plates too small to contain reliable detail',()=>{
 assert.equal(plateQuality(image()).usable,true);assert.equal(plateQuality(image(200,60,false)).usable,false);assert.equal(plateQuality(image(60,15)).reason,'Plate too small');
 const frame=image(200,60,false);for(let x=0;x<200;x++)for(const y of [0,59])for(let c=0;c<3;c++)frame.data[(y*200+x)*4+c]=0;assert.equal(plateQuality(frame).usable,false);
});
test('plate decoder preserves uncertain characters rather than substituting expected text',()=>{
 const data=new Float32Array(370),text='AB123CD___';for(let n=0;n<10;n++)data[n*37+ALPHABET.indexOf(text[n])]=.99;const reading=decodePlate({data});assert.equal(reading.candidate,'AB123CD');assert.equal(reading.accepted,true);data[2*37+ALPHABET.indexOf('1')]=.4;assert.equal(decodePlate({data}).accepted,false);assert.throws(()=>decodePlate({data:new Float32Array(1)}));
});
const box={x:100,y:100,w:180,h:50},quality={usable:true,score:1000},reading={candidate:'AB123CD',accepted:true,confidence:.99};
test('moving plate confirmation needs three fresh, agreeing observations',()=>{
 const tracker=new PlateConsensus();assert.equal(tracker.observe(box,reading,quality,100).confirmed,false);assert.equal(tracker.observe({...box,x:115},reading,quality,250).confirmed,false);assert.equal(tracker.observe({...box,x:130},reading,quality,400).candidate,'AB123CD');assert.equal(tracker.observe(box,reading,quality,400).confirmed,false);
});
test('different vehicles, lost plates and disagreement cannot reuse a previous confirmation',()=>{
 const tracker=new PlateConsensus();for(const now of [100,250,400])tracker.observe(box,reading,quality,now);
 assert.equal(tracker.observe({...box,x:800},reading,quality,550).confirmed,false);tracker.miss(2000);assert.equal(tracker.box,null);assert.equal(tracker.observe(box,reading,quality,2100).confirmed,false);
 assert.equal(tracker.observe(box,{...reading,candidate:'ZX999YY'},quality,2250).confirmed,false);assert.equal(tracker.observe(box,reading,{usable:false},2400).confirmed,false);
});
test('published detector and recognizer assets match their recorded hashes',()=>{
 const manifest=JSON.parse(readFileSync('licenses/alpr-assets.json','utf8'));for(const file of manifest.files){const data=readFileSync(file.file);assert.equal(data.length,file.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),file.sha256);}
});

test('padding is removed from readable text and an uncertain end cannot confirm a prefix',()=>{
 const data=new Float32Array(370),tokens='ZX482LM___';for(let n=0;n<10;n++)data[n*37+ALPHABET.indexOf(tokens[n])]=.99;
 const full=decodePlate({data});assert.equal(full.text,'ZX482LM');assert.equal(full.raw,tokens);assert.equal(full.accepted,true);
 data[7*37+ALPHABET.indexOf('_')]=.55;data[7*37+ALPHABET.indexOf('Q')]=.45;
 const weak=decodePlate({data});assert.equal(weak.candidate,'ZX482LM');assert.equal(weak.text,'ZX482LM');assert.equal(weak.uncertainEnding,true);assert.equal(weak.accepted,false);assert.ok(weak.confidence<.6);
 const tracker=new PlateConsensus();for(const now of [100,300,500,700])assert.equal(tracker.observe(box,weak,quality,now).confirmed,false);
});
test('an interior blank stays unknown rather than joining characters or inventing a suffix',()=>{
 const data=new Float32Array(370),tokens='ABC_72____';for(let n=0;n<10;n++)data[n*37+ALPHABET.indexOf(tokens[n])]=.99;
 const reading=decodePlate({data});assert.equal(reading.text,'ABC?72');assert.equal(reading.candidate,'');assert.equal(reading.accepted,false);
});
