/*
 * Çizimler (dijital sayaç, ışık şeridi, iskelet, derinlik göstergesi, örnek gösterim, tekrar izleme).
 *
 * Işık şeridi: her ışık sayılan bir tekrardır, boyu o tekrarın derinliğidir. Yanmayan ışıklar silik durur, bayrak barajdır, barajdan
 * sonrası yeşil yanar. Duruş uyarısı olan tekrarın ışığı ortadan kesik, sayılmayan tekrar şeridin altında kırmızı noktadır.
 * Dış görsel ve ağ yok. Renkler sayfa.css değişkenlerinden (tuvalde --ks-t-*).
 */
(function () {
  'use strict';
  const C = window.SayimCekirdek, SVG = document.querySelector('[data-ks-svg]').namespaceURI;
  const s = (ad, oz, ...ic) => { const e = document.createElementNS(SVG, ad); for (const [k, v] of Object.entries(oz || {})) e.setAttribute(k, v); e.append(...ic); return e; };
  const simge = (ad, sinif = 'ks-simge') => s('svg', { class: sinif, 'aria-hidden': 'true', focusable: 'false' }, s('use', { href: '#ks-' + ad }));

  // ── Dijital sayaç ──
  /** Rakamı yazar; arkada silik duran yanmayan ışıklar data-soner'dedir (sayfa.css .ks-led). hane: en az kaç hane (0: metnin kendisi kadar, süre için). */
  function led(e, metin, hane = 2) {
    const m = String(metin ?? ''), s2 = m.replace(/[0-9]/g, '8').padStart(hane, '8'); e.classList.add('ks-led'); if (e.textContent !== m) e.textContent = m;
    if (e.dataset.soner !== s2 || !e._led) { e._led = true; e.dataset.soner = s2; e.style.setProperty('--hane', String(hane ? s2.length : 0)); } return e;
  }

  // ── Işık şeridi ──
  const ARA = 7, GRUP = 40, TABAN = 27, BOY = 20, EGIM = 0.105;
  const YOK = ['yarim', 'acilmadi', 'durus', 'uzun', 'iptal', 'bitmedi'];
  const derinlik = (o) => { const v = o.inis != null ? (o.inis - 0.45) / 0.3 : o.kalkis != null ? (o.kalkis - 52) / 30 : o.ust != null ? (0.02 - o.ust) / 0.35 : 0.5; return Math.max(0, Math.min(1, v)); };
  /** Şeridin kaç satıra bölüneceği: ışıklar seçilebilecek büyüklükte kalsın diye yerin enine göre; en çok --satir (sayfa.css). Yeri belli değilse 12 beşliye kadar tek satır. */
  const satirSay = (kap, son) => { const en = kap.clientWidth, cok = Number(getComputedStyle(kap).getPropertyValue('--satir')) || 2; if (!en) return son > 12 ? 2 : 1; let r = 1; while (r < cok && en / (Math.ceil(son / r) * GRUP + 4) < 1) r++; return r; };
  const izleyen = 'ResizeObserver' in window ? new ResizeObserver((l) => { for (const { target: k } of l) k._yeniden?.(); }) : null;
  /** Şeridi kap içine çizer (değişmediyse dokunmaz); yerin eni değişince kendisi yeniden böler. olaylar: sayacın olayları; baraj: sayı ya da null. */
  function isiklar(kap, olaylar, { baraj = null, enAz = 20 } = {}) {
    const n = olaylar.filter((o) => o.tur === 'sayildi').length, yok = olaylar.filter((o) => YOK.includes(o.tur)).length, im = `${n}|${yok}|${baraj}|${enAz}`;
    if (kap.dataset.im === im) return; kap.dataset.im = im; if (!kap._yeniden) izleyen?.observe(kap);
    const son = Math.ceil(Math.max(baraj || 0, n, enAz) / 5); let satir = satirSay(kap, son); kap._yeniden = () => { const r = satirSay(kap, son); if (r !== satir) { satir = r; ciz(); } };
    const ciz = () => isikCiz(kap, olaylar, { baraj, n, yok, sutun: Math.ceil(son / satir), satir, soner: baraj ? Math.max(baraj, n) : son * 5 }); ciz();
  }
  function isikCiz(kap, olaylar, { baraj, n, yok, sutun, satir, soner }) {
    const Y = 36;
    const kok = s('svg', { class: 'ks-isik', viewBox: `0 0 ${sutun * GRUP + 4} ${satir * Y}`, preserveAspectRatio: 'xMinYMid meet', role: 'img',
      'aria-label': `${n} tekrar sayıldı${yok ? `, ${yok} tekrar sayılmadı` : ''}${baraj ? `, baraj ${baraj}` : ''}` });
    const kay = (i) => { const g = Math.floor(i / 5), r = Math.floor(g / sutun); return [(g - r * sutun) * GRUP + 1 + (i % 5) * ARA, r * Y + TABAN]; };
    /** alt, ust: ışığın yerden başladığı ve bittiği yükseklik. */
    const isik = (i, sinif, alt, ust) => { const [x, y] = kay(i), f = (v) => v.toFixed(2); return s('path', { class: sinif, d: `M${f(x + alt * EGIM)} ${f(y - alt)}h5l${f((ust - alt) * EGIM)} ${f(alt - ust)}h-5z` }); };
    for (let i = 0; i < soner; i++) kok.append(isik(i, 'c-soner', 0, BOY));
    let say = 0, ust = 0;
    for (const o of olaylar) {
      if (o.tur === 'sayildi') { const boy = 12 + (BOY - 12) * derinlik(o), c = baraj && say >= baraj ? 'c-asan' : 'c-tam'; if (o.kusur) kok.append(isik(say, c, 0, boy * 0.42), isik(say, 'c-kusur', boy * 0.6, boy)); else kok.append(isik(say, c, 0, boy)); say++; ust = 0; } else if (YOK.includes(o.tur)) {
        const [x, y] = kay(Math.max(0, say - 1)); kok.append(s('rect', { class: 'c-yok', x: x + (say ? 4.4 : 0) + ust * 5, y: y + 3, width: 3.4, height: 3.4, rx: 0.5 })); ust++;
      }
    }
    if (baraj) { const [x, y] = kay(baraj - 1), a = x + 6.6 + (baraj % 5 === 0 ? 0.6 : 0); kok.append(s('path', { class: 'c-baraj', d: `M${a - 0.3} ${y + 3}L${a + 2.6} ${y - 25}` }), s('path', { class: 'c-baraj-uc', d: `M${a + 2.6} ${y - 26}h5l-5.500 5z` })); }
    kap.replaceChildren(kok);
  }

  // ── Tempo: süre boyunca kaç tekrar yapıldı (sonuç kartının ayrıntısında) ──
  /** 15 saniyelik dilimlerde sayılan tekrarlar; kısa denemede (45 sn'den az) çizilmez. Döner: figure ya da null. */
  function tempoCizgisi(olaylar, gecen, adim = 15) {
    const n = Math.ceil((gecen - 1) / adim), t = olaylar.filter((o) => o.tur === 'sayildi'); if (n < 3 || t.length < 4) return null;
    const l = Array.from({ length: n }, (_, i) => t.filter((o) => Math.min(n - 1, Math.floor(o.t / adim)) === i).length), en = Math.max(...l), W = 320, H = 116, ust = 18, alt = 22, g = W / n, b = Math.min(24, g - 6), sn = (x) => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}`;
    const kok = s('svg', { class: 'ks-tempo', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `15 saniyelik dilimlerde tekrar: ${l.map((v, i) => `${sn((i + 1) * adim)}'e kadar ${v}`).join(', ')}` });
    kok.append(s('line', { class: 't-taban', x1: 0, y1: H - alt, x2: W, y2: H - alt }));
    l.forEach((v, i) => {
      const x = i * g + (g - b) / 2, boy = v / en * (H - ust - alt), y = H - alt - boy, r = Math.min(4, boy);
      if (v) kok.append(s('path', { class: 't-cubuk', d: `M${x} ${H - alt}V${y + r}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}V${H - alt}z` }));
      kok.append(s('text', { class: 't-deger', x: x + b / 2, y: y - 5 }, String(v))); if (i % 2 || n < 5) kok.append(s('text', { class: 't-eksen', x: x + b / 2, y: H - 6 }, sn(Math.min(gecen, (i + 1) * adim))));
    });
    const f = document.createElement('figure'), a = document.createElement('figcaption'), y2 = Math.floor(n / 2), ilk = l.slice(0, y2).reduce((q, v) => q + v, 0), son = l.slice(n - y2).reduce((q, v) => q + v, 0), sure = y2 * adim;
    a.textContent = `Her 15 saniyede tekrar. İlk ${sure} saniyede ${ilk}, son ${sure} saniyede ${son}.`; f.className = 'ks-tempo-kap'; f.append(a, kok); return f;
  }

  /**
   * Gelişim: kişinin bir branştaki değerleri eskiden yeniye. l: [{ tarih, d, bu }]; ters: küçük değer daha iyi (koşu), çizgi yine yukarı doğru iyileşir. Kesik çizgi barajdır. İlk, son ve en iyi değer yazılır.
   */
  function gelisimCizgisi(l, { baraj = null, ters = false, yaz = String, ad = '' }) {
    if (l.length < 2) return null; const W = 240, H = 100, sol = 8, sag = 58, ust = 16, alt = 28, h = [...l.map((x) => x.d), ...(baraj != null ? [baraj] : [])], a = Math.min(...h), b = Math.max(...h), pay = (b - a || 1) * 0.12, X = (i) => sol + i * (W - sol - sag) / (l.length - 1), Y = (v) => { const u = (v - a + pay) / (b - a + 2 * pay || 1); return ust + (ters ? u : 1 - u) * (H - ust - alt); };
    const tarih = (t) => { const [y, m] = t.split('-'); return `${m}.${y}`; }, kok = s('svg', { class: 'ks-gelisim', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${ad}: ${l.map((x) => `${tarih(x.tarih)} ${yaz(x.d)}`).join(', ')}${baraj != null ? `, baraj ${yaz(baraj)}` : ''}` });
    if (baraj != null) kok.append(s('line', { class: 'g-baraj', x1: sol, y1: Y(baraj), x2: W - sag + 6, y2: Y(baraj) }), s('text', { class: 'g-yazi', x: W - sag + 9, y: Y(baraj) + 3 }, `baraj ${yaz(baraj)}`));
    kok.append(s('path', { class: 'g-cizgi', d: l.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(x.d).toFixed(1)}`).join('') })); const enIyi = l.reduce((e, x, i) => ((ters ? x.d < l[e].d : x.d > l[e].d) ? i : e), 0);
    l.forEach((x, i) => { kok.append(s('circle', { class: x.bu ? 'g-bu' : 'g-nokta', cx: X(i), cy: Y(x.d), r: x.bu ? 4 : 3 })); if (i && i !== l.length - 1 && i !== enIyi) return; const altta = !i && Y(l[1].d) < Y(x.d); kok.append(s('text', { class: x.bu ? 'g-son' : 'g-deger', x: X(i), y: Y(x.d) + (altta ? 13 : -7), // ilk değer, çizginin gitmediği yana yazılır
        'text-anchor': i ? 'middle' : 'start' }, yaz(x.d))); });
    kok.append(s('text', { class: 'g-yazi', x: sol, y: H - 4 }, tarih(l[0].tarih)), s('text', { class: 'g-yazi', x: X(l.length - 1), y: H - 4, 'text-anchor': 'middle' }, tarih(l[l.length - 1].tarih))); return kok;
  }

  // ── İskelet (canlı görüntü üstünde ve izlemede aynı) ──
  const YAKIN = { L: [[11, 13], [13, 15], [11, 23], [23, 25], [25, 27]], R: [[12, 14], [14, 16], [12, 24], [24, 26], [26, 28]] }, CAPRAZ = [[11, 12], [23, 24]];
  const OLCULEN = { sinav: { L: [11, 13, 15], R: [12, 14, 16] }, mekik: { L: [11, 23, 25], R: [12, 24, 26] }, barfiks: { L: [13, 15, 9], R: [14, 16, 10] } };
  const RENK = { yakin: '#ffffff', uzak: 'rgba(255,255,255,.42)', golge: 'rgba(0,0,0,.6)', olcu: '#ffb11a', iyi: '#3be282', kusur: '#ff7a68', yok: '#ff5d52' }; // olcu: ölçülen eklem ve açı (sayaçla aynı sarı)
  const gor = (p) => p && Number.isFinite(p.x) && (p.visibility ?? 1) >= 0.3;
  /**
   * lm: 33 nokta (0..1), W,H: tuval; durum: '' | 'iyi' | 'kusur' | 'yok'; tur: ölçülen eklemler öne çıkar; kusur: hatanın adı, o eklemler kırmızıya çalar. k: çizgi kalınlığı.
   * Yandan bakışta kameraya yakın taraf öne çıkar; önden bakışta sayaç iki kolu da ölçtüğü için iki taraf da çizilir.
   */
  const HATALI = { 'diz-yerde': [[23, 25], [25, 27]], 'diz-duz': [[23, 25], [25, 27]], 'ayak-kalkik': [[25, 27]], 'el-ayrildi': [[11, 13], [13, 15]], 'sirt-kalkik': [[11, 23]], 'bacak-cekme': [[23, 25], [25, 27]], 'bas-dusuk': [], 'bas-yuksek': [], 'el-genis': [[11, 13], [13, 15]], 'el-dar': [[11, 13], [13, 15]],
    'basis-onde': [[25, 27]], 'diz-kilitli': [[23, 25], [25, 27]], 'ayak-surume': [[23, 25], [25, 27]], 'kol-duz': [[11, 13], [13, 15]], 'govde-onde': [[11, 23]], 'govde-geride': [[11, 23]], ziplama: [[11, 23]] }, GOVDE = [[11, 23], [23, 25]]; // sol taraf; sağ taraf bir fazlası
  function iskelet(cx, lm, { W, H, durum = '', tur = null, kusur = '', k = Math.max(4, W / 110) }) {
    if (!lm) return;
    const v = (i) => lm[i]?.visibility ?? 1, top = (l) => l.reduce((t, i) => t + v(i), 0), on = top([11, 13, 15, 23]) >= top([12, 14, 16, 24]) ? 'L' : 'R', ar = on === 'L' ? 'R' : 'L';
    const X = (i) => lm[i].x * W, Y = (i) => lm[i].y * H, genis = gor(lm[11]) && gor(lm[12]) && gor(lm[23]) && Math.hypot(X(11) - X(12), Y(11) - Y(12)) > 0.45 * Math.hypot(X(11) - X(23), Y(11) - Y(23));
    const onden = genis && Math.min(v(13), v(14), v(15), v(16)) >= 0.6, one = onden ? [...YAKIN.L, ...YAKIN.R, ...CAPRAZ] : YAKIN[on];
    const yol = (l) => { cx.beginPath(); for (const [a, b] of l) if (gor(lm[a]) && gor(lm[b])) { cx.moveTo(X(a), Y(a)); cx.lineTo(X(b), Y(b)); } cx.stroke(); };
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    if (!onden) { cx.strokeStyle = RENK.uzak; cx.lineWidth = k * 0.6; yol(genis ? [...YAKIN[ar], ...CAPRAZ] : YAKIN[ar]); }
    cx.strokeStyle = RENK.golge; cx.lineWidth = k * 1.75; yol(one);
    cx.strokeStyle = durum === 'yok' ? RENK.yok : RENK.yakin; cx.lineWidth = k; yol(one);
    if (durum === 'kusur') { const h = HATALI[kusur] || GOVDE, l = h, r = h.map(([a, b]) => [a + 1, b + 1]); cx.strokeStyle = RENK.kusur; yol(onden ? [...l, ...r, ...(HATALI[kusur] ? [] : CAPRAZ)] : on === 'L' ? l : r); }
    const taraflar = onden ? ['L', 'R'] : [on], olc = tur && OLCULEN[tur] ? taraflar.flatMap((s2) => OLCULEN[tur][s2]) : [];
    if (durum === 'iyi' && olc.length) { cx.strokeStyle = RENK.iyi; yol(taraflar.flatMap((s2) => { const o = s2 === 'L' ? 0 : 1; return tur === 'mekik' ? [[11 + o, 23 + o]] : [[11 + o, 13 + o], [13 + o, 15 + o]]; })); }
    for (const i of new Set(one.flat())) {
      if (!gor(lm[i])) continue; const m = olc.includes(i);
      cx.beginPath(); cx.arc(X(i), Y(i), k * (m ? 1.15 : 0.8), 0, 2 * Math.PI); cx.fillStyle = m ? (durum === 'yok' ? RENK.yok : durum === 'iyi' ? RENK.iyi : RENK.olcu) : RENK.yakin; cx.fill();
      if (m) { cx.lineWidth = Math.max(1.5, k * 0.35); cx.strokeStyle = '#000'; cx.stroke(); }
    }
    const bas = gor(lm[0]) ? lm[0] : null, om = onden ? { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2, visibility: 1 } : lm[on === 'L' ? 11 : 12];
    if (bas && gor(om)) { // baş halkası ve boyun
      const bx = bas.x * W, by = bas.y * H, ox = om.x * W, oy = om.y * H, u = Math.hypot(ox - bx, oy - by), r = Math.min(k * 2.3, u * 0.45);
      cx.lineWidth = k * 0.75; cx.strokeStyle = durum === 'yok' ? RENK.yok : durum === 'kusur' && /^bas-/.test(kusur) ? RENK.kusur : RENK.yakin; cx.beginPath(); cx.arc(bx, by, r, 0, 2 * Math.PI);
      if (u > r * 1.3) { cx.moveTo(bx + (ox - bx) / u * r, by + (oy - by) / u * r); cx.lineTo(ox - (ox - bx) / u * k * 1.2, oy - (oy - by) / u * k * 1.2); } cx.stroke();
    }
  }

  /** Tekrarın o anı, baskı için çizgi figür. lm: 33 nokta, en: görüntünün en/boy oranı; hatalı eklemler kalın ve renkli. cekul: koşuda kalçanın altını gösteren çizginin yanına yazılacak ölçü. */
  function figurSvg(lm, { en, kusur = '', ad = '', kosu = false, cekul = '' }) {
    const P = (i) => [lm[i].x * en * 100, lm[i].y * 100], v = (i) => lm[i]?.visibility ?? 1, l = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, ...(kosu ? [31, 32] : [])].filter((i) => gor(lm[i])).map(P), ayak = (i) => (kosu ? [[27 + i, 31 + i]] : []); if (l.length < 6) return null;
    const x = l.map((q) => q[0]), y = l.map((q) => q[1]), x0 = Math.min(...x), y0 = Math.min(...y), w = Math.max(...x) - x0, h = Math.max(...y) - y0, k = Math.max(w, h, 1) / 40, p = 4 * k, on = [11, 13, 15, 23].reduce((t, i) => t + v(i), 0) >= [12, 14, 16, 24].reduce((t, i) => t + v(i), 0) ? 'L' : 'R', ek = on === 'L' ? 0 : 1;
    const yol = (c, sinif, kal) => s('path', { class: sinif, 'stroke-width': kal * k, d: c.filter(([a, b]) => gor(lm[a]) && gor(lm[b])).map(([a, b]) => `M${P(a).map((q) => q.toFixed(2)).join(' ')}L${P(b).map((q) => q.toFixed(2)).join(' ')}`).join('') });
    const om = P(11 + ek), bas = gor(lm[0]) ? P(0) : om, r = 2.4 * k; let sol = x0 - p, sag = x0 + w + p; const alt = [];
    if (cekul) { // yazı, çizginin ayaktan uzak yanında
      const q = P(23 + ek), b = P(27 + ek), yon = b[0] < q[0] ? 1 : -1, dip = Math.max(b[1], P(31 + ek)[1]) + 1.2 * k, tx = q[0] + yon * 1.4 * k, en2 = 2.5 * k * 0.6 * cekul.length; sol = Math.min(sol, yon < 0 ? tx - en2 : sol); sag = Math.max(sag, yon > 0 ? tx + en2 : sag);
      alt.push(s('path', { class: 'f-cekul', 'stroke-width': 0.7 * k, 'stroke-dasharray': `${1.8 * k} ${1.8 * k}`, d: `M${q[0].toFixed(2)} ${q[1].toFixed(2)}V${dip.toFixed(2)}` }), s('text', { class: 'f-yazi', x: tx.toFixed(2), y: dip.toFixed(2), 'font-size': (2.5 * k).toFixed(2), 'text-anchor': yon > 0 ? 'start' : 'end' }, cekul));
    }
    return s('svg', { class: 'ks-figur', viewBox: `${sol.toFixed(2)} ${(y0 - p).toFixed(2)} ${(sag - sol).toFixed(2)} ${(h + 2 * p).toFixed(2)}`, role: 'img', 'aria-label': ad }, ...alt, yol([...YAKIN[on === 'L' ? 'R' : 'L'], ...CAPRAZ, ...ayak(1 - ek)], 'f-uzak', 0.9), yol([...YAKIN[on], ...ayak(ek)], 'f-yakin', 1.7), ...(kusur ? [yol((HATALI[kusur] || GOVDE).map(([a, b]) => [a + ek, b + ek]), 'f-hata', 2.3)] : []), s('circle', { class: /^bas-/.test(kusur) ? 'f-bas f-bas-hata' : 'f-bas', cx: bas[0], cy: bas[1], r, 'stroke-width': 1.2 * k }));
  }

  /** Derinlik göstergesi: bölmenin (ekranda) sağ kenarında dikey çubuk. Dolunca tekrar tam demektir; şınavda aşağı, öbürlerinde yukarı dolar. kat: görüntünün ekranda kaç kat büyütüldüğü. */
  function gosterge(cx, b, oran, { W, H, asagi, tam, ayna, kat = 1 }) {
    const g = Math.max(8, W / 64) / kat, p = 3 / kat, x = ayna ? b.x * W + g : (b.x + b.w) * W - g * 2, ust = (b.y + b.h * 0.2) * H, boy = b.h * H * 0.6, d = Math.max(0, Math.min(1, oran)) * boy;
    const kutu = (a, c, e, f) => { cx.beginPath(); if (cx.roundRect) cx.roundRect(a, c, e, f, e / 2); else cx.rect(a, c, e, f); cx.fill(); };
    cx.fillStyle = 'rgba(0,0,0,.6)'; kutu(x - p, ust - p, g + 2 * p, boy + 2 * p); cx.fillStyle = 'rgba(255,255,255,.26)'; kutu(x, ust, g, boy);
    if (d > 1) { cx.fillStyle = tam ? RENK.iyi : RENK.olcu; const f = Math.max(g, d); kutu(x, asagi ? ust : ust + boy - f, g, f); }
  }

  /** Görüntü üstünde etiket: koyu zeminde numara ve (varsa) sayı. x, y: ekranda sol üst köşe (piksel); ayna görüntüde yazı ters çıkmaz. Döner: genişlik. */
  function etiket(cx, x, y, metin, { b, W, ayna = false, sayi = null, gecti = false, renk = '#fff', zemin = 'rgba(0,0,0,.86)', yazi = null }) {
    const f = (k) => `700 ${Math.round(b * k)}px -apple-system, system-ui, sans-serif`, fd = `400 ${Math.round(b)}px "Sayim Dijital", -apple-system, system-ui, sans-serif`; cx.save(); cx.font = f(1); const g1 = metin ? Math.max(b * 1.5, cx.measureText(metin).width + b * 0.8) : 0; cx.font = fd; const g2 = sayi != null ? cx.measureText(String(sayi)).width + b * 0.7 : 0, g = g1 + g2, h = b * 1.6;
    x = Math.max(2, Math.min(W - g - 2, x)); y = Math.max(2, y); if (ayna) { cx.translate(W, 0); cx.scale(-1, 1); }
    const kutu = (a, w, c) => { cx.fillStyle = c; cx.beginPath(); if (cx.roundRect) cx.roundRect(a, y, w, h, b * 0.42); else cx.rect(a, y, w, h); cx.fill(); }; kutu(x, g, zemin);
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; if (metin) { if (g2) kutu(x, g1, renk); cx.font = f(1); cx.fillStyle = g2 ? yazi || '#000' : renk; cx.fillText(metin, x + g1 / 2, y + h * 0.53); } if (g2) { cx.font = fd; cx.fillStyle = gecti ? RENK.iyi : RENK.olcu; cx.fillText(String(sayi), x + g1 + g2 / 2, y + h * 0.5); }
    cx.restore(); return g;
  }
  /** Bulunan kişinin çevresinde köşe işaretleri ve etiketi. kutu: [x0, y0, x1, y1] (0..1); kesik: daha yerini almamış ya da sayılmayan. */
  function cerceve(cx, kutu, { W, H, renk, metin = '', ayna = false, kesik = false }) {
    const p = Math.max(6, H * 0.012), x0 = Math.max(1, kutu[0] * W - p), y0 = Math.max(1, kutu[1] * H - p), x1 = Math.min(W - 1, kutu[2] * W + p), y1 = Math.min(H - 1, kutu[3] * H + p), u = Math.min((x1 - x0) * 0.28, (y1 - y0) * 0.28, H * 0.05);
    const yol = () => { cx.beginPath(); for (const [x, y, a, c] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) { cx.moveTo(x + a * u, y); cx.lineTo(x, y); cx.lineTo(x, y + c * u); } cx.stroke(); };
    cx.save(); cx.lineCap = 'round'; cx.lineJoin = 'round'; const k = Math.max(3, H / 270); if (kesik) cx.setLineDash([k * 1.2, k * 2.2]); cx.strokeStyle = RENK.golge; cx.lineWidth = k * 2.1; yol(); cx.strokeStyle = renk; cx.lineWidth = k; yol(); cx.restore();
    if (metin) { const b = Math.max(15, H / 36); etiket(cx, ayna ? W - x1 : x0, y0 - b * 1.75, metin, { b, W, ayna, renk }); }
  }

  // ── Kameranın yeri: kuş bakışı küçük çizim ──
  /**
   * Kişi yukarıdan görünür. Tek kişide koyu kuşak kameranın önerilen yeridir (şınavda ve mekikte bütün duruş hatalarının görüldüğü yan taraf, sınırı cekirdek.js ESIK.bakis'ten; barfikste
   * çenenin en iyi görüldüğü karşısı ve arkası), açık kuşakta yalnız sayılır. Kamera önerilen yerde durur. canli: kamera, ölçülen yere bakisCiz ile taşınır.
   */
  function yerlesim(tur, n = 1, canli = false) {
    const X = 64, Y = 44, B = C.ESIK.bakis, rad = (a) => a * Math.PI / 180, cizgi = (d) => s('path', { class: 'y-kisi', d }), daire = (x, y, r) => s('circle', { class: 'y-bas', cx: x, cy: y, r });
    const dilim = (a, b, sinif = 'y-alan') => { const r1 = 31, r2 = 38, p = (r, t) => `${(X + r * Math.cos(rad(t))).toFixed(1)} ${(Y + r * Math.sin(rad(t))).toFixed(1)}`, u = b - a > 180 ? 1 : 0; return s('path', { class: sinif, d: `M${p(r2, a)}A${r2} ${r2} 0 ${u} 1 ${p(r2, b)}L${p(r1, b)}A${r1} ${r1} 0 ${u} 0 ${p(r1, a)}z` }); };
    const kisi = (x, y, don, olc) => s('g', { transform: `translate(${x} ${y}) rotate(${don}) scale(${olc})` }, ...(tur === 'barfiks' ? [cizgi('M-20 0h40M-9 0v3h18v-3'), daire(0, 4, 5)]
      : tur === 'mekik' ? [daire(24, 0, 5), cizgi('M15-7v14M15 0H-1M-1 0l-11-5M-1 0l-11 5M-12-5l-10 1M-12 5l-10-1')] : [daire(24, 0, 5), cizgi('M15-7v14M15 0H-22M15-7l3-7M15 7l3 7')]));
    const kamera = (x, y, don) => s('g', { transform: `translate(${x} ${y}) rotate(${don})` }, s('path', { class: 'y-bakis', d: 'M0-5L-15-30H15z' }), s('rect', { class: 'y-kamera', x: -8, y: -5, width: 16, height: 10, rx: 2.5 }), s('circle', { class: 'y-mercek', cx: 0, cy: 0, r: 2.6 }));
    // Kuşaklar, kişinin yanından (90° aşağı, −90° yukarı) ölçülür; şınavda ve mekikte baş sağdadır (0°), ayak ucunda yüksekteki kamera saymaz.
    const g = tur === 'mekik' ? B.el : B.bacak, u = tur === 'barfiks' ? 89.9 : tur === 'sinav' ? 55 : 45, kusak = [dilim(-90 - u, 90 + u, 'y-alan y-az'), dilim(90 - g, 90 + g), dilim(-90 - g, -90 + g)];
    if (tur === 'teknik') return s('svg', { class: 'ks-yerlesim', viewBox: '0 0 128 94', 'aria-hidden': 'true', focusable: 'false' }, s('path', { class: 'y-serit', d: 'M6 18H122M6 44H122' }), daire(46, 31, 5), cizgi('M58 31H86M80 25l6 6-6 6'), kamera(X, 82, 0)); // koşu yolu üstten; kamera yolun yanında
    if (tur === 'kosu') return s('svg', { class: 'ks-yerlesim', viewBox: '0 0 128 94', 'aria-hidden': 'true', focusable: 'false' }, s('path', { class: 'y-serit', d: 'M40 4V74M88 4V74' }), s('path', { class: 'y-cizgi', d: 'M36 66H92' }), daire(54, 20, 5), daire(74, 32, 5), cizgi('M54 30V42M50 38l4 4 4-4M74 42V54M70 50l4 4 4-4'), kamera(X, 84, 0));
    const k = Math.min(4, n), l = n > 1 ? [...Array.from({ length: k }, (_, j) => j - (k - 1) / 2).map((i) => (tur === 'barfiks' ? kisi(X + i * 29, 30, 0, 0.62) : kisi(X + i * 27, 34, tur === 'mekik' ? -90 : 90, 0.72))), tur === 'mekik' ? kamera(X + 44, 84, -38) : kamera(X, 84, 0)]
      : [s('g', { class: 'y-yon' }, ...kusak, kisi(X, Y, 0, tur === 'barfiks' ? 1.1 : 0.95)), s('g', { class: 'y-canli' }, kamera(X, Y + 42, 0))];
    const kok = s('svg', { class: 'ks-yerlesim', viewBox: '0 0 128 94', 'aria-hidden': 'true', focusable: 'false' }, ...l); if (canli) kok.dataset.tur = tur; return kok;
  }
  /** Kamerayı ölçülen yere taşır. b: C.bakis ölçüsü (yoksa kamera önerilen yerde silik durur); ayna: ekrandaki görüntü aynalı. Kişinin başı çizimde de ekrandaki tarafta durur. */
  function bakisCiz(kap, tur, b, { duzey = '', ayna = false } = {}) {
    let k = kap.querySelector('.ks-yerlesim'); if (k?.dataset.tur !== tur) { const y = yerlesim(tur, 1, true); if (k) k.replaceWith(y); else kap.prepend(y); k = y; } k.dataset.duzey = duzey;
    const sag = b ? b.sag !== ayna : true, asili = tur === 'barfiks', yon = k.querySelector('.y-yon'), kam = k.querySelector('.y-canli'); yon.style.transform = sag || asili ? '' : 'scaleX(-1)';
    // Barfikste kişinin yüzü (sırtı) aşağıdadır, kamera 90 − açı kadar yana kayar; ötekilerde baş ya da ayak ucuna doğru açı kadar.
    const a = !b ? 0 : asili ? (90 - b.aci) * (sag === (b.uc !== 'sirt') ? 1 : -1) : b.aci * (b.uc === 'ayak' ? 1 : -1) * (sag ? 1 : -1); kam.style.transform = `rotate(${a.toFixed(0)}deg)`; return k;
  }

  // ── Örnek gösterim: üç boyutlu örnek insan, GERÇEK sayaç ──
  /** Ana ekrandaki gösterim: kamera figürün çevresinde ağır ağır döner, sayaç onu görünen eklemlerinden sayar. dur() ile durur; hareket azaltmada tek kare. ciz: rehber.js. */
  function ornek({ tuval, sayi, ciz: figurCiz }) {
    const cx = tuval.getContext('2d'), BARAJ = 10, TEKRAR = [1, 1, 1, 1, 0.55, 1, 1, 1, 1, 1, 1, 1, 1], SN = 1.7;
    let raf = 0, bas = null, sayac = null, son = '', flas = 0, onceki = 0, tur = 0;
    const sade = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.hareket === 'reduced';
    const yum = (u) => (u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2);
    const boyut = () => { const d = Math.min(2, devicePixelRatio || 1), w = tuval.clientWidth, h = tuval.clientHeight; if (w < 20) return false; if (tuval.width !== Math.round(w * d) || tuval.height !== Math.round(h * d)) { tuval.width = Math.round(w * d); tuval.height = Math.round(h * d); } return true; };
    const ciz = (p, durum, t) => figurCiz(cx, tuval.width, tuval.height, 'sinav', {}, 9 + 9 * Math.sin(t * 0.32), p, { durum, kusur: '' }, { en: tuval.width / tuval.height, dolu: 0.72, yukseklik: 0.42, uzaklik: 6, sade: true, kay: 0.035 });
    function sifirla() { sayac = null; son = ''; led(sayi, 0); sayi.dataset.gecti = '0'; }
    function kare(ms) {
      raf = 0; if (bas == null) { bas = ms; onceki = 0; } const t = (ms - bas) / 1000, i = Math.floor((t - 1) / SN), u = ((t - 1) / SN) - i, e = i >= 0 && i < TEKRAR.length ? TEKRAR[i] : 0;
      const p = t < 1 ? 0 : e * (u < 0.1 ? 0 : u < 0.48 ? yum((u - 0.1) / 0.38) : u < 0.55 ? 1 : u < 0.93 ? 1 - yum((u - 0.55) / 0.38) : 0);
      if (!boyut()) { raf = requestAnimationFrame(kare); return; }
      const lm = ciz(p, t < flas ? son : p > 0.95 ? 'iyi' : '', t), r = t - onceki > 0.03 || !sayac ? (sayac ||= new C.Sayac('sinav', { en: tuval.width / tuval.height })).kare(lm, t) : null; if (r) onceki = t;
      if (r && r.olay && r.olay !== 'titreme') { flas = t + 0.5; son = r.olay === 'sayildi' ? 'iyi' : 'yok'; led(sayi, r.sayi); sayi.dataset.gecti = r.sayi >= BARAJ ? '1' : '0'; }
      if (t > TEKRAR.length * SN + 3.5) { if (++tur >= 3) return; bas = null; flas = 0; sifirla(); } // üç turdan sonra durur (pil)
      raf = requestAnimationFrame(kare);
    }
    function basla() {
      if (raf) return; tur = 0; flas = 0; sifirla(); if (!boyut()) { requestAnimationFrame(() => { if (!raf && tuval.isConnected && tuval.clientWidth) basla(); }); return; }
      if (sade()) { led(sayi, 7); ciz(0.9, 'iyi', 0); return; }
      bas = null; raf = requestAnimationFrame(kare);
    }
    return { basla, dur() { cancelAnimationFrame(raf); raf = 0; } };
  }

  // ── Örtü: model yalnız sayılacak kişiyi görsün diye ötekilerin başı ve gövdesi kapatılır ──
  const ORTU = '#7f7f7f';
  /** ortulecek: kapatılacak kişilerin noktaları, kalacak: üstüne örtü gelmeyecek kişi. cx yalnız örtüyü taşıyan boş tuvaldir. */
  function ortu(cx, ortulecek, kalacak, { W, H }) {
    const P = (lm, i) => [lm[i].x * W, lm[i].y * H], boy = (lm) => { const o = [11, 12].map((i) => P(lm, i)), k = [23, 24].map((i) => P(lm, i)); return Math.max(Math.hypot((o[0][0] + o[1][0] - k[0][0] - k[1][0]) / 2, (o[0][1] + o[1][1] - k[0][1] - k[1][1]) / 2), 1.4 * Math.hypot(o[0][0] - o[1][0], o[0][1] - o[1][1]), 4); };
    const bas = (lm, r) => { cx.beginPath(); cx.arc(...P(lm, 0), r, 0, 2 * Math.PI); cx.fill(); };
    cx.clearRect(0, 0, W, H); cx.lineCap = cx.lineJoin = 'round'; cx.fillStyle = cx.strokeStyle = ORTU;
    for (const lm of ortulecek) { const b = boy(lm); cx.lineWidth = b * 0.6; cx.beginPath(); [11, 12, 24, 23].forEach((i, n) => cx[n ? 'lineTo' : 'moveTo'](...P(lm, i))); cx.closePath(); cx.fill(); cx.stroke(); cx.beginPath(); cx.moveTo((P(lm, 11)[0] + P(lm, 12)[0]) / 2, (P(lm, 11)[1] + P(lm, 12)[1]) / 2); cx.lineTo(...P(lm, 0)); cx.stroke(); bas(lm, b * 0.5); }
    if (kalacak) { const b = boy(kalacak); cx.save(); cx.globalCompositeOperation = 'destination-out'; cx.lineWidth = b * 0.45; cx.beginPath(); for (const [i, j] of [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]) { cx.moveTo(...P(kalacak, i)); cx.lineTo(...P(kalacak, j)); } cx.stroke(); bas(kalacak, b * 0.35); cx.restore(); }
  }

  window.SayimCizim = { SVG, s, simge, led, isiklar, tempoCizgisi, gelisimCizgisi, figurSvg, iskelet, gosterge, etiket, cerceve, yerlesim, bakisCiz, ornek, ortu, ORTU, YOK, RENK };
})();
