/* ===== Yol üstündeki yerler: haritadaki simgeler, yapraktaki "Yolumda" satırları, yer ayrıntısı (#ovPoi), süzgeç (#ovPoiF) =====
   v261 (kullanıcı: "güzergah dışı benzinlik beni ilgilendirmiyor, sadece yolumdakiler"): önümüzde yolumuz varken haritada, yaprakta, kategori
   penceresinde (520) ve sesli yanıtta (780) yalnız o yolun üstündeki, gittiğimiz yandan girilebilen yerler çıkar; yol yokken yakındakiler.
   Yerler sitedeki kendi listemizdendir (516): sunucuya ve haritacıya istek gitmez, "hazırlanıyor" diye beklenmez, konum hiçbir yere yazılmaz.
   Bir yer: { ll, ad, marka, tur, et: türün tam adı, d: yoldaki yeri (m), off: yola uzaklığı, yan: 1 sağda / -1 solda, oto: otoyol tesisi, saat, tel };
   adlar dış kaynaktandır, esc() ile ve en çok 80 harf yazılır. */

// Yer türleri: [simge, ad, ton, önem]. Önem 1 uzaktan (yakınlık ≥11), 2 orta (≥13), 3 yakından (≥15) görünür.
const POI_TUR = {
  fuel: ['yakit', 'Akaryakıt', 'uyari', 1],
  services: ['kahve', 'Dinlenme tesisi', 'olumlu', 1],
  rest_area: ['otopark', 'Dinlenme alanı', 'olumlu', 1],
  restaurant: ['lokanta', 'Lokanta / restoran', 'komuta', 2],
  fast_food: ['lokanta', 'Fast food', 'komuta', 2],
  cafe: ['kahve', 'Kafe', 'komuta', 2],
  food_court: ['lokanta', 'Yemek alanı', 'komuta', 2],
  bakery: ['kahve', 'Fırın', 'komuta', 3],
  mall: ['market', 'AVM', 'vurgu', 2],
  supermarket: ['market', 'Market', 'vurgu', 3],
  hotel: ['otel', 'Otel', 'bilgi', 2],
  motel: ['otel', 'Motel', 'bilgi', 2],
  guest_house: ['otel', 'Pansiyon', 'bilgi', 3],
  hospital: ['hastane', 'Hastane', 'tehlike', 1],
  clinic: ['hastane', 'Sağlık ocağı', 'tehlike', 3],
  pharmacy: ['eczane', 'Eczane', 'olumlu', 3],
  police: ['kalkan', 'Karakol / polis', 'bilgi', 2],
  toilets: ['tuvalet', 'WC', 'bilgi', 3],
  charging_station: ['simsek', 'Şarj istasyonu', 'olumlu', 3],
  place_of_worship: ['cami', 'Cami', 'vurgu', 3],
  atm: ['bina', 'ATM', 'komuta', 3],
  bank: ['bina', 'Banka', 'komuta', 3],
  car_repair: ['tamir', 'Oto tamir', 'uyari', 3],
  tyres: ['tamir', 'Lastikçi', 'uyari', 3],
  yer: ['konum', 'Yer', 'vurgu', 9]
};
// Süzgeç penceresindeki gruplar (bütün türler; 'yer' aramadan gelen tek yerdir, süzgece girmez)
const POI_GRUP = [
  ['Yol ve araç', ['fuel', 'services', 'rest_area', 'charging_station', 'car_repair', 'tyres']],
  ['Yeme ve içme', ['restaurant', 'fast_food', 'cafe', 'food_court', 'bakery']],
  ['Konaklama', ['hotel', 'motel', 'guest_house']],
  ['Sağlık', ['hospital', 'clinic', 'pharmacy']], // karakollar hep görünür (110)
  ['Alışveriş ve diğer', ['mall', 'supermarket', 'atm', 'bank', 'toilets', 'place_of_worship']]
];
const POI_TURLER = POI_GRUP.flatMap(g => g[1]);
// K: yolun imzası → o yolun yerleri, gidiş sırasıyla (son üç yol) · Y: yol yokken haritanın ortasının çevresi (yer: neresinin)
// m: haritadaki simgeler · ak: ayrıntısı açık yer · hazir: açılış bitti
const POI = {
  K: new Map(),
  Y: [],
  yer: '',
  hazir: false,
  hataT: 0,
  ly: L.layerGroup(),
  m: new Map(),
  goster: store.get('it_poiGoster') !== 0,
  filtre: store.get('it_poiFiltre') || null,
  ak: null
};
// Pencerenin kayan gövdesini başa alır: yeni içerikle açılan pencere eski kaydırma yerinde kalmasın (id ya da öğe).
// Pencere açıldıktan sonra çağrılır: kapalı (display:none) gövdeye yazılan kaydırma tutmaz, tarayıcı eskisini geri getirir.
function yerBasaAl(x) {
  const ov = typeof x === 'string' ? $(x) : x,
    g = ov && ov.querySelector('.p-govde');
  if (g && g.scrollTop) g.scrollTop = 0;
}
// Menü satırı bu kişiye açık mı: kurucu "kim neyi görsün"de satırı gizlediyse (hidden, yetkiUygula yazar) bu alanın
// düğmeleri o işe ikinci kapı olmaz. Satır yoksa açık sayılır.
function yerKapiAcik(id) {
  const s = $(id);
  return !s || !s.hidden;
}
// Dış kaynaktan gelen adı kısaltır (uzun ad ekranı ve kaydı şişirmesin)
function yerAdKisa(s) {
  return String(s == null ? '' : s).slice(0, 80);
}
// Telefonun bilinen konumu: GPS süzgecininki (2 dakikadan yeniyse), yoksa kendi takibinin son konumu; bilinmiyorsa null. İzleyen telefonda lastFix
// konvoyundur: kendi konumu gelmeyince uzaklıklar konvoydan ölçülüyordu (v259)
function yerKonumum() {
  return (GM.ll && Date.now() - GM.t < 120000 && GM.ll) || benimHareket().ll;
}
// Çalışma saatlerini Türkçeleştirir (OSM: Mo-Fr 08:00-18:00; Sa off)
function poiSaat(s) {
  const G = { Mo: 'Pzt', Tu: 'Sal', We: 'Çar', Th: 'Per', Fr: 'Cum', Sa: 'Cmt', Su: 'Paz', PH: 'Bayram', off: 'kapalı' };
  return String(s || '')
    .slice(0, 120)
    .replace(/24\/7|\b00:00-(00:00|23:59|24:00)/g, '24 saat açık')
    .replace(/^Mo-Su(,PH)? 24/, '24')
    .replace(/\bMo-Su(,PH)?\b/g, 'Her gün')
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, x => G[x])
    .replace(/(\d\d):(\d\d)/g, '$1.$2')
    .replace(/;(?! )/g, '; ');
}
// Yoldaki yerin uzaklığı: "3,4 km ileride", hizasındaysak "yanınızda"
function yolUzak(m) {
  return Math.abs(m) < 30 ? 'yanınızda' : kmYaz(Math.abs(m)) + (m < 0 ? ' geride' : ' ileride');
}
// Yerin yazılan adı: "Opet · Kocapınar"; adı da markası da bilinmiyorsa türü
function poiAd(p) {
  return yerAdKisa(p.ad || p.marka || p.et || (POI_TUR[p.tur] || POI_TUR.yer)[1]);
}

