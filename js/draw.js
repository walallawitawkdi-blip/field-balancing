// SVG drawing: rotor (vanes, sensors, weights, unbalance arrows) and analyzer-style polar discs.
import { RAD, mag, ang, n360, num, add, mul, geom, runSensor, runWeight, normPhase, heavySpot } from './cmath.js';

const P = (cx, cy, r, a) => [cx + r * Math.sin(a * RAD), cy - r * Math.cos(a * RAD)];
const f1 = x => x.toFixed(1);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nice = x => { for (const s of [1, 2, 5, 10, 20, 30, 40, 50, 60, 80, 100, 150, 200, 300, 500]) if (x <= s) return s; return Math.ceil(x / 100) * 100; };
// finer steps for the rotor arrows (grams), so small unbalances still draw a readable arrow
export const niceG = x => { for (const s of [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 40, 50, 60, 80, 100, 150, 200, 300, 400, 500]) if (x <= s) return s; return Math.ceil(x / 100) * 100; };

const COL = { O: '#5E5E5E', E: '#D85A30', R: '#0F6E56', V: '#1f2a44', H: '#0F6E56', W: '#444444', bad: '#A32D2D' };

export function arrow(x1, y1, x2, y2, c, w, dash) {
  const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
  if (L < 3) return '';
  const h = Math.min(10, L * 0.4), p1 = [x2 - h * Math.cos(a - 0.42), y2 - h * Math.sin(a - 0.42)], p2 = [x2 - h * Math.cos(a + 0.42), y2 - h * Math.sin(a + 0.42)];
  return `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${dash ? 'stroke-dasharray="5 4"' : ''}/><path d="M${f1(p1[0])} ${f1(p1[1])} L${f1(x2)} ${f1(y2)} L${f1(p2[0])} ${f1(p2[1])}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
}

// O (grey, from the centre) + effect (red, from O's tip) = R (green dashed, from the centre).
// O is drawn as a wide band with a white edge so it stays visible on the yellow disc and under the other two.
const tlabel = (x, y, t, c) => `<text x="${f1(x)}" y="${f1(y)}" font-size="12" font-weight="700" fill="${c}" stroke="#fff" stroke-width="3" paint-order="stroke" text-anchor="middle" dominant-baseline="central">${t}</text>`;
export function oer(cx, cy, a, b, o = {}) {
  let s = '';
  const L = (p, d) => { const dx = p[0] - cx, dy = p[1] - cy, n = Math.hypot(dx, dy) || 1; return [p[0] + dx / n * d, p[1] + dy / n * d]; };
  if (Math.hypot(a[0] - cx, a[1] - cy) >= 3) {
    s += arrow(cx, cy, a[0], a[1], '#fff', o.wO ? o.wO + 3.5 : 9.5);
    s += arrow(cx, cy, a[0], a[1], COL.O, o.wO || 6);
  }
  s += arrow(cx, cy, b[0], b[1], COL.R, 2.5, true);
  s += arrow(a[0], a[1], b[0], b[1], COL.E, 2.8);
  s += `<circle cx="${cx}" cy="${cy}" r="3.5" fill="#1b2333"/>`;
  if (o.labels !== false) {
    const la = L(a, 11), lb = L(b, 11);
    if (Math.hypot(a[0] - cx, a[1] - cy) >= 3) s += tlabel(la[0], la[1], 'O', COL.O);
    if (Math.hypot(lb[0] - la[0], lb[1] - la[1]) > 12) s += tlabel(lb[0], lb[1], 'R', COL.R);
  }
  return s;
}

// polar=true: analyzer style, vanes numbered clockwise from top. Otherwise follow rotor geometry.
export function vaneDisc(cx, cy, R, g, opt = {}) {
  let s = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#f2c200" stroke="#2b2f33" stroke-width="1.5"/>`;
  const small = R < 60, step = g.STEP;
  for (let k = 0; k < g.N; k++) {
    const a = opt.polar ? k * step : g.screenOfVane(k);
    const e = P(cx, cy, R, a);
    s += `<line x1="${cx}" y1="${cy}" x2="${f1(e[0])}" y2="${f1(e[1])}" stroke="#5c4a00" stroke-width="0.8" stroke-dasharray="3 3"/>`;
    if (g.N <= 24 || k % 2 === 0) {
      const t = P(cx, cy, R - (small ? 10 : 15), a + (k === 0 ? (small ? 12 : 9) * (opt.polar ? 1 : g.scr) : 0));
      s += `<text x="${f1(t[0])}" y="${f1(t[1])}" font-size="${small ? 10 : 11}" fill="#1b2333" text-anchor="middle" dominant-baseline="central">${k}</text>`;
    }
  }
  s += `<rect x="${cx - 5}" y="${cy - R}" width="10" height="6" fill="#1b2333"/>`;
  return s;
}

