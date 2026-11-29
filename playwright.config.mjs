import {defineConfig} from '@playwright/test';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const folder=mkdtempSync(join(tmpdir(),'ars-browser-'));
export default defineConfig({
  testDir:'e2e', timeout:90000, workers:1, fullyParallel:false,
  reporter:[['list'],['html',{open:'never'}]],
  use:{baseURL:'http://127.0.0.1:4318',viewport:{width:1440,height:1100},trace:'retain-on-failure',screenshot:'only-on-failure'},
  webServer:process.env.ARS_E2E_EXTERNAL==='1'?undefined:{command:'node server.mjs',url:'http://127.0.0.1:4318/api/health',reuseExistingServer:false,env:{PORT:'4318',DB_PATH:join(folder,'events.sqlite'),ADMIN_EMAIL:'browser@ars.test',ADMIN_PASSWORD:'browser-test-only-password-432!',ARS_LOCAL_TRUSTED:'0'}},
  projects:[
    {name:'chromium',use:{browserName:'chromium',launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+resolve('artifacts/plate.y4m')]}}},
    {name:'firefox',use:{browserName:'firefox'}},
    {name:'webkit',use:{browserName:'webkit'}}
  ]
});