/* ---- Yolumuzdakiler ---- */
/* Yoldan en çok bu kadar uzaktaki yer yolumuzdadır (m). Tesisin kendisi yolun içerisindedir; hastaneye, karakola gerekirse yoldan çıkılır */
const YOL_YAN = { services: 400, rest_area: 400, hospital: 3000, clinic: 600, police: 1000 };
const yolPay = tur => YOL_YAN[tur] || 250;
// Bu telefonun yoldaki yeri (m): konvoydaki araçta (intikali başka telefon yürütürken) aracın kendisininki, değilse intikalin ilerlemesi
function yolMetre() {
  if (watchId == null && AR.w != null && AR.ll) {
    const p = projeKonvoy(AR.ll);
    if (p.off < 3000) return p.d;
  }
  return prog;
}
// Güzergah ekranda ve bitmemiş mi. Noktalar arası düz çizgi yol değildir (yol daha alınmadı); biten intikal (arşiv) ve ekrandan kalkmış eski
// güzergah (155) da sayılmaz
function guzVar() {
  return (
    R.length > 1 &&
    (ROUTE || {}).src !== 'düz' &&
    !document.body.classList.contains('arsiv') &&
    CUM[CUM.length - 1] - prog >= 500 &&
    !gzGizli()
  );
}
// Önümüzde yolumuz var mı: planlanan güzergah bu telefondan uzaktaysa (yola çıkılmadı) yakındaki yerler gösterilir
function yolumVar() {
  const b = watchId == null && !CS.izle && yerKonumum();
  return guzVar() && (!b || project(b).off < 5000);
}
// Güzergahın d metresinde gidilen yol otoyol mu (dönüşlerden, 512): 1, 0; dönüşleri bilinmeyen yerde null
function yolOtoMu(d) {
  let y = '';
  for (const x of ygRota()) {
    if (x.d > d) break;
    if (x.yol) y = x.yol;
  }
  return !y || !ygBilinir(d, d + 1) ? null : /^O-\d|otoyol/i.test(y) ? 1 : 0;
}
// Yol tarifi ya da hızlı konvoy ekranı açık mı: yerler, uzaklıklar, "Durak ekle" onun yolunundur
const ytEkranda = () => document.body.classList.contains('ytAcik');
/* Gidilecek yol: { G: çizgi, C: metreler, a: bulunduğumuz metre, oto(d): orada otoyolda mıyız, varis(d): oraya varılacak an, im: imza }; yoksa
   null. Yol tarifi ekrandaysa onun seçili yolu, değilse güzergah (guz: hep güzergah) */
