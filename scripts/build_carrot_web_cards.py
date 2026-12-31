"""Copy the Modern Carrot Web pages used by the HA cards out of an openpilot checkout.

  python scripts/build_carrot_web_cards.py ../openpilot

The page code stays as openpilot ships it, except for four literal changes HA needs:
the asset address, the session cookie on worker requests, the address of the stored drive logs, and the request time limit
(a value is confirmed by the car through the receiver, which takes longer than 5 s).
Run it again after Carrot Web is updated; it stops if one of the changes no longer fits.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'custom_components/carrot_ha/frontend/carrot_web_modern'
STATIC = '/carrot_ha_static/carrot_web_modern'
LOGS = '/api/carrot_ha/v1/carrot_web/logs/'


def main(checkout):
    package = Path(checkout) / 'openpilot/selfdrive/carrot/web_prebuilt/aarch64/package'
    source = package / 'static'
    html = (source / 'index.html').read_text('utf8')
    entry = re.search(r'src="/assets/(index-[\w-]+\.js)"', html).group(1)
    first = [entry, *re.findall(r'href="/assets/([\w.-]+)"', html)]
    # Follow references from the entry files; leave out what only the hidden pages use.
    skip = re.compile(r'^jsQR|^terminal-|^qrcode|^photo-|^workspace-')
    wanted, queue = {}, list(first)
    while queue:
        name = queue.pop()
        if name in wanted or skip.search(name):
            continue
        data = (source / 'assets' / name).read_bytes()
        if name.endswith(('.js', '.css')):
            text = data.decode('utf8')
            queue += [ref for ref in re.findall(r'(?:/assets/|\./)([\w.-]+\.(?:js|css|woff2|svg|wasm|ttf))', text)
                      if (source / 'assets' / ref).is_file()]
            text = text.replace('/api/v1/logs/', LOGS).replace('/assets/', STATIC + '/assets/')
            wanted[name] = text
        else:
            wanted[name] = data
    owner = next(name for name in wanted if name.startswith('owner-') and name.endswith('.js'))
    if len(re.findall(r'\bep=5e3\b', wanted[owner])) != 1:
        raise SystemExit('The request time limit was not found: check the new Carrot Web build')
    wanted[owner] = re.sub(r'\bep=5e3\b', 'ep=12e4', wanted[owner])
    # Workers fetch on their own, outside the bridge, and HA needs the session cookie.
    for name in [name for name in wanted if '.worker-' in name]:
        if 'credentials:`omit`' not in wanted[name]:
            raise SystemExit(f'{name}: the request options were not found: check the new Carrot Web build')
        wanted[name] = wanted[name].replace('credentials:`omit`', 'credentials:`same-origin`')
    if LOGS not in wanted[entry]:
        raise SystemExit('The drive log address was not found: check the new Carrot Web build')

    (OUT / 'assets').mkdir(parents=True, exist_ok=True)
    for old in (OUT / 'assets').iterdir():
        if old.name not in wanted:
            old.unlink()
    for name, data in wanted.items():
        (OUT / 'assets' / name).write_bytes(data.encode('utf8') if isinstance(data, str) else data)
    html = re.sub(r'\s*<script id="carrotAssetManifest".*?</script>', '', html, flags=re.S)
    html = html.replace('/assets/', STATIC + '/assets/')
    bridge = hashlib.sha256((OUT / 'ha-bridge.js').read_bytes().replace(b'\r\n', b'\n')).hexdigest()[:8]
    html = html.replace('<script type="module"', f'<script src="{STATIC}/ha-bridge.js?v={bridge}"></script>\n    <script type="module"', 1)
    (OUT / 'index.html').write_text(html, 'utf8', newline='\n')
    manifest = json.loads((package / 'manifest.json').read_text('utf8'))
    (OUT / 'SOURCE.json').write_text(json.dumps({'source': 'openpilot web_prebuilt/aarch64/package/static',
        'build': manifest.get('server_build_id') or manifest.get('build_id') or entry}, indent=2) + '\n', 'utf8', newline='\n')
    print(f'{len(wanted)} files, {sum(len(d) for d in wanted.values()) / 1e6:.1f} MB')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / 'openpilot')
