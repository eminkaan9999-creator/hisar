/* HİSAR UÇAN GÖZ — ortak yardımcılar */
(function () {
  'use strict';
  const UG = (window.UG = window.UG || {});
  const U = (UG.util = {});

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smoothstep = (a, b, x) => {
    const t = U.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  // kare hızından bağımsız yumuşatma katsayısı
  U.damp = (tau, dt) => 1 - Math.exp(-dt / Math.max(tau, 1e-4));
  U.wrapPi = (a) => {
    a = (a + Math.PI) % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return a - Math.PI;
  };
  U.DEG = Math.PI / 180;

  // tohumlu rastgele sayı (mulberry32)
  U.rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  function hash2(ix, iz, seed) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed + 1, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  U.hash2 = hash2;

  U.vnoise = (x, z, seed) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };

  U.fbm = (x, z, oct, seed) => {
    let s = 0, a = 1, f = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      s += a * U.vnoise(x * f, z * f, seed + i * 17);
      n += a;
      a *= 0.5;
      f *= 2.03;
    }
    return s / n;
  };

  // noktanın çoklu çizgiye uzaklığı; {d, t} döner (t: 0..1 yol boyunca)
  U.distToPolyline = (px, pz, pts) => {
    let best = Infinity, bestT = 0, acc = 0, total = 0;
    const lens = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      lens.push(l);
      total += l;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
      const dx = bx - ax, dz = bz - az;
      const l2 = dx * dx + dz * dz || 1;
      const t = U.clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
      const d = Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
      if (d < best) {
        best = d;
        bestT = (acc + lens[i] * t) / (total || 1);
      }
      acc += lens[i];
    }
    return { d: best, t: bestT };
  };

  // uzun işlerde ekrana nefes aldır: son moladan bu yana 12 ms geçtiyse bir sonraki kareye bırakır (await U.nefes())
  let molaT = 0;
  U.nefes = () => {
    const t = performance.now();
    if (t - molaT < 12) return Promise.resolve();
    return new Promise((r) => setTimeout(() => { molaT = performance.now(); r(); }, 0));
  };

  // bölümlerin ayar varsayılanları: UG.ayarVarsayilan.anahtar = değer (dosya yüklenirken yazılır; saklanan ayar varsa o geçerlidir)
  UG.ayarVarsayilan = {};
  // bölümün kendi biçemini sayfaya ekler (her bölüm kendi dosyasında durur)
  UG.css = (metin) => {
    const s = document.createElement('style');
    s.textContent = metin;
    document.head.appendChild(s);
    return s;
  };

  U.fmtTime = (t) => {
    if (!isFinite(t)) return '–';
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  };

  // kalıcı kayıt (yoksa sessizce bellekte tutar)
  const KEY = 'hisar-ucangoz-v1';
  let mem = null;
  U.store = {
    load() {
      if (mem) return mem;
      try {
        const raw = window.localStorage.getItem(KEY);
        mem = raw ? JSON.parse(raw) : {};
      } catch (e) {
        mem = {};
      }
      if (!mem || typeof mem !== 'object') mem = {};
      return mem;
    },
    save() {
      try {
        window.localStorage.setItem(KEY, JSON.stringify(mem || {}));
      } catch (e) { /* kayıt yoksa oyun yine çalışır */ }
    },
    clear() {
      mem = {};
      try { window.localStorage.removeItem(KEY); } catch (e) { /* yok say */ }
    },
  };

  /* Renkli, düz yüzeyli (low-poly) geometri biriktirici.
     Tüm parçalar tek bir BufferGeometry olur: tek çizim çağrısı. */
  const _v = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _c = new THREE.Color();
  const _e = new THREE.Euler();

  // sRGB renk kodunu doğrusal uzaya çevir (ışık hesabı doğrusal yapılır)
  U.col = (hex) => new THREE.Color(hex).convertSRGBToLinear();

  const _n = new THREE.Vector3();
  const _nm = new THREE.Matrix3();
  U.Builder = class {
    constructor(uvScale) {
      this.pos = [];
      this.col = [];
      this.nor = [];
      this.uv = [];
      this.uvScale = uvScale || 4; // doku tekrarı: kaç metrede bir
    }
    // geom: herhangi bir THREE geometrisi; matrix: yerleşim; color: sRGB renk; vary: yüzey başına ton oynaması
    // opt.uv: 'kutu' (varsayılan, dünya konumundan), 'kendi' (geometrinin kendi UV'si)
    add(geom, matrix, color, vary, opt) {
      const g = geom.index ? geom.toNonIndexed() : geom;
      const p = g.attributes.position, nrm = g.attributes.normal, guv = g.attributes.uv;
      const own = opt && opt.uv === 'kendi' && guv;
      const gc = opt && opt.vcol ? g.attributes.color : null;       // geometrinin kendi ton çarpanı (iki renkli kabuklar için)
      const sc = (opt && opt.uvScale) || this.uvScale;
      _c.set(color).convertSRGBToLinear();
      const r0 = _c.r, g0 = _c.g, b0 = _c.b;
      if (matrix) _nm.getNormalMatrix(matrix);
      for (let i = 0; i < p.count; i += 3) {
        let k = 1;
        if (vary) k = 1 + (Math.random() - 0.5) * 2 * vary;
        const base = this.pos.length;
        for (let j = 0; j < 3; j++) {
          _v.fromBufferAttribute(p, i + j);
          if (matrix) _v.applyMatrix4(matrix);
          this.pos.push(_v.x, _v.y, _v.z);
          const kc = gc ? k * gc.getX(i + j) : k;
          this.col.push(r0 * kc, g0 * kc, b0 * kc);
          if (nrm) { _n.fromBufferAttribute(nrm, i + j); if (matrix) _n.applyMatrix3(_nm).normalize(); }
          else _n.set(0, 1, 0);
          this.nor.push(_n.x, _n.y, _n.z);
        }
        if (own) {
          for (let j = 0; j < 3; j++) this.uv.push(guv.getX(i + j), guv.getY(i + j));
        } else {
          // kutu izdüşümü: yüzeyin baktığı eksene göre düzlemsel doku
          const P = this.pos;
          const ax = P[base + 3] - P[base], ay = P[base + 4] - P[base + 1], az = P[base + 5] - P[base + 2];
          const bx = P[base + 6] - P[base], by = P[base + 7] - P[base + 1], bz = P[base + 8] - P[base + 2];
          const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx);
          for (let j = 0; j < 3; j++) {
            const x = P[base + j * 3], y = P[base + j * 3 + 1], z = P[base + j * 3 + 2];
            if (ny >= nx && ny >= nz) this.uv.push(x / sc, z / sc);
            else if (nx >= nz) this.uv.push(z / sc, y / sc);
            else this.uv.push(x / sc, y / sc);
          }
        }
      }
      if (g !== geom) g.dispose();
      return this;
    }
    mat(x, y, z, rx, ry, rz, sx, sy, sz) {
      _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
      _q.setFromEuler(_e);
      _p.set(x, y, z);
      _s.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      return _m.compose(_p, _q, _s);
    }
    box(w, h, d, x, y, z, color, ry, vary, rx, rz) {
      const g = new THREE.BoxGeometry(w, h, d);
      this.add(g, this.mat(x, y, z, rx || 0, ry || 0, rz || 0), color, vary);
      g.dispose();
      return this;
    }
    cyl(rTop, rBot, h, seg, x, y, z, color, vary, rx, ry, rz, open) {
      const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, !!open);
      this.add(g, this.mat(x, y, z, rx || 0, ry || 0, rz || 0), color, vary);
      g.dispose();
      return this;
    }
    sph(r, x, y, z, color, sx, sy, sz, seg) {
      const g = new THREE.SphereGeometry(r, seg || 10, Math.max(6, ((seg || 10) * 0.7) | 0));
      this.add(g, this.mat(x, y, z, 0, 0, 0, sx, sy, sz), color);
      g.dispose();
      return this;
    }
    build() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      geo.computeBoundingSphere();
      return geo;
    }
    mesh(material, shadow) {
      const m = new THREE.Mesh(this.build(), material);
      if (shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
      return m;
    }
  };

  // aynı konumdaki köşeleri birleştirip yumuşak yüzey normali hesapla (yuvarlatılmış gövdeler için)
  U.smooth = (geo) => {
    const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count;
    const map = new Map(), idx = [], pos = [];
    for (let i = 0; i < n; i++) {
      const v = ix ? ix.getX(i) : i;
      const k = Math.round(p.getX(v) * 1e5) + ',' + Math.round(p.getY(v) * 1e5) + ',' + Math.round(p.getZ(v) * 1e5);
      let j = map.get(k);
      if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p.getX(v), p.getY(v), p.getZ(v)); }
      idx.push(j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  // yazı içeren küçük doku (etiket, numara)
  U.textTexture = (text, opt) => {
    opt = opt || {};
    const size = opt.size || 128;
    const w = opt.w || size * 2, h = opt.h || size;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d');
    if (opt.bg) {
      g.fillStyle = opt.bg;
      const r = h * 0.28;
      g.beginPath();
      g.moveTo(r, 0); g.lineTo(w - r, 0); g.quadraticCurveTo(w, 0, w, r);
      g.lineTo(w, h - r); g.quadraticCurveTo(w, h, w - r, h);
      g.lineTo(r, h); g.quadraticCurveTo(0, h, 0, h - r);
      g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0);
      g.fill();
    }
    g.font = (opt.weight || 700) + ' ' + Math.floor(h * (opt.scale || 0.7)) + 'px "Big Shoulders Display","Barlow Condensed","Arial Narrow",Arial,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = opt.color || '#ffffff';
    g.fillText(text, w / 2, h / 2 + h * 0.04);
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  };

  // yumuşak ışık lekesi dokusu (hale, bulut, gölge)
  U.blobTexture = (inner, outer, size) => {
    size = size || 128;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, inner);
    gr.addColorStop(1, outer);
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(cv);
    return tex;
  };
})();
