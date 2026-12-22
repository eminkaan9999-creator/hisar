#!/usr/bin/env node
// "harita deposu" alanı (v250): bütün harita parçaları tek IndexedDB deposunda (hisar-harita → karo) durur; telefon önbelleği geç yanıt
// verse de bağlantı varken harita onu beklemez. Hepsi normal modda ve hizmet işçisi açıkken (güvenli mod: guvenli.mjs 8 ve 10).
//   · tasima   eski sürümlerin bölge önbellekleri (uydu, sokak, vektör, kendi haritamız) kendiliğinden depoya taşınır, silinir; bağlantı
//              yokken aynı baytlar hizmet işçisinden gelir; sayfa ile işçinin anahtarları birebir aynıdır
//   · yeni     haritaya bakılırken inen parça depoya yazılır (yeni önbellek adı doğmaz); vektör sürümü değişse de çevrimdışı açılır
//   · uykuda   önbellek sayfa açıldıktan sonra 7 sn yanıt vermezse (çok önbellekli iPhone'un hâli) harita ağdan hemen gelir; bağlantı da
//              yoksa önbellek uyanınca telefondaki kopyadan çizilir
//   · budama   depo dolunca en eski kullanılan bölgeler gider; Türkiye geneli (z≤10) ve bugün kullanılanlar kalır; yer yoksa yer açılıp yazılır
//   · bozuk    IndexedDB hiç açılamıyorsa parçalar eski düzendeki önbellekte saklanır, çevrimdışı harita yine açılır
//
//   node derle.mjs && node sinama/akis/depo.mjs [--yalniz=tasima,uykuda]   (≈1,5 dk)
// Çıkış kodu: 0 geçti · 1 en az bir denetim tutmadı ya da beklenmeyen hata.

import fs from 'node:fs';
import path from 'node:path';
import { dunyaKur, kurulumUret, kurulumTanit, tarayiciAc, telefonAc, bekle, uygulamaKoku, ORNEK_NOKTALAR } from '../dunya.mjs';

const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.split('=').slice(1).join('=') : null;
};
const YALNIZ = (arg('yalniz') || '').split(',').filter(Boolean);
const CIKTI = path.join(path.dirname(new URL(import.meta.url).pathname), 'cikti', 'depo');
fs.mkdirSync(CIKTI, { recursive: true });
const bas = Date.now();
let gecen = 0,
  kalan = 0;
const yaz = (ad, ok, ek) => {
  if (ok) gecen++;
  else kalan++;
  console.log(
    '[' + ((Date.now() - bas) / 1000).toFixed(1).padStart(5) + ' sn] ' + (ok ? 'TAMAM ' : 'HATA  ') + ad + (ok || !ek ? '' : ' → ' + ek)
  );
};
const sayfa = (T, f, a) => T.page.evaluate(f, a);
/* sayısı artmayan önbellekler: uygulama, yazı tipi ve simgeler, veri yanıtları */
const SABIT = /^hisar-(app-v1|tr-sabit|v1-sabit|veri-v1)$/;

// ─────────────────────────────────────────── dünya ───────────────────────────────────────────
const kurulum = kurulumUret({ noktalar: ORNEK_NOKTALAR, kanalli: false });
const dunya = await dunyaKur({ kurulum });
const { sunucu } = dunya;
kurulumTanit(sunucu, kurulum);
const TR = path.join(uygulamaKoku(arg('kok')), 'intikal', 'harita-tr');
/* vektör harita kaynağının sahtesi: parçalar kendi paketimizden (aynı şema), sürüm adı değiştirilebilir */
let vSurum = 'sahte-1';
const vektor = u => {
  const p = u.pathname,
    m = /^\/planet\/[^/]+\/(\d+)\/(\d+)\/(\d+)\.pbf$/.exec(p);
  if (m) {
    const f = path.join(TR, m[1], m[2], m[3] + '.pbf');
    return fs.existsSync(f)
      ? { durum: 200, tur: 'application/x-protobuf', govde: fs.readFileSync(f) }
      : { durum: 204, tur: 'application/x-protobuf', govde: Buffer.alloc(0) };
  }
  if (/^\/fonts\//.test(p)) {
    const f = path.join(TR, 'fonts', 'Noto Sans Regular', path.basename(p));
    return { durum: 200, tur: 'application/x-protobuf', govde: fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0) };
  }
  if (/\/sprites\//.test(p)) {
    const d = path.join(TR, 'sprite'),
      f = fs.existsSync(d) && fs.readdirSync(d).find(x => x.endsWith(/\.png$/.test(p) ? '@2x.png' : '@2x.json'));
    return { durum: 200, tur: /\.png$/.test(p) ? 'image/png' : 'application/json', govde: f ? fs.readFileSync(path.join(d, f)) : '{}' };
  }
  return {
    durum: 200,
    tur: 'application/json',
    govde: JSON.stringify({
      tilejson: '3.0.0',
      tiles: [u.origin + '/planet/' + vSurum + '/{z}/{x}/{y}.pbf'],
      minzoom: 0,
      maxzoom: 13,
      bounds: [-180, -85.05113, 180, 85.05113],
      vector_layers: []
    })
  };
};
/* ağa çıkan karo istekleri (hizmet işçisinin telefondan verdikleri buraya düşmez) */
let ag = [];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const karoVer = u => {
  ag.push(u.href);
  return { durum: 200, tur: 'image/png', govde: PNG };
};
const tarayici = await tarayiciAc();

