// The Modern Carrot Web log screen inside an HA card, reading HA's stored drive logs.
// Session, storage status, transfer switch and AI analysis stay those of the existing log card.
import CarrotLogsCard from './carrot-logs-card.js';
import {logsSettingsStyles, logsSettingsMarkup, bindLogSettings} from './carrot-logs-settings.js';

export default class CarrotWebLogsCard extends CarrotLogsCard {
  setConfig(config) {
    // The page keeps the lists of one vehicle: another vehicle gets a new page.
    if (this._config.device_id !== config?.device_id) this.shadowRoot.querySelector('iframe')?.remove();
    super.setConfig(config);
  }

  _render() {
    if (this.shadowRoot.getElementById('logAiButton')) return;
    const dark = this._hass?.themes?.darkMode !== false;
    this.shadowRoot.innerHTML = `<style>${logsSettingsStyles}
      :host{display:block;width:100%;min-width:0;max-width:100%;font-family:Pretendard,'Noto Sans KR',Inter,system-ui,sans-serif}
      ha-card{display:block;overflow:hidden;box-sizing:border-box;border:0;border-radius:28px;box-shadow:none;background:var(--l-bg);color:var(--l-ink);
        --l-bg:${dark ? '#111317' : '#f1f1ef'};--l-ink:${dark ? '#f3f4f6' : '#0b0e12'};--l-warn:${dark ? '#ff6b6d' : '#c9362b'}}
      .header{padding:12px 20px}.header .icon-button{border:0;border-radius:14px;color:inherit}
      .header .icon-button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
      #error{color:var(--l-warn);padding:0 20px;font-size:13px}#error:not(:empty){padding-bottom:12px}
      #page{height:calc(100dvh - 120px);min-height:360px}iframe{display:block;width:100%;height:100%;border:0;background:var(--l-bg)}
    </style><ha-card><div class="header"><div class="header-copy"><span id="storageSummary" class="storage-summary" role="status"></span></div>
      <button id="logAiButton" class="icon-button" type="button" title="분석 설정" aria-label="분석 설정"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v5m0 4v7M12 4v9m0 4v3M18 4v2m0 4v10M4 11h4M10 15h4M16 8h4"/></svg></button>
      <button id="logSettingsButton" class="icon-button" type="button" title="주행 로그 설정" aria-label="주행 로그 설정"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1"/></svg></button>
    </div><div id="error" role="status"></div><div id="page"></div>${logsSettingsMarkup}</ha-card>`;
    bindLogSettings(this);
    const button = this.shadowRoot.getElementById('logAiButton');
    this._openAi = async request => {
      button.disabled = true;
      try {
        const module = await import('./carrot-logs-ai.js?v=20261019-menu-ai');
        this._aiBinding ||= module.bindDrivingAi(this);
        await this._aiBinding.open(request);
      } catch { this.shadowRoot.getElementById('error').textContent = 'AI 분석 화면을 열지 못했습니다. 새로고침 후 다시 시도해 주세요.'; }
      finally { button.disabled = false; }
    };
    button.onclick = () => this._openAi();
  }

  // Called when a session is ready and again when it is renewed; the page is opened only once.
  _send() {
    if (!this._session) return;
    if (this.shadowRoot.querySelector('iframe')) { if (!this._session.modern) super._send(); return; }
    const frame = document.createElement('iframe');
    frame.title = '주행 로그';
    frame.allow = 'fullscreen';
    if (!this._session.modern) {
      // HA still runs the code from before this page (it needs a restart): keep the previous one working.
      frame.src = '/carrot_ha_static/carrot_logs/logs.html';
      this._ready = false;
      this.shadowRoot.getElementById('page').append(frame);
      return;
    }
    frame.carrotHost = {
      theme: this._hass?.themes?.darkMode !== false ? 'dark' : 'light',
      locale: /^en/.test(this._hass?.locale?.language || this._hass?.language || 'ko') ? 'en' : 'ko',
      storage: () => this._loadStorage(),
    };
    frame.src = '/carrot_ha_static/carrot_web_modern/index.html?page=logs';
    this.shadowRoot.getElementById('page').append(frame);
    this._ready = true;
    this._loadStorage();
  }

  async _loadStorage() {
    const base = this._session?.base;
    if (!base) return;
    try {
      const response = await fetch(base + '/dashcam/storage', {credentials: 'same-origin', cache: 'no-store'});
      if (!response.ok) throw new Error(`로그 조회 실패 (${response.status})`);
      const data = await response.json();
      if (this._session?.base === base) this._updateStorage?.(data.storage, data.maintenance);
    } catch (error) {
      if (this._session?.base === base) this._storageError?.(error.message);
    }
  }
}
