/*
 * Kişi sonuç kartı ve tekrar izleme.
 *
 * Hakem her tekrarı görebilir: sayaç o tekrarı neden saymadı, hangi ölçü eksik kaldı. İzlenen şey video DEĞİLDİR; yalnız o anki eklem
 * konumlarıdır (bellekte, sayfa kapanınca silinir). Son söz hakemindir: sayılmayanı sayabilir, sayılanı düşebilir, sayıyı düzeltebilir.
 */
(function () {
  'use strict';
  const C = window.SayimCekirdek, Z = window.SayimCizim;
  const KAYIT_NOKTA = [0, 9, 10, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  const el = (ad, metin, sinif) => { const e = document.createElement(ad); if (metin != null) e.textContent = metin; if (sinif) e.className = sinif; return e; };
  const dakika = (sn) => `${Math.floor(sn / 60)}:${String(Math.max(0, Math.floor(sn % 60))).padStart(2, '0')}`;
  const TEKRAR = ['sayildi', ...Z.YOK];
  const tr = (n) => String(n).replace('.', ',');

  /** Eklem kaydı satırı → 33 nokta (yazılmayanlar görünmez). */
  function coz(r) {
    if (!r || r.length < 4) return null;
    const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
    KAYIT_NOKTA.forEach((n, i) => { lm[n] = { x: r[1 + i * 3] / 1e4, y: r[2 + i * 3] / 1e4, visibility: r[3 + i * 3] / 100 }; }); return lm;
  }

  /** Tekrarın en uç anı: şınavda en alt, mekikte ve barfikste en üst. kare: [[t, lm]] → sıra. */
  function ucAn(kare, tur) {
    const deger = (lm) => { const i = (lm[13].visibility ?? 0) >= (lm[14].visibility ?? 0) ? 0 : 1; return tur === 'sinav' ? lm[11 + i].y : tur === 'mekik' ? -lm[11 + i].y : -(lm[0].y); };
    let en = 0; kare.forEach(([, lm], i) => { if (deger(lm) > deger(kare[en][1])) en = i; }); return en;
  }
  /** Kişi karnesinde çizilecek anlar: her tür hatadan ve sayılmama nedeninden birer örnek, en çok n. Döner: [{ t, lm, en, kusur, ad }]. */
  function anlar(sonuc, tur, n = 3) {
    const l = [], var_ = new Set(), O = sonuc.ozet.olaylar.filter((x) => x.kusur || ['yarim', 'acilmadi'].includes(x.tur)), sira = [...O.filter((x) => x.kusur), ...O.filter((x) => !x.kusur)];
    for (const o of sira) {
      const im = o.kusur || o.tur; if (l.length >= n || var_.has(im)) continue; const son = o.t + 0.1, bas = o.t - (o.sure || 1.8), kare = (sonuc.kayit || []).filter((r) => r[0] / 1000 >= bas && r[0] / 1000 <= son && r.length > 3).map((r) => [r[0] / 1000, coz(r)]); if (kare.length < 3) continue;
      var_.add(im); const [, lm] = o.tur === 'acilmadi' ? kare[kare.length - 1] : kare[ucAn(kare, tur)]; l.push({ t: o.t, lm, en: sonuc.en, kusur: o.kusur || '', ad: C.aciklama(o, tur).kisa });
    }
    return l.sort((a, b) => a.t - b.t);
  }

  // ── İzleme penceresi ──
  const D = document.querySelector('[data-ks-izle]'), $ = (a) => D.querySelector(`[data-ks-izle-${a}]`);
  const tuval = $('tuval'), cx = tuval.getContext('2d');
  let durum = null, raf = 0;
  /** Tam tekrar için gereken yeri çizer: şınavda omuzun ineceği yükseklik, mekikte gövde açısı, barfikste bar. */
  function hedefCiz(tur, ilk, P, k) {
    const s = (ilk[13]?.visibility ?? 0) >= (ilk[14]?.visibility ?? 0) ? 0 : 1, om = P(ilk[11 + s]), bl = P(ilk[15 + s]), ka = P(ilk[23 + s]);
    cx.save(); cx.strokeStyle = '#ffb11a'; cx.lineWidth = Math.max(2, k * 0.4); cx.setLineDash([k * 1.4, k * 1.2]); cx.beginPath();
    if (tur === 'sinav') { const y = om[1] + C.ESIK.sinav.inisTam * (bl[1] - om[1]); cx.moveTo(om[0] - k * 14, y); cx.lineTo(om[0] + k * 14, y); } else if (tur === 'mekik') {
      const L = Math.hypot(om[0] - ka[0], om[1] - ka[1]) * 1.15, yon = om[0] < ka[0] ? -1 : 1, a = Math.atan2(ka[1] - om[1], Math.abs(om[0] - ka[0])) + C.ESIK.mekik.sayilir * Math.PI / 180;
      cx.moveTo(ka[0], ka[1]); cx.lineTo(ka[0] + yon * L * Math.cos(a), ka[1] - L * Math.sin(a));
    } else { cx.moveTo(bl[0] - k * 14, bl[1]); cx.lineTo(bl[0] + k * 14, bl[1]); }
    cx.stroke(); cx.restore();
  }
  function oynat() {
    cancelAnimationFrame(raf); const o = durum.liste[durum.i], s = durum.sonuc, tur = durum.tur, son = o.t + 0.35, bas = o.t - (o.sure || 1.8) - 0.35;
    const kare = s.kayit.filter((r) => r[0] / 1000 >= bas && r[0] / 1000 <= son && r.length > 3).map((r) => [r[0] / 1000, coz(r)]);
    const W = tuval.width = Math.round(tuval.clientWidth * Math.min(2, devicePixelRatio || 1)) || 640, H = tuval.height = Math.round(W * 0.625); cx.clearRect(0, 0, W, H);
    if (kare.length < 2) { cx.fillStyle = '#a1a1a8'; cx.font = `500 ${Math.round(W / 24)}px -apple-system, system-ui, sans-serif`; cx.textAlign = 'center'; cx.fillText('Bu tekrarda kişi görünmediği için kayıt yok.', W / 2, H / 2); return; }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [, lm] of kare) for (const p of lm) if (p.visibility >= 0.3) { x0 = Math.min(x0, p.x * s.en); x1 = Math.max(x1, p.x * s.en); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const olc = Math.min(W * 0.84 / Math.max(0.05, x1 - x0), H * 0.76 / Math.max(0.05, y1 - y0)), ox = W / 2 - (x0 + x1) / 2 * olc, oy = H / 2 - (y0 + y1) / 2 * olc, k = Math.max(5, W / 90);
    const P = (p) => [ox + p.x * s.en * olc, oy + p.y * olc], ekran = (lm) => lm.map((p) => { const [a, b] = P(p); return { x: a / W, y: b / H, visibility: p.visibility }; });
    const en = ucAn(kare, tur);
    const tam = o.tur === 'sayildi', ciz = (i) => {
      cx.clearRect(0, 0, W, H); hedefCiz(tur, kare[0][1], P, k); cx.globalAlpha = 0.25; Z.iskelet(cx, ekran(kare[en][1]), { W, H, tur, k }); cx.globalAlpha = 1;
      Z.iskelet(cx, ekran(kare[i][1]), { W, H, tur, k, kusur: o.kusur, durum: i >= en - 2 && i <= en + 2 ? (tam ? (o.kusur ? 'kusur' : 'iyi') : 'yok') : '' });
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.hareket === 'reduced') { ciz(en); return; }
    let t0 = null; const uz = kare[kare.length - 1][0] - kare[0][0];
    const adim = (ms) => { if (!D.open) return; t0 = t0 ?? ms; const t = ((ms - t0) / 1000) % (uz + 0.8); let i = kare.findIndex((q) => q[0] - kare[0][0] >= t); if (i < 0) i = kare.length - 1; ciz(i); raf = requestAnimationFrame(adim); };
    raf = requestAnimationFrame(adim);
  }
  function goster() {
    const o = durum.liste[durum.i], a = C.aciklama(o, durum.tur), sayilir = durum.sayilirMi(o);
    $('baslik').textContent = `${durum.i + 1}. tekrar, ${dakika(o.t)}`; $('neden').textContent = a.neden;
    $('olcut').replaceChildren(...a.olcutler.flatMap((m) => { const d = el('dd', m.olculen); d.dataset.tamam = m.tamam ? '1' : '0'; d.append(el('small', 'gereken: ' + m.gereken)); return [el('dt', m.ad), d]; }));
    $('onceki').disabled = durum.i === 0; $('sonraki').disabled = durum.i === durum.liste.length - 1;
    const k = $('karar'); k.hidden = !durum.karar; k.textContent = sayilir ? 'Bu tekrarı sayma' : 'Bu tekrarı say'; oynat();
  }
  $('onceki').addEventListener('click', () => { durum.i--; goster(); });
  $('sonraki').addEventListener('click', () => { durum.i++; goster(); });
  $('karar').addEventListener('click', () => { durum.karar(durum.liste[durum.i]); D.close(); });
  D.addEventListener('close', () => { cancelAnimationFrame(raf); const g = durum?.geri; durum = null; g?.isConnected && g.focus({ preventScroll: true }); });
  /** sonuc: { ozet, kayit, en }; olay: ilk açılacak; karar: hakem değiştirince çağrılır (yoksa yalnız izlenir). */
  function izle({ sonuc, tur, olay, sayilirMi, karar = null, geri = null }) {
    const liste = sonuc.ozet.olaylar.filter((o) => TEKRAR.includes(o.tur)); if (!liste.length) return;
    durum = { sonuc, tur, liste, i: Math.max(0, liste.indexOf(olay)), sayilirMi, karar, geri }; D.showModal(); goster();
  }

  // ── Kişi kartı ──
  /**
   * o: { sonuc: { sayi, ozet, kayit, en, gecen }, tur, no, ad, alt, baraj, yargi: (deger) => { durum, etiket, metin }, duzelt, degisti }
   * duzelt: hakem kararı ve düzeltmesi açık. degisti(deger, duzeltildi) her değişiklikte çağrılır.
   */
  function kart(o) {
    const { sonuc, tur } = o, oz = sonuc.ozet, birim = C.BIRIM[tur], k = el('article', null, 'ks-kisi-kart'), karar = (sonuc.karar ||= new Map()); sonuc.ek ||= 0; // hakemin düzeltmesi sonuçla birlikte durur (kart yeniden çizilince kaybolmaz)
    k.dataset.ksKisiSonuc = String(o.sira ?? 1);
    const say = (x) => karar.has(x) ? karar.get(x) : x.tur === 'sayildi';
    const deger = () => Math.max(0, oz.olaylar.reduce((t, x) => t + (TEKRAR.includes(x.tur) && say(x) ? 1 : 0), 0) + sonuc.ek);
    if (o.ad || o.no != null) { const h = el('header'); if (o.no != null) h.append(el('span', String(o.no), 'ks-no')); const b = el('div'), ad = el('h3', o.ad || `${o.no}. sıra`); b.append(ad); if (o.alt) b.append(el('small', o.alt)); h.append(b); k.append(h); }
    const cam = el('div', null, 'ks-cam'), s = el('p', null, 'ks-k-sonuc'), sayi = el('strong'), rozet = el('em', null, 'ks-rozet'), metin = el('p', null, 'ks-kucuk'), cet = el('div', null, 'ks-k-isik');
    sayi.dataset.ksSonucSayi = ''; cam.append(sayi, cet); s.append(el('span', birim), rozet); k.append(cam, s, metin);
    Z.isiklar(cet, oz.olaylar, { baraj: o.baraj ?? null });
    const liste = el('ul', null, 'ks-yok-liste'), dikkat = oz.olaylar.filter((x) => Z.YOK.includes(x.tur) || x.sinirda || x.kusur);
    // Aynı nedenle sayılmayan ya da aynı duruş hatası olan üç ve daha çok tekrar varsa hakem hepsine birlikte karar verebilir.
    const nedenler = new Map(), toplu = el('div', null, 'ks-toplu'); if (o.duzelt) for (const x of dikkat) if (x.kusur || (Z.YOK.includes(x.tur) && x.tur !== 'iptal')) { const a = C.aciklama(x, tur).kisa; nedenler.set(a, [...(nedenler.get(a) || []), x]); }
    for (const [a, l] of nedenler) if (l.length > 2) { const r = el('p', `${a}, ${l.length} tekrar`), b = el('button'); b.type = 'button'; b._l = l; const hedef = l[0].tur !== 'sayildi'; b._tamam = () => l.every((x) => say(x) === hedef); b.addEventListener('click', () => { const v = !b._tamam(); for (const x of l) if (v) karar.set(x, hedef); else karar.delete(x); yaz(); }); r.append(b); toplu.append(r); }
    const ayar = el('div', null, 'ks-adim'), eksi = el('button', '−'), arti = el('button', '+'), durumP = el('p', null, 'ks-kucuk');
    function yaz() {
      const d = deger(), y = o.yargi ? o.yargi(d) : null; Z.led(sayi, d); cam.dataset.gecti = o.baraj && d >= o.baraj ? '1' : '0';
      rozet.hidden = !y; if (y) { rozet.dataset.durum = y.durum; rozet.textContent = y.etiket; } metin.textContent = y ? y.metin : ''; metin.hidden = !metin.textContent;
      durumP.textContent = d === oz.sayi ? 'Kameranın sayısı' : `Hakem düzeltti (kamera ${oz.sayi})`; eksi.disabled = d === 0;
      for (const b of toplu.querySelectorAll('button')) b.textContent = b._tamam() ? 'Geri al' : b._l[0].tur === 'sayildi' ? 'Hepsini düş' : 'Hepsini say';
      for (const li of liste.children) { const v = say(li._o), e = li.querySelector('em'); e.dataset.karar = v ? 'say' : 'yok'; e.textContent = v === (li._o.tur === 'sayildi') ? (v ? 'Sayıldı' : 'Sayılmadı') : v ? 'Hakem saydı' : 'Hakem düştü'; }
      o.degisti?.(d, d !== oz.sayi);
    }
    const izleAc = (x, geri) => izle({ sonuc, tur, olay: x, sayilirMi: say, geri, karar: o.duzelt ? (y) => { karar.set(y, !say(y)); yaz(); } : null });
    dikkat.slice(0, 40).forEach((x) => {
      const li = el('li'), b = el('button'); b.type = 'button'; li._o = x; b.append(el('time', dakika(x.t)), el('span', C.aciklama(x, tur).kisa), el('em'), Z.simge('izle')); b.addEventListener('click', () => izleAc(x, b)); li.append(b); liste.append(li);
    });
    // Çoğu tekrarda kollar açılmamış görünüyorsa başlangıç konumu yanlış ölçülmüş olabilir: hakem uyarılır, sayı kendiliğinden değişmez.
    if (oz.acilmadi > 3 && oz.acilmadi > oz.sayi) k.append(el('p', tur === 'mekik' ? 'Kamera çoğu tekrarda sırtın yere inmediğini gördü. Başlangıç konumu yanlış ölçülmüş olabilir; birkaçını izleyip karar verin.' : 'Kamera çoğu tekrarda kolların tam açılmadığını gördü. Başlangıç konumu yanlış ölçülmüş olabilir; birkaçını izleyip karar verin.', 'ks-dikkat'));
    if (oz.kurulus?.hata) k.append(el('p', `${C.KURULUS[oz.kurulus.hata].ad}: aralık ${C.kurulusMetni(oz.kurulus)}, ${C.kurulusSinir(tur, oz.kurulus.hata)}. Sayı bundan etkilenmez.`, 'ks-dikkat'));
    if (toplu.children.length) k.append(toplu);
    if (dikkat.length > 3) { const d = el('details', null, 'ks-ayrinti'), adet = (f) => dikkat.filter(f).length, az = adet((x) => x.az), yok = adet((x) => Z.YOK.includes(x.tur)) - az, sinir = adet((x) => x.sinirda && !Z.YOK.includes(x.tur)), kusur = dikkat.length - yok - az - sinir;
      d.append(el('summary', `Bakılacak tekrarlar: ${[az && `${az} az farkla sayılmadı`, yok && `${yok} sayılmadı`, sinir && `${sinir} sınırda`, kusur && `${kusur} duruş uyarısı`].filter(Boolean).join(', ')}`), liste); k.append(d); } else if (dikkat.length) k.append(liste); else if (oz.sayi && sonuc.kayit?.length) { const b = el('button', 'Tekrarları izle', 'ks-metin'); b.type = 'button'; b.addEventListener('click', () => izleAc(oz.olaylar.find((x) => x.tur === 'sayildi'), b)); k.append(b); }
    if (o.duzelt) {
      for (const [b, n, a] of [[eksi, -1, 'Bir azalt'], [arti, 1, 'Bir artır']]) { b.type = 'button'; b.setAttribute('aria-label', a); b.addEventListener('click', () => { if (deger() + n < 0) return; sonuc.ek += n; yaz(); }); }
      durumP.setAttribute('role', 'status'); ayar.append(eksi, durumP, arti); k.append(ayar);
    }
    k.append(ayrinti(oz, tur, sonuc.gecen)); yaz(); return k;
  }
  function ayrinti(oz, tur, gecen) {
    const d = el('details', null, 'ks-ayrinti'), dl = el('dl'); dl.dataset.ksSonucAyrinti = '';
    const satir = (a, v) => dl.append(el('dt', a), el('dd', String(v))), tp = C.tempo(oz.olaylar, gecen);
    satir('Sayılan tekrar', oz.sayi);
    satir({ sinav: 'Tam inmediği için sayılmayan', mekik: 'Tam kalkmadığı için sayılmayan', barfiks: 'Çene barı geçmediği için sayılmayan' }[tur], oz.yarim);
    satir(tur === 'mekik' ? 'Yere tam yatmadığı için sayılmayan' : 'Kollar tam açılmadığı için sayılmayan', oz.acilmadi);
    if (oz.bitmedi) satir('Süre bitince yarıda kaldığı için sayılmayan', oz.bitmedi);
    if (oz.sinirda) satir('Sınırda (sayıldı)', oz.sinirda);
    if (oz.gecersiz) satir('Duruşu uygun olmadığı için sayılmayan', oz.gecersiz);
    if (oz.iptal) satir('Görüntüden çıktığı için sayılmayan', oz.iptal);
    for (const [k2, n] of Object.entries(oz.kusurlar)) if (n) satir(`${C.KUSUR[k2].ad} (sayıldı)`, n);
    if (oz.kurulus) satir('El aralığı', C.kurulusMetni(oz.kurulus));
    if (tp) { satir('Bir tekrarın ortalama süresi', `${tr(tp.ortSure)} sn`); satir('İlk yarı, son yarı', `${tp.ilkYari}, ${tp.sonYari}`); }
    satir('Geçen süre', dakika(Math.round(gecen)));
    if (Math.round(oz.kayipSure || 0)) satir('Görünmediği süre', `${Math.round(oz.kayipSure)} sn`);
    const cz = Z.tempoCizgisi(oz.olaylar, gecen); d.append(el('summary', 'Ayrıntı'), ...(cz ? [cz] : []), dl); return d;
  }

  /** "Kamera neye bakar": o hareketin sayılma ölçütleri ve hakeme gösterilen hatalar. Kapalı açılır. */
  function kural(tur) {
    const teknik = tur === 'teknik', k = teknik ? window.SayimTeknik.kurallar() : C.kurallar(tur), d = el('details', null, 'ks-ayrinti ks-kural'), bolum = (baslik, l) => { const dl = el('dl'); for (const [a, m] of l) dl.append(el('dt', a), el('dd', m)); return [el('h4', baslik), dl]; };
    d.dataset.ksKural = tur; d.append(el('summary', 'Kamera neye bakar'));
    // Üç boyutlu örnek bölüm ilk açılınca kurulur.
    d.addEventListener('toggle', () => { const r = d.open && !d.querySelector('.ks-rehber') && window.SayimRehber?.kur(tur); if (r) d.firstChild.after(r); }); d.append(...bolum(teknik ? 'Ölçülenler' : tur === 'kosu' ? 'Geçişin yazılması için' : 'Tekrarın sayılması için', k.say), ...bolum(teknik ? 'Hata sayılanlar' : tur === 'kosu' ? 'Hakeme gösterilir' : 'Sayılır ama hakeme gösterilir', k.uyar)); return d;
  }

  window.SayimKart = { kart, kural, izle, anlar, el, dakika, KAYIT_NOKTA };
})();
