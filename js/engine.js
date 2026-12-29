// Pure game rules: no DOM, no storage. A game is one plain JSON object.
export const N = 8;
const BASE = [['1',2],['11',4],['111',6],['1111',5],['11111',3],['11/11',7],['111/111',5],['111/111/111',3],
  ['10/11',6],['100/111',5],['001/111',5],['010/111',5],['110/011',3],['011/110',3],['100/100/111',3],['10/01',1.5],['100/010/001',1]];
export const SHAPES = [];
export const ROT = []; // ROT[id] = {to, map}: shape after a quarter turn, and where each block goes
{
  const byKey = {}, mats = [];
  const turn = m => m[0].map((_, x) => m.map(r => r[x]).reverse());
  for (const [s, w] of BASE) {
    let m = s.split('/').map(r => r.split('').map(Number)); const seen = {};
    for (let i = 0; i < 4; i++) { seen[JSON.stringify(m)] = m; m = turn(m); }
    const ks = Object.keys(seen);
    for (const k of ks) {
      const v = seen[k], cells = [];
      v.forEach((r, y) => r.forEach((q, x) => { if (q) cells.push([x, y]); }));
      byKey[k] = SHAPES.length; mats.push(v);
      SHAPES.push({ id: SHAPES.length, cells, w: v[0].length, h: v.length, p: w / ks.length });
    }
  }
  SHAPES.forEach((s, i) => {
    const to = byKey[JSON.stringify(turn(mats[i]))], t = SHAPES[to];
    ROT.push({ to, map: t.cells.map(c => s.cells.findIndex(o => o[0] === c[1] && o[1] === s.h - 1 - c[0])) });
  });
}
const TOTAL = SHAPES.reduce((a, s) => a + s.p, 0);

// ---- bitboards: two 32-bit halves, used for fast look-ahead when dealing ----
const MASKS = SHAPES.map(s => {
  const out = [];
  for (let y = 0; y <= N - s.h; y++) for (let x = 0; x <= N - s.w; x++) {
    let lo = 0, hi = 0;
    for (const c of s.cells) { const i = (y + c[1]) * N + x + c[0]; if (i < 32) lo |= 1 << i; else hi |= 1 << (i - 32); }
    out.push([x, y, lo, hi]);
  }
  return out;
});
const pop = v => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };
export function bits(grid) { let lo = 0, hi = 0; for (let i = 0; i < 64; i++) if (grid[i]) { if (i < 32) lo |= 1 << i; else hi |= 1 << (i - 32); } return [lo, hi]; }
function sweep(lo, hi) {
  let ml = 0, mh = 0, n = 0;
  for (let r = 0; r < 4; r++) { const m = 255 << (8 * r); if ((lo & m) === m) { ml |= m; n++; } if ((hi & m) === m) { mh |= m; n++; } }
  for (let c = 0; c < 8; c++) { const m = 0x01010101 << c; if ((lo & m) === m && (hi & m) === m) { ml |= m; mh |= m; n++; } }
  return n ? [lo & ~ml, hi & ~mh, n] : [lo, hi, 0];
}
function rough(lo, hi) { // how broken-up the board is; lower is easier to play
  return pop((lo ^ (lo >>> 1)) & 0x7f7f7f7f) + pop((hi ^ (hi >>> 1)) & 0x7f7f7f7f) + pop(lo ^ ((lo >>> 8) | (hi << 24))) + pop((hi ^ (hi >>> 8)) & 0x00ffffff);
}
export function bestMove(lo, hi, s) {
  let best = null, bv = -1e9;
  for (const m of MASKS[s]) {
    if ((lo & m[2]) | (hi & m[3])) continue;
    const a = sweep(lo | m[2], hi | m[3]), left = pop(a[0]) + pop(a[1]);
    const v = a[2] * 14 + (left ? 0 : 60) - rough(a[0], a[1]) - left * .35;
    if (v > bv) { bv = v; best = { x: m[0], y: m[1], lo: a[0], hi: a[1], n: a[2], v }; }
  }
  return best;
}
function rate(lo, hi, ids) { // play three pieces sensibly and score the result; null when it gets stuck
  let left = ids.slice(), lines = 0, last = 0, cells = 0;
  while (left.length) {
    let b = null, bi = 0;
    for (let i = 0; i < left.length; i++) { const m = bestMove(lo, hi, left[i]); if (m && (!b || m.v > b.v)) { b = m; bi = i; } }
    if (!b) return null;
    lo = b.lo; hi = b.hi; lines += b.n; last = b.v; cells += SHAPES[left[bi]].cells.length; left.splice(bi, 1);
  }
  return last + lines * 9 + cells * .8;
}

