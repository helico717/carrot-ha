import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const F=new URL('../custom_components/carrot_ha/frontend/',import.meta.url),read=n=>readFileSync(new URL(n,F),'utf8');
const {enablePull}=await import('data:text/javascript,'+encodeURIComponent(read('carrot-pull-refresh.js')));
const device=(ua,coarse)=>{Object.defineProperty(globalThis,'navigator',{value:{userAgent:ua},configurable:true});globalThis.matchMedia=()=>({matches:coarse});
  const on=new Set();return {on,addEventListener:t=>on.add(t),removeEventListener:t=>on.delete(t)}};
test('only Android touch screens listen for the pull',()=>{
  for(const [ua,coarse] of [['Mozilla/5.0 (Windows NT 10.0)',false],['Mozilla/5.0 (iPhone; CPU iPhone OS 20_0) Home Assistant',true],['Mozilla/5.0 (Linux; Android 16) Chrome',false]]){const c=device(ua,coarse);enablePull(c);assert.equal(c.on.size,0,ua)}
  const c=device('Mozilla/5.0 (Linux; Android 16; Pixel 8a) Home Assistant',true),off=enablePull(c);assert.deepEqual([...c.on].sort(),['touchcancel','touchend','touchmove','touchstart']);off();assert.equal(c.on.size,0);
});
test('both dashboards and the journal switch it on and off with the card',()=>{
  for(const n of ['ko','en']){const s=read(`carrot-dashboard-${n}.js`);assert.match(s,/_pullOff=enablePull\(this\)/);assert.match(s,/disconnectedCallback\(\)\{.*this\._pullOff\?\.\(\)/)}
  const j=read('carrot-vehicle-journal.js');assert.match(j,/_pullOff=enablePull\(this\)/);assert.match(j,/_pullOff\?\.\(\)/);
});
test('replay pictures carry the version of the module',()=>{
  const s=read('carrot-replay.js');assert.equal((s.match(/\.webp/g)||[]).length,(s.match(/\.webp\$\{PICV\}/g)||[]).length);
});