function wdot(cx, cy, R, a, c, lab, o = 1) {
  const q = P(cx, cy, R + 2, a);
  let s = `<g opacity="${o}"><circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="7" fill="${c}" stroke="#fff" stroke-width="2"/>`;
  if (lab) { const l = P(cx, cy, R + 21, a); s += `<text x="${f1(l[0])}" y="${f1(l[1])}" font-size="11" fill="${c}" text-anchor="middle" dominant-baseline="central">${esc(lab)}</text>`; }
  return s + '</g>';
}
function marker(cx, cy, r, a, c, t) {
  const q = P(cx, cy, r, a);
  return `<line x1="${cx}" y1="${cy}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="${c}" stroke-width="2"/><circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="8" fill="${c}" stroke="#fff" stroke-width="1.5"/><text x="${f1(q[0])}" y="${f1(q[1])}" font-size="10" fill="#fff" text-anchor="middle" dominant-baseline="central">${t}</text>`;
}

function frame(job, cx, cy, R) {
  const g = geom(job.cfg), c = job.cfg;
  let s = vaneDisc(cx, cy, R, g);
  s += `<circle cx="${cx}" cy="${cy}" r="9" fill="#2b2f33"/>`;
  // rotation arrow above the rotor
  const r2 = R + 14, d = g.scr;
  const a1 = -18 * d, a2 = 18 * d, p1 = P(cx, cy, r2, a1), p2 = P(cx, cy, r2, a2);
  s += `<path d="M${f1(p1[0])} ${f1(p1[1])} A${r2} ${r2} 0 0 ${d > 0 ? 1 : 0} ${f1(p2[0])} ${f1(p2[1])}" fill="none" stroke="#1f2a44" stroke-width="2.5"/>`;
  const tg = [Math.cos(a2 * RAD) * d, Math.sin(a2 * RAD) * d];
  s += `<path d="M${f1(p2[0] - 8 * tg[0] - 5 * tg[1])} ${f1(p2[1] - 8 * tg[1] + 5 * tg[0])} L${f1(p2[0])} ${f1(p2[1])} L${f1(p2[0] - 8 * tg[0] + 5 * tg[1])} ${f1(p2[1] - 8 * tg[1] - 5 * tg[0])}" fill="none" stroke="#1f2a44" stroke-width="2.5"/>`;
  // sensor tags
  const tags = [['T', num(c.tacho) || 0, '#1f2a44'], ['V', num(c.vAng) || 0, '#1f2a44'], ['H', num(c.hAng) || 0, '#1D9E75']];
  const groups = [];
  for (const t of tags) { const gg = groups.find(x => Math.abs(n360(x.a - t[1] + 180) - 180) < 8); if (gg) gg.l.push(t[0]); else groups.push({ a: t[1], l: [t[0]], c: t[2] }); }
  for (const gr of groups) {
    const q = P(cx, cy, R + 34, g.screenOfMount(gr.a)), lab = gr.l.join(' · '), w = 10 + lab.length * 6.5;
    const col = gr.l.length === 1 && gr.l[0] === 'H' ? '#1D9E75' : '#1f2a44';
    s += `<rect x="${f1(q[0] - w / 2)}" y="${f1(q[1] - 8)}" width="${f1(w)}" height="16" rx="3" fill="${col}"/><text x="${f1(q[0])}" y="${f1(q[1])}" font-size="11" fill="#fff" text-anchor="middle" dominant-baseline="central">${lab}</text>`;
  }
  return s;
}

const shownPhase = (job, k, p, offset) => offset ? normPhase(p, k === 'V' ? job.cfg.vAng : job.cfg.hAng, job.cfg) : p;

