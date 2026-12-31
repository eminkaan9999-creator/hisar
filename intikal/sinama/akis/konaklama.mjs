// sinama/akis/konaklama.mjs — "Mola ver" penceresi ve konaklamalı mola (v259; 252 cekirdek-konaklama):
//   soz      sesli komut ve asistana yazılan sözler: konaklama, kalkış saati, bitiş; soru ve olumsuz söz komut sayılmaz
//   pencere  Mola / Konaklama seçimi ve varsayılan kalkış; pencereyi kapatınca bir şey yazılmaz; süren mola konaklamaya döner, kalkış saati
//            değişir, "Yola devam" bitirir
//   gece     akşam konaklama, yemeğe gidip dönüş (bitmez), telefon gece boyu kilitli, sabah kalkış: saatler günüyle, not ve rapor doğru;
//            komutanın telefonu haber alır, gece "Konum yok" demez, kalkış saati geçip yarım saat konum gelmezse der
//   gecikme  akşam kilitlenen telefonla sabah yola devam edilir (yazılan ve planlanan konaklamada): komutanın ekranında gece, varışa gecikme
//            diye eklenmez, "Konaklama" yazısı araç kalkınca gider; telefon öğlene dek kilitli kalsa da izleme sürer
//   kilitgece sürücünün telefonu yolda kilitlenmiş, gece geçirilmiş: konaklamayı yazan yok, komutanın telefonu onu arka plan izinden görür
//            (planlanan yerde ve plansız durulan yerde); geç kalkışta varış da gecikir, sürücünün kaydı gelince iki konaklama olmaz
//   izden    molaya hiç basılmamış, uygulama kapalıyken gecelenmiş: konaklama arka plan izinden yazılır, gece sürüş sayılmaz
//   planli   güzergahta "Konaklama" yeri seçilir: varış ertesi güne kayar, öbür telefonlara gider; oraya varıp duran konvoy konaklamaya geçer
//   plan     "Tümü" → "Konaklamalı mola" (v260): aramada çıkar; güzergahın noktası ya da aranan yer ve kalkış saati, değiştirme, kaldırma;
//            yolda mola penceresi, oradan önümüzdeki yerler; planlanan yerde durunca saatiyle başlar; biten intikalde ve yetkisizde
//   plansoz  sesli yardımcı: ileride kalınacak yer söylenince ("Ilıca'da konaklayacağız, sabah altı buçukta çıkacağız") gece planlanır
//   sozyol   yolda söylenenler: giderken "konaklayacağız" konaklamayı başlatmaz, planlı gecenin saati söylenir, "iki gece buradayız" günü sorar
//   ikitel   iki telefon aynı güzergaha gece planlar: açık pencere öbürünün değişikliğini gösterir, son seçilen geçerlidir, iki gece olmaz
//   donusgece gidişte planlanan gece dönüşe ve yeniden başlayan intikale kalmaz; varıştan sonra dönüş için planlanan durur
//   seyrek   20 saniyeden seyrek konum gelen telefonda da mola araç kalkınca biter
//   otopark  "Konaklama"ya otelin önünde basılıp araç 900 m ileriye park edilir: kalkış, sabah oradan kalkılan andır
//   bitis    bitişe 7 km kala konaklanır, kalkıştan önce yola çıkılıp bitişte durulur: konaklama biter, varış yazılır
//   aksam    gece yürüyüşünde verilen kısa mola, uygulama saatler sonra yolda açılınca konaklama olmaz
//   oneri    girilmemiş kalkışın varsayılanı; işaretli yerden 15 km önce yatılınca gece ikinci kez sayılmaz
//   uzat     akşam duraklaması olan yerde geceleme (telefon kilitli): kayıt bütün geceye uzar
//   izleyen  yürütenin varsayılan kalkışı izleyende değişmez; konumu gelmeyen konvoyun raporunda "durduruldu" yazmaz
//   cikista  çıkışta, yola çıkmadan verilen mola ve konaklama: notta kendi sözüyle, araç kalkınca nottan ve rapordan çıkar; akşam arabayla
//            yemeğe gidip dönmek hareket saati olmaz (arka plan izi)
//   ikigece  iki gece planlı güzergah: biri değişince öbürü durur; dönüş yönünde plan
//   dunku    önceki akşam denenip durdurulan mola ve konaklama ertesi günkü intikale karışmaz; hareketten sonra 900 m ötede verilen mola yazılır
// Sahte saatle çalışır (cekirdek-yardimci.mjs); yer adları uydurmadır. Koş: node sinama/akis/konaklama.mjs [--bolum=gece] [--ekran=klasör]
import fs from 'node:fs';
import path from 'node:path';
import {
  dunyaKur,
  tarayiciAc,
  hazirHesap,
  kurulumUret,
  intikalBaslat,
  intikalDurdur,
  panelAc,
  menuSec,
  satirCoz,
  pencereKapat,
  sarjdanCik,
  izlemeDurumu,
  bekle,
  dogrula,
  mesafe,
  KISILER
} from '../dunya.mjs';
import { saatliTelefon, surus, bekleyis, ilerlet, sayfaSaati, kayit, onayYanit, cizgi, yolNoktasi } from './cekirdek-yardimci.mjs';

const arg = ad => (process.argv.find(x => x.startsWith('--' + ad + '=')) || '').slice(ad.length + 3);
const SECILEN = arg('bolum').split(',').filter(Boolean),
  EKRAN = arg('ekran') && path.resolve(arg('ekran'));
if (EKRAN) fs.mkdirSync(EKRAN, { recursive: true });
/** Uydurma güzergah: batıya düz, noktalar arası ≈60 km */
const N = [
  ['YÇN', 'YBN', 'Kocapınar', '', 39.7, 34.5, 0],
  ['YKN-1', 'YKN-2', 'Dereköy', '', 39.7, 33.8, 0],
  ['YKN-2', 'YKN-1', 'Ilıca', '', 39.7, 33.1, 0],
  ['YBN', 'YÇN', 'Tepeören', '', 39.7, 32.4, 0]
];
// Kısa güzergah: 36 km
const NK = [
  ['YÇN', 'YBN', 'Kocapınar', '', 39.7, 34.5, 0],
  ['YKN-1', 'YKN-2', 'Dereköy', '', 39.7, 34.36, 0],
  ['YBN', 'YÇN', 'Tepeören', '', 39.7, 34.08, 0]
];
const C = cizgi(N),
  CK = cizgi(NK),
  AKSAM = Date.parse('2026-12-22T18:00:00+03:00'),
  SAAT = 3600e3;
const tarayici = await tarayiciAc();

