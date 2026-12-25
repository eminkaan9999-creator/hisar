// gorev alanı sınaması: kontrol formu (doldur → gönder → liste → ayrıntı → onay → Form 110 çıktısı), yarım kalan form,
// izinli intikal başvurusu (adım denetimleri → gönder → düzeltme → yeniden gönder → hareket izni), form kodu ile şablon
// yükleme, harekât merkezi (verisiz / verili, yatay), yetkisiz kişi, uzun adlarla taşma denetimi.
//
//   node sinama/akis/gorev.mjs                       → bütün bölümler
//   node sinama/akis/gorev.mjs form,gorev            → yalnız verilen bölümler (form taslak gorev kod hm yetkisiz uzun)
//   --en=360x640                                     → telefon ekranı (varsayılan 390x844)
//   --ekran=<klasör>                                 → her durumun ekran görüntüsü: <ekran>-<durum>-<genişlik>.png
//   --pdf=<klasör>                                   → Form 110 çıktısının PDF'i (yazdırma görünümü)
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  menuSec,
  MENU,
  KISILER,
  bekle,
  dogrula,
  satirCoz,
  pencereKapat,
  sohbetAc,
  intikalBaslat,
  konumYurut,
  aracOlarakKatil
} from '../dunya.mjs';

const arg = process.argv.slice(2);
const sec = (ad, varsay) => (arg.find(a => a.startsWith('--' + ad + '=')) || '').split('=')[1] || varsay;
const [EN, BOY] = sec('en', '390x844').split('x').map(Number);
const EKRAN = sec('ekran', ''),
  PDF = sec('pdf', '');
const BOLUM = (arg.find(a => !a.startsWith('--')) || 'form,taslak,gorev,kod,hm,yetkisiz,uzun').split(',');
if (EKRAN) fs.mkdirSync(EKRAN, { recursive: true });
if (PDF) fs.mkdirSync(PDF, { recursive: true });
const yaz = m => console.log(m);

// Sınama şablonları (uydurma): Form 110 benzeri ve iki maddelik Ek-4 benzeri
const F110 = {
  id: 'f110',
  kisa: 'Form 110',
  ad: 'TEKERLEKLİ ARAÇ GÜNLÜK GÖREV VE KORUYUCU BAKIM FORMU (DENEME)',
  uyari: 'Arızalı madde varsa araç hareket etmez.',
  bakim: ['Çıkış', 'Yol', 'Dönüş'],
  cikti: 'f110',
  alanlar: [
    { k: 'plaka', ad: 'Plaka', oto: 'plaka' },
    { k: 'tip', ad: 'Araç tipi', oto: 'tip' },
    { k: 'surucu', ad: 'Sürücü', oto: 'ben' },
    { k: 'tarih', ad: 'Tarih', oto: 'tarih' },
    { k: 'saat', ad: 'Saat', oto: 'saat', tip: 'saat' },
    { k: 'km', ad: 'Kilometre', tip: 'sayi' }
  ],
  secenek: [
    { k: 'ok', ad: '✓ Uygun' },
    { k: 'x', ad: '✗ Arızalı', kotu: 1 },
    { k: 'g', ad: '⊗ Giderildi' }
  ],
  bolumler: [
    {
      ad: 'A. Motor ve aktarma',
      maddeler: [{ t: 'Motor yağ seviyesi' }, { t: 'Soğutma suyu seviyesi' }, { t: 'Kayış gerginliği', hb: 1 }]
    },
    { ad: 'B. Lastik ve fren', maddeler: [{ t: 'Lastik hava basıncı ve diş derinliği' }, { t: 'Fren hidroliği ve el freni' }] }
  ],
  hbNot: '(HB) işaretli maddeler haftalık bakımda zorunludur.',
  talimat: { ad: 'Özel talimat', L: ['Emniyet kemeri takılacak.', 'Hız sınırına uyulacak.'] },
  fotolar: [{ ad: 'Ön', zorunlu: 1 }, { ad: 'Arka' }],
  ekler: [{ k: 'ilave', ad: 'İlave hususlar' }]
};
const EK4 = {
  id: 'ek4',
  kisa: 'Ek-4',
  ad: 'SÜRÜCÜ EMNİYET KONTROL LİSTESİ (DENEME)',
  secenek: [
    { k: 'e', ad: 'Evet' },
    { k: 'h', ad: 'Hayır', kotu: 1 }
  ],
  bolumler: [{ ad: 'Sürücü', maddeler: [{ t: 'Sürücü en az 6 saat dinlendi mi?' }, { t: 'Ehliyet ve araç belgeleri yanında mı?' }] }]
};
const PLAKA = '06 TNK 042';
// Uzun ad denemesi (~40 harf): şablon adı, kişi adı, plaka, araç tipi, güzergah
const UZUN = {
  id: 'uzn',
  kisa: 'Zırhlı Araç Sürüş Öncesi Emniyet Kontrolü',
  ad: 'TEKERLEKLİ ZIRHLI ARAÇ SÜRÜŞ ÖNCESİ EMNİYET VE KORUYUCU BAKIM KONTROL FORMU (DENEME)',
  alanlar: [
    { k: 'plaka', ad: 'Plaka', oto: 'plaka' },
    { k: 'surucu', ad: 'Sürücü', oto: 'ben' }
  ],
  secenek: [
    { k: 'e', ad: 'Uygun' },
    { k: 'h', ad: 'Arızalı', kotu: 1 }
  ],
  bolumler: [
    { ad: 'A. Motor, aktarma organları ve soğutma sistemi', maddeler: [{ t: 'Motor yağı, soğutma suyu ve hidrolik yağı seviyeleri' }] }
  ]
};
const UZUN_KISI = {
  rutbe: 'Uzm.Çvş.',
  sinif: '',
  adi: 'Abdurrahman Kemalettin',
  soyadi: 'Karaosmanoğlu',
  bl: "1'inci Bölük",
  tk: "2'nci Takım",
  gorev: 'Sürücü'
};
const UZUN_PLAKA = '06 TNK 042 KOMUTA ARACI (YEDEK KİRPİ II)';

// ── yardımcılar ──
// Süren geçiş canlandırmaları (sonsuz olanlar hariç) bitene dek bekler
async function sakin(t) {
  await t.page
    .waitForFunction(
      () => document.getAnimations().every(a => a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity),
      null,
      {
        timeout: 5000
      }
    )
    .catch(() => {});
}
// --ekran verildiyse o anki ekranı kaydeder
async function ekran(t, ad) {
  if (!EKRAN) return;
  await sakin(t);
  await t.page.screenshot({ path: path.join(EKRAN, ad + '-' + EN + '.png') });
}
// Telefondaki JPEG (sınama fotoğrafı): sayfanın bir parçasının görüntüsü
async function jpeg(t) {
  return t.page.screenshot({ type: 'jpeg', quality: 70, clip: { x: 0, y: 0, width: 320, height: 240 } });
}
// Dosya seçiciyi açan düğmeye basar, verilen dosyaları seçer
async function dosyaSec(t, secici, dosyalar) {
  const [fc] = await Promise.all([t.page.waitForEvent('filechooser'), t.page.click(secici)]);
  await fc.setFiles(dosyalar);
}
// Tuvalde parmakla imza atar
async function imzaAt(t, secici) {
  await t.page.locator(secici).scrollIntoViewIfNeeded();
  await sakin(t);
  const k = await t.page.locator(secici).boundingBox();
  const m = t.page.mouse;
  await m.move(k.x + 20, k.y + k.height * 0.7);
  await m.down();
  for (let i = 1; i <= 12; i++) await m.move(k.x + 20 + i * 14, k.y + k.height * (0.7 - 0.4 * Math.sin(i / 2)));
  await m.up();
}
// Ekran klavyesini benzetir: görünen alan (visualViewport) verilen piksel kadar kısalır; 0 → kapanır
async function klavye(t, px) {
  await t.page.evaluate(px => {
    const vv = window.visualViewport;
    if (px) Object.defineProperty(vv, 'height', { configurable: true, get: () => innerHeight - px });
    else delete vv.height;
    vv.dispatchEvent(new Event('resize'));
  }, px);
}
// onay() kutusunda "Evet"
async function evet(t) {
  await t.page.waitForSelector('#ovOnay.open');
  await t.page.click('#onE');
  await t.page.waitForSelector('#ovOnay', { state: 'hidden' });
}
// Kanaldaki şifreli satırı çözer
const coz = (dunya, ek) => {
  const s = dunya.sunucu.satir(dunya.kanal, ek);
  return s ? satirCoz(dunya.kurulum, s.veri) : null;
};
// Kanalda metni tutan mesaj var mı
const mesajVar = (dunya, re) =>
  dunya.sunucu.satirlar(dunya.kanal, 'c').some(s => re.test((satirCoz(dunya.kurulum, s.veri) || {}).txt || ''));
