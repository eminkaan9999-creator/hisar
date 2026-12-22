// Sesli Komutlu Hedef testi (sürüm 46; sahte sensör + sahte kamera + konuşma dinleyicisi): hedef hazır değilken Başla'nın
// kurulum penceresini açması, Kamera ekranında hedefin kendiliğinden aranıp bulunması ve alıştırmaya dönüş; komutların
// sesli söylenmesi (numara / şekil adı); doğru şekil, tam merkez, yanlış şekil, karavana, kaçan komut, lazer görülmedi,
// komut yokken atış; tepki süresinin sesin başladığı andan ölçülmesi; oturum özeti, tablo, hedefin altındaki yazı;
// ayar sayfası; görsel işaretin bütün ekranı kaplaması; deneme modunda sanal isabet. Gerçek kamera, lazer ve ses testi değildir.
// Sahte lazer noktası 160 ms yanar: bu test alıştırmanın mantığını sınar, kameranın kısa darbeyi yakalama sınırını değil
// (o sınır lazer_testi.js ve akilli_hedef_testi.js'de 100 ms ile sınanır).
'use strict';
const { serve, check, section, finish, openApp, chromium, fs, path, sleep } = require('./ortak');
const PORT = 8834;
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
const CAM = fs.readFileSync(path.join(__dirname, 'sahte_kamera.js'), 'utf8');
// konuşmayı dinle: söylenenler kaydedilir; ses 150 ms sonra "başlar" (tarayıcının onstart bildirimi)
const SPY = `window.__said=[]; try{ if(window.speechSynthesis){ window.speechSynthesis.cancel=function(){}; window.speechSynthesis.speak=function(u){ const t=String(u&&u.text||'').trim(); if(!t) return;
  window.__said.push({t:performance.now(),m:t}); if(u.onstart) setTimeout(()=>{ try{ u.onstart(); }catch(e){} },150); }; } }catch(e){}`;
async function waitFor(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(80); } return false; }
const SAYI = ['Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'];

