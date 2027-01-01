// HİSAR İntikal servis çalışanı: bildirim + hızlı açılış + çevrimdışı harita
// Açılış yalnız küçük "uygulama" önbelleğine bağlıdır; harita parçaları tek bir IndexedDB deposunda durur (v250).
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
  'harita/gece_g.json?v=7',
  // rapor PDF'i (js/200): internetsiz telefonda da ilk paylaşmada hazır olsun (v274)
  'lib/jspdf-2.5.1.umd.min.js'
];
const bekle = ms => new Promise(z => setTimeout(z, ms));
// Uygulamanın bu işçiye bıraktığı kayıt (js/015 snBildDepo): 'k' bildirimleri açan anahtar, 'kapali' kapalı intikal açık
const isciKaydi = ad =>
  new Promise((tamam, hata) => {
    const r = indexedDB.open('hisar-bildirim', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('a');
    r.onerror = () => hata(r.error);
    r.onsuccess = () => {
      const db = r.result,
        i = db.transaction('a', 'readonly').objectStore('a').get(ad);
      i.onsuccess = () => (db.close(), tamam(i.result));
      i.onerror = () => (db.close(), hata(i.error));
    };
  });
/* Kapalı intikal (js/016): işçi de hiçbir yere bağlanmaz; dosyalar yalnız telefondan verilir. İşçinin bütün istekleri bu fetch'ten geçer.
   Uyanınca kaydı okur (hisar-bildirim deposu, 'kapali'); kayıt okunana dek istek en çok 1,5 sn bekler */
let KAPALI = null;
const kapaliP = isciKaydi('kapali')
    .catch(() => null)
    .then(v => {
      if (KAPALI === null) KAPALI = !!v;
    }),
  agIste = self.fetch.bind(self);
self.fetch = async (...a) => {
  if (KAPALI === null) await Promise.race([kapaliP, bekle(1500)]);
  if (KAPALI) throw new TypeError('Kapalı intikal');
  return agIste(...a);
};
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

/* Telefondaki kopya ile ağın yarışı (v250): kopya 400 ms'de (sabir) gelirse ağa gidilmez; geç kalırsa ağ da başlar, hangisi önce verirse
   o. Çok önbellekli iPhone'da önbellek soğuk açılışta 7-9 sn yanıt vermiyordu; harita kitaplığı ve parçalar, bağlantı varken bile onu
   bekliyordu. Ağ, yanıtın gövdesi de tam inince kazanır: çok zayıf hatta başlığı gelip gövdesi takılan yanıt, az sonra gelecek kopyanın
   önüne geçmesin. kop: Response'a ya da null'a çözülen söz (reddetmez) · agBas: ağı başlatan işlev (alamazsa reddeder) */
async function yaris(kop, agBas, sabir) {
  const h = await Promise.race([kop, bekle(sabir).then(() => 'gec')]);
  if (h !== 'gec') return h || agBas();
  const ag = agBas().then(async r => {
    await r.clone().arrayBuffer();
    return r;
  });
  return ilkBasarili([kop.then(x => x || Promise.reject(0)), ag]);
}
/* Önbellek uykuda: bu açılışta sorulan bir şeye 400 ms'de yanıt vermedi. Yanıt verene dek art arda istenen dosyalar (kitaplık, stil, yazı
   tipi) yeniden 400'er ms beklemez, ağ hemen başlar */
let onbUykuda = false;
const onbUyandi = x => ((onbUykuda = false), x);
const sureli = (p, ms) => Promise.race([p, bekle(ms).then(() => Promise.reject(0))]);
/* Değişmeyen dosya (görsel, kitaplık, yazı tipi, simge): önbellekten, yoksa ağdan alınıp önbelleğe yazılır */
async function sabitGetir(e, istek, u, onbellek, sabir) {
  const c = caches.open(onbellek),
    kop = c
      .then(c => c.match(u))
      .catch(() => null)
      .then(onbUyandi);
  let ham = null; // sunucunun yanıtı (404/5xx olsa da) sayfaya verilir
  try {
    return await yaris(
      kop,
      async () => {
        const res = (ham = await sureli(fetch(istek), 15000));
        if (!res.ok) throw 0;
        const k = res.clone();
        e.waitUntil(c.then(c => c.put(u, k)).catch(() => {}));
        return res;
      },
      sabir || (onbUykuda ? 0 : 400)
    );
  } catch (_) {
    return ham || new Response('', { status: 504 });
  }
}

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

// Uygulamanın dosyalarını (görseller, çizim kitaplığı, stiller) önbelleğe alır; yalnız olmayanları ya da hepsini
async function statikAl(hepsi) {
  const c = await caches.open(APP_CACHE),
    olan = new Set(hepsi ? [] : (await c.keys()).map(k => k.url));
  await Promise.all(
    STATIK.filter(x => !olan.has(KAPSAM + x)).map(x =>
      fetch(KAPSAM + x, { cache: 'no-cache' })
        .then(r => {
          if (r.ok) return c.put(KAPSAM + x, r);
        })
        .catch(() => {})
    )
  );
}
// Yayındaki sürüm önbellektekinden yeni mi. Telefondaki sürüm önbellekten okunur: sayfaya verilmiş yanıtın gövdesi bir daha okunamaz
async function yeniVar() {
  const r = await fetch(KAPSAM + 'version.json?t=' + Date.now(), { cache: 'no-store' }),
    y = r.ok ? +(await r.json()).v || 0 : 0;
  return y > 0 && y > (await sayfaSurumu(await (await caches.open(APP_CACHE)).match(ANAH)));
}

/* v251: çalışan bir işçi varken (güncelleme) kurulum ve etkinleşme hiçbir şeyi beklemez: önbellekte geçerli sayfa ve dosyalar zaten
   vardır, yenileri arkada alınır. Tarayıcı, süren kurulum ya da etkinleşme bitmeden sayfayı açmayabiliyor; önbelleği saniyelerce yanıt
   vermeyen iPhone'da ve zayıf hatta açılış bunu bekliyordu */
self.addEventListener('install', e => {
  self.skipWaiting();
  if (self.registration.active) {
    bekle(8000) // açık sayfa da yeni sürümü indiriyordur (730 sayfaIndir)
      .then(async () => {
        if (await yeniVar()) await sayfaYenile();
        await statikAl(true);
      })
      .catch(() => {});
    return;
  }
  e.waitUntil(
    (async () => {
      const c = await caches.open(APP_CACHE);
      try {
        await sayfaYenile();
      } catch (_) {}
      // uygulama ve açılış görselleri kurulurken önbelleğe alınır: açılış ağı beklemez.
      // Önbellekte geçerli sayfa yoksa kurulum BAŞARISIZ sayılır ("SW var ama çevrimdışı açılmıyor" durumu oluşmaz; tarayıcı sonraki açılışta yeniden dener)
      if (!(await sayfaSurumu(await c.match(ANAH)))) throw new Error('uygulama sayfası önbelleğe alınamadı');
      await statikAl(true);
    })()
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim());
  bekle(4000).then(temizle);
});

// Dokununca açılacak ekran: sunucu yalnız başlıkla metni iletir, konu onlardan anlaşılır ('' : yalnız uygulama öne gelir)
const bildirimKonu = (baslik, metin) =>
  /^(Yeni (sesli )?(mesaj|fotoğraf)|Size özel )|konumunu gönderdi$/.test(metin)
    ? 'mesaj'
    : /hesap başvurusu/i.test(baslik + ' ' + metin)
      ? 'hesap'
      : /Hareket izni|Kontrol formu/.test(baslik)
        ? 'form'
        : '';
/* Bildirimin metni şifrelidir (015 snBildSifrele, "§1:"): sunucu ve bildirimi taşıyan aracı okuyamaz. Anahtarı uygulama bu telefonun deposuna
   koyar (hisar-bildirim); yoksa ya da açılamazsa yalnız "yeni bildirim" yazar */
async function bildirimCoz(d) {
  if (typeof d.metin !== 'string' || !d.metin.startsWith('§1:')) return d;
  try {
    const b = Uint8Array.from(atob(d.metin.slice(3)), x => x.charCodeAt(0)),
      a = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await isciKaydi('k'), b.slice(12)),
      [baslik, metin] = JSON.parse(new TextDecoder().decode(a));
    return Object.assign({}, d, { baslik: String(baslik || ''), metin: String(metin || '') });
  } catch (_) {
    return Object.assign({}, d, { metin: 'Yeni bildirim. Görmek için dokunun.' });
  }
}
// Bildirim (R4-11): yükte etiket varsa aynı konudaki bildirim öncekinin yerine geçer (ses/titreşim korunur), yoksa her bildirim
// ayrı kalır (v220 gibi); yükte kapsam içi adres varsa tıklayınca o ekran açılır
self.addEventListener('push', e => e.waitUntil(bildirimGoster(e.data)));
async function bildirimGoster(veri) {
  let d = {};
  try {
    d = (veri && veri.json()) || {};
  } catch (_) {
    d = { metin: veri ? veri.text() : '' };
  }
  d = await bildirimCoz(d);
  let url = KAPSAM;
  try {
    if (typeof d.url === 'string' && d.url) {
      const u = new URL(d.url, KAPSAM).href;
      if (u.startsWith(KAPSAM)) url = u;
    }
  } catch (_) {}
  const etiket = typeof d.etiket === 'string' && d.etiket ? 'hisar-' + d.etiket.slice(0, 60) : '',
    konu = bildirimKonu(String(d.baslik || ''), String(d.metin || ''));
  return self.registration.showNotification(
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
  );
}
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
async function sayfaGetir(e, u) {
  // Açılış hiçbir zaman tek bir yavaş kaynağa bağlı kalmaz (v227): önbellek 400 ms'de yanıt vermezse ağ da yarışa girer, hangisi önce
  // geçerli sayfayı verirse o açılır. Önbellek geç de olsa yanıt verirse ağ beklenmez.
  let uyandi = false;
  const onb = caches
    .open(APP_CACHE)
    .then(c => c.match(ANAH))
    .catch(() => null)
    .then(h => ((uyandi = true), onbUyandi(h)));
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
      if (h && (await sayfaSurumu(h)) >= istenen) return h;
    } catch (_) {}
  }
  if (guncelle) {
    // "Güncelle": yeni sürüm en çok 3 sn beklenir, gelmezse önbellekteki açılır (yenisi arkada iner)
    agBaslat().catch(() => {});
    try {
      const x = await Promise.race([ag, bekle(3000).then(() => Promise.reject(0))]);
      if (x) return x;
    } catch (_) {}
  }
  const ilk = await Promise.race([onb, bekle(400).then(() => 'gec')]);
  if (ilk && ilk !== 'gec') {
    /* v241: arka planda yalnız küçük sürüm dosyasına bakılır; sayfa (≈480 KB) ancak yeni sürüm varsa iner – açılışta yavaş hatta
       harita parçalarıyla yarışmasın (yeniVar) */
    if (!guncelle)
      e.waitUntil(
        bekle(3500)
          .then(yeniVar)
          .then(v => {
            if (!v) return statikAl(); // kurulumda inemeyen dosya kalmasın
            /* açık sayfa da yeni sürümü indiriyordur (730 sayfaIndir): aynı sayfa iki kez inmesin diye 8 sn sonra yeniden bakılır. Olay o
               süre açık tutulmaz: süren olayı olan işçi yerini yenisine bırakamıyor */
            bekle(8000)
              .then(yeniVar)
              .then(v => v && sayfaYenile())
              .catch(() => {});
          })
          .catch(() => {})
      );
    return ilk;
  }
  if (ilk === 'gec') onbUykuda = !uyandi;
  agBaslat().catch(() => {});
  try {
    const kazanan = await Promise.race([
      ilkBasarili([onb.then(h => (h ? h : Promise.reject(0))), ag.then(r => r)]),
      bekle(15000).then(() => Promise.reject(0))
    ]);
    if (kazanan) return kazanan;
  } catch (_) {}
  try {
    const son = await onb;
    if (son) return son;
  } catch (__) {}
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
// ---- Harita parçalarının deposu: IndexedDB 'hisar-harita' → 'karo', değer ham bayt (sayfayla ortak: 460) ----
/* Anahtar: kendi haritamız 'z/x/y', yükselti 'dem/z/x/y' (v248); yabancı parça (uydu, sokak, vektör; v250) '<bölge>|<parça>', ör.
   'hisar-k2-14-612-388|World_Imagery/14/3106/4901'. Bölgenin adı, eski düzendeki önbelleğin adıdır: kullanım günü ve budama bölge
   bölgedir. '_goc' 2: eski önbelleklerin hepsi depoya taşındı (460 haritaGoc); o zamana dek yedek olarak okunurlar. '_kul': bölgelerin son
   kullanım günü.
   Önceden her bölge ayrı önbellekti ve telefon gezdikçe çoğalıyordu; iPhone önbelleklerin hepsini okumadan hiçbirine yanıt vermiyor:
   49 önbellekle 4 ms olan ilk yanıt 280 önbellekle 7-9 sn oldu (sahada ölçüldü). Yeni önbellek adı üretilmez. */
