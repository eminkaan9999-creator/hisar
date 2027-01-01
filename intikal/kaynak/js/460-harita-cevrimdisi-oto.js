/* ===== Otomatik çevrimdışı harita (v223): kurulumdan itibaren arka planda, kimse bir şeye basmadan iner =====
   v256: telefon haritayı kendi çiziyorsa (cizimVar; hemen hepsi) iki modda da uygulamanın kendi haritası iner (otoIndirG), normal modda bir de uydu
   görüntüsü; yabancı sokak haritası ve yazı karoları (otoIndirK) yalnız çizemeyen telefonda. Kalan açıklama o yoladır:
   Sıra: güzergâh koridoru → bulunduğum yer → TÜM TÜRKİYE yollar (yakınlık 5–10) → TÜM TÜRKİYE detaylı (11); önce o an kullanılan harita türü, sonra ötekiler (yol, gece, uydu).
   Her iş (harita türü × kademe) ayrı kaydedilir: yarıda kalan kaldığı yerden sürer, biten 30 gün yeniden inmez; gece/gündüz ya da harita türü değişince baştan başlamaz.
   Nazik indirme (R4-12, R1): açılıştan sonra, ekran boştayken başlar; güzergâh ve çevre en çok 3–4, Türkiye geneli en çok 2 bağlantıyla ve
   aralıklı iner (pil azken ve şarjda değilken Türkiye geneli tek bağlantıyla); ekrandaki harita yüklenirken ve uygulama arka plandayken
   bekler; telefonda olan parça yeniden istenmez. Hiçbir koşulda kapanmaz ve kullanıcıdan izin istemez: yalnız hızı ayarlanır.
   Dürüst durum (R4-03, R4-04): "hazır" yalnız her parça indiğinde (ya da sunucuda hiç yoksa) yazılır; inemeyen parça sonraki turda yeniden istenir;
   aynı birkaç parça üç tur üst üste inemezse iş biter sayılır ve kaç parça eksik olduğu söylenir. Telefonda yer kalmayınca indirme durur ve söylenir.
   Sunucu hata verirse ısrar edilmez: ara verilir (5 dk'dan başlayıp uzar), sonra kaldığı yerden sürer. */
const OTO = {
  calisiyor: false,
  y: 0,
  n: 0,
  bitti: false,
  is: '',
  ms: 300,
  bekT: 0,
  bekK: 0,
  cevreLL: null,
  dolu: false,
  durak: '',
  eksik: 0,
  tur: {},
  pil: null
};
const OTO_T3 = ['harita', 'gece', 'uydu'],
  OTO_AD = { harita: 'yol haritası', gece: 'gece haritası', uydu: 'uydu' };
// Bu telefon haritayı kendi çiziyor mu
const cizimVar = () => vkVarMi() && !vkSorunlu();
// Harita türünün karo adresleri; uydunun yolları ve yazıları telefonda çiziliyorsa yalnız görüntü
const otoK = a => (a === 'uydu' ? (cizimVar() ? ALTLIK.uydu.slice(0, 1) : ALTLIK.uydu) : a === 'gece' ? ALTLIK.gece : [KAYNAK[0].u]);
/* ana iş parçacığı boşalınca sürer (en geç 1,5 sn) */
const otoBos = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 16)));
const otoUyku = ms => new Promise(r => setTimeout(r, ms));
try {
  if (!localStorage.getItem('it_indKatGoc')) {
    localStorage.removeItem('it_indKat');
    localStorage.setItem('it_indKatGoc', '1');
  }
} catch (_) {} /* eski sürümde yalnız o an açık olan tür iniyordu: seçim bir kez sıfırlanır, artık hepsi iner */
/* pil durumu (destekleyen tarayıcıda): Türkiye geneli pil %20'nin altındayken ve şarjda değilken yavaşlar (durmaz) */
try {
  navigator.getBattery &&
    navigator
      .getBattery()
      .then(b => {
        OTO.pil = b;
      })
      .catch(() => {});
} catch (_) {}
/* inecek harita türleri: Çevrimdışı Harita ekranında tür seçildiyse yalnız onlar; seçilmediyse hepsi (önce o an kullanılan) */
function otoSira() {
  const v = store.get('it_indKat');
  if (Array.isArray(v)) {
    const k = v.filter(a => OTO_T3.includes(a));
    if (k.length) return k;
  }
  let g = 'harita';
  try {
    g = gunduzStil();
  } catch (_) {}
  return [...new Set([ALTG, g, 'gece', 'harita', 'uydu'])].filter(a => OTO_T3.includes(a));
}
// Güzergâh koridorunun karoları (yakınlık 8–13; 13'te tam yol üstü, altında bir karo pay). Rota verilmezse o anki yönün güzergâhı
function otoRota(rota) {
  const tx = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z),
    ty = (lat, z) => {
      const r = (lat * Math.PI) / 180;
      return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
    };
  const set = new Set(),
    ekle = (lat, lng, z, pay) => {
      const x = tx(lng, z),
        y = ty(lat, z);
      for (let dx = -pay; dx <= pay; dx++) for (let dy = -pay; dy <= pay; dy++) set.add(z + '/' + (x + dx) + '/' + (y + dy));
    };
  try {
    const R_ = rota || (ROUTE && (ROUTE[yon] || ROUTE.G)) || [];
    for (let z = 8; z <= 13; z++) {
      let son = null;
      const pay = z >= 13 ? 0 : 1;
      R_.forEach(ll => {
        if (son) {
          const d = hav(son, ll),
            n = Math.ceil(d / (z >= 13 ? 1500 : 2500));
          for (let j = 1; j <= n; j++) ekle(son[0] + ((ll[0] - son[0]) * j) / n, son[1] + ((ll[1] - son[1]) * j) / n, z, pay);
        } else ekle(ll[0], ll[1], z, pay);
        son = ll;
      });
    }
  } catch (_) {}
  return [...set];
}
// Bulunduğum yerin karoları: yakınlık 11'den zUst'e (araç hızlı giderken 13, yavaşken ya da dururken 15; R4-12). Konum verilmezse son konum
function otoCevre(zUst, yer) {
  const tx = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z),
    ty = (lat, z) => {
      const r = (lat * Math.PI) / 180;
      return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
    };
  const cev = new Set();
  try {
    const ll = yer || (typeof lastFix !== 'undefined' && lastFix) || (typeof GM !== 'undefined' && GM.ll) || null;
    if (ll && isFinite(ll[0]))
      for (let z = 11; z <= (zUst || 15); z++) {
        const pay = z >= 14 ? 3 : 2,
          x = tx(ll[1], z),
          y = ty(ll[0], z);
        for (let dx = -pay; dx <= pay; dx++) for (let dy = -pay; dy <= pay; dy++) cev.add(z + '/' + (x + dx) + '/' + (y + dy));
      }
  } catch (_) {}
  return [...cev];
}
// Yer verisinin (516) bir yolun ya da yerin km çevresinde gereken dosyaları. Yol 2 km'de bir kutularla taranır
async function otoYer(yol, km) {
  const K = [];
  let son = null;
  for (const p of yol) {
    const n = son ? Math.max(1, Math.ceil(hav(son, p) / 2000)) : 1;
    for (let j = 1; j <= n; j++) {
      const la = son ? son[0] + ((p[0] - son[0]) * j) / n : p[0],
        lo = son ? son[1] + ((p[1] - son[1]) * j) / n : p[1],
        y = km / 111,
        x = y / Math.cos((la * Math.PI) / 180);
      K.push([la - y, lo - x, la + y, lo + x]);
    }
    son = p;
  }
  return (await yvDosyalar(K)).map(x => TR_TABAN + x);
}
/* işlerin karo anahtarları: Türkiye listeleri boşta, dilim dilim hesaplanır ve bellekte tutulur */
const OTO_ANAH = {};
// Bir işin karo anahtarları ("z/x/y")
async function otoAnahtar(tur) {
  if (tur === 'r') return otoRota();
  if (!OTO_ANAH[tur]) {
    const L_ = [];
    try {
      (tur === 't10' ? await trKarolarBekle(5, 10) : await trKarolarBekle(11, 11)).forEach(([z, x, y]) => L_.push(z + '/' + x + '/' + y));
    } catch (_) {}
    OTO_ANAH[tur] = L_;
  }
  return OTO_ANAH[tur];
}
// Karo anahtarlarını harita türünün adresleriyle açar (OSM ve Esri sokak haritası 12'den yakını toplu indirilmez)
function otoAc(L_, K) {
  const U = [];
  L_.forEach(k => {
    const [z, x, y] = k.split('/');
    K.forEach(u => {
      if (/openstreetmap|World_Street_Map/.test(u) && +z > 12) return;
      U.push(u.replace('{z}', z).replace('{x}', x).replace('{y}', y));
    });
  });
  return U;
}
// otoAc'ın üreteceği adres sayısı (adresleri kurmadan)
function otoSay(L_, K) {
  const kisit = K.filter(u => /openstreetmap|World_Street_Map/.test(u)).length;
  let n = 0;
  L_.forEach(k => {
    n += K.length - (kisit && +k.slice(0, k.indexOf('/')) > 12 ? kisit : 0);
  });
  return n;
}
/* iş listesi (öncelik sırasıyla): kullanılan türün güzergâhı ve Türkiye geneli (yakınlık 5–10: şehirler, ana yollar); sonra öteki türlerin
   güzergâhı. v242: Türkiye'nin tamamı ayrıntılı (11) kendiliğinden inmez – telefonda yüzlerce MB tutuyor, açılışı yavaşlatıyordu; ayrıntı
   yalnız güzergâhta ve bulunduğum yerde iner (Çevrimdışı harita → Hemen indir ile elle indirilebilir) */
