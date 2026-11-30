let worker,sequence=0;const pending=new Map();
function start(){
  if(!worker){worker=new Worker('/vendor/alpr/alpr-worker.js',{type:'module'});worker.onmessage=({data})=>{const task=pending.get(data.id);if(!task)return;clearTimeout(task.timer);pending.delete(data.id);data.error?task.reject(new Error(data.error)):task.resolve(data.result);};worker.onerror=()=>stopAlpr(new Error('Plate detection could not start. Reload the page and retry.'));}
  return worker;
}
function call(message,transfer=[]){return new Promise((resolve,reject)=>{const id=++sequence,w=start(),timer=setTimeout(()=>{stopAlpr(new Error('Plate detection timed out. Retry after checking your connection.'));},60000);pending.set(id,{resolve,reject,timer});w.postMessage({...message,id},transfer);});}
export const warmAlpr=()=>call({type:'warmup'});
export function analyzePlateFrame(image){const pixels=new Uint8ClampedArray(image.data);return call({type:'frame',width:image.width,height:image.height,pixels:pixels.buffer},[pixels.buffer]);}
export function stopAlpr(reason=new Error('Camera processing stopped.')){worker?.terminate();worker=null;for(const task of pending.values()){clearTimeout(task.timer);task.reject(reason);}pending.clear();}
