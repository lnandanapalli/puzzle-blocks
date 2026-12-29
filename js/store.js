// Player data. Saved twice (localStorage + IndexedDB); the newest copy wins, because Chrome can hand back stale localStorage.
const KEY = 'blockpuzzle.v2', OLD = 'blockpuzzle.v1';
export const today = d => { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
const fresh = () => ({ v: 2, seq: 0, coins: 200, xp: 0, bag: { undo: 3, rotate: 3, shuffle: 3, hammer: 3 }, best: { classic: 0, blitz: 0, bomb: 0 }, top: [], stars: {}, daily: {}, month: {}, login: { last: '', n: 0 }, spin: { last: '', paid: 0 }, gift: 0,
  mis: { date: '', list: [], bonus: false }, ach: {}, st: { games: 0, lines: 0, blocks: 0, combo: 0, clean: 0, gems: 0, ice: 0, earned: 0, spins: 0, used: 0, days: 0, time: 0, multi: 0, wins: 0, dwins: 0, hi: 0, bestDay: 0 },
  own: ['classic', 'royal'], skin: 'classic', theme: 'royal', opt: { sound: true, music: true, vib: true, fx: true, hint: true }, games: {}, seen: {} });
export let P = fresh(); export let canSave = true;
let db = null, ready = false, wiping = false;
const merge = (a, b) => { for (const k of Object.keys(b || {})) a[k] = a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && b[k] && typeof b[k] === 'object' ? merge(a[k], b[k]) : b[k]; return a; };
const parse = v => { try { return JSON.parse(v); } catch (e) { return null; } };
export function save() {
  if (!ready || wiping) return; P.seq++; const d = JSON.stringify(P); let ok = false;
  try { localStorage.setItem(KEY, d); ok = true; } catch (e) { /* storage blocked */ }
  if (db) try { db.transaction('kv', 'readwrite').objectStore('kv').put(d, KEY); ok = true; } catch (e) { /* closed */ }
  canSave = ok;
}
const wait = (ms, f) => new Promise(res => { setTimeout(() => res(null), ms); try { f(res); } catch (e) { res(null); } });
const open = () => wait(1500, res => { const r = indexedDB.open('blockpuzzle', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
const read = k => db ? wait(1500, res => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(parse(r.result)); r.onerror = () => res(null); }) : Promise.resolve(null);
export async function load() {
  const ls = k => { try { return parse(localStorage.getItem(k)); } catch (e) { return null; } };
  db = await open(); const a = ls(KEY), b = await read(KEY); let d = a && b ? ((b.seq || 0) > (a.seq || 0) ? b : a) : a || b;
  if (d && d.v === 2) merge(P, d);
  else { // carry over progress from the first version
    const o1 = ls(OLD), o2 = await read(OLD), o = o1 && o2 ? ((o2.seq || 0) > (o1.seq || 0) ? o2 : o1) : o1 || o2;
    if (o) { P.best.classic = P.st.hi = o.best || 0; if (o.st) { P.st.games = o.st.games || 0; P.st.lines = o.st.lines || 0; P.st.combo = o.st.combo || 0; } if (o.opt) { P.opt.sound = o.opt.sound !== false; P.opt.vib = o.opt.vib !== false; } if (o.best) P.top.push({ s: o.best, d: today(), m: 'classic' }); }
  }
  ready = true; save();
}
export const backup = () => btoa(unescape(encodeURIComponent(JSON.stringify(P))));
export function restore(code) { const d = parse(decodeURIComponent(escape(atob(code.trim())))); if (!d || d.v !== 2 || typeof d.coins !== 'number' || !d.bag || !d.st) throw new Error('bad code'); const q = P.seq; P = merge(fresh(), d); P.seq = q; save(); }
export function wipe() { const q = P.seq; P = fresh(); P.seq = q; save(); }
