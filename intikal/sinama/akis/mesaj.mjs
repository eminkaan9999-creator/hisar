// sinama/akis/mesaj.mjs — mesaj alanının kalıcı sınaması (sahte sunucuyla, çok telefonlu)
// Koş:   node sinama/akis/mesaj.mjs [senaryo …] [--ekran=<klasör>] [--kapi=<ilk kapı>] [--v220=<v220 kök klasörü>] [--gor] [--liste]
// Ekran görüntüleri yalnız --ekran verilince alınır: her durum 390×844 ve 360×640 boyutunda <klasör>/<ekran>-<durum>-<genişlik>.png
// Kapı: uygulama --kapi (varsayılan 8850), v220 kopyası bir sonraki kapıda sunulur. Sahte sunucu kapı açmaz (tarayıcı içinde yakalar).
// Senaryolar sabit beklemeye değil koşula bağlıdır; yalnız "olmamalı" denetimleri (yazılmamalı, kutu açılmamalı) kısa bir süre izler.
//
// Mikrofon: tarayıcı Chromium'un sahte ses aygıtıyla açılır (--use-fake-device-for-media-stream); kayıt gerçek MediaRecorder ile yapılır.
// "zararli", "kesinti" ve "cok" senaryoları satırları sunucuya grup anahtarıyla kendileri yazar: grup anahtarı her üyede vardır, kötü niyetli
// bir üyenin (ya da uzun bir geçmişin) yazabileceği satırlar böyle benzetilir. Öteki senaryolarda veriyi uygulamanın kendisi üretir.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, createCipheriv, generateKeyPairSync } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  uygulamaSun,
  uygulamaKoku,
  hazirHesap,
  bekle,
  dogrula,
  satirCoz,
  istekOzeti,
  KISILER,
  gorunenAd,
  pencereKapat,
  anaEkran,
  haritaAc,
  intikalBaslat,
  dokunSurukle,
  menuSec,
  MENU
} from '../dunya.mjs';
// v220 adımları da buradan: dunya.mjs'teki mesajlaşma adımları yeni işaretlemeye geçirilse de v220 sınaması bozulmaz
import { MSEC, mesajlarAc, sohbetAc, mesajGonder, mesajBekle, v220MesajGonder, v220MesajBekle, v220SohbetAc } from './mesaj-yardimci.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.split('=').slice(1).join('=') : null;
};
const EKRAN = arg('ekran') ? path.resolve(arg('ekran')) : null;
const KAPI = +(arg('kapi') || 8850);
const BOYUTLAR = [
  [390, 844],
  [360, 640]
];
const yaz = m => process.stdout.write(m + '\n');
const UZUN = { zamanAsimi: 45000 }; // yoklama 5–12 sn; makine yüklüyken bol süre (bekle / sunucu.bekle için)
const PW_UZUN = { timeout: 45000 }; // aynı süre, Playwright beklemeleri için (onlar zamanAsimi değil timeout okur)

// ─────────────────────────────────────────── yardımcılar ──────────────────────────────

/** İki kare bekler (çizim bitsin). */
const kare = t => t.page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
/**
 * Ekran görüntüsü: iki boyutta, CSS pikseli ölçeğinde (yalnız --ekran verildiyse). `boyutlar` verilirse yalnız onlar.
 * Açık bir bildirim şeridi (toast) başlığı örtmesin diye önce kapanması beklenir (`toast: true` ile beklenmez).
 */
async function ekran(t, ad, boyutlar = BOYUTLAR, { toast = false } = {}) {
  if (!EKRAN) return;
  if (!toast) await bekle(async () => !(await t.toast()), { zamanAsimi: 8000 }).catch(() => {});
  const p = t.page,
    ilk = p.viewportSize();
  for (const [w, h] of boyutlar) {
    await p.setViewportSize({ width: w, height: h });
    await kare(t);
    await t.ekranGoruntusu(path.join(EKRAN, ad + '-' + w + '.png'), { scale: 'css' });
  }
  await p.setViewportSize(ilk);
  await kare(t);
}
/** Alt paneldeki bir öğenin ekran görüntüsü: her boyutta öğe panelin kayan alanında başa getirilir (kısa ekranda alan dardır). */
async function panelEkran(t, sec, ad) {
  if (!EKRAN) return;
  const ilk = t.page.viewportSize();
  for (const b of BOYUTLAR) {
    await t.page.setViewportSize({ width: b[0], height: b[1] });
    await kare(t);
    await t.page.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'start' }), sec);
    await ekran(t, ad, [b]);
  }
  await t.page.setViewportSize(ilk);
  await kare(t);
}
/** "Olmamalı" denetimi: koşul verilen süre boyunca hiç doğru olmamalı. */
async function olmamali(kosul, sure, ileti) {
  const son = Date.now() + sure;
  while (Date.now() < son) {
    dogrula(!(await kosul()), ileti);
    await new Promise(r => setTimeout(r, 150));
  }
}
const metin = async (t, sec) => ((await t.page.locator(sec).first().textContent()) || '').replace(/\s+/g, ' ').trim();
const gizli = (t, sec) => t.page.locator(sec).first().isHidden();
/** Toast'ta verilen kalıbın görünmesini bekler. */
const toastBekle = (t, kalip, zamanAsimi = 15000) =>
  bekle(async () => kalip.test(await t.toast()), { zamanAsimi, aciklama: t.ad + ': toast bekleniyordu: ' + kalip });
/** Yatay taşma var mı (sayfa ya da açık pencere gövdesi genişlikten geniş). */
const tasmaVar = t =>
  t.page.evaluate(() => {
    const g = innerWidth + 1;
    if (document.documentElement.scrollWidth > g) return 'belge ' + document.documentElement.scrollWidth;
    for (const s of document.querySelectorAll('.ov.open .sheet, .ov.open .p-govde'))
      if (s.getBoundingClientRect().width > g || s.scrollWidth > s.clientWidth + 1)
        return (s.closest('.ov').id || '?') + ' ' + s.scrollWidth;
    return '';
  });
/** Hesabı hazır bir telefon (kayıt/onay akışı atlanır). */
async function hesapli(o, ad, profil, sec = {}) {
  const { kurucu = false, yetkili = false, ...tsec } = sec;
  const hesap = hazirHesap(o.dunya.sunucu, o.dunya.kurulum, { profil, kurucu, yetkili });
  const t = await o.telefon(ad, { kurulum: o.dunya.kurulum, hesap, ...tsec });
  t.hsp = hesap;
  return t;
}
/** Telefonun izleyen kaydı (açık anahtarıyla) sunucuya yazılana dek bekler: özel mesaj ve okundu bilgisi buna bağlıdır. */
async function kayitBekle(o, t) {
  const { sunucu, kurulum, kanal } = o.dunya;
  return sunucu.bekle(
    () => {
      const s = sunucu.satir(kanal, 'w' + t.hsp.c);
      if (!s) return false;
      try {
        const x = satirCoz(kurulum, s.veri);
        return x && x.pub ? x : false;
      } catch (_) {
        return false;
      }
    },
    { zamanAsimi: 30000, aciklama: t.ad + ': izleyen kaydı (açık anahtarla) yazılmadı' }
  );
}
/** Sunucudaki satırı çözer (yalnız doğrulama için). */
const satirOku = (o, ek) => {
  const s = o.dunya.sunucu.satir(o.dunya.kanal, ek);
  return s ? satirCoz(o.dunya.kurulum, s.veri) : null;
};
/** Telefonun yazdığı mesaj satırı isteklerinin sayısı (c<kimlik>). */
const MSJ_YAZ = t => ({ telefon: t.ad, ad: 'konum', islem: 'yaz', ek: /^c[0-9a-z]{10}$/ });
/** Telefonun bundan sonraki mesaj yazımını bekler; istek kaydını döndürür. */
async function yazimBekle(t, once, aciklama) {
  const S = t.sunucu;
  const k = await S.bekle(() => S.istekBul(MSJ_YAZ(t))[once], { ...UZUN, aciklama: t.ad + ': ' + (aciklama || 'mesaj yazılmadı') });
  dogrula(k.durum === 200, t.ad + ': mesaj yazma reddedildi: ' + JSON.stringify(k.yanit));
  return k;
}
/** Balonu uzun basar (dokunma olaylarıyla, kullanıcının yaptığı gibi) ve mesaj menüsünün açılmasını bekler. */
async function uzunBas(t, sec) {
  const el = t.page.locator(sec).first();
  await el.scrollIntoViewIfNeeded();
  const k = await el.boundingBox();
  const x = k.x + Math.min(40, k.width / 2),
    y = k.y + Math.min(24, k.height / 2);
  await dokunSurukle(t, [x, y], [x, y], { basili: 750, adim: 1, sure: 10 });
  await t.page.waitForSelector('#msjMenu.open');
}
/** Balonu sağa kaydırır (yanıtlama hareketi). */
async function sagaKaydir(t, sec) {
  const el = t.page.locator(sec).first();
  await el.scrollIntoViewIfNeeded();
  const k = await el.boundingBox();
  const x = k.x + 16,
    y = k.y + Math.min(24, k.height / 2);
  await dokunSurukle(t, [x, y], [x + 110, y + 4], { adim: 12, sure: 300 });
}
/** Mesaj menüsünden bir eylem seçer (menü açık olmalı). */
async function menudenSec(t, is) {
  const d = t.page.locator('#msjMenuL [data-is="' + is + '"]');
  dogrula(await d.isVisible(), t.ad + ': menüde "' + is + '" görünmüyor');
  await d.click();
}
/** Onay kutusunu (ovOnay) evetle kapatır; sorulan metni döndürür. */
async function onayla(t) {
  await t.page.waitForSelector('#ovOnay.open');
  const soru = await metin(t, '#onT');
  await t.page.click('#onE');
  await t.page.waitForSelector('#ovOnay', { state: 'hidden' });
  return soru;
}
/** Sayfada (canvas ile) gerçekçi boyutta bir JPEG üretir. */
async function jpegUret(t, yazi = 'Akpınar mola yeri', [w, h] = [1600, 1200]) {
  const durl = await t.page.evaluate(
    ([w, h, yazi]) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d'),
        g = x.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#2f6b4f');
      g.addColorStop(1, '#d9c27a');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        x.fillStyle = 'rgba(20,40,30,' + (0.05 + (i % 5) / 20) + ')';
        x.fillRect((i * 97) % w, (i * 53) % h, 120, 80);
      }
      x.fillStyle = '#10201a';
      x.font = 'bold 96px sans-serif';
      x.fillText(yazi, 60, h / 2);
      return c.toDataURL('image/jpeg', 0.85);
    },
    [w, h, yazi]
  );
  return Buffer.from(durl.split(',')[1], 'base64');
}
/** Sıkıştırılamayan (gürültülü) büyük JPEG: küçültmeden sonra da büyük kalır; ek bütçesi ve sunucu sınırı böyle sınanır. */
async function gurultuluJpeg(t, yazi, [w, h] = [2000, 1500]) {
  const durl = await t.page.evaluate(
    ([w, h, yazi]) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d'),
        d = x.createImageData(w, h),
        a = d.data;
      let s = 7;
      for (let i = 0; i < a.length; i += 4) {
        s = (Math.imul(s, 1103515245) + 12345) | 0;
        a[i] = s & 255;
        a[i + 1] = (s >>> 8) & 255;
        a[i + 2] = (s >>> 16) & 255;
        a[i + 3] = 255;
      }
      x.putImageData(d, 0, 0);
      x.fillStyle = '#10201a';
      x.font = 'bold 140px sans-serif';
      x.fillText(yazi, 80, h / 2);
      return c.toDataURL('image/jpeg', 0.9);
    },
    [w, h, yazi]
  );
  return Buffer.from(durl.split(',')[1], 'base64');
}
/** Grup anahtarıyla şifreli satır (sunucuya doğrudan konacak satırlar için; bkz. dosya başı). */
function sifrele(kurulum, o) {
  const anahtar = Buffer.from(kurulum.cfg.c.k, 'base64'),
    iv = randomBytes(12),
    s = createCipheriv('aes-256-gcm', anahtar, iv);
  return Buffer.concat([iv, s.update(JSON.stringify(o), 'utf8'), s.final(), s.getAuthTag()]).toString('base64');
}
/** Satırı sunucunun konum tablosuna koyar (uygulamanın yazdığı satırla aynı biçimde). */
function satirKoy(o, ek, icerik, tMs = Date.now()) {
  const ad = o.dunya.kanal + ek;
  o.dunya.sunucu.tablo.konum.set(ad, {
    kanal: ad,
    veri: sifrele(o.dunya.kurulum, icerik),
    t: new Date(tMs).toISOString().replace('Z', '+00:00'),
    sil_h: null
  });
}
const kimlik10 = () => {
  const a = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (const b of randomBytes(10)) s += a[b % 36];
  return s;
};
/** IndexedDB'deki mesaj geçmişi satırlarının sayısı (depo henüz kurulmadıysa -1). */
const depoSay = t =>
  t.page.evaluate(
    () =>
      new Promise(ok => {
        if (!indexedDB.databases) return ok(-1);
        indexedDB.databases().then(L => {
          if (!L.some(d => d.name === 'hisar-mesaj')) return ok(-1);
          const r = indexedDB.open('hisar-mesaj');
          r.onsuccess = () => {
            const db = r.result;
            if (!db.objectStoreNames.contains('satir')) {
              db.close();
              return ok(-1);
            }
            const q = db.transaction('satir').objectStore('satir').count();
            q.onsuccess = () => {
              ok(q.result);
              db.close();
            };
            q.onerror = () => ok(-1);
          };
          r.onerror = () => ok(-1);
        });
      })
  );
/** Bir balonun okundu tik durumu (yalnız kendi balonum): -1 … 3 */
const tik = async (t, id) => +((await t.page.locator(MSEC.balonId(id)).getAttribute('data-tik')) || 'NaN');
/**
 * Telefonu çevrimdışı yapar ya da bağlantıyı geri verir. Sahte sunucu istekleri tarayıcı içinde yakaladığı için yalnız
 * setOffline yetmez: sayfa düzeyindeki yakalama (sunucununkinden önce çalışır) bütün istekleri bağlantı yok hatasıyla keser.
 */
