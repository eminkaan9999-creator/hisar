/* HİSAR UÇAN GÖZ — modeller: katlanır kollu kameralı keşif dronu, ekranlı kumanda, araçlar, parkur kapıları, işaretler */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, T = UG.tex;
  const M = (UG.models = {});

  const TURQ = 0x19d3c5;
  M.COL = { next: 0x19d3c5, soon: 0xe8eef0, later: 0x93a1a6, passed: 0x4aa37b, warn: 0xffb547 };
  M.REST = 0.0612; // yerdeyken gövde merkezinin zeminden yüksekliği (m)

  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  M.tint = (mat, hex) => { mat.color.setHex(hex).convertSRGBToLinear(); };
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.6, metalness: 0, envMapIntensity: 1 }, o));
  M.sharedList = [];
  const shared = (m) => { m.userData.shared = true; M.sharedList.push(m); return m; };
  // parlayan malzeme (LED, lamba, ışık halesi): kamera görüntüsü açıkken k kat parlar ve çevresine ışık saçar
  const hdrPatch = function (sh) {
    sh.uniforms.uHdrK = this.userData.hdr; sh.uniforms.uPost = UG.POSTU;
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uHdrK; uniform float uPost;\nvoid main() {')
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb *= 1.0 + (uHdrK - 1.0) * uPost;\n#include <tonemapping_fragment>');
  };
  M.hdr = (m, k) => { m.userData.hdr = { value: k }; m.onBeforeCompile = hdrPatch; return m; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ctex = (cv, sharedTex) => {
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (sharedTex) t.__shared = true;
    return t;
  };
  const FONT = '"Barlow Semi Condensed","Arial Narrow",Arial,sans-serif';

  /* ---------- yerleşim yardımcıları ---------- */
  const TR = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')),
    new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  const mul = (P, L) => (P ? P.clone().multiply(L) : L);
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const cylCache = {};
  const CYL = (seg, k) => { const key = seg + ':' + (k == null ? 1 : k); return cylCache[key] || (cylCache[key] = new THREE.CylinderGeometry(k == null ? 1 : k, 1, 1, seg)); };
  const box = (b, P, w, h, d, x, y, z, color, rx, ry, rz) => b.add(BOX, mul(P, TR(x, y, z, rx, ry, rz, w, h, d)), color);
  // silindir: ekseni Y; ax 'x' ya da 'z' ise o eksene yatar; k: üst yarıçap oranı (koni)
  const cyl = (b, P, r, h, seg, x, y, z, color, ax, k) => b.add(CYL(seg, k), mul(P, TR(x, y, z, ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? -Math.PI / 2 : 0, r, h, r)), color);
  // verilen noktadan verilen yöne uzanan çubuk
  const along = (b, P, r, len, seg, sx, sy, sz, dx, dy, dz, color, k) => {
    const d = new THREE.Vector3(dx, dy, dz).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    b.add(CYL(seg, k), mul(P, new THREE.Matrix4().compose(new THREE.Vector3(sx + (d.x * len) / 2, sy + (d.y * len) / 2, sz + (d.z * len) / 2), q, new THREE.Vector3(r, len, r))), color);
    return d;
  };
  const tube = (b, P, pts, r, color) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), 12, r, 6, false);
    b.add(g, P, color);
    g.dispose();
  };
  const sph = (b, P, r, x, y, z, color, sx, sy, sz, seg) => {
    const g = new THREE.SphereGeometry(1, seg || 14, 10);
    b.add(g, mul(P, TR(x, y, z, 0, 0, 0, r * (sx || 1), r * (sy || 1), r * (sz || 1))), color);
    g.dispose();
  };

  /* ---------- yumuşak yüzeyli gövde yardımcıları ---------- */
  // kesitlerden gövde. S: [{z, w, h, hb, y, n}] (w: yarı genişlik, h: üst yarı yükseklik, hb: alt), shade(y, s, x) → ton çarpanı
  const loft = (S, N, shade) => {
    const pos = [], idx = [], col = [];
    for (const s of S) {
      const e = 2 / (s.n || 2.8), hb = s.hb == null ? s.h : s.hb, cy = s.y || 0;
      for (let j = 0; j < N; j++) {
        const a = (j / N) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        const x = s.w * Math.sign(c) * Math.pow(Math.abs(c), e), y = cy + (sn >= 0 ? s.h : hb) * Math.sign(sn) * Math.pow(Math.abs(sn), e);
        pos.push(x, y, s.z);
        const k = shade ? shade(y, s, x) : 1;
        col.push(k, k, k);
      }
    }
    const R = S.length;
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < N; j++) {
      const a = i * N + j, b = i * N + ((j + 1) % N), c = a + N, d = b + N;
      idx.push(a, b, c, b, d, c);
    }
    const cap = (i, flip) => {
      const s = S[i], ci = pos.length / 3, hb = s.hb == null ? s.h : s.hb, y = (s.y || 0) + (s.h - hb) / 2;
      pos.push(0, y, s.z);
      const k = shade ? shade(y, s, 0) : 1;
      col.push(k, k, k);
      for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N); if (flip) idx.push(ci, b, a); else idx.push(ci, a, b); }
    };
    cap(0, true); cap(R - 1, false);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  // iki nokta arasında incelen, yuvarlak kesitli kol
  const beam = (b, P, p0, p1, w0, h0, w1, h1, color, n) => {
    const a = new THREE.Vector3(p0[0], p0[1], p0[2]), d = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), L = d.length();
    d.normalize();
    const up = Math.abs(d.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(up, d).normalize(), u2 = new THREE.Vector3().crossVectors(d, side);
    const m = new THREE.Matrix4().makeBasis(side, u2, d).setPosition(a);
    const g = loft([{ z: 0, w: w0, h: h0, n: n || 2.6 }, { z: L * 0.5, w: (w0 + w1) / 2, h: (h0 + h1) / 2, n: n || 2.6 }, { z: L, w: w1, h: h1, n: n || 2.6 }], 12);
    b.add(g, mul(P, m), color);
    g.dispose();
  };
  const addLoft = (b, P, S, N, color, shade) => { const g = loft(S, N, shade); b.add(g, P, color, 0, shade ? { vcol: true } : null); g.dispose(); };

  /* ---------- katlanır kollu, kameralı keşif dronu (ölçüler metre, gerçek boyut; özgün tasarım) ---------- */
  const propCache = {};
  // iki kanatlı pervane: kökte dik, uçta yatık; uçlar açık renk
  const propGeo = (R) => {
    const key = R.toFixed(4);
    if (propCache[key]) return propCache[key];
    const b = new U.Builder();
    const part = (t0, t1, color) => {
      const P = [], Nn = [], I = [], K = 7;
      for (let bl = 0; bl < 2; bl++) {
        const base = P.length / 3;
        for (let k = 0; k <= K; k++) {
          const t = t0 + ((t1 - t0) * k) / K, r = 0.011 + (R - 0.011) * t;
          const ch = (t < 0.3 ? 0.012 + 0.010 * (t / 0.3) : 0.022 * (1 - 0.5 * Math.pow((t - 0.3) / 0.7, 1.6))) * (t > 0.96 ? 1 - (t - 0.96) * 14 : 1);
          const pit = (24 - 17 * t) * U.DEG;
          const a = bl * Math.PI - 0.1 * t * t;
          const ex = Math.cos(a), ez = Math.sin(a), tx = -ez, tz = ex;
          const hc = (ch / 2) * Math.cos(pit), hy = (ch / 2) * Math.sin(pit);
          P.push(ex * r + tx * hc, hy, ez * r + tz * hc, ex * r - tx * hc, -hy, ez * r - tz * hc);
          const nx = -Math.sin(pit) * tx, ny = Math.cos(pit), nz = -Math.sin(pit) * tz;
          Nn.push(nx, ny, nz, nx, ny, nz);
          if (k < K) { const q = base + k * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
      g.setIndex(I);
      b.add(g, null, color);
      g.dispose();
    };
    part(0, 0.88, 0x1c1e21); part(0.88, 1, 0x9aa0a6);
    b.cyl(0.0125, 0.0125, 0.0075, 18, 0, 0, 0, 0x1c1e21);
    for (const s of [1, -1]) b.cyl(0.0035, 0.0035, 0.009, 8, s * 0.0085, 0, 0, 0x8a9096);
    const g = b.build();
    g.userData.shared = true;
    propCache[key] = g;
    return g;
  };
  // dönen pervanenin bulanık diski
  let blurTexC = null;
  const blurTex = () => {
    if (blurTexC) return blurTexC;
    const S = 128, cv = canvas(S, S), g = cv.getContext('2d'), id = g.createImageData(S, S), d = id.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = (x + 0.5) / S * 2 - 1, dy = (y + 0.5) / S * 2 - 1, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      let al = 0, tip = 0;
      if (r < 1) {
        al = U.smoothstep(0.1, 0.3, r) * (1 - U.smoothstep(0.94, 1.0, r)) * (0.45 + 0.4 * U.smoothstep(0.2, 0.7, r));
        al *= 0.6 + 0.4 * Math.pow(0.5 + 0.5 * Math.cos(a * 2), 2);        // iki kanadın hayaleti
        tip = Math.exp(-Math.pow((r - 0.94) / 0.045, 2));                    // açık renkli uçların çizdiği halka
        al = Math.max(al, tip * 0.5);
      }
      const i = (y * S + x) * 4, c = 26 + tip * 150;
      d[i] = c; d[i + 1] = c + 3; d[i + 2] = c + 6; d[i + 3] = U.clamp(al, 0, 1) * 255;
    }
    g.putImageData(id, 0, 0);
    blurTexC = ctex(cv, true);
    return blurTexC;
  };

  // başka model dosyaları da aynı araçlarla kurulsun (fpv.js)
  M.yardim = { lin, std, shared, canvas, ctex, TR, mul, CYL, BOX, box, cyl, along, tube, sph, loft, beam, addLoft, propGeo, blurTex, FONT };

  M.drone = (opt) => {
    opt = opt || {};
    const S = opt.scale || 1;
    const g = new THREE.Group(), body = new THREE.Group();
    body.scale.setScalar(S);
    body.position.y = opt.ground ? M.REST * S : 0;                        // ayaklar tam zemine değsin
    g.add(body);
    const pl = new U.Builder(0.05), mt = new U.Builder(0.05), gl = new U.Builder(0.05);
    const TOP = 0x646a71, LOW = 0x34383d, BAT = 0x4d5258, ARM = 0x26292d, BLK = 0x121315, SILV = 0xb9bec4, GLASS = 0x05070a;

    // gövde: üst kabuk açık, alt kabuk koyu; ortadan geçen ek yeri
    const BODY = [
      { z: -0.112, w: 0.020, h: 0.012, hb: 0.010, y: 0.006 }, { z: -0.104, w: 0.032, h: 0.020, hb: 0.014, y: 0.006 },
      { z: -0.088, w: 0.041, h: 0.027, hb: 0.017, y: 0.005 }, { z: -0.060, w: 0.046, h: 0.032, hb: 0.022, y: 0.004 },
      { z: -0.020, w: 0.048, h: 0.035, hb: 0.027, y: 0.003 }, { z: 0.030, w: 0.048, h: 0.036, hb: 0.028, y: 0.003 },
      { z: 0.075, w: 0.045, h: 0.034, hb: 0.027, y: 0.003 }, { z: 0.100, w: 0.039, h: 0.029, hb: 0.023, y: 0.004 },
      { z: 0.114, w: 0.028, h: 0.020, hb: 0.016, y: 0.005 }, { z: 0.120, w: 0.016, h: 0.011, hb: 0.009, y: 0.005 },
    ];
    for (const s of BODY) s.n = 3.2;
    addLoft(pl, null, BODY, 32, TOP, (y, s) => (y < (s.y || 0) - 0.3 * s.hb ? 0.24 : y < (s.y || 0) - 0.3 * s.hb + 0.0022 ? 0.08 : 1));
    // batarya: arka üstte, hafif yükseltili blok; şarj ışıkları ve düğme
    addLoft(pl, null, [
      { z: -0.010, w: 0.028, h: 0.0025, hb: 0.004, y: 0.0372, n: 4 }, { z: -0.002, w: 0.037, h: 0.0050, hb: 0.005, y: 0.0372, n: 4 },
      { z: 0.086, w: 0.036, h: 0.0050, hb: 0.005, y: 0.0360, n: 4 }, { z: 0.106, w: 0.030, h: 0.0040, hb: 0.005, y: 0.0310, n: 4 },
      { z: 0.115, w: 0.020, h: 0.0020, hb: 0.004, y: 0.0250, n: 4 },
    ], 24, BAT);
    cyl(mt, null, 0.0056, 0.0012, 18, 0.017, 0.0419, 0.078, 0x202327);
    // görüş algılayıcıları: önde, arkada ve altta koyu camlar
    for (const s of [1, -1]) {
      sph(gl, null, 0.0068, s * 0.0165, 0.0135, -0.1035, GLASS, 1, 0.72, 0.42);
      sph(gl, null, 0.0058, s * 0.0135, 0.0125, 0.1165, GLASS, 1, 0.72, 0.42);
      // yan havalandırma ızgaraları
      for (let i = 0; i < 4; i++) box(pl, null, 0.0012, 0.0022, 0.020, s * 0.0478, 0.006 + i * 0.0058, 0.058, BLK);
    }
    for (const z of [-0.012, 0.046]) sph(gl, null, 0.0062, 0, -0.0245, z, GLASS, 1, 0.3, 1);
    cyl(pl, null, 0.0042, 0.001, 12, 0, -0.0252, 0.017, 0xe9e6da);
    // kollar, motorlar, ayaklar
    const MOT = [];
    const arm = (s, front) => {
      const R = front ? [s * 0.034, 0.014, -0.070] : [s * 0.033, -0.006, 0.086];
      const T = front ? [s * 0.150, 0.020, -0.120] : [s * 0.152, 0.000, 0.136];
      const y0 = front ? 0.006 : -0.012;                                   // motor yuvasının altı
      cyl(pl, null, 0.0125, 0.021, 16, R[0], R[1], R[2], ARM);             // menteşe
      cyl(mt, null, 0.0042, 0.0222, 10, R[0], R[1], R[2], 0x8a9096);
      beam(pl, null, R, T, 0.0115, 0.0085, 0.0095, 0.0070, ARM);
      cyl(pl, null, 0.0158, 0.024, 22, T[0], y0 + 0.012, T[2], ARM);       // motor yuvası
      cyl(mt, null, 0.0166, 0.0105, 26, T[0], y0 + 0.0293, T[2], 0x2b2e33); // motor çanı
      cyl(mt, null, 0.0168, 0.0016, 26, T[0], y0 + 0.0293, T[2], SILV);
      cyl(mt, null, 0.0150, 0.0016, 26, T[0], y0 + 0.0353, T[2], 0x3a3e44, null, 0.8);
      cyl(mt, null, 0.0030, 0.008, 10, T[0], y0 + 0.039, T[2], SILV);
      // ayak: motorun altından yere inen ince bacak, kauçuk taban
      const F = [T[0] + s * 0.005, -0.0545, T[2] + (front ? 0.008 : -0.006)];
      beam(pl, null, [T[0], y0 + 0.002, T[2]], F, 0.0052, 0.0082, 0.0040, 0.0062, ARM);
      sph(pl, null, 0.0062, F[0], F[1] - 0.0012, F[2], 0x0b0c0d, 1, 0.55, 1.15);
      MOT.push({ x: T[0], y: y0 + 0.0425, z: T[2], dir: s * (front ? 1 : -1), front, s });
    };
    for (const s of [1, -1]) { arm(s, true); arm(s, false); }
    // kamera askısı (gövdeye bağlı kısım)
    box(pl, null, 0.040, 0.0035, 0.030, 0, -0.0105, -0.086, BLK);
    for (const s of [1, -1]) for (const z of [-0.097, -0.075]) cyl(pl, null, 0.0032, 0.004, 8, s * 0.0155, -0.0125, z, 0x6b3a2a);
    box(pl, null, 0.013, 0.020, 0.008, 0, -0.022, -0.0835, ARM);
    cyl(pl, null, 0.0095, 0.008, 16, 0, -0.029, -0.0855, ARM, 'z');
    box(pl, null, 0.0245, 0.0062, 0.0062, 0.0115, -0.029, -0.0868, ARM);
    box(pl, null, 0.0052, 0.012, 0.024, 0.0232, -0.029, -0.0975, ARM);
    cyl(pl, null, 0.0085, 0.0065, 16, 0.0228, -0.029, -0.108, ARM, 'x');

    const mPl = std({ vertexColors: true, roughness: 0.56, metalness: 0.04, envMapIntensity: 0.9 });
    const mMt = std({ vertexColors: true, roughness: 0.34, metalness: 0.9, envMapIntensity: 1.2 });
    const mGl = std({ vertexColors: true, roughness: 0.06, metalness: 0.9, envMapIntensity: 2.2 });
    body.add(pl.mesh(mPl), mt.mesh(mMt), gl.mesh(mGl));
    // kamera başlığı: geniş açı ve termal mercek; yunuslama ekseninde döner, ufku düz tutar
    const head = new THREE.Group();
    head.position.set(0, -0.029, -0.108);
    head.rotation.order = 'ZXY';
    const hp = new U.Builder(0.05), hg = new U.Builder(0.05), hm = new U.Builder(0.05);
    addLoft(hp, null, [{ z: -0.0185, w: 0.0135, h: 0.0115, n: 4 }, { z: -0.0145, w: 0.0172, h: 0.0150, n: 4 }, { z: 0.012, w: 0.0172, h: 0.0150, n: 4 }, { z: 0.0165, w: 0.0135, h: 0.0115, n: 4 }], 20, 0x1d2024);
    cyl(hm, null, 0.0102, 0.004, 22, -0.0048, 0.0006, -0.0188, 0x16181b, 'z');
    sph(hg, null, 0.0086, -0.0048, 0.0006, -0.0200, GLASS, 1, 1, 0.38, 18);
    cyl(hm, null, 0.0060, 0.004, 18, 0.0098, -0.0046, -0.0188, 0x16181b, 'z');
    sph(hg, null, 0.0049, 0.0098, -0.0046, -0.0200, 0x1a1d2e, 1, 1, 0.38, 14);
    sph(hg, null, 0.0022, 0.0098, 0.0068, -0.0186, 0x3a0d0d, 1, 1, 0.4, 10);
    head.add(hp.mesh(mPl), hg.mesh(mGl), hm.mesh(mMt));
    body.add(head);
    // üst kabukta yazı
    const dc = canvas(256, 64), q = dc.getContext('2d');
    q.fillStyle = 'rgba(233,238,240,0.9)'; q.font = '800 44px ' + FONT; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('HİSAR', 128, 34);
    const mDec = std({ map: ctex(dc, true), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const dec = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.011), mDec);
    dec.rotation.set(-Math.PI / 2 - 0.03, 0, 0);
    dec.position.set(0, 0.0397, -0.045);
    body.add(dec);
    // ışıklar: önde kırmızı, arkada yeşil; bataryada dört şarj ışığı
    const ledR = M.hdr(new THREE.MeshBasicMaterial({ color: lin(0xff2a1f), toneMapped: false }), 5), ledG = M.hdr(new THREE.MeshBasicMaterial({ color: lin(0x39ff6a), toneMapped: false }), 4);
    const lb = (mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(BOX, mat); m.scale.set(w, h, d); m.position.set(x, y, z); body.add(m); };
    const sprites = [];
    const glowM = (hex, op) => M.hdr(new THREE.SpriteMaterial({ map: T.map.glow, color: lin(hex), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 1.8);
    for (const m of MOT) {
      const mat = m.front ? ledR : ledG, y = m.front ? 0.004 : -0.014;
      lb(mat, 0.010, 0.0022, 0.004, m.x, y, m.z + (m.front ? -0.0158 : 0.0158));
      const sp = new THREE.Sprite(glowM(m.front ? 0xff2a1f : 0x39ff6a, 0.55));
      sp.scale.setScalar(0.03); sp.position.set(m.x, y, m.z + (m.front ? -0.018 : 0.018));
      body.add(sp); sprites.push(sp);
    }
    for (let i = 0; i < 4; i++) lb(ledG, 0.0035, 0.0008, 0.0022, -0.014 + i * 0.006, 0.0417, 0.078);
    // pervaneler
    const R = 0.108, props = [];
    const bladeMat = std({ vertexColors: true, roughness: 0.36, metalness: 0, transparent: true, opacity: 1, side: THREE.DoubleSide, envMapIntensity: 1.2 });
    const discMat = new THREE.MeshBasicMaterial({ map: blurTex(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const discGeo = new THREE.CircleGeometry(R * 1.01, 44);
    discGeo.rotateX(-Math.PI / 2);
    for (const m of MOT) {
      const p = new THREE.Group();
      const blade = new THREE.Mesh(propGeo(R), bladeMat);
      if (m.dir < 0) blade.scale.x = -1;
      blade.castShadow = true;
      const disc = new THREE.Mesh(discGeo, discMat);
      p.add(blade, disc);
      p.position.set(m.x, m.y + 0.0035, m.z);
      p.rotation.y = m.s * 0.6;
      p.userData.dir = m.dir;
      body.add(p);
      props.push(p);
    }
    const mats = [mPl, mMt, mGl, mDec, ledR, ledG, bladeMat];
    g.userData = {
      props, discMat, bladeMat, mats, sprites, body, head,
      // hıza göre: kanatlar silikleşir, bulanık disk belirir
      spinFx(thrust) {
        const k = U.clamp(thrust * 3.2, 0, 1);
        bladeMat.opacity = 1 - 0.88 * k;
        discMat.opacity = 0.6 * k;
      },
      // kamera açısı; pitch ve roll verilirse başlık gövde eğimini karşılar (ufuk düz kalır)
      setGimbal(angle, pitch, roll) { head.rotation.set(angle - (pitch || 0), 0, -(roll || 0)); },
    };
    return g;
  };
  // drone kamerasından bakarken gövde görünmez ama gölgesi yere düşmeye devam eder
  M.ghost = (model, on) => {
    const u = model.userData;
    if (u.ghost === on) return;
    u.ghost = on;
    for (const m of u.mats) { m.colorWrite = !on; m.depthWrite = !on && !m.transparent; }
    u.bladeMat.depthWrite = !on;
    u.discMat.visible = !on;
    for (const s of u.sprites) s.visible = !on;
  };

  /* ---------- ekranlı kumanda (ölçüler metre; özgün tasarım): ortada ekran, iki yanda çubuk ---------- */
  M.controller = () => {
    const g = new THREE.Group();
    const pl = new U.Builder(0.05), gl = new U.Builder(0.05), rb = new U.Builder(0.05), mt = new U.Builder(0.05);
    const SHELL = 0x3d4147, DARK = 0x17191c, BTN = 0x25282c, SILV = 0xc9ced3;
    const W = 0.252, H = 0.118, F = 0.0150;                              // F: ön yüzün z konumu
    const rr = (w, h, r) => {
      const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
      s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    };
    const bodyG = new THREE.ExtrudeGeometry(rr(W - 0.01, H - 0.01, 0.034), { depth: 0.020, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 4, curveSegments: 12 });
    bodyG.translate(0, 0, -0.010);
    const bodyS = U.smooth(bodyG);
    pl.add(bodyS, null, SHELL);
    bodyG.dispose(); bodyS.dispose();
    // arka tutamaçlar (kauçuk)
    for (const s of [1, -1]) sph(rb, null, 0.030, s * 0.094, -0.004, -0.016, 0x101113, 0.9, 1.45, 0.6);
    // ekran camı
    box(gl, null, 0.158, 0.0935, 0.0016, 0, 0.0035, F + 0.0006, 0x040506);
    // çubuklar
    const sticks = [];
    const mStick = std({ vertexColors: true, roughness: 0.3, metalness: 0.95, envMapIntensity: 1.3 });
    for (const s of [-1, 1]) {
      const gx = s * 0.1015, gy = 0.017;
      cyl(mt, null, 0.0182, 0.0022, 30, gx, gy, F + 0.0009, 0x1b1d20, 'z');
      cyl(mt, null, 0.0182, 0.0005, 30, gx, gy, F + 0.0021, 0x5a5f66, 'z');
      sph(rb, null, 0.0140, gx, gy, F + 0.0012, 0x0a0b0c, 1, 1, 0.42, 18);
      const sb = new U.Builder(0.05);
      cyl(sb, null, 0.0017, 0.019, 10, 0, 0, 0.0095, SILV, 'z');
      cyl(sb, null, 0.0052, 0.0062, 16, 0, 0, 0.0215, 0x9aa1a7, 'z');
      for (let i = 0; i < 3; i++) cyl(sb, null, 0.0055, 0.0008, 16, 0, 0, 0.0198 + i * 0.0018, 0x565c62, 'z');
      const st = sb.mesh(mStick);
      st.position.set(gx, gy, F + 0.001);
      g.add(st);
      sticks.push(st);
      // çubuğun altında iki düğme
      for (const k of [-1, 1]) {
        cyl(pl, null, 0.0066, 0.0026, 18, gx + k * 0.0125, -0.027, F + 0.001, BTN, 'z');
        cyl(pl, null, 0.0070, 0.0006, 18, gx + k * 0.0125, -0.027, F + 0.0002, s > 0 && k < 0 ? 0xd9772a : DARK, 'z');
      }
    }
    // ekranın altı: güç düğmesi, pil ışıkları
    cyl(mt, null, 0.0046, 0.002, 16, 0.034, -0.0505, F + 0.0008, 0x1b1d20, 'z');
    // üst kenar: iki tekerlek, iki tetik
    for (const s of [-1, 1]) {
      cyl(mt, null, 0.0105, 0.0065, 22, s * 0.094, H / 2 - 0.0035, 0.002, 0x2a2d31, 'z');
      for (let i = 0; i < 5; i++) cyl(mt, null, 0.0108, 0.0005, 22, s * 0.094, H / 2 - 0.0035, -0.0005 + i * 0.0013, 0x15171a, 'z');
      box(pl, null, 0.024, 0.006, 0.011, s * 0.060, H / 2 - 0.0005, -0.003, BTN);
      // antenler: yassı, yukarı açılmış
      box(pl, null, 0.017, 0.011, 0.012, s * 0.028, H / 2 + 0.002, -0.004, DARK);
      box(rb, null, 0.0155, 0.086, 0.0052, s * 0.028, H / 2 + 0.004 + 0.5 * 0.043, -0.004 + 0.866 * 0.043, 0x0e0f11, 1.047);
    }
    g.add(pl.mesh(std({ vertexColors: true, roughness: 0.58, metalness: 0.02, envMapIntensity: 0.9 })), gl.mesh(std({ vertexColors: true, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.8 })), rb.mesh(std({ vertexColors: true, roughness: 0.94, envMapIntensity: 0.4 })), mt.mesh(mStick));
    // ekran: kamera görüntüsü ve göstergeler
    const cv = canvas(1024, 576), c = cv.getContext('2d');
    let gr = c.createLinearGradient(0, 0, 0, 330);
    gr.addColorStop(0, '#3f78b4'); gr.addColorStop(1, '#bcd3e4');
    c.fillStyle = gr; c.fillRect(0, 0, 1024, 330);
    c.fillStyle = '#6f8a55'; c.beginPath(); c.moveTo(0, 330);
    for (let x = 0; x <= 1024; x += 32) c.lineTo(x, 300 + Math.sin(x * 0.011) * 18 + Math.sin(x * 0.027 + 1) * 9);
    c.lineTo(1024, 576); c.lineTo(0, 576); c.closePath(); c.fill();
    gr = c.createLinearGradient(0, 330, 0, 576); gr.addColorStop(0, '#5f7d42'); gr.addColorStop(1, '#3e5a2a');
    c.fillStyle = gr; c.fillRect(0, 338, 1024, 238);
    c.fillStyle = '#b9bfc2'; c.beginPath(); c.moveTo(380, 576); c.lineTo(470, 400); c.lineTo(600, 400); c.lineTo(760, 576); c.closePath(); c.fill();
    c.fillStyle = 'rgba(5,9,11,0.55)'; c.fillRect(0, 0, 1024, 54);
    c.fillStyle = '#e9f5f3'; c.font = '700 30px ' + FONT; c.textBaseline = 'middle';
    c.fillText('HİSAR UÇAN GÖZ', 20, 28); c.textAlign = 'right'; c.fillText('87%', 1004, 28); c.textAlign = 'left';
    c.fillStyle = '#19d3c5'; c.fillText('KOLAY', 330, 28);
    for (let i = 0; i < 5; i++) { c.fillStyle = i < 4 ? '#e9f5f3' : 'rgba(233,245,243,0.3)'; c.fillRect(820 + i * 13, 38 - i * 5, 9, 6 + i * 5); }
    c.strokeStyle = '#e9f5f3'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(452, 288); c.lineTo(492, 288); c.moveTo(532, 288); c.lineTo(572, 288); c.moveTo(512, 262); c.lineTo(512, 276); c.moveTo(512, 300); c.lineTo(512, 314); c.stroke();
    c.fillStyle = '#19d3c5'; c.beginPath(); c.arc(512, 288, 4, 0, 6.3); c.fill();
    c.fillStyle = 'rgba(5,9,11,0.5)'; c.fillRect(20, 500, 430, 56);
    c.fillStyle = '#e9f5f3'; c.font = '700 32px ' + FONT;
    c.fillText('Y 42 m   M 318 m   H 33 km/sa', 34, 529);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.150, 0.0844), M.hdr(new THREE.MeshBasicMaterial({ map: ctex(cv), toneMapped: false }), 1.5));
    scr.position.set(0, 0.0035, F + 0.0016);
    g.add(scr);
    // yazı ve pil ışıkları
    const dc = canvas(256, 64), q = dc.getContext('2d');
    q.fillStyle = 'rgba(233,238,240,0.85)'; q.font = '800 40px ' + FONT; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('HİSAR', 128, 34);
    const dec = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.008), std({ map: ctex(dc), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    dec.position.set(-0.040, -0.0505, F + 0.0002);
    g.add(dec);
    const ledG = M.hdr(new THREE.MeshBasicMaterial({ color: lin(0x39ff6a), toneMapped: false }), 4);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(BOX, ledG); m.scale.set(0.004, 0.0016, 0.0006); m.position.set(0.002 + i * 0.0065, -0.0505, F + 0.0003); g.add(m); }
    g.userData.sticks = sticks;
    g.userData.rest = 0.0345;                                              // sırtüstü yatarken yerden yükseklik
    // çubukları girdiye göre eğ: -1..1
    g.userData.setSticks = (lx, ly, rx, ry) => {
      sticks[0].rotation.set(-ly * 0.36, lx * 0.36, 0);
      sticks[1].rotation.set(-ry * 0.36, rx * 0.36, 0);
    };
    g.userData.setSticks(0, 0, 0, 0);
    return g;
  };

  /* ---------- saha masası (hangar görünümü için) ---------- */
  M.table = () => {
    const g = new THREE.Group();
    const top = new U.Builder(0.17), fr = new U.Builder(0.3);
    top.box(1.3, 0.035, 0.72, 0, 0.74, 0, 0x69724f, 0, 0.02);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) fr.box(0.035, 0.74, 0.035, sx * 0.6, 0.37, sz * 0.31, 0x2c3033);
    for (const sz of [-1, 1]) fr.box(1.2, 0.03, 0.03, 0, 0.3, sz * 0.31, 0x2c3033);
    for (const sx of [-1, 1]) fr.box(0.03, 0.03, 0.62, sx * 0.6, 0.3, 0, 0x2c3033);
    g.add(top.mesh(std({ map: T.map.concrete, vertexColors: true, roughness: 0.7, metalness: 0.2, envMapIntensity: 0.7 })), fr.mesh(std({ vertexColors: true, roughness: 0.45, metalness: 0.8 })));
    return g;
  };

  /* ---------- araçlar ve hedefler ---------- */
  let hotMat = null;
  M.hotMaterial = () => {
    if (!hotMat) { hotMat = std({ vertexColors: true, emissive: 0x000000, roughness: 0.8, metalness: 0.1, envMapIntensity: 0.6 }); hotMat.userData.shared = true; M.sharedList.push(hotMat); }
    return hotMat;
  };
  const OLV = 0x5d6644, OLV2 = 0x4d5539, TIRE = 0x1b1d1c, TAN = 0x9a9069, GLASS = 0x26343a;
  M.vehicle = (kind, color) => {
    const b = new U.Builder(1.5);
    const wheel = (x, y, z, r, w) => { b.cyl(r, r, w, 16, x, y, z, TIRE, 0, 0, 0, Math.PI / 2); b.cyl(r * 0.55, r * 0.55, w + 0.04, 10, x, y, z, 0x4b5040, 0, 0, 0, Math.PI / 2); };
    if (kind === 'kamyon') {
      b.box(2.5, 0.5, 7.4, 0, 1.05, 0, 0x33382c);
      b.box(2.4, 1.7, 1.9, 0, 2.1, -2.6, OLV, 0, 0.04);
      b.box(2.2, 0.75, 0.1, 0, 2.45, -3.56, GLASS);
      for (const s of [-1, 1]) b.box(0.08, 0.6, 0.9, s * 1.21, 2.45, -2.75, GLASS);
      b.box(2.5, 2.1, 4.6, 0, 2.35, 1.2, TAN, 0, 0.05);
      for (let i = 0; i < 4; i++) b.box(2.56, 0.07, 0.07, 0, 3.42, -0.6 + i * 1.2, 0x857c5a);
      b.box(2.3, 0.6, 1.0, 0, 1.3, -3.4, OLV2);
      b.box(2.5, 0.25, 0.18, 0, 0.95, -3.78, 0x2a2e26);
      for (const s of [-1, 1]) b.cyl(0.13, 0.13, 0.06, 10, s * 0.85, 1.45, -3.92, 0xe8e6d0, 0, Math.PI / 2);
      for (const z of [-2.6, 0.9, 2.5]) for (const x of [-1.2, 1.2]) wheel(x, 0.55, z, 0.55, 0.4);
    } else if (kind === 'cip') {
      b.box(1.9, 0.75, 4.1, 0, 0.95, 0, OLV, 0, 0.04);
      b.box(1.8, 0.75, 1.9, 0, 1.7, 0.45, OLV2, 0, 0.04);
      b.box(1.7, 0.55, 0.08, 0, 1.68, -0.52, GLASS);
      for (const s of [-1, 1]) b.box(0.06, 0.5, 1.5, s * 0.91, 1.72, 0.45, GLASS);
      b.box(1.9, 0.2, 0.15, 0, 0.75, -2.1, 0x2a2e26);
      for (const s of [-1, 1]) b.cyl(0.11, 0.11, 0.06, 10, s * 0.65, 1.05, -2.07, 0xe8e6d0, 0, Math.PI / 2);
      wheel(0, 1.3, 2.18, 0.4, 0.26);
      for (const z of [-1.35, 1.35]) for (const x of [-0.95, 0.95]) wheel(x, 0.45, z, 0.45, 0.32);
    } else if (kind === 'tank') {
      b.box(3.5, 0.95, 7.0, 0, 0.75, 0, 0x3a3f33);
      b.box(3.3, 0.7, 6.2, 0, 1.5, 0, OLV, 0, 0.04);
      b.box(3.5, 0.5, 1.2, 0, 1.25, -3.2, OLV, 0, 0.04, 0.5);
      b.cyl(1.45, 1.6, 0.85, 12, 0, 2.25, 0.3, OLV2, 0.04);
      b.cyl(0.13, 0.15, 5.2, 10, 0, 2.3, -3.6, 0x3c4234, 0, Math.PI / 2);
      b.cyl(0.19, 0.19, 0.6, 10, 0, 2.3, -5.9, 0x30352b, 0, Math.PI / 2);
      b.cyl(0.42, 0.42, 0.25, 10, 0.6, 2.8, 0.6, OLV);
      for (const x of [-1.6, 1.6]) { b.box(0.52, 0.16, 6.9, x, 0.95, 0, 0x20221f); for (let i = 0; i < 6; i++) wheel(x, 0.45, -2.8 + i * 1.12, 0.42, 0.5); }
    } else if (kind === 'oto') {
      const C = color || 0xd9d9d4, TRIM = 0x24282a;
      b.box(1.76, 0.56, 4.25, 0, 0.62, 0, C, 0, 0.03);
      b.box(1.6, 0.5, 2.15, 0, 1.14, 0.18, C, 0, 0.03);
      b.box(1.5, 0.38, 0.07, 0, 1.15, -0.93, GLASS); b.box(1.5, 0.36, 0.07, 0, 1.15, 1.28, GLASS);
      for (const s of [-1, 1]) b.box(0.06, 0.34, 1.85, s * 0.81, 1.16, 0.18, GLASS);
      b.box(1.72, 0.2, 0.14, 0, 0.42, -2.13, TRIM); b.box(1.72, 0.2, 0.14, 0, 0.42, 2.13, TRIM);
      for (const s of [-1, 1]) { b.box(0.34, 0.13, 0.05, s * 0.62, 0.72, -2.14, 0xf2f0e2); b.box(0.3, 0.12, 0.05, s * 0.64, 0.74, 2.14, 0xa3231b); }
      for (const z of [-1.32, 1.32]) for (const x of [-0.86, 0.86]) wheel(x, 0.33, z, 0.33, 0.24);
    } else if (kind === 'pikap') {
      const C = color || 0x5d7890, TRIM = 0x24282a;
      b.box(1.86, 0.62, 5.1, 0, 0.8, 0, C, 0, 0.03);
      b.box(1.76, 0.62, 1.9, 0, 1.41, -0.6, C, 0, 0.03);
      b.box(1.64, 0.44, 0.07, 0, 1.43, -1.57, GLASS); b.box(1.64, 0.4, 0.07, 0, 1.45, 0.37, GLASS);
      for (const s of [-1, 1]) { b.box(0.06, 0.4, 1.5, s * 0.89, 1.45, -0.6, GLASS); b.box(0.1, 0.36, 2.1, s * 0.88, 1.28, 1.45, C); }
      b.box(1.86, 0.36, 0.1, 0, 1.28, 2.5, C);
      b.box(1.5, 0.4, 0.9, 0, 1.3, 1.3, 0x7a6a4c, 0.2, 0.05);
      b.box(1.84, 0.22, 0.16, 0, 0.5, -2.57, TRIM); b.box(1.84, 0.22, 0.16, 0, 0.5, 2.57, TRIM);
      for (const s of [-1, 1]) { b.box(0.36, 0.15, 0.05, s * 0.66, 0.9, -2.56, 0xf2f0e2); b.box(0.2, 0.26, 0.05, s * 0.8, 0.95, 2.56, 0xa3231b); }
      for (const z of [-1.65, 1.6]) for (const x of [-0.92, 0.92]) wheel(x, 0.4, z, 0.4, 0.28);
    } else if (kind === 'cadir') {
      const tent = new THREE.CylinderGeometry(0.01, 3.2, 2.6, 4, 1);
      tent.rotateY(Math.PI / 4);
      b.add(tent, b.mat(0, 1.3, 0, 0, 0, 0, 1.25, 1, 1), TAN, 0.06);
      b.add(tent, b.mat(6.2, 1.1, 1.5, 0, 0.4, 0, 1, 0.85, 1), 0x7f8062, 0.06);
      b.box(1.2, 0.8, 0.8, -3.6, 0.4, 1.8, 0x6b5a3c, 0.4); b.box(1.0, 0.7, 0.9, -3.2, 0.35, 3.0, 0x5c6a4a, 1.1);
      b.cyl(0.5, 0.65, 0.3, 9, 2.6, 0.15, 3.8, 0x2a2622);
      b.add(new THREE.ConeGeometry(0.34, 0.8, 6), b.mat(2.6, 0.65, 3.8), 0xff8a2a);
    } else { // radar
      b.box(2.4, 0.5, 5.2, 0, 0.9, 0, OLV2);
      for (const z of [-1.7, 1.7]) for (const x of [-1.15, 1.15]) wheel(x, 0.5, z, 0.5, 0.36);
      b.box(2.0, 1.5, 2.4, 0, 1.9, 1.0, OLV, 0, 0.04);
      b.cyl(0.14, 0.14, 2.6, 8, 0, 2.4, -1.3, 0x7d8588);
      b.add(new THREE.SphereGeometry(1.7, 16, 6, 0, Math.PI * 2, 0, 1.05), b.mat(0, 4.3, -1.3, 2.2, 0, 0), 0xb9bfc2, 0.03);
    }
    const mesh = b.mesh(M.hotMaterial());
    mesh.userData.kind = kind;
    return mesh;
  };
  M.targetNames = { kamyon: 'Kamyon', cip: 'Arazi aracı', tank: 'Tank', cadir: 'Kamp', radar: 'Radar aracı' };
  // ölçüler: [uzunluk, genişlik, yükseklik, far yüksekliği]
  M.vehicleSize = { kamyon: [7.6, 2.5, 3.5, 1.45], cip: [4.2, 1.9, 2.1, 1.05], oto: [4.3, 1.76, 1.4, 0.72], pikap: [5.1, 1.86, 1.75, 0.9], tank: [7, 3.5, 2.8, 1.2], radar: [5.2, 2.4, 4.4, 1.2] };

  /* ---------- gece: farlar, stop lambaları ve yola düşen ışık ---------- */
  let lightMats = null;
  M.carLights = (kind) => {
    const z = M.vehicleSize[kind] || M.vehicleSize.oto, g = new THREE.Group();
    if (!lightMats) {
      const sp = (hex, op, k) => shared(M.hdr(new THREE.SpriteMaterial({ map: T.map.glow, color: lin(hex), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), k));
      lightMats = {
        front: sp(0xfff1cf, 0.95, 5), rear: sp(0xff2a1a, 0.9, 3),
        pool: shared(M.hdr(new THREE.MeshBasicMaterial({ map: T.map.glow, color: lin(0xffe9bd), transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), 1.6)),
        geo: new THREE.PlaneGeometry(1, 1),
      };
      lightMats.geo.rotateX(-Math.PI / 2);
      lightMats.geo.userData.shared = true;
    }
    for (const s of [-1, 1]) {
      const f = new THREE.Sprite(lightMats.front); f.scale.setScalar(1.5); f.position.set(s * z[1] * 0.36, z[3], -z[0] / 2 - 0.05); g.add(f);
      const r = new THREE.Sprite(lightMats.rear); r.scale.setScalar(0.85); r.position.set(s * z[1] * 0.38, z[3] + 0.05, z[0] / 2 + 0.05); g.add(r);
    }
    const pool = new THREE.Mesh(lightMats.geo, lightMats.pool);
    pool.scale.set(7.5, 1, 15); pool.position.set(0, 0.12, -z[0] / 2 - 7.5);
    g.add(pool);
    return g;
  };

  /* ---------- parkur kapısı: kırmızı-beyaz şeritli gerçek engel, iç kenarında durum ışığı ---------- */
  let gateTexC = null, frameMatC = null, steelMatC = null;
  const frameMat = () => {
    if (frameMatC) return frameMatC;
    const S = 256, cv = canvas(S, S), g = cv.getContext('2d');
    g.fillStyle = '#ece8df'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#c3261c';
    for (let i = -3; i < 3; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128 + 64, 0); g.lineTo(i * 128 + 64 + S, S); g.lineTo(i * 128 + S, S); g.closePath(); g.fill(); }
    const rnd = U.rng(77);
    for (let i = 0; i < 900; i++) {                                      // yıpranma, toz
      g.fillStyle = rnd() > 0.5 ? 'rgba(40,34,28,' + rnd() * 0.16 + ')' : 'rgba(255,255,250,' + rnd() * 0.14 + ')';
      g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 9, 1 + rnd() * 3);
    }
    gateTexC = T.make(cv);
    gateTexC.__shared = true;
    frameMatC = shared(std({ map: gateTexC, roughness: 0.72, envMapIntensity: 0.6 }));
    return frameMatC;
  };
  const steelMat = () => steelMatC || (steelMatC = shared(std({ color: lin(0x5c6266), roughness: 0.5, metalness: 0.75, envMapIntensity: 0.8 })));
  let haloTex = null;
  const halo = () => {
    if (!haloTex) { haloTex = U.blobTexture('rgba(255,255,255,0.8)', 'rgba(255,255,255,0)', 128); haloTex.__shared = true; }
    return haloTex;
  };
  const plateTex = (txt) => {
    const wide = txt.length > 2, w = wide ? 256 : 160, cv = canvas(w, 128), g = cv.getContext('2d');
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, 128);
    g.strokeStyle = '#14181a'; g.lineWidth = 9; g.strokeRect(4.5, 4.5, w - 9, 119);
    g.fillStyle = '#14181a'; g.font = '800 ' + (wide ? 74 : 96) + 'px "Big Shoulders Display",' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(txt, w / 2, 70);
    const t = ctex(cv);
    t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return t;
  };

  // spec: {kind:'kare'|'halka', w, h, t}  ; legH: açıklık merkezinin yerden yüksekliği ; index: tabela yazısı
  M.gate = (spec, legH, index) => {
    const g = new THREE.Group(), kk = spec.w < 4 ? 0.3 : 1;                        // salondaki küçük kapılarda çerçeve, ayak ve tabela da küçülür
    const mat = M.hdr(new THREE.MeshBasicMaterial({ color: lin(M.COL.soon), transparent: true, opacity: 1, toneMapped: false }), 1.4);
    const t = spec.kind === 'halka' ? 0.5 * kk : spec.t || 0.5;
    const st = new U.Builder(1.5);
    let top, bottom, any = false;
    if (spec.kind === 'halka') {
      const kr = 0.38 * kk, R = spec.w / 2 + kr;
      const tg = new THREE.TorusGeometry(R, kr, 10, 44);
      const uv = tg.attributes.uv, k = Math.max(2, Math.round((Math.PI * 2 * R) / (kk < 1 ? 0.7 : 2)));
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * k);
      const ring = new THREE.Mesh(tg, frameMat());
      ring.castShadow = true; ring.receiveShadow = true;
      g.add(ring);
      g.add(new THREE.Mesh(new THREE.TorusGeometry(R - 0.37 * kk, 0.075 * kk, 6, 48), mat));
      top = R + kr; bottom = -R - kr;
      const L = legH + bottom;
      if (L > 0.3 * kk) { st.cyl(0.13 * kk, 0.17 * kk, L, 10, 0, bottom - L / 2, 0, W8); st.box(1.7 * kk, 0.1 * kk, 1.7 * kk, 0, bottom - L + 0.05 * kk, 0, W8); any = true; }
    } else {
      const w = spec.w, h = spec.h;
      const b = new U.Builder(kk < 1 ? 0.7 : 2);
      b.box(w + 2 * t, t, t, 0, h / 2 + t / 2, 0, 0xffffff);
      b.box(w + 2 * t, t, t, 0, -h / 2 - t / 2, 0, 0xffffff);
      b.box(t, h, t, -w / 2 - t / 2, 0, 0, 0xffffff);
      b.box(t, h, t, w / 2 + t / 2, 0, 0, 0xffffff);
      g.add(b.mesh(frameMat()));
      // iç kenar boyunca ışık şeridi
      const lb = new U.Builder(), e = 0.07 * (kk < 1 ? 0.5 : 1), d = t + 0.05 * kk;
      lb.box(w, e, d, 0, h / 2 - e / 2, 0, 0xffffff); lb.box(w, e, d, 0, -h / 2 + e / 2, 0, 0xffffff);
      lb.box(e, h - 2 * e, d, -w / 2 + e / 2, 0, 0, 0xffffff); lb.box(e, h - 2 * e, d, w / 2 - e / 2, 0, 0, 0xffffff);
      const lg = lb.build();
      lg.deleteAttribute('color');
      g.add(new THREE.Mesh(lg, mat));
      top = h / 2 + t; bottom = -h / 2 - t;
      const L = legH + bottom;
      if (L > 0.3 * kk) {
        for (const s of [-1, 1]) { st.cyl(0.1 * kk, 0.13 * kk, L, 10, s * (w / 2 + t / 2), bottom - L / 2, 0, W8); st.box(1.1 * kk, 0.1 * kk, 1.5 * kk, s * (w / 2 + t / 2), bottom - L + 0.05 * kk, 0, W8); }
        if (L > 3.5) for (let y = bottom - 1.6; y > bottom - L + 1; y -= 4) st.box(w + t, 0.09, 0.09, 0, y, 0, W8);
      } else {
        for (const s of [-1, 1]) st.box(t + 0.5 * kk, 0.14 * kk, 1.9 * kk, s * (w / 2 + t / 2), bottom + 0.05 * kk, 0, W8);
      }
      any = true;
    }
    // tabela
    let label = null;
    if (index != null) {
      const txt = String(index), pw = (txt.length > 2 ? 3.2 : 2.0) * kk, ph = 1.6 * kk, py = top + 0.35 * kk + ph / 2;
      const pg = new THREE.BufferGeometry(), x = pw / 2, y = ph / 2, z = 0.04;
      pg.setAttribute('position', new THREE.Float32BufferAttribute([-x, -y, z, x, -y, z, x, y, z, -x, y, z, x, -y, -z, -x, -y, -z, -x, y, -z, x, y, -z], 3));
      pg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
      pg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
      label = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: plateTex(txt), color: 0xffffff }));
      label.position.y = py;
      g.add(label);
      for (const s of [-1, 1]) st.box(0.07 * kk, 0.4 * kk, 0.07 * kk, s * pw * 0.3, top + 0.18 * kk, 0, W8);
      any = true;
    }
    if (any) g.add(st.mesh(steelMat()));
    const hm = M.hdr(new THREE.SpriteMaterial({ map: halo(), color: lin(TURQ), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 1.0);
    const hs = new THREE.Sprite(hm);
    hs.scale.set(spec.w * 2.6, (spec.h || spec.w) * 2.6, 1);
    g.add(hs);
    // sıradaki kapıyı uzaktan gösteren ışık sütunu
    const bm = M.hdr(new THREE.MeshBasicMaterial({ color: lin(TURQ), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), 2.4);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 44, 6, 1, true), bm);
    beam.position.y = top + 4.4 + 22;
    beam.visible = false;
    g.add(beam);
    g.userData = { mat, halo: hm, label, beam };
    return g;
  };
  const W8 = 0xffffff;

  /* ---------- irtifa tutma küresi ---------- */
  M.hoverZone = (r, alt, text) => {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: lin(TURQ), transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 14), mat));
    const ringMat = M.hdr(new THREE.MeshBasicMaterial({ color: lin(TURQ), transparent: true, opacity: 0.9, toneMapped: false }), 3.5);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 6, 48), ringMat);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, alt, 6), new THREE.MeshBasicMaterial({ color: lin(0xdfe7ea), transparent: true, opacity: 0.35 }));
    pole.position.y = -alt / 2;
    g.add(pole);
    if (text) {
      const lm = new THREE.SpriteMaterial({ map: U.textTexture(text, { w: 256, h: 96, scale: 0.72, bg: 'rgba(5,9,11,0.72)', color: '#19d3c5' }), transparent: true, depthWrite: false, toneMapped: false });
      const s = new THREE.Sprite(lm);
      s.scale.set(5.4, 2.0, 1);
      s.position.set(0, r + 1.8, 0);
      g.add(s);
    }
    g.userData = { mat, ringMat };
    return g;
  };

  /* ---------- iniş ışını ---------- */
  M.padBeam = (r) => {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: lin(TURQ), transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 70, 28, 1, true), mat);
    beam.position.y = 35;
    g.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.94, r * 1.06, 40), M.hdr(new THREE.MeshBasicMaterial({ color: lin(TURQ), side: THREE.DoubleSide, transparent: true, opacity: 0.95, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 3.5));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    g.add(ring);
    g.userData = { mat };
    return g;
  };

  /* ---------- hedef işareti (tespit sonrası) ---------- */
  M.tagMark = () => {
    const cv = canvas(96, 96), c = cv.getContext('2d');
    c.strokeStyle = '#19d3c5'; c.lineWidth = 7; c.lineJoin = 'miter';
    for (const s of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      c.beginPath();
      c.moveTo(48 + s[0] * 40, 48 + s[1] * 18); c.lineTo(48 + s[0] * 40, 48 + s[1] * 40); c.lineTo(48 + s[0] * 18, 48 + s[1] * 40);
      c.stroke();
    }
    c.fillStyle = '#19d3c5'; c.beginPath(); c.arc(48, 48, 7, 0, 6.3); c.fill();
    const m = M.hdr(new THREE.SpriteMaterial({ map: ctex(cv), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }), 2.2);
    const s = new THREE.Sprite(m);
    s.scale.set(7, 7, 1);
    s.renderOrder = 5;
    return s;
  };

  /* ---------- yer gölgesi (gölge haritası kapalıyken) ---------- */
  M.shadow = () => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ map: U.blobTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)', 64), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    m.rotation.x = -Math.PI / 2;
    return m;
  };
})();
