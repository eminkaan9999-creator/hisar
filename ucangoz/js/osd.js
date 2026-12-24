/* HİSAR UÇAN GÖZ — pilot ekranı ve görüntü bağlantısı
   Kamerası gövdeye sabit araçlarda kendiliğinden açılır; keşif dronunun göstergeleri aynen kalır.
   UG.baglanti  {lq 0..100, dbm, pay / gpay (kumandanın ve görüntünün dB payı), parazit 0..1, engel dB, uzak m, kopuk, gps, analog, butce(…)}
   UG.osd       {acik, ozet {sure, enUzak, enHiz, enIrtifa, enAkim, mah, enAzLq}, mesaj(metin, sn, renk), yenile()} */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, DEG = Math.PI / 180;
  UG.ayarVarsayilan.osd = 'oto';                             // oto | acik | kapali
  UG.ayarVarsayilan.goruntu = 'oto';                         // oto (araca göre) | hd | analog
  const $ = (id) => document.getElementById(id);

  /* ================= bağlantı bütçesi ================= */
  // açık alanda menzil: g görüntünün, k kumandanın bittiği uzaklık (m); f kumandanın frekansı (MHz); esik: kumandanın koptuğu sinyal (dBm)
  const TELSIZ = {
    minik: { g: 300, k: 500, f: 2400, esik: -98 },           // 25 mW, kıl anten
    cember: { g: 750, k: 1200, f: 2400, esik: -98 },         // 200 mW
    bes: { g: 1500, k: 2400, f: 2400, esik: -98 },           // 600 mW
    uzak: { g: 5600, k: 8500, f: 868, esik: -106 },          // 1 W, yerde yönlü anten
    yedi: { g: 7500, k: 11000, f: 868, esik: -106 },         // 1,6 W, yerde yönlü anten
  };
  const telsiz = (k) => (k.govde === 'cember' ? (k.boy < 2.8 ? TELSIZ.minik : TELSIZ.cember) : k.govde === 'uzun' ? (k.boy > 6 ? TELSIZ.yedi : TELSIZ.uzak) : k.govde === 'agir' ? TELSIZ.uzak : TELSIZ.bes);
  const DALGA_G = Math.sqrt(299.79 / 5800);                  // görüntü 5,8 GHz: dalga boyunun karekökü (m)

  // tepe ya da çatı arkasında kırınım kaybı (dB). v: engelin görüş hattına göre yeri (0: hatta değiyor, artı: kapatıyor)
  const kirinim = (v) => (v < -0.78 ? 0 : 6.9 + 20 * Math.log10(Math.sqrt((v - 0.1) * (v - 0.1) + 1) + v - 0.1));
  const tavan = (L, t) => t * (1 - Math.exp(-L / t));        // yansımalar gölgeyi biraz doldurur: kayıp sonsuza gitmez

  /* t: TELSIZ kaydı, D uzaklık (m), q engel (yolu kapatan en kötü noktanın dalga boyundan bağımsız ölçüsü), agl yerden yükseklik,
     ant anten yönü kaybı (dB), saha: eğitim sahasındaki güçlü yer istasyonu. Sonuç out'a yazılır. */
  function butce(t, D, q, agl, ant, saha, out) {
    const eg = tavan(kirinim(q / DALGA_G), 22), ek = tavan(kirinim(q / Math.sqrt(299.79 / t.f)), t.f < 1000 ? 11 : 14);
    const kr = (4 * 1.8 * Math.max(0.3, agl)) / 0.0517, al = Math.min(12, 10 * Math.log10(1 + (D / kr) * (D / kr)));    // yere yakın uçuşta yerden yansıyan dalga sinyali söndürür
    out.gpay = 20 * Math.log10(t.g / D) - ant - (saha ? 0.5 * (eg + al) - 12 : eg + al);
    out.pay = 20 * Math.log10(t.k / D) - ant - (saha ? 0.5 * (ek + 0.6 * al) - 12 : ek + 0.6 * al);
    if (saha) { out.gpay = Math.max(out.gpay, 7); out.pay = Math.max(out.pay, 6); }
    out.engel = eg;
    return out;
  }
  const lqBul = (pay) => 100 / (1 + Math.exp(-(pay - 1.5) * 1.15));

  const B = (UG.baglanti = { lq: 100, dbm: -45, pay: 40, gpay: 40, parazit: 0, engel: 0, uzak: 0, kopuk: false, gps: false, analog: false, butce, telsiz, lqBul });
  const olcum = { pay: 40, gpay: 40, engel: 0 };
  const son = { thr: 0, yaw: 0, pitch: 0, roll: 0, gaz: null, gercek: false }, KES = { thr: -1, yaw: 0, pitch: 0, roll: 0, gaz: 0, gercek: true };
  const _u = new THREE.Vector3();
  let T = null, olcT = 0, olcN = 0, kotu = 0, iyi = 0, yerde = 0;

  // saniyede 6 kez: evdeki anten ile araç arasındaki yolu tarar
  function yolOlc() {
    const G = UG.game, w = G.world, p = G.drone.pos, H = G.home, su = w.suY(H.x, H.z);
    const ay = Math.max(w.surfaceBelow(H.x, H.z, H.y + 1), su == null ? -1e9 : su) + 2;                                  // pilotun elindeki anten
    const dx = p.x - H.x, dy = p.y - ay, dz = p.z - H.z, L = Math.hypot(dx, dz), D = Math.max(2, Math.hypot(L, dy));
    let q = -9;
    if (L > 4) {
      const n = U.clamp(Math.ceil(L / 9), 4, 90), kay = (olcN++ * 0.618) % 1;                                            // örnekler her seferinde kayar: ince duvar da yakalanır
      for (let i = 0; i < n; i++) {
        const t = U.clamp((i + kay) / n, 0.006, 0.994);
        q = Math.max(q, (w.surfaceBelow(H.x + dx * t, H.z + dz * t, 1e9) - ay - dy * t) * Math.sqrt(2 / (t * (1 - t) * L)));
      }
      if (q < 0 && w.gercek && w.losBlocked(H.x, ay, H.z, p.x, p.y, p.z)) q = 0.09;                                     // ağaç gibi üstten görünmeyen engel
    }
    // antenler: aracınki gövdeye dik, yerdeki düşey; tepeden ya da çok yatıkken zayıflar
    _u.set(0, 1, 0).applyQuaternion(G.drone.quat);
    const c = (_u.x * dx + _u.y * dy + _u.z * dz) / D, ant = -20 * Math.log10(Math.max(0.4, Math.sqrt(Math.max(0, 1 - c * c)))) - 20 * Math.log10(Math.max(0.6, L / D));
    B.uzak = L;
    butce(T, D, q, G.env.agl, ant, !w.gercek, olcum);
  }

  // kumanda bağlantısı kopunca: GPS'li araç eve döner, ötekiler motorları keser
  function kop() {
    const G = UG.game;
    B.kopuk = true; iyi = 0; yerde = 0;
    G.input.kopuk = true;                                    // çubuklar araca ulaşmıyor
    if (B.gps) { G.drone.mode = 'kolay'; if (!G.rth && !G.drone.landed) { G.rth = { t: 0 }; G.hud.home.classList.add('on'); } }
    else { G._rthEnd(); G.drone.mode = 'akro'; }
    G.sound.warn();
    if (!acik) G.hud.toast(kopukYazi(), true, 4);
  }
  function bagla(duyur) {
    if (!B.kopuk) return;
    const G = UG.game;
    B.kopuk = false; kotu = 0;
    G.input.kopuk = false;
    G._rthEnd();
    G.drone.mode = G.modu();
    if (B.gps) G.input.yakala();                             // havada asılı kalan araçta gaz çubuğu önce yerini bulsun; düşen araçta gaz hemen pilota geçer
    if (!duyur) return;
    G.sound.tag();
    if (acik) mesaj('BAĞLANTI GELDİ, KUMANDA SENDE', 2.6, 3); else G.hud.toast('Bağlantı geldi, kumanda sende', false, 2.6);
  }
  const kopukYazi = () => (B.gps ? 'SİNYAL KOPTU, EVE DÖNÜYOR' : 'SİNYAL KOPTU, MOTORLAR DURDU');

  function baglantiKare(dt) {
    const G = UG.game, d = G.drone;
    if (!T) return;
    olcT -= dt;
    if (olcT <= 0) { olcT = 1 / 6; yolOlc(); }
    const k = U.damp(0.22, dt), s = G.time * 1.0 + d.pos.x * 0.9 + d.pos.z * 1.3, solma = (Math.sin(s) + Math.sin(s * 2.7 + 1)) * (0.5 + Math.min(1.6, olcum.engel * 0.09));   // çok yollu yayılma: hareket ettikçe oynar
    const kenar = G.sinirK * G.sinirK * 26;                                                                             // uçuş sınırına yaklaşınca ekranda da zayıflar
    B.pay += (olcum.pay - B.pay) * k; B.gpay += (olcum.gpay - B.gpay) * k; B.engel += (olcum.engel - B.engel) * k;
    const pay = B.pay + solma, gp = B.gpay + solma;
    B.lq = Math.round(lqBul(pay - kenar));
    B.dbm = Math.round(T.esik + Math.min(pay - kenar, -T.esik - 38));
    B.parazit = B.analog ? U.clamp(0.9 * Math.exp(-Math.max(gp, -1) / 6) - 0.03, 0, 1) : U.smoothstep(5, -1, gp);
    G.baglanti = U.smoothstep(4.5, -2, gp);
    G.fx.parazit = B.parazit;
    // güvenli davranış
    if (G.state !== 'fly' || G.bot) { if (B.kopuk) bagla(false); kotu = 0; return; }
    const lq = lqBul(pay);
    if (!B.kopuk) { kotu = lq < 8 ? kotu + dt : 0; if (kotu > 1) kop(); return; }
    iyi = lq > 25 ? iyi + dt : 0;
    if (iyi > 0.5) { bagla(true); return; }
    yerde = d.landed ? yerde + dt : 0;
    if (yerde > 3) { bagla(false); G._respawn(); mesaj('GÜVENLİ NOKTAYA DÖNÜLDÜ', 2.6, 0); if (!acik) G.hud.toast('Sinyal koptu, güvenli noktaya dönüldü', true, 3); }
  }

  /* ================= görüntünün bozulması ================= */
  // analogda ince kar, kopuk çizgiler ve kayan bantlar; sayısalda donup parçalanan bloklar. Keşif dronunda oyunun eski karlanması sürer
  const KW = 320, KH = 180, BW = 64, BH = 36, rast = (n) => (Math.random() * n) | 0;
  let karA = 0, karT = 0, karS = 0, karO = 0, doku = null, kucuk = null;
  function karKur(ac) {
    const h = UG.game.hud, e = h.staticEl;
    if ((e.width === KW) !== ac) { e.width = ac ? KW : 96; e.height = ac ? KH : 54; e.style.opacity = karO = karA = h.cache.st = 0; }
    if (!ac || doku) return;
    doku = document.createElement('canvas'); doku.width = KW * 2; doku.height = KH * 2;
    kucuk = document.createElement('canvas'); kucuk.width = BW; kucuk.height = BH;
    const g = doku.getContext('2d'), im = g.createImageData(KW * 2, KH * 2), D = im.data;
    for (let i = 0, v = 0, o = 0; i < D.length; i += 4) {
      if (Math.random() < 0.6) { v = Math.random() < 0.5 ? 240 : 12; o = Math.pow(Math.random(), 1.6) * 240; }          // her tane yatayda birkaç nokta sürer
      D[i] = D[i + 1] = D[i + 2] = v; D[i + 3] = o;
    }
    g.putImageData(im, 0, 0);
  }
  function karCiz(dt) {                                      // kare tuvale çizildikten hemen sonra
    const G = UG.game, e = G.hud.staticEl, g = G.hud.sctx, ic = G.view === 'fpv' || G.state === 'crash';
    let a = ic ? U.clamp(karA / (G.post ? 0.41 : 0.75), 0, 1) : 0;                                                       // oyunun verdiği karlanma 0..0,75 (görüntü işleme açıkken daha az)
    if (ic && B.analog && G.state !== 'crash') a = Math.max(a, B.parazit * 0.55);
    const o = a < 0.03 ? 0 : B.analog ? Math.min(1, 0.25 + a) : 1;
    if (o !== karO) e.style.opacity = karO = o;
    karT -= dt; karS += dt;
    if (!o || karT > 0) return;
    g.clearRect(0, 0, KW, KH);
    if (B.analog) {
      karT = 0.03;
      g.globalAlpha = a; g.drawImage(doku, -rast(KW), -rast(KH));
      if (a > 0.45) { g.globalAlpha = (a - 0.45) * 1.4; g.drawImage(doku, -rast(KW), -rast(KH)); }
      for (let i = 0; i < 3; i++) {                          // aşağı kayan bantlar
        const y = ((karS * (26 + i * 17) + i * 71) % (KH + 40)) - 40, h = 10 + i * 9;
        g.globalAlpha = a * 0.8; g.drawImage(doku, rast(KW), rast(KH), KW / 2, h, 0, y, KW, h);
      }
      g.globalAlpha = 1;
      for (let i = (a * a * 16) | 0; i > 0; i--) { g.fillStyle = Math.random() < 0.7 ? 'rgba(245,250,250,0.7)' : 'rgba(0,0,0,0.7)'; g.fillRect(rast(KW) - 60, rast(KH), 24 + rast(150), 1 + rast(2)); }
      g.fillStyle = 'rgba(150,158,160,' + (a * a * 0.4).toFixed(2) + ')'; g.fillRect(0, 0, KW, KH);                       // renk ve karşıtlık uçar
      return;
    }
    karT = 0.06 + Math.random() * 0.2 * a;
    kucuk.getContext('2d').drawImage($('view'), 0, 0, BW, BH);
    g.imageSmoothingEnabled = false;
    const k = KW / BW;
    for (let i = (a * a * 120 + a * 9) | 0; i > 0; i--) {    // eski ya da yanlış yerden gelen bloklar
      const w = 2 + rast(6 + a * 18), h = Math.random() < 0.3 ? 2 : 1, x = rast(BW - w), y = rast(BH - h);
      g.drawImage(kucuk, U.clamp(x + rast(13) - 6, 0, BW - w), U.clamp(y + rast(7) - 3, 0, BH - h), w, h, x * k, y * k, w * k, h * k);
      if (i % 9 === 0) { g.fillStyle = i % 2 ? 'rgba(18,40,34,0.45)' : 'rgba(170,190,180,0.28)'; g.fillRect(x * k, y * k, w * k, h * k); }
    }
  }

  /* ================= harfler ================= */
  // her harf: en, sonra satır başına iki hane (36 tabanında nokta deseni). Küçük yazı 10, iri rakam 16 satır.
  const KUCUK = {
    0: '71q3j2r2r2r2r2r2r3j1q', 1: '60c0s1o0c0c0c0c0c1r1r', 2: '71q3j2r03070u1k343j3j', 3: '71q3j2r030u0v032r3j1q', 4: '7070f0r1f2r3j3j030303', 5: '73j3j2o3i3j03032r3j1q', 6: '71q3j2o3i3j2r2r2r3j1q',
    7: '73j3j0306060c0c0o0o0o', 8: '71q3j2r2r1q3j2r2r3j1q', 9: '71q3j2r2r2r3j1r033j1q', A: '70s1q3b2r2r3j3j2r2r2r', B: '73i3j2r2r3i3j2r2r3j3i', C: '71q3j2r2o2o2o2o2r3j1q', D: '73g3i2v2r2r2r2r2v3i3g',
    E: '61r1r1c1c1q1q1c1c1r1r', F: '61r1r1c1c1q1q1c1c1c1c', G: '71q3j2r2o2o33332r3j1q', H: '72r2r2r2r3j3j2r2r2r2r', I: '203030303030303030303', J: '7030303030303032r3j1q', K: '72r2v323g3c3c3g322v2r',
    L: '61c1c1c1c1c1c1c1c1r1r', M: '85f6f737363635f5f5f5f', N: '72r37373f3f33332v2v2r', O: '71q3j2r2r2r2r2r2r3j1q', P: '73i3j2r2r3j3i2o2o2o2o', R: '73i3j2r2r3j3i302u2v2r',
    S: '71q3j2r2o3i1r032r3j1q', T: '873730o0o0o0o0o0o0o0o', U: '72r2r2r2r2r2r2r2r3j1q', V: '85f5f5f5f2u2u2u1o1o0o', W: '85f5f5f5f636373736f5f', X: '72r2r1i1q0s0s1q1i2r2r', Y: '85f5f2u2u1o1o0o0o0o0o',
    Z: '73j3j070e0c0s1k343j3j', a: '60000000u0v030v1f1r0v', b: '61c1c1c1q1r1f1f1f1r1q', d: '60303030v1r1f1f1f1r0v', h: '61c1c1c1q1r1f1f1f1f1f', k: '61c1c1c1f1i1o1k1o1i1f', m: '800000072736363636363',
    n: '60000001q1r1f1f1f1f1f', s: '60000000v1r1c0u031r1q', '/': '6030306060c0c0o0o1c1c', ',': '3000000000000000003030306', ':': '200000303000003030000', '-': '5000000000v0v00000000', '%': '95fdidi5o0o1c2u5r5rau',
    '^': '50000040e0e0v0v000000', v: '50000000v0v0e0e040000', '*': '90g1k3g72e7725i5i5i5i', '&': 'a3ce6aumrmrn1lfaue63c',
  };
  const IRI = {
    0: 'ae6sfsfp3p3p3p3p3p3p3p3p3p3sfsfe6', 1: '80s1o3g700s0s0s0s0s0s0s0s0s737373', 2: 'ae6sfsfp307070f1q3g6wdsqoowsfsfsf', 3: 'ae6sfsfp307073i3i3i070707p3sfsfe6', 4: 'a0u1q3i6m6mcucupasfsfsf0e0e0e0e0e', 5: 'asfsfsfowowsesfsf07070707p3sfsfe6',
    6: 'ae6sfsfowowsesfsfp3p3p3p3p3sfsfe6', 7: 'asfsfsf070e0e0s0s1k1k1k3434343434', 8: 'ae6sfsfp3p3p3e6e6sfp3p3p3p3sfsfe6', 9: 'ae6sfsfp3p3p3p3p3sfsfe70707sfsfe6', ',': '4000000000000000000000000070707060c', ':': '300000000070707000000070707000000', '-': '70000000000003j3j3j00000000000000',
  };
  const EK = { Ğ: ['G', 0, '0y0s00'], İ: ['I', 0, '030300'], Ö: ['O', 0, '1i1i00'], Ü: ['U', 0, '1i1i00'], Ş: ['S', 13, '0c060s'], Ç: ['C', 13, '0c060s'], Q: ['O', 13, '0c0700'] };   // gövde + üst ya da alt işaret
  const RENK = [[255, 255, 255], [255, 184, 77], [255, 104, 92], [62, 230, 217]];                                       // beyaz, kehribar, kırmızı, turkuaz
  const GL = [], IR = [], OK = [], YON = 24, SAT = 20;
  let atlas = null;

  // bütün harfleri dört renkte, koyu dış çizgiyle küçük bir tuvale basar; ekrana tam katlarla büyütülerek çizilir
  function atlasKur() {
    const L = [], coz = (s, j) => parseInt(s.substr(j, 2), 36);
    let en = 0;
    const ekle = (T, kod, w, dolu, adim, kay) => { T[kod] = { x: en, w, adim: adim || w + 1, kay: kay || 0 }; L.push([en, w, dolu]); en += w + 2; };
    const cizim = (s, ust, ek) => { const w = parseInt(s[0], 36); return (i, j) => { const r = j - ust; if (r >= 0 && 2 * r + 2 < s.length + 0 && (coz(s, 1 + 2 * r) >> (w - 1 - i)) & 1) return true; if (!ek) return false; const e = j - ek[1]; return e >= 0 && e < 3 && ((coz(ek[2], 2 * e) >> (w - 1 - i)) & 1) === 1; }; };
    for (const h in KUCUK) { const w = parseInt(KUCUK[h][0], 36), r = h >= '0' && h <= '9'; ekle(GL, h.charCodeAt(0), w, cizim(KUCUK[h], 3), r ? 8 : 0); }
    for (const h in EK) ekle(GL, h.charCodeAt(0), parseInt(KUCUK[EK[h][0]][0], 36), cizim(KUCUK[EK[h][0]], 3, EK[h]));
    for (const h in IRI) { const w = parseInt(IRI[h][0], 36), r = h >= '0' && h <= '9'; ekle(IR, h.charCodeAt(0), w, cizim(IRI[h], 0), r ? 11 : 0, h === '1' ? 1 : 0); }
    // ev oku: 24 yön, aynı nokta dokusunda
    const P = [0, -8.4, 6.6, 7.2, 0, 3.4, -6.6, 7.2];
    for (let k = 0; k < YON; k++) {
      const a = (k / YON) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
      ekle(OK, k, 17, (i, j) => {
        const X = i - 8, Y = j - 8, x = X * cs + Y * sn, y = -X * sn + Y * cs;
        let ic = false;
        for (let m = 0, n = 6; m < 8; n = m, m += 2) if (P[m + 1] > y !== P[n + 1] > y && x < ((P[n] - P[m]) * (y - P[m + 1])) / (P[n + 1] - P[m + 1]) + P[m]) ic = !ic;
        return ic;
      });
    }
    atlas = document.createElement('canvas'); atlas.width = en; atlas.height = SAT * RENK.length;
    const g = atlas.getContext('2d'), im = g.createImageData(en, atlas.height), D = im.data;
    const nokta = (x, y, r, gg, b, a) => { const q = (y * en + x) * 4; D[q] = r; D[q + 1] = gg; D[q + 2] = b; D[q + 3] = a; };
    RENK.forEach((R, k) => {
      for (let gecis = 0; gecis < 2; gecis++) for (const [x0, w, dolu] of L) for (let j = 0; j < SAT - 2; j++) for (let i = 0; i < w; i++) {
        if (!dolu(i, j)) continue;
        if (gecis) nokta(x0 + 1 + i, k * SAT + 1 + j, R[0], R[1], R[2], 255);
        else for (let a = 0; a < 9; a++) nokta(x0 + i + (a % 3), k * SAT + j + ((a / 3) | 0), 4, 8, 10, 225);
      }
    });
    g.putImageData(im, 0, 0);
  }

  /* ================= çizim ================= */
  const app = $('app'), cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.id = 'osd'; cv.hidden = true; cv.setAttribute('aria-hidden', 'true');
  $('static').after(cv);                                     // karlanmanın üstünde: uyarılar sinyal zayıfken de okunur
  let W = 1, H = 1, K = 1, S = 2, S2 = 1, acik = false, tam = true, yer = true, tik = 0, adim = 0, sure = 0;

  const en = (m, F) => { let w = 0; for (let i = 0; i < m.length; i++) { const h = F[m.charCodeAt(i)]; w += h ? h.adim : 5; } return w - 1; };
  function yaz(m, x, y, s, r, F) {
    const u = (F === GL ? 4 : 1) * s;
    for (let i = 0; i < m.length; i++) {
      const h = F[m.charCodeAt(i)];
      if (!h) { x += 5 * s; continue; }
      c.drawImage(atlas, h.x, r * SAT, h.w + 2, SAT, x + (h.kay - 1) * s, y - u, (h.w + 2) * s, SAT * s);
      x += h.adim * s;
    }
  }
  // ekranın bir yerinde duran yazı: yalnız değişince silinip yeniden çizilir. hiza 0 sola, 1 sağa, 0.5 ortaya; on / art: iri rakamın önünde ve ardında küçük yazı
  const ALAN = [];
  const alan = (F, hiza, on, art) => { const a = { F, hiza, on: on || '', art: art || '', x: 0, y: 0, s: 1, m: '', r: 0, x0: 0, w: 0, u: 1, q: NaN }; ALAN.push(a); return a; };
  function koy(a, m, r) {
    r = B.analog ? 0 : r | 0;
    if (a.m === m && a.r === r) return;
    const s = a.s;
    if (a.w) c.clearRect(a.x0 - s, a.y - a.u * s, a.w + 2 * s, (a.F === IR ? 19 : a.u < 4 ? 14 : 18) * s);
    a.m = m; a.r = r; a.w = 0;
    if (!m) return;
    a.u = a.F === GL && /[ĞİÖÜŞÇQ]/.test(m) ? 4 : 1;         // harfin üstünde ya da altında işaret varsa silinecek yer büyür
    const o = a.on ? (en(a.on, GL) + 4) * S2 : 0, n = en(m, a.F) * s, y = a.y + 16 * s - 10 * S2;
    a.w = o + n + (a.art ? (en(a.art, GL) + 4) * S2 : 0); a.x0 = Math.round(a.x - a.w * a.hiza);
    if (o) yaz(a.on, a.x0, y, S2, r, GL);
    yaz(m, a.x0 + o, a.y, s, r, a.F);
    if (a.art) yaz(a.art, a.x0 + o + n + 4 * S2, y, S2, r, GL);
  }
  // sayı değişmedikçe yazı üretilmez
  const sayi = (a, q, f, r) => { if (a.q === q && a.r === (B.analog ? 0 : r | 0)) return; a.q = q; koy(a, f(q), r); };
  const sil = (a) => { if (a.m) { a.q = NaN; koy(a, '', 0); } };
  const onda = (q) => (q < 0 ? '-' : '') + ((Math.abs(q) / 10) | 0) + ',' + (Math.abs(q) % 10);
  const yuzde = (q) => (q < 0 ? '-' : '') + ((Math.abs(q) / 100) | 0) + ',' + String(100 + (Math.abs(q) % 100)).slice(1);
  const dksn = (q) => ((q / 60) | 0) + ':' + String(100 + (q % 60)).slice(1);
  const uzaklik = (q) => (q < 1000 ? q + ' m' : yuzde(Math.round(q / 10)) + ' km');

  const Y = {
    lq: alan(GL, 1), dbm: alan(GL, 1), mod: alan(GL, 1), sure: alan(GL, 1),
    hiz: alan(IR, 1, '', 'km/sa'), gaz: alan(GL, 1), irt: alan(IR, 0, '', 'm'), dik: alan(GL, 0), hedef: alan(GL, 0),
    yuz: alan(GL, 0), huc: alan(IR, 0, '', 'V'), top: alan(GL, 0), akm: alan(GL, 1), kal: alan(IR, 1, 'KALAN'), mah: alan(GL, 1), ev: alan(GL, 0.5), uy: alan(GL, 0.5),
  };
  const R = { ufuk: { x: 0, y: 0, w: 0, h: 0 }, pus: { x: 0, y: 0, w: 0 }, pil: { x: 0, y: 0 }, ok: { x: 0, y: 0 }, cub: { x: 0, y: 0 }, oz: { x: 0, y: 0, w: 0, h: 0 } };
  const eski = { ux: 9, uy: 9, uz: 9, f: 0, b: NaN, hb: NaN, eb: NaN, ok: -1, pil: -1, pilR: -1, cub: -1, oz: 0, gr: 0 };
  // uçarken belirip kaybolan düğmeler: biri değişince yerleşim yenilenir
  const GOR = ['btnTherm', 'btnKayit', 'btnParasut', 'hasarG'], gorE = [];
  // derste üstte adım şeridi ve görev kartı durur; kart açılıp kapandıkça yerleşim yenilenir
  let dersKart = null, pusYok = false;
  const gorunen = () => { let n = 0; for (let i = 0; i < GOR.length; i++) { const e = gorE[i] || (gorE[i] = $(GOR[i])); if (e && !e.hidden) n |= 1 << i; } return n; };

  /* ---------- yerleşim: düğmeler, çubuklar ve harita nerede duruyorsa göstergeler onların dışında kalır ---------- */
  function yerles() {
    const V = cv.getBoundingClientRect(), w = Math.max(10, V.width), h = Math.max(10, V.height);
    K = Math.min(window.devicePixelRatio || 1, w * h > 5e5 ? 2 : 3);
    W = Math.round(w * K); H = Math.round(h * K);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    c.imageSmoothingEnabled = false;
    S = U.clamp(Math.round(Math.min(H / 370, W / 375)), 1, Math.max(1, Math.floor(2.2 * K)));                           // bir yazı noktası kaç ekran noktası: hep tam sayı
    S2 = S > 2 && (S - 1) * 10 >= 9 * K ? S - 1 : S;         // ikincil yazılar, okunabildiği sürece bir boy küçük
    const kutu = (el) => {
      if (!el || !el.offsetWidth) return null;
      const r = el.getBoundingClientRect(), o = { l: (r.left - V.left) * K, t: (r.top - V.top) * K, r: (r.right - V.left) * K, b: (r.bottom - V.top) * K };
      return o.r < 4 || o.b < 4 || o.l > W - 4 || o.t > H - 4 ? null : o;
    };
    const st = getComputedStyle($('hud')), ic = (y) => Math.max(10, parseFloat(st['padding' + y]) || 0) * K, m = { l: ic('Left'), r: ic('Right'), t: ic('Top'), b: ic('Bottom') };
    const bos = 9 * K, cx = Math.round(W / 2), cy = Math.round(H / 2), sat = 14 * S;
    const gz = app.classList.contains('gozluk');                                                                        // gözlük görünümünde düğme, çubuk ve harita çizilmez: yer ayrılmaz
    const cub = gz || app.classList.contains('gercek-kol') ? [] : ['L', 'R'].map((y) => { const o = kutu(document.querySelector('#zone' + y + ' .stick')), z = kutu($('zl' + y)); if (o && z && z.b < o.t + bos) o.t = z.t; return o; }).filter(Boolean);
    const yan = gz ? [] : ['btnReset', 'btnHome', 'btnTherm', 'btnKayit', 'btnParasut', 'map'].map((i) => kutu($(i))).filter(Boolean);

    // sağ üst: bağlantı, uçuş modu, süre
    const ders = app.classList.contains('okul') ? kutu(document.querySelector('.ok-ust')) : null, atla = ders && kutu($('okAtla'));
    if (ders && !dersKart && window.ResizeObserver) new ResizeObserver(() => { yer = true; }).observe((dersKart = document.querySelector('.ok-gorev')));
    const kart = ders && kutu(document.querySelector('.ok-gorev'));
    const kam = gz ? null : kutu($('btnCam')), sure = kutu($('tNow')), has = gz ? null : kutu($('hasarG'));
    let x = W - m.r, y = m.t + 3 * S;
    if (kam) { if (W > H) x = kam.l - bos; else y = kam.b + bos; }
    for (const o of [atla, kart]) if (o && o.b > y && o.t < y + 60 * S && o.r + bos > x - 68 * S) { x = W - m.r; y = Math.max(y, o.b + bos, kam ? kam.b + bos : 0); }   // derste "Atla"nın ve görev kartının altına iner
    if (has && has.t < y + 60 * S && has.b > y && has.l < x) x = has.l - bos;                                              // hasar bölümünün pervane göstergesi
    Y.lq.x = x - 25 * S; R.cub.x = x - 19 * S; R.cub.y = Y.lq.y = y; Y.dbm.x = Y.mod.x = Y.sure.x = x;
    Y.dbm.y = y + sat; Y.mod.y = Y.dbm.y + 12 * S2 + 4 * S; Y.sure.y = Y.mod.y + sat;
    // üst orta: pusula. Derste kartın altına iner; öğretmen uçururken gizlidir
    pusYok = !!ders && app.classList.contains('okul-izle');
    R.pus.w = Math.round(Math.min(W * 0.34, 150 * S)); R.pus.x = cx - (R.pus.w >> 1); R.pus.y = Math.round((kart ? kart.b : ders ? ders.b : sure ? sure.b : m.t) + 5 * K);

    // alt sıra: solda batarya, ortada ev, sağda akım
    const boy = 46 * S, gerek = 150 * S;
    let x0, x1, y1 = H - m.b - S;
    const daralt = () => {
      x0 = m.l; x1 = W - m.r;
      for (const o of cub.concat(yan)) if (o.b > y1 - boy - bos && o.t < y1 + S) { if (o.l + o.r < W) x0 = Math.max(x0, o.r + bos); else x1 = Math.min(x1, o.l - bos); }
      return x1 - x0 >= gerek;
    };
    if (!daralt()) { for (const o of cub) y1 = Math.min(y1, o.t - bos); daralt(); }
    const yt = Math.round(y1 - boy) + S;
    x0 = Math.round(x0) + S; x1 = Math.round(x1) - S;
    R.pil.x = x0; R.pil.y = yt; Y.yuz.x = x0 + 31 * S; Y.yuz.y = yt;
    Y.huc.x = Y.top.x = x0; Y.huc.y = yt + 14 * S; Y.top.y = yt + 34 * S;
    Y.akm.x = Y.kal.x = Y.mah.x = x1; Y.akm.y = yt; Y.kal.y = yt + 14 * S; Y.mah.y = yt + 34 * S;
    const ex = Math.round(U.clamp(cx, x0 + 72 * S, x1 - 72 * S));
    R.ok.x = ex; R.ok.y = yt + 17 * S; Y.ev.x = ex; Y.ev.y = yt + 34 * S;

    // orta: yapay ufuk, iki yanında hız ve irtifa; altında uyarı satırı. Yandaki düğmeler hız göstergesine yer bırakmıyorsa göstergeler ortaya en yakın boş yere kayar
    const engel = yan.concat(cub).filter((o) => o.l < cx), y0 = cy - 9 * S, sol = (y) => engel.reduce((x, o) => (o.b > y - 16 * S && o.t < y + 34 * S ? Math.max(x, o.r + bos) : x), m.l);
    let yh = y0, uz = 1e9;
    for (const y of engel.reduce((l, o) => l.concat(o.b + bos + 16 * S, o.t - bos - 34 * S), [y0])) if (cx - 126 * S >= sol(y) && y > R.pus.y + 40 * S && y < yt - 56 * S && Math.abs(y - y0) < uz) { uz = Math.abs(y - y0); yh = Math.round(y); }
    const ru = Math.round(Math.max(40 * S, Math.min(W * 0.2, H * 0.36, cx - sol(yh) - 82 * S))), ub = ru + 4 * S;
    let ust = R.pus.y + 26 * S, alt = yt - 22 * S;
    for (const o of cub) if (o.r > cx - ub && o.l < cx + ub) alt = Math.min(alt, o.t - bos);
    R.ufuk.x = cx - ub; R.ufuk.w = 2 * ub; R.ufuk.y = Math.round(Math.max(ust, cy - H * 0.27)); R.ufuk.h = Math.round(Math.min(alt, cy + H * 0.27)) - R.ufuk.y;
    Y.hiz.x = Y.gaz.x = cx - ru - 6 * S; Y.irt.x = Y.dik.x = Y.hedef.x = cx + ru + 6 * S;
    Y.hiz.y = Y.irt.y = yh; Y.gaz.y = Y.dik.y = yh + 21 * S; Y.hedef.y = yh - 5 * S - 10 * S2;
    Y.uy.x = cx; Y.uy.y = Math.round(Math.min(alt + 5 * S, R.ufuk.y + R.ufuk.h + 6 * S));
    for (const k in Y) Y[k].s = S;
    for (const k of ['dbm', 'gaz', 'dik', 'hedef', 'top', 'mah', 'sure']) Y[k].s = S2;
    UG.game.isaretAlt = Math.min(h / 2 - 60, (H - Y.uy.y) / K + 30);                                                       // ekran dışındaki hedefin oku uyarı satırının üstünde kalır
    app.style.setProperty('--osd-alt', Math.round((H - Y.uy.y) / K + 6) + 'px');                                          // altyazı ve ders sözü alt göstergelerin üstünde durur
    yer = false; tam = true;
  }

  // konik çizgiler: önce koyu, sonra parlak
  function cizgi(kalin) {
    c.lineWidth = kalin + 1.6 * S; c.strokeStyle = 'rgba(4,8,10,0.8)'; c.stroke();
    c.lineWidth = kalin; c.strokeStyle = '#fff'; c.stroke();
  }

  // yapay ufuk: çizgi gerçek ufkun üstüne oturur; onar derecelik basamaklar yunusu, eğim yatışı gösterir
  function ufuk(G) {
    const cam = G.camera, m = cam.matrixWorldInverse.elements, ux = m[4], uy = m[5], uz = m[6], f = (H / 2) / Math.tan((cam.fov * DEG) / 2);
    if (!tam && Math.abs(ux - eski.ux) + Math.abs(uy - eski.uy) + Math.abs(uz - eski.uz) < 0.004 && Math.abs(f - eski.f) < 2) return;
    eski.ux = ux; eski.uy = uy; eski.uz = uz; eski.f = f;
    const A = R.ufuk, cx = W / 2, cy = H / 2, ru = A.w / 2 - 4 * S, uc = Math.min(ru * 0.6, ru - 20 * S);
    c.clearRect(A.x, A.y, A.w, A.h);
    c.save(); c.beginPath(); c.rect(A.x, A.y, A.w, A.h); c.clip();
    const n = Math.hypot(ux, uy);
    if (n > 0.08) {
      const E = Math.asin(U.clamp(-uz, -1, 1)) / DEG, gx = ux / n, gy = -uy / n, tx = -gy, ty = gx;                      // g: ekranda yukarı yön, t: ufuk boyunca
      const e0 = Math.ceil((E - 30) / 10) * 10, sig = (e) => { const y = cy + gy * f * Math.tan((e - E) * DEG); return e !== 0 && y > A.y + 9 * S && y < A.y + A.h - 9 * S; };
      c.beginPath();
      for (let e = e0; e < E + 30; e += 10) {
        if (!sig(e)) continue;
        const q = f * Math.tan((e - E) * DEG), x = cx + gx * q, y = cy + gy * q, a = uc * 0.56, b = uc, k = (e > 0 ? -1 : 1) * 4 * S;
        for (let s = -1; s < 2; s += 2) { c.moveTo(x + tx * a * s, y + ty * a * s); c.lineTo(x + tx * b * s, y + ty * b * s); c.lineTo(x + tx * b * s + gx * k, y + ty * b * s + gy * k); }
      }
      cizgi(1.6 * S);
      const q = f * Math.tan(-E * DEG), top = Math.min(cy - A.y, A.y + A.h - cy) - 6 * S;
      c.beginPath();
      if (Math.abs(q) < 3 * f) {
        const x = cx + gx * q, y = cy + gy * q, a = ru * 0.24, b = ru * 0.96;
        c.moveTo(x - tx * b, y - ty * b); c.lineTo(x - tx * a, y - ty * a); c.moveTo(x + tx * a, y + ty * a); c.lineTo(x + tx * b, y + ty * b);
      }
      if (Math.abs(q) * Math.abs(gy) > top + 4 * S) {                                                                    // ufuk görünmüyor: hangi yönde olduğunu gösteren ok
        const s = Math.sign(q), x = cx + gx * s * top, y = cy + gy * s * top, k = 6 * S;
        c.moveTo(x - tx * k - gx * s * k * 0.7, y - ty * k - gy * s * k * 0.7); c.lineTo(x, y); c.lineTo(x + tx * k - gx * s * k * 0.7, y + ty * k - gy * s * k * 0.7);
      }
      cizgi(2 * S);
      for (let e = e0; e < E + 30; e += 10) if (sig(e)) {
        const q2 = f * Math.tan((e - E) * DEG), b = uc + 4 * S + 7 * S2, y = cy + gy * q2 + ty * b;
        if (y > A.y + 7 * S2 && y < A.y + A.h - 7 * S2) yaz(String(Math.abs(e)), Math.round(cx + gx * q2 + tx * b - 7 * S2), Math.round(y - 5 * S2), S2, 0, GL);
      }
    }
    // bakış merkezi
    c.beginPath();
    c.moveTo(cx - 13 * S, cy); c.lineTo(cx - 5 * S, cy); c.moveTo(cx + 5 * S, cy); c.lineTo(cx + 13 * S, cy); c.moveTo(cx, cy + 5 * S); c.lineTo(cx, cy + 9 * S);
    cizgi(2 * S);
    c.fillStyle = 'rgba(4,8,10,0.85)'; c.fillRect(cx - 2 * S, cy - 2 * S, 4 * S, 4 * S); c.fillStyle = B.analog ? '#fff' : '#3ee6d9'; c.fillRect(cx - S, cy - S, 2 * S, 2 * S);
    c.restore();
  }

  const YONLER = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
  const ucgen = (x, y, k, renk) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x - k, y - k * 1.2); c.lineTo(x + k, y - k * 1.2); c.closePath(); c.lineWidth = 2 * S; c.strokeStyle = 'rgba(4,8,10,0.9)'; c.stroke(); c.fillStyle = renk; c.fill(); };
  function pusula(b, hb, eb) {                               // b burun yönü, hb hedefin, eb evin yönü (derece; NaN: yok)
    if (pusYok) return;
    if (!tam && Math.abs(b - eski.b) < 0.4 && (hb === eski.hb || Math.abs(hb - eski.hb) < 0.8) && Math.abs(eb - eski.eb) < 0.8) return;
    eski.b = b; eski.hb = hb; eski.eb = eb;
    const P = R.pus, x0 = P.x, w = P.w, ort = x0 + w / 2, dd = w / 120, y = P.y + 9 * S;
    c.clearRect(x0 - 8 * S, P.y - 5 * S, w + 16 * S, 27 * S);
    for (let a = Math.ceil((b - 58) / 15) * 15; a <= b + 58; a += 15) if (a % 45) {
      const x = Math.round(ort + (a - b) * dd) - S;
      c.fillStyle = 'rgba(4,8,10,0.85)'; c.fillRect(x - S, y + 3 * S, 4 * S, 4 * S); c.fillStyle = '#fff'; c.fillRect(x, y + 4 * S, 2 * S, 2 * S);
    }
    for (let a = Math.ceil((b - 54) / 45) * 45; a <= b + 54; a += 45) {
      const n = ((((a % 360) + 360) % 360) / 45) | 0, t = YONLER[n];
      yaz(t, Math.round(ort + (a - b) * dd - (en(t, GL) * S) / 2), y, S, n === 0 && !B.analog ? 3 : 0, GL);
    }
    ucgen(ort, y - 2 * S, 4 * S, '#fff');
    const yerX = (h) => ort + U.clamp((U.wrapPi((h - b) * DEG) / DEG) * dd, -w / 2, w / 2);
    if (eb === eb) { const h = GL[42]; c.drawImage(atlas, h.x, 0, h.w + 2, SAT, Math.round(yerX(eb) - 5.5 * S2), y - 16 * S2, (h.w + 2) * S2, SAT * S2); }
    if (hb === hb) ucgen(yerX(hb), y - 2 * S, 4 * S, B.analog ? '#fff' : '#3ee6d9');
  }

  function pilCiz(soc, r) {
    const n = Math.round(U.clamp(soc, 0, 1) * 22);
    if (n === eski.pil && r === eski.pilR) return;
    eski.pil = n; eski.pilR = r;
    const x = R.pil.x, y = R.pil.y, C = B.analog ? RENK[0] : RENK[r];
    c.clearRect(x - S, y - S, 31 * S, 12 * S);
    c.fillStyle = 'rgba(4,8,10,0.88)'; c.fillRect(x - S, y - S, 28 * S, 12 * S); c.fillRect(x + 26 * S, y + 2 * S, 4 * S, 6 * S);
    c.fillStyle = 'rgb(' + C + ')';
    c.fillRect(x, y, 26 * S, S); c.fillRect(x, y + 9 * S, 26 * S, S); c.fillRect(x, y, S, 10 * S); c.fillRect(x + 25 * S, y, S, 10 * S); c.fillRect(x + 26 * S, y + 3 * S, 2 * S, 4 * S);
    c.fillRect(x + 2 * S, y + 2 * S, n * S, 6 * S);
  }
  function cubukCiz(n) {
    if (n === eski.cub) return;
    eski.cub = n;
    const x = R.cub.x, y = R.cub.y;
    c.clearRect(x - S, y - S, 21 * S, 12 * S);
    for (let i = 0; i < 5; i++) {
      const h = 2 + i * 2, xx = x + i * 4 * S;
      c.fillStyle = 'rgba(4,8,10,0.88)'; c.fillRect(xx - S, y + (9 - h) * S, 5 * S, (h + 2) * S);
      c.fillStyle = i < n ? '#fff' : 'rgba(255,255,255,0.28)'; c.fillRect(xx, y + (10 - h) * S, 3 * S, h * S);
    }
  }

  /* ---------- uçuş ölçümleri ve uyarılar ---------- */
  const ozet = { sure: 0, enUzak: 0, enHiz: 0, enIrtifa: 0, enAkim: 0, mah: 0, enAzLq: 100 };
  let vs = 4.2, akimO = 0, msj = '', msjT = 0, msjR = 0, uySon = '', uyT = 0, yerdeT = 0;
  function mesaj(m, sn, r) { msj = m; msjT = sn || 2; msjR = r || 0; }
  function sifirla() {
    const k = UG.game.drone.arac;
    ozet.sure = ozet.enUzak = ozet.enHiz = ozet.enIrtifa = ozet.enAkim = ozet.mah = 0; ozet.enAzLq = 100;
    vs = UG.game.drone.tel.vh; akimO = k ? (k.f.kap * 0.0008 * 60) / k.olcu.sureKarma : 14;                               // ilk kestirim: aracın karma uçuş süresi
    msjT = 0; uySon = ''; yerdeT = 0; sure = 0;
  }
  function olcKare(dt) {
    const G = UG.game, d = G.drone, e = d.tel;
    msjT = Math.max(0, msjT - dt);
    if (G.state !== 'fly') return;
    if (d.landed) { yerdeT += dt; return; }
    yerdeT = 0; ozet.sure += dt; ozet.mah = e.mah;
    ozet.enHiz = Math.max(ozet.enHiz, d.speed()); ozet.enIrtifa = Math.max(ozet.enIrtifa, G.env.agl - d.rest); ozet.enAkim = Math.max(ozet.enAkim, e.a);
    ozet.enUzak = Math.max(ozet.enUzak, Math.hypot(d.pos.x - G.home.x, d.pos.z - G.home.z)); if (T) ozet.enAzLq = Math.min(ozet.enAzLq, B.lq);
    vs += (e.vh - vs) * U.damp(2.5, dt);                                                                                 // anlık çökme uyarı vermesin
    akimO += (e.a - akimO) * U.damp(25, dt);
  }
  // ortadaki tek satır: en önemlisi. [metin, renk]
  const UY = ['', 0];
  const de = (m, r) => { UY[0] = m; UY[1] = r; return UY; };
  function uyari() {
    const G = UG.game, d = G.drone, h = d.hasarDurum, e = d.tel, li = d.arac && d.arac.f.tur === 'liion';
    if (B.kopuk) return de(kopukYazi(), 2);
    if (msjT > 0) return de(msj, msjR);
    if (G.input.gazBekle) return de(G.input.gazBekle, 1);
    if (d.landed) return de('', 0);
    const K = UG.hasar;
    if (K && (K.kip === 'yerde' || K.kip === 'cevir')) return de(K.ters ? 'TERS DURUYOR' : '', 1);
    if (Math.min(h[0], h[1], h[2], h[3]) < 0.55) return de(K && K.motorDurdu ? 'MOTOR ARIZASI' : 'PERVANE HASARLI', 2);
    if ((vs < (li ? 3.0 : 3.3) && e.soc < 0.25) || e.soc < 0.07) return de('İNİŞ YAP', 2);                                                 // lityum iyon hücre daha düşük gerilime dayanır
    if ((vs < (li ? 3.2 : 3.5) && e.soc < 0.45) || e.soc < 0.15) return de('PİL AZ', 1);
    if (G.signal > 0.12 || (T && B.lq < 60)) return de('SİNYAL ZAYIF', 1);
    if (G.env.agl > 118) return de('İRTİFA SINIRI', 1);
    return de('', 0);
  }

  const MOD = { kolay: 'KOLAY', spor: 'SPOR', denge: 'DENGE', akro: 'AKRO' };
  const OZ = [['SÜRE', () => dksn(Math.round(ozet.sure))], ['EN UZAK', () => uzaklik(Math.round(ozet.enUzak))], ['EN ÇOK HIZ', () => Math.round(ozet.enHiz * 3.6) + ' km/sa'], ['EN ÇOK İRTİFA', () => onda(Math.round(ozet.enIrtifa * 10)) + ' m'],
    ['EN ÇOK AKIM', () => onda(Math.round(ozet.enAkim * 10)) + ' A'], ['HARCANAN', () => Math.round(ozet.mah) + ' mAh']];
  function ozetCiz() {                                       // indikten sonra uçuşun özeti
    const A = R.ufuk, O = R.oz, s = S2, sat = 15 * s, g = Math.min(W - 40 * s, 176 * s), x0 = Math.round(W / 2 - g / 2), y0 = Math.round(A.y + Math.max(0, (A.h - sat * 7.2) / 2));
    O.x = x0 - 8 * s; O.y = y0 - 8 * s; O.w = g + 16 * s; O.h = Math.round(sat * 7.2) + 10 * s;
    c.clearRect(O.x, O.y, O.w, O.h);
    c.fillStyle = 'rgba(4,8,10,0.55)'; c.fillRect(O.x, O.y, O.w, O.h);
    yaz('UÇUŞ ÖZETİ', Math.round(W / 2 - (en('UÇUŞ ÖZETİ', GL) * s) / 2), y0, s, B.analog ? 0 : 3, GL);
    OZ.forEach(([ad, f], i) => { const y = Math.round(y0 + sat * (1.25 + i)), d = f(); yaz(ad, x0, y, s, 0, GL); yaz(d, x0 + g - en(d, GL) * s, y, s, 0, GL); });
  }

  function ciz() {
    const G = UG.game, d = G.drone, e = d.tel, h = G.home, p = d.pos, gr = gorunen(), kaza = UG.hasar && UG.hasar.kip;
    if (gr !== eski.gr) { eski.gr = gr; yer = true; }
    if (yer) yerles();
    if (tam) { c.clearRect(0, 0, W, H); for (const a of ALAN) { a.w = 0; a.m = ''; a.r = -1; a.q = NaN; } eski.ok = eski.pil = eski.cub = -1; }
    adim++;
    // orta bölge: uçarken ufuk, indikten sonra özet; açılış çekiminde ve geri sayımda boş, dışarıdan bakışta ufuksuz
    const oz = d.landed && !kaza && ozet.sure > 4 && yerdeT > 0.7 && G.state === 'fly', sus = oz || G.introT > 0 || G.state === 'count' || !!G.hud.cache.count;
    const uf = !sus && G.view === 'fpv' && G.state !== 'crash', hal = oz ? 2 : uf ? 1 : 0;
    if (sus) { sil(Y.hiz); sil(Y.gaz); sil(Y.irt); sil(Y.dik); sil(Y.hedef); }
    if (hal !== eski.oz) { const A = eski.oz === 2 ? R.oz : R.ufuk; eski.oz = hal; eski.ux = 9; c.clearRect(A.x, A.y, A.w, A.h); if (oz) ozetCiz(); } else if (tam && oz) ozetCiz();
    if (uf) ufuk(G);
    // yönler
    const b = d.heading(), eu = Math.hypot(p.x - h.x, p.z - h.z), eb = Math.atan2(h.x - p.x, -(h.z - p.z)) / DEG;
    pusula(b, hedefYonu(G), eu > 3 ? eb : NaN);
    const ok = eu > 3 ? ((Math.round(((eb - b) / 360) * YON) % YON) + YON) % YON : -2;
    if (ok !== eski.ok) {
      eski.ok = ok;
      const k = Math.round(R.ok.x - 9.5 * S), y = Math.round(R.ok.y - 9.5 * S);
      c.clearRect(k, y, 19 * S, 19 * S);
      if (ok >= 0) c.drawImage(atlas, OK[ok].x, (B.analog ? 0 : 3) * SAT, 19, 19, k, y, 19 * S, 19 * S);
    }
    // ortadaki uyarı: önemliyse yanıp söner
    const u = uyari(), yan = u[1] === 0 || u[1] === 3 || sure % 0.8 < 0.56;
    koy(Y.uy, yan ? u[0] : '', u[1]);
    if (u[0] && u[0] !== uySon && u[1] > 0 && uyT <= 0) { G.sound.warn(); uyT = 6; }
    uySon = u[0];
    if (!tam && adim & 1) return;                            // sayılar daha seyrek: okunabilsin
    const agl = Math.max(0, G.env.agl - d.rest), o = G.seq[G.cur], ha = o && o.t !== 'tag' ? o.c.y - (p.y - G.env.agl) : NaN;
    if (!sus) {
      const vy = d.landed ? 0 : Math.round(d.vel.y * 10), ust = G.env.agl > 118 ? 1 : 0;
      sayi(Y.hiz, Math.round(d.speed() * 3.6), String, 0); sayi(Y.gaz, Math.round(e.gaz * 100), (q) => 'GAZ %' + q, 0);
      if (agl < 99.95) sayi(Y.irt, Math.round(agl * 10), onda, ust); else sayi(Y.irt, 1e4 + Math.round(agl), (q) => String(q - 1e4), ust);
      sayi(Y.dik, vy, (q) => (q > 0 ? '^' : q < 0 ? 'v' : '') + onda(Math.abs(q)) + ' m/sn', 0);
      if (Math.abs(ha - agl) > 0.8) sayi(Y.hedef, (ha > agl ? 1 : -1) * (1 + Math.round(ha)), (q) => (q > 0 ? '^' : 'v') + (Math.abs(q) - 1) + ' m', 3); else sil(Y.hedef);
    }
    // batarya
    const pr = e.soc < 0.12 ? 2 : e.soc < 0.25 ? 1 : 0, kal = Math.max(0, ((e.soc - 0.08) * e.kap * 3.6) / Math.max(0.5, akimO));
    pilCiz(e.soc, pr); sayi(Y.yuz, Math.round(e.soc * 100), (q) => '%' + q, pr); sayi(Y.huc, Math.round(e.vh * 100), yuzde, pr); sayi(Y.top, Math.round(e.v * 10), (q) => onda(q) + ' V', 0);
    sayi(Y.akm, Math.round(e.a * 10), (q) => onda(q) + ' A', 0); sayi(Y.mah, Math.round(e.mah), (q) => q + ' mAh', 0);
    sayi(Y.kal, kal > 60 ? Math.round(kal / 10) * 10 : Math.round(kal), dksn, pr);
    // ev, bağlantı, mod, süre
    sayi(Y.ev, Math.round(eu), (q) => uzaklik(q), 0);
    const lq = T ? B.lq : Math.round(100 - 90 * G.sinirK), lr = lq < 35 ? 2 : lq < 70 ? 1 : 0;
    sayi(Y.lq, lq, (q) => 'LQ ' + q, lr); sayi(Y.dbm, T ? B.dbm : -48 - Math.round(eu / 25), (q) => q + ' dBm', 0); cubukCiz(lq > 95 ? 5 : lq > 80 ? 4 : lq > 55 ? 3 : lq > 30 ? 2 : lq > 8 ? 1 : 0);
    koy(Y.mod, G.rth ? 'EVE DÖNÜŞ' : MOD[d.mode] || '', G.rth ? 3 : 0); sayi(Y.sure, Math.floor(ozet.sure), (q) => '&' + dksn(q), 0);
    tam = false;
  }
  function hedefYonu(G) {                                    // sıradaki kapı, bekleme noktası ya da pist
    const o = G.seq[G.cur], p = G.drone.pos;
    return o && o.t !== 'tag' ? Math.atan2(o.c.x - p.x, -(o.c.z - p.z)) / DEG : NaN;
  }

  /* ================= oyuna bağlanma ================= */
  // ekranın açık olup olmayacağına karar verir; standart göstergeler buna göre gizlenir
  function kur() {
    const G = UG.game, st = UG.settings, k = G.drone.arac, uc = G.state !== 'menu';
    const sabit = uc && G.drone.sabitKamera != null;
    T = sabit && k ? telsiz(k) : null;
    B.gps = !!T && T.f < 1000;
    B.analog = sabit && (st.goruntu === 'analog' || (st.goruntu === 'oto' && !!k && (k.secim.g === 'x25' || k.secim.g === 'y5')));
    G.fx.goruntu = sabit ? (B.analog ? 'analog' : 'sayisal') : 'hd';
    if (!T) { G.baglanti = 0; G.fx.parazit = 0; B.lq = 100; B.parazit = 0; }
    acik = uc && (st.osd === 'acik' || (st.osd !== 'kapali' && sabit));
    UG.osd.acik = acik;
    app.classList.toggle('sabit', sabit); app.classList.toggle('osd-acik', acik);
    if (sabit) $('btnTherm').hidden = true;                  // termal kamera yalnız keşif dronundadır
    cv.hidden = !acik;
    if (!acik) G.isaretAlt = 0;
    karKur(!!T);
    if (acik && !atlas) atlasKur();
    yer = tam = true;
  }
  UG.osd = { acik: false, ozet, mesaj, yenile() { yer = true; } };

  UG.css([
    '#osd { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }',
    '#app.kumanda:not(.is-menu) #osd { left: var(--gl); right: auto; bottom: auto; width: calc(100% - var(--gl) - var(--gr)); height: calc(100% - var(--gb)); }',
    '#app.sabit #btnGim, #app.sabit .wheel { display: none !important; }',
    '#app.kumanda.sabit:not(.is-menu) #btnPause { left: calc(var(--gl) * -0.5 - 23px + var(--sl) * 0.3); }',
    '#app.kumanda.sabit:not(.is-menu) #btnCam { right: calc(var(--gr) * -0.5 - 23px + var(--sr) * 0.3); }',
    '#app.osd-acik .spd, #app.osd-acik #tape, #app.osd-acik #telem, #app.osd-acik #compass, #app.osd-acik #warn, #app.osd-acik #bat, #app.osd-acik #ret svg > :not(.lock) { display: none !important; }',
    '#app.osd-acik .timer { position: absolute; left: 50%; top: max(5px, var(--st)); transform: translateX(-50%); }',
    '#app.osd-acik #btnCam { margin-left: auto; }',
    '#app.okul.osd-acik:not(.is-menu) #altyazi { bottom: calc(var(--gb) + var(--osd-alt, 90px)); } #app.okul.osd-acik:not(.is-menu) .ok-ipucu { bottom: var(--osd-alt, 90px); }',
    '#app.osd-acik:not(.is-menu) .objtext { top: calc(max(8px, var(--st)) + 82px); }',
    '#app.osd-acik:not(.kumanda) .zl { width: 160px; bottom: auto; top: calc(60% - clamp(100px, 34vmin, 150px) / 2 - 27px); }',   // çubuk yazısı çubuğun üstüne: altta pilot ekranı var
    '#app.osd-acik:not(.kumanda) #zlL { left: calc(clamp(84px, 30%, 150px) - 80px); } #app.osd-acik:not(.kumanda) #zlR { left: auto; right: calc(clamp(84px, 30%, 150px) - 80px); }',
    '@media (orientation: portrait) {',
    '  #app.osd-acik:not(.kumanda) .timer { top: calc(max(8px, var(--st)) + 46px); }',
    '  #app.osd-acik:not(.kumanda) .objtext { top: calc(max(8px, var(--st)) + 128px); }',
    '  #app.kumanda.sabit:not(.is-menu) #btnPause { left: 14px; } #app.kumanda.sabit:not(.is-menu) #btnCam { right: 14px; }',
    '}',
  ].join('\n'));

  UG.ekle({
    ad: 'osd',
    kur(G) {
      const eskiKar = G.hud.static;
      G.hud.static = (a) => { if (!T) eskiKar.call(G.hud, a); else { karA = a; if (!a) { karO = -1; G.hud.staticEl.style.opacity = 0; } } };
      const s = (sonra) => ({ sonra: () => { kur(); if (sonra) sonra(); } });
      UG.ui.ayarSec(Object.assign({ ad: 'Pilot ekranı', anahtar: 'osd', sec: [['oto', 'Araca göre'], ['acik', 'Açık'], ['kapali', 'Kapalı']] }, s()));
      UG.ui.ayarSec(Object.assign({ ad: 'Kamera görüntüsü', anahtar: 'goruntu', sec: [['oto', 'Araca göre'], ['hd', 'Sayısal'], ['analog', 'Analog']] }, s()));
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { yer = true; });
    },
    boyut() { yer = true; if (acik && UG.game.state === 'pause') ciz(); },      // duraklatılmışken de yeni boya uysun
    baslat() { bagla(false); kur(); sifirla(); olcT = 0; if (T) { yolOlc(); B.pay = olcum.pay; B.gpay = olcum.gpay; B.engel = 0; } },
    menu() { bagla(false); kur(); },
    onizle() { kur(); },
    girdi(h, inp) {
      if (!T || UG.game.bot || UG.game.state !== 'fly') return;
      if (B.kopuk) return B.gps ? undefined : KES;
      if (kotu > 0) return son;                              // kısa kesinti: alıcı son komutu tutar
      son.thr = inp.thr; son.yaw = inp.yaw; son.pitch = inp.pitch; son.roll = inp.roll; son.gaz = inp.gaz == null ? null : inp.gaz; son.gercek = !!inp.gercek;
    },
    hud(dt) {
      baglantiKare(dt); olcKare(dt);
      uyT -= dt; sure += dt; tik += dt;
      if (!acik || tik < 1 / 15) return;
      tik = Math.min(tik - 1 / 15, 1 / 30);
      ciz();
    },
    cizildi(dt) { if (T) karCiz(dt); },
  });
})();
