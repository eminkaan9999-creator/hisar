// Düzen testi (sürüm 47; sahte sensör + sürüm 28'de kaydedilmiş gerçek depo):
//  1) Kenar hizası: büyük başlık ile altındaki gruplar aynı kenardan başlar (telefonda 16, geniş ekranda 24 px; iki yanda eşit);
//     büyük başlık her sekmede aynı yükseklikte durur.
//  2) En dar telefon (320×568): hiçbir ekran yana taşmaz, Analiz özetindeki üç sayı aynı hizadadır, kart adı bölünmez.
//  3) iPhone'da ana ekrana eklenen sayfa: saat/pil şeridi (üst güvenli alan) iki temada da siyahtır; açılış ekranı, alt pencere
//     ve tam ekran uyarı şeridi örtmez. Ana ekran çizgisinin payı (alt güvenli alan) yalnız bir kez bırakılır.
//     Güvenli alan Chromium'da sıfırdır; burada sayfadaki env(safe-area-inset-…) değerleri 47 / 34 px ile değiştirilerek taklit edilir.
//  4) Dokunma tepkisi: basılı düğme soluklaşır, bırakınca eski hâline döner; kapalı düğme değişmez.
//  5) Açılış ekranı: kısa ekranda (yatay tutulan telefon) düğmeler sıkışmaz, yazılar üst üste binmez; sayfa kayar.
'use strict';
const { serve, check, section, finish, openApp, tarayici, TARAYICI, fs, path, sleep } = require('./ortak');
const PORT = 8840;
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
const V28 = JSON.parse(fs.readFileSync(path.join(__dirname, 'veri', 'v28_kayit.json'), 'utf8'));
const TEMA_K = 'hisarTetik.v2.tema';
const GORUNUMLER = ['merkez', 'alistirma', 'gecmis', 'cihaz', 'kamera', 'menu', 'ayarlar', 'sensor'];
const UST = 47, ALT = 34;

// Açık görünümde başlığın ve en dıştaki grupların kenara uzaklığı (görünümün kendi kutusuna göre)
const HIZA = () => {
  const v = document.querySelector('main>.view:not([hidden])'), vr = v.getBoundingClientRect();
  const S = '.grp,.card,.k-kart,.k-liste,.mx,.sl,.h-stats,.rng,.prof,.streak';
  const gs = [...v.querySelectorAll(S)].filter(g => g.offsetParent && !g.parentElement.closest(S));
  const h1 = v.querySelector('h1');
  const sol = gs.map(g => Math.round(g.getBoundingClientRect().left - vr.left)), sag = gs.map(g => Math.round(vr.right - g.getBoundingClientRect().right));
  return { h1: h1 && h1.offsetParent ? Math.round(h1.getBoundingClientRect().left - vr.left) : null, ust: h1 ? Math.round(h1.getBoundingClientRect().top - document.getElementById('main').getBoundingClientRect().top) : null, n: gs.length, sol: Math.min(...sol), sag: Math.min(...sag),
    kenar: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--kenar')) };
};
// Yana taşan öge (yatay kaydırılan kapsayıcıların içi hariç)
const TASMA = () => { const W = document.documentElement.clientWidth, o = [];
  for (const e of document.querySelectorAll('#main *, .nav *')) { if (!e.offsetParent) continue; const r = e.getBoundingClientRect(); if (r.width < 1) continue;
    if (r.right <= W + 1 && r.left >= -1) continue;
    let p = e.parentElement, kayar = false; while (p && p !== document.body) { const c = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(c.overflowX) && p.id !== 'main') { kayar = true; break; } p = p.parentElement; }
    if (!kayar) o.push((e.id || (typeof e.className === 'string' && e.className) || e.tagName).toString().slice(0, 30) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
  return { o: o.slice(0, 4), docW: document.documentElement.scrollWidth, W }; };

// Ekranın bir noktasının rengi (ekran görüntüsünden; yardımcı boş sayfada çözülür)
async function renk(page, yrd, x, y) {
  const b = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
  return yrd.evaluate(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); }, b.toString('base64'));
}
const siyah = c => c[0] + c[1] + c[2] <= 6;

