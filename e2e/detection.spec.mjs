import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const fixture=name=>new URL('../test/fixtures/alpr/'+name,import.meta.url);
test('actual detector reads real plates and retains no image when a person is the only subject',async({page})=>{
  await page.goto('/camera');await page.locator('.camera-examples summary').click();
  for(const[name,plate]of [['plate1.png','AD799KB'],['plate2.png','KRW301'],['vehicle.png','5AU5341']]){
    await page.locator('#camera-file').setInputFiles(fileURLToPath(fixture(name)));
    await expect(page.locator('#camera-state')).toHaveText('LOCAL PHOTO');await page.locator('#camera-read').click();
    await expect(page.locator('#reviewed-plate')).toHaveValue(plate,{timeout:60000});
    await expect(page.locator('#preprocessing-note')).toContainText('CCT-S');
    await expect(page.locator('#frame-meta')).toContainText('plate crop');
  }
  await page.locator('#camera-file').setInputFiles(fileURLToPath(fixture('no-plate-person.png')));
  await expect(page.locator('#camera-state')).toHaveText('LOCAL PHOTO');await page.locator('#camera-read').click();await expect(page.locator('#detection-status')).toContainText('no license plate detected',{timeout:60000});
  await expect(page.locator('#reviewed-plate')).toHaveValue('');await expect(page.locator('#frame-snapshot')).toBeHidden();await expect(page.locator('#camera-save')).toBeDisabled();
  await expect(page.locator('#detection-status')).toContainText('no license plate detected');
});

test('moving plates require fresh-frame agreement and people cannot revive the last captured plate',async({page},info)=>{
  test.skip(info.project.name!=='chromium','Controlled canvas video is Chromium-specific; photo detection runs on every engine.');
  const car='data:image/png;base64,'+readFileSync(fixture('vehicle.png')).toString('base64');
  const person='data:image/png;base64,'+readFileSync(fixture('no-plate-person.png')).toString('base64');
  const second='data:image/png;base64,'+readFileSync(fixture('plate1.png')).toString('base64');
  await page.addInitScript(({car,person,second})=>{
    window.__alprScene='person';
    navigator.mediaDevices.getUserMedia=async()=>{
      const pictures=await Promise.all([car,person,second].map(async src=>{const image=new Image();image.src=src;await image.decode();return image;}));
      const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const ctx=canvas.getContext('2d');let start=performance.now();
      function draw(){ctx.fillStyle='#999';ctx.fillRect(0,0,1280,720);const movement=Math.sin((performance.now()-start)/1200)*95;
        if(window.__alprScene==='person')ctx.drawImage(pictures[1],384,104,512,512);
        else if(window.__alprScene==='car'){ctx.drawImage(pictures[0],120+movement,25,1036,662);ctx.drawImage(pictures[1],0,0,190,190);}
        else if(window.__alprScene==='second')ctx.drawImage(pictures[2],430+movement,300,450,161);
        requestAnimationFrame(draw);
      }draw();return canvas.captureStream(30);
    };
  },{car,person,second});
  await page.goto('/camera');await page.evaluate(async()=>{await(await import('/alpr-engine.mjs')).warmAlpr();});
  await page.locator('#camera-start').click();await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');await page.locator('#camera-live').click();
  await expect(page.locator('#detection-status')).toContainText('no license plate detected',{timeout:15000});await expect(page.locator('#frame-snapshot')).toBeHidden();
  await page.evaluate(()=>{window.__alprScene='car';});
  await expect(page.locator('#camera-reading')).toHaveText('5AU5341',{timeout:20000});
  await expect(page.locator('#detection-status')).toContainText('confirmed across');
  const crop=await page.locator('#frame-snapshot').evaluate(c=>({width:c.width,height:c.height}));expect(crop.width).toBeLessThan(300);expect(crop.height).toBeLessThan(100);
  await page.screenshot({path:'artifacts/moving-plate-confirmed.png',fullPage:true});
  await page.evaluate(()=>{window.__alprScene='person';});
  await expect(page.locator('#frame-snapshot')).toBeHidden({timeout:8000});await expect(page.locator('#reviewed-plate')).toHaveValue('');
  await page.locator('#camera-live').click();await expect(page.locator('#frame-snapshot')).toBeHidden();
  await page.evaluate(()=>{window.__alprScene='second';});await page.locator('#camera-live').click();
  await expect(page.locator('#camera-reading')).toHaveText('AD799KB',{timeout:20000});
  await page.locator('#camera-stop').click();await expect(page.locator('#camera-state')).toHaveText('OFFLINE');
});

test('stopping the camera during model initialization cannot restore a delayed capture',async({page},info)=>{
  test.skip(info.project.name!=='chromium','This test uses Chromium fake video.');
  let release;const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/vendor/alpr/alpr-worker.js',async route=>{await gate;await route.continue();});
  await page.goto('/camera');await page.locator('#camera-start').click();await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');
  await page.locator('#camera-read').click();await page.locator('#camera-stop').click();release();
  await expect(page.locator('#camera-state')).toHaveText('OFFLINE');await expect(page.locator('#reviewed-plate')).toHaveValue('');await expect(page.locator('#frame-snapshot')).toBeHidden();
});
