// Unit CamS3 testi (sürüm 46; sahte sensör + Node'da çalışan sahte CamS3, bkz. sahte_cams3.js): kare ayıklayıcı (parça parça gelen
// akış, uzunluk başlığı olmayan akış, bozuk veri); Kamera ekranındaki CamS3 kartı; kamera kapalıyken anlaşılır hata ve kamera
// açılınca kendiliğinden bağlanma; akıllı hedefin kendiliğinden bulunması; düşük kare hızında (saniyede 12 kare) kısa lazer
// darbesinin görülmesi; oturum sırasında bağlantı kopunca yeniden bağlanma; sensör lazerinin yanma süresinin kare hızına göre
// uzatılması; görüntüyü çevirme ve baş aşağı görüntüde hedefin yeniden bulunması; bu cihazın kamerasına dönüş.
// Son bölüm (Chromium 142 ve üstü): sayfa HTTPS ve "açık internet" adresinden, kamera http://192.168.4.1 adresinde iken
// tarayıcının yerel ağ izniyle bağlantının kurulması; izin yokken söylenen yazı. Gerçek CamS3 ve Wi-Fi testi değildir.
'use strict';
const { serve, check, section, finish, openApp, chromium, fs, path, sleep, ROOT } = require('./ortak');
const { cams3, sahneCiz } = require('./sahte_cams3');
const https = require('https'), os = require('os'), cp = require('child_process');
const PORT = 8836, CPORT = 8837, SPORT = 8838, LPORT = 8839;
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
async function waitFor(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(100); } return false; }
const b64 = s => Buffer.from(s, 'base64');

