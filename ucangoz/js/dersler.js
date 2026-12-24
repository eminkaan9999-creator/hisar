/* HİSAR UÇAN GÖZ — uçuş okulunun dersleri: öğretmen pilot, alıştırma parçaları, ders metinleri
   Bu dosya ekrana bir şey çizmez; akış ve görünüm okul.js'tedir.
   Öğretmen gerçek çubuklarla ve gerçek fizikle uçar: konuma, hıza dokunmaz; yalnız {thr, yaw, pitch, roll} yazar.
   Parça: {t: tür, s: söz, …ölçüler}. Türün işlevleri (TUR.tür):
     bas(p, B)            parça başlarken
     pilot(p, B, h, out)  öğretmenin çubukları
     olc(p, B, h)         ölçüm: p.oran 0..1, p.ic (ölçütün içinde), p.bitti, p.hata (metin: geri alınır), p.sap (sapma)
     ipucu(p, B)          o ana özel yönlendirme (yoksa öğretmenin çubuğundan üretilir)
   B: {d: drone, env, g: oyun, w: dünya, y0: çalışma alanının yüksekliği} */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, K = U.clamp, DEG = U.DEG, G = 9.81;
  const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _u = new THREE.Vector3();
  const upY = (d) => _u.set(0, 1, 0).applyQuaternion(d.quat).y;

  /* ---------- öğretmen pilot: istenen hız, ivme ve yönü çubuk konumuna çevirir (her araç, her yardım) ---------- */
  // istenen itki / ağırlık oranı → gaz çubuğu (denge ve akroda gaz pilottadır, orta çubuk asılı tutar)
  function gazCubugu(d, n) {
    const f = d.arac && d.arac.f, m = UG.MODES[d.mode];
    n = Math.max(0, n);
    if (!f) return K(n >= 1 ? (n - 1) / (m.tmax - 1) : n - 1, -1, 1);
    const w = d.fiz.wMax > 1 ? d.fiz.wMax : UG.fizik.enCokW(f, d.tel.v), T = 4 * f.kT * w * w || 1, ag = f.m * G;
    const as = UG.fizik.itkiden(K(ag / T, 0, 0.98)), g = K(UG.fizik.itkiden((n * ag) / T), 0, 1);
    return K(g >= as ? (g - as) / (1 - as) : g / as - 1, -1, 1);
  }
  // gaz pilottayken irtifayı koruyan gaz çubuğu
  const irtifaTut = (d, y, k) => gazCubugu(d, K((G + (1.6 * (y - d.pos.y) - 2.4 * d.vel.y) * k) / (G * Math.max(upY(d), 0.35)), 0.1, 3));
  // akroda çubuğun tam karşılığı olan dönüş hızları (rad/sn): yatış ve sapma
  const donusHizi = (d) => { const f = d.arac && d.arac.f; return f ? Math.min(f.donus, 430) * DEG : UG.MODES.akro.rate; };
  const sapmaHizi = (d) => (d.mode !== 'akro' ? UG.MODES[d.mode].yaw : d.arac ? Math.min(donusHizi(d) * 0.72, 7) : UG.MODES.akro.yaw);
  // akro: gövdenin yukarı yönünü verilen yöne çevir
  function tutum(d, x, y, z, out, kA) {
    const f = d.arac && d.arac.f, rm = donusHizi(d);
    if (!kA) kA = f ? Math.min(9, 0.42 / f.tauD) : 7;
    _q.copy(d.quat); _q.x = -_q.x; _q.y = -_q.y; _q.z = -_q.z;
    _v.set(x, y, z).normalize().applyQuaternion(_q);
    const sn = Math.hypot(_v.x, _v.z), w = Math.min(Math.atan2(sn, _v.y) * kA, rm) / (sn > 1e-5 ? sn : 1);
    out.pitch = K((-_v.z * w) / rm, -1, 1); out.roll = K((_v.x * w) / rm, -1, 1);
  }
  // istek: hız, ivme, yön (rad), dönüş (rad/sn), en çok yatış (derece), k sertlik (öğretmen 1; öğrenciye öneri 0,5: geç tepki veren el salınıma girmesin)
  const R = { vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 0, yon: 0, dz: 0, egim: 48, k: 1 };
  function sur(d, env, o, out) {
    const m = UG.MODES[d.mode], f = d.arac && d.arac.f, sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), v = d.vel, W = env.wind;
    const dz = o.dz + U.wrapPi(o.yon - d.yaw) * 2.8 * o.k, c = d.mode === 'akro' ? 0 : f ? (d.mode === 'kolay' ? 0.8 : 0) : m.carve;
    out.yaw = K(-dz / sapmaHizi(d), -1, 1);
    if (d.landed) { out.pitch = out.roll = out.yaw = 0; out.thr = o.vy > 0.2 ? 0.5 : -0.4; return; }
    const yr = f ? K(dz, -(m.yaw || 9), m.yaw || 9) : d.yawRate;
    let ax = o.ax - c * yr * v.z, az = o.az + c * yr * v.x;
    if (d.mode === 'kolay') {                                                               // çubuk hız ister
      const k = f ? 0 : (0.22 + 0.011 * Math.hypot(o.vx, o.vz)) / 2.3, kI = f ? 2.26 : 2.3;
      const hx = o.vx * (1 + k) + ax / kI, hz = o.vz * (1 + k) + az / kI, hf = -hx * sy - hz * cy, hr = hx * cy - hz * sy;
      out.pitch = K(hf / (hf >= 0 ? m.vmax : m.vback), -1, 1); out.roll = K(hr / m.vside, -1, 1);
    } else {                                                                                // çubuk yatış (akroda dönüş hızı) ister
      const wx = W ? W.x : 0, wz = W ? W.z : 0, k = (f ? 0.18 : 0.22) + 0.011 * Math.hypot(v.x - wx, v.z - wz);
      ax += 2.4 * o.k * (o.vx - v.x) + k * (v.x - wx); az += 2.4 * o.k * (o.vz - v.z) + k * (v.z - wz);
      const lim = G * Math.tan(o.egim * DEG), a = Math.hypot(ax, az);
      if (a > lim) { ax *= lim / a; az *= lim / a; }
      const ay = o.ay + 3.2 * o.k * (o.vy - v.y) + 0.1 * v.y;
      if (m.gazli || m.rate) out.thr = gazCubugu(d, K((G + ay) / (G * Math.max(upY(d), 0.35)), 0.05, 4));
      if (d.mode === 'akro') { tutum(d, ax, Math.max(G + ay, 3), az, out, o.k < 1 ? 2.2 : 0); return; }
      const g = m.gazli ? Math.max(G + ay, 4) : G;
      out.pitch = K(Math.atan((-ax * sy - az * cy) / g) / m.tilt, -1, 1); out.roll = K(Math.atan((ax * cy - az * sy) / g) / m.tilt, -1, 1);
      if (m.gazli) return;
    }
    const hy = o.vy + o.ay / 5.5;
    out.thr = K(hy / (hy >= 0 ? m.up : m.down), -1, 1);
  }
  const komut = (p, d) => { p.Tx = d.vel.x; p.Ty = d.vel.y; p.Tz = d.vel.z; };             // yumuşatılmış hız komutu, o anki hızdan başlar
  // bir noktaya git ve orada kal: yaklaştıkça yavaşlar, komut yumuşak değişir
  function hedefe(p, B, h, x, y, z, yon, hz, out) {
    const d = B.d, ex = x - d.pos.x, ez = z - d.pos.z, r = Math.hypot(ex, ez), k = R.k, s = Math.min(hz, r * 1.2 * k, Math.sqrt(3.4 * k * r)) / (r || 1), a = 3.4 * h;
    const dx = K(ex * s - p.Tx, -a, a), dz = K(ez * s - p.Tz, -a, a), dy = K(K((y - d.pos.y) * 1.3 * k, -(p.in || 3), p.cik || 3.5) - p.Ty, -a * 1.6, a * 1.6);
    p.Tx += dx; p.Ty += dy; p.Tz += dz;
    R.vx = p.Tx; R.vy = p.Ty; R.vz = p.Tz; R.ax = (dx / h) * 0.8; R.ay = (dy / h) * 0.5; R.az = (dz / h) * 0.8; R.yon = yon; R.dz = 0; R.egim = 48;
    sur(d, B.env, R, out);
  }
  // yönlendirmeye değer en küçük çubuk farkı: aynı fark her araçta başka büyüklükte bir harekettir (dönüş 13°/sn, hız 1,1 m/sn, yatış 4°, itki onda bir)
  function esik(d, o) {
    const m = UG.MODES[d.mode], k = d.mode === 'kolay';
    o.yaw = (13 * DEG) / sapmaHizi(d); o.pitch = o.roll = k ? 1.1 / m.vmax : m.rate ? (16 * DEG) / donusHizi(d) : (4 * DEG) / m.tilt; o.thr = m.gazli || m.rate ? Math.max(0.025, gazCubugu(d, 1.1)) : 0.55 / m.up;
  }
  const kerteriz = (d, x, z) => Math.atan2(-(x - d.pos.x), -(z - d.pos.z));                 // o noktaya bakan burun yönü (rad)

  /* ---------- yol: noktalardan eşit aralıklı örnekler. P konum, T teğet, E eğrilik, V o noktadaki hız sınırı ---------- */
  const bir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  function yolKur(H, o) {
    const S = [0];
    for (let i = 1; i < H.length; i++) S.push(S[i - 1] + Math.hypot(H[i][0] - H[i - 1][0], H[i][1] - H[i - 1][1], H[i][2] - H[i - 1][2]));
    const L = S[S.length - 1], n = Math.max(4, Math.round(L / 0.5)) + 1, ds = L / (n - 1), P = [], T = [], E = [], V = new Float32Array(n), son = n - 1;
    for (let i = 0, j = 0; i < n; i++) {
      const s = i * ds; while (j < S.length - 2 && S[j + 1] < s) j++;
      const u = K((s - S[j]) / (S[j + 1] - S[j] || 1), 0, 1), a = H[j], b = H[j + 1];
      P.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
    }
    for (let i = 0; i < n; i++) T.push(bir(P[Math.max(0, i - 1)], P[Math.min(son, i + 1)]));
    for (let i = 0; i < n; i++) { const a = T[Math.max(0, i - 1)], b = T[Math.min(son, i + 1)], k = 1 / (ds * (i && i < son ? 2 : 1)); E.push([(b[0] - a[0]) * k, (b[1] - a[1]) * k, (b[2] - a[2]) * k]); }
    for (let k = 0; k < 3; k++) for (let i = 1, a = E[0]; i < son; i++) { const b = E[i], c = E[i + 1]; E[i] = [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4, (a[2] + 2 * b[2] + c[2]) / 4]; a = b; }   // eğrilik yumuşasın: hız dalgalanmaz
    const aY = o.yanal || 3.2, aB = 2.2;
    for (let i = 0; i < n; i++) V[i] = Math.max(0.5, Math.min(o.hiz || 6, Math.sqrt(aY / (Math.hypot(E[i][0], E[i][2]) + 1e-6))));
    V[son] = o.akar ? V[son] : 0.3;                                                         // akar: sonda durmaz
    for (let i = son - 1; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] * V[i + 1] + 2 * aB * ds));
    for (let i = 1; i < n; i++) V[i] = Math.min(V[i], Math.sqrt(V[i - 1] * V[i - 1] + 2 * aB * ds));
    return { L, n, ds, P, T, E, V, a: aB };
  }
  const ornek = (A, Y, s, out) => { const t = K(s / Y.ds, 0, Y.n - 1.001), i = t | 0, u = t - i, a = A[i], b = A[i + 1]; for (let k = 0; k < 3; k++) out[k] = a[k] + (b[k] - a[k]) * u; return out; };
  // biçimler: hepsi ham nokta dizisi verir ([x, y, z]); sağa dönüş artı yön
  const SEKIL = {
    cizgi(p, B) { return p.n.map((q) => [q[0], B.y0 + (q[2] == null ? p.alt : q[2]), q[1]]); },
    egri(p, B) {
      const c = new THREE.CatmullRomCurve3(SEKIL.cizgi(p, B).map((q) => new THREE.Vector3(q[0], q[1], q[2])), false, 'centripetal');
      return c.getSpacedPoints(p.n.length * 24).map((q) => [q.x, q.y, q.z]);
    },
    cember(p, B) {
      const L = [], N = Math.max(24, Math.round(Math.abs(p.kac) * 160)), a1 = p.alt2 == null ? p.alt : p.alt2;
      for (let i = 0; i <= N; i++) { const u = i / N, a = (p.a0 || 0) * DEG + u * p.kac * Math.PI * 2; L.push([p.x + p.r * Math.sin(a), B.y0 + p.alt + (a1 - p.alt) * u, p.z - p.r * Math.cos(a)]); }
      return L;
    },
    sekiz(p, B) {
      const L = [];
      for (let i = 0; i <= 240; i++) { const t = Math.PI / 2 + (i / 240) * Math.PI * 2 * (p.kac || 1), q = 1 + Math.sin(t) * Math.sin(t); L.push([p.x + ((p.ters ? -1 : 1) * p.r * Math.cos(t)) / q, B.y0 + p.alt, p.z + (p.r * Math.sin(t) * Math.cos(t)) / q]); }
      return L;
    },
  };

  /* ---------- alıştırma parçaları ---------- */
  const TUR = {};
  const _p = [0, 0, 0], _t = [0, 0, 0], _k = [0, 0, 0];
  const sapEkle = (p, e, h) => { p.sT += e * h; p.sN += h; p.sap = p.sT / p.sN; };
  const icSay = (p, ic, h) => { p.ic = ic; p.acc = ic ? p.acc + h : Math.max(0, p.acc - h * 0.6); const T = p.sure || 0.01; p.oran = K(p.acc / T, 0, 1); if (p.acc >= T) p.bitti = true; };

  /* tut: istenen yere, irtifaya, yöne gel ve sure sn kal. x z alt (m), r küre yarıçapı ya da tol irtifa payı, yon derece ± ty */
  TUR.tut = {
    bas(p, B) {
      const d = B.d;
      p.hx = p.x != null ? p.x : d.pos.x; p.hz = p.z != null ? p.z : d.pos.z; p.hy = p.alt != null ? B.y0 + p.alt : Math.max(d.pos.y, B.y0 + 3);
      p.ya = p.yon != null ? -p.yon * DEG : d.yaw;
      p.pay = p.r || p.tol || p.ty || 12; p.birim = p.r || p.tol ? 'm' : '°';
      p.yer.set(p.hx, p.hy, p.hz);
    },
    pilot(p, B, h, out) {
      const d = B.d, uzak = Math.hypot(p.hx - d.pos.x, p.hz - d.pos.z);
      if (!B.ogretmen) {                                                                    // öğrenciden istenmeyen şey yönlendirilmez: yalnız durması beklenir
        if (!p.r) { p.hx = d.pos.x + d.vel.x * 0.5; p.hz = d.pos.z + d.vel.z * 0.5; }
        if (p.yon == null) p.ya = uzak > 12 ? kerteriz(d, p.hx, p.hz) : d.yaw;
      } else if (uzak > 6 && p.yuz) p.ya = kerteriz(d, p.hx, p.hz);                          // yuz: giderken burnunu hedefe çevir
      hedefe(p, B, h, p.hx, p.hy, p.hz, p.ya, p.hiz || 6, out);
    },
    olc(p, B, h) {
      const d = B.d, dy = Math.abs(d.pos.y - p.hy), uz = d.pos.distanceTo(p.yer), ye = Math.abs(U.wrapPi(-(p.yon || 0) * DEG - d.yaw)) / DEG;
      const e = Math.max(p.r ? uz / p.r : 0, p.tol ? dy / p.tol : 0, p.yon != null ? ye / (p.ty || 12) : 0);
      const ic = e <= 1 && !d.landed && (p.yavas == null || d.speed() <= p.yavas);
      if (ic) sapEkle(p, p.r ? uz : p.tol ? dy : ye, h);
      icSay(p, ic, h);
    },
  };

  /* in: r yarıçaplı alana yumuşak iniş (pad: pist adı ya da x, z) */
  TUR.in = {
    bas(p, B) {
      const q = p.pad ? B.w.pads[p.pad] : { x: p.x, z: p.z, y: B.y0 };
      p.hx = q.x; p.hz = q.z; p.hy = q.y; p.r = p.r || q.r; p.ya = p.yon != null ? -p.yon * DEG : B.d.yaw; p.pay = p.r; p.birim = 'm'; p.a0 = Math.max(2, B.d.pos.y - q.y); p.iner = false; p.uctu = !B.d.landed;
      p.yer.set(q.x, q.y + 0.4, q.z);
    },
    pilot(p, B, h, out) {
      const d = B.d, r = Math.hypot(p.hx - d.pos.x, p.hz - d.pos.z), yuk = d.pos.y - p.hy;
      if (d.landed) { out.yaw = out.pitch = out.roll = 0; out.thr = p.uctu ? 0 : 0.5; return; }
      p.iner = B.ogretmen ? r < (p.iner ? 1.3 : 0.4) && Math.hypot(d.vel.x, d.vel.z) < 0.7 : r < p.r * (p.iner ? 0.85 : 0.5) && Math.hypot(d.vel.x, d.vel.z) < 1.6;   // öğrenciye daha bol pay
      if (r > 9 && !p.ters) p.ya = kerteriz(d, p.hx, p.hz);
      const y = p.iner ? d.pos.y - (yuk > 3 ? 1.5 : 0.75) / 1.3 : p.hy + (r > 9 ? Math.max(5, Math.min(yuk, p.gel || 12)) : Math.max(2.5, Math.min(yuk, 4)));
      hedefe(p, B, h, p.hx, y, p.hz, p.ya, p.hiz || 6, out);
      if (p.iner && yuk < 0.3) out.thr = Math.min(out.thr, B.ogretmen ? -0.12 : -0.3);
    },
    olc(p, B, h) {
      const d = B.d, r = Math.hypot(p.hx - d.pos.x, p.hz - d.pos.z), yuk = Math.max(0, d.pos.y - p.hy);
      p.ic = r <= p.r;
      if (!d.landed) { p.uctu = true; if (yuk > 0.3) p.dok = -d.vel.y; p.oran = p.ic ? K(1 - yuk / p.a0, 0.02, 0.98) : 0; } else if (p.uctu) {
        if (p.ic) { p.sap = r; p.sN = 1; p.oran = 1; p.bitti = true; } else p.hata = 'Dairenin dışına indin.';
      }
    },
    ipucu(p, B) { const d = B.d; return p.r < 3 && !d.landed && B.g.view === 'fpv' && d.sabitKamera == null && B.g.gimT > -60 && Math.hypot(p.hx - d.pos.x, p.hz - d.pos.z) < 5 ? 'Kamerayı aşağı çevir, altını gör' : null; },
  };

  /* yol: çizgiyi izle. sekil + ölçüleri, tol (m), bak: 'ileri' | 'merkez' | sabit derece */
  TUR.yol = {
    bas(p, B) {
      if (!p.Y) p.Y = yolKur(SEKIL[p.sekil](p, B), p);
      p.sR = 0; p.vR = 0; p.sP = 0; p.pay = p.tol = p.tol || 3; p.birim = 'm'; p.yer.fromArray(p.Y.P[0]); p.nt = 0; p.dis = 0; p.uz = 0;
    },
    yonu(p, d, x, z, tx, tz) { return p.bak === 'merkez' ? Math.atan2(-(p.x - x), -(p.z - z)) : p.bak == null || p.bak === 'ileri' ? Math.atan2(-tx, -tz) : -p.bak * DEG; },
    pilot(p, B, h, out) {
      const d = B.d, Y = p.Y;
      p.sR = Math.max(p.sR, p.sP);
      ornek(Y.P, Y, p.sR, _p); ornek(Y.T, Y, p.sR, _t); ornek(Y.E, Y, p.sR, _k);
      const ex = _p[0] - d.pos.x, ey = _p[1] - d.pos.y, ez = _p[2] - d.pos.z, er = Math.hypot(ex, ey, ez), yon = TUR.yol.yonu(p, d, _p[0], _p[2], _t[0], _t[2]);
      const ye = Math.abs(U.wrapPi(yon - d.yaw)), pay = p.tol * 0.5;                        // öğretmen de pilotu bekler: çizgi üstündeki nokta çok ileri kaçmaz
      const vh = Y.V[Math.min(Y.n - 1, Math.round(p.sR / Y.ds))] * K(1.6 - er / pay, 0, 1) * K(1.5 - ye / 0.7, 0, 1) * (p.sR - p.sP > 5 ? 0 : 1);
      const dv = K((vh - p.vR) * 4 * h, -Y.a * 1.6 * h, Y.a * h);
      p.vR += dv; p.sR = Math.min(Y.L, p.sR + p.vR * h);
      const son = p.sR >= Y.L - 0.01 && !p.akar, v = son ? 0 : p.vR, tek = p.bak == null || p.bak === 'ileri';
      const c = K(4.5 / (er || 1), 0, 1.3 * R.k);                                            // uzaktaysa çizgiye makul hızla döner
      R.vx = _t[0] * v + ex * c; R.vy = _t[1] * v + ey * Math.min(1.5, c * 1.2); R.vz = _t[2] * v + ez * c;
      R.ax = (_t[0] * dv) / h + _k[0] * v * v; R.ay = _k[1] * v * v; R.az = (_t[2] * dv) / h + _k[2] * v * v; R.yon = yon; R.egim = 52;
      R.dz = tek ? v * (_t[2] * _k[0] - _t[0] * _k[2]) : p.bak === 'merkez' ? (-v * (p.kac > 0 ? 1 : -1)) / p.r : 0;
      sur(d, B.env, R, out);
    },
    olc(p, B, h) {
      const d = B.d, Y = p.Y;
      if (--p.nt <= 0) {                                                                    // en yakın nokta: 30 Hz yeter
        p.nt = 4;
        let e = 1e9, si = p.sP;
        for (let s = Math.max(0, p.sP - 1.5); s <= Math.min(Y.L, p.sP + 5); s += 0.5) { ornek(Y.P, Y, s, _p); const q = Math.hypot(_p[0] - d.pos.x, _p[1] - d.pos.y, _p[2] - d.pos.z); if (q < e) { e = q; si = s; } }
        p.uz = e; ornek(Y.T, Y, si, _t); ornek(Y.P, Y, si, _p);
        const ye = p.ty ? Math.abs(U.wrapPi(TUR.yol.yonu(p, d, d.pos.x, d.pos.z, _t[0], _t[2]) - d.yaw)) / DEG : 0;
        p.ic = e <= p.tol && ye <= (p.ty || 999);
        if (p.ic) p.sP = Math.max(p.sP, si);
      }
      if (p.sP > 1) sapEkle(p, p.uz, h);
      p.dis = p.ic ? 0 : p.dis + h;
      ornek(Y.P, Y, p.sP + 7, _p); p.yer.fromArray(_p);
      p.oran = K(p.sP / (Y.L - 1), 0, 1);
      if (p.sP >= Y.L - 1) p.bitti = true;
    },
    ipucu(p, B) {
      if (p.dis < 1.2) return null;
      if (p.uz <= p.tol) return p.bak === 'merkez' ? 'Burnunu ortadaki araca çevir' : typeof p.bak === 'number' ? 'Burnunu başladığın yöne çevir' : 'Burnunu gidiş yönüne çevir';
      const d = B.d, q = ornek(p.Y.P, p.Y, p.sP, _p), x = q[0] - d.pos.x, y = q[1] - d.pos.y, z = q[2] - d.pos.z, sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), i = -x * sy - z * cy, s = x * cy - z * sy;
      return Math.abs(y) > Math.max(Math.abs(i), Math.abs(s)) ? (y > 0 ? 'Çizgi yukarıda: yüksel' : 'Çizgi aşağıda: alçal') : 'Çizgi ' + (Math.abs(s) > Math.abs(i) ? (s > 0 ? 'sağında' : 'solunda') : i > 0 ? 'önünde' : 'arkanda') + ' kaldı';
    },
  };

  /* oyunun kendi görev nesneleri (game.seq). gorev: hepsi, oyun bitirir; kapilar: yalnız kapılar, çizilen yoldan */
  const gecis = (p, B) => {                                                                 // geçilen nesnelerin tam ortasından ne kadar sapıldı
    const g = B.g, d = B.d;
    for (; p.ck < g.cur; p.ck++) { const o = g.seq[p.ck]; sapEkle(p, o.t === 'gate' ? Math.hypot((d.pos.x - o.c.x) * o.r.x + (d.pos.z - o.c.z) * o.r.z, d.pos.y - o.c.y) : Math.hypot(d.pos.x - o.c.x, d.pos.z - o.c.z), 1); }
    if (g.seq[g.cur]) p.yer.copy(g.seq[g.cur].c);
    p.ic = true; p.oran = K(g.cur / p.n, 0, 1); p.deger = Math.min(p.n, g.cur) + ' / ' + p.n;
  };
  TUR.gorev = {
    bas(p, B) { p.n = B.g.seq.length; p.ck = 0; p.pay = 2.4; p.birim = 'm'; },
    pilot(p, B, h, out) { const o = B.g._bot(); out.thr = o.thr; out.yaw = o.yaw; out.pitch = o.pitch; out.roll = o.roll; },
    olc: gecis,
  };
  TUR.kapilar = {
    bas(p, B) {
      const d = B.d, L = [new THREE.Vector3(d.pos.x, Math.max(d.pos.y, B.y0 + 4), d.pos.z)];
      p.n = 0;
      for (const o of B.g.seq) if (o.t === 'gate') { p.n++; for (const k of [-5, 0, 5]) L.push(o.c.clone().addScaledVector(o.n, k)); }
      p.Y = yolKur(new THREE.CatmullRomCurve3(L, false, 'centripetal').getSpacedPoints(p.n * 60).map((q) => [q.x, q.y, q.z]), { hiz: p.hiz || 7, akar: 1 });
      TUR.yol.bas(p, B); p.tol = 4; p.pay = 2.4; p.ck = 0;
    },
    pilot(p, B, h, out) { TUR.yol.pilot(p, B, h, out); },
    olc(p, B, h) { const a = p.sT, n = p.sN; TUR.yol.olc(p, B, h); p.sT = a; p.sN = n; gecis(p, B); p.bitti = B.g.cur >= p.n; },
  };

  /* egim (akro): gövdeyi yana ya da ileri aci derece yatır, sure sn o açıda tut */
  TUR.egim = {
    bas(p, B) { p.ya = B.d.yaw; p.pay = p.tol = p.tol || 10; p.birim = '°'; p.hy = B.d.pos.y; p.yer.copy(B.d.pos); },
    pilot(p, B, h, out) {
      const d = B.d, a = p.aci * DEG, sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), s = Math.sin(a), yan = p.eks === 'yan';
      tutum(d, yan ? cy * s : -sy * s, Math.cos(a), yan ? -sy * s : -cy * s, out, 3.6 * R.k);     // kısa ve küçük dokunuş
      out.yaw = K(-(U.wrapPi(p.ya - d.yaw) * 2.8 * R.k) / sapmaHizi(d), -1, 1);
      out.thr = irtifaTut(d, p.hy, R.k);
    },
    olc(p, B, h) {
      const d = B.d, sy = Math.sin(d.yaw), cy = Math.cos(d.yaw); upY(d);
      const ileri = Math.atan2(-_u.x * sy - _u.z * cy, _u.y) / DEG, yan = Math.atan2(_u.x * cy - _u.z * sy, _u.y) / DEG;
      p.simdi = p.eks === 'yan' ? yan : ileri;
      const e = Math.abs(p.simdi - p.aci), ic = e <= p.tol && Math.abs(p.eks === 'yan' ? ileri : yan) <= p.tol + 6;
      if (ic) sapEkle(p, e, h);
      icSay(p, ic, h); p.deger = Math.round(Math.abs(p.simdi)) + '°';
    },
  };

  /* akro hareketleri: evre evre ilerler; evreyi pilotun gerçek durumu belirler, o yüzden hem öğretmene hem öğrenciye uyar */
  const evre = (p, e, d) => { p.ev = e; p.te = 0; if (d) komut(p, d); };
  const bekler = (B) => !!B.bekler && B.bekler();                                           // İzle'de söz bitmeden harekete geçilmez
  const duzMu = (d) => upY(d) > 0.985 && d.rates.length() < 0.7;
  const taban = (p, B) => { if (B.env.agl < (p.tabani || 7)) p.hata = 'Yere çok yaklaştın.'; };
  // takla ve tono: hazir → tirman → don → duzel.  eks 'x' takla, 'z' tono; yon +1 öne / sağa, -1 geriye / sola
  TUR.takla = {
    bas(p, B) { const d = B.d; evre(p, 'hazir', d); p.ya = d.yaw; p.y1 = B.y0 + p.alt; p.hx = p.x != null ? p.x : d.pos.x; p.hz = p.z != null ? p.z : d.pos.z; p.ac = 0; p.pay = p.kayip = p.kayip || 8; p.birim = 'm'; p.yer.set(p.hx, p.y1, p.hz); p.bek = 0; },
    pilot(p, B, h, out) {
      const d = B.d;
      if (p.ev === 'hazir') hedefe(p, B, h, p.hx, p.y1, p.hz, p.ya, 5, out);
      else if (p.ev === 'tirman') { tutum(d, 0, 1, 0, out); out.yaw = 0; out.thr = gazCubugu(d, 2.4); } else if (p.ev === 'don') { out.yaw = out.pitch = out.roll = 0; out[p.eks === 'z' ? 'roll' : 'pitch'] = p.yon; out.thr = gazCubugu(d, 0.3); } else hedefe(p, B, h, p.hx, p.yb, p.hz, p.ya, 4, out);
    },
    olc(p, B, h) {
      const d = B.d, w = (p.eks === 'z' ? -d.rates.z : -d.rates.x) * p.yon, u = upY(d);
      p.te += h; p.ic = true;
      if (p.ev === 'hazir') {
        p.yb = d.pos.y; p.en = d.pos.y; p.ac = 0;
        p.bek = duzMu(d) && d.speed() < 1.6 && Math.abs(d.pos.y - p.y1) < 3 ? p.bek + h : 0;
        if (p.bek > 0.5 && !bekler(B)) evre(p, 'tirman');
        if (w > 3 && u < 0.8) { evre(p, 'don'); p.ac = Math.acos(K(u, -1, 1)); }
      } else if (p.ev === 'tirman') {
        if (d.vel.y > 4.6 || (w > 3 && u < 0.85)) evre(p, 'don'); else if (p.te > 6) evre(p, 'hazir', d);
      } else if (p.ev === 'don') {
        p.ac = Math.max(0, p.ac + w * h);
        if (p.ac > Math.PI * 2 - Math.max(0.2, w * 0.075)) evre(p, 'duzel', d);
        else if (p.te > 0.7 && Math.abs(w) < 1.2) { if (u > 0.9 && p.ac < 1.2) { evre(p, 'hazir', d); p.bek = 0; } else if (p.te > 2.6) p.hata = 'Dönüş yarım kaldı.'; }
      } else if (p.te > 0.25 && duzMu(d) && Math.abs(d.vel.y) < 2.5) {
        p.sap = Math.max(0, p.yb - p.en); p.sN = 1;
        if (p.sap <= p.kayip) p.bitti = true; else { p.geri = 'Dönüş tamam ama ' + Math.round(p.sap) + ' m düştün. Önce yüksel, sonra dön.'; evre(p, 'hazir', d); p.bek = -1; }
      }
      p.en = Math.min(p.en, d.pos.y); taban(p, B);
      p.oran = p.ev === 'don' ? K(p.ac / (Math.PI * 2), 0, 1) : p.ev === 'duzel' ? 1 : 0; p.deger = Math.round(K(p.ac / DEG, 0, 360)) + '°';
    },
    ipucu(p) {
      const tak = p.eks !== 'z', yan = tak ? (p.yon > 0 ? '{P} çubuk sonuna kadar ileri' : '{P} çubuk sonuna kadar geri') : p.yon > 0 ? 'Sağ çubuk sonuna kadar sağa' : 'Sağ çubuk sonuna kadar sola';
      return { hazir: null, tirman: '{G} çubuk yukarı: hız al', don: yan + ', bırakma!', duzel: 'Bırak, düzelt, gaz ver' }[p.ev];
    },
  };
  // dalış: hazir → dal → topla.  ust: başlangıç irtifası, hedef: dalışın kesileceği irtifa, enAz–enCok: toparlanacağı aralık
  TUR.dalis = {
    bas(p, B) { const d = B.d; evre(p, 'hazir', d); p.ya = d.yaw; p.hx = d.pos.x; p.hz = d.pos.z; p.yer.set(p.hx, B.y0 + p.alt, p.hz); p.pay = 8; p.birim = 'm'; p.bek = 0; p.en = 1e9; p.hizi = 0; },
    pilot(p, B, h, out) {
      const d = B.d, sy = Math.sin(p.ya), cy = Math.cos(p.ya);
      if (p.ev === 'hazir') hedefe(p, B, h, p.hx, B.y0 + p.alt, p.hz, p.ya, 5, out);
      else if (p.ev === 'dal') { const a = 72 * DEG; tutum(d, -sy * Math.sin(a), Math.cos(a), -cy * Math.sin(a), out); out.yaw = 0; out.thr = gazCubugu(d, 0.2); } else {
        R.vx = -sy * 9; R.vz = -cy * 9; R.vy = p.te > 1.2 ? K((B.y0 + p.hedef - 8 - d.pos.y) * 0.8, -1, 2) : 0; R.ax = R.ay = R.az = R.dz = 0; R.yon = p.ya; R.egim = 40;
        sur(d, B.env, R, out);
      }
    },
    olc(p, B, h) {
      const d = B.d, y = d.pos.y - B.y0, u = upY(d);
      p.te += h; p.ic = true;
      if (p.ev === 'hazir') { p.en = 1e9; p.bek = y > p.alt - 4 && duzMu(d) ? p.bek + h : 0; if ((p.bek > 0.5 && !bekler(B)) || (y > p.alt - 12 && u < 0.6 && d.vel.y < -3)) evre(p, 'dal', d); } else if (p.ev === 'dal') {
        p.hizi = Math.max(p.hizi, d.speed());
        if (y < p.hedef) evre(p, 'topla', d); else if (u > 0.97 && d.vel.y > -1.5 && p.te > 5) evre(p, 'hazir', d);
      } else if (u > 0.9 && d.vel.y > -1 && p.te > 0.3) {
        p.sap = Math.abs(p.en - (p.enAz + p.enCok) / 2); p.sN = 1;
        if (p.hizi < 11) { p.geri = 'Biraz daha dik dal, hız kazan.'; evre(p, 'hazir', d); p.hizi = 0; } else p.bitti = true;
      }
      p.en = Math.min(p.en, y);
      if (p.ev !== 'hazir' && y < p.enAz) p.hata = 'Geç topladın, yere çok yaklaştın.';
      p.oran = p.ev === 'hazir' ? 0 : p.ev === 'topla' ? 1 : K((p.alt - y) / (p.alt - p.hedef), 0, 1); p.deger = Math.round(y) + ' m';
    },
    ipucu(p) { return { hazir: null, dal: '{P} çubuk ileri: burnunu yere ver, gazı kıs', topla: 'Şimdi {p} çubuğu geri çek, gaz ver!' }[p.ev]; },
  };
  // yarım takla dönüşü: hazir → yat (sırtüstü) → cek (burnu altından geçir) → duzel
  TUR.yarim = {
    bas(p, B) { const d = B.d; evre(p, 'hazir', d); p.ya = d.yaw; p.hx = d.pos.x; p.hz = d.pos.z; p.yer.set(p.hx - Math.sin(p.ya) * 25, B.y0 + p.alt, p.hz - Math.cos(p.ya) * 25); p.pay = p.kayip; p.birim = 'm'; p.ac = 0; p.bek = 0; },
    pilot(p, B, h, out) {
      const d = B.d, sy = Math.sin(p.ya), cy = Math.cos(p.ya), rm = donusHizi(d);
      if (p.ev === 'hazir') { const l = K(B.y0 + p.alt - d.pos.y, -2, 3); R.vx = -sy * 7; R.vz = -cy * 7; R.vy = l; R.ax = R.ay = R.az = R.dz = 0; R.yon = p.ya; R.egim = 35; sur(d, B.env, R, out); } else if (p.ev === 'yat') { out.pitch = out.yaw = 0; out.roll = 1; out.thr = gazCubugu(d, 0.5); } else if (p.ev === 'cek') { out.roll = out.yaw = 0; out.pitch = -Math.min(1, (230 * DEG) / rm); out.thr = gazCubugu(d, 1.1); } else {
        R.vx = sy * 7; R.vz = cy * 7; R.vy = 0; R.ax = R.ay = R.az = R.dz = 0; R.yon = p.ya + Math.PI; R.egim = 40; sur(d, B.env, R, out);
      }
    },
    olc(p, B, h) {
      const d = B.d, u = upY(d), hizi = -d.vel.x * Math.sin(p.ya) - d.vel.z * Math.cos(p.ya);
      p.te += h; p.ic = true;
      if (p.ev === 'hazir') {
        p.yb = p.en = d.pos.y; p.ac = 0; p.bek = hizi > 5 && Math.abs(d.pos.y - B.y0 - p.alt) < 6 ? p.bek + h : 0;
        if ((p.bek > 0.7 && !bekler(B)) || (u < 0.3 && Math.abs(d.rates.z) > 2)) evre(p, 'yat');
      } else if (p.ev === 'yat') { if (u < -0.9 + Math.min(0.55, Math.abs(d.rates.z) * 0.06)) evre(p, 'cek'); else if (p.te > 3.5) { if (u > 0.9) evre(p, 'hazir', d); else p.hata = 'Sırtüstü dönemedin.'; } } else if (p.ev === 'cek') {
        p.ac = Math.max(0, p.ac + d.rates.x * h);
        if (p.ac > 2.2 && u > 0.55) evre(p, 'duzel', d); else if (p.te > 4) p.hata = 'Dönüş yarım kaldı.';
      } else if (u > 0.95 && Math.abs(d.vel.y) < 2 && p.te > 0.3) {
        const ters = Math.abs(U.wrapPi(d.yaw - p.ya)) / DEG;
        p.sap = Math.max(0, p.yb - p.en); p.sN = 1;
        if (ters < 140) p.hata = 'Burnun geri dönmedi.'; else if (p.sap > p.kayip) p.hata = Math.round(p.sap) + ' m düştün. Daha çabuk çek.'; else p.bitti = true;
      }
      p.en = Math.min(p.en, d.pos.y); taban(p, B);
      p.oran = p.ev === 'hazir' ? 0 : p.ev === 'yat' ? K((1 - u) / 4, 0, 0.5) : p.ev === 'cek' ? K(0.5 + p.ac / 6.3, 0.5, 1) : 1; p.deger = 'İrtifa ' + Math.round(d.pos.y - B.y0) + ' m';
    },
    ipucu(p) { return { hazir: null, yat: 'Sağ çubuk yana: sırtüstü dön', cek: '{P} çubuğu geri çek, tut', duzel: 'Düzelt ve gaz ver' }[p.ev]; },
  };
  // girdap: hazir → cok (dimdik hızlı alçal, titreme başlasın) → cik (ileri kay) → duzel
  TUR.girdap = {
    bas(p, B) { const d = B.d; evre(p, 'hazir', d); p.ya = d.yaw; p.hx = d.pos.x; p.hz = d.pos.z; p.yer.set(p.hx, B.y0 + p.alt, p.hz); p.pay = 18; p.birim = 'm'; p.sar = 0; p.bek = 0; p.gir = 0; },
    pilot(p, B, h, out) {
      const d = B.d, sy = Math.sin(p.ya), cy = Math.cos(p.ya);
      if (p.ev === 'hazir') hedefe(p, B, h, p.hx, B.y0 + p.alt, p.hz, p.ya, 5, out);
      else if (p.ev === 'cok') { R.vx = R.vz = R.ax = R.ay = R.az = R.dz = 0; R.vy = -7.5; R.yon = p.ya; sur(d, B.env, R, out); } else { const v = p.ev === 'cik' ? 11 : 5; R.vx = -sy * v; R.vz = -cy * v; R.vy = p.ev === 'cik' ? -3.5 : 0; R.ax = R.ay = R.az = R.dz = 0; R.yon = p.ya; R.egim = 32; sur(d, B.env, R, out); }
    },
    olc(p, B, h) {
      const d = B.d, g = d.fiz ? K(d.fiz.titre / 6, 0, 1) : 0;
      p.te += h; p.ic = true; p.gir += (g - p.gir) * U.damp(0.12, h);
      if (p.ev === 'hazir') { p.sar = 0; p.bek = duzMu(d) && d.pos.y - B.y0 > p.alt - 5 ? p.bek + h : 0; if ((p.bek > 0.6 && !bekler(B)) || p.gir > 0.4) evre(p, 'cok', d); } else if (p.ev === 'cok') { if (p.gir > 0.45) p.sar += h; if (p.sar > 1.1) { evre(p, 'cik', d); p.yb = d.pos.y; } } else if (p.ev === 'cik') { if (p.gir < 0.12 && p.te > 0.3) evre(p, 'duzel', d); } else if (duzMu(d) && Math.abs(d.vel.y) < 1.2) { p.sap = Math.max(0, p.yb - d.pos.y); p.sN = 1; p.bitti = true; }
      taban(p, B);
      p.oran = { hazir: 0, cok: K(p.sar / 2.2, 0, 0.5), cik: 0.5 + (1 - p.gir) * 0.4, duzel: 0.95 }[p.ev]; p.deger = p.gir > 0.3 ? 'Titriyor' : 'Sakin';
    },
    ipucu(p) { return { hazir: null, cok: '{G} çubuk sonuna kadar aşağı: dimdik alçal', cik: 'Titriyor! {P} çubuk ileri, yandan çık', duzel: 'Çıktın. {G} çubukla alçalmayı durdur' }[p.ev]; },
  };

  /* temiz: görüntü zayıfken yüksel ve eve doğru dön; sinyal toparlanınca biter (okul.js B.sinyal'i yazar) */
  TUR.temiz = {
    bas(p, B) { const e = B.g.home; p.yer.set(e.x, B.y0 + 20, e.z); p.t0 = 0.6; TUR.temiz.guc(B); },
    guc(B) { const d = B.d, e = B.g.home; B.sinyal = K((Math.hypot(d.pos.x - e.x, d.pos.z - e.z) - 35) / 110 + (18 - d.pos.y + B.y0) / 30, 0, 0.92); },
    pilot(p, B, h, out) {
      const d = B.d, e = B.g.home, r = Math.hypot(e.x - d.pos.x, e.z - d.pos.z), yk = B.y0 + (p.alt || 30), yon = kerteriz(d, e.x, e.z), hz = yk - d.pos.y > 8 || Math.abs(U.wrapPi(yon - d.yaw)) > 0.5 ? 0.6 : 9;
      hedefe(p, B, h, d.pos.x + ((e.x - d.pos.x) / (r || 1)) * 12, yk, d.pos.z + ((e.z - d.pos.z) / (r || 1)) * 12, yon, hz, out);
    },
    olc(p, B, h) { TUR.temiz.guc(B); icSay(p, B.sinyal < 0.12, h); p.t0 = Math.max(p.t0, B.sinyal); if (!p.bitti) p.oran = Math.min(0.97, p.ic ? 0.9 : K(1 - B.sinyal / (p.t0 || 1), 0, 0.9)); p.deger = '%' + Math.round((1 - B.sinyal) * 100); },
    ipucu(p, B) { return B.sinyal > 0.12 && B.d.pos.y - B.y0 < 16 ? 'Yüksel, engellerin üstüne çık' : null; },
  };

  /* ---------- keşif kamerası ---------- */
  const nisanAcisi = (d, g, x, y, z) => {                                                    // kamera ekseniyle hedef arasındaki açı (derece)
    const dx = x - d.pos.x, dy = y - d.pos.y, dz = z - d.pos.z, l = Math.hypot(dx, dy, dz) || 1, a = g.gimA * DEG, c = Math.cos(a);
    return Math.acos(K((-Math.sin(d.yaw) * c * dx + Math.sin(a) * dy - Math.cos(d.yaw) * c * dz) / l, -1, 1)) / DEG;
  };
  /* nisan: hedefi ekranın ortasında tut. x z yuk, tol derece, yak en az yakınlaştırma, termal: termal görüş açık olmalı, bul: yerini söyleme */
  TUR.nisan = {
    bas(p, B) { const d = B.d; p.hy = B.y0 + (p.yuk == null ? 1.2 : p.yuk); p.yer.set(p.x, p.hy, p.z); p.kx = p.dx != null ? p.dx : d.pos.x; p.kz = p.dz != null ? p.dz : d.pos.z; p.ky = d.pos.y; p.pay = p.tol = p.tol || 6; p.birim = '°'; p.gt = 0; },
    pilot(p, B, h, out) {
      const d = B.d, g = B.g, ya = kerteriz(d, p.x, p.z), aci = Math.atan2(p.hy - d.pos.y, Math.hypot(p.x - d.pos.x, p.z - d.pos.z)) / DEG;
      hedefe(p, B, h, p.kx, p.ky, p.kz, ya, 6, out);
      if (B.ogretmen) {                                                                     // kamera tekerleri öğretmenin elinde
        if (p.termal && !g.thermal && g.setThermal) g.setThermal(true);
        g.gimT += K(K(aci, -90, 20) - g.gimT, -42 * h, 42 * h);
        if (p.yak && Math.abs(U.wrapPi(ya - d.yaw)) < 0.12) g.zoomT += K(p.yak * 1.15 - g.zoomT, -1.6 * h, 1.6 * h);
      }
    },
    olc(p, B, h) {
      const g = B.g, e = nisanAcisi(B.d, g, p.x, p.hy, p.z), tol = p.tol / (0.5 + 0.5 * g.zoom);
      p.uz = e;
      const ic = e <= tol && (!p.yak || g.zoom >= p.yak) && (!p.termal || g.thermal) && g.view === 'fpv';
      if (ic) sapEkle(p, e * (0.5 + 0.5 * g.zoom), h);
      icSay(p, ic, h);
    },
    ipucu(p, B) {
      const d = B.d, g = B.g, aci = Math.atan2(p.hy - d.pos.y, Math.hypot(p.x - d.pos.x, p.z - d.pos.z)) / DEG, ye = U.wrapPi(kerteriz(d, p.x, p.z) - d.yaw) / DEG;
      if (g.view !== 'fpv') return 'Drone kamerasına geç: göz düğmesi';
      if (p.termal && !g.thermal) return 'Alev düğmesine bas: termal görüş';
      if (p.bul && Math.abs(ye) > 20) return 'Yavaşça çevrene bak, parlayanı ara';
      if (Math.abs(ye) > 7) return ye > 0 ? 'Burnunu sola çevir' : 'Burnunu sağa çevir';
      if (Math.abs(aci - g.gimT) > p.tol * 0.7) return aci < g.gimT ? 'Kamerayı aşağı çevir' : 'Kamerayı yukarı çevir';
      return p.yak && g.zoom < p.yak ? 'Yakınlaştır' : null;
    },
  };
  /* tara: alanı kamerayla süpür. x0 x1 z0 z1, alt; pay: görülmesi gereken oran. Kamera aşağı bakınca altındaki daire görülmüş sayılır */
  TUR.tara = {
    bas(p, B) {
      const a = p.aralik || 11, L = [];
      p.nx = Math.round((p.x1 - p.x0) / 4); p.nz = Math.round((p.z1 - p.z0) / 4); p.goz = new Uint8Array(p.nx * p.nz); p.say = 0; p.yeni = true; p.nt = p.hz = p.nb = 0;
      for (let x = p.x0 + a / 2, i = 0; x < p.x1; x += a, i++) { const u = [x, p.z1 - 3], k = [x, p.z0 + 3]; L.push(i % 2 ? k : u, i % 2 ? u : k); }
      p.n = L; p.sekil = 'cizgi'; p.Y = null; p.tol = 5; p.bak = 0; p.hiz = p.hiz || 7; TUR.yol.bas(p, B); p.gerek = p.gerek || 0.9; p.pay = 5;
    },
    pilot(p, B, h, out) { TUR.yol.pilot(p, B, h, out); if (B.ogretmen) B.g.gimT += K(-90 - B.g.gimT, -70 * h, 70 * h); },
    olc(p, B, h) {
      const d = B.d, g = B.g;
      TUR.yol.olc(p, B, h); p.bitti = false;
      if (--p.hz <= 0) {
        p.hz = 12;
        const a = g.gimA * DEG, yk = d.pos.y - B.y0;
        if (a < -0.6) {                                                                     // en az 35° aşağı bakmalı
          const ot = yk / Math.tan(-a), cx = d.pos.x - Math.sin(d.yaw) * ot, cz = d.pos.z - Math.cos(d.yaw) * ot, r = K(yk * 0.42, 3, 9);
          for (let i = 0; i < p.nx; i++) for (let j = 0; j < p.nz; j++) { const q = j * p.nx + i; if (!p.goz[q] && Math.hypot(p.x0 + i * 4 + 2 - cx, p.z0 + j * 4 + 2 - cz) < r) { p.goz[q] = 1; p.say++; p.yeni = true; } }
        }
      }
      p.oran = K(p.say / (p.nx * p.nz) / p.gerek, 0, 1); p.deger = '%' + Math.round((p.say / (p.nx * p.nz)) * 100);
      if (p.oran >= 1) p.bitti = true; else if (p.sP >= p.Y.L - 2 && --p.nb <= 0) {           // çizgi bitti ama boşluk kaldı: en yakın boşluğa yeni çizgi
        let e = 1e9, bx = 0, bz = 0;
        for (let i = 0; i < p.nx; i++) for (let j = 0; j < p.nz; j++) if (!p.goz[j * p.nx + i]) { const x = p.x0 + i * 4 + 2, z = p.z0 + j * 4 + 2, r = Math.hypot(x - d.pos.x, z - d.pos.z); if (r < e) { e = r; bx = x; bz = z; } }
        const l = Math.max(e, 0.1), u = 3 / l;
        p.n = [[d.pos.x, d.pos.z], [bx + (bx - d.pos.x) * u, bz + (bz - d.pos.z) * u]]; p.Y = null; TUR.yol.bas(p, B); p.pay = 5; p.nb = 60; p.serit = true;
      }
    },
    ipucu(p, B) { return B.g.gimT > -75 ? 'Kamerayı dimdik aşağı çevir' : TUR.yol.ipucu(p, B); },
  };
  /* eve: ev düğmesiyle (dugme) ya da elle eve dön ve in */
  TUR.eve = {
    bas(p, B) { const e = B.g.home; TUR.in.bas(Object.assign(p, { x: e.x, z: e.z, r: p.r || 5 }), B); p.hy = B.y0; p.bast = false; p.uz0 = Math.max(10, Math.hypot(e.x - B.d.pos.x, e.z - B.d.pos.z)); },
    pilot(p, B, h, out) {
      if (!p.dugme) { TUR.in.pilot(p, B, h, out); return; }
      if (B.ogretmen && !B.d.landed && B.g.toggleHome && !B.g.rth && (p.basT = (p.basT || 0) - h) <= 0) { p.basT = 1; B.g.toggleHome(); }
      out.thr = out.yaw = out.pitch = out.roll = 0;
    },
    olc(p, B, h) {
      const g = B.g, d = B.d;
      if (g.rth) p.bast = true;
      TUR.in.olc(p, B, h);
      p.oran = d.landed ? p.oran : K(1 - (Math.hypot(p.hx - d.pos.x, p.hz - d.pos.z) + (d.pos.y - B.y0) * 0.5) / (p.uz0 + 14), 0, 0.98); p.deger = Math.round(Math.hypot(p.hx - d.pos.x, p.hz - d.pos.z)) + ' m';
      if (p.dugme && p.bitti && !p.bast) { p.bitti = false; p.hata = 'Bu kez ev düğmesini dene.'; }
    },
    ipucu(p, B) { return p.dugme ? (B.g.rth ? 'Çubuklara dokunma, drone kendi dönüyor' : p.bast ? 'Ev düğmesine yeniden bas' : 'Ev düğmesine bas') : null; },
  };

  /* bekle: öğretmen olduğu yerde kalır (yerdeyse yerde); anlatım sürerken kullanılır */
  TUR.bekle = {
    bas(p, B) { const d = B.d; p.hx = d.pos.x + d.vel.x * 0.4; p.hy = d.pos.y; p.hz = d.pos.z + d.vel.z * 0.4; p.ya = d.yaw; },
    pilot(p, B, h, out) { if (B.d.landed) out.thr = out.yaw = out.pitch = out.roll = 0; else hedefe(p, B, h, p.hx, p.hy, p.hz, p.ya, 5, out); },
    olc(p) { p.ic = true; if (p.gt > (p.sure || 0)) p.bitti = true; },
  };

  // veriden çalışan parça: türün işlevleri ve ölçüm alanlarıyla
  const parca = (v, B) => {
    const p = Object.assign({ yer: new THREE.Vector3(), hata: '', geri: '', deger: '', gt: 0 }, v);
    p.tur = TUR[v.t];
    p.acc = p.oran = p.sT = p.sN = p.sap = p.te = 0; p.bitti = p.ic = false; p.pay = 1; p.birim = '';
    komut(p, B.d); p.tur.bas(p, B);
    return p;
  };

  const arizala = (d, i, v) => { if (d.hasarDurum[i] !== v) { if (UG.hasar && UG.hasar.ariza) UG.hasar.ariza(i, v); else d.hasarDurum[i] = v; } };
  /* yürütücü: parçaları sırayla işletir ve ölçer. olc(h, inp) → '' | 'gecti' | 'hata' | 'uyari' */
  const EKSEN = ['thr', 'yaw', 'pitch', 'roll'];
  class Kosu {
    constructor(L, B) { this.L = L; this.B = B; this.no = 0; this.gecen = []; this.ani = this.hata = this.sogu = 0; this.yav = { thr: 0, yaw: 0, pitch: 0, roll: 0 }; this.ara = this.dur = null; this._bas(); }
    _bas() { const v = this.L[this.no], B = this.B; if (v && v.yeri && B.yerles) B.yerles(v.yeri); this.p = v ? parca(v, B) : null; }
    get bitti() { return !this.p; }
    pilot(h, out) { const p = this.ara || this.p; R.k = 1; if (p) p.tur.pilot(p, this.B, h, out); else out.thr = out.yaw = out.pitch = out.roll = 0; }
    oner(B, h, out) { R.k = 0.5; this.p.tur.pilot(this.p, B, h, out); }                      // öğrenciye öneri; B.d biraz ilerideki drone olabilir
    bekle() { this.ara = parca({ t: 'bekle' }, this.B); }
    olc(h, inp) {
      const p = this.p, B = this.B;
      if (!p) return '';
      p.gt += h; this.sogu -= h;
      for (const k of EKSEN) {                                                              // ani çubuk hareketleri (akro dönüşlerinde sayılmaz)
        const f = inp[k] - this.yav[k];
        this.yav[k] += f * U.damp(0.12, h);
        if (Math.abs(f) > 0.6 && this.sogu <= 0 && !SERT[p.ev]) { this.ani++; this.sogu = 0.5; }
      }
      if (p.ariza && p.gt > p.ariza[2]) arizala(B.d, p.ariza[0], p.ariza[1]);
      if (!p.bitti) p.tur.olc(p, B, h);
      if (p.hata) { this.hata++; return 'hata'; }
      if (p.bitti) {
        if (this.dur && this.dur()) { if (!this.ara) this.bekle(); return ''; }              // dur(): anlatım bitmeden sonraki parçaya geçilmez
        this.gecen.push(p); this.no++; this.ara = null; this._bas(); return 'gecti';
      }
      return p.geri ? 'uyari' : '';
    }
    // hatadan sonra: aynı parça baştan, ama alınan yol korunur
    yeniden() { const p = this.p; if (!p) return; p.hata = ''; p.bitti = false; p.acc = 0; const s = p.sP; komut(p, this.B.d); p.tur.bas(p, this.B); if (s) { p.sP = Math.max(0, s - 6); p.sR = p.sP; } }
  }
  const SERT = { tirman: 1, don: 1, yat: 1, cek: 1, dal: 1, topla: 1, duzel: 1 };
  // ölçülü uçuşun sonucu: isabet (0 kusursuz, 1 payın sınırı), ani hareket, süre → yıldızlar
  function puan(k, D, t) {
    let s = 0, n = 0, m = 0, b = '', top = 0;
    for (const p of k.gecen.concat(k.p ? [k.p] : [])) { if (p.ev === 'duzel' || p.ev === 'topla') top = Math.max(top, p.te); if (p.sN) { s += p.sap / p.pay; m += p.sap; n++; b = b && b !== p.birim ? '-' : p.birim; } }
    const isabet = n ? s / n : 0, izin = Math.round(1 + t / 9);
    const y = [k.hata === 0 && isabet <= (D.isabet || 0.5), k.ani <= izin && top <= 2.2, t <= D.sure];
    return { isabet, sapma: n ? m / n : 0, birim: b === '-' ? '' : b, ani: k.ani, izin, top, hata: k.hata, t, hedef: D.sure, y, yildiz: Math.max(1, y[0] + y[1] + y[2]) };
  }
  UG.okulOgretmen = { sur, hedefe, esik, irtifaTut, yolKur, ornek, SEKIL, TUR, parca, puan, Kosu };

  /* ================= dersler =================
     id, b (bölüm), ad, kisa (listede), acik (kartta), yer (başlangıç: {pad, hdg} ya da {x, z, alt, hdg}), arac, mod, atmo (yazılmazsa bölümünki),
     ruzgar [hız m/sn, yön °, hamle], ev (eve dönüşün gideceği pist), esya [[araç, x, z, yön] …], pil (başlangıçtaki yüzde)
     izle, dene, uygula: parça listeleri. gorev: Uygula, oyunun kendi görevidir (süresi eskisi gibi saklanır). kapi: {izle, dene} oyun kapıları [x, z, irtifa]
     sure: süre yıldızı (sn), isabet: isabet yıldızının sınırı (payın kaçta kaçı)
     İzle parçalarında: ara [[oran, söz] …] yol üstünde söylenir; evre {ad: [söz, hız, dondur]} hareketin o evresinde ağır çekim; kam {r, yan, el} kamera
     gaz: 1 (Dene parçası): gazı okul tutar, öğrenci öteki çubukla uğraşır
     Yazılarda {G} {g}: gaz çubuğunun tarafı, {P} {p}: ileri çubuğunun tarafı (kumanda düzenine göre sol ya da sağ) */
  UG.OKUL_BOLUM = [
    { id: 'temel', ad: 'Temel uçuş' }, { id: 'yumusak', ad: 'Yumuşak uçuş' }, { id: 'kamera', ad: 'Keşif kamerası' },
    { id: 'denge', ad: 'Denge', arac: 'cember', mod: 'denge' }, { id: 'akro', ad: 'Akro', arac: 'akro', mod: 'akro' }, { id: 'acil', ad: 'Acil durum' },
  ];
  const cizgi = (n, o) => Object.assign({ t: 'yol', sekil: 'cizgi', n }, o);
  const kivrim = (n, o) => Object.assign({ t: 'yol', sekil: 'egri', n }, o);
  const cember = (x, z, r, a0, kac, alt, o) => Object.assign({ t: 'yol', sekil: 'cember', x, z, r, a0, kac, alt }, o);
  const sekiz = (r, alt, o) => Object.assign({ t: 'yol', sekil: 'sekiz', x: 0, z: 0, r, alt }, o);
  const dur = (alt, sure, o) => Object.assign({ t: 'tut', alt, sure }, o);
  const in_ = (x, z, r, o) => Object.assign({ t: 'in', x, z, r }, o);
  const bak = (x, z, sure, o) => Object.assign({ t: 'nisan', x, z, sure }, o);
  const yat = (eks, aci, o) => Object.assign({ t: 'egim', eks, aci, sure: 1.2 }, o);
  const soz = (s) => ({ t: 'bekle', s });
  const IRT = [[0, 24, 5], [0, 8, 9], [0, -8, 13], [0, -26, 7]], SLALOM = [[0, 0], [-14, -9], [-28, 7], [-42, -8], [-55, -2]];
  const KARE = [[-12, 14], [-12, -12], [14, -12], [14, 14], [-12, 14]], KUTU = [[-16, 4], [16, 4], [16, -16], [-16, -16], [-16, 4]];

  UG.DERSLER = [
    /* ---------- temel uçuş ---------- */
    {
      id: 'e1', b: 'temel', ad: 'Kalkış ve iniş', kisa: 'Havalan, dur, ileri git, in', acik: 'İlk uçuşun. Havalanmayı, havada durmayı ve yumuşakça inmeyi öğren.',
      yer: { pad: 'us', hdg: 0 }, gorev: 'e1', sure: 50,
      izle: [
        soz('Önce ben uçacağım. Sen çubuklara bak.'),
        dur(10, 0.5, { tol: 1, cik: 2.4, s: '{G} çubuğu yukarı itiyorum: drone yükseliyor.' }),
        dur(10, 1, { tol: 1, s: 'Bıraktım. Düşmedi, olduğu yerde durdu.' }),
        dur(10, 0.5, { x: 0, z: -20, r: 1.5, hiz: 5, s: '{P} çubuğu ileri itince öne gider, bırakınca yine durur.' }),
        in_(0, -20, 3, { s: 'İnmek için {g} çubuğu azıcık aşağı çekiyorum.' }),
        soz('Yumuşak bir iniş. Şimdi sıra sende!'),
      ],
      dene: [
        dur(10, 5, { tol: 1, s: '{G} çubuğu yukarı it, 10 metreye çık ve bekle' }),
        dur(10, 2, { x: 0, z: -26, r: 3, s: '{P} çubuğu ileri it, ışıklı küreye gir ve dur' }),
        in_(0, -26, 4, { s: '{G} çubuğu yavaşça aşağı çek, dairenin içine in' }),
      ],
    },
    {
      id: 'e2', b: 'temel', ad: 'İrtifa kontrolü', kisa: 'Yüksel, alçal, irtifayı koru', acik: 'İrtifa, yerden yüksekliğindir. İstediğin yüksekliğe çıkmayı ve orada kalmayı öğren.',
      yer: { x: 0, z: 24, alt: 6, hdg: 0 }, gorev: 'e2', sure: 36,
      izle: [
        dur(14, 0.5, { tol: 1, cik: 3, s: '{G} çubuk asansör gibidir: az itersen yavaş, çok itersen hızlı çıkar.' }),
        dur(5, 0.5, { tol: 1, s: 'Aşağı çekersen alçalır. Bırakınca o irtifada kalır.' }),
        kivrim(IRT, { hiz: 4.5, s: 'Sağdaki cetvel irtifanı, üçgen işaret gideceğin irtifayı gösterir.' }),
      ],
      dene: [
        dur(14, 4, { tol: 1, s: '14 metreye yüksel ve bekle' }), dur(5, 4, { tol: 1, s: '5 metreye alçal ve bekle' }),
        kivrim(IRT, { tol: 2.5, hiz: 4.5, s: 'İleri giderken {g} çubukla çizginin yüksekliğini izle' }),
      ],
    },
    {
      id: 'duz', b: 'temel', ad: 'Düz git ve dur', kisa: 'Çizgide ilerle, tam yerinde dur', acik: 'İleri git, nerede duracağını önceden gör, sonra geri geri dön.',
      yer: { x: 0, z: 34, alt: 6, hdg: 0 }, sure: 40,
      izle: [
        cizgi([[0, 34], [0, -22]], { alt: 6, ara: [[0.55, 'Hedefe varmadan bırakıyorum, çünkü drone hemen duramaz.']], s: '{P} çubuk ileri: drone öne eğilir ve hızlanır.' }),
        dur(6, 1, { x: 0, z: -24, r: 1.2, s: 'Kendisi yavaşladı ve durdu.' }),
        cizgi([[0, -24], [0, 2]], { alt: 6, bak: 0, hiz: 3.5, s: 'Geri çekince geri gelir. Arkanı göremezsin, o yüzden yavaş ol.' }),
      ],
      dene: [
        cizgi([[0, 34], [0, -22]], { alt: 6, tol: 3, s: '{P} çubuğu ileri it, çizgi boyunca git' }),
        dur(6, 3, { x: 0, z: -24, r: 2.5, s: 'Kürenin içinde dur' }),
        cizgi([[0, -24], [0, 4]], { alt: 6, bak: 0, ty: 35, hiz: 3.5, tol: 3, s: '{P} çubuğu geri çek, burnunu çevirmeden geri gel' }),
      ],
      uygula: [
        cizgi([[0, 34], [0, -22]], { alt: 6, tol: 2, s: 'Çizgi boyunca git' }), dur(6, 2, { x: 0, z: -24, r: 2, s: 'Kürenin içinde dur' }),
        cizgi([[0, -24], [0, 6]], { alt: 6, bak: 0, ty: 30, hiz: 4.5, tol: 2, s: 'Geri geri gel' }), dur(6, 2, { x: 0, z: 8, r: 2, s: 'Yine tam yerinde dur' }),
      ],
    },
    {
      id: 'e3', b: 'temel', ad: 'Dönüş ve slalom', kisa: 'Burnunu çevir, kavis çiz', acik: 'Önce olduğun yerde dönmeyi, sonra ilerlerken kıvrılmayı öğren.',
      yer: { x: 0, z: 0, alt: 6, hdg: 0 }, gorev: 'e3', sure: 80,
      izle: [
        dur(6, 0.5, { x: 0, z: 0, yon: 90, ty: 8, s: 'Sol çubuğu sağa itiyorum: drone olduğu yerde sağa dönüyor.' }),
        dur(6, 0.5, { x: 0, z: 0, yon: 270, ty: 8, s: 'İleri, her zaman burnunun baktığı yöndür.' }),
        kivrim(SLALOM, { alt: 6, hiz: 5, s: 'İlerlerken çevirirsen kavis çizersin. İki çubuk birlikte çalışır.' }),
      ],
      dene: [
        dur(6, 2, { yon: 90, ty: 12, s: 'Sol çubuğu sağa it, burnunu sağa çevir' }), dur(6, 2, { yon: 270, ty: 12, s: 'Yarım tur dön, ters yöne bak' }),
        kivrim(SLALOM, { alt: 6, hiz: 5, tol: 3.5, s: 'Çizgiyi izle: ilerlerken burnunu da çevir' }),
      ],
    },
    {
      id: 'kare', b: 'temel', ad: 'Kare çizme', kisa: 'Dört düz kenar, dört dönüş', acik: 'Düz git, dur, dön. Dört kez yapınca havada bir kare çizmiş olursun.',
      yer: { x: -12, z: 14, alt: 7, hdg: 0 }, sure: 42,
      izle: [cizgi(KARE, { alt: 7, ara: [[0.2, 'Köşede dur, burnunu çevir, sonra yeniden ilerle.'], [0.5, 'Acele yok. Her köşede aynısını yap.']], s: 'Kare çizmek dört küçük iştir: düz git, dur, dön.', kam: { r: 13, el: 34 } })],
      dene: [cizgi(KARE, { alt: 7, tol: 3, s: 'Çizgiyi izle; her köşede dur ve sağa dön' })],
      uygula: [cizgi(KARE, { alt: 7, tol: 2, s: 'Kareyi çiz' }), dur(7, 2, { x: -12, z: 14, r: 2, s: 'Başladığın yerde dur' })],
    },
    {
      id: 'e4', b: 'temel', ad: 'İlk parkur', kisa: 'Kapılardan geç, piste in', acik: 'Öğrendiklerini birleştir: kalk, kapılardan sırayla geç, piste in.',
      yer: { pad: 'us', hdg: 90 }, gorev: 'e4', sure: 115, kapi: { izle: [[30, 0, 6], [40, 24, 7], [6, 38, 7]], dene: [[30, 0, 6], [40, 24, 7], [6, 38, 7]] },
      izle: [
        dur(6, 0.3, { tol: 1, s: 'Parkurda kapılar sırayla yanar. Parlak olan sıradakidir.' }),
        { t: 'kapilar', hiz: 5, ara: [[0.3, 'Bir kapıdan geçerken gözüm sonrakinde.'], [0.62, 'Dönüşe, kapıyı geçtikten sonra başlıyorum.']], s: 'Kapıya karşıdan, tam ortasından giriyorum.' },
        { t: 'in', pad: 'us', s: 'Son iş: piste sakince inmek.' },
      ],
      dene: [{ t: 'kapilar', hiz: 5, s: 'Kalk ve parlayan kapılardan sırayla geç' }, { t: 'in', pad: 'us', s: 'Işıklı piste in' }],
    },

    /* ---------- yumuşak uçuş ---------- */
    {
      id: 'yan', b: 'yumusak', ad: 'Yan kayma', kisa: 'Burnunu çevirmeden yana git', acik: 'Burnun hep aynı yere bakarken sağa sola kay. İnce ayarın temelidir.',
      yer: { x: -16, z: 4, alt: 6, hdg: 0 }, sure: 40, gor: 'takip',
      izle: [
        cizgi(KUTU.slice(0, 2), { alt: 6, bak: 0, hiz: 4.5, s: 'Sağ çubuk yana: drone burnunu çevirmeden kayar.' }),
        cizgi(KUTU.slice(1), { alt: 6, bak: 0, hiz: 5, ara: [[0.45, 'Kapı ortalarken ve inerken hep böyle ince ayar yapılır.']], s: 'Burnum hep ileri bakıyor, ben kutu çiziyorum.', kam: { r: 11, el: 30 } }),
      ],
      dene: [
        cizgi(KUTU.slice(0, 2), { alt: 6, bak: 0, ty: 25, hiz: 4.5, tol: 2.5, s: 'Sağ çubuğu sağa it, burnunu çevirmeden kay' }),
        cizgi(KUTU.slice(1, 4), { alt: 6, bak: 0, ty: 25, hiz: 4.5, tol: 3, s: 'Önce ileri, sonra sola. Burnun hep ileri baksın' }),
      ],
      uygula: [cizgi(KUTU, { alt: 6, bak: 0, ty: 20, hiz: 5.5, tol: 2, s: 'Burnunu çevirmeden kutuyu çiz' })],
    },
    {
      id: 'sekiz', b: 'yumusak', ad: 'Sekiz çizme', kisa: 'Bir sola, bir sağa dönüş', acik: 'Hızını hiç bozmadan yan yatmış bir sekiz çiz. Akıcı uçuşun sınavıdır.',
      yer: { x: 0, z: 0, alt: 8, hdg: 315 }, sure: 38,
      izle: [sekiz(24, 8, { hiz: 5.5, ara: [[0.2, 'Burnumu çizginin gittiği yere çeviriyorum, ileri itmeyi bırakmıyorum.'], [0.55, 'Ortadan geçtim, şimdi öteki yöne.']], s: 'Sekiz, bir sola bir sağa dönüştür. Hızım hep aynı.', kam: { r: 13, el: 32 } })],
      dene: [sekiz(24, 8, { hiz: 5, tol: 4, s: 'Çizgiyi izle: hızını koru, burnunla yönlendir' })],
      uygula: [sekiz(21, 8, { hiz: 5.5, tol: 2.5, s: 'Durmadan bir sekiz çiz' })],
    },
    {
      id: 'cevre', b: 'yumusak', ad: 'Nokta çevresinde dönme', kisa: 'Gözün hep ortadaki araçta', acik: 'Bir şeyin çevresinde dönerken onu hep görüntünün ortasında tut.',
      yer: { x: 0, z: 5, alt: 7, hdg: 0 }, sure: 32, gim: -26, esya: [['pikap', 0, -8, 60]],
      izle: [cember(0, -8, 13, 180, 1, 7, { bak: 'merkez', hiz: 4.5, ara: [[0.25, 'Sağ çubukla yana kayıyorum.'], [0.5, 'Sol çubukla burnumu hep araca çeviriyorum.']], s: 'Araca bakarak çevresinde dönüyorum.', kam: { r: 11, el: 38 } })],
      dene: [
        cember(0, -8, 13, 180, 0.5, 7, { bak: 'merkez', ty: 35, hiz: 4, tol: 3.5, s: 'Sağ çubuğu sola it, sol çubukla aracı ortada tut' }),
        cember(0, -8, 13, 0, -1, 7, { bak: 'merkez', ty: 35, hiz: 4, tol: 3.5, s: 'Şimdi ters yöne tam bir tur at' }),
      ],
      uygula: [cember(0, -8, 13, 180, 1, 7, { bak: 'merkez', ty: 28, hiz: 5, tol: 2.5, s: 'Çemberden çıkmadan tam bir tur at' })],
    },
    {
      id: 'hassas', b: 'yumusak', ad: 'Hassas iniş', kisa: 'Küçük dairenin ortasına in', acik: 'Önce tam üstüne gel, sonra yavaşça in. Kamera aşağı bakar, altını görürsün.',
      yer: { x: 0, z: 12, alt: 8, hdg: 0 }, sure: 40, isabet: 0.6, gim: -75,
      izle: [
        dur(4, 1, { x: 0, z: -6, r: 0.7, s: 'Önce dairenin tam üstüne gelip duruyorum.', kam: { r: 6, el: 40 } }),
        in_(0, -6, 1.5, { s: 'Azıcık alçalıyorum. Kayarsam önce düzeltir, sonra inerim.', kam: { r: 4, el: 34 } }),
        soz('Tam ortası. Acele etmeyen iyi iner.'),
      ],
      dene: [
        dur(4, 2, { x: 0, z: -6, r: 1.6, s: 'Dairenin üstüne gel ve dur' }), in_(0, -6, 2, { s: 'Yavaşça dairenin içine in' }),
        in_(-14, -6, 1.5, { s: 'Yeniden kalk, soldaki küçük daireye in' }),
      ],
      uygula: [in_(0, -6, 1.3, { s: 'Küçük dairenin ortasına in' }), in_(-14, -14, 1.3, { s: 'Kalk, ikinci daireye in' })],
    },

    /* ---------- keşif kamerası ---------- */
    {
      id: 'aci', b: 'kamera', ad: 'Açı ve yakınlaştırma', kisa: 'Kamerayı çevir, aracı ortala', acik: 'Kameran gövdeden ayrı döner ve altı kat yakınlaştırır. İkisini de kullan.',
      yer: { x: 0, z: 26, alt: 12, hdg: 0 }, sure: 24, esya: [['pikap', 0, -2, 30], ['cip', -22, -14, 80], ['kamyon', 24, -34, 200]],
      izle: [
        bak(0, -2, 1.5, { s: 'KAMERA tekeriyle aşağı bakıyorum, araç ortada.' }),
        bak(-22, -14, 1.5, { s: 'Sağa sola burnumla, aşağı yukarı tekerle nişan alıyorum.' }),
        bak(24, -34, 1.5, { yuk: 1.8, yak: 3, s: 'YAKIN tekeri görüntüyü büyütür. Yakınken dönüşler de incelir.' }),
      ],
      dene: [
        bak(0, -2, 2, { tol: 8, s: 'Kamerayı aşağı çevir, aracı ortala' }), bak(-22, -14, 2, { tol: 8, s: 'Burnunu sola çevir, ikinci aracı ortala' }),
        bak(24, -34, 2, { yuk: 1.8, yak: 2.5, tol: 8, s: 'Uzaktaki kamyonu yakınlaştır ve ortala' }),
      ],
      uygula: [bak(24, -34, 2, { yuk: 1.8, yak: 2.5, s: 'Kamyonu yakınlaştır, ortada tut' }), bak(0, -2, 2, { s: 'Yakındaki aracı ortala' }), bak(-22, -14, 2, { yak: 2, s: 'Soldaki aracı yakınlaştır, ortala' })],
    },
    {
      id: 'tara', b: 'kamera', ad: 'Alan tarama', kisa: 'Şerit şerit, boşluk bırakmadan', acik: 'Kamera dimdik aşağıdayken alanı şeritler hâlinde uç, hiçbir yeri atlama.',
      yer: { x: -16, z: 24, alt: 16, hdg: 0 }, sure: 58, isabet: 0.35,
      izle: [{ t: 'tara', x0: -22, x1: 22, z0: -24, z1: 16, alt: 16, hiz: 8, ara: [[0.3, 'Şeritleri yan yana diziyorum, kenarları azıcık üst üste.'], [0.65, 'Hızım ve irtifam aynı kalınca boşluk olmuyor.']], s: 'Kamera dimdik aşağı bakıyor. Gördüğüm yer boyanıyor.', kam: { r: 34, el: 48 } }],
      dene: [{ t: 'tara', x0: -16, x1: 16, z0: -14, z1: 14, alt: 16, gerek: 0.85, s: 'Kamerayı dimdik aşağı çevir, alanı şerit şerit boya' }],
      uygula: [{ t: 'tara', x0: -22, x1: 22, z0: -24, z1: 16, alt: 16, gerek: 0.92, s: 'Bütün alanı boya, irtifanı koru' }],
    },
    {
      id: 'termal', b: 'kamera', ad: 'Termal görüş', kisa: 'Karanlıkta sıcak olanı bul', acik: 'Termal kamera ışığı değil ısıyı görür. Gece, sıcak bir motor uzaktan parlar.',
      yer: { x: 0, z: 22, alt: 16, hdg: 0 }, atmo: 'gece', sure: 24, esya: [['cip', -30, -22, 40], ['pikap', 14, -26, 300], ['kamyon', -34, 16, 100]],
      izle: [
        { t: 'bekle', sure: 1, s: 'Gece, normal kamera pek bir şey göstermez.' },
        bak(-30, -22, 1.5, { termal: 1, s: 'Alev düğmesi termal görüşü açar: sıcak olan parlar.' }),
        bak(14, -26, 1.5, { termal: 1, s: 'Yavaşça çevreme bakıp parlayanları ortalıyorum.' }),
      ],
      dene: [bak(-30, -22, 2, { termal: 1, tol: 8, s: 'Alev düğmesine bas, soldaki sıcak aracı ortala' }), bak(-34, 16, 2, { termal: 1, bul: 1, tol: 8, s: 'Yavaşça çevrene bak, öteki aracı bul' })],
      uygula: [bak(14, -26, 1.5, { termal: 1, bul: 1, tol: 7, s: 'Sağ öndeki aracı bul' }), bak(-30, -22, 1.5, { termal: 1, bul: 1, tol: 7, s: 'Sol öndeki aracı bul' }), bak(-34, 16, 1.5, { termal: 1, bul: 1, tol: 7, s: 'Solundaki aracı bul' })],
    },
    {
      id: 'eve', b: 'kamera', ad: 'Eve dönüş', kisa: 'Ev düğmesi ve elle dönüş', acik: 'Yolunu şaşırırsan ev düğmesi seni geri getirir. Elle dönmeyi de bil.',
      yer: { x: 22, z: 88, alt: 14, hdg: 140 }, ev: 'us', sure: 42, isabet: 0.6,
      izle: [
        soz('Haritadaki E harfi evin, yani kalktığın yer.'),
        { t: 'eve', dugme: 1, s: 'Ev düğmesine basıyorum. Drone yükselip eve uçacak, kendi inecek.' },
        soz('Durdurmak istersen çubuğa dokunman yeter.'),
      ],
      dene: [
        { t: 'eve', dugme: 1, s: 'Ev düğmesine bas ve izle' },
        { t: 'eve', r: 6, yeri: { x: -30, z: 80, alt: 14, hdg: 250 }, s: 'Şimdi elle: burnunu haritadaki E yönüne çevir, eve git ve in' },
      ],
      uygula: [{ t: 'eve', r: 5, s: 'Eve elle dön ve in' }],
    },

    /* ---------- denge ---------- */
    {
      id: 'gaz', b: 'denge', ad: 'Gaz yönetimi', kisa: 'İrtifayı kendi elinle tut', acik: 'Küçük çemberli araca geçiyorsun. Denge yardımında gaz tamamen sende.',
      yer: { x: 0, z: 10, alt: 8, hdg: 0 }, sure: 25,
      izle: [
        dur(8, 1, { x: 0, z: 10, tol: 1, s: 'Burada irtifayı kimse tutmaz. Çubuk ortadayken araç havada kalır.' }),
        dur(14, 0.8, { x: 0, z: 10, tol: 1, cik: 2.5, s: 'Azıcık gaz: çıkıyor. Varmadan ortaya dönüyorum.' }),
        dur(6, 0.8, { x: 0, z: 10, tol: 1, in: 2.5, s: 'Azıcık kısıyorum: iniyor. Durdurmak için kısa bir gaz veriyorum.' }),
      ],
      dene: [
        dur(8, 4, { tol: 2, s: '{G} çubuğu ortada tut, 8 metrede kal' }), dur(14, 3, { tol: 1.5, s: 'Azıcık gaz ver, 14 metreye çık ve kal' }),
        dur(6, 3, { tol: 1.5, s: 'Azıcık kıs, 6 metreye in ve kal' }),
      ],
      uygula: [dur(12, 4, { tol: 1.2, s: '12 metreye çık ve kal' }), dur(6, 4, { tol: 1.2, s: '6 metreye in ve kal' })],
    },
    {
      id: 'asili', b: 'denge', ad: 'Asılı kalma', kisa: 'Kürenin içinde kıpırdamadan dur', acik: 'Çubuğu bırakınca araç düzelir ama durmaz. Durdurmak senin işin.',
      yer: { x: 0, z: 8, alt: 8, hdg: 0 }, sure: 34,
      izle: [
        dur(8, 0.5, { x: 0, z: -8, r: 1.5, hiz: 5, s: 'Bıraktığımda düzeliyor ama kaymayı sürdürüyor.' }),
        dur(8, 3, { x: 0, z: -8, r: 1, s: 'Durmak için gittiğim yönün tersine kısacık dokunuyorum.' }),
      ],
      dene: [dur(8, 4, { x: 0, z: 0, r: 4, s: 'Büyük kürenin içinde kal' }), dur(8, 6, { x: 0, z: 0, r: 3, s: 'Küre küçüldü: minik dokunuşlarla kal' })],
      uygula: [dur(8, 8, { x: 0, z: -4, r: 2.5, s: 'Kürenin içinde 8 saniye kal' }), dur(10, 5, { x: -12, z: -14, r: 2.5, s: 'Öteki küreye geç ve orada dur' })],
    },
    {
      id: 'sarmal', b: 'denge', ad: 'Dönerek tırmanma', kisa: 'İki turda on iki metre yüksel', acik: 'Dönüş, ilerleme ve gaz aynı anda. Bir sarmal çizerek yüksel.',
      yer: { x: 0, z: 6, alt: 5, hdg: 270 }, sure: 45,
      izle: [cember(0, -4, 10, 180, 2, 5, { alt2: 17, hiz: 4.8, ara: [[0.3, 'Gazı ortanın azıcık üstünde tutuyorum.'], [0.62, 'Önce dönüşü oturt, sonra gazı ayarla.']], s: 'Dönerken yavaş yavaş yükseliyorum.', kam: { r: 6, el: 22 } })],
      dene: [cember(0, -4, 10, 180, 1, 5, { alt2: 11, hiz: 4, tol: 4, s: 'Çizgiyi izle: dönerken azıcık gaz ekle' })],
      uygula: [cember(0, -4, 10, 180, 2, 5, { alt2: 17, hiz: 5, tol: 3, s: 'İki turda 17 metreye tırman' })],
    },
    {
      id: 'ruzgar', b: 'denge', ad: 'Rüzgârda uçuş', kisa: 'Rüzgâra yaslan, yerini koru', acik: 'Rüzgâr seni sürükler. Ona doğru yatarak yerinde kalmayı öğren.',
      yer: { x: 0, z: 4, alt: 8, hdg: 0 }, ruzgar: [6, 270, 2], sure: 40,
      izle: [
        dur(8, 3, { x: 0, z: 0, r: 1.5, s: 'Rüzgâr beni itiyor. Yerimde kalmak için ona doğru yatıyorum.' }),
        cizgi([[0, 0], [-16, -10], [14, -14]], { alt: 8, bak: 0, hiz: 4, s: 'Rüzgâra karşı çok, rüzgârla birlikte az itiyorum.' }),
      ],
      dene: [
        dur(8, 5, { x: 0, z: 0, r: 4, s: 'Rüzgâra doğru yat, kürenin içinde kal' }),
        cizgi([[0, 4], [0, -24]], { alt: 8, bak: 0, hiz: 3.5, tol: 4, s: 'Rüzgâr yandan itiyor: hafifçe ona yat, çizgide ilerle' }),
      ],
      uygula: [dur(8, 7, { x: 0, z: 0, r: 3, s: 'Rüzgârda yerini koru' }), cizgi([[0, 4], [0, -20], [-18, -26]], { alt: 8, hiz: 4.5, tol: 3, s: 'Rüzgâra rağmen çizgiden kayma' })],
    },

    /* ---------- akro ---------- */
    {
      id: 'oran', b: 'akro', ad: 'Oran denetimi', kisa: 'Çubuk artık dönüş hızını söyler', acik: 'Akroda araç kendi kendine düzelmez. Dokun, bırak: o açıda kalır.',
      yer: { x: 0, z: 30, alt: 40, hdg: 0 }, sure: 18,
      izle: [
        yat('ileri', 25, { s: 'Öne dokundum ve bıraktım. Ama düzelmedi, yatık kaldı.' }), yat('ileri', -20, { s: 'Düzeltmek için ters yöne çekerim.' }),
        yat('yan', 30, { s: 'Yana yatış da aynı: dokun, bırak, o açıda kalsın.' }), yat('yan', -30), yat('yan', 0, { s: 'Yani çubuk, açıyı değil dönme hızını söyler.' }),
      ],
      dene: [
        yat('ileri', 25, { gaz: 1, s: 'Gaz bende. {P} çubuğa ileri dokun, öne yat ve bırak' }), yat('ileri', -20, { gaz: 1, s: 'Geri dokun: arkaya yat, yavaşla' }), yat('yan', 30, { gaz: 1, s: 'Sağ çubuğa sağa dokun, sağa yat' }),
        yat('yan', -30, { gaz: 1, s: 'Şimdi sola yat' }), yat('yan', 0, { gaz: 1, s: 'Ufku düzelt ve öyle tut' }),
      ],
      uygula: [
        yat('ileri', 25, { tol: 8, s: 'Gaz da sende: öne yat' }), yat('ileri', -20, { tol: 8, s: 'Arkaya yat' }), yat('yan', 30, { tol: 8, s: 'Sağa yat' }),
        yat('yan', -30, { tol: 8, s: 'Sola yat' }), yat('yan', 0, { tol: 8, s: 'Düzelt' }),
      ],
    },
    {
      id: 'yatis', b: 'akro', ad: 'Yatışlı dönüş', kisa: 'Yana yat, burnunu dönüşe çek', acik: 'Akroda dönüş iki iştir: önce yana yat, sonra burnunu dönüşe çek.',
      yer: { x: 0, z: 16, alt: 30, hdg: 270 }, sure: 28,
      izle: [cember(0, 0, 16, 180, 1.25, 30, { hiz: 7, ara: [[0.2, 'Sonra sol çubukla burnumu da dönüşe çekiyorum.'], [0.5, 'Yatınca itiş azalır, azıcık gaz ekliyorum.']], s: 'Önce dönüşe doğru yatıyorum.', kam: { r: 4.5, el: 18 } })],
      dene: [cember(0, 0, 16, 180, 1, 30, { hiz: 6, tol: 6, gaz: 1, s: 'Gaz bende. Sağa yat, burnunu dönüşe çek, çizgiyi izle' })],
      uygula: [cember(0, 0, 16, 180, 1, 30, { hiz: 7, tol: 5, s: 'Yatarak tam bir tur dön' })],
    },
    {
      id: 'takla', b: 'akro', ad: 'Takla', kisa: 'Önce öne, sonra geriye', acik: 'Önce yüksel, sonra çubuğu sonuna kadar it. Tur bitince bırak ve gaz ver.',
      yer: { x: 0, z: 10, alt: 32, hdg: 0 }, sure: 14,
      izle: [
        { t: 'takla', eks: 'x', yon: 1, alt: 32, kam: { r: 3.4, yan: 62, el: 8 }, s: 'Takla için önce düz ve sakin duruyorum.', evre: { tirman: ['Kısa ve güçlü gaz: yukarı hız kazanıyorum.', 0.5, 1], don: ['{P} çubuk sonuna kadar ileri. Bırakmak yok!', 0.2, 1], duzel: ['Tur bitince bırak, düzelt, gaz ver.', 0.4] } },
        { t: 'takla', eks: 'x', yon: -1, alt: 32, kam: { r: 3.4, yan: 62, el: 8 }, s: 'Bir de geriye. Sırası aynı: yüksel, çek, düzelt.', evre: { don: ['', 0.35] } },
      ],
      dene: [{ t: 'takla', eks: 'x', yon: 1, alt: 32, yavas: 0.5, s: 'Öne takla: gaz ver, sonra {p} çubuğu sonuna kadar ileri it' }, { t: 'takla', eks: 'x', yon: -1, alt: 32, yavas: 0.5, s: 'Geriye takla: gaz ver, sonra sonuna kadar geri çek' }],
      uygula: [{ t: 'takla', eks: 'x', yon: 1, alt: 32, s: 'Öne takla at, 8 metreden az düş' }, { t: 'takla', eks: 'x', yon: -1, alt: 32, s: 'Geriye takla at' }],
    },
    {
      id: 'tono', b: 'akro', ad: 'Tono', kisa: 'Kendi ekseninde tam tur', acik: 'Burnun aynı yere bakarken araç yana doğru tam bir tur döner.',
      yer: { x: 0, z: 10, alt: 32, hdg: 0 }, sure: 14,
      izle: [
        { t: 'takla', eks: 'z', yon: 1, alt: 32, kam: { r: 3.2, yan: 12, el: 10 }, s: 'Tono da aynı düzendedir: önce yüksel.', evre: { tirman: ['Gaz verip hız kazanıyorum.', 0.5, 1], don: ['Sağ çubuk sonuna kadar sağa.', 0.2, 1], duzel: ['Ufuk düzelince bırakıyorum.', 0.4] } },
        { t: 'takla', eks: 'z', yon: -1, alt: 32, kam: { r: 3.2, yan: 12, el: 10 }, s: 'Şimdi sola.', evre: { don: ['', 0.35] } },
      ],
      dene: [{ t: 'takla', eks: 'z', yon: 1, alt: 32, yavas: 0.5, s: 'Sağa tono: gaz ver, sonra sağ çubuğu sonuna kadar sağa it' }, { t: 'takla', eks: 'z', yon: -1, alt: 32, yavas: 0.5, s: 'Şimdi sola tono' }],
      uygula: [{ t: 'takla', eks: 'z', yon: 1, alt: 32, s: 'Sağa tono at, 8 metreden az düş' }, { t: 'takla', eks: 'z', yon: -1, alt: 32, s: 'Sola tono at' }],
    },
    {
      id: 'dalis', b: 'akro', ad: 'Dalış ve toparlama', kisa: 'Burnunu yere ver, zamanında çek', acik: 'Hız kazanmanın en hızlı yolu dalmaktır. Asıl iş zamanında toparlamak.',
      yer: { x: 0, z: 46, alt: 58, hdg: 0 }, sure: 16, isabet: 0.75,
      izle: [{ t: 'dalis', alt: 58, hedef: 27, enAz: 8, enCok: 24, kam: { r: 4.5, yan: 50, el: 6 }, s: 'Altımda bol yer var. Dalış için bu şart.', evre: { dal: ['Burnumu yere veriyorum, gazı kısıyorum.', 0.6, 1], topla: ['Şimdi çek ve gaz ver! Erken toplamak iyidir.', 0.4, 1] } }, soz('Yere yaklaşmadan toparladım, hızım bana kaldı.')],
      dene: [{ t: 'dalis', alt: 58, hedef: 30, enAz: 6, enCok: 26, yavas: 0.5, s: 'Burnunu yere ver; uyarı gelince çek ve gaz ver' }],
      uygula: [{ t: 'dalis', alt: 58, hedef: 27, enAz: 8, enCok: 24, s: 'Dal, 8 ile 24 metre arasında toparla' }],
    },
    {
      id: 'yarim', b: 'akro', ad: 'Yarım takla dönüşü', kisa: 'Sırtüstü dön, altından geri gel', acik: 'En hızlı geri dönüş: yarım tono, sonra burnunu altından geçir.',
      yer: { x: 0, z: 40, alt: 42, hdg: 0 }, sure: 12, isabet: 0.75,
      izle: [{ t: 'yarim', alt: 42, kayip: 18, kam: { r: 5, yan: 55, el: 8 }, s: 'İleri uçuyorum ve arkama dönmek istiyorum.', evre: { yat: ['Önce yarım tono: sırtüstü.', 0.3, 1], cek: ['{P} çubuğu geri çekiyorum, burnum altımdan geçiyor.', 0.3, 1], duzel: ['Düzeldim: aynı yolda, ters yöndeyim.', 0.5] } }],
      dene: [{ t: 'yarim', alt: 42, kayip: 24, yavas: 0.5, s: 'İleri uç, sırtüstü dön, sonra {p} çubuğu geri çek' }],
      uygula: [{ t: 'yarim', alt: 42, kayip: 18, s: 'Yarım takla ile geri dön, 18 metreden az düş' }],
    },

    /* ---------- acil durum ---------- */
    {
      id: 'pil', b: 'acil', ad: 'Pil azalması', kisa: 'En yakın piste sakince in', acik: 'Pil azalınca en uzak eve değil, en yakın güvenli yere inilir.',
      yer: { x: -44, z: -96, alt: 16, hdg: 30 }, ev: 'us', pil: 25, sure: 28,
      izle: [
        soz('Pil azaldı. Telaş yok ama artık inme zamanı.'),
        { t: 'in', pad: 'us1', hiz: 8, s: 'Haritaya bakıp en yakın piste dönüyorum. Ev daha uzak.' }, soz('Pil bitmeden yerdeyim. Az pille uzağa gidilmez.'),
      ],
      dene: [{ t: 'in', pad: 'us1', hiz: 7, sn: 60, s: 'Işıklı piste dön ve pil bitmeden in' }],
      uygula: [{ t: 'in', pad: 'us1', hiz: 8, sn: 40, s: 'Pil bitmeden en yakın piste in' }],
    },
    {
      id: 'sinyal', b: 'acil', ad: 'Sinyal zayıflığı', kisa: 'Yüksel, eve doğru dön', acik: 'Görüntü karıncalanıyorsa bağlantın zayıf: ya alçaktasın ya uzaktasın.',
      yer: { x: 20, z: -112, alt: 5, hdg: 20 }, ev: 'us', sure: 48,
      izle: [
        { t: 'temiz', alt: 28, sure: 1.5, s: 'Görüntü bozuluyor. Daha uzağa gitmiyorum: önce yükseliyorum.', ara: [[0.45, 'Sonra eve doğru dönüyorum.']] },
        soz('Yaklaştıkça görüntü düzeldi. Alçakta engeller sinyali keser.'),
      ],
      dene: [{ t: 'temiz', alt: 28, sure: 2, s: 'Önce yüksel, sonra burnunu eve çevir ve yaklaş' }],
      uygula: [{ t: 'temiz', alt: 28, sure: 1.5, s: 'Görüntüyü kurtar' }, { t: 'in', pad: 'us', r: 6, s: 'Şimdi piste in' }],
    },
    {
      id: 'motor', b: 'acil', ad: 'Motor arızası', kisa: 'Sert hareket yok, yavaşça in', acik: 'Bir motor zayıflayınca araç titrer ve yana çeker. Sakin kalan indirir.',
      arac: 'akro', mod: 'kolay', yer: { x: 8, z: 12, alt: 12, hdg: 330 }, sure: 28, isabet: 0.6,
      izle: [
        { t: 'bekle', sure: 2.5, ariza: [1, 0.55, 0.8], s: 'Bir motor zayıfladı: araç titriyor, o yana çekiyor.' },
        in_(-6, -8, 4, { hiz: 3, ariza: [1, 0.55, 0], s: 'Sert hareket yapmıyorum. Yavaşça boş bir yere iniyorum.' }), soz('Yerdeyim. Önce sakinlik, sonra iniş.'),
      ],
      dene: [in_(-6, -8, 4.5, { hiz: 3, ariza: [1, 0.55, 1.5], s: 'Motor zayıfladı! Küçük hareketlerle daireye in' })],
      uygula: [in_(-20, -14, 4, { hiz: 3.5, ariza: [3, 0.5, 1.5], s: 'Zayıf motorla daireye yumuşak in' })],
    },
    {
      id: 'girdap', b: 'acil', ad: 'Girdaptan çıkış', kisa: 'Titreyince yandan çık', acik: 'Dimdik hızlı alçalan araç kendi rüzgârına düşer ve titrer. Çare yana kaçmak.',
      arac: 'gezgin', mod: 'denge', yer: { x: 0, z: 30, alt: 62, hdg: 0 }, sure: 14,
      izle: [
        { t: 'girdap', alt: 62, kam: { r: 3.4, yan: 40, el: 10 }, s: 'Dimdik ve hızlı alçalmanın bir tuzağı var.', evre: { cok: ['Bak, titriyor: kendi rüzgârıma düştüm.', 0.8], cik: ['{P} çubuk ileri: temiz havaya kaçıyorum.', 0.5, 1], duzel: ['Titreme bitti, şimdi alçalmayı durduruyorum.', 0.7] } },
        soz('Alçalırken azıcık ilerlersen girdaba hiç girmezsin.'),
      ],
      dene: [{ t: 'girdap', alt: 62, s: '{G} çubuğu aşağı çek; titreyince {p} çubukla ileri kaç' }],
      uygula: [{ t: 'girdap', alt: 62, s: 'Girdaba gir ve hemen çık' }],
    },
  ];
})();
