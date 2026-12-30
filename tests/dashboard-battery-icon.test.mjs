// Checks the previous designs (carrot-dashboard-ko-classic.js, carrot-dashboard-en-classic.js), still selectable; the flow design is covered by dashboard-ko-flow.test.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const koCode = readFileSync(path.resolve('custom_components/carrot_ha/frontend/carrot-dashboard-ko-classic.js'), 'utf8');
const enCode = readFileSync(path.resolve('custom_components/carrot_ha/frontend/carrot-dashboard-en-classic.js'), 'utf8');
const previewHtml = readFileSync(path.resolve('preview.html'), 'utf8');

test('batteryIconName logic and dynamic battery-head-icon in Korean dashboard', () => {
  // 1. Verify dynamic ha-icon in overview energy-head
  assert.ok(
    koCode.includes('<ha-icon class="battery-head-icon" icon="mdi:${batteryIconName(soc)}"></ha-icon>'),
    'Korean dashboard must render dynamic ha-icon for battery-head-icon'
  );

  // 2. Verify static empty svg is removed
  assert.ok(
    !koCode.includes('<svg viewBox="0 0 24 24" class="battery-head-icon">'),
    'Korean dashboard must NOT have hardcoded empty battery SVG'
  );

  // 3. Verify CSS rules set --mdc-icon-size and color
  assert.ok(
    koCode.includes('.battery-head-icon{--mdc-icon-size:26px !important;') &&
    koCode.includes('color:#ffffff !important;'),
    'Korean dashboard must style battery-head-icon with --mdc-icon-size:26px and white color'
  );
  assert.ok(
    koCode.includes('.battery-head-icon{--mdc-icon-size:22px !important;'),
    'Korean dashboard must style battery-head-icon with --mdc-icon-size:22px on mobile container'
  );
  assert.ok(
    koCode.includes('.battery-label ha-icon{--mdc-icon-size:26px;'),
    'Korean dashboard must set .battery-label ha-icon to 26px'
  );
});

test('batteryIconName logic and dynamic battery-head-icon in English dashboard', () => {
  // 1. Verify dynamic ha-icon in overview energy-head
  assert.ok(
    enCode.includes('<ha-icon class="battery-head-icon" icon="mdi:${batteryIconName(soc)}"></ha-icon>'),
    'English dashboard must render dynamic ha-icon for battery-head-icon'
  );

  // 2. Verify static empty svg is removed
  assert.ok(
    !enCode.includes('<svg viewBox="0 0 24 24" class="battery-head-icon">'),
    'English dashboard must NOT have hardcoded empty battery SVG'
  );

  // 3. Verify CSS rules set --mdc-icon-size and color
  assert.ok(
    enCode.includes('.battery-head-icon{--mdc-icon-size:26px !important;') &&
    enCode.includes('color:#ffffff !important;'),
    'English dashboard must style battery-head-icon with --mdc-icon-size:26px and white color'
  );
  assert.ok(
    enCode.includes('.battery-head-icon{--mdc-icon-size:22px !important;'),
    'English dashboard must style battery-head-icon with --mdc-icon-size:22px on mobile container'
  );
});