(async () => {
  const srv = await serve(PORT); const browser = await chromium.launch();
  const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE, CAM, SPY] });
  const H = (fn, a) => page.evaluate(fn, a);
  await H(() => { window.__cam.hedef = 'akilli'; const h = window.__hisar; h.S.mic = 'kapali'; h.S.sensorShotBeep = false; h.S.mode = 'kuru'; h.S.dist = 5; h.S.sound = 'tam'; h.S.greet = false;
    h.S.dset = { komut: { rounds: 6, tur: 'sayi', sure: 3 } }; h.applyCfg(); h.selectSource('sensor', true); });
  check(await waitFor(page, () => window.__hisar.ble.st === 'bagli', 9000), 'Sensör bağlandı');

  section('Alıştırma listede, ayarı var');
  const tanim = await H(() => { const h = window.__hisar, d = h.DR.find(x => x.id === 'komut'); h.showView('alistirma'); return d && { ad: d.ad, hedef: d.hedef, talimat: d.talimat }; });
  check(tanim && tanim.ad === 'Sesli Komutlu Hedef' && /Beş!/.test(tanim.talimat) && /Yıldız!/.test(tanim.talimat), 'Alıştırma tanımlı: "Sesli Komutlu Hedef", talimatta iki komut türü', tanim);
  await page.click('#drMore'); await sleep(200);
  check(await H(() => !!document.querySelector('#drillList [data-drill="komut"]')), 'Eğitim listesinde ("Diğer antrenmanlar") görünüyor');

  section('Hedef hazır değilken Başla: kurulum penceresi, kamera, kendiliğinden bulma');
  await page.click('#drillList [data-drill="komut"]'); await sleep(400);
  check(await H(() => window.__hisar.curView === 'oturum' && window.__hisar.cur.sess.drill === 'komut' && /Sesli Komutlu Hedef/.test(document.getElementById('preStart').textContent)), 'Alıştırma ekranı açıldı');
  await page.click('#btnStart'); await sleep(300);
  const pen = await H(() => ({ acik: !document.getElementById('sheet').hidden, baslik: document.getElementById('sheetTitle').textContent, kur: !!document.getElementById('kmtKur'), pdf: !!document.getElementById('kmtPdf'), run: !!(window.__hisar.cur.run && window.__hisar.cur.run.active) }));
  check(pen.acik && pen.baslik === 'Önce Hisar Akıllı Hedef' && pen.kur && pen.pdf && !pen.run, 'Hedef yokken oturum başlamadı; "Önce Hisar Akıllı Hedef" penceresi (Kamera ekranını aç, Hedefi indir)', pen);
  await page.click('#kmtKur');
  check(await waitFor(page, () => window.__hisar.curView === 'kamera' && window.__hisar.S.lazer.on && window.__hisar.S.lazer.tip === 'akilli', 3000), 'Kamera ekranı açıldı: kamerayla puanlama açık, hedef türü "Hisar Akıllı Hedef"');
  check(await waitFor(page, () => window.__hisar.lzHazir(), 6000), 'Hedef düğmeye basmadan arandı ve bulundu');
  await sleep(400);
  await page.selectOption('#kmKyn', 'fisek'); await sleep(400);
  const don = await H(() => ({ yazi: document.getElementById('kmBasla').textContent, kapali: document.getElementById('kmBasla').disabled, bek: window.__hisar.cur.bekleyen }));
  check(/Sesli Komutlu Hedef'e geç/.test(don.yazi) && !don.kapali && don.bek === 'komut', 'Kamera ekranındaki düğme: "Sesli Komutlu Hedef\'e geç"', don);
  await page.click('#kmBasla'); await sleep(400);
  check(await H(() => window.__hisar.curView === 'oturum' && window.__hisar.cur.sess.drill === 'komut' && !window.__hisar.cur.bekleyen), 'Düğme alıştırmaya geri götürdü');

  section('Oturum: komutlar sesli, altı durum');
  await page.click('#btnStart'); await sleep(300);
  if (await H(() => !document.getElementById('sheet').hidden && !!document.getElementById('mpGo'))) { await page.click('#mpGo'); await sleep(200); }   // yön testi sorusu
  check(await waitFor(page, () => { const r = window.__hisar.cur.run; return !!(r && r.active && window.__hisar.LZ.stream && window.__hisar.LZ.kare.length > 20); }, 5000), 'Oturum başladı, kamera açık');
  check(await H(() => { const s = window.__hisar.cur.sess; return s.lzTip === 'akilli' && s.lzKyn === 'fisek' && s.drill === 'komut'; }), 'Oturuma akıllı hedef ve fişek yazıldı');
  // komut yokken atış
  await H(() => { const F = window.__fake, C = window.__cam, seq = F.head + 60, tb = F.t0 + seq * 5, q = C.akhMm(window.__hisar.akhMerkez(5)); C.dots.push({ t0: tb, t1: tb + 160, x: q[0], y: q[1], renk: 'kirmizi' }); F.addShot(seq, { dx: 0, dy: 0, click: null }); });
  const komutBekle = async () => { const ok = await waitFor(page, () => { const r = window.__hisar.cur.run; return !!(r && r.active && r.st.goT != null && !r.st.got && r.st.n); }, 9000); if (!ok) return null;
    await sleep(260);                                                             // sesin "başlaması" (150 ms) geçsin
    return H(() => { const r = window.__hisar.cur.run, st = r.st; return { n: st.n, goT: st.goT, soz: st.soz, tur: st.rounds, panel: document.getElementById('drillPanel').textContent, flash: (() => { const f = document.getElementById('flash'), b = f.getBoundingClientRect(); return { gizli: f.hidden, w: b.width, h: b.height, yazi: f.textContent }; })(), ww: innerWidth, wh: innerHeight }; }); };
  const vur = async (mm, bekle = 1700) => { const tb = await H(o => { const F = window.__fake, C = window.__cam, seq = F.head + 70, tb = F.t0 + seq * 5;
      if (o) { const q = C.akhMm(o); C.dots.push({ t0: tb, t1: tb + 160, x: q[0], y: q[1], renk: 'kirmizi' }); } F.addShot(seq, { dx: 0, dy: 0, click: null }); return tb; }, mm);
    await sleep(bekle);
    return H(tb => { const h = window.__hisar, s = h.cur.sess, q = s.shots[s.shots.length - 1]; return { tb, n: s.shots.length, x: q && q.x, lz: q && q.lz, msg: h.cur.run ? h.cur.run.msg : '', metin: q ? h.hedefMetin(s, s.shots, q, h.cur.run, false, false).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') : '' }; }, tb); };
  await sleep(1500);
  const erken = await H(() => { const s = window.__hisar.cur.sess, q = s.shots[0]; return { n: s.shots.length, x: q && q.x, msg: window.__hisar.cur.run.msg }; });
  check(erken.n === 1 && erken.x && erken.x.erken === true && !erken.x.komut, 'Komut gelmeden yapılan atış sayılmadı (erken)', erken);

  // 1) doğru şekil, tam merkez
  let k = await komutBekle();
  check(k && k.n >= 1 && k.n <= 12 && k.soz === SAYI[k.n - 1], `1. komut: "${k && k.soz}!" (şekil ${k && k.n})`, k);
  check(k && !k.flash.gizli && Math.abs(k.flash.w - k.ww) < 2 && Math.abs(k.flash.h - k.wh) < 2 && k.flash.yazi === String(k.n), 'Görsel işaret bütün ekranı kaplıyor ve numarayı gösteriyor', k && k.flash);
  check(k && new RegExp('^' + k.n).test(k.panel.replace(/.*sn|.*–/, '').trim() || k.panel.slice(-2).trim()) || (k && k.panel.includes(String(k.n))), 'Panelde istenen şekil yazıyor', k && k.panel);
  const said1 = await H(() => window.__said.slice());
  check(said1.length === 1 && said1[0].m === SAYI[k.n - 1] + '!', 'Komut sesli söylendi', said1.map(x => x.m));
  check(Math.abs(k.goT - (said1[0].t + 150)) < 40, 'Tepki süresinin başı: sesin başladığı an (komuttan 150 ms sonra)', { goT: k.goT, soz: said1[0].t });
  let r = await vur(await H(n => window.__hisar.akhMerkez(n), k.n));
  check(r.x && r.x.komut === 'dogru' && r.x.ist === k.n && r.lz && r.lz.sekil === k.n && r.lz.tam, 'Doğru şeklin ortasına atış: doğru, tam merkez', { x: r.x, lz: r.lz });
  check(r.x && Math.abs(r.x.react - (r.tb - k.goT)) < 150, `Tepki süresi ölçüldü: ${r.x && r.x.react} ms (beklenen ≈ ${Math.round(r.tb - k.goT)} ms)`, { react: r.x && r.x.react, bek: r.tb - k.goT });
  check(/DOĞRU · \d+ · [A-ZÇĞİÖŞÜ ]+ · TAM MERKEZ/.test(r.metin) && /Tepki \d,\d\d sn/.test(r.metin), 'Hedefin altında: "DOĞRU · n · ŞEKİL · TAM MERKEZ", tepki süresi', r.metin.slice(0, 140));
  check(await waitFor(page, () => window.__said.some(x => x.m === 'Doğru, tam merkez.'), 1500), 'Sonuç sesli söylendi: "Doğru, tam merkez."', await H(() => window.__said.map(x => x.m)));

  // 2) yanlış şekil
  k = await komutBekle(); const yanlis = k.n === 12 ? 1 : k.n + 1;
  r = await vur(await H(n => window.__hisar.akhMerkez(n), yanlis));
  check(r.x && r.x.komut === 'yanlis' && r.x.ist === k.n && r.lz.sekil === yanlis, `Başka şekle atış (istenen ${k.n}, vurulan ${yanlis}): yanlış şekil`, { x: r.x, lz: r.lz });
  check(new RegExp('YANLIŞ ŞEKİL: ' + yanlis + ' · ').test(r.metin) && new RegExp('İstenen ' + k.n + ' · ').test(r.metin), 'Hedefin altında: "YANLIŞ ŞEKİL: n · …", istenen şekil', r.metin.slice(0, 140));
  check(await waitFor(page, n => window.__said.some(x => x.m === 'Yanlış: ' + ['Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz', 'On', 'On bir', 'On iki'][n - 1] + '.'), 1500, yanlis), 'Sesli: "Yanlış: <vurulan şekil>."');

  // 3) karavana
  k = await komutBekle();
  r = await vur([77.5, 106]);
  check(r.x && r.x.komut === 'karavana' && r.lz.gor && r.lz.sekil === 0, 'Şekillerin arasına atış: karavana', { x: r.x, lz: r.lz });
  check(/KARAVANA/.test(r.metin) && new RegExp('İstenen ' + k.n + ' · ').test(r.metin), 'Hedefin altında: "KARAVANA", istenen şekil', r.metin.slice(0, 120));

  // 4) kaçan komut: süre (3 sn) içinde atış yok
  k = await komutBekle(); const t4 = Date.now();
  check(await waitFor(page, () => { const r = window.__hisar.cur.run; return r && r.st.miss === 1; }, 6500), `Atış yapılmayınca komut kaçtı (${((Date.now() - t4) / 1000).toFixed(1)} sn sonra)`);
  check(/Kaçırıldı: 3 saniyede atış yok/.test(await H(() => window.__hisar.cur.run.msg)), 'Panel: "Kaçırıldı: 3 saniyede atış yok (istenen …)"', await H(() => window.__hisar.cur.run.msg));

  // 5) lazer görülmedi
  k = await komutBekle();
  r = await vur(null);
  check(r.x && r.x.komut === 'gorulmedi' && r.lz && r.lz.gor === false, 'Nokta kamerada yokken atış: lazer görülmedi', { x: r.x, lz: r.lz });
  check(/LAZER GÖRÜLMEDİ/.test(r.metin), 'Hedefin altında: "LAZER GÖRÜLMEDİ"', r.metin.slice(0, 100));

  // 6) doğru şekil, kenara yakın (tam merkez değil); ardından oturum kendiliğinden biter
  k = await komutBekle();
  r = await vur(await H(n => { const c = window.__hisar.akhMerkez(n); return [c[0] + 8, c[1] + 2]; }, k.n), 1500);
  check(r.x && r.x.komut === 'dogru' && r.lz.sekil === k.n && !r.lz.tam, 'Doğru şeklin kenarına yakın atış: doğru, tam merkez değil', { x: r.x, lz: r.lz });
  check(await waitFor(page, () => { const h = window.__hisar; return !h.cur.run && h.cur.review; }, 9000), '6 komuttan sonra oturum kendiliğinden bitti');

  section('Özet ve inceleme');
  const oz = await H(() => { const h = window.__hisar, s = h.cur.sess; h.setSub('ozet');
    return { extra: s.extra, n: s.shots.length, gecerli: s.shots.filter(q => !(q.x && q.x.erken)).length, ozet: document.getElementById('sv-ozet').innerText.replace(/\s+/g, ' '),
      rev: h.hedefMetin(s, s.shots.filter(q => !(q.x && q.x.erken)), s.shots[s.shots.length - 1], null, true, false).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), kayitli: h.sessions.includes(s),
      said: window.__said.map(x => x.m) }; });
  check(oz.extra.rounds === 6 && oz.extra.ok === 2 && oz.extra.bad === 1 && oz.extra.krv === 1 && oz.extra.gyok === 1 && oz.extra.miss === 1, 'Oturum sayıları: 6 komut, 2 doğru, 1 yanlış, 1 karavana, 1 görülmedi, 1 kaçan', oz.extra);
  check(oz.n === 6 && oz.gecerli === 5 && oz.kayitli, '6 atış kaydedildi; komutsuz atış geçerli sayılmıyor (5 geçerli)', { n: oz.n, g: oz.gecerli });
  check(/Doğru şekil: 2\/6 \(%33\)/.test(oz.ozet) && /Ort\. tepki: \d,\d\d sn/.test(oz.ozet) && /Tam merkez: 1/.test(oz.ozet) && /Yanlış şekil: 1/.test(oz.ozet) && /Karavana: 1/.test(oz.ozet) && /Kaçan komut: 1/.test(oz.ozet), 'Özet satırları: doğru şekil 2/6 (%33), ort. tepki, tam merkez 1, yanlış 1, karavana 1, kaçan 1', oz.ozet.slice(0, 260));
  check(/Komut \d+ ✓ doğru · Tepki \d,\d\d sn/.test(oz.ozet) && /✗ yanlış şekil/.test(oz.ozet) && /✗ karavana/.test(oz.ozet) && /lazer görülmedi/.test(oz.ozet) && /sayılmadı \(erken\)/.test(oz.ozet), 'Atış tablosunda her atışın komutu, sonucu ve tepki süresi', oz.ozet.slice(250, 700));
  check(/6 komut: 2 doğru şekil \(1'i tam merkez\), 1 yanlış şekil, 1 karavana, 1 kaçan, 1 atışta lazer görülmedi\. Ortalama tepki \d,\d\d sn\./.test(oz.rev), 'İnceleme yazısı: "6 komut: 2 doğru şekil (1\'i tam merkez), 1 yanlış şekil, 1 karavana, 1 kaçan…"', oz.rev.slice(0, 300));
  check(oz.said.filter(m => /!$/.test(m)).length === 6 && oz.said.filter(m => /!$/.test(m)).every(m => SAYI.includes(m.slice(0, -1))), '6 komut da numarayla söylendi (ayar: Numara)', oz.said);

  section('Ayarlar: tur sayısı, komut türü, süre');
  await H(() => window.__hisar.openDrillSettings('komut')); await sleep(300);
  const ay0 = await H(() => ({ tur: Array.from(document.querySelectorAll('#dsTur button')).map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')), sure: Array.from(document.querySelectorAll('#dsSure button')).map(b => b.textContent), rounds: !!document.getElementById('dsRounds') }));
  check(ay0.rounds && ay0.tur.join() === 'Numara*,Şekil adı,Karışık' && ay0.sure.join() === '3 sn,5 sn,8 sn', 'Ayar sayfası: tur sayısı, komut (Numara / Şekil adı / Karışık), süre sınırı', ay0);
  await page.click('#dsTur button[data-v="ad"]'); await page.click('#dsRounds button[data-v="5"]'); await page.click('#dsSure button[data-v="5"]'); await sleep(100);
  const ay1 = await H(() => ({ d: window.__hisar.S.dset.komut, kayit: JSON.parse(localStorage.getItem('hisarTetik.v2.meta')).settings.dset.komut }));
  check(ay1.d.tur === 'ad' && ay1.d.rounds === 5 && ay1.d.sure === 5 && ay1.kayit.tur === 'ad', 'Seçimler kaydedildi', ay1);
  await H(() => window.__hisar.closePages()); await sleep(200);

  section('Şekil adıyla komut');
  await H(() => { const h = window.__hisar; window.__said.length = 0; h.S.dset.komut = { rounds: 2, tur: 'ad', sure: 3 }; h.openDrill('komut'); h.startRun(); });
  k = await komutBekle();
  const adlar = await H(() => window.__hisar.AKH.SEKIL.map(s => s[0]));
  check(k && k.soz === adlar[k.n - 1] && (await H(() => window.__said[0].m)) === adlar[k.n - 1] + '!', `Komut şeklin adıyla: "${k && k.soz}!"`, k);
  check(k && k.flash.yazi === adlar[k.n - 1].toLocaleUpperCase('tr') && Math.abs(k.flash.w - k.ww) < 2, 'Görsel işarette şeklin adı (büyük harf), bütün ekran', k && k.flash);
  r = await vur(await H(n => window.__hisar.akhMerkez(n), k.n));
  check(r.x && r.x.komut === 'dogru' && r.x.adla === 1, 'Adla verilen komuta doğru atış', r.x);
  await H(() => window.__hisar.stopRun(false)); await sleep(1200);
  const oz2 = await H(() => { window.__hisar.setSub('ozet'); return document.getElementById('sv-ozet').innerText.replace(/\s+/g, ' '); });
  check(new RegExp('Komut ' + adlar[k.n - 1] + ' ✓ doğru').test(oz2), 'Tabloda komut şeklin adıyla yazıyor', oz2.slice(200, 420));

  section('Kamera ekranında kısayol');
  await H(() => window.__hisar.showView('kamera')); await sleep(500);
  check(await H(() => !!document.getElementById('kmKomut') && /Alıştırmaya geç/.test(document.getElementById('kmBasla').textContent)), 'Akıllı hedef hazırken Kamera ekranında "Sesli Komutlu Hedef" düğmesi');
  await page.click('#kmKomut'); await sleep(300);
  check(await H(() => window.__hisar.curView === 'oturum' && window.__hisar.cur.sess.drill === 'komut'), 'Düğme alıştırmayı açıyor');

  section('Halkalı hedefle Başla: yine kurulum penceresi');
  await H(() => { const h = window.__hisar; h.showView('kamera'); }); await sleep(300);
  await page.selectOption('#kmTip', 'halka'); await sleep(300);
  await H(() => window.__hisar.openDrill('komut')); await sleep(300);
  await page.click('#btnStart'); await sleep(300);
  check(await H(() => !document.getElementById('sheet').hidden && document.getElementById('sheetTitle').textContent === 'Önce Hisar Akıllı Hedef' && !(window.__hisar.cur.run && window.__hisar.cur.run.active)), 'Hedef türü halkalıyken oturum başlamıyor, kurulum penceresi açılıyor');
  await H(() => { document.querySelector('#sheet [data-close]').click(); });

  check(!errs.length, 'Sayfa hatası yok', errs);
  await ctx.close();

  section('Deneme modu: kamerasız, sanal isabet');
  {
    const { ctx: c2, page: p2, errs: e2 } = await openApp(browser, { port: PORT, init: [SPY] });
    await p2.evaluate(() => { const h = window.__hisar; h.S.dset = { komut: { rounds: 3, tur: 'karisik', sure: 3 } }; h.S.sound = 'kapali'; h.selectSource('demo', true); h.openDrill('komut'); });
    await sleep(300); await p2.click('#btnStart');
    check(await waitFor(p2, () => { const r = window.__hisar.cur.run; return !!(r && r.active); }, 2000), 'Deneme modunda kurulum istenmeden başladı');
    check(await waitFor(p2, () => !window.__hisar.cur.run && window.__hisar.cur.review, 40000), '3 komutluk deneme oturumu kendiliğinden bitti');
    const d = await p2.evaluate(() => { const h = window.__hisar, s = h.cur.sess; return { extra: s.extra, x: s.shots.map(q => q.x), komut: window.__said.filter(x => /!$/.test(x.m)).length, kayitli: h.sessions.includes(s) }; });
    const cevap = d.x.filter(x => x.komut).length;
    check(d.extra.rounds === 3 && d.komut === 3 && cevap + (d.extra.miss || 0) === 3 && d.x.filter(x => x.komut).every(x => x.vur != null && x.react > 0), 'Her komuta sanal atış ve sanal isabet (doğru / yanlış / karavana)', d);
    check(!d.kayitli, 'Deneme oturumu geçmişe kaydedilmedi');
    check(!e2.length, 'Sayfa hatası yok', e2);
    await c2.close();
  }

  await browser.close(); srv.close();
  process.exit(finish('Komut testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
