// İntikal Takip bildirim servis çalışanı
self.addEventListener('install', e => { self.skipWaiting();
  // uygulamayı kurulurken önbelleğe al: ilk açılış bile ağı beklemez
  e.waitUntil(caches.open('hisar-app-v1').then(c => fetch(self.registration.scope, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { if (r.ok) return c.put(self.registration.scope + 'index.html', r); })).then(() => caches.open('hisar-karo-v1')).then(k => Promise.all(['lib/leaflet.js?v=1.9.4', 'lib/leaflet.css?v=1.9.4'].map(x => { const u = self.registration.scope + x; return fetch(u).then(r => { if (r.ok) return k.put(u, r); }).catch(() => {}); }))).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { metin: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.baslik || 'HİSAR İntikal Takip', {
    body: d.metin || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: 'intikal-' + Date.now(),
    data: { url: self.registration.scope }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) { if (c.url.startsWith(self.registration.scope)) return c.focus(); }
    return self.clients.openWindow(e.notification.data.url);
  })());
});

// ---- Çevrimdışı harita: karo ve kütüphane önbelleği ----
const KARO_CACHE = 'hisar-karo-v1', APP_CACHE = 'hisar-app-v1';
const karoMu = u => /server\.arcgisonline\.com|tile\.openstreetmap\.org/.test(u);
const yerelLib = u => u.startsWith(self.registration.scope + 'lib/');
const kutuphaneMu = u => yerelLib(u) || /cdnjs\.cloudflare\.com\/ajax\/libs\/leaflet|cdn\.jsdelivr\.net\/npm\/leaflet/.test(u);
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = r.url;
  if (karoMu(u) || kutuphaneMu(u)) {
    e.respondWith((async () => {
      const c = await caches.open(KARO_CACHE);
      const hit = await c.match(u); if (hit) return hit;
      try { const res = await fetch(yerelLib(u) ? r : new Request(u, { mode: 'cors', credentials: 'omit' })); if (res.ok) c.put(u, res.clone()); return res; }
      catch (_) { try { return await fetch(r); } catch (__) { return new Response('', { status: 504 }); } }
    })());
    return;
  }
  if (r.mode === 'navigate' && u.startsWith(self.registration.scope)) {
    // Hızlı açılış: önbellekteki sürüm hemen açılır, yenisi arka planda indirilir (sürüm kontrolü sayfayı yeniler)
    e.respondWith((async () => {
      const c = await caches.open(APP_CACHE), anah = self.registration.scope + 'index.html';
      const ag = fetch(u, { cache: 'no-cache', credentials: 'same-origin' }).then(res => { if (res && res.ok) c.put(anah, res.clone()); return res; });
      const hit = await c.match(anah);
      if (hit) { e.waitUntil(ag.catch(() => {})); return hit; }   // her zaman önce önbellek: siyah ekranda bekletmez
      try { return await Promise.race([ag, new Promise((_, rej) => setTimeout(() => rej(0), 12000))]); }
      catch (_) { return hit || new Response('<meta charset=utf-8><p style="font:16px system-ui;padding:24px">Bağlantı yok. Biraz sonra tekrar deneyin.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }); }
    })());
  }
});
// sürüm: 207
