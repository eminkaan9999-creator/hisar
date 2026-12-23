// sinama/akis/kapilar.mjs — "Tümü" yaprağı, "Yola çık" ve "Konvoyu izle" (sahte sunucuyla, çok telefonlu):
//   Tümü           (v248) bütün özellikler alttan açılan tek yaprakta, gruplu simge ızgarasıyla: iç içe sayfa ve geri düğmesi yoktur.
//                  ✕, Esc, telefonun geri tuşu, perde ve aşağı çekmek kapatır; özelliğe dokununca yaprak kapanır, iş açılır.
//   "Yola çık"     güzergah hazır değilken ana düğmenin açtığı seçenekler, role göre (komutan: Hızlı konvoy, Güzergahı düzenle, Araç
//                  ekle, Araca katıl (v244), İzinli intikal; personel: Araca katıl, İzinli intikal); kullanıcıya
//                  kapalı satır seçenek olmaz; tek seçenek kalınca iş doğrudan açılır.
//   "Konvoyu izle" Konvoy durumu açılır; başka bir telefon intikali şu an yürütüyorsa, intikal yürütmeyen, hesabı olan telefonda
//                  uzaktan izleme kendiliğinden başlar (takip durdurulmaz, hesap penceresi açılmaz); kimse yürütmüyorsa izleme
//                  açılmaz ("İntikali başlat" gizlenmez). Pencerenin altında komutana Harekât Merkezi (yetkiliye Hız ihlalleri).
//   Arama          yaprağın üstündeki kutu: her özellik adıyla ve eski sözcüklerle bulunur; üstteki yer aramasında da çıkar.
//   Komutan telefonu (kurucu, onay yetkilisi, subay) başka telefonun yürüttüğü intikali açılışta kendiliğinden izler (v244);
//   sürücüde açılmaz; elle bırakılan izleme aynı intikal için yeniden açılmaz (oto-izle).
// Koş: node sinama/akis/kapilar.mjs
//   --bolum=tumu,kurucu,arama   yalnız bu bölümler          --ekran=<klasör>   ekran görüntülerinin yeri (varsayılan: sinama/cikti/kapilar)
// Ekran görüntüsü adı: <ekran>-<durum>-<genişlik>.png. Sabit bekleme yok: her adım bir koşulu bekler; yalnız "olmamalı"
// denetimleri kısa bir süre izler.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  anaEkran,
  pencereKapat,
  cekmeceAc,
  cekmeceKapat,
  menuSec,
  menudeAra,
  dokunSurukle,
  izlemeDurumu,
  izlemedenCik,
  intikalBaslat,
  intikalDurdur,
  KISILER,
  MENU,
  dogrula
} from '../dunya.mjs';

const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const EKRAN = path.resolve(arg('ekran') || fileURLToPath(new URL('../cikti/kapilar', import.meta.url)));
const SECILEN = (arg('bolum') || '').split(',').filter(Boolean);
fs.mkdirSync(EKRAN, { recursive: true });

const dunya = await dunyaKur();
const { sunucu, kurulum, url, kanal } = dunya;
const tarayici = await tarayiciAc();
const sonuclar = [];

// Beklenen seçenekler, sırasıyla: [satır, ad, bir satırlık açıklama]
const KOMUTAN_SECENEK = [
  ['bHizli', 'Hızlı konvoy', 'Şimdi yeni güzergahla başla'],
  ['bDuzenle', 'Güzergahı düzenle', 'Bugünkü güzergah ve kayıtlı planlar'],
  ['bAracDavet', 'Araç ekle', 'Davet linki gönder'],
  ['bAracKatil', 'Araca katıl', 'Konvoyda araç olarak görünün'],
  ['bGorev', 'İzinli intikal', 'Göreve çıkış başvurusu']
];
const PERSONEL_SECENEK = [
  ['bAracKatil', 'Araca katıl', 'Araca katıl; izin yoksa başvuru kendiliğinden açılır'],
  ['bGorev', 'İzinli intikal', 'Göreve çıkış başvurusu']
];
// Yapraktaki dört grup ve kurucunun gördüğü özellikler, sırasıyla (Bildirimler yalnız bildirim açık değilken görünür: sınama telefonunda
// izin yok)
const GRUPLAR = [
  ['yol', 'Yola çıkış', ['bHizli', 'bDuzenle', 'bKonak', 'bYonDegis', 'bGorev', 'bAracKatil', 'bYt', 'bYolBildir']],
  ['konvoy', 'Konvoy ve konum', ['bHm', 'bHz', 'bAracDavet', 'bCanli', 'bKonumBildir', 'bIzci', 'bKatman', 'bFit']],
  ['belge', 'Belgeler', ['bForm', 'bKural', 'bRapor', 'bTk']],
  ['ayar', 'Hesap ve ayarlar', ['bIzl', 'bYon', 'bSesSec', 'bGorunum', 'bGuvMod', 'bSarj', 'bAyar', 'bBildM']]
];
// Haritada, alttaki düğmelerde ya da "Harita türü" ve "Ses" pencerelerinde zaten duranlar: yaprakta yalnız arayınca çıkar
const YALNIZ_ARAMADA = ['bYonT', 'bYerAra', 'bAsistan', 'bKonvoyIzle', 'bPoi', 'bOlc', 'bFollow', 'bIndir', 'bKart', 'bSes', 'bGG'];

