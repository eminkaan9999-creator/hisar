// Takım atışı testi (sürüm 50): tek telefon ve tek sensörle bir grup sırayla atar.
// Gerçek akış sahte sensörle sürülür (dokunuşlar gerçek düğmelere yapılır):
//  1) Eğitim listesindeki satır ve kurulum sayfası: grup, alıştırma, kişi başı atış, katılanlar, sıra, karıştırma;
//     uzun listede "Takım atışını başlat" düğmesinin görünür kalması; dar ekranda taşma.
//  2) Üç atıcılı tur: sıra listesi, her atıcının sırası (oturum kendi adına ve takım işaretiyle kaydedilir, atış sayısı
//     dolunca kendiliğinden biter), alt çubuktaki "Sıradaki" düğmesi, solak atıcının eli, sayfa yenilenince kaldığı
//     yerden devam, takım sonucu (sıralama, ağırlıklı ortalama), bilgi notu (birlik biçimi, tarih-saat grubu, olay
//     yerinin hatırlanması, kopyalama), önceki atıcıya dönüş, geçmişteki "Takım" etiketi, Gruplar sayfasındaki kayıt.
//  3) Değerlendirme Testi (10 atış), yeniden attırma penceresi, kalanları beklemeden bitirme, yedekle taşıma
//     (bitmiş turlar gelir, süren tur ve olay yeri gelmez), bozuk ve kötü niyetli kayıtların ayıklanması.
//  4) Vazgeçme, sırayı atlama, "Yeniden atsın", geri tuşu, takım dışı alıştırmaya geçiş (atış sınırı ve atıcı geri
//     döner), silinen atıcı, süren oturum koruması.
//  5) Deneme kaynağıyla tur: sonuç ve bilgi notu deneme olduğunu açıkça söyler; uzun ad dar ekrana sığar.
'use strict';
const { serve, check, section, finish, openApp, tarayici, fs, path, sleep } = require('./ortak');
const os = require('os');
const PORT = 8846;
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
// konuşmayı dinle: söylenenleri kaydet (tarayıcıda seslendirme yoksa yerine sahtesi konur)
const SPY = `window.__said=[]; try{ if(!window.speechSynthesis){ window.speechSynthesis={cancel(){},getVoices(){return [];},addEventListener(){}}; window.SpeechSynthesisUtterance=function(t){this.text=t;}; }
  window.speechSynthesis.speak=function(u){ const t=String(u&&u.text||'').trim(); if(t) window.__said.push(t); }; }catch(e){}`;

async function waitFor(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(100); } return false; }
const bagla = async page => { await page.evaluate(() => window.__hisar.selectSource('sensor', true));
  const ok = await waitFor(page, () => window.__hisar.ble.st === 'bagli' && window.__hisar.ble.recv > 200, 8000); await sleep(1800); return ok; };

const KISI = () => [{ id: 'p1', ad: 'Ahmet Yılmaz' }, { id: 'pa', ad: 'Mehmet Kaya', el: 'L' }, { id: 'pb', ad: 'Ali Demir' }, { id: 'pc', ad: 'Hasan Çelik' }, { id: 'pd', ad: 'Veli Şahin' }];
const GRUP = () => [{ id: 'g1', ad: '1. Tim', uyeler: ['p1', 'pa', 'pb'] }, { id: 'g2', ad: '2. Tim', uyeler: ['pc', 'pd'] }];
const AYLAR = ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'];

/* --- sayfa içinde çalışan yardımcılar */
const KUR = a => { const H = window.__hisar, S = H.S; S.profiles = a.kisi; S.groups = a.grup || []; S.prof = a.prof || 'p1'; S.hand = a.el || 'R'; S.sound = 'kapali';
  Object.assign(S, a.ek || {}); H.saveMeta(); H.renderHome(); H.renderMerkez(); };
const tr1 = x => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x);
const KURULUM = () => { const b = document.getElementById('pgBody'), g = b.querySelector('#tkGrup'), bas = x => x.dataset.v + (x.getAttribute('aria-pressed') === 'true' ? '*' : '');
  return { baslik: document.getElementById('pgTitle').textContent, grup: g ? [...g.options].map(o => o.textContent) : null, secili: g ? g.value : null,
    dr: [...b.querySelectorAll('#tkDr button')].map(bas), at: [...b.querySelectorAll('#tkAt button')].map(bas), on: (b.querySelector('#tkOn') || {}).textContent || null,
    satir: [...b.querySelectorAll('[data-u]')].map(x => x.dataset.u + ':' + x.querySelector('.ln').innerText.replace(/\s+/g, ' ').trim() + (x.querySelector('.chk').checked ? '' : ' [yok]')),
    az: !!b.querySelector('#tkAz'), kar: !!b.querySelector('#tkKar') }; };
const LISTE = () => { const b = document.getElementById('pgBody'), t = s => (b.querySelector(s) || {}).textContent || null;
  return { acik: !document.getElementById('v-sayfa').hidden, baslik: document.getElementById('pgTitle').textContent, ad: t('.tk-bas b'), alt: t('.tk-bas small'), durum: t('#tkDurum'),
    ilerleme: b.querySelector('.tk-il') ? b.querySelector('.tk-il').getAttribute('aria-valuenow') : null,
    satir: [...b.querySelectorAll('[data-tk]')].map(x => { const k = x.querySelector('.ln small'); return { pid: x.dataset.tk, ad: x.querySelector('.ln').childNodes[0].textContent, hal: k.textContent, sn: k.classList.contains('tk-sn'), skor: (x.querySelector('.st b') || {}).textContent || null }; }),
    git: t('#tkGit'), bit: t('#tkBit') }; };
