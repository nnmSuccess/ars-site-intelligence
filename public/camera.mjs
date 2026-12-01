import {analyzePlateFrame,warmAlpr,stopAlpr} from './alpr-engine.mjs';
import {PlateConsensus} from './alpr-core.mjs';
const $=s=>document.querySelector(s);
const cameraOnly=document.body?.dataset?.cameraOnly==='true';
const autoMode=!cameraOnly&&new URLSearchParams(location.search).get('auto')==='1';
let autoArmed=true,autoCount=0,autoPayloads=new Map(),autoBooted=false,autoRun=crypto.randomUUID(),autoPosting=false,autoTracks=new Set(),autoCooldown=new Map();
$('#camera-view').innerHTML=`
<div class="lab-intro"><span class="badge known-badge">PLATE DETECTION FIRST</span><p>Only detected plate crops are captured. Read live checks successive frames and selects a sharp reading for human review.</p></div>
<div class="camera-grid"><section class="card camera-capture"><div class="card-heading"><div><h2>01 / Capture</h2><p id="camera-source">No camera active · microphone stays off</p></div><span class="badge simulated" id="camera-state">OFFLINE</span></div>
<div class="camera-stage" id="camera-stage"><video id="camera-video" autoplay muted playsinline hidden></video><img id="camera-image" alt="Image selected for plate recognition" hidden><div id="camera-placeholder"><span>◉</span><strong>Your camera starts here</strong><p>Start your laptop camera or load the synthetic sample.</p></div><div id="detected-box" hidden aria-hidden="true"></div><div id="crop-guide" hidden><span>PLATE REGION · DRAG TO REFRAME</span></div></div>
<div class="camera-controls"><button class="btn btn-primary" id="camera-start">Start laptop camera</button><button class="btn btn-white" id="camera-stop" disabled>Stop</button><select id="camera-device" aria-label="Select camera"><option value="">Default camera</option></select></div>
<details class="camera-examples"><summary>Optional sample / photo tests</summary><div class="camera-tools"><button class="text-link" id="camera-sample">Load synthetic ARS204 sample ↗</button><label class="file-control">Open plate photo<input type="file" id="camera-file" accept="image/jpeg,image/png,image/webp"></label><a class="text-link" href="/sample-plate.svg" download="ARS-test-plate.svg">Print test plate ↓</a></div></details>
<div class="capture-instructions"><strong>Get a readable frame</strong><p>Keep the full plate inside the region, large and sharply focused. Read live compares fresh frames as the vehicle moves. Blur, glare and steep angles can prevent a reading. Printed plates are best; handwritten paper remains a test.</p><button class="text-link" id="crop-reset">Reset plate region</button> · <button class="text-link" id="crop-full">Use full frame</button></div>
<p id="detection-status" class="detection-status" role="status">Detection is ready when a source is selected.</p><div class="capture-actions"><button class="btn btn-primary" id="camera-live" disabled>Read live</button><button class="btn btn-white" id="camera-read" disabled>Capture one camera frame</button></div><p class="camera-status" id="camera-message" role="status" aria-live="polite">Camera access requires HTTPS or localhost. Start the camera to request browser permission.</p></section>
<section class="card camera-review"><div class="card-heading"><div><h2>02 / What the camera read</h2><p>Pause live reading to review and save a test event.</p></div></div><div class="review-content"><output id="camera-reading" class="camera-reading" aria-live="polite">No frame read</output><p id="frame-meta" class="camera-small">The source and capture time will appear here.</p><details id="captured-frame-details"><summary>Plate crop used for this reading</summary><canvas id="frame-snapshot" width="640" height="360" aria-label="Detected plate crop used for the latest OCR" hidden></canvas><a id="frame-download" class="text-link" hidden>Download this plate crop ↓</a></details><div class="crop-preview"><canvas id="plate-crop" width="800" height="200" aria-label="Captured plate region"></canvas><span id="crop-empty">Captured plate crop appears here</span></div><div class="ocr-metadata"><span id="ocr-score">OCR score —</span><span id="ocr-source">No frame captured</span></div><label class="form-label">OCR text before correction<textarea id="ocr-raw" readonly rows="2" placeholder="Read a plate to see the recognized text"></textarea></label>
<details class="ocr-processing"><summary>How this frame was read</summary><p id="preprocessing-note" class="camera-small"></p><canvas id="processed-crop" hidden aria-label="Model input for plate recognition"></canvas><pre id="ocr-attempts"></pre></details><form id="camera-save-form"><label class="form-label">Reviewed license plate<input id="reviewed-plate" required maxlength="16" pattern="[A-Za-z0-9 \\-]+" autocomplete="off" placeholder="Review or correct the OCR result" disabled></label><div id="ocr-candidates" class="camera-status"></div><label class="form-label">Movement (selected by you)<select id="camera-direction"><option value="entry">↙ Entry</option><option value="exit">↗ Exit</option></select></label><p class="camera-small">This POC does not infer movement direction. OCR score is an engine score, not a measured plate-reading accuracy.</p><label class="review-check"><input type="checkbox" id="camera-reviewed" required> I checked the plate against the captured image.</label><button class="btn btn-primary save-camera" id="camera-save" disabled>Save reviewed test event</button></form><p class="saved-result" id="camera-result" role="status" aria-live="polite"></p><button class="text-link" id="camera-history">View event history ↗</button></div></section></div>
<div class="lab-footnotes"><article><strong>Plate crops stay on this laptop</strong><p>OCR runs in this browser using self-hosted open-source assets. Only reviewed plate text and event metadata can be saved after sign-in. Full-scene snapshots and video clips are disabled in plate-only mode.</p></article><article><strong>Guided OCR, not field ALPR</strong><p>Detection and successive-frame agreement support a single capture zone. Road speeds, night lighting and a physical site camera still need field acceptance testing.</p></article></div>`;
let stream=null,source=null,imageUrl=null,generation=0,busy=false,connecting=false,permissionReminder=null,mode='idle',timer=null,capture=null,savePayload=null;
let region={x:.1,y:.15,w:.8,h:.7},tracker=new PlateConsensus(),best=new Map(),lastDetected=null,trackId=0,photoSequence=0;
const stage=$('#camera-stage'),video=$('#camera-video'),picture=$('#camera-image'),guide=$('#crop-guide'),detectionBox=$('#detected-box');
const say=message=>$('#camera-message').textContent=message;
function zone(){guide.style.left=region.x*100+'%';guide.style.top=region.y*100+'%';guide.style.width=region.w*100+'%';guide.style.height=region.h*100+'%';}
function controls(){
  const scanning=mode!=='idle';
  $('#camera-start').disabled=busy||connecting;$('#camera-stop').disabled=!stream&&!connecting;$('#camera-stop').textContent=connecting?'Cancel camera request':'Stop';
  $('#camera-live').disabled=connecting||!stream||busy&&mode==='idle';$('#camera-live').textContent=scanning?'Pause scanning':'Read live';
  $('#camera-read').disabled=connecting||!source||busy||scanning;
  $('#camera-read').textContent=source==='webcam'?'Read detected plate':source==='sample'?'Read synthetic sample':'Read selected photo';
  $('#camera-file').disabled=connecting||busy||scanning;$('#camera-sample').disabled=connecting||busy||scanning;$('#camera-device').disabled=connecting||(!autoMode&&(busy||scanning));
  $('#crop-reset').disabled=busy||scanning;$('#crop-full').disabled=busy||scanning;
  $('#reviewed-plate').disabled=!capture||scanning;$('#camera-reviewed').disabled=!capture||scanning;$('#camera-direction').disabled=!!savePayload||scanning;
  $('#camera-save').disabled=cameraOnly||!capture||scanning||busy||!!savePayload?.saved;
}
function clearCapture(message='Waiting for a license plate'){
  capture=null;savePayload=null;$('#reviewed-plate').value='';$('#camera-reviewed').checked=false;
  $('#camera-result').textContent='';$('#camera-reading').textContent=message;$('#ocr-raw').value='';$('#ocr-candidates').textContent='';
  $('#frame-meta').textContent='Only a detected plate crop is retained.';$('#frame-snapshot').hidden=true;$('#frame-download').hidden=true;
  $('#processed-crop').hidden=true;$('#preprocessing-note').textContent='';$('#ocr-attempts').textContent='';$('#ocr-score').textContent='OCR score —';$('#ocr-source').textContent='No plate captured';$('#crop-empty').hidden=false;
  for(const id of ['plate-crop','frame-snapshot']){const canvas=$('#'+id);canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);}
  controls();
}
function pause(){mode='idle';clearTimeout(timer);timer=null;controls();}
function stopStream({retain=false}={}){
  const wasConnecting=connecting;generation++;pause();busy=false;connecting=false;clearTimeout(permissionReminder);permissionReminder=null;tracker.reset();best.clear();lastDetected=null;detectionBox.hidden=true;
  if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;
  if(source==='webcam'||wasConnecting){source=null;video.hidden=true;guide.hidden=true;$('#camera-placeholder').hidden=false;$('#camera-state').textContent='OFFLINE';$('#camera-source').textContent='Camera stopped · microphone off';}
  if(!retain)clearCapture();controls();
}
function showSource(kind,width,height){
  source=kind;stage.style.aspectRatio=width+'/'+height;$('#camera-placeholder').hidden=true;guide.hidden=false;
  video.hidden=kind!=='webcam';picture.hidden=kind==='webcam';
  $('#camera-state').textContent=kind==='webcam'?'LIVE · LOCAL':kind==='sample'?'SYNTHETIC SAMPLE':'LOCAL PHOTO';
  $('#camera-source').textContent=kind==='webcam'?'Live preview · plate crops only · no microphone':kind==='sample'?'Generated plate example · simulated source':'Local photo · detection required before capture';zone();controls();
}
const cameraPreferenceKey='ars.preferred-camera';
function preferredCamera(){try{return localStorage.getItem(cameraPreferenceKey)||'';}catch{return '';}}
function rememberCamera(id){try{id?localStorage.setItem(cameraPreferenceKey,id):localStorage.removeItem(cameraPreferenceKey);}catch{}}
function listCameras(devices,selected,label='Saved camera'){
  const picker=$('#camera-device');picker.replaceChildren(new Option('Default camera',''));
  for(const [index,device]of devices.filter(d=>d.kind==='videoinput').entries())picker.append(new Option(device.label||'Camera '+(index+1),device.deviceId));
  if(selected&&![...picker.options].some(option=>option.value===selected))picker.append(new Option(label,selected));
  picker.value=selected;
}
async function previewFrames(current){
  const first=video.currentTime,started=performance.now();
  while(current===generation){
    if(video.videoWidth>0&&video.videoHeight>0&&video.readyState>=2&&!video.paused&&video.currentTime>first+.05)return;
    if(performance.now()-started>8000)throw new Error('The selected camera opened but supplied no video frames. Choose another camera from the dropdown and try again.');
    await new Promise(resolve=>setTimeout(resolve,50));
  }
}
async function start(){
  stopStream();const current=generation;source=null;picture.hidden=true;picture.removeAttribute('src');video.hidden=true;guide.hidden=true;
  connecting=true;$('#camera-placeholder').hidden=false;$('#camera-state').textContent='CONNECTING';$('#camera-source').textContent='Requesting selected camera · microphone off';controls();say('Waiting for browser camera permission…');
  permissionReminder=setTimeout(()=>{if(current===generation&&connecting)say('Still waiting for camera access. Use the browser camera icon to allow this site, or cancel this request.');},10000);
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera access is unavailable. Open the app in a full browser on HTTPS or localhost.');
    const id=$('#camera-device').value,next=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:1920},height:{ideal:1080},...(id?{deviceId:{exact:id}}:{})}});
    if(current!==generation){next.getTracks().forEach(track=>track.stop());return;}
    clearTimeout(permissionReminder);permissionReminder=null;
    stream=next;const track=next.getVideoTracks()[0];
    track.addEventListener('ended',()=>{if(current===generation){stopStream();say('Camera disconnected. Start it again; no sample fallback is used.');}},{once:true});
    video.srcObject=next;video.hidden=false;$('#camera-placeholder').hidden=true;$('#camera-state').textContent='STARTING VIDEO';say('Camera connected. Waiting for live video frames…');
    let playbackDeadline;
    try{await Promise.race([video.play(),new Promise((resolve,reject)=>{playbackDeadline=setTimeout(()=>reject(new Error('The camera connected but its preview could not start. Choose another camera from the dropdown and retry.')),8000);})]);}finally{clearTimeout(playbackDeadline);}
    await previewFrames(current);if(current!==generation)return;
    connecting=false;const settings=track.getSettings(),label=track.label||'Selected camera',selected=settings.deviceId||id;
    showSource('webcam',video.videoWidth,video.videoHeight);
    $('#camera-source').textContent='LIVE CAMERA · '+label+' · '+video.videoWidth+' × '+video.videoHeight;
    listCameras([],selected,label);
    say('Live video from '+label+'. If the preview is blank, choose another camera in the dropdown. Read live scans for plates; only plate crops are retained.');
    navigator.mediaDevices.enumerateDevices().then(devices=>{if(current===generation&&stream===next)listCameras(devices,selected,label);}).catch(()=>{});
    warmAlpr().catch(()=>{});
    if(autoMode)beginScan(false);
  }catch(error){if(current===generation){
    stopStream();source=null;picture.hidden=true;$('#camera-state').textContent='NO CAMERA';$('#camera-source').textContent='Camera unavailable · no image is being read';
    const messages={NotAllowedError:'Camera permission was denied or blocked. Allow this site in your browser and retry.',NotFoundError:'The selected camera was not found. Reconnect it or choose another camera in the dropdown.',OverconstrainedError:'The selected camera is unavailable. Choose another camera in the dropdown.',NotReadableError:'The camera could not supply video. Close other apps using it, or select another camera and retry.',AbortError:'Camera startup was interrupted. Select the camera and retry.'};
    say((messages[error.name]||error.message)+' No sample image is used as a camera fallback.');controls();
  }}
}
async function loadImage(url,kind){
  stopStream();const sequence=++photoSequence,current=generation;source=null;busy=true;
  $('#camera-state').textContent='LOADING PHOTO';say('Opening image…');controls();
  if(imageUrl)URL.revokeObjectURL(imageUrl);imageUrl=url.startsWith('blob:')?url:null;
  try{picture.src=url;await picture.decode();if(current!==generation||sequence!==photoSequence)return;busy=false;region={x:0,y:0,w:1,h:1};showSource(kind,picture.naturalWidth,picture.naturalHeight);say('Photo ready. The detector must find a plate before recognition or capture.');}
  catch{if(current===generation){busy=false;source=null;$('#camera-state').textContent='IMAGE ERROR';say('This image could not be opened. Choose another image.');controls();}}
}
async function freshVideoFrame(){
  if(!stream?.active||stream.getVideoTracks()[0]?.readyState!=='live'||video.readyState<2||video.paused)throw new Error('The camera is not supplying live video. Start it again; no sample image will be used.');
  await new Promise((resolve,reject)=>{
    let callback,poll,done=false;const timeout=setTimeout(()=>finish(new Error('No fresh camera frame arrived. Check the preview and retry.')),1800);
    function finish(error){if(done)return;done=true;clearTimeout(timeout);clearTimeout(poll);if(callback!==undefined)video.cancelVideoFrameCallback?.(callback);error?reject(error):resolve();}
    if(video.requestVideoFrameCallback)callback=video.requestVideoFrameCallback(()=>finish());
    else{const previous=video.currentTime;const check=()=>{if(done)return;if(video.currentTime!==previous)finish();else poll=setTimeout(check,40);};check();}
  });
}
function drawCrop(canvas,crop){canvas.width=crop.width;canvas.height=crop.height;const ctx=canvas.getContext('2d');ctx.putImageData(new ImageData(new Uint8ClampedArray(crop.pixels),crop.width,crop.height),0,0);canvas.hidden=false;}
function present(result,confirmed,kind){
  const {reading,crop,quality}=result;if(!crop)return;
  const occurredAt=result.capturedAt||new Date().toISOString();
  capture={source:kind,eventId:'poc-'+crypto.randomUUID(),occurredAt,confidence:Math.max(0,Math.min(1,reading.confidence)),ocrText:reading.text,recognizedPlate:reading.candidate||null};savePayload=null;
  drawCrop($('#plate-crop'),crop);drawCrop($('#frame-snapshot'),crop);$('#crop-empty').hidden=true;
  $('#frame-download').hidden=false;$('#frame-download').download='ars-plate-'+occurredAt.replaceAll(':','-')+'.png';
  $('#frame-meta').textContent=(kind==='webcam'?'DETECTED CAMERA PLATE':kind==='sample'?'SYNTHETIC SAMPLE':'DETECTED PHOTO PLATE')+' · '+new Date(occurredAt).toLocaleTimeString()+' · plate crop '+crop.width+' × '+crop.height;
  $('#camera-reading').textContent=confirmed?reading.candidate:'Plate found · characters need review';
  $('#reviewed-plate').value=reading.candidate;$('#camera-reviewed').checked=false;$('#ocr-raw').value=reading.text;
  $('#ocr-score').textContent='Character model score '+Math.round(reading.confidence*100)+'/100';
  $('#ocr-source').textContent=kind==='webcam'?'WEBCAM · PLATE CROP':kind==='sample'?'SAMPLE · SIMULATED':'PHOTO · PLATE CROP';
  $('#preprocessing-note').textContent='YOLOv9 plate detector + CCT-S plate recognizer · '+(kind==='webcam'?'successive-frame agreement required':'single photo; human review required')+' · sharpness '+Math.round(quality.sharpness)+'. Model scores are not measured accuracy.';
  $('#ocr-attempts').textContent='Detector score: '+result.box.confidence.toFixed(3)+'\nCharacter scores: '+reading.charConfidence.map(p=>p.toFixed(3)).join(', ')+'\nEnd-of-plate score: '+(reading.terminationConfidence===null?'no padding slot':reading.terminationConfidence.toFixed(3))+'\nModel tokens (underscore = padding): '+reading.raw+'\nInference: '+Math.round(result.elapsedMs)+' ms';
  $('#ocr-candidates').textContent=confirmed?'Check every character against this plate crop before saving.':reading.uncertainEnding?'The final character may be missing. Keep the whole plate inside the guide and reframe, or correct it after checking the crop.':'Uncertain characters. Reframe or correct them manually.';controls();
}
async function saveAutomatic(result,decision){
  if(!autoMode||autoPosting||autoTracks.has(decision.trackId)||result.reading.confidence<.97||result.reading.minimum<.8||result.box.confidence<.8||result.reading.uncertainEnding)return;
  const plate=result.reading.candidate;if((autoCooldown.get(plate)||0)>Date.now())return;
  autoPosting=true;autoTracks.add(decision.trackId);
  const payloadKey=autoRun+'-'+decision.trackId;
  const payload=autoPayloads.get(payloadKey)||{automatic:true,reviewed:false,eventId:'auto-'+autoRun+'-'+decision.trackId,plate,recognizedPlate:plate,ocrText:plate,confidence:result.reading.confidence,occurredAt:result.capturedAt,direction:$('#camera-direction').value};autoPayloads.set(payloadKey,payload);
  try{
    const response=await fetch('/api/auto/events',{method:'POST',headers:{'Content-Type':'application/json','X-ARS-Request':'dashboard'},body:JSON.stringify(payload)}),data=await response.json();if(!response.ok)throw new Error(data.error);
    autoCooldown.set(plate,Date.now()+30000);if(!data.duplicate)autoCount++;$('#auto-summary').textContent='Automatic events saved this session: '+autoCount+' · last plate '+plate+' · UNREVIEWED';$('#camera-result').textContent=(data.duplicate?'Already recorded ':'Automatically saved ')+plate+' · UNREVIEWED · '+payload.direction+'.';document.dispatchEvent(new CustomEvent('ars:event-saved'));
  }catch(error){$('#camera-result').textContent='Automatic save failed: '+error.message+' Pause and retry after checking the connection.';autoTracks.delete(decision.trackId);autoCooldown.set(plate,Date.now()+5000);}
  finally{autoPosting=false;}
}
function overlay(box,width,height,confirmed=false){
  if(!box){detectionBox.hidden=true;return;}detectionBox.hidden=false;detectionBox.classList.toggle('confirmed',confirmed);
  detectionBox.style.left=(region.x+box.x/width*region.w)*100+'%';detectionBox.style.top=(region.y+box.y/height*region.h)*100+'%';
  detectionBox.style.width=box.w/width*region.w*100+'%';detectionBox.style.height=box.h/height*region.h*100+'%';
}
async function analyze(current,kind){
  if(kind==='webcam')await freshVideoFrame();if(current!==generation)return;
  const input=kind==='webcam'?video:picture,width=kind==='webcam'?video.videoWidth:picture.naturalWidth,height=kind==='webcam'?video.videoHeight:picture.naturalHeight;
  if(!width||!height)throw new Error('No image is available yet.');
  // Only the capture zone is sampled. Full-scene snapshots are never retained.
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(region.w*width));canvas.height=Math.max(1,Math.round(region.h*height));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(input,region.x*width,region.y*height,region.w*width,region.h*height,0,0,canvas.width,canvas.height);
  const capturedAt=new Date().toISOString(),result=await analyzePlateFrame(ctx.getImageData(0,0,canvas.width,canvas.height));result.capturedAt=capturedAt;canvas.width=canvas.height=1;
  if(current!==generation||source!==kind||mode==='idle')return;
  const now=performance.now();overlay(result.box,Math.round(region.w*width),Math.round(region.h*height));
  $('#detection-status').textContent=result.status==='no-plate'?'Scanning · no license plate detected':result.status==='multiple-plates'?'Multiple plates · narrow the capture zone':result.status==='quality'?result.quality.reason:'License plate detected · '+Math.round(result.elapsedMs)+' ms';
  if(result.status!=='plate'){
    if(result.status==='multiple-plates')tracker.reset();else tracker.miss(now);if(!tracker.box){best.clear();lastDetected=null;clearCapture(result.status==='quality'?result.quality.reason:result.status==='multiple-plates'?'Multiple plates · select one lane':'Waiting for a license plate');}
    say(result.status==='quality'?result.quality.reason+'. Move closer or improve focus and lighting.':result.status==='multiple-plates'?'Drag a smaller capture zone around one vehicle lane.':'Scanning the capture zone. Nothing is captured when no plate is detected.');return;
  }
  if(kind!=='webcam'){present(result,result.reading.accepted,kind);say(result.reading.accepted?'Photo plate read. Review or correct the characters.':'Plate detected; the characters need human review.');return true;}
  const decision=tracker.observe(result.box,result.reading,result.quality,now);
  if(decision.trackId!==trackId){trackId=decision.trackId;best.clear();clearCapture();}
  lastDetected=result;
  for(const[key,item]of best)if(Date.now()-Date.parse(item.result.capturedAt)>1600)best.delete(key);
  if(capture&&(capture.recognizedPlate!==result.reading.candidate||result.reading.uncertainEnding))clearCapture(result.reading.uncertainEnding?'Plate ending uncertain':'Checking changed plate characters');
  if(result.reading.uncertainEnding)best.delete(result.reading.candidate);
  const key=result.reading.candidate,score=result.quality.score*result.reading.confidence,previous=best.get(key);
  if(key&&(!previous||score>previous.score))best.set(key,{result,score});
  if(best.size>4)best.delete(best.keys().next().value);
  if(decision.confirmed){const chosen=best.get(decision.candidate)?.result||result;present(chosen,true,kind);if(autoMode)saveAutomatic(chosen,decision);overlay(result.box,Math.round(region.w*width),Math.round(region.h*height),true);$('#detection-status').textContent='Plate confirmed across '+decision.observations+' frames';say('Plate read across successive frames. Pause scanning to review or correct it. Nothing is saved automatically.');return true;}
  say(decision.reason+' · '+decision.observations+'/3 matching observations.');return false;
}
async function beginScan(single=false){
  if(busy||!source)return;pause();autoRun=crypto.randomUUID();autoTracks.clear();autoPayloads.clear();const current=generation,kind=source;mode=single?'single':'live';busy=true;clearCapture();tracker.reset();best.clear();lastDetected=null;trackId=0;controls();
  say('Loading on-device plate detector and recognizer…');
  try{await warmAlpr();if(current!==generation||mode==='idle'){busy=false;controls();return;}}catch(error){if(current===generation){pause();busy=false;say('Detection unavailable: '+error.message+' No unrestricted OCR fallback is used.');controls();}return;}
  let attempts=0;const started=performance.now();busy=false;
  const tick=async()=>{
    if(current!==generation||mode==='idle')return;
    busy=true;const frameStarted=performance.now();controls();let confirmed=false;
    try{confirmed=await analyze(current,kind);}
    catch(error){if(current===generation){clearCapture('Unable to read this frame');say(error.message);pause();}}
    finally{busy=false;controls();if(current===generation){attempts++;if(kind!=='webcam'||single&&(confirmed||attempts>=12||performance.now()-started>6000)){pause();if(!capture&&kind==='webcam'&&lastDetected)present(best.get(lastDetected.reading.candidate)?.result||lastDetected,false,kind);if(single&&capture)say('Plate captured. Check the crop and correct any character before saving.');else if(single&&!confirmed&&kind==='webcam')say('No stable, readable plate was captured. Reframe the plate or try Read live.');}controls();if(mode!=='idle')timer=setTimeout(tick,Math.max(0,140-(performance.now()-frameStarted)));}}
  };
  await tick();
}
$('#camera-start').addEventListener('click',()=>{autoArmed=true;start();});
$('#camera-stop').addEventListener('click',()=>{autoArmed=false;const cancelled=connecting;stopStream({retain:true});say(cancelled?'Camera request cancelled. Choose a camera and start again.':'Camera stopped. Only the last detected plate crop is retained for review.');});
$('#camera-device').addEventListener('change',()=>{rememberCamera($('#camera-device').value);if(stream)start();});
$('#camera-read').addEventListener('click',()=>beginScan(true));
$('#camera-live').addEventListener('click',()=>{if(mode!=='idle'){if(autoMode)autoArmed=false;pause();if(!capture&&lastDetected)present(best.get(lastDetected.reading.candidate)?.result||lastDetected,false,'webcam');say('Scanning paused. Review the last detected plate crop.');}else{autoArmed=true;beginScan(false);}});
$('#camera-sample').addEventListener('click',()=>loadImage('/sample-plate.svg','sample'));
$('#camera-file').addEventListener('change',event=>{const file=event.target.files[0];if(!file)return;if(file.size>12*1024*1024){say('Choose an image smaller than 12 MB.');return;}loadImage(URL.createObjectURL(file),'image');});
$('#crop-reset').addEventListener('click',()=>{region=source==='webcam'?{x:.1,y:.15,w:.8,h:.7}:{x:0,y:0,w:1,h:1};tracker.reset();best.clear();clearCapture();zone();});
$('#crop-full').addEventListener('click',()=>{region={x:0,y:0,w:1,h:1};tracker.reset();best.clear();clearCapture();zone();});
let drag=null;const position=event=>{const box=stage.getBoundingClientRect();return {x:Math.min(1,Math.max(0,(event.clientX-box.left)/box.width)),y:Math.min(1,Math.max(0,(event.clientY-box.top)/box.height))};};
stage.addEventListener('pointerdown',event=>{if(!source||busy||mode!=='idle')return;drag=position(event);stage.setPointerCapture(event.pointerId);});
stage.addEventListener('pointermove',event=>{if(!drag)return;const p=position(event);region={x:Math.min(drag.x,p.x),y:Math.min(drag.y,p.y),w:Math.abs(p.x-drag.x),h:Math.abs(p.y-drag.y)};zone();});
function finishZone(){if(!drag)return;drag=null;if(region.w<.05||region.h<.05)region={x:.1,y:.15,w:.8,h:.7};tracker.reset();best.clear();clearCapture();zone();}
stage.addEventListener('pointerup',finishZone);stage.addEventListener('pointercancel',finishZone);
$('#frame-download').addEventListener('click',()=>{if(!$('#frame-snapshot').hidden)$('#frame-download').href=$('#frame-snapshot').toDataURL('image/png');});
$('#camera-save-form').addEventListener('submit',async event=>{
  event.preventDefault();if(cameraOnly){$('#camera-result').textContent='Sign in to save reviewed events.';return;}
  if(!capture||busy||mode!=='idle'||savePayload?.saved||!$('#camera-reviewed').checked)return;
  const plate=$('#reviewed-plate').value;if(!plate.replace(/[ -]/g,''))return;
  busy=true;controls();
  try{savePayload??={...capture,plate,direction:$('#camera-direction').value,reviewed:true};const {saved,...body}=savePayload;
    const response=await fetch('/api/poc/events',{method:'POST',headers:{'Content-Type':'application/json','X-ARS-Request':'dashboard'},body:JSON.stringify(body)}),data=await response.json();if(!response.ok)throw new Error(data.error);
    savePayload.saved=true;$('#camera-result').textContent=`Saved ${data.event.plate} · ${data.event.direction} · ${data.event.is_unknown?'unknown-vehicle alert created':'registered vehicle'}. Source: ${data.event.source_kind}.`;document.dispatchEvent(new CustomEvent('ars:event-saved'));
  }catch(error){$('#camera-result').textContent='Save failed: '+error.message+' Retry uses the same event ID to avoid duplicates.';}finally{busy=false;controls();}
});
for(const id of ['reviewed-plate','camera-direction'])$('#'+id).addEventListener('input',()=>{if(savePayload&&!savePayload.saved)$('#camera-result').textContent='Keep the reviewed values unchanged when retrying, or capture another plate.';});
$('#camera-history').addEventListener('click',()=>document.dispatchEvent(new CustomEvent('ars:show-history')));
document.addEventListener('ars:page',event=>{if(event.detail!=='camera')stopStream();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopStream({retain:true});});
window.addEventListener('pagehide',()=>{stopStream();stopAlpr();if(imageUrl)URL.revokeObjectURL(imageUrl);});
if(cameraOnly){$('#camera-save').textContent='Sign in to save events';$('#camera-history').hidden=true;}
zone();controls();

