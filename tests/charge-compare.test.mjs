import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {comparePage,comparePages} from '../custom_components/carrot_ha/frontend/carrot-charge-compare.js';
const base=()=>({current:{date:'2026-09-16',mode:'slow',cost_krw:6900,estimated_krw:7000,unit_price_krw:300,billed_kwh:23,battery_kwh:21,odometer_km:12138},
  previous:{date:'2026-09-10',unit_price_krw:313},since:{date:'2026-09-13',days:3,distance_km:1138,odometer_km:11000,km_per_kwh:5.4},before:{km_per_kwh:5}});
const text=html=>html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
test('pages use grouped numbers and say cheaper, more expensive and lost',()=>{
  const r=base();assert.deepEqual(comparePages(r),['price','distance','economy','loss']);
  assert.match(text(comparePage('price',r)),/13원 저렴하게 충전했어요/);
  assert.match(text(comparePage('price',{...r,previous:{...r.previous,unit_price_krw:280}})),/20원 비싸게 충전했어요/);
  assert.match(text(comparePage('distance',r)),/1,138km 를 달렸어요.*11,000km.*12,138km/);
  assert.match(text(comparePage('economy',r)),/0\.4km\/kWh 좋아졌어요/);
  assert.match(text(comparePage('loss',r)),/8\.7% 가 손실됐어요.*손실 금액 600원/);
  // Cost per km uses the energy that reached the battery: 300 × 23/21 ÷ 5.4.
  assert.match(text(comparePage('distance',r)),/km당 비용 61원/);
});
test('a free charge without a price leaves out every price and never shows a made-up zero',()=>{
  const r=base();Object.assign(r.current,{cost_krw:0,unit_price_krw:null});
  assert.deepEqual(comparePages(r),['distance','economy','loss']);
  assert.match(text(comparePage('distance',r)),/km당 비용 —/);assert.doesNotMatch(comparePage('loss',r),/손실 금액/);
  r.current.unit_price_krw=300;
  assert.match(text(comparePage('price',r)),/13원 저렴하게.*청구 금액 0원 예상 금액 7,000원 차이 −7,000원/);
});
test('missing values drop their page, and an unknown odometer is not shown',()=>{
  assert.deepEqual(comparePages({current:base().current,previous:null,since:null,before:null}),['loss']);
  const r=base();r.since.odometer_km=null;r.current.battery_kwh=null;r.before=null;
  assert.deepEqual(comparePages(r),['price','distance']);assert.doesNotMatch(comparePage('distance',r),/12,138|11,000/);
  assert.deepEqual(comparePages(null),[]);
});
test('English pages carry no Korean',()=>{for(const kind of comparePages(base()))assert.doesNotMatch(comparePage(kind,base(),true),/[가-힣]/);});
test('both screens load the module with a version and only for the first real amount',()=>{
  const dir='custom_components/carrot_ha/frontend/',car=readFileSync(dir+'carrot-charge-payment.js','utf8'),journal=readFileSync(dir+'carrot-vehicle-journal.js','utf8');
  assert.match(car,/searchParams\.set\('v', version\)/);assert.match(car,/data\.actual_cost_krw == null \? compareModule\(\)/);
  assert.match(journal,/journalModuleURL\('\.\/carrot-charge-compare\.js'\)/);
  assert.match(journal,/origin==='automatic'&&this\.editing\.actual_krw==null&&payload\.actual_krw!=null/);
  // Added by hand: compared first, and the popup opens only when there is something to show.
  assert.match(journal,/!this\.editing\?\.id&&payload\.actual_krw!=null\)\{[\s\S]{0,260}comparePages\(result\)\.length/);
  assert.match(journal,/'date','time','charge_mode'/);
  // The request must name the vehicle like the other journal requests.
  assert.match(journal,/'refuel\/compare','charge\/compare'\]\.includes\(type\)\?\{entry_id:this\.entry\}/);
});
