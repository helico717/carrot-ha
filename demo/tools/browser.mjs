// A small headless Chrome driver without any package. CHROME can name another browser.
import {spawn} from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = {html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', wasm: 'application/wasm'};
export function serve(root, base = '/') {
  const server = http.createServer((q, r) => {
    const url = decodeURIComponent(q.url.split('?')[0]); let file = path.join(root, url.startsWith(base) ? url.slice(base.length) : '\0'.slice(1) + '__none'); if (url.endsWith('/')) file = path.join(file, 'index.html');
    let data; try { data = fs.readFileSync(file); } catch { r.writeHead(404); return r.end(); }
    const head = {'Content-Type': TYPES[file.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes'}, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
    if (m) { const from = +m[1], to = m[2] ? +m[2] : data.length - 1; r.writeHead(206, {...head, 'Content-Range': `bytes ${from}-${to}/${data.length}`, 'Content-Length': to - from + 1}); return r.end(data.subarray(from, to + 1)); }
    r.writeHead(200, {...head, 'Content-Length': data.length}); r.end(data);
  });
  return new Promise(done => server.listen(0, '127.0.0.1', () => done({url: `http://127.0.0.1:${server.address().port}${base}`, close: () => server.close()})));
}
export async function launch(flags = []) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'carrot-demo-')), file = process.env.CHROME || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
  const chrome = spawn(file, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...flags, 'about:blank'], {stdio: 'ignore'});
  let port; for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} } if (!port) throw Error('Chrome did not start');
  const api = `http://127.0.0.1:${port}/json`;
  const open = async (url, {width = 1280, height = 800, scale = 1, mobile = false} = {}) => {
    const target = await (await fetch(api + '/new?about:blank', {method: 'PUT'})).json(), ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
    let id = 0; const wait = new Map(), on = {}, errors = [];
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else { on[m.method]?.(m.params);
      if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push('오류 ' + (d.exception?.description || d.text).slice(0, 400)); }
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('콘솔 ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300));
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push('로그 ' + m.params.entry.text.slice(0, 200) + ' ' + (m.params.entry.url || ''));
      if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', {accept: false}); } };
    const send = (method, params = {}) => new Promise(r => { const n = ++id; wait.set(n, m => r(m.result ?? {error: m.error})); ws.send(JSON.stringify({id: n, method, params})); });
    await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable'].map(m => send(m)));
    await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: scale, mobile}); if (mobile) await send('Emulation.setTouchEmulationEnabled', {enabled: true});
    if (url) await send('Page.navigate', {url});
    const run = async code => { const r = await send('Runtime.evaluate', {expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true}); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
    const until = async (code, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await run(`return !!(${code})`)) return true; } catch {} await sleep(100); } throw Error('시간 초과: ' + code.slice(0, 120)); };
    const shot = async (format = 'png', quality, clip) => Buffer.from((await send('Page.captureScreenshot', {format, ...(quality ? {quality} : {}), ...(clip ? {clip: {...clip, scale: 1}} : {})})).data, 'base64');
    return {send, run, until, shot, errors, on, close: () => send('Page.close')};
  };
  return {open, close: async () => { chrome.kill(); await sleep(300); try { fs.rmSync(profile, {recursive: true, force: true, maxRetries: 5}); } catch {} }};
}
