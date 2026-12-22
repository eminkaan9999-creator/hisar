// DENEME: WebKit'te sahte kamera neden "Invalid constraint" veriyor? (birleştirilmeyecek)
'use strict';
const { serve, openApp, tarayici, TARAYICI, fs, path, sleep } = require('./ortak');
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
const CAM = fs.readFileSync(path.join(__dirname, 'sahte_kamera.js'), 'utf8');
(async () => {
  const srv = await serve(8899); const browser = await tarayici.launch();
  console.log('tarayıcı', TARAYICI, browser.version());
  for (const hedef of ['', 'akilli', 'siluet']) {
    const { page, errs } = await openApp(browser, { port: 8899, init: [FAKE, CAM] });
    const r = await page.evaluate(async hedef => {
      const out = { hedef, adimlar: [] }; const dene = async (ad, fn) => { try { const v = await fn(); out.adimlar.push([ad, 'tamam', v === undefined ? '' : String(v)]); return v; } catch (e) { out.adimlar.push([ad, 'HATA', e && e.name, e && e.message, String(e && e.stack).slice(0, 600)]); return null; } };
      window.__cam.hedef = hedef;
      const st = await dene('getUserMedia (sahte)', () => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 }, facingMode: { ideal: 'environment' } }, audio: false }));
      if (st) { await dene('iz ayarları', () => JSON.stringify(st.getVideoTracks()[0].getSettings())); st.getTracks().forEach(t => t.stop()); }
      // adım adım: tuval, çizim, captureStream
      const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; const g = cv.getContext('2d');
      await dene('düz çizim', () => { g.fillStyle = 'rgb(118,112,100)'; g.fillRect(0, 0, 1920, 1080); });
      await dene('captureStream(60) düz', () => { const s = cv.captureStream(60); const n = s.getTracks().length; s.getTracks().forEach(t => t.stop()); return n; });
      await dene('akhCiz', () => { const h = window.__hisar, C = window.__cam, Hm = C.akhH(), f = q => { const r = h.akhUyg(Hm, q); return [960 + r[0], 540 + r[1]]; }; h.akhCiz(g, f, 2, { kagit: 'rgb(236,234,226)' }); });
      await dene('captureStream(60) akhCiz sonrası', () => { const s = cv.captureStream(60); const n = s.getTracks().length; s.getTracks().forEach(t => t.stop()); return n; });
      await dene('captureStream() sayısız', () => { const s = cv.captureStream(); const n = s.getTracks().length; s.getTracks().forEach(t => t.stop()); return n; });
      await dene('toDataURL (tuval temiz mi)', () => cv.toDataURL('image/jpeg', 0.5).length);
      return out;
    }, hedef);
    console.log(JSON.stringify(r, null, 1)); console.log('sayfa hataları:', JSON.stringify(errs));
    await page.context().close();
  }
  // uygulamanın kendi yolu: Kamera ekranı, hedef 'akilli' iken aç
  const { page, errs } = await openApp(browser, { port: 8899, init: [FAKE, CAM] });
  page.on('console', m => console.log('  [sayfa]', m.type(), m.text().slice(0, 300)));
  await page.evaluate(() => { const md = navigator.mediaDevices, eski = md.getUserMedia; md.getUserMedia = async c => { try { return await eski(c); } catch (e) { console.log('getUserMedia HATA ' + e.name + ': ' + e.message + ' | ' + String(e.stack).slice(0, 500)); throw e; } };
    window.__cam.hedef = 'akilli'; window.__hisar.showView('kamera'); });
  await sleep(300); await page.click('#kmAc'); await sleep(3000);
  console.log('durum:', await page.evaluate(() => ({ durum: (document.getElementById('kmDurum') || {}).textContent, toast: document.getElementById('toast').textContent, opened: window.__cam.opened, hata: window.__hisar.LZ.hata })));
  console.log('sayfa hataları:', JSON.stringify(errs));
  await browser.close(); srv.close();
})().catch(e => { console.log('TANI HATASI', e); process.exit(1); });
