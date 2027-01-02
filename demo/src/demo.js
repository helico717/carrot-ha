// Runs the real screens of Carrot HA in a browser, with a stand-in for Home Assistant that holds made-up data.
// Nothing is sent anywhere: what is saved or deleted here lasts until the page is reloaded.
import {createSyntheticStore} from './vehicle.js';
import {makeJournal} from './journal.js';
import {createRecordings} from './recordings.js';
import {hud, vehicle, LAP, distance, kph} from './drive.js';
import {ROUTES} from './routes.js';

const HERE = new URL('../', import.meta.url), FE = new URL('./fe/', HERE), ENTRY = 'demo-entry', DEVICE = 'demo-car', V = '0.0.0-demo';
const query = new URLSearchParams(location.search), pick = (key, list) => list.includes(query.get(key)) ? query.get(key) : list[0];
const sim = {page: pick('page', ['car', 'journal', 'params', 'logs', 'terminal', 'debug']), lang: pick('lang', ['ko', 'en']), theme: pick('theme', ['dark', 'light']), state: pick('state', ['parked', 'ac', 'dc', 'driving', 'offline'])};
const t = (ko, en) => sim.lang === 'en' ? en : ko, clone = x => structuredClone(x), wait = ms => new Promise(r => setTimeout(r, ms)), dark = () => sim.theme === 'dark';

// The demo's day is always the same one, so the lists and months are never empty.
const RealDate = Date, shift = RealDate.parse('2026-12-23T17:20:00+09:00') - RealDate.now();
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift); } static now() { return RealDate.now() + shift; } };

const EN = {'시청 지하주차장 급속충전소': 'City Hall Garage Fast Charger', '광장 앞 공영주차장 완속충전소': 'Plaza Public Parking Charger', '강변 초급속 충전소': 'Riverside Ultra-fast Charger', '역 앞 공영주차장 완속충전소': 'Station Square Charger', '광장 앞 충전소': 'Plaza Charger', '서울특별시 중구 세종대로 110': '110 Sejong-daero, Jung-gu, Seoul'};
const speak = value => sim.lang === 'en' ? JSON.parse(Object.entries(EN).reduce((s, [a, b]) => s.replaceAll(a, b), JSON.stringify(value))) : value;

const store = createSyntheticStore(), cars = store.makeHass(sim), journal = makeJournal({today: new Date()}), recordings = createRecordings(() => Date.now());
let memo = null; const photos = new Map(), favorites = {};
const memoView = () => memo && {...memo, photos: [...photos.keys()], has_location: true, clear_distance_m: 300};

