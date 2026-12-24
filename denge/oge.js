/*
 * Ekran öğeleri: düğme, seçim, sayı alanı. Metinler hep düz yazı olarak girer; HTML yorumlanmaz.
 */
(function () {
  'use strict';
  /** Öğe kurar: h('button', { class, data: {}, on: {}, … }, ...çocuklar). */
  function h(ad, oz = {}, ...ic) {
    const e = document.createElement(ad);
    for (const [k, v] of Object.entries(oz)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'data') for (const [a, d] of Object.entries(v)) { if (d != null) e.dataset[a] = d; } else if (k === 'on') for (const [a, f] of Object.entries(v)) e.addEventListener(a, f); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...ic.flat().filter((x) => x != null && x !== false)); return e;
  }
  /** Bölümü yeniler; boş (null/false) parçalar atlanır. */
  const koy = (k, ...ic) => k.replaceChildren(...ic.flat().filter((x) => x != null && x !== false));
  const dugme = (metin, on, sinif = '', oz = {}) => h('button', { type: 'button', class: sinif, on: { click: on }, ...oz }, metin);
  /** Yan yana seçenekler. secenekler: [[değer, metin], …] */
  const secim = (ad, baslik, secenekler, deger, degisti, sinif = 'ks-secim') => h('fieldset', { class: sinif }, h('legend', {}, baslik), secenekler.map(([v, m]) => h('label', {}, h('input', { type: 'radio', name: ad, value: String(v), checked: String(v) === String(deger), on: { change: () => degisti(v) } }), h('span', {}, m))));
  const acilir = (ad, secenekler, deger, degisti, oz = {}) => h('select', { name: ad, ...oz, on: { change: (e) => degisti(e.target.value) } }, secenekler.map(([v, m]) => h('option', { value: String(v), selected: String(v) === String(deger) }, m)));
  /** Sayı alanı: − değer +. degisti(n) her değişiklikte çağrılır. */
  function adim({ ad, etiket, deger, enAz = 0, enCok = 999, degisti }) {
    const ver = (n, yaz = true) => { n = Math.max(enAz, Math.min(enCok, Math.round(n) || 0)); if (yaz) i.value = String(n); eksi.disabled = n <= enAz; arti.disabled = n >= enCok; degisti(n); };
    const i = h('input', { type: 'number', inputMode: 'numeric', name: ad, min: String(enAz), max: String(enCok), step: '1', value: String(deger), 'aria-label': etiket, on: { input: () => { if (i.value !== '') ver(Number(i.value), false); }, change: () => ver(Number(i.value)), focus: () => i.select() } });
    const eksi = dugme('−', () => ver(Number(i.value) - 1), '', { 'aria-label': `${etiket}: bir azalt`, disabled: deger <= enAz }), arti = dugme('+', () => ver(Number(i.value) + 1), '', { 'aria-label': `${etiket}: bir artır`, disabled: deger >= enCok });
    return h('div', { class: 'ks-sayi-alan', role: 'group', 'aria-label': etiket }, eksi, i, arti);
  }
  window.SayimOge = { h, koy, dugme, secim, acilir, adim };
})();