async function kur(noktalar = N, n) {
  const kurulum = kurulumUret({ noktalar, iletisim: n }),
    dunya = await dunyaKur({ kurulum }),
    an0 = dunya.sunucu._an.bind(dunya.sunucu);
  // sunucunun saati öndeki telefonun sahte saatini izler (denemelerin günü bugünden önce de olabilir)
  let ileri = null;
  dunya.sunucu._an = () => an0() + (ileri || 0);
  const ilerlesin = f => (ileri = ileri === null ? f : Math.max(ileri, f)),
    saatEsle = async t => ilerlesin((await sayfaSaati(t)) - Date.now());
  const ac = async (ad, sec = {}) => {
    ilerlesin((sec.saat || AKSAM) - Date.now());
    const p = sec.profil || KISILER.kurucu,
      hesap = sec.hesap || hazirHesap(dunya.sunucu, kurulum, { profil: p, kurucu: !sec.profil });
    const t = await saatliTelefon(tarayici, dunya.sunucu, {
      url: dunya.url,
      ad,
      kurulum,
      kurulumYolu: 'yerel',
      konum: sec.konum === undefined ? [noktalar[0][4], noktalar[0][5]] : sec.konum,
      hesap,
      depo: { it_izle: 0, ...(sec.depo || {}) },
      saat: sec.saat || AKSAM
    });
    t.hesapKodu = hesap.c;
    t.hesap = hesap;
    await saatEsle(t);
    return t;
  };
  return { ...dunya, kurulum, ac, saatEsle };
}
const mola = async t => ((await kayit(t)).s.e || []).filter(e => e.t === 'mx');
/** Konvoya giden güzergah: 'Kocapınar Ilıca* Tepeören 06.30' (*: gece kalınacak yer, sonda planlanan kalkış) */
const planYazi = d => {
  const s = d.sunucu.satirlar(d.kanal, 'g')[0],
    o = (s && satirCoz(d.kurulum, s.veri)) || {};
  return (o.pts || []).map(p => p[2] + (+p[6] === 2 ? '*' : '')).join(' ') + ' ' + ((o.n || {}).ks || '-');
};
const planGitti = (d, b) => bekle(async () => planYazi(d) === b, { aciklama: 'konvoya giden güzergah ' + b + ' olmalı: ' + planYazi(d) });
const notMetni = t => t.page.evaluate(() => window.notMetni());
const bant = t => t.page.evaluate(() => ['ybKm', 'ybAd'].map(i => document.getElementById(i).textContent).join(' | '));
const yazi = (t, id) => t.page.evaluate(i => document.getElementById(i).innerText.trim(), id);
const cek = async (t, ad) => {
  if (!EKRAN) return;
  await new Promise(r => setTimeout(r, 400));
  await t.page.screenshot({ path: path.join(EKRAN, ad + '.png') });
};
/** Asistana yazar, geri sayımı bekler; son yanıtı döndürür */
const soyle = async (t, metin) => {
  await sarjdanCik(t);
  await t.page.evaluate(() => asPanelAc());
  await t.page.fill('#asGirdi', metin);
  const son = () =>
      t.page.evaluate(() => {
        const L = document.querySelectorAll('#asAkis .balon:not(.giden):not(.as-gecici) .as-metin');
        return L.length + '|' + (L.length ? L[L.length - 1].textContent : '');
      }),
    once = await son();
  await t.page.press('#asGirdi', 'Enter');
  let y = '';
  await bekle(
    async () => {
      await ilerlet(t, 2000);
      y = await son();
      return y !== once && !/Vazgeçmek için/.test(y);
    },
    { aciklama: '“' + metin + '” yanıtsız kaldı: ' + y }
  );
  return y.replace(/^\d+\|/, '');
};
const hatasiz = t => dogrula(!t.hatalar().length, t.ad + ' sayfa hatası: ' + t.hatalar().join(' | ').slice(0, 400));
const gizli = (t, g) =>
  t.page.evaluate(g => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (g ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, g);
/** Kilitli iPhone gibi: sayfa hiç yaşamaz. Yoksa saati saatlerce geride kalan sayfa arada akşamki yayınını yineler. Açarken: clock.resume */
const dondur = async t => {
  await ilerlet(t, 1000);
  await t.page.clock.pauseAt((await sayfaSaati(t)) + 1000);
};
const gunSaat = t =>
  new Date(t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Sahte saati verilen ana getirir (tek sıçrama; telefon o sırada uyuyor gibidir) */
const anaGit = async (t, an) => {
  const kal = an - (await sayfaSaati(t));
  if (kal > 0) await t.page.clock.fastForward(kal);
};

const an = s => Date.parse('2026-12-' + s + ':00+03:00');
// "Mola ver" penceresinden mola ya da konaklama (kalkış: penceredeki varsayılan)
async function molaPencere(t, tur) {
  await sarjdanCik(t);
  await panelAc(t); // yaprak küçük başlar (v261)
  await t.page.click('#bMolaVer');
  await t.page.waitForSelector('#ovMola.open');
  await t.page.click('#molaTur [data-tur="' + tur + '"]');
  await t.page.click('#molaBasla');
  await t.page.waitForSelector('#ovMola:not(.open)', { state: 'attached' });
}
const oku = t => t.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // uygulamaya dönülmüş gibi: güzergah sunucudan okunur
/** Alt paneldeki nokta listesinin satırları */
const noktalar = async t => {
  await panelAc(t);
  return t.page.$$eval('#noktaList .nk', L => L.map(x => x.innerText.replace(/\s+/g, ' ').trim()).join('|'));
};
/** "Tümü" → "Konaklamalı mola" penceresi */
const planAc = async t => {
  await sarjdanCik(t);
  await menuSec(t, 'bKonak');
  await t.page.waitForSelector('#ovKonak.open');
};
const planBas = async (t, is) => {
  await t.page.click('#ovKonak [data-is="' + is + '"]');
  await t.page.waitForSelector('#ovKonak:not(.open)', { state: 'attached' });
};
const planSec = (t, ad) => t.page.locator('#konListe .satir', { hasText: ad }).click();
const planAra = async (t, ad) => {
  await t.page.click('#konListe [data-is="ara"]');
  await t.page.waitForSelector('#ovAra.open');
  await t.page.fill('#mAra', ad);
  await t.page.locator('#mAraSon .satir', { hasText: ad }).first().click();
  await t.page.waitForSelector('#ovAra:not(.open)', { state: 'attached' });
};
/** Planda seçili yer ve kalkış saati: 'Ilıca 06:30' */
const planSecili = t =>
  t.page.evaluate(() =>
    document.querySelector('#ovKonak.open')
      ? [...document.querySelectorAll('#konListe [aria-checked="true"] .satir-ad')].map(x => x.textContent).join('|') +
        ' ' +
        (document.getElementById('konSaat') || {}).value
      : '(pencere kapalı)'
  );
const KUYUBASI = { ad: 'Kuyubaşı', il: 'Karasu', ilce: 'Merkez', tur: 'village', ll: [39.72, 33.45] };
const molaYaz = L => JSON.stringify(L.map(e => [gunSaat(e.ts), e.bit ? gunSaat(e.bit) : 'sürüyor', e.kon ? 'konaklama' : 'mola']));

async function bolum(ad, is, ozet) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const bas = Date.now();
  let d = null;
  try {
    await is(async (nk, n) => (d = await kur(nk, n)));
    console.log('✓ ' + ad + ': ' + ozet + ' (' + ((Date.now() - bas) / 1000).toFixed(1) + ' sn)');
  } catch (e) {
    console.log('BAŞARISIZ ' + ad + ': ' + (e && e.stack));
    process.exitCode = 1;
  } finally {
    for (const c of tarayici.contexts()) await c.close().catch(() => {});
    if (d) await d.kapat().catch(() => {});
  }
}

await bolum(
  'soz',
  async kur => {
    const d = await kur(),
      t = await d.ac('soz', { konum: null });
    // [söylendiği an, söz, beklenen tür, beklenen kalkış]; ? = komut sayılmaz (yapay zekâya gider)
    const L = [
      ['22T19:00', 'burada konaklayacağız', 'konakla', ''],
      ['22T19:00', 'geceyi burada geçireceğiz sabah altıda çıkacağız', 'konakla', '23T06:00'],
      ['22T19:00', 'burada geceliyoruz, sabah yedi buçukta hareket edeceğiz', 'konakla', '23T07:30'],
      ['22T19:00', 'bu akşam burada konaklayacağız, sabah altıda çıkacağız', 'konakla', '23T06:00'],
      ['22T19:00', 'bu gece burada konaklayacağız, yarın sekizde çıkacağız', 'konakla', '23T08:00'],
      ['22T19:00', 'burada konaklayacağız, yarın on birde çıkacağız', 'konakla', '23T11:00'],
      ['22T19:00', 'burada konaklıyoruz, sabah 06.00’da çıkacağız', 'konakla', '23T06:00'],
      ['22T19:00', 'burada konaklayacağız kalkış 07.15', 'konakla', '23T07:15'],
      ['22T19:00', 'burada konaklayacağız, sabah altı kırk beşte çıkacağız', 'konakla', '23T06:45'],
      ['22T19:00', 'burada konaklayacağız, akşam dokuzda çıkacağız', 'konakla', '22T21:00'],
      ['22T19:00', 'burada konaklayacağız, sabah yediye çeyrek kala çıkacağız', 'konakla', ''],
      ['22T19:00', 'iki gece buradayız', 'konakla', ''],
      ['22T19:00', 'iki gece burada konaklayacağız sabah yedide çıkacağız', 'konakla', '24T07:00'],
      ['22T19:00', 'sabah altı buçukta çıkacağız', 'kalkis', '23T06:30'],
      ['22T19:00', 'yarın sekizde yola çıkacağız', 'kalkis', '23T08:00'],
      ['22T19:00', 'kalkış 06:30', 'kalkis', '23T06:30'],
      ['22T19:00', 'kalkış saat on', 'kalkis', '23T10:00'], // v268'e kadar hata veriyor, asistan susuyordu
      ['22T19:00', 'akşam dokuzda çıkacağız', 'kalkis', '22T21:00'],
      ['23T01:30', 'sabah beşte hareket edeceğiz', 'kalkis', '23T05:00'],
      ['23T07:00', 'saat yedide yola çıkıyoruz', 'molaBit', ''],
      ['23T07:00', 'konaklama bitti', 'molaBit', ''],
      ['23T07:00', 'yola devam', 'molaBit', ''],
      ['23T07:00', 'mola bitti', 'molaBit', ''],
      ['22T19:00', '2 saat mola verdik, hareket ediyoruz', 'molaBit', ''],
      ['23T07:00', 'gece burada konakladık, yola devam ediyoruz', 'molaBit', ''],
      ['22T19:00', 'mola ver', 'molaVer', ''],
      ['23T07:00', 'on dakika sonra hareket ediyoruz', '?', ''],
      ['22T19:00', 'konaklamayacağız', '?', ''],
      ['22T19:00', 'burada konaklamıyoruz', '?', ''],
      ['22T19:00', 'gece burada kalmayacağız', '?', ''],
      ['22T19:00', 'nerede konaklayacağız', '?', ''],
      ['22T19:00', 'saat kaçta kalkacağız', '?', '']
    ];
    const olmadi = [];
    for (const [an, soz, tip, kalk] of L) {
      await t.page.clock.setSystemTime(Date.parse('2026-12-' + an + ':00+03:00'));
      const r = await t.page.evaluate(s => asistanAnla(s), soz),
        bek = kalk ? Date.parse('2026-12-' + kalk + ':00+03:00') : 0,
        komut = ['konakla', 'kalkis', 'molaBit', 'molaVer'].includes(r.tip) ? r.tip : '?';
      if (komut !== tip || (tip !== '?' && (r.kalk || 0) !== bek))
        olmadi.push('"' + soz + '" → ' + r.tip + (r.kalk ? ' ' + gunSaat(r.kalk) : '') + ' (beklenen ' + tip + ' ' + kalk + ')');
    }
    dogrula(!olmadi.length, 'yanlış anlaşılan sözler:\n  ' + olmadi.join('\n  '));
    /* Yer, saat ve gece sayısı (v260). G: geceye yer söylendi (konakla ya da planı olan sonraya); K: konakla; S: sonraya; O: olmaz;
       -: konaklama sözü değil. Yanında yalnız yazılanlara bakılır: yer, kalk, burada, gece, ne ('koru': plan duruyor, 'konak': kalkacak) */
    const OGLE = '22T14:00',
      GECE = '22T19:00',
      Y = [
        // hangi saat kalkıştır, hangisi varış
        [GECE, 'burada konaklayacağız, sabah altıda kalkıp yedide çıkacağız', 'K', { kalk: '23T07:00' }],
        [GECE, 'burada konaklayacağız, sabah yedide kahvaltı sekizde çıkış', 'K', { kalk: '23T08:00' }],
        [GECE, 'akşam dokuzda burada konaklamaya geçtik', 'K', { kalk: '' }],
        [OGLE, 'akşam sekizde Ilgaz’da konaklayacağız', 'G', { yer: 'Ilgaz', kalk: '' }],
        [OGLE, 'akşam sekizde Ilgaz’a varıp konaklayacağız, sabah altıda çıkacağız', 'G', { yer: 'Ilgaz', kalk: '23T06:00' }],
        [OGLE, 'sabah altıda çıkıp akşam Ilgaz’da konaklayacağız', 'G', { yer: 'Ilgaz', kalk: '' }],
        [OGLE, 'Ilgaz’da konaklayıp sabah altıda çıkacağız', 'G', { yer: 'Ilgaz', kalk: '23T06:00' }],
        [GECE, 'iki gece buradayız', 'K', { burada: true, gece: 2, kalk: '' }],
        [GECE, 'iki gece burada konaklayacağız sabah yedide çıkacağız', 'K', { burada: true, gece: 2, kalk: '24T07:00' }],
        [OGLE, 'iki gece Ilgaz’da konaklayacağız, sabah yedide çıkacağız', 'G', { yer: 'Ilgaz', gece: 2, kalk: '24T07:00' }],
        // yer: ilçe, il, otel ve misafirhane, dağ, noktanın numarası; araya giren sözler ad değildir
        [OGLE, 'bu akşam otelde kalacağız', 'G', { yer: 'otel' }],
        [OGLE, 'yarın gece misafirhanede kalacağız', 'S', { yer: 'misafirhane' }],
        [OGLE, 'Kastamonu Öğretmenevi’nde konaklayacağız', 'G', { yer: 'Kastamonu' }],
        [OGLE, 'Ilgaz Dağı’nda konaklayacağız', 'G', { yer: 'Ilgaz Dağı' }],
        [OGLE, 'konaklamayı Ilgaz’da yapacağız', 'G', { yer: 'Ilgaz' }],
        [OGLE, 'konaklama yeri Ilgaz olsun', 'G', { yer: 'Ilgaz' }],
        [OGLE, 'konaklama yerimiz Ilgaz', 'G', { yer: 'Ilgaz' }],
        [OGLE, 'Ilgaz’a konaklama ekle', 'G', { yer: 'Ilgaz' }],
        [OGLE, 'Ilgaz’da bir otelde konaklayacağız', 'G', { yer: 'Ilgaz' }],
        [OGLE, 'Ilgaz’da yemek yiyip konaklayacağız', 'G', { yer: 'Ilgaz' }],
        [OGLE, 'Ilgaz’a gidip orada konaklayacağız', 'G', { yer: 'Ilgaz' }],
        [OGLE, 'kalacağız bu gece Ilgaz’da', 'G', { yer: 'Ilgaz' }],
        [OGLE, 'bu gece Ilgaz’da kalmamız gerekiyor', 'G', { yer: 'Ilgaz' }],
        [OGLE, 'burada değil Ilgaz’da konaklayacağız', 'G', { yer: 'Ilgaz', burada: false }],
        [OGLE, 'ılgazda konaklayacağız', 'G', { yer: 'ılgaz' }],
        [OGLE, 'Ilıca’da yatacağız', 'G', { yer: 'Ilıca' }],
        [OGLE, 'üçüncü kontrol noktasında konaklayacağız', 'G', { yer: 'YKN-3' }],
        [OGLE, '2 numaralı noktada konaklayacağız', 'G', { yer: 'YKN-2' }],
        [OGLE, 'konaklayacağız, sabah altıda Ilgaz’a hareket edeceğiz', 'K', { yer: '', kalk: '23T06:00' }],
        [OGLE, 'Kastamonu’ya giderken konaklayacağız', 'K', { yer: '' }],
        [OGLE, 'konaklama yeri belirle', 'S', { yer: '' }],
        // konaklama değil
        [OGLE, 'akşam trafikte kalacağız', '-', {}],
        [OGLE, 'geceyi yolda geçireceğiz', '-', {}],
        [OGLE, 'Ilıca’da kalacak yer yok', '-', {}],
        [OGLE, 'bir araç Ilıca’da kalacak', '-', {}],
        [OGLE, 'yarım saat Ilıca’da kalacağız', '-', {}],
        [OGLE, 'konaklama yerini göster', '-', {}],
        // vazgeçilen ve korunan plan
        [OGLE, 'konaklamayı iptal etmeyin', 'O', { ne: 'koru' }],
        [OGLE, 'konaklama planını silme', 'O', { ne: 'koru' }],
        [OGLE, 'konaklamaktan vazgeçmedik', 'O', { ne: 'koru' }],
        [OGLE, 'konaklamayı iptal et', 'O', { ne: 'konak', yer: '' }],
        [OGLE, 'konaklamaktan vazgeçtik', 'O', { ne: 'konak' }],
        [OGLE, 'Ilgaz’daki konaklamayı iptal et', 'O', { ne: 'konak', yer: 'Ilgaz' }],
        [OGLE, 'Ilıca’da kalmayacağız', 'O', { ne: 'konak', yer: 'Ilıca' }],
        [GECE, 'gece burada kalmayacağız', 'O', { ne: 'konak', burada: true }],
        [GECE, 'burada konaklayacağız, acele etmeyin', 'K', { burada: true }]
      ],
      ters = [];
    for (const [an, soz, tur, bek] of Y) {
      await t.page.clock.setSystemTime(Date.parse('2026-12-' + an + ':00+03:00'));
      const r = await t.page.evaluate(s => asistanAnla(s) || {}, soz),
        oldu = {
          G: r.tip === 'konakla' || (r.tip === 'sonraya' && r.kon),
          K: r.tip === 'konakla',
          S: r.tip === 'sonraya',
          O: r.tip === 'olmaz'
        },
        konak = ['konakla', 'sonraya', 'kalkis', 'olmaz', 'molaBit'].includes(r.tip),
        ayni = Object.entries(bek).every(([a, b]) =>
          a === 'kalk'
            ? (r.kalk || 0) === (b ? Date.parse('2026-12-' + b + ':00+03:00') : 0)
            : typeof b === 'boolean'
              ? !!r[a] === b
              : (r[a] || '') === b
        );
      if (!(tur === '-' ? !konak : oldu[tur]) || !ayni)
        ters.push('"' + soz + '" → ' + JSON.stringify(r) + ' (beklenen ' + tur + ' ' + JSON.stringify(bek) + ')');
    }
    dogrula(!ters.length, 'yeri, saati ya da kararı yanlış anlaşılan sözler:\n  ' + ters.join('\n  '));
    hatasiz(t);
  },
  'konaklama, kalkış ve bitiş sözleri; yer, saat ve gece sayısı; soru ve olumsuz söz komut değil'
);

await bolum(
  'pencere',
  async kur => {
    const d = await kur(),
      t = await d.ac('pencere');
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: 9000, hiz: 25, adimSn: 15 });
    await bekleyis(t, yolNoktasi(C, 9000).ll, { dk: 2 });
    await sarjdanCik(t);
    const onaySay = () => t.page.evaluate(() => document.querySelectorAll('#ovOnay.open').length),
      soluk = t => t.page.evaluate(() => +getComputedStyle(document.getElementById('molaKalkis')).opacity < 0.6);
    // kapatılan pencere bir şey yazmaz
    await t.page.click('#bMolaVer');
    await t.page.waitForSelector('#ovMola.open');
    dogrula((await yazi(t, 'molaBasla')) === 'Molayı başlat', 'pencere Mola seçili açılmalı: ' + (await yazi(t, 'molaBasla')));
    // molada kalkış saati sorulmaz: alanlar soluk durur (yerleri hep ayrılır, pencere boy değiştirmez: v264)
    dogrula((await soluk(t)) && (await t.page.isVisible('#molaKalkis')), 'molada kalkış alanları yerinde ve soluk olmalı');
    await pencereKapat(t, 'ovMola');
    dogrula(!(await mola(t)).length, 'pencere kapatılınca mola yazıldı');
    // Konaklama seçilince kalkış çıkar: yarın 08.00
    await t.page.click('#bMolaVer');
    await t.page.waitForSelector('#ovMola.open');
    await t.page.click('#molaTur [data-tur="kon"]');
    dogrula(!(await soluk(t)), 'Konaklama seçilince kalkış alanları soluk kalmamalı');
    const g = await t.page.evaluate(() => [
      document.getElementById('molaGun').selectedOptions[0].textContent,
      document.getElementById('molaSaat').value,
      document.getElementById('molaBasla').textContent
    ]);
    dogrula(JSON.stringify(g) === JSON.stringify(['Yarın', '08:00', 'Konaklamayı başlat']), 'varsayılan kalkış: ' + JSON.stringify(g));
    await cek(t, 'pencere');
    // olağan mola: ayrıca onay sorulmaz
    await t.page.click('#molaTur [data-tur="mola"]');
    await t.page.click('#molaBasla');
    await t.page.waitForSelector('#ovMola:not(.open)', { state: 'attached' });
    dogrula((await onaySay()) === 0, 'mola başlarken ikinci soru sorulmamalı');
    let m = (await mola(t))[0];
    dogrula(m && !m.kon && !m.bit, 'mola yazılmadı: ' + JSON.stringify(m));
    await ilerlet(t, 3000);
    dogrula(/^Molada \|/.test(await bant(t)), 'bant: ' + (await bant(t)));
    dogrula(/yemek ve ihtiyaç molası verilmiştir/.test(await notMetni(t)), 'notta mola yok');
    // süren mola konaklama olur
    dogrula((await yazi(t, 'bMolaVer')) === 'Konakla', 'molada ikinci düğme: ' + (await yazi(t, 'bMolaVer')));
    await t.page.click('#bMolaVer');
    await t.page.waitForSelector('#ovMola.open');
    dogrula(await t.page.isHidden('#molaTur'), 'süren molada tür yeniden sorulmamalı');
    await t.page.fill('#molaSaat', '07:15');
    await t.page.click('#molaBasla');
    await t.page.waitForSelector('#ovMola:not(.open)', { state: 'attached' });
    const L = await mola(t);
    m = L[0];
    dogrula(L.length === 1 && m.kon === 1 && gunSaat(m.kalk) === '23 Ara 07:15', 'mola konaklamaya dönmedi: ' + JSON.stringify(L));
    await ilerlet(t, 3000);
    dogrula(/^Konaklama \| Kalkış yarın 07\.15/.test(await bant(t)), 'bant: ' + (await bant(t)));
    let n = await notMetni(t);
    dogrula(
      /konaklama maksadıyla intikale ara verilmiştir\. 23 Aralık 2026 günü saat 07\.15’te intikale devam edilecektir\./.test(n) &&
        !/yemek ve ihtiyaç/.test(n),
      'not konaklamayı yazmalı:\n' + n
    );
    // kalkış saati değişir, izleyenlere haber gider
    dogrula((await yazi(t, 'bMolaVer')) === 'Kalkış saati', 'konaklamada ikinci düğme: ' + (await yazi(t, 'bMolaVer')));
    await t.page.click('#bMolaVer');
    await t.page.waitForSelector('#ovMola.open');
    await t.page.fill('#molaSaat', '06:30');
    await t.page.click('#molaBasla');
    await t.page.waitForSelector('#ovMola:not(.open)', { state: 'attached' });
    dogrula(gunSaat((await mola(t))[0].kalk) === '23 Ara 06:30', 'kalkış saati değişmedi');
    await bekle(() => d.sunucu.bildirimler.some(b => /kalkış saati değişti.*06\.30/.test(b.metin)), {
      aciklama: 'kalkış saati değişikliği bildirilmedi: ' + JSON.stringify(d.sunucu.bildirimler.map(b => b.metin))
    });
    dogrula(
      d.sunucu.bildirimler.some(b => /konaklıyor\. Kalkış .*07\.15/.test(b.metin)),
      'konaklama bildirilmedi: ' + JSON.stringify(d.sunucu.bildirimler.map(b => b.metin))
    );
    // sonraki konaklamada son kullanılan saat önerilir; "Yola devam" sorarak bitirir
    dogrula((await yazi(t, 'bNokta')) === 'Yola devam', 'ilk düğme: ' + (await yazi(t, 'bNokta')));
    await t.page.click('#bNokta');
    dogrula((await onayYanit(t, true)) === 'Konaklama bitişi', 'bitişte onay sorulmalı');
    m = (await mola(t))[0];
    dogrula(m.bit && (await yazi(t, 'bMolaVer')) === 'Mola ver', '"Yola devam" konaklamayı bitirmedi');
    n = await notMetni(t);
    dogrula(/konaklama sona ermiştir\. Saat \S+ intikale tekrar başlanmıştır\./.test(n), 'not bitişi yazmalı:\n' + n);
    dogrula(/alınmış olup intikale devam edilmektedir\./.test(n), 'kapanış cümlesi:\n' + n);
    hatasiz(t);
  },
  'Mola ve Konaklama seçimi, vazgeçme, molanın konaklamaya dönmesi, kalkış saati ve "Yola devam"'
);