const SON = '\uffff';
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
      t.oncomplete = () => coz(r && r.result);
      t.onabort = () => red(t.error);
      t.onerror = e => red(e.target.error); /* iPhone yer kalmadığını istekte bildirir; işlemin kendi hatası o an daha boştur */
    });
  } catch (e) {
    if (yeniden || (e && e.name === 'QuotaExceededError')) throw e;
    hdP = null;
    return hdIs(kip, f, true);
  }
}
// Ham bayttan yanıt; türü ilk baytlarından
const hdYanit = b => {
  const v = new Uint8Array(b, 0, Math.min(2, b.byteLength)),
    tur = { 0xffd8: 'image/jpeg', 0x8950: 'image/png', 0x5249: 'image/webp' }[(v[0] << 8) | v[1]];
  return new Response(b, { status: 200, headers: { 'Content-Type': tur || 'application/x-protobuf' } });
};
// Eski önbellekler taşındı mı (bitince yeniden sorulmaz)
let gocP = null,
  gocT = 0;
function gocBitti() {
  if (!gocP || Date.now() - gocT > 30000) {
    gocT = Date.now();
    gocP = sureli(
      hdIs('readonly', d => d.get('_goc')),
      5000
    ).then(
      x => {
        if (x >= 2) gocT = Infinity;
        return x >= 2;
      },
      () => false
    );
  }
  return gocP;
}
/* Yazmalar 300 ms toplanıp tek işlemle yapılır: her parça ayrı yazılınca, arkasından gelen okumalar sıra bekliyordu */
const YZ = new Map();
let yzP = null;
function depoYaz(anah, b) {
  YZ.set(anah, b);
  return (
    yzP ||
    (yzP = bekle(300).then(() => {
      const L = [...YZ];
      YZ.clear();
      yzP = null;
      return hdIs('readwrite', d => L.map(([a, b]) => d.put(b, a)).pop());
    }))
  );
}
/* Parçanın telefondaki kopyası: depodan; taşınma bitmediyse eski önbellekten (ad: bölgesi, eu: oradaki adresi); yoksa null. Depo 12 sn
   beklenir (açılması 4 sn'de vazgeçilip bir kez yeniden denenir): bağlantı varken ağ zaten yarıştadır, yokken başka kaynak yoktur */
