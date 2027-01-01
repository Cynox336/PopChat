// Caches the chat and alerts pages inside OBS. If OBS opens before the program,
// the source loads this copy and connects by itself once the program starts.
const CACHE = 'popchat';
const FILES = ['/overlay', '/overlay.css', '/overlay.js', '/alerts', '/obs-alerts.js'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { pathname } = new URL(e.request.url);
  if (e.request.method !== 'GET' || !FILES.includes(pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) await cache.put(pathname, res.clone());
      return res;
    } catch {
      return (await cache.match(pathname)) || Response.error();
    }
  })());
});