// ---- drive replays: the same made-up minute, as often as the drive is long
const minute = {hud: null, pt: null}, trips = (await cars.callApi('GET', 'carrot_ha/v1/history/x?kind=trip')).events.map(e => e.data);
const segments = trips.slice(0, 6).flatMap((d, i) => Array.from({length: Math.floor(d.duration_s / 60)}, (_, n) => [`0000${(90 - i).toString(16).padStart(4, '0')}--${(0xa1b2c3d4 + i * 7919).toString(16)}--${n}`, Date.parse(d.started_at) + n * 60000, 60, 0, 21e6])).sort((a, b) => a[1] - b[1]);
const policy = {enabled: true};
function drive(from, to) {
  const list = segments.filter(s => Math.min(to, s[1] + 60000) - Math.max(from, s[1]) > 2000), trip = trips.find(d => Date.parse(d.started_at) <= list[0]?.[1] + 1 && Date.parse(d.ended_at) > list[0]?.[1]);
  const line = trip?.route || [], begin = Date.parse(trip?.started_at);
  const parts = list.map(([name, started_ms]) => ({name, started_ms, duration_s: 60, km: +(LAP / 1000).toFixed(3), max_kph: Math.round(Math.max(...Array.from({length: 60}, (_, i) => kph(i)))), speed: Array.from({length: 12}, (_, i) => +kph(i * 5 + 2.5).toFixed(1)),
    route: Array.from({length: 31}, (_, i) => { const at = (started_ms - begin) / 1000 + i * 2, k = Math.min(line.length - 1.001, at / trip.duration_s * (line.length - 1)), a = line[Math.floor(k)], b = line[Math.floor(k) + 1], r = k % 1; return [i * 2, a.latitude + (b.latitude - a.latitude) * r, a.longitude + (b.longitude - a.longitude) * r, kph(i * 2 % 60)]; })}));
  return {parts, events: parts.flatMap((_, i) => [...(i ? [] : [[0, 1, 'on']]), [i, 30.5, 'lane', 'left'], [i, 49.5, 'lane', 'right']])};
}
const reply = (value, status = 200) => new Response(value instanceof Blob ? value : JSON.stringify(value), {status, headers: {'Content-Type': value instanceof Blob ? value.type : 'application/json'}});
function replay(path, query) {
  if (path === 'index') return reply({segments, enabled: policy.enabled, device: {at: Date.now() - 42000, waiting: 0}, keep_days: 14, bytes: segments.length * 21e6});
  if (path === 'drive') return reply(drive(+query.get('from'), +query.get('to')));
  if (path.endsWith('/hud.json.gz')) return reply(minute.hud ||= hud());
  if (path.endsWith('/pt.json.gz')) return reply(minute.pt ||= vehicle());
  return reply({}, 404);
}

// ---- the log page: its pictures, videos and logs are files next to this page
const routeOf = name => name.slice(0, name.lastIndexOf('--')), LOGS = '/api/carrot_ha/v1/carrot_web/logs/';
let recent = '';
function logs(path, query, init) {
  const offset = +(query.get('offset') || 0), limit = +(query.get('limit') || 40), page = items => ({revision: 'demo', total: items.length, items: items.slice(offset, offset + limit)}), p = path.split('/');
  if (path === 'recent') { if (init?.method?.toUpperCase() === 'PATCH') recent = JSON.parse(init.body).segment; return reply({segment: recent}); }
  if (path === 'routes') { const by = Map.groupBy(segments, s => routeOf(s[0])), items = [...by].map(([route, list]) => ({route, count: list.length, start: list[0][1] / 1000, end: list.at(-1)[1] / 1000 + 60, cover: list[0][0], video: true})).sort((a, b) => b.start - a.start); return reply(page(query.get('order') === 'asc' ? items.reverse() : items)); }
  if (p[0] === 'routes' && p[2] === 'segments') { const items = segments.filter(s => routeOf(s[0]) === p[1]).map(([segment, start]) => ({segment, index: +segment.split('--').at(-1), start: start / 1000, end: start / 1000 + 60, video: true})); return reply(page(query.get('order') === 'desc' ? items.reverse() : items)); }
  if (p[0] === 'segments' && p[2] === 'sources' && p.length === 3) return reply({segment: p[1], index: +p[1].split('--').at(-1), files: [{kind: 'video', format: 'mp4', name: 'qcamera.mp4', size: 3140753}, {kind: 'qlog', format: 'zstd', name: 'qlog', size: 700000}]});
  if (p[0] === 'segments' && p.at(-1) === 'qlog') return fetchReal(new URL('media/drive.qlog', HERE), init);
  if (p.at(-1) === 'video') return fetchReal(new URL('media/drive.mp4', HERE), init);
  if (p[0] === 'thumbnail') return fetchReal(new URL('media/drive.jpg', HERE), init);
  return reply({}, 404);
}

