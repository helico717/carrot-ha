import fs from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mergeConsecutiveTrips, mergeConsecutiveCharges, tripTimeline, tripDays} from '../custom_components/carrot_ha/frontend/carrot-trip-days.js';

globalThis.HTMLElement = class { attachShadow() { return {}; } };
globalThis.customElements = {get() {}, define() {}};
const {default: Korean} = await import('../custom_components/carrot_ha/frontend/carrot-dashboard-ko.js');
const {default: English} = await import('../custom_components/carrot_ha/frontend/carrot-dashboard-en.js');
const {default: Debug} = await import('../custom_components/carrot_ha/frontend/carrot-dashboard-debug.js');
const day = tripDays([], 'Asia/Seoul').at(-1).key;
const trip = (start, end, extra = {}) => ({data: {
  started_at: `${day}T${start}:00+09:00`, ended_at: `${day}T${end}:00+09:00`,
  duration_s: 600, distance_m: 10000, energy_wh: 2000, efficiency_km_kwh: 5, ...extra
}});

test('Korean and English dashboards group charge totals and unit prices by thousands', () => {
  for (const Class of [Korean, English]) {
    const card = new Class();
    card.tab = 'charge';
    card._hass = {config:{time_zone:'Asia/Seoul'}};
    card.charges = [{data:{started_at:`${day}T08:00:00+09:00`,ended_at:`${day}T09:00:00+09:00`,duration_s:3600,energy_kwh:10,actual_cost_krw:1234567,effective_cost_krw:1234567}}];
    card.chargeDay = day;
    const history = card.chargeHistory();
    assert.match(history, /1,234,567/);
    assert.match(history, /123,457/);
    assert.doesNotMatch(history, />1234567(?:원|\s*<)/);
  }
});

test('unknown or rejected energy never becomes zero consumption in merged trips', () => {
  for (const extra of [{energy_wh: undefined}, {energy_wh: 2000, energy_rejected: true}]) {
    const raw = [trip('08:00', '08:10'), trip('08:20', '08:30', extra), trip('08:40', '08:50')];
    const merged = mergeConsecutiveTrips(raw, 'Asia/Seoul')[0].data;
    assert.equal(merged.distance_m, 30000);
    assert.equal(merged.energy_wh, null);
    assert.equal(merged.efficiency_km_kwh, null);
    assert.equal(raw[0].data.energy_wh, 2000);
  }
  const valid = mergeConsecutiveTrips([trip('08:00','08:10'), trip('08:20','08:30', {energy_wh:3000})], 'Asia/Seoul')[0].data;
  assert.equal(valid.energy_wh, 5000);
  assert.equal(valid.efficiency_km_kwh, 4);
});

test('merged charge SOC follows the final boundary and sums estimated gains', () => {
  const raw = [trip('08:00','08:10', {energy_kwh:7.8, start_soc_percent:20, end_soc_percent:30, soc_charged_percent:10}),
    trip('08:15','08:25', {energy_kwh:7.8, start_soc_percent:30, end_soc_percent:40, soc_charged_percent:10})];
  const measured = mergeConsecutiveCharges(raw)[0].data;
  assert.equal(measured.energy_kwh, 15.6);
  assert.equal(measured.start_soc_percent, 20);
  assert.equal(measured.end_soc_percent, 40);
  assert.equal(measured.soc_charged_percent, 20);
  raw[1].data.soc_retroactive_estimated = true;
  delete raw[1].data.start_soc_percent;
  delete raw[1].data.end_soc_percent;
  const mixed = mergeConsecutiveCharges(raw)[0].data;
  assert.equal(mixed.soc_charged_percent, 20);
  assert.equal(mixed.end_soc_percent, null);
  assert.equal(mixed.soc_retroactive_estimated, true);
  delete raw[1].data.soc_charged_percent;
  assert.equal(mergeConsecutiveCharges(raw)[0].data.soc_charged_percent, null);
});

test('timeline uses HA local time and elapsed boundaries including stops', () => {
  const event = mergeConsecutiveTrips([trip('08:00','08:10'),trip('08:20','08:30')], 'Asia/Seoul')[0];
  assert.equal(event.data.duration_s, 1200);
  const seoul = tripTimeline(event, 'Asia/Seoul');
  assert.ok(Math.abs(seoul.leftPct - 100/3) < 1e-9);
  assert.ok(Math.abs(seoul.widthPct - 30/1440*100) < 1e-9);
  const utc = tripTimeline(event, 'UTC');
  assert.ok(Math.abs(utc.leftPct - 23/24*100) < 1e-9);
  const crossing = tripTimeline(trip('23:50','00:10', {ended_at:new Date(new Date(`${day}T23:50:00+09:00`).getTime()+1200000).toISOString()}), 'Asia/Seoul');
  assert.ok(Math.abs(crossing.leftPct + crossing.widthPct - 100) < 1e-9);
});