async function parcaOku(anah, ad, eu) {
  try {
    const b = YZ.get(anah) || (await Promise.race([hdIs('readonly', d => d.get(anah)), bekle(12000)]));
    if (b && !gorYok(anah, b)) return hdYanit(b);
  } catch (_) {}
  if (await gocBitti()) return null;
  try {
    // olmayan önbellek boş oluşturulmaz
    return (await caches.match(eu, { cacheName: ad })) || (await caches.match(eu, { cacheName: ESKI_KARO })) || null;
  } catch (_) {
    return null;
  }
}
// Parçayı depoya yazar; depo hiç açılamıyorsa (bozuk ya da kapalı IndexedDB) eski düzendeki önbelleğe: harita çevrimdışı yine açılır
const parcaYaz = (anah, ad, eu, b) =>
  depoYaz(anah, b).catch(async h => {
    if (h && h.name === 'QuotaExceededError') throw h;
    if (!(await gocBitti())) await (await caches.open(ad)).put(eu, hdYanit(b));
  });
const hdAralik = ad => IDBKeyRange.bound(ad + '|', ad + '|' + SON);
const hdSay = a => hdIs('readonly', d => d.count(a));
// Depodaki yabancı bölgelerin adları (on: 'hisar-k2-', 'hisar-v1-'); imleç bir bölgeden sonrakine atlar
const hdBolge = on =>
  hdAc().then(
    d =>
      new Promise((coz, red) => {
        const L = [],
          r = d
            .transaction('karo')
            .objectStore('karo')
            .openKeyCursor(IDBKeyRange.bound(on, on + SON));
        r.onsuccess = () => {
          const c = r.result;
          if (!c) return coz(L);
          const ad = String(c.key).split('|')[0];
          L.push(ad);
          c.continue(ad + '|' + SON);
        };
        r.onerror = () => red(r.error);
      })
  );
