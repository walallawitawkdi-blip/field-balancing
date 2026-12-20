import * as M from './cmath.js';
import * as S from './store.js';
import * as D from './draw.js';
const esc = D.esc;

let st = S.load();
const ui = { page: 'lab', view: 'rotor', offset: false, panel: { trial: 1, corr: 1 }, sheet: null, reading: {}, delArm: null, simInit: {}, flash: '' };
const job = () => st.jobs.find(j => j.id === st.cur);
const persist = () => S.save(st);
const $ = id => document.getElementById(id);
const fmt = (x, d = 2) => x == null || !isFinite(x) ? '–' : (+x).toFixed(d);
const fg = M.fmtG;

const ICON = {
  gear: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  folder: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  lab: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/></svg>',
  trial: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 20h12l-2-11H8z"/><circle cx="12" cy="6" r="3"/></svg>',
  corr: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
  job: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
  practice: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  rules: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>',
};
ICON.camera = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>';
ICON.image = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/></svg>';
const PAGES = [['lab', 'Rotor lab'], ['trial', 'Trial'], ['corr', 'Correction'], ['job', 'Job'], ['practice', 'Practice'], ['rules', 'Rules']];

// ---------- helpers on runs ----------
const runsOf = (j, types) => j.runs.filter(r => types.includes(r.type));
const freeRun = j => j.runs.find(r => r.type === 'free');
const runLabel = r => r.type === 'free' ? 'F' : r.type === 'trial' ? 'T' + (r.name.match(/\d+/)?.[0] || '') : r.type === 'corr' ? 'C' : 't' + (r.name.match(/\d+/)?.[0] || '');
function selRun(j, page) {
  const list = runsOf(j, page === 'trial' ? ['trial'] : ['corr', 'trim']);
  if (!list.length) {
    const r = page === 'trial' ? S.newRun('trial', 'Trial 1') : S.newRun('corr', 'Correction');
    j.runs.push(r); j.sel[page] = r.id; persist(); return r;
  }
  let r = list.find(x => x.id === j.sel[page]);
  if (!r) { r = list[list.length - 1]; j.sel[page] = r.id; }
  return r;
}
function nextName(j, type) {
  const n = runsOf(j, [type]).length + 1;
  return type === 'trial' ? `Trial ${n}` : type === 'corr' ? 'Correction' : `Trim ${n}`;
}
function latestCorr(j) { const l = runsOf(j, ['corr', 'trim']); return l[l.length - 1] || null; }

// ---------- model ----------
function model() {
  const j = job(), g = M.geom(j.cfg), fit = M.fitJob(j);
  const conf = M.confidence(j, fit), dir = M.directionCheck(j), speed = M.speedFlags(j);
  const step = M.weightStep(j.cfg);
  let scaleG = 1;
  if (fit.ok) {
    let mx = M.mag(fit.U0);
    for (const r of j.runs) { const W = M.runWeight(r, g); mx = Math.max(mx, M.mag(W), M.mag(M.add(fit.U0, W))); }
    scaleG = D.niceG(mx * 1.05);
  }
  return { j, g, fit, conf, dir, speed, step, scaleG };
}
const vaneOf = (g, v) => g.vaneOfPhase(M.ang(v));
function simWeights(j, g, step) {
  const w = M.num(j.sim.w) || 0, v = M.num(j.sim.v) || 0;
  if (w <= 0) return [];
  return j.sim.split ? M.split(w, v, g.N, step) : [{ m: M.roundTo(w, step), v }];
}
const sumW = (g, ws) => ws.reduce((s, x) => M.add(s, g.wv(x.m, x.v)), M.Z);

// ---------- shell ----------
function render() {
  const j = job();
  document.title = `${PAGES.find(p => p[0] === ui.page)[1]} · Field balancing`;
  let b;
  if (ui.page === 'lab') b = pageLab(j);
  else if (ui.page === 'trial' || ui.page === 'corr') b = pageRuns(j, ui.page);
  else b = pagePlaceholder(ui.page);
  // phones: one column (the drawing stays at the top). Tablets in landscape: drawing left, cards right (see app.css).
  const body = b.left ? `<main class="cols"><div class="left">${b.left}</div><div class="right">${b.right}</div></main>` : `<main class="one">${b.right}</main>`;
  $('app').innerHTML = `
  <header class="bar"><div class="ttl"><div class="t1">${PAGES.find(p => p[0] === ui.page)[1]}</div><div class="t2">${esc(j.name)} · ${esc(j.date)}</div></div>
   <button class="cfg" data-act="cfg">${ICON.gear}<span>Configuration</span></button><button class="ib" data-act="jobs" aria-label="Jobs">${ICON.folder}</button></header>
  <div class="sum">${esc(summary(j))}</div>
  ${body}
  <nav class="tabs">${PAGES.map(([k, t]) => `<button data-act="page" data-v="${k}" class="${k === ui.page ? 'on' : ''}">${ICON[k]}<span>${t}</span></button>`).join('')}</nav>`;
  sizes();
  const sw = $('sw');
  if (sw) {
    const idx = ui.panel[ui.page] ?? 1;
    if (idx === 2) startSim(j, ui.page, selRun(j, ui.page));
    requestAnimationFrame(() => { sw.scrollLeft = idx * sw.clientWidth; });
    sw.addEventListener('scroll', () => {
      const p = Math.round(sw.scrollLeft / Math.max(1, sw.clientWidth));
      if (p !== ui.panel[ui.page]) {
        ui.panel[ui.page] = p;
        if (p === 2) startSim(job(), ui.page, selRun(job(), ui.page));
        dots(); refresh();
      }
    }, { passive: true });
  }
  if (ui.flash) { ui.flash = ''; setTimeout(() => document.querySelector('.flash')?.remove(), 6000); }
  refresh();
}
// The simulation opens with something to look at: on the Trial page the trial weight,
// on the Correction page the suggested next change (only the first time for each run).
function sizes() {
  const bar = document.querySelector('.bar'), tabs = document.querySelector('.tabs'), root = document.documentElement.style;
  if (bar) root.setProperty('--hdr', bar.offsetHeight + 'px');
  if (tabs) root.setProperty('--tabs', tabs.offsetHeight + 'px');
}
let resizeT = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    sizes();
    const sw = $('sw'); if (sw) sw.scrollLeft = (ui.panel[ui.page] ?? 1) * sw.clientWidth;
  }, 150);
});
function startSim(j, page, run) {
  const key = page + ':' + run.id; if (ui.simInit[key]) return; ui.simInit[key] = true;
  const mdl = model(), g = mdl.g;
  let W = null;
  if (page === 'trial' && run.w.length) W = M.runWeight(run, g);
  else if (mdl.fit.ok) { const last = latestCorr(j); W = M.sub(mdl.fit.Wbest, page === 'corr' && last ? M.runWeight(last, g) : M.Z); }
  if (!W || !(M.mag(W) > 0.01)) return;
  setSim(j, g, W);
}
function simMax(j, g) {
  const fit = M.fitJob(j);
  const big = Math.max(...j.runs.map(r => M.mag(M.runWeight(r, g))), fit.ok ? M.mag(fit.Wbest) : 0);
  return Math.max(10, D.niceG(big * 2));
}
function setSim(j, g, W) {
  const max = simMax(j, g);
  j.sim.w = String(Math.min(max, Math.round(M.mag(W) * 10) / 10));
  j.sim.v = String(Math.round(vaneOf(g, W) * 20) / 20 % g.N);
  const a = $('sw_w'), b = $('sw_p');
  if (a) { a.max = max; a.value = j.sim.w; } if (b) b.value = j.sim.v;
  persist();
}
// render() redraws the page only, so typing in the Configuration sheet keeps its focus.
function show() { render(); renderSheet(); }
function summary(j) {
  const c = j.cfg, parts = [];
  parts.push(c.rot === 'ccw' ? 'Anticlockwise' : 'Clockwise');
  parts.push(`${c.side === 'fan' ? 'fan' : 'motor'} side`);
  parts.push(`${M.geom(c).N} vanes`);
  if (M.num(c.rpm)) parts.push(`${c.rpm} rpm`);
  if (M.num(c.mass)) parts.push(`${c.mass} kg`);
  if (M.num(c.radius)) parts.push(`r ${c.radius} mm`);
  parts.push(`G${c.G}`);
  return parts.join(' · ');
}
function topArea() {
  return `<div class="area"><div class="tg" style="top:8px"><button data-act="view" data-v="rotor" class="${ui.view === 'rotor' ? 'on' : ''}">Rotor</button><button data-act="view" data-v="side" class="${ui.view === 'side' ? 'on' : ''}">Side</button></div>
  <div class="tg" style="top:40px"><button data-act="off" data-v="0" class="${!ui.offset ? 'on' : ''}">Measured</button><button data-act="off" data-v="1" class="${ui.offset ? 'on' : ''}">Sensor offset</button></div>
  <div id="disp"></div><div class="lg" id="legend"></div></div><div class="msg" id="msg"></div>`;
}
function dots() { const n = ui.panel[ui.page]; document.querySelectorAll('.dots span').forEach((d, i) => d.classList.toggle('on', i === n)); }

