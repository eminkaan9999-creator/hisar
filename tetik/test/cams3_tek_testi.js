// Unit CamS3, kareleri tek tek alma yolu (sürüm 49; sahte sensör + Node'da çalışan sahte CamS3, bkz. sahte_cams3.js).
// iPhone'un tarayıcı motoru (WebKit; Hisar Tetik'in iPhone uygulaması da onu kullanır) kameranın akışını (multipart/x-mixed-replace)
// fetch'e okutmaz: yanıt başlığı gelir, gövde "Load failed" ile kesilir. Uygulama o zaman kareleri tek tek ister
// (GET /api/v1/capture). Bu test o yolu baştan sona dener: bağlanma, kare hızı, akıllı hedefin bulunması, lazer darbesinin
// görülmesi, kopunca yeniden bağlanma, sensör lazerinin yanma süresi, görüntüyü çevirme, bu cihazın kamerasına dönüş,
// kamera yokken söylenen yazı; son bölümde iPhone uygulamasında akışın hiç denenmediği.
// Chromium akışı okuyabildiği için orada sahte kameranın akışı veri vermeden kesilir (akisYok). TARAYICI=webkit ile çalışınca
// akış gerçekten tarayıcı motoru yüzünden okunamaz (tetik-testler.yml, "webkit" işi). Gerçek CamS3 ve Wi-Fi testi değildir.
'use strict';
const { serve, check, section, finish, openApp, tarayici, TARAYICI, fs, path, sleep, ROOT } = require('./ortak');
const { execFileSync } = require('child_process');
const { cams3, sahneCiz } = require('./sahte_cams3');
const PORT = 8844, CPORT = 8845;
const WK = TARAYICI === 'webkit';
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
const NATIVE = fs.readFileSync(path.join(__dirname, 'sahte_yerel.js'), 'utf8');
const IPHONE_UYG = "(() => { window.HisarNative.info = () => JSON.stringify({ versionName: '49.0', versionCode: 4900, platform: 'ios', model: 'iPhone' }); })();";
const PAGE_URL = '/tetik/android/app/src/main/assets/www/index.html';
async function waitFor(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(100); } return false; }
const b64 = s => Buffer.from(s, 'base64');
const AKIS = 'GET /api/v1/stream', TEK = 'GET /api/v1/capture';

