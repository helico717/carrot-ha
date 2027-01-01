// Puts the demo and the real screens in one folder that any plain web server can show.
// Usage: node demo/build.mjs [folder] [address prefix]   e.g. node demo/build.mjs .preview/demo-site /carrot-ha/
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
export function build(out, base = '/') {
  const here = path.dirname(fileURLToPath(import.meta.url)), front = path.join(here, '../custom_components/carrot_ha/frontend');
  if (fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(path.join(out, '.carrot-demo'))) throw Error(out + ' is not a demo folder');
  fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(out, {recursive: true}); fs.writeFileSync(path.join(out, '.carrot-demo'), ''); fs.writeFileSync(path.join(out, '.nojekyll'), '');
  const skip = /(-classic\.js|paddleocr|tesseract|hls\.min\.js| 2\.js)$/, text = /\.(js|html|css)$/;
  const copy = (from, to) => { for (const e of fs.readdirSync(from, {withFileTypes: true})) { const a = path.join(from, e.name), b = path.join(to, e.name); if (skip.test(e.name)) continue; if (e.isDirectory()) copy(a, b); else { fs.mkdirSync(to, {recursive: true}); if (text.test(e.name)) fs.writeFileSync(b, fs.readFileSync(a, 'utf8').replaceAll('/carrot_ha_static/', base + 'fe/')); else fs.copyFileSync(a, b); } } };
  copy(front, path.join(out, 'fe')); for (const d of ['src', 'media']) copy(path.join(here, d), path.join(out, d)); fs.copyFileSync(path.join(here, 'index.html'), path.join(out, 'index.html'));
  const assets = path.join(out, 'fe/carrot_web_modern/assets'), logs = '/api/carrot_ha/v1/carrot_web/logs/';
  for (const name of fs.readdirSync(assets)) if (name.endsWith('.js')) { const file = path.join(assets, name), s = fs.readFileSync(file, 'utf8'); fs.writeFileSync(file, s.replaceAll(logs + 'thumbnail/{segment}', base + 'media/drive.jpg?of={segment}').replaceAll(logs + 'preview/{segment}', base + 'media/drive.jpg?of={segment}').replaceAll(logs + 'segments/{segment}/video', base + 'media/drive.mp4?of={segment}')); }
  // The log page runs in its own frame: its requests go to the demo, and its pictures and videos are the demo's files.
  const page = path.join(out, 'fe/carrot_web_modern/index.html'); fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace('<script src=', '<script>if(parent.demoFetch)window.fetch=(a,b)=>parent.demoFetch(a instanceof Request?a:new URL(a,location.href).href,b)</script>\n    <script src='));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { build(path.resolve(process.argv[2] || '.preview/demo-site'), process.argv[3] || '/'); console.log('ok'); }
