// Built files have a hash in their name and never change, so they come from the cache. Everything else prefers the network.
const CACHE = 'fdfs-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const keep = async r => { if (r.ok) (await caches.open(CACHE)).put(e.request, r.clone()); return r; };
  e.respondWith((async () => {
    const old = await caches.match(e.request, { ignoreSearch: !u.pathname.includes('/assets/') });
    if (old && u.pathname.includes('/assets/')) return old;
    try { return await keep(await fetch(e.request)); } catch (err) { if (old) return old; throw err; }
  })());
});
