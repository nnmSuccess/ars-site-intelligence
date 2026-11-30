import {test,expect} from '@playwright/test';

test('an uncertain end clears a prior confirmed prefix and stays uncertain on pause',async({page},info)=>{
  test.skip(info.project.name!=='chromium','This UI-state regression uses Chromium file-backed video; model/decoder checks run separately.');
  await page.route('**/alpr-engine.mjs',route=>route.fulfill({contentType:'text/javascript',body:`
    export const warmAlpr=async()=>({ready:true});export const stopAlpr=()=>{};
    export const analyzePlateFrame=async()=>{
      const weak=!!window.__weakEnding,pixels=new Uint8ClampedArray(160*40*4);pixels.fill(255);
      return {status:'plate',elapsedMs:10,box:{x:40,y:20,w:160,h:40,confidence:.99},quality:{usable:true,score:1000,sharpness:200},crop:{width:160,height:40,pixels:pixels.buffer},reading:{candidate:'ZX482LM',text:'ZX482LM',raw:'ZX482LM___',accepted:!weak,confidence:weak?.55:.99,terminationConfidence:weak?.55:.99,uncertainEnding:weak,charConfidence:[.99,.99,.99,.99,.99,.99,.99]}};
    };
  `}));
  await page.goto('/camera');await page.locator('#camera-start').click();await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');await page.locator('#camera-live').click();
  await expect(page.locator('#camera-reading')).toHaveText('ZX482LM');await page.evaluate(()=>{window.__weakEnding=true;});
  await expect(page.locator('#reviewed-plate')).toHaveValue('');await expect(page.locator('#frame-snapshot')).toBeHidden();
  await page.locator('#camera-live').click();await expect(page.locator('#camera-reading')).toHaveText('Plate found · characters need review');
  await expect(page.locator('#ocr-candidates')).toContainText('final character may be missing');await expect(page.locator('#ocr-raw')).toHaveValue('ZX482LM');
  await expect(page.locator('#ocr-attempts')).toContainText('End-of-plate score: 0.550');await page.locator('#camera-stop').click();
});