// Bir bölgeyi siler; silinen parça sayısını verir
async function bolgeSil(ad) {
  const n = await hdSay(hdAralik(ad));
  await hdIs('readwrite', d => d.delete(hdAralik(ad)));
  KUL.delete(ad);
  kulKirli = true;
  return n;
}
/* Bölgelerin son kullanım günü: budama en eski kullanılandan başlar (R4-13, R4-04). Gün çözünürlüğünde tutulduğu için bölge başına günde
   en çok bir kez değişir; yazımı 3 sn toplanır. v249 ve öncesinde uygulama önbelleğindeydi (KUL_ESKI): bir kez alınır */
const KUL_ESKI = KAPSAM + 'sw-karo-kullanim.json',
  KUL = new Map(),
  gunNo = () => Math.floor(Date.now() / 864e5);
let kulHazir = null,
  kulKirli = false,
  kulBekliyor = false;
function kulOku() {
  return (
    kulHazir ||
    (kulHazir = (async () => {
      let j = await hdIs('readonly', d => d.get('_kul'));
      if (!j) {
        const c = await caches.open(APP_CACHE),
          r = await c.match(KUL_ESKI);
        j = r ? await r.json().catch(() => ({})) : {};
        await hdIs('readwrite', d => d.put(j, '_kul'));
        await c.delete(KUL_ESKI);
      }
      for (const a in j) if (!(KUL.get(a) >= j[a])) KUL.set(a, j[a]);
    })().catch(h => {
      kulHazir = null; // sonraki çağrıda yeniden denenir; okunmadan yazılmaz ve budanmaz (eski günlerin üstüne geçerdi)
      throw h;
    }))
  );
}
// bölge kullanıldı (depodan verildi ya da içine parça yazılıyor)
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
    await hdIs('readwrite', d => d.put(Object.fromEntries(KUL), '_kul'));
  } catch (_) {
    kulKirli = true;
  }
}
// bölgeleri en eski kullanılan başta olacak biçimde sıralar (kaydı olmayan en eski sayılır); depoda olmayanların kaydı düşer
async function eskidenYeniye(on) {
  const adlar = await hdBolge(on),
    var_ = new Set(adlar);
  await kulOku();
  for (const a of KUL.keys()) if (a.startsWith(on) && !var_.has(a) && (await gocBitti())) KUL.delete(a);
  return adlar.sort((a, b) => (KUL.get(a) || 0) - (KUL.get(b) || 0));
}

