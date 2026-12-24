/* HİSAR UÇAN GÖZ — gerçek haritadaki binalar: duvar, pencere, çatı, cami
   UG.yapiKur(w, G, say): G.yapilar içindeki izlerden her harita parçası için tek ağ kurar; balkon, saçak,
   güneş paneli gibi küçük parçalar yalnız kameranın çevresinde kurulur. Doku dosyası yoktur: pencere, kiremit,
   dükkân hepsi tek gölgelendiricide çizilir. Çarpışma ve görüş aynı izlerden hesaplanır. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const YARICAP = { dusuk: 1200, orta: 2000, yuksek: 1e9 };      // binaların çizildiği uzaklık (m)
  const YAKIN = { dusuk: 90, orta: 160, yuksek: 280 };          // küçük parçaların kurulduğu uzaklık (m)
  const SIFIR = 0.35;                                            // zemin kat döşemesinin yerden yüksekliği (m)
  const BALKON = 1.2;                                            // balkonun duvardan çıkması (m)
  // yüzey türleri (köşe rengindeki dördüncü bayt: tür + 16 × biçem)
  const CEPHE = 0, SIVA = 1, DUZ = 2, KIREMIT = 3, SAC = 4, CAM = 5;
  // cephe biçemleri; 8 eklenirse zemin kat dükkândır. Sıvada 1: taş, 2: demir korkuluk, 3: ışıklandırılmış taş, 4: klima önü; sacda 1: kurşun kaplama
  const TAS = 1, AHSAP = 2, SANAYI = 3, CAMLI = 4, IBADET = 5, DUKKAN = 8;
  // kenar kodları
  const KAPALI = 1, SAGIR = 2, ON = 4, VITRIN = 8, BALKONLU = 16;

  /* yapı alışkanlığı ülke içinde değişir. Her satır: enlem, boylam, evlerde kiremit, apartmanlarda kiremit, taş duvar, çatıda güneş paneli, ahşap çatkılı eski ev, sac çatı */
  const YORE = [
    [37.0, 35.3, 0.35, 0.06, 0.03, 0.9, 0, 0.12], [36.9, 30.7, 0.55, 0.14, 0.05, 0.9, 0.02, 0.05], [36.6, 36.3, 0.35, 0.1, 0.08, 0.8, 0, 0.1],
    [37.32, 40.74, 0.03, 0.02, 0.82, 0.25, 0, 0.03], [37.15, 38.8, 0.03, 0.02, 0.35, 0.45, 0, 0.03], [37.9, 40.2, 0.05, 0.04, 0.2, 0.3, 0, 0.05],
    [38.4, 27.1, 0.8, 0.34, 0.07, 0.55, 0.02, 0.04], [37.2, 28.3, 0.85, 0.5, 0.14, 0.75, 0.02, 0.02], [39.6, 27.9, 0.92, 0.6, 0.07, 0.3, 0.05, 0.03],
    [41.0, 29.0, 0.9, 0.5, 0.05, 0.05, 0.05, 0.05], [40.2, 29.1, 0.93, 0.66, 0.05, 0.12, 0.1, 0.03], [39.9, 32.85, 0.92, 0.62, 0.04, 0.15, 0.03, 0.05],
    [41.24, 32.69, 0.98, 0.88, 0.08, 0.04, 0.5, 0.02], [40.65, 35.83, 0.95, 0.75, 0.07, 0.1, 0.25, 0.04], [41.3, 36.3, 0.88, 0.5, 0.04, 0.05, 0.05, 0.08],
    [41.0, 39.7, 0.82, 0.45, 0.08, 0.03, 0.05, 0.15], [39.9, 41.3, 0.5, 0.3, 0.16, 0.08, 0.02, 0.45], [38.5, 43.4, 0.35, 0.2, 0.1, 0.15, 0, 0.4],
    [38.65, 34.83, 0.5, 0.4, 0.68, 0.4, 0, 0.05], [38.72, 35.5, 0.6, 0.45, 0.2, 0.35, 0, 0.1], [37.87, 32.5, 0.8, 0.45, 0.05, 0.5, 0, 0.06], [38.35, 38.3, 0.4, 0.25, 0.08, 0.3, 0, 0.3],
  ];
  const yoreBul = (lat, lon) => {                                // en yakın yörelerin uzaklığa göre ortalaması
    const o = [0, 0, 0, 0, 0, 0];
    let t = 0;
    for (const y of YORE) { const d = Math.hypot((y[0] - lat) * 1.28, y[1] - lon) + 0.08, g = 1 / (d * d * d); t += g; for (let i = 0; i < 6; i++) o[i] += y[i + 2] * g; }
    return { ev: o[0] / t, apt: o[1] / t, tas: o[2] / t, panel: o[3] / t, ahsap: o[4] / t, sac: o[5] / t };
  };

  // renkler: köşede doğrusal rengin karekökü taşınır (koyu tonlarda basamak olmasın)
  const renk = (hex) => [16, 8, 0].map((k) => Math.pow(((hex >> k) & 255) / 255, 1.1) * 255);
  const palet = (L) => L.map(renk);
  const BOYA = palet([0xc6beac, 0xc5c2ba, 0xbfb194, 0xc9c5bb, 0xbda98a, 0xaeada7, 0xb8a88d, 0xc3bfb4, 0xb69c85, 0x9fa399, 0xc8b68a, 0xb4a38f, 0xa0a6a9, 0xc2bbab, 0xad9079, 0xbdb9ae, 0x999489, 0xbcab9b, 0xab8268, 0xbab2a2]);
  const BADANA = palet([0xdad6cc, 0xd2cab8, 0xc6ba9f, 0xd6cdba, 0xc3c6c1, 0xc4b08d, 0xb6a994]);
  const TASR = palet([0xcbb88e, 0xc1ad82, 0xd0c19c, 0xb8a57d, 0xc6b691]);
  const TASG = palet([0xb7ad99, 0xa99f8d, 0xbeb3a1, 0x9e9585]);
  const KIRE = palet([0xa0573e, 0x925039, 0xab674b, 0x844838, 0x9f614a, 0x966350, 0xa86f55, 0x784136]);
  const SACR = palet([0x959b9e, 0x7e8487, 0x7a3a32, 0x4a6052, 0x4c6474, 0xa4a8a7, 0x86543f, 0xaeb1ae]);
  const DAM = palet([0xa49d8f, 0x959188, 0xb2ab9c, 0x8a877f, 0xa89f8b, 0x9b9386, 0xbdb8ab, 0x8a6a5a]);
  const SANR = palet([0xa3a8a9, 0x92989b, 0xb3b0a5, 0x848f98, 0xaba08b, 0x7a868c]);
  const TENTE = palet([0xb03a2e, 0x2f6b4f, 0x2f5f8f, 0xd9d4c4, 0xc58a2e, 0x7a2f3a]);
  const KURSUN = renk(0x858f96), ALTIN = renk(0xd8b04a), KUFEKI = renk(0xccc6b8), BEYAZ = renk(0xd8d8d2), KOYU = renk(0x4a4d50), PANEL = renk(0x1b2742), GRI = renk(0x9a9a96);

  // dükkân tabelaları: 2 sütun × 16 satır yazı
  const TABELA = 'MARKET,ECZANE,FIRIN,KASAP,BERBER,LOKANTA,ÇAY EVİ,KIRTASİYE,TERZİ,MANAV,KUAFÖR,PASTANE,EMLAK,TELEFON,ÇİÇEKÇİ,NALBUR,KURUYEMİŞ,AYAKKABI,GÖZLÜKÇÜ,TUHAFİYE,ELEKTRİKÇİ,KAHVALTI,DÖNER,MOBİLYA,PERDE,SAATÇİ,BÜFE,ÇORBACI,KİTABEVİ,TATLICI,GİYİM,BAHARATÇI'.split(',');
  const yaziDoku = () => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 1024;
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    TABELA.forEach((y, i) => { g.font = (i % 3 ? '700 46px ' : 'italic 700 44px ') + (i % 5 ? 'Barlow, Arial, sans-serif' : 'Georgia, serif'); g.fillText(y, 256 + (i & 1) * 512, 34 + (i >> 1) * 64, 480); });
    const t = new THREE.CanvasTexture(c);
    t.format = THREE.LuminanceFormat; t.flipY = false; t.anisotropy = 4;
    return t;
  };

  const zar = (s, k) => { const v = Math.sin(s * 9176.13 + k * 78.233) * 43758.5453; return v - Math.floor(v); };   // binaya özgü, hep aynı kalan sayı
  const sec = (L, r) => L[Math.min(L.length - 1, (r * L.length) | 0)];
  const icinde = UG.cografya.icinde;
  const icte = (hal, x, z) => { if (!icinde(hal[0], x, z)) return false; for (let i = 1; i < hal.length; i++) if (icinde(hal[i], x, z)) return false; return true; };

  const birakDizi = function () { this.array = null; };

  /* ---------- ağ biriktirici: küçük tamsayılı köşeler (köşe başına 24 bayt) ---------- */
  class Orgu {
    constructor(kap) { this.kap = 0; this._buyut(kap); this.i = new Uint32Array(kap * 2); this.basla(0, 0, 0, 1); }
    _buyut(n) {
      const y = (T, a, k) => { const q = new T(n * k); if (a) q.set(a); return q; };
      this.p = y(Int16Array, this.p, 4); this.nn = y(Int8Array, this.nn, 4); this.t = y(Int16Array, this.t, 2); this.r = y(Uint8Array, this.r, 4); this.kk = y(Uint8Array, this.kk, 4);
      this.kap = n;
    }
    // ox, oy, oz: ağın ortası; adim: konumun en küçük basamağı (m); yer: yerin yüksekliği
    basla(ox, oy, oz, adim) { this.n = 0; this.m = 0; this.ox = ox; this.oy = oy; this.oz = oz; this.adim = adim; this.yer = 0; this.s = 0; this.boya(BEYAZ, SIVA); this.ek(0, 0, 0, 0); this.yon(0, 1, 0); }
    boya(c, tip, k) { k = k == null ? 1 : k; this.R = Math.min(255, c[0] * k); this.G = Math.min(255, c[1] * k); this.B = Math.min(255, c[2] * k); this.tip = tip; }
    ek(a, b, c, d) { this.k0 = a; this.k1 = b; this.k2 = c; this.k3 = d; }
    yon(x, y, z) { this.nx = x * 127; this.ny = y * 127; this.nz = z * 127; }
    // köşe: konum, u, v, yerden yükseklik (verilmezse this.yer'den), koyulaştırma
    v(x, y, z, u, w, g, f) {
      const n = this.n, q = n * 4, a = this.adim;
      if (n >= this.kap) this._buyut(this.kap * 2);
      const p = this.p, m = this.nn, r = this.r, k = this.kk;
      if (g == null) g = y - this.yer;
      if (f == null) f = 1;
      p[q] = Math.round((x - this.ox) / a); p[q + 1] = Math.round((y - this.oy) / a); p[q + 2] = Math.round((z - this.oz) / a); p[q + 3] = Math.max(-32000, Math.min(32000, g * 64));
      m[q] = this.nx; m[q + 1] = this.ny; m[q + 2] = this.nz; m[q + 3] = this.s;
      this.t[n * 2] = Math.max(-32700, Math.min(32700, u * 256)); this.t[n * 2 + 1] = Math.max(-32700, Math.min(32700, w * 256));
      r[q] = this.R * f; r[q + 1] = this.G * f; r[q + 2] = this.B * f; r[q + 3] = this.tip;
      k[q] = this.k0; k[q + 1] = this.k1; k[q + 2] = this.k2; k[q + 3] = this.k3;
      return (this.n = n + 1) - 1;
    }
    uc(a, b, c) {
      if (this.m + 3 > this.i.length) { const y = new Uint32Array(this.i.length * 2); y.set(this.i); this.i = y; }
      this.i[this.m++] = a; this.i[this.m++] = b; this.i[this.m++] = c;
    }
    dort(a, b, c, d) { this.uc(a, b, c); this.uc(a, c, d); }
    // düz levha: dört köşe dıştan bakınca saat yönünün tersine; uv metre cinsinden; f0, f1 alt ve üst kenarın koyulaştırması
    levha(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, f0, f1) {
      const ex = bx - ax, ey = by - ay, ez = bz - az, fx = dx - ax, fy = dy - ay, fz = dz - az;
      const x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx, l = Math.hypot(x, y, z) || 1, le = Math.hypot(ex, ey, ez), lf = Math.hypot(fx, fy, fz), n = this.n;
      this.yon(x / l, y / l, z / l);
      this.v(ax, ay, az, 0, 0, null, f0); this.v(bx, by, bz, le, 0, null, f0); this.v(cx, cy, cz, le, lf, null, f1); this.v(dx, dy, dz, 0, lf, null, f1);
      this.dort(n, n + 1, n + 2, n + 3);
    }
    // dönük kutu: (ux, uz) a ekseni; yuz: 1 +u, 2 −u, 4 +v, 8 −v, 16 üst, 32 alt
    kutu(cx, cz, ux, uz, a, b, y0, y1, yuz) {
      const X = (u, v) => cx + u * ux - v * uz, Z = (u, v) => cz + u * uz + v * ux;
      const d = (u0, v0, u1, v1) => this.levha(X(u0, v0), y0, Z(u0, v0), X(u1, v1), y0, Z(u1, v1), X(u1, v1), y1, Z(u1, v1), X(u0, v0), y1, Z(u0, v0));
      if (yuz & 1) d(a, b, a, -b);
      if (yuz & 2) d(-a, -b, -a, b);
      if (yuz & 4) d(-a, b, a, b);
      if (yuz & 8) d(a, -b, -a, -b);
      if (yuz & 16) this.levha(X(-a, b), y1, Z(-a, b), X(a, b), y1, Z(a, b), X(a, -b), y1, Z(a, -b), X(-a, -b), y1, Z(-a, -b));
      if (yuz & 32) this.levha(X(-a, -b), y0, Z(-a, -b), X(a, -b), y0, Z(a, -b), X(a, b), y0, Z(a, b), X(-a, b), y0, Z(-a, b), 0.7, 0.7);
    }
    // dönel yüzey kuşağı: (r0, y0) → (r1, y1); u: 0..uk, v: v0..v1; n0, n1 uçlardaki dikey yön payı; t0, t1 açı aralığı
    kusak(cx, cz, r0, y0, r1, y1, n, uk, v0, v1, n0, n1, t0, t1) {
      if (t1 == null) { t0 = 0; t1 = Math.PI * 2; }
      if (n0 == null) n0 = n1 = (r0 - r1) / (Math.hypot(r0 - r1, y1 - y0) || 1);
      const q = this.n, k0 = Math.sqrt(1 - n0 * n0), k1 = Math.sqrt(1 - n1 * n1);
      for (let i = 0; i <= n; i++) {
        const t = t0 + (t1 - t0) * i / n, c = Math.cos(t), s = Math.sin(t);
        this.yon(c * k0, n0, s * k0); this.v(cx + c * r0, y0, cz + s * r0, i / n * uk, v0);
        this.yon(c * k1, n1, s * k1); this.v(cx + c * r1, y1, cz + s * r1, i / n * uk, v1);
        if (i) { const a = q + i * 2; if (r1 > 0.001) this.uc(a - 2, a - 1, a + 1); if (r0 > 0.001) this.uc(a - 2, a + 1, a); }
      }
    }
    // kubbe: yarı boy r, yükseklik h
    kubbe(cx, cz, y, r, h, n, m, t0, t1) {
      for (let j = 0; j < m; j++) {
        const a = j / m * Math.PI / 2, b = (j + 1) / m * Math.PI / 2, ny = (t) => { const c = Math.cos(t) / r, s = Math.sin(t) / h; return s / Math.hypot(c, s); };
        this.kusak(cx, cz, r * Math.cos(a), y + h * Math.sin(a), j === m - 1 ? 0 : r * Math.cos(b), y + h * Math.sin(b), n, (t1 == null ? 6.283 : t1 - t0) * r, a * r, b * r, ny(a), ny(b), t0, t1);
      }
    }
    geometri() {
      const g = new THREE.BufferGeometry(), n = this.n, P = new THREE.InterleavedBuffer(this.p.slice(0, n * 4), 4), N = new THREE.InterleavedBuffer(this.nn.slice(0, n * 4), 4);
      g.setAttribute('position', new THREE.InterleavedBufferAttribute(P, 3, 0)); g.setAttribute('aG', new THREE.InterleavedBufferAttribute(P, 1, 3));
      g.setAttribute('normal', new THREE.InterleavedBufferAttribute(N, 3, 0, true)); g.setAttribute('aS', new THREE.InterleavedBufferAttribute(N, 1, 3, true));
      g.setAttribute('aT', new THREE.BufferAttribute(this.t.slice(0, n * 2), 2));
      g.setAttribute('aR', new THREE.BufferAttribute(this.r.slice(0, n * 4), 4, true)); g.setAttribute('aK', new THREE.BufferAttribute(this.kk.slice(0, n * 4), 4));
      g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.i.slice(0, this.m) : new Uint16Array(this.i.subarray(0, this.m)), 1));
      g.computeBoundingSphere();
      for (const a of [P, N, g.index, g.attributes.aT, g.attributes.aR, g.attributes.aK]) a.onUpload(birakDizi);   // ekran kartına gidince buradaki kopya gereksiz
      return g;
    }
    ag(malz) {
      const m = new THREE.Mesh(this.geometri(), malz);
      m.position.set(this.ox, this.oy, this.oz); m.scale.setScalar(this.adim);
      m.matrixAutoUpdate = false; m.updateMatrix();
      m.castShadow = true; m.receiveShadow = true;
      return m;
    }
  }

  /* ---------- gölgelendirici ---------- */
  const DORT = () => ({ value: new THREE.Vector4() });
  const ORTAK = { tGur: { value: null }, tTas: { value: null }, tSiva: { value: null }, tYazi: { value: null }, uGece: { value: 0 }, uTermal: { value: 0 }, uYakin: { value: 200 }, uIsik: { value: 1 }, uGunes: { value: new THREE.Vector3(0, 1, 0) } };
  const V3 = () => ({ value: new THREE.Vector3() });
  const GOLGE = { tGol: { value: null }, uGol: DORT(), uGx: V3(), uGy: V3(), uGm: V3() };      // uGx, uGy: gölge haritasının eksenleri; uGm: ortası ve 1 / yarı boyu
  const ISIK = 'getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );';
  /* uzak gölge: gölge haritasının dışında kalan yerde güneşin önünü kesen bina ve tepeler (golgele() hesaplar).
     Başka yüzeyler de kullanabilir: onBeforeCompile içinde, öteki yamalardan sonra UG.golgeEkle(sh, dünya konumu, yön, yerden yükseklik) */
  UG.golgeEkle = (sh, wp, wn, g) => {
    let f = sh.fragmentShader;
    Object.assign(sh.uniforms, GOLGE);
    if (f.indexOf('uzakGolge') >= 0) return;
    if (f.indexOf(ISIK) < 0) f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin);
    sh.fragmentShader = f.replace(ISIK, ISIK + `\ndirectLight.color *= uzakGolge(${wp}, ${wn || 'vec3(0.0)'}, ${g || '0.0'});`).replace('void main() {', `
uniform sampler2D tGol; uniform vec4 uGol; uniform vec3 uGx; uniform vec3 uGy; uniform vec3 uGm;
float uzakGolge(vec3 p, vec3 n, float g) {
  if (uGol.w < 0.5) return 1.0;
  vec2 q = abs(vec2(dot(p, uGx), dot(p, uGy)) - uGm.xy);
  float s = texture2D(tGol, (p.xz + n.xz * 1.8 - uGol.xy) * uGol.z).r * 63.75;
  return mix(1.0, 1.0 - smoothstep(0.0, 1.4, s - g), smoothstep(0.78, 0.98, max(q.x, q.y) * uGm.z));
}
void main() {`);
  };
  // binaların uzak gölgesi zemine de düşsün: arazi malzemesinin kendi yamasını koruyarak ekler
  const yereGolge = (m) => {
    if (!m || !m.isMeshStandardMaterial || m.userData.uzakGolge) return;
    const once = m.onBeforeCompile, ad = m.customProgramCacheKey();
    m.userData.uzakGolge = true;
    m.onBeforeCompile = (sh, r) => {
      once.call(m, sh, r);
      if (sh.fragmentShader.indexOf('varying vec3 vWP;') < 0) {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;');
      }
      UG.golgeEkle(sh, 'vWP');
    };
    m.customProgramCacheKey = () => ad + '+golge';
    m.needsUpdate = true;
  };
  const VS1 = `
attribute float aG; attribute float aS; attribute vec2 aT; attribute vec4 aR; attribute vec4 aK;
uniform sampler2D tUydu; uniform sampler2D tGur; uniform float uUydu; uniform vec4 uPk; uniform vec2 cOff; uniform float cStr;
varying vec3 vWP; varying vec3 vWN; varying vec4 vT; varying vec4 vR; varying vec4 vK; varying vec3 vOrt; varying float vCl;
#if __VERSION__ == 300
  #define okuLod textureLod
#else
  #define okuLod texture2DLod
#endif`;
  const VS2 = `
vWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normal;
vT = vec4(aT / 256.0, aG / 64.0, aS); vR = vec4(aR.rgb * aR.rgb, floor(aR.a * 255.0 + 0.5)); vK = aK; vOrt = vec3(0.0);
if (uUydu > 0.5 && vR.a > 1.5 && vR.a < 4.5) {                                   // çatının uydudaki ortalama rengi
  vec2 o = clamp((vWP.xz + aK.xy - 128.0 - uPk.xy) * uPk.z, 0.004, 0.996);
  vOrt = pow(okuLod(tUydu, vec2(o.x, 1.0 - o.y), log2(max(1.0, aK.z * 0.5 * uPk.w))).rgb, vec3(2.2));
}
vCl = 1.0 - smoothstep(0.50, 0.72, okuLod(tGur, vWP.xz * 0.0011 + cOff, 0.0).r) * cStr;`;
  const FS1 = `
varying vec3 vWP; varying vec3 vWN; varying vec4 vT; varying vec4 vR; varying vec4 vK; varying vec3 vOrt; varying float vCl;
uniform sampler2D tUydu; uniform sampler2D tGur; uniform sampler2D tTas; uniform sampler2D tSiva; uniform sampler2D tYazi; uniform float uUydu; uniform vec4 uPk;
uniform float uGece; uniform float uTermal; uniform float uYakin; uniform float uIsik; uniform vec3 uGunes;
// yüzey sonucu: renk, ışıma, yön oynaması, pürüz, maden, cam payı, köşe karartması
vec3 yR; vec3 yI = vec3(0.0); vec3 yN = vec3(0.0); float yP = 0.92; float yM = 0.0; float yC = 0.0; float yA = 1.0;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float kap(float p, float y, float w) { return clamp((min(p + 0.5 * w, y) - max(p - 0.5 * w, -y)) / w, 0.0, 1.0); }   // pikselin [-y, y] içinde kalan payı
float kap2(vec2 p, vec2 y, vec2 w) { return kap(p.x, y.x, w.x) * kap(p.y, y.y, w.y); }
vec3 tas(vec2 m) { vec3 t = pow(texture2D(tTas, m / 3.4).rgb, vec3(2.2)); return mix(vec3(1.0), mix(vec3(dot(t, vec3(0.3, 0.6, 0.1))), t, 0.4) * 3.1, 0.55); }
vec3 kir(float g, float n) { return mix(vec3(0.62, 0.60, 0.57), vec3(1.0), smoothstep(0.2, 0.8, g + (n - 0.5) * 0.6)); }   // yere yakın kir
vec3 projektor(float g) { return vec3(1.0, 0.70, 0.36) * (0.09 + 0.62 * exp(-g * 0.11)) * uGece; }

// dükkânın içi, camın 1,5 m arkasındaki düzlem: raflar ya da lambalı salon
vec3 icerisi(vec2 q, float dh, vec2 px) {
  float t = smoothstep(-1.2, 1.2, q.y);
  if (q.y < -1.1 || q.y > 1.5) return vec3(q.y < 0.0 ? 0.22 : 0.75);
  if (fract(dh * 23.0) > 0.5) {
    vec2 l = vec2(mod(q.x + dh * 9.0, 1.5) - 0.75, q.y - 0.75), m = vec2(mod(q.x + dh * 5.0, 1.9) - 0.95, q.y + 0.75);
    return vec3(0.75, 0.62, 0.50) * (0.35 + 0.45 * t) * (1.0 - 0.6 * kap2(m, vec2(0.5, 0.36), px + 0.05)) + 1.3 * exp(-dot(l, l) * 40.0);
  }
  float s = (q.y + 1.1) / 0.45, i = floor(s), n = s - i, c = q.x / 0.24 + h21(vec2(i, dh * 91.0)) * 5.0, u = h21(vec2(floor(c), i + dh * 57.0)), v = fract(u * 17.3);
  vec3 m = mix(vec3(0.42), 0.5 + 0.35 * cos(6.28 * (u + vec3(0.0, 0.33, 0.67))), 0.55) * (0.4 + 0.6 * v);
  m = mix(vec3(0.16), m, step(n, 0.4 + 0.45 * v) * step(0.08, fract(c)));
  return mix(mix(m, vec3(0.55), step(0.92, n)), vec3(0.30), smoothstep(0.05, 0.16, max(px.x, px.y))) * (0.38 + 0.5 * t);
}

void cephe(float st, bool duk) {
  float bw = vK.x / 48.0 + 1.4, fh = vK.y / 36.0, s = floor(vT.w * 127.0 + 0.5) / 127.0, kod = floor(vK.w + 0.5), yon = floor(kod / 64.0), kat = kod - yon * 64.0;
  vec2 c = vT.xy, cx = dFdx(c), cy = dFdy(c), px = sqrt(cx * cx + cy * cy) * vec2(bw, fh) + 0.0001;
  float gl = c.y - vT.z / fh, ge = (dFdx(gl) * cx.x + dFdy(gl) * cy.x) / (cx.x * cx.x + cy.x * cy.x + 1e-9);
  vec2 ij = floor(c);
  float fx = c.x - ij.x - 0.5;
  float yk = (ij.y - gl + ge * fx) * fh;                                         // bu katın döşemesi, açıklığın ortasında yerden kaç metre yukarıda
  vec2 f = vec2(fx * bw, (c.y - ij.y) * fh), um = vec2(c.x * bw + s * 57.0 + yon * 9.0, vWP.y);
  float s1 = fract(s * 7.31 + 0.13), s2 = fract(s * 17.9 + 0.37), s3 = fract(s * 43.7 + 0.71);
  float ha = h21(vec2(ij.x + yon * 37.0, s * 113.0)), hb = fract(ha * 7.31), hp = h21(vec2(ij.x * 1.7 + yon * 11.0, ij.y * 3.3 + s * 71.0)), hq = fract(hp * 37.7);
  float uz = smoothstep(0.28, 0.7, max(px.x / bw, px.y / fh)), yakin = 1.0 - smoothstep(0.02, 0.07, px.x);
  bool alt = yk < 1.8, zemin = alt && yk > 1.8 - fh, ust = ij.y > kat - 0.5;      // alt: zemin kat ve altı
  // duvar
  vec3 dv = vR.rgb;
  float leke = texture2D(tGur, um * vec2(0.021, 0.017) + s).r, aki = texture2D(tGur, vec2(um.x * 0.21, um.y * 0.012 + s)).r;
  if (st == 1.0 || st == 5.0 || (st == 2.0 && alt)) dv = (st == 2.0 ? vec3(0.42, 0.37, 0.29) : dv) * tas(um);
  else dv *= mix(1.0, texture2D(tSiva, um * 0.43).g * 1.45, 0.4 * yakin);
  dv *= (0.80 + 0.32 * leke) * (1.0 - 0.15 * smoothstep(0.5, 0.85, aki));
  vec3 vu = s3 < 0.3 ? dv * vec3(0.66, 0.50, 0.40) : s3 < 0.55 ? dv * vec3(0.62, 0.64, 0.68) : s3 < 0.8 ? mix(dv, vec3(0.62), 0.55) : dv * vec3(0.86, 0.74, 0.58);   // ikinci boya rengi
  // pencere boyu: y yarı en ve yükseklik, al denizlik, der derinlik
  vec2 y = 0.5 * vec2(min(bw - 0.8, mix(1.2, 1.9, s1) * (ha < 0.36 ? 0.7 : hb > 0.72 ? 1.2 : 1.0)), mix(1.25, 1.5, s2));
  float al = 0.9, der = 0.15, bk = floor(vK.z + 0.5), per = floor(bk / 16.0);
  bool bal = per > 0.5 && !alt && !ust && mod(ij.x - bk + per * 24.0 + 0.5, per) < 1.0, bos = ha > 0.94;
  if (st == 0.0) {
    if (ha < 0.16 && per < 0.5 && !duk) { y = vec2(0.3, 0.32); al = 1.5; }          // banyo penceresi arka ve yan cephededir
    if (s2 > 0.45 && hb < 0.3 && kat > 2.5 && kat < 11.0) dv = vu;                                 // düşey renk kuşağı
    if (bal && s1 > 0.35) dv = vu;
    if (s2 > 0.4) dv = mix(dv, s2 > 0.7 ? vu * 1.05 : dv * 0.74, 0.8 * kap(min(f.y, fh - f.y), 0.07, px.y) * step(0.5, yk));   // kat çizgisi
    if (alt && s1 < 0.45) dv *= vec3(0.74, 0.70, 0.66);
  }
  if (st == 1.0) { y = vec2(min(bw - 1.3, 0.95) * 0.5, 0.72); al = 0.85; der = 0.26; }
  if (st == 2.0) { y = vec2(0.42, 0.8); al = 0.75; der = 0.08; bos = zemin && ha > 0.45; }
  if (st == 3.0) { y = vec2(bw * 0.5 - 0.06, 0.45); al = fh - 1.5; der = 0.06; bos = hb < 0.25; dv *= 1.0 + 0.09 * sin(um.x * 18.0) * (1.0 - smoothstep(0.05, 0.16, px.x)); }
  if (st == 4.0) { y = vec2(bw * 0.5 - 0.04, (fh - 0.95) * 0.5); al = 0.8; der = 0.05; bos = false; }
  if (st == 5.0) { y = vec2(0.55, min(1.15, fh * 0.32)); al = min(0.9, fh * 0.16); der = 0.3; bos = false; }
  if (bal) { y = vec2(bw * 0.5 - 0.32, 1.1); al = 0.04; bos = false; }
  if (st == 2.0 && !alt) dv = mix(dv, vec3(0.075, 0.042, 0.024), max(kap(bw * 0.5 - abs(f.x), 0.07, px.x), kap(min(f.y, fh - f.y), 0.09, px.y)));
  dv *= kir(vT.z, leke);
  bool kapi = zemin && !duk && st < 3.0 && mod(ij.x + yon, 4.0) == floor(s3 * 4.0);
  if (kapi) { y = vec2(min(0.62, bw * 0.3), 1.08); al = 0.02; der = 0.22; bos = false; }
  bool dukkan = duk && zemin && !ust;
  if (dukkan) { y = vec2(bw * 0.5 - 0.12, 1.12); al = 0.1; der = 0.18; bos = false; }
  float dolu = 4.0 * y.x * y.y / (bw * fh) * 0.86;
  bool acik = !bos && !ust && yk > 1.8 - fh && yk + al > 0.1 && y.x > 0.2;
  vec3 col = dv;
  // teğet düzlemde bakış ve güneş yönü
  vec2 T = vec2(-vWN.z, vWN.x);
  vec3 V = normalize(cameraPosition - vWP), vt = vec3(dot(V.xz, T), V.y, max(dot(V.xz, vWN.xz), 0.14)), lt = vec3(dot(uGunes.xz, T), uGunes.y, dot(uGunes.xz, vWN.xz));
  float cam = 0.0;
  vec3 isik = vec3(0.0);
  float dh = h21(vec2(floor(c.x * 0.5) + yon * 5.0, s * 31.0));                      // dükkân kimliği (iki açıklıkta bir)
  bool yanik = hq < (dukkan ? 0.86 : st == 4.0 ? 0.3 : 0.36);
  vec3 ampul = dukkan ? mix(vec3(1.0, 0.80, 0.55), vec3(0.80, 0.92, 1.0), step(0.6, dh)) * 1.3 : mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.72, 0.40), hp) * (0.35 + 0.65 * fract(hp * 91.0));
  if (acik && uz < 0.999) {
    vec2 p = f - vec2(0.0, al + y.y), q = p;
#ifndef SADE
    q -= vt.xy / vt.z * der * (1.0 - smoothstep(0.1, 0.3, px.x));
#endif
    float ac = kap2(p, y, px), ic = kap2(q, y, px);
    if (st == 5.0) {                                                              // cami: kemerli pencere
      vec2 k = vec2(0.0, y.y - y.x);
      ac *= p.y > k.y ? clamp((y.x - length(p - k)) / px.x + 0.5, 0.0, 1.0) : 1.0; ic *= q.y > k.y ? clamp((y.x - length(q - k)) / px.x + 0.5, 0.0, 1.0) : 1.0;
    }
    float cer = 1.0 - kap2(q, y - 0.065, px);
    if (y.x > 0.5 && !dukkan) cer = max(cer, kap(y.x > 1.1 ? abs(q.x) - y.x * 0.34 : q.x, 0.035, px.x));
    if (st == 2.0 || st == 5.0) cer = max(cer, max(kap(mod(q.y, 0.4) - 0.2, 0.018, px.y), kap(q.x, 0.02, px.x)));
    vec3 dg = st == 2.0 ? vec3(0.10, 0.055, 0.03) : st == 5.0 ? vec3(0.30, 0.29, 0.26) : (s3 > 0.75 || st == 4.0) ? vec3(0.12, 0.12, 0.13) : vec3(0.62);
    vec3 g = vec3(0.012, 0.018, 0.022);
    float perde = 0.0, oda = 0.75 + 0.3 * q.y / y.y;                               // oda: yanan ışığın camdaki dağılımı
    if (kapi) { g = s1 < 0.5 ? vec3(0.09, 0.045, 0.02) : vec3(0.10, 0.11, 0.12); g *= 0.8 + 0.4 * kap(mod(q.y, 0.7) - 0.35, 0.28, px.y); perde = 1.0; }
    else if (dukkan) {
      vec3 ic_ = icerisi(p - vt.xy / vt.z * 1.5, dh, px); oda = 1.0; ampul *= ic_;
      g = 0.02 + 0.13 * ic_;
      g = mix(g, 0.34 + 0.17 * cos(6.28 * (vec3(0.0, 0.33, 0.67) + hp * 5.0)), step(0.62, hq) * kap2(q - vec2((hp - 0.5) * y.x, 0.2), vec2(0.26, 0.37), px));   // cama yapışık afiş
      if (dh < 0.17) { g = vec3(0.34, 0.36, 0.37) * (0.86 + 0.14 * sin(q.y * 52.0) * (1.0 - smoothstep(0.03, 0.08, px.y))); perde = 1.0; cer = 0.0; }   // inik kepenk
    } else if (st < 3.0) {
      if (hq > 0.45 || uGece > 0.5) {                                             // tül perde
        float tul = 0.75 * (0.5 + 0.5 * smoothstep(0.15, 0.6, abs(q.x) / y.x + hp - 0.45)), kiv = 0.82 + 0.18 * sin(q.x * 34.0 + hp * 9.0);
        g = mix(g, vec3(0.30, 0.29, 0.26) * kiv, tul); oda *= mix(1.25, 0.8 * kiv, tul);
      }
      if (hp > 0.7 && st == 0.0) {                                                // yarı inik panjur
        float k = clamp((q.y - y.y + 2.1 * y.y * smoothstep(0.68, 1.0, hp)) / px.y + 0.5, 0.0, 1.0);
        g = mix(g, vec3(0.50, 0.49, 0.46) * (0.93 + 0.07 * sin(q.y * 110.0) * yakin), k); perde = k;
      }
    }
    g = mix(g, dg, cer * (1.0 - perde * float(kapi)));
    if (lt.z > 0.06) g *= mix(0.55, 1.0, kap2(q + lt.xy / lt.z * der, y, px));       // güneşin söveden düşen gölgesi
    vec3 sove = dv * (q.y > y.y ? 0.34 : q.y < -y.y ? 1.0 : 0.62);
    if (!kapi && !dukkan && st < 3.0) {                                           // denizlik ve altındaki gölge
      col = mix(col, vec3(0.50, 0.48, 0.44), kap2(f - vec2(0.0, al - 0.045), vec2(y.x + 0.09, 0.045), px) * (bal ? 0.0 : 0.85));
      col *= 1.0 - 0.3 * kap2(f - vec2(0.0, al - 0.15), vec2(y.x + 0.07, 0.06), px);
      if (st == 1.0) col = mix(col, dv * 1.22, kap2(p, y + 0.16, px) - ac);
    }
    col = mix(col, mix(sove, g, ic), ac);
    cam = ac * ic * (1.0 - cer) * (1.0 - perde);
    if (yanik && !kapi) isik = ampul * ac * ic * (1.0 - 0.75 * cer) * (dukkan && dh < 0.17 ? 0.0 : 1.0) * (perde > 0.5 ? 0.25 : 1.0) * oda;
  }
  if (dukkan) {                                                                  // tabela
    vec3 tb = 0.5 + 0.5 * cos(6.2832 * (fract(dh * 7.7) + vec3(0.0, 0.33, 0.67)));
    tb = dh > 0.75 ? vec3(0.62) : dh < 0.3 ? vec3(0.035, 0.04, 0.05) : tb * tb * 0.5;
    float bt = kap(f.y - 2.63, 0.27, px.y), no = floor(dh * 31.99), su = (fract(c.x * 0.5) - 0.5) * 2.0;
    vec2 tu = vec2(0.5 - su * bw / 4.2, (2.9 - f.y) / 0.54);
    float yz = texture2D(tYazi, vec2(clamp(tu.x, 0.0, 1.0) * 0.5 + 0.5 * mod(no, 2.0), (floor(no * 0.5) + clamp(tu.y, 0.03, 0.97)) / 16.0)).r;
    tb = mix(tb, dh > 0.75 ? vec3(0.45, 0.04, 0.03) : vec3(0.72), yz) * smoothstep(0.0, 0.02, 1.0 - abs(su));
    col = mix(col, tb, bt); cam *= 1.0 - bt;
    isik = mix(isik, tb * 0.9 * step(0.17, dh), bt);
  }
  if (bal) {                                                                     // uzakta balkon duvara çizilir; yakında kendisi vardır
    float k = kap2(f - vec2(0.0, 0.5), vec2(bw * 0.5 - 0.06, 0.52), px) * smoothstep(uYakin * 0.6, uYakin * 0.9, length(vViewPosition));
    col = mix(col, (s2 < 0.5 ? vu : vec3(0.34)) * 0.95, k); cam *= 1.0 - k; isik *= 1.0 - k;
  }
  if (ust) col = mix(col, vec3(0.42), 0.5 * kap(f.y - 0.04, 0.05, px.y));
  // uzakta pencereler ortalama renge erir
  float ort = acik ? dolu : 0.0;
  yR = mix(col, mix(dv, vec3(0.055, 0.065, 0.075), ort), uz); yC = mix(cam, ort * 0.7, uz); yP = mix(0.93, 0.08, yC);
  yI = (mix(isik, ampul * ort * (dukkan ? 0.7 : 0.33), uz) * uIsik + (st == 5.0 ? yR * projektor(vT.z) * uIsik : dv * vec3(1.0, 0.62, 0.3) * 0.16 * exp(-vT.z * 0.3))) * uGece;
  yN = vec3(T.x * (hp - 0.5), hq - 0.5, T.y * (hp - 0.5)) * 0.05 * cam;
  yA = mix(0.5, 1.0, smoothstep(0.0, 1.7, vT.z));
  if (uTermal > 0.5) { yR = vec3(0.07 + 0.03 * leke); yI = vec3(0.012 + 0.16 * mix(cam * (0.4 + hp), ort, uz)); yC = 0.0; }
}

void sivali(float st) {
  vec2 um = vT.xy;
  float w = fwidth(um.x) + 0.0001, leke = texture2D(tGur, um * vec2(0.031, 0.023) + vT.w).r;
  if (st == 2.0) { yR *= mix(0.10, 1.0, max(kap(fract(um.x * 8.0) - 0.5, 0.17, w * 8.0), step(0.9, um.y))); yP = 0.6; }   // demir korkuluk: çubuklar ve aradaki boşluk
  else if (st == 4.0) { float r = length(um - vec2(0.3, 0.28)); yR *= mix(1.0, 0.25 + 0.4 * kap(fract(r * 22.0) - 0.5, 0.25, w * 22.0), clamp((0.21 - r) / w + 0.5, 0.0, 1.0)); }   // klimanın pervanesi
  else yR *= st > 0.5 ? tas(um) : vec3(mix(1.0, texture2D(tSiva, um * 0.43).g * 1.45, 0.4 * (1.0 - smoothstep(0.02, 0.07, w))));
  yR *= (0.80 + 0.32 * leke) * kir(vT.z, leke);
  yA = mix(0.5, 1.0, smoothstep(0.0, 1.7, vT.z));
  yI = yR * (st == 3.0 ? projektor(vT.z) * uIsik : vec3(0.0));
  if (uTermal > 0.5) { yR = vec3(0.07 + 0.03 * leke); yI = vec3(0.012); }
}

void kiremit(bool sac, float st) {
  vec2 m = vT.xy, mx = dFdx(m), my = dFdy(m), w = sqrt(mx * mx + my * my) + 0.0001;
  vec3 k = vR.rgb;
  if (uUydu > 0.5 && st < 0.5) k = mix(k, clamp(vOrt * 1.05, k * 0.35, k * 2.2 + 0.1), smoothstep(0.02, 0.1, dot(vOrt, vec3(0.3, 0.6, 0.1))) * 0.5);
  float n = texture2D(tGur, vWP.xz * 0.11 + vT.w).r, b = texture2D(tGur, vWP.xz * 0.017 + vT.w * 3.0).r;
  vec2 T = normalize(vec2(-vWN.z, vWN.x) + 1e-5);
  k *= (0.68 + 0.44 * n) * (0.82 + 0.34 * b);
  if (sac) {
    float d = st > 0.5 ? 0.9 : 0.62, r = fract(m.x / d), a = 1.0 - smoothstep(0.1, 0.35, w.x);
    k *= 1.0 - 0.32 * a * kap(r - 0.5, 0.05, w.x / d); yP = 0.52; yM = 0.28;
    yN = vec3(T.x, 0.0, T.y) * 0.35 * a * (kap(r - 0.46, 0.04, w.x / d) - kap(r - 0.54, 0.04, w.x / d));
    if (st > 0.5) yI = k * projektor(8.0) * uIsik;
  } else {
    vec2 q = m / vec2(0.24, 0.35), t = floor(q), r = fract(q), a = vec2(1.0) - smoothstep(vec2(0.14), vec2(0.42), w / vec2(0.24, 0.35));
    k *= 1.0 + (h21(t + floor(vT.w * 127.0 + 0.5)) - 0.5) * 0.5 * a.x * a.y;
    k *= 1.0 - 0.42 * a.x * smoothstep(0.55, 1.0, abs(r.x - 0.5) * 2.0);
    k *= 1.0 - 0.5 * a.y * smoothstep(0.2, 0.0, r.y);
    yN = vec3(T.x, 0.0, T.y) * (r.x - 0.5) * 1.3 * a.x;
    yP = 0.86;
  }
  yR = k;
  if (uTermal > 0.5) { yR = vec3(0.06 + 0.04 * n); yI = vec3(0.0); }
}

void duz() {
  float n = texture2D(tGur, vWP.xz * 0.045 + vT.w).r, b = texture2D(tGur, vWP.xz * 0.31).r;
  vec3 k = vR.rgb;
  if (uUydu > 0.5) {                                                             // uydu: ortalama renk + kısılmış ayrıntı (görüntü kayık olduğundan kenara komşu renkler girer)
    vec2 o = clamp((vWP.xz + (vK.xy - 128.0) * 0.14 - uPk.xy) * uPk.z, 0.004, 0.996);
    k = clamp(pow(texture2D(tUydu, vec2(o.x, 1.0 - o.y)).rgb, vec3(2.2)), vOrt * 0.62, vOrt * 1.5 + 0.02);
  } else k *= 0.8 + 0.4 * n;
  k *= mix(1.0, texture2D(tSiva, vWP.xz * 0.33).g * 1.45, 0.5 * (1.0 - smoothstep(0.03, 0.12, fwidth(vWP.x) + fwidth(vWP.z))));
  yR = k * (0.88 + 0.24 * b); yP = 0.95;
  if (uTermal > 0.5) { yR = vec3(0.06 + 0.04 * n); yI = vec3(0.0); }
}

void yuzeyBul() {
  float tip = floor(vR.a + 0.5), st = floor(tip / 16.0);
  tip -= st * 16.0;
  yR = vR.rgb;
  if (tip < 0.5) cephe(mod(st, 8.0), st > 7.5);
  else if (tip < 1.5) sivali(st);
  else if (tip < 2.5) duz();
  else if (tip < 4.5) kiremit(tip > 3.5, st);
  else { vec2 q = fract(vT.xy * vec2(1.05, 1.6)); yR *= 1.0 + 1.6 * step(0.95, max(q.x, q.y)); yP = 0.12; yC = 0.8; if (uTermal > 0.5) { yR = vec3(0.09); yC = 0.0; } }   // güneş paneli
}`;
  const kisa = (sh, L) => { for (const [a, b] of L) sh.fragmentShader = sh.fragmentShader.replace('#include <' + a + '>', '#include <' + a + '>\n' + b); };
  // parçanın malzemesi: uydu görüntüsü parçanın kendi değişkenlerinden okunur (görüntü sonradan gelse de kendiliğinden görünür)
  const malzeme = (p, sade) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMapIntensity: 0.7 }), V = UG.WORLD.VEG, pk = DORT();
    pk.value.set(p.x0, p.z0, 1 / p.boy, 0.5);                    // w: görüntünün bir metresine düşen nokta sayısı (guncelle düzeltir)
    if (sade) m.defines.SADE = '';
    m.extensions = { derivatives: true };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, ORTAK, { tUydu: p.uydu, uUydu: p.uyduVar, uPk: pk, cOff: V.cOff, cStr: V.cStr });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VS1).replace('#include <begin_vertex>', '#include <begin_vertex>' + VS2);
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', FS1 + '\nvoid main() {');
      kisa(sh, [
        ['map_fragment', 'yuzeyBul(); diffuseColor.rgb = max(yR, 0.0) * vCl;'], ['roughnessmap_fragment', 'roughnessFactor = yP;'], ['metalnessmap_fragment', 'metalnessFactor = yM;'],
        ['normal_fragment_maps', 'normal = normalize(normal + (viewMatrix * vec4(yN, 0.0)).xyz);'], ['emissivemap_fragment', 'totalEmissiveRadiance += yI;'],
        ['lights_physical_fragment', 'material.specularColor = mix(material.specularColor, vec3(0.13), yC);'],
        ['lights_fragment_maps', 'irradiance *= yA; iblIrradiance *= yA; radiance *= mix(yA * yA, 1.0, yC);'],
      ]);
      UG.golgeEkle(sh, 'vWP', 'vWN', 'vT.z');
      if (UG.yuzey) UG.yuzey(sh, { wp: 'vWP', wn: 'vWN' });
    };
    m.customProgramCacheKey = () => 'yapi';
    m.userData.pk = pk;
    return m;
  };

  /* ---------- düzlem geometri ---------- */
  // halkayı çevreleyen en küçük dikdörtgen: ortası, uzun kenarın yönü (ux, uz), yarı boyları a ≥ b
  const kutula = (h) => {
    let en = 1e18, o = null;
    const n = h.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      let ux = h[i] - h[j], uz = h[i + 1] - h[j + 1];
      const l = Math.hypot(ux, uz);
      if (l < 0.6) continue;
      ux /= l; uz /= l;
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
      for (let k = 0; k < n; k += 2) { const u = h[k] * ux + h[k + 1] * uz, v = h[k + 1] * ux - h[k] * uz; if (u < a) a = u; if (u > b) b = u; if (v < c) c = v; if (v > d) d = v; }
      const A = (b - a) * (d - c);
      if (A < en - 0.01) { en = A; o = { ux, uz, m: (a + b) / 2, k: (c + d) / 2, a: (b - a) / 2, b: (d - c) / 2 }; }
    }
    if (!o) return null;
    const cx = o.m * o.ux - o.k * o.uz, cz = o.m * o.uz + o.k * o.ux;
    return o.a >= o.b ? dort(cx, cz, o.ux, o.uz, o.a, o.b) : dort(cx, cz, -o.uz, o.ux, o.b, o.a);
  };
  // X, Z, A, B: saçakla genişletilmiş dikdörtgen (çatı kurulurken dolar)
  const dort = (cx, cz, ux, uz, a, b) => ({ cx, cz, ux, uz, a, b, X: cx, Z: cz, A: a, B: b });
  const halka = (K, a, b, u, v) => { const o = new Float32Array(8), D = [-1, -1, 1, -1, 1, 1, -1, 1]; for (let i = 0; i < 8; i += 2) { const p = (u || 0) + D[i] * a, q = (v || 0) + D[i + 1] * b; o[i] = K.cx + p * K.ux - q * K.uz; o[i + 1] = K.cz + p * K.uz + q * K.ux; } return o; };
  // dik köşeli L, T, U biçimli izi örtüşen dikdörtgenlere ayırır (hepsinin çatısı birleşince gerçek kırma çatı çıkar); uymuyorsa null
  const dilimle = (h, K) => {
    const n = h.length / 2, P = [], cizgi = (e) => {
      const o = [];
      for (const v of P.map((p) => p[e]).sort((x, y) => x - y)) { const s = o[o.length - 1]; if (s && v - s[0] / s[1] < 1.1) { s[0] += v; s[1]++; } else o.push([v, 1]); }
      return o.map((s) => s[0] / s[1]);
    };
    let dik = 0, top = 0;
    for (let i = 0; i < n; i++) { const x = h[i * 2] - K.cx, z = h[i * 2 + 1] - K.cz; P.push([x * K.ux + z * K.uz, z * K.ux - x * K.uz]); }
    for (let i = 0; i < n; i++) { const q = P[(i + 1) % n], a = Math.abs(q[0] - P[i][0]), b = Math.abs(q[1] - P[i][1]), l = Math.hypot(a, b); top += l; if (Math.min(a, b) < 0.24 * l + 0.3) dik += l; }
    if (dik < top * 0.93) return null;
    const X = cizgi(0), Y = cizgi(1), nx = X.length - 1, ny = Y.length - 1;
    if (nx < 1 || ny < 1 || nx > 7 || ny > 7) return null;
    const D = P.reduce((a, p) => (a.push(p[0], p[1]), a), []), ic = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) ic.push(icinde(D, (X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2));
    const dolu = (a, b, c, d) => { if (a < 0 || c < 0 || b > nx || d > ny) return false; for (let j = c; j < d; j++) for (let i = a; i < b; i++) if (!ic[j * nx + i]) return false; return true; };
    const L = [];
    for (let a = 0; a < nx; a++) for (let b = a + 1; b <= nx; b++) for (let c = 0; c < ny; c++) for (let d = c + 1; d <= ny; d++) {
      if (!dolu(a, b, c, d) || dolu(a - 1, b, c, d) || dolu(a, b + 1, c, d) || dolu(a, b, c - 1, d) || dolu(a, b, c, d + 1)) continue;
      const u = (X[a] + X[b]) / 2, v = (Y[c] + Y[d]) / 2, w = (X[b] - X[a]) / 2, t = (Y[d] - Y[c]) / 2, cx = K.cx + u * K.ux - v * K.uz, cz = K.cz + u * K.uz + v * K.ux;
      L.push(w >= t ? dort(cx, cz, K.ux, K.uz, w, t) : dort(cx, cz, -K.uz, K.ux, t, w));
    }
    return L.length && L.length < 9 ? L : null;
  };
  // delikli çokgenin üçgenleri: [a, b, c] köşe sıraları (yukarıdan bakınca saat yönünün tersine)
  const ucgenle = (hal) => {
    const V = hal.map((h) => { const o = []; for (let i = 0; i < h.length; i += 2) o.push(new THREE.Vector2(h[i], h[i + 1])); return o; }), P = [].concat(...V);
    const F = P.length === 3 ? [[0, 1, 2]] : P.length === 4 ? [[0, 1, 2], [0, 2, 3]] : THREE.ShapeUtils.triangulateShape(V[0], V.slice(1));
    return F.map((f) => { const [a, b, c] = f.map((i) => P[i]); return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0 ? [f[0], f[2], f[1]] : f; });
  };
  // kenarlara en uzak iç nokta: [x, z, uzaklık]
  const enGenis = (hal, K) => {
    const uzak = (x, z) => { if (!icte(hal, x, z)) return -1; let m = 1e9; for (const h of hal) for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) { const dx = h[i] - h[j], dz = h[i + 1] - h[j + 1], t = U.clamp(((x - h[j]) * dx + (z - h[j + 1]) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1); m = Math.min(m, Math.hypot(x - h[j] - dx * t, z - h[j + 1] - dz * t)); } return m; };
    let o = [K.cx, K.cz, uzak(K.cx, K.cz) + 0.5], adim = K.a / 8;
    for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) { const a = K.cx + x * adim, b = K.cz + z * adim, d = uzak(a, b); if (d > o[2]) o = [a, b, d]; }
    for (let k = 0; k < 6; k++, adim /= 2) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = o[0] + x * adim, b = o[1] + z * adim, d = uzak(a, b); if (d > o[2]) o = [a, b, d]; }
    return o;
  };

  /* ---------- kuruluş ---------- */
  UG.yapiKur = async (w, G, say) => {
    say = say || (() => {});
    const M = UG.tex.map, Y = yoreBul(G.lat, G.lon), kent = G.kent, koy = kent < 0.35, kok = new THREE.Group(), L = [];   // L: kütleler (gövde, çatı katı, cumba, minare, kubbe)
    ORTAK.tGur.value = M.noise; ORTAK.tTas.value = M.stone; ORTAK.tSiva.value = M.concrete; ORTAK.tYazi.value = ORTAK.tYazi.value || yaziDoku();
    kok.matrixAutoUpdate = false;
    w.scene.add(kok);
    let kn = 0;
    for (const b of G.yapilar) for (const h of b.hal) kn += h.length / 2;
    const KOD = new Uint8Array(kn + G.yapilar.length * 8 + 256);   // bütün kenarların kodları, art arda
    kn = 0;
    const kutle = (b, hal, yer, y0, y1, p) => {
      const h = hal[0], y = { b, hal, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, yer, y0, y1, p, ko: kn, par: 0, tepe: y1, kat: 1, fh: 3, kir: null, cati: 0, eg: 0, sc: 0, sac: false, st: 0, c: BEYAZ, d: GRI, acik: 3, gizli: false, sade: false, asma: false, ek: null, don: 0, R: 0, yb: 0, yz: yer + SIFIR, h0: b.h, parca: 0, bak: 0, ince: false, cp: false };
      for (let i = 0; i < h.length; i += 2) { y.x0 = Math.min(y.x0, h[i]); y.x1 = Math.max(y.x1, h[i]); y.z0 = Math.min(y.z0, h[i + 1]); y.z1 = Math.max(y.z1, h[i + 1]); }
      for (const q of hal) kn += q.length / 2;
      L.push(y);
      return y;
    };
    // kenarları gez: f(başı x, z, yönü dx, dz, boyu, sırası); dışa bakan yön (dz, −dx)
    const kenar = (y, f) => { let e = y.ko; for (const h of y.hal) for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2, e++) { const dx = h[i] - h[j], dz = h[i + 1] - h[j + 1], l = Math.hypot(dx, dz); if (l > 0.08) f(h[j], h[j + 1], dx / l, dz / l, l, e); } };
    const bolme = (y, l, e) => { const k = KOD[e] & VITRIN ? 2 : 1; return Math.max(1, Math.min(60, Math.round(l / y.acik / k))) * k; };   // duvardaki açıklık sayısı (tam bölünür; dükkân iki açıklık kaplar)
    const balkon = (y, e) => { const s = zar(y.b.ks, 20 + e % 97), per = 2 + ((s * 97) % 3 | 0); return per * 16 + (s * per | 0); };   // kaç açıklıkta bir ve kaçıncıdan başlayarak
    const tavanK = (y, K, x, z) => { const dx = x - K.X, dz = z - K.Z, u = K.A - Math.abs(dx * K.ux + dz * K.uz), v = K.B - Math.abs(dz * K.ux - dx * K.uz); return y.y1 + (Math.max(0, y.cati === 2 ? v : Math.min(u, v)) - y.sc) * y.eg; };
    // kütlenin (x, z) noktasındaki üst yüzeyi
    const tavan = (y, x, z) => { if (!y.kir) return y.y1; let t = -1e9; for (const K of y.kir) t = Math.max(t, tavanK(y, K, x, z)); return t; };
    const donTavan = (y, r) => y.yb + (y.tepe - y.yb) * (y.don === 1 ? Math.sqrt(Math.max(0, 1 - r * r / (y.R * y.R))) : Math.max(0, 1 - r / y.R));   // 1: kubbe, 2: külah

    /* 1) gövdeler: taban, kat sayısı, çatı ve cephe kararı */
    const tasarla = (b, p) => {
      const h = b.hal[0], n = h.length, s = b.ks, a = b.alan, buyuk = a > 1500, kucuk = a < 34, z = (k) => zar(s, k);
      const ince = b.bilinen && a < 110 && b.h >= 12 && b.h > 3.6 * Math.sqrt(a);                       // minare, baca, direk gibi
      const K = kutula(h), doluluk = K ? a / (4 * K.a * K.b) : 0, yuv = n >= 16 && doluluk < 0.87 && K.a < K.b * 1.15;
      let alt = 1e9, ust = -1e9, top = 0, m = 0, kat, H = b.h;
      const yer = (x, z) => { const y = w.heightAt(x, z); if (y < alt) alt = y; if (y > ust) ust = y; top += y; m++; };
      for (let i = 0; i < n; i += 2) { yer(h[i], h[i + 1]); if (b.r > 14) yer((h[i] + h[(i + 2) % n]) / 2, (h[i + 1] + h[(i + 3) % n]) / 2); }
      if (b.r > 30) yer(b.x, b.z);
      top /= m;
      if (!b.bilinen) {
        kat = buyuk ? Math.round(H / 4.1) : a < 35 ? 1 : Math.round((H - 0.4) / 3);
        const sinir = yuv && a < 900 ? 2 : Y.tas < 0.5 ? 99 : a < 280 ? 3 : 5;    // yuvarlak küçük yapı (türbe, köşk) ve eski taş yerleşimdeki ev alçak varsayılır
        if (kat > sinir && !b.tur) { kat = sinir - (z(20) < 0.45); b.h = H = kat * 3.05 + 0.4; }
      }
      else {
        kat = Math.floor(H / 3.66 + 1e-6);                       // haritadaki yükseklik çoğu yerde "kat sayısı × 3,66 m" olarak yazılıdır: gerçek kat yüksekliğine çevir
        if (H > 3 && !b.hb && !ince && Math.ceil(kat * 3.66) === H && kat > 0) b.h = H = kat * (buyuk ? 3.6 : 3.05) + 0.6; else kat = Math.round(H / (buyuk && H < 16 ? 4.2 : 3.1));
      }
      const cami = b.tur === 'cami' && !(a > 9000 || (a > 1500 && b.bilinen && b.h < 6) || a < 40);
      const y = kutle(b, b.hal, top, b.hb > 0 ? top + b.hb : alt - 1.2, Math.max(top + H, ust + 1.6), p);
      y.kat = U.clamp(cami ? Math.round(H / 5.5) : kat, 1, 62); y.asma = b.hb > 0; y.ince = ince;
      // çatı ve cephe
      let pay = kat <= 2 ? Y.ev : kat <= 6 ? Y.apt : Y.apt * 0.2;
      if (kucuk) pay *= 0.45;
      if (cami) { y.st = IBADET; y.c = a > 700 || z(1) < Y.tas ? KUFEKI : sec(BADANA, z(1)); y.d = KURSUN; y.acik = 3.8; pay = a < 190 ? Y.ev * 0.7 : 0; }
      else if (buyuk && kat < 4 && b.hal.length === 1 && (doluluk > 0.8 || a > 4000)) {   // geniş ve basık: atölye, market, spor salonu
        y.st = SANAYI; y.c = sec(SANR, z(1)); y.d = sec(z(2) < 0.7 ? DAM : SACR, z(12)); y.acik = 4.5; pay = 0;
        if (doluluk > 0.86 && z(3) < 0.55 && K.b < 32 && b.hal.length === 1) { y.kir = [K]; y.cati = 2; y.eg = Math.min(0.12, 3 / K.b); y.sac = true; y.d = sec(SACR, z(2)); }
      }
      if (pay && K && z(3) < pay && K.b < 11.5 && b.hal.length === 1) {
        y.kir = doluluk > 0.84 ? [K] : n <= 32 ? dilimle(h, K) : null;
        if (y.kir) { y.cati = y.kir.length === 1 && !cami && z(4) < (kat <= 2 ? 0.34 : 0.12) && K.a > K.b * 1.08 ? 2 : 1; y.eg = Math.min(0.3 + 0.12 * z(5), 3.3 / K.b); y.sac = !cami && z(6) < Y.sac / (Y.sac + pay); y.d = sec(y.sac ? SACR : KIRE, z(10)); }
      }
      if (!cami && y.st !== SANAYI) {
        if (kat <= 3 && !kucuk && z(7) < Math.max(Y.tas * (koy ? 1 : 0.75), b.hal.length > 1 ? 0.6 : 0)) y.st = TAS;   // avlulu alçak yapı: çoğu eski, taş
        else if (kat >= 2 && kat <= 3 && a > 55 && a < 420 && y.cati && z(7) > 1 - Y.ahsap) y.st = AHSAP;
        else if ((kat >= 11 && z(8) < (kat - 7) * 0.08) || (a > 650 && kat >= 5 && z(8) < 0.3)) y.st = CAMLI;
        if (yuv && (H > 2.2 * K.b || !b.bilinen && a < 900)) y.st = TAS;
        y.c = y.st === TAS ? sec(Y.tas > 0.5 ? TASR : TASG, z(9)) : y.st === AHSAP ? sec(BADANA, z(9) * 0.6) : y.st === CAMLI ? sec(SANR, z(9)) : sec(koy || kat === 1 ? BADANA : BOYA, z(9));
        if (!y.kir) y.d = sec(DAM, z(10));
        y.acik = y.st === AHSAP ? 1.65 : y.st === TAS || kat <= 2 ? 3.1 + 0.4 * z(11) : 2.6 + 0.8 * z(11);
      }
      y.sc = y.kir ? (y.st === SANAYI ? 0.25 : y.st === AHSAP ? 0.85 : 0.5) : 0;
      return y;
    };
    say(0.02, 'Binalar yerleştiriliyor');
    for (const b of G.yapilar) { const p = w.parcaAt(b.x, b.z); if (p) tasarla(b, p); if (!(L.length & 7)) await U.nefes(); }

    /* 2) komşuluk ızgarası: hangi hücrede hangi kütleler var (bas: hücrenin başlangıcı, liste: kütle sıraları) */
    const HC = 24, R0 = -(G.yari + 96), HN = Math.ceil(-2 * R0 / HC), PAY = 1.7, hx = (v) => U.clamp(Math.floor((v - R0) / HC), 0, HN - 1);
    let bas, liste;
    const izgara = async () => {
      const gez = async (f) => { for (let k = 0; k < L.length; k++) { const y = L[k]; if (!(k & 511)) await U.nefes(); if (y.gizli) continue; const a = hx(y.x0 - PAY), b = hx(y.x1 + PAY), d = hx(y.z1 + PAY); for (let j = hx(y.z0 - PAY); j <= d; j++) for (let i = a; i <= b; i++) f(j * HN + i, k); } };
      bas = new Int32Array(HN * HN + 1);
      await gez((q) => { bas[q + 1]++; });
      for (let q = 0; q < HN * HN; q++) bas[q + 1] += bas[q];
      liste = new Int32Array(bas[HN * HN]);
      const s = bas.slice();
      await gez((q, k) => { liste[s[q]++] = k; });
    };
    await izgara();
    const govde = L.length;
    // iç içe izler: içteki yapı daha yüksekse kapsayanın üstünden başlar, alçaksa çizilmez; kapsayan yalnız ana hatsa (yüksekliği bilinmiyor, parçaları dolduruyor) o çizilmez
    const ic = [];
    for (let k = 0; k < govde; k++) {
      const y = L[k], b = y.b, q = hx(b.z) * HN + hx(b.x), h = b.hal[0];
      if (!(k & 63)) await U.nefes();
      for (let t = bas[q]; t < bas[q + 1]; t++) {
        const o = liste[t], a = L[o];
        if (a === y || a.b.alan < b.alan || (a.b.alan === b.alan && o > k) || b.x < a.x0 || b.x > a.x1 || b.z < a.z0 || b.z > a.z1) continue;
        let m = 0;
        for (let i = 0; i < h.length; i += 2) if (icte(a.hal, b.x + (h[i] - b.x) * 0.88, b.z + (h[i + 1] - b.z) * 0.88)) m++;
        if (m * 2 < h.length * 0.8) continue;
        ic.push([a, y]);
        if (b.bilinen) a.parca += b.alan;
      }
    }
    for (const [a] of ic) if (!a.b.bilinen && a.parca > a.b.alan * 0.6) { a.gizli = true; if (a.b.tur === 'cami') { a.st = IBADET; for (const [c, y] of ic) if (c === a) y.cp = true; } }
    for (const [a, y] of ic) { if (a.gizli || y.gizli) continue; if (y.y1 <= a.y1 + 0.4) y.gizli = true; else { y.y0 = y.bak ? Math.max(y.y0, a.y1) : a.y1; y.bak = 1; y.asma = false; a.kir = null; a.cati = 0; a.sc = 0; } }

    // sokaklar: 8 m'lik ızgarada 1: sokak, 2: işlek cadde
    const YN = Math.ceil(G.yari / 4) + 2, yolG = new Uint8Array(YN * YN), yi = (v) => U.clamp(Math.floor((v + G.yari) / 8) + 1, 0, YN - 1);
    let sy = 0;
    for (const r of G.yollar) {
      if (!(++sy & 31)) await U.nefes();
      const k = /^(trunk|primary|secondary|tertiary)$/.test(r.sinif) ? 2 : /^(minor|service|pedestrian)$/.test(r.sinif) ? 1 : 0;
      if (!k || r.tunel) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) { const dx = r.p[i + 2] - r.p[i], dz = r.p[i + 3] - r.p[i + 1], n = Math.ceil(Math.hypot(dx, dz) / 5); for (let j = 0; j <= n; j++) yolG[yi(r.p[i + 1] + dz * j / n) * YN + yi(r.p[i] + dx * j / n)] |= k; }
    }
    await U.nefes();
    // (x, z) noktasını örten en yüksek komşunun üst yüksekliği
    const komsu = (x, z, ben) => { let u = -1e9; const q = hx(z) * HN + hx(x); for (let t = bas[q]; t < bas[q + 1]; t++) { const a = L[liste[t]]; if (a === ben || a.gizli || a.y1 <= u || x < a.x0 || x > a.x1 || z < a.z0 || z > a.z1 || a.y0 > ben.yer + 3) continue; if (icte(a.hal, x, z)) u = a.y1; } return u; };
    say(0.12, 'Cepheler seçiliyor');
    for (let k = 0; k < govde; k++) {
      const y = L[k], b = y.b;
      if (!(k & 31)) await U.nefes();
      if (y.gizli) continue;
      const taban = Math.max(y.yer, y.y0) + 2;
      let en = -1, puan = 0;
      kenar(y, (ax, az, dx, dz, l, e) => {
        if (l < 0.7) return;
        const nx = dz, nz = -dx, m = Math.min(5, 2 + (l / 6 | 0));
        let bitik = 0, yakin = 0, p = 0;
        for (let i = 0; i < m; i++) {
          const t = l * (m === 1 ? 0.5 : 0.12 + 0.76 * i / (m - 1)), x = ax + dx * t, z = az + dz * t, u = komsu(x + nx * 0.3, z + nz * 0.3, y);
          if (u >= y.y1 - 0.3) bitik++;
          if (u > taban || komsu(x + nx * 1.1, z + nz * 1.1, y) > taban) yakin++;
        }
        if (bitik === m) { KOD[e] = KAPALI; return; }
        if (yakin >= m * 0.6) { KOD[e] = SAGIR; return; }
        const x = ax + dx * l / 2, z = az + dz * l / 2;
        for (let d = 3; d < 20; d += 4) p |= yolG[yi(z + nz * d) * YN + yi(x + nx * d)];
        if (p) KOD[e] |= ON;
        const v = l * (p & 2 ? 3 : p ? 2 : 1);
        if (v > puan) { puan = v; en = e; }
        if (y.st === 0 || y.st === CAMLI) if (l > 5 && kent > 0.3 && (y.kat > 1 || b.alan < 500) && zar(b.ks, 60 + e % 50) < (p & 2 ? 0.85 : p ? kent * 0.22 : 0)) KOD[e] |= VITRIN;
      });
      // balkon: sokağa bakan yüzler ve en iyi cephe
      if (!y.st && y.kat > 1 && b.alan > 60 && b.alan < 2500 && zar(b.ks, 13) < 0.88) kenar(y, (ax, az, dx, dz, l, e) => { if (l > 4.5 && !(KOD[e] & (KAPALI | SAGIR)) && (e === en || (KOD[e] & ON) || zar(b.ks, 70 + e % 50) < 0.35)) KOD[e] |= BALKONLU; });
      // çatı katı: merdiven ve asansör kulesi
      const K = kutula(b.hal[0]);
      if (!y.kir && K && y.kat > 2 && b.alan > 90 && b.alan < 3000 && y.st !== IBADET && y.st !== SANAYI && !b.hb) {
        const h = halka(K, Math.min(2.1, K.a * 0.4), Math.min(1.6, K.b * 0.4), (zar(b.ks, 14) - 0.5) * K.a * 0.7, (zar(b.ks, 15) - 0.5) * K.b * 0.5);
        if ([0, 2, 4, 6].every((i) => icte(b.hal, h[i], h[i + 1]))) { const c = kutle(b, [h], y.yer, y.y1, y.y1 + (y.kat > 8 ? 3.6 : 2.5), y.p); c.c = y.c; c.sade = true; }
      }
      // cumba: ahşap evde üst katın sokağa çıkması
      if (y.st === AHSAP && en >= 0) kenar(y, (ax, az, dx, dz, l, e) => {
        if (e !== en || l < 5.5) return;
        const N = Math.max(2, Math.round(l * 0.55 / 1.65)), g = N * 1.65 / 2, q = dort(ax + dx * l / 2 + dz * 0.1, az + dz * l / 2 - dx * 0.1, dx, dz, g, 0.55), c = kutle(b, [halka(q, g, 0.55)], y.yer, y.yer + SIFIR + y.fh, y.y1 - 0.68 * y.eg - 0.12, y.p);
        c.st = AHSAP; c.c = y.c; c.acik = 1.65; c.kat = y.kat; c.asma = true; c.bak = 2;
      });
    }

    /* 3) camiler: haritada minare ve kubbe parçaları varsa onlar, yoksa alana göre kubbe düzeni ve minare */
    // minare: kaide, gövde, şerefeler, petek, külah, alem
    const minare = (y, x, z, yer, H, r) => {
      const n = H < 42 ? 1 : H < 68 ? 2 : 3, Y = (t) => yer + H * t;
      Object.assign(y, { don: 2, R: r * 1.15, yb: Y(0.83), tepe: Y(1), gizli: false, y0: Math.min(y.y0, yer - 1.2), x0: x - r * 1.7, x1: x + r * 1.7, z0: z - r * 1.7, z1: z + r * 1.7, mx: x, mz: z });
      y.ek = (O) => {
        const T = SIVA + 48, K = (r0, a, r1, b, n) => O.kusak(x, z, r0, a, r1, b, n || 12, 6.28 * r, a, b);
        O.yer = yer; O.boya(KUFEKI, T);
        O.kutu(x, z, 1, 0, r * 1.35, r * 1.35, yer - 1.2, Y(0.15), 31);
        K(r * 1.4, Y(0.15), r, Y(0.2), 8); K(r, Y(0.2), r * 0.88, Y(0.83));
        for (let i = 0; i < n; i++) {
          const t = [[0.66], [0.52, 0.69], [0.42, 0.57, 0.71]][n - 1][i], s = r * (1.62 - i * 0.07);
          O.boya(KUFEKI, T, 0.9); K(r * 0.95, Y(t) - r * 1.1, s, Y(t));
          O.boya(KUFEKI, T); K(s, Y(t), s, Y(t) + 1.05); O.kusak(x, z, s, Y(t) + 0.05, r * 0.8, Y(t) + 0.05, 12, 4, 0, 1, 1, 1);
        }
        O.boya(KURSUN, SAC + 16); K(r * 1.02, Y(0.83), 0, Y(0.965));
        O.boya(ALTIN, SIVA + 48); O.kusak(x, z, 0.16, Y(0.955), 0.03, Y(1), 5, 1, 0, 1);
      };
    };
    // kasnaklı kubbe: y0 kasnağın altı, yb kubbenin oturduğu yükseklik; t0, t1 verilirse yarım kubbe
    const kubbe = (y, x, z, r, y0, yb, h, t0, t1) => {
      const k = kutle(y.b, [halka(dort(x, z, 1, 0, r, r), r, r)], y.yer, y0, yb, y.p), c = y.c, n = U.clamp(Math.round(r * 2), 10, 28), pen = Math.max(4, Math.round((t1 == null ? 6.28 : 3.14) * r / 2.4)), bw = (t1 == null ? 6.28 : 3.14) * r / pen, kh = yb - y0;
      Object.assign(k, { don: 1, R: r, yb, tepe: yb + h, mx: x, mz: z });
      k.ek = (O) => {
        O.yer = y.yer;
        if (kh > 1.6) { O.boya(c, CEPHE + 16 * IBADET); O.ek(Math.min(255, (bw - 1.4) * 48), Math.min(255, kh * 36), 0, 1); } else O.boya(c, SIVA + 48);
        if (kh > 0.05) O.kusak(x, z, r, y0, r, yb, n, kh > 1.6 ? pen : 6.28 * r, kh > 1.6 ? 0 : y0, kh > 1.6 ? 1 : yb, 0, 0, t0, t1);
        O.boya(KURSUN, SAC + 16); O.kusak(x, z, r * 1.04, yb - 0.02, r * 0.98, yb + 0.12, n, 6.28 * r, 0, 0.3, 0.8, 0.8, t0, t1);
        O.kubbe(x, z, yb + 0.1, r * 0.98, h, n, r > 5 ? 6 : 4, t0, t1);
        if (t1 == null) { O.boya(ALTIN, SIVA + 48); O.kusak(x, z, 0.05 + r * 0.012, yb + h - 0.1, 0.03, yb + h + 0.8 + r * 0.1, 5, 1, 0, 1); }
      };
      return k;
    };
    // ana kubbe ve çevresi; yk: ana kubbenin oturduğu yükseklik
    const kubbeDuzeni = (y, x, z, R, yk, K) => {
      let yt = y.y1;
      const yb = yk - R * 0.3, N = (u, v) => [x + u * K.ux - v * K.uz, z + u * K.uz + v * K.ux];
      if (R < 7.5) return kubbe(y, x, z, R, yt, yk, R * 0.8);
      const kare = (r, a, b) => Object.assign(kutle(y.b, [halka(dort(x, z, K.ux, K.uz, 0, 0), r, r)], y.yer, a, b, y.p), { st: IBADET, c: y.c, d: KURSUN, acik: 3.4, yz: a, kat: Math.max(1, Math.round((b - a) / 5)), kubbe: true });
      if (yb - yt > R * 1.2) { const u = yb - R * 0.85; if ([[1, 1], [-1, 1], [-1, -1], [1, -1]].every(([a, b]) => icte(y.hal, ...N(a * R * 1.6, b * R * 1.6)))) { kare(R * 1.62, yt, u); yt = u; } }   // yüksek camide ara kademe
      kare(R * 1.05, yt, yb);                                      // kubbeyi taşıyan gövde
      kubbe(y, x, z, R, yb, yk, R * 0.8);
      for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const p = N(u * R * 1.03, v * R * 1.03), s = N(u * R * 1.55, v * R * 1.55), r = R * 0.66, t = Math.atan2(v * K.ux + u * K.uz, u * K.ux - v * K.uz);
        if (icte(y.hal, s[0], s[1])) kubbe(y, p[0], p[1], r, yt, Math.max(yt + 0.3, yb - r * 0.68), r * 0.64, t - Math.PI / 2, t + Math.PI / 2);
      }
      for (const [u, v] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        const p = N(u * R * 1.36, v * R * 1.36), q = N(u * R * 0.97, v * R * 0.97), r = R * 0.09;
        if (icte(y.hal, p[0], p[1])) kubbe(y, p[0], p[1], R * 0.29, yt, yt + R * 0.2, R * 0.24);
        kubbe(y, q[0], q[1], r, yb, yb + R * 0.3, r * 1.1);                                                       // ağırlık kuleleri
      }
    };
    for (let k = 0; k < govde; k++) {
      const y = L[k], b = y.b;
      if (y.cp && !y.gizli) { y.st = IBADET; y.c = KUFEKI; y.d = KURSUN; y.kir = null; y.cati = y.sc = 0; y.acik = 3.8; if (!b.hb) y.y1 = y.yer + y.h0; y.kat = U.clamp(Math.round((y.y1 - y.y0) / 5.5), 1, 60); y.yz = Math.max(y.y0, y.yz); }
      if (y.st !== IBADET || b.tur !== 'cami' || y.don) continue;
      const mina = [], kub = [], ox = (m) => (m.x0 + m.x1) / 2, oz = (m) => (m.z0 + m.z1) / 2;
      for (let j = hx(y.z0 - 30); j <= hx(y.z1 + 30); j++) for (let i = hx(y.x0 - 30); i <= hx(y.x1 + 30); i++) for (let t = bas[j * HN + i]; t < bas[j * HN + i + 1]; t++) {
        const m = L[liste[t]], h = m.hal[0], c = m.b;
        if (m === y || m.don || m.bak === 9) continue;
        if (m.ince) { m.bak = 9; mina.push(m); continue; }
        if (h.length < 22 || c.alan > b.alan * 0.5 || c.x < y.x0 || c.x > y.x1 || c.z < y.z0 || c.z > y.z1) continue;
        let uz = 0;
        for (let q = 0; q < h.length; q += 2) uz = Math.max(uz, Math.hypot(h[q] - ox(m), h[q + 1] - oz(m)));
        if (c.alan > 0.84 * Math.PI * uz * uz) { m.bak = 9; kub.push(m); }
      }
      for (const m of mina) minare(m, ox(m), oz(m), m.yer, m.h0, Math.sqrt(m.b.alan / Math.PI) * 0.82);
      kub.sort((p, q) => q.b.alan - p.b.alan);
      const K = kutula(b.hal[0]);
      if (!K) continue;
      let buyuk = !y.gizli && !y.kir;                             // tek gövdeli camide kubbe düzenini kendimiz kurarız
      for (const m of kub) {
        const r = Math.sqrt(m.b.alan / Math.PI), alt = y.gizli ? m.y0 : y.y1, h = Math.min(r * 0.85, Math.max(2, (m.y1 - alt) * 0.95));
        if (kub.some((q) => q !== m && q.y1 > m.y1 + 2 && Math.hypot(ox(q) - ox(m), oz(q) - oz(m)) < r * 0.4)) continue;   // üstünde başka kubbe var: kasnak olarak kalır
        m.gizli = true;
        if (buyuk && r > 6) kubbeDuzeni(y, ox(m), oz(m), r * 0.95, m.b.bilinen ? m.y1 - r * 0.76 : y.y1 + r * 1.1, K);
        else kubbe(y, ox(m), oz(m), r, alt, m.b.bilinen ? m.y1 - h : alt + r * 0.3, m.b.bilinen ? h : r * 0.8);
        buyuk = false;
      }
      if (buyuk) {
        const C = enGenis(b.hal, K), R = C[2] / 1.62 > 7.5 ? Math.min(17, C[2] / 1.62) : Math.min(7.4, C[2] * 0.76);
        if (R > 1.6) kubbeDuzeni(y, C[0], C[1], R, y.y1 + (R < 7.5 ? 0.35 * R + 0.8 : 1.15 * R), K);
      }
      if (!mina.length && b.alan > 60 && !y.gizli) {
        const h = b.hal[0], s = b.ks, n = b.alan < 450 ? 1 : b.alan < 1300 ? 1 + (zar(s, 30) < 0.35) : b.alan < 3000 ? 2 : 4, H = Math.max(17, (13 + 0.95 * Math.sqrt(b.alan)) * (0.92 + 0.16 * zar(s, 31))), r = 0.7 + H * 0.017;
        const kose = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [K.cx + u * K.a * K.ux - v * K.b * K.uz, K.cz + u * K.a * K.uz + v * K.b * K.ux]).sort((p, q) => (p[0] - q[0]) * 0.5 + (p[1] - q[1]) * 0.9);   // önce giriş (kıblenin tersi) köşeleri
        for (let i = 0; i < n; i++) {
          let en = 1e9, vx = 0, vz = 0;
          for (let j = 0; j < h.length; j += 2) { const d = Math.hypot(h[j] - kose[i][0], h[j + 1] - kose[i][1]); if (d < en) { en = d; vx = h[j]; vz = h[j + 1]; } }
          const l = Math.hypot(vx - K.cx, vz - K.cz) || 1;
          minare(kutle(b, [halka(dort(vx, vz, 1, 0, 1, 1), 1, 1)], y.yer, y.y0, y.y1, y.p), vx + (vx - K.cx) / l * r * 0.7, vz + (vz - K.cz) / l * r * 0.7, y.yer, H, r);
        }
      }
      await U.nefes();
    }

    /* 4) son ölçüler: parapet, saçak, en üst nokta */
    for (let k = 0; k < L.length; k++) {
      const y = L[k];
      if (!(k & 63)) await U.nefes();
      if (y.don || y.gizli) continue;
      if (y.kir) {
        y.tepe = y.y1;
        for (const K of y.kir) {
          const s = [y.sc, y.sc, y.sc, y.sc];                      // +u, −u, +v, −v kenarlarındaki saçak: komşuya bitişik yanda yoktur
          if (y.kir.length === 1) kenar(y, (ax, az, dx, dz, l, e) => { if (l > 2 && KOD[e] & (KAPALI | SAGIR)) { const u = dz * K.ux - dx * K.uz, v = -dx * K.ux - dz * K.uz; s[Math.abs(u) > Math.abs(v) ? (u > 0 ? 0 : 1) : v > 0 ? 2 : 3] = 0.03; } });
          const u = (s[0] - s[1]) / 2, v = (s[2] - s[3]) / 2;
          K.X = K.cx + u * K.ux - v * K.uz; K.Z = K.cz + u * K.uz + v * K.ux; K.A = K.a + (s[0] + s[1]) / 2; K.B = K.b + (s[2] + s[3]) / 2;
          y.tepe = Math.max(y.tepe, y.y1 + ((y.cati === 2 ? K.B : Math.min(K.A, K.B)) - y.sc) * y.eg);
        }
      } else {
        y.par = y.bak === 2 || y.kubbe ? 0 : y.sade ? 0.15 : y.st === IBADET ? 0.7 : y.b.alan < 34 ? 0.12 : y.kat < 2 ? 0.3 : 0.5 + 0.45 * zar(y.b.ks, 16);
        y.tepe = y.y1 + y.par;
      }
      y.fh = Math.max(2, (y.y1 - y.yz) / y.kat);
    }
    await izgara();

    /* 5) ağlar */
    const O = new Orgu(16384), tohum = (y) => (y.b.ks * 127) | 0;
    const olcu = (y, bw, bal, yon) => O.ek(U.clamp(Math.round((bw - 1.4) * 48), 0, 255), U.clamp(Math.round(y.fh * 36), 0, 255), bal, y.kat + 64 * yon);
    const merkez = (y, x, z) => O.ek(U.clamp(Math.round(y.b.x - x) + 128, 0, 255), U.clamp(Math.round(y.b.z - z) + 128, 0, 255), Math.min(255, y.b.r * 1.4), 0);
    const duvarlar = (y) => {
      const kar = y.bak ? 1 : 1 - 0.4 * U.smoothstep(0.08, 0.5, y.b.sik), va = (y.y0 - y.yz) / y.fh, yu = y.y1 + y.par, vu = (yu - y.yz) / y.fh, duz = SIVA + (y.st === TAS ? 16 : y.st === IBADET ? 48 : 0);
      kenar(y, (ax, az, dx, dz, l, e) => {
        const kod = KOD[e];
        if (kod & KAPALI) return;
        const N = bolme(y, l, e), bw = l / N, sag = y.sade || l < 1.7 || bw < 1.5 || kod & SAGIR, par = l > 30 ? Math.ceil(l / 24) : 1;
        O.yon(dz, 0, -dx);
        O.boya(y.c, sag ? duz : CEPHE + 16 * (y.st + (kod & VITRIN ? DUKKAN : 0)));
        olcu(y, bw, kod & BALKONLU ? balkon(y, e) : 0, e & 3);
        let q = -1;
        for (let k = 0; k <= par; k++) {
          const t = l * k / par, x = ax + dx * t, z = az + dz * t, g = w.heightAt(x, z), u = sag ? t : N * k / par;
          const a = O.v(x, y.y0, z, u, sag ? y.y0 : va, y.y0 - g, kar), b = O.v(x, yu, z, u, sag ? yu : vu, yu - g);
          if (q >= 0) O.dort(q, q + 1, b, a);
          q = a;
        }
      });
    };
    const levhaKat = (y, h, alt) => {                              // düz çatı ya da asılı kütlenin altı
      const n0 = O.n;
      O.yon(0, alt ? -1 : 1, 0); O.boya(alt ? y.c : y.d, alt ? SIVA : DUZ, alt ? 0.75 : 1);
      for (const q of y.hal) for (let i = 0; i < q.length; i += 2) { merkez(y, q[i], q[i + 1]); O.v(q[i], h, q[i + 1], q[i] - y.b.x, q[i + 1] - y.b.z); }
      for (const f of ucgenle(y.hal)) O.uc(n0 + f[0], n0 + f[alt ? 2 : 1], n0 + f[alt ? 1 : 2]);
    };
    // kırma (1) ya da beşik (2) çatı
    const egikCati = (y, K) => {
      const eg = y.eg, ye = y.y1 - y.sc * eg, bes = y.cati === 2, A = K.A, B = K.B, H = bes ? B : Math.min(A, B), r = bes ? A : Math.max(0, A - B), t = bes ? 0 : Math.max(0, B - A), l = Math.hypot(1, eg), ym = ye + H * eg, vm = H * l, T = y.sac ? SAC : KIREMIT;
      const kos = (u, yy, v, tu, tv) => { const x = K.X + u * K.ux - v * K.uz, z = K.Z + u * K.uz + v * K.ux; merkez(y, x, z); return O.v(x, yy, z, tu, tv); };
      for (const s of [1, -1]) {
        O.boya(y.d, T); O.yon(-K.uz * s * eg / l, 1 / l, K.ux * s * eg / l);                                       // uzun yüzler
        const a = kos(-A * s, ye, B * s, -A, 0), b = kos(A * s, ye, B * s, A, 0), c = kos(r * s, ym, t * s, r, vm), d = kos(-r * s, ym, t * s, -r, vm);
        O.uc(a, b, c); if (r > 0.02) O.uc(a, c, d);
        O.yon(K.ux * s * eg / l, 1 / l, K.uz * s * eg / l);
        if (!bes) {                                                // kısa yüzler
          const e = kos(A * s, ye, B * s, -B, 0), f = kos(A * s, ye, -B * s, B, 0), g = kos(r * s, ym, -t * s, t, vm), h = kos(r * s, ym, t * s, -t, vm);
          O.uc(e, f, g); if (t > 0.02) O.uc(e, g, h);
        } else {                                                   // kalkan duvarı
          O.boya(y.c, SIVA + (y.st === TAS ? 16 : 0)); O.yon(K.ux * s, 0, K.uz * s);
          const n = (v) => { const x = K.cx + K.a * s * K.ux - v * K.uz, z = K.cz + K.a * s * K.uz + v * K.ux; return O.v(x, tavanK(y, K, x, z) - 0.03, z, v, y.y1); };
          const p = n(K.b * s), q = n(-K.b * s), m = n((K.Z - K.cz) * K.ux - (K.X - K.cx) * K.uz);
          O.uc(p, q, m);
        }
      }
    };
    const PX = new Map(w.parcalar.map((p) => [p, []])), parcalar = [], hucreler = [];
    for (const y of L) if (!y.gizli) PX.get(y.p).push(y);
    let bit = 0;
    for (const p of w.parcalar) {
      const P = PX.get(p);
      if (!P.length) continue;
      const malz = malzeme(p, w.quality === 'dusuk');
      // 8 × 8 hücreyi iç içe dörtlük sırasıyla gez: ağ bölünürse her parça derli toplu kalır (kırpma ve gölge ucuzlar)
      const dortluk = (y) => { const i = (y.b.x - p.x0) / p.boy * 8 & 7, j = (y.b.z - p.z0) / p.boy * 8 & 7; let k = 0; for (let q = 0; q < 3; q++) k |= (i >> q & 1) << 2 * q | (j >> q & 1) << 2 * q + 1; return k; };
      P.sort((a, b) => dortluk(a) - dortluk(b));
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const y of P) { x0 = Math.min(x0, y.x0); x1 = Math.max(x1, y.x1); z0 = Math.min(z0, y.z0); z1 = Math.max(z1, y.z1); y0 = Math.min(y0, y.y0); y1 = Math.max(y1, y.tepe); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, adim = (Math.max(x1 - x0, y1 - y0, z1 - z0) / 2 + 3) / 32000, H = [];
      const bas_ = () => O.basla(cx, cy, cz, adim), ufak = [];
      const son = async () => {                                    // küçük yapılar dizinin sonuna konur: uzakta çizilmezler
        const az = O.m;
        for (const y of ufak) { kur(y); if (!(++bit & 15)) await U.nefes(); }
        ufak.length = 0;
        if (!O.m) return;
        const m = O.ag(malz), k = m.geometry.boundingSphere;
        kok.add(m); parcalar.push({ p, m, x: cx + k.center.x * adim, z: cz + k.center.z * adim, r: k.radius * adim, az });
      };
      const kur = (y) => {
        O.s = tohum(y); O.yer = y.yer;
        if (y.ek) y.ek(O);
        if (!y.don) { duvarlar(y); if (y.asma) levhaKat(y, y.y0, true); if (y.kir) for (const K of y.kir) egikCati(y, K); else levhaKat(y, y.y1); }
      };
      bas_();
      for (const y of P) {
        if (O.n + ufak.length * 26 > 20000) { await son(); bas_(); }
        if (y.b.alan < 45 && y.kat < 2 && !y.don && !y.bak) ufak.push(y); else kur(y);
        const i = U.clamp((y.b.x - p.x0) / p.boy * 4 | 0, 0, 3), j = U.clamp((y.b.z - p.z0) / p.boy * 4 | 0, 0, 3);
        (H[j * 4 + i] = H[j * 4 + i] || []).push(y);
        if (!(++bit & 15)) { await U.nefes(); if (!(bit & 255)) say(0.2 + 0.7 * bit / L.length, 'Binalar kuruluyor'); }
      }
      await son();
      H.forEach((q, i) => hucreler.push({ x: p.x0 + ((i & 3) + 0.5) * p.boy / 4, z: p.z0 + ((i >> 2) + 0.5) * p.boy / 4, r: p.boy / 8, L: q, malz, m: null, g: null }));
    }

    /* 6) yakın ayrıntılar: parapet içi, balkon, klima, çanak, tente, saçak altı, mahya, baca, güneş paneli, su deposu, temas gölgesi */
    const temas = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const canak = (O, x, y, z, r) => {                             // güneydoğuya, göğe bakan çanak
      const a = [0.30, 0.62, 0.72], b = [0.92, 0, -0.383], c = [-0.238, 0.778, -0.57];
      for (const s of [1, -1]) {
        O.boya(BEYAZ, SIVA, s > 0 ? 1 : 0.7); O.yon(a[0] * s, a[1] * s, a[2] * s);
        const m = O.v(x - a[0] * 0.08, y - a[1] * 0.08, z - a[2] * 0.08, 0, 0);
        for (let i = 0; i <= 8; i++) { const t = i * Math.PI / 4 * s, p = Math.cos(t) * r, q = Math.sin(t) * r, k = O.v(x + b[0] * p + c[0] * q, y + b[1] * p + c[1] * q, z + b[2] * p + c[2] * q, p, q); if (i) O.uc(m, k - 1, k); }
      }
    };
    const klima = (O, x, z, y, dx, dz) => { O.boya(BEYAZ, SIVA, 0.93); O.kutu(x, z, dx, dz, 0.4, 0.17, y, y + 0.56, 51); O.boya(BEYAZ, SIVA + 64); O.kutu(x, z, dx, dz, 0.4, 0.17, y, y + 0.56, 8); };
    const ayrintila = (y, O, E) => {
      if (y.don) return;
      const b = y.b, z = (k) => zar(b.ks, k), t = tohum(y) / 127, f = (v) => v - Math.floor(v), s1 = f(t * 7.31 + 0.13), s2 = f(t * 17.9 + 0.37), s3 = f(t * 43.7 + 0.71), duz = SIVA + (y.st === TAS || y.st === IBADET ? 16 : 0);
      const ik = s3 < 0.3 ? [0.81, 0.71, 0.63] : s3 < 0.55 ? [0.79, 0.8, 0.82] : s3 < 0.8 ? [0.95, 0.95, 0.95] : [0.93, 0.86, 0.76], ikinci = s1 > 0.35 || s2 < 0.5 ? y.c.map((c, i) => c * ik[i]) : y.c, sicak = Y.panel > 0.5 ? 0.13 : 0.04;
      O.s = tohum(y); O.yer = y.yer;
      kenar(y, (ax, az, dx, dz, l, e) => {
        const kod = KOD[e], nx = dz, nz = -dx, bx = ax + dx * l, bz = az + dz * l, N = bolme(y, l, e), bw = l / N;
        if (kod & KAPALI) return;
        if (y.par > 0.05) {
          const k = 0.18, u = y.y1 + y.par, px = nx * k, pz = nz * k;
          O.boya(y.c, duz, 0.94); O.levha(ax - px, y.y1, az - pz, bx - px, y.y1, bz - pz, bx - px, u, bz - pz, ax - px, u, az - pz, 0.75, 1);
          O.boya(GRI, SIVA); O.levha(ax - px, u, az - pz, bx - px, u, bz - pz, bx + nx * 0.03, u, bz + nz * 0.03, ax + nx * 0.03, u, az + nz * 0.03);
        }
        if (!y.asma && y.y0 < y.yer) {                             // duvarın dibinde yere düşen yumuşak karartma
          const m = Math.max(1, Math.ceil(l / 7)), g = 1.15;
          for (let i = 0; i <= m; i++) {
            const s = l * i / m, x = ax + dx * s, q = az + dz * s, uc = i === 0 ? -0.6 : i === m ? 0.6 : 0, n = E.p.length / 3, x2 = x + nx * g + dx * uc, q2 = q + nz * g + dz * uc;
            E.p.push(x, w.heightAt(x, q) + 0.04, q, x2, w.heightAt(x2, q2) + 0.04, q2); E.a.push(0, 0, 0, 150, 0, 0, 0, 0);
            if (i) E.i.push(n - 2, n - 1, n + 1, n - 2, n + 1, n);
          }
        }
        if (kod & SAGIR || y.sade || y.st === SANAYI || y.st === IBADET || l < 1.7) return;
        const bk = kod & BALKONLU ? balkon(y, e) : 0, per = bk >> 4, off = bk & 15;
        for (let i = 0; i < N; i++) {
          const m = (i + 0.5) * bw, x = ax + dx * m, q = az + dz * m, yer = w.heightAt(x, q), bal = per && (i - off + per * 8) % per === 0;
          for (let k = 0; k < y.kat; k++) {
            const yk = y.yz + k * y.fh, r = zar(b.ks + e * 0.013, i * 31 + k * 7);
            if (yk - yer < 1.8) continue;
            if (bal) {
              const cx = x + nx * BALKON / 2, cz = q + nz * BALKON / 2, a = bw / 2 - 0.08, h = BALKON / 2, demir = s2 >= 0.5;
              O.boya(demir ? BEYAZ : ikinci, SIVA, 0.92); O.kutu(cx, cz, dx, dz, a, h, yk - 0.16, demir ? yk : yk + 0.95, 43);
              O.boya(GRI, SIVA, 0.85); O.kutu(cx, cz, dx, dz, a, h, yk - 0.16, yk, 16);
              if (demir) { O.boya(s3 < 0.5 ? BEYAZ : KOYU, SIVA + 32); O.kutu(cx, cz, dx, dz, a, h, yk, yk + 1, 11); }
              O.boya(demir ? (s3 < 0.5 ? BEYAZ : KOYU) : ikinci, demir ? SIVA + 32 : SIVA, 0.85); O.levha(cx - dx * a + nx * (h - 0.09), yk, cz - dz * a + nz * (h - 0.09), cx + dx * a + nx * (h - 0.09), yk, cz + dz * a + nz * (h - 0.09), cx + dx * a + nx * (h - 0.09), yk + 0.95, cz + dz * a + nz * (h - 0.09), cx - dx * a + nx * (h - 0.09), yk + 0.95, cz - dz * a + nz * (h - 0.09));
              if (!demir) { O.boya(GRI, SIVA); O.kutu(cx + nx * (h - 0.045), cz + nz * (h - 0.045), dx, dz, a, 0.045, yk, yk + 0.95, 16); }
              if (r > 0.93) canak(O, cx + dx * a * 0.6 + nx * h, yk + 1.25, cz + dz * a * 0.6 + nz * h, 0.36);
              else if (r < sicak * 1.6) klima(O, cx - dx * a * 0.6 - nx * 0.35, cz - dz * a * 0.6 - nz * 0.35, yk + 0.02, dx, dz);
            } else if (r < sicak && y.st === 0) {                  // klima dış ünitesi
              const u = bw * 0.5 - 0.42;
              klima(O, x + dx * u + nx * 0.2, q + dz * u + nz * 0.2, yk + 0.12, dx, dz);
            }
          }
        }
        if (kod & VITRIN && Math.abs(w.heightAt((ax + bx) / 2, (az + bz) / 2) - y.yer) < 0.9) for (let j = 0; j < N / 2; j++) {   // dükkân tentesi
          const u0 = 2 * j * bw + 0.1, u1 = u0 + 2 * bw - 0.2, h = y.yz + 2.42, r = zar(b.ks, 200 + j * 3 + e % 40);
          if (r > 0.42) continue;
          const X = (u, d) => ax + dx * u + nx * d, Z = (u, d) => az + dz * u + nz * d;
          O.boya(sec(TENTE, r / 0.42), SIVA);
          O.levha(X(u1, 1.25), h - 0.05, Z(u1, 1.25), X(u0, 1.25), h - 0.05, Z(u0, 1.25), X(u0, 0.02), h + 0.5, Z(u0, 0.02), X(u1, 0.02), h + 0.5, Z(u1, 0.02));
          O.levha(X(u0, 1.25), h - 0.05, Z(u0, 1.25), X(u1, 1.25), h - 0.05, Z(u1, 1.25), X(u1, 0.02), h + 0.5, Z(u1, 0.02), X(u0, 0.02), h + 0.5, Z(u0, 0.02), 0.6, 0.5);
          O.levha(X(u1, 1.25), h - 0.25, Z(u1, 1.25), X(u0, 1.25), h - 0.25, Z(u0, 1.25), X(u0, 1.25), h - 0.05, Z(u0, 1.25), X(u1, 1.25), h - 0.05, Z(u1, 1.25));
        }
      });
      if (y.kir) {
        const ye = y.y1 - y.sc * y.eg, ko = renk(0x6b4a34);
        for (const K of y.kir) {
          const X = (u, v) => K.X + u * K.ux - v * K.uz, Z = (u, v) => K.Z + u * K.uz + v * K.ux, A = K.A, B = K.B, bes = y.cati === 2, H = bes ? B : Math.min(A, B), r = bes ? A : Math.max(0, A - B), q = bes ? 0 : Math.max(0, B - A), ym = ye + H * y.eg;
          const alin = (u0, v0, h0, u1, v1, h1) => O.levha(X(u0, v0), h0 - 0.17, Z(u0, v0), X(u1, v1), h1 - 0.17, Z(u1, v1), X(u1, v1), h1 + 0.02, Z(u1, v1), X(u0, v0), h0 + 0.02, Z(u0, v0));
          O.boya(y.st === SANAYI ? GRI : ko, SIVA);
          alin(-A, B, ye, A, B, ye); alin(A, -B, ye, -A, -B, ye);
          if (bes) { alin(A, B, ye, A, 0, ym); alin(A, 0, ym, A, -B, ye); alin(-A, -B, ye, -A, 0, ym); alin(-A, 0, ym, -A, B, ye); } else { alin(A, B, ye, A, -B, ye); alin(-A, -B, ye, -A, B, ye); }
          O.boya(y.st === AHSAP ? ko : BEYAZ, SIVA, 0.62);         // saçak altı
          const ic = Math.max(0.2, y.sc + 0.12), i0 = bes ? 0 : ic, P = (u, v) => [X(u, v), ye - 0.15 + y.eg * (bes ? B - Math.abs(v) : Math.min(A - Math.abs(u), B - Math.abs(v))), Z(u, v)];
          for (const s of [1, -1]) {
            const a = A * s, b_ = B * s, c = ic * s, alt = (u0, v0, u1, v1, u2, v2, u3, v3) => O.levha(...P(u0, v0), ...P(u1, v1), ...P(u2, v2), ...P(u3, v3), 1, 0.7);
            alt(a, b_, -a, b_, -a + i0 * s, b_ - c, a - i0 * s, b_ - c);
            if (bes) { alt(a, 0, a, b_ - c, a - c, b_ - c, a - c, 0); alt(a, c - b_, a, 0, a - c, 0, a - c, c - b_); } else alt(a, -b_, a, b_, a - c, b_ - c, a - c, c - b_);
          }
          if (!y.sac) {                                            // mahya kiremitleri
            O.boya(y.d, SIVA, 0.92);
            const sirt = (u0, v0, h0, u1, v1, h1) => { const l = Math.hypot(u1 - u0, v1 - v0); if (l < 0.3) return; const p = -(v1 - v0) / l * 0.15, k = (u1 - u0) / l * 0.15; for (const s of [1, -1]) { const a = [X(u0 + p * s, v0 + k * s), h0, Z(u0 + p * s, v0 + k * s)], b = [X(u1 + p * s, v1 + k * s), h1, Z(u1 + p * s, v1 + k * s)], c = [X(u1, v1), h1 + 0.1, Z(u1, v1)], d = [X(u0, v0), h0 + 0.1, Z(u0, v0)]; if (s > 0) O.levha(...a, ...b, ...c, ...d); else O.levha(...b, ...a, ...d, ...c); } };
            sirt(-r, -q, ym, r, q, ym);
            if (!bes) for (const i of [1, -1]) for (const j of [1, -1]) sirt(A * i, B * j, ye, r * i, q * j, ym);
          }
          if (y.kat < 4 && y.st !== SANAYI && y.st !== IBADET) for (let i = 0; i < 1 + (z(18) < 0.4); i++) {   // baca
            const u = (z(40 + i) - 0.5) * 1.3 * A, v = (z(44 + i) - 0.5) * B, h = tavanK(y, K, X(u, v), Z(u, v));
            O.boya(z(46) < 0.5 ? KIRE[3] : y.c, SIVA); O.kutu(X(u, v), Z(u, v), K.ux, K.uz, 0.28, 0.24, h - 0.3, h + 1.15, 15);
            O.boya(GRI, SIVA); O.kutu(X(u, v), Z(u, v), K.ux, K.uz, 0.36, 0.32, h + 1.15, h + 1.27, 63);
          }
        }
        return;
      }
      if (y.bak === 2 || y.kubbe || y.st === IBADET) return;
      const K = kutula(y.hal[0]);
      if (!K) return;
      if (y.sade) { O.boya(GRI, SIVA); O.kutu(K.cx, K.cz, K.ux, K.uz, K.a + 0.18, K.b + 0.18, y.tepe - 0.02, y.tepe + 0.14, 63); return; }
      // çatı üstü eşyaları: rastgele, ama hep aynı yerde; kenardan ve çatı katından uzak
      const kule = kuleler.get(b), bos = (x, q, p) => { for (const [i, j] of [[p, 0], [-p, 0], [0, p], [0, -p]]) if (!icte(y.hal, x + i, q + j)) return false; return !kule || Math.hypot(x - kule.x, q - kule.z) > kule.r + p; };
      const koy_ = (k, p, fn) => { for (let d = 0; d < 3; d++) { const u = (z(k + d * 19) * 2 - 1) * (K.a - p), v = (z(k + 7 + d * 19) * 2 - 1) * (K.b - p), x = K.cx + u * K.ux - v * K.uz, q = K.cz + u * K.uz + v * K.ux; if (bos(x, q, p)) { fn(x, q); return; } } };
      const h = y.y1;
      if (y.st === SANAYI) {
        for (let i = 0; i < Math.min(9, b.alan / 700); i++) koy_(300 + i * 57, 2.2, (x, q) => { O.boya(SANR[(i * 3) % 6], SIVA); O.kutu(x, q, K.ux, K.uz, 1.1 + z(301 + i), 0.9, h + 0.15, h + 1.5 + z(302 + i) * 0.6, 31); O.boya(KOYU, SIVA); O.kutu(x, q, K.ux, K.uz, 0.5, 0.5, h + 1.5, h + 2.25, 31); });
        return;
      }
      if (b.alan < 45 || y.st === CAMLI && y.kat > 12) return;
      if (z(17) < Y.panel) {                                       // güneş enerjili su ısıtıcıları: güneye bakan paneller, arkada yatay depo
        const n = U.clamp(Math.round(b.alan / 45 * (0.4 + 0.6 * z(19))), 1, 12), m = Math.max(1, Math.round(Math.sqrt(n * 1.6)));
        koy_(320, 2, (x0, q0) => {
          for (let i = 0, k = 0; k < n && i < n * 4; i++) {
            const x = x0 + ((i % m) - (m >> 1)) * 2.7, q = q0 + ((i / m | 0) - (n / m >> 1)) * 2.8;
            if (!bos(x, q, 1.35)) continue;
            k++;
            O.boya(PANEL, CAM); O.levha(x - 0.95, h + 0.25, q + 0.7, x + 0.95, h + 0.25, q + 0.7, x + 0.95, h + 1.35, q - 0.55, x - 0.95, h + 1.35, q - 0.55);
            O.boya(GRI, SIVA, 0.8); O.levha(x + 0.95, h + 0.22, q + 0.68, x - 0.95, h + 0.22, q + 0.68, x - 0.95, h + 1.32, q - 0.57, x + 0.95, h + 1.32, q - 0.57);
            for (const s of [-0.8, 0.8]) O.kutu(x + s, q - 0.62, 1, 0, 0.03, 0.03, h, h + 1.4, 15);
            O.boya(BEYAZ, SIVA);
            for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3, c = a + Math.PI / 3, p = (g, s) => [x + s, h + 1.62 + Math.sin(g) * 0.27, q - 0.68 - Math.cos(g) * 0.27]; O.levha(...p(a, 0.9), ...p(a, -0.9), ...p(c, -0.9), ...p(c, 0.9)); }
          }
        });
      }
      for (let i = 0; i < 1 + (b.alan > 250) + (z(21) < 0.4); i++) koy_(330 + i * 41, 1.1, (x, q) => {   // baca, su deposu, çanak
        const r = z(350 + i);
        if (r < 0.4) { O.boya(y.c, SIVA, 0.9); O.kutu(x, q, K.ux, K.uz, 0.5, 0.26, h, h + 1.35, 15); O.boya(GRI, SIVA); O.kutu(x, q, K.ux, K.uz, 0.58, 0.34, h + 1.35, h + 1.46, 63); }
        else if (r < 0.75) { O.boya(r < 0.6 ? BEYAZ : PANEL, SIVA, 1.1); O.kusak(x, q, 0.55, h + 0.2, 0.55, h + 1.4, 8, 3.4, 0, 1.2); O.kusak(x, q, 0.55, h + 1.4, 0.12, h + 1.58, 8, 3.4, 0, 0.4); }
        else canak(O, x, h + 0.75, q, 0.45);
      });
    };
    const kuleler = new Map();
    for (const y of L) if (y.sade) kuleler.set(y.b, { x: (y.x0 + y.x1) / 2, z: (y.z0 + y.z1) / 2, r: Math.hypot(y.x1 - y.x0, y.z1 - y.z0) / 2 });
    const O2 = new Orgu(16384), E = { p: [], a: [], i: [] };
    let is = null, sira = 0;                                       // kurulmakta olan hücre
    const isle = () => {                                           // hücrenin bir binasını kurar; bitince ağı ekler
      if (!sira) { const y = is.L[0]; O2.basla(is.x, y.yer + 20, is.z, 1 / 160); E.p.length = E.a.length = E.i.length = 0; }
      if (sira < is.L.length && O2.n < 60000) { ayrintila(is.L[sira++], O2, E); return; }
      is.m = O2.m ? O2.ag(is.malz) : new THREE.Object3D();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(E.p), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(E.a), 4, true)); g.setIndex(E.i);
      is.g = new THREE.Mesh(g, temas); is.g.matrixAutoUpdate = false;
      kok.add(is.m, is.g);
      is = null; sira = 0;
    };
    const sok = (h) => { for (const k of ['m', 'g']) { if (h[k].geometry) h[k].geometry.dispose(); kok.remove(h[k]); h[k] = null; } };
    const uzaklik = (h, x, z) => Math.hypot(Math.max(0, Math.abs(h.x - x) - h.r), Math.max(0, Math.abs(h.z - z) - h.r));
    const guncelle = (dt, kam, sure) => {
      const x = kam.position.x, z = kam.position.z, R = YARICAP[w.quality], N = YAKIN[w.quality], gol = golgeKaresi() < 130;
      for (const c of parcalar) {
        const d = Math.hypot(c.x - x, c.z - z) - c.r;
        c.m.visible = d < R; c.m.geometry.drawRange.count = d < R * 0.4 ? Infinity : c.az;
        const im = c.p.uydu.value;
        if (im && im.image) c.m.material.userData.pk.value.w = im.image.width / c.p.boy;
      }
      let en = N, sec_ = null;
      for (const h of hucreler) {
        const d = uzaklik(h, x, z);
        if (h.m) { if (d > N * 1.6) sok(h); else { h.m.visible = h.g.visible = d < N * 1.1; h.m.castShadow = gol; } } else if (d < en && h !== is) { en = d; sec_ = h; }
      }
      if (!is && sec_) { is = sec_; sira = 0; }
      const t = performance.now();
      while (is && performance.now() - t < (sure || 2)) isle();
      return !!(is || sec_);
    };

    /* 7) uzak gölge: tepeden bakan 2,5 m'lik ızgarada her noktanın hangi yüksekliğe kadar gölgede kaldığı; güneşe göre bir kez süpürülür */
    let bitti = false, gunduz = false, mesgul = false, dilim = 0;
    const istek = new THREE.Vector3(), yapilan = new THREE.Vector3(), yon = new THREE.Vector3();
    const kare = () => performance.now() - dilim < 3 ? null : new Promise((r) => requestAnimationFrame(() => { dilim = performance.now(); r(); }));
    const golgele = async (dir) => {
      const yat = Math.hypot(dir.x, dir.z), bekle = yapilan.lengthSq() ? kare : U.nefes;                  // ilk hesap kuruluşun hemen ardında, sonrakiler uçarken
      if (dir.y < 0.05 || yat < 0.05) return false;
      const boy = 2 * (G.yari + 64), n = Math.min(2048, Math.ceil(boy / 2.5)), a = boy / n, x0 = -boy / 2, B = new Float32Array(n * n), D = new Uint8Array(n * n), kes = [];
      for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) B[j * n + i] = w.heightAt(x0 + (i + 0.5) * a, x0 + (j + 0.5) * a); if (!(j & 7)) { await bekle(); if (bitti) return false; } }
      const T = B.slice();
      for (let k = 0; k < L.length; k++) {                          // çatı yükseklikleri
        const y = L[k];
        if (y.gizli) continue;
        if (!(k & 127)) { await bekle(); if (bitti) return false; }
        const ust = y.kir ? (y.y1 + y.tepe) / 2 : y.y1;
        for (let j = Math.max(0, Math.ceil((y.z0 - x0) / a - 0.5)), j1 = Math.min(n - 1, (y.z1 - x0) / a - 0.5); j <= j1; j++) {
          const zz = x0 + (j + 0.5) * a;
          kes.length = 0;
          if (y.don) { const d = y.R * y.R - (zz - y.mz) * (zz - y.mz); if (d > 0) kes.push(y.mx - Math.sqrt(d), y.mx + Math.sqrt(d)); } else for (const h of y.hal) for (let i = 0, m = h.length, q = m - 2; i < m; q = i, i += 2) if ((h[q + 1] > zz) !== (h[i + 1] > zz)) kes.push(h[q] + (h[i] - h[q]) * (zz - h[q + 1]) / (h[i + 1] - h[q + 1]));
          kes.sort((p, q) => p - q);
          for (let c = 0; c + 1 < kes.length; c += 2) for (let i = Math.max(0, Math.ceil((kes[c] - x0) / a - 0.5)), i1 = Math.min(n - 1, (kes[c + 1] - x0) / a - 0.5); i <= i1; i++) { const u = y.don ? donTavan(y, Math.hypot(x0 + (i + 0.5) * a - y.mx, zz - y.mz)) : ust; if (u > B[j * n + i]) B[j * n + i] = u; }
        }
      }
      // güneşten uzağa doğru süpür: gölge sınırı her adımda güneşin eğimi kadar alçalır
      const dx = dir.x / yat, dz = dir.z / yat, yx = Math.abs(dx) >= Math.abs(dz), ana = yx ? dx : dz, yan = (yx ? dz : dx) / Math.abs(ana), s = Math.sign(ana), dus = a / Math.abs(ana) * dir.y / yat, A1 = yx ? 1 : n, A2 = yx ? n : 1;
      for (let i = s > 0 ? n - 2 : 1; i >= 0 && i < n; i -= s) {
        for (let j = 0; j < n; j++) {
          let q = j + yan;
          if (q < 0) q = 0; else if (q > n - 1.001) q = n - 1.001;
          const j0 = q | 0, f = q - j0, o = (i + s) * A1 + j0 * A2, k = i * A1 + j * A2, g = B[o] * (1 - f) + B[o + A2] * f - dus;
          D[k] = Math.max(0, Math.min(255, (g - T[k]) * 4));
          if (g > B[k]) B[k] = g;
        }
        if (!(i & 15)) { await bekle(); if (bitti) return false; }
      }
      if (GOLGE.tGol.value) GOLGE.tGol.value.dispose();
      const t = GOLGE.tGol.value = new THREE.DataTexture(D, n, n, THREE.LuminanceFormat);
      t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
      GOLGE.uGol.value.set(x0, x0, 1 / boy, 0);
      return true;
    };
    const golgeBak = async () => {
      const ac = () => { GOLGE.uGol.value.w = gunduz && GOLGE.tGol.value && yapilan.dot(istek) > 0.99 ? 1 : 0; };    // güneş az kaydıysa eskisi yenisi bitene kadar kalır
      ac();
      if (mesgul) return;
      mesgul = true;
      while (!bitti && gunduz && yapilan.dot(istek) < 0.9997) { const d = istek.clone(); await golgele(d); yapilan.copy(d); if (!bitti) ac(); }
      mesgul = false;
    };
    // gölge haritasının o anda kapladığı kare
    const golgeKaresi = () => {
      const s = w.sun, t = s.target.position, X = GOLGE.uGx.value, R = s.castShadow && w.renderer.shadowMap.enabled ? s.shadow.camera.right : 0;
      yon.copy(s.position).sub(t).normalize(); X.set(yon.z, 0, -yon.x).normalize();
      GOLGE.uGm.value.set(t.dot(X), t.dot(GOLGE.uGy.value.crossVectors(yon, X)), R > 0 ? 1 / R : 1e6);
      return R;
    };

    /* 8) çarpışma: çokgen prizma (yuvarlatılmış kenar), parapet, saçak, balkon, kubbe, minare */
    let cD = 0, cX = 0, cY = 0, cZ = 0;
    const al = (d, x, y, z) => { if (d > cD) { cD = d; cX = x; cY = y; cZ = z; } };
    // en yakın noktadan uzaklık vektörü (dışarıdaysak)
    const alVek = (r, x, y, z) => { const m = Math.sqrt(x * x + y * y + z * z); if (m < r && m > 1e-5) al(r - m, x / m, y / m, z / m); };
    const donCarp = (y, px, py, pz, r) => {
      const dx = px - y.mx, dz = pz - y.mz, q = Math.sqrt(dx * dx + dz * dz) || 1e-6, H = y.tepe - y.yb;
      if (py < y.yb) { if (q < y.R + r) al(y.R + r - q, dx / q, 0, dz / q); return; }
      let ny, nr, d;
      if (y.don === 1) { nr = q / (y.R * y.R); ny = (py - y.yb) / (H * H); d = (Math.sqrt(q * nr + (py - y.yb) * ny) - 1) * Math.min(y.R, H); } else { nr = H; ny = y.R; d = (q - y.R * (1 - (py - y.yb) / H)) * H / Math.hypot(H, y.R); }
      const l = Math.hypot(nr, ny);
      if (d < r) al(r - d, dx / q * nr / l, ny / l, dz / q * nr / l);
    };
    const carp = (px, py, pz, r, out) => {
      const c = hx(pz) * HN + hx(px);
      cD = 0;
      for (let t = bas[c]; t < bas[c + 1]; t++) {
        const y = L[liste[t]];
        if (py + r < y.y0 - 0.2 || py - r > y.tepe || px + r + 1.3 < y.x0 || px - r - 1.3 > y.x1 || pz + r + 1.3 < y.z0 || pz - r - 1.3 > y.z1) continue;
        if (y.don) { donCarp(y, px, py, pz, r); continue; }
        // en yakın kenar ve içeride mi
        let ici = false, d2 = 1e18, qx = 0, qz = 0, ex = 0, ez = 0, ee = 0, le = 1, et = 0, e = y.ko;
        for (let a = 0; a < y.hal.length; a++) {
          const h = y.hal[a];
          for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2, e++) {
            const ax = h[j], az = h[j + 1], dx = h[i] - ax, dz = h[i + 1] - az, ll = dx * dx + dz * dz;
            if ((az > pz) !== (h[i + 1] > pz) && px < dx * (pz - az) / dz + ax) ici = !ici;
            if (ll < 1e-6) continue;
            let s = ((px - ax) * dx + (pz - az) * dz) / ll;
            s = s < 0 ? 0 : s > 1 ? 1 : s;
            const x = ax + dx * s, z = az + dz * s, d = (px - x) * (px - x) + (pz - z) * (pz - z);
            if (d < d2) { d2 = d; qx = x; qz = z; ex = dz; ez = -dx; le = ll; et = s; ee = e; }
          }
        }
        le = Math.sqrt(le); ex /= le; ez /= le;
        const d = Math.sqrt(d2), nx = d > 1e-4 ? (px - qx) / d : ex, nz = d > 1e-4 ? (pz - qz) / d : ez;
        if (ici) {
          const T = tavan(y, px, pz), u = y.y1 + y.par;
          if (py < T) {                                             // gövdenin içinde: en kısa yoldan dışarı
            if (y.asma && py - y.y0 < d && py - y.y0 < T - py) al(py - y.y0 + r, 0, -1, 0); else if (T - py < d) al(T - py + r, 0, 1, 0); else al(d + r, d > 1e-4 ? -nx : ex, 0, d > 1e-4 ? -nz : ez);
          } else if (y.par && !(KOD[ee] & KAPALI)) { if (py < u) { if (d < 0.18 + r) al(0.18 + r - d, nx, 0, nz); } else if (d < 0.18 && py - u < r) al(r - py + u, 0, 1, 0); }
          continue;
        }
        if (d < r) { const u = y.kir ? tavan(y, qx, qz) : y.y1 + y.par; if (d < 1e-4) al(r, ex, 0, ez); else alVek(r, px - qx, py > u ? py - u : py < y.y0 ? py - y.y0 : 0, pz - qz); }
        if (d < BALKON + r && KOD[ee] & BALKONLU) {
          const o = (px - qx) * ex + (pz - qz) * ez, s = et * le, N = bolme(y, le, ee), bw = le / N, bk = balkon(y, ee), per = bk >> 4, off = bk & 15, k = Math.floor((py + r + 0.16 - y.yz) / y.fh), yk = y.yz + k * y.fh;
          if (k > 0 && k < y.kat && o > -0.01) for (let i = Math.max(0, Math.floor((s - r) / bw)); i <= Math.min(N - 1, Math.floor((s + r) / bw)); i++) {
            if ((i - off + per * 8) % per) continue;
            const m = (i + 0.5) * bw - et * le, ds = s - U.clamp(s, i * bw + 0.08, (i + 1) * bw - 0.08), dn = Math.max(0, o - BALKON), dy = py - U.clamp(py, yk - 0.16, yk + 0.95);
            if (yk - w.heightAt(qx - ez * m, qz + ex * m) < 1.8) continue;
            if (ds === 0 && dn === 0 && dy === 0) al(BALKON - o + r, ex, 0, ez); else alVek(r, -ez * ds + ex * dn, dy, ex * ds + ez * dn);
          }
        }
        if (y.sc > 0.1) for (let i = 0; i < y.kir.length; i++) {   // saçak
          const K = y.kir[i], dx = px - K.X, dz = pz - K.Z, u = dx * K.ux + dz * K.uz, v = dz * K.ux - dx * K.uz, cu = U.clamp(u, -K.A, K.A), cv = U.clamp(v, -K.B, K.B), T = tavanK(y, K, K.X + cu * K.ux - cv * K.uz, K.Z + cu * K.uz + cv * K.ux);
          const eu = u - cu, ev = v - cv, dy = py > T ? py - T : py < T - 0.17 ? py - T + 0.17 : 0;
          if (eu === 0 && ev === 0) { if (dy < 0 && -dy < r) al(r + dy, 0, -1, 0); } else alVek(r, eu * K.ux - ev * K.uz, dy, eu * K.uz + ev * K.ux);
        }
      }
      if (cD <= 0) return null;
      out.nx = cX; out.ny = cY; out.nz = cZ; out.depth = cD; out.kind = 'duvar';
      return out;
    };
    const yuzey = (x, z, y) => {
      const c = hx(z) * HN + hx(x);
      let u = -Infinity;
      for (let t = bas[c]; t < bas[c + 1]; t++) {
        const a = L[liste[t]];
        if (a.y0 > y || x < a.x0 - 1 || x > a.x1 + 1 || z < a.z0 - 1 || z > a.z1 + 1) continue;
        let T = -Infinity;
        if (a.don) { const q = Math.hypot(x - a.mx, z - a.mz); if (q < a.R) T = donTavan(a, q); }
        else if (a.kir) for (let i = 0; i < a.kir.length; i++) { const K = a.kir[i], dx = x - K.X, dz = z - K.Z; if (Math.abs(dx * K.ux + dz * K.uz) < K.A && Math.abs(dz * K.ux - dx * K.uz) < K.B) T = Math.max(T, tavanK(a, K, x, z)); }
        if (T === -Infinity && !a.don && icte(a.hal, x, z)) T = a.y1;
        if (T > u && T <= y + 0.7) u = T;
      }
      return u;
    };
    // (ax, ay, az) → (bx, by, bz) çizgisi kütleden geçiyor mu
    const T_ = new Float64Array(128), gor = new Int32Array(L.length);
    let sorgu = 0;
    const doluMu = (y, ax, ay, az, dx, dy, dz, t0, t1) => {         // çizginin izin içinde kalan t0..t1 parçası çatının altında mı
      const a = ay + dy * t0, b = ay + dy * t1;
      if (Math.max(a, b) <= y.y0 || Math.min(a, b) >= y.tepe) return false;
      if (!y.kir && !y.don) return Math.min(a, b) < y.y1;
      for (let i = 0; i <= 6; i++) { const t = t0 + (t1 - t0) * i / 6, x = ax + dx * t, z = az + dz * t, h = ay + dy * t; if (h > y.y0 && h < (y.don ? donTavan(y, Math.hypot(x - y.mx, z - y.mz)) : tavan(y, x, z))) return true; }
      return false;
    };
    const keser = (y, ax, ay, az, dx, dy, dz) => {
      if (y.don) {
        const ex = ax - y.mx, ez = az - y.mz, A = dx * dx + dz * dz, B = ex * dx + ez * dz, C = ex * ex + ez * ez - y.R * y.R, D = B * B - A * C;
        if (A < 1e-9) return C < 0 && doluMu(y, ax, ay, az, dx, dy, dz, 0, 1);
        if (D <= 0) return false;
        const q = Math.sqrt(D), t0 = Math.max(0, (-B - q) / A), t1 = Math.min(1, (-B + q) / A);
        return t0 < t1 && doluMu(y, ax, ay, az, dx, dy, dz, t0, t1);
      }
      let n = 0, ici = icte(y.hal, ax, az);
      for (const h of y.hal) for (let i = 0, m = h.length, j = m - 2; i < m; j = i, i += 2) {
        const ex = h[i] - h[j], ez = h[i + 1] - h[j + 1], D = dx * ez - dz * ex;
        if (Math.abs(D) < 1e-12) continue;
        const gx = h[j] - ax, gz = h[j + 1] - az, t = (gx * ez - gz * ex) / D, u = (gx * dz - gz * dx) / D;
        if (t > 0 && t < 1 && u >= 0 && u < 1 && n < 128) { let k = n++; while (k > 0 && T_[k - 1] > t) { T_[k] = T_[k - 1]; k--; } T_[k] = t; }
      }
      let t0 = 0;
      for (let k = 0; k <= n; k++) { const t1 = k < n ? T_[k] : 1; if (ici && doluMu(y, ax, ay, az, dx, dy, dz, t0, t1)) return true; ici = !ici; t0 = t1; }
      return false;
    };
    const gorus = (ax, ay, az, bx, by, bz) => {
      const dx = bx - ax, dy = by - ay, dz = bz - az, i1 = hx(bx), j1 = hx(bz), sx = Math.sign(dx), sz = Math.sign(dz);
      let i = hx(ax), j = hx(az), tx = dx ? ((R0 + (i + (sx > 0 ? 1 : 0)) * HC) - ax) / dx : 2, tz = dz ? ((R0 + (j + (sz > 0 ? 1 : 0)) * HC) - az) / dz : 2;
      sorgu++;
      for (let k = 0; k < 2 * HN + 2; k++) {
        const c = j * HN + i;
        for (let t = bas[c]; t < bas[c + 1]; t++) { const o = liste[t]; if (gor[o] === sorgu) continue; gor[o] = sorgu; if (keser(L[o], ax, ay, az, dx, dy, dz)) return true; }
        if (i === i1 && j === j1 || tx > 1 && tz > 1) return false;
        if (tx < tz) { i += sx; tx += HC / Math.abs(dx); } else { j += sz; tz += HC / Math.abs(dz); }
        if (i < 0 || j < 0 || i >= HN || j >= HN) return false;
      }
      return false;
    };
    const enYuksek = (x, z, r) => {
      let u = -Infinity;
      for (let j = hx(z - r); j <= hx(z + r); j++) for (let i = hx(x - r); i <= hx(x + r); i++) for (let t = bas[j * HN + i]; t < bas[j * HN + i + 1]; t++) {
        const y = L[liste[t]];
        if (y.tepe > u && Math.hypot(Math.max(0, y.x0 - x, x - y.x1), Math.max(0, y.z0 - z, z - y.z1)) < r) u = y.tepe;
      }
      return u;
    };

    /* 9) dünya düzeni */
    const hava = (a, termal) => {
      const g = ORTAK.uGunes.value.set(a.dir[0], a.dir[1], a.dir[2]).normalize();
      ORTAK.uGece.value = a.night && !termal ? 1 : 0; ORTAK.uTermal.value = termal ? 1 : 0; ORTAK.uIsik.value = w.post ? 0.85 : 0.6;
      gunduz = !a.night && !termal;
      if (gunduz) istek.copy(g);
      golgeBak();
    };
    const kalite = (q) => {
      ORTAK.uYakin.value = YAKIN[q];
      for (const c of parcalar) { const m = c.m.material, s = q === 'dusuk'; if (('SADE' in m.defines) !== s) { if (s) m.defines.SADE = ''; else delete m.defines.SADE; m.needsUpdate = true; } }
    };
    const birak = () => {
      bitti = true; is = null;
      for (const h of hucreler) if (h.m) sok(h);
      for (const c of parcalar) { c.m.geometry.dispose(); c.m.material.dispose(); }
      if (GOLGE.tGol.value) { GOLGE.tGol.value.dispose(); GOLGE.tGol.value = null; }
      GOLGE.uGol.value.w = 0;
      temas.dispose(); w.scene.remove(kok);
    };
    kalite(w.quality);
    for (const p of w.parcalar) if (p.mesh) yereGolge(p.mesh.material);
    say(0.95, 'Binalar hazır');
    const kalkis = { position: new THREE.Vector3() };              // kalkış yerinin çevresi hazır gelsin
    for (let i = 0; i < 400 && guncelle(0, kalkis, 8); i++) await U.nefes();
    return { guncelle, yuzey, carp, gorus, enYuksek, hava, kalite, birak, parcalar, kutleler: L };
  };
})();
