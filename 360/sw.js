/* HİSAR 360 · hizmet çalışanı. Bütün dosyaları kurulumda bir kez indirir; sonra önbellekten verir, ağa çıkmaz. */
const ONBELLEK = 'hisar360-spor-c9f471055e72';
const DOSYALAR = ["./","app.css","app.js","depo.js","figur.js","gorsel.js","hesap.js","manifest.webmanifest","okuyucu.js","ornek.js","pdf/pdf.mjs","pdf/pdf.worker.mjs","simge/180.png","simge/192.png","simge/512.png","simge/512m.png","simge/64.png","simge/arma.webp","standart/fydt-calculator.js","standart/sport-scoring.js","yazi/inter.woff2"];
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const o = await caches.open(ONBELLEK);
  await o.addAll(DOSYALAR.map((d) => new Request(d, { cache: 'reload' }))); // biri inmezse kurulum olmaz, eski sürüm kalır
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const ad of await caches.keys()) if (ad.startsWith('hisar360-spor-') && ad !== ONBELLEK) await caches.delete(ad);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), kok = new URL('./', self.location);
  if (e.request.method !== 'GET' || u.origin !== kok.origin || !u.pathname.startsWith(kok.pathname)) { e.respondWith(Response.error()); return; }
  const yol = u.pathname.slice(kok.pathname.length);
  e.respondWith((async () => {
    const o = await caches.open(ONBELLEK);
    const ad = yol === '' || yol === 'index.html' ? './' : yol, adres = new URL(ad, kok).href, var_ = await o.match(adres);
    if (var_) return var_;
    // Tarayıcı ya da aynı adresteki başka bir uygulama önbelleği silmişse eksik dosya bir kez yeniden indirilir.
    if (DOSYALAR.includes(ad)) { try { const y = await fetch(adres, { cache: 'reload' }); if (y.ok) { await o.put(adres, y.clone()); return y; } } catch { /* internet yok */ } }
    return (e.request.mode === 'navigate' && await o.match(kok.href)) || Response.error();
  })());
});