// ---- one fetch for everything that would go to HA
const fetchReal = window.fetch.bind(window);
window.demoFetch = window.fetch = async (input, init = {}) => {
  const url = new URL(input instanceof Request ? input.url : input, location.href), path = url.pathname;
  if (!path.startsWith('/api/')) return fetchReal(input, init);
  if (path === '/api/carrot_ha/frontend-version') return reply({version: V});
  if (path.startsWith(LOGS)) return logs(decodeURIComponent(path.slice(LOGS.length)), url.searchParams, init);
  let m;
  if ((m = /\/v1\/replay\/[^/]+\/(.*)$/.exec(path))) return replay(m[1], url.searchParams);
  if ((m = /\/parking_recordings\/[^/]+\/clips\/[^/]+\/(thumbnail|media\/(wide|driver)|download\/(wide|driver))/.exec(path))) return fetchReal(new URL(`media/${m[2] || m[3] || 'wide'}.${m[1] === 'thumbnail' ? 'jpg' : 'mp4'}`, HERE), init);
  if (path.includes('/parking_memo/')) { const id = path.split('/').pop(); if (init.method === 'POST') { const key = Math.random().toString(16).slice(2, 10); photos.clear(); photos.set(key, init.body.get('file')); memo ||= {text: '', created_at: new Date().toISOString()}; return reply({memo: memoView()}); } return photos.has(id) ? reply(photos.get(id)) : reply({}, 404); }
  return journal.hass.fetchWithAuth(path, init);
};

const params = {data: null, queue: []};
async function callApi(method, path, body) {
  await wait(30); let m;
  if ((m = /parking_recordings\/[^/?]+(.*)$/.exec(path))) return recordings.call(method, m[1], body, sim.state === 'driving');
  if ((m = /\/replay\/[^/]+\/(policy|index)/.exec(path))) { if (m[1] === 'policy') { policy.enabled = body.enabled; return clone(policy); } return replay('index').json(); }
  if (path.includes('/replay_logs/')) return {expires_in: 3600};
  if (path.includes('/parking_memo/')) { if (method === 'DELETE') { photos.clear(); if (!path.includes('/photos/') || !memo?.text) memo = null; } else if (method === 'POST') { const text = String(body?.text || '').trim(); memo = text || photos.size ? {...(memo || {created_at: new Date().toISOString()}), text, updated_at: new Date().toISOString()} : null; } return {memo: memoView()}; }
  if (path.includes('/settings/')) { params.data ||= {...await (await fetchReal(new URL('src/params.json', HERE))).json(), device_id: DEVICE, updated_at: new Date().toISOString()}; return path.includes('known=' + encodeURIComponent(params.data.updated_at)) ? {ok: true, unchanged: true} : clone(params.data); }
  if (path.includes('/param_set/')) { const q = {id: params.queue.length + 1, param_name: body.name, param_value: String(body.value), status: 'pending'}; params.queue.push(q); setTimeout(() => { params.data.values[body.name] = body.value; params.data.updated_at = new Date().toISOString(); Object.assign(q, {status: 'applied', applied_at: params.data.updated_at}); }, 1500); return {ok: true, ids: [q.id]}; }
  if (path.includes('/param_status/')) return {ok: true, queue: clone(params.queue)};
  const value = await cars.callApi(method, path, body); if (value?.values) { value.values.parking_memo = memoView(); value.values.entity_ids = clone(IDS); }
  return speak(value);
}
const IDS = {comma_online: 'binary_sensor.demo_online', charging: 'binary_sensor.demo_charging', emergency_charging: 'binary_sensor.demo_emergency_charging', enabled: 'switch.demo_enabled'};

