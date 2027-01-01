// Regressions found while going through every screen before the release after v0.9.2.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
const DIR = 'custom_components/carrot_ha/frontend/', read = name => readFileSync(DIR + name, 'utf8').replaceAll('\r\n', '\n');
const method = (source, name) => { const at = source.search(new RegExp(`^  (?:async )?${name}\\(`, 'm')); assert.ok(at >= 0, name); return source.slice(at, source.indexOf('\n  }\n', at) + 4); };
const build = (name, ...methods) => new Function(`return class {${methods.map(m => method(read(name), m)).join('\n')}}`)();

test('parking recordings: a load error leaves the screen when the same data comes back', async () => {
  const Nvr = build('carrot-parking-nvr.js', 'refresh', '_apiPost'), nvr = new Nvr();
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
