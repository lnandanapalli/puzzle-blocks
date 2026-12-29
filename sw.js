// Newest version when online, saved copy when offline or slow.
const CACHE = 'puzzle-blocks-v3';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('puzzle-blocks-') && k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  // Reload pages still showing a replaced version (progress is saved after every move)
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  // Only the game page itself is stored as './'; every other file keeps its own address
  const path = new URL(e.request.url).pathname, root = new URL(self.registration.scope).pathname;
  const key = path === root || path === root + 'index.html' ? './' : e.request.url;
  const net = fetch(e.request.url, { cache: 'no-cache' }).then(async r => {
    if (r.ok) { const copy = r.clone(); await (await caches.open(CACHE)).put(key, copy); }
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const hit = await (await caches.open(CACHE)).match(key);
    if (!hit) return net;
    const slow = new Promise(res => setTimeout(() => res(hit), 1500));
    return Promise.race([net.then(r => r.ok ? r : hit, () => hit), slow]);
  })());
});
