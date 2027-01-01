// sinama/akis/aracim.mjs — intikali yürüten telefon konvoyun hangi aracında (v252; 531 konvoy-aracim):
//   sor     notta iki araç: yola çıkınca bir kez "Hangi araçtasınız?" sorulur; seçilen araç haritada, üst hatta, konvoy durumunda ve izleyen
//           telefonda görünür; uygulama yeniden açılınca kalır, yeniden sorulmaz
//   kapat   yanıtsız kapatılınca komutanı hesabın sahibi olan araç sayılır, soru yinelenmez; haritada aracın resmine dokununca pencere
//           yine açılır, listede olmayan araç tipinden seçilir
//   kalan   öbür aracın telefonu konvoya katıldıysa sorulmaz: kalan araç bu telefonundur
//   eski    telefon eskiden başka araçta konvoya katılmış (it_arac): notun aracı esas alınır, sorulur
//   tek     notta tek araç (ya da hiç araç) varsa sorulmaz
//   katilan konvoya katılıp daha konum gönderemeden kapanan uygulama yeniden açılınca konvoyda kalır (önceki intikalden kalan kayda bakılmaz)
//   ileri   saati ileri bir telefonda kurulan intikalde (kimliği gelecekte) konvoydaki araçlar listeden düşmez
// Koş: node sinama/akis/aracim.mjs [--bolum=sor,kapat]
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  kurulumUret,
  anaEkran,
  intikalBaslat,
  satirCoz,
  bekle,
  dogrula,
  pencereKapat,
  KISILER
} from '../dunya.mjs';
import { aracOlarakKatil, konvoyDurumuAc, konvoydaAracBekle } from './konvoy-yardimci.mjs';

const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const SECILEN = (arg('bolum') || '').split(',').filter(Boolean),
  RESIM = arg('resim');
const tarayici = await tarayiciAc();
const uyu = ms => new Promise(r => setTimeout(r, ms));
const TRANSIT = { plaka: '06 ABC 123', tip: 'Transit', kom: 'Tnk.Yzb. Kemal AYDIN', tel: '' },
  BINEK = { plaka: '34 XYZ 456', tip: 'Binek', kom: 'Tnk.Asb. Veli ÖRNEK', tel: '' };
let gecen = 0;

/** Notunda verilen araçlar yazılı kurulum; kurucunun telefonu çıkışta */
async function kur(araclar, iid = 0) {
  const K = kurulumUret({
      iletisim: { oto: 2, konu: '', per: { sb: '', asb: '', uzm: '', er: '', top: '' }, arac: araclar, nv: 1, iid }
    }),
    d = await dunyaKur({ kurulum: K }),
    bas = [+K.cfg.p[0][4], +K.cfg.p[0][5]];
  const ac = (ad, sec = {}) =>
    telefonAc(tarayici, d.sunucu, {
      url: d.url,
      ad,
      kurulum: K,
      kurulumYolu: 'yerel',
      konum: bas,
      ...sec,
      depo: { it_izle: 0, it_aracimSor: null, ...(sec.depo || {}) },
      hesap: hazirHesap(d.sunucu, K, { profil: sec.profil || KISILER.kurucu, kurucu: !sec.profil })
    });
  return { ...d, ac, bas };
}
const SORU = '#ovAracim.open';
/** Haritadaki ve üst hattaki aracın çizimi ("u-araba"); yoksa '' */
const cizim = t =>
  t.page.evaluate(() => {
    const m = document.querySelector('#map .hrt-arac .arac-ust use'),
      h = document.querySelector('#hatBus use');
    return [m, h].map(x => (x ? x.getAttribute('href').slice(1) : '')).join(' ');
  });
const cizimBekle = (t, u, ne) =>
  bekle(async () => (await cizim(t)) === u + ' ' + u, { aciklama: ne, zamanAsimi: 20000 }).catch(async e => {
    throw new Error(e.message + ' → ' + (await cizim(t)));
  });