const commit = '4c1f0a9e27d35b86'.padEnd(40, '0'), ago = h => new Date(Date.now() - h * 36e5).toISOString();
async function callWS(m) {
  if (m.type === 'carrot_ha/journal/charge/compare' && m.payment_id) return cars.callWS(m);
  if (m.type === 'auth/sign_path') return {path: new URL('media/drive.mp4', HERE).pathname};
  if (m.type === 'carrot_ha/terminal/git_status') return {installed_commit: commit, latest_commit: commit, comparison: 'identical', behind: 0, ahead: 0, latest_message: 'feat: update', installed_measured_at: ago(1), checked_at: ago(.1),
    actions_sync: {state: 'healthy', latest_run: {id: 1, event: 'schedule', status: 'completed', conclusion: 'success', created_at: ago(2)}, scheduled_run: {event: 'schedule', status: 'completed', conclusion: 'success', created_at: ago(2)}, comparison: {upstream_pending: 0}, last_attempt_at: ago(2)}};
  if (m.type === 'carrot_ha/journal/map/config') return {key: 'demo', rest_configured: true};
  if (m.type.startsWith('carrot_ha/journal/') && !(m.entry_id === ENTRY && /favorite|location\/|charge_memo/.test(m.type))) return journal.hass.callWS(m.entry_id === ENTRY ? {...m, entry_id: 'ev'} : m);
  return speak(await cars.callWS(m));
}

// ---- terminal: a prompt that only answers a few commands
let send, line = '';
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))), out = s => send({type: 'terminal', message: {type: 'pty_output', b64: b64(s)}}), PROMPT = '\x1b[32mcomma@comma\x1b[0m:\x1b[34m/data/openpilot\x1b[0m$ ';
const run = c => out('\r\n' + (/git fetch|git status/.test(c) ? '## main...origin/main\r\n' : /git pull/.test(c) ? 'Already up to date.\r\n' : /git log/.test(c) ? '4c1f0a9 feat: update\r\n' : c === 'clear' ? '\x1b[2J\x1b[H' : c === 'uptime' ? ' 17:20:41 up 2:14,  load average: 0.42, 0.51, 0.48\r\n' : c === 'ls' ? 'README.md  cereal  common  launch_openpilot.sh  opendbc  openpilot  panda  system\r\n' : c ? t('데모에서는 실제 콤마에 연결하지 않습니다.', 'The demo is not connected to a comma.') + '\r\n' : '') + PROMPT);
const connection = {
  subscribeMessage: async (fn, m) => { if (!m?.type?.includes('terminal')) return () => {}; send = fn; fn({type: 'status', ready: true, connected: true}); return () => {}; }, subscribeEvents: async () => () => {}, addEventListener() {}, removeEventListener() {},
  sendMessagePromise: async m => { if (m.type.endsWith('acquire')) setTimeout(() => { line = ''; send({type: 'started'}); out(PROMPT); }, 150);
    if (m.type.endsWith('/input') && m.message?.type === 'raw') for (const c of m.message.data) { if (c === '\r') { run(line.trim()); line = ''; } else if (c === '\x7f') { if (line) { line = line.slice(0, -1); out('\b \b'); } } else if (c === '\x03') { line = ''; out('^C\r\n' + PROMPT); } else if (c >= ' ') { line += c; out(c); } } return {}; }};

const makeHass = () => ({...cars, callApi, callWS, connection, fetchWithAuth: (u, o) => window.fetch(u, o), hassUrl: p => p, language: sim.lang, locale: {language: sim.lang}, themes: {darkMode: dark()}, user: {is_admin: true, name: 'Demo'}, config: {time_zone: 'Asia/Seoul', currency: 'KRW', unit_system: {length: 'km'}},
  states: {...journal.hass.states, [IDS.comma_online]: {state: sim.state === 'offline' ? 'off' : 'on'}, [IDS.charging]: {state: /^(ac|dc)$/.test(sim.state) ? 'on' : 'off'}, [IDS.emergency_charging]: {state: 'off'}, [IDS.enabled]: {state: 'on'}}});

// ---- what Home Assistant itself provides
const icons = await (await fetchReal(new URL('src/mdi.json', HERE))).json();
customElements.define('ha-card', class extends HTMLElement {});
customElements.define('ha-icon', class extends HTMLElement { static observedAttributes = ['icon']; connectedCallback() { this.paint(); } attributeChangedCallback() { this.paint(); }
  paint() { const d = icons[(this.getAttribute('icon') || '').replace('mdi:', '')]; this.style.display = 'inline-flex'; if (!this.style.width) this.style.width = this.style.height = 'var(--mdc-icon-size,24px)'; (this.shadowRoot || this.attachShadow({mode: 'open'})).innerHTML = d ? `<svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>` : ''; }});

