/* HİSAR UÇAN GÖZ — uçuş okulu: izle, dene, uygula
   Dersler ve öğretmen pilot dersler.js'tedir; burada dersin akışı, ekrandaki yönlendirme, sahnedeki işaretler ve menü sekmesi vardır.
   UG.okul   ac(ders, adım 0..2)   dersi o adımdan başlatır
             ilerleme()            {biten, toplam, yildiz}
             acik, izle            ders uçuşu sürüyor mu, şu anda öğretmen mi uçuyor (game.ogretmen de aynı şeyi söyler)
             oto                   yalnız deneme için: pilotun yerine de öğretmen uçar
   Kayıt: store.okul = {son: ders, d: {ders: {a: biten adımlar (1 izle, 2 dene, 4 uygula), y: en iyi yıldız, t: en iyi süre}}} */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, M = UG.models, K = U.clamp, DEG = U.DEG, OG = UG.okulOgretmen;
  const $ = (id) => document.getElementById(id);
  const ADIM = ['izle', 'dene', 'uygula'], EKSEN = ['thr', 'yaw', 'pitch', 'roll'], BOS = { thr: 0, yaw: 0, pitch: 0, roll: 0 };
  const TURQ = new THREE.Color(0x19d3c5).convertSRGBToLinear();
  const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
  const AKRO = { takla: 1, yarim: 1, dalis: 1, girdap: 1 };                                 // kendi yönünü saklayan hareketler
  let g = null, ui = null, E = null, S = null, Z = null, secili = null;                     // oyun, menü, ekran öğeleri, süren ders, sahnedeki işaretler, menüde seçili ders

  /* ---------- kayıt ve ders bilgisi ---------- */
  const kayit = () => { const st = U.store.load(); if (!st.okul || typeof st.okul !== 'object') st.okul = {}; if (!st.okul.d || typeof st.okul.d !== 'object') st.okul.d = {}; return st.okul; };
  const ders = (id) => UG.DERSLER.find((D) => D.id === id);
  const bolum = (D) => UG.OKUL_BOLUM.find((b) => b.id === D.b);
  const arac = (D) => D.arac || bolum(D).arac || 'kesif', mod = (D) => D.mod || bolum(D).mod || 'kolay';
  // {a: biten adımlar, y: yıldız, t: en iyi süre}; okuldan önce bitirilmiş eğitim görevleri de sayılır
  function durum(D) {
    const r = kayit().d[D.id] || {}, b = D.gorev ? (U.store.load().best || {})[D.gorev] : null;
    return { a: (r.a | 0) | (b ? 4 : 0), y: Math.max(K(r.y | 0, 0, 3), b ? (b.t <= D.sure ? 2 : 1) : 0), t: b ? b.t : +r.t || 0 };
  }
  function isle(D, a, y, t) {
    const k = kayit(), r = k.d[D.id] || (k.d[D.id] = { a: 0 });
    r.a |= a; k.son = D.id;
    if (y) { r.y = Math.max(r.y | 0, y); r.t = Math.round(Math.min(r.t || 1e9, t) * 100) / 100; }
    U.store.save();
  }
  function ilerleme() { let n = 0, y = 0; for (const D of UG.DERSLER) { const d = durum(D); if (d.a & 4) n++; y += d.y; } return { biten: n, toplam: UG.DERSLER.length, yildiz: y }; }
  // D'den sonra gelen ilk bitmemiş ders; hepsi bittiyse sıradaki
  function siradaki(D) {
    const L = UG.DERSLER, i = D ? L.indexOf(D) : -1;
    for (let k = 1; k <= L.length; k++) { const q = L[(i + k) % L.length]; if (q !== D && !(durum(q).a & 4)) return q; }
    return L[(i + 1) % L.length];
  }
  // kumanda düzenine göre çubuk adları: {G} gaz çubuğu, {P} ileri çubuğu
  const yazi = (s) => s.replace(/\{([GgPp])\}/g, (_, k) => { const sag = (k === 'G' || k === 'g') === g.input.mode1; return k < 'a' ? (sag ? 'Sağ' : 'Sol') : sag ? 'sağ' : 'sol'; });
  const sayi = (x, n) => x.toFixed(n).replace('.', ',');
  const YILDIZ = '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.5.9-4.700 4.600 1.100 6.500-5.800-3.100-5.800 3.100 1.100-6.500L2.600 9.500l6.500-.9z"/></svg>';
  const yildizlar = (n) => '<span class="ok-yl" aria-label="' + n + ' yıldız">' + [1, 2, 3].map((i) => YILDIZ.replace('<svg', i <= n ? '<svg class="d"' : '<svg')).join('') + '</span>';

  // dersin bir adımı için oyunun anladığı görev. Uygula'da eski eğitim görevlerinin kimliği korunur: süreleri kaybolmaz
  function gorev(D, adim) {
    const y = D.yer, r = D.ruzgar || [0, 0, 0], kapi = D.kapi && D.kapi[ADIM[adim]], v = D.pil && D[ADIM[adim]].find((q) => q.t === 'in');
    const o = { ad: D.ad, acik: D.acik, arac: arac(D), mod: mod(D), hava: { ruzgar: { hiz: r[0], yon: r[1], hamle: r[2] } }, gecici: true, okul: true, ders: D.id, adim };
    if (D.gorev && adim === 2) return Object.assign({}, UG.MISSIONS.find((m) => m.id === D.gorev), o);
    return Object.assign({ id: 'okul-' + D.id + '-' + adim, cat: 'egitim', atmo: D.atmo || 'gunduz', free: true, start: y, battery: D.pil ? (v.sn || 60) / (D.pil / 100) : 0, steps: (kapi || []).map((k) => ({ t: 'gate', x: k[0], z: k[1], alt: k[2] })) }, o);
  }
  function basla(D, adim) {
    secili = D;
    const k = kayit(); k.son = D.id; U.store.save();
    ui.m = gorev(D, adim);
    $('menu').hidden = true; $('result').hidden = true;
    g.sound.unlock(); g.applySettings();
    g.start(ui.m);
  }

  /* ---------- anlatım: cümleler sıraya girer, biri bitince öteki okunur ---------- */
  const soz = { sira: [], metin: '', kalan: 0 };
  const konusur = () => soz.sira.length > 0 || (UG.manual ? soz.kalan > 0 : UG.anlat.konusuyor);
  function soyle(metin) { soz.sira.push(yazi(metin)); }
  function sozAdim(dt) {
    if (soz.kalan > 0) soz.kalan -= dt;
    if (soz.sira.length && !(UG.manual ? soz.kalan > 0 : UG.anlat.konusuyor)) oku(soz.sira.shift());
  }
  const oku = (m) => { soz.metin = m; soz.kalan = 0.9 + m.length * 0.062; UG.anlat.soyle(m); };
  const sus = () => { soz.sira.length = 0; soz.kalan = 0; UG.anlat.sus(); };

  /* ---------- sahnedeki işaretler ---------- */
  const isik = (o, k) => M.hdr(new THREE.MeshBasicMaterial(Object.assign({ color: TURQ, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }, o)), k || 1.8);
  function sil(o) {
    if (!o) return;
    if (o.parent) o.parent.remove(o);
    o.traverse((k) => { const m = k.material; if (k.geometry && !k.isSprite) k.geometry.dispose(); if (m && !m.userData.shared) { if (m.map && m.map.okulun) m.map.dispose(); m.dispose(); } });
  }
  let okDoku = null;
  function serit(Y) {                                                                       // yol: ileri akan ok desenli şerit
    if (!okDoku) {
      const cv = document.createElement('canvas'), c = cv.getContext('2d');
      cv.width = cv.height = 64;
      c.fillStyle = 'rgba(0,20,24,0.42)'; c.fillRect(0, 0, 64, 64);
      c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(0, 0, 5, 64); c.fillRect(59, 0, 5, 64);
      c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath(); c.moveTo(14, 44); c.lineTo(32, 20); c.lineTo(50, 44); c.stroke();
      okDoku = new THREE.CanvasTexture(cv); okDoku.wrapT = THREE.RepeatWrapping; okDoku.__shared = true;
    }
    const n = Y.n, P = new Float32Array(n * 6), V = new Float32Array(n * 4), I = new Uint16Array((n - 1) * 6);
    for (let i = 0, sx = 1, sz = 0; i < n; i++) {
      const p = Y.P[i], t = Y.T[i], l = Math.hypot(t[0], t[2]), a = i * 2;
      if (l > 0.2) { sx = -t[2] / l; sz = t[0] / l; }
      P.set([p[0] - sx * 0.34, p[1] - 0.7, p[2] - sz * 0.34, p[0] + sx * 0.34, p[1] - 0.7, p[2] + sz * 0.34], i * 6);
      V.set([0, (i * Y.ds) / 0.95, 1, (i * Y.ds) / 0.95], i * 4);
      if (i < n - 1) I.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6);
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.BufferAttribute(V, 2)); q.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(q, isik({ map: okDoku }));
    m.renderOrder = 2;
    return m;
  }
  const halka = (r, k, o, h) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, k, 6, 72), isik({ opacity: o }, h || 2.6)); m.rotation.x = Math.PI / 2; return m; };
  // p: parça (menü önizlemesinde yalnız ölçüleri). Dönen grubun userData.adim'ı her karede çağrılır
  function isaretKur(p, y0, uc) {
    const k = new THREE.Group(), A = [], koy = (o, x, y, z) => { o.position.set(x, y, z); k.add(o); return o; };
    if (p.t === 'tut') {
      if (p.r) { const o = koy(M.hoverZone(p.r, p.hy - y0), p.hx, p.hy, p.hz), u = o.userData; A.push(() => { u.mat.opacity = p.ic ? 0.03 : 0.2; u.ringMat.opacity = p.ic ? 0.25 : 0.9; }); } else if (p.tol) {   // istenen irtifa: çevrede yatay kuşak
        const b = koy(new THREE.Mesh(new THREE.CylinderGeometry(9, 9, p.tol * 2, 48, 1, true), isik({ opacity: 0.2 }, 1)), p.hx, p.hy, p.hz), c = koy(halka(9, 0.035, 0.95), p.hx, p.hy, p.hz);
        if (uc) A.push(() => { const d = g.drone.pos; b.position.x = c.position.x = d.x; b.position.z = c.position.z = d.z; b.material.opacity = p.ic ? 0.1 : 0.24; });
      }
      if (p.yon != null && uc) {                                                            // bakılacak yön: ışık sütunu
        const o = koy(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 26, 10, 1, true), isik({ opacity: 0.8, blending: THREE.AdditiveBlending }, 2.4)), 0, 0, 0), a = p.yon * DEG;
        A.push(() => { const d = g.drone.pos; o.position.set(d.x + Math.sin(a) * 15, y0 + 13, d.z - Math.cos(a) * 15); });
      }
    } else if (p.t === 'in' || p.t === 'eve' || p.t === 'temiz') {                          // inilecek yer: ışık demeti; içine girince söner, ekranı boyamaz
      const r = p.r || 6, o = koy(M.padBeam(r), p.t === 'temiz' ? g.home.x : p.hx, y0, p.t === 'temiz' ? g.home.z : p.hz), c = o.userData.mat;
      A.push(() => { const m = K((Math.hypot(g.camera.position.x - o.position.x, g.camera.position.z - o.position.z) - r - 2) / 32, 0, 1); c.opacity = 0.012 + 0.1 * m; });
    }
    else if (p.t === 'dalis' && uc) {                                                       // toparlama irtifası: buraya gelince çek
      const o = koy(new THREE.Mesh(new THREE.CircleGeometry(16, 48), isik({ opacity: 0.16, color: new THREE.Color(0xffb547).convertSRGBToLinear() }, 1)), p.hx - Math.sin(p.ya) * 14, y0 + p.hedef, p.hz - Math.cos(p.ya) * 14), c = koy(halka(16, 0.06, 0.95), 0, 0, 0);
      o.rotation.x = -Math.PI / 2; c.position.copy(o.position); c.material.color.copy(o.material.color);
    }
    if (p.Y && p.t !== 'kapilar') {
      const s = k.add(serit(p.Y)) && k.children[k.children.length - 1], son = p.Y.n - 1;
      if (uc) {                                                                             // geçilen yer silinir, 45 metre ilerisi görünür; önde izlenecek ışık
        const b = koy(new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), isik({}, 3)), 0, 0, 0), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: UG.tex.map.glow, color: TURQ, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        h.scale.setScalar(1.3); b.add(h);
        A.push(() => { const i = K(((p.sP + (S.izle && S.gor !== 'fpv' ? -1 : 2.5)) / p.Y.ds) | 0, 0, son); s.geometry.setDrawRange(i * 6, Math.min(son - i, Math.round(45 / p.Y.ds)) * 6); b.position.copy(p.yer); });
      }
    }
    if (p.t === 'tara') {                                                                   // görülen yerler boyanır
      const nx = p.nx || 11, nz = p.nz || 10, V = new Uint8Array(nx * nz * 4), t = new THREE.DataTexture(V, nx, nz, THREE.RGBAFormat), w = p.x1 - p.x0, h = p.z1 - p.z0;
      t.magFilter = THREE.LinearFilter; t.okulun = true;
      const o = koy(new THREE.Mesh(new THREE.PlaneGeometry(w, h), isik({ map: t, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }, 1)), (p.x0 + p.x1) / 2, y0 + 0.09, (p.z0 + p.z1) / 2);
      o.rotation.x = -Math.PI / 2;
      const boya = () => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const q = ((nz - 1 - j) * nx + i) * 4, v = p.goz && p.goz[j * nx + i]; V[q] = V[q + 1] = V[q + 2] = 255; V[q + 3] = v ? 150 : (i + j) & 1 ? 34 : 16; } t.needsUpdate = true; };
      boya(); A.push(() => { if (p.yeni) { p.yeni = false; boya(); } });
    }
    k.userData.adim = (dt) => { if (okDoku) okDoku.offset.y = (okDoku.offset.y - dt * 0.9) % 1; for (let i = 0; i < A.length; i++) A[i](dt); };
    g.stage.add(k);
    return k;
  }
  // derste duran araçlar
  function esyaKur(D, y0) {
    if (!D.esya) return null;
    const k = new THREE.Group();
    for (const e of D.esya) { const v = M.vehicle(e[0]); v.position.set(e[1], y0, e[2]); v.rotation.y = -e[3] * DEG; v.castShadow = v.receiveShadow = true; k.add(v); }
    g.world.registerHot(M.hotMaterial());
    g.stage.add(k);
    return k;
  }

  /* ---------- ders uçuşu: kuruluş, parçalar, geçişler ---------- */
  // S.faz: 'bekle' pilotun çubuğa dokunmasını bekler, 'sayim' geri sayım, 'uc' uçuş, 'geri' geri alma, 'gecis' sonraki adıma, 'son' bitti
  function kur(m) {
    const D = ders(m.ders), adim = m.adim, izle = adim === 0, d = g.drone, w = g.world, y = D.yer, q = y.pad ? w.pads[y.pad] : y, y0 = q.y != null ? q.y : w.zemin(q.x, q.z);
    const oto = izle || !!UG.okul.oto, ana = D.gorev && adim === 2;
    S = {
      m, D, adim, izle, oto, ana, kosu: null, p: null, faz: 'uc', t: 0, B: null, o: { thr: 0, yaw: 0, pitch: 0, roll: 0 }, karma: { thr: 0, yaw: 0, pitch: 0, roll: 0 }, f: { thr: 0, yaw: 0, pitch: 0, roll: 0 }, acik: { thr: 0, yaw: 0, pitch: 0, roll: 0 }, es: { thr: 1, yaw: 1, pitch: 1, roll: 1 }, bu: { thr: 0, yaw: 0, pitch: 0, roll: 0 }, onde: { thr: 0, yaw: 0, pitch: 0, roll: 0 }, en: '', BO: null,
      hiz: 1, yavas: 1, don: false, ev: '', araN: 0, gor: 'dis', iz: new Float32Array(80 * 8), izN: 0, izT: 0, neden: '', ust: 0, sonra: null, sonuc: null, esya: esyaKur(D, y0), ruz: null,
      msj: '', msjT: 0, tut: 0, ip: '', ipAday: '', ipT: 0, hedef: { t: 'okul', c: new THREE.Vector3(), step: {}, prog: 0, hold: 1e9, done: false },
    };
    S.B = { d, env: g.env, g, w, y0, ogretmen: oto, sinyal: 0, bekler: izle ? konusur : null, yerles };
    g.introT = 0; g.hintT = 0; g.ogretmen = izle;
    if (D.ev) { const e = w.pads[D.ev]; g.home.set(e.x, e.y + d.rest, e.z); } else if (!y.pad) g.home.y = y0 + d.rest;
    if (D.pil) g.batLeft = (m.battery * D.pil) / 100;
    if (D.ruzgar && !UG.hava) { S.ruz = new THREE.Vector3(); g.env.wind = S.ruz; }          // hava bölümü yoksa rüzgârı okul estirir
    if (!ana) g.seq = g.objs.concat([S.hedef]);
    S.kosu = new OG.Kosu(ana ? [{ t: 'gorev' }] : D[ADIM[adim]], S.B);
    if (izle) { S.kosu.dur = konusur; g.input.bot = g.input.bot || BOS; g.view = 'takip'; kam.ilk = true; if (!d.landed) birak(); } else if (adim === 1) beklet(); else if (!d.landed) S.faz = 'sayim';
    if (!izle && (D.gor || D.b === 'kamera')) g.view = D.gor || 'fpv';
    if (!izle && D.gim) { g.gimT = g.gimA = D.gim; g.hud.gimV.textContent = D.gim + '°'; }
    g.batWarned = !!D.pil;
    const c = g.app.classList;
    c.add('okul'); c.toggle('okul-izle', izle); c.toggle('okul-teker', D.b === 'kamera' && D.id !== 'eve'); c.toggle('okul-ev', !!D.ev || !!D.pil); c.toggle('okul-kapi', !!ana);
    $('btnTherm').hidden = D.b !== 'kamera';
    E.kok.hidden = false; E.perde.classList.remove('on'); E.gorev.hidden = true; E.ipucu.className = 'ok-ipucu';
    E.adimlar.forEach((li, i) => { li.className = i === adim ? 'on' : durum(D).a & (1 << i) ? 'ok' : ''; });
  }
  function kapat() {
    if (!S) return;
    if (S.ruz) g.env.wind = null;
    if (g.input.bot === BOS) g.input.bot = null;
    g.input.goster(null);
    g.drone.model.scale.setScalar(1);
    g.ogretmen = false;
    sus(); sil(Z); Z = null; sil(S.esya); parla(''); oklar(0, 0);
    g.app.classList.remove('okul', 'okul-izle', 'okul-teker', 'okul-ev', 'okul-kapi', 'okul-yolda', 'okul-dis');
    E.kok.hidden = true; E.perde.classList.remove('on');
    S = null;
  }
  function yerles(q) { g.drone.reset(q.x, S ? S.B.y0 + q.alt : q.alt, q.z, -q.hdg * DEG, true); g.camSnap = true; if (S && !S.izle) beklet(); }
  // drone'u olduğu yerde tut (yerdeyse zaten bekler)
  function beklet() { S.faz = 'bekle'; S.t = 0; if (!g.drone.landed) { g.state = 'count'; g.countT = 1e9; g.countN = 4; } }
  function birak() { S.faz = 'uc'; if (g.state === 'count') { g.state = 'fly'; g.running = true; g.acc = 0; } }
  const dokundu = (dt) => { const r = g.input.read(dt); return g.input.held() || Math.abs(r.thr) + Math.abs(r.yaw) + Math.abs(r.pitch) + Math.abs(r.roll) > 0.15; };

  function parcaBasi() {
    const p = (S.p = S.kosu.p);
    S.ev = ''; S.araN = 0; S.yavas = p && p.yavas && S.adim === 1 && AKRO[p.t] ? p.yavas : 1; S.don = false; S.ust = 0; S.izN = 0;
    sil(Z); Z = null;
    if (!p) return;
    Z = isaretKur(p, S.B.y0, true);
    const yer = !AKRO[p.t] && p.t !== 'egim' && p.t !== 'bekle' && !(p.t === 'nisan' && p.bul);
    if (!S.ana) { S.hedef.t = p.t === 'nisan' ? 'tag' : 'okul'; g.seq = g.objs.concat(yer ? [S.hedef] : []); if (!yer && g.objs.length) g.seq = g.objs.concat([S.hedef]); }
    if (S.izle) {
      if (p.s) soyle(p.s);
      S.gor = p.t === 'nisan' ? 'fpv' : 'dis';
      g.app.classList.toggle('okul-dis', S.gor === 'dis');
      S.olc = S.m.battery ? 'Pil' : p.t === 'temiz' ? 'Görüntü' : p.t === 'tara' ? 'Taranan alan' : '';
      E.gorev.hidden = !S.olc; E.soz.hidden = true; E.olcut.textContent = S.olc;
      return;
    }
    E.gorev.hidden = false;
    E.soz.textContent = S.ana ? '' : yazi(p.s || '');
    E.olcut.textContent = olcut(p);
    E.soz.hidden = S.ana;
    if (p.s && !S.ana) oku(yazi(p.s));                                                      // Dene ve Uygula'da yalnız ses: yazı zaten üstte
  }
  // parçanın ölçütü, ekranda okunacak biçimiyle
  function olcut(p) {
    const sn = p.sure ? ' · ' + sayi(p.sure, p.sure % 1 ? 1 : 0) + ' sn' : '', m = (x) => sayi(x, x % 1 ? 1 : 0) + ' m';
    switch (p.t) {
      case 'tut': return (p.r ? 'Kürenin içinde' : p.tol ? m(p.alt) + ' ± ' + m(p.tol) : 'Işık sütunu tam karşında') + sn;
      case 'yol': return 'Çizgiden en çok ' + m(p.tol) + (p.ty ? (p.bak === 'merkez' ? ' · araç hep ortada' : ' · burnun hep ileride') : '');
      case 'in': return 'Dairenin yarıçapı ' + m(p.r);
      case 'eve': return 'Işıklı daireye in';
      case 'kapilar': case 'gorev': return S.ana && S.D.id === 'e1' ? 'Işıklı yerleri sırayla geç' : 'Parlayan kapının ortasından geç';
      case 'egim': return (p.aci ? Math.abs(p.aci) + '°' : 'Düz') + ' ± ' + p.tol + '°' + sn;
      case 'takla': return 'Tam tur, irtifa kaybı en çok ' + m(p.kayip);
      case 'yarim': return 'Ters yöne dön, kayıp en çok ' + m(p.kayip);
      case 'dalis': return m(p.enAz) + ' ile ' + m(p.enCok) + ' arasında toparla';
      case 'girdap': return 'Titreyince yandan çık';
      case 'temiz': return 'Görüntü en az %88';
      case 'nisan': return 'Ortada tut' + sn + (p.yak ? ' · en az ' + sayi(p.yak, p.yak % 1 ? 1 : 0) + ' kat yakın' : '');
      case 'tara': return 'Alanın en az %' + Math.round(p.gerek * 100) + ' kadarı';
    }
    return '';
  }

  // adım bitti: kısa bir geçişle sonrakine
  function gecis(baslik, alt, sn, f) { beklet(); S.faz = 'gecis'; sus(); parla(''); E.perdeB.textContent = baslik; E.perdeA.textContent = alt; E.perde.classList.add('on'); S.sonra = { t: sn, f }; }
  function adimBitti() {
    const D = S.D;
    if (S.adim === 2) { bitir(); return; }
    isle(D, 1 << S.adim);
    if (S.izle) gecis('Şimdi sıra sende', 'Süre yok, yanlış yaparsan geri alırım.', 1.7, () => basla(D, 1));
    else { g.sound.finish(); gecis('Güzel, başardın', 'Şimdi aynısını ölçerek yap.', 1.9, () => basla(D, 2)); }
  }
  function atla() {
    if (!S || S.faz === 'gecis') return;
    const D = S.D, a = S.adim;
    if (a < 2) gecis(a ? 'Uygula' : 'Dene', '', 0.4, () => basla(D, a + 1)); else { const n = siradaki(D); gecis(n.ad, 'Sıradaki ders', 0.9, () => basla(n, durum(n).a & 1 ? 1 : 0)); }
  }
  function yenidenIzle() { if (S && S.faz !== 'gecis') { const D = S.D; gecis('İzle', '', 0.4, () => basla(D, 0)); } }
  // ölçülü uçuş bitti: oyunun kendi bitiş akışından geçer (kayıt ve karne de görsün)
  function bitir() {
    const r = { ok: true, why: '', id: S.m.id, t: g.time, crashes: S.kosu.hata, medal: 'tamam', record: false, prev: null, bat: null };
    g._rthEnd();
    g.state = 'done'; g.doneT = 1.1; g.hud.count('BİTTİ'); g.sound.finish();
    UG.cagir('bitti', r);
    g.result = r;
  }

  /* ---------- hata olunca nazikçe geri alma ---------- */
  function geriAl(neden) {
    if (!S || S.faz !== 'uc') return;
    S.faz = 'geri'; S.t = 0; S.neden = neden; S.ust++; S.don = false; S.hiz = 1;
    g._rthEnd(); g.sound.warn(); g.hud.toastT = Math.min(g.hud.toastT, 0.01);
  }
  // uçulan yolu geriye sarar, sonra güvenli yere koyar
  function geriAdim(dt) {
    const d = g.drone, n = Math.min(S.izN, 80), geri = Math.min(n - 1, 52), u = K(S.t / 0.9, 0, 1), k = Math.round(u * u * (3 - 2 * u) * Math.max(0, geri));
    if (n > 1) {
      const i = ((S.izN - 1 - k) % 80) * 8, I = S.iz;
      d.pos.set(I[i], I[i + 1], I[i + 2]); d.quat.set(I[i + 3], I[i + 4], I[i + 5], I[i + 6]); d.yaw = I[i + 7]; d.pitch = d.roll = 0;
    }
    if (u < 1) return;
    const p = S.p, B = S.B;
    let x = d.pos.x, y = Math.max(d.pos.y, B.y0 + 3), z = d.pos.z, a = d.yaw;
    if (AKRO[p.t] || p.t === 'egim') { x = p.hx != null ? p.hx : p.yer.x; z = p.hz != null ? p.hz : p.yer.z; y = p.alt != null ? B.y0 + p.alt : p.hy; a = p.ya; } else if (p.Y) {
      const q = p.Y, s = Math.max(0, p.sP - 6), i = Math.min(q.n - 1, Math.round(s / q.ds)), P = q.P[i], T = q.T[i];
      x = P[0]; y = P[1]; z = P[2]; a = p.t === 'yol' || p.t === 'tara' ? OG.TUR.yol.yonu(p, d, x, z, T[0], T[2]) : Math.atan2(-T[0], -T[2]);
    } else if (p.t === 'in' || p.t === 'eve') y = Math.max(y, p.hy + 4);
    d.reset(x, y, z, a, true);
    if (UG.fizik && d.arac) UG.fizik.bataryaYenile(d);
    if (S.m.battery) { g.batLeft = (S.m.battery * S.D.pil) / 100; g.batWarned = false; }
    g.safeT = 0.4; g.shake = 0; g.trail.length = 0; S.izN = 0;
    S.kosu.yeniden();
    if (S.izle) S.faz = 'uc'; else { beklet(); mesaj('Geri aldım. ' + (S.ust >= 3 ? 'Zorlandıysan “Yeniden izle”.' : 'Yeniden dene.'), '', 2.2); }
  }

  /* ---------- İzle: anlatım, ağır çekim, dış kamera ---------- */
  function anlatAdim() {
    const p = S.p;
    if (!p) return;
    if (p.ara && S.araN < p.ara.length && p.oran >= p.ara[S.araN][0]) soyle(p.ara[S.araN++][1]);
    if (p.evre && p.ev !== S.ev) {                                                          // hareketin evresi değişti: söz, hız, kısa duraklama
      const v = p.evre[p.ev];
      S.ev = p.ev; S.yavas = v ? v[1] : 1;
      if (v && v[0]) { sus(); soyle(v[0]); S.don = !!v[2]; }
    }
    if (S.don && !konusur()) S.don = false;
  }
  // Dene'de akro: dönüş tamamen pilotundur, hareketin öncesinde ve sonrasında araç kendini düzeltir; öteki akro derslerinde devrilmeden yakalar
  const SERBEST = { tirman: 1, don: 1, yat: 1, cek: 1, dal: 1 };
  function yardim(dt) {
    const p = S.p, d = g.drone;
    if (S.adim !== 1 || !p || S.faz !== 'uc' || mod(S.D) !== 'akro') return;
    if (AKRO[p.t]) { d.mode = SERBEST[p.ev] ? 'akro' : 'denge'; return; }
    if (S.tut > 0) S.tut -= dt; else if (_u.set(0, 1, 0).applyQuaternion(d.quat).y < 0.3) { S.tut = 1; mesaj('Çok yattın, düzeltiyorum. Çubuğu bırak.', 'kotu', 1.4); }
    d.mode = S.tut > 0 ? 'denge' : 'akro';
  }
  const kam = { ilk: true, a: 0, r: 4, el: 0.28, p: new THREE.Vector3() }, KAM = { r: 2.9, yan: 16, el: 17 };
  function kamera(dt) {
    const d = g.drone, c = g.camera, p = S.p, mo = d.model, k = (p && p.kam) || KAM;
    if (g.view !== (S.gor === 'fpv' ? 'fpv' : 'takip')) { g.view = S.gor === 'fpv' ? 'fpv' : 'takip'; g.camSnap = g.fx.cut = true; }
    if (S.gor === 'fpv') { mo.scale.setScalar(1); return; }
    // ağır çekimde fizik adımları seyrek düşer: araya kestirimle dolgu
    const w = d.rates.length(), t = g.state === 'fly' ? g.acc : 0;
    mo.position.addScaledVector(d.vel, t);
    if (w > 0.01 && t > 0) mo.quaternion.multiply(_q.setFromAxisAngle(_v.copy(d.rates).divideScalar(w), w * t));
    const a = (p && AKRO[p.t] ? p.ya : d.yaw) + (k.yan || 0) * DEG, el = (k.el || 15) * DEG, r = k.r || 3.6;
    if (kam.ilk) { kam.a = a; kam.r = r * 1.5; kam.el = el; kam.p.copy(mo.position); kam.ilk = false; g.fx.cut = true; }
    kam.a += U.wrapPi(a - kam.a) * U.damp(0.6, dt); kam.r += (r - kam.r) * U.damp(0.7, dt); kam.el += (el - kam.el) * U.damp(0.7, dt);
    kam.p.lerp(mo.position, U.damp(0.055, dt));
    const ce = Math.cos(kam.el) * kam.r;
    c.position.set(kam.p.x + Math.sin(kam.a) * ce, kam.p.y + Math.sin(kam.el) * kam.r, kam.p.z + Math.cos(kam.a) * ce);
    c.position.y = Math.max(c.position.y, g.world.heightAt(c.position.x, c.position.z) + 0.35);
    c.up.set(0, 1, 0); c.lookAt(kam.p.x, kam.p.y + kam.r * 0.015, kam.p.z);
    const f = c.aspect < 1 ? K((2 * Math.atan((Math.tan(22 * DEG) * 0.9) / c.aspect)) / DEG, 44, 80) : 44;
    if (Math.abs(g.fov - f) > 0.05) { g.fov = c.fov = f; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
    mo.scale.setScalar(K(kam.r / 3 + 0.35, 1.3, 7));                                            // uzaktan bakarken de seçilsin
    M.ghost(mo, false);
  }

  /* ---------- Dene: çubuk okları ve canlı yönlendirme ---------- */
  function oklar(l, r) {
    if (E.okL === l && E.okR === r) return;
    E.okL = l; E.okR = r;
    for (let i = 0; i < 8; i++) { E.okl[0][i].classList.toggle('on', !!(l & (1 << i))); E.okl[1][i].classList.toggle('on', !!(r & (1 << i))); }
  }
  // v: -2 … 2 (iki ok: çok). Bit sırası: yukarı, sağ, aşağı, sol; dört bit yukarısı ikinci ok
  const bit = (v, a, b) => (v > 0 ? a : v < 0 ? b : 0) * (Math.abs(v) > 1 ? 17 : 1);
  function okla(o) { const m = g.input.mode1; oklar(bit(o.yaw, 2, 8) | bit(m ? o.pitch : o.thr, 1, 4), bit(o.roll, 2, 8) | bit(m ? o.thr : o.pitch, 1, 4)); }
  // bir çubukta aynı anda tek ok: küçük olan fark sırasını bekler
  function tekOk(a, b) { const A = S.acik, x = S.bu[a] * (S.onde[a] ? 1.4 : 1), y = S.bu[b] * (S.onde[b] ? 1.4 : 1), k = A[a] && A[b] ? (x >= y ? b : a) : ''; if (k) A[k] = 0; S.onde[a] = A[a]; S.onde[b] = A[b]; }
  // öğretmen olsa ne yapardı? Görme ve tepki payı kadar ilerisi için sorulur, yoksa oklar hep geç kalır
  let on = null;
  function oner(h) {
    const d = g.drone, t = 0.42 * S.hiz, w = d.rates.length();
    if (!S.kosu.p) return;
    if (!on) { on = Object.create(d); on.pos = new THREE.Vector3(); on.vel = new THREE.Vector3(); on.quat = new THREE.Quaternion(); on.son = new THREE.Vector3(); on.iv = new THREE.Vector3(); }
    if (!S.BO) { S.BO = Object.create(S.B); S.BO.d = on; on.son.copy(d.vel); on.iv.set(0, 0, 0); }
    on.iv.lerp(_v.copy(d.vel).sub(on.son).divideScalar(h).clampLength(0, 20), U.damp(0.08, h)); on.son.copy(d.vel);
    on.vel.copy(d.vel); if (d.mode !== 'kolay' && d.mode !== 'spor') on.vel.addScaledVector(on.iv, t);
    on.pos.copy(d.pos).addScaledVector(on.vel, t); on.quat.copy(d.quat); on.yaw = d.yaw + (d.arac ? d.rates.y : d.yawRate) * t;
    if (w > 0.02) on.quat.multiply(_q.setFromAxisAngle(_v.copy(d.rates).divideScalar(w), Math.min(w * t, 0.5)));
    S.kosu.oner(S.BO, h, S.o);
  }
  // e ekseninde fark var: ne yapmalı? o öğretmenin, i pilotun çubuğu
  function yonSozu(e, f, o, i) {
    const m = g.drone.mode, gazli = m === 'denge' || m === 'akro', yat = m === 'akro', birak = Math.abs(o) < S.es[e] * 0.7 && Math.abs(i) > S.es[e];
    if (e === 'thr') return birak ? (gazli ? '{G} çubuğu ortaya getir' : i > 0 ? 'Yükselmeyi bırak' : 'Alçalmayı bırak') : f > 0 ? (gazli ? 'Biraz daha gaz' : 'Biraz yüksel') : gazli ? 'Gazı biraz kıs' : 'Biraz alçal';
    if (e === 'yaw') return birak ? 'Dönmeyi bırak' : f > 0 ? 'Burnunu sağa çevir' : 'Burnunu sola çevir';
    if (e === 'pitch') return birak ? (i > 0 ? 'İleri itmeyi bırak' : 'Geri çekmeyi bırak') : f > 0 ? (i < -0.2 ? 'Geri çekmeyi bırak' : 'Biraz daha ileri') : i > 0.2 ? 'Yavaşla' : 'Biraz geri çek';
    return birak ? (yat ? 'Yatmayı bırak' : 'Yana kaymayı bırak') : f > 0 ? (yat ? 'Sağa yat' : 'Sağa kay') : yat ? 'Sola yat' : 'Sola kay';
  }
  const IYI = { tut: 'Güzel, böyle kal', nisan: 'Güzel, böyle tut', egim: 'Güzel, böyle tut', yol: 'Güzel, çizgidesin', tara: 'Güzel, böyle devam' };
  const PARLA = [['Kamerayı', 'whG'], ['Yakınlaştır', 'whZ'], ['Alev', 'btnTherm'], ['Ev düğme', 'btnHome'], ['göz düğme', 'btnCam']];
  let parlak = '';
  function parla(id) { if (parlak === id) return; if (parlak) $(parlak).classList.remove('ok-parla'); parlak = id; if (id) $(id).classList.add('ok-parla'); }
  function mesaj(m, tur, sn) { S.msj = m; S.msjTur = tur; S.msjT = sn; }
  function yonlendir(dt) {
    const p = S.p, i = g.inp || BOS, d = g.drone;
    let m = '', tur = '', en = '';
    if (S.faz === 'uc' && p) {
      m = yazi((p.tur.ipucu && p.tur.ipucu(p, S.B)) || '');
      if (S.adim === 1 && !g.rth) {
        const k = U.damp(0.18, dt * S.hiz);
        let b = 0;
        const sakin = p.t === 'tut' && p.ic, yanli = p.t === 'tut' && !p.r && Math.hypot(d.vel.x, d.vel.z) < 2.5, yonlu = p.t === 'yol' || p.t === 'nisan' || p.yon != null || AKRO[p.t];
        OG.esik(d, S.es);
        // Ölçütün içindeyken küçük farklar için, irtifa dersinde yavaş kaymalar için, burnun önemsiz olduğu yerde az dönmeler için dürtülmez
        S.es.yaw *= p.t === 'nisan' ? 0.6 / (0.5 + 0.5 * g.zoom) : yonlu ? 1 : 2.5;
        for (const e of EKSEN) {                                                            // fark eşiği aşınca ok yanar, yarıya inince söner
          S.f[e] += (S.o[e] - S.f[e]) * k;
          const f = S.f[e] - i[e], a = Math.abs(f) / S.es[e], v = Math.abs(S.acik[e]);
          S.acik[e] = (yanli && (e === 'pitch' || e === 'roll') || (p.gaz && e === 'thr') ? 0 : a > (v > 1 ? 2.4 : 3) ? 2 : a > (v ? 0.55 : 1) && !sakin ? 1 : 0) * Math.sign(f);
          S.bu[e] = a;
        }
        const m1 = g.input.mode1;
        tekOk('yaw', m1 ? 'pitch' : 'thr'); tekOk('roll', m1 ? 'thr' : 'pitch');
        for (const e of EKSEN) { const s = S.bu[e] * (S.en === e ? 1.5 : 1); if (S.acik[e] && s > b) { b = s; en = e; } }
        S.en = en;
        okla(S.acik);
        if (!m && d.landed && p.t !== 'in' && p.t !== 'eve') m = yazi('Kalk: {g} çubuğu yukarı it'); else if (!m && en) m = yazi(yonSozu(en, S.f[en] - i[en], S.f[en], i[en]));
        if (!m && p.ic && !d.landed && p.oran > 0.02) { m = IYI[p.t] || ''; tur = 'iyi'; }
      }
    } else oklar(0, 0);
    if (d.landed && !g.running) { m = yazi('Hazır olunca {g} çubuğu yukarı it'); tur = 'iyi'; } else if (S.faz === 'bekle') { m = 'Hazır olunca ' + (E.fare ? 'bir uçuş tuşuna bas' : 'çubuğa dokun'); tur = 'iyi'; }
    if (S.faz === 'geri') { m = S.neden + ' Geri alıyorum.'; tur = 'kotu'; } else if (S.msjT > 0) { S.msjT -= dt; m = S.msj; tur = S.msjTur; }
    let id = '';
    if (tur === '' && m) for (const q of PARLA) if (m.indexOf(q[0]) >= 0) id = q[1];
    parla(id);
    // yazı titremesin: yeni söz biraz kalıcı olunca yazılır
    S.ipT -= dt;
    if (m !== S.ipAday) { S.ipAday = m; S.ipA = 0; } else S.ipA += dt;
    if (m !== S.ip && (tur === 'kotu' || S.msjT > 0 || S.faz === 'bekle' || (S.ipT <= 0 && S.ipA > 0.28))) { S.ip = m; S.ipT = 0.7; E.ipucu.textContent = m; E.ipucu.className = 'ok-ipucu ' + tur + (m ? ' on' : ''); }
  }

  /* ---------- göstergeler ---------- */
  function gosterge() {
    const p = S.p;
    if (p && (!S.izle || S.olc)) {
      const pil = S.m.battery ? g.batLeft / S.m.battery : 0;
      const dg = p.t === 'tut' || p.t === 'nisan' ? sayi(p.acc, 1) + ' sn' : pil ? (S.izle ? '%' : 'Pil %') + Math.round(pil * 100) : p.deger || (p.t === 'takla' ? '0°' : '%' + Math.round(p.oran * 100));
      if (E.dg !== dg) E.deger.textContent = E.dg = dg;
      const o = Math.round((pil && S.izle ? pil : p.oran) * 200) / 2;
      if (E.oran !== o) { E.oran = o; E.cubuk.style.transform = 'scaleX(' + o / 100 + ')'; }
      const dis = !p.ic && !AKRO[p.t] && p.t !== 'in' && p.t !== 'eve' ? 'dis' : '';
      if (E.dis !== dis) E.cubuk.className = E.dis = dis;
      const s = S.adim === 2 ? U.fmtTime(g.time).replace(/\.\d+$/, '') : '';
      if (E.sn !== s) E.saat.textContent = E.sn = s;
    }
    const yl = !!(p && p.Y && p.ic), ds = g.view !== 'fpv';
    if (E.ds !== ds) E.kok.classList.toggle('dis', (E.ds = ds));
    if (E.yl !== yl) g.app.classList.toggle('okul-yolda', (E.yl = yl));
    // halka: ölçülen süre doldukça dolar
    const l = p && !S.izle && (p.t === 'tut' || p.t === 'nisan' || p.t === 'egim' || p.t === 'takla') ? p.oran : 0, lk = Math.round(l * 50);
    if (E.lk !== lk) { E.lk = lk; g.hud.lock.style.strokeDashoffset = (251.3 * (1 - lk / 50)).toFixed(1); }
    // istenen yatış: açık turkuaz çizgi; beyaz çizgi aracın kendisi
    const eg = p && p.t === 'egim' && !S.izle && g.view === 'fpv' ? 1 : 0;
    if (E.eg !== eg) { E.eg = eg; E.egim.style.display = eg ? '' : 'none'; }
    if (eg) {
      const d = g.drone, sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), u = _u.set(0, 1, 0).applyQuaternion(d.quat), yan = p.eks === 'yan';
      E.kan[0].setAttribute('transform', 'translate(0 ' + (yan ? 0 : p.aci * 1.1).toFixed(1) + ') rotate(' + (yan ? p.aci : 0) + ')');
      E.kan[1].setAttribute('transform', 'translate(0 ' + K((Math.atan2(-u.x * sy - u.z * cy, u.y) / DEG) * 1.1, -80, 80).toFixed(1) + ') rotate(' + (Math.atan2(u.x * cy - u.z * sy, u.y) / DEG).toFixed(1) + ')');
    }
  }

  /* ---------- oyuna bağlanma ---------- */
  const ek = {
    ad: 'okul',
    kur(oyun) { g = oyun; ui = UG.ui; ekranKur(); menuKur(); },
    yerSec(m) { if (Z) { sil(Z); Z = null; } if (m.okul && UG.anaDunya && g.world !== UG.anaDunya) g.sahaSec(UG.anaDunya); },
    onizle(m) { onizle(m); },
    baslat(m) { kapat(); if (m.okul) kur(m); },
    menu() { kapat(); },
    duraklat() { if (S) { S.yarim = UG.anlat.konusuyor && soz.kalan > 0 ? soz.metin : ''; if (S.izle) g.input.goster(null); } },
    surdur() { if (S && S.yarim) oku(S.yarim); },
    zaman(dt) {
      if (!S) return;
      if (S.faz === 'geri') { S.t += dt; geriAdim(dt); return 0; }
      const h = S.faz !== 'uc' ? 1 : S.don ? 0 : S.yavas;
      S.hiz += (h - S.hiz) * U.damp(0.1, dt);
      if (Math.abs(h - S.hiz) < 0.012) S.hiz = h;
      return S.hiz === 1 ? undefined : dt * S.hiz;
    },
    girdi(h, inp) {
      if (!S || g.state !== 'fly' || S.faz !== 'uc') return S && S.izle ? BOS : undefined;
      if (S.oto) { if (g.rth) return; S.kosu.pilot(h, S.o); return S.o; }
      if (S.adim !== 1) return;
      oner(h);
      if (!S.p || !S.p.gaz || g.drone.landed) return;
      const o = S.karma; o.yaw = inp.yaw; o.pitch = inp.pitch; o.roll = inp.roll; o.thr = OG.irtifaTut(g.drone, S.p.alt ? S.B.y0 + S.p.alt : S.p.hy, 1);   // gaz okulda
      return o;
    },
    fizik(h, inp) {
      if (!S || g.state !== 'fly' || S.faz !== 'uc') return;
      const d = g.drone, k = S.kosu, B = S.B, r = k.olc(h, inp);
      if (B.sinyal > 0) g.signal = Math.max(g.signal, B.sinyal);
      if (r === 'gecti') { if (!S.izle && !S.ana) { g.sound.tag(); if (S.adim === 1 && !k.bitti) mesaj('Tamam, sıradaki', 'iyi', 1.1); } } else if (r === 'hata') { geriAl(k.p.hata); return; } else if (r === 'uyari') { if (!S.izle) mesaj(yazi(k.p.geri), '', 3); k.p.geri = ''; }
      if ((S.izT -= h) <= 0) {                                                              // geri almak için son dört saniyenin izi
        S.izT = 0.05;
        const i = (S.izN++ % 80) * 8, q = d.quat;
        S.iz.set([d.pos.x, d.pos.y, d.pos.z, q.x, q.y, q.z, q.w, d.yaw], i);
        if (S.D.esya) for (const e of S.D.esya) { const y = M.vehicleSize[e[0]] || M.vehicleSize.cip, dx = d.pos.x - e[1], dz = d.pos.z - e[2]; if (d.pos.y - B.y0 < y[2] + 0.2 && Math.hypot(dx, dz) < y[0] * 0.42) { g._crash('arac', d.speed()); return; } }
        if (!S.ana && !S.izle && k.p && k.p.t !== 'eve' && d.pos.distanceTo(k.p.yer) > (k.p.t === 'in' || k.p.t === 'temiz' ? 190 : 75)) { k.hata++; geriAl('Çok uzaklaştın.'); return; }
      }
      if (S.m.battery && g.batLeft < 0.1) { k.hata++; g.batLeft = 0.2; geriAl('Pil bitti.'); }
    },
    carpma(tur) {
      if (!S || S.ana) return;
      if (S.faz !== 'uc') return true;
      S.kosu.hata++;
      geriAl({ yer: 'Yere çarptın.', su: 'Suya düştün.', agac: 'Ağaca çarptın.', kapi: 'Kapıya çarptın.', arac: 'Araca çarptın.' }[tur] || 'Çarptın.');
      return true;
    },
    hud(dt) {
      if (!S) return;
      if (S.faz !== 'geri') S.t += dt;
      sozAdim(dt);
      if (S.ruz) { const t = g.time * 1 + S.t * 0.01, r = S.D.ruzgar, v = r[0] + r[2] * (0.6 * Math.sin(t * 0.9) + 0.4 * Math.sin(t * 2.3 + 1)); S.ruz.set(-Math.sin(r[1] * DEG) * v, 0, Math.cos(r[1] * DEG) * v); }
      if (S.faz === 'sayim' && g.state === 'fly') S.faz = 'uc';
      if (S.faz === 'bekle' && (S.oto ? S.t > 0.15 : S.t > 0.45 && (g.drone.landed || dokundu(dt)))) birak();
      if (S.faz === 'uc' || S.faz === 'bekle' || S.faz === 'sayim') { if (S.p !== S.kosu.p) parcaBasi(); if (S.kosu.bitti && S.faz === 'uc') adimBitti(); }
      if (S.p && !S.ana && S.hedef) { if (S.p.t === 'tut' && S.p.yon != null && !S.p.r) S.hedef.c.set(g.drone.pos.x + Math.sin(S.p.yon * DEG) * 15, g.drone.pos.y, g.drone.pos.z - Math.cos(S.p.yon * DEG) * 15); else S.hedef.c.copy(S.p.yer); }
      if (S.p && S.p.serit) { S.p.serit = false; sil(Z); Z = isaretKur(S.p, S.B.y0, true); }
      if (Z) Z.userData.adim(dt);
      if (S.izle) {
        if (S.faz === 'uc') anlatAdim();
        kamera(dt);
        const o = g.rth || S.faz !== 'uc' ? BOS : S.o;
        for (const e of EKSEN) { const a = Math.abs(o[e]); S.acik[e] = (a > 0.55 ? 2 : a > 0.1 ? 1 : 0) * Math.sign(o[e]); }
        g.input.goster(o); okla(S.acik);
        if (S.p && (S.p.t === 'nisan' || S.p.t === 'tara') && S.faz === 'uc') tekerDondur();
        if (!S.dokun && g.input.held()) { S.dokun = true; g.hud.toast('Şimdi ben uçuyorum. Sıra sana gelecek.', false, 2.4); }
      } else { yardim(dt); yonlendir(dt); }
      if (S.faz === 'geri') g.fx.glitch = Math.max(g.fx.glitch, 0.42);
      gosterge();
    },
    kare(dt) {
      if (S && S.sonra && (S.sonra.t -= dt) <= 0) { const f = S.sonra.f; S.sonra = null; f(); }
      if (!S && Z && g.state === 'menu') Z.userData.adim(dt);
    },
    bitti(r) {
      if (!S || S.adim !== 2 || S.sonuc || !r.ok) return;
      if (S.ana) S.kosu.hata += r.crashes;
      S.faz = 'son'; S.eskiY = durum(S.D).y;
      S.sonuc = OG.puan(S.kosu, S.D, r.t);
      isle(S.D, 4, S.sonuc.yildiz, r.t);
      sus(); parla(''); oklar(0, 0); E.ipucu.className = 'ok-ipucu';
    },
  };
  // öğretmen kamerayı oynatınca tekerler de döner
  let gimE = 0, zoomE = 1;
  function tekerDondur() {
    if (Math.abs(g.gimA - gimE) > 0.05) { gimE = g.gimA; $('whG').style.setProperty('--wy', ((-gimE / 0.45) % 7).toFixed(1) + 'px'); g.hud.gimV.textContent = Math.round(gimE) + '°'; parla('whG'); } else if (Math.abs(g.zoom - zoomE) > 0.004) { zoomE = g.zoom; $('whZ').style.setProperty('--wy', ((-Math.log(zoomE) / 0.012) % 7).toFixed(1) + 'px'); parla('whZ'); } else parla('');
  }

  /* ---------- uçuş ekranı ---------- */
  function ekranKur() {
    UG.css([
      '#okul { position: absolute; inset: 0; pointer-events: none; }',
      '.ok-ust { position: absolute; left: 10px; right: 10px; top: max(8px, var(--st)); display: flex; align-items: center; justify-content: space-between; gap: 8px; }',
      '.ok-ust button { position: relative; display: flex; align-items: center; gap: 5px; height: 36px; padding: 0 10px; border-radius: 11px; background: rgba(5,9,11,.62); border: 1px solid rgba(233,245,243,.2); font-weight: 600; font-size: 13.5px; white-space: nowrap; }',
      '.ok-ust button::after { content: ""; position: absolute; inset: -5px; }',
      '.ok-ust button:active { background: rgba(25,211,197,.28); } .ok-ust svg { width: 16px; height: 16px; stroke: currentColor; fill: none; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }',
      '.ok-adim { list-style: none; margin: 0; padding: 0 12px; height: 36px; display: flex; align-items: center; gap: 13px; border-radius: 11px; background: rgba(5,9,11,.5); font-family: var(--label); font-weight: 600; font-size: 13.5px; color: var(--muted); }',
      '.ok-adim li { display: flex; align-items: center; gap: 5px; } .ok-adim li::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: .55; }',
      '.ok-adim .on { color: var(--turq); } .ok-adim .on::before { opacity: 1; } .ok-adim .ok { color: var(--ink); } .ok-adim .ok::before { background: var(--ok); opacity: 1; }',
      '.ok-orta { position: absolute; inset: calc(max(8px, var(--st)) + 43px) 0 0; display: flex; flex-direction: column; align-items: center; gap: 8px; }',
      '.ok-gorev { width: max-content; max-width: min(calc(100% - 20px), 460px); min-width: min(300px, 80%); padding: 6px 12px 8px; border-radius: 11px; background: rgba(5,9,11,.7); }',
      '.ok-gorev p { margin: 0 0 3px; font-weight: 600; font-size: 15px; line-height: 1.25; text-align: center; text-wrap: balance; }',
      '.ok-olcu { display: flex; align-items: center; justify-content: center; gap: 10px; font-family: var(--label); font-size: 13px; font-variant-numeric: tabular-nums; }',
      '.ok-olcu span { color: #c4d6d6; white-space: nowrap; } .ok-olcu b { font-weight: 600; min-width: 42px; text-align: right; white-space: nowrap; } .ok-olcu b:empty { display: none; }',
      '.ok-olcu i { flex: 1 1 50px; min-width: 36px; height: 5px; border-radius: 3px; background: rgba(233,245,243,.22); overflow: hidden; } .ok-olcu u { display: block; height: 100%; background: var(--turq); transform-origin: 0 50%; transform: scaleX(0); } .ok-olcu u.dis { background: var(--amber); }',
      '.ok-ipucu { position: absolute; left: 50%; bottom: 80px; transform: translateX(-50%); width: max-content; max-width: 88%; padding: 6px 14px 7px; border-radius: 11px; background: var(--turq); color: #022623; font-weight: 600; font-size: 15.5px; line-height: 1.25; text-align: center; text-shadow: none; opacity: 0; transition: opacity .15s; }',
      '#okul.dis .ok-ipucu { position: static; transform: none; }',                           // dışarıdan bakarken drone'u örtmesin: kartın altında
      '.ok-ipucu.on { opacity: 1; } .ok-ipucu.iyi { background: rgba(5,9,11,.72); color: var(--ink); } .ok-ipucu.kotu { background: var(--amber); color: #221500; }',
      '.ok-egim { position: absolute; left: 50%; top: 50%; width: 260px; height: 260px; transform: translate(-50%, -50%); overflow: visible; stroke-linecap: round; }',
      '.ok-perde { position: absolute; inset: 0; z-index: 3; display: grid; align-content: center; justify-items: center; gap: 4px; padding: 0 16px; border-radius: inherit; background: var(--night); text-align: center; text-shadow: none; opacity: 0; transition: opacity .28s; }',
      '.ok-perde.on { opacity: 1; } .ok-perde b { font-family: var(--display); font-weight: 800; font-size: clamp(32px, 10vmin, 46px); line-height: 1; } .ok-perde span { color: var(--muted); font-size: 15px; }',
      // çubuklardaki yön okları
      '.ok-ok { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2; overflow: visible; } .ok-ok path { fill: none; stroke: var(--turq); stroke-width: 6.5; stroke-linecap: round; stroke-linejoin: round; opacity: 0; filter: drop-shadow(0 0 4px rgba(25,211,197,.9)); }',
      '.ok-ok path.on { opacity: 1; }',
      '@media (prefers-reduced-motion: no-preference) { .ok-ok path.on { animation: okNabiz .75s ease-in-out infinite; } .ok-parla { animation: okHale 1s ease-in-out infinite; } }',
      '@keyframes okNabiz { 50% { opacity: .45; } } @keyframes okHale { 50% { box-shadow: 0 0 0 5px rgba(25,211,197,.85); } }',
      '.ok-parla { outline: 3px solid var(--turq); outline-offset: 2px; }',
      // okulda oyunun kendi sayaçları yerine okulun göstergesi vardır
      '#app.okul .hud-top .timer, #app.okul #objChip, #app.okul .objtext, #app.okul #bat { display: none !important; } #app.okul #btnPause { margin-right: auto; }',
      '#app.okul:not(.kumanda) .ok-ust { left: calc(max(12px, var(--sl)) + 50px); right: calc(max(12px, var(--sr)) + 142px); }',
      '#app.okul #tape { top: 54%; } #app.okul .spd { top: 54%; }',
      '#app.okul #altyazi { bottom: calc(var(--gb) + max(12px, var(--sb)) + 10px); max-width: min(calc(100% - var(--gl) - var(--gr) - 24px), 560px); }',
      '#app.okul-ev #altyazi { max-width: min(calc(100% - var(--gl) - var(--gr) - 190px), 460px); }',
      '#app.okul:not(.okul-izle) #altyazi { display: none; }',                               // Dene ve Uygula'da söz üstte yazılı
      '#app.okul-izle .zone, #app.okul-izle .wheel { pointer-events: none; } #app.okul-izle #btnReset, #app.okul-izle #btnCam, #app.okul-izle #btnGim, #app.okul-izle #btnTherm, #app.okul-izle #btnHome { pointer-events: none; opacity: .45; } #app.okul-izle .ok-parla { opacity: 1 !important; }',
      '#app.okul-dis #ret, #app.okul-izle #mark, #app.okul-izle #compass, #app.okul-izle #telem, #app.okul-izle:not(.okul-ev) #map, #app.okul:not(.okul-ev):not(.okul-teker) #telem, #app.okul:not(.okul-izle) #warn { opacity: 0; }',
      '#app.okul:not(.okul-kapi) #mark.in, #app.okul-yolda #mark { display: none; }',       // okulun hedefi zaten ışıklı: işaret yalnız ekranın dışını gösterir
      '#app.okul-teker:not(.kumanda):not(.is-menu) .wheel { display: block; position: absolute; top: calc(max(8px, var(--st)) + 58px); width: 34px; height: 92px; border-radius: 9px; background: repeating-linear-gradient(180deg, #666c73 0 3px, #24272b 3px 7px); background-position: 0 var(--wy, 0px); box-shadow: inset 0 0 0 2px #0b0c0e, inset 11px 0 12px -6px rgba(0,0,0,.8), inset -11px 0 12px -6px rgba(0,0,0,.8); pointer-events: auto; touch-action: none; }',
      '#app.okul-teker:not(.kumanda) .wheel::after { content: attr(data-l); position: absolute; left: 50%; top: 100%; transform: translateX(-50%); margin-top: 4px; font: 600 10px var(--label); color: var(--ink); } #app.okul-teker:not(.kumanda) #whG { right: calc(max(12px, var(--sr)) + 52px); } #app.okul-teker:not(.kumanda) #whZ { right: max(12px, var(--sr)); }',
      '#app.okul-izle:not(.is-menu) #warn { bottom: auto; top: calc(max(8px, var(--st)) + 88px); }',   // öğretmen uçururken uyarı altyazının değil, ölçü kartının yanında durur
      '@media (orientation: portrait) {',
      '  #app.okul:not(.kumanda) .ok-ust { left: max(10px, var(--sl)); right: max(10px, var(--sr)); top: calc(max(8px, var(--st)) + 50px); } #app.okul:not(.kumanda) .ok-orta { top: calc(max(8px, var(--st)) + 93px); }',
      '  #app.okul:not(.kumanda) .ok-ipucu, #app.okul:not(.kumanda) #altyazi { bottom: 33%; } #app.okul.kumanda .ok-ipucu { bottom: 146px; }',
      '  #app.okul #tape { top: 45%; } #app.okul .spd { top: max(26%, 186px); } #app.okul-izle:not(.is-menu) #warn { top: calc(max(8px, var(--st)) + 138px); }',
      '}',
      // menü: ders listesi ve kart
      '.ok-bas { display: grid; grid-template-columns: 1fr auto; gap: 5px 10px; padding: 2px 8px 6px; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; } .ok-bas b { color: var(--ink); font-weight: 600; } .ok-bas i { grid-column: 1 / -1; height: 4px; border-radius: 2px; background: var(--line); overflow: hidden; } .ok-bas u { display: block; height: 100%; background: var(--turq); }',
      '.ok-yl { display: inline-flex; gap: 1px; } .ok-yl svg { width: 15px; height: 15px; fill: none; stroke: var(--muted); stroke-width: 1.8; stroke-linejoin: round; opacity: .6; } .ok-yl svg.d { fill: var(--amber); stroke: var(--amber); opacity: 1; }',
      '.row .st .ok-sira { color: var(--turq); }',
      '.ok-sec { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; } .ok-sec button { min-height: 48px; padding: 4px 6px 5px; border-right: 1px solid var(--line); background: var(--panel-2); } .ok-sec button:last-child { border-right: 0; } .ok-sec button:active { background: var(--line); }',
      '.ok-sec b { display: block; font-weight: 600; font-size: 15px; line-height: 1.25; } .ok-sec small { display: flex; justify-content: center; font-size: 12px; line-height: 1.3; color: var(--muted); } .ok-sec .ok small { color: var(--ok); } .ok-sec .ok-yl svg { width: 14px; height: 14px; }',
      // sonuç
      '#okSonuc { display: none; } #result.okul #okSonuc { display: grid; gap: 10px; } #result.okul .res-top, #result.okul #rStats, #result.okul #rBilgi, #result.okul #rNext { display: none !important; }',
      '.ok-puan { display: flex; align-items: center; gap: 16px; } .ok-puan .ok-yl { gap: 4px; } .ok-puan .ok-yl svg { width: 42px; height: 42px; } .ok-puan p { margin: 0; font-size: 15px; line-height: 1.35; text-wrap: pretty; }',
      '.ok-tab { display: grid; grid-template-columns: 22px auto 1fr; align-items: center; gap: 7px 9px; font-size: 14.5px; font-variant-numeric: tabular-nums; } .ok-tab span { color: #c4d6d6; } .ok-tab svg { width: 19px; height: 19px; fill: none; stroke: var(--muted); stroke-width: 1.8; stroke-linejoin: round; } .ok-tab svg.d { fill: var(--amber); stroke: var(--amber); }',
      '@media (max-width: 460px) { .ok-puan { gap: 12px; } .ok-puan .ok-yl svg { width: 32px; height: 32px; } }',
    ].join('\n'));
    const kok = document.createElement('div');
    kok.id = 'okul'; kok.hidden = true;
    kok.innerHTML = '<div class="ok-orta"><div class="ok-gorev" hidden><p></p><div class="ok-olcu"><span></span><i><u></u></i><b></b><b></b></div></div><div class="ok-ipucu" role="status"></div></div>' +
      '<svg class="ok-egim" viewBox="-130 -130 260 260" style="display:none"><g><path d="M-92 0H92" stroke="#19d3c5" stroke-width="15" opacity=".5"/></g><g><path d="M-92 0H-22M22 0H92M-22 0L0 13L22 0" fill="none" stroke="#fff" stroke-width="4"/></g></svg>' +
      '<div class="ok-perde"><b></b><span></span></div>' +
      '<div class="ok-ust"><button id="okYine"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.600-5.900"/><path d="M4 4v5h5"/></svg>Yeniden izle</button><ol class="ok-adim"><li>İzle</li><li>Dene</li><li>Uygula</li></ol><button id="okAtla">Atla<svg viewBox="0 0 24 24"><path d="M6 5l8 7-8 7M18 5v14"/></svg></button></div>';
    $('hud').appendChild(kok);
    const q = (s) => kok.querySelector(s), b = kok.querySelectorAll('.ok-olcu b');
    E = { kok, gorev: q('.ok-gorev'), soz: q('.ok-gorev p'), olcut: q('.ok-olcu span'), cubuk: q('.ok-olcu u'), deger: b[0], saat: b[1], ipucu: q('.ok-ipucu'), egim: q('.ok-egim'), kan: kok.querySelectorAll('.ok-egim g'), perde: q('.ok-perde'), perdeB: q('.ok-perde b'), perdeA: q('.ok-perde span'), adimlar: Array.from(kok.querySelectorAll('li')), okl: [], fare: !!(window.matchMedia && matchMedia('(pointer: fine)').matches && !('ontouchstart' in window)) };
    for (const s of document.querySelectorAll('#pads .stick')) {
      s.insertAdjacentHTML('beforeend', '<svg class="ok-ok" viewBox="-50 -50 100 100"><path d="M-9 -34L0 -43L9 -34"/><path d="M34 -9L43 0L34 9"/><path d="M-9 34L0 43L9 34"/><path d="M-34 -9L-43 0L-34 9"/><path d="M-8 -23L0 -31L8 -23"/><path d="M23 -8L31 0L23 8"/><path d="M-8 23L0 31L8 23"/><path d="M-23 -8L-31 0L-23 8"/></svg>');
      E.okl.push(s.lastChild.querySelectorAll('path'));
    }
    $('okYine').addEventListener('click', (e) => { e.currentTarget.blur(); yenidenIzle(); });
    $('okAtla').addEventListener('click', (e) => { e.currentTarget.blur(); atla(); });
    // "geri al" düğmesi derste okulun geri almasını kullanır
    const eski = g.manualReset;
    g.manualReset = function () { if (!S || S.ana) eski.call(g); else if (!S.izle) geriAl(''); };
  }

  /* ---------- menü: Eğitim sekmesi ---------- */
  function onizle(m) {
    sil(Z); Z = null;
    if (!m.okul) return;
    const D = ders(m.ders), y = D.yer, w = g.world, q = y.pad ? w.pads[y.pad] : y, y0 = q.y != null ? q.y : w.zemin(q.x, q.z);
    if (S) return;
    Z = new THREE.Group();
    const L = D.uygula || D.dene, A = [], kutu = new THREE.Box3();
    kutu.expandByPoint(_v.set(q.x, y0, q.z));
    if (!m.steps.length) for (const v of L) {
      const p = Object.assign({}, v), pd = v.pad ? w.pads[v.pad] : null, e = v.t === 'eve' ? w.pads[D.ev] : null;
      p.hx = pd ? pd.x : e ? e.x : v.x != null ? v.x : q.x; p.hz = pd ? pd.z : e ? e.z : v.z != null ? v.z : q.z; p.hy = v.t === 'in' || v.t === 'eve' ? y0 : y0 + (v.alt || 0);
      if (v.t === 'in' && pd && !v.r) p.r = pd.r;
      if (v.t === 'temiz') continue;
      if (v.t === 'yol' && v.sekil) p.Y = OG.yolKur(OG.SEKIL[v.sekil](v, { y0 }), v);
      if (p.Y) for (const n of p.Y.P) kutu.expandByPoint(_v.fromArray(n)); else kutu.expandByPoint(_v.set(p.hx, p.hy, p.hz));
      const k = isaretKur(p, y0, false); A.push(k.userData.adim); Z.add(k);
    }
    const es = esyaKur(D, y0); if (es) Z.add(es);
    Z.userData.adim = (dt) => { for (const f of A) f(dt); };
    g.stage.add(Z);
    if (m.steps.length) return;
    kutu.getCenter(_v); kutu.getSize(_u);
    g.pv = { orbit: true, x: _v.x, z: _v.z, r: K(Math.max(_u.x, _u.z) * 0.8 + 26, 34, 90), y: K(y0 + _u.y * 0.35, y0 - 8, y0 + 26) };
  }
  const ilkAdim = (d) => (d.a & 4 ? 2 : d.a & 2 ? 2 : d.a & 1 ? 1 : 0);                      // büyük düğme kaldığı yerden sürdürür
  function sec(D) {                                                                          // ders seç: kart ve arkadaki önizleme değişir
    secili = D;
    const st = U.store.load(); kayit().son = D.id; st.cat = 'egitim'; st.sel = 'e1'; U.store.save();
    ui.sel = 'e1'; ui.cat = 'egitim'; ui.m = gorev(D, D.gorev ? 2 : ilkAdim(durum(D)));
    for (const b of document.querySelectorAll('#mList .row')) b.setAttribute('aria-current', b._ders === D ? 'true' : 'false');
    ui._card();
    g.preview(ui.m);
  }
  function liste(el) {
    const I = ilerleme(), son = siradaki(null);
    let h = '', no = 0;
    el.innerHTML = '<li class="ok-bas"><span>Uçuş okulu</span><b>' + I.biten + ' / ' + I.toplam + '</b><i><u style="width:' + (100 * I.biten) / I.toplam + '%"></u></i></li>';
    let simdi = null;
    for (const D of UG.DERSLER) {
      const b = bolum(D), d = durum(D);
      if (b.ad !== h) { h = b.ad; const li = document.createElement('li'); li.className = 'bolum'; li.textContent = h; el.appendChild(li); }
      const li = document.createElement('li'), s = document.createElement('button');
      s.className = 'row'; s._ders = D; s.setAttribute('aria-current', D === secili ? 'true' : 'false');
      s.innerHTML = '<span class="n">' + ++no + '</span><span><span class="nm"></span><span class="meta"></span></span><span class="st">' + (d.a & 4 ? yildizlar(d.y) : D === son ? '<span class="ok-sira">Sıradaki</span>' : d.a & 2 ? 'Denendi' : d.a & 1 ? 'İzlendi' : '') + '</span>';
      s.querySelector('.nm').textContent = D.ad; s.querySelector('.meta').textContent = D.kisa;
      s.addEventListener('click', () => sec(D));
      li.appendChild(s); el.appendChild(li);
      if (D === secili) simdi = li;
    }
    if (simdi) el.scrollTop = Math.max(0, simdi.offsetTop - el.offsetTop - el.clientHeight / 2 + 24);   // seçili ders görünür kalsın
  }
  function kart() {
    const D = secili, d = durum(D), a = ilkAdim(d), k = UG.ARACLAR[arac(D)], out = ['Araç <b>' + k.ad + '</b>', 'Yardım <b>' + UG.MODES[mod(D)].ad + '</b>'];
    if (D.atmo) out.push('Hava <b>' + UG.ATMO[D.atmo].ad + '</b>'); else if (D.ruzgar) out.push('Hava <b>Rüzgârlı</b>');
    if (d.t) out.push('En iyi <b>' + U.fmtTime(d.t) + '</b>');
    $('cName').textContent = D.ad; $('cDesc').textContent = D.acik;
    $('cStats').innerHTML = out.map((s) => '<span>' + s + '</span>').join('');
    const T = [['İzle', d.a & 1 ? 'İzlendi' : 'Öğretmen uçar'], ['Dene', d.a & 2 ? 'Tamam' : 'Sen uçarsın'], ['Uygula', d.a & 4 ? yildizlar(d.y) : 'Yıldız kazan']];
    T.forEach((t, i) => { const b = E.sec.children[i]; b.className = d.a & (1 << i) ? 'ok' : ''; b.innerHTML = '<b>' + t[0] + '</b><small>' + t[1] + '</small>'; });
    ui.basYaz(d.a & 4 ? 'Yeniden uygula' : a === 0 ? 'Derse başla' : a === 1 ? 'Sıra sende: dene' : 'Uygulamaya geç');
    return true;
  }
  function menuKur() {
    const st = U.store.load();
    secili = ders(kayit().son) || siradaki(null);
    if (durum(secili).a & 4) secili = siradaki(secili);
    E.sec = document.createElement('div'); E.sec.className = 'ok-sec'; E.sec.hidden = true;
    for (let i = 0; i < 3; i++) { const b = document.createElement('button'); b.addEventListener('click', () => basla(secili, i)); E.sec.appendChild(b); }
    $('btnStart').parentNode.insertBefore(E.sec, $('btnStart'));
    const kartCiz = ui._card;
    ui._card = function () { E.sec.hidden = ui.cat !== 'egitim'; kartCiz.call(ui); };
    ui.sekmeler.egitim = {
      liste, kart,
      ac() { sec(secili); },
      basla() { if (!ui.m.okul) return; basla(secili, ilkAdim(durum(secili))); return true; },   // ham eğitim görevi seçilmişse oyun kendi başlatır
    };
    // sonuç penceresi: okulun değerlendirmesi
    E.sonuc = document.createElement('div'); E.sonuc.id = 'okSonuc';
    $('rStats').parentNode.insertBefore(E.sonuc, $('rStats'));
    E.ileri = document.createElement('button'); E.ileri.className = 'btn go'; E.ileri.textContent = 'Sıradaki ders'; E.ileri.hidden = true;
    E.ileri.addEventListener('click', () => { const n = siradaki(S ? S.D : secili); basla(n, durum(n).a & 1 ? 1 : 0); });
    $('rRetry').parentNode.insertBefore(E.ileri, $('rMenu'));
    const goster = ui.showResult;
    ui.showResult = function (r) { goster.call(ui, r); sonuc(); };
    // "ilerlemeyi sil" okulu da temizler
    $('btnWipe').addEventListener('click', () => { const f = ui._onay; if (f) ui._onay = () => { delete U.store.load().okul; f(); secili = UG.DERSLER[0]; if (ui.cat === 'egitim' && g.state === 'menu') { ui._list(); sec(secili); } }; });
    if (ui.cat === 'egitim' && st.sel !== 'yok') { ui._list(); sec(secili); }
  }

  /* ---------- değerlendirme ---------- */
  const OVGU = { tut: 'Yerini çok iyi korudun', yol: 'Çizgide çok iyi kaldın', in: 'Tam yerine indin', nisan: 'Hedefi ortada çok iyi tuttun', tara: 'Alanı düzenli taradın', egim: 'Açıları tam tutturdun', takla: 'İrtifanı iyi korudun', yarim: 'İrtifanı iyi korudun', dalis: 'Zamanında toparladın', girdap: 'Girdaptan çabuk çıktın', temiz: 'Sinyali çabuk kurtardın', eve: 'Eve şaşırmadan döndün', gorev: 'Kapıların ortasından geçtin' };
  function sonuc() {
    const P = S && S.sonuc, o = !!P;
    $('result').classList.toggle('okul', o); E.ileri.hidden = !o;
    if (!o) return;
    const D = S.D, tur = (S.kosu.gecen[0] || S.kosu.p || { t: 'yol' }).t, iyi = D.gorev === 'e1' ? 'Adımları sırasıyla yaptın' : OVGU[tur], y = P.y;
    const kotu = !y[0] ? (P.hata ? 'Bir dahakine hiç geri almadan bitirmeyi dene.' : 'Çizginin, kürenin ya da dairenin ortasına daha yakın kal.') : !y[1] ? 'Çubukları daha yavaş ve küçük oynat.' : !y[2] ? 'Şimdi biraz daha akıcı uç: hedef ' + Math.round(P.hedef) + ' saniye.' : '';
    const bas = y[0] ? iyi + '.' : y[1] ? 'Çubukları yumuşak kullandın.' : y[2] ? 'Çabuk bitirdin.' : 'Dersi bitirdin.';
    const isabet = P.hata ? P.hata + ' kez geri alındı' : P.birim ? 'ortalama ' + sayi(P.sapma, P.sapma < 9.95 ? 1 : 0) + (P.birim === '°' ? '° sapma' : ' m sapma') : P.y[0] ? 'hedefin içinde' : 'hedeften uzak';
    const S3 = (i) => YILDIZ.replace('<svg', y[i] ? '<svg class="d"' : '<svg');
    $('rTitle').textContent = D.ad;
    E.sonuc.innerHTML = '<div class="ok-puan">' + yildizlar(P.yildiz) + '<p>' + bas + ' ' + (kotu || 'Üç yıldızın üçünü de aldın.') + '</p></div><div class="ok-tab">' +
      S3(0) + '<b>İsabet</b><span>' + isabet + '</span>' + S3(1) + '<b>Yumuşaklık</b><span>' + (P.ani ? P.ani + ' sert hareket' : 'sert hareket yok') + '</span>' + S3(2) + '<b>Süre</b><span>' + sayi(P.t, 1) + ' sn, hedef ' + Math.round(P.hedef) + ' sn</span></div>';
    $('rRetry').className = P.yildiz < 2 ? 'btn go' : 'btn'; E.ileri.className = P.yildiz < 2 ? 'btn' : 'btn go';
  }

  UG.okul = { ac: (id, adim) => { const D = ders(id); if (D) basla(D, adim || 0); }, ilerleme, oto: false, get acik() { return !!S; }, get izle() { return !!(S && S.izle); }, get ders() { return S ? S.D.id : null; }, durum: () => S };
  UG.ekler.unshift(ek);                                                                     // ders sürerken girdi, zaman ve çarpışmada ilk söz okulundur
})();
