// sinama/akis/secilen-yol.mjs — "Yola çık"ta seçilen yol (v267; 394 cekirdek-secilen-yol, 310 konvoy-hizli, 510 yol tarifi ekranı):
//   sec       iki yol yan yana (otoyoldan, otoyolsuz): süre, uzunluk, varış; yol servisinin önermediği seçilir, "Yola çık": bu telefon da
//             komutanınki de seçilen yolu çizer; yol hesaplanana dek hiçbir ekranda kuş uçuşu kilometre yazmaz; kontrol noktaları yolun üstünde
//   hava      yoldan geçileceği saatte kar varsa yalnız o yolun satırında yazar; sonradan gelir, hiçbir satır yerinden oynamaz
//   donus     varınca dönüş de seçilen yoldan
//   nokta     durak eklenince, çıkarılınca, çıkış "Yola çık"ta 130 m taşınınca yol değişmez; öbür telefonda da
//   plan      "Kaydet": plan seçilen yolla kaydedilir, plandan başlayan intikal o yoldan gider
//   eski      taslağı bilmeyen sürüm (v255–v266) için yolun biçimi eski yazıyla da gider (gy.Y)
//   sapma     yan yola giren araç otoyola değil seçilen yola yönlendirilir; otoyola çıkarsa güzergah otoyoldan, ondan inerse eski yoldan sürer
//   kal       dokunularak seçilen yol yeniden hesaplanınca (konum kesinleşti, durak eklendi, çıkarıldı) seçili kalır
//   konum     kaba konum uyarısı ve kendiliğinden düzelmesi (yolların satırı oynamaz); yer değiştiren telefonda çıkış, "Yola çık"a basılan yerdir
//   uyku      yollar ekrandayken telefon kilitlenip araç yol aldı: çıkış yine basılan yerdir, yollar boşalmadan kendiliğinden yenilenir, geçilmiş
//             kontrol noktası konmaz; konumu daha gelmemiş telefonda basılan "Yola çık" da konvoyu kurar
//   haritadan haritadan durak seçerken akaryakıt simgesine, süre yazısına dokunuş yeri seçer; kart açılmaz, seçilen yol değişmez
//   geri      "Yola çık"tan sonra geri tuşu yarıda bırakmaz
//   dar       dar ve yatay ekranda satırların boyu aynıdır, yazıları birbirinin ve onay iminin altına girmez; telefon döndürülünce yollar yine
//             görünür. Haritadaki süreler bütünüyle görünür: iğneye, birbirine, üstteki ve alttaki parçaya binmez; duraklı yolda da
//   yolsuz    bağlantı yokken, yol servisi susunca: yola yine çıkılır, bağlantı gelince yol kendiliğinden çizilir
//   gercek    güvenli modda, telefondaki gerçek yol ağıyla (Balıkesir → Bursa): seçilen yol bacakları silinince de, komutanda da aynıdır;
//             duraklı yolda aynı adla ikinci seçenek çıkmaz
// Yol ağı uydurmadır (gidilen-yol-yardimci.mjs): eski yol 39.70 enleminde, otoyol 39.755'te. Koş: node sinama/akis/secilen-yol.mjs
// [--bolum=sec,donus]
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  kurulumUret,
  intikalBaslat,
  satirCoz,
  bekle,
  dogrula,
  dokun,
  mesafe,
  anaEkran,
  menuSec,
  panelAc,
  planlarAc,
  yerSec,
  hizliKonvoyAc,
  hizliYollar,
  pencereKapat,
  KONVOY,
  KISILER,
  MENU
} from '../dunya.mjs';
import { saatliTelefon, surus, ilerlet, sayfaSaati, yolNoktasi } from './cekirdek-yardimci.mjs';
import { ESKI_YOL, ESKI_ENLEM, OTO_ENLEM, KOY_ENLEM, secilmisNot, agOsrm, agYolu, surusCizgisi } from './gidilen-yol-yardimci.mjs';
import { geri } from './konvoy-yardimci.mjs';

const SECILEN = (process.argv.find(x => x.startsWith('--bolum=')) || '').slice(8).split(',').filter(Boolean);
const tarayici = await tarayiciAc();
const sonuclar = [];
const H = KONVOY.hizli;
const DOGU = [ESKI_ENLEM, 34.5],
  BATI = [ESKI_ENLEM, 33.3];
const ESKI_KM = agYolu(DOGU, BATI, null, true).d / 1000,
  OTO_KM = agYolu(DOGU, BATI).d / 1000;
const kmOku = s => parseFloat(String(s).replace('.', '').replace(',', '.'));
const uyu = ms => new Promise(r => setTimeout(r, ms));

/** Yeni dünya: yol servisi uydurma ağdan, dönüşleriyle ve iki seçenekle yanıt verir; varış "Tepeören" aranınca bulunur */
async function kur({ noktalar = [ESKI_YOL[0], ESKI_YOL[2]], n } = {}) {
  const kurulum = kurulumUret({ noktalar, iletisim: n }),
    d = await dunyaKur({ kurulum }),
    istek = [];
  d.sunucu.dis.ayar.osrm = agOsrm(istek, 1);
  d.sunucu.dis.yerler.push(
    { ad: 'Tepeören', il: 'Kırıkkale', ilce: 'Merkez', tur: 'village', ll: BATI.slice() },
    { ad: 'Karataş Köyü', il: 'Kırıkkale', ilce: 'Merkez', tur: 'village', ll: [ESKI_ENLEM, 33.85] },
    { ad: 'Kocapınar', il: 'Yozgat', ilce: 'Merkez', tur: 'village', ll: [ESKI_ENLEM + 0.002, 34.5] }
  );
  // sunucunun saati öndeki telefonun (sahte) saatini izler
  const an0 = d.sunucu._an.bind(d.sunucu);
  let ileri = 0;
  d.sunucu._an = () => an0() + ileri;
  const saatEsle = async t => (ileri = Math.max(ileri, (await sayfaSaati(t)) - Date.now()));
  const hesaplar = {};
  const ac = (ad, { profil, saatli, saat, ...sec } = {}) => {
    const k = profil || KISILER.kurucu;
    hesaplar[k.soyadi] = hesaplar[k.soyadi] || hazirHesap(d.sunucu, kurulum, { profil: k, kurucu: !profil });
    return (saatli ? saatliTelefon : telefonAc)(tarayici, d.sunucu, {
      url: d.url,
      ad,
      kurulum,
      kurulumYolu: 'yerel',
      konum: DOGU,
      hesap: hesaplar[k.soyadi],
      ...sec,
      saat,
      depo: { it_izle: profil ? null : 0, ...(sec.depo || {}) }
    });
  };
  return { ...d, kurulum, istek, ac, saatEsle };
}
const kayit = async t => (await t.depoOku('it_cfg')).n || {};
/** Sunucudaki güzergah satırı */
const satir = d => {
  const L = d.sunucu.satirlar(d.kurulum.kimlik.kanal, 'g');
  return L.length ? satirCoz(d.kurulum, L[L.length - 1].veri) : null;
};
/** Telefonun çizdiği yolun verilen boylamlardaki enlemi */
const enlemler = (t, B) =>
  t.page.evaluate(B => {
    const { G } = syRota();
    return B.map(b => {
      for (let i = 1; i < G.length; i++) {
        const [p, q] = [G[i - 1], G[i]];
        if ((p[1] - b) * (q[1] - b) <= 0 && p[1] !== q[1]) return +(p[0] + ((q[0] - p[0]) * (b - p[1])) / (q[1] - p[1])).toFixed(4);
      }
      return null;
    });
  }, B);
