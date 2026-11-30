// iPhone'da komut yazma testi (sürüm 42): sahte yerel köprü iPhone gibi davranır. iOS "yanıtsız yazma sırası hazır değil"
// deyip sıra boşalınca haber vermeyince köprü komutu düşürür (uygulama arka plana geçince görülür); bu durumda da lazer,
// bip ve "sensörü bul" komutlarının yanıtlı yazmayla sensöre ulaştığını, komut hiç gönderilemezse uygulamanın bunu
// söylediğini, Android'de de yanıtsız yazma olmazsa yanıtlıya dönüldüğünü; sürüm 43: sensör yazılımı güncellemesinin
// parçalarının da iPhone'da yanıtlı yazıldığını (takılan sırada güncelleme yarıda kalmaz) dener.
'use strict';
const { serve, check, section, finish, openApp, chromium, fs, path, sleep, ROOT } = require('./ortak');
const { execFileSync } = require('child_process');
const PORT = 8833;
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
const NATIVE = fs.readFileSync(path.join(__dirname, 'sahte_yerel.js'), 'utf8');
const PAGE_URL = '/tetik/android/app/src/main/assets/www/index.html';
const realInfo = JSON.parse(fs.readFileSync(path.join(ROOT, 'tetik', 'firmware', 'ota.json'), 'utf8'));
// Yerel yazmayı sarar. __takili: yanıtsız yazmalar düşer (takılan sıra). __bozuk: bütün yazmalar düşer.
// Akış başlangıcı (0x07) bağlanırken zaten yanıtlı yazılır; ona dokunulmaz.
const SARGI = (ios, takili) => `(() => { const N = window.HisarNative, yaz = N.bleWrite; window.__takili = ${takili}; window.__bozuk = false; window.__otaYaz = { yanitli: 0, yanitsiz: 0 };
  ${ios ? "N.info = () => JSON.stringify({ versionName: '42.0', versionCode: 4200, platform: 'ios', model: 'iPhone' });" : ''}
  N.bleWrite = (id, svc, chr, s64, resp) => { const u = Array.from(Uint8Array.from(atob(s64), ch => ch.charCodeAt(0)));
    if (u[0] === 0x11) window.__otaYaz[resp ? 'yanitli' : 'yanitsiz']++;                    // sensör yazılımı parçası
    if (u[0] !== 7 && (window.__bozuk || (window.__takili && !resp))) { if (u[0] !== 0x11) window.__nativeLog.push(['dusen', u, !!resp]);
      setTimeout(() => window.__hn.err(id, 'NetworkError', 'GATT işlemi başarısız: zaman aşımı'), 120); return; }
    yaz(id, svc, chr, s64, resp); }; })();`;
async function waitFor(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(100); } return false; }
const nlog = (page, kind) => page.evaluate(k => window.__nativeLog.filter(e => e[0] === k), kind);
async function ac(browser, ios, takili) {
  const r = await openApp(browser, { port: PORT, url: PAGE_URL, init: [FAKE, 'window.__fake.fw=7;', NATIVE, SARGI(ios, takili)] });
  // yeni sensör yazılımı bilgisi ve dosyası barındırılan adresten istenir: testte depodaki dosyalara yönlendirilir (yazılım 9 diye)
  await r.page.route('https://eminkaan9999-creator.github.io/hisar/tetik/**', async rt => {
    const u = new URL(rt.request().url()); const rel = u.pathname.replace('/hisar/', '/');
    if (/ota\.json$/.test(rel)) return rt.fulfill({ contentType: 'application/json', body: JSON.stringify(Object.assign({}, realInfo, { fw: 9 })) });
    const f = path.join(ROOT, rel); if (fs.existsSync(f)) return rt.fulfill({ body: fs.readFileSync(f) });
    return rt.fulfill({ status: 404, body: '' });
  });
  await r.page.evaluate(() => { const h = window.__hisar; h.S.mic = 'kapali'; h.S.sound = 'kapali'; h.S.sensorShotBeep = false; h.S.mode = 'kuru'; h.applyCfg(); h.selectSource('sensor', true); });
  r.bagli = await waitFor(r.page, () => window.__hisar.ble.st === 'bagli' && window.__hisar.ble.fw === 7, 9000);
  await r.page.evaluate(() => window.__hisar.openSetPage('lazer')); await sleep(400);
  await r.page.selectOption('#lzKyn', 'sensor'); await sleep(400);
  return r;
}

