// Kullanım testi (sürüm 48, "sorun avı"): uygulamayı baştan sona denerken bulunan takılmaların her biri için denetim.
//  1) Oturum ekranı: Başla, Dur ve Yeni oturum düğmeleri kaydırmadan görünür (360×640 ve 320×568 dahil); hedef kısa ekranda
//     küçülür, skor alt çubuğun üstünde kalır. iPhone ana ekran uygulamasının boşlukları (47 / 34 px) taklit edilerek de denenir.
//  2) Bildirim (toast) altındaki düğmeye basmayı engellemez.
//  3) Sensör bağlı değilken Başla: Bluetooth'u olmayan cihazda (iPhone'da Safari, ana ekran uygulaması) pencere nedeni yazar ve
//     sensörsüz deneme yolunu sunar; Deneme modu seçilince oturum başlar. Sensörler ekranında Bluetooth notu bir kez yazılır.
//  4) Yana taşma: uzun kaynak adresi (AKM kartı), 320 px'te Karşılaştır tablosu, 30 harfli boşluksuz atıcı / silah / grup adı.
//  5) Tepkisiz düğmeler: atış yokken iz oynatma, deneme modunda yön testi artık nedenini söyler.
//  6) Güvenlik uyarısı kutusu oturum ekranından çıkınca başka ekranın üstünde kalmaz.
//  7) Tarayıcıda geri tuşu: önce açık pencereyi, sayfayı, oturumu kapatır; ana ekranda bir şey açık değilken uygulamadan çıkar.
//  8) Yarıda kalan oturumun süresi son atışın zamanından alınır (0 sn görünmez).
//  9) Yedek: dışa aktarılan dosya yeni kurulumda içe aktarılınca oturumlar, atıcılar, gruplar, silahlar ve kişisel ayarlar gelir;
//     cihaza bağlı ayarlar gelmez; ikinci kez içe aktarmak çoğaltmaz; dolu kurulumun ayarları değişmez; bozuk dosya uyarır.
'use strict';
const { serve, check, section, finish, openApp, tarayici, TARAYICI, fs, path, sleep } = require('./ortak');
const PORT = 8841;
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
const V28 = JSON.parse(fs.readFileSync(path.join(__dirname, 'veri', 'v28_kayit.json'), 'utf8'));
const TEMA_K = 'hisarTetik.v2.tema', META_K = 'hisarTetik.v2.meta';
const UST = 47, ALT = 34;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';

const kutu = sel => { const e = document.querySelector(sel); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
const gorunur = (k, ic) => !!k && k[0] >= 0 && k[1] <= ic + 0.5;
const atisBekle = async (page, n, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(n => { const s = window.__hisar.cur.sess; return !!s && s.shots.length >= n; }, n)) return true; await sleep(200); } return false; };
const demo = page => page.evaluate(() => { const h = window.__hisar; h.selectSource('demo', true); h.S.autoShot = true; });
const tasma = () => { const m = document.getElementById('main'); return { sw: m.scrollWidth, cw: m.clientWidth, doc: document.documentElement.scrollWidth, ic: innerWidth }; };
const tasmaYok = t => t.sw <= t.cw + 1 && t.doc <= t.ic + 1;

// Güvenli alanı taklit eden açılış (bkz. duzen_testi.js): env(safe-area-inset-top/bottom) sabit pikselle değiştirilir
async function guvenliAc(browser, opt = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }, opt.ctx || {}));
  for (const s of opt.init || []) await ctx.addInitScript(s);
  await ctx.addInitScript(st => { try { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); } catch (e) {} }, Object.assign({}, V28.depo, { [TEMA_K]: 'koyu' }));
  if (opt.guvenli) await ctx.route('**/tetik/', async route => { const r = await route.fetch(); let s = await r.text();
    s = s.split('env(safe-area-inset-top,0px)').join(UST + 'px').split('env(safe-area-inset-bottom,0px)').join(ALT + 'px'); await route.fulfill({ response: r, body: s }); });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(`http://localhost:${PORT}/tetik/`); await page.waitForFunction(() => !!window.__hisar, null, { timeout: 15000 });
  await page.evaluate(() => { try { window.__hisar.hideSplash(); } catch (e) {} }); await sleep(600);
  return { ctx, page, errs };
}

