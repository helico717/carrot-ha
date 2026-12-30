import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const F=new URL('../custom_components/carrot_ha/frontend/',import.meta.url),read=n=>readFileSync(new URL(n,F),'utf8');
globalThis.HTMLElement=class{};globalThis.customElements={get(){},define(){}};
const {EN,CarrotReplay}=await import(new URL('carrot-replay.js',F));

test('replay is the last block of the trips tab and has no tab or menu entry',()=>{
  for(const lang of ['ko','en']){
    const s=read(`carrot-dashboard-${lang}.js`);
    assert.ok(s.includes(`assistPanelHtml(this,'${lang}')+'<div class="replay-host" data-replay-host="1"></div>':''}\`;`));
    assert.ok(s.includes("if(this.tab==='trips')this.mountReplay();"));
    assert.ok(!/OV_TABS=[^\n]*(리플레이|Replay)/.test(s));
    assert.ok(s.includes('this._replay.destroy()'));
  }
  assert.match(read('carrot-view-state.js'),/'replay-host'\]/);
});
test('every Korean text of the replay has English',()=>{
  const s=read('carrot-replay.js'),code=s.slice(s.indexOf('export class'));
  for(const [,x] of code.matchAll(/this\.t\('([^']+)'\)/g))assert.ok(x in EN,x);
});
test('position maps to the right minute, also across a missing one',()=>{
  const r=Object.create(CarrotReplay.prototype);r.trip={parts:[{off:0,started_ms:0},{off:60,started_ms:60000},{off:120,started_ms:300000}]};
  assert.deepEqual([0,59.9,60,119,121].map(s=>r.part(s)),[0,0,1,1,2]);
  r.minute=2;r.sec=130;assert.equal(r.wall(),310000);
});
test('ten second efficiency uses distance and energy and shows regeneration',()=>{
  const make=kw=>{const r=Object.create(CarrotReplay.prototype),rows=Array.from({length:300},(_,i)=>[i/5,kw]);r.trip={parts:[{name:'a',started_ms:0,duration_s:60,route:Array.from({length:60},(_,t)=>[t,0,0,60])}]};r.minute=0;r.cache=new Map([['a',{pt:{rows}}]]);r.data=()=>r.cache.get('a');return r};
  assert.ok(Math.abs(make(12).efficiency(30)-5)<1e-9);assert.equal(make(-5).efficiency(30),'regen');assert.equal(make(12).efficiency(3),null);
});
test('missing minutes break the driven line and are counted',()=>{
  const r=Object.create(CarrotReplay.prototype),p=n=>({name:'a--'+n,started_ms:n*60000,duration_s:60,route:[[0,37+n,127,30],[59,37.5+n,127,30]]});
  r.trip={parts:[p(0),p(1),p(9)]};assert.equal(r.missing(),7);assert.deepEqual(r.lines().map(l=>l.length),[4,2]);
  r.trip={parts:[p(0),p(1),p(2)]};assert.equal(r.missing(),0);assert.equal(r.lines().length,1);
});
