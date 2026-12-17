// ---- Durum ----
let PTS = [],
  yon = store.get('it_yon') || 'G',
  ROUTE = null,
  R = [],
  CUM = [],
  WPD = [],
  ORD = [];
let IT = [],
  SIL = [];
let prog = 0,
  gecilen = new Set(),
  EV = [],
  lastFix = null,
  lastFixT = null,
  watchId = null,
  follow = true,
  offRoute = false,
  speed = null,
  wake = null,
  actx = null;
const sk = () => 'it_s_' + yon;
function kodDuzelt(P) {
  if (!P || P.length < 3) return P;
  P[0][0] = 'YÇN';
  P[0][1] = 'YBN';
  P[P.length - 1][0] = 'YBN';
  P[P.length - 1][1] = 'YÇN';
  P.forEach((p, i) => {
    if (i > 0 && i < P.length - 1) {
      p[0] = String(p[0]).replace(/^Y(BN|ÇN)/, 'YKN');
      p[1] = String(p[1]).replace(/^Y(BN|ÇN)/, 'YKN');
    }
  });
  return P;
}
// 11.12.2026 intikali: gönderilen Tamamlayıcı Not-3'teki maddeleri bir kez yerleştir
function bugunNotDuzelt2() {
  try {
    const d = new Date();
    if (yon !== 'G' || d.getFullYear() !== 2026 || d.getMonth() !== 11 || d.getDate() !== 11 || store.get('it_vs3')) return;
    const ts = (h, m) => {
      const x = new Date();
      x.setHours(h, m, 0, 0);
      return x.getTime();
    };
    let k5 = -1;
    ORD.forEach((pi, k) => {
      if (kod(k) === 'YKN-5') k5 = k;
    });
    if (k5 < 0) return;
    const t9 =
      'YKN-5 (Gaziantep) saat 15.54’te varış, YKN-5 Dinlenme tesisinde İhtiyaç molası verilmiştir. İntikal devam ettiğinde bilgi verilecektir.';
    const t10 = 'İhtiyaç molası sona ermiştir. YKN-5’ten Saat 16.30’da intikale tekrar başlanmıştır.';
    let it = IT.find(x => x.key === k5 + 'gec');
    if (it) {
      it.txt = t9;
      it.ts = ts(15, 54);
      it.el = 1;
    } else IT.push({ id: 'vs9', ts: ts(15, 54), txt: t9, key: '', el: 1 });
    if (!IT.some(x => x.txt === t10)) IT.push({ id: 'vs10', ts: ts(16, 30), txt: t10, key: '', el: 1 });
    IT = IT.filter(x => !(x.key === '' && !x.el && /mola/i.test(x.txt) && x.ts >= ts(15, 40) && x.ts <= ts(16, 40)));
    const g5 = EV.find(e => e.k === k5 && e.t === 'gec');
    if (g5) g5.ts = ts(15, 54);
    if (!EV.some(e => e.t === 'mx' && Math.abs(e.ts - ts(15, 54)) < 20 * 60000))
      EV.push({
        k: Math.min(k5 + 1, ORD.length - 1),
        t: 'mx',
        ts: ts(15, 54),
        bit: ts(16, 30),
        ilce: 'YKN-5 Dinlenme tesisi',
        yer: 'YKN-5 (Gaziantep)',
        notta: 1
      });
    store.set('it_vs3', 1);
    saveProg();
    setTimeout(() => yayinla(true), 500);
  } catch (e) {}
}
function bugunNotDuzelt() {
  setTimeout(bugunNotDuzelt2, 0);
  try {
    const d = new Date();
    if (yon !== 'G' || d.getFullYear() !== 2026 || d.getMonth() !== 11 || d.getDate() !== 11 || store.get('it_vs2')) return;
    const ts = (h, m) => {
      const x = new Date();
      x.setHours(h, m, 0, 0);
      return x.getTime();
    };
    const ek = [
      [12, 45, 'Saat 12.45’te Viranşehir çıkışında yemek ve ihtiyaç molası verilmiştir. İntikal devam ettiğinde bilgi verilecektir.'],
      [13, 45, 'Viranşehir mola sona ermiştir. Saat 13.45’te İntikale tekrar başlanmıştır.']
    ];
    IT = IT.filter(it => !(/mola/i.test(it.txt) && it.ts >= ts(12, 0) && it.ts <= ts(14, 0)));
    ek.forEach(([h, m, t], j) => IT.push({ id: 'vs' + j, ts: ts(h, m), txt: t, key: '', el: 1 }));
    EV.forEach(e => {
      if (e.t === 'mx' && e.ts < ts(14, 30)) e.notta = 1;
    });
    const k3 = EV.find(e => e.k === 3 && e.t === 'gec');
    if (k3) {
      k3.ts = ts(11, 32);
      delete k3.yk;
    }
    const k2 = EV.find(e => e.k === 2 && e.t === 'gec');
    if (k2) {
      k2.ts = ts(10, 58);
      delete k2.yk;
    }
    const it3 = IT.find(it => it.key === '3gec');
    if (it3) {
      it3.ts = ts(11, 32);
      it3.el = 0;
    }
    const it2 = IT.find(it => it.key === '2gec');
    if (it2) {
      it2.ts = ts(10, 58);
      it2.el = 0;
    }
    store.set('it_vs2', 1);
    saveProg();
  } catch (e) {}
}
function tohum() {
  const t = (CFG.i && CFG.i[yon]) || {};
  IT = (t.m || []).map((m, j) => ({ id: 't' + j, ts: m.ts, txt: m.txt }));
  SIL = (t.sil || []).slice();
}
function loadProg() {
  const s = store.get(sk());
  if (!s) {
    prog = 0;
    gecilen = new Set();
    EV = [];
    tohum();
    return;
  }
  prog = s.p || 0;
  gecilen = new Set(s.g || []);
  EV = s.e || [];
  if (s.it) {
    IT = s.it;
    SIL = s.sil || [];
  } else {
    tohum();
    EV.forEach(e => itEkle(e));
  }
  bugunNotDuzelt();
}
function saveProg() {
  store.set(sk(), {
    p: prog,
    g: [...gecilen],
    e: EV,
    it: IT,
    sil: SIL,
    kk: (() => {
      try {
        return Math.round(kalanYol(CUM[CUM.length - 1]));
      } catch (_) {
        return null;
      }
    })(),
    va: (() => {
      try {
        return Math.round(eta(last()));
      } catch (_) {
        return null;
      }
    })(),
    it: IT,
    sil: SIL
  });
}
const last = () => WPD.length - 1;
const kod = k => (yon === 'G' ? PTS[ORD[k]][0] : PTS[ORD[k]][1]);
const ad = k => PTS[ORD[k]][2];
const bir = k => PTS[ORD[k]][3] || '';
const mola = k => !!PTS[ORD[k]][6];
const nm = k => kod(k) + ' ' + ad(k) + (bir(k) ? ' (' + bir(k) + ')' : '');

