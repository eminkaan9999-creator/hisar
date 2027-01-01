// sinama/akis/hesap.mjs — hesap alanının kalıcı sınaması (sahte sunucuyla, çok telefonlu)
// Koş:   node sinama/akis/hesap.mjs [senaryo …] [--ekran=<klasör>] [--kapi=<ilk kapı>] [--v220=<v220 kök klasörü>] [--gor] [--liste]
// Ekran görüntüleri yalnız --ekran verilince alınır: her durum 390×844 ve 360×640 boyutunda <klasör>/<ekran>-<durum>-<genişlik>.png
// Senaryolar sabit beklemeye değil koşula bağlıdır; yalnız "olmamalı" denetimleri (pencere kapanmamalı, yazılmamalı) kısa bir süre izler.
import fs from 'node:fs';
import path from 'node:path';
import { pbkdf2Sync, generateKeyPairSync, randomBytes, createCipheriv } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  kurulumUret,
  kurulumTanit,
  tarayiciAc,
  telefonAc,
  uygulamaSun,
  uygulamaKoku,
  hazirHesap,
  menuSec,
  mesajlarAc,
  bekle,
  dogrula,
  satirCoz,
  istekOzeti,
  MENU,
  KISILER,
  gorunenAd,
  girisAdi,
  SECICI,
  HSEC,
  basvur,
  onayBekle,
  hesaplarAc,
  hesapKarari,
  basvuruOnayla,
  girisYap,
  cikisYap,
  sohbetAc,
  pencereKapat
} from '../dunya.mjs';
import { VARSAYILAN_BIRLIK } from '../sahte-sunucu.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.split('=').slice(1).join('=') : null;
};
const EKRAN = arg('ekran') ? path.resolve(arg('ekran')) : null;
const KAPI = +(arg('kapi') || 0); // 0: işletim sisteminin verdiği boş kapı
const BOYUTLAR = [
  [390, 844],
  [360, 640]
];
const yaz = m => process.stdout.write(m + '\n');
const H = HSEC.hesap;

// ─────────────────────────────────────────── yardımcılar ──────────────────────────────

/** Ekran görüntüsü: iki boyutta, CSS pikseli ölçeğinde (yalnız --ekran verildiyse). */
async function ekran(t, ad) {
  if (!EKRAN) return;
  const p = t.page;
  for (const [w, h] of BOYUTLAR) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    await t.ekranGoruntusu(path.join(EKRAN, ad + '-' + w + '.png'), { scale: 'css' });
  }
  await p.setViewportSize({ width: 390, height: 844 });
}
/** "Olmamalı" denetimi: koşul verilen süre boyunca hiç doğru olmamalı. */
async function olmamali(kosul, sure, ileti) {
  const son = Date.now() + sure;
  while (Date.now() < son) {
    dogrula(!(await kosul()), ileti);
    await new Promise(r => setTimeout(r, 150));
  }
}
const gorunur = (t, sec) => t.page.locator(sec).first().isVisible();
const metin = async (t, sec) => ((await t.page.locator(sec).first().textContent()) || '').replace(/\s+/g, ' ').trim();
const acikMi = (t, id) => t.page.evaluate(i => document.getElementById(i).classList.contains('open'), id);
/** Toast'ta verilen kalıbın görünmesini bekler. */
const toastBekle = (t, kalip, zamanAsimi = 10000) =>
  bekle(async () => kalip.test(await t.toast()), { zamanAsimi, aciklama: t.ad + ': toast bekleniyordu: ' + kalip });
/** Uygulamanın gönderdiği bir hesap isteğini (gövdesindeki işleme göre) bekleyen söz; istek sunucuya ulaşmadan döner. */
const istekYolda = (t, islem) =>
  t.page.waitForRequest(
    r =>
      /\/intikal\/api\/hesap$/.test(r.url().split('?')[0]) &&
      r.method() === 'POST' &&
      (r.postData() || '').includes('"islem":"' + islem + '"'),
    { timeout: 20000 }
  );
/** Hesabın sunucu ile yerel depoda aynı kaldığını bekler (açılıştaki durum denetimi yanıtlandı). */
const durumBekle = (t, en = 1) =>
  t.sunucu.bekle(() => t.sunucu.istekSay({ telefon: t.ad, ad: 'hesap', islem: 'durum' }) >= en, {
    zamanAsimi: 20000,
    aciklama: t.ad + ': durum denetimi yapılmadı'
  });
/** Sunucuya giden doğrulama özeti (uygulamanın hesapTuret işleviyle aynı tuz ve tur sayısı). */
const dogrulamaOzeti = (kanal, ad, sifre) =>
  pbkdf2Sync(sifre, 'hisar-auth|' + kanal + '|' + ad.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr'), 150000, 32, 'sha256').toString(
    'hex'
  );
/** Yatay taşma var mı (sayfa ya da açık pencere gövdesi genişlikten geniş). */
const tasmaVar = t =>
  t.page.evaluate(() => {
    const g = innerWidth + 1;
    if (document.documentElement.scrollWidth > g) return 'belge ' + document.documentElement.scrollWidth;
    for (const s of document.querySelectorAll('.ov.open .sheet'))
      if (s.getBoundingClientRect().width > g || s.scrollWidth > s.clientWidth + 1) return (s.parentNode.id || '?') + ' ' + s.scrollWidth;
    return '';
  });

// uydurma personel (gerçek kişi değildir)
const ADLAR = [
  'Ahmet',
  'Mehmet',
  'Ali',
  'Hasan',
  'Hüseyin',
  'Mustafa',
  'İbrahim',
  'Osman',
  'Yusuf',
  'Burak',
  'Serkan',
  'Okan',
  'Tolga',
  'Cem',
  'Kaan',
  'Eren',
  'Onur',
  'Barış',
  'Volkan',
  'Sinan'
];
const SOYADLAR = [
  'Yılmaz',
  'Kaya',
  'Şahin',
  'Çelik',
  'Yıldırım',
  'Öztürk',
  'Özdemir',
  'Arslan',
  'Doğan',
  'Kılıç',
  'Aslan',
  'Çetin',
  'Kara',
  'Koç',
  'Kurt',
  'Özkan',
  'Şimşek',
  'Erdem',
  'Güneş',
  'Aksoy'
];
const UZUN = [
  ['Abdurrahman Muhammed Emin', 'Karaosmanoğulları'],
  ['Mehmet Ali Rıza', 'Hacıbekiroğulları'],
  ['Hüseyin Hüsnü Cemalettin', 'Kahramanmaraşlıoğlu']
];
const ER_RUTBE = ['Er', 'Onb.', 'Çvş.', 'Uzm.Onb.', 'Uzm.Çvş.'],
  SUBAY_RUTBE = ['Tğm.', 'Ütğm.', 'Astsb.Çvş.', 'Astsb.Kd.Çvş.', 'Astsb.Üçvş.'];
const BOLUKLER = ["1'inci Bölük", "2'nci Bölük", "3'üncü Bölük", 'Karargâh ve Destek Bölüğü'];
const TAKIMLAR = ['Bölük Karargâhı', "1'inci Takım", "2'nci Takım", "3'üncü Takım"];
const ER_GOREV = ['Nişancı', 'Sürücü', 'Yükleyici', 'Muhabere', 'Bakım ve Onarım', 'Sağlık', 'Lojistik'];
/** i'inci uydurma kişinin profili (aynı i hep aynı kişi; ad soyad çiftleri tekildir). */
function kisiUret(i) {
  const subay = i % 5 === 0,
    u = [7, 20, 33].indexOf(i);
  return {
    rutbe: subay ? SUBAY_RUTBE[(i / 5) % SUBAY_RUTBE.length] : ER_RUTBE[i % ER_RUTBE.length],
    sinif: subay ? 'Tnk.' : '',
    adi: u >= 0 ? UZUN[u][0] : ADLAR[i % ADLAR.length],
    soyadi: u >= 0 ? UZUN[u][1] : SOYADLAR[(i * 7 + Math.floor(i / 20)) % SOYADLAR.length],
    bl: BOLUKLER[i % BOLUKLER.length],
    tk: TAKIMLAR[i % TAKIMLAR.length],
    gorev: subay ? 'Takım Komutanı' : ER_GOREV[i % ER_GOREV.length]
  };
}
/** Sunucuya doğrudan hesap ekler (arayüzden geçmeden). */
function hesapEkle(dunya, profil, { onay = 'onayli', yetkili = false } = {}) {
  return dunya.sunucu.hesapEkle({ kanal: dunya.kanal, ad: gorunenAd(profil), giris: girisAdi(profil), profil, onay, yetkili });
}
/**
 * Başka telefonların izleyen kayıtlarını (w<c>) sunucuya yazar: uygulamanın satır biçimiyle (AES-GCM, kurulumun grup anahtarı) şifreler.
 * Bu kişilerin telefonları benzetilmez; yalnız kayıtları gerekir. `once`: kaydın sunucudaki zamanı kaç ms önce olsun.
 */
function izleyenYaz(dunya, kayitlar) {
  const anahtar = Buffer.from(dunya.kurulum.cfg.c.k, 'base64');
  for (const k of kayitlar) {
    const j = generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey.export({ format: 'jwk' });
    const o = {
      ad: k.ad,
      c: k.c,
      cz: k.cz || 'Android',
      rol: 'v',
      pub: { kty: 'EC', crv: 'P-256', x: j.x, y: j.y },
      t: Date.now(),
      bl: k.bl,
      tk: k.tk,
      gr: k.gr
    };
    const iv = randomBytes(12),
      sif = createCipheriv('aes-256-gcm', anahtar, iv);
    const veri = Buffer.concat([iv, sif.update(JSON.stringify(o), 'utf8'), sif.final(), sif.getAuthTag()]).toString('base64');
    const ad = dunya.kanal + 'w' + k.c;
    dunya.sunucu.tablo.konum.set(ad, {
      kanal: ad,
      veri,
      t: new Date(Date.now() - (k.once || 0)).toISOString().replace('Z', '+00:00'),
      sil_h: null
    });
    dogrula(satirCoz(dunya.kurulum, veri).c === k.c, 'izleyen kaydı çözülemedi');
  }
}
/**
 * İzleyenler sekmesinde "Yenile"ye basar ve listedeki satır sayısı sunucudaki w-kayıtlarının sayısına eşit olana dek yineler
 * (uygulama kendi kaydını zamanlayıcılarla yeniden yazabildiği için). `once`: her denemeden önce çalışacak iş.
 */
async function izleyenEsitle(t, once) {
  const p = t.page,
    kanal = t.kurulum.kimlik.kanal;
  for (let i = 0; i < 8; i++) {
    if (once) once();
    const n = t.sunucu.satirlar(kanal, 'w').length;
    await p.click('#izlKap [data-is=izlYenile]');
    await p.waitForFunction(() => !document.querySelector('#izlListe .donen'));
    try {
      await bekle(async () => (await p.locator('#izlListe .satir').count()) === n, { zamanAsimi: 3000 });
      if (t.sunucu.satirlar(kanal, 'w').length === n) return n;
    } catch (_) {}
  }
  throw new Error(t.ad + ': izleyen listesi sunucudaki kayıtlarla eşleşmedi');
}

/** Menü düğmelerinin görünürlüğü (yetki tablosu için). */
const YETKI_OGELER = [
  'bFit',
  'bFollow',
  'bGG',
  'bIndir',
  'bYt',
  'bPoi',
  'bDuzenle',
  'bRapor',
  'bAyar',
  'bSes',
  'bIzl',
  'bAracDavet',
  'bAracKatil',
  'bGuncel',
  'bYon',
  'bProfil'
];
const menuGorunurluk = t =>
  t.page.evaluate(
    L =>
      Object.fromEntries(
        L.map(id => {
          const e = document.getElementById(id);
          return [id, !e ? 'yok' : e.hidden || e.style.display === 'none' ? 'gizli' : 'görünür'];
        })
      ),
    YETKI_OGELER
  );

// ─────────────────────────────────────────── senaryolar ───────────────────────────────

