/* HİSAR 360 · görseller. Halka, radar, durum işaretleri, çizgi ve çubuk grafikler, sayaç. Hepsi bu dosyada SVG olarak çizilir; dış
 * resim ya da kitaplık yoktur. Hareketin süresi ve biçimi app.css'tedir; "Hareketi Azalt" açıksa son hâl hemen görünür. */
const NS = 'http://www.w3.org/2000/svg';
export const az = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** SVG öğesi. oz.degisken: {ad: değer} CSS değişkenleri (satır içi style yazılmaz, CSP ile uyumlu). */
export function sv(ad, oz = {}, ...cocuk) {
  const n = document.createElementNS(NS, ad);
  for (const [k, d] of Object.entries(oz)) {
    if (d === undefined || d === null || d === false) continue;
    if (k === 'metin') n.textContent = d;
    else if (k === 'degisken') for (const [a, v] of Object.entries(d)) n.style.setProperty(a, v);
    else n.setAttribute(k, d === true ? '' : d);
  }
  n.append(...cocuk.flat().filter(Boolean));
  return n;
}
const yuv = (n) => Math.round(n * 100) / 100;

/** Sayıyı eski değerinden yenisine sayar. bicim: sayı → metin. */
export function say(n, hedef, { once = 0, bicim = (x) => String(Math.round(x)), sure = 900 } = {}) {
  if (az() || once === hedef) { n.textContent = bicim(hedef); return; }
  const bas = performance.now(), yumusak = (t) => 1 - (1 - t) ** 3;
  n.textContent = bicim(once);
  const kare = (an) => {
    if (!n.isConnected && an - bas > 80) return;
    const t = Math.min(1, (an - bas) / sure);
    n.textContent = bicim(t < 1 ? once + (hedef - once) * yumusak(t) : hedef);
    if (t < 1) requestAnimationFrame(kare);
  };
  requestAnimationFrame(kare);
}

/** Halka dilimi: iz ve dolu yay. oran 0–1; once verilirse oradan başlayarak dolar. */
export function yay(r, kalin, oran, { once = 0, sinif = '', gecikme = 0 } = {}) {
  const v = (o) => (o >= 1 ? 101 : yuv(o * 100)); // tam halkanın ucunda kıl payı boşluk kalmasın
  const dolu = sv('circle', { r, class: `yay ${sinif}${oran > 0 ? '' : ' bos'}`, 'stroke-width': kalin, pathLength: 100, degisken: { '--v': v(az() ? oran : once), '--g': `${gecikme}ms` } });
  if (!az() && once !== oran) requestAnimationFrame(() => requestAnimationFrame(() => dolu.style.setProperty('--v', v(oran))));
  return [sv('circle', { r, class: 'iz', 'stroke-width': kalin }), dolu];
}
/** Tek halka. ic: ortasına gelecek öğeler (HTML). */
export function halka({ r = 50, kalin = 9, oran = 0, once, sinif = '' }) {
  const b = r + kalin / 2 + 1;
  return sv('svg', { class: 'halka', viewBox: `${-b} ${-b} ${2 * b} ${2 * b}`, 'aria-hidden': 'true' }, ...yay(r, kalin, oran, { once, sinif }));
}

/** Durum işareti: renk tek başına anlam taşımaz, biçimi de değişir (daire ✓, üçgen !, kare ✕, daire –). */
const ISARET = {
  gecti: ['circle', { cx: 12, cy: 12, r: 11 }, 'm6.800 12.400 3.500 3.500 7-7.400'],
  sinirda: ['path', { d: 'M12 1.600 23.200 21.400H.8z', 'stroke-linejoin': 'round' }, 'M12 9v5.200M12 17.700v.1'],
  kaldi: ['rect', { x: 1.5, y: 1.5, width: 21, height: 21, rx: 5.5 }, 'm8 8 8 8M16 8l-8 8'],
  yok: ['circle', { cx: 12, cy: 12, r: 11 }, 'M8 12h8'],
  bilgi: ['circle', { cx: 12, cy: 12, r: 11 }, 'M12 11v5.500M12 7.500v.1']
};
export function isaret(durum, sinif = '') {
  const [ad, oz, d] = ISARET[durum] || ISARET.yok;
  return sv('svg', { class: `isaret ${sinif}`, viewBox: '0 0 24 24', 'data-durum': durum, 'aria-hidden': 'true' }, sv(ad, { ...oz, class: 'zemin' }), sv('path', { d, class: 'cizik', pathLength: 1 }));
}