// Rotor lab: reading markers and heavy-spot dots.
export function rotorLab(job, run, offset) {
  const cx = 170, cy = 150, R = 84;
  let s = `<svg viewBox="0 -40 340 320" role="img" aria-label="Rotor with sensors and heavy spot estimates">` + frame(job, cx, cy, R);
  const g = geom(job.cfg);
  const have = [];
  for (const k of ['V', 'H']) {
    const rs = runSensor(run, k); if (!rs) continue;
    have.push(k);
    const ph = ang(rs.v);
    s += marker(cx, cy, R - 42, shownPhase(job, k, ph, offset), k === 'V' ? COL.V : COL.H, k);
    const hs = heavySpot(ph, k === 'V' ? job.cfg.vAng : job.cfg.hAng, job.cfg);
    s += wdot(cx, cy, R, g.screenOfVane(hs.vane), k === 'V' ? '#D85A30' : '#1D9E75', '', 1);
  }
  have.forEach((k, i) => { const x = 18 + i * 132; s += `<circle cx="${x}" cy="268" r="5" fill="${k === 'V' ? '#D85A30' : '#1D9E75'}"/><text x="${x + 9}" y="268" font-size="11" fill="#5a6478" dominant-baseline="central">heavy spot from ${k}</text>`; });
  return s + '</svg>';
}

// Trial / Correction: unbalance arrows (as found, weights, remaining) plus weight dots.
export function rotorArrows(job, fit, o) {
  const cx = 170, cy = 150, R = 84, RA = 78, g = geom(job.cfg);
  let s = `<svg viewBox="0 -40 340 320" role="img" aria-label="Rotor with unbalance arrows">` + frame(job, cx, cy, R);
  for (const x of o.weights || []) { const m = num(x.m), v = num(x.v); if (m > 0 && v != null) s += wdot(cx, cy, R, g.screenOfVane(v), COL.W, `${(Math.round(m * 100) / 100)} g`, 1); }
  for (const x of o.extra || []) s += wdot(cx, cy, R, g.screenOfVane(x.v), x.c || COL.E, x.lab, x.o ?? 1);
  if (o.arc) {   // like the earlier simulation: trial position marked, dashed arc to where the weight is now
    const a1 = g.screenOfVane(o.arc.from), a2 = g.screenOfVane(o.arc.to);
    let d = ((a2 - a1) % 360 + 540) % 360 - 180;
    const r = R - 12, q = P(cx, cy, R + 2, a1);
    s += `<rect x="${f1(q[0] - 6)}" y="${f1(q[1] - 6)}" width="12" height="12" fill="#fff" stroke="#1b2333" stroke-width="1.5"/>`;
    if (Math.abs(d) > 2) { const p1 = P(cx, cy, r, a1), p2 = P(cx, cy, r, a1 + d); s += `<path d="M${f1(p1[0])} ${f1(p1[1])} A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${f1(p2[0])} ${f1(p2[1])}" fill="none" stroke="${COL.E}" stroke-width="2" stroke-dasharray="4 3"/>`; }
    const t = P(cx, cy, R - 24, a1 - 14 * Math.sign(d || 1)); if (Math.abs(d) > 10) s += `<text x="${f1(t[0])}" y="${f1(t[1])}" font-size="10" font-weight="600" fill="#1b2333" stroke="#f2c200" stroke-width="3" paint-order="stroke" text-anchor="middle" dominant-baseline="central">trial</text>`;
  }
  if (fit && fit.ok) {
    const scale = RA / o.scaleG; let clip = false;
    const pt = v => { let r = mag(v) * scale; if (r > RA) { r = RA; clip = true; } return P(cx, cy, r, g.screenOfPhase(ang(v))); };
    s += oer(cx, cy, pt(fit.U0), pt(add(fit.U0, o.W)));
    s += `<text x="10" y="270" font-size="11" fill="${clip ? COL.bad : '#5a6478'}">${clip ? 'off scale · ' : ''}scale ${o.scaleG} g</text>`;
  }
  return s + '</svg>';
}

