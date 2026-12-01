// HİSAR TETİK sürüm 45: "Silahın duruşu" kartı (Analiz ekranında ve oturum sonunda).
// Atış anındaki yana yatma (ca), namlunun aşağı-yukarı (dy) ve sağa-sola (dx) hareketi doğru yönde, doğru renkte ve
// doğru cümleyle söyleniyor mu; çizim doğru yöne dönüyor mu; iki temada ve 320 px telefonda taşma var mı.
// Çalıştırma: node tetik/test/durus_testi.js
'use strict';
const { chromium } = require('playwright');
const { serve, check, section, finish, sleep, openApp } = require('./ortak');
const PORT = 8794;

// Örnek oturumun atışları bu değerlerin çevresine (küçük sapmayla) yerleştirilir.
const SEN = {
  sola_asagi: { ca: -3.4, dy: -0.17, dx: 0.01 },
  saga: { ca: 0.6, dy: 0.01, dx: 0.09 },
  saga_yatik_yukari: { ca: 2.9, dy: 0.15, dx: -0.01 },
  duz: { ca: 0.3, dy: -0.01, dx: 0.01 },
  daginik: { ca: 0.2, dy: 0, dx: 0, yay: 0.5 },
};

async function kur(page, d) {
  await page.evaluate(d => { const s = window.__hisar.sessions.find(x => x.sample); let k = 1, i = 0;
    for (const q of s.shots) { k = (k * 9301 + 49297) % 233280; const r = k / 233280 - 0.5, z = i++ % 2 ? 1 : -1;
      q.ca = d.ca + r * 1.2; q.dy = d.dy + r * 0.06 + (d.yay ? z * d.yay : 0); q.dx = d.dx - r * 0.05; } }, d);
  await page.click('.nav button[data-view="merkez"]'); await sleep(150);
  await page.click('.nav button[data-view="gecmis"]'); await sleep(400);
  return page.evaluate(() => { const k = document.getElementById('anDurus'); if (!k) return null;
    const p = t => { const e = k.querySelector(`[data-durus="${t}"]`); const g = e.querySelector('svg > g[transform]');
      return { s: e.className.replace('durus-p', '').trim(), b: e.querySelector('b').textContent, d: (e.querySelector('.d-d') || {}).textContent || '',
        aci: g ? +((g.getAttribute('transform').match(/rotate\((-?[\d.]+)/) || [])[1]) : null, nokta: e.querySelectorAll('svg circle[r="1.5"]').length }; };
    return { cumle: k.querySelector('.an-s').textContent, arka: p('arka'), yan: p('yan'), ust: p('ust'),
      tasma: [...k.querySelectorAll('.durus-p')].some(e => e.scrollWidth > e.clientWidth + 1) }; });
}

(async () => {
  const srv = await serve(PORT);
  const browser = await chromium.launch();
  const { ctx, page, errs } = await openApp(browser, { port: PORT });

  section('Analiz: Silahın duruşu kartı en üstte');
  const ilk = await page.evaluate(() => { document.querySelector('.nav button[data-view="gecmis"]').click(); return true; });
  await sleep(400);
  const sira = await page.evaluate(() => Array.from(document.querySelectorAll('#anCards > .card')).map(c => c.id));
  check(ilk && sira[0] === 'anDurus', 'Kart Analiz ekranının en üstünde', sira);

  section('Sola yatık, namlu aşağı');
  let r = await kur(page, SEN.sola_asagi);
  check(r.arka.s === 'd-kotu' && r.arka.b === 'Sola yatık' && /^3,\d°$/.test(r.arka.d), 'Arkadan: kırmızı, "Sola yatık 3,x°"', r.arka);
  check(r.yan.s === 'd-kotu' && r.yan.b === 'Namlu aşağı' && /25 m'de \d/.test(r.yan.d), 'Yandan: kırmızı, "Namlu aşağı", 25 m\'de kaç cm', r.yan);
  check(r.ust.s === 'd-iyi' && r.ust.b === 'Düz kaldı', 'Üstten: yeşil, "Düz kaldı"', r.ust);
  check(r.arka.aci < 0 && r.yan.aci > 0, 'Çizim: arkadan sola döner (eksi), yandan namlu aşağı döner (artı)', { arka: r.arka.aci, yan: r.yan.aci });
  check(/namlu aşağı düşüyor/.test(r.cumle) && /Ayrıca silahı sola yatırıyorsun/.test(r.cumle), 'Cümle iki hatayı da söylüyor', r.cumle);
  check(r.arka.nokta >= 5, 'Kadranda tek tek atışların noktaları var', r.arka.nokta);

  section('Namlu sağa');
  r = await kur(page, SEN.saga);
  check(r.ust.s === 'd-uyari' && r.ust.b === 'Namlu sağa' && r.ust.aci > 0, 'Üstten: sarı, "Namlu sağa", çizim sağa döner', r.ust);
  check(r.arka.s === 'd-iyi' && r.yan.s === 'd-iyi', 'Arkadan ve yandan yeşil', { a: r.arka, y: r.yan });
  check(/namlu sağa kayıyor/.test(r.cumle) && !/Ayrıca/.test(r.cumle), 'Cümle yalnız sağa kaymayı söylüyor', r.cumle);

  section('Sağa yatık, namlu yukarı');
  r = await kur(page, SEN.saga_yatik_yukari);
  check(r.arka.b === 'Sağa yatık' && r.arka.aci > 0, 'Arkadan: "Sağa yatık", çizim sağa döner', r.arka);
  check(r.yan.b === 'Namlu yukarı' && r.yan.aci < 0, 'Yandan: "Namlu yukarı", namlu yukarı döner', r.yan);

  section('Düz ve dağınık');
  r = await kur(page, SEN.duz);
  check(['arka', 'yan', 'ust'].every(k => r[k].s === 'd-iyi') && /silah düz kaldı/.test(r.cumle), 'Hata yoksa üçü yeşil, "silah düz kaldı"', r);
  r = await kur(page, SEN.daginik);
  check(r.yan.s === 'd-uyari' && r.yan.b === 'Her atışta başka yöne' && /her atışta başka yöne/.test(r.cumle), 'Ortalama düz ama atışlar büyük: "Her atışta başka yöne"', { yan: r.yan, c: r.cumle });

  section('Oturum sonu ekranı');
  await kur(page, SEN.sola_asagi);
  await page.click('#sessList [data-id]'); await sleep(700);
  const oz = await page.evaluate(() => { const k = document.getElementById('ozDurus'); return k ? { c: k.querySelector('.an-s').textContent, b: [...k.querySelectorAll('.durus-p b')].map(x => x.textContent) } : null; });
  check(oz && oz.b.join('/') === 'Sola yatık/Namlu aşağı/Düz kaldı', 'Oturum bitince sonuç kutusunun altında aynı kart', oz);
  const inf = await page.evaluate(() => { const b = document.querySelector('#ozDurus [data-info]'); if (!b) return null; b.click(); const sh = document.querySelector('.sheet'); return sh ? sh.textContent : ''; });
  check(inf && /Arkadan/.test(inf) && /büyütülür/.test(inf), 'Bilgi düğmesi açıklamayı açıyor', inf && inf.slice(0, 80));
  await ctx.close();

  section('İki tema ve 320 px telefon');
  for (const [tema, w] of [['koyu', 390], ['acik', 390], ['koyu', 320], ['acik', 320]]) {
    const o = await openApp(browser, { port: PORT, viewport: { width: w, height: 760 }, storage: { 'hisarTetik.v2.tema': tema } });
    const x = await kur(o.page, SEN.sola_asagi);
    const sayfa = await o.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    check(x && !x.tasma && sayfa, `${tema === 'koyu' ? 'Karanlık' : 'Aydınlık'} tema, ${w} px: kart taşmıyor`, x && x.tasma);
    errs.push(...o.errs); await o.ctx.close();
  }

  check(errs.length === 0, 'Sayfa hatası yok', errs.slice(0, 5));
  await browser.close(); srv.close();
  process.exit(finish('Silahın duruşu testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