const ON = () => { const H = window.__hisar, e = document.querySelector('#preStart .tk-ad'), h = document.getElementById('preHand'), w = document.getElementById('warnbox'), kutu = x => { const r = x.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
  return { uyari: w && !w.hidden ? kutu(w) : null, adKutu: e ? kutu(e) : null, oturum: !document.getElementById('v-oturum').hidden, gorunur: !document.getElementById('preStart').hidden, ad: e ? e.querySelector('b').textContent : null, ust: e ? e.querySelector('small').textContent : null,
    baslik: (document.querySelector('#preStart h2') || {}).textContent || null, elYazi: h ? h.querySelector('span').textContent : null, prof: H.S.prof, el: H.S.hand, tk: H.cur.tk ? H.cur.tk.pid : null }; };
const SONUC = () => { const b = document.getElementById('pgBody'), t = s => (b.querySelector(s) || {}).textContent || null;
  return { acik: !document.getElementById('v-sayfa').hidden, baslik: document.getElementById('pgTitle').textContent, ad: t('.tk-bas b'), alt: t('.tk-bas small'), ort: t('#tkOrt'), sayi: [...b.querySelectorAll('.tk-sayi b')].map(x => x.textContent),
    satir: [...b.querySelectorAll('.tk-lb .lb-row')].map(x => ({ sira: x.querySelector('.rk').textContent, ad: x.children[1].childNodes[0].textContent, alt: x.querySelector('small').textContent, skor: x.querySelector('.sc').textContent, ilk: x.classList.contains('ilk') })),
    notlar: [...b.querySelectorAll('.tk-ust .note')].map(x => x.textContent) }; };
const DURUM = () => { const H = window.__hisar, S = H.S, T = H.tkAktif(), l = H.tkListe();
  return { prof: S.prof, el: S.hand, aktif: T ? { id: T.id, sira: T.sira.slice(), atan: Object.keys(T.son), drill: T.drill, atis: T.atis, grup: T.grup, ad: T.ad, onceki: T.onceki } : null, tur: l.length, bitmis: l.filter(t => t.bitti).length,
    tk: H.cur.tk ? H.cur.tk.pid : null, oturum: H.sessions.filter(s => !s.sample).map(s => ({ who: s.who, tk: s.tk || null, n: s.shots.length, id: s.id })), toast: H.toastSon().slice(-1)[0] || null,
    sayfa: document.getElementById('v-sayfa').hidden ? null : document.getElementById('pgTitle').textContent, oturumEkrani: !document.getElementById('v-oturum').hidden,
    gorunen: ['merkez', 'alistirma', 'oturum', 'gecmis', 'ayarlar', 'sayfa'].filter(k => { const e = document.getElementById('v-' + k); return e && !e.hidden; }).join() }; };
// Yana taşan öge (yatay kaydırılan kapsayıcıların içi hariç)
const TASMA = () => { const W = document.documentElement.clientWidth, o = [];
  for (const e of document.querySelectorAll('#main *, .nav *, #sheet *')) { if (!e.offsetParent) continue; const r = e.getBoundingClientRect(); if (r.width < 1) continue;
    if (r.right <= W + 1 && r.left >= -1) continue;
    let p = e.parentElement, kayar = false; while (p && p !== document.body) { const c = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(c.overflowX) && p.id !== 'main') { kayar = true; break; } p = p.parentElement; }
    if (!kayar) o.push((e.id || (typeof e.className === 'string' && e.className) || e.tagName).toString().slice(0, 30) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
  return { o: o.slice(0, 4), docW: document.documentElement.scrollWidth, W }; };
const tasmaYok = t => !t.o.length && t.docW <= t.W + 1;
// Öge, kaydırmadan görünen alanın (üstte sayfa başlığı, altta sekme çubuğu) içinde mi
const GORUNUR = sel => { const e = document.querySelector(sel); if (!e) return { yok: true }; const r = e.getBoundingClientRect(), m = document.getElementById('main'), mr = m.getBoundingClientRect(), nav = document.getElementById('nav');
  const alt = nav && !nav.hidden && nav.getClientRects().length ? Math.min(mr.bottom, nav.getBoundingClientRect().top) : Math.min(mr.bottom, innerHeight);
  return { ust: Math.round(r.top), alt: Math.round(r.bottom), sinir: Math.round(alt), ic: r.height > 20 && r.top >= mr.top - 1 && r.bottom <= alt + 1, kayar: m.scrollHeight - m.clientHeight }; };
// Sıradaki atıcının oturumunu sürer: Başla'ya (ya da "Yeniden atsın"a) dokunur, n atış üretir, oturumun bitmesini bekler.
// Atış sınırı varsa oturum kendiliğinden biter (auto); yoksa son atıştan "bekle" ms sonra Dur'a basılır.
const AT = async ({ n, dx, dy, ara, bekle, bas, aktifken }) => {
  const H = window.__hisar, F = window.__fake, $ = id => document.getElementById(id), uyu = ms => new Promise(r => setTimeout(r, ms));
  if (bas === 'tekrar') $('tkTekrar').click(); else $('btnStart').click();
  await uyu(150);
  const go = document.querySelector('#sheet:not([hidden]) #mpGo'); if (go) { go.click(); await uyu(80); }   // yön testi yapılmamış: "Yine de başla"
  const r = H.cur.run; if (!r || !r.active) return { err: 'oturum başlamadı', toast: H.toastSon().slice(-1)[0] };
  const basta = { dugme: $('btnStop').querySelector('span').textContent, tkB: $('btnStop').classList.contains('tkB'), etiket: $('sessTags').innerText.replace(/\s+/g, ' ').trim() };
  let koruma = null;
  if (aktifken) { H.toastSil(); const once = JSON.stringify(H.tkAktif().son); H.tkBitir(); H.tkMerkezAc(); H.tkKur(); H.tkSira(aktifken);
    koruma = { toast: H.toastSon().slice(), aktif: !!(H.cur.run && H.cur.run.active), tur: !!H.tkAktif() && JSON.stringify(H.tkAktif().son) === once, ekran: !$('v-oturum').hidden && $('v-sayfa').hidden, tk: H.cur.tk ? H.cur.tk.pid : null }; }
  let atilan = 0, son = 700 - ara; const t0 = performance.now();
  await new Promise(res => { const iv = setInterval(() => { const el = performance.now() - t0;
    if (r.active && atilan < n && el - son > ara) { son = el; atilan++; F.addShot(F.head + 20, { dx: dx + 0.02 * (atilan % 3), dy: dy || 0 }); }
    if (!r.active || (atilan >= n && el - son > (bekle || 3000))) { clearInterval(iv); res(); } }, 40); });
  const auto = !r.active;
  if (r.active) H.stopRun(false);
  const t1 = performance.now(); while (H.cur.run && performance.now() - t1 < 5000) await uyu(60);
  await uyu(200);
  const s = H.cur.sess, v = H.validShots(s);
  return { auto, n: s.shots.length, gecerli: v.length, who: s.who, tk: s.tk || null, kayitli: H.sessions.includes(s), sid: s.id, el: s.hand, ort: v.length ? v.reduce((a, q) => a + q.sc, 0) / v.length : null, en: v.length ? Math.max(...v.map(q => q.sc)) : null,
    dugme: $('btnStop').querySelector('span').textContent, tkB: $('btnStop').classList.contains('tkB'), etiket: $('sessTags').innerText.replace(/\s+/g, ' ').trim(), tekrar: !!$('tkTekrar'), liste: !!$('tkListeGit'), prof: H.S.prof, basta, koruma }; };
const NOT = () => ({ acik: !document.getElementById('sheet').hidden, baslik: document.getElementById('sheetTitle').textContent, yer: (document.getElementById('tkYer') || {}).value, metin: (document.getElementById('tkMetin') || {}).textContent || '' });
const kapat = page => page.evaluate(() => { const c = document.querySelector('#sheet [data-close]'); if (c && !document.getElementById('sheet').hidden) c.click(); });

/* --- akışlar aynı anda yürür; denetimler deftere yazılır, sonunda bölüm bölüm dökülür */
function defter(baslik) { const l = []; return { baslik, l, ok: (c, m, e) => { l.push([!!c, m, e]); return !!c; } }; }
function dok(d) { section(d.baslik); for (const [c, m, e] of d.l) check(c, m, e); }
async function yurut(d, fn) { try { await fn(d.ok); } catch (e) { d.ok(false, 'Akış yarıda kesildi', String(e && e.stack || e).slice(0, 400)); } return d; }

(async () => {
  const srv = await serve(PORT); const browser = await tarayici.launch();
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'tetik-takim-'));

  /* 1) Kurulum */
  const kurulum = ok => (async () => {
    const { ctx, page, errs } = await openApp(browser, { port: PORT });
    await page.evaluate(() => window.__hisar.showView('alistirma')); await sleep(200);
    let d = await page.evaluate(() => { const r = document.getElementById('tkRow'); return { var: !!r, yazi: r ? r.textContent.replace(/\s+/g, ' ') : '' }; });
    ok(d.var && /Takım atışı/.test(d.yazi) && /Tek telefonla sırayla atış, sıralama ve bilgi notu/.test(d.yazi), 'Eğitim listesinde "Takım atışı" satırı var', d);
    await page.click('#tkRow'); await sleep(250);
    let K = await page.evaluate(KURULUM);
    ok(K.baslik === 'Takım atışı' && K.az && !K.grup && !K.kar && K.satir.length === 1, 'Tek atıcı varken kurulum açılıyor ve "en az iki atıcı gerekir" uyarısını gösteriyor', K);
    await page.click('#tkBasla'); await sleep(150);
    d = await page.evaluate(DURUM);
    ok(d.toast === 'En az iki atıcı seç.' && !d.aktif && d.tur === 0, 'Tek atıcıyla tur başlatılamıyor', d);
    await page.click('#tkDuzen'); await sleep(250);
    ok(await page.evaluate(() => document.getElementById('pgTitle').textContent) === 'Gruplar', '"Grupları ve atıcıları düzenle" Gruplar sayfasını açıyor');

    await page.evaluate(KUR, { kisi: KISI(), grup: GRUP() });
    await page.evaluate(() => { const H = window.__hisar; H.closePages(); H.showView('alistirma'); }); await page.click('#tkRow'); await sleep(250);
    K = await page.evaluate(KURULUM);
    ok(K.grup && K.grup.join('|') === '1. Tim (3 atıcı)|2. Tim (2 atıcı)|Tüm atıcılar (5 atıcı)' && K.secili === 'g1', 'Gruplar ve "Tüm atıcılar" seçilebiliyor; ilk grup seçili geliyor', K);
    ok(K.dr.join() === 'degerlendirme*,serbest' && !K.at.length && K.on === 'Değerlendirme Testi 10 atıştır.', 'Değerlendirme Testi seçiliyken atış sayısı sorulmuyor (10 atış)', K);
    ok(K.satir.join('|') === 'p1:1. Ahmet Yılmaz|pa:2. Mehmet Kaya|pb:3. Ali Demir' && !K.az && K.kar, 'Grubun üyeleri sıra numarasıyla listeleniyor', K.satir);
    await page.click('#tkDr button[data-v="serbest"]'); await sleep(200);
    K = await page.evaluate(KURULUM);
    ok(K.dr.join() === 'degerlendirme,serbest*' && K.at.join() === '5,10*,15,20' && !K.on, 'Serbest Antrenman seçilince kişi başı atış sorulur (5/10/15/20)', K);
    await page.click('#tkAt button[data-v="5"]'); await sleep(100);
    await page.click('#pgBody [data-u="pa"]'); await sleep(200);
    K = await page.evaluate(KURULUM);
    ok(K.satir.join('|') === 'p1:1. Ahmet Yılmaz|pa:Mehmet Kaya Bu atışa katılmıyor [yok]|pb:2. Ali Demir' && K.at.join() === '5*,10,15,20' && !K.az, 'İşareti kaldırılan atıcı sıradan çıkıyor, numaralar yeniden diziliyor; seçilen atış sayısı korunuyor', K);
    await page.click('#pgBody [data-u="pb"]'); await sleep(200);
    K = await page.evaluate(KURULUM); await page.evaluate(() => window.__hisar.toastSil()); await page.click('#tkBasla'); await sleep(150);
    d = await page.evaluate(DURUM);
    ok(K.az && d.toast === 'En az iki atıcı seç.' && !d.aktif, 'Tek kişi kalınca uyarı çıkıyor, tur başlamıyor', { az: K.az, d });
    await page.click('#pgBody [data-u="pa"]'); await page.click('#pgBody [data-u="pb"]'); await sleep(200);
    // karıştırma: rastgelelik sabitlenir (hep 0 → [a,b,c] önce [c,b,a], sonra [b,c,a] olur)
    await page.evaluate(() => { window.__rnd = Math.random; Math.random = () => 0; }); await page.click('#tkKar'); await sleep(200); await page.evaluate(() => { Math.random = window.__rnd; });
    K = await page.evaluate(KURULUM);
    ok(K.satir.join('|') === 'pa:1. Mehmet Kaya|pb:2. Ali Demir|p1:3. Ahmet Yılmaz', '"Karıştır" sırayı değiştiriyor, kimse eksilmiyor', K.satir);
    await page.selectOption('#tkGrup', 'g2'); await sleep(200);
    K = await page.evaluate(KURULUM);
    ok(K.secili === 'g2' && K.satir.join('|') === 'pc:1. Hasan Çelik|pd:2. Veli Şahin' && K.dr.join() === 'degerlendirme,serbest*', 'Grup değişince o grubun atıcıları geliyor, alıştırma seçimi korunuyor', K);
    await page.selectOption('#tkGrup', '*'); await sleep(200);
    K = await page.evaluate(KURULUM);
    ok(K.secili === '*' && K.satir.length === 5, '"Tüm atıcılar" beş atıcıyı da listeliyor', K.satir);
    await page.selectOption('#tkGrup', 'g1'); await sleep(200); await page.click('#pgBody [data-u="pb"]'); await sleep(150);
    await page.click('#tkBasla'); await sleep(300);
    d = await page.evaluate(DURUM); let L = await page.evaluate(LISTE);
    ok(d.aktif && d.aktif.sira.join() === 'p1,pa' && d.aktif.drill === 'serbest' && d.aktif.atis === 5 && d.aktif.grup === 'g1' && d.aktif.ad === '1. Tim' && d.aktif.onceki === 'p1', 'Tur, seçilen atıcılar ve ayarlarla başlıyor', d.aktif);
    ok(L.baslik === 'Takım atışı' && L.satir.length === 2 && L.git === 'Sıradaki: Ahmet Yılmaz' && L.bit === 'Takım atışından vazgeç', 'Başlayınca sıra listesi açılıyor', L);
    await page.evaluate(() => window.__hisar.toastSil()); await page.click('#tkBit'); await sleep(300);
    d = await page.evaluate(DURUM);
    ok(!d.aktif && d.tur === 0 && d.toast === 'Takım atışından vazgeçildi.' && d.prof === 'p1', 'Kimse atmadan vazgeçilince tur kaydı tutulmuyor', d);
    ok(!d.sayfa && d.gorunen === 'alistirma', 'Vazgeçince Eğitim listesine dönülüyor (boş ekran kalmıyor)', d.gorunen);
    await page.click('#tkRow'); await sleep(250);
    K = await page.evaluate(KURULUM);
    ok(K.dr.join() === 'degerlendirme,serbest*' && K.at.join() === '5*,10,15,20', 'Son seçilen alıştırma ve atış sayısı hatırlanıyor', K);

    // uzun liste, kısa ekran: başlat düğmesi kaydırmadan görünür; en altta öbür düğmeyi örtmez
    await page.evaluate(KUR, { kisi: KISI().concat([{ id: 'pe', ad: 'Onbaşı Kemal Aydın' }, { id: 'pf', ad: 'Er Murat Koç' }, { id: 'pg', ad: 'Er Emre Arslan' }, { id: 'ph', ad: 'Er Burak Doğan' }, { id: 'pi', ad: 'Kıdemli Başçavuş Abdurrahman Y' }]), grup: [] });
    await page.setViewportSize({ width: 360, height: 640 }); await page.evaluate(() => { const H = window.__hisar; H.closePages(); H.showView('alistirma'); H.tkKur(); }); await sleep(300);
    let g = await page.evaluate(GORUNUR, '#tkBasla'); let t = await page.evaluate(TASMA);
    ok(g.ic && g.kayar > 100, '360×640, 10 atıcı: "Takım atışını başlat" kaydırmadan görünüyor', g);
    ok(tasmaYok(t), '360×640: kurulum sayfası yana taşmıyor', t);
    await page.evaluate(() => { const m = document.getElementById('main'); m.scrollTop = m.scrollHeight; }); await sleep(200);
    d = await page.evaluate(() => { const a = document.getElementById('tkBasla').getBoundingClientRect(), b = document.getElementById('tkDuzen').getBoundingClientRect(); return { basla: [Math.round(a.top), Math.round(a.bottom)], duzen: [Math.round(b.top), Math.round(b.bottom)] }; });
    g = await page.evaluate(GORUNUR, '#tkDuzen');
    ok(g.ic && d.basla[1] <= d.duzen[0] + 1, 'En alta kaydırınca "Grupları ve atıcıları düzenle" de görünüyor, düğmeler üst üste binmiyor', { g, d });
    await page.setViewportSize({ width: 320, height: 568 }); await page.evaluate(() => { document.getElementById('main').scrollTop = 0; }); await sleep(250);
    g = await page.evaluate(GORUNUR, '#tkBasla'); t = await page.evaluate(TASMA);
    ok(g.ic && tasmaYok(t), '320×568: kurulum taşmıyor, başlat düğmesi görünüyor', { g, t });
    await page.click('#tkBasla'); await sleep(300);
    g = await page.evaluate(GORUNUR, '#tkGit'); t = await page.evaluate(TASMA); L = await page.evaluate(LISTE);
    ok(L.satir.length === 10 && g.ic && g.kayar > 100 && tasmaYok(t), '320×568, 10 atıcı: sıra listesinde "Sıradaki" düğmesi kaydırmadan görünüyor, uzun ad taşmıyor', { g, t });
    ok(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  })();

  /* 2) Üç atıcılı tur */
  const tur = ok => (async () => {
    const { ctx, page: P, errs } = await openApp(browser, { port: PORT, init: [FAKE, SPY], tz: 'Europe/Istanbul' });
    await P.evaluate(KUR, { kisi: KISI(), grup: GRUP(), ek: { sound: 'tam' } });
    ok(await bagla(P), 'Sahte sensör bağlandı');
    // Hisar 360'a giriş yapılmış gibi (ağa çıkmasın diye gönderim meşgul gösterilir): özet kuyruğu izlenir
    await P.evaluate(() => { const h = window.__hisar.h360; h.user = { id: 'u-sahip' }; h.gonderiyor = true; localStorage.removeItem('hisarTetik.v2.h360q'); });
    await P.evaluate(() => window.__hisar.showView('alistirma')); await P.click('#tkRow'); await sleep(250);
    await P.click('#tkDr button[data-v="serbest"]'); await sleep(200); await P.click('#tkAt button[data-v="5"]'); await P.click('#tkBasla'); await sleep(300);
    let L = await P.evaluate(LISTE);
    ok(L.acik && L.baslik === 'Takım atışı' && L.ad === '1. Tim' && L.alt === 'Serbest Antrenman · kişi başı 5 atış · Kuru tetik', 'Sıra listesi: grup adı, alıştırma, kişi başı atış ve atış tipi yazıyor', L);
    ok(L.durum === '0 / 3 atıcı attı' && L.ilerleme === '0' && L.satir.map(x => x.ad + ':' + x.hal).join('|') === 'Ahmet Yılmaz:Sıradaki|Mehmet Kaya:Bekliyor|Ali Demir:Bekliyor' && L.satir[0].sn && !L.satir[1].sn, 'İlk atıcı "Sıradaki", öbürleri "Bekliyor"', L);
    ok(L.git === 'Sıradaki: Ahmet Yılmaz' && L.bit === 'Takım atışından vazgeç', 'Ana düğme sıradaki atıcının adını taşıyor', L);
    let d = await P.evaluate(() => { const H = window.__hisar; H.renderMerkez(); H.renderHome(); const k = document.getElementById('mzTk'), kart = k && k.closest('.k-kart'); return { kart: kart ? kart.textContent.replace(/\s+/g, ' ') : null, satir: document.getElementById('tkRow').textContent.replace(/\s+/g, ' ') }; });
    ok(d.kart && /Takım atışı sürüyor/.test(d.kart) && /1\. Tim/.test(d.kart) && /0 \/ 3 atıcı attı · sıradaki Ahmet Yılmaz/.test(d.kart) && /Devam et/.test(d.kart), 'Merkez\'de "Takım atışı sürüyor" kartı çıkıyor', d.kart);
    ok(/Sürüyor: 1\. Tim · 0\/3 atıcı attı/.test(d.satir), 'Eğitim listesindeki satır turun sürdüğünü söylüyor', d.satir);

    await P.click('#tkGit'); await sleep(350);
    let O = await P.evaluate(ON);
    ok(O.oturum && O.gorunur && O.ad === 'Ahmet Yılmaz' && O.ust === 'Takım atışı · 1. Tim · 1/3 · 5 atış' && O.baslik === 'Serbest Antrenman' && O.prof === 'p1' && O.tk === 'p1', 'Başlamadan önce sıradaki atıcının adı büyük yazılıyor', O);
    ok((await P.evaluate(() => window.__said.slice())).includes('Sıradaki atıcı: Ahmet Yılmaz.'), 'Sıradaki atıcı sesli duyuruluyor');
    ok(O.uyari && O.adKutu && O.uyari[0] >= O.adKutu[1], 'Kuru tetik güvenlik uyarısı her sırada çıkıyor ve atıcının adını örtmüyor', { uyari: O.uyari, ad: O.adKutu });
    const r1 = await P.evaluate(AT, { n: 5, dx: 0.03, dy: 0.02, ara: 1300 });
    ok(!r1.err && r1.auto && r1.n === 5 && r1.gecerli === 5, '5. atışta oturum kendiliğinden bitiyor', r1);
    ok(r1.basta && r1.basta.dugme === 'Dur' && !r1.basta.tkB && /Takım · Ahmet Yılmaz · 1\/3/.test(r1.basta.etiket), 'Atış sürerken düğme "Dur", üstte takım etiketi var', r1.basta);
    ok(r1.who === 'p1' && r1.tk && r1.kayitli, 'Oturum atıcının adına ve takım işaretiyle geçmişe kaydedildi', { who: r1.who, tk: r1.tk, kayitli: r1.kayitli });
    ok(r1.dugme === 'Sıradaki: Mehmet Kaya' && r1.tkB && /Takım · Ahmet Yılmaz · 1\/3/.test(r1.etiket) && r1.tekrar && r1.liste, 'Sıra bitince alt düğme "Sıradaki: Mehmet Kaya" oluyor; "Yeniden atsın" ve "Takım listesi" çıkıyor', { dugme: r1.dugme, etiket: r1.etiket });

    await P.click('#btnStop'); await sleep(350);
    O = await P.evaluate(ON);
    ok(O.gorunur && O.ad === 'Mehmet Kaya' && O.ust === 'Takım atışı · 1. Tim · 2/3 · 5 atış' && O.prof === 'pa' && O.tk === 'pa', 'Düğmeye basınca sıradaki atıcıya geçiliyor', O);
    ok(O.el === 'L' && O.elYazi === 'Sol', 'Solak atıcının eli kendiliğinden "Sol" oluyor', O);
    const r2 = await P.evaluate(AT, { n: 5, dx: 0.9, dy: -0.9, ara: 1300 });
    ok(!r2.err && r2.auto && r2.n === 5 && r2.who === 'pa' && r2.el === 'L' && r2.kayitli && r2.tk === r1.tk && r2.dugme === 'Sıradaki: Ali Demir', 'İkinci atıcının oturumu kendi adına ve sol elle kaydedildi', r2);
    ok(r1.ort > r2.ort + 5, 'Az oynatan atıcının skoru çok oynatandan belirgin yüksek', { ahmet: r1.ort, mehmet: r2.ort });

    d = await P.evaluate(() => { let q = []; try { q = JSON.parse(localStorage.getItem('hisarTetik.v2.h360q') || '[]'); } catch (e) {} return { kuyruk: q.map(x => x.u + ':' + x.o.client_id), tko: window.__hisar.sessions.filter(s => s.tk).map(s => s.who + ':' + s.tko).sort() }; });
    ok(d.kuyruk.length === 1 && d.kuyruk[0] === 'u-sahip:' + r1.sid && d.tko.join() === 'p1:p1,pa:p1', 'Hisar 360 kuyruğuna yalnız telefon sahibinin oturumu giriyor; başka atıcının skoru onun hesabına gitmiyor', d);
    await P.click('#tkListeGit'); await sleep(300);
    L = await P.evaluate(LISTE);
    ok(L.acik && L.durum === '2 / 3 atıcı attı' && L.ilerleme === '2' && L.satir.map(x => x.ad + ':' + x.hal).join('|') === 'Ahmet Yılmaz:Attı|Mehmet Kaya:Attı|Ali Demir:Sıradaki' && L.satir[2].sn, '"Takım listesi": atanlar "Attı", sıradaki işaretli', L);
    ok(L.satir[0].skor === tr1(r1.ort) && L.satir[1].skor === tr1(r2.ort) && L.git === 'Sıradaki: Ali Demir' && L.bit === 'Kalanları beklemeden bitir', 'Listede atanların skoru yazıyor; düğmeler duruma göre', L);

    // sayfa yenilenir (uygulama kapanıp açılır): tur kaldığı yerden sürer
    await P.reload(); await P.waitForFunction(() => !!window.__hisar, null, { timeout: 15000 }); await P.evaluate(() => { try { window.__hisar.hideSplash(); } catch (e) {} });
    d = await P.evaluate(DURUM);
    ok(d.aktif && d.aktif.atan.sort().join() === 'p1,pa' && d.aktif.sira.join() === 'p1,pa,pb' && d.oturum.filter(s => s.tk === r1.tk).length === 2, 'Uygulama yeniden açılınca tur ve atılan sonuçlar duruyor', d);
    ok(d.prof === 'p1' && d.el === 'R' && !d.tk, 'Yeniden açılışta seçili atıcı turdan önceki atıcı (son atan değil)', { prof: d.prof, el: d.el });
    ok(await bagla(P), 'Sensör yeniden bağlandı');
    await P.evaluate(() => window.__hisar.showView('merkez')); await sleep(200); await P.click('#mzTk'); await sleep(300);
    L = await P.evaluate(LISTE);
    ok(L.acik && L.durum === '2 / 3 atıcı attı' && L.git === 'Sıradaki: Ali Demir', 'Merkez\'deki "Devam et" sıra listesini kaldığı yerden açıyor', L);
    await P.click('#tkGit'); await sleep(350);
    O = await P.evaluate(ON);
    ok(O.gorunur && O.ad === 'Ali Demir' && O.ust === 'Takım atışı · 1. Tim · 3/3 · 5 atış' && O.prof === 'pb' && O.el === 'R' && O.elYazi === 'Sağ', 'Üçüncü atıcıya geçildi; el yeniden "Sağ"', O);
    const r3 = await P.evaluate(AT, { n: 5, dx: 0.45, dy: 0.3, ara: 1300 });
    ok(!r3.err && r3.auto && r3.n === 5 && r3.who === 'pb' && r3.kayitli && r3.dugme === 'Takım sonucu' && r3.tkB, 'Son atıcıdan sonra alt düğme "Takım sonucu" oluyor', r3);

    await P.click('#btnStop'); await sleep(400);
    let R = await P.evaluate(SONUC); d = await P.evaluate(DURUM);
    const sirali = [['Ahmet Yılmaz', r1], ['Mehmet Kaya', r2], ['Ali Demir', r3]].sort((a, b) => b[1].ort - a[1].ort);
    const takimOrt = (r1.ort * r1.gecerli + r2.ort * r2.gecerli + r3.ort * r3.gecerli) / (r1.gecerli + r2.gecerli + r3.gecerli);
    ok(R.acik && R.baslik === 'Takım sonucu' && R.ad === '1. Tim' && /Serbest Antrenman · kişi başı 5 atış$/.test(R.alt), 'Takım sonucu sayfası açıldı', R);
    ok(R.ort === tr1(takimOrt) && R.sayi.join('|') === [tr1(takimOrt), '3', '15'].join('|'), 'Takım ortalaması bütün atışların ortalaması; atıcı ve atış sayısı doğru', { ort: R.ort, beklenen: tr1(takimOrt), sayi: R.sayi });
    ok(R.satir.map(x => x.ad).join('|') === sirali.map(x => x[0]).join('|') && R.satir[0].ad === 'Ahmet Yılmaz' && R.satir.map(x => x.sira).join() === '1,2,3' && R.satir[0].ilk && !R.satir[1].ilk, 'Sıralama ortalama skora göre; birinci işaretli', R.satir);
    ok(R.satir.every((x, i) => x.skor === tr1(sirali[i][1].ort) && x.alt === `5 atış · en iyi ${Math.round(sirali[i][1].en)}`), 'Her satırda ortalama, atış sayısı ve en iyi atış yazıyor', R.satir);
    ok(!R.notlar.some(x => /Deneme/.test(x)), 'Sensörle yapılan turda "deneme" notu yok', R.notlar);
    ok(d.prof === 'p1' && d.el === 'R' && !d.aktif && d.bitmis === 1 && !d.tk, 'Tur bitince seçili atıcı ve eli turdan öncekine döndü', d);

    // bilgi notu
    await P.evaluate(() => { window.__kopya = null; try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__kopya = t; } } }); } catch (e) {} });
    await P.click('#tkNot'); await sleep(300);
    let N = await P.evaluate(NOT);
    const dtg = await P.evaluate(() => window.__hisar.tkDtg(window.__hisar.tkListe()[0].t));
    const govde = new RegExp('^Komutanım Müsaadenizle;\\n\\nOLAY: Tabanca ile kuru tetik takım atışı \\(Hisar Tetik\\)\\nOLAY YERİ: …\\nOLAY TARİHİ: ' + dtg + '\\nOLAY ÖZETİ:\\n'
      + '1\\. Atışa “1\\. Tim” grubundan 3 personel katıldı\\. Serbest Antrenman alıştırmasında kişi başı 5 atış yapıldı \\(toplam 15 atış\\)\\.\\n'
      + '2\\. Takım ortalaması ' + tr1(takimOrt) + ' \\(100 üzerinden\\)\\.\\n'
      + '3\\. Sıralama \\(ortalama skor\\):' + sirali.map((x, i) => `\\n   \\(${i + 1}\\) ${x[0]}: ${tr1(x[1].ort)}`).join('')
      + '(\\n4\\. En sık görülen hata: [^\\n]+ \\(\\d+ atış\\)\\.)?\\n\\nArz ederim\\.$');
    ok(N.acik && N.baslik === 'Bilgi notu' && N.yer === '' && govde.test(N.metin), 'Bilgi notu birlik biçiminde: Komutanım Müsaadenizle; / OLAY / OLAY YERİ / OLAY TARİHİ / OLAY ÖZETİ / Arz ederim.', N.metin);
    ok(/^\d{6} (OCA|ŞUB|MAR|NİS|MAY|HAZ|TEM|AĞU|EYL|EKİ|KAS|ARA) C \d\d$/.test(dtg) && !/DİKKAT/.test(N.metin), 'Tarih-saat grubu Türkiye saatiyle (C); deneme uyarısı yok', dtg);
    await P.fill('#tkYer', 'Atış alanı'); await sleep(150);
    N = await P.evaluate(NOT);
    ok(/\nOLAY YERİ: Atış alanı\n/.test(N.metin), 'Olay yeri yazıldıkça nota işleniyor', N.metin.slice(0, 160));
    await P.evaluate(() => window.__hisar.toastSil()); await P.click('#tkKopya'); await sleep(250);
    d = await P.evaluate(() => ({ kopya: window.__kopya, toast: window.__hisar.toastSon().slice(-1)[0], yer: window.__hisar.S.tkYer, kayitli: JSON.parse(localStorage.getItem('hisarTetik.v2.meta')).settings.tkYer }));
    ok(d.kopya === N.metin && d.toast === 'Bilgi notu kopyalandı.', '"Kopyala" notun tamamını panoya koyuyor', { toast: d.toast, uzunluk: (d.kopya || '').length });
    ok(d.yer === 'Atış alanı' && d.kayitli === 'Atış alanı', 'Olay yeri telefonda saklanıyor (bir kez yazılır)', d);
    let t = await P.evaluate(TASMA); let g = await P.evaluate(() => { const r = document.getElementById('tkKopya').getBoundingClientRect(); return { alt: Math.round(r.bottom), ekran: innerHeight }; });
    ok(tasmaYok(t) && g.alt <= g.ekran, 'Bilgi notu penceresi ekrana sığıyor, "Kopyala" görünüyor', { t, g });
    await kapat(P); await sleep(200); await P.click('#tkNot'); await sleep(250);
    N = await P.evaluate(NOT);
    ok(N.yer === 'Atış alanı' && /\nOLAY YERİ: Atış alanı\n/.test(N.metin), 'Pencere yeniden açılınca olay yeri hazır geliyor', N.yer);
    await kapat(P); await sleep(150);
    d = await P.evaluate(() => { const H = window.__hisar; return { sabit: H.tkDtg(Date.UTC(2026, 11, 12, 13, 0)), aylar: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(m => H.tkDtg(new Date(2026, m, 5, 9, 7).getTime())) }; });
    ok(d.sabit === '121600 ARA C 26', 'Tarih-saat grubu: 12 Aralık 2026 16.00 → "121600 ARA C 26"', d.sabit);
    ok(d.aylar.every((x, i) => new RegExp('^050907 ' + AYLAR[i] + ' C 26$').test(x)), 'Tarih-saat grubunda gün, saat ve dakika iki haneli; ay adları Türkçe kısaltma', d.aylar);

    // geçmiş ve gruplar
    await P.evaluate(() => { const H = window.__hisar; H.closePages(); H.showView('gecmis'); }); await sleep(300);
    d = await P.evaluate(() => { const l = [...document.querySelectorAll('#sessList .h-sess')]; return { n: l.length, etiket: l.length ? !!l[0].querySelector('.tag.tk') : false, yazi: l.length ? l[0].querySelector('.sn').textContent : '' }; });
    ok(d.n === 1 && d.etiket && /Serbest Antrenman - 5 Atış/.test(d.yazi) && /Takım/.test(d.yazi), 'Geçmişte atıcının oturumu "Takım" etiketiyle görünüyor', d);
    await P.evaluate(() => window.__hisar.openGroups()); await sleep(300);
    d = await P.evaluate(() => [...document.querySelectorAll('#pgBody [data-tks]')].map(x => x.textContent.replace(/\s+/g, ' ')));
    ok(d.length === 1 && /1\. Tim/.test(d[0]) && /Serbest Antrenman · 3 atıcı/.test(d[0]) && d[0].includes(tr1(takimOrt)), 'Gruplar sayfasında "Takım atışları" altında kayıt var', d);
    await P.click('#pgBody [data-g="g1"]'); await sleep(300);
    d = await P.evaluate(() => ({ dugme: (document.getElementById('gTakim') || {}).textContent, kayit: document.querySelectorAll('#pgBody [data-tks]').length }));
    ok(d.dugme === 'Takım atışı başlat' && d.kayit === 1, 'Grup sayfasında "Takım atışı başlat" düğmesi ve grubun geçmiş turu var', d);
    await P.click('#pgBody [data-tks]'); await sleep(300);
    R = await P.evaluate(SONUC);
    ok(R.baslik === 'Takım sonucu' && R.satir.length === 3 && R.ort === tr1(takimOrt), 'Kayda dokununca takım sonucu yeniden açılıyor', R);
    await P.click('#tkYeni'); await sleep(300);
    let K = await P.evaluate(KURULUM);
    ok(K.baslik === 'Takım atışı' && K.secili === 'g1' && K.dr.join() === 'degerlendirme,serbest*' && K.at.join() === '5*,10,15,20' && K.satir.length === 3, '"Aynı takımla yeniden" kurulumu aynı grup ve ayarlarla açıyor', K);
    await P.evaluate(() => { const H = window.__hisar; H.closePages(); H.openGroups(); }); await sleep(250); await P.click('#pgBody [data-g="g1"]'); await sleep(250); await P.click('#gTakim'); await sleep(300);
    K = await P.evaluate(KURULUM);
    ok(K.baslik === 'Takım atışı' && K.secili === 'g1', 'Grup sayfasındaki düğme kurulumu o grupla açıyor', K);
    // kaydı silme
    await P.evaluate(() => { const H = window.__hisar; H.closePages(); H.tkSonucAc(H.tkListe()[0].id); }); await sleep(250);
    await P.click('#tkSil'); await sleep(150);
    d = await P.evaluate(() => document.getElementById('tkSilBox').textContent);
    ok(/Bu takım sonucu silinsin mi\? \(atıcıların oturumları kalır\)/.test(d), 'Silmeden önce soruluyor', d);
    await P.click('#tkSilH'); await sleep(150);
    ok(await P.evaluate(() => !!document.getElementById('tkSil') && window.__hisar.tkListe().length === 1), '"Vazgeç" kaydı bırakıyor');
    await P.click('#tkSil'); await sleep(120); await P.evaluate(() => window.__hisar.toastSil()); await P.click('#tkSilE'); await sleep(250);
    d = await P.evaluate(DURUM);
    ok(d.tur === 0 && d.toast === 'Takım sonucu silindi.' && d.oturum.filter(s => s.tk === r1.tk).length === 3, 'Takım sonucu silinir, atıcıların oturumları kalır', d);
    ok(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  })();

  /* 3) Değerlendirme Testi, erken bitirme, yedek */
  const degerlendirme = ok => (async () => {
    const { ctx, page: P, errs } = await openApp(browser, { port: PORT, init: [FAKE, SPY], tz: 'UTC' });
    await P.evaluate(KUR, { kisi: KISI(), grup: GRUP(), ek: { tkAtis: 5, tkYer: 'Gizli yer' } });
    ok(await bagla(P), 'Sahte sensör bağlandı');
    await P.evaluate(() => window.__hisar.tkKur('g2')); await sleep(300);
    let K = await P.evaluate(KURULUM);
    ok(K.secili === 'g2' && K.dr.join() === 'degerlendirme*,serbest' && K.on && K.satir.join('|') === 'pc:1. Hasan Çelik|pd:2. Veli Şahin', 'Kurulum istenen grupla ve Değerlendirme Testi ile açılıyor', K);
    await P.click('#tkBasla'); await sleep(300);
    let L = await P.evaluate(LISTE);
    ok(L.ad === '2. Tim' && L.alt === 'Değerlendirme Testi · kişi başı 10 atış · Kuru tetik', 'Değerlendirme Testi turunda kişi başı 10 atış (kayıtlı 5 seçimi geçerli değil)', L);
    await P.click('#tkGit'); await sleep(350);
    let O = await P.evaluate(ON);
    ok(O.ad === 'Hasan Çelik' && O.ust === 'Takım atışı · 2. Tim · 1/2 · 10 atış' && O.baslik === 'Değerlendirme Testi' && O.prof === 'pc', 'İlk atıcının sırası açıldı', O);
    ok(!(await P.evaluate(() => window.__said.some(x => /Sıradaki atıcı/.test(x)))), 'Ses kapalıyken sıradaki atıcı duyurulmuyor');
    const r = await P.evaluate(AT, { n: 10, dx: 0.1, dy: 0.05, ara: 1300 });
    ok(!r.err && r.auto && r.n === 10 && r.who === 'pc' && r.kayitli && r.tk && r.dugme === 'Sıradaki: Veli Şahin', 'Değerlendirme Testi 10. atışta kendiliğinden bitti, oturum atıcıya kaydedildi', r);
    await P.click('#tkListeGit'); await sleep(300);
    // atmış atıcıya dokununca: yeniden attırma sorusu
    await P.click('#pgBody [data-tk="pc"]'); await sleep(250);
    let d = await P.evaluate(() => ({ acik: !document.getElementById('sheet').hidden, baslik: document.getElementById('sheetTitle').textContent, yazi: document.getElementById('sheetBody').textContent.replace(/\s+/g, ' '), dugme: (document.getElementById('askOk') || {}).textContent }));
    ok(d.acik && d.baslik === 'Hasan Çelik' && d.yazi.includes(tr1(r.ort) + ' ortalama, 10 atış. Yeniden atarsa yeni sonuç bunun yerine geçer.') && d.dugme === 'Yeniden atsın', 'Atmış atıcıya dokununca yeniden attırma soruluyor', d);
    await kapat(P); await sleep(200);
    d = await P.evaluate(DURUM);
    ok(d.sayfa === 'Takım atışı' && !d.oturumEkrani && d.aktif.atan.join() === 'pc', 'Vazgeçince sonuç yerinde kalıyor', d);
    // kalanları beklemeden bitir
    await P.click('#tkBit'); await sleep(200);
    d = await P.evaluate(() => document.getElementById('tkBitBox').textContent);
    ok(/^1 atıcı atmadı\. Bitirilsin mi\?/.test(d), '"Kalanları beklemeden bitir" önce soruyor', d);
    await P.click('#tkHayir'); await sleep(200);
    L = await P.evaluate(LISTE); d = await P.evaluate(DURUM);
    ok(L.bit === 'Kalanları beklemeden bitir' && d.aktif, '"Vazgeç" turu sürdürüyor', L);
    await P.click('#tkBit'); await sleep(150); await P.click('#tkEvet'); await sleep(400);
    let R = await P.evaluate(SONUC); d = await P.evaluate(DURUM);
    ok(R.baslik === 'Takım sonucu' && R.sayi.join('|') === [tr1(r.ort), '1', '10'].join('|') && R.satir.length === 2, 'Erken bitirilen turun sonucu açıldı', R);
    ok(R.satir[0].sira === '1' && R.satir[0].ad === 'Hasan Çelik' && R.satir[0].alt === `10 atış · en iyi ${Math.round(r.en)}` && R.satir[1].sira === '–' && R.satir[1].ad === 'Veli Şahin' && R.satir[1].alt === 'Atmadı' && R.satir[1].skor === '–', 'Atmayan atıcı sıralamanın sonunda "Atmadı" olarak duruyor', R.satir);
    ok(d.prof === 'p1' && !d.aktif && d.bitmis === 1, 'Turda olmayan önceki atıcıya dönüldü', d);
    await P.click('#tkNot'); await sleep(300);
    let N = await P.evaluate(NOT);
    ok(N.yer === 'Gizli yer' && /\nOLAY YERİ: Gizli yer\n/.test(N.metin) && /\nOLAY TARİHİ: \d{6} [A-ZŞİĞ]{3} Z \d\d\n/.test(N.metin), 'Kayıtlı olay yeri hazır geliyor; saat dilimi harfi UTC için Z', N.metin.slice(0, 200));
    ok(N.metin.includes('1. Atışa “2. Tim” grubundan 1 personel katıldı. Değerlendirme Testi alıştırmasında kişi başı 10 atış yapıldı (toplam 10 atış).') && /\n\d\. Atış yapmayan: Veli Şahin\.\n/.test(N.metin) && /\n   \(1\) Hasan Çelik: /.test(N.metin) && !/\(2\)/.test(N.metin), 'Bilgi notunda katılan sayısı doğru, atmayan ayrıca yazılıyor', N.metin);
    await kapat(P); await sleep(150);
    ok(await P.evaluate(() => window.__hisar.tkDtg(Date.UTC(2026, 11, 12, 13, 0))) === '121300 ARA Z 26', 'Tarih-saat grubu UTC\'de "121300 ARA Z 26"');

    // yedek: süren bir tur daha açılır (yedekle taşınmamalı), dışa aktarılır
    await P.evaluate(() => { const H = window.__hisar; H.closePages(); H.tkKur('g1'); }); await sleep(250); await P.click('#tkBasla'); await sleep(250);
    await P.evaluate(() => { const H = window.__hisar; H.closePages(); H.showView('ayarlar'); H.openSetPage('veri'); }); await sleep(300);
    const [inen] = await Promise.all([P.waitForEvent('download'), P.click('#dExp')]);
    const dosya = path.join(klasor, 'yedek.json'); await inen.saveAs(dosya);
    const yedek = JSON.parse(fs.readFileSync(dosya, 'utf8'));
    ok(yedek.settings.takim.length === 2 && yedek.settings.takim.filter(x => x.bitti).length === 1 && yedek.sessions.length === 1 && yedek.sessions[0].tk === r.tk, 'Yedek dosyasında takım turları ve atıcının oturumu var', { tur: yedek.settings.takim.length, oturum: yedek.sessions.length });
    ok(yedek.settings.tkYer === '' && !JSON.stringify(yedek).includes('Gizli yer'), 'Olay yeri yedek dosyasına yazılmıyor (yalnız telefonda kalır)', yedek.settings.tkYer);
    ok(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();

    // yeni kurulumda içe aktar
    const b = await openApp(browser, { port: PORT, tz: 'UTC' }); const Q = b.page;
    await Q.evaluate(() => { const H = window.__hisar; H.showView('ayarlar'); H.openSetPage('veri'); }); await sleep(300);
    await Q.setInputFiles('#dImp', dosya); await sleep(800);
    d = await Q.evaluate(DURUM);
    ok(d.tur === 1 && d.bitmis === 1 && !d.aktif && d.oturum.length === 1 && d.oturum[0].who === 'pc', 'Yeni telefonda: bitmiş tur ve oturum geldi, yarıda kalan tur gelmedi', d);
    await Q.setInputFiles('#dImp', dosya); await sleep(600);
    ok((await Q.evaluate(DURUM)).tur === 1, 'Aynı yedek ikinci kez alınınca tur çoğalmıyor');
    await Q.evaluate(() => { const H = window.__hisar; H.closePages(); H.openGroups(); }); await sleep(300);
    d = await Q.evaluate(() => [...document.querySelectorAll('#pgBody [data-tks]')].map(x => x.textContent.replace(/\s+/g, ' ')));
    ok(d.length === 1 && /2\. Tim/.test(d[0]) && /Değerlendirme Testi · 1 atıcı/.test(d[0]), 'Gelen tur Gruplar sayfasında görünüyor', d);
    await Q.click('#pgBody [data-tks]'); await sleep(300);
    R = await Q.evaluate(SONUC);
    ok(R.baslik === 'Takım sonucu' && R.satir.map(x => x.ad + ':' + x.alt).join('|') === `Hasan Çelik:10 atış · en iyi ${Math.round(r.en)}|Veli Şahin:Atmadı` && R.ort === tr1(r.ort), 'Gelen turun sonucu adlarıyla açılıyor', R);

    // bozuk ve kötü niyetli kayıtlar
    d = await Q.evaluate(() => { const H = window.__hisar, iyi = () => ({ id: 'tabc', t: 1700000000000, bt: 1700000100000, grup: 'g9', ad: 'Deneme', drill: 'serbest', atis: 5, mode: 'kuru', silah: 'Tabanca', sira: ['pa', 'pb'], adlar: { pa: 'A', pb: 'B' },
        son: { pa: { sid: 's1', n: 5, avg: 80, en: 90, hataK: {}, t: 1, demo: false } }, bitti: true, onceki: 'p1', fazla: 'x' });
      const dene = f => { const t = iyi(); f(t); return H.tkTemiz(t); }, k = Object.keys(H.tkTemiz(iyi())).sort().join();
      const uzun = dene(t => { t.ad = 'x'.repeat(80); t.adlar.pa = 'y'.repeat(80); t.drill = 'yok'; t.atis = 7; t.mode = 'lazer'; t.son.pa.avg = 250; t.son.pa.en = -5; t.son.pa.hataK = { olmayan: 4, '<b>': 2 }; t.son.pb = { n: 'çok', avg: NaN }; });
      return { alanlar: k, tam: !!H.tkTemiz(iyi()), bos: H.tkTemiz(null), suren: dene(t => { t.bitti = false; }), kimlik: dene(t => { t.id = '<img src=x>'; }), sirasiz: dene(t => { t.sira = 'pa'; }), sonuzsuz: dene(t => { t.son = { pa: { n: 0 } }; }),
        uzun: uzun && { ad: uzun.ad.length, kisi: uzun.adlar.pa.length, drill: uzun.drill, atis: uzun.atis, mode: uzun.mode, avg: uzun.son.pa.avg, en: uzun.son.pa.en, hata: Object.keys(uzun.son.pa.hataK).length, pb: !!uzun.son.pb } }; });
    ok(d.tam && d.alanlar === 'ad,adlar,atis,bitti,bt,drill,grup,id,mode,silah,sira,son,t', 'Yedekten gelen tur yalnız bilinen alanlarıyla alınıyor', d.alanlar);
    ok(d.bos === null && d.suren === null && d.kimlik === null && d.sirasiz === null && d.sonuzsuz === null, 'Bozuk, yarıda kalmış ya da sonuçsuz kayıtlar alınmıyor', d);
    ok(d.uzun && d.uzun.ad === 30 && d.uzun.kisi === 30 && d.uzun.drill === 'serbest' && d.uzun.atis === 10 && d.uzun.mode === 'kuru' && d.uzun.avg === 100 && d.uzun.en === 0 && d.uzun.hata === 0 && !d.uzun.pb, 'Sınır dışı değerler düzeltiliyor (uzun adlar, bilinmeyen alıştırma, taşan skor, uydurma hata adları)', d.uzun);
    const y2 = JSON.parse(JSON.stringify(yedek)); y2.sessions = [];
    y2.settings.takim = [{ id: 'tzz', t: 1700000000000, grup: 'gx', ad: '<b id="xss1">Tim</b>', drill: 'serbest', atis: 5, mode: 'kuru', silah: '<i id="xss3">T</i>', sira: ['pz', 'py'], adlar: { pz: '<img id="xss2" src=x onerror="window.__xss=1">', py: 'Y' },
      son: { pz: { sid: 's', n: 5, avg: 77.7, en: 88, hataK: {}, t: 1 } }, bitti: true }];
    const dosya2 = path.join(klasor, 'yedek2.json'); fs.writeFileSync(dosya2, JSON.stringify(y2));
    await Q.evaluate(() => { const H = window.__hisar; H.closePages(); H.showView('ayarlar'); H.openSetPage('veri'); }); await sleep(300);
    await Q.setInputFiles('#dImp', dosya2); await sleep(700);
    await Q.evaluate(() => { const H = window.__hisar; H.closePages(); H.tkSonucAc('tzz'); }); await sleep(300); await Q.click('#tkNot'); await sleep(300);
    d = await Q.evaluate(() => ({ tur: window.__hisar.tkListe().length, oge: ['xss1', 'xss2', 'xss3'].filter(i => document.getElementById(i)).length, calisti: !!window.__xss, ad: (document.querySelector('#pgBody .tk-bas b') || {}).textContent, satir: (document.querySelector('#pgBody .tk-lb .lb-row span:nth-child(2)') || {}).childNodes[0].textContent,
      metin: document.getElementById('tkMetin').textContent.includes('<i id="xss3">T</i> ile kuru tetik takım atışı') }));
    ok(d.tur === 2 && d.oge === 0 && !d.calisti && d.ad === '<b id="xss1">Tim</b>' && /^<img id="xss2"/.test(d.satir) && d.metin, 'Yedekteki adlar düz yazı olarak gösteriliyor (içine konan HTML çalışmıyor)', d);
    ok(!b.errs.length, 'Sayfa hatası yok (içe aktarma)', b.errs.slice(0, 3));
    await b.ctx.close();
  })();

  /* 4) Sıra dışı durumlar */
  const siradisi = ok => (async () => {
    const { ctx, page: P, errs } = await openApp(browser, { port: PORT, init: [FAKE, SPY], tz: 'America/New_York' });
    await P.evaluate(KUR, { kisi: KISI().slice(0, 3), grup: [], prof: 'pa', el: 'L', ek: { sound: 'bip' } });      // telefonun sahibi: solak Mehmet Kaya; ses ayarı "Bip"
    ok(await bagla(P), 'Sahte sensör bağlandı');
    await P.evaluate(() => window.__hisar.showView('alistirma')); await P.click('#tkRow'); await sleep(250);
    let K = await P.evaluate(KURULUM);
    ok(!K.grup && K.satir.length === 3, 'Grup yokken kurulum bütün atıcılarla açılıyor (seçim kutusu yok)', K);
    await P.click('#tkDr button[data-v="serbest"]'); await sleep(200); await P.click('#tkAt button[data-v="5"]'); await P.click('#tkBasla'); await sleep(300);
    let L = await P.evaluate(LISTE);
    ok(L.ad === 'Tüm atıcılar' && L.git === 'Sıradaki: Ahmet Yılmaz', 'Tur "Tüm atıcılar" ile başladı', L);
    // sırayı atlama: üçüncü atıcı önce atar
    await P.click('#pgBody [data-tk="pb"]'); await sleep(350);
    let O = await P.evaluate(ON);
    ok(O.gorunur && O.ad === 'Ali Demir' && O.ust === 'Takım atışı · Tüm atıcılar · 3/3 · 5 atış' && O.prof === 'pb' && O.el === 'R' && O.tk === 'pb', 'Listeden adına dokunulan atıcının sırası açılıyor (sıra atlanabiliyor)', O);
    ok(!(await P.evaluate(() => window.__said.some(x => /Sıradaki atıcı/.test(x)))), 'Ses ayarı "Bip" iken sıradaki atıcı sesle söylenmiyor');
    // geri: atmadan listeye dönülür, sırası açılan atıcı atlanmaz
    await P.click('#sessBack'); await sleep(300);
    L = await P.evaluate(LISTE);
    ok(L.acik && L.baslik === 'Takım atışı' && L.git === 'Sıradaki: Ali Demir' && L.satir.find(x => x.pid === 'pb').sn && L.durum === '0 / 3 atıcı attı', 'Oturum ekranında geri tuşu sıra listesine döndürüyor; sırası açılan atıcı "Sıradaki" kalıyor', L);
    await P.click('#tkGit'); await sleep(350);
    const r1 = await P.evaluate(AT, { n: 5, dx: 0.5, dy: 0.2, ara: 1300 });
    ok(!r1.err && r1.auto && r1.n === 5 && r1.who === 'pb' && r1.dugme === 'Sıradaki: Ahmet Yılmaz', 'Son sıradaki atıcıdan sonra baştaki atmamış atıcıya dönülüyor', r1);
    // yeniden atsın
    const r2 = await P.evaluate(AT, { n: 5, dx: 0.04, dy: 0.02, ara: 1300, bas: 'tekrar' });
    let d = await P.evaluate(() => { const H = window.__hisar, T = H.tkAktif(); return { sid: T.son.pb.sid, n: T.son.pb.n, avg: T.son.pb.avg, oturum: H.sessions.filter(s => s.who === 'pb' && s.tk === T.id).length, atan: Object.keys(T.son).join() }; });
    ok(!r2.err && r2.auto && r2.n === 5 && r2.who === 'pb' && r2.sid !== r1.sid && r2.dugme === 'Sıradaki: Ahmet Yılmaz', '"Yeniden atsın" aynı atıcıya yeni oturum açıyor', r2);
    ok(d.sid === r2.sid && d.n === 5 && Math.abs(d.avg - r2.ort) < 0.01 && d.oturum === 2 && d.atan === 'pb', 'Takım sonucunda atıcının son atışı geçerli; iki oturum da geçmişinde', d);
    // takım dışı alıştırma: seçili atıcı telefonun sahibine döner, atış sınırı kalkar, tur bozulmaz
    await P.evaluate(() => window.__hisar.showView('alistirma')); await sleep(200); await P.click('#drillList [data-drill="serbest"]'); await sleep(350);
    O = await P.evaluate(ON);
    ok(O.gorunur && !O.ad && O.baslik === 'Serbest Antrenman' && O.prof === 'pa' && O.el === 'L' && !O.tk, 'Tur sürerken başka bir alıştırma açılınca seçili atıcı ve eli turdan öncekine dönüyor', O);
    const r3 = await P.evaluate(AT, { n: 6, dx: 0.1, dy: 0.1, ara: 1300, bekle: 1500 });
    d = await P.evaluate(DURUM);
    ok(!r3.err && !r3.auto && r3.n === 6 && r3.who === 'pa' && !r3.tk && r3.kayitli && r3.dugme === 'Yeni oturum' && !r3.tkB && !/Takım/.test(r3.etiket) && !r3.tekrar, 'Takım dışı oturum: 5 atışta durmuyor, takım işareti yok, kendi adına kaydediliyor', r3);
    ok(d.aktif && d.aktif.atan.join() === 'pb' && d.aktif.sira.join() === 'p1,pa,pb', 'Araya giren oturum turu bozmadı', d.aktif);
    await P.evaluate(() => window.__hisar.showView('alistirma')); await sleep(200);
    d = await P.evaluate(() => document.getElementById('tkRow').textContent.replace(/\s+/g, ' '));
    ok(/Sürüyor: Tüm atıcılar · 1\/3 atıcı attı/.test(d), 'Eğitim listesi turun sürdüğünü gösteriyor', d);
    await P.click('#tkRow'); await sleep(300);
    L = await P.evaluate(LISTE);
    ok(L.acik && L.git === 'Sıradaki: Ahmet Yılmaz' && L.durum === '1 / 3 atıcı attı', 'Satıra dokununca kurulum değil, süren turun listesi açılıyor', L);
    // silinen atıcı
    await P.evaluate(() => { const H = window.__hisar, S = H.S; S.profiles = S.profiles.filter(p => p.id !== 'p1'); H.saveMeta(); H.tkMerkezAc(); H.toastSil(); }); await sleep(250);
    L = await P.evaluate(LISTE);
    ok(L.satir.length === 3 && L.satir[0].ad === 'Ahmet Yılmaz', 'Silinen atıcının adı listede duruyor (kayıtlı addan)', L.satir);
    await P.click('#pgBody [data-tk="p1"]'); await sleep(300);
    L = await P.evaluate(LISTE); d = await P.evaluate(DURUM);
    ok(d.toast === 'Bu atıcı silinmiş; sıradan çıkarıldı.' && d.aktif.sira.join() === 'pa,pb' && L.satir.length === 2 && L.git === 'Sıradaki: Mehmet Kaya' && !d.oturumEkrani, 'Silinen atıcıya dokununca sıradan çıkarılıyor', { d: d.aktif, toast: d.toast, L });
    // süren oturum varken tur bitirilemez, listeye geçilemez, başka atıcıya geçilemez
    await P.click('#tkGit'); await sleep(350);
    const r4 = await P.evaluate(AT, { n: 5, dx: 0.2, dy: 0.1, ara: 1300, aktifken: 'pb' });
    ok(r4.koruma && r4.koruma.aktif && r4.koruma.tur && r4.koruma.ekran && r4.koruma.tk === 'pa' && r4.koruma.toast.length === 4 && r4.koruma.toast.every(x => x === 'Önce süren oturumu durdur.'), 'Atış sürerken tur bitirilemiyor, listeye ya da başka atıcıya geçilemiyor', r4.koruma);
    ok(!r4.err && r4.auto && r4.n === 5 && r4.who === 'pa' && r4.el === 'L' && r4.dugme === 'Takım sonucu', 'Kalan atıcı attı; sıra bitti', r4);
    await P.click('#btnStop'); await sleep(400);
    let R = await P.evaluate(SONUC); d = await P.evaluate(DURUM);
    ok(R.baslik === 'Takım sonucu' && R.satir.length === 2 && R.sayi[1] === '2' && R.sayi[2] === '10' && R.ort === tr1((r2.ort * r2.gecerli + r4.ort * r4.gecerli) / (r2.gecerli + r4.gecerli)), 'Sonuçta yalnız sırada kalan iki atıcı var; ortalama son atışlardan', R);
    ok(d.prof === 'pa' && d.el === 'L' && !d.aktif && d.bitmis === 1, 'Tur bitince telefonun sahibine ve sol eline dönüldü', d);
    await P.click('#tkNot'); await sleep(300);
    let N = await P.evaluate(NOT);
    ok(N.metin.includes('1. Atışa 2 personel katıldı. Serbest Antrenman alıştırmasında kişi başı 5 atış yapıldı (toplam 10 atış).') && !/grubundan/.test(N.metin) && !/Atış yapmayan/.test(N.metin), '"Tüm atıcılar" turunun notunda grup adı yazılmıyor', N.metin);
    ok(/\nOLAY YERİ: …\n/.test(N.metin) && /\nOLAY TARİHİ: \d{6} [A-ZŞİĞ]{3} [RQ] \d\d\n/.test(N.metin), 'Olay yeri yazılmadıysa boşluk bırakılıyor; saat dilimi harfi bulunulan yere göre', N.metin.slice(0, 180));
    await kapat(P); await sleep(150);
    d = await P.evaluate(() => { const H = window.__hisar; return [H.tkDtg(Date.UTC(2026, 11, 12, 13, 0)), H.tkDtg(Date.UTC(2026, 6, 4, 16, 30))]; });
    ok(d[0] === '120800 ARA R 26' && d[1] === '041230 TEM Q 26', 'Tarih-saat grubu başka saat dilimlerinde de doğru harfi veriyor (kış R, yaz Q)', d);
    ok(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  })();

  /* 5) Deneme kaynağı, dar ekran, uzun ad */
  const deneme = ok => (async () => {
    const { ctx, page: P, errs } = await openApp(browser, { port: PORT, init: [SPY], viewport: { width: 320, height: 568 } });
    const UZUN = 'Kıdemli Başçavuş Abdurrahman Y';
    await P.evaluate(KUR, { kisi: [{ id: 'p1', ad: 'Ahmet Yılmaz' }, { id: 'pu', ad: UZUN }], grup: [], ek: { autoShot: true } });
    await P.evaluate(() => { const H = window.__hisar; H.selectSource('demo', true); H.showView('alistirma'); }); await sleep(300);
    await P.click('#tkRow'); await sleep(250); await P.click('#tkDr button[data-v="serbest"]'); await sleep(200); await P.click('#tkAt button[data-v="5"]'); await P.click('#tkBasla'); await sleep(300);
    const sira = async () => { await P.click('#btnStart'); await sleep(400);
      const bitti = await waitFor(P, () => { const h = window.__hisar; return !h.cur.run && h.cur.sess && h.cur.sess.shots.length >= 5; }, 70000); await sleep(500);
      return Object.assign({ bitti }, await P.evaluate(() => { const H = window.__hisar, b = document.getElementById('btnStop'), r = b.getBoundingClientRect(), sp = b.querySelector('span');
        return { n: H.cur.sess.shots.length, demo: H.isDemoSess(H.cur.sess), dugme: sp.textContent, sol: Math.round(r.left), sag: Math.round(r.right), en: innerWidth, kisa: sp.scrollWidth > sp.clientWidth, etiket: document.getElementById('sessTags').innerText.replace(/\s+/g, ' ').trim(), kayitli: H.sessions.filter(s => !s.sample).length }; })); };
    await P.click('#tkGit'); await sleep(350);
    const s1 = await sira(); let t = await P.evaluate(TASMA);
    ok(s1.bitti && s1.n === 5 && s1.demo && s1.kayitli === 0, 'Deneme kaynağıyla sıra 5 atışta bitiyor; oturum geçmişe yazılmıyor', s1);
    ok(s1.dugme === 'Sıradaki: ' + UZUN && s1.sol >= 0 && s1.sag <= s1.en && tasmaYok(t), '320 px: uzun adlı "Sıradaki" düğmesi ekrana sığıyor (gerekirse üç noktayla kısalır)', { s1, t });
    ok(/Takım · Ahmet Yılmaz · 1\/2/.test(s1.etiket) && /Deneme · kaydedilmez/.test(s1.etiket), 'Takım ve deneme etiketleri birlikte görünüyor', s1.etiket);
    await P.click('#btnStop'); await sleep(350);
    let O = await P.evaluate(ON); let g = await P.evaluate(() => { const r = document.getElementById('btnStart').getBoundingClientRect(); return { ust: Math.round(r.top), alt: Math.round(r.bottom), ekran: innerHeight }; }); t = await P.evaluate(TASMA);
    ok(O.ad === UZUN && g.ust >= 0 && g.alt <= g.ekran && tasmaYok(t), '320×568: uzun ad başlamadan önceki ekrana sığıyor, "Başla" görünüyor', { O, g, t });
    ok(O.uyari && O.uyari[0] >= O.adKutu[1], '320×568: güvenlik uyarısı iki satırlık adı da örtmüyor', { uyari: O.uyari, ad: O.adKutu });
    const s2 = await sira();
    ok(s2.bitti && s2.n === 5 && s2.dugme === 'Takım sonucu', 'İkinci atıcı da attı', s2);
    await P.click('#btnStop'); await sleep(400);
    let R = await P.evaluate(SONUC); t = await P.evaluate(TASMA); g = await P.evaluate(GORUNUR, '#tkNot');
    ok(R.baslik === 'Takım sonucu' && R.satir.length === 2 && R.sayi[2] === '10' && R.notlar.some(x => /Deneme kaynağıyla yapılan atışlar geçmişe kaydedilmez; yalnız bu sonuçta görünür\./.test(x)), 'Sonuç sayfası deneme olduğunu söylüyor', R);
    ok(tasmaYok(t) && g.ic, '320×568: sonuç sayfası taşmıyor, "Bilgi notu hazırla" görünüyor', { t, g });
    await P.click('#tkNot'); await sleep(300);
    let N = await P.evaluate(NOT); t = await P.evaluate(TASMA); g = await P.evaluate(() => { const r = document.getElementById('tkKopya').getBoundingClientRect(); return { alt: Math.round(r.bottom), ekran: innerHeight }; });
    ok(/\n\d\. DİKKAT: Bu sonuç uygulamanın deneme kaynağıyla \(sanal atıcı\) üretilmiştir; gerçek atış sonucu değildir\.\n\nArz ederim\.$/.test(N.metin), 'Bilgi notu, sonucun deneme kaynağıyla üretildiğini açıkça yazıyor', N.metin.slice(-220));
    ok(tasmaYok(t) && g.alt <= g.ekran, '320×568: bilgi notu penceresi sığıyor', { t, g });
    ok(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  })();

  const defterler = await Promise.all([
    yurut(defter('1) Eğitim listesindeki satır ve kurulum sayfası'), kurulum),
    yurut(defter('2) Üç atıcılı tur: sıra, sonuç, bilgi notu (sahte sensör, Serbest Antrenman, kişi başı 5 atış)'), tur),
    yurut(defter('3) Değerlendirme Testi, kalanları beklemeden bitirme, yedekle taşıma'), degerlendirme),
    yurut(defter('4) Vazgeçme, sıra atlama, yeniden atış, takım dışı alıştırma, silinen atıcı'), siradisi),
    yurut(defter('5) Deneme kaynağıyla tur, dar ekran ve uzun ad'), deneme),
  ]);
  defterler.forEach(dok);

  await browser.close(); srv.close();
  try { fs.rmSync(klasor, { recursive: true, force: true }); } catch (e) {}
  process.exit(finish('Takım atışı testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