function otoIsler() {
  const ciz = cizimVar(),
    sira = otoSira().filter(a => !ciz || a === 'uydu'),
    rs = ((ROUTE && ROUTE.G) || []).length + '|' + yon,
    I = [];
  const ek = (tur, a, ad) =>
    I.push({ id: tur + '|' + a + '|' + otoK(a).length + (tur === 'r' ? '|' + rs : ''), tur, a, ad: ad + ' · ' + OTO_AD[a] });
  sira.forEach((a, i) => {
    ek('r', a, 'güzergah');
    if (i === 0 && (!ciz || ALTG === a)) ek('t10', a, 'Türkiye geneli');
  });
  return I;
}
/* ---- Harita parçalarının deposu (hizmet işçisiyle ortak: sw.js) ----
   Parçalar tek bir IndexedDB deposundadır: 'hisar-harita' → 'karo', değer ham bayt. Anahtar: kendi haritamız 'z/x/y', yükselti
   'dem/z/x/y' (v248), yer verisi 'yer-2612/b/12' (v261, 516); yabancı parça (uydu, sokak, vektör; v250) '<bölge>|<parça>'. Önceden her bölge ayrı önbellekti; iPhone
   önbelleklerin hepsini okumadan hiçbirine yanıt vermediği için gezilen her yer açılışı yavaşlatıyordu. */
let hdP = null;
function hdAc() {
  return (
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
      setTimeout(red, 4000, new Error('depo açılmadı')); /* iPhone'da depo ara sıra hiç yanıt vermez: ağdan sürülür */
    }).catch(e => {
      hdP = null;
      throw e;
    }))
  );
}
// Depoda bir işlem; telefon arka planda bağlantıyı düşürdüyse bir kez yeniden açılıp denenir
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
// Parçanın depodaki anahtarı; depoda durmayan dosya için (yazı tipi, simge, paket bilgisi) ''. sw.js karoAnah, vParca aynısını üretir (yer
// verisi dışında: ona işçi karışmaz)
function hdAnah(u) {
  if (u.startsWith(TR_TABAN)) {
    const m = /^((?:dem\/)?\d+\/\d+\/\d+|yer-.+)\.(?:pbf|webp|gz)$/.exec(u.slice(TR_TABAN.length).split('?')[0]);
    return m ? m[1] : '';
  }
  // eski düzenin vektör önbelleğindeki sürümsüz adres (hisar-v1-z-x-y)
  const v = /^https:\/\/tiles\.openfreemap\.org\/k\/((\d+)\/(\d+)\/(\d+))$/.exec(u);
  if (v) return 'hisar-v1-' + (+v[2] <= 8 ? v[2] : v[2] + '-' + (+v[3] >> 4) + '-' + (+v[4] >> 4)) + '|' + v[1];
  const m = /\/services\/(.+?)\/MapServer\/tile\/(\d+\/\d+\/\d+)/.exec(u) || /\/\/(tile\.openstreetmap\.org)\/(\d+\/\d+\/\d+)/.exec(u);
  return karoParca(u) + '|' + (m ? m[1] + '/' + m[2] : u);
}
// Depoda a ile b arasında anahtar var mı (b yoksa a'nın kendisi)
const hdVar = async (a, b) => (await hdIs('readonly', d => d.getKey(b ? IDBKeyRange.bound(a, b) : a))) != null;
// Sayfayı denetleyen hizmet işçisinin okuyabildiği depo: 0 işçi yok ya da eski, 1 yalnız kendi haritamız (v248), 2 yabancı parçalar da (v250)
function swDepo() {
  return new Promise(coz => {
    const c = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!c) return coz(0);
    const k = new MessageChannel();
    k.port1.onmessage = e => coz(+e.data || 0);
    setTimeout(coz, 1500, 0);
    try {
      c.postMessage({ tur: 'depoSor' }, [k.port2]);
    } catch (_) {
      coz(0);
    }
  });
}
/* Eski düzenin önbellekleri (hisar-tr-z…, hisar-tr-dem-z…, hisar-k2-…, hisar-v1-z…, hisar-karo-v1) boştayken depoya taşınır ve silinir:
   internetten yeniden inmez. Yarıda kalırsa sonraki turda kalan önbelleklerden sürer; hepsi bitince it_depoTam ve depoya '_goc' yazılır
   (işçi artık önbelleklere bakmaz). Bittikten sonra da kalan var mı bakılır: depo bir ara hiç açılamadıysa işçi parçaları yine
   önbelleğe yazmıştır (sw.js parcaYaz). Hizmet işçisi eskiyse (yeni sw.js daha inmedi) taşınmaz: o depoyu okumaz, çevrimdışı harita boş
   kalırdı. Yer kalmadıysa taşıma durur, harita eski önbelleklerden okunmayı sürdürür; yalnız güvenli modda yabancı parçalar (orada
   kullanılmaz) taşınmadan silinip kendi haritamıza yer açılır. */