const boyKm = t => t.page.evaluate(() => (D => D.C[D.C.length - 1] / 1000)(syRota()));
const ESKIDE = [34.4, 34.2, 33.9, 33.6, 33.4];
/** Çizgi verilen boylamlarda hep o yolun üstünde mi */
const yolda = async (t, enlem, B = ESKIDE) => (await enlemler(t, B)).every(e => e != null && Math.abs(e - enlem) < 0.001);
async function yoldaBekle(t, enlem, ne, B) {
  await bekle(() => yolda(t, enlem, B), { zamanAsimi: 30000, aciklama: ne }).catch(async e => {
    throw new Error(
      e.message + ': enlemler ' + (await enlemler(t, B || ESKIDE)) + ', beklenen ' + enlem + ', ' + (await boyKm(t)).toFixed(1) + ' km'
    );
  });
}
/** Yol satırına dokunur; hangi yol olduğu yazısındandır ('Otoyoldan', 'Otoyolsuz') */
async function yolSec(t, ne) {
  await t.page.locator(H.yol, { hasText: ne }).click();
  await t.page.waitForFunction(([s, ne]) => document.querySelector(s).textContent.includes(ne), [H.secili, ne]);
}
const seciliYol = t => t.page.$eval(H.secili, e => e.innerText.replace(/\s+/g, ' ').trim());
/** "Yola çık": sayfa yenilenir, takip başlar, "Konvoy başladı" penceresi kapatılır */
async function yolaCik(t) {
  await t.yenilenmeBekle(() => t.page.click(H.basla));
  await t.page.waitForSelector(H.tamam + '.open', { timeout: 30000 });
  await pencereKapat(t, H.tamam.slice(1));
}
/** "Yola çık"a basar; güzergah kurulup takip başlayana dek bekler. arada: basıldıktan sonra yapılacak iş */
async function basVeBekle(t, arada) {
  await t.page.evaluate(() => (window.__eskiSayfa = 1));
  await t.page.click(H.basla);
  if (arada) await arada();
  await t.page
    .waitForFunction(() => !window.__eskiSayfa && window.__hazir === 1 && localStorage.getItem('it_takip') === '1', null, {
      timeout: 40000,
      polling: 100
    })
    .catch(async e => {
      throw new Error(t.ad + ': konvoy başlamadı: ' + (await t.page.innerText('#ytAlt').catch(() => '')).slice(0, 200) + ' | ' + e.message);
    });
}
/** Telefon kilitlenir (g) ya da açılır */
const kilit = (t, g) =>
  t.page.evaluate(g => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (g ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, g);
/** "Durak ekle" → "Haritadan seç" */
async function haritadanSec(t) {
  await dokun(t, H.durakEkle);
  await t.page.waitForSelector('#ovAra.open');
  await dokun(t, t.page.locator('#mAraSon .satir', { hasText: 'Haritadan seç' }));
  await t.page.waitForSelector('#hzBant.acik');
}
/** Ayrıntılardaki "Yolda" satırında, kontrol noktalarının arasındaki karın yazması */
async function yoldaRisk(t) {
  await panelAc(t);
  await t.page
    .waitForFunction(() => / civarı · .*Kar riski$/.test(document.getElementById('hvYol').textContent.trim()), null, { timeout: 30000 })
    .catch(async e => {
      throw new Error('yolda kar riski yazmalı: ' + (await t.page.textContent('#hvYol')) + ' | ' + e.message);
    });
}
/** Komutan telefonu: konvoyu kendiliğinden izler */
const komutan = (d, sec) => d.ac('komutan', { profil: KISILER.bolukKomutani, konum: null, ...sec });
const hatasiz = t => {
  const h = t.hatalar().filter(x => !/reading '_fadeAnimated'/.test(x));
  dogrula(!h.length, t.ad + ' sayfa hatası: ' + h.join(' | ').slice(0, 400));
};

async function bolum(ad, is, ozet) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const bas = Date.now();
  let d = null;
  try {
    await is(async s => (d = await kur(s)));
    sonuclar.push(ad);
    console.log('✓ ' + ad + ': ' + ozet + ' (' + ((Date.now() - bas) / 1000).toFixed(1) + ' sn)');
  } catch (e) {
    console.log('BAŞARISIZ ' + ad + ': ' + (e && e.stack));
    process.exitCode = 1;
  } finally {
    for (const c of tarayici.contexts()) await c.close().catch(() => {});
    if (d) await d.kapat().catch(() => {});
  }
}

/** Sayfada çalışır: güzergah satırında, sürüş bandında ve süre satırında yazan kilometreler, yazıldıkça biriktirilir */
const kmIzle = () => {
  const L = (window.__km = []),
    bak = () => {
      const s = ['anaGuzAlt', 'neKm', 'ybAlt'].map(i => (document.getElementById(i) || {}).textContent || '').join(' ¦ ');
      if (s !== L[L.length - 1]) L.push(s);
      requestAnimationFrame(bak);
    };
  addEventListener('DOMContentLoaded', bak);
};

