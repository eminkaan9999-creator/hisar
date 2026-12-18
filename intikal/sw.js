// HİSAR İntikal servis çalışanı: bildirim + hızlı açılış + çevrimdışı harita
// Açılış yalnız küçük "uygulama" önbelleğine bağlıdır; harita parçaları ayrı, küçük önbelleklerde durur.
// Sözleşme (sahadaki eski sayfalar buna bağlı): önbellek adları, sayfanın `<kapsam>index.html` anahtarı ve karo bölme kuralı değişmez.
const APP_CACHE = 'hisar-app-v1', ESKI_KARO = 'hisar-karo-v1', K2 = 'hisar-k2-';
const KAPSAM = self.registration.scope, ANAH = KAPSAM + 'index.html';
const STATIK = ['a-hisar.webp', 'a-tugay.webp', 'a-tabur.webp', 'duvar.webp', 'icon-192.png', 'apple-touch-icon.png?v=2', 'favicon-32.png?v=2', 'manifest.webmanifest',
  'lib/images/marker-icon.png', 'lib/images/marker-icon-2x.png', 'lib/images/marker-shadow.png', 'lib/images/layers.png', 'lib/images/layers-2x.png',
  // vektör harita: çizim kütüphanesi ve stiller (adresteki sürüm değişince yenisi iner)
  'harita/maplibre-gl.js?v=573', 'harita/gunduz.json?v=1', 'harita/gece.json?v=1', 'harita/gunduz_g.json?v=1', 'harita/gece_g.json?v=1'];
const bekle = ms => new Promise(z => setTimeout(z, ms));
// ilk başarılı sonucu verir; hepsi başarısızsa reddeder
const ilkBasarili = ps => new Promise((coz, red) => { let kalan = ps.length; ps.forEach(p => Promise.resolve(p).then(coz, () => { if (--kalan === 0) red(0); })); });

// Yanıt gerçekten ve eksiksiz uygulama sayfası mı? Öyleyse sürüm numarasını, değilse 0 verir.
async function sayfaSurumu(res) {
  try {
    if (!res || !res.ok || res.redirected) return 0;
    if (!/text\/html/i.test(res.headers.get('content-type') || '')) return 0;
    const t = await res.clone().text(), m = /const SURUM=(\d+);/.exec(t);
    return m && t.length > 20000 && t.lastIndexOf('</html>') > t.length - 200 ? +m[1] : 0;
  } catch (_) { return 0; }
}
// Her zaman TEK kanonik adres (kapsam kökü) istenir; yalnız geçerli ve önbellektekinden eski olmayan sayfa yazılır
async function sayfaYenile() {
  const res = await fetch(KAPSAM, { cache: 'no-cache', credentials: 'same-origin' });
  const y = await sayfaSurumu(res); let yazildi = false;
  if (y) { try { const c = await caches.open(APP_CACHE), e = await sayfaSurumu(await c.match(ANAH)); if (y >= e) { await c.put(ANAH, res.clone()); yazildi = true; if (y > e) temizle(); } } catch (_) { } }
  return { res, y, yazildi };
}
// Aynı dosyanın, önbellekteki sayfanın artık istemediği eski ?v= kopyalarını siler (ör. maplibre-gl.js?v=573 ≈ 0,9 MB)
async function temizle() {
  try {
    const c = await caches.open(APP_CACHE), s = await c.match(ANAH), html = s ? await s.text() : ''; if (!html) return;
    const guncel = new Set(STATIK.map(x => KAPSAM + x)), yollar = new Set(STATIK.map(x => x.split('?')[0]));
    for (const k of await c.keys()) {
      const u = k.url; if (u === ANAH || guncel.has(u) || u.indexOf('?') < 0) continue;
      const kisa = u.slice(KAPSAM.length);
      if (yollar.has(kisa.split('?')[0]) && !html.includes(kisa)) await c.delete(k);
    }
  } catch (_) { }
}

self.addEventListener('install', e => { self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(APP_CACHE);
    try { await sayfaYenile(); } catch (_) { }
    // uygulama ve açılış görselleri kurulurken önbelleğe alınır: açılış ağı beklemez.
    // Önbellekte geçerli sayfa yoksa kurulum BAŞARISIZ sayılır ("SW var ama çevrimdışı açılmıyor" durumu oluşmaz; tarayıcı sonraki açılışta yeniden dener)
    if (!(await sayfaSurumu(await c.match(ANAH)))) throw new Error('uygulama sayfası önbelleğe alınamadı');
    await Promise.all(STATIK.map(x => fetch(KAPSAM + x, { cache: 'no-cache' }).then(r => { if (r.ok) return c.put(KAPSAM + x, r); }).catch(() => { })));
  })()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim().then(temizle)));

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

