import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const files = ['carrot-dashboard-ko.js', 'carrot-dashboard-ko-classic.js', 'carrot-dashboard-en.js']
  .map(name => [name, readFileSync(path.resolve('custom_components/carrot_ha/frontend', name), 'utf8')]);
const journal = readFileSync(path.resolve('custom_components/carrot_ha/frontend/carrot-vehicle-journal.js'), 'utf8');

for (const [name, code] of files) {
  test(`${name}: integer SOC display rounds consistently with Math.round`, () => {
    const line = code.split('\n').find(l => l.startsWith('const socDisplay = '));
    assert.ok(line, 'socDisplay helper exists');
    const socDisplay = new Function(`${line}; return socDisplay;`)();
    for (const [raw, shown] of [[58.4, 58], [58.5, 59], [58, 58], [99.4, 99], [99.5, 100], [99.6, 100], [100, 100], [0.4, 0], [0.5, 1], [79.99999999, 80], [120, 100], [-1, 0], [null, null], [NaN, null]])
      assert.equal(socDisplay(raw), shown, String(raw));
    assert.ok(!code.includes('n(v.soc_percent,0)') && !code.includes('n(soc, 0)'));
    // The hero SOC goes through socDisplay too (the flow design prints it without the n() wrapper).
    assert.ok(code.includes('n(socDisplay(v.soc_percent),0)') && (code.includes('n(socDisplay(soc), 0)') || code.includes("<b>${soc==null?'—':socDisplay(soc)}</b>")));
    assert.ok(code.includes('socDisplay(soc) < 80') && code.includes('socDisplay(soc)<80'));
    // Charged %p stays consistent with the rounded endpoints shown beside it.
    assert.ok(code.includes('const chargedSoc=(startSoc!=null&&endSoc!=null)?Math.max(0,endSoc-startSoc)'));
  });
}

test('vehicle journal current SOC stat rounds consistently', () => {
  assert.ok(journal.includes("numeric(Number.isFinite(latest.soc_percent)?Math.round(Math.max(0,Math.min(100,latest.soc_percent))):null,0)"));
});
