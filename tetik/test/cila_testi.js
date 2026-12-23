// Cila testi (sürüm 51): baştan sona elden geçirmede düzeltilen küçük ama göze batan şeyler geri gelmesin.
//  1) Metinler: artık olmayan "Sensör sekmesi"ne yönlendirme yok; hitap her yerde "sen"; yol tarifleri gerçek menülerle aynı.
//  2) Ayarlar'daki satırın adı ile açtığı sayfanın başlığı aynı yazılır.
//  3) Ayarı olmayan alıştırmada "Varsayılana dön" düğmesi yok; ayarı olanda var.
//  4) Kontrol Merkezi: giriş yapılmamışken Hisar 360 çağrısı en altta; giriş yapılınca hesap satırı üstte.
//  5) Başlamadan önceki ekran: bu hafta atış yoksa boş "Bu hafta" satırı yok; atış varsa var.
//  6) Silahını seç: listeler öbür listeler gibi yuvarlak grubun içinde.
//  7) Yedek alınırken sayfada görünür bir bağlantı kalmıyor.
//  8) Sessiz kalan düğme yok: kamera kapalıyken yakınlaştırma, cihaz konuşamıyorken "Sesi dinle" nedenini söyler.
'use strict';
const { serve, check, section, finish, openApp, tarayici, fs, path, sleep, ROOT } = require('./ortak');
const PORT = 8848;
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
const V28 = JSON.parse(fs.readFileSync(path.join(__dirname, 'veri', 'v28_kayit.json'), 'utf8'));

// Kaynaktaki kullanıcıya görünen yazılar: açıklama satırları ve satır sonu açıklamaları atılır
function yazilar() {
  const src = fs.readFileSync(path.join(ROOT, 'tetik', 'src', 'app.html'), 'utf8').split('\n'); const o = [];
  src.forEach((l, i) => { const t = l.trimStart(); if (t.startsWith('//') || t.startsWith('/*') || t.startsWith('*')) return;
    let son = l.length; for (let k = l.indexOf('//'); k >= 0; k = l.indexOf('//', k + 2)) { const once = l.slice(0, k); if (l[k - 1] !== ':' && (once.split('"').length - 1) % 2 === 0 && (once.split('`').length - 1) % 2 === 0) { son = k; break; } }
    o.push([i + 1, l.slice(0, son)]); });
  return o;
}

