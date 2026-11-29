import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const css = readFileSync(new URL('styles.css', root), 'utf8');
const js = readFileSync(new URL('app.js', root), 'utf8');

class FakeElement {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this.listeners = new Map();
    this.style = { setProperty() {} };
    this.classes = new Set();
    this.classList = {
      contains: (x) => this.classes.has(x),
      toggle: (x, on) => on ? this.classes.add(x) : this.classes.delete(x),
    };
    this.dataset = {};
    this.value = '';
    this.textContent = '';
  }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = [...items]; }
  addEventListener(type, handler) { this.listeners.set(type, handler); }
  fire(type, event = {}) { return this.listeners.get(type)?.(event); }
  showModal() { this.isOpen = true; }
  close() { this.isOpen = false; }
  focus() { this.focused = true; }
  reset() { this.wasReset = true; }
  click() { this.clicked = true; }
  getContext() { return { drawImage(){} }; }
  pause() {}
  play() { return Promise.resolve(); }
  remove() { this.removed = true; }
}

function createHarness(path = '/') {
  const elements = new Map();
  const get = id => { if (!elements.has(id)) elements.set(id, new FakeElement()); return elements.get(id); };
  const navs = ['overview', 'camera', 'vehicles', 'alerts'].map(view => {
    const el = new FakeElement('button'); el.dataset.view = view; el.classes.add('nav-link'); return el;
  });
  const alertsLink = new FakeElement('button'); alertsLink.dataset.view = 'alerts';
  get('direction-filter').value = 'all';
  get('status-filter').value = 'all';
  get('camera-video').videoWidth=640;get('camera-video').videoHeight=480;
  get('camera-canvas').getContext=()=>({drawImage(){}});get('camera-canvas').toDataURL=()=> 'data:image/jpeg;base64,ZGVtbw==';
  const storage = new Map();
  const downloads = [];
  const document = {
    getElementById: get,
    createElement: tag => new FakeElement(tag),
    querySelectorAll: selector => selector === '[data-view]' ? [...navs, alertsLink] : [],
    querySelector: selector => selector === '.stats' ? get('stats-container') : null,
    body: new FakeElement('body'),
  };
  const URLStub = {
    createObjectURL: blob => { downloads.push(blob); return 'blob:test'; },
    revokeObjectURL() {},
  };
  class FormDataStub {
    constructor(form) { this.values = form.values; }
    get(key) { return this.values[key] ?? null; }
  }
  const context = {
    window:{addEventListener(){},location:{pathname:path},isSecureContext:true,Tesseract:{createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{text:'TX ABC1234'}})})}},navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}},
    document, localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    URL: URLStub, Blob, FormData: FormDataStub, confirm: () => true,
    setTimeout: fn => fn(), console, crypto: { randomUUID: () => 'test-uuid' },
  };
  vm.runInNewContext(js, context, { filename: 'app.js' });
  return { get, navs, alertsLink, storage, downloads, context };
}

test('source is split correctly and clearly labeled demo-only', () => {
  assert.match(html, /href="styles\.css"/);
  assert.match(html, /src="app\.js"/);
  assert.match(html, /DEMO MODE/);
  assert.match(css, /\[hidden\]\{display:none!important\}/);
  assert.doesNotThrow(() => new vm.Script(js));
});

test('dashboard initializes with expected simulated records', () => {
  const { get } = createHarness();
  assert.equal(get('stat-total').textContent, 16);
  assert.equal(get('stat-entries').textContent, 10);
  assert.equal(get('stat-exits').textContent, 6);
  assert.equal(get('stat-unknown').textContent, 4);
  assert.equal(get('events-tbody').children.length, 16);
  assert.equal(get('activity-chart').children.length, 7);
});

test('search, direction and status filters narrow the vehicle log', () => {
  const { get } = createHarness();
  get('search-input').value = 'M58-3K2'; get('search-input').fire('input');
  assert.equal(get('events-tbody').children.length, 2);
  get('search-input').value = ''; get('search-input').fire('input');
  get('direction-filter').value = 'IN'; get('direction-filter').fire('change');
  assert.equal(get('events-tbody').children.length, 10);
  get('direction-filter').value = 'all'; get('direction-filter').fire('change');
  get('status-filter').value = 'unknown'; get('status-filter').fire('change');
  assert.equal(get('events-tbody').children.length, 4);
});