async function baglanti(t, var_) {
  if (var_) {
    await t.page.unroute('**/*');
    await t.context.setOffline(false);
  } else {
    await t.page.route('**/*', r => r.abort('internetdisconnected'));
    await t.context.setOffline(true);
  }
}
/** Mesajın sunucu isteğinden kimliği. */
const mid = k => k.ek.slice(1);

// Örnek personel (uydurma) ve mesajlar
const A_P = KISILER.kurucu; // Tnk.Yzb. Kemal AYDIN — kurucu, subay: komutan sayılır
const B_P = KISILER.surucu; // Uzm.Çvş. Murat DEMİR
const C_P = KISILER.nisanci; // Çvş. Emre YILDIZ
const UZUN_P = {
  rutbe: 'Uzm.Çvş.',
  sinif: '',
  adi: 'Abdurrahman Muhammed',
  soyadi: 'Karaosmanoğlu Kuşçubaşı',
  bl: "1'inci Bölük",
  tk: "3'üncü Takım",
  gorev: 'Sürücü'
};
const M = {
  toplan: "Saat 14.30'da Akpınar molasında toplanıyoruz.",
  ikmal: "Akpınar'a vardığımızda yakıt ikmali gerekiyor.",
  kavsak: 'Yeşiltepe kavşağında sağa dönülecek, hız 60.',
  cevap: "Tamam komutanım, 14.30'da oradayız."
};

// ─────────────────────────────────────────── senaryolar ──────────────────────────────

