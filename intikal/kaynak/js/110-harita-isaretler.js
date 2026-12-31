/* ===== Haritadaki işaretler: trafik ışıkları, kameralar, HGS geçişleri ve gişeler, karakollar, yolda bildirilenler (v253) =====
   Kullanıcının isteği: ışık, radar ve polis haritada Google Maps ve Yandex'teki gibi kendiliğinden görünsün. Önceden yalnız planlanan yolun
   120 m içindekiler çizilirdi ve sunucudan istenirdi: güvenli modda, internetsizken ve başka yoldan gidince hiçbiri görünmüyordu.
   Bütün Türkiye'nin listesi artık uygulamanın kendi dosyasındadır (harita-tr/isaret-2612b.json.gz, ≈60 KB; OpenStreetMap'ten): bir kez iner,
   internetsiz de durur, konum hiçbir yere gitmez. Yolda bildirilenler (270; polis kontrolü, radar, kaza, yol çalışması…) konvoyun
   mesajlarından okunur ve süresi dolunca kalkar. Kameraya, gişeye ve bildirilenlere yaklaşırken uyarılır: güzergahta güzergah boyunca, başka
   yolda önümüzdeki yol (026) boyunca ölçülür.
   v261, kullanıcının isteği: "kameraların radar mı HGS mi ne olduğunu detaylandır, sesleri de ona göre ekle; güzergah dışındakiler beni
   ilgilendirmiyor". Her kameranın türü (ISR_KAM) haritada, kartta ve seste kendi adıyla söylenir; hız koridorunda ortalama hız ölçülür
   (isrKoridor); intikal kendi yolunda yürürken yalnız o yolun işaretleri çizilir. */
/* Kamera türleri, listedeki numarasıyla: [kısa ad (haritada, panelde), kartın başlığı, açıklama, yaklaşınca söylenecek söz ('' = söylenmez), simge] */
const ISR_KAM = [
  ['Radar', 'Radar', 'Sabit hız kamerası', 'radar ileride', 'radar-kamera'],
  ['Hız koridoru', 'Ortalama hız koridoru', 'Hız koridorunun başı', 'ileride ortalama hız koridoru başlıyor', 'koridor'],
  ['Koridor sonu', 'Hız koridorunun sonu', 'Ortalama hız ölçümü burada biter', '', 'koridor'],
  ['Ortalama hız', 'Ortalama hız kamerası', 'İki kamera arasındaki ortalama hızı ölçer', 'ileride ortalama hız kamerası var', 'koridor'],
  ['Kırmızı ışık', 'Kırmızı ışık kamerası', 'Kırmızı ışıkta geçeni çeker', 'ileride kırmızı ışık kamerası var', 'trafik-isigi'],
  ['Gezici radar', 'Gezici radar noktası', 'Radar burada her zaman durmaz', 'ileride gezici radar noktası var', 'radar-kamera'],
  ['HGS', 'HGS geçişi', 'Durmadan geçilen ücretli geçiş', 'ileride HGS geçişi var', 'hgs'],
  ['Gişe', 'Gişe', 'Ücretli geçiş (HGS)', 'ileride gişe var', 'gise']
];
// Hız ölçen kamera mı; ücretli geçiş mi
const isrHizMi = x => x.tur < 4 || x.tur === 5,
  isrUcretMi = x => x.tur > 5;
