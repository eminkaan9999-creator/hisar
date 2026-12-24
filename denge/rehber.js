/*
 * Hareketin doğrusu ve kameranın yakaladığı hatalar ("Kamera neye bakar" bölümünde).
 *
 * Üç boyutlu örnek insan (figur.js) seçilen hareketi yapar; kameranın yeri kaydırılarak değiştirilir. Altındaki karar elle yazılmış DEĞİLDİR: aynı hareket, seçilen yerden
 * görünen eklemleriyle GERÇEK sayaca (cekirdek.js) verilir, sayacın verdiği karar yazılır. Kameranın o yerinden görülmeyen hata da böylece görülmez çıkar.
 */
(function () {
  'use strict';
  const C = window.SayimCekirdek, F = window.SayimFigur, Z = window.SayimCizim, T = window.SayimTeknik;
  const el = (ad, oz = {}, ...ic) => { const e = document.createElement(ad); for (const [k, v] of Object.entries(oz)) { if (k === 'class') e.className = v; else if (k === 'on') for (const [o, f] of Object.entries(v)) e.addEventListener(o, f); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...ic); return e; };
  /** Örnekler. d: ne kadar iner (kalkar, çeker); don: başlangıca ne kadar döner; secenek: figürün duruşu; yon: hatanın görüldüğü yer (örnek seçilince kamera oraya geçer); beklenen: sayacın iyi bir yerden vermesi gereken karar (testi: rehber.cjs). */
  const ORNEK = {
    sinav: { yon: 15, yukseklik: 0.8, l: [
      ['Doğrusu', 'Gövde düz durur, göğüs yere yaklaşır, yukarıda kollar tam açılır.', {}, 'sayildi'],
      ['Yarım iniş', 'Göğüs yeterince inmiyor.', { d: 0.52 }, 'yarim'], ['Kollar açılmıyor', 'Yukarıda kollar tam açılmadan yeniden iniliyor.', { don: 0.62 }, 'acilmadi'],
      ['Kalça düşük', 'Kalça sarkıyor. Omuz, kalça ve ayak bileği aynı çizgide olmalı.', { secenek: { kalcaDus: 0.17 } }, 'kalca-dusuk'], ['Kalça yüksek', 'Kalça havada kalıyor. Omuz, kalça ve ayak bileği aynı çizgide olmalı.', { secenek: { kalcaDus: -0.22 } }, 'kalca-yuksek'],
      ['Dizler yerde', 'Dizler yere değiyor. Bacaklar düz durmalı.', { secenek: { dizde: 25 } }, 'diz-yerde'],
      ['Baş düşük', 'Baş öne düşüyor. Boyun sırtla aynı doğrultuda durmalı, gözler yere bakmalı.', { secenek: { bas: 58 } }, 'bas-dusuk'], ['Baş kalkık', 'Baş geriye atılıyor. Boyun sırtla aynı doğrultuda durmalı.', { secenek: { bas: -48 } }, 'bas-yuksek'],
      ['Eller çok açık', 'Eller omuzdan çok açıkta. Bunu yandan bakan kamera göremez.', { secenek: { el: 0.5, acik: 1.2 }, yon: 50 }, 'el-genis'], ['Eller çok yakın', 'Eller göğsün altında birleşiyor. Bunu yandan bakan kamera göremez.', { secenek: { el: 0.1, acik: 0.9 }, yon: 50 }, 'el-dar']] },
    mekik: { yon: 15, yukseklik: 0.8, l: [
      ['Doğrusu', 'Sırt yere değer, gövde dizlere doğru dikleşir; ayaklar yerde, eller başta kalır.', {}, 'sayildi'],
      ['Yarım kalkış', 'Gövde yeterince kalkmıyor.', { d: 0.5 }, 'yarim'], ['Sırt inmiyor', 'Sırt yere inmeden yeniden kalkılıyor.', { don: 0.6 }, 'acilmadi'],
      ['Ayaklar kalkıyor', 'Kalkarken ayaklar yerden ayrılıyor.', { secenek: { ayakKalk: 0.26 } }, 'ayak-kalkik'], ['Eller ayrılıyor', 'Eller baştan ayrılıp öne uzanıyor.', { secenek: { el: 'one' } }, 'el-ayrildi'],
      ['Dizler düz', 'Bacaklar yerde uzanıyor. Dizler bükülü olmalı.', { secenek: { duz: true } }, 'diz-duz']] },
    barfiks: { yon: 30, yukseklik: 1.6, l: [
      ['Doğrusu', 'Kollar düz asılı başlar, çene barı geçer, kollar açılarak inilir.', {}, 'sayildi'],
      ['Yarım çekiş', 'Çene bar hizasına gelmiyor.', { d: 0.68 }, 'yarim'], ['Kollar açılmıyor', 'Aşağıda kollar açılmadan yeniden çekiliyor.', { don: 0.6 }, 'acilmadi'],
      ['Sallanma', 'Gövde öne arkaya sallanıyor.', { secenek: { salin: 0.32 } }, 'sallanma'], ['Bacaktan hız', 'Dizler karna çekilerek hız alınıyor.', { secenek: { bacak: 85 } }, 'bacak-cekme'],
      ['Eller çok açık', 'Eller barda omuzdan çok açıkta. Bunu yandan bakan kamera göremez.', { secenek: { el: 0.54 }, yon: 65 }, 'el-genis'], ['Eller çok yakın', 'Eller barda birbirine çok yakın. Bunu yandan bakan kamera göremez.', { secenek: { el: 0.1 }, yon: 65 }, 'el-dar']] },
    // Koşu tekniği: karar kosu-teknik.js'in gerçek ölçüsünden gelir. tempo: adım/dakika.
    teknik: { yon: 0, yukseklik: 1, l: [
      ['Doğrusu', 'Gövde hafif öne eğik durur, ayak kalçaya yakın basar, baş aynı yükseklikte kalır.', {}, 'tamam'],
      ['Ayak önde', 'Ayak kalçanın çok önüne basıyor, her adım fren yapıyor.', { secenek: { onde: 0.46 } }, 'basis-onde'], ['Gövde geride', 'Omuzlar kalçanın gerisinde kalıyor.', { secenek: { egim: -9 } }, 'govde-geride'],
      ['Belden bükük', 'Gövde belden öne kırılıyor.', { secenek: { egim: 24 } }, 'govde-onde'], ['Zıplama', 'Kalça her adımda çok inip çıkıyor.', { secenek: { zipla: 0.18 } }, 'ziplama'],
      ['Ayak sürüme', 'Ayaklar yerden az kalkıyor.', { secenek: { kalk: -0.6, onde: 0.1, arka: 0.2, zipla: 0.03 } }, 'ayak-surume'], ['Düz kol', 'Dirsekler açık, kollar düz sallanıyor.', { secenek: { kol: 155 } }, 'kol-duz'], ['Seyrek adım', 'Adımlar uzun ve seyrek.', { tempo: 140 }, 'tempo-dusuk']] },
  };
  const EN = 16 / 10, UZAK = 3.2, ortala = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  const kam = (o, yon) => ({ yon, yukseklik: o.yukseklik, uzaklik: UZAK, en: EN, dolu: 0.68 });
  /** Koşu örneğinin bu yerden ölçülen sonucu: { durum, hatalar } (T.degerlendir). */
  const kosuKarar = (v, yon) => T.degerlendir(F.kosuDizisi({ sn: 6, tempo: v.tempo || 172, secenek: v.secenek || {}, kam: { yon, en: EN } }), EN);
  /** Sayacın bu örneğe, bu yerden verdiği karar: beş tekrardan en çok çıkan olay (ilki dışında) ve o yerden nelerin görüldüğü. */
  function karar(tur, v, yon) {
    const s = new C.Sayac(tur, { en: EN }), b = [], ad = (x) => (x.tur === 'sayildi' ? x.kusur || s.kurulus()?.hata || 'sayildi' : x.tur), say = new Map();
    for (const { t, lm } of F.dizi(tur, Array.from({ length: 5 }, () => ({ d: v.d ?? 1, don: v.don ?? 1 })), { kam: { ...kam(ORNEK[tur], yon), secenek: v.secenek || {} }, sigma: 0 })) { s.kare(lm, t); if (t < 1) b.push(C.bakis(lm, tur, EN, C.ESIK.omuzGovde)); }
    const l = s.olaylar.filter((x) => x.tur !== 'titreme').slice(1), m = C.bakisOrtanca(b); for (const x of l) say.set(ad(x), (say.get(ad(x)) || 0) + 1);
    const en = [...say].sort((x, y) => y[1] - x[1])[0]?.[0]; return { ad: en || null, olay: l.find((x) => ad(x) === en) || null, gorus: m && C.gorus(m, tur) };
  }

  // ── Çizim ── Sade figür: gövde ve yakın bacak tek parçadır, yakın kol ayrı durur, uzaktakiler gridir. Sayacın ölçtüğü yer sayaçla aynı renkte yanar, hatanın olduğu yer kırmızıdır.
  const POZ = (tur) => F.POZ[tur === 'teknik' ? 'kosu' : tur], ZEMIN = '#000', KALIN = 1.1, BOSLUK = 0.02; // BOSLUK: üst üste gelen parçaların arasında kalan ince siyah boşluk (metre)
  const OLCULEN = { sinav: 'kol', barfiks: 'kol', mekik: 'govde' }, BACAK = ['uyluk', 'baldir'], KALCA = ['govde', 'uyluk'];
  const HATALI = { 'kalca-dusuk': KALCA, 'kalca-yuksek': KALCA, 'diz-yerde': BACAK, 'diz-duz': BACAK, 'bacak-cekme': BACAK, 'ayak-surume': BACAK, 'ayak-kalkik': ['baldir'], 'basis-onde': ['baldir'], 'bas-dusuk': ['bas'], 'bas-yuksek': ['bas'], 'el-ayrildi': ['kol'], 'el-genis': ['kol'], 'el-dar': ['kol'], 'kol-duz': ['kol'] };
  const gri = (k) => `rgb(${[92, 92, 99].map((v, i) => Math.round(v + ([242, 242, 247][i] - v) * k)).join(' ')})`;
  /** renk(ad, yakin): parçanın özel rengi ya da boş. ad: 'kol' | 'uyluk' | 'baldir' | 'govde' | 'bas'. yon: kameranın yönü (derece). */
  function govde(cx, P, K, W, H, tur, yon, renk) {
    const orta = (a) => ortala(P[a + 'L'], P[a + 'R']), om = orta('omuz'), ka = orta('kalca'), yan = Math.abs(Math.cos(yon * Math.PI / 180)), yakin = K.nokta(P.omuzL).z <= K.nokta(P.omuzR).z ? 'L' : 'R', uzak = yakin === 'L' ? 'R' : 'L', u = [om[0] - ka[0], om[1] - ka[1]], ub = Math.hypot(...u) || 1;
    const bas = tur === 'sinav' ? [P.burun[0] - 0.015, P.burun[1] + 0.085, 0] : tur === 'mekik' ? [om[0] + u[0] / ub * 0.25, om[1] + u[1] / ub * 0.25, 0] : [P.burun[0] - 0.085, P.burun[1] + 0.03, 0];
    const uc = (ad, a, b, ra, rb) => ({ ad, a: K.nokta(a), b: K.nokta(b), ra: ra * KALIN, rb: rb * KALIN }), kol = (s) => [uc('kol', P['omuz' + s], P['dirsek' + s], 0.056, 0.05), uc('kol', P['dirsek' + s], P['bilek' + s], 0.05, 0.042)];
    const ayak = (s, a) => (tur === 'teknik' ? uc('baldir', P['topuk' + s], P['parmak' + s], 0.04, 0.034) : uc('baldir', a, tur === 'sinav' ? [a[0] + 0.045, Math.max(0.035, a[1] - 0.08), a[2]] : tur === 'mekik' ? [a[0] + 0.15, a[1] - 0.03, a[2]] : [a[0] + 0.06, a[1] - 0.09, a[2]], 0.044, 0.034));
    const bacak = (s) => [uc('uyluk', P['kalca' + s], P['diz' + s], 0.08, 0.062), uc('baldir', P['diz' + s], P['ayak' + s], 0.06, 0.046), ayak(s, P['ayak' + s])], g = { ad: 'govde', cok: ['omuzL', 'omuzR', 'kalcaR', 'kalcaL'].map((a) => K.nokta(P[a])) };
    const z = (l) => { const n = l.flatMap((p) => p.cok || [p.a, p.b]); return n.reduce((t, q) => t + q.z, 0) / n.length; }, silik = 1 - 0.95 * yan; // yandan bakışta uzaktaki kol ve bacak gri, karşıdan bakışta ikisi de açık
    const parca = [{ l: bacak(uzak), k: silik, ek: 0.3 }, { l: kol(uzak), k: silik, ek: 0.2 }, { l: [g, ...bacak(yakin)], k: 1, ek: 0, yakin: 1, z: z([g]) }, { l: [uc('bas', bas, bas, 0.1, 0.1)], k: 1, ek: tur === 'mekik' ? 0.05 : 0, yakin: 1 }, { l: kol(yakin), k: 1, ek: yan > 0.3 ? -0.2 : 0, yakin: 1 }].map((q) => ({ ...q, z: (q.z ?? z(q.l)) + q.ek })).sort((a, b) => b.z - a.z);
    const X = (q) => [q.x * W, q.y * H], R = (r, q) => r * K.olc / q.z * H; cx.lineJoin = cx.lineCap = 'round';
    const sekil = (p, ek) => {
      if (p.cok) { cx.lineWidth = 2 * R(0.088 * KALIN + ek, p.cok[0]); cx.beginPath(); p.cok.forEach((q, i) => cx[i ? 'lineTo' : 'moveTo'](...X(q))); cx.closePath(); cx.fill(); cx.stroke(); return; }
      const [ax, ay] = X(p.a), [bx, by] = X(p.b), ra = R(p.ra + ek, p.a), rb = R(p.rb + ek, p.b), n = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / n, ny = (bx - ax) / n;
      cx.beginPath(); cx.arc(ax, ay, ra, 0, 2 * Math.PI); cx.fill(); cx.beginPath(); cx.arc(bx, by, rb, 0, 2 * Math.PI); cx.fill(); cx.beginPath(); cx.moveTo(ax + nx * ra, ay + ny * ra); cx.lineTo(bx + nx * rb, by + ny * rb); cx.lineTo(bx - nx * rb, by - ny * rb); cx.lineTo(ax - nx * ra, ay - ny * ra); cx.closePath(); cx.fill();
    };
    const boya = (c, l, ek) => { cx.fillStyle = cx.strokeStyle = c; for (const p of l) sekil(p, ek); };
    for (const q of parca) { boya(ZEMIN, q.l, BOSLUK); boya(gri(q.k), q.l, 0); for (const p of q.l) { const c = renk(p.ad, !!q.yakin || yan < 0.7); if (c) boya(c, [p], 0); } }
  }
  /** Yer çizgisi ya da barfiks demiri. */
  function ortam(cx, K, W, H, tur) {
    const cizgi = (a, b, kal, c) => { const p = K.nokta(a), q = K.nokta(b); cx.strokeStyle = c; cx.lineWidth = Math.max(2, kal * K.olc / UZAK * H); cx.beginPath(); cx.moveTo(p.x * W, p.y * H); cx.lineTo(q.x * W, q.y * H); cx.stroke(); }; cx.lineCap = 'round';
    if (tur === 'barfiks') { for (const z of [-0.8, 0.8]) cizgi([0, 2.25, z], [0, 0, z], 0.05, '#3a3a3c'); cizgi([0, 2.25, -0.8], [0, 2.25, 0.8], 0.045, '#8e8e93'); return; }
    const [a, b] = tur === 'sinav' ? [-0.12, 1.68] : tur === 'teknik' ? [-1.4, 1.4] : [-0.85, 0.95]; cizgi([a, -0.03, 0], [b, -0.03, 0], 0.018, '#48484a');
  }
  /** Hatalı örnekte hareketin doğrusu yeşil kesik çizgiyle; tam inişin yeri sarı çizgiyle. */
  function dogrusu(cx, tur, p, K, W, H, k) {
    const D = POZ(tur)(p), s = K.nokta(D.omuzL).z < K.nokta(D.omuzR).z ? 'L' : 'R'; cx.save(); cx.strokeStyle = Z.RENK.iyi; cx.lineWidth = k * 0.5; cx.setLineDash([k * 1.1, k * 1.2]); cx.lineJoin = cx.lineCap = 'round'; cx.beginPath();
    for (const l of [['omuz', 'kalca', 'diz', 'ayak'], ['omuz', 'dirsek', 'bilek']]) l.forEach((a, i) => { const q = K.nokta(D[a + s]); cx[i ? 'lineTo' : 'moveTo'](q.x * W, q.y * H); }); cx.stroke(); cx.restore();
  }
  function hedef(cx, tur, K, W, H, k) {
    if (tur === 'barfiks' || tur === 'teknik') return; const P = F.POZ[tur](0), s = K.nokta(P.omuzL).z < K.nokta(P.omuzR).z ? 'L' : 'R', o = P['omuz' + s], ka = P['kalca' + s]; let l;
    if (tur === 'sinav') { const y = o[1] - C.ESIK.sinav.inisTam * (o[1] - P['bilek' + s][1]); l = [[o[0] - 0.28, y, o[2]], [o[0] + 0.28, y, o[2]]]; } else { const a = C.ESIK.mekik.kalkisTam * Math.PI / 180; l = [ka, [ka[0] - 0.66 * Math.cos(a), ka[1] + 0.66 * Math.sin(a), ka[2]]]; }
    cx.save(); cx.strokeStyle = Z.RENK.olcu; cx.lineCap = 'round'; cx.lineWidth = Math.max(2, k * 0.5); cx.setLineDash([k * 1.1, k * 1.2]); cx.beginPath(); l.map(K.nokta).forEach((q, i) => cx[i ? 'lineTo' : 'moveTo'](q.x * W, q.y * H)); cx.stroke(); cx.restore();
  }
  /** Bir an. ek: kameranın ek ayarları ({ en, dolu, yukseklik }; sade: hedef çizgisi yok; kay: çizimi aşağı kaydırır, boyun oranı), k: çizgi kalınlığı. Döner: kameranın gördüğü eklemler (33 nokta). */
  function ciz(cx, W, H, tur, v, yon, p, durum, ek = {}, k = Math.max(3.4, W / 120)) {
    const { sade: yalin, kay = 0, ...kamera } = ek, K = F.kamera(tur === 'teknik' ? 'kosu' : tur, { ...kam(ORNEK[tur], yon), ...kamera }), P = POZ(tur)(p, v.secenek || {}), R = Z.RENK, kotu = durum.durum === 'kusur' ? HATALI[durum.kusur] || ['govde'] : [];
    const renk = (ad, yakin) => (!yakin ? '' : kotu.includes(ad) ? R.yok : ad === OLCULEN[tur] ? (durum.durum === 'yok' ? R.yok : durum.durum === 'iyi' ? R.iyi : R.olcu) : '');
    cx.clearRect(0, 0, W, H); cx.save(); cx.translate(0, kay * H); ortam(cx, K, W, H, tur); govde(cx, P, K, W, H, tur, yon, renk); if (!yalin && (v.d || !v.secenek)) hedef(cx, tur, K, W, H, k); if (v.secenek) dogrusu(cx, tur, p, K, W, H, k); cx.restore(); return K(P);
  }

  // ── Bölüm ──
  const sade = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.hareket === 'reduced', yum = (u) => (1 - Math.cos(Math.PI * u)) / 2;
  let sira = 0;
  function kur(tur) {
    const o = ORNEK[tur]; if (!o) return null; let sec = 0, yon = o.yon, raf = 0, t0 = null, D = { durum: '', kusur: '' };
    const tuval = el('canvas', { 'aria-hidden': 'true' }), cx = tuval.getContext('2d'), K = el('p', { class: 'ks-r-karar', role: 'status' }, el('b'), el('span')), yer = el('output'), metin = el('p', { class: 'ks-kucuk' }), no = `ksRehber${++sira}`;
    const kay = el('input', { type: 'range', min: '-90', max: '90', step: '5', value: String(yon), id: no, on: { input: () => { yon = Number(kay.value); yaz(); } } });
    const dugme = o.l.map(([ad], i) => el('button', { type: 'button', on: { click: () => { const v = o.l[i][2].yon, e = o.l[sec][2].yon; if (v != null || yon === e) { yon = v ?? o.yon; kay.value = String(yon); } sec = i; t0 = null; yaz(); } } }, ad));
    const kok = el('section', { class: 'ks-rehber', 'aria-label': 'Hareketin doğrusu ve hatalar' }, el('div', { class: 'ks-r-sahne' }, tuval, K), el('div', { class: 'ks-r-yon' }, el('label', { htmlFor: no }, 'Kameranın yeri'), kay, yer), el('div', { class: 'ks-r-secim', role: 'group', 'aria-label': 'Örnek' }, ...dugme), metin); kok.dataset.ksRehber = tur;
    function yaz() {
      if (tur === 'teknik') { kosuYaz(); return; }
      const [, m, v, beklenen] = o.l[sec], { ad: bulunan, olay, gorus } = karar(tur, v, yon), a = olay && C.aciklama(olay, tur), kusur = olay && (olay.kusur || (C.KURULUS[bulunan] ? bulunan : '')), tam = olay?.tur === 'sayildi', hata = beklenen !== 'sayildi', kacti = !olay || (hata && tam && !kusur);
      dugme.forEach((b, i) => b.setAttribute('aria-pressed', String(i === sec))); yer.textContent = gorus ? gorus.ad : '';
      const [d, b, s] = kacti ? ['kacti', 'Buradan görülmez.', ' Kamerayı yana kaydırın.'] : !tam ? ['yok', 'Sayılmaz.', ` ${a.neden}${a.olcutler.find((x) => !x.tamam) ? `: ${a.olcutler.find((x) => !x.tamam).olculen}, gereken ${a.olcutler.find((x) => !x.tamam).gereken}` : ''}.`] : kusur ? ['kusur', 'Sayılır, hakeme gösterilir.', ` ${(C.KUSUR[kusur] || C.KURULUS[kusur]).ad}.`] : ['iyi', 'Sayılır.', ''];
      K.dataset.karar = d; K.firstChild.textContent = b; K.lastChild.textContent = s; D = { durum: d === 'kacti' ? '' : d, kusur: kusur || '' }; const soz = !tam && olay ? C.SOYLE[tur][olay.tur] : kusur && (C.KUSUR[kusur] || C.KURULUS[kusur]).soyle; metin.textContent = [m, soz && !kacti ? `Sesli uyarı: “${soz}”.` : '', v.secenek ? 'Yeşil çizgi hareketin doğrusudur.' : tur === 'barfiks' ? '' : 'Sarı çizgi ulaşılması gereken yerdir.'].filter(Boolean).join(' '); kok.dataset.beklenen = beklenen; kok.dataset.bulunan = kacti ? 'gorulmez' : kusur || olay.tur; if (!raf) tek();
    }
    function kosuYaz() {
      const [, m, v, beklenen] = o.l[sec], s = kosuKarar(v, yon), hata = beklenen !== 'tamam', kacti = s.durum !== 'tamam' || (hata && !s.hatalar.includes(beklenen)), H = hata && T.HATA[beklenen];
      dugme.forEach((b, i) => b.setAttribute('aria-pressed', String(i === sec))); yer.textContent = Math.abs(yon) <= 10 ? 'yandan' : Math.abs(yon) <= 60 ? 'çaprazdan' : yon > 0 ? 'karşıdan' : 'arkadan';
      const [d, b, t] = kacti ? ['kacti', 'Buradan ölçülmez.', ' Kamera koşuya yandan bakmalı.'] : hata ? ['kusur', 'Hata yazılır.', ` ${H.ad}.`] : ['iyi', 'Hata yazılmaz.', ` ${Math.round(s.tempo)} adım/dk.`];
      K.dataset.karar = d; K.firstChild.textContent = b; K.lastChild.textContent = t; D = { durum: d === 'kusur' ? 'kusur' : '', kusur: hata ? beklenen : '' }; metin.textContent = [m, H && !kacti ? H.duzelt : '', v.secenek ? 'Yeşil çizgi koşunun doğrusudur.' : ''].filter(Boolean).join(' '); kok.dataset.beklenen = beklenen; kok.dataset.bulunan = kacti ? 'gorulmez' : hata ? beklenen : 'tamam'; if (!raf) tek();
    }
    const boyut = () => { const d = Math.min(2, devicePixelRatio || 1), w = tuval.clientWidth; if (w < 20) return false; const W = Math.round(w * d); if (tuval.width !== W) { tuval.width = W; tuval.height = Math.round(W / EN); } return true; };
    const olc = (p, durum) => ciz(cx, tuval.width, tuval.height, tur, o.l[sec][2], yon, p, durum), tek = () => { if (boyut()) olc(tur === 'teknik' ? 0.02 : (o.l[sec][2].d ?? 1) * 0.92, D); };
    function kare(ms) {
      raf = 0; if (!kok.isConnected || !boyut()) return; t0 ??= ms; if (tur === 'teknik') { olc(((ms - t0) / 1000 * 0.42 * (o.l[sec][2].tempo || 172) / 120) % 1, D); raf = requestAnimationFrame(kare); return; } // ağır çekim
      const v = o.l[sec][2], ust = v.d ?? 1, alt = 1 - (v.don ?? 1), t = ((ms - t0) / 1000) % 2.6, u = t < 0.35 ? 0 : t < 1.15 ? yum((t - 0.35) / 0.8) : t < 1.4 ? 1 : t < 2.2 ? 1 - yum((t - 1.4) / 0.8) : 0, uc = u > 0.86, geri = t >= 2.2;
      olc(alt + (ust - alt) * u, D.durum === 'kusur' || (D.durum === 'yok' && (v.d ? uc : geri || t < 0.35)) || (D.durum === 'iyi' && uc) ? D : { durum: '', kusur: '' }); raf = requestAnimationFrame(kare);
    }
    // Yalnız görünürken oynar (pil); hareket azaltmada durağan.
    new IntersectionObserver((l) => { if (!l[l.length - 1].isIntersecting) { cancelAnimationFrame(raf); raf = 0; } else if (sade()) tek(); else if (!raf) raf = requestAnimationFrame(kare); }).observe(tuval);
    yaz(); return kok;
  }

  window.SayimRehber = { kur, karar, kosuKarar, ciz, ORNEK };
})();
