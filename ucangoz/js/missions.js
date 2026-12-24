/* HİSAR UÇAN GÖZ — görevler
   Kuzey = -Z, Doğu = +X. hdg: pusula yönü (0 = kuzey, 90 = doğu).
   alt: yerden (ya da su yüzeyinden) yükseklik, metre. */
(function () {
  'use strict';
  const UG = window.UG;
  const g = (x, z, alt, o) => Object.assign({ t: 'gate', x, z, alt }, o || {});
  const ring = (x, z, alt, o) => Object.assign({ t: 'gate', x, z, alt, kind: 'halka' }, o || {});
  const hover = (x, z, alt, hold, text) => ({ t: 'hover', x, z, alt, r: 3.4, hold, text });
  const land = (pad, text) => ({ t: 'land', pad, text });
  const tag = (x, z, kind, hdg) => ({ t: 'tag', x, z, kind, hdg: hdg || 0 });
  // yolda ilerleyen hedef: f yolun neresinden başladığı (0 üs ucu, 1 doğu ucu), back öndeki araca mesafe (m), hold nişangâhta tutma süresi (sn)
  const track = (f, back, kind, hold) => ({ t: 'tag', kind, hold: hold || 5, move: { f, back, v: 7 } });

  UG.CATS = [
    { id: 'egitim', ad: 'Eğitim' },
    { id: 'parkur', ad: 'Parkur' },
    { id: 'gorev', ad: 'Görev' },
    { id: 'serbest', ad: 'Serbest' },
  ];

  UG.MISSIONS = [
    /* ---------- EĞİTİM ---------- */
    {
      id: 'e1', cat: 'egitim', ad: 'Kalkış ve iniş', acik: 'Havalan, irtifayı tut, piste yumuşak in.', atmo: 'gunduz',
      start: { pad: 'us', hdg: 0 },
      steps: [
        hover(0, 0, 10, 2, '10 metreye yüksel ve bekle'),
        ring(0, -48, 10, { text: 'Halkadan geç' }),
        hover(0, -92, 6, 2, '6 metreye alçal ve bekle'),
        land('us2', '2 numaralı piste in'),
      ],
    },
    {
      id: 'e2', cat: 'egitim', ad: 'İrtifa kontrolü', acik: 'Her halka başka yükseklikte. Sol çubukla irtifayı ayarla.', atmo: 'gunduz',
      start: { x: -116, z: 82, alt: 6, hdg: 90 },
      steps: [
        ring(-80, 82, 6, { lbl: '6 m' }), ring(-44, 82, 13, { lbl: '13 m' }), ring(-8, 82, 8, { lbl: '8 m' }),
        ring(28, 82, 20, { lbl: '20 m' }), ring(64, 82, 11, { lbl: '11 m' }), ring(100, 82, 4.5, { lbl: '4 m' }),
      ],
    },
    {
      id: 'e3', cat: 'egitim', ad: 'Dönüş ve slalom', acik: 'Sağa sola kıvrıl, sonra geri dön.', atmo: 'gunduz',
      start: { x: -104, z: -84, alt: 5, hdg: 90 },
      steps: [
        g(-62, -94, 5), g(-24, -72, 5), g(14, -94, 5), g(52, -72, 5), g(96, -88, 5),
        g(124, -100, 5), g(136, -128, 6), g(124, -156, 6), g(96, -168, 5),
        g(48, -152, 5), g(0, -168, 5), g(-48, -150, 5),
      ],
    },
    {
      id: 'e4', cat: 'egitim', ad: 'İlk parkur', acik: 'Pistten kalk, üssün çevresini dolaş, piste geri in.', atmo: 'gunduz',
      start: { pad: 'us', hdg: 90 },
      steps: [
        g(58, 0, 6), g(106, -30, 8), g(100, -86, 10), ring(40, -112, 7), g(-30, -102, 5),
        g(-96, -76, 9), g(-120, -8, 12), g(-100, 62, 7), ring(-40, 94, 5), g(32, 86, 8),
        land('us', 'Üs pistine in'),
      ],
    },

    /* ---------- PARKUR ---------- */
    {
      id: 'p1', cat: 'parkur', ad: 'Meydan turu', acik: 'Üssün çevresinde iki tur. Isınmak için.', atmo: 'gunduz', laps: 2,
      start: { x: 22, z: 104, alt: 6, hdg: 270 },
      steps: [
        g(-50, 104, 6), g(-108, 62, 7), g(-124, -10, 9), g(-92, -82, 7), g(-20, -112, 6),
        g(58, -100, 8), g(116, -40, 10), g(112, 40, 7), g(60, 98, 6),
      ],
    },
    {
      id: 'p2', cat: 'parkur', ad: 'Hisar burçları', acik: 'Yokuşu tırman, kale kapısından gir, iç kaleyi dolan, surların üstünden çık.', atmo: 'gunduz',
      start: { x: 8, z: -118, alt: 6, hdg: 6 },
      steps: [
        g(14, -168, 13), g(26, -212, 7), g(38, -254, 6),
        g(40, -294, 3.75, { hdg: 0, w: 8, h: 6.5, ince: true }),
        g(57, -316, 7), g(63, -340, 11), ring(60, -366, 16, { hdg: 0 }),
        g(50, -420, 10), g(10, -452, 9), g(-44, -436, 8), g(-78, -380, 8), g(-78, -310, 8), g(-40, -240, 8), g(0, -160, 7),
      ],
    },
    {
      id: 'p3', cat: 'parkur', ad: 'Orman slalomu', acik: 'Ağaçların arasından alçaktan geç.', atmo: 'gunduz', dar: true,
      start: { x: 150, z: -42, alt: 4.5, hdg: 95 },
      steps: [
        g(200, -50, 4.5), g(242, -22, 4.5), g(286, -46, 4.5), g(332, -16, 4.5), g(380, -40, 4.5),
        g(426, -6, 4.5), g(440, 50, 4.5), g(400, 96, 4.5), g(350, 104, 4.5), g(300, 132, 4.5),
        g(250, 100, 4.5), g(204, 122, 4.5), g(160, 84, 4.5),
      ],
    },
    {
      id: 'p4', cat: 'parkur', ad: 'Vadi inişi', acik: 'Vadiyi göle kadar izle. Yol boyunca irtifa düşer.', atmo: 'gunbatimi',
      start: { x: 364, z: 298, alt: 8, hdg: 237 },
      steps: [
        g(292, 345, 7), g(232, 385, 7), g(172, 422, 8), g(100, 434, 14), g(30, 440, 7),
        g(-50, 438, 6), g(-120, 410, 6), g(-180, 378, 12), g(-232, 345, 6), g(-266, 296, 6),
        g(-300, 242, 6), g(-322, 198, 9), g(-338, 142, 6), ring(-346, 88, 6), ring(-338, 18, 6),
      ],
    },
    {
      id: 'p5', cat: 'parkur', ad: 'Göl devriyesi', acik: 'Gece. Gölün çevresini dolaş, sonra suyun üstünden platforma uç.', atmo: 'gece',
      start: { x: -178, z: -22, alt: 7, hdg: 340 },
      steps: [
        g(-206, -104, 7), g(-252, -186, 8), g(-350, -224, 8), g(-450, -180, 8), g(-500, -74, 8),
        g(-462, 30, 9), ring(-372, 70, 9), g(-282, 60, 8), g(-226, 8, 7), g(-250, -48, 6),
        ring(-330, -60, 6.5), ring(-412, -78, 6),
      ],
    },
    {
      id: 'p6', cat: 'parkur', ad: 'Sisli sırt', acik: 'Siste güney yaylasına tırman, sırt boyunca uç ve geri in.', atmo: 'sis',
      start: { x: -30, z: 110, alt: 6, hdg: 198 },
      steps: [
        g(-46, 158, 9), g(-62, 210, 12), g(-52, 262, 9), g(-10, 300, 8), g(50, 318, 9), g(112, 316, 9),
        g(166, 290, 9), g(196, 240, 18), g(184, 186, 12), g(136, 146, 8), g(76, 122, 7), g(20, 112, 6),
      ],
    },
    {
      id: 'p7', cat: 'parkur', ad: 'Büyük tur', acik: 'Uzun parkur: orman, vadi, göl ve Hisar tek uçuşta.', atmo: 'gunbatimi',
      start: { x: 40, z: 12, alt: 6, hdg: 73 },
      steps: [
        g(130, 40, 7), g(200, 84, 5), g(250, 150, 5), g(262, 232, 9), g(236, 310, 10), g(190, 378, 14),
        g(130, 424, 8), g(40, 440, 7), g(-50, 438, 6), g(-140, 400, 7), g(-232, 345, 6), g(-290, 262, 6),
        g(-332, 170, 7), ring(-346, 88, 6), ring(-330, -60, 6.5), g(-272, -150, 10), g(-180, -220, 13),
        g(-104, -240, 14), g(-38, -258, 8),
        ring(40, -262, 12, { hdg: 96 }), g(104, -232, 9), g(120, -160, 8), g(86, -96, 7),
      ],
    },

    /* ---------- GÖREV ---------- */
    {
      id: 'k1', cat: 'gorev', ad: 'Gözcü', acik: 'Üssün çevresindeki üç hedefi bul. Nişangâhı hedefin üstünde tut, sonra üsse dön.', atmo: 'gunduz', battery: 270,
      start: { pad: 'us', hdg: 320 },
      steps: [tag(-150, -172, 'kamyon', 40), tag(188, 182, 'cadir', 0), tag(-220, 146, 'cip', 200), land('us', 'Üs pistine dön ve in')],
    },
    {
      id: 'k2', cat: 'gorev', ad: 'Hisar keşfi', acik: 'Kalenin içinde ve çevresinde dört hedef var. Avluya yukarıdan bak.', atmo: 'gunbatimi', battery: 320,
      start: { pad: 'us', hdg: 0 },
      steps: [tag(62, -330, 'kamyon', 90), tag(104, -518, 'tank', 160), tag(-148, -410, 'radar', 250), tag(236, -300, 'cip', 300), land('us', 'Üs pistine dön ve in')],
    },
    {
      id: 'k3', cat: 'gorev', ad: 'Gece keşfi', acik: 'Karanlıkta hedefler seçilmez. Termal görüşü aç, sıcak noktaları ara.', atmo: 'gece', battery: 360, termal: true,
      start: { pad: 'us', hdg: 100 },
      steps: [tag(408, -62, 'tank', 20), tag(302, 152, 'cadir', 0), tag(60, 437, 'kamyon', 100), tag(-4, 342, 'radar', 0), land('us', 'Üs pistine dön ve in')],
    },
    {
      id: 'k4', cat: 'gorev', ad: 'Hassas iniş', acik: 'Sırayla dört piste in: kale tepesi, göl platformu, orman açıklığı ve üs.', atmo: 'gunduz', battery: 400,
      start: { pad: 'us', hdg: 0 },
      steps: [land('kule', 'İç kalenin tepesine in'), land('gol', 'Göl platformuna in'), land('orman', 'Orman açıklığına in'), land('us', 'Üs pistine dön ve in')],
    },

    {
      id: 'k5', cat: 'gorev', ad: 'Konvoy takibi', acik: 'Köy yolundan üsse doğru üç araçlık bir konvoy geliyor. Yolu izle, konvoyu bul, her aracı beş saniye nişangâhta tut. Sonra üsse dön.', atmo: 'gunduz', battery: 330, konvoy: true,
      start: { pad: 'us', hdg: 110 },
      steps: [track(0.8, 0, 'cip'), track(0.8, 15, 'kamyon'), track(0.8, 31, 'kamyon'), land('us', 'Üs pistine dön ve in')],
    },
    {
      id: 'k6', cat: 'gorev', ad: 'Gece konvoyu', acik: 'Karanlıkta farlarını izle ya da termal görüşü aç. Konvoy köyden üsse doğru ilerliyor; üç aracı da beşer saniye takip et.', atmo: 'gece', battery: 360, konvoy: true, termal: true,
      start: { pad: 'us', hdg: 110 },
      steps: [track(0.88, 0, 'cip'), track(0.88, 15, 'kamyon'), track(0.88, 31, 'radar'), land('us', 'Üs pistine dön ve in')],
    },

    /* ---------- SERBEST ---------- */
    { id: 's1', cat: 'serbest', ad: 'Üs, gündüz', acik: 'Hedef yok, süre yok. İstediğin gibi uç.', atmo: 'gunduz', free: true, start: { pad: 'us', hdg: 0 }, steps: [] },
    { id: 's2', cat: 'serbest', ad: 'Hisar, gün batımı', acik: 'Kalenin üstünde, akşam ışığında.', atmo: 'gunbatimi', free: true, start: { x: 40, z: -250, alt: 30, hdg: 0 }, steps: [] },
    { id: 's3', cat: 'serbest', ad: 'Göl, gece', acik: 'Ay ışığında gölün üstünde.', atmo: 'gece', free: true, start: { x: -240, z: -40, alt: 12, hdg: 270 }, steps: [] },
    { id: 's4', cat: 'serbest', ad: 'Vadi, sis', acik: 'Sisli vadide alçak uçuş.', atmo: 'sis', free: true, start: { x: 300, z: 340, alt: 8, hdg: 237 }, steps: [] },
    { id: 's5', cat: 'serbest', ad: 'Köy yolu, gündüz', acik: 'Köyün ve yolun üstünde. Gidip gelen araçları izle.', atmo: 'gunduz', free: true, start: { x: 262, z: -118, alt: 45, hdg: 125 }, steps: [] },
    { id: 's6', cat: 'serbest', ad: 'Köy, gece', acik: 'Işıklı pencereler ve farlar. Termal görüşü de dene.', atmo: 'gece', free: true, start: { x: 262, z: -118, alt: 45, hdg: 125 }, steps: [] },
  ];

  // Madalya süreleri (saniye): altın, gümüş, bronz
  UG.MEDALS = {
    p1: [103, 128, 170], p2: [56, 69, 92], p3: [58, 72, 96], p4: [72, 90, 119], p5: [79, 98, 130], p6: [54, 66, 89], p7: [144, 177, 236],
    k1: [91, 114, 146], k2: [118, 148, 189], k3: [121, 151, 193], k4: [160, 200, 255], k5: [123, 154, 200], k6: [130, 163, 210],
  };

  // adımın yatay konumu
  UG.stepXZ = (m, st, world) => (st.t === 'land' ? [world.pads[st.pad].x, world.pads[st.pad].z] : [st.x || 0, st.z || 0]);
  // kapının bakış yönü (derece): verilmemişse geliş ve gidiş yönlerinin ortası
  UG.gateHdg = (m, i, world) => {
    const steps = m.steps, s = steps[i];
    if (s.hdg != null) return s.hdg;
    const loop = (m.laps || 1) > 1, st = m.start;
    const prev = st.pad ? [world.pads[st.pad].x, world.pads[st.pad].z] : [st.x, st.z];
    const a = i > 0 ? UG.stepXZ(m, steps[i - 1], world) : loop ? UG.stepXZ(m, steps[steps.length - 1], world) : prev;
    const b = i < steps.length - 1 ? UG.stepXZ(m, steps[i + 1], world) : loop ? UG.stepXZ(m, steps[0], world) : null;
    let dx = s.x - a[0], dz = s.z - a[1];
    let l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (b) { const ex = b[0] - s.x, ez = b[1] - s.z; l = Math.hypot(ex, ez) || 1; dx += ex / l; dz += ez / l; }
    return (Math.atan2(dx, -dz) * 180) / Math.PI;
  };

  // ağaçsız bırakılacak yerler: kapı çevreleri ve kapılar arası koridorlar
  UG.keepOuts = (world) => {
    const circles = [], segs = [];
    for (const k in world.pads) circles.push([world.pads[k].x, world.pads[k].z, 13]);
    for (const m of UG.MISSIONS) {
      if (m.dunya) continue;                                 // başka yerde uçulan görev
      let prev = null;
      const s = m.start;
      if (s.x != null) prev = [s.x, s.z, s.alt];
      else prev = [world.pads[s.pad].x, world.pads[s.pad].z, 3];
      const hw = m.dar ? 6.2 : 8;
      const pts = [prev];
      m.steps.forEach((st, i) => {
        if (st.t !== 'gate') return;
        const h = (UG.gateHdg(m, i, world) * Math.PI) / 180, nx = Math.sin(h), nz = -Math.cos(h);
        segs.push([st.x - nx * 24, st.z - nz * 24, st.x + nx * 24, st.z + nz * 24, m.dar ? 6 : 7.5]); // kapıya giriş-çıkış hattı
      });
      for (const st of m.steps) {
        let p;
        if (st.t === 'land') p = [world.pads[st.pad].x, world.pads[st.pad].z, 3];
        else p = [st.x, st.z, st.alt == null ? 3 : st.alt];
        if (st.move) continue;                               // yoldaki hedef: yol zaten açık
        if (st.t === 'tag') { circles.push([st.x, st.z, 11]); continue; }
        circles.push([p[0], p[1], m.dar ? 8.5 : 10.5]);
        pts.push(p);
      }
      if (m.cat === 'gorev') continue; // görevlerde yol serbest
      if ((m.laps || 1) > 1 && pts.length > 2) pts.push(pts[1]);
      for (let i = 0; i < pts.length - 1; i++) {
        if (pts[i][2] > 26 && pts[i + 1][2] > 26) continue;
        segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hw]);
      }
    }
    return { circles, segs };
  };
})();
