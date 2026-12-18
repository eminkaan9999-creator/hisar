// ---- Güzergahtaki trafik ışıkları ve radarlar (OpenStreetMap)  ----
const OSM = { isik: [], radar: [], y: null, lyI: L.layerGroup(), lyR: L.layerGroup(), uyari: {} };
OSM.lyR.addTo(map);
/* radar ve trafik ışığı işaretleri: tasarım sisteminin simgeleri (uzak görünümde küçülür: .hrt-kucuk) */
const RADAR_IK = L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="hrt-radar"><i>' + ik('radar-kamera') + '</i></div>' });
const ISIK_IK = L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="hrt-isik"><i>' + ik('trafik-isigi') + '</i></div>' });
// Güzergâhı Overpass sorgusu için ~90 km'lik parçalara böler
function osmParcalar() {
  const P = [];
  let cur = [],
    uz = 0,
    son = null;
  for (const ll of ROUTE.G) {
    if (son) {
      const d = hav(son, ll);
      if (d < 1500 && cur.length) continue;
      uz += d;
    }
    cur.push(ll);
    son = ll;
    if (uz > 90000) {
      P.push(cur);
      cur = [ll];
      uz = 0;
    }
  }
  if (cur.length > 1) P.push(cur);
  return P;
}
// Bir parça için radar ve trafik ışığı Overpass sorgusu
function osmSorgu(pts) {
  const pl = pts.map(p => p[0].toFixed(4) + ',' + p[1].toFixed(4)).join(',');
  return (
    '[out:json][timeout:25];(node(around:60,' +
    pl +
    ')["highway"="speed_camera"];node(around:40,' +
    pl +
    ')["highway"="traffic_signals"];);out body;'
  );
}
const OSM_SUN = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];
// Sorguyu sırayla Overpass sunucularına gönderir; ilk yanıt verenin sonucu döner (hepsi başarısızsa null)
async function osmIstek(q) {
  for (const u of OSM_SUN) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 30000);
      const r = await fetch(u, {
        method: 'POST',
        body: 'data=' + encodeURIComponent(q),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        signal: ac.signal
      });
      clearTimeout(t);
      if (!r.ok) continue;
      const j = await r.json();
      return j.elements || [];
    } catch (_) {}
  }
  return null;
}
// Yedek yol: sunucu önbelleği boşsa radar ve ışıkları doğrudan Overpass'tan alır (7 gün saklanır)
async function osmEski(zorla) {
  if (GUV) return; /* güvenli mod (001): Overpass'a istek gitmez */
  if (!ROUTE || !ROUTE.G || ROUTE.G.length < 2 || OSM.yukleniyor) return;
  if (ROUTE.src === 'düz') {
    OSM.durum = 'Radar için yol verisi bekleniyor';
    yolBilgiYaz();
    if (zorla) toast('Önce yol verisi gerekli; bağlantı varken uygulamayı yeniden açın');
    return;
  }
  const key = 'it_osm2_' + Math.round(ROUTE.G.length) + '_' + ROUTE.G[0][0].toFixed(2);
  const c = store.get(key);
  if (c && !zorla && Date.now() - c.t < 7 * 864e5) {
    osmIsle(c.e);
    return;
  }
  OSM.yukleniyor = true;
  const P = osmParcalar(),
    hep = [];
  let ok = 0;
  for (let i = 0; i < P.length; i++) {
    OSM.durum = 'Radar ve ışıklar yükleniyor… %' + Math.round((i / P.length) * 100);
    yolBilgiYaz();
    const e = await osmIstek(osmSorgu(P[i]));
    if (e) {
      ok++;
      e.forEach(n =>
        hep.push({
          a: n.lat,
          o: n.lon,
          t: n.tags && n.tags.highway === 'traffic_signals' ? 'i' : 'r',
          m: (n.tags && n.tags.maxspeed) || ''
        })
      );
    }
    if (hep.length) osmIsle(hep.slice());
  }
  OSM.yukleniyor = false;
  if (!ok) {
    OSM.durum = 'Radar verisi alınamadı (menüden yenileyin)';
    yolBilgiYaz();
    return;
  }
  OSM.durum = '';
  try {
    store.set(key, { t: Date.now(), e: hep });
  } catch (_) {}
  osmIsle(hep);
  if (zorla) toast(OSM.radar.length + ' radar, ' + OSM.isik.length + ' trafik ışığı yüklendi');
}
// Işık ve radar: sunucudaki karo önbelleğinden (Overpass meşgulse sunucu kendisi tekrar dener).
// Sunucu bekleyen bölgeyi bitiremiyorsa yoklama 1 dk'dan 5 dk'ya uzar ve ilerleme olmadan en çok 10 kez denenir (R3-19);
// telefonda yalnız geçerli güzergâhın bölgeleri saklanır (tek anahtar dolup bütün önbelleği silmesin).
const KR = { v: store.get('it_karo1') || {}, n: -1, bek: 0, yuk: false, dene: 0, sonraT: 0 };
// Bir konumun 0,1° bölge anahtarı
const karoK = (a, o) => Math.floor(a * 10) + '_' + Math.floor(o * 10);
// Güzergâhın geçtiği bölgelerin anahtarları (sırasıyla, tekrarsız)
function karoListe() {
  const G = ROUTE.G,
    K = [],
    gor = new Set();
  const ek = (a, o) => {
    const k = karoK(a, o);
    if (!gor.has(k)) {
      gor.add(k);
      K.push(k);
    }
  };
  for (let i = 0; i < G.length; i++) {
    ek(G[i][0], G[i][1]);
    if (i + 1 < G.length) {
      const da = G[i + 1][0] - G[i][0],
        dob = G[i + 1][1] - G[i][1],
        n = Math.ceil(Math.max(Math.abs(da), Math.abs(dob)) / 0.003);
      for (let j = 1; j < n; j++) ek(G[i][0] + (da * j) / n, G[i][1] + (dob * j) / n);
    }
  }
  return K;
}
// Güzergâhtaki radar ve ışıkları sunucunun bölge önbelleğinden alır, haritaya ve yol bilgisine işler
async function karoGetir(zorla) {
  if (!ROUTE || !ROUTE.G || ROUTE.G.length < 2 || ROUTE.src === 'düz' || KR.yuk) return;
  if (zorla) KR.dene = 0;
  else if (Date.now() < KR.sonraT || KR.dene >= 10) return;
  KR.yuk = true;
  let ilerledi = false;
  try {
    /* güvenli mod (001): radar ve ışık verisi (OpenStreetMap, sunucu üzerinden) istenmez; yalnız telefonda saklı olan kullanılır */
    const K = karoListe(),
      eksik = GUV ? [] : K.filter(k => !KR.v[k]);
    if (eksik.length) {
      const ll = lastFix || pointAt(prog);
      const r = await fetch(SB + '/functions/v1/osm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({ k: eksik.slice(0, 400), ll: [+ll[0], +ll[1]] })
      });
      const j = await r.json();
      if (j && j.v) {
        ilerledi = Object.keys(j.v).some(k => !KR.v[k]);
        Object.assign(KR.v, j.v);
        try {
          const sak = {};
          K.forEach(k => {
            if (KR.v[k]) sak[k] = KR.v[k];
          });
          store.set('it_karo1', sak);
        } catch (_) {}
      }
      KR.bek = (j && j.bekleyen) || 0;
    }
    const haz = K.filter(k => KR.v[k]).length;
    OSM.durum = haz < K.length && !GUV ? 'Işık ve radar verisi: ' + haz + '/' + K.length + ' bölge hazır, kalanı sunucuda alınıyor' : '';
    if (haz < K.length && !ilerledi && !GUV) karoBekle();
    else KR.dene = 0;
    const ham = [];
    K.forEach(k => (KR.v[k] || []).forEach(n => ham.push({ a: n[0], o: n[1], t: n[2], m: n[3] || '' })));
    if (haz && ham.length !== KR.n) {
      KR.n = ham.length;
      osmIsle(ham);
      if (zorla) toast(OSM.radar.length + ' radar, ' + OSM.isik.length + ' trafik ışığı');
    } else {
      if (!haz && !OSM.ham) osmEski(false);
      yolBilgiYaz();
      if (zorla && !haz) toast('Harita sunucuları meşgul; veri gelince kendiliğinden yüklenecek');
    }
  } catch (e) {
    karoBekle();
    if (!OSM.ham) osmEski(false);
  } finally {
    KR.yuk = false;
  }
}
// İlerleme olmayan yoklamadan sonra bekleme: 1, 2, 4 dk, sonra 5 dk
function karoBekle() {
  KR.dene++;
  KR.sonraT = Date.now() + Math.min(5 * 60000, 60000 * 2 ** (KR.dene - 1));
}
// Menüdeki "Radar ve ışıkları yenile" ve güzergâh değişimi buradan çağırır
async function osmGetir(zorla) {
  karoGetir(zorla);
}
setInterval(() => {
  if (!document.hidden && ROUTE && ROUTE.G && ROUTE.G.length > 1 && (OSM.durum || KR.n < 0)) karoGetir(false);
}, 60000);
// Ham radar/ışık listesini saklar ve güzergâha göre yeniden yerleştirir
function osmIsle(e) {
  OSM.ham = e;
  OSM.y = null;
  osmKonumla();
}
// Güzergâha 120 m'den yakın radar ve ışıkları güzergâh üzerindeki mesafeleriyle işaretler
function osmKonumla() {
  if (!OSM.ham || OSM.y === yon) return;
  OSM.y = yon;
  OSM.isik = [];
  OSM.radar = [];
  OSM.lyI.clearLayers();
  OSM.lyR.clearLayers();
  for (const n of OSM.ham) {
    const ll = [n.a, n.o],
      r = project(ll);
    if (r.off > 120) continue;
    const x = { ll, d: r.d, m: n.m };
    if (n.t === 'i') {
      if (OSM.isik.some(z => Math.abs(z.d - x.d) < 60)) continue;
      OSM.isik.push(x);
      OSM.lyI.addLayer(L.marker(ll, { icon: ISIK_IK, interactive: false, zIndexOffset: 100 }));
    } else {
      OSM.radar.push(x);
      OSM.lyR.addLayer(L.marker(ll, { icon: RADAR_IK, interactive: false, zIndexOffset: 200 }));
    }
  }
  OSM.isik.sort((a, b) => a.d - b.d);
  OSM.radar.sort((a, b) => a.d - b.d);
  osmZoom();
  render(false);
}
// Uzak görünümde (yakınlık < 10) ışıklar gizlenir, radarlar küçülür
function osmZoom() {
  try {
    const z = map.getZoom();
    if (z >= 10) {
      if (!map.hasLayer(OSM.lyI)) OSM.lyI.addTo(map);
    } else if (map.hasLayer(OSM.lyI)) map.removeLayer(OSM.lyI);
    sinifYaz(map.getContainer(), 'hrt-kucuk', z < 10);
  } catch (e) {}
}
map.on('zoomend', osmZoom);
// Paneldeki yol bilgisi: sıradaki radar, 5 km içindeki ışıklar ve güzergâh üstündeki ilk yakıt / mola / yemek / hastane (dokununca ayrıntı)
function yolBilgiYaz() {
  const el = $('yolBilgi');
  if (!el) return;
  const mesafe = m => (m < 1000 ? Math.max(0, Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km'),
    not = OSM.durum ? '<p class="dipnot">' + esc(OSM.durum) + '</p>' : '';
  /* çip yazısı: dar sütuna sığmazsa "…" ile kısalır; gizli ön ek ekran okuyucuya neyin yazıldığını söyler */
  const yazi = (gizli, gorunen) =>
    '<span class="hrt-yazi">' + (gizli ? '<span class="gorunmez">' + gizli + '</span>' : '') + gorunen + '</span>';
  let t = '',
    r = null;
  if (OSM.ham) {
    r = OSM.radar.find(x => x.d > prog - 30);
    const n = OSM.isik.filter(x => x.d > prog - 20 && x.d < prog + 5000).length;
    t += r
      ? '<span class="cip' +
        (r.d - prog < 1000 ? ' tehlike' : '') +
        '">' +
        ik('radar-kamera') +
        yazi('Radar ', mesafe(r.d - prog) + (r.m ? ' · sınır ' + esc(r.m) : '')) +
        '</span>'
      : '<span class="cip">' + ik('radar-kamera') + yazi('', 'Kayıtlı radar yok') + '</span>';
    t += '<span class="cip">' + ik('trafik-isigi') + yazi('Trafik ışığı: ', n ? n + ' ışık (5 km)' : 'Işık yok (5 km)') + '</span>';
    try {
      [
        [['fuel'], 'yakit', 'Yakıt'],
        [['services', 'rest_area'], 'kahve', 'Mola yeri'],
        [['restaurant', 'fast_food', 'food_court'], 'lokanta', 'Yemek'],
        [['hospital'], 'hastane', 'Hastane']
      ].forEach(([tr, simge, tur]) => {
        const p = poiSiradaki(tr);
        if (p)
          t +=
            '<button type="button" class="cip" data-poi="' +
            POI.L.indexOf(p) +
            '" aria-label="' +
            esc(tur + ': ' + (p.ad || '') + ' ' + mesafe(p.d - prog)) +
            '">' +
            ik(simge) +
            yazi('', mesafe(p.d - prog) + (p.ad ? ' · ' + esc(p.ad.slice(0, 40)) : '')) +
            '</button>';
      });
    } catch (_) {}
    t = '<div class="cipler hrt-yol">' + t + '</div>';
  }
  t += not;
  if (t !== el.dataset.h) {
    el.dataset.h = t;
    el.innerHTML = t;
  }
  if (r && watchId != null && !yolMola()) {
    const m = r.d - prog,
      k = Math.round(r.d);
    if (m < 700 && m > 0 && !OSM.uyari[k]) {
      OSM.uyari[k] = 1;
      try {
        navigator.vibrate && navigator.vibrate([200, 100, 200]);
      } catch (e) {}
      toast('Radar ' + Math.round(m / 10) * 10 + ' m ileride' + (r.m ? ' · hız sınırı ' + r.m : ''));
      soyle('Dikkat, radar ileride' + (r.m ? ', hız sınırı ' + r.m : ''));
      try {
        if (actx) {
          const o = actx.createOscillator(),
            g = actx.createGain();
          o.frequency.value = 1200;
          g.gain.value = 0.12;
          o.connect(g).connect(actx.destination);
          o.start();
          o.stop(actx.currentTime + 0.2);
        }
      } catch (e) {}
    }
  }
}
/* yol bilgisindeki yer çiplerine tek dinleyici (her çizimde yeniden bağlanmaz) */
$('yolBilgi').addEventListener('click', e => {
  const b = e.target.closest('[data-poi]');
  if (!b) return;
  const p = POI.L[+b.dataset.poi];
  if (p) poiDetay(p);
});
$('bRadarYenile').onclick = () => {
  toast('Radar ve ışıklar yenileniyor…');
  osmGetir(true);
};
