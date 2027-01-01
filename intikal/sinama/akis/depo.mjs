#!/usr/bin/env node
// "harita deposu" alanı (v250): bütün harita parçaları tek IndexedDB deposunda (hisar-harita → karo) durur; telefon önbelleği geç yanıt
// verse de bağlantı varken harita onu beklemez. Hepsi normal modda ve hizmet işçisi açıkken (güvenli mod: guvenli.mjs 8 ve 10).
//   · tasima   eski sürümlerin bölge önbellekleri (uydu, sokak, vektör, kendi haritamız) kendiliğinden depoya taşınır, silinir; bağlantı
//              yokken aynı baytlar hizmet işçisinden gelir; sayfa ile işçinin anahtarları birebir aynıdır
//   · yeni     haritaya bakılırken inen parça depoya yazılır (yeni önbellek adı doğmaz); vektör sürümü değişse de çevrimdışı açılır
//   · uykuda   önbellek sayfa açıldıktan sonra 7 sn yanıt vermezse (çok önbellekli iPhone'un hâli) harita ağdan hemen gelir; bağlantı da
//              yoksa önbellek uyanınca telefondaki kopyadan çizilir
//   · agir     ağın yanıtı yarıda takılırsa telefondaki kopya beklenmeden verilir; yeni sürüm yokken sayfa açılışta yeniden inmez, varsa ve
//              açık sayfa indiremiyorsa hizmet işçisi indirir
//   · budama   depo dolunca en eski kullanılan bölgeler gider; Türkiye geneli (z≤10) ve bugün kullanılanlar kalır; yer yoksa yer açılıp yazılır
//   · dolu     telefonda yer yokken taşıma eski önbellekleri silmez, harita onlardan okunur; yer açılınca taşınır (güvenli modda orada
//              kullanılmayan yabancı parçalar silinip kendi haritamıza yer açılır)
//   · yolagi   yol ağının dosyası değişince telefondaki eskisi bir kez silinir, yenisi kendiliğinden iner (haritası çoktan inmiş telefonda da)
//              ve bağlantı yokken okunur; normal moddaki telefona da iner (v262)
//   · kapali   site kapanınca (depo gizlenince GitHub bütün adreslere 404 verir) uygulama telefondan açılır; gelmeyen parça "yok" ya da "inmiş"
//              sayılmaz, site açılınca kendiliğinden iner (v263)
//   · kurulum  hizmet işçisinin güncellemesi hiçbir şeyi beklemez: dosyaları geç inen telefonda yeni işçi hemen denetimi alır, açılış onu
//              beklemez; dosyalar arkada yenilenir, eksik kalan sonraki açılışta tamamlanır
//   · gecis    yeni sürüme geçerken beklemede kalan hizmet işçisi uygulama açıkken geçer, sonraki açılış ona takılmaz (v272)
//   · bozuk    IndexedDB hiç açılamıyorsa parçalar eski düzendeki önbellekte saklanır, çevrimdışı harita yine açılır
//
//   node derle.mjs && node sinama/akis/depo.mjs [--yalniz=tasima,uykuda]   (≈2 dk)
// Çıkış kodu: 0 geçti · 1 en az bir denetim tutmadı ya da beklenmeyen hata.

