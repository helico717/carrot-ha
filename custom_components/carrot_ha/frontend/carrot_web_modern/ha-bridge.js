// Runs before the Carrot Web page inside a Home Assistant card. The page asks its own device for
// data; here those requests go to the card (settings) or to HA's stored drive logs.
(() => {
  const host = window.frameElement?.carrotHost;
  const LOGS = '/api/carrot_ha/v1/carrot_web/logs/';
  const page = new URLSearchParams(location.search).get('page') === 'logs' ? 'logs' : 'settings';
  const features = {
    settings: ['health', 'capabilities', 'settings_snapshot', 'update_setting'],
    logs: ['health', 'capabilities', 'read_dashcam_routes', 'read_dashcam_segments', 'read_dashcam_sources',
      'read_dashcam_file', 'read_dashcam_recent', 'mark_dashcam_recent', 'dashcam_thumbnail', 'dashcam_video', 'read_preferences', 'update_preferences'],
  }[page];
  const json = (value, status = 200) => new Response(JSON.stringify(value), {status, headers: {'Content-Type': 'application/json'}});
  const problem = (status, title) => json({type: 'about:blank', title, status}, status);
  const realFetch = window.fetch.bind(window);

  // The player's own choices. The page keeps them on its device; here each browser keeps them, with the HUD on at first.
  const preferences = (change = {}) => {
    const value = {web_language: '', web_sound_enabled: false, web_sound_volume: '1.00', vision_display_mode: 'normal', replay_hud_visible: true, replay_insights_tab: 'events'};
    try {
      Object.assign(value, JSON.parse(localStorage.getItem('carrot-ha-log-player') || '{}'), change);
      localStorage.setItem('carrot-ha-log-player', JSON.stringify(value));
    } catch { Object.assign(value, change); }
    return value;
  };

  window.fetch = async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : input, location.origin);
    if (url.pathname.startsWith('/carrot_ha_static/')) return realFetch(input, init);
    // HA checks a short-lived cookie for this path; the page itself never sends credentials.
    if (page === 'logs' && url.pathname.startsWith(LOGS)) return realFetch(input, {...init, credentials: 'same-origin'});
    if (url.pathname === '/api/v1/capabilities') return json({protocol_version: 1, server_build_id: 'home-assistant', supported_features: features});
    if (page === 'logs' && url.pathname === '/api/v1/web-settings') {
      return json(preferences(String(init.method).toUpperCase() === 'PATCH' ? JSON.parse(init.body) : undefined));
    }
    if (page === 'settings' && host) {
      if (url.pathname === '/api/v1/settings/snapshot') {
        try { return json(await host.snapshot()); } catch (error) { return problem(503, String(error?.message || error)); }
      }
      if (url.pathname === '/api/v1/settings/value' && String(init.method).toUpperCase() === 'PATCH') {
        const result = await host.save(JSON.parse(init.body));
        return result.status ? problem(result.status, result.title || 'rejected') : json(result);
      }
    }
    return problem(404, 'Not available in Home Assistant');
  };
  // No live device streams here; a socket to HA would only fail.
  window.WebSocket = class extends EventTarget {
    constructor() { super(); this.readyState = 3; setTimeout(() => { const e = new CloseEvent('close', {code: 1000}); this.onclose?.(e); this.dispatchEvent(e); }); }
    send() {} close() {}
  };

  try {
    if (host?.theme) localStorage.setItem('cw-device-theme-mode', host.theme);
    if (host?.locale) localStorage.setItem('cw-device-locale', host.locale);
  } catch {}
  history.replaceState(null, '', '/' + page);
  const style = document.createElement('style');
  // HA already has its own header and menu.
  style.textContent = ':root{--cw-navigation-appbar-height:0px!important;--_app-bottom-inset:0px!important}'
    + '.app-topbar,.app-rail,.app-bottomnav{display:none!important}.app-body{display:block!important}.app-main{margin:0!important}';
  document.head.append(style);
})();
