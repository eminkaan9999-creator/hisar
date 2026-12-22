// Hisar Akıllı Hedef testi (sürüm 45; sahte sensör + sahte kamera, kağıt eğik görünüyor): 12 şeklin isabet hesabı, izdüşüm
// dönüşümü, A4 PDF; Kamera ekranında türü seçip "Hedefi bul": köşe işaretleri dokunmadan bulunur; telefon kıpırdayınca hedef
// yeniden bulunur; halkalı hedefte yanlışlıkla bulunmaz; lazer eğitim fişeğiyle oturum: şekil numarası, tam merkez, karavana,
// görülmedi; oturum özeti ve hedef görünümü; Lazer ayarları sayfası. Gerçek kamera ve kağıt testi değildir.
'use strict';
const { serve, check, section, finish, openApp, chromium, fs, path, sleep } = require('./ortak');
const PORT = 8832;
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
const CAM = fs.readFileSync(path.join(__dirname, 'sahte_kamera.js'), 'utf8');
const WRAP = `(() => { const md = navigator.mediaDevices, eski = md.getUserMedia; let n = 0;
  md.getUserMedia = async c => { const k = ++n; console.log('TANI gUM#' + k + ' istek ' + JSON.stringify(c));
    try { const st = await eski(c); console.log('TANI gUM#' + k + ' tamam izler=' + st.getTracks().map(t => t.kind + ':' + t.readyState).join(',')); return st; }
    catch (e) { console.log('TANI gUM#' + k + ' HATA ' + (e && e.name) + ': ' + (e && e.message) + ' | ' + String(e && e.stack).slice(0, 900)); throw e; } };
  const cs = HTMLCanvasElement.prototype.captureStream;
  HTMLCanvasElement.prototype.captureStream = function (...a) { try { const s = cs.apply(this, a); console.log('TANI captureStream(' + a.join(',') + ') tamam ' + this.width + 'x' + this.height); return s; }
    catch (e) { console.log('TANI captureStream(' + a.join(',') + ') HATA ' + (e && e.name) + ': ' + (e && e.message) + ' tuval=' + this.width + 'x' + this.height); throw e; } };
})();`;
async function waitFor(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(100); } return false; }

