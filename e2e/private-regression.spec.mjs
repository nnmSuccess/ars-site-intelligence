import {test,expect} from '@playwright/test';
// Private camera crops stay in ignored local artifacts, never the public repo.
if(process.env.ARS_REAL_CROP&&process.env.ARS_REAL_PLATE){
  test('plate detector and recognizer read the private failing webcam crop without a supplied candidate',async({page})=>{
    const external=[];page.on('request',request=>{if(!request.url().startsWith('http://127.0.0.1:4318')&&!request.url().startsWith('blob:')&&!request.url().startsWith('data:'))external.push(request.url());});
    await page.goto('/dashboard?view=camera');await page.locator('#auth-email').fill('browser@ars.test');await page.locator('#auth-password').fill('browser-test-only-password-432!');await page.locator('#login-submit').click();await expect(page.locator('#auth-screen')).toBeHidden();
    await page.locator('.camera-examples summary').click();await page.locator('#camera-file').setInputFiles(process.env.ARS_REAL_CROP);await page.locator('#crop-full').click();await page.locator('#camera-read').click();await expect(page.locator('#reviewed-plate')).toBeEnabled({timeout:60000});
    await expect(page.locator('#preprocessing-note')).toContainText('CCT-S');await expect(page.locator('#reviewed-plate')).toHaveValue(process.env.ARS_REAL_PLATE);expect(external).toEqual([]);
  });
}