// ---- Yabancı karolar (uydu, sokak): bölge = yakınlık ve 8×8 karo bloğu ----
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
// Yabancı karonun depodaki anahtarı (sayfada 460 hdAnah aynısını üretir)
function karoAnah(ad, u) {
  const m = /\/services\/(.+?)\/MapServer\/tile\/(\d+\/\d+\/\d+)/.exec(u) || /\/\/(tile\.openstreetmap\.org)\/(\d+\/\d+\/\d+)/.exec(u);
  return ad + '|' + (m ? m[1] + '/' + m[2] : u);
}
self.addEventListener('message', e => {
  // kapalı intikal açıldı ya da kapandı (js/016 kapaliIsci)
  if (e.data && e.data.tur === 'kapali') {
    KAPALI = !!e.data.v;
    return;
  }
  // beklemede kalan yeni işçi: sayfa "geç" der (js/730 isciGec)
  if (e.data && e.data.tur === 'gec') {
    self.skipWaiting();
    return;
  }
  // sayfa, eski harita önbelleklerini depoya taşımadan önce sorar (460 haritaGoc): bu işçi depoyu okur (1: yalnız kendi haritamızı, v248;
  // 2: yabancı parçaları da)
  if (e.data && e.data.tur === 'depoSor' && e.ports && e.ports[0]) {
    try {
      e.ports[0].postMessage(2);
    } catch (_) {}
    return;
  }
});
/* Budama (R4-04): yabancı karo KARO_UST parçayı (≈600 MB; kotası küçük telefonda kotanın %40'ını) aşınca z≥11 bölgeleri en eski
   kullanılandan başlayarak, beşte dördüne inene dek silinir; Türkiye geneli (z≤10) ve bugün kullanılan bölgeler kalır. Elle indirilen en
   büyük harita (430 "Tüm Türkiye: detaylı", çizemeyen telefonda bütün türler: ≈34 bin parça) budandıktan sonra da sığmalı; güvenli modda elle
   indirme yoktur, 12 bin parça (≈200 MB) yeter. Sayıya bakılır:
   depodan silinen yer tarayıcının "kullanılan alan" ölçüsüne hemen yansımıyor. Yazım yer yüzünden yapılamadıysa hemen (en eski onda bir;
   silinecek bulunamadıysa 30 sn içinde yeniden bakılmaz), yoksa en çok 10 dk'da bir bakılır. Aynı anda gelen çağrılar tek budamayı
   bekler. Bir şey silindiyse true döner. */
let KARO_UST = 45000;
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
    const st = self.navigator && self.navigator.storage,
      kota = (st && st.estimate && (await st.estimate()).quota) || Infinity,
      ust = Math.min(KARO_UST, (kota * 0.4) / 18e3),
      n0 = await hdSay(IDBKeyRange.bound(K2, K2 + SON));
    if (!zorla && n0 <= ust) return false;
    const hedef = zorla ? n0 * 0.9 : ust * 0.8,
      bugun = gunNo();
    let n = n0;
    for (const a of await eskidenYeniye(K2)) {
      if (n <= hedef) break;
      if (+(/^hisar-k2-(\d+)-/.exec(a) || [])[1] >= 11 && KUL.get(a) !== bugun) n -= await bolgeSil(a);
    }
    await kulYaz();
    return n < n0;
  } catch (_) {
    return false;
  }
}
// Karo yazımı olay ömrüne bağlıdır: yer kalmadıysa önce eski bölgeler budanır ve karo bir kez daha yazılır (yazılamadığını sayfadaki indirici
// kendi denetimiyle görür: 460 otoYazildi)
async function karoYaz(e, ad, anah, eu, b) {
  kullanildi(e, ad); // yazılan bölge bugün kullanılmış sayılır: yer açmak için yapılan budama onu silmez
  try {
    await parcaYaz(anah, ad, eu, b);
    await kBuda(false);
  } catch (_) {
    if (await kBuda(true)) await parcaYaz(anah, ad, eu, b);
  }
}
// bu sunucuda CORS isteği en az bir kez başarılı oldu mu (olduysa hata ağ hatasıdır; ikinci istek yapılmaz)
const korsTamam = new Set();
/* Yakın görüntüsü olmayan yer için firma, üstünde "Map data not yet available" yazan gri bir parça veriyor (2,5 KB; gerçek görüntü 5-25 KB).
   O parça hiç saklanmaz, 404 sayılır: harita orada bir üst kademenin görüntüsünü gösterir (v256). Olmadığı bilinen parça, işçi açık kaldıkça
   yeniden istenmez */