const remembered=preferredCamera();
if(remembered)listCameras([],remembered,'Previously selected camera');
navigator.mediaDevices?.enumerateDevices?.().then(devices=>{if(!stream&&!connecting)listCameras(devices,$('#camera-device').value);}).catch(()=>{});

if(autoMode){
  document.querySelector('.lab-intro p').textContent='Automatic pilot: camera and scanning start after sign-in/permission. Stable, clear plates save automatically as UNREVIEWED. Entry is the fixed pilot direction; one event per tracked appearance with a 30-second plate cooldown.';
  $('#camera-result').insertAdjacentHTML('beforebegin','<p id="auto-summary" class="saved-result" role="status">Automatic pilot ready · no events saved in this session yet.</p>');
  document.querySelector('.camera-review .card-heading p').textContent='Stable plate readings save automatically as unreviewed events.';
  document.querySelector('.lab-footnotes article:first-child p').textContent='Only plate text and metadata are stored. Automatic events are unreviewed. Detected plate crops stay on this device.';
  $('#camera-start').textContent='Restart camera';
  $('#camera-save-form').hidden=true;$('#camera-read').hidden=true;document.querySelector('.camera-examples').hidden=true;
  $('#camera-live').textContent='Pause scanning';
  const boot=()=>{if(!['admin','operator'].includes(window.ARS_USER?.role))return;autoBooted=true;if(autoArmed&&!stream&&!connecting&&!$('#camera-view').hidden)start();};
  document.addEventListener('ars:authenticated',boot);
  if(document.body.dataset.role)boot();
  const resume=()=>{if(autoBooted&&autoArmed&&['admin','operator'].includes(window.ARS_USER?.role)&&!document.hidden&&!$('#camera-view').hidden&&!stream&&!connecting)start();};
  document.addEventListener('visibilitychange',resume);document.addEventListener('ars:page',resume);
}
