// ===== İntikali tekrar oynat =====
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
  pat: {}
};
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
      t += g > 10 * 60000 ? 2 * 60000 : g;
    }
    v.push(t);
  }
  return { P, v };
}
function tkAc() {
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  try {
    cekmeceKapat();
  } catch (_) {}
  const { P, v } = tkVeri();
  if (P.length < 2) {
    toast('Oynatılacak kayıt yok — intikal ilerledikçe iz kaydedilir');
    return;
  }
  TK.P = P;
  TK.v = v;
  TK.top = v[v.length - 1] || 1;
  TK.vt = 0;
  TK.on = true;
  TK.son = 0;
  TK.pat = {};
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
    { color: '#94a3b8', weight: 3, opacity: 0.35, dashArray: '4 6', renderer: TK.rn }
  ).addTo(TK.ly);
  TK.parla = L.polyline([], { color: '#22d3ee', weight: 10, opacity: 0.25, renderer: TK.rn, className: 'tkParla' }).addTo(TK.ly);
  TK.iz = L.polyline([], { color: '#a5f3fc', weight: 3.5, opacity: 1, renderer: TK.rn, className: 'tkIz' }).addTo(TK.ly);
  TK.mk = L.marker([P[0][0], P[0][1]], {
    icon: L.divIcon({ className: '', html: '<div class="tkArac"><i></i><b>🚌</b></div>', iconSize: [44, 44], iconAnchor: [22, 22] }),
    zIndexOffset: 2000,
    interactive: false
  }).addTo(TK.ly);
  try {
    follow = false;
    map.fitBounds(L.latLngBounds(P.map(p => [p[0], p[1]])), { padding: [60, 60] });
    setTimeout(() => {
      try {
        if (TK.on) map.flyTo(TK.mk.getLatLng(), Math.max(map.getZoom(), 10), { duration: 1.4 });
      } catch (_) {}
    }, 1300);
  } catch (_) {}
  let b = $('tkPanel');
  if (!b) {
    b = document.createElement('div');
    b.id = 'tkPanel';
    b.innerHTML =
      '<div class="tkUst"><div><b id="tkSaat">--:--</b><span id="tkTarih"></span></div><div class="tkHz"><b id="tkHzV">0</b><span>km/sa</span></div><div class="tkKm"><b id="tkKmV">0</b><span>km</span></div><button id="tkX" aria-label="Kapat">✕</button></div>' +
      '<input type="range" id="tkSl" min="0" max="1000" value="0" aria-label="Zaman">' +
      '<div class="tkAlt"><button id="tkOy" class="tkOy">▶</button><div class="tkHizlar"><button data-h="30">30×</button><button data-h="120">120×</button><button data-h="600" class="on">600×</button></div><span id="tkDurum"></span></div>';
    document.body.append(b);
    $('tkX').onclick = tkKapat;
    $('tkOy').onclick = () => tkOyna(!TK.oyn);
    b.querySelectorAll('.tkHizlar button').forEach(
      x =>
        (x.onclick = () => {
          TK.hiz = +x.dataset.h;
          b.querySelectorAll('.tkHizlar button').forEach(y => y.classList.toggle('on', y === x));
        })
    );
    $('tkSl').oninput = e => {
      TK.vt = (TK.top * e.target.value) / 1000;
      TK.pat = {};
      tkCiz(true);
    };
  }
  b.classList.add('on');
  document.body.classList.add('tkAcik');
  tkCiz(true);
  setTimeout(() => tkOyna(true), 2800);
}
function tkOyna(o) {
  TK.oyn = o;
  $('tkOy').textContent = o ? '❚❚' : '▶';
  cancelAnimationFrame(TK.raf);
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
    mola = gercek > 10 * 60000;
  return {
    i: lo,
    u,
    ll: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u],
    ts: a[2] + (b[2] - a[2]) * u,
    mola,
    mDk: Math.round(gercek / 60000),
    sp: mola ? 0 : gercek > 0 ? (hav(a, b) / (gercek / 1000)) * 3.6 : 0
  };
}
function tkCiz(atla) {
  const s = tkAn(TK.vt),
    P = TK.P;
  const yol = P.slice(0, s.i + 1).map(p => [p[0], p[1]]);
  yol.push(s.ll);
  TK.iz.setLatLngs(yol);
  TK.parla.setLatLngs(yol);
  TK.mk.setLatLng(s.ll);
  if (TK.oyn || atla) {
    try {
      const sb = map.getBounds().pad(-0.2);
      if (!sb.contains(s.ll)) map.panTo(s.ll, { animate: !atla, duration: 0.6 });
    } catch (_) {}
  }
  const d = new Date(s.ts);
  $('tkSaat').textContent = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  $('tkTarih').textContent = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'short' });
  $('tkHzV').textContent = s.sp > 0 && s.sp < 160 ? Math.round(s.sp) : 0;
  let kmT = 0;
  for (let i = 1; i <= s.i; i++) {
    const x = hav(P[i - 1], P[i]);
    if (x < 30000) kmT += x;
  }
  kmT += hav(P[s.i], s.ll);
  $('tkKmV').textContent = Math.round(kmT / 1000);
  $('tkDurum').textContent = s.mola ? '☕ Mola · ' + s.mDk + ' dk' : '';
  $('tkSl').value = Math.round((TK.vt / TK.top) * 1000);
  TK.gec.forEach(g => {
    const id = g.t + g.k;
    if (TK.pat[id] || g.ts > s.ts) return;
    TK.pat[id] = 1;
    if (atla) return;
    try {
      const ll = pointAt(WPD[g.k]);
      const m = L.marker(ll, {
        icon: L.divIcon({
          className: '',
          html: '<div class="tkPat">' + (g.t === 'var' ? '🏁 ' : '✓ ') + esc(kod(g.k) + ' ' + ad(g.k)) + '</div>',
          iconSize: null
        }),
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
function tkKapat() {
  TK.on = false;
  TK.oyn = false;
  cancelAnimationFrame(TK.raf);
  try {
    map.removeLayer(TK.ly);
  } catch (_) {}
  const b = $('tkPanel');
  if (b) b.classList.remove('on');
  document.body.classList.remove('tkAcik');
}
try {
  $('bHm').onclick = hxAc;
  $('bTk').onclick = tkAc;
} catch (_) {}
