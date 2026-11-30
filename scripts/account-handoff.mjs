import {chromium} from '@playwright/test';
import readline from 'node:readline';
if(process.stdin.isTTY)process.stdin.setRawMode(true);
const lines=readline.createInterface({input:process.stdin,terminal:false});
const iterator=lines[Symbol.asyncIterator]();
console.log('Waiting for initial account credentials on hidden stdin.');
const {email,password}=JSON.parse((await iterator.next()).value);
const browser=await chromium.launch({channel:'chrome',headless:false});
try{
  const page=await browser.newPage();page.setDefaultTimeout(30000);
  await page.goto('https://ars-site-intelligence.nvnmysore.workers.dev/dashboard?view=camera');
  await page.locator('#auth-email').fill(email);await page.locator('#auth-password').fill(password);await page.locator('#login-submit').click();await page.locator('#auth-screen').waitFor({state:'hidden'});
  await page.locator('#change-password').click();await page.locator('[name="currentPassword"]').fill(password);
  console.log(JSON.stringify({stage:'choose-your-password',email,message:'Enter your own new password in Chrome and submit. Its value is not read by this helper.'}));
  const changed=await page.waitForResponse(r=>r.url().endsWith('/api/auth/password')&&r.status()===200,{timeout:0});
  if(!changed.ok())throw new Error('Password change failed.');
  console.log(JSON.stringify({stage:'password-changed',message:'Sign in with your new password in Chrome.'}));
  await page.locator('#auth-screen').waitFor({state:'visible'});await page.locator('#auth-screen').waitFor({state:'hidden',timeout:0});
  console.log(JSON.stringify({stage:'account-handoff-verified',email}));
  await iterator.next();
}finally{await browser.close();lines.close();}
