// Analiz ve Raporlar testi (T6, sürüm 44): grafiklerin içindeki yazılar telefonda (360 ve 390 px) en az 12 px, grafikten
// taşmıyor ve birbirinin üstüne binmiyor; paylaşılan raporda Değerlendirme kartı (oturum geneli hata, gözlem, tetik
// zamanlaması, sıradaki alıştırma, ölçüm notları); bulgu yoksa kart yok; ekrandaki gözlem kartları eskisi gibi.
'use strict';
const { serve, check, section, finish, openApp, tarayici, sleep } = require('./ortak');
const PORT = 8798;

// 8 gün, günde bir oturum; her oturumda 10 atış, hatalar saat 7 yönünde, son atışlarda titreme artıyor
function veri() {
  const H = window.__hisar, TRN = 161, A = 210 * Math.PI / 180;
  const iz = (t0, t1) => { const a = new Float32Array(TRN * 2); for (let g = 0; g < TRN; g++) { const t = -1000 + g * 10, u = t <= t0 ? 0 : t >= t1 ? 1 : (t - t0) / (t1 - t0); a[g * 2] = Math.sin(A) * 0.2 * u; a[g * 2 + 1] = Math.cos(A) * 0.2 * u; } return H.encTrace(a); };
  const pr = [[-60, -10], [-150, -10], [-450, -10], null, [-60, -10], [-150, -10], [-60, -10], [-150, -10], [-450, -10], [-60, -10]];
  for (let k = 0; k < 8; k++) {
    const ss = { id: 'r' + k, v: 2, tv: 2, drill: 'serbest', date: Date.now() - (8 - k) * 864e5, dur: 95, src: 'sensor', mode: 'kuru', weapon: 'pistol', weaponName: '', hand: 'R', handMode: 'normal', diff: 'normal', dist: 25, notes: '', extra: {}, shots: [] };
    pr.forEach((p, i) => { const q = { n: i + 1, at: i * 4000, sc: Math.min(99, 45 + i * 5 + k * 2), tr: 0.2 - i * 0.015 + k * 0.01, ho: 0.03 + i * 0.01 + k * 0.005, hx: 0.02, hy: 0.02, dx: -0.1 + (i % 3) * 0.02, dy: -0.173 + (i % 2) * 0.03, wv: 0.005, dr: 0, rv: 0.1, h: 7, ca: 0, po: 0.05, x: {}, nt: 3000 + i * 500 };
      if (p) q.tz = iz(p[0], p[1]); q.c = H.diagnose(q, ss); ss.shots.push(q); });
    H.sessions.push(ss);
  }
}
// görünen her SVG yazısının ekrandaki boyutu, grafiğin dışına taşması ve aynı grafikteki yazılarla çakışması
const olc = () => { const o = [], tasan = [], cakisan = [];
  const svgs = [...document.querySelectorAll('svg')].filter(s => !s.ownerSVGElement && s.querySelector('text') && s.getBoundingClientRect().width > 120);
  for (const sv of svgs) { const host = (sv.closest('[id]') || {}).id || '?', sr = sv.getBoundingClientRect(), kutu = [];
    for (const t of sv.querySelectorAll('text')) { const r = t.getBoundingClientRect(); if (!r.width) continue;
      const m = t.getScreenCTM(), px = parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.a, m.b);
      o.push({ yer: host, px: +px.toFixed(1), t: t.textContent });
      if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) tasan.push(host + ' "' + t.textContent + '"');
      for (const [b, bt] of kutu) { const x = Math.min(r.right, b.right) - Math.max(r.left, b.left), y = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
        if (x > 1 && y > 3) cakisan.push(`${host} "${bt}" / "${t.textContent}"`); }
      kutu.push([r, t.textContent]); } }
  return { o, tasan, cakisan }; };

