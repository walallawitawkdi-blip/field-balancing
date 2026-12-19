// Field balancing maths: complex vectors, angle conventions, multi-run least-squares fit.
// A vibration reading or a weight is a complex number [re, im] in the analyzer's phase frame.

export const RAD = Math.PI / 180;
export const Z = [0, 0];
export const C = (a, p) => [a * Math.cos(p * RAD), a * Math.sin(p * RAD)];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const neg = a => [-a[0], -a[1]];
export const scl = (a, k) => [a[0] * k, a[1] * k];
export const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
export const cj = a => [a[0], -a[1]];
export const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
export const mag = a => Math.hypot(a[0], a[1]);
export const n360 = x => ((x % 360) + 360) % 360;
export const ang = a => n360(Math.atan2(a[1], a[0]) / RAD);
export const angDiff = (a, b) => Math.abs(n360(a - b + 180) - 180); // smallest difference, 0..180
export const num = x => { if (x === '' || x == null) return null; const v = parseFloat(String(x).replace(',', '.')); return Number.isFinite(v) ? v : null; };

// ---------- angle conventions ----------
// conv: +1 = Acoem/OnePROD (a weight moved by +1 position moves the reading by +1 position-angle), -1 = opposite.
// num: +1 = vanes numbered with rotation, -1 = against rotation.
// scr: +1 = rotation looks clockwise on screen (rotation set as seen from the motor side, flipped when viewing from the fan side).
export function geom(cfg) {
  const N = Math.max(2, Math.round(num(cfg.vanes) || 10));
  const STEP = 360 / N;
  const conv = cfg.conv === 'opp' ? -1 : 1;
  const nm = cfg.num === 'against' ? -1 : 1;
  const scr = ((cfg.rot !== 'ccw') !== (cfg.side === 'fan')) ? 1 : -1;
  return {
    N, STEP, conv, num: nm, scr,
    wv: (m, v) => C(m, conv * nm * v * STEP),               // weight vector in phase frame
    vaneOfPhase: th => n360(conv * nm * th) / STEP,         // phase-frame angle -> vane position
    screenOfVane: v => scr * nm * v * STEP,                  // vane -> screen angle (0 = top, clockwise +)
    screenOfPhase: th => scr * conv * th,                    // phase-frame vector -> screen angle on the rotor
    screenOfMount: a => scr * a,                             // sensor mount angle (in rotation direction) -> screen
    vaneOfBeta: b => n360(nm * b) / STEP,                    // rotation-direction rotor angle -> vane
  };
}

// ---------- readings ----------
// run.rd = [{V:{a,p}, H:{a,p}, sp}] (strings from inputs). Phase is converted to the lag frame by cfg.
export function readingVec(r, k) {
  const a = num(r?.[k]?.a), p = num(r?.[k]?.p);
  return a != null && a > 0 && p != null ? C(a, p) : null;
}
export function runSensor(run, k) {
  const vs = (run.rd || []).map(r => readingVec(r, k)).filter(Boolean);
  if (!vs.length) return null;
  const mean = scl(vs.reduce(add, Z), 1 / vs.length);
  const m = mag(mean);
  const dev = vs.length > 1 && m > 0 ? Math.sqrt(vs.reduce((s, v) => s + mag(sub(v, mean)) ** 2, 0) / vs.length) / m * 100 : 0;
  return { v: mean, n: vs.length, dev };
}
export function runSpeed(run) {
  const ss = (run.rd || []).map(r => num(r.sp)).filter(v => v != null && v > 0);
  if (!ss.length) return null;
  const m = ss.reduce((a, b) => a + b, 0) / ss.length;
  const sd = ss.length > 1 ? Math.sqrt(ss.reduce((s, v) => s + (v - m) ** 2, 0) / ss.length) : 0;
  return { hz: m, dev: m > 0 ? sd / m * 100 : 0, n: ss.length };
}
export function runWeight(run, g) {
  return (run.w || []).reduce((s, x) => { const m = num(x.m), v = num(x.v); return m > 0 && v != null ? add(s, g.wv(m, v)) : s; }, Z);
}
export const runHasReadings = run => !!(runSensor(run, 'V') || runSensor(run, 'H'));

// ---------- multi-run weighted least squares ----------
// Model per sensor k: reading = O_k + a_k * W (W = total weight on rotor during the run).
// Readings under ~1 mm/s and noisy repeat readings get less weight.
function rowWeight(s) {
  const amp = Math.min(1, Math.max(0.2, mag(s.v)));            // low amplitude -> unreliable phase
  const noise = 1 / (1 + (s.dev / 10) ** 2);                    // 10 % spread halves the weight
  return amp * noise;
}
function solveSensor(rows) {
  let n = 0, sW = Z, sWW = 0, sV = Z, sWV = Z;
  for (const x of rows) {
    const w = x.w;
    n += w; sW = add(sW, scl(x.W, w)); sWW += w * mag(x.W) ** 2;
    sV = add(sV, scl(x.y, w)); sWV = add(sWV, scl(mul(cj(x.W), x.y), w));
  }
  const det = n * sWW - mag(sW) ** 2;
  if (!(det > 1e-9 * Math.max(1, n * sWW))) return null;
  const O = scl(sub(scl(sV, sWW), mul(sW, sWV)), 1 / det);
  const a = scl(sub(scl(sWV, n), mul(cj(sW), sV)), 1 / det);
  return { O, a };
}

