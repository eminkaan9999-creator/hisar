// sinama/akis/ornek.mjs — "Örnek sürüş" (v278; js/002, 398): masa başında, araç yola çıkmadan uygulamayı yoldaymış gibi gösterir. Telefon yayındaki
// gibi açılır: güvenli mod, gerçek harita, yollar telefondaki yol ağından
//   yol       "Tümü"nden açılır; "Yola çık"a basılınca araç kendiliğinden yürür, "İlerlet" noktaları sırayla geçer, varınca intikal kapanır; not,
//             rapor ve görsel "ÖRNEK" yazar; aynı örnekte ikinci kez yola çıkılır
//   kayit     örnek boyunca veri sunucusuna istek çıkmaz, gerçek kayıtlar ve depolar aynı kalır, telefonun konumu okunmaz; "Bitir"le uygulama
//             bıraktığı gibi açılır, örneğin depoları silinir
//   araclar   ana aracın arkasından dört örnek araç gider: listede, Harekât Merkezi'nde; sonuncusu yolda durur, ilerletme haberi için kesilir, sonra
//             yetişir; nota ve rapora girmezler, varınca hepsi "Varıldı"dır (v279)
//   guvence   silme, çıkış, kapalı intikal, güncelleme örnekte yapılmaz; davet, katılma ve mesaj işleri görünmez; süren intikalde açılmaz; kayıtları
//             ayırmaya izin vermeyen telefonda açılmaz, neden söylenir
//   mola      molada ve konaklamada araç durur, "İlerlet" kalkışa götürür; raporda ikisi de yazar
//   konvoy    örneğin içinde hızlı konvoy kurulur: sayfa yeniden açılır, örnek sürer, araç seçilen yolda yürür; yol tarifinde de yürür
//   kapali    kapalı intikalde ve bağlantısız telefonda da çalışır: tek istek çıkmaz, bitince kapalı intikal sürer
//   unutulan  dokunulmadan ya da arkada 10 dakika kalan örnek kendiliğinden kapanır, söylenir
//   bos       güzergahı silinmiş telefonda hazır bir yol vardır; gerçek kurulum olduğu gibi durur
// Koş: node sinama/akis/ornek.mjs [--bolum=yol,kayit]
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  kurulumUret,
  bekle,
  dogrula,
  dokun,
  anaEkran,
  menuSec,
  cekmeceAc,
  cekmeceKapat,
  pencereKapat,
  intikalBaslat,
  ORNEK_NOKTALAR,
  KISILER
} from '../dunya.mjs';
import { onayYanit } from './cekirdek-yardimci.mjs';
import { hizliKonvoyAc, toastBekle, KONVOY } from './konvoy-yardimci.mjs';
import { tuvalDinle, belgeAc } from './belge-yardimci.mjs';

const SECILEN = (process.argv.find(x => x.startsWith('--bolum=')) || '').slice(8).split(',').filter(Boolean);
const tarayici = await tarayiciAc();
const sonuclar = [];
const P0 = ORNEK_NOKTALAR[0].slice(4, 6);

async function kur(noktalar = ORNEK_NOKTALAR, iletisim) {
  const kurulum = kurulumUret({ noktalar, iletisim }),
    d = await dunyaKur({ kurulum });
  const ac = (ad, { depo = {}, profil = KISILER.kurucu, ...sec } = {}) =>
    telefonAc(tarayici, d.sunucu, {
      url: d.url,
      ad,
      kurulum,
      konum: P0,
      guvenliMod: true,
      vektorHarita: true,
      yer: 'gercek',
      serviceWorkers: 'allow',
      hesap: hazirHesap(d.sunucu, kurulum, { profil, kurucu: profil === KISILER.kurucu }),
      depo: { it_konumIzin: 1, it_izle: 0, ...depo },
      ...sec
    });
  return { ...d, kurulum, ac };
}
const hatasiz = t => {
  const h = t.hatalar().filter(x => !/reading '_fadeAnimated'|Failed to load resource|ERR_|Content Security Policy/.test(x));
  dogrula(!h.length, t.ad + ' sayfa hatası: ' + h.join(' | ').slice(0, 400));
};
async function bolum(ad, is, ozet) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const bas = Date.now(),
    D = [];
  try {
    const not = await is(async (...a) => (D.push(await kur(...a)), D[D.length - 1]));
    sonuclar.push(ad);
    console.log('✓ ' + ad + ': ' + ozet + (not ? ' · ' + not : '') + ' (' + ((Date.now() - bas) / 1000).toFixed(1) + ' sn)');
  } catch (e) {
    process.exitCode = 1;
    console.log('✗ ' + ad + ': ' + e.stack);
  } finally {
    for (const d of D) await d.kapat().catch(() => {});
    for (const b of tarayici.contexts()) await b.close().catch(() => {});
  }
}

