/* HİSAR UÇAN GÖZ — atölye: araç seçme, parçalardan araç toplama, deney tezgâhı ve rüzgâr tüneli
   Ekrandaki bütün sayılar fizik.js'ten gelir (kur, tezgah, duzUcus, egri): uçuşta ne oluyorsa burada da odur.
   Sahne ayrıdır: açıkken game.scene bu sahneyi gösterir, kapanınca dünya olduğu gibi geri gelir. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, F = UG.fizik, M = UG.models, P = UG.PARCALAR, G = 9.81, TAU = Math.PI * 2;
  const LISTE = { g: P.govde, m: P.motor, p: P.pervane, b: P.batarya, y: P.yuk }, ALAN = ['g', 'm', 'p', 'b', 'y'], EN_COK = 6;
  const TUR = [['g', 'Gövde'], ['m', 'Motor'], ['p', 'Pervane'], ['b', 'Batarya'], ['y', 'Yük'], ['kamera', 'Kamera'], ['renk', 'Renk']];
  const RENK = [[0x19d3c5, 'Turkuaz'], [0x4aa3ff, 'Mavi'], [0x8e7bff, 'Mor'], [0xff6fa5, 'Pembe'], [0xff5a4d, 'Kırmızı'], [0xffb547, 'Turuncu'], [0xe9d94a, 'Sarı'], [0x5fe0a6, 'Yeşil'], [0xe9f0f2, 'Beyaz'], [0x66727a, 'Gri']];
  const SEKME = [['arac', 'Araçlar'], ['topla', 'Topla'], ['deney', 'Deney'], ['tunel', 'Rüzgâr tüneli']];
  const $ = (id) => document.getElementById(id), say = (v, n) => v.toLocaleString('tr-TR', { minimumFractionDigits: n || 0, maximumFractionDigits: n || 0 });
  const el = (ad, sinif, metin, ust) => { const e = document.createElement(ad); if (sinif) e.className = sinif; if (metin != null) e.textContent = metin; if (ust) ust.appendChild(e); return e; };

  let g, ui, S = null;                                                               // oyun, menü, atölye sahnesi
  const A = {
    acik: false, yazT: 0, basCiz: false, sekme: 'arac', k: null, model: null, R: 0.2, orta: 0, alt: 0, kumanda: false,
    a: 0, aT: 0, el: 0.3, elT: 0.3, zoom: 1, zoomT: 1, bekle: 0, t: 0, kalk: 0, kalkT: 0, gir: 0, don: 0,
    gaz: 0, gazT: 0, bas: false, tus: 0, isi: 25, olcum: null, v: 0, aci: 0, oto: true, dur: 0, denge: null, egri: null,
    aciG: 0, w: 0, wEn: 1, vEn: 20, rest: 0.05, son: [0, 0, 0, 0, 0], tek: false, sesli: false,
    t0: null, tk: null, onceki: null, not: '', tur: 'g', W: 0, H: 0, bw: 0, bh: 0, dikey: false,
    od: new THREE.Vector3(), odT: new THREE.Vector3(),                               // kameranın baktığı yer (aracın merkezine göre)
  };

  /* ---------- özel araçlar: yalnız seçimler saklanır ---------- */
  const var_ = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const tarif = (o) => LISTE.g[o.g].ad + ' gövde, ' + LISTE.b[o.b].ad + ' batarya.';
  const tam = (o) => ({ ad: String(o.ad || 'Özel').slice(0, 16), acik: tarif(o), g: o.g, m: o.m, p: o.p, b: o.b, y: o.y, renk: Number.isFinite(o.renk) ? (o.renk >>> 0) & 0xffffff : RENK[0][0], kamera: U.clamp(+o.kamera || 0, 0, 60), bakis: U.clamp(+o.bakis || 82, 60, 110) });
  const ozeller = () => Object.keys(UG.ARACLAR).filter((i) => /^ozel[1-6]$/.test(i));
  function ozelYukle() {
    const L = U.store.load().araclar;
    if (Array.isArray(L)) for (const o of L) {
      try {
        if (!o || !/^ozel[1-6]$/.test(o.id) || !ALAN.every((t) => typeof o[t] === 'string' && var_(LISTE[t], o[t]))) continue;
        const k = F.kur(tam(o), o.id);
        if (k.olcu.oran > 0) UG.ARACLAR[o.id] = k;
      } catch (e) { /* bozuk kayıt atlanır */ }
    }
  }
  function ozelYaz() {
    U.store.load().araclar = ozeller().map((id) => { const k = UG.ARACLAR[id]; return Object.assign({ id, ad: k.ad, renk: k.renk, kamera: k.kamera, bakis: k.bakis }, k.secim); });
    U.store.save();
  }
  ozelYukle();

  /* ---------- sahne: dönen tabla, ışıklar, ayak ---------- */
  const TABLA = 0.4;                                                                 // tablanın yarıçapı (m); üstünde 10 cm'lik halkalar var
  function sahneKur() {
    const { std, lin, canvas, ctex, box, cyl } = M.yardim, sc = new THREE.Scene(), TON = '  #include <tonemapping_fragment>\n  #include <encodings_fragment>\n}';
    // fon: modelin arkasında yumuşak bir ışık, aşağıda zeminin rengi
    const bak = { value: new THREE.Vector3(0, 0, -1) };
    const fon = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { bak },
      vertexShader: 'varying vec3 vD;\nvoid main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vD; uniform vec3 bak;\nvoid main() {\n  vec3 d = normalize(vD);\n  float g = max(0.0, dot(d, bak));\n'
        + '  vec3 c = mix(vec3(0.008, 0.013, 0.015), vec3(0.016, 0.025, 0.029), smoothstep(-0.3, 0.6, d.y)) + vec3(0.052, 0.086, 0.098) * pow(g, 7.0);\n'
        + '  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.006;\n  gl_FragColor = vec4(c, 1.0);\n' + TON,
    }));
    fon.renderOrder = -2;
    sc.add(fon);
    // zemin: tablanın dibinde gölgeli, çevresinde aydınlık, uzakta fona karışır
    const zg = new THREE.RingGeometry(0.001, 2.6, 64, 26), zp = zg.attributes.position, zc = new Float32Array(zp.count * 4);
    for (let i = 0; i < zp.count; i++) { const r = Math.hypot(zp.getX(i), zp.getY(i)); zc.fill(0.25 + 0.75 * U.smoothstep(0.38, 0.62, r), i * 4, i * 4 + 3); zc[i * 4 + 3] = 1 - U.smoothstep(0.5, 1.9, r); }
    zg.setAttribute('color', new THREE.BufferAttribute(zc, 4));
    zg.rotateX(-Math.PI / 2);
    const zemin = new THREE.Mesh(zg, new THREE.MeshBasicMaterial({ color: lin(0x2b363a), vertexColors: true, transparent: true, depthWrite: false }));
    zemin.position.y = -0.034; zemin.renderOrder = -1;
    sc.add(zemin);
    // tabla: metal kenar, kauçuk üst; halkalar 10 cm aralıklı
    const pr = [[0.36, -0.034], [TABLA + 0.004, -0.034], [TABLA + 0.008, -0.03], [TABLA + 0.008, -0.006], [TABLA + 0.002, 0], [TABLA - 0.004, 0]].map((p) => new THREE.Vector2(p[0], p[1]));
    const kenar = new THREE.Mesh(new THREE.LatheGeometry(pr, 96), std({ color: lin(0x50595d), roughness: 0.42, metalness: 0.85 }));
    const N = 1024, cv = canvas(N, N), q = cv.getContext('2d'), px = N / 2 / TABLA;
    const rs = U.rng(7);
    q.fillStyle = '#20272a'; q.fillRect(0, 0, N, N);
    for (let i = 0; i < 14000; i++) { q.fillStyle = i & 1 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)'; q.fillRect(rs() * N, rs() * N, 1 + rs() * 1.5, 1 + rs() * 1.5); }
    q.translate(N / 2, N / 2);
    q.strokeStyle = 'rgba(190,224,222,0.26)'; q.lineWidth = 1.5;
    for (let r = 1; r < 4; r++) { q.beginPath(); q.arc(0, 0, r * 0.1 * px, 0, TAU); q.stroke(); }
    for (let i = 0; i < 72; i++) { const u = i % 6 ? 9 : 20; q.save(); q.rotate((i / 72) * TAU); q.beginPath(); q.moveTo(N / 2 - 14, 0); q.lineTo(N / 2 - 14 - u, 0); q.stroke(); q.restore(); }
    q.fillStyle = 'rgba(190,224,222,0.4)'; q.font = '600 17px "Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif'; q.textAlign = 'center';
    for (let k = 0; k < 4; k++) { q.save(); q.rotate((k * Math.PI) / 2 + 0.4); for (let r = 1; r < 4; r++) q.fillText(r * 10 + ' cm', 0, -r * 0.1 * px - 7); q.restore(); }
    const ust = new THREE.Mesh(new THREE.CircleGeometry(TABLA - 0.004, 96), std({ map: ctex(cv), roughness: 0.9, metalness: 0, envMapIntensity: 0.4 }));
    ust.rotation.x = -Math.PI / 2;
    for (const m of [kenar, ust]) { m.receiveShadow = true; sc.add(m); }
    // aracın yere yakın yumuşak gölgesi
    const gc = canvas(64, 64), gq = gc.getContext('2d'), gr = gq.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    gq.fillStyle = gr; gq.fillRect(0, 0, 64, 64);
    const golge = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ctex(gc), transparent: true, depthWrite: false }));
    golge.rotation.x = -Math.PI / 2; golge.position.y = 0.0006;
    sc.add(golge);
    // tezgâh ve tünelde aracı tutan ayak (1 birim boyunda; araca göre ölçeklenir)
    const ab = new U.Builder(0.04), ayak = new THREE.Group();
    cyl(ab, null, 0.1, 0.012, 32, 0, 0.006, 0, 0x6b757a); cyl(ab, null, 0.03, 0.03, 20, 0, 0.026, 0, 0x353c40);
    const taban = ab.mesh(std({ vertexColors: true, roughness: 0.35, metalness: 0.85 }));
    const direk = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 1, 16), taban.material);
    direk.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(direk.geometry.attributes.position.count * 3).fill(0.42), 3));
    const kb = new U.Builder(0.04);
    box(kb, null, 0.07, 0.014, 0.09, 0, -0.007, 0, 0x4b5459); cyl(kb, null, 0.02, 0.05, 16, 0, -0.022, 0, 0x2b3134, 'x');
    const kiskac = kb.mesh(taban.material);
    for (const m of [taban, direk, kiskac]) { m.castShadow = m.receiveShadow = true; }
    ayak.add(taban, direk);
    sc.add(ayak);
    const arac = new THREE.Group();                                                  // kökeni aracın merkezi: yatış bunun çevresinde
    arac.add(kiskac);
    sc.add(arac);
    // ışıklar kamerayla döner: araç her yandan aynı güzellikte görünür
    const isik = new THREE.Group(), ana = new THREE.DirectionalLight(0xfff0dd, 2.3), yan = new THREE.DirectionalLight(0x9fe6ff, 1.5), arka = new THREE.DirectionalLight(0xffe2c0, 1.1);
    ana.position.set(-1.2, 2.3, 1.5); yan.position.set(2.2, 0.9, -1.8); arka.position.set(-2.0, 1.1, -1.9);
    ana.castShadow = true; ana.shadow.mapSize.set(1024, 1024); ana.shadow.radius = 3; ana.shadow.bias = -0.0002; ana.shadow.normalBias = 0.0015;
    isik.add(ana, yan, arka);
    sc.add(isik, new THREE.HemisphereLight(0xcfe6ee, 0x20282b, 0.45));
    // yansımalar: üstte geniş, yanlarda dar ışık kutuları olan karanlık bir oda
    const oda = new THREE.Scene(), kutu = (w, h, x, y, z, r, gg, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.material.color.setRGB(r, gg, b); m.position.set(x, y, z); m.lookAt(0, 0, 0); oda.add(m); };
    const duvar = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide })); duvar.material.color.setRGB(0.07, 0.09, 0.1); oda.add(duvar);
    kutu(7, 4.5, 0, 7, 0, 5.5, 5.8, 6); kutu(1.3, 6, -7, 2, 3.5, 5, 7, 7.8); kutu(1.3, 6, 7, 2, -2.5, 7.5, 6.6, 5.4); kutu(6, 1.6, 2, 1.6, 8, 2, 2, 2.1); kutu(1.3, 6, -3, 2, -7.5, 4.5, 5.4, 6);
    const cevre = UG.anaDunya.pmrem.fromScene(oda, 0.02);
    sc.environment = cevre.texture;
    oda.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    S = { sc, bak, golge, ayak, direk, kiskac, arac, isik, ana, post: null, cizgi: cizgiKur(sc) };
    UG.renderer.shadowMap.enabled = true;
  }

  function modelAl() { if (A.model && A.model.userData.hazir) S.arac.remove(A.model); else if (A.model) F.birak(A.model); A.model = null; }
  // tablaya bir model koyar; öncekini bellekten atar. k: araç kaydı ya da 'kumanda' (keşif dronu ve kumanda bir kez kurulur)
  function modelKoy(k, yumusak) {
    modelAl();
    const ad = k === 'kumanda' ? k : k.f && M.fpv ? '' : 'kesif', m = ad ? S[ad] || (S[ad] = ad === 'kesif' ? M.drone() : M.controller()) : M.fpv(k);
    if (ad) m.userData.hazir = true;
    const kati = [];
    m.traverse((o) => { if (o.isMesh && (o.castShadow = o.receiveShadow = !(o.material.transparent && !o.material.depthWrite))) kati.push(o); });
    A.model = m;
    A.kumanda = k === 'kumanda';
    S.arac.add(m);
    S.arac.rotation.set(0, 0, 0); S.arac.updateMatrixWorld(true);
    A.rest = A.kumanda ? 0.075 : k.f && M.fpv ? k.f.rest : M.REST;
    A.R = A.kumanda ? 0.17 : k.f && M.fpv ? k.f.yaricap + k.f.D * 0.08 : 0.31;
    // karnın en alt noktası: ayak oraya kadar uzanır
    const ray = new THREE.Raycaster(S.arac.localToWorld(new THREE.Vector3(0, -1, 0)), new THREE.Vector3(0, 1, 0)), v = A.kumanda ? [] : ray.intersectObjects(kati, false);
    A.alt = v.length ? v[0].point.y - S.arac.position.y : -A.rest;
    if (A.kumanda) m.rotation.x = -0.72;
    const c = S.ana.shadow.camera, r = A.R * 1.7;
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 1.6; c.far = 4.6;
    c.updateProjectionMatrix();
    S.golge.scale.setScalar(A.R * 2.1);
    S.ayak.scale.setScalar(A.R * 1.5); S.kiskac.scale.setScalar(A.R * 1.5);
    A.gir = yumusak ? 1 : 0;
    g.fx.cut = true;
  }

  /* ---------- hava çizgileri ----------
     Akış alanı: serbest rüzgâr + gövdenin yana ittiği hava (küre çiftleri) + pervanelerin aşağı üflediği hava.
     Çizgiler bu alanda adım adım yürütülür; hepsi tek ağdır (tek çizim çağrısı). Parıltılar o noktadaki hızla akar. */
  const NC = 66, NN = 46, kure = [], pal = [], _o = [0, 0, 0];
  function cizgiKur(sc) {
    const n = NC * NN * 2, geo = new THREE.BufferGeometry(), ix = new Uint16Array(NC * (NN - 1) * 6);
    for (const [ad, k] of [['position', 3], ['yon', 3], ['bilgi', 4]]) geo.setAttribute(ad, new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0, t = 0; i < NC; i++) for (let j = 0; j < NN - 1; j++) { const a = (i * NN + j) * 2; ix.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], t); t += 6; }
    geo.setIndex(new THREE.BufferAttribute(ix, 1));
    const lin = M.yardim.lin, u = { uT: { value: 0 }, uEn: { value: 0.001 }, uGuc: { value: 0 }, uSik: { value: 3 }, cY: { value: lin(0xffa53a) }, cO: { value: lin(0x9fb9bb) }, cH: { value: lin(0x2ff0e0) } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      // bilgi: x kenar (−1/1), y o noktaya varış süresi, z hız / serbest hız, w sönme
      vertexShader: 'attribute vec3 yon; attribute vec4 bilgi; uniform float uEn; varying vec4 vB;\nvoid main() {\n  vec4 v = modelViewMatrix * vec4(position, 1.0); vec3 t = (modelViewMatrix * vec4(yon, 0.0)).xyz;\n'
        + '  vec2 d = t.xy * -v.z + v.xy * t.z;\n  v.xy += normalize(vec2(-d.y, d.x) + 1e-6) * bilgi.x * uEn * -v.z;\n  vB = bilgi;\n  gl_Position = projectionMatrix * v;\n}',
      fragmentShader: 'varying vec4 vB; uniform float uT; uniform float uGuc; uniform float uSik; uniform vec3 cY; uniform vec3 cO; uniform vec3 cH;\nvoid main() {\n'
        + '  float d = fract(vB.y * uSik - uT), iz = d * d * smoothstep(1.0, 0.9, d);\n  float a = vB.w * uGuc * (0.3 + 0.7 * iz) * (1.0 - vB.x * vB.x * 0.6);\n'
        + '  vec3 c = vB.z < 1.0 ? mix(cO, cY, clamp((0.96 - vB.z) * 2.4, 0.0, 1.0)) : mix(cO, cH, clamp((vB.z - 1.02) * 3.0, 0.0, 1.0));\n'
        + '  gl_FragColor = vec4(c * (0.8 + 0.9 * iz), a);\n  #include <tonemapping_fragment>\n  #include <encodings_fragment>\n}',
    }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 5;
    sc.add(m);
    return m;
  }
  // (x, y, z) noktasındaki havanın hızı → _o; U0: serbest rüzgâr (+z), yer: tablanın yüksekliği hesaba katılsın mı
  function akis(x, y, z, U0, yer) {
    let u = 0, v = 0, w = U0;
    if (U0 > 0) for (const s of kure) {
      const dx = x - s[0], dy = y - s[1], dz = z - s[2], r = Math.max(s[3], Math.sqrt(dx * dx + dy * dy + dz * dz)), k = s[3] / r, q = (-1.5 * k * k * k * U0 * dz) / (r * r);
      u += q * dx; v += q * dy; w += q * dz + 0.5 * k * k * k * U0;
      if (dz > 0) { const e = (dx * dx + dy * dy) / (s[3] * s[3]); if (e < 6) w -= U0 * 0.5 * Math.exp(-e * 0.9) * (1 - Math.exp(-dz / s[3])) * Math.exp(-dz / (s[3] * 9)); }   // arkadaki durgun iz
    }
    for (const p of pal) {                                                            // p: [x,y,z, eksen y,z, yarıçap, üfleme, iz yönü y,z]
      const dx = x - p[0], dy = y - p[1], dz = z - p[2], s = dy * p[7] + dz * p[8], ry = dy - s * p[7], rz = dz - s * p[8], ro = Math.sqrt(dx * dx + ry * ry + rz * rz), R = p[5], kk = Math.sqrt(s * s + R * R);
      const boru = R / Math.sqrt(1 + Math.max(-0.96, s / kk)), kn = 1 - U.smoothstep(0.8, s > 0 ? 1.2 : 1.6, ro / boru);   // hava borusu: üstte geniş, altta daralır
      if (kn <= 0) continue;
      let h = p[6] * (1 + s / kk) * kn * (s > 0 ? Math.exp(-s / (R * 16)) : 1);
      const e = (-0.5 * p[6] * kn * R * R) / (kk * kk * kk);                          // daralırken ortaya toplanır
      u += e * dx; v += e * ry; w += e * rz;
      if (yer) {                                                                      // tablaya çarpan hava yana yayılır
        const H = 0.55 * R, y0 = Math.exp(-Math.max(0, y) / H), d = Math.max(0.2 * R, Math.hypot(dx, dz)), yay = (0.5 * Math.min(d, (R * R) / d) * h * y0) / H;
        u += (dx / d) * yay; w += (dz / d) * yay; h *= 1 - y0;
      }
      v -= p[3] * h; w -= p[4] * h;
    }
    _o[0] = u; _o[1] = v; _o[2] = w;
    return Math.sqrt(u * u + v * v + w * w);
  }
  function cizgiHesap() {
    const f = A.k.f, geo = S.cizgi.geometry, ap = geo.attributes.position.array, ay = geo.attributes.yon.array, ab = geo.attributes.bilgi.array;
    const tn = A.sekme === 'tunel', R = A.R, Y = S.arac.position.y, th = tn ? A.aci : 0, c = Math.cos(th), s = Math.sin(th), U0 = tn ? Math.max(0.5, A.v) : 0;
    const go = LISTE.g[A.k.secim.g].hacim, yP = (A.model.userData.props[0] || { position: { y: 0.02 } }).position.y;
    const Tm = tn ? (A.denge ? A.denge.itki / 4 : 1) : f.kT * A.w * A.w, a = Math.max(1e-4, Tm) / (2 * 1.225 * f.disk), yn = (U0 * c) * (U0 * c), vi = Math.sqrt((Math.sqrt(yn * yn + 4 * a * a) - yn) / 2);
    kure.length = pal.length = 0;
    const kr = Math.max(go[0], go[1]) * 0.72, bas = go[2] * 0.36;
    for (const z of [-bas, 0, bas]) kure.push([0, Y + z * s + 0.012 * c, z * c - 0.012 * s, kr]);
    if (A.k.yuk) kure.push([0, Y + (A.k.yuk.tur === 'kargo' ? -0.6 : 1) * kr * 1.5 * c - bas * 0.8 * s, -bas * 0.8 * c, kr * 0.8]);
    for (let i = 0; i < 4; i++) {
      const x = (i === 1 || i === 2 ? 1 : -1) * f.a, z = (i < 2 ? -1 : 1) * f.b, py = Y + yP * c + z * s, pz = z * c - yP * s, gy = -c * vi * 1.6, gz = U0 + s * vi * 1.6, gl = Math.hypot(gy, gz) || 1;
      pal.push([x, py, pz, c, -s, f.D / 2, vi, gy / gl, gz / gl]);
      kure.push([x, py - 0.02, pz, 0.012 + f.D * 0.03]);
    }
    const nx = 11, L = tn ? R * 5.4 : R * 3.6 + Y, ds = L / (NN - 1), ref = tn ? U0 : Math.max(0.5, vi * 2);
    for (let i = 0; i < NC; i++) {
      let x, y, z, guc = 1;
      if (tn) {                                                                       // önden gelen çizgi demeti
        const ix = i % nx, iy = (i / nx) | 0;
        const kx = (ix + (iy & 1) * 0.5 - 0.25) / (nx - 1) - 0.5;
        x = kx * (1.1 + 5.2 * kx * kx) * R; y = Y + (iy / (NC / nx - 1) - 0.42) * 1.5 * R; z = -2.5 * R;
        guc = 1 - 0.6 * U.clamp(Math.hypot(x, (y - Y) * 1.25) / (1.4 * R), 0, 1);
      } else {                                                                        // pervanelerin üstünden emilen hava
        const an = i * 2.39996, r = 1.3 * R * Math.sqrt((i + 0.5) / NC);
        x = Math.cos(an) * r; z = Math.sin(an) * r; y = Y + yP + f.D * (0.8 + 0.07 * (i % 5));
      }
      let tau = (i * 0.618) % 1;
      for (let j = 0; j < NN; j++) {
        const h = Math.max(ref * 0.04, akis(x, y, z, U0, !tn)), q = (i * NN + j) * 2, dx = _o[0] / h, dy = _o[1] / h, dz = _o[2] / h, k = j / (NN - 1);
        let w = guc * U.smoothstep(0, 0.12, k) * (1 - U.smoothstep(0.62, 1, k));
        if (!tn) w *= U.smoothstep(0.03, 0.3, h / ref) * (1 - U.smoothstep(TABLA * 0.7, TABLA, Math.hypot(x, z)));
        for (let e = 0; e < 2; e++) {
          const v = (q + e) * 3, b = (q + e) * 4;
          ap[v] = x; ap[v + 1] = y; ap[v + 2] = z; ay[v] = dx; ay[v + 1] = dy; ay[v + 2] = dz;
          ab[b] = e ? 1 : -1; ab[b + 1] = tau; ab[b + 2] = tn ? h / ref : 1.02 + (0.33 * h) / ref; ab[b + 3] = w;
        }
        const h2 = Math.max(ref * 0.04, akis(x + dx * ds * 0.5, y + dy * ds * 0.5, z + dz * ds * 0.5, U0, !tn));
        x += (_o[0] / h2) * ds; y += (_o[1] / h2) * ds; z += (_o[2] / h2) * ds;
        for (const o of kure) {                                                       // gövdenin içinden geçmesin
          const ex = x - o[0], ey = y - o[1], ez = z - o[2], d = Math.sqrt(ex * ex + ey * ey + ez * ez);
          if (d < o[3] && d > 1e-6) { const m = o[3] / d; x = o[0] + ex * m; y = o[1] + ey * m; z = o[2] + ez * m; }
        }
        if (!tn && y < 0.006) y = 0.006;
        tau += (ds / R) * (ref / h2);
      }
    }
    for (const n of ['position', 'yon', 'bilgi']) geo.attributes[n].needsUpdate = true;
  }

  /* ---------- her kare: kamera, motorlar, hava, ses ---------- */
  const sahte = { arac: null, fiz: { w: [0, 0, 0, 0], titre: 0, gaz: 0 }, tel: { rpm: 0 } };   // ses için: tezgâhtaki aracın durumu
  const DOLU = 0.9;                                                                  // denemeler bu dolulukta bataryayla yapılır
  function sesVer(guc, hiz) {
    if (guc > 0) {
      sahte.arac = A.k; sahte.fiz.w.fill(A.w); sahte.fiz.gaz = A.gaz; sahte.tel.rpm = (A.w * 60) / TAU;
      g.sound.motor(A.w / (A.wEn || 1), hiz, guc, sahte);
      A.sesli = true;
    } else if (A.sesli) { g.sound.motor(0, 0, false); A.sesli = false; }
  }
  // panelin kapatmadığı bölge: model hep onun ortasında durur
  function alanOlc() {
    const c = UG.renderer.domElement.getBoundingClientRect(), p = $('atPanel').getBoundingClientRect(), yatay = c.width > c.height;
    A.W = c.width; A.H = c.height;
    A.bw = yatay ? Math.max(80, p.left - c.left) : c.width; A.bh = yatay ? c.height : Math.max(80, p.top - c.top);
    A.dikey = !yatay;
  }
  function surucu(dt) {
    const c = g.camera, tn = A.sekme === 'tunel', dn = A.sekme === 'deney', fov = 28, so = S.cizgi.material.uniforms;
    A.t += dt;
    // görüntü işleme açılıp kapandıysa malzemeler yeniden derlenir
    if (S.post !== UG.post.on) { if (S.post !== null) S.sc.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); S.post = UG.post.on; }
    UG.renderer.toneMappingExposure = 1;
    // kamera
    if (A.bekle > 0) A.bekle -= dt; else if (!tn && !dn) A.aT += dt * 0.2;
    A.a += (A.aT - A.a) * U.damp(0.16, dt); A.el += (A.elT - A.el) * U.damp(0.16, dt); A.zoom += (A.zoomT - A.zoom) * U.damp(0.12, dt); A.od.lerp(A.odT, U.damp(0.14, dt));
    A.kalk += (A.kalkT - A.kalk) * U.damp(0.2, dt); A.gir *= Math.exp(-dt / 0.11);
    const Y = A.rest + A.kalk * A.R * 0.95 + A.gir * 0.02, tg = Math.tan((fov * U.DEG) / 2), dar = (Math.min(A.bw, A.bh * 1.12) / A.H) * tg;
    const r = ((A.R * (dn ? 1.42 : tn ? 1.3 : 1.12)) / Math.sin(Math.atan(dar))) * A.zoom, hy = dn ? Y * 0.72 : Y + (A.kumanda ? 0 : 0.01), ce = Math.cos(A.el), se = Math.sin(A.el), sa = Math.sin(A.a), ca = Math.cos(A.a);
    c.near = 0.02; c.far = 30; c.fov = g.fov = fov; c.aspect = A.W / A.H;
    c.setViewOffset(A.W, A.H, (A.W - A.bw) / 2, (A.H - A.bh) / 2 - (A.dikey ? 14 : 8), A.W, A.H);
    c.position.set(A.od.x + sa * ce * r, Math.max(0.012, hy + A.od.y + se * r), A.od.z + ca * ce * r);
    c.up.set(0, 1, 0); c.lookAt(A.od.x, hy + A.od.y, A.od.z); c.updateMatrixWorld();
    S.isik.rotation.y = A.a; S.bak.value.set(-sa * ce, -se * 0.6, -ca * ce).normalize();
    // deney tezgâhı: gaz parmakla verilir, bırakınca kesilir
    if (A.tus > 0 && (A.tus -= dt) <= 0) A.bas = false;
    if (!A.bas) A.gazT = 0;
    A.gaz += (A.gazT - A.gaz) * U.damp(A.bas ? 0.09 : 0.17, dt);
    if (A.gaz < 0.003 && !A.bas) A.gaz = 0;
    let wT = 0;
    if (A.k.f) {
      const o = F.tezgah(A.k, dn ? A.gaz : 0, DOLU);
      A.isi += (o.isi - A.isi) * (1 - Math.exp(-dt / o.tau));
      if (dn) { wT = o.w; if (A.bas) A.olcum = o; }
      if (tn) wT = A.denge.w;
    }
    A.w += (wT - A.w) * U.damp(dn ? 0.02 : 0.2, dt);
    if (A.w < 2 && !wT) A.w = 0;
    // aracın duruşu
    A.aciG += ((tn ? A.aci : 0) - A.aciG) * U.damp(0.14, dt);
    const sars = dn ? Math.pow(A.w / A.wEn, 3) : tn ? 1.6 * Math.pow(A.v / A.vEn, 2) : 0;                                         // tam gazda ve hızlı havada titrer
    S.arac.position.set(Math.sin(A.t * 171) * sars * 0.0005, Y, Math.sin(A.t * 137) * sars * 0.0004);
    S.arac.rotation.set(-A.aciG + Math.sin(A.t * 43) * sars * 0.0022, 0, Math.sin(A.t * 57) * sars * 0.0026);
    S.kiskac.position.y = A.alt; S.kiskac.visible = S.ayak.visible = A.kalk > 0.02 || A.kumanda;
    S.direk.scale.y = Math.max(0.01, (Y + A.alt - 0.012) / S.ayak.scale.y); S.direk.position.y = S.direk.scale.y / 2;
    S.golge.material.opacity = 0.75 * (1 - 0.72 * A.kalk);
    const ud = A.model.userData;
    if (A.kumanda) ud.setSticks(Math.sin(A.t * 0.9) * 0.45, Math.sin(A.t * 0.6) * 0.4, Math.sin(A.t * 1.3 + 1) * 0.5, Math.sin(A.t * 0.8 + 2) * 0.5);
    else {
      A.don += dt * Math.min(A.w, 70);
      for (const p of ud.props) p.rotation.y = 0.5 + A.don * p.userData.dir;
      ud.spinFx(A.w / (A.wEn || 1));
      if (!A.k.f) ud.setGimbal(-0.4 + Math.sin(A.t * 0.7) * 0.5);
    }
    // hava çizgileri: değer değiştikçe yeniden hesaplanır
    const gorun = (tn || (dn && A.w > 30)) && A.kalk > 0.5;
    so.uGuc.value += ((gorun ? (tn ? 0.85 : 0.6 * U.smoothstep(30, 0.6 * (A.wEn || 1), A.w)) : 0) - so.uGuc.value) * U.damp(0.18, dt);
    S.cizgi.visible = so.uGuc.value > 0.01;
    if (S.cizgi.visible) {
      const h = A.son, y = [A.v, A.aciG * 40, A.w * 0.02, Y * 300, tn ? 1 : 0];
      if (gorun && (h.k !== A.k || y.some((x, i) => Math.abs(x - h[i]) > 0.05)) && (A.tek = !A.tek)) { for (let i = 0; i < 5; i++) h[i] = y[i]; h.k = A.k; cizgiHesap(); }
      so.uEn.value = (2.2 / A.H) * tg;
      so.uSik.value = 1.1; so.uT.value = (so.uT.value + dt * (tn ? 0.9 + 0.055 * A.v : 1.1 + (2.6 * A.w) / (A.wEn || 1))) % 1000;
    }
    // ses: tezgâhta gazla; tünelde yalnız değer değişirken ve hemen ardından
    if (A.dur > 0) A.dur -= dt;
    sesVer(dn ? (A.w > 30 ? 0.8 : 0) : tn && A.dur > 0 ? 0.6 * Math.min(1, A.dur) : 0, tn ? A.v : 0);
    canli();
  }
  // kamerayı istenen yöne en kısa yoldan döndürür
  const don = (a) => { A.aT = a + Math.round((A.aT - a) / TAU) * TAU; };
  // Topla'da seçilen parçaya yaklaşır; yon: kamera da dönsün mü
  function odakla(yon) {
    const t = A.tur, ud = A.model.userData, p0 = ud.props[0].position, v = A.odT, kargo = A.k.yuk && A.k.yuk.tur === 'kargo';
    const [a, e, z] = { m: [3.75, 0.16, 0.5], p: [3.75, 0.5, 0.62], b: [3.9, 0.55, 0.68], y: [3.7, kargo ? 0.1 : 0.25, 0.7], kamera: [-1.85, 0.14, 0.55] }[t] || [3.9, 0.32, 1];
    if (t === 'm' || t === 'p') v.set(p0.x, p0.y - (t === 'm' ? 0.012 : 0), p0.z);
    else if (t === 'kamera' && ud.head) { ud.head.getWorldPosition(v).sub(S.arac.position); v.multiplyScalar(0.8); } else if (t === 'b' || t === 'y') v.set(0, A.R * (kargo && t === 'y' ? -0.2 : 0.15), 0);
    else v.set(0, 0, 0);
    if (yon) { don(a); A.elT = e; A.zoomT = z; A.bekle = z < 1 ? 1e9 : 2; }
  }
  const cevir = (dx, dy) => { A.aT -= dx * 0.008; A.elT = U.clamp(A.elT + dy * 0.006, -0.12, 1.45); A.bekle = Math.max(A.bekle, 5); $('atIpucu').classList.add('gone'); };
  const yakinlas = (k) => { A.zoomT = U.clamp(A.zoomT * k, 0.4, 1.6); A.bekle = Math.max(A.bekle, 5); };

  /* ---------- çizimler ---------- */
  let RK = null;
  const FONT = '"Barlow Semi Condensed", "Barlow", "Arial Narrow", Arial, sans-serif';
  const adim = (en) => { const h = en / 3, u = Math.pow(10, Math.floor(Math.log10(h))), k = h / u; return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * u; };
  /* küçük çizgi grafik. o: {x, y (dizi), enX, enY, xT: [[değer, yazı]…], sol, nokta: [x, y], sonuk, isaret: [[x, y, yazı, kat]…]} */
  function grafik(cv, o) {
    const D = Math.min(3, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
    if (!RK) { const c = getComputedStyle(document.documentElement); RK = {}; for (const k of ['turq', 'ink', 'muted', 'line', 'panel']) RK[k] = c.getPropertyValue('--' + k).trim(); }
    const q = cv.getContext('2d'), sol = o.sol, sag = 9, ust = 9, alt = 18, gx = W - sol - sag, gy = H - ust - alt, X = (v) => sol + (v / o.enX) * gx, Y = (v) => ust + gy * (1 - v / o.enY);
    q.setTransform(D, 0, 0, D, 0, 0); q.clearRect(0, 0, W, H);
    q.font = '500 11.5px ' + FONT; q.lineWidth = 1; q.strokeStyle = RK.line; q.fillStyle = RK.muted;
    q.textAlign = 'right'; q.textBaseline = 'middle';
    for (let v = 0, a = adim(o.enY); v <= o.enY * 1.001; v += a) { const y = Math.round(Y(v)) + 0.5; q.beginPath(); q.moveTo(sol, y); q.lineTo(W - sag, y); q.stroke(); q.fillText(say(v, a % 1 ? 1 : 0), sol - 5, y); }
    q.textBaseline = 'alphabetic';
    for (const [v, t] of o.xT) { q.textAlign = v === 0 ? 'left' : v > o.enX * 0.93 ? 'right' : 'center'; q.fillText(t, X(v), H - 4); }
    q.beginPath();
    for (let i = 0; i < o.x.length; i++) q.lineTo(X(o.x[i]), Y(o.y[i]));
    q.strokeStyle = RK.turq; q.lineWidth = 2; q.lineJoin = q.lineCap = 'round'; q.stroke();
    q.lineTo(X(o.x[o.x.length - 1]), Y(0)); q.lineTo(X(o.x[0]), Y(0)); q.globalAlpha = 0.1; q.fillStyle = RK.turq; q.fill(); q.globalAlpha = 1;
    const nokta = (x, y, r, renk) => { q.beginPath(); q.arc(X(x), Y(y), r + 2, 0, TAU); q.fillStyle = RK.panel; q.fill(); q.beginPath(); q.arc(X(x), Y(y), r, 0, TAU); q.fillStyle = renk; q.fill(); };
    if (o.nokta) {
      const x = Math.round(X(o.nokta[0])) + 0.5;
      q.globalAlpha = o.sonuk ? 0.3 : 0.6; q.strokeStyle = RK.ink; q.lineWidth = 1; q.beginPath(); q.moveTo(x, ust); q.lineTo(x, ust + gy); q.stroke(); q.globalAlpha = 1;
    }
    for (const [x, y, ad, kat] of o.isaret || []) {
      const ust_ = kat < 9, yy = ust_ ? ust + 9 + kat * 16 : Y(y) + 4, xx = X(x) + (ust_ ? 5 : -9);
      if (ust_) { q.globalAlpha = 0.6; q.strokeStyle = RK.muted; q.lineWidth = 1; q.beginPath(); q.moveTo(Math.round(X(x)) + 0.5, Y(y)); q.lineTo(Math.round(X(x)) + 0.5, yy - 9); q.stroke(); q.globalAlpha = 1; }
      q.textAlign = ust_ ? 'left' : 'right'; q.lineWidth = 4; q.strokeStyle = RK.panel; q.strokeText(ad, xx, yy);
      q.fillStyle = RK.ink; q.fillText(ad, xx, yy);
      nokta(x, y, 3.2, RK.muted);
    }
    if (o.nokta) nokta(o.nokta[0], o.nokta[1], 5, o.sonuk ? RK.muted : RK.ink);
  }
  // aracın üstten görünüşü: kollar ve pervaneler gerçek oranlarıyla (boyları karekökle yaklaştırılmış)
  function simge(k) {
    const f = k.f, a = f ? f.a : 0.135, b = f ? f.b : 0.115, r = f ? f.D / 2 : 0.108, en = Math.max(a, b) + r, o = (13 + 21 * Math.sqrt(Math.min(1, en / 0.36))) / en, h = f ? LISTE.g[k.secim.g].hacim : [0.09, 0, 0.2];
    let s = '';
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s += '<path d="M0 0L' + (x * a * o).toFixed(1) + ' ' + (y * b * o).toFixed(1) + '"/><circle cx="' + (x * a * o).toFixed(1) + '" cy="' + (y * b * o).toFixed(1) + '" r="' + (r * o).toFixed(1) + '"' + (k.govde === 'cember' ? ' stroke-width="3.4"' : '') + '/>';
    return '<svg viewBox="-36 -36 72 72" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.2">' + s + '</g><rect x="' + (-h[0] * o * 0.6).toFixed(1) + '" y="' + (-h[2] * o * 0.5).toFixed(1) + '" width="' + (h[0] * o * 1.2).toFixed(1) + '" height="' + (h[2] * o).toFixed(1) + '" rx="3" fill="currentColor"/></svg>';
  }

  /* ---------- panel ---------- */
  UG.css(`
#atolye { position: absolute; inset: 0; z-index: 12; pointer-events: none; --p: min(45%, 440px); }
.at-ust { position: absolute; left: 0; top: 0; right: var(--p); display: flex; align-items: center; gap: 13px; padding: max(10px, var(--st)) 12px 0 max(14px, var(--sl)); }
.at-ust .ghost { pointer-events: auto; flex: none; height: 44px; }
.at-ust div { min-width: 0; text-shadow: 0 1px 4px rgba(0,0,0,.6); }
.at-ust h2 { margin: 0; font-family: var(--display); font-weight: 800; font-size: clamp(24px, 6.4vmin, 34px); line-height: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.at-ust small { display: block; margin-top: 3px; font-size: 13px; color: var(--ink); opacity: .82; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.at-ipucu { right: var(--p); bottom: max(12px, var(--sb)); }
.at-renk { position: absolute; left: max(16px, var(--sl)); bottom: max(14px, var(--sb)); display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--ink); text-shadow: 0 1px 3px rgba(0,0,0,.8); }
.at-renk i { width: 84px; height: 4px; border-radius: 2px; background: linear-gradient(90deg, #ffa53a, #9fb9bb 45%, #2ff0e0); }
.at-panel { position: absolute; right: 0; top: 0; bottom: 0; width: var(--p); pointer-events: auto; display: flex; flex-direction: column; gap: 8px; background: var(--panel); border-left: 1px solid var(--line); padding: max(8px, var(--st)) max(12px, var(--sr)) max(10px, var(--sb)) 12px; }
.at-sekme { flex: none; display: flex; padding: 3px; border-radius: 12px; background: var(--night); }
.at-sekme button { flex: 1 1 auto; height: 44px; padding: 0 6px; border-radius: 9px; font-weight: 600; font-size: 14.5px; color: var(--muted); white-space: nowrap; }
.at-sekme button[aria-selected="true"] { background: var(--turq); color: #022623; }
.at-sayfa { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.at-kaydir { flex: 1; min-height: 0; padding-bottom: 10px; overflow-y: auto; -webkit-mask-image: linear-gradient(#000 calc(100% - 12px), transparent); mask-image: linear-gradient(#000 calc(100% - 12px), transparent); touch-action: pan-y; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
.at-serit { flex: none; display: flex; gap: 6px; margin: 0 -12px; padding: 0 12px; overflow-x: auto; touch-action: pan-x; overscroll-behavior: contain; scrollbar-width: none; }
.at-serit::-webkit-scrollbar { display: none; }
.at-serit > button { flex: none; border: 1px solid var(--line); border-radius: 12px; background: var(--panel-2); }
.at-serit > button[aria-pressed="true"] { border-color: var(--turq); box-shadow: inset 0 0 0 1px var(--turq); }
.at-arac { width: 88px; padding: 5px 4px 6px; color: var(--muted); text-align: center; }
.at-arac svg { width: 46px; height: 46px; display: block; margin: 0 auto; }
.at-arac b { display: block; font-weight: 600; font-size: 13px; line-height: 1.15; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.at-arac small { display: block; font-size: 11px; line-height: 1.2; color: var(--turq); white-space: nowrap; }
.at-arac[aria-pressed="true"] { color: var(--turq); }
.at-soz { margin: 0; font-size: 14px; line-height: 1.35; }
.at-olcu { display: grid; grid-template-columns: 88px 1fr 78px; align-items: center; gap: 10px; min-height: 25px; font-size: 13.5px; }
.at-olcu span { color: var(--muted); }
.at-olcu b { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.at-olcu div { position: relative; height: 8px; border-radius: 0 4px 4px 0; background: var(--panel-2); }
.at-olcu i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 0 4px 4px 0; background: var(--turq); transition: width .25s; }
.at-olcu u { position: absolute; top: -2px; bottom: -2px; width: 2px; margin-left: -1px; background: var(--muted); opacity: .55; }
.at-dip { display: block; margin-top: 3px; font-size: 12px; color: var(--muted); }
.at-alt { flex: none; display: flex; gap: 8px; }
.at-alt .primary { flex: 1; height: 46px; font-size: 21px; }
.at-alt .btn { flex: none; padding: 0 14px; }
.at-tur { min-width: 74px; max-width: 132px; min-height: 46px; padding: 5px 9px; text-align: left; }
.at-tur small { display: block; font-size: 11.5px; line-height: 1.2; color: var(--muted); }
.at-tur b { display: block; font-weight: 600; font-size: 13.5px; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.at-tur i { display: inline-block; width: 34px; height: 12px; margin-top: 3px; border-radius: 4px; }
.at-parca { width: 100%; min-height: 46px; display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 0 10px; text-align: left; padding: 5px 10px; border-radius: 10px; border: 1px solid transparent; }
.at-parca b { font-weight: 600; font-size: 14.5px; line-height: 1.2; }
.at-parca small { grid-column: 1; font-size: 12.5px; color: var(--muted); }
.at-parca em { grid-column: 2; grid-row: 1 / 3; font-style: normal; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; }
.at-parca[aria-pressed="true"] { background: var(--panel-2); border-color: var(--turq); }
.at-parca[aria-disabled="true"] { opacity: .5; }
.at-parca[aria-disabled="true"] small { color: var(--amber); }
.at-renkler { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; padding: 4px 2px; }
.at-renkler button { height: 46px; border-radius: 10px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
.at-renkler button[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--panel), 0 0 0 4px var(--ink); }
.at-say { flex: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px 8px; }
.at-say div { min-width: 0; }
.at-say small { display: block; font-size: 11.5px; line-height: 1.2; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.at-say b { font-weight: 600; font-size: 16.5px; line-height: 1.2; font-variant-numeric: tabular-nums; white-space: nowrap; }
.at-say b small { display: inline; font-size: 12px; font-weight: 500; }
.at-say em { display: block; min-height: 14px; font-style: normal; font-size: 12px; line-height: 14px; font-variant-numeric: tabular-nums; color: var(--muted); }
.at-say em.iyi { color: var(--ok); } .at-say em.kotu { color: var(--amber); }
.at-say.sonuk b { color: var(--muted); }
.at-uyari { flex: none; margin: 0; font-size: 13px; line-height: 1.3; color: var(--amber); }
.at-uyari:empty { display: none; }
.at-uyari.bilgi { color: var(--muted); }
.at-ad { flex: 1; min-width: 0; height: 46px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--line); background: var(--night); color: var(--ink); font: 600 16px var(--body); -webkit-user-select: text; user-select: text; }
.at-graf { flex: 1; min-height: 84px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.at-graf.tek { grid-template-columns: 1fr; }
.at-graf div { min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.at-graf small { flex: none; font-size: 12px; color: var(--muted); }
.at-graf canvas { flex: 1; min-height: 0; width: 100%; height: 0; display: block; touch-action: none; cursor: pointer; }
.at-kay { flex: none; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 10px; font-size: 14px; }
.at-kay > span { color: var(--muted); min-width: 62px; } .at-kay > b { min-width: 66px; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
.at-ray { position: relative; height: 46px; touch-action: none; cursor: pointer; border-radius: 10px; --d: 0; }
.at-ray:focus-visible { outline: 0; } .at-ray:focus-visible i { box-shadow: 0 0 0 3px var(--turq); }
.at-ray::before { content: ""; position: absolute; left: 15px; right: 15px; top: 19px; height: 8px; border-radius: 4px; background: linear-gradient(90deg, var(--turq) calc(var(--d) * 100%), var(--line) 0); }
.at-ray i { position: absolute; top: 8px; left: calc((100% - 30px) * var(--d)); width: 30px; height: 30px; border-radius: 50%; background: var(--ink); box-shadow: 0 1px 4px rgba(0,0,0,.5); }
.at-say.dar em { display: none; }
.at-say.deney { grid-template-columns: 1fr 1.34fr 1fr .94fr; }
.at-say.tunel { grid-template-columns: 1.05fr 1.15fr 1fr .85fr; }
.at-hiz { flex: none; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; }
.at-hiz .sec { min-height: 46px; padding: 5px 8px; }
.at-hiz .sec b { font-size: 13.5px; }
.at-son { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; }
.at-son .btn { flex: none; min-height: 44px; padding: 0 14px; }
@media (max-height: 480px) and (orientation: landscape) { .at-hiz, .at-dip { display: none; } .at-kay + .at-kay { margin-top: -6px; } }
@media (orientation: portrait) {
  #atolye { --p: 0px; --y: 54%; }
  .at-panel { left: 0; top: auto; width: auto; height: var(--y); border-left: 0; border-top: 1px solid var(--line); border-radius: 18px 18px 0 0; padding: 10px max(12px, var(--sr)) max(10px, var(--sb)) max(12px, var(--sl)); }
  .at-ipucu, .at-renk { bottom: calc(var(--y) + 10px); }
  .at-sayfa { gap: 10px; }
  .at-olcu { min-height: 34px; font-size: 14.5px; }
  .at-soz { margin-bottom: 4px; }
}
@media (orientation: portrait) and (max-height: 900px) { .at-hiz { display: none; } }
@media (orientation: portrait) and (max-height: 740px) { #atolye { --y: 60%; } .at-dip { display: none; } .at-kay + .at-kay { margin-top: -6px; } }
@media (orientation: landscape) and (max-width: 740px) { .at-sekme button { font-size: 13.5px; padding: 0 4px; } .at-say b { font-size: 15px; } .at-say b small { font-size: 10.5px; } .at-say small { font-size: 10.8px; } .at-say { gap: 5px 6px; } .at-olcu { grid-template-columns: 78px 1fr 72px; gap: 7px; } }
@media (min-height: 560px) and (orientation: landscape) {
  .at-panel { gap: 12px; padding-top: max(14px, var(--st)); padding-bottom: max(16px, var(--sb)); }
  .at-sayfa { gap: 12px; }
  .at-serit.sar { flex-wrap: wrap; overflow: visible; }
  .at-serit.sar .at-arac { width: calc(25% - 5px); }
  .at-graf:not(.tek) { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; }
  .at-graf.tek { max-height: 340px; }
  .at-olcu { min-height: 40px; font-size: 15px; }
  .at-soz { font-size: 15px; }
}`);

  const E = {};                                                                      // panelin sık güncellenen parçaları
  function panelKur() {
    const s = el('section');
    s.id = 'atolye'; s.hidden = true; s.setAttribute('aria-label', 'Atölye');
    s.innerHTML = '<header class="at-ust"><button class="ghost" id="atGeri"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Menü</button><div><h2 id="atAd"></h2><small id="atAlt"></small></div></header>'
      + '<small class="hg-hint at-ipucu" id="atIpucu">Döndürmek için sürükle</small><div class="at-renk" id="atRenk" hidden>yavaş<i></i>hızlı</div>'
      + '<aside class="at-panel" id="atPanel"><nav class="at-sekme" role="tablist"></nav></aside>';
    const pn = s.querySelector('.at-panel'), nav = s.querySelector('nav');
    for (const [id, ad] of SEKME) {
      const b = el('button', '', ad, nav);
      b.setAttribute('role', 'tab'); b.dataset.s = id;
      b.addEventListener('click', () => sekmeSec(id));
      E[id] = el('div', 'at-sayfa', null, pn); E[id].hidden = true;
    }
    E.nav = nav;
    $('hangar').parentNode.insertBefore(s, $('hangar'));
    $('atGeri').addEventListener('click', kapat);
    aracKur(); toplaKur(); deneyKur(); tunelKur();
    if (document.fonts && document.fonts.load) document.fonts.load('500 12px "Barlow Semi Condensed"').then(() => { A.ciz = true; }, () => 0);   // grafik yazıları
  }
  const sayi = (ust, ad) => { const d = el('div', '', null, ust); el('small', '', ad, d); return { b: el('b', '', '', d), em: el('em', '', '', d) }; };
  const yaz = (o, v, birim) => { const t = v + '|' + birim; if (o.t === t) return; o.t = t; o.b.textContent = v; if (birim) el('small', '', ' ' + birim, o.b); };
  // parmakla rahat kaydırıcı: rayın her yerinden tutulur (telefonun kendi kaydırıcısında topuzu tutturmak gerekir)
  function kaydirici(ust, ad, en, al, birak) {
    const d = el('div', 'at-kay', null, ust);
    el('span', '', ad, d);
    const r = el('div', 'at-ray', null, d), b = el('b', '', '', d);
    el('i', '', null, r);
    r.tabIndex = 0; r.setAttribute('role', 'slider'); r.setAttribute('aria-label', ad); r.setAttribute('aria-valuemin', 0);
    const o = { r, b, en, v: 0, tut: false, koy(v) { o.v = v; r.style.setProperty('--d', (U.clamp(v / o.en, 0, 1)).toFixed(4)); r.setAttribute('aria-valuenow', Math.round(v)); r.setAttribute('aria-valuemax', Math.round(o.en)); } };
    const oku = (e) => { const q = r.getBoundingClientRect(), v = U.clamp((e.clientX - q.left - 15) / (q.width - 30), 0, 1) * o.en; o.koy(v); al(v); };
    const son = () => { if (!o.tut) return; o.tut = false; if (birak) birak(); };
    r.addEventListener('pointerdown', (e) => { e.preventDefault(); o.tut = true; g.sound.unlock(); try { r.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ } r.focus({ preventScroll: true }); oku(e); });
    r.addEventListener('pointermove', (e) => { if (o.tut) oku(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) r.addEventListener(n, son);
    r.addEventListener('keydown', (e) => {
      const y = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -1e3, End: 1e3 }[e.code];
      if (!y) return;
      e.preventDefault(); e.stopPropagation();
      o.koy(U.clamp(o.v + (y * o.en) / 50, 0, o.en)); al(o.v, true); if (birak && ust !== E.deney) birak();
    });
    return o;
  }
  const ucButon = (ust) => { const b = el('button', 'primary', null, ust); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>Bununla uç'; b.addEventListener('click', uc); return b; };

  /* ---------- Araçlar ---------- */
  const OLCU = [['Ağırlık', (o) => o.kutle * 1000, 'g', 0], ['Uçuş süresi', (o) => o.sureKarma, 'dk', 0], ['Tepe hız', (o) => o.hiz, 'km/sa', 0], ['İtki / ağırlık', (o) => o.oran, 'kat', 1]];
  function aracKur() {
    const s = E.arac;
    E.serit = el('div', 'at-serit sar', null, s);
    const kay = el('div', 'at-kaydir', null, s);
    E.soz = el('p', 'at-soz', '', kay);
    E.olcu = OLCU.map(([ad]) => { const d = el('div', 'at-olcu', null, kay); el('span', '', ad, d); return { iz: el('div', '', null, d), b: el('b', '', '', d) }; });
    el('small', 'at-dip', 'İnce çizgiler öteki araçları gösterir.', kay);
    const alt = el('div', 'at-alt', null, s);
    E.kmd = el('button', 'btn', 'Kumandaya bak', alt); E.kmd.addEventListener('click', () => { modelKoy(A.kumanda ? A.k : 'kumanda', true); kumandaYaz(); });
    E.sil = el('button', 'btn danger', 'Sil', alt); E.sil.addEventListener('click', () => sil(UG.settings.arac));
    ucButon(alt);
  }
  function kumandaYaz() {
    E.kmd.textContent = A.kumanda ? 'Drona dön' : 'Kumandaya bak';
    A.kalkT = A.kumanda ? 0.75 : 0; A.elT = A.kumanda ? 0.42 : 0.3; A.zoomT = 1;
    if (A.kumanda) don(0.35);
    A.bekle = 4;
    baslik();
  }
  function aracCiz() {
    const id = UG.settings.arac, k = UG.ARACLAR[id];
    E.serit.textContent = '';
    for (const i of Object.keys(UG.ARACLAR)) {
      const v = UG.ARACLAR[i];
      if (!v.olcu) continue;
      const b = el('button', 'at-arac', null, E.serit);
      b.innerHTML = simge(v);
      el('b', '', v.ad, b);
      el('small', '', i === 'kesif' ? 'Yeni başlayana' : '', b);
      b.setAttribute('aria-pressed', i === id ? 'true' : 'false');
      b.addEventListener('click', () => { if (UG.settings.arac === i && !A.kumanda) return; secimYap(i); goster(true); aracCiz(); });
      if (i === id) E.secili = b;
    }
    E.soz.textContent = k.acik;
    const hep = Object.keys(UG.ARACLAR).map((i) => UG.ARACLAR[i]).filter((v) => v.olcu);
    OLCU.forEach(([, al, birim, n], j) => {
      const o = E.olcu[j], en = Math.max.apply(null, hep.map((v) => al(v.olcu)));
      o.b.textContent = say(al(k.olcu), n) + ' ' + birim;
      if (!o.i) o.i = el('i', '', null, o.iz);
      for (const u of o.iz.querySelectorAll('u')) u.remove();
      for (const v of hep) if (v !== k) el('u', '', null, o.iz).style.left = (al(v.olcu) / en) * 100 + '%';
      o.i.style.width = (al(k.olcu) / en) * 100 + '%';
    });
    E.kmd.hidden = id !== 'kesif'; E.sil.hidden = !/^ozel/.test(id);
    kumandaYaz();
  }
  function secimYap(id) {
    UG.settings.arac = UG.ARACLAR[id] ? id : 'kesif';
    ui._save();
    ui._secimCiz();
  }
  function sil(id) {
    const k = UG.ARACLAR[id];
    ui.sor({ baslik: k.ad + ' silinsin mi?', metin: 'Bu araç kalıcı olarak silinir.', evet: 'Sil', tamam: () => {
      delete UG.ARACLAR[id];
      ozelYaz();
      if (A.t0 && A.t0.temel === id) A.t0 = null;
      secimYap(Object.keys(F.HAZIR).find((i) => F.HAZIR[i].g === k.secim.g) || 'kesif');
      sekmeSec(A.sekme);
    } });
  }

  /* ---------- Topla ---------- */
  function taslakAl(id) {
    let k = UG.ARACLAR[id];
    if (!k || !k.f || k.ham3b) k = UG.ARACLAR.akro;                                   // keşif dronunun parçaları sabittir
    A.t0 = Object.assign({ temel: k.id, ad: k.ad, renk: k.renk, kamera: k.kamera, bakis: k.bakis }, k.secim);
    A.tk = k; A.onceki = null; A.not = '';
  }
  const ozelMi = () => /^ozel/.test(A.t0.temel);
  const bosYer = () => { for (let i = 1; i <= EN_COK; i++) if (!UG.ARACLAR['ozel' + i]) return 'ozel' + i; return ''; };
  const degisti = () => { const t = A.t0, k = t && UG.ARACLAR[t.temel]; return !!k && (!ALAN.every((a) => t[a] === k.secim[a]) || t.renk !== k.renk || t.kamera !== k.kamera || (ozelMi() && t.ad !== k.ad)); };
  function toplaKur() {
    const s = E.topla;
    E.turler = el('div', 'at-serit', null, s);
    E.parca = el('div', 'at-kaydir', null, s);
    E.fark = el('div', 'at-say', null, s);
    E.farklar = ['Ağırlık', 'Uçuş süresi', 'Tepe hız', 'İtki / ağırlık'].map((ad) => sayi(E.fark, ad));
    E.uyari = el('p', 'at-uyari', '', s);
    const alt = el('div', 'at-alt', null, s);
    E.ad = el('input', 'at-ad', null, alt); E.ad.type = 'text'; E.ad.maxLength = 16; E.ad.autocomplete = 'off'; E.ad.spellcheck = false; E.ad.setAttribute('aria-label', 'Aracın adı');
    E.ad.addEventListener('input', () => { A.t0.ad = E.ad.value; kaydetCiz(); baslik(); });
    for (const n of ['keydown', 'keyup']) E.ad.addEventListener(n, (e) => { e.stopPropagation(); if (e.code === 'Enter' || e.code === 'Escape') E.ad.blur(); });
    E.kaydet = el('button', 'btn', 'Kaydet', alt); E.kaydet.addEventListener('click', () => { kaydet(); toplaCiz(); });
    E.ikiz = el('button', 'btn', 'Kendi modelini yükle', null);
    E.ikiz.style.cssText = 'width:100%;margin-top:8px'; E.ikiz.addEventListener('click', () => { kapat(); UG.ikiz.ac(); });
    ucButon(alt).lastChild.textContent = 'Uç';
  }
  const parcaAd = (t) => (t === 'kamera' ? A.t0.kamera + '°' : LISTE[t][A.t0[t]].ad);
  function toplaCiz() {
    E.turler.textContent = '';
    for (const [t, ad] of TUR) {
      const b = el('button', 'at-tur', null, E.turler);
      el('small', '', ad, b);
      if (t === 'renk') el('i', '', null, b).style.background = '#' + A.t0.renk.toString(16).padStart(6, '0'); else el('b', '', parcaAd(t), b);
      b.setAttribute('aria-pressed', t === A.tur ? 'true' : 'false');
      b.addEventListener('click', () => { if (A.tur === t) return; A.tur = t; odakla(true); const x = E.turler.scrollLeft; toplaCiz(); E.turler.scrollLeft = x; E.turler.children[TUR.findIndex((q) => q[0] === t)].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); });
    }
    parcaCiz();
    farkCiz();
    kaydetCiz();
    baslik();
  }
  function parcaCiz() {
    const s = E.parca, t = A.tur;
    s.textContent = ''; s.scrollTop = 0;
    if (t === 'kamera') {
      el('p', 'at-soz', 'Hızlı uçacaksan kamerayı kaldır: araç öne yatınca ileriyi görürsün.', s);
      const k = kaydirici(s, 'Açı', 60, (v) => { k.b.textContent = Math.round(v) + '°'; A.model.userData.setGimbal(v * U.DEG, 0, 0); }, () => degis('kamera', Math.round(k.v)));
      k.koy(A.t0.kamera); k.b.textContent = A.t0.kamera + '°';
      return;
    }
    if (t === 'renk') {
      const d = el('div', 'at-renkler', null, s);
      for (const [r, ad] of RENK) { const b = el('button', '', null, d); b.style.background = '#' + r.toString(16).padStart(6, '0'); b.setAttribute('aria-label', ad); b.setAttribute('aria-pressed', r === A.t0.renk ? 'true' : 'false'); b.addEventListener('click', () => degis('renk', r)); }
      return;
    }
    let sec = null;
    for (const uy of [1, 0]) for (const id of Object.keys(LISTE[t])) {                 // önce uyanlar, sonra uymayanlar
      const x = LISTE[t][id], n = F.uymaz(A.t0, t, id);
      if (!n !== !!uy) continue;
      const b = el('button', 'at-parca', null, s);
      el('b', '', x.ad, b); el('small', '', n || x.oz, b); el('em', '', x.kutle ? say(x.kutle * 1000, x.kutle < 0.01 ? 1 : 0) + ' g' : '', b);
      b.setAttribute('aria-pressed', id === A.t0[t] ? 'true' : 'false');
      if (n) b.setAttribute('aria-disabled', 'true'); else b.addEventListener('click', () => { if (A.t0[t] !== id) degis(t, id); });
      if (id === A.t0[t]) sec = b;
    }
    if (t === 'g' && UG.ikiz && UG.ikiz.ac) s.appendChild(E.ikiz);
    if (sec) s.scrollTop = Math.max(0, sec.offsetTop - s.offsetTop - 48);
  }
  // bir parça, açı ya da renk değişti
  function degis(t, v) {
    const y = degisti();
    A.onceki = A.tk.olcu; A.not = '';
    A.t0[t] = v;
    if (LISTE[t]) {
      const d = F.uydur(A.t0).filter((x) => x !== t).map((x) => TUR.find((q) => q[0] === x)[1].toLocaleLowerCase('tr'));
      if (d.length) A.not = 'Uyması için değişti: ' + d.join(', ') + '.';
    }
    if (!ozelMi()) { const n = degisti(), b = bosYer(); if (!n) A.t0.ad = UG.ARACLAR[A.t0.temel].ad; else if (!y) A.t0.ad = b ? 'Özel ' + b.slice(4) : 'Özel'; }
    A.tk = F.kur(tam(A.t0), ozelMi() ? A.t0.temel : 'taslak');
    const x = E.turler.scrollLeft;
    goster(false);
    odakla(false);
    toplaCiz();
    E.turler.scrollLeft = x;
  }
  function farkCiz() {
    const o = A.tk.olcu, e = A.onceki;
    OLCU.forEach(([, al, birim, n], j) => {
      const h = E.farklar[j], y = al(o), f = e ? y - al(e) : 0, on = Math.pow(10, -n) / 2;
      yaz(h, say(y, n), birim);
      h.em.textContent = Math.abs(f) < on ? '' : (f > 0 ? '+' : '−') + say(Math.abs(f), n);
      h.em.className = Math.abs(f) < on ? '' : f > 0 === (j > 0) ? 'iyi' : 'kotu';
    });
    E.uyari.textContent = o.uyari.slice(0, 2).join(' ') || A.not;
    E.uyari.className = 'at-uyari' + (o.uyari.length ? '' : ' bilgi');
  }
  function kaydetCiz() {
    const d = degisti(), yer = ozelMi() || bosYer();
    if (document.activeElement !== E.ad) E.ad.value = A.t0.ad;
    E.ad.hidden = !d && !ozelMi();
    E.kaydet.disabled = !d || !yer;
    E.kaydet.hidden = !d && !ozelMi();
    E.kaydet.textContent = d ? 'Kaydet' : 'Kayıtlı';
    E.kaydet.style.opacity = d && yer ? '' : 0.5;
    if (d && !yer && !A.tk.olcu.uyari.length) { E.uyari.textContent = 'Altı özel araç dolu. Kaydetmek için Araçlar’dan birini sil.'; E.uyari.className = 'at-uyari'; }
  }
  function kaydet() {
    if (!A.t0 || !degisti()) return;
    const id = ozelMi() ? A.t0.temel : bosYer();
    if (!id) return;
    A.t0.ad = A.t0.ad.trim() || 'Özel ' + id.slice(4);
    A.tk = UG.ARACLAR[id] = F.kur(tam(A.t0), id);
    A.t0.temel = id; A.onceki = null;
    ozelYaz();
    secimYap(id);
    if (A.sekme !== 'arac') { A.k = A.tk; A.model.userData.kayit = A.tk; }
  }

  /* ---------- Deney tezgâhı ---------- */
  function deneyKur() {
    const s = E.deney, w = el('div', 'at-say dar deney', null, s);
    E.dSay = w;
    E.d = ['Motor itkisi', 'Motor devri', 'Motor akımı', 'Motor gücü', 'Verim', 'Sıcaklık', 'Toplam akım', 'Batarya'].map((ad) => sayi(w, ad));
    const gr = el('div', 'at-graf', null, s), ver = (v, tus) => { A.bas = true; A.tus = tus ? 1.5 : 0; A.gazT = U.clamp(v, 0, 100) / 100; };
    E.gr = [['Motor başına itki (gram)', 0], ['Verim (gram / watt)', 1]].map(([ad]) => {
      const d = el('div', '', null, gr);
      el('small', '', ad, d);
      const cv = el('canvas', '', null, d);
      const oku = (e) => { const q = cv.getBoundingClientRect(); ver(((e.clientX - q.left - 34) / (q.width - 43)) * 100); };
      let tut = false;
      cv.addEventListener('pointerdown', (e) => { tut = true; g.sound.unlock(); try { cv.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ } oku(e); });
      cv.addEventListener('pointermove', (e) => { if (tut) oku(e); });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, () => { if (tut) { tut = false; A.bas = false; } });
      return cv;
    });
    E.gaz = kaydirici(s, 'Gaz', 100, ver, () => { A.bas = false; });
    E.dNot = el('p', 'at-uyari bilgi', '', s);
  }
  function deneyCiz() {
    const x = [], T = [], V = [];
    for (let i = 0; i <= 50; i++) { const o = F.tezgah(A.k, i / 50, DOLU); x.push(i * 2); T.push((o.itki * 1000) / G); V.push(i ? o.verim : 0); }
    V[0] = null;
    A.gx = { x, T, V, eT: Math.max.apply(null, T) * 1.05, eV: Math.max.apply(null, V) * 1.08 };
    A.ciz = true;
  }
  /* ---------- Rüzgâr tüneli ---------- */
  function tunelKur() {
    const s = E.tunel;
    E.tu = ['Hava direnci', 'Gereken yatış', 'Gereken gaz', 'Kalan pay'].map(((w) => (ad) => sayi(w, ad))(el('div', 'at-say dar tunel', null, s)));
    const gr = el('div', 'at-graf tek', null, s), d = el('div', '', null, gr);
    el('small', '', 'Düz uçarken harcanan güç (watt)', d);
    E.gGuc = el('canvas', '', null, d);
    const oku = (e, otur) => {
      const q = E.gGuc.getBoundingClientRect(), v = U.clamp((e.clientX - q.left - 40) / (q.width - 49), 0, 1) * A.vEn;
      const n = otur && [A.egri.uzun, A.egri.uzak, A.egri.tepe].find((x) => x && Math.abs(x.v - v) < (18 / q.width) * A.vEn);   // işaretli hıza oturur
      hizVer(n ? n.v : v);
    };
    E.gGuc.addEventListener('pointerdown', (e) => { g.sound.unlock(); try { E.gGuc.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ } oku(e, true); });
    E.gGuc.addEventListener('pointermove', (e) => { if (e.buttons) oku(e); });
    const h = el('div', 'at-hiz', null, s);
    E.hiz = [['uzun', 'En uzun süre'], ['uzak', 'En uzağa'], ['tepe', 'Tepe hız']].map(([n, ad]) => { const b = el('button', 'sec', null, h); el('small', '', ad, b); el('b', '', '', b); b.addEventListener('click', () => { A.oto = true; g.sound.unlock(); hizVer(A.egri[n].v); }); return b; });
    E.hava = kaydirici(s, 'Hava hızı', 1, (v) => hizVer(v * A.vEn));
    E.yat = kaydirici(s, 'Yatış', 75, (v) => { A.oto = false; A.aci = v * U.DEG; hizVer(A.v); });
    const son = el('div', 'at-son', null, s);
    E.tNot = el('p', 'at-uyari bilgi', '', son);
    E.dengele = el('button', 'btn', 'Dengele', son);
    E.dengele.addEventListener('click', () => { A.oto = true; hizVer(A.v); });
  }
  function hizVer(v) {
    A.v = v; A.dur = 3; A.ciz = true;
    A.denge = F.duzUcus(A.k, v, DOLU);
    if (A.oto) A.aci = A.denge.aci;
  }
  function tunelCiz() {
    const e = A.egri;
    A.vEn = e.tepe ? e.tepe.v * 1.06 : 20;
    E.hiz.forEach((b, i) => { const n = e[['uzun', 'uzak', 'tepe'][i]]; b.disabled = !n; b.lastChild.textContent = n ? say(n.v * 3.6) + ' km/sa' : '–'; });
    A.oto = true;
    hizVer(e.uzak ? e.uzak.v : 0);
    A.dur = 2;
  }

  /* ---------- değişen sayıları ekrana yazar (her kare) ---------- */
  function canli() {
    if (A.sekme === 'deney') {
      const o = A.olcum || F.tezgah(A.k, 0, DOLU), d = E.d, x = A.gx, gz = A.bas ? A.gaz : A.sonGaz || 0;
      if (A.bas) A.sonGaz = A.gaz;
      if (A.bas !== A.basCiz) { A.basCiz = A.bas; A.ciz = true; }
      if (A.ciz || A.t - A.yazT > 0.08) {                                             // sayılar okunabilsin diye saniyede en çok 12 kez
        A.yazT = A.t;
        yaz(d[0], say((o.itki * 1000) / G), 'g'); yaz(d[1], say(Math.round((o.w * 6) / TAU) * 10), 'dev/dk'); yaz(d[2], say(o.akim, 1), 'A'); yaz(d[3], say(o.guc), 'W');
        yaz(d[4], say(o.verim, 1), 'g/W'); yaz(d[5], say(A.isi), '°C'); yaz(d[6], say(o.topAkim, 1), 'A'); yaz(d[7], say(o.gerilim, 1), 'V');
      }
      E.dSay.classList.toggle('sonuk', !A.bas);
      d[5].b.style.color = A.isi > 100 ? 'var(--amber)' : A.isi > 28 ? 'var(--ink)' : '';
      if (!E.gaz.tut) E.gaz.koy(A.gaz * 100);
      E.gaz.b.textContent = '%' + say(A.gaz * 100);
      const n = A.isi > 100 ? 'Motor çok ısındı: gazı kıs.' : A.bas || !A.olcum ? 'Basılı tut, gaz ver; bırakınca durur.' : 'Son ölçüm: %' + say(gz * 100) + ' gaz.';
      if (E.dNot.textContent !== n) { E.dNot.textContent = n; E.dNot.className = 'at-uyari' + (A.isi > 100 ? '' : ' bilgi'); }
      if (A.ciz || gz !== A.gzCiz) {
        A.ciz = false; A.gzCiz = gz;
        const xT = [[0, '%0'], [50, '%50'], [100, '%100']], var2 = A.bas || A.olcum;
        grafik(E.gr[0], { x: x.x, y: x.T, enX: 100, enY: x.eT, xT, sol: 34, sonuk: !A.bas, nokta: var2 && [gz * 100, (o.itki * 1000) / G] });
        grafik(E.gr[1], { x: x.x.slice(1), y: x.V.slice(1), enX: 100, enY: x.eV, xT, sol: 34, sonuk: !A.bas, nokta: var2 && gz > 0.02 && [gz * 100, o.verim] });
      }
    } else if (A.sekme === 'tunel' && A.ciz) {
      A.ciz = false;
      const d = A.denge, e = A.egri, t = E.tu, f = A.k.f, acik = A.aci - d.aci, uc_ = d.pay > 0;
      yaz(t[0], say((F.surukle(f, A.v, A.aci, d.r) * 1000) / G), 'g'); yaz(t[1], say(d.aci / U.DEG) + '°', ''); yaz(t[2], uc_ ? '%' + say(d.gaz * 100) : '–', ''); yaz(t[3], uc_ ? '%' + say(d.pay * 100) : '–', '');
      if (!E.hava.tut) E.hava.koy(A.v / A.vEn);
      if (!E.yat.tut) E.yat.koy(A.aci / U.DEG);
      E.hava.b.textContent = say(A.v * 3.6) + ' km/sa'; E.yat.b.textContent = say(A.aci / U.DEG) + '°';
      E.dengele.hidden = A.oto;
      E.tNot.textContent = !uc_ ? 'Bu hızda düz uçamaz: gücü yetmiyor.' : Math.abs(acik) < 0.03 ? 'Dengede: hızını ve yüksekliğini korur.' : acik > 0 ? 'Fazla yatık: hızlanır.' : 'Az yatık: yavaşlar.';
      E.tNot.className = 'at-uyari' + (uc_ ? ' bilgi' : '');
      const en = Math.max.apply(null, e.guc), is = e.tepe ? [[e.uzun.v * 3.6, e.uzun.guc, 'En uzun süre: ' + say(e.uzun.sure) + ' dk', 0], [e.uzak.v * 3.6, e.uzak.guc, 'En uzağa: ' + say(e.uzak.yol, 1) + ' km', 1], [e.tepe.v * 3.6, e.tepe.guc, 'Tepe hız', 9]] : [], eX = A.vEn * 3.6;
      const a = adim(eX), xT = [[0, '0']];
      for (let v = a; v < eX * 0.86; v += a) xT.push([v, say(v)]);
      xT.push([eX, 'km/sa']);
      grafik(E.gGuc, { x: e.v.map((v) => v * 3.6), y: e.guc, enX: eX, enY: en * 1.12, xT, sol: 40, isaret: is, nokta: uc_ ? [A.v * 3.6, d.guc] : null });
    }
  }

  /* ---------- açma, kapama, sekmeler ---------- */
  // sekmeye göre tabladaki araç: Topla'da taslak; denemelerde değişmiş taslak ya da seçili araç
  function kayit() {
    const k = UG.ARACLAR[UG.settings.arac] || UG.ARACLAR.kesif;
    return A.sekme === 'arac' ? k : A.sekme === 'topla' || degisti() || !k.f ? A.tk : k;
  }
  function goster(yumusak) {
    const k = (A.k = kayit());
    A.wEn = k.f ? F.tezgah(k, 1, DOLU).w : 1;
    A.egri = k.f ? F.egri(k) : null;
    A.isi = 25; A.olcum = null; A.sonGaz = 0; A.son.k = null;
    modelKoy(k, yumusak);
    baslik();
  }
  function baslik() {
    const k = A.k, sabit = A.sekme !== 'arac' && !(UG.ARACLAR[UG.settings.arac] || {}).f && !degisti();
    $('atAd').textContent = A.kumanda ? 'Ekranlı kumanda' : A.sekme === 'topla' ? A.t0.ad : k.ad;
    $('atAlt').textContent = A.kumanda ? 'Ortada görüntü, iki yanda çubuklar' : sabit ? 'Örnek araç: keşif dronu sökülmez' : say(k.boy, k.boy % 1 ? 1 : 0) + ' inç pervane · ' + say(k.kutle * 1000) + ' g';
  }
  function sekmeSec(id) {
    const tn = id === 'tunel', dn = id === 'deney';
    if (id === 'arac') kaydet();                                                     // toplanan araç şeritte görünsün
    A.sekme = id;
    for (const b of E.nav.children) b.setAttribute('aria-selected', b.dataset.s === id ? 'true' : 'false');
    for (const [n] of SEKME) E[n].hidden = n !== id;
    if (id !== 'arac' && !degisti()) { const s = UG.ARACLAR[UG.settings.arac], h = s && s.f && !s.ham3b ? s.id : 'akro'; if (!A.t0 || A.t0.temel !== h || A.tk !== UG.ARACLAR[h]) taslakAl(h); }
    A.bas = false; A.gaz = A.gazT = 0;
    if (A.k !== kayit() || A.kumanda || !A.model) goster(true); else baslik();
    A.kalkT = tn || dn ? 1 : 0; A.elT = tn ? 0.16 : dn ? 0.13 : 0.3; A.zoomT = 1; A.bekle = 1.5;
    if (tn) don(-Math.PI / 2 - 0.42);
    A.odT.set(0, 0, 0);
    if (id === 'topla') odakla(true);
    $('atRenk').hidden = !tn; $('atIpucu').hidden = tn;
    if (tn || dn) g.sound.unlock();
    if (id === 'arac') { aracCiz(); if (E.secili) E.secili.scrollIntoView({ block: 'nearest', inline: 'center' }); } else if (id === 'topla') toplaCiz(); else if (dn) deneyCiz(); else tunelCiz();
  }
  function ac(sekme) {
    if (g.state !== 'menu' || A.acik) return;
    if (!E.nav) panelKur();
    if (!S) sahneKur();
    A.acik = true;
    g.world.setThermal(false); g.app.classList.remove('termal');
    g.world.setAtmosphere('gunduz');
    g.hangarOn = true; g.menuKamera = surucu; g.scene = S.sc; g.fx.cut = true;
    g.app.classList.add('is-hangar');
    $('atolye').hidden = false; $('atIpucu').classList.remove('gone');
    A.a = A.aT = Math.PI + 1.1; A.aT -= 0.5; A.el = 0.42; A.zoom = 1.15; A.kalk = 0;
    alanOlc();
    sekmeSec(sekme || 'arac');
  }
  // sahneyi dünyaya geri verir
  function birak() {
    A.acik = false; A.bas = false; A.gaz = A.gazT = A.w = A.dur = 0;
    sesVer(0, 0);
    g.menuKamera = null; g.hangarOn = false; g.scene = g.world.scene; g.stage.visible = true; g.fx.cut = true;
    g.camera.near = g.world.yakin || 0.08; g.camera.far = g.world.uzak || 3200;
    g.app.classList.remove('is-hangar');
    $('atolye').hidden = true;
    modelAl(); A.k = null;
    if (S.ana.shadow.map) { S.ana.shadow.map.dispose(); S.ana.shadow.map = null; }
  }
  function kapat() {
    if (!A.acik) return;
    kaydet();                                                                        // değiştirilen araç kaybolmasın
    birak();
    g.preview(ui.m);
    ui._card();
  }
  function uc() {
    if (A.sekme === 'topla') {
      if (!degisti()) secimYap(A.t0.temel);
      else { kaydet(); if (degisti()) { UG.ARACLAR.taslak = A.tk; secimYap('taslak'); } }   // yer kalmadıysa bu oturum için
    }
    const id = UG.settings.arac;
    kapat();
    if (F.secili(ui.m) !== id) { const m = UG.MISSIONS.find((x) => x.free && F.secili(x) === id); if (m) { ui.select(m.id); ui._tabs(); } }   // görevin aracı belliyse serbest uçuş
    ui.startFlight();
  }

  let soz = 0;
  UG.ekle({
    ad: 'atolye',
    kur(oyun) {
      g = oyun; ui = UG.ui;
      ui.openHangar = () => ac('arac'); ui.closeHangar = kapat;
      g.hangarDrag = cevir; g.hangarZoom = yakinlas;
      ui.kartSecim({ id: 'secArac', ad: 'Araç', deger: () => UG.ARACLAR[F.secili(ui.m)].ad, tikla: () => ac('arac'), gorunur: (m) => !m.arac && !m.steps.some((s) => s.t === 'tag') });
      UG.atolye = { ac, kapat, get acik() { return A.acik; } };
      document.addEventListener('visibilitychange', () => { if (document.hidden && A.acik) { A.bas = false; A.gaz = A.gazT = A.w = A.dur = 0; sesVer(0, 0); } });   // arka planda motor ötmesin
    },
    boyut() { if (A.acik) { alanOlc(); A.ciz = true; } },
    saha() { if (A.acik) g.scene = S.sc; },
    hazirla() { if (A.acik) birak(); },
    baslat() { soz = g.drone.arac && !U.store.load().sabitKamera ? 1.6 : 0; },
    // gövdeye sabit kameralı araçla ilk uçuşta tek cümle
    kare(dt) {
      if (!soz || g.state !== 'fly' || g.drone.landed || g.view !== 'fpv' || (g.mission && g.mission.gecici) || (soz -= dt) > 0) return;   // derste ve tanıtımda söylenmez
      soz = 0; U.store.load().sabitKamera = 1; U.store.save();
      g.hud.toast('Kamera gövdeye sabit: araç yattıkça ufuk da eğilir.', false, 6);
    },
  });
})();
