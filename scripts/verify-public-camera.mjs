import {chromium,expect} from '@playwright/test';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const base=process.env.ARS_LIVE_URL||'https://ars-site-intelligence.nvnmysore.workers.dev';
const browser=await chromium.launch({channel:'chrome',headless:!process.argv.includes('--keep-open')});
try {
  const page=await browser.newPage({viewport:{width:1440,height:1100}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const health=await(await page.request.get(base+'/api/health')).json();expect(health.version).toBe('0.5.2');
  await page.goto(base+'/camera');
  await expect(page.locator('#auth-screen')).toHaveCount(0);
  await expect(page.locator('#camera-start')).toBeVisible();
  await page.locator('.camera-examples summary').click();
  await page.locator('#camera-sample').click();
  await page.locator('#camera-read').click();
  await expect(page.locator('#reviewed-plate')).toHaveValue('ARS204',{timeout:60000});
  await expect(page.locator('#ocr-raw')).toHaveValue('ARS204');await expect(page.locator('#ocr-attempts')).toContainText('Model tokens (underscore = padding): ARS204____');
  await expect(page.locator('#preprocessing-note')).toContainText('CCT-S');
  const sample='ARS204';
  for(const[name,expected]of [['vehicle.png','5AU5341'],['plate1.png','AD799KB'],['plate2.png','KRW301']]){
    await page.locator('#camera-file').setInputFiles(fileURLToPath(new URL('../test/fixtures/alpr/'+name,import.meta.url)));
    await expect(page.locator('#camera-state')).toHaveText('LOCAL PHOTO');await page.locator('#camera-read').click();
    await expect(page.locator('#reviewed-plate')).toHaveValue(expected,{timeout:60000});
  }
  await page.locator('#reviewed-plate').fill('PUBLIC123');
  await expect(page.locator('#camera-save')).toBeDisabled();
  for(const path of ['/api/events','/api/export','/api/auth/users'])expect((await page.request.get(base+path)).status()).toBe(401);
  expect((await page.request.post(base+'/api/poc/events',{headers:{Origin:base,'X-ARS-Request':'dashboard'},data:{}})).status()).toBe(401);
  mkdirSync('artifacts',{recursive:true});
  await page.screenshot({path:'artifacts/public-live-camera.png',fullPage:true});
  await page.locator('#camera-file').setInputFiles(fileURLToPath(new URL('../test/fixtures/alpr/no-plate-person.png',import.meta.url)));
  await expect(page.locator('#camera-state')).toHaveText('LOCAL PHOTO');await page.locator('#camera-read').click();
  await expect(page.locator('#detection-status')).toContainText('no license plate detected',{timeout:60000});
  await expect(page.locator('#frame-snapshot')).toBeHidden();await expect(page.locator('#reviewed-plate')).toHaveValue('');
  await page.getByRole('link',{name:'Sign in for saved events'}).click();
  await expect(page.locator('#auth-screen')).toBeVisible();
  expect(errors).toEqual([]);
  await page.goto(base+'/camera');
  await expect(page.locator('#camera-start')).toBeVisible();
  console.log(JSON.stringify({stage:'public-camera-verified',url:base+'/camera',recognized:[sample,'5AU5341','AD799KB','KRW301'],personSceneRejected:true,correction:true,unauthenticatedRecordsBlocked:true,errors,screenshot:'artifacts/public-live-camera.png',hardwareAcceptance:'Fresh hardware acceptance for this release is separate; this run checks live public access, real plate photos, sample OCR and person-only rejection.'}));
  if(process.argv.includes('--keep-open'))await new Promise(resolve=>page.once('close',resolve));
} finally {await browser.close();}
