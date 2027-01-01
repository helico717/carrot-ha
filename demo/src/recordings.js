// Parked recordings that exist only in this page.
const GB = 1e9, wait = ms => new Promise(r => setTimeout(r, ms));
export function createRecordings(now) {
  const LOCAL = '/media/carrot_ha/parking_recordings', NAS = '/media/NAS/parking', at = (days, h, m) => { const d = new Date(now() - days * 864e5), day = new Date(d.getTime() + 9 * 36e5).toISOString().slice(0, 10); return new Date(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+09:00`); };
  const clip = (start, seconds, extra = {}) => ({id: 'rec_' + start.getTime(), started_at: start.toISOString(), ended_at: new Date(start.getTime() + seconds * 1000).toISOString(), duration_s: seconds, size_bytes: Math.round(seconds * 150e3), root_path: LOCAL, end_reason: 'manual', locked: false, gaps: [],
    segments: Array.from({length: Math.ceil(seconds / 600)}, (_, i) => ({index: i, duration_s: Math.min(600, seconds - i * 600), has_wide: true, has_driver: true})), ...extra});
  const s = {status: 'idle', session: null, move: null, settings: {preset_seconds: 14400, storage_target: 'local', local_path: LOCAL, nas_path: NAS, fifo_enabled: true, fifo_limit_gb: 64},
    clips: [clip(at(0, 13, 20), 5400), clip(at(0, 8, 42), 12600, {locked: true, end_reason: 'driving'}), clip(at(1, 19, 4), 41400, {end_reason: 'limit_reached', gaps: [{at_s: 5400, duration_s: 24}]}), clip(at(2, 18, 2), 9000, {root_path: NAS}), clip(at(4, 9, 15), 3000, {root_path: NAS})]};
  const folders = {[LOCAL]: [], '/media': ['carrot_ha'], '/media/carrot_ha': ['parking_recordings'], '/media/NAS': ['parking', 'photos'], [NAS]: [], '/media/NAS/photos': []}, kind = p => p?.startsWith('/media/NAS') ? 'nas' : 'local';
  const roots = {local: [{name: '미디어', path: '/media', free_bytes: 41 * GB}], nas: [{name: 'NAS', path: '/media/NAS', server: 'nas.local', share: '/volume1/carrot', free_bytes: 2100 * GB}]}, current = () => s.settings[s.settings.storage_target + '_path'];
  const fail = text => { throw {body: {message: text, error: text}, message: text}; };
  const view = driving => structuredClone({status: s.status, camera_ready: !driving, active_session: s.session && {...s.session, elapsed_s: Math.round((now() - s.session.from) / 1000), size_bytes: Math.round((now() - s.session.from) * 150), last_flush_ago_s: 1, reconnect_elapsed_s: 0, gaps: 0},
    settings: s.settings, current_root: current(), move: s.move, storage: {local: {available: true, free_bytes: 41 * GB, total_bytes: 64 * GB}, nas: {available: true, free_bytes: 2100 * GB, total_bytes: 8000 * GB}}, clips: s.clips.map(c => ({...c, storage: kind(c.root_path)}))});
  return {async call(method, sub, body, driving) {
    const [path, query] = sub.split('?'), q = new URLSearchParams(query); await wait(120);
    if (path === '/start') { s.status = 'recording'; s.session = {id: 'rec_now', from: now(), preset_seconds: body?.preset_seconds || s.settings.preset_seconds}; }
    else if (path === '/stop') { if (s.session) s.clips.unshift(clip(new Date(s.session.from), Math.max(5, Math.round((now() - s.session.from) / 1000)))); s.status = 'idle'; s.session = null; }
    else if (path === '/settings') { Object.assign(s.settings, body); return {ok: true, state: view(driving)}; }
    else if (path === '/storage/roots') return {roots: roots[q.get('target') || 'local']};
    else if (path === '/storage/discover') { await wait(700); return {found: [{name: 'NAS', host: 'nas.local', model: 'NAS'}]}; }
    else if (path === '/storage/browse') { const p = q.get('path'), root = [...roots.local, ...roots.nas].find(r => p === r.path || p.startsWith(r.path + '/')); if (!folders[p] || !root) fail('폴더를 찾을 수 없습니다.'); let acc = root.path; return {path: p, crumbs: [{name: root.name, path: root.path}, ...p.slice(root.path.length).split('/').filter(Boolean).map(n => ({name: n, path: acc += '/' + n}))], dirs: folders[p].map(n => ({name: n, path: p + '/' + n}))}; }
    else if (path === '/storage/mkdir') { const p = body.path + '/' + body.name; if (folders[p]) fail('같은 이름의 폴더가 있습니다.'); folders[body.path].push(body.name); folders[p] = []; return {path: p}; }
    else if (path === '/storage/mount') fail('데모에서는 NAS를 연결하지 않습니다.');
    else if (path === '/move') { if (body?.action) s.move = null; else { const ids = body?.clip_ids || [], total = s.clips.filter(c => ids.includes(c.id)).reduce((n, c) => n + c.size_bytes, 0); s.move = {state: 'running', target_path: current(), target_storage: kind(current()), total: ids.length, done: 0, failed: [], total_bytes: total, done_bytes: 0, current: ids[0], error: ''}; const m = s.move; (async () => { for (let i = 1; i <= 10 && s.move === m; i++) { await wait(400); m.done_bytes = total * i / 10; } if (s.move !== m) return; for (const c of s.clips) if (ids.includes(c.id)) c.root_path = current(); Object.assign(m, {done: ids.length, current: null, state: 'done'}); })(); } }
    else { const m = /^\/clips\/([^/]+)(\/lock)?$/.exec(path); if (m) { const c = s.clips.find(x => x.id === decodeURIComponent(m[1])); if (m[2]) { c.locked = body && 'locked' in body ? !!body.locked : !c.locked; return {id: c.id, locked: c.locked}; } if (method === 'DELETE') s.clips = s.clips.filter(x => x !== c); } }
    return view(driving);
  }};
}
