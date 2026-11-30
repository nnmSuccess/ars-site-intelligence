// Pixel operations and decision policy shared by the on-device worker and tests.
export const ALPHABET='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_';
export function rgba(image){
  const {width,height,data}=image;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>8388608||data.length!==width*height*4)throw new Error('Invalid camera pixels.');
  return image;
}
export function resizeRgb(image,width,height,box={x:0,y:0,w:image.width,h:image.height}){
  rgba(image);const out=new Uint8Array(width*height*3);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const fx=Math.max(0,Math.min(image.width-1,box.x+(x+.5)*box.w/width-.5));
    const fy=Math.max(0,Math.min(image.height-1,box.y+(y+.5)*box.h/height-.5));
    const x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(image.width-1,x0+1),y1=Math.min(image.height-1,y0+1),ax=fx-x0,ay=fy-y0;
    for(let c=0;c<3;c++)out[(y*width+x)*3+c]=Math.round((image.data[(y0*image.width+x0)*4+c]*(1-ax)+image.data[(y0*image.width+x1)*4+c]*ax)*(1-ay)+(image.data[(y1*image.width+x0)*4+c]*(1-ax)+image.data[(y1*image.width+x1)*4+c]*ax)*ay);
  }
  return out;
}
export function detectorInput(image,size=512){
  rgba(image);const scale=Math.min(size/image.width,size/image.height),width=Math.round(image.width*scale),height=Math.round(image.height*scale);
  const padX=Math.floor((size-width)/2),padY=Math.floor((size-height)/2),resized=resizeRgb(image,width,height),values=new Float32Array(3*size*size);values.fill(114/255);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let c=0;c<3;c++)values[c*size*size+(y+padY)*size+x+padX]=resized[(y*width+x)*3+c]/255;
  return {values,scale,padX,padY,size};
}
export function iou(a,b){const intersection=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));return intersection/Math.max(1,a.w*a.h+b.w*b.h-intersection);}
export function plateBoxes(output,transform,image,threshold=.6){
  const {data,dims}=output;if(dims.at(-1)!==7)throw new Error('Unexpected plate detector output.');const boxes=[];
  for(let i=0;i<data.length;i+=7){
    if(data[i]!==0||data[i+5]!==0||!Number.isFinite(data[i+6])||data[i+6]<threshold)continue;
    const x=Math.max(0,(data[i+1]-transform.padX)/transform.scale),y=Math.max(0,(data[i+2]-transform.padY)/transform.scale);
    const right=Math.min(image.width,(data[i+3]-transform.padX)/transform.scale),bottom=Math.min(image.height,(data[i+4]-transform.padY)/transform.scale),w=right-x,h=bottom-y;
    if(![x,y,w,h].every(Number.isFinite)||w<24||h<8||w/h<.9||w/h>7.5)continue;
    boxes.push({x,y,w,h,confidence:data[i+6]});
  }
  const selected=[];for(const box of boxes.sort((a,b)=>b.confidence-a.confidence))if(!selected.some(existing=>iou(existing,box)>.5))selected.push(box);
  return selected.slice(0,8);
}
export function cropPlate(image,box){
  rgba(image);const x=Math.max(0,Math.floor(box.x)),y=Math.max(0,Math.floor(box.y)),width=Math.min(image.width,Math.ceil(box.x+box.w))-x,height=Math.min(image.height,Math.ceil(box.y+box.h))-y;
  const data=new Uint8ClampedArray(width*height*4);for(let row=0;row<height;row++)data.set(image.data.subarray(((y+row)*image.width+x)*4,((y+row)*image.width+x+width)*4),row*width*4);
  return {width,height,data};
}
export function plateQuality(image){
  rgba(image);const {width,height,data}=image,gray=new Float32Array(width*height);let sum=0,sum2=0,lap=0,lap2=0,n=0;
  for(let i=0;i<gray.length;i++){const v=.299*data[i*4]+.587*data[i*4+1]+.114*data[i*4+2];gray[i]=v;sum+=v;sum2+=v*v;}
  // Judge character detail inside the plate, not a sharp outer border around
  // an otherwise blank or motion-blurred rectangle.
  const mx=Math.max(1,Math.floor(width*.08)),my=Math.max(1,Math.floor(height*.12));
  for(let y=my;y<height-my;y++)for(let x=mx;x<width-mx;x++){const i=y*width+x,v=gray[i-1]+gray[i+1]+gray[i-width]+gray[i+width]-4*gray[i];lap+=v;lap2+=v*v;n++;}
  const contrast=Math.sqrt(Math.max(0,sum2/gray.length-(sum/gray.length)**2)),sharpness=n?Math.max(0,lap2/n-(lap/n)**2):0;
  const reason=width<80||height<20?'Plate too small':contrast<18?'Plate contrast too low':sharpness<28?'Plate blurred or out of focus':null;
  return {usable:!reason,reason,width,height,contrast,sharpness,score:Math.log1p(sharpness)*Math.min(width,500)*Math.min(contrast,80)};
}
export function decodePlate(output){
  const values=output.data;if(values.length!==10*ALPHABET.length)throw new Error('Unexpected plate recognition output.');
  const chars=[],confidences=[];for(let slot=0;slot<10;slot++){let best=0;for(let c=1;c<ALPHABET.length;c++)if(values[slot*ALPHABET.length+c]>values[slot*ALPHABET.length+best])best=c;chars.push(ALPHABET[best]);confidences.push(values[slot*ALPHABET.length+best]);}
  const raw=chars.join(''),decoded=raw.replace(/_+$/,''),text=decoded.replaceAll('_','?');
  const scores=confidences.slice(0,decoded.length),characterConfidence=scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:0,minimum=scores.length?Math.min(...scores):0;
  const firstPad=chars.indexOf('_'),terminationConfidence=firstPad<0?null:confidences[firstPad],uncertainEnding=terminationConfidence!==null&&terminationConfidence<.9;
  const confidence=Math.min(characterConfidence,terminationConfidence??1),candidate=/^[A-Z0-9]{3,10}$/.test(decoded)?decoded:'';
  // Padding is an end-of-plate prediction, not proof that the physical plate ends.
  // A weak blank must not turn a confident prefix into a confirmed complete read.
  return {candidate,text,raw,confidence,characterConfidence,minimum,terminationConfidence,uncertainEnding,charConfidence:scores,accepted:!!candidate&&confidence>=.9&&minimum>=.65&&!uncertainEnding};
}
export class PlateConsensus {
  constructor(){this.reset();}
  reset(){this.box=null;this.samples=[];this.lastSeen=0;this.trackId=0;this.lastTimestamp=-1;}
  miss(now){if(now-this.lastSeen>900){this.box=null;this.samples=[];}return {confirmed:false,candidate:'',reason:'No plate detected'};}
  observe(box,reading,quality,now){
    if(!Number.isFinite(now)||now<=this.lastTimestamp)return {confirmed:false,candidate:'',reason:'Waiting for a fresh frame'};
    this.lastTimestamp=now;
    const same=this.box&&now-this.lastSeen<900&&(iou(this.box,box)>.12||(Math.hypot(this.box.x+this.box.w/2-box.x-box.w/2,this.box.y+this.box.h/2-box.y-box.h/2)<Math.max(this.box.w,box.w)*.65&&Math.min(this.box.w,box.w)/Math.max(this.box.w,box.w)>.5));
    if(!same){this.samples=[];this.trackId++;}this.box=box;this.lastSeen=now;
    this.samples=this.samples.filter(item=>now-item.time<1400);
    if(quality.usable&&reading.accepted)this.samples.push({candidate:reading.candidate,confidence:reading.confidence,time:now,quality:quality.score});
    this.samples=this.samples.slice(-7);
    const votes=new Map();for(const sample of this.samples){const list=votes.get(sample.candidate)||[];list.push(sample);votes.set(sample.candidate,list);}
    const ranked=[...votes].sort((a,b)=>b[1].length-a[1].length),best=ranked[0];
    const confirmed=!!best&&best[0]===reading.candidate&&reading.accepted&&quality.usable&&best[1].length>=3&&best[1].at(-1).time-best[1][0].time>=100&&(!ranked[1]||best[1].length>=ranked[1][1].length+2);
    return {confirmed,candidate:confirmed?best[0]:'',suggestion:reading.candidate,observations:best?.[1].length||0,trackId:this.trackId,reason:quality.reason||(reading.accepted?'Checking successive frames':reading.uncertainEnding?'Plate ending uncertain':'Characters uncertain')};
  }
}