// ─────────────────────────────────────────── yardımcılar ───────────────────────────────────────────
const karo = (z, [la, lo]) => {
  const r = (la * Math.PI) / 180;
  return [Math.floor(((lo + 180) / 360) * 2 ** z), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z)];
};
const NOKTA = ORNEK_NOKTALAR[0].slice(4, 6),
  [x10, y10] = karo(10, NOKTA),
  [x11, y11] = karo(11, NOKTA),
  [x12, y12] = karo(12, NOKTA),
  [x14, y14] = karo(14, NOKTA),
  ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
/* eski düzenin önbellekleri: önbellek adı, oradaki adres, depoda beklenen anahtar ('^' kapsamın adresi) */
const TOHUM = [
  [
    'hisar-k2-14-' + (x14 >> 3) + '-' + (y14 >> 3),
    ESRI + `World_Imagery/MapServer/tile/14/${y14}/${x14}`,
    `|World_Imagery/14/${y14}/${x14}`
  ],
  [
    'hisar-k2-14-' + (x14 >> 3) + '-' + (y14 >> 3),
    ESRI + `Reference/World_Transportation/MapServer/tile/14/${y14}/${x14}`,
    `|Reference/World_Transportation/14/${y14}/${x14}`
  ],
  [
    'hisar-k2-10-' + (x10 >> 3) + '-' + (y10 >> 3),
    ESRI + `World_Imagery/MapServer/tile/10/${y10}/${x10}`,
    `|World_Imagery/10/${y10}/${x10}`
  ],
  ['hisar-k2-7', 'https://tile.openstreetmap.org/7/76/48.png', '|tile.openstreetmap.org/7/76/48'],
  ['hisar-v1-5', 'https://tiles.openfreemap.org/k/5/19/12', '|5/19/12'],
  ['hisar-v1-12-' + (x12 >> 4) + '-' + (y12 >> 4), `https://tiles.openfreemap.org/k/12/${x12}/${y12}`, `|12/${x12}/${y12}`],
  ['hisar-karo-v1', ESRI + 'World_Street_Map/MapServer/tile/9/193/304', 'hisar-k2-9-38-24|World_Street_Map/9/193/304'],
  ['hisar-tr-12-' + (x12 >> 4) + '-' + (y12 >> 4), `^harita-tr/12/${x12}/${y12}.pbf`, `=12/${x12}/${y12}`],
  ['hisar-tr-dem-8', '^harita-tr/dem/8/152/97.webp', '=dem/8/152/97']
].map(([ad, u, a]) => ({ ad, u, anah: a[0] === '|' ? ad + a : a[0] === '=' ? a.slice(1) : a, ic: 'eski ' + ad + ' ' + u }));
/** Telefon açar (normal mod, vektör harita, hizmet işçisi denetiminde); tohum: eski sürümün önbellekleri uygulamadan önce konur. */
async function ac({ tohum = [], depo = {} } = {}) {
  const T = await telefonAc(tarayici, sunucu, {
    url: dunya.url,
    kurulum,
    kurulumYolu: 'yerel',
    vektorHarita: true,
    serviceWorkers: 'allow',
    dis: { vektor, karo: karoVer },
    depo: { it_eskiSil224: null, ...depo },
    ac: false
  });
  if (tohum.length)
    await T.context.addInitScript(L => {
      if (localStorage.getItem('__tohumlandi') || !window.caches) return;
      localStorage.setItem('__tohumlandi', '1');
      window.__tohum = Promise.all(
        L.map(async t => {
          const u = t.u[0] === '^' ? new URL(t.u.slice(1), new URL('./', location.href)).href : t.u;
          await (await caches.open(t.ad)).put(u, new Response(t.ic));
        })
      );
    }, tohum);
  await T.git('');
  await T.page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 });
  T.isci = T.context.serviceWorkers()[0] || (await T.context.waitForEvent('serviceworker'));
  return T;
}
const onbellekler = T => sayfa(T, async () => (await caches.keys()).sort());
/** Depo: anahtarlar (içerik istenirse o anahtarın yazısı) */
const depoOku = (T, anah) =>
  sayfa(
    T,
    anah =>
      new Promise((coz, red) => {
        const r = indexedDB.open('hisar-harita', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('karo');
        r.onerror = () => red(r.error);
        r.onsuccess = () => {
          const d = r.result,
            s = d.transaction('karo').objectStore('karo'),
            q = anah == null ? s.getAllKeys() : s.get(anah);
          q.onerror = () => red(q.error);
          q.onsuccess = () => {
            d.close();
            const v = q.result;
            coz(anah == null ? v.map(String) : v instanceof ArrayBuffer ? new TextDecoder().decode(v) : v == null ? null : v);
          };
        };
      }),
    anah
  );
/** Sayfadan bir parça ister (hizmet işçisi yanıtlar) */
const iste = (T, u) =>
  sayfa(
    T,
    async u => {
      try {
        const r = await fetch(u, { mode: 'cors' });
        return { d: r.status, y: r.ok ? await r.text() : '', tur: r.headers.get('content-type') };
      } catch (e) {
        return { d: 0, y: String(e) };
      }
    },
    u.replace(/^\^/, dunya.url)
  );
/** İşçide önbelleği uyutur: her sayfa açılışından sonra ms boyunca hiçbir önbellek çağrısı yanıt vermez */
const uyut = (T, ms) =>
  T.isci.evaluate(ms => {
    const B = (self.__uyku = self.__uyku || { t: 0, ms, sayi: 0 });
    B.ms = ms;
    if (B.kurulu) return;
    B.kurulu = 1;
    const asil = sayfaGetir;
    self.sayfaGetir = function (e, u) {
      B.t = Date.now() + B.ms;
      return asil(e, u);
    };
    for (const ad of ['open', 'match', 'keys', 'has', 'delete']) {
      const f = caches[ad].bind(caches);
      caches[ad] = async (...x) => {
        const k = B.t - Date.now();
        if (k > 0) {
          B.sayi++;
          await new Promise(z => setTimeout(z, k));
        }
        return f(...x);
      };
    }
  }, ms);
const haritaSuresi = async (T, enCok) =>
  T.page
    .waitForFunction(() => window.__haritaT && Math.round(window.__haritaT - performance.timeOrigin), null, { timeout: enCok, polling: 50 })
    .then(h => h.jsonValue())
    .catch(() => -1);
const hatasiz = (T, ad) => {
  const h = T.hatalar().filter(x => !/504|ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(x));
  yaz(ad + ': sayfa hatası yok', !h.length, h.slice(0, 4).join(' | '));
};

// ─────────────────────────────────────────── bölümler ───────────────────────────────────────────
const BOLUM = {
  async tasima() {
    const T = await ac({ tohum: TOHUM });
    const bitti = await bekle(async () => +(await T.depoOku('it_depoTam')) > 0, { zamanAsimi: 60000, aralik: 500 }).catch(() => false);
    const ob = await onbellekler(T),
      hd = await depoOku(T),
      eksik = [];
    for (const t of TOHUM) if ((await depoOku(T, t.anah)) !== t.ic) eksik.push(t.anah);
    yaz(
      'taşıma: eski önbellekler kendiliğinden depoya taşındı, baytları aynı',
      bitti && !eksik.length,
      JSON.stringify({ bitti, eksik, hd: hd.slice(0, 20) })
    );
    yaz(
      'taşıma: bölge önbelleği kalmadı (yalnız uygulama ve sabit dosyalar)',
      ob.every(a => SABIT.test(a)),
      ob.join(', ')
    );
    yaz('taşıma: depoya "bitti" işareti yazıldı', (await depoOku(T, '_goc')) === 2);
    const adr = TOHUM.map(t => t.u.replace(/^\^/, dunya.url)).filter(u => !/openfreemap/.test(u)),
      A = await sayfa(T, L => L.map(u => hdAnah(u)), adr),
      B = await T.isci.evaluate(
        L => L.map(u => (u.startsWith(KAPSAM) ? u.slice((KAPSAM + 'harita-tr/').length).replace(/\.\w+$/, '') : karoAnah(parca(u), u))),
        adr
      ),
      C = await T.isci.evaluate(u => vParca(u).anah, `https://tiles.openfreemap.org/planet/2026/12/${x12}/${y12}.pbf`),
      D = await sayfa(T, u => hdAnah(u), `https://tiles.openfreemap.org/k/12/${x12}/${y12}`);
    yaz(
      'anahtar: sayfa ve hizmet işçisi aynı anahtarı üretir',
      JSON.stringify(A) === JSON.stringify(B) && C === D,
      JSON.stringify({ A, B, C, D })
    );
    /* otomatik indirme güzergâhı kademe kademe indirir (8–13): telefonda olan parça ağdan istenmez, güzergâhtaki komşusu istenir */
    const goruntu = (z, y, x) => ag.some(u => u.includes(`/World_Imagery/MapServer/tile/${z}/${y}/${x}`)),
      sira = await bekle(() => goruntu(11, y11, x11), { zamanAsimi: 40000, aralik: 200 }).catch(() => false);
    yaz(
      'taşıma: otomatik indirme telefonda olan parçayı yeniden istemez, eksik komşusunu indirir',
      sira && !goruntu(10, y10, x10) && goruntu(10, y10, x10 - 1),
      JSON.stringify({ sira, kendisi: goruntu(10, y10, x10), komsu: goruntu(10, y10, x10 - 1), n: ag.length })
    );
    await T.context.setOffline(true);
    const kotu = [];
    for (const t of TOHUM) {
      const u =
          t.u.replace('https://tiles.openfreemap.org/k/', 'https://tiles.openfreemap.org/planet/baska-surum/') +
          (/openfreemap/.test(t.u) ? '.pbf' : ''),
        r = await iste(T, u);
      if (r.y !== t.ic) kotu.push(u + ' → ' + r.d + ' ' + r.y.slice(0, 60));
    }
    yaz('taşıma: bağlantı yokken parçalar depodan gelir', !kotu.length, kotu.join(' | '));
    await T.context.setOffline(false);
    hatasiz(T, 'taşıma');
    await T.kapat();
  },

  async yeni() {
    const T = await ac({ depo: { it_depoTam: 1 } });
    const u = ESRI + 'World_Imagery/MapServer/tile/15/12345/19500',
      a = 'hisar-k2-15-' + (19500 >> 3) + '-' + (12345 >> 3) + '|World_Imagery/15/12345/19500',
      once = (await depoOku(T)).includes(a),
      r = await iste(T, u);
    await bekle(async () => (await depoOku(T)).includes(a), { zamanAsimi: 5000 }).catch(() => {});
    yaz('yeni parça: ağdan gelir, depoya yazılır', r.d === 200 && !once && (await depoOku(T)).includes(a), JSON.stringify({ r, once }));
    const v = `https://tiles.openfreemap.org/planet/sahte-1/12/${x12}/${y12}.pbf`,
      rv = await iste(T, v);
    await bekle(async () => (await depoOku(T)).some(k => k.endsWith(`|12/${x12}/${y12}`)), { zamanAsimi: 5000 }).catch(() => {});
    yaz(
      'yeni parça: yeni önbellek adı doğmaz',
      (await onbellekler(T)).every(a => SABIT.test(a)),
      (await onbellekler(T)).join(', ')
    );
    await T.context.setOffline(true);
    const r2 = await iste(T, u),
      rv2 = await iste(T, v.replace('sahte-1', 'sahte-2'));
    yaz(
      'yeni parça: bağlantı yokken aynısı gelir (vektör sürümü değişmiş olsa da)',
      r2.d === 200 && r2.y === r.y && rv2.d === 200 && rv2.y === rv.y && rv.y.length > 50,
      JSON.stringify({ r2: r2.d, rv: [rv.d, rv.y.length], rv2: [rv2.d, rv2.y.length] })
    );
    const yok = await iste(T, ESRI + 'World_Imagery/MapServer/tile/15/1/1');
    yaz('yeni parça: telefonda olmayan parça bağlantı yokken hata verir (asılı kalmaz)', yok.d === 504, JSON.stringify(yok));
    await T.context.setOffline(false);
    // telefonda olan parça yeniden istenmez
    ag = [];
    await iste(T, u);
    await T.page.waitForTimeout(300);
    yaz('yeni parça: telefonda olan parça ağdan yeniden istenmez', !ag.some(x => /15\/12345\/19500/.test(x)));
    await T.kapat();
  },

  async uykuda() {
    const T = await ac({ depo: { it_depoTam: 1 } });
    await haritaSuresi(T, 20000);
    await T.page.waitForTimeout(2500); // kitaplık, stil ve parçalar telefona yazılsın
    const olagan = await (async () => {
      await T.yenile();
      return haritaSuresi(T, 15000);
    })();
    await uyut(T, 7000);
    await T.page.waitForTimeout(500);
    await T.yenile();
    const uykulu = await haritaSuresi(T, 15000),
      bekletilen = await T.isci.evaluate(() => self.__uyku.sayi);
    console.log('   harita ilk parça: önbellek hazırken ' + olagan + ' ms, 7 sn uykudayken ' + uykulu + ' ms');
    yaz('uykuda: önbellek gerçekten 7 sn yanıtsız bırakıldı', bekletilen > 2, 'bekletilen çağrı ' + bekletilen);
    yaz(
      'uykuda: harita önbelleği beklemez, ağdan hemen gelir',
      olagan > 0 && uykulu > 0 && uykulu < 4000,
      JSON.stringify({ olagan, uykulu })
    );
    await T.ekranGoruntusu(path.join(CIKTI, 'uykuda.png'));
    await T.page.waitForTimeout(5000);
    await T.context.setOffline(true);
    await T.page.reload({ waitUntil: 'domcontentloaded', timeout: 40000 });
    const cevrimdisi = await haritaSuresi(T, 25000);
    yaz('uykuda: bağlantı da yoksa önbellek uyanınca harita telefondaki kopyadan çizilir', cevrimdisi > 0, String(cevrimdisi));
    await T.page.waitForTimeout(1500);
    await T.ekranGoruntusu(path.join(CIKTI, 'uykuda-cevrimdisi.png'));
    await T.context.setOffline(false);
    hatasiz(T, 'uykuda');
    await T.kapat();
  },

  async budama() {
    const T = await ac({ depo: { it_depoTam: 1 } });
    const s = await T.isci.evaluate(async () => {
      const bugun = gunNo(),
        ust = Math.min(25000, ((await navigator.storage.estimate()).quota * 0.4) / 18e3),
        bolge = Math.ceil((ust * 1.1) / 64),
        b = new ArrayBuffer(8);
      await hdIs('readwrite', d => d.clear());
      KUL.clear();
      // bölge i: i gün önce kullanıldı; 0 bugün
      for (let i = 0; i < bolge; i += 40)
        await hdIs('readwrite', d => {
          let r;
          for (let j = i; j < Math.min(bolge, i + 40); j++) {
            KUL.set('hisar-k2-12-' + j + '-0', bugun - j);
            for (let k = 0; k < 64; k++) r = d.put(b, 'hisar-k2-12-' + j + '-0|World_Imagery/12/' + k + '/' + j);
          }
          return r;
        });
      // Türkiye geneli çok eski; yine de kalmalı
      await hdIs('readwrite', d => {
        let r;
        for (let k = 0; k < 64; k++) r = d.put(b, 'hisar-k2-9-38-24|World_Imagery/9/' + k + '/1');
        return r;
      });
      KUL.set('hisar-k2-9-38-24', 1);
      kulKirli = true;
      await kulYaz();
      kBudamaT = 0;
      const n0 = await hdSay(IDBKeyRange.bound('hisar-k2-', 'hisar-k2-' + SON)),
        t0 = Date.now(),
        s = await kBuda(false),
        n1 = await hdSay(IDBKeyRange.bound('hisar-k2-', 'hisar-k2-' + SON)),
        ms = Date.now() - t0,
        kalan = await hdBolge('hisar-k2-12-');
      return {
        s,
        n0,
        n1,
        ms,
        ust,
        bolge,
        genel: await hdSay(hdAralik('hisar-k2-9-38-24')),
        bugun: kalan.includes('hisar-k2-12-0-0'),
        enEski: kalan.includes('hisar-k2-12-' + (bolge - 1) + '-0'),
        enEskiKalan: Math.max(...kalan.map(a => +a.split('-')[3])),
        kalan: kalan.length,
        kayit: Object.keys(await hdIs('readonly', d => d.get('_kul'))).filter(a => a.startsWith('hisar-k2-12-')).length
      };
    });
    yaz(
      'budama: üst sınır aşılınca beşte dördüne iner, en eski kullanılanlar gider',
      s.s && s.n0 > s.ust && s.n1 <= s.ust * 0.8 && s.n1 > s.ust * 0.7 && !s.enEski && s.enEskiKalan === s.kalan - 1,
      JSON.stringify(s)
    );
    yaz(
      'budama: Türkiye geneli (z≤10) ve bugün kullanılan bölge kalır; silinenin günü de silinir',
      s.genel === 64 && s.bugun && s.kayit === s.kalan,
      JSON.stringify(s)
    );
    // telefonda yer yok: ilk yazma "yer kalmadı" der; eski bölgeler silinip parça yeniden yazılır
    const u = ESRI + 'World_Imagery/MapServer/tile/16/24000/39000';
    await T.isci.evaluate(() => {
      const p = IDBObjectStore.prototype,
        f = p.put;
      self.__kota = 1;
      p.put = function (d, a) {
        if (self.__kota > 0 && /^hisar-k2-16/.test(a)) {
          self.__kota--;
          throw new DOMException('yer yok', 'QuotaExceededError');
        }
        return f.call(this, d, a);
      };
      kBosT = 0;
    });
    const once = s.n1;
    await iste(T, u);
    const yazildi = await bekle(async () => (await depoOku(T)).some(k => k.startsWith('hisar-k2-16-')), { zamanAsimi: 8000 }).catch(
        () => false
      ),
      n2 = await T.isci.evaluate(() => hdSay(IDBKeyRange.bound('hisar-k2-', 'hisar-k2-' + SON)));
    yaz(
      'budama: yer kalmayınca en eski onda bir silinir ve parça yine yazılır',
      !!yazildi && n2 < once * 0.95 && n2 > once * 0.8,
      JSON.stringify({ yazildi: !!yazildi, once, n2 })
    );
    await T.kapat();
  },

  async bozuk() {
    const T = await ac();
    await T.isci.evaluate(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('depo kapalı', 'UnknownError');
      };
      hdP = null;
      gocP = null;
      gocT = 0;
      kulHazir = null;
    });
    const u = ESRI + 'World_Imagery/MapServer/tile/15/12001/19001',
      ad = 'hisar-k2-15-' + (19001 >> 3) + '-' + (12001 >> 3),
      r = await iste(T, u);
    await bekle(async () => (await onbellekler(T)).includes(ad), { zamanAsimi: 8000 }).catch(() => {});
    await T.page.waitForTimeout(300);
    await T.context.setOffline(true);
    const r2 = await iste(T, u);
    yaz(
      'bozuk depo: parça eski düzendeki önbellekte saklanır ve bağlantı yokken gelir',
      r.d === 200 && r2.d === 200 && r2.y === r.y && (await onbellekler(T)).includes(ad),
      JSON.stringify({ r: r.d, r2: r2.d, ob: await onbellekler(T) })
    );
    await T.context.setOffline(false);
    await T.kapat();
  }
};

try {
  for (const [ad, f] of Object.entries(BOLUM)) {
    if (YALNIZ.length && !YALNIZ.includes(ad)) continue;
    try {
      await f();
    } catch (e) {
      yaz(ad + ': beklenmeyen hata', false, String((e && e.stack) || e).slice(0, 700));
    }
  }
} finally {
  await tarayici.close();
  await dunya.kapat();
}
console.log((kalan ? 'KALDI' : 'GEÇTİ') + ' · ' + gecen + ' tamam, ' + kalan + ' hata · ' + ((Date.now() - bas) / 1000).toFixed(1) + ' sn');
process.exit(kalan ? 1 : 0);