// ——— örnek ———
const hazir = (t, ornek) =>
  t.page.waitForFunction(o => window.__hazir === 1 && !!window.ORNEK === o && !document.body.dataset.eski, ornek, { timeout: 30000 });
const eskit = t => t.page.evaluate(() => (document.body.dataset.eski = 1)); // sayfa yeniden açılınca eskisi sayılmaz
const yazi = (t, sec) => t.page.evaluate(s => ((document.querySelector(s) || {}).innerText || '').replace(/\s+/g, ' ').trim(), sec);
const serit = t => yazi(t, '#ornYazi');
/** "Tümü" → "Örnek sürüş" → "Başlat" */
async function ornekAc(t) {
  await menuSec(t, 'bOrnek', { yol: 'cekmece' });
  await t.page.waitForSelector('#ovOnay.open');
  const soru = await yazi(t, '#ovOnay');
  await eskit(t);
  await dokun(t, '#onE');
  await hazir(t, true);
  await t.page.waitForSelector('#ornBant.acik');
  await bekle(async () => /Yola çık/.test(await serit(t)), { aciklama: 'şerit yola çıkmayı söylemedi' });
  return soru;
}
async function ornekBitir(t) {
  await eskit(t);
  await dokun(t, '#ornBitir');
  await hazir(t, false);
}
const yolaCik = async t => {
  await anaEkran(t);
  await dokun(t, '#anaYol');
  await bekle(async () => /^Saat \d\d\.\d\d$/.test(await serit(t)), { zamanAsimi: 60000, aciklama: 'araç yola çıkmadı' });
};
const hizi = async t => +(await yazi(t, '#nhV'));
/** "İlerlet"e basar, olağan hıza dönmesini bekler → geçen uygulama saati (dakika) */
async function ilerlet(t) {
  const saat = () => t.page.evaluate(() => Date.now()),
    a = await saat();
  await dokun(t, '#ornIlerlet');
  await t.page.waitForTimeout(600); // noktaya az kalmışsa ilerletme saniyeler sürer, saat az ilerler
  await bekle(async () => !(await t.page.isVisible('#ornIlerlet')) || (await yazi(t, '#ornIlerlet')) === 'İlerlet', {
    zamanAsimi: 60000,
    aciklama: 'ilerletme bitmedi'
  });
  return Math.round(((await saat()) - a) / 60000);
}
/** Yavaş telefon: her karenin çizimi 250 ms sürer. "İlerlet" → [geçen uygulama saati (dk), bir adımın en uzun süresi (ms)] */
async function yavasIlerlet(t) {
  await t.page.evaluate(() => {
    const st = window.setTimeout;
    window.__adim = [];
    window.__yavas = true;
    window.setTimeout = (f, ms, ...a) =>
      st(
        f && f.name === 'ornekAdim'
          ? () => {
              const z = performance.now();
              f();
              window.__adim.push(performance.now() - z);
            }
          : f,
        ms,
        ...a
      );
    (function kare() {
      if (!window.__yavas) {
        window.setTimeout = st;
        return;
      }
      for (const s = performance.now() + 250; performance.now() < s;);
      requestAnimationFrame(kare);
    })();
  });
  const dk = await ilerlet(t);
  return [
    dk,
    await t.page.evaluate(() => {
      window.__yavas = false;
      return Math.round(Math.max(...window.__adim));
    })
  ];
}
/** Olayların kaydı (it_s_G): [nokta, tür, an] */
const olaylar = async t => ((await t.depoOku('it_s_G')) || {}).e || [];
/** Aynı adresin başka sayfası: gerçek kayıtları ve depoları oradan okur (örneğin sayfasında kopya durur) */
async function gercek(t, url) {
  const q = await t.page.context().newPage();
  await q.goto(new URL('version.json', url).href);
  await t.page.bringToFront();
  return () =>
    q.evaluate(async () => {
      const ac = ad =>
          new Promise(ok => {
            const r = indexedDB.open(ad);
            r.onsuccess = () => ok(r.result);
            r.onerror = r.onblocked = () => ok(null);
          }),
        D = {};
      for (const { name } of await indexedDB.databases()) {
        if (!/^hisar-(mesaj|gecmis|bildirim)$/.test(name)) continue;
        const db = await ac(name);
        for (const s of db.objectStoreNames)
          D[name + '/' + s] = await new Promise(
            ok => (db.transaction(s).objectStore(s).getAll().onsuccess = e => ok(JSON.stringify(e.target.result)))
          );
        db.close();
      }
      return { kayit: JSON.stringify(Object.entries(localStorage).sort()), depo: JSON.stringify(D) };
    });
}
const depoAdlari = t => t.page.evaluate(async () => (await indexedDB.databases()).map(d => d.name).sort());
const notu = t => t.page.evaluate(() => notMetni());

