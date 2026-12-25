// Kamerayla atış testi (sürüm 52, sensörsüz): sahte kamera, sensör yok. Lazer her yanışta bir atış; isabet yeri, halka puanı,
// sürekli yanan lazerin tek atış sayılması, hedef dışındaki ışığın sayılmaması, sensörsüz sıfırlama, grubun yönüne göre yorum,
// son atışı silme, seriyi bitirme ve saklama, önizlemede isabet numaraları, 320 piksel ekran. Gerçek kamera ve lazer donanım testi değildir.
'use strict';
const { serve, check, section, finish, openApp, tarayici, fs, path, sleep } = require('./ortak');
const PORT = 8846;
const CAM = fs.readFileSync(path.join(__dirname, 'sahte_kamera.js'), 'utf8');
async function waitFor(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(100); } return false; }

(async () => {
  const srv = await serve(PORT); const browser = await tarayici.launch();
  const { page, errs } = await openApp(browser, { port: PORT, init: [CAM] });
  const H = (fn, a) => page.evaluate(fn, a);
  // lazer: hedef merkezine göre piksel (sahte kamerada 8 piksel = 1 cm; yarıçap 120 piksel = 15 cm)
  const yak = (x, y, ms) => H(([x, y, ms]) => { const t = performance.now() + 60; window.__cam.dots.push({ t0: t, t1: t + ms, x, y }); }, [x, y, ms || 180]);
  const say = () => H(() => (window.__hisar.KA.seri || { h: [] }).h.length);
  const atis = async (x, y, ms) => { const n = await say(); await yak(x, y, ms); const ok = await waitFor(page, n => (window.__hisar.KA.seri || { h: [] }).h.length > n, 3000, n); await sleep(Math.max(0, (ms || 180) - 100) + 500); return ok; };

  section('Hazırlık: sensör yok, kamera açık, yuvarlak hedef (30 cm)');
  await H(() => { const h = window.__hisar; h.S.sound = 'kapali'; h.S.dist = 10; h.S.hand = 'R'; h.showView('kamera'); }); await sleep(300);
  await page.click('#kmAc');
  check(await waitFor(page, () => !!window.__hisar.LZ.stream && window.__hisar.LZ.W === 1920, 5000), 'Kamera açıldı (1920×1080)');
  await H(() => { const h = window.__hisar, L = h.S.lazer; L.tip = 'halka'; L.D = 30; L.c = [960 / 1920, 540 / 1920]; L.e = [1080 / 1920, 540 / 1920]; L.kaynak = 'silah'; L.renk = 'yesil'; L.z = null; L.ref = null; h.LZ.ref = null; h.LZ.kay = [0, 0]; h.LZ.roi = null; h.LZ.bg = {}; h.renderKamera(); });
  await sleep(800);
  check(await H(() => !!document.getElementById('kaKart') && !!document.getElementById('kaBasla') && window.__hisar.lzHazir()), 'Kamerayla atış kartı ve "Atışa başla" düğmesi görünüyor');

  section('Atış: lazer her yanışta bir isabet');
  await page.click('#kaBasla'); await sleep(300);
  check(await H(() => window.__hisar.KA.on && /Hazır: lazeri yak/.test(document.getElementById('kaIc').textContent)), 'Seri başladı: "Hazır: lazeri yak"');
  check(await atis(0, 0), '1. atış (merkez) sayıldı');
  let h = await H(() => window.__hisar.KA.seri.h[0]);
  check(h && h.r === 10 && Math.hypot(h.p[0], h.p[1]) < 0.4, 'Merkez: 10 puan, yer 0,4 cm içinde', h);
  check(await atis(30, 0), '2. atış (sağ 3,75 cm) sayıldı');
  h = await H(() => window.__hisar.KA.seri.h[1]);
  check(h && h.r === 8 && Math.abs(h.p[0] - 3.75) < 0.4 && Math.abs(h.p[1]) < 0.4, 'Sağ 3,75 cm: 8 puan, yer doğru (y yukarı +)', h);
  check(await atis(0, -56), '3. atış (yukarı 7 cm) sayıldı');
  h = await H(() => window.__hisar.KA.seri.h[2]);
  check(h && h.r === 6 && h.p[1] > 6.6 && h.p[1] < 7.4, 'Yukarı 7 cm: 6 puan, y pozitif', h);
  const ekran = await H(() => document.getElementById('kaIc').textContent), nv = await H(() => document.querySelectorAll('#kaIc .ka-v').length);
  check(/3\. atış/.test(ekran) && /ortalama/.test(ekran) && nv === 3, 'Kartta son atış yazısı, ortalama ve hedefte 3 numaralı isabet', ekran.slice(0, 160));

  section('Sürekli yanan lazer tek atış; hedef dışındaki ışık sayılmaz');
  check(await atis(-16, 16, 2200), 'Uzun yanan lazer (2,2 sn) bir atış');
  check(await say() === 4, 'Uzun yanışta yalnız 1 atış sayıldı', await say());
  await yak(560, 0, 300); await sleep(1200);
  check(await say() === 4, 'Hedefin çok dışındaki ışık (70 cm sağda) sayılmadı', await say());

  section('Seçme, silme, bitirme');
  await H(() => { const g = document.querySelector('#kaIc .ka-v[data-i="1"]'); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await sleep(200);
  check(await H(() => /2\. atış/.test(document.getElementById('kaSon').textContent)), 'Hedefteki isabete dokununca o atış yazılıyor');
  await page.click('#kaGeri'); await sleep(200);
  check(await say() === 3, 'Son atışı sil: 3 atış kaldı');
  await page.click('#kaBitir'); await sleep(300);
  check(await H(() => !window.__hisar.KA.on && window.__hisar.S.kaSeri.length === 1 && window.__hisar.S.kaSeri[0].h.length === 3 && !!document.getElementById('kaPay')), 'Seri bitti, saklandı (3 atış); Paylaş düğmesi var');
  await yak(0, 0, 200); await sleep(900);
  check(await H(() => window.__hisar.S.kaSeri[0].h.length === 3), 'Seri bitince lazer atış saymıyor');

  section('Sensörsüz sıfırlama');
  await page.click('#kmSif'); await sleep(300);
  check(await H(() => !!(window.__hisar.LZ.sifir && window.__hisar.LZ.sifir.kam)), 'Sensör yokken sıfırlama kamerayla başladı');
  for (let i = 0; i < 3; i++) { await yak(24 + (i - 1) * 2, -16, 180); await sleep(700); }
  const z = await H(() => window.__hisar.S.lazer.z), sb = await H(() => !window.__hisar.LZ.sifir);
  check(!!z && Math.abs(z[0] - 3) < 0.5 && Math.abs(z[1] - 2) < 0.5 && sb, 'Sıfır: lazer nişangahın 3 cm sağında, 2 cm yukarısında', z);

  section('Sıfırlı seri ve grubun yönüne göre yorum');
  await page.click('#kaBasla'); await sleep(300);
  check(await atis(24, -16), 'Lazerin sıfır noktasına atış');
  h = await H(() => window.__hisar.KA.seri.h[0]);
  check(h && h.r === 10, 'Sıfır düşülünce 10 puan', h);
  await H(() => { window.__hisar.KA.seri.h = []; });
  for (const [dx, dy] of [[-40, 44], [-48, 40], [-44, 50], [-36, 46]]) await atis(24 + dx, -16 + dy);
  const yrm = await H(() => { const h = window.__hisar, s = h.KA.seri; return h.kaYorum(s, h.kaOzet(s)); });
  check(/sol alt/.test(yrm) && /tetiği ani çekme/.test(yrm), 'Sol alta toplanan grup: "sol altında", olası neden tetiği ani çekme', yrm);
  check(await H(() => /tetiği ani çekme/.test(document.getElementById('kaIc').textContent)), 'Yorum kartta görünüyor');
  const yrmSol = await H(() => { const h = window.__hisar, s = h.KA.seri; h.S.hand = 'L'; const r = h.kaYorum(s, h.kaOzet(s)); h.S.hand = 'R'; return r; });
  check(/sol el/.test(yrmSol) && /başparmakla sıkma/.test(yrmSol), 'Sol el atıcıda tablo aynalanıyor (sol alt: başparmakla sıkma)', yrmSol);

  section('Önizleme, paylaşım görseli, dar ekran');
  const pk = await H(() => { const c = document.getElementById('kmCv'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 200 && d[i] < 80 && d[i + 1] > 80 && d[i + 1] < 130) n++; return n; });
  check(pk > 30, 'Kamera önizlemesinde son isabet işaretli (mavi daire)', pk);
  const png = await H(async () => { const h = window.__hisar, b = await h.kaPng(h.KA.seri); return b ? b.size : 0; });
  check(png > 20000, 'Paylaşım görseli (PNG) üretildi', png);
  await page.click('#kaBitir'); await sleep(300);
  check(await H(() => window.__hisar.S.kaSeri.length === 2 && /Önceki seriler \(2\)/.test(document.getElementById('kaIc').textContent)), 'İki seri saklı; "Önceki seriler (2)"');
  await page.setViewportSize({ width: 320, height: 700 }); await sleep(400);
  const tas = await H(() => { const k = document.getElementById('kaKart'), r = k.getBoundingClientRect(); const az = [...k.querySelectorAll('*')].filter(e => !e.closest('svg') && e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 14).map(e => e.textContent.trim().slice(0, 20));
    return { tas: k.scrollWidth > k.clientWidth + 1 || r.right > 321, az }; });
  check(!tas.tas && !tas.az.length, '320 pikselde kart taşmıyor, 14 pikselden küçük yazı yok', tas);

  check(!errs.length, 'Sayfada JavaScript hatası yok', errs);
  await browser.close(); srv.close(); process.exit(finish('Kamerayla atış testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
