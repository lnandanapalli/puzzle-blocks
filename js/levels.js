import { rand, hash, lines } from './engine.js';
export const LEVELS = 200, PER_WORLD = 20;
export const WORLDS = [['Meadow Start','#3f9d62','#1f5c4a'],['Coral Bay','#2b8fb8','#17456f'],['Amber Dunes','#c98238','#7a4024'],['Frost Peak','#5a8fd6','#2c4487'],['Lantern Town','#b5505f','#5b2547'],
  ['Mushroom Hollow','#7d5bb8','#3b2a70'],['Clockwork Yard','#8a7a5c','#463b32'],['Storm Coast','#4a6d8c','#1f3049'],['Ember Ridge','#c4553a','#5a1f2b'],['Starlight Summit','#5648b8','#1d1a52']];
const PICS = ['01100110111111111111111101111110001111000001100000000000','00011000001111000111111011111111000110000001100000011000','10011001110110111111111111111111011111100000000000000000',
  '00111100011111100101101001111110001111000010010000000000','00011000001111000111111011100111011111100011110000011000','10000001010000100010010000011000000110000010010001000010','00100100011001101111111111111111011001100010010000000000','11000011110000110011110000111100110000111100001100000000'];
function pattern(r, n, dens) {
  const g = Array(64).fill(0), base = 1 + Math.floor(rand(r) * 7), alt = 1 + (base + 2) % 7;
  if (n % 4 === 0) { const p = PICS[Math.floor(rand(r) * PICS.length)]; for (let i = 0; i < p.length; i++) if (p[i] === '1') g[i + 8] = (i >> 3) % 2 ? base : alt; for (let i = 0; i < 64; i++) if (rand(r) < .16) g[i] = 0; }
  else { const both = rand(r) < .5; for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) if (rand(r) < dens) { const c = rand(r) < .6 ? base : alt; g[y * 8 + x] = c; g[(both ? 7 - y : y) * 8 + 7 - x] = c; } }
  for (let f = lines(g); f.n; f = lines(g)) { f.rows.forEach(q => { g[q * 8 + Math.floor(rand(r) * 8)] = 0; }); f.cols.forEach(q => { g[Math.floor(rand(r) * 8) * 8 + q] = 0; }); }
  return g;
}
function build(r, n, d, type) {
  const grid = type === 'score' ? pattern(r, n, .1 + .14 * d) : pattern(r, n, .2 + .1 * d), item = Array(64).fill(0), goal = {}, filled = () => grid.map((v, i) => v ? i : -1).filter(i => i >= 0);
  let work = 0;
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(r) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  if (type === 'ice' || type === 'mixed') {
    const spots = mix(filled()).slice(0, Math.round((type === 'mixed' ? 4 : 6) + d * 8)); let t = 0;
    spots.forEach(i => { const two = rand(r) < d * .5; item[i] = two ? 12 : 11; t += two ? 2 : 1; }); goal.ice = t; work += t * 1.5 + 7;
  }
  if (type === 'gems' || type === 'mixed') {
    const kinds = mix([1, 2, 3, 4, 5]).slice(0, type === 'mixed' ? 1 : 1 + (d > .06) + (d > .35)); goal.gems = {}; let sum = 0;
    kinds.forEach(k => { goal.gems[k] = Math.round(6 + d * 8 + rand(r) * 3); sum += goal.gems[k]; });
    mix(filled().filter(i => !item[i])).slice(0, Math.round(sum * .35)).forEach((i, q) => { item[i] = kinds[q % kinds.length]; }); work += sum * 1.15 + 3;
  }
  if (type === 'score') { goal.score = Math.round((250 + d * 2300 + rand(r) * 80) / 50) * 50; work += 8 + goal.score / 36; }
  return { grid, item, goal, par: Math.round(work) };
}
export function level(n) {
  const r = { rs: Math.imul(n, 7919) + 13 }, d = Math.min(1, (n - 1) / 160);
  if (n === 1) return { lv: 1, seed: 5, goal: { score: 150 }, help: 1, par: 12 };
  const type = n % 10 === 0 ? 'mixed' : ['score', 'gems', 'ice', 'gems', 'mixed'][n % 5];
  const b = build(r, n, d, n < 8 && type === 'mixed' ? 'gems' : type);
  return Object.assign(b, { lv: n, seed: r.rs, help: .92 - d * .27 - (n % 10 === 0 ? .05 : 0), hard: n % 10 === 0 });
}
export function daily(date) {
  const r = { rs: hash('daily' + date) }; rand(r);
  const type = ['gems', 'ice', 'mixed', 'score', 'gems'][Math.floor(rand(r) * 5)];
  return Object.assign(build(r, Math.floor(rand(r) * 8), .3 + rand(r) * .35, type), { date, seed: r.rs, help: .82 });
}
