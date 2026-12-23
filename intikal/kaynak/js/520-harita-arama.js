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
  ['hastane', 'Hastane', ['hospital', 'clinic']],
  ['eczane', 'Eczane', ['pharmacy']],
  ['cami', 'Cami', ['place_of_worship']],
  ['tuvalet', 'WC', ['toilets']],
  ['bina', 'ATM', ['atm', 'bank']],
  ['kalkan', 'Polis', ['police']],
  ['tamir', 'Tamir', ['car_repair', 'tyres']],
  ['simsek', 'Şarj', ['charging_station']]
];
/* Güvenli modda ve internet yokken kategoriler telefondaki dizinden (515) bulunur; dizinde karşılığı olmayan kategori çipi çıkmaz.
   Kategori adı → [dizindeki türler, yerler tablosundaki tür (470 POI_TUR)] */
const KAT_DIZIN = {
  Benzinlik: [['akaryakıt'], 'fuel'],
  Restoran: [['lokanta'], 'restaurant'],
  Otel: [['otel'], 'hotel'],
  Dinlenme: [['dinlenme'], 'services'],
  Market: [['market'], 'supermarket'],
  Hastane: [['hastane', 'sağlık'], 'hospital'],
  Eczane: [['eczane'], 'pharmacy'],
  Cami: [['cami'], 'place_of_worship'],
  Polis: [['karakol'], 'police']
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
    .filter(([k]) => !GUV || KAT_DIZIN[k[1]])
    .sort((a, b) => sira(a[0]) - sira(b[0]))
    .map(
      ([k, i]) =>
        '<button type="button" class="cip" data-is="kat" data-no="' +
        i +
        '" style="--cip:var(--k-' +
        k[0] +
        ',var(--vurgu))">' +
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
const ARA = { sira: 0, zm: 0, ac: null, q: '', L: [], secim: null, gcAcik: false, son: null };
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
    PTS.forEach((p, i) => {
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
  L_.unshift({ ll: [+x.ll[0], +x.ll[1]], ad: yerAdKisa(x.ad), alt: yerAdKisa(x.alt || ''), ik: '🕘' });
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
// Yazarken: temizle düğmesi; arama telefondaki dizinde hemen (120 ms), internette 350 ms ara verince
function araGirdi() {
  const q = $('mAra').value;
  gizle($('araTemizle'), !q);
  clearTimeout(ARA.zm);
  if (!q.trim()) {
    araYap('');
    return;
  }
  ARA.zm = setTimeout(() => araYap(q.trim()), GUV ? 120 : 350);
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
  /* v237: güvenli modda ve internet yokken kendi dizinimizde aranır (515); aranan kelime hiçbir yere gönderilmez */
  if (GUV || navigator.onLine === false) {
    if (!YA.dizin) araCiz({ q, yerel, durum: 'yukleniyor' });
    let L_ = null;
    try {
      L_ = await yaAra(q);
    } catch (_) {}
    if (no !== ARA.sira) return;
    araCiz({ q, yerel, uzak: L_ || [], durum: L_ ? '' : navigator.onLine === false ? 'cevrimdisi' : 'hata' });
    return;
  }
  araCiz({ q, yerel, durum: 'yukleniyor' });
  const y = await araUzak(q, no);
  if (!y || no !== ARA.sira) return;
  ARA.ac = null;
  araCiz({ q, yerel, uzak: y.L || [], durum: y.hata ? (navigator.onLine === false ? 'cevrimdisi' : 'hata') : '' });
}
// Bir sonuç satırı (ad ve alt satır dış kaynaktan gelir: esc)
function araSatir(x, i) {
  const ik_ = x.ben
    ? 'konumum'
    : x.tur === 'kn'
      ? x.gc
        ? 'onay-daire'
        : 'bayrak'
      : x.tur === 'arac'
        ? 'kamyon'
        : x.tur === 'son'
          ? 'gecmis'
          : x.ik || 'konum';
  const ton = x.ben ? ' vurgu' : x.tur === 'kn' ? (x.gc ? ' olumlu' : ' vurgu') : x.tur === 'arac' ? ' bilgi' : '';
  const bz = yerKonumum(),
    uz = bz && x.ll && !x.ben && !x.gc ? kmYaz(hav(bz, x.ll)) : '';
  return (
    '<button type="button" class="satir" data-is="sec" data-no="' +
    i +
    '"><span class="satir-ik' +
    ton +
    (x.renk ? '" style="--ton:var(' + x.renk + ')' : '') +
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
  const i = KAT.findIndex(
    x =>
      (!GUV || KAT_DIZIN[x[1]]) &&
      (araKucuk(katAd(x)).startsWith(k) || araKucuk(x[1]).startsWith(k) || (KAT_DIZIN[x[1]] && T.includes(KAT_DIZIN[x[1]][0][0])))
  );
  if (i < 0) return '';
  const x = KAT[i];
  return (
    '<div class="liste ara-ozellik"><button type="button" class="satir" data-is="kat" data-no="' +
    i +
    '"><span class="satir-ik" style="--ton:var(--k-' +
    x[0] +
    ',var(--vurgu))">' +
    ik(x[0]) +
    '</span><span class="satir-govde"><span class="satir-ad">' +
    esc(katAd(x)) +
    '</span><span class="satir-alt kes">Yakındakiler' +
    (katRotaVar() ? ' ve güzergah üstündekiler' : '') +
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
    if (ARA.secim) h += liste([{ ben: 1, ad: 'Konumunuz', alt: 'Telefonun bulunduğu yer' }]);
    const son = (store.get('it_sonAra') || []).filter(x => x && Array.isArray(x.ll)).slice(0, 6);
    if (son.length)
      h +=
        '<h3 class="bolum-bas">Son aramalar</h3>' +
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
            'İl, ilçe, köy, mahalle, mezra, tepe, akaryakıt, hastane, karakol… Arama telefonun içinde yapılır, hiçbir yere gönderilmez.'
          )
        : araBos('ara', 'Yer arayın', 'Kontrol noktası, il, ilçe, köy, adres ya da işletme adı yazın.');
  } else {
    const hepsi = d.yerel.concat(d.uzak || []),
      oz = araKategori(d.q) + araOzellik(d.q);
    h += oz;
    if (hepsi.length) h += liste(hepsi);
    if (d.durum === 'kisa') {
      if (!hepsi.length) h += araBos('ara', 'Biraz daha yazın', 'Aramak için en az iki harf gerekir.');
    } else if (d.durum === 'yukleniyor') {
      h += hepsi.length
        ? '<p class="ara-bekle dipnot"><span class="donen"></span>' + (GUV ? 'Aranıyor…' : 'İnternette aranıyor…') + '</p>'
        : araBos('', 'Aranıyor…', '');
      durum = 'Aranıyor';
    } else if (d.durum === 'cevrimdisi') {
      h += hepsi.length
        ? '<div class="bildiri uyari ub-3">' +
          ik('wifi-yok') +
          '<div><b>Bağlantı yok.</b> Yalnız güzergahtaki noktalar ve konvoy araçları arandı.</div></div>'
        : araBos(
            'wifi-yok',
            'Bağlantı yok',
            'İnternet gelince yeniden arayın. Kontrol noktaları ve konvoy araçları bağlantısız da bulunur.',
            yeniden
          );
      durum = 'Bağlantı yok';
    } else if (d.durum === 'hata') {
      h += hepsi.length
        ? '<div class="bildiri tehlike ub-3">' +
          ik('hata') +
          '<div><b>İnternet araması yapılamadı.</b><div class="ub-2">' +
          yeniden +
          '</div></div></div>'
        : araBos('hata', 'Arama yapılamadı', 'Bağlantıyı denetleyip yeniden deneyin.', yeniden);
      durum = 'Arama yapılamadı';
    } else if (!hepsi.length && !oz) {
      h += araBos('ara', 'Sonuç bulunamadı', '“' + esc(d.q.slice(0, 60)) + '” için sonuç yok. Farklı yazmayı deneyin.');
      durum = 'Sonuç bulunamadı';
    }
    if (!durum && hepsi.length) durum = hepsi.length + ' sonuç';
  }
  htmlYaz($('mAraSon'), h);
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
  const sec = ARA.secim;
  ARA.secim = null;
  if (!x.ben) araSonEkle(x);
  $('mAra').value = '';
  gizle($('araTemizle'), true);
  ARA.q = '';
  ARA.son = null;
  pencereKapat('ovAra');
  if (sec) {
    sec(x.ben ? { ben: 1, ad: 'Konumunuz' } : { ad: x.ad, ll: x.ll.slice() });
    return;
  }
  poiDetay({ ll: x.ll.slice(), tur: 'yer', ad: x.ad, alt: x.alt });
  yerOdakla(x.ll);
}
// Pencere açılınca: çipler (ilk açılışta), kutudaki yazıya göre liste; kurucu yol tarifini gizlediyse "Yol tarifi al" da yok
function araAcildi() {
  katCipler($('mKat'), '');
  // dizin yazmaya başlamadan hazır olsun (açılış kayması bitince)
  if (GUV && !YA.dizin) setTimeout(() => yaDizin().catch(() => {}), 350);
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
// Seçim kipi: Ara penceresi yol tarifinin bir noktasını seçmek için açılır (çipler ve alt düğme gizli, "Konumunuz" ilk satır)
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
// ref: aramanın merkezi · sek: 'ileri' (güzergahta ileride) | 'yakin' · kaynak: '' | 'yt' (yol tarifine durak) · no: son açılış
const KS = { ref: null, i: 0, sek: 'ileri', kaynak: '', bek: 0, t: 0, yuk: false, hata: false, L: [], no: 0 };
// Güzergah (intikal rotası) var mı: yoksa "Güzergahta ileride" anlamsızdır
function katRotaVar() {
  try {
    return R.length > 1;
  } catch (_) {
    return false;
  }
}
// Arama merkezinin çevresindeki 3×3 karo (0,1°)
function katKarolar(ref) {
  const K = [];
  if (!ref) return K;
  const a = Math.floor(ref[0] * 10),
    o = Math.floor(ref[1] * 10);
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) K.push(a + x + '_' + (o + y));
  return K;
}
// Kategori penceresini açar; çevredeki karoların eksiğini sunucudan ister (bekleyen varsa 15 sn sonra yeniden)
async function katAc(i, kaynak) {
  const k = KAT[i];
  if (!k) return;
  const no = ++KS.no;
  clearTimeout(KS.t);
  const yeni = KS.i !== i || !pencereAcikMi('ovKat'); // yeni tür ya da ilk açılış: liste başa alınır
  KS.i = i;
  KS.kaynak = kaynak || '';
  KS.ref = yerKonumum() || haritaMerkez();
  KS.hata = false;
  KS.bek = 0;
  if (pencereAcikMi('ovAra')) pencereKapat('ovAra');
  KS.yuk = true;
  pencereAc('ovKat');
  if (yeni) yerBasaAl('ovKat');
  katCiz();
  /* güvenli modda (001) ve internet yokken: telefondaki dizin (515); aranan tür ve konum hiçbir yere gönderilmez */
  KS.dizin = null;
  if ((GUV || navigator.onLine === false) && KAT_DIZIN[k[1]]) {
    let L_ = null;
    try {
      L_ = await yaTurListe(KAT_DIZIN[k[1]][0], KAT_DIZIN[k[1]][1], KS.ref);
    } catch (_) {}
    if (no !== KS.no) return;
    // normal modda dizin telefona inmemişse telefonda saklı yerlere bakılır (aşağısı)
    if (L_ || GUV) {
      KS.dizin = L_ || [];
      KS.hata = !L_;
      KS.yuk = false;
      katCiz();
      return;
    }
  }
  try {
    await POI.ilk;
  } catch (_) {}
  if (no !== KS.no) return;
  const eksik = katKarolar(KS.ref).filter(q => !POI.v[q]);
  if (eksik.length && navigator.onLine === false) KS.hata = true;
  else if (eksik.length) {
    const ac = new AbortController(),
      zt = setTimeout(() => ac.abort(), 15000);
    try {
      const r = await fetch(SB + '/functions/v1/osm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({ k: eksik, ll: KS.ref, tur: 'poi' }),
        signal: ac.signal
      });
      const j = await r.json();
      if (j && j.v) {
        Object.assign(POI.v, j.v);
        poiSakla();
      }
      KS.bek = (j && j.bekleyen) || 0;
    } catch (_) {
      KS.hata = true;
    } finally {
      clearTimeout(zt);
    }
    if (no !== KS.no) return;
    if (KS.bek)
      KS.t = setTimeout(() => {
        if (pencereAcikMi('ovKat') && no === KS.no) katAc(KS.i, KS.kaynak);
      }, 15000);
  }
  KS.yuk = false;
  katCiz();
}
// Seçili kategorinin yerleri: güzergah boyunca bilinenler + çevre karolarındakiler (d/off güzergaha göre, uz merkeze uzaklık)
function katVeri() {
  const k = KAT[KS.i],
    ref = KS.ref,
    gor = new Set(),
    L_ = [];
  const ekle = p => {
    const kk = p.ll[0] + ',' + p.ll[1];
    if (gor.has(kk)) return;
    gor.add(kk);
    L_.push(p);
  };
  if (KS.dizin) KS.dizin.forEach(ekle);
  else {
    POI.L.forEach(p => {
      if (k[2].includes(p.tur)) ekle(p);
    });
    katKarolar(ref).forEach(q =>
      (POI.v[q] || []).forEach(n => {
        if (k[2].includes(n[2])) ekle(poiNesne(n));
      })
    );
  }
  L_.forEach(p => {
    if (p.d == null) {
      try {
        const r_ = project(p.ll);
        p.d = r_.d;
        p.off = r_.off;
      } catch (_) {
        p.d = 0;
        p.off = 1e9;
      }
    }
    p.uz = ref ? hav(ref, p.ll) : 0;
  });
  return L_;
}
// Bir kategori satırı
function katSatir(p, i, sek) {
  const t = POI_TUR[p.tur] || POI_TUR.yer,
    ileri = p.d - prog;
  // "varış" ile saatin arası bölünmez boşluk: dar ekranda saat tek başına alt satıra düşmesin
  const ust =
    sek === 'ileri'
      ? kmYaz(ileri) +
        ' ileride' +
        (p.off > 60 ? ' · yoldan ' + kmYaz(p.off) : ' · yol kenarında') +
        (ileri > 500 ? ' · varış\u00a0' + saatGun(yolaDevam() + (ileri / ortHiz(ileri)) * 1000).replace(' ', '\u00a0') : '')
      : kmYaz(p.uz) + ' uzakta';
  const ek = [p.marka && p.ad && p.marka !== p.ad ? p.marka : '', p.saat ? poiSaat(p.saat) : ''].filter(Boolean).join(' · ');
  return (
    '<button type="button" class="satir" data-is="sec" data-no="' +
    i +
    '"><span class="satir-ik ' +
    t[2] +
    '">' +
    ik(t[0]) +
    '</span><span class="satir-govde"><span class="satir-ad kes-2">' +
    esc(yerAdKisa(p.ad || p.marka || t[1])) +
    '</span><span class="satir-alt">' +
    esc(ust) +
    '</span>' +
    (ek ? '<span class="satir-alt kes">' + esc(yerAdKisa(ek)) + '</span>' : '') +
    '</span>' +
    ik('ileri', 'satir-ok') +
    '</button>'
  );
}
// Kategori listesini çizer (sekme, başlık, boş/yükleniyor/hata durumları)
function katCiz() {
  const k = KAT[KS.i],
    rota = katRotaVar(),
    sek = rota ? KS.sek : 'yakin';
  gizle($('katSek'), !rota);
  $('katSek')
    .querySelectorAll('button')
    .forEach(b => {
      const on = b.dataset.s === sek;
      sinifYaz(b, 'on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  const L_ = katVeri();
  const liste = (
    sek === 'ileri'
      ? L_.filter(p => p.off < (k[2].some(t => POI_TUR[t] && POI_TUR[t][3] === 1) ? 2500 : 1000) && p.d > prog + 100).sort(
          (a, b) => a.d - b.d
        )
      : L_.slice().sort((a, b) => a.uz - b.uz)
  ).slice(0, 30);
  KS.L = liste;
  const alt = KS.kaynak === 'yt' ? 'Yol tarifine durak ekleyin' : sek === 'ileri' ? 'Güzergahta ileride' : 'Yakınınızda';
  htmlYaz($('katBas'), esc(katAd(k)) + '<small>' + alt + (liste.length ? ' · ' + liste.length + ' yer' : '') + '</small>');
  const ad_ = esc(katTekil(k));
  let h;
  if (liste.length) {
    // çevre karolarının bir kısmı alınamadıysa ya da hazırlanıyorsa liste eksik olabilir: kısa not
    const not =
      KS.hata || KS.bek
        ? '<div class="bildiri uyari ara-not">' +
          ik(navigator.onLine === false ? 'wifi-yok' : 'bilgi') +
          '<div>' +
          (KS.bek
            ? 'Bu bölgenin verisi hazırlanıyor; liste kendiliğinden yenilenecek.'
            : navigator.onLine === false
              ? 'Bağlantı yok: yalnız telefonda kayıtlı yerler gösteriliyor.'
              : 'Bu bölgenin bir kısmı alınamadı; telefonda kayıtlı yerler gösteriliyor.') +
          '</div></div>'
        : '';
    h = not + '<div class="liste">' + liste.map((p, i) => katSatir(p, i, sek)).join('') + '</div>';
  } else if (KS.yuk) h = araBos('', 'Yükleniyor', 'Bu bölgenin yerleri alınıyor…');
  else if (KS.bek)
    h = araBos('', 'Hazırlanıyor', 'Bu bölgenin verisi sunucuda hazırlanıyor; liste birkaç saniye içinde kendiliğinden yenilenecek.');
  else if (KS.hata) {
    const yok = navigator.onLine === false;
    h = araBos(
      yok ? 'wifi-yok' : 'hata',
      yok ? 'Bağlantı yok' : 'Yerler alınamadı',
      yok
        ? 'Bu bölgenin yerleri telefonda kayıtlı değil. Bağlantı gelince yeniden deneyin.'
        : 'Sunucu yanıt vermedi. Biraz sonra yeniden deneyin.',
      '<button type="button" class="dugme" data-is="yeniden">' + ik('yenile') + 'Yeniden dene</button>'
    );
  } else if (sek === 'ileri')
    h = araBos(
      'yerler',
      'Güzergahta ileride yok',
      'Güzergah boyunca ileride kayıtlı ' + ad_ + ' bulunamadı.',
      '<button type="button" class="dugme" data-is="yakin">Yakınımdakilere bak</button>'
    );
  else h = araBos('yerler', 'Yakında bulunamadı', 'Bu bölgede kayıtlı ' + ad_ + ' yok.');
  htmlYaz($('katListe'), h);
}
// Kategori listesine dokunuş: yer seçimi, yeniden deneme, "Yakınımda"ya geçiş
function katTikla(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'yeniden') katAc(KS.i, KS.kaynak);
  else if (is === 'yakin') {
    KS.sek = 'yakin';
    katCiz();
  } else if (is === 'sec') {
    const p = KS.L[+b.dataset.no];
    if (!p) return;
    pencereKapat('ovKat');
    poiDetay(p);
    yerOdakla(p.ll);
  }
}
// Sıralama sekmesi (Güzergahta ileride / Yakınımda)
function katSekme(e) {
  const b = e.target.closest('button[data-s]');
  if (!b || b.dataset.s === KS.sek) return;
  KS.sek = b.dataset.s;
  katCiz();
}
// Pencere kapanınca bekleyen yenileme durur, süren yükleme sonucu yazılmaz
function katKapandi() {
  clearTimeout(KS.t);
  KS.no++;
}