// ---------- readings card ----------
function readingsCard(j, run, opts) {
  const idx = Math.min(ui.reading[run.id] || 0, run.rd.length - 1); ui.reading[run.id] = idx;
  const r = run.rd[idx], ck = r.chk || {};
  const cls = on => on ? ' class="chk"' : '';
  const blk = (k, lab, bg, fgc) => `<div class="blk"><div class="hd" style="background:${bg};color:${fgc}">${lab}${r.ph?.[k] ? `<button class="phbtn" data-act="viewphoto" data-id="${esc(r.ph[k])}" data-k="${k}" aria-label="See the ${k} photo">${ICON.camera}</button>` : ''}</div>
    <label class="r">Amplitude<span><input data-act="rd" data-k="${k}" data-f="a" value="${esc(r[k].a)}" inputmode="decimal" aria-label="${k} amplitude"${cls(ck[k]?.a)}><small>mm/s</small></span></label>
    <label class="r">Phase<span><input data-act="rd" data-k="${k}" data-f="p" value="${esc(r[k].p)}" inputmode="decimal" aria-label="${k} phase"${cls(ck[k]?.p)}><small>/360</small></span></label></div>`;
  const c = j.cfg, msg = ui.photoMsg && ui.photoMsg.runId === run.id ? ui.photoMsg.html : '';
  return `<div class="card"><div class="ch">${opts.left || ''}<span class="ct">${esc(run.name)}</span>${opts.right || ''}</div>
   <div class="photobar"><label class="pbtn main">${ICON.camera}<span>Take photo</span><input type="file" accept="image/*" capture="environment" data-act="photo" hidden></label><label class="pbtn">${ICON.image}<span>Choose photos</span><input type="file" accept="image/*" multiple data-act="photo" hidden></label></div>
   <div id="photomsg" class="photomsg">${msg}</div>
   <div class="rchips"><span class="sub2">Reading</span>${run.rd.map((_, i) => `<button data-act="rdi" data-i="${i}" class="${i === idx ? 'on' : ''}">${i + 1}</button>`).join('')}<button data-act="rdadd" aria-label="Add a repeat reading">+</button>${run.rd.length > 1 ? `<button data-act="rddel" class="del" aria-label="Delete this reading">${ICON.x}</button>` : ''}</div>
   <div class="two">${blk('V', `V · ${esc(c.vAng)}°`, '#f2c200', '#1b1600')}${blk('H', `H · ${esc(c.hAng)}°`, '#9FE1CB', '#04342C')}</div>
   <label class="r sp">Speed<span><input data-act="rd" data-k="sp" value="${esc(r.sp)}" inputmode="decimal" aria-label="Speed"${cls(ck.sp)}><small>Hz</small></span></label>
   <div class="note" id="rdsum"></div>
   <div class="tags" id="chk"></div>${opts.after || ''}</div>`;
}
function readingSummary(j, run) {
  const out = [];
  for (const k of ['V', 'H']) { const s = M.runSensor(run, k); if (s) out.push(`${k} ${fmt(M.mag(s.v))} ∠${fmt(M.ang(s.v), 1)}°${s.n > 1 ? ` (avg of ${s.n}, meas dev ${fmt(s.dev, 1)}%)` : ''}`); }
  const sp = M.runSpeed(run);
  if (sp) out.push(`${fmt(sp.hz)} Hz = ${fmt(sp.hz * 60, 0)} rpm${sp.n > 1 ? ` (speed dev ${fmt(sp.dev, 3)}%)` : ''}`);
  return out.join(' · ');
}

// ---------- weights panel ----------
function weightsPanel(j, run, page) {
  const rows = run.w.length ? run.w.map((x, i) => `<div class="wr"><input data-act="w" data-i="${i}" data-f="m" value="${esc(x.m)}" inputmode="decimal" aria-label="Mass"><span>g on vane</span><input data-act="w" data-i="${i}" data-f="v" value="${esc(x.v)}" inputmode="decimal" aria-label="Vane"><button data-act="wdel" data-i="${i}" aria-label="Remove weight">${ICON.x}</button></div>`).join('') : '<div class="note">No weights on the rotor for this run yet.</div>';
  const sug = page === 'trial' ? `<div class="note" id="tsug"></div>` : '';
  return `<div class="card"><div class="ch"><span class="ct">Weights during ${esc(run.name)}</span><span class="sub">on the rotor for this run</span></div>
    <div id="wlist">${rows}</div>
    <div class="addw"><input id="aw_m" inputmode="decimal" placeholder="g" aria-label="Weight to add"><span>g on vane</span><input id="aw_v" inputmode="decimal" placeholder="vane" aria-label="Position to add"></div>
    <div class="addw"><div class="seg sm"><button data-act="asplit" data-v="0" class="${!j.sim.addSplit ? 'on' : ''}">Exact</button><button data-act="asplit" data-v="1" class="${j.sim.addSplit ? 'on' : ''}">Split</button></div>
     <button class="pri grow" data-act="wadd">Add weight</button></div>
    <div class="note" id="awerr"></div><div class="note" id="wtot"></div>${sug}</div>`;
}

// ---------- simulation panel ----------
function simPanel(j, page, g) {
  const maxW = simMax(j, g);
  const w = M.num(j.sim.w) || 0, v = M.num(j.sim.v) || 0;
  return `<div class="card"><div class="ch"><span class="ct">Simulation</span><span class="sub" id="simbase"></span></div>
   <label class="sl">Weight<input type="range" data-act="sim" data-f="w" id="sw_w" min="0" max="${maxW}" step="0.1" value="${w}"><b id="sw_wo"></b></label>
   <label class="sl">Position<input type="range" data-act="sim" data-f="v" id="sw_p" min="0" max="${(g.N - 0.05).toFixed(2)}" step="0.05" value="${v}"><b id="sw_po"></b></label>
   <div class="row"><div class="seg sm"><button data-act="ssplit" data-v="0" class="${!j.sim.split ? 'on' : ''}">Exact</button><button data-act="ssplit" data-v="1" class="${j.sim.split ? 'on' : ''}">Split</button></div><span class="note" id="sw_split"></span></div>
   <div class="two">${['V', 'H'].map(k => `<div class="blk"><div class="hd" style="background:${k === 'V' ? '#f2c200' : '#9FE1CB'};color:${k === 'V' ? '#1b1600' : '#04342C'}">${k} predicted</div><div class="r">Amplitude<b id="p${k}a">–</b></div><div class="r">Phase<b id="p${k}p">–</b></div><div class="r">vs free<b id="p${k}c">–</b></div></div>`).join('')}</div>
   <div class="note" id="sw_move"></div>
   <div class="note" id="sw_safe"></div>
   <div class="btns"><button data-act="fill">Fill with suggestion</button><button class="pri" data-act="addsim">Add to weights</button></div></div>`;
}

