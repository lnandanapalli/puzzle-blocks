// Plays the game without a screen to check difficulty: node tools/sim.mjs
import * as E from '../js/engine.js'; import { level, daily, LEVELS } from '../js/levels.js';
function bot(S, max, sloppy) {
  while (!S.over && !S.won && S.moves < max) {
    let b = null; const base = E.bits(S.grid);
    S.tray.forEach((t, i) => { if (!t) return; const s = E.SHAPES[t.s];
      for (let y = 0; y <= 8 - s.h; y++) for (let x = 0; x <= 8 - s.w; x++) if (E.fits(S.grid, s, x, y)) {
        const g = S.grid.slice(); s.cells.forEach(c => g[(y + c[1]) * 8 + x + c[0]] = 1); const f = E.lines(g); let v = f.n * 14, r = 0;
        const it = S.item.slice(); s.cells.forEach((c, k) => it[(y + c[1]) * 8 + x + c[0]] = t.g[k]);
        for (let q = 0; q < 64; q++) { const h = f.rows.includes(q >> 3) || f.cols.includes(q % 8); if (h) { if (it[q]) v += 5; g[q] = 0; } }
        for (let q = 0; q < 64; q++) { if (q % 8 < 7 && !g[q] !== !g[q + 1]) r++; if (q < 56 && !g[q] !== !g[q + 8]) r++; if (it[q] && g[q]) { let a = 0, d = 0; for (let j = 0; j < 8; j++) { a += !!g[(q & 56) + j]; d += !!g[j * 8 + q % 8]; } v += Math.max(a, d) * .25; } }
        v -= r; v += Math.random() * sloppy; if (!b || v > b.v) b = { v, i, x, y }; } });
    E.place(S, b.i, b.x, b.y);
  } return S; }
const med = a => a.sort((x, y) => x - y)[a.length >> 1];
for (const sl of [0, 8, 16]) for (const m of ['classic', 'blitz', 'bomb']) { const g = Array.from({ length: 40 }, () => bot(E.newGame(m), 1500, sl)); console.log(m, 'sloppy', sl, 'moves', med(g.map(s => s.moves)), 'score', med(g.map(s => s.score)), 'lines/move', (g.reduce((a, s) => a + s.lines, 0) / g.reduce((a, s) => a + s.moves, 0)).toFixed(2), 'maxcombo', med(g.map(s => s.maxCombo))); }
const bad = []; let line = '';
for (let n = 1; n <= LEVELS; n++) { let w = 0; const mv = []; for (let k = 0; k < 14; k++) { const c = level(n); c.seed += k * 977; const s = bot(E.newGame('adventure', c), 400, 7); if (s.won) { w++; mv.push(s.moves); } } if (w < 5) bad.push(n + ':' + w); if (n % 9 === 0 || n < 9) line += `${n} ${JSON.stringify(level(n).goal)} win ${w}/14 moves ${med(mv)} par ${level(n).par}\n`; }
console.log(line, 'low win rate:', bad.join(' ') || 'none');
let dw = 0; for (let k = 0; k < 60; k++) { let ok = 0; for (let q = 0; q < 6; q++) { const c = daily('2026-12-' + k); c.seed += q; if (bot(E.newGame('daily', c), 400, 7).won) ok++; } if (ok) dw++; } console.log('dailies winnable', dw, '/60');
const t = Date.now(); const S = E.newGame('classic'); for (let i = 0; i < 300; i++) { S.grid = S.grid.map(() => Math.random() < .5 ? 1 : 0); E.deal(S); } console.log('ms per deal', (Date.now() - t) / 300);