const ISR = {
  /* 0,1°'lik bölge → [ışıklar [e, b, …], kameralar [e, b, tür, sınır, yön, ad, yol, …], karakollar [e, b, ad, …]]; e, b: bölgenin köşesinden
     0,00001°. Sınır 0 = bilinmiyor, eksi = sınıflara göre (dosyanın s listesi); yön: çektiği aracın gidiş yönü (derece), −1 = bilinmiyor,
     360'ın katı eklenmişse o kadar metrelik dar pay; ad, yol: dosyanın a listesindeki sıra */
  v: null,
  kamT: [], // bütün kameralar ve karakollar düz liste: {ll, tur, m, s, y, ad, yol, uz} ve {ll, ad}
  karT: [],
  korT: [], // hız koridorları: {b, s: başındaki ve sonundaki kamera, uz: boyu (m)}
  imza: '', // güzergahtakiler bu güzergah için ayrıldı
  isik: [], // güzergahtakiler: {ll, d: güzergahtaki yeri (m)}
  kam: [],
  kar: [], // güzergahın yakınındaki karakollar
  k: null, // içinde bulunulan koridor (isrKoridor)
  bild: [], // yolda bildirilenler: {id, ll, t, no, kim, d?}
  ly: L.layerGroup().addTo(map),
  m: new Map(),
  uyari: new Map(), // işaret → son uyarının saati
  t: 0,
  zt: 0,
  dene: 0
};
/* "Yolda bildir" türleri haritada: BD_TUR sırası → [kaç saat görünür, simge, ton, ad, uzaktan yaklaşana söylenecek söz] */
const ISR_BILD = {
  9: [1.5, 'araba', 'uyari', 'Yoğun trafik', 'ileride trafik yoğun'],
  10: [3, 'siren', 'tehlike', 'Kaza', 'ileride kaza bildirildi'],
  11: [24, 'insaat', 'uyari', 'Yol çalışması', 'ileride yol çalışması bildirildi'],
  12: [12, 'yasak', 'tehlike', 'Yol kapalı', 'ileride yolun kapalı olduğu bildirildi'],
  13: [2, 'kalkan', 'bilgi', 'Polis kontrolü', 'ileride polis kontrolü bildirildi'],
  14: [2, 'sis', 'uyari', 'Görüş kötü', 'ileride görüşün kötü olduğu bildirildi'],
  15: [6, 'kar', 'uyari', 'Buzlu yol', 'ileride yolun buzlu olduğu bildirildi'],
  16: [1, 'pati', 'uyari', 'Yolda hayvan', 'ileride yolda hayvan bildirildi'],
  18: [2, 'radar-kamera', 'tehlike', 'Radar', 'radar ileride']
};
// Bir konumun 0,1° bölge anahtarı
const karoK = (a, o) => Math.floor(a * 10) + '_' + Math.floor(o * 10);
// Listeyi açar (açılıştan 5 sn sonra); inemezse 1, 2, 4… en çok 10 dakika sonra yeniden dener
async function isrYukle() {
  try {
    const { k, a: A = [], s: S = [], h: H = [] } = JSON.parse(new TextDecoder().decode(await yaGz('isaret-2612b.json.gz'))),
      Y = new Map();
    for (const z in k) {
      const [a, o] = isrKose(z),
        [, r = [], p = []] = k[z];
      for (let i = 0; i < r.length; i += 7) {
        const [e, b, tur, m, y, ad_, yol] = r.slice(i, i + 7),
          x = {
            ll: [a + e / 1e5, o + b / 1e5],
            tur,
            m: Math.max(0, m),
            s: S[-m - 1],
            y: y < 0 ? null : y % 360,
            pay: Math.floor(y / 360) || 35, // yanında aynı yöne giden başka yol varsa dar (metre)
            ad: A[ad_] || '',
            yol: A[yol] || ''
          };
        ISR.kamT.push(x);
        Y.set(Math.round(x.ll[0] * 1e5) + '_' + Math.round(x.ll[1] * 1e5), x);
      }
      for (let i = 0; i < p.length; i += 3) ISR.karT.push({ ll: [a + p[i] / 1e5, o + p[i + 1] / 1e5], ad: p[i + 2] });
    }
    for (const [be, bb, se, sb, uz] of H) {
      const b = Y.get(be + '_' + bb),
        s = Y.get(se + '_' + sb);
      if (!b || !s) continue;
      b.uz = uz;
      ISR.korT.push({ b, s, uz });
    }
    ISR.v = k;
    try {
      localStorage.removeItem('it_karo1'); // eski sürümün sunucudan alınan bölgeleri
    } catch (_) {}
    isrBildOku();
    isrCiz();
    yolBilgiYaz();
  } catch (_) {
    setTimeout(isrYukle, Math.min(600000, 60000 * 2 ** ISR.dene++));
  }
}
const isrKose = z => z.split('_').map(x => x / 10);
// Bölgedeki ışıklar: [[enlem, boylam], …]
function isrIsiklar(z) {
  const h = ISR.v[z],
    L_ = [];
  if (h) {
    const [a, o] = isrKose(z);
    for (let i = 0; i < h[0].length; i += 2) L_.push([a + h[0][i] / 1e5, o + h[0][i + 1] / 1e5]);
  }
  return L_;
}
/* Kameranın bu araca uyguladığı sınır (km/sa), 0 = bilinmiyor. Listede sınıf sınırları varsa [otomobil, otobüs, kamyon, kamyonet, minibüs]
   onlardan; yalnız otomobilinki yazıyorsa o yol tipinin sınıf sınırıyla (640 SIVIL_HIZ) karşılaştırılır: 110'luk yolda otobüsünki 90'dır */
function isrSinir(x) {
  const t = (aracim() || {}).tip || '',
    sn = aracSinif(t, ''),
    k = /minib/i.test(t) ? 4 : sn === 'otobus' ? 1 : /^(kamyonet|panelvan|ambulans)$/.test(sn) ? 3 : !sn || /binek|hafif/.test(sn) ? 0 : 2;
  if (x.s) return x.s[k] || x.s[0];
  if (!x.m || !k) return x.m || 0;
  const tip = SIVIL_HIZ.Otomobil.findIndex(h => h >= Math.min(x.m, 120)),
    sinif = ['', 'Minibüs/Otobüs', 'Kamyon', sn === 'kamyonet' ? 'Kamyonet' : 'Panelvan', 'Minibüs/Otobüs'][k];
  return Math.min(x.m, SIVIL_HIZ[sinif][tip]);
}
// m metre ilerideki kameranın yazılan ve söylenen sınırı: hız koridorunun içindeki radarda koridorunki daha düşükse o geçerlidir (v262)
function isrSinirOnde({ tur, x }, m) {
  const s = tur === 'kam' && isrHizMi(x) && isrSinir(x),
    K = ISR.k;
  return s && K && m < K.x.uz - K.m + 100 ? Math.min(s, isrSinir(K.x.b) || s) : s;
}
/* Kamera gidilen yakanın mı? a → b: yolun o parçası, gidiş yönünde; off: yola uzaklığı. Çektiği yön biliniyorsa ona bakılır. Bilinmiyorsa:
   listedeki radarların %95'i yolunun 10 m içindedir; bölünmüş yolda karşı yakanın yolu ise solda, 10-27 m ötededir (telefondaki yol ağıyla
   ölçüldü). v258'e dek iki yanda 60 m içindeki her radar söyleniyordu: karşı yakadaki de, yan yoldaki de. Gişeler bütün yola yayılır. Çıkış
   rampasındaki gişe, yanından otoyolla geçene söylenmez: payı listede dardır */