// ---- Uygulama sayfası: önce önbellek; yenisi arka planda iner. "Güncelle" (?v=) ise önce ağ. ----
// Yalnız kapsam kökü ve index.html uygulama sayfasıdır (version.json, k/…txt gibi adresler uygulama sayılmaz)
const sayfaMi = u => { const s = u.search(/[?#]/), yol = s < 0 ? u : u.slice(0, s); return yol === KAPSAM || yol === ANAH; };
async function sayfaGetir(e, u) {
  let hit = null;
  // depolama herhangi bir nedenle takılırsa 1,5 sn sonra ağa dön
  try { hit = await Promise.race([caches.open(APP_CACHE).then(c => c.match(ANAH)), bekle(1500).then(() => null)]); } catch (_) { }
  if (hit && /[?&]v=/.test(u)) {   // "Güncelle" — ilk basışta yeni sürüm; ağ 6 sn'de yanıt vermezse önbellekteki
    try { const x = await Promise.race([sayfaYenile(), bekle(6000).then(() => null)]); if (x && x.yazildi) return x.res; } catch (_) { }
    return hit;
  }
  if (hit) { e.waitUntil(bekle(3500).then(sayfaYenile).catch(() => { })); return hit; }
  try { return (await Promise.race([sayfaYenile(), new Promise((_, rej) => setTimeout(() => rej(0), 12000))])).res; }
  catch (_) {
    try { const son = await (await caches.open(APP_CACHE)).match(ANAH); if (son) return son; } catch (__) { }
    return new Response('<meta charset=utf-8><meta name=viewport content="width=device-width"><body style="background:#080e1a;color:#e6eefb;font:16px system-ui;padding:28px"><p>Bağlantı yok. Biraz sonra tekrar deneyin.</p><button onclick="location.reload()" style="font:inherit;padding:10px 18px;border-radius:12px;border:0">Yeniden dene</button>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}
// ---- Uygulamanın kendi görselleri (logo, ikon, duvar kâğıdı): önbellekten anında ----
const statikMi = u => (/\.(webp|png|jpe?g|svg|ico|webmanifest|woff2?)(\?|$)/.test(u) || u.startsWith(KAPSAM + 'lib/') || u.startsWith(KAPSAM + 'harita/')) && !u.startsWith(KAPSAM + 'k/');
async function statikGetir(r, u) {
  let c = null, hit = null;
  try { c = await caches.open(APP_CACHE); hit = await Promise.race([c.match(u), bekle(1500).then(() => null)]); } catch (_) { }
  if (hit) return hit;
  try { const res = await fetch(r); if (res && res.ok && c) c.put(u, res.clone()).catch(() => { }); return res; }
  catch (_) { return new Response('', { status: 504 }); }
}

// ---- Çevrimdışı harita: parçalar küçük önbelleklere bölünür (z ve 8×8 karo bloğu) ----
const karoMu = u => /server\.arcgisonline\.com|tile\.openstreetmap\.org/.test(u);
function parca(u) {
  let z, x, y, m = /\/tile\/(\d+)\/(\d+)\/(\d+)/.exec(u);
  if (m) { z = +m[1]; y = +m[2]; x = +m[3]; }
  else { m = /\/(\d+)\/(\d+)\/(\d+)(?:@2x)?\.png/.exec(u); if (!m) return K2 + 'x'; z = +m[1]; x = +m[2]; y = +m[3]; }
  return z <= 7 ? K2 + z : K2 + z + '-' + (x >> 3) + '-' + (y >> 3);
}
// eski tek parça önbellek (binlerce karo): yalnız ağ yokken ya da yavaşken yedek olarak okunur; yeni düzen dolunca sayfa onu siler
let eskiVar = null, eskiT = 0, eskiAcik = false;
async function eskiVarMi() { const an = Date.now(); if (eskiVar === null || an - eskiT > 30000) { eskiT = an; try { eskiVar = await caches.has(ESKI_KARO); } catch (_) { eskiVar = false; } } return eskiVar; }
self.addEventListener('message', e => { if (e.data === 'eskiKaroSilindi') { eskiVar = false; eskiT = Date.now() + 864e5; eskiAcik = false; } });
async function eskiden(u) { if (!(await eskiVarMi())) throw 0; const o = await caches.open(ESKI_KARO); eskiAcik = true; const r = await o.match(u); if (!r) throw 0; return r; }
const korsTamam = new Set();   // bu sunucuda CORS isteği en az bir kez başarılı oldu mu (olduysa hata = ağ hatasıdır; ikinci istek yapılmaz)
async function karoGetir(e, u) {
  const ad = parca(u), sunucu = new URL(u).host; let hit = null;
  try { hit = await caches.match(u, { cacheName: ad }); } catch (_) { }   // yoksa boş önbellek oluşturmaz
  if (hit) return hit;
  // yazma, olay ömrüne bağlanır (SW erken kapatılırsa karo yarım kalmasın)
  const koy = res => { try { if (res && res.ok) { const kopya = res.clone(); e.waitUntil(caches.open(ad).then(c => c.put(u, kopya)).catch(() => { })); } } catch (_) { } return res; };
  let ham = null;   // sunucudan gelen yanıt (404/5xx olsa da) saklanır; aynı karo ikinci kez istenmez
  const ag = fetch(new Request(u, { mode: 'cors', credentials: 'omit' })).then(res => { ham = res; korsTamam.add(sunucu); if (!res.ok) throw 0; return res; });
  ag.catch(() => { });
  const cevrimdisi = self.navigator && self.navigator.onLine === false;
  let tamam = false;   // ağ cevap verdiyse eski dev önbellek hiç açılmaz
  const adaylar = (await eskiVarMi()) ? [ag, ag.catch(() => eskiden(u)), bekle(cevrimdisi || eskiAcik ? 0 : 2500).then(() => { if (tamam) throw 0; return eskiden(u); })] : [ag];
  try { const res = await ilkBasarili(adaylar); tamam = true; return koy(res); }
  catch (_) {
    if (ham) return ham;
    if (korsTamam.has(sunucu)) return new Response('', { status: 504 });
    try { return await fetch(e.request); } catch (__) { return new Response('', { status: 504 }); }
  }
}

// ---- Vektör harita (OpenFreeMap): görülen karolar, yazı tipleri ve simgeler önbelleğe alınır ----
// Karo adresinde haftalık veri sürümü bulunur; önbellek anahtarı sürümden bağımsızdır (z/x/y), böylece önbellek sürüm değişince boşa gitmez.
const OFM = 'https://tiles.openfreemap.org/', V1 = 'hisar-v1-', V1S = V1 + 'sabit';
const vDokunulan = new Set(); let vBudamaT = 0;
function vParca(u) {
  const m = /\/planet\/[^/]+\/(\d+)\/(\d+)\/(\d+)\.pbf/.exec(u); if (!m) return null;
  const z = +m[1], x = +m[2], y = +m[3];
  return { ad: z <= 8 ? V1 + z : V1 + z + '-' + (x >> 4) + '-' + (y >> 4), anah: OFM + 'k/' + z + '/' + x + '/' + y };
}
// en çok 300 karo bloğu tutulur; fazlası (bu oturumda dokunulmamış, en eski) silinir
async function vBuda() {
  const an = Date.now(); if (an - vBudamaT < 10 * 60000) return; vBudamaT = an;
  try { const adlar = (await caches.keys()).filter(a => a.startsWith(V1) && a !== V1S); let fazla = adlar.length - 300;
    for (const a of adlar) { if (fazla <= 0) break; if (vDokunulan.has(a)) continue; await caches.delete(a); fazla--; } } catch (_) { }
}
async function vkGetir(e, u) {
  const p = vParca(u);
  if (p) {
    vDokunulan.add(p.ad); let hit = null;
    try { hit = await caches.match(p.anah, { cacheName: p.ad }); } catch (_) { }
    if (hit) return hit;
    // çekim çok zayıfsa istek dakikalarca asılı kalmasın: 9 sn'de yanıt gelmezse hata dönülür (uygulama karo haritasına geçer);
    // indirme yine sürer ve geç gelen karo önbelleğe yazılır (harcanan veri boşa gitmez) indirme sürer ve geç gelen karo önbelleğe yazılır (harcanan veri boşa gitmez)
    const agP = fetch(e.request);
    e.waitUntil(agP.then(res => { if (res && res.ok) { const k = res.clone(); return caches.open(p.ad).then(c => c.put(p.anah, k)).then(vBuda); } }).catch(() => { }));
    try { return await Promise.race([agP, bekle(9000).then(() => { throw 0; })]); }
    catch (_) { return new Response('', { status: 504 }); }
  }
  let c = null; try { c = await caches.open(V1S); } catch (_) { }
  if (/\/planet\/?(\?|$)/.test(u)) {   // karo adresi (TileJSON): önbellektekisi 3 günden tazeyse HEMEN o verilir (harita ağı beklemeden çizilir), yenisi arka planda alınır;
    // daha eskiyse önce ağ (haftalık veri sürümü değişmiş olabilir), 2,5 sn'de gelmezse önbellekteki (v223)
    const ag = fetch(e.request).then(async res => { if (res && res.ok && c) { try { const g = await res.clone().text(); await c.put(u, new Response(g, { headers: { 'Content-Type': 'application/json', 'x-hisar-t': String(Date.now()) } })); } catch (_) { } } return res; });
    ag.catch(() => { });
    let eskisi = null; try { eskisi = c && await c.match(u); } catch (_) { }
    if (eskisi && Date.now() - (+eskisi.headers.get('x-hisar-t') || 0) < 3 * 864e5) { e.waitUntil(ag.catch(() => { })); return eskisi; }
    try { return await Promise.race([ag, bekle(2500).then(() => { throw 0; })]); }
    catch (_) { let hit = null; try { hit = c && await c.match(u); } catch (__) { } if (hit) return hit; try { return await ag; } catch (__) { return new Response('', { status: 504 }); } }
  }
  let hit = null; try { hit = c && await c.match(u); } catch (_) { }
  if (hit) return hit;
  try { const res = await fetch(e.request); if (res && res.ok && c) c.put(u, res.clone()).catch(() => { }); return res; }
  catch (_) { return new Response('', { status: 504 }); }
}

// ---- Güvenli mod: Türkiye haritası uygulamanın kendi sitesinde (harita-tr/). Bir kez iner, hiç silinmez (budama yok); parçalar küçük önbelleklere bölünür ----
const TR = 'hisar-tr-', TRS = TR + 'sabit';
async function trGetir(e, u) {
  const yol = u.slice((KAPSAM + 'harita-tr/').length).split('?')[0];
  if (yol === 'ozet.json' || yol === 'liste.txt') {   // paket bilgisi: önce ağ (yeni paket olabilir), yoksa önbellek
    let c = null; try { c = await caches.open(TRS); } catch (_) { }
    try { const res = await Promise.race([fetch(e.request), bekle(6000).then(() => { throw 0; })]); if (res && res.ok && c) c.put(KAPSAM + 'harita-tr/' + yol, res.clone()).catch(() => { }); return res; }
    catch (_) { try { const h = c && await c.match(KAPSAM + 'harita-tr/' + yol); if (h) return h; } catch (__) { } return new Response('', { status: 504 }); }
  }
  const m = /^(\d+)\/(\d+)\/(\d+)\.pbf$/.exec(yol);
  const ad = m ? (+m[1] <= 8 ? TR + m[1] : TR + m[1] + '-' + (+m[2] >> 4) + '-' + (+m[3] >> 4)) : TRS, anah = KAPSAM + 'harita-tr/' + yol;
  let hit = null; try { hit = await caches.match(anah, { cacheName: ad }); } catch (_) { }
  if (hit) return hit;
  try { const res = await Promise.race([fetch(anah, { credentials: 'same-origin' }), bekle(15000).then(() => { throw 0; })]);
    if (res && res.ok) { const k = res.clone(); e.waitUntil(caches.open(ad).then(c => c.put(anah, k)).catch(() => { })); }
    else if (res && res.status === 404 && m) return new Response(new Uint8Array(0), { status: 200, headers: { 'Content-Type': 'application/x-protobuf' } });   // denizde/sınır dışında parça yok: boş parça
    return res; }
  catch (_) { return new Response('', { status: 504 }); }
}

// ---- Sürümlü kitaplık dosyaları (erkek sesi için Piper kitaplığı vb.): bir kez iner, sonra önbellekten gelir (çevrimdışıyken de; v223) ----
const CDN = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/|cdnjs\.cloudflare\.com\/ajax\/libs\/)/, CDN_CACHE = 'hisar-kitaplik-v1';
async function cdnGetir(e, u) {
  let c = null, hit = null;
  try { c = await caches.open(CDN_CACHE); hit = await c.match(u); } catch (_) { }
  if (hit) return hit;
  const res = await fetch(e.request);
  try { if (res && res.ok && res.type !== 'opaque' && c) c.put(u, res.clone()).catch(() => { }); } catch (_) { }
  return res;
}

self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = r.url;
  if (CDN.test(u)) { e.respondWith(cdnGetir(e, u)); return; }
  if (karoMu(u)) { e.respondWith(karoGetir(e, u)); return; }
  if (u.startsWith(OFM)) { if (u.includes('yokla=')) return;   // bağlantı yoklaması önbelleğe girmez
    e.respondWith(vkGetir(e, u)); return; }
  if (r.mode === 'navigate' && sayfaMi(u)) { e.respondWith(sayfaGetir(e, u)); return; }
  if (u.startsWith(KAPSAM + 'harita-tr/')) { e.respondWith(trGetir(e, u)); return; }
  if (u.startsWith(KAPSAM) && statikMi(u)) { e.respondWith(statikGetir(r, u)); return; }
});
// sürüm: 220
