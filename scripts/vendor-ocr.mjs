import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const require=createRequire(import.meta.url);
const tess=path.dirname(require.resolve('tesseract.js/package.json'));
const core=path.dirname(require.resolve('tesseract.js-core/package.json',{paths:[tess]}));
const destination='public/vendor';mkdirSync(destination+'/core',{recursive:true});mkdirSync(destination+'/lang',{recursive:true});mkdirSync('licenses',{recursive:true});
const copied=[];
function copy(from,to){copyFileSync(from,to);copied.push(to);}
for(const filename of ['tesseract.min.js','tesseract.min.js.LICENSE.txt','worker.min.js','worker.min.js.LICENSE.txt'])if(readdirSync(tess+'/dist').includes(filename))copy(tess+'/dist/'+filename,destination+'/'+filename);
for(const filename of ['tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'])copy(core+'/'+filename,destination+'/core/'+filename);
copy(tess+'/LICENSE.md','licenses/TESSERACT-JS-LICENSE');copy(core+'/LICENSE','licenses/TESSERACT-CORE-LICENSE');
// Preserve license texts from installed dependency packages alongside redistributed bundles.
mkdirSync('licenses/dependencies',{recursive:true});
for(const entry of readdirSync('node_modules/.pnpm',{withFileTypes:true}).filter(e=>e.isDirectory()&&e.name!=='node_modules')){
 const parent='node_modules/.pnpm/'+entry.name+'/node_modules';
 for(const dep of readdirSync(parent,{withFileTypes:true}).filter(e=>e.isDirectory())){
  if(dep.name.startsWith('@'))continue;
  for(const f of readdirSync(parent+'/'+dep.name).filter(n=>/^(license|licence|copying|notice)(\.|$)/i.test(n)))copyFileSync(parent+'/'+dep.name+'/'+f,'licenses/dependencies/'+entry.name+'-'+f);
 }
}
const lang=destination+'/lang/eng.traineddata.gz';
const response=await fetch('https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz');
if(!response.ok)throw new Error('English OCR model download failed: '+response.status);
writeFileSync(lang,Buffer.from(await response.arrayBuffer()));copied.push(lang);
for(const [url,filename]of [['https://raw.githubusercontent.com/DanBloomberg/leptonica/master/leptonica-license.txt','LEPTONICA-LICENSE'],['https://raw.githubusercontent.com/tesseract-ocr/tessdata_best/main/LICENSE','TESSDATA-LICENSE'],['https://raw.githubusercontent.com/feross/buffer/v6.0.3/LICENSE','dependencies/buffer-6.0.3-LICENSE'],['https://raw.githubusercontent.com/feross/ieee754/v1.2.1/LICENSE','dependencies/ieee754-1.2.1-LICENSE']]){
 const r=await fetch(url);if(!r.ok)throw new Error('License download failed: '+filename);writeFileSync('licenses/'+filename,await r.text());
}
const manifest={tesseractJs:'6.0.1',tesseractCore:JSON.parse(readFileSync(core+'/package.json')).version,englishModel:'@tesseract.js-data/eng@1.0.0/4.0.0_best_int',files:copied.map(file=>({file,bytes:readFileSync(file).length,sha256:createHash('sha256').update(readFileSync(file)).digest('hex')}))};
writeFileSync('licenses/ocr-assets.json',JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify({assets:manifest.files.length,bytes:manifest.files.reduce((n,f)=>n+f.bytes,0)}));