// Kişi başına tek hesap (aynı kişi ikinci telefonda da aynı hesapla açılır)
const HESAP = new Map();
const hesapAl = (dunya, profil, ek = {}) => {
  if (!HESAP.has(profil))
    HESAP.set(profil, hazirHesap(dunya.sunucu, dunya.kurulum, { profil, kurucu: !!ek.kurucu, yetkili: !!ek.yetkili }));
  return HESAP.get(profil);
};
// Sayfa gezinmeleri ve çökmeleri (başarısızlıkta yazılır)
const OLAY = [];
// Telefonu bu sınamanın ekran ölçüsüyle açar
const telefon = async (dunya, tarayici, ad, profil, ek = {}) => {
  const t = await telefonAc(tarayici, dunya.sunucu, {
    url: dunya.url,
    ad,
    kurulum: dunya.kurulum,
    hesap: hesapAl(dunya, profil, ek),
    baglam: { viewport: { width: EN, height: BOY } },
    ...(ek.telefon || {})
  });
  t.page.on('crash', () => OLAY.push(ad + ': sayfa çöktü'));
  t.page.on('framenavigated', f => f === t.page.mainFrame() && OLAY.push(ad + ': ' + f.url().slice(0, 90)));
  return t;
};
// Sayfayı yeniler; önce tarayıcı geçmişinin durulmasını bekler: pencere kapanışının geri sarması (history.go) henüz
// bitmeden yenilenirse, yeni sayfanın açılıştaki eşitlemesiyle birlikte geçmiş fazla geri sarılıp uygulamadan çıkılabiliyor
async function yenile(t) {
  let once = -1;
  for (let i = 0; i < 40; i++) {
    const hk = await t.page.evaluate(() => (history.state && history.state.hk) || 0);
    if (hk === once) break;
    once = hk;
    await new Promise(r => setTimeout(r, 250));
  }
  await t.yenile();
}
// Kontrol formları listesini açar, yüklenmesini bekler
async function listeAc(t) {
  await t.page.evaluate(() => formListeAc());
  await t.page.waitForSelector('#ovKfL.open');
  await t.page.waitForFunction(() => !document.querySelector('#ovKfL .p-govde .donen'), null, { timeout: 20000 });
}
// Kurucu, şablon penceresinden form dosyası yükler (ekran görüntüleri: <onek>-bos, <onek>-liste)
async function sablonYukle(t, formlar, onek = 'sablon') {
  await listeAc(t);
  await t.page.click('#ovKfL [data-is="sablonlar"]');
  await t.page.waitForSelector('#ovFormSablon.open');
  await t.page.waitForFunction(() => !document.querySelector('#yonForm .donen'), null, { timeout: 20000 });
  await ekran(t, onek + '-bos');
  await dosyaSec(t, '#ovFormSablon [data-is="dosya-sec"]', {
    name: 'formlar.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ hisarFormlar: 1, formlar }))
  });
  await t.page.waitForFunction(
    idler => idler.every(id => document.querySelector('#yonForm [data-is="sablon-sil"][data-no="' + id + '"]')),
    formlar.map(f => f.id),
    { timeout: 20000 }
  );
  await ekran(t, onek + '-liste');
}
// Formun gösterilen adımını bekler
const adimBekle = (t, n) => t.page.waitForSelector('#ovForm .form-sayfa[data-adim="' + n + '"]:not([hidden])');
const ileri = t => t.page.click('#ovForm .p-alt [data-is="ileri"]');
// Verilen kutunun içinde yatay taşma yok: sayfa ve kaydırılan alanlar yatay kaymaz, (kırpılmadan) görünen hiçbir öğe
// kutunun dışına çıkmaz, kısaltılmamış metin kendi kutusundan dışarı akmaz (harita içi: kenarda kırpılma olağandır)
async function tasmaYok(t, kok, ne) {
  const hata = await t.page.evaluate(sec => {
    const H = [],
      ad = el => el.tagName.toLowerCase() + (el.classList.length ? '.' + [...el.classList].join('.') : '') + (el.id ? '#' + el.id : '');
    if (document.documentElement.scrollWidth > innerWidth + 1) H.push('sayfa yatay kayıyor (' + document.documentElement.scrollWidth + ')');
    const kutular = [...document.querySelectorAll(sec)];
    if (!kutular.length) return ['kutu yok: ' + sec];
    for (const k of kutular) {
      const kr = k.getBoundingClientRect();
      for (const el of [k, ...k.querySelectorAll('*')]) {
        if (el.closest('.leaflet-container')) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const cs = getComputedStyle(el),
          yazi = ' "' + (el.textContent || '').trim().slice(0, 32) + '"';
        if (/auto|scroll/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1)
          H.push(ad(el) + ' yatay kayıyor (' + el.scrollWidth + ' > ' + el.clientWidth + ')');
        if (el === k) continue;
        let sol = r.left,
          sag = r.right;
        for (let a = el.parentElement; a && a !== k; a = a.parentElement)
          if (getComputedStyle(a).overflowX !== 'visible') {
            const ar = a.getBoundingClientRect();
            sol = Math.max(sol, ar.left);
            sag = Math.min(sag, ar.right);
          }
        if (sag > sol && (sag > kr.right + 1 || sol < kr.left - 1))
          H.push(
            ad(el) +
              ' kutu dışında (' +
              Math.round(sol) +
              '–' +
              Math.round(sag) +
              ' / ' +
              Math.round(kr.left) +
              '–' +
              Math.round(kr.right) +
              ')' +
              yazi
          );
        else if (
          el.clientWidth &&
          el.scrollWidth > el.clientWidth + 1 &&
          cs.overflowX === 'visible' &&
          [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
        )
          H.push(ad(el) + ' metni taşıyor' + yazi);
      }
    }
    return H.slice(0, 8);
  }, kok);
  dogrula(!hata.length, ne + ' yatay taşıyor: ' + hata.join(' | '));
}

// ── 1) Kontrol formu: doldur → gönder → liste → ayrıntı → onay (yarış dahil) → Form 110 çıktısı ──
async function formBolumu(dunya, tarayici) {
  const { sunucu, kanal } = dunya;
  const A = await telefon(dunya, tarayici, 'A', KISILER.kurucu, { kurucu: true });
  await listeAc(A);
  await ekran(A, 'form-liste-bos');
  await sablonYukle(A, [F110, EK4]);
  dogrula(sunucu.satirlar(kanal, 'f').length === 2, 'iki şablon satırı yazılmalıydı');
  dogrula(/2 kayıt yüklendi/.test(await A.toast()), 'yükleme bildirimi: ' + (await A.toast()));
  await pencereKapat(A, 'ovFormSablon');
  await pencereKapat(A, 'ovKfL');

  // B (sürücü): yeni form → şablon seçimi → Form 110
  const B = await telefon(dunya, tarayici, 'B', KISILER.surucu);
  await listeAc(B);
  dogrula(!(await B.page.locator('#ovKfL [data-is="sablonlar"]').count()), 'kurucu olmayan şablon düğmesini görmemeli');
  await B.page.click('#ovKfL [data-is="yeni"]');
  await B.page.waitForSelector('#ovForm.open [data-is="sablon-sec"]');
  await ekran(B, 'form-sablon-secimi');
  await B.page.click('#ovForm [data-is="sablon-sec"][data-no="f110"]');
  await adimBekle(B, 0);
  dogrula((await B.page.textContent('#frAdim')).startsWith('Adım 1 / 4'), 'adım yazısı: ' + (await B.page.textContent('#frAdim')));
  await B.page.fill('#ovForm [data-a="plaka"]', PLAKA);
  await B.page.fill('#ovForm [data-a="km"]', '12500');
  await ekran(B, 'form-bilgiler');
  // ekran klavyesi (visualViewport 300 px kısalır): pencere klavyenin üstünde kalır, odaktaki alan ve İleri görünür
  await B.page.focus('#ovForm [data-a="km"]');
  await klavye(B, 300);
  await B.page.waitForFunction(() => document.documentElement.style.getPropertyValue('--klavye') === '300px');
  await sakin(B);
  const kv = await B.page.evaluate(() => {
    const ust = innerHeight - 300,
      a = document.activeElement.getBoundingClientRect(),
      d = document.querySelector('#ovForm .p-alt [data-is="ileri"]').getBoundingClientRect();
    return { alan: a.top >= 0 && a.bottom <= ust, ileri: d.bottom <= ust + 1 };
  });
  dogrula(kv.alan && kv.ileri, 'klavye açıkken odaktaki alan ve İleri görünmeli: ' + JSON.stringify(kv));
  await ekran(B, 'form-klavye');
  await klavye(B, 0);
  await B.page.waitForFunction(() => {
    document.activeElement.blur();
    return !document.documentElement.style.getPropertyValue('--klavye');
  });
  await ileri(B);
  await adimBekle(B, 1);
  // boş bölümde İleri: hata kutusu ve eksik maddeler
  await ileri(B);
  await B.page.waitForSelector('#ovForm .form-sayfa[data-adim="1"] .form-adim-hata:not([hidden])');
  dogrula(
    (await B.page.locator('#ovForm .form-sayfa[data-adim="1"] .form-madde.form-eksik').count()) === 2,
    'iki zorunlu madde eksik görünmeli (HB isteğe bağlı)'
  );
  await ekran(B, 'form-bolum-hata');
  await B.page.click('#ovForm [data-is="tumu"][data-no="0"]');
  await B.page.click('#ovForm .form-madde[data-k="0-1"] [data-s="x"]');
  await B.page.waitForSelector('#ovForm .form-madde[data-k="0-1"] .form-madde-not:not([hidden])');
  await B.page.fill('#ovForm input[data-n="0-1"]', 'Hortum sızdırıyor');
  await ekran(B, 'form-bolum-ariza');
  await ileri(B);
  await adimBekle(B, 2);
  await B.page.click('#ovForm [data-is="tumu"][data-no="1"]');
  await ileri(B);
  await adimBekle(B, 3);
  await ekran(B, 'form-son');
  // eksiklerle gönder: talimat, zorunlu fotoğraf ve sürücü imzası istenir
  await B.page.click('#frGonder');
  for (const h of ['#frTalHata', '#frFotoHata', '#frImzaHata']) await B.page.waitForSelector(h + ':not([hidden])');
  await ekran(B, 'form-son-hata');
  await B.page.check('#ovForm [data-is="talimat"]');
  await dosyaSec(B, '#ovForm [data-is="foto"][data-no="0"]', { name: 'on.jpg', mimeType: 'image/jpeg', buffer: await jpeg(B) });
  await B.page.waitForSelector('#frFoto .form-foto-var');
  await imzaAt(B, '#imzaS');
  await B.page.fill('#ovForm textarea[data-e="ilave"]', 'Yedek lastik kontrol edildi.');
  await ekran(B, 'form-son-dolu');
  await B.page.click('#frGonder');
  await B.page.waitForSelector('#ovForm', { state: 'hidden', timeout: 30000 });
  const son = await B.depoOku('it_sonForm');
  dogrula(son && son.id && son.kisa === 'Form 110', 'it_sonForm: ' + JSON.stringify(son));
  const k = coz(dunya, 'k' + son.id);
  dogrula(
    k &&
      k.durum === 'bekliyor' &&
      k.f === 'f110' &&
      k.kotu === 1 &&
      k.plaka === PLAKA &&
      k.bakim === 'Çıkış' &&
      k.not['0-1'] === 'Hortum sızdırıyor',
    'form kaydı: ' + JSON.stringify(k).slice(0, 300)
  );
  dogrula(
    /^data:image\/jpeg;base64,/.test(k.imza.s) && k.fotos.length === 1 && k.talOk === true && k.ek.ilave,
    'imza/fotoğraf/talimat/ek: ' + JSON.stringify(k.fotos)
  );
  dogrula(mesajVar(dunya, /^📋 Form 110 \(Çıkış\) – 06 TNK 042 · 1 madde arızalı\/eksik · onay bekliyor$/), 'form mesajı (v220 metni) yok');
  dogrula(!((await B.depoOku('it_formTaslak')) || {}).f110, 'gönderilen formun taslağı silinmeliydi');
  // liste ve ayrıntı (sürücü: karar düğmesi yok)
  await B.page.waitForSelector('#ovKfL [data-is="ayrinti"][data-no="' + son.id + '"]');
  await ekran(B, 'form-liste-dolu');
  await B.page.click('#ovKfL [data-is="ayrinti"][data-no="' + son.id + '"]');
  await B.page.waitForSelector('#ovKfD.open .form-bilgi');
  dogrula(!(await B.page.locator('#ovKfD [data-is="onayla"]').count()), 'formu gönderen kendi formunu onaylayamamalı');
  await ekran(B, 'form-detay-surucu');

  // C (bölük komutanı, yetkili) mesajdaki karttan ayrıntıyı açar; A (kurucu) aynı anda ayrıntıyı açık tutar
  const C = await telefon(dunya, tarayici, 'C', KISILER.bolukKomutani, { yetkili: true });
  await sohbetAc(C, '');
  const kart = C.page.locator('#msjAkis .form-kart[data-kf-ac="' + son.id + '"]');
  await kart.waitFor({ timeout: 25000 });
  dogrula(/1 madde arızalı\/eksik/.test(await kart.innerText()), 'mesajdaki form kartı: ' + (await kart.innerText()));
  await ekran(C, 'form-kart-mesajda');
  await kart.click();
  await C.page.waitForSelector('#ovKfD.open [data-is="onayla"]');
  await ekran(C, 'form-detay-onayci');
  await listeAc(A);
  await A.page.waitForSelector('#ovKfL [data-is="ayrinti"][data-no="' + son.id + '"]', { timeout: 25000 });
  await A.page.click('#ovKfL [data-is="ayrinti"][data-no="' + son.id + '"]');
  await A.page.waitForSelector('#ovKfD.open [data-is="duzelt"]');
  // düzeltme kutusu açılır, vazgeçilir; sonra C onaylar
  await C.page.click('#ovKfD [data-is="duzelt"]');
  await C.page.waitForSelector('#ovKfDz.open #kfDzNot');
  await ekran(C, 'form-duzeltme');
  await pencereKapat(C, 'ovKfDz');
  await C.page.click('#ovKfD [data-is="onayla"]');
  await evet(C);
  await C.page.waitForSelector('#ovKfD', { state: 'hidden' });
  await sunucu.bekle(() => (coz(dunya, 'k' + son.id) || {}).durum === 'onayli', { aciklama: 'onay yazılmadı' });
  const k2 = coz(dunya, 'k' + son.id);
  dogrula(k2.karar && /Selim KAYA/.test(k2.karar.ad) && k2.imza.s === k.imza.s, 'karar: ' + JSON.stringify(k2.karar));
  dogrula(
    mesajVar(dunya, /^✅ Form 110 ONAYLANDI – 06 TNK 042\. Göreve çıkabilirsiniz\. \(.*Selim KAYA\)$/),
    'onay mesajı (v220 metni) yok'
  );
  // yarış (R3-11): A'nın ekranı eski; düzeltme istemeye kalkar → kayıt tazeden okunur, yazılmaz, güncel hâli gösterilir
  const yazimOnce = sunucu.istekSay({ telefon: 'A', ad: 'konum', islem: 'yaz', ek: 'k' + son.id });
  await A.page.click('#ovKfD [data-is="duzelt"]');
  await A.page.fill('#kfDzNot', 'Fren yeniden bakılsın');
  await A.page.click('#ovKfDz [data-is="dz-gonder"]');
  await A.page.waitForFunction(() => /Onaylandı/.test((document.querySelector('#ovKfD .bildiri') || {}).textContent || ''), null, {
    timeout: 15000
  });
  dogrula(sunucu.istekSay({ telefon: 'A', ad: 'konum', islem: 'yaz', ek: 'k' + son.id }) === yazimOnce, 'eski ekrandan karar yazılmamalı');
  dogrula((coz(dunya, 'k' + son.id) || {}).durum === 'onayli', 'kayıt onaylı kalmalı');
  await ekran(A, 'form-detay-yaris');

  // Form 110 çıktısı (B): ekranda tam sayfa; yazdırma görünümünde yalnız kâğıt
  await pencereKapat(B, 'ovKfD');
  await B.page.click('#ovKfL [data-is="ayrinti"][data-no="' + son.id + '"]');
  await B.page.waitForFunction(() => /Onaylandı/.test((document.querySelector('#ovKfD .bildiri') || {}).textContent || ''), null, {
    timeout: 15000
  });
  await ekran(B, 'form-detay-onayli');
  await B.page.click('#ovKfD [data-is="cikti"]');
  await B.page.waitForSelector('#baski:not([hidden]) .form-baski-sayfa');
  const metin = await B.page.innerText('#baski');
  dogrula(
    /TEKERLEKLİ ARAÇ GÜNLÜK GÖREV VE KORUYUCU BAKIM FORMU \(FORM 110\)/.test(metin) && /Dijital onay: .*Selim KAYA/.test(metin),
    'çıktı metni'
  );
  dogrula((await B.page.locator('#baski .form-baski-imza').count()) === 1, 'sürücü imzası çıktıda görünmeli');
  await ekran(B, 'form110-ekran');
  if (PDF) {
    await B.page.emulateMedia({ media: 'print' });
    await B.page.pdf({ path: path.join(PDF, 'form110-yeni.pdf'), format: 'A4', printBackground: true });
    await B.page.emulateMedia({ media: 'screen' });
  }
  await B.page.click('#baski [data-is="kapat"]');
  await B.page.waitForSelector('#baski', { state: 'hidden' });
  dogrula(!(await B.page.evaluate(() => document.body.classList.contains('baskiModu'))), 'çıktı kapanınca baskiModu kalkmalı');
  return { A, B, C, kayit: son.id };
}

/* Dünkü yarım formun fotoğrafı bugünkü denetime geçmez; ortak telefonda başkasının yarım formu, form boş açılıp kapatılınca silinmez (v259).
   Fotoğraflı taslak açıkken çağrılır, sonunda aynı taslağı aynı adımda geri açar */
async function dunkuFotoAdimi(B) {
  const p = B.page,
    secim = p.locator('#ovForm [data-is="sablon-sec"][data-no="f110"]'),
    taslak = () => p.evaluate(() => (JSON.parse(localStorage.getItem('it_formTaslak') || '{}') || {}).f110 || null),
    yazTaslak = T => p.evaluate(T => localStorage.setItem('it_formTaslak', JSON.stringify({ f110: T })), T),
    // taslak depoya yazıldıktan sonra uygulama baştan açılır, form açılır
    ac = async () => {
      await yenile(B);
      await listeAc(B);
      await p.click('#ovKfL [data-is="yeni"]');
      await p.waitForSelector('#ovForm.open .form-sayfa:not([hidden]), #ovForm.open [data-is="sablon-sec"]');
      if (await secim.count()) await secim.click();
      await p.waitForSelector('#ovForm .form-sayfa:not([hidden])');
      await p.waitForTimeout(400);
    },
    foto = () => p.locator('#frFoto .form-foto-var').count();
  await pencereKapat(B, 'ovForm');
  const asil = await taslak();
  dogrula(asil && (await foto()) === 1, 'fotoğraflı taslak bekleniyordu');
  // dün yarım kalmış: bugün boş açılır; bir alan doldurulup uygulama kapanınca da dünkü fotoğraf gelmez
  await yazTaslak({ ...asil, t: asil.t - 864e5 });
  await ac();
  dogrula((await foto()) === 0, 'dünkü fotoğraf bugünkü boş forma geldi');
  await p.fill('#ovForm [data-a="km"]', '778');
  await bekle(async () => ((await taslak()) || { a: {} }).a.km === '778', { zamanAsimi: 5000, aciklama: 'bugünkü taslak yazılmadı' });
  await ac();
  dogrula((await p.inputValue('#ovForm [data-a="km"]')) === '778', 'bugünkü yarım form geri gelmeli');
  dogrula((await foto()) === 0, 'dünkü fotoğraf bugünkü forma geçti');
  await pencereKapat(B, 'ovForm');
  // önceki sürücünün yarım formu: bu hesapta görünmez, form açılıp kapatılınca da durur
  await yazTaslak({ ...asil, hc: 'baska1' });
  await ac();
  dogrula((await p.inputValue('#ovForm [data-a="km"]')) === '', 'başka hesabın yarım formu açılmamalı');
  await pencereKapat(B, 'ovForm');
  await p.waitForTimeout(700);
  const kalan = await taslak();
  dogrula(kalan && kalan.hc === 'baska1' && kalan.a.km === asil.a.km, 'önceki sürücünün yarım formu silindi: ' + JSON.stringify(kalan));
  await yazTaslak(asil);
  await ac();
  await adimBekle(B, 3);
}

// ── 2) Yarım kalan form: kapat → yeniden aç; sayfa yenilenince fotoğrafıyla geri gelir; "Baştan başla" siler ──
async function taslakBolumu(dunya, tarayici, T) {
  const B = T.B || (await telefon(dunya, tarayici, 'B', KISILER.surucu));
  if (!T.B) {
    const A = await telefon(dunya, tarayici, 'A', KISILER.kurucu, { kurucu: true });
    await sablonYukle(A, [F110]);
  }
  await B.page.evaluate(() => document.querySelectorAll('.ov.open').forEach(o => pencereKapat(o)));
  await listeAc(B);
  await B.page.click('#ovKfL [data-is="yeni"]');
  const secim = B.page.locator('#ovForm [data-is="sablon-sec"][data-no="f110"]');
  await B.page.waitForSelector('#ovForm.open .form-sayfa:not([hidden]), #ovForm.open [data-is="sablon-sec"]');
  if (await secim.count()) await secim.click();
  await adimBekle(B, 0);
  await B.page.fill('#ovForm [data-a="km"]', '777');
  await ileri(B);
  await adimBekle(B, 1);
  await B.page.click('#ovForm .form-madde[data-k="0-0"] [data-s="x"]');
  await B.page.fill('#ovForm input[data-n="0-0"]', 'Yağ eksik');
  await pencereKapat(B, 'ovForm');
  const tk = ((await B.depoOku('it_formTaslak')) || {}).f110;
  dogrula(
    tk && tk.a.km === '777' && tk.cev['0-0'] === 'x' && tk.not['0-0'] === 'Yağ eksik' && tk.adim === 1,
    'taslak: ' + JSON.stringify(tk)
  );
  // yeniden aç: aynı adımda, işaretlerle
  await B.page.click('#ovKfL [data-is="yeni"]');
  await B.page.waitForSelector('#ovForm.open .form-sayfa:not([hidden]), #ovForm.open [data-is="sablon-sec"]');
  if (await secim.count()) await secim.click();
  await adimBekle(B, 1);
  dogrula((await B.page.inputValue('#ovForm input[data-n="0-0"]')) === 'Yağ eksik', 'açıklama geri gelmeli');
  dogrula(await B.page.locator('#ovForm .form-madde[data-k="0-0"].form-kotu').count(), 'arızalı işaret geri gelmeli');
  // son adıma geçip fotoğraf çek; sayfayı yenile; fotoğraf telefondan geri gelir
  await B.page.click('#ovForm [data-is="tumu"][data-no="0"]');
  await ileri(B);
  await adimBekle(B, 2);
  await B.page.click('#ovForm [data-is="tumu"][data-no="1"]');
  await ileri(B);
  await adimBekle(B, 3);
  await dosyaSec(B, '#ovForm [data-is="foto"][data-no="0"]', { name: 'on.jpg', mimeType: 'image/jpeg', buffer: await jpeg(B) });
  await B.page.waitForSelector('#frFoto .form-foto-var');
  await B.page.waitForFunction(() => (JSON.parse(localStorage.getItem('it_formTaslak') || '{}').f110 || {}).adim === 3, null, {
    timeout: 5000
  });
  await yenile(B);
  await listeAc(B);
  await B.page.click('#ovKfL [data-is="yeni"]');
  await B.page.waitForSelector('#ovForm.open .form-sayfa:not([hidden]), #ovForm.open [data-is="sablon-sec"]');
  if (await secim.count()) await secim.click();
  await adimBekle(B, 3);
  await B.page.waitForSelector('#frFoto .form-foto-var', { timeout: 10000 });
  await dunkuFotoAdimi(B);
  await B.page.click('#ovForm [data-is="geri"]');
  await B.page.click('#ovForm [data-is="geri"]');
  await B.page.click('#ovForm [data-is="geri"]');
  await adimBekle(B, 0);
  await B.page.waitForSelector('#ovForm [data-is="bastan"]');
  await ekran(B, 'form-taslak');
  await B.page.click('#ovForm [data-is="bastan"]');
  await evet(B);
  await B.page.waitForFunction(() => !JSON.parse(localStorage.getItem('it_formTaslak') || '{}').f110, null, { timeout: 5000 });
  dogrula((await B.page.inputValue('#ovForm [data-a="km"]')) === '', 'baştan başlayınca alanlar boşalmalı');
  await pencereKapat(B, 'ovForm');
  dogrula(!((await B.depoOku('it_formTaslak')) || {}).f110, 'dokunulmamış form taslak bırakmamalı');
  await pencereKapat(B, 'ovKfL');
  return B;
}

// ── 3) İzinli intikal başvurusu: adım denetimleri → gönder → düzeltme → yeniden gönder → hareket izni ──
async function gorevBolumu(dunya, tarayici, T) {
  const { sunucu } = dunya;
  const D = await telefon(dunya, tarayici, 'D', KISILER.nisanci);
  const p = D.page;
  const gIleri = () => p.click('#ovGorev .p-alt [data-is="ileri"]');
  const gAdim = n => p.waitForSelector('#ovGorev .form-sayfa[data-adim="' + n + '"]:not([hidden])');
  await menuSec(D, MENU.izinliIntikal);
  await p.waitForSelector('#ovGorev.open #gtPl');
  await gAdim(0);
  await ekran(D, 'gorev-arac');
  await gIleri();
  await p.waitForSelector('#gtPlH:not([hidden])');
  await p.waitForSelector('#gtTipH:not([hidden])');
  dogrula((await p.getAttribute('#gtPl', 'aria-invalid')) === 'true', 'hatalı alan aria-invalid almalı');
  await ekran(D, 'gorev-arac-hata');
  await p.fill('#gtPl', PLAKA);
  await p.click('#gtTip');
  await p.type('#gtTip', 'kirp');
  await p.waitForSelector('#gtTipK:not([hidden]) [data-tip]');
  await ekran(D, 'gorev-tip-liste');
  const tip = await p.getAttribute('#gtTipK [data-tip]', 'data-tip');
  await p.click('#gtTipK [data-tip]');
  dogrula((await p.inputValue('#gtTip')) === tip, 'tip seçilmeli');
  await gIleri();
  await gAdim(1);
  await gIleri();
  await p.waitForSelector('#gtAkH:not([hidden])');
  await p.fill('#gtAk', 'Ütğm. Selim KAYA');
  await p.fill('#gtSr', 'Çvş. Emre YILDIZ');
  await p.fill('#gtTel', '0532 111 22 33');
  await ekran(D, 'gorev-personel');
  await gIleri();
  await gAdim(2);
  await gIleri();
  await p.waitForSelector('#gtVarH:not([hidden])');
  await p.fill('#gtVar', 'Çınarlı – Yeşiltepe');
  await p.fill('#gtYuk', '8 personel');
  await ekran(D, 'gorev-gorev');
  await gIleri();
  await gAdim(3);
  dogrula((await p.inputValue('#gtNot')).includes(PLAKA), 'bilgi notu bilgilerden üretilmeli');
  await ekran(D, 'gorev-not');
  await gIleri();
  await gAdim(4);
  await p.click('#gtGonder');
  await p.waitForSelector('#gtFotoH:not([hidden])');
  await ekran(D, 'gorev-foto-hata');
  for (const no of [0, 1]) {
    await dosyaSec(D, '#gtFoto [data-is="foto"][data-no="' + no + '"]', {
      name: 'b' + no + '.jpg',
      mimeType: 'image/jpeg',
      buffer: await jpeg(D)
    });
    await p.waitForFunction(n => document.querySelectorAll('#gtFoto .form-foto-var').length >= n, no + 1, { timeout: 15000 });
  }
  await ekran(D, 'gorev-foto');
  await p.click('#gtGonder');
  await p.waitForSelector('#ovGorev .vitrin', { timeout: 30000 });
  await ekran(D, 'gorev-sonuc');
  const g = await D.depoOku('it_gorev');
  dogrula(g && g.durum === 'bekliyor' && g.plaka === PLAKA, 'it_gorev: ' + JSON.stringify(g));
  dogrula(!(await D.depoOku('it_gorevTaslak')), 'gönderilen başvurunun taslağı silinmeli');
  const k = coz(dunya, 'k' + g.id);
  dogrula(
    k &&
      k.tur === 'gorev' &&
      k.durum === 'bekliyor' &&
      k.fotos.length === 2 &&
      k.ak === 'Ütğm. Selim KAYA' &&
      k.varis === 'Çınarlı – Yeşiltepe',
    'görev kaydı: ' + JSON.stringify(k).slice(0, 300)
  );
  dogrula(mesajVar(dunya, /^🚛 GÖREVE ÇIKIŞ BAŞVURUSU – 06 TNK 042/), 'başvuru mesajı yok');
  await pencereKapat(D, 'ovGorev');

  // C: düzeltme ister
  const C = T.C || (await telefon(dunya, tarayici, 'C', KISILER.bolukKomutani, { yetkili: true }));
  await C.page.evaluate(() => document.querySelectorAll('.ov.open').forEach(o => pencereKapat(o)));
  await listeAc(C);
  const satir = '#ovKfL [data-is="ayrinti"][data-no="' + g.id + '"]';
  await C.page.waitForSelector(satir, { timeout: 25000 });
  await ekran(C, 'gorev-liste-onayci');
  await C.page.click(satir);
  await C.page.waitForSelector('#ovKfD.open [data-is="onayla"]');
  dogrula(/Hareket izni ver/.test(await C.page.innerText('#ovKfD .p-alt')), 'görevde onay düğmesi "Hareket izni ver" olmalı');
  await ekran(C, 'gorev-detay-onayci');
  await C.page.click('#ovKfD [data-is="duzelt"]');
  await C.page.fill('#kfDzNot', 'Sürücü telefonu da yazılsın');
  await C.page.click('#ovKfDz [data-is="dz-gonder"]');
  await sunucu.bekle(() => (coz(dunya, 'k' + g.id) || {}).durum === 'duzeltme', { aciklama: 'düzeltme yazılmadı' });
  await sunucu.bekle(() => mesajVar(dunya, /^↩ GÖREV BAŞVURUSUNDA DÜZELTME – 06 TNK 042: Sürücü telefonu da yazılsın \(.*Selim KAYA\)$/), {
    aciklama: 'düzeltme mesajı (v220 metni) yok'
  });
  // D: durum yoklaması (açılıştan 8 sn sonra) düzeltmeyi öğrenir; başvuru eski bilgilerle açılır
  await yenile(D);
  await bekle(async () => ((await D.depoOku('it_gorev')) || {}).durum === 'duzeltme', {
    zamanAsimi: 25000,
    aciklama: 'D düzeltmeyi öğrenmedi'
  });
  await menuSec(D, MENU.izinliIntikal);
  await p.waitForSelector('#ovGorev.open #gtPl');
  dogrula(
    (await p.inputValue('#gtPl')) === PLAKA && /Sürücü telefonu da yazılsın/.test(await p.innerText('#ovGorev .form-sayfa[data-adim="0"]')),
    'düzeltme bildirimi ve eski bilgiler'
  );
  await ekran(D, 'gorev-duzeltme');
  for (let n = 0; n < 4; n++) {
    await gIleri();
    await gAdim(n + 1);
  }
  dogrula((await p.locator('#gtFoto .form-foto-var').count()) >= 2, 'eski fotoğraflar düzeltmede kullanılabilmeli');
  await p.click('#gtGonder');
  await p.waitForSelector('#ovGorev .vitrin', { timeout: 30000 });
  const g2 = await D.depoOku('it_gorev');
  dogrula(g2.durum === 'bekliyor', 'yeniden gönderilen başvuru beklemede olmalı');
  const k2 = coz(dunya, 'k' + g2.id);
  dogrula(k2 && k2.durum === 'bekliyor' && k2.fotos.length === 2, 'yeniden gönderilen kayıt: ' + JSON.stringify(k2 && k2.fotos));
  await pencereKapat(D, 'ovGorev');
  // C: hareket izni verir
  await pencereKapat(C, 'ovKfL');
  await listeAc(C);
  await C.page.waitForSelector('#ovKfL [data-is="ayrinti"][data-no="' + g2.id + '"]', { timeout: 25000 });
  await C.page.click('#ovKfL [data-is="ayrinti"][data-no="' + g2.id + '"]');
  await C.page.waitForSelector('#ovKfD.open [data-is="onayla"]');
  await C.page.click('#ovKfD [data-is="onayla"]');
  await evet(C);
  await sunucu.bekle(() => (coz(dunya, 'k' + g2.id) || {}).durum === 'onayli', { aciklama: 'hareket izni yazılmadı' });
  await sunucu.bekle(
    () => mesajVar(dunya, /^✅ HAREKET İZNİ VERİLDİ – 06 TNK 042 \(Çınarlı – Yeşiltepe\)\. İyi yolculuklar\. \(.*Selim KAYA\)$/),
    { aciklama: 'izin mesajı (v220 metni) yok' }
  );
  await yenile(D);
  await bekle(async () => ((await D.depoOku('it_gorev')) || {}).durum === 'onayli', { zamanAsimi: 25000, aciklama: 'D izni öğrenmedi' });
  return { C, D };
}

// ── 4) Form kodu ile şablon yükleme (mesaj alanının formKodYukle yaması #yonFormKod'u okur) ──
async function kodBolumu(dunya, tarayici) {
  const A = await telefon(dunya, tarayici, 'K', KISILER.kurucu, { kurucu: true });
  const anahtar = webcrypto.getRandomValues(new Uint8Array(32)),
    iv = webcrypto.getRandomValues(new Uint8Array(12));
  const k = await webcrypto.subtle.importKey('raw', anahtar, 'AES-GCM', false, ['encrypt']);
  const sifreli = new Uint8Array(
    await webcrypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      k,
      new TextEncoder().encode(JSON.stringify({ hisarFormlar: 1, formlar: [EK4] }))
    )
  );
  const govde = Buffer.concat([Buffer.from(iv), Buffer.from(sifreli)]).toString('base64');
  const kod = 'HF1.a1b2c3d4.' + Buffer.from(anahtar).toString('base64url');
  let istendi = 0;
  await A.page.route('**/f/a1b2c3d4.txt*', r => {
    istendi++;
    return r.fulfill({ status: 200, contentType: 'text/plain', body: govde });
  });
  await listeAc(A);
  await A.page.click('#ovKfL [data-is="sablonlar"]');
  await A.page.waitForSelector('#ovFormSablon.open #yonFormKod');
  await A.page.fill('#yonFormKod', 'HF1.yanlis');
  await A.page.click('#ovFormSablon [data-is="kod-yukle"]');
  await bekle(async () => /Form kodu geçersiz/.test(await A.toast()), { aciklama: 'geçersiz kod bildirimi yok' });
  await A.page.fill('#yonFormKod', kod);
  await A.page.press('#yonFormKod', 'Enter');
  await A.page.waitForSelector('#yonForm [data-is="sablon-sil"][data-no="ek4"]', { timeout: 20000 });
  dogrula(istendi === 1, 'form dosyası bir kez istenmeli');
  dogrula(
    dunya.sunucu.satirlar(dunya.kanal, 'f').some(s => (satirCoz(dunya.kurulum, s.veri) || {}).id === 'ek4'),
    'kodla gelen şablon sunucuya yazılmalı'
  );
  await ekran(A, 'sablon-kodla');
  // şablon silme: onaydan sonra listeden kalkar
  await A.page.click('#yonForm [data-is="sablon-sil"][data-no="ek4"]');
  await evet(A);
  await A.page.waitForFunction(() => !document.querySelector('#yonForm [data-is="sablon-sil"][data-no="ek4"]'), null, { timeout: 15000 });
  dogrula(
    !dunya.sunucu.satirlar(dunya.kanal, 'f').some(s => (satirCoz(dunya.kurulum, s.veri) || {}).id === 'ek4'),
    'silinen şablon sunucudan kalkmalı'
  );
  return A;
}