await bolum(
  'planli',
  async kur => {
    const d = await kur(),
      t = await d.ac('planli', { saat: Date.parse('2026-12-22T14:00:00+03:00') }),
      varis = () => t.page.evaluate(() => eta(3)),
      konaklar = async () =>
        ((satirCoz(d.kurulum, (await d.sunucu.satirlar(d.kanal, 'g')[0]).veri) || {}).pts || []).map(p => p[6] || 0).join('');
    dogrula(/^22 Ara 1[67]/.test(gunSaat(await varis())), 'konaklamasız varış aynı gün: ' + gunSaat(await varis()));
    await menuSec(t, 'bDuzenle');
    await t.page.waitForSelector('#ovDz.open');
    const sec = await t.page.evaluate(() => [...document.getElementById('dzKonak').options].map(o => o.textContent));
    dogrula(sec.join('|') === 'Yok|YKN-1 Dereköy|YKN-2 Ilıca', 'yalnız ara noktalar seçilebilmeli: ' + sec.join('|'));
    await t.page.selectOption('#dzKonak', { label: 'YKN-2 Ilıca' });
    await t.page.click('#dzKaydet');
    await t.page.waitForSelector('#ovDz:not(.open)', { state: 'attached' });
    await bekle(async () => (await konaklar()) === '0020', { aciklama: 'konaklama yeri konvoya gitmedi: ' + (await konaklar()) });
    // 120 km sonra gece kalınır, ertesi sabah 08.00'de kalkılır, 60 km daha gidilir
    // 60 km, yolun kendi hızıyla (sahte yol servisi 16,7 m/sn, konvoy payı %10): 66 dk; hızlar gelene dek 45 dk
    await bekle(async () => /^23 Ara (08:[345]|09:[01])/.test(gunSaat(await varis())), {
      aciklama: 'varış ertesi sabaha kaymalı: ' + gunSaat(await varis())
    });
    const Z = await d.ac('izleyen', { profil: KISILER.bolukKomutani, konum: null, saat: await sayfaSaati(t) });
    await bekle(async () => (await Z.page.evaluate(() => gunAdi(eta(3)))) === 'yarın', {
      aciklama: 'öbür telefonda varış yarın olmalı: ' + gunSaat(await Z.page.evaluate(() => eta(3)))
    });
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: C.D[2], hiz: 24, adimSn: 60 });
    const yer = yolNoktasi(C, C.D[2]).ll;
    await bekleyis(t, yer, { dk: 3 });
    await sarjdanCik(t);
    // "Mola ver" burada Konaklama seçili açılır; basılmasa da duran konvoy konaklamaya geçer
    await t.page.click('#bMolaVer');
    await t.page.waitForSelector('#ovMola.open');
    dogrula((await yazi(t, 'molaBasla')) === 'Konaklamayı başlat', 'pencere Konaklama seçili açılmalı: ' + (await yazi(t, 'molaBasla')));
    await pencereKapat(t, 'ovMola');
    await bekleyis(t, yer, { dk: 16, adimSn: 60 });
    const L = await mola(t);
    dogrula(L.length === 1 && L[0].kon === 1 && !L[0].kalk && !L[0].bit, 'planlanan yerde konaklama yazılmadı: ' + JSON.stringify(L));
    dogrula(/^Konaklama \| Başlangıç /.test(await bant(t)), 'bant (kalkış saati uydurulmaz): ' + (await bant(t)));
    // kalan 60 km'nin süresi artık (sahte) yol servisinden gelir: saat değil, gecenin bir kez sayıldığı denetlenir
    dogrula(/^23 Ara 0[89]:/.test(gunSaat(await varis())), 'gece iki kez sayıldı: ' + gunSaat(await varis()));
    dogrula(/Ilıca.*konaklama maksadıyla intikale ara verilmiştir\./.test(await notMetni(t)), 'not:\n' + (await notMetni(t)));
    hatasiz(t);
    hatasiz(Z);
  },
  'güzergahta seçilen konaklama yeri: varış ertesi gün, konvoya gider, oraya varınca kendiliğinden başlar'
);

await bolum(
  'plan',
  async kur => {
    const d = await kur(),
      t = await d.ac('plan', { saat: Date.parse('2026-12-22T14:00:00+03:00') }),
      p = t.page,
      gitti = b => planGitti(d, b),
      varis = async (x, k) => gunSaat(await x.page.evaluate(k => eta(k), k)),
      liste = () => p.$$eval('#konListe .satir-ad', L => L.map(x => x.textContent).join('|')),
      secili = () => p.$$eval('#konListe [aria-checked="true"] .satir-ad', L => L.map(x => x.textContent).join('|')),
      ac = async () => {
        await menuSec(t, 'bKonak');
        await p.waitForSelector('#ovKonak.open');
      },
      kaydet = async is => {
        await p.click('#ovKonak [data-is="' + is + '"]');
        await p.waitForSelector('#ovKonak:not(.open)', { state: 'attached' });
      };
    // ana aramada bulunur, oradan açılır
    await p.click('#araAc');
    await p.fill('#mAra', 'konaklama');
    await p.locator('#mAraSon .satir', { hasText: 'Konaklamalı mola' }).click();
    await p.waitForSelector('#ovKonak.open');
    dogrula((await liste()) === 'Dereköy|Ilıca|Başka bir yer', 'yalnız ara noktalar: ' + (await liste()));
    dogrula((await p.isDisabled('#konKaydet')) && !(await p.isVisible('#konKaldir')), 'yer seçilmeden kaydedilmemeli');
    dogrula((await p.inputValue('#konSaat')) === '08:00', 'ilk kalkış 08.00 olmalı: ' + (await p.inputValue('#konSaat')));
    await cek(t, 'plan');
    await p.locator('#konListe .satir', { hasText: 'Ilıca' }).click();
    await p.fill('#konSaat', '06:30');
    await kaydet('kaydet');
    await gitti('Kocapınar Dereköy Ilıca* Tepeören 06.30');
    // 120 km sonra gece kalınır, 06.30'da kalkılır, 60 km daha
    dogrula(/^23 Ara 07:[1-3]/.test(await varis(t, 3)), 'varış kalkış saatinden hesaplanmalı: ' + (await varis(t, 3)));
    dogrula(/^1\d\d km · .+ · 1 gece$/.test(await yazi(t, 'agAlt')), 'ana satır: ' + (await yazi(t, 'agAlt')));
    // geç varan konvoyun kalkışı ertesi güne atılmaz
    const oneri = (await p.evaluate(L => L.map(v => konakOneri(v)), ['22T19:00', '23T04:00', '23T06:00'].map(an))).map(gunSaat).join('|');
    dogrula(oneri === '23 Ara 06:30|23 Ara 06:30|24 Ara 06:30', 'plandaki kalkış: ' + oneri);
    // yeniden açınca seçili gelir; aranan yer güzergaha eklenir, öbürünün yerine geçer
    d.sunucu.dis.yerler.push({ ad: 'Kuyubaşı', il: 'Karasu', ilce: 'Merkez', tur: 'village', ll: [39.72, 33.45] });
    const kuyubasi = async () => {
      await p.click('#konListe [data-is="ara"]');
      await p.waitForSelector('#ovAra.open');
      await p.fill('#mAra', 'Kuyubaşı');
      await p.locator('#mAraSon .satir', { hasText: 'Kuyubaşı' }).first().click();
      await p.waitForSelector('#ovAra:not(.open)', { state: 'attached' });
      dogrula((await secili()) === 'Kuyubaşı', 'aranan yer seçili gelmeli: ' + (await secili()));
    };
    await ac();
    dogrula((await secili()) === 'Ilıca' && (await p.inputValue('#konSaat')) === '06:30', 'plan seçili gelmeli: ' + (await secili()));
    await kuyubasi();
    await kaydet('kaydet');
    await gitti('Kocapınar Dereköy Kuyubaşı* Ilıca Tepeören 06.30');
    // öbür telefonda da varış ertesi gün
    const Z = await d.ac('öbür', { profil: KISILER.bolukKomutani, konum: null, saat: await sayfaSaati(t) });
    await bekle(async () => /^23 Ara 0[78]:/.test(await varis(Z, 4)), { aciklama: 'öbür telefonda varış: ' + (await varis(Z, 4)) });
    // yetkisi yalnız izlemek olan telefonda kutu yoktur
    // (ayar sunucudan gelir: yalnız telefona yazılırsa ilk yanıt onu siler)
    const ayar = { v: 1, gor: { bDuzenle: 'yetkili' } };
    d.sunucu.ayarYaz(d.kurulum.kimlik.kanal, ayar);
    const S = await d.ac('sürücü', { profil: KISILER.surucu, konum: null, depo: { it_ayar: ayar } });
    await S.page.click('#anaMenu');
    await S.page.waitForSelector('#cekmece.acik, #cekmece.open');
    dogrula(!(await S.page.isVisible('#bKonak')), 'güzergahı düzenleyemeyen telefonda kutu görünmemeli');
    await S.kapat();
    d.sunucu.ayarYaz(d.kurulum.kimlik.kanal, { gor: {} });
    // yalnız saat değişince eklenen yer durur; plan kalkınca güzergahtan da çıkar
    await ac();
    await p.fill('#konSaat', '06:45');
    await kaydet('kaydet');
    await gitti('Kocapınar Dereköy Kuyubaşı* Ilıca Tepeören 06.45');
    await ac();
    await kaydet('kaldir');
    await gitti('Kocapınar Dereköy Ilıca Tepeören -');
    dogrula(/^22 Ara 1[67]:/.test(await varis(t, 3)), 'konaklama kaldırılınca varış aynı gün: ' + (await varis(t, 3)));
    // yolda: kutu mola penceresini Konaklama seçili açar; oradan önümüzdeki yer seçilir
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: C.D[1] + 4000, hiz: 24, adimSn: 60 });
    await sarjdanCik(t);
    await menuSec(t, 'bKonak');
    await p.waitForSelector('#ovMola.open');
    dogrula((await yazi(t, 'molaBasla')) === 'Konaklamayı başlat', 'yolda Konaklama seçili açılmalı: ' + (await yazi(t, 'molaBasla')));
    await cek(t, 'plan-yolda-mola');
    await p.click('#molaPlan');
    await p.waitForSelector('#ovKonak.open');
    dogrula((await liste()) === 'Ilıca|Başka bir yer', 'geçilen nokta listelenmemeli: ' + (await liste()));
    await cek(t, 'plan-yolda');
    await kuyubasi();
    await p.fill('#konSaat', '07:15');
    await kaydet('kaydet');
    await gitti('Kocapınar Dereköy Kuyubaşı* Ilıca Tepeören 07.15');
    dogrula(!(await mola(t)).length, 'plan mola başlatmamalı: ' + molaYaz(await mola(t)));
    // planlanan yerde durulunca konaklama, planda girilen saatle başlar
    const C2 = cizgi([N[1], ['YKN-2', 'YKN-2', 'Kuyubaşı', '', 39.72, 33.45, 0]]);
    await surus(t, C2, { dan: 4000, a: C2.D[1], hiz: 24, adimSn: 60 });
    await bekleyis(t, [39.72, 33.45], { dk: 18, adimSn: 60 });
    const L = await mola(t);
    dogrula(L.length === 1 && L[0].kon === 1 && gunSaat(L[0].kalk) === '23 Ara 07:15', 'planlanan konaklama: ' + JSON.stringify(L));
    dogrula(/Konaklama \| Kalkış yarın 07\.15/.test(await bant(t)), 'bant: ' + (await bant(t)));
    await cek(t, 'plan-basladi');
    // dokunulmayan telefonun siyah ekranı: konaklarken hız yerine çizgi, "GPS sinyali yok" uyarısı durmaz
    const sarj = await p.evaluate(() =>
      ['sarjHiz', 'sarjNot'].map(i => (document.getElementById(i).offsetParent ? document.getElementById(i).textContent : '')).join('|')
    );
    dogrula(sarj === '|Ekran şarj için karartıldı.', 'konaklarken siyah ekran: ' + sarj);
    // ertesi güne kalan varışta gün başlıktadır: uzun yazı yanındaki hızın üstüne binmez
    const sarjVaris = await p.evaluate(() => document.getElementById('sarjVaris').parentNode.innerText.replace(/\s+/g, ' '));
    dogrula(/^Varış yarın \d\d\.\d\d$/.test(sarjVaris), 'siyah ekranda ertesi günkü varış: ' + sarjVaris);
    hatasiz(t);
    hatasiz(Z);
  },
  '"Tümü"nden gecenin planı: nokta, aranan yer, kalkış saati, kaldırma, yolda değiştirme; planlanan yerde saatiyle başlar'
);

