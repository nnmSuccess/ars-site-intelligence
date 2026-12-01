import {test,expect} from '@playwright/test';
test('signed-in auto pilot starts camera, saves without review clicks and suppresses repeats',async({page},info)=>{
 test.skip(info.project.name!=='chromium','Uses Chromium file-backed video.');
 await page.goto('/dashboard?view=camera&auto=1');await page.locator('#auth-email').fill('browser@ars.test');await page.locator('#auth-password').fill('browser-test-only-password-432!');await page.locator('#login-submit').click();
 await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL',{timeout:15000});await expect(page.locator('#camera-result')).toContainText('Automatically saved ABC1234',{timeout:60000});
 await expect(page.locator('#camera-save-form')).toBeHidden();await expect(page.locator('#camera-device')).toBeEnabled();
 const records=async()=>(await(await page.request.get('/api/events?q=ABC1234&source=poc')).json()).events.filter(e=>e.source_kind==='webcam-auto-unreviewed');
 await expect.poll(async()=>(await records()).length).toBe(1);await page.waitForTimeout(2000);expect((await records()).length).toBe(1);expect((await records())[0].ocr_text).toBe('ABC1234');
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await expect(page.locator('#camera-state')).toHaveText('OFFLINE');await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');await page.waitForTimeout(1000);expect((await records()).length).toBe(1);
 await page.locator('#camera-stop').click();await expect(page.locator('#camera-state')).toHaveText('OFFLINE');await page.locator('#logout').click();await expect(page.locator('#auth-screen')).toBeVisible();await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await expect(page.locator('#camera-state')).toHaveText('OFFLINE');
});