import fs from 'node:fs';
import http from 'node:http';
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
// gerçek görüntü parçası büyüklüğünde: 3000 bayttan küçük yakın parça "görüntü yok" karosu sayılır (sw.js gorYok)
const PNG = Buffer.concat([
  Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'),
  Buffer.alloc(4000, 32)
]);
let kucuk = null; // bu adreslere "görüntü yok" parçası gibi küçük yanıt verilir
const karoVer = u => {
  ag.push(u.href);
  return { durum: 200, tur: 'image/png', govde: kucuk && kucuk.test(u.href) ? PNG.subarray(0, 2521) : PNG };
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
/** Telefon açar (normal mod, vektör harita, hizmet işçisi denetiminde); tohum: eski sürümün önbellekleri uygulamadan önce konur; once: her
 *  sayfada uygulamadan önce çalışan işlev; url: uygulamanın önüne konan vekil (vekilKur). */
async function ac({ tohum = [], depo = {}, guvenli = false, once, url = dunya.url } = {}) {
  const T = await telefonAc(tarayici, sunucu, {
    url,
    kurulum,
    kurulumYolu: 'yerel',
    vektorHarita: true,
    serviceWorkers: 'allow',
    dis: { vektor, karo: karoVer },
    guvenliMod: guvenli,
    depo: { it_eskiSil224: null, ...depo },
    ac: false
  });
  if (once) await T.context.addInitScript(once);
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
/** Uygulamanın önüne vekil koyar: kanca(yol, gövde) gövdeyi değiştirebilir ya da geciktirebilir; kapali(yol) doğruysa site o adrese GitHub'ın
 *  404 sayfasını verir. Dönen: { url, kapat } */
async function vekilKur(kanca, kapali = () => false) {
  const asil = new URL(dunya.url),
    s = http.createServer((q, r) => {
      if (kapali(q.url.split('?')[0])) {
        q.resume();
        r.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
        r.end('<!DOCTYPE html>\n<html>\n<title>Site not found</title>\n<h1>404</h1>\n</html>\n');
        return;
      }
      const headers = { ...q.headers };
      for (const b of ['if-none-match', 'if-modified-since', 'accept-encoding']) delete headers[b]; // gövde sıkıştırılmadan ve hep gelsin
      const i = http.request({ host: asil.hostname, port: asil.port, path: q.url, method: q.method, headers }, y => {
        const P = [];
        y.on('data', p => P.push(p));
        y.on('end', async () => {
          const g = await kanca(q.url.split('?')[0], Buffer.concat(P)),
            H = { ...y.headers, 'content-length': g.length };
          for (const b of ['transfer-encoding', 'etag', 'last-modified']) delete H[b];
          r.writeHead(y.statusCode, H);
          r.end(g);
        });
      });
      i.on('error', () => r.destroy());
      q.pipe(i);
    });
  await new Promise(c => s.listen(0, '127.0.0.1', c));
  return { url: `http://127.0.0.1:${s.address().port}${asil.pathname}`, kapat: () => s.close() };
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
/** Türkiye geneli çoktan inmiş telefonun kaydı */
const trInmis = () => {
  const oz = JSON.parse(fs.readFileSync(path.join(TR, 'ozet.json'), 'utf8'));
  return { s: String(oz.surum || oz.karo || 1), bitti: 1, t: 1 };
};
/** İndirme turu: uygulama bağlantı dönünce 4 sn sonra başlatır */
const trTur = T => sayfa(T, () => haritaDuzen().then(() => dispatchEvent(new Event('online'))));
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
    const T = await ac({ tohum: TOHUM, depo: { it_yabSil256: 1 } }); // yabancı sokak haritasının silinmesi: yabanci bölümü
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
    // depo bir ara hiç açılamadıysa işçi parçayı eski düzendeki önbelleğe yazar (bozuk): taşıma bitmiş olsa da kalan taşınır
    const [k] = TOHUM;
    await sayfa(
      T,
      async ([ad, u, ic]) => {
        await (await caches.open(ad)).put(u, new Response(ic));
        await haritaDuzen();
      },
      [k.ad.replace('k2-14', 'k2-15'), k.u.replace('/tile/14/', '/tile/15/'), 'sonradan kalan']
    );
    const kalanAnah = k.anah.replace('k2-14', 'k2-15').replace('Imagery/14', 'Imagery/15');
    yaz(
      'taşıma: sonradan önbellekte kalan parça da taşınır',
      (await depoOku(T, kalanAnah)) === 'sonradan kalan' && (await onbellekler(T)).every(a => SABIT.test(a)),
      JSON.stringify({ kalanAnah, d: await depoOku(T, kalanAnah), ob: await onbellekler(T) })
    );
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

  /* v256: haritayı kendi çizen telefonda yabancı sokak haritası ve dış vektör parçaları bir kez silinir; uydu görüntüsü ve kendi haritamız kalır */
  async yabanci() {
    const T = await ac({ tohum: TOHUM, depo: { it_cizim: 1 } });
    const bitti = await bekle(async () => +(await T.depoOku('it_yabSil256')) > 0, { zamanAsimi: 60000, aralik: 500 }).catch(() => false),
      hd = (await depoOku(T)).filter(k => TOHUM.some(t => t.anah === k)),
      kalmali = TOHUM.filter(t => /World_Imagery/.test(t.anah) || !t.anah.startsWith('hisar-')).map(t => t.anah);
    yaz(
      'yabancı harita: çizen telefonda sokak karoları silinir, uydu görüntüsü ve kendi haritamız kalır',
      bitti && JSON.stringify(hd.sort()) === JSON.stringify(kalmali.sort()),
      JSON.stringify({ bitti: !!bitti, hd })
    );
    await T.kapat();
  },

  /* v256: firma, yakın görüntüsü olmayan yer için üstünde İngilizce yazı olan küçük gri bir parça veriyor: saklanmaz, haritaya da verilmez */
  async goruntuYok() {
    const T = await ac({ depo: { it_depoTam: 1 } }),
      u = ESRI + 'World_Imagery/MapServer/tile/16/24100/39200',
      a = 'hisar-k2-16-' + (39200 >> 3) + '-' + (24100 >> 3) + '|World_Imagery/16/24100/39200';
    kucuk = /tile\/(16\/24100|10\/388)\//;
    const r = await iste(T, u + '?blankTile=false'),
      r2 = await iste(T, u),
      uzak = await iste(T, ESRI + 'World_Imagery/MapServer/tile/10/388/600');
    await T.page.waitForTimeout(600);
    yaz(
      'görüntü yok parçası: haritaya verilmez, saklanmaz, yeniden istenmez; uzaktan bakışta küçük parça olağandır',
      r.d === 404 &&
        r2.d === 404 &&
        uzak.d === 200 &&
        !(await depoOku(T)).includes(a) &&
        ag.filter(x => /16\/24100\/39200/.test(x)).length === 1,
      JSON.stringify({ r: r.d, r2: r2.d, uzak: uzak.d, n: ag.filter(x => /16\/24100\/39200/.test(x)).length })
    );
    // önceki sürümün sakladığı "görüntü yok" parçası da kullanılmaz: ağdan yeniden istenir
    kucuk = null;
    const u3 = ESRI + 'World_Imagery/MapServer/tile/16/24108/39208',
      a3 = 'hisar-k2-16-' + (39208 >> 3) + '-' + (24108 >> 3) + '|World_Imagery/16/24108/39208';
    await T.isci.evaluate(a => hdIs('readwrite', d => d.put(new ArrayBuffer(2521), a)), a3);
    const r3 = await iste(T, u3);
    yaz(
      'görüntü yok parçası: eski sürümün sakladığı da gösterilmez, yenisi alınır',
      r3.d === 200 && r3.y.length > 3000,
      JSON.stringify({ d: r3.d, n: r3.y.length })
    );
    await T.kapat();
  },

  /* v256: güvenli modun uydu görüntüsü (kendi sunucumuzdan) telefonda saklanır: internetsiz de görünür */
  async uyduSakla() {
    const T = await ac({ guvenli: true, depo: { it_depoTam: 1, it_eskiSil224: 1 } });
    let n = 0;
    await T.context.route(/\/functions\/v1\/uydu\?/, r => {
      n++;
      return r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: PNG });
    });
    const u = 'https://tigavkeugtybmdtgzfhi.supabase.co/functions/v1/uydu?k=i&z=16&x=39300&y=24200',
      a = 'hisar-k2-16-' + (39300 >> 3) + '-' + (24200 >> 3) + '|World_Imagery/16/24200/39300',
      r = await iste(T, u);
    await bekle(async () => (await depoOku(T)).includes(a), { zamanAsimi: 5000 }).catch(() => {});
    const once = n;
    await T.context.setOffline(true);
    const r2 = await iste(T, u);
    yaz(
      'güvenli mod: uydu görüntüsü telefonda saklanır, internetsiz de gelir, yeniden istenmez',
      r.d === 200 && r2.d === 200 && r2.y === r.y && n === once && (await depoOku(T)).includes(a),
      JSON.stringify({ r: r.d, r2: r2.d, n, once })
    );
    await T.context.setOffline(false);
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

  async agir() {
    const T = await ac({ depo: { it_depoTam: 1 } });
    // çok zayıf hat: ağın yanıtı başlar ama gövdesi hiç bitmez; telefondaki kopya 1,2 sn'de gelir
    const u = ESRI + 'World_Imagery/MapServer/tile/15/12345/19600',
      r = await iste(T, u);
    await bekle(async () => (await depoOku(T)).some(k => k.endsWith('|World_Imagery/15/12345/19600')), { zamanAsimi: 5000 }).catch(
      () => {}
    );
    await T.isci.evaluate(() => {
      const f = fetch,
        d = hdIs;
      self.__istek = [];
      self.__surum = 0;
      self.fetch = async (r, o) => {
        const a = String((r && r.url) || r);
        self.__istek.push(a);
        if (/12345\/19600/.test(a)) return new Response(new ReadableStream({ start() {} }), { status: 200 });
        if (self.__surum && /version\.json/.test(a)) return new Response(JSON.stringify({ v: self.__surum }));
        const y = await f(r, o);
        if (!self.__surum || a !== KAPSAM) return y;
        return new Response((await y.text()).replace(/const SURUM=\d+;/, 'const SURUM=' + self.__surum + ';'), { headers: y.headers });
      };
      self.__yavas = 1200;
      self.hdIs = async (...x) => {
        if (x[0] === 'readonly' && self.__yavas) await bekle(self.__yavas);
        return d(...x);
      };
    });
    const t0 = Date.now(),
      r2 = await Promise.race([iste(T, u), T.page.waitForTimeout(6000).then(() => ({ d: 0, y: 'asılı kaldı' }))]),
      ms = Date.now() - t0,
      denendi = await T.isci.evaluate(() => {
        self.__yavas = 0;
        return self.__istek.some(a => /12345\/19600/.test(a));
      });
    yaz(
      'ağır hat: yarıda takılan ağ yanıtı telefondaki kopyanın önüne geçmez',
      r.d === 200 && denendi && r2.d === 200 && r2.y === r.y && ms < 4000,
      JSON.stringify({ r2: [r2.d, String(r2.y).slice(0, 40)], ms, denendi })
    );
    // açılış: yeni sürüm yoksa yalnız küçük sürüm dosyasına bakılır
    const say = async () =>
        T.isci.evaluate(() => [self.__istek.filter(a => /version\.json/.test(a)).length, self.__istek.filter(sayfaMi).length]),
      onbSurum = () => T.isci.evaluate(async () => sayfaSurumu(await (await caches.open(APP_CACHE)).match(ANAH)));
    await T.isci.evaluate(() => (self.__istek = []));
    await T.yenile();
    await bekle(async () => (await say())[0] > 0, { zamanAsimi: 12000 }).catch(() => {});
    await T.page.waitForTimeout(1500);
    const n1 = await say();
    yaz('ağır hat: yeni sürüm yokken açılışta sayfa yeniden istenmez', n1[0] > 0 && n1[1] === 0, JSON.stringify(n1));
    // yeni sürüm var, açık sayfa indirmedi (sayfanın kendi isteği eski sürümü görür): hizmet işçisi indirir, sonraki açılış onunladır
    const eski = await onbSurum();
    await T.isci.evaluate(v => {
      self.__istek = [];
      self.__surum = v;
    }, eski + 1);
    await T.yenile();
    const indi = await bekle(async () => (await onbSurum()) === eski + 1, { zamanAsimi: 25000, aralik: 500 }).catch(() => false),
      n2 = await say();
    yaz(
      'ağır hat: açık sayfa indirmezse yeni sürümü hizmet işçisi bir kez indirir',
      !!indi && n2[1] === 1,
      JSON.stringify({ indi: !!indi, n2 })
    );
    await T.kapat();
  },

  async budama() {
    const T = await ac({ depo: { it_depoTam: 1 } });
    // elle indirilen en büyük harita (bütün türlerle Tüm Türkiye, detaylı), budandıktan sonra kalan sayıya sığar
    // (haritayı çizemeyen telefonda bütün karo türleri; çizende yalnız kendi haritamız ve uydu görüntüsü)
    const [enBuyuk, cizen] = await sayfa(T, () => {
        const n = () => trKarolar(5, 11).length * trKatlar().length,
          c = n();
        localStorage.setItem('it_vkSorun', Date.now() + 60000);
        const h = n();
        localStorage.removeItem('it_vkSorun');
        return [h, c];
      }),
      sinir = await T.isci.evaluate(() => KARO_UST);
    yaz(
      'budama: elle indirilen en büyük harita üst sınıra sığar',
      enBuyuk > 20000 && cizen < 12000 && enBuyuk <= sinir * 0.8,
      enBuyuk + ' · ' + cizen + ' / ' + sinir
    );
    const s = await T.isci.evaluate(async () => {
      const bugun = gunNo(),
        ust = Math.min(KARO_UST, ((await navigator.storage.estimate()).quota * 0.4) / 18e3),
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
    // sayfa bu sırada ekrandaki haritanın parçalarını da yazıyor olabilir (yavaş makinede): birkaç yüz parça fazlası kabul edilir
    yaz(
      'budama: üst sınır aşılınca beşte dördüne iner, en eski kullanılanlar gider',
      s.s && s.n0 > s.ust && s.n1 <= s.ust * 0.8 + 300 && s.n1 > s.ust * 0.7 && !s.enEski && s.enEskiKalan === s.kalan - 1,
      JSON.stringify(s)
    );
    yaz(
      'budama: Türkiye geneli (z≤10) ve bugün kullanılan bölge kalır; silinenin günü de silinir',
      s.genel >= 64 && s.bugun && s.kayit === s.kalan,
      JSON.stringify(s)
    );
    // telefonda yer yok: ilk yazma "yer kalmadı" der; eski bölgeler silinip parça yeniden yazılır. iPhone bunu isteğin hatasıyla bildirir
    // (işlemin kendi hatası o an daha boştur)
    let once = s.n1;
    for (const [i, bicim] of ['istek', 'hemen'].entries()) {
      const sut = 39000 + i * 100;
      await T.isci.evaluate(bicim => {
        const p = IDBObjectStore.prototype,
          put = (self.__put = self.__put || p.put);
        let kota = 1;
        p.put = function (d, a) {
          if (kota > 0 && /^hisar-k2-16/.test(a)) {
            kota--;
            const h = new DOMException('yer yok', 'QuotaExceededError');
            if (bicim === 'hemen') throw h;
            const r = this.add(d, 'hisar-k2-9-38-24|World_Imagery/9/0/1'); // var olan anahtar: istek hata verir
            Object.defineProperty(r, 'error', { value: h });
            return r;
          }
          return put.call(this, d, a);
        };
        kBosT = 0;
      }, bicim);
      await iste(T, ESRI + 'World_Imagery/MapServer/tile/16/24000/' + sut);
      const ad = 'hisar-k2-16-' + (sut >> 3) + '-',
        yazildi = await bekle(async () => (await depoOku(T)).some(k => k.startsWith(ad)), { zamanAsimi: 8000 }).catch(() => false),
        n2 = await T.isci.evaluate(() => hdSay(IDBKeyRange.bound('hisar-k2-', 'hisar-k2-' + SON)));
      yaz(
        'budama: yer kalmayınca (' + bicim + ') en eski onda bir silinir ve parça yine yazılır',
        !!yazildi && n2 < once * 0.95 && n2 > once * 0.8,
        JSON.stringify({ yazildi: !!yazildi, once, n2 })
      );
      once = n2;
    }
    // kullanım günleri bir kez okunamadıysa üstüne yazılmaz (eski günler yitseydi budama yanlış bölgeyi silerdi)
    const g = await T.isci.evaluate(async () => {
      const say = async () => Object.keys(await hdIs('readonly', d => d.get('_kul'))).length,
        asil = hdIs,
        n0 = await say();
      let kes = 1;
      KUL.clear();
      kulHazir = null;
      self.hdIs = (kip, f, y) => (kip === 'readonly' && kes-- > 0 ? Promise.reject(new Error('okunamadı')) : asil(kip, f, y));
      KUL.set('hisar-k2-13-1-1', gunNo());
      kulKirli = true;
      await kulYaz();
      const n1 = await say();
      await kulYaz();
      self.hdIs = asil;
      return { n0, n1, n2: await say() };
    });
    yaz(
      'budama: okunamayan kullanım günlerinin üstüne yazılmaz, sonra eklenir',
      g.n0 > 5 && g.n1 === g.n0 && g.n2 > g.n0 && g.n2 <= g.n0 + 3, // sayfa o sırada başka bölge de kullanıyor olabilir
      JSON.stringify(g)
    );
    await T.kapat();
  },

  async dolu() {
    const YABANCI = TOHUM.filter(t => !t.ad.startsWith('hisar-tr-')),
      yerYok = () => {
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (...a) {
          if (localStorage.getItem('__yer') === 'var' || this.name !== 'karo') return put.apply(this, a);
          throw new DOMException('yer yok', 'QuotaExceededError');
        };
      };
    const T = await ac({ tohum: YABANCI, once: yerYok, depo: { it_yabSil256: 1 } });
    await sayfa(T, () => haritaDuzen());
    const ob = await onbellekler(T),
      eksik = [...new Set(YABANCI.map(t => t.ad))].filter(a => !ob.includes(a));
    await T.context.setOffline(true);
    const kotu = [];
    for (const t of YABANCI) {
      const r = await iste(T, t.u.replace('.org/k/', '.org/planet/baska-surum/') + (/openfreemap/.test(t.u) ? '.pbf' : ''));
      if (r.y !== t.ic) kotu.push(t.u + ' → ' + r.d);
    }
    yaz(
      'dolu telefon: taşınamayan harita silinmez, bağlantı yokken eski önbellekten gelir',
      !eksik.length && !kotu.length && !(+(await T.depoOku('it_depoTam')) > 0),
      JSON.stringify({ eksik, kotu })
    );
    await T.context.setOffline(false);
    await sayfa(T, () => {
      localStorage.setItem('__yer', 'var');
      return haritaDuzen();
    });
    const kalan = [];
    for (const t of YABANCI) if ((await depoOku(T, t.anah)) !== t.ic) kalan.push(t.anah);
    yaz(
      'dolu telefon: yer açılınca taşıma kaldığı yerden biter',
      !kalan.length && +(await T.depoOku('it_depoTam')) > 0 && (await onbellekler(T)).every(a => SABIT.test(a)),
      JSON.stringify({ kalan, ob: await onbellekler(T) })
    );
    await T.kapat();
    // güvenli mod: yabancı parça kullanılmaz; yer yoksa silinir, kendi haritamız durur
    const G = await ac({ tohum: TOHUM, once: yerYok, guvenli: true, depo: { it_eskiSil224: 1, it_trSil242: 1 } });
    await sayfa(G, () => haritaDuzen());
    const og = await onbellekler(G);
    yaz(
      'dolu telefon, güvenli mod: yabancı parçalar silinir, kendi haritamız durur',
      !og.some(a => /^hisar-(k2-|v1-\d|karo-v1)/.test(a)) && TOHUM.filter(t => t.ad.startsWith('hisar-tr-')).every(t => og.includes(t.ad)),
      og.join(', ')
    );
    await G.kapat();
  },

  /* v261: yol ağının dosyası değişti. Haritası çoktan inmiş telefonda da eskisi silinir, yenisi iner */
  async yolagi() {
    const eski = { ad: 'hisar-tr-sabit', u: '^harita-tr/yol/ag.bin.gz', ic: 'eski ağ' },
      baska = { ad: 'hisar-tr-sabit', u: '^harita-tr/baska.gz', ic: 'başka dosya' },
      yeni = 'yol/' + fs.readdirSync(path.join(TR, 'yol')).find(a => a !== 'ag.bin.gz'),
      inmis = trInmis(),
      tur = trTur,
      dosyalar = async T =>
        (await sayfa(T, async () => (await (await caches.open('hisar-tr-sabit')).keys()).map(r => new URL(r.url).pathname)))
          .map(a => a.split('/harita-tr/')[1])
          .filter(a => /^yol|^baska/.test(a))
          .sort()
          .join(),
      bekleDosya = (T, d) =>
        bekle(async () => (await dosyalar(T)) === d, { zamanAsimi: 90000, aralik: 500 })
          .catch(() => {})
          .then(() => dosyalar(T));
    const T = await ac({ guvenli: true, tohum: [eski, baska], depo: { it_eskiSil224: 1, it_trSil242: 1, it_trInd: inmis } });
    await sayfa(T, () => window.__tohum);
    await tur(T);
    const d1 = await bekleDosya(T, 'baska.gz,' + yeni),
      sil = await T.depoOku('it_yolSil261');
    yaz(
      'yol ağı: eski dosya bir kez silinir, yenisi kendiliğinden iner, başka dosyaya dokunulmaz',
      d1 === 'baska.gz,' + yeni && (sil || {}).n === 1,
      JSON.stringify({ d1, sil })
    );
    // güzergâhı ve çevresi de inmiş telefon (tur erken biter)
    await bekle(() => T.depoOku('it_yolAg'), { zamanAsimi: 20000 }).catch(() => {});
    await sayfa(
      T,
      async a => {
        localStorage.removeItem('it_yolAg');
        await (await caches.open('hisar-tr-sabit')).delete(new URL('harita-tr/' + a, location.href).href);
      },
      yeni
    );
    const bos = await dosyalar(T);
    await tur(T);
    const d2 = await bekleDosya(T, 'baska.gz,' + yeni);
    yaz(
      'yol ağı: indirilecek harita kalmamış telefona da iner',
      bos === 'baska.gz' && d2 === 'baska.gz,' + yeni,
      JSON.stringify({ bos, d2 })
    );
    await T.context.setOffline(true);
    const boy = await sayfa(
      T,
      u =>
        fetch(u)
          .then(r => r.arrayBuffer())
          .then(
            b => b.byteLength,
            () => 0
          ),
      dunya.url + 'harita-tr/' + yeni
    );
    yaz('yol ağı: bağlantı yokken telefondaki kopya eksiksiz okunur', boy === fs.statSync(path.join(TR, yeni)).size, String(boy));
    await T.context.setOffline(false);
    hatasiz(T, 'yol ağı');
    await T.kapat();
    const N = await ac({ tohum: [baska], depo: { it_depoTam: 1, it_trInd: inmis } });
    await sayfa(N, () => window.__tohum);
    await tur(N);
    const n1 = await bekleDosya(N, 'baska.gz,' + yeni);
    await sayfa(N, async () => {
      localStorage.removeItem('it_yolSil261');
      await (await caches.open('hisar-tr-sabit')).put(new URL('harita-tr/yol/ag.bin.gz', location.href).href, new Response('eski ağ'));
    });
    await tur(N);
    const n2 = await bekleDosya(N, 'baska.gz,' + yeni);
    yaz(
      'yol ağı, normal mod: orada da kendiliğinden iner (yol servisi yanıt vermeyince gerekir), eskisi silinir',
      n1 === 'baska.gz,' + yeni && n2 === n1,
      JSON.stringify({ n1, n2 })
    );
    await N.kapat();
  },

  /* v251: kurulum sayfanın ve 18 dosyanın inmesini, önbelleğin uyanmasını bekliyordu; o arada açılan uygulama da bekleyebiliyordu. İşçiye
     evaluate yapılmaz: tarayıcı o zaman işçiyi her açılışta baştan kurar */
  async kapali() {
    const D = { kapali: false, liste: false, n: 0 };
    /* liste: site, paket listesi okunduktan sonra (indirme sürerken) kapandı */
    const V = await vekilKur(
      (yol, g) => g,
      yol => D.kapali && !(D.liste && /\/(ozet\.json|liste\.txt)$/.test(yol)) && !!++D.n
    );
    const T = await ac({ url: V.url, guvenli: true, depo: { it_eskiSil224: 1, it_trSil242: 1, it_depoTam: 1, it_trInd: trInmis() } }),
      durum = () => sayfa(T, () => document.getElementById('otoInd').textContent),
      parca = `harita-tr/11/${x11}/${y11}.pbf`,
      olmayan = 'harita-tr/14/9000/6200.pbf'; // Karadeniz'in ortası: pakette yok
    // site açıkken olmayan parça boş gelir (harita denizde boş kalır, yeniden istenmez)
    const d0 = await iste(T, V.url + olmayan);
    yaz('kapalı site: site açıkken pakette olmayan parça boş verilir', d0.d === 200 && d0.y === '', JSON.stringify(d0).slice(0, 80));
    D.kapali = true;
    const bak = () => T.isci.evaluate(() => void (SITE.t = 0)); // site yeniden sorulsun (uygulamada en çok yarım dakika)
    await bak();
    const d1 = await iste(T, V.url + parca);
    yaz('kapalı site: gelmeyen parça boş harita sanılmaz (hata döner)', d1.d === 504, JSON.stringify(d1).slice(0, 80));
    await T.git('');
    yaz(
      'kapalı site: uygulama telefondaki kopyadan açılır',
      await bekle(() => sayfa(T, () => !!window.__hazir), { zamanAsimi: 10000 }).catch(() => false)
    );
    // indirme sürerken kapanan site: hiçbir iş "inmiş" yazılmaz, telefonda yer kalmadı denmez
    D.liste = true;
    await trTur(T);
    await bekle(async () => /inemiyor|yer kalmadı|hazır:/.test(await durum()), { zamanAsimi: 90000, aralik: 400 }).catch(() => {});
    const d2 = { yazi: await durum(), rota: await T.depoOku('it_trRota'), yer: await T.depoOku('it_trYer') };
    yaz(
      'kapalı site: inmeyen harita inmiş sayılmaz, "yer kalmadı" denmez',
      /şu an inemiyor/.test(d2.yazi) && !d2.rota && !d2.yer,
      JSON.stringify(d2)
    );
    // site açılınca: parça hemen gelir, kalan harita kendiliğinden iner
    Object.assign(D, { kapali: false, liste: false });
    const d3 = await iste(T, V.url + parca);
    yaz('kapalı site: site açılınca parça hemen gelir', d3.d === 200 && d3.y.length > 100, d3.d + ' · ' + d3.y.length);
    await T.git('');
    await trTur(T);
    const rota = await bekle(() => T.depoOku('it_trRota'), { zamanAsimi: 90000, aralik: 500 }).catch(() => null),
      [x13, y13] = karo(13, NOKTA),
      K = await depoOku(T);
    yaz(
      'kapalı site: site açılınca güzergahın haritası kendiliğinden iner',
      !!rota && K.includes(`13/${x13}/${y13}`),
      JSON.stringify({ rota, n: K.length })
    );
    console.log('           kapalıyken 404 alan istek: ' + D.n);
    hatasiz(T, 'kapalı site');
    await T.kapat();
    V.kapat();
  },

  async kurulum() {
    const D = { yeni: false, gecik: 0 },
      V = await vekilKur(async (yol, y) => {
        if (/\/sw\.js$/.test(yol) && D.yeni) return Buffer.concat([y, Buffer.from('\n// deneme')]);
        if (/\/(index\.html|harita\/[^/]+|a-\w+\.webp|duvar\.webp|lib\/images\/.+|)$/.test(yol) && D.gecik)
          await new Promise(z => setTimeout(z, D.gecik));
        return /\/a-tabur\.webp$/.test(yol) && D.yeni ? Buffer.from('yeni görsel') : y;
      });
    const T = await ac({ url: V.url, depo: { it_depoTam: 1 } }),
      oku = ad =>
        sayfa(
          T,
          async ad => {
            const r = await (await caches.open('hisar-app-v1')).match(new URL(ad, location.href).href);
            return r ? (await r.text()).slice(0, 40) : null;
          },
          ad
        );
    Object.assign(D, { yeni: true, gecik: 5000 });
    const ms = await sayfa(
      T,
      () =>
        new Promise(coz => {
          const t = performance.now();
          navigator.serviceWorker.addEventListener('controllerchange', () => coz(Math.round(performance.now() - t)));
          setTimeout(() => coz(-1), 20000);
          navigator.serviceWorker.getRegistration().then(g => g.update());
        })
    );
    yaz('kurulum: dosyalar 5 sn geç inse de yeni işçi hemen denetimi alır', ms >= 0 && ms < 4500, ms + ' ms');
    yaz(
      'kurulum: dosyalar arkada yenilenir (adında sürüm olmayan görsel de)',
      await bekle(async () => (await oku('a-tabur.webp')) === 'yeni görsel', { zamanAsimi: 30000, aralik: 400 }).catch(() => false),
      String(await oku('a-tabur.webp'))
    );
    D.gecik = 0;
    await sayfa(T, async () => (await caches.open('hisar-app-v1')).delete(new URL('lib/images/layers-2x.png', location.href).href)); // açılışta kullanılmayan dosya
    await T.git('');
    yaz(
      'kurulum: önbellekte eksik kalan dosya sonraki açılışta tamamlanır',
      await bekle(async () => !!(await oku('lib/images/layers-2x.png')), { zamanAsimi: 12000, aralik: 300 }).catch(() => false)
    );
    await T.context.setOffline(true);
    await T.git('');
    yaz(
      'kurulum: güncellemeden sonra bağlantı yokken açılır',
      await bekle(() => sayfa(T, () => !!window.__hazir), { zamanAsimi: 10000 }).catch(() => false)
    );
    await T.context.setOffline(false);
    hatasiz(T, 'kurulum');
    await T.kapat();
    V.kapat();
  },

  /* v272: sayfa, eski işçinin durdurulduğu 20 milisaniyede yenilenirse Chrome yeni işçiyi beklemede bırakıyor; uygulamanın bir sonraki açılışı
     o işçiye geçerken donuyordu (telefonda boş ekran, kapatıp açınca geliyordu). O an burada denk getirilmez: kurulurken "geç" demeyen işçi
     verilir, hep beklemede kalır. Bekleyen işçiyi uygulama açıkken geçirmeli, kendi yenilemesinden önce de onu beklemeli (730 isciGec) */
  async gecis() {
    const surum = Number(
      /const SURUM=(\d+);/.exec(fs.readFileSync(path.join(uygulamaKoku(arg('kok')), 'intikal', 'index.html'), 'utf8'))[1]
    );
    const D = { n: 0, v: surum },
      V = await vekilKur((yol, y) => {
        if (/\/version\.json$/.test(yol)) return Buffer.from(JSON.stringify({ v: D.v }));
        if (/\/(index\.html)?$/.test(yol))
          return Buffer.from(y.toString().replace('const SURUM=' + surum + ';', 'const SURUM=' + D.v + ';'));
        if (!/\/sw\.js$/.test(yol) || !D.n) return y;
        const t = y.toString(),
          i = t.indexOf("addEventListener('install'"),
          j = t.indexOf('self.skipWaiting();', i);
        if (i < 0 || j < 0) throw new Error('sw.js: kurulumdaki skipWaiting bulunamadı');
        return Buffer.from(
          t.slice(0, j) +
            t.slice(j + 'self.skipWaiting();'.length) +
            `\nself.addEventListener('message', e => e.data === 'kacinci' && e.ports[0].postMessage(${D.n}));`
        );
      });
    const T = await ac({
      url: V.url,
      guvenli: true,
      depo: { it_eskiSil224: 1, it_trSil242: 1, it_depoTam: 1, it_trInd: trInmis() },
      // sayfa giderken yeni işçi denetimi almış mıydı
      once: () => {
        if (!navigator.serviceWorker) return;
        let n = 0;
        navigator.serviceWorker.addEventListener('controllerchange', () => n++);
        addEventListener('pagehide', () => sessionStorage.setItem('__gecti', n));
      }
    });
    // sayfayı denetleyen işçinin sırası (0: ilk kurulan)
    const kacinci = () =>
      sayfa(
        T,
        () =>
          new Promise(coz => {
            const k = new MessageChannel();
            k.port1.onmessage = e => coz(e.data);
            navigator.serviceWorker.controller.postMessage('kacinci', [k.port2]);
            setTimeout(() => coz(0), 700);
          })
      );
    // işçi açılışın kendi bakışından sonra belirir (tarayıcı siteye ara ara kendisi de bakar); sayfa bir daha yenilenmez
    await T.page.waitForTimeout(6000);
    D.n = 1;
    await sayfa(T, async () => (await navigator.serviceWorker.getRegistration()).update());
    const n1 = await bekle(async () => (await kacinci()) === 1, { zamanAsimi: 9000 }).catch(() => false);
    yaz('geçiş: beklemede kalan işçi uygulama açıkken geçer', n1);
    D.n = 2;
    D.v = surum + 1;
    await T.git('');
    const v = await bekle(
      () =>
        sayfa(T, () => window.__hazir === 1 && document.getElementById('surumYazi').textContent.replace(/\D+/, '')).then(
          x => +x === D.v && x
        ),
      { zamanAsimi: 25000, aralik: 200 }
    ).catch(() => 0);
    const gecti = await sayfa(T, () => sessionStorage.getItem('__gecti')),
      n2 = await kacinci();
    yaz('geçiş: uygulama yeni sürüme, işçisi değiştikten sonra yenilenir', v && +gecti > 0 && n2 === 2, JSON.stringify({ v, gecti, n2 }));
    hatasiz(T, 'geçiş');
    await T.kapat();
    V.kapat();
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
