// ===== Arama penceresi (#ovAra: yer arama, kategori çipleri) ve kategori penceresi (#ovKat) =====
// Arama sırası: önce telefondaki bilgiler (kontrol noktaları, konvoy araçları, son aramalar) hemen gösterilir; ardından
// yazmaya ara verilince (350 ms) internette aranır (Photon, sonuç yoksa Nominatim). Yeni arama başlayınca eskisi iptal
// edilir; geç gelen eski yanıt yenisinin üstüne yazmaz. Dış kaynaktan gelen her ad esc() ile ve en çok 80 harf yazılır.

// Kategoriler: [simge, ad, OSM türleri, görünen ad]. Ad (1. öğe) sözleşmedir: asistan 'Benzinlik', 'Hastane', 'Eczane' ile arar.
const KAT = [
  ['yakit', 'Benzinlik', ['fuel'], 'Akaryakıt'],
  ['lokanta', 'Restoran', ['restaurant', 'fast_food', 'food_court']],
  ['otel', 'Otel', ['hotel', 'motel', 'guest_house']],
  ['kahve', 'Dinlenme', ['services', 'rest_area'], 'Mola yeri'],
  ['kahve', 'Kafe', ['cafe', 'bakery']],
  ['market', 'Market', ['supermarket']],
  ['market', 'AVM', ['mall']],
  ['hastane', 'Hastane', ['hospital']], // sağlık ocağı girmez: gece kapalıdır, acil hastaya yaramaz
  ['eczane', 'Eczane', ['pharmacy']],
  ['cami', 'Cami', ['place_of_worship']],
  ['tuvalet', 'WC', ['toilets']],
  ['bina', 'ATM', ['atm', 'bank']],
  ['kalkan', 'Polis', ['police']],
  ['tamir', 'Tamir', ['car_repair', 'tyres']],
  ['simsek', 'Şarj', ['charging_station']]
];
// Yazılan sözün ("benzinlik", "hast…") hangi kategori olduğu: kategori adı → tür sözlüğündeki adı (514 YA_ES)
const KAT_DIZIN = {
  Benzinlik: 'akaryakıt',
  Restoran: 'lokanta',
  Otel: 'otel',
  Dinlenme: 'dinlenme',
  Market: 'market',
  Hastane: 'hastane',
  Eczane: 'eczane',
  Cami: 'cami',
  Polis: 'karakol'
};
// Kategorinin ekranda görünen adı
const katAd = k => k[3] || k[1];
// Boş liste yazısında kullanılan ad ("kayıtlı … bulunamadı"); kısaltmalar büyük harfle kalır
const KAT_TEKIL = {
  Benzinlik: 'akaryakıt istasyonu',
  Dinlenme: 'dinlenme tesisi',
  AVM: 'AVM',
  WC: 'tuvalet',
  ATM: 'ATM ya da banka',
  Polis: 'karakol',
  Tamir: 'tamirci ya da lastikçi',
  Şarj: 'şarj istasyonu'
};
const katTekil = k => KAT_TEKIL[k[1]] || katAd(k).toLocaleLowerCase('tr');
// Haritanın ortası [enlem, boylam]; harita hazır değilse null
function haritaMerkez() {
  try {
    const c = map.getCenter();
    return [c.lat, c.lng];
  } catch (_) {
    return null;
  }
}
// Çiplerin sırası: yolda en çok arananlar önde
const KAT_SIRA = ['Benzinlik', 'Dinlenme', 'Hastane', 'Restoran', 'Eczane', 'Otel', 'Market', 'Polis', 'Cami'];
// Kategori çiplerini kaba bir kez çizer; dokunuş kaptaki tek dinleyiciyle katAc'a gider
function katCipler(el, kaynak) {
  if (!el || el.dataset.kuruldu) return;
  el.dataset.kuruldu = '1';
  const sira = k => KAT_SIRA.indexOf(k[1]) + 1 || 99;
  el.innerHTML = KAT.map((k, i) => [k, i])
    .sort((a, b) => sira(a[0]) - sira(b[0]))
    .map(
      ([k, i]) =>
        '<button type="button" class="cip" data-is="kat" data-no="' +
        i +
        '"' +
        (YOL_SATIR.some(x => x[0] === k[1]) ? ' data-yol' : '') +
        '>' +
        ik(k[0]) +
        esc(katAd(k)) +
        '</button>'
    )
    .join('');
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-is="kat"]');
    if (b) katAc(+b.dataset.no, kaynak);
  });
}

