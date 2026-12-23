/* HİSAR 360 · eklem tabanlı hareket figürü (şınav, mekik, koşu). Dış görsel ve video yok; tamamı kod. Kaynak: hisar360 spor-yeni/figur.js.
 * Model: yan görünüş, birim metre, y yukarı, zemin y=0. Kemik boyları Winter antropometrisinden (boy 1,75 m) sabit.
 * Zemin teması: şınavda el ve ayak parmağı, mekikte kalça ve topuk yere sabit; konumlar iki kemikli ters kinematikle (IK)
 * çözülür, böylece kemik boyu hiç değişmez ve temas noktası kaymaz. Koşuda eklem açıları yürüyüş döngüsü anahtar
 * karelerinden (kalça/diz/ayak bileği) Catmull-Rom ile; basan ayak zemine sabitlenir, uçuş evresinde leğen kemiği
 * balistik yay çizer, zemin basan ayağın hızıyla kayar (ayak kaymaz).
 * Yanlış form: şınavda "kalça düşük" (gövde çizgisi kırılır), mekikte "eksik hareket" (dirsek uyluğa değmez).
 * Çizim tek <canvas>; döngü yalnız görünürken ve süre sınırlı (varsayılan 9 sn) çalışır; hareket azaltmada iki sabit poz. */
