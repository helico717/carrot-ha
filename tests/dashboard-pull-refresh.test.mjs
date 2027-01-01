import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const F=new URL('../custom_components/carrot_ha/frontend/',import.meta.url),read=n=>readFileSync(new URL(n,F),'utf8');
const {enablePull,clearCarrotCache}=await import('data:text/javascript,'+encodeURIComponent(read('carrot-pull-refresh.js')));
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
test('the debug, log, terminal and parameter cards switch it on and off too',()=>{
  for(const n of ['dashboard-debug','web-logs-card','web-settings-card','terminal-card']){const s=read(`carrot-${n}.js`);assert.match(s,/_pullOff ?= ?enablePull\(this\)/,n);assert.match(s,/disconnectedCallback\(\) ?\{[^}]*_pullOff\?\.\(\)/,n)}
  for(const n of ['web-logs-card','web-settings-card'])assert.match(read(`carrot-${n}.js`),/_pullOff\?\.frame\(frame\)/,n);
  for(const n of ['web-logs-card','web-settings-card','terminal-card'])assert.match(read(`carrot-${n}.js`),/pullBlocked\(\)/,n);
});
test('only stored files of Carrot HA are cleared, and only those without a version are fetched again',async()=>{
  const kept=new Set(['https://ha.test/carrot_ha_static/a.js','https://ha.test/frontend_latest/core.js']),sent=[];
  globalThis.caches={keys:async()=>['file-cache'],open:async()=>({keys:async()=>[...kept].map(url=>({url})),delete:async r=>kept.delete(r.url)})};
  globalThis.location=new URL('https://ha.test/car');globalThis.fetch=async(url,o)=>{sent.push([url,o.cache]);return new Response('')};
  const names=['/carrot_ha_static/carrot-terminal-card.js','/carrot_ha_static/b.js?v=1','/carrot_ha_static/carrot_web_modern/assets/index-x.js','/frontend_latest/core.js','/carrot_ha_static/p.webp'];
  await clearCarrotCache([{location,performance:{getEntriesByType:()=>names.map(n=>({name:'https://ha.test'+n}))}}]);
  assert.deepEqual([...kept],['https://ha.test/frontend_latest/core.js']);assert.deepEqual(sent,[['https://ha.test/carrot_ha_static/carrot-terminal-card.js','reload']]);
});
