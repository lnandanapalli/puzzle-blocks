// Full-screen effects above everything: flying coins and gems, confetti.
import { drawCoin, drawGem, COL } from './art.js'; import { P } from './store.js';
const cv = document.getElementById('fx'), cx = cv.getContext('2d'); let W = 0, H = 0, D = 1, list = [], raf = 0;
export function size() { W = window.innerWidth; H = window.innerHeight; D = Math.min(window.devicePixelRatio || 1, 2); cv.width = W * D; cv.height = H * D; }
const go = () => { if (!raf) raf = requestAnimationFrame(frame); };
function frame() { const now = performance.now(); raf = 0; cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H);
  list = list.filter(o => { const t = (now - o.t) / o.d; if (t < 0) return true; if (t >= 1) { if (o.cb) o.cb(); return false; }
    if (o.k === 'c') { const s = t * o.d / 1000; cx.save(); cx.globalAlpha = t > .75 ? (1 - t) * 4 : 1; cx.translate(o.x + o.vx * s, o.y + o.vy * s + 420 * s * s); cx.rotate(o.r * s); cx.fillStyle = o.f; cx.fillRect(-o.s / 2, -o.s / 2 * Math.abs(Math.cos(s * o.r * 2)), o.s, o.s * Math.abs(Math.cos(s * o.r * 2)) + 1); cx.restore(); }
    else { const e = t * t * (3 - 2 * t), u = 1 - e, x = u * u * o.x + 2 * u * e * o.mx + e * e * o.tx, y = u * u * o.y + 2 * u * e * o.my + e * e * o.ty, z = o.s * (t < .2 ? t * 5 : 1 - .3 * e); if (o.k === 'coin') drawCoin(cx, x, y, z / 2); else drawGem(cx, o.g, x - z / 2, y - z / 2, z); }
    return true; }); if (list.length) go(); }
const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const at = q => q && q.getBoundingClientRect ? mid(q) : q || [W / 2, H / 2];
export function fly(kind, from, to, n, cb, g) { const a = at(from), b = at(to), now = performance.now(); n = Math.min(12, n); if (!W || document.hidden) { if (cb) cb(); return; } for (let i = 0; i < n; i++) { const sx = a[0] + (Math.random() - .5) * 46, sy = a[1] + (Math.random() - .5) * 36; list.push({ k: kind, g, t: now + i * 45, d: 620 + Math.random() * 120, x: sx, y: sy, mx: sx + (Math.random() - .5) * 180, my: Math.min(sy, b[1]) + 30 + Math.random() * 80, tx: b[0], ty: b[1], s: kind === 'coin' ? 24 : 30, cb: i === n - 1 ? cb : null }); } go(); }
export function confetti(n) { if (!P.opt.fx) n = Math.ceil((n || 90) / 4); const now = performance.now(); for (let i = 0; i < (n || 90); i++) { const l = i % 2; list.push({ k: 'c', t: now + Math.random() * 250, d: 1900 + Math.random() * 900, x: l ? -5 : W + 5, y: H * .55, vx: (l ? 1 : -1) * (80 + Math.random() * 330), vy: -300 - Math.random() * 380, r: (Math.random() - .5) * 14, s: 7 + Math.random() * 7, f: COL[1 + i % 7] }); } go(); }
size(); window.addEventListener('resize', size);
