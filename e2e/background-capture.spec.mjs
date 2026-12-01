import {test,expect} from '@playwright/test';
test('backgrounding stops the webcam but preserves its crop for reviewed Save',async({page},info)=>{
 test.skip(info.project.name!=='chromium','This case uses Chromium file-backed video; native-camera acceptance is separate.');
 await page.goto('/dashboard?view=camera');await page.locator('#auth-email').fill('browser@ars.test');await page.locator('#auth-password').fill('browser-test-only-password-432!');await page.locator('#login-submit').click();await expect(page.locator('#auth-screen')).toBeHidden();
 await page.locator('#camera-start').click();await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');await page.locator('#camera-read').click();await expect(page.locator('#reviewed-plate')).toHaveValue('ABC1234',{timeout:60000});
 await page.locator('#reviewed-plate').fill('BG1130X');
 await page.evaluate(()=>{window.__backgroundTrack=document.querySelector('#camera-video').srcObject.getVideoTracks()[0];Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
 await expect(page.locator('#camera-state')).toHaveText('OFFLINE');expect(await page.evaluate(()=>window.__backgroundTrack.readyState)).toBe('ended');await expect(page.locator('#reviewed-plate')).toHaveValue('BG1130X');await expect(page.locator('#plate-crop')).toBeVisible();await expect(page.locator('#camera-save')).toBeEnabled();
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
 await expect(page.locator('#camera-state')).toHaveText('OFFLINE');await page.locator('#camera-reviewed').check();await page.locator('#camera-save').click();await expect(page.locator('#camera-result')).toContainText('Saved BG1130X');
 await page.reload();const result=await(await page.request.get('/api/events?q=BG1130X')).json();expect(result.total).toBe(1);expect(result.events[0].source_kind).toBe('webcam-poc');expect(result.events[0].recognized_plate).toBe('ABC1234');expect(result.events[0].plate_edited).toBe(1);
});
