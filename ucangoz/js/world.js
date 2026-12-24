/* HİSAR UÇAN GÖZ — dünya: gerçekçi arazi, gökyüzü, ışık ve gölge, su, bitki örtüsü, Hisar kalesi, üs, çarpışma */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, T = UG.tex;

  // sis rengi de gökyüzünün geçtiği ton ve renk işleminden geçer; yoksa düşük ayarda sisteki tepeler gökten koyu kalır
  UG.SIS_RENK = 'vec3 sisRenk = fogColor;\n#ifdef TONE_MAPPING\n\tsisRenk = toneMapping( sisRenk );\n#endif\n\tsisRenk = linearToOutputTexel( vec4( sisRenk, 1.0 ) ).rgb;\n';
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', UG.SIS_RENK + '\tgl_FragColor.rgb = mix( gl_FragColor.rgb, sisRenk, fogFactor );');

  const HALF = 880;          // dünyanın yarı kenarı (m)
  const N = 200;             // ızgara bölmesi
  const CELL = (HALF * 2) / N;
  const WATER = 0;           // göl seviyesi
  const SP = 512;            // yüzey haritası çözünürlüğü
  const DEG = Math.PI / 180;

  // Kuzey = -Z, Doğu = +X
  const LAND = (UG.LAND = {
    us: { x: 0, z: 0, y: 14 },
    hisar: { x: 40, z: -330, y: 50 },
    gol: { x: -350, z: -70 },
    orman: { x: 350, z: 30 },
    vadi: [[330, 320], [170, 425], [-50, 440], [-230, 350], [-320, 210], [-348, 96]],
    half: HALF,
    water: WATER,
  });

  // toprak yollar: üs → Hisar kapısı, üs → göl, üs → orman açıklığı
  const TRACKS = [
    [[20, -57], [27, -120], [52, -185], [44, -245], [40, -292]],
    [[-90, 0], [-160, -22], [-240, -52], [-306, -62]],
    [[90, 12], [160, 30], [250, 50], [322, 60]],
  ].map((p) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    return { p, x0: x0 - 9, x1: x1 + 9, z0: z0 - 9, z1: z1 + 9 };
  });
  function trackD(x, z) {
    let d = 99;
    for (const t of TRACKS) {
      if (x < t.x0 || x > t.x1 || z < t.z0 || z > t.z1) continue;
      const r = U.distToPolyline(x, z, t.p).d;
      if (r < d) d = r;
    }
    return d;
  }

  // asfalt yol: üsten köye, köyün içinden doğuya
  const VILLAGE = { x: 369, z: -227, ux: 0.969, uz: -0.247, r: 78 };
  const ROAD = (() => {
    const cp = [[88, -22], [150, -62], [232, -132], [300, -196], [344, -221], [395, -234], [452, -262], [540, -330], [660, -420], [800, -505]];
    const curve = new THREE.CatmullRomCurve3(cp.map((p) => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
    const len = curve.getLength(), n = Math.ceil(len / 3), pts = curve.getSpacedPoints(n).map((v) => [v.x, v.z]);
    const chunks = [];
    for (let i = 0; i < pts.length - 1; i += 12) {
      const p = pts.slice(i, i + 13);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
      chunks.push({ p, x0: x0 - 12, x1: x1 + 12, z0: z0 - 12, z1: z1 + 12 });
    }
    return { pts, chunks, half: 3.3, len, seg: len / n };
  })();
  function roadD(x, z) {
    let d = 99;
    for (const c of ROAD.chunks) {
      if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue;
      const r = U.distToPolyline(x, z, c.p).d;
      if (r < d) d = r;
    }
    return d;
  }

  function natural(x, z) {
    const r = Math.hypot(x, z);
    let h = 16 + (U.fbm(x * 0.0021 + 10, z * 0.0021 + 7, 4, 11) - 0.5) * 2 * 30;
    h += (U.fbm(x * 0.011, z * 0.011, 3, 23) - 0.5) * 2 * 4.5;
    h += 42 * U.smoothstep(150, 400, z);                 // güney yaylası
    const rim = U.smoothstep(600, 870, r);               // çevre dağları
    h += rim * (60 + 120 * U.fbm(x * 0.0042 + 3, z * 0.0042 + 9, 3, 5));
    return h;
  }
  function flatten(h, x, z, cx, cz, r0, r1, elev, k) {
    const w = (1 - U.smoothstep(r0, r1, Math.hypot(x - cx, z - cz))) * (k == null ? 1 : k);
    return h + (elev - h) * w;
  }
  function shape(x, z) {
    let h = natural(x, z);
    const v = U.distToPolyline(x, z, LAND.vadi);          // vadi: güneydoğudan göle inen oluk
    if (v.d < 190) {
      const floor = U.lerp(47, 1.5, Math.pow(v.t, 0.9));
      const w = 1 - U.smoothstep(16, 92, v.d);
      h = h + (floor - h) * w;
      const sh = Math.exp(-Math.pow((v.d - 112) / 42, 2));
      h += sh * 15 * (0.5 + U.vnoise(x * 0.02, z * 0.02, 77)) * (1 - U.smoothstep(0.86, 1, v.t));
    }
    h = flatten(h, x, z, LAND.orman.x, LAND.orman.z, 150, 340, 22, 0.7);
    h = flatten(h, x, z, LAND.gol.x, LAND.gol.z, 55, 205, -9);
    h = flatten(h, x, z, LAND.hisar.x, LAND.hisar.z, 66, 208, LAND.hisar.y);
    h = flatten(h, x, z, LAND.us.x, LAND.us.z, 128, 238, LAND.us.y);
    return h;
  }

  // panoramadaki yatay konum (u: 0..1) ve yükseklik açısından yön vektörü
  const sunDir = (u, el) => {
    const a = (u - 0.5) * Math.PI * 2, e = el * DEG;
    return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
  };
  // dir: ışığın geldiği yön, vis: gökyüzünde görünen güneşin (ya da ayın) yeri
  const ATMO = {
    gunduz: {
      ad: 'Gündüz', sky: 'sky_gunduz', dir: sunDir(0.6, 24), vis: sunDir(0.6, 12.6), sun: 0xfff0d8, sunI: 2.6, hemiS: 0xbcd4ff, hemiG: 0x6c6a4c, hemiI: 0.5,
      fog: 0xbfd3e3, dens: 0.00058, exp: 0.95, skyB: 1.1, haze: 0.45, shadow: true, glow: 0.6, night: false, moon: 0, glare: 1, cloud: { cover: 0.5, lit: 0xffffff, shade: 0x8f9db0, shadow: 0.36 },
      waterDeep: 0x123a4a, waterShallow: 0x3f8f8c, spec: 1.0,
    },
    gunbatimi: {
      ad: 'Gün batımı', sky: 'sky_gunbatimi', dir: sunDir(0.6025, 9.5), vis: sunDir(0.6025, 5), sun: 0xffb070, sunI: 2.6, hemiS: 0x9fb4e6, hemiG: 0x6a5238, hemiI: 0.45,
      fog: 0xe0b088, dens: 0.001, exp: 1.0, skyB: 1.08, haze: 0.55, shadow: true, glow: 0.9, night: false, moon: 0, glare: 1.15, cloud: { cover: 0.52, lit: 0xffc08a, shade: 0x5d5068, shadow: 0.26 },
      waterDeep: 0x1a2c3e, waterShallow: 0x5a6f78, spec: 1.6,
    },
    gece: {
      ad: 'Gece', sky: 'sky_gece', dir: sunDir(0.2, 50), vis: sunDir(0.2, 50), sun: 0xa9c0ff, sunI: 0.5, hemiS: 0x5870a8, hemiG: 0x181c22, hemiI: 0.5,
      fog: 0x0c121c, dens: 0.0011, exp: 1.3, skyB: 0.66, haze: 0.3, shadow: false, glow: 1.3, night: true, moon: 1, cloud: { cover: 0.36, lit: 0x39445c, shade: 0x0a0e16, shadow: 0 },
      waterDeep: 0x05101a, waterShallow: 0x10222e, spec: 0.5,
    },
    sis: {
      ad: 'Sisli', sky: 'sky_sis', dir: sunDir(0.5, 62), vis: sunDir(0.5, 62), sun: 0xf2f4f6, sunI: 0.8, hemiS: 0xdfe6ec, hemiG: 0x70766a, hemiI: 0.95,
      fog: 0xbcc4c9, dens: 0.0062, exp: 0.92, skyB: 0.98, haze: 1.0, shadow: false, glow: 1.2, night: false, moon: 0,
      waterDeep: 0x2a3a40, waterShallow: 0x6d8086, spec: 0,
    },
  };
  UG.ATMO = ATMO;

  const QUALITY = {
    dusuk: { shadow: 0, range: 0, grass: 0, forest: 520, scatter: 220, bush: 180, rock: 160 },
    orta: { shadow: 2048, range: 62, grass: 8000, forest: 720, scatter: 520, bush: 420, rock: 300 },
    yuksek: { shadow: 2048, range: 85, grass: 14000, forest: 760, scatter: 900, bush: 700, rock: 420 },
  };
  UG.QUALITY = QUALITY;

  // kamera görünümü: ışık parlaması, eşik, doygunluk, kontrast, gren, gölge ve aydınlık tonu; far: uzak gölgelerin koyuluğu
  ATMO.gunduz.look = { bloom: 0.15, thr: 2.7, sat: 1.1, con: 0.2, grain: 0.02, sh: [0.97, 1.0, 1.04], hi: [1.03, 1.0, 0.97] }; ATMO.gunduz.far = 0.56;
  ATMO.gunbatimi.look = { bloom: 0.21, thr: 2.4, sat: 1.12, con: 0.22, grain: 0.024, sh: [0.95, 0.98, 1.06], hi: [1.06, 1.0, 0.93] }; ATMO.gunbatimi.far = 0.42;
  ATMO.gece.look = { bloom: 0.36, thr: 1.6, sat: 0.92, con: 0.12, grain: 0.05, sh: [0.94, 1.0, 1.08], hi: [1, 1, 1] };
  ATMO.sis.look = { bloom: 0.13, thr: 2.2, sat: 0.86, con: 0.06, grain: 0.03, sh: [1, 1, 1], hi: [1, 1, 1] };

  // uzak gölge: gölge haritasının yetişmediği yerde ağaç ve yapı gölgeleri önceden çizilmiş bir örtüden okunur
  const FAR = { tFar: { value: null }, fStr: { value: 0 }, fX: { value: new THREE.Vector3(1, 0, 0) }, fY: { value: new THREE.Vector3(0, 0, 1) }, fC: { value: new THREE.Vector2() }, fR: { value: 0 } };
  const FARGLSL = [
    'uniform sampler2D tFar; uniform float fStr; uniform vec3 fX; uniform vec3 fY; uniform vec2 fC; uniform float fR;',
    'float farSh(vec3 p) {',
    '  float m = 1.0 - texture2D(tFar, (p.xz + ' + HALF.toFixed(1) + ') / ' + (HALF * 2).toFixed(1) + ').r;',
    '  vec2 q = abs(vec2(dot(p, fX), dot(p, fY)) - fC);',
    '  return 1.0 - m * fStr * smoothstep(fR - 10.0, fR - 2.0, max(q.x, q.y));',
    '}',
  ].join('\n');
  const farPatch = (sh) => {
    for (const k in FAR) sh.uniforms[k] = FAR[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFP;\n' + FARGLSL)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= farSh(vFP);');
    if (UG.yuzey) UG.yuzey(sh, { wp: 'vFP', su: '0.62', kar: '(0.42 + 0.5 * smoothstep(0.03, 0.085, abs(abs(abs(vUv.x - 0.5) - 0.25) - 0.12)))' });
  };

  // yüzeylerin hava durumu: ıslaklık ve kar örtüsü (0..1); arazi, yapı ve bitki malzemeleri buradan okur
  const YUZEY = (UG.YUZEY = { uIslak: { value: 0 }, uKar: { value: 0 } });

  // bitkilerin ortak değişkenleri: rüzgâr zamanı, bulut gölgesi
  const VEG = { uTime: { value: 0 }, tCl: { value: null }, cOff: { value: new THREE.Vector2() }, cStr: { value: 0 }, uRz: { value: new THREE.Vector3() } };   // uRz: rüzgârla yatma (x, z) ve titreme
  const CLOUD = 'smoothstep(0.50, 0.72, texture2D(tCl, ';
  // bitki malzemesi: levhanın iki yüzü de aynı ışığı alsın (arka yüz kararmasın); rüzgârda sallansın, bulut gölgesi düşsün
  const leafPatch = (sh, o) => {
    for (const k in VEG) sh.uniforms[k] = VEG[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform sampler2D tCl; uniform vec2 cOff; uniform float cStr; uniform vec3 uRz; varying float vCl;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        '#ifdef USE_INSTANCING',
        '  vec4 vo = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);',
        '#else',
        '  vec4 vo = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);',
        '#endif',
        'float sw = sin(uTime * 1.3 + vo.x * 0.23 + vo.z * 0.19) + 0.5 * sin(uTime * 2.9 + vo.x * 0.61);',
        'transformed.x += sw * 0.012 * position.y * position.y; transformed.z += sw * 0.008 * position.y * position.y;',
        'if (uRz.z > 0.0) {',                                       // rüzgâr: esinti dalgası boyunca yatar, yapraklar titrer
        '  float ey = 0.55 + 0.45 * sin(uTime * 1.9 - dot(vo.xz, uRz.xy) * 0.06 / (length(uRz.xy) + 0.001) + vo.x * 0.05);',
        '  vec3 yat = vec3(uRz.x, 0.0, uRz.y) * ey;',
        '#ifdef USE_INSTANCING',
        '  yat = yat * mat3(instanceMatrix) / length(instanceMatrix[1].xyz);',
        '#endif',
        '  transformed += (yat + vec3(sin(uTime * 11.0 + position.x * 34.0 + vo.z), 0.6 * sin(uTime * 13.0 + position.z * 31.0), sin(uTime * 9.0 + position.y * 27.0 + vo.x)) * uRz.z * 0.02) * position.y * position.y;',
        '}',
        'vCl = 1.0 - ' + CLOUD + 'vo.xz * 0.0011 + cOff).r) * cStr;',
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCl;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vCl;')
      .split('( gl_FrontFacing ) ? vLightFront : vLightBack').join('vLightFront')
      .split('( gl_FrontFacing ) ? vIndirectFront : vIndirectBack').join('vIndirectFront')
      .split('reflectedLight.indirectDiffuse += vIndirectFront;').join('reflectedLight.indirectDiffuse += vIndirectFront * 1.7;');   // gökyüzü yansıması almadıkları için ortam ışığını güçlendir
    if (UG.yuzey) UG.yuzey(sh, o && o.cim ? o : { yaprak: true });
  };
  const leaf = (o) => {
    const m = new THREE.MeshLambertMaterial(Object.assign({ side: THREE.DoubleSide }, o));
    m.onBeforeCompile = leafPatch;
    return m;
  };

  // ortak malzemelerin ıslaklık ve kar yaması (tek işlev: aynı gölgelendirici paylaşılır)
  const yuzeyPatch = (sh) => { if (UG.yuzey) UG.yuzey(sh); };

  class World {
    constructor(scene, renderer, quality) {
      this.scene = scene;
      this.renderer = renderer;
      this.quality = QUALITY[quality] ? quality : 'orta';
      this.Q = QUALITY[this.quality];
      this.H = new Float32Array((N + 1) * (N + 1));
      this.boxes = [];        // {x0,x1,y0,y1,z0,z1}
      this.cyls = [];         // {x,z,y0,y1,r}
      this.trees = [];        // {x,z,y0,s,kind}
      this.grid = new Map();  // mekânsal karma
      this.pads = {};
      this.hot = [];          // termalde parlayan malzemeler
      this.lamps = [];        // gece yanan malzemeler
      this.nightOnly = [];    // yalnızca gece görünen nesneler
      this.vegMats = [];
      this.time = 0;
      this.atmoName = 'gunduz';
      this.atmo = ATMO.gunduz;
      this.thermal = false;
      this.keep = { circles: [], segs: [] };
      this.envs = {};
      this.pmrem = new THREE.PMREMGenerator(renderer);
      this.pmrem.compileEquirectangularShader();
      this._sv = new THREE.Vector3(); this._sx = new THREE.Vector3(); this._sy = new THREE.Vector3(); this._sc = new THREE.Vector3();
      this._tmpC = new THREE.Color();
      // oyunun dünyaya sorduğu bilgiler (gerçek harita bunları kendi yerine göre değiştirir)
      this.half = HALF;       // harita görüntüsünün yarı kenarı (m)
      this.sinir = 845;       // uçuş sınırı: merkezden uzaklık (m)
      this.koy = VILLAGE;     // yol trafiğinin ve konvoyun yavaşladığı yer {x, z, r}
      this.yol = ROAD;        // araçların gittiği yol: {pts: [[x, z], …] eşit aralıklı, seg: aralık (m), len: boy (m)}
    }
    // noktadaki su yüzeyinin yüksekliği; su yoksa null
    suY(x, z) { return this.heightAt(x, z) < WATER ? WATER : null; }
    // kapı, bekleme noktası gibi nesnelerin yüksekliğinin ölçüldüğü yer: arazi ya da su yüzeyi
    zemin(x, z) { return Math.max(this.heightAt(x, z), WATER); }

    /* ---------- arazi ---------- */
    heightAt(x, z) {
      let fx = (x + HALF) / CELL, fz = (z + HALF) / CELL;
      if (fx < 0) fx = 0; else if (fx > N - 1e-4) fx = N - 1e-4;
      if (fz < 0) fz = 0; else if (fz > N - 1e-4) fz = N - 1e-4;
      const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz;
      const H = this.H, i = iz * (N + 1) + ix;
      const h00 = H[i], h10 = H[i + 1], h01 = H[i + N + 1], h11 = H[i + N + 2];
      if ((ix + iz) & 1) {
        if (u + v <= 1) return h00 + (h10 - h00) * u + (h01 - h00) * v;
        return h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
      }
      if (u >= v) return h00 + (h10 - h00) * u + (h11 - h10) * v;
      return h00 + (h11 - h01) * u + (h01 - h00) * v;
    }
    slopeAt(x, z) { // yüzey normalinin y bileşeni (1 = düz)
      const e = 2.5;
      const dx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
      const dz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
      return (2 * e) / Math.sqrt(dx * dx + dz * dz + 4 * e * e);
    }

    build(keepFn) {
      VEG.tCl.value = T.map.noise;
      this._lights();
      this._terrain();
      this._sky();
      this._water();
      this._hisar();
      this._us();
      this._extras();
      this._road();
      this._village();
      if (keepFn) this.keep = keepFn(this);
      this.keep.circles.push([VILLAGE.x, VILLAGE.z, VILLAGE.r]);
      this._trees();
      this._props();
      this._grass();
      if (this._traffic) this._traffic();
      this.setAtmosphere('gunduz');
    }

    /* ---------- ışık ve gölge ---------- */
    _lights() {
      const s = this.scene;
      this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.7);
      this.sun = new THREE.DirectionalLight(0xffffff, 2);
      s.add(this.hemi, this.sun, this.sun.target);
      s.fog = new THREE.FogExp2(0xc6d8e6, 0.0006);
      this._shadowSetup();
    }
    _shadowSetup() {
      const Q = this.Q, sh = this.sun.shadow;
      if (!Q.shadow) return;
      sh.mapSize.set(Q.shadow, Q.shadow);
      const c = sh.camera;
      if (sh.map) { sh.map.dispose(); sh.map = null; }
      this.focusShadow(this.shFocus ? this.shFocus.p : null, this.shFocus ? this.shFocus.range : 0);
    }
    // gölge haritasının kapsadığı alan: uçuşta geniş, hangar yakın çekiminde masa kadar
    focusShadow(p, range) {
      const Q = this.Q, sh = this.sun.shadow, c = sh.camera;
      this.shFocus = p ? { p, range } : null;
      if (!Q.shadow) return;
      const r = p ? range : Q.range;
      c.left = -r; c.right = r; c.top = r; c.bottom = -r;
      c.near = p ? 300 : 100; c.far = p ? 340 : 470;
      c.updateProjectionMatrix();
      sh.bias = p ? -0.00004 : -0.0003;
      sh.normalBias = p ? 0.0012 : 0.05;
    }
    // grafik ayarı değişince: gölge ve çimen yoğunluğu anında, ağaç sayısı sonraki açılışta
    setQuality(q) {
      if (!QUALITY[q]) return;
      this.quality = q;
      this.Q = Object.assign({}, QUALITY[q], { forest: this.Q.forest, scatter: this.Q.scatter, bush: this.Q.bush, rock: this.Q.rock });
      this._shadowSetup();
      if (this.grass) this.grass.geometry.instanceCount = Math.min(this.grassMax, this.Q.grass);
      this._apply();
    }
    // gölge alanını kameranın önüne taşı; doku adımına oturt ki gölgeler titremesin
    updateShadow(camera) {
      const Q = this.Q, a = this.atmo;
      if (!Q.shadow || !this.sun.castShadow) { FAR.fR.value = 0; return; }
      const d = this._sv.set(a.dir[0], a.dir[1], a.dir[2]).normalize();
      const F = this.shFocus, range = F ? F.range : Q.range;
      let cx, cy, cz;
      if (F) { cx = F.p.x; cy = F.p.y; cz = F.p.z; }
      else {
        const fw = this._sc.set(0, 0, -1).applyQuaternion(camera.quaternion);
        cx = camera.position.x + fw.x * range * 0.62; cz = camera.position.z + fw.z * range * 0.62;
        cy = Math.min(camera.position.y, this.heightAt(cx, cz) + 12);
      }
      const X = this._sx.set(d.z, 0, -d.x).normalize();
      const Y = this._sy.crossVectors(d, X).normalize();
      const step = (range * 2) / Q.shadow;
      const px = cx * X.x + cy * X.y + cz * X.z, py = cx * Y.x + cy * Y.y + cz * Y.z, pz = cx * d.x + cy * d.y + cz * d.z;
      const sx = Math.round(px / step) * step, sy = Math.round(py / step) * step;
      const tx = X.x * sx + Y.x * sy + d.x * pz, ty = X.y * sx + Y.y * sy + d.y * pz, tz = X.z * sx + Y.z * sy + d.z * pz;
      this.sun.target.position.set(tx, ty, tz);
      this.sun.position.set(tx + d.x * 320, ty + d.y * 320, tz + d.z * 320);
      this.sun.target.updateMatrixWorld();
      FAR.fX.value.copy(X); FAR.fY.value.copy(Y); FAR.fC.value.set(sx, sy); FAR.fR.value = range;
    }

    /* ---------- arazi ağı ve dokusu ---------- */
    _terrain() {
      const H = this.H, V = N + 1, M = T.map;
      for (let iz = 0; iz <= N; iz++) for (let ix = 0; ix <= N; ix++) H[iz * V + ix] = shape(-HALF + ix * CELL, -HALF + iz * CELL);
      const pos = new Float32Array(V * V * 3), hb = new Uint8Array(V * V * 4);
      for (let iz = 0; iz <= N; iz++) for (let ix = 0; ix <= N; ix++) {
        const i = iz * V + ix, y = H[i];
        pos[i * 3] = -HALF + ix * CELL; pos[i * 3 + 1] = y; pos[i * 3 + 2] = -HALF + iz * CELL;
        const e = Math.round(U.clamp((y + 20) / 320, 0, 1) * 65535);   // yükseklik: 16 bit, iki kanala bölünmüş
        hb[i * 4] = e >> 8; hb[i * 4 + 1] = e & 255; hb[i * 4 + 2] = 0; hb[i * 4 + 3] = 255;
      }
      const idx = new Uint16Array(N * N * 6);
      let k = 0;
      for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
        const a = iz * V + ix, b = a + 1, cc = a + V, d = cc + 1;
        if ((ix + iz) & 1) { idx[k++] = a; idx[k++] = cc; idx[k++] = b; idx[k++] = b; idx[k++] = cc; idx[k++] = d; }
        else { idx[k++] = a; idx[k++] = cc; idx[k++] = d; idx[k++] = a; idx[k++] = d; idx[k++] = b; }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeVertexNormals();
      this.NY = new Float32Array(V * V);
      const na = geo.attributes.normal.array;
      for (let i = 0; i < V * V; i++) this.NY[i] = na[i * 3 + 1];

      // yüzey haritası: taşlı çimen, toprak, kaya ağırlıkları ve ton; ayrıca su derinliği
      const sp = new Uint8Array(SP * SP * 4), sd = new Uint8Array(SP * SP * 4), o = [0, 0, 0, 0];
      for (let j = 0; j < SP; j++) for (let i = 0; i < SP; i++) {
        const x = -HALF + ((i + 0.5) / SP) * 2 * HALF, z = -HALF + ((j + 0.5) / SP) * 2 * HALF;
        const y = this.heightAt(x, z);
        this._surface(x, y, z, this._nyAt(x, z), o);
        const q = (j * SP + i) * 4;
        sp[q] = o[0] * 255; sp[q + 1] = o[1] * 255; sp[q + 2] = o[2] * 255; sp[q + 3] = o[3] * 255;
        const dp = U.clamp((WATER - y) / 8, 0, 1) * 255;
        sd[q] = sd[q + 1] = sd[q + 2] = dp; sd[q + 3] = 255;
      }
      const dt = (arr, size, smooth) => {
        const t = new THREE.DataTexture(arr, size, size, THREE.RGBAFormat);
        if (smooth) { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; }
        t.needsUpdate = true;
        return t;
      };
      this.splat = dt(sp, SP, true);
      this.shoreTex = dt(sd, SP, true);
      this.heightTex = dt(hb, V, false);

      const mat = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.5 });
      const simple = this.quality === 'dusuk';
      const splat = this.splat;
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.tSplat = { value: splat };
        sh.uniforms.tGrass = { value: M.grass }; sh.uniforms.tGround = { value: M.ground };
        sh.uniforms.tDirt = { value: M.dirt }; sh.uniforms.tRock = { value: M.rock }; sh.uniforms.tNoise = { value: M.noise };
        sh.uniforms.cOff = VEG.cOff; sh.uniforms.cStr = VEG.cStr;
        for (const k in FAR) sh.uniforms[k] = FAR[k];
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = position;\nvWN = normal;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWN;\nuniform vec2 cOff;\nuniform float cStr;\nuniform sampler2D tSplat;\nuniform sampler2D tGrass;\nuniform sampler2D tGround;\nuniform sampler2D tDirt;\nuniform sampler2D tRock;\nuniform sampler2D tNoise;\nvarying vec3 vWP;\n' + FARGLSL)
          .replace('#include <map_fragment>', [
            'vec4 sp = texture2D(tSplat, (vWP.xz + ' + HALF.toFixed(1) + ') / ' + (HALF * 2).toFixed(1) + ');',
            'float wg = max(0.0, 1.0 - sp.r - sp.g - sp.b);',
            'vec2 uN = vWP.xz * 0.19;',
            'float mac = texture2D(tNoise, vWP.xz * 0.0037).r;',
            simple ? [
              'vec3 tc = texture2D(tGrass, uN).rgb * wg + texture2D(tGround, uN * 0.42).rgb * sp.r + texture2D(tDirt, uN * 0.7).rgb * sp.g + texture2D(tRock, uN * 0.45).rgb * vec3(0.80, 0.75, 0.68) * sp.b;',
              'float mac2 = mac;',
            ].join('\n') : [
              'float farK = smoothstep(30.0, 230.0, length(vViewPosition));',
              'vec2 uF = vWP.xz * 0.0231;',
              'vec3 cg = mix(texture2D(tGrass, uN).rgb, texture2D(tGrass, uF).rgb, farK);',
              'vec3 cr = mix(texture2D(tGround, uN * 0.42).rgb, texture2D(tGround, uF * 1.7).rgb, farK);',
              'vec3 cd = mix(texture2D(tDirt, uN * 0.7).rgb, texture2D(tDirt, uF * 1.3).rgb, farK * 0.7);',
              'vec3 an = abs(normalize(vWN));',
              'vec3 ck = mix(texture2D(tRock, vWP.zy * 0.085).rgb, texture2D(tRock, vWP.xy * 0.085).rgb, an.z / max(an.x + an.z, 0.001));',
              'vec3 tc = cg * wg + cr * sp.r + cd * sp.g + ck * vec3(0.80, 0.75, 0.68) * sp.b;',
              'float mac2 = texture2D(tNoise, vWP.xz * 0.023 + 0.37).r;',
            ].join('\n'),
            'tc *= (0.70 + 0.38 * mac + 0.22 * mac2) * (0.5 + sp.a);',
            'tc = pow(tc, vec3(2.2));',
            'tc *= 1.0 - smoothstep(0.50, 0.72, texture2D(tNoise, vWP.xz * 0.0011 + cOff).r) * cStr;',
            'diffuseColor.rgb *= tc * farSh(vWP);',
          ].join('\n'));
        if (UG.yuzey) UG.yuzey(sh, { wp: 'vWP', wn: 'vWN', gur: 'tNoise', su: '(0.36 + 0.42 * sp.g + 0.1 * sp.r)', kar: '(0.80 - 0.12 * sp.g)' });
      };
      this.terrainMat = mat;
      this.terrain = new THREE.Mesh(geo, mat);
      this.terrain.receiveShadow = true;
      this.terrain.matrixAutoUpdate = false;
      this.scene.add(this.terrain);
    }
    _nyAt(x, z) { // yumuşatılmış yüzey eğimi (köşe normallerinden)
      let fx = U.clamp((x + HALF) / CELL, 0, N - 1e-4), fz = U.clamp((z + HALF) / CELL, 0, N - 1e-4);
      const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, A = this.NY, i = iz * (N + 1) + ix;
      return (A[i] * (1 - u) + A[i + 1] * u) * (1 - v) + (A[i + N + 1] * (1 - u) + A[i + N + 2] * u) * v;
    }

    // yüzey türü: o = [taşlı çimen, toprak, kaya, ton]; kalan ağırlık çimendir
    _surface(x, y, z, ny, o) {
      const n1 = U.fbm(x * 0.018 + 5, z * 0.018 + 2, 2, 31), n2 = U.fbm(x * 0.006 + 9, z * 0.006 + 4, 2, 47);
      let ground = U.smoothstep(0.47, 0.64, n2) * 0.9;
      let rock = 1 - U.smoothstep(0.64 + (n1 - 0.5) * 0.12, 0.83 + (n1 - 0.5) * 0.12, ny);
      const high = U.smoothstep(64, 150, y + (n2 - 0.5) * 50);       // yükseldikçe kuru, taşlı çimen
      ground = Math.max(ground, high * 0.9);
      let dirt = 0, tone = 0.5 + (n1 - 0.5) * 0.34 - high * 0.05;
      if (y < 2.4) {                                             // kıyı kumu ve göl tabanı
        const s = 1 - U.smoothstep(0.7, 2.4, y);
        dirt = Math.max(dirt, s); tone += 0.2 * s;
        if (y < 0) tone -= U.clamp(-y / 8, 0, 0.55);
      }
      const dH = Math.hypot(x - LAND.hisar.x, z - LAND.hisar.z);
      if (dH < 92) { const e = 1 - U.smoothstep(50, 92, dH + (n1 - 0.5) * 24); dirt = Math.max(dirt, e * 0.95); tone += 0.06 * e; }
      const dO = Math.hypot((x - LAND.orman.x + 30) / 205, (z - LAND.orman.z - 10) / 180);
      if (dO < 1.1) { const f = 1 - U.smoothstep(0.75, 1.1, dO); ground = Math.max(ground, f * 0.75); tone -= 0.08 * f; }
      const dA = Math.max(Math.abs(x - LAND.us.x) - 90.5, Math.abs(z - LAND.us.z) - 57.5);   // beton sahanın çevresi
      if (dA < 5) dirt = Math.max(dirt, 1 - U.smoothstep(0, 5, dA + (n1 - 0.5) * 3));
      const dU = Math.hypot(x - LAND.us.x, z - LAND.us.z);
      if (dU < 160) ground *= U.smoothstep(100, 160, dU);
      const rdD = roadD(x, z);                                    // asfaltın altı ve çakıllı banket
      if (rdD < 10) dirt = Math.max(dirt, 1 - U.smoothstep(4.0, 7.0, rdD + (n1 - 0.5) * 1.6));
      const dV = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);        // köy içi: çiğnenmiş toprak
      if (dV < VILLAGE.r + 12) { const e = 1 - U.smoothstep(VILLAGE.r - 22, VILLAGE.r + 12, dV); ground = Math.max(ground, e * 0.55); dirt = Math.max(dirt, e * U.smoothstep(0.42, 0.62, n1) * 0.85); }
      const td = trackD(x, z);                                    // araç yolları
      if (td < 8) dirt = Math.max(dirt, (1 - U.smoothstep(1.4 + n1 * 1.6, 4.4 + n1 * 2.2, td)) * 0.94);
      for (const k of ['orman', 'sirt']) { const p = this.pads[k] || (k === 'orman' ? { x: 330, z: 60 } : { x: -120, z: 250 }); const d = Math.hypot(x - p.x, z - p.z); if (d < 12) dirt = Math.max(dirt, 1 - U.smoothstep(5.5, 11, d)); }
      rock = U.clamp(rock, 0, 1); dirt = U.clamp(dirt, 0, 1) * (1 - rock);
      const veg = 1 - rock - dirt;
      o[0] = veg * ground; o[1] = dirt; o[2] = rock; o[3] = U.clamp(tone, 0, 1);
    }

    /* ---------- gökyüzü ---------- */
    _sky() {
      this.skyU = {
        map: { value: T.map.sky_gunduz }, bright: { value: 1 }, hazeCol: { value: new THREE.Color() }, haze: { value: 0.5 },
        moonDir: { value: new THREE.Vector3(0, 1, 0) }, moonCol: { value: new THREE.Color(0, 0, 0) }, sunGlow: { value: new THREE.Color(0, 0, 0) }, thermal: { value: 0 },
        tCl: { value: T.map.noise }, cTime: { value: 0 }, cCover: { value: 0 }, cLit: { value: new THREE.Color() }, cShade: { value: new THREE.Color() },
        cOfs: { value: new THREE.Vector2() }, uAy: { value: 1 }, uHz: { value: 11 }, uBis: { value: 1 }, uSim: { value: new THREE.Vector4(0, 1, 0, 0) }, uYer: { value: new THREE.Vector4(0, 0, 0, 0) },   // rüzgârın bulutu sürüklemesi, doğu-batı çevirme, pusun inceliği, bulut ışığı (1 güneşten, 0 tepeden), şimşek, yansımadaki zemin
      };
      const mat = new THREE.ShaderMaterial({
        uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
        vertexShader: 'varying vec3 vDir;\nvoid main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
        fragmentShader: [
          'uniform sampler2D map; uniform float bright; uniform vec3 hazeCol; uniform float haze; uniform vec3 moonDir; uniform vec3 moonCol; uniform vec3 sunGlow; uniform float thermal;',
          'uniform sampler2D tCl; uniform float cTime; uniform float cCover; uniform vec3 cLit; uniform vec3 cShade; uniform vec2 cOfs; uniform float uAy; uniform float uHz; uniform float uBis; uniform vec4 uSim; uniform vec4 uYer;',
          'varying vec3 vDir;',
          'void main(){',
          '  vec3 d = normalize(vDir);',
          '  vec2 uv = vec2(atan(d.z, d.x * uAy) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);',
          '  vec3 c = pow(texture2D(map, uv).rgb, vec3(2.2)) * bright;',
          '  float s = max(dot(d, moonDir), 0.0);',
          '  c += moonCol * (smoothstep(0.99962, 0.99985, s) * 3.0 + pow(s, 260.0) * 0.10);',
          '  c += sunGlow * (pow(s, 1800.0) * 6.0 + pow(s, 140.0) * 0.55 + pow(s, 12.0) * 0.10);',
          '  if (cCover > 0.01 && d.y > 0.012) {',
          '    vec2 p = d.xz / (d.y + 0.11);',
          '    vec2 wv = vec2(cTime * 0.0042, cTime * 0.0026) + cOfs;',
          '    float n = 0.56 * texture2D(tCl, p * 0.055 + wv).r + 0.30 * texture2D(tCl, p * 0.16 + wv * 2.1 + 0.37).r + 0.14 * texture2D(tCl, p * 0.43 + wv * 3.3 + 0.11).r;',
          '    float cl = smoothstep(1.0 - cCover, 1.0 - cCover + 0.26, n) * smoothstep(0.012, 0.15, d.y);',
          '    float nl = texture2D(tCl, (p + moonDir.xz * 0.9 * uBis) * 0.055 + wv).r;',
          '    float lt = clamp((n - nl) * 3.2 + 0.62, 0.0, 1.0);',
          '    vec3 cc = mix(cShade, cLit, lt) * bright + sunGlow * pow(s, 10.0) * 0.5;',
          '    c = mix(c, cc, cl * 0.93);',
          '    if (uSim.w > 0.0) c += vec3(0.72, 0.80, 1.0) * uSim.w * cl * (0.16 + 0.35 * lt) * (0.25 + 2.4 * pow(max(dot(d, uSim.xyz), 0.0), 9.0));',   // bulutun içinden aydınlanma
          '  }',
          '  float hz = exp(-max(d.y, 0.0) * uHz) * haze;',
          '  c = mix(c, hazeCol, clamp(hz, 0.0, 1.0));',
          '  if (uYer.w > 0.5) c = mix(c, uYer.rgb, smoothstep(0.0, 0.1, -d.y));',
          '  if (thermal > 0.5) c = vec3(0.012 + 0.03 * (1.0 - abs(d.y)));',
          '  gl_FragColor = vec4(c, 1.0);',
          '  #include <tonemapping_fragment>',
          '  #include <encodings_fragment>',
          '}',
        ].join('\n'),
      });
      this.sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat);
      this.sky.frustumCulled = false;
      this.sky.renderOrder = -10;
      this.scene.add(this.sky);
    }
    _env(name) {
      if (!this.envs[name]) this.envs[name] = this.pmrem.fromEquirectangular(T.map[ATMO[name].sky]).texture;
      return this.envs[name];
    }

    setAtmosphere(name) {
      this.atmoName = ATMO[name] ? name : 'gunduz';
      this.atmo = ATMO[this.atmoName];
      if (UG.havaUyarla) this.atmo = UG.havaUyarla(this.atmo, this) || this.atmo;   // hava.js: yağmur, sis, bulut ışığı ve gökyüzünü değiştirir
      this._apply();
    }
    get yolBoyu() { return this.yol ? this.yol.len : 0; }
    setThermal(on) {
      this.thermal = !!on;
      this._apply();
    }
    // hava ve termal görüşe göre ışık, sis, gökyüzü
    _apply() {
      const a = this.atmo, t = this.thermal, f = this.scene.fog, su = this.skyU, r = this.renderer;
      su.map.value = T.map[a.sky];
      su.thermal.value = t ? 1 : 0;
      su.moonDir.value.set(a.vis[0], a.vis[1], a.vis[2]).normalize();
      if (!a.yansi) this.scene.environment = this._env(a.ortu || this.atmoName);
      su.uAy.value = a.ay || 1; su.uHz.value = a.pus || 11; su.uBis.value = a.bis == null ? 1 : a.bis;
      if (t) { // termal kamera gün ışığına bakmaz: her şey düz gri, sıcak olan parlak
        f.color.setHex(0x050505); f.density = a.isiSis || 0.0009;
        this.hemi.color.setHex(0xffffff); this.hemi.groundColor.setHex(0xb0b0b0); this.hemi.intensity = 1.15;
        this.sun.color.setHex(0xffffff); this.sun.intensity = 0.12;
        su.moonCol.value.setHex(0x000000); su.sunGlow.value.setHex(0x000000); su.cCover.value = 0;
        r.toneMappingExposure = 0.85;
      } else {
        f.color.copy(U.col(a.fog)); f.density = a.dens;
        this.hemi.color.copy(U.col(a.hemiS)); this.hemi.groundColor.copy(U.col(a.hemiG)); this.hemi.intensity = a.hemiI;
        this.sun.color.copy(U.col(a.sun)); this.sun.intensity = a.sunI;
        su.bright.value = a.skyB; su.haze.value = a.haze; su.hazeCol.value.copy(U.col(a.fog));
        su.moonCol.value.setRGB(0.9, 0.95, 1.0).multiplyScalar(a.moon);
        su.sunGlow.value.copy(U.col(a.sun)).multiplyScalar(a.glare || 0);
        su.cCover.value = a.cloud ? a.cloud.cover : 0;
        if (a.cloud) { su.cLit.value.copy(U.col(a.cloud.lit)); su.cShade.value.copy(U.col(a.cloud.shade)); }
        r.toneMappingExposure = a.exp;
      }
      this.sun.castShadow = !!this.Q.shadow && a.shadow;
      if (!this.sun.castShadow) {
        this.sun.target.position.set(0, 0, 0);
        this.sun.position.set(a.dir[0] * 320, a.dir[1] * 320, a.dir[2] * 320);
        this.sun.target.updateMatrixWorld();
      }
      const wu = this.waterU;
      if (wu) {
        wu.sky.value = T.map[a.sky];
        wu.deep.value.copy(U.col(t ? 0x050505 : a.waterDeep)); wu.shallow.value.copy(U.col(t ? 0x0a0a0a : a.waterShallow));
        wu.sunDir.value.set(a.vis[0], a.vis[1], a.vis[2]).normalize();
        wu.sunCol.value.copy(U.col(a.sun)).multiplyScalar(t ? 0 : a.spec);
        wu.skyB.value = t ? 0.02 : (a.suGok || a.skyB) * (a.night ? 0.42 : 1); wu.uAy.value = a.ay || 1; wu.uGok.value.copy(U.col(a.suRenk || 0xffffff));
        wu.lightK.value = t ? 0.05 : a.night ? 0.1 : Math.min(1, a.sunI * 0.3 + a.hemiI * 0.4);
        wu.fogCol.value.copy(f.color); wu.fogDens.value = f.density;
      }
      VEG.cStr.value = t || !a.cloud ? 0 : a.cloud.shadow;
      const hk = this.post ? 2.4 : 1.5;                                       // kamera görüntüsü açıkken ışıklar parlar
      for (const m of this.lamps) { m.emissive.copy(U.col(a.night && !t ? m.userData.lamp : 0x000000)); m.emissiveIntensity = this.post ? 3.2 : 1; }
      for (const o of this.nightOnly) o.visible = a.night && !t;
      for (const m of this.hot) { m.emissive.setHex(t ? 0xffffff : 0x000000); m.emissiveIntensity = t ? hk : 1; }
      if (!FAR.tFar.value) { FAR.tFar.value = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat); FAR.tFar.value.needsUpdate = true; this.farNone = FAR.tFar.value; }
      const far = !t && a.far && this._farMask ? a.far : 0;
      FAR.fStr.value = far;
      FAR.tFar.value = far ? this._farMask(a.ortu || this.atmoName) : this.farNone;
      if (a.yansi) this.scene.environment = a.yansi(this);                     // hava.js: o anki gökyüzünden çizilmiş yansıma
    }
    registerHot(mat) {
      if (this.hot.indexOf(mat) < 0) this.hot.push(mat);
      mat.emissive.setHex(this.thermal ? 0xffffff : 0x000000); mat.emissiveIntensity = this.thermal ? (this.post ? 2.4 : 1.5) : 1;
    }
    // kamera görüntüsü (çok örnekli ara bellek) açıldı ya da kapandı: yaprak kenarları yumuşasın, ışıklar parlasın
    setPost(on) {
      this.post = !!on;
      for (const m of this.vegMats) if (m.alphaTest) m.alphaToCoverage = this.post;
      this._apply();
    }

    /* ---------- su ---------- */
    _water() {
      const geo = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 1, 1);
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, WATER, 0);
      this.waterU = {
        tN: { value: T.map.waterN }, sky: { value: T.map.sky_gunduz }, tShore: { value: this.shoreTex }, time: { value: 0 },
        deep: { value: new THREE.Color() }, shallow: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
        sunCol: { value: new THREE.Color() }, skyB: { value: 1 }, fogCol: { value: new THREE.Color() }, fogDens: { value: 0.0006 }, lightK: { value: 1 },
        uAy: { value: 1 }, uGok: { value: new THREE.Color(1, 1, 1) }, uDalga: { value: 1 }, uYag: YUZEY.uYag || { value: 0 },
      };
      const mat = new THREE.ShaderMaterial({
        uniforms: this.waterU, transparent: true,
        vertexShader: 'varying vec3 vW;\nvoid main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
          'uniform sampler2D tN; uniform sampler2D sky; uniform sampler2D tShore; uniform float time; uniform vec3 deep; uniform vec3 shallow; uniform vec3 sunDir; uniform vec3 sunCol; uniform float skyB; uniform vec3 fogCol; uniform float fogDens; uniform float lightK; uniform float uAy; uniform vec3 uGok; uniform float uDalga; uniform float uYag;',
          'varying vec3 vW;',
          UG.HALKA || 'vec2 yHalka(vec2 p, float t) { return vec2(0.0); }',
          'void main(){',
          '  float dep = texture2D(tShore, (vW.xz + ' + HALF.toFixed(1) + ') / ' + (HALF * 2).toFixed(1) + ').r * 8.0;',
          '  vec2 u = vW.xz;',
          '  float dist = length(cameraPosition - vW);',
          '  vec3 n1 = texture2D(tN, u * 0.045 + vec2(time * 0.018, time * 0.011)).xyz * 2.0 - 1.0;',
          '  vec3 n2 = texture2D(tN, u * 0.11 - vec2(time * 0.021, -time * 0.016)).xyz * 2.0 - 1.0;',
          '  float calm = 0.30 / (1.0 + dist * 0.010) * uDalga;',
          '  vec2 hk = vec2(0.0);',
          '  if (uYag > 0.0 && dist < 34.0) hk = (yHalka(u * 1.7, time) + yHalka(u * 2.9 + 7.0, time * 1.13)) * uYag * 0.5 * (1.0 - smoothstep(9.0, 34.0, dist));',
          '  vec3 n = normalize(vec3((n1.x + n2.x) * calm + hk.x, 1.0, (n1.y + n2.y) * calm + hk.y));',
          '  vec3 V = normalize(cameraPosition - vW);',
          '  float nv = max(dot(n, V), 0.0);',
          '  float fres = 0.03 + 0.97 * pow(1.0 - nv, 5.0);',
          '  vec3 R = reflect(-V, n); R.y = abs(R.y);',
          '  vec2 suv = vec2(atan(R.z, R.x * uAy) * 0.15915494 + 0.5, asin(clamp(R.y, -1.0, 1.0)) * 0.31830989 + 0.5);',
          '  vec3 refl = pow(texture2D(sky, suv).rgb, vec3(2.2)) * skyB * uGok;',
          '  vec3 body = mix(shallow, deep, clamp(dep / 5.5, 0.0, 1.0));',
          '  vec3 c = mix(body, refl, fres);',
          '  c += sunCol * pow(max(dot(R, sunDir), 0.0), 420.0) * 5.0;',
          '  float a = max(mix(0.28, 0.97, clamp(dep / 1.6, 0.0, 1.0)), fres);',
          '  float foam = (1.0 - smoothstep(0.0, 0.3, dep)) * (0.55 + 0.45 * n1.x);',
          '  c = mix(c, vec3(0.7) * lightK, clamp(foam, 0.0, 1.0) * 0.4);',
          '  float fd = dist * fogDens; c = mix(fogCol, c, exp(-fd * fd));',
          '  gl_FragColor = vec4(c, a);',
          '  #include <tonemapping_fragment>',
          '  #include <encodings_fragment>',
          '}',
        ].join('\n'),
      });
      const m = new THREE.Mesh(geo, mat);
      m.matrixAutoUpdate = false;
      m.renderOrder = 1;
      this.scene.add(m);
      this.water = m;
    }

    /* ---------- çarpışma kayıtları ---------- */
    _key(ix, iz) { return (ix + 512) * 2048 + (iz + 512); }
    _reg(kind, i, x0, x1, z0, z1) {
      const G = 24, pad = 0.6;
      for (let ix = Math.floor((x0 - pad) / G); ix <= Math.floor((x1 + pad) / G); ix++)
        for (let iz = Math.floor((z0 - pad) / G); iz <= Math.floor((z1 + pad) / G); iz++) {
          const k = this._key(ix, iz);
          let a = this.grid.get(k);
          if (!a) this.grid.set(k, (a = []));
          a.push(kind, i);
        }
    }
    addBox(x0, x1, y0, y1, z0, z1) {
      this.boxes.push({ x0, x1, y0, y1, z0, z1 });
      this._reg(0, this.boxes.length - 1, x0, x1, z0, z1);
    }
    addCyl(x, z, y0, y1, r) {
      this.cyls.push({ x, z, y0, y1, r });
      this._reg(1, this.cyls.length - 1, x - r, x + r, z - r, z + r);
    }
    addTree(x, z, y0, s, kind) {
      this.trees.push({ x, z, y0, s, kind });
      const r = 2.2 * s;
      this._reg(2, this.trees.length - 1, x - r, x + r, z - r, z + r);
    }

    /* Drone'un altındaki en yüksek yüzey (arazi, çatı, kule tepesi) */
    surfaceBelow(x, z, y) {
      let s = this.heightAt(x, z);
      const a = this.grid.get(this._key(Math.floor(x / 24), Math.floor(z / 24)));
      if (a) for (let i = 0; i < a.length; i += 2) {
        if (a[i] === 0) {
          const b = this.boxes[a[i + 1]];
          if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 <= y + 0.7 && b.y1 > s) s = b.y1;
        } else if (a[i] === 1) {
          const c = this.cyls[a[i + 1]];
          const dx = x - c.x, dz = z - c.z;
          if (dx * dx + dz * dz <= c.r * c.r && c.y1 <= y + 0.7 && c.y1 > s) s = c.y1;
        }
      }
      return s;
    }

    /* Yan çarpışma: küre (p, rad) engellere değiyor mu?  out: {nx,ny,nz,depth,kind} */
    hit(px, py, pz, rad, out) {
      const a = this.grid.get(this._key(Math.floor(px / 24), Math.floor(pz / 24)));
      if (!a) return null;
      let best = null;
      for (let i = 0; i < a.length; i += 2) {
        const t = a[i], j = a[i + 1];
        if (t === 0) {
          const b = this.boxes[j];
          if (py >= b.y1 && px >= b.x0 && px <= b.x1 && pz >= b.z0 && pz <= b.z1) continue; // üstünde: zemin sayılır
          const cx = px < b.x0 ? b.x0 : px > b.x1 ? b.x1 : px;
          const cy = py < b.y0 ? b.y0 : py > b.y1 ? b.y1 : py;
          const cz = pz < b.z0 ? b.z0 : pz > b.z1 ? b.z1 : pz;
          let dx = px - cx, dy = py - cy, dz = pz - cz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= rad * rad) continue;
          let d = Math.sqrt(d2);
          if (d < 1e-5) { // içinde: en yakın yüze it
            const ex = Math.min(px - b.x0, b.x1 - px), ey = Math.min(py - b.y0, b.y1 - py), ez = Math.min(pz - b.z0, b.z1 - pz);
            dx = dy = dz = 0;
            if (ey <= ex && ey <= ez) { dy = py - b.y0 < b.y1 - py ? -1 : 1; d = -ey; }
            else if (ex <= ez) { dx = px - b.x0 < b.x1 - px ? -1 : 1; d = -ex; }
            else { dz = pz - b.z0 < b.z1 - pz ? -1 : 1; d = -ez; }
            out.nx = dx; out.ny = dy; out.nz = dz; out.depth = rad - d; out.kind = 'duvar';
            return out;
          }
          out.nx = dx / d; out.ny = dy / d; out.nz = dz / d; out.depth = rad - d; out.kind = 'duvar';
          best = out;
        } else if (t === 1) {
          const c = this.cyls[j];
          if (py < c.y0 - rad || py > c.y1 + rad) continue;
          const dx = px - c.x, dz = pz - c.z;
          const d = Math.sqrt(dx * dx + dz * dz);
          if (d >= c.r + rad) continue;
          if (py >= c.y1 && d <= c.r) continue; // üstünde: zemin sayılır
          const k = d > 1e-5 ? 1 / d : 0;
          out.nx = dx * k; out.ny = 0; out.nz = dz * k; out.depth = c.r + rad - d; out.kind = 'duvar';
          best = out;
        } else {
          const tr = this.trees[j];
          const yr = (py - tr.y0) / tr.s;
          if (yr < -0.2 || yr > (tr.kind ? 6.0 : 6.9)) continue;
          let r;
          if (tr.kind === 0) r = yr < 1.0 ? 0.22 : 1.3 * (1 - (yr - 1.0) / 5.9) + 0.1;   // çam
          else { const e = (yr - 3.9) / 2.0; r = yr < 2.0 ? 0.26 : e * e < 1 ? 1.85 * Math.sqrt(1 - e * e) : 0; } // yapraklı
          if (r <= 0) continue;
          r *= tr.s;
          const dx = px - tr.x, dz = pz - tr.z;
          const d = Math.sqrt(dx * dx + dz * dz);
          if (d >= r + rad) continue;
          const k = d > 1e-5 ? 1 / d : 0;
          out.nx = dx * k; out.ny = 0; out.nz = dz * k; out.depth = r + rad - d; out.kind = 'agac';
          best = out;
        }
      }
      return best;
    }

    // çevrede (r metre) en yüksek nokta: arazi, yapı ve ağaç tepeleri
    enYuksek(x, z, r) {
      let h = Math.max(this.heightAt(x, z), this.heightAt(x + r, z), this.heightAt(x - r, z), this.heightAt(x, z + r), this.heightAt(x, z - r));
      for (let ix = Math.floor((x - r) / 24); ix <= Math.floor((x + r) / 24); ix++) for (let iz = Math.floor((z - r) / 24); iz <= Math.floor((z + r) / 24); iz++) {
        const a = this.grid.get(this._key(ix, iz));
        if (a) for (let i = 0; i < a.length; i += 2) {
          if (a[i] === 0) { const b = this.boxes[a[i + 1]]; if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) h = Math.max(h, b.y1); }
          else if (a[i] === 1) { const c = this.cyls[a[i + 1]]; if (Math.hypot(x - c.x, z - c.z) < r + c.r) h = Math.max(h, c.y1); }
          else { const t = this.trees[a[i + 1]]; if (Math.hypot(x - t.x, z - t.z) < r + 1.5 * t.s) h = Math.max(h, t.y0 + 6.9 * t.s); }
        }
      }
      return h;
    }

    // iki nokta arasında arazi görüşü kapatıyor mu?
    losBlocked(ax, ay, az, bx, by, bz) {
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const n = Math.max(2, Math.ceil(len / 4));
      for (let i = 1; i < n; i++) {
        const t = i / n;
        if (this.heightAt(ax + dx * t, az + dz * t) > ay + dy * t + 0.3) return true;
      }
      return false;
    }

    _clear(x, z, r) {
      for (const c of this.keep.circles) if (Math.hypot(x - c[0], z - c[1]) < c[2] + r) return false;
      for (const s of this.keep.segs) {
        const dx = s[2] - s[0], dz = s[3] - s[1];
        const l2 = dx * dx + dz * dz || 1;
        const t = U.clamp(((x - s[0]) * dx + (z - s[1]) * dz) / l2, 0, 1);
        if (Math.hypot(x - (s[0] + dx * t), z - (s[1] + dz * t)) < s[4] + r) return false;
      }
      return true;
    }

    _std(o) { // ortak fiziksel malzeme
      const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0, envMapIntensity: 0.7 }, o));
      m.onBeforeCompile = yuzeyPatch;
      return m;
    }
    _static(m) { m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); return m; }

    /* ---------- Hisar kalesi ---------- */
    _hisar() {
      const F = LAND.hisar, y0 = F.y, M = T.map;
      const b = new U.Builder(4.2);
      const STONE = 0xd9cfbb, STONE2 = 0xcbbfa8, DARK = 0xa3987f;
      const W = 36, WH = 9;
      const wall = (x0, x1, z0, z1, h, color, cap) => {
        b.box(x1 - x0, h + 2, z1 - z0, F.x + (x0 + x1) / 2, y0 + h / 2 - 1, F.z + (z0 + z1) / 2, color || STONE, 0, 0.03);
        this.addBox(F.x + x0, F.x + x1, y0 - 2, y0 + h + (cap == null ? 1.3 : cap), F.z + z0, F.z + z1);
      };
      wall(-W - 1.5, W + 1.5, -W - 1.5, -W + 1.5, WH);            // kuzey
      wall(W - 1.5, W + 1.5, -W, W, WH);                          // doğu
      wall(-W - 1.5, -W + 1.5, -W, W, WH);                        // batı
      wall(-W - 1.5, -10.5, W - 1.5, W + 1.5, WH);                // güney (sol)
      wall(10.5, W + 1.5, W - 1.5, W + 1.5, WH);                  // güney (sağ)
      wall(-10.5, -4.5, W - 3.5, W + 3.5, 14, STONE2);            // kapı kuleleri
      wall(4.5, 10.5, W - 3.5, W + 3.5, 14, STONE2);
      b.box(9, 4.5, 5, F.x, y0 + 7.5 + 2.25, F.z + W, STONE2, 0, 0.03);   // kemer
      this.addBox(F.x - 4.5, F.x + 4.5, y0 + 7.5, y0 + 12.6, F.z + W - 2.5, F.z + W + 2.5);
      const towers = [[-W, -W], [W, -W], [-W, W], [W, W]];
      for (const t of towers) {
        b.cyl(5.5, 6.1, 17, 18, F.x + t[0], y0 + 6.5, F.z + t[1], STONE2, 0.02);
        b.cyl(6.0, 5.5, 0.9, 18, F.x + t[0], y0 + 14.6, F.z + t[1], DARK, 0.02);
        this.addCyl(F.x + t[0], F.z + t[1], y0 - 2, y0 + 15, 5.9);
      }
      for (const t of [[W, 0], [-W, 0], [0, -W]]) wall(t[0] - 3.5, t[0] + 3.5, t[1] - 3.5, t[1] + 3.5, 12.5, STONE2);
      const KX = 0, KZ = -15, KS = 7, KH = 26;                      // iç kale
      wall(KX - KS, KX + KS, KZ - KS, KZ + KS, KH, STONE, 0);
      b.box(15.4, 1.2, 15.4, F.x + KX, y0 + KH - 2.2, F.z + KZ, DARK, 0, 0.03);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(1.1, 2.4, 0.5, F.x + KX + s * 3.4, y0 + 9 + i * 6, F.z + KZ + KS - 0.1, 0x2a2622); // mazgal pencereleri
      const bx = -20, bz = 15;                                      // kışla
      b.box(20, 5, 9, F.x + bx, y0 + 2.5, F.z + bz, 0xe2d8c4, 0, 0.03);
      for (let i = 0; i < 5; i++) b.box(1.3, 1.5, 0.3, F.x + bx - 8 + i * 4, y0 + 2.9, F.z + bz + 4.45, 0x2a2622);
      this.addBox(F.x + bx - 10, F.x + bx + 10, y0, y0 + 8.2, F.z + bz - 4.5, F.z + bz + 4.5);
      b.cyl(1.7, 1.9, 1.2, 14, F.x + 17, y0 + 0.6, F.z + 22, DARK, 0.03);  // kuyu
      this.addCyl(F.x + 17, F.z + 22, y0, y0 + 1.2, 1.9);
      for (let i = 0; i < 9; i++) {                                // yokuş taşları
        const zz = F.z + W + 6 + i * 6.5, yy = this.heightAt(F.x, zz);
        b.box(7, 0.5, 5.5, F.x, yy + 0.02, zz, DARK, 0, 0.05, -Math.atan2(this.heightAt(F.x, zz + 3) - this.heightAt(F.x, zz - 3), 6));
      }
      // mazgal dişleri
      const tooth = (x, y, z, ry) => b.box(1.6, 1.5, 1.1, x, y, z, STONE2, ry, 0.04);
      const row = (x0, z0, x1, z1, y) => {
        const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / 3.1));
        const ry = Math.atan2(-(z1 - z0), x1 - x0);
        for (let i = 0; i <= n; i++) tooth(F.x + x0 + ((x1 - x0) * i) / n, y0 + y, F.z + z0 + ((z1 - z0) * i) / n, ry);
      };
      row(-W, -W, W, -W, WH + 0.6); row(W, -W, W, W, WH + 0.6); row(-W, -W, -W, W, WH + 0.6);
      row(-W, W, -11, W, WH + 0.6); row(11, W, W, W, WH + 0.6);
      for (const t of towers) for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; tooth(F.x + t[0] + Math.cos(a) * 5.1, y0 + 15.7, F.z + t[1] + Math.sin(a) * 5.1, -a + Math.PI / 2); }
      for (let i = 0; i < 4; i++) for (let j = -2; j <= 2; j++) {
        const a = (i * Math.PI) / 2, ox = Math.cos(a) * 6.5 - Math.sin(a) * j * 3, oz = Math.sin(a) * 6.5 + Math.cos(a) * j * 3;
        tooth(F.x + KX + ox, y0 + KH + 0.75, F.z + KZ + oz, -a + Math.PI / 2);
      }
      for (const t of [[-7.5, W], [7.5, W]]) for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; tooth(F.x + t[0] + Math.cos(a) * 2.6, y0 + 14.7, F.z + t[1] + Math.sin(a) * 3.2, 0); }
      this._static(b.mesh(this._std({ map: M.stone, normalMap: M.stoneN, normalScale: new THREE.Vector2(0.9, 0.9), vertexColors: true, roughness: 0.93, envMapIntensity: 0.5 })));
      // kiremit çatı
      const rb = new U.Builder(1.3);
      const roof = new THREE.CylinderGeometry(0.01, 7.1, 3.0, 4, 1);
      roof.rotateY(Math.PI / 4);
      rb.add(roof, rb.mat(F.x + bx, y0 + 6.5, F.z + bz, 0, 0, 0, 2.1, 1, 1), 0xb0603f, 0.05);
      this._static(rb.mesh(this._std({ map: M.sac, vertexColors: true, roughness: 0.82, envMapIntensity: 0.4 })));
      // bayrak direği ve bayrak
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 11, 8), this._std({ color: U.col(0xd8d8d8), metalness: 0.7, roughness: 0.35 }));
      pole.position.set(F.x + KX, y0 + KH + 5.5, F.z + KZ);
      pole.castShadow = true;
      this.scene.add(pole);
      this.addCyl(F.x + KX, F.z + KZ, y0 + KH, y0 + KH + 11, 0.4);
      const fc = T.canvas(300, 200), g = fc.getContext('2d');
      g.fillStyle = '#e30a17'; g.fillRect(0, 0, 300, 200);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(100, 100, 50, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e30a17'; g.beginPath(); g.arc(112.5, 100, 40, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = Math.PI + (i * Math.PI) / 5, rr = i % 2 === 0 ? 25 : 25 * 0.382;
        const px = 164.2 + Math.cos(a) * rr, py = 100 + Math.sin(a) * rr;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
      const fg = new THREE.PlaneGeometry(6.6, 4.4, 14, 4);
      fg.translate(3.3, 0, 0);
      this.flag = new THREE.Mesh(fg, this._std({ map: T.make(fc, { clamp: true }), side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.3 }));
      this.flag.position.set(F.x + KX + 0.14, y0 + KH + 8.6, F.z + KZ);
      this.flag.rotation.y = -0.5;
      this.flag.castShadow = true;
      this.flagBase = fg.attributes.position.array.slice();
      this.scene.add(this.flag);
      // burç flamaları
      const pb = new U.Builder();
      for (const t of towers) {
        pb.cyl(0.08, 0.08, 5, 6, F.x + t[0], y0 + 18, F.z + t[1], 0xd0d0d0);
        const tri = new THREE.BufferGeometry();
        tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.7, 0, 0, -0.7, 0, 3.2, 0, 0], 3));
        tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
        pb.add(tri, pb.mat(F.x + t[0], y0 + 19.6, F.z + t[1], 0, -0.5, 0), 0x19d3c5);
      }
      this._static(pb.mesh(this._std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 })));
      this.pads.kule = { x: F.x + KX + 3.2, z: F.z + KZ + 3.2, y: y0 + KH + 0.02, r: 3.2, ad: 'İç kale tepesi' };
    }

    /* ---------- Üs ---------- */
    _us() {
      const B = LAND.us, y0 = B.y, M = T.map;
      // beton saha: fotoğraf beton dokusu üstüne derz, leke ve çizgiler
      const cv = T.canvas(2048, 1280), g = cv.getContext('2d');
      const S = 2048 / 176; // piksel / metre
      const rnd = U.rng(5);
      g.strokeStyle = 'rgba(38,42,44,0.5)'; g.lineWidth = 1.3;                       // derzler
      for (let x = 0; x <= 2048; x += S * 5.5) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1280); g.stroke(); }
      for (let y = 0; y <= 1280; y += S * 5.5) { g.beginPath(); g.moveTo(0, y); g.lineTo(2048, y); g.stroke(); }
      for (let i = 0; i < 520; i++) {                                                // lekeler, yağ izleri
        const x = rnd() * 2048, y = rnd() * 1280, r = 6 + rnd() * rnd() * 80;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const dark = rnd() > 0.35;
        gr.addColorStop(0, dark ? 'rgba(22,24,24,' + (0.05 + rnd() * 0.16) + ')' : 'rgba(250,250,244,' + (0.04 + rnd() * 0.1) + ')');
        gr.addColorStop(1, dark ? 'rgba(22,24,24,0)' : 'rgba(250,250,244,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 26; i++) {                                                 // lastik izleri
        const y = 300 + rnd() * 700, x = rnd() * 1500, l = 200 + rnd() * 500;
        g.strokeStyle = 'rgba(16,16,16,' + (0.05 + rnd() * 0.1) + ')'; g.lineWidth = 3 + rnd() * 3;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y + (rnd() - 0.5) * 60, x + l * 0.7, y + (rnd() - 0.5) * 60, x + l, y + (rnd() - 0.5) * 30); g.stroke();
      }
      // boya katmanı ayrı tuvalde: yıpranma yalnızca boyayı aşındırsın
      const pc = T.canvas(2048, 1280), p = pc.getContext('2d');
      p.strokeStyle = 'rgba(236,236,228,0.92)'; p.lineWidth = 7; p.strokeRect(16, 16, 2016, 1248);
      const cx = 1024, cy = 640;
      const pad = (px, pz, r, label, main) => {
        const X = cx + px * S, Y = cy + pz * S;
        p.fillStyle = main ? 'rgba(34,40,44,0.94)' : 'rgba(44,50,54,0.9)';
        p.beginPath(); p.arc(X, Y, r * S, 0, Math.PI * 2); p.fill();
        p.strokeStyle = main ? '#19d3c5' : '#e8c25a'; p.lineWidth = main ? 13 : 8;
        p.beginPath(); p.arc(X, Y, r * S - 9, 0, Math.PI * 2); p.stroke();
        p.fillStyle = '#f2f2ec';
        p.font = '800 ' + Math.floor(r * S * 1.1) + 'px "Arial Narrow",Arial,sans-serif';
        p.textAlign = 'center'; p.textBaseline = 'middle';
        p.fillText(label, X, Y + 4);
      };
      p.strokeStyle = '#e8c25a'; p.lineWidth = 6;
      p.beginPath(); p.moveTo(cx, cy); p.lineTo(cx + 78 * S, cy); p.stroke();
      p.beginPath(); p.moveTo(cx - 44 * S, cy - 34 * S); p.lineTo(cx - 44 * S, cy + 34 * S); p.stroke();
      pad(0, 0, 9, 'H', true);
      pad(-44, -30, 5, '1'); pad(-44, 0, 5, '2'); pad(-44, 30, 5, '3');
      p.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 1500; i++) { p.fillStyle = 'rgba(0,0,0,' + (0.15 + rnd() * 0.5) + ')'; p.fillRect(rnd() * 2048, rnd() * 1280, 1 + rnd() * 6, 1 + rnd() * 3); }
      g.drawImage(pc, 0, 0);
      const amat = this._std({ map: T.make(cv, { clamp: true }), roughness: 0.88, envMapIntensity: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      amat.onBeforeCompile = (sh) => {
        sh.uniforms.tCon = { value: M.concrete }; sh.uniforms.tNoise = { value: M.noise }; sh.uniforms.cOff = VEG.cOff; sh.uniforms.cStr = VEG.cStr;
        for (const k in FAR) sh.uniforms[k] = FAR[k];
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tCon;\nuniform sampler2D tNoise;\nuniform vec2 cOff;\nuniform float cStr;\nvarying vec3 vWP;\n' + FARGLSL)
          .replace('#include <map_fragment>', [
            'vec3 con = texture2D(tCon, vWP.xz * 0.31).rgb * (0.52 + 0.24 * texture2D(tNoise, vWP.xz * 0.013).r);',
            'vec4 ov = texture2D(map, vUv);',
            'diffuseColor.rgb *= pow(mix(con, ov.rgb, ov.a), vec3(2.2)) * (1.0 - smoothstep(0.50, 0.72, texture2D(tNoise, vWP.xz * 0.0011 + cOff).r) * cStr) * farSh(vWP);',
          ].join('\n'));
        if (UG.yuzey) UG.yuzey(sh, { wp: 'vWP', gur: 'tNoise', su: '0.66', kar: '0.86' });
      };
      const apron = new THREE.Mesh(new THREE.PlaneGeometry(176, 110), amat);
      apron.rotation.x = -Math.PI / 2;
      apron.position.set(B.x, y0 + 0.04, B.z);
      apron.receiveShadow = true;
      this.scene.add(apron);
      this.pads.us = { x: B.x, z: B.z, y: y0 + 0.04, r: 9, ad: 'Üs pisti' };
      this.pads.us1 = { x: B.x - 44, z: B.z - 30, y: y0 + 0.04, r: 5, ad: '1 numaralı pist' };
      this.pads.us2 = { x: B.x - 44, z: B.z, y: y0 + 0.04, r: 5, ad: '2 numaralı pist' };
      this.pads.us3 = { x: B.x - 44, z: B.z + 30, y: y0 + 0.04, r: 5, ad: '3 numaralı pist' };

      const sac = new U.Builder(2.2);     // oluklu sac yüzeyler
      const dz = new U.Builder(3);        // düz boyalı yüzeyler
      const OLIVE = 0x77805f, GREY = 0xb4b9bb, DARK = 0x2f3437;
      const hg = new THREE.CylinderGeometry(10, 10, 30, 24, 1, false, 0, Math.PI);   // hangar
      sac.add(hg, sac.mat(B.x + 58, y0, B.z - 34, 0, 0, Math.PI / 2), OLIVE, 0.03);
      dz.box(30, 0.3, 20, B.x + 58, y0 + 0.15, B.z - 34, 0x74797c);
      dz.box(0.3, 7.4, 11, B.x + 42.9, y0 + 3.7, B.z - 34, 0x3c4234);                // kapı
      this.addBox(B.x + 43, B.x + 73, y0, y0 + 10, B.z - 44, B.z - 24);
      const cont = [[60, 38, 0x3a8079, 0], [60, 41.2, 0xa25a3c, 0], [67.5, 39.6, 0xc9cbc2, 0.03], [61, 39.6, 0x44688a, 0, 2.7]];
      for (const c of cont) sac.box(6.1, 2.6, 2.5, B.x + c[0], y0 + 1.35 + (c[4] || 0), B.z + c[1], c[2], c[3], 0.03);
      this.addBox(B.x + 56.5, B.x + 71, y0, y0 + 2.7, B.z + 36.5, B.z + 42.6);
      this.addBox(B.x + 57.8, B.x + 64.2, y0 + 2.7, y0 + 5.4, B.z + 38.3, B.z + 40.9);
      const tx = B.x - 70, tz = B.z - 40;                                              // gözetleme kulesi
      for (const o of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) dz.box(0.3, 11, 0.3, tx + o[0], y0 + 5.5, tz + o[1], DARK);
      for (let i = 0; i < 3; i++) { dz.box(3.5, 0.12, 0.12, tx, y0 + 2.5 + i * 3, tz - 1.6, DARK, 0, 0, 0, 0.5); dz.box(3.5, 0.12, 0.12, tx, y0 + 2.5 + i * 3, tz + 1.6, DARK, 0, 0, 0, -0.5); }
      dz.box(4.6, 0.3, 4.6, tx, y0 + 11, tz, 0x6d583f);
      dz.box(4.2, 2.3, 4.2, tx, y0 + 12.3, tz, OLIVE, 0, 0.04);
      dz.add(new THREE.CylinderGeometry(0.01, 3.6, 1.6, 4, 1), dz.mat(tx, y0 + 14.3, tz, 0, Math.PI / 4, 0), 0x565f48);
      this.addCyl(tx, tz, y0, y0 + 15, 3.1);
      const ax = B.x - 78, az = B.z + 30;                                              // anten direği
      dz.box(0.5, 30, 0.5, ax, y0 + 15, az, GREY);
      dz.box(3.4, 0.2, 0.2, ax, y0 + 24, az, GREY); dz.box(0.2, 0.2, 3.4, ax, y0 + 20, az, GREY);
      this.addCyl(ax, az, y0, y0 + 30.5, 0.7);
      for (let i = 0; i < 2; i++) {                                                    // yakıt tankları
        dz.cyl(1.6, 1.6, 6.5, 20, B.x + 30 + i * 4.4, y0 + 1.9, B.z + 47, 0xd6d6cf, 0.02, 0, 0, Math.PI / 2);
        dz.box(0.4, 0.5, 2.6, B.x + 28 + i * 4.4, y0 + 0.25, B.z + 47, DARK);
      }
      this.addBox(B.x + 26.5, B.x + 38, y0, y0 + 3.6, B.z + 45, B.z + 49);
      const kum = new U.Builder(1.4);                                                  // kum torbası duvarı
      for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) kum.box(5.4 - j * 0.2, 0.5, 1.6 - j * 0.2, B.x - 80 + i * 6.2 + (j % 2) * 0.6, y0 + 0.25 + j * 0.5, B.z - 57.5, 0xc8b78e, 0, 0.06);
      this.addBox(B.x - 83, B.x + 4, y0, y0 + 1.5, B.z - 58.4, B.z - 56.6);
      this._static(kum.mesh(this._std({ map: M.gravel, vertexColors: true, roughness: 0.97, envMapIntensity: 0.3 })));
      // aydınlatma direkleri
      const lampMat = this._std({ color: U.col(0xf2efe2), emissive: 0x000000, roughness: 0.4 });
      lampMat.userData.lamp = 0xffe9b8;
      this.lamps.push(lampMat);
      const lb = new U.Builder();
      const glowMat = UG.models.hdr(new THREE.MeshBasicMaterial({ map: M.glow, color: U.col(0xffd9a0), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), 1.5);
      for (const q of [[-88, -55], [-88, 55], [88, 55], [88, -55]]) {
        dz.box(0.22, 9, 0.22, B.x + q[0], y0 + 4.5, B.z + q[1], DARK);
        dz.box(1.6, 0.12, 0.12, B.x + q[0] * 0.992, y0 + 8.95, B.z + q[1] * 0.992, DARK, Math.atan2(-q[1], q[0]) + Math.PI / 2);
        lb.box(1.4, 0.3, 0.7, B.x + q[0] * 0.985, y0 + 8.8, B.z + q[1] * 0.985, 0xffffff);
        this.addCyl(B.x + q[0], B.z + q[1], y0, y0 + 9.3, 0.4);
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), glowMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(B.x + q[0] * 0.9, y0 + 0.1, B.z + q[1] * 0.9);
        pool.visible = false;
        this.scene.add(pool);
        this.nightOnly.push(pool);
      }
      this.scene.add(new THREE.Mesh(lb.build(), lampMat));
      this._static(sac.mesh(this._std({ map: M.sac, normalMap: M.sacN, normalScale: new THREE.Vector2(0.8, 0.8), vertexColors: true, roughness: 0.62, metalness: 0.35 })));
      this._static(dz.mesh(this._std({ vertexColors: true, roughness: 0.7, metalness: 0.15 })));
      this.beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), UG.models.hdr(new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false }), 6));
      this.beacon.position.set(ax, y0 + 30.4, az);
      this.scene.add(this.beacon);
      // rüzgâr tulumu
      const wb = new U.Builder();
      wb.cyl(0.07, 0.07, 6.5, 8, 0, 3.25, 0, 0xd8d8d8);
      const ws = wb.mesh(this._std({ vertexColors: true, metalness: 0.6, roughness: 0.4 }));
      ws.position.set(B.x + 24, y0, B.z - 46);
      this.scene.add(ws);
      const sock = new U.Builder();
      for (let i = 0; i < 4; i++) sock.cyl(0.42 - i * 0.07, 0.5 - i * 0.07, 0.75, 12, 0, 0, 0.4 + i * 0.75, i % 2 ? 0xf4f4f0 : 0xff6a1f, 0, Math.PI / 2, 0, 0, true);
      this.sock = sock.mesh(this._std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }));
      this.sock.position.set(B.x + 24, y0 + 6.3, B.z - 46);
      this.scene.add(this.sock);
      // park hâlindeki araçlar
      const v1 = UG.models.vehicle('kamyon'); v1.position.set(B.x + 36, y0, B.z - 46); v1.rotation.y = 0.1; this.scene.add(v1);
      const v2 = UG.models.vehicle('cip'); v2.position.set(B.x + 26, y0, B.z + 40); v2.rotation.y = 1.3; this.scene.add(v2);
      this.addBox(B.x + 32, B.x + 40, y0, y0 + 3.2, B.z - 47.6, B.z - 44.4);
      this.registerHot(UG.models.hotMaterial());
    }

    /* ---------- diğer iniş pistleri ---------- */
    _extras() {
      const M = T.map;
      const b = new U.Builder(2.5);
      const G = LAND.gol;                                                               // göl platformu
      b.box(12, 0.7, 12, G.x + 20, WATER + 0.35, G.z + 10, 0x8a7355, 0, 0.05);
      for (const o of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) b.cyl(0.55, 0.55, 1.7, 12, G.x + 20 + o[0], WATER + 0.15, G.z + 10 + o[1], 0x2f7f78);
      this.addBox(G.x + 14, G.x + 26, WATER - 1, WATER + 0.7, G.z + 4, G.z + 16);
      this.pads.gol = { x: G.x + 20, z: G.z + 10, y: WATER + 0.72, r: 4.2, ad: 'Göl platformu' };
      const ox = 330, oz = 60, oy = this.heightAt(ox, oz);                               // orman açıklığı
      b.cyl(4.6, 4.8, 0.5, 24, ox, oy + 0.1, oz, 0x8f9597, 0.02);
      this.addCyl(ox, oz, oy - 1, oy + 0.35, 4.6);
      this.pads.orman = { x: ox, z: oz, y: oy + 0.36, r: 4.2, ad: 'Orman açıklığı' };
      const sx = -120, sz = 250, sy = this.heightAt(sx, sz);                             // sırt pisti
      b.cyl(4.6, 5.2, 1.2, 24, sx, sy + 0.2, sz, 0x8f9597, 0.02);
      this.addCyl(sx, sz, sy - 1, sy + 0.8, 4.6);
      this.pads.sirt = { x: sx, z: sz, y: sy + 0.81, r: 4.2, ad: 'Sırt pisti' };
      this._static(b.mesh(this._std({ map: M.concrete, vertexColors: true, roughness: 0.9, envMapIntensity: 0.4 })));
      const ring = new THREE.RingGeometry(0.78, 0.94, 40);
      const rm = new THREE.MeshBasicMaterial({ color: U.col(0x19d3c5), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      for (const k of ['kule', 'gol', 'orman', 'sirt']) {
        const p = this.pads[k];
        const m = new THREE.Mesh(ring, rm);
        m.rotation.x = -Math.PI / 2;
        m.scale.setScalar(p.r);
        m.position.set(p.x, p.y + 0.03, p.z);
        this.scene.add(m);
      }
    }

    /* ---------- asfalt yol: araziye serilmiş şerit ---------- */
    _road() {
      const P = ROAD.pts, hw = ROAD.half, pos = [], uv = [], idx = [];
      let dist = 0;
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        let tx = b[0] - a[0], tz = b[1] - a[1];
        const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        if (i > 0) dist += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
        for (const s of [-1, 1]) {
          const x = P[i][0] - tz * hw * s, z = P[i][1] + tx * hw * s;
          pos.push(x, this.heightAt(x, z) + 0.09, z);
          uv.push(s < 0 ? 0 : 1, dist / 8);
        }
        if (i < P.length - 1) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      // asfalt dokusu: kenar çizgileri, kesik orta çizgi, yama ve çatlaklar
      const cv = T.canvas(128, 256), g = cv.getContext('2d'), rnd = U.rng(88);
      g.fillStyle = '#3b3c3e'; g.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 2600; i++) { const v = 40 + Math.floor(rnd() * 46); g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 2) + ',0.5)'; g.fillRect(rnd() * 128, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2); }
      for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(28,28,30,' + (0.25 + rnd() * 0.3) + ')'; g.fillRect(14 + rnd() * 70, rnd() * 256, 18 + rnd() * 30, 10 + rnd() * 26); }
      g.strokeStyle = 'rgba(20,20,22,0.7)'; g.lineWidth = 1;
      for (let i = 0; i < 7; i++) { let x = rnd() * 128, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 22; y += rnd() * 16; g.lineTo(x, y); } g.stroke(); }
      g.fillStyle = 'rgba(232,232,224,0.86)'; g.fillRect(6, 0, 4, 256); g.fillRect(118, 0, 4, 256);
      g.fillRect(62, 0, 4, 96);
      const tx = T.make(cv);
      const rmat = this._std({ map: tx, roughness: 0.9, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      rmat.onBeforeCompile = farPatch;
      this._static(new THREE.Mesh(geo, rmat)).receiveShadow = true;
    }

    /* ---------- köy: taş ve sıvalı evler, kiremit çatılar, cami ---------- */
    _village() {
      const V = VILLAGE, M = T.map, rnd = U.rng(1923);
      const wl = new U.Builder(3.2), rf = new U.Builder(1.1), dt = new U.Builder(2), wn = new U.Builder(2), st = new U.Builder(4.2);
      const ang = Math.atan2(-V.uz, V.ux);                               // sokağın yönü (Y ekseni çevresinde)
      const W = (u, v) => [V.x + V.ux * u - V.uz * v, V.z + V.uz * u + V.ux * v];   // sokak eksenine göre konum
      const WALLS = [0xe9e2d0, 0xded3bb, 0xf1ece0, 0xd9c7a8, 0xe4dccb], ROOFS = [0xb5553a, 0xa84c33, 0xc0603f, 0x9c4a36];
      const prism = (w, d, h, o) => {                                     // beşik çatı: mahya X ekseninde
        const x = w / 2 + o, z = d / 2 + o, g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([
          -x, 0, z, x, 0, z, x, h, 0, -x, 0, z, x, h, 0, -x, h, 0,         // ön eğim
          x, 0, -z, -x, 0, -z, -x, h, 0, x, 0, -z, -x, h, 0, x, h, 0,     // arka eğim
          x, 0, z, x, 0, -z, x, h, 0, -x, 0, -z, -x, 0, z, -x, h, 0,       // kalkan duvarları
        ], 3));
        g.computeVertexNormals();
        return g;
      };
      const house = (u, v, side, stone) => {
        const p = W(u, v), ry = ang + (side > 0 ? Math.PI : 0) + (rnd() - 0.5) * 0.14;
        const w = 8 + rnd() * 3.2, d = 6.6 + rnd() * 2.2, fl = rnd() < 0.42 ? 2 : 1, h = fl * 2.9 + 0.4, rh = 1.9 + rnd() * 0.8;
        const y0 = this.heightAt(p[0], p[1]), c = Math.cos(ry), s = Math.sin(ry);
        const L = (lx, lz) => [p[0] + lx * c + lz * s, p[1] - lx * s + lz * c];    // evin kendi eksenine göre konum
        (stone ? st : wl).box(w, h + 2.4, d, p[0], y0 + (h - 2.4) / 2, p[1], stone ? 0xd6cbb6 : WALLS[Math.floor(rnd() * WALLS.length)], ry, 0.03);
        const pg = prism(w, d, rh, 0.5);
        rf.add(pg, rf.mat(p[0], y0 + h, p[1], 0, ry, 0), ROOFS[Math.floor(rnd() * ROOFS.length)], 0.07);
        pg.dispose();
        const q = L(w * 0.24, -d * 0.2);
        dt.box(0.6, 1.5, 0.6, q[0], y0 + h + rh * 0.75, q[1], 0x8a7a66, ry);                               // baca
        const dr = L(-w * 0.22, d / 2 + 0.03);
        dt.box(1.05, 2.05, 0.1, dr[0], y0 + 1.03, dr[1], 0x5a3d28, ry);                                    // kapı
        for (let f = 0; f < fl; f++) {
          const wy = y0 + 1.55 + f * 2.9;
          for (const lx of f === 0 ? [w * 0.2] : [-w * 0.24, w * 0.2]) { const a = L(lx, d / 2 + 0.03); wn.box(1.1, 1.15, 0.1, a[0], wy, a[1], 0x1c2a33, ry); }
          for (const lx of [-w * 0.22, w * 0.22]) { const a = L(lx, -d / 2 - 0.03); wn.box(1.0, 1.1, 0.1, a[0], wy, a[1], 0x1c2a33, ry); }
          for (const sx of [-1, 1]) { const a = L(sx * (w / 2 + 0.03), 0); wn.box(0.1, 1.1, 0.95, a[0], wy, a[1], 0x1c2a33, ry); }
        }
        const ex = Math.abs(c) * w / 2 + Math.abs(s) * d / 2 + 0.3, ez = Math.abs(s) * w / 2 + Math.abs(c) * d / 2 + 0.3;
        this.addBox(p[0] - ex, p[0] + ex, y0 - 2, y0 + h + rh, p[1] - ez, p[1] + ez);
        if (rnd() < 0.6) {                                                                                  // arka bahçe duvarı
          const a = L(0, -d / 2 - 6), b1 = L(-w / 2 - 2, -d / 2 - 3), b2 = L(w / 2 + 2, -d / 2 - 3);
          st.box(w + 4.4, 1.5, 0.4, a[0], this.heightAt(a[0], a[1]) + 0.3, a[1], 0xcfc4ae, ry, 0.04);
          st.box(0.4, 1.5, 6, b1[0], this.heightAt(b1[0], b1[1]) + 0.3, b1[1], 0xcfc4ae, ry, 0.04);
          st.box(0.4, 1.5, 6, b2[0], this.heightAt(b2[0], b2[1]) + 0.3, b2[1], 0xcfc4ae, ry, 0.04);
        }
      };
      for (const u of [-52, -35, -18, 16, 34, 52]) house(u + (rnd() - 0.5) * 3, -13.5 - rnd() * 2.5, -1, rnd() < 0.3);
      for (const u of [-48, -30, 30, 48]) house(u + (rnd() - 0.5) * 3, 13.5 + rnd() * 2.5, 1, rnd() < 0.3);
      for (const q of [[-40, -38], [-14, -40], [12, -41], [40, -39], [-38, 39], [36, 40]]) house(q[0] + (rnd() - 0.5) * 4, q[1], q[1] < 0 ? -1 : 1, rnd() < 0.4);
      // cami: taş gövde, kurşun kubbe, minare
      {
        const p = W(0, 21), y0 = this.heightAt(p[0], p[1]), LEAD = 0x8f989c;
        st.box(11, 8.9, 11, p[0], y0 + 2.05, p[1], 0xe0d6c2, ang, 0.03);
        st.cyl(5.0, 5.2, 1.1, 20, p[0], y0 + 7.05, p[1], 0xd6cbb6, 0.02);
        const dome = new THREE.SphereGeometry(4.8, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
        dt.add(dome, dt.mat(p[0], y0 + 7.6, p[1]), LEAD, 0.02);
        dome.dispose();
        dt.cyl(0.12, 0.12, 1.4, 6, p[0], y0 + 13.0, p[1], 0xc9a227);
        const m = W(7.2, 14.2), my = this.heightAt(m[0], m[1]);
        st.cyl(0.95, 1.15, 17, 14, m[0], my + 7.5, m[1], 0xe0d6c2, 0.02);
        st.cyl(1.55, 1.2, 0.5, 14, m[0], my + 12.4, m[1], 0xcfc4ae);
        st.cyl(1.5, 1.5, 0.9, 14, m[0], my + 13.1, m[1], 0xd6cbb6, 0, 0, 0, 0, true);
        const cone = new THREE.ConeGeometry(1.08, 4.0, 14);
        dt.add(cone, dt.mat(m[0], my + 18.0, m[1]), LEAD, 0.02);
        cone.dispose();
        dt.cyl(0.07, 0.07, 1.2, 6, m[0], my + 20.5, m[1], 0xc9a227);
        for (const lx of [-2.6, 2.6]) { const c = Math.cos(ang), s = Math.sin(ang); wn.box(1.0, 2.4, 0.12, p[0] + lx * c - 5.56 * s * -1, y0 + 3.4, p[1] - lx * s - 5.56 * c, 0x1c2a33, ang); }
        this.addBox(p[0] - 6.4, p[0] + 6.4, y0 - 2, y0 + 12.4, p[1] - 6.4, p[1] + 6.4);
        this.addCyl(m[0], m[1], my - 1, my + 20, 1.6);
      }
      // saman balyaları ve araçlar
      for (const q of [[-66, 30], [-69, 33], [-64, 34.5], [62, -34], [65, -31]]) { const p = W(q[0], q[1]); dt.cyl(1.0, 1.0, 1.3, 14, p[0], this.heightAt(p[0], p[1]) + 0.95, p[1], 0xc9a84a, 0.05, 0, ang + 0.3, Math.PI / 2); }
      const cars = [['cip', -6, 5.6, 0.0], ['kamyon', 58, -6.2, Math.PI]];
      for (const c of cars) { const p = W(c[1], c[2]), v = UG.models.vehicle(c[0]); v.position.set(p[0], this.heightAt(p[0], p[1]) + 0.05, p[1]); v.rotation.y = ang + Math.PI / 2 + c[3]; this.scene.add(v); this.addBox(p[0] - 3.2, p[0] + 3.2, v.position.y, v.position.y + 3, p[1] - 3.2, p[1] + 3.2); }
      this._static(wl.mesh(this._std({ map: M.concrete, vertexColors: true, roughness: 0.9, envMapIntensity: 0.45 })));
      this._static(rf.mesh(this._std({ map: M.sac, normalMap: M.sacN, normalScale: new THREE.Vector2(0.7, 0.7), vertexColors: true, roughness: 0.82, envMapIntensity: 0.4, side: THREE.DoubleSide })));
      this._static(dt.mesh(this._std({ vertexColors: true, roughness: 0.7, metalness: 0.1, envMapIntensity: 0.6 })));
      this._static(st.mesh(this._std({ map: M.stone, normalMap: M.stoneN, normalScale: new THREE.Vector2(0.8, 0.8), vertexColors: true, roughness: 0.93, envMapIntensity: 0.45 })));
      const winMat = this._std({ vertexColors: true, roughness: 0.15, metalness: 0.3, envMapIntensity: 1.4, emissive: 0x000000 });
      winMat.userData.lamp = 0xd9a24a;                                       // gece pencereler ışıklı
      this.lamps.push(winMat);
      this._static(wn.mesh(winMat));
    }

    /* ---------- ağaçlar ---------- */
    _treeGeoms() {
      // ÇAM: birim yükseklik 1. Gövde + iki çapraz dolgu levhası + katlar hâlinde sarkan dal levhaları.
      // Doku: sol yarı yandan görünüş, sağ üst tek dal, sağ alt kabuk.
      const P = [], Nn = [], Uv = [], I = [];
      const quad = (a, b, c, d, ua, ub, uc, ud, nf) => {
        const base = P.length / 3;
        for (const [p, u] of [[a, ua], [b, ub], [c, uc], [d, ud]]) {
          P.push(p[0], p[1], p[2]); Uv.push(u[0], u[1]);
          const n = nf(p); Nn.push(n[0], n[1], n[2]);
        }
        I.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };
      const hw = 0.17;
      for (let i = 0; i < 2; i++) {                                // iki çapraz düşey levha: uzaktan dolu görünsün
        const a = (i / 2) * Math.PI + 0.4, ca = Math.cos(a), sa = Math.sin(a), cx = ca * hw, cz = sa * hw;
        quad([-cx, 0, -cz], [cx, 0, cz], [cx, 1, cz], [-cx, 1, -cz], [0.016, 0.0], [0.484, 0.0], [0.484, 1.0], [0.016, 1.0],
          (p) => { const s = p[0] * ca + p[2] * sa >= 0 ? 1 : -1, k = 1 / Math.hypot(1, 0.75); return [ca * s * k, 0.75 * k, sa * s * k]; });
      }
      const r3 = U.rng(4711), LV = 9;
      for (let k = 0; k < LV; k++) {                                // dal katları: altta geniş ve sarkık, tepede kısa ve yukarı dönük
        const t = k / (LV - 1), y = 0.17 + 0.74 * Math.pow(t, 0.92), r = 0.245 * (1 - 0.84 * Math.pow(t, 0.85)), n = t < 0.4 ? 5 : t < 0.75 ? 4 : 3;
        const droop = 0.52 - t * 0.8;
        for (let j = 0; j < n; j++) {
          const a = (j / n) * 6.283 + k * 1.9 + r3() * 0.5, ca = Math.cos(a), sa = Math.sin(a);
          const rr = r * (0.85 + r3() * 0.3), w = rr * 0.44, yo = y - rr * droop, yi = y + rr * 0.08;
          const ox = ca * rr, oz = sa * rr, tx = -sa, tz = ca;
          quad([-tx * w, yi, -tz * w], [tx * w, yi, tz * w], [ox + tx * w, yo, oz + tz * w], [ox - tx * w, yo, oz - tz * w],
            [0.535, 0.52], [0.965, 0.52], [0.965, 0.985], [0.535, 0.985], () => [ca * 0.42, 0.9, sa * 0.42]);
        }
      }
      const tr = 0.02, th = 0.86, ts = 6;                          // gövde
      for (let j = 0; j < ts; j++) {
        const a0 = (j / ts) * Math.PI * 2, a1 = ((j + 1) / ts) * Math.PI * 2;
        quad([Math.cos(a0) * tr, 0, Math.sin(a0) * tr], [Math.cos(a1) * tr, 0, Math.sin(a1) * tr], [Math.cos(a1) * tr * 0.2, th, Math.sin(a1) * tr * 0.2], [Math.cos(a0) * tr * 0.2, th, Math.sin(a0) * tr * 0.2],
          [0.57 + j * 0.06, 0.03], [0.63 + j * 0.06, 0.03], [0.63 + j * 0.06, 0.44], [0.57 + j * 0.06, 0.44], (p) => { const l = Math.hypot(p[0], p[2]) || 1; return [p[0] / l, 0, p[2] / l]; });
      }
      const pine = new THREE.BufferGeometry();
      pine.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      pine.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
      pine.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2));
      pine.setIndex(I);
      // YAPRAKLI: taç (çalı fotoğrafı levhaları) + gövde ayrı
      const cp = [], cn = [], cu = [], ci = [];
      const card = (cx, cy, cz, w, h, ry, rx) => {
        const base = cp.length / 3, c = Math.cos(ry), s = Math.sin(ry), cxr = Math.cos(rx), sxr = Math.sin(rx);
        const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
        for (let k = 0; k < 4; k++) {
          const lx = pts[k][0], ly = pts[k][1] * cxr, lz = pts[k][1] * sxr;
          const x = cx + lx * c + lz * s, y = cy + ly, z = cz - lx * s + lz * c;
          cp.push(x, y, z); cu.push(uvs[k][0], uvs[k][1]);
          const nx = x, ny = (y - 0.66) * 1.2 + 0.3, nz = z, l = Math.hypot(nx, ny, nz) || 1;
          cn.push(nx / l, ny / l, nz / l);
        }
        ci.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };
      const r2 = U.rng(77);
      for (let i = 0; i < 3; i++) card(0, 0.68, 0, 0.62, 0.56, (i / 3) * Math.PI + 0.2, 0);      // iç dolgu
      const NC = 17;                                                                           // dışa bakan yaprak kümeleri: yuvarlak, girintili çıkıntılı taç
      for (let i = 0; i < NC; i++) {
        const dy = 1 - ((i + 0.5) / NC) * 1.75, rr = Math.sqrt(Math.max(0, 1 - dy * dy)), a = i * 2.39996 + r2() * 0.5;
        const dx = Math.cos(a) * rr, dz = Math.sin(a) * rr, k = 0.85 + r2() * 0.3, sz = 0.36 + r2() * 0.14;
        card(dx * 0.21 * k, 0.69 + dy * 0.17 * k, dz * 0.21 * k, sz, sz, Math.atan2(dx, dz), -Math.asin(U.clamp(dy, -1, 1)));
      }
      const crown = new THREE.BufferGeometry();
      crown.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
      crown.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3));
      crown.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2));
      crown.setIndex(ci);
      const trunk = new THREE.CylinderGeometry(0.02, 0.04, 0.5, 7, 1, true);
      trunk.translate(0, 0.25, 0);
      return { pine, crown, trunk };
    }

    _trees() {
      const Q = this.Q, M = T.map;
      const G = this._treeGeoms();
      const rnd = U.rng(20261130);
      const want = Q.forest + Q.scatter;
      const pts = [];
      let guard = 0;
      while (pts.length < want && guard++ < want * 70) {
        let x, z, dens;
        if (pts.length < Q.forest) { // orman
          const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
          x = LAND.orman.x - 30 + Math.cos(a) * d * 205; z = LAND.orman.z + 10 + Math.sin(a) * d * 180; dens = 1;
        } else {
          x = (rnd() * 2 - 1) * 800; z = (rnd() * 2 - 1) * 800;
          dens = U.fbm(x * 0.006 + 40, z * 0.006 + 13, 2, 61) > 0.52 ? 0.85 : 0.07;
        }
        if (rnd() > dens) continue;
        if (Math.hypot(x, z) > 835) continue;
        const h = this.heightAt(x, z);
        if (h < 2.2 || h > 118) continue;
        if (this.slopeAt(x, z) < 0.86) continue;
        if (Math.hypot(x - LAND.us.x, z - LAND.us.z) < 142) continue;
        if (Math.hypot(x - LAND.hisar.x, z - LAND.hisar.z) < 74) continue;
        if (trackD(x, z) < 6.5 || roadD(x, z) < 9) continue;
        if (!this._clear(x, z, 0)) continue;
        const kind = rnd() < 0.72 ? 0 : 1;
        const s = kind === 0 ? 1.15 + rnd() * 1.0 : 1.0 + rnd() * 0.75;
        pts.push({ x, y: h, z, s, kind, ry: rnd() * 6.28, c: 0.8 + rnd() * 0.32, w: 0.88 + rnd() * 0.26 });
      }
      const pineMat = leaf({ map: M.pine, alphaTest: 0.4 });
      const crownMat = leaf({ map: M.crown, alphaTest: 0.4 });
      const barkMat = new THREE.MeshLambertMaterial({ map: M.dirt, color: U.col(0x6e5a44) });
      barkMat.onBeforeCompile = yuzeyPatch;
      const pineDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: M.pine, alphaTest: 0.4 });
      const crownDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: M.crown, alphaTest: 0.4 });
      this.vegMats.push(pineMat, crownMat, barkMat);
      // görüş ve gölge ayıklaması işlesin diye ağaçları bölgelere ayır
      const CH = 220, chunks = new Map();
      for (const p of pts) {
        const key = Math.floor(p.x / CH) + ',' + Math.floor(p.z / CH) + ',' + p.kind;
        let a = chunks.get(key);
        if (!a) chunks.set(key, (a = []));
        a.push(p);
        this.addTree(p.x, p.z, p.y - 0.2, p.s, p.kind);
      }
      const d = new THREE.Object3D(), col = new THREE.Color();
      const share = (src) => { const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); return g; };
      const inst = (src, mat, list, fn, depth) => {
        const geo = share(src);
        const im = new THREE.InstancedMesh(geo, mat, list.length);
        let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9, miny = 1e9, maxy = -1e9;
        list.forEach((p, i) => {
          fn(p, d, col);
          d.updateMatrix();
          im.setMatrixAt(i, d.matrix);
          im.setColorAt(i, col);
          minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); minz = Math.min(minz, p.z); maxz = Math.max(maxz, p.z); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y + 16);
        });
        geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((minx + maxx) / 2, (miny + maxy) / 2, (minz + maxz) / 2), Math.hypot(maxx - minx, maxy - miny, maxz - minz) / 2 + 9);
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = true; im.receiveShadow = true;
        if (depth) im.customDepthMaterial = depth;
        im.matrixAutoUpdate = false;
        this.scene.add(im);
        return im;
      };
      chunks.forEach((list) => {
        if (list[0].kind === 0) {
          inst(G.pine, pineMat, list, (p, o, c) => {
            const hgt = p.s * 6.75;
            o.position.set(p.x, p.y - 0.25, p.z); o.rotation.set(0, p.ry, 0); o.scale.set(hgt * p.w, hgt, hgt * p.w);
            c.setRGB(p.c * 0.74, p.c * 0.78, p.c * 0.62);
          }, pineDepth);
        } else {
          inst(G.crown, crownMat, list, (p, o, c) => {
            const hgt = p.s * 5.9;
            o.position.set(p.x, p.y - 0.2, p.z); o.rotation.set(0, p.ry, 0); o.scale.set(hgt * p.w, hgt, hgt * p.w);
            c.setRGB(p.c * 0.62, p.c * 0.8, p.c * 0.42);
          }, crownDepth);
          inst(G.trunk, barkMat, list, (p, o, c) => {
            const hgt = p.s * 5.9;
            o.position.set(p.x, p.y - 0.3, p.z); o.rotation.set(0, p.ry, 0); o.scale.set(hgt, hgt, hgt);
            c.setRGB(1, 1, 1);
          });
        }
      });
      this.treeCount = pts.length;
    }

    /* ---------- kayalar, çalılar ---------- */
    _props() {
      const Q = this.Q, M = T.map;
      const rnd = U.rng(4242);
      // kaya: yüzeyi oynatılmış küre
      const rg = new THREE.SphereGeometry(1, 9, 7);
      {
        const p = rg.attributes.position, nr = rg.attributes.normal, uv = rg.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          const k = 0.74 + U.fbm(x * 1.4 + 3, y * 1.4 + z * 1.9, 3, 9) * 0.58;
          p.setXYZ(i, x * k, y * k * 0.74, z * k);
          const l = Math.hypot(x, y * 1.5, z) || 1;
          nr.setXYZ(i, x / l, (y * 1.5) / l, z / l);
          uv.setXY(i, uv.getX(i) * 2.2, uv.getY(i) * 1.3);
        }
      }
      const rock = new THREE.InstancedMesh(rg, this._std({ map: M.rock, roughness: 0.95, envMapIntensity: 0.4 }), Math.max(1, Q.rock));
      // çalı: çapraz üç levha
      const bp = [], bn = [], bu = [], bi = [];
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI, c = Math.cos(a), s = Math.sin(a), base = bp.length / 3;
        bp.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s);
        bu.push(0, 0, 1, 0, 1, 1, 0, 1);
        bn.push(-c * 0.5, 0.86, -s * 0.5, c * 0.5, 0.86, s * 0.5, c * 0.3, 0.95, s * 0.3, -c * 0.3, 0.95, -s * 0.3);
        bi.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
      bg.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3));
      bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2));
      bg.setIndex(bi);
      const bushMat = leaf({ map: M.shrub, alphaTest: 0.4 });
      this.vegMats.push(bushMat);
      const bush = new THREE.InstancedMesh(bg, bushMat, Math.max(1, Q.bush));
      bush.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: M.shrub, alphaTest: 0.4 });
      const d = new THREE.Object3D(), c = new THREE.Color();
      let ri = 0, bi2 = 0, guard = 0;
      while ((ri < Q.rock || bi2 < Q.bush) && guard++ < (Q.rock + Q.bush) * 60) {
        const x = (rnd() * 2 - 1) * 720, z = (rnd() * 2 - 1) * 720;
        const h = this.heightAt(x, z);
        if (h < 1.0) continue;
        if (Math.abs(x - LAND.us.x) < 96 && Math.abs(z - LAND.us.z) < 63) continue;
        if (Math.hypot(x - LAND.hisar.x, z - LAND.hisar.z) < 44) continue;
        if (trackD(x, z) < 4.5 || roadD(x, z) < 6) continue;
        if (!this._clear(x, z, -2)) continue;
        const sl = this.slopeAt(x, z);
        const isRock = rnd() < (sl < 0.9 ? 0.85 : 0.35);
        if (isRock && ri < Q.rock) {
          const s = 0.3 + rnd() * rnd() * 1.9;
          d.position.set(x, h + s * 0.1, z); d.rotation.set(rnd() * 0.5, rnd() * 6, rnd() * 0.5); d.scale.set(s * (0.8 + rnd() * 0.6), s * (0.6 + rnd() * 0.4), s);
          d.updateMatrix(); rock.setMatrixAt(ri, d.matrix);
          const t = 0.75 + rnd() * 0.4; c.setRGB(t, t * 0.98, t * 0.94); rock.setColorAt(ri, c); ri++;
        } else if (!isRock && bi2 < Q.bush && sl > 0.84) {
          const s = 0.7 + rnd() * 1.1;
          d.position.set(x, h - 0.1, z); d.rotation.set(0, rnd() * 6, 0); d.scale.set(s * 1.25, s * 1.15, s * 1.25);
          d.updateMatrix(); bush.setMatrixAt(bi2, d.matrix);
          const t = 0.7 + rnd() * 0.4; c.setRGB(t * 0.72, t * 0.86, t * 0.5); bush.setColorAt(bi2, c); bi2++;
        }
      }
      rock.count = ri; bush.count = bi2;
      for (const m of [rock, bush]) {
        m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false;
        m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
        this.scene.add(m);
      }
    }

    /* ---------- yakın çimen: kamerayla birlikte gezen öbekler ---------- */
    _grass() {
      const max = QUALITY.yuksek.grass;
      if (!this.Q.grass) return;
      const L = 56;
      const bp = [], bu = [], bn = [], bi = [];
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI + 0.3, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, base = bp.length / 3;
        const lx = -s * 0.7 * (i % 2 ? 1 : -1), lz = c * 0.7 * (i % 2 ? 1 : -1);      // uçlar dışa yatsın: üstten bakınca çizgi değil öbek görünür
        bp.push(-c, 0, -s, c, 0, s, c * 1.25 + lx, 1, s * 1.25 + lz, -c * 1.25 + lx, 1, -s * 1.25 + lz);
        bu.push(0.01, 0, 0.49, 0, 0.49, 1, 0.01, 1);
        bn.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        bi.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      {                                                              // yatay levha: üstten bakınca yuvarlak öbek
        const base = bp.length / 3, e = 0.74, y = 0.5;
        bp.push(-e, y, -e, e, y, -e, e, y, e, -e, y, e);
        bu.push(0.51, 0, 0.99, 0, 0.99, 1, 0.51, 1);
        bn.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        bi.push(base, base + 2, base + 1, base, base + 3, base + 2);
      }
      const geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2));
      geo.setIndex(bi);
      const off = new Float32Array(max * 4), rnd = U.rng(31337);
      for (let i = 0; i < max; i++) { off[i * 4] = rnd() * L; off[i * 4 + 1] = rnd() * L; off[i * 4 + 2] = rnd(); off[i * 4 + 3] = rnd(); }
      geo.setAttribute('gOff', new THREE.InstancedBufferAttribute(off, 4));
      geo.instanceCount = Math.min(max, this.Q.grass);
      this.grassMax = max;
      const GU = (this.grassU = { tH: { value: this.heightTex }, tSplat: { value: this.splat }, gCam: { value: new THREE.Vector3() }, gTime: { value: 0 }, gTint: { value: new THREE.Color(1.0, 1.06, 0.92) } });
      const mat = new THREE.MeshLambertMaterial({ map: T.map.tuft, alphaTest: 0.4, side: THREE.DoubleSide });
      const fx = (v) => v.toFixed(1);
      mat.onBeforeCompile = (sh) => {
        for (const k in GU) sh.uniforms[k] = GU[k];
        sh.uniforms.uKar = YUZEY.uKar;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', [
            '#include <common>',
            'attribute vec4 gOff; uniform sampler2D tH; uniform sampler2D tSplat; uniform vec3 gCam; uniform float gTime; uniform float uKar;',
            'varying float vTone; varying float vFade;',
            'float gDec(vec2 ij){ vec4 t = texture2D(tH, (ij + 0.5) / ' + fx(N + 1) + '); return (t.r * 65280.0 + t.g * 255.0) / 65535.0 * 320.0 - 20.0; }',
            'float gHeight(vec2 xz){',
            '  vec2 f = clamp((xz + ' + fx(HALF) + ') / ' + CELL.toFixed(4) + ', 0.0, ' + (N - 0.001).toFixed(3) + '); vec2 i = floor(f); vec2 u = f - i;',
            '  float a = gDec(i); float b = gDec(i + vec2(1.0, 0.0)); float c = gDec(i + vec2(0.0, 1.0)); float d = gDec(i + vec2(1.0, 1.0));',
            '  if (mod(i.x + i.y, 2.0) > 0.5) return (u.x + u.y <= 1.0) ? a + (b - a) * u.x + (c - a) * u.y : d + (c - d) * (1.0 - u.x) + (b - d) * (1.0 - u.y);',
            '  return (u.x >= u.y) ? a + (b - a) * u.x + (d - b) * u.y : a + (d - c) * u.x + (c - a) * u.y;',
            '}',
          ].join('\n'))
          .replace('#include <begin_vertex>', [
            'float gL = ' + fx(L) + ';',
            'vec2 gwp = gOff.xy + floor((gCam.xz - gOff.xy) / gL + 0.5) * gL;',
            'float gh = gHeight(gwp);',
            'vec4 gsp = texture2D(tSplat, (gwp + ' + fx(HALF) + ') / ' + fx(HALF * 2) + ');',
            'float gdens = 1.0 - (gsp.r * 0.45 + gsp.g * 1.6 + gsp.b * 1.3);',
            'float gfade = (1.0 - smoothstep(gL * 0.33, gL * 0.48, distance(gwp, gCam.xz))) * smoothstep(0.3, 0.75, gdens) * step(1.0, gh);',
            'float ga = gOff.z * 6.2831; float gcs = cos(ga); float gsn = sin(ga);',
            'vec3 transformed = vec3(position);',
            'transformed.xz = vec2(transformed.x * gcs - transformed.z * gsn, transformed.x * gsn + transformed.z * gcs) * (0.36 + gOff.w * 0.30) * max(gfade, 0.001);',
            'transformed.y *= (0.16 + gOff.w * 0.30) * gfade;',
            'float gsw = sin(gTime * 1.9 + gwp.x * 0.35 + gwp.y * 0.21) * 0.07 + sin(gTime * 3.3 + gwp.y * 0.6) * 0.03;',
            'transformed.xz += vec2(gsw, gsw * 0.6) * position.y;',
            'if (uRz.z > 0.0) transformed.xz += (uRz.xy * 3.2 * (0.6 + 0.4 * sin(gTime * 2.6 - dot(gwp, uRz.xy) / (length(uRz.xy) + 0.001) * 0.42)) + vec2(sin(gTime * 14.0 + gOff.z * 40.0), cos(gTime * 12.0 + gOff.w * 40.0)) * uRz.z * 0.035) * position.y * (0.4 + gOff.w);',
            'if (uKar > 0.0) { transformed *= smoothstep(uKar * 0.98 - 0.2, uKar * 0.98, gOff.z) * step(uv.x, 0.5); transformed.y -= 0.05 * uKar; }',      // karda çoğu gömülür
            'transformed += vec3(gwp.x, gh - 0.03, gwp.y);',
            'vTone = 0.78 + gOff.z * 0.42; vFade = gfade;',
            'vCl = 1.0 - smoothstep(0.50, 0.72, texture2D(tCl, gwp * 0.0011 + cOff).r) * cStr;',
          ].join('\n'));
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec3 gTint; varying float vTone; varying float vFade;')
          .replace('#include <map_fragment>', '#include <map_fragment>\nif (vFade < 0.03) discard;\ndiffuseColor.rgb *= gTint * vTone * (vUv.x > 0.5 ? 1.0 : 0.66 + 0.46 * vUv.y);\nif (uKar > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.21, 0.12) * vTone, 0.85);');
        leafPatch(sh, { yaprak: true, cim: true, kar: '(0.8 - 4.0 * vUv.y)' });
      };
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.receiveShadow = true;
      this.scene.add(m);
      this.grass = m;
      this.grassL = L;
      this.vegMats.push(mat);
    }

    update(dt, camera) {
      this.time += dt;
      this.sky.position.copy(camera.position);
      this.updateShadow(camera);
      this.waterU.time.value = this.time;
      this.skyU.cTime.value = this.time;
      VEG.uTime.value = this.time; VEG.cOff.value.set(this.time * 0.0034, this.time * 0.0021);
      if (this.updateTraffic) this.updateTraffic(dt);
      if (this.grass) {
        const cp = camera.position;
        const on = !this.thermal && this.Q.grass > 0 && cp.y - this.heightAt(cp.x, cp.z) < 42;
        this.grass.visible = on;
        if (on) {
          const fw = this._sc.set(0, 0, -1).applyQuaternion(camera.quaternion);
          this.grassU.gCam.value.set(cp.x + fw.x * this.grassL * 0.3, 0, cp.z + fw.z * this.grassL * 0.3);
          this.grassU.gTime.value = this.time;
        }
      }
      // bayrak dalgası
      const arr = this.flag.geometry.attributes.position.array, base = this.flagBase, t = this.time;
      for (let i = 0; i < arr.length; i += 3) {
        const x = base[i];
        arr[i + 2] = Math.sin(x * 1.5 - t * 5.2) * 0.22 * (x / 6.6) + Math.sin(x * 0.7 - t * 2.8 + base[i + 1]) * 0.3 * (x / 6.6);
      }
      this.flag.geometry.attributes.position.needsUpdate = true;
      const rz = this.ruzgar;                                                  // hava.js: {x, z: estiği yön, hiz: m/sn}; rüzgâr yoksa null
      this.flag.rotation.y = rz ? Math.atan2(-rz.z, rz.x) + Math.sin(t * 2.3) * 0.06 : -0.5;
      this.sock.rotation.order = rz ? 'YXZ' : 'XYZ';
      this.sock.rotation.y = rz ? Math.atan2(rz.x, rz.z) + Math.sin(t * 1.7) * 0.07 : 0.5 + Math.sin(t * 0.6) * 0.18;
      this.sock.rotation.x = rz ? U.lerp(1.4, 0.05, U.clamp(rz.hiz / 7.7, 0, 1)) + Math.sin(t * (3 + rz.hiz * 0.7)) * 0.05 : Math.sin(t * 3.1) * 0.05 + 0.1;
      this.beacon.visible = (t % 1.6) < 0.8;
    }
  }

  UG.World = World;
  UG.WORLD = { HALF, N, CELL, WATER, SP, ROAD, TRACKS, VILLAGE, VEG, FAR, roadD, trackD, leaf, leafPatch, CLOUD };
})();