(async () => {
  execFileSync('python3', [path.join(ROOT, 'tetik', 'build.py'), '--apk']);
  const srv = await serve(PORT); const browser = await chromium.launch();

  section('iPhone: yanıtsız yazma sırası takılıyken komutlar yanıtlı yazmayla ulaşır');
  {
    const { ctx, page, errs, bagli } = await ac(browser, true, true);
    const H = (fn, a) => page.evaluate(fn, a);
    check(bagli && /Grove girişinde/.test(await H(() => document.getElementById('lzSnN').textContent)), 'iPhone köprüsüyle bağlandı (sensör yazılımı 7), lazer hazır');
    await page.click('#lzDene'); await sleep(600);
    const d = await H(() => ({ acik: window.__fake.lazerAcik(performance.now()), ton: window.__fake.lastTone || null, toast: document.getElementById('toast').textContent }));
    const yz = await nlog(page, 'bleWrite'), lz = yz.filter(e => e[1][0] === 0x0B);
    check(lz.length === 1 && lz[0][1][1] === 3 && lz[0][1][3] === 100 && lz[0][2] === true && d.acik, '"Lazeri dene": komut yanıtlı yazıldı, sensöre ulaştı, lazer yandı', { lz, acik: d.acik });
    check((await nlog(page, 'dusen')).length === 0, 'Yanıtsız yazma hiç denenmedi (takılan sıraya girilmedi)', await nlog(page, 'dusen'));
    check(yz.some(e => e[1][0] === 1 && e[2] === true) && d.ton && d.ton[0] === 1 && /bip/i.test(d.toast), 'Sensör bip verdi (komutun ulaştığı duyulur); uyarı bunu söylüyor', { ton: d.ton, toast: d.toast });

    await page.selectOption('#lzKip', 'surekli'); await sleep(300);
    await H(() => { const h = window.__hisar; while (h.pages.length) h.popPage(); h.openDrill('serbest'); h.startRun(); }); await sleep(900);
    const s1 = await H(() => ({ kip: window.__fake.lazer.kip, acik: window.__fake.lazerAcik(performance.now()), ton: window.__fake.writes.filter(b => b[0] === 1).length }));
    check(s1.kip === 2 && s1.acik, 'Oturum başlayınca "oturum boyunca" kipi sensöre ulaştı (sensör ekranında LZR, lazer sürekli açık)', s1);
    await H(() => window.__hisar.openSetPage('lazer')); await sleep(400);
    await page.click('#lzDene'); await sleep(500);
    check(await H(n => window.__fake.writes.filter(b => b[0] === 1).length === n, s1.ton), 'Oturum sürerken "Lazeri dene" bip vermez (zilin titreşimi atış sanılmasın)');
    await H(() => { const h = window.__hisar; while (h.pages.length) h.popPage(); h.stopRun(false); }); await sleep(900);
    check(await H(() => window.__fake.lazer.kip === 0), 'Oturum bitince lazer söndü');
    await H(() => { const c = document.querySelector('#sheet [data-close]'); if (c) c.click(); window.__hisar.openSettings('baglanti'); }); await sleep(400);
    await page.click('#sbFind'); await sleep(500);
    check(await H(() => (window.__fake.identified || 0) >= 1), '"Sensörü bul" komutu da sensöre ulaştı');

    section('iPhone: sensör yazılımı güncellemesi takılan sırada da tamamlanır (sürüm 43)');
    await H(() => { const h = window.__hisar; while (h.pages.length) h.popPage(); window.__fake.ota.newFw = 9; h.openSettings('baglanti'); });
    await waitFor(page, () => !!document.getElementById('otaGo'), 6000);
    await page.click('#otaGo'); await sleep(200); await page.click('#askOk');
    const bitti = await waitFor(page, () => window.__fake.events.some(e => e[0] === 'ota-bitti'), 120000);
    const o = await H(() => ({ c: window.__fake.ota.c, crc: window.__fake.ota.crc, off: window.__fake.ota.off, yaz: window.__otaYaz }));
    check(bitti && o.c === o.crc && o.off === realInfo.size, 'Güncelleme eksiksiz aktarıldı (boyut ve CRC tuttu)', o);
    check(o.yaz.yanitli > 1000 && o.yaz.yanitsiz === 0, 'Parçaların hepsi yanıtlı yazıldı', o.yaz);
    check(await waitFor(page, () => window.__hisar.ble.st === 'bagli' && window.__hisar.ble.fw === 9, 15000), 'Sensör yeni yazılımla yeniden başladı, uygulama yeniden bağlandı');

    section('iPhone: komut hiç gönderilemezse uygulama söyler');
    await H(() => { const h = window.__hisar; while (h.pages.length) h.popPage(); window.__bozuk = true; h.openSetPage('lazer'); }); await sleep(400);
    const n0 = (await nlog(page, 'bleWrite')).length;
    await page.click('#lzDene'); await sleep(900);
    const t2 = await H(() => document.getElementById('toast').textContent);
    check(/gönderilemedi/.test(t2) && (await nlog(page, 'bleWrite')).length === n0, 'Yazma başarısız olunca "Lazer komutu sensöre gönderilemedi" uyarısı çıkar', t2);
    check(errs.length === 0, 'Sayfa hatası yok', errs);
    await ctx.close();
  }

  section('Android: yanıtsız yazma olmazsa aynı komut yanıtlı yazılır');
  {
    const { ctx, page, errs, bagli } = await ac(browser, false, true);
    await page.click('#lzDene'); await sleep(600);
    const acik = await page.evaluate(() => window.__fake.lazerAcik(performance.now()));
    const lz = (await nlog(page, 'bleWrite')).filter(e => e[1][0] === 0x0B), ds = (await nlog(page, 'dusen')).filter(e => e[1][0] === 0x0B);
    check(bagli && ds.length === 1 && ds[0][2] === false && lz.length === 1 && lz[0][2] === true && acik, 'Yanıtsız yazma düştü, komut yanıtlı yazıldı; lazer yandı', { ds, lz, acik });
    check(errs.length === 0, 'Sayfa hatası yok', errs);
    await ctx.close();
  }

  section('Android: sıra sağlamken eskisi gibi yanıtsız yazılır');
  {
    const { ctx, page, errs, bagli } = await ac(browser, false, false);
    await page.click('#lzDene'); await sleep(500);
    const acik = await page.evaluate(() => window.__fake.lazerAcik(performance.now()));
    const lz = (await nlog(page, 'bleWrite')).filter(e => e[1][0] === 0x0B);
    check(bagli && lz.length === 1 && lz[0][2] === false && acik && (await nlog(page, 'dusen')).length === 0, 'Komut yanıtsız yazıldı, lazer yandı', { lz, acik });
    check(errs.length === 0, 'Sayfa hatası yok', errs);
    await ctx.close();
  }

  await browser.close(); srv.close();
  process.exit(finish('iPhone komut testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