const SENARYOLAR = {
  hesapsiz: {
    aciklama: 'Kurulumsuz ve hesapsız telefonda Mesajlar: boş durum ve giriş çağrısı; yazma alanı yerine giriş düğmesi; sunucuya yazılmaz',
    async kos(o) {
      // kurulumsuz
      const K = await o.telefon('K', { kurulumYolu: 'yok' });
      await mesajlarAc(K);
      await K.page.waitForSelector('#msjSohbetler [data-is=giris]');
      dogrula(
        (await gizli(K, '#msjSuz')) && (await gizli(K, '#msjAraK')) && (await gizli(K, '#msjYeniB')),
        'kurulumsuz: süzgeç, arama ve yeni sohbet gizli olmalı'
      );
      dogrula(/Mesajlaşma kapalı/.test(await metin(K, '#msjSohbetler')), 'kurulumsuz: boş durum yazısı');
      await ekran(K, 'mesajlar-kurulumsuz');
      await K.page.click('#msjSohbetler [data-is=giris]');
      await K.page.waitForSelector('#ovHesap.open');
      await anaEkran(K);
      dogrula(await gizli(K, '#msjSerit'), 'kurulumsuz: mesaj şeridi görünmemeli');

      // kurulumlu ama hesapsız: hesap alanı giriş penceresini 4 sn'de bir kendisi açar (açık pencereleri kapatarak). Kullanıcı
      // pencereyi kapatıp Mesajlar'a geçer; bir sonraki açılışa dek ekran görülür. Pencere araya girerse adım yinelenir.
      const H = await o.telefon('H', { kurulum: o.dunya.kurulum });
      const hesapsizGoster = async ([w, h]) => {
        await H.page.setViewportSize({ width: w, height: h });
        await bekle(async () => !(await H.toast()), { zamanAsimi: 9000 }).catch(() => {});
        let son = null;
        for (let i = 0; i < 4; i++) {
          try {
            await H.page.waitForSelector('#ovHesap.open', { timeout: 10000 });
            await pencereKapat(H, 'ovHesap');
            await mesajlarAc(H);
            await H.page.waitForSelector('#msjGiris:not([hidden])', { timeout: 3000 });
            await H.page.waitForSelector(MSEC.satir(''), { timeout: 3000 });
            dogrula(await gizli(H, MSEC.yeni), 'hesapsız: yeni sohbet düğmesi gizli olmalı');
            dogrula(!(await H.page.locator('#msjSohbetler .msj-ipucu').count()), 'hesapsız: "yazmak için dokunun" ipucu çıkmamalı');
            await ekran(H, 'mesajlar-hesapsiz', [[w, h]], { toast: true });
            await H.page.click(MSEC.satir(''), { timeout: 3000 });
            await H.page.waitForSelector('#msjGirissiz:not([hidden])', { timeout: 3000 });
            dogrula(await gizli(H, '#msjYaz'), 'hesapsız: yazma alanı gizli olmalı');
            dogrula(await gizli(H, '#msjHizli'), 'hesapsız: hızlı yanıtlar gizli olmalı');
            await ekran(H, 'konusma-hesapsiz', [[w, h]], { toast: true });
            return;
          } catch (e) {
            if (/DOĞRULAMA/.test(String(e && e.message))) throw e;
            son = e;
          }
        }
        throw son;
      };
      await hesapsizGoster([390, 844]);
      if (EKRAN) await hesapsizGoster([360, 640]);
      await H.page.setViewportSize({ width: 390, height: 844 });
      if (!(await H.page.locator('#msjGirissizB').isVisible())) await hesapsizGoster([390, 844]);
      await H.page.click('#msjGirissizB');
      await H.page.waitForSelector('#ovHesap.open');
      dogrula(o.dunya.sunucu.istekSay(MSJ_YAZ(H)) === 0, 'hesapsız telefon mesaj yazmamalı');
      dogrula(o.dunya.sunucu.istekSay(MSJ_YAZ(K)) === 0, 'kurulumsuz telefon mesaj yazmamalı');
    }
  },

  grup: {
    aciklama:
      'Komutan konvoya yazar: sunucuda şifreli satır, içeriksiz bildirim; öteki telefonda rozet, şerit, önizleme; okununca okundu tiki',
    async kos(o) {
      const { sunucu, kurulum } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);

      // boş liste ve boş konuşma
      await mesajlarAc(A);
      await A.page.waitForSelector(MSEC.satir(''));
      await ekran(A, 'mesajlar-bos');
      await A.page.click(MSEC.satir(''));
      await A.page.waitForSelector('#msjKonusV:not([hidden]) #msjAkis .bos-durum');
      await ekran(A, 'konusma-bos');

      // gönder: şifreli satır, içeriksiz bildirim (R3-04)
      const k1 = await mesajGonder(A, M.toplan);
      const x1 = satirOku(o, k1.ek);
      dogrula(
        x1 && x1.txt === M.toplan && x1.kim && x1.kim.c === A.hsp.c && !x1.to,
        'sunucudaki satır beklenen mesaj değil: ' + JSON.stringify(x1)
      );
      dogrula(!JSON.stringify(sunucu.satir(o.dunya.kanal, k1.ek)).includes('Akpınar'), 'satır düz metin içermemeli');
      await sunucu.bekle(() => sunucu.bildirimler.length > 0, { ...UZUN, aciklama: 'mesaj bildirimi gönderilmedi' });
      dogrula(
        !sunucu.bildirimler.some(b => (b.metin + ' ' + b.baslik).includes('Akpınar')),
        'bildirimde mesaj içeriği olmamalı (R3-04): ' + JSON.stringify(sunucu.bildirimler.map(b => b.metin))
      );
      o.not('bildirim metni: "' + sunucu.bildirimler[0].metin + '"');

      // B: rozet, şerit, önizleme (araç kipinde olmadığı için kutu değil)
      await B.page.waitForSelector('#msjOnizle:not([hidden])', { timeout: 45000 });
      const oniz = await metin(B, '#msjOnizle');
      dogrula(/Komutan/.test(oniz) && /Akpınar/.test(oniz), 'önizleme metni: ' + oniz);
      await ekran(B, 'ana-onizleme', BOYUTLAR, { toast: true });
      dogrula(await gizli(B, '#msjKutu'), 'araç kipinde olmayan telefonda kutu açılmamalı');
      await bekle(async () => (await metin(B, '#anMsjR')) === '1', { aciklama: 'alt sekme rozeti 1 olmalı' });
      // v242: ana ekranda şerit görünmez (sayı "Mesajlar" düğmesinde); şerit belgede güncel kalır
      await B.page.waitForSelector('#msjSerit:not([hidden])', { state: 'attached' });
      dogrula((await metin(B, '#msjYeni')) === '1', 'şerit rozeti 1 olmalı: ' + (await metin(B, '#msjYeni')));
      await B.page.click('#msjOnizle [data-is=kapat]');
      await B.page.waitForSelector('#msjOnizle', { state: 'hidden' });
      await panelEkran(B, '#altNav', 'ana-rozet');

      // B: liste (okunmamış) → konuşma; okunmamış ayracı, komutan adı
      await mesajlarAc(B);
      await B.page.waitForSelector(MSEC.satir('') + '.msj-yeni');
      await ekran(B, 'mesajlar-okunmamis');
      await B.page.click(MSEC.satir(''));
      const bal = B.page.locator(MSEC.balonId(mid(k1)));
      await bal.waitFor();
      dogrula(/Kemal AYDIN/.test(await bal.locator('.balon-kim').textContent()), 'balonda gönderenin adı');
      dogrula(await bal.locator('.balon-kim.komuta').count(), 'komutanın adı vurgulu olmalı');
      dogrula(await B.page.locator('#msjAkis .msj-okunmamis').count(), 'okunmamış ayracı');
      await ekran(B, 'konusma-grup-okunmamis');
      await bekle(async () => (await B.page.locator('#anMsjR').isHidden()) || (await metin(B, '#anMsjR')) === '', {
        aciklama: 'okununca sekme rozeti kalkmalı'
      });

      // A: okundu tiki (B'nin izleyen kaydındaki okundu bilgisi; konuşma açıkken 10 sn'de bir okunur)
      await bekle(async () => (await tik(A, mid(k1))) === 3, { ...UZUN, aciklama: 'A: okundu tiki gelmedi' });

      // B: hızlı yanıt
      await B.page.waitForSelector('#msjHizli:not([hidden])');
      const once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.click('#msjHizli [data-h="Anlaşıldı"]');
      const k2 = await yazimBekle(B, once, 'hızlı yanıt yazılmadı');
      dogrula(satirOku(o, k2.ek).txt === 'Anlaşıldı', 'hızlı yanıt metni');
      await A.page.locator(MSEC.balonId(mid(k2))).waitFor(PW_UZUN);
      dogrula(/Murat DEMİR/.test(await A.page.locator(MSEC.balonId(mid(k2)) + ' .balon-kim').textContent()), 'A: yanıtın gönderen adı');
      await ekran(A, 'konusma-grup');
      dogrula(!(await tasmaVar(A)), 'konuşmada yatay taşma');

      // okuma sürerken gelen ikinci msjOku() çağrısı süren okumanın sözünü döndürür: okuma bitince çözülür, sunucuya
      // ikinci istek gitmez (ör. 650 formListeYenile "await msjOku()" der; arka plan yoklamasıyla çakışırsa da bekler).
      // Önce süren okuma beklenir; söz çözüldükten sonra araya zamanlayıcı giremez, p1 yeni bir okuma başlatır.
      const ok = await A.page.evaluate(async () => {
        await msjOku();
        const asil = window.fetch;
        let n = 0;
        window.fetch = function (u, ...a) {
          if (/\/intikal\/api\/konum\?select=kanal,veri,t&kanal=like\.[^&]*c\*/.test(String(u))) n++;
          return asil.call(this, u, ...a);
        };
        try {
          const p1 = msjOku(),
            p2 = msjOku();
          await p2;
          return { ayni: p1 === p2, istek: n };
        } finally {
          window.fetch = asil;
        }
      });
      dogrula(ok.ayni && ok.istek === 1, 'süren okumayı bekleme (aynı söz, tek istek): ' + JSON.stringify(ok));
    }
  },

  menu: {
    aciklama: 'Mesaj menüsü (uzun basış), mesaj bilgisi, sağa kaydırıp yanıtlama, alıntıya gitme, sohbette arama, sabitleme, kopyalama',
    async kos(o) {
      const { sunucu } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      const k1 = await mesajGonder(A, M.toplan);
      await mesajBekle(B, M.toplan);
      await bekle(async () => (await tik(A, mid(k1))) === 3, { ...UZUN, aciklama: 'A: okundu tiki gelmedi' });

      // uzun basış → menü → bilgi
      await uzunBas(A, MSEC.balonId(mid(k1)));
      dogrula((await metin(A, '#msjMenuL [data-is=sil]')).includes('Herkesten sil'), 'kendi mesajında "Herkesten sil"');
      await ekran(A, 'mesaj-menu');
      // okundu bilgisi yavaş gelirken: mesaj hemen görünür, altında "alınıyor" satırı (üyeler satırını okuyan istek 3 sn bekletilir)
      let yavas = 1;
      const yavaslat = async r => {
        if (yavas && /w\*/.test(decodeURIComponent(r.request().url()))) {
          yavas = 0;
          await new Promise(z => setTimeout(z, 3000));
        }
        return r.fallback();
      };
      await A.page.route(/\/intikal\/api\/konum(?:\?|$)/, yavaslat);
      await menudenSec(A, 'bilgi');
      await A.page.waitForSelector('#ovMsjBilgi.open');
      if (await A.page.locator('#mbIc', { hasText: 'Okundu bilgisi alınıyor' }).count()) {
        dogrula(await A.page.locator('#mbIc .balon').count(), 'yüklenirken de mesaj görünmeli');
        await ekran(A, 'mesaj-bilgi-yukleniyor', BOYUTLAR, { toast: true });
      } else o.not('okundu bilgisi önbellekten geldi: yükleniyor durumu görülmedi');
      await A.page.unroute(/\/intikal\/api\/konum(?:\?|$)/, yavaslat);
      await bekle(async () => /Okuyanlar · 1/.test(await metin(A, '#mbIc')), { aciklama: 'mesaj bilgisinde okuyan sayısı' });
      dogrula(/Murat DEMİR/.test(await metin(A, '#mbIc')), 'okuyanlar listesinde B');
      await ekran(A, 'mesaj-bilgi-grup');
      await pencereKapat(A, 'ovMsjBilgi');

      // B: sağa kaydırıp yanıtla
      await sagaKaydir(B, MSEC.balonId(mid(k1)));
      await B.page.waitForSelector('#msjYt:not([hidden])');
      dogrula(/Kemal AYDIN/.test(await metin(B, '#msjYtAd')), 'yanıtlanan mesajın sahibi');
      await ekran(B, 'konusma-yanitla');
      const once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.fill(MSEC.gir, M.cevap);
      await B.page.click(MSEC.gonder);
      const k2 = await yazimBekle(B, once);
      dogrula(satirOku(o, k2.ek).yt && satirOku(o, k2.ek).yt.id === mid(k1), 'yanıt alıntıyı taşımalı');
      dogrula(await gizli(B, '#msjYt'), 'gönderince yanıt şeridi kapanmalı');

      // A: alıntıya dokun → asıl mesaja gider ve vurgular
      const alinti = A.page.locator(MSEC.balonId(mid(k2)) + ' [data-git="' + mid(k1) + '"]');
      await alinti.waitFor(PW_UZUN);
      await alinti.click();
      await A.page.waitForSelector(MSEC.balonId(mid(k1)) + '.msj-parla');

      // sohbette arama
      await A.page.click('#msjAraB');
      await A.page.waitForSelector('#thAra:not([hidden])');
      await A.page.fill('#thAraIn', 'akpınar');
      await bekle(async () => /1\s*\/\s*1/.test(await metin(A, '#thAraSay')), { aciklama: 'sohbet içi arama sayacı' });
      dogrula(await A.page.locator(MSEC.balonId(mid(k1)) + ' mark').count(), 'aranan sözcük işaretlenmeli');
      await ekran(A, 'konusma-ara');
      await A.page.click('#thAraX');
      await A.page.waitForSelector('#thAra', { state: 'hidden' });

      // sabitle (A) → B'de de sabit şerit
      await uzunBas(A, MSEC.balonId(mid(k1)));
      await menudenSec(A, 'sabitle');
      await A.page.waitForSelector('#msjPin:not([hidden])');
      dogrula(/Akpınar/.test(await metin(A, '#msjPin')), 'sabit şeritte mesaj');
      await ekran(A, 'konusma-sabit');
      await B.page.waitForSelector('#msjPin:not([hidden])', PW_UZUN);
      // şeride dokununca mesaja gider; sabitlemeyi kaldır
      await A.page.click('#msjPin [data-is=pin-kaldir]');
      dogrula(/Sabitleme kaldırılsın mı/.test(await onayla(A)), 'sabitleme kaldırma onayı');
      await A.page.waitForSelector('#msjPin', { state: 'hidden' });

      // kopyala (panoya; izin yoksa yedek yol) → toast
      await uzunBas(B, MSEC.balonId(mid(k1)));
      dogrula((await metin(B, '#msjMenuL [data-is=sil]')).includes('Benden gizle'), 'başkasının mesajında "Benden gizle"');
      dogrula(await B.page.locator('#msjMenuL [data-is=bilgi]').isHidden(), 'başkasının mesajında bilgi olmamalı');
      await menudenSec(B, 'kopyala');
      await toastBekle(B, /kopyalandı/i);
      dogrula(!(await A.page.locator('.ov.open#msjMenu').count()), 'menü kapalı kalmalı');
    }
  },

  liste: {
    aciklama: 'Sohbet listesi: süzgeçler, boş durumlar, liste araması (kişi + mesaj), taslak, 40 karakterlik adlar, taşma',
    async kos(o) {
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const L = await hesapli(o, 'L', UZUN_P);
      await kayitBekle(o, A);
      await kayitBekle(o, L);
      const k1 = await mesajGonder(L, 'Akpınar molasına 20 dakika kaldı, yakıt durumumuz iyi.');
      await mesajGonder(L, 'Çınarlı köprüsünde trafik var, 10 dakika gecikebiliriz.', { kime: 'Kemal' });
      // A: liste
      await mesajlarAc(A);
      await A.page.waitForSelector(MSEC.satir(L.hsp.c), PW_UZUN);
      await A.page.waitForSelector(MSEC.satir('') + '.msj-yeni', PW_UZUN);
      dogrula(!(await tasmaVar(A)), 'listede yatay taşma');
      await ekran(A, 'mesajlar-dolu');
      // süzgeçler
      await A.page.click('#msjSuz [data-s=bireysel]');
      await bekle(async () => (await A.page.locator(MSEC.satir('')).count()) === 0, { aciklama: 'kişiler süzgecinde konvoy olmamalı' });
      await A.page.click('#msjSuz [data-s=okunmamis]');
      await A.page.waitForSelector(MSEC.satir(L.hsp.c));
      await A.page.click(MSEC.satir(L.hsp.c));
      await A.page.waitForSelector('#msjKonusV:not([hidden])');
      dogrula(!(await tasmaVar(A)), 'konuşmada yatay taşma (uzun ad)');
      await ekran(A, 'konusma-uzun-ad');
      // taslak
      await A.page.fill(MSEC.gir, 'Anlaşıldı, köprüden sonra hızınızı');
      await A.page.click(MSEC.geri);
      await A.page.waitForSelector('#msjKonusV', { state: 'hidden' });
      await A.page.click('#msjSuz [data-s=okunmamis]');
      await A.page.click(MSEC.satir(''));
      await A.page.click(MSEC.geri);
      await A.page.click('#msjSuz [data-s=okunmamis]');
      await A.page.waitForSelector('#msjSohbetler .bos-durum');
      dogrula(/Okunmamış mesaj yok/.test(await metin(A, '#msjSohbetler')), 'okunmamış süzgecinde boş durum');
      await ekran(A, 'mesajlar-okunmamis-bos');
      await A.page.click('#msjSuz [data-s=tum]');
      await A.page.waitForSelector(MSEC.satir(L.hsp.c) + ' .msj-taslak');
      await ekran(A, 'mesajlar-taslak');
      // liste araması: kişi + mesaj sonucu
      await A.page.fill('#msjAra', 'yakıt');
      await A.page.waitForSelector('#msjSohbetler [data-mid="' + mid(k1) + '"]');
      dogrula(await A.page.locator('#msjSohbetler [data-mid] mark').count(), 'arama sonucunda işaret');
      // işaretli sözcük iki satırlık özetin görünen kısmında kalmalı (dar ekranda da)
      for (const [w, h] of BOYUTLAR) {
        await A.page.setViewportSize({ width: w, height: h });
        await kare(A);
        const g = await A.page.evaluate(() => {
          const m = document.querySelector('#msjSohbetler [data-mid] mark').getBoundingClientRect(),
            a = document.querySelector('#msjSohbetler [data-mid] .satir-alt').getBoundingClientRect();
          return m.bottom <= a.bottom + 1 && m.right <= a.right + 1;
        });
        dogrula(g, w + ': aranan sözcük özetin görünen kısmında olmalı');
      }
      await A.page.setViewportSize({ width: 390, height: 844 });
      await ekran(A, 'mesajlar-ara');
      await A.page.click('#msjSohbetler [data-mid="' + mid(k1) + '"]');
      await A.page.waitForSelector('#thAra:not([hidden])');
      await A.page.waitForSelector(MSEC.balonId(mid(k1)) + ' mark');
      await A.page.click(MSEC.geri);
      await A.page.fill('#msjAra', 'zqxwv');
      await A.page.waitForSelector('#msjSohbetler .bos-durum');
      await ekran(A, 'mesajlar-ara-bos');
      await A.page.fill('#msjAra', '');
      // kişiler süzgeci boş: yeni dünyada hesapsız kişi yok → kendi listesi
      await A.page.click('#msjSuz [data-s=bireysel]');
      await A.page.waitForSelector(MSEC.satir(L.hsp.c));
      await A.page.click('#msjSuz [data-s=tum]');
    }
  },

  ozel: {
    aciklama: 'Bire bir: rehberden kişi seçilir, uçtan uca şifreli satır (metin sunucuda yok), karşıda görünür; okundu ve mesaj bilgisi',
    async kos(o) {
      const { sunucu } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      const k1 = await mesajGonder(B, M.ikmal, { kime: 'Kemal' });
      const x = satirOku(o, k1.ek);
      dogrula(
        x.to && x.to.c === A.hsp.c && x.oz && x.oz.ct && x.txt === undefined,
        'özel mesaj uçtan uca şifreli olmalı: ' + JSON.stringify(x).slice(0, 200)
      );
      dogrula(!JSON.stringify(x).includes('ikmal'), 'özel mesajın metni sunucuda (grup anahtarıyla) okunmamalı');
      dogrula(!sunucu.bildirimler.some(b => (b.metin + ' ' + b.baslik).includes('ikmal')), 'özel mesaj bildiriminde içerik olmamalı');
      dogrula(/Kemal AYDIN/.test(await metin(B, '#msjBaslik')), 'B: konuşma başlığı');
      await ekran(B, 'konusma-ozel');
      // A
      await mesajlarAc(A);
      await A.page.waitForSelector(MSEC.satir(B.hsp.c) + '.msj-yeni', PW_UZUN);
      await A.page.click(MSEC.satir(B.hsp.c));
      await A.page.locator(MSEC.balonId(mid(k1)), { hasText: M.ikmal }).waitFor();
      dogrula(await A.page.locator('#msjAkis .msj-sifre').count(), 'özel konuşmada şifreleme notu');
      await ekran(A, 'konusma-ozel-gelen');
      // B: okundu
      await bekle(async () => (await tik(B, mid(k1))) === 3, { ...UZUN, aciklama: 'B: özel mesajda okundu tiki gelmedi' });
      await uzunBas(B, MSEC.balonId(mid(k1)));
      await menudenSec(B, 'bilgi');
      await B.page.waitForSelector('#ovMsjBilgi.open');
      await bekle(async () => /Okundu/.test(await metin(B, '#mbIc')), { aciklama: 'mesaj bilgisinde "Okundu"' });
      await ekran(B, 'mesaj-bilgi-ozel');
      await pencereKapat(B, 'ovMsjBilgi');
      // A yanıtlar (özel)
      const k2 = await mesajGonder(A, 'Tamam, ikmal noktası Akpınar girişinde.', { kime: 'Murat' });
      dogrula(satirOku(o, k2.ek).to.c === B.hsp.c, 'A yanıtı özel olmalı');
      await B.page.locator(MSEC.balonId(mid(k2))).waitFor(PW_UZUN);
    }
  },

  konum: {
    aciklama:
      'Konum bildirimi: paylaşım başlayınca kime bildirileceği bir kez sorulur; başladı / yeni ilçe / bitti şifreli özel mesajla ' +
      'gider, telefon bildiriminde yer yok; komutan yeri önizlemeden ve konuşmadan haritada açar; "Konumumu gönder" onaylı ve özel',
    async kos(o) {
      const { sunucu } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P, { depo: { it_kbKime: null } }); // seçim yapılmamış: soru gelmeli
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      const yerYok = t => !/Yerköy|Yozgat|MGRS|39\.70|34\.45/.test(t);

      // B canlı konumunu açar: "Konum kime bildirilsin?" (rehberin seçim kipi) bir kez sorulur
      await menuSec(B, MENU.canliKonum);
      await B.page.waitForSelector('#ovYeniS.open', PW_UZUN);
      dogrula(/Konum kime bildirilsin/.test(await metin(B, '#rhBaslik')), 'B: seçim başlığı: ' + (await metin(B, '#rhBaslik')));
      dogrula(await B.page.isVisible('#ovYeniS [data-c=""]'), 'B: "Kimseye bildirme" satırı yok');
      await B.page.locator('#ovYeniS .rhb-kisi[data-c="' + A.hsp.c + '"]').waitFor(PW_UZUN);
      await ekran(B, 'konum-kime');
      let once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.click('#ovYeniS .rhb-kisi[data-c="' + A.hsp.c + '"]');
      await B.page.waitForSelector('#ovYeniS', { state: 'hidden' });
      const k1 = await yazimBekle(B, once, 'konum bildirimi (başladı) yazılmadı');
      const x1 = satirOku(o, k1.ek);
      dogrula(
        x1.to && x1.to.c === A.hsp.c && x1.oz && x1.oz.ct && x1.txt === undefined,
        'konum bildirimi şifreli özel mesaj olmalı: ' + JSON.stringify(x1).slice(0, 200)
      );
      dogrula(yerYok(JSON.stringify(x1)), 'yer sunucuda açık yazılmamalı');
      const bil = await sunucu.bekle(() => sunucu.bildirimler.find(b => /konumunu gönderdi/.test(b.metin)), {
        ...UZUN,
        aciklama: 'konum için telefon bildirimi gitmedi'
      });
      dogrula(/^📍 .+ konumunu gönderdi$/.test(bil.metin), 'bildirim metni: ' + bil.metin);
      dogrula(
        JSON.stringify(bil.hedef) === JSON.stringify([A.hsp.c]),
        'bildirim yalnız seçilen kişiye gitmeli: ' + JSON.stringify(bil.hedef)
      );
      dogrula(yerYok(bil.metin + ' ' + bil.baslik), 'telefon bildiriminde yer olmamalı: ' + bil.metin);
      await bekle(async () => /AYDIN/i.test(await metin(B, '#bKonumBildir [data-durum]')), {
        aciklama: 'B: menüde "Konum bildirimi" seçilen kişiyi göstermeli'
      });
      o.not('telefon bildirimi: "' + bil.metin + '"');

      // A: önizleme yeri kısa yazar (MGRS ve koordinat yok); dokununca yer haritada açılır
      await A.page.waitForSelector('#msjOnizle:not([hidden])', PW_UZUN);
      const oz = await metin(A, '#msjOnizle');
      dogrula(/Konum paylaşımı başladı: Yerköy yakını \(\d+ km\)/.test(oz) && !/MGRS|konum 39/.test(oz), 'A: önizleme: ' + oz);
      await ekran(A, 'konum-onizleme', BOYUTLAR, { toast: true });
      await A.page.click('#msjOnizle .msj-onizle-ac');
      await A.page.waitForSelector('#ovPoi.open', PW_UZUN);
      dogrula(await A.page.locator('.kb-isaret').count(), 'A: haritada konum işareti yok');
      // kart açıkken ayrıntılar çekilir, yer haritanın görünen kısmındadır (v264: kartın ve ayrıntıların arkasında kalıyordu)
      const yeri = () =>
        A.page.evaluate(() => {
          const k = s => document.querySelector(s).getBoundingClientRect(),
            i = k('.kb-isaret');
          return {
            yer: Math.round(i.top + i.height / 2),
            ust: Math.round(k('#ustKap').bottom),
            kart: Math.round(k('#poiKart').top),
            panel: Math.round(k('#panel').height)
          };
        });
      let y1 = null;
      await bekle(async () => ((y1 = await yeri()), !y1.panel && Math.abs(y1.yer - (y1.ust + y1.kart) / 2) < 40), {
        zamanAsimi: 5000,
        aciklama: 'gösterilen yer, kartın üstünde görünen haritanın ortasında olmalı'
      }).catch(e => dogrula(false, e.message + ' ' + JSON.stringify(y1)));
      await ekran(A, 'konum-haritada');
      await pencereKapat(A, 'ovPoi');
      dogrula((await yeri()).panel > 100, 'kart kapanınca ayrıntılar geri gelmeli');

      // yeni ilçe: son bildirilen yer başka ilçede ve 3 dakikadan eski → "Konumum: <yeni ilçe>" kendiliğinden gider
      once = sunucu.istekSay(MSJ_YAZ(B));
      await B.konumAyarla(39.708, 34.4589); // paylaşımın konumu taze kalsın (2 dk'dan eski konum bildirilmez)
      await B.page.evaluate(
        c =>
          localStorage.setItem(
            'it_kbSon',
            JSON.stringify({ hc: c, ad: 'Yozgat', la: 39.822, lo: 34.808, il: true, t: Date.now() - 4 * 60000 })
          ),
        B.hsp.c
      );
      const k2 = await yazimBekle(B, once, 'yeni ilçe bildirimi yazılmadı');
      dogrula(satirOku(o, k2.ek).to.c === A.hsp.c, 'yeni ilçe bildirimi özel olmalı');

      // paylaşım biter: "Konum paylaşımı bitti" son konumla bir kez gider
      once = sunucu.istekSay(MSJ_YAZ(B));
      await menuSec(B, MENU.canliKonum);
      const k3 = await yazimBekle(B, once, '"paylaşım bitti" bildirimi yazılmadı');
      dogrula(satirOku(o, k3.ek).to.c === A.hsp.c, '"bitti" bildirimi özel olmalı');

      // A: konuşmada üç ileti, her birinde "Haritada göster"; düğme Mesajlar'ı kapatıp yeri haritada açar
      await mesajlarAc(A);
      await A.page.click(MSEC.satir(B.hsp.c));
      for (const k of [k1, k2, k3]) await A.page.locator(MSEC.balonId(mid(k)) + ' [data-is="konumGoster"]').waitFor(PW_UZUN);
      const akis = await metin(A, MSEC.akis);
      dogrula(
        /Konum paylaşımı başladı: Yerköy/.test(akis) && /Konumum: Yerköy/.test(akis) && /Konum paylaşımı bitti: Yerköy/.test(akis),
        'A: konuşmadaki konum iletileri: ' + akis.slice(0, 400)
      );
      await ekran(A, 'konum-konusma');
      await A.page.click(MSEC.balonId(mid(k3)) + ' [data-is="konumGoster"]');
      await A.page.waitForSelector('#ovPoi.open', PW_UZUN);
      dogrula(!(await A.page.locator(MSEC.pencere + '.open').count()), 'A: "Haritada göster" Mesajlar\'ı kapatmalı');
      await pencereKapat(A, 'ovPoi');

      // A: "Konumumu gönder" açık konuşmaya onayla, özel ve şifreli gider
      await mesajlarAc(A);
      if (await A.page.locator(MSEC.sohbet).isHidden()) await A.page.click(MSEC.satir(B.hsp.c));
      once = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.click('#msjHizli [data-is="konum"]');
      const soru = await onayla(A);
      dogrula(/Konumunuz gönderilsin mi/.test(soru), 'A: onay sorusu: ' + soru);
      const k4 = await yazimBekle(A, once, '"Konumumu gönder" iletisi yazılmadı');
      const x4 = satirOku(o, k4.ek);
      dogrula(x4.to && x4.to.c === B.hsp.c && x4.oz && x4.txt === undefined, '"Konumumu gönder" özel ve şifreli olmalı');
      await B.page
        .locator(MSEC.balonId(mid(k4)))
        .waitFor({ state: 'attached', ...PW_UZUN })
        .catch(() => {});
      const konumBil = sunucu.bildirimler.filter(b => /konum/i.test(b.metin));
      dogrula(
        konumBil.every(b => yerYok(b.metin + ' ' + b.baslik)),
        'bildirimlerde yer olmamalı: ' + konumBil.map(b => b.metin).join(' | ')
      );
      o.not(
        'konum iletileri: başladı, yeni ilçe, bitti ve "Konumumu gönder" özel ve şifreli; ' +
          konumBil.length +
          ' telefon bildiriminde yer yok'
      );
    }
  },

  kutu: {
    aciklama:
      'Komutan (uzaktan izleme) konvoya yazar; araçtaki telefonda kutu çıkar; "Tamam" → komutanda yanıt; "Sonra"; "Yanıt yaz"; özele özel yanıt',
    async kos(o) {
      const { sunucu } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true }); // kısa linkle: uzaktan izleme (komutan ekranı)
      const B = await hesapli(o, 'B', B_P, { kurulumYolu: 'yerel' });
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      await intikalBaslat(B);
      await A.page.waitForSelector('#kmt:not([hidden])');
      await panelEkran(A, '#kmt', 'ana-komutan');

      // 1) Tamam → "Anlaşıldı" yanıtı. v242: komutan kartındaki "Konvoya mesaj gönder" kalktı; yol: Mesajlar → Konvoy – herkes
      await sohbetAc(A, '');
      await A.page.waitForSelector('#ovMsj.open #msjKonusV:not([hidden])');
      let once = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.fill(MSEC.gir, M.kavsak);
      await A.page.click(MSEC.gonder);
      const k1 = await yazimBekle(A, once);
      await pencereKapat(A, 'ovMsj');
      await bekle(async () => /yanıt bekleniyor/.test(await metin(A, '#kmtCevap')), { aciklama: 'komutan kartında "yanıt bekleniyor"' });

      await B.page.waitForSelector('#msjKutu.open', PW_UZUN);
      dogrula((await metin(B, '#msjSaat')) === 'Komutan mesajı', 'kutu başlığı: ' + (await metin(B, '#msjSaat')));
      dogrula(/Kemal AYDIN/.test(await metin(B, '#msjKim')), 'kutuda gönderen');
      dogrula((await metin(B, '#msjTxt')) === M.kavsak, 'kutuda metin');
      await ekran(B, 'kutu-komutan');
      once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.click('#msjTamam');
      await B.page.waitForSelector('#msjKutu', { state: 'hidden' });
      await toastBekle(B, /Yanıt gönderildi: Anlaşıldı/);
      const k2 = await yazimBekle(B, once, '"Anlaşıldı" yanıtı yazılmadı');
      const y = satirOku(o, k2.ek);
      dogrula(
        y.txt === 'Anlaşıldı' && y.yt && y.yt.id === mid(k1) && !y.to,
        'yanıt konvoya, alıntıyla: ' + JSON.stringify(y).slice(0, 200)
      );
      await bekle(async () => /Son mesajınıza 1 yanıt · .*Murat DEMİR: Anlaşıldı/.test(await metin(A, '#kmtCevap')), {
        ...UZUN,
        aciklama: 'komutan kartında yanıt'
      });
      if (await A.page.locator('#msjOnizle').isVisible()) await A.page.click('#msjOnizle [data-is=kapat]');
      await panelEkran(A, '#kmtCevap', 'ana-komutan-yanit');

      // 2) Sonra → hiçbir şey gönderilmez, kutu kapanır
      const k3 = await mesajGonder(A, 'Güneşli çıkışında 10 dakika mola.');
      await pencereKapat(A, 'ovMsj');
      await B.page.waitForSelector('#msjKutu.open', PW_UZUN);
      dogrula((await metin(B, '#msjTxt')) === 'Güneşli çıkışında 10 dakika mola.', 'ikinci kutu metni');
      once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.click('#msjSonra');
      await B.page.waitForSelector('#msjKutu', { state: 'hidden' });
      await olmamali(async () => sunucu.istekSay(MSJ_YAZ(B)) > once, 2500, '"Sonra" bir şey göndermemeli');

      // 3) Yanıt yaz → konuşma açılır, alıntılı yanıt
      const k4 = await mesajGonder(A, 'Konvoy aralığı 50 metre olsun.');
      await pencereKapat(A, 'ovMsj');
      await B.page.waitForSelector('#msjKutu.open', PW_UZUN);
      await B.page.click('#msjYanitB');
      await B.page.waitForSelector('#ovMsj.open #msjYt:not([hidden])');
      once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.fill(MSEC.gir, 'Aralık 50 metre, anlaşıldı.');
      await B.page.click(MSEC.gonder);
      const k5 = await yazimBekle(B, once);
      dogrula(satirOku(o, k5.ek).yt.id === mid(k4), '"Yanıt yaz" alıntılı gitmeli');
      await pencereKapat(B, 'ovMsj');

      // 4) Komutandan özel mesaj → "Size özel"; "Tamam" özelden döner
      await mesajGonder(A, 'Yakıt durumunuzu bildirin.', { kime: 'Murat' });
      await pencereKapat(A, 'ovMsj');
      await B.page.waitForSelector('#msjKutu.open', PW_UZUN);
      dogrula((await metin(B, '#msjSaat')) === 'Size özel komutan mesajı', 'özel kutu başlığı');
      await ekran(B, 'kutu-komutan-ozel');
      once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.click('#msjTamam');
      const k6 = await yazimBekle(B, once);
      const y6 = satirOku(o, k6.ek);
      dogrula(y6.to && y6.to.c === A.hsp.c && y6.oz, 'özel mesajın "Tamam"ı özelden gitmeli');

      // 5) yeri belli mesaj: koordinat yazılmaz, "Haritada göster" yeri açar ve yanıt göndermez (v270)
      dogrula(await gizli(B, '#msjYerB'), 'yeri belli olmayan mesajda "Haritada göster" çıkmamalı');
      await mesajGonder(A, '🚑 SAĞLIK DESTEĞİ GEREKLİ – Kemal AYDIN · saat 10.05 · konum 39.65000, 34.30000');
      await pencereKapat(A, 'ovMsj');
      await B.page.waitForSelector('#msjKutu.open', PW_UZUN);
      dogrula(
        (await metin(B, '#msjTxt')) === '🚑 SAĞLIK DESTEĞİ GEREKLİ – Kemal AYDIN · saat 10.05',
        'kutuda koordinat yazmamalı: ' + (await metin(B, '#msjTxt'))
      );
      await ekran(B, 'kutu-komutan-yer');
      once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.click('#msjYerB');
      await B.page.waitForSelector('#ovPoi.open', PW_UZUN);
      dogrula(await gizli(B, '#msjKutu'), 'yer açılınca kutu kapanmalı');
      dogrula(/SAĞLIK DESTEĞİ GEREKLİ/.test(await metin(B, '#ovPoi')), 'yerin kartında mesaj yazmalı: ' + (await metin(B, '#ovPoi')));
      await olmamali(async () => sunucu.istekSay(MSJ_YAZ(B)) > once, 2500, '"Haritada göster" yanıt göndermemeli');
      await pencereKapat(B, 'ovPoi');
      dogrula(k3 && k4, 'mesajlar gönderildi');
    }
  },

  sesli: {
    aciklama:
      'Sesli mesaj: kaydet (sahte mikrofon) → gönder → karşıda dinle; hız; kaydı iptal; mikrofon izni yok; özel sesli mesaj şifreli',
    async kos(o) {
      const { sunucu } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      await sohbetAc(A, '');
      await A.page.waitForSelector('#msjMik:not([hidden])');
      // kayıt → gönder
      let once = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.click('#msjMik');
      await A.page.waitForSelector('#sesKayit:not([hidden])');
      dogrula(await gizli(A, '#msjYaz'), 'kayıtta yazma alanı gizlenmeli');
      await bekle(async () => /^0:0[2-9]$/.test(await metin(A, '#skSure')), { aciklama: 'kayıt süresi ilerlemeli' });
      await ekran(A, 'konusma-kayit');
      await A.page.click('#skGonder');
      const k1 = await yazimBekle(A, once, 'sesli mesaj yazılmadı');
      const x1 = satirOku(o, k1.ek);
      dogrula(x1.ses && x1.sn >= 1 && x1.sn <= 10, 'ses satırı: ' + JSON.stringify(x1).slice(0, 200));
      const r1 = satirOku(o, 'r' + x1.ses);
      dogrula(r1 && /^data:audio\//.test(r1.img || ''), 'ses eki sunucuda (grup anahtarıyla şifreli) olmalı');
      await A.page.waitForSelector(MSEC.balonId(mid(k1)) + '[data-ses]');
      // B dinler
      await sohbetAc(B, '');
      const sb = B.page.locator(MSEC.balonId(mid(k1)));
      await sb.waitFor(PW_UZUN);
      await sb.locator('[data-ses-oynat]').click();
      await bekle(
        async () => (await sb.locator('[data-ses-oynat][data-durum="1"]').count()) || (await sb.locator('[data-ses-dalga] > i.on').count()),
        {
          aciklama: 'ses çalmaya başlamalı'
        }
      );
      await ekran(B, 'konusma-sesli');
      await sb.locator('[data-ses-hiz]').click();
      await bekle(async () => (await sb.locator('[data-ses-hiz]').textContent()) === '1,5x', { aciklama: 'hız 1,5x' });
      dogrula((await B.depoOku('it_sesHiz')) === 1.5, 'hız yerel depoya yazılmalı');
      // iptal
      once = sunucu.istekSay({ telefon: 'A', ad: 'konum', islem: 'yaz', ek: /^[cr]/ });
      await A.page.click('#msjMik');
      await A.page.waitForSelector('#sesKayit:not([hidden])');
      await A.page.click('#skIptal');
      await toastBekle(A, /Kayıt silindi/);
      await A.page.waitForSelector('#sesKayit', { state: 'hidden' });
      await A.page.waitForSelector('#msjYaz:not([hidden])');
      await olmamali(
        async () => sunucu.istekSay({ telefon: 'A', ad: 'konum', islem: 'yaz', ek: /^[cr]/ }) > once,
        2000,
        'iptal edilen kayıt gönderilmemeli'
      );
      // mikrofon izni yok
      await B.page.evaluate(() => {
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('izin yok', 'NotAllowedError'));
      });
      await B.page.click('#msjMik');
      await toastBekle(B, /Mikrofon izni verilmedi/);
      dogrula(await gizli(B, '#sesKayit'), 'izin yokken kayıt başlamamalı');
      // özel sesli mesaj: ek de alıcının anahtarıyla şifreli
      await sohbetAc(A, 'Murat');
      once = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.click('#msjMik');
      await bekle(async () => /^0:0[1-9]$/.test(await metin(A, '#skSure')), { aciklama: 'kayıt süresi' });
      await A.page.click('#skGonder');
      const k2 = await yazimBekle(A, once);
      const x2 = satirOku(o, k2.ek);
      const r2 = satirOku(o, 'r' + x2.ses);
      dogrula(x2.to && r2 && r2.oz && r2.img === undefined, 'özel sesli mesajın eki uçtan uca şifreli olmalı');
      await sohbetAc(B, 'Kemal');
      const sb2 = B.page.locator(MSEC.balonId(mid(k2)));
      await sb2.waitFor(PW_UZUN);
      await sb2.locator('[data-ses-oynat]').click();
      await bekle(
        async () =>
          (await sb2.locator('[data-ses-oynat][data-durum="1"]').count()) || (await sb2.locator('[data-ses-dalga] > i.on').count()),
        {
          aciklama: 'özel ses çalmalı'
        }
      );
    }
  },

  foto: {
    aciklama: 'Fotoğraf: açıklamayla gönder (küçültülür), karşıda görünür, dokununca tam ekran açılır, yakınlaşır; özelde ek şifreli',
    async kos(o) {
      const { sunucu } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      await sohbetAc(A, '');
      const jpg = await jpegUret(A);
      let once = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.fill(MSEC.gir, 'Akpınar mola yeri girişi');
      await A.page.setInputFiles('#msjFotoIn', { name: 'mola.jpg', mimeType: 'image/jpeg', buffer: jpg });
      const k1 = await yazimBekle(A, once, 'fotoğraflı mesaj yazılmadı');
      const x1 = satirOku(o, k1.ek);
      const r1 = satirOku(o, 'r' + x1.foto);
      dogrula(x1.txt === 'Akpınar mola yeri girişi' && /^data:image\/jpeg;base64,/.test(r1.img), 'fotoğraf satırları');
      dogrula(r1.img.length < jpg.length * 1.37, 'fotoğraf küçültülmeli (' + r1.img.length + ' / ' + jpg.length + ')');
      await A.page.waitForSelector(MSEC.balonId(mid(k1)) + ' img[data-foto][src^="data:image/"]');
      await bekle(async () => (await A.page.locator('#msjGonder').isHidden()) && (await A.page.inputValue(MSEC.gir)) === '', {
        aciklama: 'gönderince yazma alanı boşalmalı, gönder düğmesi gizlenmeli'
      });
      // B
      await mesajBekle(B, 'Akpınar mola yeri girişi');
      const im = B.page.locator(MSEC.balonId(mid(k1)) + ' img[data-foto]');
      await bekle(async () => /^data:image\//.test((await im.getAttribute('src')) || ''), { ...UZUN, aciklama: 'B: fotoğraf yüklenmeli' });
      await ekran(B, 'konusma-foto');
      await im.click();
      await B.page.waitForSelector('#fotoBak.open');
      dogrula(/^data:image\//.test((await B.page.getAttribute('#fbImg', 'src')) || ''), 'tam ekranda fotoğraf');
      await ekran(B, 'fotobak-acik');
      await B.page.dblclick('#fbImg');
      await bekle(
        async () => +(await B.page.evaluate(() => getComputedStyle(document.getElementById('fbImg')).getPropertyValue('--olcek'))) > 1,
        {
          aciklama: 'çift dokunuşla yakınlaşmalı'
        }
      );
      await pencereKapat(B, 'fotoBak');
      // özel fotoğraf: ek alıcının anahtarıyla şifreli
      await sohbetAc(B, 'Kemal');
      once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.setInputFiles('#msjFotoIn', {
        name: 'yakit.jpg',
        mimeType: 'image/jpeg',
        buffer: await jpegUret(B, 'Yakıt göstergesi', [900, 1200])
      });
      const k2 = await yazimBekle(B, once);
      const x2 = satirOku(o, k2.ek);
      const r2 = satirOku(o, 'r' + x2.foto);
      dogrula(x2.to && r2.oz && r2.img === undefined, 'özel fotoğraf eki şifreli olmalı');
      await sohbetAc(A, 'Murat');
      const im2 = A.page.locator(MSEC.balonId(mid(k2)) + ' img[data-foto]');
      await im2.waitFor(PW_UZUN);
      await bekle(async () => /^data:image\//.test((await im2.getAttribute('src')) || ''), {
        ...UZUN,
        aciklama: 'A: özel fotoğraf açılmalı'
      });
    }
  },
  buyuk: {
    aciklama:
      'Büyük, sıkışmayan fotoğraf (R3-01): bu tarayıcının şifreleme bütçesine sığacak kadar küçültülür, sunucu sınırını (900 000) aşmaz; konvoyda ve özelde karşıda açılır',
    async kos(o) {
      const { sunucu, kanal } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      // bütçe: şifreleme yardımcısı (b64) büyük veriyi kaldırıyorsa geniş (fotoğraf 520 000, özel 480 000), kaldırmıyorsa onun sınırı
      const [genel, ozel] = await A.page.evaluate(() => [ekButce(false), ekButce(true)]);
      o.not('ek bütçesi: genel ' + JSON.stringify(genel) + ' · özel ' + JSON.stringify(ozel));
      const ham = await gurultuluJpeg(A, 'Yeşiltepe yolu');
      const acildi = (loc, aciklama) =>
        bekle(
          () => loc.evaluate(i => /^data:image\//.test(i.src) && i.complete && i.naturalWidth > 0 && i.src.length, null, { timeout: 3000 }),
          { ...UZUN, aciklama }
        );
      // konvoy
      await sohbetAc(A, '');
      let once = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.fill(MSEC.gir, 'Yeşiltepe yolu, büyük fotoğraf');
      await A.page.setInputFiles('#msjFotoIn', { name: 'yol.jpg', mimeType: 'image/jpeg', buffer: ham });
      const k1 = await yazimBekle(A, once, 'büyük fotoğraflı mesaj yazılmadı');
      const x1 = satirOku(o, k1.ek),
        r1 = satirOku(o, 'r' + x1.foto),
        h1 = sunucu.satir(kanal, 'r' + x1.foto);
      dogrula(/^data:image\/jpeg;base64,/.test(r1.img), 'büyük fotoğraf eki');
      dogrula(r1.img.length <= genel.foto, 'ek bütçeyi aşmamalı: ' + r1.img.length + ' > ' + genel.foto);
      dogrula(h1.veri.length <= 900000, 'sunucu satırı 900 000 sınırını aşmamalı: ' + h1.veri.length);
      o.not('konvoy: ham ' + ham.length + ' bayt → ek ' + r1.img.length + ' karakter → sunucu satırı ' + h1.veri.length);
      await mesajBekle(B, 'Yeşiltepe yolu, büyük fotoğraf');
      await acildi(B.page.locator(MSEC.balonId(mid(k1)) + ' img[data-foto]'), 'B: büyük fotoğraf açılmalı');
      // özel: ek iki kez şifrelendiği için bütçe daha küçük
      await sohbetAc(B, 'Kemal');
      once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.setInputFiles('#msjFotoIn', { name: 'yol2.jpg', mimeType: 'image/jpeg', buffer: ham });
      const k2 = await yazimBekle(B, once, 'büyük özel fotoğraf yazılmadı');
      const x2 = satirOku(o, k2.ek),
        r2 = satirOku(o, 'r' + x2.foto),
        h2 = sunucu.satir(kanal, 'r' + x2.foto);
      dogrula(x2.to && r2.oz && r2.img === undefined, 'özel ek şifreli olmalı');
      dogrula(h2.veri.length <= 900000, 'özel ek sunucu satırı 900 000 sınırını aşmamalı: ' + h2.veri.length);
      await sohbetAc(A, 'Murat');
      const uz = await acildi(A.page.locator(MSEC.balonId(mid(k2)) + ' img[data-foto]'), 'A: büyük özel fotoğraf açılmalı');
      dogrula(uz <= ozel.foto, 'özel ek bütçeyi aşmamalı: ' + uz + ' > ' + ozel.foto);
      o.not('özel: ek ' + uz + ' karakter → sunucu satırı ' + h2.veri.length);
      // hiçbir ek yazımı reddedilmemeli (413 "Veri çok büyük" yok)
      const red = sunucu.istekBul(k => k.ad === 'konum' && k.islem === 'yaz' && /^r/.test(k.ek || '') && k.durum !== 200);
      dogrula(!red.length, 'reddedilen ek yazımı: ' + JSON.stringify(red.map(k => [k.telefon, k.ek, k.durum])));
    }
  },

  sil: {
    aciklama:
      'Silme: kendi mesajını herkesten silme (ekiyle birlikte, R3-20), kurucunun başkasının mesajını silmesi, benden gizle, hepsini temizle',
    async kos(o) {
      const { sunucu, kanal } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      // B kendi mesajını siler
      const k1 = await mesajGonder(B, 'Yanlış konuma yazdım, siliyorum.');
      await mesajBekle(A, 'Yanlış konuma yazdım');
      await uzunBas(B, MSEC.balonId(mid(k1)));
      await menudenSec(B, 'sil');
      await B.page.waitForSelector('#ovOnay.open');
      await ekran(B, 'mesaj-sil-onay');
      await onayla(B);
      await sunucu.bekle(() => !sunucu.satir(kanal, k1.ek), { ...UZUN, aciklama: 'satır sunucudan silinmedi' });
      await B.page.waitForSelector(MSEC.balonId(mid(k1)), { state: 'detached' });
      await A.page.waitForSelector(MSEC.balonId(mid(k1)), { state: 'detached', ...PW_UZUN });
      // B fotoğraflı mesajını siler: ek satırı da gider (R3-20)
      let once = sunucu.istekSay(MSJ_YAZ(B));
      await B.page.setInputFiles('#msjFotoIn', {
        name: 'yanlis.jpg',
        mimeType: 'image/jpeg',
        buffer: await jpegUret(B, 'Yanlış', [800, 600])
      });
      const k2 = await yazimBekle(B, once);
      const rid = satirOku(o, k2.ek).foto;
      dogrula(sunucu.satir(kanal, 'r' + rid), 'ek satırı yazılmalı');
      await B.page.waitForSelector(MSEC.balonId(mid(k2)));
      await uzunBas(B, MSEC.balonId(mid(k2)));
      await menudenSec(B, 'sil');
      await onayla(B);
      await sunucu.bekle(() => !sunucu.satir(kanal, k2.ek) && !sunucu.satir(kanal, 'r' + rid), {
        ...UZUN,
        aciklama: 'fotoğraflı mesaj ve eki silinmeli'
      });
      // kurucu (A) B'nin mesajını herkesten siler. Bu arada B'nin mesaj okumaları kesik: B mesajı yalnız kendi gönderdiği
      // hâliyle bilir (sunucudan hiç okumadan). Bağlantı gelince silinen mesaj B'de de ilk okumada kalkmalı; "okuma sürerken
      // gönderildi" koruması onu ekranda tutmamalı (önceden 60 sn tutuyordu).
      await B.page.evaluate(() => {
        const asil = window.fetch;
        window.__sinamaOkumaKes = true;
        window.fetch = function (u, ...r) {
          const adres = String(u && u.url ? u.url : u);
          if (window.__sinamaOkumaKes && /\/intikal\/api\/konum\?select=kanal,veri,t&kanal=like\.[^&]*c\*/.test(adres))
            return Promise.reject(new TypeError('sınama: bağlantı yok'));
          return asil.call(this, u, ...r);
        };
      });
      const k3 = await mesajGonder(B, 'Bu mesajı kurucu silecek.');
      await A.page.locator(MSEC.balonId(mid(k3))).waitFor(PW_UZUN);
      await uzunBas(A, MSEC.balonId(mid(k3)));
      dogrula((await metin(A, '#msjMenuL [data-is=sil]')).includes('Herkesten sil'), 'kurucuya "Herkesten sil"');
      await menudenSec(A, 'sil');
      await onayla(A);
      await sunucu.bekle(() => sunucu.istekSay({ telefon: 'A', ad: 'konum', islem: 'kurucuSil' }) > 0 && !sunucu.satir(kanal, k3.ek), {
        ...UZUN,
        aciklama: 'kurucu silmesi'
      });
      dogrula(await B.page.locator(MSEC.balonId(mid(k3))).count(), 'B: okuma kesikken mesaj ekranda durmalı');
      await B.page.evaluate(() => (window.__sinamaOkumaKes = false));
      await bekle(async () => !(await B.page.locator(MSEC.balonId(mid(k3))).count()), {
        zamanAsimi: 20000,
        aciklama: "B: kurucunun sildiği mesaj ilk okumalarda kalkmalı (Mesajlar açıkken okuma 5 sn'de bir)"
      });
      // B, A'nın mesajını kendinden gizler (sunucuda kalır)
      const k4 = await mesajGonder(A, 'Bu mesajı Murat kendinden gizleyecek.');
      await B.page.locator(MSEC.balonId(mid(k4))).waitFor(PW_UZUN);
      await uzunBas(B, MSEC.balonId(mid(k4)));
      dogrula((await metin(B, '#msjMenuL [data-is=sil]')).includes('Benden gizle'), 'başkasının mesajında "Benden gizle"');
      await menudenSec(B, 'sil');
      await onayla(B);
      await B.page.waitForSelector(MSEC.balonId(mid(k4)), { state: 'detached' });
      dogrula(((await B.depoOku('it_msjGiz')) || { ids: [] }).ids.includes(mid(k4)), 'gizlenen kimlik yerel depoda');
      dogrula(sunucu.satir(kanal, k4.ek), 'gizlenen mesaj sunucuda kalmalı');
      // kurucu hepsini temizler
      await A.page.click(MSEC.geri);
      await A.page.waitForSelector('#msjTemiz:not([hidden])');
      await A.page.click('#msjTemiz');
      await onayla(A);
      await sunucu.bekle(() => !sunucu.satirlar(kanal, 'c').length, { ...UZUN, aciklama: 'kurucu temizliği bütün mesajları silmeli' });
      await A.page.waitForSelector(MSEC.satir(''));
      dogrula(!(await A.page.locator(MSEC.satir('') + ' .rozet').count()), 'temizlikten sonra rozet olmamalı');
    }
  },

  serit: {
    aciklama:
      'Yeni mesaj şeridi: üstteki parçanın altına boydan boya yapışık durur (ana ekran, harita, yol tarifi; dik ve yatay), rozetler; ✕ kapatır, dokununca konuşma açılır',
    async kos(o) {
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      const serit = () => B.page.waitForSelector('#msjOnizle:not([hidden])', PW_UZUN),
        // yüzen kart değildir (v264): iki yan kenara ve üstteki parçaya değer, köşesi ve gölgesi yoktur
        yapisik = async (ne, boyutlar) => {
          for (const [w, h] of boyutlar) {
            await B.page.setViewportSize({ width: w, height: h });
            await kare(B);
            await kare(B);
            const d = await B.page.evaluate(() => {
              const s = document.getElementById('msjOnizle'),
                r = s.getBoundingClientRect(),
                c = getComputedStyle(s),
                kutu = i => document.getElementById(i).getBoundingClientRect(),
                pan = kutu('panel'),
                yan = innerWidth > innerHeight && pan.height ? pan.left : innerWidth;
              return {
                ust: Math.round(r.top - Math.max(kutu('ustKap').bottom, kutu('ytUst').bottom)),
                sol: Math.round(r.left),
                sag: Math.round(yan - r.right),
                boy: Math.round(r.height),
                sade: parseFloat(c.borderTopLeftRadius) === 0 && c.boxShadow === 'none',
                kesik: [...s.querySelectorAll('.satir-ad, .dugme-ik')].some(e => e.getBoundingClientRect().right > r.right + 1)
              };
            });
            dogrula(
              Math.abs(d.ust) <= 1 && !d.sol && Math.abs(d.sag) <= 1 && d.boy < 90 && d.sade && !d.kesik,
              ne + ' ' + w + '×' + h + ': şerit üstteki parçaya yapışık değil: ' + JSON.stringify(d)
            );
          }
          await B.page.setViewportSize({ width: 390, height: 844 });
        };
      await anaEkran(B);
      await mesajGonder(A, 'Yeşiltepe çıkışında sağdan devam.');
      await serit();
      await yapisik('ana ekran', BOYUTLAR);
      dogrula((await metin(B, '#anMsjR')) === '1' && (await metin(B, '#msjYeni')) === '1', 'rozetler 1 olmalı');
      await ekran(B, 'ana-onizleme', BOYUTLAR, { toast: true });
      await B.page.click('#msjOnizle [data-is=kapat]');
      dogrula(await gizli(B, '#msjOnizle'), '✕ şeridi kapatmalı');
      dogrula(!(await B.page.locator('#ovMsj.open').count()), "✕ Mesajlar'ı açmamalı");
      // harita ekranında ve yatayda (sağ sütunun üstüne binmez)
      await haritaAc(B);
      await mesajGonder(A, 'Hız 70, aralık 50 metre.');
      await serit();
      await yapisik('harita', [...BOYUTLAR, [844, 390]]);
      dogrula((await metin(B, '#anMsjR')) === '2' && (await metin(B, '#msjYeni')) === '2', 'rozetler 2 olmalı');
      await ekran(B, 'harita-onizleme', BOYUTLAR, { toast: true });
      await B.page.click('#msjOnizle [data-is=kapat]');
      // yol tarifinde alt sekmeler gizlenir, şerit yine üstte çıkar; dokununca konuşma açılır
      await B.page.evaluate(() => ytAc({ ad: 'Örnek tesis', ll: [39.2, 35.2] }));
      await B.page.waitForFunction(() => document.body.classList.contains('ytAcik'));
      dogrula(await gizli(B, '#altNav'), 'yol tarifinde alt sekme çubuğu gizli');
      await mesajGonder(A, 'Girişte bekleyin.');
      await serit();
      await yapisik('yol tarifi', BOYUTLAR);
      await ekran(B, 'yt-onizleme', BOYUTLAR, { toast: true });
      await B.page.click('#msjOnizle .msj-onizle-ac');
      await B.page.waitForSelector('#ovMsj.open');
      await B.page.waitForFunction(() => /Girişte bekleyin/.test(document.getElementById('ovMsj').textContent));
      dogrula(await gizli(B, '#msjOnizle'), 'konuşma açılınca şerit kalkmalı');
    }
  },

  cevrimdisi: {
    aciklama:
      'Çevrimdışı yazılan mesaj bekler (saat simgesi), bağlantı gelince gider; sunucu reddedince "Gönderilemedi · dokunun" → yeniden gönder',
    async kos(o) {
      const { sunucu } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await sohbetAc(A, '');
      await baglanti(A, false);
      const once = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.fill(MSEC.gir, 'Bağlantı gelince gidecek.');
      await A.page.click(MSEC.gonder);
      const bal = A.page.locator(MSEC.benim, { hasText: 'Bağlantı gelince gidecek.' });
      await bal.waitFor();
      dogrula((await bal.getAttribute('data-tik')) === '0', 'çevrimdışıyken bekliyor (0) olmalı');
      await bekle(async () => /Bağlantı yok/.test(await metin(A, '#msjAlt')), { aciklama: 'başlıkta "Bağlantı yok"' });
      await ekran(A, 'konusma-cevrimdisi');
      await olmamali(async () => sunucu.istekSay(MSJ_YAZ(A)) > once, 1500, 'çevrimdışıyken sunucuya gitmemeli');
      await baglanti(A, true);
      const k1 = await yazimBekle(A, once, 'bağlantı gelince gönderilmedi');
      await bekle(async () => (await metin(A, '#msjAlt')) === 'Konvoydaki herkes görür', {
        aciklama: 'bağlantı gelince başlık eski hâline dönmeli'
      });
      await bekle(async () => +(await bal.getAttribute('data-tik')) >= 1, { aciklama: 'gidince tik 1+' });
      await mesajBekle(B, 'Bağlantı gelince gidecek.');
      dogrula(satirOku(o, k1.ek).txt === 'Bağlantı gelince gidecek.', 'gönderilen metin');
      // sunucu reddi → kalıcı hata → yeniden gönder. Ret sunucuya ulaşmadan verilir (sahte sunucunun arızası satırı önce yazar;
      // gerçekte reddedilen satır yazılmaz): sayfa düzeyindeki yakalama ilk mesaj yazımını 400 ile yanıtlar.
      let red = 1;
      await A.page.route('**/intikal/api/konum', r => {
        const q = r.request();
        if (red > 0 && q.method() === 'POST' && /"ek":"c[0-9a-z]{10}"/.test(q.postData() || '')) {
          red--;
          return r.fulfill({
            status: 400,
            contentType: 'application/json',
            headers: { 'Access-Control-Allow-Origin': '*' },
            body: '{"hata":"eksik"}'
          });
        }
        return r.fallback();
      });
      const once2 = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.fill(MSEC.gir, 'Bu mesaj ilk denemede reddedilecek.');
      await A.page.click(MSEC.gonder);
      const hb = A.page.locator('#msjAkis .msj-hatali', { hasText: 'Bu mesaj ilk denemede' });
      await hb.waitFor(PW_UZUN);
      dogrula(/Gönderilemedi/.test(await hb.textContent()), 'hata yazısı');
      await ekran(A, 'konusma-gonderilemedi');
      await hb.click();
      await A.page.waitForSelector('#msjMenu.open');
      dogrula(/Gönderme, sil/.test(await metin(A, '#msjMenuL [data-is=sil]')), 'bekleyen mesajda "Gönderme, sil"');
      await menudenSec(A, 'yeniden');
      const k2 = await yazimBekle(A, once2, 'yeniden gönderilmedi');
      dogrula(satirOku(o, k2.ek).txt === 'Bu mesaj ilk denemede reddedilecek.', 'yeniden gönderilen metin');
      dogrula(red === 0, 'ilk deneme reddedilmeliydi');
      await A.page.waitForSelector('#msjAkis .msj-hatali', { state: 'detached', ...PW_UZUN });
    }
  },

  zararli: {
    aciklama:
      'Zararlı içerik (kötü niyetli üye): HTML/betik düz metin kalır, javascript: bağlantı olmaz, uzak/svg ekler yüklenmez, ses süresi sınırlanır, sahte gönderen işaretlenir',
    async kos(o) {
      const { sunucu } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      const simdi = Date.now();
      const kim = { ad: '<img src=x onerror="window.__xss=1">Uzm.Çvş. <b>Sahte</b> GÖNDEREN', c: 'k7m2q9x4' };
      const sahtePub = generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey.export({ format: 'jwk' });
      const id = Array.from({ length: 9 }, kimlik10),
        rid = Array.from({ length: 4 }, kimlik10);
      const kotu = [
        {
          id: id[0],
          t: simdi - 60000,
          rol: 'v',
          kim,
          txt: '<script>window.__xss=2</script><img src=x onerror="window.__xss=3"> javascript:alert(1) https://ornek.example/yol?a=1&b="><img src=x onerror=window.__xss=4> 0532 111 22 33'
        },
        { id: id[1], t: simdi - 50000, rol: 'v', kim, ses: rid[0], sn: '1e9' },
        { id: id[2], t: simdi - 40000, rol: 'v', kim, foto: rid[1], txt: 'Uzak adresli fotoğraf' },
        { id: id[3], t: simdi - 30000, rol: 'v', kim, foto: rid[2], txt: 'SVG fotoğraf' },
        { id: '"><img src=x onerror=window.__xss=5>', t: simdi - 25000, rol: 'v', kim, txt: 'geçersiz kimlik' },
        { id: id[4], t: simdi - 20000, rol: 'v', kim, kf: '"><img src=x onerror=window.__xss=6>', txt: 'Form kimliği bozuk' },
        {
          id: id[5],
          t: simdi - 15000,
          rol: 'v',
          kim,
          yt: { id: id[0], ad: '<img src=x onerror=window.__xss=7>', oz: '<b>kalın</b>' },
          txt: 'Alıntılı'
        },
        {
          id: id[6],
          t: simdi - 10000,
          rol: 'k',
          kim: { ad: gorunenAd(A_P), c: A.hsp.c, pub: { x: sahtePub.x, y: sahtePub.y } },
          txt: 'Komutan adına sahte mesaj'
        },
        { id: id[7], t: 'bozuk', rol: 'v', kim, txt: 'bozuk zaman' },
        { id: id[8], t: simdi - 5000, rol: 'v', kim, ses: rid[3], sn: 12 }
      ];
      kotu.forEach((m, i) => satirKoy(o, 'c' + (/^[0-9a-z]{10}$/.test(m.id) ? m.id : kimlik10()), m, simdi - 60000 + i * 1000));
      satirKoy(o, 'r' + rid[1], { img: 'https://kotu.example/iz.png', kim: { c: kim.c } });
      satirKoy(o, 'r' + rid[2], {
        img:
          'data:image/svg+xml;base64,' +
          Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="window.__xss=8"/>').toString('base64'),
        kim: { c: kim.c }
      });
      satirKoy(o, 'r' + rid[3], { img: 'javascript:window.__xss=9', kim: { c: kim.c } });

      await sohbetAc(B, '');
      await B.page.locator(MSEC.balonId(id[8])).waitFor(PW_UZUN);
      const ak = B.page.locator('#msjAkis');
      // betik çalışmadı, öğe enjekte edilmedi
      dogrula(
        (await B.page.evaluate(() => window.__xss)) === undefined,
        'zararlı betik çalıştı: ' + (await B.page.evaluate(() => window.__xss))
      );
      dogrula(!(await ak.locator('script, iframe, object, embed, svg:not(.ik), img:not([data-foto])').count()), 'akışta enjekte öğe var');
      const hrefler = await ak.locator('a').evaluateAll(L => L.map(a => a.getAttribute('href')));
      dogrula(
        hrefler.every(h => /^(https:|tel:)/.test(h)),
        'yalnız https: ve tel: bağlantıları: ' + JSON.stringify(hrefler)
      );
      dogrula(hrefler.includes('tel:05321112233'), 'telefon numarası bağlantı olmalı');
      const b0 = await B.page.locator(MSEC.balonId(id[0])).textContent();
      dogrula(b0.includes('<script>window.__xss=2</script>') && b0.includes('javascript:alert(1)'), 'metin olduğu gibi (düz) görünmeli');
      const a0 = B.page.locator(MSEC.balonId(id[0]) + ' a[href^="https:"]');
      dogrula(
        (await a0.getAttribute('rel')) === 'noopener noreferrer' && (await a0.getAttribute('target')) === '_blank',
        'dış bağlantı güvenli açılmalı'
      );
      dogrula((await B.page.locator(MSEC.balonId(id[0]) + ' .balon-kim').textContent()).includes('<img src=x'), 'ad düz metin');
      // geçersiz kimlik / zaman: gösterilmez; bozuk form kimliği atılır, metin kalır
      dogrula(
        !(await ak.locator('[data-id*="img"]').count()) && !(await B.page.getByText('bozuk zaman').count()),
        'geçersiz satırlar gösterilmemeli'
      );
      dogrula(!(await B.page.locator(MSEC.balonId(id[4]) + ' [data-kf]').count()), 'bozuk form kimliği atılmalı');
      dogrula((await B.page.locator(MSEC.balonId(id[5]) + ' .balon-alinti').textContent()).includes('Sahte'), 'alıntı düz metin');
      // ses süresi sınırlanır (R3b-01)
      dogrula((await B.page.locator(MSEC.balonId(id[1])).getAttribute('data-sn')) === '3600', 'ses süresi 3600 ile sınırlanmalı');
      // uzak ve svg ek yüklenmez (R3b-11)
      for (const i of [2, 3]) {
        const im = B.page.locator(MSEC.balonId(id[i]) + ' img[data-foto]');
        await B.page.waitForSelector(MSEC.balonId(id[i]) + ' img[data-foto][data-yok]', { state: 'attached', ...PW_UZUN });
        dogrula(!(await im.getAttribute('src')), 'güvensiz ek yüklenmemeli (' + i + ')');
        dogrula(await B.page.locator(MSEC.balonId(id[i]) + ' .msj-foto-yok').isVisible(), 'açılamayan fotoğrafın yerinde yer tutucu');
      }
      dogrula(
        !sunucu.istekBul(k => /kotu\.example/.test(k.yol || '') || /kotu\.example/.test(k.ad || '')).length,
        'uzak adrese istek gitmemeli'
      );
      // zararlı ses eki çalınmaz
      await B.page.locator(MSEC.balonId(id[8]) + ' [data-ses-oynat]').click();
      await toastBekle(B, /Sesli mesaj açılamadı/);
      // sahte gönderen (R3-12)
      const sb = B.page.locator(MSEC.balonId(id[6]));
      dogrula(/Doğrulanmamış gönderen/.test(await sb.textContent()), 'sahte gönderen işaretlenmeli');
      dogrula(!(await sb.locator('.balon-kim.komuta').count()), 'sahte gönderen komutan sayılmamalı');
      await ekran(B, 'konusma-zararli');
      // liste, şerit, önizleme: düz metin
      await B.page.click(MSEC.geri);
      dogrula(!(await B.page.locator('#msjSohbetler img, #msjSohbetler script').count()), 'listede enjekte öğe');
      await pencereKapat(B, 'ovMsj');
      await B.page.waitForSelector('#msjSerit:not([hidden])', { state: 'attached' });
      dogrula(!(await B.page.locator('#msjSerit img, #msjSerit script').count()), 'şeritte enjekte öğe');
      dogrula((await B.page.evaluate(() => window.__xss)) === undefined, 'zararlı betik çalıştı (sonra)');
    }
  },

  kesinti: {
    aciklama: 'günlerce kapalı kalan telefon: ilk okuma yarıda kesilse de (uygulama kapandı) aradaki mesajların hepsi sonra gelir',
    async kos(o) {
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, B);
      const kim = { ad: gorunenAd(A_P), c: 'n4k8r2' },
        koy = (adet, bas) => {
          for (let i = 0; i < adet; i++) {
            const id = kimlik10(),
              t = bas + i * 60000;
            satirKoy(o, 'c' + id, { id, t, rol: 'k', kim, txt: 'Emir ' + adet + '/' + (i + 1) }, t);
          }
        },
        gelmeli = n =>
          bekle(async () => (await depoSay(B)) >= n, {
            zamanAsimi: 45000,
            aralik: 400,
            aciklama: 'telefondaki mesaj sayısı ' + n + ' olmalı'
          }).catch(async e => {
            throw new Error(e.message + ' (şimdi ' + (await depoSay(B)) + ')');
          });
      await mesajlarAc(B);
      koy(70, Date.now() - 4 * 864e5);
      await gelmeli(70);
      // uygulama kapalıyken 200 mesaj birikir; açılışta okunurlarken (satırların ad listesi beklenirken) uygulama kapanır
      await B.page.goto('about:blank');
      koy(200, Date.now() - 864e5);
      let bekleyen = 0;
      const tut = () => {
        bekleyen++; // yanıt verilmez
      };
      await B.page.route(/\/intikal\/api\/konum\?.*limit=1000/, tut);
      await B.git('');
      await bekle(() => bekleyen > 0, { zamanAsimi: 30000, aciklama: 'mesaj okuması ad listesine gelmedi' });
      await B.page.goto('about:blank');
      await B.page.unroute(/\/intikal\/api\/konum\?.*limit=1000/, tut);
      await B.git('');
      await gelmeli(270);
      o.not('yarıda kesilen okumadan sonra telefonda ' + (await depoSay(B)) + ' mesaj');
    }
  },

  ilkbirikme: {
    aciklama: 'hiç mesaj yokken kurulan telefon günlerce kapalı kalır: biriken mesajların hepsi gelir (v280; yalnız son 80 geliyordu)',
    async kos(o) {
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, B);
      // sunucuda hiç mesaj yokken okudu: "başına dek okundu" diye kalır
      await bekle(async () => ((await B.depoOku('it_msjSayfa')) || {}).son === 1, {
        zamanAsimi: 20000,
        aciklama: 'mesajsız konvoyda ilk okuma bitmedi'
      });
      await B.page.goto('about:blank');
      const kim = { ad: gorunenAd(A_P), c: 'n4k8r2' };
      for (let i = 0; i < 230; i++) {
        const id = kimlik10(),
          t = Date.now() - 2 * 864e5 + i * 60000;
        satirKoy(o, 'c' + id, { id, t, rol: 'k', kim, txt: 'Emir ' + (i + 1) }, t);
      }
      await B.git('');
      await bekle(async () => (await depoSay(B)) >= 230, { zamanAsimi: 30000, aciklama: 'biriken 230 mesajın hepsi gelmeli' }).catch(
        async e => {
          throw new Error(e.message + ' (şimdi ' + (await depoSay(B)) + ')');
        }
      );
      o.not('hiç mesajı olmayan telefonda birikenlerin hepsi: ' + (await depoSay(B)));
    }
  },

  cok: {
    aciklama:
      '500 mesajlık konvoy sohbeti: açılış süresi, "Daha eski mesajlar", yeni mesajda yalnız yeni balon eklenir, kaydırma kare süreleri',
    async kos(o) {
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      await kayitBekle(o, B);
      const ORNEK = [
        'Akpınar molasına {n} dakika kaldı.',
        'Çınarlı köprüsünü geçtik, hız {n}.',
        'Yeşiltepe kavşağında trafik yoğun.',
        'Güneşli çıkışında yakıt ikmali yapılacak.',
        'Konvoy aralığı {n} metre, sorun yok.',
        'Anlaşıldı.',
        'Araç {n} lastik basıncını kontrol etsin.',
        'Hava açık, yol kuru.'
      ];
      const kisiler = [
        { ad: gorunenAd(A_P), c: A.hsp.c },
        { ad: gorunenAd(C_P), c: 'n4k8r2' },
        { ad: gorunenAd(KISILER.muhabere), c: 'p3x7d5' }
      ];
      // B Mesajlar açıkken (5 sn yoklama) satırlar 70'erlik gruplar hâlinde gelir: telefon hepsini yerel geçmişine alır
      await mesajlarAc(B);
      const bas = Date.now() - 3 * 864e5;
      let n = 0;
      while (n < 500) {
        const grup = Math.min(70, 500 - n);
        for (let i = 0; i < grup; i++, n++) {
          const t = bas + n * 8 * 60000,
            id = kimlik10();
          satirKoy(
            o,
            'c' + id,
            { id, t, rol: n % 3 ? 'v' : 'k', kim: kisiler[n % 3], txt: ORNEK[n % ORNEK.length].replace('{n}', String((n % 50) + 10)) },
            t
          );
        }
        await bekle(async () => (await depoSay(B)) >= n, {
          zamanAsimi: 60000,
          aralik: 500,
          aciklama: 'B yerel geçmişi ' + n + ' satıra ulaşmadı'
        });
      }
      // depo yazımı okuma döngüsünün ortasında biter, liste aynı döngünün sonunda güncellenir: sohbet listesi
      // son mesajı gösterene kadar beklenir (yoksa sohbet 490 mesajla açılır, son 10'u ardından yeni gelen olarak eklenir)
      const sonMetin = ORNEK[499 % ORNEK.length].replace('{n}', String((499 % 50) + 10));
      await bekle(async () => (await metin(B, MSEC.satir('') + ' .satir-alt')).includes(sonMetin), {
        zamanAsimi: 30000,
        aralik: 300,
        aciklama: 'sohbet listesi son mesajı göstermedi: ' + sonMetin
      });
      o.not('yerel geçmiş: ' + (await depoSay(B)) + ' satır');
      // açılış: son 60 balon
      await B.page.evaluate(() => {
        window.__uzun = [];
        try {
          new PerformanceObserver(l => l.getEntries().forEach(e => window.__uzun.push(Math.round(e.duration)))).observe({
            type: 'longtask',
            buffered: false
          });
        } catch (_) {}
      });
      const acilis = await B.page.evaluate(async sec => {
        const t0 = performance.now();
        document.querySelector(sec).click();
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        return Math.round(performance.now() - t0);
      }, MSEC.satir(''));
      const say0 = await B.page.locator(MSEC.balon).count();
      dogrula(say0 === 60, 'açılışta 60 balon çizilmeli: ' + say0);
      o.not('açılış (60 balon, iki kare): ' + acilis + ' ms');
      // 500'ün hepsi okunmamış: ilk okunmamışa (500 geriye) gidilmez; ayraç çizilen 60'ın başında durur
      const ayr = await metin(B, '#msjAkis .msj-okunmamis');
      dogrula(ayr === '500 okunmamış mesajın son 60 tanesi', 'okunmamış ayracı: ' + ayr);
      await ekran(B, 'konusma-500-acilis');
      // daha eskiler: 100'er
      const sureler = [];
      for (let i = 0; i < 6 && (await B.page.locator('#msjAkis [data-is=eski]').count()); i++) {
        const r = await B.page.evaluate(async () => {
          // çapa: ekranda görünen ilk balon (aynı kimlikli balon yeniden çizilse de yerinde kalmalı)
          const a = document.getElementById('msjAkis'),
            ust = a.getBoundingClientRect().top,
            ilk = [...a.querySelectorAll('[data-id]')].find(b => b.getBoundingClientRect().bottom > ust),
            id = ilk.dataset.id,
            y0 = ilk.getBoundingClientRect().top;
          const eskiler = [...a.querySelectorAll('[data-id]')];
          eskiler.forEach(b => (b.__k = 1));
          const t0 = performance.now();
          a.querySelector('[data-is=eski]').click();
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          const yeni = a.querySelector('[data-id="' + CSS.escape(id) + '"]');
          return {
            ms: Math.round(performance.now() - t0),
            kayma: Math.round(yeni ? yeni.getBoundingClientRect().top - y0 : 9999),
            n: a.querySelectorAll('[data-id]').length,
            korunan: eskiler.filter(b => b.isConnected && b.__k).length === eskiler.length
          };
        });
        sureler.push(r);
        dogrula(Math.abs(r.kayma) < 4, '"Daha eski" sonrası görünen mesaj yerinde kalmalı: ' + JSON.stringify(r));
        dogrula(r.korunan, '"Daha eski" çizili balonları yeniden çizmemeli (yalnız başa ekler): ' + JSON.stringify(r));
      }
      const tum = await B.page.locator(MSEC.balon).count();
      dogrula(tum === 500, 'bütün mesajlar çizilebilmeli: ' + tum);
      o.not("daha eski (100'er): " + sureler.map(r => r.n + ' balon ' + r.ms + ' ms').join(' · '));
      await ekran(B, 'konusma-500-eski');
      // kaydırma: 500 balonda baştan sona, kare süreleri
      const kayd = await B.page.evaluate(async () => {
        const a = document.getElementById('msjAkis'),
          T = [];
        a.scrollTop = 0;
        let son = performance.now();
        while (a.scrollTop + a.clientHeight < a.scrollHeight - 2) {
          a.scrollTop += 400;
          await new Promise(r => requestAnimationFrame(r));
          const s = performance.now();
          T.push(s - son);
          son = s;
        }
        T.sort((x, y) => x - y);
        return {
          kare: T.length,
          p50: Math.round(T[Math.floor(T.length / 2)]),
          p95: Math.round(T[Math.floor(T.length * 0.95)]),
          en: Math.round(T[T.length - 1])
        };
      });
      o.not('kaydırma (500 balon): ' + JSON.stringify(kayd));
      dogrula(kayd.p95 < 120, 'kaydırma kareleri çok uzun: ' + JSON.stringify(kayd));
      // yeni mesaj: eski balonlar yerinde, yalnız bir balon eklenir
      await B.page.evaluate(() => {
        const a = document.getElementById('msjAkis');
        a.querySelectorAll('[data-id]').forEach(b => (b.__eski = 1));
        a.scrollTop = 0;
      });
      const k = await mesajGonder(A, 'Yeni mesaj: Akpınar molasına vardık.');
      await B.page.locator(MSEC.balonId(mid(k))).waitFor(PW_UZUN);
      const d = await B.page.evaluate(() => {
        const L = [...document.querySelectorAll('#msjAkis [data-id]')];
        return { tum: L.length, eski: L.filter(b => b.__eski).length };
      });
      dogrula(d.tum === 501 && d.eski === 500, 'yalnız yeni balon eklenmeli: ' + JSON.stringify(d));
      await B.page.waitForSelector('#msjAsagi:not([hidden])');
      dogrula((await metin(B, '#msjAsagi .rozet')) === '1', 'aşağı düğmesinde 1 yeni');
      await ekran(B, 'konusma-500-yeni');
      await B.page.click('#msjAsagi');
      await B.page.waitForSelector('#msjAsagi', { state: 'hidden' });
      const uzunlar = await B.page.evaluate(() => window.__uzun || []);
      o.not('uzun görevler (ms): ' + (uzunlar.length ? uzunlar.join(', ') : 'yok'));
    }
  },

  klavye: {
    aciklama: '360×640, klavye açık: yazma alanı görünür, akış sonda kalır; çok satırlı yazı alanı büyür',
    async kos(o) {
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const B = await hesapli(o, 'B', B_P);
      await kayitBekle(o, A);
      for (const m of [
        'Çınarlı köprüsünü geçtik.',
        'Yeşiltepe kavşağına 5 km.',
        'Hız 60, aralık 50 metre.',
        'Akpınar molasında 15 dakika.'
      ])
        await mesajGonder(B, m);
      await A.page.setViewportSize({ width: 360, height: 640 });
      await sohbetAc(A, '');
      await A.page.locator(MSEC.balon, { hasText: 'Akpınar molasında' }).waitFor(PW_UZUN);
      await A.page.click(MSEC.gir);
      // ekran klavyesi: tarayıcı görünür alanı küçültür; uygulama farkı kökte --klavye olarak yazar (005). Başsız tarayıcıda klavye
      // olmadığı için aynı değer elle verilir.
      for (const [w, h, kl] of [
        [360, 640, 280],
        [390, 844, 320]
      ]) {
        await A.page.setViewportSize({ width: w, height: h });
        await A.page.evaluate(k => document.documentElement.style.setProperty('--klavye', k + 'px'), kl);
        await kare(A);
        await kare(A);
        const d = await A.page.evaluate(() => {
          const g = document.getElementById('msjGir').getBoundingClientRect(),
            a = document.getElementById('msjAkis'),
            L = a.querySelectorAll('[data-id]'),
            s = L[L.length - 1].getBoundingClientRect();
          return {
            girAlt: g.bottom,
            girUst: g.top,
            sonAlt: s.bottom,
            akisAlt: a.getBoundingClientRect().bottom,
            kalan: a.scrollHeight - a.scrollTop - a.clientHeight
          };
        });
        dogrula(d.girAlt <= h - kl + 1 && d.girUst > 0, w + ': yazma alanı klavyenin üstünde görünmeli: ' + JSON.stringify(d));
        dogrula(d.kalan < 40 && d.sonAlt <= d.akisAlt + 1, w + ': akış sonda kalmalı: ' + JSON.stringify(d));
        if (EKRAN) await A.ekranGoruntusu(path.join(EKRAN, 'konusma-klavye-' + w + '.png'), { scale: 'css' });
      }
      // çok satır
      await A.page.fill(MSEC.gir, 'Birinci satır\nİkinci satır\nÜçüncü satır\nDördüncü satır');
      await kare(A);
      const y = await A.page.evaluate(() => document.getElementById('msjGir').getBoundingClientRect().height);
      dogrula(y > 60, 'çok satırlı yazı alanı büyümeli: ' + y);
      await A.page.evaluate(() => document.documentElement.style.removeProperty('--klavye'));
      await A.page.setViewportSize({ width: 390, height: 844 });
    }
  },

  bildirim: {
    aciklama: 'Bildirime dokununca ilgili ekran açılır: yeni ileti tek konuşmadaysa o konuşma; kapalı uygulama da oraya açılır',
    async kos({ dunya, telefon, tarayici }) {
      const { sunucu, kurulum } = dunya;
      const A = await telefon('A', {
        kurulum,
        kurulumYolu: 'yerel',
        serviceWorkers: 'allow',
        hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true })
      });
      const B = await telefon('B', { kurulum, kurulumYolu: 'yerel', hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.surucu }) });
      const sw = A.context.serviceWorkers()[0] || (await A.context.waitForEvent('serviceworker', { timeout: 20000 }));
      // sunucu yalnız başlıkla metni iletir: konu onlardan anlaşılır
      const konu = await sw.evaluate(() =>
        [
          ['', 'Yeni mesaj (Konvoy)'],
          ['', 'Size özel sesli mesaj'],
          ['', '📍 Bir KİŞİ konumunu gönderdi'],
          ['HİSAR – Yeni hesap başvurusu', 'x'],
          ['HİSAR İntikal Takip', 'Yeni hesap başvurusu: Ali Demir'], // kendi sunucumuzda başlık hep aynıdır
          ['HİSAR – Hareket izni', 'x'],
          ['HİSAR İntikal Takip', 'YKN-1 geçildi']
        ].map(x => bildirimKonu(...x))
      );
      dogrula(konu.join('|') === 'mesaj|mesaj|mesaj|hesap|hesap|form|', 'bildirim konuları: ' + konu.join('|'));
      await sohbetAc(B, '');
      await mesajGonder(B, 'Bildirimden açılacak ileti');
      const dokun = k =>
        sw.evaluate(k => {
          const e = new ExtendableEvent('notificationclick');
          e.notification = { close() {}, data: { url: self.registration.scope, konu: k } };
          self.dispatchEvent(e);
        }, k);
      await dokun('mesaj');
      await bekle(async () => /Bildirimden açılacak ileti/.test(await metin(A, '#msjAkis')), {
        ...UZUN,
        aciklama: 'dokununca yeni iletinin konuşması açılmalı'
      });
      await dokun('hesap');
      await bekle(async () => (await A.acikPencereler()).includes('ovIzl'), { aciklama: 'başvuru bildirimi Hesaplar penceresini açmalı' });
      const Z = await A.context.newPage();
      await Z.goto(dunya.url + '#bildirim=mesaj');
      await Z.locator('#ovMsj.open').waitFor(PW_UZUN);
      dogrula(!/bildirim/.test(Z.url()), 'adres temizlenmeli: ' + Z.url());
      await Z.close();
    }
  },

  v220: {
    aciklama: 'v220 ↔ yeni sürüm (iki ayrı uygulama, aynı sunucu): metin, özel metin, sesli, fotoğraf, okundu iki yönde',
    async kos(o) {
      if (!o.v220) {
        o.not('v220 kopyası bulunamadı; atlandı (--v220=<kök>)');
        return;
      }
      const { sunucu } = o.dunya;
      const A = await hesapli(o, 'A', A_P, { kurucu: true });
      const V = await hesapli(o, 'V', B_P, { url: o.v220 });
      await kayitBekle(o, A);
      await kayitBekle(o, V);
      // metin: yeni → v220 ve v220 → yeni
      const k1 = await mesajGonder(A, 'Yeni sürümden konvoya: Akpınar molası 14.30.');
      await v220MesajBekle(V, 'Yeni sürümden konvoya', { zamanAsimi: 45000 });
      const k2 = await v220MesajGonder(V, 'v220 sürümünden: anlaşıldı, 14.30.');
      await mesajBekle(A, 'v220 sürümünden');
      // okundu: V okudu → A'da tik 3
      await bekle(async () => (await tik(A, mid(k1))) === 3, { ...UZUN, aciklama: 'A: v220 okuduktan sonra okundu tiki' });
      // A okudu → V'de tk3
      await bekle(async () => (await V.page.locator('#msjAkis [data-tk="' + mid(k2) + '"] .tk3').count()) > 0, {
        ...UZUN,
        aciklama: 'V: yeni sürüm okuduktan sonra okundu tiki'
      });
      // özel: v220 → yeni ve yeni → v220
      await v220SohbetAc(V, 'Kemal');
      const k3 = await v220MesajGonder(V, 'v220 özelden: yakıt yarıda.', { kime: 'Kemal' });
      dogrula(satirOku(o, k3.ek).oz && !satirOku(o, k3.ek).txt, 'v220 özel mesajı şifreli');
      await mesajBekle(A, 'v220 özelden', { kime: 'Murat' });
      const k4 = await mesajGonder(A, 'Yeni sürüm özelden: Akpınar girişinde ikmal.', { kime: 'Murat' });
      await v220MesajBekle(V, 'Yeni sürüm özelden', { kime: 'Kemal', zamanAsimi: 45000 });
      dogrula(k4, 'özel gönderildi');
      // sesli: yeni → v220 (v220 dinler)
      await sohbetAc(A, '');
      let once = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.click('#msjMik');
      await bekle(async () => /^0:0[2-9]$/.test(await metin(A, '#skSure')), { aciklama: 'kayıt süresi' });
      await A.page.click('#skGonder');
      const k5 = await yazimBekle(A, once);
      await v220SohbetAc(V, '');
      const vs = V.page.locator('#msjAkis .bal[data-id="' + mid(k5) + '"] .sesB');
      await vs.waitFor(PW_UZUN);
      // v220 her yoklamada akışı yeniden çizebilir: "caliyor" sınıfı eski balonda kalır. Asıl ölçü, v220'nin sesli mesaj
      // ekinden kurduğu ses öğesinde play() çağrısının başarıyla sonuçlanmasıdır (ek indirildi, çözüldü, çalmaya başladı).
      // v220'nin ilk dokunuşta çaldığı sessiz WAV (ses kilidini açmak için) sayılmaz.
      await V.page.evaluate(() => {
        if (window.__sinamaCal) return;
        window.__sinamaCal = { cagri: 0, basladi: 0 };
        const asil = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          const p = asil.apply(this, arguments);
          if (/^data:audio\/(?!wav)/.test(this.src || '')) {
            window.__sinamaCal.cagri++;
            if (p && p.then)
              p.then(
                () => window.__sinamaCal.basladi++,
                () => {}
              );
          }
          return p;
        };
      });
      await vs.locator('.sesOyn').click();
      await bekle(
        async () =>
          (await V.page.evaluate(() => window.__sinamaCal.basladi)) > 0 ||
          (await vs.evaluate(e => e.classList.contains('caliyor'))) ||
          (await vs.locator('.sesDalga i.on').count()),
        { ...UZUN, aciklama: 'v220 sesli mesajı çalmalı' }
      );
      // sesli: v220 → yeni
      once = sunucu.istekSay(MSJ_YAZ(V));
      await V.page.click('#msjMik');
      await bekle(async () => /0:0[2-9]/.test(await metin(V, '#skSure')), { aciklama: 'v220 kayıt süresi' });
      await V.page.click('#skGonder');
      const k6 = await yazimBekle(V, once);
      const as = A.page.locator(MSEC.balonId(mid(k6)));
      await as.waitFor(PW_UZUN);
      await as.locator('[data-ses-oynat]').click();
      await bekle(
        async () => (await as.locator('[data-ses-oynat][data-durum="1"]').count()) || (await as.locator('[data-ses-dalga] > i.on').count()),
        {
          aciklama: 'yeni sürüm v220 sesini çalmalı'
        }
      );
      // fotoğraf: yeni → v220 ve v220 → yeni
      once = sunucu.istekSay(MSJ_YAZ(A));
      await A.page.fill(MSEC.gir, 'Yeni sürümden fotoğraf');
      await A.page.setInputFiles('#msjFotoIn', { name: 'mola.jpg', mimeType: 'image/jpeg', buffer: await jpegUret(A) });
      const k7 = await yazimBekle(A, once);
      const vim = V.page.locator('#msjAkis .bal[data-id="' + mid(k7) + '"] img[data-foto]');
      await vim.waitFor(PW_UZUN);
      await bekle(async () => /^data:image\//.test((await vim.getAttribute('src')) || ''), { ...UZUN, aciklama: 'v220 fotoğrafı açmalı' });
      once = sunucu.istekSay(MSJ_YAZ(V));
      await V.page.setInputFiles('#msjFotoIn', {
        name: 'yol.jpg',
        mimeType: 'image/jpeg',
        buffer: await jpegUret(V, 'Yeşiltepe yolu', [1200, 900])
      });
      const k8 = await yazimBekle(V, once);
      const aim = A.page.locator(MSEC.balonId(mid(k8)) + ' img[data-foto]');
      await aim.waitFor(PW_UZUN);
      await bekle(async () => /^data:image\//.test((await aim.getAttribute('src')) || ''), {
        ...UZUN,
        aciklama: 'yeni sürüm v220 fotoğrafını açmalı'
      });
      await ekran(A, 'konusma-v220-karsilikli');
    }
  }
};

