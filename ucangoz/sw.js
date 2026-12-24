// HİSAR UÇAN GÖZ — çevrimdışı kabuk. Sürüm değişince önbellek yenilenir.
const CACHE = 'ucangoz-v2';
const shell = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./version.json",
  "../three.min.js",
  "./js/util.js?v=2",
  "./js/tex.js?v=2",
  "./js/models.js?v=2",
  "./js/world.js?v=2",
  "./js/saha.js?v=2",
  "./js/drone.js?v=2",
  "./js/input.js?v=2",
  "./js/missions.js?v=2",
  "./js/audio.js?v=2",
  "./js/post.js?v=2",
  "./js/game.js?v=2",
  "./js/ui.js?v=2",
  "./js/main.js?v=2",
  "./tex/bush.webp",
  "./tex/concrete.jpg",
  "./tex/dirt.jpg",
  "./tex/grass.jpg",
  "./tex/gravel.jpg",
  "./tex/ground.jpg",
  "./tex/rock.jpg",
  "./tex/sky_gece.jpg",
  "./tex/sky_gunbatimi.jpg",
  "./tex/sky_gunduz.jpg",
  "./tex/sky_sis.jpg",
  "./tex/water_n.jpg",
  "./icon-192.png?v=2",
  "./icon-512.png?v=2",
  "./icon-maskable-512.png?v=2",
  "./apple-touch-icon.png?v=2",
  "./favicon-32.png?v=2"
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
    await Promise.all(keys.filter(k => k.startsWith('ucangoz-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const font = /(^|\.)(googleapis|gstatic)\.com$/.test(url.hostname) && url.hostname.startsWith('fonts.');
  if (url.origin !== self.location.origin && !font) return;
  if (url.pathname.includes('/intikal/harita-tr/')) return;   // harita karoları: önbelleğe alma, cihazda oyun kendisi saklar
  const root = new URL('./', self.location.href);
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
