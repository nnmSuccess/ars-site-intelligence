import {PaddleOCR} from '@paddleocr/paddleocr-js';
import cvModule from '@techstark/opencv-js';
import * as ort from 'onnxruntime-web';
ort.env.logLevel='error';
let engine;
async function load(){
  engine??=PaddleOCR.create({
    textDetectionModelName:'PP-OCRv5_mobile_det',
    textRecognitionModelName:'PP-OCRv5_mobile_rec',
    textDetectionModelAsset:{url:new URL('/vendor/paddle/models/det.tar',self.location.origin).href},
    textRecognitionModelAsset:{url:new URL('/vendor/paddle/models/rec.tar',self.location.origin).href},
    ortOptions:{backend:'wasm',numThreads:1,wasmPaths:new URL('/vendor/paddle/runtime/',self.location.origin).href},
    fetch:async url=>{
      if(new URL(url,self.location.origin).origin!==self.location.origin)throw new Error('OCR assets must be same-origin.');
      return fetch(url,{signal:AbortSignal.timeout(45000)});
    }
  }).catch(error=>{engine=null;throw error;});
  return engine;
}
self.onmessage=async({data})=>{
  try{
    self.postMessage({id:data.id,progress:'Loading on-device plate recognition…'});
    const ocr=await load();
    self.postMessage({id:data.id,progress:'Reading plate characters…'});
    const image=new ImageData(new Uint8ClampedArray(data.pixels),data.width,data.height);
    const cv=cvModule instanceof Promise?await cvModule:cvModule;
    const mat=cv.matFromImageData(image);
    let result;
    try{[result]=await ocr.predict(mat,{textRecScoreThresh:.15});}finally{mat.delete();}
    self.postMessage({id:data.id,result:{items:result.items,metrics:result.metrics}});
  }catch(error){self.postMessage({id:data.id,error:error.message||'Plate model failed.'});}
};
