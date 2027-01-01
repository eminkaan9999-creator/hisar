/* ===== Telefondaki yer dizini: yerleşimler ve arama (v237, v248'de yeniden; v261'den beri 516 ile birlikte) =====
   harita-tr/yer-2612/yerlesim.gz: Türkiye'nin şehir, ilçe, köy, mahalle, mezra, mevki, geçit, tepe adları (OpenStreetMap; ≈95 bin kayıt, ilçesi
   gerçek sınırından). İşletmeler, kurumlar, sokaklar 516'dadır. Ayrı bir işçide açılır ve yer kaplamayan dizilere çevrilir (önceden sayfada
   213 bin nesne kuruluyordu: arama ilk açılışta telefonu 1–2 sn kilitliyordu). İki modda da aranan kelime hiçbir yere gönderilmez.
   Arama (yaAra) Google Maps gibidir: ikisinde birden aranır, tek sırada verilir (516 yvAra). Yer verisi hiç okunamıyorsa yalnız bu dizinde
   aranır (yaDizinAra); eski dosya (harita-tr/ara/dizin.json.gz, ≈213 bin kayıt) v260'a kadarki sürümler için sitede durur. */
const YA = { dizin: null, dizinP: null, ag: null, agP: null };
const YA_TUR = { y1: 'Şehir', y2: 'İlçe', y3: 'Köy', y4: 'Mahalle', y5: 'Mahalle', y6: 'Mezra', y7: 'Mevkii' };
// Dizindeki türün simgesi; yazılmayanlar konum iğnesiyle çıkar
const YA_SIMGE = {
  akaryakıt: 'yakit',
  hastane: 'hastane',
  sağlık: 'hastane',
  eczane: 'eczane',
  lokanta: 'lokanta',
  market: 'market',
  otel: 'otel',
  dinlenme: 'kahve',
  karakol: 'kalkan',
  cami: 'cami',
  otogar: 'otobus',
  belediye: 'bina',
  üniversite: 'bina',
  okul: 'bina',
  askerî: 'kalkan'
};
// Yazıda tür bildiren sözler (sadeleştirilmiş) → dizindeki türler. Kategori çiplerini de bunlar bulur (520 araKategori)
const YA_ES = [
  ['akaryakit benzinlik benzin benzinci petrol yakit mazot akaryakit-istasyonu', ['akaryakıt']],
  ['hastane hastahane hastanesi acil', ['hastane']],
  ['saglik saglik-ocagi aile-sagligi asm', ['sağlık', 'hastane']],
  ['eczane eczanesi ilac', ['eczane']],
  ['lokanta restoran restaurant yemek kebap kebapci doner pide corba', ['lokanta']],
  ['market bakkal supermarket', ['market']],
  ['otel oteli konaklama pansiyon', ['otel']],
  ['mola mola-yeri dinlenme dinlenme-tesisi tesis', ['dinlenme']],
  ['karakol polis jandarma emniyet', ['karakol']],
  ['cami camii mescit', ['cami']],
  ['otogar terminal otobus-terminali', ['otogar']],
  ['istasyon gar tren', ['istasyon']],
  ['havalimani havaalani', ['havalimanı']],
  ['itfaiye', ['itfaiye']],
  ['belediye', ['belediye']],
  ['okul okulu ilkokul ortaokul lise lisesi', ['okul']],
  ['universite universitesi', ['üniversite']],
  ['askeri kisla birlik', ['askerî']],
  ['koy koyu', ['y3']],
  ['mahalle mahallesi', ['y4', 'y5']]
];
const YA_BOS = new Set('en yakin yakindaki yakinimdaki nerede nerde bul ara goster git icin ve bir il ili ilce ilcesi'.split(' '));
// Halkın kısa söylediği iller (dizinde uzun adıyla durur)
const YA_KISA = { urfa: 'sanliurfa', antep: 'gaziantep', maras: 'kahramanmaras', icel: 'mersin' };

