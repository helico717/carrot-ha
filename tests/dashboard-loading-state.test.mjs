import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.HTMLElement=class {attachShadow(){}};
const text=html=>html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const words={ko:{wait:'불러오는 중',failed:'불러오지 못했습니다',lock:/잠김/,empty:/기록 없음|기록이 없습니다|기록된 \S+ 없습니다|0회|0원/,trips:/기록된 주행이 없습니다/,charges:/기록된 충전이 없습니다/},
  en:{wait:'Loading',failed:'Could not load',lock:/Locked/,empty:/No records|No trips|No charges/,trips:/No trips recorded/,charges:/No charges recorded/}};
for(const lang of ['ko','en']){
  const Card=(await import(`../custom_components/carrot_ha/frontend/carrot-dashboard-${lang}.js`)).default,w=words[lang];
  const make=state=>{const card=new Card();card._hass={states:{},config:{time_zone:'Asia/Seoul'}};card.config={};card.vehicleImage=()=>'';return Object.assign(card,state);};
  test(`${lang}: values on their way never read as locked, empty or zero`,()=>{
    const card=make({busy:true,v:{}});
    for(const tab of ['overview','trips','parking','charge']){
      card.tab=tab;const shown=text(card.body(card.v,{},tab==='trips'));
      assert.ok(shown.includes(w.wait),tab);assert.doesNotMatch(shown,w.lock,tab);assert.doesNotMatch(shown,w.empty,tab);
    }
    // History can arrive before the vehicle state; the lock must still wait.
    card.v={battery_history:[],charge_cost_totals:{effective_cost_krw:1}};
    assert.doesNotMatch(text(card.overview(card.v)),w.lock);
  });
  test(`${lang}: a failed load says so, and a real empty answer says empty`,()=>{
    const failed=make({busy:false,_initialDataSettled:true,v:{}});
    assert.ok(text(failed.tripHistory(true)).includes(w.failed));assert.ok(text(failed.chargeHistory()).includes(w.failed));assert.doesNotMatch(text(failed.overview({})),w.lock);
    const empty=make({busy:true,_tripsLoaded:true,_chargesLoaded:true,v:{doors_locked:true}});
    assert.match(text(empty.tripHistory(true)),w.trips);assert.match(text(empty.chargeHistory()),w.charges);assert.match(text(empty.overview(empty.v)),w.lock);
  });
}
test('the charge memo stays locked until the saved one is shown',()=>{
  const source=readFileSync('custom_components/carrot_ha/frontend/carrot-charge-payment.js','utf8');
  assert.match(source,/memoEl\.disabled = true;[\s\S]{0,300}memoEl\.value = memoLoaded; memoEl\.disabled = false/);
});