// ---------- pages ----------
function pageLab(j) {
  const run = freeRun(j);
  return { left: topArea(), right: readingsCard(j, run, { after: `<button class="next" data-act="page" data-v="trial">Next: trial run →</button>` }) };
}
function pageRuns(j, page) {
  const g = M.geom(j.cfg), run = selRun(j, page);
  const list = runsOf(j, page === 'trial' ? ['trial'] : ['corr', 'trim']);
  const addLabel = page === 'trial' ? '+ Trial' : (runsOf(j, ['corr']).length ? '+ Trim' : '+ Correction');
  const chips = `<div class="chips">${list.map(r => `<button data-act="selrun" data-id="${r.id}" class="${r.id === run.id ? 'on' : ''} ${r.use === false ? 'off' : ''}">${esc(r.name)}</button>`).join('')}<button data-act="newrun">${addLabel}</button>${list.length > 1 ? `<button data-act="delrun" class="del">${ui.delArm === run.id ? 'Tap again to delete' : 'Delete run'}</button>` : ''}</div>`;
  const useBtn = `<button class="use ${run.use === false ? 'offb' : ''}" data-act="use">${run.use === false ? 'excluded' : 'in fit'}</button>`;
  return { left: topArea(), right: (ui.flash ? `<div class="flash">${esc(ui.flash)}</div>` : '') + chips + `<div class="sw" id="sw">
    <div class="pg">${weightsPanel(j, run, page)}</div>
    <div class="pg">${readingsCard(j, run, { left: '<span class="hint">» weights</span>', right: useBtn, after: '<div class="note" id="advice"></div><div class="hint2">« swipe left to simulate</div>' })}</div>
    <div class="pg">${simPanel(j, page, g)}</div></div>
    <div class="dots"><span></span><span class="on"></span><span></span></div>` };
}
function pagePlaceholder(p) {
  const txt = {
    job: ['Job and report', 'Coming in Stage 2: job details and the PDF report in your company report layout.'],
    practice: ['Practice rotor', 'Coming in Stage 3: a virtual machine with a hidden unbalance to practise balancing.'],
    rules: ['Field rules', 'Coming in Stage 3: the rules we worked out — sensor offset, direction, mirror, 30/30, speed, ISO limits.'],
  }[p];
  return { left: '', right: `<div class="card pad"><h2>${txt[0]}</h2><p>${txt[1]}</p><p class="note">For now you can back up or share a job from the folder button at the top (Export / Import).</p></div>` };
}

// ---------- refresh (no structural change) ----------
function refresh() {
  const mdl = model(), { j, g, fit } = mdl;
  if (ui.page === 'lab') refreshLab(mdl);
  else if (ui.page === 'trial' || ui.page === 'corr') refreshRuns(mdl);
  const rs = $('rdsum'); if (rs) { const run = ui.page === 'lab' ? freeRun(j) : selRun(j, ui.page); rs.textContent = readingSummary(j, run); }
  dots();
}
const tag = (cls, t) => `<span class="tag ${cls}">${esc(t)}</span>`;

function refreshLab(mdl) {
  const { j, g } = mdl, run = freeRun(j), c = j.cfg;
  $('disp').innerHTML = ui.view === 'rotor' ? D.rotorLab(j, run, ui.offset) : D.sideLab(j, run, ui.offset);
  $('legend').textContent = ui.view === 'rotor' ? 'Markers: phase readings · dots on the rim: estimated heavy spot' : 'Analyzer view · 0° at top, phase increasing clockwise';
  const tags = []; const hv = {};
  for (const k of ['V', 'H']) {
    const s = M.runSensor(run, k); if (!s) continue;
    const hs = M.heavySpot(M.ang(s.v), k === 'V' ? c.vAng : c.hAng, c); hv[k] = { s, hs };
    const z = M.zoneOf(M.mag(s.v), c); tags.push(tag(z === 'D' ? 'bad' : z === 'C' ? 'warn' : 'ok', `${k} zone ${z} (1X)`));
  }
  let lines = '';
  for (const k of Object.keys(hv)) lines += `<div><span class="dt" style="background:${k === 'V' ? '#D85A30' : '#1D9E75'}"></span>${k} heavy spot ≈ ${fmt(hv[k].hs.beta, 0)}° (vane ${fmt(hv[k].hs.vane, 1)})</div>`;
  if (hv.V && hv.H) {
    const nV = M.normPhase(M.ang(hv.V.s.v), c.vAng, c), nH = M.normPhase(M.ang(hv.H.s.v), c.hAng, c), d = M.angDiff(nV, nH);
    lines += `<div><b>${fmt(d, 0)}° apart: ${d <= 45 ? 'same unbalance' : 'V and H disagree'}</b></div>`;
    tags.unshift(tag(d <= 45 ? 'ok' : 'bad', d <= 45 ? 'V and H agree' : 'Check: resonance, looseness or misalignment'));
    const ratio = M.mag(hv.V.s.v) / M.mag(hv.H.s.v), rr = Math.max(ratio, 1 / ratio);
    tags.push(tag(rr <= 3 ? 'ok' : 'warn', `Ratio ${fmt(rr, 1)} : 1`));
  }
  const sp = M.runSpeed(run), rpm = M.num(c.rpm);
  if (sp && rpm && Math.abs(sp.hz * 60 / rpm - 1) > 0.01) tags.push(tag('warn', `Speed ${fmt(sp.hz * 60, 0)} rpm vs ${rpm} in Configuration`));
  $('chk').innerHTML = (lines ? `<div class="res">${lines}</div>` : '') + tags.join('');
  // message: trial weight suggestion and safe side
  const ts = M.trialSuggestion(c);
  const hs = Object.values(hv).map(x => x.hs.beta);
  let msg = '';
  if (ts) msg += `Suggested trial weight ≈ <b>${fmt(M.roundTo(ts.g, mdl.step) || ts.g, 2)} g</b> (${ts.pct}% of rotor weight as force). `;
  else msg += 'Enter rotor mass, radius and speed in Configuration for a trial weight suggestion. ';
  if (hs.length) {
    const mean = M.ang(hs.reduce((s, b) => M.add(s, M.C(1, b)), M.Z)), safe = M.n360(mean + 180);
    msg += `Safer side for the trial: around <b>vane ${fmt(g.vaneOfBeta(safe), 1)}</b>, opposite the heavy spot.`;
  }
  $('msg').innerHTML = msg;
}

