import {chromium,expect} from '@playwright/test';
import {mkdirSync} from 'node:fs';

const base=process.env.ARS_LIVE_URL||'https://ars-site-intelligence.nvnmysore.workers.dev';
const browser=await chromium.launch({channel:'chrome',headless:!process.argv.includes('--keep-open')});
try {
  const page=await browser.newPage({viewport:{width:1440,height:1100}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'/camera');
  await expect(page.locator('#auth-screen')).toHaveCount(0);
  await expect(page.locator('#camera-start')).toBeVisible();
  await page.locator('.camera-examples summary').click();
  await page.locator('#camera-sample').click();
  await page.locator('#camera-read').click();
  await expect(page.locator('#reviewed-plate')).toHaveValue('ARS204',{timeout:60000});
  await expect(page.locator('#preprocessing-note')).toContainText('PaddleOCR');
  await page.locator('#reviewed-plate').fill('PUBLIC123');
  await expect(page.locator('#camera-save')).toBeDisabled();
  for(const path of ['/api/events','/api/export','/api/auth/users'])expect((await page.request.get(base+path)).status()).toBe(401);
  expect((await page.request.post(base+'/api/poc/events',{headers:{Origin:base,'X-ARS-Request':'dashboard'},data:{}})).status()).toBe(401);
  mkdirSync('artifacts',{recursive:true});
  await page.screenshot({path:'artifacts/public-live-camera.png',fullPage:true});
  await page.getByRole('link',{name:'Sign in for saved events'}).click();
  await expect(page.locator('#auth-screen')).toBeVisible();
  expect(errors).toEqual([]);
  await page.goto(base+'/camera');
  await expect(page.locator('#camera-start')).toBeVisible();
  console.log(JSON.stringify({stage:'public-camera-verified',url:base+'/camera',recognized:'ARS204',correction:true,unauthenticatedRecordsBlocked:true,errors,screenshot:'artifacts/public-live-camera.png',hardwareAcceptance:'Previous real-camera acceptance remains recorded separately; this run checks live public access and real sample OCR.'}));
  if(process.argv.includes('--keep-open'))await new Promise(resolve=>page.once('close',resolve));
} finally {await browser.close();}