await bolum(
  'plansoz',
  async kur => {
    const d = await kur(),
      t = await d.ac('plansoz', { saat: Date.parse('2026-12-22T14:00:00+03:00') }),
      p = t.page;
    let y = await soyle(t, 'gece nerede kalacağız');
    dogrula(y === 'Konaklama planlanmadı.', 'plan yokken: ' + y);
    y = await soyle(t, 'Ilıca’da konaklayacağız, sabah altı buçukta çıkacağız');
    dogrula(y === 'Konaklama planlandı: Ilıca, kalkış saat 06.30.', 'yola çıkmadan söylenen gece planlanmalı: ' + y);
    await planGitti(d, 'Kocapınar Dereköy Ilıca* Tepeören 06.30');
    y = await soyle(t, 'yarın Dereköy’de konaklayacağız');
    dogrula(/^Konaklama planlandı: Dereköy, kalkış saat 06\.30/.test(y), 'yer değişince saat durmalı: ' + y);
    await planGitti(d, 'Kocapınar Dereköy* Ilıca Tepeören 06.30');
    y = await soyle(t, 'gece nerede kalacağız');
    dogrula(y === 'Gece Dereköy noktasında konaklanacak, kalkış saat 06.30.', 'planlanan gece söylenmeli: ' + y);
    y = await soyle(t, 'bu gece Ilıca’da kalmayacağız');
    dogrula(/^Gece Dereköy noktasında konaklanacak; değiştirmedim\./.test(y), 'başka yerin planı kalkmamalı: ' + y);
    y = await soyle(t, 'konaklamayı iptal etmeyin');
    dogrula(y === 'Tamam, değiştirmiyorum.', '“iptal etmeyin” planı kaldırmamalı: ' + y);
    y = await soyle(t, 'konaklamayı kaldır');
    dogrula(y === 'Konaklama planı kaldırıldı.', 'söylenince plan kalkmalı: ' + y);
    await planGitti(d, 'Kocapınar Dereköy Ilıca Tepeören -');
    y = await soyle(t, 'gece birinci noktada kalacağız, sabah altı buçukta çıkacağız');
    dogrula(/^Konaklama planlandı: Dereköy, kalkış saat 06\.30/.test(y), 'sırasıyla söylenen nokta: ' + y);
    await planGitti(d, 'Kocapınar Dereköy* Ilıca Tepeören 06.30');
    y = await soyle(t, 'Tepeören’de konaklayacağız');
    dogrula(/varış noktası/.test(y), 'varış noktasında konaklama planlanmaz: ' + y);
    y = await soyle(t, 'burada konaklayacağız');
    dogrula(/takibinin açık olması/.test(y), 'yola çıkmadan "burada" konaklama başlamaz: ' + y);
    // güzergahta olmayan ilçe: pencerede seçili gelir, kaydedilince güzergaha eklenir
    y = await soyle(t, 'Keskin’de konaklayacağız');
    await p.waitForSelector('#ovKonak.open');
    const sec = await p.$$eval('#konListe [aria-checked="true"]', L => L.map(x => x.innerText.replace(/\s+/g, ' ').trim()).join('|'));
    dogrula(sec === 'Keskin Güzergaha eklenecek' && (await p.inputValue('#konSaat')) === '06:30', 'söylenen ilçe seçili gelmeli: ' + sec);
    await p.click('#konKaydet');
    await planGitti(d, 'Kocapınar Dereköy Keskin* Ilıca Tepeören 06.30');
    // yolda, 45 km ilerideki yer: konaklama şimdi başlamaz, planlanır; eklenen ilçe güzergahtan çıkar
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: C.D[2] - 45000, hiz: 24, adimSn: 60 });
    y = await soyle(t, 'Ilıca’da konaklayacağız, sabah yedide çıkacağız');
    dogrula(/^Konaklama planlandı: Ilıca, kalkış saat 07\.00/.test(y), 'yolda söylenen ilerideki yer: ' + y);
    dogrula(!(await mola(t)).length, 'ilerideki yer için konaklama şimdi başlamamalı: ' + molaYaz(await mola(t)));
    await planGitti(d, 'Kocapınar Dereköy Ilıca* Tepeören 07.00');
    hatasiz(t);
  },
  'sesli yardımcı: ileride kalınacak yer söylenince gece planlanır, konaklama hemen başlamaz'
);

await bolum(
  'ikigece',
  async kur => {
    // iki gece planlanmış güzergah: birinin saati, yeri değişince ya da biri kalkınca öbürü durur (yalnız sıradaki değişir)
    const d = await kur(
        N.map((p, i) => [...p.slice(0, 6), i === 1 || i === 2 ? 2 : 0]),
        { ks: '06.30' }
      ),
      t = await d.ac('ikigece', { saat: Date.parse('2026-12-22T14:00:00+03:00') }),
      p = t.page,
      satirlar = () => p.$$eval('#konListe .satir', L => L.map(x => x.innerText.replace(/\s+/g, ' ').trim()).join('|')),
      ac = async () => {
        await sarjdanCik(t);
        await menuSec(t, 'bKonak');
        await p.waitForSelector('#ovKonak.open');
      },
      bas = async is => {
        await p.click('#ovKonak [data-is="' + is + '"]');
        await p.waitForSelector('#ovKonak:not(.open)', { state: 'attached' });
      };
    dogrula(/ · 2 gece$/.test(await yazi(t, 'agAlt')), 'ana satır iki geceyi yazmalı: ' + (await yazi(t, 'agAlt')));
    const v = gunSaat(await p.evaluate(() => eta(3)));
    dogrula(/^24 Ara 07:/.test(v), 'varışa iki gece girmeli: ' + v);
    await ac();
    dogrula(
      /^Dereköy YKN-1[^|]*(?<!konaklama)\|Ilıca YKN-2[^|]* konaklama\|/.test(await satirlar()),
      'ikinci gece satırında yazmalı: ' + (await satirlar())
    );
    await p.fill('#konSaat', '07:00');
    await bas('kaydet');
    await planGitti(d, 'Kocapınar Dereköy* Ilıca* Tepeören 07.00');
    let y = await soyle(t, 'Ilıca’da konaklayacağız, sabah yedi buçukta çıkacağız');
    dogrula(y === 'Konaklama planlandı: Ilıca, kalkış saat 07.30.', 'planlı gecenin saati söylenince: ' + y);
    await planGitti(d, 'Kocapınar Dereköy* Ilıca* Tepeören 07.30');
    y = await soyle(t, 'Ilıca’da kalmayacağız');
    dogrula(y === 'Konaklama planı kaldırıldı.', 'adı söylenen gece kalkmalı: ' + y);
    await planGitti(d, 'Kocapınar Dereköy* Ilıca Tepeören 07.30');
    // dönüşte noktalar tersinden sayılır; eklenen yer dönüş yolundaki sırasına girer, plan kalkınca çıkar
    d.sunucu.dis.yerler.push({ ad: 'Kuyubaşı', il: 'Karasu', ilce: 'Merkez', tur: 'village', ll: [39.72, 33.45] });
    await p.evaluate(() => document.getElementById('yD').click());
    await bekle(() => p.evaluate(() => document.getElementById('yD').classList.contains('on')), { aciklama: 'dönüş yönü açılmadı' });
    await ac();
    dogrula(/^Ilıca YKN-\d[^|]*\|Dereköy YKN-\d/.test(await satirlar()), 'dönüşte sıra tersine: ' + (await satirlar()));
    await p.click('#konListe [data-is="ara"]');
    await p.waitForSelector('#ovAra.open');
    await p.fill('#mAra', 'Kuyubaşı');
    await p.locator('#mAraSon .satir', { hasText: 'Kuyubaşı' }).first().click();
    await p.waitForSelector('#ovAra:not(.open)', { state: 'attached' });
    await bas('kaydet');
    await planGitti(d, 'Kocapınar Dereköy Kuyubaşı* Ilıca Tepeören 07.30');
    await ac();
    dogrula(/^Ilıca [^|]*\|Kuyubaşı [^|]*\|Dereköy /.test(await satirlar()), 'dönüşte eklenen yerin sırası: ' + (await satirlar()));
    await bas('kaldir');
    await planGitti(d, 'Kocapınar Dereköy Ilıca Tepeören -');
    hatasiz(t);
  },
  'iki gece planlı güzergah: biri değişince öbürü durur; dönüş yönünde plan'
);

await bolum(
  'sozyol',
  async kur => {
    const d = await kur(
        N.map((p, i) => [...p.slice(0, 6), i === 2 ? 2 : 0]),
        { ks: '06.30' }
      ),
      t = await d.ac('sozyol'),
      p = t.page,
      kapat = async () => {
        await pencereKapat(t, 'ovKonak');
        dogrula(!(await mola(t)).length, 'giderken söylenen konaklama şimdi başlamamalı: ' + molaYaz(await mola(t)));
      };
    d.sunucu.dis.yerler.push(KUYUBASI);
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: 20000, hiz: 24, adimSn: 30 });
    let y = await soyle(t, 'sabah beşte çıkacağız');
    dogrula(y === 'Konaklama planlandı: Ilıca, kalkış saat 05.00.', 'yolda söylenen kalkış planlı gecenindir: ' + y);
    await planGitti(d, 'Kocapınar Dereköy Ilıca* Tepeören 05.00');
    // araç gidiyor, yer söylenmedi: gece kalınacak yer sorulur
    await surus(t, C, { dan: 20000, a: 30000, hiz: 24, adimSn: 5, kadar: m => m >= 24000 }); // son konumda da 24 m/sn
    y = await soyle(t, 'konaklayacağız');
    dogrula(y === 'Gece kalınacak yeri seçin.' && (await planSecili(t)) === 'Ilıca 05:00', 'giderken: ' + y + ' ' + (await planSecili(t)));
    await kapat();
    // güzergahta olmayan köy aranıp seçili gelir
    y = await soyle(t, 'Kuyubaşı köyünde konaklayacağız');
    dogrula(
      y === 'Yeri ve kalkış saatini kontrol edip kaydedin.' && (await planSecili(t)) === 'Kuyubaşı 05:00',
      'söylenen köy: ' + y + ' ' + (await planSecili(t))
    );
    await kapat();
    // yol kenarında duruldu: gün ve saat pencerede seçilir
    const yer = yolNoktasi(C, 24000).ll;
    await bekleyis(t, yer, { dk: 2 });
    y = await soyle(t, 'iki gece buradayız');
    await p.waitForSelector('#ovMola.open');
    const g = await p.evaluate(() =>
      [document.getElementById('molaGun').selectedIndex, document.getElementById('molaSaat').value].join(' ')
    );
    dogrula(y === 'Kalkış gününü ve saatini kontrol edip kaydedin.' && g === '2 05:00', 'iki gece: ' + y + ' ' + g);
    await p.click('#molaBasla');
    await p.waitForSelector('#ovMola:not(.open)', { state: 'attached' });
    const L = await mola(t);
    dogrula(L.length === 1 && L[0].kon === 1 && gunSaat(L[0].kalk) === '24 Ara 05:00', 'iki gecelik konaklama: ' + JSON.stringify(L));
    y = await soyle(t, 'konaklamayı iptal et');
    dogrula(y === 'Konaklama sürüyor. Bitirmek için “yola devam” deyin.', 'süren konaklama: ' + y);
    y = await soyle(t, 'konaklamayı bitirmeyin');
    dogrula(!(await mola(t))[0].bit, '“bitirmeyin” konaklamayı bitirmemeli: ' + y);
    hatasiz(t);
  },
  'yolda söylenen gece: giderken başlamaz, planlı gecenin saati değişir, köy aranır, "iki gece" günü sorar'
);