function yolum(guz) {
  if (!guz && ytEkranda()) {
    const r = YT.R[YT.sec],
      a = YT.nav ? YT.yer || 0 : 0;
    if (!r) return null;
    if (!r.yol) {
      const C = [0],
        A = [];
      for (let i = 1; i < r.g.length; i++) C.push(C[i - 1] + hav(r.g[i - 1], r.g[i]));
      let m = 0;
      r.st.forEach(x => A.push([(m += +x.distance || 0), /^O-\d|otoyol/i.test(yolNo(x.ref) + ' ' + (x.name || '')) ? 1 : 0]));
      r.yol = { G: r.g, C, oto: d => (A.find(x => x[0] > d) || [0, null])[1], im: ['yt', r.g[0], r.g.length, Math.round(m)].join('|') };
    }
    return Object.assign({ a, varis: d => Date.now() + (ytKalanSn(r, a) - ytKalanSn(r, d)) * 1000 }, r.yol);
  }
  return yolumVar() ? guzYol() : null;
}
function guzYol() {
  const a = yolMetre();
  return {
    G: R,
    C: CUM,
    a,
    oto: yolOtoMu,
    varis: d => yolaDevam() + ((d - a) / ortHiz(d - a)) * 1000,
    im: [yon, R.length, Math.round(CUM[CUM.length - 1])].join('|')
  };
}
// Yerin yoldaki metresi ve yola uzaklığı { d, off }: önce önümüzdeki bölümde (gidilen yoldan dönülüyorsa ilerideki geçiş), yoksa geride kalanda
function yoldakiYer(y, ll) {
  const on = syYakin(y.G, y.C, ll, y.a, y.C[y.C.length - 1]),
    ger = syYakin(y.G, y.C, ll, 0, y.a),
    k = ger.off < on.off - 50 ? ger : on;
  return { d: k.s, off: k.off };
}
/* Yolun a metresinden sonraki yerler, gidiş sırasıyla. Otoyolun yanından geçen yoldaki istasyona otoyoldan, otoyol tesisine de o yoldan
   girilmez. turler boşsa bütün türler; op: yalnız bir etiket ya da marka (516 yvYol). im: yerin metresi hangi yolun. eksik: listesi telefonda
   olmayan (bağlantı yokken inemeyen) bölge sayısı */
async function yolYerleri({ G, C, oto, im }, a, turler, op) {
  const P = new Map();
  (turler || ['']).forEach(t => P.set(yolPay(t), (P.get(yolPay(t)) || []).concat(t || [])));
  const A = await Promise.all([...P].map(([pay, T]) => yvYol(G, C, Math.max(0, a), C[C.length - 1], T, Object.assign({ pay }, op)))),
    S = A.flat()
      .filter(p => {
        const o = p.oto == null || p.off > 400 ? null : oto(p.d);
        return o == null || o === +p.oto;
      })
      .sort((x, y) => x.d - y.d);
  S.forEach(p => (p.im = im));
  S.eksik = A.reduce((t, x) => t + (x.eksik || 0), 0);
  return S;
}
// Yolumuzdaki yerleri alır; çizgi aynı kaldıkça bir kez (güzergah, yönü ya da yol tarifinin yolu değişince yeniden)
async function poiGetir() {
  const y = POI.hazir && !POI.yuk && Date.now() - POI.hataT > 50000 && yolum(),
    eski = y && POI.K.get(y.im);
  if (!y || (eski && !eski.eksik)) return;
  POI.yuk = true;
  try {
    const L_ = await yolYerleri(y, y.a - 1000, POI_TURLER);
    POI.K.set(y.im, L_);
    if (POI.K.size > 3) POI.K.delete(POI.K.keys().next().value);
    if (L_.eksik) POI.hataT = Date.now();
  } catch (_) {
    POI.hataT = Date.now(); // bağlantı yok, liste telefonda değil: bir dakika sonra yeniden
  }
  POI.yuk = false;
  poiCiz();
  yolYerYaz();
  katTazele();
}
/* Yol geldi ya da değişti (050 setupYon): yerleri onunla birlikte gelir. İzleyen telefonda araç dururken harita da durur, sıradaki bakış
   (harita kayınca ya da dakikada bir) beklenirse istasyonlar bir dakika geç görünürdü. Art arda değişiklik bir kez işlenir */
