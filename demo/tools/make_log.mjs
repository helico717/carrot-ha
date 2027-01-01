// The made-up minute as the log file the log page reads, written by the integration's own converter (needs Python).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import {execFileSync} from 'node:child_process'; import {fileURLToPath} from 'node:url';
import {hud, vehicle} from '../src/drive.js';
const here = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carrot-log-'));
for (const [name, value] of Object.entries({hud: hud(), pt: vehicle(), info: {started_ms: Date.parse('2026-12-23T16:10:00+09:00'), route: Array.from({length: 31}, (_, i) => [i * 2, 37.56, 126.97, 60])}})) fs.writeFileSync(path.join(dir, name + '.json.gz'), zlib.gzipSync(JSON.stringify(value)));
const script = `import importlib.util,sys\nfrom pathlib import Path\ns=importlib.util.spec_from_file_location('weblog',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);m.zstd=None\nm.write(Path(sys.argv[2]),0,Path(sys.argv[2])/'drive.raw')`;
execFileSync(process.env.PYTHON || 'python', ['-c', script, path.join(here, '../../custom_components/carrot_ha/replay/weblog.py'), dir], {stdio: 'inherit'});
const out = zlib.zstdCompressSync(fs.readFileSync(path.join(dir, 'drive.raw')), {params: {[zlib.constants.ZSTD_c_compressionLevel]: 15}}); fs.writeFileSync(path.join(here, '../media/drive.qlog'), out); fs.rmSync(dir, {recursive: true}); console.log('drive.qlog', Math.round(out.length / 1024) + 'KB');