await bolum(
  'ikitel',
  async kur => {
    const d = await kur(),
      saat = Date.parse('2026-12-22T14:00:00+03:00'),
      A = await d.ac('birinci', { saat }),
      B = await d.ac('ikinci', { profil: KISILER.bolukKomutani, konum: null, saat });
    d.sunucu.dis.yerler.push(KUYUBASI);
    // A'nın penceresi açıkken B plan yapar: dokunulmamış pencereye B'nin yeri ve saati gelir
    await planAc(A);
    dogrula((await planSecili(A)) === ' 08:00', 'plan yokken: ' + (await planSecili(A)));
    await planAc(B);
    await planSec(B, 'Dereköy');
    await B.page.fill('#konSaat', '05:30');
    await planBas(B, 'kaydet');
    await planGitti(d, 'Kocapınar Dereköy* Ilıca Tepeören 05.30');
    await oku(A);
    await bekle(async () => (await planSecili(A)) === 'Dereköy 05:30', { aciklama: 'öbür telefonun planı: ' + (await planSecili(A)) });
    // A başka yer seçti, bu arada B güzergaha yeni bir yer ekleyip geceyi oraya aldı: A'nın seçimi doğru noktaya yazılır, tek gece kalır
    await planSec(A, 'Ilıca');
    await planAc(B);
    await planAra(B, 'Kuyubaşı');
    await planBas(B, 'kaydet');
    await planGitti(d, 'Kocapınar Dereköy Kuyubaşı* Ilıca Tepeören 05.30');
    await planBas(A, 'kaydet');
    await planGitti(d, 'Kocapınar Dereköy Ilıca* Tepeören 05.30');
    // yalnız kalkış saati değişir: öbür telefonun açık ekranında da değişir
    await oku(B);
    await bekle(async () => /Ilıca [^|]*Konaklama · kalkış 05\.30/.test(await noktalar(B)), {
      aciklama: 'B listesi: ' + (await noktalar(B))
    });
    await planAc(A);
    await A.page.fill('#konSaat', '10:00');
    await planBas(A, 'kaydet');
    await planGitti(d, 'Kocapınar Dereköy Ilıca* Tepeören 10.00');
    await oku(B);
    await bekle(async () => /Ilıca [^|]*Konaklama · kalkış 10\.00/.test(await noktalar(B)), {
      aciklama: 'B listesi: ' + (await noktalar(B))
    });
    // düzenleyicide "Yok": gece ve kalkış saati kalkar
    await menuSec(A, 'bDuzenle');
    await A.page.waitForSelector('#ovDz.open');
    dogrula((await A.page.$eval('#dzKonak', e => e.selectedOptions[0].textContent)).includes('Ilıca'), 'düzenleyicide gece seçili gelmeli');
    await A.page.selectOption('#dzKonak', '0');
    await A.page.click('#dzKaydet');
    await planGitti(d, 'Kocapınar Dereköy Ilıca Tepeören -');
    hatasiz(A);
    hatasiz(B);
  },
  'iki telefonda gece planı: açık pencere yenilenir, son seçilen yer geçerlidir, saat öbür ekranda da değişir'
);

await bolum(
  'donusgece',
  async kur => {
    const NG = NK.map((p, i) => [...p.slice(0, 6), i === 1 ? 2 : 0]),
      bitis = [NK[2][4], NK[2][5]],
      alt = x => yazi(x, 'agAlt');
    let d = await kur(NG, { ks: '06.30' });
    const t = await d.ac('donusgece', { saat: an('22T09:00') });
    dogrula(/ · 1 gece$/.test(await alt(t)), 'gidişte gece planlı: ' + (await alt(t)));
    // geceye kalınmadan varılır; "Dönüşü başlat" dönüşe gece taşımaz
    await intikalBaslat(t);
    await surus(t, CK, { dan: 0, a: CK.top, hiz: 24, adimSn: 30 });
    await bekleyis(t, bitis, { dk: 12, adimSn: 60 });
    const S = (await kayit(t)).s;
    dogrula(
      S.e.some(e => e.t === 'var'),
      'varış yazılmalı: ' + JSON.stringify(S.e)
    );
    await sarjdanCik(t);
    if ((await t.depoOku('it_takip')) === 1) await intikalDurdur(t);
    await t.page.evaluate(() => yolaCik());
    await t.page.click('#ovYolaCik [data-satir="donus"]');
    await planGitti(d, 'Kocapınar Dereköy Tepeören -');
    dogrula((await kayit(t)).yon === 'D' && !/gece/.test(await alt(t)), 'dönüşte gece yazmamalı: ' + (await alt(t)));
    hatasiz(t);
    await d.kapat();
    // varıştan sonra dönüş yönü açılıp gece planlandı: dönüş başlayınca durur
    d = await kur(NG, { ks: '06.30' });
    const sec = { saat: (await sayfaSaati(t)) + SAAT, konum: bitis, depo: { it_s_G: S } },
      Y = await d.ac('donusplan', sec);
    await menuSec(Y, 'bYonDegis');
    await bekle(async () => !/gece/.test(await alt(Y)), { aciklama: 'gidişin gecesi dönüşte görünmemeli: ' + (await alt(Y)) });
    await planAc(Y);
    await planSec(Y, 'Dereköy');
    await Y.page.fill('#konSaat', '05:00');
    await planBas(Y, 'kaydet');
    await planGitti(d, 'Kocapınar Dereköy* Tepeören 05.00');
    dogrula(/ · 1 gece$/.test(await alt(Y)), 'dönüşün gecesi: ' + (await alt(Y)));
    await intikalBaslat(Y);
    await bekleyis(Y, bitis, { dk: 1 });
    await planGitti(d, 'Kocapınar Dereköy* Tepeören 05.00');
    dogrula(/gece/.test(await alt(Y)) || /Konaklama/.test(await noktalar(Y)), 'dönüşün gecesi yola çıkınca durmalı: ' + (await alt(Y)));
    hatasiz(Y);
    await d.kapat();
    // aynı yönde yeniden başlayan intikal
    d = await kur(NG, { ks: '06.30' });
    const Z = await d.ac('yeniden', { ...sec, konum: [NK[0][4], NK[0][5]] });
    await Z.page.evaluate(() => intikalYeniden());
    await planGitti(d, 'Kocapınar Dereköy Tepeören -');
    hatasiz(Z);
  },
  'gidişin gecesi dönüşe ve yeniden başlayan intikale kalmaz; varıştan sonra planlanan durur'
);

await bolum(
  'gece',
  async kur => {
    const d = await kur(),
      t = await d.ac('yürüten'),
      yer = yolNoktasi(C, 66000).ll;
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: 66000, hiz: 24, adimSn: 60 });
    await bekleyis(t, yer, { dk: 3 });
    await sarjdanCik(t);
    await d.saatEsle(t);
    const Z = await d.ac('izleyen', {
      profil: KISILER.bolukKomutani,
      konum: null,
      saat: await sayfaSaati(t),
      depo: { it_izle: null }
    });
    await bekle(
      async () => {
        await ilerlet(Z, 6000);
        return Z.page.evaluate(() => document.body.classList.contains('komutan'));
      },
      { zamanAsimi: 30000, aciklama: 'komutanın telefonu izlemeye geçmedi' }
    );
    await t.page.click('#bMolaVer');
    await t.page.waitForSelector('#ovMola.open');
    await t.page.click('#molaTur [data-tur="kon"]');
    await t.page.click('#molaBasla');
    await t.page.waitForSelector('#ovMola:not(.open)', { state: 'attached' });
    await ilerlet(t, 2000);
    await bekle(() => d.sunucu.bildirimler.some(b => /konaklamaya geçmiştir\. Kalkış 23 Aralık 2026 günü saat 08\.00/.test(b.metin)), {
      aciklama: 'konaklama bildirilmedi: ' + JSON.stringify(d.sunucu.bildirimler.map(b => b.metin))
    });
    // komutanın telefonu: bant, haber cümlesi, varış kalkıştan sayılır
    await bekle(
      async () => {
        await ilerlet(Z, 9000);
        return /^Konaklama \| Kalkış yarın 08\.00/.test(await bant(Z));
      },
      { zamanAsimi: 30000, aciklama: 'izleyende konaklama görünmedi' }
    );
    dogrula(
      !/geçilmiştir\.$/.test(await yazi(Z, 'bnTxt')) || !(await Z.page.isVisible('#banner')),
      'izleyene mola "geçildi" diye söylendi'
    );
    const varis = await t.page.evaluate(() => new Date(eta(3)).getTime() - Date.now());
    dogrula(varis > 12 * SAAT && varis < 17 * SAAT, 'varış kalkıştan sayılmalı: ' + (varis / SAAT).toFixed(1) + ' saat sonra');
    dogrula(/varış yarın 1\d\.\d\d/.test(await yazi(t, 'navEta')), 'varışta gün yazmalı: ' + (await yazi(t, 'navEta')));
    await cek(t, 'gece-yuruten');
    await cek(Z, 'gece-izleyen');
    // akşam 6 km ilerideki lokantaya gidip dönüş: konaklama sürer
    await surus(t, C, { dan: 66000, a: 72000, hiz: 15, adimSn: 40 });
    await bekleyis(t, yolNoktasi(C, 72000).ll, { dk: 30, adimSn: 180 });
    await surus(t, C, { dan: 72000, a: 66000, hiz: 15, adimSn: 40 });
    await bekleyis(t, yer, { dk: 2 });
    let L = await mola(t);
    dogrula(L.length === 1 && !L[0].bit, 'yemeğe gidip dönmek konaklamayı bitirdi: ' + JSON.stringify(L));
    // gece: telefon kilitli, konum gelmiyor
    await gizli(t, true);
    await t.konumHatasi(3);
    const gece = Date.parse('2026-12-23T03:00:00+03:00'),
      sabah = Date.parse('2026-12-23T08:20:00+03:00');
    await anaGit(Z, gece);
    await d.saatEsle(Z);
    await ilerlet(Z, 20000);
    dogrula(/^Konaklama \| Kalkış 08\.00/.test(await bant(Z)), 'gece izleyende bant: ' + (await bant(Z)));
    dogrula(!(await Z.page.evaluate(() => document.body.classList.contains('kesik'))), 'gece "Konum yok" dendi');
    await anaGit(Z, sabah);
    await d.saatEsle(Z);
    await ilerlet(Z, 20000);
    dogrula(/^Konaklama \| Kalkış 08\.00 · 20 dk geçti/.test(await bant(Z)), 'kalkış gecikince bant: ' + (await bant(Z)));
    await anaGit(Z, sabah + 20 * 60000);
    await d.saatEsle(Z);
    await ilerlet(Z, 20000);
    dogrula(/^Konum yok \| Son konum /.test(await bant(Z)), 'kalkıştan 40 dk sonra konum yoksa: ' + (await bant(Z)));
    // araç 08.42'de kalkar
    await anaGit(t, await sayfaSaati(Z));
    await t.konumHatasi(null);
    await t.konumAyarla(yer[0], yer[1], { hiz: 0 });
    await gizli(t, false);
    await ilerlet(t, 30000);
    await sarjdanCik(t);
    const kalkis = await sayfaSaati(t);
    await surus(t, C, { dan: 66000, a: 71000, hiz: 24, adimSn: 10 });
    L = await mola(t);
    dogrula(
      L.length === 1 && Math.abs(L[0].bit - kalkis) < 60000,
      'kalkışta konaklama bitmedi: ' + JSON.stringify(L) + ' ' + gunSaat(kalkis)
    );
    await surus(t, C, { dan: 71000, a: C.top, hiz: 24, adimSn: 60 });
    await bekleyis(t, yolNoktasi(C, C.top).ll, { dk: 4 });
    await bekle(async () => ((await kayit(t)).s.e || []).some(e => e.t === 'var'), { aciklama: 'varış yazılmadı' });
    const n = await notMetni(t);
    dogrula(
      /Saat 18\.\d\d’\S+ .+ konaklama maksadıyla intikale ara verilmiştir\.\n/.test(n) &&
        /\n\d+\. 23 Aralık 2026 günü .+ konaklama sona ermiştir\. Saat 08\.4\d’\S+ intikale tekrar başlanmıştır\./.test(n) &&
        (n.match(/23 Aralık 2026 günü/g) || []).length === 1 &&
        /intikal tamamlanmıştır\.\n\nKonvoy Komutanı/.test(n),
      'not:\n' + n
    );
    // rapor: gece sürüş sayılmaz; varış satırı dolu, günler yazılı
    const r = await t.page.evaluate(() => {
      const z = intikalOzet(),
        v = raporVeri();
      return {
        surus: z.surus / 3600e3,
        sure: z.sure / 3600e3,
        oh: z.oh,
        mola: z.mlN,
        kon: z.knN,
        nk: v.noktalar.map(p => p.gec + ' ' + p.saat)
      };
    });
    dogrula(
      r.kon === 1 && r.mola === 0 && r.sure > 15 && r.surus > 1.8 && r.surus < 3 && r.oh > 60 && r.oh < 95,
      'rapor: ' + JSON.stringify(r)
    );
    dogrula(
      /^true 22 Ara 18\.\d\d,true 18\.\d\d,true 23 Ara \d\d\.\d\d,true \d\d\.\d\d$/.test(r.nk.join(',')),
      'raporda nokta saatleri: ' + r.nk.join(' | ')
    );
    // izleyen varışı ve notu görür
    await anaGit(Z, await sayfaSaati(t));
    await d.saatEsle(Z);
    await bekle(
      async () => {
        await ilerlet(Z, 9000);
        return /konaklama sona ermiştir/.test(await notMetni(Z));
      },
      { zamanAsimi: 30000, aciklama: 'izleyenin notunda konaklamanın sonu yok' }
    );
    hatasiz(t);
    hatasiz(Z);
  },
  'akşam konaklama, yemeğe gidip dönüş, kilitli gece, sabah kalkış; komutanın telefonu, not ve rapor'
);