// Güvenli alanı taklit eden açılış: sayfa kaynağındaki env(safe-area-inset-top/bottom) değerleri sabit pikselle değiştirilir
async function guvenliAc(browser, tema) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(FAKE);
  await ctx.addInitScript(st => { try { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); } catch (e) {} }, Object.assign({}, V28.depo, { [TEMA_K]: tema }));
  let degisen = 0;
  await ctx.route('**/tetik/', async route => { const r = await route.fetch(); let s = await r.text();
    degisen = s.split('env(safe-area-inset-top,0px)').length - 1 + s.split('env(safe-area-inset-bottom,0px)').length - 1;
    s = s.split('env(safe-area-inset-top,0px)').join(UST + 'px').split('env(safe-area-inset-bottom,0px)').join(ALT + 'px');
    await route.fulfill({ response: r, body: s }); });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(`http://localhost:${PORT}/tetik/`); await page.waitForFunction(() => !!window.__hisar, null, { timeout: 15000 });
  const yrd = await ctx.newPage();
  await page.bringToFront();
  return { ctx, page, yrd, errs, degisen: () => degisen };
}

(async () => {
  const srv = await serve(PORT); const browser = await tarayici.launch();
  const depo = tema => Object.assign({}, V28.depo, { [TEMA_K]: tema });

  section('1) Kenar hizası: başlık ve gruplar aynı kenarda');
  for (const [w, h, beklenen] of [[320, 568, 16], [390, 844, 16], [1024, 768, 24], [1366, 1024, 24]]) {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo('koyu'), viewport: { width: w, height: h } });
    const kotu = [], ust = {}; let say = 0;
    for (const v of GORUNUMLER) { await page.evaluate(v => window.__hisar.showView(v), v); await sleep(200);
      const a = await page.evaluate(HIZA); say += a.n; ust[v] = a.ust;
      if (a.kenar !== beklenen || a.h1 !== beklenen || a.sol !== beklenen || a.sag !== beklenen || !a.n) kotu.push({ v, ...a }); }
    check(!kotu.length, `${w}×${h}: ${GORUNUMLER.length} ekranda başlık ve ${say} grup kenardan ${beklenen} px içeride, iki yanda eşit`, kotu.slice(0, 3));
    check(new Set(Object.values(ust)).size === 1, `${w}×${h}: büyük başlık her ekranda aynı yükseklikte (sekme değişince zıplamıyor)`, ust);
    check(!errs.length, `${w}×${h}: sayfa hatası yok`, errs.slice(0, 3));
    await ctx.close();
  }

  section('2) En dar telefon (320×568)');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo('koyu'), viewport: { width: 320, height: 568 } });
    const tasan = [];
    for (const v of GORUNUMLER) { await page.evaluate(v => window.__hisar.showView(v), v); await sleep(200);
      const t = await page.evaluate(TASMA); if (t.o.length || t.docW > t.W + 1) tasan.push({ v, ...t }); }
    check(!tasan.length, `${GORUNUMLER.length} ekranın hiçbiri yana taşmıyor`, tasan.slice(0, 3));
    await page.evaluate(() => window.__hisar.showView('gecmis')); await sleep(250);
    const oz = await page.evaluate(() => [...document.querySelectorAll('#v-gecmis .h-stats b')].filter(b => b.offsetParent).map(b => Math.round(b.getBoundingClientRect().bottom)));
    check(oz.length === 3 && Math.max(...oz) - Math.min(...oz) <= 1, 'Analiz özeti: üç sayı aynı hizada (başlık iki satıra bölünse de)', oz);
    const adlar = [];
    for (const v of ['cihaz', 'kamera']) { await page.evaluate(v => window.__hisar.showView(v), v); await sleep(200);
      adlar.push(...await page.evaluate(() => [...document.querySelectorAll('main>.view:not([hidden]) .k-kart>.k-satir')].filter(s => s.offsetParent && s.querySelector('.k-rozet')).map(s => { const b = s.querySelector('.k-st b'), r = s.querySelector('.k-rozet');
        return { ad: b.textContent, satir: Math.round(b.getBoundingClientRect().height / parseFloat(getComputedStyle(b).lineHeight)), rozetAltta: r.getBoundingClientRect().top >= b.getBoundingClientRect().bottom - 1 }; }))); }
    check(adlar.length >= 4 && adlar.every(a => a.satir === 1 && a.rozetAltta), `Cihaz ve Kamera kartlarında ad tek satırda, durum etiketi adın altında (${adlar.length} kart)`, adlar.filter(a => a.satir !== 1 || !a.rozetAltta).slice(0, 3));
    // kesilen yazı: üç noktayla biten ya da kutusuna sığmayan düğme / kutucuk yazısı kalmasın
    const kesik = [];
    for (const v of ['ayarlar', 'sensor']) { await page.evaluate(v => window.__hisar.showView(v), v); await sleep(200);
      kesik.push(...await page.evaluate(() => [...document.querySelectorAll('main>.view:not([hidden]) .mx-seg button, main>.view:not([hidden]) .kv3 .num, main>.view:not([hidden]) .kv3 .note')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth).map(e => (e.textContent || '').trim().slice(0, 24) + ' ' + e.scrollWidth + '>' + e.clientWidth))); }
    check(!kesik.length, 'Ayarlar ve Sensörler: seçim düğmelerinde ve ölçüm kutucuklarında kesilen yazı yok', kesik.slice(0, 4));
    // yazı tipi ölçüleri tarayıcıdan tarayıcıya birkaç px oynar (GitHub'daki Chromium'da yazı ~%5 geniş): en dar düğmede pay kalmalı
    await page.evaluate(() => window.__hisar.showView('ayarlar')); await sleep(200);
    const pay = await page.evaluate(() => [...document.querySelectorAll('#v-ayarlar .mx-seg.mode button')].filter(b => b.offsetParent).map(b => { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), k = b.getBoundingClientRect(); return { ad: b.textContent.trim(), boy: getComputedStyle(b).fontSize, pay: Math.round(Math.min(t.left - k.left, k.right - t.right) * 10) / 10 }; }));
    check(pay.length === 3 && pay.every(p => p.boy === '14px' && p.pay >= 2), `Atış türü seçimi: 14 px yazı, her düğmede yazının iki yanında en az 2 px pay (${pay.map(p => p.pay).join(' / ')} px)`, pay);
    await page.evaluate(() => window.__hisar.showView('sensor')); await sleep(200);
    const kutu = await page.evaluate(() => [...document.querySelectorAll('#v-sensor .kv3 .note')].filter(e => e.offsetParent && e.textContent.trim()).map(e => { const r = document.createRange(); r.selectNodeContents(e); return { ad: e.textContent.trim(), pay: Math.round((e.getBoundingClientRect().width - r.getBoundingClientRect().width) * 10) / 10 }; }));
    check(kutu.length >= 1 && kutu.every(k => k.pay >= 2), `Ölçüm kutucuğu notu: yazının yanında en az 2 px pay (${kutu.map(k => k.pay).join(' / ')} px)`, kutu);
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }
  {
    // 390 px'te durum etiketi adın yanında kalır (dar ekran kuralı yalnız ≤ 350 px)
    const { ctx, page } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo('koyu') });
    await page.evaluate(() => window.__hisar.showView('cihaz')); await sleep(200);
    const yan = await page.evaluate(() => [...document.querySelectorAll('#v-cihaz .k-kart>.k-satir')].filter(s => s.offsetParent && s.querySelector('.k-rozet')).map(s => { const b = s.querySelector('.k-st b'), r = s.querySelector('.k-rozet'); return r.getBoundingClientRect().left >= b.getBoundingClientRect().right - 1 && r.getBoundingClientRect().top < b.getBoundingClientRect().bottom; }));
    check(yan.length >= 2 && yan.every(Boolean), '390 px: durum etiketi adın yanında (değişmedi)', yan);
    const sifir = await page.evaluate(() => { const c = getComputedStyle(document.body, '::before'); return [c.content, c.height]; });
    check(sifir[0] !== 'none' && sifir[1] === '0px', 'Tarayıcıda güvenli alan yok: üst şerit sıfır yükseklikte, bir şey değişmiyor', sifir);
    await ctx.close();
  }

  section('3) iPhone ana ekran uygulaması: üst şerit siyah, alt boşluk bir kez (güvenli alan taklidi)');
  for (const tema of ['acik', 'koyu']) {
    const ad = tema === 'acik' ? 'Aydınlık' : 'Karanlık';
    const { ctx, page, yrd, errs, degisen } = await guvenliAc(browser, tema);
    const kok = await page.evaluate(() => { const c = getComputedStyle(document.documentElement), s = getComputedStyle(document.body, '::before'); return { ust: c.paddingTop, alt: c.paddingBottom, tema: document.documentElement.getAttribute('data-tema'), serit: [s.position, s.height, s.backgroundColor, +s.zIndex] }; });
    check(degisen() >= 3 && kok.ust === UST + 'px' && kok.alt === ALT + 'px' && kok.tema === tema, `${ad}: güvenli alan taklidi çalışıyor (üst ${UST}, alt ${ALT} px)`, { degisen: degisen(), ...kok });
    check(kok.serit[0] === 'fixed' && kok.serit[1] === UST + 'px' && kok.serit[2] === 'rgb(0, 0, 0)' && kok.serit[3] > 100, `${ad}: üst şerit sabit, ${UST} px, siyah ve bütün katmanların üstünde`, kok.serit);
    // açılış ekranı açıkken
    await sleep(500);
    let c = await renk(page, yrd, 195, 20), alti = await renk(page, yrd, 195, UST + 12);
    check(siyah(c), `${ad}: açılış ekranında saat/pil şeridi siyah`, c);
    if (tema === 'acik') check(alti[0] + alti[1] + alti[2] > 600, 'Aydınlık: şeridin altı aydınlık (tema gerçekten aydınlık)', alti);
    await page.evaluate(() => { try { window.__hisar.hideSplash(); } catch (e) {} }); await sleep(700);
    for (const v of ['merkez', 'gecmis']) { await page.evaluate(v => window.__hisar.showView(v), v); await sleep(250); c = await renk(page, yrd, 195, 20); check(siyah(c), `${ad}: ${v} ekranında şerit siyah`, c); }
    // alt pencere (ⓘ açıklaması) açıkken
    const acildi = await page.evaluate(() => { const b = [...document.querySelectorAll('[data-info]')].find(b => b.offsetParent); if (!b) return false; b.click(); return !document.getElementById('sheet').hidden; });
    await sleep(350); c = await renk(page, yrd, 195, 20);
    check(acildi && siyah(c), `${ad}: alt pencere açıkken şerit siyah`, { acildi, c });
    await page.evaluate(() => { const k = document.querySelector('#sheet [data-close]'); if (k) k.click(); }); await sleep(250);
    // tam ekran uyarı (ATEŞ) görünürken
    await page.evaluate(() => { const f = document.getElementById('flash'); f.textContent = 'ATEŞ'; f.className = 'flash go'; f.hidden = false; }); await sleep(150);
    c = await renk(page, yrd, 195, 20); const uyari = await renk(page, yrd, 20, UST + 40);
    check(siyah(c) && !siyah(uyari), `${ad}: tam ekran uyarı şeridi örtmüyor`, { c, uyari });
    await page.evaluate(() => { document.getElementById('flash').hidden = true; });
    // alt menü: düğmeler güvenli alanın hemen üstünde biter (boşluk iki kez eklenmez)
    await page.evaluate(() => window.__hisar.showView('merkez')); await sleep(200);
    const alt = await page.evaluate(() => { const n = document.querySelector('.nav').getBoundingClientRect(), d = [...document.querySelectorAll('.nav button')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect().bottom); return { ic: innerHeight, nav: Math.round(n.bottom), dugme: Math.round(Math.max(...d)) }; });
    check(alt.nav === alt.ic - ALT && alt.dugme === alt.ic - ALT, `${ad}: alt menünün düğmeleri ana ekran çizgisi payının (${ALT} px) hemen üstünde bitiyor`, alt);
    // oturum çubuğu (Başla / Bitir): aynı kural
    await page.evaluate(() => { const h = window.__hisar; h.selectSource('demo', true); h.openDrill('serbest'); }); await sleep(300);
    await page.click('#btnStart'); await page.waitForSelector('.s-bar', { state: 'visible', timeout: 8000 }).catch(() => {}); await sleep(300);
    const cubuk = await page.evaluate(() => { const s = document.querySelector('.s-bar'); if (!s || !s.offsetParent) return null; const r = s.getBoundingClientRect(), cs = getComputedStyle(s); return { ic: innerHeight, alt: Math.round(r.bottom), dolgu: cs.paddingBottom }; });
    check(cubuk && cubuk.alt === cubuk.ic - ALT && cubuk.dolgu === '10px', `${ad}: oturum çubuğu da payın hemen üstünde, kendi boşluğu 10 px`, cubuk);
    await page.click('#btnStop').catch(() => {}); await sleep(300);
    check(!errs.length, `${ad}: sayfa hatası yok`, errs.slice(0, 3));
    await ctx.close();
  }

  section('4) Dokunma tepkisi');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo('koyu') });
    await page.evaluate(() => window.__hisar.showView('alistirma')); await sleep(250);
    const orta = async sel => page.evaluate(sel => { const e = document.querySelector(sel), r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
    const sol = sel => page.evaluate(sel => +getComputedStyle(document.querySelector(sel)).opacity, sel);
    const bas = async sel => { const [x, y] = await orta(sel); await page.mouse.move(x, y); await page.mouse.down(); await sleep(260); const o = await sol(sel); await page.mouse.move(5, 5); await page.mouse.up(); await sleep(420); return [o, await sol(sel)]; };
    let [basili, sonra] = await bas('#chRow');
    check(basili <= 0.6 && sonra === 1, 'Liste satırı: basılıyken soluk, bırakınca eski hâlinde', { basili, sonra });
    check(await page.evaluate(() => !document.getElementById('v-alistirma').hidden), 'Parmak satırın dışında kaldırılınca alıştırma açılmıyor (yalnız görünüm değişti)');
    [basili, sonra] = await bas('.nav button[aria-selected="false"]');
    check(basili <= 0.6 && sonra === 1, 'Alt menü düğmesi: basılıyken soluk, bırakınca eski hâlinde', { basili, sonra });
    await page.evaluate(() => { document.querySelector('.nav button[aria-selected="false"]').disabled = true; });
    [basili, sonra] = await bas('.nav button[aria-selected="false"]');
    check(basili === 1 && sonra === 1, 'Kapalı düğme basınca değişmiyor', { basili, sonra });
    await page.evaluate(() => { document.querySelector('.nav button[aria-selected="false"]').disabled = false; });
    await page.evaluate(() => { const h = window.__hisar; h.selectSource('demo', true); h.openDrill('serbest'); }); await sleep(300);
    [basili, sonra] = await bas('#btnStart');
    check(basili > 0.6 && basili < 0.8 && sonra === 1, 'Başla düğmesi kendi basılı görünümünü koruyor', { basili, sonra });
    const dinleyici = await page.evaluate(() => /addEventListener\("touchstart"/.test(document.documentElement.innerHTML));
    check(dinleyici, 'iPhone için boş dokunma dinleyicisi sayfada (basılı görünüm orada da çalışsın)');
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('5) Açılış ekranı: kısa ekranda (yatay tutulan telefon) sıkışmaz, kayar');
  for (const [w, h] of [[844, 390], [568, 320], [390, 844], [320, 568]]) {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo('koyu'), viewport: { width: w, height: h }, keepSplash: true });
    await sleep(400);
    const a = await page.evaluate(() => { const s = document.getElementById('splash'), sr = s.getBoundingClientRect();
      const c = [...s.children].map(e => { const r = e.getBoundingClientRect(); return { ad: e.id || (e.className.baseVal || e.className), ust: Math.round(r.top + s.scrollTop), alt: Math.round(r.bottom + s.scrollTop), boy: r.height, akis: getComputedStyle(e).position !== 'absolute' }; }).filter(x => x.boy > 0).sort((x, y) => x.ust - y.ust);
      const ustuste = []; for (let i = 1; i < c.length; i++) if (c[i].ust < c[i - 1].alt - 1) ustuste.push(c[i - 1].ad + ' / ' + c[i].ad);
      const kesik = ['spConnect', 'srcStatus', 'spSkip'].filter(id => { const e = document.getElementById(id); return e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1; });
      const ak = c.filter(x => x.akis), go = document.getElementById('spConnect').getBoundingClientRect(), sk = document.getElementById('spSkip').getBoundingClientRect();
      return { n: c.length, ustuste, kesik, go: Math.round(go.height), skip: Math.round(sk.height), ilk: ak[0].ust, sonAkis: ak[ak.length - 1].alt, son: c[c.length - 1].alt, ic: Math.round(sr.height), kayar: s.scrollHeight }; });
    check(a.n === 7 && !a.ustuste.length && !a.kesik.length && a.go === 52 && a.skip >= 52, `${w}×${h}: düğmeler tam boyda (52 px), hiçbir öge üst üste binmiyor ya da kesilmiyor`, a);
    check(a.ilk >= 23 && a.son <= a.kayar - 20, `${w}×${h}: ilk ve son ögeye ulaşılıyor (kısa ekranda sayfa kayıyor)`, a);
    if (h >= 560) check(Math.abs(a.ilk - (a.ic - a.sonAkis)) <= 2 && a.kayar <= a.ic + 1, `${w}×${h}: uzun ekranda içerik sığıyor ve ortada, kaydırma yok`, a);
    // en alttaki düğmeye kaydırıp dokununca açılış ekranı kapanıyor
    await page.locator('#spSkip').scrollIntoViewIfNeeded(); await page.click('#spSkip'); await sleep(900);
    check(await page.evaluate(() => { const s = document.getElementById('splash'); return s.hidden || s.classList.contains('out'); }), `${w}×${h}: “Bağlanmadan devam et” çalışıyor`);
    check(!errs.length, `${w}×${h}: sayfa hatası yok`, errs.slice(0, 3));
    await ctx.close();
  }

  await browser.close(); srv.close();
  process.exit(finish('Düzen testi' + (TARAYICI === 'webkit' ? ' (WebKit)' : '')) ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
