import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../custom_components/carrot_ha/frontend/',import.meta.url);
const read=name=>fs.readFileSync(new URL(name,root),'utf8');

test('the previous journal screen opens only with ?design=classic',()=>{
  const panel=read('carrot-journal-panel.js');
  assert.match(panel,/get\('design'\)==='classic'\?'\.\/carrot-journal-panel-runtime-classic\.js':'\.\/carrot-journal-panel-runtime\.js'/);
});

test('classic and new journal screens do not share screen modules or element names',()=>{
  const runtime=read('carrot-journal-panel-runtime-classic.js'),card=read('carrot-vehicle-journal-classic.js');
  assert.match(runtime,/\.\/carrot-vehicle-journal-classic\.js/);assert.match(runtime,/'carrot-journal-classic-screen-'/);
  assert.match(card,/\.\/carrot-journal-design-classic\.js/);assert.match(card,/\.\/carrot-charge-tariffs-classic\.js/);
  assert.match(card,/define\('carrot-vehicle-journal-classic'/);assert.doesNotMatch(card,/carrot-journal-skin/);
  for(const name of ['carrot-journal-design-classic.js','carrot-charge-tariffs-classic.js'])assert.ok(read(name).length>1000);
});

test('the new journal loads its skin with the same version and keeps prices working before a restart',()=>{
  const card=read('carrot-vehicle-journal.js');
  assert.match(card,/await import\(journalModuleURL\('\.\/carrot-journal-skin\.js'\)\)/);
  assert.match(card,/charge_rate_krw\s*\?\?\s*[\w.]*charge_effective_krw/);
});
