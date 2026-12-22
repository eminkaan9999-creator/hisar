// HİSAR İntikal servis çalışanı: bildirim + hızlı açılış + çevrimdışı harita
// Açılış yalnız küçük "uygulama" önbelleğine bağlıdır; harita parçaları ayrı, küçük önbelleklerde durur.
// Sözleşme (sahadaki eski sayfalar buna bağlı): önbellek adları, sayfanın `<kapsam>index.html` anahtarı ve karo bölme kuralı değişmez.
const APP_CACHE = 'hisar-app-v1',
  ESKI_KARO = 'hisar-karo-v1',
  K2 = 'hisar-k2-';
const KAPSAM = self.registration.scope,
  ANAH = KAPSAM + 'index.html';
const STATIK = [
  'a-hisar.webp',
  'a-tugay.webp',
  'a-tabur.webp',
  'duvar.webp',
  'icon-192.png',
  'apple-touch-icon.png?v=2',
  'favicon-32.png?v=2',
  'manifest.webmanifest',
  'lib/images/marker-icon.png',
  'lib/images/marker-icon-2x.png',
  'lib/images/marker-shadow.png',
  'lib/images/layers.png',
  'lib/images/layers-2x.png',
  // vektör harita: çizim kütüphanesi ve stiller (adresteki sürüm değişince yenisi iner)
  'harita/maplibre-gl.js?v=573',
  'harita/gunduz.json?v=7',
  'harita/gece.json?v=7',
  'harita/gunduz_g.json?v=7',
  'harita/gece_g.json?v=7'
];
const bekle = ms => new Promise(z => setTimeout(z, ms));
// ilk başarılı sonucu verir; hepsi başarısızsa reddeder
const ilkBasarili = ps =>
  new Promise((coz, red) => {
    let kalan = ps.length;
    ps.forEach(p =>
      Promise.resolve(p).then(coz, () => {
        if (--kalan === 0) red(0);
      })
    );
  });

// Yanıt gerçekten ve eksiksiz uygulama sayfası mı? Öyleyse sürüm numarasını, değilse 0 verir.
async function sayfaSurumu(res) {
  try {
    if (!res || !res.ok || res.redirected) return 0;
    if (!/text\/html/i.test(res.headers.get('content-type') || '')) return 0;
    const t = await res.clone().text(),
      m = /const SURUM=(\d+);/.exec(t);
    return m && t.length > 20000 && t.lastIndexOf('</html>') > t.length - 200 ? +m[1] : 0;
  } catch (_) {
    return 0;
  }
}
// Her zaman TEK kanonik adres (kapsam kökü) istenir. Dönen: { res, y } (y: geçerli sayfanın sürümü, değilse 0). Önbelleğe dokunmaz (v242)
async function sayfaAg() {
  const res = await fetch(KAPSAM, { cache: 'no-cache', credentials: 'same-origin' });
  return { res, y: await sayfaSurumu(res) };
}
// Ağdan gelen geçerli sayfayı önbelleğe yazar; önbellektekinden eski sayfa yazılmaz. Yazdıysa true
async function sayfaYaz(res, y) {
  if (!y) return false;
  try {
    const c = await caches.open(APP_CACHE),
      e = await sayfaSurumu(await c.match(ANAH));
    if (y >= e) {
      await c.put(ANAH, res);
      if (y > e) temizle();
      return true;
    }
  } catch (_) {}
  return false;
}
// Sayfayı ağdan alıp önbelleğe yazar (kurulumda ve arka plan güncellemesinde)
async function sayfaYenile() {
  const { res, y } = await sayfaAg();
  const yazildi = await sayfaYaz(res.clone(), y);
  return { res, y, yazildi };
}
// Aynı dosyanın, önbellekteki sayfanın artık istemediği eski ?v= kopyalarını siler (ör. maplibre-gl.js?v=573 ≈ 0,9 MB)
async function temizle() {
  try {
    const c = await caches.open(APP_CACHE),
      s = await c.match(ANAH),
      html = s ? await s.text() : '';
    if (!html) return;
    const guncel = new Set(STATIK.map(x => KAPSAM + x)),
      yollar = new Set(STATIK.map(x => x.split('?')[0]));
    for (const k of await c.keys()) {
      const u = k.url;
      if (u === ANAH || guncel.has(u) || u.indexOf('?') < 0) continue;
      const kisa = u.slice(KAPSAM.length);
      if (yollar.has(kisa.split('?')[0]) && !html.includes(kisa)) await c.delete(k);
    }
  } catch (_) {}
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    (async () => {
      const c = await caches.open(APP_CACHE);
      try {
        await sayfaYenile();
      } catch (_) {}
      // uygulama ve açılış görselleri kurulurken önbelleğe alınır: açılış ağı beklemez.
      // Önbellekte geçerli sayfa yoksa kurulum BAŞARISIZ sayılır ("SW var ama çevrimdışı açılmıyor" durumu oluşmaz; tarayıcı sonraki açılışta yeniden dener)
      if (!(await sayfaSurumu(await c.match(ANAH)))) throw new Error('uygulama sayfası önbelleğe alınamadı');
      await Promise.all(
        STATIK.map(x =>
          fetch(KAPSAM + x, { cache: 'no-cache' })
            .then(r => {
              if (r.ok) return c.put(KAPSAM + x, r);
            })
            .catch(() => {})
        )
      );
    })()
  );
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim().then(temizle)));