function duzBacak(a, b) {
  const o = [],
    n = Math.max(2, Math.round(hav(a, b) / 2000));
  for (let k = 0; k < n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  return o;
}
// Güzergah geometrisi: her bacak ayrı önbellekte; ağ yavaşsa açılış beklemez (düz çizgiyle açılır, yol arka planda gelir)
function rotaNoktalari() {
  return PTS.filter((p, i) => i === 0 || i === PTS.length - 1 || !/kulu/i.test(p[2] || '')).map(p => [+p[4], +p[5]]);
}
function bacakAnah(a, b) {
  return 'it_rb_' + a[0].toFixed(4) + ',' + a[1].toFixed(4) + ';' + b[0].toFixed(4) + ',' + b[1].toFixed(4);
}
async function bacakGetir(a, b) {
  const k = bacakAnah(a, b),
    c = store.get(k);
  if (c && c.length > 1) return { g: c, ok: 1 };
  const ac = new AbortController(),
    to = setTimeout(() => ac.abort(), 9000);
  try {
    const r = await fetch(
      'https://router.project-osrm.org/route/v1/driving/' +
        a[1] +
        ',' +
        a[0] +
        ';' +
        b[1] +
        ',' +
        b[0] +
        '?overview=full&geometries=geojson',
      { signal: ac.signal }
    );
    const j = await r.json();
    const g = j.routes[0].geometry.coordinates.map(c => [+c[1].toFixed(5), +c[0].toFixed(5)]);
    const uz = j.routes[0].distance,
      kus = hav(a, b);
    if (g.length < 2 || hav(g[0], a) > 5000 || hav(g[g.length - 1], b) > 5000 || uz > kus * 2.2 + 20000) throw 0;
    try {
      store.set(k, g);
      const Ls = (store.get('it_rbListe') || []).filter(x => x !== k);
      Ls.push(k);
      while (Ls.length > 30) store.del(Ls.shift());
      store.set('it_rbListe', Ls);
    } catch (_) {}
    return { g, ok: 1 };
  } catch (e) {
    return { g: duzBacak(a, b).concat([b]), ok: 0 };
  } finally {
    clearTimeout(to);
  }
}
function rotaBirlestir(P, S) {
  const G = [];
  let duz = 0;
  S.forEach((s, i) => {
    if (!s.ok) duz++;
    G.push(...(i ? s.g.slice(1) : s.g));
  });
  return { G, src: duz ? (duz === S.length ? 'düz' : 'kısmi') : 'yol' };
}
// hızlı: önbellekte olan bacaklar yol, olmayanlar düz – ağ beklenmez
function rotaArkadaTamamla() {
  if (ROUTE.src === 'yol') return;
  const imza = JSON.stringify(rotaNoktalari());
  getRoute()
    .then(r => {
      if (r.src !== 'düz' && JSON.stringify(rotaNoktalari()) === imza && r.G.length !== ROUTE.G.length) {
        ROUTE = r;
        RC.hat = '';
        RC.ikon = [];
        RC.cizgi = '';
        setupYon();
        try {
          render(true);
        } catch (_) {}
        if (r.src === 'yol') osmGetir(false);
      }
    })
    .catch(() => {});
}
function rotaHizli() {
  const P = rotaNoktalari();
  return rotaBirlestir(
    P,
    P.slice(0, -1).map((a, i) => {
      const c = store.get(bacakAnah(a, P[i + 1]));
      return c && c.length > 1 ? { g: c, ok: 1 } : { g: duzBacak(a, P[i + 1]).concat([P[i + 1]]), ok: 0 };
    })
  );
}
async function getRoute() {
  const P = rotaNoktalari();
  // eski tek parça önbellek varsa bacaklara böl (geriye uyum)
  const S = [];
  for (let i = 0; i < P.length - 1; i++) S.push(await bacakGetir(P[i], P[i + 1]));
  return rotaBirlestir(P, S);
}
function project(ll, from, to) {
  const cos = Math.cos((ll[0] * Math.PI) / 180),
    K = 111320;
  let best = { off: 1e12, d: 0 };
  const i0 = Math.max(0, from | 0),
    i1 = Math.min(R.length - 1, to == null ? R.length - 1 : to);
  for (let i = i0; i < i1; i++) {
    const a = R[i],
      b = R[i + 1];
    const ax = a[1] * cos * K,
      ay = a[0] * K,
      bx = b[1] * cos * K,
      by = b[0] * K,
      px = ll[1] * cos * K,
      py = ll[0] * K;
    const dx = bx - ax,
      dy = by - ay,
      L2 = dx * dx + dy * dy;
    let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const off = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    if (off < best.off) best = { off, d: CUM[i] + t * (CUM[i + 1] - CUM[i]) };
  }
  return best;
}
function idxAt(d) {
  let lo = 0,
    hi = CUM.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (CUM[m] <= d) lo = m;
    else hi = m - 1;
  }
  return lo;
}
function pointAt(d) {
  const i = idxAt(d);
  if (i >= R.length - 1) return R[R.length - 1];
  const t = (d - CUM[i]) / (CUM[i + 1] - CUM[i] || 1);
  return [R[i][0] + (R[i + 1][0] - R[i][0]) * t, R[i][1] + (R[i + 1][1] - R[i][1]) * t];
}

