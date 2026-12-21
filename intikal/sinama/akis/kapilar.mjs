// sinama/akis/kapilar.mjs — menünün kutuları ve sayfaları, "Yola çık" ve "Konvoyu izle" (sahte sunucuyla, çok telefonlu):
//   Kutular        menü (v246) tek ekrana sığan on kutudur; kutu ya işi doğrudan açar (Yolda bildir, Sesli asistan) ya da kısa bir
//                  sayfa açar. Sayfada tek iş varsa kutu onu doğrudan açar. "‹ Menü", geri tuşu ve Esc kutulara döndürür.
//   "Yola çık"     güzergah hazır değilken ana düğmenin açtığı seçenekler, role göre (komutan: Hızlı konvoy, Güzergahı düzenle, Araç
//                  ekle, Bu telefon bir araçta (v244), İzinli intikal; personel: Bu telefon bir araçta, İzinli intikal); kullanıcıya
//                  kapalı satır seçenek olmaz; tek seçenek kalınca iş doğrudan açılır.
//   "Konvoyu izle" Konvoy durumu açılır; başka bir telefon intikali şu an yürütüyorsa, intikal yürütmeyen, hesabı olan telefonda
//                  uzaktan izleme kendiliğinden başlar (takip durdurulmaz, hesap penceresi açılmaz); kimse yürütmüyorsa izleme
//                  açılmaz ("İntikali başlat" gizlenmez). Pencerenin altında komutana Harekât Merkezi (yetkiliye Hız ihlalleri).
//   Arama          başlıktaki büyüteç: her satır adıyla ve eski sözcüklerle bulunur.
//   Komutan telefonu (kurucu, onay yetkilisi, subay) başka telefonun yürüttüğü intikali açılışta kendiliğinden izler (v244);
//   sürücüde açılmaz; elle bırakılan izleme aynı intikal için yeniden açılmaz (oto-izle).
// Koş: node sinama/akis/kapilar.mjs
//   --bolum=kurucu,arama   yalnız bu bölümler          --ekran=<klasör>   ekran görüntülerinin yeri (varsayılan: sinama/cikti/kapilar)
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
  menuSayfaAc,
  menudeAra,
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
  ['bAracKatil', 'Bu telefon bir araçta', 'Konvoyda araç olarak görünün'],
  ['bGorev', 'İzinli intikal oluştur', 'Göreve çıkış başvurusu']
];
const PERSONEL_SECENEK = [
  ['bAracKatil', 'Bu telefon bir araçta', 'Araca katıl; izin yoksa başvuru kendiliğinden açılır'],
  ['bGorev', 'İzinli intikal oluştur', 'Göreve çıkış başvurusu']
];
// Menünün kutuları, sırasıyla: [sayfa ya da işin kimliği, ad]
const KUTULAR = [
  ['yol', 'Yeni intikal'],
  ['konvoy', 'Konvoy'],
  ['harita', 'Harita'],
  ['konum', 'Konumum'],
  ['bYolBildir', 'Yolda bildir'],
  ['bAsistan', 'Sesli asistan'],
  ['kisi', 'Kişiler'],
  ['form', 'Formlar'],
  ['rapor', 'Raporlar'],
  ['ayar', 'Ayarlar']
];
// Kurucunun gördüğü sayfalar (Bildirimler satırı yalnız bildirim açık değilken görünür: sınama telefonunda izin yok)
const SAYFALAR = {
  yol: ['bHizli', 'bDuzenle', 'bYonDegis', 'bGorev'],
  konvoy: ['bKonvoyIzle', 'bHm', 'bHz', 'bAracDavet', 'bAracKatil'],
  harita: ['bYerAra', 'bKatman', 'bYt', 'bOlc', 'bPoi', 'bFit', 'bFollow', 'bGG', 'bIndir'],
  konum: ['bCanli', 'bKonumBildir', 'bIzci'],
  kisi: ['bIzl', 'bYon'],
  form: ['bForm', 'bKural'],
  rapor: ['bRapor', 'bKart', 'bTk'],
  ayar: ['bSes', 'bYonT', 'bSesSec', 'bBildM', 'bGuvMod', 'bAyar']
};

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
// Menüde o an görünen satırlar, yukarıdan aşağı (kapalı Gelişmiş'teki, gizli ve aramayla elenen hariç; kapalı <details> içeriği
// tarayıcıda yine kutu üretir, bu yüzden ayrıca bakılır)
const gorunenSatirlar = T =>
  T.page.evaluate(() =>
    [...document.querySelectorAll('#ovMenu .satir')]
      .filter(b => b.getClientRects().length && !b.closest('details:not([open])'))
      .map(b => b.id)
  );