test('add, persist, export and reset are functional with local demo data', () => {
  const { get, storage, downloads } = createHarness();
  const form = { reportValidity: () => true, values: { plate: 'TX TEST123', direction: 'IN', company: 'Demo LLC' } };
  get('event-form').fire('submit', { preventDefault() {}, target: form });
  assert.equal(get('stat-total').textContent, 17);
  assert.match(storage.values().next().value, /TX TEST123/);
  get('export-btn').fire('click');
  assert.equal(downloads.length, 1);
  get('reset-btn').fire('click');
  assert.equal(get('stat-total').textContent, 16);
});

test('unknown vehicle navigation shows alerts only', () => {
  const { get, navs } = createHarness();
  navs[3].fire('click');
  assert.equal(get('page-title').textContent, 'Unknown vehicle alerts');
  assert.equal(get('events-tbody').children.length, 4);
  assert.equal(get('overview-extra').hidden, true);
});


test('webcam capture, OCR suggestion, review, local saving, and CSV', async () => {
  const { get, navs, storage, downloads } = createHarness();
  await navs[1].fire('click');
  assert.equal(get('camera-panel').hidden, false);
  await get('camera-start').fire('click');
  assert.equal(get('camera-capture').disabled, false);
  await get('camera-capture').fire('click');
  assert.equal(get('camera-plate').value, 'TXABC1234');
  assert.equal(get('camera-review').hidden, false);
  assert.equal(get('stat-total').textContent, 16); // explicit review is required
  get('camera-save').fire('click');
  assert.equal(get('stat-total').textContent, 17);
  assert.match(storage.get('ars-site-intelligence-v04-captured-events'), /webcam-reviewed/);
  assert.match(storage.get('ars-site-intelligence-v04-captured-events'), /TXABC1234/);
  get('export-btn').fire('click');
  assert.equal(downloads.length, 1);
});

test('camera permission error does not create a vehicle event', async () => {
  const {get,navs,context} = createHarness();
  await navs[1].fire('click');
  context.navigator.mediaDevices.getUserMedia=async()=>{const err=new Error('Denied');err.name='NotAllowedError';throw err};
  await get('camera-start').fire('click');
  assert.match(get('camera-status').textContent,/permission denied/i);
  assert.equal(get('stat-total').textContent,16);
  assert.equal(get('camera-capture').disabled,true);
});


test('camera navigation hides dashboard and requires start',()=>{
 const {get,navs}=createHarness();navs[1].fire('click');
 assert.equal(get('camera-panel').hidden,false);
 assert.equal(get('stats-container').hidden,true);
 assert.equal(get('records-panel').hidden,true);
 assert.notEqual(get('camera-capture').disabled,false);
});

test('review cannot save invalid plate',async()=>{
 const {get,navs,storage}=createHarness();navs[1].fire('click');
 await get('camera-start').fire('click');await get('camera-capture').fire('click');
 get('camera-plate').value='!';get('camera-save').fire('click');
 assert.equal(get('stat-total').textContent,16);
 assert.equal(storage.has('ars-site-intelligence-v04-captured-events'),false);
});


test('direct /camera route opens camera view',()=>{
 const {get}=createHarness('/camera');
 assert.equal(get('camera-panel').hidden,false);
 assert.equal(get('page-title').textContent,'License plate camera capture');
});

test('OCR retries whole frame if central crop does not yield plate',async()=>{
 const {get,navs,context}=createHarness();
 let calls=0;
 context.window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{text:++calls===1?'NO PLATE':'TX ZX9876'}})})};
 navs[1].fire('click'); await get('camera-start').fire('click');await get('camera-capture').fire('click');
 assert.equal(calls,2);assert.equal(get('camera-plate').value,'TXZX9876');
});
