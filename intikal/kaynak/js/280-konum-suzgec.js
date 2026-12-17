// ===== GPS modu: intikal yokken ana ekranda anlık konum takibi (navigasyon gibi) =====
const GM = { w: null, m: null, ll: null, t: 0, sp: 0, yon: null, elle: 0, adT: 0 };
try {
  map.on('dragstart', () => {
    GM.elle = Date.now();
  });
} catch (_) {}
// konvoydan son 30 dakikada konum geldiyse ve intikal bitmediyse izleme canlıdır
function konvoyCanli() {
  try {
    if (!CS.izle) return false;
    const tot = CUM[CUM.length - 1];
    if (prog > 0 && tot - prog < YAKIN) return false;
    const t = Math.max(CS.yayinT || 0, (CS.taban && CS.taban.t) || 0);
    return !!t && Date.now() - t < 30 * 60000;
  } catch (_) {
    return false;
  }
}
function gpsAktifOlmali() {
  return document.visibilityState === 'visible' && watchId == null && !konvoyCanli() && !!(CFG && CFG.c);
}
function gpsDurdur() {
  if (GM.w != null) {
    try {
      navigator.geolocation.clearWatch(GM.w);
    } catch (_) {}
    GM.w = null;
  }
  if (GM.m) {
    try {
      map.removeLayer(GM.m);
    } catch (_) {}
    GM.m = null;
  }
  GM.eski = 0;
  GM.geri = 0;
  document.body.classList.remove('gpsMod');
}
// ===== Konum süzgeci: iPhone arada baz istasyonundan kaba konum verince işaret zıplamasın =====
function fixIyiMi(st, p) {
  const ll = [p.coords.latitude, p.coords.longitude],
    t = p.timestamp || Date.now(),
    acc = p.coords.accuracy || 9999;
  if (!st.ll || t - st.t > 90000) {
    st.ll = ll;
    st.t = t;
    st.dog = acc;
    st.red = 0;
    return true;
  }
  const d = hav(st.ll, ll),
    dt = Math.max(0.5, (t - st.t) / 1000),
    onceki = st.dog || 50;
  let kotu = false;
  if (acc > 250 && acc > 3 * onceki) kotu = true; // birden çok daha kaba konum
  if (d / dt > 70 && d > acc + onceki) kotu = true; // imkânsız sıçrama (>250 km/sa)
  if (acc > 2000) kotu = true; // km'lik sapma
  if (kotu && st.red < 6) {
    st.red++;
    return false;
  }
  st.yeni = kotu ? 1 : 0; // en fazla 6 kez üst üste yok say
  st.ll = ll;
  st.t = t;
  st.dog = acc;
  st.red = 0;
  return true;
}
const FS_GM = {},
  FS_CK = {},
  FS_AR = {},
  FS_ANA = {};
