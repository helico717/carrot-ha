import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

globalThis.HTMLElement ||= class {};
globalThis.customElements ||= {get: () => true, define() {}};
globalThis.window ||= globalThis;
window.customCards ||= [];
const FRONTEND = new URL('../custom_components/carrot_ha/frontend/', import.meta.url);
const source = readFileSync(new URL('carrot-web-settings-card.js', FRONTEND), 'utf8')
  .replace(/import CarrotParamsCard from [^\n]+/, 'const CarrotParamsCard = class {};')
  .replace(/const \{enablePull\} = await import\([^\n]+/, 'const enablePull = () => Object.assign(() => {}, {frame() {}});');
const {default: Card, toCarrotWebSnapshot, versionOf} = await import('data:text/javascript,' + encodeURIComponent(source));

const item = (name, extra = {}) => ({name, title: name + ' 제목', descr: '설명', default: 0, min: 0, max: 10, ...extra});
const data = {catalog: {
  categories: [{id: 'DRIVE', ko: '주행', en: 'Drive', groups: [{id: 'START', ko: '시작', en: 'Start'}]}],
  items_by_group: {START: [item('A', {__section: {ko: '하나'}}), item('B', {__section: {ko: '하나'}}), item('C')], Other: [item('Hidden')]},
}, values: {A: 3, B: 'text', C: 0, Hidden: 1, Unknown: 5}};

test('the stored catalog becomes the page format', () => {
  const s = toCarrotWebSnapshot(data);
  const group = s.categories[0].groups[0];
  assert.deepEqual(group.sections.map(x => [x.labels?.ko ?? null, x.items]), [['하나', ['A', 'B']], [null, ['C']]]);
  assert.equal(group.count, 3);
  assert.deepEqual(Object.keys(s.items), ['A', 'B', 'C', 'Hidden']);
  for (const x of Object.values(s.items)) for (const text of [x.title, x.description]) for (const l of ['ko', 'en', 'zh']) assert.equal(typeof text[l], 'string');
  assert.equal('Unknown' in s.values, false);
  // A value whose type differs from the default cannot be edited, so it gets no version.
  assert.deepEqual(Object.keys(s.versions), ['A', 'C', 'Hidden']);
});

test('saving reports what the car confirmed, refused or did not answer', async () => {
  const card = new Card(), sent = [];
  let outcome = async (name, value) => String(value);
  Object.assign(card, {_snapshotData: data, _renderHeaderStatus() {}, _setParam: (...a) => { sent.push(a); return outcome(...a); }});
  const save = (value, expected = versionOf(3)) => card._pageSave({name: 'A', value, expected_version: expected});
  assert.deepEqual(await save(4), {name: 'A', value: 4, version: versionOf(4), history_failed: false}, 'the next change of the same value is no conflict');
  assert.equal((await save(4, versionOf(9))).status, 409);
  assert.equal(sent.length, 1, 'a stale value is never sent to the car');
  outcome = async () => { throw new Error('범위 밖'); };
  assert.deepEqual(await save(5), {status: 400, title: '범위 밖'});
  outcome = async () => { throw Object.assign(new Error('응답 없음'), {uncertain: true}); };
  assert.equal((await save(5)).status, 504);
});

test('the page keeps its HUD choice in the browser, with the HUD on at first', async () => {
  const saved = new Map(), sent = [];
  const page = {location: new URL('https://ha.test/x?page=logs'), localStorage: {getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v)},
    fetch: async url => { sent.push(String(url)); return new Response('{}'); }};
  const run = new Function('window', 'location', 'localStorage', 'history', 'document', 'sessionStorage', readFileSync(new URL('carrot_web_modern/ha-bridge.js', FRONTEND), 'utf8'));
  page.frameElement = {carrotHost: {theme: 'dark', locale: 'ko'}}; page.parent = {}; page.addEventListener = () => {};
  run(page, page.location, page.localStorage, {replaceState() {}, state: null}, {documentElement: {dataset: {}, style: {}}, createElement: () => ({}), head: {append() {}}, addEventListener() {}}, page.localStorage);
  const ask = async init => (await page.fetch('https://ha.test/api/v1/web-settings', init)).json();
  assert.equal((await ask({method: 'GET'})).replay_hud_visible, true);
  assert.equal((await ask({method: 'patch', body: '{"replay_hud_visible":false}'})).replay_hud_visible, false);
  assert.equal((await ask({method: 'GET'})).replay_hud_visible, false);
  assert.deepEqual(sent, []);
});

test('the copied page files point at HA and workers send the session', () => {
  const dir = new URL('carrot_web_modern/assets/', FRONTEND), files = readdirSync(dir).filter(f => /\.(js|css)$/.test(f));
  assert.ok(files.length >= 6);
  for (const f of files) {
    const text = readFileSync(new URL(f, dir), 'utf8');
    assert.doesNotMatch(text, /(?<!carrot_web_modern)\/assets\/|\/api\/v1\/logs\//, f);
    if (f.includes('.worker-')) { assert.match(text, /credentials:`same-origin`/); assert.doesNotMatch(text, /credentials:`omit`/); }
    for (const [, ref] of text.matchAll(/carrot_web_modern\/assets\/([\w.-]+\.(?:js|css|woff2|svg|wasm|ttf))/g))
      if (!/^(photo|terminal|workspace|jsQR|qrcode)/.test(ref)) assert.ok(readdirSync(dir).includes(ref), `${f} needs ${ref}`);
  }
});
