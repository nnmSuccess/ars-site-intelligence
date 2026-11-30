import {chromium} from '@playwright/test';
import readline from 'node:readline';
import {mkdirSync,writeFileSync} from 'node:fs';
if(process.stdin.isTTY)process.stdin.setRawMode(true);
const lines=readline.createInterface({input:process.stdin,terminal:false});
const iterator=lines[Symbol.asyncIterator]();
console.log('Waiting for live acceptance credentials on stdin.');
const {email,password,debug=false}=JSON.parse((await iterator.next()).value);
const base='https://ars-site-intelligence.nvnmysore.workers.dev';
const browser=await chromium.launch({channel:'chrome',headless:false});
const context=await browser.newContext({viewport:{width:1440,height:1100}});
if(debug)await context.grantPermissions(['camera'],{origin:base});
const page=await context.newPage();
page.setDefaultTimeout(30000);
page.setDefaultNavigationTimeout(45000);
try{
  const health=await(await context.request.get(base+'/api/health')).json();
  if(health.version!=='0.5.2')throw new Error('Live version is not 0.5.2.');
  if((await context.request.get(base+'/api/events')).status()!==401)throw new Error('Unauthenticated access was not rejected.');
  await page.goto(base+'/dashboard?view=camera');await page.locator('#auth-email').fill(email);await page.locator('#auth-password').fill(password);await page.locator('#login-submit').click();await page.locator('#auth-screen').waitFor({state:'hidden'});
  await page.locator('.camera-examples summary').click();await page.locator('#camera-sample').click();await page.locator('#camera-read').click();await page.locator('#reviewed-plate:enabled').waitFor({timeout:60000});
  const read=await page.locator('#reviewed-plate').inputValue();if(read!=='ARS204')throw new Error('Live sample OCR returned '+read);
  const plate='LIVE'+Date.now().toString(36).slice(-5).toUpperCase();
  await page.locator('#reviewed-plate').fill(plate);await page.locator('#camera-reviewed').check();await page.locator('#camera-save').click();await page.locator('#camera-result').filter({hasText:'Saved '+plate}).waitFor();
  await page.reload();await page.locator('#auth-screen').waitFor({state:'hidden'});
  const data=await(await context.request.get(base+'/api/events?q='+plate)).json();if(data.total!==1||data.events[0].plate_edited!==1)throw new Error('Live persistence/correction check failed.');
  console.log(JSON.stringify({stage:'live-sample-verified',version:health.version,ocr:read,savedPlate:plate,eventId:data.events[0].id,databasePersistence:true}));
  await page.locator('#camera-start').click();
  console.log(JSON.stringify({stage:'hardware-permission-requested',message:'Allow this website to use the real laptop camera in Chrome.'}));
  await page.locator('#camera-state').filter({hasText:'LIVE · LOCAL'}).waitFor({timeout:120000}).catch(async()=>{throw new Error('Actual camera did not start: '+await page.locator('#camera-message').textContent());});
  const before=await page.locator('#camera-video').evaluate(v=>v.currentTime);
  await page.waitForFunction(previous=>document.querySelector('#camera-video').currentTime>previous+.5,before,{timeout:10000});
  console.log(JSON.stringify({stage:'hardware-preview-verified',video:await page.locator('#camera-video').evaluate(v=>({width:v.videoWidth,height:v.videoHeight,readyState:v.readyState,time:v.currentTime,device:v.srcObject.getVideoTracks()[0].label})),message:'Hold a known printed plate inside the guide. Awaiting capture command.'}));
  for await(const line of { [Symbol.asyncIterator]:()=>iterator }){
    const command=JSON.parse(line);
    if(command.action==='close')break;
    if(command.action==='capture'){
      await page.locator('#camera-read').click();await page.locator('#reviewed-plate:enabled').waitFor({timeout:60000});
      const recognized=await page.locator('#reviewed-plate').inputValue();
      if(debug){const image=await page.locator('#plate-crop').evaluate(canvas=>canvas.toDataURL('image/png'));mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/hardware-crop.png',Buffer.from(image.split(',')[1],'base64'));console.log(JSON.stringify({stage:'hardware-debug-crop',path:'artifacts/hardware-crop.png',attempts:await page.locator('#ocr-attempts').textContent(),geometry:await page.locator('#preprocessing-note').textContent()}));}
      console.log(JSON.stringify({stage:'hardware-ocr',recognized,expected:command.expectedPlate,status:await page.locator('#camera-message').textContent()}));
      if(!command.expectedPlate||!recognized||recognized.replace(/[ -]/g,'')!==command.expectedPlate.toUpperCase().replace(/[ -]/g,''))continue;
      await page.locator('#camera-reviewed').check();await page.locator('#camera-save').click();await page.locator('#camera-result').filter({hasText:'Saved '+recognized}).waitFor();
      const saved=await(await context.request.get(base+'/api/events?q='+encodeURIComponent(recognized)+'&source=poc')).json();
      if(!saved.events.some(e=>e.source_kind==='webcam-poc'&&e.plate===recognized.replace(/[ -]/g,'')))throw new Error('Hardware Save not found in D1.');
      console.log(JSON.stringify({stage:'hardware-accepted',recognized,result:await page.locator('#camera-result').textContent()}));
      await page.locator('#camera-stop').click();break;
    }
  }
}finally{await browser.close();lines.close();}