(async () => {
  const srv = await serve(PORT); const browser = await tarayici.launch();
  const depo = ek => Object.assign({}, V28.depo, { [TEMA_K]: 'koyu' }, ek || {});

  section('1) Oturum ekranı: Başla, Dur ve Yeni oturum kaydırmadan görünür');
  for (const [w, h, guvenli] of [[390, 844, false], [390, 844, true], [360, 640, false], [320, 568, false]]) {
    const ad = `${w}×${h}${guvenli ? ' (iPhone ana ekran boşluklarıyla)' : ''}`;
    const { ctx, page, errs } = guvenli ? await guvenliAc(browser, { init: [FAKE], guvenli: true }) : await openApp(browser, { port: PORT, init: [FAKE], storage: depo(), viewport: { width: w, height: h } });
    const alt = guvenli ? h - ALT : h;                         // görünen alanın alt sınırı
    for (const drill of ['serbest', 'zamanlayici']) {
      await demo(page); await page.evaluate(d => window.__hisar.openDrill(d), drill); await sleep(350);
      const once = await page.evaluate(k => ({ ic: innerHeight, basla: (0, eval)('(' + k + ')')('#btnStart'), kaydi: document.getElementById('main').scrollTop }), kutu.toString());
      check(once.kaydi === 0 && gorunur(once.basla, alt), `${ad}, ${drill}: Başla düğmesi kaydırmadan görünüyor`, once);
      await page.click('#btnStart'); const geldi = await atisBekle(page, 2);
      // sonuç kartının giriş hareketi bitsin (sonsuz dönen hareketler beklenmez; en çok 1,5 sn)
      await page.evaluate(() => Promise.race([new Promise(r => setTimeout(r, 1500)), Promise.all(document.getAnimations().filter(a => { try { return a.effect.getComputedTiming().iterations !== Infinity; } catch (e) { return false; } }).map(a => a.finished.catch(() => {})))]));
      const canli = await page.evaluate(k => { const K = (0, eval)('(' + k + ')'); const sk = document.querySelector('#skorCauses .hd-skor b'); const r = sk && sk.getClientRects().length ? sk.getBoundingClientRect() : null;
        return { dur: K('#btnStop'), cubuk: K('.s-bar'), hedef: K('#ring'), skor: r ? [Math.round(r.top), Math.round(r.bottom)] : null, kaydi: document.getElementById('main').scrollTop, panel: !document.getElementById('drillPanel').hidden, hedefEn: Math.round(document.getElementById('ring').getBoundingClientRect().width) }; }, kutu.toString());
      check(geldi && canli.kaydi === 0 && gorunur(canli.dur, alt) && canli.cubuk && canli.cubuk[1] === alt, `${ad}, ${drill}: oturum sürerken Dur düğmesi görünüyor, alt çubuk ekranın altında`, canli);
      // 568 px boyundaki ekranda alıştırma paneli açıkken hedef en küçük boyunda (200 px) kalır; skor için biraz kaydırmak gerekir
      if (h < 600 && canli.panel) check(canli.hedef && canli.hedefEn === 200 && canli.hedef[1] <= canli.cubuk[0] + 1, `${ad}, ${drill}: en kısa ekranda hedef en küçük boyunda (200 px) ve alt çubuğun üstünde`, canli);
      else check(canli.hedef && canli.skor && canli.hedef[1] <= canli.cubuk[0] + 1 && canli.skor[1] <= canli.cubuk[0] + 1 && canli.hedefEn >= 200, `${ad}, ${drill}: hedef ve skor alt çubuğun üstünde sığıyor (hedef ${canli.hedefEn} px)`, canli);
      if (drill === 'zamanlayici') check(canli.panel, `${ad}: zamanlayıcıda alıştırma paneli açık (hedef buna göre küçülür)`, canli);
      await page.click('#btnStop'); await sleep(1500);
      const bitti = await page.evaluate(k => ({ yeni: (0, eval)('(' + k + ')')('#btnStop'), yazi: document.querySelector('#btnStop span').textContent, kaydi: document.getElementById('main').scrollTop }), kutu.toString());
      check(/Yeni oturum/.test(bitti.yazi) && gorunur(bitti.yeni, alt), `${ad}, ${drill}: bitince Yeni oturum düğmesi görünüyor`, bitti);
    }
    check(!errs.length, `${ad}: sayfa hatası yok`, errs.slice(0, 3));
    await ctx.close();
  }
  {
    // uzun özet (çok atış): alt çubuk içerik kayarken de yerinde
    const { ctx, page } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo() });
    await page.evaluate(() => { const h = window.__hisar; const s = h.sessions.find(x => !x.sample); const o = JSON.parse(JSON.stringify(s)); for (let i = 0; i < 30; i++) { const q = JSON.parse(JSON.stringify(s.shots[i % s.shots.length])); q.n = s.shots.length + i + 1; o.shots.push(q); } o.id = 'uzun1'; h.sessions.unshift(o); h.openReview(o); h.setSub('ozet'); }); await sleep(400);
    const u = await page.evaluate(k => { const m = document.getElementById('main'); const K = (0, eval)('(' + k + ')'); const a = K('#btnStop'); m.scrollTop = 300; const b = K('#btnStop'); return { uzun: m.scrollHeight > m.clientHeight + 200, ic: innerHeight, a, b }; }, kutu.toString());
    check(u.uzun && gorunur(u.a, u.ic) && gorunur(u.b, u.ic) && u.a[1] === u.b[1], 'Uzun özette alt çubuk kaydırırken de ekranın altında', u);
    await ctx.close();
  }

  section('2) Bildirim altındaki düğmeye basmayı engellemez');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo() });
    await page.evaluate(() => { const h = window.__hisar; h.openDrill('serbest'); h.setSub('iz'); }); await sleep(300);
    await page.click('#btnReplay'); await sleep(200);
    const t = await page.evaluate(() => { const e = document.getElementById('toast'), r = e.getBoundingClientRect(); const u = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { yazi: e.hidden ? null : e.textContent, pe: getComputedStyle(e).pointerEvents, ust: u ? (u.id || u.className || u.tagName) : null, toastMi: u === e }; });
    check(t.yazi === 'Henüz atış yok.', 'Atış yokken "İzi oynat" nedenini söylüyor', t);
    check(t.pe === 'none' && !t.toastMi, 'Bildirimin olduğu noktada dokunuş alttaki ögeye gidiyor', t);
    await page.evaluate(() => window.__hisar.toastSil()); await page.click('#btnReplayAll'); await sleep(150);
    check((await page.evaluate(() => window.__hisar.toastSon())).includes('Henüz atış yok.'), 'Atış yokken "Bütün izleri oynat" da nedenini söylüyor');
    // bildirim görünürken altındaki düğme çalışıyor: Eğitim'de bildirimin tam altına denk gelen satıra dokunulur
    await page.evaluate(() => { const h = window.__hisar; h.showView('alistirma'); h.flash && 0; }); await sleep(250);
    await page.evaluate(() => { document.getElementById('toast').textContent = 'Deneme bildirimi: bu yazı altındaki satırı örtüyor.'; document.getElementById('toast').hidden = false; });
    const nokta = await page.evaluate(() => { const r = document.getElementById('toast').getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const m = document.getElementById('main');
      for (let k = 0; k <= 900; k += 20) { m.scrollTop = k; const u = document.elementFromPoint(x, y); const b = u && u.closest('button.li'); if (b) return { x, y, kaydi: k, dugme: b.dataset.drill || ('ders ' + b.dataset.lesson) }; }   // bildirimin tam altına bir satır gelene kadar kaydır
      return { x, y, dugme: null }; });
    await page.mouse.click(nokta.x, nokta.y); await sleep(400);
    const sonra = await page.evaluate(() => ({ g: window.__hisar.curView, sayfa: window.__hisar.pages.length, pencere: !document.getElementById('sheet').hidden }));
    check(nokta.dugme && (sonra.g === 'oturum' || sonra.sayfa > 0), 'Bildirim görünürken tam altındaki satıra dokununca satır açılıyor', { nokta, sonra });
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('3) Sensör bağlı değilken Başla');
  {
    // Bluetooth'u olan tarayıcı, sensör bağlı değil
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo() });
    await page.evaluate(() => { const h = window.__hisar; h.selectSource('sensor', false); h.openDrill('serbest'); }); await sleep(300);
    await page.click('#btnStart'); await sleep(350);
    let p = await page.evaluate(() => ({ baslik: document.getElementById('sheet').hidden ? null : document.getElementById('sheetTitle').textContent, baglan: !!document.querySelector('#sheetBody #ncGo'), demo: !!document.querySelector('#sheetBody #ncDemo'), tel: !!document.querySelector('#sheetBody #ncPhone'), yazi: document.getElementById('sheetBody').innerText }));
    check(p.baslik === 'Sensör bağlı değil' && p.baglan && p.demo && p.tel && /BEKLİYOR/.test(p.yazi), 'Bluetooth varken: Bağlan düğmesi ve sensörsüz iki seçenek', p);
    await page.click('#ncDemo'); const geldi = await atisBekle(page, 1);
    p = await page.evaluate(() => { const h = window.__hisar; return { kaynak: h.source, src: h.cur.sess.src, pencere: !document.getElementById('sheet').hidden, etiket: document.getElementById('sessTags').innerText }; });
    check(geldi && p.kaynak === 'demo' && p.src === 'demo' && !p.pencere && /Deneme/.test(p.etiket), 'Deneme modu seçilince oturum hemen başlıyor, "kaydedilmez" etiketi görünüyor', p);
    await page.click('#btnStop'); await sleep(1400);
    check(await page.evaluate(() => !window.__hisar.sessions.some(s => s.src === 'demo' && !s.sample)), 'Deneme oturumu geçmişe kaydedilmiyor');
    await page.evaluate(() => { const h = window.__hisar; h.selectSource('sensor', false); h.openDrill('serbest'); }); await sleep(300);
    await page.click('#btnStart'); await sleep(350); await page.click('#ncPhone'); await sleep(500);
    p = await page.evaluate(() => { const h = window.__hisar; return { kaynak: h.source, aktif: !!(h.cur.run && h.cur.run.active), pencere: !document.getElementById('sheet').hidden, bildirim: h.toastSon().slice(-1)[0] }; });
    check(p.kaynak === 'phone' && !p.aktif && !p.pencere && /Telefonun sensörü seçildi/.test(p.bildirim || ''), 'Telefonun sensörü seçilince kaynak değişiyor, oturum kendiliğinden başlamıyor', p);
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }
  {
    // iPhone'da Safari / ana ekran uygulaması: Bluetooth yok
    const { ctx, page, errs } = await guvenliAc(browser, { ctx: { userAgent: IPHONE, hasTouch: true, isMobile: true },
      init: [() => { try { Object.defineProperty(Navigator.prototype, 'bluetooth', { get: () => undefined, configurable: true }); } catch (e) {} }] });
    check(await page.evaluate(() => !navigator.bluetooth), 'iPhone taklidi: bu tarayıcıda Bluetooth yok');
    await page.evaluate(() => window.__hisar.openDrill('serbest')); await sleep(300);
    await page.click('#btnStart'); await sleep(350);
    let p = await page.evaluate(() => ({ baslik: document.getElementById('sheet').hidden ? null : document.getElementById('sheetTitle').textContent, baglan: !!document.querySelector('#sheetBody #ncGo'), demo: !!document.querySelector('#sheetBody #ncDemo'), tel: !!document.querySelector('#sheetBody #ncPhone'), yazi: document.getElementById('sheetBody').innerText }));
    check(p.baslik === 'Sensör bağlı değil' && !p.baglan && p.demo && p.tel && /ana ekrana eklenen uygulama/.test(p.yazi) && /Bluefy/.test(p.yazi), 'iPhone: boşa çıkan Bağlan düğmesi yok; neden ve Bluefy yolu yazıyor, sensörsüz seçenekler var', p);
    await page.click('#ncDemo'); const geldi = await atisBekle(page, 1);
    check(geldi && await page.evaluate(() => window.__hisar.source === 'demo'), 'iPhone: Deneme moduyla oturum başlıyor');
    await page.click('#btnStop'); await sleep(1200);
    await page.evaluate(() => { const h = window.__hisar; h.selectSource('sensor', false); h.showView('sensor'); }); await sleep(350);
    const kac = await page.evaluate(() => (document.getElementById('v-sensor').innerText.match(/Bluetooth'a bağlanamaz/g) || []).length);
    check(kac === 1, 'Sensörler ekranında Bluetooth notu bir kez yazıyor', kac);
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('4) Yana taşma');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo() });
    await page.evaluate(() => { const h = window.__hisar; h.showView('ayarlar'); h.openSetPage('silah'); h.openSilahKart('AKM (AK-47)'); }); await sleep(300);
    let t = await page.evaluate(tasma); const baglanti = await page.evaluate(() => [...document.querySelectorAll('#main a')].filter(a => a.getClientRects().length).length);
    check(baglanti >= 1 && tasmaYok(t), 'AKM kartı: uzun kaynak adresi bölünüyor, sayfa yana kaymıyor', t);
    await ctx.close();
    const b = await openApp(browser, { port: PORT, init: [FAKE], storage: depo(), viewport: { width: 320, height: 568 } });
    await b.page.evaluate(() => { const h = window.__hisar; h.showView('gecmis'); document.getElementById('hCompare').click(); }); await sleep(300);
    t = await b.page.evaluate(tasma); check(tasmaYok(t), '320 px: Karşılaştır tablosu ekrana sığıyor', t);
    await b.ctx.close();
    // en uzun adlar: 30 harf, boşluksuz, geniş harf
    const meta = JSON.parse(V28.depo[META_K]); const AD = 'W'.repeat(30);
    meta.settings.profiles = [{ id: 'p1', ad: AD }, { id: 'pa', ad: 'M'.repeat(30) }]; meta.settings.prof = 'p1'; meta.settings.groups = [{ id: 'g1', ad: AD, uyeler: ['p1', 'pa'] }]; meta.settings.weapons = [{ ad: AD, tip: 'pistol' }]; meta.settings.weaponName = AD;
    for (const [w, h] of [[390, 844], [320, 568]]) {
      const c = await openApp(browser, { port: PORT, init: [FAKE], storage: depo({ [META_K]: JSON.stringify(meta) }), viewport: { width: w, height: h } });
      const kotu = []; const bak = async ad => { await sleep(180); const x = await c.page.evaluate(tasma); if (!tasmaYok(x)) kotu.push({ ad, ...x }); };
      for (const v of ['merkez', 'alistirma', 'gecmis', 'cihaz', 'menu', 'ayarlar', 'sensor']) { await c.page.evaluate(v => window.__hisar.showView(v), v); await bak(v); }
      await c.page.evaluate(() => window.__hisar.openDrill('serbest')); await bak('oturum öncesi');
      await c.page.evaluate(() => { const h = window.__hisar; h.showView('gecmis'); h.openGroups(); }); await bak('gruplar');
      await c.page.evaluate(() => { const g = document.querySelector('[data-g]'); if (g) g.click(); }); await bak('grup');
      for (const p of ['profil', 'silah']) { await c.page.evaluate(p => { const h = window.__hisar; h.closePages(); h.showView('ayarlar'); h.openSetPage(p); }, p); await bak('sayfa ' + p); }
      check(!kotu.length, `${w}×${h}: 30 harfli boşluksuz atıcı, silah ve grup adıyla 12 ekranın hiçbiri yana kaymıyor`, kotu.slice(0, 3));
      await c.ctx.close();
    }
    const d = await openApp(browser, { port: PORT, init: [FAKE], storage: depo() });
    await d.page.evaluate(() => { window.__hisar.showView('ayarlar'); document.getElementById('profPick').click(); }); await sleep(300);
    const acik = await d.page.evaluate(() => !!document.querySelector('#sheetBody #ppNew'));
    if (acik) { await d.page.evaluate(() => { const e = document.querySelector('#ppNew'); e.removeAttribute('maxlength'); e.value = 'Z'.repeat(80); document.querySelector('#ppAdd').click(); }); await sleep(250); }
    const en = await d.page.evaluate(() => Math.max(...window.__hisar.S.profiles.map(p => p.ad.length)));
    check(acik && en === 30, 'Atıcı adı her yoldan en çok 30 harf', { acik, en });
    check(!errs.length && !d.errs.length, 'Sayfa hatası yok', errs.concat(d.errs).slice(0, 3));
    await d.ctx.close();
  }

  section('5) Deneme modunda yön testi nedenini söylüyor; 6) uyarı kutusu başka ekranda kalmıyor');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo() });
    await demo(page);
    await page.evaluate(() => { const h = window.__hisar; h.toastSil(); h.showView('sensor'); }); await sleep(300);
    const etkin = await page.evaluate(() => !document.getElementById('snAxis').disabled);
    await page.click('#snAxis'); await sleep(150);
    const ts = await page.evaluate(() => window.__hisar.toastSon());
    check(etkin && ts.some(t => /Deneme modunda yön testi yapılmaz/.test(t)) && await page.evaluate(() => document.getElementById('sheet').hidden), 'Deneme modunda Sensörler › Yön testi nedenini söylüyor (önceden hiçbir şey olmuyordu)', ts);
    await page.evaluate(() => { const h = window.__hisar; h.closePages(); h.S.mode = 'kuru'; h.openDrill('serbest'); }); await sleep(200);
    const acik = await page.evaluate(() => !document.getElementById('warnbox').hidden);
    await page.evaluate(() => window.__hisar.showView('sensor')); await sleep(100);
    const sonra = await page.evaluate(() => document.getElementById('warnbox').hidden);
    check(acik && sonra, 'Güvenlik uyarısı oturum ekranında çıkıyor, başka ekrana geçince hemen kapanıyor', { acik, sonra });
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('7) Tarayıcıda geri tuşu');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo() });
    await demo(page);
    const dur = () => page.evaluate(() => ({ g: window.__hisar.curView, sayfa: window.__hisar.pages.length, pencere: !document.getElementById('sheet').hidden, aktif: !!(window.__hisar.cur.run && window.__hisar.cur.run.active) }));
    const geri = async () => { await page.goBack().catch(() => {}); await sleep(400); return page.url().startsWith('http') ? dur() : null; };
    await page.click('.nav button[data-view="menu"]'); await sleep(250);
    await page.evaluate(() => { [...document.querySelectorAll('#v-menu button')].find(x => /^Ayarlar/.test(x.textContent.trim())).click(); }); await sleep(250);
    await page.click('#sPick'); await sleep(250); await page.click('.pick .sk'); await sleep(250);
    let d = await dur(); check(d.g === 'ayarlar' && d.sayfa === 2, 'Hazırlık: Ayarlar › Silahını seç › Silah kartı açık', d);
    d = await geri(); check(d && d.sayfa === 1, 'Geri: silah kartı kapanıyor', d);
    d = await geri(); check(d && d.sayfa === 0 && d.g === 'ayarlar', 'Yine geri (dokunmadan): Silahını seç sayfası kapanıyor', d);
    await page.click('#v-ayarlar [data-info]'); await sleep(250);
    d = await dur(); const acikti = d.pencere; d = await geri(); check(acikti && d && !d.pencere && d.g === 'ayarlar', 'Açık pencere varken geri: pencere kapanıyor, ekran aynı', d);
    d = await geri(); check(d && d.g === 'merkez', 'Geri: ana ekrana dönüyor', d);
    // oturum sürerken geri: onay penceresi
    await page.click('.nav button[data-view="alistirma"]'); await sleep(250); await page.click('#v-alistirma .li[data-drill="serbest"]'); await sleep(350); await page.click('#btnStart'); await sleep(600);
    d = await geri(); const baslik = await page.evaluate(() => document.getElementById('sheetTitle').textContent);
    check(d && d.aktif && d.pencere && baslik === 'Oturumu bitir', 'Oturum sürerken geri: oturum durmuyor, "Oturumu bitir" diye soruyor', { d, baslik });
    await page.evaluate(() => { [...document.querySelectorAll('#sheetBody button')].find(x => /Durdur/.test(x.textContent)).click(); }); await sleep(1500);
    d = await geri(); check(d && d.g === 'alistirma', 'Oturum bitince geri: Eğitim sekmesine dönüyor', d);
    d = await geri(); check(d && d.g === 'merkez', 'Geri: ana ekran', d);
    d = await geri(); check(d === null, 'Ana ekranda açık bir şey yokken geri: uygulamadan çıkıyor (tarayıcının olağan davranışı)', page.url());
    check(!errs.filter(e => !/getUserMedia/.test(e)).length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('8) Yarıda kalan oturumun süresi');
  {
    const k = Object.keys(V28.depo).find(x => /\.s\./.test(x)); const s = JSON.parse(V28.depo[k]); s.dur = 0; s.extra = {}; s.shots.forEach((q, i) => { q.at = 4000 + i * 3500; });
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: depo({ [k]: JSON.stringify(s) }) });
    const r = await page.evaluate(id => { const x = window.__hisar.sessions.find(o => o.id === id); return { dur: x && x.dur, depoda: JSON.parse(localStorage.getItem('hisarTetik.v2.s.' + id)).dur }; }, s.id);
    const beklenen = Math.round((4000 + (s.shots.length - 1) * 3500) / 1000);
    check(r.dur === beklenen && r.depoda === beklenen, `Süresi 0 kalan oturumun süresi son atıştan alınıyor (${beklenen} sn) ve kaydediliyor`, r);
    await page.evaluate(id => { const h = window.__hisar; h.openReview(h.sessions.find(o => o.id === id)); h.setSub('ozet'); }, s.id); await sleep(300);
    const ozet = await page.evaluate(() => document.getElementById('sv-ozet').innerText.replace(/\s+/g, ' '));
    check(ozet.includes('Toplam Süre ' + beklenen + ' sn'), 'Özette süre 0 değil', ozet.slice(0, 120));
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('9) Yedek: dışa aktar, yeni kurulumda içe aktar');
  {
    const os = require('os'); const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'tetik-yedek-'));
    const meta = JSON.parse(V28.depo[META_K]);
    Object.assign(meta.settings, { profiles: [{ id: 'p1', ad: 'Üsteğmen Kaya' }, { id: 'pa', ad: 'Er Ali' }, { id: 'pb', ad: 'Er Veli' }], prof: 'p1', groups: [{ id: 'g1', ad: '1. Tim', uyeler: ['p1', 'pa', 'pb'] }],
      weapons: [{ ad: 'Özel Tabanca', tip: 'pistol' }], hand: 'L', dist: 50, par: 3.5, plan: { days: [1, 3, 5], goal: 80 }, lastSensor: 'HISAR-SENSOR', dset: { serbest: { shots: 20 } } });
    meta.settings.mount.sensor.B = [0, 0, 1]; meta.settings.mount.sensor.at = 12345;
    const a = await openApp(browser, { port: PORT, init: [FAKE], storage: depo({ [META_K]: JSON.stringify(meta) }) });
    await a.page.evaluate(() => { const h = window.__hisar; h.showView('ayarlar'); h.openSetPage('veri'); }); await sleep(300);
    const [inen] = await Promise.all([a.page.waitForEvent('download'), a.page.click('#dExp')]);
    const dosya = path.join(klasor, 'yedek.json'); await inen.saveAs(dosya);
    const yedek = JSON.parse(fs.readFileSync(dosya, 'utf8')); const kac = yedek.sessions.length;
    check(yedek.app === 'hisar-tetik' && kac >= 2 && yedek.settings.groups.length === 1 && /^hisar-tetik-\d{4}-\d\d-\d\d\.json$/.test(inen.suggestedFilename()), `Dışa aktarılan dosyada ${kac} oturum, grup ve ayarlar var`, { ad: inen.suggestedFilename(), kac });
    await a.ctx.close();
    // yeni kurulum: depo boş
    const b = await openApp(browser, { port: PORT, init: [FAKE], storage: { [TEMA_K]: 'koyu' } });
    const durum = () => b.page.evaluate(() => { const h = window.__hisar, S = h.S; return { oturum: h.sessions.filter(s => !s.sample).length, ornek: h.sessions.filter(s => s.sample).length, atici: S.profiles.map(p => p.id + ':' + p.ad), grup: (S.groups || []).map(g => g.ad + ':' + g.uyeler.join('+')), silah: (S.weapons || []).map(w => w.ad), el: S.hand, mesafe: S.dist, par: S.par, plan: S.plan, dset: S.dset, secili: S.prof, sensor: S.lastSensor, yon: S.mount.sensor.B, bildirim: h.toastSon().slice(-1)[0] }; });
    await b.page.evaluate(() => { const h = window.__hisar; h.showView('ayarlar'); h.openSetPage('veri'); }); await sleep(300);
    await b.page.setInputFiles('#dImp', dosya); await sleep(700);
    let d = await durum();
    check(d.oturum === kac, `Yeni kurulum: ${kac} oturumun hepsi geldi`, d.oturum);
    check(d.atici.join() === 'p1:Üsteğmen Kaya,pa:Er Ali,pb:Er Veli' && d.secili === 'p1', 'Atıcılar adlarıyla geldi (oturumu olmayan grup üyesi de; ilk atıcının adı da)', d.atici);
    check(d.grup.join() === '1. Tim:p1+pa+pb' && d.silah.join() === 'Özel Tabanca', 'Grup üyeleriyle ve elle eklenen silah geldi', { grup: d.grup, silah: d.silah });
    check(d.el === 'L' && d.mesafe === 50 && d.par === 3.5 && d.plan.goal === 80 && d.plan.days.join() === '1,3,5' && d.dset.serbest && d.dset.serbest.shots === 20, 'Kişisel ayarlar geldi: el, mesafe, par süresi, eğitim programı, alıştırma ayarı', d);
    check(!d.sensor && !d.yon, 'Cihaza bağlı ayarlar alınmadı: sensör eşleşmesi ve montaj yönü yeni telefonda yeniden yapılır', { sensor: d.sensor, yon: d.yon });
    check(new RegExp('^' + kac + ' oturum, 2 atıcı, 1 grup içe aktarıldı\\. Ayarlar da yedekten alındı\\.').test(d.bildirim || ''), 'Bildirim neyin geldiğini söylüyor', d.bildirim);
    await b.page.reload(); await b.page.waitForFunction(() => !!window.__hisar, null, { timeout: 15000 }); await sleep(400);
    await b.page.evaluate(() => { const h = window.__hisar; h.hideSplash(); h.showView('ayarlar'); h.openSetPage('veri'); }); await sleep(300);
    await b.page.setInputFiles('#dImp', dosya); await sleep(600);
    const d2 = await durum();
    check(d2.oturum === kac && d2.atici.length === 3 && d2.grup.length === 1 && d2.silah.length === 1 && /^0 oturum içe aktarıldı\./.test(d2.bildirim || ''), 'Aynı dosya ikinci kez içe aktarılınca hiçbir şey çoğalmıyor', d2);
    await b.ctx.close();
    // dolu kurulum: kendi ayarları korunur, yalnız yeni oturumlar, atıcılar, gruplar eklenir
    const y2 = JSON.parse(JSON.stringify(yedek)); y2.sessions.forEach(s => { s.id = s.id + 'z'; s.who = 'pa'; }); const dosya2 = path.join(klasor, 'yedek2.json'); fs.writeFileSync(dosya2, JSON.stringify(y2));
    const c = await openApp(browser, { port: PORT, init: [FAKE], storage: depo() });
    const once = await c.page.evaluate(() => ({ el: window.__hisar.S.hand, mesafe: window.__hisar.S.dist, oturum: window.__hisar.sessions.filter(s => !s.sample).length, ad: window.__hisar.S.profiles[0].ad }));
    await c.page.evaluate(() => { const h = window.__hisar; h.showView('ayarlar'); h.openSetPage('veri'); }); await sleep(300);
    await c.page.setInputFiles('#dImp', dosya2); await sleep(700);
    const s3 = await c.page.evaluate(() => { const h = window.__hisar, S = h.S; return { el: S.hand, mesafe: S.dist, oturum: h.sessions.filter(s => !s.sample).length, ad: S.profiles[0].ad, atici: S.profiles.length, grup: S.groups.length, pa: h.sessions.filter(s => s.who === 'pa').length, bildirim: h.toastSon().slice(-1)[0] }; });
    check(s3.oturum === once.oturum + kac && s3.pa === kac && s3.atici === 3 && s3.grup === 1, 'Dolu kurulum: yeni oturumlar, atıcılar ve grup eklendi', s3);
    check(s3.el === once.el && s3.mesafe === once.mesafe && s3.ad === once.ad && !/Ayarlar da/.test(s3.bildirim || ''), 'Dolu kurulum: kendi ayarları ve atıcı adı değişmedi', { once, s3 });
    const bozuk = path.join(klasor, 'bozuk.json'); fs.writeFileSync(bozuk, '{"app":"baska","sessions":5');
    await c.page.setInputFiles('#dImp', bozuk); await sleep(400);
    check(/Dosya okunamadı/.test(await c.page.evaluate(() => window.__hisar.toastSon().slice(-1)[0])) && await c.page.evaluate(() => window.__hisar.sessions.filter(s => !s.sample).length) === s3.oturum, 'Bozuk dosya: anlaşılır uyarı, veriler değişmedi');
    check(!a.errs.length && !b.errs.length && !c.errs.length, 'Sayfa hatası yok', a.errs.concat(b.errs, c.errs).slice(0, 3));
    await c.ctx.close(); fs.rmSync(klasor, { recursive: true, force: true });
  }

  await browser.close(); srv.close();
  process.exit(finish('Kullanım testi' + (TARAYICI === 'webkit' ? ' (WebKit)' : '')) ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