const satirAraci = async d => {
  const s = d.sunucu.satir(d.kanal, '');
  return s ? satirCoz(d.kurulum, s.veri).av : null;
};
const soruYok = async (t, ne, ms = 6000) => {
  const son = Date.now() + ms;
  while (Date.now() < son) {
    dogrula(!(await t.page.locator(SORU).count()), ne);
    await uyu(300);
  }
};
const resim = async (t, ad) => {
  if (RESIM) await t.page.screenshot({ path: RESIM + '/' + ad + '.png' });
};
async function bolum(ad, is, ozet) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const t0 = Date.now();
  try {
    await is();
    gecen++;
    console.log('✓ ' + ad + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn): ' + ozet);
  } catch (e) {
    process.exitCode = 1;
    console.log('✗ ' + ad + ': ' + ((e && e.stack) || e));
  }
}
const hataYok = (...T) => T.forEach(t => dogrula(!t.hatalar().length, t.ad + ' sayfa hatası: ' + t.hatalar().join(' | ')));

await bolum(
  'sor',
  async () => {
    const d = await kur([TRANSIT, BINEK]),
      A = await d.ac('A');
    await anaEkran(A);
    dogrula(!(await A.page.locator(SORU).count()), 'yola çıkmadan sorulmamalı');
    await intikalBaslat(A);
    await A.page.waitForSelector(SORU, { timeout: 15000 });
    const satir = A.page.locator('#ovAracim [data-is="sec"]');
    dogrula((await satir.count()) === 2, 'iki araç listelenmeli');
    // komutanı hesabın sahibi olan araç önerilir
    dogrula((await satir.nth(0).getAttribute('aria-pressed')) === 'true', 'hesabın sahibinin aracı işaretli gelmeli');
    await uyu(500);
    await resim(A, 'aracim-sor');
    await A.page.locator('#ovAracim [data-is="sec"]', { hasText: '34 XYZ 456' }).click();
    await A.page.waitForSelector(SORU, { state: 'detached' });
    await A.konumAyarla(d.bas[0] - 0.001, d.bas[1] - 0.002, { hiz: 12, dogruluk: 6 });
    await cizimBekle(A, 'u-araba', 'seçilen araç haritada ve hatta görünmeli');
    await bekle(async () => ((await satirAraci(d)) || {}).p === '34 XYZ 456', {
      aciklama: 'seçilen araç ana satırla gitmeli',
      zamanAsimi: 20000
    });
    // izleyen telefon aynı aracı görür
    const B = await d.ac('B', { profil: KISILER.bolukKomutani });
    await B.page.waitForFunction(() => document.body.classList.contains('komutan'), null, { timeout: 25000 });
    await cizimBekle(B, 'u-araba', 'izleyen telefonda seçilen araç görünmeli');
    await konvoyDurumuAc(B);
    await B.page.waitForFunction(() => /34 XYZ 456/.test(document.getElementById('kdIc').innerText), null, { timeout: 15000 });
    // konvoy durumunda kendi satırındaki kalem aynı pencereyi açar
    await konvoyDurumuAc(A);
    await A.page.click('#kdIc [data-is="aracim"]');
    await A.page.waitForSelector(SORU);
    dogrula((await satir.nth(1).getAttribute('aria-pressed')) === 'true', 'seçilen araç işaretli olmalı');
    await pencereKapat(A, 'ovAracim');
    await pencereKapat(A, 'ovKd');
    await A.yenile();
    await A.page.waitForFunction(() => document.getElementById('bStart').classList.contains('stop'), null, { timeout: 20000 });
    await soruYok(A, 'seçim yapılmışken yeniden sorulmamalı');
    await cizimBekle(A, 'u-araba', 'seçim uygulama yeniden açılınca kalmalı');
    hataYok(A, B);
    await A.context.close();
    await B.context.close();
  },
  'iki araçlı notta bir kez sorulur; seçilen araç haritada, hatta, konvoy durumunda ve izleyen telefonda'
);

