// Jobs are kept on this device only (localStorage). Export/import a job as a JSON file for backup or sharing.
const KEY = 'fieldBalancing.v1';
export const uid = () => Math.random().toString(36).slice(2, 10);
export const today = () => new Date().toISOString().slice(0, 10);

export const defaultCfg = () => ({
  rot: 'cw', side: 'motor', vanes: '10', num: 'with', conv: 'acoem',
  rpm: '', mass: '', radius: '', tacho: '0', vAng: '0', hAng: '270',
  G: '6.3', lag: '45', have: '1, 2, 5', group: '2', found: 'rigid', trialPct: '',
});
export const blankReading = () => ({ V: { a: '', p: '' }, H: { a: '', p: '' }, sp: '' });
export const newRun = (type, name, w = []) => ({ id: uid(), type, name, w: w.map(x => ({ ...x })), rd: [blankReading()], use: true, ts: new Date().toISOString() });

export function newJob(name = 'New job') {
  return { id: uid(), name, date: today(), cfg: defaultCfg(), runs: [newRun('free', 'Free run')], sel: {}, sim: { w: '0', v: '0', split: false } };
}

const R = (V, H, sp) => ({ V: { a: V ? String(V[0]) : '', p: V ? String(V[1]) : '' }, H: { a: H ? String(H[0]) : '', p: H ? String(H[1]) : '' }, sp: sp ? String(sp) : '' });
// Practice data made from a known model (not a real job), so you can try every page.
function exampleDemo() {
  const j = newJob('Example: 10-vane blower (practice data)');
  j.date = '2026-12-01';
  Object.assign(j.cfg, { vanes: '10', rpm: '2950', mass: '25', radius: '160', tacho: '0', vAng: '0', hAng: '270', have: '0.5, 1, 2' });
  j.runs = [
    { ...newRun('free', 'Free run'), rd: [R([9.4, 62.0], [7.1, 338.0], 49.17)] },
    { ...newRun('trial', 'Trial 1', [{ m: '2', v: '4' }]), rd: [R([4.37, 55.0], [2.75, 323.4], 49.15)] },
    { ...newRun('corr', 'Correction', [{ m: '0.5', v: '3' }, { m: '3', v: '4' }]), rd: [R([0.64, 34.4], [0.60, 199.7], 49.16)] },
  ];
  return j;
}

export function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
  if (!s || !Array.isArray(s.jobs) || !s.jobs.length) {
    const a = exampleDemo();
    s = { v: 1, cur: a.id, jobs: [a] };
  }
  s.jobs.forEach(fixJob);
  if (!s.jobs.find(j => j.id === s.cur)) s.cur = s.jobs[0].id;
  return s;
}
export function fixJob(j) {
  j.cfg = { ...defaultCfg(), ...(j.cfg || {}) };
  j.runs = Array.isArray(j.runs) ? j.runs : [];
  if (!j.runs.find(r => r.type === 'free')) j.runs.unshift(newRun('free', 'Free run'));
  j.runs.forEach(r => { r.w = r.w || []; r.rd = r.rd && r.rd.length ? r.rd : [blankReading()]; if (r.use === undefined) r.use = true; if (!r.id) r.id = uid(); });
  j.sel = j.sel || {}; j.sim = { w: '0', v: '0', split: false, ...(j.sim || {}) };
  return j;
}
let warned = false;
export function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); }
  catch (e) { if (!warned) { warned = true; alert('Could not save on this device (storage full or blocked). Export your job as a file.'); } }
}
export function exportJob(job) {
  const blob = new Blob([JSON.stringify({ app: 'field-balancing', v: 1, job }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${job.name.replace(/[^\w\- ]+/g, '').trim() || 'job'} ${job.date}.balancing.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export async function importJob(file) {
  const txt = await file.text();
  const d = JSON.parse(txt);
  const job = d && d.job ? d.job : d;
  if (!job || !Array.isArray(job.runs)) throw new Error('Not a balancing job file');
  job.id = uid();
  return fixJob(job);
}