(async () => {
  const srv = await serve(PORT); const browser = await tarayici.launch();
  for (const w of [360, 390]) {
    section(`Grafik yazıları (${w} px telefon)`);
    const { ctx, page, errs } = await openApp(browser, { port: PORT, viewport: { width: w, height: 800 } });
    await page.evaluate(veri);
    await page.evaluate(() => window.__hisar.showView('gecmis')); await sleep(600);
    const an = await page.evaluate(olc);
    await page.evaluate(() => { const H = window.__hisar; H.openReview(H.sessions[H.sessions.length - 1]); H.setSub('grafik'); }); await sleep(500);
    const gr = await page.evaluate(olc);
    await page.evaluate(() => window.__hisar.setSub('iz')); await sleep(400);
    const iz = await page.evaluate(olc);
    const yer = a => [...new Set(a.o.map(x => x.yer))];
    const enk = a => a.o.length ? Math.min(...a.o.map(x => x.px)) : 0, kucuk = a => a.o.filter(x => x.px < 12).slice(0, 4);
    check(['anTrend', 'anFaults', 'anGroup'].every(id => yer(an).includes(id)), 'Analiz: gelişim, hata haritası ve atış grubu grafikleri ölçüldü', yer(an));
    check(enk(an) >= 12, `Analiz grafiklerinde en küçük yazı ${enk(an)} px (en az 12)`, kucuk(an));
    check(['scoreChart', 'barChart', 'grafikZaman'].every(id => yer(gr).includes(id)), 'Oturum › Grafik: skor, tetik/nişan ve zamanlama grafikleri ölçüldü', yer(gr));
    check(enk(gr) >= 12, `Oturum grafiklerinde en küçük yazı ${enk(gr)} px (en az 12)`, kucuk(gr));
    check(yer(iz).includes('izZaman') && enk(iz) >= 12, `İz görünümünde zamanlama yazıları en az 12 px (${enk(iz)})`, kucuk(iz));
    const tasan = [...an.tasan, ...gr.tasan, ...iz.tasan], cak = [...an.cakisan, ...gr.cakisan, ...iz.cakisan];
    check(!tasan.length, 'Hiçbir grafik yazısı grafiğin dışına taşmıyor', tasan.slice(0, 5));
    check(!cak.length, 'Aynı grafikteki yazılar üst üste binmiyor', cak.slice(0, 5));
    check(!errs.length, 'Sayfa hatası yok', errs);
    await ctx.close();
  }

  section('Paylaşılan rapor: Değerlendirme kartı');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT });
    await page.evaluate(veri);
    const r = await page.evaluate(async () => { const H = window.__hisar, s = H.sessions[H.sessions.length - 1];
      const dg = H.raporDegerlendirme(s), c = await H.buildReport(s);
      // aynı oturum, bulgusuz: tek iyi atış (oturum geneli hata ve gözlem için en az 6 atış gerekir, neden yok)
      const temiz = Object.assign({}, s, { id: 'temiz', shots: [Object.assign({}, s.shots[0], { sc: 96, c: [] })] });
      const dg0 = H.raporDegerlendirme(temiz), c0 = await H.buildReport(temiz);
      // ölçüm notu olan oturum
      const notlu = Object.assign({}, s, { id: 'notlu', yonSupheli: 1 }), dgN = H.raporDegerlendirme(notlu), cN = await H.buildReport(notlu);
      // Kart yüksekliği bulgu sayısıyla büyür; rapor görseli piksel olarak boş değil (kartın bulunduğu bölge)
      const x = c.getContext('2d'), px = x.getImageData(80, 700, 900, 300).data; let farkli = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 300) farkli++;
      return { t: dg.map(d => d.t), b: dg.map(d => d.b), m: dg.map(d => d.m), zaman: dg.find(d => d.t === 'zaman'), h: c.height, h0: c0.height, t0: dg0.map(d => d.t), tN: dgN.map(d => d.t), hN: cN.height, mN: (dgN.find(d => d.t === 'olcum') || {}).m, farkli,
        ekranSis: H.sistematik(s), ekranGoz: H.oturumGozlem(s).map(g => g.t) }; });
    check(r.t[0] === 'sis' && /^Oturum geneli: Tetiğe ani basma$/.test(r.b[0]) && /saat 7 yönüne/.test(r.m[0]), 'İlk sırada oturum geneli hata: neden ve saat yönü (ekrandaki incelemeyle aynı)', { b: r.b[0], m: r.m[0], ekran: r.ekranSis });
    check(r.t.includes('gozlem') && r.b.includes('Yorulma') && r.ekranGoz.includes('yorulma'), 'Oturum gözlemi (yorulma) raporda da var', r.b);
    check(r.zaman && r.zaman.z.n === 5 && r.zaman.z.say.ani === 2 && /son anda ani/i.test(r.zaman.m), 'Tetik hatalarının zamanı: sayılar ve ne yapılacağı', r.zaman && r.zaman.z);
    check(r.t.includes('oneri') && /^Sıradaki alıştırma: /.test(r.b[r.t.indexOf('oneri')]) && /Tetiğe ani basma/.test(r.m[r.t.indexOf('oneri')]), 'Sıradaki alıştırma oturumun hatasına göre öneriliyor', r.b[r.t.indexOf('oneri')]);
    check(!r.t0.length && r.h > r.h0 + 300, `Bulgu yoksa kart yok; bulgulu raporda kart için yer açılıyor (${r.h0} → ${r.h} px)`, { t0: r.t0 });
    check(r.tN[r.tN.length - 1] === 'olcum' && /Yön testini yap/.test(r.mN) && r.hN > r.h, 'Ölçüm notları kartın sonunda', { t: r.tN, m: r.mN });
    check(r.farkli > 2000, 'Kartın bölgesinde yazı çizilmiş', r.farkli);
    check(!errs.length, 'Sayfa hatası yok', errs);
    await ctx.close();
  }

  section('Ekrandaki oturum incelemesi değişmedi');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT });
    await page.evaluate(veri);
    const k = await page.evaluate(() => { const H = window.__hisar, s = H.sessions[H.sessions.length - 1], d = document.createElement('div');
      d.innerHTML = H.hedefMetin(s, s.shots.filter(q => q.sc != null), s.shots[s.shots.length - 1], false, true, false);
      const gz = [...d.querySelectorAll('.hd-kart.gozlem')].map(e => ({ b: e.querySelector('b').textContent, buton: e.tagName === 'BUTTON', cause: e.dataset.cause }));
      return { gz }; });
    check(k.gz.length === 1 && k.gz[0].b === 'Yorulma' && k.gz[0].buton && k.gz[0].cause === 'dikey_kayma', 'Yorulma kartı eskisi gibi: dokununca "nasıl düzeltilir" açılıyor', k.gz);
    check(!errs.length, 'Sayfa hatası yok', errs);
    await ctx.close();
  }
  await browser.close(); srv.close(); process.exit(finish('rapor_testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