(function () {
  const H = 1.75, L = {ua: .186 * H, fa: .146 * H, th: .245 * H, sh: .246 * H, tr: .288 * H, nk: .052 * H, hd: .065 * H};
  const R = Math.PI / 180;
  const v = (x, y) => ({x, y}), ek = (a, b) => v(a.x + b.x, a.y + b.y), olc = (a, k) => v(a.x * k, a.y * k);
  const yon = (a, d) => v(Math.cos(a * R) * d, Math.sin(a * R) * d), uz = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const aci = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) / R;
  const kat = (a, aci_, d) => ek(a, yon(aci_, d));
  const yumusak = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  /** İki kemikli IK: a'dan c'ye l1+l2; bükülme yönü isaret (+1/−1). Dirsek/diz konumu döner. */
  function ik(a, c, l1, l2, isaret) {
    let d = uz(a, c); d = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4);
    const A = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) / R;
    return kat(a, aci(a, c) + isaret * A, l1);
  }
  const ekAci = (a, b, c) => { const x = aci(b, a), y = aci(b, c); let d = Math.abs(x - y) % 360; return d > 180 ? 360 - d : d; };
  function cr(noktalar, t) { // periyodik Catmull-Rom (eşit aralıklı)
    const n = noktalar.length, f = t * n, i = Math.floor(f) % n, u = f - Math.floor(f);
    const p0 = noktalar[(i - 1 + n) % n], p1 = noktalar[i], p2 = noktalar[(i + 1) % n], p3 = noktalar[(i + 2) % n];
    return .5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
  }

  /* ── ŞINAV ── yüz sağa; ayak parmağı (0,0), el zeminde omuz altında */
  function sinav(t, hatali) {
    // 1,5 sn döngü: üstte bekle → in (0,55 sn) → altta kısa dur → kalk
    const p = t < .12 ? 0 : t < .5 ? yumusak((t - .12) / .38) : t < .58 ? 1 : t < .96 ? 1 - yumusak((t - .58) / .38) : 0;
    const bacak = L.sh + L.th, Lt = bacak + L.tr, kol = L.ua + L.fa, bilek = .035;
    const ayakUcu = v(0, 0);
    const ayakB = th => kat(ayakUcu, th + 82, .135);
    const omuzY = th => ayakB(th).y + Lt * Math.sin(th * R);
    // üst: kollar dik (%98,5 uzunluk); alt: omuz zeminden 0,30 m
    const thUst = Math.asin((bilek + .985 * kol - .128) / Lt) / R, thAlt = Math.asin((.29 - .128) / Lt) / R;
    const el = v(ayakB(thUst).x + Lt * Math.cos(thUst * R) - .05, bilek);
    const derin = hatali ? .82 : 1; // hatalıda tam inmiyor da
    const th = thUst + (thAlt - thUst) * p * derin;
    const ayak = ayakB(th);
    let omuz = kat(ayak, th, Lt), kalca;
    if (hatali) { // kalça düşük: omuz biraz yaklaşır, kalça aşağı bükülür
      omuz = kat(ayak, th + 1.5, Lt * .968);
      kalca = ik(ayak, omuz, bacak, L.tr, -1);
    } else kalca = kat(ayak, th, bacak);
    const diz = kat(ayak, aci(ayak, kalca), L.sh);
    const d1 = ik(el, omuz, L.fa, L.ua, -1), d2 = ik(el, omuz, L.fa, L.ua, 1), d3 = d1.x < d2.x ? d1 : d2; // dirsek ayaklara (geriye) bakar
    // dirsek ~45° yana açılır: yan görünüşte kol düzlemine dik sapma cos(açılma) ile kısalır
    const ac_ = Math.cos(p * 40 * R), ex = el.x + (omuz.x - el.x) * .5, ey = el.y + (omuz.y - el.y) * .5;
    const dirsek = v(ex + (d3.x - ex) * (0.55 + .45 * ac_), ey + (d3.y - ey) * (0.55 + .45 * ac_));
    const gov = aci(kalca, omuz);
    const boyun = kat(omuz, gov + 4, L.nk), bas = kat(boyun, gov + 2, L.hd + .03);
    return {
      tur: 'sinav', zemin: 0,
      J: {bas, boyun, omuz, dirsek, bilek: el, elUc: v(el.x + .085, .012), kalca, diz, ayak, topuk: kat(ayak, th + 170, .07), parmak: v(.035, 0), ayakUcu},
      olcu: {dirsek: Math.round(ekAci(omuz, dirsek, el)), govde: Math.round(ekAci(omuz, kalca, ayak))},
      vurgu: hatali ? ['kalca'] : [], uyari: hatali ? 'Kalça düşük · gövde çizgisi kırık' : null
    };
  }

  /* ── MEKİK ── sırtüstü, baş solda; kalça ve topuk yere sabit; kollar göğüste çapraz (uygulamadaki çizimle aynı) */
  const MK = (() => {
    const kalca = v(0, .11), ayak = v(.60, .085);
    const diz = ik(kalca, ayak, L.th, L.sh, 1);
    return {kalca, ayak, diz};
  })();
  function mekikPoz(phi) {
    const {kalca, ayak, diz} = MK;
    const kivrim = 16 * Math.min(1, Math.max(0, (176 - phi) / 70)); // kalkarken sırt yuvarlanır (C eğrisi)
    const bel = kat(kalca, phi, L.tr * .45), omuz = kat(bel, phi - kivrim, L.tr * .55);
    const u = aci(bel, omuz), n = u - 90; // n: göğüs (ön) yönü — baş solda iken yukarı
    const boyun = kat(omuz, u - kivrim * .6, L.nk), bas = kat(boyun, u - kivrim * .9, L.hd + .03);
    const dirsek = kat(omuz, u + 180 + 58, L.ua * .9);
    const hedef = ek(omuz, ek(yon(u, -.02), yon(n, .13))), elHedef = kat(dirsek, aci(dirsek, hedef), L.fa * .9);
    return {kalca, bel, omuz, boyun, bas, dirsek, bilek: elHedef, diz, ayak, topuk: v(ayak.x - .05, 0), parmak: v(ayak.x + .17, 0), u};
  }
  const uyluguzak = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))); return uz(p, v(a.x + k * dx, a.y + k * dy)); };
  const MK_UST = (() => { let en = 90, eniyi = 1e9; for (let f = 150; f >= 45; f -= .5) { const P = mekikPoz(f), hedef = v(P.kalca.x + (P.diz.x - P.kalca.x) * .62, P.kalca.y + (P.diz.y - P.kalca.y) * .62 + .085), d = uz(P.dirsek, hedef); if (d < eniyi) { eniyi = d; en = f; } } return en; })();
  function mekik(t, hatali) {
    const p = t < .1 ? 0 : t < .48 ? yumusak((t - .1) / .38) : t < .56 ? 1 : t < .92 ? 1 - yumusak((t - .56) / .36) : 0;
    const ust = hatali ? MK_UST + 26 : MK_UST;
    const phi = 176 + (ust - 176) * p;
    const P = mekikPoz(phi);
    return {tur: 'mekik', zemin: 0, J: P,
      olcu: {govde: Math.round(180 - phi), diz: Math.round(ekAci(P.kalca, P.diz, P.ayak))},
      vurgu: hatali && p > .9 ? ['dirsek'] : [], uyari: hatali ? 'Eksik hareket · dirsek uyluğa değmiyor' : null};
  }

  /* ── KOŞU ── yüz sağa; döngü 0,70 sn (≈171 adım/dk); açı anahtar kareleri: sağ bacak, 0 = sağ ayak basışı */
  const KS = {
    kalca: [28, 20, 8, -6, -18, -12, 8, 28, 40, 36],
    diz: [18, 36, 42, 30, 18, 52, 96, 112, 70, 28],
    bilek: [2, 12, 16, 0, -24, -18, -6, 2, 4, 4],
    temas: .38
  };
  // Yanlış form (aşırı uzun adım): basışta kalça fleksiyonu fazla, diz neredeyse kilitli, ayak bileği dorsifleksiyonda (topuk önde)
  const KS_HATA = {kalca: [40, 26, 8, -6, -18, -12, 10, 34, 50, 46], diz: [4, 22, 38, 30, 18, 52, 96, 108, 52, 10], bilek: [16, 10, 14, 0, -24, -18, -6, 4, 12, 16]};
  let KSA = KS;
  function bacakZinciri(pelvis, t) {
    const h = cr(KSA.kalca, t), k = cr(KSA.diz, t), a = cr(KSA.bilek, t);
    const uy = -90 + h, ba = uy - k, ay = ba + 90 + a;
    const diz = kat(pelvis, uy, L.th), bil = kat(diz, ba, L.sh);
    const topuk = ek(bil, ek(yon(ay, -.05), yon(ay - 90, .065))), uc = ek(bil, ek(yon(ay, .16), yon(ay - 90, .06)));
    return {diz, bilek: bil, topuk, uc, alt: Math.min(topuk.y, uc.y), h};
  }
  function kosuPelvisY(t) { // basan bacak zemine; uçuşta balistik
    const yer = tt => -bacakZinciri(v(0, 0), ((tt % 1) + 1) % 1).alt;
    const ft = ((t % .5) + .5) % .5; // iki adım simetrik
    if (ft <= KS.temas) return yer(ft);
    const a = yer(KS.temas), b = yer(.5), u = (ft - KS.temas) / (.5 - KS.temas);
    return a + (b - a) * u + 4 * .018 * u * (1 - u);
  }
  let zeminKay = 0, oncekiT = null, oncekiX = null, sonHiz = 2.2;
  function kosu(t, hatali) {
    KSA = hatali ? KS_HATA : KS;
    const py = kosuPelvisY(t), pelvis = v(0, py);
    const sag = bacakZinciri(pelvis, t), sol = bacakZinciri(pelvis, (t + .5) % 1);
    const egim = hatali ? 1 : 8, omuz = kat(pelvis, 90 - egim, L.tr);
    const kolS = -.75 * sag.h + 4, kolL = -.75 * sol.h + 4;
    const kol = (aOmz, s) => { const ud = -90 + s, dirsek = kat(aOmz, ud, L.ua), e = 82 + Math.max(0, s) * .5; return {dirsek, el: kat(dirsek, ud + e, L.fa)}; };
    const kS = kol(omuz, kolS), kL = kol(omuz, kolL);
    const boyun = kat(omuz, 90 - egim + 4, L.nk), bas = kat(boyun, 90 - 2, L.hd + .03);
    // zemin kaydırma: basan ayağın yatay hızı (ayak zeminde kaymaz)
    const basan = (t % 1) < KS.temas ? sag : ((t + .5) % 1) < KS.temas ? sol : null;
    const anahtar = basan === sag ? 's' : basan === sol ? 'l' : null;
    if (anahtar && oncekiX && oncekiX.k === anahtar && t > oncekiT) { const dx = (basan.uc.x + basan.topuk.x) / 2 - oncekiX.x; zeminKay += dx; sonHiz = -dx / (t - oncekiT); }
    else if (oncekiT !== null) { let dt = t - oncekiT; if (dt < 0) dt += 1; zeminKay -= sonHiz * dt; }
    oncekiT = t; oncekiX = anahtar ? {k: anahtar, x: (basan.uc.x + basan.topuk.x) / 2} : null;
    return {tur: 'kosu', zemin: 0, kay: zeminKay,
      J: {bas, boyun, omuz, kalca: pelvis, dirsek: kS.dirsek, bilek: kS.el, diz: sag.diz, ayak: sag.bilek, topuk: sag.topuk, parmak: sag.uc,
        uzak: {dirsek: kL.dirsek, bilek: kL.el, diz: sol.diz, ayak: sol.bilek, topuk: sol.topuk, parmak: sol.uc}},
      olcu: {diz: Math.round(180 - cr(KSA.diz, t)), kalca: Math.round(cr(KSA.kalca, t))}, vurgu: hatali && (t % 1) < .14 ? ['ayak', 'diz'] : [], uyari: hatali ? 'Aşırı uzun adım · diz kilitli, topukla sert basış' : null};
  }

  const HAREKET = {sinav: {f: sinav, sure: 1500}, mekik: {f: mekik, sure: 1600}, kosu: {f: kosu, sure: 700}};

  /* ── Çizim: hacimli uzuv (konik kapsül) + iskelet çizgisi + eklem işaretleri (hareket yakalama görünümü) ── */
  function kapsul(c, a, b, ra, rb) {
    const an = Math.atan2(b.y - a.y, b.x - a.x), n = an + Math.PI / 2;
    c.beginPath();
    c.arc(a.x, a.y, ra, n, n + Math.PI);
    c.arc(b.x, b.y, rb, n + Math.PI, n);
    c.closePath(); c.fill();
  }
  function ciz(c, poz, s) {
    const {W, Hh, olcek, ox, oy} = s;
    const P = p => v(ox + p.x * olcek, oy - p.y * olcek);
    const J = {}; for (const k in poz.J) if (k !== 'uzak' && k !== 'u') J[k] = P(poz.J[k]);
    const U = poz.J.uzak ? Object.fromEntries(Object.entries(poz.J.uzak).map(([k, p]) => [k, P(p)])) : null;
    const r = m => m * olcek;
    c.clearRect(0, 0, W, Hh);
    // zemin + ölçek çizgileri
    const zy = oy;
    c.strokeStyle = s.zemin; c.lineWidth = 1; c.beginPath(); c.moveTo(0, zy + .5); c.lineTo(W, zy + .5); c.stroke();
    c.fillStyle = s.zeminNokta; const ara = r(.25), kay = poz.kay ? ((poz.kay * olcek) % ara + ara) % ara : 0;
    for (let x = kay - ara; x < W; x += ara) c.fillRect(Math.round(x), zy + 4, Math.max(1, r(.08)), 2);
    // temas gölgesi
    c.fillStyle = s.golge; c.beginPath(); c.ellipse(J.kalca.x, zy + 2, r(.55), r(.03), 0, 0, Math.PI * 2); c.fill();
    const uzuv = (a, b, ra, rb, renk) => { c.fillStyle = renk; kapsul(c, a, b, r(ra), r(rb)); };
    // uzak taraf (koşuda ayrı açılar; diğerlerinde hafif kaydırılmış aynı poz)
    const uz_ = U || {dirsek: v(J.dirsek.x - 3, J.dirsek.y - 2), bilek: v(J.bilek.x - 3, J.bilek.y), diz: v(J.diz.x - 3, J.diz.y - 2), ayak: v(J.ayak.x - 3, J.ayak.y), topuk: v(J.topuk.x - 3, J.topuk.y), parmak: v(J.parmak.x - 3, J.parmak.y)};
    uzuv(J.kalca, uz_.diz, .075, .055, s.uzak); uzuv(uz_.diz, uz_.ayak, .053, .036, s.uzak); uzuv(uz_.topuk, uz_.parmak, .03, .025, s.uzak);
    uzuv(J.omuz, uz_.dirsek, .046, .038, s.uzak); uzuv(uz_.dirsek, uz_.bilek, .037, .03, s.uzak);
    // gövde: göğüs → bel → kalça hacmi
    const bel = poz.J.bel ? P(poz.J.bel) : v((J.omuz.x + J.kalca.x) / 2, (J.omuz.y + J.kalca.y) / 2);
    uzuv(J.kalca, bel, .1, .095, s.govde); uzuv(bel, J.omuz, .095, .115, s.govde);
    uzuv(J.omuz, J.boyun, .055, .05, s.govde);
    c.fillStyle = s.govde; c.beginPath(); c.arc(J.bas.x, J.bas.y, r(.1), 0, Math.PI * 2); c.fill();
    // yakın taraf
    uzuv(J.kalca, J.diz, .08, .056, s.yakin); uzuv(J.diz, J.ayak, .055, .037, s.yakin); uzuv(J.topuk, J.parmak, .032, .026, s.yakin);
    uzuv(J.omuz, J.dirsek, .048, .039, s.yakin); uzuv(J.dirsek, J.bilek, .038, .03, s.yakin);
    if (J.elUc) uzuv(J.bilek, J.elUc, .03, .022, s.yakin);
    // iskelet çizgisi + eklemler
    c.strokeStyle = s.kemik; c.lineWidth = 1.5; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    const yol = [[J.bas, J.boyun, J.omuz, bel, J.kalca, J.diz, J.ayak, J.parmak], [J.omuz, J.dirsek, J.bilek], [J.ayak, J.topuk]];
    for (const y of yol) { c.moveTo(y[0].x, y[0].y); for (const p of y.slice(1)) c.lineTo(p.x, p.y); }
    c.stroke();
    for (const k of ['omuz', 'dirsek', 'bilek', 'kalca', 'diz', 'ayak']) {
      const p = J[k], hata = poz.vurgu.includes(k);
      c.fillStyle = hata ? s.hata : s.eklem; c.beginPath(); c.arc(p.x, p.y, hata ? 4.5 : 3, 0, Math.PI * 2); c.fill();
      if (hata) { c.strokeStyle = s.hata; c.lineWidth = 1.5; c.beginPath(); c.arc(p.x, p.y, 11, 0, Math.PI * 2); c.stroke(); }
    }
    // doğru şınavda gövde çizgisi kılavuzu
    if (poz.tur === 'sinav') {
      c.setLineDash([4, 4]); c.strokeStyle = poz.uyari ? s.hata : s.kilavuz; c.lineWidth = 1;
      c.beginPath(); c.moveTo(J.ayak.x, J.ayak.y); c.lineTo(J.omuz.x, J.omuz.y); c.stroke(); c.setLineDash([]);
    }
  }

  /** Figür bağlar: kap içinde canvas; {hareket, hatali, sure(ms), tema renkleri CSS değişkeninden} */
  function bagla(kap, ayar = {}) {
    const cv = document.createElement('canvas'); cv.setAttribute('role', 'img');
    kap.appendChild(cv);
    const c = cv.getContext('2d');
    let hareket = ayar.hareket || 'sinav', hatali = !!ayar.hatali, rafId = 0, bas = 0, bitis = 0, gorunur = false;
    const renkler = () => { const g = getComputedStyle(kap), r = n => g.getPropertyValue(n).trim();
      return {yakin: r('--fg-yakin'), uzak: r('--fg-uzak'), govde: r('--fg-govde'), kemik: r('--fg-kemik'), eklem: r('--fg-eklem'), hata: r('--fg-hata'), zemin: r('--fg-zemin'), zeminNokta: r('--fg-zemin-nokta'), golge: r('--fg-golge'), kilavuz: r('--fg-kilavuz')}; };
    let s = null;
    function boyut() {
      const w = kap.clientWidth, h = kap.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (w < 40 || h < 40) return false;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // kutu: döngüden 16 örnek; zemin altta, figür ortada
      let x0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < 16; i++) { const q = HAREKET[hareket].f(i / 16, hatali).J; for (const k in q) { const arr = k === 'uzak' ? Object.values(q.uzak) : k === 'u' ? [] : [q[k]]; for (const p of arr) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); } } }
      zeminKay = 0; oncekiT = null; oncekiX = null;
      x0 -= .14; x1 += .14; y1 += .14;
      const olcek = Math.min((w - 16) / (x1 - x0), (h - 18) / y1);
      s = {...renkler(), W: w, Hh: h, olcek, ox: w / 2 - (x0 + x1) / 2 * olcek, oy: h - 12};
    }
    function kare(simdi) {
      const sure = HAREKET[hareket].sure, t = ((simdi - bas) % sure) / sure;
      const poz = HAREKET[hareket].f(t, hatali);
      ciz(c, poz, s);
      ayar.olcuYaz && ayar.olcuYaz(poz);
      if (simdi < bitis && gorunur && !document.hidden) rafId = requestAnimationFrame(kare); else { rafId = 0; kap.classList.remove('oynuyor'); }
    }
    function sabit(t) { if (boyut() === false) return; const poz = HAREKET[hareket].f(t, hatali); ciz(c, poz, s); ayar.olcuYaz && ayar.olcuYaz(poz); }
    // Telefonda "Hareketi Azalt" açıksa sabit poz, döngü yok.
    const sade = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    function oynat(ms = ayar.sure || 9000) {
      if (boyut() === false) return; cancelAnimationFrame(rafId);
      if (sade()) { sabit(.53); return; }
      bas = performance.now(); bitis = bas + ms; kap.classList.add('oynuyor'); rafId = requestAnimationFrame(kare);
    }
    const io = new IntersectionObserver(g => { gorunur = g[0].isIntersecting; if (gorunur && !rafId && ayar.otomatik !== false && !kap.dataset.oynadi) { kap.dataset.oynadi = 1; oynat(); } });
    io.observe(kap);
    const gizlenince = () => { if (document.hidden) { cancelAnimationFrame(rafId); rafId = 0; } };
    document.addEventListener('visibilitychange', gizlenince);
    boyut(); sabit(0);
    // birak: ekran yeniden çizilince gözlemci ve dinleyici bırakılır (sızıntı yok).
    const birak = () => { io.disconnect(); document.removeEventListener('visibilitychange', gizlenince); cancelAnimationFrame(rafId); rafId = 0; };
    return {oynat, sabit, birak, degistir(h, hat) { hareket = h; hatali = !!hat; zeminKay = 0; oncekiT = null; oncekiX = null; oynat(); }, get hareket() { return hareket; }, get hatali() { return hatali; }};
  }
  window.HisarFigur = {bagla, HAREKET, _test: {mekikPoz, sinav, mekik, kosu, MK_UST, ik, uz, L}};
})();
