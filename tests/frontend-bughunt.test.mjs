// Regressions found while going through every screen before the release after v0.9.2.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
const DIR = 'custom_components/carrot_ha/frontend/', read = name => readFileSync(DIR + name, 'utf8').replaceAll('\r\n', '\n');
const method = (source, name) => { const at = source.search(new RegExp(`^  (?:async )?${name}\\(`, 'm')); assert.ok(at >= 0, name); return source.slice(at, source.indexOf('\n  }\n', at) + 4); };
const build = (name, ...methods) => new Function(`return class {${methods.map(m => method(read(name), m)).join('\n')}}`)();

test('parking recordings: a load error leaves the screen when the same data comes back', async () => {
  const Nvr = build('carrot-parking-nvr.js', 'refresh', '_apiPost', '_showBusy'), nvr = new Nvr();
  let fail = false, drawn = 0;
  Object.assign(nvr, {entryId: 'a', lang: 'ko', host: {childElementCount: 1, querySelector: () => null}, _stateSig: JSON.stringify, render: () => { drawn++; },
    card: {_hass: {callApi: async method => { if (fail || method === 'POST') throw Error('x'); return {clips: []}; }}}});
  await nvr.refresh(true); assert.equal(drawn, 1);
  await nvr.refresh(true); assert.equal(drawn, 1, 'the same data is not drawn again');
  fail = true; await nvr.refresh(true); await nvr.refresh(true); assert.equal(drawn, 2, 'the same error is drawn once');
  fail = false; await nvr.refresh(true); assert.deepEqual([nvr.error, drawn], ['', 3]);
  await nvr._apiPost('/move', {}); await nvr.refresh(true); assert.equal(nvr.error, 'x', 'the message of a failed action stays readable');
});

test('parking recordings: the 360 view gives its WebGL place back', () => {
  const Nvr = build('carrot-parking-nvr.js', '_drop360'), nvr = new Nvr(), done = [];
  nvr._renderer360 = {destroy: () => done.push('destroy'), gl: {getExtension: () => ({loseContext: () => done.push('lose')})}};
  nvr._drop360(); nvr._drop360();
  assert.deepEqual([done, nvr._renderer360], [['destroy', 'lose'], null]);
});

test('terminal: keys left from a dropped session are not sent in the next one', async () => {
  const Card = build('carrot-terminal-card.js', '_connect'), card = new Card(), seen = [];
  Object.assign(card, {_queue: 'rm -r x\r', _config: {device_id: 'd'}, _hass: {connection: {sendMessagePromise: async () => seen.push(card._queue)}}, _ensureTerminal: async () => ({focus() {}}), _setMessage() {}, _renderState() {}, _fit() {}, _schedulePromptFallback() {}});
  await card._connect(); assert.deepEqual([seen, card._queue, card._active], [[''], '', true]);
});

test('scroll listeners leave with the card', () => {
  for (const name of readdirSync(DIR).filter(n => n.endsWith('.js'))) { const s = read(name); if (s.includes("addEventListener('scroll',this._boundScrollSync")) assert.ok(s.includes("removeEventListener('scroll',this._boundScrollSync"), name); }
});

test('no pictographs in the screens', () => {
  for (const name of readdirSync(DIR).filter(n => /^carrot-.*\.js$/.test(n) && !/-classic|tessera|paddle/.test(n))) assert.doesNotMatch(read(name), /[\u{231A}\u{231B}\u{23E9}-\u{23F3}\u{1F300}-\u{1FAFF}\u{26A0}\u{2705}\u{274C}\u{2728}\u{2B50}\u{2605}]/u, name);
});

test('the vehicle journal list opens its chosen entry again without an error', () => {
  const row = read('carrot-journal-skin.js').split('\n').find(l => l.includes('b.onclick=()=>{p.hidePopover();if(sel.value'));
  assert.ok(row && !/\badd\b/.test(row));
});

test('a pressed save button spins until the server has answered, also after a failure', async () => {
  const button = {attrs: {}, disabled: false, matches: () => true, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }};
  const state = () => [button.disabled, button.attrs['aria-busy'] ?? null];
  const Journal = build('carrot-vehicle-journal.js', 'waiting'), journal = new Journal();
  await journal.waiting(button, async () => assert.deepEqual(state(), [true, 'true'])); assert.deepEqual(state(), [false, null]);
  await assert.rejects(journal.waiting(button, async () => { throw Error('x'); })); assert.deepEqual(state(), [false, null]);
  const Nvr = build('carrot-parking-nvr.js', '_apiPost', '_showBusy'), nvr = new Nvr(), seen = [];
  Object.assign(nvr, {entryId: 'a', render() {}, _pressed: button, card: {_hass: {callApi: async () => { seen.push(state()); throw Error('x'); }}}});
  await nvr._apiPost('/settings', {}); assert.deepEqual([seen, state()], [[[true, 'true']], [false, null]]);
});

test('a changed journal record keeps the waiting mark until the list is read again, and a failure clears it', async () => {
  const line = name => read('carrot-vehicle-journal.js').split('\n').find(l => new RegExp(`^  (async )?${name}\\(`).test(l)), Journal = new Function(`return class {${line('changeStatus')}\n${line('applySaved')}}`)(), journal = new Journal(), marks = new Set(), seen = [], message = {};
  Object.assign(journal, {setAttribute: k => marks.add(k), removeAttribute: k => marks.delete(k), $: () => message, load: async () => { seen.push(marks.has('data-applying')); }, call: async () => { seen.push(marks.has('data-applying')); }});
  await journal.changeStatus({id: 'r', version: 1, status: 'active'}, 'delete'); assert.deepEqual(seen, [true, true]);
  journal.call = async () => { throw Error('x'); };
  await journal.changeStatus({id: 'r', version: 1, status: 'active'}, 'delete'); assert.deepEqual([marks.size, message.textContent], [0, 'x']);
});