function isrBuYaka(x, a, b, off) {
  if (x.y != null) return off <= x.pay && Math.abs(aciFark(x.y, aracYon(a, b))) < 60;
  if (x.tur === 7) return off <= 60;
  const sol = (b[1] - a[1]) * (x.ll[0] - a[0]) - (b[0] - a[0]) * (x.ll[1] - a[1]) > 0;
  return off <= (sol ? 12 : 30);
}
// Yol tarifi yürüyor mu (510). Gövdenin sınıfından okunur: bu işlevler açılışta, 510 daha okunmadan da çağrılabilir
const isrTarif = () => document.body.classList.contains('ytYolda');
// Bu telefon konvoya katılmış araçsa kendi yeri (512 ygBen: güzergahın yolunda değilse null); değilse undefined. Açılışta 480 daha okunmamıştır
function isrArac() {
  try {
    if (watchId == null && AR.w != null) return ygBen();
  } catch (_) {}
}
/* Gidilen yol { G: çizgi, C: metreler, a: aracın yeri, on: araç onun üstünde mi, im: imza }: yürüyen yol tarifininki (v262), yoksa intikalin
   güzergahı; konvoydaki araç onun üstünde kendi yerindedir (v264: önündeki konvoyun önündeki radarı görüyordu) */
function isrYol() {
  const r = isrTarif() && YT.R[YT.sec];
  if (r && r.C) return { G: r.g, C: r.C, a: YT.yer, on: YT.yolda, im: ['yt', r.g[0], r.g.length, Math.round(r.d)].join('|') };
  const ar = isrArac();
  return {
    G: (ROUTE || {}).src === 'düz' ? [] : R,
    C: CUM,
    a: ar ? ar.p : prog,
    on: R.length > 1 && (ar === undefined ? !offRoute && !CS.yanYol : !!ar),
    im: [yon, R.length, Math.round(CUM[CUM.length - 1] || 0), (ROUTE || {}).src].join('|')
  };
}
/* Gidilen yolun üstündeki ışık, kamera ve bildirilenleri yoldaki yerleriyle ayırır (yol ya da bildirilenler değişince). Aynı yoldan dönen
   güzergahta işaret gidişte de dönüşte de sayılır */
function isrGuzergah() {
  const { G, C, a: yerim, im } = isrYol(),
    imza = im + '|' + ISR.bild.map(b => b.id);
  if (!ISR.v || ISR.imza === imza) return;
  ISR.imza = imza;
  ISR.isik = [];
  ISR.kam = [];
  ISR.kar = [];
  ISR.bild.forEach(b => (b.d = null));
  if (G.length > 1) {
    // çizginin geçtiği 0,002°'lik kareler → oradaki parçalar [ilk, son, ilk, son…]
    const Q = new Map(),
      B = new Set(),
      no = (a, o) => Math.floor(a * 500) * 1e5 + Math.floor(o * 500);
    for (let i = 0; i + 1 < G.length; i++) {
      const da = G[i + 1][0] - G[i][0],
        db = G[i + 1][1] - G[i][1],
        n = Math.max(1, Math.ceil(Math.max(Math.abs(da), Math.abs(db)) / 0.002));
      for (let j = 0; j <= n; j++) {
        const a = G[i][0] + (da * j) / n,
          o = G[i][1] + (db * j) / n,
          q = Q.get(no(a, o));
        if (!q) {
          Q.set(no(a, o), [i, i]);
          // bölge sınırından giden yolda, sınırın öbür yanında kalan işaret de bulunur (v259)
          for (const s of [-0.002, 0.002]) for (const t of [-0.002, 0.002]) B.add(karoK(a + s, o + t));
        } else if (C[i] - C[q[q.length - 1]] < 500) q[q.length - 1] = i;
        else q.push(i, i);
      }
    }
    // işaretin güzergahtaki yerleri: en çok esik metre uzağından her geçiş için bir yer; kam: kameranın kendisi, yalnız gidilen yakadaysa
    const yer = (ll, esik, kam) => {
      const A = [],
        D = [];
      for (let a = -1; a < 2; a++)
        for (let o = -1; o < 2; o++) {
          const q = Q.get(no(ll[0] + a * 0.002, ll[1] + o * 0.002)) || [];
          for (let i = 0; i < q.length; i += 2) A.push([q[i], q[i + 1]]);
        }
      A.sort((x, y) => x[0] - y[0]);
      for (let i = 0; i < A.length; i++) {
        let [b, s] = A[i];
        while (i + 1 < A.length && C[A[i + 1][0]] - C[s] < 500) s = Math.max(s, A[++i][1]);
        const r = yolOnuBul({ P: G.slice(b, s + 2), C: C.slice(b, s + 2) }, ll);
        if (r.off <= esik && (!kam || isrBuYaka(kam, G[b + r.i], G[b + r.i + 1], r.off))) D.push(r.d);
      }
      return D;
    };
    for (const z of B) for (const ll of isrIsiklar(z)) for (const d of yer(ll, 45)) ISR.isik.push({ ll, d });
    for (const x of ISR.kamT) if (B.has(karoK(...x.ll))) for (const d of yer(x.ll, 60, x)) ISR.kam.push({ ...x, d });
    for (const x of ISR.karT) if (B.has(karoK(...x.ll)) && yolOnuBul({ P: G, C }, x.ll).off < 1000) ISR.kar.push(x);
    for (const b of ISR.bild) if (B.has(karoK(b.ll[0], b.ll[1]))) b.d = yer(b.ll, 80).find(d => d > yerim - 200) ?? null;
    // bir kavşağın ışıkları ve yan yana yazılmış aynı tür kamera tek sayılır
    const tekle = (L_, aralik) =>
      L_.sort((a, b) => a.d - b.d || isrSinir(b) - isrSinir(a)).filter(
        (x, i) => !L_.slice(Math.max(0, i - 6), i).some(y => y.tur === x.tur && x.d - y.d <= aralik)
      );
    ISR.isik = tekle(ISR.isik, 60);
    ISR.kam = tekle(ISR.kam, 100);
  }
  isrCizSonra(0);
}