// Görünen kutular: [sayfa ya da kimlik, ad]
const gorunenKutular = T =>
  T.page.evaluate(() =>
    [...document.querySelectorAll('#menuKutu .menu-kutu')]
      .filter(b => b.getClientRects().length)
      .map(b => [b.dataset.sayfa || b.id, b.querySelector('.satir-ad').textContent])
  );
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
/** Menüden (Konvoy → Konvoyu izle) Konvoy durumunu açar. */
async function konvoyuIzle(T) {
  await menuSec(T, MENU.konvoyuIzle, { yol: 'cekmece' });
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
  // ───────────── kutular: tek ekran, sayfalar, geri dönüş yolları ─────────────
  await bolum('kutular', async () => {
    const p = A.page;
    await anaEkran(A);
    await cekmeceAc(A);
    const k = await gorunenKutular(A);
    dogrula(JSON.stringify(k) === JSON.stringify(KUTULAR), 'menünün kutuları: ' + JSON.stringify(k));
    dogrula(!(await gorunenSatirlar(A)).length, 'ilk ekranda yalnız kutular olmalı: ' + (await gorunenSatirlar(A)).join(','));
    const boy = await p.evaluate(() => {
      const g = document.getElementById('ovMenu');
      return [g.scrollHeight, g.clientHeight];
    });
    dogrula(boy[0] <= boy[1] + 1, 'kutular kaydırmadan sığmalı: ' + boy.join(' > '));
    await resim(A, 'menu', 'kutular');
    for (const [sayfa, satirlar] of Object.entries(SAYFALAR)) {
      await menuSayfaAc(A, sayfa);
      const g = await gorunenSatirlar(A);
      dogrula(JSON.stringify(g) === JSON.stringify(satirlar), sayfa + ' sayfası: ' + g.join(','));
      const ad = KUTULAR.find(x => x[0] === sayfa)[1];
      dogrula((await metinOku(A, '#mBaslik')) === ad, 'sayfanın başlığı: ' + (await metinOku(A, '#mBaslik')));
      const bos = await p.evaluate(() =>
        [...document.querySelectorAll('.menu-grup.acik .satir')]
          .filter(b => b.getClientRects().length && !b.closest('details') && !b.querySelector('.satir-alt').textContent.trim())
          .map(b => b.id)
      );
      dogrula(!bos.length, 'ne işe yaradığı yazılmamış satır: ' + bos.join(','));
      await resim(A, 'menu', sayfa);
    }
    // sayfadan dönüş: "‹ Menü", telefonun geri tuşu, Esc; menü açık kalır, bir kez daha Esc menüyü kapatır
    const kutularda = () => p.waitForFunction(() => document.getElementById('mBaslik').textContent === 'Menü' && !!document.querySelector('#cekmece.acik'));
    await menuSayfaAc(A, 'harita');
    await p.click('#mGeri');
    await kutularda();
    await menuSayfaAc(A, 'harita');
    await p.goBack();
    await kutularda();
    await menuSayfaAc(A, 'ayar');
    await p.keyboard.press('Escape');
    await kutularda();
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('#cekmece.acik'));
    // sayfada kapatılan menü yeniden kutularla açılır
    await menuSayfaAc(A, 'rapor');
    await cekmeceKapat(A);
    await cekmeceAc(A);
    dogrula(JSON.stringify(await gorunenKutular(A)) === JSON.stringify(KUTULAR), 'menü yeniden kutularla açılmalı');
    // iş kutusu işini doğrudan açar
    await p.click('#bYolBildir');
    await p.waitForSelector('#ovBildir.open');
    dogrula(!(await acikMi(A, '#cekmece.acik')), 'iş kutusu menüyü kapatmalı');
    // canlı konum paylaşılırken Konumum kutusu söyler; paylaşılmıyorken etiket yok
    await anaEkran(A);
    await cekmeceAc(A);
    dogrula(!(await acikMi(A, '#menuKutu [data-sayfa="konum"] [data-durum]:not([hidden])')), 'paylaşım yokken Konumum kutusunda etiket olmamalı');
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
      await menuSayfaAc(S, 'konvoy');
      dogrula((await ayarYeri(S)) === 'ayarlar', "subayda Bilgi notu biçimi Ayarlar'da olmalı");
      const g = await gorunenSatirlar(S);
      dogrula(g.includes('bHm') && !g.includes('bHz'), 'subayın Konvoy sayfası (hız ihlalleri yalnız yetkiliye): ' + g.join(','));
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
      const k = await gorunenKutular(D);
      dogrula(JSON.stringify(k) === JSON.stringify(KUTULAR), 'sürücüde de aynı kutular olmalı: ' + JSON.stringify(k));
      dogrula((await ayarYeri(D)) === 'gelismis', "sürücüde Bilgi notu biçimi Gelişmiş'e inmeli");
      await resim(D, 'menu', 'surucu');
      // sayfada tek iş varsa kutu onu doğrudan açar (sürücüde Kişiler: yalnız Hesaplar ve izleyenler)
      await p.click('#menuKutu [data-sayfa="kisi"]');
      await p.waitForSelector('#ovIzl.open');
      dogrula(!(await acikMi(D, '#cekmece.acik')), 'tek işli kutu menüyü kapatmalı');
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

  // ───────────── tek seçenek: kurucu "Bu telefon bir araçta"yı yetkililere ayırmış → sürücüde iş doğrudan açılır ─────────────
  await bolum('tek-secenek', async () => {
    const gor = { bAracKatil: 'yetkili' };
    sunucu.ayarYaz(kanal, { gor });
    const T = await telefon('T', { hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.surucu }), depo: { it_ayar: { gor } } });
    try {
      const p = T.page;
      await menuSayfaAc(T, 'konvoy');
      dogrula(
        await p.evaluate(() => document.getElementById('bAracKatil').hidden),
        'Yönetim ayarıyla "Bu telefon bir araçta" gizli olmalı'
      );
      dogrula(!(await gorunenSatirlar(T)).includes('bAracKatil'), 'gizli satır sayfada görünmemeli');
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
    const yazici = { rutbe: 'Astsb.Kd.Çvş.', sinif: 'Mu.', adi: 'Okan', soyadi: 'Tuna', bl: "3'üncü Bölük", tk: "1'inci Takım", gorev: 'Muhabere' },
      takimK = { rutbe: 'Ütğm.', sinif: 'Tnk.', adi: 'Cengiz', soyadi: 'Ertan', bl: "3'üncü Bölük", tk: 'Bölük Karargâhı', gorev: 'Bölük Komutanı' },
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
      K = await telefon('K', { hesap: hazirHesap(sunucu, kurulum, { profil: takimK }) });
      await K.page.waitForFunction(() => document.body.classList.contains('komutan'), null, { timeout: 20000 });
      dogrula(await izlemeBasladi(K), 'komutan telefonunda izleme kendiliğinden açılmalı');
      dogrula(+(await K.depoOku('it_izleOto')) > 0, 'kendiliğinden açılan izleme işaretlenmeli');
      dogrula(!(await acikMi(K, '#ovHesap.open')), 'hesap penceresi açılmamalı');
      const ilk = (await metinOku(K, '#anaYol span')).trim();
      dogrula(ilk === 'İzlemeyi bırak', 'ana ekranın ilk düğmesi "İzlemeyi bırak" olmalı: ' + ilk);
      await resim(K, 'oto-izle', 'komutan');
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

  // ───────────── arama: her satır adıyla ve eski sözcüklerle bulunur; kutulara dönünce arama kapanır ─────────────
  await bolum('arama', async () => {
    const p = A.page;
    await anaEkran(A);
    await cekmeceAc(A);
    dogrula(!(await p.locator('#ckAra').isVisible()), 'arama kutusu kapalı başlamalı (büyüteçle açılır)');
    const gorunur = id =>
      p.waitForFunction(
        i => {
          const b = document.getElementById(i);
          return !b.classList.contains('menu-elendi') && b.getClientRects().length > 0 && !b.closest('details:not([open])');
        },
        id,
        { timeout: 5000 }
      );
    for (const id of [...Object.values(SAYFALAR).flat(), 'bYolBildir', 'bAsistan']) {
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
      ['kaza', 'bYolBildir']
    ]) {
      await menudeAra(A, soz);
      await gorunur(id);
    }
    await resim(A, 'menu', 'ara');
    // Esc önce aramayı kapatır; kutular geri gelir
    await p.keyboard.press('Escape');
    dogrula(JSON.stringify(await gorunenKutular(A)) === JSON.stringify(KUTULAR), 'arama kapanınca kutular geri gelmeli');
    // bulunan satır kendi işini açar
    await menudeAra(A, 'konvoy durumu');
    await gorunur('bKonvoyIzle');
    await p.click('#bKonvoyIzle');
    await p.waitForSelector('#ovKd.open');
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