async function haritaGoc() {
  if (!window.caches || !window.indexedDB) return;
  const L_ = (await caches.keys()).filter(ad => /^hisar-(tr-(dem-)?\d|k2-|v1-\d|karo-v1$)/.test(ad));
  if ((store.get('it_depoTam') && !L_.length) || (await swDepo()) < 2) return;
  // önce yabancılar: yer sıkışıksa kendi haritamıza yer açılır
  for (const ad of L_.sort((a, b) => a.startsWith('hisar-tr-') - b.startsWith('hisar-tr-'))) {
    const c = await caches.open(ad),
      L = await c.keys();
    for (let i = 0; i < L.length; i += 24) {
      /* ekrandaki harita yüklenirken seyrekleşir, durmaz: yolda harita hep yeni parça ister, taşıma hiç bitmezdi */
      for (let k = 0; k < 5 && window.__kY && Date.now() - window.__kY < 8000; k++) await otoUyku(400);
      if (document.hidden) return;
      await otoBos();
      const P = await Promise.all(
        L.slice(i, i + 24).map(async r => {
          const a = hdAnah(r.url),
            y = a && (await c.match(r));
          return y ? [a, await y.arrayBuffer()] : null;
        })
      );
      try {
        await hdIs('readwrite', d => {
          let r = null;
          P.forEach(x => x && (r = d.put(x[1], x[0])));
          return r;
        });
      } catch (e) {
        if (!GUV || ad.startsWith('hisar-tr-') || !e || e.name !== 'QuotaExceededError') throw e;
        break;
      }
    }
    await caches.delete(ad);
  }
  await hdIs('readwrite', d => d.put(2, '_goc'));
  store.set('it_depoTam', Date.now());
}
/* Yabancı parçanın bölgesi (yakınlık ve 8×8 karo bloğu; adı, eski düzendeki önbelleğin adıdır): kullanım günü ve budama bölge bölgedir (sw.js
   parca). Kendi haritamızda eski önbelleğin adı; yazı tipi, simge ve paket bilgisi "sabit" */
function karoParca(u) {
  if (u.startsWith(TR_TABAN)) {
    const t = hdAnah(u).split('/'),
      dem = t[0] === 'dem' ? t.shift() + '-' : '';
    return t.length < 3 || t[0].startsWith('yer-')
      ? 'hisar-tr-sabit'
      : 'hisar-tr-' + dem + (+t[0] <= 8 ? t[0] : t[0] + '-' + (+t[1] >> 4) + '-' + (+t[2] >> 4));
  }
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
    if (!m) return 'hisar-k2-x';
    z = +m[1];
    x = +m[2];
    y = +m[3];
  }
  return z <= 7 ? 'hisar-k2-' + z : 'hisar-k2-' + z + '-' + (x >> 3) + '-' + (y >> 3);
}
// Parça telefonda var mı (varsa ağdan yeniden istenmez)
async function otoVar(u) {
  const a = hdAnah(u);
  if (a)
    try {
      if (await hdVar(a)) return true;
      if (store.get('it_depoTam') || a.startsWith('yer-')) return false;
    } catch (_) {} // depo açılamadı: parça önbellekte olabilir
  try {
    // sabit dosya; ya da taşınmamış eski önbellekteki, depo açılamayınca veya eski hizmet işçisinin yazdığı parça (olmayan önbellek boş açılmaz)
    return !!(await caches.match(u, { cacheName: karoParca(u), ignoreSearch: true }));
  } catch (_) {
    return false;
  }
}
// Parçayı telefona yazar (hizmet işçisi denetliyorsa yazma onundur; yer verisini hep sayfa yazar). Yer kalmadıysa false döner
async function karoKoy(u, r) {
  try {
    const a = hdAnah(u);
    if (window.caches && (a.startsWith('yer-') || !(navigator.serviceWorker && navigator.serviceWorker.controller))) {
      if (a) {
        const b = await r.arrayBuffer();
        await hdIs('readwrite', d => d.put(b, a));
      } else await (await caches.open(karoParca(u))).put(u, r.clone());
    }
    return true;
  } catch (e) {
    return !(e && (e.name === 'QuotaExceededError' || e.code === 22));
  }
}
// Parçayı ağdan ister; 20 sn'de yanıt gelmezse vazgeçer (asılı bağlantı işçiyi kilitlemesin)
function otoGetir(u) {
  const ac = new AbortController(),
    t = setTimeout(() => ac.abort(), 20000);
  return fetch(u, { mode: 'cors', signal: ac.signal }).finally(() => clearTimeout(t));
}
// Telefonda kalan yer (bayt); öğrenilemezse sınırsız sayılır
async function otoBosYer() {
  try {
    const e = await navigator.storage.estimate();
    if (e && e.quota) return e.quota - (e.usage || 0);
  } catch (_) {}
  return Infinity;
}
// Yazma denetimi: ağdan inen parçalardan bir örnek önbellekte mi (yer kalmayınca hizmet işçisi sessizce yazamıyor; R4-04)
async function otoYazildi(yeni) {
  if (!yeni.length) return true;
  await otoUyku(1500);
  const adim = Math.max(1, Math.floor(yeni.length / 20));
  let n = 0,
    var_ = 0;
  for (let k = 0; k < yeni.length; k += adim) {
    n++;
    if (await otoVar(yeni[k])) var_++;
  }
  return var_ >= n * 0.6;
}
// Bekleme nedeni: uygulama arka planda, bağlantı yok ya da elle indirme sürüyor
function otoDurak(toplu) {
  if (document.hidden) return 'gizli';
  if (!navigator.onLine) return 'agYok';
  if (IND.calisiyor) return 'elle';
  return '';
}
// Aynı anda kaç parça istenir: güzergâh/çevre 4 (intikalde 3), Türkiye geneli 2; ağ yavaşsa, veri tasarrufu açıksa ya da (Türkiye geneli) pil azsa daha az
function otoIzin(toplu) {
  /* v234: güvenli modda her şey kendi sitemizden (GitHub'ın dağıtım ağı) iner: nazik olmaya gerek yok, yavaş hatta (3G) gecikme
     ancak çok bağlantıyla kapanır → 6 bağlantı; yalnız veri tasarrufu ya da 2G'de 2 */
  if (GUV && (toplu === 'tr' || !toplu)) {
    const c = navigator.connection || {};
    return c.saveData || /2g/.test(c.effectiveType || '') ? 2 : 6;
  }
  let n = toplu === 'tr' ? 4 : toplu ? 2 : watchId != null ? 3 : 4; /* 'tr': güvenli modda kendi sitemizin Türkiye paketi */
  const c = navigator.connection || {},
    b = OTO.pil;
  if (c.saveData || /2g/.test(c.effectiveType || '') || (toplu && b && !b.charging && b.level < 0.2)) n = 1;
  else if (c.effectiveType === '3g') n = Math.min(n, 2);
  if (OTO.ms > 2500) n = 1;
  else if (OTO.ms > 900) n = Math.min(n, 2);
  return n;
}
/* Bir adres listesini nazikçe indirir. Dönen: { i: kalınan yer, ilkHata, hata, dur: yarıda kesildi, cok: sunucu hata veriyor,
   dolu: yer kalmadı, yeni: ağdan inenlerden örnek, tamam: her parça indi ya da sunucuda yok } */