await bolum(
  'yol',
  async kur => {
    const d = await kur(),
      t = await d.ac('yol'),
      soru = await ornekAc(t);
    dogrula(/Başka telefonlara bir şey gitmez/.test(soru) && /bıraktığınız gibi/.test(soru), 'açılırken ne olacağı yazmalı: ' + soru);
    dogrula((await t.page.locator('.ana-dort .ana-is:visible').count()) === 8, 'ana ekranda sekiz iş görünmeli');
    await yolaCik(t);
    await bekle(async () => (await hizi(t)) > 20, { zamanAsimi: 40000, aciklama: 'araç hızlanmadı' });
    dogrula(/\d/.test(await yazi(t, '.yol-bant')), 'sıradaki dönüş yazmalı');
    await t.page.evaluate(() => {
      const e = document.getElementById('toast');
      window.__sozler = [];
      new MutationObserver(() => window.__sozler.push(e.textContent)).observe(e, { childList: true, characterData: true, subtree: true });
    });
    // noktalar
    const gecen = [];
    let ara = 0; // ilerletme bir kez de yolda kalan aracın haberinden önce biter (399)
    for (let i = 0; i < 6 && !(await olaylar(t)).some(e => e.t === 'var'); i++) {
      if (await t.page.isVisible('#ornIlerlet')) {
        const [dk, adim] = i === 2 ? await yavasIlerlet(t) : [await ilerlet(t)];
        gecen.push(dk);
        // çizime giden süre kadar yol gidilir: 50 ms'de kalırsa yavaş telefonda ilerletme bir dakikayı geçiyor
        dogrula(i !== 2 || adim > 180, 'yavaş telefonda ilerletme karenin süresine uymalı: en uzun adım ' + adim + ' ms');
      }
      if (i < 4) {
        const [, n, br] = /([\d,]+) (k?m) (?:YKN-\d|YBN)/.exec(await yazi(t, '.yol-bant')) || [],
          m = n && +n.replace(',', '.') * (br === 'km' ? 1000 : 1);
        if (m > 1200 && !ara) ara = 1;
        else dogrula(m > 600 && m < 1200, 'noktaya 1 km kala olağan hıza dönmeli: ' + i + ': ' + m + ' m');
      }
      await t.page.waitForTimeout(1500);
    }
    dogrula(gecen.length >= 3 && gecen[0] > 20, 'her "İlerlet" sıradaki noktaya götürmeli (dk): ' + gecen);
    await bekle(async () => /bitti/.test(await serit(t)), { zamanAsimi: 40000, aciklama: 'varınca intikal kendiliğinden kapanmadı' });
    const E = (await olaylar(t)).filter(e => e.t === 'gec' || e.t === 'var').sort((a, b) => a.ts - b.ts);
    dogrula(E.map(e => e.k).join() === '0,1,2,3', 'noktalar sırayla geçilmeli: ' + JSON.stringify(E));
    dogrula(
      E.every((e, i) => !i || e.ts - E[i - 1].ts > 15 * 60000),
      'geçiş saatleri yola uygun olmalı: ' + JSON.stringify(E)
    );
    const not = await notu(t);
    dogrula(/^ÖRNEK SÜRÜŞ \(gerçek intikal değildir\)\n/.test(not), 'notun başında örnek olduğu yazmalı: ' + not.slice(0, 120));
    dogrula(
      /Çınarlı – Güneşli İntikali/.test(not) && /intikal tamamlanmıştır/.test(not) && !/\.\.\.\./.test(not),
      'not dolu olmalı: ' + not
    );
    await tuvalDinle(t);
    const Y = (await belgeAc(t, { kutu: false }))[0].map(x => x[0]);
    dogrula(Y.includes('ÖRNEK İNTİKAL RAPORU'), 'raporun başlığı: ' + Y.slice(0, 6));
    await pencereKapat(t);
    const hizli = await t.page.evaluate(() => window.__sozler.filter(x => /kayda geçiyor/.test(x)));
    dogrula(!hizli.length, 'örnek araç sınırı aşmamalı: ' + hizli);
    // büyük ekranda, intikal bitince: sekiz iş dörderli iki sıradır, adları kesilmez
    const boy = t.page.viewportSize();
    await t.page.setViewportSize({ width: 1440, height: 900 });
    await bekle(() => t.page.evaluate(() => document.body.classList.contains('evk') && innerWidth === 1440), {
      aciklama: 'büyük ekran düzeni gelmedi'
    });
    const K = await t.page.evaluate(() =>
      [...document.querySelectorAll('.ana-dort .ana-is')].filter(x => x.getClientRects().length).map(x => x.getBoundingClientRect())
    );
    dogrula(
      K.length === 8 && new Set(K.map(x => Math.round(x.top))).size === 2 && K.every(x => x.bottom <= 901 && x.height > 90),
      'büyük ekranda iş kutuları: ' + JSON.stringify(K.map(x => [x.top, x.height].map(Math.round)))
    );
    await t.page.setViewportSize(boy);
    // aynı örnekte dönüş: araç varıştan geri yürür
    await anaEkran(t);
    await dokun(t, '#anaYol');
    await t.page.waitForSelector('#ovYolaCik.open');
    await dokun(t, t.page.locator('#ovYolaCik button', { hasText: 'Dönüşü başlat' }));
    await bekle(async () => /^Saat /.test(await serit(t)) && (await hizi(t)) > 10, {
      zamanAsimi: 60000,
      aciklama: 'dönüşte araç yürümedi'
    });
    const bant = await yazi(t, '.yol-bant');
    dogrula(/YKN-1 Yeşiltepe ~?1\d\d km|1\d\d km YKN-1 Yeşiltepe/.test(bant), 'dönüş varıştan başlamalı: ' + bant);
    hatasiz(t);
    return 'ilerletilen dakikalar ' + gecen.join(', ');
  },
  'araç kendiliğinden yürüdü, noktalar sırayla geçildi, varınca intikal kapandı; not ve rapor "ÖRNEK" yazar'
);