const GOR_YOK = new Set(),
  gorYok = (anah, b) => b.byteLength < 3000 && /\|World_Imagery\/(1[5-9]|2\d)\//.test(anah);
/* Güvenli modun uydu görüntüsü (kendi sunucumuz) telefonda aynı görüntünün öbür moddaki adıyla saklanır: internetsiz de görünür, sunucudan bir
   kez iner (v256) */
function uyduAdres(u) {
  const s = new URL(u).searchParams;
  return s.get('k') === 'i'
    ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' +
        s.get('z') +
        '/' +
        s.get('y') +
        '/' +
        s.get('x')
    : '';
}
// eu: parçanın telefondaki adresi (saklama anahtarı ondan türer)
/* Uydu parçasını kendi sunucumuz getirir (js/015): paylaşımlı sunucunun aynı anda yürüttüğü iş sayılıdır. Bir telefon en çok 6 parçayı birden
   ister; harita, bilgi notunun görseli ve çevrimdışı indirme hep buradan geçtiği için gerisi sırada bekler */
const UYDU_SIRA = { n: 0, L: [] };
async function uyduSirada(is) {
  if (UYDU_SIRA.n >= 6) await new Promise(r => UYDU_SIRA.L.push(r));
  else UYDU_SIRA.n++;
  try {
    return await is();
  } finally {
    const r = UYDU_SIRA.L.shift();
    if (r) r();
    else UYDU_SIRA.n--;
  }
}
async function karoGetir(e, u, eu) {
  eu = eu || u.split('?')[0];
  const ad = parca(eu),
    anah = karoAnah(ad, eu),
    sunucu = new URL(u).host;
  if (GOR_YOK.has(anah)) return new Response('', { status: 404 });
  let ham = null; // sunucudan gelen olumsuz yanıt (404/5xx) saklanır
  try {
    return await yaris(
      parcaOku(anah, ad, eu).then(h => (h && kullanildi(e, ad), h)),
      () => {
        // çekim çok zayıfsa istek dakikalarca asılı kalmasın: 20 sn'de gelmezse hata dönülür (harita sonra yeniden ister, 030); indirme yine
        // sürer ve geç gelen parça depoya yazılır
        const iste = async () => {
          const res = await fetch(new Request(u, { mode: 'cors', credentials: 'omit' }));
          korsTamam.add(sunucu);
          if (!res.ok) {
            ham = res;
            if (res.status === 404) GOR_YOK.add(anah);
            throw 0;
          }
          const b = await res.arrayBuffer();
          if (gorYok(anah, b)) {
            GOR_YOK.add(anah);
            ham = new Response('', { status: 404 });
            throw 0;
          }
          e.waitUntil(karoYaz(e, ad, anah, eu, b).catch(() => {}));
          return hdYanit(b);
        };
        const ag = /\/intikal\/api\/uydu\?/.test(u) ? uyduSirada(iste) : iste();
        e.waitUntil(ag.catch(() => {}));
        return sureli(ag, 20000);
      },
      400
    );
  } catch (_) {
    // başarısız karo ikinci kez istenmez (R4-13): sunucu yanıt verdiyse o yanıt (404/5xx), vermediyse 504. İki karo sunucusu da CORS
    // yanıtı verir (sayfanın indiricisi de buna dayanır); ağ hatası, CORS'suz ikinci bir istekle düzelmez; tek ayrık durum aşağıda
    if (ham) return ham;
    // CORS bu sunucuda hiç çalışmadıysa (sunucu izin başlığı göndermiyor olabilir) sayfanın kendi isteği bir kez denenir:
    // görüntü gösterilir ama depoya yazılmaz
    if (!korsTamam.has(sunucu))
      try {
        return await fetch(e.request);
      } catch (__) {}
    return new Response('', { status: 504 });
  }
}

