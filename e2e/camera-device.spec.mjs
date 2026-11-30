import {test,expect} from '@playwright/test';

test('the actual device is visible and a chosen camera survives reload',async({page},info)=>{
  test.skip(info.project.name!=='chromium','Canvas-backed media device regression uses Chromium; cancellation/errors run in every engine.');
  await page.addInitScript(()=>{
    const devices=[{kind:'videoinput',deviceId:'built-in',label:'HD Webcam'},{kind:'videoinput',deviceId:'lifecam',label:'Microsoft LifeCam Cinema'}];
    navigator.mediaDevices.enumerateDevices=async()=>devices;
    window.__cameraRequests=[];
    navigator.mediaDevices.getUserMedia=async constraints=>{
      const id=constraints.video.deviceId?.exact||'built-in';window.__cameraRequests.push(id);
      const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;const ctx=canvas.getContext('2d');let handle;
      const stream=canvas.captureStream(30),track=stream.getVideoTracks()[0],settings=track.getSettings.bind(track),stop=track.stop.bind(track);
      Object.defineProperty(track,'label',{value:devices.find(d=>d.deviceId===id).label});track.getSettings=()=>({...settings(),deviceId:id});
      track.stop=()=>{cancelAnimationFrame(handle);stop();};
      function draw(){ctx.fillStyle=id==='lifecam'?'#17aa66':'#000000';ctx.fillRect(0,0,640,360);ctx.fillStyle='#ffffff';ctx.fillRect(performance.now()%500,100,30,30);handle=requestAnimationFrame(draw);}
      if(id==='lifecam'&&window.__deferCamera)window.__releaseFrames=draw;else draw();
      return stream;
    };
  });
  await page.goto('/camera');await page.locator('#camera-start').click();await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');
  await expect(page.locator('#camera-source')).toContainText('HD Webcam');await expect(page.locator('#camera-device')).toHaveValue('built-in');
  await page.evaluate(()=>{window.__deferCamera=true;});await page.locator('#camera-device').selectOption('lifecam');
  await expect(page.locator('#camera-state')).toHaveText('STARTING VIDEO');await expect(page.locator('#camera-read')).toBeDisabled();
  await page.evaluate(()=>window.__releaseFrames());await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');
  await expect(page.locator('#camera-source')).toContainText('Microsoft LifeCam Cinema');await expect(page.locator('#camera-device')).toHaveValue('lifecam');
  await expect(page.locator('#camera-video')).toBeVisible();
  const pixels=await page.locator('#camera-video').evaluate(video=>{const c=document.createElement('canvas');c.width=640;c.height=360;const x=c.getContext('2d');x.drawImage(video,0,0);return [...x.getImageData(10,10,1,1).data];});expect(pixels[1]).toBeGreaterThan(100);
  await page.reload();await expect(page.locator('#camera-device')).toHaveValue('lifecam');await page.locator('#camera-start').click();
  await expect(page.locator('#camera-state')).toHaveText('LIVE · LOCAL');await expect(page.locator('#camera-source')).toContainText('Microsoft LifeCam Cinema');
  expect(await page.evaluate(()=>window.__cameraRequests)).toEqual(['lifecam']);await page.locator('#camera-stop').click();
});

test('pending permission can be cancelled and a late stream is stopped',async({page})=>{
  await page.addInitScript(()=>{
    if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:{enumerateDevices:async()=>[]}});
    window.__lateStops=0;
    navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>{window.__grantCamera=()=>resolve({getTracks:()=>[{stop(){window.__lateStops++;}}]});});
  });
  await page.goto('/camera');await page.locator('#camera-start').click();await expect(page.locator('#camera-state')).toHaveText('CONNECTING');
  await expect(page.locator('#camera-stop')).toBeEnabled();await page.locator('#camera-stop').click();
  await expect(page.locator('#camera-state')).toHaveText('OFFLINE');await page.evaluate(()=>window.__grantCamera());
  await expect.poll(()=>page.evaluate(()=>window.__lateStops)).toBe(1);await expect(page.locator('#camera-state')).toHaveText('OFFLINE');await expect(page.locator('#camera-video')).toBeHidden();
});

for(const playbackPending of [false,true])test('a device with '+(playbackPending?'stalled playback':'no frames')+' never claims Live and offers recovery',async({page})=>{
  await page.addInitScript(({playbackPending})=>{
    if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:{enumerateDevices:async()=>[]}});
    const stream={getVideoTracks:()=>[{addEventListener(){},stop(){},getSettings(){return{};}}],getTracks:()=>[{stop(){}}]};
    navigator.mediaDevices.getUserMedia=async()=>stream;
    Object.defineProperty(HTMLVideoElement.prototype,'srcObject',{configurable:true,set(){},get(){return stream;}});
    HTMLVideoElement.prototype.play=playbackPending?()=>new Promise(()=>{}):async()=>{};
  },{playbackPending});
  await page.goto('/camera');await page.locator('#camera-start').click();await expect(page.locator('#camera-state')).toHaveText('STARTING VIDEO');
  await expect(page.locator('#camera-read')).toBeDisabled();await expect(page.locator('#camera-state')).toHaveText('NO CAMERA',{timeout:12000});
  await expect(page.locator('#camera-message')).toContainText(playbackPending?'preview could not start':'supplied no video frames');await expect(page.locator('#camera-device')).toBeEnabled();await expect(page.locator('#camera-start')).toBeEnabled();
});
