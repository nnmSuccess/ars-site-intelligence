import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const html=readFileSync(new URL('index.html',root),'utf8');
const css=readFileSync(new URL('styles.css',root),'utf8');
const js=readFileSync(new URL('app.js',root),'utf8');
class Element{
 constructor(){this.children=[];this.listeners={};this.classes=new Set();this.classList={contains:x=>this.classes.has(x),toggle:(x,on)=>on?this.classes.add(x):this.classes.delete(x)};this.style={setProperty(){}};this.dataset={};this.value='';this.textContent='';}
 append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x}
 addEventListener(type,fn){this.listeners[type]=fn}fire(type,arg={}){this.listeners[type]?.(arg)}
 showModal(){} close(){} focus(){} reset(){} click(){} remove(){}
}
function boot(){
 const els=new Map();const get=id=>{if(!els.has(id))els.set(id,new Element());return els.get(id)};
 get('direction-filter').value='all';get('status-filter').value='all';
 const navs=['overview','vehicles','alerts'].map(view=>{const x=new Element();x.classes.add('nav-link');x.dataset.view=view;return x});
 const store=new Map(),blobs=[];
 class FormDataStub{constructor(f){this.values=f.values}get(k){return this.values[k]??null}}
 vm.runInNewContext(js,{document:{getElementById:get,createElement:()=>new Element(),querySelectorAll:()=>navs,body:new Element()},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},URL:{createObjectURL:b=>{blobs.push(b);return 'blob:test'},revokeObjectURL(){}},Blob,FormData:FormDataStub,crypto:{randomUUID:()=>'test-uuid'},setTimeout:f=>f(),confirm:()=>true,console},{filename:'app.js'});
 return {get,navs,store,blobs};
}
test('static assets and demo labeling',()=>{assert.match(html,/href="styles\.css"/);assert.match(html,/src="app\.js"/);assert.match(html,/DEMO MODE/);assert.ok(css.length>1000);assert.doesNotThrow(()=>new vm.Script(js))});
test('dashboard displays 16 simulated records',()=>{const {get}=boot();assert.equal(get('stat-total').textContent,16);assert.equal(get('stat-entries').textContent,10);assert.equal(get('stat-exits').textContent,6);assert.equal(get('stat-unknown').textContent,4);assert.equal(get('events-tbody').children.length,16)});
test('search and direction filters',()=>{const {get}=boot();get('search-input').value='M58-3K2';get('search-input').fire('input');assert.equal(get('events-tbody').children.length,2);get('search-input').value='';get('search-input').fire('input');get('direction-filter').value='IN';get('direction-filter').fire('change');assert.equal(get('events-tbody').children.length,10)});
test('new demo event and CSV export',()=>{const {get,store,blobs}=boot();get('event-form').fire('submit',{preventDefault(){},target:{reportValidity:()=>true,values:{plate:'TEST-123',direction:'IN',company:'Demo'}}});assert.equal(get('stat-total').textContent,17);assert.ok([...store.values()].some(x=>x.includes('TEST-123')));get('export-btn').fire('click');assert.equal(blobs.length,1)});
test('unknown vehicle alerts and reset',()=>{const {get,navs}=boot();navs[2].fire('click');assert.equal(get('events-tbody').children.length,4);get('reset-btn').fire('click');assert.equal(get('stat-total').textContent,16)});
