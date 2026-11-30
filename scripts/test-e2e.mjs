import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const folder=mkdtempSync(join(tmpdir(),'ars-e2e-'));
const env={...process.env,PORT:'4318',DB_PATH:join(folder,'events.sqlite'),ADMIN_EMAIL:'browser@ars.test',ADMIN_PASSWORD:'browser-test-only-password-432!',ARS_LOCAL_TRUSTED:'0',ARS_E2E_EXTERNAL:'1'};
const server=spawn(process.execPath,['server.mjs'],{env,stdio:['ignore','pipe','inherit'],windowsHide:true});
let serverExit=false;server.on('exit',()=>serverExit=true);
try{
  for(let n=0;;n++){if(serverExit)throw new Error('Browser test server exited.');try{const response=await fetch('http://127.0.0.1:4318/api/health');if(response.ok)break;}catch{}if(n>100)throw new Error('Test server did not become ready.');await new Promise(r=>setTimeout(r,100));}
  const runner=spawn(process.execPath,[createRequire(import.meta.url).resolve('@playwright/test/cli'),'test',...process.argv.slice(2)],{env,stdio:'inherit',windowsHide:true});
  process.exitCode=await new Promise(resolve=>runner.on('exit',code=>resolve(code??1)));
}finally{server.kill();}
