// Drive logs in an HA card: the log page of Modern Carrot Web, with its own player and HUD, over the drive replays HA keeps.

const moduleVersion = new URL(import.meta.url).searchParams.get('v');
const versioned = address => address + (moduleVersion ? (address.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(moduleVersion) : '');
const {enablePull} = await import(versioned('./carrot-pull-refresh.js'));

const API = 'carrot_ha/v1/';
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const CSS = `
:host{display:block;width:100%;min-width:0;max-width:100%;font-family:Pretendard,'Noto Sans KR',Inter,system-ui,sans-serif}
ha-card{display:block;overflow:hidden;box-sizing:border-box;border:0;border-radius:28px;box-shadow:none;background:var(--o-surface);color:var(--o-ink);
  --o-accent:#2f7bff;--o-green:#1fcf78;--o-amber:#ffad1f;--o-red:#ff4d4f;--o-r:22px;--o-r-sm:14px}
ha-card.dark{color-scheme:dark;--o-bg:#08090b;--o-surface:#111317;--o-surface-2:#181b20;--o-line:rgba(255,255,255,.075);--o-line-2:rgba(255,255,255,.13);
  --o-ink:#f3f4f6;--o-muted:#8b919a;--o-faint:#5b616a;--o-map-filter:brightness(.62) contrast(1.15) saturate(.55) hue-rotate(185deg) invert(.92)}
ha-card.light{color-scheme:light;--o-bg:#f1f1ef;--o-surface:#fbfbfa;--o-surface-2:#f1f1ef;--o-line:rgba(10,14,20,.08);--o-line-2:rgba(10,14,20,.14);
  --o-ink:#0b0e12;--o-muted:#69707a;--o-faint:#a2a8b0;--o-map-filter:saturate(.75) contrast(.98)}
.head{display:flex;align-items:center;gap:12px;padding:12px 14px 12px 22px}
.head p{flex:1;min-width:0;margin:0;font-size:13px;line-height:1.5;color:var(--o-muted);font-variant-numeric:tabular-nums}
.head b{color:var(--o-ink);font-weight:650}
button{font:inherit;color:inherit;cursor:pointer}
.ic{flex:none;display:grid;place-items:center;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:transparent}
.ic:hover{background:var(--o-surface-2)}.ic svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
button:focus-visible{outline:2px solid var(--o-accent);outline-offset:2px}
#error{padding:0 22px;font-size:13px;line-height:1.5;color:var(--o-red)}#error:not(:empty){padding-bottom:12px}
#page{height:calc(100dvh - 120px);min-height:360px}iframe{display:block;width:100%;height:100%;border:0;background:var(--o-surface)}
dialog{width:min(480px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 32px);padding:0;border:0;border-radius:28px;overflow:hidden auto;box-sizing:border-box;background:var(--o-surface);color:var(--o-ink)}
dialog::backdrop{background:rgba(0,0,0,.6)}
.dh{display:flex;align-items:center;justify-content:space-between;padding:16px 14px 4px 24px}h2{margin:0;font-size:19px;font-weight:700}
.dc{padding:8px 24px 24px}
.sw{display:flex;align-items:center;justify-content:space-between;gap:16px}.sw h3{margin:0;font-size:15px;font-weight:650}
.dc p{margin:8px 0 0;font-size:13px;line-height:1.6;color:var(--o-muted)}#state.bad{color:var(--o-red)}
#toggle{flex:none;width:50px;height:30px;padding:3px;border:0;border-radius:15px;background:var(--o-line-2)}
#toggle i{display:block;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .16s}
#toggle[aria-checked=true]{background:var(--o-accent)}#toggle[aria-checked=true] i{transform:translateX(20px)}#toggle:disabled{opacity:.5;cursor:wait}
dl{margin:18px 0 0}dl div{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid var(--o-line);font-size:14px;line-height:1.5}
dt{color:var(--o-muted);flex:none}dd{margin:0;text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
@media(max-width:600px){.head{padding:10px 8px 10px 18px}}@media(prefers-reduced-motion:reduce){#toggle i{transition:none}}`;
const ROWS = [['보관 기간', 'keep'], ['보관 중', 'count'], ['사용 용량', 'size'], ['가장 오래된 주행', 'oldest'], ['콤마 마지막 연결', 'seen'], ['전송 대기', 'waiting']];
const number = value => value.toLocaleString('ko-KR');
const route = name => name.slice(0, name.lastIndexOf('--'));

export default class CarrotWebLogsCard extends HTMLElement {
  constructor() {
    super(); this.attachShadow({mode: 'open'}); this._config = {}; this._run = 0;
    this._visible = () => { if (!document.hidden) this._connect(); };
  }
  static getStubConfig() { return {device_id: ''}; }
  setConfig(config) {
    // The page keeps the lists of one vehicle: another vehicle gets a new page.
    if (this._config.device_id !== config?.device_id) { this._run++; this._entry = this._index = null; this._expires = 0; this.$('iframe')?.remove(); }
    this._config = config || {};
    this._render(); this._connect();
  }
  set hass(value) {
    const first = !this._hass, dark = this._dark; this._hass = value;
    if (!first && dark !== this._dark) this._theme();
    if (first) { this._render(); this._theme(); this._connect(); }
  }
  get _dark() { return this._hass?.themes?.darkMode !== false; }
  get _zone() { return this._hass?.config?.time_zone || 'Asia/Seoul'; }
  $(selector) { return this.shadowRoot.querySelector(selector); }
  getCardSize() { return 12; }
  getGridOptions() { return {columns: 36, rows: 'auto', min_columns: 6}; }
  connectedCallback() {
    document.addEventListener('visibilitychange', this._visible);
    this._render();
    this._pullOff?.(); this._pullOff = enablePull(this); if (this.$('iframe')) this._pullOff.frame(this.$('iframe'));
    this._connect();
    this._timer = setInterval(() => { if (!document.hidden) this._connect(); }, 5 * 60 * 1000);
  }
  // A switch on its way to the car finishes first.
  pullBlocked() { return !!this._switching; }
  disconnectedCallback() {
    this._pullOff?.(); this._pullOff = null;
    document.removeEventListener('visibilitychange', this._visible); clearInterval(this._timer);
    this._run++; this.$('dialog')?.close();
  }

  _render() {
    if (this.$('ha-card')) return;
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="head"><p id="sum" role="status">주행 기록을 확인하고 있습니다.</p>
      <button class="ic" id="open" type="button" title="주행 로그 설정" aria-label="주행 로그 설정">${icon('M4 7h9m5 0h2M4 17h2m5 0h9M13 4.5v5M18 4.5v5M6 14.5v5M11 14.5v5M13 4.5h5v5h-5zM6 14.5h5v5H6z')}</button></div>
      <div id="error" role="alert"></div><div id="page"></div>
      <dialog aria-labelledby="title"><div class="dh"><h2 id="title">주행 로그 설정</h2><button class="ic" id="close" type="button" aria-label="설정 닫기">${icon('M6 6l12 12M18 6L6 18')}</button></div>
      <div class="dc"><div class="sw"><h3 id="label">주행 기록 자동 전송</h3><button id="toggle" type="button" role="switch" aria-labelledby="label" aria-describedby="help state" aria-checked="false" disabled><i></i></button></div>
      <p id="help">주행 영상과 HUD 기록을 1분 단위로 HA에 보냅니다. 1시간 주행에 약 150MB를 사용합니다.</p><p id="state" role="status"></p>
      <dl>${ROWS.map(([label, key]) => `<div><dt>${label}</dt><dd data-v="${key}">—</dd></div>`).join('')}</dl></div></dialog></ha-card>`;
    this._theme();
    const dialog = this.$('dialog');
    this.$('#open').onclick = () => { dialog.showModal(); globalThis.carrotBack?.dialog(dialog); this._load(); };
    this.$('#close').onclick = () => dialog.close();
    dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
    this.$('#toggle').onclick = () => this._switch();
  }
  _theme() { const card = this.$('ha-card'); if (card) { card.classList.toggle('dark', this._dark); card.classList.toggle('light', !this._dark); } }

  async _connect() {
    if (!this._hass || !this.isConnected || this._busy) return;
    this._busy = true; const run = this._run;
    try {
      if (!this._entry) {
        const {devices} = await this._hass.callApi('GET', API + 'devices');
        const device = devices.find(item => !this._config.device_id || item.device_id === this._config.device_id);
        if (!device) throw Error('Carrot HA 차량을 찾을 수 없습니다.');
        if (run !== this._run) return;
        this._entry = device.entry_id;
      }
      if (!(Date.now() < this._expires)) {
        const session = await this._hass.callApi('POST', `${API}replay_logs/${this._entry}/session`, {});
        if (run !== this._run) return;
        this._expires = Date.now() + (session.expires_in - 900) * 1000;
      }
      this._open();
      await this._load();
    } catch (error) {
      if (run === this._run) this.$('#error').textContent = error?.body?.message || error?.message || '주행 기록을 불러오지 못했습니다.';
    } finally {
      this._busy = false;
      if (run !== this._run && this.isConnected) this._connect();
    }
  }
  _open() {
    if (this.$('iframe')) return;
    const frame = document.createElement('iframe');
    frame.title = '주행 로그'; frame.allow = 'fullscreen';
    frame.carrotHost = {
      theme: this._dark ? 'dark' : 'light',
      locale: /^en/.test(this._hass.locale?.language || this._hass.language || 'ko') ? 'en' : 'ko',
    };
    frame.src = versioned('/carrot_ha_static/carrot_web_modern/index.html?page=logs');
    this.$('#page').append(frame);
    this._pullOff?.frame(frame);
  }

  async _load() {
    const run = this._run;
    try {
      const index = await this._hass.callApi('GET', `${API}replay/${this._entry}/index`);
      if (run !== this._run) return;
      this._index = index; this.$('#error').textContent = '';
    } catch { if (run === this._run) this.$('#error').textContent = '보관된 주행 기록을 확인하지 못했습니다.'; return; }
    const {segments, enabled, device, keep_days: days, bytes} = this._index;
    const drives = new Set(segments.map(([name]) => route(name))).size, size = `${(bytes / 1e9).toFixed(1)}GB`;
    const at = value => new Date(value).toLocaleString('ko-KR', {timeZone: this._zone, month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
    this.$('#sum').innerHTML = `최근 ${days}일 · <b>주행 ${number(drives)}개</b> · ${number(segments.length)}분 · ${size}`;
    const values = {keep: `${days}일`, count: `주행 ${number(drives)}개 · ${number(segments.length)}분`, size, oldest: segments.length ? at(Math.min(...segments.map(s => s[1]))) : '없음',
      seen: device?.at ? at(device.at) : '확인 안 됨', waiting: device?.waiting == null ? '확인 안 됨' : device.waiting ? `${number(device.waiting)}분` : '없음'};
    for (const item of this.shadowRoot.querySelectorAll('[data-v]')) item.textContent = values[item.dataset.v];
    if (!this._switching) { this.$('#toggle').disabled = false; this._state(enabled); }
  }
  _state(enabled, error) {
    this.$('#toggle').setAttribute('aria-checked', String(enabled));
    const state = this.$('#state'); state.classList.toggle('bad', !!error);
    state.textContent = error || (enabled ? '켜짐 · 새 주행을 자동으로 보냅니다.' : '꺼짐 · 새 주행이 목록에 추가되지 않습니다.');
  }
  async _switch() {
    const enabled = !this._index?.enabled, toggle = this.$('#toggle'); this._switching = true; toggle.disabled = true; this.$('#state').textContent = '바꾸는 중…';
    try { this._index.enabled = (await this._hass.callApi('POST', `${API}replay/${this._entry}/policy`, {enabled})).enabled; this._state(enabled); }
    catch { this._state(!enabled, '전송 설정을 바꾸지 못했습니다. 다시 시도해 주세요.'); }
    finally { this._switching = false; toggle.disabled = false; }
  }
}