// ── 5) Harekât merkezi: verisiz (boş durumlar), sonra intikal + katılan araçla; yatay görünüm; kapanınca saat durur ──
async function hmBolumu(dunya, tarayici) {
  const { kurulum } = dunya;
  const P = kurulum.cfg.p,
    bas = [P[0][4], P[0][5]],
    sonraki = [P[1][4], P[1][5]];
  const H = await telefon(dunya, tarayici, 'H', KISILER.kurucu, { kurucu: true, telefon: { konum: bas, depo: { it_izle: 0 } } });
  await menuSec(H, MENU.harekatMerkezi);
  await H.page.waitForSelector('#hxOv.open #hxMap .leaflet-tile-loaded', { timeout: 20000 });
  await H.page.waitForFunction(() => /\d\d:\d\d:\d\d/.test(document.getElementById('hxSaat').textContent));
  dogrula(await H.page.evaluate(() => document.body.classList.contains('hxAcik')), 'açıkken gövdede hxAcik olmalı');
  const liste = re => H.page.waitForFunction(r => new RegExp(r).test(document.getElementById('hxListe').innerText), re, { timeout: 15000 });
  await liste('Konum gönderen araç yok');
  dogrula((await H.page.textContent('#hxA')) === '0', 'araçsız sayı 0 olmalı');
  await ekran(H, 'hm-bos');
  // liste okunamadıysa "araç yok" denmez, yeniden denenir (v259)
  await pencereKapat(H, 'hxOv');
  await H.context.setOffline(true);
  await menuSec(H, MENU.harekatMerkezi);
  await liste('Araç listesi alınamadı');
  dogrula((await H.page.textContent('#hxA')) === '–', 'okunamayan listede sayı yazılmamalı: ' + (await H.page.textContent('#hxA')));
  await H.context.setOffline(false);
  await H.page.click('#hxListe [data-is="yenile"]');
  await liste('Konum gönderen araç yok');
  await pencereKapat(H, 'hxOv');
  const s1 = await H.page.textContent('#hxSaat');
  await new Promise(r => setTimeout(r, 2200)); // kapalıyken saat ilerlememeli (güncelleme durdu mu)
  dogrula(
    (await H.page.textContent('#hxSaat')) === s1 && !(await H.page.evaluate(() => document.body.classList.contains('hxAcik'))),
    'kapanınca güncelleme durmalı'
  );
  // veri: H intikali başlatır ve yürür; V aracı davet linkiyle katılır
  await intikalBaslat(H);
  await konumYurut(H, { dan: bas, a: sonraki, hiz: 22, sure: 6000 });
  const V = await telefonAc(tarayici, dunya.sunucu, {
    url: dunya.url,
    ad: 'V',
    ac: false,
    hesap: hesapAl(dunya, KISILER.muhabere),
    konum: bas,
    baglam: { viewport: { width: EN, height: BOY } }
  });
  await V.adresAc(dunya.url + '#a=' + kurulum.kisa.kod + '.arac');
  await aracOlarakKatil(V, { plaka: '06 MHB 117 MUHABERE KOMUTA ARACI YEDEK 2', gorev: 'Sürücü' });
  await menuSec(H, MENU.harekatMerkezi);
  await H.page.waitForSelector('#hxOv.open');
  await H.page.waitForFunction(() => document.querySelectorAll('#hxListe .satir').length >= 2, null, { timeout: 30000 });
  dogrula((await H.page.textContent('#hxA')) === '2', 'araç sayısı: ' + (await H.page.textContent('#hxA')));
  dogrula(
    (await H.page.locator('#hxMap .arac-isaret').count()) === 2 && (await H.page.locator('#hxMap .isaret').count()) >= 2,
    'harita işaretleri'
  );
  // aracın resmi bir nokta adının üstüne gelirse o ad gizlenir, araç çekilince geri gelir (v259)
  const ortu = await H.page.evaluate(() => {
    const ad = document.querySelector('#hxMap .isaret-ad:not(.hm-gizli)'),
      m = document.querySelector('#hxMap .hm-arac').parentNode,
      yer = m.style.transform,
      a = ad.getBoundingClientRect(),
      b = m.getBoundingClientRect(),
      gizli = () => (hxEtiketDuzen(), ad.classList.contains('hm-gizli'));
    const once = gizli();
    m.style.transform = 'translate(' + (a.left + a.width / 2 - b.left) + 'px,' + (a.top + a.height / 2 - b.top) + 'px) ' + yer;
    const ustunde = gizli();
    m.style.transform = yer;
    return [once, ustunde, gizli()].join();
  });
  dogrula(ortu === 'false,true,false', 'aracın örttüğü nokta adı gizlenmeli, araç çekilince görünmeli: ' + ortu);
  await ekran(H, 'hm-dolu');
  await tasmaYok(H, '#hxOv .sheet', 'harekât merkezi (uzun plaka)');
  await H.page.click('#hxListe .satir[data-no="1"]');
  await H.page.waitForSelector('#hxListe .satir.secili');
  // tam ekrandan çıkmadan pencere boyutu değişmez (harekât merkezi açılınca tam ekrana geçer)
  await H.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  await H.page.waitForFunction(() => !document.fullscreenElement);
  await H.page.setViewportSize({ width: BOY, height: EN });
  await H.page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await ekran(H, 'hm-yatay');
  await pencereKapat(H, 'hxOv');
  // yatayken harekât merkezi önerisi (intikal sürerken)
  await H.page.setViewportSize({ width: EN, height: BOY });
  await H.page.setViewportSize({ width: BOY, height: EN });
  await H.page.waitForSelector('#hxOner:not([hidden])', { timeout: 5000 });
  await ekran(H, 'hm-oneri');
  await H.page.$eval('#hxOner', b => b.click()); // üstünü başka alanın geçiş canlandırması (#gecAnim) örtebilir
  await H.page.waitForSelector('#hxOv.open');
  await pencereKapat(H, 'hxOv');
  await H.page.waitForFunction(() => !document.fullscreenElement);
  await H.page.setViewportSize({ width: EN, height: BOY });
  return { H, V };
}

