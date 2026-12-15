/**
 * CarrotPilot Parameter Tuning Card for Home Assistant.
 *
 * Integrates the authentic Carrot Web interface directly into Home Assistant
 * via an embedded sandboxed view (/carrot_ha_static/carrot_web/settings.html)
 * communicating with Home Assistant and Vehicle receiver Relay.
 */

/**
 * HA callApi rejects with a plain object ({error, status_code, body}), not an Error.
 * Extract the HTTP status, the receiver error code and a readable message.
 */
function apiErrorInfo(err) {
  if (err instanceof Error) {
    const status = Number.isInteger(err.status_code) ? err.status_code : null;
    return {status, code: '', message: (err.message || '').trim()};
  }
  if (err && typeof err === 'object') {
    const raw = err.status_code ?? err.status;
    const status = Number.isInteger(raw) ? raw : (/^\d{3}$/.test(String(raw ?? '')) ? Number(raw) : null);
    let body = err.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { body = /^\s*</.test(body) ? null : {message: body.trim()}; }
    }
    const code = typeof body?.error === 'string' ? body.error : '';
    const bodyMessage = String(body?.message || code || '').trim();
    const top = typeof err.message === 'string' ? err.message : (typeof err.error === 'string' ? err.error : '');
    const message = (/^response error:\s*\d+$/i.test(top.trim()) || !top.trim()) ? bodyMessage : top.trim();
    return {status, code, message};
  }
  const text = err == null ? '' : String(err).trim();
  return {status: null, code: '', message: text === '[object Object]' ? '' : text};
}

function apiErrorMessage(err, fallback = 'HA 요청에 실패했습니다.') {
  const {status, message} = apiErrorInfo(err);
  if (status === 403) return '관리자 계정이 필요합니다. (HTTP 403)';
  if (status === 401) return 'HA 인증이 만료되었거나 갱신 중입니다. 새로고침하세요. (HTTP 401)';
  if (status != null) return `${message || fallback} (HTTP ${status})`;
  return message || fallback;
}

class CarrotParamsCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = {};
    this._hass = null;
    this._device = null;
    this._entryId = null;
    this._deviceId = '';
    this._catalog = null;
    this._values = {};
    this._pending = new Map();
    this._sending = new Set();
    this._searchQuery = '';
    this._activeCategory = 'ALL';
    this._expandedParams = new Set();
    this._loading = false;
    this._waitingForSync = false;
    this._error = null;
    this._pollTimer = null;
    this._toastMsg = null;
    this._toastTimer = null;
    this._initialized = false;
    this._applyStatus = null;
    this._statusError = null;
    this._iframeReady = false;
    this._snapshotData = null;

    this._onWindowMessage = this._handleWindowMessage.bind(this);
    this._onVisible = () => { if (!document.hidden && this._hass) this._loadData(); };
    this._onViewportResize = () => this._updateViewportHeight();
  }

  static getStubConfig() {
    return { device_id: '' };
  }

  setConfig(config) {
    if (this._config.device_id !== config?.device_id) {
      for (const request of this._pending.values()) request.reject(new Error('장치가 변경되었습니다.'));
      this._pending.clear();
      this._applyStatus = null;
      this._updatedAt = null;
      this._device = this._entryId = this._snapshotData = this._catalog = null;
    }
    this._config = config || {};
    this._render();
    if (this._hass) {
      this._loadData();
    }
  }

  set hass(hass) {
    const isFirst = !this._hass && hass;
    this._hass = hass;
    if (isFirst || (!this._initialized && hass)) {
      this._initialized = true;
      this._loadData();
    }
  }

  connectedCallback() {
    document.addEventListener('visibilitychange', this._onVisible);
    window.addEventListener('message', this._onWindowMessage);
    window.addEventListener('resize', this._onViewportResize);
    window.visualViewport?.addEventListener('resize', this._onViewportResize);
    this._layoutObserver = new ResizeObserver(this._onViewportResize);
    this._layoutObserver.observe(this);
    this._updateViewportHeight();
    this._startPolling();
  }

  disconnectedCallback() {
    document.removeEventListener('visibilitychange', this._onVisible);
    window.removeEventListener('message', this._onWindowMessage);
    window.removeEventListener('resize', this._onViewportResize);
    window.visualViewport?.removeEventListener('resize', this._onViewportResize);
    this._layoutObserver?.disconnect();
    this._stopPolling();
    for (const request of this._pending.values()) request.reject(new Error('화면 연결이 종료되었습니다. 적용 여부를 다시 확인하세요.'));
    this._pending.clear();
  }

  _startPolling() {
    this._stopPolling();
    this._lastSnapshotFetch = 0;
    this._pollTimer = setInterval(() => {
      this._renderHeaderStatus();
      if (!this._entryId || document.hidden || this.getClientRects?.().length === 0) return;
      if (this._pending.size) this._checkPendingStatus();
      if (Date.now() - this._lastSnapshotFetch >= 15000) this._loadData();
    }, 4000);
  }

  _updateViewportHeight() {
    const container = this.shadowRoot.querySelector('.iframe-container');
    if (!container || !this.isConnected) return;
    const viewport = window.visualViewport;
    const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    const top = Math.max(0, container.getBoundingClientRect().top);
    const height = Math.max(180, Math.floor(bottom - top - 1));
    const value = `${height}px`;
    if (container.style.height !== value) container.style.height = value;
  }

  _stopPolling() {
    if (this._pollTimer) {
      clearInterval(this._pollTimer);
      this._pollTimer = null;
    }
  }

  _handleWindowMessage(event) {
    const frame = this.shadowRoot.getElementById('carrotSettingsFrame');
    if (event.origin !== window.location.origin || event.source !== frame?.contentWindow) return;
    const msg = event?.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'carrot:ready') {
      this._iframeReady = true;
      if (this._snapshotData) {
        this._sendSnapshotToIframe();
      } else {
        this._loadData();
      }
    } else if (msg.type === 'carrot:param_set' && typeof msg.requestId === 'string') {
      const source = event.source;
      this._setParam(msg.name, msg.value).then(
        value => source.postMessage({type: 'carrot:response', requestId: msg.requestId, ok: true, name: msg.name, value}, window.location.origin),
        error => {
          const detail = apiErrorMessage(error, '변경 요청에 실패했습니다.');
          this._applyStatus = {tone: 'error', text: error?.uncertain ? '적용 여부 미확인 · 차량 값 재확인 중' : '변경 실패 · 마지막 확인값 복원', detail};
          this._renderHeaderStatus();
          source.postMessage({type: 'carrot:response', requestId: msg.requestId, ok: false, error: detail, uncertain: !!error?.uncertain}, window.location.origin);
        }
      );
    } else if (msg.type === 'carrot:resize' && typeof msg.height === 'number') {
      const iframe = this.shadowRoot.getElementById('carrotSettingsFrame');
      if (iframe && msg.height > 400) {
        iframe.style.height = `${Math.min(Math.max(msg.height, 650), 2000)}px`;
      }
    }
  }

  _sendSnapshotToIframe() {
    const iframe = this.shadowRoot.getElementById('carrotSettingsFrame');
    if (!iframe || !iframe.contentWindow || !this._snapshotData) return;
    try {
      iframe.contentWindow.postMessage({
        type: 'carrot:snapshot',
        data: this._snapshotData,
      }, window.location.origin);
    } catch (err) {
      console.warn('[carrot-params-card] postMessage snapshot error:', err);
    }
  }

  async _resolveDevice() {
    if (this._device && this._entryId) return this._entryId;
    try {
      const resp = await this._hass.callApi('GET', 'carrot_ha/v1/devices');
      const devices = resp && resp.devices ? resp.devices : [];
      const requested = this._config?.device_id;
      let device = devices.find(d => d.device_id === requested) || (!requested ? devices[0] : null);
      if (!requested && devices.length > 1) {
        // HA entry setup order is not stable across restarts. Without device_id,
        // prefer the first device that actually has a parameter snapshot.
        for (const candidate of devices) {
          try {
            const res = await this._hass.callApi('GET', `carrot_ha/v1/settings/${encodeURIComponent(candidate.entry_id)}`);
            if (res?.ok) { device = candidate; break; }
          } catch (_) { /* try the next device */ }
        }
      }
      if (device) {
        this._device = device;
        this._entryId = device.entry_id;
        this._deviceId = device.device_id;
        return this._entryId;
      }
    } catch (err) {
      console.warn('[carrot-params-card] devices lookup error:', err);
    }
    return null;
  }

  async _loadData() {
    if (!this._hass || this._loading) return;
    this._lastSnapshotFetch = Date.now();
    this._loading = true;
    this._error = null;
    this._waitingForSync = false;
    this._renderHeaderStatus();

    let unchanged = false;
    try {
      const entryId = await this._resolveDevice();
      if (!entryId) {
        this._error = 'Carrot HA 장치를 찾을 수 없습니다. 설정 > 기기 및 서비스에서 Carrot HA를 확인하세요.';
        this._loading = false;
        this._render();
        return;
      }

      const query = new URLSearchParams();
      if (!document.hidden && this.getClientRects?.().length !== 0) query.set('active', '1');
      if (this._updatedAt && this._snapshotData) query.set('known', this._updatedAt);
      const res = await this._hass.callApi('GET', `carrot_ha/v1/settings/${encodeURIComponent(entryId)}?${query}`);
      if (res?.ok && res.unchanged) { unchanged = true; return; }
      if (res && res.ok) {
        this._catalog = res.catalog || {};
        this._values = Object.assign({}, res.values || {});
        this._deviceId = res.device_id || this._deviceId;
        this._updatedAt = res.updated_at || '';
        this._waitingForSync = false;
        this._snapshotData = res;

      } else {
        if (res && (res.error === 'settings_not_found' || res.status === 404)) {
          this._waitingForSync = true;
        } else {
          this._error = res?.error || res?.message || '설정을 불러오지 못했습니다.';
        }
      }
    } catch (err) {
      const {status, code, message} = apiErrorInfo(err);
      if (status === 404 || code === 'settings_not_found' || /settings_not_found/.test(message)) {
        this._waitingForSync = true;
      } else {
        this._error = `설정 조회 오류: ${apiErrorMessage(err, '설정을 불러오지 못했습니다.')}`;
      }
    } finally {
      this._loading = false;
      if (unchanged) { this._renderHeaderStatus(); } else this._render();
      if (!unchanged && this._snapshotData && this._iframeReady) {
        this._sendSnapshotToIframe();
      }
    }
  }

  async _checkPendingStatus() {
    if (!this._hass || !this._entryId || this._checkingStatus) return;
    this._checkingStatus = true;
    try {
      for (const [id, req] of this._pending) {
        if (Date.now() - req.started > 100000 && !req.notified) {
          this._applyStatus = {tone: 'warning', text: '적용 확인 시간 초과', detail: '요청은 나중에 적용될 수 있습니다. 차량 연결 후 실제 값을 확인하세요.'};
          req.notified = true;
          req.reject(Object.assign(new Error('차량 적용 확인 시간이 초과되었습니다. 요청은 남아 있을 수 있으므로 재조회하세요.'), {uncertain: true}));
        }
      }
      if (!this._pending.size) return;
      const ids = [...this._pending.keys()].join(',');
      const data = await this._hass.callApi('GET', `carrot_ha/v1/param_status/${encodeURIComponent(this._entryId)}?ids=${encodeURIComponent(ids)}`);
      this._statusError = null;
      for (const item of data.queue || []) {
        const req = this._pending.get(String(item.id));
        if (!req || item.param_name !== req.name) continue;
        if (item.status === 'applied') {
          // Confirm against the vehicle snapshot, not a previous command with the same name.
          const snapshot = await this._hass.callApi('GET', `carrot_ha/v1/settings/${encodeURIComponent(this._entryId)}`);
          const actual = snapshot.values?.[req.name];
          if (actual === undefined) continue;
          this._values[req.name] = actual;
          this.shadowRoot.getElementById('carrotSettingsFrame')?.contentWindow?.postMessage({type: 'carrot:confirmed', name: req.name, value: actual}, window.location.origin);
          if (this._snapshotData) {
            this._snapshotData.values = {...this._snapshotData.values, [req.name]: actual};
            this._sendSnapshotToIframe();
          }
          this._updatedAt = snapshot.updated_at || this._updatedAt;
          const matches = Number(actual) === Number(req.value);
          this._applyStatus = {
            tone: matches ? 'success' : 'warning',
            text: matches ? 'Comma 적용 확인' : '차량 값 확인 · 요청값과 다름',
            detail: `${req.name}: 요청 ${req.value} → 차량 ${actual}. ${this._formatTimestamp(item.applied_at)}`,
          };
          req.resolve(actual);
          this._pending.delete(String(item.id));
          this._showToast(`✓ ${req.name} 차량 적용 확인: ${actual}`);
        } else if (item.status !== 'pending') {
          req.reject(new Error(`차량이 요청을 적용하지 못했습니다: ${item.status}`));
          this._pending.delete(String(item.id));
        }
      }
    } catch (err) {
      this._statusError = '변경 상태 조회 실패 · 재확인 중';
      this._showToast('변경 상태 조회 실패. 다음 조회에서 다시 확인합니다.');
    } finally {
      this._checkingStatus = false;
      this._renderHeaderStatus();
    }
  }

  async _setParam(name, value) {
    if (!this._hass || !this._entryId) throw new Error('HA 장치 연결이 없습니다.');
    if (this._snapshotData?.param_queue_protocol !== 1) throw new Error('차량 수신 앱을 업데이트한 뒤 새로고침하세요. 현재 수신기는 적용 확인을 지원하지 않습니다.');
    const item = this._getAllItems().find(item => item.name === name);
    if (!item || !Number.isFinite(Number(value)) || value === '' || value === null ||
        Number(value) < Number(item.min) || Number(value) > Number(item.max)) throw new Error('현재 카탈로그에 없는 파라미터이거나 허용 범위를 벗어난 값입니다.');
    if ([...this._pending.values()].some(req => req.name === name) || this._sending.has(name)) throw new Error('이 파라미터는 차량 적용 대기 중입니다.');
    this._sending.add(name);
    this._applyStatus = null;
    this._renderHeaderStatus();
    const entryId = this._entryId;
    let res;
    try {
      res = await this._hass.callApi('POST', `carrot_ha/v1/param_set/${encodeURIComponent(entryId)}`, {name, value});
    } catch (error) {
      error.uncertain = true;
      throw error;
    } finally {
      this._sending.delete(name);
    }
    if (this._entryId !== entryId || !this.isConnected) throw new Error('화면 연결이 변경되었습니다. 실제 적용 여부를 다시 확인하세요.');
    if (!res?.ok || !res.ids?.length) throw Object.assign(new Error(res?.error || '변경 요청 ID를 받지 못했습니다. 적용 여부를 다시 확인하세요.'), {uncertain: true});
    this._showToast(`⏳ ${name}: 차량 적용 대기 중`);
    return new Promise((resolve, reject) => {
      this._pending.set(String(res.ids[0]), {name, value, resolve, reject, started: Date.now()});
      this._renderHeaderStatus();
    });
  }

  _showToast(msg) {
    this._toastMsg = msg;
    clearTimeout(this._toastTimer);
    this._renderToast();
    this._toastTimer = setTimeout(() => {
      this._toastMsg = null;
      this._renderToast();
    }, 3500);
  }

  _renderToast() {
    const toastEl = this.shadowRoot.getElementById('toast');
    if (!toastEl) return;
    if (this._toastMsg) {
      toastEl.textContent = this._toastMsg;
      toastEl.classList.add('visible');
    } else {
      toastEl.classList.remove('visible');
    }
  }

  _formatTimestamp(value) {
    const date = new Date(value || '');
    if (!Number.isFinite(date.getTime())) return '수신 기록 없음';
    return new Intl.DateTimeFormat(this._hass?.locale?.language || 'ko-KR', {
      timeZone: this._hass?.config?.time_zone || undefined,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).format(date);
  }

  _syncStatus() {
    if (this._sending.size) return {tone: 'warning', text: '변경 요청 전송 중'};
    if (this._pending.size) return {tone: 'warning', text: [...this._pending.values()].some(req => req.notified) ? '적용 여부 미확인 · 차량 값 재확인 중' : `Comma 적용 대기 · ${this._pending.size}건`, detail: this._statusError || '차량의 적용 응답과 실제 값을 확인하고 있습니다.'};
    if (this._applyStatus) return this._applyStatus;
    if (this._error) return {tone: 'error', text: '수신 확인 실패', detail: this._error};
    if (this._waitingForSync || !this._updatedAt) return {tone: 'neutral', text: '차량 데이터 수신 대기'};
    return {tone: 'neutral', text: '차량 데이터 수신됨', detail: '로컬 당근 웹의 변경은 차량의 다음 스냅샷 동기화 후 표시됩니다.'};
  }

  _renderSyncStatus() {
    const host = this.shadowRoot.getElementById('syncStatus');
    if (!host) return;
    const status = this._syncStatus();
    const received = Date.parse(this._updatedAt || '');
    const stale = Number.isFinite(received) && Date.now() - received > 360000;
    host.innerHTML = `<span class="sync-badge" data-tone="${status.tone}" title="${this._escapeHtml(status.detail || status.text)}">${this._escapeHtml(status.text)}</span>
      <span class="sync-time" title="차량 수신기가 차량 파라미터 데이터를 마지막으로 수신한 시각입니다. HA 조회 시각이 아닙니다. HA 시간대 기준입니다.">마지막 수신: ${this._escapeHtml(this._formatTimestamp(this._updatedAt))}</span>
      ${stale || this._error ? `<span class="sync-warning">${this._error ? '최신 데이터 조회 실패' : '최근 수신 없음 · 차량 연결 확인'}</span>` : ''}`;
  }

  _renderHeaderStatus() {
    this._renderSyncStatus();
    const subEl = this.shadowRoot.getElementById('cardSubtitle');
    if (!subEl) return;
    const count = this._getAllItems().length;
    subEl.innerHTML = `
      ${this._deviceId ? `기기: ${this._escapeHtml(this._deviceId)} · ${count}개 파라미터` : '당근파일럿 원격 설정'}
      ${this._pending.size > 0 ? `<span class="pending-badge">대기 ${this._pending.size}건</span>` : ''}
    `;
  }

  // ── Backward-compatible helper methods for tests & catalog inspection ──
  _getAllItems() {
    if (!this._catalog) return [];
    if (this._catalog.items_by_group && typeof this._catalog.items_by_group === 'object') {
      const all = [];
      const seen = new Set();
      for (const [groupName, items] of Object.entries(this._catalog.items_by_group)) {
        if (Array.isArray(items)) {
          for (const item of items) {
            if (item && item.name && !seen.has(item.name)) {
              seen.add(item.name);
              all.push({ ...item, group: item.group || groupName });
            }
          }
        }
      }
      if (all.length) return all;
    }
    if (Array.isArray(this._catalog.params)) return this._catalog.params;
    if (Array.isArray(this._catalog.items)) return this._catalog.items;
    return [];
  }

  _buildCategoryMap() {
    const map = new Map();
    if (!this._catalog) return map;
    const categories = this._catalog.categories || this._catalog.menu;
    if (Array.isArray(categories)) {
      const walk = (node, topId) => {
        if (Array.isArray(node.params || node.items)) {
          for (const p of (node.params || node.items)) {
            map.set(typeof p === 'string' ? p : p.name, topId);
          }
        }
        if (Array.isArray(node.groups || node.sections)) {
          for (const child of (node.groups || node.sections)) {
            walk(child, topId);
          }
        }
      };
      for (const top of categories) {
        const topId = top.id || top.ko || top.en;
        walk(top, topId);
      }
    }
    return map;
  }

  _getCategories() {
    if (!this._catalog) return [{ id: 'ALL', name: '전체' }];
    const cats = [{ id: 'ALL', name: '전체' }];
    const tree = this._catalog.categories || this._catalog.menu;
    if (Array.isArray(tree) && tree.length) {
      for (const c of tree) {
        cats.push({ id: c.id || c.ko || c.en, name: c.ko || c.en || c.id });
      }
    } else if (this._catalog.items_by_group) {
      for (const g of Object.keys(this._catalog.items_by_group)) {
        cats.push({ id: g, name: g });
      }
    }
    return cats;
  }

  _filterItems(items) {
    const query = (this._searchQuery || '').trim().toLowerCase();
    const activeCat = this._activeCategory;
    const catMap = this._buildCategoryMap();

    return items.filter(item => {
      if (activeCat !== 'ALL') {
        const topCat = catMap.get(item.name);
        if (topCat) {
          if (topCat !== activeCat) return false;
        } else {
          const itemGroup = (item.group || item.cgroup || item.egroup || '').toLowerCase();
          const activeLower = activeCat.toLowerCase();
          if (!itemGroup || (!itemGroup.includes(activeLower) && !activeLower.includes(itemGroup))) {
            return false;
          }
        }
      }
      if (query) {
        const name = (item.name || '').toLowerCase();
        const title = (item.title || item.etitle || '').toLowerCase();
        const descr = (item.descr || item.edescr || '').toLowerCase();
        return name.includes(query) || title.includes(query) || descr.includes(query);
      }
      return true;
    });
  }

  _escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  _bindEvents() {
    const refreshBtn = this.shadowRoot.getElementById('btnRefresh');
    if (refreshBtn) refreshBtn.onclick = () => this._loadData();

    const searchInput = this.shadowRoot.getElementById('searchInput');
    const searchClear = this.shadowRoot.getElementById('searchClear');
    if (searchInput) {
      searchInput.oninput = (e) => {
        this._searchQuery = e.target.value;
        if (searchClear) searchClear.hidden = !this._searchQuery;
        const list = this.shadowRoot.querySelector('.params-list');
        if (list) {
          const items = this._getAllItems();
          const filtered = this._filterItems(items);
          if (!filtered.length) {
            list.innerHTML = '<div class="state-container"><div class="state-desc">검색 결과가 없습니다.</div></div>';
          } else {
            list.innerHTML = filtered.map(i => `<div class="param-card">${this._escapeHtml(i.name)}</div>`).join('');
          }
        }
      };
    }
    if (searchClear && searchInput) {
      searchClear.onclick = () => {
        searchInput.value = '';
        searchInput.oninput({ target: searchInput });
        searchInput.focus();
      };
    }
  }

  _render() {
    // Keep the original UI, focus, scroll and in-flight dialogs mounted.
    if (this.shadowRoot.getElementById('carrotSettingsFrame')) {
      this._renderHeaderStatus();
      if (this._error) this._showToast(this._error);
      return;
    }
    // If waiting for first synchronization from vehicle
    if (this._waitingForSync) {
      this.shadowRoot.innerHTML = `
        <style>
          :host { display: block; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
          ha-card {
            background: var(--ha-card-background, var(--card-background-color, #1a1e24));
            border-radius: var(--ha-card-border-radius, 16px);
            padding: 32px 24px;
            text-align: center;
            color: var(--primary-text-color, #e1e1e1);
          }
          .icon { font-size: 40px; margin-bottom: 12px; }
          .title { font-size: 17px; font-weight: 700; margin-bottom: 8px; }
          .desc { font-size: 13px; line-height: 1.6; color: var(--secondary-text-color, #8e99a4); margin-bottom: 16px; }
          .btn { background: #ff7a29; color: #fff; border: none; padding: 10px 20px; border-radius: 8px; font-weight: 600; cursor: pointer; }
        </style>
        <ha-card>
          <div class="icon">📡</div>
          <div class="title">차량 동기화 대기 중</div>
          <div class="desc">
            차량(Comma 4)에서 CarrotPilot 파라미터가 아직 클라우드로 동기화되지 않았습니다.<br>
            차량 전원이 켜지고 네트워크가 연결되면 자동으로 업로드됩니다.
          </div>
          <button class="btn" id="btnRetrySync">다시 확인</button>
        </ha-card>
      `;
      const retryBtn = this.shadowRoot.getElementById('btnRetrySync');
      if (retryBtn) retryBtn.onclick = () => this._loadData();
      return;
    }

    // If an error occurred
    if (this._error && !this._catalog) {
      this.shadowRoot.innerHTML = `
        <style>
          :host { display: block; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
          ha-card {
            background: var(--ha-card-background, var(--card-background-color, #1a1e24));
            border-radius: var(--ha-card-border-radius, 16px);
            padding: 32px 24px;
            text-align: center;
            color: var(--primary-text-color, #e1e1e1);
          }
          .icon { font-size: 36px; margin-bottom: 12px; color: #ff5252; }
          .title { font-size: 17px; font-weight: 700; margin-bottom: 8px; }
          .desc { font-size: 13px; line-height: 1.6; color: var(--secondary-text-color, #8e99a4); margin-bottom: 16px; }
          .btn { background: #ff7a29; color: #fff; border: none; padding: 10px 20px; border-radius: 8px; font-weight: 600; cursor: pointer; }
        </style>
        <ha-card>
          <div class="icon">⚠️</div>
          <div class="title">설정 조회 오류</div>
          <div class="desc">${this._escapeHtml(this._error)}</div>
          <button class="btn" id="btnRetryError">다시 시도</button>
        </ha-card>
      `;
      const retryBtn = this.shadowRoot.getElementById('btnRetryError');
      if (retryBtn) retryBtn.onclick = () => this._loadData();
      return;
    }

    const items = this._getAllItems();

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          color: var(--primary-text-color, #e1e1e1);
        }
        ha-card {
          background: var(--ha-card-background, var(--card-background-color, #121316));
          border-radius: var(--ha-card-border-radius, 16px);
          box-shadow: var(--ha-card-box-shadow, 0 4px 20px rgba(0, 0, 0, 0.25));
          border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.08));
          overflow: hidden;
          padding: 0;
          display: flex;
          flex-direction: column;
        }

        /* Essential status strip only; no title/device/logo rows. */
        .card-header { display:flex; align-items:center; gap:8px; padding:4px 8px; }
        .sync-status { flex:1; min-width:0; display:flex; flex-wrap:wrap; align-items:center; gap:2px 10px; }
        .sync-badge { font-size:11px; line-height:16px; font-weight:600; }
        .sync-time { font-size:11px; line-height:16px; color:var(--secondary-text-color,#8e99a4); white-space:nowrap; }
        .sync-badge[data-tone="success"] { color:var(--success-color,#168044); }
        .sync-badge[data-tone="warning"], .sync-warning { color:var(--warning-color,#ad6800); }
        .sync-badge[data-tone="error"] { color:var(--error-color,#c62828); }
        .sync-warning { font-size:10px; line-height:14px; }
        .btn-icon { flex:0 0 40px; width:40px; height:40px; padding:0; border:0; border-radius:6px; background:transparent; color:var(--primary-text-color,#e1e1e1); cursor:pointer; font-size:18px; }
        .btn-icon:hover { background:var(--secondary-background-color,#24282d); }
        @media (max-width:600px) {
          .sync-status { gap:0 8px; }
          .sync-time { flex-basis:100%; }
        }
        /* Authentic Carrot Web Iframe Container */
        .iframe-container {
          position: relative;
          width: 100%;
          min-height: 180px;
          height: calc(100dvh - 104px);
          background: #121316;
          border: none;
        }
        iframe {
          width: 100%;
          height: 100%;
          border: none;
          display: block;
          background: #121316;
        }

        /* Toast */
        #toast {
          position: absolute;
          top: 12px;
          left: 50%;
          transform: translateX(-50%) translateY(-12px);
          box-sizing: border-box;
          max-width: calc(100% - 24px);
          overflow-wrap: anywhere;
          background: rgba(18, 22, 28, 0.96);
          color: #ffffff !important;
          padding: 11px 24px;
          border-radius: 24px;
          box-shadow: 0 6px 24px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 122, 41, 0.3);
          border: 1px solid rgba(255, 122, 41, 0.7);
          font-size: 13px;
          font-weight: 600;
          letter-spacing: -0.2px;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          pointer-events: none;
          opacity: 0;
          transition: all 0.3s cubic-bezier(0.18, 0.89, 0.32, 1.28);
          z-index: 99999;
        }
        #toast.visible {
          transform: translateX(-50%) translateY(0);
          opacity: 1;
        }
      </style>

      <ha-card>
        <!-- Header -->
        <div class="card-header" data-version="0.6.6">
          <div id="syncStatus" class="sync-status" role="status" aria-live="polite"></div>
          <button class="btn-icon" id="btnRefresh" title="파라미터 새로고침 · UI 0.6.6" aria-label="파라미터 새로고침">↻</button>
        </div>

        <!-- Authentic Carrot Web Embedded Iframe -->
        <div class="iframe-container">
          <iframe
            id="carrotSettingsFrame"
            src="/carrot_ha_static/carrot_web/settings.html?v=0.6.3"
            allow="fullscreen"
            loading="eager"
            title="CarrotPilot Authentic Settings"
          ></iframe>
          <div id="toast" role="status" aria-live="polite"></div>
        </div>
      </ha-card>
    `;

    this._bindEvents();
    this._renderSyncStatus();
    this._updateViewportHeight();
    const frame = this.shadowRoot.getElementById('carrotSettingsFrame');
    if (frame) {
      frame.onload = () => {
        this._iframeReady = true;
        if (this._snapshotData) {
          this._sendSnapshotToIframe();
        }
      };
    }
  }
}

if (!customElements.get('carrot-parameter-tuning-card')) {
  customElements.define('carrot-parameter-tuning-card', CarrotParamsCard);
}

const hostGlobal = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this);
hostGlobal.customCards = hostGlobal.customCards || [];
if (!hostGlobal.customCards.some(c => c.type === 'carrot-parameter-tuning-card')) {
  hostGlobal.customCards.push({
    type: 'carrot-parameter-tuning-card',
    name: 'CarrotPilot Parameter Tuning Card',
    description: 'Authentic CarrotPilot parameter tuning and Wiki documentation view.',
    preview: true,
  });
}

export default CarrotParamsCard;