async function otoHavuz(urls, bas, kayit, toplu) {
  let i = bas,
    hata = 0,
    n0 = 0,
    sonK = bas,
    dur = false,
    cok = false,
    ilkHata = Infinity;
  const yeni = [];
  const isci = async (_, no) => {
    while (i < urls.length && !dur && !cok && !OTO.dolu) {
      const neden = otoDurak(toplu);
      if (neden) {
        OTO.durak = neden;
        dur = true;
        return;
      }
      if (window.__kY && Date.now() - window.__kY < 8000) {
        await otoUyku(400);
        continue;
      } /* ekrandaki harita yüklenirken beklenir */
      if (no >= otoIzin(toplu)) {
        await otoUyku(700);
        continue;
      }
      await otoBos();
      if (i >= urls.length || dur || cok) return;
      const k = i++,
        u = urls[k];
      if (await otoVar(u)) {
        OTO.y++;
        continue;
      }
      const t0 = performance.now();
      let sonuc = 'hata';
      try {
        const r = await otoGetir(u);
        if (r.ok) sonuc = (await karoKoy(u, r)) ? 'tamam' : 'dolu';
        else if (await dosyaYok(u, r)) sonuc = 'yok';
        else if (r.status === 429 || r.status >= 500) sonuc = 'yavas';
      } catch (_) {}
      n0++;
      OTO.ms = OTO.ms * 0.9 + (performance.now() - t0) * 0.1;
      if (sonuc === 'tamam' || sonuc === 'yok') {
        OTO.y++;
        if (sonuc === 'tamam' && yeni.length < 400) yeni.push(u);
      } else if (sonuc === 'dolu') {
        OTO.dolu = true;
        dur = true;
      } else {
        hata++;
        ilkHata = Math.min(ilkHata, k);
        if (sonuc === 'yavas') await otoUyku(4000); /* sunucu "yavaşla" diyor */
      }
      /* güvenli modda zayıf hatta kopan istekler sunucu hatası sayılmaz: yalnız çoğu inemiyorsa ara verilir */
      if (hata >= 40 && hata > n0 * (GUV ? 0.8 : 0.5)) cok = true;
      if (i - sonK >= 120) {
        sonK = i;
        try {
          kayit(Math.max(bas, Math.min(ilkHata, i - 16)));
        } catch (_) {}
        otoYaz();
      }
      if (toplu && toplu !== 'tr') await otoUyku(120); /* Türkiye geneli: istekler arasında kısa ara (kendi sitemizde daha kısa) */
    }
  };
  await Promise.all(Array.from({ length: 6 }, isci));
  return {
    i,
    ilkHata,
    hata,
    dur,
    cok,
    dolu: OTO.dolu,
    yeni,
    tamam: !dur && !cok && !OTO.dolu && i >= urls.length && hata === 0
  };
}
/* Otomatik indirme turu. Normal modda önce yol ve bulunduğum yer (kendi haritamız, sonra uydu görüntüsü), ardından Türkiye geneli; biten iş hemen
   geçilir */
