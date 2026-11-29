import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,existsSync,statSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const requireSdk=createRequire(import.meta.resolve('@paddleocr/paddleocr-js'));
const ort=dirname(requireSdk.resolve('onnxruntime-web'));
const out='public/vendor/paddle';mkdirSync(out+'/runtime',{recursive:true});mkdirSync(out+'/models',{recursive:true});
await build({entryPoints:['browser/paddle-worker.mjs'],outdir:out,entryNames:'plate-worker',bundle:true,format:'esm',splitting:true,minify:true,platform:'browser',external:['fs','path','crypto'],alias:{'@techstark/opencv-js':requireSdk.resolve('@techstark/opencv-js'),'onnxruntime-web':join(ort,'ort.wasm.min.mjs')},logLevel:'warning'});
for(const file of ['ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'])copyFileSync(join(ort,file),out+'/runtime/'+file);
const sources=[['PP-OCRv5_mobile_det_onnx_infer.tar','det.tar'],['PP-OCRv5_mobile_rec_onnx_infer.tar','rec.tar']];
const manifest=[];
for(const [name,target]of sources){
  const url='https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/'+name;
  const file=out+'/models/'+target,cached='artifacts/models/'+name;
  if(existsSync(cached))copyFileSync(cached,file);else if(!existsSync(file)){const response=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!response.ok)throw new Error('Model download failed: '+response.status);writeFileSync(file,new Uint8Array(await response.arrayBuffer()));}
  manifest.push({file,url,bytes:statSync(file).size,sha256:createHash('sha256').update(readFileSync(file)).digest('hex')});
}
for(const [name,packageRoot]of [['PADDLEOCR',dirname(dirname(fileURLToPath(import.meta.resolve('@paddleocr/paddleocr-js'))))],['ONNXRUNTIME',join(ort,'..')],['OPENCV',join(dirname(requireSdk.resolve('@techstark/opencv-js')),'..')]]){
  // Dependency notices are added separately when a package omits its license.
  const license=join(packageRoot,'LICENSE');if(existsSync(license))copyFileSync(license,'licenses/'+name+'-LICENSE');
}
for(const[name,url]of [['PADDLEOCR','https://raw.githubusercontent.com/PaddlePaddle/PaddleOCR/main/LICENSE'],['ONNXRUNTIME','https://raw.githubusercontent.com/Microsoft/onnxruntime/main/LICENSE']]){
  if(!existsSync('licenses/'+name+'-LICENSE')){const response=await fetch(url);if(!response.ok)throw new Error('License download failed.');writeFileSync('licenses/'+name+'-LICENSE',await response.text());}
}
let yamlRoot=dirname(requireSdk.resolve('js-yaml'));while(!existsSync(join(yamlRoot,'package.json')))yamlRoot=dirname(yamlRoot);
copyFileSync(join(yamlRoot,'LICENSE'),'licenses/dependencies/js-yaml-LICENSE');
function recordRuntime(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const file=join(dir,entry.name).replaceAll('\\','/');if(entry.isDirectory()){if(entry.name!=='models')recordRuntime(file);}else manifest.push({file,source:'Pinned npm browser runtime; see pnpm-lock.yaml',bytes:statSync(file).size,sha256:createHash('sha256').update(readFileSync(file)).digest('hex')});}}
recordRuntime(out);
writeFileSync('licenses/paddle-assets.json',JSON.stringify({sdk:'@paddleocr/paddleocr-js@0.4.2',runtime:'onnxruntime-web@1.31.1',modelsLicense:'Apache-2.0',source:'https://github.com/PaddlePaddle/PaddleOCR',files:manifest},null,2)+'\n');
console.log('Prepared self-hosted PaddleOCR models, runtime and browser worker.');
