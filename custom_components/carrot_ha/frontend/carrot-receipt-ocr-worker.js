// 영수증 글자 읽기를 화면과 따로 실행해요. 같은 곳에서 읽으면 읽는 동안 화면이 멈춰요.
const ocr = import('./carrot-receipt-ocr.js' + self.location.search);
const aborts = new Map();
let queue = Promise.resolve();
ocr.then(m => m.onReceiptOcrLoad(state => postMessage({ type: 'state', state })));
self.onmessage = ({ data }) => {
  if (data.type === 'abort') { aborts.get(data.id)?.abort(); return; }
  const abort = new AbortController();
  aborts.set(data.id, abort);
  // 읽기는 한 번에 하나씩 해요.
  queue = queue.then(async () => {
    try {
      const m = await ocr;
      const value = data.type === 'load'
        ? void await m.preloadReceiptOcr(data.assetBase)
        : await m.readReceiptImage(data.image, data.assetBase, status => postMessage({ type: 'progress', id: data.id, status }), abort.signal);
      postMessage({ type: 'done', id: data.id, value });
    } catch (err) {
      postMessage({ type: 'done', id: data.id, error: String(err?.message || err) });
    } finally {
      aborts.delete(data.id);
      data.image?.close();
    }
  });
};