async function otoIndir() {
  if (GUV) return otoIndirG();
  if (cizimVar()) {
    await otoIndirG(true);
    await otoIndirK(true);
    await otoIndirG();
  }
  const kendi = !cizimVar() || OTO.bitti;
  await otoIndirK();
  if (!kendi) {
    OTO.bitti = false;
    otoYaz();
  }
}
// Yabancı karoların turu (uydu görüntüsü; çizemeyen telefonda hepsi): işleri sırayla yürütür, ilerlemeyi ve biten işleri kaydeder. yakin:
// yalnız güzergâh ve bulunduğum yer
async function otoIndirK(yakin) {
  if (KAPALI || OTO.calisiyor || IND.calisiyor || !navigator.onLine || document.hidden) return;
  if (!window.caches || Date.now() < OTO.bekT) return;
  OTO.calisiyor = true;
  OTO.durak = '';
  try {
    /* yer kalmadıysa yer açılana kadar ağ harcanmaz */
    if (OTO.dolu) {
      if ((await otoBosYer()) < 50e6) return;
      OTO.dolu = false;
    }
    const I = otoIsler().filter(j => !yakin || j.tur === 'r');
    if (!I.length) return; // uydu seçilmemiş
    const a0 = I[0].a,
      son = store.get('it_otoIndir') || {};
    let T_ = store.get('it_otoIs') || {};
    /* eski sürümün kaydı: o harita türünün güzergâhı ile Türkiye yolları inmiş sayılır (yeniden denetlenmez) */
    if (son.anah) {
      if (son.bitti)
        OTO_T3.forEach(a => {
          if (son.anah === 'k2|' + JSON.stringify([otoK(a), ((ROUTE && ROUTE.G) || []).length, yon]))
            I.forEach(j => {
              if (j.a === a && j.tur !== 't11' && !T_[j.id]) T_[j.id] = { t: son.t || Date.now(), n: 0 };
            });
        });
      store.set('it_otoIs', T_);
      store.set('it_otoIndir', {});
    }
    /* telefon depolamayı boşalttıysa (yabancı parça hiç yok) kayıtlar da sıfırlanır: her şey yeniden iner */
    try {
      if (
        Object.keys(T_).length &&
        !(await hdVar('hisar-k2-', 'hisar-k2-\uffff')) &&
        !(await caches.keys()).some(ad => /^hisar-(k2-|karo-v1$)/.test(ad))
      ) {
        T_ = {};
        store.set('it_otoIs', T_);
      }
    } catch (_) {}
    const taze = j => {
        const r = T_[j.id];
        return !!r && Date.now() - r.t < 30 * 864e5;
      },
      kalan = I.filter(j => !taze(j));
    /* bulunduğum yer: 2 km'den fazla yer değiştirince yeniden iner; araç hızlı giderken yalnız 11–13, yavaşlayınca 14–15 de */
    let cevreU = [],
      cevreZ = 15;
    try {
      const m = (typeof lastFix !== 'undefined' && lastFix) || (typeof GM !== 'undefined' && GM.ll) || null,
        e = store.get('it_otoCevre');
      cevreZ = speed > 5.5 ? 13 : 15;
      if (m && isFinite(m[0]) && (!e || e.k !== a0 || hav(e.ll, m) > 2000 || (e.z || 15) < cevreZ)) {
        cevreU = otoAc(otoCevre(cevreZ), otoK(a0));
        OTO.cevreLL = m.slice(0, 2);
      }
    } catch (_) {}
    if (!kalan.length && !cevreU.length) {
      if (yakin) return;
      OTO.bitti = true;
      OTO.is = '';
      otoEksikSay();
      return;
    }
    OTO.bitti = false;
    try {
      navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {});
    } catch (_) {}
    /* adres listeleri işi gelince kurulur; sayılar adres kurmadan hesaplanır */
    for (const j of kalan) j.L = await otoAnahtar(j.tur);
    const say = j => (j.L ? otoSay(j.L, otoK(j.a)) : (T_[j.id] || {}).n || 0),
      bas = j => (son.id === j.id && son.i > 0 && son.i < say(j) ? son.i : 0);
    OTO.n = cevreU.length + I.reduce((t, j) => t + say(j), 0);
    OTO.y = I.reduce((t, j) => t + (j.L ? 0 : (T_[j.id] || {}).n || 0), 0) + (kalan[0] ? bas(kalan[0]) : 0);
    let dur = false;
    if (cevreU.length) {
      OTO.is = 'bulunduğunuz yer';
      otoYaz();
      const r = await otoHavuz(cevreU, 0, () => {}, false);
      let tamam = r.tamam;
      if (tamam && !(await otoYazildi(r.yeni))) {
        OTO.dolu = true;
        tamam = false;
      }
      if (tamam && OTO.cevreLL) store.set('it_otoCevre', { ll: OTO.cevreLL, k: a0, t: Date.now(), z: cevreZ });
      dur = r.dur || r.cok || OTO.dolu;
      if (r.cok) otoAra();
    }
    for (const j of kalan) {
      if (dur) break;
      const toplu = j.tur !== 'r';
      /* Türkiye geneli başlamadan yer denetlenir: 50 MB'den az kaldıysa başlamaz (R4-04) */
      if (toplu && (await otoBosYer()) < 50e6) {
        OTO.dolu = true;
        break;
      }
      OTO.is = j.ad;
      otoYaz();
      const U = otoAc(j.L, otoK(j.a)),
        b0 = bas(j),
        r = await otoHavuz(U, b0, k => store.set('it_otoIndir', { id: j.id, i: k, t: Date.now() }), toplu);
      let tamam = r.tamam,
        eksik = 0;
      if (tamam && !(await otoYazildi(r.yeni))) {
        OTO.dolu = true;
        tamam = false;
      }
      /* sunucuda bozuk birkaç parça: üç tur üst üste yalnız onlar inemediyse iş biter sayılır, eksik sayısı saklanır */
      if (!tamam && !r.dur && !r.cok && !OTO.dolu && r.hata <= Math.max(3, U.length * 0.002)) {
        OTO.tur[j.id] = (OTO.tur[j.id] || 0) + 1;
        if (OTO.tur[j.id] >= 3) {
          tamam = true;
          eksik = r.hata;
        }
      }
      if (tamam) {
        T_ = store.get('it_otoIs') || {};
        T_[j.id] = eksik ? { t: Date.now(), n: U.length, eksik } : { t: Date.now(), n: U.length };
        store.set('it_otoIs', T_);
        store.set('it_otoIndir', {});
        OTO.bekK = 0;
        delete OTO.tur[j.id];
        if (j.tur !== 't11') store.set('it_indir', Date.now());
      } else if (r.dur || OTO.dolu) {
        dur = true;
        store.set('it_otoIndir', { id: j.id, i: Math.max(b0, Math.min(r.ilkHata, r.i - 16)), t: Date.now() });
      } else if (r.cok) {
        /* çok hata: bu iş sonra baştan denenir (inmiş olanlar telefondan hızla geçilir) */
        dur = true;
        store.set('it_otoIndir', {});
        otoAra();
      } else {
        /* birkaç parça inemedi: iş açık kalır (sonraki turda yalnız eksikler istenir), sıradaki işe geçilir */
        store.set('it_otoIndir', { id: j.id, i: Math.min(r.ilkHata, U.length), t: Date.now() });
      }
    }
    if (!dur) {
      const T2 = store.get('it_otoIs') || {};
      OTO.bitti = otoIsler().every(j => !!T2[j.id]);
      if (OTO.bitti) OTO.is = '';
    }
    otoEksikSay();
  } catch (_) {
  } finally {
    OTO.calisiyor = false;
    otoYaz();
  }
}
/* ===== Kendi haritamız (v224/v225 güvenli mod, v256 iki mod): uygulamanın kendi sitesinden (harita-tr/) iner, hiçbir firmaya istek gitmez =====
   Sıra: güzergâh koridoru (8–13) → bulunduğum yer (11–13, 14 ayrıntı katmanından) → Türkiye geneli 10. kademeye kadar (v242; liste.txt,
   ≈49 MB: il, ilçe, ana yollar). Daha yakını güzergâhta ve bulunduğum yerde iner, kalanı haritaya bakıldıkça; bağlantı yokken
   inmemiş yakın parçanın yerine harita bir üst kademeyi büyütür. Yalnız pakette olan parçalar istenir (denizde/sınır dışında parça yok).
   Paket sürümü (ozet.json) değişince yeniden denetlenir; telefonda olan parça yeniden istenmez. Kayıtlar: it_trInd {s, i, o} ya da
   {s, bitti, t}; güzergâh it_trRota, bulunduğum yer it_trCevre. Eski yabancı harita önbellekleri bir kez silinir (it_eskiSil224; Normal
   moddan Güvenli moda dönülünce yeniden: 560); eski sürümlerin indirdiği fazla ayrıntı (haritaFazlaSil, it_trSil242) ve eski yol
   ağı (yolAgiEskiSil) da bir kez silinir. */
