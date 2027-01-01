import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(`../custom_components/carrot_ha/frontend/${name}`,import.meta.url),'utf8');
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// A small browser history: back() and go() answer later through popstate, as a browser does.
const entries=[null];let at=0;const listeners=[];
globalThis.Node=class{constructor(){this.isConnected=true}};
globalThis.addEventListener=(type,fn)=>{if(type==='popstate')listeners.push(fn)};
globalThis.history={get state(){return entries[at]},pushState(state){entries.length=at+1;entries.push(state);at++},
  go(n){setTimeout(()=>{at=Math.max(0,at+n);listeners.forEach(fn=>fn())},1)}};
const url='data:text/javascript,'+encodeURIComponent(read('carrot-back-close.js'));
const {back}=await import(url);

class Dialog extends Node{
  constructor(refuse=false){super();this.open=true;this.refuse=refuse;this.on=[]}
  addEventListener(type,fn){this.on.push(fn)}
  dispatchEvent(){return !this.refuse}
  close(){this.open=false;this.on.splice(0).forEach(fn=>fn())}
}
globalThis.Event??=class{};

test('back closes one window at a time, the newest first',async()=>{
  const a=new Dialog(),b=new Dialog();back.dialog(a);back.dialog(b);await wait(60);
  assert.equal(at,2);
  history.go(-1);await wait(60);assert.deepEqual([a.open,b.open,at],[true,false,1]);
  history.go(-1);await wait(60);assert.deepEqual([a.open,at],[false,0]);
});
test('closing on the screen takes the history entry back',async()=>{
  const a=new Dialog();back.dialog(a);await wait(60);assert.equal(at,1);
  a.close();await wait(80);assert.equal(at,0);
});
test('a window that refuses to close keeps its place',async()=>{
  const a=new Dialog(true);back.dialog(a);await wait(60);
  history.go(-1);await wait(560);assert.deepEqual([a.open,at],[true,1]);
  a.close();await wait(80);assert.equal(at,0);
});
test('repeated reports add one entry, and a removed window gives its entry back',async()=>{
  const key=new Node();for(let i=0;i<3;i++)back.set(key,true,()=>{});await wait(60);assert.equal(at,1);
  key.isConnected=false;back.set('other',true,()=>{});back.set('other',false);await wait(80);assert.equal(at,0);
});
test('modules loaded under different versions share one stack',async()=>{
  assert.equal((await import(url+'//v2')).back,back);
});
test('every dashboard window reports itself',()=>{
  for(const lang of ['ko','en']){
    const s=read(`carrot-dashboard-${lang}.js`);
    assert.equal(s.split('dlg.showModal();').length-1,s.split('back.dialog(dlg)').length-1,lang);
  }
  for(const name of ['charge-payment','camera-360','parking-nvr','replay','web-logs-card'])assert.match(read(`carrot-${name}.js`),/carrotBack/,name);
  assert.match(read('carrot-vehicle-journal.js'),/watchLayers\(this\.shadowRoot/);
});
test('a record with unsaved input asks before it closes',()=>{
  const s=read('carrot-vehicle-journal.js');
  assert.match(s,/\$\('close'\)\.onclick=\(\)=>this\.closeRecord\(\)/);
  assert.match(s,/hasUnsavedRecord\(\)\)\{e\.preventDefault\(\);this\.closeRecord\(\);\}/);
  assert.match(s,/alt:'저장 안 함',no:'계속 작성'/);
  // Home Assistant patches form.elements so that iterating it throws.
  assert.doesNotMatch(s,/\[\.\.\.[^\]]*\.elements\]|of [\w.]+\.elements\)|Array\.from\([^)]*\.elements\)/);
});
