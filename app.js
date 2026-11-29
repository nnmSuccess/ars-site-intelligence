/* ARS Site Intelligence — frontend-only, simulated-data prototype.
   No real camera integration or shared backend is enabled. */
(() => {
  'use strict';
  const STORE_KEY = 'ars-site-intelligence-v01-events';
  const SITE = 'ARS Crossings';
  const CAMERA_STORE_KEY = 'ars-site-intelligence-v04-captured-events';
  const SAMPLE_VEHICLES = [
    ['TX M58-3K2','IN','Lone Star Concrete',false,8],
    ['TX B21-7H9','IN','Hill Country Supply',false,13],
    ['TX V84-1R7','OUT','Lone Star Concrete',false,20],
    ['TX J63-9P1','IN','',true,36],
    ['TX D47-2N5','OUT','Austin Equipment Co.',false,52],
    ['TX P91-6T4','IN','Bluebonnet Electric',false,68],
    ['TX X18-5C3','OUT','',true,91],
    ['TX H72-4F8','IN','Austin Equipment Co.',false,146],
    ['TX G55-9W2','OUT','Hill Country Supply',false,278],
    ['TX K29-1D6','IN','',true,410],
    ['TX R88-7Y3','IN','Lone Star Concrete',false,590],
    ['TX M58-3K2','OUT','Lone Star Concrete',false,901],
    ['TX A14-9Q7','IN','Hill Country Supply',false,1212],
    ['TX Z33-2P5','IN','',true,1973],
    ['TX T61-8L4','OUT','Bluebonnet Electric',false,3125],
    ['TX C23-8N6','IN','Hill Country Supply',false,6098]
  ];
  const $ = (id) => document.getElementById(id);
  const formatDate = (date) => new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(date));
  const formatTime = (date) => new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(new Date(date));
  const shortDate = (date) => new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'}).format(new Date(date));
  const safeText = (value) => String(value ?? '');
  const node = (tag, className, text) => {const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=safeText(text);return el;};
  const seedEvents = () => SAMPLE_VEHICLES.map((v,i) => ({id:`sample-${i+1}`,plate:v[0],direction:v[1],company:v[2],unknown:v[3],timestamp:new Date(Date.now()-v[4]*60000).toISOString(),site:SITE,source:'simulated'}));
  const readEvents = () => {try{const raw=localStorage.getItem(STORE_KEY);if(raw){const parsed=JSON.parse(raw);if(Array.isArray(parsed))return parsed.filter(x=>x&&typeof x.id==='string'&&typeof x.plate==='string');}}catch(e){console.warn('Could not load demo events',e);}const data=seedEvents();saveEvents(data);return data;};
  const saveEvents = (data) => {try{localStorage.setItem(STORE_KEY,JSON.stringify(data));}catch(e){console.warn('Demo events not persisted',e);}};
  const savedCameraEvents=()=>{try{const rows=JSON.parse(localStorage.getItem(CAMERA_STORE_KEY)||'[]');return Array.isArray(rows)?rows.filter(e=>e&&typeof e.id==='string'&&typeof e.plate==='string'):[];}catch{return [];}};
  let capturedEvents=savedCameraEvents();
  let events=[...readEvents(),...capturedEvents]; let view='overview'; let selectedEvent=null;
  function sortedEvents(){return [...events].sort((a,b)=>new Date(b.timestamp)-new Date(a.timestamp));}
  function filteredEvents(){const q=$('search-input').value.toLowerCase().trim(),direction=$('direction-filter').value,status=$('status-filter').value;return sortedEvents().filter(e=>(!q||[e.plate,e.company,e.site].some(v=>safeText(v).toLowerCase().includes(q)))&&(direction==='all'||e.direction===direction)&&(status==='all'||(status==='unknown'?e.unknown:!e.unknown))&&(view!=='alerts'||e.unknown));}
  function updateStats(){const total=events.length,entries=events.filter(e=>e.direction==='IN').length,exits=events.filter(e=>e.direction==='OUT').length,unknown=events.filter(e=>e.unknown).length; $('stat-total').textContent=total;$('stat-entries').textContent=entries;$('stat-exits').textContent=exits;$('stat-unknown').textContent=unknown;$('nav-alert-count').textContent=unknown;$('attention-count').textContent=`${unknown} alert${unknown===1?'':'s'}`;}
  function updateChart(){const chart=$('activity-chart');chart.replaceChildren();const now=new Date();const days=Array.from({length:7},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-(6-i));const next=new Date(d);next.setDate(d.getDate()+1);return {label:new Intl.DateTimeFormat('en-US',{weekday:'short'}).format(d),count:events.filter(e=>{const t=new Date(e.timestamp);return t>=d&&t<next;}).length};});const max=Math.max(1,...days.map(d=>d.count));days.forEach((d,i)=>{const col=node('div','bar-column');const height=Math.max(2,(d.count/max)*92);col.style.setProperty('--h',`${height}%`);const bar=node('div',`bar${i===6?' is-today':''}`);bar.style.height=`${height}%`;bar.title=`${d.label}: ${d.count} vehicle events`;col.append(bar,node('span','bar-day',d.label));if(d.count){const count=node('span','bar-count',d.count);count.style.bottom=`calc(${height}% + 5px)`;col.append(count);}chart.append(col);});}
  function updateAlerts(){const list=$('attention-list');list.replaceChildren();const unknown=sortedEvents().filter(e=>e.unknown).slice(0,3);if(!unknown.length){list.append(node('div','empty','No unknown vehicle events'));return;}unknown.forEach(e=>{const item=node('div','attention-item'),icon=node('span','attention-icon','!'),body=node('div','attention-body'),title=node('div','attention-title'),plate=node('span','',e.plate),time=node('time','',formatTime(e.timestamp)),desc=node('p','',`${e.direction==='IN'?'Entry':'Exit'} · ${shortDate(e.timestamp)}`);title.append(plate,time);body.append(title,desc);item.append(icon,body);list.append(item);});}
  function renderTable(){const tbody=$('events-tbody');tbody.replaceChildren();const data=filteredEvents();$('records-count').textContent=`Showing ${data.length} of ${events.length} events`;if(!data.length){const tr=node('tr');const td=node('td','empty','No matching events. Try another filter.');td.colSpan=6;tr.append(td);tbody.append(tr);return;}data.forEach(e=>{const tr=node('tr');const plateTd=node('td');plateTd.append(node('span','plate',e.plate),node('span','plate-sub',e.site));const dateTd=node('td','',formatDate(e.timestamp));const movementTd=node('td');const direction=node('span',`direction ${e.direction}`);direction.append(node('span','direction-icon',e.direction==='IN'?'↘':'↗'),node('span','',e.direction==='IN'?'Entry':'Exit'));movementTd.append(direction);const companyTd=node('td','',e.company||'Not identified');const statusTd=node('td'),tag=node('span',`tag ${e.unknown?'tag-unknown':'tag-known'}`,e.unknown?'Unknown':'Recognized');statusTd.append(tag);const actionTd=node('td'),button=node('button','view-btn','View details →');button.type='button';button.addEventListener('click',()=>showDetails(e.id));actionTd.append(button);tr.append(plateTd,dateTd,movementTd,companyTd,statusTd,actionTd);tbody.append(tr);});}
  function render(){updateStats();updateChart();updateAlerts();renderTable();}
  function setView(next){view=next;document.querySelectorAll('[data-view]').forEach(b=>{if(b.classList.contains('nav-link'))b.classList.toggle('is-active',b.dataset.view===next);});const titles={camera:['License plate camera capture','Use your laptop webcam to capture, recognize and review a real plate.'],overview:['Site overview','A clear picture of who is coming and going at ARS Crossings.'],vehicles:['Vehicle log','Search the full history of simulated vehicle movements.'],alerts:['Unknown vehicle alerts','Review vehicles requiring identification or follow-up.']};$('page-title').textContent=titles[next][0];$('page-subtitle').textContent=titles[next][1];$('crumb-view').textContent=next==='camera'?'Camera capture':next==='vehicles'?'Vehicle log':next==='alerts'?'Alerts':'Overview';$('overview-extra').hidden=next!=='overview';$('camera-panel').hidden=next!=='camera';document.querySelector('.stats').hidden=next==='camera';$('records-panel').hidden=next==='camera';if(next!=='camera')stopCamera();$('table-heading').textContent=next==='alerts'?'Unknown vehicle events':next==='vehicles'?'All vehicle activity':'Recent vehicle activity';$('table-subheading').textContent=next==='alerts'?'All unrecognized vehicles in the demo dataset':'Search and review site traffic';if(next==='alerts'){$('status-filter').value='unknown';}else $('status-filter').value='all';renderTable();}
  function showDetails(id){selectedEvent=events.find(e=>e.id===id);if(!selectedEvent)return;const fields=[['License plate',selectedEvent.plate],['Site',selectedEvent.site],['Movement',selectedEvent.direction==='IN'?'Entry':'Exit'],['Timestamp',formatDate(selectedEvent.timestamp)],['Company',selectedEvent.company||'Not identified'],['Classification',selectedEvent.unknown?'Unknown':'Recognized'],['Source',selectedEvent.source==='webcam-reviewed'?'Laptop webcam — human reviewed':'Simulated demo event'],['Event ID',selectedEvent.id]];const dl=$('details-content');dl.replaceChildren();fields.forEach(([label,value])=>{const item=node('div');item.append(node('dt','',label),node('dd','',value));dl.append(item);});$('details-dialog').showModal();}
  function csvValue(input){const original=safeText(input);const s=/^[=+\-@\t\r]/.test(original)?`'${original}`:original;return /[",\r\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;}
  function exportCSV(){const headers=['Event ID','Site','License Plate','Timestamp (ISO)','Direction','Company','Classification','Source'];const rows=filteredEvents().map(e=>[e.id,e.site,e.plate,e.timestamp,e.direction,e.company,e.unknown?'Unknown':'Recognized',e.source].map(csvValue).join(','));const csv=[headers.join(','),...rows].join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`ars-vehicle-events-${new Date().toISOString().slice(0,10)}.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function addEvent(form){const plate=safeText(form.get('plate')).toUpperCase().replace(/\s+/g,' ').trim();if(!plate||plate.length>16)return;const company=safeText(form.get('company')).trim().slice(0,60);const unknown=form.get('unknown')==='on'||company==='';events.unshift({id:`demo-${(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID():Date.now().toString(36)}`,plate,direction:form.get('direction')==='OUT'?'OUT':'IN',company:unknown?'':company,unknown,timestamp:new Date().toISOString(),site:SITE,source:'simulated'});saveEvents(events.filter(e=>e.source==='simulated'));render();$('event-dialog').close();$('event-form').reset();}
  // Webcam capture: getUserMedia -> canvas snapshot -> OCR -> human review -> browser-local event.
  let cameraStream=null, ocrWorker=null, ocrLoading=null, captureData=null, captureBusy=false;
  function cameraStatus(message){$('camera-status').textContent=message;}
  function stopCamera(){
    if(cameraStream){for(const track of cameraStream.getTracks())track.stop();cameraStream=null;}
    const video=$('camera-video');if(video){video.pause();video.srcObject=null;}
    $('camera-start').disabled=false;$('camera-stop').disabled=true;$('camera-capture').disabled=true;
    $('camera-placeholder').hidden=!$('camera-snapshot').hidden;
    $('camera-target').hidden=true;
  }
  async function startCamera(){
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){cameraStatus('Camera access requires HTTPS or localhost, and a supported browser.');return;}
    $('camera-start').disabled=true;cameraStatus('Requesting permission to use your laptop camera…');
    try{
      cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}}});
      const video=$('camera-video');video.srcObject=cameraStream;await video.play();
      $('camera-snapshot').hidden=true;$('camera-placeholder').hidden=true;$('camera-target').hidden=false;
      $('camera-stop').disabled=false;$('camera-capture').disabled=false;
      cameraStatus('Camera ready. Hold the plate clearly in frame, then capture.');
    }catch(err){stopCamera();cameraStatus(err?.name==='NotAllowedError'?'Camera permission denied. Allow camera access in browser settings and retry.':`Could not start camera: ${err?.message||'Device unavailable'}`);}
  }
  function loadOCR(){
    if(window.Tesseract)return Promise.resolve(window.Tesseract);
    if(ocrLoading)return ocrLoading;
    ocrLoading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';script.async=true;
      script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(new Error('OCR library did not initialize'));
      script.onerror=()=>reject(new Error('OCR library could not download. Check internet access or retry.'));
      document.head.append(script);
    }).catch(e=>{ocrLoading=null;throw e;});return ocrLoading;
  }
  function recognizedPlate(text){
    const lines=String(text||'').toUpperCase().split(/[\n\r]+/).map(s=>s.replace(/[^A-Z0-9 -]/g,' ').replace(/\s+/g,' ').trim());
    const candidates=lines.flatMap(line=>[line,...line.split(/\s{2,}/)]).map(s=>s.replace(/\s+/g,'').replace(/[^A-Z0-9]/g,''))
      .filter(s=>s.length>=4&&s.length<=10&&/[0-9]/.test(s)&&/[A-Z]/.test(s));
    return candidates.sort((a,b)=>Math.abs(a.length-7)-Math.abs(b.length-7))[0]||'';
  }
  async function capturePlate(){
    if(captureBusy||!cameraStream)return;
    const video=$('camera-video');if(!video.videoWidth||!video.videoHeight){cameraStatus('Waiting for camera frames. Try again.');return;}
    captureBusy=true;$('camera-capture').disabled=true;$('camera-review').hidden=true;
    const canvas=$('camera-canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(video,0,0,canvas.width,canvas.height);
    captureData=canvas.toDataURL('image/jpeg',.9);
    $('camera-snapshot').src=captureData;$('camera-snapshot').hidden=false;$('camera-target').hidden=true;
    stopCamera();
    cameraStatus('Analyzing captured image for plate characters…');
    try{
      const Tesseract=await loadOCR();
      if(!ocrWorker)ocrWorker=await Tesseract.createWorker('eng',1,{logger:m=>{if(m.status==='recognizing text')cameraStatus(`Reading plate… ${Math.round((m.progress||0)*100)}%`);}});
      await ocrWorker.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789- ',preserve_interword_spaces:'1'});
      // Use the same central guide shown in the webcam preview, then retry the whole frame.
      const crop=document.createElement('canvas');crop.width=1400;crop.height=480;
      const cropCtx=crop.getContext('2d',{willReadFrequently:true});
      cropCtx.drawImage(canvas,Math.round(canvas.width*.17),Math.round(canvas.height*.27),Math.round(canvas.width*.66),Math.round(canvas.height*.46),0,0,crop.width,crop.height);
      const focused=await ocrWorker.recognize(crop);
      let plate=recognizedPlate(focused?.data?.text);
      if(!plate){const whole=await ocrWorker.recognize(canvas);plate=recognizedPlate(whole?.data?.text);}
      $('camera-plate').value=plate;
      $('camera-ocr-note').textContent=plate?`Suggested ${plate}. Confirm every character before saving.`:'No reliable plate candidate found. You can correct the result manually or retry with better lighting.';
      cameraStatus(plate?'Recognition complete. Please verify the plate before saving.':'Recognition uncertain. Review the image and enter the plate manually or retry.');
    }catch(e){
      $('camera-plate').value='';$('camera-ocr-note').textContent='OCR unavailable. You can type the plate from the captured image or retry after the library downloads.';
      cameraStatus(e?.message||'Recognition failed. Manual review is available.');
    }finally{$('camera-review').hidden=false;captureBusy=false;}
  }
  function saveCapturedPlate(){
    if(!captureData){cameraStatus('Capture an image before saving.');return;}
    const plate=safeText($('camera-plate').value).toUpperCase().replace(/[^A-Z0-9 -]/g,'').replace(/\s+/g,' ').trim();
    if(plate.length<4||plate.length>16){cameraStatus('Review the captured image and enter a plate with 4–16 characters.');$('camera-plate').focus();return;}
    const company=safeText($('camera-company').value).trim().slice(0,60);
    const item={id:`webcam-${crypto.randomUUID?crypto.randomUUID():Date.now()}`,plate,direction:$('camera-direction').value==='OUT'?'OUT':'IN',company,unknown:!company,timestamp:new Date().toISOString(),site:SITE,source:'webcam-reviewed'};
    capturedEvents.unshift(item);events.unshift(item);
    try{localStorage.setItem(CAMERA_STORE_KEY,JSON.stringify(capturedEvents));}catch(e){cameraStatus('Could not save to browser storage. Check available space and try again.');capturedEvents.shift();events.shift();return;}
    captureData=null;$('camera-review').hidden=true;$('camera-snapshot').hidden=true;$('camera-placeholder').hidden=false;$('camera-plate').value='';
    cameraStatus(`Saved reviewed plate ${plate} on this device. Camera image was not stored.`);
    render();
  }
  $('camera-start').addEventListener('click',startCamera);
  $('camera-stop').addEventListener('click',()=>{stopCamera();cameraStatus('Camera stopped.');});
  $('camera-capture').addEventListener('click',capturePlate);
  $('camera-save').addEventListener('click',saveCapturedPlate);
  window.addEventListener('pagehide',stopCamera);
  document.querySelectorAll('[data-view]').forEach(el=>el.addEventListener('click',()=>setView(el.dataset.view)));
  $('search-input').addEventListener('input',renderTable);$('direction-filter').addEventListener('change',renderTable);$('status-filter').addEventListener('change',renderTable);
  $('add-btn').addEventListener('click',()=>{$('event-dialog').showModal();$('plate-field').focus();});
  $('dialog-close').addEventListener('click',()=>$('event-dialog').close());$('cancel-btn').addEventListener('click',()=>$('event-dialog').close());
  $('event-form').addEventListener('submit',(event)=>{event.preventDefault();if(event.target.reportValidity())addEvent(new FormData(event.target));});
  $('details-close').addEventListener('click',()=>$('details-dialog').close());$('details-done').addEventListener('click',()=>$('details-dialog').close());
  $('export-btn').addEventListener('click',exportCSV);
  $('reset-btn').addEventListener('click',()=>{if(confirm('Reset all local demo events and captured plate records on this device?')){capturedEvents=[];try{localStorage.removeItem(CAMERA_STORE_KEY);}catch{}events=seedEvents();saveEvents(events);$('search-input').value='';$('direction-filter').value='all';setView('overview');render();}});
  if(window.location?.pathname?.replace(/\/$/,'')==='/camera')setView('camera');
  else render();
})();
