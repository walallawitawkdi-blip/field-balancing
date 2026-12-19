// Photo reading in the browser: decode the photo, run the on-phone text reader (Tesseract), keep a copy of the photo.
import { analyze, findDisc } from './ocr.js';

const BASE = new URL('../vendor/tesseract/', import.meta.url).href;
let workerP = null, busy = Promise.resolve();

// The reader (about 7 MB) is downloaded the first time only, then kept on the phone.
function getWorker(onStatus) {
  if (!workerP) {
    workerP = (async () => {
      const T = (await import('../vendor/tesseract/tesseract.esm.min.js')).default;
      return T.createWorker('eng', 1, {
        workerPath: BASE + 'worker.min.js',
        workerBlobURL: false,   // a normal worker, so the offline cache also serves the reader files
        corePath: BASE + 'core/',
        langPath: BASE + 'lang/',
        gzip: true,
        cacheMethod: 'write',
        logger: m => { if (m && m.status && !/recogniz/i.test(m.status)) onStatus?.(m.status, m.progress); },
      });
    })().catch(e => { workerP = null; throw e; });
  }
  return workerP;
}

function toCanvas(g) {
  const c = document.createElement('canvas'); c.width = g.w; c.height = g.h;
  const ctx = c.getContext('2d'), id = ctx.createImageData(g.w, g.h), d = id.data;
  for (let i = 0; i < g.data.length; i++) { const v = g.data[i]; d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v; d[4 * i + 3] = 255; }
  ctx.putImageData(id, 0, 0);
  return c;
}
function draw(bmp, max) {
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bmp, 0, 0, w, h);
  return { c, img: { w, h, data: ctx.getImageData(0, 0, w, h).data, ch: 4 } };
}

// Read one photo. onProgress(fraction, text). Returns analyze() result plus a JPEG copy of the photo.
export async function readPhoto(file, onProgress = () => {}) {
  const run = async () => {
    onProgress(0.02, 'Opening photo…');
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const small = draw(bmp, 320).img;
    // far-away photo (small screen in the picture): use more pixels
    const d = findDisc(small), rPx = d ? d.R * Math.max(bmp.width, bmp.height) / 320 : 0;
    const max = d && rPx * (2000 / Math.max(bmp.width, bmp.height)) < 110 ? 3200 : 2000;
    const big = draw(bmp, max);
    bmp.close?.();
    const worker = await getWorker((status, p) => onProgress(0.05 + 0.05 * (p || 0), /load/i.test(status) ? 'Getting the photo reader ready (first time only, about 7 MB)…' : 'Starting the photo reader…'));
    const ocr = async (g, o) => {
      await worker.setParameters({ tessedit_pageseg_mode: String(o.psm), tessedit_char_whitelist: o.digits ? '0123456789.' : '' });
      const r = await worker.recognize(toCanvas(g), {}, { blocks: true });
      const out = [];
      for (const b of r.data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || [])
        out.push({ text: w.text, conf: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 });
      return out;
    };
    const res = await analyze(big.img, small, ocr, p => onProgress(0.1 + 0.9 * p, 'Reading values…'));
    if (!res.ok) return res;
    // keep an upright picture of the screen with the reading, so the values can be checked later
    const pic = res.screen(1100), c = document.createElement('canvas'); c.width = pic.w; c.height = pic.h;
    c.getContext('2d').putImageData(new ImageData(pic.data, pic.w, pic.h), 0, 0);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
    delete res.screen;
    return { ...res, blob };
  };
  // one photo at a time through the single reader
  const p = busy.then(run, run);
  busy = p.catch(() => {});
  return p;
}

// ---------- photo store (IndexedDB, on this phone only) ----------
const DB = 'fieldBalancingPhotos';
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction('photos', mode), st = t.objectStore('photos'), out = fn(st);
    t.oncomplete = () => { d.close(); res(out && out.result !== undefined ? out.result : out); };
    t.onerror = () => { d.close(); rej(t.error); };
  });
}
export async function savePhoto(blob) {
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await tx('readwrite', st => st.put(blob, id));
  return id;
}
export async function photoURL(id) {
  const blob = await tx('readonly', st => st.get(id));
  return blob ? URL.createObjectURL(blob) : null;
}
export async function deletePhotos(ids) {
  ids = (ids || []).filter(Boolean); if (!ids.length) return;
  try { await tx('readwrite', st => { ids.forEach(id => st.delete(id)); }); } catch (e) { /* not important */ }
}