// ---- Dış vektör harita (OpenFreeMap; v256'dan beri yalnız normal modda yurt dışına bakılırken, 030 vkDisBak): karolar depoda, yazı tipleri
// ve simgeler önbellekte ----
// Karo adresinde haftalık veri sürümü bulunur; depodaki anahtar sürümden bağımsızdır (z/x/y), böylece depo sürüm değişince boşa gitmez.
const OFM = 'https://tiles.openfreemap.org/',
  V1 = 'hisar-v1-',
  V1S = V1 + 'sabit';
let vBudamaT = 0;
function vParca(u) {
  const m = /\/planet\/[^/]+\/(\d+)\/(\d+)\/(\d+)\.pbf/.exec(u);
  if (!m) return null;
  const z = +m[1],
    x = +m[2],
    y = +m[3],
    k = z + '/' + x + '/' + y,
    ad = z <= 8 ? V1 + z : V1 + z + '-' + (x >> 4) + '-' + (y >> 4);
  return { ad, anah: ad + '|' + k, eu: OFM + 'k/' + k };
}
// en çok 300 bölge tutulur; fazlası en eski kullanılandan başlayarak silinir (bugün kullanılanlar kalır; R4-13)
async function vBuda() {
  if (Date.now() - vBudamaT < 10 * 60000) return;
  vBudamaT = Date.now();
  const adlar = await eskidenYeniye(V1);
  let fazla = adlar.length - 300;
  for (const a of adlar) {
    if (fazla <= 0) break;
    if (KUL.get(a) === gunNo()) continue;
    await bolgeSil(a);
    fazla--;
  }
  await kulYaz();
}
async function vYaz(e, p, res) {
  await parcaYaz(p.anah, p.ad, p.eu, await res.arrayBuffer());
  kullanildi(e, p.ad);
  await vBuda();
}
async function vkGetir(e, u) {
  const p = vParca(u);
  let ham = null;
  if (p)
    try {
      return await yaris(
        parcaOku(p.anah, p.ad, p.eu).then(h => (h && kullanildi(e, p.ad), h)),
        () => {
          // çekim çok zayıfsa istek dakikalarca asılı kalmasın: 9 sn'de yanıt gelmezse hata dönülür (uygulama kendi haritamıza döner);
          // indirme yine sürer ve geç gelen karo depoya yazılır (harcanan veri boşa gitmez)
          const ag = fetch(e.request).then(res => {
            ham = res;
            if (!res.ok) throw 0;
            e.waitUntil(vYaz(e, p, res.clone()).catch(() => {}));
            return res;
          });
          e.waitUntil(ag.catch(() => {}));
          return sureli(ag, 9000);
        },
        400
      );
    } catch (_) {
      return ham || new Response('', { status: 504 });
    }
  if (!/\/planet\/?(\?|$)/.test(u)) return sabitGetir(e, e.request, u, V1S);
  // karo adresi (TileJSON): telefondaki 3 günden tazeyse HEMEN o verilir (harita ağı beklemeden çizilir), yenisi arka planda alınır;
  // daha eskiyse önce ağ (haftalık veri sürümü değişmiş olabilir), 2,5 sn'de gelmezse telefondaki (v223)
  const c = caches.open(V1S),
    kop = c.then(c => c.match(u)).catch(() => null),
    ag = fetch(e.request).then(res => {
      ham = res;
      if (!res.ok) throw 0;
      const k = res.clone();
      e.waitUntil(
        k
          .text()
          .then(async g =>
            (await c).put(u, new Response(g, { headers: { 'Content-Type': 'application/json', 'x-hisar-t': String(Date.now()) } }))
          )
          .catch(() => {})
      );
      return res;
    });
  e.waitUntil(ag.catch(() => {}));
  try {
    return await ilkBasarili([
      kop.then(h => (h && Date.now() - (+h.headers.get('x-hisar-t') || 0) < 3 * 864e5 ? h : Promise.reject(0))),
      ag,
      Promise.race([ag, bekle(2500)])
        .catch(() => 0)
        .then(() => kop)
        .then(h => h || Promise.reject(0))
    ]);
  } catch (_) {
    return ham || new Response('', { status: 504 });
  }
}

// ---- Türkiye haritası uygulamanın kendi sitesinde (harita-tr/; v256'dan beri iki modda da). Bir kez iner, hiç silinmez (budama yok) ----
// Yazı tipi, simge, arama dizini, yol ağı ve paket bilgisi hisar-tr-sabit önbelleğinde, parçalar depoda durur
const TR = 'hisar-tr-',
  TRS = TR + 'sabit';
/* Site açık mı (v263; sayfadaki eşi js/001 siteAcik). Site kapanınca (depo gizlenirse) GitHub bütün adreslere 404 verir: o zaman parçaya "yok"
   denmez, hata dönülür: harita üst kademeyi gösterir, parçayı sonra yeniden ister. Yarım dakikada en çok bir kez bakılır */