function refreshRuns(mdl) {
  const { j, g, fit, conf, dir, speed, step, scaleG } = mdl, page = ui.page, run = selRun(j, page), c = j.cfg;
  const panel = ui.panel[page] ?? 1, free = freeRun(j);
  const Wsel = M.runWeight(run, g);
  const corrBase = page === 'corr' ? (() => { const l = latestCorr(j); return l ? M.runWeight(l, g) : M.Z; })() : M.Z;
  const simW = simWeights(j, g, step), S = sumW(g, simW);
  const Wsim = M.add(corrBase, S);
  let Wtop = panel === 2 ? Wsim : Wsel, extra = [], wlist = panel === 2 ? (page === 'corr' ? (latestCorr(j)?.w || []) : []) : run.w;
  // suggestion
  let sug = null;
  if (fit.ok) {
    const W_now = page === 'corr' ? corrBase : M.Z;
    const chg = M.sub(fit.Wbest, W_now);
    sug = { chg, m: M.mag(chg), v: vaneOf(g, chg), best: fit.Wbest, bm: M.mag(fit.Wbest), bv: vaneOf(g, fit.Wbest) };
    sug.mirror = M.n360(-sug.v * g.STEP) / g.STEP;
  }
  if (panel === 2) simW.forEach(x => extra.push({ v: x.v, c: '#D85A30', lab: `+${fg(x.m)} g` }));
  else if (panel === 1 && sug && sug.m > 0.01 && (page === 'trial' || run.id === latestCorr(j)?.id)) {
    extra.push({ v: sug.v, c: '#D85A30', lab: `${page === 'trial' ? '' : '+'}${fmt(sug.m, 1)} g` });
    if (page === 'trial') extra.push({ v: sug.mirror, c: '#D85A30', lab: '', o: 0.3 });
  }
  const trialW = page === 'trial' && run.w.length ? M.runWeight(run, g) : null;
  const arc = panel === 2 && trialW && M.mag(trialW) > 0 && simW.length ? { from: vaneOf(g, trialW), to: vaneOf(g, S) } : null;
  if (ui.view === 'rotor') {
    $('disp').innerHTML = D.rotorArrows(j, fit, { W: Wtop, weights: wlist, extra, scaleG, arc });
    $('legend').innerHTML = fit.ok ? '<span style="color:#5E5E5E">━ O unbalance as found</span> · <span style="color:#D85A30">━ weights</span> · <span style="color:#0F6E56">┅ R left over</span>' : '';
  } else {
    $('disp').innerHTML = D.sideArrows(j, fit, Wtop, ui.offset, runLabel, { dots: panel !== 2 });
    $('legend').innerHTML = '<span style="color:#5E5E5E">━ O free run</span> · <span style="color:#D85A30">━ weight effect</span> · <span style="color:#0F6E56">┅ R result</span>' + (panel === 2 ? '' : ' · ○ measured runs');
  }
  // message
  const msg = [];
  const confTag = fit.ok ? `<span class="conf ${conf.level}">${conf.level} confidence</span>` : '';
  if (dir && dir.reversed) msg.push(`<div class="warnbox">The runs fit much better with the <b>opposite angle direction</b>. Check the vane numbering or the analyzer convention. <button data-act="flipconv">Switch direction</button></div>`);
  if (!fit.ok) msg.push(page === 'trial' ? 'Add the trial weight (swipe right), run the machine, then enter the trial readings.' : 'Enter the free run and at least one weighted run to get a correction.');
  else if (panel === 2) {
    const p = fit.pred(Wsim);
    const remG = M.mag(M.sub(Wsim, fit.Wbest)), r = M.num(c.radius), up = M.uper(c);
    msg.push(`Simulating ${simW.length ? simW.map(x => `${fg(x.m)} g on ${fmt(x.v, 2)}`).join(' + ') : 'no weight'} → ${Object.entries(p).map(([k, v]) => `${k} ${fmt(M.mag(v), 1)}`).join(', ')} mm/s.` + (r ? ` Remaining ≈ ${fmt(remG * r, 0)} g·mm${up ? ` (limit ${fmt(up, 0)})` : ''}.` : ''));
  } else if (page === 'trial') {
    msg.push(`${confTag} Fitted from <b>${fit.runsUsed} runs</b>. Correction with trial weights removed: <b class="o">${fmt(sug.bm, 1)} g at vane ${fmt(sug.bv, 2)}</b> (${M.splitText(sug.bm, sug.bv, g.N, step)}). Faded dot: mirror at vane ${fmt(sug.mirror, 2)}.`);
  } else {
    const p = fit.pred(fit.Wbest), r = M.num(c.radius);
    const pred = Object.entries(p).map(([k, v]) => `${k} ${fmt(M.mag(v), 1)}`).join(', ');
    const last = latestCorr(j);
    let ga = null, okG = false;
    if (last && M.runHasReadings(last) && r) {
      const remG = M.mag(M.sub(M.runWeight(last, g), fit.Wbest)), G = M.num(c.G);
      ga = M.gradeAchieved(remG * r, c); okG = ga != null && G && ga <= G;
    }
    const tiny = M.roundTo(sug.m, step) < step - 1e-9 || !M.split(sug.m, sug.v, g.N, step).some(x => x.m > 1e-9);
    let line = `${confTag} Fitted from <b>${fit.runsUsed} runs</b>. `;
    if (okG) line += `<b class="g">Within G${esc(c.G)}: quality grade ≈ ${fmt(ga, 2)} after ${esc(last.name)}. You can stop here.</b> `;
    if (tiny) line += `The next change would be only ${fmt(sug.m, 2)} g at vane ${fmt(sug.v, 2)}, smaller than your smallest weight (${fg(step)} g).`;
    else line += `${okG ? 'To improve further' : 'Next'}: <b class="o">add ${fmt(sug.m, 1)} g at vane ${fmt(sug.v, 2)}</b> (${M.splitText(sug.m, sug.v, g.N, step)}), or replace all with ${fmt(sug.bm, 1)} g at vane ${fmt(sug.bv, 2)}. Predicted ${pred} mm/s.`;
    if (ga != null && !okG) line += ` Quality grade after ${esc(last.name)} ≈ <b class="b">${fmt(ga, 2)}</b> / (${esc(c.G)}).`;
    msg.push(line);
  }
  $('msg').innerHTML = msg.join('');
  // readings tags
  const tags = [];
  const fs = speed.find(x => x.id === run.id);
  if (fs && fs.flag) tags.push(tag('bad', `Speed ${fmt(fs.diff, 1)}% vs free run`));
  for (const k of ['V', 'H']) {
    const s = M.runSensor(run, k), f0 = M.runSensor(free, k); if (!s) continue;
    if (f0) {
      const da = (M.mag(s.v) / M.mag(f0.v) - 1) * 100, dp = M.n360(M.ang(s.v) - M.ang(f0.v) + 180) - 180;
      if (page === 'trial') tags.push(tag(Math.abs(da) >= 30 || Math.abs(dp) >= 30 ? 'ok' : 'bad', `${k} ${da > 0 ? '+' : ''}${fmt(da, 0)}% · ${dp > 0 ? '+' : ''}${fmt(dp, 0)}°`));
      else tags.push(tag(da < 0 ? 'ok' : 'bad', `${k} ${da > 0 ? '+' : ''}${fmt(da, 0)}% vs free`));
    }
    const z = M.zoneOf(M.mag(s.v), c); if (page === 'corr') tags.push(tag(z === 'D' ? 'bad' : z === 'C' ? 'warn' : 'ok', `${k} zone ${z}`));
    if (M.mag(s.v) < 1) tags.push(tag('warn', `${k} under 1 mm/s: phase less reliable`));
    const fsn = fit.sensors?.[k];
    if (fsn && fsn.nRows >= 3 && fsn.res[run.id] != null) {
      // a run "fits" when the model misses it by less than 15% of its own reading or 10% of the largest reading on this sensor
      const big = Math.max(...j.runs.map(r => M.runSensor(r, k)).filter(Boolean).map(x => M.mag(x.v)));
      const e = fsn.res[run.id], lim = Math.max(0.5, 0.15 * M.mag(s.v), 0.1 * big);
      tags.push(tag(e <= lim ? 'ok' : 'bad', `${k} fit ${e <= lim ? '✓' : '✗'} off by ${fmt(e, 2)}`));
    }
  }
  if (page === 'trial') {
    const anyOk = ['V', 'H'].some(k => { const s = M.runSensor(run, k), f0 = M.runSensor(free, k); if (!s || !f0) return false; const da = (M.mag(s.v) / M.mag(f0.v) - 1) * 100, dp = M.angDiff(M.ang(s.v), M.ang(f0.v)); return Math.abs(da) >= 30 || dp >= 30; });
    if (M.runHasReadings(run)) tags.push(tag(anyOk ? 'ok' : 'bad', anyOk ? '30/30 rule met' : 'Below 30/30'));
  }
  if (run.use === false) tags.push(tag('bad', 'Not used in fit'));
  if ($('chk')) $('chk').innerHTML = tags.join('');
  // advice (weak trial)
  const adv = $('advice');
  if (adv) {
    adv.innerHTML = '';
    if (page === 'trial' && M.runHasReadings(run)) {
      const a = weakTrialAdvice(j, run, g, step);
      if (a) adv.innerHTML = `<div class="warnbox">${a.text} <button data-act="maketrial" data-m="${a.m}" data-v="${a.v}">Create ${esc(nextName(j, 'trial'))} with this</button></div>`;
    }
  }
  // weights panel totals
  const wt = $('wtot'); if (wt) { const W = M.runWeight(run, g); wt.textContent = run.w.length ? `Equivalent single weight: ${fmt(M.mag(W), 2)} g at vane ${fmt(vaneOf(g, W), 2)}` : ''; }
  const tsug = $('tsug');
  if (tsug) {
    const ts = M.trialSuggestion(c), hv = [];
    for (const k of ['V', 'H']) { const s = M.runSensor(free, k); if (s) hv.push(M.heavySpot(M.ang(s.v), k === 'V' ? c.vAng : c.hAng, c).beta); }
    let t = '';
    if (ts) t += `Suggested trial ≈ ${fmt(M.roundTo(ts.g, step) || ts.g, 2)} g (${ts.pct}% force). `;
    if (hv.length) { const mean = M.ang(hv.reduce((s, b) => M.add(s, M.C(1, b)), M.Z)); const sv = g.vaneOfBeta(M.n360(mean + 180)); t += `Safer side: vane ${fmt(sv, 1)}. `; if (ts) t += `<button data-act="usesug" data-m="${fmt(M.roundTo(ts.g, step) || ts.g, 2)}" data-v="${fmt(sv, 1)}">Use</button>`; }
    tsug.innerHTML = t;
  }
  // simulation panel outputs
  if ($('sw_wo')) {
    $('sw_wo').textContent = `${fg(M.num(j.sim.w) || 0)} g`;
    $('sw_po').textContent = `vane ${fmt(M.num(j.sim.v) || 0, 2)}`;
    $('sw_split').textContent = simW.length ? simW.map(x => { const cp = M.composition(x.m, c); return `${fg(x.m)} g${cp ? ` (${cp})` : ''} on ${fmt(x.v, x.v % 1 ? 2 : 0)}`; }).join(' + ') : '';
    $('simbase').textContent = page === 'corr' ? 'added to the weights now on the rotor' : 'from the free run (trial weights removed)';
    const p = fit.ok ? fit.pred(Wsim) : null;
    const pc = (a, b) => { const d = (a / b - 1) * 100; return `<span class="${d < 0 ? 'g' : 'b'}">${d > 0 ? '+' : ''}${fmt(d, 0)}%</span>`; };
    let worst = 0, worstK = '';
    for (const k of ['V', 'H']) {
      const v = p?.[k], f0 = M.runSensor(free, k);
      $(`p${k}a`).textContent = v ? fmt(M.mag(v)) : '–';
      $(`p${k}p`).textContent = v ? fmt(ui.offset ? M.normPhase(M.ang(v), k === 'V' ? c.vAng : c.hAng, c) : M.ang(v), 1) : '–';
      $(`p${k}c`).innerHTML = v && f0 ? pc(M.mag(v), M.mag(f0.v)) : '–';
      if (v) {
        const sens = fit.sensors[k], unc = { High: 0.1, Medium: 0.2, Low: 0.35 }[conf.level] * M.mag(M.mul(sens.a, S)) + (sens.nRows >= 3 ? sens.rms : 0);
        const wc = M.mag(v) + unc; if (wc > worst) { worst = wc; worstK = k; }
      }
    }
    const mv = $('sw_move');
    if (mv) {
      if (trialW && M.mag(trialW) > 0 && simW.length && M.mag(S) > 0) {
        const dv = ((vaneOf(g, S) - vaneOf(g, trialW)) % g.N + 1.5 * g.N) % g.N - g.N / 2;
        const turn = ((M.ang(S) - M.ang(trialW)) % 360 + 540) % 360 - 180, k = M.mag(S) / M.mag(trialW);
        mv.innerHTML = `Weight moved <b>${dv >= 0 ? '+' : ''}${fmt(dv, 2)} vanes</b> from the trial position, size <b>× ${fmt(k, 2)}</b>. The red effect arrows turn <b>${turn >= 0 ? '+' : ''}${fmt(turn, 0)}°</b> (${Math.abs(turn) < 0.5 ? 'not turned' : turn > 0 ? 'clockwise on the plot, phase up' : 'anticlockwise on the plot, phase down'}) and are × ${fmt(k, 2)} as long. O stays fixed.`;
      } else mv.textContent = '';
    }
    const safe = $('sw_safe');
    if (p && worst) { const z = M.zoneOf(worst, c); safe.innerHTML = `<span class="${z === 'D' ? 'b' : 'g'}">Worst case ≈ ${fmt(worst, 1)} mm/s on ${worstK} (zone ${z})${z === 'D' ? ' — check before fitting this weight' : ''}</span>`; }
    else safe.textContent = fit.ok ? '' : 'To simulate, the app needs the free run and one run with a weight: add the trial weight (swipe right) and the trial run readings.';
    const fb = document.querySelector('[data-act="fill"]');
    if (fb && sug) fb.textContent = page === 'corr' ? `Fill with suggestion (add ${fmt(sug.m, 1)} g · vane ${fmt(sug.v, 2)})` : `Fill with suggestion (${fmt(sug.bm, 1)} g · vane ${fmt(sug.bv, 2)})`;
  }
}

