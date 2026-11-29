import {plateImageVariants,grayscale} from './plate-image.mjs';
import {plateCandidates} from './plate-utils.mjs';
let worker=null,sequence=0;
const pending=new Map();
function runtime(){
  if(!worker){
    worker=new Worker('/vendor/paddle/plate-worker.js',{type:'module'});
    worker.onmessage=({data})=>{const request=pending.get(data.id);if(!request)return;if(data.progress){request.report(data.progress);return;}clearTimeout(request.timer);pending.delete(data.id);data.error?request.reject(new Error(data.error)):request.resolve(data.result);};
    worker.onerror=event=>stopPaddle(event.message||'The plate recognition runtime could not load.');
  }
  return worker;
}
export function stopPaddle(message='Plate recognition stopped.'){
  worker?.terminate();worker=null;
  for(const request of pending.values()){clearTimeout(request.timer);request.reject(new Error(message));}pending.clear();
}
function predict(image,report){
  const rgba=new Uint8ClampedArray(image.width*image.height*4);
  for(let i=0;i<image.pixels.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=image.pixels[i];rgba[i*4+3]=255;}
  const id=++sequence,target=runtime();
  return new Promise((resolve,reject)=>{const timer=setTimeout(()=>stopPaddle('Plate recognition timed out. Please retry.'),75000);pending.set(id,{resolve,reject,report,timer});target.postMessage({id,width:image.width,height:image.height,pixels:rgba.buffer},[rgba.buffer]);});
}
function area(poly){let sum=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];sum+=a[0]*b[1]-b[0]*a[1];}return Math.abs(sum)/2;}
function textRows(items){
  const boxes=items.map(item=>{const xs=item.poly.map(p=>p[0]),ys=item.poly.map(p=>p[1]),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);return {...item,left,right,top,bottom,height:bottom-top,cy:(top+bottom)/2};}).sort((a,b)=>a.left-b.left);
  const rows=[];
  for(const box of boxes){
    const row=rows.find(row=>{const last=row.at(-1);return box.left>=last.right-Math.min(last.right-last.left,box.right-box.left)*.25&&Math.min(last.height,box.height)/Math.max(last.height,box.height)>.55&&Math.abs(last.cy-box.cy)<Math.max(last.height,box.height)*.55&&box.left-last.right<Math.max(last.height,box.height)*2;});
    if(row)row.push(box);else rows.push([box]);
  }
  return rows.map(row=>{const left=Math.min(...row.map(b=>b.left)),right=Math.max(...row.map(b=>b.right)),top=Math.min(...row.map(b=>b.top)),bottom=Math.max(...row.map(b=>b.bottom));return {text:row.map(b=>b.text).join(''),score:row.reduce((n,b)=>n+b.score,0)/row.length,poly:[[left,top],[right,top],[right,bottom],[left,bottom]]};});
}
export function selectPaddleReading(passes){
  const groups=new Map(),attempts=[];
  for(const pass of passes){
    const lines=textRows(pass.items||[]).flatMap(item=>{const candidate=plateCandidates(item.text)[0];return candidate?[{candidate,text:item.text,confidence:item.score*100,area:area(item.poly)/(pass.width*pass.height),variant:pass.name}]:[];}).sort((a,b)=>b.area-a.area);
    for(const item of pass.items||[])attempts.push({text:item.text,confidence:item.score*100,variant:pass.name+' · detected fragment'});
    const line=lines[0];if(!line)continue;attempts.push(line);
    const group=groups.get(line.candidate)||{candidate:line.candidate,lines:[]};group.lines.push(line);groups.set(line.candidate,group);
  }
  const ranked=[...groups.values()].map(group=>({...group,votes:group.lines.length,score:group.lines.reduce((n,line)=>n+line.confidence,0)/group.lines.length})).sort((a,b)=>b.votes-a.votes||b.score-a.score);
  const best=ranked[0],runner=ranked[1],ambiguous=!!best&&!!runner&&best.votes===runner.votes&&best.score-runner.score<8;
  const accepted=!!best&&!ambiguous&&best.score>=80&&(best.votes>=2||best.score>=94);
  return {candidate:best?.candidate||'',text:best?.lines[0].text||'',confidence:best?.score||0,accepted,ambiguous,partial:false,alternatives:ranked.slice(1,4).map(x=>x.candidate),attempts,engine:'PaddleOCR PP-OCRv5'};
}
export function neutralPlateImage(image){
  if(image.data.length!==image.width*image.height*4)return grayscale(image);
  const copy=new Uint8ClampedArray(image.data);
  // Suppress saturated red decoration, such as border blocks and registration
  // labels, while retaining neutral dark character strokes. No text is supplied.
  for(let i=0;i<copy.length;i+=4)if(copy[i]>90&&copy[i]>copy[i+1]*1.25&&copy[i]>copy[i+2]*1.25)copy[i]=copy[i+1]=copy[i+2]=255;
  return grayscale({width:image.width,height:image.height,data:copy});
}
export async function readPaddlePixels(image,report=()=>{},isCurrent=()=>true){
  const prepared=plateImageVariants(image),focused=prepared.variants[0],neutral=neutralPlateImage(image),passes=[];
  for(const [name,variant]of [['detected text row',focused],['original region without red decoration',neutral]]){
    if(!isCurrent())throw new Error('Capture changed.');
    const result=await predict(variant,report);
    if(!isCurrent())throw new Error('Capture changed.');
    passes.push({...result,width:variant.width,height:variant.height,name});
  }
  const reading=selectPaddleReading(passes);
  const partial=prepared.componentCount>=4&&reading.candidate.length<prepared.componentCount-1;
  return {...reading,partial,accepted:reading.accepted&&!partial,angleDegrees:prepared.angleDegrees,componentCount:prepared.componentCount,regionFound:prepared.regionFound,preview:focused};
}
