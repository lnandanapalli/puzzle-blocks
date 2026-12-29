// Canvas board: drawing, animation and dragging.
import { N, SHAPES, fits, lines, anyFit, hint } from './engine.js';
import { COL, SKINS, THEMES, find, tint, rr, drawGem, drawIce, drawBomb } from './art.js';
import { P } from './store.js'; import { sfx, buzz } from './audio.js';
const cv = document.getElementById('board'), cx = cv.getContext('2d');
export const B = { s: 0 }, T = {};
let S = null, W = 0, H = 0, D = 1, hooks = {}, sprites = {}, raf = 0, on = false;
let pop = [], beams = [], bits = [], txt = [], back = [], rings = [], born = {}, drag = null, aim = null, shake = 0, dealT = 0, intro = 0, fillT = 0, idle = 0, tip = null, glow = 0;
export let mode = ''; export const setMode = m => { mode = m; aim = null; wake(); };
const calm = () => !P.opt.fx, ease = t => 1 - (1 - t) ** 3, clamp = t => Math.max(0, Math.min(1, t)), spring = t => 1 + Math.sin(t * Math.PI * 2.2) * (1 - t) * .13;
export function sprite(ci, sz, skin) { const id = skin || P.skin, k = id + ci + '_' + sz.toFixed(1); if (sprites[k]) return sprites[k]; const o = document.createElement('canvas'), p = Math.max(4, Math.ceil(sz * D)); o.width = o.height = p; find(SKINS, id).draw(o.getContext('2d'), p, COL[ci]); return sprites[k] = o; }
export const flush = () => { sprites = {}; wake(); };
export function layout(top, bottom) { // board between two y positions, piece tray under it
  W = cv.parentNode.clientWidth; H = cv.parentNode.clientHeight; if (W < 80 || H < 120) { B.s = 0; return; }
  D = Math.min(window.devicePixelRatio || 1, 2.5); cv.width = W * D; cv.height = H * D; const room = bottom - top, s = Math.floor(Math.min(W - 24, room * .74) / N) * N, th = Math.min(s * .4, room - s - 14), gap = Math.max(0, room - s - th);
  B.s = s; B.c = s / N; B.x = Math.round((W - s) / 2); B.y = Math.round(top + gap * .35 + 4); T.y = B.y + s + gap * .3 + 8; T.h = th; T.x = (W - Math.min(W, s * 1.06)) / 2; T.w = Math.min(W, s * 1.06) / 3; T.c = Math.min(B.c * .58, th / 5.1, T.w / 5.2); sprites = {}; wake();
}
export function setGame(g, anim) { S = g; drag = null; aim = null; tip = null; mode = ''; pop = []; beams = []; bits = []; txt = []; back = []; rings = []; born = {}; fillT = 0; idle = performance.now(); if (anim) { intro = performance.now(); dealT = intro + (calm() ? 0 : 620); } on = true; wake(); }
export const stop = () => { on = false; drag = null; };
export const refresh = () => { idle = performance.now(); tip = null; dealT = performance.now(); wake(); };
export const cellAt = (x, y) => { const r = cv.getBoundingClientRect(); return [r.left + B.x + (x + .5) * B.c, r.top + B.y + (y + .5) * B.c]; };
export const slotAt = i => { const r = cv.getBoundingClientRect(); return [r.left + T.x + T.w * (i + .5), r.top + T.y + T.h / 2]; };
export function say(a, b, x, y, big, delay) { txt.push({ a, b, x: x === undefined ? W / 2 : Math.max(105, Math.min(W - 105, B.x + x * B.c)), y: y === undefined ? B.y + B.s * .42 : B.y + Math.max(1, y) * B.c, big, t: performance.now() + (delay || 0) }); wake(); }
const PRAISE = ['', '', 'Nice!', 'Great!', 'Amazing!', 'Incredible!', 'Legendary!', 'Legendary!'];
export function burst(cells, ox, oy) { const now = performance.now(); cells.forEach(e => { const dl = Math.hypot(e.x - ox, e.y - oy) * 24; pop.push({ x: e.x, y: e.y, c: e.c, it: e.it, keep: e.keep, t: now + dl }); if (!calm()) for (let q = 0; q < 4; q++) bits.push({ x: B.x + (e.x + .5) * B.c, y: B.y + (e.y + .5) * B.c, vx: (Math.random() - .5) * .42, vy: -.05 - Math.random() * .36, c: e.c, t: now + dl, s: B.c * (.1 + Math.random() * .14), r: Math.random() * 6, w: (Math.random() - .5) * .02 }); }); wake(); }
export function played(ev) { // animate the result of a move
  const now = performance.now(), mx = ev.x + ev.s.w / 2, my = ev.y + ev.s.h / 2; idle = now; tip = null; ev.cells.forEach(i => { born[i] = now; });
  if (ev.n) {
    txt = [];
    burst(ev.cleared, mx, my); const col = COL[ev.cleared[0].c]; ev.rows.forEach(r => beams.push({ r, c: -1, col, t: now })); ev.cols.forEach(c => beams.push({ r: -1, c, col, t: now })); rings.push({ x: B.x + mx * B.c, y: B.y + my * B.c, t: now, col });
    say(ev.clean ? 'Board clear!' : ev.n > 1 ? PRAISE[Math.min(7, ev.n)] : ev.combo > 1 ? '' : '', '+' + ev.gain, mx, my, ev.clean || ev.n > 2); if (ev.combo > 1) say('Combo ' + ev.combo, '', undefined, 1.1, ev.combo > 4, 130);
    if (ev.n > 1 || ev.combo > 3 || ev.clean) shake = now;
  }
  if (ev.dealt) dealT = now + 140; if (ev.boom !== undefined) { shake = now; rings.push({ x: B.x + (ev.boom % 8 + .5) * B.c, y: B.y + ((ev.boom >> 3) + .5) * B.c, t: now, col: '#ff7a2b', big: true }); } wake();
}
export function fillUp() { fillT = performance.now(); wake(); }
const block = (ci, x, y, sz, a, k) => { const d = sz * (k || 1); cx.globalAlpha = a === undefined ? 1 : a; cx.drawImage(sprite(ci, sz), x + (sz - d) / 2, y + (sz - d) / 2, d, d); };
const extra = (it, x, y, z) => { if (!it || it === 20) return; if (it < 10) drawGem(cx, it, x + z * .17, y + z * .15, z * .66); else if (it < 20) drawIce(cx, it - 10, x, y, z); else drawBomb(cx, it - 20, x, y, z); };
function piece(t, x, y, z, a, k) { const s = SHAPES[t.s]; s.cells.forEach((c, i) => { block(t.c, x + c[0] * z, y + c[1] * z, z, a, k); if (t.g[i]) extra(t.g[i], x + c[0] * z, y + c[1] * z, z); }); cx.globalAlpha = 1; }
const home = i => { const s = SHAPES[S.tray[i].s]; return [T.x + T.w * (i + .5) - s.w * T.c / 2, T.y + T.h / 2 - s.h * T.c / 2]; };
export function wake() { if (!raf && on) raf = requestAnimationFrame(frame); }
function frame() { // own clock: older browsers pass a frame time slightly behind performance.now()
  const now = performance.now();
  raf = 0; if (!on || !S || !(B.s > 0)) return; let busy = false; const c = B.c, th = find(THEMES, P.theme), soft = calm();
  cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H); const sh = (now - shake) / 300; if (!soft && sh >= 0 && sh < 1) { cx.translate(Math.sin(sh * 30) * 6 * (1 - sh), Math.cos(sh * 24) * 3 * (1 - sh)); busy = true; }
  const heat = S.combo > 1 ? Math.min(1, S.combo / 7) : 0; glow += (heat - glow) * .12; if (Math.abs(heat - glow) > .01) busy = true; // frame glows hotter with the combo
  if (glow > .02) { if (!soft) busy = true; const pulse = soft ? 1 : .8 + .2 * Math.sin(now / 170), hot = S.combo > 6 ? '#ff5a3c' : S.combo > 3 ? '#ff9a2b' : '#ffd23f'; for (let i = 3; i > 0; i--) { cx.globalAlpha = .2 * glow * pulse + .06; cx.fillStyle = hot; rr(cx, B.x - 6 - i * 3.5, B.y - 6 - i * 3.5, B.s + 12 + i * 7, B.s + 12 + i * 7, 14 + i * 3); cx.fill(); } cx.globalAlpha = 1; }
  cx.fillStyle = glow > .1 ? (S.combo > 6 ? '#ff5a3c' : S.combo > 3 ? '#ff9a2b' : '#ffd23f') : tint(th.panel, .18); rr(cx, B.x - 6, B.y - 6, B.s + 12, B.s + 12, 12); cx.fill(); cx.fillStyle = th.line; rr(cx, B.x - 3, B.y - 3, B.s + 6, B.s + 6, 9); cx.fill();
  cx.fillStyle = th.cell; for (let i = 0; i < 64; i++) { rr(cx, B.x + (i % N) * c + 1, B.y + (i >> 3) * c + 1, c - 2, c - 2, c * .1); cx.fill(); }
  const snap = drag && drag.snap, dp = drag && drag.p; let pre = null; if (snap) { const g = S.grid.slice(); SHAPES[dp.s].cells.forEach(q => { g[(snap.y + q[1]) * N + snap.x + q[0]] = dp.c; }); pre = lines(g); if (!pre.n) pre = null; }
  const it0 = (now - intro) / 1, intr = !soft && it0 < 760; if (intr) busy = true;
  for (let i = 0; i < 64; i++) { const x = i % N, y = i >> 3, v = S.grid[i], px = B.x + x * c, py = B.y + y * c; let k = 1;
    if (intr) { const t = (it0 - (7 - y) * 45) / 330; if (t > 0 && t < 1) { block(1 + (y + (x >> 2)) % 7, px, py, c, Math.sin(t * Math.PI), .7 + .3 * Math.sin(t * Math.PI)); cx.globalAlpha = 1; } if (t < .5) continue; }
    if (!v) continue; const hot = pre && (pre.rows.indexOf(y) >= 0 || pre.cols.indexOf(x) >= 0); if (born[i]) { const t = (now - born[i]) / 300; if (t < 1 && !soft) { k = spring(t); busy = true; } else delete born[i]; }
    block(hot ? dp.c : v, px, py, c, 1, k); if (hot) { cx.globalAlpha = soft ? .25 : .18 + .14 * Math.sin(now / 90); cx.fillStyle = '#fff'; cx.fillRect(px + 1, py + 1, c - 2, c - 2); cx.globalAlpha = 1; busy = true; } if (born[i] && !soft) { cx.globalAlpha = .5 * (1 - clamp((now - born[i]) / 160)); cx.fillStyle = '#fff'; cx.fillRect(px + 2, py + 2, c - 4, c - 4); cx.globalAlpha = 1; }
    extra(S.item[i], px, py, c); }
  if (snap) piece(dp, B.x + snap.x * c, B.y + snap.y * c, c, pre ? .8 : .42);
  if (tip && !drag) { busy = true; cx.save(); piece(S.tray[tip.i] || { s: 0, c: 1, g: [0] }, B.x + tip.x * c, B.y + tip.y * c, c, .22 + .16 * Math.sin(now / 260)); cx.restore(); }
  if (aim) { cx.fillStyle = 'rgba(255,90,70,.45)'; for (let y = aim[1] - 1; y <= aim[1] + 1; y++) for (let x = aim[0] - 1; x <= aim[0] + 1; x++) if (x >= 0 && y >= 0 && x < N && y < N) { rr(cx, B.x + x * c + 1, B.y + y * c + 1, c - 2, c - 2, c * .1); cx.fill(); } }
  beams = beams.filter(b => now - b.t < 420); beams.forEach(b => { busy = true; const t = (now - b.t) / 420, w = c * (1 - t) * .95, a = 1 - t; const h = b.r >= 0, L = B.s * Math.min(1, .3 + t * 3); cx.globalAlpha = a; const x = h ? B.x + B.s / 2 : B.x + (b.c + .5) * c, y = h ? B.y + (b.r + .5) * c : B.y + B.s / 2; cx.fillStyle = tint(b.col, .4); rr(cx, h ? x - L / 2 : x - w / 2, h ? y - w / 2 : y - L / 2, h ? L : w, h ? w : L, w / 2); cx.fill(); cx.fillStyle = '#fff'; rr(cx, h ? x - L / 2 : x - w / 4, h ? y - w / 4 : y - L / 2, h ? L : w / 2, h ? w / 2 : L, w / 4); cx.fill(); cx.globalAlpha = 1; });
  pop = pop.filter(p => now - p.t < 330); pop.forEach(p => { busy = true; const t = clamp((now - p.t) / 330), x = B.x + p.x * c, y = B.y + p.y * c; if (p.keep) { cx.globalAlpha = 1 - t; cx.fillStyle = '#e8f8ff'; cx.fillRect(x, y, c, c); cx.globalAlpha = 1; return; } block(p.c, x, y, c, 1 - t * t, t < .3 ? 1 + t * .6 : 1.18 * (1 - (t - .3) / .7)); cx.globalAlpha = 1; });
  rings = rings.filter(r => now - r.t < 520); rings.forEach(r => { busy = true; const t = clamp((now - r.t) / 520); cx.globalAlpha = (1 - t) * .8; cx.strokeStyle = tint(r.col, .4); cx.lineWidth = c * .3 * (1 - t) + 1; cx.beginPath(); cx.arc(r.x, r.y, c * (r.big ? 7 : 3.4) * ease(t), 0, 7); cx.stroke(); cx.globalAlpha = 1; });
  const dt = (now - dealT) / 330; if (dt < 1.4) busy = true;
  if (drag || !S.over) idle = drag ? now : idle; const wig = mode === 'rotate' ? Math.sin(now / 110) * 1.6 : 0; if (mode) busy = true;
  S.tray.forEach((t, i) => { if (!t || (drag && drag.i === i) || back.some(b => b.i === i)) return; const k = soft ? 1 : ease(clamp(dt - i * .16)), h = home(i); if (k <= 0) return; piece(t, h[0] + wig, h[1] + (1 - k) * 40, T.c, k * (anyFit(S.grid, t.s) ? 1 : .32), k); });
  back = back.filter(b => now - b.t < 180 && S.tray[b.i]); back.forEach(b => { busy = true; const k = ease((now - b.t) / 180), h = home(b.i); piece(S.tray[b.i], b.x + (h[0] - b.x) * k, b.y + (h[1] - b.y) * k, c + (T.c - c) * k); });
  bits = bits.filter(p => now - p.t < 720); if (bits.length > 260) bits.splice(0, bits.length - 260); bits.forEach(p => { busy = true; const t = now - p.t; if (t < 0) return; cx.save(); cx.globalAlpha = 1 - t / 720; cx.translate(p.x + p.vx * t, p.y + p.vy * t + .0009 * t * t); cx.rotate(p.r + p.w * t); cx.fillStyle = tint(COL[p.c], .15); cx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); cx.restore(); });
  if (fillT) { const t = (now - fillT) / 700; for (let i = 0; i < 64; i++) { const y = i >> 3, k = clamp((t - (7 - y) * .09) / .25); if (k > 0) { cx.globalAlpha = k * .78; cx.fillStyle = '#4a4f63'; const z = c * k; rr(cx, B.x + (i % N) * c + (c - z) / 2 + 1, B.y + y * c + (c - z) / 2 + 1, z - 2, z - 2, c * .1); cx.fill(); } } cx.globalAlpha = 1; if (t < 1.2) busy = true; }
  if (drag) { const k = soft ? 1 : ease(clamp((now - drag.t) / 110)), z = T.c + (c - T.c) * k, s = SHAPES[dp.s]; if (k < 1) busy = true; cx.save(); cx.shadowColor = 'rgba(0,0,0,.4)'; cx.shadowBlur = 0; cx.shadowOffsetY = 5 * D; piece(dp, drag.px - s.w * z / 2, drag.py + (c - z) * s.h / 2, z * .98); cx.restore(); }
  cx.textAlign = 'center'; cx.lineJoin = 'round'; txt = txt.filter(t => now - t.t < 1150); txt.forEach(t => { busy = true; const k = (now - t.t) / 1150; if (k < 0) return; const z = soft ? 1 : k < .16 ? .5 + k / .16 * .65 : 1.15 - Math.min(.15, (k - .16) * 1.2), y = t.y - (soft ? 0 : k * 34), wr = (s, yy, px, f) => { cx.font = '400 ' + px * z + 'px Lilita,system-ui,sans-serif'; cx.lineWidth = px * .24; cx.strokeStyle = 'rgba(14,10,40,.9)'; cx.strokeText(s, t.x, yy); cx.fillStyle = f; cx.fillText(s, t.x, yy); }; cx.globalAlpha = k > .72 ? (1 - k) / .28 : 1; const px = t.big ? Math.min(54, W * .125) : 34; if (t.a) { const g = cx.createLinearGradient(0, y - px, 0, y); g.addColorStop(0, '#fff6c9'); g.addColorStop(1, '#ffb01f'); wr(t.a, y, px, g); } if (t.b) wr(t.b, y + (t.a ? 34 : 0), 29, '#fff'); cx.globalAlpha = 1; });
  if (P.opt.hint && !tip && !drag && !S.over && !S.won && !mode && now - idle > 11000) { tip = hint(S); if (!tip) idle = now; } if (busy) wake();
}
// ---- input: the piece floats above the finger and travels a little further than it ----
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function track(p, mouse) { const s = SHAPES[drag.p.s], g = mouse ? 1 : 1.2, lift = mouse ? 0 : B.c * 1.25 + s.h * B.c * .25; drag.px = drag.ox + (p[0] - drag.sx) * g; drag.py = drag.oy + (p[1] - drag.sy) * g - lift - s.h * B.c / 2;
  const fx = (drag.px - s.w * B.c / 2 - B.x) / B.c, fy = (drag.py - B.y) / B.c; let b = null, bd = 1.05; for (let y = Math.floor(fy) - 1; y <= Math.floor(fy) + 2; y++) for (let x = Math.floor(fx) - 1; x <= Math.floor(fx) + 2; x++) { const d = Math.hypot(x - fx, y - fy) - (drag.snap && drag.snap.x === x && drag.snap.y === y ? .08 : 0); if (d < bd && fits(S.grid, s, x, y)) { bd = d; b = { x, y }; } } if (b && (!drag.snap || drag.snap.x !== b.x || drag.snap.y !== b.y)) buzz(3); drag.snap = b; wake(); }