await bolum(
  'gecikme',
  async kur => {
    for (const planli of [false, true]) {
      const d = await kur(planli ? N.map(p => (p[2] === 'Ilıca' ? [...p.slice(0, 6), 2] : p)) : N, planli ? { ks: '08.00' } : undefined),
        t = await d.ac('yürüten'),
        KILIT = 66000,
        YER = planli ? C.D[2] : KILIT, // gecelenen yer (m)
        kalkis = an('23T08:00'),
        iz = (m, hiz, zaman) => {
          const q = yolNoktasi(C, m).ll;
          d.sunucu.izciKonumYaz('hisar-' + d.kurulum.kimlik.jeton.slice(0, 24) + '-' + t.hesapKodu, {
            lat: q[0],
            lon: q[1],
            hiz,
            dogruluk: 10,
            zaman
          });
        },
        varis = x => x.page.evaluate(() => eta(3));
      await intikalBaslat(t);
      await surus(t, C, { dan: 0, a: KILIT, hiz: 24, adimSn: 60, kadar: async m => (await d.saatEsle(t), iz(m, 24, await sayfaSaati(t))) });
      if (!planli) await molaPencere(t, 'kon');
      await ilerlet(t, 20000);
      await d.saatEsle(t);
      const yazilan = await varis(t),
        t0 = await sayfaSaati(t);
      await gizli(t, true);
      await new Promise(r => setTimeout(r, 500)); // kilitlenirken giden son yayın
      hatasiz(t);
      await t.page.close(); // kilitli iPhone'da sayfa donar
      // gecelenen yere dek ve sabah 8'den sonra yolda; gece araçla birlikte Traccar da uyur
      for (let m = KILIT; m < YER; m += 480) iz(m, 24, t0 + ((m - KILIT) / 24) * 1000);
      for (let dk = 0; dk < 5; dk++) iz(YER, 0, t0 + ((YER - KILIT) / 24) * 1000 + dk * 60000);
      for (let sn = 0; sn <= 600; sn += 20) iz(YER + sn * 24, 24, kalkis + sn * 1000);
      const Z = await d.ac('komutan', { profil: KISILER.bolukKomutani, konum: null, saat: kalkis + 610e3, depo: { it_izle: null } });
      await bekle(
        async () => {
          await ilerlet(Z, 2000);
          return Z.page.evaluate(() => document.body.classList.contains('komutan') && durumYuku(true).p);
        },
        { zamanAsimi: 30000, aciklama: 'komutanın telefonu izlemeye geçmedi' }
      );
      await ilerlet(Z, 20000);
      const gorulen = await varis(Z),
        b = await bant(Z),
        p = await Z.page.evaluate(() => durumYuku(true).p),
        ne = (planli ? 'planlı gece' : 'konaklama') + ': yürütenin yazdığı varış ' + gunSaat(yazilan) + ', komutanda ' + gunSaat(gorulen);
      dogrula(Math.abs(p - YER - 14400) < 1500, 'araç yerinde değil: ' + p);
      dogrula(Math.abs(gorulen - yazilan) < 15 * 60000, ne);
      dogrula(/^\d+ km \| /.test(b), 'araç on dakikadır yolda, komutanda: ' + b); // "Konaklama · Kalkış 08.00" değil
      console.log('   · ' + ne + '; ' + b);
      // yürütenin telefonu öğlene dek kilitli kalır (yayını 17 saatlik), araç yavaş ilerler: komutanda izleme kapanmaz
      const v = (C.top - 9000 - YER - 14400) / (200 * 60);
      for (let sn = 20; sn <= 200 * 60; sn += 20) iz(YER + 14400 + sn * v, v, kalkis + (600 + sn) * 1000);
      await anaGit(Z, kalkis + 210 * 60000 + 5000);
      await d.saatEsle(Z);
      for (let i = 0; i < 4; i++) {
        await ilerlet(Z, 65000);
        await new Promise(r => setTimeout(r, 400));
      }
      const o = await Z.page.evaluate(() => [
        document.body.classList.contains('komutan'),
        document.body.classList.contains('kesik'),
        durumYuku(true).p
      ]);
      dogrula(o[0] && !o[1], 'öğleyin komutanda izleme kapandı ya da konum yok: ' + o);
      dogrula(Math.abs(o[2] - (C.top - 9000)) < 1500, 'öğleyin araç yerinde değil: ' + o[2] + ' / ' + (C.top - 9000));
      hatasiz(Z);
      if (!planli) await d.kapat();
    }
  },
  'telefonu akşam kilitlenen konvoy sabah yola devam edince gece, varışa gecikme diye eklenmez'
);

await bolum(
  'kilitgece',
  async kur => {
    for (const planli of [true, false]) {
      const d = await kur(
          planli ? NK.map(p => (p[2] === 'Dereköy' ? [...p.slice(0, 6), 2] : p)) : NK,
          planli ? { ks: '08.00' } : undefined
        ),
        t = await d.ac('sürücü'),
        KILIT = 6000,
        YER = CK.D[1] + (planli ? 400 : 4000), // planlanan noktanın 400 m ilerisi ya da iki noktanın arası
        kalkis = an('23T08:20'),
        iz = (m, hiz, zaman) => {
          const q = yolNoktasi(CK, m).ll;
          d.sunucu.izciKonumYaz('hisar-' + d.kurulum.kimlik.jeton.slice(0, 24) + '-' + t.hesapKodu, {
            lat: q[0],
            lon: q[1],
            hiz,
            dogruluk: 10,
            zaman
          });
        };
      const git = (dan, a) =>
        surus(t, CK, { dan, a, hiz: 24, adimSn: 30, kadar: async m => (await d.saatEsle(t), iz(m, 24, await sayfaSaati(t))) });
      await intikalBaslat(t);
      if (planli) {
        // yolda verilip biten kısa mola, on dakika sonra başlayan geceyi komutandan saklamaz
        await git(0, 3000);
        await molaPencere(t, 'mola');
        await bekleyis(t, yolNoktasi(CK, 3000).ll, { dk: 6 });
        await git(3000, KILIT);
        const M = await mola(t);
        dogrula(M.length === 1 && M[0].bit, 'yoldaki mola bitmedi: ' + molaYaz(M));
      } else await git(0, KILIT);
      await ilerlet(t, 15000);
      await d.saatEsle(t);
      const yazilan = await t.page.evaluate(() => eta(2)),
        t0 = await sayfaSaati(t),
        vardi = t0 + ((YER - KILIT) / 24) * 1000;
      await gizli(t, true);
      await t.konumHatasi(3);
      await dondur(t);
      for (let m = KILIT; m < YER; m += 240) iz(m, 24, t0 + ((m - KILIT) / 24) * 1000);
      for (let dk = 0; dk < 5; dk++) iz(YER, 0, vardi + dk * 60000);
      const Z = await d.ac('komutan', { profil: KISILER.bolukKomutani, konum: null, saat: vardi + 20 * 60000, depo: { it_izle: null } });
      await Z.page.mouse.click(5, 5); // titreşim ancak dokunulmuş sayfada çalışır
      await Z.page.evaluate(() => {
        window.__duy = [];
        navigator.vibrate = () => window.__duy.push(document.getElementById('bnTxt').textContent);
      });
      const bak = async s => {
          if (s) await anaGit(Z, an(s));
          await d.saatEsle(Z);
          for (let i = 0; i < 3; i++) {
            await ilerlet(Z, 20000);
            await new Promise(r => setTimeout(r, 250));
          }
          return Z.page.evaluate(() => ({
            bant: ['ybKm', 'ybAd'].map(i => document.getElementById(i).textContent).join(' | '),
            va: eta(2),
            simdi: Date.now(),
            not: notMetni()
          }));
        },
        ne = x => (planli ? 'planlı' : 'plansız') + ' gece, ' + gunSaat(x.simdi) + ': ' + x.bant + ' · varış ' + gunSaat(x.va);
      await bekle(async () => (await ilerlet(Z, 2000), Z.page.evaluate(() => document.body.classList.contains('komutan'))), {
        zamanAsimi: 30000,
        aciklama: 'komutanın telefonu izlemeye geçmedi'
      });
      const aksam = await bak(),
        gece = await bak('23T02:45'),
        sabah = await bak('23T08:15'),
        beklenen = planli ? yazilan : gece.va;
      if (planli)
        dogrula(/^Konaklama \| Kalkış yarın 08\.00 · Dereköy/.test(aksam.bant) && Math.abs(aksam.va - yazilan) < 60000, ne(aksam));
      else dogrula(/^\d+ km \|/.test(aksam.bant), ne(aksam)); // akşam daha konaklama sayılmaz
      dogrula(planli ? /^Konaklama \| Kalkış 08\.00/.test(gece.bant) : /^Konaklama \| Başlangıç dün 18\.\d\d/.test(gece.bant), ne(gece));
      dogrula(
        planli ? Math.abs(gece.va - yazilan) < 60000 : gece.va > an('23T08:10') && gece.va < an('23T09:00'),
        ne(gece) + ' (sürücünün yazdığı ' + gunSaat(yazilan) + ')'
      );
      dogrula(/^Konaklama \|/.test(sabah.bant) && Math.abs(sabah.va - beklenen - 15 * 60000) < 2 * 60000, ne(sabah));
      dogrula(/konaklama maksadıyla intikale ara verilmiştir/.test(sabah.not), 'komutanın notu:\n' + sabah.not);
      for (let sn = 0; sn <= 600; sn += 20) iz(YER + sn * 20, 20, kalkis + sn * 1000);
      const yolda = await bak('23T08:29');
      const varacak = kalkis + ((CK.top - YER) / 20) * 1000; // bu hızla
      dogrula(
        / km \| YBN/.test(yolda.bant) && Math.abs(yolda.va - varacak) < 6 * 60000,
        ne(yolda) + ' (gerçekte ' + gunSaat(varacak) + ')'
      );
      dogrula(/konaklama sona ermiştir\. Saat 08\.2\d/.test(yolda.not), 'yola çıkan konvoyun notu:\n' + yolda.not);
      /* sürücü telefonunu yolda açar: izi okunana dek konaklamasız yayın yapar (komutanda görülen gece durur, duyurulmaz), okununca kaydını yazar;
         komutanda bir tane kalır, bittiği bir kez duyurulur */
      const duy0 = await Z.page.evaluate(() => window.__duy.length);
      const duyuru = async () => (await Z.page.evaluate(() => window.__duy)).slice(duy0).filter(x => /konakla/.test(x)),
        izsiz = d.sunucu.ariza({ tur: 'islev', ad: 'izci', kes: true, kez: 1e6 });
      let m = YER + 12000;
      await anaGit(t, kalkis + 600e3);
      await t.page.clock.resume();
      await t.konumAyarla(...yolNoktasi(CK, m).ll, { hiz: 20 });
      await t.konumHatasi(null);
      await gizli(t, false);
      const sur = async bitti =>
        bekle(
          async () => {
            const q = yolNoktasi(CK, (m += 200));
            await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 20, yon: q.yon });
            await ilerlet(t, 10000);
            await ilerlet(Z, 10000);
            return bitti();
          },
          { zamanAsimi: 45000, aciklama: 'sürücünün konaklama kaydı' }
        );
      let n = 0;
      await sur(async () => ++n > 3);
      const ara = await bak(),
        erken = await duyuru();
      dogrula(
        !erken.length && !/^Kon/.test(ara.bant) && /konaklama sona ermiştir\. Saat 08\.2\d/.test(ara.not),
        'sürücünün kaydı gelmeden: ' + JSON.stringify(erken) + ' ' + ne(ara) + '\n' + ara.not
      );
      izsiz.kaldir();
      await sur(async () => (await mola(t)).some(e => e.kon && e.bit));
      n = 0;
      await sur(async () => ++n > 3);
      const S = await mola(t),
        K = await mola(Z),
        son = await bak();
      dogrula(
        S.length === (planli ? 2 : 1) && JSON.stringify(K.map(e => [e.ts, e.bit])) === JSON.stringify(S.map(e => [e.ts, e.bit])),
        'sürücüde ' + molaYaz(S) + ', komutanda ' + molaYaz(K)
      );
      dogrula((son.not.match(/konaklama sona ermiştir/g) || []).length === 1, 'komutanın notu:\n' + son.not);
      const duy = await duyuru();
      dogrula(duy.length === 1, 'konaklamanın bittiği ' + duy.length + ' kez duyuruldu: ' + JSON.stringify(duy));
      console.log('   · ' + [aksam, gece, sabah, yolda].map(ne).join('\n   · '));
      hatasiz(Z);
      hatasiz(t);
      if (planli) await d.kapat();
    }
  },
  'telefonu akşam yolda kilitlenen sürücünün gecesi komutanda konaklama görünür'
);