// ── 6) Yetkisiz kişi: başkasının formunda karar düğmesi yok; şablon yönetimi yok; şablonsuzken bilgi verilir ──
async function yetkisizBolumu(dunya, tarayici, T) {
  const Y = await telefon(dunya, tarayici, 'Y', KISILER.nisanci);
  await listeAc(Y);
  dogrula(!(await Y.page.locator('#ovKfL [data-is="sablonlar"]').count()), 'yetkisiz şablon düğmesi görmemeli');
  if (T.kayit) {
    await sohbetAc(Y, '');
    const kart = Y.page.locator('#msjAkis .form-kart[data-kf-ac="' + T.kayit + '"]').first();
    await kart.waitFor({ timeout: 25000 });
    await kart.click();
    await Y.page.waitForSelector('#ovKfD.open .form-bilgi');
    dogrula(
      !(await Y.page.locator('#ovKfD [data-is="onayla"], #ovKfD [data-is="duzelt"]').count()),
      'zincir dışındaki kişi karar verememeli'
    );
    await ekran(Y, 'form-detay-yetkisiz');
  }
  return Y;
}

// ── 7) Uzun adlar (~40 harf): şablon adı, kişi adı, plaka, araç tipi ve güzergah taşmadan kısalır ya da alt satıra geçer ──
async function uzunBolumu(dunya, tarayici) {
  const K = await telefon(dunya, tarayici, 'K2', KISILER.kurucu, { kurucu: true });
  await sablonYukle(K, [UZUN], 'uzun-sablon');
  await tasmaYok(K, '#ovFormSablon .sheet', 'şablon listesi');
  const U = await telefon(dunya, tarayici, 'U', UZUN_KISI);
  const p = U.page;
  // kontrol formu
  await listeAc(U);
  await p.click('#ovKfL [data-is="yeni"]');
  // tek şablon varsa seçim ekranı atlanır; başka bölümler de koştuysa seçim ekranında uzun ad denetlenir
  await p.waitForSelector('#ovForm.open [data-is="sablon-sec"][data-no="uzn"], #ovForm.open .form-sayfa[data-adim="0"]:not([hidden])');
  if (await p.locator('#ovForm [data-is="sablon-sec"][data-no="uzn"]').count()) {
    await sakin(U);
    await ekran(U, 'uzun-sablon-secimi');
    await tasmaYok(U, '#ovForm .sheet', 'şablon seçimi');
    await p.click('#ovForm [data-is="sablon-sec"][data-no="uzn"]');
  }
  await adimBekle(U, 0);
  await p.fill('#ovForm [data-a="plaka"]', UZUN_PLAKA);
  await ekran(U, 'uzun-form-bilgiler');
  await tasmaYok(U, '#ovForm .sheet', 'form bilgileri');
  await ileri(U);
  await adimBekle(U, 1);
  await p.click('#ovForm .form-madde[data-k="0-0"] [data-s="h"]');
  await p.fill('#ovForm input[data-n="0-0"]', 'Hidrolik yağı hortumunda sızıntı ve basınç kaybı');
  await ekran(U, 'uzun-form-bolum');
  await tasmaYok(U, '#ovForm .sheet', 'form bölümü');
  await ileri(U);
  await adimBekle(U, 2);
  await imzaAt(U, '#imzaS');
  await p.click('#frGonder');
  await p.waitForSelector('#ovForm', { state: 'hidden', timeout: 30000 });
  const son = await U.depoOku('it_sonForm');
  dogrula(son && son.kisa === UZUN.kisa, 'uzun adlı form gönderilmeli: ' + JSON.stringify(son));
  await pencereKapat(U, 'ovKfL');
  // izinli intikal başvurusu
  const gIleri = () => p.click('#ovGorev .p-alt [data-is="ileri"]');
  const gAdim = n => p.waitForSelector('#ovGorev .form-sayfa[data-adim="' + n + '"]:not([hidden])');
  await menuSec(U, MENU.izinliIntikal);
  await p.waitForSelector('#ovGorev.open #gtPl');
  await p.fill('#gtPl', UZUN_PLAKA);
  await p.fill('#gtTip', 'Tekerlekli zırhlı muharebe aracı Kirpi II');
  await gIleri();
  await gAdim(1);
  await p.fill('#gtAk', 'Tnk.Ütğm. Abdurrahman Kemalettin KARAOSMANOĞLU');
  await p.fill('#gtSr', 'Uzm.Çvş. Abdurrahman Kemalettin KARAOSMANOĞLU');
  await gIleri();
  await gAdim(2);
  await p.fill('#gtVar', 'Çınarlı Kışlası – Yeşiltepe Üs Bölgesi Girişi');
  await gIleri();
  await gAdim(3);
  await gIleri();
  await gAdim(4);
  for (const no of [0, 1]) {
    await dosyaSec(U, '#gtFoto [data-is="foto"][data-no="' + no + '"]', {
      name: 'u' + no + '.jpg',
      mimeType: 'image/jpeg',
      buffer: await jpeg(U)
    });
    await p.waitForFunction(n => document.querySelectorAll('#gtFoto .form-foto-var').length >= n, no + 1, { timeout: 15000 });
  }
  await p.click('#gtGonder');
  await p.waitForSelector('#ovGorev .vitrin', { timeout: 30000 });
  await sakin(U);
  await ekran(U, 'uzun-gorev-sonuc');
  await tasmaYok(U, '#ovGorev .sheet', 'başvuru sonucu');
  const g = await U.depoOku('it_gorev');
  await pencereKapat(U, 'ovGorev');
  // liste, ayrıntılar, sohbetteki form kartları
  await listeAc(U);
  await p.waitForSelector('#ovKfL [data-is="ayrinti"][data-no="' + g.id + '"]');
  await ekran(U, 'uzun-liste');
  await tasmaYok(U, '#ovKfL .sheet', 'form listesi');
  await p.click('#ovKfL [data-is="ayrinti"][data-no="' + son.id + '"]');
  await p.waitForSelector('#ovKfD.open .form-bilgi');
  await sakin(U);
  await ekran(U, 'uzun-detay');
  await tasmaYok(U, '#ovKfD .sheet', 'form ayrıntısı');
  await pencereKapat(U, 'ovKfD');
  await p.click('#ovKfL [data-is="ayrinti"][data-no="' + g.id + '"]');
  await p.waitForSelector('#ovKfD.open .form-bilgi');
  await sakin(U);
  await ekran(U, 'uzun-gorev-detay');
  await tasmaYok(U, '#ovKfD .sheet', 'başvuru ayrıntısı');
  await pencereKapat(U, 'ovKfD');
  await pencereKapat(U, 'ovKfL');
  await sohbetAc(U, '');
  await p.waitForFunction(kisa => [...document.querySelectorAll('.form-kart')].some(k => k.textContent.includes(kisa)), UZUN.kisa, {
    timeout: 20000
  });
  await sakin(U);
  await ekran(U, 'uzun-kart');
  await tasmaYok(U, '.form-kart', 'sohbetteki form kartı');
  return { K, U };
}

