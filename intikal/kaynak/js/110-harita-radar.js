// ---- Güzergahtaki trafik ışıkları ve radarlar (OpenStreetMap)  ----
const OSM = { isik: [], radar: [], y: null, lyI: L.layerGroup(), lyR: L.layerGroup(), uyari: {} };
OSM.lyR.addTo(map);
const RADAR_IK = L.divIcon({
  className: '',
  iconSize: [0, 0],
  html: '<div class="rdr"><svg viewBox="0 0 24 24"><rect x="3" y="7" width="15" height="10" rx="2" fill="#fff" stroke="#c8141c" stroke-width="2"/><circle cx="10.5" cy="12" r="3" fill="#1b2333"/><path d="M18 10l4-2v8l-4-2z" fill="#c8141c"/></svg></div>'
});
const ISIK_IK = L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="tis"><i></i><i></i><i></i></div>' });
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
async function osmEski(zorla) {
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
    OSM.durum = '📷 Radar ve ışıklar yükleniyor… %' + Math.round((i / P.length) * 100);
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
    OSM.durum = '📷 Radar verisi alınamadı (menüden yenileyin)';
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
// Işık ve radar: sunucudaki karo önbelleğinden (Overpass meşgulse sunucu kendisi tekrar dener)
const KR = { v: store.get('it_karo1') || {}, n: -1, bek: 0, yuk: false };
const karoK = (a, o) => Math.floor(a * 10) + '_' + Math.floor(o * 10);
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
async function karoGetir(zorla) {
  if (!ROUTE || !ROUTE.G || ROUTE.G.length < 2 || ROUTE.src === 'düz' || KR.yuk) return;
  KR.yuk = true;
  try {
    const K = karoListe(),
      eksik = K.filter(k => !KR.v[k]);
    if (eksik.length) {
      const ll = lastFix || pointAt(prog);
      const r = await fetch(SB + '/functions/v1/osm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({ k: eksik.slice(0, 400), ll: [+ll[0], +ll[1]] })
      });
      const j = await r.json();
      if (j && j.v) {
        Object.assign(KR.v, j.v);
        try {
          store.set('it_karo1', KR.v);
        } catch (_) {}
      }
      KR.bek = (j && j.bekleyen) || 0;
    }
    const haz = K.filter(k => KR.v[k]).length;
    OSM.durum = haz < K.length ? '🚦 Işık/radar verisi: ' + haz + '/' + K.length + ' bölge hazır, kalanı sunucuda alınıyor' : '';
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
    if (!OSM.ham) osmEski(false);
  } finally {
    KR.yuk = false;
  }
}
async function osmGetir(zorla) {
  karoGetir(zorla);
}
setInterval(() => {
  if (!document.hidden && ROUTE && ROUTE.G && ROUTE.G.length > 1 && (OSM.durum || KR.n < 0)) karoGetir(false);
}, 60000);
function osmIsle(e) {
  OSM.ham = e;
  OSM.y = null;
  osmKonumla();
}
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
function osmZoom() {
  try {
    const z = map.getZoom();
    if (z >= 10) {
      if (!map.hasLayer(OSM.lyI)) OSM.lyI.addTo(map);
    } else if (map.hasLayer(OSM.lyI)) map.removeLayer(OSM.lyI);
    map.getContainer().classList.toggle('rdrKucuk', z < 10);
  } catch (e) {}
}
map.on('zoomend', osmZoom);
function yolBilgiYaz() {
  const el = $('yolBilgi');
  if (!el) return;
  if (!OSM.ham) {
    const t = OSM.durum ? '<span class="yb">' + esc(OSM.durum) + '</span>' : '';
    if (el.dataset.h !== t) {
      el.dataset.h = t;
      el.innerHTML = t;
    }
    return;
  }
  const r = OSM.radar.find(x => x.d > prog - 30),
    ik = OSM.isik.filter(x => x.d > prog - 20 && x.d < prog + 5000).length;
  let t = '';
  if (r) {
    const m = r.d - prog;
    t +=
      '<span class="yb r">📷 Radar ' +
      (m < 1000 ? Math.max(0, Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km') +
      (r.m ? ' · sınır ' + esc(r.m) : '') +
      '</span>';
  } else t += '<span class="yb">📷 İleride kayıtlı radar yok</span>';
  t += '<span class="yb">🚦 ' + (ik ? ik + ' ışık (5 km içinde)' : '5 km içinde ışık yok') + '</span>';
  try {
    [
      [['fuel'], '⛽'],
      [['services', 'rest_area'], '🛣️'],
      [['restaurant', 'fast_food', 'food_court'], '🍽️'],
      [['hospital'], '🏥']
    ].forEach(([tr, ik_]) => {
      const p = poiSiradaki(tr);
      if (p) {
        const m = p.d - prog;
        t +=
          '<span class="yb poiYb" data-poi="' +
          POI.L.indexOf(p) +
          '">' +
          ik_ +
          ' ' +
          (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km') +
          (p.ad ? ' · ' + esc(p.ad.slice(0, 18)) : '') +
          '</span>';
      }
    });
  } catch (_) {}
  if (OSM.durum) t += '<span class="yb">' + esc(OSM.durum) + '</span>';

  if (t !== el.dataset.h) {
    el.dataset.h = t;
    el.innerHTML = t;
    el.querySelectorAll('.poiYb').forEach(
      b =>
        (b.onclick = () => {
          const p = POI.L[+b.dataset.poi];
          if (p) poiDetay(p);
        })
    );
  }
  if (r && watchId != null && !yolMola()) {
    const m = r.d - prog,
      k = Math.round(r.d);
    if (m < 700 && m > 0 && !OSM.uyari[k]) {
      OSM.uyari[k] = 1;
      try {
        navigator.vibrate && navigator.vibrate([200, 100, 200]);
      } catch (e) {}
      toast('📷 Radar ' + Math.round(m / 10) * 10 + ' m ileride' + (r.m ? ' · Hız sınırı ' + r.m : ''));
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
const TRF = { acik: false };
$('bRadarYenile').onclick = () => {
  toast('Radar ve ışıklar yenileniyor…');
  osmGetir(true);
};
