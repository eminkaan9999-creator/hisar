// Hisar Gözcü — çevrimdışı kabuk. Sürüm değişince önbellek yenilenir.
const CACHE = 'gozcu-v1';
const shell = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./version.json",
  "./core.js?v=1",
  "./synth.js?v=1",
  "./cam.js?v=1",
  "./app.js?v=1",
  "./pwa.js?v=1",
  "./icon-192.png?v=1",
  "./icon-512.png?v=1",
  "./icon-maskable-512.png?v=1",
  "./apple-touch-icon.png?v=1",
  "./favicon-32.png?v=1"
];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(shell.map(path => new Request(new URL(path, self.location.href), {cache: 'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('gozcu-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const font = /(^|\.)(googleapis|gstatic)\.com$/.test(url.hostname) && url.hostname.startsWith('fonts.');
  if (url.origin !== self.location.origin && !font) return;
  const root = new URL('./', self.location.href);
  if (url.origin === self.location.origin && !url.pathname.startsWith(root.pathname)) return;   // kardeş uygulamalara karışma
  const nav = event.request.mode === 'navigate' && [root.pathname, root.pathname + 'index.html'].includes(url.pathname);
  const version = url.pathname === root.pathname + 'version.json';
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (nav || version) {
      const key = version ? './version.json' : './index.html';
      try {
        const res = await fetch(event.request, {cache: 'no-cache'});
        if (res.ok) { await cache.put(key, res.clone()); return res; }
        return (await cache.match(key)) || res;
      } catch (e) {
        return (await cache.match(key)) || Response.error();
      }
    }
    const hit = await cache.match(event.request);
    if (hit) return hit;
    const res = await fetch(event.request);
    if (res.ok || res.type === 'opaque') { try { await cache.put(event.request, res.clone()); } catch (e) {} }
    return res;
  })());
});
