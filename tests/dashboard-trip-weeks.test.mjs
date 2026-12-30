import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.HTMLElement=class {attachShadow(){}};
const ago=d=>new Date(Date.now()-d*86400000).toISOString();
const trip=d=>({data:{started_at:ago(d),ended_at:ago(d),distance_m:1000,duration_s:60}});
for(const lang of ['ko','en']){
  const Card=(await import(`../custom_components/carrot_ha/frontend/carrot-dashboard-${lang}.js`)).default;
  const make=api=>{const c=new Card();c._hass={config:{time_zone:'Asia/Seoul'},callApi:api};c.device={entry_id:'e'};c.render=()=>{};c.saveViewState=()=>{};c._recentTrips=[trip(0),trip(3)];c.applyTrips();return c;};
  test(`${lang}: the older week is read once, when opened, and joined to later refreshes`,async()=>{
    let calls=0;const c=make(async()=>{calls++;return {events:[trip(0),trip(3),trip(9),trip(12)]};});
    let html=c.tripHistory(true);
    assert.equal((html.match(/data-trip-day=/g)||[]).length,7);assert.match(html,/data-trip-week="-1"[^>]*disabled/);assert.equal(calls,0);
    const today=c.tripDay;c.moveTripWeek(1);
    assert.equal(+new Date(today)-+new Date(c.tripDay),7*86400000);
    assert.match(c.tripHistory(true),/<span>—<\/span>/);
    await new Promise(r=>setTimeout(r));
    html=c.tripHistory(true);assert.match(html,/data-trip-week="1"[^>]*disabled/);assert.doesNotMatch(html,/<span>—<\/span>/);
    assert.equal(c.tripWeekDays().reduce((n,d)=>n+d.indices.length,0),2);
    c._recentTrips=[trip(0),trip(1),trip(3)];c.applyTrips();await c.loadOlder();
    assert.equal(calls,1);assert.equal(c.trips.length,5);
    c.moveTripWeek(1);assert.equal(c.tripWeek,1);c.moveTripWeek(-1);assert.equal(c.tripDay,today);
  });
  test(`${lang}: a failed older week says so and is tried again`,async()=>{
    let fail=true;const c=make(async()=>{if(fail)throw Error('x');return {events:[trip(9)]};}),warn=console.warn;console.warn=()=>{};
    c.tripHistory(true);c.moveTripWeek(1);await new Promise(r=>setTimeout(r));console.warn=warn;
    assert.match(c.tripHistory(true),lang==='ko'?/불러오지 못했습니다/:/could not be loaded/);assert.equal(c.trips.length,2);
    fail=false;await c.loadOlder();assert.equal(c.trips.length,3);
  });
}