function poiYolGeldi() {
  clearTimeout(POI.yt);
  POI.yt = setTimeout(() => {
    if (document.hidden) return;
    poiCiz();
    poiGetir();
  }, 300);
}
/* Yaprakta "Yolumda" (yolda): sıradaki akaryakıt, mola yeri, yemek ve hastane; adı, uzaklığı ve oraya varış saati. Dokununca o türün
   yolumuzdaki bütün yerleri açılır (520 katAc) */
const YOL_SATIR = [
  ['Benzinlik', ['fuel']],
  ['Dinlenme', ['services', 'rest_area']],
  ['Restoran', ['restaurant', 'fast_food', 'food_court']],
  ['Hastane', ['hospital']]
];
function yolYerYaz() {
  const el = $('yolYer'),
    yolda = watchId != null || AR.w != null;
  if (!el || (yolda && document.body.classList.contains('panel-kucuk'))) return;
  const y = yolda ? yolum(1) : null,
    L_ = (y && POI.K.get(y.im)) || (y && poiGetir(), []),
    S = YOL_SATIR.map(([k, T]) => [KAT.findIndex(x => x[1] === k), L_.find(p => T.includes(p.tur) && p.d > y.a + 200)]).filter(x => x[1]);
  sinifYaz(document.body, 'yolYerVar', S.length > 0);
  gizle(el, !S.length);
  htmlYaz(
    el,
    S.length
      ? '<h3 class="bolum-bas">Yolumda</h3><div class="liste yalin">' +
          S.map(([i, p]) => {
            const m = p.d - y.a;
            return (
              '<button type="button" class="satir sikisik" data-kat="' +
              i +
              '"><span class="satir-ik ' +
              POI_TUR[p.tur][2] +
              '">' +
              ik(KAT[i][0]) +
              '</span><span class="satir-govde"><span class="satir-ad kes">' +
              esc(poiAd(p)) +
              '</span><span class="satir-alt kes">' +
              esc(katAd(KAT[i])) +
              ' · ' +
              saatGun(y.varis(p.d)) +
              '</span></span><span class="satir-deger">' +
              kmYaz(m) +
              '</span></button>'
            );
          }).join('') +
          '</div>'
      : ''
  );
}
$('yolYer').addEventListener('click', e => {
  const b = e.target.closest('[data-kat]');
  if (b) katAc(+b.dataset.kat);
});

/* ---- Haritadaki simgeler ---- */
// Haritanın çizilecek alanı ve yakınlığı (döndürülmüş haritada görünen kutu)
function poiAlan() {
  try {
    const z = map.getZoom(),
      k = DON.kap;
    const b = k
      ? L.latLngBounds(map.containerPointToLatLng([k.x0 - 60, k.y1 + 60]), map.containerPointToLatLng([k.x1 + 60, k.y0 - 60]))
      : map.getBounds().pad(0.3);
    return { z, b };
  } catch (_) {
    return null;
  }
}
// Bu telefon yolda mı: intikal, konvoydaki araç ya da yol tarifi yürüyor
function poiYolda() {
  return watchId != null || AR.w != null || !!YT.nav;
}
/* O yakınlıkta görünen en düşük önem (0: hiçbiri). Giderken ekran sade kalır: yalnız istasyon, tesis ve hastane; öbürleri "Yolumda"
   satırlarından ve aramadan */