const SITE = { t: 0, acik: null };
function siteAcik() {
  if (!SITE.acik || Date.now() - SITE.t > 30000) {
    SITE.t = Date.now();
    SITE.acik = fetch(KAPSAM + 'version.json?t=' + SITE.t, { cache: 'no-store' }).then(
      r => r.ok,
      () => false
    );
  }
  return SITE.acik;
}
async function trGetir(e, u) {
  const yol = u.slice((KAPSAM + 'harita-tr/').length).split('?')[0],
    eu = KAPSAM + 'harita-tr/' + yol;
  if (yol === 'ozet.json' || yol === 'liste.txt') {
    // paket bilgisi: önce ağ (yeni paket olabilir), yoksa önbellek
    const c = caches.open(TRS);
    c.catch(() => {});
    try {
      const res = await sureli(fetch(e.request), 6000);
      if (res.ok) {
        const k = res.clone();
        e.waitUntil(c.then(c => c.put(eu, k)).catch(() => {}));
      }
      return res;
    } catch (_) {
      return (await c.then(c => c.match(eu)).catch(() => null)) || new Response('', { status: 504 });
    }
  }
  const m = /^(dem\/)?(\d+)\/(\d+)\/(\d+)\.(?:pbf|webp)$/.exec(yol);
  /* büyük dosya (yol ağı 13 MB, arama dizini 3 MB): telefondaki kopya yavaş diye ağdan yeniden inmesin, uzun beklenir */
  if (!m) return sabitGetir(e, new Request(eu, { credentials: 'same-origin' }), eu, TRS, /\.gz$/.test(yol) ? 12000 : 0);
  const anah = yol.replace(/\.\w+$/, ''),
    ad = TR + (m[1] ? 'dem-' : '') + (+m[2] <= 8 ? m[2] : m[2] + '-' + (+m[3] >> 4) + '-' + (+m[4] >> 4));
  let ham = null;
  try {
    return await yaris(
      parcaOku(anah, ad, eu),
      () => {
        // 15 sn'de gelmeyen parça için hata dönülür (harita sonra yeniden ister, 030); indirme sürer, geç gelen parça depoya yazılır (v256)
        const ag = fetch(eu, { credentials: 'same-origin' }).then(async res => {
          if (res.status === 404) {
            if (!(await siteAcik())) throw 0;
            // denizde, sınır dışında parça yok: boş parça (saklanmaz)
            return new Response(new Uint8Array(0), { status: 200, headers: { 'Content-Type': 'application/x-protobuf' } });
          }
          ham = res;
          if (!res.ok) throw 0;
          const k = res.clone();
          e.waitUntil(
            k
              .arrayBuffer()
              .then(b => parcaYaz(anah, ad, eu, b))
              .catch(() => {})
          );
          return res;
        });
        e.waitUntil(ag.catch(() => {}));
        return sureli(ag, 15000);
      },
      400
    );
  } catch (_) {
    return ham || new Response('', { status: 504 });
  }
}

// Uygulamanın isteğini karşılar. true dönmezse istek tarayıcıya kalır
function karsila(e) {
  const r = e.request;
  if (r.method !== 'GET') return false;
  const u = r.url;
  if (karoMu(u)) {
    KARO_UST = 45000;
    e.respondWith(karoGetir(e, u));
    return true;
  }
  if (/\/(functions\/v1|intikal\/api)\/uydu\?/.test(u)) {
    const eu = uyduAdres(u);
    KARO_UST = 12000;
    if (eu) e.respondWith(karoGetir(e, u, eu));
    return !!eu;
  }
  if (u.startsWith(OFM)) {
    if (u.includes('yokla=')) return false; // bağlantı yoklaması önbelleğe girmez
    e.respondWith(vkGetir(e, u));
    return true;
  }
  if (r.mode === 'navigate' && sayfaMi(u)) {
    e.respondWith(sayfaGetir(e, u));
    return true;
  }
  // yer verisi (harita-tr/yer-…): sayfa kendi okur, depoya kendi yazar (js/516 yvOku)
  if (u.startsWith(KAPSAM + 'harita-tr/yer-')) return false;
  if (u.startsWith(KAPSAM + 'harita-tr/')) {
    e.respondWith(trGetir(e, u));
    return true;
  }
  if (u.startsWith(KAPSAM) && statikMi(u)) {
    e.respondWith(sabitGetir(e, r, u, APP_CACHE));
    return true;
  }
  return false;
}
self.addEventListener('fetch', e => {
  // kapalı intikalde (ya da açık olup olmadığı daha okunmadıysa) karşılanmayan istek tarayıcıya bırakılmaz: yukarıdaki fetch'ten geçer
  if (!karsila(e) && KAPALI !== false) e.respondWith(self.fetch(e.request).catch(() => Response.error()));
});
// sürüm: 275