// Dokununca açılacak ekran: sunucu yalnız başlıkla metni iletir, konu onlardan anlaşılır ('' : yalnız uygulama öne gelir)
const bildirimKonu = (baslik, metin) =>
  /^(Yeni (sesli )?(mesaj|fotoğraf)|Size özel )|konumunu gönderdi$/.test(metin)
    ? 'mesaj'
    : /hesap başvurusu/i.test(baslik)
      ? 'hesap'
      : /Hareket izni|Kontrol formu/.test(baslik)
        ? 'form'
        : '';
// Bildirim (R4-11): yükte etiket varsa aynı konudaki bildirim öncekinin yerine geçer (ses/titreşim korunur), yoksa her bildirim
// ayrı kalır (v220 gibi); yükte kapsam içi adres varsa tıklayınca o ekran açılır
self.addEventListener('push', e => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (_) {
    d = { metin: e.data ? e.data.text() : '' };
  }
  let url = KAPSAM;
  try {
    if (typeof d.url === 'string' && d.url) {
      const u = new URL(d.url, KAPSAM).href;
      if (u.startsWith(KAPSAM)) url = u;
    }
  } catch (_) {}
  const etiket = typeof d.etiket === 'string' && d.etiket ? 'hisar-' + d.etiket.slice(0, 60) : '',
    konu = bildirimKonu(String(d.baslik || ''), String(d.metin || ''));
  e.waitUntil(
    self.registration.showNotification(
      d.baslik || 'HİSAR İntikal Takip',
      Object.assign(
        {
          body: d.metin || '',
          icon: 'icon-192.png',
          badge: 'icon-192.png',
          data: { url, konu }
        },
        etiket ? { tag: etiket, renotify: true } : { tag: 'intikal-' + Date.now() }
      )
    )
  );
});
// Bildirime dokunma: açık uygulama penceresi öne alınır ve ilgili ekranı açar (618 bildirimdenAc); pencere yoksa adres açılır
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || KAPSAM,
    konu = (e.notification.data && e.notification.data.konu) || '';
  e.waitUntil(
    (async () => {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of list) {
        if (!c.url.startsWith(KAPSAM)) continue;
        try {
          if (url !== KAPSAM && c.navigate) await c.navigate(url);
          else if (konu) c.postMessage({ bildirim: konu });
        } catch (_) {}
        return c.focus();
      }
      return self.clients.openWindow(konu && url === KAPSAM ? KAPSAM + '#bildirim=' + konu : url);
    })()
  );
});
// Tarayıcı aboneliği yenilediğinde/düşürdüğünde açık sayfalar haber alır; sayfa aboneliği yeniden kurup sunucuya yazar
// (kapalıysa bir sonraki açılışta abonelik sağlığı denetimi aynı işi yapar)
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(L => L.forEach(c => c.postMessage('aboneDegisti')))
  );
});

