// All sound is synthesised, so there is nothing to download.
import { P } from './store.js';
let ac, out, mus, timer = 0, beat = 0, nextAt = 0;
export function wake() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .9; mus = ac.createGain(); mus.gain.value = .32; mus.connect(c); out.connect(c); c.connect(ac.destination); } if (ac.state !== 'running') ac.resume(); music(); } catch (e) { /* no audio */ } }
function note(f, d, type, v, at, to, bus) { const t = (at || 0) + ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(bus || out); o.start(t); o.stop(t + d + .02); }
function noise(d, v, f, at) { const t = (at || 0) + ac.currentTime, n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const q = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); l.type = 'bandpass'; l.frequency.value = f; l.Q.value = .8; g.gain.value = v; q.buffer = b; q.connect(l); l.connect(g); g.connect(out); q.start(t); }
const SC = [0, 2, 4, 7, 9], deg = k => 392 * 2 ** ((SC[k % 5] + 12 * Math.floor(k / 5)) / 12);
const FX = {
  tap() { note(620, .06, 'triangle', .16, 0, 480); }, pick() { note(360, .07, 'sine', .16, 0, 520); }, back() { note(300, .1, 'sine', .12, 0, 200); },
  drop() { note(170, .1, 'sine', .42, 0, 80); noise(.05, .22, 1500); },
  clear(c, n) { const b = Math.min(9, c - 1); for (let i = 0; i < 3 + Math.min(n, 4); i++) { note(deg(b + i), .32, 'triangle', .2, i * .055); note(deg(b + i) * 2, .22, 'sine', .08, i * .055); } noise(.3, .22, 3800); note(110, .22, 'sine', .35, 0, 55); },
  praise(n) { [0, 4, 7, 12].slice(0, 2 + Math.min(2, n - 1)).forEach((k, i) => note(523 * 2 ** (k / 12), .5, 'triangle', .13, .16 + i * .05)); },
  clean() { for (let i = 0; i < 12; i++) note(deg(i), .4, 'triangle', .14, i * .045); }, coin(i) { note(1180, .07, 'square', .045, (i || 0) * .05); note(1570, .16, 'square', .045, (i || 0) * .05 + .05); },
  gem() { note(1320, .22, 'sine', .14); note(1980, .3, 'sine', .08, .05); }, ice() { noise(.16, .3, 5200); note(2100, .12, 'sine', .08, 0, 1200); }, boom() { noise(.6, .9, 260); note(120, .6, 'sawtooth', .3, 0, 32); }, hammer() { noise(.25, .55, 700); note(160, .25, 'sine', .5, 0, 50); },
  win() { [0, 4, 7, 12, 7, 12, 16].forEach((k, i) => note(523 * 2 ** (k / 12), i === 6 ? .8 : .22, 'triangle', .2, i * .11)); }, lose() { [7, 5, 3, 0].forEach((k, i) => note(262 * 2 ** (k / 12), .34, 'triangle', .2, i * .17)); }, star(i) { note(deg(3 + (i || 0) * 2), .5, 'triangle', .22); note(deg(8 + (i || 0) * 2), .5, 'sine', .1, .05); },
  spin() { note(880, .03, 'square', .05); }, open() { [0, 3, 7, 12].forEach((k, i) => note(440 * 2 ** (k / 12), .4, 'triangle', .16, i * .08)); noise(.4, .15, 4200); }, no() { note(200, .14, 'square', .06); note(160, .18, 'square', .06, .1); }, lvl() { [0, 5, 9, 12, 17].forEach((k, i) => note(440 * 2 ** (k / 12), .4, 'triangle', .18, i * .09)); }, tick() { note(900, .05, 'square', .06); },
};
export function sfx(n, a, b) { if (P.opt.sound && ac && ac.state === 'running') try { FX[n](a, b); } catch (e) { /* ignore */ } }
export function buzz(p) { if (P.opt.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* ignore */ } }
const CH = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], TUNE = [2, -1, 1, -1, 3, 2, -1, 0, -1, 1, 2, -1, 3, -1, 1, -1];
function step() { // gentle looping background music
  while (nextAt < ac.currentTime + .4) { const at = nextAt - ac.currentTime, bar = Math.floor(beat / 16) % 4, c = CH[bar], i = beat % 16, f = k => 196 * 2 ** (k / 12);
    if (i === 0) c.slice(0, 3).forEach(k => note(f(k), 3.4, 'sine', .09, at, 0, mus)); if (i % 8 === 0) note(f(c[0]) / 2, 1.1, 'triangle', .2, at, 0, mus);
    const t = TUNE[(i + (Math.floor(beat / 64) % 2) * 5) % 16]; if (t >= 0) note(f(c[t]) * 2, .55, 'triangle', .1, at, 0, mus); nextAt += .235; beat++; } }
export function music() { const on = ac && P.opt.music && !document.hidden; if (on && !timer) { nextAt = ac.currentTime + .1; timer = setInterval(() => { try { step(); } catch (e) { /* ignore */ } }, 120); } else if (!on && timer) { clearInterval(timer); timer = 0; } }
document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } music(); });