await bolum(
  'sec',
  async kur => {
    const d = await kur(),
      A = await d.ac('yuruten'),
      p = A.page,
      igne = p.locator('.isaret.mk'); // yüklü güzergahın noktaları
    await bekle(async () => (await igne.count()) > 0, { aciklama: 'ana ekranda güzergah çizilmeli' });
    // ekran açılıp kapanınca yüklü güzergah haritaya döner, açıkken yalnız seçilecek yollar durur
    await hizliKonvoyAc(A, { varis: 'Tepeören' });
    dogrula(!(await igne.count()), 'yol seçilirken yüklü güzergahın noktaları haritada kalmamalı');
    await p.click('#ytKapat');
    await bekle(async () => (await igne.count()) > 0, { zamanAsimi: 3000, aciklama: 'ekran kapanınca yüklü güzergah geri gelmeli' });
    const L = await hizliKonvoyAc(A, { varis: 'Tepeören', tip: 'Transit', plaka: '06 abc 123' });
    // iki yol: süresi kısa olan üstte ve seçili; adları, uzunlukları doğru
    dogrula(L.length === 2, 'iki yol çıkmalı: ' + L.join(' ‖ '));
    const oto = L.findIndex(x => x.includes('Otoyoldan (O-99)')),
      eski = L.findIndex(x => x.includes('Otoyolsuz (D999)'));
    dogrula(oto >= 0 && eski >= 0, 'yolların adları: ' + L.join(' ‖ '));
    const dk = s => (x => (+x[1] || 0) * 60 + (+x[2] || 0))(/^(?:(\d+) sa)? ?(?:(\d+) dk)?/.exec(s)),
      km = s => kmOku(/([\d.,]+) km/.exec(s)[1]);
    dogrula(dk(L[0]) <= dk(L[1]) && dk(L[0]) > 0, 'çabuk yol üstte olmalı: ' + L.join(' ‖ '));
    dogrula(Math.abs(km(L[oto]) - OTO_KM) < 1 && Math.abs(km(L[eski]) - ESKI_KM) < 1, 'yolların uzunluğu: ' + L.join(' ‖ '));
    dogrula(
      L.every(x => /varış (yarın )?\d\d\.\d\d/.test(x)),
      'varış saatleri: ' + L.join(' ‖ ')
    );
    dogrula((await p.locator(H.yol).first().getAttribute('aria-pressed')) === 'true', 'çabuk yol seçili gelmeli');
    // haritadaki yola parmakla da dokunulur, tam çizgisine rastlamak gerekmez (iki uç aynı enlemdedir, otoyol kuzeydedir)
    const haritada = async (enlem, kay, ne) => {
      const [x, y] = await p.evaluate(
        ([enlem, kay]) => {
          const orta = s => (r => [r.x + r.width / 2, r.y + r.height / 2])(document.querySelector(s).getBoundingClientRect()),
            [bx, y] = orta('.yt-pin.bas'),
            [sx] = orta('.yt-pin.son');
          return [sx + (bx - sx) * 0.2, y - ((enlem - 39.7) * (bx - sx)) / 1.2 / Math.cos((39.7 * Math.PI) / 180) + kay];
        },
        [enlem, kay]
      );
      const el = await p.evaluate(
        ([x, y]) => (e => (e.tagName === 'CANVAS' ? '' : e.outerHTML.slice(0, 200)))(document.elementFromPoint(x, y)),
        [x, y]
      );
      dogrula(!el, 'dokunulan yerde haritanın kendisi olmalı: ' + el);
      await p.waitForTimeout(400); // 005 DOKUN: yeni açılan ekrandaki ilk an
      await p.touchscreen.tap(x, y);
      await p
        .waitForFunction(([s, ne]) => document.querySelector(s).textContent.includes(ne), [H.secili, ne], { timeout: 4000 })
        .catch(async () => {
          throw new Error('haritada dokunulan yol seçilmedi (' + ne + '): ' + (await seciliYol(A)));
        });
    };
    await haritada(OTO_ENLEM, -9, 'Otoyoldan');
    await haritada(ESKI_ENLEM, 9, 'Otoyolsuz');
    // yol servisi iki uç arasında otoyolu verir; seçilen eski yoldur
    await yolSec(A, 'Otoyolsuz');
    const satirKm = km(await seciliYol(A)),
      satirDk = dk(await seciliYol(A));
    await A.context.addInitScript(kmIzle);
    await yolaCik(A);
    dogrula((await p.textContent(H.tamamAlt)).includes('Tepeören'), 'başlayan konvoy');
    // yola çıkınca yazan hiçbir kilometre seçilen yolunkinden kısa değildir (kuş uçuşu 102,6 km; yol da düzdür: boyla birlikte otoyolunki de aranır)
    const yazan = (await p.evaluate(() => window.__km)).flatMap(s => [...s.matchAll(/([\d.,]+) km\b(?!\/)/g)].map(x => kmOku(x[1])));
    dogrula(
      yazan.length && yazan.every(x => Math.abs(x - satirKm) <= 1.5),
      'yazılan kilometreler ' + [...new Set(yazan)] + ', seçilen yol ' + satirKm
    );
    await yoldaBekle(A, ESKI_ENLEM, 'yürüten telefon seçilen yolu çizmeli');
    dogrula(Math.abs((await boyKm(A)) - ESKI_KM) < 0.5, 'güzergahın boyu ' + (await boyKm(A)));
    // güzergah: uçlar, yolun üstündeki ilçeler kendiliğinden; taslak ve eski sürümlerin okuduğu biçim satırdadır
    const g = await bekle(() => (s => s && s.n && s.n.gy && s.n.gy.S && s)(satir(d)), { aciklama: 'seçilen yol sunucuya gitmedi' });
    dogrula(g.pts[0][2] === 'Kocapınar' && g.pts[g.pts.length - 1][2] === 'Tepeören', 'uçlar: ' + g.pts.map(x => x[2]));
    dogrula(
      g.pts.slice(1, -1).every(x => Math.abs(+x[4] - ESKI_ENLEM) < 0.002),
      'kontrol noktaları seçilen yolun üstünde olmalı: ' + g.pts.map(x => [x[2], x[4], x[5]].join(' ')).join(', ')
    );
    dogrula(
      g.n.gy.S.length < 3000 && /^\{/.test(g.n.gy.Y || ''),
      'taslak ve eski sürümler için biçim: ' + JSON.stringify(g.n.gy).slice(0, 300)
    );
    dogrula(g.n.hz === 1 && g.n.arac[0].tip === 'Transit' && g.n.arac[0].plaka === '06 ABC 123', 'araç: ' + JSON.stringify(g.n.arac));
    // komutanın telefonu kendisi hesaplar, aynı yolu çizer; uzunluk ve süre aynıdır
    const Z = await komutan(d);
    await Z.page.waitForFunction(() => document.body.classList.contains('komutan'), null, { timeout: 30000 });
    await yoldaBekle(Z, ESKI_ENLEM, 'komutanın telefonu da seçilen yolu çizmeli');
    dogrula(Math.abs((await boyKm(Z)) - (await boyKm(A))) < 0.1, 'iki telefonda yol ayrı uzunlukta');
    const kalan = await bekle(
      async () => (x => (x > 0 ? x : 0))(kmOku(await Z.page.evaluate(() => (document.getElementById('neKm') || {}).textContent || ''))),
      { zamanAsimi: 30000, aciklama: 'komutanda kalan yol yazmalı' }
    );
    dogrula(Math.abs(kalan - satirKm) <= 1.5, 'komutanda kalan yol ' + kalan + ' km, seçilen ' + satirKm);
    const varisDk = await p.evaluate(() => (eta(+arsivAnah().split(':')[2] - 1) - Date.now()) / 60000);
    dogrula(Math.abs(varisDk - satirDk) <= 6, 'varışa ' + varisDk.toFixed(0) + ' dk yazıyor, seçerken ' + satirDk + ' dk yazıyordu');
    hatasiz(A);
    hatasiz(Z);
  },
  'iki yol yan yana; seçilen (yol servisinin önermediği) yol bu telefonda ve komutanınkinde aynı; kuş uçuşu kilometre yazılmaz'
);

await bolum(
  'hava',
  async kur => {
    const d = await kur(),
      KAR = { kod: 73, sicaklik: -3, kar: 1.5, gorus: 4000 };
    // eski yolun ortasında kar yağıyor, 6 km kuzeyindeki otoyolda hava açık
    d.sunucu.dis.havaNokta.push([ESKI_ENLEM, 33.9, KAR], [OTO_ENLEM, 33.9, {}]);
    // tablo, yollar ekrana yazıldıktan sonra gelsin
    let birak;
    const bekleyen = new Promise(r => (birak = r)),
      A = await d.ac('yuruten'),
      p = A.page;
    await A.context.route('**/functions/v1/havatr*', async r => (await bekleyen, r.fallback()));
    await hizliKonvoyAc(A, { varis: 'Tepeören' });
    const yerler = () =>
        p.evaluate(
          s =>
            [...document.querySelectorAll(s), document.querySelector('#ytAracSec'), document.querySelector('#ytGit')].map(e =>
              Math.round(e.getBoundingClientRect().top * 10)
            ),
          H.yol
        ),
      etiket = ne => p.locator(H.yol, { hasText: ne }).locator('.etiket'),
      once = await yerler();
    dogrula(!(await p.locator(H.yol + ' .etiket:visible').count()), 'hava daha gelmeden risk yazmamalı');
    birak();
    await etiket('Otoyolsuz').waitFor({ state: 'visible', timeout: 20000 });
    dogrula((await etiket('Otoyolsuz').textContent()) === 'Kar riski', 'eski yolun riski: ' + (await etiket('Otoyolsuz').textContent()));
    dogrula(!(await etiket('Otoyoldan').isVisible()), 'havası açık yolda risk yazmamalı');
    dogrula(JSON.stringify(await yerler()) === JSON.stringify(once), 'satırlar oynadı: ' + once + ' → ' + (await yerler()));
    // başka yola dokununca satırlar yeniden yazılır, risk kalır
    await yolSec(A, 'Otoyolsuz');
    dogrula((await etiket('Otoyolsuz').isVisible()) && !(await etiket('Otoyoldan').isVisible()), 'yol seçilince risk yanlış satırda');
    // yolda da aynısı yazar: kar, iki kontrol noktasının arasındadır
    await yolaCik(A);
    await yoldaRisk(A);
    hatasiz(A);
  },
  'eski yolda kar riski yalnız kendi satırında, sonradan gelince satırlar oynamadan; yola çıkınca da yazar'
);

/** Seçilen yolu eski yol olan güzergah (394 gy.S) */
const SECILMIS = { noktalar: [ESKI_YOL[0], ESKI_YOL[4]], n: secilmisNot() },
  TASLAK = SECILMIS.n.gy.S;

await bolum(
  'donus',
  async kur => {
    const d = await kur(SECILMIS),
      A = await d.ac('yuruten', { konum: BATI }),
      Z = await d.ac('izleyen', { profil: KISILER.muhabere, konum: null });
    await yoldaBekle(A, ESKI_ENLEM, 'gidiş seçilen yoldan');
    await A.page.evaluate(() => yonSec('D'));
    await bekle(async () => (await A.depoOku('it_yon')) === 'D', { aciklama: 'dönüş seçilmedi' });
    await yoldaBekle(A, ESKI_ENLEM, 'dönüş de seçilen yoldan');
    dogrula(Math.abs((await boyKm(A)) - ESKI_KM) < 0.5, 'dönüşün boyu ' + (await boyKm(A)));
    // yönü başka telefondan öğrenen telefon da aynı yolu çizer
    await intikalBaslat(A);
    await Z.page.evaluate(() => izlemeBaslat(true));
    await bekle(async () => (await Z.depoOku('it_yon')) === 'D', { zamanAsimi: 30000, aciklama: 'izleyen telefon dönüşe geçmedi' });
    await yoldaBekle(Z, ESKI_ENLEM, 'izleyen telefonda dönüş de seçilen yoldan');
    hatasiz(A);
    hatasiz(Z);
  },
  'varınca dönüş de, onu izleyen telefonda da seçilen yoldan'
);

await bolum(
  'nokta',
  async kur => {
    const d = await kur(SECILMIS),
      A = await d.ac('yuruten'),
      Z = await d.ac('oburu', { profil: KISILER.muhabere, konum: null }),
      p = A.page,
      sayi = async t => (await t.depoOku('it_cfg')).p.length;
    const bak = async (n, ne) => {
      await bekle(() => (s => !s || s.pts.length === n)(satir(d)), { aciklama: ne + ': sunucuya gitmedi' });
      if ((await sayi(Z)) !== n) await Z.yenile(); // boşta duran telefon güzergahı açılınca okur
      await bekle(async () => (await sayi(A)) === n && (await sayi(Z)) === n, { aciklama: ne + ': iki telefona gelmedi' });
      for (const t of [A, Z]) {
        await yoldaBekle(t, ESKI_ENLEM, ne + ' (' + t.ad + ')');
        dogrula(Math.abs((await boyKm(t)) - ESKI_KM) < 0.7, ne + ' (' + t.ad + '): yol ' + (await boyKm(t)).toFixed(1) + ' km oldu');
      }
      dogrula((await kayit(A)).gy.S === TASLAK, ne + ': taslak durmalı');
    };
    const duzenle = async (f, n) => {
      await anaEkran(A);
      await menuSec(A, MENU.guzergah);
      await p.waitForSelector('#ovDz.open');
      await f();
      await p.waitForFunction(n => document.querySelectorAll('#dzListe .gzr-satir').length === n, n);
      await p.click('#dzKaydet');
      await p.waitForSelector('#ovDz:not(.open)', { state: 'attached' });
    };
    await bak(2, 'başta');
    await duzenle(async () => {
      await p.fill('#dzAra', 'Karataş');
      await p.locator('#dzSonuc .yrS', { hasText: 'Karataş Köyü' }).first().click();
    }, 3);
    await bak(3, 'durak eklenince');
    await duzenle(() => p.click('#dzListe [data-is="dzSil"][data-i="1"]'), 2);
    await bak(2, 'durak çıkarılınca');
    // telefon 130 m ötede: "Yola çık"ta çıkış oraya gelir, yolun gerisi değişmez
    const yeni = [ESKI_ENLEM, 34.4985];
    await A.konumAyarla(yeni[0], yeni[1], { dogruluk: 6 });
    await intikalBaslat(A);
    const cikis = async t => (x => mesafe([+x[4], +x[5]], yeni))((await t.depoOku('it_cfg')).p[0]);
    await bekle(async () => (await cikis(A)) < 30, { aciklama: 'çıkış taşınmalı' });
    await bekle(() => (x => mesafe([+x[4], +x[5]], yeni))(satir(d).pts[0]) < 30, { aciklama: 'taşınan çıkış sunucuya gitmedi' });
    await Z.yenile();
    await bekle(async () => (await cikis(Z)) < 30, { aciklama: 'çıkış öbür telefonda da taşınmalı' });
    await bak(2, 'çıkış taşınınca');
    hatasiz(A);
    hatasiz(Z);
  },
  'durak eklenince, çıkarılınca, çıkış taşınınca iki telefonda da yol seçilendir'
);

await bolum(
  'plan',
  async kur => {
    const d = await kur(),
      A = await d.ac('yuruten'),
      p = A.page;
    await hizliKonvoyAc(A, { varis: 'Tepeören', tip: 'Kamyonet', plaka: '06 xyz 45' });
    await yolSec(A, 'Otoyolsuz');
    await p.click(H.kaydet);
    await p.waitForSelector('#ovPlan.open #plAlt:not([hidden])', { timeout: 30000 });
    dogrula(!(await p.evaluate(() => document.body.classList.contains('ytAcik'))), 'plan açılınca hızlı konvoy ekranı kapanmalı');
    await p.click('#plAlt [data-is="plKaydet"]');
    const plan = await bekle(
      () => {
        for (const r of d.sunucu.satirlar(d.kurulum.kimlik.kanal, 'p')) {
          const o = satirCoz(d.kurulum, r.veri);
          if (/Tepeören/.test(o.ad)) return o;
        }
      },
      { aciklama: 'plan sunucuya gitmedi' }
    );
    dogrula(
      plan.ad === 'Kocapınar → Tepeören' && !plan.oto && JSON.parse(plan.yol).length > 3,
      'kayıtlı plan: ' + JSON.stringify(plan).slice(0, 400)
    );
    dogrula(plan.a[0].tip === 'Kamyonet' && plan.a[0].plaka === '06 XYZ 45', 'planın aracı: ' + JSON.stringify(plan.a));
    // etkin güzergah değişmedi
    dogrula((await A.depoOku('it_cfg')).p.length === 2 && !(await kayit(A)).gy, '"Kaydet" etkin güzergahı değiştirmemeli');
    // uygulama yeniden açılır, plandan başlatılır
    await A.yenile();
    await planlarAc(A);
    await p.locator(KONVOY.plan.satir, { hasText: 'Kocapınar → Tepeören' }).first().locator(KONVOY.plan.baslat).click();
    await p.waitForSelector('#ovOnay.open');
    await A.yenilenmeBekle(() => p.click('#onE'));
    await p.waitForSelector('#ovHizliOk.open', { timeout: 30000 });
    await yoldaBekle(A, ESKI_ENLEM, 'plandan başlayan intikal seçilen yoldan');
    dogrula((await kayit(A)).gy.S === plan.yol, 'taslak plandaki gibi');
    hatasiz(A);
  },
  'seçilen yol planla kaydedilir, plandan başlayan intikal o yoldan gider'
);

await bolum(
  'eski',
  async kur => {
    // v255–v266 yolun biçimini gy.Y'den okur: taslaktan çıkanla aynı yerler, bacağın uçlarıyla
    const d = await kur(SECILMIS),
      A = await d.ac('yuruten');
    await yoldaBekle(A, ESKI_ENLEM, 'seçilen yol');
    await intikalBaslat(A);
    const y = await bekle(async () => ((await kayit(A)).gy || {}).Y, { aciklama: 'eski sürümler için biçim yazılmadı' }),
      Y = JSON.parse(y),
      [anah] = Object.keys(Y);
    dogrula(Object.keys(Y).length === 1 && Y[anah].length === 9, 'biçim: ' + y);
    dogrula(
      Y[anah].every(v => v.length === 3 && v[0] === ESKI_ENLEM && v[2] === 270),
      'geçilecek yerler: ' + y
    );
    // taslak silinirse (eski sürüm yalnız Y'yi yazdıysa) yol yine Y'den çizilir
    await A.page.evaluate(() => {
      const c = JSON.parse(localStorage.getItem('it_cfg'));
      delete c.n.gy.S;
      localStorage.setItem('it_cfg', JSON.stringify(c));
      for (const k of Object.keys(localStorage)) if (/^it_rb/.test(k)) localStorage.removeItem(k);
    });
    await A.yenile();
    await yoldaBekle(A, ESKI_ENLEM, 'yalnız eski biçimle de aynı yol');
    hatasiz(A);
  },
  'taslağı bilmeyen sürümler yolu eski biçimden (gy.Y) çizer'
);

await bolum(
  'sapma',
  async kur => {
    // eski yol seçili; araç 34.1 kavşağından ayrılır. Köy yolu ile otoyol 33.7 kavşağında yine eski yola bağlanır
    const kavsaga = [DOGU, [ESKI_ENLEM, 34.1]],
      koyden = [...kavsaga, [KOY_ENLEM, 34.1], [KOY_ENLEM, 33.7]],
      otodan = [...kavsaga, [OTO_ENLEM, 34.1], [OTO_ENLEM, 33.7]],
      eskiye = [[ESKI_ENLEM, 33.7], BATI],
      otoya = [[OTO_ENLEM, 33.7], [OTO_ENLEM, 33.36], BATI];
    // ne · gidilen yol · 33.7'ye 8 km kala önündeki yol · 33.7'den 18 km sonra yolun sonu
    const YOLLAR = [
      ['köy yolundan dönen', [...koyden, ...eskiye], ESKI_ENLEM, ESKI_ENLEM],
      ['köy yolundan otoyola çıkan', [...koyden, ...otoya], ESKI_ENLEM, OTO_ENLEM],
      ['otoyola çıkıp dönen', [...otodan, ...eskiye], OTO_ENLEM, ESKI_ENLEM]
    ];
    await Promise.all(
      YOLLAR.map(async ([ne, G, once, sonra]) => {
        const d = await kur(SECILMIS),
          t = await d.ac(ne, { saatli: 1 }),
          c = surusCizgisi(G),
          K = c.D[3],
          onu = {
            [ESKI_ENLEM]: surusCizgisi([...G.slice(0, 4), ...eskiye]),
            [OTO_ENLEM]: surusCizgisi([...G.slice(0, 4), ...otoya.slice(G[3][0] === OTO_ENLEM ? 1 : 0)])
          };
        await bekle(
          async () => {
            await ilerlet(t, 3000);
            return yolda(t, ESKI_ENLEM);
          },
          { zamanAsimi: 40000, aciklama: 'seçilen yol gelmedi' }
        );
        await intikalBaslat(t);
        await ilerlet(t, 20000);
        const kalan = async (m, C) => {
          const gercek = (C.top - m) / 1000,
            goster = kmOku(await t.page.evaluate(() => document.getElementById('neKm').textContent));
          dogrula(Math.abs(goster - gercek) < 2, ne + ': kalan yol ' + goster + ' km, gerçekte ' + gercek.toFixed(1));
        };
        await surus(t, c, { dan: 0, a: K - 8000, hiz: 28, adimSn: 15 });
        dogrula(await t.page.evaluate(() => !!syYon()), ne + ': güzergah gidilen yola uyarlanmadı');
        dogrula(await yolda(t, once, [33.6, 33.4]), ne + ': önündeki yol ' + once + ' enleminde olmalı: ' + (await enlemler(t, ESKIDE)));
        dogrula(await yolda(t, G[2][0], [34.0, 33.8]), ne + ': gidilen yol çizilmeli: ' + (await enlemler(t, [34.0, 33.8])));
        await kalan(K - 8000, onu[once]);
        await surus(t, c, { dan: K - 8000, a: K + 18000, hiz: 28, adimSn: 15 });
        dogrula(
          await yolda(t, sonra, [33.45, 33.4]),
          ne + ': yolun sonu ' + sonra + ' enleminde olmalı: ' + (await enlemler(t, [33.6, 33.5, 33.4]))
        );
        await kalan(K + 18000, c);
        hatasiz(t);
        await t.context.close();
        await d.kapat();
      })
    );
  },
  'yan yola giren araç otoyola değil seçilen yola yönlendirilir; otoyola çıkarsa güzergah otoyoldan, inerse eski yoldan sürer'
);

await bolum(
  'kal',
  async kur => {
    const d = await kur(),
      A = await d.ac('yuruten', { konum: null }),
      p = A.page;
    await A.konumAyarla(DOGU[0], DOGU[1] - 0.004, { dogruluk: 300 });
    await hizliKonvoyAc(A, { varis: 'Tepeören' });
    const ikinci = (await seciliYol(A)).includes('Otoyoldan') ? 'Otoyolsuz' : 'Otoyoldan';
    await yolSec(A, ikinci);
    const kalan = async ne => dogrula((await seciliYol(A)).includes(ikinci), ne + ': seçim kaybolmamalı: ' + (await seciliYol(A)));
    // konum kesinleşir: yol kendiliğinden yeniden hesaplanır, seçim durur
    const n0 = d.istek.length;
    await A.konumAyarla(DOGU[0], DOGU[1], { dogruluk: 8 });
    await bekle(() => d.istek.length > n0, { zamanAsimi: 20000, aciklama: 'kesin konumla yol yeniden hesaplanmadı' });
    await hizliYollar(A);
    await kalan('konum kesinleşince');
    // eski yoldaki köy durak eklenince de seçilen yol seçilidir; en çabuğu yanında, başka adla durur. Çıkarılınca da öyle
    await p.click(H.durakEkle);
    await yerSec(A, 'Karataş Köyü');
    await p.waitForFunction(s => /Kısmen otoyoldan \(O-99\)/.test(document.querySelector(s).textContent), H.ozet, { timeout: 20000 });
    await kalan('durak eklenince');
    const adlar = await p.$$eval(H.yol, L => L.map(e => e.querySelector('.satir-alt').textContent));
    dogrula(adlar.length === 2 && adlar[0] !== adlar[1], 'duraklı yolda iki seçeneğin adı ayrı olmalı: ' + adlar.join(' ‖ '));
    await p.click(H.durakSil);
    await p.waitForFunction(s => !/Kısmen/.test(document.querySelector(s).textContent), H.ozet, { timeout: 20000 });
    await hizliYollar(A);
    await kalan('durak çıkarılınca');
    // başka varışta önceki seçim aranmaz: çabuk yol seçilidir
    await p.click('#ytNok [data-is="sec"][data-no="1"]');
    await yerSec(A, 'Karataş Köyü');
    await hizliYollar(A);
    dogrula((await p.locator(H.yol).first().getAttribute('aria-pressed')) === 'true', 'yeni varışta çabuk yol seçili gelmeli');
    hatasiz(A);
  },
  'dokunularak seçilen yol, yol yeniden hesaplanınca seçili kalır'
);

await bolum(
  'konum',
  async kur => {
    const d = await kur(),
      A = await d.ac('yuruten', { konum: null }),
      p = A.page;
    // kaba konum: sapması yazar, nasıl kesinleşeceği düğmesindedir; kesini gelince uyarı kalkar, yol yeniden hesaplanır
    await A.konumAyarla(DOGU[0] + 0.01, DOGU[1] - 0.012, { dogruluk: 1600 });
    await hizliKonvoyAc(A, { varis: 'Tepeören' });
    dogrula(/Konum ±1,6 km sapmalı/.test(await p.textContent(H.ozet)), 'kaba konum yazmalı: ' + (await p.textContent(H.ozet)));
    dogrula((await p.locator(H.yol).count()) === 2, 'kaba konumla da yollar çıkmalı');
    await A.konumAyarla(DOGU[0], DOGU[1], { dogruluk: 8 });
    await p.waitForFunction(s => !/sapmalı/.test(document.querySelector(s).textContent), H.ozet, { timeout: 20000 });
    await hizliYollar(A);
    // yol hesaplandıktan sonra yer değişti: çıkış, "Yola çık"a basılan yerdir; yol yine seçilendir
    await yolSec(A, 'Otoyolsuz');
    await uyu(3000);
    const yeni = [ESKI_ENLEM, DOGU[1] - 0.002]; // 170 m
    await A.konumAyarla(yeni[0], yeni[1], { dogruluk: 6 });
    await uyu(1500);
    await yolaCik(A);
    const g = await bekle(() => (s => s && s.n.hz && s)(satir(d)), { aciklama: 'hızlı konvoy sunucuya gitmedi' });
    dogrula(mesafe([+g.pts[0][4], +g.pts[0][5]], yeni) < 30, 'çıkış basılan yer olmalı: ' + g.pts[0]);
    await yoldaBekle(A, ESKI_ENLEM, 'yer değiştirdikten sonra da seçilen yol');
    hatasiz(A);
    // kesin konum kaba olanın yakınında çıktı (120 m): yollar aynıdır, uyarının yazısı değişir, altındaki satırlar yerinden oynamaz
    const B = await d.ac('kaba', { konum: null }),
      q = B.page,
      yerleri = () => q.$$eval(H.yol, L => L.map(x => Math.round(x.getBoundingClientRect().top)).join());
    await B.konumAyarla(DOGU[0], DOGU[1], { dogruluk: 1200 });
    await hizliKonvoyAc(B, { varis: 'Tepeören' });
    const once = await yerleri();
    await B.konumAyarla(DOGU[0], DOGU[1] - 0.0014, { dogruluk: 8 });
    await q.waitForFunction(() => /Konum kesinleşti/.test(document.getElementById('ytOzet').textContent), null, { timeout: 20000 });
    dogrula((await yerleri()) === once, 'konum kesinleşince satırlar oynadı: ' + once + ' → ' + (await yerleri()));
    dogrula(!(await q.locator('#ytOzet [data-is="kaba"]').isVisible()), 'kesin konumda "Kesin konumu açın" görünmemeli');
    hatasiz(B);
  },
  'kaba konum yazılır ve kendiliğinden düzelir, satırlar oynamaz; çıkış "Yola çık"a basılan yerdir'
);

await bolum(
  'uyku',
  async kur => {
    // yollar ekrandayken telefon 40 dakika kilitli kaldı; eldeki konum eskidi
    const uyut = async ad => {
        const d = await kur(),
          t = await d.ac(ad, { saatli: 1 });
        await hizliKonvoyAc(t, { varis: 'Tepeören' });
        await yolSec(t, 'Otoyolsuz');
        await kilit(t, true);
        await t.page.evaluate(() => ((window.__sinamaKonum.konum = null), localStorage.removeItem('__sinama_konum')));
        await ilerlet(t, 40 * 60000, 300000);
        await d.saatEsle(t);
        await kilit(t, false);
        return { d, t, p: t.page };
      },
      noktalar = async t => (await t.depoOku('it_cfg')).p.map(x => [+x[4], +x[5]]),
      bitir = async ({ d, t }) => {
        hatasiz(t);
        await t.context.close();
        await d.kapat();
      };
    await Promise.all([
      // konum hiç gelmeden kuruldu: çıkış, yenilenen sayfada gelen ilk konumdur
      (async () => {
        const o = await uyut('konumsuz basan'),
          { t } = o,
          yeni = [ESKI_ENLEM, 34.4]; // 8,6 km ileride
        await basVeBekle(t, async () => {
          await ilerlet(t, 14000, 7000); // konum en çok 12 sn beklenir
          await bekle(async () => (h => h && !h.ok)(await t.depoOku('it_hizli')), { zamanAsimi: 20000, aciklama: 'konumsuz da çıkılmalı' });
          await t.konumAyarla(...yeni, { hiz: 0 });
        });
        await bekle(
          async () => {
            await t.konumAyarla(...yeni, { hiz: 0 });
            await ilerlet(t, 2000);
            return mesafe((await noktalar(t))[0], yeni) < 30;
          },
          { zamanAsimi: 20000, aciklama: 'çıkış basılan yere taşınmalı' }
        ).catch(async e => {
          throw new Error(e.message + ': ' + JSON.stringify(await t.depoOku('it_cfg')).slice(0, 400));
        });
        await bitir(o);
      })(),
      // önce konum geldi: yollar buradan yenilenir
      (async () => {
        const o = await uyut('konumu gelen'),
          { t, p } = o,
          yeni = [ESKI_ENLEM, 33.95]; // 47 km ileride
        await p.evaluate(yol => {
          window.__bos = 0;
          new MutationObserver(() => document.querySelector(yol) || window.__bos++).observe(document.getElementById('ytOzet'), {
            childList: true,
            subtree: true
          });
        }, H.yol);
        await bekle(
          async () => {
            await t.konumAyarla(...yeni, { hiz: 0 });
            await ilerlet(t, 5000, 5000);
            return kmOku(/([\d.,]+) km/.exec(await seciliYol(t))[1]) < 60;
          },
          { zamanAsimi: 25000, aciklama: 'yollar yeni yerden hesaplanmalı' }
        );
        dogrula(!(await p.evaluate(() => window.__bos)), 'yollar yenilenirken liste boşalmamalı');
        await basVeBekle(t);
        const N = await noktalar(t);
        dogrula(mesafe(N[0], yeni) < 30, 'çıkış yeni yer olmalı: ' + N[0]);
        dogrula(
          N.every(x => x[1] <= yeni[1] + 0.001),
          'geçilmiş nokta güzergaha konmamalı: ' + N.join(' ‖ ')
        );
        await bitir(o);
      })(),
      // konum kapalıyken açılan ekranda konum açıldı; ilk konum gelmeden basıldı
      (async () => {
        const d = await kur(),
          t = await d.ac('ilk konumu bekleyen', { saatli: 1, konum: null }),
          p = t.page;
        await menuSec(t, MENU.hizliKonvoy);
        await yerSec(t, 'Tepeören');
        await ilerlet(t, 14000, 7000);
        await p.waitForFunction(s => document.querySelector(s + ' .bildiri'), H.ozet, { timeout: 20000 });
        await p.evaluate(() => konumKapaliYaz(true));
        await basVeBekle(t, async () => {
          await uyu(400);
          await t.konumAyarla(DOGU[0], DOGU[1], { dogruluk: 8, hiz: 0 });
        });
        await bitir({ d, t });
      })()
    ]);
  },
  'telefon kilitliyken araç yol aldıysa çıkış basılan yerdir, yollar boşalmadan yenilenir; konumu beklenirken basılan "Yola çık" da kurar'
);

await bolum(
  'haritadan',
  async kur => {
    const d = await kur(),
      A = await d.ac('yuruten', { yer: [{ ll: [ESKI_ENLEM + 0.0004, 33.7], tur: 'fuel', marka: 'Örnek', ad: 'Karataş', oto: 0 }] }),
      p = A.page,
      satirlar = () => p.$$eval(H.noktalar, L => L.map(e => e.textContent.replace(/\s+/g, ' ').trim())),
      acik = () => p.$$eval('.ov.open', L => L.map(x => x.id).join());
    await hizliKonvoyAc(A, { varis: 'Tepeören' });
    const secili = (await seciliYol(A)).includes('Otoyoldan') ? 'Otoyoldan' : 'Otoyolsuz';
    await haritadanSec(A);
    // öbür yolun süre yazısına dokunuş: durak oraya konur, seçilen yol değişmez
    const b = await p.locator('.yt-balon:not(.on)').first().boundingBox();
    await uyu(400);
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await bekle(async () => (await satirlar()).length === 3, { aciklama: 'süre yazısına dokununca durak konmalı' });
    dogrula(!(await p.locator('#hzBant.acik').count()) && !(await acik()), 'seçim bitmeli, pencere açılmamalı: ' + (await acik()));
    await p.click(H.durakSil);
    await p.waitForFunction(s => document.querySelectorAll(s).length === 2, H.yol, { timeout: 20000 });
    dogrula((await seciliYol(A)).includes(secili), 'süre yazısına dokunmak seçilen yolu değiştirmemeli: ' + (await seciliYol(A)));
    // akaryakıt simgesi: kartı açılmaz, durak o istasyondur
    await haritadanSec(A);
    await p.evaluate(ll => navOrtala(ll, 13), [ESKI_ENLEM, 33.7]);
    await p.waitForSelector('.yer-isaret', { timeout: 15000 });
    await uyu(600);
    const k = await p.locator('.yer-isaret').first().boundingBox();
    await p.touchscreen.tap(k.x + Math.min(14, k.width / 2), k.y + Math.min(14, k.height / 2));
    await bekle(async () => (await satirlar()).length === 3, { aciklama: 'istasyona dokununca durak konmalı' });
    dogrula((await satirlar())[1] === 'Örnek · Karataş', 'durağın adı istasyonunki olmalı: ' + (await satirlar()));
    dogrula(!(await p.locator('#hzBant.acik').count()) && !(await acik()), 'yer kartı açılmamalı: ' + (await acik()));
    hatasiz(A);
  },
  'haritadan durak seçerken simgeye ve süre yazısına dokunuş yeri seçer; kart açılmaz, seçilen yol değişmez'
);

await bolum(
  'geri',
  async kur => {
    const d = await kur(),
      A = await d.ac('yuruten'),
      p = A.page;
    await hizliKonvoyAc(A, { varis: 'Tepeören' });
    await uyu(1200); // taslak arkada kurulsun
    d.sunucu.ariza({ tur: 'islev', ad: 'konum', kez: 50, gecikme: 6000 }); // yavaş sunucu: sayfa hemen yenilenmez
    await basVeBekle(A, async () => {
      await p.waitForFunction(() => document.getElementById('ytAlt').inert, null, { timeout: 15000, polling: 50 });
      await geri(A);
      await uyu(300);
      dogrula(await p.evaluate(() => document.body.classList.contains('ytAcik')), 'geri tuşu kurulan konvoyu yarıda bırakmamalı');
      d.sunucu._arizalar = [];
    });
    hatasiz(A);
  },
  '"Yola çık"tan sonra geri tuşu yarıda bırakmaz; konvoy başlar'
);

await bolum(
  'dar',
  async kur => {
    const d = await kur();
    d.sunucu.dis.havaNokta.push([ESKI_ENLEM, 33.9, { kod: 73, sicaklik: -3, kar: 1.5, gorus: 4000 }], [OTO_ENLEM, 33.9, {}]);
    const A = await d.ac('yuruten'),
      p = A.page;
    await hizliKonvoyAc(A, { varis: 'Tepeören' });
    await p.waitForSelector(H.yol + ' .etiket:not([hidden])', { timeout: 20000 });
    // [en, boy, iPhone'un yandaki güvenli payı, durak var mı]
    for (const [en, boy, pay, durakli] of [
      [393, 852, 0],
      [844, 390, 47],
      [667, 375, 0],
      [360, 640, 0],
      [320, 568, 0],
      [393, 852, 0, 1],
      [844, 390, 47, 1],
      [360, 640, 0, 1]
    ]) {
      await p.setViewportSize({ width: en, height: boy });
      if (durakli && (await p.locator('.yt-pin').count()) < 3) {
        await p.click(H.durakEkle);
        await yerSec(A, 'Karataş Köyü');
        await p.waitForFunction(s => /Kısmen otoyoldan/.test(document.querySelector(s).textContent), H.ozet, { timeout: 20000 });
      }
      await p.evaluate(pay => {
        const s =
          document.getElementById('payim') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'payim' }));
        s.textContent = ':root{--ga-sag:' + pay + 'px!important;--ga-sol:' + pay + 'px!important}';
      }, pay);
      await uyu(700);
      const O = await p.evaluate(yol => {
        const r = e => {
            const c = document.createRange();
            c.selectNodeContents(e);
            return c.getBoundingClientRect();
          },
          biner = (a, b) =>
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
          L = [...document.querySelectorAll(yol)];
        // uzun süre, uzunluk ve ertesi güne düşen varış
        L.forEach((s, i) => {
          s.querySelector('.yt-sec-ust > b').textContent = ['10 sa 45 dk', '5 sa 20 dk'][i];
          s.querySelector('.yt-sec-ust > span').textContent = ['815 km', '390 km'][i];
          s.querySelector('small').lastChild.textContent = 'yarın 01.37';
        });
        return {
          boy: L.map(s => Math.round(s.getBoundingClientRect().height)),
          kotu: L.flatMap(s => {
            const P = [...s.querySelectorAll('.yt-sec-ust > *, .yt-sec-alt > .etiket:not([hidden])')].map(e => [e.textContent, r(e)]),
              im = ['onay imi', s.querySelector(':scope > .ik').getBoundingClientRect()],
              K = s.getBoundingClientRect(),
              B = [];
            P.concat([im]).forEach((a, j, T) => {
              if (a[1].right > K.right + 1 || a[1].left < K.left - 1) B.push(a[0] + ' satırdan taşıyor');
              T.slice(j + 1).forEach(b => biner(a[1], b[1]) && B.push(a[0] + ' ile ' + b[0] + ' üst üste'));
            });
            return B;
          }),
          // seçilen yolun uçları, parçaların örtmediği haritada mı
          yol: (() => {
            const u = document.getElementById('ytUst').getBoundingClientRect(),
              a = document.getElementById('ytAlt').getBoundingClientRect(),
              m = document.getElementById('map').getBoundingClientRect(),
              yan = a.top <= m.top + 1,
              B = [...document.querySelectorAll('.yt-balon')].map(e => e.getBoundingClientRect()),
              P = [...document.querySelectorAll('.yt-pin')].map(e => e.getBoundingClientRect());
            return B.map((b, i) => ({
              x: Math.round(b.left + b.width / 2),
              y: Math.round(b.top + b.height / 2),
              gorunur: b.top >= u.bottom - 1 && b.left >= m.left && (yan ? b.right <= a.left + 1 : b.bottom <= a.top + 1),
              biner: P.concat(B.slice(i + 1)).some(c => biner(b, c))
            }));
          })()
        };
      }, H.yol);
      const ne = en + '×' + boy + (durakli ? ' (duraklı)' : '') + ': ';
      dogrula(
        O.boy.every(x => x === 60),
        ne + 'satırların boyu ' + O.boy
      );
      dogrula(!O.kotu.length, ne + O.kotu.join('; '));
      // duraklı iki yolun çoğu ortaktır: ikincinin süresine yer kalmayabilir (510 ytSureYeri)
      dogrula(
        (O.yol.length === 2 || (durakli && O.yol.length === 1)) && O.yol.every(x => x.gorunur),
        ne + 'süreler görünen haritada olmalı: ' + JSON.stringify(O.yol)
      );
      dogrula(!O.yol.some(x => x.biner), ne + 'süre iğneye ya da öbür süreye binmemeli: ' + JSON.stringify(O.yol));
    }
    hatasiz(A);
  },
  'dar ve yatay ekranda satırlar 60 px kalır, yazılar üst üste binmez; telefon döndürülünce yollar yine görünür'
);