const TRL = { s: '', L: null, var: null };
// Paketteki parçaların listesi (bir oturumda bir kez okunur; sürüm değişince yeniden)
async function trListe(surum) {
  if (TRL.s === surum && TRL.L) return TRL;
  const r = await fetch(TR_TABAN + 'liste.txt', { cache: 'no-cache' });
  if (!r.ok) throw new Error('durum ' + r.status); // hata sayfası liste sanılmasın: her şey inmiş sayılırdı
  TRL.L = (await r.text())
    .split('\n')
    .map(x => x.trim())
    .filter(Boolean);
  TRL.var = new Set(TRL.L);
  TRL.s = surum;
  return TRL;
}
/* Türkiye genelinin kendiliğinden inen en yakın kademesi (v242; önceden 12: ≈240 MB, ≈30 bin parça, ≈200 önbellek – iPhone'da açılışı
   yavaşlatıyordu) */
const TR_GENEL_Z = 10;
/* Türkiye paketinin kendiliğinden inen kısmı ve sırası: uzaktan yakına (kademe kademe), 10. kademeye kadar. Kayıttaki sıra işareti
   o: 3 (v242); başka işaretli yarım kayıt baştan başlar (inmiş parçalar telefondan hızla geçilir) */
function trSira(L) {
  const z = k => +k.slice(0, k.indexOf('/'));
  return L.filter(k => z(k) <= TR_GENEL_Z).sort((a, b) => z(a) - z(b));
}
/* v242: eski sürümler bütün Türkiye'yi 11–12. kademede de indiriyordu (güvenli modda hisar-tr-11/12-*, normal modda hisar-k2-11-*).
   Güzergâh koridorunda ve bulunduğum yerin (son bilinen ve son indirilen) çevresinde olmayan 11–12. kademe bölmeleri bir kez silinir;
   13. kademe ve haritaya bakılırken inenler kalır. Silme yarıda kalırsa sonraki turda sürer; bitince it_trSil242 yazılır. */
async function haritaFazlaSil() {
  if (store.get('it_trSil242') || !window.caches) return;
  const gerek = new Set(),
    ekle = k => {
      const p = k.split('/'),
        z = +p[0];
      if (z === 11 || z === 12) gerek.add('hisar-tr-' + z + '-' + (+p[1] >> 4) + '-' + (+p[2] >> 4));
      if (z === 11) gerek.add('hisar-k2-11-' + (+p[1] >> 3) + '-' + (+p[2] >> 3));
    };
  try {
    const R_ = (ROUTE && ROUTE.G) || [];
    if (R_.length) otoRota(R_).forEach(ekle);
  } catch (_) {}
  [
    (store.get('it_trCevre') || {}).ll,
    (store.get('it_otoCevre') || {}).ll,
    (typeof lastFix !== 'undefined' && lastFix) || (typeof GM !== 'undefined' && GM.ll) || null
  ].forEach(ll => {
    if (Array.isArray(ll) && isFinite(ll[0]) && isFinite(ll[1])) otoCevre(12, ll).forEach(ekle);
  });
  let n = 0;
  for (const ad of await caches.keys()) {
    if (!/^hisar-(tr-1[12]|k2-11)-\d+-\d+$/.test(ad) || gerek.has(ad)) continue;
    if (document.hidden) return; /* arka plana geçti: kalanı sonraki turda */
    await caches.delete(ad);
    n++;
  }
  if (n)
    try {
      /* güzergâh ve bulunduğum yer bir kez yeniden denetlenir: silinen bir parçası olduysa yeniden iner (olanlar telefondan hızla geçilir) */
      ['it_trRota', 'it_trCevre', 'it_otoCevre'].forEach(k => localStorage.removeItem(k));
      const T_ = store.get('it_otoIs') || {};
      Object.keys(T_).forEach(id => id.startsWith('r|') && delete T_[id]);
      store.set('it_otoIs', T_);
    } catch (_) {}
  store.set('it_trSil242', { t: Date.now(), n });
}
/* v256: haritayı kendi çizen telefonda yabancı sokak haritası, yazı karoları ve Türkiye'nin dış vektör parçaları artık kullanılmaz; normal
   moddaki telefonda 100 MB'ı aşabiliyordu. Bir kez silinir, uydu görüntüsü kalır (yurt dışına bakılırsa dış parça yeniden iner) */
async function haritaYabanciSil() {
  if (store.get('it_yabSil256') || store.get('it_cizim') !== 1 || !cizimVar() || !store.get('it_depoTam')) return;
  const L = (await hdIs('readonly', d => d.getAllKeys(IDBKeyRange.bound('hisar-', 'hisar-\uffff')))).filter(
    k => !/\|World_Imagery\//.test(k)
  );
  for (let i = 0; i < L.length; i += 200) {
    if (document.hidden) return; // arka plana geçti: kalanı sonraki turda
    await otoBos();
    await hdIs('readwrite', d => {
      let r = null;
      L.slice(i, i + 200).forEach(k => (r = d.delete(k)));
      return r;
    });
  }
  store.set('it_yabSil256', Date.now());
}
/* v261: yol ağının dosyası değişti (515 YA_DOSYA: adında tarihi yazar). Telefondaki eskisi (19 MB) bir kez silinir: yeni sürüm onu okumaz.
   n: silinen kopya sayısı; eskisi olan telefona yenisi kendiliğinden iner (yolAgiIndir) */
async function yolAgiEskiSil() {
  if (store.get('it_yolSil261')) return;
  const c = await caches.open('hisar-tr-sabit');
  let n = 0;
  for (const r of await c.keys()) if (/\/harita-tr\/yol\/ag/.test(r.url) && !r.url.includes(YA_DOSYA) && (await c.delete(r))) n++;
  store.set('it_yolSil261', { t: Date.now(), n });
}
// Yol ağı bu telefona inmiş mi (kayıttan; önbellek beklenmez: iPhone'da uyanırken saniyeler sürebilir)
function yolAgiIndi() {
  return store.get('it_yolAg') === YA_DOSYA;
}
/* Yol ağı (≈12 MB) yola çıkılmadan telefonda olsun: güvenli modda yol da dönüşler de onunla bulunur, bağlantı yokken de çıkılabilir. Normal
   modda da iner (v262; önceden yalnız eskisi inmiş telefona): yol servisi yanıt vermeyince ve bağlantı yokken yol, tarif ondan hesaplanır.
   Hizmet işçisi saklar */
