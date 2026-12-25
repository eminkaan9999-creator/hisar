/* Denge · internetsiz açılış. Bütün dosyaları bir kez indirir, sonra telefondaki kopyadan verir. tasinma/denge-site.py üretir.
   Yeni sürüm hazır olunca sayfa "gec" der (ortam.js): süren sayımın ortasında geçilmez. */
const DEPO = 'denge-8133391328c2';
const DOSYALAR = ["baraj.js", "cams3.js", "cekirdek.js", "cizim.js", "figur.js", "gecmis-sayfa.js", "grup-sayfa.js", "havuz.js", "./", "isci.js", "izleyici.js", "kart.js", "kosu-sayfa.js", "kosu-teknik.js", "kosu.js", "manifest.webmanifest", "oge.js", "ortam.js", "rehber.js", "sayfa.css", "sayfa.js", "simge/180.png", "simge/192.png", "simge/512.png", "simge/512m.png", "teknik-sayfa.js", "test-sayfa.js", "test.js", "vendor/mediapipe-0.10.35/vision_bundle.mjs", "vendor/mediapipe-0.10.35/wasm/vision_wasm_internal.js", "vendor/mediapipe-0.10.35/wasm/vision_wasm_internal.wasm.gz", "vendor/pose_landmarker_lite.task", "yazi/dijital-400.woff2", "yazi/yelek-400.woff2", "yelek.js", "yerlesim.js"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(DEPO).then((o) => o.addAll(DOSYALAR.map((d) => new Request(d, { cache: 'reload' }))))));
self.addEventListener('message', (e) => { if (e.data === 'gec') self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const ad of await caches.keys()) if (ad.startsWith('denge-') && ad !== DEPO) await caches.delete(ad); // aynı adresteki öbür uygulamalara dokunulmaz
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), kok = new URL('./', self.location);
  if (e.request.method !== 'GET' || u.origin !== kok.origin || !u.pathname.startsWith(kok.pathname)) return;
  const yol = u.pathname.slice(kok.pathname.length);
  e.respondWith((async () => (await (await caches.open(DEPO)).match(new URL(yol === 'index.html' ? './' : yol || './', kok).href)) || fetch(e.request))());
});
