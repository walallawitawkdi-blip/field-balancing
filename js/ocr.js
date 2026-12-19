// Reading the Acoem Falcon / OnePROD measurement screen from a photo, on the phone (no internet service).
// Pure functions on {w, h, data: RGBA Uint8ClampedArray} images so the same code runs in the browser and in tests.

const RGB_HSV = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === r) h = (60 * ((g - b) / d) + 360) % 360;
    else if (mx === g) h = 60 * ((b - r) / d) + 120;
    else h = 60 * ((r - g) / d) + 240;
  }
  return [h, mx ? d / mx : 0, mx / 255];
};

// Connected components of a mask (8-neighbour). Returns blobs with area, bbox, centroid.
function blobs(mask, w, h) {
  const lab = new Int32Array(w * h), out = [], stack = [];
  let id = 0;
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || lab[i]) continue;
    id++; let area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, sx = 0, sy = 0;
    stack.push(i); lab[i] = id;
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0;
      area++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx; if (mask[q] && !lab[q]) { lab[q] = id; stack.push(q); }
      }
    }
    out.push({ area, x0, y0, x1, y1, bw: x1 - x0 + 1, bh: y1 - y0 + 1, cx: sx / area, cy: sy / area });
  }
  return out;
}
function close1(mask, w, h) { // dilate then erode by 1 px: joins a disc cut by thin dashed lines
  const d = new Uint8Array(w * h), e = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0; for (let dy = -1; dy <= 1 && !v; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && mask[ny * w + nx]) { v = 1; break; } }
    d[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 1; for (let dy = -1; dy <= 1 && v; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h || !d[ny * w + nx]) { v = 0; break; } }
    e[y * w + x] = v;
  }
  return e;
}

// Find the yellow polar disc (always on the balancing screens) and the yellow "PT 1" bar under it.
// small: a downscaled image (about 320 px on the long side). Returns positions in small-image pixels.
export function findDisc(small) {
  const { w, h, data } = small, mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const [hu, s, v] = RGB_HSV(data[4 * i], data[4 * i + 1], data[4 * i + 2]);
    mask[i] = hu >= 36 && hu <= 78 && s >= 0.26 && v >= 0.38 ? 1 : 0;
  }
  const bl = blobs(close1(mask, w, h), w, h).filter(b => b.area >= 12);
  let disc = null, best = 0;
  for (const b of bl) {
    const sq = Math.min(b.bw, b.bh) / Math.max(b.bw, b.bh), fill = b.area / (b.bw * b.bh);
    if (sq < 0.6 || fill < 0.4 || fill > 0.95) continue;
    const score = b.area * sq;
    if (score > best) { best = score; disc = b; }
  }
  if (!disc) return null;
  const R = (disc.bw + disc.bh) / 4, cx = (disc.x0 + disc.x1) / 2, cy = (disc.y0 + disc.y1) / 2;
  // the bar: elongated, about 1.7 R from the centre, along one axis
  let bar = null, bs = 0;
  for (const b of bl) {
    if (b === disc) continue;
    const asp = Math.max(b.bw, b.bh) / Math.min(b.bw, b.bh), dx = (b.cx - cx) / R, dy = (b.cy - cy) / R, dist = Math.hypot(dx, dy);
    if (asp < 3 || dist < 1.2 || dist > 2.6 || b.area < 0.03 * disc.area) continue;
    const horiz = b.bw > b.bh, along = horiz ? Math.abs(dy) > 2 * Math.abs(dx) : Math.abs(dx) > 2 * Math.abs(dy);
    if (!along) continue;
    if (b.area > bs) { bs = b.area; bar = { dx, dy }; }
  }
  // rotation (quarter turns clockwise) that puts the bar under the disc
  let rot = null;
  if (bar) {
    if (Math.abs(bar.dy) > Math.abs(bar.dx)) rot = bar.dy > 0 ? 0 : 2;
    else rot = bar.dx < 0 ? 3 : 1;
  }
  return { cx, cy, R, rot };
}

