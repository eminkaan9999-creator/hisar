/*
 * Üç boyutlu örnek insan. Şınavı, mekiği ve barfiksi metre cinsinden kurar, istenen yönden ve yükseklikten bakan bir kameraya izdüşürür
 * ve MediaPipe'ın 33 noktasıyla verir. İki işe yarar: "Kamera neye bakar" gösterimi (rehber.js) ve testler (sayaç yandan, çaprazdan, önden, yukarıdan aynı sayıyı
 * bulmalı). Gerçek kişi değildir; ölçüler ortalama bir yetişkine göredir. Saf mantık: DOM yok. Tarayıcıda window.SayimFigur, Node'da module.exports.
 * yon: 0 = yandan, 90 = baş/yüz tarafından (mekikte ayak tarafından), -90 = öbür uçtan; yukseklik: kameranın yerden metresi.
 */
(function (kok, fabrika) {
  const api = fabrika(); if (typeof module === 'object' && module.exports) module.exports = api; else kok.SayimFigur = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const B = { ustKol: 0.3, onKol: 0.26, govde: 0.5, uyluk: 0.43, baldir: 0.43, omuz: 0.18, kalca: 0.12 };
  const f3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const cik = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], boy = (a) => Math.hypot(...a), carp = (a, k) => a.map((x) => x * k), ic = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const birim = (a) => carp(a, 1 / (boy(a) || 1));
  /** Omuz ve bilek belli; dirsek, bu iki uzunluğu sağlayan çemberde "yon" tarafına bakan noktadır. */
  function dirsek(om, bl, yon) {
    const d = cik(bl, om), u = Math.min(Math.max(boy(d), 0.05), B.ustKol + B.onKol - 1e-4), e = birim(d), a = (B.ustKol ** 2 - B.onKol ** 2 + u * u) / (2 * u), r = Math.sqrt(Math.max(0, B.ustKol ** 2 - a * a));
    const n = birim(cik(yon, carp(e, ic(yon, e)))); return [0, 1, 2].map((i) => om[i] + e[i] * a + n[i] * r);
  }
  /** p: 0 (üst) .. 1 (tam iniş). el: ellerin orta çizgiden uzaklığı; acik: 0 dirsekler gövdeye yakın, 1 tam yana açık. Hatalar: kalcaDus: kalçanın sarkması (m, − ise kalkması);
   *  dizde: dizüstü şınav, baldırın yerden açısı (derece); bas: başın öne düşmesi (derece, − ise geriye kalkması); el: 0,1 dar, 0,46 geniş. */
  function sinav(p, { el = 0.24, acik = 0.6, derin = 1, kalcaDus = 0, dizde = null, bas = 0 } = {}) {
    const bf = bas * Math.PI / 180, basKoy = (P, om) => { const d = (x, y) => [om[0] + x * Math.cos(bf) + y * Math.sin(bf), om[1] - x * Math.sin(bf) + y * Math.cos(bf)]; P.burun = [...d(0.24, -0.03), 0]; P.agizL = [...d(0.2, -0.07), 0.025]; P.agizR = [...d(0.2, -0.07), -0.025]; return P; };
    if (dizde != null) { // gövde dizden omza düz; baldırlar arkada
      const L = B.uyluk + B.govde, kol = B.ustKol + B.onKol - 0.004, ust = 0.03 + Math.sqrt(kol * kol - (el - B.omuz) ** 2), y = ust - p * derin * (ust - 0.235), dz = [0.35, 0.06, 0], xu = (h) => dz[0] + Math.sqrt(L * L - (h - dz[1]) ** 2), om = [xu(y), y, 0], ka = f3(dz, om, B.uyluk / L), f = dizde * Math.PI / 180, ay = [dz[0] - B.baldir * Math.cos(f), dz[1] + B.baldir * Math.sin(f) + 0.02, 0], P = {};
      for (const [s, i] of [['L', -1], ['R', 1]]) { const o = [om[0], om[1], i * B.omuz], b = [xu(ust), 0.03, i * el]; Object.assign(P, { ['omuz' + s]: o, ['bilek' + s]: b, ['dirsek' + s]: dirsek(o, b, [-(1 - acik), 0.15, i * acik]), ['kalca' + s]: [ka[0], ka[1], i * B.kalca], ['diz' + s]: [dz[0], dz[1], i * 0.1], ['ayak' + s]: [ay[0], ay[1], i * 0.1] }); }
      return basKoy(P, om);
    }
    const L = B.baldir + B.uyluk + B.govde, ay = [0, 0.11, 0], kol = B.ustKol + B.onKol - 0.004, ust = 0.03 + Math.sqrt(kol * kol - (el - B.omuz) ** 2), y = ust - p * derin * (ust - 0.235);
    const x = Math.sqrt(L * L - (y - ay[1]) ** 2), ex = Math.sqrt(L * L - (ust - ay[1]) ** 2), P = {}, om = [x, y, 0], ka = f3(ay, om, (B.baldir + B.uyluk) / L), di = f3(ay, om, B.baldir / L); ka[1] = Math.max(0.09, ka[1] - kalcaDus); di[1] = Math.max(0.06, di[1] - kalcaDus * B.baldir / (B.baldir + B.uyluk));
    for (const [s, i] of [['L', -1], ['R', 1]]) {
      const o = [om[0], om[1], i * B.omuz], b = [ex, 0.03, i * el];
      Object.assign(P, { ['omuz' + s]: o, ['bilek' + s]: b, ['dirsek' + s]: dirsek(o, b, [-(1 - acik), 0.15, i * acik]), ['kalca' + s]: [ka[0], ka[1], i * B.kalca], ['diz' + s]: [di[0], di[1], i * 0.1], ['ayak' + s]: [ay[0], ay[1], i * 0.1] });
    }
    return basKoy(P, om);
  }
  /** p: 0 (yatık) .. 1 (dik, 85°). Hatalar: ayakKalk: doğrulurken ayakların kalkması (m); el: 'bas' | 'gogus' (çapraz) | 'one' (dizlere uzanır); duz: bacaklar düz. */
  function mekik(p, { derin = 1, ayakKalk = 0, el = 'bas', duz = false } = {}) {
    const b = (2 + p * derin * 83) * Math.PI / 180, ka = [0, 0.1, 0], om = [-B.govde * Math.cos(b), 0.1 + B.govde * Math.sin(b), 0], P = {}, u = [-Math.cos(b), Math.sin(b), 0];
    for (const [s, i] of [['L', -1], ['R', 1]]) {
      const ak = ayakKalk * Math.min(1, p * 1.6), n = [Math.sin(b), Math.cos(b), 0]; // n: göğsün baktığı yön
      const o = [om[0], om[1], i * B.omuz], bl = el === 'one' ? [om[0] + 0.5 * n[0] - u[0] * 0.05, om[1] + 0.5 * n[1] * (1 - p * 0.6), i * 0.2] : el === 'gogus' ? [om[0] - u[0] * 0.12 + n[0] * 0.12, om[1] - u[1] * 0.12 + n[1] * 0.12, -i * 0.08] : [om[0] + u[0] * 0.2, om[1] + u[1] * 0.2, i * 0.08];
      Object.assign(P, { ['omuz' + s]: o, ['bilek' + s]: bl, ['dirsek' + s]: dirsek(o, bl, [Math.sin(b), Math.cos(b), i * 0.6]), ['kalca' + s]: [ka[0], ka[1], i * B.kalca], ['diz' + s]: duz ? [0.43, 0.09 + ak * 0.5, i * 0.1] : [0.3 - ak * 0.3, 0.41 + ak * 0.5, i * 0.1], ['ayak' + s]: duz ? [0.86, 0.08 + ak, i * 0.1] : [0.58 - ak * 0.2, 0.08 + ak, i * 0.1] });
    }
    const bas = [om[0] + u[0] * 0.22, om[1] + u[1] * 0.22]; P.burun = [bas[0] + 0.1 * Math.sin(b), bas[1] + 0.1 * Math.cos(b), 0]; P.agizL = [P.burun[0] - u[0] * 0.05, P.burun[1] - u[1] * 0.05, 0.025]; P.agizR = [P.agizL[0], P.agizL[1], -0.025]; return P;
  }
  /** p: 0 (asılı) .. 1 (ağız barın 7 cm üstünde). Yüz +x yönünde, bar 2,3 m'de. Hatalar: salin: gövdenin öne sallanması (m), bacak: çekerken dizleri karnına çekme (derece); dizBuk: dizler hep geride bükülü (hata değildir). */
  function barfiks(p, { el = 0.3, derin = 1, salin = 0, bacak = 0, dizBuk = false } = {}) {
    const bl = 2.25, kol = B.ustKol + B.onKol - 0.004, alt = bl - Math.sqrt(kol * kol - (el - B.omuz) ** 2), ust = 2.3 + 0.07 - 0.19, y = alt + p * derin * (ust - alt), P = {};
    for (const [s, i] of [['L', -1], ['R', 1]]) {
      const o = [-0.1, y, i * B.omuz], b = [0, bl, i * el];
      Object.assign(P, { ['omuz' + s]: o, ['bilek' + s]: b, ['dirsek' + s]: dirsek(o, b, [0.35, -0.6, i]), ['kalca' + s]: [-0.1, y - B.govde, i * B.kalca], ['diz' + s]: [-0.08, y - B.govde - B.uyluk, i * 0.1], ['ayak' + s]: [-0.2, y - B.govde - B.uyluk - B.baldir, i * 0.1] });
      const sa = salin * Math.sin(Math.PI * Math.min(1, p * 1.2)), kx = -0.1 + sa, ky = y - Math.sqrt(Math.max(0, B.govde ** 2 - sa ** 2)), f = bacak * p * Math.PI / 180, dx = kx + 0.02 + B.uyluk * Math.sin(f), dy = ky - B.uyluk * Math.cos(f);
      if (salin || bacak || dizBuk) Object.assign(P, { ['kalca' + s]: [kx, ky, i * B.kalca], ['diz' + s]: [dx, dy, i * 0.1], ['ayak' + s]: dizBuk ? [dx - B.baldir * 0.95, dy - 0.1, i * 0.1] : [dx - 0.1, dy - B.baldir, i * 0.1] });
    }
    P.burun = [0.02, y + 0.24, 0]; P.agizL = [0, y + 0.19, 0.025]; P.agizR = [0, y + 0.19, -0.025]; return P;
  }
  /** İki uzuvlu bacakta diz: kalça ve bilek belli, diz öne (yon) bükülür. */
  function dizYeri(ka, ay) { const d = cik(ay, ka), u = Math.min(Math.max(boy(d), 0.1), B.uyluk + B.baldir - 1e-4), e = birim(d), a = (B.uyluk ** 2 - B.baldir ** 2 + u * u) / (2 * u), r = Math.sqrt(Math.max(0, B.uyluk ** 2 - a * a)), n = birim(cik([1, 0, 0], carp(e, e[0]))); return [0, 1, 2].map((i) => ka[i] + e[i] * a + n[i] * r); }
  /**
   * Koşu. f: çevrimin neresinde (0..1; iki adım; 0'da sol ayak basar). yer: kalçanın yoldaki yeri (m; koşu bandında 0). +x yönünde koşar.
   * onde: basan ayağın kalçadan ne kadar önde olduğu (m); egim: gövdenin öne eğimi (derece); zipla: kalçanın inip kalkması (m); kalk: salınımda topuğun kalkışı (1 rahat koşu, 0,3 ayak sürüme); kol: dirsek açısı (derece).
   */
  function kosu(f, { yer = 0, onde = 0.2, egim = 6, zipla = 0.085, kalk = 1, kol = 90, basma = 0.34, arka = 0.44 } = {}) {
    const L = B.uyluk + B.baldir - 0.012, P = {}, tam = Math.sqrt(L * L - onde * onde), H = Math.min(0.955, tam + 0.1 - 0.34 * zipla, Math.sqrt(L * L - arka * arka) + 0.24 - 0.3 * zipla), y = H - zipla / 2 * Math.cos(4 * Math.PI * (f - basma / 2)), ka = [yer, y, 0];
    /** Bileğin kalçaya göre yatay, yerden dikey yeri. u: o bacağın çevrimi (0 basış). */
    const bilek = (u) => {
      if (u < basma) { const k = u / basma, x = onde - (onde + arka) * k; return [x, 0.09 + 0.14 * Math.max(0, (k - 0.55) / 0.45) ** 2]; }
      const k = (u - basma) / (1 - basma), h = 0.3 * kalk, N = [[-0.15, -arka + 0.13, 0.13], [0, -arka, 0.23], [0.22, -arka - 0.02, 0.24 + 0.75 * h], [0.48, -0.16, 0.2 + h], [0.74, onde * 0.8, 0.16 + 0.55 * h], [0.9, onde + 0.05, 0.12 + 0.12 * h], [1, onde, 0.09], [1.12, onde - 0.12, 0.09]];
      let i = 1; while (i < N.length - 3 && k > N[i + 1][0]) i++; const [p0, p1, p2, p3] = N.slice(i - 1, i + 3), t = (k - p1[0]) / (p2[0] - p1[0]), g = (a) => { const m1 = (p2[a] - p0[a]) / (p2[0] - p0[0]) * (p2[0] - p1[0]), m2 = (p3[a] - p1[a]) / (p3[0] - p1[0]) * (p2[0] - p1[0]); return (2 * t ** 3 - 3 * t * t + 1) * p1[a] + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * p2[a] + (t ** 3 - t * t) * m2; }; return [g(1), g(2)];
    };
    const e = egim * Math.PI / 180, ust = [Math.sin(e), Math.cos(e)], om = [yer + B.govde * ust[0], y + B.govde * ust[1], 0];
    for (const [s, i, faz] of [['L', -1, 0], ['R', 1, 0.5]]) {
      const u = (f + faz) % 1, [bx, by] = bilek(u), K = [ka[0], ka[1], i * B.kalca * 0.8], A = [yer + bx, by, i * 0.07], D = dizYeri(K, A), bal = birim(cik(A, D)), yerde = u < basma * 0.6;
      // Ayak: yerdeyken düz, havada baldıra dik ve biraz aşağı sarkık.
      const ileri = yerde ? [1, 0] : (() => { const a = Math.atan2(bal[1], bal[0]) + (u < basma ? Math.PI / 2 - 0.5 : u > 0.94 ? Math.PI / 2 : Math.PI / 2 - 0.35); return [Math.cos(a), Math.sin(a)]; })(), dik = [ileri[1], -ileri[0]];
      const sa = 0.62 * Math.sin(2 * Math.PI * (u - basma / 2 + 0.02)), ko = -sa, O = [om[0], om[1], i * B.omuz], DR = [O[0] + B.ustKol * Math.sin(ko * 0.8 - 0.12), O[1] - B.ustKol * Math.cos(ko * 0.8 - 0.12), i * (B.omuz + 0.04)], ta = Math.atan2(DR[0] - O[0], O[1] - DR[1]) + (180 - kol) * Math.PI / 180;
      Object.assign(P, { ['kalca' + s]: K, ['diz' + s]: D, ['ayak' + s]: A, ['topuk' + s]: [A[0] - 0.05 * ileri[0] + 0.06 * dik[0], A[1] - 0.05 * ileri[1] + 0.06 * dik[1], A[2]], ['parmak' + s]: [A[0] + 0.17 * ileri[0] + 0.07 * dik[0], A[1] + 0.17 * ileri[1] + 0.07 * dik[1], A[2]], ['omuz' + s]: O, ['dirsek' + s]: DR, ['bilek' + s]: [DR[0] + B.onKol * Math.sin(ta), DR[1] - B.onKol * Math.cos(ta), i * (B.omuz - 0.03)] });
    }
    P.burun = [om[0] + 0.24 * ust[0] + 0.11 * ust[1], om[1] + 0.24 * ust[1] - 0.11 * ust[0], 0]; P.agizL = [P.burun[0] - 0.02, P.burun[1] - 0.05, 0.025]; P.agizR = [P.agizL[0], P.agizL[1], -0.025]; return P;
  }
  const POZ = { sinav, mekik, barfiks, kosu };
  const SIRA = { omuz: 11, dirsek: 13, bilek: 15, kalca: 23, diz: 25, ayak: 27, topuk: 29, parmak: 31 };
  /** Kamera: hedefe bakar. Kişi, hareketin tamamı karenin "dolu" kadarına sığacak kadar büyütülür. Döner: poz → 33 nokta. */
  function kamera(tur, { yon = 0, yukseklik = 1, uzaklik = 3, en = 16 / 9, egik = 0, secenek = {}, dolu = 0.8, yol = 0 } = {}) {
    const hedef = tur === 'sinav' ? [0.75, 0.3, 0] : tur === 'mekik' ? [0.05, 0.35, 0] : tur === 'kosu' ? [0, 0.85, 0] : [-0.05, 1.6, 0], a = yon * Math.PI / 180;
    const C = [hedef[0] + uzaklik * Math.sin(a), yukseklik, uzaklik * Math.cos(a)], ileri = birim(cik(hedef, C)), sag = birim([-ileri[2], 0, ileri[0]]), yuk = [sag[1] * ileri[2] - sag[2] * ileri[1], sag[2] * ileri[0] - sag[0] * ileri[2], sag[0] * ileri[1] - sag[1] * ileri[0]];
    const bak = (p) => { const d = cik(p, C), z = ic(d, ileri); return [ic(d, sag) / z, ic(d, yuk) / z, z]; };
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const k of [0, 0.5, 1]) for (const p of Object.values(POZ[tur](k, secenek))) { const [x, y] = bak(p); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (tur === 'kosu') for (const x of [-yol / 2, yol / 2]) for (const h of [0, 1.8]) { const [p, q] = bak([x, h, 0]); x0 = Math.min(x0, p); x1 = Math.max(x1, p); y0 = Math.min(y0, q); y1 = Math.max(y1, q); } // koşanın geçtiği yolun tamamı görünür
    const olc = Math.min(dolu * en / (x1 - x0), dolu / (y1 - y0)), e = egik * Math.PI / 180, yan = Math.abs(Math.cos(a)); // yan: 1 yandan, 0 önden
    /** Herhangi bir noktanın görüntüdeki yeri (0..1) ve kameraya uzaklığı (z, metre). */
    const nokta = (p) => { const [x, y, z] = bak(p), X = (x - (x0 + x1) / 2) * olc, Y = -(y - (y0 + y1) / 2) * olc; return { x: 0.5 + (X * Math.cos(e) - Y * Math.sin(e)) / en, y: 0.5 + X * Math.sin(e) + Y * Math.cos(e), z }; };
    const izdus = (P, gurultu = null) => {
      const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 })), g = gurultu || (() => 0);
      const koy = (i, p, v) => { const q = nokta(p); lm[i] = { x: q.x + g() / en, y: q.y + g(), z: q.z, visibility: v }; };
      for (const [ad, i] of Object.entries(SIRA)) for (const [s, k] of [['L', 0], ['R', 1]]) {
        if (!P[ad + s]) continue;
        // Uzaktaki kol gövdenin arkasında kalır. Şınavda gerçek kayıtlardaki ortanca görünürlük: yandan 0,2–0,3; 35° çaprazdan 0,55–0,7; karşıdan 0,97.
        const uzakta = (s === 'L') === (Math.cos(a) >= 0), kol = ad === 'dirsek' || ad === 'bilek', kac = Math.acos(Math.min(1, yan)) * 180 / Math.PI, sin2 = (ad === 'dirsek' ? 0.2 : 0.3) + Math.min(0.77, kac * (ad === 'dirsek' ? 0.0098 : 0.0105)); koy(i + k, P[ad + s], !uzakta ? 0.97 : kol && tur === 'sinav' ? Math.min(0.97, sin2) : yan > 0.45 ? (kol ? 0.95 - 0.85 * Math.min(1, (yan - 0.45) / 0.45) : 0.9) : 0.97);
      }
      koy(0, P.burun, 0.97); koy(9, P.agizL, 0.95); koy(10, P.agizR, 0.95); return lm;
    };
    return Object.assign(izdus, { nokta, olc }); // olc / uzaklık: bir metrenin görüntü yüksekliğine oranı
  }
  /** Tekrar dizisi. tekrarlar: her biri { d: derinlik (0..1), don: dönüşte ulaşılan yükseklik (1 = tam), sn }. Döner: [{ t, lm }]. */
  function dizi(tur, tekrarlar, { kam = {}, fps = 15, sigma = 0.003, tohum = 7, bas = 1.2, ara = 0.25 } = {}) {
    let s = tohum; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, g = () => (r() + r() + r() + r() - 2) * 1.73 * sigma;
    const K = kamera(tur, kam), k = [], sec = kam.secenek || {}; let t = 0, son = 0; const ekle = (sn, f) => { const n = Math.max(1, Math.round(sn * fps)); for (let i = 0; i < n; i++) { k.push({ t, lm: K(POZ[tur](f(i / n), sec), g) }); t += 1 / fps; } }, yum = (u) => (1 - Math.cos(Math.PI * u)) / 2;
    ekle(bas, () => 0);
    for (const { d = 1, don = 1, sn = 1.6 } of tekrarlar) { const b = son, h = 1 - don; ekle(sn / 2, (u) => b + (d - b) * yum(u)); ekle(sn / 2, (u) => d + (h * d - d) * yum(u)); son = h * d; ekle(ara, () => son); }
    if (son) ekle(0.6, (u) => son * (1 - u)); ekle(1, () => 0); return k;
  }

  /** Koşu dizisi. tempo: adım/dakika; bant: koşu bandı (yerinde) ya da yolu bir baştan bir başa geçiş (yol: metre). Döner: [{ t, lm }]. gercek(secenek): figürün gerçek ölçüleri. */
  function kosuDizisi({ tempo = 170, sn = 8, fps = 30, bant = true, yol = 8, kam = {}, sigma = 0.002, tohum = 7, secenek = {}, karis = 0 } = {}) {
    let s = tohum; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, g = () => (r() + r() + r() + r() - 2) * 1.73 * sigma, { onde = 0.2, arka = 0.44, basma = 0.34 } = secenek, cevrim = 120 / tempo, hiz = (onde + arka) / (basma * cevrim), K = kamera('kosu', { uzaklik: bant ? 3 : 6, dolu: bant ? 0.9 : 1, ...kam, yol: bant ? 0 : yol, secenek: {} }), k = [], son = bant ? sn : Math.min(sn, yol / hiz);
    for (let i = 0; i / fps < son; i++) { const t = i / fps, lm = K(kosu((t / cevrim) % 1, { ...secenek, yer: bant ? 0 : -yol / 2 + hiz * t }), g); if (karis && r() < karis) for (let m = 23; m < 33; m += 2) [lm[m], lm[m + 1]] = [lm[m + 1], lm[m]]; k.push({ t, lm }); } return k;
  }
  return { dizi, kosuDizisi, kamera, POZ, B };
});
