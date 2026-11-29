// Pixel-based text-row isolation and deskew. No plate text, registry or expected
// character sequence participates in choosing the region or its angle.
export function grayscale(image) {
 const {width:w,height:h,data}=image;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>40000000||![w*h,w*h*4].includes(data?.length))throw new Error('Invalid plate image.');
 const scale=Math.min(1,1000/w,650/h),width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale)),pixels=new Uint8Array(width*height),rgba=data.length===w*h*4;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=Math.min(h-1,Math.floor(y/scale))*w+Math.min(w-1,Math.floor(x/scale));pixels[y*width+x]=rgba?Math.round((299*data[i*4]+587*data[i*4+1]+114*data[i*4+2])/1000):data[i];}
 return {width,height,pixels};
}
export function otsu(pixels){const hist=new Uint32Array(256);let sum=0;for(const p of pixels){hist[p]++;sum+=p;}let count=0,weighted=0,best=-1,threshold=128;for(let i=0;i<255;i++){count+=hist[i];weighted+=i*hist[i];if(!count||count===pixels.length)continue;const delta=weighted/count-(sum-weighted)/(pixels.length-count),variance=count*(pixels.length-count)*delta*delta;if(variance>best){best=variance;threshold=i;}}return threshold;}
function components(image){const {width:w,height:h,pixels}=image,cut=Math.max(75,Math.min(190,otsu(pixels))),seen=new Uint8Array(pixels.length),queue=new Int32Array(pixels.length),found=[];
 for(let start=0;start<pixels.length;start++){if(seen[start]||pixels[start]>cut)continue;let n=1,read=0,left=w,right=0,top=h,bottom=0;queue[0]=start;seen[start]=1;
  while(read<n){const i=queue[read++],x=i%w,y=Math.floor(i/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const j=yy*w+xx;if(!seen[j]&&pixels[j]<=cut){seen[j]=1;queue[n++]=j;}}}
  const width=right-left+1,height=bottom-top+1;if(height>=Math.max(8,h*.035)&&height<h*.87&&width>=2&&width<height*2.3&&n>Math.max(12,w*h*.00004)&&n/(width*height)<.87)found.push({x:left,y:top,width,height,cx:(left+right)/2,bottom,area:n});
 }return found.sort((a,b)=>b.area-a.area).slice(0,80);
}
function median(values){const s=[...values].sort((a,b)=>a-b);return s[Math.floor(s.length/2)];}
export function findTextRow(image){const items=components(image);let best=null;
 for(let a=0;a<items.length;a++)for(let b=a+1;b<items.length;b++){const p=items[a],q=items[b];if(Math.min(p.height,q.height)/Math.max(p.height,q.height)<.64||Math.abs(p.cx-q.cx)<Math.max(p.height,q.height)*.65)continue;const slope=(q.bottom-p.bottom)/(q.cx-p.cx);if(Math.abs(slope)>.58)continue;const size=(p.height+q.height)/2;
  const row=items.filter(c=>c.height>size*.62&&c.height<size*1.5&&Math.abs(c.bottom-(p.bottom+slope*(c.cx-p.cx)))<size*.23).sort((a,b)=>a.x-b.x);
  if(row.length<3||row.length>14)continue;const span=row.at(-1).x+row.at(-1).width-row[0].x,typical=median(row.map(c=>c.height));if(span<typical*1.8)continue;
  const score=span*typical*Math.sqrt(row.length);if(best&&score<=best.score)continue;
  const mx=row.reduce((s,c)=>s+c.cx,0)/row.length,my=row.reduce((s,c)=>s+c.bottom,0)/row.length,den=row.reduce((s,c)=>s+(c.cx-mx)**2,0),fitted=row.reduce((s,c)=>s+(c.cx-mx)*(c.bottom-my),0)/den;
  best={score,items:row,slope:fitted,height:typical,count:row.length};
 }return best;
}
function rotateCrop(image,row,angleOffset=0){const angle=Math.atan(row?.slope||0)+angleOffset*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),{width:w,height:h,pixels}=image;
 const transform=(x,y)=>({x:c*x+s*y,y:-s*x+c*y});
 const corners=(row?.items||[{x:0,y:0,width:w,height:h}]).flatMap(b=>[transform(b.x,b.y),transform(b.x+b.width,b.y),transform(b.x,b.y+b.height),transform(b.x+b.width,b.y+b.height)]);
 const padding=row?Math.max(8,row.height*.12):8,minX=Math.floor(Math.min(...corners.map(p=>p.x))-padding),minY=Math.floor(Math.min(...corners.map(p=>p.y))-padding),width=Math.ceil(Math.max(...corners.map(p=>p.x))+padding-minX),height=Math.ceil(Math.max(...corners.map(p=>p.y))+padding-minY),out=new Uint8Array(width*height).fill(255);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const u=x+minX,v=y+minY,ox=c*u-s*v,oy=s*u+c*v,x0=Math.floor(ox),y0=Math.floor(oy);if(x0<0||x0>=w-1||y0<0||y0>=h-1)continue;const fx=ox-x0,fy=oy-y0;out[y*width+x]=Math.round(pixels[y0*w+x0]*(1-fx)*(1-fy)+pixels[y0*w+x0+1]*fx*(1-fy)+pixels[(y0+1)*w+x0]*(1-fx)*fy+pixels[(y0+1)*w+x0+1]*fx*fy);}
 return {width,height,pixels:out};
}
function binary(image){const threshold=otsu(image.pixels);return {...image,pixels:Uint8Array.from(image.pixels,p=>p>threshold?255:0)};}
function enlarge(image){const scale=Math.min(2,1500/image.width),width=Math.round(image.width*scale),height=Math.round(image.height*scale),pixels=new Uint8Array(width*height);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const ox=Math.max(0,Math.min(image.width-1,(x+.5)/scale-.5)),oy=Math.max(0,Math.min(image.height-1,(y+.5)/scale-.5)),x0=Math.floor(ox),y0=Math.floor(oy),x1=Math.min(image.width-1,x0+1),y1=Math.min(image.height-1,y0+1),fx=ox-x0,fy=oy-y0;pixels[y*width+x]=Math.round(image.pixels[y0*image.width+x0]*(1-fx)*(1-fy)+image.pixels[y0*image.width+x1]*fx*(1-fy)+image.pixels[y1*image.width+x0]*(1-fx)*fy+image.pixels[y1*image.width+x1]*fx*fy);}return {width,height,pixels};}
export function plateImageVariants(input){const image=grayscale(input),row=findTextRow(image),normal=rotateCrop(image,row),variants=[{...normal,name:'deskewed grayscale'},{...binary(normal),name:'deskewed threshold'}];
 if(row){for(const delta of [-2,2])variants.push({...rotateCrop(image,row,delta),name:'angle '+(delta>0?'+':'')+delta});variants.push({...binary(rotateCrop(image,row,2)),name:'angle +2 threshold'});if(normal.width<1400){const large=enlarge(normal);variants.push({...large,name:'enlarged grayscale'},{...binary(large),name:'enlarged threshold'});}}
 // Keep the untouched region as evidence too: interpolation can split a glyph
 // that was already sharp. Geometry remains independent of recognized text.
 variants.push({...image,name:'original grayscale'},{...binary(image),name:'original threshold'});
 return {angleDegrees:Math.atan(row?.slope||0)*180/Math.PI,componentCount:row?.count||0,regionFound:!!row,variants};
}
export function pgmBytes(image){const header=new TextEncoder().encode(`P5\n${image.width} ${image.height}\n255\n`),out=new Uint8Array(header.length+image.pixels.length);out.set(header);out.set(image.pixels,header.length);return out;}