// Quarter-turn rotation (k turns clockwise) of an RGBA or grey image.
export function rotate(img, k) {
  k = ((k % 4) + 4) % 4; if (!k) return img;
  const { w, h, data } = img, ch = img.ch || 4, W = k % 2 ? h : w, H = k % 2 ? w : h, out = new Uint8ClampedArray(W * H * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let X, Y;
    if (k === 1) { X = h - 1 - y; Y = x; } else if (k === 2) { X = w - 1 - x; Y = h - 1 - y; } else { X = y; Y = w - 1 - x; }
    const s = (y * w + x) * ch, d = (Y * W + X) * ch;
    for (let c = 0; c < ch; c++) out[d + c] = data[s + c];
  }
  return { w: W, h: H, data: out, ch };
}
// position of a point after the same rotation
export function rotPoint(x, y, w, h, k) {
  k = ((k % 4) + 4) % 4;
  if (k === 1) return [h - 1 - y, x]; if (k === 2) return [w - 1 - x, h - 1 - y]; if (k === 3) return [y, w - 1 - x]; return [x, y];
}

// Crop to grey with scaling: bilinear when enlarging, box-averaged when shrinking (less jagged digits).
export function cropGrey(img, box, W, H) {
  const { w, h, data } = img, ch = img.ch || 4, out = new Uint8ClampedArray(W * H);
  const sx = box.w / W, sy = box.h / H, nx = Math.max(1, Math.ceil(sx)), ny = Math.max(1, Math.ceil(sy));
  const grey = (xx, yy) => {
    const cx = Math.min(w - 1, Math.max(0, xx)), cy = Math.min(h - 1, Math.max(0, yy)), p = (cy * w + cx) * ch;
    return ch === 1 ? data[p] : 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  };
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    let acc = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const fx = box.x + (X + (i + 0.5) / nx) * sx - 0.5, fy = box.y + (Y + (j + 0.5) / ny) * sy - 0.5;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      acc += (grey(x0, y0) * (1 - tx) + grey(x0 + 1, y0) * tx) * (1 - ty) + (grey(x0, y0 + 1) * (1 - tx) + grey(x0 + 1, y0 + 1) * tx) * ty;
    }
    out[Y * W + X] = acc / (nx * ny);
  }
  return { w: W, h: H, data: out, ch: 1 };
}

// Colour crop (for keeping an upright picture of the screen), box-averaged when shrinking.
export function cropRGBA(img, box, W, H) {
  const { w, h, data } = img, out = new Uint8ClampedArray(W * H * 4);
  const sx = box.w / W, sy = box.h / H, nx = Math.max(1, Math.ceil(sx)), ny = Math.max(1, Math.ceil(sy));
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const xx = Math.min(w - 1, Math.max(0, Math.round(box.x + (X + (i + 0.5) / nx) * sx - 0.5)));
      const yy = Math.min(h - 1, Math.max(0, Math.round(box.y + (Y + (j + 0.5) / ny) * sy - 0.5)));
      const p = (yy * w + xx) * 4; r += data[p]; g += data[p + 1]; b += data[p + 2]; n++;
    }
    const q = (Y * W + X) * 4; out[q] = r / n; out[q + 1] = g / n; out[q + 2] = b / n; out[q + 3] = 255;
  }
  return { w: W, h: H, data: out, ch: 4 };
}

// Local (adaptive) threshold: dark text becomes black on white even with glare and shadows.
export function binarize(g, win, C, invert = false) {
  const { w, h, data } = g, I = new Float64Array((w + 1) * (h + 1)), out = new Uint8ClampedArray(w * h), r = win >> 1;
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += data[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), n = (y1 - y0) * (x1 - x0);
      const sum = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
      const v = data[y * w + x], m = sum / n;
      out[y * w + x] = (invert ? v > m + C : v < m - C) ? 0 : 255;
    }
  }
  return { w, h, data: out, ch: 1 };
}