// ---------------------------------------------------------------- yer arama ----------------------------------------------------------------
// sira: son başlatılan aramanın numarası · ac: süren isteğin iptali · L: listedeki kayıtlar · secim: seçim kipinde geri çağrı
const ARA_YER = 'Yer, adres ya da özellik ara';
const ARA = { sira: 0, zm: 0, ac: null, q: '', L: [], secim: null, gcAcik: false, son: null, yakin: 0 };
// Yer türü adları (Photon/Nominatim'in osm_value/type değerleri)
const ARA_TUR = {
  city: 'Şehir',
  town: 'İlçe',
  village: 'Köy',
  hamlet: 'Mezra',
  suburb: 'Mahalle',
  neighbourhood: 'Mahalle',
  quarter: 'Mahalle',
  isolated_dwelling: 'Yerleşim',
  locality: 'Mevki',
  county: 'İlçe',
  district: 'İlçe',
  state: 'İl',
  province: 'İl',
  municipality: 'Belde',
  military: 'Askeri bölge',
  barracks: 'Kışla',
  aerodrome: 'Havalimanı',
  station: 'İstasyon',
  bus_station: 'Otogar',
  bus_stop: 'Durak',
  parking: 'Otopark',
  school: 'Okul',
  university: 'Üniversite',
  convenience: 'Bakkal',
  marketplace: 'Pazar',
  doctors: 'Sağlık',
  dentist: 'Diş',
  park: 'Park',
  stadium: 'Stadyum',
  industrial: 'Sanayi',
  motorway: 'Otoyol',
  trunk: 'Devlet yolu',
  primary: 'Ana yol',
  secondary: 'İl yolu',
  tertiary: 'Yol',
  unclassified: 'Yol',
  residential: 'Sokak / cadde',
  living_street: 'Sokak',
  service: 'Servis yolu',
  motorway_junction: 'Kavşak / çıkış'
};
// Türün okunur adı: önce yerler tablosu (akaryakıt, otel…), sonra yerleşim/yol türleri
function araTurAd(t) {
  if (!t) return '';
  if (t !== 'yer' && POI_TUR[t]) return POI_TUR[t][1];
  return ARA_TUR[t] || '';
}
// Karşılaştırma için sadeleştirilmiş yazı (büyük/küçük harf ve şapka farkı yok)
function araKucuk(t) {
  return String(t || '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}
// Telefondaki kayıtlar: güzergahın kontrol noktaları (geçildi bilgisiyle) ve sorgu varsa konvoy araçları
function araYerel(q) {
  const k = araKucuk(q),
    L_ = [];
  try {
    // biten ve eski güzergahın noktaları (155) ancak adları yazılınca çıkar
    (k || rotaGorunur() ? PTS : []).forEach((p, i) => {
      const ad_ = String(p[2] || '');
      if (k && !araKucuk(ad_).includes(k)) return;
      const j = ORD.indexOf(i);
      let gc = false;
      try {
        gc = j >= 0 && (gecilen.has(j) || (j < ORD.length - 1 && WPD[j] != null && prog > WPD[j] + 50));
      } catch (_) {}
      L_.push({
        ll: [+p[4], +p[5]],
        ad: yerAdKisa(ad_),
        alt: (j >= 0 ? kod(j) + ' · ' : '') + (gc ? 'Geçildi' : 'Kontrol noktası'),
        tur: 'kn',
        gc,
        j: j < 0 ? 1e6 + i : j
      });
    });
  } catch (_) {}
  L_.sort((a, b) => a.j - b.j);
  try {
    if (k && AR.L)
      AR.L.forEach(o => {
        if (o && o.ll && (araKucuk(o.plaka).includes(k) || araKucuk(o.ad).includes(k)))
          L_.push({ ll: o.ll, ad: yerAdKisa(o.plaka || o.ad || 'Araç'), alt: 'Konvoy aracı', tur: 'arac' });
      });
  } catch (_) {}
  return k ? L_.slice(0, 5) : L_;
}
// Son aramalara ekler (it_sonAra: en çok 6; kontrol noktası ve araç yazılmaz)
function araSonEkle(x) {
  if (!x || !x.ll || x.tur === 'kn' || x.tur === 'arac' || x.ben) return;
  const L_ = (store.get('it_sonAra') || []).filter(y => y && y.ad !== x.ad);
  // yolumuzdaki yerin uzaklığı ve varış saati sonra geçerli değildir: türü yazılır
  L_.unshift({ ll: [+x.ll[0], +x.ll[1]], ad: yerAdKisa(x.ad), alt: yerAdKisa((x.yer ? x.yer.et : x.alt) || ''), ik: '🕘' });
  store.set('it_sonAra', L_.slice(0, 6));
}
// Bir adresi 9 sn zaman aşımıyla okur; iptal edilirse ya da süre dolarsa hata fırlatır
async function araGetir(url, ac) {
  const zt = setTimeout(() => ac.abort(), 9000);
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (!r.ok) throw new Error('durum ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(zt);
  }
}
// Photon sonucunu kayda çevirir (ad, tür ve bağlı olduğu ilçe/il)
function araPhoton(f, q) {
  const pr = f.properties || {},
    ad_ = pr.name || q;
  const ust = [pr.district, pr.county, pr.city, pr.state].filter(x => x && x !== ad_);
  const tur = araTurAd(pr.osm_value) || araTurAd(pr.type),
    yer = [...new Set(ust)].join(', ');
  return {
    ll: [+f.geometry.coordinates[1], +f.geometry.coordinates[0]],
    ad: yerAdKisa(ad_),
    alt: yerAdKisa(tur && yer ? tur + ' · ' + yer : tur || yer),
    tur: 'yer'
  };
}
// Nominatim sonucunu kayda çevirir
function araNominatim(x, q) {
  const a = x.address || {},
    tur = araTurAd(x.addresstype) || araTurAd(x.type),
    yer = [a.town || a.county || a.city_district, a.province || a.state].filter(Boolean).join(', ');
  return {
    ll: [+x.lat, +x.lon],
    ad: yerAdKisa(x.name || String(x.display_name || q).split(',')[0]),
    alt: yerAdKisa(tur && yer ? tur + ' · ' + yer : tur || yer),
    tur: 'yer'
  };
}
// İnternette arar: Photon (harita ortasına yakın olanlar önce), sonuç yoksa Nominatim.
// Dönüş: { L } ya da { hata }; arama bu arada eskidiyse null
async function araUzak(q, no) {
  let L_ = null,
    hata = null;
  const c = haritaMerkez();
  try {
    const ac = (ARA.ac = new AbortController());
    const j = await araGetir(
      'https://photon.komoot.io/api/?limit=8&bbox=25.5,35.7,45.0,42.3&q=' +
        encodeURIComponent(q) +
        (c ? '&lat=' + c[0].toFixed(3) + '&lon=' + c[1].toFixed(3) : ''),
      ac
    );
    L_ = (j.features || []).filter(f => f && f.geometry && Array.isArray(f.geometry.coordinates)).map(f => araPhoton(f, q));
  } catch (e) {
    hata = e;
  }
  if (no !== ARA.sira) return null;
  if (!L_ || !L_.length) {
    try {
      const ac = (ARA.ac = new AbortController());
      const j = await araGetir(
        'https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=8&countrycodes=tr&accept-language=tr&q=' +
          encodeURIComponent(q),
        ac
      );
      L_ = (Array.isArray(j) ? j : []).map(x => araNominatim(x, q));
      hata = null;
    } catch (e) {
      if (!L_) hata = e;
    }
  }
  if (no !== ARA.sira) return null;
  if (hata && !L_) return { hata };
  return { L: (L_ || []).filter(x => isFinite(x.ll[0]) && isFinite(x.ll[1])) };
}
// Yazarken: temizle düğmesi; arama 120 ms ara verince başlar (internete ancak yazma durunca sorulur: araYap)
function araGirdi() {
  const q = $('mAra').value;
  gizle($('araTemizle'), !q);
  clearTimeout(ARA.zm);
  if (!q.trim()) {
    araYap('');
    return;
  }
  ARA.zm = setTimeout(() => araYap(q.trim()), 120);
}
// Klavyenin "Ara" tuşu: beklemeden arar ve klavyeyi kapatır (sonuçlar görünsün)
function araTus(e) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  clearTimeout(ARA.zm);
  araYap($('mAra').value.trim(), true);
  $('mAra').blur();
}
// Arama kutusunu boşaltır, odağı kutuya verir
function araTemizle() {
  $('mAra').value = '';
  gizle($('araTemizle'), true);
  araYap('', true);
  $('mAra').focus();
}
// Aramayı yapar ve listeyi çizer; yeni arama başlayınca eskisi iptal olur, eski yanıt yazılmaz
async function araYap(q, hemen) {
  if (!hemen && q === ARA.q && ARA.son) return;
  const no = ++ARA.sira;
  if (q !== ARA.q) ARA.yakin = 0;
  ARA.q = q;
  try {
    if (ARA.ac) ARA.ac.abort();
  } catch (_) {}
  ARA.ac = null;
  const kr = koordOku(q),
    yerel = kr ? [Object.assign(kr, { tur: 'yer', ik: 'hedef' })] : araYerel(q);
  if (kr) {
    araCiz({ q, yerel, durum: '' });
    return;
  }
  if (q.length < 2) {
    araCiz({ q, yerel, durum: q ? 'kisa' : 'bos' });
    return;
  }
  /* v261: iki modda da önce telefondaki yer verisinde aranır (514 yaAra, 516); yazılan hiçbir yere gönderilmez. Normal modda internette de
     sorulur (kapı numaralı adresler için); gelenler alta eklenir, telefondaki sonuçları bekletmez */
  const agYok = navigator.onLine === false,
    ag = !GUV && !agYok,
    eski = () => no !== ARA.sira;
  let L_ = null, // telefondakiler; okunamadıysa boş liste ve hata
    U = ag ? null : [], // internettekiler
    E = [], // ekrana yazılanlar
    hata = false,
    gec = false,
    cizildi = false,
    Y = null; // yolumuzdakiler
  const ciz = () => {
    // yalnız benzeri bulunduysa internetteki de beklenir (en çok 1,5 sn)
    if (eski() || !L_ || (L_.zayif && !U && !gec)) return;
    cizildi = true;
    // benzerler önce yazıldıysa yerlerinde durur, internettekiler altlarına kendi başlığıyla gelir
    const alta = L_.zayif && U && E.length > 0;
    E = araKat(L_, U, E);
    const net = alta ? E.filter(x => U.includes(x)) : [],
      uzak = net.length ? E.filter(x => !U.includes(x)) : E,
      yok = !uzak.length && !yerel.length;
    araCiz({
      q,
      yerel,
      uzak,
      net,
      zayif: !!L_.zayif && !yerel.length && (net.length > 0 || !(U || []).length),
      yol: ARA.yakin ? 3 : Y ? 2 : 0,
      durum: !U ? 'yukleniyor' : agYok && (!GUV || L_.eksik || hata) ? 'cevrimdisi' : L_.eksik || (hata && (yok || GUV)) ? 'hata' : ''
    });
  };
  // ilk sonuçtan önce eski liste durur; çeyrek saniyede gelmediyse "Aranıyor…" yazılır
  setTimeout(() => cizildi || eski() || araCiz({ q, yerel, yol: ARA.yakin ? 3 : 0, durum: 'yukleniyor' }), hemen ? 0 : 250);
  Y = ARA.yakin ? null : await araYolumda(q).catch(() => null);
  if (eski()) return;
  if (Y && Y.L.length) {
    cizildi = true;
    araCiz({ q, yerel, uzak: Y.L, yol: 1, durum: '' });
    return;
  }
  setTimeout(() => {
    gec = true;
    if (!cizildi) ciz();
  }, 1500);
  yaAra(q, hemen, eski)
    .catch(() => {
      hata = true;
      return [];
    })
    .then(x => {
      L_ = x;
      ciz();
    });
  if (!ag) return;
  // yazma sürerken internete sorulmaz
  if (!hemen) await new Promise(coz => setTimeout(coz, 280));
  if (eski()) return;
  const y = await araUzak(q, no);
  if (!y || eski()) return;
  ARA.ac = null;
  if (y.hata) hata = true;
  U = y.L || [];
  ciz();
}
// Kategorinin tamamını değil bir türünü söyleyenler: "jandarma" yazana polis, "döner" yazana bütün lokantalar gelmez
const ARA_DAR = /^(jandarma|polis|doner|kebap|pide|corba|pansiyon)/;
/* Yolda "benzinlik", "en yakın hastane", "çorbacı" ya da "opet" yazılınca yalnız yolumuzdakiler çıkar, gidiş sırasıyla (v261; kullanıcı:
   "güzergah dışı benzinlik beni ilgilendirmiyor, sadece yolumdakiler beni ilgilendirir"). Kutuda tür ya da marka adından başka söz yoksa: {L:
   satırlar}; yolumuz yoksa, yer adı ya da başka söz yazıldıysa ya da liste okunamadıysa null. Yolda o tür ya da marka yoksa liste boştur:
   yakındakiler çıkar */
async function araYolumda(q) {
  if (ARA.secim || !yolumVar()) return null;
  const k = yaTurSoz(q),
    i = araKatNo(k),
    y = yolum('g');
  if (!y || k.length < 2) return null;
  const m = i < 0 ? await yvMarka(k) : '',
    dar = m || (i >= 0 && !ARA_DAR.test(k)) ? null : await yvTurSozu(k);
  let S;
  if (m) {
    let T = POI.K.get(y.im) || (await yolYerleri(y, y.a, POI_TURLER)),
      L = T.filter(p => p.marka === m && p.d > y.a);
    // haritada simgesi olmayan türden de olabilir (kargo, giyim)
    if (!L.length) L = T = await yolYerleri(y, y.a, null, { marka: m });
    S = { yol: 1, bas: y.a, L, eksik: T.eksik > 0 };
  } else if (i >= 0 || dar) S = await katBul(i, 'g', 0, dar);
  else return null;
  if (!S.yol || (!S.L.length && S.eksik)) return null;
  return {
    L: S.L.slice(0, 60).map(p => ({
      ll: p.ll,
      ad: poiAd(p),
      alt: yolYerSoz(p, S.bas, 1),
      yolUz: p.d < S.bas - 30 ? kmYaz(S.bas - p.d) + ' geride' : kmYaz(Math.max(0, p.d - S.bas)),
      tur: 'yer',
      ik: (POI_TUR[p.tur] || POI_TUR.yer)[0],
      yer: p
    }))
  };
}
// Yazılanın adı olduğu kategori (tam yazıldıysa: "benzinlik", "akaryakıt", "atm"); yoksa -1
function araKatNo(k) {
  const T = yaEsTur(k) || [];
  return k ? KAT.findIndex(x => araKucuk(katAd(x)) === k || araKucuk(x[1]) === k || T.includes(KAT_DIZIN[x[1]])) : -1;
}
// Aynı yer mi: adları aynı ve 3 km içinde, ya da biri öbürünün adını içeriyor ve 300 m içinde
function araAyni(x, y) {
  const [a, b] = [x, y].map(k => araKucuk(k.ad).replace(/[^a-z0-9]+/g, '')),
    m = hav(x.ll, y.ll);
  return a === b ? m < 3000 : m < 300 && (a.includes(b) || b.includes(a));
}
/* Telefondaki sonuçlarla internettekiler (U: gelmediyse null) tek listede: telefondakiler önce (yalnız benzerleri bulunduysa sonra), aynı yer bir
   kez. E ekrana yazılmış satırlardır: yerleri değişmez, sonradan gelenler altlarına eklenir (v264); geç gelen sonuç başa girince dokunulacak
   satır parmağın altından kaçıyordu */
function araKat(L_, U, E = []) {
  const yeni = [],
    net = x => !!U && U.includes(x);
  for (const u of U || []) if (!L_.concat(yeni).some(x => araAyni(x, u))) yeni.push(u);
  const T = !L_.zayif ? L_.concat(yeni.slice(0, 6)) : U && !yeni.length ? L_ : yeni.concat(L_.slice(0, 4));
  return E.concat(T.filter(x => !E.some(e => e === x || (net(e) !== net(x) && araAyni(e, x)))));
}
// Bir sonuç satırı (ad ve alt satır dış kaynaktan gelir: esc)
function araSatir(x, i) {
  const ik_ = x.ben
    ? 'konumum'
    : x.harita
      ? 'harita'
      : x.tur === 'kn'
        ? x.gc
          ? 'onay-daire'
          : 'bayrak'
        : x.tur === 'arac'
          ? 'kamyon'
          : x.tur === 'son'
            ? 'gecmis'
            : x.ik || 'konum';
  const ton = x.ben || x.harita ? ' vurgu' : x.tur === 'kn' ? (x.gc ? ' olumlu' : ' vurgu') : x.tur === 'arac' ? ' bilgi' : '';
  const bz = yerKonumum(),
    uz = x.yolUz || (bz && x.ll && !x.ben && !x.gc ? kmYaz(hav(bz, x.ll)) : '');
  return (
    '<button type="button" class="satir" data-is="sec" data-no="' +
    i +
    '"><span class="satir-ik' +
    ton +
    '">' +
    ik(ik_) +
    '</span><span class="satir-govde"><span class="satir-ad kes-2">' +
    esc(x.ad) +
    '</span>' +
    (x.alt ? '<span class="satir-alt kes">' + esc(x.alt) + '</span>' : '') +
    '</span>' +
    (uz ? '<span class="satir-deger">' + uz + '</span>' : '') +
    '</button>'
  );
}
// Boş durum kutusu (ikon adı boşsa dönen gösterge)
function araBos(ikon, baslik, metin, dugme) {
  return (
    '<div class="bos-durum">' +
    (ikon ? ik(ikon) : '<span class="donen"></span>') +
    '<b>' +
    baslik +
    '</b><span>' +
    metin +
    '</span>' +
    (dugme || '') +
    '</div>'
  );
}
// Yazılana uyan yer türü ("benzinlik", "hast…"): dokununca o türün yakındaki ve güzergah üstündeki yerleri açılır (katAc)
function araKategori(q) {
  if (ARA.secim) return '';
  const k = araKucuk(q).trim();
  if (k.length < 3) return '';
  const T = yaEsTur(k, true) || [];
  const i = KAT.findIndex(x => araKucuk(katAd(x)).startsWith(k) || araKucuk(x[1]).startsWith(k) || T.includes(KAT_DIZIN[x[1]]));
  if (i < 0) return '';
  const x = KAT[i];
  return (
    '<div class="liste ara-ozellik"><button type="button" class="satir" data-is="kat" data-no="' +
    i +
    '"><span class="satir-ik">' +
    ik(x[0]) +
    '</span><span class="satir-govde"><span class="satir-ad">' +
    esc(katAd(x)) +
    '</span><span class="satir-alt kes">' +
    (yolumVar() ? 'Yolunuzdakiler' : 'Yakındakiler') +
    '</span></span>' +
    ik('ileri', 'satir-ok') +
    '</button></div>'
  );
}
// Yazılana uyan uygulama özellikleri (560 ozellikAra): dokununca o iş açılır
function araOzellik(q) {
  const O = ARA.secim ? [] : ozellikAra(q);
  if (!O.length) return '';
  return (
    '<div class="liste ara-ozellik">' +
    O.map(
      o =>
        '<button type="button" class="satir" data-is="ozellik" data-id="' +
        o.id +
        '"><span class="satir-ik vurgu">' +
        ik(o.simge) +
        '</span><span class="satir-govde"><span class="satir-ad">' +
        esc(o.ad) +
        '</span><span class="satir-alt kes">' +
        esc(o.alt) +
        '</span></span>' +
        ik('ileri', 'satir-ok') +
        '</button>'
    ).join('') +
    '</div>'
  );
}
// Sonuç alanını duruma göre çizer: boş (son aramalar, kontrol noktaları), yükleniyor, sonuç, sonuç yok, çevrimdışı, hata
function araCiz(d) {
  ARA.son = d;
  const L_ = (ARA.L = []);
  const liste = X => {
    const ilk = L_.length;
    L_.push(...X);
    return '<div class="liste">' + X.map((x, i) => araSatir(x, ilk + i)).join('') + '</div>';
  };
  const yeniden = '<button type="button" class="dugme" data-is="yeniden">' + ik('yenile') + 'Yeniden dene</button>';
  let h = '',
    durum = '';
  if (d.durum === 'bos') {
    if (ARA.secim) {
      const X = [
        !ARA.secim.bensiz && { ben: 1, ad: 'Konumunuz', alt: 'Telefonun bulunduğu yer' },
        ARA.secim.harita && { harita: 1, ad: 'Haritadan seç', alt: 'Haritada yere dokunun' }
      ].filter(Boolean);
      if (X.length) h += liste(X);
    }
    const son = (store.get('it_sonAra') || []).filter(x => x && Array.isArray(x.ll)).slice(0, 6);
    if (son.length)
      h +=
        '<div class="bolum-bas"><h3>Son aramalar</h3><button type="button" class="dugme sessiz kucuk" data-is="son-sil">Temizle</button></div>' +
        liste(son.map(x => ({ ll: x.ll, ad: yerAdKisa(x.ad), alt: yerAdKisa(x.alt || ''), tur: 'son' })));
    const sir = d.yerel.filter(x => !x.gc),
      gc = d.yerel.filter(x => x.gc);
    if (sir.length) h += '<h3 class="bolum-bas">Sıradaki kontrol noktaları</h3>' + liste(sir);
    if (gc.length) {
      h +=
        '<div class="bolum-bas"><h3>Geçilen noktalar · ' +
        gc.length +
        '</h3><button type="button" class="dugme sessiz kucuk" data-is="gc" aria-expanded="' +
        ARA.gcAcik +
        '">' +
        (ARA.gcAcik ? 'Gizle' : 'Göster') +
        '</button></div>';
      if (ARA.gcAcik) h += liste(gc);
    }
    if (!h)
      h = GUV
        ? araBos(
            'ara',
            'Yer arayın',
            'İl, ilçe, köy, mahalle, cadde, işletme, kurum, tepe… Arama telefonun içinde yapılır, hiçbir yere gönderilmez.'
          )
        : araBos('ara', 'Yer arayın', 'Kontrol noktası, il, ilçe, köy, adres ya da işletme adı yazın.');
  } else {
    const hepsi = d.yerel.concat(d.uzak || []),
      net = d.net || [],
      // yolumuzdakiler listelendiyse aynı listeyi açan satır yinelenmez
      oz = (d.yol & 1 ? '' : araKategori(d.q)) + araOzellik(d.q);
    h += oz;
    if (d.yol === 2 && hepsi.length) h += '<h3 class="bolum-bas">Yolunuzda yok, yakındakiler</h3>';
    // yola çıkmadan çevresinde arayan için: başlığın yanından yakındakilere, oradan yolumuzdakilere geçilir
    else if (d.yol && (hepsi.length || d.yol === 3))
      h +=
        '<div class="bolum-bas"><h3>' +
        (d.yol === 1 ? 'Yolunuzda' : 'Yakındakiler') +
        '</h3><button type="button" class="dugme sessiz kucuk" data-is="yakin">' +
        (d.yol === 1 ? 'Yakındakiler' : 'Yolunuzdakiler') +
        '</button></div>';
    // yazılan ilçede o marka yoksa ("bim susurluk") en yakındakiler gösterilir: istenen yer sanılmasın
    if (d.zayif && hepsi.length) h += '<h3 class="bolum-bas">Tam uyan yer yok, en yakın benzerleri</h3>';
    if (hepsi.length) h += liste(hepsi);
    if (net.length) h += '<h3 class="bolum-bas">İnternette bulunanlar</h3>' + liste(net);
    if (d.durum === 'kisa') {
      if (!hepsi.length) h += araBos('ara', 'Biraz daha yazın', 'Aramak için en az iki harf gerekir.');
    } else if (d.durum === 'yukleniyor') {
      h += hepsi.length
        ? '<p class="ara-bekle dipnot"><span class="donen"></span>' + (d.uzak ? 'İnternette de aranıyor…' : 'Aranıyor…') + '</p>'
        : araBos('', 'Aranıyor…', '');
      durum = 'Aranıyor';
    } else if (d.durum === 'cevrimdisi') {
      h += hepsi.length
        ? '<div class="bildiri uyari ub-3">' +
          ik('wifi-yok') +
          '<div><b>Bağlantı yok.</b> Yalnız telefonda kayıtlı yerler arandı.<div class="ub-2">' +
          yeniden +
          '</div></div></div>'
        : araBos('wifi-yok', 'Bağlantı yok', 'Telefonda kayıtlı yerlerde bulunamadı. İnternet gelince yeniden arayın.', yeniden);
      durum = 'Bağlantı yok';
    } else if (d.durum === 'hata') {
      h += hepsi.length
        ? '<div class="bildiri tehlike ub-3">' +
          ik('hata') +
          '<div><b>Yerlerin bir kısmı okunamadı.</b><div class="ub-2">' +
          yeniden +
          '</div></div></div>'
        : araBos('hata', 'Arama yapılamadı', 'Bağlantıyı denetleyip yeniden deneyin.', yeniden);
      durum = 'Arama yapılamadı';
    } else if (!hepsi.length && !oz) {
      h += araBos('ara', 'Sonuç bulunamadı', '“' + esc(d.q.slice(0, 60)) + '” için sonuç yok. Farklı yazmayı deneyin.');
      durum = 'Sonuç bulunamadı';
    }
    if (!durum && hepsi.length) durum = hepsi.length + net.length + ' sonuç';
  }
  listeYaz($('mAraSon'), h);
  yaz($('araDurum'), durum);
}
// Sonuç listesine dokunuş: seç, yeniden dene, geçilen noktaları aç/kapa
function araTikla(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'yeniden') {
    araYap($('mAra').value.trim(), true);
    return;
  }
  if (is === 'yakin') {
    ARA.yakin = !ARA.yakin;
    araYap($('mAra').value.trim(), true);
    return;
  }
  if (is === 'son-sil') {
    store.del('it_sonAra');
    araCiz(ARA.son || { q: '', yerel: araYerel(''), durum: 'bos' });
    return;
  }
  if (is === 'gc') {
    ARA.gcAcik = !ARA.gcAcik;
    araCiz(ARA.son || { q: '', yerel: araYerel(''), durum: 'bos' });
    return;
  }
  if (is === 'kat') {
    $('mAra').value = '';
    ARA.q = '';
    ARA.son = null;
    katAc(+b.dataset.no, '');
    return;
  }
  if (is === 'ozellik') {
    const s = $(b.dataset.id);
    $('mAra').value = '';
    ARA.q = '';
    ARA.son = null;
    pencereKapat('ovAra');
    if (s) s.click();
    return;
  }
  if (is !== 'sec') return;
  const x = ARA.L[+b.dataset.no];
  if (!x) return;
  const sec = ARA.secim,
    baslik = $('araBaslik').textContent;
  ARA.secim = null;
  if (x.ll) araSonEkle(x);
  $('mAra').value = '';
  gizle($('araTemizle'), true);
  ARA.q = '';
  ARA.son = null;
  pencereKapat('ovAra');
  if (x.harita) return hzHaritaSec(baslik, sec, () => araSec(baslik, sec, sec.vazgec)); // 350
  if (sec) {
    sec(x.ben ? { ben: 1, ad: 'Konumunuz' } : { ad: x.ad, ll: x.ll.slice() });
    return;
  }
  // yer: yolumuzdaki yerin bütün kaydı (araYolumda); aramanın satırında telefon ve çalışma saati satırın kendisindedir (516)
  poiDetay(x.yer || { ll: x.ll.slice(), tur: 'yer', ad: x.ad, alt: x.alt, tel: x.tel, saat: x.saat });
  yerOdakla(x.ll);
}
// Pencere açılınca: çipler (ilk açılışta), kutudaki yazıya göre liste; kurucu yol tarifini gizlediyse "Yol tarifi al" da yok
function araAcildi() {
  katCipler($('mKat'), '');
  // yer verisi yazmaya başlamadan hazır olsun (açılış kayması bitince)
  setTimeout(yvHazirla, 350);
  const q = $('mAra').value.trim();
  gizle($('araTemizle'), !$('mAra').value);
  araYap(q, !q);
}
// Pencere kapanınca: süren arama iptal (yarım kalan arama yeniden açılınca tekrarlanır), seçim kipi biter
function araKapandi() {
  clearTimeout(ARA.zm);
  try {
    if (ARA.ac) ARA.ac.abort();
  } catch (_) {}
  ARA.ac = null;
  ARA.sira++;
  if (ARA.son && ARA.son.durum === 'yukleniyor') ARA.son = null;
  const sec = ARA.secim;
  ARA.secim = null;
  yaz($('araBaslik'), 'Ara');
  $('mAra').placeholder = ARA_YER;
  gizle($('mKat'), false);
  if (sec) {
    $('mAra').value = '';
    ARA.q = '';
    ARA.son = null;
    if (sec.vazgec) sec.vazgec();
  }
}
// Seçim kipi: Ara penceresi yol tarifinin, konaklamanın bir yerini seçmek için açılır (çipler gizli, "Konumunuz" ilk satır; sec.bensiz: o satır
// yok, sec.harita: "Haritadan seç" de var)
function araSec(baslik, sec, vazgec) {
  if (pencereAcikMi('ovAra')) pencereKapat('ovAra');
  $('mAra').value = '';
  ARA.q = '';
  ARA.son = null;
  sec.vazgec = vazgec || null;
  ARA.secim = sec;
  yaz($('araBaslik'), baslik);
  $('mAra').placeholder = baslik;
  gizle($('mKat'), true);
  pencereAc('ovAra');
  $('mAra').focus({ preventScroll: true }); // dokunuşun içinde: iPhone'da klavye açılsın
}

