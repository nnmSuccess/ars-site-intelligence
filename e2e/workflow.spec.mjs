import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const password='browser-test-only-password-432!';
async function signIn(page,email='browser@ars.test'){
  await page.goto('/dashboard?view=camera');await page.locator('#auth-email').fill(email);await page.locator('#auth-password').fill(password);await page.locator('#login-submit').click();await expect(page.locator('#auth-screen')).toBeHidden();await expect(page.locator('#sync-label')).toHaveText('Dashboard synced to durable storage');
}
async function sample(page){await page.locator('.camera-examples summary').click();await page.locator('#camera-sample').click();await expect(page.locator('#camera-state')).toHaveText('SYNTHETIC SAMPLE');await page.locator('#camera-read').click();await expect(page.locator('#reviewed-plate')).toBeEnabled({timeout:60000});}
test('real OCR, correction, review, save, reload, alerts, filters and CSV',async({page},info)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await signIn(page);await sample(page);
  await expect(page.locator('#reviewed-plate')).toHaveValue('ARS204');
  await expect(page.locator('#ocr-raw')).toHaveValue('ARS204');await expect(page.locator('#ocr-attempts')).toContainText('Model tokens (underscore = padding): ARS204____');
  await expect(page.locator('#preprocessing-note')).toContainText('CCT-S');
  const plate={chromium:'QA101CH',firefox:'QA102FF',webkit:'QA103WK'}[info.project.name];
  await page.locator('#reviewed-plate').fill(plate);
  await page.locator('#camera-save').click();await expect(page.locator('#camera-result')).not.toContainText('Saved');
  await page.locator('#camera-reviewed').check();
  const pending=page.waitForRequest(r=>r.url().endsWith('/api/poc/events')&&r.method()==='POST');
  await page.locator('#camera-save').click();const save=await pending;
  await expect(page.locator('#camera-result')).toContainText('Saved '+plate);
  const replay=await page.request.post('/api/poc/events',{data:save.postDataJSON(),headers:{Origin:'http://127.0.0.1:4318','X-ARS-Request':'dashboard'}});expect(replay.status()).toBe(200);expect((await replay.json()).duplicate).toBe(true);
  await page.reload();await expect(page.locator('#auth-screen')).toBeHidden();await page.locator('#camera-history').click();await page.locator('#search').fill(plate);await expect(page.locator('#events-body tr')).toHaveCount(1);await expect(page.locator('#events-body')).toContainText(plate);
  const download=page.waitForEvent('download');await page.locator('#export-button').click();const csv=readFileSync(await(await download).path(),'utf8');expect(csv).toContain(plate);expect(csv).toContain('ARS204');expect(csv).toContain('sample-poc');
  await page.locator('[data-page="alerts"]').click();await page.locator('#search').fill(plate);await expect(page.locator('#events-body')).toContainText(plate);await page.locator('#events-body [data-detail]').first().click();await page.locator('#ack-button').click();await expect(page.locator('#events-body')).not.toContainText(plate);
  await page.locator('#logout').click();await expect(page.locator('#auth-screen')).toBeVisible();expect((await page.request.get('/api/events')).status()).toBe(401);expect(errors).toEqual([]);
});
test('several uploaded plates use the real browser OCR engine',async({page})=>{
  await signIn(page);await page.locator('.camera-examples summary').click();
  for(const plate of ['ARS204','CON482','TX7129']){await page.locator('#camera-file').setInputFiles('test/fixtures/'+plate+'.png');await expect(page.locator('#camera-state')).toHaveText('LOCAL PHOTO');await page.locator('#crop-full').click();await page.locator('#camera-read').click();await expect(page.locator('#reviewed-plate')).toBeEnabled({timeout:60000});await expect(page.locator('#reviewed-plate')).toHaveValue(plate);}
  await page.locator('#camera-file').setInputFiles('test/fixtures/blank.png');await expect(page.locator('#camera-state')).toHaveText('LOCAL PHOTO');await page.locator('#camera-read').click();await expect(page.locator('#detection-status')).toContainText('no license plate detected',{timeout:60000});await expect(page.locator('#reviewed-plate')).toBeDisabled();await expect(page.locator('#reviewed-plate')).toHaveValue('');await expect(page.locator('#frame-snapshot')).toBeHidden();await expect(page.locator('#camera-save')).toBeDisabled();
});
test('permission denial clears samples and gives a recoverable error',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{throw new DOMException('Test denied','NotAllowedError');}}});});await signIn(page);await sample(page);await page.locator('#camera-start').click();await expect(page.locator('#camera-state')).toHaveText('NO CAMERA');await expect(page.locator('#camera-message')).toContainText('permission was denied');await expect(page.locator('#camera-read')).toBeDisabled();await expect(page.locator('#reviewed-plate')).toHaveValue('');
});
test('simulated webcam supplies continuous frames through recognition and durable saving',async({page},info)=>{
  test.skip(info.project.name!=='chromium','File-backed fake video is Chromium-specific; hardware acceptance is separate.');
  await signIn(page);await page.locator('#camera-start').click();await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');
  await expect.poll(()=>page.locator('#camera-video').evaluate(v=>v.videoWidth)).toBe(1280);
  const time=await page.locator('#camera-video').evaluate(v=>v.currentTime);await expect.poll(()=>page.locator('#camera-video').evaluate(v=>v.currentTime)).toBeGreaterThan(time+.3);
  await page.locator('#camera-read').click();await expect(page.locator('#reviewed-plate')).toHaveValue('ABC1234',{timeout:60000});
  await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');await page.locator('#camera-reviewed').check();await page.locator('#camera-save').click();await expect(page.locator('#camera-result')).toContainText('Source: webcam-poc');await page.locator('#camera-stop').click();await expect(page.locator('#camera-state')).toHaveText('OFFLINE');
});
test('admin user controls issue a viewer account and server rejects its writes',async({page},info)=>{
  await signIn(page);await page.locator('#manage-users').click();const email='viewer-'+info.project.name+'@ars.test';await page.locator('#account-form [name="email"]').fill(email);await page.locator('#account-form [name="password"]').fill(password);await page.locator('#account-form button').click();await expect(page.locator('#account-error')).toHaveText('Account created.');await page.locator('#accounts-close').click();await page.locator('#logout').click();await signIn(page,email);await expect(page.locator('#manage-users')).toBeHidden();await expect(page.locator('#camera-save-form')).toBeHidden();expect((await page.request.post('/api/poc/events',{data:{},headers:{Origin:'http://127.0.0.1:4318','X-ARS-Request':'dashboard'}})).status()).toBe(403);expect((await page.request.get('/api/auth/users')).status()).toBe(403);
});