async function yolAgiIndir() {
  if (KAPALI || yolAgiIndi()) return;
  if (!navigator.serviceWorker || !navigator.serviceWorker.controller) return;
  try {
    if (!(await syAgVar())) {
      const r = await otoGetir(TR_TABAN + YA_DOSYA);
      if (!r.ok) return;
      await r.arrayBuffer();
    }
    store.set('it_yolAg', YA_DOSYA);
    // servis yanıt vermediği için düz çizgi kalan bacaklar varsa artık telefonda hesaplanır
    RY.ara = 60000;
    rotaArkadaTamamla();
  } catch (_) {}
}
/* Telefondaki harita parçalarının düzeni: güvenli modda yabancı harita bir kez silinir, eski sürümlerin fazlası silinir, kalan önbellekler tek
   depoya taşınır. Bağlantı gerekmez; aynı anda bir kez yürür */
let duzenP = null;
function haritaDuzen() {
  return (
    duzenP ||
    (duzenP = (async () => {
      if (!window.caches || document.hidden || IND.calisiyor) return;
      if (GUV && !store.get('it_eskiSil224')) {
        for (const ad of await caches.keys()) if (/^hisar-(k2-|karo-v1|v1-)/.test(ad)) await caches.delete(ad);
        try {
          await hdIs('readwrite', d => d.delete(IDBKeyRange.bound('hisar-', 'hisar-\uffff')));
        } catch (_) {}
        store.set('it_eskiSil224', 1);
      }
      await haritaFazlaSil();
      await yolAgiEskiSil();
      await haritaGoc();
      await haritaYabanciSil();
    })()
      .catch(() => {})
      .finally(() => {
        duzenP = null;
      }))
  );
}
/* Yer verisinin her aramada gereken dosyaları telefondadır: önceki verinin (klasör adı değişir) ve v260'a kadarki arama dizininin (3,4 MB)
   kopyaları silinir */
