/* HİSAR UÇAN GÖZ — kendi modelini yükleme: 3B dosyadan uçan araç
   STL (ikili, metin), OBJ ve GLB okunur. Hacim, ağırlık merkezi ve atalet üçgenlerden hesaplanır (işaretli dörtyüzlülerin toplamı).
   Birim, yön, motor yerleri, ağırlık ve parçalar kendiliğinden önerilir; pencerede düzeltilir.
   Dosya yalnız bu cihazda (IndexedDB 'ucangoz-ikiz') saklanır, hiçbir yere gönderilmez.
   Dışarıya: UG.ikiz {ac(), ag(ham3b) → {mesh}, coz(tampon, ad) → ham ağ, isle(ham ağ) → ölçülmüş model} */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, V3 = THREE.Vector3, INC = 0.0254;
  const EN_COK = 120e6, GORUNEN = 80000;                                    // dosya boyu (bayt), uçarken çizilen en çok üçgen
  const RENK = [[0x3b4249, 'Koyu gri'], [0xb9c0c5, 'Açık gri'], [0xc9402e, 'Kırmızı'], [0xe0a02a, 'Sarı'], [0x2b76cc, 'Mavi'], [0x3a9a5c, 'Yeşil']];
  const BIRIM = { mm: 0.001, cm: 0.01, m: 1 };
  const SOZ = (m) => Object.assign(new Error(m), { soz: true });            // kullanıcıya olduğu gibi gösterilecek hata
  const bekle = () => new Promise((t) => setTimeout(t, 0));
  const srgb = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

  /* ---------- okuma: her biri {P (köşeler), X (üçgenler) | null, UV, K (renk) , ...} parçaları verir ---------- */
  const buyut = (d) => { const y = new d.constructor(d.length * 2); y.set(d); return y; };
  // bayt dizisi üstünde yürüyen okuyucu: büyük metin dosyasını dizgeye çevirmeden
  class Tarayici {
    constructor(B) { this.B = B; this.i = 0; }
    devam() { const B = this.B; let b = B[this.i]; while (b === 32 || b === 9 || b === 13) b = B[++this.i]; return b > 32 && b !== 35; }
    satir() { const j = this.B.indexOf(10, this.i); this.i = j < 0 ? this.B.length : j + 1; }
    sayi() {
      const B = this.B;
      if (!this.devam()) return NaN;
      let b = B[this.i], s = 1, v = 0, us = 0, n = 0;
      if (b === 45 || b === 43) { if (b === 45) s = -1; b = B[++this.i]; }
      while (b >= 48 && b <= 57) { v = v * 10 + b - 48; n++; b = B[++this.i]; }
      if (b === 46) { b = B[++this.i]; while (b >= 48 && b <= 57) { v = v * 10 + b - 48; n++; us--; b = B[++this.i]; } }
      if (n && (b === 101 || b === 69)) {
        let e = 0, es = 1;
        b = B[++this.i];
        if (b === 45 || b === 43) { if (b === 45) es = -1; b = B[++this.i]; }
        while (b >= 48 && b <= 57) { e = e * 10 + b - 48; b = B[++this.i]; }
        us += es * e;
      }
      return n ? s * v * Math.pow(10, us) : NaN;
    }
  }
  function stlIkili(v, n) {
    const P = new Float32Array(n * 9);
    for (let i = 0, o = 96; i < n; i++, o += 50) for (let k = 0; k < 9; k++) P[i * 9 + k] = v.getFloat32(o + k * 4, true);
    return [{ P }];
  }
  function stlMetin(B) {
    const t = new Tarayici(B);
    let P = new Float32Array(9 << 12), n = 0;
    for (let j = B.indexOf(118); j >= 0; j = B.indexOf(118, t.i)) {         // "vertex x y z"
      t.i = j + 1;
      if (B[j + 1] !== 101 || B[j + 2] !== 114 || B[j + 5] !== 120) continue;
      t.i = j + 6;
      if (n + 3 > P.length) P = buyut(P);
      P[n++] = t.sayi(); P[n++] = t.sayi(); P[n++] = t.sayi();
    }
    if (n % 9) throw SOZ('Dosya yarım kalmış.');
    return [{ P: P.slice(0, n) }];
  }
  function obj(B) {
    const t = new Tarayici(B), f = [];
    let P = new Float32Array(3 << 13), X = new Uint32Array(3 << 14), K = null, n = 0, m = 0, enK = 1;
    while (t.i < B.length) {
      t.devam();
      const b = B[t.i], ara = B[t.i + 1] === 32 || B[t.i + 1] === 9;
      if (b === 118 && ara) {                                               // köşe, isteğe bağlı renk
        t.i++;
        if (n + 3 > P.length) { P = buyut(P); if (K) K = buyut(K); }
        for (let k = 0; k < 3; k++) P[n + k] = t.sayi();
        const r = [];
        while (t.devam() && r.length < 3) { const x = t.sayi(); if (!(x >= 0)) break; r.push(x); }
        if (r.length === 3) { if (!K) K = new Float32Array(P.length).fill(1); for (let k = 0; k < 3; k++) { K[n + k] = r[k]; enK = Math.max(enK, r[k]); } }
        n += 3;
      } else if (b === 102 && ara) {                                        // yüzey: çokgen yelpazeye bölünür, eksi numara sondan sayar
        t.i++; f.length = 0;
        while (t.devam()) {
          const k = t.sayi(), j = k < 0 ? n / 3 + k : k - 1;
          if (!(j >= 0)) throw SOZ('Dosya bozuk: yüzeyler okunamadı.');
          f.push(j);
          while (B[t.i] > 32) t.i++;
        }
        for (let i = 2; i < f.length; i++) { if (m + 3 > X.length) X = buyut(X); X[m++] = f[0]; X[m++] = f[i - 1]; X[m++] = f[i]; }
      }
      t.satir();
    }
    if (K) { K = K.slice(0, n); for (let i = 0; i < n; i++) K[i] = srgb(K[i] / (enK > 1 ? 255 : 1)); }
    return [{ P: P.slice(0, n), X: X.slice(0, m), K }];
  }
  const SIKISIK = { KHR_draco_mesh_compression: 'Draco', EXT_meshopt_compression: 'Meshopt' };
  const TIP = { 5120: ['getInt8', 1, 127], 5121: ['getUint8', 1, 255], 5122: ['getInt16', 2, 32767], 5123: ['getUint16', 2, 65535], 5125: ['getUint32', 4, 4294967295], 5126: ['getFloat32', 4, 1] };
  async function glb(tampon) {
    const v = new DataView(tampon), son = Math.min(tampon.byteLength, v.getUint32(8, true));
    let J = null, bin = -1, binBoy = 0;
    if (v.getUint32(4, true) !== 2) throw SOZ('Bu GLB dosyası çok eski. Yeniden dışa aktar.');
    if (v.getUint32(8, true) > tampon.byteLength) throw SOZ('Dosya yarım kalmış.');
    for (let o = 12; o + 8 <= son;) {
      const n = v.getUint32(o, true), t = v.getUint32(o + 4, true);
      if (t === 0x4e4f534a) J = JSON.parse(new TextDecoder().decode(new Uint8Array(tampon, o + 8, n))); else if (t === 0x004e4942 && bin < 0) { bin = o + 8; binBoy = n; }
      o += 8 + n;
    }
    if (!J) throw SOZ('Dosya bozuk.');
    for (const e of J.extensionsRequired || []) if (SIKISIK[e]) throw SOZ('Bu dosya sıkıştırılmış (' + SIKISIK[e] + '). Modeli sıkıştırmadan GLB, STL ya da OBJ olarak kaydet.');
    const oku = (gor, kay, tur, adet, nk, norm, yaz) => {                   // görünümden adet×nk sayı okur
      const g = J.bufferViews[gor], [al, boy, bol] = TIP[tur], ad = g.byteStride || boy * nk, bas = bin + (g.byteOffset || 0) + (kay || 0);
      if (g.buffer || (J.buffers[0].uri && bin < 0)) throw SOZ('Bu dosya başka dosyalara bağlı. Tek parça GLB olarak kaydet.');
      if (bas + (adet - 1) * ad + boy * nk > bin + binBoy) throw SOZ('Dosya yarım kalmış.');
      for (let i = 0; i < adet; i++) for (let k = 0; k < nk; k++) { const x = v[al](bas + i * ad + k * boy, true); yaz(i, k, norm ? Math.max(-1, x / bol) : x); }
    };
    const veri = (i, T) => {
      const a = J.accessors[i], nk = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], o = new T(a.count * nk), s = a.sparse;
      if (a.bufferView != null) oku(a.bufferView, a.byteOffset, a.componentType, a.count, nk, a.normalized, (j, k, x) => { o[j * nk + k] = x; });
      if (s) {                                                              // seyrek düzeltmeler
        const yer = new Uint32Array(s.count);
        oku(s.indices.bufferView, s.indices.byteOffset, s.indices.componentType, s.count, 1, false, (j, k, x) => { yer[j] = x; });
        oku(s.values.bufferView, s.values.byteOffset, a.componentType, s.count, nk, a.normalized, (j, k, x) => { o[yer[j] * nk + k] = x; });
      }
      return { o, nk, n: a.count };
    };
    const L = [], a = new V3();
    const dugum = (i, ust) => {
      const d = J.nodes[i], D = new THREE.Matrix4();
      if (d.matrix) D.fromArray(d.matrix); else D.compose(new V3().fromArray(d.translation || [0, 0, 0]), new THREE.Quaternion().fromArray(d.rotation || [0, 0, 0, 1]), new V3().fromArray(d.scale || [1, 1, 1]));
      D.premultiply(ust);
      if (d.mesh != null) for (const p of J.meshes[d.mesh].primitives) {
        if ((p.mode != null && p.mode < 4) || p.attributes.POSITION == null) continue;
        const P = veri(p.attributes.POSITION, Float32Array).o, m = (J.materials || [])[p.material] || {}, b = m.pbrMetallicRoughness || {}, c = b.baseColorFactor || [1, 1, 1, 1], doku = b.baseColorTexture ? (J.textures[b.baseColorTexture.index] || {}).source : null;
        for (let k = 0; k < P.length; k += 3) { a.fromArray(P, k).applyMatrix4(D).toArray(P, k); }
        let X = p.indices != null ? veri(p.indices, Uint32Array).o : Uint32Array.from({ length: P.length / 3 }, (x, k) => k);
        if (p.mode > 4) { const Y = []; for (let k = 2; k < X.length; k++) if (p.mode === 6) Y.push(X[0], X[k - 1], X[k]); else Y.push(X[k - 2], X[k - 1 + (k & 1 ? 1 : 0)], X[k - (k & 1 ? 1 : 0)]); X = Uint32Array.from(Y); }   // şerit ve yelpaze
        if (D.determinant() < 0) for (let k = 0; k < X.length; k += 3) { const x = X[k]; X[k] = X[k + 1]; X[k + 1] = x; }
        const kr = p.attributes.COLOR_0 != null ? veri(p.attributes.COLOR_0, Float32Array) : null, K = kr && new Float32Array(P.length);
        if (kr) for (let k = 0; k < kr.n; k++) for (let j = 0; j < 3; j++) K[k * 3 + j] = kr.o[k * kr.nk + j];
        L.push({ P, X, K, f: c, doku, UV: doku != null && p.attributes['TEXCOORD_' + (b.baseColorTexture.texCoord || 0)] != null ? veri(p.attributes['TEXCOORD_' + (b.baseColorTexture.texCoord || 0)], Float32Array).o : null, puruz: b.roughnessFactor == null ? 1 : b.roughnessFactor, metal: b.metallicFactor == null ? 1 : b.metallicFactor, malli: p.material != null });
      }
      for (const c of d.children || []) dugum(c, D);
    };
    const s = (J.scenes || [])[J.scene || 0], kok = s ? s.nodes || [] : (J.nodes || []).map((x, i) => i);
    for (const i of kok) dugum(i, new THREE.Matrix4());
    // dokular: resimler çözülür
    const R = {};
    for (const i of new Set(L.map((p) => p.doku))) {
      const im = i != null && J.images[i];
      if (!im || im.bufferView == null) continue;
      const g = J.bufferViews[im.bufferView], url = URL.createObjectURL(new Blob([new Uint8Array(tampon, bin + (g.byteOffset || 0), g.byteLength)], { type: im.mimeType })), e = new Image();
      await new Promise((t) => { e.onload = () => { R[i] = e; t(); }; e.onerror = t; e.src = url; });
      URL.revokeObjectURL(url);
    }
    return Object.assign(L, { resim: R, yukariY: true });
  }
  // parçaları tek ağda toplar; dokular tek resimde yan yana dizilir
  function birlestir(L) {
    const R = L.resim || {}, dk = [...new Set(L.map((p) => p.doku))].filter((i) => i != null && R[i]);
    let n = 0, m = 0;
    for (const p of L) { n += p.P.length; m += p.X ? p.X.length : p.P.length / 3; }
    if (!m) throw SOZ('Dosyada yüzey yok.');
    const M = { P: new Float32Array(n), X: new Uint32Array(m), UV: null, K: null, doku: null, puruz: 0.55, metal: 0.1, yukariY: !!L.yukariY };
    if (L.some((p) => p.malli)) { M.puruz = M.metal = 0; for (const p of L) { const y = (p.X ? p.X.length : p.P.length / 3) / m; M.puruz += p.puruz * y; M.metal += p.metal * y; } M.puruz = U.clamp(M.puruz, 0.25, 1); M.metal = Math.min(M.metal, 0.5); }
    if (dk.length || L.some((p) => p.K || (p.f && p.malli))) M.K = new Float32Array(n).fill(1);
    let k = 0, boy = 0;
    const hucre = {};
    if (dk.length) {
      const bosVar = L.some((p) => !hucreli(p, R, dk.length)), adet = dk.length + (bosVar ? 1 : 0), cv = document.createElement('canvas');
      k = Math.ceil(Math.sqrt(adet)); boy = k > 1 ? 2048 : Math.min(2048, Math.max(R[dk[0]].width, R[dk[0]].height));
      cv.width = cv.height = boy;
      const g = cv.getContext('2d'), h = boy / k;
      g.fillStyle = '#fff'; g.fillRect(0, 0, boy, boy);
      dk.forEach((d, i) => { hucre[d] = [i % k, (i / k) | 0]; g.drawImage(R[d], (i % k) * h, ((i / k) | 0) * h, h, h); });
      M.beyaz = [(((adet - 1) % k) + 0.5) / k, ((((adet - 1) / k) | 0) + 0.5) / k];
      M.doku = cv; M.UV = new Float32Array((n / 3) * 2);
    }
    let i = 0, j = 0;
    for (const p of L) {
      const nk = p.P.length / 3, b = i / 3, f = p.f || [1, 1, 1];
      M.P.set(p.P, i);
      if (p.X) for (let q = 0; q < p.X.length; q++) { if (p.X[q] >= nk) throw SOZ('Dosya bozuk: yüzeyler okunamadı.'); M.X[j++] = b + p.X[q]; } else for (let q = 0; q < nk; q++) M.X[j++] = b + q;
      if (M.K) for (let q = 0; q < nk * 3; q++) M.K[i + q] = (p.K ? p.K[q] : 1) * f[q % 3];
      if (M.UV) {
        const h = hucreli(p, R, dk.length) ? hucre[p.doku] : null;
        for (let q = 0; q < nk; q++) {
          const o = (b + q) * 2;
          M.UV[o] = h ? (h[0] + (k > 1 ? U.clamp(p.UV[q * 2], 0.004, 0.996) : p.UV[q * 2])) / k : M.beyaz[0];
          M.UV[o + 1] = h ? (h[1] + (k > 1 ? U.clamp(p.UV[q * 2 + 1], 0.004, 0.996) : p.UV[q * 2 + 1])) / k : M.beyaz[1];
        }
      }
      i += p.P.length;
    }
    for (let q = 0; q < M.P.length; q++) if (!isFinite(M.P[q])) throw SOZ('Dosya bozuk: sayılar okunamadı.');
    return M;
  }
  // dokulu parça; birden çok doku varken yinelenen (0–1 dışına taşan) döşeme tek resme sığmaz, düz renk kalır
  const hucreli = (p, R, adet) => {
    if (!p.UV || !R[p.doku]) return false;
    if (adet > 1 && p.tasar == null) { p.tasar = false; for (let i = 0; i < p.UV.length; i++) if (p.UV[i] < -0.02 || p.UV[i] > 1.02) { p.tasar = true; break; } }
    return !p.tasar;
  };
  // dosyanın içeriğine bakarak türünü anlar (uzantı yanıltabilir)
  async function coz(tampon, ad) {
    const n = tampon.byteLength, B = new Uint8Array(tampon), v = new DataView(tampon);
    if (n < 16) throw SOZ('Dosya boş.');
    let bas = '';
    for (let i = 0; i < Math.min(n, 4096); i++) bas += String.fromCharCode(B[i]);
    const stl = /\.stl$/i.test(ad || ''), nT = n >= 84 ? v.getUint32(80, true) : 0;
    let L;
    if (bas.startsWith('glTF')) L = await glb(tampon);
    else if (nT && n >= 84 + nT * 50 && (stl || n < 90 + nT * 52)) L = stlIkili(v, nT);
    else if (/^\s*solid/i.test(bas) && /facet|endsolid/i.test(bas)) L = stlMetin(B);
    else if (stl) throw SOZ(nT && nT < 1e7 ? 'Dosya yarım kalmış.' : 'Dosya bozuk.');
    else if (/^\s*\{/.test(bas) && /"(asset|scenes|buffers)"/.test(bas)) throw SOZ('Bu dosya çok parçalı. Modeli tek dosya, GLB olarak kaydet.');
    else if (/(^|\n)[ \t]*(v|vn|vt|f|g|o|mtllib|usemtl)[ \t]/.test(bas) && !/[\x00-\x08]/.test(bas)) L = obj(B);
    else throw SOZ('Bu dosya açılamıyor. STL, OBJ ya da GLB seç.');
    return birlestir(L);
  }

  /* ---------- ağ hesapları ---------- */
  const kutu = (P) => { const a = [1e30, 1e30, 1e30], b = [-1e30, -1e30, -1e30]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < a[k]) a[k] = P[i]; if (P[i] > b[k]) b[k] = P[i]; } return [a, b]; };
  // aynı `s` boylu göze düşen köşelere aynı numara; ağın köşelerini birleştirmek için de, kümelemek için de
  function numarala(P, s, bas) {
    const n = P.length / 3, id = new Uint32Array(n);
    let gen = 1;
    while (gen < n * 1.6) gen *= 2;
    const T = new Int32Array(gen).fill(-1), Q = new Int32Array(n * 3), ma = gen - 1;
    let say = 0;
    for (let i = 0; i < n; i++) {
      const x = Math.round((P[i * 3] - bas[0]) / s), y = Math.round((P[i * 3 + 1] - bas[1]) / s), z = Math.round((P[i * 3 + 2] - bas[2]) / s);
      let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)); h = (h ^ (h >>> 15)) & ma;
      for (;;) {
        const k = T[h];
        if (k < 0) { T[h] = say; Q[say * 3] = x; Q[say * 3 + 1] = y; Q[say * 3 + 2] = z; id[i] = say++; break; }
        if (Q[k * 3] === x && Q[k * 3 + 1] === y && Q[k * 3 + 2] === z) { id[i] = k; break; }
        h = (h + 1) & ma;
      }
    }
    return { id, say };
  }
  // açık kenarların oranı: kapalı ağda her kenar iki üçgende, ters yönlerde geçer
  function acikKenar(X, id) {
    let gen = 1;
    while (gen < X.length * 1.2) gen *= 2;
    const A = new Int32Array(gen).fill(-1), B = new Int32Array(gen), S = new Int8Array(gen), ma = gen - 1;
    let kenar = 0, acik = 0;
    for (let i = 0; i < X.length; i += 3) for (let k = 0; k < 3; k++) {
      const u = id[X[i + k]], w = id[X[i + ((k + 1) % 3)]], a = Math.min(u, w), b = Math.max(u, w);
      if (a === b) continue;
      let h = Math.imul(a, 73856093) ^ Math.imul(b, 83492791); h = (h ^ (h >>> 13)) & ma;
      while (A[h] >= 0 && (A[h] !== a || B[h] !== b)) h = (h + 1) & ma;
      if (A[h] < 0) { A[h] = a; B[h] = b; kenar++; }
      S[h] += u < w ? 1 : -1;
    }
    for (let h = 0; h < gen; h++) if (A[h] >= 0 && S[h]) acik++;
    return kenar ? acik / kenar : 1;
  }
  // hacim, ağırlık merkezi ve merkeze göre ∫x·xᵀ/V (kov: xx yy zz xy yz zx); eşit yoğunluk varsayılır
  function hacimOlc(P, X, o) {
    let V = 0, alan = 0;
    const c = [0, 0, 0], q = [0, 0, 0, 0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], d = [0, 0, 0], s = [0, 0, 0];
    for (let i = 0; i < X.length; i += 3) {
      for (let k = 0; k < 3; k++) { a[k] = P[X[i] * 3 + k] - o[k]; b[k] = P[X[i + 1] * 3 + k] - o[k]; d[k] = P[X[i + 2] * 3 + k] - o[k]; s[k] = a[k] + b[k] + d[k]; }
      const x = b[1] * d[2] - b[2] * d[1], y = b[2] * d[0] - b[0] * d[2], z = b[0] * d[1] - b[1] * d[0], t = a[0] * x + a[1] * y + a[2] * z;
      V += t / 6;
      for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; c[k] += (t * s[k]) / 24; q[k] += (t * (a[k] * a[k] + b[k] * b[k] + d[k] * d[k] + s[k] * s[k])) / 120; q[k + 3] += (t * (a[k] * a[l] + b[k] * b[l] + d[k] * d[l] + s[k] * s[l])) / 120; }
      const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      alan += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2;
    }
    if (V) for (let k = 0; k < 3; k++) c[k] /= V;
    return { V, alan, com: c.map((x, k) => x + o[k]), kov: V ? q.map((x, k) => x / V - (k < 3 ? c[k] * c[k] : c[k - 3] * c[(k - 2) % 3])) : q };
  }
  // köşe kümeleme: aynı göze düşen köşeler birleşir; göz, üçgen sayısı hedefe inene kadar büyür
  function sadelestir(M, hedef, alan, bas) {
    const X = M.X;
    let s = Math.sqrt((2 * alan) / hedef) * 0.75, N = null;
    for (let t = 0; t < 12; t++) {
      N = numarala(M.P, s, bas);
      let n = 0;
      for (let i = 0; i < X.length; i += 3) { const a = N.id[X[i]], b = N.id[X[i + 1]], c = N.id[X[i + 2]]; if (a !== b && b !== c && a !== c) n++; }
      if (n <= hedef) break;
      s *= Math.max(1.06, Math.sqrt(n / hedef));
    }
    const id = N.id, C = new Float64Array(N.say * 4), n = id.length;
    for (let i = 0; i < n; i++) { const k = id[i] * 4; C[k] += M.P[i * 3]; C[k + 1] += M.P[i * 3 + 1]; C[k + 2] += M.P[i * 3 + 2]; C[k + 3]++; }
    // konum gözden gelir; doku yeri ayrı olan köşeler (dikişler) ayrı kalır
    let yer = id, say = N.say;
    if (M.UV) { const Q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { Q[i * 3] = id[i]; Q[i * 3 + 1] = M.UV[i * 2] * 24; Q[i * 3 + 2] = M.UV[i * 2 + 1] * 24; } const K = numarala(Q, 1, [0, 0, 0]); yer = K.id; say = K.say; }
    const Y = { P: new Float32Array(say * 3), X: null, UV: M.UV && new Float32Array(say * 2), K: M.K && new Float32Array(say * 3) }, top = new Float32Array(say);
    for (let i = 0; i < n; i++) {
      const j = yer[i], k = id[i] * 4;
      top[j]++;
      for (let q = 0; q < 3; q++) { Y.P[j * 3 + q] = C[k + q] / C[k + 3]; if (Y.K) Y.K[j * 3 + q] += M.K[i * 3 + q]; }
      if (Y.UV) { Y.UV[j * 2] += M.UV[i * 2]; Y.UV[j * 2 + 1] += M.UV[i * 2 + 1]; }
    }
    for (let j = 0; j < say; j++) { if (Y.UV) { Y.UV[j * 2] /= top[j]; Y.UV[j * 2 + 1] /= top[j]; } if (Y.K) for (let q = 0; q < 3; q++) Y.K[j * 3 + q] /= top[j]; }
    const Z = [];
    for (let i = 0; i < X.length; i += 3) { const a = id[X[i]], b = id[X[i + 1]], c = id[X[i + 2]]; if (a !== b && b !== c && a !== c) Z.push(yer[X[i]], yer[X[i + 1]], yer[X[i + 2]]); }
    Y.X = Uint32Array.from(Z);
    return Object.assign({}, M, Y);
  }
  // okunan ağı ölçer ve çizime hazırlar
  async function isle(M) {
    const [a, b] = kutu(M.P), en = Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (!(en > 0)) throw SOZ('Modelin boyu sıfır.');
    const ort = [0, 1, 2].map((k) => (a[k] + b[k]) / 2), ucgen = M.X.length / 3;
    await bekle();
    const N = numarala(M.P, en * 1e-5, a), h = hacimOlc(M.P, M.X, ort), kv = [0, 1, 2].reduce((x, k) => x * Math.max(b[k] - a[k], en * 1e-4), 1);
    await bekle();
    const acik = acikKenar(M.X, N.id), kapali = acik < 0.01 && Math.abs(h.V) > kv * 0.002;
    if (h.V < 0) for (let i = 0; i < M.X.length; i += 3) { const x = M.X[i]; M.X[i] = M.X[i + 1]; M.X[i + 1] = x; }   // yüzeyler içe bakıyormuş
    await bekle();
    const Y = ucgen > GORUNEN ? sadelestir(M, GORUNEN, h.alan, a) : M;
    const o = { P: Y.P, X: Y.X, UV: Y.UV, K: Y.K, doku: M.doku, puruz: M.puruz, metal: M.metal, yukariY: M.yukariY, kutu: [a, b], ucgen, kapali, acik };
    // açık ağın içi belirsizdir: sınır kutusu dolu sayılır
    return Object.assign(o, kapali ? { hacim: Math.abs(h.V), com: h.com, kov: h.kov } : { hacim: 0, com: ort, kov: [0, 1, 2].map((k) => ((b[k] - a[k]) * (b[k] - a[k])) / 12).concat([0, 0, 0]) });
  }

  /* ---------- araç eksenine çevirme ----------
     A: açık model {ham (ölçülmüş ağ), ay (ayarlar)}; ay.q yön, ay.birim metreye çarpan, ay.o motorların ortası (araç ekseninde, metre) */
  let A = null;
  const T = { q: new THREE.Quaternion(), m: new THREE.Matrix4(), v: new V3(), w: new V3() };
  const donusum = (a) => T.m.compose(T.w.set(-a.ay.o[0], -a.ay.o[1], -a.ay.o[2]), T.q.fromArray(a.ay.q), T.v.setScalar(a.ay.birim));
  const kutuD = (a) => {                                                    // döndürülmüş sınır kutusu (metre, kaydırmasız)
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], k = a.ham.kutu;
    T.q.fromArray(a.ay.q);
    for (let i = 0; i < 8; i++) { T.v.set(k[i & 1][0], k[(i >> 1) & 1][1], k[(i >> 2) & 1][2]).applyQuaternion(T.q).multiplyScalar(a.ay.birim).toArray(T.d || (T.d = [])); for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], T.d[j]); hi[j] = Math.max(hi[j], T.d[j]); } }
    return [lo, hi];
  };
  const comD = (a) => new V3().fromArray(a.ham.com).applyQuaternion(T.q.fromArray(a.ay.q)).multiplyScalar(a.ay.birim);
  const kovD = (a) => {                                                     // kov'un araç eksenindeki köşegeni (m²)
    const k = a.ham.kov, K = [[k[0], k[3], k[5]], [k[3], k[1], k[4]], [k[5], k[4], k[2]]], e = [new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1)], b2 = a.ay.birim * a.ay.birim;
    T.q.fromArray(a.ay.q); T.q.set(-T.q.x, -T.q.y, -T.q.z, T.q.w);
    return e.map((v) => { const u = v.applyQuaternion(T.q).toArray(); let s = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += u[i] * K[i][j] * u[j]; return s * b2; });
  };
  // yüzeye alanla orantılı serpilmiş noktalar: x, y, z (metre, araç ekseninde, kaydırmasız) ve payına düşen alan
  const serp = (a) => {
    const { P, X } = a.ham, O = [], m = new THREE.Matrix4().compose(T.w.set(0, 0, 0), T.q.fromArray(a.ay.q), new V3().setScalar(a.ay.birim)), p = new V3(), e = new V3(), f = new V3(), c = new V3(), ucgen = (i) => { p.fromArray(P, X[i] * 3).applyMatrix4(m); e.fromArray(P, X[i + 1] * 3).applyMatrix4(m).sub(p); f.fromArray(P, X[i + 2] * 3).applyMatrix4(m).sub(p); return c.crossVectors(e, f).length() / 2; };
    let top = 0;
    for (let i = 0; i < X.length; i += 3) top += ucgen(i);
    for (let i = 0; i < X.length; i += 3) {
      const s = ucgen(i), n = Math.min(4000, Math.ceil((s / top) * 16000));
      for (let k = 0; k < n; k++) {
        let u = (0.5 + k * 0.7548777) % 1, v = (0.5 + k * 0.5698403) % 1;
        if (n === 1) u = v = 1 / 3; else if (u + v > 1) { u = 1 - u; v = 1 - v; }
        O.push(p.x + e.x * u + f.x * v, p.y + e.y * u + f.y * v, p.z + e.z * u + f.z * v, s / n);
      }
    }
    return O;
  };

  /* ---------- öneriler ---------- */
  const birimOner = (ham) => { const L = Math.max(...[0, 1, 2].map((k) => ham.kutu[1][k] - ham.kutu[0][k])); return L < 1.7 ? 1 : L < 85 && !ham.yukariY ? 0.01 : L < 85 ? 0.01 : 0.001; };
  // en ince yön yukarıdır; dosya türünün alışılmış yönü eşitlikte kazanır. GLB'de ön +z'dir, çizim yazılımlarında +y
  const yonOner = (ham) => {
    const b = [0, 1, 2].map((k) => ham.kutu[1][k] - ham.kutu[0][k]), yk = ham.yukariY ? 1 : 2, ince = b.indexOf(Math.min(...b)), k = b[ince] < b[yk] * 0.8 ? ince : yk, q = new THREE.Quaternion();
    if (k === 2) q.setFromAxisAngle(new V3(1, 0, 0), -Math.PI / 2); else if (k === 0) q.setFromAxisAngle(new V3(0, 0, 1), Math.PI / 2); else if (ham.yukariY) q.setFromAxisAngle(new V3(0, 1, 0), Math.PI);
    return q.toArray();
  };
  // motorlar kolların ucundadır: dış bölgede kolların üstünde yükselen parçalar motordur, öyle bir şey yoksa kolun ucu alınır
  function motorBul(a) {
    const O = serp(a), [lo, hi] = kutuD(a), cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2, hw = (hi[0] - lo[0]) / 2, hl = (hi[2] - lo[2]) / 2, n = O.length / 4, y = a.ay, M = [], L = 2 * Math.max(hw, hl);
    const dis = (i) => Math.min(Math.abs(O[i * 4] - cx) / hw, Math.abs(O[i * 4 + 2] - cz) / hl) > 0.35;
    let y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) if (dis(i)) { y0 = Math.min(y0, O[i * 4 + 1]); y1 = Math.max(y1, O[i * 4 + 1]); }
    const motorlu = y1 - y0 > L * 0.07;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const N = [];
      let x = cx + sx * hw * 0.72, z = cz + sz * hl * 0.72, uc = 0;
      for (let i = 0; i < n; i++) {
        const dx = (O[i * 4] - cx) * sx, dz = (O[i * 4 + 2] - cz) * sz;
        if (dx <= 0 || dz <= 0 || !dis(i) || (motorlu && O[i * 4 + 1] < y0 + (y1 - y0) * 0.35)) continue;
        N.push(i);
        if (!motorlu && dx / hw + dz / hl > uc) { uc = dx / hw + dz / hl; x = O[i * 4]; z = O[i * 4 + 2]; }
      }
      if (motorlu) for (let t = 0; t < 16; t++) {
        const r = Math.min(hw, hl) * (t < 5 ? 0.6 : t < 10 ? 0.34 : 0.2);
        let s = 0, u = 0, v = 0;
        for (const i of N) if (Math.hypot(O[i * 4] - x, O[i * 4 + 2] - z) < r) { const k = O[i * 4 + 3]; s += k; u += O[i * 4] * k; v += O[i * 4 + 2] * k; }
        if (!s) break;
        x = u / s; z = v / s;
      } else { const k = (L * 0.055) / Math.hypot(x - cx, z - cz); x -= (x - cx) * k; z -= (z - cz) * k; }
      M.push([x, z]);
    }
    y.a = U.clamp((M[1][0] + M[2][0] - M[0][0] - M[3][0]) / 4, hw * 0.2, hw); y.b = U.clamp((M[2][1] + M[3][1] - M[0][1] - M[1][1]) / 4, hl * 0.2, hl);
    y.o = [(M[0][0] + M[1][0] + M[2][0] + M[3][0]) / 4, a.ham.kapali ? comD(a).y : (lo[1] + hi[1]) / 2, (M[0][1] + M[1][1] + M[2][1] + M[3][1]) / 4];
    // motorun çevresi: göbeğin üstü, kolun üstü, kanatlar var mı
    const D = 2 * Math.min(y.a, y.b) * 0.96, rm = D * 0.12;
    let ust = -1e9, alt = 1e9, kn = 0, kr = 0, ky = 0;
    const uzak = (i) => Math.hypot(Math.abs(O[i * 4] - y.o[0]) - y.a, Math.abs(O[i * 4 + 2] - y.o[2]) - y.b);
    const disari = (i) => (Math.abs(O[i * 4] - y.o[0]) - y.a) * y.a + (Math.abs(O[i * 4 + 2] - y.o[2]) - y.b) * y.b > 0;   // gövdeye bakmayan yarı
    for (let i = 0; i < n; i++) if (uzak(i) < rm) { ust = Math.max(ust, O[i * 4 + 1]); alt = Math.min(alt, O[i * 4 + 1]); }
    if (ust < alt) { ust = hi[1]; alt = lo[1]; }
    y.modelMotor = ust - alt > D * 0.15;
    for (let i = 0; i < n; i++) { const e = uzak(i); if (e > rm * 1.5 && e < D * 0.6 && disari(i) && Math.abs(O[i * 4 + 1] - ust) < D * 0.09) { kn += O[i * 4 + 3]; ky += O[i * 4 + 1] * O[i * 4 + 3]; kr = Math.max(kr, e); } }
    y.sil = y.modelMotor && kn > 0.08 * Math.PI * D * D / 4;
    y.kanat = y.sil ? kr : 0;
    y.yer = (y.sil ? ky / kn : ust) - y.o[1];                               // pervane düzlemi (motor eklenirse üstüne motorun boyu gelir)
    y.motor = !y.modelMotor;
  }
  // parçalar: pervaneleri birbirine değmeden sığan en büyük hazır aracın takımı; modelde kanat varsa onun çapına uyar
  function parcaOner(a) {
    const y = a.ay, PA = UG.PARCALAR, HZ = UG.fizik.HAZIR, en = (2 * Math.min(y.a, y.b) * 0.99) / INC, ist = (y.kanat ? Math.min(en, (y.kanat * 2.08) / INC) : en) * 1.04, cap = (i) => PA.pervane[HZ[i].p].cap;
    const L = Object.keys(HZ).sort((p, q) => cap(q) - cap(p)), en1 = L.find((i) => cap(i) <= ist) || L[L.length - 1], k = HZ.akro && Math.abs(cap(en1) - cap('akro')) < 0.3 ? 'akro' : en1;
    y.m = HZ[k].m; y.p = HZ[k].p; y.bat = HZ[k].b;
    a.oneri = kiloOner(a);
    y.kutle = a.oneri;
  }
  // ağırlık: gövdenin hacminden (yaklaşık 1,3 g/cm³) artı motorlar, pervaneler, batarya ve kartlar; hacim yoksa boydan
  function kiloOner(a) {
    const y = a.ay, PA = UG.PARCALAR, boy = 2 * Math.hypot(y.a, y.b), ref = 0.62 * Math.pow(boy / 0.226, 1.75), sabit = 4 * (PA.motor[y.m].kutle + PA.pervane[y.p].kutle) + PA.batarya[y.bat].kutle + 0.045 * Math.sqrt(boy / 0.226);
    const g = a.ham.hacim * Math.pow(y.birim, 3) * 1300, m = a.ham.hacim ? U.clamp(sabit + g * (y.modelMotor ? 0.6 : 1), ref * 0.55, ref * 1.9) : Math.max(sabit * 1.25, ref);
    return Math.round(m * 200) / 200;
  }
  function oner(a) { motorBul(a); parcaOner(a); }

  /* ---------- uçuş kaydı ve çizilen ağ ---------- */
  const govdeSec = (cap) => (cap < 2.8 ? 'x25' : cap < 4 ? 'x3' : cap < 6 ? 'a5' : cap < 8.5 ? 'u7' : 'a10');
  const motorBoy = (y) => (y.motor && UG.models.fpv && UG.models.fpv.motorOlcu ? UG.models.fpv.motorOlcu(UG.PARCALAR.motor[y.m]).boy : 0);
  const yPer = (a) => a.ay.yer + motorBoy(a.ay);
  function kayitYap(a) {
    const y = a.ay, F = UG.fizik, PA = UG.PARCALAR, [lo, hi] = kutuD(a), uc = PA.motor[y.m].kutle + PA.pervane[y.p].kutle, ba = PA.batarya[y.bat], K = kovD(a);
    // motorlar modelde yoksa kütleleri kol uçlarına, geri kalanı modelin hacmine dağılır
    const mk = y.motor ? Math.min(4 * uc, y.kutle * 0.6) : 0, mg = y.kutle - mk, I = [mg * (K[1] + K[2]) + mk * y.b * y.b, mg * (K[0] + K[2]) + mk * (y.a * y.a + y.b * y.b), mg * (K[0] + K[1]) + mk * y.a * y.a];
    const s = [0, 1, 2].map((k) => hi[k] - lo[k]), nok = [], ust = hi[1] - y.o[1];
    for (const i of [lo, hi]) for (const j of [lo, hi]) { nok.push([(i[0] - y.o[0]) * 0.9, 0, (j[2] - y.o[2]) * 0.9, -1]); }
    const k = F.kur({
      ad: 'Kendi modelin', acik: 'Yüklediğin 3B modelden kuruldu.', g: govdeSec(PA.pervane[y.p].cap), m: y.m, p: y.p, b: y.bat, y: 'yok', renk: y.vurgu, kamera: 22, bakis: 80,
      ikiz: { kutle: y.kutle, I: I.map((x) => Math.max(x, 1e-6)), rest: Math.max(0.01, y.o[1] - lo[1]), model: { id: 'ikiz', yer: { motor: y.motor, yPer: yPer(a), ust, bz: 0, nok } } },
    }, 'ikiz');
    const f = k.f;
    f.a = y.a; f.b = y.b; k.kol = Math.hypot(y.a, y.b); k.oran = y.b / y.a; f.yaricap = k.kol + f.D * 0.42;
    k.govde = 'ikiz'; k.govdeAd = 'Kendi modelin';
    if (!a.alan) a.alan = izdusum(a);
    f.alan = a.alan.slice();
    k.olcu = F.olc(k);
    k.boyut = s;
    k.bat = ba;
    return k;
  }
  // önden/yandan ve üstten görünen alan (m²): ağ küçük bir ızgaraya düşürülür
  function izdusum(a) {
    const N = 72, { P, X } = a.ham, [lo, hi] = kutuD(a), L = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 1.001, m = donusum(a).clone(), Q = new Float32Array(P.length), v = T.v;
    for (let i = 0; i < P.length; i += 3) v.fromArray(P, i).applyMatrix4(m).toArray(Q, i);
    const say = (e, f) => {
      const G = new Uint8Array(N * N), k = N / L, oe = lo[e] - a.ay.o[e], of = lo[f] - a.ay.o[f];
      let n = 0;
      for (let i = 0; i < X.length; i += 3) {
        const x0 = (Q[X[i] * 3 + e] - oe) * k, y0 = (Q[X[i] * 3 + f] - of) * k, x1 = (Q[X[i + 1] * 3 + e] - oe) * k, y1 = (Q[X[i + 1] * 3 + f] - of) * k, x2 = (Q[X[i + 2] * 3 + e] - oe) * k, y2 = (Q[X[i + 2] * 3 + f] - of) * k, d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
        for (let y = Math.max(0, Math.min(y0, y1, y2) | 0); y <= Math.min(N - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(0, Math.min(x0, x1, x2) | 0); x <= Math.min(N - 1, Math.max(x0, x1, x2)); x++) {
          if (G[y * N + x]) continue;
          const px = x + 0.5, py = y + 0.5, u = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / d, w = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / d;
          if (u >= 0 && w >= 0 && u + w <= 1) { G[y * N + x] = 1; n++; }
        }
      }
      return n / (k * k);
    };
    return [U.clamp((say(0, 1) + say(2, 1)) / 2, 0.002, 0.4), U.clamp(say(0, 2), 0.004, 0.8)];
  }
  // çizilen ağ: araç ekseninde, kırık kenarlı yumuşak normallerle; modelin kendi pervaneleri istenirse çıkarılır
  function agKur(a) {
    const { P, X, UV, K } = a.ham, y = a.ay, n = P.length / 3, m = donusum(a).clone(), Q = new Float32Array(n * 3), v = T.v, KIR = Math.cos(38 * U.DEG);
    for (let i = 0; i < n; i++) v.fromArray(P, i * 3).applyMatrix4(m).toArray(Q, i * 3);
    const kb = kutu(Q), id = numarala(Q, Math.max(1e-7, (kb[1][0] - kb[0][0]) * 1e-5), kb[0]), D = 2 * Math.min(y.a, y.b), F = [], N = [];
    const kanatta = (i) => {                                                // kanat bölgesi: göbeğin dışında, pervane düzleminin yakınında
      let e = 1e9;
      const x = (Q[X[i] * 3] + Q[X[i + 1] * 3] + Q[X[i + 2] * 3]) / 3, h = (Q[X[i] * 3 + 1] + Q[X[i + 1] * 3 + 1] + Q[X[i + 2] * 3 + 1]) / 3, z = (Q[X[i] * 3 + 2] + Q[X[i + 1] * 3 + 2] + Q[X[i + 2] * 3 + 2]) / 3;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) e = Math.min(e, Math.hypot(x - sx * y.a, z - sz * y.b));
      return e > D * 0.1 && e < D * 0.62 && Math.abs(h - y.yer) < D * 0.1;
    };
    const a1 = new V3(), b1 = new V3();
    for (let i = 0; i < X.length; i += 3) {
      if (y.sil && kanatta(i)) continue;
      a1.set(Q[X[i + 1] * 3] - Q[X[i] * 3], Q[X[i + 1] * 3 + 1] - Q[X[i] * 3 + 1], Q[X[i + 1] * 3 + 2] - Q[X[i] * 3 + 2]);
      b1.set(Q[X[i + 2] * 3] - Q[X[i] * 3], Q[X[i + 2] * 3 + 1] - Q[X[i] * 3 + 1], Q[X[i + 2] * 3 + 2] - Q[X[i] * 3 + 2]);
      a1.cross(b1);
      const l = a1.length();
      if (l < 1e-16) continue;
      F.push(i); N.push(a1.x, a1.y, a1.z, l);
    }
    // köşe → üçgen listesi
    const bas = new Uint32Array(id.say + 1), S = F.length, li = new Uint32Array(S * 3);
    for (const i of F) for (let k = 0; k < 3; k++) bas[id.id[X[i + k]] + 1]++;
    for (let i = 0; i < id.say; i++) bas[i + 1] += bas[i];
    const dol = bas.slice();
    F.forEach((i, t) => { for (let k = 0; k < 3; k++) li[dol[id.id[X[i + k]]]++] = t; });
    const p = new Float32Array(S * 9), no = new Int8Array(S * 12), kr = K && new Uint16Array(S * 12), uv = UV && new Float32Array(S * 6);
    for (let t = 0; t < S; t++) for (let k = 0; k < 3; k++) {
      const c = X[F[t] + k], j = id.id[c], o = t * 3 + k, l = N[t * 4 + 3];
      let x = 0, yy = 0, z = 0;
      for (let q = bas[j]; q < bas[j + 1]; q++) { const u = li[q] * 4; if (N[u] * N[t * 4] + N[u + 1] * N[t * 4 + 1] + N[u + 2] * N[t * 4 + 2] >= KIR * l * N[u + 3]) { x += N[u]; yy += N[u + 1]; z += N[u + 2]; } }
      const r = 127 / (Math.hypot(x, yy, z) || 1);
      p[o * 3] = Q[c * 3]; p[o * 3 + 1] = Q[c * 3 + 1]; p[o * 3 + 2] = Q[c * 3 + 2];
      no[o * 4] = Math.round(x * r); no[o * 4 + 1] = Math.round(yy * r); no[o * 4 + 2] = Math.round(z * r);
      if (kr) { for (let q = 0; q < 3; q++) kr[o * 4 + q] = U.clamp(K[c * 3 + q], 0, 1) * 65535; kr[o * 4 + 3] = 65535; }
      if (uv) { uv[o * 2] = UV[c * 2]; uv[o * 2 + 1] = UV[c * 2 + 1]; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(no, 4, true));
    if (kr) g.setAttribute('color', new THREE.BufferAttribute(kr, 4, true));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeBoundingSphere();
    g.userData.shared = true;
    return g;
  }
  function malzeme(a, onizleme) {
    const h = a.ham, c = h.K ? 0xffffff : a.ay.renk, m = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), vertexColors: !!h.K, roughness: h.puruz, metalness: h.metal, side: h.kapali ? THREE.FrontSide : THREE.DoubleSide, envMapIntensity: onizleme ? 0.7 : 1.05, toneMapped: !onizleme });
    if (h.doku) {
      const t = new THREE.CanvasTexture(h.doku);
      t.flipY = false; t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.__shared = true;
      m.map = t;
    }
    m.userData.shared = true;
    return m;
  }
  // uçan araç: UG.models.fpv(k) buradan alır; ağ ve malzeme bütün kopyalarda ortaktır
  const ucan = { geo: null, mal: null };
  function ag() {
    if (!ucan.geo) return null;
    const m = new THREE.Mesh(ucan.geo, ucan.mal);
    m.castShadow = m.receiveShadow = true;
    return { mesh: m };
  }
  function tak(a) {
    const k = kayitYap(a), eski = Object.assign({}, ucan);
    ucan.geo = agKur(a); ucan.mal = malzeme(a, false);
    if (eski.geo) { eski.geo.dispose(); if (eski.mal.map) eski.mal.map.dispose(); eski.mal.dispose(); }
    UG.ARACLAR.ikiz = k;
    return k;
  }

  /* ---------- saklama: yalnız bu cihaz ---------- */
  const depo = () => new Promise((t, r) => {
    const q = window.indexedDB.open('ucangoz-ikiz', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('ikiz');
    q.onsuccess = () => t(q.result); q.onerror = () => r(q.error); q.onblocked = () => r(new Error('kapalı'));
  });
  const islem = async (kip, is) => {
    const d = await depo();
    try { return await new Promise((t, r) => { const x = d.transaction('ikiz', kip), q = is(x.objectStore('ikiz')); x.oncomplete = () => t(q.result); x.onerror = x.onabort = () => r(x.error); }); } finally { d.close(); }
  };
  const isaret = (v) => { const s = U.store.load(); if (v) s.ikiz = 1; else delete s.ikiz; U.store.save(); };
  async function sakla(a) {
    const h = Object.assign({}, a.ham);
    if (h.doku) h.doku = await new Promise((t) => a.ham.doku.toBlob((b) => (b ? new Response(b).arrayBuffer().then(t) : t(null)), 'image/jpeg', 0.92));
    await islem('readwrite', (s) => s.put({ surum: 1, ham: h, ay: a.ay, ad: a.ad }, 'arac'));
    isaret(true);
  }
  async function yukle() {
    const x = await islem('readonly', (s) => s.get('arac'));
    if (!x || !x.ham || x.surum !== 1) { isaret(false); return null; }
    if (x.ham.doku) {
      const e = new Image(), url = URL.createObjectURL(new Blob([x.ham.doku], { type: 'image/jpeg' })), cv = document.createElement('canvas');
      await new Promise((t, r) => { e.onload = t; e.onerror = r; e.src = url; });
      cv.width = e.width; cv.height = e.height; cv.getContext('2d').drawImage(e, 0, 0); URL.revokeObjectURL(url);
      x.ham.doku = cv;
    }
    if (!UG.PARCALAR.motor[x.ay.m] || !UG.PARCALAR.pervane[x.ay.p] || !UG.PARCALAR.batarya[x.ay.bat]) parcaOner(x);
    return { ham: x.ham, ay: x.ay, ad: x.ad, oneri: kiloOner(x) };
  }

  /* ---------- önizleme: oyunun çizicisiyle küçük bir hedefe çizilir, resme aktarılır ---------- */
  let g = null, P = null, bekleyen = 0;
  const E = {}, O = { az: 0.62, el: 0.46, o: null };
  function onKur() {
    const sc = (O.sc = new THREE.Scene()), M = UG.models, duz = (renk, op) => new THREE.MeshBasicMaterial({ color: renk, transparent: op < 1, opacity: op, side: THREE.DoubleSide, depthWrite: op === 1, toneMapped: false });
    O.kam = new THREE.PerspectiveCamera(28, 1.5, 0.01, 60);
    const ana = new THREE.DirectionalLight(0xfff1dd, 3), yan = new THREE.DirectionalLight(0x9fe6ff, 2), isik = (O.isik = new THREE.Group());
    ana.position.set(-1.6, 2.2, 1.8); yan.position.set(2.2, 0.8, -1.4);
    isik.add(ana, yan); sc.add(isik, new THREE.HemisphereLight(0xe8f4f6, 0x39464b, 1.1));
    O.ag = new THREE.Mesh(new THREE.BufferGeometry(), duz(0xffffff, 1));
    // zemin: yuvarlak tabla ve aracın önünü gösteren ok
    O.zemin = new THREE.PolarGridHelper(1, 12, 5, 64, 0x1f3137, 0x182529);
    O.zemin.material.toneMapped = false;
    O.ok = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[-0.045, 0], [0.045, 0], [0.045, 0.16], [0.11, 0.16], [0, 0.3], [-0.11, 0.16], [-0.045, 0.16]].map((q) => new THREE.Vector2(q[0], q[1])))), duz(0x19d3c5, 1));
    O.ok.rotation.x = -Math.PI / 2;
    // pervane daireleri ve motorlar
    O.per = [0, 1, 2, 3].map((i) => {
      const k = new THREE.Group(), r = duz(i < 2 ? 0x19d3c5 : 0xe9f5f3, i < 2 ? 0.95 : 0.6), h = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 56), r), d = new THREE.Mesh(new THREE.CircleGeometry(1, 56), duz(i < 2 ? 0x19d3c5 : 0xe9f5f3, 0.1));
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24), new THREE.MeshStandardMaterial({ color: 0x59626a, roughness: 0.35, metalness: 0.7, toneMapped: false }));
      h.rotation.x = d.rotation.x = -Math.PI / 2;
      k.add(h, d, m); sc.add(k);
      return k;
    });
    sc.add(O.ag, O.zemin, O.ok);
    if (M && g.scene.environment) sc.environment = g.scene.environment;
  }
  // ağ değişince (yeni dosya, yön, birim, pervane silme)
  function onAg() {
    if (!O.sc) onKur();
    O.ag.geometry.dispose();
    if (O.ag.material.map) O.ag.material.map.dispose();
    O.ag.material.dispose();
    O.ag.geometry = agKur(A); O.ag.material = malzeme(A, true); O.o = A.ay.o.slice();
    onCiz();
  }
  const onCiz = () => { if (!bekleyen) bekleyen = requestAnimationFrame(() => { bekleyen = 0; onCizSimdi(); }); };
  function onCizSimdi() {
    if (!A || !P.acik || !O.sc) return;
    const c = E.tuval, dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr), r = UG.renderer, y = A.ay;
    if (w < 8 || h < 8) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    if (!O.rt || O.rt.width !== w || O.rt.height !== h) {
      if (O.rt) O.rt.dispose();
      O.rt = r.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget ? new THREE.WebGLMultisampleRenderTarget(w, h) : new THREE.WebGLRenderTarget(w, h);
      O.rt.texture.encoding = THREE.sRGBEncoding;
      O.veri = new Uint8Array(w * h * 4); O.resim = c.getContext('2d').createImageData(w, h);
    }
    const [lo, hi] = kutuD(A), D = UG.PARCALAR.pervane[y.p].cap * INC / 2, R = Math.max(Math.hypot(y.a, y.b) + D, Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2), yp = yPer(A), mb = motorBoy(y), mr = mb ? UG.models.fpv.motorOlcu(UG.PARCALAR.motor[y.m]).R : 0;
    O.ag.position.set(O.o[0] - y.o[0], O.o[1] - y.o[1], O.o[2] - y.o[2]);
    O.zemin.position.y = O.ok.position.y = lo[1] - y.o[1]; O.ok.position.y += R * 0.004;
    O.zemin.scale.setScalar(R * 1.12); O.ok.scale.setScalar(R * 1.1); O.ok.position.z = -R * 0.78;
    O.per.forEach((k, i) => {
      k.position.set((i === 1 || i === 2 ? 1 : -1) * y.a, yp, (i < 2 ? -1 : 1) * y.b);
      k.children[0].scale.setScalar(D); k.children[1].scale.setScalar(D);
      const m = k.children[2]; m.visible = !!mb; m.scale.set(mr, mb || 1, mr); m.position.y = -mb / 2;
    });
    O.kam.aspect = w / h; O.kam.updateProjectionMatrix();
    const uz = (R * 1.08 * Math.max(1.06 / O.kam.aspect, Math.abs(Math.sin(O.el)) + 0.27 * Math.cos(O.el))) / Math.tan(14 * U.DEG);   // tabla tam sığar
    O.isik.rotation.y = O.az;
    O.kam.position.set(Math.sin(O.az) * Math.cos(O.el), Math.sin(O.el), Math.cos(O.az) * Math.cos(O.el)).multiplyScalar(uz);
    O.kam.near = uz * 0.05; O.kam.far = uz * 4; O.kam.updateProjectionMatrix();
    O.kam.lookAt(0, (lo[1] + hi[1]) / 2 - y.o[1], 0);
    // çizicinin durumu geri verilir: arkada menü sahnesi çalışıyor
    const rt = r.getRenderTarget(), renk = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), oto = r.autoClear;
    r.setRenderTarget(O.rt); r.setClearColor(0x162327, 1); r.autoClear = true;
    r.render(O.sc, O.kam);
    r.readRenderTargetPixels(O.rt, 0, 0, w, h, O.veri);
    r.setRenderTarget(rt); r.setClearColor(renk, al); r.autoClear = oto;
    for (let s = 0; s < h; s++) O.resim.data.set(O.veri.subarray((h - 1 - s) * w * 4, (h - s) * w * 4), s * w * 4);
    c.getContext('2d').putImageData(O.resim, 0, 0);
  }

  /* ---------- pencere ---------- */
  const say = (x, n) => (+x).toLocaleString('tr-TR', { minimumFractionDigits: n || 0, maximumFractionDigits: n || 0 });
  UG.css(`
.ik { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 12px 16px; align-items: start; }
.ik[hidden], .ik-bos[hidden], .ik [hidden] { display: none !important; }
.ik-on { position: sticky; top: 0; display: grid; gap: 6px; }
.ik canvas { width: 100%; aspect-ratio: 10 / 7; max-height: 44vh; display: block; border-radius: 12px; background: var(--night); touch-action: none; cursor: grab; }
.ik-ol { font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; text-align: center; }
.ik-ol.amber { color: var(--amber); }
.ik-ay { display: grid; gap: 12px; min-width: 0; }
.ik-s { display: grid; gap: 11px; }
.ik .seg button { height: 44px; padding: 0 4px; }
.ik .kay { display: grid; grid-template-columns: 1fr auto; align-items: baseline; }
.ik .kay input { grid-column: 1 / -1; height: 34px; }
.ik .kay b, .ik-kg b { font-weight: 600; font-variant-numeric: tabular-nums; }
.ik .kay label, .ik-lb { font-weight: 600; font-size: 14px; }
.ik select, .ik-kg input { width: 100%; height: 46px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel-2); color: var(--ink); font: 600 16px/1 inherit; font-family: inherit; min-width: 0; }
.ik-kg { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; }
.ik-renk { display: flex; gap: 8px; flex-wrap: wrap; }
.ik-renk button { width: 44px; height: 44px; border-radius: 50%; border: 3px solid var(--panel); box-shadow: 0 0 0 1px var(--line); }
.ik-renk button[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--turq); }
.ik-on .stats { margin: 0; display: grid; grid-template-columns: repeat(4, auto); justify-content: space-between; gap: 4px 8px; padding: 0 6px; font-size: 12px; text-align: center; }
.ik-on .stats b { display: block; font-size: 15px; }
#ikizP h2 { white-space: nowrap; }
#ikizP .box-head .go { margin-left: auto; height: 44px; padding: 0 18px; white-space: nowrap; }
#ikizP .box-head .go[hidden] { display: none; }
#ikizP .go:disabled { opacity: .45; }
.ik-uy { margin: 0; font-size: 13px; color: var(--amber); }
.ik-uy:empty { display: none; }
.ik-bos { display: grid; gap: 12px; justify-items: center; text-align: center; padding: 22px 10px 12px; }
.ik-bos p { margin: 0; font-size: 16px; } .ik-bos small { color: var(--muted); font-size: 13px; }
.ik-bos .btn { min-width: 220px; }
.ik-hata { color: #ffb4ad; }
@media (min-height: 560px) and (orientation: landscape) { .ik-ay { min-height: 410px; align-content: start; } }
@media (orientation: portrait) { #ikizP h2 { font-size: 26px; } #ikizP .box-head .go { padding: 0 12px; } .ik { grid-template-columns: minmax(0, 1fr); } .ik-on { background: var(--panel); z-index: 1; padding-bottom: 6px; } .ik canvas { max-height: 30vh; } }
@media (max-height: 480px) and (orientation: landscape) { .ik canvas { max-height: 46vh; } .ik-ay { gap: 9px; } }`);

  const KAY = [                                                              // kaydırıcılar: ad, okuma, yazma, uçlar (gövde boyuna göre), yazı
    ['Sağ sol motor arası', (y) => 2 * y.a, (y, x) => { y.a = x / 2; }, (w) => [w[0] * 0.25, w[0] * 1.15]],
    ['Ön arka motor arası', (y) => 2 * y.b, (y, x) => { y.b = x / 2; }, (w) => [w[2] * 0.25, w[2] * 1.15]],
    ['Öne arkaya kaydır', (y) => y.o0 - y.o[2], (y, x) => { y.o[2] = y.o0 - x; }, (w) => [-w[2] * 0.3, w[2] * 0.3]],
    ['Yükseklik', (y) => y.yer + y.o[1] - y.alt, (y, x) => { y.yer = x - y.o[1] + y.alt; }, (w) => [0, w[1] * 1.3]],
  ];
  function pencereKur() {
    P = UG.ui.pencere({ id: 'ikizP', baslik: 'Kendi modelin', genis: true, acilinca: () => { ciz(); onCiz(); }, kapaninca: () => { if (O.rt) { O.rt.dispose(); O.rt = null; O.veri = O.resim = null; } } });
    P.govde.innerHTML = '<input type="file" class="ik-dosya" hidden aria-label="Model dosyası">'
      + '<div class="ik-bos"><p>Kendi aracının 3B modelini yükle, burada uçur.</p><button class="btn go">Dosya seç</button><small>STL, OBJ ya da GLB. Dosyan bu cihazda kalır, hiçbir yere gönderilmez.</small><p class="ik-hata" role="alert"></p></div>'
      + '<div class="ik" hidden><div class="ik-on"><canvas aria-label="Modelin görünüşü"></canvas><div class="ik-ol"></div><div class="stats"></div><p class="ik-uy" role="status"></p></div><div class="ik-ay"><div class="seg ik-sek"><button>Boyut ve yön</button><button>Motorlar</button><button>Parçalar</button></div>'
      + '<div class="ik-s"><div class="set"><span class="lb">Dosyadaki ölçü birimi</span><div class="seg ik-bi"><button>mm</button><button>cm</button><button>m</button></div></div><div class="set"><span class="lb">Yön (ok aracın önünü gösterir)</span><div class="btns ik-yon"><button class="btn">Sağa çevir</button><button class="btn">Öne devir</button><button class="btn">Yana devir</button></div></div><div class="set ik-rk"><span class="lb">Renk</span><div class="ik-renk"></div></div></div>'
      + '<div class="ik-s"><div class="ik-kay"></div><div class="set"><span class="lb">Motorlar</span><div class="seg ik-mo"><button>Modelde var</button><button>Ekle</button></div></div><div class="set ik-si"><span class="lb">Modeldeki pervaneler</span><div class="seg"><button>Kalsın</button><button>Kaldır</button></div></div></div>'
      + '<div class="ik-s"><div class="set"><label class="lb" for="ikKg">Bataryayla birlikte ağırlık (gram)</label><div class="ik-kg"><input id="ikKg" type="number" inputmode="numeric" min="20" max="25000" step="1"><button class="btn"></button></div></div><div class="set"><label class="lb" for="ikP">Pervane</label><select id="ikP"></select></div><div class="set"><label class="lb" for="ikM">Motor</label><select id="ikM"></select></div><div class="set"><label class="lb" for="ikB">Batarya</label><select id="ikB"></select></div></div><div class="btns ik-alt"><button class="btn danger">Sil</button><button class="btn">Başka dosya</button></div></div></div>';
    E.uc = document.createElement('button'); E.uc.className = 'btn go'; E.uc.textContent = 'Kaydet ve uç';
    P.baslik.parentNode.insertBefore(E.uc, P.baslik.nextSibling);
    const q = (s) => P.govde.querySelector(s), hep = (s) => [...P.govde.querySelectorAll(s)];
    Object.assign(E, { dosya: q('.ik-dosya'), bos: q('.ik-bos'), sec: q('.ik-bos .btn'), hata: q('.ik-hata'), ana: q('.ik'), tuval: q('canvas'), ol: q('.ik-ol'), sek: hep('.ik-sek button'), s: hep('.ik-s'), bi: hep('.ik-bi button'), yon: hep('.ik-yon button'), rk: q('.ik-rk'), renk: q('.ik-renk'), kay: q('.ik-kay'), mo: hep('.ik-mo button'), si: q('.ik-si'), sil: hep('.ik-si button'), kg: q('#ikKg'), oner: q('.ik-kg .btn'), p: q('#ikP'), m: q('#ikM'), b: q('#ikB'), st: q('.stats'), uy: q('.ik-uy'), alt: hep('.ik-alt .btn') });
    E.dosya.addEventListener('change', () => { if (E.dosya.files[0]) dosyaAl(E.dosya.files[0]); E.dosya.value = ''; });
    E.sec.addEventListener('click', () => E.dosya.click());
    P.kok.addEventListener('dragover', (e) => e.preventDefault());
    P.kok.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) dosyaAl(e.dataTransfer.files[0]); });
    E.sek.forEach((b, i) => b.addEventListener('click', () => { E.i = i; ciz(); }));
    E.bi.forEach((b) => b.addEventListener('click', () => { A.ay.birim = BIRIM[b.textContent]; A.alan = null; oner(A); onAg(); ciz(); }));
    [[0, 1, 0], [1, 0, 0], [0, 0, 1]].forEach((e, i) => E.yon[i].addEventListener('click', () => {
      A.ay.q = new THREE.Quaternion().setFromAxisAngle(new V3().fromArray(e), -Math.PI / 2).multiply(new THREE.Quaternion().fromArray(A.ay.q)).normalize().toArray();
      A.alan = null; oner(A); sabitle(); onAg(); ciz();
    }));
    for (const [r, ad] of RENK) {
      const b = document.createElement('button');
      b.style.background = '#' + r.toString(16).padStart(6, '0'); b.setAttribute('aria-label', ad); b._r = r;
      b.addEventListener('click', () => { A.ay.renk = r; O.ag.material.color.setHex(r).convertSRGBToLinear(); onCiz(); ciz(); });
      E.renk.appendChild(b);
    }
    E.k = KAY.map((k) => {
      const d = document.createElement('div');
      d.className = 'kay'; d.innerHTML = '<label></label><b></b><input type="range" step="0.0005">';
      const [l, b, r] = d.children;
      l.textContent = k[0]; r.setAttribute('aria-label', k[0]);
      r.addEventListener('input', () => { k[2](A.ay, +r.value); b.textContent = say(k[1](A.ay) * 1000) + ' mm'; olculer(); onCiz(); });
      r.addEventListener('change', () => { if (A.ay.sil) onAg(); ciz(); });
      E.kay.appendChild(d);
      return { b, r, k };
    });
    E.mo.forEach((b, i) => b.addEventListener('click', () => { A.ay.motor = i === 1; ciz(); onCiz(); }));
    E.sil.forEach((b, i) => b.addEventListener('click', () => { A.ay.sil = i === 1; onAg(); ciz(); }));
    for (const n of ['keydown', 'keyup']) E.kg.addEventListener(n, (e) => { e.stopPropagation(); if (e.code === 'Enter') E.kg.blur(); });
    E.kg.addEventListener('input', () => { const x = parseFloat(E.kg.value); if (x >= 20 && x <= 25000) { A.ay.kutle = x / 1000; olculer(); } });
    E.kg.addEventListener('change', () => { E.kg.value = Math.round(A.ay.kutle * 1000); });
    E.oner.addEventListener('click', () => { A.ay.kutle = A.oneri; ciz(); });
    for (const [e, k] of [[E.p, 'p'], [E.m, 'm'], [E.b, 'bat']]) e.addEventListener('change', () => { A.ay[k] = e.value; A.oneri = kiloOner(A); ciz(); onCiz(); });
    E.alt[0].addEventListener('click', () => UG.ui.sor({ baslik: 'Modelin silinsin mi?', metin: 'Yüklediğin model bu cihazdan silinir. Bilgisayarındaki ya da telefonundaki dosyana dokunulmaz.', evet: 'Sil', tamam: sil }));
    E.alt[1].addEventListener('click', () => E.dosya.click());
    E.uc.addEventListener('click', kaydet);
    // sürükleyince döner
    let bas = null;
    E.tuval.addEventListener('pointerdown', (e) => { bas = [e.clientX, e.clientY, O.az, O.el]; try { E.tuval.setPointerCapture(e.pointerId); } catch (h) { /* sentetik dokunuş */ } });
    E.tuval.addEventListener('pointermove', (e) => { if (!bas) return; O.az = bas[2] - (e.clientX - bas[0]) * 0.011; O.el = U.clamp(bas[3] + (e.clientY - bas[1]) * 0.009, -0.5, 1.5); onCiz(); });
    for (const n of ['pointerup', 'pointercancel']) E.tuval.addEventListener(n, () => { bas = null; });
    window.addEventListener('resize', () => { if (P.acik) onCiz(); });
  }
  // kaydırıcıların sıfır noktaları: önerilen yer
  const sabitle = () => { const y = A.ay, [lo] = kutuD(A); y.o0 = y.o[2]; y.alt = lo[1]; };
  const basili = (L, i) => L.forEach((b, k) => b.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
  const secenek = (e, L, deger, ad) => { e.textContent = ''; for (const id of L) { const o = document.createElement('option'); o.value = id; o.textContent = ad(id); e.appendChild(o); } e.value = deger; };
  function ciz() {
    E.bos.hidden = !!A; E.ana.hidden = E.uc.hidden = !A;
    if (!A) return;
    const y = A.ay, PA = UG.PARCALAR, [lo, hi] = kutuD(A), w = [0, 1, 2].map((k) => hi[k] - lo[k]), en = Math.max(...w), i = E.i || 0;
    basili(E.sek, i); E.s.forEach((s, k) => { s.hidden = k !== i; });
    basili(E.bi, ['mm', 'cm', 'm'].findIndex((b) => BIRIM[b] === y.birim));
    const ters = en < 0.05 ? 'Çok küçük: birimi değiştir.' : en > 2.5 ? 'Çok büyük: birimi değiştir.' : '';
    E.ol.textContent = say(w[0] * 100, 1) + ' × ' + say(w[2] * 100, 1) + ' × ' + say(w[1] * 100, 1) + ' cm' + (ters ? ' · ' + ters : '');
    E.ol.classList.toggle('amber', !!ters);
    E.rk.hidden = !!A.ham.K; for (const b of E.renk.children) b.setAttribute('aria-pressed', b._r === y.renk ? 'true' : 'false');
    for (const { b, r, k } of E.k) { const [a, c] = k[3](w); r.min = a; r.max = c; r.value = k[1](y); b.textContent = say(k[1](y) * 1000) + ' mm'; }
    basili(E.mo, y.motor ? 1 : 0); E.si.hidden = !y.modelMotor; basili(E.sil, y.sil ? 1 : 0);
    if (document.activeElement !== E.kg) E.kg.value = Math.round(y.kutle * 1000);
    E.oner.textContent = 'Öneri: ' + say(A.oneri * 1000) + ' g'; E.oner.disabled = Math.abs(A.oneri - y.kutle) < 0.0006;
    const sig = (2 * Math.min(y.a, y.b) * 1.03) / INC, cap = PA.pervane[y.p].cap, yakis = (id) => cap >= PA.motor[id].uygun[0] && cap <= PA.motor[id].uygun[1];
    secenek(E.p, Object.keys(PA.pervane).filter((id) => PA.pervane[id].cap <= sig || id === y.p), y.p, (id) => PA.pervane[id].ad);
    if (!yakis(y.m)) { const u = Object.keys(PA.motor).filter(yakis); if (u.length) y.m = u[0]; }
    secenek(E.m, Object.keys(PA.motor).filter((id) => yakis(id) || id === y.m), y.m, (id) => PA.motor[id].ad);
    secenek(E.b, Object.keys(PA.batarya), y.bat, (id) => PA.batarya[id].ad + ', ' + say(PA.batarya[id].kutle * 1000) + ' g');
    E.alt[0].hidden = !UG.ARACLAR.ikiz;
    olculer();
  }
  // uçuş ölçüleri ve uyarılar
  function olculer() {
    const k = kayitYap(A), o = k.olcu, y = A.ay, [lo, hi] = kutuD(A), c = comD(A), kay = A.ham.kapali ? c.z - y.o[2] : 0, uy = o.uyari.slice(0, 1);
    const st = [['Ağırlık', say(o.kutle * 1000) + ' g'], ['İtki / ağırlık', say(o.oran, 1)], ['Süre', say(o.sureKarma) + ' dk'], ['Hız', say(o.hiz) + ' km/sa']];
    E.st.textContent = '';
    for (const [ad, d] of st) { const s = document.createElement('span'), b = document.createElement('b'); s.textContent = ad + ' '; b.textContent = d; s.appendChild(b); E.st.appendChild(s); }
    if (UG.PARCALAR.batarya[y.bat].kutle > y.kutle * 0.75) uy.unshift('Bu batarya yazdığın ağırlığa sığmaz.');
    if (Math.abs(kay) > y.b * 0.22) uy.push('Ağırlık merkezi motorların ' + say(Math.abs(kay) * 100, 1) + ' cm ' + (kay > 0 ? 'arkasında' : 'önünde') + ': gerçek uçuşta bataryayı kaydır.');
    if (!A.ham.kapali) uy.push('Modelde açıklık var: ağırlık dağılımı kabaca hesaplandı.');
    E.uy.textContent = uy.slice(0, 2).join(' ');
    E.uc.disabled = !(o.oran > 1.05) || hi[0] - lo[0] < 0.02;
    return k;
  }

  async function dosyaAl(f) {
    const eski = A, sz = (m) => { if (A) E.uy.textContent = m; else E.hata.textContent = m; };
    if (E.mesgul) return;
    E.mesgul = true;
    sz(''); E.sec.disabled = E.alt[1].disabled = true; E.sec.textContent = E.alt[1].textContent = 'Okunuyor…';
    try {
      if (f.size > EN_COK) throw SOZ('Dosya çok büyük. En çok 120 MB olabilir.');
      await bekle(); await bekle();
      const ham = await isle(await coz(await new Response(f).arrayBuffer(), f.name));
      A = { ham, ad: f.name, ay: { birim: birimOner(ham), q: yonOner(ham), renk: RENK[0][0], vurgu: 0x19d3c5 } };
      oner(A); sabitle();
      E.i = 0; O.az = 0.62; O.el = 0.46;
      ciz(); onAg();
    } catch (e) {
      A = eski; ciz();
      sz(e.soz ? e.message : e instanceof RangeError ? 'Dosya bozuk ya da bu cihaz için çok büyük.' : 'Dosya okunamadı. Başka bir biçimde kaydedip yeniden dene.');
    }
    E.mesgul = false; E.sec.disabled = E.alt[1].disabled = false; E.sec.textContent = 'Dosya seç'; E.alt[1].textContent = 'Başka dosya';
  }
  async function kaydet() {
    const ui = UG.ui, a = A;
    if (E.mesgul || !a) return;
    E.mesgul = true; E.uc.disabled = true; E.uc.textContent = 'Kaydediliyor…';
    // önce saklanır, sonra uçulur: uçuş başlarken sayfa kapanırsa model kaybolmasın. Cihaz takılırsa en çok 4 sn beklenir.
    let saklandi = null;
    const kayit = sakla(a).then(() => { saklandi = true; }, () => { saklandi = false; });
    await Promise.race([kayit, new Promise((t) => setTimeout(t, 4000))]);
    E.mesgul = false; E.uc.disabled = false; E.uc.textContent = 'Kaydet ve uç';
    if (A !== a) return;
    tak(A);
    UG.settings.arac = 'ikiz'; ui._save();
    P.kapat();
    // görev başka araç istiyorsa serbest uçuşa geçilir
    if (UG.fizik.secili(ui.m) !== 'ikiz') ui.select('s1'); else ui._secimCiz();
    ui.startFlight();
    if (saklandi === null) await kayit;
    if (!saklandi) g.hud.toast('Bu tarayıcı modeli saklayamadı: yalnız bu açılışta uçar', true, 3);
  }
  async function sil() {
    A = null; delete UG.ARACLAR.ikiz;
    if (UG.settings.arac === 'ikiz') { UG.settings.arac = 'kesif'; UG.ui._save(); if (g.state === 'menu') UG.ui.select(UG.ui.sel); }
    UG.ui._secimCiz(); ciz();
    try { await islem('readwrite', (s) => s.delete('arac')); } catch (e) { /* zaten yok */ }
    isaret(false);
  }

  UG.ikiz = { ac: () => P.ac(), ag, coz, isle, get model() { return A; } };
  UG.ekle({
    ad: 'ikiz',
    kur(game) {
      g = game;
      pencereKur();
      // saklanan model açılışta geri yüklenir; seçiliyse önizleme yenilenir
      const yok = () => { if (UG.settings.arac === 'ikiz' && !UG.ARACLAR.ikiz) { UG.settings.arac = 'kesif'; UG.ui._save(); UG.ui._secimCiz(); } };
      if (!U.store.load().ikiz) setTimeout(yok, 0);
      else yukle().then((a) => {
        if (A) return;
        if (!a) { yok(); return; }
        A = a; tak(A);
        if (UG.settings.arac === 'ikiz' && g.state === 'menu' && UG.ui.sel) UG.ui.select(UG.ui.sel);
        UG.ui._secimCiz();
      }).catch(yok);
    },
  });
})();