// ---- yolda bildirilenler (270) ----
// Bildirimin bugünkü yaşı: "12 dk önce", "2 sa 5 dk önce" (haritadaki etikette kısa: "2 sa önce")
const isrYas = (t, kisa) => {
  const dk = Math.max(0, Math.round((Date.now() - t) / 60000));
  return dk < 1
    ? 'az önce'
    : (dk < 60 ? dk + ' dk' : Math.floor(dk / 60) + ' sa' + (!kisa && dk % 60 ? ' ' + (dk % 60) + ' dk' : '')) + ' önce';
};
/* Konvoyun genel mesajlarındaki "Yolda bildir" iletilerini (270 bdMetin: simge, TÜR, – bildiren, saat, konum) okur; süresi dolmamışları ve
   aynı yerde aynı türün yalnız en yenisini alır. Mesaj listesi yenilenince (190) ve dakikada bir çağrılır */
function isrBildOku() {
  const S = Date.now(),
    L_ = [];
  for (const m of MS.L || []) {
    if (!m || m.ozel || m.to || typeof m.txt !== 'string' || !(S - m.t < 25 * 3600e3)) continue;
    for (const no in ISR_BILD) {
      const [simge, ad_] = BD_TUR[no],
        ll = m.txt.startsWith(simge + ' ' + ad_.toLocaleUpperCase('tr')) ? konumMesajLL(m.txt) : null;
      if (!ll) continue;
      // bağlantı gelince geç giden iletide bildirildiği saat geçerlidir
      const s = /gecikmeli iletildi/.test(m.txt) && /saat (\d\d)[.:](\d\d)/.exec(m.txt);
      let t = m.t;
      if (s) {
        t = new Date(m.t).setHours(+s[1], +s[2], 0, 0);
        if (t > m.t + 60000) t -= 864e5;
      }
      if (S - t < ISR_BILD[no][0] * 3600e3)
        L_.push({
          id: m.id,
          ll,
          t,
          no,
          kim: (/ – (.+?) · saat /.exec(m.txt) || [])[1] || adDuzelt((m.kim || {}).ad || ''),
          ben: msjBenim(m, kimBilgi().c)
        });
      break;
    }
  }
  L_.sort((a, b) => b.t - a.t);
  const B = L_.filter((x, i) => !L_.slice(0, i).some(y => y.no === x.no && hav(x.ll, y.ll) < 400)).slice(0, 40),
    imza = B.map(b => b.id).join();
  if (imza === ISR.bildImza) return;
  ISR.bildImza = imza;
  ISR.bild = B;
  isrGuzergah();
  isrCizSonra(0);
}

// ---- çizim ----
/* İşaretin resmi; ad ve yaş yalnız yakından görünür (css/40). Hız ölçen kamera sınır levhasıdır (sınırı bilinmiyorsa içinde kamerası), köşesinde
   türünün simgesi durur */
