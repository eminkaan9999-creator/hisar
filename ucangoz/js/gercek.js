/* HİSAR UÇAN GÖZ — gerçek yerin üç boyutlu kuruluşu: arazi, uydu örtüsü, su, uzak dağlar, iniş matı, ışık
   Binalar yapi.js, ağaç ve araçlar bitki.js içindedir. Oyun bu dünyayı UG.World gibi kullanır.
   Arazi parçası bir z16 karosudur; bütün parçalar tek yükseklik ızgarasından okur (heightAt ile ağ aynı üçgenlerdir).
   Uydu görüntüsü yoksa parça, haritanın çizgilerinden ekran kartında boyanır (_boyaKur, _boya). */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, C = UG.cografya;
  const PZ = 16, HUCRE = 64, KOSE = HUCRE + 1;                  // parçanın kenarında 64 yükseklik hücresi
  const BANT = 48;                                              // kıyıda arazinin düzeltildiği şerit (m)
  const MB = [0.35, 1.4, 5.6, 22.4];                            // 256², 512², 1024², 2048² dokunun belleği (küçük kopyalarıyla)
  const BUTCE = { dusuk: 36, orta: 92, yuksek: 180 };           // uydu örtüsünün bellek sınırı (MB); yükleme sırasında biraz aşılır

  /* ---------- ızgara süzgeçleri ---------- */
  const kutu = (a, W, H, r) => {                                // kutu ortalaması
    const b = new Float32Array(W * H), c = new Float32Array(W * H), k = 1 / (2 * r + 1);
    for (let j = 0; j < H; j++) {
      const q = j * W;
      let s = 0;
      for (let i = -r; i <= r; i++) s += a[q + (i < 0 ? 0 : i)];
      for (let i = 0; i < W; i++) { b[q + i] = s * k; s += a[q + Math.min(W - 1, i + r + 1)] - a[q + Math.max(0, i - r)]; }
    }
    for (let i = 0; i < W; i++) {
      let s = 0;
      for (let j = -r; j <= r; j++) s += b[(j < 0 ? 0 : j) * W + i];
      for (let j = 0; j < H; j++) { c[j * W + i] = s * k; s += b[Math.min(H - 1, j + r + 1) * W + i] - b[Math.max(0, j - r) * W + i]; }
    }
    return c;
  };
  // uzun döngüyü dilimlere böler: f(baş, son); aralarda ekrana nefes aldırılır
  const bol = async (n, f, d) => { for (let a = 0, k = d || 8192; a < n; a += k) { f(a, Math.min(n, a + k)); await U.nefes(); } };
  const uc = async (a, W, H, r, s) => {                         // penceredeki en küçük (s = 1) ya da en büyük (s = -1) değer
    const b = new Float32Array(W * H), c = new Float32Array(W * H);
    await bol(H, (j, e) => { for (; j < e; j++) for (let i = 0, q = j * W; i < W; i++, q++) { let m = s * a[q]; for (let k = i < r ? -i : -r, z = i + r < W ? r : W - 1 - i; k <= z; k++) { const v = s * a[q + k]; if (v < m) m = v; } b[q] = m; } }, 48);
    await bol(H, (j, e) => {
      for (; j < e; j++) for (let k = Math.max(0, j - r), z = Math.min(H - 1, j + r), ilk = true; k <= z; k++, ilk = false) for (let i = 0, q = j * W, p = k * W; i < W; i++, q++, p++) if (ilk || b[p] < c[q]) c[q] = b[p];
      if (s < 0 && j === H) for (let q = 0; q < c.length; q++) c[q] = -c[q];
    }, 48);
    return c;
  };
  // diziye en yakın azalmayan dizi: akış boyunca su düzeyi hiç tersine dönmez
  const tekduze = (p) => {
    const V = [], W = [], B = [], o = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++) {
      let v = p[i], w = 1, b = i;
      while (V.length && V[V.length - 1] > v) { const w0 = W.pop(); v = (v * w + V.pop() * w0) / (w + w0); w += w0; b = B.pop(); }
      V.push(v); W.push(w); B.push(b);
    }
    for (let k = 0; k < V.length; k++) for (let i = B[k], e = k + 1 < B.length ? B[k + 1] : p.length; i < e; i++) o[i] = V[k];
    return o;
  };
  // güneşten başlayıp ızgarayı tarar: T gölgenin üst yüzüdür (T > v olan nokta arazinin kendi gölgesindedir); ilk: kenardaki başlangıç
  const golgeTara = async (v, nx, nz, adim, d, ilk) => {
    const T = Float32Array.from(v), x = Math.abs(d[0]) >= Math.abs(d[2]), a = x ? nx : nz, b = x ? nz : nx, sa = x ? 1 : nx, sb = x ? nx : 1;
    const ana = x ? d[0] : d[2], yan = (x ? d[2] : d[0]) / Math.abs(ana), yon = ana > 0 ? 1 : -1, dus = (d[1] / Math.hypot(d[0], d[2])) * adim * Math.hypot(1, yan);
    for (let m = 0; m < a; m++) {
      const i = yon > 0 ? a - 1 - m : m, o = i + yon;
      for (let j = 0; j < b; j++) {
        const q = i * sa + j * sb, f = j + yan;
        let t;
        if (m === 0 || f < 0 || f > b - 1) { if (!ilk) continue; t = ilk(x ? i : j, x ? j : i); }
        else { const k = Math.min(b - 2, f | 0), u = f - k, r = o * sa + k * sb; t = T[r] * (1 - u) + T[r + sb] * u - dus; }
        if (t > T[q]) T[q] = t;
      }
      if (!(m & 31)) await U.nefes();
    }
    return T;
  };
  // yazın yeşil kalan kıyı 1, kuru bozkır 0
  const iklim = (lat, lon) => Math.max(U.smoothstep(-0.35, 0.25, lat - 40.65 - 0.5 * (1 - U.smoothstep(34, 38, lon))),
    0.14 + 0.26 * U.smoothstep(29.8, 28, lon) + 0.26 * U.smoothstep(37.5, 36.9, lat) * U.smoothstep(37.4, 36.4, lon) + 0.14 * U.smoothstep(39, 41, lon) * U.smoothstep(38.2, 39, lat));
  // doğrusal rengi ekranda görüneceği değere çevirir (ACES + sRGB, three r128 ile aynı)
  const ekranRengi = (c, poz) => {
    const k = poz / 0.6, r = c.r * k, g = c.g * k, b = c.b * k, f = (v) => { const a = v * (v + 0.0245786) - 0.000090537, d = v * (0.983729 * v + 0.432951) + 0.238081; return a / d; };
    const x = f(0.59719 * r + 0.35458 * g + 0.04823 * b), y = f(0.076 * r + 0.90834 * g + 0.01566 * b), z = f(0.0284 * r + 0.13383 * g + 0.83777 * b);
    return c.setRGB(U.clamp(1.60475 * x - 0.53108 * y - 0.07367 * z, 0, 1), U.clamp(-0.10208 * x + 1.10813 * y - 0.00605 * z, 0, 1), U.clamp(-0.00327 * x - 0.07276 * y + 1.07602 * z, 0, 1)).convertLinearToSRGB();
  };

  /* ---------- gölgelendirici parçaları ---------- */
  const GUR = `
uniform sampler2D tNoise;
float gu(vec2 p) { return texture2D(tNoise, p).r; }
float gf(vec2 p) { return 0.5 * gu(p) + 0.3 * gu(p * 2.7 + 0.31) + 0.2 * gu(p * 6.1 + 0.77); }`;

  // doğal yüzeyler (ekran renginde): yakın boyama ve uzak dağlar aynı işlevi kullanır, birleşim yeri belli olmaz. ay: ayrıntı payı
  const DOGA = GUR + `
uniform float uNem; uniform float uKent;
float ks(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// rastgele dönük bloklar içinde sıra sıra parseller: (kimlik, parsel kenarına uzaklık, blok kenarına uzaklık, sıra boyunca yer)
vec4 parsel(vec2 p, vec2 kay, float B, vec2 en, vec2 boy) {
  vec2 w = (p + kay) / B, h = floor(w), e = h;
  float d0 = 9.0, d1 = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = h + vec2(float(i), float(j)), o = g + 0.5 + (vec2(ks(g), ks(g + 7.1)) - 0.5) * 0.8 - w;
    float d = dot(o, o);
    if (d < d0) { d1 = d0; d0 = d; e = g; } else if (d < d1) d1 = d;
  }
  float a = ks(e + 3.3) * 3.1416, gen = mix(en.x, en.y, ks(e + 1.7));
  vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
  float s = floor(q.x / gen), u = mix(boy.x, boy.y, ks(vec2(s, e.x + e.y * 3.0))), m = q.y / u + ks(vec2(s, 5.0 + e.x)), fx = fract(q.x / gen), fy = fract(m);
  return vec4(ks(vec2(s * 1.7 + e.x * 13.0, floor(m) + e.y * 31.0)), min(min(fx, 1.0 - fx) * gen, min(fy, 1.0 - fy) * u), (sqrt(d1) - sqrt(d0)) * B, q.x);
}
vec3 tarla(vec2 p, float ay) {
  float yes = 0.10 + 0.62 * uNem;
  vec3 ort = mix(vec3(0.62, 0.53, 0.38), vec3(0.42, 0.48, 0.24), yes);
  if (ay < 0.02) return ort;
  vec4 k = parsel(p, (vec2(gu(p * 0.0009), gu(p * 0.0009 + 0.5)) - 0.5) * 260.0, 420.0, vec2(24.0, 70.0), vec2(90.0, 300.0));
  float id = k.x, ton = fract(id * 91.7);
  vec3 c = id < yes ? mix(vec3(0.33, 0.42, 0.19), vec3(0.50, 0.54, 0.28), ton)
    : id < yes + 0.22 ? mix(vec3(0.45, 0.36, 0.27), vec3(0.56, 0.46, 0.35), ton) : mix(vec3(0.64, 0.56, 0.39), vec3(0.76, 0.68, 0.50), ton);
  c *= 1.0 + 0.045 * sin(k.w * 2.2) + 0.30 * (gu(p * 0.017) - 0.5) + 0.22 * (gu(p * 0.13 + 0.2) - 0.5);
  c = mix(c, mix(vec3(0.38, 0.40, 0.23), vec3(0.60, 0.53, 0.39), fract(id * 7.3)), (1.0 - smoothstep(0.6, 2.6, k.y + gu(p * 0.2))) * 0.7);
  c = mix(c, vec3(0.65, 0.58, 0.46), (1.0 - smoothstep(1.6, 4.2, k.z)) * 0.8);
  return mix(ort, c, ay);
}
// sınıfı bilinmeyen yer: iklim, yükseklik ve eğime göre çayır, tarla, çalılık, kaya; kt: kentlik (içinde tarla olmaz)
vec3 dogal(vec2 p, float yuk, float egim, float ay, float kt) {
  float a = gf(p * 0.0019), b = gf(p * 0.011 + 0.3), c = mix(0.5, gf(p * 0.06 + 0.6 + a), ay), al = 1.0 - smoothstep(1900.0, 2400.0, yuk);
  vec3 r = mix(mix(vec3(0.68, 0.61, 0.46), vec3(0.57, 0.49, 0.36), b), mix(vec3(0.42, 0.46, 0.25), vec3(0.31, 0.37, 0.19), b), smoothstep(0.22, 0.74, uNem + (a - 0.5) * 0.7 + (b - 0.5) * 0.5));
  float duz = (1.0 - smoothstep(0.045, 0.11, egim + (b - 0.5) * 0.05)) * al * smoothstep(0.30, 0.42, a) * (1.0 - smoothstep(0.25, 0.7, kt));
  if (duz > 0.01) r = mix(r, tarla(p, ay), duz);
  r = mix(r, vec3(0.26, 0.31, 0.18), smoothstep(0.56, 0.70, c + (uNem - 0.4) * 0.3 + (b - 0.5) * 0.5 + egim * 0.15) * al * (1.0 - duz) * 0.75);
  return mix(r, mix(vec3(0.53, 0.485, 0.42), vec3(0.70, 0.65, 0.57), c) * mix(1.0, 0.82, smoothstep(1700.0, 2800.0, yuk)), smoothstep(0.50, 0.70, egim + (b - 0.5) * 0.35 + smoothstep(2200.0, 3300.0, yuk) * 0.5));
}
// yazdan kalan kar: yüksekte, yatık yerde, öbek öbek
float karPay(vec2 p, float yuk, float egim) { return smoothstep(3150.0, 3650.0, yuk + (gf(p * 0.004 + 0.1) - 0.5) * 1100.0 + (gf(p * 0.021) - 0.5) * 500.0) * (1.0 - smoothstep(0.5, 0.75, egim)); }`;

  // sis: yakında öteki nesnelerle aynı (exp2), uzakta doyar ki dağlar açık havada silinmesin. uSis: (doyma, metre başına ek)
  const SIS = `
float sisPay(float d, float k) { float t = d * k; return 1.0 - exp(-uSis.x * (1.0 - exp(-t * t / uSis.x)) - d * uSis.y); }`;
  const SISLE = '#ifdef USE_FOG\n\tgl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, sisPay(fogDepth, fogDensity));\n#endif';

  // güneş ışığı: arazinin kendi gölgesi (gunesPay) ve gölge haritasının yumuşak kenarı
  const ISIK = THREE.ShaderChunk.lights_fragment_begin
    .replace('getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );', '$&\n\t\tdirectLight.color *= gunesPay;')
    .replace(/getShadow\( directionalShadowMap\[ i \],[^?:]*?vDirectionalShadowCoord\[ i \] \)/, 'kenarli( vDirectionalShadowCoord[ i ], $& )');
  const KENARLI = 'float kenarli(vec4 c, float g) { vec2 q = abs(c.xy / c.w - 0.5) * 2.0; return mix(g, 1.0, smoothstep(0.78, 0.98, max(q.x, q.y))); }';

  // gece göğü: hazır görüntünün dibinde ağaçlar olduğundan burada hesaplanır
  const GOK = '\nvec3 gokGece(vec3 d) { return mix(vec3(0.030, 0.040, 0.066), vec3(0.0045, 0.0078, 0.0195), smoothstep(-0.05, 0.5, d.y)); }\n';
  // su yüzü: gökyüzü yansıması ve güneş parıltısı; a: örtme payı (altındaki renk uydudan ya da boyamadan gelir)
  const SU = () => GOK + (UG.HALKA || 'vec2 yHalka(vec2 p, float t) { return vec2(0.0); }') + `
uniform sampler2D tN; uniform sampler2D sky; uniform float time; uniform vec3 sunDir; uniform vec3 sunCol; uniform float skyB; uniform vec3 fogCol; uniform float uGece; uniform float uAy; uniform vec3 uGok; uniform float uDalga; uniform float uYag;
vec4 suYuzu(vec3 P, vec3 V, float uz, float dalga) {
  vec2 u = P.xz;
  vec2 a = texture2D(tN, u * 0.045 + vec2(time * 0.018, time * 0.011)).xy + texture2D(tN, u * 0.11 - vec2(time * 0.021, -time * 0.016)).xy - 1.0;
  vec2 b = texture2D(tN, u * 0.0083 + vec2(time * 0.0023, -time * 0.0031)).xy - 0.5;
  vec2 e = (a * 0.62 / (1.0 + uz * 0.008) + b * 0.5) * dalga * uDalga;
  if (uYag > 0.0 && uz < 34.0) e += (yHalka(u * 1.7, time) + yHalka(u * 2.9 + 7.0, time * 1.13)) * uYag * 0.5 * (1.0 - smoothstep(9.0, 34.0, uz));
  vec3 n = normalize(vec3(e.x, 1.0, e.y)), R = reflect(-V, n);
  R.y = abs(R.y) + 0.03; R = normalize(R);
  float f = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, V) * 0.92 + 0.08, 0.0, 1.0), 5.0);
  vec3 g = uGece > 0.5 ? gokGece(R) : pow(texture2D(sky, vec2(atan(R.z, R.x * uAy) * 0.15915494 + 0.5, asin(clamp(R.y, -1.0, 1.0)) * 0.31830989 + 0.5)).rgb, vec3(2.2)) * skyB * uGok;
  g = mix(g, fogCol, 0.6 * exp(-R.y * 9.0));
  float y = smoothstep(150.0, 2500.0, uz), pr = pow(max(dot(R, sunDir), 0.0), mix(260.0, 60.0, y)) * mix(2.2, 0.55, y);
  return vec4(g + sunCol * pr / max(f, 0.04), f);
}`;

  /* ---------- arazi malzemesi: uydu rengi, yakında çim / toprak / asfalt pürüzü, bulut gölgesi, gece, termal ---------- */
  const YER_BAS = GUR + `
uniform sampler2D uYer; uniform sampler2D uEski; uniform float uGec; uniform vec3 uKat; uniform vec3 uKatE;
uniform sampler2D tCim; uniform sampler2D tToprak; uniform sampler2D tCakil; uniform sampler2D tN; uniform sampler2D tLamba; uniform vec4 uAlan;
uniform vec2 cOff; uniform float cStr; uniform float uGece; uniform float uTermal; uniform vec2 uSis;
varying vec4 vEk; varying vec3 vWP; varying vec3 vWN; varying vec2 vUK;` + SIS;
  const YER_RENK = `
  float gunesPay = 1.0 - vEk.y, su = 1.0 - smoothstep(0.46, 0.505, vEk.x), uz = length(vViewPosition), yk = 0.0;
  vec2 puruz = vec2(0.0);
  vec3 yer = texture2D(uYer, vUK).rgb * uKat;
  if (uGec < 1.0) yer = mix(texture2D(uEski, vUK).rgb * uKatE, yer, uGec);
  float top = yer.r + yer.g + yer.b + 0.02;
  float ot = smoothstep(0.012, 0.085, (2.0 * yer.g - yer.r - yer.b) / top), kir = smoothstep(0.03, 0.14, (yer.r - yer.b) / top) * (1.0 - ot);
#ifndef SADE
  yk = (1.0 - smoothstep(40.0, 210.0, uz)) * (1.0 - su);
  if (yk > 0.0) {
    // dokular ortalamalarına bölünür: uydunun rengi değişmez, yalnız pürüz eklenir
    vec2 p = vWP.xz, q = mat2(0.8, 0.6, -0.6, 0.8) * p;
    float ya = 1.0 - smoothstep(7.0, 55.0, uz);
    vec3 a = mix(mix(1.0 + (texture2D(tCakil, p * 0.37).rgb - vec3(0.650, 0.599, 0.519)) * 1.5, texture2D(tToprak, p * 0.29).rgb / vec3(0.575, 0.448, 0.270), kir), texture2D(tCim, p * 0.33).rgb / vec3(0.296, 0.358, 0.138), ot);
    vec3 b = mix(mix(vec3(1.0 + (gu(q * 0.05) - 0.5) * 0.4), texture2D(tToprak, q * 0.043).rgb / vec3(0.575, 0.448, 0.270), kir), texture2D(tCim, q * 0.052).rgb / vec3(0.296, 0.358, 0.138), ot);
    vec3 d = mix(vec3(1.0), b, 0.42) * mix(vec3(1.0), a, 0.55 * ya);
    yer *= mix(vec3(1.0), clamp(mix(vec3(dot(d, vec3(0.33))), d, 0.5), 0.45, 1.8), yk);
    puruz = (texture2D(tN, p * 0.41).xy + texture2D(tN, q * 0.093).xy - 1.0) * yk * (0.35 * ya + 0.12);
  }
#endif
  vec3 gun = pow(max(yer, 0.0), vec3(2.2)), tc = gun * (1.0 - smoothstep(0.50, 0.72, texture2D(tNoise, vWP.xz * 0.0011 + cOff).r) * cStr);
  if (uTermal > 0.5) tc = vec3(mix(mix(mix(0.125, 0.092, kir), 0.056, ot) * (0.72 + 0.7 * dot(yer, vec3(0.33))), 0.008, su));   // su soğuk, bitki serin, asfalt ılık
  else tc = mix(tc, vec3(dot(tc, vec3(0.3, 0.59, 0.11))) * vec3(0.82, 0.95, 1.2), 0.65 * uGece) * (1.0 - 0.58 * uGece);
  diffuseColor.rgb = tc;`;
  const YER_NORMAL = '\n#ifndef SADE\n  if (yk > 0.0) normal = normalize(normal + (viewMatrix * vec4(puruz.x, 0.0, puruz.y, 0.0)).xyz);\n#endif';
  const yerYama = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aEk;\nvarying vec4 vEk; varying vec3 vWP; varying vec3 vWN; varying vec2 vUK;\nuniform float uBoy;')
      // su altında yüzey eğimi dik gösterilir: kar ve ıslaklık göl tabanına işlemesin
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vEk = aEk; vWN = aEk.x < 0.48 ? vec3(1.0, 0.0, 0.0) : normal; vUK = vec2(position.x, uBoy - position.z) / uBoy;')
      .replace('#include <shadowmap_vertex>', 'worldPosition.y += aEk.z * 4.0;\n#include <shadowmap_vertex>');      // gölge göl tabanına değil su yüzüne düşer
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + YER_BAS)
      .replace('#include <map_fragment>', '#include <map_fragment>' + YER_RENK)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + YER_NORMAL)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uGece > 0.0) totalEmissiveRadiance += texture2D(tLamba, (vWP.xz - uAlan.xy) / uAlan.zw).r * uGece * (gun + 0.012) * vec3(1.05, 0.66, 0.30) * (1.0 - su);')
      .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + KENARLI)
      .replace('#include <lights_fragment_begin>', ISIK)
      .replace('#include <fog_fragment>', SISLE);
    if (UG.yuzey) UG.yuzey(sh, { wp: 'vWP', wn: 'vWN', gur: 'tNoise', su: '(0.62 - 0.40 * ot - 0.22 * kir)' });
  };

  /* ---------- uydusuz zemin: haritadaki sınıflardan ve yollardan havadan çekilmiş gibi boyama ---------- */
  // sınıf → A (orman sıklığı, tarla, yerleşim), B (kaya, kum, çimen); kaya ile kum birlikte buz demektir
  const ORTU = {
    wood: ['#f00'], forest: ['#f00'], farmland: ['#0f0'], orchard: ['#5f0'], vineyard: ['#2f0'], plant_nursery: ['#4f0'], allotments: ['#3a0'],
    grass: [0, '#00f'], park: ['#200', '#00e'], garden: ['#200', '#00e'], golf_course: ['#100', '#00f'], recreation_ground: ['#100', '#00e'], grassland: [0, '#009'], meadow: [0, '#00c'],
    scrub: ['#600'], heath: ['#200', '#003'], shrubbery: ['#800'], wetland: ['#200', '#00d'], rock: [0, '#f00'], quarry: [0, '#c10'], sand: [0, '#0f0'], ice: [0, '#ff0'],
    residential: ['#007'], commercial: ['#00d'], industrial: ['#00d'], retail: ['#00d'], school: ['#009', '#003'], university: ['#208', '#006'], hospital: ['#109', '#004'], cemetery: ['#404', '#008'],
    railway: ['#00b'], bus_station: ['#00f'], stadium: ['#00d'], pitch: [0, '#00f'], playground: ['#008', '#006'], track: ['#00f'], dam: ['#00f'], theme_park: ['#207', '#006'],
  };
  // yol → [boyanma sırası, tür, yarı genişlik]; tür: 0 ana yol, 1 küçük yol, 2 toprak, 3 patika, 4 ray, 5 dere
  const YOL = {
    path: [2, 3, 0.7], track: [3, 2, 1.4], rail: [4, 4, 2.1], transit: [4, 4, 1.8], service: [5, 1, 1.7], raceway: [5, 1, 4], busway: [5, 1, 3], pier: [5, 3, 2], minor: [6, 1, 2.3],
    tertiary: [7, 1, 3.1], secondary: [8, 0, 4], primary: [9, 0, 4.6], trunk: [10, 0, 5], motorway: [11, 0, 5.6],
  };
  const DERE = { stream: 1.1, drain: 0.8, ditch: 0.7, river: 2.6, canal: 2.4 };
  const DENIZ = 'vec3(0.065, 0.215, 0.30)';                     // açık deniz (yakın ve uzak aynı)
  const BOYA_VS = 'uniform vec4 uParca; varying vec2 vP;\n#ifdef GECIS\nattribute vec4 aS; attribute vec4 aT; varying vec4 vS; varying vec4 vT;\n#endif\nvoid main() {\n#ifdef GECIS\nvS = aS; vT = aT; vP = position.xz;\n#else\nvP = uParca.xy + vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5) * uParca.z;\n#endif\nvec2 k = (vP - uParca.xy) / uParca.z;\ngl_Position = vec4(k.x * 2.0 - 1.0, 1.0 - k.y * 2.0, 0.0, 1.0); }';
  const BOYA_FS = DOGA + `
varying vec2 vP; uniform vec4 uParca; uniform vec4 uAlan; uniform vec4 uIz; uniform vec2 uYuk; uniform sampler2D tArazi; uniform sampler2D tTur; uniform sampler2D tSinA; uniform sampler2D tSinB;
vec2 yokus(vec2 p) { return texture2D(tArazi, ((p - uAlan.xy) / uIz.x + 0.5) / uIz.yz).xy * 2.0 - 1.0; }
// yağmurun oyduğu sırtlar ve yarıntılar: her hücre kendi yokuşu boyunca dalga verir, komşular karışır. (yükseklik, güneşe dönüklük)
vec2 oyuk(vec2 p, float B) {
  vec2 w = p / B, h = floor(w), t = vec2(0.0);
  float n = 0.0001;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = h + vec2(float(i), float(j)), o = g + vec2(ks(g + B), ks(g + B + 3.7)), d = yokus(o * B), y = vec2(-d.y, d.x) / max(length(d), 0.03);
    o -= w;
    float e = exp(-3.2 * dot(o, o)), f = dot(o, y) * 8.2 + ks(g + 9.1) * 6.2832;
    t += e * vec2(cos(f), -sin(f) * dot(y, vec2(0.81, 0.59)));
    n += e;
  }
  return t / n;
}
void main() {
  vec2 p = vP, ak = ((p - uAlan.xy) / uIz.x + 0.5) / uIz.yz;
  vec4 y = texture2D(tArazi, ak);
  float pk = uParca.w, egim = length(y.xy * 2.0 - 1.0), yuk = uYuk.x + y.z * uYuk.y, kiyi = y.w < 0.25 ? -24.0 - (0.25 - y.w) * 784.0 : (y.w - 0.5) * 96.0, tur = texture2D(tTur, ak).r;
  float n1 = gu(p * 0.013 + 0.2), n2 = gu(p * 0.083 + n1 * 0.9), n3 = mix(0.5, gu(p * 0.29 + vec2(n1, n2) * 1.7), 1.0 - smoothstep(0.6, 1.3, pk));
  vec2 oy = vec2(0.0);
  float ye = smoothstep(0.13, 0.42, egim);
  if (ye > 0.0) oy = (oyuk(p + (vec2(n1, n2) - 0.5) * 16.0, 74.0) + 0.6 * oyuk(p + (vec2(n2, n1) - 0.5) * 9.0, 27.0) + (pk < 1.2 ? 0.38 * oyuk(p, 10.5) : vec2(0.0))) * ye;
  // sınıf sınırları kıvrılır: haritadaki düz kenarlar doğal dursun
  vec2 w = (p + (vec2(n1, gu(p * 0.013 + 0.7)) - 0.5) * 18.0 + (vec2(n2, gu(p * 0.083)) - 0.5) * 7.0 - uAlan.xy) / uAlan.zw;
  vec3 a = texture2D(tSinA, w).rgb, b = texture2D(tSinB, w).rgb;
  vec3 c = dogal(p, yuk, egim + oy.x * 0.07, 1.0, uKent), cim = mix(mix(vec3(0.59, 0.54, 0.36), vec3(0.37, 0.45, 0.22), 0.1 + uNem * 0.9), mix(vec3(0.64, 0.57, 0.42), vec3(0.43, 0.49, 0.27), 0.2 + uNem * 0.8), gf(p * 0.027)) * (0.86 + 0.28 * n2);
  cim = mix(cim, vec3(0.34, 0.40, 0.22) * (0.84 + 0.32 * n2), 0.75 * smoothstep(0.82, 0.95, b.b));      // sulanan park ve saha
  if (a.g > 0.01) c = mix(c, tarla(p, 1.0), a.g);
  c = mix(c, cim, b.b);
  vec3 kaya = mix(vec3(0.56, 0.51, 0.435), vec3(0.79, 0.735, 0.64), gf(p * 0.017 + 0.4)) * (0.74 + 0.34 * n2 + 0.18 * n3) * mix(vec3(1.0), vec3(0.76, 0.77, 0.80), smoothstep(1500.0, 2700.0, yuk));
  c = mix(c, kaya, b.r);
  c = mix(c, vec3(0.80, 0.73, 0.59) * (0.93 + 0.14 * n2), b.g * (1.0 - b.r));
  c = mix(c, vec3(0.33, 0.36, 0.21), smoothstep(-0.25, -0.75, oy.x) * (0.25 + 0.5 * uNem) * (1.0 - smoothstep(1900.0, 2400.0, yuk)));      // yarıntının dibi çalılı
  c *= 1.0 + 0.24 * oy.y + 0.12 * oy.x;
  // yerleşim: parsel parsel avlu, bahçe, toprak; kentte ve bina dibinde beton
  float dip = smoothstep(0.55, 0.95, a.b), kt = max(uKent, dip * 0.7), yr = max(smoothstep(0.08, 0.45, a.b), 0.65 * smoothstep(0.4, 0.9, uKent) * (1.0 - max(max(b.r, b.g), max(b.b, a.g))));
  if (yr > 0.0) {
    vec4 k = parsel(p + (vec2(n1, n2) - 0.5) * 2.5, vec2(0.0), 135.0, vec2(12.0, 21.0), vec2(17.0, 36.0));
    float ton = fract(k.x * 57.3), y1 = mix(0.22 + 0.40 * uNem, 0.05 + 0.10 * uNem, kt), y2 = y1 + mix(0.50 - 0.25 * uNem, 0.13, kt);
    vec3 av = k.x < y1 ? mix(cim, vec3(0.36, 0.41, 0.23), 0.35 + 0.4 * ton) : k.x < y2 ? mix(vec3(0.56, 0.48, 0.375), vec3(0.67, 0.60, 0.48), ton) : mix(vec3(0.505, 0.48, 0.44), vec3(0.655, 0.625, 0.575), ton);
    av = mix(av, mix(vec3(0.60, 0.53, 0.42), vec3(0.545, 0.52, 0.48), kt), 0.34 + 0.25 * dip) * (0.88 + 0.12 * n1 + 0.12 * n2 + 0.10 * n3);
    av = mix(av, vec3(0.42, 0.40, 0.35), (1.0 - smoothstep(0.2, 0.9, k.y)) * 0.2 * (1.0 - smoothstep(0.5, 1.2, pk)));                    // bahçe duvarı
    av = mix(av, vec3(0.30, 0.355, 0.195), smoothstep(0.60, 0.70, gu(p * 0.047 + 0.8) + (n3 - 0.5) * 0.3) * (0.35 + 0.4 * uNem) * (1.0 - 0.75 * kt));
    c = mix(c, av, yr);
  }
  c = mix(c, vec3(0.87, 0.89, 0.92) * (0.90 + 0.12 * n1), max(smoothstep(0.25, 0.75, b.r * b.g + (n1 - 0.5) * 0.5 * step(0.02, b.r * b.g)), karPay(p, yuk, egim + oy.x * 0.22) * (1.0 - 0.35 * b.r)));
  // ağaç tepeleri: 6 m'lik hücreler, güneş gören yanı açık; seyrekse arası zemin ve yana düşen gölge, sıksa koyu
  if (a.r > 0.2 && kiyi > 0.0) {
    vec2 q = p / 6.2, h = floor(q), e = h, v = vec2(0.0);
    float d = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = h + vec2(float(i), float(j)), o = g + 0.5 + (vec2(ks(g), ks(g + 19.7)) - 0.5) * 0.9 - q;
      float r = dot(o, o) / (0.45 + 1.0 * ks(g + 5.1));
      if (r < d) { d = r; e = g; v = o; }
    }
    float t = ks(e + 2.9), sik = smoothstep(0.45, 0.95, a.r), r = sqrt(d) + (n2 - 0.5) * 0.35, gu_ = dot(v, vec2(0.81, 0.59)), var_ = step(ks(e + 8.3), a.r * 1.15) * mix(smoothstep(0.35, 1.2, pk) * 0.6 + 0.4, 1.0, sik);
    c = mix(c, vec3(0.13, 0.17, 0.09), sik * 0.88);
    c *= 1.0 - 0.4 * var_ * (1.0 - sik) * smoothstep(1.05, 0.6, r) * smoothstep(-0.05, 0.4, gu_);
    c = mix(c, mix(vec3(0.17, 0.225, 0.12), vec3(0.31, 0.355, 0.17), t * (0.6 + 0.4 * uNem)) * (0.95 - 0.6 * gu_ + 0.3 * (n1 - 0.5) + 0.25 * (n3 - 0.5)), var_ * (1.0 - smoothstep(0.38, 0.64, r)));
  }
  // kıyı şeridi: yatık denizde kum, dikte kaya; nehirde ve gölde yosunlu
  float dz = smoothstep(0.6, 0.85, tur), gl = smoothstep(0.2, 0.4, tur), dik = smoothstep(0.22, 0.42, egim);
  c = mix(c, mix(vec3(0.41, 0.42, 0.27), mix(vec3(0.77, 0.70, 0.56), kaya * 0.92, dik), dz), (1.0 - smoothstep(1.5, mix(9.0, 5.0, dik), kiyi + (n2 - 0.5) * 6.0)) * (0.55 + 0.4 * dz) * (1.0 - 0.85 * dip));
  // su: açıldıkça koyulaşır; dik kıyıda derinlik çabuk artar
  float der = -kiyi * (1.0 + 1.6 * dik) * (0.75 + 0.5 * n1);
  vec3 s = mix(mix(mix(vec3(0.36, 0.40, 0.30), vec3(0.27, 0.38, 0.34), gl), vec3(0.45, 0.63, 0.58), dz), mix(mix(vec3(0.28, 0.345, 0.275), vec3(0.17, 0.30, 0.29), gl), vec3(0.17, 0.485, 0.53), dz), smoothstep(0.0, mix(9.0, 16.0, dz), der));
  s = mix(s, mix(mix(vec3(0.24, 0.31, 0.26), vec3(0.105, 0.225, 0.235), gl), ${DENIZ}, dz), smoothstep(mix(4.0, 14.0, dz), mix(mix(16.0, 45.0, gl), 150.0, dz), der));
  c = mix(c, s * (0.94 + 0.12 * gu(p * 0.0037)), 1.0 - smoothstep(-1.2, 1.0, kiyi));
  gl_FragColor = vec4(c, 1.0);
}`;
  const YOL_FS = GUR + `
varying vec2 vP; varying vec4 vS; varying vec4 vT; uniform vec4 uParca; uniform vec4 uAlan; uniform sampler2D tSinA;
void main() {
  // vS: boyuna, yana, dilim boyu, yarı genişlik (m); vT: tür (+0.3 tek yön), yol başından uzaklık, iki uçtaki kavşağa uzaklık
  float pk = uParca.w, tur = vT.x, w = max(vS.w, pk * 0.55), d = length(vec2(max(max(-vS.x, vS.x - vS.z), 0.0), vS.y)), y = abs(vS.y), n = gu(vP * 0.19), n1 = gu(vP * 0.037 + 0.4), a;
  vec3 c;
  float orman = tur > 1.5 ? smoothstep(0.4, 0.9, texture2D(tSinA, (vP - uAlan.xy) / uAlan.zw).r) : 0.0;      // dar yol ve dere ağaçların altında kaybolur
#if GECIS == 0
  float pay = tur < 0.5 ? 2.4 : tur < 1.5 ? 0.9 : tur > 4.5 ? 3.0 : 0.9;
  if (tur > 1.5 && tur < 3.5) discard;
  c = tur > 4.5 ? vec3(0.34, 0.39, 0.21) : tur > 3.5 ? vec3(0.53, 0.49, 0.42) : mix(vec3(0.61, 0.55, 0.45), vec3(0.65, 0.62, 0.56), n1);
  a = (1.0 - smoothstep(w + pay * 0.4, w + pay, d + (n - 0.5) * 2.4)) * (tur > 4.5 ? 0.4 : 0.8);
#elif GECIS == 1
  float ke = max(0.3, pk * 0.6);
  a = 1.0 - smoothstep(w - ke, w + ke, d + (n - 0.5) * (tur < 1.5 ? 0.3 : 1.3));
  if (tur < 1.5) c = (tur < 0.5 ? vec3(0.405, 0.395, 0.38) : vec3(0.475, 0.46, 0.435)) * (0.90 + 0.20 * n1) * (0.97 + 0.06 * n) * (1.0 + 0.026 * cos(vS.y * 3.6));
  else if (tur < 2.5) { c = vec3(0.65, 0.57, 0.44) * (0.88 + 0.24 * n); a *= 1.0 - 0.5 * (1.0 - smoothstep(0.2, 0.55, y)); }
  else if (tur < 3.5) { c = vec3(0.67, 0.61, 0.51); a *= 0.7; }
  else if (tur < 4.5) c = mix(vec3(0.47, 0.43, 0.37) * (0.85 + 0.3 * n), vec3(0.27, 0.22, 0.19), (1.0 - smoothstep(0.05, 0.05 + pk, abs(y - 0.72))) * min(1.0, 0.3 / pk));
  else { c = vec3(0.26, 0.31, 0.25); a *= 0.6; }
#else
  if (tur > 0.5 || pk > 1.1) discard;
  float sr = max(2.0, floor(w * 2.0 / 3.3 + 0.5)), g = (w * 2.0 - 0.8) / sr, e = vS.y + w - 0.4, m = clamp(floor(e / g + 0.5), 0.0, sr), s = vT.y + vS.x;
  float kesik = m < 0.5 || m > sr - 0.5 ? 1.0 : smoothstep(0.62, 0.66, fract(s / 9.0));
  c = vec3(0.86, 0.86, 0.83);
  a = (1.0 - smoothstep(0.06, 0.06 + pk, abs(e - m * g))) * min(1.0, 0.18 / pk) * kesik * smoothstep(w + 2.0, w + 7.0, min(vT.z + vS.x, vT.w + vS.z - vS.x)) * step(0.0, vS.x) * step(vS.x, vS.z) * (0.45 + 0.55 * n1);
#endif
  a *= 1.0 - 0.9 * orman;
  gl_FragColor = vec4(c, a);
}`;

  class GercekDunya extends UG.World {
    constructor(renderer, kalite) {
      super(new THREE.Scene(), renderer, kalite);
      const ana = UG.anaDunya;
      this.gercek = true;
      this.pmrem.dispose(); this.pmrem = ana.pmrem; this.envs = ana.envs;               // gökyüzü yansımaları ortak
      this._farMask = null; this.farNone = ana.farNone;                                 // hazır uzak gölge örtüsü yalnız eğitim sahasında var
      this.koy = null; this.yol = null;
      this.yakin = 0.2;
      this.parcalar = [];
      this.ekler = [];                                                                  // yapi.js ve bitki.js parçaları
      this.at = [];                                                                     // bırakılınca silinecekler: doku, geometri, malzeme
      this.gecis = [];                                                                  // yumuşak geçişteki parçalar
      this.bekler = [];                                                                 // kare bekleyen yüklemeler
      this.golgeR = 62; this.kareN = 0; this._bk = new THREE.Vector3(); this._bo = new THREE.Vector3(); this._kk = new THREE.Vector3();
    }
    _sil(o) { this.at.push(o); return o; }

    /* ---------- kuruluş ---------- */
    async kur(G, say) {
      say = say || (() => {});
      const M = UG.tex.map;
      this.G = G; this.c = G.c; this.ad = G.ad;
      this.half = G.yari; this.sinir = G.yari - 40; this.uzak = G.yari * 3 + 2500;
      this.nem = iklim(G.lat, G.lon);
      UG.WORLD.VEG.tCl.value = M.noise;
      this._alan();
      const I = this.I, V = UG.WORLD.VEG, boy = I.boy, u = (v) => ({ value: v });
      this.yerU = {
        tNoise: u(M.noise), tCim: u(M.grass), tToprak: u(M.dirt), tCakil: u(M.gravel), tN: u(M.waterN), tLamba: u(null), uAlan: u(new THREE.Vector4(I.x0, I.z0, I.kx * boy, I.kz * boy)), uBoy: u(boy),
        cOff: V.cOff, cStr: V.cStr, uGece: u(0), uTermal: u(0), uSis: u(new THREE.Vector2(1, 0)), uNem: u(this.nem), uKent: u(G.kent),
      };
      say(0.02, 'Arazi kuruluyor');
      const uydu = this._tabanUydu();                                                   // z16 görüntüleri arazi kurulurken iner
      this._lights();
      this._sky();
      await this._yukseklikKur();
      say(0.1, 'Sular yerleştiriliyor');
      await this._suKur();
      const y0 = this._duzle(0, 0, 3);                                                  // y = 0 kalkış noktasının yüksekliğidir
      for (let i = 0; i < I.v.length; i++) { I.v[i] -= y0; I.L[i] -= y0; }
      this.taban = y0;
      await U.nefes();
      await this._parcaKur();
      await this._suAgi();
      this._padKoy('us', 0, 0, 0, 3, []);
      say(0.18, 'Uzak dağlar kuruluyor');
      await this._uzakKur();
      say(0.22, 'Uydu görüntüsü yerleştiriliyor');
      await uydu;
      if (this.parcalar.some((p) => !p.uydu.value)) await this._tabanBoya();
      say(0.3, 'Binalar kuruluyor');
      if (UG.yapiKur) this.yapi = this._ek(await UG.yapiKur(this, G, (o, m) => say(0.3 + o * 0.32, m)));
      say(0.62, 'Ağaçlar ve yollar kuruluyor');
      if (UG.bitkiKur) this.bitki = this._ek(await UG.bitkiKur(this, G, (o, m) => say(0.62 + o * 0.18, m)));
      say(0.8, 'Yakın görüntü netleştiriliyor');
      this._yakinRenk();
      await U.nefes();
      this.setAtmosphere('gunduz');
      await this.golgeIs;
      await this._ilkNet((o) => say(0.8 + o * 0.18, 'Yakın görüntü netleştiriliyor'));
      say(1, 'Hazır');
      this.hazir = true;
      this._uzakOrtu(12, 4);
      return this;
    }
    _ek(e) { if (e) this.ekler.push(e); return e; }

    // parça düzeni: kalkışın çevresini kaplayan z16 karoları
    _alan() {
      const c = this.c, K = c.karolar(PZ, this.G.yari), boy = c.boy(PZ);
      let ax = 1e9, ay = 1e9, bx = -1, by = -1;
      for (const [x, y] of K) { ax = Math.min(ax, x); ay = Math.min(ay, y); bx = Math.max(bx, x); by = Math.max(by, y); }
      const kx = bx - ax + 1, kz = by - ay + 1, nx = kx * HUCRE + 1, nz = kz * HUCRE + 1, N = nx * nz, x0 = c.karoX(PZ, ax), z0 = c.karoZ(PZ, ay);
      // v: arazi, L: su düzeyi (yalnız su ve kıyısında), sd: kıyıya uzaklık (içeride eksi), ic: 0 kara, 1 nehir, 2 göl, 3 deniz (tur: kıyısındaki karada da)
      this.I = { ax, ay, kx, kz, boy, nx, nz, adim: boy / HUCRE, x0, z0, v: new Float32Array(N), L: new Float32Array(N).fill(NaN), sd: new Float32Array(N).fill(BANT), ic: new Uint8Array(N), tur: new Uint8Array(N) };
      for (let j = 0; j < kz; j++) for (let i = 0; i < kx; i++) {
        const X = x0 + i * boy, Z = z0 + j * boy;
        // uydu: parçanın görüntüsü (çatılar da buradan renk alır); uv: ((x - x0) / boy, 1 - (z - z0) / boy). yer: arazide görünen (uydu ya da boyama)
        this.parcalar.push({
          tx: ax + i, ty: ay + j, kx: i, kz: j, x0: X, z0: Z, boy, cx: X + boy / 2, cz: Z + boy / 2, mesh: null, renkler: null,
          uydu: { value: null }, uyduVar: { value: 0 }, yer: { value: null }, eski: { value: null }, gec: { value: 1 }, kat: { value: new THREE.Vector3(1, 1, 1) }, katE: { value: new THREE.Vector3(1, 1, 1) },
          sev: 0, hd: 0, en: 3, taban: null, doku: null, uz: 0, lod: -1, alt: 0, ust: 0,
        });
      }
      this.sira = this.parcalar.slice().sort((a, b) => Math.hypot(a.cx, a.cz) - Math.hypot(b.cx, b.cz));
    }

    /* yükseklik ızgarası: kaynak (15 m) temizlenir, kentte binaların kabarttığı yer indirilir, eğri ile iki kat sıklaştırılır */
    async _yukseklikKur() {
      const I = this.I, D = this.G.yuk, P = 10, s = D.adim, i0 = Math.floor((I.x0 - D.x0) / s) - P, j0 = Math.floor((I.z0 - D.z0) / s) - P;
      const W = Math.ceil(((I.nx - 1) * I.adim) / s) + 2 * P + 2, H = Math.ceil(((I.nz - 1) * I.adim) / s) + 2 * P + 2;
      let a = new Float32Array(W * H);
      await bol(H, (j, e) => { for (; j < e; j++) { const r = U.clamp(j0 + j, 0, D.nz - 1) * D.nx; for (let i = 0, q = j * W; i < W; i++, q++) a[q] = D.v[r + U.clamp(i0 + i, 0, D.nx - 1)]; } }, 64);
      // tek noktalık sivrilik ve çukurlar: sekiz komşunun aralığına çekilir
      const b = Float32Array.from(a);
      await bol(H - 2, (j, e) => {
        for (; j < e; j++) for (let i = 1, q = (j + 1) * W + 1; i < W - 1; i++, q++) {
          let k = 1e9, m = -1e9;
          for (let r = -1; r < 2; r++) for (let n = -1; n < 2; n++) if (r || n) { const v = b[q + r * W + n]; if (v < k) k = v; if (v > m) m = v; }
          a[q] = U.clamp(b[q], k - 0.5, m + 0.5);
        }
      }, 32);
      // yapı sıklığı (taban alanı oranı)
      let y = new Float32Array(W * H);
      const ax = D.x0 + i0 * s, az = D.z0 + j0 * s;
      for (const t of this.G.yapilar) {
        const n = Math.round(Math.min(t.r, 90) / s), ci = Math.round((t.x - ax) / s), cj = Math.round((t.z - az) / s), g = t.alan / (s * s * (2 * n + 1) * (2 * n + 1));
        for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) if (i >= 0 && j >= 0 && i < W && j < H) y[j * W + i] += g;
      }
      y = kutu(kutu(y, W, H, 3), W, H, 3);
      this.yog = { W, H, ax, az, s, y };
      await U.nefes();
      if (s < 40) {
        // açma süzgeci binaların çatısını siler, düz yamacı değiştirmez; 25 m'den büyük kabarıklık (kale, kaya) olduğu gibi kalır
        const o = kutu(await uc(await uc(a, W, H, 3, 1), W, H, 3, -1), W, H, 1);
        await bol(a.length, (q, e) => { for (; q < e; q++) { const f = a[q] - o[q]; if (f > 0 && y[q] > 0.06) a[q] -= f * U.smoothstep(0.06, 0.2, y[q]) * (1 - U.smoothstep(12, 26, f)); } });
        // düz yerde metre metre basamaklar ezilir
        const yu = kutu(kutu(a, W, H, 2), W, H, 2), mn = await uc(a, W, H, 2, 1), mx = await uc(a, W, H, 2, -1);
        await bol(a.length, (q, e) => { for (; q < e; q++) a[q] += (yu[q] - a[q]) * Math.max(1 - U.smoothstep(1.5, 7, mx[q] - mn[q]), 0.8 * U.smoothstep(0.08, 0.25, y[q]) * (1 - U.smoothstep(14, 34, mx[q] - mn[q]))); });
      }
      // kübik eğri: kırıksız yüzey
      const kat = (n, o) => {
        const K = new Int32Array(n), w = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          const f = o + (i * I.adim) / s, k = Math.floor(f), t = f - k, r = 1 - t;
          K[i] = k - 1; w[i * 4] = (r * r * r) / 6; w[i * 4 + 1] = (3 * t * t * t - 6 * t * t + 4) / 6; w[i * 4 + 2] = (3 * r * r * r - 6 * r * r + 4) / 6; w[i * 4 + 3] = (t * t * t) / 6;
        }
        return [K, w];
      };
      const [kx, wx] = kat(I.nx, (I.x0 - ax) / s), [kz, wz] = kat(I.nz, (I.z0 - az) / s), S = new Float32Array(H * I.nx);
      await bol(H, (j, e) => { for (; j < e; j++) for (let i = 0, q = j * I.nx; i < I.nx; i++, q++) { const r = j * W + kx[i], k = i * 4; S[q] = a[r] * wx[k] + a[r + 1] * wx[k + 1] + a[r + 2] * wx[k + 2] + a[r + 3] * wx[k + 3]; } }, 32);
      await bol(I.nz, (j, e) => {
        for (; j < e; j++) {
          const r = kz[j] * I.nx, n = I.nx, w0 = wz[j * 4], w1 = wz[j * 4 + 1], w2 = wz[j * 4 + 2], w3 = wz[j * 4 + 3];
          for (let i = 0, q = j * n; i < n; i++, q++) I.v[q] = S[r + i] * w0 + S[r + n + i] * w1 + S[r + 2 * n + i] * w2 + S[r + 3 * n + i] * w3;
        }
      }, 32);
    }
    // noktadaki yapı sıklığı (0..1)
    _yogun(x, z) { const Y = this.yog, i = Math.round((x - Y.ax) / Y.s), j = Math.round((z - Y.az) / Y.s); return i < 0 || j < 0 || i >= Y.W || j >= Y.H ? 0 : Y.y[j * Y.W + i]; }

    /* su: her noktanın kıyıya uzaklığı ve su düzeyi; kıyıdaki arazi buna göre biçimlenir (dip aşağıda, kıyı yukarıda) */
    async _suKur() {
      const G = this.G, I = this.I, { nx, nz, adim, x0, z0, v, L, sd, ic, tur } = I, N = nx * nz, tip = (s) => (s.tur === 'river' ? 1 : s.tur === 'ocean' || s.tur === 'dock' ? 3 : 2);
      const u2 = new Float32Array(N).fill(BANT * BANT), yt = new Uint8Array(N), hat = new Float32Array(N).fill(1e6), HAT = 5.5;
      // iç noktalar: satır satır doldurma (nokta karo sınırına denk geldiğinden örnek 1 cm kaydırılır)
      let n = 0;
      for (const s of G.sular) {
        const t = tip(s), sat = new Map();
        for (const h of s.hal) for (let i = 0, m = h.length, j = m - 2; i < m; j = i, i += 2) {
          let ax = h[j], az = h[j + 1], bx = h[i], bz = h[i + 1];
          if (az === bz) continue;
          if (az > bz) { let q = ax; ax = bx; bx = q; q = az; az = bz; bz = q; }
          for (let r = Math.max(0, Math.ceil((az - z0 - 0.01) / adim)), e = Math.min(nz - 1, Math.ceil((bz - z0 - 0.01) / adim) - 1); r <= e; r++) {
            let S = sat.get(r);
            if (!S) sat.set(r, (S = []));
            S.push(ax + ((bx - ax) * (z0 + r * adim + 0.01 - az)) / (bz - az));
          }
        }
        for (const [r, S] of sat) {
          S.sort((a, b) => a - b);
          for (let k = 0; k + 1 < S.length; k += 2) for (let i = Math.max(0, Math.ceil((S[k] - x0) / adim - 0.08)), e = Math.min(nx - 1, Math.floor((S[k + 1] - x0) / adim + 0.08)); i <= e; i++) if (ic[r * nx + i] < t) ic[r * nx + i] = t;
        }
        if (!(++n & 7)) await U.nefes();
      }
      // kıyı çizgisine uzaklık; iki yanı da su olan kenar kıyı değildir (karo sınırı, nehir ağzı)
      const suMu = (x, z) => ic[U.clamp(Math.round((z - z0) / adim), 0, nz - 1) * nx + U.clamp(Math.round((x - x0) / adim), 0, nx - 1)];
      const serit = (ax, az, bx, bz, R, f) => {
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-6;
        const i0 = Math.max(0, Math.ceil((Math.min(ax, bx) - R - x0) / adim)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx) + R - x0) / adim));
        const j0 = Math.max(0, Math.ceil((Math.min(az, bz) - R - z0) / adim)), j1 = Math.min(nz - 1, Math.floor((Math.max(az, bz) + R - z0) / adim));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const px = x0 + i * adim - ax, pz = z0 + j * adim - az;
          let t = (px * dx + pz * dz) / l2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          f(j * nx + i, (px - dx * t) * (px - dx * t) + (pz - dz * t) * (pz - dz * t));
        }
      };
      n = 0;
      for (const s of G.sular) {
        const t = tip(s), yaz = (q, d) => { if (d < u2[q]) { u2[q] = d; yt[q] = t; } };
        for (const h of s.hal) for (let i = 0, m = h.length, j = m - 2; i < m; j = i, i += 2) {
          const ax = h[j], az = h[j + 1], bx = h[i], bz = h[i + 1], l = Math.hypot(bx - ax, bz - az) || 1e-3, ox = (-(bz - az) / l) * adim * 0.8, oz = ((bx - ax) / l) * adim * 0.8;
          if (suMu((ax + bx) / 2 + ox, (az + bz) / 2 + oz) && suMu((ax + bx) / 2 - ox, (az + bz) / 2 - oz)) continue;
          serit(ax, az, bx, bz, BANT, yaz);
          if (!(++n & 255)) await U.nefes();
        }
      }
      // çokgeni olmayan nehir ve kanallar çizgiden genişletilir
      const hy = (q, d) => { if (d < hat[q]) hat[q] = d; };
      for (const s of G.dereler) if (s.tur === 'river' || s.tur === 'canal') for (let i = 0; i + 3 < s.p.length; i += 2) if (!suMu((s.p[i] + s.p[i + 2]) / 2, (s.p[i + 1] + s.p[i + 3]) / 2)) serit(s.p[i], s.p[i + 1], s.p[i + 2], s.p[i + 3], BANT, hy);
      await bol(N, (q, e) => {
        for (; q < e; q++) {
          const pay = yt[q] === 1 ? 2.5 : 0;                                            // dar nehir ızgarada kopmasın
          let s = ic[q] ? -Math.sqrt(u2[q]) - pay : Math.sqrt(u2[q]) - pay;
          if (hat[q] < 1e5) s = Math.min(s, Math.sqrt(hat[q]) - HAT);
          sd[q] = Math.min(s, BANT);
          if (s < 0) { if (!ic[q]) ic[q] = 1; } else ic[q] = 0;
        }
      }, 16384);
      // bitişik sular ayrı ayrı düzey alır: deniz sıfır, sonra göller, sonra onlara bağlanan nehirler
      const gor = new Uint8Array(N), kom = [-nx - 1, -nx, -nx + 1, -1, 1, nx - 1, nx, nx + 1], ici = (q) => { const i = q % nx; return i > 0 && i < nx - 1 && q >= nx && q < N - nx; };
      const mes = new Int32Array(N).fill(-1), ham = new Float32Array(N).fill(NaN);
      await bol(N, (q, e) => { for (; q < e; q++) if (ic[q] === 3) L[q] = 0; }, 65536);
      for (const [sinif, ke] of [[2, 0], [2, 1], [1, 0], [1, 1]]) for (let q0 = 0; q0 < N; q0++) {
        if (!(q0 & 32767)) await U.nefes();
        if (ic[q0] !== sinif || gor[q0] || (!ke && !ici(q0))) continue;                  // ızgara kenarındaki noktalar en son
        const li = [q0], kiyi = [];
        let dere = 0;
        gor[q0] = 1;
        for (let k = 0; k < li.length; k++) { const q = li[k]; if (ici(q)) for (let d = 0; d < 8; d++) { const r = q + kom[d]; if (ic[r] === sinif) { if (!gor[r]) { gor[r] = 1; li.push(r); } } else if (!ic[r]) kiyi.push(v[r]); else if (ic[r] === 1) dere++; } if (!(k & 4095)) await U.nefes(); }
        if (sinif === 1) { await this._nehirDuzeyi(li, ici, kom, mes, ham); continue; }
        if (dere && li.length < 1500) { for (const q of li) { ic[q] = 1; gor[q] = 0; } continue; }                        // nehre değen küçük gölet nehrin parçasıdır: arada basamak kalmaz
        const a = Float32Array.from(li, (q) => v[q]).sort(), b = Float32Array.from(kiyi).sort(), m = a.length;
        let y = a[(m * 0.3) | 0];
        if (a[(m * 0.75) | 0] - a[(m * 0.25) | 0] > 1 && b.length) y = Math.min(y, b[(b.length * 0.15) | 0] - 0.3);        // küçük havuz, gölet: arazi verisinde düzlük yok
        for (const q of li) L[q] = y;
      }
      // düzey kıyıdan karaya taşınır, arazi biçimlenir
      const k = [];
      tur.set(ic);
      await bol(nz - 2, (j, e) => { for (; j < e; j++) for (let i = 1, q = (j + 1) * nx + 1; i < nx - 1; i++, q++) if (ic[q] && !(ic[q - 1] && ic[q + 1] && ic[q - nx] && ic[q + nx] && ic[q - nx - 1] && ic[q - nx + 1] && ic[q + nx - 1] && ic[q + nx + 1])) k.push(q); }, 128);
      for (let i = 0; i < k.length; i++) { const q = k[i]; if (ici(q)) for (let d = 0; d < 8; d++) { const r = q + kom[d]; if (!ic[r] && L[r] !== L[r] && sd[r] < BANT) { L[r] = L[q]; tur[r] = tur[q]; k.push(r); } } if (!(i & 4095)) await U.nefes(); }
      await bol(N, (q, e) => {
        for (; q < e; q++) {
          if (ic[q]) v[q] = L[q] - Math.min(ic[q] > 1 ? 3 : 2.2, Math.max(0.12, -sd[q] * 0.3));
          else if (L[q] === L[q]) { const s = sd[q], y = Math.min(s, 8); v[q] = Math.max(Math.min(v[q], L[q] + y * 0.6 + (s - y) * 1.3), L[q] + y * 0.22 - (s - y) * 0.4); }
        }
      }, 16384);
    }
    // nehir düzeyi: ağzından (göl, deniz ya da en alçak nokta) su boyunca uzaklığa göre; akış yönünde hep iner. Yanındaki yüksek gölet ağız sayılmaz
    async _nehirDuzeyi(li, ici, kom, mes, ham) {
      const { nx, adim, x0, z0, v, L, sd, ic } = this.I;
      let Lc = NaN, bas = [], enq = li[0], eny = 1e9, gen = 0;
      await bol(li.length, (i, e) => {
        for (; i < e; i++) {
          const q = li[i], y = (ham[q] = Math.min(v[q], C.oku(this.G.yuk, x0 + (q % nx) * adim, z0 + ((q / nx) | 0) * adim)));
          if (y < eny) { eny = y; enq = q; }
          if (-sd[q] > gen) gen = -sd[q];
          if (ici(q)) for (const d of kom) { const r = q + d; if (ic[r] > 1 && Math.abs(L[r] - y) < 2.5 && !(L[r] > Lc)) { if (L[r] !== Lc) { Lc = L[r]; bas = []; } bas.push(q); } }
        }
      }, 4096);
      const bagli = bas.length > 0, ort = Float32Array.from(li, (q) => ham[q]).sort()[(li.length / 2) | 0], yukari = !bagli || ort > Lc - 0.5;
      if (!bagli) bas = [enq];
      const K = [[], [], [], [], [], [], [], []];                                       // uzaklığa göre dönen sepetler (düz adım 5, çapraz 7)
      for (const q of bas) if (mes[q] < 0) { mes[q] = 0; K[0].push(q); }
      for (let t = 0, bos = 0; bos < 8; t++) {
        const S = K[t & 7];
        bos = S.length ? 0 : bos + 1;
        for (const q of S) {
          if (mes[q] !== t || !ici(q)) continue;
          for (let m = 0; m < 8; m++) { const r = q + kom[m], g = t + (m === 1 || m === 3 || m === 4 || m === 6 ? 5 : 7); if (ham[r] === ham[r] && (mes[r] < 0 || mes[r] > g)) { mes[r] = g; K[g & 7].push(r); } }
        }
        S.length = 0;
        if (!(t & 63)) await U.nefes();
      }
      const KUTU = 15, D = [];                                                          // 23 m'lik dilimler
      for (const q of li) { const k = (Math.max(0, mes[q]) / KUTU) | 0; (D[k] || (D[k] = [])).push(ham[q]); }
      await U.nefes();
      let p = [], son = eny;
      for (let k = 0; k < D.length; k++) { if (D[k]) { D[k].sort((a, b) => a - b); son = D[k][(D[k].length * 0.35) | 0]; } p.push(yukari ? son : -son); }
      p = tekduze(p);
      const cok = U.lerp(1.1, 0.15, U.smoothstep(6, 15, gen));                          // dar dere yatağına gömülür
      for (let k = 0; k < p.length; k++) { p[k] = (yukari ? p[k] : -p[k]) - cok; if (bagli) p[k] = yukari ? Math.max(p[k], Lc) : Math.min(p[k], Lc); }
      for (let i = 0; i < 4; i++) for (let k = 1; k < p.length - 1; k++) p[k] = (p[k - 1] + 2 * p[k] + p[k + 1]) / 4;
      if (bagli) p[0] = Lc;
      for (const q of li) { const f = Math.max(0, mes[q]) / KUTU, k = Math.min(p.length - 1, f | 0); L[q] = U.lerp(p[k], p[Math.min(p.length - 1, k + 1)], f - k); }
    }

    /* ---------- yükseklik ve su sorguları ---------- */
    heightAt(x, z) {
      const I = this.I;
      let fx = (x - I.x0) / I.adim, fz = (z - I.z0) / I.adim;
      if (fx < 0) fx = 0; else if (fx > I.nx - 1.0001) fx = I.nx - 1.0001;
      if (fz < 0) fz = 0; else if (fz > I.nz - 1.0001) fz = I.nz - 1.0001;
      const i = fx | 0, j = fz | 0, u = fx - i, w = fz - j, q = j * I.nx + i, v = I.v;
      const a = v[q], b = v[q + 1], c = v[q + I.nx], d = v[q + I.nx + 1];
      return u >= w ? a + (b - a) * u + (d - b) * w : a + (d - c) * u + (c - a) * w;     // ağdaki üçgenlerle aynı bölünme
    }
    suY(x, z) {
      const I = this.I, n = I.nx;
      let fx = (x - I.x0) / I.adim, fz = (z - I.z0) / I.adim;
      if (fx < 0) fx = 0; else if (fx > n - 1.0001) fx = n - 1.0001;
      if (fz < 0) fz = 0; else if (fz > I.nz - 1.0001) fz = I.nz - 1.0001;
      const i = fx | 0, j = fz | 0, q = j * n + i, ic = I.ic;
      if (!(ic[q] | ic[q + 1] | ic[q + n] | ic[q + n + 1])) return null;
      const u = fx - i, w = fz - j, L = I.L, v = I.v, a = L[q], b = L[q + 1], c = L[q + n], d = L[q + n + 1], a1 = v[q], b1 = v[q + 1], c1 = v[q + n], d1 = v[q + n + 1];
      const s = u >= w ? a + (b - a) * u + (d - b) * w : a + (d - c) * u + (c - a) * w, h = u >= w ? a1 + (b1 - a1) * u + (d1 - b1) * w : a1 + (d1 - c1) * u + (c1 - a1) * w;
      return s > h ? s : null;
    }
    zemin(x, z) { const s = this.suY(x, z); return s != null ? s : this.heightAt(x, z); }

    /* ---------- iniş matı ---------- */
    // matın 6 m çevresini düzler; dönen değer matın oturduğu yükseklik. Kıyıda dolgu yapılır, açıkta mat yüzen iskelededir. eskiler: geri almak için
    _duzle(x, z, r, eskiler) {
      const I = this.I, { nx, nz, adim, v, L, sd, ic } = I, su = this.suY(x, z), R = r + 3, kx = (x - I.x0) / adim, kz = (z - I.z0) / adim, k = R / adim;
      if (su != null && sd[U.clamp(Math.round(kz), 0, nz - 1) * nx + U.clamp(Math.round(kx), 0, nx - 1)] < -9) return su + 0.4;
      const i0 = Math.max(0, Math.floor(kx - (R + 26) / adim)), i1 = Math.min(nx - 1, Math.ceil(kx + (R + 26) / adim)), j0 = Math.max(0, Math.floor(kz - (R + 26) / adim)), j1 = Math.min(nz - 1, Math.ceil(kz + (R + 26) / adim));
      let y = 0;
      for (let m = 0; m < 8; m++) y += this.heightAt(x + Math.cos(m * 0.785) * r, z + Math.sin(m * 0.785) * r) / 8;
      const duz = new Set();
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (Math.hypot(kx - U.clamp(kx, i, i + 1), kz - U.clamp(kz, j, j + 1)) < k) { const q = j * nx + i; duz.add(q); duz.add(q + 1); duz.add(q + nx); duz.add(q + nx + 1); }
      for (const q of duz) if (L[q] === L[q]) y = Math.max(y, L[q] + 0.5);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const q = j * nx + i, w = duz.has(q) ? 1 : 1 - U.smoothstep(R + adim, R + 24, Math.hypot(i - kx, j - kz) * adim);
        if (w <= 0) continue;
        if (eskiler) eskiler.push([q, v[q], sd[q], ic[q]]);
        v[q] += (y - v[q]) * w;
        if (w === 1) { sd[q] = Math.max(sd[q], 3); ic[q] = 0; }
      }
      return y;
    }
    // başka bir iniş matı ekler: w.pads[id] = {x, y (üst yüz), z, r}
    padEkle(id, x, z, r) {
      this.padSil(id);
      const es = [], y = this._duzle(x, z, r || 3, es);
      if (es.length) this._tazele(x, z, 40);
      return this._padKoy(id, x, y, z, r || 3, es);
    }
    _padKoy(id, x, y, z, r, es) {
      const p = (this.pads[id] = { x, y: y + 0.02, z, r });
      const yuzer = this.suY(x, z) != null;
      Object.defineProperties(p, { mesh: { value: this._mat(p, yuzer) }, es: { value: es }, isk: { value: yuzer ? r + 1.6 : 0 } });      // isk: yüzen iskelenin yarı boyu
      this.scene.add(p.mesh);
      return p;
    }
    padSil(id) {
      const p = this.pads[id], { v, sd, ic } = this.I;
      if (!p) return;
      this.scene.remove(p.mesh);
      p.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const [q, a, b, c] of p.es) { v[q] = a; sd[q] = b; ic[q] = c; }
      if (p.es.length) this._tazele(p.x, p.z, 40);
      delete this.pads[id];
    }
    _tazele(x, z, r) { for (const p of this.parcalar) if (Math.abs(x - p.cx) < p.boy / 2 + r && Math.abs(z - p.cz) < p.boy / 2 + r) { this._parcaYaz(p); for (const k of ['position', 'normal', 'aEk']) p.mesh.geometry.attributes[k].needsUpdate = true; } }
    // katlanır iniş matı: turuncu yüz, beyaz halka ve H, yansıtıcı şeritler, dikişli koyu kenar
    _mat(p, yuzer) {
      if (!this.matM) {
        const S = 512, cv = UG.tex.canvas(S, S), g = cv.getContext('2d'), R = S / 2;
        const halka = (r, w, c) => { g.beginPath(); g.arc(R, R, r * R, 0, Math.PI * 2); g.strokeStyle = c; g.lineWidth = w * R; g.stroke(); };
        g.fillStyle = '#1d2125'; g.fillRect(0, 0, S, S);
        g.beginPath(); g.arc(R, R, R * 0.93, 0, Math.PI * 2); g.fillStyle = '#e2571c'; g.fill();
        halka(0.74, 0.055, '#f3f1ea');
        g.fillStyle = '#f3f1ea';
        g.fillRect(R * 0.68, R * 0.6, R * 0.17, R * 0.8); g.fillRect(R * 1.15, R * 0.6, R * 0.17, R * 0.8); g.fillRect(R * 0.68, R * 0.92, R * 0.64, R * 0.16);
        for (let i = 0; i < 8; i++) { g.save(); g.translate(R, R); g.rotate((i * Math.PI) / 4 + 0.39); g.fillStyle = '#cfd6da'; g.fillRect(R * 0.82, -R * 0.055, R * 0.075, R * 0.11); g.restore(); }
        g.setLineDash([5, 4]); halka(0.955, 0.006, 'rgba(210,214,216,0.7)'); g.setLineDash([]);
        for (let i = 0; i < 4; i++) {                                                   // katlama izleri: bir yanı aydınlık bir yanı koyu kırışık
          g.save(); g.translate(R, R); g.rotate((i * Math.PI) / 4 + 0.2);
          for (const [o, c] of [[-3, 'rgba(255,255,255,0.13)'], [2, 'rgba(0,0,0,0.20)']]) { g.fillStyle = c; g.fillRect(-R, o, S, 4); }
          g.restore();
        }
        const rn = U.rng(77);
        for (let i = 0; i < 900; i++) { g.fillStyle = rn() < 0.5 ? 'rgba(60,40,20,0.06)' : 'rgba(255,240,220,0.05)'; const q = 2 + rn() * 16; g.fillRect(rn() * S, rn() * S, q, q * (0.3 + rn())); }
        this.matT = this._sil(UG.tex.make(cv, { clamp: true }));
        this.matM = this._sil(new THREE.MeshStandardMaterial({ map: this.matT, roughness: 0.72, metalness: 0, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
        this.matK = this._sil(new THREE.MeshStandardMaterial({ color: U.col(0x24282c), roughness: 0.85, metalness: 0, envMapIntensity: 0.5 }));
      }
      const g = new THREE.Group(), ust = new THREE.Mesh(new THREE.CircleGeometry(p.r, 56), this.matM), yan = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r + 0.02, 0.05, 56, 1, true), this.matK);
      ust.rotation.x = -Math.PI / 2; yan.position.y = -0.025;
      g.position.set(p.x, p.y, p.z); g.add(ust, yan);
      ust.receiveShadow = true;
      if (yuzer) {
        if (!this.iskM) {                                                               // tahta güverte
          const S = 256, cv = UG.tex.canvas(S, S), c = cv.getContext('2d'), rn = U.rng(31);
          for (let i = 0; i < 16; i++) {
            const t = 0.82 + rn() * 0.3;
            c.fillStyle = 'rgb(' + ((148 * t) | 0) + ',' + ((124 * t) | 0) + ',' + ((96 * t) | 0) + ')'; c.fillRect(0, i * 16, S, 16);
            for (let k = 0; k < 14; k++) { c.fillStyle = 'rgba(50,34,20,' + (0.05 + rn() * 0.1) + ')'; c.fillRect(rn() * S, i * 16 + rn() * 15, 20 + rn() * 90, 1); }
            c.fillStyle = 'rgba(26,18,10,0.75)'; c.fillRect(0, i * 16, S, 1.6);
          }
          this.iskM = this._sil(new THREE.MeshStandardMaterial({ map: this._sil(UG.tex.make(cv)), roughness: 0.9, metalness: 0, envMapIntensity: 0.4 }));
        }
        const e = p.r * 2 + 3.2, d = new THREE.Mesh(new THREE.BoxGeometry(e, 0.24, e), this.iskM);
        d.position.y = -0.17; d.castShadow = d.receiveShadow = true;
        g.add(d);
        for (const k of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, e - 0.3, 14), this.matK); f.rotation.z = Math.PI / 2; f.position.set(0, -0.6, k * (e / 2 - 0.6)); g.add(f); }      // dubalar
      }
      g.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
      return g;
    }

    /* ---------- arazi parçaları ---------- */
    async _parcaKur() {
      // bütün ayrıntı düzeyleri tek dizinde: 64², 32², 16² hücre; her parçanın kenarında aşağı sarkan etek (komşu düzeyle arada yarık kalmaz)
      const D = [], K2 = KOSE * KOSE;
      this.lodlar = [1, 2, 4].map((s) => {
        const b = D.length;
        for (let j = 0; j < HUCRE; j += s) for (let i = 0; i < HUCRE; i += s) { const a = j * KOSE + i, c = a + s * KOSE; D.push(a, c, c + s, a, c + s, a + s); }
        for (let k = 0; k < 4; k++) for (let i = 0; i < HUCRE; i += s) {
          const u = [i, KOSE * HUCRE + i, i * KOSE, i * KOSE + HUCRE][k], w = u + s * (k < 2 ? 1 : KOSE), u1 = K2 + k * KOSE + i, w1 = u1 + s;
          if (k === 0 || k === 3) D.push(u, w, w1, u, w1, u1); else D.push(u, w1, w, u, u1, w1);
        }
        return [b, D.length - b];
      });
      const dizin = new THREE.BufferAttribute(new Uint16Array(D), 1), N = K2 + 4 * KOSE;
      await U.nefes();
      for (const p of this.parcalar) {
        const g = this._sil(new THREE.BufferGeometry());
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(N * 4), 4, true));
        g.setAttribute('aEk', new THREE.BufferAttribute(new Uint8Array(N * 4), 4, true));   // x: kıyıya uzaklık, y: arazinin kendi gölgesi, z: su derinliği
        g.setIndex(dizin);
        g.boundingSphere = new THREE.Sphere();
        const m = (p.mesh = new THREE.Mesh(g, this._yerMalz(p)));
        this._parcaYaz(p);
        m.position.set(p.x0, 0, p.z0); m.matrixAutoUpdate = false; m.updateMatrix(); m.receiveShadow = true;
        this.scene.add(m);
        await U.nefes();
      }
    }
    _yerMalz(p) {
      const m = this._sil(new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.5 }));
      if (this.quality === 'dusuk') m.defines.SADE = '';
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.yerU, { uYer: p.yer, uEski: p.eski, uGec: p.gec, uKat: p.kat, uKatE: p.katE });
        yerYama(sh);
      };
      return m;
    }
    _parcaYaz(p) {
      const { nx, nz, adim, v, sd, L, ic } = this.I, A = p.mesh.geometry.attributes, P = A.position.array, N = A.normal.array, E = A.aEk.array, k = 0.5 / adim, K2 = KOSE * KOSE;
      let alt = 1e9, ust = -1e9;
      for (let j = 0, q = 0; j < KOSE; j++) for (let i = 0; i < KOSE; i++, q++) {
        const a = p.kx * HUCRE + i, b = p.kz * HUCRE + j, r = b * nx + a, y = v[r];
        let dx = (v[a < nx - 1 ? r + 1 : r] - v[a ? r - 1 : r]) * k, dz = (v[b < nz - 1 ? r + nx : r] - v[b ? r - nx : r]) * k;
        if (sd[r] < -3) dx = dz = 0;
        const l = 32767 / Math.sqrt(dx * dx + dz * dz + 1);
        P[q * 3] = i * adim; P[q * 3 + 1] = y; P[q * 3 + 2] = j * adim;
        N[q * 4] = -dx * l; N[q * 4 + 1] = l; N[q * 4 + 2] = -dz * l;
        E[q * 4] = U.clamp((sd[r] + 24) / 48, 0, 1) * 255; E[q * 4 + 2] = ic[r] ? U.clamp((L[r] - y) / 4, 0, 1) * 255 : 0;
        if (y < alt) alt = y;
        if (y > ust) ust = y;
      }
      for (let e = 0; e < 4; e++) for (let i = 0; i < KOSE; i++) {
        const s = [i, KOSE * HUCRE + i, i * KOSE, i * KOSE + HUCRE][e], q = K2 + e * KOSE + i;
        for (let m = 0; m < 3; m++) P[q * 3 + m] = P[s * 3 + m];
        P[q * 3 + 1] -= 14;
        for (let m = 0; m < 4; m++) { N[q * 4 + m] = N[s * 4 + m]; E[q * 4 + m] = E[s * 4 + m]; }
      }
      p.alt = alt; p.ust = ust;
      const s = p.mesh.geometry.boundingSphere;
      s.center.set(p.boy / 2, (alt + ust) / 2 - 7, p.boy / 2); s.radius = Math.hypot(p.boy * 0.7072, (ust - alt) / 2 + 7);
    }
    // arazinin kendine düşen gölgesi: önce uzak dağlar, sonra yakın ızgara taranır (dilim dilim; ışık yine değişirse yarım kalan bırakılır)
    async _golgeKur() {
      const I = this.I, d = this.atmo.dir, Y = this.uz, no = (this.golgeN = (this.golgeN || 0) + 1), eski = () => this.bitti || no !== this.golgeN;
      let T = null, f = null;
      if (!this.atmo.night && this.atmo.shadow) {
        if (Y) f = { nx: Y.nx, nz: Y.nz, adim: Y.adim, x0: Y.x0, z0: Y.z0, v: await golgeTara(Y.v, Y.nx, Y.nz, Y.adim, d) };
        const egim = d[1] / Math.hypot(d[0], d[2]), t = this.taban, k = 150 / Math.hypot(d[0], d[2]);
        T = await golgeTara(I.v, I.nx, I.nz, I.adim, d, f && ((i, j) => C.oku(f, I.x0 + i * I.adim + d[0] * k, I.z0 + j * I.adim + d[2] * k) - t - egim * 150));
      }
      for (const p of this.parcalar) {
        if (eski()) return;
        const A = p.mesh.geometry.attributes.aEk, E = A.array;
        for (let q = 0; q < A.count; q++) { const r = this._sira(p, q); E[q * 4 + 1] = T ? U.smoothstep(0.3, 7, T[r] - I.v[r]) * 255 : 0; }
        A.needsUpdate = true;
        await U.nefes();
      }
      if (!this.uzak3) return;
      const A = this.uzak3.geometry.attributes.aEk, P = this.uzak3.geometry.attributes.position.array;
      await bol(A.count, (q, e) => { for (; q < e; q++) { const x = P[q * 3], z = P[q * 3 + 2]; A.array[q * 4 + 1] = f ? U.smoothstep(4, 60, C.oku(f, x, z) - C.oku(Y, x, z)) * 255 : 0; } }, 4096);
      A.needsUpdate = true;
    }
    // parçanın q. köşesinin ızgaradaki sırası (etek köşeleri kenardakiyle aynı)
    _sira(p, q) {
      const K2 = KOSE * KOSE;
      if (q >= K2) { const e = ((q - K2) / KOSE) | 0, i = (q - K2) % KOSE; q = e === 0 ? i : e === 1 ? KOSE * HUCRE + i : e === 2 ? i * KOSE : i * KOSE + HUCRE; }
      return (p.kz * HUCRE + ((q / KOSE) | 0)) * this.I.nx + p.kx * HUCRE + (q % KOSE);
    }

    /* ---------- su yüzü ---------- */
    async _suAgi() {
      const I = this.I, { nx, nz, adim, x0, z0, L, ic, sd } = I, M = UG.tex.map, P = [], E = [], D = [], no = new Int32Array(nx * nz).fill(-1), B = 8;
      const nk = (q) => {
        if (no[q] < 0) { no[q] = P.length / 3; P.push(x0 + (q % nx) * adim, L[q], z0 + ((q / nx) | 0) * adim); E.push(U.clamp((sd[q] + 24) / 48, 0, 1) * 255, ic[q] * 85, 0, 0); }
        return no[q];
      };
      const kare = (q, s) => { const a = nk(q), b = nk(q + s), c = nk(q + s * nx), d = nk(q + s * nx + s); D.push(a, c, d, a, d, b); };
      for (let j = 0; j < nz - 1; j += B) {
        for (let i = 0; i < nx - 1; i += B) {
          const q0 = j * nx + i, y = L[q0];
          let tam = ic[q0] > 0, var_ = false;
          for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) { const q = q0 + b * nx + a; if (ic[q]) var_ = true; if (!ic[q] || Math.abs(L[q] - y) > 0.004) tam = false; }
          if (tam) kare(q0, B);                                                         // açık su: büyük kare
          else if (var_) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) { const q = q0 + b * nx + a; if (ic[q] | ic[q + 1] | ic[q + nx] | ic[q + nx + 1]) kare(q, 1); }
        }
        if (!(j & 31)) await U.nefes();
      }
      const u = (v) => ({ value: v });
      this.waterU = {
        tN: u(M.waterN), sky: u(M.sky_gunduz), time: u(0), deep: u(new THREE.Color()), shallow: u(new THREE.Color()), sunDir: u(new THREE.Vector3(0, 1, 0)), sunCol: u(new THREE.Color()),
        skyB: u(1), fogCol: u(new THREE.Color()), fogDens: u(0.0006), lightK: u(1), uGece: this.yerU.uGece, uSis: this.yerU.uSis, tNoise: this.yerU.tNoise,
        uAy: u(1), uGok: u(new THREE.Color(1, 1, 1)), uDalga: u(1), uYag: UG.YUZEY.uYag || u(0),      // hava.js: gökyüzünün çevrilmesi, yansıma rengi, rüzgâr dalgası, yağmur halkaları
      };
      if (!D.length) return;
      const g = this._sil(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aEk', new THREE.BufferAttribute(new Uint8Array(E), 4, true));
      g.setIndex(new THREE.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(D) : new Uint16Array(D), 1));
      g.computeBoundingSphere();
      const m = this._sil(new THREE.ShaderMaterial({
        uniforms: this.waterU, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
        vertexShader: 'attribute vec4 aEk; varying vec3 vW; varying vec4 vEk; varying float vD;\nvoid main() { vW = position; vEk = aEk; vec4 p = viewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; }',
        fragmentShader: GUR + SU() + 'uniform vec2 uSis; uniform float fogDens; uniform float lightK; varying vec3 vW; varying vec4 vEk; varying float vD;' + SIS + `
void main() {
  float uz = length(cameraPosition - vW), ic = (0.5 - vEk.x) * 48.0, dz = smoothstep(0.75, 0.95, vEk.y);
  vec4 s = suYuzu(vW, (cameraPosition - vW) / uz, uz, mix(0.5, 1.0, max(dz, smoothstep(2.0, 20.0, ic) * 0.5)));
  // kıyıya vuran ince köpük (deniz), durgun suda ıslak kenar
  float dl = ic - 1.6 - 1.3 * sin(time * 0.55 + gu(vW.xz * 0.011) * 14.0), ko = (1.0 - smoothstep(0.0, 1.5, abs(dl))) * smoothstep(0.38, 0.62, gu(vW.xz * 0.21 + time * 0.012)) * dz * (1.0 - smoothstep(300.0, 900.0, uz));
  vec3 c = mix(s.rgb, vec3(0.75) * lightK, ko * 0.6);
  float a = max(s.a, ko * 0.6) * smoothstep(-0.4, 0.5, ic);
  gl_FragColor = vec4(mix(c, fogCol, sisPay(vD, fogDens)), a);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`,
      }));
      this.water = new THREE.Mesh(g, m);
      this.water.matrixAutoUpdate = false; this.water.renderOrder = 1;
      this.scene.add(this.water);
    }

    /* ---------- uzak manzara: ±16 km dağlar ve deniz ---------- */
    async _uzakKur() {
      const I = this.I, D = this.G.yukUzak, KEN = 15500, X = [I.x0, I.x0 + I.kx * I.boy], Z = [I.z0, I.z0 + I.kz * I.boy], u = (v) => ({ value: v });
      this.uzakU = Object.assign({ tYakin: u(null), tOrtu: u(null), uOrtu: u(new THREE.Vector4(0, 0, 1, 1)), uOrtuVar: u(0), uTaban: u(this.taban) }, this.yerU, this.waterU);
      if (!D) return;
      // kaynak basamaklı ve kıyıda gürültülü: deniz sıfıra çekilir, küçük oynamalar ezilir
      const n = D.nx, m = D.nz, enaz = await uc(D.v, n, m, 2, 1), a = new Float32Array(n * m), dn = new Float32Array(n * m);
      await bol(a.length, (q, e) => { for (; q < e; q++) { const s = D.v[q] <= 0 || (D.v[q] < 34 && enaz[q] < -14); a[q] = s ? 0 : D.v[q]; dn[q] = s ? 1 : 0; } }, 16384);
      const y1 = kutu(kutu(a, n, m, 1), n, m, 1), mn = await uc(a, n, m, 1, 1), mx = await uc(a, n, m, 1, -1), v = new Float32Array(n * m);
      await bol(a.length, (q, e) => { for (; q < e; q++) v[q] = a[q] + (y1[q] - a[q]) * (1 - 0.75 * U.smoothstep(30, 140, mx[q] - mn[q])); }, 16384);
      this.uz = { nx: n, nz: m, adim: D.adim, x0: D.x0, z0: D.z0, v };
      const deniz = { nx: n, nz: m, adim: D.adim, x0: D.x0, z0: D.z0, v: kutu(dn, n, m, 1) };
      await U.nefes();
      // yakın alanın kenarına tam oturan, dışa doğru seyrekleşen ızgara
      const enc = { dusuk: 330, orta: 210, yuksek: 160 }[this.quality], cizgi = (a, b, k) => {
        const s = I.boy / 4, L = [], R = [];
        for (let i = 0; i <= k * 4; i++) L.push(a + i * s);
        for (let d = s, t = s; d < KEN + a; t = Math.min(enc, t * 1.1), d += t) L.unshift(a - d);
        for (let d = s, t = s; b + d < KEN; t = Math.min(enc, t * 1.1), d += t) L.push(b + d);
        for (const [e, x] of [[0, -60000], [1, 60000]]) if (e) L.push(x); else L.unshift(x);
        return L;
      };
      const xs = cizgi(X[0], X[1], I.kx), zs = cizgi(Z[0], Z[1], I.kz), nx = xs.length, nz = zs.length, ix = xs.indexOf(X[0]), iz = zs.indexOf(Z[0]), no = new Int32Array(nx * nz).fill(-1);
      const P = [], N = [], E = [], dz = [], t = this.taban, yer = (x, z) => { const q = Math.round((z - I.z0) / I.adim) * I.nx + Math.round((x - I.x0) / I.adim); return I.ic[q] ? I.L[q] : I.v[q]; };
      const nok = (i, j) => {
        const q = j * nx + i;
        if (no[q] >= 0) return no[q];
        let x = xs[i], z = zs[j], h, d = 0;
        const kx = U.clamp(x, X[0], X[1]), kz = U.clamp(z, Z[0], Z[1]), ux = Math.hypot(x - kx, z - kz), ox = U.clamp(x, -KEN, KEN), oz = U.clamp(z, -KEN, KEN), ic = x > X[0] + 1 && x < X[1] - 1 && z > Z[0] + 1 && z < Z[1] - 1;
        if (ux < 1) { h = yer(x, z) - (ic ? 25 : 0); const r = Math.round((z - I.z0) / I.adim) * I.nx + Math.round((x - I.x0) / I.adim); d = I.ic[r] === 3 ? 1 : 0; }      // ic: yakın arazinin altına uzanan pay
        else {
          h = C.oku(this.uz, ox, oz) - t; d = C.oku(deniz, ox, oz);
          if (d > 0.5) h = -t;
          else if (ux < 900) h += (yer(kx, kz) - (C.oku(this.uz, kx, kz) - t)) * (1 - U.smoothstep(0, 900, ux));
          if (x !== ox || z !== oz) h = d > 0.5 ? -t : Math.min(h, 0);
        }
        const e = 130, gx = (C.oku(this.uz, ox + e, oz) - C.oku(this.uz, ox - e, oz)) / (2 * e), gz = (C.oku(this.uz, ox, oz + e) - C.oku(this.uz, ox, oz - e)) / (2 * e), l = 32767 / Math.sqrt(1 + (d > 0.5 ? 0 : gx * gx + gz * gz)), f = d > 0.5 ? 0 : l;
        no[q] = P.length / 3;
        P.push(x, h, z); N.push(-gx * f, l, -gz * f, 0); E.push(d * 255, 0, 0, 0);
        return no[q];
      };
      for (let j = 0; j < nz - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
          if (i > ix && i < ix + I.kx * 4 - 1 && j > iz && j < iz + I.kz * 4 - 1) continue;
          const a = nok(i, j), b = nok(i + 1, j), c = nok(i, j + 1), d = nok(i + 1, j + 1);
          dz.push(a, c, d, a, d, b);
        }
        await U.nefes();
      }
      const g = this._sil(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(N), 4, true)); g.setAttribute('aEk', new THREE.BufferAttribute(new Uint8Array(E), 4, true));
      g.setIndex(new THREE.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(dz) : new Uint16Array(dz), 1));
      const mt = this._sil(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.5 }));
      mt.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.uzakU);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute vec4 aEk;\nvarying vec4 vEk; varying vec3 vWP; varying vec3 vWN;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = position; vEk = aEk; vWN = normal;')
          // kendi derinlik aralığı (20 m – 90 km): önce çizilir, sonra derinlik silinir, yakın dünya üstüne gelir
          .replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = -1.000444 * mvPosition.z - 40.0089;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>' + DOGA + SU() + '\nuniform vec2 uSis;' + SIS + '\nuniform sampler2D tYakin; uniform sampler2D tOrtu; uniform vec4 uOrtu; uniform float uOrtuVar; uniform float uTaban; uniform vec4 uAlan; uniform vec2 cOff; uniform float cStr; uniform float uTermal;\nvarying vec4 vEk; varying vec3 vWP; varying vec3 vWN;')
          .replace('#include <map_fragment>', `
  float gunesPay = 1.0 - vEk.y, uz = length(vViewPosition), dn = smoothstep(0.42, 0.58, vEk.x);
  vec2 ak = clamp(vWP.xz, uAlan.xy + 6.0, uAlan.xy + uAlan.zw - 6.0), au = (ak - uAlan.xy) / uAlan.zw, ou = (vWP.xz - uOrtu.xy) / uOrtu.zw;
  float ku = length(vWP.xz - ak);
  float egim = sqrt(max(0.0, 1.0 - pow(normalize(vWN).y, 2.0))), yuk = vWP.y + uTaban;
  vec3 yer = mix(dogal(vWP.xz, yuk, egim, 1.0 - smoothstep(1500.0, 5000.0, uz), uKent * exp(-ku / 4000.0)), vec3(0.87, 0.89, 0.92), karPay(vWP.xz, yuk, egim));
  yer = mix(yer, ${DENIZ} * (0.94 + 0.12 * gu(vWP.xz * 0.0037)), dn);
  if (uOrtuVar > 0.0) { vec4 o = texture2D(tOrtu, vec2(ou.x, 1.0 - ou.y)); vec2 oe = smoothstep(0.5, 0.44, abs(ou - 0.5)); yer = mix(yer, o.rgb, o.a * uOrtuVar * oe.x * oe.y); }
  yer = mix(yer, texture2D(tYakin, vec2(au.x, 1.0 - au.y), min(6.0, ku / 50.0)).rgb, exp(-ku / mix(650.0, 220.0, uOrtuVar)));
  vec3 tc = pow(max(yer, 0.0), vec3(2.2));
  tc *= 1.0 - smoothstep(0.50, 0.72, gu(vWP.xz * 0.0011 + cOff)) * cStr;
  if (uTermal > 0.5) tc = vec3(mix(0.058, 0.008, dn));
  else tc = mix(tc, vec3(dot(tc, vec3(0.3, 0.59, 0.11))) * vec3(0.82, 0.95, 1.2), 0.65 * uGece) * (1.0 - 0.58 * uGece);
  diffuseColor.rgb = tc;`)
          .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + KENARLI)
          .replace('#include <lights_fragment_begin>', ISIK)
          .replace('#include <tonemapping_fragment>', 'if (dn > 0.0) { vec4 s = suYuzu(vWP, normalize(cameraPosition - vWP), uz, 1.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, s.rgb, s.a * dn); }\n#include <tonemapping_fragment>')
          .replace('#include <fog_fragment>', SISLE);
        if (UG.yuzey) UG.yuzey(sh, { wp: 'vWP', wn: 'vWN', gur: 'tNoise' });
      };
      const k = (this.uzak3 = new THREE.Mesh(g, mt));
      k.frustumCulled = false; k.matrixAutoUpdate = false; k.renderOrder = -9;
      k.onAfterRender = (r) => r.clearDepth();
      this.scene.add(k);
    }
    // yakın alanın küçük resmi: uzak arazi kenardaki rengi buradan sürdürür
    _yakinRenk() {
      const R = this.renderer, L = this.uzakU, al = this.yerU.uAlan.value;
      if (!this.uzak3) return;
      if (!this.kucuk) {
        const m = this._sil(new THREE.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: new THREE.Vector4() }, k: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false,
          vertexShader: 'uniform vec4 a; varying vec2 vU; void main() { vU = position.xy * 0.5 + 0.5; gl_Position = vec4((a.xy + vU * a.zw) * 2.0 - 1.0, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; uniform vec3 k; varying vec2 vU; void main() { gl_FragColor = vec4(texture2D(t, vU).rgb * k, 1.0); }' }));
        const s = new THREE.Scene(), q = new THREE.Mesh(this._sil(new THREE.PlaneGeometry(2, 2)), m);
        q.frustumCulled = false; s.add(q);
        this.kucuk = { s, m, rt: this._sil(new THREE.WebGLRenderTarget(256, 256, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false })) };
        L.tYakin.value = this.kucuk.rt.texture;
      }
      const K = this.kucuk, eski = R.getRenderTarget(), ac = R.autoClear;
      R.autoClear = false; R.setRenderTarget(K.rt);
      for (const p of this.parcalar) {
        if (!p.yer.value) continue;
        K.m.uniforms.t.value = p.yer.value; K.m.uniforms.k.value = p.kat.value;
        K.m.uniforms.a.value.set((p.x0 - al.x) / al.z, 1 - (p.z0 + p.boy - al.y) / al.w, p.boy / al.z, p.boy / al.w);
        R.render(K.s, this.kam0 || (this.kam0 = new THREE.Camera()));
      }
      R.setRenderTarget(eski); R.autoClear = ac;
    }
    // alan dışı için tek kaba uydu örtüsü (z12): n × n karo
    async _uzakOrtu(z, n) {
      if (this.quality === 'dusuk') { z--; n /= 2; }
      const c = this.c, cv = UG.tex.canvas(n * 256, n * 256), g = cv.getContext('2d'), is = [], T = Math.pow(2, z), ax = Math.round(c.mx0 * T) - n / 2, ay = Math.round(c.my0 * T) - n / 2;
      let var_ = 0;
      for (let k = 0; k < n * n; k++) is.push(C.uydu(z, ax + (k % n), ay + ((k / n) | 0)).then((im) => { if (im) { g.drawImage(im, (k % n) * 256, ((k / n) | 0) * 256); var_++; if (im.close) im.close(); } }));
      await Promise.all(is);
      if (!var_ || this.bitti || !this.uzak3) return;
      await this._kare();
      if (this.bitti) return;
      const t = this._sil(UG.tex.make(cv, { clamp: true })), L = this.uzakU;
      this.renderer.initTexture(t);
      L.tOrtu.value = t; L.uOrtu.value.set(c.karoX(z, ax), c.karoZ(z, ay), n * c.boy(z), n * c.boy(z));
    }

    /* ---------- uydusuz zemini boyama ---------- */
    async _boyaKur() {
      const G = this.G, I = this.I, al = this.yerU.uAlan.value, S = this.quality === 'dusuk' ? 512 : 1024, u = (v) => ({ value: v });
      // sınıf haritaları
      const tuval = () => {
        const g = UG.tex.canvas(S, S).getContext('2d');
        g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter';
        g.setTransform(S / al.z, 0, 0, S / al.w, (-al.x * S) / al.z, (-al.y * S) / al.w);
        return g;
      };
      const A = tuval(), B = tuval(), yol = (g, hal) => { g.beginPath(); for (const h of hal) { g.moveTo(h[0], h[1]); for (let i = 2; i < h.length; i += 2) g.lineTo(h[i], h[i + 1]); g.closePath(); } };
      let n = 0;
      for (const o of G.ortu) {
        const r = ORTU[o.alt] || ORTU[o.tur];
        if (!r) continue;
        if (r[0]) { A.fillStyle = r[0]; yol(A, o.hal); A.fill('evenodd'); }
        if (r[1]) { B.fillStyle = r[1]; yol(B, o.hal); B.fill('evenodd'); }
        if (!(++n & 31)) await U.nefes();
      }
      A.strokeStyle = A.fillStyle = '#009'; A.lineWidth = 11; A.lineJoin = 'round';                      // bina çevresi: çiğnenmiş, betonlu zemin
      for (const b of G.yapilar) { yol(A, [b.hal[0]]); A.fill(); A.stroke(); if (!(++n & 127)) await U.nefes(); }
      const doku = (g) => { const t = this._sil(UG.tex.make(g.canvas, { clamp: true, linear: true, noMip: true, aniso: false })); t.flipY = false; return t; };
      // arazi bilgisi: yokuş (normalin yatay bileşeni), yükseklik, kıyıya uzaklık; ayrıca su türü
      const { nx, nz, adim, v, sd, tur } = I, d = new Uint8Array(nx * nz * 4), st = Uint8Array.from(tur, (t) => (t < 2 ? 0 : t === 2 ? 128 : 255));
      let mn = 1e9, mx = -1e9;
      const w = new Float32Array(nx * nz), a2 = adim * 1.414, y = (q, r, u) => { if (w[r] - u > w[q]) w[q] = w[r] - u; };
      await bol(nx * nz, (q, e) => { for (; q < e; q++) { if (v[q] < mn) mn = v[q]; if (v[q] > mx) mx = v[q]; w[q] = sd[q] < 1 - BANT ? -1e4 : sd[q]; } }, 32768);
      // açık suda kıyıya uzaklık 220 m'ye kadar (iki geçişli yayılım): derinlik rengi yavaş değişsin
      await bol(nz - 2, (j, e) => { for (; j < e; j++) for (let i = 1, q = (j + 1) * nx + 1; i < nx - 1; i++, q++) if (w[q] < -20) { y(q, q - 1, adim); y(q, q - nx, adim); y(q, q - nx - 1, a2); y(q, q - nx + 1, a2); } }, 64);
      await bol(nz - 2, (j, e) => { for (; j < e; j++) for (let i = 1, q = (nz - 1 - j) * nx - 2; i < nx - 1; i++, q--) if (w[q] < -20) { y(q, q + 1, adim); y(q, q + nx, adim); y(q, q + nx + 1, a2); y(q, q + nx - 1, a2); } }, 64);
      await bol(nz, (j, e) => {
        for (; j < e; j++) for (let i = 0, q = j * nx; i < nx; i++, q++) {
          const b = Math.abs(sd[q]) < 40 ? 4 : 1, x0 = Math.max(0, i - b), x1 = Math.min(nx - 1, i + b), z0 = Math.max(0, j - b), z1 = Math.min(nz - 1, j + b);       // kıyıda eğim geniş aralıktan: dik yamaç mı, plaj mı
          const gx = (v[j * nx + x1] - v[j * nx + x0]) / ((x1 - x0) * adim), gz = (v[z1 * nx + i] - v[z0 * nx + i]) / ((z1 - z0) * adim), l = 127.5 / Math.sqrt(1 + gx * gx + gz * gz), s = w[q];
          d[q * 4] = 127.5 - gx * l; d[q * 4 + 1] = 127.5 - gz * l; d[q * 4 + 2] = ((v[q] - mn) / (mx - mn + 1)) * 255;
          d[q * 4 + 3] = U.clamp(s < -24 ? 0.25 + (s + 24) / 784 : s / 96 + 0.5, 0, 1) * 255;
        }
      }, 24);
      const veri = (a, b) => { const t = this._sil(new THREE.DataTexture(a, nx, nz, b)); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
      const ortak = { tNoise: this.yerU.tNoise, uNem: this.yerU.uNem, uKent: this.yerU.uKent, uAlan: this.yerU.uAlan, uParca: u(new THREE.Vector4()), uIz: u(new THREE.Vector4(adim, nx, nz, 0)), uYuk: u(new THREE.Vector2(mn + this.taban, mx - mn + 1)), tArazi: u(veri(d, THREE.RGBAFormat)), tTur: u(veri(st, THREE.LuminanceFormat)), tSinA: u(doku(A)), tSinB: u(doku(B)) };
      const malz = (fs, dfn) => this._sil(new THREE.ShaderMaterial({ uniforms: ortak, vertexShader: BOYA_VS, fragmentShader: fs, defines: dfn || {}, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, side: THREE.DoubleSide }));
      const s = new THREE.Scene(), taban = new THREE.Mesh(this._sil(new THREE.PlaneGeometry(2, 2)), malz(BOYA_FS)), g = await this._yolAgi();
      taban.frustumCulled = false; s.add(taban);
      for (let e = 0; e < 3; e++) { const m = new THREE.Mesh(g, malz(YOL_FS, { GECIS: e })); m.frustumCulled = false; m.renderOrder = e + 1; s.add(m); }
      this.boyaci = { s, g, u: ortak };
    }
    // yol ağı: her dilim, çevresinde payı olan bir dörtgen; parçalara göre dizilir
    async _yolAgi() {
      const G = this.G, L = [], dug = new Map(), an = (x, z) => (Math.round(x / 1.5) + 9000) * 20000 + Math.round(z / 1.5) + 9000;
      for (const y of G.yollar) {
        const k = y.alt === 'pedestrian' ? [5, 3, 2.4] : YOL[y.sinif];
        if (!k || y.kopru || y.tunel) continue;
        L.push([k[0], k[1] === 0 && y.tekYon ? 0.3 : k[1], y.rampa ? 2.9 : k[2] * (k[1] === 0 && y.tekYon ? 0.9 : 1), y.p]);
        if (k[1] < 2) for (let i = 0, n = y.p.length; i < n; i += 2) { const a = an(y.p[i], y.p[i + 1]); dug.set(a, (dug.get(a) || 0) + (i === 0 || i === n - 2 ? 1 : 2)); }
      }
      for (const d of G.dereler) if (DERE[d.tur]) L.push([1, 5, DERE[d.tur], d.p]);
      L.sort((a, b) => a[0] - b[0]);
      const P = [], S = [], T = [], I = this.I, K = this.parcalar.map(() => []);
      let n = 0;
      for (const [, tur, w, p] of L) {
        const m = p.length / 2, s = [0], kav = [];
        for (let i = 1; i < m; i++) s.push(s[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]));
        if (tur < 1) for (let i = 0; i < m; i++) if (dug.get(an(p[i * 2], p[i * 2 + 1])) > 2) kav.push(s[i]);
        for (let i = 0; i + 1 < m; i++) {
          const l = s[i + 1] - s[i], e = w + 4;
          if (l < 0.2) continue;
          const ax = p[i * 2], az = p[i * 2 + 1], dx = (p[i * 2 + 2] - ax) / l, dz = (p[i * 2 + 3] - az) / l, v = P.length / 3;
          let ja = 99, jb = 99;
          for (const q of kav) { if (q <= s[i] + 0.01) ja = Math.min(ja, s[i] - q); if (q >= s[i + 1] - 0.01) jb = Math.min(jb, q - s[i + 1]); }
          for (const [a, b] of [[-e, -e], [l + e, -e], [-e, e], [l + e, e]]) { P.push(ax + dx * a - dz * b, 0, az + dz * a + dx * b); S.push(a, b, l, w); T.push(tur, s[i], ja, jb); }
          const bx = ax + dx * l, bz = az + dz * l;
          for (let j = Math.max(0, Math.floor((Math.min(az, bz) - e - I.z0) / I.boy)), je = Math.min(I.kz - 1, Math.floor((Math.max(az, bz) + e - I.z0) / I.boy)); j <= je; j++)
            for (let k = Math.max(0, Math.floor((Math.min(ax, bx) - e - I.x0) / I.boy)), ke = Math.min(I.kx - 1, Math.floor((Math.max(ax, bx) + e - I.x0) / I.boy)); k <= ke; k++) K[j * I.kx + k].push(v, v + 1, v + 3, v, v + 3, v + 2);
        }
        if (!(++n & 63)) await U.nefes();
      }
      const D = [], g = this._sil(new THREE.BufferGeometry());
      this.parcalar.forEach((p, i) => { p.yolB = D.length; for (const v of K[i]) D.push(v); p.yolN = K[i].length; });
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(S), 4)); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(T), 4));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(D), 1));
      return g;
    }
    // parçayı istenen düzeyde boyar (256 << sev piksel)
    _boya(p, sev) {
      const R = this.renderer, B = this.boyaci, n = 256 << sev, eski = R.getRenderTarget(), ac = R.autoClear;
      const rt = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: UG.tex.aniso });
      B.u.uParca.value.set(p.x0, p.z0, p.boy, p.boy / n);
      B.g.setDrawRange(p.yolB, p.yolN);
      R.autoClear = false; R.setRenderTarget(rt);
      R.render(B.s, this.kam0 || (this.kam0 = new THREE.Camera()));
      R.setRenderTarget(eski); R.autoClear = ac;
      return { t: rt.texture, sil: () => rt.dispose() };
    }
    async _tabanBoya() {
      await this._boyaKur();
      for (const p of this.sira) if (!p.taban) { p.taban = this._boya(p, 0); p.en = 2; this._degis(p, p.taban, 0); await U.nefes(); }
    }

    /* ---------- uydu örtüsü: belleğe göre düzeyler ---------- */
    _doku(n) {
      const t = new THREE.DataTexture(null, n, n, THREE.RGBAFormat);                    // boş doku; karolar parça parça yüklenir
      t.encoding = THREE.sRGBEncoding; t.flipY = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = UG.tex.aniso; t.needsUpdate = true;
      this.renderer.initTexture(t);
      return t;
    }
    // tuvali dokunun (x, y) köşesine koyar (y yukarıdan); son: küçük kopyalar da üretilsin
    _koy(t, cv, x, y, son) { t.generateMipmaps = !!son; this.renderer.copyTextureToTexture(new THREE.Vector2(x, t.image.height - y - cv.height), { image: cv }, t); }
    // z16'nın tamamı: önce kalkışın çevresi
    async _tabanUydu() {
      const ac = (n) => { const c = UG.tex.canvas(n, n); return c.getContext('2d', { willReadFrequently: true }); };
      this.ara = this.ara || { k: ac(64), t: ac(256), b: ac(512) };
      const A = this.ara, isle = async (p) => {
        const im = await C.uydu(PZ, p.tx, p.ty);
        if (!im || this.bitti || p.uydu.value) return;
        await U.nefes();
        if (this.bitti) return;
        A.k.drawImage(im, 0, 0, 64, 64);
        p.renkler = A.k.getImageData(0, 0, 64, 64).data;
        p.ort = this._ortRenk(A.k.canvas);
        A.t.drawImage(im, 0, 0);
        if (im.close) im.close();
        const t = this._doku(256), e = p.taban;
        this._koy(t, A.t.canvas, 0, 0, true);
        this._haritaKaro(p, A.t.canvas);
        p.taban = { t, sil: () => t.dispose() }; p.en = 3; p.uydu.value = t; p.uyduVar.value = 1;
        const b = p.doku && p.doku !== e ? e : null;
        this._degis(p, p.taban, 0);
        if (b) b.sil();
      };
      await Promise.race([Promise.all(this.sira.map(isle)), new Promise((r) => setTimeout(r, 15000))]);  // yavaş bağlantıda gerisi uçarken gelir
    }
    _ortRenk(cv) { const g = this.ara.k; if (cv !== g.canvas) g.drawImage(cv, 0, 0, 8, 8); const d = cv !== g.canvas ? g.getImageData(0, 0, 8, 8).data : g.getImageData(0, 0, 64, 64).data, o = [1, 1, 1]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) o[k] += d[i + k] / (d.length / 4); return o; }
    // parçanın görüntüsünü yumuşak geçişle değiştirir; eskisi geçiş bitince silinir (taban kalır)
    _degis(p, d, sev, kat) {
      const e = p.doku && p.doku !== p.taban && p.doku !== d ? p.doku : null, g = this.gecis.find((q) => q.p === p);
      if (g) { if (g.sil) g.sil.sil(); this.gecis.splice(this.gecis.indexOf(g), 1); }
      p.eski.value = p.yer.value || d.t; p.katE.value.copy(p.kat.value);
      if (kat) p.kat.value.set(kat[0], kat[1], kat[2]); else p.kat.value.set(1, 1, 1);
      p.yer.value = d.t; p.doku = d; p.sev = sev;
      if (p.uydu.value) p.uydu.value = d.t;                                             // çatılar da aynı dokuyu okur
      if (this.hazir) { p.gec.value = 0; this.gecis.push({ p, sil: e }); } else { p.gec.value = 1; p.eski.value = d.t; if (e) e.sil(); }
    }
    _kare() { return this.hazir ? new Promise((r) => { this.bekler.push(r); }) : U.nefes(); }        // sıradaki karede bir iş
    // karo yoksa üst karonun ilgili bölümü: {im, x, y, n (kaynak kare), oz (kendi görüntüsü mü)}
    async _karo(z, x, y) {
      for (let k = 0; z - k >= PZ; k++) { const im = await C.uydu(z - k, x >> k, y >> k); if (im) { const n = 256 >> k, m = (1 << k) - 1; return { im, x: (x & m) * n, y: (y & m) * n, n, oz: !k }; } }
      return null;
    }
    // bir parçayı istenen düzeyde indirir, karede bir yükleme ile yerleştirir
    async _yukle(p, sev) {
      if (!p.uydu.value) { if (!this.boyaci) await this._boyaKur(); await this._kare(); if (!this.bitti) this._degis(p, this._boya(p, sev), sev); return; }
      const n = 1 << sev, A = this.ara.b, z = PZ + sev, top = (n * n) / 4, iste = [];
      if (sev === 3 && !(await C.uydu(z, p.tx * n + 3, p.ty * n + 3))) { p.en = 2; return; }                 // bu yerde o ayrıntı yok
      const t = this._doku(n * 256), birak = () => t.dispose(), or = [0, 0, 0];
      let oz = 0;
      const al = (b) => iste[b] || (iste[b] = Promise.all([0, 1, 2, 3].map((k) => this._karo(z, p.tx * n + (b % (n / 2)) * 2 + (k & 1), p.ty * n + ((b / (n / 2)) | 0) * 2 + (k >> 1)))));
      for (let b = 0; b < top; b++) {
        for (let k = b + 1; k < Math.min(top, b + 3); k++) al(k);                       // sonraki iki bölüm önden istenir
        const L = await al(b);
        await this._kare();
        if (this.bitti || p.hd < sev) return birak();
        L.forEach((k, i) => { if (!k) return; A.drawImage(k.im, k.x, k.y, k.n, k.n, (i & 1) * 256, (i >> 1) * 256, 256, 256); if (k.im.close) k.im.close(); if (k.oz) oz++; });
        iste[b] = null;
        const o = this._ortRenk(A.canvas);
        for (let k = 0; k < 3; k++) or[k] += o[k] / top;
        if (b === 1 && !oz) { p.en = sev - 1; return birak(); }
        this._koy(t, A.canvas, (b % (n / 2)) * 512, ((b / (n / 2)) | 0) * 512, b === top - 1);
      }
      if (!oz) { p.en = sev - 1; return birak(); }
      this._degis(p, { t, sil: birak }, sev, [0, 1, 2].map((k) => U.clamp(p.ort[k] / or[k], 0.65, 1.5)));      // başka tarihli çekim: ortalama renk tabanla eşitlenir
    }
    // bellek sınırı içinde hangi parça hangi düzeyde: göze en bulanık görünen önce yükselir
    _planla(x, y, z) {
      const B = BUTCE[this.quality], L = this.parcalar, cok = this.quality === 'yuksek';
      let mb = this.uzakU.tOrtu.value ? 5.6 : 0, z19 = false;
      for (const p of L) { p.uz = Math.hypot(Math.max(p.x0 - x, 0, x - p.x0 - p.boy), Math.max(0, y - p.ust), Math.max(p.z0 - z, 0, z - p.z0 - p.boy)) + 40; p.hd = 0; p.dur = false; mb += MB[0]; }
      for (;;) {
        let e = null, eo = 0.0011;
        for (const p of L) {
          if (p.dur || p.hd >= p.en || (p.hd === 2 && (!cok || z19 || p.uz > 130))) continue;
          const o = (p.boy / (256 << p.hd) / p.uz) * (p.sev > p.hd ? 1.3 : 1);
          if (o > eo) { eo = o; e = p; }
        }
        if (!e) break;
        const ek = MB[e.hd + 1] - (e.hd ? MB[e.hd] : 0);
        if (mb + ek > B) { e.dur = true; continue; }
        mb += ek; e.hd++;
        if (e.hd === 3) z19 = true;
      }
    }
    _akit() {
      if (this.iste) return;
      let e = null, eo = 0, mb = this.uzakU.tOrtu.value ? 5.6 : 0;
      const oran = (p, s) => p.boy / (256 << s) / p.uz;
      for (const p of this.parcalar) { mb += MB[0] + (p.sev ? MB[p.sev] : 0); if (p.hd > p.sev && oran(p, p.sev) > eo) { eo = oran(p, p.sev); e = p; } }
      if (!e) return;
      // yer aç: fazla ayrıntılı kalmış parçalar tabana döner
      const f = this.parcalar.filter((p) => p.sev > p.hd).sort((a, b) => b.uz - a.uz);
      while (f.length && mb + MB[e.hd] - (e.sev ? MB[e.sev] : 0) > BUTCE[this.quality]) { const p = f.shift(); mb -= MB[p.sev]; this._degis(p, p.taban, 0); }
      this.iste = this._yukle(e, e.hd).catch(() => {}).then(() => { this.iste = null; });
    }
    // kalkışın çevresi uçuştan önce netleşir
    async _ilkNet(say) {
      const son = performance.now() + 14000;
      this._planla(0, 3, 0);
      const L = this.sira.filter((p) => p.hd > 0).slice(0, 9);
      for (let i = 0; i < L.length && performance.now() < son; i++) { await this._yukle(L[i], L[i].hd); say((i + 1) / L.length); await U.nefes(); }
    }

    /* ---------- parça sorguları ve harita ---------- */
    parcaAt(x, z) {
      const I = this.I, kx = Math.floor((x - I.x0) / I.boy), kz = Math.floor((z - I.z0) / I.boy);
      return kx < 0 || kz < 0 || kx >= I.kx || kz >= I.kz ? null : this.parcalar[kz * I.kx + kx];
    }
    // uydudaki renk (0..255 kırmızı, yeşil, mavi); görüntü yoksa null
    renk(x, z, out) {
      const p = this.parcaAt(x, z);
      if (!p || !p.renkler) return null;
      const n = 64, i = U.clamp(((x - p.x0) / p.boy) * n | 0, 0, n - 1), j = U.clamp(((z - p.z0) / p.boy) * n | 0, 0, n - 1), q = (j * n + i) * 4;
      out[0] = p.renkler[q]; out[1] = p.renkler[q + 1]; out[2] = p.renkler[q + 2];
      return out;
    }
    // göstergedeki küçük harita: uydu karoları geldikçe aynı tuvale işlenir; yoksa çizgilerden çizilir
    mapCanvas() {
      if (this._map) return this._map;
      const S = 1024, cv = UG.tex.canvas(S, S), g = cv.getContext('2d'), k = S / (this.half * 2), G = this.G;
      this._map = cv; this._mapK = k;
      const cok = (hal, c) => { g.beginPath(); for (const h of hal) { for (let i = 0; i < h.length; i += 2) g.lineTo((h[i] + this.half) * k, (h[i + 1] + this.half) * k); g.closePath(); } g.fillStyle = c; g.fill('evenodd'); };
      g.fillStyle = this.nem > 0.5 ? '#6d7b52' : '#8a8362'; g.fillRect(0, 0, S, S);
      const RENK = { wood: '#43572f', farmland: '#9a9463', grass: '#73824c', wetland: '#5f7552', sand: '#cdbb92', rock: '#a49b8a', ice: '#e4eaee', residential: '#8f887c', industrial: '#908a82', commercial: '#908a82', retail: '#908a82' };
      for (const o of G.ortu) if (RENK[o.tur]) cok(o.hal, RENK[o.tur]);
      for (const s of G.sular) cok(s.hal, '#2f5566');
      for (const b of G.yapilar) cok([b.hal[0]], '#b9b1a4');
      this._mapYol = () => {
        g.lineCap = g.lineJoin = 'round';
        for (const y of G.yollar) {
          const w = YOL[y.sinif];
          if (!w || w[0] < 5 || y.tunel) continue;
          g.beginPath();
          for (let i = 0; i < y.p.length; i += 2) g.lineTo((y.p[i] + this.half) * k, (y.p[i + 1] + this.half) * k);
          g.strokeStyle = w[0] > 7 ? 'rgba(246,236,206,0.72)' : 'rgba(240,238,230,0.38)'; g.lineWidth = Math.max(w[0] > 7 ? 2.2 : 1.1, w[2] * 1.6 * k); g.stroke();
        }
      };
      this._mapYol();
      return cv;
    }
    _haritaKaro(p, im) {
      const g = this.mapCanvas().getContext('2d'), k = this._mapK;
      g.drawImage(im, (p.x0 + this.half) * k, (p.z0 + this.half) * k, p.boy * k + 0.6, p.boy * k + 0.6);
      clearTimeout(this._mapT);
      this._mapT = setTimeout(this._mapYol, 300);                                       // yollar görüntünün üstünde kalsın
    }

    /* ---------- oyunun sorduğu bilgiler: arazi, yapılar ve ağaçlar birlikte ---------- */
    surfaceBelow(x, z, y) {
      let s = this.heightAt(x, z);
      for (const k in this.pads) { const p = this.pads[k], dx = x - p.x, dz = z - p.z, h = dx * dx + dz * dz < p.r * p.r ? p.y : Math.abs(dx) < p.isk && Math.abs(dz) < p.isk ? p.y - 0.05 : -1e9; if (h > s && h <= y + 0.7) s = h; }
      for (const e of this.ekler) if (e.yuzey) { const h = e.yuzey(x, z, y); if (h > s) s = h; }
      return s;
    }
    hit(px, py, pz, rad, out) {
      for (const e of this.ekler) if (e.carp) { const r = e.carp(px, py, pz, rad, out); if (r) return r; }
      return null;
    }
    losBlocked(ax, ay, az, bx, by, bz) {
      if (super.losBlocked(ax, ay, az, bx, by, bz)) return true;
      for (const e of this.ekler) if (e.gorus && e.gorus(ax, ay, az, bx, by, bz)) return true;
      return false;
    }
    // çevrede (r metre) en yüksek nokta: kapı ve uçuş yolu yükseklikleri buna göre seçilir
    enYuksek(x, z, r) {
      let h = this.zemin(x, z);
      for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) h = Math.max(h, this.heightAt(x + a, z + b));
      for (const e of this.ekler) if (e.enYuksek) h = Math.max(h, e.enYuksek(x, z, r));
      return h;
    }

    /* ---------- ışık, hava, ayar ---------- */
    _sky() {
      super._sky();
      const u = this.skyU, m = this.sky.material;
      u.uGece = this.yerU.uGece; u.pus = u.uHz || { value: 11 };                       // pus: sisli havada pusun gökyüzüne tırmanışı
      m.fragmentShader = 'uniform float uGece;' + (u.uHz ? '' : ' uniform float pus;') + GOK + m.fragmentShader.replace('max(d.y, 0.0) * 11.0', 'max(d.y, 0.0) * pus')
        .replace('vec3(2.2)) * bright;', `$&
  if (uGece > 0.5) {                                                                    // yıldızlar: gök küresi hücrelerinde birer nokta
    c = gokGece(d);
    vec3 q = d * 95.0, h = floor(q), o = q - h - 0.5;
    float r = fract(sin(dot(h, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    c += vec3(0.85, 0.92, 1.0) * step(0.985, r) * smoothstep(0.34, 0.05, length(o)) * pow(fract(r * 977.0), 3.0) * 0.9 * smoothstep(0.02, 0.35, d.y);
  }`);
    }
    setQuality(q) {
      super.setQuality(q);
      for (const p of this.parcalar) if (p.mesh) {
        const m = p.mesh.material, s = this.quality === 'dusuk';
        if (s === ('SADE' in m.defines)) continue;
        if (s) m.defines.SADE = ''; else delete m.defines.SADE;
        m.needsUpdate = true;
      }
      for (const e of this.ekler) if (e.kalite) e.kalite(this.quality);
    }
    setAtmosphere(ad) {
      super.setAtmosphere(ad);
      if (this.parcalar.length && this.parcalar[0].mesh) this.golgeIs = this._golgeKur();
      if (this.atmo.night && !this.yerU.tLamba.value) this._lambaKur();
    }
    _apply() {
      super._apply();
      const a = this.atmo, t = this.thermal, f = this.scene.fog, W = this.waterU, Y = this.yerU, yo = U.smoothstep(0.0012, 0.004, f.density);
      if (!Y) return;
      // açık havada görüş uzar: dağlar görünür; sis ve yağmurda aynen kalır
      if (!t) f.density *= U.lerp(0.36, 1, yo);
      Y.uSis.value.set(0.85 + 60 * yo, (1 - yo) * 0.000022);
      Y.uGece.value = a.night && !t ? 1 : 0; Y.uTermal.value = t ? 1 : 0;
      this.skyU.haze.value = Math.max(this.skyU.haze.value, a.night ? 0.5 : 0.62);
      this.skyU.pus.value = Math.min(a.pus || 11, U.lerp(11, 2.2, yo));
      if (W) W.fogDens.value = f.density;
      if (!this.post) ekranRengi(f.color, this.renderer.toneMappingExposure);           // düz çizimde sis, ton eşlemeden sonra katılır: rengi önceden eşle
      for (const e of this.ekler) if (e.hava) e.hava(a, t);
    }
    // gece yol boyu lamba ışığı: araziye işlenen tek kanallı harita
    _lambaKur() {
      const S = this.quality === 'dusuk' ? 512 : 1024, al = this.yerU.uAlan.value, g = UG.tex.canvas(S, S).getContext('2d'), k = S / al.z, h = UG.tex.canvas(32, 32), hg = h.getContext('2d'), gr = hg.createRadialGradient(16, 16, 0, 16, 16, 16);
      for (const [o, v] of [[0, 255], [0.25, 150], [0.6, 36], [1, 0]]) gr.addColorStop(o, 'rgba(255,255,255,' + v / 255 + ')');
      hg.fillStyle = gr; hg.fillRect(0, 0, 32, 32);
      g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter';
      for (const y of this.G.yollar) {
        const w = YOL[y.sinif];
        if (!w || w[1] > 1 || y.tunel) continue;
        let kal = 12, yan = 1;
        for (let i = 0; i + 3 < y.p.length; i += 2) {
          const ax = y.p[i], az = y.p[i + 1], dx = y.p[i + 2] - ax, dz = y.p[i + 3] - az, l = Math.hypot(dx, dz) || 1;
          for (; kal < l; kal += 34) {
            const x = ax + (dx * kal) / l - (dz / l) * w[2] * yan, z = az + (dz * kal) / l + (dx / l) * w[2] * yan, s = Math.max(w[1] === 0 ? 0.75 : 0, U.smoothstep(0.02, 0.1, this._yogun(x, z)) * 0.6), r = (w[1] === 0 ? 19 : 14) * k;
            yan = -yan;
            if (s > 0.05) { g.globalAlpha = s; g.drawImage(h, (x - al.x) * k - r, (z - al.y) * k - r, r * 2, r * 2); }
          }
          kal -= l;
        }
      }
      const t = this._sil(UG.tex.make(g.canvas, { clamp: true, linear: true, aniso: false }));
      t.flipY = false; t.format = THREE.LuminanceFormat; this.yerU.tLamba.value = t;
    }
    // gölge haritası uçuş yüksekliğine göre genişler (basamaklı; doku adımına oturur, titremez)
    focusShadow(p, range) {
      if (p) return super.focusShadow(p, range);
      this.shFocus = null;
      if (!this.Q.shadow) return;
      const sh = this.sun.shadow, c = sh.camera, r = this.golgeR || 62;
      c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 500 + r * 4;
      c.updateProjectionMatrix();
      sh.bias = (-0.09 - r * 0.0012) / c.far; sh.normalBias = 0.05 + r * 0.0006;
    }
    updateShadow(camera) {
      if (this.shFocus || !this.Q.shadow || !this.sun.castShadow) return super.updateShadow(camera);
      const k = camera.position, h = k.y - this.heightAt(k.x, k.z), enc = this.quality === 'yuksek' ? 460 : 310;
      let r = this.golgeR;
      if (h > r * 0.8 && r < enc) r *= 1.5; else if (r > 63 && h < r * 0.42) r /= 1.5;
      if (r !== this.golgeR) { this.golgeR = r; this.focusShadow(null); }
      const a = this.atmo.dir, d = this._sv.set(a[0], a[1], a[2]).normalize(), fw = this._sc.set(0, 0, -1).applyQuaternion(camera.quaternion), X = this._sx.set(d.z, 0, -d.x).normalize(), Y = this._sy.crossVectors(d, X).normalize();
      const cx = k.x + fw.x * r * 0.62, cz = k.z + fw.z * r * 0.62, cy = Math.min(k.y, this.heightAt(cx, cz) + 12), step = (r * 2) / this.Q.shadow, u = 250 + r * 2;
      const sx = Math.round((cx * X.x + cy * X.y + cz * X.z) / step) * step, sy = Math.round((cx * Y.x + cy * Y.y + cz * Y.z) / step) * step, sz = cx * d.x + cy * d.y + cz * d.z, s = this.sun;
      s.target.position.set(X.x * sx + Y.x * sy + d.x * sz, X.y * sx + Y.y * sy + d.y * sz, X.z * sx + Y.z * sy + d.z * sz);
      s.position.copy(s.target.position).addScaledVector(d, u);
      s.target.updateMatrixWorld();
    }

    update(dt, camera) {
      const V = UG.WORLD.VEG, k = camera.position, L = this.parcalar, sic = this._kk.distanceToSquared(k) > 1600;      // sic: kamera sıçradı (yeniden doğma, sahne geçişi)
      this._kk.copy(k);
      this.time += dt;
      this.sky.position.copy(k);
      this.updateShadow(camera);
      this.skyU.cTime.value = this.time;
      V.uTime.value = this.time; V.cOff.value.set(this.time * 0.0034, this.time * 0.0021);
      if (this.waterU) this.waterU.time.value = this.time;
      if (this.uzakU && this.uzakU.tOrtu.value && this.uzakU.uOrtuVar.value < 1) this.uzakU.uOrtuVar.value = Math.min(1, this.uzakU.uOrtuVar.value + dt * 0.7);
      const b = this.bekler.shift();
      if (b) b();
      for (let i = this.gecis.length - 1; i >= 0; i--) {
        const g = this.gecis[i];
        if ((g.p.gec.value += dt * 1.6) < 1) continue;
        g.p.gec.value = 1; g.p.eski.value = g.p.yer.value;
        if (g.sil) g.sil.sil();
        this.gecis.splice(i, 1);
      }
      if (sic || !(this.kareN++ & 7)) {                                                      // ağ ayrıntısı uzaklığa göre
        const e = this.quality === 'dusuk' ? 0.62 : 1;
        for (let i = 0; i < L.length; i++) {
          const p = L[i], d = Math.hypot(Math.max(p.x0 - k.x, 0, k.x - p.x0 - p.boy), Math.max(p.z0 - k.z, 0, k.z - p.z0 - p.boy)), a = p.lod < 0 ? 0 : 30, l = d < 420 * e + (p.lod === 0 ? a : 0) ? 0 : d < 1150 * e + (p.lod === 1 ? a : 0) ? 1 : 2;
          if (l !== p.lod) { p.lod = l; p.mesh.geometry.setDrawRange(this.lodlar[l][0], this.lodlar[l][1]); }
        }
      }
      if (this.hazir && ((this.planT = (this.planT || 0) - dt) <= 0 || sic)) {                   // uydu: gidilen yere iki saniye önden bakar
        this.planT = 0.4;
        const h = this._bo.subVectors(k, this._bk).multiplyScalar(2 / 0.4);
        if (h.length() > 90) h.set(0, 0, 0);
        this._bk.copy(k);
        this._planla(k.x + h.x, k.y + h.y, k.z + h.z);
        this._akit();
        if (this.uyduBekle !== false && !L[0].uydu.value && (this.uyduT = (this.uyduT || 0) + 1) % 60 === 0) this._yenidenDene();
      }
      if (this.traffic) this.updateTraffic(dt);
      for (const e of this.ekler) if (e.guncelle) e.guncelle(dt, camera);
    }
    // bağlantı sonradan gelirse uydu örtüsü de gelir
    async _yenidenDene() {
      const p = this.sira[0], im = await C.uydu(PZ, p.tx, p.ty);
      if (im && !this.bitti) { this.uyduBekle = false; await this._tabanUydu(); if (!this.bitti) this._yakinRenk(); }
    }
    // belleği boşalt (başka yere geçerken)
    birak() {
      this.bitti = true; this.hazir = false;
      clearTimeout(this._mapT);
      for (const r of this.bekler) r();
      for (const e of this.ekler) if (e.birak) e.birak();
      for (const g of this.gecis) if (g.sil) g.sil.sil();
      for (const p of this.parcalar) { if (p.doku) p.doku.sil(); if (p.taban && p.taban !== p.doku) p.taban.sil(); p.uydu.value = p.yer.value = p.eski.value = null; }
      for (const o of this.at) o.dispose();
      if (this.sky) this.sky.material.dispose();
      this.scene.traverse((o) => { if (o.geometry && !o.isSprite && !o.geometry.userData.shared) o.geometry.dispose(); });
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      this.scene.userData.bitti = true;
      this.parcalar = []; this.sira = []; this.ekler = []; this.gecis = []; this.bekler = []; this.at = []; this._map = null;
    }
  }
  UG.GercekDunya = GercekDunya;

  /* yeri kur ve uçulacak dünya yap. o: {lat, lon, ad, yari, ilerleme(oran, metin)} */
  UG.gercekAc = async (o) => {
    const say = o.ilerleme || (() => {}), game = UG.game;
    const G = await C.yukle(Object.assign({}, o, { ilerleme: (a, m) => say(a * 0.45, m) }));
    const w = new GercekDunya(UG.renderer, game.world.quality);
    try { await w.kur(G, (a, m) => say(0.45 + a * 0.55, m)); } catch (e) { w.birak(); throw e; }
    const eski = game.world;
    game.sahaSec(w);
    if (eski.gercek) eski.birak();
    return w;
  };
  // eğitim sahasına dön (kurulan yer istenirse bellekte kalır)
  UG.anaSahayaDon = () => { if (UG.game.world !== UG.anaDunya) UG.game.sahaSec(UG.anaDunya); };
})();
