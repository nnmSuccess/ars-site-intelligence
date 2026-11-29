import {mkdirSync,copyFileSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
await build({entryPoints:['worker.mjs'],outfile:'dist/server/index.js',bundle:true,format:'esm',platform:'browser',logLevel:'warning'});
function check(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const file=join(dir,entry.name);if(entry.isDirectory())check(file);else if(statSync(file).size>25*1024*1024)throw new Error('Asset exceeds 25 MiB: '+file);}}
check('public');copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
const worker=readFileSync('dist/server/index.js');console.log(`Built production Worker: ${worker.length} bytes; ${gzipSync(worker).length} bytes gzip. OCR uses the static-assets binding.`);
