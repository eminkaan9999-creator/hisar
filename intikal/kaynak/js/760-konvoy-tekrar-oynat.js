// ===== İntikali tekrar oynat: kaydedilen iz (yoksa geçiş zamanlarından güzergah üstünde) hızlandırılmış oynatılır =====
// Oynatma durumu: P [enlem, boylam, zaman] kayıtları, v sanal zamanlar, vt şimdiki sanal zaman, hiz çarpan, oyn oynuyor mu
const TK = {
  ly: null,
  on: false,
  P: [],
  v: [],
  vt: 0,
  top: 0,
  hiz: 600,
  oyn: false,
  raf: null,
  son: 0,
  mk: null,
  iz: null,
  gec: [],
  pat: {},
  kum: [],
  hd: null,
  izT: 0,
  kayT: 0,
  t1: 0,
  t2: 0,
  takip0: false,
  oran: -1
};
// Oynatılacak iz: GPS izi (en az 3 kayıt) ya da geçiş/varış zamanlarından güzergah üstünde kurulan iz; 10 dakikadan
// uzun boşluklar (mola) sanal zamanda 2 dakikaya kısalır
function tkVeri() {
  izYukle();
  let P = TR.l
    .filter(p => p && p[2] && isFinite(p[0]))
    .map(p => [p[0], p[1], p[2]])
    .sort((a, b) => a[2] - b[2]);
  if (P.length < 3) {
    P = [];
    try {
      EV.filter(e => e.t === 'gec' || e.t === 'var')
        .sort((a, b) => a.ts - b.ts)
        .forEach(e => {
          const ll = pointAt(WPD[e.k]);
          P.push([ll[0], ll[1], e.ts]);
        });
    } catch (_) {}
    // geçişler arasını güzergah üzerinden doldur
    if (P.length >= 2 && R.length) {
      const Q = [];
      const ev = EV.filter(e => e.t === 'gec' || e.t === 'var').sort((a, b) => a.ts - b.ts);
      for (let i = 0; i < ev.length - 1; i++) {
        const d0 = WPD[ev[i].k],
          d1 = WPD[ev[i + 1].k],
          t0 = ev[i].ts,
          t1 = ev[i + 1].ts,
          n = Math.max(2, Math.min(60, Math.round(Math.abs(d1 - d0) / 3000)));
        for (let j = 0; j < n; j++) {
          const u = j / n,
            ll = pointAt(d0 + (d1 - d0) * u);
          Q.push([ll[0], ll[1], t0 + (t1 - t0) * u]);
        }
      }
      const z = ev[ev.length - 1],
        ll = pointAt(WPD[z.k]);
      Q.push([ll[0], ll[1], z.ts]);
      P = Q;
    }
  }
  // sanal zaman: 10 dakikadan uzun boşluklar 2 dakikaya sıkıştırılır (mola)
  const v = [];
  let t = 0;
  for (let i = 0; i < P.length; i++) {
    if (i) {
      const g = P[i][2] - P[i - 1][2];
      t += tkDurus(P[i - 1], P[i]) ? 2 * 60000 : g > 10 * 60000 ? Math.min(g, (hav(P[i - 1], P[i]) / 11) * 1000 + 2 * 60000) : g;
    }
    v.push(t);
  }
  return { P, v };
}
// İki kayıt arasındaki yol (m): araçla gidilemeyecek sıçrama (yanlış konum) sayılmaz. Uzunluğa bakılmaz: telefon kilitliyken gidilen 35 km
// de yoldur (30 km'den uzunu atılıyordu, v259)
function tkYol(a, b) {
  const x = hav(a, b),
    sn = (b[2] - a[2]) / 1000;
  return x > 500 && x / Math.max(1, sn) > 55 ? 0 : x;
}
// İki kayıt arasında duruldu mu: 10 dakikadan uzun ve 2 km'den kısa ara. Telefon kilitliyken yol alınan uzun ara mola değildir
function tkDurus(a, b) {
  return b[2] - a[2] > 10 * 60000 && hav(a, b) < 2000;
}
// İntikali tekrar oynatır: haritada iz ve araç işareti, altta oynatma paneli (zaman, hız, yol; oynat/duraklat, hız seçimi,
// zaman kaydırıcısı). Android geri tuşu paneli kapatır.
function tkAc() {
  const { P, v } = tkVeri();
  if (P.length < 2) {
    toast('Oynatılacak kayıt yok — intikal ilerledikçe iz kaydedilir');
    return;
  }
  if (!TK.on) TK.takip0 = follow;
  tkTemizle();
  TK.P = P;
  TK.v = v;
  TK.top = v[v.length - 1] || 1;
  TK.vt = 0;
  TK.on = true;
  TK.son = 0;
  TK.pat = {};
  TK.hd = null;
  TK.izT = TK.kayT = 0;
  TK.kum = [0]; // geçilen yol (m)
  for (let i = 1; i < P.length; i++) TK.kum.push(TK.kum[i - 1] + tkYol(P[i - 1], P[i]));
  try {
    TK.gec = EV.filter(e => e.t === 'gec' || e.t === 'var').map(e => ({ k: e.k, ts: e.ts, t: e.t }));
  } catch (_) {
    TK.gec = [];
  }
  if (!TK.rn) TK.rn = L.svg({ padding: 0.5 });
  if (!TK.ly) TK.ly = L.layerGroup();
  TK.ly.clearLayers();
  TK.ly.addTo(map);
  L.polyline(
    P.map(p => [p[0], p[1]]),
    { renderer: TK.rn, className: 'oynat-rota', interactive: false }
  ).addTo(TK.ly);
  TK.parla = L.polyline([], { renderer: TK.rn, className: 'oynat-parla', interactive: false }).addTo(TK.ly);
  TK.iz = L.polyline([], { renderer: TK.rn, className: 'oynat-iz', interactive: false }).addTo(TK.ly);
  const isaret = document.createElement('div');
  isaret.className = 'arac-isaret komuta';
  isaret.innerHTML = '<i>' + ik('yon') + '</i>';
  TK.isaret = isaret;
  TK.mk = L.marker([P[0][0], P[0][1]], {
    icon: L.divIcon({ className: '', html: isaret, iconSize: [0, 0] }),
    zIndexOffset: 2000,
    interactive: false
  }).addTo(TK.ly);
  tkPanelKur();
  tkOyna(false);
  $('tkSl').value = 0;
  TK.oran = -1;
  gizle($('tkPanel'), false);
  document.body.classList.add('tkAcik');
  geriEkle('tekrar', tkKapat);
  tkCiz(true);
  try {
    // oynatılırken harita canlı aracı izlemez; "Araca dön" de saklanır (oynatılan aracı izleyen kaydırmayla çekişmesin)
    follow = false;
    menuDurum('bFollow', false);
    gizle($('bOrtala'), true);
    haritaGez(); // kendi konumumuz da haritayı çekmesin (280)
    navOlc(); // görünen alan, panel açıkken ölçülür: iz panelin altında kalmasın (370)
    navSigdir(L.latLngBounds(P.map(p => [p[0], p[1]])));
    TK.t1 = setTimeout(() => {
      if (TK.on) navOrtala(TK.mk.getLatLng(), Math.max(map.getZoom(), 10));
    }, 1300);
  } catch (_) {}
  TK.t2 = setTimeout(() => {
    if (TK.on) tkOyna(true);
  }, 2800);
}
// Oynatma paneli (ilk açılışta bir kez kurulur; dinleyiciler panelin kendisine bağlıdır)
function tkPanelKur() {
  if ($('tkPanel')) return;
  const b = document.createElement('section');
  b.id = 'tkPanel';
  b.className = 'kart hud oynat-panel';
  b.hidden = true;
  b.setAttribute('aria-label', 'İntikali tekrar oynat');
  b.innerHTML =
    '<div class="gostergeler"><div class="gosterge kucuk"><span class="gosterge-ad" id="tkTarih"></span><span class="gosterge-sayi" id="tkSaat">--.--</span></div>' +
    '<div class="gosterge kucuk" id="tkHzK"><span class="gosterge-ad" id="tkHzA">Hız</span><span class="gosterge-sayi"><span id="tkHzV">0</span><small id="tkHzB">km/sa</small></span></div>' +
    '<div class="gosterge kucuk"><span class="gosterge-ad">Yol</span><span class="gosterge-sayi"><span id="tkKmV">0</span><small>km</small></span></div></div>' +
    '<input class="kaydirici" type="range" id="tkSl" min="0" max="1000" value="0" aria-label="Zaman">' +
    '<div class="sira"><button type="button" class="dugme-ik ana" id="tkOy" data-is="oynat" aria-label="Oynat">' +
    ik('oynat', 'dolgulu') +
    '</button><div class="bolumlu esnek" role="group" aria-label="Oynatma hızı">' +
    [30, 120, 600]
      .map(
        h =>
          '<button type="button" data-h="' +
          h +
          '"' +
          (h === TK.hiz ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') +
          '>' +
          h +
          '×</button>'
      )
      .join('') +
    '</div><button type="button" class="dugme-ik" id="tkX" data-is="kapat" aria-label="Tekrar oynatmayı kapat">' +
    ik('kapat') +
    '</button></div>';
  document.body.append(b);
  b.addEventListener('click', e => {
    const x = e.target.closest('button');
    if (!x) return;
    if (x.dataset.h) {
      TK.hiz = +x.dataset.h;
      b.querySelectorAll('[data-h]').forEach(y => {
        sinifYaz(y, 'on', y === x);
        y.setAttribute('aria-pressed', String(y === x));
      });
    } else if (x.dataset.is === 'oynat') tkOyna(!TK.oyn);
    else if (x.dataset.is === 'kapat') tkKapat();
  });
  $('tkSl').addEventListener('input', e => {
    TK.vt = (TK.top * e.target.value) / 1000;
    TK.pat = {};
    tkCiz(true);
  });
}
// Oynatmayı başlatır ya da duraklatır (kare döngüsü yalnız oynarken çalışır)
function tkOyna(o) {
  TK.oyn = o;
  const b = $('tkOy');
  if (b) {
    b.setAttribute('aria-label', o ? 'Duraklat' : 'Oynat');
    b.innerHTML = ik(o ? 'duraklat' : 'oynat', 'dolgulu');
  }
  cancelAnimationFrame(TK.raf);
  TK.raf = 0;
  if (!o) return;
  if (TK.vt >= TK.top) ((TK.vt = 0), (TK.pat = {}));
  TK.son = performance.now();
  const ad = now => {
    if (!TK.on || !TK.oyn) return;
    const dt = Math.min(100, now - TK.son);
    TK.son = now;
    TK.vt = Math.min(TK.top, TK.vt + dt * TK.hiz);
    tkCiz(false);
    if (TK.vt >= TK.top) {
      tkOyna(false);
      return;
    }
    TK.raf = requestAnimationFrame(ad);
  };
  TK.raf = requestAnimationFrame(ad);
}
// Sanal zamandaki an: kayıt sırası (i), iki kayıt arası oran (u), konum, gerçek zaman, mola mı, konaklama mı, mola süresi, hız (km/sa)
function tkAn(vt) {
  const v = TK.v,
    P = TK.P;
  let lo = 0,
    hi = v.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (v[m] <= vt) lo = m;
    else hi = m;
  }
  const u = v[hi] > v[lo] ? Math.min(1, Math.max(0, (vt - v[lo]) / (v[hi] - v[lo]))) : 0,
    a = P[lo],
    b = P[hi];
  const gercek = P[hi][2] - P[lo][2],
    mola = tkDurus(a, b);
  return {
    i: lo,
    u,
    ll: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u],
    ts: a[2] + (b[2] - a[2]) * u,
    mola,
    kon: mola && EV.some(e => e.t === 'mx' && e.kon && e.ts < b[2] && (e.bit || Date.now()) > a[2]),
    mDk: Math.round(gercek / 60000),
    sp: mola ? 0 : gercek > 0 ? (hav(a, b) / (gercek / 1000)) * 3.6 : 0
  };
}
// Oynatma anını haritaya ve panele yazar; atla: kaydırıcıyla atlandı (geçilen noktalar canlandırılmaz, harita hemen taşınır)
function tkCiz(atla) {
  const s = tkAn(TK.vt),
    P = TK.P,
    now = performance.now();
  TK.mk.setLatLng(s.ll);
  if (!s.mola && hav(P[s.i], P[Math.min(P.length - 1, s.i + 1)]) > 15) TK.hd = aracYon(P[s.i], P[Math.min(P.length - 1, s.i + 1)]);
  const yon = TK.hd == null ? '' : 'calc(' + Math.round(TK.hd) + 'deg - var(--don, 0deg))';
  if (TK.yon !== yon) {
    TK.yon = yon;
    if (yon) TK.isaret.style.setProperty('--yon', yon);
    else TK.isaret.style.removeProperty('--yon');
  }
  // iz çizgisi her karede değil, en çok 80 ms'de bir yenilenir (uzun izde çizim yükü)
  if (atla || !TK.oyn || now - TK.izT > 80) {
    TK.izT = now;
    const yol = P.slice(0, s.i + 1).map(p => [p[0], p[1]]);
    yol.push(s.ll);
    TK.iz.setLatLngs(yol);
    TK.parla.setLatLngs(yol);
  }
  // araç görünen alanın kenarına gelince harita ardından gider; hızlı oynatmada ekrandan çıktıysa beklemez
  if ((TK.oyn || atla) && !navGorunur(s.ll) && (atla || now - TK.kayT > (map.getBounds().contains(s.ll) ? 900 : 250))) {
    TK.kayT = now;
    navOrtala(s.ll, null, atla);
  }
  yaz($('tkSaat'), hm(s.ts));
  yaz($('tkTarih'), new Date(s.ts).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }));
  const saat = s.mola && s.mDk >= 100;
  yaz($('tkHzA'), s.kon ? 'Konaklama' : s.mola ? 'Mola' : 'Hız');
  yaz($('tkHzV'), s.mola ? (saat ? Math.round(s.mDk / 60) : s.mDk) : s.sp > 0 && s.sp < 160 ? Math.round(s.sp) : 0);
  yaz($('tkHzB'), s.mola ? (saat ? 'saat' : 'dk') : 'km/sa');
  sinifYaz($('tkHzK'), 'uyari', s.mola);
  const sonraki = TK.kum[Math.min(P.length - 1, s.i + 1)];
  yaz($('tkKmV'), Math.round((TK.kum[s.i] + (sonraki - TK.kum[s.i]) * s.u) / 1000));
  const sl = $('tkSl'),
    oran = Math.round((TK.vt / TK.top) * 1000);
  if (TK.oran !== oran) {
    TK.oran = oran;
    if (!atla) sl.value = oran;
    sl.style.setProperty('--oran', oran / 1000);
  }
  TK.gec.forEach(g => {
    const id = g.t + g.k;
    if (TK.pat[id] || g.ts > s.ts) return;
    TK.pat[id] = 1;
    if (atla) return;
    try {
      const el = document.createElement('div');
      el.className = 'isaret ' + (g.t === 'var' ? 'varis' : 'gec');
      el.innerHTML = '<i></i><span class="isaret-ad"></span>';
      el.lastChild.textContent = kod(g.k) + ' ' + ad(g.k);
      const m = L.marker(noktaYeri(g.k), {
        icon: L.divIcon({ className: '', html: el, iconSize: [0, 0] }),
        interactive: false,
        zIndexOffset: 2500
      }).addTo(TK.ly);
      setTimeout(() => {
        try {
          TK.ly.removeLayer(m);
        } catch (_) {}
      }, 2600);
    } catch (_) {}
  });
}
// Oynatmanın zamanlayıcılarını ve kare döngüsünü durdurur, haritadaki katmanı kaldırır
function tkTemizle() {
  TK.on = false;
  TK.oyn = false;
  cancelAnimationFrame(TK.raf);
  TK.raf = 0;
  clearTimeout(TK.t1);
  clearTimeout(TK.t2);
  try {
    if (TK.ly) map.removeLayer(TK.ly);
  } catch (_) {}
}
// Tekrar oynatmayı kapatır (kapat düğmesi ya da Android geri tuşu); açılmadan önce araç takip ediliyorsa takip sürer,
// takip kapalıysa "Araca dön" geri gelir
function tkKapat() {
  tkTemizle();
  geriSil('tekrar');
  gizle($('tkPanel'), true);
  tkOyna(false);
  document.body.classList.remove('tkAcik');
  if (TK.takip0) {
    TK.takip0 = false;
    follow = true;
    menuDurum('bFollow', true);
  }
  gizle($('bOrtala'), follow);
}
