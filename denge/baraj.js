/*
 * Barajlar ve puan: yaş grubu ve cinsiyete göre başarı sınırı, FYDT puanı.
 *
 * Saf mantık: DOM yok, ağ yok, saat yok. Tarayıcıda window.SayimBaraj; Node'da module.exports (testler/baraj.cjs).
 * Kişi: { yas: 0..6 (YASLAR sırası) ya da null, cins: 'E' | 'K' }. Doğum tarihi tutulmaz: yaş grubu yeter.
 * ozel: kullanıcının değiştirdiği sınırlar { 'pushups:E:0': 42, … }; boş bırakılan sınır null'dur (o grupta baraj yok).
 */
(function (kok, fabrika) {
  const api = fabrika();
  if (typeof module === 'object' && module.exports) module.exports = api; else kok.SayimBaraj = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const YASLAR = Object.freeze(['17–25', '26–30', '31–35', '36–39', '40–44', '45–49', '50 ve üstü']);
  const CINS = Object.freeze({ E: 'Erkek', K: 'Kadın' });
  const YOK7 = Object.freeze(Array(7).fill(null));
  /** Koşularda saniye (küçük olan iyidir), öbürlerinde tekrar. null: o yaş grubunun bu branşta ölçütü yok. */
  const SINIR = Object.freeze({
    pushups: { E: [40, 35, 30, 25, 23, 20, 15], K: [19, 17, 15, 13, 11, 9, 7] },
    situps: { E: [45, 40, 35, 30, 25, 20, 15], K: [40, 35, 30, 25, 20, 15, 10] },
    pullups: { E: [7, 6, 5, 4, null, null, null], K: YOK7 },
    run_seconds: { E: [890, 950, 1010, 1070, 1190, 1280, 1520], K: [1160, 1220, 1280, 1340, 1430, 1520, 1670] },
    sprint_seconds: { E: [18.3, 18.7, 19.2, 19.5, null, null, null], K: [20, 20.7, 21.5, 23, null, null, null] },
  });
  const KOSU = Object.freeze({ run_seconds: 1, sprint_seconds: 1 });
  /** Girilirken "olası değil" denen değerler. */
  const ARALIK = Object.freeze({ pushups: [0, 150], situps: [0, 150], pullups: [0, 80], run_seconds: [420, 2400], sprint_seconds: [8, 90] });
  /** Barajı bu kadar az farkla geçen "sınırda" sayılır. */
  const SINIRDA = Object.freeze({ pushups: 3, situps: 3, run_seconds: 20 });

  // ── FYDT puanı ──
  const dizi = (...parca) => { const l = [50]; for (const [n, adim] of parca) for (let i = 0; i < n; i++) l.push(l[l.length - 1] + adim); return l; };
  const D25 = dizi([25, 2]), D22 = dizi([16, 2], [6, 3]), D20 = dizi([10, 2], [10, 3]), D10 = dizi([10, 5]);
  /** ilk: 50 puan alan tekrar; dizi: ondan başlayarak her tekrarın puanı (sonu 100). */
  const PUAN = Object.freeze({
    situps: { E: [[40, D25], [35, D25], [30, D25], [25, D25], [20, D25], [15, D25], [10, D25]], K: [[35, D20], [30, D20], [25, D20], [20, D20], [15, D20], [10, D20], [5, D20]] },
    pushups: { E: [[35, D25], [30, D25], [25, D25], [20, D25], [18, D22], [15, D20], [10, D20]], K: [[17, D10], [15, D10], [13, D10], [11, D10], [9, D10], [7, D10], [5, D10]] },
  });
  /** 3000 m: 100 puanlık dilimin başı (sn). Her 5 saniyede bir puan düşer; 50 puanlık dilimden yavaşı sıfırdır. */
  const KOSU100 = Object.freeze({ E: [690, 750, 810, 870, 990, 1080, 1320], K: [960, 1020, 1080, 1140, 1230, 1320, 1470] });

  const anahtar = (a, cins, yas) => `${a}:${cins}:${yas}`;
  const kisiTamam = (k) => !!k && Number.isInteger(k.yas) && k.yas >= 0 && k.yas < YASLAR.length && !!CINS[k.cins];
  /** { esik } ya da { neden }. */
  function esik(a, k, ozel = null) {
    if (!SINIR[a]) return { neden: 'Bu branşın ölçütü yok' }; if (!kisiTamam(k)) return { neden: 'Yaş grubu girilmedi' };
    const o = ozel?.[anahtar(a, k.cins, k.yas)], v = o !== undefined ? o : SINIR[a][k.cins][k.yas];
    return v == null ? { neden: 'Bu yaş grubunda baraj yok' } : { esik: v };
  }
  /** { durum: gecti | sinirda | kaldi | bos | olcutyok, sapma: + barajdan iyi, esik } */
  function degerlendir(a, k, d, ozel = null) {
    const b = esik(a, k, ozel); if (d == null || !Number.isFinite(Number(d))) return { durum: 'bos', ...b }; if (b.esik == null) return { durum: 'olcutyok', neden: b.neden };
    const sapma = Math.round((KOSU[a] ? b.esik - d : d - b.esik) * 100) / 100;
    return { durum: sapma < 0 ? 'kaldi' : sapma < (SINIRDA[a] || 0) ? 'sinirda' : 'gecti', sapma, esik: b.esik };
  }
  /** FYDT puanı: { puan, ust: çizelgenin en iyi değerinden de iyi }. Çizelgede karşılığı olmayan değerde puan null'dur, uydurulmaz. */
  function puan(a, k, d) {
    const yok = { puan: null, ust: false }; if (d == null || !Number.isFinite(Number(d)) || !kisiTamam(k)) return yok;
    if (a === 'run_seconds') { const s = Math.round(d), i = Math.floor((s - KOSU100[k.cins][k.yas]) / 5); return i < 0 ? { puan: null, ust: true } : { puan: i <= 50 ? 100 - i : 0, ust: false }; }
    const t = PUAN[a]?.[k.cins][k.yas]; if (!t) return yok; const i = Math.round(d) - t[0]; return i >= t[1].length ? { puan: null, ust: true } : { puan: t[1][i] ?? null, ust: false };
  }
  /** Saklanan özel sınırlar okunurken bozuk ya da olmayacak değerler atılır; varsayılanla aynı olan tutulmaz. */
  function ozelOku(o) {
    const c = {}; if (!o || typeof o !== 'object') return c;
    for (const [n, v] of Object.entries(o)) { const [a, cins, yas] = n.split(':'); if (!SINIR[a]?.[cins] || !YASLAR[yas] || anahtar(a, cins, Number(yas)) !== n) continue; if (v !== null && !(Number.isFinite(v) && v >= ARALIK[a][0] && v <= ARALIK[a][1])) continue; if (v !== SINIR[a][cins][yas]) c[n] = v; }
    return c;
  }
  const kisiYaz = (k) => (kisiTamam(k) ? `${YASLAR[k.yas]} yaş, ${CINS[k.cins].toLocaleLowerCase('tr')}` : 'Yaş grubu yok');
  return { YASLAR, CINS, SINIR, ARALIK, SINIRDA, anahtar, kisiTamam, esik, degerlendir, puan, ozelOku, kisiYaz };
});