// ─────────────────────────────────────────── koşturucu ───────────────────────────────

async function birSenaryo(ad, tarayici, uyg, v220) {
  const sen = SENARYOLAR[ad],
    bas = Date.now();
  const dunya = await dunyaKur({ uygulama: { url: uyg.url } });
  const telefonlar = [],
    notlar = [];
  const o = {
    dunya,
    tarayici,
    url: uyg.url,
    v220: v220 && v220.url,
    not: m => notlar.push(m),
    telefon: async (tad, sec = {}) => {
      const t = await telefonAc(tarayici, dunya.sunucu, {
        url: dunya.url,
        ad: tad,
        baglam: { permissions: ['geolocation', 'microphone'] },
        ...sec
      });
      telefonlar.push(t);
      return t;
    }
  };
  let hata = null;
  try {
    await sen.kos(o);
    for (const t of telefonlar) dogrula(t.hatalar().length === 0, t.ad + ' sayfasında hata: ' + t.hatalar().join(' | ').slice(0, 600));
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
        await t.ekranGoruntusu(path.join(cikti, 'mesaj-' + ad + '-HATA-' + t.ad + '.png'), { scale: 'css' });
        yaz(
          '   ' +
            t.ad +
            ': açık pencereler ' +
            JSON.stringify(await t.acikPencereler()) +
            ' · toast ' +
            JSON.stringify(await t.toast()) +
            ' · hatalar ' +
            JSON.stringify(t.hatalar()).slice(0, 400)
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
  if (v220Kok && (secilen.length === 0 || secilen.includes('v220')) && path.resolve(v220Kok) !== uygulamaKoku())
    v220 = await uygulamaSun({ kok: v220Kok, port: KAPI ? KAPI + 1 : 0 });
  // sahte mikrofon: Chromium'un sahte ses aygıtı (izin penceresi kendiliğinden geçilir)
  const tarayici = await tarayiciAc({
    headless: !process.argv.includes('--gor'),
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--mute-audio',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream'
    ]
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
      ' · toplam ' +
      (sonuclar.reduce((a, s) => a + s.sure, 0) / 1000).toFixed(1) +
      ' sn'
  );
  return kalan ? 1 : 0;
}

ana().then(
  k => process.exit(k),
  e => {
    console.error(e);
    process.exit(3);
  }
);