// ---- Uygulama sayfası: önce önbellek; yenisi arka planda iner. "Güncelle" (?v=) ise önce ağ. ----
// Yalnız kapsam kökü ve index.html uygulama sayfasıdır (version.json, k/…txt gibi adresler uygulama sayılmaz)
const sayfaMi = u => {
  const s = u.search(/[?#]/),
    yol = s < 0 ? u : u.slice(0, s);
  return yol === KAPSAM || yol === ANAH;
};
/* son sayfa açılışı: sayfa nereden geldi (kay: onb önbellek, ag ağ, yok) ve önbellek kaç ms'de yanıt verdi (onb; -1: henüz vermedi).
   Açılış ölçümü (985) sorar; kişisel bilgi içermez */
let SON_ACILIS = null;
async function sayfaGetir(e, u) {
  // Açılış hiçbir zaman tek bir yavaş kaynağa bağlı kalmaz (v227): önbellek 400 ms'de yanıt vermezse ağ da yarışa girer, hangisi önce
  // geçerli sayfayı verirse o açılır. Önbellek geç de olsa yanıt verirse ağ beklenmez.
  const t0 = Date.now(),
    olc = (SON_ACILIS = { kay: '', onb: -1 }),
    isaret = (k, x) => (olc.kay || (olc.kay = k), x);
  const onb = caches
    .open(APP_CACHE)
    .then(c => c.match(ANAH))
    .catch(() => null)
    .then(h => ((olc.onb = Date.now() - t0), h));
  /* ana ekrana ?v= adresiyle eklenmiş simge her açılışta aynı eski damgayı getirir: 10 dakikadan eskiyse olağan açılıştır, ağ beklenmez */
  const vm = /[?&]v=(\d{13})\b/.exec(u),
    guncelle = /[?&]v=/.test(u) && !(vm && Date.now() - vm[1] > 600000);
  let ag = null;
  /* v242: ağdan gelen geçerli sayfa önbelleğe yazılmasını beklemeden verilir, yazma arkada sürer. iPhone'da önbellek soğuk açılışta
     saniyelerce yanıt vermeyebiliyor; ağ yarışçısı da önbelleğe yazmayı beklediği için açılış ikisini birden bekliyordu (sahada ≈10 sn) */
  const agBaslat = () =>
    ag ||
    (ag = sayfaAg().then(({ res, y }) => {
      if (!y) return Promise.reject(0);
      const yaz = sayfaYaz(res.clone(), y).catch(() => {});
      try {
        e.waitUntil(yaz);
      } catch (_) {}
      return res;
    }));
  /* v241: sayfa yeni sürümü önceden indirip önbelleğe yazdıysa (adreste s=<sürüm>) ağ hiç beklenmez: önbellekteki o sürüm hemen açılır */
  const istenen = +((/[?&]s=(\d+)/.exec(u) || [])[1] || 0);
  if (guncelle && istenen) {
    try {
      const h = await Promise.race([onb, bekle(1500).then(() => null)]);
      if (h && (await sayfaSurumu(h)) >= istenen) return isaret('onb', h);
    } catch (_) {}
  }
  if (guncelle) {
    // "Güncelle": yeni sürüm en çok 3 sn beklenir, gelmezse önbellekteki açılır (yenisi arkada iner)
    agBaslat().catch(() => {});
    try {
      const x = await Promise.race([ag, bekle(3000).then(() => Promise.reject(0))]);
      if (x) return isaret('ag', x);
    } catch (_) {}
  }
  const ilk = await Promise.race([onb, bekle(400).then(() => 'gec')]);
  if (ilk && ilk !== 'gec') {
    isaret('onb');
    /* v241: arka planda yalnız küçük sürüm dosyasına bakılır; sayfa (≈400 KB) ancak yeni sürüm varsa iner – açılışta yavaş hatta
       harita parçalarıyla yarışmasın */
    if (!guncelle)
      e.waitUntil(
        bekle(3500)
          .then(async () => {
            const r = await fetch(KAPSAM + 'version.json?t=' + Date.now(), { cache: 'no-store' });
            const y = r.ok ? +(await r.json()).v || 0 : 0;
            if (y && y > (await sayfaSurumu(ilk))) await agBaslat();
          })
          .catch(() => {})
      );
    return ilk;
  }
  agBaslat().catch(() => {});
  try {
    const kazanan = await Promise.race([
      ilkBasarili([onb.then(h => (h ? isaret('onb', h) : Promise.reject(0))), ag.then(r => isaret('ag', r))]),
      bekle(15000).then(() => Promise.reject(0))
    ]);
    if (kazanan) return kazanan;
  } catch (_) {}
  try {
    const son = await onb;
    if (son) return isaret('onb', son);
  } catch (__) {}
  isaret('yok');
  return new Response(
    '<meta charset=utf-8><meta name=viewport content="width=device-width"><body style="background:#080e1a;color:#e6eefb;font:16px system-ui;padding:28px"><p>Bağlantı yok. Biraz sonra tekrar deneyin.</p><p><a style="color:#8fd3ff" href="./?v=' +
      Date.now() +
      '">Yeniden dene</a></p>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}
// ---- Uygulamanın kendi görselleri (logo, ikon, duvar kâğıdı): önbellekten anında ----
const statikMi = u =>
  (/\.(webp|png|jpe?g|svg|ico|webmanifest|woff2?)(\?|$)/.test(u) || u.startsWith(KAPSAM + 'lib/') || u.startsWith(KAPSAM + 'harita/')) &&
  !u.startsWith(KAPSAM + 'k/');
async function statikGetir(r, u) {
  let c = null,
    hit = null;
  try {
    c = await caches.open(APP_CACHE);
    hit = await Promise.race([c.match(u), bekle(1500).then(() => null)]);
  } catch (_) {}
  if (hit) return hit;
  try {
    const res = await fetch(r);
    if (res && res.ok && c) c.put(u, res.clone()).catch(() => {});
    return res;
  } catch (_) {
    return new Response('', { status: 504 });
  }
}

// ---- Çevrimdışı harita: parçalar küçük önbelleklere bölünür (z ve 8×8 karo bloğu) ----
const karoMu = u => /server\.arcgisonline\.com|tile\.openstreetmap\.org/.test(u);
function parca(u) {
  let z,
    x,
    y,
    m = /\/tile\/(\d+)\/(\d+)\/(\d+)/.exec(u);
  if (m) {
    z = +m[1];
    y = +m[2];
    x = +m[3];
  } else {
    m = /\/(\d+)\/(\d+)\/(\d+)(?:@2x)?\.png/.exec(u);
    if (!m) return K2 + 'x';
    z = +m[1];
    x = +m[2];
    y = +m[3];
  }
  return z <= 7 ? K2 + z : K2 + z + '-' + (x >> 3) + '-' + (y >> 3);
}
// eski tek parça önbellek (binlerce karo): yalnız ağ yokken ya da yavaşken yedek olarak okunur; yeni düzen dolunca sayfa onu siler
let eskiVar = null,
  eskiT = 0,
  eskiAcik = false;
async function eskiVarMi() {
  const an = Date.now();
  if (eskiVar === null || an - eskiT > 30000) {
    eskiT = an;
    try {
      eskiVar = await caches.has(ESKI_KARO);
    } catch (_) {
      eskiVar = false;
    }
  }
  return eskiVar;
}
self.addEventListener('message', e => {
  if (e.data && e.data.tur === 'acilisSor' && e.ports && e.ports[0]) {
    try {
      e.ports[0].postMessage(SON_ACILIS);
    } catch (_) {}
    return;
  }
  // sayfa, eski harita önbelleklerini depoya taşımadan önce sorar (460 haritaGoc): bu işçi depoyu okur
  if (e.data && e.data.tur === 'depoSor' && e.ports && e.ports[0]) {
    try {
      e.ports[0].postMessage(1);
    } catch (_) {}
    return;
  }
  if (e.data === 'eskiKaroSilindi') {
    eskiVar = false;
    eskiT = Date.now() + 864e5;
    eskiAcik = false;
  }
});
async function eskiden(u) {
  if (!(await eskiVarMi())) throw 0;
  const o = await caches.open(ESKI_KARO);
  eskiAcik = true;
  const r = await o.match(u);
  if (!r) throw 0;
  return r;
}
// Blokların son kullanım günü: budama en eski kullanılandan başlar (R4-13 vBuda, R4-04 karo budaması). Kayıt uygulama
// önbelleğinde tek bir JSON girdisidir (önbellek adı eklenmez); gün çözünürlüğünde tutulduğu için blok başına günde en çok bir
// kez değişir, yazımı 3 sn toplanır.
const KUL_ANAH = KAPSAM + 'sw-karo-kullanim.json',
  KUL = new Map(),
  gunNo = () => Math.floor(Date.now() / 864e5);
let kulHazir = null,
  kulKirli = false,
  kulBekliyor = false;
function kulOku() {
  return (
    kulHazir ||
    (kulHazir = (async () => {
      try {
        const r = await (await caches.open(APP_CACHE)).match(KUL_ANAH),
          j = r ? await r.json() : {};
        for (const a in j) if (!(KUL.get(a) >= j[a])) KUL.set(a, j[a]);
      } catch (_) {}
    })())
  );
}
// blok kullanıldı (önbellekten verildi ya da içine karo yazılıyor)
function kullanildi(e, ad) {
  const g = gunNo();
  if (KUL.get(ad) === g) return;
  KUL.set(ad, g);
  kulKirli = true;
  if (!kulBekliyor) {
    kulBekliyor = true;
    try {
      e.waitUntil(bekle(3000).then(kulYaz));
    } catch (_) {
      kulBekliyor = false;
    }
  }
}
async function kulYaz() {
  kulBekliyor = false;
  if (!kulKirli) return;
  kulKirli = false;
  try {
    await kulOku();
    const varolan = new Set(await caches.keys()),
      j = {};
    for (const [a, g] of KUL) if (varolan.has(a)) j[a] = g; // silinmiş blok kayıttan düşer
    await (
      await caches.open(APP_CACHE)
    ).put(KUL_ANAH, new Response(JSON.stringify(j), { headers: { 'Content-Type': 'application/json' } }));
  } catch (_) {}
}
// blokları en eski kullanılan başta olacak biçimde sıralar (kaydı olmayan en eski sayılır)
async function eskidenYeniye(adlar) {
  await kulOku();
  return adlar.slice().sort((a, b) => (KUL.get(a) || 0) - (KUL.get(b) || 0));
}
// Karo önbelleği budaması (R4-04): kullanım kotanın %60'ını ya da 600 MB'yi aşınca z≥11 blokları en eski kullanılandan başlayarak
// silinir; Türkiye geneli (z≤10) ve bugün kullanılan bloklar kalır. Hedef: %50 ve 500 MB altı. Yazım yer yüzünden yapılamadıysa
// hemen (silinecek blok bulunamadıysa 30 sn içinde yeniden bakılmaz), yoksa en çok 10 dk'da bir bakılır. Aynı anda gelen çağrılar
// tek budamayı bekler. Bir şey silindiyse true döner.
let kBudamaT = 0,
  kBosT = 0,
  kBudaSurer = null;
function kBuda(zorla) {
  if (kBudaSurer) return kBudaSurer;
  const an = Date.now();
  if (zorla ? an - kBosT < 30000 : an - kBudamaT < 10 * 60000) return Promise.resolve(false);
  kBudamaT = an;
  kBudaSurer = kBudaYap(zorla).then(s => {
    kBudaSurer = null;
    if (zorla && !s) kBosT = Date.now();
    return s;
  });
  return kBudaSurer;
}
async function kBudaYap(zorla) {
  try {
    const st = self.navigator && self.navigator.storage;
    if (!st || !st.estimate) return false;
    let d = await st.estimate();
    if (!zorla && !(d.usage > Math.min(d.quota * 0.6, 600e6))) return false;
    const bugun = gunNo(),
      aday = (
        await eskidenYeniye(
          (await caches.keys()).filter(a => {
            const m = /^hisar-k2-(\d+)-/.exec(a);
            return m && +m[1] >= 11;
          })
        )
      ).filter(a => KUL.get(a) !== bugun);
    let silinen = 0;
    for (let i = 0; i < aday.length && silinen < 200; i += 10) {
      const once = d.usage;
      for (const a of aday.slice(i, i + 10)) {
        if (KUL.get(a) === bugun) continue;
        await caches.delete(a);
        KUL.delete(a);
        silinen++;
      }
      d = await st.estimate();
      // hedefe inildiyse durulur; silme kullanıma yansımadıysa da durulur (önbellek bir yerde açık tutuluyorsa tarayıcı silmeyi
      // erteler; körlemesine sürdürmek bütün çevrimdışı haritayı silebilir). Bir çalışmada en çok 200 blok silinir.
      if (d.usage < Math.min(d.quota * 0.5, 500e6) || !(d.usage < once)) break;
    }
    if (silinen) {
      kulKirli = true;
      await kulYaz();
    }
    return silinen > 0;
  } catch (_) {
    return false;
  }
}
// Karo yazımı olay ömrüne bağlıdır ve hatası yutulmaz (R4-04): yer kalmadıysa önce eski bloklar budanır ve karo bir kez daha
// yazılır; yine yazılamazsa açık sayfalara { tur: 'karoYazilamadi' } iletisi gider (dakikada en çok bir; indirici "yer kalmadı" diyebilir)
let doluIletiT = 0;
async function karoYaz(e, ad, u, res) {
  const yedek = res.clone();
  kullanildi(e, ad); // yazılan blok bugün kullanılmış sayılır: yer açmak için yapılan budama onu silmez
  try {
    await (await caches.open(ad)).put(u, res);
    await kBuda(false);
    return;
  } catch (h) {
    try {
      if (await kBuda(true)) {
        await (await caches.open(ad)).put(u, yedek);
        return;
      }
    } catch (_) {}
    if (Date.now() - doluIletiT < 60000) return;
    doluIletiT = Date.now();
    try {
      (await self.clients.matchAll({ type: 'window' })).forEach(c =>
        c.postMessage({ tur: 'karoYazilamadi', hata: String((h && h.name) || h) })
      );
    } catch (_) {}
  }
}
// bu sunucuda CORS isteği en az bir kez başarılı oldu mu (olduysa hata ağ hatasıdır; ikinci istek yapılmaz)
const korsTamam = new Set();
async function karoGetir(e, u) {
  const ad = parca(u),
    sunucu = new URL(u).host;
  let hit = null;
  try {
    hit = await caches.match(u, { cacheName: ad });
  } catch (_) {} // yoksa boş önbellek oluşturmaz
  if (hit) {
    kullanildi(e, ad);
    return hit;
  }
  const koy = res => {
    try {
      if (res && res.ok) e.waitUntil(karoYaz(e, ad, u, res.clone()));
    } catch (_) {}
    return res;
  };
  let ham = null; // sunucudan gelen yanıt (404/5xx olsa da) saklanır
  const ag = fetch(new Request(u, { mode: 'cors', credentials: 'omit' })).then(res => {
    ham = res;
    korsTamam.add(sunucu);
    if (!res.ok) throw 0;
    return res;
  });
  ag.catch(() => {});
  const cevrimdisi = self.navigator && self.navigator.onLine === false;
  let tamam = false; // ağ cevap verdiyse eski dev önbellek hiç açılmaz
  const adaylar = (await eskiVarMi())
    ? [
        ag,
        ag.catch(() => eskiden(u)),
        bekle(cevrimdisi || eskiAcik ? 0 : 2500).then(() => {
          if (tamam) throw 0;
          return eskiden(u);
        })
      ]
    : [ag];
  try {
    const res = await ilkBasarili(adaylar);
    tamam = true;
    return koy(res);
  } catch (_) {
    // başarısız karo ikinci kez istenmez (R4-13): sunucu yanıt verdiyse o yanıt (404/5xx), vermediyse 504. İki karo sunucusu da CORS
    // yanıtı verir (sayfanın indiricisi de buna dayanır); ağ hatası, CORS'suz ikinci bir istekle düzelmez; tek ayrık durum aşağıda
    if (ham) return ham;
    // CORS bu sunucuda hiç çalışmadıysa (sunucu izin başlığı göndermiyor olabilir) sayfanın kendi isteği bir kez denenir:
    // görüntü gösterilir ama önbelleğe yazılmaz
    if (!korsTamam.has(sunucu))
      try {
        return await fetch(e.request);
      } catch (__) {}
    return new Response('', { status: 504 });
  }
}

// ---- Vektör harita (OpenFreeMap): görülen karolar, yazı tipleri ve simgeler önbelleğe alınır ----
// Karo adresinde haftalık veri sürümü bulunur; önbellek anahtarı sürümden bağımsızdır (z/x/y), böylece önbellek sürüm değişince boşa gitmez.
const OFM = 'https://tiles.openfreemap.org/',
  V1 = 'hisar-v1-',
  V1S = V1 + 'sabit';
const vDokunulan = new Set();
let vBudamaT = 0;
function vParca(u) {
  const m = /\/planet\/[^/]+\/(\d+)\/(\d+)\/(\d+)\.pbf/.exec(u);
  if (!m) return null;
  const z = +m[1],
    x = +m[2],
    y = +m[3];
  return { ad: z <= 8 ? V1 + z : V1 + z + '-' + (x >> 4) + '-' + (y >> 4), anah: OFM + 'k/' + z + '/' + x + '/' + y };
}
// en çok 300 karo bloğu tutulur; fazlası en eski kullanılandan başlayarak silinir (bu çalışmada dokunulanlar kalır; R4-13)
async function vBuda() {
  const an = Date.now();
  if (an - vBudamaT < 10 * 60000) return;
  vBudamaT = an;
  try {
    const adlar = (await caches.keys()).filter(a => a.startsWith(V1) && a !== V1S);
    let fazla = adlar.length - 300;
    if (fazla <= 0) return;
    for (const a of await eskidenYeniye(adlar)) {
      if (fazla <= 0) break;
      if (vDokunulan.has(a)) continue;
      await caches.delete(a);
      KUL.delete(a);
      fazla--;
    }
    kulKirli = true;
    await kulYaz();
  } catch (_) {}
}
async function vkGetir(e, u) {
  const p = vParca(u);
  if (p) {
    vDokunulan.add(p.ad);
    let hit = null;
    try {
      hit = await caches.match(p.anah, { cacheName: p.ad });
    } catch (_) {}
    if (hit) {
      kullanildi(e, p.ad);
      return hit;
    }
    // çekim çok zayıfsa istek dakikalarca asılı kalmasın: 9 sn'de yanıt gelmezse hata dönülür (uygulama karo haritasına geçer);
    // indirme yine sürer ve geç gelen karo önbelleğe yazılır (harcanan veri boşa gitmez)
    const agP = fetch(e.request);
    e.waitUntil(
      agP
        .then(res => {
          if (res && res.ok) {
            const k = res.clone();
            return caches
              .open(p.ad)
              .then(c => c.put(p.anah, k))
              .then(() => {
                kullanildi(e, p.ad);
                return vBuda();
              });
          }
        })
        .catch(() => {})
    );
    try {
      return await Promise.race([
        agP,
        bekle(9000).then(() => {
          throw 0;
        })
      ]);
    } catch (_) {
      return new Response('', { status: 504 });
    }
  }
  let c = null;
  try {
    c = await caches.open(V1S);
  } catch (_) {}
  if (/\/planet\/?(\?|$)/.test(u)) {
    // karo adresi (TileJSON): önbellektekisi 3 günden tazeyse HEMEN o verilir (harita ağı beklemeden çizilir), yenisi arka planda alınır;
    // daha eskiyse önce ağ (haftalık veri sürümü değişmiş olabilir), 2,5 sn'de gelmezse önbellekteki (v223)
    const ag = fetch(e.request).then(async res => {
      if (res && res.ok && c) {
        try {
          const g = await res.clone().text();
          await c.put(u, new Response(g, { headers: { 'Content-Type': 'application/json', 'x-hisar-t': String(Date.now()) } }));
        } catch (_) {}
      }
      return res;
    });
    ag.catch(() => {});
    let eskisi = null;
    try {
      eskisi = c && (await c.match(u));
    } catch (_) {}
    if (eskisi && Date.now() - (+eskisi.headers.get('x-hisar-t') || 0) < 3 * 864e5) {
      e.waitUntil(ag.catch(() => {}));
      return eskisi;
    }
    try {
      return await Promise.race([
        ag,
        bekle(2500).then(() => {
          throw 0;
        })
      ]);
    } catch (_) {
      let hit = null;
      try {
        hit = c && (await c.match(u));
      } catch (__) {}
      if (hit) return hit;
      try {
        return await ag;
      } catch (__) {
        return new Response('', { status: 504 });
      }
    }
  }
  let hit = null;
  try {
    hit = c && (await c.match(u));
  } catch (_) {}
  if (hit) return hit;
  try {
    const res = await fetch(e.request);
    if (res && res.ok && c) c.put(u, res.clone()).catch(() => {});
    return res;
  } catch (_) {
    return new Response('', { status: 504 });
  }
}

// ---- Güvenli mod: Türkiye haritası uygulamanın kendi sitesinde (harita-tr/). Bir kez iner, hiç silinmez (budama yok) ----
/* v248: parçalar tek bir IndexedDB deposunda durur ('hisar-harita' → 'karo', anahtar 'z/x/y' ya da 'dem/z/x/y', değer ham bayt). Önceden
   16×16'lık her bölge ayrı önbellekti (hisar-tr-z-x-y); telefon gezdikçe çoğalıyordu ve iPhone, sayfayı verirken önbelleklerin hepsine
   bakıyor: 63 önbellekle 0,46 sn olan açılış 226 önbellekle 1,06 sn oldu (acilis_olcum). Eski önbellekler sayfa boştayken depoya taşınıp
   silinir (460 haritaGoc); taşınana dek yedek olarak okunur. Yazı tipi, simge ve paket bilgisi hisar-tr-sabit'te kalır. */
const TR = 'hisar-tr-',
  TRS = TR + 'sabit';
let hdP = null;
const hdAc = () =>
  hdP ||
  (hdP = new Promise((coz, red) => {
    const r = indexedDB.open('hisar-harita', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('karo');
    r.onsuccess = () => {
      const d = r.result;
      d.onclose = () => (hdP = null);
      d.onversionchange = () => {
        d.close();
        hdP = null;
      };
      coz(d);
    };
    r.onerror = () => red(r.error);
    setTimeout(red, 4000, new Error('depo açılmadı')); /* iPhone'da depo ara sıra hiç yanıt vermez: harita ağdan sürer */
  }).catch(e => {
    hdP = null;
    throw e;
  }));
// Depoda bir işlem; iPhone arka planda bağlantıyı düşürebilir: bir kez yeniden açılıp denenir
async function hdIs(kip, f, yeniden) {
  try {
    const d = await hdAc();
    return await new Promise((coz, red) => {
      const t = d.transaction('karo', kip),
        r = f(t.objectStore('karo'));
      t.oncomplete = () => coz(r.result);
      t.onabort = t.onerror = () => red(t.error);
    });
  } catch (e) {
    if (yeniden || (e && e.name === 'QuotaExceededError')) throw e;
    hdP = null;
    return hdIs(kip, f, true);
  }
}
const hdYanit = (b, yol) =>
  new Response(b, { status: 200, headers: { 'Content-Type': yol.endsWith('.webp') ? 'image/webp' : 'application/x-protobuf' } });
const hdAnah = yol => yol.replace(/\.(pbf|webp)$/, '');
async function trGetir(e, u) {
  const yol = u.slice((KAPSAM + 'harita-tr/').length).split('?')[0];
  if (yol === 'ozet.json' || yol === 'liste.txt') {
    // paket bilgisi: önce ağ (yeni paket olabilir), yoksa önbellek
    let c = null;
    try {
      c = await caches.open(TRS);
    } catch (_) {}
    try {
      const res = await Promise.race([
        fetch(e.request),
        bekle(6000).then(() => {
          throw 0;
        })
      ]);
      if (res && res.ok && c) c.put(KAPSAM + 'harita-tr/' + yol, res.clone()).catch(() => {});
      return res;
    } catch (_) {
      try {
        const h = c && (await c.match(KAPSAM + 'harita-tr/' + yol));
        if (h) return h;
      } catch (__) {}
      return new Response('', { status: 504 });
    }
  }
  /* v236: yükselti verisi (dem/z/x/y.webp) kendi önbelleğinde */
  const m = /^(?:dem\/)?(\d+)\/(\d+)\/(\d+)\.(?:pbf|webp)$/.exec(yol),
    dm = yol.startsWith('dem/') ? 'dem-' : '';
  const ad = m ? (+m[1] <= 8 ? TR + dm + m[1] : TR + dm + m[1] + '-' + (+m[2] >> 4) + '-' + (+m[3] >> 4)) : TRS,
    anah = KAPSAM + 'harita-tr/' + yol;
  let hit = null;
  if (m)
    try {
      const b = await Promise.race([hdIs('readonly', d => d.get(hdAnah(yol))), bekle(5000)]); // depo yanıt vermezse ağdan
      if (b) return hdYanit(b, yol);
    } catch (_) {}
  try {
    hit = await caches.match(anah, { cacheName: ad });
  } catch (_) {} // yoksa boş önbellek oluşturmaz
  if (hit) return hit;
  try {
    const res = await Promise.race([
      fetch(anah, { credentials: 'same-origin' }),
      bekle(15000).then(() => {
        throw 0;
      })
    ]);
    if (res && res.ok) {
      const k = res.clone();
      e.waitUntil(
        // depo açılamıyorsa (bozuk ya da kapalı IndexedDB) eski düzendeki önbelleğe yazılır: harita çevrimdışı yine açılır
        (m
          ? k.arrayBuffer().then(b =>
              hdIs('readwrite', d => d.put(b, hdAnah(yol))).catch(h => {
                if (h && h.name === 'QuotaExceededError') throw h;
                return caches.open(ad).then(c => c.put(anah, hdYanit(b, yol)));
              })
            )
          : caches.open(ad).then(c => c.put(anah, k))
        ).catch(() => {})
      );
    } else if (res && res.status === 404 && m)
      return new Response(new Uint8Array(0), { status: 200, headers: { 'Content-Type': 'application/x-protobuf' } }); // denizde/sınır dışında parça yok: boş parça
    return res;
  } catch (_) {
    return new Response('', { status: 504 });
  }
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = r.url;
  if (karoMu(u)) {
    e.respondWith(karoGetir(e, u));
    return;
  }
  if (u.startsWith(OFM)) {
    if (u.includes('yokla=')) return; // bağlantı yoklaması önbelleğe girmez
    e.respondWith(vkGetir(e, u));
    return;
  }
  if (r.mode === 'navigate' && sayfaMi(u)) {
    e.respondWith(sayfaGetir(e, u));
    return;
  }
  if (u.startsWith(KAPSAM + 'harita-tr/')) {
    e.respondWith(trGetir(e, u));
    return;
  }
  if (u.startsWith(KAPSAM) && statikMi(u)) {
    e.respondWith(statikGetir(r, u));
    return;
  }
});
// sürüm: 249
