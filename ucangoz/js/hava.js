/* HİSAR UÇAN GÖZ — hava: gökyüzü ve ışık, yağmur, kar, sis, rüzgâr, ıslak ve karlı yüzey, şimşek ve sesleri

   YÜZEYLER — bir malzemeyi ıslaklığa ve kara duyarlı yapmak:
     UG.yuzeyTak(malzeme);                                  // düz malzeme: tek satır yeter
     UG.yuzeyTak(malzeme, { su: '0.8', kar: '0.5' });       // düz çatı, asfalt gibi su tutan yüzey
     malzeme.onBeforeCompile = (sh) => { …kendi eklerin…; UG.yuzey(sh, { wp: 'vWP', wn: 'vWN' }); };   // kendi yaman varsa en sonda çağır
   Seçenekler (hepsi isteğe bağlı):
     wp   dünya konumunu taşıyan varying'in adı (vec3); yoksa kendisi hesaplar
     wn   dünya normalini taşıyan varying'in adı (vec3); yoksa ağın kendi normali kullanılır
     gur  gölgelendiricide zaten bulunan gürültü dokusunun adı (UG.tex.map.noise); verilirse ikinci kez bağlanmaz
     su   GLSL ifadesi 0..1: düz yerde su birikme eğilimi (toprak 0.4, beton 0.65, asfalt 0.6; varsayılan 0.35)
     kar  GLSL ifadesi 0..1: kar tutma oranı (varsayılan 1)
     yaprak: true   Lambert bitki malzemesi
   UG.YUZEY.uIslak ve uKar 0 iken görüntü değişmez, hesap yapılmaz. Standard ve Lambert malzemelerde çalışır. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, T = UG.tex, W = UG.WORLD, ATMO = UG.ATMO, YZ = UG.YUZEY, VEG = W.VEG;
  const DEG = Math.PI / 180;
  Object.assign(YZ, { uYag: { value: 0 }, uZmn: { value: 0 }, tYz: { value: null }, uSrk: { value: new THREE.Vector4(1, 0, 0, 0) } });   // yağmur şiddeti (su halkaları), saat, gürültü, yerde sürünen kar (yön, yol, güç)

  /* ---------- ıslak ve karlı yüzey ---------- */
  UG.HALKA = [                                                     // düşen damlanın suda açtığı halka: yüzeyin eğimi
    'vec2 yHalka(vec2 p, float t) {',
    '  vec2 c = floor(p), f = p - c - 0.5;',
    '  float a = fract(sin(dot(c, vec2(12.9898, 78.233))) * 437.585), u = t * 1.4 + a * 9.0, s = fract(u);',
    '  vec2 q = f - (fract(vec2(a * 57.31, a * 91.7) + floor(u) * vec2(0.618, 0.381)) - 0.5) * 0.52;',
    '  float d = length(q), w = d - s * 0.40;',
    '  return q / max(d, 0.01) * sin(w * 58.0) * smoothstep(0.075, 0.0, abs(w)) * (1.0 - s) * 0.6;',
    '}',
  ].join('\n');
  UG.yuzey = (sh, o) => {
    if (sh.fragmentShader.indexOf('uniform float uKar;') >= 0) return;                   // sarılmış malzemede ikinci kez eklenmesin
    o = o || {};
    const std = sh.fragmentShader.indexOf('#define STANDARD') >= 0, gur = o.gur || 'tYz';
    sh.uniforms.uIslak = YZ.uIslak; sh.uniforms.uKar = YZ.uKar;
    if (!o.gur) { YZ.tYz.value = YZ.tYz.value || T.map.noise; sh.uniforms.tYz = YZ.tYz; }
    const bas = 'uniform float uIslak;\nuniform float uKar;\n' + (o.gur ? '' : 'uniform sampler2D tYz;\n');
    if (std) {
      sh.uniforms.uYag = YZ.uYag; sh.uniforms.uZmn = YZ.uZmn; sh.uniforms.uSrk = YZ.uSrk;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + bas + 'uniform float uZmn;\nuniform vec4 uSrk;\nfloat ySu = 0.0;\nfloat yIs = 0.0;\n' + (sh.fragmentShader.indexOf('vec2 yHalka(') < 0 ? 'uniform float uYag;\n' + UG.HALKA : ''))   // su yüzü de çizen malzemede halkalar zaten var
        .replace('#include <normal_fragment_maps>', [
          '#include <normal_fragment_maps>',
          'if (uIslak + uKar > 0.0) {',
          '  vec3 yP = ' + (o.wp || 'cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz') + ';',
          '  vec3 yY = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;',
          '  float yE = ' + (o.wn ? 'normalize(' + o.wn + ').y' : 'dot(geometryNormal, yY)') + ';',      // 1: düz ve yukarı bakan yüzey
          '  vec2 yq = yP.xz + yP.y * vec2(0.63, 0.41);',                    // dik yüzde doku sündürülmesin
          '  float yA = texture2D(' + gur + ', yq * 0.031).r, yB = texture2D(' + gur + ', yq * 0.173 + 0.37).r;',
          '  float yN = yA * 0.68 + yB * 0.32, yw = 0.045 + fwidth(yN) * 1.4, yF = length(fwidth(yP.xz));',   // uzakta birikinti kenarı basamaklanmasın, halkalar kumlanmasın
          '  yIs = uIslak * smoothstep(-0.6, 0.1, yE);',
          '  if (yIs > 0.0) {',
          '    float yT = clamp(' + (o.su || '0.35') + ', 0.0, 1.0), yG = smoothstep(0.35, 0.9, roughnessFactor) * (1.0 - metalnessFactor);',
          '    ySu = smoothstep(-yw, yw, yN - 0.91 + 0.52 * yT) * smoothstep(0.986, 0.997, yE) * smoothstep(0.35, 0.95, uIslak);',
          '    diffuseColor.rgb *= 1.0 - yIs * yG * 0.46;',                    // gözenekli yüzey suyu emer, koyulaşır
          '    roughnessFactor = mix(roughnessFactor, roughnessFactor * mix(0.74, 0.30, yT) + 0.03, yIs);',
          '    if (ySu > 0.0) {',
          '      vec2 yH = vec2(0.0);',
          '      float yh = uYag * (1.0 - smoothstep(0.015, 0.075, yF));',
          '      if (yh > 0.0) yH = (yHalka(yP.xz * 3.1, uZmn) + yHalka(yP.xz * 4.7 + 9.0, uZmn * 1.17)) * yh;',
          '      normal = normalize(mix(normal, normalize((viewMatrix * vec4(yH.x, 1.0, yH.y, 0.0)).xyz), ySu));',
          '      diffuseColor.rgb *= 1.0 - 0.45 * ySu; roughnessFactor = mix(roughnessFactor, 0.05 + 0.16 * (uYag - yh), ySu); metalnessFactor *= 1.0 - ySu;',
          '    }',
          '  }',
          '  if (uKar > 0.0) {',
          '    float yK = uKar * ' + (o.kar || '1.0') + ', yC = texture2D(' + gur + ', yq * 0.0077 + 0.61).r;',
          '    float yO = smoothstep(0.0, 0.24, yE + (yA * 0.45 + yB * 0.3 + yC * 0.45 - 0.6) * 0.85 - 1.42 + 1.12 * yK);',
          '    vec2 yr = vec2(dot(yP.xz, uSrk.xy) - uSrk.z, dot(yP.xz, vec2(-uSrk.y, uSrk.x)));',                       // rüzgâr boyunca uzayan dalgacıklar
          '    float yd = texture2D(' + gur + ', vec2(dot(yP.xz, uSrk.xy) * 0.05, yr.y * 0.021) + yA * 0.05).r;',
          '    vec3 yk = mix(vec3(0.50, 0.58, 0.70), vec3(0.83, 0.86, 0.90), clamp(0.02 + yC * 0.62 + yd * 0.62 + yB * 0.3, 0.0, 1.0));',
          '    if (uSrk.w > 0.0) yk = mix(yk, vec3(0.92, 0.94, 0.96), smoothstep(0.5, 0.85, texture2D(' + gur + ', yr * vec2(0.013, 0.062)).r) * uSrk.w);',
          '    diffuseColor.rgb = mix(diffuseColor.rgb, yk, yO);',
          '    normal = normalize(mix(normal, geometryNormal, yO * 0.75)); roughnessFactor = mix(roughnessFactor, 0.78, yO); metalnessFactor *= 1.0 - yO; ySu *= 1.0 - yO;',
          '  }',
          '}',
        ].join('\n'))
        .replace('#include <lights_fragment_maps>', [
          '#include <lights_fragment_maps>',
          '#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )',
          'if (yIs > 0.0) radiance *= mix(1.0, 1.0 / max(envMapIntensity, 0.2), max(ySu, yIs * 0.7));',   // ıslak yüzey gökyüzünü tam yansıtır
          '#endif',
        ].join('\n'));
    } else {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vYP;\nvarying float vYU;')
        .replace('#include <project_vertex>', [
          'vec4 yW = vec4(transformed, 1.0); vec3 yR = normal;',
          '#ifdef USE_INSTANCING',
          'yW = instanceMatrix * yW; yR = mat3(instanceMatrix) * yR;',
          '#endif',
          'vYP = (modelMatrix * yW).xyz; vYU = normalize(mat3(modelMatrix) * yR).y;',
          '#include <project_vertex>',
        ].join('\n'));
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + bas + 'varying vec3 vYP;\nvarying float vYU;')
        .replace('#include <color_fragment>', [
          '#include <color_fragment>',
          'if (uIslak + uKar > 0.0) {',
          '  diffuseColor.rgb *= 1.0 - 0.3 * uIslak;',
          '  if (uKar > 0.0) {',
          '    float yN = texture2D(' + gur + ', vYP.xz * 0.21 + vYP.y * 0.13).r, yV = normalize(cameraPosition - vYP).y;',
          '    float yO = smoothstep(0.0, 0.5, vYU * 0.55 + yN * 0.8 + yV * 0.35' + (o.yaprak ? ' + dot(diffuseColor.rgb, vec3(1.3))' : '') + ' - 1.18 + 0.72 * uKar * ' + (o.kar || '1.0') + ');',
          '    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.845, 0.90)' + (o.yaprak ? ' * 0.66' : '') + ', yO);',
          '  }',
          '}',
        ].join('\n'));
    }
  };
  // düz malzemeye tak: varsa kendi yamasını korur, gölgelendirici önbelleğini seçeneklere göre ayırır
  UG.yuzeyTak = (m, o) => {
    if (!m || m.userData.yuzey) return m;
    const once = m.onBeforeCompile, ad = once.toString() + JSON.stringify(o || 0);
    m.userData.yuzey = true;
    m.onBeforeCompile = (sh, r) => { once.call(m, sh, r); UG.yuzey(sh, o); };
    m.customProgramCacheKey = () => ad;
    m.needsUpdate = true;
    return m;
  };
  const arac = UG.models.hotMaterial;
  UG.models.hotMaterial = () => UG.yuzeyTak(arac(), { kar: '0.7' });   // araçlar ve hedefler

  /* ---------- hava türleri, saat, rüzgâr ---------- */
  /* Her tür bir taban ışığın (günün saati) üstüne uygulanır.
     ort: bulut örtüsü (0..1,3), kap: kapalılık (1: güneş hiç geçmez), gok/dip: bulutun aydınlık ve koyu yüzü, pus: ufuk ve sis rengi, sis: yoğunluk (görüş ≈ 1,73 / sis m),
     yag, kar: yağış 0..1, islak, ortu: yerdeki ıslaklık ve kar, ruz: ortalama rüzgâr (m/sn, 10 m'de), isi: hava sıcaklığı farkı (°C), ku: ufuk pusunun inceliği,
     gec: gece göğün ışığı (karsız kapalı gecede yer ışık yansıtmaz: açık geceye yakın görünsün diye daha çok aydınlatılır) */
  const TUR = {
    acik: { ad: 'Açık', ort: 0.14, kap: 0, sis: 0.00045, ruz: 2, isi: 2 },
    parcali: { ad: 'Parçalı bulutlu', ort: 0.6, kap: 0.12, sis: 0.0007, ruz: 3.5, isi: 0 },
    kapali: { ad: 'Kapalı', ort: 1.24, kap: 0.93, gok: 0xd2d8dd, dip: 0x97a1ab, pus: 0xb4bdc4, sis: 0.0011, ruz: 4, isi: -3, gun: 0.95, poz: 0.98 },
    sisli: { ad: 'Sisli', ort: 1.1, kap: 0.97, gok: 0xd6dbde, dip: 0xb9c1c6, pus: 0xc0c7cb, sis: 0.0078, ruz: 0.8, isi: -4, gun: 1, poz: 0.94, ku: 3.2 },
    yagmurlu: { ad: 'Yağmurlu', ort: 1.3, kap: 0.98, gok: 0xaab4bc, dip: 0x6c7883, pus: 0x929da5, sis: 0.0025, yag: 0.62, islak: 1, ruz: 6, isi: -6, gun: 0.78, poz: 1.06, ku: 7, gec: 14.5 },
    firtinali: { ad: 'Fırtınalı', ort: 1.3, kap: 1, gok: 0x87929b, dip: 0x3a444f, pus: 0x707c85, sis: 0.0034, yag: 1, islak: 1, ruz: 12, isi: -7, gun: 0.6, poz: 1.12, ku: 6, simsek: 1, gec: 22 },
    karli: { ad: 'Karlı', ort: 1.26, kap: 0.96, gok: 0xe4e8eb, dip: 0xaab5c0, pus: 0xced6dc, sis: 0.0027, kar: 0.55, ortu: 0.86, ruz: 3, isi: -17, gun: 0.66, poz: 0.86, ku: 6 },
    tipi: { ad: 'Tipi', ort: 1.3, kap: 1, gok: 0xd3dadf, dip: 0xb4bfc8, pus: 0xc6cfd6, sis: 0.0152, kar: 1, ortu: 1, ruz: 12, isi: -22, gun: 0.62, poz: 0.88, ku: 1.3 },
    degisken: { ad: 'Değişken' },
  };
  // kapalı havada göğün saatine göre rengi ve ışığı; isi: o saatin sıcaklığı (°C)
  const TON = {
    gunduz: { r: 1, g: 1, b: 1, isi: 18 }, ogle: { r: 1.05, g: 1.05, b: 1.04, isi: 22 }, sabah: { r: 0.78, g: 0.75, b: 0.77, isi: 11 },
    gunbatimi: { r: 0.6, g: 0.52, b: 0.53, isi: 16 }, aksam: { r: 0.6, g: 0.52, b: 0.53, isi: 16 }, gece: { r: 0.05, g: 0.062, b: 0.088, isi: 9 }, sis: { r: 1, g: 1, b: 1, isi: 10 },
  };
  {                                                                // oyuncunun seçtiği saatler; ay: -1 gökyüzünü doğu-batı yönünde çevirir (güneş batıda batar)
    const yon = (v, el, ay) => { const h = Math.hypot(v[0], v[2]), c = Math.cos(el * DEG) / h; return [v[0] * c * (ay || 1), Math.sin(el * DEG), v[2] * c]; };
    const g = ATMO.gunbatimi, d = ATMO.gunduz;
    ATMO.sabah = Object.assign({}, g, { ad: 'Sabah', dir: yon(g.dir, 15), vis: yon(g.vis, 6), sun: 0xffd3a4, sunI: 2.3, hemiS: 0xb2c4ea, hemiI: 0.52, fog: 0xdac8ba, dens: 0.00125, exp: 1, skyB: 1.12, glow: 0.8, glare: 1.0,
      cloud: { cover: 0.42, lit: 0xffdcbe, shade: 0x877f92, shadow: 0.24 }, spec: 1.3, look: Object.assign({}, g.look, { sat: 1.04, sh: [0.97, 1.0, 1.05], hi: [1.03, 1.0, 0.96] }) });
    ATMO.ogle = Object.assign({}, d, { ad: 'Öğle', dir: yon(d.dir, 50), sunI: 2.75, hemiI: 0.54, far: 0.5 });
    ATMO.aksam = Object.assign({}, g, { ad: 'Akşam', dir: yon(g.dir, 9.5, -1), vis: yon(g.vis, 5, -1), ay: -1 });
  }

  const _c = new THREE.Color(), _d = new THREE.Color();
  const hex = (h) => _d.setHex(h).convertSRGBToLinear();
  const tonla = (h, t) => { hex(h); _d.r *= t.r; _d.g *= t.g; _d.b *= t.b; return _d.convertLinearToSRGB().getHex(); };       // rengi günün saatine göre boya
  const karis = (a, b, k) => _c.setHex(a).lerp(_d.setHex(b), k).getHex();

  /* taban kayıttan (günün saati) seçilen türün ışığını türet */
  function turet(ad, tur) {
    const b = ATMO[ad], t = TUR[tur], ton = TON[ad] || TON.gunduz, k = t.kap, gece = b.night, a = Object.assign({}, b);
    a.ad = t.ad; a.taban = ad; a.tur = tur; a.ortu = ad;
    a.shadow = b.shadow && k < 0.5; a.far = k < 0.5 ? b.far : 0;
    if (k < 0.5) {                                                 // güneş görünüyor: yalnız bulut ve pus değişir
      const c = b.cloud || ATMO.gunduz.cloud;
      a.cloud = { cover: t.ort * (gece ? 0.8 : 1), lit: c.lit, shade: tur === 'parcali' ? karis(c.shade, 0x5f6b7a, 0.25) : c.shade, shadow: tur === 'acik' ? c.shadow * 0.25 : c.shadow * 1.25 };
      a.dens = b.dens * (t.sis / 0.00058); a.haze = b.haze * (tur === 'acik' ? 0.85 : 1);
      a.sunI = b.sunI * (tur === 'acik' ? 1.03 : 0.96); a.hemiI = b.hemiI * (tur === 'acik' ? 0.97 : 1.12);
      if (a.ay) { a.yansi = yansi; a.anahtar = ad + tur; }
      return a;
    }
    const lit = tonla(t.gok, ton), dip = tonla(t.dip, ton), pus = tonla(t.pus, ton);
    a.cloud = { cover: t.ort, lit, shade: dip, shadow: 0 };
    a.fog = pus; a.dens = t.sis * (gece ? 0.8 : 1); a.haze = 1; a.pus = t.ku || 9;
    a.skyB = 1; a.glare = 0; a.moon = 0; a.spec = 0; a.glow = Math.max(b.glow, 1);
    a.dir = [0.22, 0.95, 0.22]; a.bis = 0; a.sun = lit; a.sunI = gece ? 0.16 : 0.5 * t.gun; a.hemiS = lit; a.hemiG = t.ortu ? karis(dip, 0xc2cad2, gece ? 0.05 : 0.5) : tonla(0x5c6052, ton);
    a.hemiI = (gece ? t.gec || (t.ortu ? 3.4 : 7.6) : 0.92) * t.gun;
    a.exp = t.poz * (gece ? 1.36 : ton.r < 0.7 ? 1.18 : ton.r < 0.9 ? 1.06 : 1);
    a.waterDeep = karis(b.waterDeep, dip, 0.35); a.waterShallow = karis(b.waterShallow, dip, 0.45);
    a.suGok = 1; a.suRenk = karis(lit, dip, 0.5); a.sky = 'sky_sis';
    a.look = { bloom: t.ortu ? 0.17 : 0.14, thr: gece ? 1.6 : 2.4, sat: tur === 'sisli' ? 0.84 : t.ortu ? 0.88 : 0.9, con: t.sis > 0.006 || (gece && !t.ortu) ? 0.05 : t.yag ? 0.17 : 0.12, grain: gece ? 0.05 : 0.026, sh: [0.98, 1.0, 1.03], hi: [1, 1, 1] };
    a.isiSis = 0.0009 + t.sis * 0.16;                              // termal kamera sisi büyük ölçüde deler
    a.yansi = yansi; a.anahtar = ad + tur;
    return a;
  }

  /* yansıma: o anki gökyüzü (bulut ve pusuyla) küçük bir küpe çizilir; ıslak yüzeyler ve ortam ışığı bunu kullanır */
  const yansilar = []; let yansiSahne = null;
  function yansi(w) {
    const a = w.atmo, su = w.skyU;
    for (const y of yansilar) if (y.ad === a.anahtar) return y.t.texture;
    if (w.thermal && yansilar.length) return yansilar[yansilar.length - 1].t.texture;
    if (!yansiSahne) yansiSahne = new THREE.Scene();
    const m = new THREE.Mesh(w.sky.geometry, w.sky.material), yer = hex(TUR[a.tur].ortu ? 0xb9c1c8 : 0x3d4334), t = TON[a.taban] || TON.gunduz, th = su.thermal.value;
    m.frustumCulled = false; yansiSahne.add(m);
    su.uYer.value.set(yer.r * t.r * 0.8, yer.g * t.g * 0.8, yer.b * t.b * 0.8, 1); su.thermal.value = 0;
    const rt = w.pmrem.fromScene(yansiSahne);
    su.uYer.value.w = 0; su.thermal.value = th; yansiSahne.remove(m);
    yansilar.push({ ad: a.anahtar, t: rt });
    if (yansilar.length > 4) yansilar.shift().t.dispose();
    return rt.texture;
  }


  /* ---------- seçim ve o anki durum ---------- */
  UG.ayarVarsayilan.hava = { tur: 'gorev', saat: 'gorev', ruzgar: 'gorev' };
  const RUZGAR = { yok: 0, hafif: 3, sert: 8, coksert: 13 };
  // o anki hava (öteki bölümler okuyabilir): tur, yagmur ve kar 0..1, islak ve ortu 0..1 (yerdeki ıslaklık, kar), isi °C, ruz: null ya da {hiz m/sn (10 m'de), yon ° (geldiği yön), hamle 0..1, x, z (estiği yön)}
  const D = (UG.hava = { tur: null, yagmur: 0, kar: 0, islak: 0, ortu: 0, isi: 15, simsek: 0, ruz: null });
  // bu görevde geçerli seçim: görevin dayattığı ya da oyuncunun seçtiği
  const secim = (m) => (m && m.hava) || (UG.settings && UG.settings.hava) || UG.ayarVarsayilan.hava;

  // seçimin rüzgârı; yoksa null
  function ruzgarSec(m, s, t) {
    let hiz = null, hamle = 0.32, yon = null;
    if (s.ruzgar && typeof s.ruzgar === 'object') { hiz = s.ruzgar.hiz; if (s.ruzgar.hamle != null) hamle = s.ruzgar.hamle; yon = s.ruzgar.yon; }
    else if (RUZGAR[s.ruzgar] != null) hiz = RUZGAR[s.ruzgar];
    else if (t) hiz = t.ruz;
    if (!hiz) return null;
    if (t && t.simsek) hamle = Math.max(hamle, 0.5);
    if (yon == null) { let h = 7; for (const c of m.id) h = (h * 31 + c.charCodeAt(0)) % 9973; yon = (h * 137.5) % 360; }       // aynı görevde hep aynı yönden eser
    const a = (yon + 180) * DEG;
    return { hiz, yon, hamle, x: Math.sin(a), z: -Math.cos(a) };
  }

  /* world.setAtmosphere buradan geçer: seçim yoksa undefined döner ve görüntü değişmez */
  UG.havaUyarla = (atmo, world) => {
    const g = UG.game, m = g && g.mission;
    D.tur = null; D.yagmur = D.kar = D.islak = D.ortu = D.simsek = 0; D.ruz = null; D.isi = 15; dg.on = false;
    if (!m || g.hangarOn) return undefined;
    const s = secim(m), saat = ATMO[s.saat] ? s.saat : null;
    let ad = world.atmoName, tur = TUR[s.tur] ? s.tur : null;
    D.ruz = ruzgarSec(m, s, TUR[tur === 'degisken' ? EVRE[0][0] : tur]);
    if (!tur && !saat) return undefined;
    if (ad === 'sis') { tur = tur || 'sisli'; ad = 'gunduz'; }
    if (saat) ad = saat;
    const ton = TON[ad] || TON.gunduz;
    if (!tur) {                                                    // yalnız saat seçildi: o saatin kendi havası
      const b = Object.assign({}, ATMO[ad], { ortu: ad, taban: ad, tur: 'acik' });
      if (b.ay) { b.yansi = yansi; b.anahtar = ad; }
      D.isi = ton.isi;
      return b;
    }
    D.tur = tur;
    if (tur === 'degisken') return degisBasla(ad, !(RUZGAR[s.ruzgar] != null || typeof s.ruzgar === 'object'));
    const t = TUR[tur];
    D.isi = ton.isi + t.isi; D.yagmur = t.yag || 0; D.kar = t.kar || 0; D.islak = t.islak || 0; D.ortu = t.ortu || 0; D.simsek = t.simsek || 0;
    return turet(ad, tur);
  };
  // görev kartında ve düğmede görünen ad
  UG.havaAd = (m) => {
    const s = secim(m), t = TUR[s.tur], a = ATMO[s.saat];
    return t ? t.ad + (a ? ', ' + a.ad.toLocaleLowerCase('tr') : '') : a ? a.ad : ATMO[m.atmo].ad;
  };

  /* ---------- değişken hava: uçarken bulut toplanır, yağmur başlar, fırtına geçer ---------- */
  const EVRE = [['parcali', 30], ['kapali', 25], ['yagmurlu', 50], ['firtinali', 60], ['yagmurlu', 40], ['kapali', 35]], GECIS = 24;     // tür, süre (sn); geçiş süresi
  const dg = { on: false, ad: 'gunduz', i: 0, t: 0, u: 0, son: 0, n: 0, no: 0, a: null, b: null, ruz: true };
  // geçişte ışık sayısı değişmesin (gölgelendiriciler yeniden derlenmesin): güneş söner ama yerinde kalır
  const evre = (i) => {
    const tur = EVRE[i % EVRE.length][0], r = turet(dg.ad, tur), b = ATMO[dg.ad];
    if (r.bis === 0) { r.hemiI += r.sunI * 0.45; r.sunI = 0.02; r.dir = b.dir; r.shadow = b.shadow; r.cloud.shadow = 0; }
    r.far = r.far || 0; r.bis = r.bis || 0; r.pus = r.pus || 11; r.suGok = r.suGok || r.skyB; r.suRenk = r.suRenk || 0xffffff; r.isiSis = r.isiSis || 0.0009;
    if (r.cloud.cover < 1) r.bis = 1;
    return r;
  };
  const SAYI = ['dens', 'haze', 'pus', 'sunI', 'hemiI', 'exp', 'skyB', 'glare', 'moon', 'spec', 'glow', 'far', 'bis', 'suGok', 'isiSis'], RENK = ['sun', 'hemiS', 'hemiG', 'fog', 'waterDeep', 'waterShallow', 'suRenk'];
  function karistir(a, b, u) {
    const o = Object.assign({}, u < 0.72 ? a : b), p = a.look, q = b.look, L = Object.assign({}, o.look), l = U.lerp;
    for (const k of SAYI) o[k] = l(a[k] || 0, b[k] || 0, u);
    for (const k of RENK) o[k] = karis(a[k], b[k], u);
    o.cloud = { cover: l(a.cloud.cover, b.cloud.cover, u), lit: karis(a.cloud.lit, b.cloud.lit, u), shade: karis(a.cloud.shade, b.cloud.shade, u), shadow: l(a.cloud.shadow, b.cloud.shadow, u) };
    for (const k of ['bloom', 'thr', 'sat', 'con', 'grain']) L[k] = l(p[k], q[k], u);
    for (const k of ['sh', 'hi']) L[k] = p[k].map((v, i) => l(v, q[k][i], u));
    o.look = L; o.yansi = yansi; o.anahtar = 'degisken' + dg.no;
    if (u > 0.5) o.tur = b.tur;
    return o;
  }
  function degisBasla(ad, ruz) {
    Object.assign(dg, { on: true, ad, i: 0, t: 0, u: 0, son: 0, n: 0, ruz });
    dg.no++; dg.a = evre(0); dg.b = evre(1);
    D.isi = (TON[ad] || TON.gunduz).isi;
    return karistir(dg.a, dg.b, 0);
  }
  function degis(dt) {
    if (!dg.on) return;
    dg.t += dt;
    const E = EVRE[dg.i % EVRE.length], F = EVRE[(dg.i + 1) % EVRE.length], w = UG.game.world, u = U.smoothstep(E[1], E[1] + GECIS, dg.t), a = TUR[E[0]], b = TUR[F[0]], l = U.lerp;
    D.yagmur = l(a.yag || 0, b.yag || 0, U.smoothstep(0.35, 1, u)); D.simsek = l(a.simsek || 0, b.simsek || 0, u); D.isi = (TON[dg.ad] || TON.gunduz).isi + l(a.isi, b.isi, u);
    D.islak += ((D.yagmur > 0.04 ? 1 : 0) - D.islak) * U.damp(D.yagmur > 0.04 ? 16 : 80, dt);       // çabuk ıslanır, yavaş kurur
    if (dg.ruz && D.ruz) { D.ruz.hiz = l(a.ruz, b.ruz, u); D.ruz.hamle = 0.32 + 0.18 * D.simsek; }
    if (u > dg.son && (dg.n += dt) > 0.2) {
      dg.n = 0;
      if ((u * 4 | 0) !== (dg.son * 4 | 0) || (u > 0.995 && dg.son <= 0.995)) dg.no++;                // yansıma geçiş boyunca dört kez yenilenir
      dg.son = u; w.atmo = karistir(dg.a, dg.b, u); w._apply();
    }
    if (dg.t > E[1] + GECIS + 0.5) { dg.i++; dg.t = 0; dg.son = 0; dg.a = dg.b; dg.b = evre(dg.i + 1); }
  }

  /* ---------- rüzgâr ---------- */
  const vn = (x, s) => U.vnoise(x, s * 7.3, s) * 2 - 1;             // -1..1, bağlantılı gürültü
  const esen = new THREE.Vector3(), yel = { x: 0, z: 1, hiz: 0 };   // esen: drone'un olduğu yerdeki rüzgâr; yel: ağaç, bayrak, bulut ve yağış için
  let rt = 0, st = 0, siper = 1, siperH = 1, siperN = 0, bulutX = 0, bulutZ = 0;
  // rüzgâr üstündeki yapı ya da tepe havayı keser: iki yakın, iki uzak noktaya bakmak yeter
  function siperBul(w, p, R) {
    let k = 1;
    for (let i = 0; i < 4; i++) {
      const u = i === 0 ? 5 : i === 1 ? 14 : i === 2 ? 38 : 85, x = p.x - R.x * u, z = p.z - R.z * u;
      const ust = (i < 2 ? w.surfaceBelow(x, z, 1e4) : w.heightAt(x, z)) - p.y;
      if (ust > 0) k = Math.min(k, 1 - 0.68 * U.smoothstep(0, u * 0.34, ust));
    }
    return k;
  }
  function ruzgarEs(dt) {
    const g = UG.game, R = D.ruz, w = g.world;
    if (!R) { if (g.env.wind === esen) g.env.wind = null; if (w.ruzgar) w.ruzgar = null; return; }
    rt += dt;
    const uc = g.state !== 'menu', p = uc ? g.drone.pos : g.camera.position;
    const h = uc ? Math.max(0.4, p.y - w.heightAt(p.x, p.z)) : 10;
    if (--siperN <= 0) { siperN = 6; siperH = uc ? siperBul(w, p, R) : 1; }
    siper += (siperH - siper) * U.damp(0.45, dt);
    const hamle = 1 + R.hamle * (1.05 * vn(rt * 0.16, 3) + 0.85 * vn(rt * 0.52, 5) + 0.5 * vn(rt * 1.7, 9));
    const V = R.hiz * Math.max(0.15, hamle), don = (6 + 16 * R.hamle) * DEG * vn(rt * 0.13, 11), c = Math.cos(don), s = Math.sin(don);
    yel.x = R.x * c - R.z * s; yel.z = R.x * s + R.z * c; yel.hiz = V;
    w.ruzgar = yel;
    if (!uc) return;
    const v = V * U.clamp(Math.pow(h / 10, 0.17), 0.5, 1.6) * siper, yan = R.hiz * R.hamle * 0.34 * vn(rt * 0.83, 13) * (1.6 - siper * 0.6);   // siperde ortalama düşer, çalkantı artar
    const egim = (w.heightAt(p.x + yel.x * 9, p.z + yel.z * 9) - w.heightAt(p.x - yel.x * 9, p.z - yel.z * 9)) / 18;       // yamaçta hava yukarı ya da aşağı akar
    esen.set(yel.x * v - yel.z * yan, v * U.clamp(egim, -0.5, 0.5) * Math.exp(-h / 35) + R.hiz * R.hamle * 0.16 * vn(rt * 1.1, 17) * Math.min(1, h / 6), yel.z * v + yel.x * yan);
    g.env.wind = esen;
  }
  // hamle, gövdeye sabit kameralı araçları silkeler: uçuş bilgisayarı düzeltirken küçük sarsıntılar kalır
  function silkele(h) {
    const g = UG.game, d = g.drone, R = g.env.wind;
    if (!R || d.landed || g.state !== 'fly' || !d.arac || !d.arac.f) return;
    st += h;
    const k = Math.hypot(R.x, R.z) * (1.7 - siper * 0.7) * 1.6 * h;
    d.rates.x += vn(st * 4.3, 21) * k; d.rates.z += vn(st * 4.9, 23) * k; d.rates.y += vn(st * 3.1, 27) * k * 0.5;
  }
  // hava yoğunluğu (rakım ve sıcaklık) ve soğuğun bataryaya etkisi; eğitim sahasında hava seçilmediyse dokunulmaz
  function havaYogun() {
    const g = UG.game, w = g.world, d = g.drone, E = g.env;
    if (!D.tur && !w.gercek) { E.rho = undefined; d.soguk = 0; return; }
    const H = (w.taban || 0) + d.pos.y, C = D.isi - 0.0065 * H;
    E.isi = C; E.rho = (101325 * Math.pow(1 - 2.25577e-5 * H, 5.2559)) / (287.05 * (C + 273.15));
    d.soguk = D.tur ? U.clamp((10 - C) / 35, 0, 1) : 0;
  }
  // bitkiler, bulut ve gölgesi rüzgâra uyar (world.update'ten sonra)
  function ruzgarGoster(dt, w) {
    const R = w.ruzgar, su = w.skyU;
    if (!R) { VEG.uRz.value.set(0, 0, 0); YZ.uSrk.value.w = 0; su.cOfs.value.set(0, 0); if (w.waterU) w.waterU.uDalga.value = 1; return; }
    const y = Math.min(0.085, R.hiz * 0.0055);
    VEG.uRz.value.set(R.x * y, R.z * y, U.clamp((R.hiz - 1) / 11, 0.02, 1));
    const S = YZ.uSrk.value, r = D.ruz; S.set(r.x, r.z, S.z + R.hiz * 0.7 * dt, D.ortu * U.clamp((R.hiz - 4) / 9, 0, 0.8));
    bulutX += R.x * R.hiz * 1.7 * dt; bulutZ += R.z * R.hiz * 1.7 * dt;       // bulutun gittiği yol (m)
    su.cOfs.value.set(-w.time * 0.0042 - bulutX * 0.00034, -w.time * 0.0026 - bulutZ * 0.00034);
    VEG.cOff.value.set(-bulutX * 0.0011, -bulutZ * 0.0011);
    if (w.waterU) w.waterU.uDalga.value = 0.55 + Math.min(1.5, R.hiz * 0.13);
  }

  /* ---------- yağış: kameranın çevresinde dönen tek küme (1 çizim), yerde sıçrama (1 çizim) ---------- */
  const COK = { dusuk: [700, 900, 0], orta: [1700, 2000, 130], yuksek: [2800, 3200, 200] };              // yağmur çizgisi, kar tanesi, sıçrama
  const rs = U.rng(99), kamera0 = new THREE.Vector3(), kamHiz = new THREE.Vector3(), tane = new THREE.Vector3(), on = new THREE.Vector3();
  let yag = null, sic = null, kesik = true;
  const SON = '#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
  function yagisKur() {
    const N = 3200, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(N * 4), v = (x) => ({ value: x });
    for (let i = 0; i < a.length; i++) a[i] = rs();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uMer: v(new THREE.Vector3()), uKam: v(new THREE.Vector3()), uKutu: v(new THREE.Vector3(26, 18, 26)), uOfs: v(new THREE.Vector3()), uHiz: v(new THREE.Vector3()), uRenk: v(new THREE.Color()), uBoy: v(0.01), uPoz: v(0.03), uSav: v(0), uZmn: v(0), uAlfa: v(0.4), uPx: v(0.002), uGor: v(1), uGok: v(0), uYak: v(1) },
      vertexShader: [
        'attribute vec4 aP; uniform vec3 uMer; uniform vec3 uKam; uniform vec3 uKutu; uniform vec3 uOfs; uniform vec3 uHiz; uniform float uBoy; uniform float uPoz; uniform float uSav; uniform float uZmn; uniform float uAlfa; uniform float uPx; uniform float uGor; uniform float uYak;',
        'varying vec3 vQ; varying float vA; varying float vG;',
        'void main() {',
        '  float f = aP.w * 50.0, b = fract(aP.w * 7.0) < 0.42 ? 0.42 : 1.3; vec3 K = uKutu * b;',              // yakın ve uzak iki katman
        '  vec3 q = aP.xyz * K + uOfs * (0.84 + 0.32 * aP.w) + uSav * vec3(sin(uZmn * (0.8 + aP.w) + f), 0.35 * sin(uZmn * 1.3 + f * 1.7), cos(uZmn * (0.9 + aP.x) + f));',
        '  vec3 m = uKam + uMer * b, p = mod(q - m, K) - 0.5 * K, k = abs(p) / K;',                       // kutudan çıkan tane öbür yüzden girer
        '  p += uMer * b;',
        '  vec3 c = (viewMatrix * vec4(p, 0.0)).xyz, a = (viewMatrix * vec4(uHiz * uPoz * (0.7 + 0.6 * aP.y), 0.0)).xyz;',
        '  float L = length(a), z = max(-c.z, 0.01), r = uBoy * (0.55 + 0.9 * aP.x * aP.x) * (b < 1.0 ? 0.8 : 1.25), rw = max(r, z * uPx * 0.62);',
        '  vec3 e = a / max(L, 1e-4), n = normalize(cross(e, c + vec3(0.001, 0.002, 0.0)));',
        '  float y = 0.5 * L + rw;',
        '  vQ = vec3(position.x, position.y * y / rw, 0.5 * L / rw);',
        '  vA = uAlfa * min(1.0, sqrt(r / rw) * uGor) * smoothstep(0.4 + 0.5 * L, uYak + 0.5 * L, z) * (1.0 - smoothstep(0.36, 0.5, max(k.x, max(k.y, k.z))));',
        '  gl_Position = projectionMatrix * vec4(c + e * position.y * y + n * position.x * rw, 1.0);',
        '  if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
        '  vG = smoothstep(-0.06, 0.16, normalize(p).y) * (0.6 + 0.8 * aP.z);',      // göğün önündeki tane ışığa karşı koyu durur
        '}',
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uRenk; uniform float uGok; varying vec3 vQ; varying float vA; varying float vG;',
        'void main() {',
        '  float d = length(vec2(vQ.x, max(abs(vQ.y) - vQ.z, 0.0)));',
        '  float al = vA * smoothstep(1.0, 0.25, d) * (1.0 - 0.6 * smoothstep(0.2, 1.0, abs(vQ.y) / (vQ.z + 1.0)) * step(2.0, vQ.z));',
        '  if (al < 0.003) discard;',
        '  gl_FragColor = vec4(uRenk * (1.0 - uGok * vG), al);',
        SON,
      ].join('\n'),
    });
    yag = new THREE.Mesh(g, m); yag.frustumCulled = false; yag.renderOrder = 6; yag.matrixAutoUpdate = false;
    // sıçrama: yere düşen damlanın tacı; konumlar halka hâlinde yenilenir
    const S = 200, sg = new THREE.InstancedBufferGeometry(), sa = new Float32Array(S * 4).fill(-9);
    sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    sg.setIndex([0, 1, 2, 0, 2, 3]);
    sg.setAttribute('aS', new THREE.InstancedBufferAttribute(sa, 4)); sg.attributes.aS.setUsage(THREE.DynamicDrawUsage);
    const sm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uZmn: v(0), uRenk: m.uniforms.uRenk, uSag: v(new THREE.Vector3(1, 0, 0)), uAlfa: v(0.5) },
      vertexShader: [
        'attribute vec4 aS; uniform float uZmn; uniform vec3 uSag; varying vec2 vQ; varying float vT; varying float vF;',
        'void main() {',
        '  vF = fract(aS.x * 7.31 + aS.z * 3.17); vT = (uZmn - aS.w) / (0.2 + 0.14 * vF); vQ = position.xy;',
        '  float r = 0.045 + 0.06 * vF;',
        '  vec4 p = viewMatrix * vec4(aS.xyz + uSag * position.x * r * 1.5 + vec3(0.0, position.y * r * 1.5 - 0.004, 0.0), 1.0);',
        '  gl_Position = vT < 0.0 || vT > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p;',
        '}',
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uRenk; uniform float uAlfa; varying vec2 vQ; varying float vT; varying float vF;',
        'void main() {',
        '  float al = 0.0;',
        '  for (int i = 0; i < 5; i++) {',                                                              // dışa ve yukarı fırlayan beş damlacık
        '    float f = float(i) - 2.0 + (vF - 0.5) * 0.7, h = 0.75 - 0.10 * f * f + 0.2 * fract(vF * 7.0 + f * 0.37);',
        '    vec2 q = vQ - vec2(f * 0.40 * vT, 4.0 * h * vT * (1.0 - vT) * 0.9);',
        '    al += smoothstep(0.085, 0.02, length(q));',
        '  }',
        '  vec2 e = vec2(vQ.x, (vQ.y - 0.05) * 3.6); al += 0.55 * smoothstep(0.14, 0.0, abs(length(e) - 0.75 * sqrt(vT)));',  // yere yayılan halka
        '  al *= uAlfa * (1.0 - vT * vT);',
        '  if (al < 0.01) discard;',
        '  gl_FragColor = vec4(uRenk, min(al, 1.0));',
        SON,
      ].join('\n'),
    });
    sic = new THREE.Mesh(sg, sm); sic.frustumCulled = false; sic.renderOrder = 6; sic.matrixAutoUpdate = false; sic.userData = { n: 0, b: 0 };
  }
  function yagisGoster(dt, w) {
    const siddet = Math.max(D.yagmur, D.kar), g = UG.game, cam = g.camera;
    if (siddet <= 0.01) { if (yag) yag.visible = sic.visible = false; kesik = true; return; }
    if (!yag) yagisKur();
    if (yag.parent !== w.scene) w.scene.add(yag, sic);
    const kar = D.kar > D.yagmur, C = COK[w.quality] || COK.orta, u = yag.material.uniforms, p = cam.position, R = w.ruzgar, a = w.atmo;
    // kameranın hızı: tane ona göre eğilir ve uzar
    if (!kesik && dt > 0) { on.copy(p).sub(kamera0).multiplyScalar(1 / dt); if (on.lengthSq() < 5000) kamHiz.lerp(on, U.damp(0.05, dt)); else kamHiz.set(0, 0, 0); } else if (kesik) kamHiz.set(0, 0, 0);
    kamera0.copy(p); kesik = false;
    const V = R ? R.hiz : 0, dus = kar ? 1.15 + 0.5 * D.kar : 8.2 + 1.6 * D.yagmur;
    tane.set(R ? R.x * V : 0, -dus, R ? R.z * V : 0);
    u.uOfs.value.addScaledVector(tane, dt);
    u.uHiz.value.copy(tane).sub(kamHiz);
    on.set(0, 0, -1).applyQuaternion(cam.quaternion);
    if (kar) u.uKutu.value.set(20, 14, 20); else u.uKutu.value.set(24, 17, 24);
    u.uMer.value.copy(on).multiplyScalar(kar ? 7 : 8.5); u.uKam.value.copy(p);
    u.uZmn.value = w.time; u.uSav.value = kar ? 0.32 + V * 0.03 : 0;
    u.uBoy.value = kar ? 0.017 : 0.0036; u.uPoz.value = kar ? 0.011 : 0.032;
    u.uAlfa.value = (kar ? 0.95 : 0.42 + 0.16 * D.yagmur) * (w.thermal ? 0.25 : 1);
    u.uGor.value = kar ? 1.3 : 0.95; u.uGok.value = kar ? 0.36 : 0.12; u.uYak.value = kar ? 1 : 2.4;
    u.uPx.value = 2 * Math.tan(cam.fov * DEG / 2) / Math.max(1, g.H * w.renderer.getPixelRatio());
    const c = w.thermal ? hex(0x9a9a9a) : hex(a.cloud ? a.cloud.lit : a.fog);
    u.uRenk.value.copy(c).multiplyScalar(kar ? 1.15 : 1.3);
    yag.geometry.instanceCount = Math.round((kar ? C[1] : C[0]) * (0.35 + 0.65 * siddet));
    yag.visible = true;
    // sıçramalar: kamera alçaktayken baktığı yere birkaç yeni damla
    const S = sic.userData, sm = sic.material.uniforms, alcak = p.y - w.surfaceBelow(p.x, p.z, p.y);
    sic.visible = !kar && C[2] > 0 && alcak < 16;
    if (!sic.visible) return;
    const A = sic.geometry.attributes.aS, yn = Math.atan2(on.x, on.z);
    S.b += C[2] * 3.4 * D.yagmur * dt;
    let n = Math.min(12, S.b | 0); S.b -= S.b | 0;
    while (n-- > 0) {
      const b = yn + (rs() - 0.5) * 1.9, d = 0.9 + 11 * Math.sqrt(rs()), x = p.x + Math.sin(b) * d, z = p.z + Math.cos(b) * d;
      let y = w.surfaceBelow(x, z, p.y + 0.5); const s = w.suY(x, z);
      if (s != null && s > y) y = s;
      A.setXYZW(S.n, x, y, z, w.time); S.n = (S.n + 1) % C[2];
      A.needsUpdate = true;
    }
    sic.geometry.instanceCount = C[2];
    sm.uZmn.value = w.time; sm.uSag.value.set(-on.z, 0, on.x).normalize(); sm.uAlfa.value = 0.55;
  }

  /* ---------- mercek: pilot kamerasında yağmur damlası, kenarda kırağı, gövdeye sabit kamerada geniş açı ---------- */
  const akis = new THREE.Vector3(), ters = new THREE.Quaternion();
  function mercek(dt) {
    const g = UG.game, fx = g.fx, d = g.drone, uc = g.state !== 'menu' && g.view === 'fpv' && !(g.introT > 0) && g.state !== 'crash';
    fx.mercek = uc && d.sabitKamera != null ? 1 : 0;
    const su = uc && !g.world.thermal ? Math.max(D.yagmur, D.kar * 0.16) : 0;
    if (su > 0) {
      akis.copy(d.vel).multiplyScalar(-1); if (g.env.wind) akis.add(g.env.wind);
      akis.applyQuaternion(ters.copy(g.camera.quaternion).conjugate());                                    // merceğe göre: z üstüne gelen hava
      fx.akis = akis; fx.damla = su * U.clamp(0.5 + akis.z * 0.05, 0.12, 1);
    } else fx.damla = 0;
    const b = uc && !g.world.thermal && D.isi < 0 ? U.clamp(0.25 + D.kar * 0.45, 0, 0.75) : 0;
    fx.buz = b ? fx.buz + (b - fx.buz) * U.damp(18, dt) : 0;                                                // kırağı yavaş yavaş tutar
  }

  /* ---------- şimşek: bulut içten aydınlanır, bazen çizgisi görünür; gürültüsü uzaklığı kadar gecikir ---------- */
  const cak = { t: 9, sonra: 6, guc: 0, uzak: 0, x: 0, z: 0, ses: 0, kol: null };
  const sakin = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function kolCiz(w, x, z) {                                       // çatallı çizgi: kameraya dönük ince şeritler (1 çizim)
    if (!cak.kol) {
      const g = new THREE.BufferGeometry(), ix = [];
      for (let i = 0; i < 40; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(480), 3)); g.setIndex(ix);
      cak.kol = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.6, 7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      cak.kol.frustumCulled = false; cak.kol.renderOrder = -5;
    }
    if (cak.kol.parent !== w.scene) w.scene.add(cak.kol);
    const P = cak.kol.geometry.attributes.position, c = UG.game.camera.position, a = P.array, yan = Math.hypot(x - c.x, z - c.z), sx = -(z - c.z) / yan, sz = (x - c.x) / yan;
    let n = 0;
    const dal = (px, py, pz, adim, boy, kal, dx) => {
      for (let i = 0; i < adim && n < 40; i++) {
        const s = (rs() - 0.5) * boy * 0.9 + dx * boy, qx = px + sx * s, qz = pz + sz * s, qy = py - boy * (0.7 + rs() * 0.6), k = kal * (1 - (i / adim) * 0.5), j = n++ * 12;
        a[j] = px - sx * k; a[j + 1] = py; a[j + 2] = pz - sz * k; a[j + 3] = px + sx * k; a[j + 4] = py; a[j + 5] = pz + sz * k;
        a[j + 6] = qx - sx * k; a[j + 7] = qy; a[j + 8] = qz - sz * k; a[j + 9] = qx + sx * k; a[j + 10] = qy; a[j + 11] = qz + sz * k;
        px = qx; py = qy; pz = qz;
        if (adim > 12 && rs() < 0.22) dal(px, py, pz, 5, boy * 0.75, kal * 0.5, rs() < 0.5 ? -0.8 : 0.8);
      }
    };
    dal(x, w.heightAt(x, z) + 430, z, 17, 27, yan * 0.0016, 0);
    a.fill(0, n * 12); P.needsUpdate = true;
  }
  function simsek(dt, w) {
    const g = UG.game, su = w.skyU, uc = g.state !== 'menu';
    if (cak.ses > 0 && (cak.ses -= dt) <= 0 && uc) gokGurle(cak.uzak);
    if (D.simsek > 0.5 && !w.thermal && (cak.sonra -= dt) <= 0) {
      const p = g.camera.position; g.camera.getWorldDirection(on);
      const y = Math.atan2(on.x, on.z) + (rs() < 0.65 ? (rs() - 0.5) * 1.6 : (rs() - 0.5) * 6), u = 550 + rs() * rs() * 3400;
      cak.sonra = 6 + rs() * 15; cak.t = 0; cak.uzak = u; cak.x = Math.sin(y); cak.z = Math.cos(y); cak.ses = u / 340;
      cak.var = u < 1500 && rs() < 0.8;
      if (cak.var) kolCiz(w, p.x + cak.x * Math.min(u, 950), p.z + cak.z * Math.min(u, 950));
    }
    const once = cak.guc;
    cak.t += dt;
    const t = cak.t, G = t > 0.9 ? 0 : Math.exp(-t * 13) + (t > 0.16 ? 0.7 * Math.exp(-(t - 0.16) * 9) : 0);                       // en çok iki parıltı
    cak.guc = G < 0.01 || w.thermal ? 0 : G * (1.2 - cak.uzak / 5200) * (sakin.matches ? 0.25 : 1);
    if (cak.kol) { cak.kol.visible = cak.guc > 0.03 && cak.var; cak.kol.material.opacity = Math.min(1, cak.guc * 1.3); }
    if (!cak.guc && !once) return;
    const a = w.atmo, f = w.scene.fog, k = cak.guc;
    su.uSim.value.set(cak.x * 0.95, 0.3, cak.z * 0.95, k);
    w.hemi.intensity = a.hemiI * (1 + k * (a.night ? 9 : 0.75));
    f.color.copy(U.col(a.fog)); if (k) { f.color.r += 0.10 * k; f.color.g += 0.115 * k; f.color.b += 0.15 * k; }
    su.hazeCol.value.copy(f.color);
  }

  /* ---------- sesler: rüzgâr uğultusu, yağmur, gök gürültüsü (ses düğümleri, dosyasız) ---------- */
  let ses = null, sesT = 0;
  function sesKur(S) {
    const c = S.ctx, suz = (tip, f, q, k) => { const b = c.createBiquadFilter(), g = c.createGain(); b.type = tip; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; k.connect(b); b.connect(g); g.connect(S.master); return { b, g }; };
    const n = Math.floor(c.sampleRate * 3.1), buf = c.createBuffer(1, n, c.sampleRate), v = buf.getChannelData(0);      // gövdeye çarpan damlalar
    for (let i = 0; i < 520; i++) { let j = Math.floor(rs() * (n - 900)), s = 0.12 + 0.88 * Math.pow(rs(), 5); const f = 0.25 + rs() * 0.5; for (let k = 0; k < 700; k++) v[j++] += Math.sin(k * f) * s * Math.exp(-k * 0.012); }
    const p = c.createBufferSource(); p.buffer = buf; p.loop = true; p.start();
    ses = { ug: suz('bandpass', 260, 0.8, S.noise), is: suz('bandpass', 700, 7, S.noise), yg: suz('highpass', 1100, 0.3, S.noise), pt: suz('lowpass', 5200, 0.3, p) };
  }
  const kis = (g, v, t) => g.gain.setTargetAtTime(v, t, 0.25);
  function sesler(dt) {
    const g = UG.game, S = g.sound;
    if (!S.ok || (sesT -= dt) > 0) return;
    sesT = 0.12;
    const uc = g.state === 'fly' || g.state === 'count' || g.state === 'done' || g.state === 'crash', V = uc && D.ruz ? Math.hypot(esen.x, esen.z) : 0, Y = uc ? D.yagmur : 0;
    if (!ses) { if (!V && !Y) return; sesKur(S); }
    const t = S.ctx.currentTime;
    kis(ses.ug.g, Math.min(0.34, V * V * 0.0022), t); ses.ug.b.frequency.setTargetAtTime(170 + V * 24, t, 0.3);
    kis(ses.is.g, Math.min(0.2, Math.max(0, V - 6) * 0.018), t); ses.is.b.frequency.setTargetAtTime(420 + V * 34, t, 0.3);
    kis(ses.yg.g, Y * 0.17, t); kis(ses.pt.g, Y * 0.22, t);
  }
  const sesSus = () => { if (ses) for (const k in ses) kis(ses[k].g, 0, UG.game.sound.ctx.currentTime); };
  function gokGurle(uzak) {
    const S = UG.game.sound;
    if (!S.ok || !S.vol) return;
    try {
      const c = S.ctx, t = c.currentTime, k = U.clamp(1 - uzak / 4200, 0.1, 1), sure = 3.2 + uzak / 700, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = S.noise.buffer; s.loop = true; s.playbackRate.value = 0.42;
      f.type = 'lowpass'; f.frequency.setValueAtTime(110 + 900 * k * k, t); f.frequency.exponentialRampToValueAtTime(70, t + sure);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1.5 * k + 0.25, t + 0.04 + (1 - k) * 0.5);
      for (let i = 1; i < 8; i++) g.gain.linearRampToValueAtTime((1.5 * k + 0.25) * (0.25 + 0.75 * rs()) * (1 - i / 9), t + 0.5 + (i / 8) * (sure - 0.8));      // uzayıp giden homurtu
      g.gain.linearRampToValueAtTime(0.0001, t + sure);
      s.connect(f); f.connect(g); g.connect(S.master); s.start(t, rs()); s.stop(t + sure + 0.1);
    } catch (e) { /* ses yoksa sessiz geç */ }
  }

  /* ---------- görüntü işleme kapalıyken (düşük ayar): damla ve kırağı tuvale, renkler süzgeçle ---------- */
  const pr = { c: null, g: null, su: null, d: null, b: null, dolu: false, sinif: '' };
  function perde(dt) {
    const g = UG.game, fx = g.fx, uc = !g.post && g.state !== 'menu', gor = uc && fx.goruntu !== 'hd' ? 'g-' + fx.goruntu : '';
    if (gor !== pr.sinif) { if (pr.sinif) g.app.classList.remove(pr.sinif); if (gor) g.app.classList.add(gor); pr.sinif = gor; }
    if (gor && gor !== 'g-sayisal') g.hud.static(Math.max(0.05, Math.min(0.9, fx.glitch * 1.15)));
    const var_ = uc && (fx.damla > 0 || fx.buz > 0.01 || (pr.su && pr.su.n));
    if (!var_) { if (pr.dolu) { pr.dolu = false; pr.g.setTransform(1, 0, 0, 1, 0, 0); pr.g.clearRect(0, 0, pr.c.width, pr.c.height); if (pr.su) pr.su.temizle(); } return; }
    if (!pr.c) {
      const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
      pr.c = tuval(2, 2); pr.c.id = 'mercek'; pr.g = pr.c.getContext('2d'); pr.su = new UG.Post.Damlalar();
      g.app.insertBefore(pr.c, document.getElementById('static'));
      pr.d = tuval(48, 48); const q = pr.d.getContext('2d');                                      // tek damla: üstü koyu, altı parlak (arkasını ters gösterir)
      let r = q.createLinearGradient(0, 4, 0, 44); r.addColorStop(0, 'rgba(24,32,38,.62)'); r.addColorStop(0.45, 'rgba(120,135,145,.20)'); r.addColorStop(1, 'rgba(240,248,252,.66)');
      q.fillStyle = r; q.beginPath(); q.arc(24, 24, 21, 0, 7); q.fill();
      r = q.createRadialGradient(24, 24, 9, 24, 24, 24); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(0.6, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,1)');
      q.globalCompositeOperation = 'destination-out'; q.fillStyle = r; q.fillRect(0, 0, 48, 48);
      const W = 200, H = 112, im = tuval(W, H), k = im.getContext('2d'), D2 = k.createImageData(W, H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = Math.abs(i / W - 0.5) * 2, z = Math.abs(j / H - 0.5) * 2, e = Math.pow(x * x * x * x + z * z * z * z, 0.25), n1 = U.fbm(i * 0.05, j * 0.05, 3, 5), n2 = U.fbm(i * 0.2, j * 0.2, 2, 9);
        const m = U.smoothstep(0.8, 1.12, e + (n1 - 0.5) * 0.8 + (n2 - 0.5) * 0.3), o = (j * W + i) * 4;
        D2.data[o] = 214; D2.data[o + 1] = 228; D2.data[o + 2] = 240; D2.data[o + 3] = 255 * m * (0.5 + 0.45 * (1 - U.smoothstep(0, 0.1, Math.abs(n2 - 0.5))));
      }
      k.putImageData(D2, 0, 0); pr.b = im;
    }
    const W = Math.min(720, g.W), H = Math.round((W * g.H) / g.W), q = pr.g, su = pr.su;
    if (pr.c.width !== W || pr.c.height !== H) { pr.c.width = W; pr.c.height = H; }
    q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, W, H); pr.dolu = true;
    if (fx.buz > 0.01) { q.globalAlpha = Math.min(1, fx.buz * 1.4); q.drawImage(pr.b, 0, 0, W, H); }
    su.ilerle(dt, fx.damla * 0.6, fx.akis, W / H);
    for (let j = 0; j < su.a.length; j += 4) {
      const r = su.a[j + 2] * H * 1.1;
      if (r <= 0.6) continue;
      const x = W / 2 + su.a[j] * H, z = H / 2 - su.a[j + 1] * H, ex = su.e[j], ey = -su.e[j + 1], L = 1 + su.e[j + 2] * 0.8;
      q.globalAlpha = su.a[j + 3];
      if (L < 1.1) q.setTransform(r, 0, 0, r, x, z); else q.setTransform(ey * r, -ex * r, ex * r * L, ey * r * L, x - ex * r * (L - 1), z - ey * r * (L - 1));
      q.drawImage(pr.d, -1, -1, 2, 2);
    }
    q.globalAlpha = 1;
  }

  /* ---------- rüzgâr göstergesi: ok, burna göre estiği yönü gösterir ---------- */
  UG.css([
    '#mercek{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
    '#app.kumanda:not(.is-menu) #mercek{left:var(--gl);right:auto;width:calc(100% - var(--gl) - var(--gr));height:calc(100% - var(--gb));bottom:auto;border-radius:10px}',
    '#app.g-analog:not(.post) #view{filter:saturate(.82) contrast(1.12) brightness(1.05)}',
    '#app.g-gri:not(.post) #view{filter:grayscale(1) contrast(1.18) brightness(1.1)}',
    '#app.g-analog:not(.post) #scan,#app.g-gri:not(.post) #scan{display:block;opacity:.55}',
    '#ruzgar{position:absolute;left:calc(max(12px,var(--sl)) + 98px);top:calc(max(8px,var(--st)) + 66px);display:grid;grid-template-columns:auto auto;align-items:center;justify-content:start;gap:0 6px}',
    '#ruzgar .k{grid-column:1/3;color:var(--ink);opacity:.92}',
    '#ruzgar svg{width:24px;height:24px;fill:none;stroke:var(--turq);stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 1px 1px rgba(0,0,0,.6))}',
    '#ruzgar b{font-family:var(--display);font-weight:700;font-size:21px;line-height:1;font-variant-numeric:tabular-nums}',
    '#ruzgar i{font:600 11.5px var(--label);margin-left:4px}',
    '#ruzgar.sert svg{stroke:var(--amber)}',
    '@media (orientation:portrait){#ruzgar{top:calc(26% + 66px)}}',
    '#app.kumanda:not(.is-menu) #ruzgar{left:calc(20px + clamp(76px,22vh,108px));top:auto;bottom:14px}',
    '@media (orientation:portrait){#app.kumanda:not(.is-menu) #ruzgar{left:108px;bottom:88px}}',
    // seçim penceresi: önizleme görünsün diye perde açık, kutu yanda
    '#havaSec{background:rgba(5,9,11,.18);place-items:center end}',
    '#havaSec .box{width:min(100%,470px)}',
    '@media (orientation:portrait){#havaSec{place-items:end center}}',
    '.hv{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}',
    '.hv button{min-width:0;min-height:62px;padding:6px 2px 5px;border-radius:10px;border:1px solid var(--line);background:var(--panel-2);display:grid;justify-items:center;align-content:center;gap:3px;font-weight:600;font-size:12px;line-height:1.1;color:var(--ink);text-align:center}',
    '.hv svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}',
    '.hv button[aria-pressed="true"]{background:var(--turq);border-color:var(--turq);color:#022623}',
    '#havaSec .seg button{height:44px;padding:0 3px;font-size:13px;line-height:1.1}',
    '@media (max-height:430px) and (orientation:landscape){#havaSec .box{padding-top:10px;padding-bottom:12px;gap:9px}#havaSec .govde{gap:9px}.hv button{min-height:54px}#havaSec .yan{grid-template-columns:52px 1fr;align-items:center}}',
  ].join('\n'));
  const gos = { el: null, a: -999, v: -1 };
  function gosterge() {
    const g = UG.game, R = g.env.wind;
    if (!gos.el) {
      const e = (gos.el = document.createElement('div'));
      e.id = 'ruzgar'; e.hidden = true;
      e.innerHTML = '<span class="k">RÜZGÂR</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V3M5.500 9.500L12 3l6.500 6.500"/></svg><span><b></b><i>km/sa</i></span>';
      g.hud.root.appendChild(e);
    }
    const e = gos.el;
    if (!R) { if (!e.hidden) e.hidden = true; return; }
    if (e.hidden) { e.hidden = false; gos.a = -999; gos.v = -1; }
    const V = Math.round(Math.hypot(R.x, R.z) * 3.6), a = Math.round((Math.atan2(R.x, -R.z) / DEG - g.drone.heading()) / 5) * 5;
    if (a !== gos.a) { gos.a = a; e.children[1].style.transform = 'rotate(' + a + 'deg)'; }
    if (V !== gos.v) { gos.v = V; e.lastChild.firstChild.textContent = V; e.classList.toggle('sert', V >= 29); }
  }

  /* ---------- seçim penceresi ---------- */
  const SIM = {
    gorev: '<path d="M6 21V4h11l-2.500 3.700L17 11.500H6"/>',
    acik: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400"/>',
    parcali: '<path d="M8.500 6.500a3.500 3.500 0 0 1 6.300 1.600M8 3v1M3.800 5.200l.8.700M2.500 9.500h1.200"/><path d="M8 19h9a3.800 3.800 0 0 0 .5-7.600A5.200 5.200 0 0 0 7.600 12 3.500 3.500 0 0 0 8 19z"/>',
    kapali: '<path d="M7 18h10a4 4 0 0 0 .5-8A5.600 5.600 0 0 0 6.700 10.600 3.700 3.700 0 0 0 7 18z"/>',
    sisli: '<path d="M4 8h12M8 12h12M4 16h9M16 16h4"/>',
    yagmurlu: '<path d="M7 14h10a3.700 3.700 0 0 0 .4-7.400A5.300 5.300 0 0 0 7 7.200 3.400 3.400 0 0 0 7 14z"/><path d="M8.500 17l-1 3M12.500 17l-1 3M16.500 17l-1 3"/>',
    firtinali: '<path d="M7 13h10a3.700 3.700 0 0 0 .4-7.400A5.300 5.300 0 0 0 7 6.200 3.400 3.400 0 0 0 7 13z"/><path d="M13 11l-3.500 5h4L11 21"/>',
    karli: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>',
    tipi: '<path d="M3 8h11a2.600 2.600 0 1 0-2.500-3.400M3 12h16a2.600 2.600 0 1 1-2.400 3.600M3 16h8"/><path d="M6 20h.01M11 20h.01M16 20h.01"/>',
    degisken: '<path d="M4 10a8 8 0 0 1 14-4l2 2M20 4v4h-4M20 14a8 8 0 0 1-14 4l-2-2M4 20v-4h4"/>',
  };
  const SAATLER = [['gorev', 'Otomatik'], ['sabah', 'Sabah'], ['ogle', 'Öğle'], ['aksam', 'Akşam'], ['gece', 'Gece']];
  const RUZ = [['gorev', 'Havaya göre'], ['yok', 'Yok'], ['hafif', 'Hafif'], ['sert', 'Sert'], ['coksert', 'Çok sert']];
  let pen = null;
  const ozet = () => {
    const s = UG.settings.hava, p = [];
    if (TUR[s.tur]) p.push(TUR[s.tur].ad);
    for (const [l, k, ek] of [[SAATLER, s.saat, ''], [RUZ, p.length && ATMO[s.saat] ? 'gorev' : s.ruzgar, ' rüzgâr']]) for (const q of l) if (q[0] === k && k !== 'gorev') p.push(k === 'yok' ? 'rüzgârsız' : q[1].toLocaleLowerCase('tr') + ek);
    const t = p[0];                                          // düğmede yalnız ilki: ötekiler kartta ve pencerede yazılı
    return t ? t[0].toLocaleUpperCase('tr') + t.slice(1) : 'Otomatik';
  };
  // seçilen havanın kısa bilgisi: görüş, rüzgâr, sıcaklık
  const bilgi = () => {
    const g = UG.game, s = UG.settings.hava, a = g.world.atmo, R = D.ruz, o = [];
    if (s.tur === 'degisken') return 'Açık başlar; uçarken bulut toplanır, yağmur ve fırtına gelir geçer.';
    if (!TUR[s.tur] && !ATMO[s.saat] && !R) return 'Her görev kendi havasıyla uçulur.';
    if (D.tur) { const m = 1.73 / a.dens; o.push(m > 1900 ? 'Görüş açık' : 'Görüş ' + (m >= 950 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 50) * 50 + ' m')); }
    o.push(R ? 'rüzgâr ' + Math.round(R.hiz * 3.6) + ' km/sa' : 'rüzgârsız');
    if (D.tur || ATMO[s.saat]) o.push(D.isi + ' °C');
    const t = o.join(', ');
    return t[0].toLocaleUpperCase('tr') + t.slice(1);
  };
  function pencere() {
    const P = UG.ui.pencere({ id: 'havaSec', baslik: 'Hava' }), kur = (el, ad, liste, cls) => {
      const kutu = document.createElement('div'); kutu.className = cls; kutu.setAttribute('role', 'group'); kutu.setAttribute('aria-label', ad);
      for (const [k, t, sv] of liste) {
        const b = document.createElement('button'); b.dataset.k = k; b.innerHTML = sv ? '<svg viewBox="0 0 24 24" aria-hidden="true">' + sv + '</svg><span></span>' : '<span></span>'; b.lastChild.textContent = t;
        b.addEventListener('click', () => { UG.settings.hava = Object.assign({}, UG.settings.hava, { [el]: k }); UG.ui._save(); uygula(); });
        kutu.appendChild(b);
      }
      return kutu;
    };
    const satir = (ad, k) => { const d = document.createElement('div'); d.className = 'set'; if (ad) { const l = document.createElement('div'); l.className = 'lb'; l.textContent = ad; d.appendChild(l); } d.appendChild(k); P.govde.appendChild(d); return d; };
    const T0 = [['gorev', 'Otomatik', SIM.gorev]]; for (const k in TUR) T0.push([k, TUR[k].ad, SIM[k]]);
    const kt = kur('tur', 'Hava', T0, 'hv'), ks = kur('saat', 'Saat', SAATLER, 'seg'), kr = kur('ruzgar', 'Rüzgâr', RUZ, 'seg');
    const not = document.createElement('small'); satir('', kt).appendChild(not); satir('Saat', ks).classList.add('yan'); satir('Rüzgâr', kr).classList.add('yan');
    const yaz = () => {
      const s = UG.settings.hava;
      for (const [k, v] of [[kt, s.tur], [ks, s.saat], [kr, s.ruzgar]]) for (const b of k.children) b.setAttribute('aria-pressed', b.dataset.k === v ? 'true' : 'false');
      not.textContent = bilgi();
    };
    const uygula = () => { const g = UG.game; if (g.state === 'menu' && !g.hangarOn && g.mission) { g.world.setAtmosphere(g.mission.atmo); kesik = true; } UG.ui._card(); yaz(); };
    return { ac() { yaz(); P.ac(); } };
  }

  /* ---------- her kare ---------- */
  function kare(dt) {
    const g = UG.game, w = g.world, t = w.thermal;
    YZ.uIslak.value = t ? 0 : D.islak; YZ.uKar.value = t ? 0 : D.ortu; YZ.uYag.value = D.yagmur; YZ.uZmn.value = w.time % 1000;
    if (g.state === 'menu') ruzgarEs(dt);
    ruzgarGoster(dt, w);
    yagisGoster(dt, w);
    simsek(dt, w);
    mercek(dt);
    perde(dt);
    sesler(dt);
  }

  UG.ekle({
    ad: 'hava',
    kur() { UG.ui.kartSecim({ id: 'secHava', ad: 'Hava', deger: ozet, tikla() { (pen = pen || pencere()).ac(); }, gorunur: (m) => !m.hava }); },
    baslat() { rt = st = 0; siper = siperH = 1; kesik = true; cak.t = 9; cak.sonra = 5 + rs() * 6; cak.ses = 0; UG.game.fx.buz = 0; ruzgarEs(0); havaYogun(); },
    zaman(dt) { degis(dt); ruzgarEs(dt); havaYogun(); },
    fizik: silkele,
    hud() { gosterge(); },
    kare,
    saha() { kesik = true; },
    menu: sesSus, duraklat: sesSus,
  });
})();