const SENARYOLAR = {
  hesapsiz: {
    aciklama: 'Kurulum var, hesap yok: zorunlu hesap penceresi, form denetimleri, çevrimdışı; paylaşımsız kurulumda hesapsız kullanım',
    async kos(o) {
      const { sunucu, kurulum } = o.dunya;
      const A = await o.telefon('A', { kurulum }),
        p = A.page;
      await p.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      dogrula(
        await p.evaluate(() => document.getElementById('ovHesap').hasAttribute('data-kalici')),
        'hesap penceresi zorunluyken kalıcı olmalı'
      );
      dogrula(await p.locator(H.kapat).isHidden(), 'zorunlu hesap penceresinde ✕ gizli olmalı');
      await p.keyboard.press('Escape');
      await olmamali(async () => !(await acikMi(A, 'ovHesap')), 600, 'Esc zorunlu hesap penceresini kapatmamalı');
      // hesapsızken "Profilim" (menüdeki bağlantıyla aynı çağrı) profil yerine hesap penceresine götürür
      await p.evaluate(() => profilAc(false));
      dogrula(!(await acikMi(A, 'ovProfil')) && (await acikMi(A, 'ovHesap')), 'hesapsızken profil yerine hesap penceresi açık kalmalı');
      dogrula((await metin(A, H.baslik)) === 'Hesap girişi', 'başlık: ' + (await metin(A, H.baslik)));
      dogrula(
        (await gorunur(A, H.giris)) && !(await gorunur(A, H.kayit)) && !(await gorunur(A, H.kodVar)),
        'giriş görünümünde düğmeler yanlış'
      );
      // form nitelikleri: otomatik doldurma, yazı boyu ≥16 px (iOS yakınlaştırmasın), dokunma alanı ≥44 px
      const n = await p.evaluate(() => {
        const g = id => document.getElementById(id),
          y = el => Math.round(el.getBoundingClientRect().height),
          fs_ = el => parseFloat(getComputedStyle(el).fontSize);
        return {
          adAc: g('hsAd').getAttribute('autocomplete'),
          sifreAc: g('hsSifre').getAttribute('autocomplete'),
          sifreTur: g('hsSifre').type,
          adBoy: fs_(g('hsAd')),
          sifreBoy: fs_(g('hsSifre')),
          giris: y(g('hsGiris')),
          goster: [y(g('hsGoster')), Math.round(g('hsGoster').getBoundingClientRect().width)],
          sekme: y(document.querySelector('#hsSek [data-k=kayit]')),
          ad: y(g('hsAd')),
          etiket: !!document.querySelector('label[for=hsAd]') && !!document.querySelector('label[for=hsSifre]'),
          gosterEtiket: g('hsGoster').getAttribute('aria-label')
        };
      });
      dogrula(
        n.adAc === 'username' && n.sifreAc === 'current-password' && n.sifreTur === 'password',
        'otomatik doldurma nitelikleri: ' + JSON.stringify(n)
      );
      dogrula(n.adBoy >= 16 && n.sifreBoy >= 16, 'girdi yazı boyu 16 px altında: ' + JSON.stringify(n));
      dogrula(n.giris >= 44 && n.goster[0] >= 44 && n.goster[1] >= 44 && n.ad >= 44, 'dokunma alanı 44 px altında: ' + JSON.stringify(n));
      dogrula(n.etiket && n.gosterEtiket, 'etiket / aria-label eksik');
      o.not(
        'ölçüler: giriş düğmesi ' +
          n.giris +
          ' px, sekme ' +
          n.sekme +
          ' px, şifre göster ' +
          n.goster.join('×') +
          ' px, girdi ' +
          n.ad +
          ' px'
      );
      // şifreyi göster / gizle
      await p.fill(H.sifre, 'gizli1234');
      await p.click('#hsGoster');
      dogrula(
        (await p.getAttribute(H.sifre, 'type')) === 'text' && (await p.getAttribute('#hsGoster', 'aria-pressed')) === 'true',
        'şifre gösterilmedi'
      );
      await p.click('#hsGoster');
      dogrula((await p.getAttribute(H.sifre, 'type')) === 'password', 'şifre yeniden gizlenmedi');
      await p.fill(H.sifre, '');
      await ekran(A, 'hesap-giris');

      // hesap oluştur sekmesi: profil alanları, birlik yapısı sunucudan
      const bOnce = sunucu.istekSay({ telefon: 'A', islem: 'birlik' });
      await p.click(H.sekme('kayit'));
      await sunucu.bekle(() => sunucu.istekSay({ telefon: 'A', islem: 'birlik' }) > bOnce, { aciklama: 'birlik yapısı istenmedi' });
      dogrula((await metin(A, H.baslik)) === 'Hesap oluştur', 'kayıt başlığı');
      for (const s of ['#hsKayitAlan', '#hsSifre2Alan', '#hsSifreNot', H.kayit]) dogrula(await gorunur(A, s), s + ' görünmeli');
      for (const s of ['#hsGirisAlan', H.giris]) dogrula(!(await gorunur(A, s)), s + ' gizli olmalı');
      dogrula((await p.getAttribute(H.sifre, 'autocomplete')) === 'new-password', 'kayıtta şifre new-password olmalı');
      dogrula((await p.getAttribute(H.sekme('kayit'), 'aria-selected')) === 'true', 'sekme aria-selected');
      await p.waitForFunction(() => document.querySelectorAll('#hsBl option').length > 1);
      const bolukler = await p.$$eval(H.bolum + ' option', L => L.map(x => x.value).filter(Boolean));
      dogrula(
        JSON.stringify(bolukler) === JSON.stringify(VARSAYILAN_BIRLIK.bolukler.map(b => b.ad)),
        'bölükler sunucudaki yapıyla aynı olmalı: ' + bolukler.join(', ')
      );
      await p.selectOption(H.bolum, "1'inci Bölük");
      let tk = await p.$$eval(H.takim + ' option', L => L.map(x => x.value));
      dogrula(
        JSON.stringify(tk) === JSON.stringify(VARSAYILAN_BIRLIK.bolukler[2].takimlar),
        'takımlar seçilen bölüğe göre gelmeli: ' + tk.join(', ')
      );
      await p.selectOption(H.takim, "2'nci Takım");
      await p.selectOption(H.bolum, 'Tabur Karargâhı');
      tk = await p.$$eval(H.takim + ' option', L => L.map(x => x.value));
      dogrula(
        JSON.stringify(tk) === '["Karargâh"]' && (await p.inputValue(H.takim)) === 'Karargâh',
        'bölük değişince takım listesi yenilenmeli: ' + tk.join(', ')
      );
      await ekran(A, 'hesap-kayit');

      // boş gönderim: alan altında hata, istek yok, düğme kilitli kalmaz
      await p.selectOption(H.bolum, '');
      await p.click(H.kayit);
      for (const a of ['Rutbe', 'Adi', 'Soyadi', 'Bl', 'Gorev']) {
        dogrula(await gorunur(A, '#hs' + a + 'Hata'), 'hs' + a + ' alanının altında hata görünmeli');
        dogrula((await p.getAttribute('#hs' + a, 'aria-invalid')) === 'true', 'hs' + a + ' aria-invalid olmalı');
      }
      dogrula(await p.evaluate(() => document.activeElement && document.activeElement.id === 'hsRutbe'), 'ilk hatalı alana odaklanmalı');
      dogrula(
        sunucu.istekSay({ telefon: 'A', islem: 'kayit' }) === 0 && !(await p.locator(H.kayit).isDisabled()),
        'hatalı formda istek gitmemeli, düğme açık kalmalı'
      );
      await ekran(A, 'hesap-kayit-hata');
      await p.fill('#hsAdi', 'Murat');
      dogrula(!(await gorunur(A, '#hsAdiHata')), 'yazınca o alanın hatası kalkmalı');
      // zayıf şifre, şifre tekrarı
      const S = KISILER.surucu;
      await p.selectOption(H.rutbe, S.rutbe);
      await p.fill(H.soyadi, S.soyadi);
      await p.selectOption(H.bolum, S.bl);
      await p.selectOption(H.takim, S.tk);
      await p.selectOption(H.gorev, S.gorev);
      await p.fill(H.sifre, '12345678');
      await p.fill(H.sifre2, '12345678');
      await p.click(H.kayit);
      dogrula(/rakam/i.test(await metin(A, '#hsSifreHata')), 'yalnız rakamlı şifre reddedilmeli: ' + (await metin(A, '#hsSifreHata')));
      await p.fill(H.sifre, 'gecit1234');
      await p.fill(H.sifre2, 'gecit12345');
      await p.click(H.kayit);
      dogrula(/aynı değil/.test(await metin(A, '#hsSifre2Hata')), 'şifre tekrarı farklıyken uyarmalı');
      dogrula(sunucu.istekSay({ telefon: 'A', islem: 'kayit' }) === 0, 'hatalı şifrede istek gitmemeli');
      // gör yönetici kuralı: yönetici görevi yalnız subay / astsubay
      await p.selectOption(H.gorev, 'Bölük Komutanı');
      await p.fill(H.sifre2, 'gecit1234');
      await p.click(H.kayit);
      dogrula(/subay/.test(await metin(A, '#hsGorevHata')), 'erbaşa yönetici görevi verilmemeli');
      await p.selectOption(H.gorev, S.gorev);

      // çevrimdışı: bildirim görünür, istek gitmez, açık ileti
      await A.context.setOffline(true);
      await p.waitForSelector(H.cevrimdisi, { state: 'visible' });
      await p.click(H.kayit);
      await bekle(async () => /internet bağlantısı yok/i.test(await metin(A, H.durum)), { aciklama: 'çevrimdışı iletisi' });
      dogrula(sunucu.istekSay({ telefon: 'A', islem: 'kayit' }) === 0, 'çevrimdışıyken istek gitmemeli');
      await ekran(A, 'hesap-cevrimdisi');
      await A.context.setOffline(false);
      await p.waitForSelector(H.cevrimdisi, { state: 'hidden' });
      // giriş sekmesine dönüş
      await p.click(H.sekme('giris'));
      dogrula((await metin(A, H.baslik)) === 'Hesap girişi' && !(await gorunur(A, '#hsSifre2Alan')), 'giriş sekmesine dönülmedi');
      dogrula((await p.getAttribute(H.sifre, 'autocomplete')) === 'current-password', 'girişte şifre current-password olmalı');

      // paylaşımsız kurulum: hesap zorunlu değil; uygulama hesapsız kullanılır, hesap penceresi kapatılabilir
      const k2 = kurulumUret({ kanalli: false });
      kurulumTanit(sunucu, k2);
      const B = await o.telefon('B', { kurulum: k2 });
      await olmamali(() => acikMi(B, 'ovHesap'), 2500, 'paylaşımsız kurulumda hesap penceresi kendiliğinden açılmamalı');
      await menuSec(B, MENU.hesaplar);
      await B.page.waitForSelector(HSEC.izleyenler.pencere + '.open');
      dogrula(!(await gorunur(B, '#izlSekKap')), 'hesapsızken sekmeler gizli olmalı');
      await bekle(async () => /İzleyen listesi yok/.test(await metin(B, '#izlListe')), { aciklama: 'paylaşımsız izleyen boş durumu' });
      dogrula((await metin(B, '#kimDegis')) === 'Giriş yap', 'hesapsızken düğme "Giriş yap" olmalı');
      await ekran(B, 'izl-kanalsiz');
      await B.page.click('#kimDegis');
      await B.page.waitForSelector(H.pencere + '.open');
      dogrula(
        !(await B.page.evaluate(() => document.getElementById('ovHesap').hasAttribute('data-kalici'))) && (await gorunur(B, H.kapat)),
        'paylaşımsız kurulumda hesap penceresi kapatılabilir olmalı'
      );
      dogrula((await gorunur(B, H.kodVar)) === false, 'kurulum varken "Kurulum kodum var" gizli olmalı');
      await ekran(B, 'hesap-kanalsiz');
      await B.page.keyboard.press('Escape');
      await B.page.waitForSelector(H.pencere, { state: 'hidden' });
    }
  },

  basvuru: {
    aciklama: 'Kayıt başvurusu → onay bekleniyor → yönetici onayı (iki telefon) · ret',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const kh = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
      const K = await o.telefon('K', { kurulum, hesap: kh });
      const B = await o.telefon('B', { kurulum });
      await B.page.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      await basvur(B, { profil: KISILER.surucu, sifre: 'gecit1234' });
      const bh = await B.hesap();
      dogrula(
        bh && bh.onay === 'bekliyor' && (await B.depoOku('it_oturum')),
        'başvuru sonrası yerel hesap "bekliyor" olmalı: ' + JSON.stringify(bh)
      );
      const kayit = sunucu.sonIstek({ telefon: 'B', islem: 'kayit' });
      dogrula(
        kayit &&
          kayit.govde &&
          kayit.govde.giris === 'Murat Demir' &&
          kayit.govde.profil.bl === "1'inci Bölük" &&
          /^[0-9a-f]{64}$/.test(kayit.govde.dogrula),
        'kayıt isteği: ' + JSON.stringify(kayit && kayit.govde).slice(0, 200)
      );
      dogrula(!JSON.stringify(kayit.govde).includes('gecit1234'), 'şifre sunucuya düz metin gitmemeli');
      dogrula(sunucu.hesapBul(kanal, 'Murat Demir').onay === 'bekliyor', 'sunucuda hesap bekliyor olmalı');
      dogrula(
        (await metin(B, H.baslik)) === 'Onay bekleniyor' && /Murat DEMİR/.test(await metin(B, H.bekleMetin)),
        'onay bekleniyor görünümü'
      );
      dogrula(
        (await gorunur(B, H.durumKontrol)) &&
          (await metin(B, H.cik)) === 'Çıkış yap' &&
          !(await gorunur(B, H.form)) &&
          !(await gorunur(B, '#hsSekKap')),
        'bekleme görünümündeki düğmeler'
      );
      dogrula(
        await B.page.evaluate(() => document.getElementById('ovHesap').hasAttribute('data-kalici')),
        'onay beklerken pencere kalıcı olmalı'
      );
      await ekran(B, 'hesap-bekliyor');
      // elle durum yenileme: henüz onaylanmadı
      await B.page.click(H.durumKontrol);
      await toastBekle(B, /henüz onaylanmadı/);
      dogrula(/Son denetim/.test(await metin(B, H.bekleSon)), 'son denetim zamanı yazılmalı');

      // yönetici: başvuru kartı, sekme rozeti
      await durumBekle(K);
      await hesaplarAc(K);
      const kart = K.page.locator('#hsListe [data-c]', { hasText: 'Murat' });
      dogrula((await kart.locator('[data-k=onayli]').count()) === 1, 'bekleyen başvuru kartında Onayla düğmesi olmalı');
      dogrula(
        /1 onay bekliyor/.test(await metin(K, '#hsListeBas')),
        'liste başlığı bekleyen sayısını göstermeli: ' + (await metin(K, '#hsListeBas'))
      );
      dogrula((await metin(K, HSEC.izleyenler.sekme('hesap') + ' .rozet')) === '1', 'Hesaplar sekmesinde rozet 1 olmalı');
      await ekran(K, 'izl-basvuru');
      await basvuruOnayla(K, 'Murat');
      dogrula(/Başvuru onaylansın mı/.test(K.sonOnay || ''), 'onaylama sorulmalı: ' + K.sonOnay);
      await toastBekle(K, /Murat DEMİR · onaylandı/);
      await K.page.waitForFunction(() => !document.querySelector('#hsListe [data-k=onayli]'));
      dogrula(sunucu.hesapBul(kanal, 'Murat Demir').onay === 'onayli', 'sunucuda onaylı olmalı');
      // başvuranın telefonu
      const onayli = await onayBekle(B);
      dogrula(onayli.onay === 'onayli' && onayli.c === bh.c, 'başvuran onaylı hesaba geçmeli');
      await toastBekle(B, /Hesabınız onaylandı/);

      // ret: üçüncü telefon başvurur, yönetici reddeder (önce vazgeçer)
      const C = await o.telefon('C', { kurulum });
      await C.page.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      await basvur(C, { profil: KISILER.nisanci, sifre: 'nisan1234' });
      await hesaplarAc(K);
      const kartC = K.page.locator('#hsListe [data-c]', { hasText: 'Emre' });
      await kartC.locator('[data-k=red]').click();
      await K.page.waitForSelector(HSEC.onay.pencere + '.open');
      dogrula(/reddedilsin/.test(await metin(K, '#onT')), 'ret onay sorusu: ' + (await metin(K, '#onT')));
      await ekran(K, 'onay-ret');
      await K.page.click(HSEC.onay.hayir);
      await K.page.waitForSelector(HSEC.onay.pencere, { state: 'hidden' });
      dogrula(sunucu.istekSay({ telefon: 'K', islem: 'karar:red' }) === 0, 'vazgeçince karar gitmemeli');
      await hesapKarari(K, 'Emre', 'red');
      await toastBekle(K, /başvuru reddedildi/);
      dogrula(sunucu.hesapBul(kanal, 'Emre Yıldız').onay === 'red', 'sunucuda ret olmalı');
      await C.page.click(H.durumKontrol);
      await C.page.waitForFunction(() => document.getElementById('hsBaslik').textContent === 'Başvuru reddedildi');
      dogrula((await C.hesap()) === null && /Emre YILDIZ/.test(await metin(C, H.bekleMetin)), 'ret sonrası yerel hesap silinmeli');
      dogrula((await metin(C, H.cik)) === 'Giriş ekranına dön', 'ret görünümünde dönüş düğmesi');
      await ekran(C, 'hesap-red');
      await C.page.click(H.cik);
      await C.page.waitForSelector(H.giris, { state: 'visible' });
      const r = await girisYap(C, { ad: 'Emre Yıldız', sifre: 'nisan1234' });
      dogrula(r.durum === 'hata' && /reddedildi/.test(r.ileti), 'reddedilen hesapla giriş: ' + JSON.stringify(r));
    }
  },

  giris: {
    aciklama: 'Giriş: yanlış şifre, bilinmeyen ad, çevrimdışı, doğru şifre · oturum görünümü · çıkış (onaylı)',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const hs = hazirHesap(sunucu, kurulum, { profil: KISILER.surucu, sifreDogrulama: dogrulamaOzeti(kanal, 'Murat Demir', 'gecit1234') });
      const G = await o.telefon('G', { kurulum }),
        p = G.page;
      await p.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      // yanlış şifre (yanıt gecikmeli: düğme kilitli, çift gönderim yok)
      sunucu.ariza({ ad: 'hesap', islem: 'giris', gecikme: 1500 });
      const once = sunucu.istekSay({ telefon: 'G', islem: 'giris' });
      await p.fill(H.ad, 'Murat Demir');
      await p.fill(H.sifre, 'yanlis1234');
      await p.click(H.giris);
      dogrula(
        await p.evaluate(() => {
          const b = document.getElementById('hsGiris');
          return b.disabled && b.classList.contains('yukleniyor') && document.getElementById('hsDur').textContent === 'Giriş yapılıyor…';
        }),
        'gönderirken düğme kilitli ve "Giriş yapılıyor…" olmalı'
      );
      await p.evaluate(() => document.getElementById('hsForm').requestSubmit());
      await p.waitForFunction(() => !document.getElementById('hsGiris').disabled);
      dogrula(sunucu.istekSay({ telefon: 'G', islem: 'giris' }) === once + 1, 'çift gönderimde tek istek gitmeli');
      dogrula(
        /Şifre yanlış/.test(await metin(G, H.durum)) && (await p.getAttribute(H.sifre, 'aria-invalid')) === 'true',
        'yanlış şifre iletisi ve alan işareti'
      );
      await ekran(G, 'hesap-giris-hata');
      // bilinmeyen ad
      let r = await girisYap(G, { ad: 'Ali Veli', sifre: 'gecit1234' });
      dogrula(
        r.durum === 'hata' && /bulunamadı/.test(r.ileti) && (await p.getAttribute(H.ad, 'aria-invalid')) === 'true',
        'bilinmeyen ad: ' + JSON.stringify(r)
      );
      // çevrimdışı
      await G.context.setOffline(true);
      const once2 = sunucu.istekSay({ telefon: 'G', islem: 'giris' });
      r = await girisYap(G, { ad: 'Murat Demir', sifre: 'gecit1234' });
      dogrula(
        r.durum === 'hata' && /internet bağlantısı yok/i.test(r.ileti) && sunucu.istekSay({ telefon: 'G', islem: 'giris' }) === once2,
        'çevrimdışı giriş: ' + JSON.stringify(r)
      );
      await G.context.setOffline(false);
      // doğru şifre
      r = await girisYap(G, { ad: 'Murat Demir', sifre: 'gecit1234' });
      dogrula(r.durum === 'acildi', 'doğru şifreyle giriş açılmalı: ' + JSON.stringify(r));
      const gh = await G.hesap();
      dogrula(gh && gh.c === hs.c && gh.onay === 'onayli' && (await G.depoOku('it_oturum')), 'girişten sonra yerel hesap ve oturum');
      await toastBekle(G, /Hoş geldiniz/);
      dogrula((await p.inputValue(H.sifre)) === '', 'girişten sonra şifre alanı temizlenmeli');
      // oturum açık görünümü ("Hesabım")
      await p.evaluate(() => hesapAc());
      await p.waitForSelector(H.oturum, { state: 'visible' });
      dogrula(
        (await metin(G, H.baslik)) === 'Hesabım' && (await metin(G, H.cik)) === 'Çıkış yap' && (await gorunur(G, H.kapat)),
        'oturum görünümü'
      );
      await ekran(G, 'hesap-oturum');
      await p.click(H.kapat);
      await p.waitForSelector(H.pencere, { state: 'hidden' });
      // çıkış: önce vazgeç, sonra onayla
      await menuSec(G, MENU.hesaplar);
      await p.waitForSelector(HSEC.izleyenler.pencere + '.open');
      dogrula(!(await gorunur(G, '#izlSekKap')), 'personelde hesap sekmesi görünmemeli');
      await bekle(async () => !/yükleniyor/.test(await metin(G, '#izlListe')), { aciklama: 'izleyen listesi yüklenmedi' });
      await ekran(G, 'izl-personel');
      await p.click(HSEC.izleyenler.hesapDugmesi);
      await p.waitForSelector(HSEC.onay.pencere + '.open');
      dogrula(/çıkılsın/.test(await metin(G, '#onT')), 'çıkış onay sorusu');
      await p.click(HSEC.onay.hayir);
      await p.waitForSelector(HSEC.onay.pencere, { state: 'hidden' });
      dogrula((await G.hesap()) !== null, 'vazgeçince hesap kalmalı');
      await cikisYap(G);
      dogrula((await G.depoOku('it_oturum')) === null && (await G.depoOku('it_ecdh')) === null, 'çıkışta oturum ve anahtar silinmeli');
      dogrula((await p.inputValue(H.ad)) === '' && (await metin(G, H.baslik)) === 'Hesap girişi', 'çıkıştan sonra boş giriş formu');
      r = await girisYap(G, { ad: 'Murat Demir', sifre: 'gecit1234' });
      dogrula(r.durum === 'acildi', 'çıkıştan sonra yeniden giriş: ' + JSON.stringify(r));
    }
  },

  baskabirlik: {
    aciklama:
      'Telefonda başka bir birliğin kurulumu kalmış: sunucu yalnız birliğin kurulumuna bakar; kişi onaylayınca silinir, birliğinki hesapla gelir',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya,
        k2 = kurulumUret({ birlik: 'Komşu Birlik' });
      kurulumTanit(sunucu, k2);
      dogrula(k2.kimlik.kanal !== kanal && kanal === sunucu.anaKanal, 'sınamanın ikinci kurulumu başka kanalda olmalı');
      sunucu.hesapEkle({ kanal, ad: 'Hakan Polat', giris: 'Hakan Polat', profil: KISILER.muhabere, dogrula: dogrulamaOzeti(kanal, 'Hakan Polat', 'komsu1234') }); // prettier-ignore
      sunucu.kanalSiki = true;
      const G = await o.telefon('G', { kurulum: k2 }),
        p = G.page,
        dene = async () => {
          await p.fill(H.ad, 'Hakan Polat');
          await p.fill(H.sifre, 'komsu1234');
          await p.click(H.giris);
          await p.waitForSelector(HSEC.onay.pencere + '.open');
        };
      await p.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      await dene();
      dogrula(
        /Kurulum yenilensin mi/.test(await metin(G, HSEC.onay.baslik)),
        'başka kurulum sorusu: ' + (await metin(G, HSEC.onay.baslik))
      );
      await ekran(G, 'hesap-baska-kurulum');
      await p.click(HSEC.onay.hayir);
      await p.waitForSelector(HSEC.onay.pencere, { state: 'hidden' });
      dogrula((await G.depoOku('it_cfg')).u === 'Komşu Birlik', 'vazgeçince kurulum durmalı');
      await dene();
      await p.click(HSEC.onay.evet);
      await p.waitForFunction(() => !localStorage.getItem('it_cfg') && window.__hazir === 1, null, { timeout: 20000 });
      const r = await girisYap(G, { ad: 'Hakan Polat', sifre: 'komsu1234' });
      dogrula(r.durum === 'acildi', 'kurulum silinince hesapla girilmeli: ' + JSON.stringify(r));
      await bekle(async () => ((await G.depoOku('it_cfg')) || {}).u === kurulum.cfg.u, { aciklama: 'birliğin kurulumu hesapla gelmedi' });
    }
  },

  sunucu: {
    aciklama:
      'Veri yalnız kendi sunucumuza gider: eski sunucudan gelen telefon kendini tanıtır, oturumsuz telefon şifreyi bir kez sorar, kurulum yalnız tanınan kişiye sarılır',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya,
        istek = (t, s) => sunucu.istekBul({ telefon: t.ad, ...s });
      // v279'dan kalan telefon: eski sunucuda, aboneliği oranın anahtarıyla kurulu
      sunucu.ariza({ ad: 'konum', durum: 401, govde: { oturum: 0 } });
      const Y = await o.telefon('Y', {
        kurulum,
        hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true }),
        depo: {
          it_sunucu: null,
          it_push: kurulum.cfg.c.t,
          it_pushEp: 'https://push.sahte.invalid/eski',
          it_pushAn: 'eskinin anahtarı',
          it_aboneC: 'eski'
        }
      });
      await Y.page.waitForFunction(() => window.__hazir === 1);
      await sunucu.bekle(() => istek(Y, { ad: 'konum', durum: 200 }).length > 1, {
        aciklama: 'eski sunucudan gelen telefon satır okuyamadı'
      });
      const ilk = istek(Y, { ad: 'konum' })[0],
        tanitma = istek(Y, { ad: 'hesap', islem: 'durum' }).find(k => k.no > ilk.no);
      dogrula(ilk.durum === 401 && tanitma && tanitma.durum === 200, 'oturumu tanınmayan telefon kendini tanıtmalı');
      dogrula(
        istek(Y, { ad: 'konum', durum: 200 }).some(k => k.yol === ilk.yol && k.no > tanitma.no),
        'tanınınca istek yinelenmeli: ' + ilk.yol
      );
      dogrula(!(await Y.page.locator(H.pencere + '.open').count()), 'hesabı tanınan telefondan şifre istenmemeli');
      dogrula((await Y.depoOku('it_sunucu')) === 1, 'telefon kendi sunucumuzda işaretlenmeli');
      for (const a of ['it_push', 'it_pushEp', 'it_pushAn', 'it_aboneC'])
        dogrula((await Y.depoOku(a)) === null, 'eski sunucunun aboneliği silinmeli: ' + a);

      // oturumu olmayan telefon (eski sürümde açılmış hesap): hiçbir satır istemez, şifreyi bir kez sorar
      const hs = sunucu.hesapEkle({ kanal, ad: 'Hakan Polat', giris: 'Hakan Polat', profil: KISILER.muhabere, dogrula: dogrulamaOzeti(kanal, 'Hakan Polat', 'komsu1234') }); // prettier-ignore
      const Z = await o.telefon('Z', {
        kurulum,
        depo: { it_hesap: { ad: hs.ad, c: hs.c, kurucu: false, yetkili: false, onay: 'onayli', kural: true, profil: hs.satir.profil } }
      });
      await Z.page.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      dogrula(!istek(Z, { ad: 'konum' }).length, 'oturumsuz telefon satır istememeli: ' + istek(Z, { ad: 'konum' }).map(istekOzeti));
      await Z.page.fill(H.sifre, 'komsu1234');
      await Z.page.click(H.giris);
      await Z.page.waitForSelector(H.pencere, { state: 'hidden' });
      await sunucu.bekle(() => istek(Z, { ad: 'konum', durum: 200 }).length > 0, { aciklama: 'girişten sonra satırlar okunmadı' });

      /* Yönetici telefonu kurulumu yalnız açık anahtarını konvoyun şifreli kayıtlarında kendisi duyurmuş kişiye sarar: sunucunun listesine uydurulan
         hesap grup anahtarını alamaz */
      const pub = await Y.page.evaluate(async () => {
        const k = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
        return crypto.subtle.exportKey('jwk', k.publicKey);
      });
      const sar = (c, p) => Y.page.evaluate(([c, p]) => snPubTamam({ c, pub: p }), [c, p]);
      dogrula((await sar('uydrma', pub)) === false, 'kayıtlarda görülmeyen hesaba kurulum sarılmamalı');
      dogrula((await sar('uydrma', null)) === false, 'anahtarsız hesaba kurulum sarılmamalı');
    }
  },

  rutbesiz: {
    aciklama:
      'Rütbeyle açılmış hesaba ("Tnk.Tğm.Ad Soyad") yalnız ad soyadla giriş: kurulumsuz telefonda ("kur": yeniden + kod) ve kurulumlu telefonda ("hesap")',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const kayitAd = 'Tnk.Tğm.Selim Kaya',
        sifre = 'gecit1234';
      const hs = sunucu.hesapEkle({
        kanal,
        ad: 'Tnk.Tğm. Selim KAYA',
        giris: kayitAd,
        profil: KISILER.bolukKomutani,
        dogrula: dogrulamaOzeti(kanal, kayitAd, sifre)
      });
      // kurulumsuz telefon (silinip yeniden eklenmiş uygulama): giriş "kur" işlevine gider, sunucu kayıttaki adı verir
      const R = await o.telefon('R', {});
      await R.page.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      let r = await girisYap(R, { ad: 'Selim Kaya', sifre });
      dogrula(r.durum === 'acildi', 'kurulumsuz telefonda rütbesiz giriş açılmalı: ' + JSON.stringify(r));
      const gh = await R.hesap();
      dogrula(gh && gh.c === hs.c && !!(await R.depoOku('it_cfg')), 'girişten sonra kurulum ve yerel hesap: ' + JSON.stringify(gh));
      const kurG = sunucu.istekBul(k => k.telefon === 'R' && k.ad === 'kur' && k.islem === 'giris');
      dogrula(
        kurG.length === 2 &&
          kurG[0].yanit &&
          kurG[0].yanit.yeniden === kayitAd.toLocaleLowerCase('tr') &&
          kurG[1].yanit &&
          !!kurG[1].yanit.kod,
        '"kur": önce kayıttaki ad, sonra kurulum kodu dönmeli: ' + JSON.stringify(kurG.map(k => [k.durum, k.yanit]))
      );
      // kurulumlu telefon: "hesap" işlevi de aynı adı verir; boşluk ve büyük/küçük harf fark etmez
      const S = await o.telefon('S', { kurulum });
      await S.page.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      r = await girisYap(S, { ad: 'selim   KAYA', sifre: 'yanlis1234' });
      dogrula(r.durum === 'hata' && /Şifre yanlış/.test(r.ileti), 'rütbesiz adla yanlış şifre "Şifre yanlış" demeli: ' + JSON.stringify(r));
      r = await girisYap(S, { ad: 'selim   KAYA', sifre });
      dogrula(r.durum === 'acildi', 'kurulumlu telefonda rütbesiz giriş açılmalı: ' + JSON.stringify(r));
      dogrula(((await S.hesap()) || {}).c === hs.c, 'kurulumlu telefonda yanlış hesap');
      o.not(
        'rütbeyle açılmış hesaba yalnız ad soyadla girildi: kurulumsuz telefonda "kur" kayıttaki adı verdi, kurulumlu telefonda "hesap"'
      );
      // tersi (v247): hesap rütbesiz adla açılmış, ad uygulamanın gösterdiği gibi rütbesiyle yazılıyor
      const duz = 'Kerem Yurt';
      const hd = sunucu.hesapEkle({
        kanal,
        ad: 'Uzm.Çvş. Kerem YURT',
        giris: duz,
        profil: KISILER.surucu,
        dogrula: dogrulamaOzeti(kanal, duz, sifre)
      });
      const U = await o.telefon('U', {});
      await U.page.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      r = await girisYap(U, { ad: 'Uzm.Çvş. Kerem YURT', sifre });
      dogrula(
        r.durum === 'acildi' && ((await U.hesap()) || {}).c === hd.c,
        'kurulumsuz telefonda rütbesiyle yazılan ad: ' + JSON.stringify(r)
      );
      const V = await o.telefon('V', { kurulum });
      await V.page.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      r = await girisYap(V, { ad: 'Uzm. Çvş. Kerem Yurt', sifre: 'yanlis1234' });
      dogrula(r.durum === 'hata' && /Şifre yanlış/.test(r.ileti), 'rütbeli adla yanlış şifre: ' + JSON.stringify(r));
      r = await girisYap(V, { ad: 'Uzm. Çvş. Kerem Yurt', sifre });
      dogrula(
        r.durum === 'acildi' && ((await V.hesap()) || {}).c === hd.c,
        'kurulumlu telefonda rütbesiyle yazılan ad: ' + JSON.stringify(r)
      );
      r = null;
      o.not('rütbesiz açılmış hesaba ad rütbesiyle yazılarak girildi (kurulumsuz ve kurulumlu telefon)');
    }
  },

  davet: {
    aciklama: 'Anahtarsız davet ve izleme adresi (v272): kurulumsuz telefon hesabıyla girer; iPhone önce ana ekrana eklemeyi anlatır',
    async kos(o) {
      const { sunucu, kanal } = o.dunya,
        sifre = 'gecit1234',
        kisi = (profil, ek = {}) => {
          const ad = girisAdi({ ...profil, ...ek });
          sunucu.hesapEkle({
            kanal,
            ad: gorunenAd({ ...profil, ...ek }),
            giris: ad,
            profil: { ...profil, ...ek },
            dogrula: dogrulamaOzeti(kanal, ad, sifre)
          });
          return ad;
        },
        sofor = kisi(KISILER.surucu),
        bakan = kisi(KISILER.bolukKomutani, { soyadi: 'Kaya' }),
        ios =
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
      // yeni telefon, araç daveti: giriş penceresi, ardından araç seçimi
      const A = await o.telefon('A', { ac: false });
      await A.git('#arac');
      let r = await girisYap(A, { ad: sofor, sifre });
      dogrula(r.durum === 'acildi', 'davetle açılan yeni telefonda giriş: ' + JSON.stringify(r));
      await A.page.waitForSelector('#ovArac.open', { timeout: 20000 });
      dogrula((await A.depoOku('it_rol')) === 'arac' && !!(await A.depoOku('it_cfg')), 'davet telefonu araç rolüne almalı');
      await ekran(A, 'davet-arac');
      o.not('kurulumsuz telefon anahtarsız davetle açıldı; hesabıyla girince kurulum geldi, araç penceresi kendiliğinden açıldı');
      // komutan mesajının kutusu araya girer: araç penceresi yitmez, kutu kapanınca açılır (v275)
      const A2 = await o.telefon('A2', { ac: false });
      await A2.git('#arac');
      r = await girisYap(A2, { ad: kisi(KISILER.nisanci), sifre });
      dogrula(r.durum === 'acildi', 'ikinci araç telefonunda giriş: ' + JSON.stringify(r));
      await A2.page.evaluate(() => window.pencereAc('msjKutu'));
      await A2.page.waitForTimeout(6500); // girişten 1,5 sn sonra, güzergah okununca (en çok 4 sn) açılacaktı
      dogrula(!(await acikMi(A2, 'ovArac')) && (await acikMi(A2, 'msjKutu')), 'araç penceresi açık kutunun üstüne açılmamalı');
      await A2.page.click('#msjSonra');
      await A2.page.waitForSelector('#ovArac.open', { timeout: 8000 });
      await pencereKapat(A2, 'ovArac');
      await A2.page.evaluate(() => window.pencereAc('msjKutu'));
      await A2.page.waitForTimeout(700);
      await A2.page.click('#msjSonra');
      await A2.page.waitForTimeout(2500);
      dogrula(!(await acikMi(A2, 'ovArac')), 'kapatılan araç penceresi kendiliğinden yeniden açılmamalı');
      o.not('araya giren mesaj kutusu kapanınca araç penceresi açıldı, kapatılınca bir daha açılmadı');
      // izleme adresi: girişten sonra izleme açılır, kişinin kartı gelir
      const B = await o.telefon('B', { ac: false });
      await B.git('#izle-arac01');
      dogrula(!(await B.depoOku('it_cfg')), 'adres tek başına kurulum getirmemeli');
      r = await girisYap(B, { ad: bakan, sifre });
      dogrula(r.durum === 'acildi', 'izleme adresiyle açılan telefonda giriş: ' + JSON.stringify(r));
      await B.page.waitForSelector('#hedefKart', { timeout: 20000 });
      dogrula((await B.depoOku('it_izle')) === 1 && (await B.depoOku('it_hedef')).c === 'arac01', 'izleme açılmalı');
      // tanınmayan ek hiçbir şey yapmaz
      const C = await o.telefon('C', { ac: false });
      await C.git('#izle-<b>x</b>');
      dogrula((await C.depoOku('it_hedef')) === null && (await C.depoOku('it_izle')) === null, 'bozuk ek işlenmemeli');
      // iPhone'un tarayıcısı: önce ana ekrana ekleme anlatılır; kapatan orada girer ya da kurulum kodunu yapıştırır
      const T = await o.telefon('T', { ac: false, baglam: { userAgent: ios } }),
        t = T.page;
      await T.git('#arac');
      await t.waitForSelector('#kur.open');
      dogrula(
        (await t.isVisible('.kur-ekle')) && !(await t.isVisible('.kur-form')) && !(await t.isVisible('.kur-hazir')),
        'önce ana ekrana ekleme anlatılmalı'
      );
      dogrula((await t.locator('link[rel=manifest]').count()) === 0, 'iPhone simgesi davet adresini taşımalı (tanım dosyası kalkar)');
      await ekran(T, 'davet-iphone');
      await t.click('#kurBtn');
      await t.waitForSelector('#kur:not(.open)', { state: 'attached' });
      await t.click(H.kodVar);
      await t.waitForSelector('#kur.open');
      dogrula(
        (await t.isVisible('.kur-form')) && !(await t.isVisible('.kur-ekle')) && (await t.textContent('#kurBtn')) === 'Kur',
        '"Kurulum kodum var" formu açmalı'
      );
      // ana ekrandaki simge: anlatım yok; adresin eki yalnız ilk açılışta işlenir
      const S = await o.telefon('S', { ac: false, bagimsiz: true, baglam: { userAgent: ios } });
      await S.git('#arac');
      dogrula((await S.depoOku('it_rol')) === 'arac', 'simge ilk açılışta araç rolüne almalı');
      await S.page.evaluate(() => localStorage.setItem('it_rol', '""'));
      await S.git('#arac');
      await S.page.waitForTimeout(900);
      dogrula((await S.depoOku('it_rol')) === '' && !(await acikMi(S, 'kur')), 'simge rolü her açılışta yeniden yazmamalı');
      o.not('iPhone: tarayıcıda anlatım, simgede doğrudan giriş; ek bir kez işlendi');
    }
  },

  cikisYarisi: {
    aciklama: 'Çıkış yarışı: açılış durum sorgusu ve profil kaydı yoldayken çıkış; yanıt gelince hesap geri yazılmamalı',
    async kos(o) {
      const { sunucu, kurulum } = o.dunya;
      const R = await o.telefon('R', { kurulum, hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.surucu }) });
      await durumBekle(R);
      sunucu.ariza({ ad: 'hesap', islem: 'durum', gecikme: 4000, kez: 10 });
      const yolda = istekYolda(R, 'durum');
      await R.yenile();
      await yolda; // açılış sorgusu gönderildi, yanıt 4 sn gecikecek
      await cikisYap(R);
      const cikis = Date.now();
      await R.page.waitForTimeout(6000); // görev tanımı: 6 sn bekle
      const k = sunucu
        .istekBul({ telefon: 'R', ad: 'hesap', islem: 'durum' })
        .find(x => x.ariza && x.zaman < cikis && x.zaman + x.ms > cikis);
      dogrula(
        k,
        'durum sorgusu çıkış anında yolda değildi (sınama geçersiz): ' +
          JSON.stringify(sunucu.istekBul({ telefon: 'R', islem: 'durum' }).map(x => [x.zaman - cikis, x.ms]))
      );
      dogrula(
        (await R.hesap()) === null && (await R.depoOku('it_oturum')) === null,
        'çıkıştan sonra gelen durum yanıtı hesabı geri yazdı: ' + JSON.stringify(await R.hesap())
      );
      dogrula(await acikMi(R, 'ovHesap'), 'çıkıştan sonra hesap penceresi açık kalmalı');
      o.not('durum yanıtı çıkıştan ' + (k.zaman + k.ms - cikis) + ' ms sonra geldi; it_hesap boş kaldı');

      // profil kaydı yoldayken çıkış
      const P = await o.telefon('P', { kurulum, hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.nisanci }) });
      await durumBekle(P);
      await menuSec(P, MENU.profil);
      await P.page.waitForSelector(HSEC.profil.pencere + '.open');
      await P.page.selectOption(HSEC.profil.gorev, 'Yükleyici');
      sunucu.ariza({ ad: 'hesap', islem: 'profil', gecikme: 4000 });
      const pyolda = istekYolda(P, 'profil');
      await P.page.click(HSEC.profil.kaydet);
      await pyolda;
      dogrula(await P.page.evaluate(() => document.getElementById('pfKaydet').disabled), 'kaydederken düğme kilitli olmalı');
      await cikisYap(P);
      const cikis2 = Date.now();
      await P.page.waitForTimeout(6000);
      const k2 = sunucu
        .istekBul({ telefon: 'P', ad: 'hesap', islem: 'profil' })
        .find(x => x.ariza && x.zaman < cikis2 && x.zaman + x.ms > cikis2);
      dogrula(k2, 'profil isteği çıkış anında yolda değildi (sınama geçersiz)');
      dogrula((await P.hesap()) === null, 'çıkıştan sonra gelen profil yanıtı hesabı geri yazdı: ' + JSON.stringify(await P.hesap()));
      dogrula(!/Profil kaydedildi/.test(await P.toast()) && !(await acikMi(P, 'ovProfil')), 'çıkıştan sonra profil sonucu gösterilmemeli');
    }
  },

  profil: {
    aciklama: 'Profil düzenle / kaydet (yerel depo + sunucu isteği), birlik-bölük-takım seçimi, eksik profil uyarısı',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const BIRLIK = {
        tabur: 'Sınama Taburu',
        bolukler: [
          { ad: "1'inci Bölük", takimlar: ['Bölük Karargâhı', "1'inci Takım", "2'nci Takım"] },
          { ad: "2'nci Bölük", takimlar: ['Bölük Karargâhı', "1'inci Takım"] },
          { ad: 'Destek Bölüğü', takimlar: [] }
        ]
      };
      sunucu.ayarYaz(kanal, { birlik: BIRLIK });
      const hs = hazirHesap(sunucu, kurulum, { profil: KISILER.surucu });
      const P = await o.telefon('P', { kurulum, hesap: hs }),
        p = P.page,
        F = HSEC.profil;
      await durumBekle(P);
      const bOnce = sunucu.istekSay({ telefon: 'P', islem: 'birlik' });
      await menuSec(P, MENU.profil);
      await p.waitForSelector(F.pencere + '.open');
      await sunucu.bekle(() => sunucu.istekSay({ telefon: 'P', islem: 'birlik' }) > bOnce, {
        aciklama: 'profil açılınca birlik yapısı istenmedi'
      });
      await p.waitForFunction(() => [...document.querySelectorAll('#pfBl option')].some(x => x.value === 'Destek Bölüğü'));
      const deger = async s => p.inputValue(s);
      dogrula(
        (await deger(F.rutbe)) === 'Uzm.Çvş.' &&
          (await deger(F.adi)) === 'Murat' &&
          (await deger(F.bolum)) === "1'inci Bölük" &&
          (await deger(F.takim)) === "2'nci Takım" &&
          (await deger(F.gorev)) === 'Sürücü',
        'profil alanları dolu gelmeli'
      );
      dogrula((await metin(P, '#pfBaslik')) === 'Profilim' && (await metin(P, F.sonra)) === 'Vazgeç', 'profil başlığı / ikincil düğme');
      await ekran(P, 'profil-dolu');
      const bl = await p.$$eval(F.bolum + ' option', L => L.map(x => x.value).filter(Boolean));
      dogrula(
        JSON.stringify(bl) === JSON.stringify(BIRLIK.bolukler.map(b => b.ad)),
        'bölükler kurucunun yapısından gelmeli: ' + bl.join(', ')
      );
      await p.selectOption(F.bolum, 'Destek Bölüğü');
      dogrula(await p.locator(F.takim).isDisabled(), 'takımsız bölükte takım seçimi kapalı olmalı');
      await p.selectOption(F.bolum, "2'nci Bölük");
      const tk = await p.$$eval(F.takim + ' option', L => L.map(x => x.value));
      dogrula(JSON.stringify(tk) === JSON.stringify(BIRLIK.bolukler[1].takimlar), 'takımlar: ' + tk.join(', '));
      await p.selectOption(F.takim, "1'inci Takım");
      // alan hatası
      await p.fill(F.adi, '');
      await p.click(F.kaydet);
      dogrula(await gorunur(P, '#pfAdiHata'), 'boş adda alan hatası görünmeli');
      dogrula(sunucu.istekSay({ telefon: 'P', islem: 'profil' }) === 0, 'hatalı profilde istek gitmemeli');
      await ekran(P, 'profil-hata');
      await p.fill(F.adi, 'Murat');
      await p.selectOption(F.gorev, 'Bölük Komutanı');
      await p.click(F.kaydet);
      dogrula(/subay/.test(await metin(P, '#pfGorevHata')), 'erbaşa yönetici görevi verilmemeli');
      await p.selectOption(F.gorev, 'Yükleyici');
      await p.click(F.kaydet);
      const k = await sunucu.bekle(() => sunucu.sonIstek({ telefon: 'P', islem: 'profil' }), { aciklama: 'profil isteği gitmedi' });
      dogrula(
        k.durum === 200 &&
          k.govde.profil.bl === "2'nci Bölük" &&
          k.govde.profil.tk === "1'inci Takım" &&
          k.govde.profil.gorev === 'Yükleyici',
        'profil isteği: ' + JSON.stringify(k.govde.profil)
      );
      await p.waitForSelector(F.pencere, { state: 'hidden' });
      await toastBekle(P, /Profil kaydedildi/);
      const ph = await P.hesap();
      dogrula(
        ph.profil.bl === "2'nci Bölük" && ph.profil.gorev === 'Yükleyici',
        'yerel profil güncellenmeli: ' + JSON.stringify(ph.profil)
      );
      dogrula(sunucu.hesapBul(kanal, hs.c).profil.gorev === 'Yükleyici', 'sunucudaki profil güncellenmeli');
      await sunucu.bekle(
        () => {
          const s = sunucu.satir(kanal, 'w' + hs.c);
          return s && satirCoz(kurulum, s.veri).bl === "2'nci Bölük";
        },
        { aciklama: 'izleyen kaydı yeni bölükle yazılmadı' }
      );

      // yarış: izleyen kaydı yazılırken yapılan ikinci profil kaydı yutulmamalı; süren yazım bitince yeni bölükle yeniden yazılır
      const wEk = new RegExp('"ek":"(dn)?w' + hs.c + '"');
      let tutuldu,
        ileri = 0;
      const tutulma = new Promise(r => (tutuldu = r));
      await p.route('**/intikal/api/konum', async route => {
        if (!ileri && wEk.test(route.request().postData() || '')) {
          tutuldu(); // ilk izleyen kaydı yazımı 6 sn tutulur (yazım "sürüyor")
          await new Promise(r => setTimeout(r, 6000));
          ileri = Date.now();
        }
        await route.fallback();
      });
      const profilKaydetVe = async (bolum, takim) => {
        const n = sunucu.istekSay({ telefon: 'P', islem: 'profil' });
        await menuSec(P, MENU.profil);
        await p.waitForSelector(F.pencere + '.open');
        await p.selectOption(F.bolum, bolum);
        if (takim) await p.selectOption(F.takim, takim);
        await p.click(F.kaydet);
        await sunucu.bekle(() => sunucu.istekSay({ telefon: 'P', islem: 'profil' }) > n, { aciklama: 'profil isteği gitmedi' });
        await p.waitForSelector(F.pencere, { state: 'hidden' });
        return sunucu.sonIstek({ telefon: 'P', islem: 'profil' });
      };
      await profilKaydetVe('Destek Bölüğü');
      await Promise.race([tutulma, new Promise((_, red) => setTimeout(() => red(new Error('izleyen kaydı yazımı yakalanamadı')), 15000))]);
      const k2 = await profilKaydetVe("1'inci Bölük", "1'inci Takım");
      await sunucu.bekle(
        () => {
          const s = sunucu.satir(kanal, 'w' + hs.c);
          return s && satirCoz(kurulum, s.veri).bl === "1'inci Bölük";
        },
        { zamanAsimi: 20000, aciklama: 'yazım sürerken yapılan profil kaydı izleyen kaydına yansımadı' }
      );
      dogrula(ileri > 0 && k2.zaman + k2.ms < ileri, 'sınama yarışı kuramadı: ikinci kayıt ilk yazım sürerken bitmeliydi');
      await p.unroute('**/intikal/api/konum');
      // tutulan yazım (hangi tetikten gelirse gelsin) eski profille sahte sunucuya ulaşmalı — sayfa yönlendirmesi isteği dışarı
      // kaçırmaz; ara durumlar atlanabilir ama en son yazım en güncel profil olmalı
      const sira = sunucu.istekler
        .filter(k => k.telefon === 'P' && k.ad === 'konum' && k.islem === 'yaz' && String(k.ek).endsWith('w' + hs.c) && k.zaman >= ileri)
        .map(k => satirCoz(kurulum, k.govde.veri).bl);
      dogrula(
        sira.length >= 2 && sira[0] !== "1'inci Bölük" && sira[sira.length - 1] === "1'inci Bölük",
        'izleyen yazım sırası: ' + sira.join(' → ')
      );
      o.not(
        'ikinci profil kaydı, süren izleyen yazımından ' + (ileri - k2.zaman - k2.ms) + ' ms önce bitti; kayıt yeni bölükle yeniden yazıldı'
      );

      // eksik profil: menüde "Eksik", açılıştan sonra bir kez sorulur, "Sonra" ile kapanınca yeniden açılmaz
      const eh = sunucu.hesapEkle({ kanal, ad: 'Hakan Polat', giris: 'Hakan Polat' });
      const E = await o.telefon('E', {
        kurulum,
        hesap: {
          c: eh.c,
          depo: {
            it_hesap: { ad: eh.ad, c: eh.c, kurucu: false, yetkili: false, onay: 'onayli', kural: true, profil: null },
            it_oturum: eh.oturum
          }
        }
      });
      await E.page.waitForFunction(() => {
        const d = document.querySelector('#bProfil [data-durum]');
        return !!d && !d.hidden && d.textContent === 'Eksik';
      });
      await E.page.waitForSelector(F.pencere + '.open', { timeout: 15000 });
      dogrula(
        (await metin(E, '#pfBaslik')) === 'Profilinizi tamamlayın' && (await metin(E, F.sonra)) === 'Sonra',
        'eksik profil penceresi'
      );
      dogrula((await E.page.inputValue(F.adi)) === 'Hakan' && (await E.page.inputValue(F.soyadi)) === 'Polat', 'addan ad / soyad tahmini');
      await ekran(E, 'profil-eksik');
      await E.page.click(F.sonra);
      await E.page.waitForSelector(F.pencere, { state: 'hidden' });
      await olmamali(() => acikMi(E, 'ovProfil'), 1500, '"Sonra" denince profil yeniden sorulmamalı');
    }
  },

  yonetim: {
    aciklama: 'Yönetim: görünürlük (yalnız gor gönderilir), birlik yapısı, onay yetkisi bilgisi; yetkisiz erişim',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const K = await o.telefon('K', { kurulum, hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true }) }),
        p = K.page,
        Y = HSEC.yonetim;
      await durumBekle(K);
      dogrula(!(await p.evaluate(() => document.getElementById('bYon').hidden)), 'kurucuda Yönetim görünmeli');
      await menuSec(K, MENU.yonetim);
      await p.waitForSelector(Y.pencere + '.open');
      dogrula((await p.locator('#yonListe .yon-oge').count()) === 14, 'görünürlük listesinde 14 öğe olmalı');
      await ekran(K, 'yon-gor');
      await p.selectOption(Y.oge('bRapor') + ' select', 'kurucu');
      await p.selectOption(Y.oge('bAyar') + ' select', 'yetkili');
      await p.selectOption(Y.oge('bIzl') + ' select', 'kurucu');
      dogrula(await p.locator(Y.oge('bRapor') + ' select').evaluate(e => e.classList.contains('on')), 'değiştirilen satır vurgulanmalı');
      await p.click(Y.kaydet);
      const k = await sunucu.bekle(() => sunucu.sonIstek({ telefon: 'K', islem: 'ayarKaydet' }), { aciklama: 'ayar kaydı gitmedi' });
      dogrula(
        JSON.stringify(k.govde.veri) === JSON.stringify({ gor: { bRapor: 'kurucu', bAyar: 'yetkili', bIzl: 'kurucu' } }),
        'yalnız görünürlük gönderilmeli (R3-15): ' + JSON.stringify(k.govde.veri)
      );
      await p.waitForSelector(Y.pencere, { state: 'hidden' });
      await toastBekle(K, /Kaydedildi/);
      dogrula(
        JSON.stringify((await K.depoOku('it_ayar')).gor) === JSON.stringify({ bRapor: 'kurucu', bAyar: 'yetkili', bIzl: 'kurucu' }),
        'yerel ayar güncellenmeli'
      );
      // onay yetkilisi: "Hesaplar ve izleyenler" "Yalnız ben" olsa da görünür (başvuruları oradan onaylar); "Yalnız ben" olan başka öğe görünmez
      const yetkiliGorur = await p.evaluate(() => {
        const h = JSON.parse(localStorage.getItem('it_hesap'));
        localStorage.setItem('it_hesap', JSON.stringify({ ...h, kurucu: false, yetkili: true }));
        yetkiUygula();
        const s = {
          bIzl: !document.getElementById('bIzl').hidden,
          bRapor: !document.getElementById('bRapor').hidden,
          bAyar: !document.getElementById('bAyar').hidden
        };
        localStorage.setItem('it_hesap', JSON.stringify(h));
        yetkiUygula();
        return s;
      });
      dogrula(
        yetkiliGorur.bIzl && !yetkiliGorur.bRapor && yetkiliGorur.bAyar,
        'onay yetkilisi Hesaplar ve izleyenler ile yetkili öğelerini görmeli, Yalnız ben öğesini görmemeli: ' + JSON.stringify(yetkiliGorur)
      );

      // birlik yapısı
      await menuSec(K, MENU.yonetim);
      await p.waitForSelector(Y.pencere + '.open');
      await p.click(Y.sekme('birlik'));
      dogrula(
        (await gorunur(K, '#yonBirlikB')) && (await gorunur(K, Y.birlikKaydet)) && !(await gorunur(K, Y.kaydet)),
        'birlik sekmesi düğmeleri'
      );
      await p.waitForFunction(() => document.querySelectorAll('#yonBolukler .yon-boluk').length === 5);
      await ekran(K, 'yon-birlik');
      await p.click('#yonBirlikB [data-is=bolukEkle]');
      const yeni = p.locator('#yonBolukler .yon-boluk').last();
      await yeni.locator('[data-alan=ad]').fill("1'inci Bölük");
      await p.click(Y.birlikKaydet);
      dogrula(/başka bir bölük/.test((await yeni.locator('.alan-hata').first().textContent()) || ''), 'aynı adlı bölükte alan hatası');
      dogrula(sunucu.istekSay({ telefon: 'K', islem: 'ayarKaydet' }) === 1, 'hatalı yapıda istek gitmemeli');
      await ekran(K, 'yon-birlik-hata');
      await yeni.locator('[data-alan=ad]').fill("4'üncü Bölük");
      await yeni.locator('[data-alan=tk]').fill("Bölük Karargâhı\n1'inci Takım\n1'inci Takım");
      await p.click(Y.birlikKaydet);
      await toastBekle(K, /Birlik yapısı kaydedildi/);
      const kb = sunucu.sonIstek({ telefon: 'K', islem: 'ayarKaydet' });
      dogrula(
        Object.keys(kb.govde.veri).join() === 'birlik' && kb.govde.veri.birlik.bolukler.length === 6,
        'birlik kaydı: ' + JSON.stringify(kb.govde.veri).slice(0, 200)
      );
      dogrula(
        JSON.stringify(kb.govde.veri.birlik.bolukler[5]) ===
          JSON.stringify({ ad: "4'üncü Bölük", takimlar: ['Bölük Karargâhı', "1'inci Takım"] }),
        'yeni bölük (yinelenen takım bir kez)'
      );
      dogrula(
        JSON.stringify(sunucu.ayar(kanal).gor) === JSON.stringify({ bRapor: 'kurucu', bAyar: 'yetkili', bIzl: 'kurucu' }),
        'birlik kaydı görünürlük ayarını bozmamalı'
      );
      await p.click(Y.sekme('onay'));
      dogrula((await gorunur(K, '#yonOnayB')) && (await gorunur(K, '#yonHesaplar')), 'onay sekmesi');
      await ekran(K, 'yon-onay');
      await p.click('#yonKapat');
      await p.waitForSelector(Y.pencere, { state: 'hidden' });

      // personel: görünürlük uygulanır, Yönetim yok, yonAc etkisiz
      const S = await o.telefon('S', { kurulum, hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.surucu }) });
      await durumBekle(S);
      await S.page.waitForFunction(() => document.getElementById('bRapor').hidden && document.getElementById('bAyar').hidden);
      dogrula(await S.page.evaluate(() => document.getElementById('bYon').hidden), 'personelde Yönetim gizli olmalı');
      await S.page.evaluate(() => yonAc());
      await olmamali(() => acikMi(S, 'ovYon'), 800, 'yetkisiz kişide Yönetim açılmamalı');
      // onay yetkilisi: "yetkili" düzeyi görünür, "kurucu" düzeyi gizli
      const Yt = await o.telefon('Y', { kurulum, hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.bolukKomutani, yetkili: true }) });
      await durumBekle(Yt);
      await Yt.page.waitForFunction(
        () => document.getElementById('bRapor').hidden && !document.getElementById('bAyar').hidden && document.getElementById('bYon').hidden
      );
      // yeni başvuru formu kurucunun birlik yapısını gösterir
      const B = await o.telefon('B', { kurulum });
      await B.page.waitForSelector(H.pencere + '.open', { timeout: 15000 });
      await B.page.click(H.sekme('kayit'));
      await B.page.waitForFunction(() => [...document.querySelectorAll('#hsBl option')].some(x => x.value === "4'üncü Bölük"));
    }
  },

  listeler: {
    aciklama: 'Hesaplar ve izleyenler: boş, 1 ve 40 kişi; karar penceresi; hesapsız izleyen temizliği; onay yetkilisinin görünümü',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const kh = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
      const K = await o.telefon('K', { kurulum, hesap: kh }),
        p = K.page,
        I = HSEC.izleyenler;
      await durumBekle(K);
      await sunucu.bekle(() => sunucu.satir(kanal, 'w' + kh.c), { aciklama: 'kurucunun izleyen kaydı yazılmadı' });
      sunucu.tablo.konum.delete(kanal + 'w' + kh.c); // izleyenler boş görünsün
      // boş
      await menuSec(K, MENU.hesaplar);
      await p.waitForSelector(I.pencere + '.open');
      await p.waitForSelector(I.satir);
      dogrula(
        (await metin(K, '#hsListeBas')) === 'Hesaplar' && /Onaylı personel \(1\)/.test(await metin(K, I.liste)),
        'boş hesap listesi: ' + (await metin(K, I.liste))
      );
      await ekran(K, 'izl-hesap-bos');
      await p.click(I.sekme('izl'));
      await izleyenEsitle(K, () => sunucu.tablo.konum.delete(kanal + 'w' + kh.c)); // uygulama kendi kaydını yeniden yazabilir
      dogrula(/Henüz izleyen hesap yok/.test(await metin(K, I.izleyenListe)), 'boş izleyen durumu: ' + (await metin(K, I.izleyenListe)));
      await ekran(K, 'izl-izleyen-bos');
      // 1 kişi
      const n1 = hesapEkle(o.dunya, KISILER.nisanci, { onay: 'bekliyor' });
      await p.click(I.sekme('hesap'));
      await p.click(I.yenile);
      await p.locator('#hsListe [data-c]', { hasText: 'Emre' }).locator('[data-k=onayli]').waitFor();
      await ekran(K, 'izl-hesap-1');
      izleyenYaz(o.dunya, [{ ad: n1.ad, c: n1.c, bl: KISILER.nisanci.bl, tk: KISILER.nisanci.tk, gr: KISILER.nisanci.gorev }]);
      await p.click(I.sekme('izl'));
      await izleyenEsitle(K);
      dogrula(/Emre YILDIZ/.test(await metin(K, I.izleyenListe)), 'yeni izleyen listede görünmeli');
      await ekran(K, 'izl-izleyen-1');
      // hesapsız izleyen kaydı: kurucu pencereyi açınca silinir
      izleyenYaz(o.dunya, [{ ad: 'Tolga Sezer', c: 'zz9zz9' }]);
      await p.click('#izlKapat');
      await menuSec(K, MENU.hesaplar);
      await sunucu.bekle(() => !sunucu.satir(kanal, 'wzz9zz9'), { aciklama: 'hesapsız izleyen kaydı silinmedi' });
      await toastBekle(K, /1 hesapsız izleyen kaydı silindi/);
      dogrula(sunucu.satir(kanal, 'w' + n1.c), 'hesabı olan izleyen silinmemeli');

      // 40 kişi: 5 bekleyen, 2 ret, 33 onaylı; izleyenler üç zaman kümesinde
      const ek = [];
      for (let i = 1; i <= 38; i++) {
        const pr = kisiUret(i);
        const onay = [3, 12, 21, 30].includes(i) ? 'bekliyor' : [5, 17].includes(i) ? 'red' : 'onayli';
        ek.push({ i, pr, h: hesapEkle(o.dunya, pr, { onay }) });
      }
      izleyenYaz(
        o.dunya,
        ek.map(({ i, pr, h }) => ({
          ad: h.ad,
          c: h.c,
          bl: pr.bl,
          tk: pr.tk,
          gr: pr.gorev,
          cz: i % 2 ? 'iPhone' : 'Android',
          once: i % 3 === 0 ? 0 : i % 3 === 1 ? 3600e3 * (2 + (i % 18)) : 864e5 * (2 + (i % 9))
        }))
      );
      izleyenYaz(o.dunya, [{ ad: kh.ad, c: kh.c, bl: KISILER.kurucu.bl, tk: KISILER.kurucu.tk, gr: KISILER.kurucu.gorev }]); // kurucunun kendi kaydı geri
      await p.click(I.sekme('hesap'));
      await p.click(I.yenile);
      await bekle(async () => /^5 onay bekliyor$/.test(await metin(K, '#hsListeBas')), { aciklama: '40 kişilik liste çizilmedi: ' });
      const lm = await metin(K, I.liste);
      dogrula(/Onaylı personel \(33\)/.test(lm) && /Reddedilenler \(2\)/.test(lm), '40 kişilik liste sayıları: ' + lm.slice(0, 200));
      dogrula((await p.locator('#hsListe .liste.uzun').count()) === 1, '30 kişiyi aşan listede "uzun" sınıfı olmalı');
      dogrula((await p.locator('#hsListe .hsp-basvuru').count()) === 5, '5 başvuru kartı olmalı');
      for (const [w, h] of BOYUTLAR) {
        await p.setViewportSize({ width: w, height: h });
        const t = await tasmaVar(K);
        dogrula(!t, w + ' px genişlikte yatay taşma: ' + t);
      }
      await p.setViewportSize({ width: 390, height: 844 });
      await ekran(K, 'izl-hesap-40');
      await p.evaluate(() => {
        const g = document.querySelector('#ovIzl .p-govde');
        g.scrollTop = g.scrollHeight;
      });
      await ekran(K, 'izl-hesap-40-alt');
      await p.evaluate(() => (document.querySelector('#ovIzl .p-govde').scrollTop = 0));

      /* pencere açıkken gelen yeni başvuru sıranın sonuna eklenir: ekrandaki kartlar yerinde kalır (v264; en yeni başa giriyor, kartlar aşağı
         kayınca başka birinin "Onayla"sı parmağın altına geliyordu) */
      const kartlarinYeri = () =>
        p.$$eval('#hsListe .hsp-basvuru', K_ => K_.map(x => x.dataset.c + ' ' + Math.round(x.getBoundingClientRect().top)));
      const ilkYer = await kartlarinYeri(),
        gecen = hesapEkle(o.dunya, kisiUret(39), { onay: 'bekliyor' });
      // dakikalık başvuru denetimi (000 agIsi) vakti gelmiş gibi başlatılır
      await p.evaluate(() => {
        const asil = Date.now;
        Date.now = () => asil() + 150000;
        try {
          agTik(true);
        } finally {
          Date.now = asil;
        }
      });
      await bekle(async () => (await kartlarinYeri()).length === 6, { aciklama: 'yeni başvuru açık listede görünmedi' });
      const sonYer = await kartlarinYeri();
      dogrula(
        sonYer.slice(0, 5).join() === ilkYer.join() && sonYer[5].startsWith(gecen.c + ' '),
        'yeni başvuru kartları yerinden oynattı: ' + ilkYer.join(' | ') + ' → ' + sonYer.join(' | ')
      );
      sunucu.tablo.hesap = sunucu.tablo.hesap.filter(h => h.c !== gecen.c);
      await p.click(I.yenile);
      await bekle(async () => (await kartlarinYeri()).length === 5, { aciklama: 'liste 5 başvuruya dönmedi' });
      await p.click(I.sekme('izl'));
      await izleyenEsitle(K);
      dogrula((await p.locator('#izlListe .satir').count()) === 40, '40 izleyen görünmeli');
      const im = await metin(K, I.izleyenListe);
      dogrula(
        /Şu an çevrimiçi \(14\)/.test(im) && /Son 24 saat \(13\)/.test(im) && /Daha önce \(13\)/.test(im),
        'izleyen kümeleri: ' + im.slice(0, 160)
      );
      dogrula(/40 izleyen · 14 çevrimiçi/.test(await metin(K, '#izlOzet')), 'izleyen özeti: ' + (await metin(K, '#izlOzet')));
      dogrula(!(await tasmaVar(K)), 'izleyen listesinde yatay taşma');
      await ekran(K, 'izl-izleyen-40');

      // karar penceresi: onaylı subay → onay yetkisi ver
      await p.click(I.sekme('hesap'));
      const subay = ek.find(x => x.i === 10);
      await p.locator('#hsListe button.satir[data-c="' + subay.h.c + '"]').click();
      await p.waitForSelector(HSEC.karar.pencere + '.open');
      for (const kk of ['yetkiVer', 'red', 'sil']) dogrula(await gorunur(K, HSEC.karar.dugme(kk)), 'karar penceresinde ' + kk + ' olmalı');
      await ekran(K, 'hesap-karar');
      await p.click(HSEC.karar.dugme('yetkiVer'));
      // yetki vermek onay penceresinde sorulur
      await p.waitForSelector(HSEC.onay.pencere + '.open');
      dogrula(/Onay yetkisi verilsin mi/.test(await metin(K, HSEC.onay.baslik)), 'yetki verme sorulmalı');
      await p.click(HSEC.onay.evet);
      await toastBekle(K, /onay yetkisi verildi/);
      await p.waitForSelector(HSEC.karar.pencere, { state: 'hidden' });
      dogrula(sunucu.hesapBul(kanal, subay.h.c).yetkili === true, 'sunucuda onay yetkisi verilmeli');
      // silme (onay penceresiyle)
      const silinen = ek.find(x => x.i === 4);
      await hesapKarari(K, gorunenAd(silinen.pr), 'sil');
      dogrula(!sunucu.hesapBul(kanal, silinen.h.c), 'hesap silinmeli');
      await p.waitForFunction(c => !document.querySelector('#hsListe [data-c="' + c + '"]'), silinen.h.c);

      // onay yetkilisi: yalnız kendi biriminin başvurularına karar verebilir
      const yh = hazirHesap(sunucu, kurulum, { profil: KISILER.bolukKomutani, yetkili: true });
      const Yt = await o.telefon('Y', { kurulum, hesap: yh });
      await durumBekle(Yt);
      await hesaplarAc(Yt);
      const kartlar = await Yt.page.$$eval('#hsListe .hsp-basvuru', L =>
        L.map(k => ({ c: k.dataset.c, dugme: !!k.querySelector('[data-k=onayli]') }))
      );
      const birim = c => (sunucu.hesapBul(kanal, c).profil || {}).bl;
      dogrula(
        kartlar.length > 0 && kartlar.every(k => birim(k.c) === "1'inci Bölük"),
        'yetkili yalnız kendi bölüğünün başvurularını görmeli: ' + JSON.stringify(kartlar.map(k => birim(k.c)))
      );
      dogrula(
        kartlar.every(k => k.dugme),
        'kendi bölüğündeki bekleyen başvurulara karar düğmesi olmalı'
      );
      await ekran(Yt, 'izl-yetkili');
    }
  },

  rehber: {
    aciklama: 'Rehber: kendi birliği / tüm personel, arama, favori, boş sonuç; kişi seçip sohbet başlatma',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const kh = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
      const K = await o.telefon('K', { kurulum, hesap: kh });
      await durumBekle(K);
      const kisiler = [KISILER.bolukKomutani, KISILER.nisanci, KISILER.muhabere, ...[1, 2, 3, 6, 7, 8, 9, 11, 13].map(kisiUret)];
      const ek = kisiler.map(pr => ({ pr, h: hesapEkle(o.dunya, pr) }));
      izleyenYaz(
        o.dunya,
        ek.map(({ pr, h }, i) => ({ ad: h.ad, c: h.c, bl: pr.bl, tk: pr.tk, gr: pr.gorev, once: i % 4 === 0 ? 0 : 7200e3 }))
      );
      const S = await o.telefon('S', { kurulum, hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.surucu }) }),
        p = S.page,
        R = HSEC.rehber;
      await durumBekle(S);
      await mesajlarAc(S);
      await p.click(SECICI.mesaj.yeni);
      await p.waitForSelector(R.pencere + '.open');
      await p.waitForSelector(R.kisi);
      dogrula((await p.getAttribute(R.kip('birlik'), 'aria-pressed')) === 'true', 'rehber kendi birliğiyle açılmalı');
      dogrula(
        /Selim KAYA/.test(await metin(S, R.liste)) && /Emre YILDIZ/.test(await metin(S, R.liste)),
        'kendi bölüğündeki kişiler görünmeli'
      );
      dogrula(!(await tasmaVar(S)), 'rehberde yatay taşma');
      await ekran(S, 'rehber-birlik');
      await p.click(R.kip('tum'));
      dogrula((await p.getAttribute(R.kip('tum'), 'aria-pressed')) === 'true', 'tüm personel kipi seçilmeli');
      await p.waitForSelector('#ysL .rhb-grup');
      const grup = p.locator('#ysL [data-is=grup]').first();
      const acik = await grup.getAttribute('aria-expanded');
      await grup.click();
      await bekle(async () => (await p.locator('#ysL [data-is=grup]').first().getAttribute('aria-expanded')) !== acik, {
        aciklama: 'grup açılıp kapanmalı'
      });
      await ekran(S, 'rehber-tum');
      // arama ve favori
      await p.fill(R.ara, 'selim');
      await bekle(async () => (await p.locator(R.kisi).count()) === 1, { aciklama: 'aramada tek kişi kalmalı' });
      const selim = ek[0].h.c;
      await p.click('#ysL [data-fav="' + selim + '"]');
      await toastBekle(S, /Favorilere eklendi/);
      dogrula(((await S.depoOku('it_fav')) || []).includes(selim), 'favori yerel depoya yazılmalı');
      dogrula((await p.getAttribute('#ysL [data-fav="' + selim + '"]', 'aria-pressed')) === 'true', 'favori düğmesi basılı görünmeli');
      await ekran(S, 'rehber-arama');
      await p.fill(R.ara, 'zzxyq');
      await bekle(async () => (await p.locator(R.kisi).count()) === 0, { aciklama: 'sonuçsuz arama' });
      await ekran(S, 'rehber-bos');
      await p.click('#ovYeniS [data-is=araTemizle]');
      await bekle(async () => (await p.locator(R.kisi).count()) > 1, { aciklama: 'arama temizlenince liste dönmeli' });
      // kişi seçip sohbet başlat
      await p.fill(R.ara, 'Selim');
      await p.locator(R.kisi, { hasText: 'Selim' }).first().click();
      await p.waitForSelector(R.pencere, { state: 'hidden' });
      await p.waitForSelector(SECICI.mesaj.sohbet + ':not([hidden])');
      await bekle(async () => (await p.inputValue('#msjKime')) === selim, { aciklama: 'sohbet seçilen kişiye açılmalı' });
      await sohbetAc(S, 'Emre');
      await bekle(async () => (await p.inputValue('#msjKime')) === ek[1].h.c, { aciklama: 'yardımcıyla seçilen kişiye sohbet açılmalı' });
    }
  },

  roller: {
    aciklama: 'Her rol için menüde görünen öğeler (görünürlük ayarıyla); v220 kopyası bulunursa onunla karşılaştırılır',
    async kos(o) {
      const gor = { bFit: 'yetkili', bRapor: 'kurucu', bIzl: 'yetkili', bAyar: 'yetkili', bGuncel: 'kurucu', bSes: 'herkes' };
      const roller = ['kanalsiz', 'hesapsiz', 'personel', 'yetkili', 'kurucu'];
      const tablo = async (url, adEk) => {
        const d = await dunyaKur({ uygulama: { url } });
        const T = {};
        try {
          d.sunucu.ayarYaz(d.kanal, { gor });
          for (const rol of roller) {
            const sec = { depo: { it_ayar: { gor } } };
            if (rol === 'kanalsiz') {
              const k2 = kurulumUret({ kanalli: false });
              kurulumTanit(d.sunucu, k2);
              sec.kurulum = k2;
            } else sec.kurulum = d.kurulum;
            if (rol === 'personel') sec.hesap = hazirHesap(d.sunucu, d.kurulum, { profil: KISILER.surucu });
            if (rol === 'yetkili') sec.hesap = hazirHesap(d.sunucu, d.kurulum, { profil: KISILER.bolukKomutani, yetkili: true });
            if (rol === 'kurucu') sec.hesap = hazirHesap(d.sunucu, d.kurulum, { profil: KISILER.kurucu, kurucu: true });
            const t = await telefonAc(o.tarayici, d.sunucu, { url: d.url, ad: rol + adEk, ...sec });
            try {
              if (sec.hesap) await durumBekle(t).catch(() => {});
              let a = await menuGorunurluk(t),
                b;
              await bekle(
                async () => {
                  b = await menuGorunurluk(t);
                  const ayni = JSON.stringify(a) === JSON.stringify(b);
                  a = b;
                  return ayni;
                },
                { zamanAsimi: 10000, aralik: 700 }
              );
              T[rol] = b;
              if (adEk === '' && sec.hesap) {
                // hesap penceresindeki "Hesaplar ve izleyenler" kısayolu menüdeki öğeyle aynı kurala uymalı
                const kisayol = await t.page.evaluate(() => {
                  const e = document.getElementById('hsIzlSatir');
                  return !e ? 'yok' : e.hidden ? 'gizli' : 'görünür';
                });
                dogrula(kisayol === b.bIzl, rol + ': hesap penceresindeki kısayol ' + kisayol + ', menüdeki öğe ' + b.bIzl);
              }
            } finally {
              if (adEk === '') o.hataTopla(t);
              await t.kapat();
            }
          }
        } finally {
          await d.kapat();
        }
        return T;
      };
      const yeni = await tablo(o.url, '');
      // kural: düzey (herkes 1 · yetkili 2 · kurucu 3) ≥ gerekli düzey ise görünür; Yönetim yalnız kurucuda
      const duzey = { kanalsiz: 1, hesapsiz: 1, personel: 1, yetkili: 2, kurucu: 3 },
        gerek = { herkes: 1, yetkili: 2, kurucu: 3 };
      for (const rol of roller) {
        for (const [id, d] of Object.entries(gor))
          if (duzey[rol] < gerek[d]) dogrula(yeni[rol][id] === 'gizli', rol + ': ' + id + ' gizli olmalı');
        dogrula((yeni[rol].bYon === 'gizli') === duzey[rol] < 3, rol + ': Yönetim yalnız kurucuda görünmeli');
      }
      const satirlar = ['| Öğe | ' + roller.join(' | ') + ' |', '|---|' + roller.map(() => '---').join('|') + '|'];
      for (const id of YETKI_OGELER)
        satirlar.push('| ' + id + (gor[id] ? ' (' + gor[id] + ')' : '') + ' | ' + roller.map(r => yeni[r][id]).join(' | ') + ' |');
      o.not('rol tablosu (yeni):\n' + satirlar.join('\n'));
      if (o.v220) {
        const eski = await tablo(o.v220, '-v220');
        const fark = [];
        for (const r of roller)
          for (const id of YETKI_OGELER)
            if (eski[r][id] !== yeni[r][id]) fark.push(r + '/' + id + ': v220 ' + eski[r][id] + ' · yeni ' + yeni[r][id]);
        dogrula(!fark.length, 'v220 ile farklı: ' + fark.join(' | '));
        o.not('v220 ile aynı (' + roller.length + ' rol × ' + YETKI_OGELER.length + ' öğe)');
      } else o.not('v220 kopyası bulunamadı; karşılaştırma atlandı (--v220=<kök>)');
    }
  }
};

