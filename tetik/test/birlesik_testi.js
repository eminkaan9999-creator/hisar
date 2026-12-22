// Sensör + lazer birleşik değerlendirme testi (sürüm 46): isabetin nişan noktasından sapmasının tetik ve nişan paylarına
// ayrılması (hazır oturumlarla, sayılar elle hesaplanabilir); ekrandaki "Sensör + lazer" kartı; paylaşılan raporda "Lazer isabeti"
// kartı ve tabloda İsabet sütunu; lazersiz oturumda bunların çıkmaması; akıllı hedefte nişan noktasının şeklin ortası olması;
// sahte sensör + sahte kamerayla gerçek akışta aynı sayıların çıkması. Gerçek kamera ve lazer testi değildir.
'use strict';
const { serve, check, section, finish, openApp, chromium, fs, path, sleep } = require('./ortak');
const PORT = 8835;
const FAKE = fs.readFileSync(path.join(__dirname, 'sahte_sensor.js'), 'utf8');
const CAM = fs.readFileSync(path.join(__dirname, 'sahte_kamera.js'), 'utf8');
async function waitFor(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(100); } return false; }

// 25 m, 50 cm halkalı hedef: bir halka 2,5 cm. Açı (derece) → cm: tan(a) × 2500.
// atislar: [lazerin gördüğü yer (cm, sağ +, yukarı +), tetik hareketi (cm)] ya da null (lazer görülmedi)
function oturum(id, atislar, ek) {
  const H = window.__hisar, D = 180 / Math.PI, dm = 2500, der = c => Math.atan(c / dm) * D;
  const s = Object.assign({ id, v: 2, tv: H.TESHIS_V, drill: 'serbest', date: Date.now() - 3600e3, dur: 80, src: 'sensor', mode: 'kuru', weapon: 'pistol', weaponName: '', hand: 'R', handMode: 'normal', diff: 'normal', dist: 25, notes: '', extra: {}, shots: [],
    lzR: der(2.5), lzD: 50, lzKyn: 'fisek' }, ek || {});
  atislar.forEach((a, i) => { const t = a ? a[1] : [0, 0], q = { n: i + 1, at: i * 5000, sc: a && a[2] != null ? a[2] : 90, tr: Math.hypot(der(t[0]), der(t[1])), ho: 0.02, hx: 0.01, hy: 0.01, dx: der(t[0]), dy: der(t[1]), wv: 0.005, dr: 0, rv: 0.1, h: H.hourOf(der(t[0]) || 1e-6, der(t[1])), ca: 0, po: 0.02, pg: 0, x: {}, nt: 3000, c: [] };
    if (a) { const p = [der(a[0][0]), der(a[0][1])], ring = Math.max(0, 10 - Math.floor(Math.hypot(a[0][0], a[0][1]) / 2.5)); q.lz = { gor: true, p, o: null, n: 3, halka: ring, dt: 5 }; } else q.lz = { gor: false, kam: true };
    s.shots.push(q); });
  return s;
}