function weakTrialAdvice(j, run, g, step) {
  const free = freeRun(j); let best = 0, ok = false, dpMax = 0;
  for (const k of ['V', 'H']) {
    const s = M.runSensor(run, k), f0 = M.runSensor(free, k); if (!s || !f0) continue;
    const E = M.sub(s.v, f0.v), r = M.mag(E) / M.mag(f0.v), da = Math.abs(M.mag(s.v) / M.mag(f0.v) - 1), dp = M.angDiff(M.ang(s.v), M.ang(f0.v));
    best = Math.max(best, r); dpMax = Math.max(dpMax, dp); if (da >= 0.3 || dp >= 30) ok = true;
  }
  if (ok || !run.w.length) return null;
  const Wt = M.runWeight(run, g), mt = M.mag(Wt);
  if (!(mt > 0)) return null;
  const factor = best < 0.05 && dpMax < 10 ? 2 : Math.min(4, Math.max(1.5, 0.35 / Math.max(best, 0.05)));
  const m = M.roundTo(mt * factor, step) || mt * factor;
  const fit = M.fitJob(j);
  let v = vaneOf(g, Wt);
  if (fit.ok) v = vaneOf(g, fit.Wbest);
  const how = factor === 2 && best < 0.05 ? 'No clear effect: double the weight' : `Effect too small (${fmt(best * 100, 0)}% of the free run)`;
  return { m: fmt(m, 2), v: fmt(v, 2), text: `${how}. Next trial: <b>${fmt(m, 2)} g at vane ${fmt(v, 2)}</b>, placed where it should reduce the vibration.` };
}