// The vehicle journal draws its map with Kakao and a key of the owner. Here OpenStreetMap stands in, and a search finds the made-up places.
async function maps() {
  if (!window.L) await new Promise((done, fail) => { const s = document.createElement('script'); s.src = new URL('carrot-assets/leaflet.js', FE); s.onload = done; s.onerror = fail; document.head.append(s); });
  const L = window.L, at = p => [p.a, p.b]; class LatLng { constructor(a, b) { this.a = +a; this.b = +b; } getLat() { return this.a; } getLng() { return this.b; } }
  class Map { constructor(el, o) { el.style.position = 'relative'; const h = document.createElement('div'); h.style.cssText = 'position:absolute;inset:0;z-index:0;isolation:isolate'; if (!el.getRootNode().querySelector('[data-lf]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.lf = ''; l.href = new URL('carrot-assets/leaflet.css', FE); (el.getRootNode().head || el.getRootNode()).append(l); } el.append(h);
      this.m = L.map(h, {zoomControl: false, dragging: o.draggable !== false, scrollWheelZoom: o.scrollwheel !== false}).setView(at(o.center), 15); this.m.attributionControl.setPrefix(''); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution: '&copy; OpenStreetMap contributors'}).addTo(this.m); setTimeout(() => this.m.invalidateSize(), 500); }
    setCenter(p) { this.m.setView(at(p)); } panTo(p) { this.m.panTo(at(p)); } getCenter() { const c = this.m.getCenter(); return new LatLng(c.lat, c.lng); } getBounds() { const b = this.m.getBounds(), f = p => new LatLng(p.lat, p.lng); return {getSouthWest: () => f(b.getSouthWest()), getNorthEast: () => f(b.getNorthEast())}; } relayout() { this.m.invalidateSize(); } setLevel() {} getLevel() { return 4; } setBounds(b) { if (b.p?.length) this.m.fitBounds(b.p); } }
  class Marker { constructor(o) { this.k = L.circleMarker(at(o.position), {radius: 10, color: '#fff', weight: 3, fillColor: '#3d84ff', fillOpacity: 1}); if (o.map) this.setMap(o.map); } setPosition(p) { this.k.setLatLng(at(p)); } setMap(m) { m ? this.k.addTo(m.m) : this.k.remove(); } }
  const give = (list, done) => setTimeout(() => done(list, list.length ? 'OK' : 'ZERO', {hasNextPage: false}), 250);
  const places = async q => { const seen = new globalThis.Map(); for (const db of Object.values(journal.db)) for (const r of db.records) if (r.location?.latitude) seen.set(r.location.name, r.location); return [...seen.values()].filter(p => !q || (p.name + p.address).includes(q.split(' ')[0])).map(p => ({id: p.station_id || p.name, place_name: p.name, road_address_name: p.address, address_name: p.address, category_name: '', x: String(p.longitude), y: String(p.latitude)})); };
  return {Map, Marker, LatLng, LatLngBounds: class { p = []; extend(p) { this.p.push(at(p)); } }, event: {addListener(m, type, fn) { m.m.on(type === 'bounds_changed' ? 'moveend' : type, e => fn(e.latlng ? {latLng: new LatLng(e.latlng.lat, e.latlng.lng)} : undefined)); }, removeListener() {}},
    services: {Status: {OK: 'OK', ZERO_RESULT: 'ZERO'}, SortBy: {DISTANCE: 1, ACCURACY: 2}, Places: class { async keywordSearch(q, done) { give(await places(q), done); } }, Geocoder: class { addressSearch(q, done) { give([], done); } coord2Address(x, y, done) { give([{address: {address_name: '서울 중구 태평로1가 31'}, road_address: {address_name: '서울 중구 세종대로 110'}}], done); } }}};
}
window.__journalKakaoKey = 'demo'; window.__journalKakao = maps();