// From a full-size photo (RGBA) and its downscaled copy: find the screen, turn it upright, and cut out
// the title bar (run name, measurement point) and the value table, cleaned for text reading.
// Returns null when no balancing screen (yellow polar disc) is found.
export const GEOM = { R: 160, left: 3.3, right: 2.7, tableStart: 1.4, bottom: 3.45 };
export function prepare(full, small, opt = {}) {
  const d = findDisc(small); if (!d) return null;
  const s = full.w / small.w, G = GEOM;
  const rot = opt.rot ?? d.rot ?? 0;
  const R = d.R * s;
  const [cx, cy] = rotPoint(d.cx * s, d.cy * s, full.w, full.h, rot);
  const up = rotate(full, rot);
  const cut = (y0, y1, x0 = -G.left, x1 = G.right, RR = G.R) => {
    const k = RR / R, box = { x: cx + x0 * R, y: cy + y0 * R, w: (x1 - x0) * R, h: (y1 - y0) * R };
    return cropGrey(up, box, Math.round(box.w * k), Math.round(box.h * k));
  };
  // Title bar: find its lower edge (white plot area starts below it) on the left part of the screen.
  const scan = cut(-2.7, -0.95, -3.0, -1.0, 100), rows = [];
  for (let y = 0; y < scan.h; y++) { let a = 0; for (let x = 0; x < scan.w; x++) a += scan.data[y * scan.w + x]; rows.push(a / scan.w); }
  const white = rows.slice(-12).sort((a, b) => a - b)[6];
  let edge = null;
  for (let y = scan.h - 13; y >= 4; y--) if (rows[y] < white - 45 && rows[y - 1] < white - 45 && rows[y - 3] < white - 45) { edge = y; break; }
  const edgeR = edge == null ? -1.45 : -2.7 + (edge + 1) / 100;   // in disc radii from the centre
  let title = cut(edgeR - 0.62, edgeR + 0.06, -3.25, 1.6, 300);
  let table = cut(G.tableStart, G.bottom, -G.left, G.right, opt.tableR || G.R);
  if (opt.tableMode === 'stretch') table = stretch(table);
  else if (opt.tableMode === 'med') table = stretch(median3(table));
  title = stretch(invert(title));   // white text on the dark bar -> dark on light
  // upright picture of the whole screen, to keep with the reading
  const screen = W => { const box = { x: cx - 4.3 * R, y: cy - 2.35 * R, w: 8.3 * R, h: 5.8 * R }; return cropRGBA(up, box, W, Math.round(W * box.h / box.w)); };
  return { title, table, cut, screen, info: { rot, guessed: d.rot == null, cx: G.left * (opt.tableR || G.R), R: opt.tableR || G.R, edge: edgeR } };
}
export function stretch(g) {
  const hist = new Uint32Array(256); for (const v of g.data) hist[v]++;
  const n = g.data.length; let lo = 0, hi = 255, acc = 0;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.01) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.02) { hi = i; break; } }
  const out = new Uint8ClampedArray(n), sc = 255 / Math.max(1, hi - lo);
  for (let i = 0; i < n; i++) out[i] = (g.data[i] - lo) * sc;
  return { ...g, data: out };
}
export function invert(g) { const out = new Uint8ClampedArray(g.data.length); for (let i = 0; i < out.length; i++) out[i] = 255 - g.data[i]; return { ...g, data: out }; }
export function blur3(g) {
  const { w, h, data } = g, out = new Uint8ClampedArray(w * h), K = [1, 2, 1];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy));
      a += data[yy * w + xx] * K[dx + 1] * K[dy + 1];
    }
    out[y * w + x] = a / 16;
  }
  return { ...g, data: out };
}
export function median3(g) {
  const { w, h, data } = g, out = new Uint8ClampedArray(w * h), a = new Array(9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let k = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy)); a[k++] = data[yy * w + xx]; }
    a.sort((p, q) => p - q); out[y * w + x] = a[4];
  }
  return { ...g, data: out };
}