// ---------------------------------------------------------------- kategori penceresi ----------------------------------------------------------------
/* v261 (kullanıcı: "güzergah dışı benzinlik beni ilgilendirmiyor, sadece yolumdakiler"): önümüzde yol varsa liste yalnız o yolun üstündekilerdir,
   gidiş sırasıyla; sekme, seçenek yoktur. Yol yokken en yakındakiler. Yer listesi 516'dadır: bütün Türkiye, iki modda da, sunucusuz */
// kaynak: '' | 'yt' (yol tarifine durak) · yakin: "Yakındakilere bak"a basıldı · yol: liste yolun üstündekiler mi · bas: yolda bulunduğumuz metre
const KS = { i: 0, kaynak: '', yakin: 0, yol: 0, bas: 0, yuk: false, hata: false, eksik: false, L: [], no: 0 };
// Güzergah (intikal rotası) var mı
function katRotaVar() {
  try {
    return R.length > 1;
  } catch (_) {
    return false;
  }
}
/* Kategorinin yerleri: { yol, bas, L, eksik }. Yolun üstündekiler gidiş sırasıyla; hastane ve karakolda az önce geçilenler de vardır, yakından
   uzağa: acil durumda geri dönmek daha kısa olabilir. eksik: bir kısmı telefonda yok ve inemedi. dar: kategorinin tamamı değil, yalnız bu
   türler (516 yvTurSozu) */