await bolum(
  'izden',
  async kur => {
    const d = await kur(),
      t = await d.ac('izden'),
      yer = yolNoktasi(C, 66000).ll,
      kimlik = 'hisar-' + d.kurulum.kimlik.jeton.slice(0, 24) + '-' + t.hesapKodu;
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: 60000, hiz: 24, adimSn: 60 });
    // telefon kilitlendi: 66. km'ye varış, gece ve sabah kalkışı yalnız arka plan izinde
    await gizli(t, true);
    await t.konumHatasi(3);
    const t0 = await sayfaSaati(t),
      vardi = t0 + 250e3,
      kalkti = Date.parse('2026-12-23T07:30:00+03:00');
    for (let m = 60000; m <= 66000; m += 240) {
      const q = yolNoktasi(C, m).ll;
      d.sunucu.izciKonumYaz(kimlik, { lat: q[0], lon: q[1], hiz: 24, dogruluk: 10, zaman: t0 + ((m - 60000) / 24) * 1000 });
    }
    for (let z = vardi + 600e3; z < kalkti; z += 1800e3)
      d.sunucu.izciKonumYaz(kimlik, { lat: yer[0], lon: yer[1], hiz: 0, dogruluk: 15, zaman: z });
    for (let m = 66000; m <= 84000; m += 240) {
      const q = yolNoktasi(C, m).ll;
      d.sunucu.izciKonumYaz(kimlik, { lat: q[0], lon: q[1], hiz: 24, dogruluk: 10, zaman: kalkti + ((m - 66000) / 24) * 1000 });
    }
    const acilis = kalkti + (18000 / 24) * 1000;
    await anaGit(t, acilis);
    await d.saatEsle(t);
    await t.konumAyarla(...yolNoktasi(C, 84000).ll, { hiz: 24 });
    await t.konumHatasi(null);
    await gizli(t, false);
    let m = 84000;
    await bekle(
      async () => {
        const q = yolNoktasi(C, (m += 240));
        await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 24, yon: q.yon });
        await ilerlet(t, 10000);
        return (await mola(t)).length;
      },
      { zamanAsimi: 45000, aciklama: 'gece izden konaklama olarak yazılmadı' }
    );
    const L = await mola(t);
    dogrula(
      L.length === 1 && L[0].kon === 1 && Math.abs(L[0].ts - vardi) < 15 * 60000 && Math.abs(L[0].bit - kalkti) < 10 * 60000,
      'izden konaklama: ' + JSON.stringify(L.map(e => [gunSaat(e.ts), e.bit && gunSaat(e.bit), e.kon]))
    );
    const n = await notMetni(t);
    dogrula(/konaklama maksadıyla intikale ara verilmiştir/.test(n) && /konaklama sona ermiştir/.test(n), 'not:\n' + n);
    const oh = await t.page.evaluate(() => intikalOzet().oh);
    dogrula(oh > 55 && oh < 100, 'ortalama hız geceyi sürüş saydı: ' + oh);
    hatasiz(t);
  },
  'uygulama kapalıyken gecelenen yer arka plan izinden konaklama olarak yazılır'
);

await bolum(
  'seyrek',
  async kur => {
    const d = await kur(),
      t = await d.ac('seyrek'),
      yer = yolNoktasi(C, 12000).ll;
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: 12000, hiz: 24, adimSn: 30 });
    await bekleyis(t, yer, { dk: 20, adimSn: 60 });
    dogrula((await mola(t)).length === 1, 'duraklama yazılmadı');
    const kalkis = await sayfaSaati(t);
    await surus(t, C, { dan: 12000, a: 24000, hiz: 24, adimSn: 30 });
    const m = (await mola(t))[0];
    dogrula(m.bit, 'konumlar 30 saniyede bir gelince mola bitmedi');
    dogrula(Math.abs(m.bit - kalkis) < 90000, 'mola bitişi ' + gunSaat(m.bit) + ', gerçekte ' + gunSaat(kalkis));
    hatasiz(t);
  },
  'konumlar 30 saniyede bir gelse de mola araç kalkınca biter'
);

await bolum(
  'otopark',
  async kur => {
    const d = await kur(NK),
      t = await d.ac('otopark'),
      otel = 14000,
      park = yolNoktasi(CK, 14900).ll;
    await intikalBaslat(t);
    await surus(t, CK, { dan: 0, a: otel, hiz: 24, adimSn: 30 });
    await bekleyis(t, yolNoktasi(CK, otel).ll, { dk: 3 });
    await molaPencere(t, 'kon');
    // araç 900 m ilerideki otoparka çekilir, gece orada durur
    await surus(t, CK, { dan: otel, a: 14900, hiz: 8, adimSn: 15 });
    await bekleyis(t, park, { dk: 12, adimSn: 60 });
    await anaGit(t, an('23T08:08'));
    await bekleyis(t, park, { dk: 2 });
    let L = await mola(t);
    dogrula(L.length === 1 && L[0].kon === 1 && !L[0].bit, 'park etmek konaklamayı bitirdi: ' + molaYaz(L));
    const kalkis = await sayfaSaati(t);
    await surus(t, CK, { dan: 14900, a: 26000, hiz: 24, adimSn: 15 });
    L = await mola(t);
    dogrula(
      L.length === 1 && L[0].kon === 1 && Math.abs(L[0].bit - kalkis) < 3 * 60000,
      'konaklama akşam park ederken bitmiş sayıldı: ' + molaYaz(L) + ', kalkış ' + gunSaat(kalkis)
    );
    const oh = await t.page.evaluate(() => intikalOzet().oh);
    dogrula(oh > 55 && oh < 100, 'gece sürüş sayıldı: ortalama ' + oh);
    hatasiz(t);
  },
  'araç konaklama yerinin 900 m ilerisine park edilirse kalkış sabahtır'
);

await bolum(
  'bitis',
  async kur => {
    const d = await kur(NK),
      t = await d.ac('bitis'),
      otel = CK.top - 7000;
    await intikalBaslat(t);
    await surus(t, CK, { dan: 0, a: otel, hiz: 24, adimSn: 30 });
    await bekleyis(t, yolNoktasi(CK, otel).ll, { dk: 3 });
    await molaPencere(t, 'kon'); // kalkış 08.00
    await anaGit(t, an('23T06:00'));
    await bekleyis(t, yolNoktasi(CK, otel).ll, { dk: 2 });
    const kalkis = await sayfaSaati(t);
    await surus(t, CK, { dan: otel, a: CK.top, hiz: 24, adimSn: 15 });
    await bekleyis(t, yolNoktasi(CK, CK.top).ll, { dk: 7 });
    const L = await mola(t),
      var_ = ((await kayit(t)).s.e || []).find(e => e.t === 'var');
    dogrula(L.length === 1 && L[0].bit && Math.abs(L[0].bit - kalkis) < 3 * 60000, 'bitişe varılınca konaklama bitmeli: ' + molaYaz(L));
    dogrula(
      var_ && Math.abs(var_.ts - kalkis - (7000 / 24) * 1000) < 3 * 60000,
      'varış yazılmadı: ' + JSON.stringify(var_ && gunSaat(var_.ts))
    );
    dogrula(/intikal tamamlanmıştır\./.test(await notMetni(t)), 'not:\n' + (await notMetni(t)));
    hatasiz(t);
  },
  'bitişe az kala konaklayan konvoy kalkış saatinden önce çıkıp varınca konaklama biter, varış yazılır'
);

await bolum(
  'aksam',
  async kur => {
    const d = await kur(),
      t = await d.ac('aksam', { saat: an('22T19:45') }),
      yer = yolNoktasi(C, 20000).ll;
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: 20000, hiz: 24, adimSn: 60 });
    await bekleyis(t, yer, { dk: 2 });
    await molaPencere(t, 'mola');
    // telefon kilitli, konvoy yarım saat sonra yola devam ediyor; uygulama 00.30'da 130 km ötede açılıyor
    await gizli(t, true);
    await t.konumHatasi(3);
    await anaGit(t, an('23T00:30'));
    const q = yolNoktasi(C, 150000);
    await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 24, yon: q.yon });
    await t.konumHatasi(null);
    await gizli(t, false);
    await surus(t, C, { dan: 150000, a: 156000, hiz: 24, adimSn: 10 });
    const L = await mola(t);
    dogrula(L.length === 1 && L[0].bit && !L[0].kon, 'yarım saatlik mola konaklama yazıldı: ' + molaYaz(L));
    dogrula(!/konaklama/i.test(await notMetni(t)), 'notta konaklama yazmamalı:\n' + (await notMetni(t)));
    dogrula(!d.sunucu.bildirimler.some(b => /[Kk]onakl/.test(b.metin)), 'konvoya konaklama bildirildi');
    // tekrar oynatmada konumsuz geçen ara, o yolun gidileceği süreden uzun sürmez (saatlerce kıpırdamayan araç oynuyordu)
    const { P, v } = await t.page.evaluate(() => tkVeri()),
      ara = Math.max(...v.slice(1).map((x, i) => (x - v[i]) / 60000 - mesafe(P[i], P[i + 1]) / 660));
    dogrula(ara < 11, 'tekrar oynatmada boş geçen süre: ' + Math.round(ara) + ' dk');
    hatasiz(t);
  },
  'akşam molası, uygulama gece yolda açılınca konaklama sayılmaz'
);

await bolum(
  'oneri',
  async kur => {
    const d = await kur(N.map((p, i) => (i === 2 ? [...p.slice(0, 6), 2] : p))), // YKN-2'de gece kalınacak
      t = await d.ac('oneri', { saat: an('22T14:00') });
    // [akşam varılan an, son kullanılan saat, önerilen kalkış]
    const O = [
        ['22T19:00', '', '23T08:00'],
        ['22T19:00', '06.30', '23T06:30'],
        ['22T19:00', '20.00', '23T08:00'], // gündüz yatan konvoyun akşam kalkışı sonraki gecenin önerisi olmaz
        ['23T03:30', '06.00', '23T08:00'], // 2,5 saat uyku olmaz
        ['23T01:00', '06.00', '23T06:00']
      ],
      bozuk = [];
    for (const [v, son, bek] of O) {
      const o = await t.page.evaluate(
        ([v, son]) => {
          if (son) localStorage.setItem('it_konSaat', JSON.stringify(son));
          else localStorage.removeItem('it_konSaat');
          return konakOneri(v);
        },
        [an(v), son]
      );
      if (o !== an(bek)) bozuk.push(v + ' (son ' + (son || 'yok') + ') → ' + gunSaat(o) + ', beklenen ' + bek);
    }
    await t.page.evaluate(() => {
      localStorage.removeItem('it_konSaat');
      konakSaatSakla(new Date(2026, 11, 23, 20, 0).getTime());
    });
    if (await t.page.evaluate(() => localStorage.getItem('it_konSaat'))) bozuk.push('akşam kalkışı öneri diye saklandı');
    dogrula(!bozuk.length, 'kalkış önerisi:\n  ' + bozuk.join('\n  '));
    // işaretli yerden 15 km önce yatılır: o yere sabah varılır, ikinci gece eklenmez
    const varis = () => t.page.evaluate(() => eta(3));
    await intikalBaslat(t);
    dogrula(/^23 Ara/.test(gunSaat(await varis())), 'planlanan gece varışa eklenmeli: ' + gunSaat(await varis()));
    await surus(t, C, { dan: 0, a: C.D[2] - 15000, hiz: 24, adimSn: 60 });
    await bekleyis(t, yolNoktasi(C, C.D[2] - 15000).ll, { dk: 3 });
    await molaPencere(t, 'kon');
    await ilerlet(t, 3000);
    dogrula(/^23 Ara (08:[345]|09:[0-3])/.test(gunSaat(await varis())), 'gece iki kez sayıldı: varış ' + gunSaat(await varis()));
    hatasiz(t);
  },
  'varsayılan kalkış saati; işaretli yerden önce yatılınca gece bir kez sayılır'
);

await bolum(
  'uzat',
  async kur => {
    const d = await kur(),
      t = await d.ac('uzat', { saat: an('22T17:30') }),
      yer = yolNoktasi(C, 30000).ll,
      kimlik = 'hisar-' + d.kurulum.kimlik.jeton.slice(0, 24) + '-' + t.hesapKodu,
      iz = (m, hiz, zaman) => {
        const q = yolNoktasi(C, m).ll;
        d.sunucu.izciKonumYaz(kimlik, { lat: q[0], lon: q[1], hiz, dogruluk: 10, zaman });
      };
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: 30000, hiz: 24, adimSn: 60 });
    const vardi = await sayfaSaati(t);
    await bekleyis(t, yer, { dk: 18, adimSn: 60 });
    dogrula((await mola(t)).length === 1, 'akşam duraklaması yazılmadı: ' + molaYaz(await mola(t)));
    // 4 km ileride yemek, otele dönüş (duraklamanın kaydı kapanır); sonra telefon kilitlenir, sabah 07.30'da kalkılır
    await surus(t, C, { dan: 30000, a: 34000, hiz: 13, adimSn: 20 });
    await bekleyis(t, yolNoktasi(C, 34000).ll, { dk: 10, adimSn: 60 });
    await surus(t, C, { dan: 34000, a: 30000, hiz: 13, adimSn: 20 });
    await bekleyis(t, yer, { dk: 3 });
    const aksam = await mola(t);
    dogrula(aksam.length === 1 && aksam[0].bit && !aksam[0].kon, 'akşam duraklaması kapanmalı: ' + molaYaz(aksam));
    await gizli(t, true);
    await t.konumHatasi(3);
    const t0 = await sayfaSaati(t),
      kalkti = an('23T07:30');
    for (let z = t0 + 900e3; z < kalkti; z += 1800e3) iz(30000, 0, z);
    for (let m = 30000; m <= 48000; m += 240) iz(m, 24, kalkti + ((m - 30000) / 24) * 1000);
    await anaGit(t, kalkti + (18000 / 24) * 1000);
    await d.saatEsle(t);
    await t.konumAyarla(...yolNoktasi(C, 48000).ll, { hiz: 24 });
    await t.konumHatasi(null);
    await gizli(t, false);
    let m = 48000;
    await bekle(
      async () => {
        const q = yolNoktasi(C, (m += 240));
        await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 24, yon: q.yon });
        await ilerlet(t, 10000);
        return (await mola(t)).some(e => e.kon && e.bit);
      },
      { zamanAsimi: 45000, aciklama: 'akşam duraklaması geceye uzamadı' }
    ).catch(async e => {
      throw new Error(e.message + ' ' + molaYaz(await mola(t)));
    });
    const L = await mola(t);
    dogrula(
      L.length === 1 && Math.abs(L[0].ts - vardi) < 10 * 60000 && Math.abs(L[0].bit - kalkti) < 10 * 60000,
      'konaklama akşam varıştan sabah kalkışa dek olmalı: ' + molaYaz(L)
    );
    dogrula(((await notMetni(t)).match(/ara verilmiştir|mola/g) || []).length === 1, 'notta tek duruş yazmalı:\n' + (await notMetni(t)));
    hatasiz(t);
  },
  'akşam duraklaması yazılmış yerde geceleyen konvoyun kaydı sabaha uzar'
);

