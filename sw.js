// The whole game is stored as one matching set, so files from two versions never mix. Raise the number with every release.
const CACHE = 'puzzle-blocks-v4';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'css/style.css', 'fonts/lilita.woff2', 'fonts/nunito.woff2',
  'js/main.js', 'js/core.js', 'js/ui.js', 'js/game.js', 'js/board.js', 'js/engine.js', 'js/levels.js', 'js/meta.js', 'js/store.js', 'js/audio.js', 'js/fx.js', 'js/art.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('puzzle-blocks-') && k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {}); // progress is saved after every move
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const path = new URL(e.request.url).pathname, root = new URL(self.registration.scope).pathname;
  const key = path === root || path === root + 'index.html' ? './' : e.request.url;
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(hit => hit || fetch(e.request)));
});