export function fitJob(job, opts = {}) {
  const g = geom(job.cfg);
  const flip = !!opts.flip;
  const used = job.runs.filter(r => r.use !== false);
  const out = { ok: false, g, sensors: {}, runsUsed: 0 };
  const usedIds = new Set();
  for (const k of ['V', 'H']) {
    const rows = [];
    for (const r of used) {
      const s = runSensor(r, k); if (!s) continue;
      let W = runWeight(r, g); if (flip) W = cj(W);
      rows.push({ run: r, W, y: s.v, w: rowWeight(s), s });
    }
    if (rows.length < 2) continue;
    const sol = solveSensor(rows); if (!sol) continue;
    let ssr = 0;
    const res = {};
    for (const x of rows) { const e = mag(sub(x.y, add(sol.O, mul(sol.a, x.W)))); res[x.run.id] = e; ssr += e * e; usedIds.add(x.run.id); }
    out.sensors[k] = { ...sol, rows, res, ssr, rms: Math.sqrt(ssr / rows.length), nRows: rows.length };
  }
  const ks = Object.keys(out.sensors);
  if (!ks.length) return out;
  let nm = Z, dn = 0;
  for (const k of ks) { const s = out.sensors[k]; nm = add(nm, mul(cj(s.a), s.O)); dn += mag(s.a) ** 2; }
  if (!(dn > 0)) return out;
  out.ok = true;
  out.runsUsed = usedIds.size;
  out.Wbest = scl(neg(nm), 1 / dn);                 // total weight that minimises V and H together
  out.U0 = neg(out.Wbest);                           // estimated unbalance as found
  out.pred = W => { const p = {}; for (const k of ks) p[k] = add(out.sensors[k].O, mul(out.sensors[k].a, W)); return p; };
  return out;
}

// Direction check: does the mirrored angle convention fit the runs much better?
export function directionCheck(job) {
  const a = fitJob(job), b = fitJob(job, { flip: true });
  if (!a.ok || !b.ok) return null;
  const rows = Object.values(a.sensors).reduce((s, x) => s + x.nRows, 0);
  const runs = a.runsUsed;
  if (runs < 3) return null;
  const sa = Object.values(a.sensors).reduce((s, x) => s + x.ssr, 0);
  const sb = Object.values(b.sensors).reduce((s, x) => s + x.ssr, 0);
  const scale = Object.values(a.sensors).reduce((s, x) => s + x.rows.reduce((t, r) => t + mag(r.y) ** 2, 0), 0) / Math.max(1, rows);
  const significant = sa / Math.max(1, rows) > 0.0025 * scale;   // current fit is noticeably off
  return { current: sa, mirrored: sb, reversed: significant && sb < 0.5 * sa };
}

// ---------- confidence ----------
export function confidence(job, fit) {
  if (!fit.ok) return { level: 'Low', score: -1, why: ['Not enough runs'] };
  let score = 0; const why = [];
  if (fit.runsUsed >= 3) { score++; why.push(`${fit.runsUsed} runs`); } else why.push(`${fit.runsUsed} runs`);
  let strength = 0;
  for (const s of Object.values(fit.sensors)) {
    const O = mag(s.O) || 1e-9;
    for (const r of s.rows) strength = Math.max(strength, mag(mul(s.a, r.W)) / O);
  }
  if (strength >= 0.3) { score++; why.push('strong weight effect'); } else if (strength < 0.15) { score--; why.push('weak weight effect'); }
  const multi = Object.values(fit.sensors).filter(s => s.nRows >= 3);
  if (multi.length) {
    const rel = multi.reduce((t, s) => t + s.rms / Math.max(0.5, s.rows.reduce((u, r) => u + mag(r.y), 0) / s.rows.length), 0) / multi.length;
    if (rel < 0.1) { score++; why.push('runs agree'); } else if (rel > 0.25) { score--; why.push('runs disagree'); }
  }
  if (speedFlags(job).some(f => f.flag)) { score--; why.push('speed changed'); }
  return { level: score >= 2 ? 'High' : score >= 1 ? 'Medium' : 'Low', score, why };
}

// ---------- speed ----------
export function speedFlags(job) {
  const ref = job.runs.find(r => r.type === 'free');
  const ref0 = ref ? runSpeed(ref) : null;
  const refHz = ref0?.hz || num(job.cfg.rpm) / 60;
  return job.runs.map(r => {
    const s = runSpeed(r);
    if (!s || !refHz) return { id: r.id, flag: false, diff: null };
    const diff = (s.hz / refHz - 1) * 100;
    return { id: r.id, flag: Math.abs(diff) > 1, diff, hz: s.hz };
  });
}

