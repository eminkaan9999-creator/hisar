/* HİSAR UÇAN GÖZ — kamera görüntüsü: sahne önce geniş aralıklı (HDR) ara belleğe çizilir; sonra ışık parlaması,
   otomatik pozlama, film eğrisi, renk işleme, keskinlik, köşe kararması, sensör greni ve termal görünüm uygulanır.

   game.fx alanları (hepsi kendiliğinden 0 ya da 'hd'; o zaman görüntü ve maliyet değişmez):
     goruntu  'hd' | 'analog' (eski tip pilot ekranı) | 'gri' (siyah beyaz, geceyi gören kamera) | 'sayisal' (zayıflayınca donar, bloklanır)
     glitch   0..1 sinyal bozulması
     damla    0..1 mercekte yağmur, buz 0..1 kenarda kırağı, akis Vector3: merceğe göre hava akışı (kamera ekseninde, m/sn)
     mercek   0..1 gövdeye sabit geniş açılı kamera: kenarlar bükülür, sarsıntı bulanıklaşır. Ekrana işaret koyanlar UG.post.buk(v) ile yerini düzeltir. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  UG.POSTU = { value: 0 };   // parlayan malzemelerin (LED, lamba) kazancı: görüntü işleme açıkken 1

  const VS = 'varying vec2 vUv;\nvoid main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const LUM = 'const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);\n';

  // parlak yerleri ayıkla (yarı çözünürlük); alfa kanalında ortalama parlaklığın logaritması taşınır
  const FS_PRE = LUM + [
    'uniform sampler2D tScene; uniform sampler2D tExp; uniform vec2 uSrc; uniform float uExp; uniform float uThr; uniform float uKnee;',
    'void tap(vec2 uv, float e, inout vec3 acc, inout float ll) {',
    '  vec3 c = clamp(texture2D(tScene, uv).rgb, 0.0, 64.0);',
    '  ll += log2(max(dot(c, LUM), 0.0005));',
    '  c *= e;',
    '  float br = max(c.r, max(c.g, c.b));',
    '  float s = clamp(br - uThr + uKnee, 0.0, 2.0 * uKnee);',
    '  s = s * s / (4.0 * uKnee + 0.0001);',
    '  acc += min(c * (max(s, br - uThr) / max(br, 0.0001)), vec3(10.0));',
    '}',
    'void main() {',
    '  float e = uExp * texture2D(tExp, vec2(0.5)).r;',
    '  vec2 b = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uSrc;',
    '  vec3 acc = vec3(0.0); float ll = 0.0;',
    '  tap(b, e, acc, ll); tap(b + vec2(uSrc.x, 0.0), e, acc, ll); tap(b + vec2(0.0, uSrc.y), e, acc, ll); tap(b + uSrc, e, acc, ll);',
    '  gl_FragColor = vec4(acc * 0.25, ll * 0.25);',
    '}',
  ].join('\n');

  // küçültme ve büyütme: az örnekle geniş, yumuşak bulanıklık
  const FS_DOWN = [
    'uniform sampler2D tSrc; uniform vec2 uHp; varying vec2 vUv;',
    'void main() {',
    '  vec4 s = texture2D(tSrc, vUv) * 4.0;',
    '  s += texture2D(tSrc, vUv - uHp); s += texture2D(tSrc, vUv + uHp);',
    '  s += texture2D(tSrc, vUv + vec2(uHp.x, -uHp.y)); s += texture2D(tSrc, vUv - vec2(uHp.x, -uHp.y));',
    '  gl_FragColor = s * 0.125;',
    '}',
  ].join('\n');
  const FS_UP = [
    'uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 uHp; uniform float uW; varying vec2 vUv;',
    'void main() {',
    '  vec3 s = texture2D(tSrc, vUv + vec2(-uHp.x * 2.0, 0.0)).rgb + texture2D(tSrc, vUv + vec2(uHp.x * 2.0, 0.0)).rgb;',
    '  s += texture2D(tSrc, vUv + vec2(0.0, uHp.y * 2.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, -uHp.y * 2.0)).rgb;',
    '  s += (texture2D(tSrc, vUv + vec2(-uHp.x, uHp.y)).rgb + texture2D(tSrc, vUv + uHp).rgb + texture2D(tSrc, vUv + vec2(uHp.x, -uHp.y)).rgb + texture2D(tSrc, vUv - uHp).rgb) * 2.0;',
    '  gl_FragColor = vec4(texture2D(tBase, vUv).rgb + s * (uW / 12.0), 1.0);',
    '}',
  ].join('\n');

  // otomatik pozlama: bakılan yer ortalamadan parlaksa kıs, karanlıksa aç (gerçek kamera gibi, yumuşak geçişle)
  const FS_ADAPT = [
    'uniform sampler2D tSrc; uniform sampler2D tPrev; uniform float uK; uniform float uKs; uniform float uStr; uniform float uLim; uniform float uReset;',
    'void main() {',
    '  float a = 0.0, ws = 0.0;',
    '  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {',
    '    vec2 p = (vec2(float(i), float(j)) + 0.5) * 0.25;',
    '    float w = 1.0 - 0.9 * distance(p, vec2(0.5));',
    '    a += texture2D(tSrc, p).a * w; ws += w;',
    '  }',
    '  a /= ws;',
    '  if (!(a > -20.0 && a < 20.0)) a = -1.0;',
    '  vec4 pv = texture2D(tPrev, vec2(0.5));',
    '  bool bad = !(pv.r > 0.05 && pv.r < 16.0) || !(pv.g > -20.0 && pv.g < 20.0);',
    '  float slow = (uReset > 0.5 || bad) ? a : mix(pv.g, a, uKs);',
    '  float tgt = exp2(clamp((slow - a) * uStr, -uLim, uLim));',
    '  float e = (uReset > 0.5 || bad) ? tgt : mix(pv.r, tgt, uK);',
    '  gl_FragColor = vec4(e, slow, 0.0, 1.0);',
    '}',
  ].join('\n');

  const FS_FINAL = LUM + [
    'uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tExp;',
    'uniform vec2 uPx; uniform float uExp; uniform float uBloom; uniform float uSharp; uniform float uGrain; uniform float uVig; uniform float uTime;',
    'uniform float uSat; uniform float uCon; uniform float uTherm; uniform float uGlitch; uniform float uCA; uniform vec3 uShadow; uniform vec3 uHigh;',
    '#ifdef EK',
    'uniform sampler2D tDamla; uniform sampler2D tGur; uniform vec4 uEk; uniform vec4 uSars;',                    // uEk: bükülme, damla, kırağı, en/boy; uSars: kare içindeki kayma (x, y), dönme, var mı
    '#endif',
    '#if defined(EK) || defined(SAYISAL)',
    '#define PX px',
    '#else',
    '#define PX uPx',
    '#endif',
    '#ifdef ANALOG',
    'uniform vec4 uYol;',                                                                                         // satır sayısı, renk, örnek aralığı, kum tanesi sayısı
    '#endif',
    'varying vec2 vUv;',
    'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'vec3 fit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }',
    'vec3 aces(vec3 c) {',
    '  const mat3 A = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));',
    '  const mat3 B = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));',
    '  return clamp(B * fit(A * (c / 0.6)), 0.0, 1.0);',
    '}',
    'vec3 ton(vec3 c) { c = aces(c); return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }',
    'void main() {',
    '  vec2 uv = vUv;',
    '#if defined(EK) || defined(SAYISAL)',
    '  vec2 px = uPx;',
    '#endif',
    '#ifdef EK',
    '  vec2 q = uv - 0.5, en = vec2(uEk.w, 1.0), dn = vec2(0.0); float da = 0.0, dk = 0.0, bz = 0.0, bk = 0.0;',
    '  uv = 0.5 + q * (1.0 + uEk.x * dot(q * en, q * en)) / (1.0 + uEk.x * 0.25 * (uEk.w * uEk.w + 1.0));',       // varil: köşeler yerinde kalır
    '  if (uEk.y > 0.0) { vec4 t = texture2D(tDamla, vUv); dn = (t.xy - 0.5 * t.a) * 2.0; dk = t.z; da = t.a; uv = mix(uv, vec2(0.5), 0.35 * da) - dn / en * 0.5; if (da > 0.0) uv = 1.0 - abs(1.0 - abs(uv)); }',   // damla küçük bir mercektir: arkasını ters gösterir
    '  if (uEk.z > 0.0) {',
    '    vec2 k = q * q * 4.0; k *= k;',
    '    float g1 = texture2D(tGur, vUv * en * 1.3).r, g2 = texture2D(tGur, vUv * en * 5.3 + 0.4).r;',
    '    bz = smoothstep(1.10 - 0.42 * uEk.z, 1.42 - 0.40 * uEk.z, sqrt(sqrt(k.x + k.y)) + (g1 - 0.5) * 0.8 + (g2 - 0.5) * 0.3);',
    '    bk = 1.0 - smoothstep(0.0, 0.13, abs(g2 - 0.5)); uv += (vec2(g2, g1) - 0.5) * 0.06 * bz;',                // buz kristali damarları
    '  }',
    '  px *= 1.0 + 4.0 * max(da, bz);',
    '#endif',
    '#ifdef SAYISAL',
    '  if (uGlitch > 0.02) {',                                         // sayısal hat: önce görüntü kabalaşır, sonra bloklar yerinden oynar
    '    vec2 ka = uPx * (1.0 + floor(uGlitch * 7.0)); uv = (floor(uv / ka) + 0.5) * ka; px = max(px, ka * 0.3);',
    '    float t = floor(uTime * 9.0); vec2 bs = floor(vec2(uPx.y / uPx.x, 1.0) * 20.0), blk = floor(uv * bs);',
    '    float h1 = hash(blk + t * 7.0), h2 = hash(vec2(floor(blk.y * 0.5) + 3.0, t));',
    '    if (h2 < uGlitch * uGlitch * 0.8) uv.x += (hash(vec2(h2 * 91.0, t)) - 0.5) * 0.22 * uGlitch;',
    '    if (h1 < uGlitch * uGlitch * 0.7) { vec2 b2 = bs * 2.0; uv = (floor(uv * b2) + 0.5) / b2 + (vec2(hash(blk + 3.1), hash(blk + t)) - 0.5) * 0.14; }',
    '  }',
    '#elif defined(ANALOG)',
    '  float g = uGlitch, st = floor(vUv.y * uYol.x), kr = floor(uTime * 25.0), bt = hash(vec2(floor(vUv.y * 7.0 + uTime * 2.3), floor(uTime * 5.0))), ban = step(1.0 - 0.6 * g * g, bt);',
    '  uv.y = (floor(uv.y * uYol.x) + 0.5) / uYol.x;',                 // satır titremesi; sinyal düştükçe yana kayan bantlar
    '  uv.x += (hash(vec2(st, kr)) - 0.5) * (0.0010 + 0.014 * g * g + 0.07 * ban * g) + ban * (hash(vec2(bt, 4.0)) - 0.5) * 0.28 * g;',
    '#else',
    '  if (uGlitch > 0.001) {',                                        // zayıf sinyal: satır kayması ve bloklanma
    '    float t = floor(uTime * 14.0), row = floor(uv.y * 26.0);',
    '    if (hash(vec2(row, t)) < uGlitch * 0.55) uv.x += (hash(vec2(row * 3.7, t + 5.0)) - 0.5) * 0.12 * uGlitch;',
    '    vec2 blk = floor(uv * vec2(40.0, 22.0));',
    '    if (hash(blk + t) < uGlitch * 0.35) uv = (blk + 0.5) / vec2(40.0, 22.0);',
    '  }',
    '#endif',
    '#ifdef ANALOG',                                                   // yatayda düşük çözünürlük; renk daha da kaba ve sağa akar
    '  vec2 ax = vec2(uYol.z, 0.0);',
    '  vec3 n = (texture2D(tScene, uv - ax * 1.8).rgb + texture2D(tScene, uv + ax * 1.8).rgb) * 0.5, c = mix(texture2D(tScene, uv).rgb, n, 0.45);',
    '  vec3 rk = (texture2D(tScene, uv - ax).rgb + texture2D(tScene, uv - ax * 4.0).rgb + texture2D(tScene, uv - ax * 7.0).rgb + texture2D(tScene, uv - ax * 10.0).rgb) * 0.25;',
    '#else',
    '  vec3 c = texture2D(tScene, uv).rgb;',
    '  vec3 n = (texture2D(tScene, uv + vec2(PX.x, 0.0)).rgb + texture2D(tScene, uv - vec2(PX.x, 0.0)).rgb + texture2D(tScene, uv + vec2(0.0, PX.y)).rgb + texture2D(tScene, uv - vec2(0.0, PX.y)).rgb) * 0.25;',
    '#endif',
    '#ifdef EK',
    '  if (uSars.w > 0.5) {',                                          // sarsıntı ve hızlı dönüş: kare süresince kayan görüntü
    '    vec2 sv = uSars.xy + vec2(-q.y / en.x, q.x * en.x) * uSars.z; float jt = hash(gl_FragCoord.xy + fract(uTime * 3.7) * 61.0) - 0.5;',
    '    for (int i = 0; i < 6; i++) c += texture2D(tScene, uv + sv * ((float(i) + 0.5 + jt) / 6.0 - 0.5)).rgb;',
    '    c /= 7.0; n = mix(n, c, 0.85);',
    '  }',
    '#endif',
    '  float lc = dot(c, LUM), ln = dot(n, LUM);',
    '  vec3 sharp = c * clamp(1.0 + uSharp * (lc - ln) / max(lc + ln, 0.02) * 2.0, 0.6, 1.6);',
    '  c = mix(sharp, mix(c, n, 0.75), uTherm);',                      // termal sensör düşük çözünürlüklüdür: keskinleştirme yerine yumuşat
    '#ifdef SAYISAL',
    '  c = mix(c, n, min(1.0, uGlitch * 3.0));',
    '#endif',
    '#ifdef EK',
    '  c = mix(c, n, max(da, bz) * 0.85);',
    '#endif',
    '  vec2 d = uv - 0.5;',
    '#ifdef CA',
    '  vec2 o = d * dot(d, d) * uCA;',
    '  c.r = mix(c.r, texture2D(tScene, uv + o).r, 0.8); c.b = mix(c.b, texture2D(tScene, uv - o).b, 0.8);',
    '#endif',
    '#ifdef ANALOG',
    '  vec2 vd = vUv - 0.5; rk = ton(clamp(rk, 0.0, 64.0) * (uExp * texture2D(tExp, vec2(0.5)).r) * (1.0 - uVig * 4.0 * dot(vd, vd) * dot(vd, vd))); rk -= dot(rk, LUM);',
    '#endif',
    '  c = clamp(c, 0.0, 64.0) * (uExp * texture2D(tExp, vec2(0.5)).r);',
    '  c += texture2D(tBloom, uv).rgb * uBloom;',
    '  float rr = dot(d, d) * 2.0;',
    '  c *= 1.0 - uVig * rr * rr;',
    '  c = aces(c);',
    '  c = mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));',
    '  float l = dot(c, LUM);',
    '  c = mix(c, c * c * (3.0 - 2.0 * c), uCon);',
    '  c = mix(vec3(l), c, uSat) * mix(uShadow, uHigh, smoothstep(0.0, 1.0, l));',
    '  float gr = hash(gl_FragCoord.xy + fract(uTime * 7.31) * vec2(173.0, 291.0)) - 0.5;',
    '  if (uTherm > 0.5) {',
    '    l = smoothstep(0.03, 0.9, dot(c, LUM) + gr * 0.05);',
    '    c = mix(vec3(0.0, 0.065, 0.028), vec3(0.14, 0.93, 0.34), l);',
    '    c = mix(c, vec3(0.86, 1.0, 0.9), smoothstep(0.7, 1.0, l));',
    '#ifdef ANALOG',
    '    rk = c - dot(c, LUM);',
    '#endif',
    '  } else c += gr * uGrain * (1.0 - 0.55 * l);',
    '#ifdef ANALOG',
    '  float y = dot(c, LUM) * 0.90 + 0.05, sn = hash(vec2(st, kr));',
    '  float gu = hash(vec2(floor(vUv.x * uYol.w), st) + kr * vec2(31.0, 17.0)) - 0.5, ye = hash(vec2(floor(vUv.x * uYol.w * 0.11 + sn * 40.0), st + kr * 3.0));',
    '  y += gu * (0.05 + 0.18 * g + 0.75 * g * g + 0.4 * ban * g);',                  // kumlanma; sinyal düşünce karlanma
    '  y += step(1.0 - 0.17 * g * g * g - 0.012 * g - 0.16 * ban * g, ye) * (0.3 + 0.7 * gu);',
    '  y *= 1.0 - 0.92 * smoothstep(0.4, 0.95, g) * smoothstep(0.55, 0.9, sin(vUv.y * 4.6 + uTime * 2.7) * 0.6 + sin(vUv.y * 11.0 - uTime * 4.1) * 0.4);',   // siyah bantlar
    '  y *= 0.955 + 0.045 * cos(6.28318 * vUv.y * uYol.x);',
    '  c = vec3(y) + rk * uYol.y * (1.0 - smoothstep(0.3, 0.8, g + (sn - 0.5) * 0.8 * min(g * 4.0, 1.0)));',
    '#endif',
    '#ifdef EK',
    '  if (da > 0.0) c = c * (1.0 - 0.3 * dk) + pow(max(dot(dn, vec2(-0.5, 0.8)), 0.0), 4.0) * 0.5 * da * smoothstep(0.0, 0.5, l);',   // damlanın koyu kenarı ve parıltısı
    '  if (bz > 0.0) c = mix(c, c * 0.42 + (vec3(0.40, 0.46, 0.52) + 0.16 * bk) * (0.12 + 0.88 * smoothstep(0.03, 0.45, l)), bz * (0.62 + 0.33 * bk));',
    '#endif',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
    '}',
  ].join('\n');

  /* ---------- mercekteki su: damlalar burada yaşar; görüntü işleme açıkken kırılma haritasına, kapalıyken tuvale çizilir ---------- */
  const ND = 150;
  class Damlalar {
    constructor() {
      this.a = new Float32Array(ND * 4);                              // x, y (ekran boyu 1, ortası 0; y yukarı), yarıçap, görünürlük
      this.e = new Float32Array(ND * 4);                              // akış yönü (x, y), uzama, tohum
      this.v = new Float32Array(ND * 4);                              // hız (x, y), kalan ömür, iz sayacı
      this.n = 0; this.i = 0; this.b = 0;
    }
    koy(x, y, r, omur) {
      const a = this.a;
      let k = this.i;
      for (let i = 0; i < 8; i++) { this.i = (this.i + 1) % ND; if (a[this.i * 4 + 2] <= 0) { k = this.i; break; } if (a[this.i * 4 + 2] < a[k * 4 + 2]) k = this.i; }
      const j = k * 4;
      a[j] = x; a[j + 1] = y; a[j + 2] = r; a[j + 3] = 0;
      this.e[j] = 0; this.e[j + 1] = -1; this.e[j + 2] = 0; this.e[j + 3] = Math.random();
      this.v[j] = this.v[j + 1] = this.v[j + 3] = 0; this.v[j + 2] = omur;
    }
    // miktar: yağış 0..1, ak: merceğe göre hava akışı (z: üstüne gelen), en: ekranın eni (boyu 1)
    ilerle(dt, miktar, ak, en) {
      const a = this.a, e = this.e, v = this.v, f = ak ? Math.min(40, Math.max(0, ak.z)) : 0, ax = ak ? ak.x * 0.05 : 0, ay = ak ? ak.y * 0.05 : 0;
      this.b = Math.min(12, this.b + dt * miktar * (7 + f * 1.7));
      while (this.b >= 1) { this.b--; const k = Math.random(); this.koy((Math.random() - 0.5) * en, Math.random() - 0.5, 0.006 + 0.036 * k * k * k, 4 + Math.random() * 6); }
      let n = 0;
      for (let j = 0; j < ND * 4; j += 4) {
        let r = a[j + 2];
        if (r <= 0) continue;
        n++;
        const x = a[j], y = a[j + 1], fx = x * f * 0.16 + ax, fy = y * f * 0.16 + ay - 0.55;           // ağırlık aşağı çeker, hava dışa doğru iter
        const F = Math.sqrt(fx * fx + fy * fy) + 1e-6, hz = Math.max(0, F - 0.0125 / r) * r * 24, k = Math.min(1, dt * 7);   // küçük damla cama tutunur
        const s = Math.sin(e[j + 3] * 40 + (x + y) * 34) * 0.4, ux = fx / F, uy = fy / F;               // yolu kıvrılır
        v[j] += ((ux - uy * s) * hz - v[j]) * k; v[j + 1] += ((uy + ux * s) * hz - v[j + 1]) * k;
        const V = Math.sqrt(v[j] * v[j] + v[j + 1] * v[j + 1]);
        a[j] += v[j] * dt; a[j + 1] += v[j + 1] * dt;
        if (V > 0.004) { e[j] = v[j] / V; e[j + 1] = v[j + 1] / V; }
        e[j + 2] += (Math.min(2.2, V * 5) - e[j + 2]) * k;
        v[j + 3] += V * dt;
        if (v[j + 3] > 0.03 && r > 0.012) { v[j + 3] = 0; r *= 0.985; a[j + 2] = r; this.koy(x, y, r * (0.18 + 0.16 * Math.random()), 0.8 + Math.random() * 1.6); }   // arkasında iz bırakır
        v[j + 2] -= dt * (1 + f * 0.05);
        if (v[j + 2] <= 0 || Math.abs(x) > en * 0.5 + 0.06 || Math.abs(y) > 0.56) a[j + 2] = 0;
        a[j + 3] += (Math.min(1, v[j + 2] * 1.5) - a[j + 3]) * Math.min(1, dt * 16);
      }
      this.n = n;
    }
    temizle() { this.a.fill(0); this.n = 0; this.b = 0; }
  }
  const VS_DAMLA = [
    'attribute vec4 aD; attribute vec4 aE; uniform float uEn; varying vec4 vP; varying vec3 vD;',
    'void main() {',
    '  float L = 1.0 + aE.z; vec2 e = aE.xy, s = vec2(-e.y, e.x);',
    '  vec2 p = aD.xy + (s * position.x + e * (position.y * L - aE.z)) * aD.z * 1.12;',
    '  vP = vec4(position.x * 1.12, (position.y * L - aE.z) * 1.12, L, aD.w); vD = vec3(e, aE.w);',
    '  gl_Position = aD.z > 0.0 ? vec4(p.x * 2.0 / uEn, p.y * 2.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);',
    '}',
  ].join('\n');
  const FS_DAMLA = [
    'varying vec4 vP; varying vec3 vD;',
    'void main() {',
    '  float u = vP.z - 1.0, t = clamp(-vP.y, 0.0, 2.0 * u), w = 1.0 - 0.62 * t / (2.0 * u + 0.001);',              // başı yuvarlak, kuyruğu ince
    '  vec2 q = vec2(vP.x, vP.y + t) / w; float an = atan(q.y, q.x), d = length(q) * (1.0 + 0.07 * sin(an * 3.0 + vD.z * 30.0) + 0.05 * sin(an * 5.0 + vD.z * 70.0));',
    '  float al = smoothstep(1.0, 0.66, d) * vP.w;',
    '  if (al < 0.01) discard;',
    '  vec2 n = (vec2(-vD.y, vD.x) * q.x + vD.xy * q.y) * (0.45 + 0.55 * d * d);',
    '  gl_FragColor = vec4(n * 0.5 + 0.5, smoothstep(0.55, 0.95, d), al);',
    '}',
  ].join('\n');

  const half = (v) => {                                             // 16 bit kayan sayıyı çöz (yalnızca denetim için)
    const e = (v >> 10) & 31, m = v & 1023, s = v & 32768 ? -1 : 1;
    return e === 0 ? s * m * Math.pow(2, -24) : e === 31 ? NaN : s * (1 + m / 1024) * Math.pow(2, e - 15);
  };

  class Post {
    constructor(renderer) {
      this.r = renderer;
      const gl = renderer.getContext(), cap = renderer.capabilities;
      this.ok = !!(cap.isWebGL2 && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')));
      this.on = false; this.W = 0; this.H = 0; this.time = 0; this.cut = true; this.high = false;
      this.msaa = true; this.fresh = true; this.seen = false;
      if (!this.ok) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      this.tri = new THREE.Mesh(geo, null);
      this.tri.frustumCulled = false;
      this.sc = new THREE.Scene();
      this.sc.add(this.tri);
      this.cam = new THREE.Camera();
      const mat = (fs, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false });
      const t = () => ({ value: null }), f = (v) => ({ value: v }), v2 = () => ({ value: new THREE.Vector2() });
      this.mPre = mat(FS_PRE, { tScene: t(), tExp: t(), uSrc: v2(), uExp: f(1), uThr: f(2.4), uKnee: f(0.6) });
      this.mDown = mat(FS_DOWN, { tSrc: t(), uHp: v2() });
      this.mUp = mat(FS_UP, { tSrc: t(), tBase: t(), uHp: v2(), uW: f(0.62) });
      this.mAdapt = mat(FS_ADAPT, { tSrc: t(), tPrev: t(), uK: f(1), uKs: f(0), uStr: f(0.55), uLim: f(0.65), uReset: f(1) });
      const fu = () => ({
        tScene: t(), tBloom: t(), tExp: t(), uPx: v2(), uExp: f(1), uBloom: f(0.3), uSharp: f(0.4), uGrain: f(0.02), uVig: f(0.3), uTime: f(0),
        uSat: f(1), uCon: f(0.15), uTherm: f(0), uGlitch: f(0), uCA: f(0.02), uShadow: { value: new THREE.Vector3(1, 1, 1) }, uHigh: { value: new THREE.Vector3(1, 1, 1) },
      });
      this.mFinal = mat(FS_FINAL, fu());
      this.mFinalHi = mat(FS_FINAL, fu(), { CA: 1 });
      this.exp = [null, null];
      this._size = new THREE.Vector2();
      // ek görünümler ilk gerektiklerinde kurulur
      this.cesit = {}; this.varil = 0; this.olcek = 1; this.donuk = 0; this.ara = 0; this.kt = 0;
      this._q0 = new THREE.Quaternion(); this._q1 = new THREE.Quaternion(); this._c0 = new THREE.Color();
      this.yeniSon = (ad) => {
        const u = Object.assign(fu(), { tDamla: t(), tGur: t(), uEk: { value: new THREE.Vector4() }, uSars: { value: new THREE.Vector4() }, uYol: { value: new THREE.Vector4() } }), df = {};
        for (const k of ad.split(' ')) if (k) df[k] = 1;
        return mat(FS_FINAL, u, df);
      };
    }
    // mercekteki damlaların kırılma haritası (tek ek geçiş, yarı çözünürlük)
    _damla(dt, fx, w, h) {
      if (!this.su) {
        this.su = new Damlalar();
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
        g.setAttribute('aD', new THREE.InstancedBufferAttribute(this.su.a, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aE', new THREE.InstancedBufferAttribute(this.su.e, 4).setUsage(THREE.DynamicDrawUsage));
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS_DAMLA, fragmentShader: FS_DAMLA, uniforms: { uEn: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
        m.frustumCulled = false; this.suM = m; this.suS = new THREE.Scene(); this.suS.add(m);
      }
      this.su.ilerle(dt, fx.damla || 0, fx.akis, w / h);
      if (!this.su.n) return false;
      const W = Math.max(2, w >> 1), H = Math.max(2, h >> 1), r = this.r, m = this.suM;
      if (!this.dm || this.dm.width !== W || this.dm.height !== H) {
        if (this.dm) this.dm.dispose();
        this.dm = new THREE.WebGLRenderTarget(W, H, { format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
      }
      m.geometry.attributes.aD.needsUpdate = m.geometry.attributes.aE.needsUpdate = true;
      m.material.uniforms.uEn.value = w / h;
      const al = r.getClearAlpha(); r.getClearColor(this._c0); r.setClearColor(0x000000, 0);
      r.setRenderTarget(this.dm); r.render(this.suS, this.cam);
      r.setClearColor(this._c0, al);
      return true;
    }
    // bükülmüş görüntüde bir noktanın yeri (v.x, v.y: -1..1, düz izdüşüm); işaret koyanlar için
    buk(v) {
      if (!this.on || !this.varil) return v;
      const k = this.varil, en = this.W / this.H, x = v.x * 0.5 * en, y = v.y * 0.5, a = Math.sqrt(x * x + y * y), s = a * this.olcek * (1 + k * 0.25 * (en * en + 1));
      if (a < 1e-5) return v;
      let r = s;
      for (let i = 0; i < 5; i++) r -= (r + k * r * r * r - s) / (1 + 3 * k * r * r);
      v.x *= r / a; v.y *= r / a;
      return v;
    }

    _rt(w, h, nearest) {
      const fl = nearest ? THREE.NearestFilter : THREE.LinearFilter;
      return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: fl, magFilter: fl, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
    }
    _free() {
      for (const k of ['scn', 'hf']) if (this[k]) { if (this[k].depthTexture) this[k].depthTexture.dispose(); this[k].dispose(); this[k] = null; }
      for (const a of [this.dn, this.up]) if (a) for (const t of a) t.dispose();
      this.dn = this.up = null;
    }
    _alloc(w, h) {
      this._free();
      this.W = w; this.H = h;
      const s = new (this.msaa ? THREE.WebGLMultisampleRenderTarget : THREE.WebGLRenderTarget)(w, h, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false });
      if (this.msaa) s.samples = 4;
      s.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);   // 24 bit derinlik: uzak arazide titreme olmasın
      this.scn = s;
      let cw = w >> 1, ch = h >> 1;
      this.hf = this._rt(cw, ch);
      this.dn = []; this.up = [];
      for (let i = 0; i < 4; i++) {
        cw = Math.max(1, cw >> 1); ch = Math.max(1, ch >> 1);
        this.dn.push(this._rt(cw, ch));
        if (i < 3) this.up.push(this._rt(cw, ch));
      }
      if (!this.exp[0]) { this.exp[0] = this._rt(1, 1, true); this.exp[1] = this._rt(1, 1, true); }
      this.cut = true;
      // ara bellek bu cihazda kurulabiliyor mu?
      const gl = this.r.getContext();
      let good = true;
      for (const t of [this.scn, this.hf]) { this.r.setRenderTarget(t); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) good = false; }
      this.r.setRenderTarget(null);
      this.fresh = true;
      while (gl.getError() !== gl.NO_ERROR) { /* eski hata kayıtlarını boşalt */ }
      if (!good) this._drop();
    }
    // bu yol bu cihazda çalışmadı: önce çok örneklemesiz dene, o da olmazsa düz çizime dön
    _drop() {
      this._free();
      this.W = 0;
      if (this.msaa) this.msaa = false; else this.ok = false;
    }
    // ilk karede denetle: çizim hatası ya da kapkara görüntü var mı?
    _check() {
      const gl = this.r.getContext();
      let good = gl.getError() === gl.NO_ERROR;
      if (good && !this.seen) {
        const px = new Uint8Array(4);
        let sum = 0;
        for (const q of [[0.5, 0.5], [0.25, 0.8], [0.75, 0.8], [0.5, 0.92], [0.12, 0.6]]) { gl.readPixels(Math.floor(this.W * q[0]), Math.floor(this.H * q[1]), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); sum += px[0] + px[1] + px[2]; }
        good = sum > 0;
        if (good) this.seen = true;
      }
      return good;
    }

    // aç / kapat: açıkken malzemeler ton eğrisini kendileri uygulamaz, son geçişte uygulanır
    set(on, high, roots) {
      on = !!on && this.ok;
      this.high = !!high;
      if (roots) this.roots = roots;
      if (on === this.on) return;
      this.on = on;
      this.r.toneMapping = on ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
      UG.POSTU.value = on ? 1 : 0;
      const seen = new Set();
      const touch = (m) => { if (m && !seen.has(m)) { seen.add(m); m.needsUpdate = true; } };
      for (const root of this.roots || []) {
        if (!root) continue;
        if (root.isMaterial) touch(root);
        else if (root.traverse) root.traverse((o) => { if (Array.isArray(o.material)) o.material.forEach(touch); else touch(o.material); });
      }
      if (!on) this._free();
      this.cut = true;
    }

    _pass(m, target) {
      this.tri.material = m;
      this.r.setRenderTarget(target);
      this.r.render(this.sc, this.cam);
    }

    /* p: { atmo, thermal, cam (0..1: drone kamerası etkisi), glitch (0..1), cut (bool) } */
    render(scene, camera, dt, p) {
      const r = this.r;
      r.getDrawingBufferSize(this._size);
      const w = Math.max(2, Math.floor(this._size.x)), h = Math.max(2, Math.floor(this._size.y));
      if (!this.ok) { this.set(false); r.setRenderTarget(null); r.render(scene, camera); return; }
      if (w !== this.W || h !== this.H || !this.scn) {
        this._alloc(w, h);
        if (!this.scn && this.ok) this._alloc(w, h);                                                  // çok örneklemesiz ikinci deneme
        if (!this.ok || !this.scn) { this.ok = false; this.set(false); r.setRenderTarget(null); r.render(scene, camera); return; }   // bu cihazda olmuyor: düz çizime dön
      }
      const fx = p.fx || {}, gor = fx.goruntu || 'hd', gl = p.glitch || 0, say = gor === 'sayisal', ana = gor === 'analog' || gor === 'gri';
      // sayısal hat zayıflayınca kare takılır: son çizilen sahne kalır
      if (say && gl > 0.3 && !p.cut && !this.cut) {
        if (this.donuk > 0) this.donuk -= dt;
        else if ((this.ara -= dt) <= 0) { this.donuk = 0.08 + Math.random() * 0.7 * gl; this.ara = this.donuk + 0.15 + Math.random() * 1.6 * (1.1 - gl); }
      } else this.donuk = 0;
      const don = this.donuk > 0;
      if (!don) this.time += dt;
      const L = (p.atmo && p.atmo.look) || {}, th = p.thermal ? 1 : 0, cam = p.cam == null ? 1 : p.cam;
      const gece = gor === 'gri' && p.atmo && p.atmo.night ? 2.2 : 1, exp = r.toneMappingExposure * gece;     // siyah beyaz gece kamerası az ışıkta da görür
      const mk = fx.mercek || 0, pe = camera.projectionMatrix.elements, p0 = pe[0], p5 = pe[5];
      this.varil = 0.17 * mk;
      if (mk) {                                                       // geniş açı: ekranın üst ortası aynı kalsın diye biraz geniş çek
        this.olcek = (1 + this.varil * 0.25) / (1 + this.varil * 0.25 * (w * w / h / h + 1));
        pe[0] *= this.olcek; pe[5] *= this.olcek; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
      if (!don) this._sahne(scene, camera, dt, p, w, h, L, th, exp);
      // 6) son görüntü
      const dm = (fx.damla > 0 || (this.su && this.su.n)) && !p.cut ? this._damla(dt, fx, w, h) : false;
      if (p.cut && this.su) this.su.temizle();
      let sx = 0, sy = 0, sz = 0;
      if (mk) {                                                       // kameranın kare içinde ne kadar döndüğü
        const q = this._q1.copy(this._q0).conjugate().multiply(camera.quaternion), k = dt > 0 && !p.cut && !don ? Math.min(1, 0.012 / dt) * mk * (q.w < 0 ? -2 : 2) : 0;
        sx = -q.y * k * 0.5 * pe[0]; sy = q.x * k * 0.5 * pe[5]; sz = q.z * k;
        const b = Math.sqrt(sx * sx + sy * sy); if (b > 0.09) { sx *= 0.09 / b; sy *= 0.09 / b; }
        pe[0] = p0; pe[5] = p5; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
      this._q0.copy(camera.quaternion);
      const ek = mk > 0 || dm || fx.buz > 0.01;
      let m = this.high ? this.mFinalHi : this.mFinal;
      if (ek || say || ana) {
        const ad = (this.high && !ana ? 'CA ' : '') + (ek ? 'EK ' : '') + (say ? 'SAYISAL' : ana ? 'ANALOG' : '');
        m = this.cesit[ad] || (this.cesit[ad] = this.yeniSon(ad));
        const v = m.uniforms, sat = h / Math.max(1, Math.round(h / 330));
        if (ek) {
          v.tDamla.value = this.dm ? this.dm.texture : null; v.tGur.value = UG.tex.map.noise;
          v.uEk.value.set(this.varil, dm ? 1 : 0, fx.buz || 0, w / h);
          v.uSars.value.set(sx, sy, U.clamp(sz, -0.12, 0.12), sx * sx + sy * sy + sz * sz * 0.2 > 2e-6 ? 1 : 0);
        }
        if (ana) v.uYol.value.set(sat, gor === 'gri' ? 0 : 1.02, 1 / Math.max(300, 620 * Math.min(1, w / h)), Math.min(w, 420 * Math.max(0.6, w / h / 1.6)));
      }
      const u = m.uniforms;
      u.tScene.value = this.scn.texture; u.tBloom.value = this.up[0].texture; u.tExp.value = this.exp[0].texture;
      u.uPx.value.set(1 / w, 1 / h); u.uExp.value = exp; u.uTime.value = this.time % 600;
      u.uBloom.value = ((L.bloom == null ? 0.16 : L.bloom) * (th ? 1.6 : 1)) / 2.24;   // dört katmanın toplam ağırlığına böl
      u.uSharp.value = (0.22 + 0.3 * cam) * (ana ? 2 : 1);
      u.uGrain.value = (L.grain == null ? 0.02 : L.grain) * (0.45 + 0.55 * cam) * (gece > 1 ? 2.4 : 1);
      u.uVig.value = 0.14 + 0.2 * cam;
      u.uSat.value = th ? 0 : (L.sat == null ? 1.06 : L.sat);
      u.uCon.value = th ? 0.3 : (L.con == null ? 0.16 : L.con);
      u.uTherm.value = th; u.uGlitch.value = gl; u.uCA.value = 0.0035 + 0.0035 * cam;
      const sh = L.sh || [1, 1, 1], hi = L.hi || [1, 1, 1];
      if (th) { u.uShadow.value.set(1, 1, 1); u.uHigh.value.set(1, 1, 1); } else { u.uShadow.value.set(sh[0], sh[1], sh[2]); u.uHigh.value.set(hi[0], hi[1], hi[2]); }
      this._pass(m, null);
      if (this.fresh) { this.fresh = false; if (!this._check()) { this._drop(); if (!this.ok) this.set(false); } }
    }
    // sahne, ışık parlaması ve pozlama: ara belleklere çizilir
    _sahne(scene, camera, dt, p, w, h, L, th, exp) {
      const r = this.r;
      // 1) sahne
      r.setRenderTarget(this.scn);
      r.render(scene, camera);
      // 2) parlak yerler
      let u = this.mPre.uniforms;
      u.tScene.value = this.scn.texture; u.tExp.value = this.exp[0].texture; u.uSrc.value.set(1 / w, 1 / h); u.uExp.value = exp;
      u.uThr.value = th ? 1.15 : (L.thr || 2.4); u.uKnee.value = th ? 0.5 : 0.7;
      this._pass(this.mPre, this.hf);
      // 3) küçülterek bulanıklaştır
      let src = this.hf;
      for (const t of this.dn) {
        u = this.mDown.uniforms; u.tSrc.value = src.texture; u.uHp.value.set(1 / src.width, 1 / src.height);
        this._pass(this.mDown, t);
        src = t;
      }
      // 4) pozlama uyumu
      u = this.mAdapt.uniforms;
      const cut = this.cut || p.cut;
      u.tSrc.value = this.dn[3].texture; u.tPrev.value = this.exp[0].texture;
      u.uK.value = 1 - Math.exp(-dt / 0.55); u.uKs.value = 1 - Math.exp(-dt / 22); u.uReset.value = cut ? 1 : 0;
      u.uStr.value = th ? 0 : 0.55;
      this._pass(this.mAdapt, this.exp[1]);
      this.exp.reverse();
      this.cut = false;
      // 5) büyüterek topla
      src = this.dn[3];
      for (let i = 2; i >= 0; i--) {
        u = this.mUp.uniforms; u.tSrc.value = src.texture; u.tBase.value = this.dn[i].texture; u.uHp.value.set(0.5 / src.width, 0.5 / src.height);
        this._pass(this.mUp, this.up[i]);
        src = this.up[i];
      }
    }

    // denetim: şu anki pozlama çarpanı ve uzun dönem parlaklık ortalaması
    debug() {
      if (!this.on || !this.exp[0]) return null;
      const b = new Uint16Array(4);
      try { this.r.readRenderTargetPixels(this.exp[0], 0, 0, 1, 1, b); } catch (e) { return null; }
      return { exp: half(b[0]), avg: half(b[1]) };
    }
  }

  // bu cihaz geniş aralıklı ara belleğe çizebiliyor mu? (çizici kurulmadan önce, geçici bir bağlamla sorulur)
  Post.probe = () => {
    try {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2');
      if (!gl) return false;
      const ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return ok;
    } catch (e) { return false; }
  };

  Post.Damlalar = Damlalar;
  UG.Post = Post;
})();