(async () => {
  const srv = await serve(PORT); const browser = await chromium.launch();
  const { page, errs } = await openApp(browser, { port: PORT, init: [FAKE, CAM, WRAP] });
  page.on('console', m => { if (/^TANI/.test(m.text())) console.log('  [sayfa] ' + m.text().slice(0, 1400)); });
  const H = (fn, a) => page.evaluate(fn, a);

  section('Şekiller, isabet ve dönüşüm');
  const u = await H(() => { const h = window.__hisar, A = h.AKH, out = { merkez: [], tam: [], kenar: [], bos: [] };
    for (let n = 1; n <= 12; n++) { const c = h.akhMerkez(n), r = h.akhVurus(c), r2 = h.akhVurus([c[0] + 9, c[1]]); out.merkez.push(r.n); out.tam.push(r.tam); out.kenar.push(r2.n === n && !r2.tam); }
    for (const m of [[77.5, 80], [105, 106], [20, 150], [105, 20], [190, 277]]) out.bos.push(h.akhVurus(m).n);
    // şekiller birbirine değmiyor (her şeklin köşeleri başka şeklin içinde değil) ve kağıdın işaretli kenarlarından uzak
    let cakisma = 0, tasma = 0; for (let a = 1; a <= 12; a++) for (const q of h.akhPoli(a)) { for (let b = 1; b <= 12; b++) if (b !== a && h.akhVurus(q).n === b) cakisma++; if (q[0] < 10 || q[0] > 200 || q[1] < 40 || q[1] > 258) tasma++; }
    const P = [[100, 50], [700, 70], [90, 900], [720, 880]], Hm = h.akhHom(A.M, P), Hg = h.akhHom(P, A.M), geri = A.M.map(m => h.akhUyg(Hg, h.akhUyg(Hm, m)));
    const ileri = Math.max(...P.map((p, i) => Math.hypot(h.akhUyg(Hm, A.M[i])[0] - p[0], h.akhUyg(Hm, A.M[i])[1] - p[1])));
    return { ...out, cakisma, tasma, ad: A.SEKIL.map(s => s[0]), geri: Math.max(...geri.map((q, i) => Math.hypot(q[0] - A.M[i][0], q[1] - A.M[i][1]))), ileri }; });
  check(u.merkez.join() === '1,2,3,4,5,6,7,8,9,10,11,12' && u.tam.every(Boolean), '12 şeklin ortası: doğru numara ve tam merkez', u.merkez);
  check(u.kenar.every(Boolean), 'Ortadan 9 mm sağ: aynı şekil, tam merkez değil', u.kenar);
  check(u.bos.every(n => n === 0), 'Şekillerin arası, kağıdın kenarı ve köşe işaretleri: karavana', u.bos);
  check(!u.cakisma && !u.tasma, 'Şekiller birbirine değmiyor; köşe işaretlerinden ve yazılardan uzak', { cakisma: u.cakisma, tasma: u.tasma });
  check(u.geri < 1e-6 && u.ileri < 1e-6, 'İzdüşüm dönüşümü ve tersi noktayı geri getiriyor', u.geri);
  check(u.ad[6] === 'Yıldız' && u.ad[11] === 'Kalkan', 'Şekil adları Türkçe (7 Yıldız, 12 Kalkan)', u.ad);

  section('Zor koşullar: uzak, yakın, eğik, bulanık, gürültülü, gölgeli');
  const zor = await H(() => { const h = window.__hisar, out = []; let tohum = 7; const rnd = () => { tohum = (Math.imul(tohum, 1664525) + 1013904223) >>> 0; return tohum / 4294967296; };
    const dene = (ad, kose, blur, gur, isik) => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d');
      x.fillStyle = 'rgb(40,38,36)'; x.fillRect(0, 0, 1920, 1080);
      for (let i = 0; i < 30; i++) { x.fillStyle = i % 2 ? '#111' : '#ccc'; x.fillRect((i * 263) % 1900, (i * 151) % 1060, 30, 30); }   // ortalıkta başka koyu ve açık şeyler
      const K = kose.map(([a, b]) => [960 + a, 540 + b]), Hm = h.akhHom([[0, 0], [210, 0], [0, 297], [210, 297]], K);
      x.filter = blur ? `blur(${blur}px)` : 'none'; h.akhCiz(x, q => h.akhUyg(Hm, q), Math.hypot(K[2][0] - K[0][0], K[2][1] - K[0][1]) / 297, { kagit: 'rgb(236,234,226)' }); x.filter = 'none';
      if (isik) { const g = x.createLinearGradient(K[0][0], 0, K[1][0], 0); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0.1)'); x.fillStyle = g; x.fillRect(0, 0, 1920, 1080); }
      if (gur) { const d = x.getImageData(0, 0, 1920, 1080); for (let i = 0; i < d.data.length; i += 4) { const n = (rnd() - 0.5) * 2 * gur; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } x.putImageData(d, 0, 0); }
      const s = h.akhBul(c, null), ger = h.AKH.M.map(m => h.akhUyg(Hm, m));
      out.push({ ad, e: s ? +Math.max(...s.p.map((q, i) => Math.hypot(q[0] * 1920 - ger[i][0], q[1] * 1920 - ger[i][1]))).toFixed(2) : null }); };
    const S = (k, dx = 0, dy = 0) => [[-105 * k + dx, -148 * k + dy], [105 * k + dx, -148 * k + dy], [-105 * k + dx, 148 * k + dy], [105 * k + dx, 148 * k + dy]];
    dene('uzak: kağıt 300 px', S(1.01)); dene('çok uzak: kağıt 150 px', S(0.5)); dene('yakın: kağıt 1000 px', S(3.4));
    dene('bulanık 3 px', S(1.5), 3); dene('gürültü ±25', S(1.2), 1, 25); dene('yandan ışık, gölge', S(1.5), 0, 8, 1);
    dene('25° yandan', [[-170, -300], [180, -250], [-170, 300], [180, 250]], 1, 5); dene('5° dönük', [[-210, -290], [205, -309], [-190, 302], [225, 283]], 1, 5); dene('karenin köşesinde', S(1.2, 600, 200));
    // sürüm 46: kamera (ya da kağıt) baş aşağı ya da yan dursa da bulunur; köşeler kağıdın kendi sırasıyla döner (CamS3 küçük bir küp)
    const D = (k, tur) => { const a = 105 * k, b = 148 * k; return tur === 180 ? [[a, b], [-a, b], [a, -b], [-a, -b]] : tur === 90 ? [[b, -a], [b, a], [-b, -a], [-b, a]] : [[-b, a], [-b, -a], [b, a], [b, -a]]; };
    dene('baş aşağı (180°)', D(1.5, 180), 1, 5); dene('sağa yatık (90°)', D(1.6, 90), 1, 5); dene('sola yatık (270°)', D(1.6, 270), 1, 5); dene('baş aşağı ve uzak', D(0.9, 180), 1, 8);
    return out; });
  for (const z of zor) check(z.e != null && z.e < 3, `${z.ad}: bulundu, hata ${z.e} piksel`, z);
  const yok = await H(() => { const h = window.__hisar, c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d'); x.fillStyle = '#ddd'; x.fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < 40; i++) { const X = 100 + (i % 8) * 220, Y = 100 + ((i / 8) | 0) * 200, a = 30 + (i * 7) % 40; x.fillStyle = '#111'; x.fillRect(X, Y, a, a); x.fillStyle = '#ddd'; x.fillRect(X + a * 0.3, Y + a * 0.3, a * 0.4, a * 0.4); }
    return h.akhBul(c, null); });
  check(!yok, 'İçi boş siyah karelerle dolu, hedefsiz görüntüde hedef "bulunmuyor"', yok);

  section('Yazdırılacak hedef (A4 PDF)');
  const pdf = await H(async () => { const h = window.__hisar, c = h.akhPdfTuval(), x = c.getContext('2d'), px = (a, b) => Array.from(x.getImageData(a, b, 1, 1).data.slice(0, 3));
    const k = c.width / 210, b = h.canvasToPdf ? h.canvasToPdf(c) : null, t = b ? await b.slice(0, 900).text() : '';
    return { w: c.width, h: c.height, isaret: px(20 * k - 9 * k, 20 * k), delik: px(20 * k, 20 * k), kagit: px(105 * k, 110 * k), pdf: t.slice(0, 8), mb: (t.match(/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/) || []).slice(1) }; });
  check(pdf.w === 1240 && pdf.h === 1754, 'A4 oranında 1240×1754 (150 dpi)', pdf);
  check(pdf.isaret[0] < 30 && pdf.delik[0] > 230 && pdf.kagit[0] > 230, 'Köşe işareti siyah, deliği ve kağıt beyaz', pdf);
  check(!pdf.pdf || (pdf.pdf.startsWith('%PDF') && Math.abs(+pdf.mb[1] - 841.9) < 1.5), `PDF sayfası A4 (${pdf.mb.join(' × ')} pt)`, pdf.mb);

  await H(() => { window.__cam.hedef = 'akilli'; const h = window.__hisar; h.S.mic = 'kapali'; h.S.sensorShotBeep = false; h.S.mode = 'kuru'; h.S.dist = 5; h.S.sound = 'kapali'; h.applyCfg(); h.selectSource('sensor', true); });
  check(await waitFor(page, () => window.__hisar.ble.st === 'bagli', 9000), 'Sensör bağlandı');
  const hata = () => H(() => { const h = window.__hisar, C = window.__cam, L = h.S.lazer; if (!L.akh) return null;
    return Math.max(...h.AKH.M.map((m, i) => { const q = C.akhMm(m); return Math.hypot(L.akh.p[i][0] * 1920 - (C.cx + C.kayX + q[0]), L.akh.p[i][1] * 1920 - (C.cy + C.kayY + q[1])); })); });

  section('Kamera ekranı: hedef dokunmadan bulunur');
  await H(() => window.__hisar.showView('kamera')); await sleep(200);
  await page.click('#kmAc');
  check(await waitFor(page, () => /1920×1080/.test((document.getElementById('kmDurum') || {}).textContent || ''), 5000), 'Kamera açıldı');
  await page.selectOption('#kmTip', 'akilli'); await sleep(300);
  const k0 = await H(() => ({ tip: window.__hisar.S.lazer.tip, D: window.__hisar.S.lazer.D, pdf: !!document.getElementById('kmPdf'), d: !!document.getElementById('kmD'), tan: document.getElementById('kmTan').textContent,
    not: document.querySelectorAll('#v-kamera .km-adim')[1].querySelector('small').textContent, rozet: document.querySelector('#v-kamera .k-rozet').textContent }));
  check(k0.tip === 'akilli' && Math.abs(k0.D - 29.7) < 1e-9 && k0.pdf && !k0.d && k0.tan === 'Hedefi bul', 'Tür "Hisar Akıllı Hedef": ölçü alanı yok, "Hedefi indir (A4 PDF)" ve "Hedefi bul" var', k0);
  check(/A4'e bas/.test(k0.not) && /dokunmak gerekmez/.test(k0.not) && k0.rozet === 'Ayar gerekli', 'Adım notu: indir, bas, as, bul; dokunmak gerekmez', k0.not);
  await H(() => { window.__cam.hedef = ''; }); await sleep(200);                  // önce kağıt görüntüde yok
  await page.click('#kmTan'); await sleep(900);
  check(await H(() => window.__hisar.LZ.adim === 'akilli' && !window.__hisar.lzHazir() && /aranıyor/.test(document.getElementById('kmTanN').textContent)), 'Kağıt görüntüde yokken: "Hisar Akıllı Hedef aranıyor"');
  await H(() => { window.__cam.hedef = 'akilli'; });
  const t0 = Date.now(); const bul = await waitFor(page, () => window.__hisar.lzHazir(), 4000), sure = Date.now() - t0;
  check(bul, `Kağıt görününce hedef ${(sure / 1000).toFixed(1)} sn'de bulundu (dokunmadan)`);
  let e = await hata();
  check(e != null && e < 3, `Köşe işaretleri yerinde: en büyük hata ${e && e.toFixed(2)} piksel (1920 genişlikte)`, e);
  const k1 = await H(() => ({ adim: window.__hisar.LZ.adim, tamam: document.querySelectorAll('#v-kamera .km-adim')[1].classList.contains('tamam'), tan: document.getElementById('kmTan').textContent, toast: document.getElementById('toast').textContent,
    durum: document.getElementById('kmDurum').textContent, ref: window.__hisar.S.lazer.ref }));
  check(!k1.adim && k1.tamam && k1.tan === 'Yeniden bul' && /bulundu/.test(k1.toast), '2. adım tamam; "Yeniden bul"; bildirim "bulundu"', k1);
  await sleep(1200);
  check(/işaretlerle izleniyor/.test(await H(() => document.getElementById('kmDurum').textContent)), 'Durum: "hedef işaretlerle izleniyor"');
  const cm = await H(() => { const h = window.__hisar, C = window.__cam, W = 1920, nok = mm => { const q = C.akhMm(mm); return h.lzCm({ x: (C.cx + q[0]) / W, y: (C.cy + q[1]) / W }, false); };
    return { orta: nok([105, 148.5]), sag: nok([155, 148.5]), ust: nok([105, 48.5]) }; });
  check(Math.hypot(...cm.orta) < 0.15 && Math.abs(cm.sag[0] - 5) < 0.2 && Math.abs(cm.sag[1]) < 0.2 && Math.abs(cm.ust[1] - 10) < 0.25, 'Eğik bakışta da kağıttaki yer doğru: ortadan 5 cm sağ ve 10 cm üst', cm);

  section('Telefon kıpırdadı: hedef yeniden bulunur');
  await H(() => { window.__cam.kayX = 46; window.__cam.kayY = -18; });
  check(await waitFor(page, () => { const L = window.__hisar.S.lazer, C = window.__cam, q = C.akhMm([20, 20]); return L.akh && Math.abs(L.akh.p[0][0] * 1920 - (C.cx + C.kayX + q[0])) < 3; }, 5000), 'Hedef 46 piksel sağa, 18 yukarı kaydı: işaretler yeni yerinde bulundu');
  e = await hata(); check(e < 3, `Kaymadan sonra hata ${e.toFixed(2)} piksel`, e);

  section('Lazer eğitim fişeğiyle oturum');
  await page.selectOption('#kmKyn', 'fisek'); await sleep(300);
  check(await H(() => document.querySelector('#v-kamera .k-rozet').textContent === 'Hazır'), 'Fişekle sıfırlama gerekmez: rozet "Hazır"');
  await H(() => { const h = window.__hisar; h.openDrill('serbest'); h.startRun(); });
  check(await waitFor(page, () => !!window.__hisar.LZ.stream && window.__hisar.LZ.kare.length > 20, 4000), 'Oturum başladı, kamera açık');
  check(await H(() => window.__hisar.cur.sess.lzTip === 'akilli' && window.__hisar.cur.sess.lzKyn === 'fisek'), 'Oturuma "akıllı hedef" ve fişek yazıldı');
  await sleep(500);
  const vurus = async mm => {
    await H(o => { const F = window.__fake, C = window.__cam, seq = F.head + 80, tb = F.t0 + seq * 5;
      if (o) { const q = C.akhMm(o); C.dots.push({ t0: tb, t1: tb + 100, x: q[0], y: q[1], renk: 'kirmizi' }); } F.addShot(seq, { dx: 0, dy: 0, click: null }); }, mm);
    await sleep(1600);
    return H(() => { const h = window.__hisar, s = h.cur.sess, q = s.shots[s.shots.length - 1];
      return { n: s.shots.length, lz: q && q.lz, metin: q ? h.hedefMetin(s, s.shots, q, h.cur.run, false, false).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') : '' }; }); };
  let r = await vurus(await H(() => window.__hisar.akhMerkez(7)));
  check(r.lz && r.lz.gor && r.lz.sekil === 7 && r.lz.tam && /ŞEKİL 7 · YILDIZ · TAM MERKEZ/.test(r.metin), 'Yıldızın ortasına: ŞEKİL 7 · YILDIZ · TAM MERKEZ', { lz: r.lz, metin: r.metin.slice(0, 90) });
  r = await vurus(await H(() => { const c = window.__hisar.akhMerkez(3); return [c[0] + 10, c[1] - 4]; }));
  check(r.lz && r.lz.sekil === 3 && !r.lz.tam && /ŞEKİL 3 · DAİRE/.test(r.metin) && !/TAM/.test(r.metin), 'Dairenin kenarına yakın: ŞEKİL 3 · DAİRE (tam merkez değil)', r.lz);
  r = await vurus(await H(() => window.__hisar.akhMerkez(12)));
  check(r.lz && r.lz.sekil === 12 && r.lz.tam, 'Kalkanın ortasına: ŞEKİL 12, tam merkez', r.lz);
  r = await vurus([77.5, 106]);
  check(r.lz && r.lz.gor && r.lz.sekil === 0 && r.lz.isabet === false && /KARAVANA/.test(r.metin), 'Şekillerin arasına: KARAVANA', { lz: r.lz, metin: r.metin.slice(0, 80) });
  r = await vurus(null);
  check(r.n === 5 && r.lz && r.lz.gor === false && /LAZER GÖRÜLMEDİ/.test(r.metin), 'Nokta yok: LAZER GÖRÜLMEDİ', r.lz);
  const oz = await H(() => { const h = window.__hisar, s = h.cur.sess; return h.hedefMetin(s, s.shots, s.shots[s.shots.length - 1], null, true, false).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); });
  check(/Lazer 4\/5 atışta görüldü: 3 şekle isabet \(2'si tam merkez\), 1 karavana; vurulan şekiller 3, 7, 12/.test(oz), 'Oturum özeti: 3 şekle isabet (2 tam merkez), 1 karavana, vurulan şekiller', oz.slice(0, 300));
  const gor = await H(() => { const c = document.getElementById('ring'); if (!c || !c.offsetParent) return null; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ak = 0, sari = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i] > 235 && d[i + 1] > 230 && d[i + 2] > 220) ak++; if (d[i] > 170 && d[i] - d[i + 2] > 45 && d[i + 1] - d[i + 2] > 30) sari++; } return { ak, sari }; });
  check(gor && gor.ak > 3000 && gor.sari > 200, 'Hedef görünümünde kağıt ve vurulan şekiller (sarı) çiziliyor', gor);
  await H(() => window.__hisar.stopRun(false)); await sleep(800);

  section('Lazer ayarları sayfası');
  await H(() => window.__hisar.openSetPage('lazer')); await sleep(600);
  const lp = await H(() => ({ sec: (document.getElementById('lzTip') || {}).value, pdf: !!document.getElementById('lzPdf'), d: !!document.getElementById('lzD'), tan: (document.getElementById('lzTan') || {}).textContent, not: (document.getElementById('lzTanN') || {}).textContent }));
  check(lp.sec === 'akilli' && lp.pdf && !lp.d && lp.tan === 'Hedefi yeniden bul' && /bulundu/.test(lp.not), 'Lazer sayfasında da akıllı hedef: PDF düğmesi, "Hedefi yeniden bul"', lp);
  await H(() => window.__hisar.closePages && window.__hisar.closePages()); await sleep(300);

  section('Halkalı hedefte yanlışlıkla bulunmaz');
  await H(() => { window.__cam.hedef = ''; window.__cam.kayX = 0; window.__cam.kayY = 0; window.__hisar.showView('kamera'); }); await sleep(400);
  await page.click('#kmTan'); await sleep(200);            // "Yeniden bul": arama
  const ad = await H(() => window.__hisar.LZ.adim);
  await sleep(3000);
  const yanlis = await H(() => ({ adim: window.__hisar.LZ.adim, p: window.__hisar.S.lazer.akh && window.__hisar.S.lazer.akh.t }));
  check(ad === 'akilli' && yanlis.adim === 'akilli', 'Kamerada halkalı hedef varken 3 saniye aranıyor, hedef "bulunmuyor"', { ad, yanlis });
  await page.click('#kmTan'); await sleep(200);
  check(await H(() => !window.__hisar.LZ.adim), '"Aramayı bırak" aramayı durduruyor');
  await page.selectOption('#kmTip', 'halka'); await sleep(300);
  const h0 = await H(() => { const h = window.__hisar, L = h.S.lazer; return { hz: h.lzHazir(), tip: L.tip, D: L.D, akh: L.akh }; });
  check(!h0.hz && h0.tip === 'halka' && h0.D === 50 && !h0.akh, 'Halkalı hedefe dönünce akıllı hedef silindi, çap 50 cm', h0);

  check(!errs.length, 'Sayfa hatası yok', errs);
  await browser.close(); srv.close(); process.exit(finish('Akıllı hedef testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
