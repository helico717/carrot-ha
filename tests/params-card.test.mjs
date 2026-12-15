import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync('custom_components/carrot_ha/frontend/carrot-parameter-tuning-card.js', 'utf8');
const context = vm.createContext({
  HTMLElement: class {},
  customElements: {get: () => true},
  console,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  URLSearchParams
});
vm.runInContext(source.replace('export default CarrotParamsCard;', 'globalThis.Card = CarrotParamsCard;'), context);
const card = Object.create(context.Card.prototype);
Object.assign(card, {
  _catalog: {items_by_group: {조향: [{name: 'PathOffset', title: '차선 보정'}]}, categories: [
    {id: 'DRIVING', ko: '주행', groups: [{sections: [{items: ['PathOffset']}]}]}
  ]}, _activeCategory: 'DRIVING', _searchQuery: '', _values: {}, _expandedParams: new Set(), _pending: new Set()
});
assert.equal(card._filterItems(card._getAllItems()).length, 1);
card._activeCategory = 'OTHER';
assert.equal(card._filterItems(card._getAllItems()).length, 0);
card._catalog.categories = [];
assert.equal(card._getCategories()[1].id, '조향');
card._catalog = {items_by_group: {}, params: [{name: 'Fallback'}]};
assert.equal(card._getAllItems()[0].name, 'Fallback');
// Exercise the real input handler and list renderer with a stable input node.
const input = {value: '', focus() {}};
const clear = {};
const list = {innerHTML: ''};
card.shadowRoot = {
  getElementById: id => ({searchInput: input, searchClear: clear}[id] || null),
  querySelector: () => list,
  querySelectorAll: () => []
};
card._catalog = {params: [{name: 'PathOffset', title: '차선 보정', descr: ''}]};
card._activeCategory = 'ALL';
card._render = () => {throw new Error('Search must not replace the input DOM');};
card._bindEvents();
for (const text of ['ㅊ', '차', '차선', '차선 보정']) {
  input.value = text;
  input.oninput({target: input, isComposing: true});
  assert.equal(input.value, text);
  assert.equal(card._searchQuery, text);
}
assert.match(list.innerHTML, /PathOffset/);
input.value = '없는 검색어';
input.oninput({target: input});
assert.match(list.innerHTML, /검색 결과가 없습니다/);
clear.onclick();
assert.equal(input.value, '');
assert.match(list.innerHTML, /PathOffset/);
console.log('Parameter card: category, fallback, Korean input and clear checks passed');

// Real iframe behavior is exercised by params-port-browser.cjs.
// Unknown frame/source must never reach the mutation handler.
context.window = {location: {origin: 'http://ha.test'}};
const ownWindow = {};
const guarded = Object.create(context.Card.prototype);
guarded.shadowRoot = {getElementById: () => ({contentWindow: ownWindow})};
let mutations = 0;
guarded._setParam = () => { mutations++; return Promise.resolve(1); };
for (const event of [
  {origin: 'https://other.test', source: ownWindow},
  {origin: 'http://ha.test', source: {}},
]) guarded._handleWindowMessage({...event, data: {type: 'carrot:param_set', requestId: '1', name: 'Test', value: 1}});
assert.equal(mutations, 0);
console.log('Parameter card: rejects foreign origin and sibling iframe');

// HA callApi rejects with plain objects; the card must never show "[object Object]".
{
  const notFound = {error: 'Response error: 404', status_code: 404, body: '{"error":"settings_not_found"}'};
  const badGateway = {error: 'Response error: 502', status_code: 502, body: '{"ok":false,"error":"Cannot connect to host"}'};
  assert.equal(context.apiErrorInfo(notFound).code, 'settings_not_found');
  assert.equal(context.apiErrorMessage(badGateway), 'Cannot connect to host (HTTP 502)');
  assert.doesNotMatch(context.apiErrorMessage({}), /object Object/);
  assert.doesNotMatch(context.apiErrorMessage({status_code: 500}), /object Object/);

  context.document = {hidden: false};
  const makeCard = (responses) => {
    const c = Object.create(context.Card.prototype);
    Object.assign(c, {_config: {}, _pending: new Map(), _renderHeaderStatus() {}, _render() {}, getClientRects: () => [1]});
    c._hass = {callApi: async (_m, path) => {
      if (path === 'carrot_ha/v1/devices') return {devices: [
        {entry_id: 'bench', device_id: 'bench-arteon'}, {entry_id: 'id4', device_id: 'test-id4'}]};
      const key = path.split('/')[3].split('?')[0];
      const r = responses[key];
      if (r instanceof Promise || (r && r.reject)) throw r.reject;
      return r;
    }};
    return c;
  };
  const ok = {ok: true, catalog: {}, values: {A: 1}, updated_at: 't1', device_id: 'test-id4'};
  // Unconfigured card skips a device without a snapshot.
  const c1 = makeCard({bench: {reject: notFound}, id4: ok});
  await c1._loadData();
  assert.equal(c1._deviceId, 'test-id4');
  assert.equal(c1._error, null);
  assert.equal(c1._values.A, 1);
  // A device still waiting for its first snapshot is not an error.
  const c2 = makeCard({bench: {reject: notFound}, id4: {reject: notFound}});
  await c2._loadData();
  assert.equal(c2._waitingForSync, true);
  assert.equal(c2._error, null);
  // Other failures show the real reason.
  const c3 = makeCard({bench: {reject: badGateway}, id4: {reject: badGateway}});
  await c3._loadData();
  assert.match(c3._error, /Cannot connect to host \(HTTP 502\)/);
  assert.doesNotMatch(c3._error, /object Object/);
  console.log('Parameter card: plain-object API errors and device fallback');
}