// ---------- reading the text ----------
const NUM = /^-?\d{1,5}(?:\.\d{1,3})?$/;
function cleanNum(t) {
  let s = t.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/,/g, '.').replace(/[^\d.\-]/g, '');
  s = s.replace(/\.(?=.*\.)/g, '').replace(/^\./, '').replace(/\.$/, '');
  return NUM.test(s) ? s : null;
}
// The Falcon shows amplitude with 2-3 decimals, phase with 1, speed with 2. Put back a lost decimal point.
function withDot(s, kind) {
  if (s.includes('.')) return { v: parseFloat(s), fixed: false };
  if (kind === 'phase') return s.length >= 2 ? { v: parseFloat(s.slice(0, -1) + '.' + s.slice(-1)), fixed: true } : { v: parseFloat(s), fixed: false };
  if (kind === 'amp' && /^0\d{3}$/.test(s)) return { v: parseFloat('0.' + s.slice(1)), fixed: true };
  return s.length >= 3 ? { v: parseFloat(s.slice(0, -2) + '.' + s.slice(-2)), fixed: true } : { v: parseFloat(s), fixed: false };
}
const words = blocks => {
  const out = [];
  for (const b of blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || [])
    out.push({ text: w.text, conf: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 });
  return out;
};
export const wordsFromBlocks = words;

// Title bar: run name, screen type, measurement point (sensor direction) and time.
export function parseTitle(ws) {
  const t = ws.map(w => w.text).join(' ').replace(/\s+/g, ' ');
  const res = { text: t, run: null, screen: null, point: null, sensor: null, when: null };
  let m;
  if (/free\s*run/i.test(t)) res.run = { type: 'free' };
  else if ((m = t.match(/trial\s*run\s*(\d+)/i))) res.run = { type: 'trial', n: +m[1] };
  else if ((m = t.match(/trim\s*(?:run)?\s*(\d+)/i))) res.run = { type: 'trim', n: +m[1] };
  else if (/balanc\w*\s*weight/i.test(t)) res.run = { type: 'corr' };
  if ((m = t.match(/(measur|defin|comput|setup|summar|result)/i))) res.screen = { measur: 'measurement', defin: 'definition', comput: 'computation', setup: 'setup', summar: 'summary', result: 'result' }[m[1].toLowerCase()];
  else if (/\b(com|weight\s*:\s*c)/i.test(t) && !/meas/i.test(t)) res.screen = 'computation';
  // measurement point: the text before " - date", e.g. "B1-HVCC", "DUST B.VVCC" (VV is often read as W)
  if ((m = t.match(/([A-Za-z0-9][A-Za-z0-9 .\-_]{1,30}?)\s*[-–=~]?\s*\d{1,2}\/\d{1,2}\/\d{2,4}/))) {
    const name = m[1].trim().replace(/\s*[-–=~]$/, ''), last = name.split(/\s+/).pop().toUpperCase();
    res.point = name;
    if (/(HV|MV|HW|H)\s?[CO]\s?C$/.test(last) || /[-._ ]H$/.test(last) || last === 'H') res.sensor = 'H';
    else if (/(VV|VW|WV|W|V)\s?[CO]\s?C$/.test(last) || /[-._ ]V$/.test(last) || last === 'V') res.sensor = 'V';
  }
  if ((m = t.match(/(\d{2}\/\d{2}\/\d{4})\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*(AM|PM)?/i))) res.when = `${m[1]} ${m[2]}${m[3] ? ' ' + m[3].toUpperCase() : ''}`;
  return res;
}

// "49 66" -> "49.66": the small decimal point is often lost, splitting one value into two words.
function mergeSplitNumbers(ws) {
  const isNum = t => /^\d+(\.\d*)?$/.test(t) || /^\d*\.\d+$/.test(t);
  const out = [], sorted = ws.slice().sort((a, b) => a.x0 - b.x0), used = new Set();
  for (const a of sorted) {
    if (used.has(a)) continue;
    let cur = { ...a };
    for (;;) {
      const hh = cur.y1 - cur.y0, yc = (cur.y0 + cur.y1) / 2;
      const b = sorted.find(q => !used.has(q) && q !== a && q.x0 >= cur.x1 - 2 && q.x0 - cur.x1 < 1.1 * hh && Math.abs((q.y0 + q.y1) / 2 - yc) < 0.4 * hh && isNum(cur.text) && /^\.?\d{1,3}$/.test(q.text) && !(cur.text.includes('.') && !q.text.startsWith('.') && cur.text.split('.')[1].length >= 1 && q.x0 - cur.x1 > 0.3 * hh));
      if (!b) break;
      used.add(b);
      const joined = cur.text.includes('.') || b.text.startsWith('.') ? cur.text + b.text : cur.text + '.' + b.text;
      cur = { text: joined, conf: Math.min(cur.conf, b.conf) - 5, x0: cur.x0, y0: Math.min(cur.y0, b.y0), x1: b.x1, y1: Math.max(cur.y1, b.y1) };
    }
    out.push(cur);
  }
  return out;
}

