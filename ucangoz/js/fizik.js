/* HİSAR UÇAN GÖZ — uçuş fiziği: motor, pervane, batarya ve ağırlıktan doğan itki, akım, hız ve dönüş
   Gövdeye sabit kameralı araçlar bununla uçar; katlanır keşif dronu drone.js'teki kendi modelini kullanır.
   Birimler metre, kilogram, saniye, volt, amper. Gövde eksenleri: sağ +x, yukarı +y, ileri -z.
   Motor sırası: 0 ön sol, 1 ön sağ, 2 arka sağ, 3 arka sol. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const G = 9.81, RHO0 = 1.225, INC = 0.0254, TAU = Math.PI * 2;
  const YON = [1, -1, 1, -1];                                   // pervane dönüş yönü (yukarıdan bakınca + saat yönünün tersi)

  /* ---------- parçalar ---------- */
  // kv devir/dk/volt, R sargı + sürücü + kablo direnci (ohm), I0 boşta akım, Im sınır akım (A), kutle (kg), can: dönen çanın eylemsizliği (kg·m²)
  // uygun: pervane çapı aralığı (inç), S: taşıdığı batarya hücre sayısı aralığı, oz: atölyede görünen kısa tanıtım
  const MOTOR = {
    m1404: { ad: '1404 · 4600 KV', oz: 'Çok hafif', uygun: [2, 3], S: [3, 4], kv: 4600, R: 0.21, I0: 0.6, Im: 17, kutle: 0.0094, can: 0.30e-6 },
    m1507: { ad: '1507 · 3800 KV', oz: 'Küçük ama güçlü', uygun: [2.5, 3.5], S: [3, 4], kv: 3800, R: 0.165, I0: 0.9, Im: 30, kutle: 0.0142, can: 0.62e-6 },
    m2006: { ad: '2006 · 1700 KV', oz: 'Hafif, tutumlu', uygun: [4, 6], S: [4, 6], kv: 1700, R: 0.16, I0: 0.6, Im: 24, kutle: 0.0185, can: 1.4e-6 },
    m2207: { ad: '2207 · 1950 KV', oz: 'Dengeli', uygun: [4.5, 6], S: [4, 6], kv: 1950, R: 0.112, I0: 1.4, Im: 56, kutle: 0.0335, can: 2.4e-6 },
    m2207y: { ad: '2207 · 2100 KV', oz: 'Sert, çok akım çeker', uygun: [4.5, 6], S: [4, 6], kv: 2100, R: 0.112, I0: 1.6, Im: 60, kutle: 0.0312, can: 2.3e-6 },
    m2806: { ad: '2806,5 · 1300 KV', oz: 'Uzun yola uygun', uygun: [6, 8], S: [6, 6], kv: 1300, R: 0.105, I0: 1.2, Im: 50, kutle: 0.0478, can: 5.2e-6 },
    m2807: { ad: '2807 · 1500 KV', oz: 'Güçlü, çok akım çeker', uygun: [6, 8], S: [6, 6], kv: 1500, R: 0.088, I0: 1.6, Im: 62, kutle: 0.0525, can: 5.8e-6 },
    m3110: { ad: '3110 · 780 KV', oz: 'Tutumlu', uygun: [8, 11], S: [6, 6], kv: 780, R: 0.098, I0: 1.2, Im: 48, kutle: 0.086, can: 1.6e-5 },
    m3115: { ad: '3115 · 900 KV', oz: 'Ağır yük için', uygun: [8, 11], S: [6, 6], kv: 900, R: 0.075, I0: 1.8, Im: 76, kutle: 0.108, can: 2.0e-5 },
  };
  // cap ve hatve inç, kanat sayısı, kutle kg
  const PERVANE = {
    p25: { ad: '2,5 × 2,5 · 3 kanat', oz: 'Dengeli', cap: 2.5, hatve: 2.5, kanat: 3, kutle: 0.0011 },
    p25y: { ad: '2,5 × 2 · 5 kanat', oz: 'Yumuşak, sıkı tutunur', cap: 2.5, hatve: 2, kanat: 5, kutle: 0.0014 },
    p30: { ad: '3 × 3 · 3 kanat', oz: 'Dengeli', cap: 3, hatve: 3, kanat: 3, kutle: 0.0015 },
    p30y: { ad: '3 × 2,5 · 5 kanat', oz: 'Yumuşak, sıkı tutunur', cap: 3, hatve: 2.5, kanat: 5, kutle: 0.0019 },
    p50s: { ad: '5 × 3 · 2 kanat', oz: 'Hafif, en tutumlu', cap: 5, hatve: 3, kanat: 2, kutle: 0.0028 },
    p51s: { ad: '5,1 × 3,6 · 3 kanat', oz: 'Yumuşak, tutumlu', cap: 5.1, hatve: 3.6, kanat: 3, kutle: 0.0041 },
    p51: { ad: '5,1 × 4,3 · 3 kanat', oz: 'Dengeli', cap: 5.1, hatve: 4.3, kanat: 3, kutle: 0.0043 },
    p51y: { ad: '5,1 × 4,9 · 3 kanat', oz: 'Yüksek hız', cap: 5.1, hatve: 4.9, kanat: 3, kutle: 0.0044 },
    p70s: { ad: '7 × 4 · 2 kanat', oz: 'Tutumlu', cap: 7, hatve: 4, kanat: 2, kutle: 0.0068 },
    p70: { ad: '7 × 3,5 · 3 kanat', oz: 'Dengeli', cap: 7, hatve: 3.5, kanat: 3, kutle: 0.0082 },
    p70y: { ad: '7 × 5 · 3 kanat', oz: 'Yüksek hız', cap: 7, hatve: 5, kanat: 3, kutle: 0.0085 },
    p100s: { ad: '10 × 4,5 · 2 kanat', oz: 'Tutumlu', cap: 10, hatve: 4.5, kanat: 2, kutle: 0.0152 },
    p100: { ad: '10 × 5 · 3 kanat', oz: 'Güçlü kaldırır', cap: 10, hatve: 5, kanat: 3, kutle: 0.0195 },
  };
  // S seri hücre, mah kapasite, C sürekli verebildiği akım katı, R hücre başına iç direnç (ohm), tur: lipo | liion
  const BATARYA = {
    b4s650: { ad: '4S 650 mAh', oz: 'En hafif', S: 4, mah: 650, C: 95, R: 0.0062, kutle: 0.076, tur: 'lipo' },
    b4s850: { ad: '4S 850 mAh', oz: 'Hafif', S: 4, mah: 850, C: 95, R: 0.005, kutle: 0.098, tur: 'lipo' },
    b4s1100: { ad: '4S 1100 mAh', oz: 'Dengeli', S: 4, mah: 1100, C: 95, R: 0.0042, kutle: 0.126, tur: 'lipo' },
    b4s1500: { ad: '4S 1500 mAh', oz: 'Uzun süre', S: 4, mah: 1500, C: 85, R: 0.0036, kutle: 0.168, tur: 'lipo' },
    b6s1100: { ad: '6S 1100 mAh', oz: 'Yarış için hafif', S: 6, mah: 1100, C: 150, R: 0.0026, kutle: 0.186, tur: 'lipo' },
    b6s1300: { ad: '6S 1300 mAh', oz: 'Dengeli', S: 6, mah: 1300, C: 120, R: 0.0025, kutle: 0.214, tur: 'lipo' },
    b6s1800: { ad: '6S 1800 mAh', oz: 'Uzun süre', S: 6, mah: 1800, C: 100, R: 0.0022, kutle: 0.284, tur: 'lipo' },
    b6s3000i: { ad: '6S 3000 mAh lityum iyon', oz: 'En uzun süre, sert gaza gelmez', S: 6, mah: 3000, C: 14, R: 0.017, kutle: 0.298, tur: 'liion' },
    b6s3300: { ad: '6S 3300 mAh', oz: 'Dengeli', S: 6, mah: 3300, C: 60, R: 0.0021, kutle: 0.468, tur: 'lipo' },
    b6s6000i: { ad: '6S 6000 mAh lityum iyon', oz: 'En uzun süre, sert gaza gelmez', S: 6, mah: 6000, C: 12, R: 0.0085, kutle: 0.590, tur: 'liion' },
    b6s5200: { ad: '6S 5200 mAh', oz: 'Hafif', S: 6, mah: 5200, C: 45, R: 0.0016, kutle: 0.71, tur: 'lipo' },
    b6s8000: { ad: '6S 8000 mAh', oz: 'Uzun süre', S: 6, mah: 8000, C: 35, R: 0.0013, kutle: 1.05, tur: 'lipo' },
  };
  const YUK = {
    yok: { ad: 'Yük yok', oz: 'En hafif, en çevik', kutle: 0, alan: 0, tur: '' },
    kucuk: { ad: 'Küçük kamera', oz: 'Hafif çekim', kutle: 0.036, alan: 0.0007, tur: 'kamera' },
    aksiyon: { ad: 'Aksiyon kamerası', oz: 'Net çekim', kutle: 0.154, alan: 0.0021, tur: 'kamera' },
    algilayici: { ad: 'Ölçüm algılayıcısı', oz: 'Arazi ölçümü', kutle: 0.32, alan: 0.004, tur: 'sensor' },
    kargo: { ad: 'Kargo kutusu', oz: 'Taşıma', kutle: 0.8, alan: 0.012, tur: 'kargo' },
  };
  /* gövdeler: kol (gövde ortasından motora, m), en/boy oranı (motorların z / x aralığı), kutle (gövde + elektronik), alan [ön, üst] sürükleme alanı (m², katsayı dâhil),
     hacim [en, yükseklik, boy] merkez bloğun ölçüsü, cap: sığan en büyük pervane, donus: akroda en çok dönüş hızı (derece/sn),
     bat ve yuk: taşıyabildiği en ağır batarya ve yük (kg) */
  const GOVDE = {
    x25: { ad: '2,5 inç çemberli', oz: 'Dar yerler', tip: 'cember', kol: 0.052, oran: 1, kutle: 0.074, alan: [0.0072, 0.0135], hacim: [0.035, 0.03, 0.08], cap: 2.6, donus: 560, rest: 0.036, bat: 0.11, yuk: 0.04 },
    x3: { ad: '3 inç çemberli', oz: 'Yakın çekim', tip: 'cember', kol: 0.071, oran: 1, kutle: 0.128, alan: [0.0108, 0.0205], hacim: [0.04, 0.035, 0.1], cap: 3.1, donus: 520, rest: 0.042, bat: 0.17, yuk: 0.16 },
    y5: { ad: '5 inç yarış', oz: 'Hafif, sivri', tip: 'x', kol: 0.110, oran: 1, kutle: 0.121, alan: [0.0062, 0.0150], hacim: [0.036, 0.034, 0.13], cap: 5.2, donus: 800, rest: 0.040, bat: 0.3, yuk: 0.16 },
    a5: { ad: '5 inç akrobasi', oz: 'Sağlam', tip: 'x', kol: 0.113, oran: 0.92, kutle: 0.196, alan: [0.0088, 0.0200], hacim: [0.042, 0.045, 0.15], cap: 5.2, donus: 700, rest: 0.045, bat: 0.3, yuk: 0.35 },
    g5: { ad: '5 inç hafif', oz: 'Tutumlu', tip: 'uzun', kol: 0.114, oran: 0.86, kutle: 0.128, alan: [0.0070, 0.0165], hacim: [0.036, 0.04, 0.15], cap: 5.2, donus: 480, rest: 0.042, bat: 0.3, yuk: 0.16 },
    u7: { ad: '7 inç uzun menzil', oz: 'Uzağa gider', tip: 'uzun', kol: 0.158, oran: 0.86, kutle: 0.268, alan: [0.0125, 0.0300], hacim: [0.05, 0.05, 0.19], cap: 7.2, donus: 420, rest: 0.052, bat: 0.6, yuk: 0.35 },
    a10: { ad: '10 inç taşıyıcı', oz: 'Yük taşır', tip: 'agir', kol: 0.222, oran: 0.95, kutle: 0.640, alan: [0.0270, 0.0640], hacim: [0.075, 0.08, 0.26], cap: 10.3, donus: 260, rest: 0.118, bat: 1.2, yuk: 1.2 },
  };
  UG.PARCALAR = { motor: MOTOR, pervane: PERVANE, batarya: BATARYA, yuk: YUK, govde: GOVDE };

  /* ---------- hazır araçlar ---------- */
  const HAZIR = {
    minik: { ad: 'Minik', acik: '2,5 inç, çemberli. Kapalı alanda ve dar yerde rahat; rüzgârda zorlanır.', g: 'x25', m: 'm1404', p: 'p25', b: 'b4s650', y: 'yok', renk: 0x19d3c5, kamera: 18, bakis: 82 },
    cember: { ad: 'Çember', acik: '3 inç, pervaneleri çemberle korunur. Yakın çekim ve ilk uçuşlar için.', g: 'x3', m: 'm1507', p: 'p30', b: 'b4s1100', y: 'kucuk', renk: 0xffb547, kamera: 15, bakis: 80 },
    yaris: { ad: 'Yarış', acik: '5 inç, hafif ve sert. En hızlı ve en çabuk dönen araç.', g: 'y5', m: 'm2207y', p: 'p51y', b: 'b6s1100', y: 'yok', renk: 0xff5a4d, kamera: 38, bakis: 84 },
    akro: { ad: 'Akrobasi', acik: '5 inç, kameralı. Takla, dalış ve akıcı çekim için dengeli araç.', g: 'a5', m: 'm2207', p: 'p51', b: 'b6s1300', y: 'aksiyon', renk: 0x8e7bff, kamera: 26, bakis: 82 },
    gezgin: { ad: 'Gezgin', acik: '5 inç, hafif ve tutumlu. Yirmi dakikaya yakın sakin gezinti.', g: 'g5', m: 'm2006', p: 'p50s', b: 'b6s3000i', y: 'yok', renk: 0x5fe0a6, kamera: 18, bakis: 80 },
    uzun: { ad: 'Uzun menzil', acik: '7 inç. Uzağa gider, rüzgâra dayanır, ağırdan döner.', g: 'u7', m: 'm2806', p: 'p70', b: 'b6s3300', y: 'aksiyon', renk: 0x4aa3ff, kamera: 22, bakis: 80 },
    agir: { ad: 'Taşıyıcı', acik: '10 inç. Yük taşır; kalkışı ve durması zaman ister.', g: 'a10', m: 'm3115', p: 'p100s', b: 'b6s8000', y: 'kargo', renk: 0xe9b949, kamera: 12, bakis: 78 },
  };

  /* ---------- batarya ---------- */
  const EGRI = {
    lipo: [3.05, 3.5, 3.65, 3.71, 3.75, 3.79, 3.84, 3.9, 3.98, 4.08, 4.2],
    liion: [2.6, 3.1, 3.3, 3.42, 3.52, 3.61, 3.7, 3.8, 3.91, 4.03, 4.15],
  };
  const bosGerilim = (tur, soc) => {                                                 // yüksüz hücre gerilimi
    const E = EGRI[tur] || EGRI.lipo, u = U.clamp(soc, 0, 1) * 10, i = Math.min(9, u | 0);
    return E[i] + (E[i + 1] - E[i]) * (u - i);
  };

  /* ---------- parçalardan araç ----------
     s: {ad, acik, g, m, p, b, y (parça kimlikleri), renk, kamera, bakis} → uçuşa hazır kayıt; f: hesapta kullanılan sabitler */
  function kur(s, id) {
    const g = GOVDE[s.g], mo = MOTOR[s.m], pe = PERVANE[s.p], ba = BATARYA[s.b], yu = YUK[s.y] || YUK.yok, ek = s.ikiz || null;
    const D = pe.cap * INC, hatve = pe.hatve * INC, od = pe.hatve / pe.cap;
    // itki ve güç katsayıları: kanat sayısı ve hatve oranından (tezgâh ölçülerine oturtuldu)
    const cT = 0.098 * Math.pow(pe.kanat, 0.75) * Math.pow(od, 0.55) * (g.tip === 'cember' ? 1.06 : 1);
    const verim = U.clamp(0.7 - 0.16 * od - 0.04 * (pe.kanat - 2) + 0.03 * Math.log2(pe.cap / 5), 0.38, 0.72);
    const cP = Math.pow(cT, 1.5) / (1.2533 * verim);
    const kT = (cT * RHO0 * Math.pow(D, 4)) / (TAU * TAU), kQ = (cP * RHO0 * Math.pow(D, 5)) / (TAU * TAU * TAU);   // T = kT·w², Q = kQ·w² (w rad/sn)
    const Kt = 60 / (TAU * mo.kv);
    const kutle = ek ? ek.kutle + yu.kutle : g.kutle + 4 * (mo.kutle + pe.kutle) + ba.kutle + yu.kutle;
    // motorların yeri ve eylemsizlik
    const a = g.kol / Math.sqrt(1 + g.oran * g.oran), b = a * g.oran, uc = mo.kutle + pe.kutle;
    const mg = Math.max(0.03, kutle - 4 * uc - ba.kutle), H = g.hacim, kutu = (m, x, y) => (m * (x * x + y * y)) / 12;
    const I = [
      4 * uc * b * b + kutu(mg, H[1] * 1.3, H[2]) + kutu(ba.kutle, 0.035, 0.075) + ba.kutle * 0.0009,
      4 * uc * (a * a + b * b) + kutu(mg, H[0], H[2]) + kutu(ba.kutle, 0.035, 0.075),
      4 * uc * a * a + kutu(mg, H[0], H[1] * 1.3) + kutu(ba.kutle, 0.035, 0.035) + ba.kutle * 0.0009,
    ];
    if (ek && ek.I) for (let i = 0; i < 3; i++) I[i] = ek.I[i];
    const J = mo.can + 0.3 * pe.kutle * (D / 2) * (D / 2);
    const wAsili = Math.sqrt((kutle * G) / 4 / kT);
    const tauM = U.clamp((0.6 * J) / ((Kt * Kt) / mo.R + 2 * kQ * wAsili), 0.012, 0.09);
    const k = {
      id: id || 'ozel', ad: s.ad, acik: s.acik || '', secim: { g: s.g, m: s.m, p: s.p, b: s.b, y: s.y },
      boy: pe.cap, govde: g.tip, kol: g.kol, oran: g.oran, renk: s.renk, kamera: s.kamera, bakis: s.bakis,
      govdeAd: g.ad, motor: mo, pervane: pe, batarya: ba, yuk: yu.kutle ? yu : null, ham3b: ek ? ek.model : null, kutle,
      f: {
        m: kutle, I, a, b, D, hatve: hatve * 1.15, kT, kQ, oranQT: kQ / kT, Kt, R: mo.R, I0: mo.I0, Im: mo.Im, J, tauM,
        tauD: Math.max(0.028, 2.1 * tauM), alan: [g.alan[0] + yu.alan, g.alan[1] + yu.alan * 0.7], disk: (Math.PI * D * D) / 4,
        S: ba.S, kap: ba.mah, Rb: ba.S * ba.R + 0.003, Ib: (ba.C * ba.mah) / 1000, tur: ba.tur,
        donus: g.donus, rest: ek ? ek.rest || g.rest : g.rest, yaricap: g.kol + D * 0.42,
      },
    };
    k.olcu = olc(k);
    return k;
  }
  // tam gerilimde motorun çıkabildiği dönüş hızı (rad/sn): sargı düşümü ve pervane yükü dengesi
  const enCokW = (f, V) => {
    const c = V - f.R * f.I0;
    if (c <= 0) return 0;
    const q = (f.R * f.kQ) / f.Kt, w = (-f.Kt + Math.sqrt(f.Kt * f.Kt + 4 * q * c)) / (2 * q);
    return Math.min(w, Math.sqrt((Math.max(0.1, f.Im - f.I0) * f.Kt) / f.kQ));            // sürücü akımı sınırlar
  };
  // w hızında dönen motorun bataryadan çektiği güç (W)
  const motorGuc = (f, w, qk) => { const i = (f.kQ * w * w * qk) / f.Kt + f.I0; return i * (f.Kt * w + i * f.R); };
  const ELEKTRONIK = 7;                                                               // uçuş bilgisayarı, kamera, görüntü vericisi (W)
  // gaz konumu ↔ itki oranı
  const gazdan = (g) => g * (0.25 + 0.75 * g), itkiden = (o) => (-0.25 + Math.sqrt(0.0625 + 3 * Math.max(0, o))) / 1.5;

  /* ---------- ortak hesaplar: uçuş adımı, ölçüler, deney tezgâhı ve rüzgâr tüneli bunları kullanır ---------- */
  const SURTUNME = 0.19;                                                              // pervane düzlemindeki doğrusal sürüklenme (1/sn, asılı devirde)
  // Öteleme kaldırması: yandan gelen taze hava, pervanenin kendi indirdiği havayı seyreltir ve aynı devirde itki artar.
  // T bir pervanenin itkisi (N), vyan pervane düzlemindeki hız; dönen değer kazanılan eksenel hızdır (m/sn)
  const oteleme = (f, T, vyan, ro) => {
    const a = Math.max(0.01, T) / (2 * ro * f.disk), y = vyan * vyan;                    // a: asılıyken indirilen havanın hızının karesi
    return Math.sqrt(a) - Math.sqrt((Math.sqrt(y * y + 4 * a * a) - y) / 2);
  };
  // W güç çekilirken bataryanın oturduğu gerilim (batarya() ile aynı denge)
  function yukte(f, W, soc) {
    const V0 = bosGerilim(f.tur, soc) * f.S;
    let V = V0;
    for (let i = 0; i < 24; i++) V = yukAdim(f, V0, V, W);
    return V;
  }
  const yukAdim = (f, V0, V, W) => { const a = W / Math.max(1, V); return V + (Math.max(V0 * 0.3, V0 - a * f.Rb * (1.3 + Math.max(0, a / f.Ib - 1))) - V) * 0.5; };

  /* deney tezgâhı: araç bağlı, hava durgun. gaz 0..1 → itki (N), w (rad/sn), sargi ve akim (A), guc (W) motor başına;
     topAkim, topGuc, gerilim bütün araç; isi: motorun bu gazda ulaşacağı sıcaklık (°C), tau: ısınma süresi (sn) */
  function tezgah(k, gaz, soc) {
    const f = k.f, V0 = bosGerilim(f.tur, soc) * f.S, o = Math.sqrt(gazdan(U.clamp(gaz, 0, 1)));
    let V = V0, w = 0, P = 0;
    for (let i = 0; i < 48; i++) { w = o * enCokW(f, V); P = w > 0 ? motorGuc(f, w, 1) : 0; V = yukAdim(f, V0, V, 4 * P + ELEKTRONIK); }
    const itki = f.kT * w * w, sargi = w > 0 ? (f.kQ * w * w) / f.Kt + f.I0 : 0;
    // ısı: sargı kaybı + demir kaybı; soğutma pervanenin üflediği havayla artar
    const sog = Math.pow(k.motor.kutle, 2 / 3) * (2 + 1.8 * Math.sqrt(Math.sqrt(itki / (2 * RHO0 * f.disk))));
    const kayip = sargi * sargi * f.R * 0.55 + (w > 0 ? f.I0 * f.Kt * w : 0);
    return { itki, w, sargi, akim: P / V, guc: P, verim: P > 0 ? (itki * 1000) / G / P : 0, topAkim: (4 * P + ELEKTRONIK) / V, topGuc: 4 * P + ELEKTRONIK, gerilim: V, isi: 25 + kayip / sog, tau: (k.motor.kutle * 480) / sog };
  }
  // v hızındaki havada aci kadar yatmış gövdenin sürüklenmesi (N, rüzgâr yönünde); r: pervane devri / asılı devir
  const surukle = (f, v, aci, r) => {
    const c = Math.cos(aci), s = Math.abs(Math.sin(aci)), kd = 0.5 * RHO0 * v, kr = SURTUNME * f.m * r;
    return v * (c * c * (kd * f.alan[0] + kr) + s * s * (kd * f.alan[1] + kr * 0.15));
  };
  /* v hızında (m/sn) düz ve sabit uçuş: step'teki kuvvetlerin dengesi.
     aci (rad), itki (N toplam), sur (N), w, r (devir / asılı devir), guc (W), gerilim, akim, gaz 0..1, pay: kullanılmayan itki oranı (eksi: uçamaz) */
  function duzUcus(k, v, soc) {
    const f = k.f, ag = f.m * G, kd = 0.5 * RHO0 * v, wa = Math.sqrt(ag / 4 / f.kT);
    let r = 1, th = 0, T = ag, w = wa, vb = 0, ot = 0;
    for (let i = 0; i < 14; i++) {
      const kr = SURTUNME * f.m * r;
      th = Math.atan((v * (kd * f.alan[0] + kr)) / ag);
      vb = v * Math.sin(th);
      T = ag * Math.cos(th) + vb * (kd * f.alan[1] + kr * 0.15);
      ot = oteleme(f, f.kT * w * w, v * Math.cos(th), RHO0);
      const B = ((vb - ot) * TAU) / f.hatve;
      w = (B + Math.sqrt(B * B + T / f.kT)) / 2;
      r = w / wa;
    }
    const guc = 4 * motorGuc(f, w, U.clamp(1 - (0.6 * vb * TAU) / (w * f.hatve), 0.25, 1.2)) + ELEKTRONIK;
    const V = yukte(f, guc, soc), wm = enCokW(f, V), en = 4 * f.kT * wm * wm * U.clamp(1 - ((vb - ot) * TAU) / (wm * f.hatve || 1), -0.15, 1.3);
    return { aci: th, itki: T, sur: surukle(f, v, th, r), w, r, guc, gerilim: V, akim: guc / V, gaz: itkiden((w * w) / (wm * wm || 1)), pay: en > 0 ? 1 - T / en : -1 };
  }
  /* hız–güç eğrisi: v [], guc [] ve üç hız: uzun (en uzun havada kalış), uzak (en uzağa gidiş), tepe; sure dakika, yol km */
  function egri(k) {
    const f = k.f, Wh = (f.kap / 1000) * 0.8 * bosGerilim(f.tur, 0.55) * f.S, o = { v: [], guc: [], uzun: null, uzak: null, tepe: null };
    let a = 0, b = 90;
    if (duzUcus(k, 0, 0.9).pay <= 0) return o;
    for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (duzUcus(k, m, 0.9).pay > 0) a = m; else b = m; }
    for (let i = 0; i <= 60; i++) {
      const v = (a * i) / 60, P = duzUcus(k, v, 0.55).guc, n = { v, guc: P, sure: (Wh / P) * 60, yol: (Wh / P) * v * 3.6 };
      o.v.push(v); o.guc.push(P);
      if (!o.uzun || n.sure > o.uzun.sure) o.uzun = n;
      if (!o.uzak || n.yol > o.uzak.yol) o.uzak = n;
      o.tepe = n;
    }
    return o;
  }

  /* parça uyumu: seçimin sırası gövde → motor → pervane → batarya → yük; sonraki parça öncekilere uymak zorundadır.
     uymaz(): uymuyorsa nedeni, uyuyorsa boş metin */
  const SIRA = ['g', 'm', 'p', 'b', 'y'], LISTE = { g: GOVDE, m: MOTOR, p: PERVANE, b: BATARYA, y: YUK };
  function uymaz(s, tur, id) {
    const g = GOVDE[s.g], mo = MOTOR[s.m], x = LISTE[tur][id], inc = Math.floor(g.cap * 2) / 2;
    if (tur === 'm') return inc < x.uygun[0] ? 'Bu gövdeye büyük' : inc > x.uygun[1] ? 'Bu gövdeye küçük' : '';
    if (tur === 'p') return x.cap > g.cap ? 'Bu gövdeye sığmaz' : x.cap < inc - 0.01 ? 'Bu gövdeye küçük' : '';
    if (tur === 'b') return x.S > mo.S[1] ? 'Bu motoru yakar' : x.S < mo.S[0] ? 'Bu motora gerilimi az' : x.kutle > g.bat ? 'Bu gövdeye ağır' : '';
    if (tur === 'y') return x.kutle > g.yuk ? 'Bu gövdeye ağır' : '';
    return '';
  }
  // bir parça değişince ona uymayan sonraki parçaları en yakın uyanla değiştirir; değişenlerin türlerini döndürür
  function uydur(s) {
    const deg = [];
    for (const t of SIRA) {
      if (LISTE[t][s[t]] && !uymaz(s, t, s[t])) continue;
      const hz = Object.keys(HAZIR).map((i) => HAZIR[i]).find((h) => h.g === s.g), uyan = Object.keys(LISTE[t]).filter((i) => !uymaz(s, t, i));
      const eski = LISTE[t][s[t]], fark = (i) => (eski ? Math.abs(Math.log((LISTE[t][i].kutle + 0.001) / (eski.kutle + 0.001))) : 0);
      s[t] = hz && uyan.indexOf(hz[t]) >= 0 ? hz[t] : uyan.sort((a, b) => fark(a) - fark(b))[0];
      deg.push(t);
    }
    return deg;
  }

  /* ölçüler (atölye gösterir): kutle, itki (toplam en çok, N), oran, asiliGaz, asiliA, sureAsili / sureKarma (dk), hiz (km/sa), akim (tam gaz, A), uyari [] */
  function olc(k) {
    const f = k.f, t = tezgah(k, 1, 0.9), itki = 4 * t.itki, ag = f.m * G, oran = itki / ag, s = k.secim;
    const Ah = duzUcus(k, 0, 0.55).akim, sure = Ah > 0 ? ((f.kap / 1000) * 0.8 * 60) / Ah : 0, e = egri(k);
    const uy = [];
    if (oran < 1.8) uy.push(oran < 1.05 ? 'Bu ağırlığı kaldıramaz.' : 'İtki az: bu ağırlıkla güvenli uçmaz.');
    for (const p of ['p', 'm', 'b', 'y']) if (GOVDE[s.g] && LISTE[p][s[p]] && uymaz(s, p, s[p])) uy.push(LISTE[p][s[p]].ad + ': ' + uymaz(s, p, s[p]).toLocaleLowerCase('tr') + '.');
    if (t.sargi > f.Im * 0.985) uy.push('Tam gazda motor akım sınırında, ısınır.');
    if (t.topAkim > f.Ib * 1.45) uy.push('Batarya tam gazda bu akımı veremez, gerilim çöker.');
    return { kutle: f.m, itki, oran, asiliGaz: oran > 1 ? itkiden(1 / oran) : 1, asiliA: Ah, sureAsili: oran > 1 ? sure : 0, sureKarma: oran > 1 ? sure * (oran > 6 ? 0.5 : 0.68) : 0, hiz: e.tepe ? e.tepe.v * 3.6 : 0, akim: t.topAkim, gerilim: t.gerilim, guc: t.topGuc, uyari: uy };
  }

  /* ---------- uçuş adımı ---------- */
  const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _u = new THREE.Vector3();
  const Tm = [0, 0, 0, 0], Pm = [0, 0, 0, 0];

  // aracın değişken durumu: motor hızları, dönüş toplayıcıları, batarya
  const durum = () => ({ w: [0, 0, 0, 0], ix: 0, iy: 0, iz: 0, it: 0, kx: 0, kz: 0, t: 0, pol: 0, wMax: 1, gaz: 0, titre: 0 });

  function bataryaYenile(d) {
    const e = d.tel, f = d.arac && d.arac.f;
    e.mah = 0; e.soc = 1; e.a = 0; e.w = 0; e.gaz = 0; e.rpm = 0;
    e.s = f ? f.S : 4; e.kap = f ? f.kap : 5000;
    e.vh = f ? bosGerilim(f.tur, 1) : 4.2; e.v = e.vh * e.s;
    if (d.fiz) d.fiz.pol = 0;
  }
  function batarya(d, f, S, W, h) {
    const e = d.tel;
    e.w = W;
    e.a += (W / Math.max(3, e.v) - e.a) * U.damp(0.02, h);
    e.mah += (e.a * h) / 3.6;
    const sg = d.soguk || 0, Rb = f.Rb * (1 + 1.5 * sg);                              // hava.js: soğuk hava 0..1; kapasite düşer, iç direnç artar
    e.soc = Math.max(0, 1 - e.mah / (f.kap * (1 - 0.35 * sg)));
    S.pol += (e.a * Rb * 0.3 - S.pol) * U.damp(6, h);
    const asim = Math.max(0, e.a / f.Ib - 1);                                         // verebileceğinden çok çekilirse gerilim çöker
    let V = bosGerilim(f.tur, e.soc) * f.S - e.a * Rb * (1 + asim) - S.pol;
    if (e.soc < 0.03) V *= 0.12 + 0.88 * (e.soc / 0.03);                                // son damlada gerilim çöker, motorlar durur
    e.v += (Math.max(1, V) - e.v) * U.damp(0.03, h);
    e.vh = e.v / f.S; e.s = f.S; e.kap = f.kap;
  }

  /* d: drone; inp: {thr, yaw, pitch, roll} -1..1, isteğe bağlı gaz 0..1 (gerçek kumandanın gaz çubuğu); env: {agl, wind, lock, rho} */
  function step(d, h, inp, env) {
    const f = d.arac.f, S = d.fiz, m = UG.MODES[d.mode] || UG.MODES.kolay, e = d.tel, agl = env.agl, R = d.rates;
    const rk = (env.rho || RHO0) / RHO0, kT = f.kT * rk, kQ = f.kQ * rk;
    d.agl = agl;
    S.t += h;
    const wMax = (S.wMax = enCokW(f, e.v)), Tmax = kT * wMax * wMax, ag = f.m * G;
    const asili = itkiden(U.clamp(ag / (4 * Tmax || 1), 0, 1));                        // şu anki bataryayla asılı kalma gazı

    if (d.landed) {
      d.vel.set(0, 0, 0); R.set(0, 0, 0);
      S.ix = S.iy = S.iz = S.it = S.kx = S.kz = 0;
      d.pitch += (0 - d.pitch) * U.damp(0.1, h); d.roll += (0 - d.roll) * U.damp(0.1, h);
      _e.set(d.pitch, d.yaw, d.roll, 'YXZ'); d.quat.setFromEuler(_e);
      const bos = env.lock ? 0 : 0.13 * wMax;
      let W = ELEKTRONIK;
      for (let i = 0; i < 4; i++) { S.w[i] += ((d.hasarDurum[i] > 0.02 ? bos : 0) - S.w[i]) * U.damp(0.12, h); W += motorGuc(f, S.w[i], rk); }
      batarya(d, f, S, W, h);
      d.thrust += ((env.lock ? 0 : 0.08) - d.thrust) * U.damp(0.2, h);
      e.gaz = inp.gaz != null ? inp.gaz : 0; e.rpm = (S.w[0] * 60) / TAU;
      if (!env.lock && Tmax * 4 > ag * 1.04 && (inp.gaz != null && m.tmax && (m.gazli || m.rate) ? inp.gaz > asili * 1.06 : inp.thr > 0.18)) {
        d.landed = false; d.vel.y = 0.5;
        for (let i = 0; i < 4; i++) S.w[i] = Math.max(S.w[i], Math.sqrt((ag / 4) / kT) * 0.96);
      }
      return;
    }

    /* 1) pilotun isteği: dönüş hızları (rad/sn) ve toplam itki (N) */
    let rx, ry, rz, T;
    _u.set(0, 1, 0).applyQuaternion(d.quat);
    const upY = _u.y;
    if (d.mode === 'akro') {
      const rm = Math.min(f.donus, inp.gercek ? 1e3 : 430) * U.DEG;                      // ekrandaki çubukta dönüşler yumuşar
      rx = -inp.pitch * rm; rz = -inp.roll * rm; ry = -inp.yaw * Math.min(rm * 0.72, 7);
    } else {
      const wy = -inp.yaw * m.yaw, sy = Math.sin(d.yaw), cy = Math.cos(d.yaw);
      let pc, rc;
      if (d.mode === 'kolay') {
        const vf = -d.vel.x * sy - d.vel.z * cy, vr = d.vel.x * cy - d.vel.z * sy, aM = G * Math.tan(m.tilt);
        const hf = inp.pitch >= 0 ? inp.pitch * m.vmax : inp.pitch * m.vback, hr = inp.roll * m.vside;      // istenen hız; 0,36: o hızdaki hava direncinin payı
        if (Math.abs(hf) + Math.abs(hr) < 0.6 && Math.hypot(vf, vr) < 3) {                  // rüzgâra karşı yerini tutar (birikim dünya ekseninde)
          S.kx = U.clamp(S.kx - d.vel.x * 1.4 * h, -6, 6); S.kz = U.clamp(S.kz - d.vel.z * 1.4 * h, -6, 6);
        }
        const af = U.clamp((hf - vf) * 1.9 + hf * 0.36 - S.kx * sy - S.kz * cy, -aM, aM);
        const ar = U.clamp((hr - vr) * 1.9 + hr * 0.36 + S.kx * cy - S.kz * sy - wy * vf * 0.8, -aM, aM);     // dönerken yana savrulmasın
        pc = -Math.atan(af / G); rc = -Math.atan(ar / G);
      } else { pc = -inp.pitch * m.tilt; rc = -inp.roll * m.tilt; }
      // istenen yukarı yön → gövdedeki açı hatası → dönüş hızı (ters dönükken de doğru yoldan düzelir)
      const x0 = -Math.sin(rc), y0 = Math.cos(rc) * Math.cos(pc), z0 = Math.cos(rc) * Math.sin(pc);
      _v.set(x0 * cy + z0 * sy, y0, -x0 * sy + z0 * cy);
      _q.copy(d.quat); _q.x = -_q.x; _q.y = -_q.y; _q.z = -_q.z;
      _v.applyQuaternion(_q);
      const sn = Math.hypot(_v.x, _v.z), an = Math.atan2(sn, _v.y), kA = Math.min(11, 0.42 / f.tauD), lim = Math.min(f.donus, 520) * U.DEG;
      const w = U.clamp(an * kA, 0, lim) / (sn > 1e-5 ? sn : 1);
      rx = sn > 1e-5 ? _v.z * w : 0; rz = sn > 1e-5 ? -_v.x * w : 0;
      if (sn <= 1e-5 && _v.y < 0) rz = lim;
      ry = wy * Math.max(0.2, upY);
    }
    let gaz;
    if (d.mode === 'akro' || m.gazli) {
      gaz = inp.gaz != null ? U.clamp(inp.gaz, 0, 1) : inp.thr >= 0 ? asili + inp.thr * (1 - asili) : asili * (1 + inp.thr);
      T = 4 * Tmax * gazdan(gaz);
      if (agl > 120) T = Math.min(T, ag * 0.8);
      S.it = 0;
    } else {
      let vz = inp.thr >= 0 ? inp.thr * m.up : inp.thr * m.down;
      if (d.mode === 'kolay' && agl < 5 && vz < 0) vz = Math.max(vz, -Math.max(1.1, agl * 0.9));
      if (agl > 120) vz = Math.min(vz, -(agl - 120) * 0.6);
      const er = vz - d.vel.y;
      S.it = U.clamp(S.it + er * 5 * h, -3, 5);
      T = U.clamp((f.m * (G + U.clamp(er * 6.5, -8.5, 12) + S.it)) / Math.max(upY, 0.42), 0.1 * ag, 4 * Tmax);
      gaz = itkiden(T / (4 * Tmax || 1));
    }
    S.gaz = gaz;

    /* 2) uçuş bilgisayarı, motorlar ve hareket: iki alt adım */
    const n = 2, dt = h / n, wx = env.wind ? env.wind.x : 0, wy = env.wind ? env.wind.y || 0 : 0, wz = env.wind ? env.wind.z : 0;
    const Tmin = 0.012 * Tmax, H = d.hasarDurum;
    let W = 0, rpm = 0;
    for (let s = 0; s < n; s++) {
      // dönüş denetimi: hız hatası → açısal ivme → tork
      const kR = 1 / f.tauD, ex = rx - R.x, ey = ry - R.y, ez = rz - R.z;
      const gev = dt * kR * 3;                                                            // toplayıcı büyük hatada birikmez: bırakınca geri sekme olmaz
      S.ix = U.clamp(S.ix + (ex * gev) / (1 + 2 * ex * ex), -60, 60); S.iy = U.clamp(S.iy + (ey * gev * 0.7) / (1 + 2 * ey * ey), -25, 25); S.iz = U.clamp(S.iz + (ez * gev) / (1 + 2 * ez * ez), -60, 60);
      const tx = f.I[0] * (ex * kR + S.ix), ty = f.I[1] * (ey * kR * 0.6 + S.iy), tz = f.I[2] * (ez * kR + S.iz);
      // motorlara dağıtım; doyarsa önce dönüş (yaw), sonra gaz ödün verir
      const px = tx / (4 * f.b), pz = tz / (4 * f.a), py = U.clamp(ty / (4 * f.oranQT), -0.22 * Tmax, 0.22 * Tmax);
      let lo = 1e9, hi = -1e9;
      for (let i = 0; i < 4; i++) {
        const on = i < 2 ? 1 : -1, sag = i === 1 || i === 2 ? 1 : -1;
        Pm[i] = on * px + sag * pz - YON[i] * py;
        if (Pm[i] < lo) lo = Pm[i]; if (Pm[i] > hi) hi = Pm[i];
      }
      const yer = Tmax - Tmin, k = hi - lo > yer ? yer / (hi - lo) : 1;
      const taban = U.clamp(T / 4, Tmin - lo * k, Tmax - hi * k);
      // hava akışı (gövde ekseninde)
      _q.copy(d.quat); _q.x = -_q.x; _q.y = -_q.y; _q.z = -_q.z;
      _v.set(d.vel.x - wx, d.vel.y - wy, d.vel.z - wz).applyQuaternion(_q);
      const vyan = Math.hypot(_v.x, _v.z), va = _v.y;
      const vi = Math.sqrt(Math.max(0.01, ag / 4) / (2 * RHO0 * rk * f.disk));            // pervanenin aşağı ittiği havanın hızı
      const girdap = Math.max(0, 1 - Math.abs(-va / vi - 1.15) / 0.6) * Math.max(0, 1 - vyan / (1.3 * vi));   // kendi girdabına çökme
      const ot = oteleme(f, taban, vyan, RHO0 * rk);
      const yerEtki = agl < f.D * 3 ? 1 + 0.16 * Math.exp((-2 * Math.max(0, agl - f.rest)) / f.D) : 1;
      let F = 0, qx = 0, qy = 0, qz = 0, wT = 0;
      W = ELEKTRONIK;
      for (let i = 0; i < 4; i++) {
        const is = taban + Pm[i] * k, hedef = H[i] > 0.02 ? Math.min(wMax, Math.sqrt(Math.max(0, is) / kT)) : 0, w0 = S.w[i];
        // ivmelenme motorun gücüyle, yavaşlama pervanenin direnciyle sınırlı
        const up = (f.Kt * f.Im * 1.15 - kQ * w0 * w0) / f.J, dn = -(f.Kt * f.Im * 0.55 + kQ * w0 * w0) / f.J;
        const w = (S.w[i] = Math.max(0, w0 + U.clamp((hedef - w0) * (1 - Math.exp(-dt / f.tauM)) / dt, dn, Math.max(0, up)) * dt));
        const ak = w > 20 ? TAU / (w * f.hatve) : 0;                                     // va·ak ilerleme oranı: hızlandıkça itki düşer
        const it = kT * w * w * U.clamp(1 - (va - ot) * ak, -0.15, 1.3) * (1 - 0.2 * girdap) * yerEtki * H[i];
        const tork = kQ * w * w * U.clamp(1 - 0.6 * va * ak, 0.25, 1.2) * (H[i] > 0.02 ? 1 : 0);
        Tm[i] = it;
        const on = i < 2 ? 1 : -1, sag = i === 1 || i === 2 ? 1 : -1;
        F += it; qx += on * f.b * it; qz += sag * f.a * it; qy -= YON[i] * tork;
        W += motorGuc(f, w, (tork / (kQ * w * w + 1e-9)) * rk) + Math.max(0, (f.J * w * (w - w0)) / dt) * 0.9;
        wT += w; rpm = Math.max(rpm, w);
      }
      // sarsıntı: girdap ve kırık pervane
      const tt = S.t + s * dt, sars = (4 - H[0] - H[1] - H[2] - H[3]) * 6 * Math.min(1, wT / (2 * wMax + 1)), gs = girdap * girdap * 62;
      S.titre = sars + girdap * 6;
      if (gs > 0.5) { qx += f.I[0] * gs * (Math.sin(tt * 37) + Math.sin(tt * 53 + 1.3)); qz += f.I[2] * gs * (Math.sin(tt * 41 + 0.4) + Math.sin(tt * 59 + 2.2)); }
      if (sars > 0.05) {
        qx += f.I[0] * sars * (Math.sin(tt * 61) + Math.sin(tt * 97 + 1.7)); qz += f.I[2] * sars * (Math.sin(tt * 71 + 0.6) + Math.sin(tt * 103 + 2.9));
        qy += f.I[1] * sars * 0.25 * Math.sin(tt * 43);
      }
      // açısal hareket
      const I = f.I, sn = 0.35 + 0.012 * vyan;
      const ax = (qx - (I[2] - I[1]) * R.y * R.z) / I[0], ay = (qy - (I[0] - I[2]) * R.z * R.x) / I[1], az = (qz - (I[1] - I[0]) * R.x * R.y) / I[2];
      R.x += (ax - R.x * sn) * dt; R.y += (ay - R.y * sn * 0.6) * dt; R.z += (az - R.z * sn) * dt;
      const rr = R.length();
      if (rr > 45) R.multiplyScalar(45 / rr);
      if (rr > 1e-6) { const y = Math.min(rr, 45) * dt * 0.5, q = Math.sin(y) / rr; _q.set(R.x * q, R.y * q, R.z * q, Math.cos(y)); d.quat.multiply(_q).normalize(); }
      // doğrusal hareket: itki, ağırlık, gövde ve pervane sürüklenmesi
      const vv = Math.hypot(vyan, va), kd = 0.5 * RHO0 * rk * vv, kr = SURTUNME * f.m * (wT / 4 / Math.sqrt(ag / 4 / f.kT));
      _u.set(-_v.x * (kd * f.alan[0] * 1.15 + kr), F - _v.y * (kd * f.alan[1] + kr * 0.15), -_v.z * (kd * f.alan[0] + kr)).applyQuaternion(d.quat);
      d.vel.x += (_u.x / f.m) * dt; d.vel.y += (_u.y / f.m - G) * dt; d.vel.z += (_u.z / f.m) * dt;
      d.pos.addScaledVector(d.vel, dt);
    }
    _e.setFromQuaternion(d.quat, 'YXZ');
    d.pitch = _e.x; d.yaw = _e.y; d.roll = _e.z; d.yawRate = R.y;
    batarya(d, f, S, W, h);
    e.gaz = gaz; e.rpm = (rpm * 60) / TAU;
    const ort = (S.w[0] + S.w[1] + S.w[2] + S.w[3]) / 4 / (wMax || 1);
    d.thrust += (U.clamp(ort, 0, 1) - d.thrust) * U.damp(0.03, h);
  }

  /* ---------- seçim ---------- */
  const modeller = {};                                                                // son uçulan araçların modelleri
  function birak(kok) {                                                               // modelin kendine ait geometri, malzeme ve dokularını bellekten atar
    if (kok.parent) kok.parent.remove(kok);
    kok.traverse((o) => {
      if (o.geometry && !o.isSprite && !o.geometry.userData.shared) o.geometry.dispose();
      for (const m of [].concat(o.material || [])) if (!m.userData.shared) { for (const n of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap']) if (m[n] && !m[n].__shared) m[n].dispose(); m.dispose(); }
    });
  }
  UG.ARACLAR = {
    kesif: { id: 'kesif', ad: 'Keşif dronu', acik: 'Katlanır, askılı kameralı. Ufku düz tutar; termal görüş, yakınlaştırma ve eve dönüş ondadır.', boy: 8.5, kutle: 0.9, f: null,
      olcu: { kutle: 0.9, itki: 32.7, oran: 3.7, asiliGaz: 0.27, asiliA: 11.7, sureAsili: 22.5, sureKarma: 20.6, hiz: 87, akim: 74, gerilim: 14.6, guc: 1082, uyari: [] } },   // drone.js'teki hesabın verdiği değerler
  };
  for (const id in HAZIR) UG.ARACLAR[id] = kur(HAZIR[id], id);

  function sec(id) {
    const d = UG.game.drone, k = UG.ARACLAR[id] || UG.ARACLAR.kesif, f = k.f;
    if (!modeller.kesif) modeller.kesif = d.model;
    if (d.aracKimlik !== k.id || (f && d.arac !== k)) {
      const M = UG.models;
      let mo = modeller[k.id];
      if (!mo || (f && mo.userData.kayit !== k)) {
        const eski = mo;
        mo = f && M.fpv ? M.fpv(k) : M.drone();
        mo.userData.kayit = k;
        d.modelSec(mo);
        if (eski) birak(eski);
      } else d.modelSec(mo);
      delete modeller[k.id]; modeller[k.id] = mo;                                       // en son kullanılan sona geçer
      const ids = Object.keys(modeller).filter((i) => i !== 'kesif' && i !== k.id);
      if (ids.length > 2) { birak(modeller[ids[0]]); delete modeller[ids[0]]; }
      d.aracKimlik = k.id;
      d.arac = f ? k : null;
      d.fiz = f ? durum() : null;
      d.radius = f ? f.yaricap : 0.3;
      d.rest = f ? f.rest : UG.models.REST;
      d.sabitKamera = f ? k.kamera : null;
      d.bakis = f ? k.bakis : 0;
    }
    bataryaYenile(d);
    return k;
  }

  // bu görevde uçulacak araç: görev belirliyorsa o; hedef arama askılı kamera ister; yoksa pilotun seçtiği
  const secili = (m) => (m && m.arac) || (m && m.steps.some((s) => s.t === 'tag') ? 'kesif' : UG.ARACLAR[UG.settings.arac] ? UG.settings.arac : 'kesif');

  UG.fizik = { secili, kur, olc, step, sec, birak, durum, bataryaYenile, bosGerilim, enCokW, motorGuc, itkiden, gazdan, tezgah, duzUcus, surukle, egri, uymaz, uydur, HAZIR };

  UG.ayarVarsayilan.arac = 'kesif';
  UG.ekle({
    ad: 'fizik',
    hazirla(m) { sec(secili(m)); },
    baslat() { bataryaYenile(UG.game.drone); },
    // süreli bataryalı görevlerde gerçek araçların kendi bataryası geçerlidir
    fizik() { const g = UG.game, d = g.drone; if (d.arac && g.mission.battery) g.batLeft = g.mission.battery * d.tel.soc; },
  });
})();