// ---------- sheets ----------
function renderSheet() {
  const el = $('sheet'); if (!el) return;
  if (!ui.sheet) { el.innerHTML = ''; el.className = ''; return; }
  const j = job(), c = j.cfg;
  el.className = 'dim';
  if (ui.sheet === 'cfg') {
    const seg = (f, opts) => `<div class="seg">${opts.map(([v, t]) => `<button data-act="cfgseg" data-f="${f}" data-v="${v}" class="${String(c[f]) === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    const inp = (f, unit, mode = 'decimal') => `<span class="iv"><input data-act="cfgin" data-f="${f}" value="${esc(c[f])}" inputmode="${mode}">${unit ? `<small>${unit}</small>` : ''}</span>`;
    const up = M.uper(c);
    el.innerHTML = `<div class="sheet" role="dialog" aria-label="Configuration"><div class="sh"><b>Configuration</b><button class="ib" data-act="close" aria-label="Close">${ICON.x}</button></div>
     <div class="sec">Job</div>
     <div class="row2"><span>Name</span><span class="iv full"><input data-act="job" data-f="name" value="${esc(j.name)}" aria-label="Job name"></span></div>
     <div class="row2"><span>Date</span><span class="iv"><input data-act="job" data-f="date" value="${esc(j.date)}" type="date" class="date" aria-label="Date"></span></div>
     <div class="sec">Machine</div>
     <div class="row2"><span>Rotation (seen from motor side)</span>${seg('rot', [['cw', 'Clockwise'], ['ccw', 'Anticlock.']])}</div>
     <div class="row2"><span>Viewing side</span>${seg('side', [['motor', 'Motor'], ['fan', 'Fan']])}</div>
     <div class="row2"><span>Speed</span>${inp('rpm', 'rpm')}</div><div class="note r2" id="hz">${M.num(c.rpm) ? `= ${fmt(M.num(c.rpm) / 60)} Hz` : ''}</div>
     <div class="row2"><span>Rotor mass</span>${inp('mass', 'kg')}</div>
     <div class="row2"><span>Weight radius</span>${inp('radius', 'mm')}</div>
     <div class="sec">Vanes / positions</div>
     <div class="row2"><span>Number</span>${inp('vanes', '', 'numeric')}</div>
     <div class="row2"><span>Numbering</span>${seg('num', [['with', 'With rotation'], ['against', 'Against']])}</div>
     <div class="note r2">Vane 0 is where the reflective tape is.</div>
     <div class="sec">Sensor placement (angle from top, in rotation direction)</div>
     <div class="row2"><span>Tacho</span>${inp('tacho', '°')}</div>
     <div class="row2"><span>V sensor</span>${inp('vAng', '°')}</div>
     <div class="row2"><span>H sensor</span>${inp('hAng', '°')}</div>
     <div class="sec">Balance grade (ISO 21940-11)</div>
     <button class="rowbtn" data-act="gsheet"><span>G grade</span><span>G${esc(c.G)}${up ? ` · ${fmt(up, 0)} g·mm` : ''} ›</span></button>
     <div class="sec">Vibration limits (ISO 10816-3 / 20816-3:2022)</div>
     <div class="row2"><span>Machine group</span>${seg('group', [['1', 'Group 1 (>300 kW)'], ['2', 'Group 2']])}</div>
     <div class="row2"><span>Foundation</span>${seg('found', [['rigid', 'Rigid'], ['flexible', 'Flexible']])}</div>
     <div class="sec">Weights you have</div>
     <div class="row2"><span>Sizes</span><span class="iv wide"><input data-act="cfgin" data-f="have" value="${esc(c.have)}" placeholder="1, 2, 5"><small>g</small></span></div>
     <div class="note r2">Suggestions are rounded to the smallest size (${fg(M.weightStep(c))} g).</div>
     <div class="sec">Advanced</div>
     <div class="row2"><span>System lag L</span>${inp('lag', '°')}</div><div class="note r2">For the heavy-spot estimate only. About 45° below resonance, 135° above.</div>
     <div class="row2"><span>Trial force</span>${inp('trialPct', '%')}</div><div class="note r2">Blank = 10% (5% above 3600 rpm).</div>
     <div class="row2"><span>Analyzer angle direction</span>${seg('conv', [['acoem', 'Acoem / OnePROD'], ['opp', 'Opposite']])}</div>
     <div class="note r2">Checked against real jobs balanced with the Falcon. The app warns if your runs suggest the other direction.</div>
     <button class="pri block" data-act="close">Done</button></div>`;
  } else if (ui.sheet === 'g') {
    const M_ = M.num(c.mass), n = M.num(c.rpm);
    el.innerHTML = `<div class="sheet" role="dialog" aria-label="Balance grade"><div class="sh"><b>Balance grade (ISO 21940-11)</b><button class="ib" data-act="cfg" aria-label="Back">${ICON.x}</button></div>
     <p class="note pad2">Lower G means tighter balance. Most fans and blowers use G6.3. ${M_ && n ? `Limits for ${M_} kg at ${n} rpm.` : 'Enter rotor mass and speed to see the limits.'}</p>
     ${M.G_GRADES.map(x => { const u = M_ && n ? 9549 * x.G * M_ / n : null; return `<button class="gopt ${String(c.G) === String(x.G) ? 'on' : ''}" data-act="gpick" data-v="${x.G}"><span class="t"><b>G${x.G}</b><b>${u ? fmt(u, 0) + ' g·mm' : ''}</b></span><span>${x.txt}</span></button>`; }).join('')}
     <button class="pri block" data-act="cfg">Back to Configuration</button></div>`;
  } else if (ui.sheet === 'photo') {
    el.innerHTML = `<div class="sheet photoview" role="dialog" aria-label="Analyzer photo"><div class="sh"><b>${esc(ui.photo.k || '')} photo</b><button class="ib" data-act="close" aria-label="Close">${ICON.x}</button></div>
     <img id="phimg" alt="Photo of the analyzer screen"><p class="note pad2" id="phvals"></p></div>`;
    { const rd = curRun().rd.find(x => x.ph && Object.values(x.ph).includes(ui.photo.id)), k = ui.photo.k;
      if (rd && k) $('phvals').textContent = `In the app: ${k} ${rd[k].a || '?'} mm/s, phase ${rd[k].p || '?'}°, speed ${rd.sp || '?'} Hz. Orange boxes were hard to read.`; }
    import('./photo.js').then(P => P.photoURL(ui.photo.id)).then(u => { const im = $('phimg'); if (im && u) { im.src = u; im.onload = () => URL.revokeObjectURL(u); } else if (im) im.alt = 'Photo not found on this phone'; }).catch(() => {});
  } else if (ui.sheet === 'jobs') {
    el.innerHTML = `<div class="sheet" role="dialog" aria-label="Jobs"><div class="sh"><b>Jobs on this phone</b><button class="ib" data-act="close" aria-label="Close">${ICON.x}</button></div>
     ${st.jobs.map(x => `<button class="jobrow ${x.id === st.cur ? 'on' : ''}" data-act="openjob" data-id="${x.id}"><b>${esc(x.name)}</b><span>${esc(x.date)} · ${x.runs.length} runs</span></button>`).join('')}
     <div class="btns"><button class="pri" data-act="newjob">New job</button><button data-act="dupjob">Duplicate</button><button data-act="deljob" class="del">${ui.delArm === 'job' ? 'Tap again to delete' : 'Delete'}</button></div>
     <div class="btns"><button data-act="export">Export job file</button><label class="filebtn">Import job file<input type="file" accept=".json,application/json" data-act="import" hidden></label></div>
     <p class="note pad2">Jobs are saved only on this phone. Export a job file to back it up or send it to a colleague.</p></div>`;
  }
}