// .gz dosyayı telefonda açar (sitede sıkıştırılmış durur: yer kotası)
async function yaGz(u) {
  const r = await fetch(TR_TABAN + u);
  if (!r.ok) throw new Error('durum ' + r.status);
  if (typeof DecompressionStream === 'undefined') return yaGzAc(await r.arrayBuffer());
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
/* Gzip açıcı: iOS 16.4'ten eski iPhone'da DecompressionStream yoktur, arama ve yol tarifi orada bununla çalışır (yavaş ama yeter).
   İşçide de koşar: dışarıdan hiçbir ad kullanmaz. Dönüş: ArrayBuffer */
function yaGzAc(b) {
  const d = new Uint8Array(b),
    n = d.length,
    o = new Uint8Array((d[n - 4] | (d[n - 3] << 8) | (d[n - 2] << 16) | (d[n - 1] << 24)) >>> 0),
    f = d[3];
  let p = 10,
    q = 0,
    bit = 0,
    nb = 0;
  if (f & 4) p += 2 + d[p] + (d[p + 1] << 8);
  if (f & 8) while (d[p++]);
  if (f & 16) while (d[p++]);
  if (f & 2) p += 2;
  const al = k => {
    while (nb < k) {
      bit |= d[p++] << nb;
      nb += 8;
    }
    const v = bit & ((1 << k) - 1);
    bit >>>= k;
    nb -= k;
    return v;
  };
  // Huffman ağacı: her uzunlukta kaç kod var, simgeler sırayla
  const agac = L => {
    const say = new Uint16Array(16),
      bas = new Uint16Array(16),
      sira = new Uint16Array(L.length);
    for (const x of L) say[x]++;
    say[0] = 0;
    for (let i = 1; i < 16; i++) bas[i] = bas[i - 1] + say[i - 1];
    for (let i = 0; i < L.length; i++) if (L[i]) sira[bas[L[i]]++] = i;
    return { say, sira };
  };
  const coz = a => {
    let kod = 0,
      ilk = 0,
      ix = 0;
    for (let l = 1; l < 16; l++) {
      kod |= al(1);
      const c = a.say[l];
      if (kod - c < ilk) return a.sira[ix + kod - ilk];
      ix += c;
      ilk = (ilk + c) << 1;
      kod <<= 1;
    }
    throw new Error('gz');
  };
  const UB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258],
    UE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0],
    GB = [
      1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385,
      24577
    ],
    GE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13],
    SIRA = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  for (let son = 0; !son;) {
    son = al(1);
    const tur = al(2);
    if (!tur) {
      bit = nb = 0;
      const u = d[p] | (d[p + 1] << 8);
      p += 4;
      o.set(d.subarray(p, p + u), q);
      p += u;
      q += u;
      continue;
    }
    let A, G;
    if (tur === 1) {
      A = agac(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)));
      G = agac(new Array(30).fill(5));
    } else {
      const na = al(5) + 257,
        ng = al(5) + 1,
        nk = al(4) + 4,
        K = new Array(19).fill(0);
      for (let i = 0; i < nk; i++) K[SIRA[i]] = al(3);
      const ka = agac(K),
        L = [];
      while (L.length < na + ng) {
        const s = coz(ka);
        if (s < 16) L.push(s);
        else {
          const x = s === 16 ? L[L.length - 1] : 0;
          for (let i = s === 16 ? 3 + al(2) : s === 17 ? 3 + al(3) : 11 + al(7); i; i--) L.push(x);
        }
      }
      A = agac(L.slice(0, na));
      G = agac(L.slice(na));
    }
    for (;;) {
      const s = coz(A);
      if (s < 256) o[q++] = s;
      else if (s === 256) break;
      else {
        const u = UB[s - 257] + al(UE[s - 257]),
          g = coz(G),
          uz = GB[g] + al(GE[g]);
        for (let i = 0; i < u; i++, q++) o[q] = o[q - uz];
      }
    }
  }
  return o.buffer;
}
// Adlardan tek metin (satır satır), sadeleştirilmişi ve her adın yeri. İşçide de koşar: dışarıdan hiçbir ad kullanmaz
function yaAdMetni(A) {
  const n = A.length;
  const ad = '\n' + A.join('\n') + '\n',
    k = ad
      .toLocaleLowerCase('tr')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i');
  const bol = s => {
    const o = new Int32Array(n + 1);
    let p = 0;
    for (let i = 0; i < n; i++) {
      o[i] = p + 1;
      p = s.indexOf('\n', p + 1);
    }
    o[n] = p + 1;
    return o;
  };
  return { ad, adO: bol(ad), k, kO: bol(k) };
}
/* Yerleşim dosyasını (yerlesim.gz: şehir, ilçe, köy, mahalle, mezra, mevki, geçit, tepe adları; ≈95 bin kayıt, ilçesi gerçek sınırından)
   aynı dizilere çevirir. Baş: kayıt sayısı ve beş parçanın boyu; parçalar: koşular (ilçe farkı, tür, sayı), enlem ve boylam farkları
   (1e-4 derece), adlar, türler ve ilçeler ("ad|plaka"). yp: ilçelerin plakası. İşçide de koşar */
function yaYerlesimAc(b) {
  let p = 0;
  const say = () => {
      let v = 0,
        k = 1,
        x;
      do {
        x = b[p++];
        v += (x & 127) * k;
        k *= 128;
      } while (x > 127);
      return v;
    },
    n = say(),
    boy = [say(), say(), say(), say(), say()],
    la = new Int32Array(n),
    lo = new Int32Array(n),
    tur = new Uint8Array(n),
    yk = new Uint16Array(n),
    kod = new TextDecoder(),
    bas = p,
    ad = bas + boy[0] + boy[1] + boy[2],
    B = kod.decode(b.subarray(ad + boy[3], ad + boy[3] + boy[4])).split('\n'),
    turler = B[0].split(' '),
    ykler = [''],
    yp = [0];
  for (const s of B.slice(1)) {
    const [a, k] = s.split('|');
    ykler.push(a);
    yp.push(+k);
  }
  for (let i = 0, y = -1; i < n;) {
    y += say();
    const t = say();
    for (let c = say(); c--; i++) {
      yk[i] = y;
      tur[i] = t;
    }
  }
  for (const [D, k] of [
    [la, boy[0]],
    [lo, boy[0] + boy[1]]
  ]) {
    p = bas + k;
    for (let i = 0, v = 0; i < n; i++) {
      const x = say();
      v += x & 1 ? -(x + 1) / 2 : x / 2;
      D[i] = v * 10;
    }
  }
  return Object.assign({ n, la, lo, tur, turler, yk, ykler, yp }, yaAdMetni(kod.decode(b.subarray(ad, ad + boy[3])).split('\n')));
}
/* Kayıtları [ad, tür, enlem×1e5, boylam×1e5, yakın ilçe] aramaya hazır dizilere çevirir: adlar ve sadeleştirilmiş adlar tek metin
   (satır satır), konumlar sayı dizisi, tür ve ilçe sıra numarası. Latin dışı harfli kayıtlar (sınırın öbür yanındaki Arapça, Gürcüce adlı
   yerler) alınmaz: Türkçe yazarak bulunamazlar, "Hastane" ve "Akaryakıt" listesine ve noktaların adına giriyorlardı.
   İşçide koşar: dışarıdan hiçbir ad kullanmaz */