await bolum(
  'araclar',
  async kur => {
    const d = await kur(),
      t = await d.ac('araclar'),
      satirlar = () => t.page.$$eval('#kdListe > [data-arac]', L => L.map(x => x.innerText.replace(/\s+/g, ' ').trim())),
      liste = async () => {
        await t.page.evaluate(() => kdAc());
        await t.page.waitForSelector('#ovKd.open');
        await t.page.waitForTimeout(400);
        const L = await satirlar();
        return L;
      },
      akis = () => t.page.evaluate(() => hxOlaylar().map(x => x.tx)),
      dk = x => (([, s, d]) => s * 60 + +d)(/~\D*(\d\d)\.(\d\d)/.exec(x) || []),
      seritteHaber = () => t.page.isVisible('#kdUy');
    await ornekAc(t);
    let L = await liste();
    dogrula(
      L.length === 4 && L.every((x, i) => x.startsWith('Örnek ' + (i + 2) + ' Duruyor')),
      'yola çıkmadan dört araç: ' + L.join(' | ')
    );
    await pencereKapat(t);
    await yolaCik(t);
    await bekle(async () => (await hizi(t)) > 40, { zamanAsimi: 40000, aciklama: 'araç hızlanmadı' });
    await bekle(async () => (await liste()).filter(x => / Yolda /.test(x)).length === 5, {
      zamanAsimi: 20000,
      aciklama: 'öbür araçlar yola çıkmadı'
    });
    await pencereKapat(t);
    await ilerlet(t);
    await t.page.waitForTimeout(5500); // olağan hızda satırlar beş saniyede bir okunur
    L = await liste();
    dogrula(
      L.length === 5 && L.every(x => /Sıradaki: YKN-1 Akpınar/.test(x)) && L.slice(1).every(x => /yanında|0,\d km geride/.test(x)),
      'hepsi arkasından, aynı noktaya gider: ' + L.join(' | ')
    );
    dogrula(
      L.every((x, i) => !i || dk(x) >= dk(L[i - 1])),
      'arkadaki öndekinden önce varmaz: ' + L.join(' | ')
    );
    // satıra dokununca: paylaşılacak izleme linki, durum sorusu, aracın notu örnekte yoktur
    await t.page.evaluate(() => aracDetay('ornek3'));
    await t.page.waitForSelector('#ovAracD.open');
    dogrula(
      !/Durum sor|linki|Mesaj|notu hazırla/.test(await yazi(t, '#ovAracD')) && !(await t.page.$('#kdListe [data-is="sor"]')),
      'örnek araca iş gönderilmemeli: ' + (await yazi(t, '#ovAracD'))
    );
    await pencereKapat(t);
    await pencereKapat(t, 'ovKd');
    // sonuncusu durur: ilerletme haberden hemen önce olağan hıza döner
    dogrula(!(await seritteHaber()), 'haber erken geldi');
    await ilerlet(t);
    await bekle(seritteHaber, { zamanAsimi: 30000, aciklama: 'geride kalan araç söylenmedi' });
    const haber = await yazi(t, '#kdUy');
    dogrula(/^Örnek 5 durdu, 2,\d km arkanızda\./.test(haber), 'haber: ' + haber);
    await dokun(t, '#kdUy [data-is="goster"]');
    await t.page.waitForSelector('#ovKd.open');
    L = await satirlar();
    dogrula(/^Örnek 5 Geride kaldı .* duruyor/.test(L[4]), 'listede: ' + L[4]);
    await pencereKapat(t);
    // Harekât Merkezi: şerit içinde durur, oradan da ilerletilir; yetişen araç akışa yazılır
    await t.page.evaluate(() => hxAc());
    await t.page.waitForSelector('#hxOv.open #ornBant');
    dogrula(/^Örnek 5 durdu, konvoyun 2,\d km gerisinde$/.test((await akis())[0]), 'olay akışı: ' + (await akis()));
    await ilerlet(t);
    dogrula((await akis()).includes('Örnek 5 yetişti'), 'yetişen araç akışta yazmalı: ' + (await akis()));
    await pencereKapat(t);
    await t.page.waitForSelector('#toast + #ornBant');
    dogrula(!(await seritteHaber()), 'yetişen aracın haberi şeritte kalmamalı');
    dogrula(
      !((await t.page.isVisible('#asOneri')) && /geride/.test(await yazi(t, '#asOneri'))),
      'yetişen araç panelde geride yazmamalı: ' + (await yazi(t, '#asOneri'))
    );
    for (let i = 0; i < 4 && !(await olaylar(t)).some(e => e.t === 'var'); i++) {
      if (await t.page.isVisible('#ornIlerlet')) await ilerlet(t);
      await t.page.waitForTimeout(1500);
    }
    await bekle(async () => /bitti/.test(await serit(t)), { zamanAsimi: 40000, aciklama: 'varınca intikal kapanmadı' });
    await bekle(async () => (await liste()).filter(x => /^Örnek \d Varıldı/.test(x)).length === 4, {
      zamanAsimi: 20000,
      aciklama: 'öbür araçlar varmadı'
    });
    await pencereKapat(t);
    await tuvalDinle(t);
    const rapor = (await belgeAc(t, { kutu: false }))[0].map(x => x[0]).join(' ');
    dogrula(!/Örnek \d/.test(rapor + (await notu(t))), 'örnek araçlar nota ve rapora girmemeli');
    hatasiz(t);
  },
  'dört örnek araç arkadan geldi; duranın haberi olağan hızda verildi, yetişti, akışa yazıldı; nota ve rapora girmedi'
);