(async () => {
  const srv = await serve(PORT); const cam = await cams3({ port: CPORT, fps: 12 }); const browser = await chromium.launch();
  const { ctx, page, errs } = await openApp(browser, { port: PORT, init: [FAKE, 'window.__fake.fw=8;'] });
  const H = (fn, a) => page.evaluate(fn, a);
  await page.addScriptTag({ content: 'window.__sahneCiz=' + sahneCiz.toString() });
  const NOKTA = [['s5', 5, [0, 0]], ['s7', 7, [0, 0]], ['s3', 3, [0, 0]], ['s12', 12, [0, 0]], ['s1', 1, [0, 0]]];
  const sahne = async secenek => { const r = await H(o => { const h = window.__hisar, nk = o.N.map(([ad, n, k]) => ({ ad, mm: [h.akhMerkez(n)[0] + k[0], h.akhMerkez(n)[1] + k[1]] })); nk.push({ ad: 'bos', mm: [77.5, 106] }); return window.__sahneCiz(nk, o.s); }, { N: NOKTA, s: secenek });
    const j = { taban: b64(r.taban), kose: r.kose }; for (const k in r.nokta) j[k] = b64(r.nokta[k]); return j; };
  let S1 = await sahne(null); cam.taban = S1.taban;
  await H(() => { const h = window.__hisar; h.S.mic = 'kapali'; h.S.sensorShotBeep = false; h.S.mode = 'kuru'; h.S.dist = 5; h.S.sound = 'kapali'; h.S.greet = false; h.applyCfg(); h.selectSource('sensor', true); });
  check(await waitFor(page, () => window.__hisar.ble.st === 'bagli', 9000), 'Sensör bağlandı');

  section('Kare ayıklayıcı');
  const ay = await H(() => { const h = window.__hisar, enc = s => Uint8Array.from(s, c => c.charCodeAt(0)), kat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; for (const y of a) { o.set(y, i); i += y.length; } return o; };
    const J = n => { const a = new Uint8Array(n); a[0] = 0xFF; a[1] = 0xD8; for (let i = 2; i < n - 2; i++) a[i] = (i * 7) % 251; a[n - 2] = 0xFF; a[n - 1] = 0xD9; return a; };
    const j1 = J(3000), j2 = J(5000), S = '\r\n--123456789000000000000987654321\r\n', p1 = kat(enc('Content-Type: image/jpeg\r\nContent-Length: 3000\r\n\r\n'), j1), p2 = kat(enc(S + 'Content-Type: image/jpeg\r\nContent-Length: 5000\r\n\r\n'), j2), hepsi = kat(p1, p2);
    const out = {};
    out.yarimBaslik = h.c3KareBul(hepsi.subarray(0, 30));                                       // başlık bitmedi
    out.yarimKare = h.c3KareBul(hepsi.subarray(0, 2000));                                       // kare bitmedi
    const a = h.c3KareBul(hepsi); out.ilk = a && { n: a.jpg.length, son: a.son, bas: a.jpg[0] === 0xFF && a.jpg[1] === 0xD8, bit: a.jpg[a.jpg.length - 1] === 0xD9 };
    const b = h.c3KareBul(hepsi.subarray(a.son)); out.ikinci = b && { n: b.jpg.length, son: b.son, bit: b.jpg[b.jpg.length - 1] === 0xD9, kalan: hepsi.length - a.son - b.son };
    // uzunluk başlığı yok: sıradaki sınıra kadar
    const u = kat(enc('Content-Type: image/jpeg\r\n\r\n'), j1, enc(S + 'Content-Type: image/jpeg\r\n\r\n'), j2), c = h.c3KareBul(u); out.uzunluksuz = c && { n: c.jpg.length }; out.uzunluksuzYarim = h.c3KareBul(u.subarray(0, 2500));
    // bozuk: başlıkta uzunluk saçma, ardından geçerli parça
    const bz = kat(enc('Content-Type: image/jpeg\r\nContent-Length: 0\r\n\r\n'), p1), d = h.c3KareBul(bz); out.bozuk = d && { jpg: d.jpg, son: d.son }; const e = h.c3KareBul(bz.subarray(d.son)); out.bozukSonra = e && e.jpg.length;
    // başlık olmayan uzun çöp: tampon şişmesin
    const cop = new Uint8Array(70000).fill(65), f = h.c3KareBul(cop); out.cop = f && { jpg: f.jpg, son: f.son };
    return out; });
  check(ay.yarimBaslik === null && ay.yarimKare === null, 'Başlığı ya da karesi tamamlanmamış veri bekletiliyor', ay);
  check(ay.ilk && ay.ilk.n === 3000 && ay.ilk.bas && ay.ilk.bit && ay.ikinci && ay.ikinci.n === 5000 && ay.ikinci.bit && ay.ikinci.kalan === 0, 'Art arda iki kare tam ayıklandı (3000 ve 5000 bayt; ilk parçada sınır satırı yok)', { ilk: ay.ilk, ikinci: ay.ikinci });
  check(ay.uzunluksuz && ay.uzunluksuz.n === 3000 && ay.uzunluksuzYarim === null, 'Uzunluk başlığı olmayan akışta kare sıradaki sınıra kadar alınıyor', ay.uzunluksuz);
  check(ay.bozuk && ay.bozuk.jpg === null && ay.bozukSonra === 3000, 'Bozuk parça atlanıyor, sonraki kare alınıyor', ay.bozuk);
  check(ay.cop && ay.cop.jpg === null && ay.cop.son > 60000, 'Başlıksız uzun veri atılıyor (tampon şişmiyor)', ay.cop);

  section('Kamera ekranı: CamS3 kartı');
  await H(() => { const h = window.__hisar; h.S.lazer.on = true; h.showView('kamera'); }); await sleep(300);
  await page.selectOption('#kmTip', 'akilli'); await sleep(200); await page.selectOption('#kmKyn', 'fisek'); await sleep(300);
  const k0 = await H(() => { const k = document.getElementById('c3Kart'); return k && { rozet: k.querySelector('.k-rozet').textContent, adim: k.querySelectorAll('.c3-adim li').length, ag: /UnitCamS3-WiFi/.test(k.textContent), dugme: document.getElementById('c3Baglan').textContent, adres: document.getElementById('c3Adres').value,
    secenek: [...document.querySelectorAll('#kmCam option')].map(o => o.value + '|' + o.textContent), eski: /sonraki geliştirme aşamasında/.test(document.getElementById('v-kamera').textContent) }; });
  check(k0 && k0.rozet === 'Kullanılmıyor' && k0.adim === 3 && k0.ag && k0.dugme === "CamS3'e bağlan" && !k0.eski, 'Kart: "Kullanılmıyor", üç adım (güç, UnitCamS3-WiFi ağı, bağlan), "CamS3\'e bağlan"; "henüz yok" yazısı kalktı', k0);
  check(k0 && k0.adres === '192.168.4.1' && k0.secenek.some(s => s === 'cams3|Unit CamS3 (Wi-Fi kamera)'), 'Fabrika adresi 192.168.4.1; kamera listesinde "Unit CamS3 (Wi-Fi kamera)"', k0);
  await page.click('#c3Ayr summary'); await page.fill('#c3Adres', 'http://localhost:' + CPORT + '/'); await page.dispatchEvent('#c3Adres', 'change'); await sleep(200);
  check(await H(() => window.__hisar.c3Adres()) === 'localhost:' + CPORT && await H(() => window.__hisar.S.lazer.c3.adres) === 'localhost:' + CPORT, 'Adres değiştirildi (http:// ve sondaki / atılıyor) ve kaydedildi');

  section('Kamera kapalıyken: anlaşılır hata; kamera açılınca kendiliğinden bağlanma');
  cam.kes(true);
  await page.click('#c3Baglan');
  check(await waitFor(page, () => /CamS3'e ulaşılamadı/.test((document.getElementById('c3Not') || {}).textContent || ''), 9000), 'Kamera yokken: "CamS3\'e ulaşılamadı…"');
  const h1 = await H(() => ({ not: document.getElementById('c3Not').textContent, rozet: document.querySelector('#c3Kart .k-rozet').textContent, cam: window.__hisar.S.lazer.cam, dugme: document.getElementById('c3Baglan').textContent, bagli: window.__hisar.c3Bagli(), birak: !!document.getElementById('c3Birak') }));
  check(/Kamera açık mı\?/.test(h1.not) && /UnitCamS3-WiFi/.test(h1.not) && ['Aranıyor', 'Bağlanıyor', 'Bağlı değil'].includes(h1.rozet) && h1.cam === 'cams3' && !h1.bagli && h1.birak, 'Yazı ne yapılacağını söylüyor (kamera açık mı, Wi-Fi ağı); rozet bağlı değil; geri dönüş düğmesi var', h1);
  cam.ac();
  const t0 = Date.now();
  check(await waitFor(page, () => window.__hisar.c3Bagli(), 12000), `Kamera açılınca düğmeye basmadan bağlandı (${((Date.now() - t0) / 1000).toFixed(1)} sn)`);
  await sleep(1500);
  const b1 = await H(() => ({ rozet: document.querySelector('#c3Kart .k-rozet').textContent, durum: document.getElementById('kmDurum').textContent, W: window.__hisar.LZ.W, H: window.__hisar.LZ.H, fps: window.__hisar.LZ.fps, kare: window.__hisar.C3.kareN, adim1: document.querySelectorAll('#v-kamera .km-adim')[0].classList.contains('tamam'), hata: window.__hisar.LZ.hata }));
  check(b1.rozet === 'Bağlı' && /CamS3 640×480/.test(b1.durum) && b1.W === 640 && b1.H === 480 && b1.adim1 && !b1.hata, 'Rozet "Bağlı"; önizleme "CamS3 640×480"; 1. adım (kamera) tamam', b1);
  check(b1.fps > 8 && b1.fps < 16 && b1.kare > 10, `Kareler geliyor: saniyede ${b1.fps.toFixed(1)} kare (kamera 12 veriyor)`, b1);
  // sürüm 49: akışı okuyabilen tarayıcıda akış kullanılır; kareleri tek tek alma yoluna (cams3_tek_testi.js) geçilmez
  check(await H(() => window.__hisar.C3.tek === false) && cam.tekKare === 0 && cam.istek.includes('GET /api/v1/stream'), 'Görüntü akıştan geliyor; tek kare isteği yok', { tekKare: cam.tekKare });
  const px = await H(() => { const c = document.getElementById('kmCv'), x = c.getContext('2d').getImageData(4, 4, 1, 1).data; return [x[0], x[1], x[2]]; });
  check(Math.abs(px[0] - 112) < 16 && Math.abs(px[1] - 108) < 16 && Math.abs(px[2] - 98) < 16, 'Önizlemede kameranın görüntüsü çiziliyor (köşede duvar rengi)', px);

  section('Hisar Akıllı Hedef CamS3 görüntüsünde kendiliğinden bulunur');
  await waitFor(page, () => window.__hisar.lzHazir(), 1);
  if (!(await H(() => window.__hisar.lzHazir() || !!window.__hisar.LZ.adim))) await page.click('#kmTan');
  check(await waitFor(page, () => window.__hisar.lzHazir(), 7000), 'Hedef bulundu');
  const hata = kose => H(kose => { const h = window.__hisar, L = h.S.lazer, Hm = h.akhHom([[0, 0], [210, 0], [0, 297], [210, 297]], kose);
    return L.akh ? Math.max(...h.AKH.M.map((m, i) => { const q = h.akhUyg(Hm, m); return Math.hypot(L.akh.p[i][0] * 640 - (320 + q[0]), L.akh.p[i][1] * 640 - (240 + q[1])); })) : null; }, kose);
  let e = await hata(S1.kose);
  check(e != null && e < 2.5, `Köşe işaretleri yerinde: en büyük hata ${e && e.toFixed(2)} piksel (640 genişlikte)`, e);
  check(await H(() => document.querySelector('#v-kamera .k-rozet').textContent === 'Hazır'), 'Kamerayla puanlama rozeti "Hazır" (lazer eğitim fişeği: sıfırlama gerekmez)');

  section('Oturum: saniyede 12 karede kısa lazer darbesi');
  await H(() => { const h = window.__hisar; h.openDrill('serbest'); h.startRun(); });
  check(await waitFor(page, () => { const r = window.__hisar.cur.run; return !!(r && r.active && window.__hisar.c3Bagli() && window.__hisar.LZ.kare.length > 10); }, 9000), 'Oturum başladı, CamS3 bağlı');
  await sleep(800);
  // atış: sahte sensörde tetik, aynı anda kamerada 110 ms lazer noktası (kameranın 100 ms gecikmesiyle görünür)
  const vur = async (ad, sure = 110) => { const ep = await H(() => { const F = window.__fake, seq = F.head + 80, tb = F.t0 + seq * 5; F.addShot(seq, { dx: 0, dy: 0, click: null }); return performance.timeOrigin + tb; });
    if (ad) cam.nokta(ep, ep + sure, S1[ad]); await sleep(1900);
    return H(() => { const s = window.__hisar.cur.sess, q = s.shots[s.shots.length - 1]; return { n: s.shots.length, lz: q && q.lz }; }); };
  let r = await vur('s5');
  check(r.lz && r.lz.gor && r.lz.sekil === 5 && r.lz.tam, `5 numaralı şeklin ortasına: görüldü, şekil 5, tam merkez (${r.lz && r.lz.n} karede)`, r.lz);
  r = await vur('s7'); check(r.lz && r.lz.gor && r.lz.sekil === 7, 'Yıldıza (7): görüldü', r.lz);
  r = await vur('bos'); check(r.lz && r.lz.gor && r.lz.sekil === 0, 'Şekillerin arasına: karavana', r.lz);
  r = await vur('s12'); check(r.lz && r.lz.gor && r.lz.sekil === 12, 'Kalkana (12): görüldü', r.lz);
  r = await vur(null); check(r.n === 5 && r.lz && r.lz.gor === false && r.lz.kam === true, 'Nokta yokken: lazer görülmedi (kamera açıktı)', r.lz);

  section('Oturum sırasında bağlantı kopması');
  await H(() => window.__hisar.toastSil());
  cam.kes(false);
  check(await waitFor(page, () => !window.__hisar.c3Bagli(), 6000), 'Kopma algılandı');
  check(await waitFor(page, () => window.__hisar.toastSon().some(t => /CamS3 bağlantısı koptu/.test(t)), 3000), 'Bildirim: "CamS3 bağlantısı koptu; yeniden bağlanılıyor…"');
  check(await waitFor(page, () => window.__hisar.c3Bagli(), 9000), 'Kendiliğinden yeniden bağlandı');
  check(await waitFor(page, () => window.__hisar.toastSon().some(t => /yeniden bağlandı/.test(t)), 2000), 'Bildirim: "CamS3 yeniden bağlandı."');
  await sleep(1500);
  r = await vur('s3'); check(r.lz && r.lz.gor && r.lz.sekil === 3, 'Yeniden bağlandıktan sonraki atış görüldü (şekil 3)', r.lz);
  await H(() => window.__hisar.stopRun(false)); await sleep(1300);
  const ozet = await H(() => { const h = window.__hisar, s = h.cur.sess; return { n: s.shots.length, tip: s.lzTip, o: h.lzBirlesik(s), kayit: h.sessions.includes(s) }; });
  check(ozet.n === 6 && ozet.tip === 'akilli' && ozet.o.gor === 5 && ozet.o.isabet === 4 && ozet.o.karavana === 1 && ozet.kayit, 'Oturum kaydedildi: 6 atış, lazer 5 atışta görüldü, 4 şekle isabet, 1 karavana', ozet);

  section('Sensöre takılı lazer: yanma süresi kare hızına göre uzar');
  await H(() => window.__hisar.showView('kamera')); await waitFor(page, () => window.__hisar.c3Bagli(), 8000); await sleep(1200);
  await page.selectOption('#kmKyn', 'sensor'); await sleep(300);
  const su = await H(() => { const h = window.__hisar; h.S.lazer.sure = 100; return { ayar: h.lzSureAyar(), uyg: h.lzSure(), fps: h.LZ.fps, pen: h.lzPencere(true, true, true) }; });
  check(su.ayar === 10 && su.uyg >= 30 && su.uyg <= 45, `Seçilen 0,10 sn; CamS3'te uygulanan ${(su.uyg / 100).toFixed(2)} sn (saniyede ${su.fps.toFixed(0)} karede en az üç kare)`, su);
  check(su.pen[0] === 160 && su.pen[1] >= su.uyg * 10 + 260, 'Atış çevresinde noktanın arandığı pencere yanma süresini kapsıyor', su.pen);
  await H(() => { const h = window.__hisar; window.__fake.writes.length = 0; h.openDrill('serbest'); h.startRun(); }); await sleep(900);
  const yaz = await H(() => { const w = window.__fake.writes.filter(b => b[0] === 0x0B); window.__hisar.stopRun(false); return { w, sure: window.__fake.lazer.sure }; });
  check(yaz.w.length >= 1 && yaz.w[0][1] === 1 && yaz.w[0][3] === su.uyg && yaz.sure === su.uyg * 10, `Sensöre giden lazer komutunda süre ${yaz.sure} ms (uzatılmış)`, yaz);
  await sleep(1200);
  await H(() => window.__hisar.openSetPage('lazer')); await sleep(500);
  check(await H(() => /Kamera CamS3 olduğu için lazer 0,3\d sn yanar/.test(document.getElementById('pgBody').textContent) && document.getElementById('lzSure').value === '100'), 'Lazer ayarlarında not: "Kamera CamS3 olduğu için lazer 0,3x sn yanar"; seçim yine 0,1 sn', await H(() => (document.getElementById('lzSure') || {}).value));
  await H(() => { window.__hisar.closePages(); window.__hisar.S.lazer.sure = 250; }); await sleep(200);

  section('Görüntüyü çevirme; baş aşağı görüntüde hedef yeniden bulunur');
  await H(() => window.__hisar.showView('kamera')); await waitFor(page, () => window.__hisar.c3Bagli() && !!document.getElementById('c3Cevir'), 8000);
  await page.selectOption('#kmKyn', 'fisek'); await sleep(300);
  await waitFor(page, () => window.__hisar.lzHazir(), 6000);
  await page.click('#c3Cevir'); await sleep(700);
  check(cam.kontrol.length === 2 && cam.kontrol[0][0] === 'vflip' && cam.kontrol[0][1] === 0 && cam.kontrol[1][0] === 'hmirror' && cam.kontrol[1][1] === 0, 'Kameraya iki ayar gitti: vflip 1→0, hmirror 1→0', cam.kontrol);
  check(await H(() => window.__hisar.toastSon().some(t => /Görüntü çevrildi/.test(t))), 'Bildirim: "Görüntü çevrildi."');
  // kamera artık baş aşağı görüntü veriyor: kağıdın köşeleri 180° dönmüş
  const ters = S1.kose.map(([x, y]) => [-x, -y]); const S2 = await sahne({ kose: ters }); cam.taban = S2.taban;
  const tb0 = Date.now();
  check(await waitFor(page, async k => { const h = window.__hisar, L = h.S.lazer; if (!L.akh) return false; const Hm = h.akhHom([[0, 0], [210, 0], [0, 297], [210, 297]], k), q = h.akhUyg(Hm, h.AKH.M[0]); return Math.hypot(L.akh.p[0][0] * 640 - (320 + q[0]), L.akh.p[0][1] * 640 - (240 + q[1])) < 3; }, 12000, ters), `Baş aşağı görüntüde hedef yeniden bulundu (${((Date.now() - tb0) / 1000).toFixed(1)} sn); 1 numaralı köşe artık sağ altta`);
  e = await hata(ters); check(e != null && e < 2.5, `Köşe işaretleri kağıdın kendi sırasıyla: hata ${e && e.toFixed(2)} piksel`, e);
  await H(() => { const h = window.__hisar; h.openDrill('serbest'); h.startRun(); }); await waitFor(page, () => window.__hisar.c3Bagli() && window.__hisar.LZ.kare.length > 10, 8000); await sleep(800);
  { const ep = await H(() => { const F = window.__fake, seq = F.head + 80, tb = F.t0 + seq * 5; F.addShot(seq, { dx: 0, dy: 0, click: null }); return performance.timeOrigin + tb; }); cam.nokta(ep, ep + 110, S2.s1); await sleep(1900); }
  r = await H(() => { const s = window.__hisar.cur.sess, q = s.shots[s.shots.length - 1]; return q && q.lz; });
  check(r && r.gor && r.sekil === 1 && r.tam, 'Baş aşağı görüntüde 1 numaralı şekle atış: şekil 1, tam merkez (numaralar karışmıyor)', r);
  await H(() => window.__hisar.stopRun(false)); await sleep(1200);

  section('Uzunluk başlığı vermeyen kamera; bu cihazın kamerasına dönüş');
  cam.uzunlukYok = true; cam.kes(false);
  await H(() => window.__hisar.showView('kamera'));
  check(await waitFor(page, () => window.__hisar.c3Bagli(), 12000), 'Bağlantı yenilendi');
  const k1 = await H(() => window.__hisar.C3.kareN); await sleep(1500); const k2 = await H(() => ({ n: window.__hisar.C3.kareN, bozuk: window.__hisar.C3.bozuk }));
  check(k2.n - k1 > 8 && k2.bozuk === 0, `Uzunluk başlığı olmadan da kareler çözülüyor (1,5 sn'de ${k2.n - k1} kare, bozuk ${k2.bozuk})`, k2);
  cam.uzunlukYok = false;
  await page.click('#c3Birak');
  check(await waitFor(page, () => !window.__hisar.c3Secili() && !window.__hisar.C3.istek && !window.__hisar.c3Bagli(), 4000), '"Bu cihazın kamerasına dön": CamS3 bırakıldı');
  await sleep(500);
  check(cam.akislar.size === 0, 'Kameraya açık akış kalmadı', cam.akislar.size);
  check(await H(() => document.querySelector('#c3Kart .k-rozet').textContent === 'Kullanılmıyor' && window.__hisar.S.lazer.cam === ''), 'Kart yine "Kullanılmıyor"');
  check(!errs.length, 'Sayfa hatası yok', errs);
  await ctx.close(); await cam.kapat(); srv.close();

  // ------------------------------------------------------------------ gerçek koşul: HTTPS sayfa → http://192.168.4.1 (yerel ağ izni)
  section('Bilgisayar: HTTPS sayfadan 192.168.4.1 adresindeki kameraya (tarayıcının yerel ağ izni)');
  const surum = parseInt(browser.version(), 10);
  let pem = null;
  try { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'tetik-lna-'));
    cp.execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(d, 'k.pem'), '-out', path.join(d, 'c.pem'), '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'], { stdio: 'ignore' });
    pem = { key: fs.readFileSync(path.join(d, 'k.pem')), cert: fs.readFileSync(path.join(d, 'c.pem')) }; } catch (e) { pem = null; }
  if (surum < 142 || !pem) {
    check(true, `Atlandı: bu bölüm Chromium 142 ve üstünde, openssl varken çalışır (bu tarayıcı ${surum}${pem ? '' : ', openssl yok'})`);
  } else {
    const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
    const ssrv = https.createServer(pem, (q, r2) => { const p = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
      if (!f.startsWith(ROOT)) { r2.writeHead(403); r2.end(); return; } fs.readFile(f, (er, d) => { if (er) { r2.writeHead(404); r2.end(); return; } r2.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r2.end(d); }); });
    await new Promise(res => ssrv.listen(SPORT, '127.0.0.1', res));
    const cam2 = await cams3({ port: LPORT, fps: 12 }); cam2.taban = S1.taban;
    // sayfanın adresi "açık internet", kameranınki "yerel ağ" sayılır; 192.168.4.1 sahte kameraya yönlenir
    const b2 = await chromium.launch({ args: [`--host-resolver-rules=MAP 192.168.4.1 127.0.0.1`, `--ip-address-space-overrides=127.0.0.1:${SPORT}=public,127.0.0.1:${LPORT}=local`] });
    const ac = async (izin, ua) => { const c = await b2.newContext(Object.assign({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' }, ua ? { userAgent: ua, viewport: { width: 390, height: 844 } } : {})); const p = await c.newPage(); const er = []; p.on('pageerror', x => er.push(x.message));
      await p.goto(`https://localhost:${SPORT}/tetik/`); await p.waitForFunction(() => !!window.__hisar, null, { timeout: 15000 }); await p.evaluate(() => window.__hisar.hideSplash());
      const bs = await b2.newBrowserCDPSession(), t = await bs.send('Target.getTargets'), id = t.targetInfos.filter(x => x.type === 'page').map(x => x.browserContextId).pop();
      let izinVerildi = false;
      if (izin) for (const liste of [['localNetwork', 'loopbackNetwork'], ['localNetworkAccess']]) { try { await bs.send('Browser.grantPermissions', { origin: `https://localhost:${SPORT}`, browserContextId: id, permissions: liste }); izinVerildi = true; break; } catch (x) { } }
      await p.evaluate(port => { const h = window.__hisar; h.S.lazer.on = true; h.S.lazer.tip = 'akilli'; h.S.lazer.kaynak = 'fisek'; h.S.lazer.c3 = { adres: '192.168.4.1:' + port }; h.showView('kamera'); }, LPORT); await sleep(300);
      return { c, p, er, izinVerildi }; };
    { const { c, p, er, izinVerildi } = await ac(true);
      check(izinVerildi, 'Tarayıcıda yerel ağ izni verildi (kullanıcının "İzin ver" demesi)');
      const g = await p.evaluate(() => ({ guvenli: isSecureContext, adres: location.protocol + '//' + location.host, hedef: window.__hisar.c3Adres() }));
      check(g.guvenli && /^https:/.test(g.adres) && /^192\.168\.4\.1:/.test(g.hedef), `Sayfa HTTPS (${g.adres}), kamera http://${g.hedef}`, g);
      await p.click('#c3Baglan');
      check(await waitFor(p, () => window.__hisar.c3Bagli(), 12000), 'HTTPS sayfadan özel IP adresindeki kameraya bağlanıldı (karışık içerik engeli yok)');
      await sleep(1500);
      const d = await p.evaluate(() => ({ durum: (document.getElementById('kmDurum') || {}).textContent, kare: window.__hisar.C3.kareN, rozet: document.querySelector('#c3Kart .k-rozet').textContent }));
      check(/CamS3 640×480/.test(d.durum) && d.kare > 8 && d.rozet === 'Bağlı', `Kareler okunuyor ve çözülüyor (${d.kare} kare)`, d);
      check(cam2.istek.some(x => x === 'GET /api/v1/stream'), 'Kameraya giden istek: GET /api/v1/stream', cam2.istek.slice(0, 3));
      check(await waitFor(p, () => window.__hisar.lzHazir(), 9000), 'Akıllı hedef bu yoldan gelen görüntüde de bulundu');
      check(!er.length, 'Sayfa hatası yok', er);
      await c.close(); }
    { const { c, p, er } = await ac(false);                                    // izin verilmemiş (otomasyonda soru yanıtsız kalır: reddedilmiş sayılır)
      await p.click('#c3Baglan');
      check(await waitFor(p, () => /CamS3'e ulaşılamadı|yerel ağdaki cihazlara erişimi engelliyor/.test((document.getElementById('c3Not') || {}).textContent || ''), 12000), 'İzin yokken bağlanılamıyor ve nedeni yazıyor');
      const y = await p.evaluate(async () => { let st = ''; try { st = (await navigator.permissions.query({ name: 'local-network' })).state; } catch (x) { st = 'bilinmiyor'; } return { not: document.getElementById('c3Not').textContent, st, bagli: window.__hisar.c3Bagli() }; });
      check(!y.bagli && (y.st !== 'denied' || /Yerel ağ erişimi/.test(y.not)), `İzin durumu "${y.st}": yazı ${y.st === 'denied' ? 'izni nasıl açacağını söylüyor' : 'kamerayı ve Wi-Fi ağını kontrol ettiriyor'}`, y);
      check(!er.length, 'Sayfa hatası yok', er);
      await c.close(); }
    { // iPhone tarayıcısı (ana ekrana eklenen uygulama da): bağlanılamaz; boşuna denetmek yerine neden ve çözüm yazılır
      const { c, p, er } = await ac(false, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1');
      const k = await p.evaluate(() => ({ not: (document.getElementById('c3Not') || {}).textContent || '', dugme: !!document.getElementById('c3Baglan'), rozet: (document.querySelector('#c3Kart .k-rozet') || {}).textContent,
        secenek: Array.from(document.querySelectorAll('#kmCam option')).map(o => o.value) }));
      check(/iPhone ve iPad'de tarayıcıdan/.test(k.not) && /iPhone uygulaması gerekir/.test(k.not) && !k.dugme && k.rozet === 'Bu tarayıcıda yok', 'iPhone tarayıcısında CamS3 kartı: bağlanılamayacağını ve çözümü söylüyor, "bağlan" düğmesi yok', k);
      check(!k.secenek.includes('cams3'), 'Kamera listesinde CamS3 önerilmiyor', k.secenek);
      check(!er.length, 'Sayfa hatası yok', er);
      await c.close(); }
    await b2.close(); await cam2.kapat(); ssrv.close();
  }
  await browser.close();
  process.exit(finish('CamS3 testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