// ---- seeded random ----
export function rand(o) { o.rs = (o.rs + 0x6D2B79F5) | 0; let t = Math.imul(o.rs ^ (o.rs >>> 15), 1 | o.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; };
const pick = S => { let r = rand(S) * TOTAL; for (const s of SHAPES) if ((r -= s.p) <= 0) return s.id; return 0; };

// ---- pieces ----
export function fits(grid, s, x, y) { if (x < 0 || y < 0 || x + s.w > N || y + s.h > N) return false; for (const c of s.cells) if (grid[(y + c[1]) * N + x + c[0]]) return false; return true; }
export const anyFit = (grid, id) => { const [lo, hi] = bits(grid); return MASKS[id].some(m => !((lo & m[2]) | (hi & m[3]))); };
export const canMove = S => S.tray.some(t => t && anyFit(S.grid, t.s));
export function lines(grid) {
  const rows = [], cols = [];
  for (let i = 0; i < N; i++) { let r = true, c = true; for (let j = 0; j < N; j++) { if (!grid[i * N + j]) r = false; if (!grid[j * N + i]) c = false; } if (r) rows.push(i); if (c) cols.push(i); }
  return { rows, cols, n: rows.length + cols.length };
}
export function deal(S, boost) {
  const [lo, hi] = bits(S.grid), full = (pop(lo) + pop(hi)) / 64;
  // Kinder when the board is crowded or the game is young, tougher as the score climbs
  let help = boost ? 1 : Math.min(.95, S.help + (full > .5 ? .25 : 0) + (S.deals < 6 ? .2 : 0));
  if (S.mode === 'classic' && !boost) help = Math.max(.42, help - Math.min(.3, S.score / 60000));
  const found = [];
  for (let k = 0; k < 90 && found.length < 26; k++) {
    const ids = [pick(S), pick(S), pick(S)];
    if (ids[0] === ids[1] && ids[1] === ids[2]) continue;
    const v = rate(lo, hi, ids); if (v !== null) found.push({ ids, v });
  }
  let ids;
  if (found.length) { if (rand(S) < help) found.sort((a, b) => b.v - a.v); ids = found[Math.floor(rand(S) * Math.min(2, found.length))].ids; }
  else { const ok = SHAPES.filter(s => anyFit(S.grid, s.id)); ids = [0, 1, 2].map(() => ok.length ? ok[Math.floor(rand(S) * ok.length)].id : pick(S)); }
  let last = 0;
  S.tray = ids.map(s => { let c; do c = 1 + Math.floor(rand(S) * 7); while (c === last); last = c; return { s, c, g: SHAPES[s].cells.map(() => 0) }; });
  S.deals++;
  if (S.goal && S.goal.gems) for (const t of S.tray) {
    const need = Object.keys(S.goal.gems).filter(g => (S.got[g] || 0) < S.goal.gems[g]);
    if (need.length && rand(S) < .62) { const g = +need[Math.floor(rand(S) * need.length)]; t.g[Math.floor(rand(S) * t.g.length)] = g; if (t.g.length > 3 && rand(S) < .5) t.g[Math.floor(rand(S) * t.g.length)] = g; }
  }
  if (S.mode === 'bomb' && S.deals % 2 === 0) { const t = S.tray[Math.floor(rand(S) * 3)]; t.g[Math.floor(rand(S) * t.g.length)] = 20 + Math.max(7, 12 - Math.floor(S.deals / 12)); }
}
export function newGame(mode, cfg) {
  cfg = cfg || {};
  const S = { mode, lv: cfg.lv || 0, date: cfg.date || '', grid: cfg.grid ? cfg.grid.slice() : Array(64).fill(0), item: cfg.item ? cfg.item.slice() : Array(64).fill(0),
    tray: [null, null, null], score: 0, combo: 0, miss: 0, moves: 0, lines: 0, maxCombo: 0, clean: 0, coins: 0, goal: cfg.goal || null, par: cfg.par || 0, got: {}, help: cfg.help === undefined ? .68 : cfg.help,
    rs: cfg.seed === undefined ? (Math.random() * 2 ** 31) | 0 : cfg.seed, deals: 0, revives: 0, over: '', won: false, left: mode === 'blitz' ? 90 : 0, time: 0, undo: null, newBest: false };
  deal(S); return S;
}
const iceLeft = S => S.item.reduce((a, v) => a + (v === 11 || v === 12 ? v - 10 : 0), 0);
export function progress(S) {
  const g = S.goal, out = []; if (!g) return out;
  if (g.score) out.push({ k: 'score', need: g.score, have: Math.min(g.score, S.score) });
  if (g.gems) for (const t of Object.keys(g.gems)) out.push({ k: 'gem', t: +t, need: g.gems[t], have: Math.min(g.gems[t], S.got[t] || 0) });
  if (g.ice) out.push({ k: 'ice', need: g.ice, have: g.ice - iceLeft(S) });
  return out;
}
const done = S => { const p = progress(S); return p.length > 0 && p.every(q => q.have >= q.need); };
function hit(S, i, out) { // one block gets cleared; ice loses a layer instead of vanishing when it is thick
  if (!S.grid[i]) return;
  const it = S.item[i], e = { x: i % N, y: i >> 3, c: S.grid[i], it };
  if (it === 12) { S.item[i] = 11; e.keep = true; } else { if (it > 0 && it < 10) S.got[it] = (S.got[it] || 0) + 1; S.grid[i] = 0; S.item[i] = 0; }
  out.push(e);
}
export const LINE_PTS = [0, 10, 30, 60, 100, 150, 210, 280];
const snapshot = S => { const u = S.undo; S.undo = null; const j = JSON.stringify(S); S.undo = u; return j; };
export function place(S, i, x, y) {
  const t = S.tray[i], s = SHAPES[t.s], snap = snapshot(S), ev = { cells: [], cleared: [], x, y, s, coins: 0 };
  s.cells.forEach((c, k) => { const j = (y + c[1]) * N + x + c[0]; S.grid[j] = t.c; S.item[j] = t.g[k]; ev.cells.push(j); });
  S.tray[i] = null; S.moves++; let gain = s.cells.length;
  const f = lines(S.grid); ev.rows = f.rows; ev.cols = f.cols; ev.n = f.n;
  if (f.n) {
    S.combo++; S.miss = 0; S.lines += f.n; S.maxCombo = Math.max(S.maxCombo, S.combo);
    const seen = {}; f.rows.forEach(r => { for (let q = 0; q < N; q++) seen[r * N + q] = 1; }); f.cols.forEach(c => { for (let q = 0; q < N; q++) seen[q * N + c] = 1; });
    Object.keys(seen).forEach(k => hit(S, +k, ev.cleared));
    gain += LINE_PTS[Math.min(7, f.n)] * Math.min(10, S.combo);
    ev.clean = S.grid.every(v => !v); if (ev.clean) { gain += 300; S.clean++; ev.coins += 15; }
    if (f.n > 1) ev.coins += (f.n - 1) * 2; if (S.combo > 2) ev.coins += 1;
    if (S.mode === 'blitz') { ev.time = f.n * 4; S.left = Math.min(120, S.left + ev.time); }
  } else if (S.combo && ++S.miss >= 3) { S.combo = 0; S.miss = 0; ev.lost = true; }
  for (let j = 0; j < 64; j++) if (S.item[j] > 20 && ev.cells.indexOf(j) < 0 && --S.item[j] === 20) { ev.boom = j; S.over = 'bomb'; }
  S.score += gain; S.coins += ev.coins; ev.gain = gain; ev.combo = S.combo; S.undo = snap;
  if (done(S)) { S.won = true; S.undo = null; }
  else if (!S.over) { if (S.tray.every(q => !q)) { deal(S); ev.dealt = true; } if (!canMove(S)) S.over = 'stuck'; }
  return ev;
}
const settle = S => { S.over = canMove(S) ? '' : 'stuck'; if (done(S)) { S.won = true; S.over = ''; } };
export function undo(S) { const o = JSON.parse(S.undo), t = S.time, l = S.left; Object.assign(S, o); S.undo = null; S.time = t; if (S.mode === 'blitz') S.left = l; }
export function rotate(S, i) { const t = S.tray[i], r = ROT[t.s]; t.s = r.to; t.g = r.map.map(k => t.g[k]); settle(S); }
export function shuffle(S) { const keep = S.tray.map(t => !!t); deal(S, true); S.tray = S.tray.map((t, i) => keep[i] ? t : null); S.undo = null; settle(S); }
export function hammer(S, x, y) { const out = []; for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if (a >= 0 && b >= 0 && a < N && b < N) hit(S, b * N + a, out); S.undo = null; settle(S); return out; }
export function revive(S) { // clear the fullest lines and hand over three pieces that work
  const out = [], sc = []; for (let i = 0; i < N; i++) { let r = 0, c = 0; for (let j = 0; j < N; j++) { r += !!S.grid[i * N + j]; c += !!S.grid[j * N + i]; } sc.push([r, 'r', i], [c, 'c', i]); }
  sc.sort((a, b) => b[0] - a[0]);
  for (const [, k, i] of sc.slice(0, 4)) for (let j = 0; j < N; j++) hit(S, k === 'r' ? i * N + j : j * N + i, out);
  for (let j = 0; j < 64; j++) if (S.item[j] >= 20) S.item[j] = 0;
  S.revives++; S.over = ''; S.undo = null; if (S.mode === 'blitz') S.left = Math.max(S.left, 30); deal(S, true); settle(S); return out;
}
export function hint(S) { const [lo, hi] = bits(S.grid); let b = null; S.tray.forEach((t, i) => { if (!t) return; const m = bestMove(lo, hi, t.s); if (m && (!b || m.v > b.v)) b = { i, x: m.x, y: m.y, v: m.v }; }); return b; }
export const stars = S => S.moves <= S.par ? 3 : S.moves <= S.par * 1.6 ? 2 : 1;
