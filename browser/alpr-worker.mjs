import * as ort from 'onnxruntime-web';
import {detectorInput,plateBoxes,cropPlate,plateQuality,resizeRgb,decodePlate} from '../public/alpr-core.mjs';
ort.env.logLevel='error';ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,self.navigator.hardwareConcurrency||2):1;ort.env.wasm.wasmPaths=new URL('/vendor/paddle/runtime/',self.location.origin).href;
let loading;
function models(){return loading??=Promise.all([
  ort.InferenceSession.create('/vendor/alpr/detector.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'}),
  ort.InferenceSession.create('/vendor/alpr/recognizer.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'})
]).catch(error=>{loading=null;throw error;});}
self.onmessage=async({data})=>{
  try{
    if(data.type==='warmup'){await models();self.postMessage({id:data.id,result:{ready:true}});return;}
    const started=performance.now(),[detector,recognizer]=await models(),image={width:data.width,height:data.height,data:new Uint8ClampedArray(data.pixels)};
    const transform=detectorInput(image,512),tensor=new ort.Tensor('float32',transform.values,[1,3,512,512]);
    const preparedAt=performance.now();let detections;try{detections=await detector.run({[detector.inputNames[0]]:tensor});}finally{tensor.dispose();}const detectedAt=performance.now();
    let boxes;try{boxes=plateBoxes(detections[detector.outputNames[0]],transform,image);}finally{for(const t of Object.values(detections))t.dispose();}
    const ranked=boxes.map(box=>({box,area:box.w*box.h})).sort((a,b)=>b.area-a.area);
    if(!ranked.length){self.postMessage({id:data.id,result:{boxes:[],status:'no-plate',elapsedMs:performance.now()-started,ocrCalls:0}});return;}
    if(ranked.length>1&&ranked[1].area>ranked[0].area*.45){self.postMessage({id:data.id,result:{boxes,status:'multiple-plates',elapsedMs:performance.now()-started,ocrCalls:0}});return;}
    const box=ranked[0].box,crop=cropPlate(image,box),quality=plateQuality(crop);
    if(!quality.usable){self.postMessage({id:data.id,result:{boxes,box,quality,status:'quality',elapsedMs:performance.now()-started,ocrCalls:0}});return;}
    const pixels=resizeRgb(crop,128,64),input=new ort.Tensor('uint8',pixels,[1,64,128,3]);
    let outputs;try{outputs=await recognizer.run({[recognizer.inputNames[0]]:input});}finally{input.dispose();}
    let reading;try{const output=Object.values(outputs).find(t=>t.data.length===370);if(!output)throw new Error('Plate model output is unavailable.');reading=decodePlate(output);}finally{for(const t of Object.values(outputs))t.dispose();}
    const result={boxes,box,quality,reading,crop:{width:crop.width,height:crop.height,pixels:crop.data.buffer},status:'plate',elapsedMs:performance.now()-started,ocrCalls:1,timing:{preprocess:preparedAt-started,detector:detectedAt-preparedAt,recognizer:performance.now()-detectedAt,threads:ort.env.wasm.numThreads}};
    self.postMessage({id:data.id,result},[result.crop.pixels]);
  }catch(error){self.postMessage({id:data.id,error:error.message||'Plate detection failed.'});}
};