function poiSeviye(z) {
  return z < 11 ? 0 : z < 14.5 || poiYolda() ? 1 : z < 15.5 ? 2 : 3;
}
// Haritanın kendi yer yazıları (030 vkAdlar): 0 hepsi yazar, 1 yolumuz var, 2 o yolda gidiyoruz
function poiYol() {
  return !yolum() ? 0 : poiYolda() ? 2 : 1;
}
// Yol yokken: haritanın ortasının çevresindeki yerler (harita bir ekran boyu kayınca ya da yakınlık basamağı değişince yeniden)
async function poiCevre() {
  const a = POI.hazir && POI.goster && !yolum() ? poiAlan() : null,
    sev = a ? poiSeviye(a.z) : 0;
  if (!sev || document.hidden) return;
  const c = haritaMerkez(),
    adim = 360 / 2 ** Math.floor(a.z),
    yer = [Math.round(c[0] / adim), Math.round(c[1] / adim), sev].join('|');
  if (yer === POI.yer) return;
  POI.yer = yer;
  try {
    const L_ = await yvYakin(
      c,
      POI_TURLER.filter(t => POI_TUR[t][3] <= sev),
      250
    );
    if (POI.yer !== yer) return;
    POI.Y = L_;
    poiCiz();
  } catch (_) {
    if (POI.yer === yer) POI.yer = '';
  }
}
/* Yer simgelerini çizer: yakınlığa göre önemli türler, üst üste binmeyenler, en çok 200; değişmeyen simgeye dokunulmaz. Akaryakıtın markası,
   tesisin ve hastanenin adı simgenin altına yazılır (başka yazıya binen ad gizlenir: 110 isrAdlar) */