await bolum(
  'kayit',
  async kur => {
    const d = await kur(),
      t = await d.ac('kayit', { depo: { it_kbKime: null } });
    await t.page.waitForTimeout(9000); // açılışın kendi kayıtları (yol, yer) yazılsın
    const bak = await gercek(t, d.url);
    await ornekAc(t);
    const k0 = await bak(),
      v0 = d.sunucu.istekler.length;
    await yolaCik(t);
    await ilerlet(t);
    // telefonun gerçek konumu örnekte okunmaz
    await t.konumAyarla(41.0, 29.0, { hiz: 20 });
    await t.page.waitForTimeout(2500);
    const yer = (await t.depoOku('it_sonFix')) || (await t.depoOku('it_sonGM')) || {};
    dogrula(!/41\.0|29\.0/.test(JSON.stringify(yer)), 'telefonun konumu örneğe karıştı: ' + JSON.stringify(yer));
    dogrula(!(await t.page.isVisible('#ovYeniS.open')), 'konumun kime bildirileceği örnekte sorulmaz');
    const k1 = await bak(),
      giden = d.sunucu.istekler.slice(v0).filter(x => x.tur !== 'dis');
    dogrula(k0.kayit === k1.kayit, 'örnek boyunca gerçek kayıtlar değişmemeli');
    dogrula(k0.depo === k1.depo, 'örnek boyunca mesaj, geçmiş ve bildirim depoları değişmemeli');
    dogrula(!giden.length, 'örnekte veri sunucusuna istek çıktı: ' + JSON.stringify(giden.slice(0, 3).map(x => [x.ad, x.islem])));
    dogrula((await depoAdlari(t)).includes('hisar-gecmis-ornek'), 'örneğin kendi deposu olmalı');
    await ornekBitir(t);
    dogrula(!(await t.page.isVisible('#ornBant')), 'bitince şerit kalkmalı');
    dogrula(!(await t.depoOku('it_takip')) && !((await olaylar(t)) || []).length, 'örneğin intikali gerçek kayda yazılmamalı');
    dogrula(/Çınarlı → Güneşli/.test(await yazi(t, 'body')), 'güzergah durmalı');
    await bekle(async () => !(await depoAdlari(t)).some(x => /ornek/.test(x)), { aciklama: 'örneğin depoları silinmedi' });
    dogrula(!(await t.page.evaluate(() => Object.keys(sessionStorage).some(k => /ornek/.test(k)))), 'örnekten oturum kaydı kalmamalı');
    hatasiz(t);
  },
  'veri sunucusuna istek çıkmadı, gerçek kayıtlar ve depolar aynı kaldı, telefonun konumu okunmadı, örneğin depoları silindi'
);