(async () => {
  const srv = await serve(PORT); const browser = await chromium.launch();
  const { ctx, page, errs } = await openApp(browser, { port: PORT });
  await page.addScriptTag({ content: 'window.__oturum=' + oturum.toString() });
  const H = (fn, a) => page.evaluate(fn, a);

  section('Sapmanın tetik ve nişan payı (25 m, 50 cm hedef)');
  // tetik: isabet 5 cm sağda, tamamı tetik hareketinden (tetik 5 cm sağa kaydırdı)
  const tetik = await H(() => { const h = window.__hisar, s = window.__oturum('t1', [[[5, 0], [5, 0]], [[4, 3], [4, 3]], [[-6, 0], [-6, 0]], [[0, 5], [0, 5]], null]); const o = h.lzBirlesik(s); return { o, m: h.lzBirlesikMetin(o, s) }; });
  check(tetik.o.n === 5 && tetik.o.gor === 4 && tetik.o.tip === 'halka' && tetik.o.puan === 32, 'Lazer 4/5 atışta görüldü; toplam puan 32 (dört atış da 8\'lik halkada)', tetik.o);
  check(tetik.o.ay && tetik.o.ay.n === 4 && Math.abs(tetik.o.ay.H - 5.25) < 0.02 && Math.abs(tetik.o.ay.T - 5.25) < 0.02 && tetik.o.ay.N < 0.01, 'Sapma ortalama 5,25 cm; tamamı tetikten (tetik payı 5,25 cm, nişan payı 0)', tetik.o.ay);
  check(tetik.o.ay.sonuc === 'tetik' && tetik.o.ay.sapan === 4 && tetik.o.ay.tetikten === 4 && tetik.o.ay.nisandan === 0, 'Sonuç: sapmanın çoğu tetikten; sapan 4 atışın 4\'ünde pay tetikte', tetik.o.ay);
  check(tetik.m && tetik.m[0] === 'Sapmanın çoğu tetikten' && /ortalama 5,3 cm uzakta/.test(tetik.m[1]) && /hepsinde asıl pay tetikte/.test(tetik.m[1]) && /kuru tetik/.test(tetik.m[1]), 'Yazı: başlık, ortalama sapma, "hepsinde asıl pay tetikte", öneri', tetik.m);
  check(Math.abs(tetik.o.grupCm - 11) < 0.05, 'Grup çapı 11 cm (en uzak iki isabet: 5 cm sağ ve 6 cm sol)', tetik.o.grupCm);

  // nişan: isabet 6 cm aşağıda, tetik hiç oynamamış
  const nisan = await H(() => { const h = window.__hisar, s = window.__oturum('n1', [[[0, -6], [0, 0]], [[1, -7], [0, 0]], [[-1, -5], [0.2, 0]], [[0, -6], [0, 0]]], { lzKyn: 'silah' }); const o = h.lzBirlesik(s); return { o, m: h.lzBirlesikMetin(o, s) }; });
  check(nisan.o.ay.sonuc === 'nisan' && nisan.o.ay.T < 0.1 && Math.abs(nisan.o.ay.N - nisan.o.ay.H) < 0.2 && nisan.o.ay.nisandan === 4, 'Tetik oynamamış, isabet 6 cm aşağıda: sapmanın çoğu nişandan', nisan.o.ay);
  check(nisan.m[0] === 'Sapmanın çoğu nişandan' && /gez-arpacık/.test(nisan.m[1]) && /Lazer sıfırı kaymışsa da böyle görünür/.test(nisan.m[1]), 'Yazı: nişan önerisi ve (fişek değilse) lazer sıfırı notu', nisan.m);
  const fisek = await H(() => { const h = window.__hisar, s = window.__oturum('n2', [[[0, -6], [0, 0]], [[1, -7], [0, 0]], [[0, -6], [0, 0]]]); return h.lzBirlesikMetin(h.lzBirlesik(s), s)[1]; });
  check(!/Lazer sıfırı/.test(fisek), 'Lazer eğitim fişeğinde sıfır notu yok (fişek namlu ekseninden çıkar)', fisek);

  // ikisi: nişan 4 cm sağda, tetik 4 cm aşağı çekmiş
  const ikisi = await H(() => { const h = window.__hisar, s = window.__oturum('i1', [[[4, -4], [0, -4]], [[4, -4], [0, -4]], [[4, -4], [0, -4]]]); return h.lzBirlesik(s).ay; });
  check(ikisi.sonuc === 'ikisi' && Math.abs(ikisi.T - 4) < 0.05 && Math.abs(ikisi.N - 4) < 0.05 && Math.abs(ikisi.H - 5.66) < 0.05, 'Nişan 4 cm sağda, tetik 4 cm aşağı: ikisi de (isabet 5,7 cm)', ikisi);
  // iyi: isabetler merkezde
  const iyi = await H(() => { const h = window.__hisar, s = window.__oturum('y1', [[[0.5, 0], [0.3, 0]], [[-1, 0.5], [0, 0]], [[0, -1], [0, -0.4]]]); const o = h.lzBirlesik(s); return { ay: o.ay, m: h.lzBirlesikMetin(o, s) }; });
  check(iyi.ay.sonuc === 'iyi' && iyi.ay.sapan === 0 && /^İsabet iyi/.test(iyi.m[0]) && /Böyle devam/.test(iyi.m[1]) && !/Belirgin sapan/.test(iyi.m[1]), 'İsabetler bir halka içinde: "İsabet iyi", sapan atış yok', iyi);
  // az veri ve lazersiz
  const az = await H(() => { const h = window.__hisar, s = window.__oturum('a1', [[[5, 0], [5, 0]], [[4, 0], [4, 0]], null, null]); const o = h.lzBirlesik(s); const s0 = window.__oturum('a2', [[[5, 0], [5, 0]]]); delete s0.lzR; return { ay: o.ay, m: h.lzBirlesikMetin(o, s), kart: h.lzBirlesikKart(s), yok: h.lzBirlesik(s0) }; });
  check(!az.ay && az.m === null && az.kart === '' && az.yok === null, 'Lazerin gördüğü 3 atıştan az ise ayrıştırma yok; lazersiz oturumda hiç yok', az);

  section('Ekranda: oturum incelemesinde "Sensör + lazer" kartı');
  const ekran = await H(() => { const h = window.__hisar, s = window.__oturum('t1', [[[5, 0], [5, 0]], [[4, 3], [4, 3]], [[-6, 0], [-6, 0]], [[0, 5], [0, 5]], null]); h.sessions.unshift(s); h.openReview(s); h.setSub('skor');
    const k = document.querySelector('#skorCauses .hd-kart.birlesik'); if (!k) return null; const sat = [...k.querySelectorAll('.lzb-s')].map(e => [e.querySelector('span').textContent, e.querySelector('b').textContent, e.querySelector('u').style.width]);
    return { k: k.querySelector('.hd-k').textContent, b: k.querySelector('b').textContent, sat, yazi: k.lastElementChild.textContent, gen: k.getBoundingClientRect().width, tasma: document.documentElement.scrollWidth > innerWidth }; });
  check(ekran && ekran.k === 'Sensör + lazer' && ekran.b === 'Sapmanın çoğu tetikten', 'Kart var: "Sensör + lazer · Sapmanın çoğu tetikten"', ekran);
  check(ekran && ekran.sat.length === 3 && ekran.sat[0][0] === 'İsabetin sapması' && ekran.sat[0][1] === '5,3 cm' && ekran.sat[1][0] === 'Tetik payı' && ekran.sat[1][1] === '5,3 cm' && ekran.sat[2][0] === 'Nişan payı' && ekran.sat[2][1] === '0,0 cm' && parseFloat(ekran.sat[2][2]) === 0 && parseFloat(ekran.sat[0][2]) === 100, 'Üç çubuk: isabetin sapması 5,3 cm, tetik payı 5,3 cm, nişan payı 0,0 cm', ekran && ekran.sat);
  check(ekran && !ekran.tasma && ekran.gen > 300, 'Kart ekrana sığıyor', ekran && { gen: ekran.gen, tasma: ekran.tasma });

  section('Paylaşılan rapor: "Lazer isabeti" kartı ve İsabet sütunu');
  const rap = await H(async () => { const h = window.__hisar, s = window.__oturum('t1', [[[5, 0], [5, 0], 62], [[4, 3], [4, 3], 71], [[-6, 0], [-6, 0], 55], [[0, 5], [0, 5], 88], null]);
    const s0 = JSON.parse(JSON.stringify(s)); delete s0.lzR; s0.shots.forEach(q => delete q.lz);
    const c = await h.buildReport(s), c0 = await h.buildReport(s0), x = c.getContext('2d');
    // kartın yeri: skor kartının altı (y ≈ 540); hedef kâğıdı açık renk (sol), sayılar sağda
    const say = (X, Y, W2, H2, f) => { const d = x.getImageData(X, Y, W2, H2).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (f(d[i], d[i + 1], d[i + 2])) n++; return n; };
    const kagit = say(80, 616, 400, 400, (r, g, b) => r > 215 && g > 205 && b > 185), sag = say(520, 616, 500, 380, (r, g, b) => r + g + b > 420);
    const altYazi = say(80, 1040, 920, 130, (r, g, b) => r + g + b > 330);
    const pdf = h.canvasToPdf(c);
    return { h: c.height, h0: c0.height, w: c.width, kagit, sag, altYazi, pdf: pdf.size }; });
  check(rap.h > rap.h0 + 500 && rap.w === 1080, `Lazerli oturumun raporu "Lazer isabeti" kartı kadar uzun (${rap.h0} → ${rap.h} px)`, rap);
  check(rap.kagit > 60000, 'Kartta hedef kâğıdı çizilmiş (açık renkli alan)', rap.kagit);
  check(rap.sag > 3000 && rap.altYazi > 2500, 'Kartın sağında sayılar ve çubuklar, altında sonuç yazısı', { sag: rap.sag, alt: rap.altYazi });
  check(rap.pdf > 50000, 'Rapor PDF olarak da üretiliyor', rap.pdf);

  section('Akıllı hedef: nişan noktası şeklin ortası');
  const akl = await H(() => { const h = window.__hisar, D = 180 / Math.PI, dm = 500, der = c => Math.atan(c / dm) * D, O = h.AKH.O;
    const s = window.__oturum('ak', [], { dist: 5, lzTip: 'akilli', lzR: der(29.7 / 20), lzD: 29.7 });
    const ekle = (sekil, kayMm, tetikCm, tam) => { const c = h.akhMerkez(sekil || 5), mm = [c[0] + kayMm[0], c[1] + kayMm[1]], p = [der((mm[0] - O[0]) / 10), der(-(mm[1] - O[1]) / 10)];
      const q = { n: s.shots.length + 1, at: s.shots.length * 5000, sc: 90, tr: Math.hypot(der(tetikCm[0]), der(tetikCm[1])), ho: 0.02, hx: 0.01, hy: 0.01, dx: der(tetikCm[0]), dy: der(tetikCm[1]), wv: 0.005, dr: 0, rv: 0.1, h: 3, ca: 0, po: 0.02, pg: 0, x: {}, nt: 3000, c: [],
        lz: { gor: true, p, o: null, n: 3, halka: null, sekil, tam: !!tam, isabet: !!sekil, ic: !!tam, dt: 3 } }; q.c = h.diagnose(q, s); s.shots.push(q); return q; };
    ekle(1, [0, 0], [0, 0], true); ekle(12, [0, 0], [0, 0], true); ekle(7, [10, 0], [1, 0], false); ekle(3, [0, 12], [0, 0], false);   // 3. atış: 10 mm sağda, tamamı tetik; 4. atış: 12 mm aşağıda, nişan
    const kr = ekle(0, [27.5, 26], [0, 0], false);                                                                               // karavana: şekillerin arası
    const o = h.lzBirlesik(s); return { o, nn: s.shots.map(q => h.nisanNoktasi(q, s)), neden: s.shots.map(q => q.c), m: h.lzBirlesikMetin(o, s) }; });
  check(akl.o.tip === 'akilli' && akl.o.isabet === 4 && akl.o.tam === 2 && akl.o.karavana === 1 && akl.o.gor === 5, 'Akıllı hedef sayıları: 4 şekle isabet, 2 tam merkez, 1 karavana', akl.o);
  check(akl.nn[0] && Math.hypot(...akl.nn[0]) < 1e-6 && akl.nn[1] && Math.hypot(...akl.nn[1]) < 1e-6, 'Köşedeki şekillerin (1 ve 12) ortasına isabet: nişan hatası sıfır (kağıdın ortasına göre değil)', akl.nn.slice(0, 2));
  check(akl.neden.slice(0, 2).every(c => !c.includes('nisan_noktasi')), 'Şeklin ortasına isabet "gez-arpacık hizası bozuk" sayılmıyor', akl.neden);
  check(akl.nn[4] === null && akl.o.ay.n === 4, 'Karavanada nişan alınan şekil bilinmez: ayrıştırmaya girmez (4 atış)', { nn: akl.nn[4], n: akl.o.ay.n });
  check(Math.abs(akl.o.ay.H - (0 + 0 + 1.0 + 1.2) / 4) < 0.02 && Math.abs(akl.o.ay.T - 0.25) < 0.02 && Math.abs(akl.o.ay.N - 0.3) < 0.02 && akl.o.ay.sonuc === 'iyi', 'Sapma 0,55 cm (tetik payı 0,25, nişan payı 0,30): isabet iyi', akl.o.ay);
  check(!errs.length, 'Sayfa hatası yok', errs);
  await ctx.close();

  section('Gerçek akış: sahte sensör + sahte kamera, akıllı hedef, lazer eğitim fişeği');
  {
    const { ctx: c2, page: p2, errs: e2 } = await openApp(browser, { port: PORT, init: [FAKE, CAM] });
    const G = (fn, a) => p2.evaluate(fn, a);
    await G(() => { window.__cam.hedef = 'akilli'; const h = window.__hisar; h.S.mic = 'kapali'; h.S.sensorShotBeep = false; h.S.mode = 'kuru'; h.S.dist = 5; h.S.sound = 'kapali'; h.S.lazer.on = true; h.applyCfg(); h.selectSource('sensor', true); });
    check(await waitFor(p2, () => window.__hisar.ble.st === 'bagli', 9000), 'Sensör bağlandı');
    await G(() => window.__hisar.showView('kamera')); await sleep(300);
    await p2.selectOption('#kmTip', 'akilli'); await sleep(200); await p2.selectOption('#kmKyn', 'fisek'); await sleep(200);
    await p2.click('#kmTan'); check(await waitFor(p2, () => window.__hisar.lzHazir(), 6000), 'Akıllı hedef bulundu');
    await G(() => { const h = window.__hisar; h.openDrill('serbest'); h.startRun(); });
    await waitFor(p2, () => window.__hisar.LZ.kare.length > 20, 5000); await sleep(600);
    // tetik hareketi sahte sensörde derece: 5 m'de 1 cm = 0,1146°
    const vur = async (sekil, kayMm, tetikDer) => { await G(o => { const F = window.__fake, C = window.__cam, h = window.__hisar, seq = F.head + 80, tb = F.t0 + seq * 5, c = h.akhMerkez(o.sekil), q = C.akhMm([c[0] + o.k[0], c[1] + o.k[1]]);
        C.dots.push({ t0: tb, t1: tb + 160, x: q[0], y: q[1], renk: 'kirmizi' }); F.addShot(seq, { dx: o.t[0], dy: o.t[1], click: null }); }, { sekil, k: kayMm, t: tetikDer }); await sleep(1900); };
    await vur(5, [0, 0], [0, 0]); await vur(5, [10, 0], [0.1146, 0]); await vur(7, [-12, 0], [0, 0]); await vur(3, [0, 0], [0, 0]);
    await G(() => window.__hisar.stopRun(false)); await sleep(1300);
    const r = await G(async () => { const h = window.__hisar, s = h.cur.sess, o = h.lzBirlesik(s), c = await h.buildReport(s); h.setSub('skor');
      return { n: s.shots.length, lz: s.shots.map(q => q.lz && [q.lz.gor, q.lz.sekil, q.lz.tam]), dx: s.shots.map(q => +(Math.tan(q.dx * Math.PI / 180) * 500).toFixed(2)), o, kart: !!document.querySelector('#skorCauses .hd-kart.birlesik'), h: c.height, neden: s.shots.map(q => q.c) }; });
    check(r.n === 4 && r.lz.every(z => z && z[0]) && r.lz.map(z => z[1]).join() === '5,5,7,3', 'Dört atışın dördü de kamerada görüldü: şekil 5, 5, 7, 3', r.lz);
    check(Math.abs(r.dx[1] - 1) < 0.35 && Math.abs(r.dx[0]) < 0.3, `Sensör 2. atışta tetik hareketini ölçtü (≈1 cm sağa: ${r.dx[1]} cm)`, r.dx);
    check(r.o && r.o.ay && r.o.ay.n === 4 && Math.abs(r.o.ay.H - 0.55) < 0.2 && Math.abs(r.o.ay.T - 0.25) < 0.2 && Math.abs(r.o.ay.N - 0.3) < 0.2, `Ayrıştırma: sapma ${r.o.ay && r.o.ay.H.toFixed(2)} cm, tetik payı ${r.o.ay && r.o.ay.T.toFixed(2)} cm, nişan payı ${r.o.ay && r.o.ay.N.toFixed(2)} cm (beklenen ≈ 0,55 / 0,25 / 0,30)`, r.o.ay);
    check(r.kart && r.h > 2300, 'İncelemede kart, raporda "Lazer isabeti" bölümü var', { kart: r.kart, h: r.h });
    check(r.neden.every(c => !c.includes('nisan_noktasi')), 'Şekillerin ortasına yakın isabetlerde "gez-arpacık hizası bozuk" çıkmıyor', r.neden);
    check(!e2.length, 'Sayfa hatası yok', e2);
    await c2.close();
  }
  await browser.close(); srv.close();
  process.exit(finish('Birleşik değerlendirme testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
