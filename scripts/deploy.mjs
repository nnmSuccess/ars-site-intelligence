import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
// Resolve the account's existing database before migrations; never invent a resource ID.
const cli = join(dirname(createRequire(import.meta.url).resolve('wrangler/package.json')),'bin/wrangler.js');
const run = (args, capture=false) => {
  const result=spawnSync(process.execPath,[cli,...args],{stdio:capture?['ignore','pipe','inherit']:'inherit',encoding:'utf8',env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
  if(result.status!==0)throw new Error(`Wrangler ${args[0]} failed (${result.status}).`);
  return result.stdout;
};
run(['whoami']);
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
const databases=JSON.parse(run(['d1','list','--json'],true));
const name=config.d1_databases[0].database_name;
let database=databases.find(db=>db.name===name);
if(!database){run(['d1','create',name]);database=JSON.parse(run(['d1','list','--json'],true)).find(db=>db.name===name);}
if(!database?.uuid)throw new Error('Could not resolve the production database. Nothing was deployed.');
if(config.d1_databases[0].database_id&&config.d1_databases[0].database_id!==database.uuid)throw new Error('Configured database ID differs from the account database. Resolve this explicitly before deployment.');
config.d1_databases[0].database_id=database.uuid;
writeFileSync('wrangler.jsonc',JSON.stringify(config,null,2)+'\n');
run(['d1','migrations','apply','DB','--remote']);
run(['deploy']);