function setupYon() {
  R = yon === 'G' ? ROUTE.G : ROUTE.G.slice().reverse();
  CUM = [0];
  for (let i = 1; i < R.length; i++) CUM.push(CUM[i - 1] + hav(R[i - 1], R[i]));
  ORD = yon === 'G' ? [...PTS.keys()] : [...PTS.keys()].reverse();
  const po = CFG.po || {};
  let lp = 0;
  WPD = ORD.map(pi => {
    const ll = po[pi] || [+PTS[pi][4], +PTS[pi][5]];
    const d = Math.max(project(ll).d, lp);
    lp = d;
    return d;
  });
  WPD[0] = 0;
  WPD[last()] = CUM[CUM.length - 1];
  loadProg();
  pins.forEach(m => map.removeLayer(m));
  pins = ORD.map((pi, k) => {
    const m = L.marker(pointAt(WPD[k]), { icon: L.divIcon({ className: '', html: '', iconSize: [0, 0] }), zIndexOffset: 400 }).addTo(map);
    m.on('click', () => manuel(k));
    return m;
  });
  map.getContainer().classList.toggle('uzak', map.getZoom() < 9);
  try {
    dzPinBagla();
  } catch (e) {}
  try {
    VK.adK = '';
    vkAdlar();
  } catch (e) {}
  $('yG').classList.toggle('on', yon === 'G');
  $('yD').classList.toggle('on', yon === 'D');
  $('sim').max = Math.round(CUM[CUM.length - 1] / 100);
  const bacak = WPD.slice(1)
    .map((d, i) => kod(i) + '→' + kod(i + 1) + ' ' + km(d - WPD[i]))
    .join(' · ');
  $('rInfo').textContent =
    'Güzergah: ' +
    km(CUM[CUM.length - 1]) +
    ' — ' +
    bacak +
    (ROUTE.src === 'düz'
      ? ' (yol verisi alınamadı, noktalar düz çizgiyle birleştirildi)'
      : ROUTE.src === 'kısmi'
        ? ' (bazı bölümler düz çizgiyle)'
        : ' (karayolu güzergahı)');
  if (map.hasLayer(bus)) map.removeLayer(bus);
  RC.cizgi = '';
  RC.ikon = [];
  RC.hat = '';
  lyCase.setLatLngs(R);
  lyGolge.setLatLngs(R);
  render('hepsi');
}
function st(k) {
  if (gecilen.has(k)) return 'gec';
  if (Math.abs(prog - WPD[k]) < YAKIN) return 'bur';
  return 'sir';
}
function nextIdx() {
  for (let k = 0; k < WPD.length; k++) if (!gecilen.has(k) && st(k) !== 'bur') return k;
  return -1;
}
function curIdx() {
  for (let k = 0; k < WPD.length; k++) if (st(k) === 'bur') return k;
  return -1;
}
