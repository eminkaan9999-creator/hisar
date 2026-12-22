/* ===== v235: Askerî koordinat (MGRS/UTM), haritada MGRS ızgarası, nokta bilgisi ve gelişmiş ölçüm =====
   Hepsi telefonun içinde hesaplanır (WGS84 → UTM/MGRS; ağ isteği yok, güvenli modla uyumlu).
   - Haritaya basılı tutunca "Nokta bilgisi": MGRS, UTM, enlem/boylam (ondalık ve derece-dakika-saniye), bulunduğum yerden mesafe ve
     yön (derece ve milyem, 6400), kopyala; "Buradan ölç" ve "Durak ekle".
   - Askerî ızgara (Harita türü penceresinden aç/kapa, telefonda saklanır: it_izgara): yakınlığa göre 100 km / 10 km / 1 km çizgileri,
     çizgi numaraları kenarlarda, 100 km kare harfleri karelerin ortasında, UTM dilim sınırları kalın. Açıkken anlık konum şeridi
     konumun MGRS'ini de yazar.
   - Ölçüm (500) şeridine son parçanın yönü (derece ve milyem) ve 3+ noktada alan eklenir. */
const MG = { izgara: !!store.get('it_izgara'), cv: null, pane: null };
const MG_BANT = 'CDEFGHJKLMNPQRSTUVWX';
// WGS84 → UTM (Krüger serisi; Türkiye ve tüm dünya için ±1 mm)
function utmDen(lat, lon, zonZorla) {
  const a = 6378137,
    f = 1 / 298.257223563,
    k0 = 0.9996,
    e2 = f * (2 - f),
    ep2 = e2 / (1 - e2);
  const zon = zonZorla || Math.floor((lon + 180) / 6) + 1,
    lon0 = ((zon - 1) * 6 - 180 + 3) * (Math.PI / 180),
    p = (lat * Math.PI) / 180,
    l = (lon * Math.PI) / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2),
    T = Math.tan(p) ** 2,
    C = ep2 * Math.cos(p) ** 2,
    A = Math.cos(p) * (l - lon0);
  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256) * p -
      ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p) +
      ((15 * e2 * e2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));
  const E = k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5) / 120) + 500000;
  let Nn =
    k0 *
    (M +
      N *
        Math.tan(p) *
        ((A * A) / 2 + ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6) / 720));
  if (lat < 0) Nn += 10000000;
  return { zon, E, N: Nn, kuzey: lat >= 0 };
}
// UTM → WGS84 (ızgara çizgileri için)
function utmTers(zon, E, N, kuzey) {
  const a = 6378137,
    f = 1 / 298.257223563,
    k0 = 0.9996,
    e2 = f * (2 - f),
    ep2 = e2 / (1 - e2),
    e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const x = E - 500000,
    y = kuzey === false ? N - 10000000 : N,
    lon0 = ((zon - 1) * 6 - 180 + 3) * (Math.PI / 180);
  const M = y / k0,
    mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256));
  const p1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const N1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2),
    T1 = Math.tan(p1) ** 2,
    C1 = ep2 * Math.cos(p1) ** 2,
    R1 = (a * (1 - e2)) / (1 - e2 * Math.sin(p1) ** 2) ** 1.5,
    D = x / (N1 * k0);
  const lat =
    p1 -
    ((N1 * Math.tan(p1)) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6) / 720);
  const lon =
    lon0 +
    (D - ((1 + 2 * T1 + C1) * D ** 3) / 6 + ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5) / 120) / Math.cos(p1);
  return [(lat * 180) / Math.PI, (lon * 180) / Math.PI];
}
// 100 km kare harfleri (MGRS, WGS84 / AA düzeni)
function mgrsKare(zon, E, N) {
  const set = ((zon - 1) % 6) + 1,
    sut = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'][(set - 1) % 3],
    sat = 'ABCDEFGHJKLMNPQRSTUV';
  const c = sut[Math.floor(E / 100000) - 1] || '?',
    r = sat[(Math.floor(N / 100000) + (set % 2 === 0 ? 5 : 0)) % 20];
  return c + r;
}
// Enlem/boylam → MGRS: "38S MB 12345 67890" (hane: 5 = 1 m, 4 = 10 m …)
function mgrsDen(lat, lon, hane) {
  if (!isFinite(lat) || !isFinite(lon) || lat < -80 || lat > 84) return '';
  const u = utmDen(lat, lon),
    h = hane || 5,
    b = MG_BANT[Math.min(19, Math.floor((lat + 80) / 8))];
  const e = String(Math.floor(u.E % 100000))
      .padStart(5, '0')
      .slice(0, h),
    n = String(Math.floor(u.N % 100000))
      .padStart(5, '0')
      .slice(0, h);
  return u.zon + b + ' ' + mgrsKare(u.zon, u.E, u.N) + ' ' + e + ' ' + n;
}
// UTM yazımı: "38S 512345 D 4123456 K"
function utmYaz(lat, lon) {
  const u = utmDen(lat, lon);
  return u.zon + MG_BANT[Math.min(19, Math.floor((lat + 80) / 8))] + ' ' + Math.round(u.E) + ' D · ' + Math.round(u.N) + ' K';
}
// Derece-dakika-saniye: 39°55′12.3″K
function dmsYaz(v, enlem) {
  const y = enlem ? (v >= 0 ? 'K' : 'G') : v >= 0 ? 'D' : 'B',
    a = Math.abs(v),
    d = Math.floor(a),
    m = Math.floor((a - d) * 60),
    s = ((a - d) * 60 - m) * 60;
  return d + '°' + String(m).padStart(2, '0') + '′' + s.toFixed(1).padStart(4, '0') + '″' + y;
}
// İki nokta arası yön (kuzeyden saat yönünde, derece)
function yonDer(a, b) {
  const p1 = (a[0] * Math.PI) / 180,
    p2 = (b[0] * Math.PI) / 180,
    dl = ((b[1] - a[1]) * Math.PI) / 180;
  const y = Math.sin(dl) * Math.cos(p2),
    x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
// Yön yazımı: "045° · 800 ‰ · KD"
function yonYaz(d) {
  const ad = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'][Math.round(d / 45) % 8];
  return String(Math.round(d) % 360).padStart(3, '0') + '° · ' + (Math.round((d * 6400) / 360) % 6400) + ' ‰ · ' + ad;
}
// Küre üstünde çokgen alanı (m²)
function alanM2(P) {
  if (P.length < 3) return 0;
  const R = 6371008.8;
  let s = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length];
    s += (((b[1] - a[1]) * Math.PI) / 180) * (2 + Math.sin((a[0] * Math.PI) / 180) + Math.sin((b[0] * Math.PI) / 180));
  }
  return Math.abs((s * R * R) / 2);
}
function alanYaz(m2) {
  return m2 < 1e4 ? Math.round(m2) + ' m²' : m2 < 1e6 ? (m2 / 1e4).toFixed(1) + ' hektar' : (m2 / 1e6).toFixed(2) + ' km²';
}
/* ---- Nokta bilgisi penceresi (haritaya basılı tutunca) ---- */
function noktaAc(ll) {
  const [la, lo] = ll,
    mg = mgrsDen(la, lo),
    ben = (typeof GM !== 'undefined' && GM.ll && !GM.eski && GM.ll) || (typeof lastFix !== 'undefined' && lastFix) || null;
  const satir = (ad, d, kop) =>
    '<div class="nk-satir"><span class="nk-ad">' +
    ad +
    '</span><span class="nk-d">' +
    esc(d) +
    '</span>' +
    (kop
      ? '<button type="button" class="dugme-ik" data-kop="' + esc(d) + '" aria-label="' + ad + ' kopyala">' + ik('kopyala') + '</button>'
      : '') +
    '</div>';
  let govde =
    '<div class="nk-mgrs"><small>MGRS</small><b>' +
    esc(mg) +
    '</b><button type="button" class="dugme-ik" data-kop="' +
    esc(mg) +
    '" aria-label="MGRS kopyala">' +
    ik('kopyala') +
    '</button></div>' +
    satir('Yer', konumYerYazi(ilceYakin(ll)), false) +
    satir('UTM', utmYaz(la, lo), true) +
    satir('Enlem, boylam', la.toFixed(6) + ', ' + lo.toFixed(6), true) +
    satir('Derece', dmsYaz(la, true) + ' ' + dmsYaz(lo, false), false) +
    '<div class="nk-satir"><span class="nk-ad">Rakım</span><span class="nk-d" id="nkRakim">…</span></div>';
  if (ben && isFinite(ben[0])) {
    const d = hav(ben, ll);
    govde += satir('Bulunduğum yerden', olcMetin(d) + ' · ' + yonYaz(yonDer(ben, ll)), false);
  }
  const ov = pencereKur('ovNokta', {
    tur: 'alt',
    sinif: 'nokta-bilgi',
    baslik: 'Nokta bilgisi',
    govde,
    // ana düğme yol tarifi (Google Maps gibi); durak yalnız güzergahı değiştirebilen kişiye (470 yerKapiAcik)
    alt:
      '<button type="button" class="dugme" id="nkOlc">Ölç</button>' +
      (hesapVar() && yerKapiAcik('bDuzenle') ? '<button type="button" class="dugme" id="nkDurak">Durak ekle</button>' : '') +
      (yerKapiAcik('bYt') ? '<button type="button" class="dugme ana" id="nkYol">' + ik('navigasyon') + 'Yol tarifi</button>' : '')
  });
  ov.onclick = async e => {
    const k = e.target.closest('[data-kop]');
    if (k) {
      try {
        await navigator.clipboard.writeText(k.dataset.kop);
        toast('Kopyalandı: ' + k.dataset.kop);
      } catch (_) {
        toast(k.dataset.kop);
      }
      return;
    }
    if (e.target.closest('#nkOlc')) {
      pencereKapat(ov);
      olcBasla();
      OLC.P = [ll.slice(0, 2)];
      olcCiz();
    } else if (e.target.closest('#nkYol')) {
      const y = ilceYakin(ll);
      ytAc({ ll: ll.slice(0, 2), ad: (y && (y.d < 3000 ? y.ad : y.ad + ' yakını')) || 'Seçilen yer' });
    } else if (e.target.closest('#nkDurak')) {
      pencereKapat(ov);
      dzBurayaDurak(ll);
    }
  };
  NK.isaret.setLatLng(ll);
  if (!map.hasLayer(NK.isaret)) NK.isaret.addTo(map);
  pencereAc(ov);
  rakimAl(ll).then(h => {
    const el = $('nkRakim');
    if (el) yaz(el, h == null ? 'bilinmiyor' : '≈ ' + h + ' m');
  });
}
/* v236: rakım kendi sitemizdeki yükselti verisinden (harita-tr/dem, 10. kademe ≈ 120 m çözünürlük; istek konum taşımaz,
   parça önbellekte kalır) */
