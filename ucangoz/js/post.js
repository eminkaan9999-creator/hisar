/* HİSAR UÇAN GÖZ — kamera görüntüsü: sahne önce geniş aralıklı (HDR) ara belleğe çizilir; sonra ışık parlaması,
   otomatik pozlama, film eğrisi, renk işleme, keskinlik, köşe kararması, sensör greni ve termal görünüm uygulanır. */
(function () {
  'use strict';
  const UG = window.UG;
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
    'varying vec2 vUv;',
    'float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'vec3 fit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }',
    'vec3 aces(vec3 c) {',
    '  const mat3 A = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));',
    '  const mat3 B = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));',
    '  return clamp(B * fit(A * (c / 0.6)), 0.0, 1.0);',
    '}',
    'void main() {',
    '  vec2 uv = vUv;',
    '  if (uGlitch > 0.001) {',                                        // zayıf sinyal: satır kayması ve bloklanma
    '    float t = floor(uTime * 14.0), row = floor(uv.y * 26.0);',
    '    if (hash(vec2(row, t)) < uGlitch * 0.55) uv.x += (hash(vec2(row * 3.7, t + 5.0)) - 0.5) * 0.12 * uGlitch;',
    '    vec2 blk = floor(uv * vec2(40.0, 22.0));',
    '    if (hash(blk + t) < uGlitch * 0.35) uv = (blk + 0.5) / vec2(40.0, 22.0);',
    '  }',
    '  vec3 c = texture2D(tScene, uv).rgb;',
    '  vec3 n = (texture2D(tScene, uv + vec2(uPx.x, 0.0)).rgb + texture2D(tScene, uv - vec2(uPx.x, 0.0)).rgb + texture2D(tScene, uv + vec2(0.0, uPx.y)).rgb + texture2D(tScene, uv - vec2(0.0, uPx.y)).rgb) * 0.25;',
    '  float lc = dot(c, LUM), ln = dot(n, LUM);',
    '  vec3 sharp = c * clamp(1.0 + uSharp * (lc - ln) / max(lc + ln, 0.02) * 2.0, 0.6, 1.6);',
    '  c = mix(sharp, mix(c, n, 0.75), uTherm);',                      // termal sensör düşük çözünürlüklüdür: keskinleştirme yerine yumuşat
    '  vec2 d = uv - 0.5;',
    '#ifdef CA',
    '  vec2 o = d * dot(d, d) * uCA;',
    '  c.r = mix(c.r, texture2D(tScene, uv + o).r, 0.8); c.b = mix(c.b, texture2D(tScene, uv - o).b, 0.8);',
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
    '  } else c += gr * uGrain * (1.0 - 0.55 * l);',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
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
      this.time += dt;
      const L = (p.atmo && p.atmo.look) || {}, th = p.thermal ? 1 : 0, cam = p.cam == null ? 1 : p.cam;
      const exp = r.toneMappingExposure;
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
      // 6) son görüntü
      const m = this.high ? this.mFinalHi : this.mFinal;
      u = m.uniforms;
      u.tScene.value = this.scn.texture; u.tBloom.value = this.up[0].texture; u.tExp.value = this.exp[0].texture;
      u.uPx.value.set(1 / w, 1 / h); u.uExp.value = exp; u.uTime.value = this.time % 600;
      u.uBloom.value = ((L.bloom == null ? 0.16 : L.bloom) * (th ? 1.6 : 1)) / 2.24;   // dört katmanın toplam ağırlığına böl
      u.uSharp.value = 0.22 + 0.3 * cam;
      u.uGrain.value = (L.grain == null ? 0.02 : L.grain) * (0.45 + 0.55 * cam);
      u.uVig.value = 0.14 + 0.2 * cam;
      u.uSat.value = th ? 0 : (L.sat == null ? 1.06 : L.sat);
      u.uCon.value = th ? 0.3 : (L.con == null ? 0.16 : L.con);
      u.uTherm.value = th; u.uGlitch.value = p.glitch || 0; u.uCA.value = 0.0035 + 0.0035 * cam;
      const sh = L.sh || [1, 1, 1], hi = L.hi || [1, 1, 1];
      if (th) { u.uShadow.value.set(1, 1, 1); u.uHigh.value.set(1, 1, 1); } else { u.uShadow.value.set(sh[0], sh[1], sh[2]); u.uHigh.value.set(hi[0], hi[1], hi[2]); }
      this._pass(m, null);
      if (this.fresh) { this.fresh = false; if (!this._check()) { this._drop(); if (!this.ok) this.set(false); } }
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

  UG.Post = Post;
})();