await bolum(
  'kapat',
  async () => {
    const d = await kur([BINEK, TRANSIT]),
      A = await d.ac('A');
    await anaEkran(A);
    await intikalBaslat(A);
    await A.page.waitForSelector(SORU, { timeout: 15000 });
    await pencereKapat(A, 'ovAracim');
    await A.konumAyarla(d.bas[0] - 0.001, d.bas[1] - 0.002, { hiz: 12, dogruluk: 6 });
    await cizimBekle(A, 'u-panelvan', 'yanıtsız kapatılınca hesabın sahibinin aracı sayılmalı');
    await A.yenile();
    await A.page.waitForFunction(() => document.getElementById('bStart').classList.contains('stop'), null, { timeout: 20000 });
    await soruYok(A, 'yanıtsız kapatılan soru yinelenmemeli');
    // haritadaki resme dokunma
    await A.konumAyarla(d.bas[0] - 0.0012, d.bas[1] - 0.0024, { hiz: 0, dogruluk: 6 });
    await uyu(2500);
    const k = await A.page.locator('#map .hrt-arac .arac-ust').boundingBox();
    dogrula(k && k.width > 10, 'araç haritada görünmeli');
    await A.page.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2);
    await A.page.waitForSelector(SORU);
    dogrula(!(await A.page.evaluate(() => document.getElementById('mapw').scrollTop)), 'dokununca harita kaymamalı');
    await A.page.click('#ovAracim [data-is="baska"]');
    await A.page.waitForSelector('#ovAracim [data-tip="Kamyonet"]');
    await uyu(300);
    await resim(A, 'aracim-tip');
    await A.page.click('#ovAracim [data-is="geri"]');
    await A.page.click('#ovAracim [data-is="baska"]');
    await A.page.click('#ovAracim [data-is="hepsi"]');
    await A.page.waitForSelector('#ovAracim [data-tip="Kirpi"]');
    await A.page.click('#ovAracim [data-tip="Kirpi"]');
    await A.page.waitForSelector(SORU, { state: 'detached' });
    await cizimBekle(A, 'u-zirhli', 'listede olmayan aracın tipi görünmeli');
    await bekle(async () => ((await satirAraci(d)) || {}).t === 'Kirpi', { aciklama: 'araç tipi ana satırla gitmeli', zamanAsimi: 20000 });
    hataYok(A);
    await A.context.close();
  },
  'yanıtsız kapatınca komutanı hesabın sahibi olan araç; resme dokununca değişir, listede olmayan araç seçilir'
);

await bolum(
  'kalan',
  async () => {
    const d = await kur([TRANSIT, BINEK]),
      B = await d.ac('B', { profil: KISILER.surucu, konum: [39.7085, 34.459] });
    await anaEkran(B);
    await aracOlarakKatil(B, { plaka: '06 ABC 123', tip: 'Transit' });
    const A = await d.ac('A');
    await anaEkran(A);
    await uyu(4000); // araç satırları okunsun
    await intikalBaslat(A);
    await A.konumAyarla(d.bas[0] - 0.001, d.bas[1] - 0.002, { hiz: 12, dogruluk: 6 });
    await soruYok(A, 'öbür araçta telefon varken sorulmamalı');
    await cizimBekle(A, 'u-araba', 'kalan araç bu telefonun aracı sayılmalı');
    hataYok(A, B);
    await A.context.close();
    await B.context.close();
  },
  'öbür aracın telefonu katıldıysa sorulmadan kalan araç'
);

await bolum(
  'eski',
  async () => {
    const d = await kur([BINEK]),
      A = await d.ac('A', {
        depo: { it_arac: { plaka: '06 ABC 123', tip: 'Transit', kom: '', tel: '', gorev: 'Sürücü', tur: 'konvoy', varis: '' } }
      });
    await anaEkran(A);
    await intikalBaslat(A);
    await A.page.waitForSelector(SORU, { timeout: 15000 });
    dogrula((await A.page.locator('#ovAracim [data-is="sec"]').count()) === 2, 'notun aracı ve eskiden katılınan araç listelenmeli');
    await A.konumAyarla(d.bas[0] - 0.001, d.bas[1] - 0.002, { hiz: 12, dogruluk: 6 });
    await cizimBekle(A, 'u-araba', 'seçim yapılmadan notun aracı görünmeli (v251: eskiden katılınan araç)');
    await A.page.locator('#ovAracim [data-is="sec"]', { hasText: '06 ABC 123' }).click();
    await cizimBekle(A, 'u-panelvan', 'eskiden katılınan araç seçilebilmeli');
    hataYok(A);
    await A.context.close();
  },
  'eskiden katılınan araç notun aracının yerine geçmez, seçilebilir'
);