await bolum(
  'yolsuz',
  async kur => {
    const d = await kur(),
      A = await d.ac('yuruten'),
      p = A.page,
      ag = d.sunucu.dis.ayar.osrm;
    // bağlantı yok: yazılır, bağlantı gelince yol kendiliğinden bulunur (varış önceden seçilmişti)
    await hizliKonvoyAc(A, { varis: 'Tepeören' });
    await A.context.setOffline(true);
    await p.click(H.cikis); // bulunulan yerden yeniden hesaplar
    await p.waitForFunction(s => /Bağlantı yok/.test(document.querySelector(s).textContent), H.ozet, { timeout: 20000 });
    dogrula((await p.textContent(H.basla)).trim() === 'Yola çık', 'yol yokken de çıkılabilmeli');
    dogrula(await p.locator(H.kaydet).isDisabled(), 'yol yokken kaydedilecek yol yoktur');
    await A.context.setOffline(false);
    await p.waitForSelector(H.yol, { timeout: 20000 });
    // yol servisi susuyor: yine çıkılır. Güzergahın uzunluğu, yol gelene dek kuş uçuşu yazılmaz; deneme bitince yazılır
    d.sunucu.dis.ayar.osrm = 'kes';
    await p.click(H.cikis);
    await p.waitForFunction(s => /Yol hesaplanamadı/.test(document.querySelector(s).textContent), H.ozet, { timeout: 30000 });
    await yolaCik(A);
    dogrula((await A.depoOku('it_takip')) === 1, 'takip başlamalı');
    await p.waitForFunction(() => /\d km/.test(document.getElementById('neKm').textContent), null, { timeout: 20000 });
    dogrula(!(await kayit(A)).gy, 'seçilen yol yokken taslak yazılmamalı');
    // servis gelince güzergahın yolu kendiliğinden çizilir
    d.sunucu.dis.ayar.osrm = ag;
    await A.context.setOffline(true);
    await A.context.setOffline(false);
    await yoldaBekle(A, OTO_ENLEM, 'servis gelince yol çizilmeli', [34.2, 33.9, 33.6]);
    hatasiz(A);
  },
  'bağlantı yokken ve yol servisi susunca yola yine çıkılır; yol sonra kendiliğinden çizilir'
);

