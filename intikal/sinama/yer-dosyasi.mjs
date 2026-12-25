/* Sahte yer listesi: uygulamanın `harita-tr/yer-….` klasörünün (js/516) küçük bir örneği, aynı biçimde.
     telefonAc(…, { yer: [{ ll: [39.7, 34.45], tur: 'fuel', marka: 'Örnek', ad: 'Kocapınar' }, …] })
   Yerler UYDURMA olmalıdır. Alanlar: ll, tur (470 POI_TUR anahtarı; yoksa 'yer'), et (türün tam adı), ad, marka, yon (yalnız o yöne gidenin
   girebildiği yerde gidiş yönü), oto (1: otoyol tesisi, null: belli değil), tel ('+90…'), saat (OSM yazılışı), ilce ('Akhisar, Manisa'; yoksa
   'Örnek'): arama sınamalarında yerin ilçesi, onem (0–255; yalnız ülke listesindekilerde: ünlü yer), ulke (1: bölge dosyasında değil ülke
   listesinde dursun). Adlar, markalar ve türler söz dizinine de girer: uygulamanın araması bu yerleri bulur */
import zlib from 'node:zlib';

// Türlerin yazılan adı; ulke: bütün ülke listesinde duranlar (516: yol boyu önemli türler), öbürleri bölge dosyasında
const ET = {
  fuel: 'Akaryakıt',
  services: 'Dinlenme tesisi',
  rest_area: 'Dinlenme alanı',
  charging_station: 'Şarj istasyonu',
  hospital: 'Hastane',
  police: 'Polis',
  toilets: 'WC',
  mall: 'AVM',
  restaurant: 'Restoran',
  fast_food: 'Fast food',
  cafe: 'Kafe',
  hotel: 'Otel',
  pharmacy: 'Eczane',
  supermarket: 'Market',
  car_repair: 'Oto tamir',
  tyres: 'Lastikçi',
  place_of_worship: 'Cami'
};
// Türün adı → aramada onu anlatan öbür sözler
const ES = {
  Akaryakıt: 'benzinlik benzin petrol istasyonu',
  Hastane: 'hastanesi acil',
  Eczane: 'nöbetçi eczane',
  Market: 'süpermarket bakkal',
  Okul: 'okulu',
  Banka: 'banka şubesi',
  Restoran: 'lokanta',
  Otel: 'hotel konaklama',
  Cami: 'camii cami',
  AVM: 'alışveriş merkezi'
};
const ULKE = ['fuel', 'services', 'rest_area', 'charging_station', 'hospital', 'police', 'toilets', 'mall'];
const BIR = 20000;
// Sınamada kullanılan illerin plakaları
const PLAKA = { Antalya: 7, Balıkesir: 10, Burdur: 15, Bursa: 16, İzmir: 35, Manisa: 45, Ordu: 52, Rize: 53, Samsun: 55, Trabzon: 61 };

// Değişken boylu sayı ve işaretli sayı (516 yvPaket'in okuduğu)
const sayi = (o, n) => {
  for (; n > 127; n = Math.floor(n / 128)) o.push((n % 128) | 128);
  o.push(n);
};
const isaretli = n => (n < 0 ? -2 * n - 1 : 2 * n);

function paket(L, J, ulke) {
  const H = L.map(p => ({
    p,
    t: J.turNo(p),
    m: J.no(J.m, p.marka || ''),
    la: Math.round(p.ll[0] * BIR),
    lo: Math.round(p.ll[1] * BIR)
  })).sort((a, b) => a.t - b.t || a.m - b.m);
  const kosu = [],
    x = [],
    y = [],
    ad = [],
    soz = [],
    ek = [];
  let la0 = Math.min(...H.map(h => h.la)),
    lo0 = Math.min(...H.map(h => h.lo));
  const bas = [la0, lo0];
  let son = 0,
    n = 0;
  H.forEach((h, i) => {
    if (!i || h.t !== H[i - 1].t || h.m !== H[i - 1].m) {
      let j = i;
      while (j < H.length && H[j].t === h.t && H[j].m === h.m) j++;
      sayi(kosu, h.t - (i ? H[i - 1].t : 0));
      sayi(kosu, h.m);
      sayi(kosu, j - i);
      n++;
    }
    sayi(x, isaretli(h.la - la0));
    sayi(y, isaretli(h.lo - lo0));
    [la0, lo0] = [h.la, h.lo];
    // ad sözleri: hepsi dağarcık dışı (1), sonda 0
    (h.p.ad || '')
      .split(' ')
      .filter(Boolean)
      .forEach(w => (ad.push(1), soz.push(w)));
    ad.push(0);
    const { yon, oto, tel, saat } = h.p;
    if (yon != null || oto || oto === null || tel || saat) {
      sayi(ek, i - son);
      son = i;
      ek.push((yon != null ? 1 : 0) | (oto === null ? 16 : oto ? 2 : 0) | (tel ? 4 : 0) | (saat ? 8 : 0));
      if (yon != null) ek.push(Math.round((yon * 256) / 360) & 255);
      if (tel) {
        const s = +tel.replace(/\D/g, '').slice(-10);
        ek.push(Math.floor(s / 4294967296), (s >>> 24) & 255, (s >>> 16) & 255, (s >>> 8) & 255, s & 255);
      }
      if (saat) sayi(ek, J.no(J.s8, saat));
    }
  });
  const s = Buffer.from(soz.join('\n')),
    b = [];
  [H.length, n, bas[0], bas[1], x.length, y.length, ad.length, s.length, ek.length].forEach(v => sayi(b, v));
  // ülke listesinde sonda önem ve ilçe (iki bayt) dizileri vardır
  const son_ = ulke ? [...H.map(h => h.p.onem || 9), ...H.map(h => J.ilceNo(h.p)), ...H.map(() => 0)] : [];
  return Buffer.concat([Buffer.from([...b, ...kosu, ...x, ...y, ...ad]), s, Buffer.from([...ek, ...son_])]);
}

