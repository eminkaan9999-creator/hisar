// DENEME: WebKit'te CamS3 akışı (multipart/x-mixed-replace) fetch, XHR ve <img> ile okunabiliyor mu? (birleştirilmeyecek)
'use strict';
const { serve, openApp, tarayici, TARAYICI, sleep } = require('./ortak');
const { cams3 } = require('./sahte_cams3');
(async () => {
  const PORT = 8898, CPORT = 8897;
  const srv = await serve(PORT); const cam = await cams3({ port: CPORT, fps: 12 });
  const browser = await tarayici.launch(); console.log('tarayıcı', TARAYICI, browser.version());
  const { page, errs } = await openApp(browser, { port: PORT });
  page.on('console', m => console.log('  [sayfa]', m.type(), m.text().slice(0, 400)));
  const kare = await page.evaluate(() => { const yap = isaret => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); g.fillStyle = 'rgb(110,110,110)'; g.fillRect(0, 0, 640, 480); if (isaret) { g.fillStyle = 'rgb(255,255,255)'; g.fillRect(280, 200, 80, 80); } return c.toDataURL('image/jpeg', 0.8).split(',')[1]; }; return [yap(false), yap(true)]; });
  const A = Buffer.from(kare[0], 'base64'), B = Buffer.from(kare[1], 'base64'); cam.taban = A;
  const base = `http://127.0.0.1:${CPORT}`;
  const r = await page.evaluate(async base => {
    const out = {}; const sure = async fn => { const t0 = performance.now(); try { const v = await fn(); return { tamam: true, ms: Math.round(performance.now() - t0), v }; } catch (e) { return { tamam: false, ms: Math.round(performance.now() - t0), hata: (e && e.name) + ': ' + (e && e.message) }; } };
    out.fetchAkis = await sure(async () => { const ac = new AbortController(); const res = await fetch(base + '/api/v1/stream', { mode: 'cors', cache: 'no-store', credentials: 'omit', signal: ac.signal });
      const o = { ok: res.ok, status: res.status, tip: res.headers.get('content-type'), govde: !!res.body, parca: 0, bayt: 0 };
      if (res.body) { const rd = res.body.getReader(); const t0 = performance.now();
        while (performance.now() - t0 < 2500) { let x; try { x = await Promise.race([rd.read(), new Promise(r => setTimeout(() => r({ zaman: true }), 2600))]); } catch (e) { o.okumaHata = e.name + ': ' + e.message; break; } if (x.zaman) { o.takildi = true; break; } if (x.done) { o.bitti = true; break; } o.parca++; o.bayt += x.value.length; }
        try { ac.abort(); } catch (e) {} }
      return o; });
    await new Promise(r => setTimeout(r, 300));
    out.capture = await sure(async () => { const res = await fetch(base + '/api/v1/capture', { mode: 'cors', cache: 'no-store', credentials: 'omit' }); const b = await res.blob(); let bm = null; try { bm = await createImageBitmap(b); } catch (e) { return { ok: res.ok, bayt: b.size, bitmap: 'HATA ' + e.message }; } return { ok: res.ok, bayt: b.size, bitmap: bm.width + 'x' + bm.height }; });
    out.xhr = await new Promise(coz => { const x = new XMLHttpRequest(); const o = { ilerleme: 0, bayt: 0 }; x.open('GET', base + '/api/v1/stream'); x.responseType = 'arraybuffer'; x.onprogress = e => { o.ilerleme++; o.bayt = e.loaded; }; x.onerror = () => { o.hata = true; }; x.onload = () => { o.bitti = true; }; x.onreadystatechange = () => { o.durum = x.readyState; try { o.status = x.status; } catch (e) {} }; x.send(); setTimeout(() => { try { x.abort(); } catch (e) {} coz(o); }, 2500); });
    await new Promise(r => setTimeout(r, 300));
    return out;
  }, base);
  console.log(JSON.stringify(r));
  const img = await page.evaluate(async base => { const o = { olay: [] }; const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => o.olay.push('load@' + Math.round(performance.now())); im.onerror = () => o.olay.push('error@' + Math.round(performance.now())); window.__im = im; window.__imO = o; im.style.cssText = 'position:fixed;left:0;top:0;width:64px;height:48px;opacity:.01'; document.body.appendChild(im); im.src = base + '/api/v1/stream'; await new Promise(r => setTimeout(r, 1500)); return o; }, base);
  console.log('img olayları:', JSON.stringify(img));
  const oku = () => page.evaluate(() => { const im = window.__im, o = { en: im.naturalWidth, boy: im.naturalHeight, tamam: im.complete, olay: window.__imO.olay.length }; try { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 640, 480); const d = g.getImageData(320, 240, 1, 1).data; o.orta = [d[0], d[1], d[2]]; } catch (e) { o.hata = e.name + ': ' + e.message; } return o; });
  console.log('img (taban, gri beklenir):', JSON.stringify(await oku()));
  cam.taban = B; await sleep(1200);
  console.log('img (kare değişti, beyaz beklenir):', JSON.stringify(await oku()));
  cam.taban = A; await sleep(1200);
  console.log('img (yeniden gri beklenir):', JSON.stringify(await oku()));
  console.log('kamera istekleri:', JSON.stringify(cam.istek.slice(0, 20)), 'akış sayısı', cam.akis, 'kare', cam.kare);
  console.log('sayfa hataları:', JSON.stringify(errs));
  await browser.close(); await cam.kapat(); srv.close();
})().catch(e => { console.log('TANI HATASI', e); process.exit(1); });