await bolum(
  'tek',
  async () => {
    const dene = async (L, u) => {
      const d = await kur(L),
        A = await d.ac('A' + L.length);
      await anaEkran(A);
      await intikalBaslat(A);
      await A.konumAyarla(d.bas[0] - 0.001, d.bas[1] - 0.002, { hiz: 12, dogruluk: 6 });
      await soruYok(A, 'tek araç varken sorulmamalı');
      if (u) await cizimBekle(A, u, 'notun tek aracı görünmeli');
      hataYok(A);
      await A.context.close();
    };
    await Promise.all([dene([BINEK], 'u-araba'), dene([], '')]);
  },
  'tek araçta ve araç yazılmamış notta sorulmaz'
);

await bolum(
  'katilan',
  async () => {
    const d = await kur([TRANSIT]),
      B = await d.ac('B', {
        profil: KISILER.surucu,
        konum: [39.7085, 34.459],
        depo: {
          it_arac: { plaka: '34 XYZ 456', tip: 'Binek', kom: '', tel: '', gorev: 'Sürücü', tur: 'konvoy', varis: '' },
          it_rol: 'arac',
          it_aracAktif: 1,
          it_aracBas: Date.now() - 2 * 60000,
          it_aracSon: Date.now() - 3 * 864e5
        }
      }),
      yazdi = () => d.sunucu.istekSay({ telefon: 'B', ad: 'konum', islem: 'yaz', ek: /^v[0-9a-z]{6}$/ });
    await anaEkran(B);
    await bekle(async () => yazdi() > 0 || !(await B.depoOku('it_aracAktif')), { zamanAsimi: 25000, aciklama: 'araç satırı yazılmadı' });
    dogrula(yazdi() > 0 && (await B.depoOku('it_aracAktif')), 'az önce katılan araç konvoydan düştü: ' + (await B.toast()));
    // konum izni alınınca kart ve güzergah satırı o an "konum kapalı" der; bir dakika daha "konum gidiyor" yazıyordu
    const yazi = () => B.page.evaluate(() => ['agAlt', 'arcKart', 'gpsSerit'].map(x => document.getElementById(x).textContent).join(' | '));
    await bekle(async () => /^[^|]*konum gidiyor \|.* · konum gidiyor/.test(await yazi()), { aciklama: 'araç konumunu göndermiyor' });
    await B.konumHatasi(1);
    await bekle(async () => /Konum kapalı/.test((await yazi()).split(' | ')[2]), { aciklama: 'konum kapalı uyarısı çıkmadı' });
    let y = await yazi();
    dogrula(/^Konum kapalı \|.*Konvoydasınız · konum kapalı/.test(y) && !/konum gidiyor/.test(y), 'konum kapalıyken: ' + y);
    await B.konumHatasi(null);
    await bekle(async () => /konum gidiyor/.test((y = (await yazi()).split(' | ')[0])), {
      zamanAsimi: 20000,
      aciklama: 'konum açılınca yazı dönmedi: ' + y
    });
    hataYok(B);
    await B.context.close();
  },
  'az önce katılan araç, uygulama kapanıp açılınca konvoyda kalır; konum izni alınınca "konum gidiyor" yazmaz'
);

await bolum(
  'ileri',
  async () => {
    const d = await kur([TRANSIT], Date.now() + 2 * 3600e3),
      B = await d.ac('B', { profil: KISILER.surucu, konum: [39.7085, 34.459] });
    await anaEkran(B);
    await aracOlarakKatil(B, { plaka: '34 XYZ 456', tip: 'Binek' });
    const A = await d.ac('A');
    await anaEkran(A);
    await konvoydaAracBekle(A, '34 XYZ 456');
    hataYok(A, B);
    await A.context.close();
    await B.context.close();
  },
  'saati ileri telefonda kurulan intikalde araçlar listede durur'
);

await tarayici.close();
console.log(process.exitCode ? '✗ aracım sınaması kaldı' : '✓ aracım sınaması geçti (' + gecen + '/' + (SECILEN.length || 7) + ')');
process.exit(process.exitCode || 0);
