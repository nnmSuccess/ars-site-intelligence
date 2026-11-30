import {test,expect} from '@playwright/test';

test('public camera reads and corrects plates without login or database access',async({page},info)=>{
  const writes=[];
  page.on('request',r=>{if(r.url().includes('/api/')&&r.method()==='POST')writes.push(r.url());});
  await page.goto('/');
  await expect(page.locator('#auth-screen')).toHaveCount(0);
  await expect(page.locator('#camera-start')).toBeVisible();
  await page.locator('.camera-examples summary').click();
  await page.locator('#camera-sample').click();
  await page.locator('#camera-read').click();
  await expect(page.locator('#reviewed-plate')).toHaveValue('ARS204',{timeout:60000});
  await expect(page.locator('#preprocessing-note')).toContainText('PaddleOCR');
  await page.locator('#reviewed-plate').fill('EDIT1234');
  await expect(page.locator('#reviewed-plate')).toHaveValue('EDIT1234');
  await expect(page.locator('#camera-save')).toBeDisabled();
  expect(writes).toEqual([]);
  for(const path of ['/api/events','/api/export','/api/auth/users'])expect((await page.request.get(path)).status()).toBe(401);
  expect((await page.request.post('/api/poc/events',{headers:{Origin:'http://127.0.0.1:4318','X-ARS-Request':'dashboard'},data:{}})).status()).toBe(401);
  await page.screenshot({path:`artifacts/public-camera-${info.project.name}.png`,fullPage:true});
  await page.getByRole('link',{name:'Sign in for saved events'}).click();
  await expect(page.locator('#auth-screen')).toBeVisible();
  await page.goto('/camera');
  await expect(page.locator('#auth-screen')).toHaveCount(0);
  await expect(page.locator('#camera-start')).toBeVisible();
});

test('public webcam supplies continuous frames and recognizes a fresh capture',async({page},info)=>{
  test.skip(info.project.name!=='chromium','File-backed fake video is Chromium-specific; actual laptop-camera acceptance is recorded separately.');
  await page.goto('/camera');
  await page.locator('#camera-start').click();
  await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');
  const time=await page.locator('#camera-video').evaluate(v=>v.currentTime);
  await expect.poll(()=>page.locator('#camera-video').evaluate(v=>v.currentTime)).toBeGreaterThan(time+.3);
  await page.locator('#camera-read').click();
  await expect(page.locator('#reviewed-plate')).toHaveValue('ABC1234',{timeout:60000});
  await expect(page.locator('#camera-save')).toBeDisabled();
  await page.locator('#camera-stop').click();
  await expect(page.locator('#camera-state')).toHaveText('OFFLINE');
});