// ---- the page
const PAGES = [['car', '내 차', 'Vehicle', 'carrot-dashboard-card'], ['journal', '차계부', 'Journal (Korean)', 'carrot-journal-panel'], ['params', '파라미터', 'Parameters', 'carrot-params-card'], ['logs', '주행 로그', 'Drive logs', 'carrot-logs-card'], ['terminal', '원격 터미널', 'Terminal', 'carrot-terminal-card'], ['debug', '디버그', 'Debug', 'carrot-dashboard-debug-card']];
const $ = s => document.querySelector(s), link = change => { const q = new URLSearchParams({...sim, ...change}); if (query.has('bare')) q.set('bare', ''); return '?' + q; };
document.documentElement.classList.toggle('light', !dark()); document.documentElement.classList.toggle('bare', query.has('bare')); document.documentElement.lang = sim.lang;
$('#note').textContent = t('체험용 화면 · 모든 데이터는 가짜입니다', 'Demo · all data is made up');
$('#nav').innerHTML = PAGES.map(([id, ko, en]) => `<a href="${link({page: id})}"${id === sim.page ? ' aria-current="page"' : ''}>${t(ko, en)}</a>`).join('');
const fill = (id, options) => { const e = $('#' + id); if (options) e.innerHTML = options.map(([v, ko, en]) => `<option value="${v}">${t(ko, en)}</option>`).join(''); e.value = sim[id]; e.onchange = () => { location.search = link({[id]: e.value}); }; };
fill('state', [['parked', '주차 중', 'Parked'], ['ac', '완속 충전 중', 'AC charging'], ['dc', '급속 충전 중', 'DC charging'], ['driving', '주행 중', 'Driving'], ['offline', '연결 끊김', 'Offline']]); fill('theme', [['dark', '어둡게', 'Dark'], ['light', '밝게', 'Light']]); fill('lang');
$('#state').hidden = !['car', 'debug'].includes(sim.page);
for (const key of Object.keys(localStorage)) if (/^carrot-(theme|cache)/.test(key)) localStorage.removeItem(key);

const tag = PAGES.find(p => p[0] === sim.page)[3];
if (sim.page === 'journal') { $('#stage').className = 'full'; await import(new URL('carrot-journal-panel.js?v=' + V, FE)); } else if (sim.page === 'terminal') await import(new URL('carrot-terminal-card.js', FE)); else await import(new URL('carrot-dashboard.js', FE));
if (sim.page === 'car') {
  // The live 360° view has a stand-in feed of its own. It gets the videos of the made-up garage.
  const {CarrotCamera360Modal, MockFeedGenerator} = await import(new URL('carrot-camera-360.js?v=' + V, FE)), open = CarrotCamera360Modal.prototype.open;
  const film = name => { const v = document.createElement('video'); Object.assign(v, {src: new URL(`media/${name}.mp4`, HERE).href, muted: true, loop: true, playsInline: true}); return v; }; let front, rear;
  CarrotCamera360Modal.prototype.open = function (o) { front ||= film('wide'); rear ||= film('driver'); for (const v of [front, rear]) v.play().catch(() => {}); return open.call(this, {...o, mode: 'mock'}); };
  MockFeedGenerator.prototype.renderFrame = () => ({frontSource: front, rearSource: rear, deltaMs: 0});
}
const card = window.demoCard = document.createElement(tag);
card.setConfig?.({type: 'custom:' + tag, device_id: DEVICE, vehicle_name: 'ID.4 PRO', fill_height: true, ...(sim.page === 'car' ? {language: sim.lang} : {})}); card.hass = makeHass(); $('#stage').append(card);
window.demo = {sim, journal, store, set(change) { Object.assign(sim, change); card.hass = makeHass(); }};
window.demoReady = true;