// ---------- reading values from analyzer photos ----------
const runPhotos = r => r.rd.flatMap(rd => Object.values(rd.ph || {}));
const dropPhotos = ids => { if (ids.length) import('./photo.js').then(P => P.deletePhotos(ids)).catch(() => {}); };
function photoBox(html, cls = '') {
  const el = $('photomsg'); if (el) el.innerHTML = `<div class="pm ${cls}">${html}</div>`;
}
function photoProgress(text, p) {
  photoBox(`<div>${esc(text)}</div><div class="bar"><i style="width:${Math.round(Math.max(0.03, Math.min(1, p)) * 100)}%"></i></div>`);
}
let sensorWait = null;
function askSensor(tag, r) {
  return new Promise(res => {
    sensorWait = res;
    photoBox(`${esc(tag)}Read ${r.values.amp ?? '?'} mm/s ∠${r.values.phase ?? '?'}°, but could not tell the sensor from the photo. Which sensor is it?
      <div class="btns"><button class="pri" data-act="pickV">V</button><button class="pri" data-act="pickH">H</button><button data-act="pickNone">Skip</button></div>`, 'warn');
  });
}
const REASON = {
  'no-screen': 'could not find the analyzer screen (the yellow plot). Take the photo straight on with the whole screen in the picture.',
  'not-measurement': 'this is not a measurement screen. Take the photo on the screen showing Amplitude, Phase and Speed.',
  'no-values': 'could not read the values. Hold the phone a little closer, keep it steady and avoid glare.',
  'not-read': 'could not read Amplitude and Phase. Make sure the analyzer shows the measurement screen, then take the photo a little closer, steady and without glare.',
};
function runMismatch(run, pr) {
  if (!pr) return '';
  const isCorr = t => t === 'corr' || t === 'trim';
  const n = +(run.name.match(/\d+/)?.[0] || 0);
  const same = pr.type === run.type ? (run.type !== 'trial' || !pr.n || pr.n === n) : isCorr(pr.type) && isCorr(run.type);
  if (same) return '';
  const said = { free: 'Free run', trial: `Trial run ${pr.n || ''}`.trim(), corr: 'Balancing weight', trim: `Trim ${pr.n || ''}`.trim() }[pr.type];
  return `the photo says "${said}" but you are filling ${run.name}. Check you are on the right run.`;
}
function applyReading(run, sensor, r, photoId, batch) {
  const v = r.values, chk = new Set(r.check);
  const start = Math.min(batch.start, run.rd.length - 1);
  const empty = rd => rd[sensor].a === '' && rd[sensor].p === '';
  let k = run.rd.findIndex((rd, n) => n >= start && empty(rd));
  if (k < 0) k = run.rd.findIndex(empty);
  if (k < 0) { run.rd.push(S.blankReading()); k = run.rd.length - 1; }
  const rd = run.rd[k];
  rd[sensor].a = v.amp != null ? String(v.amp) : '';
  rd[sensor].p = v.phase != null ? v.phase.toFixed(1) : '';
  rd.chk = rd.chk || {};
  rd.chk[sensor] = { a: chk.has('amp') || v.amp == null, p: chk.has('phase') || v.phase == null };
  if (v.speed != null) {
    if (rd.sp === '') { rd.sp = v.speed.toFixed(2); rd.spN = 1; rd.chk.sp = chk.has('speed'); }
    else if (rd.spN) { rd.sp = ((+rd.sp * rd.spN + v.speed) / (rd.spN + 1)).toFixed(2); rd.spN++; rd.chk.sp = rd.chk.sp || chk.has('speed'); }
  } else if (rd.sp === '') rd.chk.sp = true;
  if (photoId) { rd.ph = rd.ph || {}; rd.ph[sensor] = photoId; }
  ui.reading[run.id] = k;
  batch.lines.push(`<b>${sensor}</b> ${esc(rd[sensor].a || '?')} mm/s ∠${esc(rd[sensor].p || '?')}°${v.speed != null ? ` · ${v.speed.toFixed(2)} Hz` : ''}${run.rd.length > 1 ? ` (reading ${k + 1})` : ''}`);
  if (r.check.length) batch.checks++;
}
async function readPhotos(files) {
  if (!files.length) return;
  const j = job(), run = curRun();
  const batch = { jobId: j.id, runId: run.id, before: JSON.parse(JSON.stringify(run.rd)), photos: [], lines: [], warn: [], checks: 0, start: Math.min(ui.reading[run.id] || 0, run.rd.length - 1) };
  ui.batch = null; ui.photoMsg = null;
  photoProgress('Starting…', 0.02);
  let P;
  try { P = await import('./photo.js'); }
  catch (e) { photoBox('Could not load the photo reader. Check the internet connection the first time you use it.', 'warn'); return; }
  for (let i = 0; i < files.length; i++) {
    const tag = files.length > 1 ? `Photo ${i + 1} of ${files.length}: ` : '';
    let r;
    try { r = await P.readPhoto(files[i], (p, text) => photoProgress(tag + text, p)); }
    catch (e) { batch.warn.push(`${tag}could not read this photo${navigator.onLine ? '' : ' (the reader needs internet the first time)'}.`); continue; }
    if (!r.ok) { batch.warn.push(tag + REASON[r.reason]); continue; }
    let sensor = r.title.sensor;
    if (!sensor) sensor = await askSensor(tag, r);
    if (!sensor) { batch.warn.push(tag + 'skipped.'); continue; }
    const id = await P.savePhoto(r.blob).catch(() => null);
    if (id) batch.photos.push(id);
    applyReading(run, sensor, r, id, batch);
    const mm = runMismatch(run, r.title.run); if (mm) batch.warn.push(tag + mm);
  }
  persist();
  let html = '';
  if (batch.lines.length) html += `<div><b>Filled from photo${batch.lines.length > 1 ? 's' : ''}:</b> ${batch.lines.join(' · ')}</div>${batch.checks ? '<div>Orange boxes: please check them against the photo.</div>' : ''}`;
  if (batch.warn.length) html += batch.warn.map(w => `<div class="b">${esc(w)}</div>`).join('');
  html += `<div class="btns">${batch.lines.length ? '<button data-act="undophoto">Undo</button><button class="pri" data-act="okphoto">Looks right</button>' : '<button data-act="okphoto">OK</button>'}</div>`;
  ui.batch = batch.lines.length ? batch : null;
  ui.photoMsg = { runId: run.id, html: `<div class="pm ${batch.warn.length ? 'warn' : 'ok'}">${html}</div>` };
  render();
}