await bolum(
  'izleyen',
  async kur => {
    const d = await kur(NK),
      t = await d.ac('yürüten', { depo: { it_konSaat: '06.00' } });
    await intikalBaslat(t);
    await surus(t, CK, { dan: 0, a: 14000, hiz: 24, adimSn: 30 });
    await bekleyis(t, yolNoktasi(CK, 14000).ll, { dk: 3 });
    await d.saatEsle(t);
    const Z = await d.ac('izleyen', { profil: KISILER.bolukKomutani, konum: null, saat: await sayfaSaati(t), depo: { it_izle: null } });
    await bekle(
      async () => {
        await ilerlet(Z, 6000);
        return Z.page.evaluate(() => document.body.classList.contains('komutan'));
      },
      { zamanAsimi: 30000, aciklama: 'komutanın telefonu izlemeye geçmedi' }
    );
    // kalkış saati söylenmeden başlayan konaklama: yürütenin alışkanlığı 06.00, izleyeninki 08.00
    await molaPencere(t, 'mola');
    await t.page.evaluate(() => konakYaz(yolMola(), 0, 1));
    await ilerlet(t, 3000);
    const varis = x => x.page.evaluate(() => eta(2));
    await bekle(
      async () => {
        await ilerlet(Z, 9000);
        return Math.abs((await varis(Z)) - (await varis(t))) < 3 * 60000;
      },
      { zamanAsimi: 30000, aciklama: 'izleyende varış yürütenle aynı olmalı' }
    );
    const once = await varis(Z);
    dogrula(/^23 Ara 06:/.test(gunSaat(once)), 'varış yürütenin kalkışından sayılmalı: ' + gunSaat(once));
    // yürütenin telefonu uyur: 50 dakikadır yayın yok
    await anaGit(Z, (await sayfaSaati(Z)) + 50 * 60000);
    await d.saatEsle(Z);
    await ilerlet(Z, 20000);
    dogrula(
      Math.abs((await varis(Z)) - once) < 5 * 60000,
      'yayın gelmeyince varış değişti: ' + gunSaat(once) + ' → ' + gunSaat(await varis(Z))
    );
    // kalkıştan sonra da konum gelmiyor: izleyen takibi durdurmadı, raporu öyle yazmaz
    await anaGit(Z, an('23T09:10'));
    await d.saatEsle(Z);
    await ilerlet(Z, 20000);
    const rapor = await Z.page.evaluate(() => {
      const P = CanvasRenderingContext2D.prototype,
        f = P.fillText,
        L = [];
      P.fillText = function (s, ...a) {
        L.push(String(s));
        return f.call(this, s, ...a);
      };
      try {
        raporCiz();
      } finally {
        P.fillText = f;
      }
      return L.join('\n');
    });
    dogrula(/Konum gelmiyor \(son konum /.test(rapor) && !/durduruldu/i.test(rapor), 'rapor:\n' + rapor);
    hatasiz(t);
    hatasiz(Z);
  },
  'yayın kesilince izleyendeki varış değişmez; raporda "Konum gelmiyor" yazar'
);

// Notun yalnız olay özeti (hava satırı, hava daha gelmediyse yoktur)
const ozet = async t => (await notMetni(t)).split('OLAY ÖZETİ;\n')[1].split(/\n\n(?:Hava|Gerekli) /)[0];
// Notun görselindeki durum ve çıkış noktasının saati; raporun molaları
const belgeler = t =>
  t.page.evaluate(() => {
    const v = gorselVeri();
    return { durum: v.durum + ' ' + v.durumEk, cikis: v.N[0].saat, mola: raporVeri().ml.length };
  });

await bolum(
  'cikista',
  async kur => {
    const d = await kur(),
      t = await d.ac('cikista'),
      bas = [N[0][4], N[0][5]],
      kimlik = 'hisar-' + d.kurulum.kimlik.jeton.slice(0, 24) + '-' + t.hesapKodu,
      haber = () => d.sunucu.bildirimler.map(b => b.metin).join('\n');
    await intikalBaslat(t);
    await bekleyis(t, bas, { dk: 1 });
    await molaPencere(t, 'mola');
    await bekleyis(t, bas, { dk: 2 });
    let o = await ozet(t);
    dogrula(
      /henüz intikale başlanmamıştır\.\n\n2\. Saat 18\.0\d’\S+ Kocapınar mevkiinde yemek ve ihtiyaç molası verilmiştir\. İntikal başladığında bilgi verilecektir\.$/.test(
        o
      ),
      'çıkışta mola:\n' + o
    );
    // elle bitirmek hareket değildir
    await t.page.click('#bNokta');
    let soru = await onayYanit(t);
    await ilerlet(t, 2000);
    o = await ozet(t);
    dogrula(
      soru === 'Mola bitsin mi?' &&
        /\n\n3\. Kocapınar mevkiinde 2 dakika süren mola saat 18\.0\d’\S+ sona ermiştir\.$/.test(o) &&
        !/tekrar başlanmıştır|başladığında/.test(o),
      'mola elle bitince (' + soru + '):\n' + o
    );
    await bekle(() => /Mola saat 18\.0\d’\S+ tamamlandı\./.test(haber()), { aciklama: 'mola bitti haberi: ' + haber() });
    await molaPencere(t, 'kon');
    await ilerlet(t, 2000);
    await panelAc(t);
    o = await ozet(t);
    dogrula(
      /Saat 18\.0\d’\S+ itibaren Kocapınar mevkiinde konaklanmaktadır; 23 Aralık 2026 günü saat 08\.00’de intikale başlanacaktır\.$/.test(
        o
      ) && !/ara verilmiştir|devam edilecektir/.test(o),
      'çıkışta konaklama:\n' + o
    );
    let b = await belgeler(t);
    dogrula(
      /^Konaklama Kalkış 23 Ara 08\.00$/.test(b.durum) && b.cikis === '23 Ara 08.00' && !b.mola,
      'görsel ve rapor: ' + JSON.stringify(b)
    );
    dogrula((await yazi(t, 'bNokta')).includes('Konaklama bitti'), 'düğme: ' + (await yazi(t, 'bNokta')));
    await bekle(async () => /Kocapınar\s*yarın 08\.00/.test(await yazi(t, 'noktaList')), {
      aciklama: 'noktalarda çıkışın saati: ' + (await yazi(t, 'noktaList'))
    });
    // telefon kilitli: 20.00'de 3 km ötedeki lokantaya gidilip dönülür, sabah 07.30'da yola çıkılır; hepsi yalnız arka plan izinde
    await gizli(t, true);
    await t.konumHatasi(3);
    const iz = (m, hiz, zaman) => {
        const q = yolNoktasi(C, m).ll;
        d.sunucu.izciKonumYaz(kimlik, { lat: q[0], lon: q[1], hiz, dogruluk: 10, zaman });
      },
      gid = (dan, a, hiz, t0) => {
        for (let m = 0; m <= Math.abs(a - dan); m += hiz * 10) iz(dan + (a > dan ? m : -m), hiz, t0 + (m / hiz) * 1000);
      },
      kalkti = an('23T07:30');
    gid(0, 3000, 12, an('22T20:00'));
    for (let z = 5; z <= 45; z += 10) iz(3000, 0, an('22T20:05') + z * 60000);
    gid(3000, 0, 12, an('22T20:55'));
    for (let z = an('22T21:10'); z < kalkti; z += 1800e3) iz(0, 0, z);
    gid(0, 14400, 24, kalkti);
    await anaGit(t, kalkti + 600e3);
    await d.saatEsle(t);
    await t.konumAyarla(...yolNoktasi(C, 14400).ll, { hiz: 24 });
    await t.konumHatasi(null);
    await gizli(t, false);
    let m = 14400;
    await bekle(
      async () => {
        const q = yolNoktasi(C, (m += 240));
        await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 24, yon: q.yon });
        await ilerlet(t, 10000);
        return ((await kayit(t)).s.e || []).some(e => e.k === 0);
      },
      { zamanAsimi: 45000, aciklama: 'hareket yazılmadı' }
    );
    const e0 = (await kayit(t)).s.e.find(e => e.k === 0);
    dogrula(Math.abs(e0.ts - kalkti) < 3 * 60000, 'hareket saati sabahki kalkış olmalı: ' + gunSaat(e0.ts) + ' ' + molaYaz(await mola(t)));
    o = await ozet(t);
    b = await belgeler(t);
    dogrula(
      /^1\. Kocapınar çıkış noktasından saat 07\.[23]\d itibarıyla intikale başlanmıştır\.$/.test(o) && !b.mola,
      'hareketten sonra:\n' + o
    );
    dogrula(/İntikal başladı\./.test(haber()) && !/konvoy hareket etti/.test(haber()), 'haberler:\n' + haber());
    hatasiz(t);
  },
  'çıkışta mola ve konaklama kendi sözüyle; araç kalkınca nottan, rapordan çıkar, akşam yemeği hareket sayılmaz'
);

await bolum(
  'dunku',
  async kur => {
    const d = await kur(),
      t = await d.ac('dunku'),
      bas = [N[0][4], N[0][5]],
      alt = x => yazi(x, 'agAlt');
    // akşam deneme: mola, konaklama, "Durdur"
    await intikalBaslat(t);
    await bekleyis(t, bas, { dk: 1 });
    await molaPencere(t, 'mola');
    await bekleyis(t, bas, { dk: 1 });
    await t.page.click('#bNokta');
    await onayYanit(t);
    await molaPencere(t, 'kon');
    await bekleyis(t, bas, { dk: 1 });
    dogrula((await mola(t)).length === 2, 'mola ve konaklama yazılmalı');
    await intikalDurdur(t);
    await ilerlet(t, 2000);
    dogrula(/^Konaklama · Kalkış yarın 08\.00$/.test(await alt(t)), 'durdurulunca: ' + (await alt(t)));
    // ertesi gün uygulama açılınca, hiçbir şeye basılmadan silinmiştir
    const Y = await d.ac('ertesi', { hesap: t.hesap, saat: an('23T10:00'), depo: { it_s_G: (await kayit(t)).s } });
    await ilerlet(Y, 8000); // yoldaki konvoya 4. saniyede bakılır (560): hiç kalkmadan durdurulmuş deneme yoldaki konvoy değildir
    dogrula(!(await izlemeDurumu(Y)).izliyor, 'dünkü deneme yoldaki konvoy diye izleniyor');
    dogrula(!(await mola(Y)).length && !/Konaklama|Molada/.test(await alt(Y)), 'açılışta dünkü deneme duruyor: ' + (await alt(Y)));
    dogrula(!/mola|konakla/.test(await ozet(Y)), 'açılışta not:\n' + (await ozet(Y)));
    hatasiz(Y);
    // sabah "Yola çık": yalnız bugünkü intikal; 900 m ötede verilen mola gerçektir
    await anaGit(t, an('23T08:30'));
    await d.saatEsle(t);
    await t.konumAyarla(bas[0], bas[1], { hiz: 0 });
    await intikalBaslat(t);
    await bekleyis(t, bas, { dk: 1 });
    dogrula(!(await mola(t)).length, 'dünkü mola sürüyor: ' + molaYaz(await mola(t)));
    await surus(t, C, { dan: 0, a: 900, hiz: 12, adimSn: 5 });
    await bekleyis(t, yolNoktasi(C, 900).ll, { dk: 1 });
    await molaPencere(t, 'mola');
    await bekleyis(t, yolNoktasi(C, 900).ll, { dk: 12, adimSn: 60 });
    await surus(t, C, { dan: 900, a: 9000, hiz: 24, adimSn: 15 });
    const o = await ozet(t),
      b = await belgeler(t);
    dogrula(
      /^1\. Kocapınar çıkış noktasından saat 08\.3\d itibarıyla intikale başlanmıştır\.\n\n2\. Saat 08\.3\d’\S+ .+ molası verilmiştir\.\n\n3\. .+ 1\d dakika süren mola sona ermiştir\. Saat 08\.4\d’\S+ intikale tekrar başlanmıştır\.$/.test(
        o
      ) && b.mola === 1,
      'ertesi gün (rapordaki mola ' + b.mola + '):\n' + o
    );
    hatasiz(t);
  },
  'dünkü denemenin molası ve konaklaması bugünkü intikale karışmaz; hareketten sonraki mola yazılır'
);

await tarayici.close();
process.exit(process.exitCode || 0);