/** Başarı radarı: dış halka sonucu olanlar, iç halka geçenler; içteki işaretler kalan ve sınırdaki kişiler. */
export function radar({ olculen, basari, isaretler }, once) {
  const ucu = (r, aci) => { const a = ((aci - 90) * Math.PI) / 180; return [yuv(r * Math.cos(a)), yuv(r * Math.sin(a))]; };
  const cetvel = Array.from({ length: 72 }, (_, i) => { const [x1, y1] = ucu(i % 6 ? 150 : 147, i * 5), [x2, y2] = ucu(154, i * 5); return `M${x1} ${y1}L${x2} ${y2}`; }).join('');
  const n = isaretler.length, boy = n > 60 ? 0 : n > 36 ? 6 : n > 20 ? 8 : 10;
  const nokta = boy ? isaretler.map((d, i) => {
    const [x, y] = ucu(93, 12 + (i * 360) / n), g = sv('g', { class: `nokta ${d}`, transform: `translate(${x} ${y})`, degisken: { '--s': i } });
    g.append(d === 'sinirda' ? sv('path', { d: `M0 ${-boy * 0.62}L${boy * 0.62} ${boy * 0.5}H${-boy * 0.62}z` }) : sv('rect', { x: -boy / 2, y: -boy / 2, width: boy, height: boy, rx: 2 }));
    return g;
  }) : [];
  return sv('svg', { class: 'radar-cizim', viewBox: '-160 -160 320 320', 'aria-hidden': 'true' },
    sv('path', { class: 'cetvel-iz', d: cetvel }), sv('circle', { class: 'ince', r: 154 }), sv('circle', { class: 'ince', r: 78 }), sv('path', { class: 'capraz', d: 'M-146 0H146M0-146V146' }),
    ...yay(135, 13, olculen, { once: once?.olculen ?? 0, sinif: 'mavi' }), ...yay(113, 13, basari, { once: once?.basari ?? 0, sinif: 'yesil', gecikme: 120 }), ...nokta);
}

/** FYDT notu göstergesi: yarım halka, 60'ta sınır çizgisi. */
export function gosterge(not, durum, once = 0) {
  const r = 52, x = (o) => yuv(-r * Math.cos(Math.PI * o)), y = (o) => yuv(-r * Math.sin(Math.PI * o)), yol = `M${-r} 0A${r} ${r} 0 0 1 ${r} 0`;
  const dolu = sv('path', { d: yol, class: `yay ${durum}`, 'stroke-width': 11, pathLength: 100, degisken: { '--v': az() ? not : once } });
  if (!az()) requestAnimationFrame(() => requestAnimationFrame(() => dolu.style.setProperty('--v', not)));
  const k = (kat) => `${yuv(x(0.6) * kat)} ${yuv(y(0.6) * kat)}`;
  return sv('svg', { class: 'gosterge', viewBox: '-62 -62 124 70', 'aria-hidden': 'true' }, sv('path', { d: yol, class: 'iz', 'stroke-width': 11 }), dolu, sv('path', { class: 'sinir-cizgi', d: `M${k(0.86)}L${k(1.17)}` }));
}