function isrResim(tur, x) {
  if (tur === 'isik') return '<svg><use href="#t-isik"/></svg>';
  if (tur === 'kam') {
    const [ad_, , , , simge] = ISR_KAM[x.tur],
      m = isrHizMi(x) ? isrSinir(x) : 0,
      ici = x.tur === 6 ? 'HGS' : x.tur === 2 ? '' : m || ik(simge);
    return (
      '<b class="t' +
      x.tur +
      '">' +
      ici +
      '</b>' +
      (m && x.tur !== 2 ? '<i>' + ik(simge) + '</i>' : '') +
      '<span>' +
      esc(isrUcretMi(x) && x.ad ? yerAdKisa(x.ad) : ici === ad_ ? '' : ad_) + // "HGS" levhasının altına bir daha "HGS" yazılmaz
      '</span>'
    );
  }
  if (tur === 'polis')
    return '<svg><use href="#t-' + (/jandarma/i.test(x.ad) ? 'jandarma' : 'polis') + '"/></svg><span>' + esc(yerAdKisa(x.ad)) + '</span>';
  const [, simge, ton] = ISR_BILD[x.no];
  return '<b class="' + ton + '">' + ik(simge) + '</b><span></span>';
}
// Dokununca açılan kart (470)
function isrDetay(tur, x) {
  if (tur === 'polis') return poiDetay({ ll: x.ll, tur: 'police', ad: x.ad });
  const b = tur === 'bild' && ISR_BILD[x.no],
    K = tur === 'kam' && ISR_KAM[x.tur],
    m = K && isrHizMi(x) ? isrSinir(x) : 0;
  poiDetay({
    ll: x.ll,
    tur: 'yer',
    yalin: 1,
    ad: b ? b[3] : (isrUcretMi(x) && x.ad) || K[1],
    alt: b
      ? (x.kim ? x.kim + ' bildirdi · ' : '') + isrYas(x.t)
      : [
          isrUcretMi(x) && x.ad ? K[1] + ' · ' + K[2].toLocaleLowerCase('tr').replace('hgs', 'HGS') : K[2],
          x.uz && kmYaz(x.uz),
          m && 'sınır ' + m + ' km/sa',
          x.yol
        ]
          .filter(Boolean)
          .join(' · ')
  });
}
/* Haritanın baktığı yerdeki işaretler: bildirilenler ve kameralar uzaktan da, karakollar ve ışıklar yaklaşınca; güzergahtakiler daha erken.
   İntikal kendi yolunda, yol tarifi kendininkinde yürürken yalnız o yoldakiler çizilir (v261, kullanıcının isteği: "sadece yolumdakiler"). Üst üste binen işaretlerden
   önemlisi kalır (ölçü harita kaydıkça değişmez). Değişmeyen işarete dokunulmaz */
function isrCiz() {
  const a = poiAlan();
  if (!a) return;
  ISR.t = Date.now();
  const { z, b } = a,
    [g, d, k, u] = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()],
    icinde = ll => ll[0] > g && ll[0] < k && ll[1] > d && ll[1] < u,
    gor = new Set(),
    Y = new Map(),
    zt = Math.round(z);
  const koy = (tur, x, aralik) => {
    if (!icinde(x.ll) || gor.size > 220) return;
    const p = map.project(x.ll, zt),
      hx = Math.floor(p.x / 32),
      hy = Math.floor(p.y / 32);
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const q of Y.get(hx + i + '_' + (hy + j)) || []) if (Math.hypot(q.x - p.x, q.y - p.y) < aralik) return;
    const kare = hx + '_' + hy;
    Y.set(kare, (Y.get(kare) || []).concat(p));
    const kk = tur + (x.id || x.ll.map(n => n.toFixed(5)));
    gor.add(kk);
    let m = ISR.m.get(kk);
    if (!m) {
      const dokun = tur !== 'isik';
      m = L.marker(x.ll, {
        icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="isr isr-' + tur + '">' + isrResim(tur, x) + '</div>' }),
        interactive: dokun,
        keyboard: false,
        zIndexOffset: { isik: 100, polis: 200, kam: 300, bild: 350 }[tur]
      });
      if (dokun) m.on('click', e => haritaSecimi(e.target) || isrDetay(tur, x));
      ISR.m.set(kk, m);
      ISR.ly.addLayer(m);
    }
    if (tur === 'bild' && m.getElement()) yaz(m.getElement().querySelector('span'), isrYas(x.t, 1));
  };
  sinifYaz(map.getContainer(), 'isr-uzak', z < 11);
  sinifYaz(map.getContainer(), 'isr-orta', z >= 12.5);
  sinifYaz(map.getContainer(), 'isr-yakin', z >= 14.5);
  ISR.bild.forEach(x => koy('bild', x, 30));
  if (ISR.v) {
    const uzak = z < 11 ? 16 : 26,
      yalniz = (watchId != null || CS.izle || isrTarif()) && isrYolda() && !!ISR.imza;
    if (z >= 7) ISR.kam.forEach(x => koy('kam', x, uzak));
    if (z >= 9 && !yalniz) ISR.kamT.forEach(x => koy('kam', x, uzak));
    if (z >= 11.5) (yalniz ? ISR.kar : ISR.karT).forEach(x => koy('polis', x, 28));
    if (z >= 12) ISR.isik.forEach(x => koy('isik', x, 22));
    if (z >= 13.5 && !yalniz)
      for (let n = Math.floor(g * 10); n <= Math.floor(k * 10); n++)
        for (let o = Math.floor(d * 10); o <= Math.floor(u * 10); o++) isrIsiklar(n + '_' + o).forEach(ll => koy('isik', { ll }, 22));
  }
  for (const [kk, m] of ISR.m)
    if (!gor.has(kk)) {
      ISR.ly.removeLayer(m);
      ISR.m.delete(kk);
    }
  if (z >= 12.5) isrAdlar(z);
}
/* Yan yana duran kameraların ve yerlerin (470) adları birbirine biniyordu: başka bir simgeye ya da ada binen ad yazılmaz (yakınlaşınca görünür,
   dokununca kartında yazar). Görünen ad harita kaydıkça yerini bırakmaz: işaretler konuluş sırasıyla bakılır */