// ---------- weights ----------
export function haveList(cfg) {
  return String(cfg.have || '').split(/[,\s;]+/).map(num).filter(v => v != null && v > 0).sort((a, b) => a - b);
}
export function weightStep(cfg) { const h = haveList(cfg); return h.length ? h[0] : 0.1; }
export function roundTo(m, step) { return step > 0 ? Math.round(m / step) * step : m; }
export function composition(m, cfg) {
  // How to make m from the sizes you have, e.g. "2×5 + 2". Only shown when it is short and useful.
  const h = haveList(cfg).slice().reverse(); if (h.length < 2 || m <= 0) return '';
  let left = m, pieces = 0; const parts = [];
  for (const w of h) { let n = 0; while (left >= w - 1e-6) { n++; left -= w; } if (n) { parts.push(n > 1 ? `${n}×${fmtG(w)}` : fmtG(w)); pieces += n; } }
  return pieces > 1 && pieces <= 6 ? parts.join(' + ') : '';
}
export const fmtG = x => (Math.round(x * 100) / 100).toString();
// Split a weight at fractional vane position v onto the two neighbouring vanes.
export function split(m, v, N, step = 0) {
  const STEP = 360 / N;
  const v0 = ((v % N) + N) % N;
  const k1 = Math.floor(v0 + 1e-9) % N, t = (v0 - Math.floor(v0 + 1e-9)) * STEP, k2 = (k1 + 1) % N;
  const s = Math.sin(STEP * RAD);
  let w1 = m * Math.sin((STEP - t) * RAD) / s, w2 = m * Math.sin(t * RAD) / s;
  if (step) { w1 = roundTo(w1, step); w2 = roundTo(w2, step); }
  const out = [];
  if (w1 > 1e-6) out.push({ m: w1, v: k1 });
  if (w2 > 1e-6) out.push({ m: w2, v: k2 });
  return out;
}
export function splitText(m, v, N, step) {
  const s = split(m, v, N, step);
  return s.map(x => `${fmtG(x.m)} g on ${x.v}`).join(' + ') || '0 g';
}

// ---------- ISO ----------
// ISO 21940-11: Uper (g·mm) = 9549 · G · m(kg) / n(rpm); single plane takes all of it.
export const uper = cfg => { const G = num(cfg.G), M = num(cfg.mass), n = num(cfg.rpm); return G && M && n ? 9549 * G * M / n : null; };
export const gradeAchieved = (gmm, cfg) => { const M = num(cfg.mass), n = num(cfg.rpm); return M && n ? gmm * n / (9549 * M) : null; };
export const G_GRADES = [
  { G: 40, txt: 'Car wheels and rims, drive shafts (cars)' },
  { G: 16, txt: 'Drive shafts, crushers, agricultural machinery' },
  { G: 6.3, txt: 'Fans, blowers, pumps, flywheels, general machinery' },
  { G: 2.5, txt: 'Turbines, compressors, machine-tool drives, special motors' },
  { G: 1, txt: 'Grinding machine drives' },
  { G: 0.4, txt: 'Precision spindles, gyroscopes' },
];
// ISO 10816-3 / 20816-3:2022 zone boundaries (mm/s RMS). Used on 1X readings as an indication only.
export function zoneLimits(cfg) {
  const g1 = String(cfg.group) === '1', rigid = cfg.found !== 'flexible';
  if (g1) return rigid ? [2.3, 4.5, 7.1] : [3.5, 7.1, 11];
  return rigid ? [1.4, 2.8, 4.5] : [2.3, 4.5, 7.1];
}
export function zoneOf(v, cfg) { const [ab, bc, cd] = zoneLimits(cfg); return v <= ab ? 'A' : v <= bc ? 'B' : v <= cd ? 'C' : 'D'; }

// ---------- trial weight ----------
export function trialSuggestion(cfg) {
  const M = num(cfg.mass), r = num(cfg.radius), n = num(cfg.rpm);
  if (!(M && r && n)) return null;
  const pct = num(cfg.trialPct) || (n > 3600 ? 5 : 10);
  const w = 2 * Math.PI * n / 60;
  return { g: pct / 100 * M * 9.81 / ((r / 1000) * w * w) * 1000, pct };
}

// Heavy spot estimate from one reading (rotation-direction angle from vane 0 / tape).
export function heavySpot(phase, mountAng, cfg) {
  const g = geom(cfg);
  const s = (num(mountAng) || 0) - (num(cfg.tacho) || 0);
  const L = num(cfg.lag) || 0;
  const beta = g.conv * (phase - s - L);
  return { beta: n360(beta), vane: g.vaneOfBeta(beta) };
}
export const normPhase = (phase, mountAng, cfg) => n360(phase - ((num(mountAng) || 0) - (num(cfg.tacho) || 0)));