(async () => {
  const srv = await serve(PORT); const browser = await tarayici.launch();

  section('1) Metinler');
  {
    const Y = yazilar(); const bul = re => Y.filter(([, l]) => re.test(l)).map(([n, l]) => n + ': ' + (l.match(re) || [''])[0]).slice(0, 5);
    check(bul(/Sensör sekme/).length === 0, 'Hiçbir yazı "Sensör sekmesi"ne yönlendirmiyor (o ekran artık Menü › Sensörler)', bul(/Sensör sekme/));
    check(Y.filter(([, l]) => /Menü › Sensörler/.test(l)).length >= 10, 'Sensör ekranına yönlendiren yazılar "Menü › Sensörler" diyor');
    // Türkçe harfler \b ve \w ile tanınmadığı için sözcük sınırı harf kümesiyle yazılır ("basınç" sözcüğü "basın" sayılmasın)
    const H = 'A-Za-zÇĞİÖŞÜçğıöşüâîû', siz = new RegExp(`(?<![${H}])(?:yapın|deneyin|edin|görüşün|yenileyin|kullanın|seçin|basın|bekleyin|geçirin|[${H}]+(?:ınız|iniz|unuz|ünüz)(?:ı|i|u|ü|a|e|da|de|dan|den|ın|in|la|le|daki|deki)?|[${H}]+(?:sanız|seniz))(?![${H}])`);
    const sizBul = Y.map(([n, l]) => [n, (l.match(siz) || [''])[0]]).filter(([, m]) => m && !/^(bakınız|yalnız|henüz|deniz|omuz)/i.test(m)).map(([n, m]) => n + ': ' + m).slice(0, 6);
    check(sizBul.length === 0, 'Hitap her yerde "sen" ("yapın", "hesabınız" gibi "siz" kalıpları yok)', sizBul);
    check(bul(/Skor halkası|kıpırdatmamayı çalış|oturumu bitir\./).length === 0, 'Eski oturum ekranını anlatan ders satırı, dilbilgisi hatası ve iki türlü yazılan uyarı düzeltildi', bul(/Skor halkası|kıpırdatmamayı çalış|oturumu bitir\./));
    check(bul(/Gelişmiş › Görünüm|Ayarlar › Gelişmiş ›|Ayarlar › Gelişmiş Ayarlar|Ayarlar › Eğitim Programı/).length === 0, 'Yol tarifleri gerçek menü adlarıyla aynı (Ayarlar › Görünüm, Ayarlar › Gelişmiş ayarlar › …)', bul(/Gelişmiş › Görünüm|Ayarlar › Gelişmiş ›|Ayarlar › Gelişmiş Ayarlar|Ayarlar › Eğitim Programı/));
  }

  section('2) Ayarlar: satır adı ile sayfa başlığı aynı');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: V28.depo });
    const kotu = [];
    for (const id of ['rtSes', 'rtSaat', 'rtProgram', 'rtGorunum', 'rtH3', 'rtAdv']) {
      await page.evaluate(() => { const h = window.__hisar; h.closePages(); h.showView('ayarlar'); }); await sleep(120);
      const satir = await page.evaluate(id => { const b = document.getElementById(id); return [...b.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('').trim(); }, id);
      await page.click('#' + id); await sleep(200);
      const baslik = await page.evaluate(() => document.getElementById('pgTitle').textContent.trim());
      if (!satir || satir !== baslik) kotu.push({ id, satir, baslik }); }
    check(!kotu.length, 'Altı satırın hepsinde açılan sayfanın başlığı satırın adıyla aynı (ör. "Sesli geri bildirim")', kotu);
    await page.evaluate(() => { const h = window.__hisar; h.closePages(); h.showView('ayarlar'); }); await sleep(120); await page.click('#sPick'); await sleep(200);
    const s = await page.evaluate(() => { const g = [...document.querySelectorAll('#pgBody .pg>.pick')], cs = g.length ? getComputedStyle(g[0]) : null, pg = getComputedStyle(document.documentElement);
      return { baslik: document.getElementById('pgTitle').textContent, grup: g.length, zemin: cs ? cs.backgroundColor : '', sayfa: getComputedStyle(document.body).backgroundColor, yaricap: cs ? parseFloat(cs.borderTopLeftRadius) : 0,
        sol: g.length ? Math.round(g[0].getBoundingClientRect().left) : -1, kenar: parseFloat(pg.getPropertyValue('--kenar')), satir: g.reduce((a, x) => a + x.querySelectorAll('button').length, 0) }; });
    check(s.baslik === 'Silahını seç' && s.grup === 3 && s.satir >= 15, '"Silahını seç" sayfası: üç liste (tür, tabancalar, tüfekler)', s);
    check(s.zemin && s.zemin !== 'rgba(0, 0, 0, 0)' && s.zemin !== s.sayfa && s.yaricap >= 10 && s.sol === s.kenar, 'Listeler öbür listeler gibi yuvarlak bir grubun içinde ve kenar hizasında', s);
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('3) Alıştırma ayarları');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: V28.depo });
    const bak = id => page.evaluate(id => { const h = window.__hisar; h.closePages(); h.showView('alistirma'); h.openDrillSettings(id); return { baslik: document.getElementById('pgTitle').textContent, sifirla: !!document.getElementById('dsReset'), yazi: document.getElementById('pgBody').innerText.replace(/\s+/g, ' ').trim() }; }, id);
    const z = await bak('zamanlayici'), d = await bak('degerlendirme'), p = await bak('par'), s = await bak('serbest');
    check(/Bu alıştırmanın ayarı yok\./.test(z.yazi) && !z.sifirla && !d.sifirla && /10 atış; ayar gerekmez\./.test(d.yazi), 'Ayarı olmayan alıştırmada "Varsayılana dön" düğmesi yok', { z, d });
    check(p.sifirla && s.sifirla && /Par süresi/.test(p.yazi) && /Atış sayısı/.test(s.yazi), 'Ayarı olan alıştırmada düğme duruyor', { p: p.sifirla, s: s.sifirla });
    await page.evaluate(() => { const h = window.__hisar; h.S.par = 4.5; h.saveMeta(); h.closePages(); h.showView('alistirma'); h.openDrillSettings('par'); }); await sleep(150); await page.click('#dsReset'); await sleep(150);
    check(await page.evaluate(() => window.__hisar.S.par) === 2, '"Varsayılana dön" par süresini 2 saniyeye döndürüyor');
    const t = await page.evaluate(() => { const h = window.__hisar; h.closePages(); h.showView('alistirma'); h.openDrill('serbest'); return document.querySelector('#preStart .ins').innerText.replace(/\s+/g, ' '); });
    check(/İstediğin hızda, istediğin kadar atış yap\./.test(t) && !/İstediğiniz|yapın/.test(t), 'Serbest Antrenman talimatı öbür alıştırmalar gibi "sen" diliyle', t);
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('4) Kontrol Merkezi: Hisar 360 satırının yeri');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: V28.depo });
    const yer = () => page.evaluate(() => { const h = window.__hisar; h.showView('merkez'); h.renderMerkez(); const ust = e => Math.round(e.getBoundingClientRect().top);
      const k = document.getElementById('mzH3'), hb = document.getElementById('mzHb').closest('section'), so = document.getElementById('mzSo').closest('section'), tl = document.getElementById('mzTiles');
      return { var: !!k, sayi: document.querySelectorAll('#v-merkez #h3Kart').length, yazi: k ? k.innerText.replace(/\s+/g, ' ') : '', kart: k ? ust(k) : -1, cihaz: ust(tl), hizli: ust(hb), son: ust(so) }; });
    const a = await yer();
    check(a.var && a.sayi === 1 && /Hisar 360 hesabıyla giriş yap/.test(a.yazi) && a.kart > a.son && a.hizli > a.cihaz, 'Giriş yapılmamışken: önce cihazlar, hızlı başlat, son oturum; Hisar 360 çağrısı en altta', a);
    await page.evaluate(() => { const h = window.__hisar.h360; h.gonderiyor = true; h.user = { id: 'u1', name: 'Üsteğmen Kaya', role: 'takim', unit_name: '1. Takım' }; });
    const b = await yer();
    check(b.var && b.sayi === 1 && /Üsteğmen Kaya/.test(b.yazi) && /Takım Komutanı/.test(b.yazi) && b.kart > b.cihaz && b.kart < b.hizli, 'Giriş yapılınca hesap satırı cihazların hemen altında', b);
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('5) Başlamadan önceki ekran ve yedek');
  {
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: V28.depo });
    const once = () => page.evaluate(() => { const h = window.__hisar; h.showView('alistirma'); h.openDrill('serbest'); const w = document.querySelector('#preStart .wk'), b = document.getElementById('btnStart').getBoundingClientRect();
      return { hafta: w ? w.innerText.replace(/\s+/g, ' ').trim() : null, sq: document.querySelectorAll('#preStart .sq button').length, basla: b.top >= 0 && b.bottom <= innerHeight }; });
    const a = await once();
    check(a.hafta === null && a.sq === 3 && a.basla, 'Bu hafta atış yokken boş "Bu hafta · Skor – · Atış 0" satırı gösterilmiyor', a);
    await page.evaluate(() => { const h = window.__hisar, eski = h.sessions.find(s => !s.sample), yeni = JSON.parse(JSON.stringify(eski)); yeni.id = 'sbugun1'; yeni.date = Date.now() - 3600e3; yeni.who = h.S.prof; h.sessions.unshift(yeni); });
    const b = await once();
    check(b.hafta && /Bu hafta/.test(b.hafta) && /Skor\s*\d+,\d/.test(b.hafta) && /Atış\s*\d+/.test(b.hafta) && b.basla, 'Bu hafta atış varsa haftalık skor ve atış sayısı görünüyor', b);
    // yedek alınırken geçici indirme bağlantısı görünmez
    await page.evaluate(() => { const h = window.__hisar; h.showView('menu'); window.__baglanti = null; const eski = Node.prototype.appendChild; Node.prototype.appendChild = function (n) { if (n && n.tagName === 'A' && n.hasAttribute('download')) window.__baglanti = { gizli: n.style.display === 'none', ad: n.getAttribute('download') }; return eski.call(this, n); }; });
    const [inen] = await Promise.all([page.waitForEvent('download'), page.click('#mnYedek')]);
    const g = await page.evaluate(() => window.__baglanti);
    check(g && g.gizli && /^hisar-tetik-\d{4}-\d\d-\d\d\.json$/.test(g.ad) && inen.suggestedFilename() === g.ad, 'Yedek indirilirken sayfaya eklenen bağlantı görünmez (dokunulabilir boş bir öge kalmıyor)', g);
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('6) Sessiz kalan düğme yok');
  {
    // kamera kapalıyken yakınlaştırma düğmeleri: görüntü yok, ama düğme nedenini söyler (Lazer ayarları ve Kamera ekranı)
    const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE], storage: V28.depo });
    const bildirim = () => page.evaluate(() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent; });
    const sus = () => page.evaluate(() => { const t = document.getElementById('toast'); t.hidden = true; t.textContent = ''; });
    await page.evaluate(() => { const h = window.__hisar; h.S.lazer.on = true; h.S.lazer.kaynak = 'silah'; h.showView('ayarlar'); h.openSetPage('lazer'); }); await sleep(300);
    const l0 = await page.evaluate(() => ({ kam: document.getElementById('lzKam').textContent, zm: window.__hisar.LZ.zm, akis: !!window.__hisar.LZ.stream }));
    await sus(); await page.click('#lzZmA'); const l1 = { t: await bildirim(), zm: await page.evaluate(() => window.__hisar.LZ.zm) };
    await sus(); await page.click('#lzZmE'); const l2 = { t: await bildirim(), zm: await page.evaluate(() => window.__hisar.LZ.zm) };
    check(l0.kam === 'Kamerayı aç' && !l0.akis && l1.t === 'Önce kamerayı aç.' && l2.t === 'Önce kamerayı aç.' && l1.zm === l0.zm && l2.zm === l0.zm,
      'Lazer ayarları: kamera kapalıyken "Yakınlaştır" ve "Uzaklaştır" nedenini söylüyor ("Önce kamerayı aç.")', { l0, l1, l2 });
    await page.evaluate(() => { const h = window.__hisar; h.closePages(); h.showView('kamera'); }); await sleep(300);
    const k0 = await page.evaluate(() => ({ var: !!document.getElementById('kmZmA'), akis: !!window.__hisar.LZ.stream, zm: window.__hisar.LZ.zm }));
    await sus(); await page.click('#kmZmA'); const k1 = { t: await bildirim(), zm: await page.evaluate(() => window.__hisar.LZ.zm) };
    check(k0.var && !k0.akis && k1.t === 'Önce kamerayı aç.' && k1.zm === k0.zm, 'Kamera ekranı: kamera kapalıyken "+" aynı uyarıyı veriyor', { k0, k1 });
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }
  {
    // cihaz konuşamıyorsa "Sesi dinle" ve "Dinle" bunu söyler; konuşabiliyorsa uyarı çıkmaz
    for (const konusur of [false, true]) {
      const init = [FAKE].concat(konusur ? [] : ['try{ Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true }); }catch(e){}']);
      const { ctx, page, errs } = await openApp(browser, { port: PORT, init, storage: V28.depo });
      await page.evaluate(() => { const h = window.__hisar; h.showView('ayarlar'); h.openSetPage('ses'); }); await sleep(250);
      const oku = async id => { await page.evaluate(() => { const t = document.getElementById('toast'); t.hidden = true; t.textContent = ''; }); await page.click('#' + id); await sleep(120);
        return page.evaluate(() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent; }); };
      const r = { var: await page.evaluate(() => !!window.speechSynthesis), dinle: await oku('sVTry'), selam: await oku('sGreetTry') };
      if (konusur) check(r.var && r.dinle === '' && r.selam === '', 'Cihaz konuşabiliyorsa "Sesi dinle" ve "Dinle" uyarı vermeden konuşuyor', r);
      else check(!r.var && r.dinle === 'Bu cihazda seslendirme yok.' && r.selam === 'Bu cihazda seslendirme yok.', 'Cihaz konuşamıyorsa "Sesi dinle" ve "Dinle" bunu söylüyor', r);
      check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
      await ctx.close();
    }
  }

  await browser.close(); srv.close();
  process.exit(finish('Cila testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