await bolum(
  'guvence',
  async kur => {
    const d = await kur(),
      t = await d.ac('guvence');
    await ornekAc(t);
    await cekmeceAc(t);
    const G = await t.page.evaluate(() =>
      ['bGorev', 'bAracKatil', 'bForm', 'bIzl', 'bProfil', 'bKapali', 'bOrnek', 'bKonumBildir', 'bBildM'].filter(
        id => document.getElementById(id) && document.getElementById(id).getClientRects().length
      )
    );
    dogrula(!G.length, 'bağlantı isteyen işler örnekte görünmemeli: ' + G);
    dogrula(await t.page.isVisible('#bHm'), 'Harekât Merkezi örnek konvoyu gösterir');
    await cekmeceKapat(t);
    await menuSec(t, 'bGuvenlik', { yol: 'cekmece' });
    dogrula(
      !(await t.page.$$eval('#ovGuvenlik [data-is="sil"]', L => L.some(x => x.getClientRects().length))),
      '"bilgileri sil" örnekte olmamalı'
    );
    await pencereKapat(t);
    // düğmesi görünmese de işin kendisi yapılmaz (sesli komut, başka yol)
    for (const id of ['bKapali', 'bGuncel', 'hsCikB']) {
      await t.page.evaluate(id => document.getElementById(id).click(), id);
      await toastBekle(t, /Önce örnek sürüşü bitirin/, id + ' örnekte yapılmamalı');
      dogrula(!(await t.page.$('#ovOnay.open')), id + ' örnekte soru açmamalı');
      await t.page.evaluate(() => (document.getElementById('toast').textContent = ''));
    }
    await ornekBitir(t);
    // kayıtları ayırmaya izin vermeyen tarayıcı: gerçek kayıtlarla örnek gösterilmez
    const z = await d.ac('ayrilmaz', { profil: KISILER.bolukKomutani });
    await z.page.addInitScript(() => {
      const k = window.localStorage;
      Object.defineProperty(window, 'localStorage', { get: () => k, configurable: false });
    });
    await menuSec(z, 'bOrnek', { yol: 'cekmece' });
    await z.page.waitForSelector('#ovOnay.open');
    await eskit(z);
    await dokun(z, '#onE');
    await hazir(z, false);
    await toastBekle(z, /örnek sürüş açılamıyor/);
    dogrula(!(await z.page.isVisible('#ornBant')), 'ayrılamayan telefonda uygulama olağan açılmalı');
    // süren intikalde açılmaz
    await intikalBaslat(t);
    await menuSec(t, 'bOrnek', { yol: 'cekmece' });
    await toastBekle(t, /sürerken örnek sürüş açılmaz/);
    dogrula(!(await t.page.$('#ovOnay.open')), 'süren intikalde örnek sorulmamalı');
    hatasiz(t);
  },
  'silme, çıkış, kapalı intikal ve güncelleme yapılmaz; süren intikalde ve kayıtları ayıramayan telefonda açılmaz'
);

await bolum(
  'mola',
  async kur => {
    // YKN-2'de (Yeşiltepe) gecelemek planlı, kalkış 08.00
    const d = await kur(
        ORNEK_NOKTALAR.map(p => (p[2] === 'Yeşiltepe' ? [...p.slice(0, 6), 2] : p)),
        { ks: '08.00' }
      ),
      t = await d.ac('mola'),
      mola = async konak => {
        await t.page.evaluate(() => void molaSor());
        await t.page.waitForSelector('#molaBasla', { state: 'visible' });
        if (konak) await dokun(t, t.page.locator('[role=dialog] button', { hasText: 'Gece burada kalınacak' }));
        await dokun(t, '#molaBasla');
        await bekle(async () => (konak ? /^Konaklamada, saat/ : /^Molada, saat/).test(await serit(t)), {
          aciklama: 'mola şeritte yazmadı'
        });
        await bekle(async () => !((await hizi(t)) > 0), { zamanAsimi: 20000, aciklama: 'araç molada durmadı' });
      },
      geceler = async () => (await olaylar(t)).filter(e => e.t === 'mx' && e.kon);
    await ornekAc(t);
    await yolaCik(t);
    await ilerlet(t);
    await mola(false);
    const a = await ilerlet(t);
    dogrula(a >= 14 && a <= 20, 'molada "İlerlet" on beş dakika geçirir: ' + a);
    await bekle(async () => /^Saat /.test(await serit(t)), { aciklama: 'mola geçince araç kalkmadı' });
    await ilerlet(t);
    const M = (await olaylar(t)).filter(e => e.t === 'mx' && !e.kon);
    dogrula(M.length === 1 && M[0].bit - M[0].ts > 13 * 60000 && M[0].bit - M[0].ts < 25 * 60000, 'mola kaydı: ' + JSON.stringify(M));
    // planlı gece: araç işaretli noktada kendiliğinden durur, konaklama başlar, sabah kalkar
    for (let i = 0; i < 4 && !(await geceler()).length; i++) await ilerlet(t);
    const s1 = await serit(t);
    // gecenin sonu, araç konakladığı yerden ayrılınca yazılır
    await ilerlet(t);
    const K1 = await geceler(),
      g = K1[0] || {};
    // kalkış, varıştan en az bir saat sonraki ilk 08.00'dir: gecenin süresi sınamanın koştuğu saate göre değişir
    dogrula(
      K1.length === 1 && g.kalk - g.ts >= 3600e3 && g.bit >= g.kalk && g.bit - g.kalk < 30 * 60000 && /^Saat 08\./.test(s1),
      'planlı gece: ' + s1 + ' ' + JSON.stringify(K1)
    );
    // yolda karar verilen gece
    await mola(true);
    await ilerlet(t);
    const s2 = await serit(t);
    dogrula((await geceler()).length === 2 && /^Saat 0\d\./.test(s2), 'konaklamada "İlerlet" sabah kalkışına götürür: ' + s2);
    for (let i = 0; i < 4 && !(await olaylar(t)).some(e => e.t === 'var'); i++) {
      if (await t.page.isVisible('#ornIlerlet')) await ilerlet(t);
      await t.page.waitForTimeout(1200);
    }
    await bekle(async () => /bitti/.test(await serit(t)), { zamanAsimi: 40000, aciklama: 'varınca intikal kapanmadı' });
    const not = await notu(t);
    dogrula(/mola/i.test(not) && /konakla/i.test(not), 'notta mola ve konaklama yazmalı: ' + not);
    hatasiz(t);
  },
  'molada ve konaklamada araç durdu, "İlerlet" kalkışa götürdü; planlı gecede işaretli noktada kendiliğinden konakladı; not hepsini yazar'
);