await bolum(
  'gercek',
  async kur => {
    const d = await kur(),
      guv = { guvenliMod: true, yer: 'gercek' };
    // eski yolun otoyoldan 12 km ayrıldığı yerde kar, otoyolda açık hava
    d.sunucu.dis.havaNokta.push([40.05, 28.38, { kod: 73, sicaklik: -2, kar: 1 }], [40.04, 28.23, {}], [40.2, 28.37, {}]);
    const A = await d.ac('yuruten', { ...guv, konum: [39.6484, 27.8826] }),
      L = await hizliKonvoyAc(A, { varis: 'Bursa' });
    dogrula(
      L.length > 1 && L.some(x => /Otoyoldan \(O-5\)/.test(x)) && L.some(x => /Otoyolsuz/.test(x)),
      'gerçek ağda iki yol: ' + L.join(' ‖ ')
    );
    // durak: satırında aynı şey yazan ikinci yol seçenek değildir
    await A.page.evaluate(() => ytDurakEkle({ ad: 'Susurluk', ll: [39.9136, 28.1577] }));
    await hizliYollar(A);
    const D = await A.page.$$eval(H.yol, L => L.map(e => e.querySelector('.satir-alt').textContent));
    dogrula(D.length > 1 && new Set(D).size === D.length, 'duraklı yolda her seçeneğin adı ayrı olmalı: ' + D.join(' ‖ '));
    await A.page.click(H.durakSil);
    await hizliYollar(A);
    await yolSec(A, 'Otoyolsuz');
    const kar = p => p.locator(H.yol + ' .etiket:visible').allTextContents();
    await A.page.waitForSelector(H.secili + ' .etiket:not([hidden])', { timeout: 20000 });
    dogrula((await kar(A.page)).join() === 'Kar riski', 'kar riski yalnız eski yolda yazmalı: ' + (await kar(A.page)));
    const sec = kmOku(/([\d.,]+) km/.exec(await seciliYol(A))[1]),
      ayni = (t, ne) =>
        bekle(async () => Math.abs((await boyKm(t)) - sec) < 1, { zamanAsimi: 40000, aciklama: ne }).catch(async e => {
          throw new Error(e.message + ': ' + (await boyKm(t)).toFixed(1) + ' km, seçilen ' + sec);
        });
    await yolaCik(A);
    await ayni(A, 'seçilen yoldan çıkılmalı');
    await yoldaRisk(A);
    // bacakları silinen telefon yolu taslaktan kendisi hesaplar
    await A.page.evaluate(() => {
      for (const k of Object.keys(localStorage)) if (/^it_rb/.test(k)) localStorage.removeItem(k);
    });
    await A.yenile();
    await ayni(A, 'yeniden hesaplanan yol seçilendir');
    const Z = await komutan(d, guv);
    await Z.page.waitForFunction(() => document.body.classList.contains('komutan'), null, { timeout: 30000 });
    await ayni(Z, 'komutanın telefonunda da seçilen yol');
    dogrula(!d.istek.length, 'güvenli modda yol servisine istek gitmemeli: ' + JSON.stringify(d.istek).slice(0, 200));
    hatasiz(A);
    hatasiz(Z);
  },
  'güvenli modda, telefondaki gerçek yol ağıyla: seçilen yol yeniden hesaplanınca da, komutanın telefonunda da aynıdır'
);

await tarayici.close();
console.log((process.exitCode ? '✗ ' : '✓ ') + 'secilen-yol: ' + sonuclar.length + ' bölüm geçti: ' + sonuclar.join(', '));