// ───────────── yardımcılar ─────────────
const resim = (T, ekran, durum) => T.ekranGoruntusu(path.join(EKRAN, ekran + '-' + durum + '-' + T.page.viewportSize().width + '.png'));
const acikMi = (T, secici) =>
  T.page
    .locator(secici)
    .count()
    .then(n => n > 0);
const hataYok = T => {
  const h = T.hatalar();
  dogrula(h.length === 0, T.ad + ': sayfa/konsol hatası: ' + h.join(' | '));
};
const uyu = ms => new Promise(r => setTimeout(r, ms));
// Sunucu tarafında bir koşulun doğru olmasını bekler (en çok 15 sn)
async function bekleSatir(kosul, ileti, sure = 15000) {
  const son = Date.now() + sure;
  while (!kosul()) {
    dogrula(Date.now() < son, ileti);
    await uyu(100);
  }
}
// "Olmamalı" denetimi: koşul kısa bir süre boyunca hiç doğru olmamalı
async function olmamali(kosul, ileti, sure = 1500) {
  const son = Date.now() + sure;
  do {
    dogrula(!(await kosul()), ileti);
    await uyu(100);
  } while (Date.now() < son);
}
const metinOku = (T, secici) => T.page.evaluate(s => (document.querySelector(s) || {}).textContent || '', secici);
// Yaprakta o an görünen özellikler, yukarıdan aşağı (kapalı Gelişmiş'teki, gizli ve aramayla elenen hariç; kapalı <details> içeriği
// tarayıcıda yine kutu üretir, bu yüzden ayrıca bakılır). grup: yalnız o grubunkiler
const gorunenSatirlar = (T, grup) =>
  T.page.evaluate(
    g =>
      [...document.querySelectorAll('#ovMenu ' + (g ? '.menu-grup[data-grup="' + g + '"] ' : '') + '.satir')]
        .filter(b => b.id !== 'ckHes' && b.getClientRects().length && !b.closest('details:not([open])'))
        .map(b => b.id),
    grup || ''
  );
// Görünen gruplar: [ad, başlık]
const gorunenGruplar = T =>
  T.page.evaluate(() =>
    [...document.querySelectorAll('#ovMenu .menu-grup')]
      .filter(g => g.getClientRects().length)
      .map(g => [g.dataset.grup, g.querySelector('.bolum-bas').textContent])
  );
const yaprakKapali = T =>
  T.page.waitForFunction(() => {
    const c = document.getElementById('cekmece');
    return !c.classList.contains('acik') && getComputedStyle(c).visibility === 'hidden';
  });
// "Yola çık" seçim penceresindeki seçenekler
const secenekler = T =>
  T.page.evaluate(() =>
    [...document.querySelectorAll('#ovYolaCik.open [data-satir]')].map(b => [
      b.dataset.satir,
      b.querySelector('.satir-ad').textContent,
      b.querySelector('.satir-alt').textContent
    ])
  );
// Konvoy durumu penceresinin alt düğmeleri (data-is)
const kdAltDugmeler = T =>
  T.page.evaluate(() =>
    [...document.querySelectorAll('#ovKd.open .p-alt [data-is]')].filter(b => b.getClientRects().length).map(b => b.dataset.is)
  );
// "Bilgi notu biçimi" satırının yeri: komutanda Ayarlar'da, öbürlerinde Gelişmiş'te
const ayarYeri = T => T.page.evaluate(() => (document.getElementById('bAyar').closest('#menuGelismisIc') ? 'gelismis' : 'ayarlar'));

/** "Yola çık" seçeneklerini açar (güzergah hazır değilken ana düğmenin yaptığı) ve seçim penceresini bekler; seçenekleri döndürür. */
async function yolaCikAc(T) {
  await anaEkran(T);
  await T.page.evaluate(() => window.yolaCik());
  await T.page.waitForSelector('#ovYolaCik.open');
  return secenekler(T);
}
/** Alttaki "Konvoy" düğmesiyle Konvoy durumunu açar ("Tümü"nde arayınca da çıkar: `arama` bölümü). */
async function konvoyuIzle(T) {
  await anaEkran(T);
  await T.page.click('#anaIzle');
  await T.page.waitForSelector('#ovKd.open');
}
// Uzaktan izleme kendiliğinden başladı: "Uzaktan izle" düğmesi açık, tercih yerel depoda
const izlemeBasladi = async T => (await izlemeDurumu(T)).izliyor && (await T.depoOku('it_izle')) === 1 && (await acikMi(T, '#bIzle.on'));

