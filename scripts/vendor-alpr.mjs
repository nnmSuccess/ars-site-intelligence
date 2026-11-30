import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {readFileSync,writeFileSync,mkdirSync,existsSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
const requireSdk=createRequire(import.meta.resolve('@paddleocr/paddleocr-js'));
const ort=dirname(requireSdk.resolve('onnxruntime-web'));
const root='public/vendor/alpr';mkdirSync(root,{recursive:true});
const files=[
  ['detector.onnx','https://github.com/ankandrew/open-image-models/releases/download/assets/yolo-v9-t-512-license-plates-end2end.onnx'],
  ['recognizer.onnx','https://github.com/ankandrew/fast-plate-ocr/releases/download/arg-plates/cct_s_v2_global.onnx'],
  ['plate-config.yaml','https://github.com/ankandrew/fast-plate-ocr/releases/download/arg-plates/cct_s_v2_global_plate_config.yaml']
];
const records=[];
for(const[name,url]of files){const file=root+'/'+name;if(!existsSync(file)){const response=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!response.ok)throw new Error('Model download failed: '+response.status);writeFileSync(file,new Uint8Array(await response.arrayBuffer()));}records.push({file,url,bytes:statSync(file).size,sha256:createHash('sha256').update(readFileSync(file)).digest('hex')});}
await build({entryPoints:['browser/alpr-worker.mjs'],outfile:root+'/alpr-worker.js',bundle:true,format:'esm',minify:true,platform:'browser',alias:{'onnxruntime-web':join(ort,'ort.wasm.min.mjs')},logLevel:'warning'});
const worker=root+'/alpr-worker.js';records.push({file:worker,source:'Bundled source in browser/alpr-worker.mjs with locked ONNX Runtime Web',bytes:statSync(worker).size,sha256:createHash('sha256').update(readFileSync(worker)).digest('hex')});
writeFileSync('licenses/alpr-assets.json',JSON.stringify({detector:'YOLOv9-t 512 license plates',recognizer:'CCT-S v2 global',runtime:'onnxruntime-web@1.31.1',license:'MIT',weightsLicenseConfirmation:'https://github.com/ankandrew/fast-plate-ocr/issues/98',files:records},null,2)+'\n');
console.log('Prepared dedicated on-device plate detector and recognizer.');