test('main dashboards list the whole day behind an expand button instead of pages', () => {
  for (const [Card, label] of [[Korean, /펼치기 · 총 9개/], [English, /Show all · 9 trips/]]) {
    const card = new Card();
    card._hass = {config:{time_zone:'Asia/Seoul'}};
    card.trips = Array.from({length:9}, () => trip('08:00','08:10'));
    card.tripDay = day;
    card.selected = 8;
    const html = card.tripHistory(true);
    assert.equal((html.match(/class="o-row sleek-trip-card/g) || []).length, 9);
    assert.match(html, /data-trips-more/);
    assert.match(html, label);
    assert.doesNotMatch(html, /data-nav-page/);
  }
});

test('the debug dashboard keeps explicit pagination with a selected trip', () => {
  const debug = Object.create(Debug.prototype);
  debug.state = {lang:'ko', theme:'dark', mode:'parked'};
  const debugCard = {v:{}, tab:'trips', selected:null, render(){}, vehicleStatus(){return {key:'parked',label:'parked'};}};
  debug.patchDashCard(debugCard);
  for (const card of [debugCard]) {
    card._hass = {config:{time_zone:'Asia/Seoul'}};
    card.trips = Array.from({length:9}, () => trip('08:00','08:10'));
    card.tripDay = day;
    card.selected = 0;
    card.tripHistory(true);
    card._tripPage = 2;
    const html = card.tripHistory(true);
    assert.equal(card._tripPage, 2);
    assert.equal(card.selected, 0);
    assert.match(html, /2 \/ 2/);
    card.selected = 1;
    card.tripHistory(true);
    assert.equal(card._tripPage, 1);
    card.selected = 8;
    card.tripHistory(true);
    assert.equal(card._tripPage, 2);
  }
});


test('daily summary uses repaired source trips regardless of display merging', () => {
  const raw = [trip('08:00','08:30', {duration_s:1800, distance_m:18000,
    distance_raw_m:12000, distance_estimated:true, energy_wh:3000}),
    trip('08:40','09:00', {duration_s:1200, energy_wh:undefined, energy_rejected:true}),
    trip('12:00','12:20', {duration_s:1200, energy_wh:2500})];
  for (const Class of [Korean, English]) {
    const card = new Class();
    card.tab = 'trips';
    card._hass = {config:{time_zone:'Asia/Seoul'}};
    card._rawTrips = raw;
    card.trips = raw;
    card.tripDay = day;
    card.selected = null;
    // Extract the four metric values, excluding the history list and its badges.
    const values = () => [...card.body({}, {}, true).matchAll(/<strong>(.*?)<\/strong>/g)].slice(0,4).map(m=>m[1]);
    const separate = values();
    assert.match(separate[0], /38/);
    assert.match(separate[2], /5[.,]1/);
    assert.match(separate[3], /33/);
    card.trips = mergeConsecutiveTrips(raw,'Asia/Seoul');
    assert.equal(card.trips.length, 2);
    assert.deepEqual(values(), separate);
    // Cached/display-only records can recover original parts as well.
    card._rawTrips = [];
    assert.deepEqual(values(), separate);
  }
});

test('merged trips never substitute an intermediate SOC for the missing final boundary', () => {
  const t1 = trip('07:47', '09:11', {
    duration_s: 5040, distance_m: 75000, start_soc_percent: 46.0, end_soc_percent: 29.0,
    start_battery_wh: 35880, end_battery_wh: 22620, energy_wh: 10870, efficiency_km_kwh: 6.9, soc_used_percent: 17.0
  });
  const t2 = trip('09:17', '09:20', {
    duration_s: 180, distance_m: 1060, start_soc_percent: null, end_soc_percent: null,
    start_battery_wh: null, end_battery_wh: null, energy_wh: null, efficiency_km_kwh: null, soc_used_percent: null
  });
  const merged = mergeConsecutiveTrips([t1, t2], 'Asia/Seoul')[0].data;
  assert.equal(merged.distance_m, 76060);
  assert.equal(merged.start_soc_percent, 46.0);
  assert.equal(merged.end_soc_percent, null);
  assert.equal(merged.soc_used_percent, null);
  assert.equal(merged.merged, true);
  assert.equal(merged.merge_count, 2);
});

test('merged trips combine battery usage and energy when second trip has valid energy', () => {
  const t1 = trip('07:47', '09:11', {
    duration_s: 5040, distance_m: 75000, start_soc_percent: 46.0, end_soc_percent: 29.0,
    start_battery_wh: 35880, end_battery_wh: 22620, energy_wh: 10870, efficiency_km_kwh: 6.9, soc_used_percent: 17.0
  });
  const t2 = trip('09:17', '09:20', {
    duration_s: 180, distance_m: 1060, start_soc_percent: 29.0, end_soc_percent: 28.8,
    start_battery_wh: 22620, end_battery_wh: 22460, energy_wh: 160, efficiency_km_kwh: 6.6, soc_used_percent: 0.2
  });
  const merged = mergeConsecutiveTrips([t1, t2], 'Asia/Seoul')[0].data;
  assert.equal(merged.distance_m, 76060);
  assert.equal(merged.start_soc_percent, 46.0);
  assert.equal(merged.end_soc_percent, 28.8);
  assert.equal(merged.soc_used_percent, 17.2);
  assert.equal(merged.energy_wh, 11030);
  assert.equal(merged.efficiency_km_kwh, 6.9);
});

test('merged trips do not include parked energy or substitute missing sub-trip energy', () => {
  const t1 = trip('07:47', '09:11', {
    duration_s: 5040, distance_m: 75000, start_soc_percent: 46.0, end_soc_percent: 29.0,
    start_battery_wh: 35880, end_battery_wh: 22620, energy_wh: 10870, efficiency_km_kwh: 6.9, soc_used_percent: 17.0
  });
  const t2 = trip('09:17', '09:20', {
    duration_s: 180, distance_m: 1060, start_soc_percent: 29.0, end_soc_percent: 28.8,
    start_battery_wh: 22620, end_battery_wh: 22460, energy_wh: null
  });
  const merged = mergeConsecutiveTrips([t1, t2], 'Asia/Seoul')[0].data;
  assert.equal(merged.distance_m, 76060);
  assert.equal(merged.energy_wh, null);
  assert.equal(merged.efficiency_km_kwh, null);
  assert.equal(merged.start_soc_percent, 46.0);
  assert.equal(merged.end_soc_percent, 28.8);
});

test('merged trips with 3 trips preserve end SoC across intermediate and final sub-trips', () => {
  const t1 = trip('07:47', '09:11', {
    duration_s: 5040, distance_m: 75000, start_soc_percent: 46.0, end_soc_percent: 29.0,
    start_battery_wh: 35880, end_battery_wh: 22620, energy_wh: 10870, efficiency_km_kwh: 6.9, soc_used_percent: 17.0
  });
  const t2 = trip('09:17', '09:20', {
    duration_s: 180, distance_m: 1060, start_soc_percent: 29.0, end_soc_percent: 28.8,
    start_battery_wh: 22620, end_battery_wh: 22460, energy_wh: 160, efficiency_km_kwh: 6.6, soc_used_percent: 0.2
  });
  const t3 = trip('09:25', '09:27', {
    duration_s: 120, distance_m: 500, start_soc_percent: null, end_soc_percent: null,
    start_battery_wh: null, end_battery_wh: null, energy_wh: null, efficiency_km_kwh: null, soc_used_percent: null
  });
  const merged = mergeConsecutiveTrips([t1, t2, t3], 'Asia/Seoul')[0].data;
  assert.equal(merged.distance_m, 76560);
  assert.equal(merged.start_soc_percent, 46.0);
  assert.equal(merged.end_soc_percent, null);
  assert.equal(merged.soc_used_percent, null);
  assert.equal(merged.energy_wh, null);
  assert.equal(merged.merge_count, 3);
});


test('battery card range reads the range_km entity value before the SOC approximation', () => {
  for (const name of ['ko', 'en', 'debug']) {
    const src = fs.readFileSync(new URL(`../custom_components/carrot_ha/frontend/carrot-dashboard-${name}.js`, import.meta.url), 'utf8');
    assert.match(src, /\[v\.range_km, v\.estimated_range_km\]\.find/, name);
  }
});

test('parking note: empty button, then text with one thumbnail, edit and delete', () => {
  for (const [Card, add, edit] of [[Korean, '주차 메모', '수정'], [English, 'Parking note', 'Edit']]) {
    const card = new Card();
    const empty = card.memoBlockHtml({parking_memo: null});
    assert.match(empty, /o-memo-new/);
    assert.match(empty, new RegExp(add));
    card._memoUrls = {abc123: 'blob:x'};
    const html = card.memoBlockHtml({parking_memo: {text: 'B2 <C-14>', photos: ['abc123'], has_location: true}});
    assert.match(html, /B2 &lt;C-14&gt;/);
    assert.equal((html.match(/data-memo-photo=/g) || []).length, 1);
    assert.match(html, /src="blob:x"/);
    assert.match(html, /data-memo-open/);
    assert.match(html, /data-memo-delete/);
    assert.match(html, new RegExp(`>${edit}<`));
    assert.doesNotMatch(html, /\d{1,2}:\d{2}/);
    assert.match(card.memoPillHtml({parking_memo: {text: 'B2\nleft', photos: []}}), /data-memo-goto[^>]*>.*B2</s);
  }
});