// ─────────────────────────────────────────── koşturucu ───────────────────────────────

async function birSenaryo(ad, tarayici, uyg, v220) {
  const sen = SENARYOLAR[ad],
    bas = Date.now();
  const dunya = await dunyaKur({ uygulama: { url: uyg.url } });
  const telefonlar = [],
    notlar = [],
    ekHatalar = [];
  const o = {
    dunya,
    tarayici,
    url: uyg.url,
    v220: v220 && v220.url,
    not: m => notlar.push(m),
    hataTopla: t => ekHatalar.push(...t.hatalar().map(h => t.ad + ': ' + h)),
    telefon: async (tad, sec = {}) => {
      const t = await telefonAc(tarayici, dunya.sunucu, { url: dunya.url, ad: tad, ...sec });
      telefonlar.push(t);
      return t;
    }
  };
  let hata = null;
  try {
    await sen.kos(o);
    for (const t of telefonlar) dogrula(t.hatalar().length === 0, t.ad + ' sayfasında hata: ' + t.hatalar().join(' | ').slice(0, 600));
    dogrula(!ekHatalar.length, 'sayfa hataları: ' + ekHatalar.join(' | ').slice(0, 600));
    dogrula(dunya.sunucu.uyarilar.length === 0, 'sahte sunucu uyarıları: ' + dunya.sunucu.uyarilar.join(' | '));
    const engellenen = dunya.sunucu.istekBul(k => k.engellendi);
    dogrula(engellenen.length === 0, 'taklit edilmeyen dış istek: ' + engellenen.map(k => k.ad + k.yol.slice(0, 50)).join(' | '));
  } catch (e) {
    hata = e;
  }
  if (hata) {
    const cikti = path.join(BURASI, 'cikti');
    for (const t of telefonlar) {
      try {
        await t.ekranGoruntusu(path.join(cikti, 'hesap-' + ad + '-HATA-' + t.ad + '.png'), { scale: 'css' });
        yaz(
          '   ' +
            t.ad +
            ': açık pencereler ' +
            JSON.stringify(await t.acikPencereler()) +
            ' · toast ' +
            JSON.stringify(await t.toast()) +
            ' · hatalar ' +
            JSON.stringify(t.hatalar()).slice(0, 300)
        );
      } catch (_) {}
    }
    yaz(
      '   son istekler:\n' +
        dunya.sunucu.istekler
          .slice(-12)
          .map(k => '     ' + istekOzeti(k))
          .join('\n')
    );
  }
  for (const t of telefonlar) await t.kapat();
  await dunya.kapat();
  return { ad, hata, sure: Date.now() - bas, notlar };
}