function yaPaketle(K) {
  K = K.filter(r => !/[\u0370-\u1cff\u2c00-\ua7ff\uab70-\ufefe]/.test(r[0]));
  const n = K.length,
    la = new Int32Array(n),
    lo = new Int32Array(n),
    tur = new Uint8Array(n),
    yk = new Uint16Array(n),
    turler = [],
    ykler = [''],
    tm = new Map(),
    ym = new Map([['', 0]]),
    A = new Array(n);
  for (let i = 0; i < n; i++) {
    const r = K[i];
    A[i] = String(r[0]).replace(/\s+/g, ' ').trim();
    la[i] = r[2];
    lo[i] = r[3];
    let t = tm.get(r[1]);
    if (t == null) tm.set(r[1], (t = turler.push(r[1]) - 1));
    tur[i] = t;
    /* yakınındaki yer adı yalnız Latin harfliyse tutulur (sınır ötesi yerleşimlerin yerel yazımı atlanır) */
    const y0 = r[4] || '';
    let y = ym.get(y0);
    if (y == null) {
      y = /^[\p{Script=Latin}\s'.\-()0-9]+$/u.test(y0) ? ykler.push(y0) - 1 : 0;
      ym.set(y0, y);
    }
    yk[i] = y;
  }
  return Object.assign({ n, la, lo, tur, turler, yk, ykler }, yaAdMetni(A));
}
// Dizin dosyasını (yerlesim.gz'nin açılmışı ya da sıkıştırılmış dizin.json) işçide dizilere çevirir; işçi açılamazsa null
function yaIsci(b) {
  return new Promise(coz => {
    let w = null,
      u = '';
    const bit = d => {
      clearTimeout(z);
      try {
        if (w) w.terminate();
        URL.revokeObjectURL(u);
      } catch (_) {}
      coz(d);
    };
    const z = setTimeout(bit, 20000, null);
    try {
      u = URL.createObjectURL(
        new Blob(
          [
            [yaAdMetni, yaPaketle, yaYerlesimAc, yaGzAc].join(';') +
              ';onmessage=async e=>{try{const b=new Uint8Array(e.data),d=b[0]!==31||b[1]!==139?yaYerlesimAc(b):yaPaketle((await(typeof DecompressionStream==="undefined"?new Response(yaGzAc(b)):new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip")))).json()).k||[]);postMessage(d,[d.la.buffer,d.lo.buffer,d.tur.buffer,d.yk.buffer,d.adO.buffer,d.kO.buffer])}catch(_){postMessage(null)}}'
          ],
          { type: 'text/javascript' }
        )
      );
      w = new Worker(u);
      w.onmessage = e => bit(e.data);
      w.onerror = () => bit(null);
      w.postMessage(b);
    } catch (_) {
      bit(null);
    }
  });
}
/* Yerleşim dizinini bir kez yükler (sayfa ömrü boyunca bellekte): yer verisinin yerlesim.gz'si; okunamıyorsa (internet yok, daha inmemiş)
   v260'a kadarki dizin (ara/dizin.json.gz) telefonda durabilir */
function yaDizin() {
  if (YA.dizin) return Promise.resolve(YA.dizin);
  if (!YA.dizinP)
    YA.dizinP = (async () => {
      try {
        const b = await yvOku('yerlesim.gz');
        return (YA.dizin = (await yaIsci(b.buffer)) || yaYerlesimAc(b));
      } catch (_) {}
      const r = await fetch(TR_TABAN + 'ara/dizin.json.gz');
      if (!r.ok) throw new Error('durum ' + r.status);
      const d = await yaIsci(await r.arrayBuffer());
      return (YA.dizin = d || yaPaketle(JSON.parse(new TextDecoder().decode(await yaGz('ara/dizin.json.gz'))).k || []));
    })().catch(e => {
      YA.dizinP = null;
      throw e;
    });
  return YA.dizinP;
}
// i. kayıt: {ad, tur, la, lo, yk}; adın hepsi küçük harfse baş harfleri büyütülür ("opet" → "Opet")
function yaKayit(D, i) {
  let ad = D.ad.slice(D.adO[i], D.adO[i + 1] - 1);
  if (ad === ad.toLocaleLowerCase('tr')) ad = ad.replace(/(^|[\s(\-])(\p{Ll})/gu, (_, a, b) => a + b.toLocaleUpperCase('tr'));
  return { ad, tur: D.turler[D.tur[i]], la: D.la[i] / 1e5, lo: D.lo[i] / 1e5, yk: D.ykler[D.yk[i]] };
}
// i. kaydın aramada kullanılan (sadeleştirilmiş) adı
const yaSade = (D, i) => D.k.slice(D.kO[i], D.kO[i + 1] - 1);
// Metindeki bir yerin kayıt sırası
function yaSira(D, p) {
  let a = 0,
    b = D.n - 1;
  while (a < b) {
    const o = (a + b + 1) >> 1;
    if (D.kO[o] <= p) a = o;
    else b = o - 1;
  }
  return a;
}
// Sözün bildirdiği türler (dizindeki adlarıyla) ya da null. bas: yazılmakta olan sözün başı da yeter ("benz")
function yaEsTur(s, bas) {
  const k = s.replace(/ /g, '-');
  for (const [L_, T] of YA_ES) for (const x of L_.split(' ')) if (x === k || (bas && k.length > 2 && x.startsWith(k))) return T;
  return null;
}
// Tür sorulurken yazılan boş sözler atılır, sade harfe çevrilir: "En yakın benzinlik nerede" → "benzinlik"
const yaTurSoz = q =>
  araKucuk(q)
    .split(/[^a-z0-9]+/)
    .filter(w => w && !YA_BOS.has(w))
    .join(' ');
// Kaydın dosyada yazılı ilçesi (yerlesim.gz): {ad, pk}; bilinmiyorsa null
const yaIlce = (D, i) => (D.yk[i] ? { ad: D.ykler[D.yk[i]], pk: D.yp[D.yk[i]] } : null);
// Sonuç satırı: ad, "Akaryakıt · Kızılcahamam, Ankara", simge
function yaSonuc(D, i) {
  const r = yaKayit(D, i),
    ll = [r.la, r.lo],
    y = D.yp && D.yk[i] ? yaIlce(D, i) : ilceYakin(ll),
    kendi = y && !(y.d > 4000) && (r.tur === 'y1' || araKucuk(y.ad) === araKucuk(r.ad));
  let tur = YA_TUR[r.tur] || r.tur[0].toLocaleUpperCase('tr') + r.tur.slice(1),
    yer = y ? (kendi ? (y.il || r.tur === 'y1' ? '' : ilAdi(y.pk)) : D.yp ? y.ad + ', ' + ilAdi(y.pk) : ilceTam(ll)) : r.yk;
  if (r.tur === 'y2' && !kendi) tur = 'Kasaba';
  return {
    ll,
    ad: yerAdKisa(r.ad),
    alt: yerAdKisa([tur, yer].filter(Boolean).join(' · ')),
    tur: 'yer',
    ik: YA_SIMGE[r.tur] || 'konum'
  };
}
/* Aramada "yakın" neresidir: haritada başka bir yere bakılıyorsa orası, yoksa bu telefonun yeri. Ana ekrandaki kartta ve uzaktan bakılan
   haritada bütün güzergah durur, onun ortası aranan yer değildir. Harita telefonu izliyorsa da telefonun yeridir: arama penceresi açıkken örtülü
   harita yürümez, giden araç haritanın kaldığı yerden çıkar */
function yaMerkez() {
  const b = yerKonumum(),
    izler = watchId != null ? follow : !GM.gez && !haritaKonvoyda();
  return b && (izler || document.body.classList.contains('ev') || !(map.getZoom() > 9) || map.getBounds().contains(b))
    ? b
    : haritaMerkez() || b;
}
/* Arama (v261): yer verisi (516 yvAra) ile bu dizinin yerleşimleri, tepeleri, geçitleri tek sırada. Yer verisi okunamıyorsa (hiç inmemiş ve
   internet yok) yalnız bu dizinde aranır. bitti: yazma bitti ("Ara" tuşu), son söz de tam sayılır; dur(): arama artık gereksiz mi (yazı değişti).
   Dönüş: [{ll, ad, alt, tur, ik…}]; eksik: okunamayan dosya sayısı, zayif: yazılanların hepsini karşılayan yer yok, benzerleri var */
async function yaAra(q, bitti, dur) {
  const D = yaDizin().catch(() => null);
  try {
    return await yvAra(q, {
      ll: yaMerkez(),
      bitti,
      dur,
      cevre: async X => ((await D) ? yaCevre(X) : []),
      ek: async X => ((await D) ? yaYerlesim(X) : [])
    });
  } catch (_) {
    return yaDizinAra(q);
  }
}
// Aramada bu dizinden alınan türler → önem ve türü bildiren sözler (öbür türler yer verisinde daha tamdır)
const YA_YER = {
  y1: [45, 'sehir il'],
  y2: [34, 'ilce kasaba belde'],
  y3: [16, 'koy koyu'],
  y4: [12, 'mahalle mahallesi semt'],
  y5: [10, 'mahalle mahallesi'],
  y6: [5, 'mezra mezrasi'],
  y7: [4, 'mevkii mevki'],
  geçit: [4, 'gecit gecidi'],
  askerî: [3, 'kisla kislasi'],
  tepe: [1, 'tepe tepesi']
};
const YA_YERS = new Set('mahallesi mahalle mah mh koyu koy mevkii mevki semti beldesi kasabasi'.split(' '));
/* Yer verisi aramasına (516) yerleşim noktaları: art arda 1–3 söz bir mahallenin, köyün adıysa ("eczane alsancak", "bim yeni mahalle") o
   nokta çevresindeki yerler de uyar. Dönüş: [{bit: hangi sözler, ll, q, en: çevresi (metre), uz: uzaklık payı}] */
function yaCevre(X) {
  const D = YA.dizin,
    { S, c, cos, Y } = X,
    YER = D.turler.map(t => ({ y2: 4000, y3: 3000, y4: 2000, y5: 2000, y6: 2000, y7: 2000 })[t] || 0),
    R_ = [];
  for (let a = 0; a < S.length; a++)
    for (let b = a + 1; b <= Math.min(S.length, a + 3); b++) {
      const w = S.slice(a, b).map(s => s.w),
        ad = w.join(' ');
      if (ad.length < 3 || w.every(x => YA_YERS.has(x)) || (b - a === S.length && b - a === 1)) continue;
      const A = new Set([ad]);
      for (let k = ad.length - 1; k > 3 && k > ad.lastIndexOf(' ') + 3; k--) if (YV_EK.test(ad.slice(k))) A.add(ad.slice(0, k));
      let bit = ((1 << b) - 1) ^ ((1 << a) - 1);
      // sözler bir ilin, ilçenin tam adıysa uzaktaki aynı adlı mahalle istenmiyordur ("akhisar" Hatay'daki Akhisar Mahallesi değil)
      const uzEn = Y.some(y => y.bit === bit && y.q === 100) ? 4e4 : Infinity;
      if (S[b] && YA_YERS.has(S[b].w)) bit |= 1 << b;
      const L = [];
      for (const x of A)
        for (let p = D.k.indexOf('\n' + x); p >= 0; p = D.k.indexOf('\n' + x, p + 1)) {
          const z = D.k.indexOf('\n', p + 1),
            k = D.k.slice(p + 1 + x.length, z);
          if (k && !(k[0] === ' ' && YA_YERS.has(k.slice(1).replace('.', '')))) continue;
          const i = yaSira(D, p + 1),
            en = YER[D.tur[i]];
          const ll = [D.la[i] / 1e5, D.lo[i] / 1e5];
          // ilçenin kendisi yazılmışsa sınırıyla aranır, merkezinin çevresiyle değil
          if (en && yvUzak(c, ll, cos) < uzEn && !(D.turler[D.tur[i]] === 'y2' && Y.some(y => y.ic != null && yvUzak(y.ll, ll, cos) < 1e4)))
            L.push({ bit, ll, q: 76, en });
        }
      // yazılan il ya da ilçedekiler, yoksa bakılan yere en yakın 24'ü
      const kap = Y.filter(y => !(y.bit & bit) && y.q > 82);
      for (const y of L) y.uz = yvUzPay(Math.min(yvUzak(c, y.ll, cos), ...kap.map(k => yvUzak(k.ll, y.ll, cos))));
      R_.push(...L.sort((p, q) => p.uz - q.uz).slice(0, 24));
    }
  return R_;
}
// Bu dizinin sözlere uyan yerleşimleri, tepeleri: yvSec'in sıraladığı biçimde [{k: sonuç satırı, p: puan}] (puan 516 yvPuan ölçeğinde)
function yaYerlesim(X) {
  const D = YA.dizin,
    { S, c, cos, hep } = X,
    M = new Map(),
    T = D.turler.map(t => YA_YER[t] || null),
    TS = T.map(t => (t ? S.reduce((m, s, j) => (t[1].split(' ').some(w => yvUyum(s, w) >= 0.9) ? m | (1 << j) : m), 0) : 0));
  S.forEach((s, j) => {
    if (s.w.length < 2 || TS.some(m => m & (1 << j))) return;
    for (const [x, a, son] of s.sec) {
      // ek almış söz ("ankaraya") adda eksiz geçer
      const K = [x];
      for (let k = x.length - 1; k > 3; k--) if (YV_EK.test(x.slice(k))) K.push(x.slice(0, k));
      for (const b of K)
        for (const on of ['\n', ' '])
          for (let p = D.k.indexOf(on + b); p >= 0; p = D.k.indexOf(on + b, p + 1)) {
            let z = p + 1 + b.length;
            while (D.k[z] !== ' ' && D.k[z] !== '\n') z++;
            if ((b !== x && z > p + 1 + b.length) || yvUy(x, D.k.slice(p + 1, z).replace(/[^a-z0-9]/g, ''), son) * a < 0.5) continue;
            const i = yaSira(D, p + 1);
            if (T[D.tur[i]]) M.set(i, M.get(i) | (1 << j));
          }
    }
  });
  const R_ = [];
  for (const [i, m] of M) {
    const ll = [D.la[i] / 1e5, D.lo[i] / 1e5];
    let k = m | TS[D.tur[i]],
      y = null;
    if (k !== hep) {
      y = D.yp ? yaIlce(D, i) : ilceYakin(ll);
      if (!y) continue;
      const ic = yvSoz(y.ad);
      S.forEach((s, j) => {
        if (!(k & (1 << j)) && (s.ilq[y.pk] >= 60 || ic.some(w => yvUyum(s, w) >= 0.6))) k |= 1 << j;
      });
      if (k !== hep) continue;
    }
    const A = yvSoz(yaSade(D, i)),
      Q = A.map(w => Math.max(...S.map(s => yvUyum(s, w)))),
      hf = A.map(w => (YA_YERS.has(w) ? 0.2 : 1)),
      kp = Q.reduce((a, q, j) => a + q * hf[j], 0) / hf.reduce((a, b) => a + b, 0);
    let u = 0;
    S.forEach((s, j) => (u += m & (1 << j) ? Math.max(...A.map(w => yvUyum(s, w))) : 0.8));
    const uz = yvUzak(c, ll, cos),
      // yer sözü o ilin, ilçenin adıysa uzaklık az sayılır; tür yazıldıysa ("orduevi", "jandarma") o adı taşıyan mahalle, köy sona kalır
      pay = (y ? 2 + 0.35 * yvUzPay(uz) : yvUzPay(uz)) + (X.turu && !(kp > 0.95 && /^y[12]$/.test(D.turler[D.tur[i]])) ? 35 : 0);
    R_.push({ i, ll, p: (100 * u) / S.length + 22 * kp + (S.length < 2 || yvUyum(S[0], A[0]) ? 6 : 0) + T[D.tur[i]][0] - pay, uz });
  }
  return R_.sort((a, b) => b.p - a.p)
    .slice(0, 24)
    .map(r => ({ p: r.p, ll: r.ll, k: Object.assign(yaSonuc(D, r.i), { uz: Math.round(r.uz) }) }));
}
// Yalnız bu dizinde arar (yer verisi okunamadığında); en çok 12 sonuç: tam ad > baştan > kelime başı > içinde; eşitlikte büyük yerleşim ve bakılan yere yakın olan önce.
// Ek almış söz ("Ankara'ya", "Nizip'teki", kesmesiz "ankaraya") ekinden ayrılır. kok: eki ayrılmış yeniden arama
async function yaDizinAra(q, kok) {
  const D = await yaDizin(),
    k = araKucuk(q)
      .replace(/['’`´]\p{L}{1,6}(?=\s|$)/gu, '')
      .replace(/[^\p{L}\p{N}.\-]+/gu, ' ')
      .trim();
  if (k.length < 2) return [];
  const c = yaMerkez() || [39, 35],
    cos = Math.cos((c[0] * Math.PI) / 180),
    uz = i => (D.la[i] / 1e5 - c[0]) ** 2 + ((D.lo[i] / 1e5 - c[1]) * cos) ** 2,
    turP = D.turler.map(t => (t[0] === 'y' ? +t[1] : 6)),
    puan = (i, s) => s * 1e6 + turP[D.tur[i]] * 1e4 + Math.min(9999, Math.sqrt(uz(i)) * 100),
    S = [],
    var_ = new Set(),
    ekle = (i, s) => {
      if (var_.has(i)) return;
      var_.add(i);
      S.push([puan(i, s), i]);
    };
  const W0 = k.split(' '),
    W = W0.filter(w => !YA_BOS.has(w)),
    soz = W.join(' ') || k;
  // yalnız tür adı ("benzinlik", "en yakın hastane"): bakılan yere en yakınlar; yazılmaktaysa ("hast") önce en yakın dördü, sonra adlar
  const yakin = (T, n) => {
    const tn = new Set(T.map(t => D.turler.indexOf(t))),
      L_ = [];
    for (let i = 0; i < D.n; i++) if (tn.has(D.tur[i])) L_.push([uz(i), i]);
    return L_.sort((a, b) => a[0] - b[0])
      .slice(0, n)
      .map(x => x[1]);
  };
  const T0 = yaEsTur(soz),
    T1 = T0 || yaEsTur(soz, true),
    on = T1 && T1[0][0] !== 'y' ? yakin(T1, T0 ? 12 : 4) : [];
  if (T0 && on.length) return on.map(i => yaSonuc(D, i));
  // sözün tamamı adda geçiyor
  for (let p = D.k.indexOf(soz); p >= 0;) {
    const i = yaSira(D, p),
      a = D.kO[i],
      z = D.kO[i + 1] - 1;
    const s = p === a ? (p + soz.length === z ? 0 : 1) : D.k[p - 1] === ' ' ? 2 : 3;
    if (s < 3 || soz.length > 3) ekle(i, s);
    p = D.k.indexOf(soz, z);
  }
  // birkaç kelime: her biri adda, türde, ilçede ya da ilde. uyum: i. kaydın sırası (küçük olan önce), uymuyorsa 0
  const T =
    W.length > 1
      ? W.map(w => ({
          w,
          tur: new Set((yaEsTur(w) || []).map(t => D.turler.indexOf(t))),
          yk: new Set(D.ykler.map((y, j) => (y && araKucuk(y).startsWith(w) ? j : -1)).filter(j => j > 0)),
          il: w.length > 2 ? ilceListe().filter(x => x.il && (araKucuk(x.ad).startsWith(w) || araKucuk(x.ad) === YA_KISA[w])) : []
        }))
      : [];
  const uyum = i => {
    const s = yaSade(D, i);
    let u = 3,
      kendi = 0,
      il = null;
    for (const t of T) {
      const j = s.indexOf(t.w);
      if (j >= 0) {
        kendi++;
        if (j && s[j - 1] !== ' ') u += 1;
      } else if (t.tur.has(D.tur[i])) {
        kendi++;
        u += 0.5;
      } else if (t.yk.has(D.yk[i])) u += 0.7;
      else if (t.il.length) {
        (il = il || []).push(t);
        u += 1;
      } else return 0;
    }
    if (!kendi) return 0;
    if (il) {
      const la = D.la[i] / 1e5,
        lo = D.lo[i] / 1e5;
      // önce kabaca: il merkezine 2,4 dereceden uzak yer o ilde olamaz
      if (!il.every(t => t.il.some(x => Math.abs(x.la - la) < 2.4 && Math.abs(x.lo - lo) < 2.4))) return 0;
      const y = ilceYakin([la, lo]);
      if (!y || !il.every(t => t.il.some(x => x.pk === y.pk))) return 0;
    }
    return u;
  };
  if (T.length && S.length < 12)
    for (let i = 0; i < D.n; i++) {
      const u = uyum(i);
      if (u) ekle(i, u);
    }
  // adı tam bu olan yerler (yalnız: süzgeç) verilen sırayla eklenir
  const tamAd = (ad_, s, yalniz) => {
    const a = '\n' + ad_ + '\n';
    for (let p = D.k.indexOf(a); p >= 0; p = D.k.indexOf(a, p + 1)) {
      const i = yaSira(D, p + 1);
      if (yalniz && !yalniz(i)) continue;
      var_.delete(i);
      ekle(i, s);
    }
  };
  // il ve ilçe birlikte ("Balıkesir Edremit", "Edremit Balıkesir"): ilçenin kendisi, adı bu sözlerle başlayan okuldan önce (v259)
  if (T.length && T.length < 5)
    W.forEach((_, a) => {
      for (let b = a + 1; b <= W.length; b++) if (b - a < W.length) tamAd(W.slice(a, b).join(' '), 0.5, i => turP[D.tur[i]] < 3 && uyum(i));
    });
  // kısa söylenen il: şehrin kendisi en üstte
  if (YA_KISA[soz]) tamAd(YA_KISA[soz], -1);
  // ek almış il, ilçe ("mersinde"): adı böyle başlayan köylerden önce
  const kisalar = kok
    ? []
    : [/(\p{L}{3,}?)(?:y[ae]|[dt][ae]n?|[ae])(?=\s|$)/gu, /(\p{L}{3,}?)(?:n[dt][ae]n?|n[ae])(?=\s|$)/gu]
        .map(r => soz.replace(r, '$1'))
        .filter((x, i, L_) => x !== soz && L_.indexOf(x) === i);
  const ham = String(q).toLocaleLowerCase('tr-TR');
  kisalar.forEach(x => {
    tamAd(x, 0.5, i => /^y[12]$/.test(D.turler[D.tur[i]])); // v259: ilçenin türü y2'dir, bu söz onlara hiç uymuyordu
    // "Muşa": harfi harfine uyan il, sade yazıda aynı görünen mahalleden (Musa) önce
    tamAd(x, -0.5, i => D.turler[D.tur[i]] === 'y1' && ham.startsWith(yaSonuc(D, i).ad.toLocaleLowerCase('tr-TR')));
  });
  if (!S.length && !on.length && soz.length > 3) {
    for (const x of kisalar) {
      const L_ = await yaDizinAra(x, true);
      if (L_.length) return L_;
    }
    return kok ? [] : yaBenzer(D, soz, uz).map(i => yaSonuc(D, i));
  }
  S.sort((a, b) => a[0] - b[0]);
  return [...new Set(on.concat(S.map(x => x[1])))].slice(0, 12).map(i => yaSonuc(D, i));
}
// Yazım yanlışı: adın başı yazılanla en çok 1–2 harf farklı olan kayıtlar ("kizilcahmam" → Kızılcahamam); büyük yerleşim ve yakın olan önce
function yaBenzer(D, k, uz) {
  const U = [];
  for (let i = 0; i + 3 <= k.length; i++) U.push(k.slice(i, i + 3));
  const en = k.length < 6 ? 1 : 2,
    say = new Map();
  // üç harflik parçalardan en az üçte birini taşıyan kayıtlar adaydır
  for (const t of new Set(U))
    for (let p = D.k.indexOf(t); p >= 0;) {
      const i = yaSira(D, p);
      say.set(i, (say.get(i) || 0) + 1);
      p = D.k.indexOf(t, D.kO[i + 1] - 1);
    }
  const A = [];
  for (const [i, n] of say) {
    if (n < Math.max(1, Math.floor(U.length / 3))) continue;
    const f = yaFark(k, yaSade(D, i).slice(0, k.length + en));
    if (f <= en) {
      const t = D.turler[D.tur[i]];
      A.push([f * 1e4 + (t[0] === 'y' ? +t[1] : 6) * 100 + Math.min(99, Math.sqrt(uz(i))), i]);
    }
  }
  return A.sort((a, b) => a[0] - b[0])
    .slice(0, 8)
    .map(x => x[1]);
}
// Yazılan söz ile adın başı arasındaki en az harf farkı (adın sözden sonraki harfleri sayılmaz)
function yaFark(a, b) {
  let o = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const s = [i];
    for (let j = 1; j <= b.length; j++) s[j] = Math.min(o[j] + 1, s[j - 1] + 1, o[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    o = s;
  }
  return Math.min(...o);
}
// Dizinde bir noktaya en yakın yerleşim (şehir, ilçe, köy, mahalle, mezra) km içinde; yoksa ''
async function yaYakinYer(ll, km) {
  const D = await yaDizin(),
    en = km * 1000,
    cos = Math.cos((ll[0] * Math.PI) / 180),
    yer = D.turler.map(t => t[0] === 'y' && t !== 'y7'),
    la0 = ll[0] * 1e5,
    lo0 = ll[1] * 1e5,
    pay = en / 1.1132;
  let enI = -1,
    enD = en * en;
  for (let i = 0; i < D.n; i++) {
    if (!yer[D.tur[i]]) continue;
    const y = D.la[i] - la0;
    if (y > pay || y < -pay) continue;
    const dy = y * 1.1132,
      dx = (D.lo[i] - lo0) * 1.1132 * cos,
      d = dx * dx + dy * dy;
    if (d < enD) {
      enD = d;
      enI = i;
    }
  }
  return enI < 0 ? '' : yerAdKisa(yaKayit(D, enI).ad);
}
/* Yazılan koordinat: ondalık ("39.92, 32.85", "39,92 32,85", "39,92077° K, 32,85411° D"), derece-dakika (39° 55.246' K 32° 51.247' D),
   derece-dakika-saniye (39°55′12″K 32°51′15″D), MGRS (dilimli
   "36S VK 12345 67890" ya da dilimsiz "VK 1234 6789": Türkiye'deki dilimlerden bakılan yere en yakını), UTM ("36S 512345 4123456"),
   harita bağlantısı (…?q=39.9,32.8 · …/@39.9,32.8,15z; Yandex'te sıra boylam,enlem). Tümü okunamayan yazı koordinat sayılmaz: yanlış
   yere sessizce götürmesin. Dönüş: {ll, ad, alt} ya da null */
function koordOku(q) {
  const s = String(q || '').trim(),
    tamam = (la, lo, mgrs) => {
      if (!(la > -80 && la < 84 && lo >= -180 && lo <= 180)) return null;
      const ll = [+la.toFixed(6), +lo.toFixed(6)],
        on = ll[0].toFixed(5) + ', ' + ll[1].toFixed(5),
        mg = mgrsDen(ll[0], ll[1], 5);
      // yazıldığı biçim ad olur, öbürü alt satıra geçer
      return { ll, ad: mgrs ? mg : on, alt: [mgrs ? on : mg, ilceTam(ll, 60000)].filter(Boolean).join(' · ') };
    };
  if (s.length < 5) return null;
  const pay = /Konum: (-?\d{1,2}\.\d{5}), (-?\d{1,3}\.\d{5})(?!\d)/.exec(s); // uygulamadan paylaşılan yol tarifi yazısı (510 ytPaylas)
  if (pay) return tamam(+pay[1], +pay[2]);
  // Google bağlantısında yerin kendisi (!3d…!4d…), haritanın ortasından (@…) önce gelir
  let m =
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/.exec(s) ||
    /(?:[?&](?:q|ll|pt|query|destination|daddr)=|@|geo:|loc:)\s*(-?\d{1,3}\.\d+)\s*(?:,|%2C)\s*(-?\d{1,3}\.\d+)/i.exec(s);
  if (m) return /yandex\./i.test(s) && !/[?&]q=/i.test(m[0]) ? tamam(+m[2], +m[1]) : tamam(+m[1], +m[2]);
  // MGRS
  const b = s
    .toLocaleUpperCase('en')
    .replace(/İ/g, 'I')
    .replace(/[^A-Z0-9]/g, '');
  m = /^(\d{1,2}[C-HJ-NP-X])?([A-HJ-NP-Z][A-HJ-NP-V])(\d{4,10})$/.exec(b);
  if (m && m[3].length % 2 === 0) {
    const h = m[3].length / 2,
      kat = 10 ** (5 - h),
      e = +m[3].slice(0, h) * kat + kat / 2,
      n = +m[3].slice(h) * kat + kat / 2,
      c = haritaMerkez() || [39, 35];
    const L_ = (m[1] ? [m[1]] : ['35S', '35T', '36S', '36T', '37S', '37T', '38S', '38T']).map(d => mgrsCoz(d, m[2], e, n)).filter(Boolean);
    if (!L_.length) return null;
    L_.sort((x, y) => hav(c, x) - hav(c, y));
    return tamam(L_[0][0], L_[0][1], true);
  }
  // UTM
  m = /^(\d{1,2})\s*([C-HJ-NP-X])\s+(\d{6})(?:\.\d+)?\s*[DE]?\s*[·,]?\s*(\d{6,7})(?:\.\d+)?\s*[KN]?$/i.exec(s);
  if (m) {
    const x = utmTers(+m[1], +m[3], +m[4], m[2].toUpperCase() >= 'N');
    return tamam(x[0], x[1]);
  }
  // derece, isteğe bağlı dakika ve saniye (hepsi ondalıklı olabilir)
  const DMS =
      /(\d{1,3}(?:[.,]\d+)?)\s*°\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*(?:['′’](?!['′’]))\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*(?:["″”]|''|′′|’’)\s*)?([KNGSDEBW])?/gi,
    P = [...s.matchAll(DMS)];
  if (P.length) {
    if (P.length !== 2 || /\d/.test(s.replace(DMS, ' '))) return null;
    const say = v => +String(v || 0).replace(',', '.'),
      d = P.map(x => (say(x[1]) + say(x[2]) / 60 + say(x[3]) / 3600) * (/[GSBW]/i.test(x[4] || '') ? -1 : 1));
    // önce boylam yazılmışsa (…D …K) yer değiştirir
    return /[DEBW]/i.test(P[0][4] || '') && /[KNGS]/i.test(P[1][4] || '') ? tamam(d[1], d[0]) : tamam(d[0], d[1]);
  }
  // ondalık: virgül ondalık ayırıcıysa sayılar boşlukla ayrılır
  m = /^[NK]?\s*(-?\d{1,2}[.,]\d{2,})\s*[°NK]?\s*[,;/ ]\s*[ED]?\s*(-?\d{1,3}[.,]\d{2,})\s*[°ED]?$/i.exec(s);
  if (m) return tamam(+m[1].replace(',', '.'), +m[2].replace(',', '.'));
  return null;
}
// MGRS parçalarından enlem/boylam: dilim ("36S"), 100 km kare harfleri, karedeki doğu ve kuzey (metre); kare o dilimde yoksa null
function mgrsCoz(dilim, kare, e, n) {
  const zon = parseInt(dilim),
    bant = MG_BANT.indexOf(dilim.slice(-1)),
    set = ((zon - 1) % 6) + 1,
    x = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'][(set - 1) % 3].indexOf(kare[0]),
    y = 'ABCDEFGHJKLMNPQRSTUV'.indexOf(kare[1]);
  if (zon < 1 || zon > 60 || bant < 0 || x < 0 || y < 0) return null;
  const E = (x + 1) * 100000 + e,
    N0 = ((y - (set % 2 === 0 ? 5 : 0) + 20) % 20) * 100000 + n,
    en0 = bant * 8 - 80;
  for (let t = 0; t < 5; t++) {
    const ll = utmTers(zon, E, N0 + t * 2000000, bant >= 10);
    // kare bandın sınırını aşabilir: yarım derece pay
    if (ll[0] >= en0 - 0.5 && ll[0] <= en0 + 8.5 && Math.abs(ll[1] - ((zon - 1) * 6 - 177)) < 3.6) return ll;
  }
  return null;
}
