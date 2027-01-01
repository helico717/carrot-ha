// H.264 with the browser's encoder, in a plain MP4 whose index is at the front (so it can be seeked while it loads).
const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], u16 = n => [n >>> 8 & 255, n & 255], str = s => [...s].map(c => c.charCodeAt(0)), zero = n => Array(n).fill(0);
const join = parts => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const box = (type, ...body) => { const b = join(body.map(x => x instanceof Uint8Array ? x : Uint8Array.from(x))); return join([Uint8Array.from([...u32(b.length + 8), ...str(type)]), b]); };
const MATRIX = [1, 0, 0, 0, 1, 0, 0, 0, 0x4000].flatMap((v, i) => i === 8 ? u32(0x40000000) : v ? u32(0x10000) : u32(0));
export async function encode({width, height, fps, seconds, bitrate, draw}) {
  const chunks = []; let description, failed;
  const encoder = new VideoEncoder({output: (c, meta) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); chunks.push({d, key: c.type === 'key'}); if (meta?.decoderConfig?.description) description = new Uint8Array(meta.decoderConfig.description); }, error: e => { failed = e; }});
  encoder.configure({codec: 'avc1.42e01f', width, height, bitrate, framerate: fps, latencyMode: 'realtime', avc: {format: 'avc'}});
  const count = Math.round(seconds * fps);
  for (let i = 0; i < count; i++) { const source = draw(i / fps), frame = new VideoFrame(source, {timestamp: Math.round(i / fps * 1e6), duration: Math.round(1e6 / fps)}); encoder.encode(frame, {keyFrame: i % (fps * 2) === 0}); frame.close(); if (failed) throw failed; while (encoder.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 2)); }
  await encoder.flush(); if (failed) throw failed; const n = chunks.length, step = 1000;
  const stbl = offset => box('stbl',
    box('stsd', u32(0), u32(1), box('avc1', zero(6), u16(1), zero(16), u16(width), u16(height), u32(0x480000), u32(0x480000), u32(0), u16(1), zero(32), u16(24), u16(0xffff), box('avcC', description))),
    box('stts', u32(0), u32(1), u32(n), u32(step)), box('stss', u32(0), u32(chunks.filter(c => c.key).length), chunks.flatMap((c, i) => c.key ? u32(i + 1) : [])),
    box('stsc', u32(0), u32(1), u32(1), u32(n), u32(1)), box('stsz', u32(0), u32(0), u32(n), chunks.flatMap(c => u32(c.d.length))), box('stco', u32(0), u32(1), u32(offset)));
  const scale = fps * step, length = n * step, moov = offset => box('moov', box('mvhd', u32(0), u32(0), u32(0), u32(scale), u32(length), u32(0x10000), u16(0x100), zero(10), MATRIX, zero(24), u32(2)),
    box('trak', box('tkhd', u32(3), u32(0), u32(0), u32(1), u32(0), u32(length), zero(16), MATRIX, u32(width << 16), u32(height << 16)),
      box('mdia', box('mdhd', u32(0), u32(0), u32(0), u32(scale), u32(length), u16(0x55c4), u16(0)), box('hdlr', u32(0), u32(0), str('vide'), zero(12), str('video\0')),
        box('minf', box('vmhd', u32(1), zero(8)), box('dinf', box('dref', u32(0), u32(1), box('url ', u32(1)))), stbl(offset)))));
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), head = ftyp.length + moov(0).length;
  return join([ftyp, moov(head + 8), box('mdat', ...chunks.map(c => c.d))]);
}
