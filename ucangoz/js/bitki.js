/* HİSAR UÇAN GÖZ — gerçek haritadaki yeşil ve hareket: ağaçlar, çalılar, çim, köprüler, sokak lambaları, araçlar
   Yerler haritadan (OpenStreetMap) ve varsa uydu görüntüsündeki koyu yeşil lekelerden bulunur; aynı yer hep aynı ağacı verir.
   Dünya küçük hücrelere bölünür, hücre kamera yaklaşınca bir kez hesaplanır. Yakındaki ağaç gerçek biçimiyle,
   uzaktaki açılışta o biçimlerden çekilmiş resimlerle çizilir. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const PI2 = Math.PI * 2, clamp = U.clamp, ss = U.smoothstep, lerp = U.lerp;

  /* ağaç türleri: h boy aralığı (m), r taç yarıçapı / boy, t tacın başladığı yer / boy, b çarpma biçimi (0 yuvarlak, 1 koni, 2 sütun, 3 yalnız tepede), k renk çarpanı */
  const TUR = [
    { h: [7, 13], r: 0.37, t: 0.24, b: 0, k: [1, 1, 1] },            // 0 geniş yapraklı, iri (çınar, ıhlamur)
    { h: [5, 9], r: 0.36, t: 0.28, b: 0, k: [1.12, 1.1, 0.95] },     // 1 geniş yapraklı, ufak (akasya, dut, meyve)
    { h: [8, 14], r: 0.31, t: 0.36, b: 0, k: [1, 1, 1] },            // 2 çam
    { h: [12, 24], r: 0.19, t: 0.06, b: 1, k: [1, 1, 1] },           // 3 ladin
    { h: [7, 13], r: 0.095, t: 0.05, b: 2, k: [1, 1, 1] },           // 4 servi
    { h: [10, 18], r: 0.125, t: 0.12, b: 2, k: [1.7, 1.55, 1.1] },   // 5 kavak
    { h: [3.6, 5.5], r: 0.46, t: 0.26, b: 0, k: [1, 1, 1] },         // 6 zeytin
    { h: [6, 10], r: 0.25, t: 0.78, b: 3, k: [1, 1, 1] },            // 7 palmiye
    { h: [0.9, 2.3], r: 0.5, t: 0, b: 0, k: [0.8, 0.86, 0.8] },      // 8 çalı
    { h: [12, 21], r: 0.25, t: 0.3, b: 0, k: [0.92, 0.96, 0.9] },    // 9 orman ağacı (kayın, meşe, gürgen)
  ];
  const AZ = 2, EL = 4, GEN = 16, YUK = 8, YARI = 0.56;          // uzak görünüm: 2 yön x 4 yükseliş açısı; 16 x 8 göz; gözün yarısı = boyun 0,56'sı
  // orman öbekleri (tür 10, 11, 12): çok uzakta yedi ağaç tek resimle çizilir; ortadaki ve çevresindeki altı ağacın türü
  const OBEK = [[3, 3, 9, 3, 3, 3, 9], [9, 9, 9, 3, 9, 9, 9], [2, 2, 2, 9, 2, 2, 2]];

  /* ---------- yakın yaprak dokusu: 4 x 2 göz. 0 iri yaprak, 1 ufak yaprak, 2 çam, 3 ladin dalı, 4 palmiye, 5 zeytin, 6 sık ince dal (servi), 7 kabuk ---------- */
  function yaprakDoku(S) {
    const cv = UG.tex.canvas(S * 4, S * 2), g = cv.getContext('2d', { willReadFrequently: true }), r = U.rng(5150), k = S / 256;
    const yap = new Path2D('M0 0Q.4 -.5 1 0Q.4 .5 0 0'), renk = (h, s, l) => 'hsl(' + h + ',' + s + '%,' + l + '%)';
    const koy = (x, y, a, l, w) => { const c = Math.cos(a), s = Math.sin(a); g.setTransform(c * l * k, s * l * k, -s * w * k, c * w * k, (ox + x) * k, (oy + y) * k); };
    const yaprak = (x, y, a, l, w, c) => { koy(x, y, a, l, w); g.fillStyle = c; g.fill(yap); };
    const cizgi = (x, y, x2, y2, w, c) => { g.setTransform(k, 0, 0, k, ox * k, oy * k); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); };
    let ox = 0, oy = 0;
    const goz = (i, fn) => { ox = (i % 4) * 256; oy = (i >> 2) * 256; g.save(); g.setTransform(k, 0, 0, k, 0, 0); g.beginPath(); g.rect(ox + 2, oy + 2, 252, 252); g.clip(); fn(); g.restore(); };
    // yapraklı küme: ortadan dışa giden sürgünler; alttakiler koyu, üsttekiler aydınlık
    const kume = (sur, adet, boy, en, H, seyrek) => () => {
      for (let kat = 0; kat < 3; kat++) for (let i = 0; i < sur; i++) {
        const a = (i / sur) * PI2 + kat * 0.9 + r() * 0.5, uz = 70 + r() * 46 - kat * 10, bx = 128 + (r() - 0.5) * 44, by = 128 + (r() - 0.5) * 44, eg = (r() - 0.5) * 0.7;
        if (kat === 1) cizgi(bx, by, bx + Math.cos(a) * uz * 0.8, by + Math.sin(a) * uz * 0.8, 1.6, '#3d3222');
        for (let j = 0; j < adet; j++) {
          const t = (j + r()) / adet, aa = a + eg * t, x = bx + Math.cos(aa) * uz * t, y = by + Math.sin(aa) * uz * t;
          if (Math.hypot(x - 128, y - 128) > 104 || (seyrek && r() < seyrek)) continue;
          const l = [10, 17, 24][kat] + r() * 9 + (128 - y) * 0.025;
          yaprak(x, y, aa + (j % 2 ? 1 : -1) * (0.5 + r() * 0.7), boy * (0.75 + r() * 0.5), en * (0.8 + r() * 0.4), renk(H + r() * 16 - kat * 3, 25 + r() * 12, l));
        }
      }
    };
    goz(0, kume(19, 24, 19, 11, 84, 0.05));
    goz(1, kume(16, 21, 15, 7.5, 78, 0.2));
    goz(2, () => {                                                                       // iğne öbekleri
      for (let kat = 0; kat < 2; kat++) for (let i = 0; i < 17; i++) {
        const a = i * 2.39996, d = 96 * Math.sqrt((i + 0.4) / 17), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
        if (!kat) cizgi(128, 128, x, y, 2.4, '#4a3524');
        for (let j = 0; j < 46; j++) { const b = r() * PI2, u = 16 + r() * 15, sx = x + (r() - 0.5) * 14, sy = y + (r() - 0.5) * 14; cizgi(sx, sy, sx + Math.cos(b) * u, sy + Math.sin(b) * u - 3, 1.7, renk(80 + r() * 20, 23 + r() * 13, (kat ? 20 : 10) + r() * 11)); }
      }
    });
    goz(3, () => {                                                                       // ladin dalı: kökü altta, ucu üstte
      for (let kat = 0; kat < 2; kat++) for (let i = 0; i < 34; i++) {
        const t = i / 33, y = 246 - t * 226, uz = (30 + 82 * Math.sin(Math.PI * Math.pow(0.08 + t * 0.9, 0.7))) * (0.8 + r() * 0.3);
        for (const s of [-1, 1]) {
          const a = -Math.PI / 2 + s * (1.15 - t * 0.55), ex = 128 + Math.cos(a) * uz, ey = y + Math.sin(a) * uz;
          cizgi(128, y, ex, ey, 2, '#33291c');
          for (let j = 0; j < 20; j++) { const u = (j + r()) / 20, b = a + (j % 2 ? 1 : -1) * (0.5 + r() * 0.9), px = 128 + (ex - 128) * u, py = y + (ey - y) * u; cizgi(px, py, px + Math.cos(b) * (9 + r() * 8), py + Math.sin(b) * (9 + r() * 8), 2.8, renk(104 + r() * 24, 19 + r() * 11, (kat ? 16 : 9) + r() * 9 + t * 3)); }
        }
      }
    });
    goz(4, () => {                                                                       // palmiye yaprağı: sapı altta
      for (let kat = 0; kat < 2; kat++) for (let i = 0; i < 44; i++) {
        const t = i / 43, y = 250 - t * 214, uz = 96 * Math.pow(Math.sin(Math.PI * (0.1 + t * 0.86)), 0.6);
        for (const s of [-1, 1]) yaprak(128, y, -Math.PI / 2 + s * (1.05 - t * 0.6 + r() * 0.12), uz * (0.85 + r() * 0.25), 8, renk(72 + r() * 14, 26 + r() * 12, (kat ? 20 : 11) + r() * 8));
      }
      cizgi(128, 254, 128, 36, 4, '#7d8450');
    });
    goz(5, () => {                                                                       // zeytin: ince uzun, gümüşi yapraklar
      kume(16, 22, 18, 5.5, 76, 0.1)();
      for (let i = 0; i < 90; i++) { const a = r() * PI2, d = 100 * Math.sqrt(r()); yaprak(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r() * PI2, 19, 5.5, renk(76, 12, 34 + r() * 9)); }
    });
    goz(6, () => {                                                                       // yukarı bakan sık sürgünler
      for (let kat = 0; kat < 3; kat++) for (let i = 0; i < 270; i++) {
        const t = r(), g2 = 62 * Math.pow(Math.sin(Math.PI * (0.12 + t * 0.8)), 0.7), x = 128 + (r() + r() - 1) * g2 * 1.25, y = 248 - t * 214;
        yaprak(x, y, -Math.PI / 2 + (x - 128) * 0.008 + (r() - 0.5) * 0.5, 22 + r() * 16, 6.5, renk(92 + r() * 20, 21 + r() * 12, [8, 14, 20][kat] + r() * 7));
      }
    });
    goz(7, () => {                                                                       // kabuk: solda kaba çatlaklı, sağda palmiye halkaları
      g.fillStyle = '#5b4c3b'; g.fillRect(ox, oy, 128, 256); g.fillStyle = '#6d5c47'; g.fillRect(ox + 128, oy, 128, 256);
      for (let i = 0; i < 420; i++) { const x = r() * 126, y = r() * 256, w = 1 + r() * 3.4; cizgi(x, y, x + (r() - 0.5) * 7, y + 10 + r() * 40, w, r() < 0.55 ? 'rgba(28,21,14,' + (0.25 + r() * 0.4) + ')' : 'rgba(158,138,112,' + (0.12 + r() * 0.3) + ')'); }
      for (let i = 0; i < 26; i++) { const y = i * 10 + r() * 3; cizgi(130, y, 256, y + 2, 3.5, 'rgba(38,29,20,0.6)'); cizgi(130, y + 4, 256, y + 6, 2.5, 'rgba(176,156,124,0.35)'); }
    });
    // saydam yerlerin rengini yaprağın ortalamasıyla doldur; küçültülmüş katlarda yaprak seyrelmesin diye saydamlığı dengele
    const W = S * 4, H = S * 2, d = new Uint8Array(g.getImageData(0, 0, W, H).data.buffer), ort = [];
    for (let i = 0; i < 8; i++) {
      const x0 = (i % 4) * S, y0 = (i >> 2) * S, t = [0, 0, 0, 0];
      for (let y = y0; y < y0 + S; y += 2) for (let x = x0; x < x0 + S; x += 2) { const q = (y * W + x) * 4; if (d[q + 3] > 200) { t[0] += d[q]; t[1] += d[q + 1]; t[2] += d[q + 2]; t[3]++; } }
      const o = [t[0] / t[3], t[1] / t[3], t[2] / t[3]];
      ort.push(o);
      for (let y = y0; y < y0 + S; y++) for (let x = x0; x < x0 + S; x++) { const q = (y * W + x) * 4; if (d[q + 3] < 24) { d[q] = o[0]; d[q + 1] = o[1]; d[q + 2] = o[2]; d[q + 3] = 0; } }
    }
    const kat = [{ data: d, width: W, height: H }];
    let dolu = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 102) dolu++;
    dolu /= W * H;
    for (let a = kat[0]; a.width > 1 || a.height > 1; a = kat[kat.length - 1]) {
      const w = Math.max(1, a.width >> 1), h = Math.max(1, a.height >> 1), o = new Uint8Array(w * h * 4), s = a.data, dx = a.width > 1 ? 4 : 0, dy = a.height > 1 ? a.width * 4 : 0, say = new Uint32Array(256);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const q = (y * a.width + x) * 8, p = (y * w + x) * 4;
        for (let c = 0; c < 4; c++) o[p + c] = (s[q + c] + s[q + dx + c] + s[q + dy + c] + s[q + dx + dy + c] + 2) >> 2;
        say[o[p + 3]]++;
      }
      let e = 255, n = 0;
      while (e > 20 && (n += say[e]) < dolu * w * h) e--;
      const kz = clamp(102 / e, 1, 2.6);
      if (kz > 1.01) for (let i = 3; i < o.length; i += 4) o[i] = Math.min(255, o[i] * kz);
      kat.push({ data: o, width: w, height: h });
    }
    const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
    t.mipmaps = kat; t.encoding = THREE.sRGBEncoding; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    return { doku: t, ort };
  }

  /* ---------- yakın ağaç biçimleri: birim boyda gövde, dallar ve yaprak levhaları; renk = [ışık kapanması, yaprak mı, titreme] ---------- */
  function agacBicim(tip) {
    const r = U.rng(907 + tip * 31), P = [], N = [], T = [], C = [], I = [], M = [0, 0.62, 0, 0.36, 0.34];   // M: tacın ortası, yarıçapı, yarı yüksekliği
    let L = null;                                                                        // L: çizilen yaprak topunun ortası, yarıçapı
    const yaz = (p, n, u, v, c) => { P.push(p[0], p[1], p[2]); const l = Math.hypot(n[0], n[1], n[2]) || 1; N.push(n[0] / l, n[1] / l, n[2] / l); T.push(u, v); C.push(c[0], c[1], c[2]); };
    const dortgen = (b) => I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    // levha: orta c, yarı kenarlar a (sağa) ve b (yukarı), doku gözü g; dar: üst kenarın darlığı
    const levha = (c, a, b, g, kn, ao, sal, dar) => {
      const i0 = P.length / 3, u0 = (g % 4) / 4, v0 = (g >> 2) / 2;
      for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const e = sb > 0 && dar ? sa * dar : sa, p = [c[0] + a[0] * e + b[0] * sb, c[1] + a[1] * e + b[1] * sb, c[2] + a[2] * e + b[2] * sb];
        const q = [p[0] / M[3], (p[1] - M[1]) / M[4], p[2] / M[3]], o = L ? [(p[0] - L[0]) / L[3], (p[1] - L[1]) / L[3], (p[2] - L[2]) / L[3]] : q;
        const n = kn || [q[0] * 0.6 + o[0] * 0.5, q[1] * 0.6 + o[1] * 0.5 + 0.35, q[2] * 0.6 + o[2] * 0.5];
        const k = ao != null ? ao : lerp(0.55, 1, ss(0.3, 1.1, Math.hypot(q[0], q[1], q[2]))) * lerp(0.8, 1, ss(-1, 0.6, q[1])) * lerp(0.68, 1, ss(-1.3, 0.8, o[1]));
        yaz(p, n, u0 + (0.004 + (sa + 1) * 0.496) / 4, v0 + (0.996 - (sb + 1) * 0.496) / 2, [k, 1, (sb + 1) * 0.5 * (sal == null ? 1 : sal)]);
      }
      dortgen(i0);
    };
    const boru = (p, q, r0, r1, kn, palm) => {                                            // gövde ya da dal
      const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), uz = d.length(), x = new THREE.Vector3(Math.abs(d.y) > uz * 0.9 ? 1 : 0, Math.abs(d.y) > uz * 0.9 ? 0 : 1, 0).cross(d).normalize(), y = d.clone().normalize().cross(x), i0 = P.length / 3;
      for (let i = 0; i <= kn; i++) {
        const a = (i / kn) * PI2, n = [x.x * Math.cos(a) + y.x * Math.sin(a), x.y * Math.cos(a) + y.y * Math.sin(a), x.z * Math.cos(a) + y.z * Math.sin(a)], u = 0.75 + (palm ? 0.13 : 0.005) + (i / kn) * 0.115;
        yaz([p[0] + n[0] * r0, p[1] + n[1] * r0, p[2] + n[2] * r0], n, u, 0.505, [p[1] < 0.1 ? 0.75 : 0.9, 0, 0]);
        yaz([q[0] + n[0] * r1, q[1] + n[1] * r1, q[2] + n[2] * r1], n, u, 0.505 + Math.min(0.49, uz * 0.9), [0.6, 0, 0]);
      }
      for (let i = 0; i < kn; i++) { const b = i0 + i * 2; I.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    };
    const yon = (a, e) => [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
    // yaprak topu: yüzeyine dağılmış, gelişigüzel eğilmiş levhalar
    const top = (x, y, z, R, n, g, bas, buy) => {
      L = [x, y, z, R];
      for (let i = 0; i < n; i++) {
        const dy = 1 - ((i + 0.5) / n) * 1.75, a = i * 2.39996 + x * 9 + r() * 0.6, q = Math.sqrt(Math.max(0, 1 - dy * dy)), d = [Math.cos(a) * q, dy, Math.sin(a) * q];
        const w = new THREE.Vector3(d[0] + (r() - 0.5) * 1.6, d[1] * 0.8 + (r() - 0.5) * 1.3, d[2] + (r() - 0.5) * 1.6).normalize();
        const s = new THREE.Vector3(0, 1, 0).applyAxisAngle(w, r() * PI2).cross(w).normalize(), t = w.clone().cross(s), b = R * (buy || 0.8) * (0.8 + r() * 0.4);
        levha([x + d[0] * R * 0.7, y + d[1] * R * 0.7 * bas, z + d[2] * R * 0.7], [s.x * b, s.y * b, s.z * b], [t.x * b, t.y * b, t.z * b], g);
      }
      L = null;
    };
    // yuvarlak taçlı ağaç: gövde, ana dallar, içi dolduran koyu levhalar, dışta yaprak topları
    const dalli = (o) => {
      M[1] = o.orta; M[3] = o.gen; M[4] = o.yuk;
      const eg = [(r() - 0.5) * 0.04, o.catal, (r() - 0.5) * 0.04];
      boru([0, -0.03, 0], eg, o.kalin, o.kalin * 0.66, 7); boru(eg, [0, o.orta + 0.12, 0], o.kalin * 0.66, o.kalin * 0.2, 5);
      for (let i = 0; i < 3; i++) { const a = i * 1.047 + 0.3, e = o.gen * 0.62; levha([0, o.orta, 0], [Math.cos(a) * e, 0, Math.sin(a) * e], [0, o.yuk * 0.66, 0], o.goz, [Math.cos(a) * 0.3, 0.5, Math.sin(a) * 0.3], 0.34, 0.2); }
      o.top.forEach((t, i) => { if (i < 8) { const y = clamp(t[1] - Math.hypot(t[0], t[2]) * 0.85, o.catal, o.orta + 0.1); boru([eg[0], y, eg[2]], [t[0] * 0.85, t[1] - t[3] * 0.1, t[2] * 0.85], o.kalin * 0.42, o.kalin * 0.1, 3); } top(t[0], t[1], t[2], t[3], o.n, o.goz, o.bas || 0.9, o.buy); });
    };
    const halka = (n, R, y, rr, f, dy) => Array.from({ length: n }, (_, i) => { const a = (i / n) * PI2 + f + (r() - 0.5) * 0.7, q = R * (0.75 + r() * 0.42); return [Math.cos(a) * q, y + (r() - 0.5) * (dy || 0.11), Math.sin(a) * q, rr * (0.78 + r() * 0.4)]; });
    if (tip === 0) dalli({ orta: 0.63, gen: 0.37, yuk: 0.36, catal: 0.29, kalin: 0.027, goz: 0, n: 6, top: [...halka(6, 0.25, 0.52, 0.125, 0), ...halka(5, 0.2, 0.7, 0.13, 0.6), [0.03, 0.85, -0.02, 0.13], [-0.08, 0.8, 0.07, 0.11]] });
    else if (tip === 1) dalli({ orta: 0.65, gen: 0.36, yuk: 0.33, catal: 0.33, kalin: 0.022, goz: 1, n: 6, top: [...halka(5, 0.23, 0.56, 0.125, 0.4), ...halka(4, 0.17, 0.72, 0.125, 1.4), [0.02, 0.86, 0.02, 0.115]] });
    else if (tip === 9) dalli({ orta: 0.65, gen: 0.25, yuk: 0.37, catal: 0.4, kalin: 0.016, goz: 0, n: 6, buy: 0.9, top: [...halka(4, 0.15, 0.46, 0.095, 0.3), ...halka(5, 0.15, 0.62, 0.105, 1), ...halka(3, 0.1, 0.78, 0.1, 0), [0, 0.9, 0, 0.085]] });
    else if (tip === 6) dalli({ orta: 0.62, gen: 0.44, yuk: 0.38, catal: 0.22, kalin: 0.052, goz: 5, n: 6, top: [...halka(6, 0.3, 0.55, 0.16, 0), ...halka(3, 0.16, 0.76, 0.17, 1)] });
    else if (tip === 2) dalli({ orta: 0.68, gen: 0.32, yuk: 0.32, catal: 0.52, kalin: 0.021, goz: 2, n: 5, bas: 0.42, buy: 0.95, top: [...halka(4, 0.23, 0.5, 0.115, 0.2, 0.1), ...halka(4, 0.2, 0.68, 0.12, 1, 0.1), ...halka(3, 0.12, 0.82, 0.11, 2, 0.08), [0, 0.92, 0, 0.09]] });
    else if (tip === 8) { M[1] = 0.3; M[3] = 0.5; M[4] = 0.55; for (const t of [[0, 0.5, 0, 0.3], ...halka(5, 0.24, 0.3, 0.24, 0, 0.2)]) top(t[0], t[1], t[2], t[3], 6, 5, 0.9, 0.85); }
    else if (tip === 3) {
      boru([0, -0.02, 0], [0, 0.6, 0], 0.016, 0.006, 6);
      for (let i = 0; i < 3; i++) { const a = i * 1.047 + 0.4, c = Math.cos(a), s = Math.sin(a); levha([0, 0.5, 0], [c * 0.15, 0, s * 0.15], [0, 0.46, 0], 3, [c * 0.3, 0.6, s * 0.3], 0.42, 0.2, 0.1); }
      for (let k = 0; k < 17; k++) {                                                     // dal katları: altta geniş ve sarkık, tepede kısa ve dik
        const t = k / 16, y = 0.14 + 0.81 * Math.pow(t, 0.96), R = 0.205 * (1 - 0.87 * t), n = t < 0.9 ? 6 : 4;
        for (let j = 0; j < n; j++) {
          const a = (j / n) * PI2 + k * 1.7 + r() * 0.5, u = R * (0.8 + r() * 0.4), e = lerp(-0.72, 0.5, t * t) + (r() - 0.5) * 0.25, d = yon(a, e), w = u * lerp(0.62, 0.85, t);
          levha([d[0] * u * 0.52, y + d[1] * u * 0.52, d[2] * u * 0.52], [-Math.sin(a) * w, (r() - 0.5) * 0.02, Math.cos(a) * w], [d[0] * u * 0.55, d[1] * u * 0.55, d[2] * u * 0.55], 3, [d[0] * 0.8, 0.62, d[2] * 0.8], lerp(0.6, 1, t) * (0.8 + r() * 0.2), 0.5);
        }
      }
      for (const a of [0, 1.571]) levha([0, 0.945, 0], [Math.cos(a) * 0.028, 0, Math.sin(a) * 0.028], [0, 0.055, 0], 3, [Math.cos(a) * 0.4, 0.8, Math.sin(a) * 0.4], 1, 0.4);
    } else if (tip === 4 || tip === 5) {                                                 // servi ve kavak: ince uzun taç
      const kavak = tip === 5, G = kavak ? 0.1 : 0.082, y0 = kavak ? 0.15 : 0.05, kat = kavak ? 10 : 8;
      M[1] = 0.55; M[3] = G * 1.25; M[4] = 0.5;
      boru([0, -0.02, 0], [0, 0.7, 0], kavak ? 0.014 : 0.02, 0.005, 6);
      for (let k = 0; k < kat; k++) {
        const t = k / (kat - 1), y = y0 + (0.93 - y0) * t, R = G * Math.pow(Math.sin(Math.PI * (0.2 + 0.72 * t)), 0.7), n = t > 0.95 ? 2 : 4;
        for (let j = 0; j < n; j++) {
          const a = (j / n) * PI2 + k * 0.9 + r() * 0.4, d = [Math.cos(a), 0, Math.sin(a)], w = R * (0.9 + r() * 0.35), h = kavak ? 0.095 + r() * 0.03 : 0.105;
          levha([d[0] * R * 0.5, Math.min(y, 0.99 - h), d[2] * R * 0.5], [-d[2] * w, 0, d[0] * w], [d[0] * R * 0.35, h, d[2] * R * 0.35], 6, [d[0], 0.35, d[2]], lerp(0.6, 1, t) * (0.75 + r() * 0.25), 0.5);
        }
      }
    } else if (tip === 7) {
      let p = [0, -0.02, 0];
      for (let i = 0; i < 4; i++) { const q = [Math.sin(i * 0.5) * 0.02, (i + 1) * 0.205, Math.sin(i * 0.4) * 0.012]; boru(p, q, 0.032 - i * 0.003, 0.03 - i * 0.003, 7, 1); p = q; }
      for (let j = 0; j < 22; j++) {                                                     // yapraklar: önce yükselir, sonra sarkar
        const ust = j < 13, a = j * 2.39996, e = ust ? 0.35 + r() * 0.8 : -0.35 - r() * 0.5, u = 0.15 + r() * 0.02, d1 = yon(a, e), d2 = yon(a, e - 0.95), s = [-Math.sin(a) * 0.055, 0, Math.cos(a) * 0.055], i0 = P.length / 3;
        const o = p, m = [o[0] + d1[0] * u, o[1] + d1[1] * u, o[2] + d1[2] * u], k = [m[0] + d2[0] * u, m[1] + d2[1] * u, m[2] + d2[2] * u];
        for (const [q, v, n, ao] of [[o, 0.996, d1, 0.55], [m, 0.75, d1, 0.95], [k, 0.504, d2, 1]]) for (const y of [-1, 1]) yaz([q[0] + s[0] * y, q[1], q[2] + s[2] * y], [n[0] * 0.5, 0.9, n[2] * 0.5], 0.002 + (y + 1) * 0.123, v, [ust ? ao : ao * 0.6, 1, 1 - v]);
        I.push(i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2, i0 + 2, i0 + 3, i0 + 5, i0 + 2, i0 + 5, i0 + 4);
      }
    }
    const g = new THREE.InstancedBufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('uv', f(T, 2)); g.setAttribute('aC', f(C, 3)); g.setIndex(I);
    return g;
  }

  /* ---------- uzak görünüm: her türün (ve orman öbeklerinin) 2 yön x 4 yükseliş açısından resmi tek dokuda ---------- */
  function uzakDoku(rd, bicim, yd, S) {
    const rt = new THREE.WebGLRenderTarget(GEN * S, YUK * S, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, stencilBuffer: false, anisotropy: 4 });
    rt.texture.encoding = THREE.sRGBEncoding;
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, GEN * 2, YUK * 2, 0, -9, 9), t = new THREE.Matrix4(), t2 = new THREE.Matrix4(), at = [];
    const mal = (z) => new THREE.ShaderMaterial({
      uniforms: { map: { value: yd.doku }, uZ: { value: new THREE.Vector4() } }, side: THREE.DoubleSide, blending: THREE.NoBlending, toneMapped: false, depthWrite: !z,
      vertexShader: 'attribute vec3 aC; varying vec2 vU; varying float vK; void main() { vU = uv; vK = pow(aC.x, 0.4545); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform vec4 uZ; varying vec2 vU; varying float vK; void main() { ' + (z ? 'gl_FragColor = vec4(uZ.rgb, 0.0); }' : 'vec4 c = texture2D(map, vU); if (c.a < 0.45) discard; gl_FragColor = vec4(c.rgb * vK, 1.0); }'),
    });
    const GOZ = [0, 1, 2, 3, 6, 6, 5, 4, 5, 0, 3, 0, 2], agac = mal(0), kare = new THREE.PlaneGeometry(2, 2), yer = bicim.map(() => []), r = U.rng(41);
    GOZ.forEach((z, k) => {
      const zm = mal(1), c = yd.ort[z], b = new THREE.InstancedMesh(kare, zm, AZ * EL);
      zm.uniforms.uZ.value.set(c[0] / 300, c[1] / 300, c[2] / 300, 0);
      // öbekte ağaçlar altıgen dizilir
      const uye = k < 10 ? [[k, new THREE.Matrix4()]] : OBEK[k - 10].map((t, i) => { const a = i * 1.047 + r() * 0.5, d = i ? 0.31 + r() * 0.06 : 0.03, e = i ? 0.74 + r() * 0.24 : 0.97; return [t, new THREE.Matrix4().makeRotationY(i * 2.1).premultiply(t2.makeScale(e, e, e)).premultiply(t2.makeTranslation(Math.cos(a) * d, 0, Math.sin(a) * d))]; });
      for (let i = 0; i < AZ * EL; i++) {
        const id = k * AZ * EL + i, x = (id % GEN) * 2 + 1, y = Math.floor(id / GEN) * 2 + 1;
        b.setMatrixAt(i, t.makeTranslation(x, y, -5));
        for (const [n, m] of uye) yer[n].push(m.clone().premultiply(t.makeTranslation(0, -0.5, 0)).premultiply(t.makeRotationY((-(i % AZ) * PI2) / AZ)).premultiply(t.makeRotationX((Math.floor(i / AZ) * Math.PI) / 6)).premultiply(t.makeScale(1 / YARI, 1 / YARI, 1 / YARI)).premultiply(t.makeTranslation(x, y, 0)));
      }
      b.renderOrder = -1; b.frustumCulled = false;
      sc.add(b); at.push(b, zm);
    });
    bicim.forEach((g, k) => { const m = new THREE.InstancedMesh(g, agac, yer[k].length); yer[k].forEach((q, i) => m.setMatrixAt(i, q)); m.frustumCulled = false; sc.add(m); at.push(m); });
    const eski = rd.getRenderTarget();
    rd.setRenderTarget(rt); rd.render(sc, cam); rd.setRenderTarget(eski);
    for (const a of at) a.dispose();
    agac.dispose(); kare.dispose();
    return rt;
  }

  /* ---------- malzemeler. Örnek düzeni: a0 = [x, y, z, boy], a1 = [tür * 64 + dönüş (0..63) + sıra (0..1), renk çarpanı]; a1.x eksiyse seyrek yer (uzakta eksilmez) ---------- */
  const BAS = `
attribute vec4 a0; attribute vec4 a1; uniform float uTime; uniform sampler2D tCl; uniform vec2 cOff; uniform float cStr;
uniform vec3 uKam; uniform vec2 uGec; uniform vec4 uLod; uniform float uKar; varying vec3 vTon; varying vec3 vEk;
float tur, dn, srk;
void coz() { float k = floor(abs(a1.x)); tur = floor(k / 64.0); dn = (k - tur * 64.0) * 0.0981748; srk = fract(abs(a1.x)); }
vec3 don(vec3 p, float c, float s) { return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
float bulut(vec2 p) { return 1.0 - smoothstep(0.50, 0.72, texture2D(tCl, p * 0.0011 + cOff).r) * cStr; }
vec2 esin(vec3 p) { return vec2(0.008, 0.005) * (sin(uTime * 1.3 + p.x * 0.23 + p.z * 0.19) + 0.5 * sin(uTime * 2.9 + p.x * 0.61)); }
`, FBAS = `
varying vec3 vTon; varying vec3 vEk; uniform float uTer;
float serp(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 boya(vec3 c) { c = mix(c * vTon, vec3(0.62, 0.66, 0.72), vEk.y); return mix(c, vec3(dot(c, vec3(0.3))), uTer); }
`;
  // yaprak malzemesi: iki yüzü aynı ışığı alır, ışık yaprağın içinden biraz geçer; nor/kon: köşe hesabı, renk: doku okuması
  const yesil = (ad, un, o, bas, nor, kon, fbas, renk) => {
    const m = new THREE.MeshLambertMaterial(o);
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, un);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + BAS + bas).replace('#include <beginnormal_vertex>', nor).replace('#include <begin_vertex>', kon)
        .replace('#include <lights_lambert_vertex>', THREE.ShaderChunk.lights_lambert_vertex.replace(/saturate\( dotNL \)/g, 'saturate( dotNL * 0.8 + 0.2 )'));
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FBAS + fbas).replace('#include <map_fragment>', renk)
        .split('( gl_FrontFacing ) ? vLightFront : vLightBack').join('vLightFront').split('( gl_FrontFacing ) ? vIndirectFront : vIndirectBack').join('vIndirectFront')
        .replace('getShadowMask()', '( 0.4 + 0.6 * getShadowMask() )')
        .split('reflectedLight.indirectDiffuse += vIndirectFront;').join('reflectedLight.indirectDiffuse += vIndirectFront * 2.2;');
    };
    m.customProgramCacheKey = () => 'bitki-' + ad;
    return m;
  };
  const yakinMal = (un, doku) => yesil('yakin', un, { map: doku, alphaTest: 0.4, side: THREE.DoubleSide }, 'attribute vec3 aC;',
    'coz(); float c1 = cos(dn), s1 = sin(dn); vec3 objectNormal = don(normal, c1, s1);', `
vec3 transformed = don(position * vec3(0.9 + 0.2 * srk, 1.0, 0.9 + 0.2 * srk), c1, s1) * a0.w;
transformed.xz += esin(a0.xyz) * position.y * position.y * a0.w;
transformed += aC.z * 0.011 * sin(uTime * vec3(3.7, 4.3, 3.1) + (a0.xyz + transformed) * 2.1);
transformed += a0.xyz;
vTon = mix(vec3(1.0), a1.yzw, aC.y) * aC.x * bulut(a0.xz);
vEk = vec3(1.0 - smoothstep(uGec.y - 3.0, uGec.y, distance(uKam, a0.xyz + vec3(0.0, a0.w * 0.5, 0.0))), uKar * smoothstep(0.1, 0.8, objectNormal.y) * 0.8, 1.0);`, '', `
vec4 texelColor = mapTexelToLinear(texture2D(map, vUv));
diffuseColor = vec4(boya(texelColor.rgb), texelColor.a);
if (vEk.x < 1.0 && vEk.x <= serp(gl_FragCoord.xy)) discard;`);
  const GOZ = 'vec2 goz(float e, float a) { float i = tur * 8.0 + e * 2.0 + (e > 2.5 ? 0.0 : a); return vec2(mod(i, 16.0), floor(i / 16.0)); }\n';
  const uzakMal = (un, doku) => yesil('uzak', un, { map: doku, alphaTest: 0.42, shadowSide: THREE.DoubleSide }, GOZ + 'varying vec4 vQ; varying vec4 vO; varying float vAg;', `
coz();
vec3 orta = a0.xyz + vec3(0.0, a0.w * 0.5, 0.0), dk = uKam - orta; float uz = length(dk); dk /= uz;
float yak = smoothstep(uGec.x, uGec.y - 3.0, uz), u3 = uz / (uLod.x * 3.0), f = tur > 9.5 ? min(1.0, 1.0 / u3) : a1.x > 0.0 ? min(1.0, pow(uLod.x / uz, 1.5)) : 1.0, buy = min(1.0 / sqrt(f), 2.2);
float g = yak > 0.0 ? clamp((f * 1.12 - srk) / 0.12, 0.0, 1.0) * (1.0 - smoothstep(0.85, 1.0, uz / min(a0.w * uLod.y, uLod.w))) : 0.0;
if (tur > 9.5) g *= smoothstep(0.86, 0.98, u3); else if (a1.x > 0.0) g *= 1.0 - smoothstep(0.96, 1.08, u3);   // sık ormanda ağaçtan öbeğe geçiş
vec2 hz = dk.xz + vec2(0.0001, 0.0), k2 = position.xy; vec3 sag = normalize(vec3(hz.y, 0.0, -hz.x)), ust = cross(dk, sag);
orta.y = a0.y + a0.w * 0.5 * g; float R = 0.56 * a0.w * g;
vec3 kose = orta + sag * k2.x * R * buy * (0.9 + 0.2 * srk) + ust * k2.y * R * (0.65 + 0.35 * buy);
kose.xz += esin(a0.xyz) * (0.25 + 0.25 * k2.y) * a0.w * g;
vec3 objectNormal = normalize(sag * k2.x * 0.85 + ust * k2.y * 0.5 + dk * 0.45 + vec3(0.0, 0.42, 0.0));
float e = asin(clamp(dk.y, 0.0, 1.0)) * 1.9098593, e0 = min(floor(e), 2.0), a = mod(floor(dn * 5.0), 2.0);
vO = vec4(goz(e0, a), goz(e0 + 1.0, a));
vec3 yr = don(sag * k2.x + ust * k2.y, cos(dn), -sin(dn));                 // tepeden görünüş dünyaya göre sabit durur
vQ = vec4(k2, e0 > 1.5 ? vec2(yr.x, -yr.z) : k2) * 0.5 + 0.5;
vAg = smoothstep(0.12, 0.88, e - e0);
vTon = a1.yzw * bulut(a0.xz) * (a1.x > 0.0 ? 0.5 + 0.5 * smoothstep(-0.5, 0.7, k2.y + dk.y) : 1.0);   // sık ormanda alt dallar gölgede
vEk = vec3(1.0 - yak, uKar * smoothstep(-0.6, 0.9, k2.y + dk.y) * 0.75, 1.0 + 0.24 * clamp(log2(uLod.z * uz / (a0.w * buy)), 0.0, 5.0));`,
    'vec3 transformed = kose;', 'varying vec4 vQ; varying vec4 vO; varying float vAg;', `
if (serp(gl_FragCoord.xy) < vEk.x) discard;
vec4 q = clamp(vQ, 0.01, 0.99);
vec4 texelColor = mix(mapTexelToLinear(texture2D(map, (vO.xy + q.xy) * vec2(0.0625, 0.125))), mapTexelToLinear(texture2D(map, (vO.zw + q.zw) * vec2(0.0625, 0.125))), vAg);
diffuseColor = vec4(boya(texelColor.rgb), texelColor.a * vEk.z);`);
  // gölge: ağacın ışık yönünden görünen resmi, tacın biraz arkasına konmuş tek levha
  const golgeMal = (un, doku) => {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: doku, alphaTest: 0.5 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, un);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uIsik;' + BAS + GOZ).replace('#include <begin_vertex>', `