// Analyzer-style polar discs for V and H.
export function sideLab(job, run, offset) {
  const g = geom(job.cfg);
  const one = k => {
    const rs = runSensor(run, k), FS = nice(Math.max(1, ...job.runs.map(r => runSensor(r, k)).filter(Boolean).map(x => mag(x.v))) * 1.05);
    let s = vaneDisc(CX, CY, RR, g, { polar: true }) + axes(CX, CY, RR);
    if (rs) { const ph = shownPhase(job, k, ang(rs.v), offset), r = Math.min(RR, mag(rs.v) / FS * RR), q = P(CX, CY, r, ph); s += `<line x1="${CX}" y1="${CY}" x2="${f1(q[0])}" y2="${f1(q[1])}" stroke="${COL[k]}" stroke-width="1.5"/><circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="9" fill="${COL[k]}" stroke="#fff" stroke-width="1.5"/><text x="${f1(q[0])}" y="${f1(q[1])}" font-size="11" fill="#fff" text-anchor="middle" dominant-baseline="central">${k}</text>`; }
    s += `<text x="${CX}" y="${VBH - 4}" font-size="10" fill="#5a6478" text-anchor="middle">full scale ${FS} mm/s</text>`;
    const lab = rs ? `${k} · ${mag(rs.v).toFixed(2)} · ∠${shownPhase(job, k, ang(rs.v), offset).toFixed(1)}°` : `${k} · no reading`;
    return `<div><svg viewBox="0 0 ${VBW} ${VBH}" role="img" aria-label="${k} polar">${s}</svg><div class="lb">${lab}</div></div>`;
  };
  return `<div class="two discs">${one('V')}${one('H')}</div>`;
}
const CX = 86, CY = 84, RR = 60, VBW = 172, VBH = 176;
function axes(cx, cy, R) {
  return [[0, cx, cy - R - 9], [90, cx + R + 13, cy], [180, cx, cy + R + 9], [270, cx - R - 14, cy]].map(([t, x, y]) => `<text x="${x}" y="${y}" font-size="9" fill="#5a6478" text-anchor="middle" dominant-baseline="central">${t}</text>`).join('');
}

// Side view with fit arrows: fitted O, effect of W, predicted R, and measured run dots.
export function sideArrows(job, fit, W, offset, labelRuns, opt = {}) {
  const g = geom(job.cfg);
  const one = k => {
    const sens = fit?.sensors?.[k];
    const FS = nice(Math.max(1, ...job.runs.map(r => runSensor(r, k)).filter(Boolean).map(x => mag(x.v))) * 1.05);
    let s = vaneDisc(CX, CY, RR, g, { polar: true }) + axes(CX, CY, RR), clip = false;
    const pt = v => { let r = mag(v) / FS * RR; if (r > RR) { r = RR; clip = true; } return P(CX, CY, r, shownPhase(job, k, ang(v), offset)); };
    let lab = `${k} · no fit`, dots = '';
    if (opt.dots !== false) for (const r of job.runs) {
      const rs = runSensor(r, k); if (!rs) continue; const q = pt(rs.v);
      dots += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="4" fill="none" stroke="${r.use === false ? COL.bad : '#1f2a44'}" stroke-width="1.5"/><text x="${f1(q[0] + 6)}" y="${f1(q[1] - 6)}" font-size="8" font-weight="600" fill="#1f2a44" stroke="#fff" stroke-width="2.5" paint-order="stroke">${esc(labelRuns(r))}</text>`;
    }
    if (sens) {
      const R = add(sens.O, mul(sens.a, W));
      s += oer(CX, CY, pt(sens.O), pt(R), { wO: 5 });
      lab = `${k} predicted ${mag(R).toFixed(2)} ∠${shownPhase(job, k, ang(R), offset).toFixed(0)}°`;
    }
    s += dots + `<text x="${CX}" y="${VBH - 4}" font-size="10" fill="${clip ? COL.bad : '#5a6478'}" text-anchor="middle">${clip ? 'off scale · ' : ''}full scale ${FS} mm/s</text>`;
    return `<div><svg viewBox="0 0 ${VBW} ${VBH}" role="img" aria-label="${k} vectors">${s}</svg><div class="lb">${esc(lab)}</div></div>`;
  };
  return `<div class="two discs">${one('V')}${one('H')}</div>`;
}
export { esc };
