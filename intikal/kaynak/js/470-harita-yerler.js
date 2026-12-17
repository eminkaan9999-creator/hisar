// ===== Güzergah üstü yerler: akaryakıt, dinlenme, lokanta, AVM, otel, hastane… =====
const POI_TUR = {
  fuel: ['⛽', 'Akaryakıt', '#e2a63b', 1],
  services: ['🛣️', 'Dinlenme tesisi', '#2f9e6a', 1],
  rest_area: ['🅿️', 'Dinlenme alanı', '#2f9e6a', 1],
  restaurant: ['🍽️', 'Lokanta / Restoran', '#d9653b', 2],
  fast_food: ['🍔', 'Fast food', '#d9653b', 2],
  cafe: ['☕', 'Kafe', '#b07a4a', 2],
  food_court: ['🍽️', 'Yemek alanı', '#d9653b', 2],
  bakery: ['🥖', 'Fırın', '#b07a4a', 3],
  mall: ['🛍️', 'AVM', '#a46bff', 2],
  supermarket: ['🛒', 'Market', '#7a8cff', 3],
  hotel: ['🏨', 'Otel', '#4aa3df', 2],
  motel: ['🏨', 'Motel', '#4aa3df', 2],
  guest_house: ['🏠', 'Pansiyon', '#4aa3df', 3],
  hospital: ['🏥', 'Hastane', '#e0453a', 1],
  clinic: ['⚕️', 'Sağlık ocağı', '#e0453a', 3],
  pharmacy: ['💊', 'Eczane', '#2fae5a', 3],
  police: ['🚓', 'Karakol / Polis', '#3b6fe0', 2],
  toilets: ['🚻', 'WC', '#8a9bb0', 3],
  charging_station: ['🔌', 'Şarj istasyonu', '#2fae5a', 3],
  place_of_worship: ['🕌', 'Cami', '#3aa6a0', 3],
  atm: ['🏧', 'ATM', '#8a9bb0', 3],
  bank: ['🏦', 'Banka', '#8a9bb0', 3],
  car_repair: ['🔧', 'Oto tamir', '#8a9bb0', 3],
  tyres: ['🛞', 'Lastikçi', '#8a9bb0', 3]
};
const POI = {
  v: {},
  L: [],
  ly: L.layerGroup(),
  n: -1,
  yuk: false,
  goster: store.get('it_poiGoster') !== 0,
  filtre: store.get('it_poiFiltre') || null
};
// büyük veri: localStorage yerine önbellek (Cache API)
async function poiSakla() {
  try {
    const c = await caches.open('hisar-veri-v1');
    await c.put('/hisar-poi.json', new Response(JSON.stringify(POI.v), { headers: { 'Content-Type': 'application/json' } }));
  } catch (_) {}
}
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
async function poiGetir() {
  await POI.ilk;
  if (!ROUTE || !ROUTE.G || ROUTE.G.length < 2 || ROUTE.src === 'düz' || POI.yuk) return;
  POI.yuk = true;
  try {
    const K = karoListe(),
      eksik = K.filter(k => !POI.v[k]);
    if (eksik.length) {
      const ll = lastFix || pointAt(prog);
      const r = await fetch(SB + '/functions/v1/osm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({ k: eksik.slice(0, 400), ll: [+ll[0], +ll[1]], tur: 'poi' })
      });
      const j = await r.json();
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
  } catch (e) {
  } finally {
    POI.yuk = false;
  }
}
function poiIsle(ham) {
  const L_ = [];
  for (const n of ham) {
    const t = POI_TUR[n[2]];
    if (!t) continue;
    const r = project([n[0], n[1]]);
    const sinir = t[3] === 1 ? 2500 : 900;
    if (r.off > sinir) continue;
    L_.push({ ll: [n[0], n[1]], tur: n[2], ad: n[3], marka: n[4], mutfak: n[5], saat: n[6], tel: n[7], cami: n[8], d: r.d, off: r.off });
  }
  L_.sort((a, b) => a.d - b.d);
  POI.L = L_;
  poiCiz();
  yolBilgiYaz();
}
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
async function poiGorunum() {
  await POI.ilk;
  let z = 0;
  try {
    z = map.getZoom();
  } catch (_) {
    return;
  }
  if (z < 11 || POI.gyuk) return;
  const K = gorunurKarolar(),
    eksik = K.filter(k => !POI.v[k]);
  if (!eksik.length) return;
  POI.gyuk = true;
  try {
    const c = map.getCenter();
    const r = await fetch(SB + '/functions/v1/osm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ k: eksik, ll: [c.lat, c.lng], tur: 'poi' })
    });
    const j = await r.json();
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
function poiCiz() {
  POI.ly.clearLayers();
  if (!POI.goster || (!map.hasLayer(POI.ly) && !POI.ly.addTo(map))) return;
  let z = 0,
    b = null;
  try {
    z = map.getZoom();
    const k = DON.kap;
    b = k
      ? L.latLngBounds(map.containerPointToLatLng([k.x0 - 60, k.y1 + 60]), map.containerPointToLatLng([k.x1 + 60, k.y0 - 60]))
      : map.getBounds().pad(0.3);
  } catch (_) {
    return;
  }
  const sev = z >= 15 ? 3 : z >= 13 ? 2 : z >= 11 ? 1 : 0;
  if (!sev) return;
  let n = 0;
  const izgara = new Set(),
    hucre = z >= 15 ? 34 : z >= 13 ? 48 : 64;
  const liste = [];
  const gor = new Set();
  gorunurKarolar().forEach(k =>
    (POI.v[k] || []).forEach(x => {
      const kk = x[0] + ',' + x[1];
      if (gor.has(kk)) return;
      gor.add(kk);
      liste.push({ ll: [x[0], x[1]], tur: x[2], ad: x[3], marka: x[4], mutfak: x[5], saat: x[6], tel: x[7], cami: x[8] });
    })
  );
  if (z < 13 || !liste.length) {
    liste.length = 0;
    POI.L.forEach(p => {
      if (p.off < (POI_TUR[p.tur][3] === 1 ? 1500 : 400)) liste.push(p);
    });
  }
  liste.sort((a, b) => (POI_TUR[a.tur] || [0, 0, 0, 9])[3] - (POI_TUR[b.tur] || [0, 0, 0, 9])[3]);
  for (const p of liste) {
    const t = POI_TUR[p.tur];
    if (!t || t[3] > sev) continue;
    if (POI.filtre && !POI.filtre.includes(p.tur)) continue;
    if (b && !b.contains(p.ll)) continue;
    try {
      const pt = map.latLngToContainerPoint(p.ll),
        hk = Math.floor(pt.x / hucre) + '_' + Math.floor(pt.y / hucre);
      if (izgara.has(hk)) continue;
      izgara.add(hk);
    } catch (_) {}
    if (++n > 250) break;
    const m = L.marker(p.ll, {
      icon: L.divIcon({
        className: '',
        html: '<div class="poiI" style="--c:' + t[2] + '">' + t[0] + '</div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      }),
      zIndexOffset: 150
    });
    m.on('click', () => poiDetay(p));
    POI.ly.addLayer(m);
  }
}
function poiDetay(p) {
  if (p.d == null) {
    try {
      const r_ = project(p.ll);
      p.d = r_.d;
      p.off = r_.off;
    } catch (_) {
      p.d = prog;
      p.off = 1e9;
    }
  }
  const t = POI_TUR[p.tur],
    yolda = p.off < 3000,
    ileri = yolda ? p.d - prog : 0;
  const sat = (a, b) => (b ? '<div class="pdS"><span>' + a + '</span><b>' + esc(b) + '</b></div>' : '');
  const mt = {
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
  const mut = (p.mutfak || '')
    .split(';')
    .map(x => mt[x.trim()] || x.trim())
    .filter(Boolean)
    .join(', ');
  $('pdBas').innerHTML = t[0] + ' ' + esc(p.ad || t[1]);
  $('pdIc').innerHTML =
    sat('Tür', t[1] + (p.cami ? ' (cami)' : '')) +
    sat('Marka / işletme', p.marka) +
    sat('Mutfak', mut) +
    sat(
      'Çalışma saatleri',
      p.saat
        ? p.saat
            .replace(/Mo/g, 'Pzt')
            .replace(/Tu/g, 'Sal')
            .replace(/We/g, 'Çar')
            .replace(/Th/g, 'Per')
            .replace(/Fr/g, 'Cum')
            .replace(/Sa/g, 'Cmt')
            .replace(/Su/g, 'Paz')
            .replace(/off/g, 'kapalı')
        : ''
    ) +
    sat('Telefon', p.tel) +
    (yolda
      ? sat(
          'Güzergaha göre',
          ileri > 50
            ? Math.round(ileri / 100) / 10 + ' km ileride'
            : ileri < -50
              ? Math.round(-ileri / 100) / 10 + ' km geride'
              : 'şu an buradasınız'
        ) +
        sat('Yola uzaklık', p.off < 60 ? 'yol kenarında' : Math.round(p.off / 10) * 10 + ' m') +
        sat('Tahmini varış', ileri > 500 ? '~' + hm(Date.now() + (ileri / ortHiz()) * 1000) : '')
      : sat('Güzergah dışında', lastFix ? 'konvoya kuş uçuşu ' + (hav(lastFix, p.ll) / 1000).toFixed(1) + ' km' : '') +
        sat('İl / ilçe', ''));
  $('pdTel').hidden = !p.tel;
  $('pdTel').href = 'tel:' + (p.tel || '').replace(/[^\d+]/g, '');
  $('pdYol').removeAttribute('href');
  $('pdYol').onclick = e => {
    e.preventDefault();
    $('ovPoi').classList.remove('open');
    ytAc({ ad: p.ad || t[1], ll: p.ll });
  };
  $('pdMola').hidden = !(watchId != null && lastFix && hav(lastFix, p.ll) < 1500);
  $('pdMola').onclick = () => {
    $('ovPoi').classList.remove('open');
    yolMolaBaslat();
  };
  $('pdDurak').textContent = document.body.classList.contains('ytAcik') ? '📍 Yol tarifine durak ekle' : '📍 Güzergaha durak ekle';
  $('pdDurak').onclick = () => {
    $('ovPoi').classList.remove('open');
    if (document.body.classList.contains('ytAcik')) {
      YT.n.splice(YT.n.length - 1, 0, { ad: p.ad || t[1], ll: p.ll });
      ytUstCiz();
      ytHesapla();
      toast('Durak eklendi: ' + (p.ad || t[1]));
    } else {
      dzAc();
      dzEkleTaslak(p.ll, p.ad || t[1]);
    }
  };
  $('ovPoi').classList.add('open');
}
// sıradaki önemli yerler (yol şeridi için)
function poiSiradaki(tur) {
  return POI.L.find(p => tur.includes(p.tur) && p.d > prog + 200);
}
function poiFiltreAc() {
  const tumu = Object.keys(POI_TUR),
    f = POI.filtre || tumu;
  $('pfIc').innerHTML =
    '<label class="pfS"><input type="checkbox" id="pfGoster" ' +
    (POI.goster ? 'checked' : '') +
    '> <b>Haritada göster</b></label>' +
    tumu
      .map(
        k =>
          '<label class="pfS"><input type="checkbox" data-k="' +
          k +
          '" ' +
          (f.includes(k) ? 'checked' : '') +
          '> ' +
          POI_TUR[k][0] +
          ' ' +
          POI_TUR[k][1] +
          '</label>'
      )
      .join('');
  $('pfOzet').textContent = POI.top
    ? 'Güzergah boyunca ' +
      POI.L.length +
      ' yer · veri ' +
      POI.hazir +
      '/' +
      POI.top +
      ' bölge hazır' +
      (POI.hazir < POI.top ? ' (kalanı sunucuda alınıyor)' : '')
    : 'Veri yükleniyor…';
  $('ovMenu').classList.remove('open');
  $('ovPoiF').classList.add('open');
}
function poiFiltreKaydet() {
  POI.goster = $('pfGoster').checked;
  store.set('it_poiGoster', POI.goster ? 1 : 0);
  const s_ = [...$('pfIc').querySelectorAll('input[data-k]')].filter(x => x.checked).map(x => x.dataset.k);
  POI.filtre = s_.length === Object.keys(POI_TUR).length ? null : s_;
  store.set('it_poiFiltre', POI.filtre);
  poiCiz();
  yolBilgiYaz();
  $('ovPoiF').classList.remove('open');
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
