// ===== Güzergah üstü yerler: veri (sunucudaki OSM karoları), harita simgeleri, yer ayrıntısı (#ovPoi), süzgeç (#ovPoiF) =====
// Veri 0,1°'lik karolardır; her kayıt [enlem, boylam, tür, ad, marka, mutfak, saat, telefon, cami]. Büyük olduğu için
// localStorage yerine önbellekte (Cache API) saklanır. Dış kaynaktan gelen adlar esc() ile ve en çok 80 harf yazılır.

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
// v: karolar · L: güzergah boyuncakiler (d: güzergahtaki yeri, off: yola uzaklığı) · m: haritadaki simgeler · ak: ayrıntısı açık yer
const POI = {
  v: {},
  L: [],
  ly: L.layerGroup(),
  m: new Map(),
  ikon: {},
  n: -1,
  yuk: false,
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
  if (GUV && GUV_KAPALI.includes(id)) return false; /* güvenli modda kapalı (001) */
  const s = $(id);
  return !s || !s.hidden;
}
// Dış kaynaktan gelen adı kısaltır (uzun ad ekranı ve kaydı şişirmesin)
function yerAdKisa(s) {
  return String(s == null ? '' : s).slice(0, 80);
}
// Telefonun bilinen konumu: GPS süzgecininki (2 dakikadan yeniyse), yoksa takibin son konumu; bilinmiyorsa null
function yerKonumum() {
  try {
    return (GM.ll && Date.now() - GM.t < 120000 && GM.ll) || lastFix || null;
  } catch (_) {
    return lastFix || null;
  }
}
// Karodaki ham kaydı yer nesnesine çevirir
function poiNesne(n) {
  return { ll: [+n[0], +n[1]], tur: n[2], ad: yerAdKisa(n[3]), marka: yerAdKisa(n[4]), mutfak: n[5], saat: n[6], tel: n[7], cami: n[8] };
}
// Çalışma saatlerini Türkçeleştirir (OSM: Mo-Fr 08:00-18:00; Sa off)
function poiSaat(s) {
  const G = { Mo: 'Pzt', Tu: 'Sal', We: 'Çar', Th: 'Per', Fr: 'Cum', Sa: 'Cmt', Su: 'Paz', PH: 'Bayram', off: 'kapalı' };
  return String(s || '')
    .slice(0, 120)
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, x => G[x])
    .replace(/24\/7/g, '7 gün 24 saat');
}
// Büyük veri: localStorage yerine önbellek (Cache API)
async function poiSakla() {
  try {
    const c = await caches.open('hisar-veri-v1');
    await c.put('/hisar-poi.json', new Response(JSON.stringify(POI.v), { headers: { 'Content-Type': 'application/json' } }));
  } catch (_) {}
}
// Telefonda saklanan karoları yükler (eski localStorage kaydı silinir)
async function poiYukleYerel() {
  try {
    const c = await caches.open('hisar-veri-v1'),
      r = await c.match('/hisar-poi.json');
    if (r) {
      const v = await r.json();
      POI.v = Object.assign(v, POI.v);
    }
  } catch (_) {}
  try {
    localStorage.removeItem('it_poi1');
  } catch (_) {}
}
POI.ilk = poiYukleYerel();
// Sunucuya karo isteği (osm işlevi); 30 sn'de yanıt gelmezse vazgeçilir
async function poiIste(k, ll) {
  if (GUV) return null; /* güvenli mod (001): yerler OpenStreetMap'ten (sunucu üzerinden) istenmez; telefonda saklı olanlar kullanılır */
  const ac = new AbortController(),
    zt = setTimeout(() => ac.abort(), 30000);
  try {
    const r = await fetch(SB + '/functions/v1/osm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ k, ll, tur: 'poi' }),
      signal: ac.signal
    });
    return await r.json();
  } finally {
    clearTimeout(zt);
  }
}
// Güzergah boyunca karoları getirir (eksikleri sunucudan) ve güzergaha yakın yerleri ayıklar
async function poiGetir() {
  await POI.ilk;
  if (!ROUTE || !ROUTE.G || ROUTE.G.length < 2 || ROUTE.src === 'düz' || POI.yuk) return;
  POI.yuk = true;
  try {
    const K = karoListe(),
      eksik = K.filter(k => !POI.v[k]);
    if (eksik.length && navigator.onLine !== false && !GUV) {
      const ll = lastFix || pointAt(prog);
      const j = await poiIste(eksik.slice(0, 400), [+ll[0], +ll[1]]);
      if (j && j.v) {
        Object.assign(POI.v, j.v);
        poiSakla();
      }
      POI.bek = (j && j.bekleyen) || 0;
    }
    POI.hazir = K.filter(k => POI.v[k]).length;
    POI.top = K.length;
    const ham = [];
    K.forEach(k => (POI.v[k] || []).forEach(n => ham.push(n)));
    if (ham.length !== POI.n) {
      POI.n = ham.length;
      poiIsle(ham);
    }
  } catch (_) {
  } finally {
    POI.yuk = false;
  }
}
// Güzergaha yakın yerleri sıralı listeye koyar (önemli türler 2,5 km'ye, diğerleri 900 m'ye kadar)
function poiIsle(ham) {
  const L_ = [];
  for (const n of ham) {
    const t = POI_TUR[n[2]];
    if (!t) continue;
    const r = project([n[0], n[1]]);
    if (r.off > (t[3] === 1 ? 2500 : 900)) continue;
    const p = poiNesne(n);
    p.d = r.d;
    p.off = r.off;
    L_.push(p);
  }
  L_.sort((a, b) => a.d - b.d);
  POI.L = L_;
  poiCiz();
  yolBilgiYaz();
}
// Haritada görünen karolar (çok genişse boş: o yakınlıkta yer simgesi çizilmez)
function gorunurKarolar() {
  let b;
  try {
    b = map.getBounds();
  } catch (_) {
    return [];
  }
  const K = [];
  const s = Math.floor(b.getSouth() * 10),
    n = Math.floor(b.getNorth() * 10),
    w = Math.floor(b.getWest() * 10),
    e = Math.floor(b.getEast() * 10);
  if ((n - s + 1) * (e - w + 1) > 48) return [];
  for (let a = s; a <= n; a++) for (let o = w; o <= e; o++) K.push(a + '_' + o);
  return K;
}
// Yakınlaştırılan bölgenin eksik karolarını ister; sunucu hazırlıyorsa 20 sn sonra yeniden
async function poiGorunum() {
  await POI.ilk;
  let z, c;
  try {
    z = map.getZoom();
    c = map.getCenter();
  } catch (_) {
    return;
  }
  if (GUV || z < 11 || POI.gyuk || navigator.onLine === false) return;
  const eksik = gorunurKarolar().filter(k => !POI.v[k]);
  if (!eksik.length) return;
  POI.gyuk = true;
  try {
    const j = await poiIste(eksik, [c.lat, c.lng]);
    if (j && j.v && Object.keys(j.v).length) {
      Object.assign(POI.v, j.v);
      poiSakla();
      poiCiz();
    }
    POI.gbek = (j && j.bekleyen) || 0;
    if (POI.gbek) {
      clearTimeout(POI.gt);
      POI.gt = setTimeout(poiGorunum, 20000);
      if (!POI.gUyari) {
        POI.gUyari = 1;
        toast('Bu bölgenin yerleri yükleniyor…');
      }
    }
  } catch (_) {
  } finally {
    POI.gyuk = false;
  }
}
// Türün harita simgesi (tür başına bir kez kurulur; kök 0×0, simge noktanın ortasında)
function poiIkon(tur) {
  if (!POI.ikon[tur]) {
    const t = POI_TUR[tur] || POI_TUR.yer;
    POI.ikon[tur] = L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="yer-isaret ' + t[2] + '">' + ik(t[0]) + '</div>' });
  }
  return POI.ikon[tur];
}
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
// Yer simgelerini çizer: yakınlığa göre önemli türler, ızgarayla seyreltilmiş, en çok 250; değişmeyen simgeye dokunulmaz
function poiCiz() {
  const gor = new Set();
  const a = POI.goster ? poiAlan() : null;
  const sev = !a ? 0 : a.z >= 15 ? 3 : a.z >= 13 ? 2 : a.z >= 11 ? 1 : 0;
  if (sev) {
    if (!map.hasLayer(POI.ly)) POI.ly.addTo(map);
    const izgara = new Set(),
      hucre = a.z >= 15 ? 34 : a.z >= 13 ? 48 : 64;
    let liste = [];
    const tek = new Set();
    gorunurKarolar().forEach(k =>
      (POI.v[k] || []).forEach(x => {
        const kk = x[0] + ',' + x[1];
        if (tek.has(kk)) return;
        tek.add(kk);
        liste.push(poiNesne(x));
      })
    );
    if (a.z < 13 || !liste.length) liste = POI.L.filter(p => p.off < (POI_TUR[p.tur][3] === 1 ? 1500 : 400));
    liste.sort((x, y) => (POI_TUR[x.tur] || POI_TUR.yer)[3] - (POI_TUR[y.tur] || POI_TUR.yer)[3]);
    for (const p of liste) {
      const t = POI_TUR[p.tur];
      if (!t || t[3] > sev || p.tur === 'police') continue; // karakolları 110 çizer
      if (POI.filtre && !POI.filtre.includes(p.tur)) continue;
      if (!a.b.contains(p.ll)) continue;
      try {
        const pt = map.latLngToContainerPoint(p.ll),
          hk = Math.floor(pt.x / hucre) + '_' + Math.floor(pt.y / hucre);
        if (izgara.has(hk)) continue;
        izgara.add(hk);
      } catch (_) {}
      const kk = p.ll[0] + ',' + p.ll[1] + ',' + p.tur;
      gor.add(kk);
      let m = POI.m.get(kk);
      if (!m) {
        m = L.marker(p.ll, { icon: poiIkon(p.tur), zIndexOffset: 150, keyboard: false });
        m.on('click', () => poiDetay(m._p));
        POI.m.set(kk, m);
        POI.ly.addLayer(m);
      }
      m._p = p;
      if (gor.size >= 250) break;
    }
  }
  for (const [kk, m] of POI.m)
    if (!gor.has(kk)) {
      POI.ly.removeLayer(m);
      POI.m.delete(kk);
    }
}
// Mesafeyi gösterge biçimine çevirir: "12.4<small>km</small>"
function poiMesafe(m) {
  const [s, b] = kmYaz(m).split(' ');
  return s + '<small>' + b + '</small>';
}
// Yer ayrıntısı penceresini doldurup açar (güzergaha göre konumu, varış saati, çalışma saatleri, telefon)
function poiDetay(p) {
  if (!p || !p.ll) return;
  const t = POI_TUR[p.tur] || POI_TUR.yer;
  if (p.d == null || p.off == null) {
    try {
      const r_ = project(p.ll);
      p.d = r_.d;
      p.off = r_.off;
    } catch (_) {
      p.d = prog;
      p.off = 1e9;
    }
  }
  POI.ak = p;
  const ad_ = yerAdKisa(p.ad || p.marka || t[1]);
  const alt =
    p.tur === 'yer'
      ? yerAdKisa(p.alt || 'Aranan yer')
      : [t[1], p.marka && p.ad && p.marka !== p.ad ? yerAdKisa(p.marka) : '', p.cami && p.tur !== 'place_of_worship' ? 'camisi var' : '']
          .filter(Boolean)
          .join(' · ');
  htmlYaz($('pdBas'), esc(ad_) + '<small>' + esc(alt) + '</small>');
  const gos = (ad, sayi) =>
    '<div class="gosterge kucuk"><span class="gosterge-ad">' + ad + '</span><b class="gosterge-sayi">' + sayi + '</b></div>';
  let g = '',
    not_ = '';
  const yolda = p.off < 3000 && katRotaVar();
  if (yolda) {
    const ileri = p.d - prog;
    g += Math.abs(ileri) > 50 ? gos(ileri > 0 ? 'İleride' : 'Geride', poiMesafe(Math.abs(ileri))) : gos('Güzergahta', 'Burada');
    g += gos('Yoldan', poiMesafe(p.off));
    if (ileri > 500) g += gos('Varış', hm(Date.now() + (ileri / ortHiz()) * 1000));
  } else {
    const bz = yerKonumum();
    if (bz) g += gos('Kuş uçuşu', poiMesafe(hav(bz, p.ll)));
    if (katRotaVar()) not_ = '<p class="dipnot">Güzergahın dışında (yola 3 km’den uzak).</p>';
  }
  const sat = (ikon, deger, etiket) =>
    '<div class="satir sikisik"><span class="satir-ik">' +
    ik(ikon) +
    '</span><span class="satir-govde"><span class="satir-ad">' +
    esc(deger) +
    '</span><span class="satir-alt">' +
    etiket +
    '</span></span></div>';
  const MT = {
    turkish: 'Türk mutfağı',
    kebab: 'Kebap',
    pizza: 'Pizza',
    burger: 'Burger',
    chicken: 'Tavuk',
    coffee_shop: 'Kahve',
    regional: 'Yöresel',
    fish: 'Balık',
    pide: 'Pide',
    lahmacun: 'Lahmacun',
    doner: 'Döner',
    soup: 'Çorba',
    breakfast: 'Kahvaltı'
  };
  const mut = String(p.mutfak || '')
    .split(';')
    .map(x => MT[x.trim()] || x.trim())
    .filter(Boolean)
    .join(', ')
    .slice(0, 80);
  let s = '';
  if (p.saat) s += sat('saat', poiSaat(p.saat), 'Çalışma saatleri');
  if (mut) s += sat('lokanta', mut, 'Mutfak');
  htmlYaz($('pdIc'), (g ? '<div class="gostergeler">' + g + '</div>' : '') + not_ + (s ? '<div class="liste">' + s + '</div>' : ''));
  const tel = String(p.tel || '')
    .split(/[;,]/)[0]
    .trim()
    .slice(0, 30);
  const tl = $('pdTel');
  gizle(tl, !tel);
  tl.href = 'tel:' + tel.replace(/[^\d+]/g, '');
  tl.setAttribute('aria-label', 'Telefonla ara: ' + tel);
  yaz(tl.querySelector('span'), tel);
  const mola = watchId != null && !!lastFix && hav(lastFix, p.ll) < 1500;
  gizle($('pdMola'), !mola);
  gizle($('pdEk'), !tel && !mola);
  // "Durak ekle" yol tarifi açıkken ona, değilse güzergah düzenleyicisine ekler; menüde gizli işe kapı olmaz
  const durakYok = !document.body.classList.contains('ytAcik') && !yerKapiAcik('bDuzenle'),
    yolYok = !yerKapiAcik('bYt');
  // hızlı konvoy güzergahı herkes için değiştirir: "Yola çık" seçeneklerindeki gibi yalnız komutana (560 YOLA_CIK)
  const gitYok = watchId != null || !menuSatirAcik('bHizli') || !menuKomutanMi();
  gizle($('pdGit'), gitYok);
  gizle($('pdDurak'), durakYok);
  gizle($('pdYol'), yolYok);
  gizle($('pdAlt'), p.yalin || (durakYok && yolYok && gitYok)); // radar ve bildirilen (110) bir hedef değildir
  $('pdYol').href = 'geo:' + (+p.ll[0]).toFixed(6) + ',' + (+p.ll[1]).toFixed(6);
  pencereAc('ovPoi');
  yerBasaAl('ovPoi');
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
    document.body.classList.add('yerAcik');
    const z = Math.max(map.getZoom(), 14),
      sh = $('ovPoi').querySelector('.sheet'),
      kart = sh && innerHeight > innerWidth ? sh.offsetHeight : 0 /* yatayda kart sağ sütundadır */,
      kap = map.getSize().y,
      orta = (NAVP.ust + (kap - Math.max(kart, NAVP.alt))) / 2;
    map.setView(map.unproject(map.project(ll, z).add([0, kap / 2 - orta]), z), z);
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
    if ((watchId != null || CS.izle) && !document.body.classList.contains('ytAcik')) ortala();
  }
});
// Ayrıntısı açık yerin adı
function poiAkAd() {
  const p = POI.ak;
  return p ? yerAdKisa(p.ad || p.marka || (POI_TUR[p.tur] || POI_TUR.yer)[1]) : '';
}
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
  if (document.body.classList.contains('ytAcik')) ytDurakEkle({ ad: poiAkAd(), ll: p.ll.slice() });
  else {
    dzAc();
    dzEkleTaslak(p.ll.slice(), poiAkAd());
  }
}
// "Burada mola ver"
function poiMola() {
  pencereKapat('ovPoi');
  yolMolaBaslat();
}
// Sıradaki önemli yerler (yol şeridi için)
function poiSiradaki(tur) {
  return POI.L.find(p => tur.includes(p.tur) && p.d > prog + 200);
}
// Süzgeç penceresinin içeriği (ilk açılışta bir kez kurulur)
function poiFiltreKur() {
  const ic = $('pfIc');
  if (ic.dataset.kuruldu) return;
  ic.dataset.kuruldu = '1';
  ic.innerHTML =
    '<div class="liste"><label class="satir secim"><input type="checkbox" id="pfGoster"><i></i><span class="satir-govde"><span class="satir-ad">Yer simgelerini haritada göster</span><span class="satir-alt">Kapalıyken haritaya hiçbir yer simgesi çizilmez</span></span></label></div>' +
    '<div class="sira iki-uc ub-4"><span class="dipnot" id="pfSayi"></span><button type="button" class="dugme sessiz kucuk yer-hepsi" data-is="hepsi" id="pfHepsi">Tümünü seç</button></div>' +
    POI_GRUP.map(
      g =>
        '<h3 class="bolum-bas">' +
        g[0] +
        '</h3><div class="liste">' +
        g[1]
          .map(
            k =>
              '<label class="satir secim sikisik"><input type="checkbox" data-k="' +
              k +
              '"><i></i><span class="satir-ik ' +
              POI_TUR[k][2] +
              '">' +
              ik(POI_TUR[k][0]) +
              '</span><span class="satir-govde"><span class="satir-ad">' +
              POI_TUR[k][1] +
              '</span></span></label>'
          )
          .join('') +
        '</div>'
    ).join('');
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
  K.forEach(x => (x.disabled = !acik));
  $('pfHepsi').disabled = !acik;
  yaz($('pfHepsi'), n === K.length ? 'Tümünü kaldır' : 'Tümünü seç');
  yaz($('pfSayi'), acik ? n + ' / ' + K.length + ' tür gösterilecek' : 'Yer simgeleri gizlenecek');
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
  yaz(
    $('pfOzet'),
    !ROUTE || !ROUTE.G
      ? 'Güzergah yüklenince boyunca uzanan yerler de alınır. Şimdilik haritada yakınlaştırdığınız bölgenin yerleri görünür.'
      : POI.top
        ? 'Güzergah boyunca ' +
          POI.L.length +
          ' yer' +
          (POI.hazir < POI.top ? ' · ' + POI.top + ' bölgeden ' + POI.hazir + ' tanesi hazır (kalanı sunucudan alınıyor)' : '')
        : 'Güzergah boyunca yerler alınıyor…'
  );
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
  yolBilgiYaz();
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
      poiGorunum();
    }, 250);
  });
} catch (_) {}
setTimeout(poiGetir, 6000);
setInterval(() => {
  if (!document.hidden && ROUTE && ROUTE.G && (POI.n < 0 || POI.hazir < POI.top)) poiGetir();
}, 60000);