// Uygulamanın yvSoz'u: sade harfli sözler
const soz = x =>
  String(x || '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/ı/g, 'i')
    .match(/[a-z0-9]+/g) || [];
// Dizinlerdeki bölge listesi: sayı, sonra farklar
function liste(o, S) {
  const L = [...S].sort((a, b) => a - b);
  sayi(o, L.length);
  L.forEach((x, i) => sayi(o, x - (i ? L[i - 1] : 0)));
}
// Söz → bölgeler dizini (k/0.gz): önekleri paylaşan sıralı sözler, sonra her sözün bölgeleri
function sozDizini(M) {
  const a = [],
    b = [],
    W = [...M.keys()].sort();
  W.forEach((w, i) => {
    const on = i ? W[i - 1] : '';
    let k = 0;
    while (k < on.length && k < w.length && on[k] === w[k]) k++;
    a.push(k, w.length - k, ...Buffer.from(w.slice(k)));
    liste(b, M.get(w));
  });
  const h = [];
  sayi(h, W.length);
  sayi(h, a.length);
  return { ilk: W[0], d: Buffer.from([...h, ...a, ...b]) };
}

// Yerleşim adları dosyası (yerlesim.gz; 514 yaYerlesimAc): ilçe ve tür koşuları, konum farkları, adlar, ilçeler ("ad|plaka")
function yerlesimPaketi(L) {
  const TUR = ['y1', 'y2', 'y3', 'y4', 'y5', 'y6', 'y7', 'geçit', 'tepe'],
    I = [...new Set(L.map(p => p.ilce).filter(Boolean))],
    H = L.map(p => ({ p, i: I.indexOf(p.ilce) + 1, t: TUR.indexOf(p.tur || 'y3') })).sort((a, b) => a.i - b.i || a.t - b.t),
    kosu = [],
    x = [],
    y = [];
  let son = -1,
    la0 = 0,
    lo0 = 0;
  for (const h of H) {
    const la = Math.round(h.p.ll[0] * 1e4),
      lo = Math.round(h.p.ll[1] * 1e4);
    sayi(kosu, h.i - son);
    sayi(kosu, h.t);
    sayi(kosu, 1);
    sayi(x, isaretli(la - la0));
    sayi(y, isaretli(lo - lo0));
    [son, la0, lo0] = [h.i, la, lo];
  }
  const ad = Buffer.from(H.map(h => h.p.ad).join('\n')),
    ic = Buffer.from([TUR.join(' '), ...I.map(a => a.split(', ')[0] + '|' + PLAKA[a.split(', ')[1]])].join('\n')),
    b = [];
  [H.length, kosu.length, x.length, y.length, ad.length, ic.length].forEach(v => sayi(b, v));
  return Buffer.concat([Buffer.from([...b, ...kosu, ...x, ...y]), ad, ic]);
}

/** Yerlerden dosyalar üretir: { 'bas.gz': Buffer, 'ulke.gz': …, 'tur.gz': …, 'b/0.gz': …, 'k/0.gz': … }. İlçesi ayrı olan yerler ayrı bölgededir.
    yerlesimler: [{ ll, ad, tur: 'y1' şehir, 'y2' ilçe, 'y3' köy, 'y4' mahalle…, ilce: 'Akhisar, Manisa' }] → 'yerlesim.gz' (boş liste: hiç yerleşim
    yok; verilmezse dosya da yoktur, uygulama eski ara/dizin.json.gz'ye bakar) */
export function yerDosyalari(yerler = [], yerlesimler = null) {
  const T = [],
    il = new Array(82).fill(''),
    ILCE = [['Örnek', 0, 39700, 34400]],
    J = {
      m: [''],
      s8: [''],
      no: (L, v) => (L.includes(v) ? L.indexOf(v) : L.push(v) - 1),
      turNo: p => {
        const tur = p.tur || 'yer',
          et = p.et || ET[tur] || 'Yer',
          i = T.findIndex(t => t[0] === et && t[1] === tur);
        return i < 0 ? T.push([et, tur, ES[et] || '', ulkede(p) ? 0 : 1]) - 1 : i;
      },
      // ilçenin sırası; plakalar uydurma değildir (js/484 ilceListe ile aynı): il adı yazılınca il merkezi oradan bulunur
      ilceNo: p => {
        if (!p.ilce) return 0;
        const [a, b] = p.ilce.split(', '),
          pk = PLAKA[b],
          i = ILCE.findIndex(x => x[0] === a && x[1] === pk);
        il[pk] = b;
        return i < 0 ? ILCE.push([a, pk, Math.round(p.ll[0] * 1000), Math.round(p.ll[1] * 1000)]) - 1 : i;
      }
    },
    ulkede = p => !!p.ulke || ULKE.includes(p.tur),
    U = yerler.filter(ulkede),
    B = yerler.filter(p => !ulkede(p)),
    bos = [{ ll: [36, 30], ad: 'boş', tur: 'yer' }], // hiç yer verilmediyse ülke listesinde denizin ortasında tek kayıt durur
    D = { 'ulke.gz': paket(U.length ? U : bos, J, true) },
    b = [],
    h = [],
    SOZ = new Map(),
    TUR = new Map(),
    ekle = (M, k, i) => M.set(k, (M.get(k) || new Set()).add(i));
  let gz = 0;
  [...new Set(B.map(J.ilceNo))].forEach((ic, i) => {
    const L = B.filter(p => J.ilceNo(p) === ic),
      e = j => L.map(p => Math.floor(p.ll[j] * 1000)),
      y0 = Math.min(...e(0)),
      x0 = Math.min(...e(1)),
      dy = Math.max(...e(0)) + 1 - y0,
      dx = Math.max(...e(1)) + 1 - x0,
      g0 = Math.floor(y0 / 50),
      k0 = Math.floor(x0 / 50),
      en = Math.floor((x0 + dx) / 50) - k0 + 1,
      goz = (Math.floor((y0 + dy) / 50) - g0 + 1) * en;
    D['b/' + i + '.gz'] = paket(L, J, false);
    b.push(ic, L.length, y0, x0, dy, dx);
    // dolu gözler yalnız birden çok gözlü bölgede yazılıdır
    if (goz > 1) {
      L.forEach(p => {
        const n = gz + (Math.floor(p.ll[0] * 20) - g0) * en + Math.floor(p.ll[1] * 20) - k0;
        h[n >> 3] = (h[n >> 3] || 0) | (1 << (n & 7));
      });
      gz += goz;
    }
    L.forEach(p => {
      [...soz(p.ad), ...soz(p.marka)].forEach(w => ekle(SOZ, w, i));
      ekle(TUR, J.turNo(p), i);
      T[J.turNo(p)][3] = 1;
    });
  });
  const S = SOZ.size ? sozDizini(SOZ) : null,
    tur = [];
  if (S) D['k/0.gz'] = S.d;
  sayi(tur, TUR.size);
  [...TUR.keys()]
    .sort((x, y) => x - y)
    .forEach((x, i, L) => {
      sayi(tur, x - (i ? L[i - 1] : 0));
      liste(tur, TUR.get(x));
    });
  D['tur.gz'] = Buffer.from(tur);
  if (yerlesimler) D['yerlesim.gz'] = yerlesimPaketi(yerlesimler.length ? yerlesimler : [{ ll: [36, 30], ad: 'boş', tur: 'y7' }]);
  D['bas.gz'] = Buffer.from(
    JSON.stringify({
      s: 1,
      v: 'sinama',
      t: T,
      m: J.m,
      // adlardaki sözler: bitişik yazılmış iki söz bunlara bakılarak ayrılır (516 yvAyir)
      w: [...new Set(yerler.flatMap(p => (p.ad || '').split(' ')))].filter(x => /^\p{L}+$/u.test(x)).join('\n'),
      il,
      d: ILCE,
      b,
      h: Buffer.from(Array.from({ length: Math.ceil(gz / 8) }, (_, i) => h[i] || 0)).toString('base64'),
      k: S ? [S.ilk] : [],
      s8: J.s8
    })
  );
  return Object.fromEntries(Object.entries(D).map(([k, v]) => [k, zlib.gzipSync(v)]));
}
