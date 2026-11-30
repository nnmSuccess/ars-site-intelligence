import {chromium} from '@playwright/test';
import readline from 'node:readline';
if(process.stdin.isTTY)process.stdin.setRawMode(true);
const lines=readline.createInterface({input:process.stdin,terminal:false});
console.log('Waiting for live verification credentials on hidden stdin.');
for await(const line of lines){
 const {email,password,plate}=JSON.parse(line),base='https://ars-site-intelligence.nvnmysore.workers.dev';
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext(),page=await context.newPage();page.setDefaultTimeout(30000);
  await page.goto(base+'/dashboard?view=camera');await page.locator('#auth-email').fill(email);await page.locator('#auth-password').fill(password);await page.locator('#login-submit').click();await page.locator('#auth-screen').waitFor({state:'hidden'});
  await page.reload();await page.locator('#auth-screen').waitFor({state:'hidden'});
  const data=await(await context.request.get(base+'/api/events?q='+plate)).json(),event=data.events.find(e=>e.source_kind==='webcam-poc'&&e.plate===plate);
  if(!event)throw new Error('Reviewed hardware event was not found in the production API.');
  const payload={eventId:event.external_id,source:'webcam',plate:event.plate,recognizedPlate:event.recognized_plate,ocrText:event.ocr_text,direction:event.direction,occurredAt:event.occurred_at,confidence:event.confidence,reviewed:true};
  const replay=await context.request.post(base+'/api/poc/events',{data:payload,headers:{Origin:base,'X-ARS-Request':'dashboard'}});
  if(replay.status()!==200||!(await replay.json()).duplicate)throw new Error('Live exact retry was not deduplicated.');
  await page.locator('#camera-history').click();await page.locator('#search').fill(plate);await page.locator('#events-body tr').filter({hasText:plate}).first().waitFor();
  const csv=await(await context.request.get(base+'/api/export?q='+plate)).text();if(!csv.includes(plate)||!csv.includes('webcam-poc'))throw new Error('Live export omitted the hardware event.');
  console.log(JSON.stringify({stage:'live-hardware-record-verified',eventId:event.id,plate:event.plate,originalOCR:event.recognized_plate,corrected:!!event.plate_edited,source:event.source_kind,reload:true,search:true,csv:true,duplicateRetry:true}));
 }finally{await browser.close();lines.close();}break;
}