function isrAdlar(z) {
  const M = [...ISR.m.values(), ...POI.m.values()].map(m => [
      map.project(m.getLatLng(), z),
      m.getElement() && m.getElement().firstElementChild
    ]),
    K = M.map(([p]) => [p.x - 14, p.y - 14, p.x + 14, p.y + 14]).concat(myKutu(z)); // mola yerinin adı hep görünür (455)
  M.forEach(([p, e], i) => {
    const s = e && e.matches(z < 14.5 ? '.isr-kam,.yer-isaret' : '.isr-kam,.isr-polis,.yer-isaret') && e.querySelector('span');
    if (!s || !s.textContent) return;
    const en = s.textContent.length * 6.4 + 10,
      w = Math.min(en, 124) / 2,
      a = [p.x - w, p.y + 18, p.x + w, p.y + (en > 124 ? 48 : 34)],
      biner = K.some((b, j) => j !== i && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
    sinifYaz(e, 'adsiz', biner);
    if (!biner) K.push(a);
  });
}
// Art arda istekleri birleştirir (araç giderken harita sürekli kayar)
function isrCizSonra(ms) {
  if (ISR.zt) return;
  ISR.zt = setTimeout(() => {
    ISR.zt = 0;
    isrCiz();
  }, ms);
}
map.on('zoomend moveend', () => isrCizSonra(NV.acik ? 1500 : 200));
setTimeout(isrYukle, 5000);
setInterval(() => {
  if (document.hidden || !ISR.bild.length) return;
  isrBildOku(); // süresi dolanlar kalkar, yaşlar yenilenir
  isrCiz();
}, 60000);

// ---- yaklaşırken uyarı ve paneldeki yol bilgisi ----
// Araç gidilecek yolun üstünde mi (değilse yoldaki uzaklıklar yazılmaz)
const isrYolda = () => isrYol().on;
/* Aracın uz metre önündeki kamera ve bildirilenler, yakından uzağa: [{tur, x, m: kalan yol}]. ll, sp: konum ve hız (m/sn); güzergahta (yol
   tarifinde) giderken onun boyunca, başka yolda oturulan yolun önü boyunca, yol verisi yoksa gidiş yönünde aranır. Konvoy izlenirken
   oturulan yol (026 YO) konvoyundur: konvoydaki araç ve yol tarifiyle giden izleyen kendi yönüne bakar */
function isrOnde(ll, sp, uz) {
  const A = [],
    al = (tur, x, m) => m > 0 && m < uz && A.push({ tur, x, m }),
    sirala = () => A.sort((a, b) => a.m - b.m);
  const Y = isrYol();
  if ((watchId != null || AR.w != null || isrTarif()) && Y.on) {
    ISR.kam.forEach(x => al('kam', x, x.d - Y.a));
    ISR.bild.forEach(x => x.d != null && al('bild', x, x.d - Y.a));
    return sirala();
  }
  const yo = watchId != null || GM.w != null ? YO : { yon: isrTarif() ? YT.yon : AR.hd },
    yn = yo.o && yo.o.yon != null ? yo.o.yon : yo.yon;
  if (yn == null || !(sp > 3)) return A;
  const da = uz / 111320,
    db = da / Math.cos((ll[0] * Math.PI) / 180);
  let on = null;
  const bak = (tur, x) => {
    if (Math.abs(x.ll[0] - ll[0]) > da || Math.abs(x.ll[1] - ll[1]) > db) return;
    const h = hav(ll, x.ll),
      f = Math.abs(aciFark(yn, aracYon(ll, x.ll)));
    if (h > uz || f > 75) return;
    if (yo.o) {
      on = on || yolOnu(yo.o, uz);
      const r = yolOnuBul(on, x.ll);
      if (r.off < 60) return (tur === 'kam' ? isrBuYaka(x, on.P[r.i], on.P[r.i + 1], r.off) : r.off < 35) ? al(tur, x, r.d) : 0;
      if (on.C[on.C.length - 1] > uz * 0.9) return; // önümüzdeki yol biliniyor, işaret onun üstünde değil
    }
    if (f < 30 && h * Math.sin((f * Math.PI) / 180) < 60 && (x.y == null || Math.abs(aciFark(x.y, yn)) < 60)) al(tur, x, h);
  };
  ISR.kamT.forEach(x => bak('kam', x));
  ISR.bild.forEach(x => bak('bild', x));
  return sirala();
}
/* Yaklaşılan kamerayı, gişeyi ve bildirileni türüyle bir kez söyler (aynı yer 20 dk içinde yeniden söylenmez). Her konumda, telefonun yerini
   hangi izleme okuyorsa o çağırır (390 onFix; 280 gpsFix; konvoy izlenirken 510 ytIzle, 480 aracBasla); ses: intikali yürüten, konvoyda araç olan ya da yol tarifiyle giden telefonda; yalnız haritaya bakanda yazı çıkar */
function isrUyar(ll, sp, ses) {
  myUyar(sp, ses); // konvoyun mola yeri (455)
  ISR.on = null;
  // mola konvoyundur: ona yetişen araç yoldadır
  if ((!ISR.v && !ISR.bild.length) || (yolMola() && !isrTarif() && AR.w == null)) return void (ISR.k = ISR.kOnce = null);
  isrGuzergah();
  isrKoridor(ll, sp, ses);
  const A = isrOnde(ll, sp, 2000).filter(y => y.tur !== 'kam' || ISR_KAM[y.x.tur][3]),
    S = Date.now(),
    kk = x => x.id || x.ll.join(),
    // gişe daha erken söylenir: araç yavaşlayacak
    yakin = y => (y.tur === 'kam' && isrUcretMi(y.x) ? Math.max(700, Math.min(1500, sp * 45)) : Math.max(500, Math.min(1000, sp * 25))),
    // kendi bildirdiği yer, bildirdikten hemen sonra ona söylenmez
    o = A.find(y => y.m < yakin(y) && S - Math.max(ISR.uyari.get(kk(y.x)) || 0, y.x.ben ? y.x.t : 0) > 20 * 60000);
  ISR.on = A[0] || null;
  if (ses && A[0] && ISR.soz !== isrSoz(A[0])) sesHazirla((ISR.soz = isrSoz(A[0]))).catch(() => {}); // zamanı gelince gecikmesin
  if (!o || !(sp > 3)) return;
  // yanındaki aynı tür işaretler (yolun iki yakasındaki radar) ayrıca söylenmez
  A.forEach(y => y.tur === o.tur && y.x.tur === o.x.tur && hav(y.x.ll, o.x.ll) < 300 && ISR.uyari.set(kk(y.x), S));
  const m = Math.max(10, Math.round(o.m / 10) * 10) + ' m ileride';
  if (o.tur === 'kam') {
    const [, ad_] = ISR_KAM[o.x.tur],
      h = isrSinirOnde(o, o.m);
    toast((isrUcretMi(o.x) && o.x.ad ? yerAdKisa(o.x.ad) : ad_) + ' ' + m + (h ? ' · hız sınırı ' + h : ''));
  } else {
    toast(ISR_BILD[o.x.no][3] + ' ' + m + ' · ' + isrYas(o.x.t) + ' bildirildi');
  }
  if (ses) soyle(isrSoz(o));
  if (o.tur === 'kam' && isrUcretMi(o.x)) return; // gişe tehlike değildir
  titret([200, 100, 200]);
  if (ses) sesCal([[1200, 0, 0.2]], 0.12);
}
// Yaklaşılan işaretin sözü: "Dikkat, radar ileride, azami hız 90", "İleride HGS geçişi var"
function isrSoz(y) {
  const { tur, x } = y;
  if (tur !== 'kam') return 'Dikkat, ' + ISR_BILD[x.no][4];
  const s = ISR_KAM[x.tur][3],
    m = isrSinirOnde(y, y.m);
  if (isrUcretMi(x)) return (x.ad ? 'ileride ' + yerAdKisa(x.ad) : s).replace(/^i/, 'İ');
  return 'Dikkat, ' + s + (m ? ', azami hız ' + m : '');
}
/* Ortalama hız koridoru: iki ucundaki kameralar plakayı okur, aradaki ortalama hıza bakılır. Baştaki kameranın önünden geçince alınan yol ve
   süre tutulur (ISR.k: {x: koridor, t: geçiş anı, m: alınan yol, h: ortalama km/sa}); ortalama sınırı aşıyorsa söylenir, sondaki kamerada biter */
function isrKoridor(ll, sp, ses) {
  const o = ISR.kOnce,
    t = Date.now(),
    d = o ? hav(o.ll, ll) : 0;
  if (o && d < 5) {
    // duran araçta yer değişmez, süre işler: ortalama düşer
    o.t = t;
    if (ISR.k && ISR.k.h) ISR.k.h = (ISR.k.m / (t - ISR.k.t)) * 3600;
    return;
  }
  ISR.kOnce = { ll, t };
  // konumsuz uzun aradan sonra ortalama bilinmez
  if (!o || t - o.t > 90000 || d > 4000) return void (ISR.k = null);
  // bu iki konum arasında kameranın önünden geçilen yer (0–1); geçilmediyse −1
  const c = Math.cos((ll[0] * Math.PI) / 180) * 111320,
    dx = (ll[1] - o.ll[1]) * c,
    dy = (ll[0] - o.ll[0]) * 111320,
    gecti = x => {
      const ax = (x.ll[1] - o.ll[1]) * c,
        ay = (x.ll[0] - o.ll[0]) * 111320,
        u = (ax * dx + ay * dy) / (dx * dx + dy * dy),
        uzak = Math.abs(ax * dy - ay * dx) / d;
      return u > 0 && u <= 1 && uzak < 35 + d * 0.05 && (x.y == null || Math.abs(aciFark(x.y, aracYon(o.ll, ll))) < 60) ? u : -1;
    },
    K = ISR.k;
  if (K) {
    const u = gecti(K.x.s);
    if (u >= 0) {
      ISR.k = null;
      if (ses) soyle('Hız koridoru bitti');
    } else if ((K.m += d) > K.x.uz * 1.3 + 1000)
      ISR.k = null; // başka yola sapıldı
    else {
      K.h = K.m > 200 ? (K.m / (t - K.t)) * 3600 : null;
      const s = isrSinir(K.x.b);
      if (ses && s && K.h > s + 1 && sp * 3.6 > s)
        soyle('Koridordaki ortalama hızınız ' + Math.round(K.h) + ', azami hız ' + s, 'koridor', 2);
    }
  }
  if (!ISR.k)
    for (const x of ISR.korT) {
      const u = Math.abs(x.b.ll[0] - ll[0]) < 0.05 && Math.abs(x.b.ll[1] - ll[1]) < 0.06 ? gecti(x.b) : -1;
      if (u >= 0) ISR.k = { x, t: o.t + (t - o.t) * u, m: d * (1 - u), h: null };
    }
}
// İşaretin ekrandaki yazısı: "Radar 650 m · sınır 90" (panel, şarj ekranı 795)
const isrMesafe = m => (m < 1000 ? Math.max(0, Math.round(m / 10) * 10) + ' m' : ondalik(m / 1000, m < 9950 ? 1 : 0) + ' km');
function isrYazi(y, m) {
  const { tur, x } = y,
    s = isrSinirOnde(y, m);
  return (
    (tur !== 'kam' ? ISR_BILD[x.no][3] : isrUcretMi(x) && x.ad ? yerAdKisa(x.ad) : ISR_KAM[x.tur][0]) +
    ' ' +
    isrMesafe(m) +
    (s ? ' · sınır ' + s : '')
  );
}
// Koridorun içindeyken: "Hız koridoru · ortalama 104 · sınır 110 · 3,2 km" (kalan)
function isrKorYazi() {
  const { x, m, h } = ISR.k,
    s = isrSinir(x.b);
  return 'Hız koridoru' + (h ? ' · ortalama ' + Math.round(h) : '') + (s ? ' · sınır ' + s : '') + ' · ' + isrMesafe(Math.max(0, x.uz - m));
}
const isrKorAsti = () => !!ISR.k && ISR.k.h > (isrSinir(ISR.k.x.b) || 999) + 1;
/* Yol bilgisi: hız koridoru, bildirilen, sıradaki kamera ve gişe, 5 km içindeki ışıklar. İntikalde panelde, altında "Yolumda" satırlarıyla (470);
   yol tarifi yürürken onun alt şeridinde */
function yolBilgiYaz() {
  const el = $(isrTarif() ? 'ytYol' : 'yolBilgi');
  if (!el) return;
  isrGuzergah();
  // gizli ön ek ekran okuyucuya neyin yazıldığını söyler
  const yazi = (gizli, gorunen) =>
    '<span class="hrt-yazi">' + (gizli ? '<span class="gorunmez">' + gizli + '</span>' : '') + gorunen + '</span>';
  const cip = (simge, gizli, gorunen, ton) =>
    '<span class="cip' + (ton ? ' ' + ton : '') + '">' + ik(simge) + yazi(gizli, gorunen) + '</span>';
  const bCip = (x, m) => cip(ISR_BILD[x.no][1], '', isrYazi({ tur: 'bild', x }, m), ISR_BILD[x.no][2]),
    kCip = (x, m) => cip(ISR_KAM[x.tur][4], '', esc(isrYazi({ tur: 'kam', x }, m)), !isrUcretMi(x) && m < 1000 ? 'tehlike' : '');
  let t = '',
    yakin = false;
  if (ISR.k) {
    yakin = true;
    t += cip('koridor', '', isrKorYazi(), isrKorAsti() ? 'tehlike' : 'uyari');
  }
  const { on: yolda, a } = isrYol();
  if (yolda) {
    const b = ISR.bild.filter(x => x.d != null && x.d > a).sort((x, y) => x.d - y.d)[0];
    if (b) t += bCip(b, b.d - a);
    yakin = !!b && b.d - a < 2000;
    if (ISR.v) {
      const ilk = f => ISR.kam.find(x => x.d > a - 30 && x.tur !== 2 && f(x)),
        r = ilk(x => !isrUcretMi(x)),
        g = ilk(isrUcretMi),
        n = ISR.isik.filter(x => x.d > a - 20 && x.d < a + 5000).length;
      // olmayan yazılmaz ("radar yok", "ışık yok" kutuları boşuna yer tutuyordu: v256)
      for (const x of [r, g && g.d - a < 10000 && g].filter(Boolean).sort((x, y) => x.d - y.d)) {
        yakin = yakin || x.d - a < 2000;
        t += kCip(x, x.d - a);
      }
      if (n) t += cip('trafik-isigi', 'Trafik ışığı: ', n + ' ışık (5 km)');
    }
  } else if (ISR.on) {
    // güzergahın dışında: yalnız önümüzdeki yolda görülen
    const { tur, x, m } = ISR.on;
    yakin = true;
    t += tur === 'kam' ? kCip(x, m) : bCip(x, m);
  }
  if (t) t = '<div class="cipler hrt-yol">' + t + '</div>';
  sinifYaz(el, 'radarli', yakin && (watchId != null || isrTarif())); // küçük panelde yalnız yaklaşan radar ve bildirilen görünür
  if (t !== el.dataset.h) {
    el.dataset.h = t;
    el.innerHTML = t;
  }
  yolYerYaz();
}
