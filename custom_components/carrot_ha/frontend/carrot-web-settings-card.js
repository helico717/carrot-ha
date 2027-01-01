// The Modern Carrot Web settings screen inside an HA card. Reading, queueing and the car's
// confirmation stay in CarrotParamsCard; this file only translates to the page's own format.
import CarrotParamsCard from './carrot-parameter-tuning-card.js';

const moduleVersion = new URL(import.meta.url).searchParams.get('v');
const versioned = address => address + (moduleVersion ? (address.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(moduleVersion) : '');
const {enablePull} = await import(versioned('./carrot-pull-refresh.js'));

const three = (ko, en, zh) => ({ko: ko || en || '', en: en || ko || '', zh: zh || en || ko || ''});
// Without the type: the car's confirmation can come back as text for a number.
export const versionOf = value => 'ha:' + value;

/** HA keeps a flattened copy of the car's catalog: rebuild the shape the page was written for. */
export function toCarrotWebSnapshot(data) {
  const catalog = data?.catalog || {}, items = {}, placed = new Set();
  for (const group of Object.values(catalog.items_by_group || {})) for (const item of group) {
    if (items[item.name]) continue;
    items[item.name] = {
      title: three(item.title, item.etitle, item.ctitle), description: three(item.descr, item.edescr, item.cdescr),
      default: item.default ?? 0, min: item.min ?? null, max: item.max ?? null, nonzero_min: item.nonzero_min ?? null,
      unit: item.unit ?? null, display_unit: item.display_unit ?? null, control: item.control ?? null, options: item.options ?? null,
      detail_parent: item.detail_parent ?? null, detail_section: item.detail_section ?? null, zero_label: item.zero_label ?? null,
      search_only: !!item.search_only, unit_sentinels: item.unit_sentinels || [], risk: item.risk ?? null, related: item.related || [],
    };
  }
  const categories = (catalog.categories || []).map(category => ({
    id: category.id, labels: three(category.ko, category.en, category.zh),
    groups: (category.groups || []).map(group => {
      const sections = [];
      for (const item of catalog.items_by_group?.[group.id] || []) {
        const key = JSON.stringify(item.__section || null);
        if (sections.at(-1)?.key !== key) {
          const s = item.__section;
          sections.push({key, id: group.id + '-' + sections.length, labels: s ? three(s.ko, s.en, s.zh) : null, items: []});
        }
        sections.at(-1).items.push(item.name);
        placed.add(item.name);
      }
      return {id: group.id, labels: three(group.ko, group.en, group.zh), count: group.count ?? sections.reduce((n, s) => n + s.items.length, 0),
        sections: sections.map(({key, ...section}) => section)};
    }),
  }));
  const values = {}, versions = {};
  for (const [name, value] of Object.entries(data?.values || {})) {
    if (!items[name] || (typeof value !== 'string' && !Number.isSafeInteger(value))) continue;
    values[name] = value;
    if (typeof value === typeof items[name].default) versions[name] = versionOf(value);
  }
  const device = catalog.device || {};
  return {is_metric: device.is_metric ?? true, vehicle_brand: device.vehicle_brand ?? '', ray_pedal_control: !!device.ray_pedal_control,
    max_gap_levels: device.max_gap_levels ?? 4, categories, items, values, versions, can_customize: false};
}

export default class CarrotWebSettingsCard extends CarrotParamsCard {
  connectedCallback() {
    super.connectedCallback(); this._waiters ||= [];
    this._pullOff?.(); this._pullOff = enablePull(this);
    const frame = this.shadowRoot.getElementById('carrotSettingsFrame'); if (frame) this._pullOff.frame(frame);
  }
  disconnectedCallback() { super.disconnectedCallback(); this._pullOff?.(); this._pullOff = null; }
  // A change that waits for the car keeps its result on this screen.
  pullBlocked() { return this._pending.size > 0 || this._sending.size > 0; }

  _sendSnapshotToIframe() { for (const wake of (this._waiters || []).splice(0)) wake(); }

  async _pageSnapshot() {
    // The page asks before the first HA answer has arrived.
    if (!this._snapshotData) await new Promise((resolve, reject) => {
      this._waiters ||= []; this._waiters.push(resolve);
      setTimeout(() => reject(new Error(this._error || '차량 설정을 아직 받지 못했습니다.')), 20000);
    });
    return toCarrotWebSnapshot(this._snapshotData);
  }

  async _pageSave({name, value, expected_version: expected}) {
    const current = this._snapshotData?.values?.[name];
    if (current === undefined || versionOf(current) !== expected) return {status: 409, title: 'conflict'};
    try {
      const actual = await this._setParam(name, value);
      return {name, value: typeof value === 'number' ? Number(actual) : String(actual), version: versionOf(actual), history_failed: false};
    } catch (error) {
      this._applyStatus = error?.uncertain
        ? {tone: 'warning', text: '적용 여부 미확인 · 차량 값 재확인 중', detail: error.message}
        : {tone: 'error', text: '변경 실패', detail: error?.message || ''};
      this._renderHeaderStatus();
      // 504: the page says it could not confirm. 400: it says the change failed.
      return {status: error?.uncertain ? 504 : 400, title: error?.message || 'rejected'};
    }
  }

  _render() {
    if (this.shadowRoot.getElementById('carrotSettingsFrame')) { this._renderHeaderStatus(); return; }
    const dark = this._hass?.themes?.darkMode !== false;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; font-family: Pretendard, 'Noto Sans KR', Inter, system-ui, sans-serif; }
        ha-card { display: flex; flex-direction: column; position: relative; padding: 0; border: 0; border-radius: 28px; overflow: hidden;
          background: var(--p-bg); color: var(--p-ink); box-shadow: none;
          --p-bg: ${dark ? '#111317' : '#f1f1ef'}; --p-ink: ${dark ? '#f3f4f6' : '#0b0e12'}; --p-muted: ${dark ? '#8b919a' : '#69707a'};
          --p-good: ${dark ? '#1fcf78' : '#12854c'}; --p-caution: ${dark ? '#f0b445' : '#96650a'}; --p-warn: ${dark ? '#ff6b6d' : '#c9362b'}; }
        .card-header { display: flex; align-items: center; gap: 12px; padding: 12px 20px; }
        .sync-status { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 2px 14px; font-size: 12.5px; line-height: 1.5; }
        .sync-badge { font-weight: 600; } .sync-time { color: var(--p-muted); }
        .sync-badge[data-tone="success"] { color: var(--p-good); }
        .sync-badge[data-tone="warning"], .sync-warning { color: var(--p-caution); }
        .sync-badge[data-tone="error"] { color: var(--p-warn); }
        button { width: 40px; height: 40px; padding: 10px; border: 0; border-radius: 14px; background: none; color: inherit; cursor: pointer; }
        button:hover { background: color-mix(in srgb, var(--p-ink) 8%, transparent); }
        button:focus-visible { outline: 2px solid currentColor; }
        button svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
        .iframe-container { width: 100%; min-height: 180px; height: calc(100dvh - 120px); }
        iframe { display: block; width: 100%; height: 100%; border: 0; background: var(--p-bg); }
      </style>
      <ha-card>
        <div class="card-header"><div id="syncStatus" class="sync-status" role="status" aria-live="polite"></div>
          <button id="btnRefresh" aria-label="파라미터 새로고침"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.5v4h-4"/></svg></button></div>
        <div class="iframe-container"></div>
      </ha-card>`;
    this._iframeReady = true; // snapshots now wake the page's own request
    const frame = document.createElement('iframe');
    frame.id = 'carrotSettingsFrame';
    frame.title = '차량 파라미터 설정';
    frame.carrotHost = {snapshot: () => this._pageSnapshot(), save: request => this._pageSave(request),
      theme: dark ? 'dark' : 'light', locale: /^en/.test(this._hass?.locale?.language || this._hass?.language || 'ko') ? 'en' : 'ko'};
    frame.src = versioned('/carrot_ha_static/carrot_web_modern/index.html?page=settings');
    this.shadowRoot.querySelector('.iframe-container').append(frame);
    this._pullOff?.frame(frame);
    this._bindEvents();
    this._renderSyncStatus();
    this._updateViewportHeight();
  }

  _showToast() {} // The status line and the page's own messages say it.
}