// Value table: amplitude, phase and speed are stacked in one right-aligned column, units to their right.
export function parseTable(ws, info, dbg) {
  const R = info.R, cx = info.cx;
  const res = { amp: null, phase: null, speed: null, speedUnit: 'Hz', ampUnit: null, check: [], conf: {}, markers: 0 };
  const nums = [], units = [];
  ws = mergeSplitNumbers(ws);
  for (const w of ws) {
    const yc = (w.y0 + w.y1) / 2;
    if (/mm\/?s|in\/?s|um|µm/i.test(w.text)) units.push({ k: 'amp', yc, x0: w.x0, u: w.text });
    else if (/\/?360|°|deg/i.test(w.text) && !/\d{3,}\.\d/.test(w.text)) units.push({ k: 'phase', yc, x0: w.x0 });
    else if (/^(hz|rpm|cpm)$/i.test(w.text.replace(/[^a-z]/gi, ''))) units.push({ k: 'speed', yc, x0: w.x0, u: w.text });
    const s = cleanNum(w.text);
    if (s != null && w.x1 > cx + 0.4 * R && w.x1 < cx + 1.9 * R) nums.push({ s, yc, w });
  }
  const kindsSeen = new Set(units.map(u => u.k));
  for (const w of ws) { if (/mpl|tude/i.test(w.text)) kindsSeen.add('amp'); if (/hase/i.test(w.text)) kindsSeen.add('phase'); if (/peed/i.test(w.text)) kindsSeen.add('speed'); }
  res.markers = kindsSeen.size;
  nums.sort((a, b) => a.yc - b.yc);
  if (dbg) dbg.push(ws.filter(w => /\d/.test(w.text)).map(w => `${w.text}@${Math.round(w.x0)}-${Math.round(w.x1)},${Math.round((w.y0 + w.y1) / 2)}`).join(' '));
  const order = ['amp', 'phase', 'speed'], got = {};
  // 1) a number on the same row as a unit
  for (const u of units) {
    const near = nums.filter(n => !n.used && n.w.x1 <= u.x0 + 10 && Math.abs(n.yc - u.yc) < 0.25 * R).sort((a, b) => Math.abs(a.yc - u.yc) - Math.abs(b.yc - u.yc))[0];
    if (near && !got[u.k]) { got[u.k] = near; near.used = true; if (u.k === 'speed' && /rpm|cpm/i.test(u.u)) res.speedUnit = 'rpm'; if (u.k === 'amp') res.ampUnit = u.u; }
  }
  // 2) the rest by order in the column
  const rest = nums.filter(n => !n.used);
  for (const k of order) {
    if (got[k] || !rest.length) continue;
    const above = order.slice(0, order.indexOf(k)).map(q => got[q]).filter(Boolean).map(n => n.yc);
    const below = order.slice(order.indexOf(k) + 1).map(q => got[q]).filter(Boolean).map(n => n.yc);
    const lo = above.length ? Math.max(...above) : -1e9, hi = below.length ? Math.min(...below) : 1e9;
    const i = rest.findIndex(n => n.yc > lo && n.yc < hi);
    if (i >= 0) { got[k] = rest[i]; rest.splice(i, 1); }
  }
  res.pos = {}; res.raw = {};
  for (const k of order) {
    const n = got[k]; if (!n) continue;
    const { v, fixed } = withDot(n.s, k);
    res[k] = v; res.raw[k] = n.s; res.conf[k] = n.w.conf; if (fixed || n.w.conf < 70) res.check.push(k);
    res.pos[k] = { yc: n.yc, x1: n.w.x1, h: n.w.y1 - n.w.y0 };
  }
  if (res.phase != null && (res.phase < 0 || res.phase >= 360.05)) { res.phase = null; }
  if (res.amp != null && (res.amp < 0 || res.amp > 500)) res.amp = null;
  if (res.speed != null) {
    if (res.speedUnit === 'rpm') res.speed = res.speed / 60;
    if (res.speed <= 0.5 || res.speed > 1000) res.speed = null;
  }
  return res;
}