async function yerEskiSil() {
  await hdIs('readwrite', d => {
    d.delete(IDBKeyRange.bound('yer-', YVR.k, false, true));
    return d.delete(IDBKeyRange.bound(YVR.k + '\uffff', 'yer-\uffff'));
  });
  if (await caches.has('hisar-tr-sabit')) await (await caches.open('hisar-tr-sabit')).delete(TR_TABAN + 'ara/dizin.json.gz');
  store.set('it_trYer', YVR.k);
}
// Kendi haritamızın turu. yakin: yalnız güzergâh ve bulunduğum yer (Türkiye geneli sonraki çağrıya kalır)
async function otoIndirG(yakin) {
  if (KAPALI || OTO.calisiyor || !navigator.onLine || document.hidden || !window.caches || Date.now() < OTO.bekT) return;
  OTO.calisiyor = true;
  OTO.durak = '';
  try {
    if (OTO.dolu) {
      if ((await otoBosYer()) < 50e6) return;
      OTO.dolu = false;
    }
    const oz = await (await fetch(TR_TABAN + 'ozet.json', { cache: 'no-cache' })).json(),
      surum = String(oz.surum || oz.karo || 1);
    let K = store.get('it_trInd') || {};
    /* v242: liste 10. kademede biter (sıra işareti o3): eski yarım kayıt baştan başlar (inmiş parçalar telefondan hızla geçilir). Eski
       sürümde biten kayıt (12. kademeye kadar) bitmiş sayılır */
    if (K.s !== surum || (!K.bitti && K.o !== 3)) K = { s: surum, i: 0, o: 3 };
    /* güzergâh koridoru ve bulunduğum yer: 13. kademe dahil (yalnız pakette olanlar) */
    const cs = surum + '|' + YVR.k, // harita ve yer verisinin sürümü
      rs = cs + '|' + ((ROUTE && ROUTE.G) || []).length + '|' + yon,
      rk = store.get('it_trRota') || {},
      ck = store.get('it_trCevre'),
      ll = (typeof lastFix !== 'undefined' && lastFix) || (typeof GM !== 'undefined' && GM.ll) || null;
    const rotaGerek = rk.s !== rs,
      cevreGerek = !!(ll && isFinite(ll[0]) && (!ck || ck.s !== cs || hav(ck.ll, ll) > 2000)),
      yerGerek = !yakin && store.get('it_trYer') !== YVR.k;
    if ((K.bitti || yakin) && !rotaGerek && !cevreGerek && !yerGerek) {
      OTO.bitti = !!K.bitti;
      OTO.is = '';
      if (!yakin) await yolAgiIndir();
      return;
    }
    OTO.bitti = false;
    try {
      navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {});
    } catch (_) {}
    const P = await trListe(surum),
      adr = L_ => L_.filter(k => P.var.has(k)).map(k => TR_TABAN + k + '.pbf');
    /* yer verisi (516): yolun iki yanında 3 km, bulunduğum yerin çevresinde 15 km; ikisi de yokken yalnız her aramada gereken dosyalar (≈1,6 MB).
       Listesi okunamazsa harita yine iner, iş bitmiş sayılmaz */
    let yerTam = true;
    const yer = (yol, km) =>
      otoYer(yol, km).catch(() => {
        yerTam = false;
        return [];
      });
    const Ur = rotaGerek ? (await yer((ROUTE && (ROUTE[yon] || ROUTE.G)) || [], 3)).concat(adr(otoRota())) : [],
      /* bulunduğum yer: 13'e kadar paketten, 14 (binalar, kapı numaraları, mahalle adları) ayrıntı katmanından */
      Uc = cevreGerek
        ? (await yer([ll], 15)).concat(
            adr(otoCevre(13)),
            otoCevre(14)
              .filter(k => k.startsWith('14/'))
              .map(k => TR_TABAN + k + '.pbf')
          )
        : [],
      Uy = yerGerek ? await yer([], 0) : [],
      Ut = K.bitti || yakin ? [] : (oz.ek || []).map(x => TR_TABAN + x).concat(trSira(P.L).map(k => TR_TABAN + k + '.pbf')),
      b0 = Math.min(K.i || 0, Ut.length);
    OTO.n = Ur.length + Uc.length + Uy.length + Ut.length;
    OTO.y = b0;
    let dur = false;
    // Bir işi indirir; bittiyse true (yer kalmadıysa OTO.dolu, sunucu hata veriyorsa ara verilir)
    const is = async (U, ad, bas, kayit, toplu) => {
      OTO.is = ad;
      otoYaz();
      const r = await otoHavuz(U, bas, kayit, toplu);
      let tamam = r.tamam;
      /* yazma denetimi yalnız paketteki parçalarla: 14. kademe ayrıntı parçası her yerde yoktur (göl, deniz, boş arazi); hizmet işçisi
         olmayanı boş parça olarak verir ve saklamaz (sw.js trGetir). Denetime girerse yer varken "yer kalmadı" denir, bulunduğum yer
         hiç bitmez ve her turda yeniden istenir */
      if (tamam && !(await otoYazildi(r.yeni.filter(u => !u.startsWith(TR_TABAN + '14/'))))) {
        OTO.dolu = true;
        tamam = false;
      }
      if (r.cok) otoAra(true);
      dur = !tamam && (r.dur || r.cok || OTO.dolu);
      return { r, tamam: tamam && yerTam };
    };
    if (Ur.length && (await is(Ur, 'güzergah', 0, () => {}, false)).tamam) store.set('it_trRota', { s: rs, t: Date.now() });
    if (!dur && Uc.length && (await is(Uc, 'bulunduğunuz yer', 0, () => {}, false)).tamam)
      store.set('it_trCevre', { s: cs, ll: ll.slice(0, 2), t: Date.now() });
    if (!dur && Uy.length && (await is(Uy, 'yer listesi', 0, () => {}, false)).tamam) await yerEskiSil();
    if (!dur && Ut.length) {
      /* Türkiye geneli başlamadan yer denetlenir: 50 MB'den az kaldıysa başlamaz (R4-04) */
      if ((await otoBosYer()) < 50e6) OTO.dolu = true;
      else {
        const { r, tamam } = await is(Ut, 'Türkiye geneli', b0, k => store.set('it_trInd', { s: surum, i: k, o: 3 }), 'tr');
        if (tamam) {
          store.set('it_trInd', { s: surum, bitti: 1, t: Date.now() });
          OTO.bekK = 0;
        } else store.set('it_trInd', { s: surum, i: Math.max(b0, Math.min(r.ilkHata, r.i - 16)), o: 3 });
      }
    }
    if (!yakin && !dur && !OTO.dolu) await yolAgiIndir();
    if (!dur && !OTO.dolu) {
      const T = store.get('it_trInd') || {};
      OTO.bitti = !!T.bitti && T.s === surum && (store.get('it_trRota') || {}).s === rs;
      if (OTO.bitti) OTO.is = '';
    }
  } catch (_) {
    otoAra(true);
  } finally {
    OTO.calisiyor = false;
    otoYaz();
  }
}
// Biten işlerde inemeyen parça sayısı (durum yazısında gösterilir)
function otoEksikSay() {
  const T_ = store.get('it_otoIs') || {};
  OTO.eksik = otoIsler().reduce((t, j) => t + ((T_[j.id] || {}).eksik || 0), 0);
}
// Sunucu hata veriyor: 5 dk'dan başlayıp her seferinde ikiye katlanan ara (en çok ~5 saat)
function otoAra(kendi) {
  OTO.bekK = Math.min(7, OTO.bekK + 1);
  /* kendi sitemiz: kesinti çoğunlukla hattan – en çok 3 dk beklenir */
  OTO.bekT = Date.now() + (kendi ? Math.min(3, OTO.bekK) * 60000 : 5 * 60000 * 2 ** (OTO.bekK - 1));
}
// Çevrimdışı harita durumunu pencereye (yazı, ton, ilerleme çubuğu) ve menü satırına yazar
function otoYaz() {
  const y = OTO.n ? Math.min(99, Math.floor((OTO.y / OTO.n) * 100)) : 0;
  let metin,
    ton = 'bilgi',
    etiket = '',
    cubuk = false;
  if (OTO.dolu) {
    const T_ = store.get('it_otoIs') || {},
      rota = otoIsler().some(j => j.tur === 'r' && T_[j.id]);
    metin =
      'Telefonda yer kalmadı: ' +
      (rota ? 'güzergah haritası hazır, Türkiye geneli tamamlanamadı.' : 'çevrimdışı harita tamamlanamadı.') +
      ' Yer açılınca kendiliğinden sürer.';
    ton = 'tehlike';
    etiket = 'Yer yok';
  } else if (OTO.bitti) {
    metin =
      'Çevrimdışı harita hazır: güzergah ve bulunduğunuz yer ayrıntılı, Türkiye geneli (şehirler, ana yollar) bu telefonda' +
      (!GUV && OTO.eksik ? ' · ' + OTO.eksik + ' parça sunucudan inemedi' : '');
    ton = 'olumlu';
    etiket = 'Hazır';
  } else if (OTO.calisiyor) {
    metin = 'Harita kendiliğinden iniyor: %' + y + (OTO.is ? ' · ' + OTO.is : '');
    etiket = '%' + y;
    cubuk = true;
  } else if (KAPALI)
    metin = (store.get('it_trInd') || {}).bitti
      ? 'Türkiye haritası bu telefonda. Kapalı intikalde yeni harita inmez.'
      : 'Kapalı intikalde yeni harita inmez; telefona inmiş kadarı kullanılır.';
  else if (Date.now() < OTO.bekT) {
    metin = 'Harita şu an inemiyor; biraz sonra kendiliğinden yeniden denenecek.';
    ton = 'uyari';
    etiket = 'Bekliyor';
  } else metin = GUV ? 'Harita kendiliğinden iner' : 'Harita kendiliğinden iner: güzergah, bulunduğunuz yer ve Türkiye geneli';
  const el = $('otoInd');
  if (el) {
    yaz(el, metin);
    const kutu = $('otoKutu');
    if (kutu && kutu.dataset.ton !== ton) {
      kutu.dataset.ton = ton;
      kutu.className = 'bildiri ' + ton;
      kutu.firstElementChild.outerHTML = ik(
        ton === 'olumlu' ? 'onay-daire' : ton === 'tehlike' ? 'hata' : ton === 'uyari' ? 'uyari' : 'bulut-indir'
      );
    }
    const c = $('otoCubuk');
    if (c) {
      gizle(c, !cubuk);
      const o = (y / 100).toFixed(2);
      if (cubuk && c._o !== o) {
        c._o = o;
        c.style.setProperty('--oran', o);
        c.setAttribute('aria-valuenow', y);
      }
    }
  }
  if (!IND.calisiyor) menuDurum('bIndir', etiket, ton === 'bilgi' ? '' : ton);
}
/* tetikler: açılıştan sonra (ekran boşalınca), 5 dakikada bir, uygulama öne gelince ve bağlantı dönünce */
const otoTur = () => Promise.race([haritaDuzen(), otoUyku(180000)]).then(otoIndir); /* düzenleme takılırsa indirme yine başlar */
setTimeout(() => otoBos().then(otoTur), 12000);
setInterval(otoTur, 5 * 60000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(otoTur, 4000);
});
addEventListener('online', () => setTimeout(otoTur, 4000));