function poiCiz() {
  const gor = new Set(),
    a = POI.goster ? poiAlan() : null,
    sev = a ? poiSeviye(a.z) : 0;
  if (sev) {
    if (!map.hasLayer(POI.ly)) POI.ly.addTo(map);
    const konan = [], // çizilen simgelerin ekrandaki yerleri: simgeler birbirine binmez
      ara = a.z < 13 ? 44 : 34,
      onem = p => (POI_TUR[p.tur] || POI_TUR.yer)[3],
      y = yolum(),
      my = MY.m && myYer(), // kendi iğnesi var (455)
      // yoldan uzaktaki hastane listede yazar, haritada yalnız yolun kenarındakiler durur
      liste = y ? (POI.K.get(y.im) || []).filter(p => p.d > y.a - 300 && p.off < 1000) : POI.Y.slice();
    liste.sort((x, y) => onem(x) - onem(y));
    for (const p of liste) {
      if (onem(p) > sev || p.tur === 'police' || !a.b.contains(p.ll)) continue; // karakolları 110 çizer
      if (POI.filtre && !POI.filtre.includes(p.tur)) continue;
      if (my && hav(my.ll, p.ll) < 60) continue;
      const n = map.project(p.ll, a.z);
      if (konan.some(k => Math.abs(k.x - n.x) < ara && Math.abs(k.y - n.y) < ara)) continue;
      konan.push(n);
      const kk = p.ll[0] + ',' + p.ll[1] + ',' + p.tur;
      gor.add(kk);
      let m = POI.m.get(kk);
      if (!m) {
        const t = POI_TUR[p.tur] || POI_TUR.yer,
          ad_ = onem(p) === 1 ? esc((p.tur === 'fuel' && p.marka) || poiAd(p)) : '';
        m = L.marker(p.ll, {
          icon: L.divIcon({
            className: '',
            iconSize: [0, 0],
            html: '<div class="yer-isaret ' + t[2] + '">' + ik(t[0]) + (ad_ ? '<span>' + ad_ + '</span>' : '') + '</div>'
          }),
          zIndexOffset: 150,
          keyboard: false
        });
        m.on('click', e => haritaSecimi(e.target, poiAd(e.target._p)) || poiDetay(e.target._p));
        POI.m.set(kk, m);
        POI.ly.addLayer(m);
      }
      m._p = p;
      if (gor.size >= 200) break;
    }
  }
  for (const [kk, m] of POI.m)
    if (!gor.has(kk)) {
      POI.ly.removeLayer(m);
      POI.m.delete(kk);
    }
  if (a && a.z >= 12.5) isrAdlar(a.z);
  if (VK.m && VK.yol !== poiYol()) vkAdlar();
}
// Mesafeyi gösterge biçimine çevirir: "12.4<small>km</small>"
function poiMesafe(m) {
  const [s, b] = kmYaz(m).split(' ');
  return s + '<small>' + b + '</small>';
}
// Yer ayrıntısı penceresini doldurup açar (güzergaha göre konumu, varış saati, çalışma saatleri, telefon)
function poiDetay(p) {
  if (!p || !p.ll) return;
  const t = POI_TUR[p.tur] || POI_TUR.yer,
    yt = ytEkranda(),
    y = yt ? yolum() : guzVar() ? guzYol() : null;
  // ekrandaki yolun listesinden gelmediyse yoldaki yeri burada bulunur
  if (!y || p.im !== y.im) p = Object.assign({}, p, y ? yoldakiYer(y, p.ll) : { off: 1e9 }, { im: y ? y.im : '' });
  POI.ak = p;
  const ad_ = poiAd(p),
    // ad markayı zaten taşır ("Opet · Kocapınar"); adı olmayan yerde başlık türüdür, altına yinelenmez
    tur = yerAdKisa(p.et || t[1]),
    alt = p.tur === 'yer' ? yerAdKisa(p.alt || p.et || 'Aranan yer') : tur === ad_ ? '' : tur;
  htmlYaz($('pdBas'), esc(ad_) + (alt ? '<small>' + esc(alt) + '</small>' : ''));
  const gos = (ad, sayi) =>
    '<div class="gosterge kucuk"><span class="gosterge-ad">' + ad + '</span><b class="gosterge-sayi">' + sayi + '</b></div>';
  let g = '',
    not_ = '';
  if (p.off < 3000) {
    const ileri = p.d - y.a;
    g += Math.abs(ileri) > 50 ? gos(ileri > 0 ? 'İleride' : 'Geride', poiMesafe(Math.abs(ileri))) : gos('Yolda', 'Burada');
    g += gos('Yoldan', poiMesafe(p.off));
    if (ileri > 500) g += gos('Varış', saatGun(y.varis(p.d)));
  } else {
    const bz = yerKonumum();
    if (bz) g += gos('Kuş uçuşu', poiMesafe(hav(bz, p.ll)));
    if (y) not_ = '<p class="dipnot">Yolunuzun dışında (3 km’den uzak).</p>';
  }
  const my = myDurum(p); // konvoyun mola yeri (455)
  if (myBurada(p.ll, 150)) not_ += '<p class="dipnot">' + esc(myNot()) + '</p>';
  const sat = (ikon, deger, etiket) =>
    '<div class="satir sikisik"><span class="satir-ik">' +
    ik(ikon) +
    '</span><span class="satir-govde"><span class="satir-ad">' +
    esc(deger) +
    '</span><span class="satir-alt">' +
    etiket +
    '</span></span></div>';
  const s = p.saat ? sat('saat', poiSaat(p.saat), 'Çalışma saatleri') : '';
  htmlYaz($('pdIc'), (g ? '<div class="gostergeler">' + g + '</div>' : '') + not_ + (s ? '<div class="liste">' + s + '</div>' : ''));
  const tel = String(p.tel || '')
    .split(/[;,]/)[0]
    .trim()
    .slice(0, 30);
  const tl = $('pdTel');
  gizle(tl, !tel);
  tl.href = 'tel:' + tel.replace(/[^\d+]/g, '');
  // "+902665550102" → "0266 555 01 02"
  const no = tel.replace(/^(?:\+90|0)[ (]*(\d{3})[ )]*(\d{3})[ -]*(\d\d)[ -]*(\d\d)$/, '0$1 $2 $3 $4');
  tl.setAttribute('aria-label', 'Telefonla ara: ' + no);
  yaz(tl.querySelector('span'), no);
  const mola = watchId != null && !!lastFix && hav(lastFix, p.ll) < 1500;
  gizle($('pdMola'), !mola);
  gizle($('pdMolaYer'), !my);
  yaz($('pdMolaYer').lastElementChild, my === 2 ? 'Mola yerini kaldır' : 'Konvoya mola yeri bildir');
  gizle($('pdEk'), !tel && !mola && !my);
  // "Durak ekle" yol tarifi açıkken ona, değilse güzergah düzenleyicisine ekler; menüde gizli işe kapı olmaz
  const durakYok = !yt && !yerKapiAcik('bDuzenle'),
    yolYok = !yerKapiAcik('bYt');
  // hızlı konvoy güzergahı herkes için değiştirir: "Yola çık" seçeneklerindeki gibi yalnız komutana (560 YOLA_CIK)
  const gitYok = yt || watchId != null || !menuSatirAcik('bHizli') || !menuKomutanMi();
  gizle($('pdGit'), gitYok);
  gizle($('pdDurak'), durakYok);
  gizle($('pdYol'), yolYok);
  // kartta tek dolu düğme: yol tarifi ekrandayken "Durak ekle", değilse "Buraya yola çık", o yoksa "Yol tarifi"
  sinifYaz($('pdDurak'), 'ana', yt);
  sinifYaz($('pdYol'), 'ana', gitYok && !yt);
  gizle($('pdAlt'), p.yalin || (durakYok && yolYok && gitYok)); // radar ve bildirilen (110) bir hedef değildir
  $('pdYol').href = 'geo:' + (+p.ll[0]).toFixed(6) + ',' + (+p.ll[1]).toFixed(6);
  pencereAc('ovPoi');
  yerBasaAl('ovPoi');
  document.body.classList.add('yerAcik'); // haritada yalnız kart kalır: ayrıntılar ve ses düğmesi çekilir (31)
  navOlc();
  // haritadaki simgesine dokunuldu, kart onu örttü: yeri kartın üstüne alınır (yolda ve izlerken harita araçtan ayrılmaz)
  if (watchId == null && !CS.izle && map.latLngToContainerPoint(p.ll).y > map.getSize().y - NAVP.alt - 12) yerOdakla(p.ll);
}
/* Açık yer kartının yerini haritada gösterir (v248): kırmızı iğne konur, harita iğne kartın üstünde kalan alanın ortasına gelecek
   kadar kayar. Kart kapanınca iğne kalkar */