// ---------- events ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT') return;
  const a = b.dataset.act, j = job();
  if (a !== 'deljob' && a !== 'delrun') ui.delArm = null;
  switch (a) {
    case 'page': ui.page = b.dataset.v; render(); window.scrollTo(0, 0); break;
    case 'view': ui.view = b.dataset.v; document.querySelectorAll('[data-act="view"]').forEach(x => x.classList.toggle('on', x === b)); refresh(); break;
    case 'off': ui.offset = b.dataset.v === '1'; document.querySelectorAll('[data-act="off"]').forEach(x => x.classList.toggle('on', x === b)); refresh(); break;
    case 'cfg': ui.sheet = 'cfg'; renderSheet(); break;
    case 'gsheet': ui.sheet = 'g'; renderSheet(); break;
    case 'jobs': ui.sheet = 'jobs'; renderSheet(); break;
    case 'close': ui.sheet = null; show(); break;
    case 'cfgseg': j.cfg[b.dataset.f] = b.dataset.v; persist(); show(); break;
    case 'gpick': j.cfg.G = b.dataset.v; persist(); ui.sheet = 'cfg'; show(); break;
    case 'flipconv': j.cfg.conv = j.cfg.conv === 'opp' ? 'acoem' : 'opp'; persist(); render(); break;
    case 'openjob': st.cur = b.dataset.id; persist(); ui.sheet = null; ui.reading = {}; show(); break;
    case 'newjob': { const n = S.newJob(); st.jobs.unshift(n); st.cur = n.id; persist(); ui.sheet = 'cfg'; ui.page = 'lab'; show(); break; }
    case 'dupjob': { const c = JSON.parse(JSON.stringify(j)); c.id = S.uid(); c.name += ' (copy)'; st.jobs.unshift(c); st.cur = c.id; persist(); show(); break; }
    case 'deljob':
      if (ui.delArm !== 'job') { ui.delArm = 'job'; renderSheet(); break; }
      ui.delArm = null; dropPhotos(j.runs.flatMap(runPhotos)); st.jobs = st.jobs.filter(x => x.id !== j.id); if (!st.jobs.length) st.jobs.push(S.newJob()); st.cur = st.jobs[0].id; persist(); show(); break;
    case 'export': S.exportJob(j); break;
    case 'selrun': j.sel[ui.page] = b.dataset.id; persist(); render(); break;
    case 'newrun': {
      const type = ui.page === 'trial' ? 'trial' : (runsOf(j, ['corr']).length ? 'trim' : 'corr');
      const base = ui.page === 'corr' ? (latestCorr(j)?.w || []) : [];
      const r = S.newRun(type, nextName(j, type), base); j.runs.push(r); j.sel[ui.page] = r.id; ui.panel[ui.page] = 0; persist(); render(); break;
    }
    case 'delrun': {
      const r = selRun(j, ui.page);
      if (ui.delArm !== r.id) { ui.delArm = r.id; render(); break; }
      ui.delArm = null; dropPhotos(runPhotos(r)); j.runs = j.runs.filter(x => x.id !== r.id); delete j.sel[ui.page]; persist(); render(); break;
    }
    case 'use': { const r = selRun(j, ui.page); r.use = r.use === false; persist(); render(); break; }
    case 'rdi': { const r = curRun(); ui.reading[r.id] = +b.dataset.i; render(); break; }
    case 'rdadd': { const r = curRun(); const prev = r.rd[r.rd.length - 1]; r.rd.push({ ...S.blankReading(), sp: prev?.sp || '' }); ui.reading[r.id] = r.rd.length - 1; persist(); render(); break; }
    case 'rddel': { const r = curRun(); if (r.rd.length > 1) { const [gone] = r.rd.splice(ui.reading[r.id] || 0, 1); dropPhotos(Object.values(gone.ph || {})); ui.reading[r.id] = 0; persist(); render(); } break; }
    case 'wdel': { const r = selRun(j, ui.page); r.w.splice(+b.dataset.i, 1); persist(); render(); break; }
    case 'asplit': j.sim.addSplit = b.dataset.v === '1'; persist(); document.querySelectorAll('[data-act="asplit"]').forEach(x => x.classList.toggle('on', x === b)); break;
    case 'ssplit': j.sim.split = b.dataset.v === '1'; persist(); document.querySelectorAll('[data-act="ssplit"]').forEach(x => x.classList.toggle('on', x === b)); refresh(); break;
    case 'wadd': {
      const m = M.num($('aw_m').value), v = M.num($('aw_v').value), g = M.geom(j.cfg), err = $('awerr');
      if (!(m > 0)) { err.innerHTML = '<span class="b">Enter a weight above 0 g</span>'; break; }
      if (v == null || v < 0 || v >= g.N) { err.innerHTML = `<span class="b">Position must be 0 to ${g.N - 0.01}</span>`; break; }
      const r = selRun(j, ui.page); addWeights(r, j.sim.addSplit ? M.split(m, v, g.N, M.weightStep(j.cfg)) : [{ m, v }]); persist(); render(); break;
    }
    case 'usesug': { if ($('aw_m')) { $('aw_m').value = b.dataset.m; $('aw_v').value = b.dataset.v; } break; }
    case 'fill': {
      const mdl = model(); if (!mdl.fit.ok) break;
      const W_now = ui.page === 'corr' ? (latestCorr(j) ? M.runWeight(latestCorr(j), mdl.g) : M.Z) : M.Z;
      setSim(j, mdl.g, M.sub(mdl.fit.Wbest, W_now)); refresh(); break;
    }
    case 'addsim': {
      const g = M.geom(j.cfg), ws = simWeights(j, g, M.weightStep(j.cfg)); if (!ws.length) break;
      const cur = selRun(j, ui.page);
      let target = cur;
      if (M.runHasReadings(cur) && cur.w.length) {
        // this run was measured with its own weights, so the new weight is for the next run
        const last = latestCorr(j);
        if (last && last.id !== cur.id && !M.runHasReadings(last)) target = last;
        else {
          const type = runsOf(j, ['corr']).length ? 'trim' : 'corr';
          // Trial page: trial weights removed. Correction page: added to the weights now on the rotor.
          target = S.newRun(type, nextName(j, type), ui.page === 'trial' ? [] : (last?.w || []));
          j.runs.push(target);
        }
      }
      addWeights(target, ws);
      const what = ws.map(x => `${fg(x.m)} g on ${Math.round(x.v * 100) / 100}`).join(' + ');
      if (target === cur) ui.flash = `Added ${what} to ${cur.name}.`;
      else { ui.flash = `Added ${what} to ${target.name}, the next run after ${cur.name}.`; ui.page = 'corr'; j.sel.corr = target.id; }
      ui.panel[ui.page] = 0; window.scrollTo(0, 0); persist(); render(); break;
    }
    case 'pickV': case 'pickH': case 'pickNone': { const f = sensorWait; sensorWait = null; f?.(a === 'pickV' ? 'V' : a === 'pickH' ? 'H' : null); break; }
    case 'undophoto': {
      const b = ui.batch; ui.batch = null; ui.photoMsg = null;
      if (b) { const r = st.jobs.find(x => x.id === b.jobId)?.runs.find(x => x.id === b.runId); if (r) r.rd = b.before; dropPhotos(b.photos); persist(); }
      render(); break;
    }
    case 'okphoto': {
      const b = ui.batch; ui.batch = null; ui.photoMsg = null;
      if (b) { const r = st.jobs.find(x => x.id === b.jobId)?.runs.find(x => x.id === b.runId); r?.rd.forEach(rd => { delete rd.chk; }); persist(); }
      render(); break;
    }
    case 'viewphoto': ui.sheet = 'photo'; ui.photo = { id: b.dataset.id, k: b.dataset.k }; renderSheet(); break;
    case 'maketrial': {
      const r = S.newRun('trial', nextName(j, 'trial'), [{ m: b.dataset.m, v: b.dataset.v }]); j.runs.push(r); j.sel.trial = r.id; ui.panel.trial = 1; persist(); render(); break;
    }
  }
});
function addWeights(r, ws) { for (const x of ws) r.w.push({ m: fg(x.m), v: String(Math.round(x.v * 100) / 100) }); }
function curRun() { const j = job(); return ui.page === 'lab' ? freeRun(j) : selRun(j, ui.page); }

document.addEventListener('input', e => {
  const t = e.target, a = t.dataset.act; if (!a) return;
  const j = job();
  if (a === 'rd') {
    const r = curRun(), i = ui.reading[r.id] || 0, rd = r.rd[i], k = t.dataset.k;
    if (k === 'sp') { rd.sp = t.value; rd.spN = 0; if (rd.chk) rd.chk.sp = false; }
    else { rd[k][t.dataset.f] = t.value; if (rd.chk?.[k]) rd.chk[k][t.dataset.f] = false; }
    t.classList.remove('chk'); persist(); refresh();
  }
  else if (a === 'w') { const r = selRun(j, ui.page); r.w[+t.dataset.i][t.dataset.f] = t.value; persist(); refresh(); }
  else if (a === 'sim') { j.sim[t.dataset.f] = t.value; persist(); refresh(); }
  else if (a === 'cfgin') { j.cfg[t.dataset.f] = t.value; persist(); const hz = $('hz'); if (hz && t.dataset.f === 'rpm') hz.textContent = M.num(t.value) ? `= ${fmt(M.num(t.value) / 60)} Hz` : ''; render(); }
  else if (a === 'job') { j[t.dataset.f] = t.value; persist(); render(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.act === 'photo') { const files = [...(t.files || [])]; t.value = ''; readPhotos(files); return; }
  if (t.dataset.act !== 'import' || !t.files?.[0]) return;
  try { const jb = await S.importJob(t.files[0]); st.jobs.unshift(jb); st.cur = jb.id; persist(); ui.sheet = null; show(); }
  catch (err) { alert('Could not import: ' + err.message); }
});

show();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
