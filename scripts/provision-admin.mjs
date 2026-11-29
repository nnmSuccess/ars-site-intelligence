import {spawnSync} from 'node:child_process';
import readline from 'node:readline';
// Credentials arrive on stdin and are never logged or written locally.
console.log('Waiting for administrator configuration on stdin.');
if(process.stdin.isTTY)process.stdin.setRawMode(true);
const lines=readline.createInterface({input:process.stdin,terminal:false});
for await(const line of lines){
  const {email,password}=JSON.parse(line);
  if(typeof email!=='string'||typeof password!=='string'||password.length<14)throw new Error('Invalid administrator configuration.');
  const result=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','secret','bulk'],{input:JSON.stringify({ADMIN_EMAIL:email,ADMIN_PASSWORD:password}),encoding:'utf8',env:{...process.env,WRANGLER_SEND_METRICS:'false'},windowsHide:true});
  process.stdout.write(result.stdout||'');process.stderr.write(result.stderr||'');process.exitCode=result.status??1;lines.close();break;
}