const RK = {};
async function rakimAl(ll, kademe) {
  try {
    const z = kademe || 10,
      n = 2 ** z,
      fx = ((ll[1] + 180) / 360) * n,
      r = (ll[0] * Math.PI) / 180,
      fy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n,
      x = Math.floor(fx),
      y = Math.floor(fy),
      k = z + '/' + x + '/' + y;
    // gelmeyen parça bir dakika yeniden istenmez (güzergahın 150 noktası aynı parçayı sorar)
    if (RK[k] && RK[k].yok && Date.now() - RK[k].yok < 60000) return null;
    if (!RK[k] || RK[k].yok) {
      RK[k] = { yok: Date.now() };
      const ac = new AbortController(),
        zt = setTimeout(() => ac.abort(), 6000),
        res = await fetch(TR_TABAN + 'dem/' + k + '.webp', { signal: ac.signal }).finally(() => clearTimeout(zt));
      if (!res.ok) return null;
      const bm = await createImageBitmap(await res.blob()),
        cv = document.createElement('canvas');
      cv.width = bm.width;
      cv.height = bm.height;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(bm, 0, 0);
      RK[k] = { d: g.getImageData(0, 0, cv.width, cv.height).data, w: cv.width, h: cv.height };
    }
    const t = RK[k],
      px = Math.min(t.w - 1, Math.floor((fx - x) * t.w)),
      py = Math.min(t.h - 1, Math.floor((fy - y) * t.h)),
      i = (py * t.w + px) * 4;
    const h = t.d[i] * 256 + t.d[i + 1] + t.d[i + 2] / 256 - 32768;
    return isFinite(h) && h > -500 ? Math.round(h) : null;
  } catch (_) {
    return null;
  }
}
const NK = {
  isaret: L.circleMarker([0, 0], { radius: 7, color: '#fff', weight: 2, fillColor: '#f2b33d', fillOpacity: 1, interactive: false })
};
try {
  document.addEventListener('pencere:kapandi', e => {
    if (e.target && e.target.id === 'ovNokta' && map.hasLayer(NK.isaret)) map.removeLayer(NK.isaret);
  });
} catch (_) {}
/* ---- MGRS ızgarası: haritanın üstünde tek tuval; kaydırma ve yakınlaştırmada yeniden çizilir ---- */
function izgaraKur() {
  if (MG.cv) return;
  if (!map.getPane('izgaraPane')) {
    map.createPane('izgaraPane');
    const p = map.getPane('izgaraPane');
    p.style.zIndex = 390;
    p.style.pointerEvents = 'none';
  }
  const cv = document.createElement('canvas');
  cv.className = 'izgara-tuval';
  cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  map.getContainer().appendChild(cv);
  MG.cv = cv;
  map.on('move zoomend resize viewreset', izgaraCiz);
  map.on('zoomstart', () => {
    if (MG.cv) MG.cv.style.opacity = 0;
  });
}
function izgaraCiz() {
  const cv = MG.cv;
  if (!cv) return;
  // kapalıyken ölçüm yapılmaz: harita her kaydığında çağrılır, okuma yerleşimi yeniden hesaplatırdı
  if (!MG.izgara) {
    if (cv.style.display !== 'none') cv.style.display = 'none';
    return;
  }
  const c = map.getContainer(),
    w = c.clientWidth,
    h = c.clientHeight,
    dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.style.display = '';
  cv.style.opacity = 1;
  if (cv.width !== w * dpr || cv.height !== h * dpr) {
    cv.width = w * dpr;
    cv.height = h * dpr;
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
  }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const z = map.getZoom();
  if (z < 6) return;
  const b = map.getBounds(),
    S = Math.max(-80, b.getSouth()),
    Nn = Math.min(84, b.getNorth()),
    W = b.getWest(),
    Ed = b.getEast();
  /* çizgi aralığı: ekranda en az ~70 piksel */
  const mpp = (40075016.7 * Math.cos((map.getCenter().lat * Math.PI) / 180)) / (256 * 2 ** z);
  let ar = [1000, 10000, 100000].find(a => a / mpp >= 45) || 100000;
  MG.ar = ar;
  const gece = document.documentElement.classList.contains('gece') || /gece/.test(VK.stil || '') || ALTG === 'uydu' || ALTG === 'gece';
  const renk = gece ? 'rgba(255,220,140,' : 'rgba(150,40,40,';
  const P = p => map.latLngToContainerPoint(p);
  const z0 = Math.floor((W + 180) / 6) + 1,
    z1 = Math.floor((Ed + 180) / 6) + 1;
  g.font = '600 11px system-ui,-apple-system,sans-serif';
  g.textBaseline = 'middle';
  const etiket = (t, x, y, hiza) => {
    g.textAlign = hiza;
    g.lineWidth = 3;
    g.strokeStyle = gece ? 'rgba(10,14,20,.85)' : 'rgba(255,255,255,.9)';
    g.strokeText(t, x, y);
    g.fillStyle = renk + '1)';
    g.fillText(t, x, y);
  };
  const no = v =>
    ar === 1000 ? String(Math.floor(v / 1000) % 100).padStart(2, '0') : ar === 10000 ? String(Math.floor(v / 10000) % 10) + '0' : '';
  for (let zon = z0; zon <= z1; zon++) {
    const L0 = (zon - 1) * 6 - 180,
      L1 = L0 + 6,
      w0 = Math.max(W, L0),
      w1 = Math.min(Ed, L1);
    if (w1 <= w0) continue;
    /* bu dilimdeki görünür bölgenin UTM sınırları (kenarlardan örneklenir) */
    let eMin = Infinity,
      eMax = -Infinity,
      nMin = Infinity,
      nMax = -Infinity;
    for (let i = 0; i <= 8; i++)
      for (const [la, lo] of [
        [S + ((Nn - S) * i) / 8, w0],
        [S + ((Nn - S) * i) / 8, w1],
        [S, w0 + ((w1 - w0) * i) / 8],
        [Nn, w0 + ((w1 - w0) * i) / 8]
      ]) {
        const u = utmDen(la, lo, zon);
        eMin = Math.min(eMin, u.E);
        eMax = Math.max(eMax, u.E);
        nMin = Math.min(nMin, u.N);
        nMax = Math.max(nMax, u.N);
      }
    const icinde = ll => ll[1] >= L0 - 1e-9 && ll[1] <= L1 + 1e-9;
    const cizgi = (noktalar, kalin) => {
      g.beginPath();
      let acik = false;
      noktalar.forEach(ll => {
        if (!icinde(ll)) {
          acik = false;
          return;
        }
        const p = P(ll);
        if (!acik) g.moveTo(p.x, p.y);
        else g.lineTo(p.x, p.y);
        acik = true;
      });
      g.lineWidth = kalin ? 1.6 : 0.9;
      g.strokeStyle = renk + (kalin ? '.75)' : '.45)');
      g.stroke();
    };
    const adim = 24;
    /* doğu (dikey) çizgiler */
    for (let e = Math.ceil(eMin / ar) * ar; e <= eMax; e += ar) {
      const L_ = [];
      for (let i = 0; i <= adim; i++) L_.push(utmTers(zon, e, nMin + ((nMax - nMin) * i) / adim, true));
      cizgi(L_, e % 100000 === 0);
      if (ar < 100000) {
        /* üst kenarda numara */
        let en = null;
        /* numara, çizginin ekranın üst üçte birindeki (başlık ve şeridin altında) yerine yazılır */
        const yR = h * 0.3;
        for (let i = 1; i < L_.length; i++) {
          if (!icinde(L_[i]) || !icinde(L_[i - 1])) continue;
          const a = P(L_[i - 1]),
            b = P(L_[i]);
          if ((a.y - yR) * (b.y - yR) <= 0 && a.y !== b.y) {
            const t = (yR - a.y) / (b.y - a.y),
              x = a.x + (b.x - a.x) * t;
            if (x > 14 && x < w - 60) en = { x, y: yR };
            break;
          }
        }
        if (en) etiket(no(e), en.x, en.y, 'center');
      }
    }
    /* kuzey (yatay) çizgiler */
    for (let n = Math.ceil(nMin / ar) * ar; n <= nMax; n += ar) {
      const L_ = [];
      for (let i = 0; i <= adim; i++) L_.push(utmTers(zon, eMin + ((eMax - eMin) * i) / adim, n, true));
      cizgi(L_, n % 100000 === 0);
      if (ar < 100000) {
        let en = null;
        /* numara, çizginin ekranın sol kenarına yakın (yüzen düğmelerden uzak) yerine yazılır */
        const xR = 8;
        for (let i = 1; i < L_.length; i++) {
          if (!icinde(L_[i]) || !icinde(L_[i - 1])) continue;
          const a = P(L_[i - 1]),
            b = P(L_[i]);
          if ((a.x - xR) * (b.x - xR) <= 0 && a.x !== b.x) {
            const t = (xR - a.x) / (b.x - a.x),
              y = a.y + (b.y - a.y) * t;
            if (y > h * 0.25 && y < h - 30) en = { x: xR, y };
            break;
          }
        }
        if (en) etiket(no(n), en.x + 2, en.y - 7, 'left');
      }
    }
    /* 100 km kare harfleri (karenin görünen ortasında) */
    if (z <= 12)
      for (let e = Math.floor(eMin / 100000) * 100000; e < eMax; e += 100000)
        for (let n = Math.floor(nMin / 100000) * 100000; n < nMax; n += 100000) {
          const ll = utmTers(zon, e + 50000, n + 50000, true);
          if (!icinde(ll)) continue;
          const p = P(ll);
          if (p.x < 20 || p.y < 20 || p.x > w - 20 || p.y > h - 20) continue;
          g.font = '700 14px system-ui,-apple-system,sans-serif';
          etiket(zon + MG_BANT[Math.min(19, Math.floor((ll[0] + 80) / 8))] + ' ' + mgrsKare(zon, e + 50000, n + 50000), p.x, p.y, 'center');
          g.font = '600 11px system-ui,-apple-system,sans-serif';
        }
    /* UTM dilim sınırı */
    if (L0 > W && L0 < Ed) {
      const a = P([S, L0]),
        b2 = P([Nn, L0]);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b2.x, b2.y);
      g.lineWidth = 2.2;
      g.strokeStyle = renk + '.85)';
      g.stroke();
    }
  }
  /* sağ altta ölçek: ızgara aralığı */
  etiket('Izgara ' + (ar >= 1000 ? ar / 1000 + ' km' : ar + ' m'), w - 10, h - 14, 'right');
}
// Harita türü penceresindeki "Askerî ızgara" düğmesi
function izgaraAcKapa(ac) {
  MG.izgara = ac == null ? !MG.izgara : !!ac;
  store.set('it_izgara', MG.izgara ? 1 : 0);
  izgaraKur();
  izgaraCiz();
  try {
    if (GM.ll) gpsMgrsYaz(GM.ll);
  } catch (_) {}
  aracYaz();
}
// Anlık konum şeridinde MGRS (ızgara açıkken)
function gpsMgrsYaz(ll) {
  let el = $('gpsMgrs');
  if (!el) {
    const y = document.querySelector('#gpsSerit .ana-gps-yazi');
    if (!y) return;
    el = document.createElement('small');
    el.id = 'gpsMgrs';
    el.className = 'gps-mgrs';
    y.appendChild(el);
  }
  gizle(el, !MG.izgara || !ll);
  if (MG.izgara && ll) yaz(el, mgrsDen(ll[0], ll[1]));
}
// Harita türü penceresinin alt satırları (v256; "Tümü"nde yer kaplamazlar): yer simgeleri (470), askerî ızgara, ölçüm, çevrimdışı harita (460).
// Bu kişiye ya da kipe kapalı özellik satır olarak da çıkmaz
function aracEkle(ov) {
  const g = ov.querySelector('.p-govde');
  if (!g || g.querySelector('#hrtArac')) return;
  const satir = (id, simge, ad, son) =>
      '<button type="button" class="satir" id="' +
      id +
      '"><span class="satir-ik">' +
      ik(simge) +
      '</span><span class="satir-govde"><span class="satir-ad">' +
      ad +
      '</span></span>' +
      son +
      '</button>',
    ok = ik('ileri', 'satir-ok'),
    inen = $('bIndir').querySelector('[data-durum]'),
    d = document.createElement('div');
  d.id = 'hrtArac';
  d.innerHTML =
    '<div class="liste">' +
    (yerKapiAcik('bPoi') ? satir('kYer', 'yerler', 'Haritadaki yer simgeleri', ok) : '') +
    '<label class="satir"><span class="satir-ik">' +
    ik('izgara') +
    '</span><span class="satir-govde"><span class="satir-ad">Askerî ızgara (MGRS)</span></span><span class="anahtar"><input type="checkbox" role="switch" id="kIzgara"><i></i></span></label>' +
    satir('kOlc', 'cetvel', 'Mesafe, yön ve alan ölç', ok) +
    (yerKapiAcik('bIndir')
      ? satir(
          'kIndir',
          'bulut-indir',
          'Çevrimdışı harita',
          (inen && inen.textContent ? '<span class="etiket">' + esc(inen.textContent) + '</span>' : '') + ok
        )
      : '') +
    '</div><p class="dipnot">Haritaya basılı tutunca o yerin MGRS koordinatı çıkar.</p>';
  g.appendChild(d);
  d.querySelector('#kIzgara').onchange = () => izgaraAcKapa();
  const ac = (id, is) => {
    const b = d.querySelector(id);
    if (b)
      b.onclick = () => {
        pencereKapat(ov);
        is();
      };
  };
  ac('#kOlc', olcBasla);
  ac('#kYer', () => $('bPoi').click());
  ac('#kIndir', () => $('bIndir').click());
  aracYaz();
}
function aracYaz() {
  const b = $('kIzgara');
  if (b) b.checked = !!MG.izgara;
}
/* ölçüm şeridine yön ve alan (500 olcCiz'den sonra) */
function olcEk() {
  try {
    const k = OLC.kart,
      n = OLC.P.length;
    if (!k) return;
    let el = k.querySelector('#olcEk');
    if (!el) {
      el = document.createElement('div');
      el.id = 'olcEk';
      el.className = 'olc-ek';
      k.querySelector('.kart-bas').after(el);
    }
    const p = [];
    if (n >= 2) {
      const a = OLC.P[n - 2],
        b = OLC.P[n - 1];
      p.push('Son parça ' + olcMetin(hav(a, b)) + ' · yön ' + yonYaz(yonDer(a, b)));
    }
    if (n >= 3) p.push('Alan ' + alanYaz(alanM2(OLC.P)));
    if (n >= 1) p.push('Son nokta ' + mgrsDen(OLC.P[n - 1][0], OLC.P[n - 1][1]));
    htmlYaz(el, p.map(esc).join('<br>'));
    gizle(el, !p.length);
  } catch (_) {}
}
izgaraKur();
izgaraCiz();