function gpsFix(p) {
  if (!fixIyiMi(FS_GM, p)) return;
  if (FS_GM.yeni) {
    GM.ll = null;
    GM.spS = 0;
  }
  const ll = [p.coords.latitude, p.coords.longitude],
    t = p.timestamp || Date.now();
  try {
    if (!store.get('it_konumIzin')) store.set('it_konumIzin', 1);
  } catch (_) {}
  const acc = p.coords.accuracy || 50;
  let sp = 0;
  if (p.coords.speed != null && p.coords.speed >= 0) sp = p.coords.speed;
  else if (GM.ll && t - GM.t >= 2000) {
    const d = hav(GM.ll, ll),
      dt = (t - GM.t) / 1000;
    if (d > Math.max(15, acc + (GM.dog || acc))) sp = Math.min(d / dt, 60);
  }
  GM.spS = GM.spS == null || sp === 0 ? sp : GM.spS * 0.55 + sp * 0.45;
  sp = GM.spS < 0.7 ? 0 : GM.spS;
  if (GM.ll && t - GM.t > 1500) {
    const d = hav(GM.ll, ll);
    if (d > Math.max(8, acc))
      GM.yon = (Math.atan2((ll[1] - GM.ll[1]) * Math.cos((ll[0] * Math.PI) / 180), ll[0] - GM.ll[0]) * 180) / Math.PI;
  }
  if (p.coords.heading >= 0 && sp > 1.5) GM.yon = p.coords.heading;
  GM.ll = ll;
  GM.t = t;
  GM.sp = sp;
  GM.dog = Math.round(p.coords.accuracy || 0);
  try {
    dogrulukGoster(ll, GM.dog);
  } catch (_) {}
  /* son konum saklanır: sonraki açılışta harita doğrudan buradan başlar */
  try {
    if (!GM.kayT || Date.now() - GM.kayT > 8000) {
      GM.kayT = Date.now();
      store.set('it_sonGM', {
        ll: [+ll[0].toFixed(6), +ll[1].toFixed(6)],
        t: Date.now(),
        z: map.getZoom(),
        ad: GM.eski ? '' : $('gpsYer').textContent
      });
    }
  } catch (_) {}
  if (GM.eski) {
    GM.eski = 0;
    if (GM.m) {
      try {
        map.removeLayer(GM.m);
      } catch (_) {}
      GM.m = null;
      GM.geri = 1;
    }
  }
  const html =
    '<div class="gpsNok' +
    (GM.yon != null && sp > 1.5 ? ' yon' : '') +
    '"><b style="transform:rotate(' +
    (GM.yon || 0) +
    'deg)"></b><i></i></div>';
  if (!GM.m) {
    let pn = 'markerPane';
    try {
      if (map.getPane && map.createPane) {
        if (!map.getPane('gpsPane')) {
          map.createPane('gpsPane');
          map.getPane('gpsPane').style.zIndex = 660;
        }
        pn = 'gpsPane';
      }
    } catch (_) {}
    GM.m = L.marker(ll, {
      icon: L.divIcon({ className: '', html, iconSize: [0, 0] }),
      zIndexOffset: 1200,
      interactive: false,
      pane: pn
    }).addTo(map);
    /* açılışta son bilinen konum gösteriliyorduysa harita zaten yerinde: yalnız ekran dışına çıktıysa kaydırılır */
    if (GM.geri) {
      GM.geri = 0;
      try {
        if (!navGorunur(ll) && Date.now() - GM.elle > 12000) navOrtala(ll);
      } catch (_) {}
    } else
      try {
        navOrtala(ll, Math.max(map.getZoom(), 14));
      } catch (_) {}
  } else {
    GM.m.setLatLng(ll);
    GM.m.setIcon(L.divIcon({ className: '', html, iconSize: [0, 0] }));
  }
  document.body.classList.add('gpsMod');
  try {
    $('nhV').textContent = Math.round(sp * 3.6);
    $('navHiz').querySelector('small').textContent = 'KM/SA';
  } catch (_) {}
  if (Date.now() - GM.elle > 12000 && !navGorunur(ll)) navOrtala(ll);
  if (Date.now() - GM.adT > 60000) {
    GM.adT = Date.now();
    fetch('https://nominatim.openstreetmap.org/reverse?format=json&zoom=16&accept-language=tr&lat=' + ll[0] + '&lon=' + ll[1])
      .then(r => r.json())
      .then(j => {
        const a = j.address || {};
        const yol = a.road || a.neighbourhood || a.suburb || '';
        const yer = [a.town || a.city || a.county || a.village, a.province || a.state].filter(Boolean).join(', ');
        $('gpsYer').textContent = (yol ? yol + ' · ' : '') + (yer || 'Konumunuz');
      })
      .catch(() => {
        $('gpsYer').textContent = ll[0].toFixed(5) + ', ' + ll[1].toFixed(5);
      });
  }
}
function gmGeriYukle() {
  try {
    if (
      GM.m ||
      GM.w != null ||
      CS.izle ||
      watchId != null ||
      store.get('it_takip') === 1 ||
      !gpsAktifOlmali() ||
      !store.get('it_konumIzin')
    )
      return;
    const s_ = store.get('it_sonGM');
    if (!s_ || !Array.isArray(s_.ll) || !isFinite(s_.ll[0]) || !isFinite(s_.ll[1]) || Date.now() - s_.t > 24 * 3600e3) return;
    let pn = 'markerPane';
    try {
      if (map.getPane && map.createPane) {
        if (!map.getPane('gpsPane')) {
          map.createPane('gpsPane');
          map.getPane('gpsPane').style.zIndex = 660;
        }
        pn = 'gpsPane';
      }
    } catch (_) {}
    GM.m = L.marker(s_.ll, {
      icon: L.divIcon({ className: '', html: '<div class="gpsNok eski"><b></b><i></i></div>', iconSize: [0, 0] }),
      zIndexOffset: 1200,
      interactive: false,
      pane: pn
    }).addTo(map);
    GM.eski = 1;
    document.body.classList.add('gpsMod');
    if (s_.ad && !/alınıyor/.test(s_.ad)) $('gpsYer').textContent = s_.ad;
    const z = Math.max(11, Math.min(18, +s_.z || 14)),
      NP = navPad(),
      sz = map.getSize(),
      dy = sz.y / 2 - (NP.ust + (sz.y - NP.alt)) / 2;
    map.setView(map.unproject(map.project(L.latLng(s_.ll), z).add([0, dy]), z), z, { animate: false });
  } catch (_) {}
}
async function gpsKontrol() {
  try {
    if (!gpsAktifOlmali()) {
      gpsDurdur();
      return;
    }
    if (GM.w != null) return;
    let izin = !!store.get('it_konumIzin');
    try {
      const r = await navigator.permissions.query({ name: 'geolocation' });
      if (r.state === 'granted') izin = true;
      if (r.state === 'denied') izin = false;
    } catch (_) {}
    if (!izin) {
      if (GM.eski) gpsDurdur();
      return;
    }
    GM.H = GM.H || hizDurum(1);
    GM.w = konumIzle(gpsFix, () => {}, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }, 1, null, GM.H);
  } catch (_) {}
}
setInterval(gpsKontrol, 4000);
document.addEventListener('visibilitychange', gpsKontrol);
setTimeout(gpsKontrol, 1500);
// ortala düğmesi intikal yokken kendi konumuna götürür; izin yoksa ister
(() => {
  const eski = $('fOrtala').onclick;
  $('fOrtala').onclick = () => {
    if (watchId == null && !CS.izle) {
      GM.elle = 0;
      if (GM.ll) {
        navOrtala(GM.ll, Math.max(map.getZoom(), 15));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        p => {
          store.set('it_konumIzin', 1);
          GM.H = GM.H || hizDurum(1);
          gpsFix(hizTek(GM.H, p));
          gpsKontrol();
        },
        () => toast('Konum izni verilmedi. Ayarlar › Gizlilik › Konum Servisleri'),
        { enableHighAccuracy: true, timeout: 15000 }
      );
      return;
    }
    eski && eski();
  };
})();
