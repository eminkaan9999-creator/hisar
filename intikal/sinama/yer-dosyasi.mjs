/* Sahte yer listesi: uygulamanın `harita-tr/yer-….` klasörünün (js/516) küçük bir örneği, aynı biçimde.
     telefonAc(…, { yer: [{ ll: [39.7, 34.45], tur: 'fuel', marka: 'Örnek', ad: 'Kocapınar' }, …] })
   Yerler UYDURMA olmalıdır. Alanlar: ll, tur (470 POI_TUR anahtarı; yoksa 'yer'), et (türün tam adı), ad, marka, yon (yalnız o yöne gidenin
   girebildiği yerde gidiş yönü), oto (1: otoyol tesisi, null: belli değil), tel ('+90…'), saat (OSM yazılışı) */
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
const ULKE = ['fuel', 'services', 'rest_area', 'charging_station', 'hospital', 'police', 'toilets', 'mall'];
const BIR = 20000;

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
  const son_ = ulke ? [...H.map(() => 9), ...H.map(() => 0), ...H.map(() => 0)] : [];
  return Buffer.concat([Buffer.from([...b, ...kosu, ...x, ...y, ...ad]), s, Buffer.from([...ek, ...son_])]);
}

/** Yerlerden dosyalar üretir: { 'bas.gz': Buffer, 'ulke.gz': …, 'b/0.gz': … } */
export function yerDosyalari(yerler = []) {
  const T = [],
    J = {
      m: [''],
      s8: [''],
      no: (L, v) => (L.includes(v) ? L.indexOf(v) : L.push(v) - 1),
      turNo: p => {
        const tur = p.tur || 'yer',
          et = p.et || ET[tur] || 'Yer',
          i = T.findIndex(t => t[0] === et && t[1] === tur);
        return i < 0 ? T.push([et, tur, '', ULKE.includes(tur) ? 0 : 1]) - 1 : i;
      }
    },
    U = yerler.filter(p => ULKE.includes(p.tur)),
    B = yerler.filter(p => !ULKE.includes(p.tur)),
    bos = [{ ll: [36, 30], ad: 'boş', tur: 'yer' }], // hiç yer verilmediyse ülke listesinde denizin ortasında tek kayıt durur
    D = { 'ulke.gz': paket(U.length ? U : bos, J, true) };
  let b = [],
    h = [];
  if (B.length) {
    D['b/0.gz'] = paket(B, J, false);
    const e = i => B.map(p => Math.floor(p.ll[i] * 1000)),
      y0 = Math.min(...e(0)),
      x0 = Math.min(...e(1)),
      dy = Math.max(...e(0)) + 1 - y0,
      dx = Math.max(...e(1)) + 1 - x0,
      g0 = Math.floor(y0 / 50),
      g1 = Math.floor((y0 + dy) / 50),
      k0 = Math.floor(x0 / 50),
      en = Math.floor((x0 + dx) / 50) - k0 + 1;
    b = [0, B.length, y0, x0, dy, dx];
    if ((g1 - g0 + 1) * en > 1) {
      h = new Array(Math.ceil(((g1 - g0 + 1) * en) / 8)).fill(0);
      B.forEach(p => {
        const i = (Math.floor(p.ll[0] * 20) - g0) * en + Math.floor(p.ll[1] * 20) - k0;
        h[i >> 3] |= 1 << (i & 7);
      });
    }
  }
  D['bas.gz'] = Buffer.from(
    JSON.stringify({
      s: 1,
      v: 'sinama',
      t: T,
      m: J.m,
      w: '',
      il: new Array(82).fill(''),
      d: [['Örnek', 0, 39700, 34400]],
      b,
      h: Buffer.from(h).toString('base64'),
      k: [],
      s8: J.s8
    })
  );
  D['tur.gz'] = Buffer.from([0]);
  // ARAMA DİZİNİ (k/N.gz): arama sınaması ekler
  return Object.fromEntries(Object.entries(D).map(([k, v]) => [k, zlib.gzipSync(v)]));
}