await bolum(
  'konvoy',
  async kur => {
    const d = await kur(),
      t = await d.ac('konvoy');
    await ornekAc(t);
    // yol tarifi: araç onun yolunda gider
    await t.page.evaluate(ll => ytAc({ ad: 'Hedef', ll }), ORNEK_NOKTALAR[1].slice(4, 6));
    const basla = t.page.locator('#ytAlt button', { hasText: /^\s*Başla/ });
    await basla.waitFor({ state: 'visible', timeout: 30000 });
    await dokun(t, basla);
    await bekle(async () => /^Saat /.test(await serit(t)), { zamanAsimi: 20000, aciklama: 'yol tarifinde araç yürümedi' });
    await bekle(async () => (await hizi(t)) > 20, { zamanAsimi: 40000, aciklama: 'yol tarifinde araç hızlanmadı' });
    dogrula((await ilerlet(t)) > 15, 'yol tarifinde "İlerlet" varışa yaklaştırmalı');
    await t.page.evaluate(() => {
      if (document.body.classList.contains('ytAcik')) ytKapat();
    });
    if (await t.page.waitForSelector('#ovOnay.open', { timeout: 1500 }).catch(() => 0)) await onayYanit(t);
    await bekle(async () => /Yola çık/.test(await serit(t)), { aciklama: 'yol tarifi kapanınca araç beklemeli' });
    // hızlı konvoy: uygulama yeniden açılır, örnek sürer
    const saat = await t.page.evaluate(() => Date.now() - Date.prototype.constructor.now());
    await hizliKonvoyAc(t, { varis: 'Yeşiltepe', plaka: '06 ABC 123', personel: 12 });
    await eskit(t);
    await dokun(t, KONVOY.hizli.basla);
    await hazir(t, true);
    await bekle(async () => /^Saat /.test(await serit(t)), { zamanAsimi: 60000, aciklama: 'hızlı konvoy örnekte başlamadı' });
    await bekle(async () => (await hizi(t)) > 20, { zamanAsimi: 40000, aciklama: 'hızlı konvoyun aracı yürümedi' });
    dogrula(
      Math.abs((await t.page.evaluate(() => Date.now() - Date.prototype.constructor.now())) - saat) < 5000,
      'ileri alınmış saat yeniden açılınca sürmeli'
    );
    dogrula(!(await t.page.$('#ovHizliOk.open')), 'paylaşılacak bir link yokken pencere açılmaz');
    dogrula(
      /06 ABC 123/.test(await notu(t)) && /^ÖRNEK SÜRÜŞ/.test(await notu(t)),
      'hızlı konvoyun notu: ' + (await notu(t)).slice(0, 200)
    );
    await ornekBitir(t);
    dogrula(
      ((await t.depoOku('it_cfg')) || {}).p.length === ORNEK_NOKTALAR.length,
      'örnekte kurulan konvoy gerçek güzergahın yerine geçmemeli'
    );
    hatasiz(t);
  },
  'yol tarifinde ve örnekte kurulan hızlı konvoyda araç yürüdü; gerçek güzergah değişmedi'
);