const cellOf = p => { const x = Math.floor((p[0] - B.x) / B.c), y = Math.floor((p[1] - B.y) / B.c); return x >= 0 && y >= 0 && x < N && y < N ? [x, y] : null; };
export function init(h) {
  hooks = h;
  cv.addEventListener('pointerdown', e => { if (!on || !S || drag || S.over || S.won || e.button || fillT || !(B.s > 0)) return; const p = pos(e); idle = performance.now(); tip = null; wake();
    if (mode === 'hammer') { aim = cellOf(p); if (aim) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* old browser */ } } return; }
    if (p[1] < T.y - B.c * .5) return; const k = Math.max(0, Math.min(2, Math.floor((p[0] - T.x) / T.w))); if (!S.tray[k]) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* old browser */ }
    back = back.filter(b => b.i !== k); const mx = T.x + T.w * (k + .5); drag = { id: e.pointerId, i: k, p: S.tray[k], t: performance.now(), sx: p[0], sy: p[1], ox: (p[0] + mx) / 2, oy: p[1], snap: null, far: 0 }; sfx('pick'); buzz(5); track(p, e.pointerType === 'mouse'); });
  cv.addEventListener('pointermove', e => { const p = pos(e); if (mode === 'hammer' && aim) { aim = cellOf(p) || aim; wake(); return; } if (drag && e.pointerId === drag.id) { drag.far = Math.max(drag.far, Math.hypot(p[0] - drag.sx, p[1] - drag.sy)); track(p, e.pointerType === 'mouse'); } });
  const end = (e, ok) => { if (mode === 'hammer' && aim) { const a = aim; aim = null; wake(); if (ok) hooks.cell(a[0], a[1]); return; } if (!drag || e.pointerId !== drag.id) return; const p = pos(e); if (ok) track(p, e.pointerType === 'mouse'); const d = drag; drag = null; if (ok && mode === 'rotate' && d.far < 9) { hooks.turn(d.i); wake(); return; }
    if (ok && d.snap && d.far >= 9) hooks.place(d.i, d.snap.x, d.snap.y); else { back.push({ i: d.i, x: d.px - SHAPES[d.p.s].w * B.c / 2, y: d.py, t: performance.now() }); if (d.far > 40) sfx('back'); } wake(); };
  cv.addEventListener('pointerup', e => end(e, true)); cv.addEventListener('pointercancel', e => end(e, false)); cv.addEventListener('contextrestored', () => flush());
  setInterval(() => { if (on && !document.hidden) wake(); }, 700); // Android can discard a canvas; repaint regularly
}
export const debug = () => ({ B, T, S, drag, mode });