// ── koşturucu ──
const dunya = await dunyaKur();
// Hiçbir bağlantı makineden çıkmasın: sayfa şablonundaki preconnect (gerçek sunucu adresi) bile ağa gitmez;
// uygulamanın bütün istekleri zaten sahte sunucuya yönlendirilir (vekil kapalı, yerel dışı adlar çözülmez)
const tarayici = await tarayiciAc({
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1, EXCLUDE ' + new URL(dunya.url).hostname
  ]
});
const telefonlar = [];
let kod = 0;
const T = {};
const t0 = Date.now();
try {
  const kaydet = o => Object.values(o || {}).forEach(x => x && x.page && telefonlar.push(x));
  if (BOLUM.includes('form')) {
    Object.assign(T, await formBolumu(dunya, tarayici));
    kaydet(T);
    yaz('✓ form: doldur → gönder → liste → ayrıntı → onay (yarış korundu) → Form 110 çıktısı');
  }
  if (BOLUM.includes('taslak')) {
    T.B = await taslakBolumu(dunya, tarayici, T);
    kaydet({ B: T.B });
    yaz('✓ taslak: kapat/aç, sayfa yenileme (fotoğrafla), baştan başla');
  }
  if (BOLUM.includes('gorev')) {
    const r = await gorevBolumu(dunya, tarayici, T);
    kaydet(r);
    T.C = r.C;
    yaz('✓ görev: adım denetimleri → gönder → düzeltme → yeniden gönder → hareket izni');
  }
  if (BOLUM.includes('kod')) {
    kaydet({ K: await kodBolumu(dunya, tarayici) });
    yaz('✓ kod: geçersiz kod uyarısı, kodla şablon yükleme, şablon silme');
  }
  if (BOLUM.includes('hm')) {
    kaydet(await hmBolumu(dunya, tarayici));
    yaz('✓ harekât merkezi: boş, dolu (2 araç), yatay, öneri; kapanınca güncelleme durur');
  }
  if (BOLUM.includes('yetkisiz')) {
    kaydet({ Y: await yetkisizBolumu(dunya, tarayici, T) });
    yaz('✓ yetkisiz: karar ve şablon düğmesi yok');
  }
  if (BOLUM.includes('uzun')) {
    kaydet(await uzunBolumu(dunya, tarayici));
    yaz('✓ uzun adlar: şablon, kişi, plaka, araç tipi, güzergah taşmıyor');
  }
  const tekil = [...new Set(telefonlar)];
  for (const t of tekil) dogrula(t.hatalar().length === 0, t.ad + ' sayfa hatası: ' + t.hatalar().join(' | '));
  dogrula(dunya.sunucu.uyarilar.length === 0, 'sunucu uyarısı: ' + dunya.sunucu.uyarilar.join(' | '));
  dogrula(dunya.sunucu.istekBul(k => k.engellendi).length === 0, 'taklit edilmeyen dış istek var');
  yaz('GEÇTİ · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn · ' + EN + 'x' + BOY);
} catch (e) {
  console.error('BAŞARISIZ:', e);
  if (OLAY.length) console.error('gezinme/çökme:', OLAY.join(' | '));
  for (const t of [...new Set(telefonlar)]) {
    try {
      await t.page.screenshot({
        path: path.join(EKRAN || path.join(path.dirname(new URL(import.meta.url).pathname), 'cikti'), 'gorev-HATA-' + t.ad + '.png')
      });
      if (t.hatalar().length) console.error(t.ad + ' hataları:', t.hatalar());
    } catch (_) {}
  }
  kod = 1;
} finally {
  await tarayici.close();
  await dunya.kapat();
}
process.exit(kod);