await bolum(
  'kapali',
  async kur => {
    const d = await kur(),
      t = await d.ac('kapali');
    await bekle(
      () =>
        t.page
          .evaluate(() =>
            kapaliHazir()
              .filter(x => !x[1])
              .map(x => x[0])
              .join()
          )
          .then(x => !x),
      { zamanAsimi: 150000, aralik: 1000, aciklama: 'harita ve yollar telefona inmedi' }
    );
    await menuSec(t, 'bKapali', { yol: 'cekmece' });
    await t.page.waitForSelector('#ovOnay.open');
    await eskit(t);
    await dokun(t, '#onE');
    await hazir(t, false);
    await t.page.context().setOffline(true);
    const s0 = d.kayit.length,
      v0 = d.sunucu.istekler.length;
    await ornekAc(t);
    await yolaCik(t);
    await bekle(async () => (await hizi(t)) > 20, { zamanAsimi: 40000, aciklama: 'bağlantısız telefonda araç yürümedi' });
    await ilerlet(t);
    dogrula(
      (await olaylar(t)).some(e => e.t === 'gec'),
      'hareket yazılmalı'
    );
    await ornekBitir(t);
    dogrula((await t.depoOku('it_kapali')) === 1, 'kapalı intikal örnekten sonra sürmeli');
    dogrula(
      !d.sunucu.istekler.slice(v0).length && !d.kayit.slice(s0).filter(u => !/sw\.js/.test(u)).length,
      'kapalı intikalde istek çıktı'
    );
    hatasiz(t);
  },
  'kapalı intikalde, bağlantısız telefonda çalışır; tek istek çıkmadı, kapalı intikal sürer'
);

await bolum(
  'unutulan',
  async kur => {
    const d = await kur(),
      t = await d.ac('unutulan');
    await ornekAc(t);
    // yola çıkılmadan 11 dakika dokunulmadı (sayfanın sayacı ileri alınır)
    await eskit(t);
    await t.page.evaluate(() => {
      const p = performance.now.bind(performance);
      performance.now = () => p() + 11 * 60000;
    });
    await hazir(t, false);
    await toastBekle(t, /Örnek sürüş kapandı/);
    // yolda dokunulmasa da sürer; 11 dakika arkada kalınca kapanır
    await ornekAc(t);
    await yolaCik(t);
    await t.page.evaluate(() => {
      const p = performance.now.bind(performance);
      performance.now = () => p() + 11 * 60000;
    });
    await t.page.waitForTimeout(3500);
    dogrula(/^Saat /.test(await serit(t)), 'yolda dokunulmadan da sürmeli: ' + (await serit(t)));
    const gizle = g =>
      t.page.evaluate(g => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (g ? 'hidden' : 'visible') });
        document.dispatchEvent(new Event('visibilitychange'));
      }, g);
    await gizle(true);
    await t.page.waitForTimeout(1500);
    await gizle(false);
    await t.page.waitForTimeout(1500);
    dogrula(/^Saat /.test(await serit(t)), 'kısa süre arkada kalan örnek sürmeli: ' + (await serit(t)));
    await gizle(true);
    await eskit(t);
    await t.page.evaluate(() => {
      const G = Date.prototype.constructor, // telefonun kendi saati
        n = G.now.bind(G);
      G.now = () => n() + 11 * 60000;
    });
    await gizle(false);
    await hazir(t, false);
    await toastBekle(t, /Örnek sürüş kapandı/);
    // uygulama örnekteyken kapandı, sonra yeniden açıldı: son çalıştığı an eskiyse olağan açılır
    await t.page.evaluate(() => sessionStorage.setItem('it_ornek', JSON.stringify({ t: Date.now() - 11 * 60000, h: '' })));
    await eskit(t);
    await t.page.reload();
    await hazir(t, false);
    hatasiz(t);
  },
  'dokunulmadan ya da arkada 10 dakika kalan örnek kapandı ve söylendi; yolda sürdü'
);

await bolum(
  'bos',
  async kur => {
    const d = await kur(),
      cfg = { ...d.kurulum.cfg },
      P = cfg.p,
      t = await d.ac('bos', { kurulumYolu: 'yerel', depo: { it_gzSil: (+cfg.pv || 0) + ':' + P.length + ':' + P[P.length - 1][2] } });
    dogrula(!/Çınarlı → /.test(await yazi(t, 'body')), 'silinmiş güzergah görünmemeli');
    await ornekAc(t);
    dogrula(/Bursa → Balıkesir/.test(await yazi(t, 'body')), 'güzergahı olmayan telefonda hazır yol olmalı');
    await yolaCik(t);
    await bekle(async () => (await hizi(t)) > 20, { zamanAsimi: 40000, aciklama: 'hazır yolda araç yürümedi' });
    await ornekBitir(t);
    dogrula(!/Bursa|Balıkesir/.test(JSON.stringify(await t.depoOku('it_cfg'))), 'hazır yol gerçek kuruluma yazılmamalı');
    hatasiz(t);
  },
  'güzergahı silinmiş telefonda hazır yol; gerçek kurulum olduğu gibi kaldı'
);

await tarayici.close();
console.log((process.exitCode ? '✗ ' : '✓ ') + 'ornek: ' + sonuclar.length + ' bölüm geçti: ' + sonuclar.join(', '));
