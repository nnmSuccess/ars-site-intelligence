import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { openDatabase } from '../lib/sqlite.mjs';
if (process.getBuiltinModule('node:fs').existsSync('.env')) process.loadEnvFile('.env');
const database=resolve(process.env.DB_PATH||'data/ars.sqlite');
const directory=resolve('data/backups');mkdirSync(directory,{recursive:true});
const destination=resolve(directory,`ars-${new Date().toISOString().replace(/[:.]/g,'-')}.sqlite`);
const db=openDatabase(database);
try{db.backupTo(destination);console.log('Consistent backup created: '+destination);}finally{db.close();}