// ---------- the whole reading ----------
const FORMAT = { amp: /^\d{1,3}\.\d{2,3}$/, phase: /^\d{1,3}\.\d$/, speed: /^\d{1,4}\.\d{2}$/ };
const ROW = 0.36; // value rows are about 0.36 disc radii apart
function cellText(ws) {
  const t = ws.map(w => w.text).join('').replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/,/g, '.').replace(/[^\d.]/g, '');
  const m = t.match(/\d+\.\d+/); return m ? m[0] : (t.replace(/\./g, '') || null);
}
// ocr(greyImage, {psm, digits}) -> Promise<words>. Returns what was read and what needs checking.
export async function analyze(full, small, ocr, progress = () => {}) {
  const prep = prepare(full, small);
  if (!prep) return { ok: false, reason: 'no-screen' };
  progress(0.15);
  const T = parseTitle(await ocr(prep.title, { psm: 6 }));
  if (T.screen && T.screen !== 'measurement') return { ok: false, reason: 'not-measurement', title: T };
  progress(0.4);
  const V = parseTable(await ocr(prep.table, { psm: 11 }), prep.info);
  progress(0.6);
  const { R, cx } = prep.info, G = GEOM, kinds = ['amp', 'phase', 'speed'];
  // where each value should be: found rows, or rows inferred from their neighbours
  const found = kinds.filter(k => V.pos[k]);
  if (!found.length) return { ok: false, reason: 'no-values', title: T };
  const x1s = found.map(k => V.pos[k].x1).sort((a, b) => a - b), xr = x1s[x1s.length >> 1];
  const yOf = k => {
    if (V.pos[k]) return V.pos[k].yc;
    const i = kinds.indexOf(k), ref = found.map(q => ({ q, d: kinds.indexOf(q) - i })).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
    return V.pos[ref.q].yc - ref.d * ROW * R;
  };
  const out = { ok: true, title: T, values: {}, check: [], speedUnit: V.speedUnit, markers: V.markers };
  for (let i = 0; i < 3; i++) {
    const k = kinds[i], yc = yOf(k) / R + G.tableStart, xRight = (V.pos[k]?.x1 ?? xr) / R - G.left;
    // vote: the first reading plus close crops at three sizes (Tesseract reads best at about 20-25 px digits)
    const votes = [];
    if (V.raw[k] != null) votes.push(V.raw[k]);
    for (const RR of [155, 185]) {
      const base = prep.cut(yc - 0.17, yc + 0.17, xRight - 0.8, xRight + 0.1, RR);
      for (const cell of [stretch(median3(base)), stretch(blur3(base))]) {   // remove specks and scratches two ways
        const b = cellText(await ocr(cell, { psm: 7, digits: true }));
        if (b != null) votes.push(b);
      }
    }
    const valid = votes.filter(v => FORMAT[k].test(v)), tally = {};
    for (const v of valid) tally[v] = (tally[v] || 0) + 1;
    const ranked = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    let pick = null, sure = false;
    if (ranked.length) { pick = ranked[0][0]; sure = ranked[0][1] >= 2 && (ranked.length === 1 || ranked[0][1] >= ranked[1][1] + 3); }
    else if (votes.length) pick = String(withDot(votes[0], k).v);
    let v = pick != null ? parseFloat(pick) : null;
    if (k === 'phase' && v != null && (v < 0 || v >= 360.05)) v = null;
    if (k === 'speed' && v != null && V.speedUnit === 'rpm') v = v / 60;
    out.values[k] = v; out.votes = out.votes || {}; out.votes[k] = votes;
    if (v == null || !sure) out.check.push(k);
    progress(0.6 + 0.13 * (i + 1));
  }
  // a measurement screen always shows amplitude and phase; anything less is another screen or an unreadable photo
  if (out.values.amp == null || out.values.phase == null) return { ok: false, reason: T.screen === 'measurement' ? 'no-values' : 'not-read', title: T };
  out.screen = prep.screen;
  return out;
}