/* ── Çizgi grafikler ── */
/** Dikey aralık: değerler ve sınır rahat sığsın. */
function aralik(degerler, esik) {
  const l = esik === undefined ? degerler : [...degerler, esik], en = Math.max(...l), az_ = Math.min(...l), pay = Math.max((en - az_) * 0.18, Math.abs(en) * 0.04, 1);
  return [Math.max(0, az_ - pay), en + pay];
}
/** Kart içi küçük çizgi: son en çok 6 sonuç ve sınır. */
export function kivilcim(degerler, esik, durum) {
  const W = 120, Y = 30, [a, u] = aralik(degerler, esik), x = (i) => yuv(4 + (i * (W - 8)) / Math.max(1, degerler.length - 1)), y = (v) => yuv(Y - 3 - ((v - a) / (u - a || 1)) * (Y - 6));
  const son = degerler.length - 1;
  return sv('svg', { class: 'kivilcim', viewBox: `0 0 ${W} ${Y}`, 'aria-hidden': 'true' }, esik !== undefined && sv('path', { class: 'g-esik', d: `M0 ${y(esik)}H${W}` }),
    sv('path', { class: 'g-cizgi', pathLength: 1, d: degerler.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('') }), sv('circle', { class: `g-son ${durum}`, cx: x(son), cy: y(degerler[son]), r: 3.2 }));
}
/** Gelişim grafiği. l: [{deger, tarih, durum}] eskiden yeniye. sec(i): dokunulan sonuç. */
export function gelisim(l, { esik, yon, bicim, tarih, sec }) {
  const W = 340, H = 196, sol = 42, sag = 14, ust = 18, alt = 26, [a, u] = aralik(l.map((s) => s.deger), esik);
  const x = (i) => yuv(l.length === 1 ? (sol + W - sag) / 2 : sol + (i * (W - sol - sag)) / (l.length - 1)), y = (v) => yuv(H - alt - ((v - a) / (u - a)) * (H - ust - alt));
  const cizgi = l.map((s, i) => `${i ? 'L' : 'M'}${x(i)} ${y(s.deger)}`).join(''), kilavuz = [a + (u - a) * 0.06, (a + u) / 2, u - (u - a) * 0.06];
  const secim = sv('g', { class: 'g-secim' }), g = sv('svg', { class: 'grafik', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Gelişim: ${l.map((s) => `${tarih(s.tarih)} ${bicim(s.deger)}`).join(', ')}` });
  if (esik !== undefined) { const e = y(esik), kotuUst = yon === 'max'; g.append(sv('rect', { class: 'g-kotu', x: sol, width: W - sol - sag, y: kotuUst ? ust : e, height: yuv(Math.max(0, kotuUst ? e - ust : H - alt - e)) })); }
  for (const k of kilavuz) g.append(sv('path', { class: 'g-izgara', d: `M${sol} ${y(k)}H${W - sag}` }), sv('text', { class: 'g-yazi sola', x: sol - 7, y: y(k) + 4, metin: bicim(Math.round(k)) }));
  if (esik !== undefined) g.append(sv('path', { class: 'g-esik', d: `M${sol} ${y(esik)}H${W - sag}` }));
  if (l.length > 1) g.append(sv('path', { class: 'g-cizgi', pathLength: 1, d: cizgi }));
  g.append(...l.map((s, i) => sv('circle', { class: `g-nokta ${s.durum}`, cx: x(i), cy: y(s.deger), r: 4.6, degisken: { '--s': i } })));
  g.append(sv('text', { class: 'g-yazi', x: x(0), y: H - 7, 'text-anchor': l.length === 1 ? 'middle' : 'start', metin: tarih(l[0].tarih) }), l.length > 1 && sv('text', { class: 'g-yazi', x: x(l.length - 1), y: H - 7, 'text-anchor': 'end', metin: tarih(l.at(-1).tarih) }) || '', secim);
  const goster = (i) => { secim.replaceChildren(sv('path', { d: `M${x(i)} ${ust}V${H - alt}` }), sv('circle', { cx: x(i), cy: y(l[i].deger), r: 7.5 })); sec(i); };
  const bul = (e) => { const k = g.getBoundingClientRect(), px = ((e.clientX - k.left) / k.width) * W; let en = 0; l.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(en) - px)) en = i; }); goster(en); };
  g.addEventListener('pointerdown', bul); g.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) bul(e); });
  goster(l.length - 1);
  return g;
}
/** Dağılım: aynı branşta kişilerin son sonuçları. Her çubuk bir aralık; geçenler altta, kalanlar üstte. l: [{deger, gecti}] */
export function dagilim(l, { bicim, adim }) {
  const W = 340, H = 158, alt = 24, ust = 20, d = l.map((s) => s.deger), bas = Math.floor(Math.min(...d) / adim) * adim, n = Math.min(12, Math.floor((Math.max(...d) - bas) / adim) + 1), en = (W - 8) / n;
  const kova = Array.from({ length: n }, () => [0, 0]); for (const s of l) kova[Math.min(n - 1, Math.floor((s.deger - bas) / adim))][s.gecti ? 0 : 1]++;
  const cok = Math.max(...kova.map(([g, k]) => g + k)), birim = (H - alt - ust) / cok, seyrek = Math.ceil(n / 6);
  const g = sv('svg', { class: 'grafik', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Dağılım: ${kova.map(([ge, ka], i) => (ge + ka ? `${bicim(bas + i * adim)} ve üstü ${ge + ka} kişi` : '')).filter(Boolean).join(', ')}` }, sv('path', { class: 'g-izgara', d: `M4 ${H - alt}H${W - 4}` }));
  kova.forEach(([ge, ka], i) => {
    const x = 4 + i * en + 2, w = Math.min(44, en - 4), ox = x + (en - 4 - w) / 2, hg = ge * birim, hk = ka * birim, ara = ge && ka ? 2 : 0;
    if (ge) g.append(sv('rect', { class: 'c-gecti', x: yuv(ox), width: yuv(w), y: yuv(H - alt - hg), height: yuv(hg), rx: 3, degisken: { '--s': i } }));
    if (ka) g.append(sv('rect', { class: 'c-kaldi', x: yuv(ox), width: yuv(w), y: yuv(H - alt - hg - hk), height: yuv(Math.max(1, hk - ara)), rx: 3, degisken: { '--s': i } }));
    if (ge + ka) g.append(sv('text', { class: 'g-deger', x: yuv(ox + w / 2), y: yuv(H - alt - hg - hk - 5), metin: String(ge + ka) }));
    if (i % seyrek === 0) g.append(sv('text', { class: 'g-yazi', x: yuv(ox + w / 2), y: H - 7, 'text-anchor': 'middle', metin: bicim(bas + i * adim) }));
  });
  return g;
}