async function bolum(ad, f) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const t0 = Date.now();
  try {
    await f();
    sonuclar.push({ ad, durum: 'GEÇTİ', ms: Date.now() - t0 });
    console.log('GEÇTİ  ' + ad + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn)');
  } catch (e) {
    sonuclar.push({ ad, durum: 'KALDI', ms: Date.now() - t0, hata: e });
    console.log('KALDI  ' + ad + ': ' + String((e && e.message) || e).split('\n')[0]);
  }
}
// Kayıtlı kurulumla (bağlantısız: açılışta kendiliğinden izleme yok) açılan telefon
const telefon = (ad, sec = {}) =>
  telefonAc(tarayici, sunucu, { url, ad, kurulum, kurulumYolu: 'yerel', ...sec, depo: { it_izle: 0, ...(sec.depo || {}) } });

// Ana telefon: kurucu (birkaç bölüm bunu kullanır)
const A = await telefon('A', { hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true }) });

try {
  // ───────────── "Tümü" yaprağı: tek yerde, dört grup; iç içe sayfa yok; kapanma yolları ─────────────
  await bolum('tumu', async () => {
    const p = A.page;
    await anaEkran(A);
    dogrula((await metinOku(A, '#anaMenu span')) === 'Tümü', 'alttaki son düğme "Tümü" olmalı');
    await cekmeceAc(A);
    const g = await gorunenGruplar(A);
    dogrula(JSON.stringify(g) === JSON.stringify(GRUPLAR.map(x => [x[0], x[1]])), 'gruplar: ' + JSON.stringify(g));
    for (const [grup, , L] of GRUPLAR) {
      const s = await gorunenSatirlar(A, grup);
      dogrula(JSON.stringify(s) === JSON.stringify(L), grup + ' grubu: ' + s.join(','));
    }
    // her özellik: simgesi, adı, en az 44 px, gerçek düğme; ad taşmaz; ne işe yaradığı aramada görünmek üzere yazılı
    const kusur = await p.evaluate(() =>
      [...document.querySelectorAll('#ovMenu .menu-grup .satir')]
        .filter(b => b.getClientRects().length && !b.closest('details'))
        .filter(b => {
          const r = b.getBoundingClientRect(),
            a = b.querySelector('.satir-ad');
          return (
            r.height < 44 ||
            r.width < 44 ||
            b.type !== 'button' ||
            !b.querySelector('use') ||
            !a.textContent.trim() ||
            a.scrollWidth > a.clientWidth + 1 ||
            !b.querySelector('.satir-alt').textContent.trim()
          );
        })
        .map(b => b.id)
    );
    dogrula(!kusur.length, 'kusurlu özellik (boy, ad, simge ya da açıklama): ' + kusur.join(','));
    // ilk ekranda en çok kullanılanlar kaydırmadan görünür
    const ilk = await p.evaluate(() => {
      const L = document.getElementById('ovMenu').getBoundingClientRect();
      return ['bHizli', 'bDuzenle', 'bYolBildir', 'bHm', 'bHz', 'bCanli', 'bForm', 'bRapor'].filter(
        i => document.getElementById(i).getBoundingClientRect().bottom > L.bottom
      );
    });
    dogrula(!ilk.length, 'kaydırmadan görünmesi gerekenler aşağıda kaldı: ' + ilk.join(','));
    // başka yerde de duranlar kalabalık etmez; hesap satırı yalnız yapılacak bir iş varken görünür
    const fazla = await p.evaluate(L => L.filter(i => document.getElementById(i).getClientRects().length), YALNIZ_ARAMADA.concat('ckHes'));
    dogrula(!fazla.length, 'yalnız aramada çıkması gerekenler yaprakta görünüyor: ' + fazla.join(','));
    dogrula(!(await p.locator('#mGeri, #menuKutu').count()), 'iç içe sayfa kalmamalı');
    await resim(A, 'tumu', 'acik');
    // kapanma yolları: ✕, telefonun geri tuşu, Esc, perde, aşağı çekmek
    await cekmeceKapat(A);
    await cekmeceAc(A);
    await p.goBack();
    await yaprakKapali(A);
    await cekmeceAc(A);
    await p.keyboard.press('Escape');
    await yaprakKapali(A);
    await cekmeceAc(A);
    await p.mouse.click(195, 20);
    await yaprakKapali(A);
    await cekmeceAc(A);
    const tt = await p.locator('#menuTutac').boundingBox();
    await dokunSurukle(A, [195, Math.round(tt.y + tt.height / 2)], [195, Math.round(tt.y + 320)], { sure: 200 });
    await yaprakKapali(A);
    // kısa çekiş kapatmaz: yaprak yerine döner
    await cekmeceAc(A);
    await dokunSurukle(A, [195, Math.round(tt.y + tt.height / 2)], [195, Math.round(tt.y + 40)], { sure: 400 });
    await olmamali(async () => !(await acikMi(A, '#cekmece.acik')), 'kısa çekiş yaprağı kapatmamalı', 600);
    // özelliğe dokununca yaprak kapanır, iş açılır; geri tuşu ana ekrana döndürür (yaprağa değil)
    await p.click('#bYolBildir');
    await p.waitForSelector('#ovBildir.open');
    dogrula(!(await acikMi(A, '#cekmece.acik')), 'özelliğe dokununca yaprak kapanmalı');
    await p.goBack();
    await p.waitForFunction(() => !document.querySelector('.ov.open'));
    dogrula(!(await acikMi(A, '#cekmece.acik')), 'geri tuşu ana ekrana dönmeli');
    await anaEkran(A);
    hataYok(A);
  });

  // ───────────── kurucu: komutan seçenekleri, Konvoyu izle ─────────────
  await bolum('kurucu', async () => {
    const p = A.page;
    await anaEkran(A);
    dogrula((await ayarYeri(A)) === 'ayarlar', "kurucuda Bilgi notu biçimi Ayarlar'da olmalı");

    // Yola çık: komutan seçenekleri, sırasıyla; seçilen satırın kendi işi açılır
    const S = await yolaCikAc(A);
    dogrula(JSON.stringify(S) === JSON.stringify(KOMUTAN_SECENEK), 'kurucunun seçenekleri: ' + JSON.stringify(S));
    await resim(A, 'yolacik', 'kurucu');
    await p.click('#ovYolaCik [data-satir="bDuzenle"]');
    await p.waitForSelector('#ovDz.open');
    dogrula(!(await acikMi(A, '#ovYolaCik.open')), 'seçim penceresi seçimden sonra kapanmalı');
    await anaEkran(A);
    await yolaCikAc(A);
    await p.click('#ovYolaCik [data-satir="bHizli"]');
    await p.waitForSelector('#ovHizli.open');
    await anaEkran(A);

    // Konvoyu izle, kimse intikal yürütmüyorken: Konvoy durumu açılır, Harekât Merkezi ve Hız ihlalleri düğmeleri var; izleme
    // açılmaz, ana ekranda "İntikali başlat" kalır (komutan intikali sonradan kendisi başlatabilsin)
    dogrula(!(await izlemeDurumu(A)).izliyor, 'başlangıçta izleme kapalı olmalı');
    await konvoyuIzle(A);
    await p.waitForSelector('#ovKd.open .p-alt [data-is="hm"]');
    const d = await kdAltDugmeler(A);
    dogrula(d.join() === 'hm,hz', 'kurucunun Konvoy durumu düğmeleri: ' + d.join());
    await olmamali(async () => (await izlemeDurumu(A)).izliyor, 'canlı intikal yokken Konvoyu izle izlemeyi açmamalı');
    dogrula((await A.depoOku('it_izle')) !== 1, 'canlı intikal yokken izleme tercihi yazılmamalı');
    await resim(A, 'kd', 'kurucu');
    await p.click('#ovKd [data-is="hm"]');
    await p.waitForSelector('#hxOv.open');
    await pencereKapat(A, 'hxOv');
    dogrula(await acikMi(A, '#ovKd.open'), 'Harekât Merkezi kapanınca Konvoy durumu açık kalmalı');
    await p.click('#ovKd [data-is="hz"]');
    await p.waitForSelector('#ovHz.open');
    await anaEkran(A);
    dogrula(await acikMi(A, '#bStart:not(.stop)'), 'ana ekranda "İntikali başlat" görünmeli');

    // başka bir telefon intikali yürütürken: Konvoyu izle uzaktan izlemeyi kendiliğinden açar
    const B = await telefon('B', { hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.muhabere }) });
    try {
      const onceki = (sunucu.satir(kanal, '') || {}).t || '';
      await intikalBaslat(B);
      await bekleSatir(() => {
        const r = sunucu.satir(kanal, '');
        return !!r && r.t !== onceki;
      }, 'B telefonunun canlı yayını sunucuya yazılmalı');
      await konvoyuIzle(A);
      await p.waitForFunction(() => document.body.classList.contains('komutan'));
      dogrula(await izlemeBasladi(A), 'başka telefon yürütürken Konvoyu izle uzaktan izlemeyi açmalı');
      dogrula(!(await acikMi(A, '#ovHesap.open')), 'hesap penceresi açılmamalı');
      await anaEkran(A);
      // izlerken yeniden: izleme sürer, ikinci kez kurulmaz
      await konvoyuIzle(A);
      dogrula(await izlemeBasladi(A), 'ikinci dokunuşta izleme sürmeli');
      await anaEkran(A);
      await intikalDurdur(B);
      hataYok(B);
    } finally {
      await B.kapat();
    }

    // intikali yürüten telefon: Konvoyu izle takibi durdurmaz, izleme kipine geçmez
    await izlemedenCik(A);
    await intikalBaslat(A);
    await konvoyuIzle(A);
    await olmamali(
      async () => (await izlemeDurumu(A)).izliyor || (await A.page.evaluate(() => localStorage.getItem('it_takip'))) !== '1',
      'takipteyken Konvoyu izle takibi durdurmamalı, izleme kipine geçmemeli'
    );
    dogrula(await acikMi(A, '#bStart.stop'), 'takip düğmesi "durdur" kalmalı');
    await anaEkran(A);
    await intikalDurdur(A);
    // bu bölümdeki intikaller çoktan bitmiş sayılsın: ana satır iki saat önce yazılmış olur (sonraki bölümlerde canlı intikal yok)
    const ana = sunucu.satir(kanal, '');
    if (ana) ana.t = new Date(Date.now() - 2 * 3600e3).toISOString().replace('Z', '+00:00');
    hataYok(A);
  });

  // ───────────── subay (kurucu değil, onay yetkilisi değil): komutan seçenekleri ─────────────
  await bolum('subay', async () => {
    const S = await telefon('S', { hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.bolukKomutani }) });
    try {
      await cekmeceAc(S);
      dogrula((await ayarYeri(S)) === 'ayarlar', "subayda Bilgi notu biçimi Ayarlar'da olmalı");
      const g = await gorunenSatirlar(S, 'konvoy');
      dogrula(g.includes('bHm') && !g.includes('bHz'), 'subayın Konvoy grubu (hız ihlalleri yalnız yetkiliye): ' + g.join(','));
      await cekmeceKapat(S);
      const L = await yolaCikAc(S);
      dogrula(JSON.stringify(L) === JSON.stringify(KOMUTAN_SECENEK), 'subayın seçenekleri: ' + JSON.stringify(L));
      await anaEkran(S);
      await konvoyuIzle(S);
      await S.page.waitForSelector('#ovKd.open .p-alt [data-is="hm"]');
      const d = await kdAltDugmeler(S);
      dogrula(d.join() === 'hm', 'subayın Konvoy durumu düğmeleri (hız ihlalleri yalnız yetkiliye): ' + d.join());
      await anaEkran(S);
      hataYok(S);
    } finally {
      await S.kapat();
    }
  });

  // ───────────── sürücü (nişancı): personel seçenekleri ─────────────
  await bolum('surucu', async () => {
    const D = await telefon('D', { hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.nisanci }) });
    try {
      const p = D.page;
      await cekmeceAc(D);
      const k = await gorunenGruplar(D);
      dogrula(k.length === GRUPLAR.length, 'sürücüde de aynı gruplar olmalı: ' + JSON.stringify(k));
      const sg = await gorunenSatirlar(D);
      dogrula(!sg.includes('bYon') && !sg.includes('bHz') && !sg.includes('bAyar'), 'sürücüde yetkili işleri görünmemeli: ' + sg.join(','));
      dogrula((await ayarYeri(D)) === 'gelismis', "sürücüde Bilgi notu biçimi Gelişmiş'e inmeli");
      await resim(D, 'tumu', 'surucu');
      await menuSec(D, 'bIzl', { yol: 'cekmece' });
      await p.waitForSelector('#ovIzl.open');
      const L = await yolaCikAc(D);
      dogrula(JSON.stringify(L) === JSON.stringify(PERSONEL_SECENEK), 'sürücünün seçenekleri: ' + JSON.stringify(L));
      await resim(D, 'yolacik', 'surucu');
      await p.click('#ovYolaCik [data-satir="bAracKatil"]');
      await p.waitForSelector('#ovArac.open');
      await anaEkran(D);
      await konvoyuIzle(D);
      const d = await kdAltDugmeler(D);
      dogrula(d.join() === '', 'sürücüde Konvoy durumunun altında düğme olmamalı (Harekât Merkezi komutana): ' + d.join());
      await olmamali(async () => (await izlemeDurumu(D)).izliyor, 'canlı intikal yokken sürücüde de izleme açılmamalı');
      await resim(D, 'kd', 'surucu');
      await anaEkran(D);
      hataYok(D);
    } finally {
      await D.kapat();
    }
  });

  // ───────────── tek seçenek: kurucu "Araca katıl"ı yetkililere ayırmış → sürücüde iş doğrudan açılır ─────────────
  await bolum('tek-secenek', async () => {
    const gor = { bAracKatil: 'yetkili' };
    sunucu.ayarYaz(kanal, { gor });
    const T = await telefon('T', { hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.surucu }), depo: { it_ayar: { gor } } });
    try {
      const p = T.page;
      await cekmeceAc(T);
      dogrula(await p.evaluate(() => document.getElementById('bAracKatil').hidden), 'Yönetim ayarıyla "Araca katıl" gizli olmalı');
      dogrula(!(await gorunenSatirlar(T)).includes('bAracKatil'), 'gizli özellik yaprakta görünmemeli');
      await anaEkran(T);
      await p.evaluate(() => window.yolaCik());
      await p.waitForSelector('#ovGorev.open');
      dogrula(!(await acikMi(T, '#ovYolaCik')), 'tek seçenekte seçim penceresi açılmamalı');
      await anaEkran(T);
      hataYok(T);
    } finally {
      sunucu.ayarYaz(kanal, { gor: {} });
      await T.kapat();
    }
  });

  // ───────────── komutan telefonu yoldaki konvoyu kendiliğinden izler (v244) ─────────────
  await bolum('oto-izle', async () => {
    // öbür bölümlerin hesaplarıyla çakışmasın diye ayrı (uydurma) kişiler
    const yazici = {
        rutbe: 'Astsb.Kd.Çvş.',
        sinif: 'Mu.',
        adi: 'Okan',
        soyadi: 'Tuna',
        bl: "3'üncü Bölük",
        tk: "1'inci Takım",
        gorev: 'Muhabere'
      },
      takimK = {
        rutbe: 'Ütğm.',
        sinif: 'Tnk.',
        adi: 'Cengiz',
        soyadi: 'Ertan',
        bl: "3'üncü Bölük",
        tk: 'Bölük Karargâhı',
        gorev: 'Bölük Komutanı'
      },
      erbas = { rutbe: 'Uzm.Çvş.', sinif: '', adi: 'Cem', soyadi: 'Arslan', bl: "3'üncü Bölük", tk: "2'nci Takım", gorev: 'Sürücü' };
    const B = await telefon('B2', { hesap: hazirHesap(sunucu, kurulum, { profil: yazici }) });
    let K = null,
      D = null;
    try {
      const onceki = (sunucu.satir(kanal, '') || {}).t || '';
      await intikalBaslat(B);
      await bekleSatir(() => {
        const r = sunucu.satir(kanal, '');
        return !!r && r.t !== onceki;
      }, 'B telefonunun canlı yayını sunucuya yazılmalı');
      // subay telefonu açılınca (açılıştan ≈4 sn sonra) izleme kendiliğinden başlar; hesap penceresi açılmaz
      // komutan konvoydan ≈160 km ötede; telefonu her saniye konum alır
      K = await telefon('K', { hesap: hazirHesap(sunucu, kurulum, { profil: takimK }), konum: [38.35, 33.6] });
      await K.page.waitForFunction(() => document.body.classList.contains('komutan'), null, { timeout: 20000 });
      dogrula(await izlemeBasladi(K), 'komutan telefonunda izleme kendiliğinden açılmalı');
      dogrula(+(await K.depoOku('it_izleOto')) > 0, 'kendiliğinden açılan izleme işaretlenmeli');
      dogrula(!(await acikMi(K, '#ovHesap.open')), 'hesap penceresi açılmamalı');
      const ilk = (await metinOku(K, '#anaYol span')).trim();
      dogrula(ilk === 'İzlemeyi bırak', 'ana ekranın ilk düğmesi "İzlemeyi bırak" olmalı: ' + ilk);
      await resim(K, 'oto-izle', 'komutan');
      /* harita konvoydadır ve orada kalır (v256): önceden komutanın kendi konumu haritayı hemen geri çekiyor, konvoy yeniden yayın yapana dek
         (izlenen telefon kilitliyse hiç) araç ekranda görünmüyordu */
      const aracNerede = () =>
        K.page.evaluate(() => {
          const i = document.querySelector('.arac-isaret.hrt-izle');
          if (!i) return 'araç işareti yok';
          const r = i.getBoundingClientRect(),
            y = r.top + r.height / 2,
            x = r.left + r.width / 2,
            ust = document.getElementById('ustKap').getBoundingClientRect().bottom,
            alt = document.getElementById('panel').getBoundingClientRect().top;
          return x > 0 && x < innerWidth && y > ust && y < alt ? '' : 'araç ekranın dışında: ' + [x, y, ust, alt].map(Math.round);
        });
      const gorunur = t => K.page.locator('#fOrtala').evaluate((e, v) => (getComputedStyle(e).visibility === 'visible') === v, t);
      for (let i = 0; i < 12; i++) {
        const s = await aracNerede();
        dogrula(!s, 'izleme açılınca harita konvoyda kalmalı (' + i / 2 + ' sn): ' + s);
        await K.page.waitForTimeout(500);
      }
      dogrula(await gorunur(false), 'harita aracı izlerken "Araca dön" görünmemeli');
      // kaydırılan harita bakılan yerde kalır; "Araca dön" araca getirir
      const orta = await K.page.evaluate(() => {
        const u = document.getElementById('ustKap').getBoundingClientRect().bottom,
          a = document.getElementById('panel').getBoundingClientRect().top;
        return Math.round(u + (a - u) * 0.3);
      });
      await dokunSurukle(K, [330, orta], [30, orta], { sure: 250 });
      await K.page.waitForFunction(() => getComputedStyle(document.getElementById('fOrtala')).visibility === 'visible');
      await K.page.waitForTimeout(2500);
      dogrula(!!(await aracNerede()), 'kaydırılan harita kendiliğinden araca sıçramamalı');
      await K.page.locator('#fOrtala').tap();
      await K.page.waitForFunction(() => getComputedStyle(document.getElementById('fOrtala')).visibility === 'hidden');
      await K.page.waitForTimeout(1200);
      const donunce = await aracNerede();
      dogrula(!donunce, '"Araca dön" haritayı araca getirmeli: ' + donunce);
      // sürücü telefonunda kendiliğinden izleme yok
      D = await telefon('D2', { hesap: hazirHesap(sunucu, kurulum, { profil: erbas }) });
      await anaEkran(D);
      await olmamali(async () => (await izlemeDurumu(D)).izliyor, 'sürücü telefonunda izleme kendiliğinden açılmamalı', 7000);
      // komutan izlemeyi bırakınca aynı intikal için yeniden açılmaz (uygulama öne gelince de)
      await K.page.click('#anaYol');
      await K.page.waitForFunction(() => !document.body.classList.contains('komutan'));
      await K.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await olmamali(async () => (await izlemeDurumu(K)).izliyor, 'bırakılan izleme aynı intikal için yeniden açılmamalı', 4000);
      dogrula((await K.depoOku('it_izleOto')) == null, 'bırakınca kendiliğinden izleme işareti silinmeli');
      await intikalDurdur(B);
      hataYok(K);
      hataYok(D);
      hataYok(B);
    } finally {
      await B.kapat();
      if (K) await K.kapat();
      if (D) await D.kapat();
    }
    // bu bölümün intikali bitmiş sayılsın (sonraki bölümlerde canlı intikal yok)
    const ana = sunucu.satir(kanal, '');
    if (ana) ana.t = new Date(Date.now() - 2 * 3600e3).toISOString().replace('Z', '+00:00');
  });

  // ───────────── hesapsız telefon: Konvoyu izle hesap sormaz, izlemeyi açmaz ─────────────
  await bolum('hesapsiz', async () => {
    const E = await telefon('E');
    try {
      const p = E.page;
      // açılışta hesap bir kez sorulur (230 hesapIlk); kapatılınca yeniden sorulmaz
      await p.waitForSelector('#ovHesap.open');
      await pencereKapat(E, 'ovHesap');
      await anaEkran(E);
      await konvoyuIzle(E);
      await olmamali(
        async () => (await acikMi(E, '#ovHesap.open')) || (await izlemeDurumu(E)).izliyor,
        'hesapsız telefonda Konvoyu izle hesap penceresi açmamalı, izlemeyi başlatmamalı'
      );
      dogrula((await E.depoOku('it_izle')) !== 1, 'hesapsız telefonda izleme tercihi yazılmamalı');
      dogrula(await acikMi(E, '#ovKd.open'), 'Konvoy durumu açık kalmalı');
      await anaEkran(E);
      dogrula(!(await p.evaluate(() => document.body.classList.contains('komutan'))), 'izleme kipine geçilmemeli');
      hataYok(E);
    } finally {
      await E.kapat();
    }
  });

  // ───────────── arama: her özellik adıyla ve eski sözcüklerle bulunur; üstteki yer aramasında da çıkar ─────────────
  await bolum('arama', async () => {
    const p = A.page;
    await anaEkran(A);
    await cekmeceAc(A);
    dogrula(await p.locator('#ckAra').isVisible(), 'arama kutusu hep görünmeli');
    const gorunur = id =>
      p.waitForFunction(
        i => {
          const b = document.getElementById(i);
          return !b.classList.contains('menu-elendi') && b.getClientRects().length > 0 && !b.closest('details:not([open])');
        },
        id,
        { timeout: 5000 }
      );
    for (const id of GRUPLAR.flatMap(x => x[2]).concat(YALNIZ_ARAMADA)) {
      await menudeAra(A, await metinOku(A, '#' + id + ' .satir-ad'));
      await gorunur(id);
    }
    // eski sözcükler de bulur
    for (const [soz, id] of [
      ['uzaktan izle', 'bKonvoyIzle'],
      ['konvoy durumu', 'bKonvoyIzle'],
      ['yeni konvoy', 'bHizli'],
      ['yeni intikal', 'bDuzenle'],
      ['davet linki', 'bAracDavet'],
      ['araca katil', 'bAracKatil'],
      ['hareket izni', 'bGorev'],
      ['mola ver', 'bKonak'],
      ['gece konakla', 'bKonak'],
      ['kaza', 'bYolBildir']
    ]) {
      await menudeAra(A, soz);
      await gorunur(id);
    }
    await resim(A, 'menu', 'ara');
    // aramada ne işe yaradığı da yazılır; Esc önce aramayı temizler, bütün özellikler geri gelir
    dogrula(await p.locator('#bYolBildir .satir-alt').isVisible(), 'aramada açıklama görünmeli');
    await p.keyboard.press('Escape');
    dogrula(
      (await p.inputValue('#ckAra')) === '' && (await gorunenGruplar(A)).length === GRUPLAR.length,
      'Esc aramayı temizlemeli, gruplar geri gelmeli'
    );
    dogrula(await acikMi(A, '#cekmece.acik'), 'Esc önce yalnız aramayı temizlemeli');
    // bulunan özellik kendi işini açar
    await menudeAra(A, 'konvoy durumu');
    await gorunur('bKonvoyIzle');
    await p.click('#bKonvoyIzle');
    await p.waitForSelector('#ovKd.open');
    await anaEkran(A);
    // yapraktaki arama satırı: yer aranırken özellik de bulunur ve açılır
    await p.click('#araAc');
    await p.waitForSelector('#ovAra.open');
    dogrula(
      await p.evaluate(() => document.activeElement && document.activeElement.id === 'mAra'),
      'arama çubuğuna dokununca yazı kutusu odaklanmalı'
    );
    await p.fill('#mAra', 'mesafe ölç');
    await p.waitForSelector('#mAraSon [data-is="ozellik"][data-id="bOlc"]');
    await p.fill('#mAra', 'yolda bildir');
    await p.click('#mAraSon [data-is="ozellik"][data-id="bYolBildir"]');
    await p.waitForSelector('#ovBildir.open');
    dogrula(!(await acikMi(A, '#ovAra.open')), 'özellik açılınca arama kapanmalı');
    await anaEkran(A);
    hataYok(A);
  });

  // ───────────── eski kimlikler: menuSec ile (doğrudan ve çekmece üzerinden) çalışır ─────────────
  await bolum('eski-kimlik', async () => {
    const p = A.page;
    for (const [id, pencere, yol] of [
      [MENU.konvoyDurumu, '#ovKd', 'kimlik'],
      [MENU.izinliIntikal, '#ovGorev', 'kimlik'],
      [MENU.hizIhlalleri, '#ovHz', 'kimlik'],
      [MENU.hizliKonvoy, '#ovHizli', 'cekmece'],
      [MENU.guzergah, '#ovDz', 'cekmece'],
      [MENU.harekatMerkezi, '#hxOv', 'cekmece'],
      [MENU.hesaplar, '#ovIzl', 'cekmece'],
      [MENU.konvoyuIzle, '#ovKd', 'cekmece']
    ]) {
      await anaEkran(A);
      await menuSec(A, id, { yol });
      await p.waitForSelector(pencere + '.open');
    }
    await anaEkran(A);
    // izleme açık kaldıysa kapat (sonraki sınamalar ana ekranda "İntikali başlat"ı görsün)
    await izlemedenCik(A);
    hataYok(A);
  });
} finally {
  const engel = sunucu.istekBul(k => k.engellendi);
  if (engel.length)
    sonuclar.push({
      ad: 'dış istek',
      durum: 'KALDI',
      hata: new Error('taklit edilmeyen dış istek: ' + engel.map(k => k.ad + k.yol).join(' '))
    });
  if (sunucu.uyarilar.length)
    sonuclar.push({ ad: 'sahte sunucu', durum: 'KALDI', hata: new Error('uyarı: ' + sunucu.uyarilar.join(' | ')) });
  await A.kapat();
  await tarayici.close();
  await dunya.kapat();
}
const kalan = sonuclar.filter(s => s.durum !== 'GEÇTİ');
for (const s of kalan) console.error('\n' + s.ad + ':', s.hata);
console.log('\n' + (sonuclar.length - kalan.length) + '/' + sonuclar.length + ' bölüm geçti · ekran görüntüleri: ' + EKRAN);
process.exit(kalan.length ? 1 : 0);