async function katBul(i, kaynak, yakin, dar) {
  const T = dar ? dar.turler : KAT[i][2],
    y = yakin ? null : yolum(kaynak || 'g');
  if (!y) {
    const ref = yerKonumum() || haritaMerkez(),
      Y = ref ? await yvYakin(ref, T, 30) : [];
    return { yol: 0, bas: 0, L: Y, eksik: Y.eksik > 0 };
  }
  const acil = /hospital|police/.test(T[0]),
    L_ = await yolYerleri(y, acil ? y.a - 30000 : y.a, T, dar && { et: dar.et });
  if (acil) L_.sort((a, b) => Math.abs(a.d - y.a) - Math.abs(b.d - y.a));
  return { yol: 1, bas: y.a, L: L_.slice(0, 150), eksik: L_.eksik > 0 }; // uzun yolda ilk 150'si
}
/* Açık pencerede yakındakiler duruyorken güzergahın yolu belli olduysa (uygulama yeni açıldı, yol daha hesaplanıyordu) yerini yolumuzdakiler
   alır; "Yakındakilere bak" denmişse kalır (470 poiGetir) */
function katTazele() {
  if (pencereAcikMi('ovKat') && !KS.yol && !KS.yakin && yolum(KS.kaynak || 'g')) katAc(KS.i, KS.kaynak);
}
// Kategori penceresini açar
async function katAc(i, kaynak, yakin) {
  if (!KAT[i]) return;
  const no = ++KS.no,
    yeni = KS.i !== i || !pencereAcikMi('ovKat'); // yeni tür ya da ilk açılış: liste başa alınır
  Object.assign(KS, { i, kaynak: kaynak || '', yakin: yakin ? 1 : 0, hata: false, eksik: false, yuk: true, L: [] });
  KS.yol = yakin || !yolum(KS.kaynak || 'g') ? 0 : 1;
  if (pencereAcikMi('ovAra')) pencereKapat('ovAra');
  pencereAc('ovKat');
  if (yeni) yerBasaAl('ovKat');
  katCiz();
  let S = null;
  try {
    S = await katBul(i, KS.kaynak, yakin);
  } catch (_) {}
  if (no !== KS.no) return;
  KS.yuk = false;
  KS.hata = !S || (S.eksik && !S.L.length);
  if (S) Object.assign(KS, S);
  katCiz();
}
// Yoldaki yerin hangi yanda ya da yoldan ne kadar içeride olduğu ve varış saati ("sağda · varış 14.20"); bas: bulunduğumuz metre
function yolYerSoz(p, bas, varis) {
  const m = p.d - bas;
  return [
    p.off > 300 ? 'yoldan ' + kmYaz(p.off) : p.off < 15 ? '' : p.yan < 0 ? 'solda' : 'sağda',
    // "varış" ile saatin arası bölünmez boşluk: dar ekranda saat tek başına alt satıra düşmesin
    m > 500 && varis ? 'varış\u00a0' + saatGun(yolaDevam() + (m / ortHiz(m)) * 1000).replace(' ', '\u00a0') : ''
  ]
    .filter(Boolean)
    .join(' · ');
}
// Bir kategori satırı: adı; altında yoldaki yeri, yolun hangi yanında olduğu ve varış saati ya da uzaklığı
function katSatir(p, i) {
  const t = POI_TUR[p.tur] || POI_TUR.yer,
    m = p.d - KS.bas,
    ust = KS.yol ? [yolUzak(m), yolYerSoz(p, KS.bas, !KS.kaynak)].filter(Boolean).join(' · ') : kmYaz(p.uz) + ' uzakta',
    ek = [p.et && p.et !== t[1] && p.et !== poiAd(p) ? p.et : '', p.saat ? poiSaat(p.saat) : ''].filter(Boolean).join(' · ');
  return (
    '<button type="button" class="satir" data-is="sec" data-no="' +
    i +
    '"><span class="satir-ik ' +
    t[2] +
    '">' +
    ik(t[0]) +
    '</span><span class="satir-govde"><span class="satir-ad kes-2">' +
    esc(poiAd(p)) +
    '</span><span class="satir-alt">' +
    esc(ust) +
    '</span>' +
    (ek ? '<span class="satir-alt kes">' + esc(yerAdKisa(ek)) + '</span>' : '') +
    '</span>' +
    ik('ileri', 'satir-ok') +
    '</button>'
  );
}
// Kategori listesini çizer (başlık, boş/yükleniyor/hata durumları)
function katCiz() {
  const k = KAT[KS.i],
    L_ = KS.L,
    ad_ = esc(katTekil(k)),
    alt = (KS.kaynak === 'yt' ? 'Yol tarifine durak · ' : '') + (KS.yol ? 'Yolunuzda' : 'Yakınınızda');
  htmlYaz(
    $('katBas'),
    esc(katAd(k)) + '<small>' + alt + (L_.length ? ' · ' + (L_.length === 150 ? 'ilk ' : '') + L_.length + ' yer' : '') + '</small>'
  );
  let h;
  if (L_.length)
    h =
      '<div class="liste">' +
      L_.map(katSatir).join('') +
      '</div>' +
      (KS.eksik ? '<p class="dipnot">Bağlantı yok: yalnız telefonda kayıtlı yerler.</p>' : '');
  else if (KS.yuk) h = araBos('', 'Yükleniyor', 'Yerler alınıyor…');
  else if (KS.hata) {
    const yok = navigator.onLine === false;
    h = araBos(
      yok ? 'wifi-yok' : 'hata',
      yok ? 'Bağlantı yok' : 'Yerler alınamadı',
      yok ? 'Bu bölgenin yerleri telefonda kayıtlı değil. Bağlantı gelince yeniden deneyin.' : 'Biraz sonra yeniden deneyin.',
      '<button type="button" class="dugme" data-is="yeniden">' + ik('yenile') + 'Yeniden dene</button>'
    );
  } else if (KS.yol)
    h = araBos(
      'yerler',
      'Yolunuzda yok',
      'Kalan yolda kayıtlı ' + ad_ + ' bulunamadı.',
      '<button type="button" class="dugme" data-is="yakin">Yakındakilere bak</button>'
    );
  else h = araBos('yerler', 'Yakında bulunamadı', 'Bu bölgede kayıtlı ' + ad_ + ' yok.');
  htmlYaz($('katListe'), h);
}
// Kategori listesine dokunuş: yer seçimi, yeniden deneme, yakındakiler
function katTikla(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'yeniden') katAc(KS.i, KS.kaynak, KS.yakin);
  else if (is === 'yakin') katAc(KS.i, KS.kaynak, 1);
  else if (is === 'sec') {
    const p = KS.L[+b.dataset.no];
    if (!p) return;
    pencereKapat('ovKat');
    // yol tarifinin yolundaki metre güzergahınki değildir: ayrıntı kendisi hesaplar
    poiDetay(KS.kaynak ? Object.assign({}, p, { d: null, off: null }) : p);
    yerOdakla(p.ll);
  }
}
// Pencere kapanınca süren aramanın sonucu yazılmaz
function katKapandi() {
  KS.no++;
}