(async () => {
  const srv = await serve(PORT); const cam = await cams3({ port: CPORT, fps: 12 }); const browser = await tarayici.launch();
  cam.akisYok = !WK;
  const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE, 'window.__fake.fw=8;'] });
  const H = (fn, a) => page.evaluate(fn, a);
  await page.addScriptTag({ content: 'window.__sahneCiz=' + sahneCiz.toString() });
  const NOKTA = [['s5', 5, [0, 0]], ['s7', 7, [0, 0]], ['s3', 3, [0, 0]]];
  const r0 = await H(o => { const h = window.__hisar, nk = o.map(([ad, n, k]) => ({ ad, mm: [h.akhMerkez(n)[0] + k[0], h.akhMerkez(n)[1] + k[1]] })); nk.push({ ad: 'bos', mm: [77.5, 106] }); return window.__sahneCiz(nk, null); }, NOKTA);
  const S1 = { taban: b64(r0.taban), kose: r0.kose }; for (const k in r0.nokta) S1[k] = b64(r0.nokta[k]);
  cam.taban = S1.taban;
  await H(port => { const h = window.__hisar; h.S.mic = 'kapali'; h.S.sensorShotBeep = false; h.S.mode = 'kuru'; h.S.dist = 5; h.S.sound = 'kapali'; h.S.greet = false; h.S.lazer.c3 = { adres: 'localhost:' + port }; h.applyCfg(); h.selectSource('sensor', true); }, CPORT);
  check(await waitFor(page, () => window.__hisar.ble.st === 'bagli', 9000), 'Sensör bağlandı');

  section(WK ? 'WebKit: akış okunamıyor, kareler tek tek alınır' : 'Akış veri vermeden kesilince kareler tek tek alınır');
  await H(() => { const h = window.__hisar; h.S.lazer.on = true; h.showView('kamera'); }); await sleep(300);
  await page.selectOption('#kmTip', 'akilli'); await sleep(200); await page.selectOption('#kmKyn', 'fisek'); await sleep(300);
  check(await H(() => window.__hisar.C3.tek === false), 'Başta akış denenecek (bu tarayıcı iPhone uygulaması değil)');
  const t0 = Date.now();
  await page.click('#c3Baglan');
  check(await waitFor(page, () => window.__hisar.c3Bagli(), 9000), `Bağlandı (${((Date.now() - t0) / 1000).toFixed(1)} sn)`);
  await sleep(1800);
  const b1 = await H(() => { const h = window.__hisar; return { rozet: document.querySelector('#c3Kart .k-rozet').textContent, durum: document.getElementById('kmDurum').textContent, W: h.LZ.W, H: h.LZ.H, fps: h.LZ.fps, kare: h.C3.kareN, bozuk: h.C3.bozuk, tek: h.C3.tek, hata: h.LZ.hata,
    adim1: document.querySelectorAll('#v-kamera .km-adim')[0].classList.contains('tamam') }; });
  check(b1.rozet === 'Bağlı' && /CamS3 640×480/.test(b1.durum) && b1.W === 640 && b1.H === 480 && b1.adim1 && !b1.hata, 'Rozet "Bağlı"; önizleme "CamS3 640×480"; 1. adım (kamera) tamam', b1);
  check(b1.tek === true && b1.fps > 5 && b1.fps < 16 && b1.kare > 8 && b1.bozuk === 0, `Kareler tek tek geliyor: saniyede ${b1.fps.toFixed(1)} kare (en çok 14 istenir), bozuk kare yok`, b1);
  check(cam.istek[0] === AKIS && cam.istek.filter(x => x === AKIS).length === 1 && cam.tekKare > 8, `Kameraya bir kez akış isteği gitti (okunamadı), ardından tek kare istekleri (${cam.tekKare})`, cam.istek.slice(0, 4));
  check(cam.akislar.size === 0, 'Kamerada açık akış kalmadı', cam.akislar.size);
  const px = await H(() => { const c = document.getElementById('kmCv'), x = c.getContext('2d').getImageData(4, 4, 1, 1).data; return [x[0], x[1], x[2]]; });
  check(Math.abs(px[0] - 112) < 16 && Math.abs(px[1] - 108) < 16 && Math.abs(px[2] - 98) < 16, 'Önizlemede kameranın görüntüsü çiziliyor (köşede duvar rengi)', px);

  section('Hisar Akıllı Hedef tek tek alınan karelerde de kendiliğinden bulunur');
  if (!(await H(() => window.__hisar.lzHazir() || !!window.__hisar.LZ.adim))) await page.click('#kmTan');
  check(await waitFor(page, () => window.__hisar.lzHazir(), 7000), 'Hedef bulundu');
  const e = await H(kose => { const h = window.__hisar, L = h.S.lazer, Hm = h.akhHom([[0, 0], [210, 0], [0, 297], [210, 297]], kose);
    return L.akh ? Math.max(...h.AKH.M.map((m, i) => { const q = h.akhUyg(Hm, m); return Math.hypot(L.akh.p[i][0] * 640 - (320 + q[0]), L.akh.p[i][1] * 640 - (240 + q[1])); })) : null; }, S1.kose);
  check(e != null && e < 2.5, `Köşe işaretleri yerinde: en büyük hata ${e && e.toFixed(2)} piksel (640 genişlikte)`, e);
  check(await H(() => document.querySelector('#v-kamera .k-rozet').textContent === 'Hazır'), 'Kamerayla puanlama rozeti "Hazır"');

  section('Oturum: lazer darbesi tek tek alınan karelerde görülür');
  await H(() => { const h = window.__hisar; h.openDrill('serbest'); h.startRun(); });
  check(await waitFor(page, () => { const r = window.__hisar.cur.run; return !!(r && r.active && window.__hisar.c3Bagli() && window.__hisar.LZ.kare.length > 10); }, 9000), 'Oturum başladı, CamS3 bağlı');
  await sleep(800);
  // atış: sahte sensörde tetik, aynı anda kamerada 160 ms lazer noktası (kameranın 100 ms gecikmesiyle görünür)
  const vur = async (ad, sure = 160) => { const ep = await H(() => { const F = window.__fake, seq = F.head + 80, tb = F.t0 + seq * 5; F.addShot(seq, { dx: 0, dy: 0, click: null }); return performance.timeOrigin + tb; });
    if (ad) cam.nokta(ep, ep + sure, S1[ad]); await sleep(1900);
    return H(() => { const s = window.__hisar.cur.sess, q = s.shots[s.shots.length - 1]; return { n: s.shots.length, lz: q && q.lz }; }); };
  let r = await vur('s5');
  check(r.lz && r.lz.gor && r.lz.sekil === 5 && r.lz.tam, `5 numaralı şeklin ortasına: görüldü, şekil 5, tam merkez (${r.lz && r.lz.n} karede)`, r.lz);
  r = await vur('s7'); check(r.lz && r.lz.gor && r.lz.sekil === 7, 'Yıldıza (7): görüldü', r.lz);
  r = await vur('bos'); check(r.lz && r.lz.gor && r.lz.sekil === 0, 'Şekillerin arasına: karavana', r.lz);
  r = await vur(null); check(r.n === 4 && r.lz && r.lz.gor === false && r.lz.kam === true, 'Nokta yokken: lazer görülmedi (kamera açıktı)', r.lz);

  section('Oturum sırasında bağlantı kopması');
  await H(() => window.__hisar.toastSil());
  cam.kes(true);
  check(await waitFor(page, () => !window.__hisar.c3Bagli(), 6000), 'Kopma algılandı (art arda üç istek yanıtsız)');
  check(await waitFor(page, () => window.__hisar.toastSon().some(t => /CamS3 bağlantısı koptu/.test(t)), 3000), 'Bildirim: "CamS3 bağlantısı koptu; yeniden bağlanılıyor…"');
  cam.ac();
  check(await waitFor(page, () => window.__hisar.c3Bagli(), 9000), 'Kamera dönünce kendiliğinden yeniden bağlandı');
  check(await waitFor(page, () => window.__hisar.toastSon().some(t => /yeniden bağlandı/.test(t)), 2000), 'Bildirim: "CamS3 yeniden bağlandı."');
  check(cam.istek.filter(x => x === AKIS).length === 1, 'Yeniden bağlanırken akış bir daha denenmedi', cam.istek.filter(x => x === AKIS).length);
  await sleep(1500);
  r = await vur('s3'); check(r.lz && r.lz.gor && r.lz.sekil === 3, 'Yeniden bağlandıktan sonraki atış görüldü (şekil 3)', r.lz);
  await H(() => window.__hisar.stopRun(false)); await sleep(1300);
  const ozet = await H(() => { const h = window.__hisar, s = h.cur.sess; return { n: s.shots.length, tip: s.lzTip, o: h.lzBirlesik(s), kayit: h.sessions.includes(s) }; });
  check(ozet.n === 5 && ozet.tip === 'akilli' && ozet.o.gor === 4 && ozet.o.isabet === 3 && ozet.o.karavana === 1 && ozet.kayit, 'Oturum kaydedildi: 5 atış, lazer 4 atışta görüldü, 3 şekle isabet, 1 karavana', ozet);

  section('Sensöre takılı lazer: yanma süresi kare hızına göre uzar');
  await H(() => window.__hisar.showView('kamera')); await waitFor(page, () => window.__hisar.c3Bagli(), 8000); await sleep(1500);
  await page.selectOption('#kmKyn', 'sensor'); await sleep(300);
  const su = await H(() => { const h = window.__hisar; h.S.lazer.sure = 100; const fps = h.LZ.fps; return { ayar: h.lzSureAyar(), uyg: h.lzSure(), fps }; });
  const beklenen = Math.ceil((3000 / su.fps + 100) / 10);
  check(su.ayar === 10 && su.uyg >= 30 && su.uyg <= 70 && Math.abs(su.uyg - beklenen) <= 3, `Seçilen 0,10 sn; uygulanan ${(su.uyg / 100).toFixed(2)} sn (saniyede ${su.fps.toFixed(1)} karede en az üç kare)`, su);
  await H(() => { window.__hisar.S.lazer.sure = 250; });

  section('Görüntüyü çevirme');
  await page.selectOption('#kmKyn', 'fisek'); await sleep(300);
  await waitFor(page, () => window.__hisar.c3Bagli() && !!document.getElementById('c3Cevir'), 8000);
  await H(() => window.__hisar.toastSil());
  await page.click('#c3Cevir'); await sleep(900);
  check(cam.kontrol.length === 2 && cam.kontrol[0][0] === 'vflip' && cam.kontrol[1][0] === 'hmirror', 'Kameraya iki ayar gitti (vflip, hmirror)', cam.kontrol);
  check(await H(() => window.__hisar.toastSon().some(t => /Görüntü çevrildi/.test(t))), 'Bildirim: "Görüntü çevrildi."');
  check(await waitFor(page, () => window.__hisar.c3Bagli(), 3000), 'Çevirdikten sonra bağlantı sürüyor');

  section('Bu cihazın kamerasına dönüş; kamera yokken anlaşılır yazı');
  await page.click('#c3Birak');
  check(await waitFor(page, () => !window.__hisar.c3Secili() && !window.__hisar.C3.istek && !window.__hisar.c3Bagli(), 4000), '"Bu cihazın kamerasına dön": CamS3 bırakıldı');
  await sleep(500); const n1 = cam.tekKare; await sleep(800);
  check(cam.tekKare === n1, 'Kare istekleri durdu', { once: n1, sonra: cam.tekKare });
  cam.kes(true);
  await page.click('#c3Baglan');
  check(await waitFor(page, () => /CamS3'e ulaşılamadı/.test((document.getElementById('c3Not') || {}).textContent || ''), 9000), 'Kamera yokken: "CamS3\'e ulaşılamadı…"');
  const h1 = await H(() => ({ not: document.getElementById('c3Not').textContent, bagli: window.__hisar.c3Bagli(), birak: !!document.getElementById('c3Birak') }));
  check(/Kamera açık mı\?/.test(h1.not) && /UnitCamS3-WiFi/.test(h1.not) && !h1.bagli && h1.birak, 'Yazı ne yapılacağını söylüyor (kamera açık mı, Wi-Fi ağı); geri dönüş düğmesi var', h1);
  cam.ac();
  check(await waitFor(page, () => window.__hisar.c3Bagli(), 12000), 'Kamera açılınca düğmeye basmadan bağlandı');
  await page.click('#c3Birak'); await waitFor(page, () => !window.__hisar.c3Secili(), 4000);
  check(!errs.length, 'Sayfa hatası yok', errs);
  await ctx.close();

  // ------------------------------------------------------------------ iPhone uygulaması: akış hiç denenmez
  section('iPhone uygulaması (yerel köprü, platform ios): akış hiç denenmez');
  execFileSync('python3', [path.join(ROOT, 'tetik', 'build.py'), '--apk']);
  cam.akisYok = false; cam.istek.length = 0; cam.tekKare = 0; cam.taban = S1.taban;
  { const { ctx: c2, page: p2, errs: e2 } = await openApp(browser, { port: PORT, url: PAGE_URL, init: [FAKE, 'window.__fake.fw=8;', NATIVE, IPHONE_UYG] });
    const g = await p2.evaluate(port => { const h = window.__hisar; h.S.lazer.on = true; h.S.lazer.tip = 'akilli'; h.S.lazer.kaynak = 'fisek'; h.S.lazer.c3 = { adres: 'localhost:' + port }; h.showView('kamera');
      return { yerel: !!window.HisarNative, ios: JSON.parse(window.HisarNative.info()).platform, tek: h.C3.tek }; }, CPORT);
    await sleep(300);
    check(g.yerel && g.ios === 'ios' && g.tek === true, 'iPhone uygulamasında kareler baştan tek tek istenir', g);
    await p2.click('#c3Baglan');
    check(await waitFor(p2, () => window.__hisar.c3Bagli(), 9000), 'Bağlandı');
    await sleep(1500);
    const d = await p2.evaluate(() => ({ durum: (document.getElementById('kmDurum') || {}).textContent, kare: window.__hisar.C3.kareN, rozet: document.querySelector('#c3Kart .k-rozet').textContent, fps: window.__hisar.LZ.fps }));
    check(/CamS3 640×480/.test(d.durum) && d.kare > 8 && d.rozet === 'Bağlı', `Kareler okunuyor ve çözülüyor (${d.kare} kare, saniyede ${d.fps.toFixed(1)})`, d);
    check(!cam.istek.includes(AKIS) && cam.istek.filter(x => x === TEK).length > 8, 'Kameraya akış isteği hiç gitmedi; yalnız tek kare istekleri', cam.istek.slice(0, 3));
    check(await waitFor(p2, () => window.__hisar.lzHazir(), 9000), 'Akıllı hedef bu yoldan gelen görüntüde de bulundu');
    check(!e2.length, 'Sayfa hatası yok', e2);
    await c2.close(); }

  await browser.close(); await cam.kapat(); srv.close();
  process.exit(finish('CamS3 tek kare testi' + (WK ? ' (WebKit)' : '')) ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