function yerOdakla(ll) {
  try {
    // yolda ve konvoy izlenirken: harita araçtan ayrılır (kuzeye döner), kart kapanınca araca geri döner
    if ((watchId != null || CS.izle) && follow) {
      POI.takip = 1;
      follow = false;
    }
    haritaGez();
    evYaz(); // ana ekran çekilir; iğnenin yeri tam ekran haritaya göre hesaplanır (562)
    navOlc(); // alttaki parça artık karttır (370)
    navOrtala(ll, Math.max(map.getZoom(), 14));
    if (!POI.igne)
      POI.igne = L.marker(ll, {
        interactive: false,
        keyboard: false,
        zIndexOffset: 2000,
        icon: L.divIcon({
          className: 'yer-igne',
          iconSize: [0, 0],
          html: '<svg viewBox="0 0 40 52"><path d="M20 1C9.5 1 1 9.3 1 19.6 1 33 20 51 20 51s19-18 19-31.4C39 9.3 30.5 1 20 1z" fill="#d8323a" stroke="#fff" stroke-width="2"/><circle cx="20" cy="19.5" r="7" fill="#fff"/></svg>'
        })
      });
    POI.igne.setLatLng(ll);
    if (!map.hasLayer(POI.igne)) POI.igne.addTo(map);
  } catch (_) {}
}
document.addEventListener('pencere:kapandi', e => {
  if (!e.target || e.target.id !== 'ovPoi') return;
  document.body.classList.remove('yerAcik');
  if (POI.igne && map.hasLayer(POI.igne)) map.removeLayer(POI.igne);
  if (POI.takip) {
    POI.takip = 0;
    if ((watchId != null || CS.izle) && !ytEkranda()) ortala();
  }
});
// Ayrıntısı açık yerin adı
const poiAkAd = () => (POI.ak ? poiAd(POI.ak) : '');
// "Yol tarifi": açık yere yol tarifi
function poiYolTarifi(e) {
  if (e) e.preventDefault();
  const p = POI.ak;
  if (!p) return;
  pencereKapat('ovPoi');
  ytAc({ ad: poiAkAd(), ll: p.ll.slice() });
}
// "Buraya yola çık": açık yer varış olacak şekilde hızlı konvoy
function poiGit() {
  const p = POI.ak;
  if (!p) return;
  pencereKapat('ovPoi');
  hizliAc({ ad: poiAkAd(), ll: p.ll.slice() });
}
// "Durak ekle": yol tarifi açıkken ona durak, değilse güzergah düzenleyicisinde taslak nokta
function poiDurak() {
  const p = POI.ak;
  if (!p) return;
  pencereKapat('ovPoi');
  if (ytEkranda()) ytDurakEkle({ ad: poiAkAd(), ll: p.ll.slice(), yer: p });
  else if (PTS.length < 2) {
    // güzergah yok (155): bu durakla yeni plan
    plDuzen(plYeni());
    plNoktaEkle(p.ll.slice(), poiAkAd());
  } else {
    dzAc();
    dzEkleTaslak(p.ll.slice(), poiAkAd());
  }
}
// "Burada mola ver": mola mı konaklama mı sorulur (252); süren molada konaklama ya da kalkış saati
function poiMola() {
  pencereKapat('ovPoi');
  molaSor();
}
// Süzgeç penceresinin içeriği (ilk açılışta bir kez kurulur)
function poiFiltreKur() {
  const ic = $('pfIc');
  if (ic.dataset.kuruldu) return;
  ic.dataset.kuruldu = '1';
  ic.innerHTML =
    '<div class="liste"><label class="satir"><span class="satir-govde"><span class="satir-ad">Yer simgelerini göster</span></span><span class="anahtar"><input type="checkbox" id="pfGoster"><i></i></span></label></div>' +
    '<div class="sira iki-uc ub-3"><span class="dipnot" id="pfSayi"></span><button type="button" class="dugme sessiz kucuk yer-hepsi" data-is="hepsi" id="pfHepsi">Tümünü seç</button></div>' +
    '<div class="cipler sarmali yer-turler">' +
    POI_GRUP.flatMap(g => g[1])
      .map(
        k =>
          '<label class="cip ' +
          POI_TUR[k][2] +
          '"><input type="checkbox" data-k="' +
          k +
          '">' +
          ik(POI_TUR[k][0]) +
          POI_TUR[k][1] +
          '</label>'
      )
      .join('') +
    '</div>';
  ic.addEventListener('change', poiFiltreDurum);
  ic.addEventListener('click', e => {
    if (!e.target.closest('[data-is="hepsi"]')) return;
    const K = [...ic.querySelectorAll('input[data-k]')],
      hepsi = K.every(x => x.checked);
    K.forEach(x => (x.checked = !hepsi));
    poiFiltreDurum();
  });
}
// Süzgeçteki seçim sayısı, "Tümünü seç / kaldır" yazısı; gösterim kapalıysa türler pasif
function poiFiltreDurum() {
  const ic = $('pfIc'),
    K = [...ic.querySelectorAll('input[data-k]')],
    n = K.filter(x => x.checked).length,
    acik = $('pfGoster').checked;
  K.forEach(x => {
    x.disabled = !acik;
    x.parentNode.classList.toggle('on', x.checked);
  });
  ic.querySelector('.yer-turler').classList.toggle('pasif', !acik);
  $('pfHepsi').disabled = !acik;
  yaz($('pfHepsi'), n === K.length ? 'Tümünü kaldır' : 'Tümünü seç');
  yaz($('pfSayi'), acik ? n + ' / ' + K.length + ' tür' : 'Yer simgeleri gizlenecek');
}
// Süzgeci açar; kutular kayıtlı seçime göre işaretlenir (Vazgeç değişikliği bırakır)
function poiFiltreAc() {
  poiFiltreKur();
  const f = POI.filtre;
  $('pfGoster').checked = POI.goster;
  $('pfIc')
    .querySelectorAll('input[data-k]')
    .forEach(x => (x.checked = !f || f.includes(x.dataset.k)));
  poiFiltreDurum();
  pencereAc('ovPoiF');
  yerBasaAl('ovPoiF');
}
// "Uygula": seçimi kaydeder (it_poiGoster 1/0, it_poiFiltre tür dizisi ya da hepsi için null) ve haritayı yeniler
function poiFiltreKaydet() {
  POI.goster = $('pfGoster').checked;
  store.set('it_poiGoster', POI.goster ? 1 : 0);
  const s_ = [...$('pfIc').querySelectorAll('input[data-k]')].filter(x => x.checked).map(x => x.dataset.k);
  POI.filtre = s_.length === POI_TURLER.length ? null : s_;
  store.set('it_poiFiltre', POI.filtre);
  poiCiz();
  poiCevre();
  pencereKapat('ovPoiF');
  toast(
    !POI.goster
      ? 'Yer simgeleri gizlendi'
      : !s_.length
        ? 'Hiçbir yer türü seçilmedi; haritada yer simgesi görünmez'
        : POI.filtre
          ? s_.length + ' yer türü gösteriliyor'
          : 'Bütün yer türleri gösteriliyor'
  );
}
try {
  POI.ly.addTo(map);
  map.on('zoomend moveend', () => {
    clearTimeout(POI.zt);
    POI.zt = setTimeout(() => {
      try {
        const z = map.getZoom();
        if (NV.acik && POI.sonZ === z && Date.now() - (POI.sonT || 0) < 5000) return;
        POI.sonZ = z;
        POI.sonT = Date.now();
      } catch (_) {}
      poiCiz();
      poiGetir();
      poiCevre();
    }, 250);
  });
} catch (_) {}
// Yer listesine açılıştan 6 sn sonra bakılır: açılışı bekletmesin
setTimeout(() => {
  POI.hazir = true;
  poiGetir();
  poiCevre();
}, 6000);
setInterval(() => {
  if (!document.hidden) poiGetir();
}, 60000);
