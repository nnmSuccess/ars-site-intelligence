import {test,expect} from '@playwright/test';
test('detector download failure fails closed without retaining or saving a scene',async({page})=>{
  await page.route('**/vendor/alpr/**',route=>route.abort());
  await page.goto('/dashboard?view=camera');await page.locator('#auth-email').fill('browser@ars.test');await page.locator('#auth-password').fill('browser-test-only-password-432!');await page.locator('#login-submit').click();await expect(page.locator('#auth-screen')).toBeHidden();
  await page.locator('.camera-examples summary').click();await page.locator('#camera-sample').click();await page.locator('#camera-read').click();
  await expect(page.locator('#camera-message')).toContainText('Detection unavailable',{timeout:60000});
  await expect(page.locator('#reviewed-plate')).toBeDisabled();await expect(page.locator('#frame-snapshot')).toBeHidden();await expect(page.locator('#camera-save')).toBeDisabled();
});

test('an interrupted save retries the same observation once',async({page})=>{
  await page.goto('/dashboard?view=camera');await page.locator('#auth-email').fill('browser@ars.test');await page.locator('#auth-password').fill('browser-test-only-password-432!');await page.locator('#login-submit').click();await expect(page.locator('#auth-screen')).toBeHidden();
  await page.locator('.camera-examples summary').click();await page.locator('#camera-sample').click();await page.locator('#camera-read').click();await expect(page.locator('#reviewed-plate')).toBeEnabled({timeout:60000});await page.locator('#camera-reviewed').check();
  let first;
  await page.route('**/api/poc/events',async route=>{first=route.request().postDataJSON();await route.abort();},{times:1});
  await page.locator('#camera-save').click();await expect(page.locator('#camera-result')).toContainText('Save failed');
  const retry=page.waitForRequest(r=>r.url().endsWith('/api/poc/events'));await page.locator('#camera-save').click();expect((await retry).postDataJSON()).toEqual(first);await expect(page.locator('#camera-result')).toContainText('Saved ARS204');await expect(page.locator('#camera-save')).toBeDisabled();
});