coz(); vec2 hz = uIsik.xz + vec2(0.0001, 0.0); vec3 sag = normalize(vec3(hz.y, 0.0, -hz.x)), ust = cross(uIsik, sag);
vec3 transformed = a0.xyz + vec3(0.0, a0.w * 0.5, 0.0) - uIsik * a0.w * 0.2 + (sag * position.x * (0.9 + 0.2 * srk) + ust * position.y) * 0.56 * a0.w;
vUv = (goz(floor(asin(clamp(uIsik.y, 0.0, 1.0)) * 1.9098593 + 0.5), mod(floor((atan(hz.x, hz.y) - dn) * 0.3183099 + 4.5), 2.0)) + position.xy * 0.49 + 0.5) * vec2(0.0625, 0.125);`);
    };
    m.customProgramCacheKey = () => 'bitki-golge';
    return m;
  };

  /* ---------- yol sınıfları: [yarı genişlik tek yönde, çift yönde (m), hız (m/sn), kilometrede araç, şerit sayısı tek yönde, çift yönde her yöne, lamba, ağaç sırası] ---------- */
  const YOL = {
    motorway: [6.6, 11, 27, 15, 3, 3, 1, 0], trunk: [5.4, 8.4, 20, 20, 3, 2, 1, 1], primary: [4.6, 6.6, 15, 18, 2, 2, 1, 1], secondary: [3.9, 4.7, 13, 13, 2, 1, 1, 1],
    tertiary: [3.5, 4.1, 10.5, 9, 1, 1, 1, 1], minor: [2.6, 3, 7.5, 3, 1, 1, 0, 0], service: [1.9, 2.2, 0, 0, 1, 1, 0, 0], busway: [3.4, 3.8, 0, 0, 1, 1, 0, 0],
    raceway: [4, 4, 0, 0, 1, 1, 0, 0], track: [1.7, 1.9, 0, 0, 1, 1, 0, 0], path: [1.1, 1.1, 0, 0, 1, 1, 0, 0], rail: [2.4, 2.4, 0, 0, 1, 1, 0, 0], pier: [2, 2, 0, 0, 1, 1, 0, 0],
    dere: [2.4, 2.4], irmak: [7, 7],
  };
  const yariGen = (y) => (y.alt === 'pedestrian' ? 2.6 : (YOL[y.sinif] || YOL.path)[y.tekYon || y.rampa ? 0 : 1]);
  // toprak örtüsü: 0 boş, 1 orman, 2 çim ve çayır, 3 park, 4 çalılık, 5 mezarlık, 6 tarla, 7 bağ, 8 meyve bahçesi, 9 ağaçsız (saha, kum, ray), 10 kaya, 11 konut, 12 okul, hastane, 13 su
  const ORTU = { wood: 1, grass: 2, cemetery: 5, farmland: 6, pitch: 9, track: 9, railway: 9, bus_station: 9, dam: 9, quarry: 9, sand: 9, beach: 9, playground: 3, rock: 10, ice: 10, residential: 11, suburb: 11, school: 12, hospital: 12, university: 12, college: 12, kindergarten: 12, library: 12 };
  const ALT = { park: 3, garden: 3, scrub: 4, shrubbery: 4, heath: 4, vineyard: 7, orchard: 8, plant_nursery: 8, allotments: 8 };
  const ortuKod = (o) => ALT[o.alt] || ORTU[o.tur] || 0;

  /* düzlemde aramalar: yol ve bina uzaklıkları (32 m kutular), 4 m aralıklı toprak örtüsü */
  function duzlem(w, G) {
    const I = w.I, X0 = I.x0, Z0 = I.z0, GX = (I.nx - 1) * I.adim, GZ = (I.nz - 1) * I.adim, K = 32, nx = Math.ceil(GX / K), nz = Math.ceil(GZ / K), k = [0, 0, 0, 0];
    const kutu = (x, z) => { const i = Math.floor((x - X0) / K), j = Math.floor((z - Z0) / K); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
    const dizinle = (n, sinir) => {                                                       // her kutuya değen nesnelerin listesi
      const bas = new Int32Array(nx * nz + 1);
      const gez = (f) => {
        for (let i = 0; i < n; i++) {
          sinir(i);
          const a = Math.max(0, Math.floor((k[0] - X0) / K)), b = Math.min(nx - 1, Math.floor((k[2] - X0) / K)), c = Math.max(0, Math.floor((k[1] - Z0) / K)), d = Math.min(nz - 1, Math.floor((k[3] - Z0) / K));
          for (let q = c; q <= d; q++) for (let p = a; p <= b; p++) f(q * nx + p, i);
        }
      };
      gez((c) => { bas[c + 1]++; });
      for (let c = 0; c < nx * nz; c++) bas[c + 1] += bas[c];
      const ic = new Int32Array(bas[nx * nz]), son = bas.slice();
      gez((c, i) => { ic[son[c]++] = i; });
      return { bas, ic };
    };
    // yollar ve dereler: parçalar. yol[i]: çizginin kendisi, yg: yarı genişliği
    const yol = G.yollar.filter((y) => y.sinif !== 'ferry' && !y.tunel).concat(G.dereler.map((d) => ({ sinif: d.tur === 'river' || d.tur === 'canal' ? 'irmak' : 'dere', alt: '', p: d.p })));
    const yg = Float32Array.from(yol, yariGen);
    let n = 0;
    for (const y of yol) n += y.p.length / 2 - 1;
    const sx = new Float32Array(n * 4), sy = new Int32Array(n), ss0 = new Float32Array(n);  // sx: ax, az, bx, bz; sy: yolun sırası; ss0: yol boyunca başladığı yer
    n = 0;
    yol.forEach((y, i) => { let s = 0; for (let j = 2; j < y.p.length; j += 2) { sx[n * 4] = y.p[j - 2]; sx[n * 4 + 1] = y.p[j - 1]; sx[n * 4 + 2] = y.p[j]; sx[n * 4 + 3] = y.p[j + 1]; sy[n] = i; ss0[n] = s; s += Math.hypot(y.p[j] - y.p[j - 2], y.p[j + 1] - y.p[j - 1]); n++; } });
    const YD = dizinle(n, (i) => { const q = i * 4, m = 16; k[0] = Math.min(sx[q], sx[q + 2]) - m; k[2] = Math.max(sx[q], sx[q + 2]) + m; k[1] = Math.min(sx[q + 1], sx[q + 3]) - m; k[3] = Math.max(sx[q + 1], sx[q + 3]) + m; });
    const BD = dizinle(G.yapilar.length, (i) => { const b = G.yapilar[i], m = b.r + 9; k[0] = b.x - m; k[2] = b.x + m; k[1] = b.z - m; k[3] = b.z + m; });
    const D = {
      X0, Z0, GX, GZ, yol, yg, sx, sy, ss0, YD, kutu, dizinle, k, nx, nz, K, yakinYol: -1,
      // en yakın yolun kenarına uzaklık (m); yolun içinde eksi. en: bakılan en uzak
      yolPay(x, z, en) {
        const c = kutu(x, z);
        let e = en || 12;
        D.yakinYol = -1;
        if (c < 0) return e;
        for (let i = YD.bas[c]; i < YD.bas[c + 1]; i++) {
          const s = YD.ic[i], q = s * 4, ax = sx[q], az = sx[q + 1], dx = sx[q + 2] - ax, dz = sx[q + 3] - az, g = yg[sy[s]];
          let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const u = x - ax - dx * t, v = z - az - dz * t, m = e + g;
          if (u * u + v * v < m * m) { e = Math.sqrt(u * u + v * v) - g; D.yakinYol = s; }
        }
        return e;
      },
      // en yakın bina duvarına uzaklık (en çok 8 m); binanın içinde eksi
      binaPay(x, z) {
        const c = kutu(x, z);
        let e = 64;
        if (c < 0) return 8;
        for (let i = BD.bas[c]; i < BD.bas[c + 1]; i++) {
          const b = G.yapilar[BD.ic[i]], ux = x - b.x, uz = z - b.z, m = b.r + 8;
          if (ux * ux + uz * uz > m * m) continue;
          let ic = false;
          for (const h of b.hal) for (let a = 0, n2 = h.length, j = n2 - 2; a < n2; j = a, a += 2) {
            const ax = h[j], az = h[j + 1], bx = h[a], bz = h[a + 1], dx = bx - ax, dz = bz - az;
            if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) ic = !ic;
            let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const u = x - ax - dx * t, v = z - az - dz * t, d2 = u * u + v * v;
            if (d2 < e) e = d2;
          }
          if (ic) return -Math.sqrt(e);
        }
        return Math.sqrt(e);
      },
      ortu(x, z) { const i = Math.floor((x - X0) / 4), j = Math.floor((z - Z0) / 4); return i < 0 || j < 0 || i >= ox || j >= oz ? 0 : O[j * ox + i]; },
    };
    // toprak örtüsü: önce geniş alanlar, sonra küçükler, en son su
    const ox = Math.ceil(GX / 4), oz = Math.ceil(GZ / 4), O = new Uint8Array(ox * oz);
    const doldur = (hal, kod, pay) => {
      const S = [];
      for (const h of hal) for (let a = 0, n2 = h.length, j = n2 - 2; a < n2; j = a, a += 2) {
        let x1 = (h[j] - X0) / 4, z1 = (h[j + 1] - Z0) / 4, x2 = (h[a] - X0) / 4, z2 = (h[a + 1] - Z0) / 4;
        if (z1 > z2) { let t = x1; x1 = x2; x2 = t; t = z1; z1 = z2; z2 = t; }
        for (let r = Math.max(0, Math.ceil(z1 - 0.5)); r < Math.min(oz, z2 - 0.5); r++) (S[r] || (S[r] = [])).push(x1 + ((x2 - x1) * (r + 0.5 - z1)) / (z2 - z1));
      }
      for (const r in S) { const L = S[r].sort((a, b) => a - b); for (let i = 0; i + 1 < L.length; i += 2) for (let c = Math.max(0, Math.ceil(L[i] - 0.5 - pay)); c < Math.min(ox, L[i + 1] - 0.5 + pay); c++) O[r * ox + c] = kod; }
      if (pay) for (const h of hal) for (let a = 0; a < h.length; a += 2) {                // kıyı boyunca bir göz pay
        const b = (a + 2) % h.length, uz = Math.hypot(h[b] - h[a], h[b + 1] - h[a + 1]), m = Math.ceil(uz / 3);
        for (let i = 0; i < m; i++) { const c = Math.floor((h[a] + ((h[b] - h[a]) * i) / m - X0) / 4), r = Math.floor((h[a + 1] + ((h[b + 1] - h[a + 1]) * i) / m - Z0) / 4); if (c >= 0 && r >= 0 && c < ox && r < oz) O[r * ox + c] = kod; }
      }
    };
    const alan = (h) => { let a = 0; for (let i = 0, n2 = h.length, j = n2 - 2; i < n2; j = i, i += 2) a += h[j] * h[i + 1] - h[i] * h[j + 1]; return Math.abs(a); };
    G.ortu.map((o) => [o, ortuKod(o), alan(o.hal[0])]).filter((o) => o[1]).sort((a, b) => (b[1] === 11) - (a[1] === 11) || b[2] - a[2]).forEach((o) => doldur(o[0].hal, o[1], 0));
    for (const s of G.sular) doldur(s.hal, 13, 1);
    return D;
  }

  /* ---------- iklim: denizlere uzaklık, enlem, yükseklik → hangi ağaçlar ---------- */
  const KIYI = [                                                                         // kıyı çizgileri [boylam, enlem]: Karadeniz, Marmara, Ege, Akdeniz
    [28, 41.95, 28.1, 41.6, 28.7, 41.35, 29.1, 41.22, 29.6, 41.18, 30.7, 41.12, 31.4, 41.29, 31.8, 41.46, 32.4, 41.75, 33.8, 41.98, 35.1, 42.02, 36, 41.73, 36.3, 41.3, 37.3, 41.13, 37.9, 40.99, 38.4, 40.92, 39.7, 41, 40.5, 41.03, 41.4, 41.41, 41.6, 41.55],
    [26.2, 40.05, 26.4, 40.15, 26.7, 40.41, 27.5, 40.97, 28.2, 41.07, 29, 41, 29.9, 40.76, 29.3, 40.66, 29.1, 40.4, 28, 40.35, 27.3, 40.4, 26.7, 40.41],
    [26, 40, 26.1, 39.5, 26.7, 39.55, 26.8, 39.2, 26.9, 38.9, 26.75, 38.67, 27.15, 38.43, 26.35, 38.3, 26.8, 38.1, 27.26, 37.86, 27.3, 37.37, 27.3, 37, 28.2, 37, 27.7, 36.73, 28.27, 36.8],
    [28.27, 36.8, 28.7, 36.75, 29.1, 36.63, 29.2, 36.3, 29.7, 36.18, 30.3, 36.28, 30.5, 36.75, 30.7, 36.87, 31.4, 36.75, 32, 36.54, 32.8, 36.05, 34, 36.3, 34.6, 36.79, 35.4, 36.56, 35.8, 36.8, 36.17, 36.6, 35.85, 36.25, 35.95, 35.95],
  ];
  function iklim(lat, lon) {
    const kx = 111.32 * Math.cos(lat * U.DEG), km = KIYI.map((L) => {
      let e = 1e9;
      for (let i = 0; i + 3 < L.length; i += 2) {
        const ax = (L[i] - lon) * kx, az = (L[i + 1] - lat) * 111.32, dx = (L[i + 2] - L[i]) * kx, dz = (L[i + 3] - L[i + 1]) * 111.32, t = clamp(-(ax * dx + az * dz) / (dx * dx + dz * dz), 0, 1);
        e = Math.min(e, Math.hypot(ax + dx * t, az + dz * t));
      }
      return e;
    });
    const guney = Math.min(km[2], km[3]), kuzey = Math.min(km[0], km[1] * 1.6);
    const tip = kuzey < 75 && kuzey < guney * 0.8 ? 'kuzey' : guney < 95 ? 'guney' : 'ic';
    return { tip, kiyi: Math.min(...km), dogu: lon > 37, guney };
  }
  // seçim torbaları: [tür, ağırlık, …]
  const torba = (ik, kent) => {
    const g = ik.tip === 'guney', k = ik.tip === 'kuzey', palm = ik.kiyi < 9 && ik.guney < 12 && kent > 0.3;
    return {
      orman: g ? [2, 80, 4, 5, 6, 6, 9, 9] : k ? (ik.dogu ? [3, 62, 9, 38] : [9, 62, 3, 22, 2, 16]) : [2, 62, 9, 38],
      park: g ? [0, 34, 1, 22, 2, 28, 4, 6, 6, 5, 7, palm ? 9 : 0] : k ? [0, 44, 1, 26, 3, 16, 9, 10, 2, 4] : [0, 28, 1, 28, 2, 24, 5, 12, 3, 8],
      cadde: g ? [0, 40, 1, 40, 2, 10, 7, palm ? 16 : 0] : k ? [0, 55, 1, 45] : [1, 56, 0, 30, 5, 14],
      bahce: g ? [1, 45, 6, 22, 0, 18, 2, 8, 4, 5, 7, palm ? 4 : 0] : k ? [1, 60, 0, 28, 3, 12] : [1, 62, 5, 20, 0, 18],
      mezar: g ? [4, 62, 2, 24, 0, 14] : k ? [3, 34, 0, 40, 4, 26] : [2, 44, 1, 26, 4, 30],
      kir: g ? [2, 30, 6, 38, 1, 22, 4, 10] : k ? [9, 50, 3, 30, 1, 20] : [1, 58, 5, 26, 2, 16],
      kenar: g ? [1, 40, 5, 20, 4, 18, 2, 22] : k ? [9, 45, 1, 35, 5, 20] : [5, 64, 1, 36],
      cali: g ? 0.6 : k ? 0.4 : 0.32,
    };
  };
  const sec = (L, r) => { let t = 0; for (let i = 1; i < L.length; i += 2) t += L[i]; t *= r; for (let i = 0; i < L.length; i += 2) if ((t -= L[i + 1]) < 0) return L[i]; return L[0]; };

  /* ---------- uydu görüntüsünde ağaç arama (parça başına 256 x 256 piksel): koyu, yeşilimsi, çevresinden koyu lekeler ---------- */
  const N2 = 256;
  let kat = null;
  function bulanik(s, d, r) {                                                             // kutu bulanıklığı
    const t = kat[9], n = N2, k = 1 / (2 * r + 1);
    for (let y = 0; y < n; y++) { const o = y * n; let a = s[o] * (r + 1); for (let x = 0; x < r; x++) a += s[o + x]; for (let x = 0; x < n; x++) { a += s[o + Math.min(n - 1, x + r)] - s[o + Math.max(0, x - r - 1)]; t[o + x] = a * k; } }
    const c = kat[10];
    for (let x = 0; x < n; x++) { let a = t[x] * (r + 1); for (let y = 0; y < r; y++) a += t[y * n + x]; c[x] = a; }
    for (let y = 0; y < n; y++) { const o = y * n, a = Math.min(n - 1, y + r) * n, b = Math.max(0, y - r - 1) * n; for (let x = 0; x < n; x++) d[o + x] = (c[x] += t[a + x] - t[b + x]) * k; }
  }
  // parçayı adım adım inceler (her adım ≈ 1 ms); sonuç: yes (ağaç olasılığı), cim (yeşillik), tepe (hücre hücre ağaç yerleri [x, z, güç])
  function* uyduBak(Q, D, HB, Kp) {
    if (!kat) { kat = Array.from({ length: 11 }, () => new Float32Array(N2 * N2)); kat.cv = UG.tex.canvas(N2, N2); kat.g = kat.cv.getContext('2d', { willReadFrequently: true }); }
    const [l, E, C, V, L, l1, E3, s, sb] = kat, n = N2 * N2, hl = new Uint32Array(256), he = new Uint32Array(256), p = Q.p, adim = p.boy / N2;
    kat.g.drawImage(p.uydu.value.image, 0, 0, N2, N2);
    yield;
    const d = kat.g.getImageData(0, 0, N2, N2).data;
    Kp.boya(p, d);
    for (let i = 0, q = 0; i < n; i++, q += 4) { const r = d[q], g = d[q + 1], b = d[q + 2], t = r + g + b + 30; l[i] = 0.3 * r + 0.59 * g + 0.11 * b; E[i] = (2 * g - r - b) / t; C[i] = (g - b) / t; hl[l[i] | 0]++; }
    yield;
    let e = 255, m = 0;                                                                  // görüntünün renk kayması: aydınlık yerlerin yeşilliğinin ortancası
    while (e > 0 && (m += hl[e]) < n * 0.3) e--;
    for (let i = 0; i < n; i++) if (l[i] >= e) he[clamp(((E[i] + 0.25) * 512) | 0, 0, 255)]++;
    let E0 = 0, u = 0;
    while (E0 < 255 && (u += he[E0]) < m / 2) E0++;
    E0 = clamp(E0 / 512 - 0.25, -0.09, 0.01);
    bulanik(E, V, 3); yield;
    bulanik(l, L, 6); yield;
    bulanik(l, l1, 1); bulanik(E, E3, 1); yield;
    bulanik(C, C, 1); yield;
    for (let y = 0, i = 0; y < N2; y++) for (let x = 0; x < N2; x++, i++) {
      const o = D.ortu(p.x0 + (x + 0.5) * adim, p.z0 + (y + 0.5) * adim), yk = o === 13 || o === 9 ? 0 : o === 1 || o === 3 || o === 5 || o === 8 || o === 2 ? 1 : 0.5, a = 0.5 * (l1[i] + l[i]);
      if (!yk) { s[i] = 0; continue; }
      let k = Math.max(ss(5, 24, L[i] - a) * (yk === 1 ? ss(-0.015, 0.035, V[i] - E0) : ss(0.03, 0.085, V[i] - E0)) * ss(94, 62, a), ss(0.045, 0.1, E3[i] - E0) * ss(74, 50, a)) * ss(-0.005, 0.03, C[i]);
      if (o === 1) k = Math.max(k, 0.7 * ss(108, 72, a));                                 // orman çizgisinin içinde koyu olan her yer ağaçtır
      s[i] = k;
    }
    yield;
    bulanik(s, sb, 1); yield;
    const yes = new Uint8Array(n), cim = new Uint8Array(n), kova = Array.from({ length: 15 }, () => []), dolu = new Uint8Array(n), T = Array.from({ length: HB * HB }, () => []);
    for (let i = 0; i < n; i++) { const v = 0.55 * s[i] + 0.45 * sb[i]; yes[i] = v * 255; cim[i] = clamp((E3[i] - E0) * 1900, 0, 255) * ss(28, 48, l[i]); if (v > 0.3) kova[Math.min(14, ((v - 0.3) * 20) | 0)].push(i); }
    yield;
    for (let k = 14; k >= 0; k--) for (const i of kova[k]) {                              // güçlüden zayıfa; seçilenin iki piksel çevresi kapanır
      if (dolu[i]) continue;
      const x = i % N2, y = (i / N2) | 0;
      for (let b = Math.max(0, y - 2); b <= Math.min(N2 - 1, y + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(N2 - 1, x + 2); a++) dolu[b * N2 + a] = 1;
      T[Math.floor((y / N2) * HB) * HB + Math.floor((x / N2) * HB)].push(p.x0 + (x + 0.5) * adim, p.z0 + (y + 0.5) * adim, yes[i] / 255);
    }
    Q.yes = yes; Q.cim = cim; Q.tepe = T; Q.d = 2;
  }

  /* ---------- ağaçlar ---------- */
  const SIRA = [1, 6, 3, 5, 0, 7, 4, 8, 2];                                              // öbeklerin eksilme sırası: kalanlar hücreye eşit dağılsın
  function agaclar(w, G, D, Kp, un) {
    const I = w.I, HB = 10, B = w.parcalar[0].boy / HB, nx = I.kx * HB, nz = I.kz * HB, H = new Array(nx * nz).fill(null);
    const ik = iklim(G.lat, G.lon), S = torba(ik, G.kent), ormanT = S.orman.slice().reverse().reduce((a, v, i, d) => (i % 2 ? a : a.concat(d[i + 1], v)), []), PR = w.parcalar.map((p) => ({ p, d: 0, yes: null, cim: null, tepe: null }));
    const rd = w.renderer, yd = yaprakDoku(w.quality === 'dusuk' ? 128 : 256), bicim = TUR.map((_, i) => agacBicim(i)), GP = w.quality === 'dusuk' ? 64 : 128, atlas = uzakDoku(rd, bicim, yd, GP);
    const V = UG.WORLD.VEG;
    Object.assign(un, { uTime: V.uTime, tCl: V.tCl, cOff: V.cOff, cStr: V.cStr, uKar: UG.YUZEY.uKar, uTer: { value: 0 }, uGec: { value: new THREE.Vector2() }, uLod: { value: new THREE.Vector4() }, uIsik: { value: new THREE.Vector3(0, 1, 0) } });
    const ayar = { dusuk: [36, 70, 70, 700, 8000], orta: [58, 105, 100, 1250, 24000], yuksek: [74, 150, 130, 1600, 34000] };   // [yakın biçim uzaklığı, seyrelme başı, boyun kaç katına dek görünür, en uzak, en çok]
    let A = ayar.orta, halka = [];

    // örnek tamponu: iki dörtlü iç içe
    const tampon = (g, adet) => { const b = new THREE.InstancedInterleavedBuffer(new Float32Array(adet * 8), 8); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a0', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('a1', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = 0; return b; };
    const yukle = (b, n) => { b.updateRange.offset = 0; b.updateRange.count = n * 8; b.needsUpdate = true; };
    const ekleSahne = (g, m, ad) => { const o = new THREE.Mesh(g, m); o.name = 'bitki-' + ad; o.frustumCulled = false; o.matrixAutoUpdate = false; w.scene.add(o); return o; };
    const YK = 320, ym = yakinMal(un, yd.doku), um = uzakMal(un, atlas.texture), gm = golgeMal(un, atlas.texture);
    const yakin = bicim.map((g, i) => { const b = tampon(g, YK), o = ekleSahne(g, ym, 'yakin' + i); o.receiveShadow = true; o.visible = false; return { o, g, b, n: 0 }; });
    const kare = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    const ug = kare(), ub = tampon(ug, ayar.yuksek[4]), uzak = ekleSahne(ug, um, 'uzak');
    const gg = kare(), golge = ekleSahne(gg, um, 'golge');                                // yalnız gölge haritasına çizilir
    gg.setAttribute('a0', ug.attributes.a0); gg.setAttribute('a1', ug.attributes.a1); gg.instanceCount = 0;
    let golgeN = 0;
    golge.castShadow = true; golge.customDepthMaterial = gm;
    golge.onBeforeRender = () => { gg.instanceCount = 0; }; golge.onAfterRender = () => { gg.instanceCount = golgeN; };
    w.vegMats.push(ym, um);

    /* bir hücrenin ağaçları: önce uydudaki lekeler, sonra örtüye göre ekim */
    const X = new Float32Array(200), Z = new Float32Array(200), Y = new Float32Array(200), Bo = new Float32Array(200), Ti = new Uint8Array(200), damga = new Int32Array(D.sy.length).fill(-1), rn = [0, 0, 0];
    const deger = (Q, dizi, x, z) => { const i = clamp((((x - Q.p.x0) / Q.p.boy) * N2) | 0, 0, N2 - 1), j = clamp((((z - Q.p.z0) / Q.p.boy) * N2) | 0, 0, N2 - 1); return Q[dizi][j * N2 + i]; };
    function uret(q) {
      const ci = q % nx, cj = (q / nx) | 0, x0 = D.X0 + ci * B, z0 = D.Z0 + cj * B, Q = PR[((cj / HB) | 0) * I.kx + ((ci / HB) | 0)], uy = Q.d === 2, r = U.rng(Math.imul(I.ax * HB + ci, 73856093) ^ Math.imul(I.ay * HB + cj, 19349663));
      let n = 0;
      const koy = (x, z, tip, h, pay, ara) => {
        if (n >= 200 || x < x0 || z < z0 || x >= x0 + B || z >= z0 + B || x * x + z * z < 110) return false;
        let e = D.yolPay(x, z, 4);
        if (e < pay && uy && pay - e < 3.2 && D.yakinYol >= 0) {                          // uydudaki ağaç yolun kıyısına düşmüş: kaldırıma çek
          const s = D.yakinYol * 4, a = D.sx, dx = a[s + 2] - a[s], dz = a[s + 3] - a[s + 1], u = Math.hypot(dx, dz) || 1, yn = (x - a[s]) * -dz + (z - a[s + 1]) * dx > 0 ? 1 : -1, m = pay - e + 0.1;
          x -= (dz / u) * yn * m; z += (dx / u) * yn * m; e = D.yolPay(x, z, 4);
          if (x < x0 || z < z0 || x >= x0 + B || z >= z0 + B) return false;
        }
        const o = D.ortu(x, z), T = TUR[tip];
        if (e < pay || o === 13 || o === 9 || (o === 10 && tip !== 8) || Kp.kapali(x, z, 2.5) || !w._clear(x, z, 1.5)) return false;
        const y = w.heightAt(x, z), rk = w.taban + y, b = D.binaPay(x, z);
        if (rk > 1900 || (rk > 1700 && r() < (rk - 1700) / 220) || b < 0.9) return false;
        if (b < 7.9) h = Math.min(h, (b + 1) / T.r);                                      // taç duvarın içine girmesin
        if (h < T.h[0] * 0.5) return false;
        for (let i = 0; i < n; i++) if ((X[i] - x) * (X[i] - x) + (Z[i] - z) * (Z[i] - z) < ara * ara) return false;
        const eg = Math.max(Math.abs(w.heightAt(x + 1, z) - w.heightAt(x - 1, z)), Math.abs(w.heightAt(x, z + 1) - w.heightAt(x, z - 1))) / 2;
        if (eg > 1.5 && r() < 0.7) return false;                                          // sarp kaya
        X[n] = x; Z[n] = z; Y[n] = y - 0.08 - Math.min(0.5, eg * 0.3); Bo[n] = h; Ti[n++] = tip;
        return true;
      };
      const boyu = (t, k) => { const h = TUR[t].h; return lerp(h[0], h[1], r()) * (k || 1); }, kentK = G.kent > 0.5 ? 0.86 : 1;
      const izgara = (m, fn) => { for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) { const x = x0 + ((a + 0.5 + (r() - 0.5) * 0.84) * B) / m, z = z0 + ((b + 0.5 + (r() - 0.5) * 0.84) * B) / m; fn(x, z, D.ortu(x, z), r()); } };
      const m0 = S.orman[0] === 2 ? 7 : 8;
      let orman = 0;
      if (uy) {
        const L = Q.tepe[(cj % HB) * HB + (ci % HB)];
        for (let i = 0; i < L.length; i += 3) {
          const o = D.ortu(L[i], L[i + 1]);
          if (o === 1) continue;
          const t = sec(o === 5 ? S.mezar : o === 3 || o === 12 ? S.park : o === 6 || o === 0 || o === 4 ? S.kir : D.yolPay(L[i], L[i + 1], 3) < 2.4 ? S.cadde : S.bahce, r());
          koy(L[i] + (r() - 0.5) * 1.4, L[i + 1] + (r() - 0.5) * 1.4, t, Math.min(12, boyu(t, kentK) * lerp(0.82, 1.14, L[i + 2])), 0.75, 2.6);
        }
      }
      izgara(m0, (x, z, o, k) => {                                                        // orman: sık; uydu varsa açıklıklar boş kalır
        if (o !== 1 || (uy ? deger(Q, 'yes', x, z) < 40 : U.vnoise(x * 0.02, z * 0.02, 5) < 0.16)) return;
        const t = sec(U.vnoise(x * 0.012, z * 0.012, 9) + (k - 0.5) * 0.5 > 0.5 ? S.orman : ormanT, k);
        if (koy(x, z, t, boyu(t), 1.2, 0)) orman++;
      });
      if (!uy) {
        izgara(5, (x, z, o, k) => {
          const kume = U.vnoise(x * 0.045, z * 0.045, 21);
          const L = o === 3 ? (k < 0.25 + kume * 0.6 ? S.park : 0) : o === 5 ? (k < 0.62 ? S.mezar : 0) : o === 12 ? (k < 0.24 ? S.park : 0) : o === 2 ? (k < 0.05 ? S.kir : 0) : o === 4 ? (k < 0.09 ? S.kir : 0) : o === 0 ? (k < (G.kent > 0.5 ? 0.02 : 0.035) ? S.kir : 0) : 0;
          if (L) { const t = sec(L, r()); koy(x, z, t, boyu(t, kentK), 1, 2.8); }
        });
        izgara(8, (x, z, o, k) => { if (o === 8 && k < 0.9) koy(x0 + (Math.floor(((x - x0) / B) * 8) + 0.5) * B / 8, z0 + (Math.floor(((z - z0) / B) * 8) + 0.5) * B / 8, S.bahce[2] === 6 && k < 0.4 ? 6 : 1, 3.4 + r() * 1.6, 1.5, 2.5); });
        for (let i = 0; i < 9; i++) {                                                     // ev bahçeleri
          const x = x0 + r() * B, z = z0 + r() * B, k = r(), t = sec(S.bahce, r()), o = D.ortu(x, z);
          if (o === 6 || o === 7 || o === 1 || k > (G.kent > 0.5 ? 0.55 : 0.9)) continue;
          const b = D.binaPay(x, z);
          if (b > 1.6 && b < 7.9) koy(x, z, t, boyu(t, 0.85), 1.1, 3.6);
        }
        for (let i = 0; i < 14; i++) {                                                    // tarla sınırları
          const x = x0 + r() * B, z = z0 + r() * B, k = r(), t = sec(S.kenar, r()), o = D.ortu(x, z), f = (a) => a === 6 || a === 7;
          if (k < 0.5 && (f(D.ortu(x + 5, z)) !== f(o) || f(D.ortu(x - 5, z)) !== f(o) || f(D.ortu(x, z + 5)) !== f(o) || f(D.ortu(x, z - 5)) !== f(o))) koy(x, z, t, boyu(t, 0.9), 1.2, 3);
        }
      }
      // yol boyu sıralar (kentte) ve dere kıyıları
      for (let a = Math.floor((x0 - D.X0) / D.K); a <= Math.min(D.nx - 1, Math.floor((x0 + B - D.X0) / D.K)); a++) for (let b = Math.floor((z0 - D.Z0) / D.K); b <= Math.min(D.nz - 1, Math.floor((z0 + B - D.Z0) / D.K)); b++) {
        const c = b * D.nx + a;
        for (let i = D.YD.bas[c]; i < D.YD.bas[c + 1]; i++) {
          const s = D.YD.ic[i], y = D.yol[D.sy[s]], q4 = s * 4, g = D.yg[D.sy[s]], dere = y.sinif === 'dere' || y.sinif === 'irmak';
          if (damga[s] === q || y.kopru || !(dere ? !uy : YOL[y.sinif] && YOL[y.sinif][7] && G.kent > 0.35)) continue;
          damga[s] = q;
          const ax = D.sx[q4], az = D.sx[q4 + 1], dx = D.sx[q4 + 2] - ax, dz = D.sx[q4 + 3] - az, uz = Math.hypot(dx, dz) || 1, sp = dere ? 7 : 9.5;
          for (let m = Math.ceil(D.ss0[s] / sp) * sp; m < D.ss0[s] + uz; m += sp) for (const yn of [-1, 1]) {
            const t = (m - D.ss0[s]) / uz, of = g + (dere ? 1 + r() * 4 : 1.35), x = ax + dx * t - (dz / uz) * of * yn, z = az + dz * t + (dx / uz) * of * yn, k = r(), tp = sec(dere ? S.kenar : S.cadde, ((D.sy[s] * 0.37) % 1) * 0.75 + r() * 0.25), h = boyu(tp, dere ? 1 : 0.78);
            if (dere ? k < 0.42 : k < 0.86 && (!uy || deger(Q, 'yes', clamp(x, x0, x0 + B), clamp(z, z0, z0 + B)) > 34)) koy(x, z, tp, h, 0.95, 4.4);
          }
        }
      }
      const agac = n;
      // çalılar: kuru yamaç, bağ, park kıyısı; yalnız yakında çizilir
      izgara(6, (x, z, o, k) => {
        const kume = U.vnoise(x * 0.05, z * 0.05, 33), o2 = o === 1 ? 0.22 : o === 4 ? 0.7 : o === 10 ? 0.16 : o === 2 || o === 0 ? S.cali * (G.kent > 0.5 ? 0.25 : 0.7) : o === 3 ? 0.2 : o === 7 ? 0.85 : 0;
        if (k < o2 * (o === 7 ? 1 : 0.35 + kume * 1.3) && (!uy || o === 1 || deger(Q, 'cim', x, z) > 46)) koy(x, z, 8, o === 7 ? 0.9 + r() * 0.3 : boyu(8), 0.8, 1.6);
      });
      // paketle: sıra gelişigüzel (uzakta sondan başlayarak eksilir), renk çarpanı türe ve uydudaki renge göre
      const paket = (bas, son, sik) => {
        const m = son - bas, v = new Float32Array(m * 8), sira = Array.from({ length: m }, (_, i) => [r(), bas + i]).sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < m; i++) {
          const k = sira[i][1], c = 0.84 + r() * 0.32, s = (r() - 0.5) * 0.16, o = i * 8, K = TUR[Ti[k]].k;
          let kr = c * (1 + s) * K[0], kg = c * K[1], kb = c * (1 - s * 0.6) * K[2];
          if (w.renk(X[k], Z[k], rn) && rn[1] > 12) { const a = clamp(Math.sqrt((rn[0] + rn[1] + rn[2]) / 205), 0.78, 1.22); kr *= a * clamp(rn[0] / rn[1] / 0.86, 0.86, 1.18); kg *= a; kb *= a * clamp(rn[2] / rn[1] / 0.74, 0.84, 1.2); }
          v[o] = X[k]; v[o + 1] = Y[k]; v[o + 2] = Z[k]; v[o + 3] = Bo[k];
          v[o + 4] = (Ti[k] * 64 + Math.floor(r() * 64) + Math.min(0.99, i / Math.max(m, 40))) * (sik ? 1 : -1); v[o + 5] = kr; v[o + 6] = kg; v[o + 7] = kb;
        }
        return v;
      };
      const h = { n: agac, sik: orman > 20, v: null, m: n - agac, c: null, on: 0, o: null, ust: -1e9, eski: false };
      for (let i = 0; i < n; i++) h.ust = Math.max(h.ust, Y[i] + Bo[i]);
      h.v = paket(0, agac, h.sik); h.c = paket(agac, n, false);
      if (h.sik) {                                                                        // uzak öbekler: hücrenin 3 x 3 bölmesinden dolu olanlara birer tane
        const L = [];
        for (let a = 0; a < 9; a++) {
          let say = 0, en = -1, g = 0;
          for (let i = 0; i < agac; i++) if (Math.floor(((X[i] - x0) / B) * 3) + 3 * Math.floor(((Z[i] - z0) / B) * 3) === a) { say++; g += Ti[i] === 3 ? 1 : Ti[i] === 2 ? 100 : 0; if (en < 0 || Bo[i] > Bo[en]) en = i; }
          if (say > 2) L.push([en, g >= say * 50 ? 12 : g % 100 > say * 0.4 ? 10 : 11, SIRA[a] + ((ci + cj) & 1) * 0.5]);
        }
        L.sort((a, b) => a[2] - b[2]);
        const v = (h.o = new Float32Array(L.length * 8));
        h.on = L.length;
        L.forEach(([k, t], i) => { const c = 0.85 + r() * 0.2; v.set([X[k], Y[k] - 0.6, Z[k], Bo[k], t * 64 + Math.floor(r() * 64) + i / 10, c, c, c], i * 8); });
      }
      H[q] = h;
      return h;
    }
    const no = (x, z) => { const i = Math.floor((x - D.X0) / B), j = Math.floor((z - D.Z0) / B); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
    // hücreyi hemen iste (görev kurarken); uydusu incelenmemişse önce onu bitir
    const iste = (q) => { if (H[q] && !H[q].eski) return H[q]; const Q = PR[((((q / nx) | 0) / HB) | 0) * I.kx + (((q % nx) / HB) | 0)]; uyduYokla(Q); if (Q.d === 1) { const g = Q.is || uyduBak(Q, D, HB, Kp); if (is && is !== Q) { is.is = null; is = null; } while (!g.next().done); Q.is = null; if (is === Q) is = null; } yeni = true; return uret(q); };
    const uyduYokla = (Q) => { if (Q.d === 0 && Q.p.uyduVar.value > 0 && Q.p.uydu.value && Q.p.uydu.value.image) { Q.d = 1; return true; } return false; };

    /* kamera ilerledikçe eksik hücreleri üretir; ms: bu karede harcanabilecek süre */
    let is = null, imlec = 0, mI = -1, yeni = false, yokla = 0;
    function calis(cx, cz, ms) {
      const t0 = performance.now();
      const ci = Math.floor((cx - D.X0) / B), cj = Math.floor((cz - D.Z0) / B), merkez = cj * 100003 + ci;
      if (merkez !== mI) { mI = merkez; imlec = 0; }
      while (performance.now() - t0 < ms) {
        if (is) { if (is.is.next().done) { const Q = is; is.is = null; is = null; for (let a = 0; a < HB; a++) for (let b = 0; b < HB; b++) { const h = H[(Q.p.kz * HB + a) * nx + Q.p.kx * HB + b]; if (h) h.eski = true; } imlec = 0; if (AG.tazelendi) AG.tazelendi(Q.p); } continue; }
        if (imlec >= halka.length) return false;
        const o = halka[imlec], i = ci + o.i, j = cj + o.j;
        if (i < 0 || j < 0 || i >= nx || j >= nz) { imlec++; continue; }
        const q = j * nx + i, h = H[q], Q = PR[((j / HB) | 0) * I.kx + ((i / HB) | 0)];
        if (Q.d === 1) { is = Q; Q.is = uyduBak(Q, D, HB, Kp); continue; }
        if (!h || h.eski) { uret(q); yeni = true; }
        imlec++;
      }
      return true;
    }
    // uzaktaki ağaçların tek tamponu: yakından uzağa, sık ormanda uzaklaştıkça seyrelerek; birkaç kareye bölünür, bitince ekrana geçer
    function* uzakKur(cx, cz) {
      const a = ub.array, L = halka, ci = Math.floor((cx - D.X0) / B), cj = Math.floor((cz - D.Z0) / B);
      let n = 0, gn = 0;
      for (let t = 0; t < L.length; t++) {
        const o = L[t], i = ci + o.i, j = cj + o.j;
        if (t % 260 === 259) yield;
        if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
        const h = H[j * nx + i];
        if (!h) continue;
        const ekle = (v, m) => { m = Math.min(m, A[4] - n) * 8; const b = n * 8; for (let k = 0; k < m; k++) a[b + k] = v[k]; n += m / 8; };
        if (!h.sik) ekle(h.v, h.n); else { if (o.d < A[1] * 3.3 + 60) ekle(h.v, Math.min(h.n, Math.ceil(o.f * Math.max(h.n, 40)))); if (o.d > A[1] * 2.6 - 60) ekle(h.o, Math.min(h.on, Math.ceil(o.f2 * 10))); }
        if (o.d < 190) ekle(h.c, h.m);
        if (o.d < 135) gn = n;
      }
      ug.instanceCount = n; gg.instanceCount = golgeN = gn; yukle(ub, n);
    }
    function yakinKur(cx, cy, cz) {
      const R = A[0] + 5, ci0 = Math.floor((cx - R - D.X0) / B), ci1 = Math.floor((cx + R - D.X0) / B), cj0 = Math.floor((cz - R - D.Z0) / B), cj1 = Math.floor((cz + R - D.Z0) / B);
      for (const y of yakin) y.n = 0;
      for (let j = Math.max(0, cj0); j <= Math.min(nz - 1, cj1); j++) for (let i = Math.max(0, ci0); i <= Math.min(nx - 1, ci1); i++) {
        const h = H[j * nx + i];
        if (h) for (let s = 0; s < 2; s++) {
          const v = s ? h.c : h.v;
          for (let k = 0; k < v.length; k += 8) {
            const dx = v[k] - cx, dy = v[k + 1] + v[k + 3] * 0.5 - cy, dz = v[k + 2] - cz;
            if (dx * dx + dy * dy + dz * dz > R * R) continue;
            const y = yakin[(Math.abs(v[k + 4]) / 64) | 0];
            if (y.n >= YK) continue;
            const a = y.b.array, b = y.n++ * 8;
            for (let e = 0; e < 8; e++) a[b + e] = v[k + e];
          }
        }
      }
      for (const y of yakin) { y.o.visible = y.n > 0; y.g.instanceCount = y.n; if (y.n) yukle(y.b, y.n); }
    }
    const sonU = new THREE.Vector3(1e9, 0, 0), sonY = new THREE.Vector3(1e9, 0, 0), taze = new THREE.Vector3(1e9, 0, 0);
    let sayac = 0, uk = null;
    // çevredeki ağaçlara bakan ortak dolaşma: fn(dizi, sıra) → true dur
    const cevre = (x, z, r, fn) => { for (let j = Math.floor((z - r - D.Z0) / B); j <= Math.floor((z + r - D.Z0) / B); j++) for (let i = Math.floor((x - r - D.X0) / B); i <= Math.floor((x + r - D.X0) / B); i++) { if (i < 0 || j < 0 || i >= nx || j >= nz) continue; const h = H[j * nx + i]; if (h && fn(h.v, h)) return true; } return false; };
    const tacR = (t, y) => { const T = TUR[t]; if (y > 1 || y < -0.05) return 0; if (y < T.t) return 0.022; if (T.b === 1) return T.r * (1 - (y - T.t) / (1 - T.t)) * 0.9 + 0.01; const e = (2 * y - 1 - T.t) / (1 - T.t); return T.r * 0.88 * Math.sqrt(Math.max(0, 1 - (T.b === 2 ? e * e * e * e : e * e))); };
    const AG = {
      un, PR, deger, iste, no, B, ik, S, TUR,
      kalite(q) {
        A = ayar[q] || ayar.orta;
        const R = Math.ceil(A[3] / B);
        halka = [];
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j) * B; if (d < A[3] + B) { const u = Math.max(1, d - B * 1.2); halka.push({ i, j, d, f: Math.min(1, Math.pow(A[1] / u, 1.5)) * 1.12 + 0.02, f2: Math.min(1, (A[1] * 3) / u) * 1.12 }); } }
        halka.sort((a, b) => a.d - b.d);
        un.uGec.value.set(A[0] - 7, A[0]); un.uLod.value.set(A[1], A[2], 0, A[3]);
        golge.visible = !!w.Q.shadow;
        imlec = 0; sonU.x = sonY.x = 1e9; uk = null;
      },
      isit(ms) { for (const Q of PR) uyduYokla(Q); calis(taze.x > 1e8 ? 0 : taze.x, taze.x > 1e8 ? 0 : taze.z, ms); },
      guncelle(dt, kam) {
        const c = kam.position, uz = Math.hypot(c.x - taze.x, c.z - taze.z);
        if ((yokla -= dt) < 0) { yokla = 0.4; for (const Q of PR) if (uyduYokla(Q)) imlec = 0; }
        taze.copy(c);
        const q = no(c.x, c.z), acil = uz > 60 || (q >= 0 && (!H[q] || H[q].eski)) || (imlec < halka.length && halka[imlec].d < 150);
        calis(c.x, c.z, acil ? 5 : 0.9);
        sayac += dt;
        const git = Math.hypot(c.x - sonU.x, c.z - sonU.z);
        if (!uk && (git > 24 || (yeni && sayac > 0.35))) { uk = uzakKur(c.x, c.z); sonU.copy(c); sonY.x = 1e9; yeni = false; sayac = 0; }
        if (uk) do if (uk.next().done) uk = null; while (uk && git > 150);
        if (c.distanceToSquared(sonY) > 12) { sonY.copy(c); yakinKur(c.x, c.y, c.z); }
        un.uKam.value.copy(c); un.uIsik.value.set(w.atmo.dir[0], w.atmo.dir[1], w.atmo.dir[2]).normalize();
        un.uLod.value.z = GP / (1.12 * 0.5 * rd.domElement.height * kam.projectionMatrix.elements[5]);
      },
      hava(a, t) { un.uTer.value = t ? 1 : 0; },
      carp(x, y, z, rad, out) {
        let en = 0;
        cevre(x, z, 5.5, (v, h) => {
          if (y > h.ust) return false;
          for (let k = 0; k < v.length; k += 8) {
            const b = v[k + 3], yr = (y - v[k + 1]) / b, dx = x - v[k], dz = z - v[k + 2];
            if (yr < -0.05 || yr > 1 || Math.abs(dx) > 7 || Math.abs(dz) > 7) continue;
            const r = tacR((Math.abs(v[k + 4]) / 64) | 0, yr) * b, d = Math.sqrt(dx * dx + dz * dz), e = r + rad - d;
            if (e > en) { en = e; out.nx = d > 1e-5 ? dx / d : 1; out.ny = 0; out.nz = d > 1e-5 ? dz / d : 0; out.depth = e; out.kind = 'agac'; }
          }
          return false;
        });
        return en > 0 ? out : null;
      },
      // tacın üstü (çarpma yüzeyinin biraz altı): ağacın üstünden uçarken yükseklik taca göre ölçülür
      yuzey(x, z, y) {
        let s = -Infinity;
        cevre(x, z, 5.5, (v) => {
          for (let k = 0; k < v.length; k += 8) {
            const dx = x - v[k], dz = z - v[k + 2], b = v[k + 3], T = TUR[(Math.abs(v[k + 4]) / 64) | 0], r = T.r * b * 0.85, d2 = (dx * dx + dz * dz) / (r * r);
            if (d2 >= 1) continue;
            const t = v[k + 1] + b * (T.b === 1 ? 1 - (1 - T.t) * Math.sqrt(d2) : (1 + T.t) / 2 + ((1 - T.t) / 2) * Math.sqrt(1 - d2)) - 0.6;
            if (t <= y + 0.7 && t > s) s = t;
          }
          return false;
        });
        return s;
      },
      enYuksek(x, z, r) {
        let s = -Infinity;
        for (let j = Math.floor((z - r - 5 - D.Z0) / B); j <= Math.floor((z + r + 5 - D.Z0) / B); j++) for (let i = Math.floor((x - r - 5 - D.X0) / B); i <= Math.floor((x + r + 5 - D.X0) / B); i++) if (i >= 0 && j >= 0 && i < nx && j < nz) iste(j * nx + i);
        cevre(x, z, r + 5, (v) => { for (let k = 0; k < v.length; k += 8) { const b = v[k + 3], m = r + TUR[(Math.abs(v[k + 4]) / 64) | 0].r * b, dx = x - v[k], dz = z - v[k + 2]; if (dx * dx + dz * dz < m * m) s = Math.max(s, v[k + 1] + b); } return false; });
        return s;
      },
      gorus(ax, ay, az, bx, by, bz) {
        const uz = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(2, Math.ceil(uz / 2.5));
        for (let i = 1; i < n; i++) {
          const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
          if (cevre(x, z, 5, (v, h) => { if (y > h.ust) return false; for (let k = 0; k < v.length; k += 8) { const b = v[k + 3], yr = (y - v[k + 1]) / b, dx = x - v[k], dz = z - v[k + 2]; if (yr > 0 && yr < 1 && dx * dx + dz * dz < 49) { const r = tacR((Math.abs(v[k + 4]) / 64) | 0, yr) * b * 0.9; if (dx * dx + dz * dz < r * r) return true; } } return false; })) return true;
        }
        return false;
      },
      // yönlü kutunun (yarı boy, yarı en) içinde ağaç gövdesi var mı
      kutuda(x, z, dx, dz, boy, en) { return cevre(x, z, boy, (v) => { for (let k = 0; k < v.length; k += 8) { const a = v[k] - x, b = v[k + 2] - z; if (Math.abs(a * dx + b * dz) < boy && Math.abs(b * dx - a * dz) < en) return true; } return false; }); },
      parca(x, z) { const p = w.parcaAt(x, z); return p && PR[p.kz * I.kx + p.kx]; },
      hazir(x, z, r) { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = no(x + a * r, z + b * r); if (q >= 0 && (!H[q] || H[q].eski)) return false; } return true; },
      uzaklik(x, z, r) { let e = r; cevre(x, z, r, (v) => { for (let k = 0; k < v.length; k += 8) e = Math.min(e, Math.hypot(v[k] - x, v[k + 2] - z)); return false; }); return e; },
      birak() {
        for (const o of [uzak, golge, ...yakin.map((y) => y.o)]) { w.scene.remove(o); o.geometry.dispose(); }
        for (const m of [ym, um, gm, yd.doku, atlas]) m.dispose();
        w.vegMats = w.vegMats.filter((m) => m !== ym && m !== um);
      },
    };
    return AG;
  }

  /* ---------- köprüler: iki yakayı birleştiren tabliye, yaklaşım rampaları, ayaklar, korkuluk; tarihî olanlar taş kemerli ---------- */
  const TASAD = /ta[sşș] ?k[oö]pr|kemer|tarih|[oö]n ?g[oö]zl|uzun ?k[oö]pr|cendere|malabadi|sinan|[cç]obandede|justin|varda|roma|bizans|osmanl|sel[cç]uk/i;
  const ters = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
  const cins = (y) => (y.sinif === 'rail' ? 3 : y.sinif === 'path' ? 2 : 1);              // 1 araç yolu, 2 yaya, 3 ray

  function kopruMal(un) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.45, side: THREE.DoubleSide, shadowSide: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { tGr: { value: UG.tex.map.noise }, uKam: un.uKam });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aK; uniform vec3 uKam; varying vec4 vK; varying float vUz; varying vec3 vWP; varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK; vWP = position; vWN = normal; vUz = distance(position, uKam);\nif (aK.z > 1.5 && aK.z < 2.5) transformed.y -= aK.x * 0.62 * smoothstep(30.0, 90.0, vUz);');
      // aK = [enine (m) ya da yükseklik, boyuna (m), cins (0 yol, 1 beton, 2 korkuluk, 3 taş), yolun yarısı + 100 x şerit]
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tGr; varying vec4 vK; varying float vUz; varying vec3 vWP; varying vec3 vWN;
float cizgi(float d, float g) { float a = fwidth(d) * 0.75 + 0.01; return 1.0 - smoothstep(g - a, g + a, abs(d)); }`).replace('#include <color_fragment>', `#include <color_fragment>
float n1 = texture2D(tGr, vK.xy * vec2(0.05, 0.013)).r, n2 = mix(texture2D(tGr, mat2(0.8, 0.6, -0.6, 0.8) * vK.xy * 0.37).r, 0.5, smoothstep(15.0, 70.0, vUz));
if (vK.z < 0.5) {
  float ser = floor(vK.w * 0.01), hy = vK.w - ser * 100.0, ax = abs(vK.x), q = (vK.x + hy) / (2.0 * hy) * ser, yk = 1.0 - smoothstep(90.0, 260.0, vUz);
  diffuseColor.rgb *= 0.82 + 0.2 * n1 + 0.16 * n2;
  if (ax > hy) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.32, 0.3), 0.75) * mix(1.0, 0.86 + 0.14 * step(0.04, fract(vK.y * 0.5)), 1.0 - smoothstep(25.0, 60.0, vUz)) * (ax < hy + 0.18 ? 0.8 : 1.0);
  else if (ser > 1.5) { float c = max(cizgi(ax - hy + 0.35, 0.07), (1.0 - cizgi(ax - hy, 0.7)) * cizgi((abs(fract(q + 0.5) - 0.5)) * 2.0 * hy / ser, 0.07) * step(fract(vK.y / 9.0), 0.36)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62), c * yk * (0.55 + 0.3 * n2)); }
} else if (vK.z < 1.5) diffuseColor.rgb *= 0.72 + 0.3 * n1 + 0.2 * n2;
else if (vK.z < 2.5) {
  float k = smoothstep(30.0, 90.0, vUz);                                                  // uzakta delikler kapanır, bant alçalır: titreme olmaz
  if (abs(fract(vK.y * 0.5) - 0.5) > 0.018 && vK.x < 0.93 && abs(fract(vK.x * 3.4) - 0.5) > 0.07 + k * 0.45) discard;
} else {
  vec2 b = vec2(vK.y / 0.85, vK.x / 0.42); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = abs(fract(b) - 0.5); float t = fract(sin(dot(floor(b), vec2(12.99, 78.23))) * 43758.5);
  diffuseColor.rgb *= (0.74 + 0.36 * t + 0.25 * n2) * mix(1.0, 1.0 - 0.42 * smoothstep(0.42, 0.49, max(f.x, f.y)), 1.0 - smoothstep(40.0, 120.0, vUz));
}`);
      if (UG.yuzey) UG.yuzey(sh, { wp: 'vWP', wn: 'vWN' });
    };
    m.customProgramCacheKey = () => 'bitki-kopru' + (UG.yuzey ? 1 : 0);
    return m;
  }

  function kopruler(w, G, D, adlar, un) {
    const I = w.I, X1 = D.X0 + D.GX - 3, Z1 = D.Z0 + D.GZ - 3, icte = (x, z) => x > D.X0 + 3 && z > D.Z0 + 3 && x < X1 && z < Z1;
    const kp = G.yollar.filter((y) => y.kopru && !y.tunel && y.sinif !== 'ferry' && y.sinif !== 'pier' && icte(y.p[0], y.p[1]) && icte(y.p[y.p.length - 2], y.p[y.p.length - 1]));
    // yol uçları: köprünün iki yanındaki yolu bulmak için
    const uc = new Map(), ak = (x, z) => Math.round(x / 3) * 65536 + Math.round(z / 3);
    for (const y of G.yollar) if (!y.kopru && !y.tunel && y.sinif !== 'ferry' && y.p.length >= 4) for (const t of [0, 1]) { const n = y.p.length, a = ak(y.p[t ? n - 2 : 0], y.p[t ? n - 1 : 1]); if (!uc.has(a)) uc.set(a, []); uc.get(a).push(y, t); }
    // köprünün ucundan dışarı, en çok 110 m, aynı doğrultudaki yolu izler
    const uzat = (x, z, dx, dz, y0) => {
      const o = [x, z];
      let uz = 0;
      for (let tur = 0; tur < 6 && uz < 110; tur++) {
        let en = null, ep = 0.55;
        const l = Math.hypot(dx, dz) || 1;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          const L = uc.get(ak(x + a * 3, z + b * 3));
          if (L) for (let i = 0; i < L.length; i += 2) {
            const q = L[i + 1] ? ters(L[i].p) : L[i].p, ux = q[2] - q[0], uy = q[3] - q[1], p = (ux * dx + uy * dz) / ((Math.hypot(ux, uy) || 1) * l) + (L[i].sinif === y0.sinif ? 0.12 : 0);
            if (cins(L[i]) === cins(y0) && Math.hypot(q[0] - x, q[1] - z) < 2.2 && p > ep) { ep = p; en = q; }
          }
        }
        if (!en) break;
        for (let i = 2; i < en.length && uz < 110; i += 2) {
          let a = en[i], b = en[i + 1];
          const m = Math.hypot(a - x, b - z);
          if (m < 0.2) continue;
          if (uz + m > 110) { const t = (110 - uz) / m; a = x + (a - x) * t; b = z + (b - z) * t; }
          if (!icte(a, b)) return o;
          dx = a - x; dz = b - z; uz += Math.hypot(dx, dz); x = a; z = b; o.push(x, z);
        }
      }
      return o;
    };
    // çizgiyi eşit aralıkla örnekle: [x, z, boyuna uzaklık] …
    const ornekle = (p, ad) => {
      let L = 0;
      for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      const n = Math.max(1, Math.ceil(L / ad)), o = [];
      let k = 2, s0 = 0, l = Math.hypot(p[2] - p[0], p[3] - p[1]);
      for (let i = 0; i <= n; i++) {
        const s = (L * i) / n;
        while (k < p.length - 2 && s > s0 + l) { s0 += l; k += 2; l = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); }
        const t = l ? Math.min(1, (s - s0) / l) : 0;
        o.push([p[k - 2] + (p[k] - p[k - 2]) * t, p[k - 1] + (p[k + 1] - p[k - 1]) * t]);
      }
      return { o, L, ad: L / n };
    };

    /* zincirler: art arda gelen köprü parçaları birleşir, iki yana yaklaşım yolu eklenir, yükseklik eğrisi kurulur */
    const Z = [], kul = new Set();
    for (const y0 of kp) {
      if (kul.has(y0)) continue;
      kul.add(y0);
      let p = Array.from(y0.p);
      for (let yon = 0; yon < 2; yon++) {
        for (let ok = true; ok; ) {
          ok = false;
          const n = p.length, x = p[n - 2], z = p[n - 1], dx = x - p[n - 4], dz = z - p[n - 3];
          for (const y of kp) if (!ok && !kul.has(y) && y.sinif === y0.sinif && y.tekYon === y0.tekYon) for (const t of [0, 1]) {
            const r = t ? ters(y.p) : Array.from(y.p);
            if (ok || Math.hypot(r[0] - x, r[1] - z) > 1.6 || (r[2] - r[0]) * dx + (r[3] - r[1]) * dz <= 0) continue;
            kul.add(y); ok = true;
            for (let i = 2; i < r.length; i++) p.push(r[i]);
          }
        }
        p = ters(p);
      }
      const c = cins(y0), hy = yariGen(y0), hw = hy + (c === 1 ? (hy > 3.2 ? 1.5 : 0.8) : 0.35), n = p.length, tas = c === 2 && adlar.some((a) => TASAD.test(a.ad) && a.p.some((q, i) => !(i & 1) && Math.min(...p.map((v, j) => (j & 1 ? 1e9 : Math.hypot(v - q, p[j + 1] - a.p[i + 1])))) < 25));
      const a = ornekle(ters(uzat(p[0], p[1], p[0] - p[2], p[1] - p[3], y0)), 5), b = ornekle(uzat(p[n - 2], p[n - 1], p[n - 2] - p[n - 4], p[n - 1] - p[n - 3], y0), 5), k = ornekle(p, tas ? 1.3 : 5);
      if (k.L < 5) continue;
      if (a.L < 1) a.o.length = 1;
      if (b.L < 1) b.o.length = 1;
      const N = a.o.slice(0, -1).concat(k.o, b.o.slice(1)).map(([x, z]) => ({ x, z, nx: 0, nz: 0, s: 0, y: 0, g: 0, h: -1e9, kop: false }));
      const i0 = a.o.length - 1, i1 = i0 + k.o.length - 1, z = { N, i0, i1, hw, hy, c, tas, L: k.L, sinif: y0.sinif, serit: c === 1 ? (YOL[y0.sinif] ? (y0.tekYon || y0.rampa ? (y0.rampa ? 1 : YOL[y0.sinif][4]) : YOL[y0.sinif][5] * 2) : 2) : 1 };
      N.forEach((q, i) => {
        const e = N[Math.max(0, i - 1)], f = N[Math.min(N.length - 1, i + 1)], l = Math.hypot(f.x - e.x, f.z - e.z) || 1;
        q.nx = -(f.z - e.z) / l; q.nz = (f.x - e.x) / l;                                  // gidiş yönünün sağı
        q.s = i ? N[i - 1].s + Math.hypot(q.x - e.x, q.z - e.z) : 0;
        q.g = Math.max(w.heightAt(q.x, q.z), w.heightAt(q.x + q.nx * hw, q.z + q.nz * hw), w.heightAt(q.x - q.nx * hw, q.z - q.nz * hw));
        q.kop = i >= i0 && i <= i1;
        q.a = Math.min(w.heightAt(q.x, q.z), w.heightAt(q.x + q.nx * hw, q.z + q.nz * hw), w.heightAt(q.x - q.nx * hw, q.z - q.nz * hw));
        const su = w.suY(q.x, q.z);
        if (su != null && su > q.g) q.su = su;
      });
      Z.push(z);
    }
    // alttan geçen yollar ve su: tabliyenin en az yüksekliği
    const kesis = (a, b, x1, z1, x2, z2) => { const dx = b.x - a.x, dz = b.z - a.z, ex = x2 - x1, ez = z2 - z1, m = dx * ez - dz * ex; if (Math.abs(m) < 0.25 * Math.hypot(dx, dz) * Math.hypot(ex, ez)) return false; const t = ((x1 - a.x) * ez - (z1 - a.z) * ex) / m, u = ((x1 - a.x) * dz - (z1 - a.z) * dx) / m; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
    Z.forEach((z, zi) => {
      const N = z.N, KL = z.tas ? 1.1 : z.c === 2 ? 0.5 : z.L > 40 ? 1.2 : 0.8;
      z.kal = KL;
      let m1 = 0;
      for (let i = z.i0; i <= z.i1; i++) {
        const q = N[i], r = N[Math.min(z.i1, i + 1)];
        q.h = (q.su != null ? q.su : q.a) + (z.L > 30 ? 1.6 : 0.7) + KL;
        const c = D.kutu(q.x, q.z);
        if (c < 0 || i === z.i0 || i >= z.i1 - 1) continue;
        for (let j = D.YD.bas[c]; j < D.YD.bas[c + 1]; j++) {
          const s = D.YD.ic[j], y = D.yol[D.sy[s]];
          if (y.kopru || y.sinif === 'dere' || y.sinif === 'irmak' || !kesis(q, r, D.sx[s * 4], D.sx[s * 4 + 1], D.sx[s * 4 + 2], D.sx[s * 4 + 3])) continue;
          const pay = w.heightAt(q.x, q.z) + (y.sinif === 'rail' ? 6 : y.sinif === 'path' || y.sinif === 'track' ? 3 : 4.9) + KL;
          for (let e = -1; e <= 2; e++) { const t = N[i + e]; if (t && t.kop) t.h = Math.max(t.h, pay); }
          m1 = 1;
        }
        for (let t = 0; t < zi; t++) { const O = Z[t]; for (let e = O.i0; e < O.i1; e++) if (Math.abs(O.N[e].x - q.x) < 12 && Math.abs(O.N[e].z - q.z) < 12 && kesis(q, r, O.N[e].x, O.N[e].z, O.N[e + 1].x, O.N[e + 1].z)) q.h = Math.max(q.h, O.N[e].y + 5.6); }
      }
      // yan yol kendi yerine oturur; eğim sınırı aşılmadan en alçak eğri (iki yönlü süpürme)
      const dg = (i, j) => Math.abs(N[i].g - N[j].g) / Math.max(20, Math.abs(N[i].s - N[j].s)), e0 = Math.max(0.065, dg(0, z.i0) + 0.03), e1 = Math.max(0.065, dg(N.length - 1, z.i1) + 0.03), eK = Math.max(z.L > 60 ? 0.016 : 0.045, m1 ? 0.03 : 0);
      for (const q of N) q.y = q.kop ? q.h : q.g + 0.03;
      N[z.i0].y = Math.max(N[z.i0].y > N[z.i0].g + 3.5 ? N[z.i0].y : -1e9, N[z.i0].g + 0.03); N[z.i1].y = Math.max(N[z.i1].y > N[z.i1].g + 3.5 ? N[z.i1].y : -1e9, N[z.i1].g + 0.03);
      for (let i = 1; i < N.length; i++) N[i].y = Math.max(N[i].y, N[i - 1].y - (N[i].s - N[i - 1].s) * (N[i].kop && N[i - 1].kop ? eK : i <= z.i0 ? e0 : e1));
      for (let i = N.length - 2; i >= 0; i--) N[i].y = Math.max(N[i].y, N[i + 1].y - (N[i + 1].s - N[i].s) * (N[i].kop && N[i + 1].kop ? eK : i < z.i0 ? e0 : e1));
      const kam = z.tas ? Math.min(3.2, z.L * 0.045) : z.L > 45 ? Math.min(1.3, z.L * 0.008) : 0, s0 = N[z.i0].s;
      for (let i = z.i0; i <= z.i1; i++) { const t = (N[i].s - s0) / z.L; N[i].y += kam * 4 * t * (1 - t) * (z.tas && z.L > 60 ? 0.4 : 1); }
    });
    // yan yana giden köprüler aynı yükseklikte olsun
    for (let tur = 0; tur < 2; tur++) Z.forEach((z) => Z.forEach((o) => {
      if (o === z || o.c !== z.c) return;
      for (let i = z.i0; i <= z.i1; i++) for (let j = o.i0, q = z.N[i]; j <= o.i1; j++) { const t = o.N[j]; if (Math.abs(t.x - q.x) < 16 && Math.abs(t.z - q.z) < 16 && Math.hypot(t.x - q.x, t.z - q.z) < 14 && Math.abs(t.nx * q.nx + t.nz * q.nz) > 0.94 && t.y > q.y) q.y = lerp(q.y, t.y, 0.9); }
    }));
    Z.forEach((z) => {
      const N = z.N, son = N.length - 1;
      for (let t = 0; t < 4; t++) { const Y = N.map((q) => q.y); for (let i = 1; i < son; i++) N[i].y = Math.max((Y[i - 1] + 2 * Y[i] + Y[i + 1]) / 4, N[i].kop && i > z.i0 && i < z.i1 ? N[i].g + 0.1 : N[i].g + 0.02); }
      for (let i = 0; i <= son; i++) { const u = Math.min(i ? (N[i].s - N[0].s) : 0, N[son].s - N[i].s); if (!N[i].kop && u < 25) N[i].y = lerp(N[i].g - 0.05, N[i].y, u / 25); }   // yaklaşım yolu yere kavuşur
      z.a = z.i0; z.b = z.i1;
      while (z.a > 0 && N[z.a].y - N[z.a].g > 0.1) z.a--;
      while (z.b < son && N[z.b].y - N[z.b].g > 0.1) z.b++;
      N.forEach((q) => { q.yl = q.yr = q.y; });
      for (const [u, yn] of [[z.a, 1], [z.b, -1]]) if (N[u].y - N[u].g < 0.4) for (let k = 0; k < 5; k++) {      // uçta tabliyenin iki kenarı da yere değer
        const q = N[u + yn * k], t = [1, 0.75, 0.45, 0.2, 0.06][k];
        if (!q || (k && q.y - q.g > 1.2)) break;
        q.yl = lerp(q.y, w.heightAt(q.x - q.nx * z.hw, q.z - q.nz * z.hw) - (k ? -0.04 : 0.05), t); q.yr = lerp(q.y, w.heightAt(q.x + q.nx * z.hw, q.z + q.nz * z.hw) - (k ? -0.04 : 0.05), t);
        q.y = (q.yl + q.yr) / 2;
      }
      // alt yüz: kirişli tabliye, dolgu ya da taş kemer
      const ac = z.tas ? Math.max(1, Math.round(z.L / (z.L > 45 ? 14 : 60))) : 0, bol = z.L / Math.max(1, ac), pg = ac > 1 ? 3 : 0, s0 = N[z.i0].s;
      for (let i = z.a; i <= z.b; i++) {
        const q = N[i];
        q.b = q.y - z.kal;
        if (!q.kop || q.y - q.a < z.kal + 0.9) { q.b = -1e9; continue; }                   // yere yakın: dolgu
        if (z.tas) {
          const u = ((q.s - s0) % bol) - bol / 2, r = (bol - pg) / 2 - (ac === 1 ? 1.5 : 0), ys = (q.su != null ? q.su : q.a) + 0.5, yk = Math.max(0.6, Math.min(r, q.y - 1.1 - ys));
          q.b = Math.abs(u) < r ? ys + yk * Math.sqrt(1 - (u * u) / (r * r)) : -1e9;
        }
      }
    });

    /* çizim: 600 m'lik kümeler hâlinde tek örgüler */
    const kume = new Map(), mal = kopruMal(un), ornek = [];                              // ornek: uydudan boyanacak tabliye noktaları
    const lin = (h) => { const c = U.col(h); return [c.r, c.g, c.b]; }, ASF = lin(0x6b6a68), BET = lin(0xa9a498), TAS = lin(0xb9a27c), DEM = lin(0x70787c);
    const ayak = [];                                                                     // [x, z, yarı en, yarı kalınlık, yön, üst]
    Z.forEach((z) => {
      const N = z.N, orta = N[(z.i0 + z.i1) >> 1], key = Math.floor(orta.x / 600) + ',' + Math.floor(orta.z / 600);
      if (!kume.has(key)) kume.set(key, { P: [], C: [], K: [], I: [], N: [] });
      const M = kume.get(key), yan = z.tas ? 3 : 1, YR = z.tas ? TAS : BET, hw = z.hw;
      const kose = (x, y, zz, n, c, k) => { M.P.push(x, y, zz); M.N.push(n[0], n[1], n[2]); M.C.push(c[0], c[1], c[2]); M.K.push(k[0], k[1], k[2], k[3]); return M.P.length / 3 - 1; };
      const dort = (a, b, c, d) => {                                                     // dörtgenin yüzü köşe normaline baksın
        const P = M.P, x = P[b * 3] - P[a * 3], y = P[b * 3 + 1] - P[a * 3 + 1], u = P[b * 3 + 2] - P[a * 3 + 2], p = P[c * 3] - P[a * 3], q = P[c * 3 + 1] - P[a * 3 + 1], r = P[c * 3 + 2] - P[a * 3 + 2];
        if ((y * r - u * q) * M.N[a * 3] + (u * p - x * r) * M.N[a * 3 + 1] + (x * q - y * p) * M.N[a * 3 + 2] < 0) M.I.push(a, c, b, a, d, c); else M.I.push(a, b, c, a, c, d);
      };
      const w4 = z.hy + z.serit * 100, komsu = (x, zz) => Z.some((o) => o !== z && o.c === z.c && o.N.some((t, i) => i >= o.a && i <= o.b && Math.hypot(t.x - x, t.z - zz) < o.hw + 1.4));
      for (let i = z.a; i < z.b; i++) {
        const q = N[i], r = N[i + 1], l = Math.hypot(r.x - q.x, r.z - q.z) || 1, dy = (r.y - q.y) / l, nu = [-(r.x - q.x) / l * dy, 1, -(r.z - q.z) / l * dy];
        const e = (t, u) => [t.x + t.nx * u, t.z + t.nz * u], s = q.s, s2 = r.s, L1 = e(q, -hw), R1 = e(q, hw), L2 = e(r, -hw), R2 = e(r, hw), alt = (t) => (t.b < -1e8 ? t.a - 0.8 : t.b);
        const v = kose(L1[0], q.yl, L1[1], nu, ASF, [-hw, s, 0, w4]);
        kose(R1[0], q.yr, R1[1], nu, ASF, [hw, s, 0, w4]); kose(R2[0], r.yr, R2[1], nu, ASF, [hw, s2, 0, w4]); kose(L2[0], r.yl, L2[1], nu, ASF, [-hw, s2, 0, w4]);
        dort(v, v + 1, v + 2, v + 3);
        ornek.push([M, v, q, r]);
        const ab = alt(q), rb = alt(r);
        for (const yn of [-1, 1]) {                                                       // yan yüzler
          const A = yn < 0 ? L1 : R1, Bk = yn < 0 ? L2 : R2, n = [q.nx * yn, 0, q.nz * yn], ya = yn < 0 ? q.yl : q.yr, yb = yn < 0 ? r.yl : r.yr, v2 = kose(A[0], ya, A[1], n, YR, [ya, s, yan, 0]);
          kose(Bk[0], yb, Bk[1], n, YR, [yb, s2, yan, 0]); kose(Bk[0], rb, Bk[1], n, YR, [rb, s2, yan, 0]); kose(A[0], ab, A[1], n, YR, [ab, s, yan, 0]);
          dort(v2, v2 + 1, v2 + 2, v2 + 3);
          const m = [(A[0] + Bk[0]) / 2 + n[0] * 0.8, (A[1] + Bk[1]) / 2 + n[2] * 0.8], yer = (q.y + r.y - q.a - r.a) / 2;
          if (yer < 0.55 || komsu(m[0], m[1])) continue;                                   // bitişik tabliye ya da yer hizası: korkuluk yok
          q.kr = (q.kr || 0) | (yn < 0 ? 1 : 2);
          const kh = z.tas ? 0.85 : 1, kc = z.tas ? 3 : 2, KR = z.tas ? TAS : DEM;
          for (const o of z.tas ? [0, 0.35] : [0.06]) {
            const a = e(q, (hw - o) * yn), b2 = e(r, (hw - o) * yn), v3 = kose(a[0], q.y - 0.02, a[1], n, KR, [0, s, kc, 0]);
            kose(b2[0], r.y - 0.02, b2[1], n, KR, [0, s2, kc, 0]); kose(b2[0], r.y + kh, b2[1], n, KR, [z.tas ? kh : 1, s2, kc, 0]); kose(a[0], q.y + kh, a[1], n, KR, [z.tas ? kh : 1, s, kc, 0]);
            dort(v3, v3 + 1, v3 + 2, v3 + 3);
          }
          if (z.tas) { const a = e(q, hw * yn), b2 = e(q, (hw - 0.35) * yn), c2 = e(r, (hw - 0.35) * yn), d2 = e(r, hw * yn), v3 = kose(a[0], q.y + kh, a[1], nu, TAS, [0.1, s, 3, 0]); kose(b2[0], q.y + kh, b2[1], nu, TAS, [0.4, s, 3, 0]); kose(c2[0], r.y + kh, c2[1], nu, TAS, [0.4, s2, 3, 0]); kose(d2[0], r.y + kh, d2[1], nu, TAS, [0.1, s2, 3, 0]); dort(v3, v3 + 1, v3 + 2, v3 + 3); }
        }
        for (const t of [i === z.a && q, i + 1 === z.b && r]) if (t && t.y - t.g > 0.4) { const a = e(t, -hw), b2 = e(t, hw), n = [t.nz * (t === q ? -1 : 1), 0, t.nx * (t === q ? 1 : -1)], v5 = kose(a[0], t.y, a[1], n, YR, [t.y, 0, yan, 0]); kose(b2[0], t.y, b2[1], n, YR, [t.y, 2 * hw, yan, 0]); kose(b2[0], t.a - 0.8, b2[1], n, YR, [t.a, 2 * hw, yan, 0]); kose(a[0], t.a - 0.8, a[1], n, YR, [t.a, 0, yan, 0]); dort(v5, v5 + 1, v5 + 2, v5 + 3); }   // yarım kalan uç: alın duvarı
        if (q.b > -1e8 || r.b > -1e8) { const v4 = kose(L1[0], ab, L1[1], [0, -1, 0], YR, [-hw, s, yan, 0]); kose(R1[0], ab, R1[1], [0, -1, 0], YR, [hw, s, yan, 0]); kose(R2[0], rb, R2[1], [0, -1, 0], YR, [hw, s2, yan, 0]); kose(L2[0], rb, L2[1], [0, -1, 0], YR, [-hw, s2, yan, 0]); dort(v4, v4 + 1, v4 + 2, v4 + 3); }
      }
      // ayaklar: açıklık ≈ 24 m, alttaki yolun üstüne konmaz
      if (!z.tas && z.L > 26) {
        const n = Math.max(1, Math.round(z.L / 24) - 1), bz = z.c === 1 ? 0.55 : 0.4;
        for (let k = 1; k <= n; k++) for (const kay of [0, 5, -5]) {
          const hed = N[z.i0].s + (z.L * k) / (n + 1) + kay;
          let i = z.i0;
          while (i < z.i1 && N[i].s < hed) i++;
          const q = N[i];
          if (q.b < -1e8 || q.y - q.a < 3) break;
          let bos = true;
          const c = D.kutu(q.x, q.z);
          for (let j = D.YD.bas[c]; j < D.YD.bas[c + 1]; j++) { const s = D.YD.ic[j], y = D.yol[D.sy[s]]; if (y.kopru || y.sinif === 'dere' || y.sinif === 'irmak') continue; const ax = D.sx[s * 4], az = D.sx[s * 4 + 1], dx = D.sx[s * 4 + 2] - ax, dz = D.sx[s * 4 + 3] - az, t = clamp(((q.x - ax) * dx + (q.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(q.x - ax - dx * t, q.z - az - dz * t) < D.yg[D.sy[s]] + 1.6) bos = false; }
          if (!bos) continue;
          const E = hw * bz, T = z.c === 1 ? 0.6 : 0.3, alt = q.a - 1.5, tx = q.nz, tz = -q.nx;
          ayak.push([q.x, q.z, E, T, q.nx, q.nz, q.b]);
          const ks = [[-E, -T], [E, -T], [E, T], [-E, T]].map(([a, b]) => [q.x + q.nx * a + tx * b, q.z + q.nz * a + tz * b]);
          for (let f = 0; f < 4; f++) { const a = ks[f], b = ks[(f + 1) % 4], u = f & 1 ? [q.nx * (f === 1 ? 1 : -1), 0, q.nz * (f === 1 ? 1 : -1)] : [tx * (f ? 1 : -1), 0, tz * (f ? 1 : -1)], g = f & 1 ? 2 * T : 2 * E, v = kose(a[0], q.b, a[1], u, BET, [0, q.b, 1, 0]); kose(b[0], q.b, b[1], u, BET, [g, q.b, 1, 0]); kose(b[0], alt, b[1], u, BET, [g, alt, 1, 0]); kose(a[0], alt, a[1], u, BET, [0, alt, 1, 0]); dort(v, v + 1, v + 2, v + 3); }
          break;
        }
      }
    });
    const orgu = [];
    for (const M of kume.values()) {
      const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
      g.setAttribute('position', f(M.P, 3)); g.setAttribute('normal', f(M.N, 3)); g.setAttribute('color', f(M.C, 3)); g.setAttribute('aK', f(M.K, 4)); g.setIndex(M.I);
      const o = new THREE.Mesh(g, mal);
      o.name = 'bitki-kopru'; o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; M.o = o;
      w.scene.add(o); orgu.push(o);
    }

    /* aramalar: tabliye parçaları */
    const S = [];
    Z.forEach((z) => { for (let i = z.a; i < z.b; i++) S.push([z, z.N[i], z.N[i + 1]]); });
    const kd = D.dizinle(S.length, (i) => { const [z, a, b] = S[i], m = z.hw + 6; D.k[0] = Math.min(a.x, b.x) - m; D.k[2] = Math.max(a.x, b.x) + m; D.k[1] = Math.min(a.z, b.z) - m; D.k[3] = Math.max(a.z, b.z) + m; });
    const ayD = D.dizinle(ayak.length, (i) => { const a = ayak[i]; D.k[0] = a[0] - 12; D.k[2] = a[0] + 12; D.k[1] = a[1] - 12; D.k[3] = a[1] + 12; });
    const kon = { t: 0, u: 0, y: 0, b: 0, dx: 0, dz: 0 };
    // noktanın i. parçadaki yeri: t boyuna (0..1), u enine (sağ +)
    const yer = (i, x, z) => { const a = S[i][1], b = S[i][2], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = ((x - a.x) * dx + (z - a.z) * dz) / l2, l = Math.sqrt(l2); kon.t = t; kon.dx = dx / l; kon.dz = dz / l; kon.u = (x - a.x) * -kon.dz + (z - a.z) * kon.dx; const c = clamp(t, 0, 1); kon.y = a.y + (b.y - a.y) * c; kon.b = a.b < -1e8 || b.b < -1e8 ? (a.b < -1e8 && b.b < -1e8 ? -1e9 : Math.min(a.b, b.b) < -1e8 ? Math.max(a.b, b.b) : -1e9) : a.b + (b.b - a.b) * c; return kon; };
    return {
      Z, orgu,
      // x, z'nin üstünde ya da pay kadar yanında tabliye var mı
      kapali(x, z, pay) { const c = D.kutu(x, z); if (c >= 0) for (let j = kd.bas[c]; j < kd.bas[c + 1]; j++) { const i = kd.ic[j], k = yer(i, x, z); if (k.t > -0.4 && k.t < 1.4 && Math.abs(k.u) < S[i][0].hw + pay) return true; } return false; },
      // gidiş yönü (dx, dz) ile aynı doğrultudaki tabliyenin üstü; yoksa -Infinity
      ust(x, z, dx, dz) { const c = D.kutu(x, z); let s = -Infinity; if (c >= 0) for (let j = kd.bas[c]; j < kd.bas[c + 1]; j++) { const i = kd.ic[j], k = yer(i, x, z); if (k.t >= -0.02 && k.t <= 1.02 && Math.abs(k.u) < S[i][0].hw + 0.4 && Math.abs(k.dx * dx + k.dz * dz) > 0.8 && k.y > s) s = k.y; } return s; },
      yuzey(x, z, y) { const c = D.kutu(x, z); let s = -Infinity; if (c >= 0) for (let j = kd.bas[c]; j < kd.bas[c + 1]; j++) { const i = kd.ic[j], k = yer(i, x, z); if (k.t >= 0 && k.t <= 1 && Math.abs(k.u) <= S[i][0].hw && k.y <= y + 0.7 && k.y > s) s = k.y; } return s; },
      enYuksek(x, z, r) { let s = -Infinity; for (const [q, a] of S) if (Math.abs(a.x - x) < r + q.hw && Math.abs(a.z - z) < r + q.hw) s = Math.max(s, a.y + 1); return s; },
      carp(x, y, z, rad, out) {
        const c = D.kutu(x, z);
        if (c < 0) return null;
        for (let j = kd.bas[c]; j < kd.bas[c + 1]; j++) {
          const i = kd.ic[j], q = S[i][0], k = yer(i, x, z), hw = q.hw, au = Math.abs(k.u), yn = k.u < 0 ? -1 : 1;
          if (k.t < 0 || k.t > 1 || au > hw + rad) continue;
          if (y >= k.y) {                                                                 // üstünde: yalnız korkuluğa çarpar
            const kr = (S[i][1].kr || 0) & (yn < 0 ? 1 : 2), d = au - (hw - 0.12);
            if (kr && y < k.y + 1 + rad * 0.5 && Math.abs(d) < rad + 0.12) { const s = d < 0 ? -yn : yn; out.nx = -k.dz * s; out.ny = 0; out.nz = k.dx * s; out.depth = rad + 0.12 - Math.abs(d); out.kind = 'duvar'; return out; }
            continue;
          }
          if (y < k.b - rad) continue;
          const yanD = hw + rad - au, altD = y - k.b + rad;                                // en kısa çıkış: yana ya da aşağı
          if (yanD < altD || k.b < -1e8) { out.nx = -k.dz * yn; out.ny = 0; out.nz = k.dx * yn; out.depth = yanD; } else { out.nx = 0; out.ny = -1; out.nz = 0; out.depth = altD; }
          out.kind = 'duvar';
          return out;
        }
        for (let j = ayD.bas[c]; j < ayD.bas[c + 1]; j++) {
          const a = ayak[ayD.ic[j]];
          if (y > a[6]) continue;
          const dx = x - a[0], dz = z - a[1], u = dx * a[4] + dz * a[5], v = dx * a[5] - dz * a[4], pu = a[2] + rad - Math.abs(u), pv = a[3] + rad - Math.abs(v);
          if (pu <= 0 || pv <= 0) continue;
          const s = pu < pv ? (u < 0 ? -1 : 1) : v < 0 ? -1 : 1;
          if (pu < pv) { out.nx = a[4] * s; out.nz = a[5] * s; out.depth = pu; } else { out.nx = a[5] * s; out.nz = -a[4] * s; out.depth = pv; }
          out.ny = 0; out.kind = 'duvar';
          return out;
        }
        return null;
      },
      gorus(ax, ay, az, bx, by, bz) { const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 1.5)); for (let e = 1; e < n; e++) { const t = e / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t, c = D.kutu(x, z); if (c >= 0) for (let j = kd.bas[c]; j < kd.bas[c + 1]; j++) { const i = kd.ic[j], k = yer(i, x, z); if (k.t >= 0 && k.t <= 1 && Math.abs(k.u) < S[i][0].hw && y < k.y && y > k.b) return true; } } return false; },
      // uydu geldi: tabliyeyi görüntüdeki yol rengine yaklaştır (px: 256 x 256 piksel)
      boya(p, px) {
        const deg = new Set(), renk = (x, z) => { const i = Math.floor(((x - p.x0) / p.boy) * N2), j = Math.floor(((z - p.z0) / p.boy) * N2); if (i < 0 || j < 0 || i >= N2 || j >= N2) return null; const q = (j * N2 + i) * 4, f = (v) => Math.pow(v / 255, 2.2); return [f(px[q]), f(px[q + 1]), f(px[q + 2])]; };
        for (const [M, v, q, r] of ornek) {
          const a = renk(q.x, q.z), b = renk(r.x, r.z), C = M.o.geometry.attributes.color;
          for (const [c, k] of [[a, [0, 1]], [b, [2, 3]]]) if (c) { const l = (c[0] + c[1] + c[2]) / 3; for (const e of k) C.setXYZ(v + e, lerp(ASF[0], clamp(l * 0.6 + c[0] * 0.4, 0.05, 0.5), 0.6), lerp(ASF[1], clamp(l * 0.6 + c[1] * 0.4, 0.05, 0.5), 0.6), lerp(ASF[2], clamp(l * 0.6 + c[2] * 0.4, 0.05, 0.5), 0.6)); deg.add(C); }
        }
        for (const C of deg) C.needsUpdate = true;
      },
      birak() { for (const o of orgu) { w.scene.remove(o); o.geometry.dispose(); } mal.dispose(); },
    };
  }

  // yaya köprülerinin adları harita karosunun ayrı katmanındadır: yalnız köprü olan karolar okunur → [{ad, p}]
  async function kopruAdlari(G) {
    const A = UG.cografya, c = G.c, L = G.yollar.filter((y) => y.kopru && y.sinif === 'path' && Math.hypot(y.p[0], y.p[1]) < G.yari * 1.4), K = new Set(), o = [], b = c.boy(14);
    for (const y of L) K.add(Math.floor((y.p[0] - c.karoX(14, 0)) / b) + '/' + Math.floor((y.p[1] - c.karoZ(14, 0)) / b));
    for (const k of K) {
      const [tx, ty] = k.split('/').map(Number), v = await A.al(A.karoKok + '14/' + k + '.pbf').catch(() => null), t = v && A.karoOku(v, new Set(['transportation_name'])).transportation_name;
      if (t) for (const f of t.f) { const ad = f.o['name:tr'] || f.o.name; if (ad && TASAD.test(ad)) for (const g of f.g) { const p = []; for (let i = 0; i < g.length; i += 2) p.push(c.karoX(14, tx) + (g[i] / t.ext) * b, c.karoZ(14, ty) + (g[i + 1] / t.ext) * b); o.push({ ad, p }); } }
    }
    return o;
  }

  /* ---------- çim: kameranın çevresinde 5 m'lik hücreler; kamera ilerledikçe arkada kalan hücre öne geçer ---------- */
  function cimler(w, G, D, Kp, A, un) {
    const HU = 5, YN = 6, N = YN * 2 + 1, ayar = { dusuk: 0, orta: 48, yuksek: 80 }, P = [], T = [], ix = [];
    let ad = 0, buf = null, geo = null, o = null, kirli = 0, ci0 = 1e9, cj0 = 0;
    // üç dışa yatık yaprak levhası ve bir yatay öbek (eğitim sahasındaki çimle aynı doku)
    for (let i = 0; i < 3; i++) { const a = i * 1.047 + 0.3, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, u = i % 2 ? 0.7 : -0.7, b = i * 4; P.push(-c, 0, -s, c, 0, s, c * 1.25 - s * u, 1, s * 1.25 + c * u, -c * 1.25 - s * u, 1, -s * 1.25 + c * u); T.push(0.01, 0, 0.49, 0, 0.49, 1, 0.01, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    P.push(-0.74, 0.5, -0.74, 0.74, 0.5, -0.74, 0.74, 0.5, 0.74, -0.74, 0.5, 0.74); T.push(0.51, 0, 0.99, 0, 0.99, 1, 0.51, 1); ix.push(12, 14, 13, 12, 15, 14);
    const mal = yesil('cim', un, { map: UG.tex.map.tuft, alphaTest: 0.4, side: THREE.DoubleSide }, '', 'coz(); vec3 objectNormal = vec3(0.0, 1.0, 0.0);', `
float g = 1.0 - smoothstep(18.0, 29.5, distance(a0.xyz, uKam)), c1 = cos(dn), s1 = sin(dn), es = sin(uTime * 1.9 + a0.x * 0.35 + a0.z * 0.21) * 0.07 + sin(uTime * 3.3 + a0.z * 0.6) * 0.03;
vec3 transformed = don(position, c1, s1) * vec3(0.3 + srk * 0.24, a0.w, 0.3 + srk * 0.24) * (0.35 + 0.65 * g);
transformed += a0.xyz + vec3(es, 0.0, es * 0.6) * position.y * a0.w * 2.0;
vTon = a1.yzw * bulut(a0.xz) * (uv.x > 0.5 ? 1.0 : 0.62 + 0.5 * uv.y); vEk = vec3(g, uKar * uv.y * 0.8, 1.0);`, '', `
if (vEk.x < 0.02 || (vEk.x < 1.0 && vEk.x <= serp(gl_FragCoord.xy))) discard;
vec4 texelColor = mapTexelToLinear(texture2D(map, vUv)); diffuseColor = vec4(boya(texelColor.rgb), texelColor.a);`);
    const kuyruk = [], rn = [0, 0, 0], L3 = (v) => Math.pow(v / 255, 2.2), ORT = [0.085, 0.15, 0.02], DOG = A.ik.tip === 'kuzey' ? [0.085, 0.15, 0.035] : A.ik.tip === 'ic' ? [0.19, 0.185, 0.075] : [0.125, 0.155, 0.045];
    const kur = () => {
      if (o) { w.scene.remove(o); geo.dispose(); w.vegMats = w.vegMats.filter((m) => m !== mal); o = null; }
      if (!ad) return;
      geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); geo.setIndex(ix);
      buf = new THREE.InstancedInterleavedBuffer(new Float32Array(N * N * ad * 8), 8); buf.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('a0', new THREE.InterleavedBufferAttribute(buf, 4, 0)); geo.setAttribute('a1', new THREE.InterleavedBufferAttribute(buf, 4, 4)); geo.instanceCount = N * N * ad;
      o = new THREE.Mesh(geo, mal); o.name = 'bitki-cim'; o.frustumCulled = false; o.matrixAutoUpdate = false; o.receiveShadow = true; o.visible = false;
      w.scene.add(o); w.vegMats.push(mal); mal.alphaToCoverage = !!w.post; ci0 = 1e9;
    };
    // çim öbek öbek büyür: her hücrede birkaç öbek, ortası sık ve uzun, kıyısı seyrek
    const doldur = (i, j) => {
      const a = buf.array, q0 = (((j % N) + N) % N) * N + (((i % N) + N) % N), r = U.rng(Math.imul(i, 73856093) ^ Math.imul(j, 83492791)), Q = A.parca((i + 0.5) * HU, (j + 0.5) * HU), uy = Q && Q.d === 2;
      let ox = 0, oz = 0, R = 1, kod = 0, t = 0;
      for (let k = 0, b = q0 * ad * 8; k < ad; k++, b += 8) {
        if (k % 16 === 0) {
          ox = (i + r()) * HU; oz = (j + r()) * HU; R = 0.8 + r() * 1.3; t = D.ortu(ox, oz);
          kod = t === 13 || t === 9 || t === 10 ? 0 : uy ? Math.max(ss(40, 110, A.deger(Q, 'cim', ox, oz)), t === 3 ? 0.75 : t === 2 ? 0.55 : 0) : [0.3, 0.8, 1, 0.95, 0.5, 0.8, 0.12, 0.35, 0.6, 0, 0, 0.12, 0.3][t] * (A.ik.tip === 'ic' && t !== 3 ? 0.6 : 1);
          if (r() > kod) kod = 0;
        }
        const u = r(), g = r() * 6.2832, k2 = r(), dn = Math.floor(r() * 64), x = ox + Math.cos(g) * R * Math.sqrt(u), z = oz + Math.sin(g) * R * Math.sqrt(u);
        a[b + 3] = 0;
        if (!kod || D.yolPay(x, z, 2) < 0.3 || D.binaPay(x, z) < 0.3 || Kp.kapali(x, z, 0)) continue;
        const renk = uy && w.renk(x, z, rn), ton = 0.8 + k2 * 0.34, ye = t === 3 || t === 2 ? 0.35 : 0.55;
        a[b] = x; a[b + 1] = w.heightAt(x, z) - 0.03; a[b + 2] = z; a[b + 3] = (0.2 + k2 * 0.2) * (1.15 - 0.6 * u) * (t === 3 || t === 11 ? 0.75 : 1); a[b + 4] = dn + k2 * 0.99;
        for (let c = 0; c < 3; c++) a[b + 5 + c] = Math.min(3, (renk ? lerp(DOG[c], L3(rn[c]), ye) : DOG[c]) / ORT[c]) * ton;
      }
    };
    return {
      kalite(q) { const n = ayar[q] !== undefined ? ayar[q] : 20; if (n !== ad) { ad = n; kur(); } },
      yenile() { ci0 = 1e9; },
      guncelle(c, ms) {
        if (!o) return;
        o.visible = c.y - w.heightAt(c.x, c.z) < 44 && !w.thermal;
        if (!o.visible) return;
        const ci = Math.floor(c.x / HU), cj = Math.floor(c.z / HU), t = performance.now();
        if (ci !== ci0 || cj !== cj0) {
          for (let j = cj - YN; j <= cj + YN; j++) for (let i = ci - YN; i <= ci + YN; i++) if (ci0 > 1e8 || Math.abs(i - ci0) > YN || Math.abs(j - cj0) > YN) kuyruk.push(i, j);
          ci0 = ci; cj0 = cj;
        }
        let n = 0;
        while (kuyruk.length && performance.now() - t < ms) { const j = kuyruk.pop(), i = kuyruk.pop(); if (Math.abs(i - ci) <= YN && Math.abs(j - cj) <= YN) { doldur(i, j); n++; } }
        if (n) kirli++;
        if (kirli && (!kuyruk.length || kirli > 5)) { kirli = 0; buf.needsUpdate = true; }
      },
      birak() { ad = 0; kur(); mal.dispose(); },
    };
  }

  /* ---------- gece ışıkları: far, stop, lamba parıltısı ve yere düşen ışık. a0 = [x, y, z, yarı boy], a1 = [renk, tür: 0 parıltı, 1 yerdeki leke], a2 = [yön x, yön z, eğim, uzunluk oranı] ---------- */
  function isikMal(un) {
    return new THREE.ShaderMaterial({
      uniforms: { uKam: un.uKam, uHdr: un.uHdr, uSis: un.uSis }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: `attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; uniform vec3 uKam; uniform float uHdr, uSis; varying vec2 vU; varying vec4 vR;
void main() {
  vec3 p = a0.xyz, k = uKam - p; float d = length(k), g = exp(-uSis * uSis * d * d * 0.6); k /= d; vU = position.xy;
  if (a1.w < 0.5) {
    float b = max(a0.w, d * 0.0021); g *= mix(1.0, 0.55, step(a0.w, b * 0.999));
    if (dot(a2.xy, a2.xy) > 0.1) g *= smoothstep(-0.05, 0.6, dot(k.xz, a2.xy));
    vec3 r = normalize(vec3(k.z, 0.0, -k.x)); p += k * min(0.5, d * 0.3) + (r * position.x + cross(k, r) * position.y) * b; vR = vec4(a1.rgb * g * mix(1.0, 3.4, uHdr), 0.0);
  } else {
    float y = position.y * a0.w * a2.w; p += vec3(a2.x * y - a2.y * position.x * a0.w, a2.z * y, a2.y * y + a2.x * position.x * a0.w); vR = vec4(a1.rgb * g * mix(1.0, 1.5, uHdr) * (1.0 - smoothstep(180.0, 330.0, d)), 1.0);
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
      fragmentShader: `varying vec2 vU; varying vec4 vR;
void main() { float r = 1.0 - min(1.0, length(vU)); r = vR.w > 0.5 ? r * r * (1.6 - 0.6 * r) : r * r * r * 0.7 + 2.0 * pow(r, 14.0); if (r < 0.004) discard; gl_FragColor = vec4(vR.rgb * r, 1.0);
#include <encodings_fragment>
}`,
    });
  }
  function isikDemeti(w, mal, en, ad) {
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(new Float32Array(en * 12), 12), a = b.array;
    b.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < 3; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(b, 4, i * 4));
    const o = new THREE.Mesh(g, mal);
    o.name = 'bitki-' + ad; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 4; o.visible = false; g.instanceCount = 0;
    w.scene.add(o); w.nightOnly.push(o);
    let n = 0;
    return {
      o, bas() { n = 0; },
      ekle(x, y, z, boy, r, gr, bl, tur, dx, dz, eg, oran) { if (n >= en) return; const i = n++ * 12; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = boy; a[i + 4] = r; a[i + 5] = gr; a[i + 6] = bl; a[i + 7] = tur; a[i + 8] = dx; a[i + 9] = dz; a[i + 10] = eg; a[i + 11] = oran; },
      bitir() { g.instanceCount = n; b.updateRange.offset = 0; b.updateRange.count = n * 12; b.needsUpdate = true; },
      birak() { w.scene.remove(o); g.dispose(); w.nightOnly = w.nightOnly.filter((q) => q !== o); },
    };
  }

  /* ---------- örülen biçimler: taşıtlar ve sokak lambası. aB: 0 düz renk, 1 boya, 2 cam, 3 ön ışık, 4 arka ışık, 5 lamba başı; buçuklular uzaktaki kutunun kabini ---------- */
  const CAM = 0x10171c, LASTIK = 0x141516, JANT = 0x8a8f93, PLASTIK = 0x1d2022;
  function orgu() {
    const P = [], N = [], C = [], B = [];
    const o = {
      ucgen(a, b, c, renk, f, m) {                                                        // yüz, parçanın ortasından (m) dışa bakar
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, t = n[0] * (a[0] - m[0]) + n[1] * (a[1] - m[1]) + n[2] * (a[2] - m[2]) < 0 ? -1 : 1, r = U.col(renk);
        for (const p of t < 0 ? [a, c, b] : [a, b, c]) { P.push(p[0], p[1], p[2]); N.push((n[0] / l) * t, (n[1] / l) * t, (n[2] / l) * t); C.push(r.r, r.g, r.b); B.push(f); }
      },
      dort(a, b, c, d, renk, f, m) { o.ucgen(a, b, c, renk, f, m); o.ucgen(a, c, d, renk, f, m); },
      // yandan görünüş: q = [z, y, içe pay] köşeleri; hal: her kenarın yüzü [renk, tür], yan: iki yan yüz
      govde(q, en, hal, yan) {
        const n = q.length, k = (i, s) => [s * (en - (q[i % n][2] || 0)), q[i % n][1], q[i % n][0]], m = [0, 0, 0];
        for (const p of q) { m[1] += p[1] / n; m[2] += p[0] / n; }
        for (let i = 0; i < n; i++) { const h = hal[Math.min(i, hal.length - 1)]; o.dort(k(i, 1), k(i, -1), k(i + 1, -1), k(i + 1, 1), h[0], h[1], m); }
        for (const s of [-1, 1]) for (let i = 1; i < n - 1; i++) o.ucgen(k(0, s), k(i, s), k(i + 1, s), yan[0], yan[1], m);
      },
      kutu(x, y, z, a, b, c, renk, f) { o.govde([[z - c / 2, y - b / 2], [z - c / 2, y + b / 2], [z + c / 2, y + b / 2], [z + c / 2, y - b / 2]].map((p) => p), a / 2, [[renk, f || 0]], [renk, f || 0]); if (x) for (let i = P.length - 36 * 3; i < P.length; i += 3) P[i] += x; },
      teker(x, z, r, en) {
        const s = Math.sign(x), n = 9, p = (i, q, d) => [x + s * d, r + Math.sin((i / n) * PI2) * q, z + Math.cos((i / n) * PI2) * q], m = [x - s * en, r, z];
        for (let i = 0; i < n; i++) { o.dort(p(i, r, 0), p(i + 1, r, 0), p(i + 1, r, -en), p(i, r, -en), LASTIK, 0, [x - s * en / 2, r, z]); o.ucgen(p(0, 0, 0.004), p(i, r, 0), p(i + 1, r, 0), LASTIK, 0, m); o.ucgen(p(0, 0, 0.03), p(i, r * 0.62, 0.012), p(i + 1, r * 0.62, 0.012), JANT, 0, m); }
      },
      // yan yüzde düz levha (cam, çamurluk boşluğu): iki yana birden
      yan(x, z0, z1, y0, y1, renk, f, ic) { for (const s of [-1, 1]) o.dort([s * x, y0, z0], [s * x, y0, z1], [s * (x - (ic || 0)), y1, z1], [s * (x - (ic || 0)), y1, z0], renk, f, [0, y0, (z0 + z1) / 2]); },
      yuz(z, x0, x1, y0, y1, renk, f, dz) { const m = [0, y0, 0]; o.dort([x0, y0, z], [x1, y0, z], [x1, y1, z + (dz || 0)], [x0, y1, z + (dz || 0)], renk, f, m); },
      cift(z, x0, x1, y0, y1, renk, f) { o.yuz(z, x0, x1, y0, y1, renk, f); o.yuz(z, -x1, -x0, y0, y1, renk, f); },
      bitir() { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('color', f(C, 3)); g.setAttribute('aB', f(B, 1)); return g; },
    };
    return o;
  }
  const BY = [0xffffff, 1], CM = [CAM, 2], PL = [PLASTIK, 0];
  const TASITLAR = [
    (o) => {                                                                              // otomobil
      o.govde([[-2.08, 0.24, 0.06], [-2.15, 0.5, 0.05], [-2.06, 0.72, 0.09], [-1.02, 0.9, 0.05], [1.42, 0.95, 0.05], [2.06, 0.93, 0.1], [2.15, 0.55, 0.05], [2.08, 0.26, 0.06]], 0.89, [PL, BY, BY, BY, BY, BY, PL, PL], BY);
      o.govde([[-1.08, 0.88, 0.09], [-0.32, 1.4, 0.25], [0.78, 1.44, 0.25], [1.62, 0.94, 0.12]], 0.89, [CM, BY, CM, CM], CM);
      o.yan(0.815, 0.12, 0.22, 0.92, 1.42, 0xffffff, 1, 0.165);
      for (const z of [-1.32, 1.28]) { o.yan(0.893, z - 0.4, z + 0.4, 0.2, 0.68, 0x0b0c0d, 0); for (const s of [-0.9, 0.9]) o.teker(s, z, 0.325, 0.22); }
      o.cift(-2.13, 0.46, 0.8, 0.56, 0.7, 0xdfe3e2, 3); o.cift(2.135, 0.48, 0.82, 0.68, 0.84, 0x7e1510, 4);
      o.yuz(-2.165, -0.4, 0.4, 0.34, 0.5, 0x101112, 0); o.yuz(-2.17, -0.26, 0.26, 0.4, 0.5, 0xe4e4e0, 0); o.yuz(2.165, -0.26, 0.26, 0.6, 0.71, 0xe4e4e0, 0);
      for (const s of [-1, 1]) o.kutu(s * 0.95, 0.98, -0.72, 0.18, 0.12, 0.1, 0xffffff, 1);
    },
    (o) => {                                                                              // minibüs
      o.govde([[-2.86, 0.32, 0.08], [-2.95, 0.62, 0.05], [-2.84, 1.02, 0.06], [-2.2, 1.26, 0.04], [-1.42, 2.28, 0.17], [-1.0, 2.44, 0.2], [2.72, 2.46, 0.2], [2.93, 1.2, 0.03], [2.93, 0.34, 0.05]], 1.01, [PL, BY, BY, CM, BY, BY, BY, BY, PL], BY);
      o.yan(0.985, -1.72, -0.78, 1.32, 2.02, CAM, 2, 0.1); o.yan(0.985, -0.66, 2.62, 1.34, 2.02, CAM, 2, 0.1);
      o.yuz(2.92, -0.78, 0.78, 1.36, 2.1, CAM, 2, -0.12);
      for (const z of [-1.92, 1.72]) { o.yan(1.013, z - 0.44, z + 0.44, 0.24, 0.8, 0x0b0c0d, 0); for (const s of [-1.02, 1.02]) o.teker(s, z, 0.36, 0.24); }
      o.cift(-2.95, 0.55, 0.88, 0.72, 0.94, 0xdfe3e2, 3); o.cift(2.945, 0.8, 0.95, 0.75, 1.25, 0x7e1510, 4);
      o.yuz(-2.965, -0.5, 0.5, 0.45, 0.8, 0x15181a, 0); o.yuz(2.95, -0.26, 0.26, 0.6, 0.72, 0xe4e4e0, 0);
      for (const s of [-1, 1]) o.kutu(s * 1.1, 1.5, -1.95, 0.16, 0.3, 0.1, PLASTIK, 0);
    },
    (o) => {                                                                              // kapalı kasa kamyon
      o.kutu(0, 0.78, 0.4, 0.9, 0.3, 6.6, 0x26292b, 0);
      o.govde([[-3.82, 0.45, 0.08], [-3.93, 0.9, 0.05], [-3.86, 1.42, 0.05], [-3.55, 2.42, 0.14], [-3.2, 2.55, 0.16], [-2.12, 2.55, 0.14], [-2.12, 0.6, 0.04]], 1.16, [PL, BY, CM, BY, BY, BY, PL], BY);
      o.yan(1.13, -3.42, -2.5, 1.45, 2.2, CAM, 2, 0.08);
      o.kutu(0, 2.06, 0.98, 2.36, 2.24, 5.8, 0xd9d7cf, 0); o.yan(1.185, -1.92, 3.88, 0.92, 1.02, 0x4b5054, 0); o.yan(1.185, -1.92, 3.88, 3.08, 3.18, 0x4b5054, 0);
      o.yuz(3.885, -0.02, 0.02, 1.0, 3.1, 0x5a5f62, 0); o.kutu(0, 0.58, 3.7, 2.2, 0.16, 0.1, 0x33373a, 0);
      for (const z of [-2.9, 2.3]) for (const s of [-1.17, 1.17]) o.teker(s, z, 0.46, 0.34);
      o.cift(-3.935, 0.68, 1.02, 0.72, 0.92, 0xdfe3e2, 3); o.cift(3.89, 0.82, 1.1, 0.66, 0.84, 0x7e1510, 4);
      for (const s of [-1, 1]) o.kutu(s * 1.27, 1.95, -3.62, 0.16, 0.46, 0.1, PLASTIK, 0);
    },
    (o) => {                                                                              // sokak lambası (8,5 m; kolu +z yönünde)
      for (let i = 0; i < 6; i++) { const p = (k, r, y) => [Math.cos((k / 6) * PI2) * r, y, Math.sin((k / 6) * PI2) * r], q = (k, r, z, y) => [Math.cos((k / 6) * PI2) * r, y + Math.sin((k / 6) * PI2) * r, z]; o.dort(p(i, 0.11, -0.4), p(i + 1, 0.11, -0.4), p(i + 1, 0.06, 8.3), p(i, 0.06, 8.3), 0x7f868a, 0, [0, 4, 0]); if (i % 2) o.dort(q(i, 0.05, -0.05, 8.25), q(i + 2, 0.05, -0.05, 8.25), q(i + 2, 0.035, 1.75, 8.6), q(i, 0.035, 1.75, 8.6), 0x7f868a, 0, [0, 8.42, 0.85]); }
      o.kutu(0, 0.25, 0, 0.34, 0.5, 0.34, 0x8d8f8c, 0); o.kutu(0, 8.62, 1.95, 0.3, 0.09, 0.75, 0x6d7478, 0); o.kutu(0, 8.56, 2, 0.24, 0.05, 0.56, 0xf1efe4, 5);
    },
    (o) => {                                                                              // uzaktaki taşıt: birim kutu, camlı kabin
      o.govde([[-0.5, 0.14, 0.02], [-0.48, 0.5, 0.04], [-0.3, 0.63, 0.03], [0.42, 0.64, 0.03], [0.5, 0.58, 0.04], [0.5, 0.14, 0.02]], 0.5, [BY], BY);
      o.govde([[-0.26, 0.62, 0.06], [-0.1, 0.99, 0.13], [0.2, 1, 0.13], [0.38, 0.64, 0.06]], 0.5, [[CAM, 2.5], [0xffffff, 1.5], [CAM, 2.5], [CAM, 2.5]], [CAM, 2.5]);
    },
  ];
  function tasitMal(un) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08, envMapIntensity: 0.85, emissive: 0x000000 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uGece: un.uGece, uKam: un.uKam, uHdr: un.uHdr });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aB; attribute vec2 iE; varying float vB; varying vec2 vE; varying vec3 vWP; varying vec3 vWN;')
        .replace('#include <color_vertex>', 'vB = floor(aB); vE = iE; vColor = color;\n#ifdef USE_INSTANCING_COLOR\nif (vB == 1.0) vColor *= instanceColor;\n#endif')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (iE.x > 1.5 && fract(aB) > 0.25) { transformed.z = sign(transformed.z + 0.05) * 0.49; transformed.y = transformed.y < 0.8 ? 0.42 : 1.0; }\n#ifdef USE_INSTANCING\nvWP = (instanceMatrix * vec4(transformed, 1.0)).xyz; vWN = mat3(instanceMatrix) * normal;\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGece, uHdr; varying float vB; varying vec2 vE; varying vec3 vWP; varying vec3 vWN;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat tb = floor(vB + 0.5); roughnessFactor = tb == 1.0 ? 0.34 : tb == 2.0 ? 0.08 : 0.75;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vE.y; float hk = mix(1.0, 3.0, uHdr);\nif (tb == 3.0) totalEmissiveRadiance += vec3(1.0, 0.94, 0.8) * uGece * step(0.5, vE.y) * hk;\nif (tb == 4.0) totalEmissiveRadiance += vec3(0.9, 0.05, 0.03) * step(0.5, vE.y) * (min(1.0, vE.x) * 0.9 + uGece * 0.45) * hk;\nif (tb == 5.0) totalEmissiveRadiance += vec3(1.0, 0.85, 0.6) * uGece * hk;');
      if (UG.yuzey) UG.yuzey(sh, { wp: 'vWP', wn: 'vWN' });
    };
    m.customProgramCacheKey = () => 'bitki-tasit' + (UG.yuzey ? 1 : 0);
    return m;
  }
  // örnekli taşıt kümesi: her örnek konum, yön, eğim, renk, [fren, ısı] taşır
  function kume(w, k, mal, en, ad, golge) {
    const b = orgu();
    TASITLAR[k](b);
    const g = b.bitir(), o = new THREE.InstancedMesh(g, mal, en), iE = new THREE.InstancedBufferAttribute(new Float32Array(en * 2), 2), M = o.instanceMatrix.array;
    o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(en * 3).fill(1), 3);
    g.setAttribute('iE', iE);
    for (const a of [o.instanceMatrix, o.instanceColor, iE]) a.setUsage(THREE.DynamicDrawUsage);
    o.name = 'bitki-' + ad; o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = !!golge; o.receiveShadow = !!golge; o.count = 0; o.visible = false;
    w.scene.add(o);
    let n = 0;
    return {
      o, bas() { n = 0; },
      ekle(x, y, z, dx, dz, eg, renk, fren, isi, a, h, l) {
        if (n >= en) return;
        const i = n * 16, c = 1 / Math.sqrt(1 + eg * eg), s = eg * c;
        M[i] = -dz * a; M[i + 1] = 0; M[i + 2] = dx * a; M[i + 4] = -dx * s * h; M[i + 5] = c * h; M[i + 6] = -dz * s * h; M[i + 8] = -dx * c * l; M[i + 9] = -s * l; M[i + 10] = -dz * c * l; M[i + 12] = x; M[i + 13] = y; M[i + 14] = z; M[i + 15] = 1;
        o.instanceColor.array.set(renk, n * 3); iE.array[n * 2] = fren; iE.array[n * 2 + 1] = isi; n++;
      },
      bitir() { o.count = n; o.visible = n > 0; if (n) for (const [a, m] of [[o.instanceMatrix, 16], [o.instanceColor, 3], [iE, 2]]) { a.updateRange.offset = 0; a.updateRange.count = n * m; a.needsUpdate = true; } },
      birak() { w.scene.remove(o); g.dispose(); o.dispose(); },
    };
  }

  /* ---------- yol ağı: çizgiler kavşaklarda bölünür, her yön ve şerit ayrı bir çizgidir (sağdan akar) ---------- */
  const donus = (ax, az, bx, bz) => Math.atan2(ax * bz - az * bx, ax * bx + az * bz);     // iki yön arasındaki açı; + sağa
  const boyOf = (p) => { let L = 0; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return L; };
  // çizginin a ile b metreleri arası
  function kirp(p, a, b) {
    const o = [];
    let s = 0;
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2], z = p[i - 1], dx = p[i] - x, dz = p[i + 1] - z, l = Math.hypot(dx, dz), e = s + l;
      if (l > 0.01 && e > a && s < b) { const t = Math.max(0, (a - s) / l), u = Math.min(1, (b - s) / l); if (!o.length) o.push(x + dx * t, z + dz * t); o.push(x + dx * u, z + dz * u); }
      s = e;
    }
    return o;
  }
  // noktanın çizgiye uzaklığı
  const uzak = (q, x, z) => { let e = 1e18; for (let j = 2; j < q.length; j += 2) { const dx = q[j] - q[j - 2], dz = q[j + 1] - q[j - 1], t = clamp(((x - q[j - 2]) * dx + (z - q[j - 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), u = x - q[j - 2] - dx * t, v = z - q[j - 1] - dz * t; e = Math.min(e, u * u + v * v); } return Math.sqrt(e); };
  // keskin köşeleri yuvarlat
  function yumusat(p) {
    const o = [p[0], p[1]];
    for (let i = 2; i < p.length - 2; i += 2) {
      const ax = p[i] - p[i - 2], az = p[i + 1] - p[i - 1], bx = p[i + 2] - p[i], bz = p[i + 3] - p[i + 1], la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      if (Math.abs(donus(ax, az, bx, bz)) < 0.2) { o.push(p[i], p[i + 1]); continue; }
      const c = Math.min(8, la * 0.45, lb * 0.45), x0 = p[i] - (ax / la) * c, z0 = p[i + 1] - (az / la) * c, x1 = p[i] + (bx / lb) * c, z1 = p[i + 1] + (bz / lb) * c;
      for (const t of [0, 0.25, 0.5, 0.75, 1]) { const u = 1 - t; o.push(x0 * u * u + 2 * p[i] * u * t + x1 * t * t, z0 * u * u + 2 * p[i + 1] * u * t + z1 * t * t); }
    }
    o.push(p[p.length - 2], p[p.length - 1]);
    return o;
  }
  // çizginin sağına of metre kaydırılmışı; iç köşede geri giden noktalar atılır
  function yana(p, of) {
    const o = [], n = p.length;
    for (let i = 0; i < n; i += 2) {
      const a = Math.max(0, i - 2), b = Math.min(n - 2, i + 2), ax = p[i] - p[a], az = p[i + 1] - p[a + 1], bx = p[b] - p[i], bz = p[b + 1] - p[i + 1], la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1;
      const ux = (i ? ax / la : 0) + (b > i ? bx / lb : 0), uz = (i ? az / la : 0) + (b > i ? bz / lb : 0), l = Math.hypot(ux, uz) || 1, m = i && b > i ? Math.min(1.4, 2 / l) : 1, x = p[i] - (uz / l) * of * m, z = p[i + 1] + (ux / l) * of * m, k = o.length;
      if (k && (x - o[k - 2]) * ux + (z - o[k - 1]) * uz < 0.05) continue;
      o.push(x, z);
    }
    return o;
  }
  // gidilecek çizgi: x, z, s (uzaklık), v (noktadaki en yüksek hız: dönemeçten önce yavaşlar)
  function hat(p, hiz) {
    const n = p.length / 2, x = new Float32Array(n), z = new Float32Array(n), s = new Float32Array(n), v = new Float32Array(n).fill(hiz);
    for (let i = 0; i < n; i++) { x[i] = p[i * 2]; z[i] = p[i * 2 + 1]; if (i) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]); }
    for (let i = 1; i < n - 1; i++) { const a = Math.abs(donus(x[i] - x[i - 1], z[i] - z[i - 1], x[i + 1] - x[i], z[i + 1] - z[i])); if (a > 0.02) v[i] = Math.max(2.2, Math.min(hiz, Math.sqrt((2.3 * Math.min(12, (s[i + 1] - s[i - 1]) / 2)) / a))); }
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 4 * (s[i + 1] - s[i])));
    return { p, x, z, s, v, L: s[n - 1], ar: [] };
  }

  const noktaAt = (p, s) => { for (let i = 2; i < p.length; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); if (s <= l) return [p[i - 2] + ((p[i] - p[i - 2]) * s) / (l || 1), p[i - 1] + ((p[i + 1] - p[i - 1]) * s) / (l || 1)]; s -= l; } return null; };
  // a şeridinden b'nin yoluna girerken hangi şeride: düz giden kendi şeridinde kalır, sağa dönen sağa, sola dönen sola
  const uygun = (a, b) => { const t = donus(a.d1[0], a.d1[1], b.d0[0], b.d0[1]); return Math.abs(t) < 0.6 ? Math.min(a.k, b.n - 1) : t > 0 ? 0 : b.n - 1; };
  // N kavşağında a şeridinin ucundan b şeridinin başına çizilen eğri; dönel kavşakta adanın çevresinden, saat yönünün tersine
  function gecis(N, a, b) {
    const m = a.p.length, x0 = a.p[m - 2], z0 = a.p[m - 1], x1 = b.p[0], z1 = b.p[1], k = Math.hypot(x1 - x0, z1 - z0) * 0.42, H = N.hal, p = [];
    if (H && uzak([x0, z0, x1, z1], H[0], H[1]) < H[2] + 1) {
      const a0 = Math.atan2(z0 - H[1], x0 - H[0]);
      let f = a0 - Math.atan2(z1 - H[1], x1 - H[0]);
      while (f < 0.35) f += PI2;
      const g = Math.min(0.5, f * 0.25), n = Math.ceil(f / 0.35);
      p.push(x0, z0);
      for (let i = 0; i <= n; i++) { const q = a0 - g - ((f - 2 * g) * i) / n; p.push(H[0] + Math.cos(q) * H[2], H[1] + Math.sin(q) * H[2]); }
      p.push(x1, z1);
    } else for (let i = 0; i <= 10; i++) { const t = i / 10, u = 1 - t, q = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; p.push(q[0] * x0 + q[1] * (x0 + a.d1[0] * k) + q[2] * (x1 - b.d0[0] * k) + q[3] * x1, q[0] * z0 + q[1] * (z0 + a.d1[1] * k) + q[2] * (z1 - b.d0[1] * k) + q[3] * z1); }
    return p;
  }

  function yolAgi(w, G, D) {
    const dahil = (y) => YOL[y.sinif] && YOL[y.sinif][3] > 0, M = D.sy.length, dam = new Int32Array(M).fill(-1), kesi = D.yol.map(() => []), X1 = D.X0 + D.GX - 6, Z1 = D.Z0 + D.GZ - 6, icte = (x, z) => x > D.X0 + 6 && z > D.Z0 + 6 && x < X1 && z < Z1;
    // kesişmeler ve bir yolun ucunun ötekine değdiği yerler
    for (let a = 0; a < M; a++) {
      const ya = D.sy[a], A = D.yol[ya];
      if (!dahil(A)) continue;
      const q = a * 4, ax = D.sx[q], az = D.sx[q + 1], ex = D.sx[q + 2] - ax, ez = D.sx[q + 3] - az, la = Math.hypot(ex, ez) || 1, m = Math.ceil(la / 20), uc0 = !a || D.sy[a - 1] !== ya, uc1 = a === M - 1 || D.sy[a + 1] !== ya;
      for (let i = 0; i <= m; i++) {
        const c = D.kutu(ax + (ex * i) / m, az + (ez * i) / m);
        if (c >= 0) for (let j = D.YD.bas[c]; j < D.YD.bas[c + 1]; j++) {
          const b = D.YD.ic[j], yb = D.sy[b], C = D.yol[yb];
          if (yb === ya || dam[b] === a || !dahil(C) || !C.kopru !== !A.kopru) continue;
          dam[b] = a;
          const r = b * 4, bx = D.sx[r], bz = D.sx[r + 1], fx = D.sx[r + 2] - bx, fz = D.sx[r + 3] - bz, lb = Math.hypot(fx, fz) || 1, mm = ex * fz - ez * fx, pa = 3.5 / la, pb = 3.5 / lb;
          if (Math.abs(mm) > 0.15 * la * lb) { const t = ((bx - ax) * fz - (bz - az) * fx) / mm, u = ((bx - ax) * ez - (bz - az) * ex) / mm; if (t > -pa && t < 1 + pa && u > -pb && u < 1 + pb) kesi[ya].push(D.ss0[a] + clamp(t, 0, 1) * la); }
          for (let e = uc0 ? 0 : 1; e < (uc1 ? 2 : 1); e++) { const px = ax + ex * e, pz = az + ez * e, t = clamp(((px - bx) * fx + (pz - bz) * fz) / (lb * lb), 0, 1); if (Math.hypot(px - bx - fx * t, pz - bz - fz * t) < 3.5) kesi[yb].push(D.ss0[b] + t * lb); }
        }
      }
    }
    const dg = [], izg = new Map(), kn = [];
    const dugum = (x, z) => {
      const i = Math.round(x / 4), j = Math.round(z / 4);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = izg.get((i + a) * 65536 + j + b); if (L) for (const d of L) if (Math.hypot(d.x - x, d.z - z) < 4) return d; }
      const d = { x, z, u: null, k: [x, z, x, z], K: [], cik: [], gir: [], rez: [], on: null, bag: new Map() }, a = i * 65536 + j;
      if (!izg.has(a)) izg.set(a, []);
      izg.get(a).push(d); dg.push(d);
      return d;
    };
    const bol = (y, ks) => {
      const p = y.p, L = boyOf(p);
      let dn = 0;
      for (let i = 4; i < p.length; i += 2) dn += donus(p[i - 2] - p[i - 4], p[i - 1] - p[i - 3], p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      let halka = null;                                                                   // dönel kavşak: [ortası, yarıçapı]
      if (y.tekYon && Math.abs(dn) > 3.6 && L < 400) { let x = 0, z = 0, r = 0, n = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; n++; } x /= n; z /= n; for (let i = 0; i < p.length; i += 2) r += Math.hypot(p[i] - x, p[i + 1] - z) / n; if (r < 23) halka = [x, z, r]; }
      let q = [p[0], p[1]], s = 0, k = 0, son = 0;
      const kapat = () => {
        let i0 = 0, i1 = q.length;
        while (i0 < i1 && !icte(q[i0], q[i0 + 1])) i0 += 2;
        while (i1 > i0 && !icte(q[i1 - 2], q[i1 - 1])) i1 -= 2;
        const t = q.slice(i0, i1), l = boyOf(t);
        if (t.length < 4 || l < 1) return;
        for (let i = 0; i < t.length; i += 2) if (t[i] * t[i] + t[i + 1] * t[i + 1] < 90 && !(y.kopru || y.tunel)) return;      // kalkış yerinin üstünden araç geçmesin
        kn.push({ y, p: t, L: l, g: yariGen(y), halka, a: dugum(t[0], t[1]), b: dugum(t[t.length - 2], t[t.length - 1]), t: [0.5, 0.5] });
      };
      ks.sort((a, b) => a - b);
      for (let j = 2; j < p.length; j += 2) {
        const x = p[j - 2], z = p[j - 1], dx = p[j] - x, dz = p[j + 1] - z, l = Math.hypot(dx, dz);
        while (k < ks.length && ks[k] <= s + l) { const e = ks[k++], t = (e - s) / (l || 1); if (e - son < 3.5 || e > L - 3.5) continue; q.push(x + dx * t, z + dz * t); kapat(); q = [x + dx * t, z + dz * t]; son = e; }
        s += l; q.push(p[j], p[j + 1]);
      }
      kapat();
    };
    D.yol.forEach((y, i) => { if (dahil(y)) bol(y, kesi[i]); });
    for (const y of G.yollar) if (y.tunel && dahil(y)) bol(y, []);
    // yan yana giden yollar birbirinin üstüne taşmasın: yarı genişlik komşuya göre daralır
    for (const e of kn) if (e.g > 3.2) for (const m of [0.25, 0.5, 0.75]) {
      const k = kirp(e.p, e.L * m, e.L * m + 1), x = k[0], z = k[1], c = D.kutu(x, z);
      if (c >= 0) for (let j = D.YD.bas[c]; j < D.YD.bas[c + 1]; j++) {
        const q = D.YD.ic[j] * 4, i = D.sy[D.YD.ic[j]], Y = D.yol[i], bx = D.sx[q], bz = D.sx[q + 1], dx = D.sx[q + 2] - bx, dz = D.sx[q + 3] - bz;
        if (Y === e.y || !dahil(Y) || Math.abs(Math.sin(donus(k[2] - x, k[3] - z, dx, dz))) > 0.25) continue;
        const t = clamp(((x - bx) * dx + (z - bz) * dz) / (dx * dx + dz * dz || 1), 0, 1), u = Math.hypot(x - bx - dx * t, z - bz - dz * t);
        if (u > 3.5) e.g = Math.min(e.g, Math.max(2, (u * yariGen(e.y)) / (yariGen(e.y) + D.yg[i])));
      }
    }
    const seritler = (e) => { const y = e.y, Y = YOL[y.sinif], tek = y.tekYon || y.rampa, n = Math.max(1, Math.min(y.rampa ? 1 : Y[tek ? 4 : 5], Math.floor((tek ? 2 * e.g : e.g) / 2.75))), sg = tek ? (2 * e.g - 0.8) / n : (e.g - 0.4) / n; return Array.from({ length: n }, (_, k) => (tek ? (y.tekYon ? (n / 2 - 0.5 - k) * sg : 1.3) : n < 2 ? Math.max(1.5, e.g * 0.45) : e.g - 0.4 - sg * (k + 0.5))); };
    // kavşağa yaklaşan yolların birbirine değmeye başladığı yer: dur çizgisi
    const uctan = (e, u, m) => kirp(u ? ters(e.p) : e.p, 0, m), yonu = (e, u) => { const k = uctan(e, u, Math.min(14, e.L)), n = k.length, x = k[n - 2] - k[0], z = k[n - 1] - k[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    const ayrilma = (e, u, f, v) => {                                                    // dar açı: e yolunda f'ye değmeyen ilk nokta
      const p = uctan(e, u, Math.min(80, e.L)), q = uctan(f, v, 95), gen = e.g + f.g - 0.6;
      let s = 0;
      for (let i = 2; i < p.length; i += 2) {
        const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        for (let m = 0; m < l; m += 3) if (uzak(q, p[i - 2] + ((p[i] - p[i - 2]) * m) / l, p[i - 1] + ((p[i + 1] - p[i - 1]) * m) / l) > gen) return s + m + 1;
        s += l;
      }
      return s;
    };
    const payla = (d) => {
      const Y = d.K.map(([e, u]) => yonu(e, u)), n = Y.length;
      for (const [e, u] of d.K) e.t[u] = 0.5;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) {
        const th = Math.abs(donus(Y[i][0], Y[i][1], Y[j][0], Y[j][1])), [e, u] = d.K[i], [f, v] = d.K[j];
        let t = 0.5;
        if (th > 2.2) { const a = seritler(e), b = seritler(f); t += 2.4 * Math.max(...a.map((o, k) => Math.abs(o - b[Math.min(k, b.length - 1)]))); }   // şerit sayısı değişiyor: kayma uzun olsun
        if (th < 1.15) t = Math.max(t, ayrilma(e, u, f, v));
        else if (th < (n > 2 ? 2.7 : 1.8)) t = Math.max(t, 1.6 + (e.g + f.g) / (2 * Math.sin(th / 2)));
        e.t[u] = Math.max(e.t[u], t);
      }
    };
    // birbirine çok yakın düğümler (bölünmüş yol kavşağı, dönel kavşak, sıkışık katılım) tek kavşak olur
    const kok = (d) => { while (d.u) d = d.u; return d; };
    const birles = (e, en) => { const a = kok(e.a), b = kok(e.b), k = [Math.min(a.k[0], b.k[0]), Math.min(a.k[1], b.k[1]), Math.max(a.k[2], b.k[2]), Math.max(a.k[3], b.k[3])]; if (a === b || k[2] - k[0] > en || k[3] - k[1] > en) return false; b.u = a; a.k = k; a.yeni = true; if (b.hal) a.hal = b.hal; return true; };
    for (const e of kn) { if (e.halka) { e.a.hal = e.b.hal = e.halka; birles(e, 46); } else if (e.L < 15) birles(e, 27); }
    // her tur: kavşak payları → şeritler → dur çizgileri; iki kavşak arasına sığmayan parça kavşağa katılır
    const uclar = (h) => { const p = h.p, m = p.length; h.d0 = [p[2] - p[0], p[3] - p[1]]; h.d1 = [p[m - 2] - p[m - 4], p[m - 1] - p[m - 3]]; for (const d of [h.d0, h.d1]) { const l = Math.hypot(d[0], d[1]) || 1; d[0] /= l; d[1] /= l; } };
    const ser = (e) => {
      const y = e.y, c = Math.min(1, (e.L * 0.8) / (e.t[0] + e.t[1])), q = yumusat(kirp(e.p, e.t[0] * c, e.L - e.t[1] * c)), of = seritler(e), n = of.length;
      e.H = [];
      if (q.length >= 4) for (let yon = 0; yon < (y.tekYon ? 1 : 2); yon++) for (let k = 0; k < n; k++) { const h = { p: yana(yon ? ters(q) : q, of[k]), e, k, n, yon, var: true }; if (h.p.length >= 4) { uclar(h); e.H.push(h); } }
    };
    // dur çizgisi: şeridin ucu, başka şeritlerden gelenlerin kavşaktaki izinden dışarıda kalır; sığmayan parçaları kn'de işaretler
    const kisalt = (d) => {
      for (const a of d.gir) for (const b of d.cik) {
        if (a.e === b.e || uygun(a, b) !== b.k) continue;
        const q = gecis(d, a, b);
        for (const [L, u] of [[d.gir, 1], [d.cik, 0]]) for (const h of L) {
          if (h === a || h === b || (!u && h.e === b.e)) continue;
          const p = u ? ters(h.p) : h.p;
          let e = 0, bos = 0;
          for (let m = 0; m < 30 && bos < 2; m += 2) { const t = noktaAt(p, m); if (!t) { h.e.kisa = true; break; } if (uzak(q, t[0], t[1]) < 2.4) { e = m + 2; bos = 0; } else bos++; }
          if (!e) continue;
          const l = boyOf(h.p);
          if (l - e < 6) h.e.kisa = true;
          e = Math.min(e, l - 4);
          if (e > 0) { const t = kirp(h.p, u ? 0 : e, u ? l - e : l); if (t.length >= 4) { h.p = t; uclar(h); } }
        }
      }
    };
    let KN = kn;
    for (let tur = 0; tur < 6; tur++) {
      for (const d of dg) d.K.length = d.cik.length = d.gir.length = 0;
      KN = KN.filter((e) => { e.a = kok(e.a); e.b = kok(e.b); if (e.a === e.b && (e.L < 60 || e.halka)) return false; e.a.K.push([e, 0]); e.b.K.push([e, 1]); return true; });
      for (const d of dg) if (!d.u && (!tur || d.yeni)) payla(d);
      for (const e of KN) { if (!tur || e.a.yeni || e.b.yeni) ser(e); for (const h of e.H) { h.a = h.yon ? e.b : e.a; h.b = h.yon ? e.a : e.b; h.a.cik.push(h); h.b.gir.push(h); } }
      for (const d of dg) if (!d.u && d.K.length > 2 && (!tur || d.yeni || d.K.some(([e, u]) => (u ? e.a : e.b).yeni))) { kisalt(d); kisalt(d); }
      // aynı kavşağa bitişik inen şeritler: kısaysa parça kavşağa katılır, uzunsa küçük yolunki kapanır
      for (const d of dg) if (!d.u && d.K.length > 1) for (const [L, u] of [[d.gir, 1], [d.cik, 0]]) for (const h of L) for (const g of L) {
        const m = u ? h.p.length - 2 : 0;
        if (h.e === g.e || !h.e.y.tunel !== !g.e.y.tunel || uzak(g.p, h.p[m], h.p[m + 1]) > 2.2) continue;
        const z = h.e.g < g.e.g || (h.e.g === g.e.g && h.e.L < g.e.L) ? h.e : g.e;
        if (z.L < 45) z.kisa = true; else z.kapa = true;
      }
      for (const d of dg) d.yeni = false;
      let n = 0;
      for (const e of KN) if ((e.kisa || e.t[0] + e.t[1] > e.L - 7) && birles(e, tur < 3 ? 48 : 70)) n++;
      if (!n) break;
      for (const e of KN) e.kisa = e.kapa = false;
    }
    let S = [];
    for (const e of KN) if (!e.kapa) S.push(...e.H); else for (const h of e.H) h.var = false;
    S = S.map((h) => {
      const y = h.e.y;
      Object.assign(h, hat(h.p, y.rampa ? Math.min(11, YOL[y.sinif][2]) : YOL[y.sinif][2]), { sk: YOL[y.sinif][3], kop: !!y.kopru, tun: !!y.tunel, son: null });
      return h;
    });
    S.forEach((h, i) => { h.no = i; });
    // çıkmaz sokaklara araç girmez (haritanın kenarındaki uçlar çıkış sayılır)
    const kenarda = (d) => d.x < D.X0 + 160 || d.z < D.Z0 + 160 || d.x > D.X0 + D.GX - 160 || d.z > D.Z0 + D.GZ - 160;
    const kuy = S.slice();
    while (kuy.length) {
      const h = kuy.pop();
      if (!h.var || h.b.cik.some((o) => o.var && o.e !== h.e) || (h.b.K.length === 1 && kenarda(h.b))) continue;
      h.var = false;
      for (const g of h.a.gir) if (g.var) kuy.push(g);
    }
    for (const d of dg) d.cik = d.cik.filter((h) => h.var);
    return { S: S.filter((h) => h.var), dg: dg.filter((d) => !d.u) };
  }

  /* ---------- trafik: önündekini izler, kavşağa yolu ve çıkışı boşsa girer ---------- */
  // otomobil, minibüs, kamyon: [uzunluk, genişlik, yükseklik, dingil arası, ön çıkıntı, hızlanma]
  const TASIT = [[4.3, 1.78, 1.45, 2.6, 0.85, 2.3], [5.9, 2.02, 2.5, 3.5, 0.95, 1.8], [7.9, 2.4, 3.2, 4.5, 1.25, 1.3]];
  const BOYA = [0xe9e9e6, 0xe9e9e6, 0xdedfdc, 0xb4b8ba, 0x8b9094, 0x55595c, 0x24272a, 0x2b2e31, 0x7c1f1c, 0xa3281f, 0x24406b, 0x3a5f86, 0x6d6456, 0x2f4a3b];

  function surucu(w, G, D, Kp) {
    const { S, dg } = yolAgi(w, G, D), rnd = U.rng(7007), cars = [], yakin = [], pay = [], ayar = { dusuk: [90, 420], orta: [200, 640], yuksek: [300, 760] };
    let A = ayar.orta, top = 0, hedef = 0, mx = 1e9, mz = 0, og = 0, ov = 0, no = 0;
    // a şeridinin sonundan b şeridinin başına kavşak geçişi
    const bag = (a, b) => {
      const N = a.b, k = a.no * 65536 + b.no;
      let c = N.bag.get(k);
      if (c) return c;
      const n = a.x.length - 1;
      c = hat(gecis(N, a, b), Math.min(a.v[n], b.v[0]) + 0.5); c.den = a; c.hed = b; c.kop = a.kop || b.kop; c.tun = a.tun || b.tun; c.cak = new Map(); c.ayr = new Map();
      N.bag.set(k, c);
      return c;
    };
    // aynı şeritten çıkan iki geçişin birbirinden ayrıldığı uzaklık
    const ayrim = (a, b) => { let r = a.ayr.get(b); if (r === undefined) { r = a.L + 3; for (let s = 1; s < a.L; s += 1.5) { const t = noktaAt(a.p, s); if (t && uzak(b.p, t[0], t[1]) > 2.3) { r = s; break; } } a.ayr.set(b, r); } return r; };
    // iki geçiş birbirini keser mi
    const kesisir = (a, b) => {
      if (a === b || a.den === b.den) return false;
      if (a.hed === b.hed) return true;
      let r = a.cak.get(b);
      if (r !== undefined) return r;
      r = false;
      for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < p.x.length && !r; i++) r = uzak(q.p, p.x[i], p.z[i]) < 2.45;
      a.cak.set(b, r); b.cak.set(a, r);
      return r;
    };
    // şeridin sonunda nereye: düz gitmek ve büyük yol yeğlenir; dönüş kendi şeridinden yapılır
    const secim = (h) => {
      let t = 0, son = null;
      for (const o of h.b.cik) {
        const a = donus(h.d1[0], h.d1[1], o.d0[0], o.d0[1]), m = Math.abs(a), duz = m < 0.6, n = h.x.length - 1, ux = o.x[0] - h.x[n], uz = o.z[0] - h.z[n], l = 0.15 * Math.hypot(ux, uz);
        o.ag = 0;
        if (o.e === h.e || o.k !== uygun(h, o)) continue;
        o.ag = (ux * h.d1[0] + uz * h.d1[1] < l || ux * o.d0[0] + uz * o.d0[1] < l ? 1e-5 : m > 2.5 ? 0.02 : 0.2 + Math.max(0, Math.cos(a)) * 2) * (0.3 + o.sk / 10) * (duz || h.n < 2 || h.k === (a > 0 ? 0 : h.n - 1) ? 1 : 1e-4);
        t += o.ag; son = o;
      }
      t *= rnd();
      for (const o of h.b.cik) if (o.ag && (t -= o.ag) < 0) return o;
      return son;
    };
    const birakRez = (c, i) => { const N = c.rn[i], k = N.rez.indexOf(c); if (k >= 0) N.rez.splice(k, 2); c.rn.splice(i, 1); c.rb.splice(i, 1); c.rd.splice(i, 1); };
    const cikar = (c) => {                                                                // araç haritadan kalkar
      while (c.rn.length) birakRez(c, 0);
      if (c.p) { const i = c.p.ar.indexOf(c); if (i >= 0) c.p.ar.splice(i, 1); if (!c.p.hed && c.p.b.on === c) c.p.b.on = null; }
      if (c.bg && c.bg.den.son === c) c.bg.den.son = null;
      c.p = c.bg = c.onc = null; c.state = 'gone';
    };
    const yolY = (c, x, z) => {                                                           // yolun yüksekliği: köprüde tabliye
      const h = w.heightAt(x, z), k = Kp.ust(x, z, c.dx, c.dz);
      return k > -1e8 && (c.p.kop || Math.abs(k - c.y) < 1.6) ? k : h;
    };
    const yerles = (c, ilk) => {
      const p = c.p, s = p.s;
      while (c.i < s.length - 2 && s[c.i + 1] < c.s) c.i++;
      const i = c.i, t = (c.s - s[i]) / (s[i + 1] - s[i] || 1), x = p.x[i] + (p.x[i + 1] - p.x[i]) * t, z = p.z[i] + (p.z[i + 1] - p.z[i]) * t;
      if (ilk) { const l = Math.hypot(p.x[i + 1] - p.x[i], p.z[i + 1] - p.z[i]) || 1; c.rx = x - ((p.x[i + 1] - p.x[i]) / l) * c.din; c.rz = z - ((p.z[i + 1] - p.z[i]) / l) * c.din; }
      const dx = x - c.rx, dz = z - c.rz, l = Math.hypot(dx, dz) || 1;                     // arka dingil önü izler: dönüşler doğal
      c.dx = dx / l; c.dz = dz / l; c.rx = x - c.dx * c.din; c.rz = z - c.dz * c.din;
      c.x = x - c.dx * (c.len / 2 - c.oh); c.z = z - c.dz * (c.len / 2 - c.oh);
      if (ilk) c.y = c.yo = w.heightAt(x, z);
      const a = yolY(c, x, z), b = yolY(c, c.rx, c.rz);
      c.eg = (a - b) / c.din; c.y = (a + b) / 2;
    };
    const koy = (c, uzakta) => {
      for (let d = 0; d < 10; d++) {
        const r = rnd() * top;
        let a = 0, b = yakin.length - 1;
        while (a < b) { const m = (a + b) >> 1; if (pay[m] < r) a = m + 1; else b = m; }
        const h = yakin[a], q = rnd(), tip = q < 0.8 ? 0 : q < 0.92 || h.sk < 9 ? 1 : 2, Y = TASIT[tip];
        if (!h || h.L < Y[0] + 3) continue;
        const s = Y[0] + rnd() * (h.L - Y[0] - 2);
        let k = 0;
        while (k < h.ar.length && h.ar[k].s > s) k++;
        const o = h.ar[k - 1], e = h.ar[k];
        if ((o && o.s + o.oh - o.len < s + Y[4] + 4) || (e && e.s + e.oh + 4 + e.v * 1.4 > s + Y[4] - Y[0])) continue;
        let i = 0;
        while (i < h.s.length - 2 && h.s[i + 1] < s) i++;
        const x = h.x[i], z = h.z[i];
        if ((uzakta && Math.hypot(x - mx, z - mz) < 190) || (!h.kop && !h.tun && Kp.kapali(x, z, 0)) || cars.some((o) => o.state !== 'gone' && Math.abs(o.x - x) < 9 && Math.abs(o.z - z) < 9 && o.p !== h && !o.p.tun === !h.tun && Math.hypot(o.x - x, o.z - z) < 2.6 + (o.len + Y[0]) / 2)) continue;
        c.tip = tip; c.len = Y[0]; c.wid = Y[1]; c.hgt = Y[2]; c.din = Y[3]; c.oh = Y[4]; c.a = Y[5]; c.dur = c.bek = c.fren = 0; c.onc = null; c.no = ++no; c.des = 0.82 + rnd() * 0.3 - tip * 0.05;
        c.renk = tip === 1 ? (q < 0.87 ? 0 : 10) : tip === 0 && rnd() < G.kent * 0.09 ? -1 : (rnd() * 14) | 0;   // -1: taksi
        c.p = h; c.s = s; c.i = i; c.v = Math.min(h.v[i], h.v[0] * c.des) * 0.8; c.state = 'drive';
        const n = secim(h);
        c.bg = n ? bag(h, n) : null;
        h.ar.splice(k, 0, c);
        yerles(c, true);
        return true;
      }
      return false;
    };
    // önündeki araca uzaklık (og) ve onun hızı (ov); kendi şeridinde, kavşakta ya da çıkıştaki şeritte
    const bak = (o, d) => { const g = d + o.s + o.oh - o.len; if (g < og) { og = g; ov = o.v; } };
    const onde = (c, k) => {
      const p = c.p;
      og = 1e9; ov = 0;
      if (k > 0) { bak(p.ar[k - 1], -c.s - c.oh); return; }
      let d = p.L - c.s - c.oh, q = p;
      if (!p.hed) {
        const o = p.son;
        if (o && o.p && o.p.den === p && (o.p === c.bg || (c.bg && o.s + o.oh - o.len < ayrim(o.p, c.bg)))) bak(o, d);
        if (og < 1e8 || !c.bg) return;
        q = c.bg; d += q.L;
      } else { const o = c.onc; if (o && o.p && o.p !== p && o.p.den === p.den && o.s + o.oh - o.len < ayrim(o.p, p)) bak(o, -c.s - c.oh); }
      if (d < 14 + c.v * 5) { const L = q.hed.ar; if (L.length) bak(L[L.length - 1], d); }
    };
    // kavşak geçişi için söz al
    const gec = (c) => {
      const b = c.bg, N = c.p.b, L = b.hed.ar, o = L[L.length - 1];
      let yer = o ? o.s + o.oh - o.len + o.v * 1.6 : 1e9;
      for (let i = 0; i < N.rez.length; i += 2) { const q = N.rez[i + 1]; if (q.hed === b.hed) yer -= N.rez[i].len + 2.5; if (kesisir(b, q)) return false; }
      if (yer < c.len + 2.5 || (N.on && N.on !== c && N.on.bg && kesisir(b, N.on.bg))) return false;
      if (N.on === c) N.on = null;
      N.rez.push(c, b); c.rn.push(N); c.rb.push(b); c.rd.push(1e9);
      return true;
    };
    // hangi şeritte olursa olsun hemen önündeki gövde: sıkışık katılımlarda son güvenlik
    const KB = new Int16Array(1024), KS = new Int16Array(400), kz = (x, z) => (Math.imul(x, 73) ^ Math.imul(z, 179)) & 1023;
    const kutula = () => { KB.fill(-1); for (let i = 0; i < cars.length; i++) { const c = cars[i]; if (c.state === 'gone' || c.p.tun) continue; const k = kz(Math.floor(c.x / 12), Math.floor(c.z / 12)); KS[i] = KB[k]; KB[k] = i; } };
    const govde = (c) => {
      const a = Math.floor(c.x / 12), b = Math.floor(c.z / 12), uf = 1.6 + c.v * 0.45;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = KB[kz(a + i, b + j)]; k >= 0; k = KS[k]) {
        const o = cars[k];
        if (o === c || o.state === 'gone' || Math.abs(o.y - c.y) > 2.5) continue;
        const x = o.x - c.x, z = o.z - c.z, on = x * c.dx + z * c.dz, co = o.dx * c.dx + o.dz * c.dz, si = Math.abs(o.dx * c.dz - o.dz * c.dx);
        if (on <= 0 || co < -0.75 || Math.abs(z * c.dx - x * c.dz) > c.wid / 2 + (si * o.len + Math.abs(co) * o.wid) / 2 + 0.15) continue;
        const g = on - (c.len + Math.abs(co) * o.len + si * o.wid) / 2;
        if (g > uf || g >= og || (g < 0.6 && c.v < 0.3 && o.dur > 6 && c.no < o.no)) continue;   // karşılıklı bekleme: eski olan geçer
        og = g + 0.9; ov = Math.max(0, co) * o.v;
      }
    };
    const adim = (c, dt) => {
      let p = c.p;
      const k = p.ar.indexOf(c), d = p.L - c.s - c.oh;
      onde(c, k);
      if (!p.tun) govde(c);
      let v0 = Math.max(1.5, Math.min(p.v[c.i + 1] !== undefined ? Math.min(p.v[c.i], p.v[c.i + 1] + 1) : p.v[c.i], p.v[0] > 0 ? 99 : 1) * c.des), dy = 1e9;
      if (!p.hed && c.bg) {
        v0 = Math.min(v0, Math.sqrt(c.bg.v[0] * c.bg.v[0] + 4 * Math.max(0, d)));
        if (k === 0 && c.rb.indexOf(c.bg) < 0) {
          if (d < 7 + c.v * 0.7 + (c.v * c.v) / 5 && gec(c)) c.bek = 0;
          else { dy = d - 0.2; if (d < 5 && c.v < 0.5 && (c.bek += dt) > 6 && !p.b.on) p.b.on = c; }
        }
      }
      let a = c.a * (1 - Math.pow(c.v / v0, 4));
      const q = 2 * Math.sqrt(c.a * 3);
      if (og < 1e8) { const s = 1.9 + Math.max(0, c.v * 1.1 + (c.v * (c.v - ov)) / q) , g = s / Math.max(0.3, og); a -= c.a * g * g; }
      if (dy < 1e8) { const s = 0.4 + Math.max(0, c.v * 0.5 + (c.v * c.v) / q), g = s / Math.max(0.25, dy); a -= c.a * g * g; }
      a = Math.max(-7, a);
      c.fren += ((a < -0.9 || c.v < 0.4 ? 1 : 0) - c.fren) * Math.min(1, dt * 8);
      c.v = Math.max(0, c.v + a * dt);
      let ds = c.v * dt;
      const en = Math.min(og - 0.7, dy);                                                  // ne olursa olsun öndekine ve çizgiye değmez
      if (ds > en) { ds = Math.max(0, en); c.v = Math.min(c.v, ds / dt); }
      c.s += ds;
      c.dur = c.v < 0.25 ? c.dur + dt : 0;
      for (let i = c.rd.length - 1; i >= 0; i--) if ((c.rd[i] -= ds) <= 0) birakRez(c, i);
      while (c.s > p.L) {
        if (!p.hed && !c.bg) { cikar(c); return; }
        p.ar.splice(p.ar.indexOf(c), 1);
        c.s -= p.L; c.i = 0;
        if (!p.hed) { c.onc = p.son; p.son = c; p = c.p = c.bg; }
        else {
          const i = c.rb.indexOf(p), n = secim(p.hed);
          if (i >= 0) c.rd[i] = c.len + 0.5 - c.s;
          if (p.den.son === c) p.den.son = null;
          p = c.p = p.hed; c.bg = n ? bag(p, n) : null;
        }
        p.ar.push(c);
      }
      yerles(c, false);
    };
    const alan = (cx, cz) => {                                                            // kameranın çevresindeki şeritler
      mx = cx; mz = cz; yakin.length = pay.length = 0; top = 0;
      for (const h of S) { const m = h.x.length >> 1; if (Math.hypot(h.x[m] - cx, h.z[m] - cz) < A[1]) { top += h.L * h.sk; yakin.push(h); pay.push(top); } }
      hedef = Math.min(A[0], Math.round(top / 1000));
    };
    return {
      cars, S, dg,
      kalite(q) { A = ayar[q] || ayar.orta; while (cars.length > A[0]) { const c = cars.pop(); if (c.state !== 'gone') cikar(c); } while (cars.length < A[0]) cars.push({ state: 'gone', p: null, bg: null, rn: [], rb: [], rd: [], x: 0, y: 0, z: 0, dx: 0, dz: -1, v: 0 }); mx = 1e9; },
      guncelle(dt, x, z) {
        const ilk = mx > 1e8 || Math.hypot(x - mx, z - mz) > 400;
        if (ilk || Math.hypot(x - mx, z - mz) > 50) alan(x, z);
        let n = 0, dene = ilk ? 1e9 : 3;
        for (const c of cars) if (c.state !== 'gone') { const d = Math.hypot(c.x - x, c.z - z); if (d > A[1] + 90 || (c.dur > 45 && d > 90)) cikar(c); else n++; }
        for (const c of cars) if (n < hedef && dene > 0 && c.state === 'gone') { dene--; if (koy(c, !ilk)) n++; }
        kutula();
        for (const c of cars) if (c.state !== 'gone') adim(c, dt);
      },
    };
  }

  /* ---------- yolda ne var: akan araçlar, park edenler, sokak lambaları; çizimi, ışıkları ve çarpması ---------- */
  const LIN = BOYA.map((h) => { const c = U.col(h); return [c.r, c.g, c.b]; }), TAKSI = (() => { const c = U.col(0xe8b012); return [c.r, c.g, c.b]; })();
  const sans = (a, b, c) => { let h = Math.imul(a + 11, 374761393) ^ Math.imul(b + 7, 668265263) ^ Math.imul(c + 3, 1103515245); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function yolda(w, G, D, Kp, A, un) {
    const V = surucu(w, G, D, Kp), T = (w.traffic = { on: true, cars: V.cars }), mal = tasitMal(un), im = isikMal(un), ayar = { dusuk: [55, 230, 0], orta: [85, 380, 1], yuksek: [120, 480, 1] };
    let Q = ayar.orta;
    w.registerHot(mal);
    const YK = [60, 24, 14], yakin = YK.map((n, i) => kume(w, i, mal, n, 'arac' + i, true)), uzak = kume(w, 4, mal, 320, 'uzakarac'), parkU = kume(w, 4, mal, 900, 'park'), direk = kume(w, 3, mal, 90, 'direk', true), far = isikDemeti(w, im, 1500, 'far'), lambaI = isikDemeti(w, im, 5000, 'lamba');

    /* park etmiş araçlar: ara sokaklarda ve orta yollarda, 32 m'lik hücreler yaklaştıkça hazırlanır. Kayıt: [x, y, z, dx, dz, eğim, tür, renk] */
    const PB = D.K, PK = new Array(D.nx * D.nz).fill(null), PS = 8;
    let PH = [], pi = 0, pm = -1, eksik = false;                                           // yakından uzağa hücre sırası
    const parkYeri = (x, z, dx, dz, yol, en) => {                                          // orada bir araç durabilir mi: bina, başka yol, ağaç, köprü
      if (x * x + z * z < 120 || !w._clear(x, z, 2.4) || Kp.kapali(x, z, 1.5)) return false;
      const o = D.ortu(x, z), c = D.kutu(x, z);
      if (o === 13 || o === 1 || o === 9) return false;
      for (let j = D.YD.bas[c]; j < D.YD.bas[c + 1]; j++) {
        const s = D.YD.ic[j], q = s * 4, y = D.yol[D.sy[s]], ax = D.sx[q], az = D.sx[q + 1], ex = D.sx[q + 2] - ax, ez = D.sx[q + 3] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), m = Math.hypot(x - ax - ex * t, z - az - ez * t) - D.yg[D.sy[s]];
        if (m < (D.sy[s] === yol ? -0.4 : YOL[y.sinif][3] ? 4.5 : y.sinif === 'path' ? 0.2 : 1.3)) return false;
      }
      const b = D.binaPay(x, z);
      return b > en && (b > 2.4 || (D.binaPay(x + dx * 1.8, z + dz * 1.8) > en - 0.15 && D.binaPay(x - dx * 1.8, z - dz * 1.8) > en - 0.15)) && !A.kutuda(x, z, dx, dz, 2.5, 1.12);
    };
    function parkUret(c) {
      const L = [];
      for (let e = D.YD.bas[c]; e < D.YD.bas[c + 1]; e++) {
        const s = D.YD.ic[e], yi = D.sy[s], y = D.yol[yi], g = D.yg[yi];
        if ((y.sinif !== 'minor' && y.sinif !== 'tertiary') || y.kopru) continue;
        const q = s * 4, ax = D.sx[q], az = D.sx[q + 1], ex = D.sx[q + 2] - ax, ez = D.sx[q + 3] - az, l = Math.hypot(ex, ez) || 1, dx = ex / l, dz = ez / l;
        for (let m = Math.ceil(D.ss0[s] / 6.3); m * 6.3 < D.ss0[s] + l; m++) for (const yn of [1, -1]) {
          const r = sans(yi, m, yn), t = m * 6.3 - D.ss0[s] + r * 1.1, of = g + (y.sinif === 'minor' ? 0.55 : 0.1), x = ax + dx * t - dz * of * yn, z = az + dz * t + dx * of * yn;
          if (D.kutu(x, z) !== c || sans(yi, m + 5000, yn) > (0.22 + 0.5 * U.vnoise(m * 0.23 + yn * 31, yi * 1.7, 3)) * (G.kent > 0.4 ? 1 : 0.5) || (D.ortu(x, z) !== 11 && D.binaPay(x, z) > 7.9) || !parkYeri(x, z, dx, dz, yi, 1.05)) continue;
          const f = y.tekYon || yn > 0 ? 1 : -1, h0 = w.heightAt(x + dx * f * 1.3, z + dz * f * 1.3), h1 = w.heightAt(x - dx * f * 1.3, z - dz * f * 1.3);
          L.push(x, (h0 + h1) / 2, z, dx * f, dz * f, (h0 - h1) / 2.6, r < 0.09 ? 1 : 0, (sans(yi, m, yn + 9) * 14) | 0);
        }
      }
      if (L.length) kirli = true;
      PK[c] = Float32Array.from(L);
    }
    const parkBol = (x, z, r, fn) => { for (let j = Math.max(0, Math.floor((z - r - D.Z0) / PB)); j <= Math.min(D.nz - 1, Math.floor((z + r - D.Z0) / PB)); j++) for (let i = Math.max(0, Math.floor((x - r - D.X0) / PB)); i <= Math.min(D.nx - 1, Math.floor((x + r - D.X0) / PB)); i++) if (PK[j * D.nx + i]) fn(PK[j * D.nx + i], j * D.nx + i); };

    /* sokak lambaları: ana ve orta yollarda 32 m arayla; tek yönde sağda, çift yönde şaşırtmalı. Kayıt: [x, y, z, yön x, yön z (yola doğru), parlaklık] */
    const LM = [], LG = new Map();
    const lambaY = (x, z, fn) => { const a = Math.floor(x / 32), b = Math.floor(z / 32); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = LG.get((a + i) * 4096 + b + j); if (L) for (const n of L) fn(LM[n]); } };
    D.yol.forEach((y, yi) => {
      if (!YOL[y.sinif] || !YOL[y.sinif][6] || (G.kent < 0.12 && y.sinif === 'tertiary')) return;
      let s = 9, m = 0, t0 = 0;
      for (let i = 2; i < y.p.length; i += 2) {
        const ax = y.p[i - 2], az = y.p[i - 1], ex = y.p[i] - ax, ez = y.p[i + 1] - az, l = Math.hypot(ex, ez) || 1, dx = ex / l, dz = ez / l;
        for (; s < t0 + l; s += 32, m++) {
          const yn = y.tekYon || m & 1 ? 1 : -1, of = D.yg[yi] + (y.kopru ? 1.15 : 0.75), x = ax + dx * (s - t0) - dz * of * yn, z = az + dz * (s - t0) + dx * of * yn, k = y.kopru ? Kp.ust(x, z, dx, dz) : -1e9;
          if (x * x + z * z < 150 || (y.kopru ? k < -1e8 : D.yolPay(x, z, 3) < 0.55 || D.binaPay(x, z) < 0.7 || Kp.kapali(x, z, 0.6) || !w._clear(x, z, 0.5))) continue;
          const n = LM.length;
          let bos = x > D.X0 + 4 && z > D.Z0 + 4 && x < D.X0 + D.GX - 4 && z < D.Z0 + D.GZ - 4;
          lambaY(x, z, (l) => { if (Math.hypot(l[0] - x, l[2] - z) < 9) bos = false; });     // yan yana giden yolların direkleri üst üste binmesin
          if (!bos) continue;
          LM.push([x, Math.max(w.heightAt(x, z), k), z, dz * yn, -dx * yn, YOL[y.sinif][3] > 9 ? 1 : 0.75, y.kopru]);
          const a = Math.floor(x / 32) * 4096 + Math.floor(z / 32);
          if (!LG.has(a)) LG.set(a, []);
          LG.get(a).push(n);
        }
        t0 += l;
      }
    });

    const EV = [1, 1, 1], son = new THREE.Vector3(1e9, 0, 0), sonL = new THREE.Vector3(1e9, 0, 0);
    let kirli = false, bek = 0;
    const olcu = (y, c, x, yy, z, dx, dz, eg, renk, isi) => { const k = TASIT[c]; y.ekle(x, yy, z, dx, dz, eg, renk, c ? 2 : 0, isi, k[1], k[2], k[0]); };
    // duran nesneler: kamera 6 m ilerledikçe ya da yeni bölme hazır oldukça
    function durKur(c) {
      parkU.bas(); direk.bas();
      const R = Q[1];
      parkBol(c.x, c.z, R, (v) => { for (let i = 0; i < v.length; i += PS) { const d = Math.hypot(v[i] - c.x, v[i + 1] - c.y, v[i + 2] - c.z); if (d > Q[0] && d < R) olcu(parkU, v[i + 6], v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5], LIN[v[i + 7]], 0.1); } });
      if (Q[2]) for (const l of LM) if (Math.abs(l[0] - c.x) < 230 && Math.abs(l[2] - c.z) < 230 && Math.hypot(l[0] - c.x, l[1] - c.y, l[2] - c.z) < 230) direk.ekle(l[0], l[1], l[2], -l[3], -l[4], 0, EV, 0, 0, 1, 1, 1);
      parkU.bitir(); direk.bitir();
    }
    function lambaKur(c) {
      lambaI.bas();
      const R = Q[2] ? 1500 : 800;
      for (const l of LM) {
        const d = Math.hypot(l[0] - c.x, l[2] - c.z), x = l[0] + l[3] * 2, z = l[2] + l[4] * 2, k = l[5];
        if (d > R) continue;
        lambaI.ekle(x, l[1] + 8.45, z, 0.62, 1.0 * k, 0.78 * k, 0.5 * k, 0, 0, 0, 0, 1);
        if (d < 330) { const ic = l[6] ? 2.6 : 1; lambaI.ekle(x + l[3] * ic, l[1] + 0.12, z + l[4] * ic, l[6] ? 5.2 : 7, 0.17 * k, 0.122 * k, 0.07 * k, 1, l[4], -l[3], l[6] ? 0 : clamp((w.heightAt(x + l[4] * 5, z - l[3] * 5) - w.heightAt(x - l[4] * 5, z + l[3] * 5)) / 10, -0.5, 0.5), l[6] ? 2.6 : 1.9); }   // yol boyunca uzanan leke
      }
      lambaI.bitir();
    }
    const M = {
      LM, V,
      kalite(q) {
        Q = ayar[q] || ayar.orta; V.kalite(q); PH = []; pi = 0;
        const R = Math.ceil(Q[1] / PB);
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.hypot(i, j) <= R) PH.push([i, j]);
        PH.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]);
        son.x = sonL.x = 1e9; for (const y of yakin) y.o.castShadow = !!w.Q.shadow;
      },
      // çevredeki park yerlerini yakından uzağa hazırlar; ms: harcanabilecek süre
      hazirla(c, ms) {
        const a = Math.floor((c.x - D.X0) / PB), b = Math.floor((c.z - D.Z0) / PB), t = performance.now();
        if (b * 65536 + a !== pm) { pm = b * 65536 + a; pi = 0; }
        while (pi < PH.length) {
          if (!(pi & 7) && performance.now() - t > ms) return;
          const i = a + PH[pi][0], j = b + PH[pi++][1], k = j * D.nx + i;
          if (i < 0 || j < 0 || i >= D.nx || j >= D.nz || PK[k]) continue;
          if (!A.hazir(D.X0 + (i + 0.5) * PB, D.Z0 + (j + 0.5) * PB, PB / 2)) { eksik = true; continue; }   // ağaçları bekler
          parkUret(k);
          if (performance.now() - t > ms) return;
        }
      },
      yenile(p) { for (let k = 0; k < PK.length; k++) if (PK[k]) { const x = D.X0 + ((k % D.nx) + 0.5) * PB, z = D.Z0 + (((k / D.nx) | 0) + 0.5) * PB; if (x > p.x0 - PB && x < p.x0 + p.boy + PB && z > p.z0 - PB && z < p.z0 + p.boy + PB) PK[k] = null; } pi = 0; },
      guncelle(dt, kam) {
        const c = kam.position, gece = w.atmo.night && !w.thermal, n2 = Q[0] * Q[0];
        M.hazirla(c, 0.35);
        if (T.on && dt > 0) V.guncelle(Math.min(dt, 0.05), c.x, c.z);
        for (const y of yakin) y.bas();
        uzak.bas(); far.bas();
        if (T.on) for (const a of V.cars) {
          if (a.state === 'gone' || a.p.tun) continue;
          const x = a.x - c.x, y = a.y - c.y, z = a.z - c.z, d2 = x * x + y * y + z * z, renk = a.renk < 0 ? TAKSI : LIN[a.renk];
          if (d2 < n2) yakin[a.tip].ekle(a.x, a.y + 0.03, a.z, a.dx, a.dz, a.eg, renk, a.fren, 1, 1, 1, 1); else olcu(uzak, a.tip, a.x, a.y + 0.03, a.z, a.dx, a.dz, a.eg, renk, 1);
          if (!gece) continue;
          const l = a.len / 2, h = a.tip === 2 ? 0.9 : 0.72, e = a.wid * 0.36, k = 0.75 + a.fren * 0.9;
          if (d2 < 62500) for (const s of [-1, 1]) {
            far.ekle(a.x + a.dx * l - a.dz * e * s, a.y + h + a.eg * l, a.z + a.dz * l + a.dx * e * s, 0.6, 1, 0.93, 0.78, 0, a.dx, a.dz, 0, 1);
            far.ekle(a.x - a.dx * l - a.dz * e * s, a.y + h - a.eg * l, a.z - a.dz * l + a.dx * e * s, 0.36, 0.9 * k, 0.07 * k, 0.04 * k, 0, -a.dx, -a.dz, 0, 1);
          } else { far.ekle(a.x + a.dx * l, a.y + h, a.z + a.dz * l, 0.8, 1, 0.93, 0.78, 0, a.dx, a.dz, 0, 1); far.ekle(a.x - a.dx * l, a.y + h, a.z - a.dz * l, 0.5, 0.9 * k, 0.07 * k, 0.04 * k, 0, -a.dx, -a.dz, 0, 1); }
          far.ekle(a.x + a.dx * (l + 7.5), a.y + 0.1 + a.eg * (l + 7.5), a.z + a.dz * (l + 7.5), 3.4, 0.2, 0.18, 0.14, 1, a.dx, a.dz, a.eg, 2.3);
        }
        parkBol(c.x, c.z, Q[0], (v) => { for (let i = 0; i < v.length; i += PS) { const x = v[i] - c.x, y = v[i + 1] - c.y, z = v[i + 2] - c.z; if (x * x + y * y + z * z <= n2) yakin[v[i + 6]].ekle(v[i], v[i + 1] + 0.03, v[i + 2], v[i + 3], v[i + 4], v[i + 5], LIN[v[i + 7]], 0, 0.1, 1, 1, 1); } });
        for (const y of yakin) y.bitir();
        uzak.bitir();
        if (gece) { far.bitir(); if (Math.hypot(c.x - sonL.x, c.z - sonL.z) > 40) { sonL.copy(c); lambaKur(c); } }
        bek -= dt;
        if (c.distanceToSquared(son) > 36 || (kirli && bek < 0)) { son.copy(c); kirli = false; bek = 0.3; durKur(c); }
        if (bek < 0 && eksik && pi >= PH.length) { eksik = false; pi = 0; bek = 0.3; }
        un.uGece.value = gece ? 1 : 0;
      },
      carp(x, y, z, rad, out) {                                                             // lamba direği
        let r = null;
        lambaY(x, z, (l) => { const dx = x - l[0], dz = z - l[2], d = Math.hypot(dx, dz); if (y > l[1] - 0.5 && y < l[1] + 8.8 && d < rad + 0.14) { out.nx = d ? dx / d : 1; out.ny = 0; out.nz = d ? dz / d : 0; out.depth = rad + 0.14 - d; out.kind = 'duvar'; r = out; } });
        return r;
      },
      enYuksek(x, z, r) { let s = -Infinity; for (const l of LM) if (Math.abs(l[0] - x) < r + 2.5 && Math.abs(l[2] - z) < r + 2.5) s = Math.max(s, l[1] + 8.8); return s; },
      birak() { for (const o of [...yakin, uzak, parkU, direk, far, lambaI]) o.birak(); mal.dispose(); im.dispose(); w.hot = w.hot.filter((m) => m !== mal); w.traffic = null; },
    };
    const icinde = (x, y, z, rad, a, len, wid, hgt, ox, oy, oz, dx, dz) => { const ex = x - ox, ez = z - oz; return ex * ex + ez * ez < 36 + rad * 12 && y < oy + hgt + rad && y > oy - 0.5 && Math.abs(ex * dx + ez * dz) < len / 2 + rad && Math.abs(-ex * dz + ez * dx) < wid / 2 + rad; };
    w.setTraffic = (on) => { T.on = !!on; };
    w.updateTraffic = () => {};                                                            // işi guncelle yapar
    w.hitVehicle = (x, y, z, rad) => {
      if (T.on) for (const a of V.cars) if (a.state !== 'gone' && !a.p.tun && icinde(x, y, z, rad, a, a.len, a.wid, a.hgt, a.x, a.y, a.z, a.dx, a.dz)) return true;
      let r = false;
      parkBol(x, z, 5, (v) => { if (!r) for (let i = 0; i < v.length; i += PS) { const t = TASIT[v[i + 6]]; if (icinde(x, y, z, rad, 0, t[0], t[1], t[2], v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4])) r = true; } });
      return r;
    };
    // yol kenarında üstü açık, bina ve ağaçtan uzak araç yerleri: [{x, z, hdg}] (aynı yerde hep aynı sonuç)
    w.yolYerleri = (n, enAz, enCok) => {
      const C = [], o = [];
      D.yol.forEach((y, yi) => {
        if (y.kopru || !['minor', 'tertiary', 'secondary', 'service', 'track'].includes(y.sinif)) return;
        let t0 = 0;
        for (let i = 2; i < y.p.length; i += 2) {
          const ax = y.p[i - 2], az = y.p[i - 1], ex = y.p[i] - ax, ez = y.p[i + 1] - az, l = Math.hypot(ex, ez) || 1;
          for (let m = Math.ceil(t0 / 23); m * 23 < t0 + l; m++) { const t = (m * 23 - t0) / l, yn = sans(yi, m, 5) < 0.5 || y.tekYon ? 1 : -1, of = (D.yg[yi] + 1.4) * yn, x = ax + ex * t - (ez / l) * of, z = az + ez * t + (ex / l) * of, d = Math.hypot(x, z); if (d >= enAz && d <= enCok) C.push([sans(yi, m, 77), x, z, (ex / l) * yn, (ez / l) * yn, yi]); }
          t0 += l;
        }
      });
      C.sort((a, b) => a[0] - b[0]);
      for (const [ara, bos, agac] of [[70, 4.5, 6], [35, 3.5, 5], [18, 2.6, 4]]) for (const [, x, z, dx, dz, yi] of C) {
        if (o.length >= n) return o;
        if (o.some((q) => Math.hypot(q.x - x, q.z - z) < ara) || !parkYeri(x, z, dx, dz, yi, bos) || Math.abs(w.heightAt(x + dx * 2, z + dz * 2) - w.heightAt(x - dx * 2, z - dz * 2)) > 1.1) continue;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = A.no(x + a * 8, z + b * 8); if (q >= 0) A.iste(q); }
        if (A.uzaklik(x, z, agac) < agac) continue;
        o.push({ x, z, hdg: (Math.atan2(dx, -dz) / U.DEG + 360) % 360 });
        w.keep.circles.push([x, z, 5]);
        parkBol(x, z, 9, (v, k) => { PK[k] = null; }); pi = 0;                                        // buradaki park edenler yer açsın
      }
      return o;
    };
    return M;
  }

  /* ---------- kuruluş ---------- */
  UG.bitkiKur = async (w, G, say) => {
    say = say || (() => {});
    const D = duzlem(w, G), adlar = await kopruAdlari(G).catch(() => []), un = {};
    await U.nefes();
    say(0.2, 'Köprüler kuruluyor');
    un.uKam = { value: new THREE.Vector3(0, 1e4, 0) };
    const K = kopruler(w, G, D, adlar, un);
    await U.nefes();
    say(0.4, 'Ağaçlar yerleştiriliyor');
    const A = agaclar(w, G, D, K, un);
    await U.nefes();
    say(0.7, 'Trafik başlıyor');
    un.uGece = { value: 0 }; un.uHdr = { value: 0 }; un.uSis = { value: 0 };
    const Y = yolda(w, G, D, K, A, un);
    const C = cimler(w, G, D, K, A, un);
    A.tazelendi = (p) => { Y.yenile(p); C.yenile(); };                                                                // uydu sonradan geldi: ağaçlar yer değiştirdi, park yerleri yeniden seçilir
    let ilk = true;
    w.bitkiUn = (u) => A.un.uGec.value.set(u ? 0.01 : 900, u ? 3.02 : 999); w.bitkiK = K; w.bitkiD = D; w.bitkiY = Y; w.bitkiP = { A, Y, C, K }; w.bitkiAdlar = adlar; w.bitkiTrafik = Y.V; w.bitkiAg = () => yolAgi(w, G, D); // DENEME
    const kalite = (q) => { A.kalite(q); Y.kalite(q); C.kalite(q); };
    kalite(w.quality);
    return {
      guncelle(dt, kam) { un.uHdr.value = w.post ? 1 : 0; un.uSis.value = w.scene.fog ? w.scene.fog.density : 0; A.guncelle(dt, kam); Y.guncelle(dt, kam); C.guncelle(kam.position, 0.4); },
      yuzey(x, z, y) { return Math.max(K.yuzey(x, z, y), A.yuzey(x, z, y)); },
      carp(x, y, z, r, out) { return K.carp(x, y, z, r, out) || A.carp(x, y, z, r, out) || Y.carp(x, y, z, r, out); },
      gorus(...a) { return K.gorus(...a) || A.gorus(...a); },
      enYuksek(x, z, r) { return Math.max(K.enYuksek(x, z, r), A.enYuksek(x, z, r), Y.enYuksek(x, z, r)); },
      hava(a, t) { A.hava(a, t); if (ilk) { ilk = false; A.isit(140); Y.hazirla({ x: 0, z: 0 }, 40); } },
      kalite,
      birak() { C.birak(); Y.birak(); A.birak(); K.birak(); },
    };
  };
})();