async function ana() {
  if (process.argv.includes('--liste')) {
    for (const [ad, s] of Object.entries(SENARYOLAR)) yaz(ad.padEnd(12) + s.aciklama);
    return 0;
  }
  const secilen = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const bilinmeyen = secilen.filter(a => !SENARYOLAR[a]);
  if (bilinmeyen.length) {
    yaz('Bilinmeyen senaryo: ' + bilinmeyen.join(', ') + ' (bkz. --liste)');
    return 2;
  }
  if (EKRAN) fs.mkdirSync(EKRAN, { recursive: true });
  const uyg = await uygulamaSun({ port: KAPI });
  let v220 = null;
  const v220Kok =
    arg('v220') ||
    [path.resolve(BURASI, '../../../../../../v220/hisar'), path.resolve(BURASI, '../../../../v220/hisar')].find(k =>
      fs.existsSync(path.join(k, 'intikal', 'index.html'))
    );
  if (v220Kok && (secilen.length === 0 || secilen.includes('roller')) && path.resolve(v220Kok) !== uygulamaKoku())
    v220 = await uygulamaSun({ kok: v220Kok, port: KAPI ? KAPI + 1 : 0 });
  // Playwright yakalamasının kapsamadığı bağlantılar (şablondaki önceden bağlantı ipucu, sayfa kapanırken giden keepalive
  // istekleri) makineden çıkmasın: dış trafik hiç dinlenmeyen yerel bir vekile gider, yerel uygulama sunucusu muaf
  const tarayici = await tarayiciAc({
    headless: !process.argv.includes('--gor'),
    proxy: { server: 'http://127.0.0.1:8869', bypass: '127.0.0.1,localhost,[::1]' }
  });
  const sonuclar = [];
  try {
    for (const ad of secilen.length ? secilen : Object.keys(SENARYOLAR)) {
      yaz('▶ ' + ad + ' — ' + SENARYOLAR[ad].aciklama);
      const s = await birSenaryo(ad, tarayici, uyg, v220);
      sonuclar.push(s);
      for (const n of s.notlar) yaz('   · ' + n.replace(/\n/g, '\n     '));
      yaz((s.hata ? '✖ BAŞARISIZ ' : '✔ GEÇTİ ') + ad + ' · ' + (s.sure / 1000).toFixed(1) + ' sn');
      if (s.hata)
        yaz(
          '   ' +
            String((s.hata && s.hata.stack) || s.hata)
              .split('\n')
              .slice(0, 5)
              .join('\n   ')
        );
    }
  } finally {
    await tarayici.close();
    await uyg.kapat();
    if (v220) await v220.kapat();
  }
  const kalan = sonuclar.filter(s => s.hata).length;
  yaz(
    '\n' +
      (kalan
        ? 'SONUÇ: ' + kalan + '/' + sonuclar.length + ' senaryo BAŞARISIZ'
        : 'SONUÇ: ' + sonuclar.length + '/' + sonuclar.length + ' senaryo geçti') +
      ' · ' +
      (sonuclar.reduce((a, s) => a + s.sure, 0) / 1000).toFixed(0) +
      ' sn'
  );
  return kalan ? 1 : 0;
}

ana().then(
  kod => process.exit(kod),
  e => {
    console.error(e);
    process.exit(1);
  }
);
