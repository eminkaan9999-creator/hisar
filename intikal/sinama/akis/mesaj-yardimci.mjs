// Mesaj alanının sınama yardımcıları.
//
// dunya.mjs'teki mesajlaşma adımlarından (mesajlarAc, sohbetAc, mesajGonder, mesajBekle) v220 görünümüne bağlı olanların
// yeni işaretlemeye uyarlanmış sürümleri: AYNI AD VE İMZA. Sınıf adı ve görünen metin yerine kimliklere (#…) ve data-*
// niteliklerine tutunur:
//   · sohbet satırı  `#msjSohbetler [data-th="<c>"]:not([data-mid])`  ('' = Konvoy – herkes; data-mid'li olanlar mesaj arama sonucu)
//   · balon          `#msjAkis [data-id]` · kendi balonum `#msjAkis [data-id][data-tik]` (tik: -1 gönderilemedi · 0 bekliyor · 1 iletildi · 2 ulaştı · 3 okundu)
// Birleştirmede dunya.mjs'teki karşılıklarının yerine geçmeleri önerilir (RAPOR.md → İstekler).
import { anaEkran, SECICI, dogrula } from '../dunya.mjs';

/** Mesaj alanının seçicileri. */
export const MSEC = {
  pencere: '#ovMsj',
  liste: '#msjSohbetler',
  sohbet: '#msjKonusV',
  akis: '#msjAkis',
  gir: '#msjGir',
  gonder: '#msjGonder',
  geri: '#msjGeri',
  yeni: '#msjYeniB',
  rehber: '#ovYeniS',
  rehberAra: '#ysAra',
  rehberListe: '#ysL',
  /** Sohbet satırı: th '' = konvoy, aksi halde kişinin c kodu */
  satir: th => '#msjSohbetler [data-th="' + th + '"]:not([data-mid])',
  /** Kişi (özel sohbet) satırları */
  kisiSatiri: '#msjSohbetler [data-th]:not([data-th=""]):not([data-mid])',
  /** Akıştaki balonlar ve kendi balonlarım */
  balon: '#msjAkis [data-id]',
  benim: '#msjAkis [data-id][data-tik]',
  /** Gönderilmiş (sunucuya yazılmış) kendi balonlarım: tik 1 iletildi · 2 ulaştı · 3 okundu */
  gonderilmis: '#msjAkis [data-id][data-tik]:not([data-tik="0"]):not([data-tik="-1"])',
  /** Kimliği verilen mesajın balonu */
  balonId: id => '#msjAkis [data-id="' + id + '"]'
};

/** Mesajlar penceresini açar (alt çubuk → Mesajlar). Alt çubuk gizliyse (yol tarifi) uygulamanın msjAc işleviyle açar. */
export async function mesajlarAc(telefon) {
  const p = telefon.page;
  if (await p.locator(MSEC.pencere + '.open').count()) return;
  if (await p.locator('.ov.open').count()) await anaEkran(telefon);
  const sekme = p.locator(SECICI.altSekme('msj'));
  if (await sekme.isVisible()) await sekme.click();
  else await sekme.evaluate(b => b.click());
  await p.waitForSelector(MSEC.pencere + '.open');
}

/**
 * Bir sohbeti açar. `kime`: '' → "Konvoy – herkes"; aksi halde kişinin adının bir parçası (özel sohbet; listede yoksa rehberden bulunur).
 */
export async function sohbetAc(telefon, kime = '') {
  const p = telefon.page;
  await mesajlarAc(telefon);
  if (!(await p.locator(MSEC.sohbet).isHidden())) {
    // açık bir sohbet var: listeye dön
    await p.click(MSEC.geri);
    await p.waitForSelector(MSEC.sohbet, { state: 'hidden' });
  }
  if (!kime) await p.click(MSEC.satir(''));
  else {
    const satir = p.locator(MSEC.kisiSatiri, { hasText: kime });
    if (await satir.count()) await satir.first().click();
    else {
      // rehber: kişiler birliklere göre katlanmış gruplarda durur (başka birlikler gizli olabilir) → arama kutusuyla bul
      await p.click(MSEC.yeni);
      await p.waitForSelector(MSEC.rehber + '.open');
      await p.fill(MSEC.rehberAra, kime);
      await p
        .locator(MSEC.rehberListe + ' [data-c]:not([data-c=""])', { hasText: kime })
        .first()
        .click();
      await p.waitForSelector(MSEC.rehber, { state: 'hidden' });
    }
  }
  await p.waitForSelector(MSEC.sohbet + ':not([hidden])');
}

/**
 * Mesaj gönderir: sohbeti açar, yazar, gönder düğmesine basar; mesajın sunucuya yazılmasını ve kendi akışında "gönderildi"
 * olarak görünmesini bekler. Yeni sürümde balon gönderimden önce (bekliyor) çıkar; gönderildi tiki bildirim isteği yola
 * çıktıktan sonra gelir: dönünce bildirim de sunucuya ulaşmış ya da yolda olur (v220'deki sıra).
 * @returns {Promise<object>} sunucunun gördüğü istek kaydı (kanal, ek: 'c<kimlik>' …)
 */
export async function mesajGonder(telefon, metin, { kime = '' } = {}) {
  const p = telefon.page,
    S = telefon.sunucu;
  await sohbetAc(telefon, kime);
  const suz = { telefon: telefon.ad, ad: 'konum', islem: 'yaz', ek: /^c[0-9a-z]{10}$/ };
  const once = S.istekSay(suz);
  await p.fill(MSEC.gir, metin);
  await p.click(MSEC.gonder);
  const k = await S.bekle(() => S.istekBul(suz)[once], { zamanAsimi: 30000, aciklama: telefon.ad + ': mesaj sunucuya yazılmadı' });
  dogrula(k.durum === 200, telefon.ad + ': mesaj yazma reddedildi: ' + JSON.stringify(k.yanit));
  await p.locator(MSEC.gonderilmis, { hasText: metin }).first().waitFor({ timeout: 30000 });
  return k;
}

/** Verilen metnin bu telefonda, ilgili sohbette görünmesini bekler (sohbeti açar; uygulama pencere açıkken 5 sn'de bir yoklar). */
export async function mesajBekle(telefon, metin, { kime = '', zamanAsimi = 30000 } = {}) {
  await sohbetAc(telefon, kime);
  const bal = telefon.page.locator(MSEC.balon, { hasText: metin }).first();
  await bal.waitFor({ timeout: zamanAsimi });
  return bal;
}

// ── v220 görünümü: yalnız "v220 ↔ yeni sürüm" karşılıklı sınaması için, dunya.mjs'teki eski mesajlaşma adımlarının birebir
// kopyası (v220'nin sınıf adlarına bağlıdır: .hmS, .bal). dunya.mjs'teki adımlar yukarıdakilerle değiştirilince v220 sınaması
// bunlarla sürer; mesaj.mjs bu yüzden v220 adımlarını dunya.mjs'ten değil buradan alır.
const V220 = {
  pencere: '#ovMsj',
  liste: '#msjSohbetler',
  sohbet: '#msjKonusV',
  akis: '#msjAkis',
  gir: '#msjGir',
  gonder: '#msjGonder',
  geri: '#msjGeri',
  yeni: '#msjYeniB',
  rehber: '#ovYeniS',
  rehberAra: '#ysAra',
  rehberListe: '#ysL'
};
/** v220: Mesajlar penceresini açar (alt çubuk → Mesajlar). */
export async function v220MesajlarAc(telefon) {
  const p = telefon.page;
  if (await p.locator(V220.pencere + '.open').count()) return;
  if (await p.locator('.ov.open').count()) await anaEkran(telefon);
  await p.click(SECICI.altSekme('msj'));
  await p.waitForSelector(V220.pencere + '.open');
}
/** v220: bir sohbeti açar ('' → Konvoy – herkes; aksi halde kişinin adının bir parçası). */
export async function v220SohbetAc(telefon, kime = '') {
  const p = telefon.page;
  await v220MesajlarAc(telefon);
  if (!(await p.locator(V220.sohbet).isHidden())) {
    await p.click(V220.geri);
    await p.waitForSelector(V220.sohbet, { state: 'hidden' });
  }
  if (!kime) await p.click(V220.liste + ' .hmS[data-th=""]');
  else {
    const satir = p.locator(V220.liste + ' .hmS[data-th]:not([data-th=""])', { hasText: kime });
    if (await satir.count()) await satir.first().click();
    else {
      await p.click(V220.yeni);
      await p.waitForSelector(V220.rehber + '.open');
      await p.fill(V220.rehberAra, kime);
      await p
        .locator(V220.rehberListe + ' [data-c]:not([data-c=""])', { hasText: kime })
        .first()
        .click();
      await p.waitForSelector(V220.rehber, { state: 'hidden' });
    }
  }
  await p.waitForSelector(V220.sohbet + ':not([hidden])');
}
/** v220: mesaj gönderir; sunucuya yazılmasını ve kendi akışında görünmesini bekler. */
export async function v220MesajGonder(telefon, metin, { kime = '' } = {}) {
  const p = telefon.page,
    S = telefon.sunucu;
  await v220SohbetAc(telefon, kime);
  const suz = { telefon: telefon.ad, ad: 'konum', islem: 'yaz', ek: /^c[0-9a-z]{10}$/ };
  const once = S.istekSay(suz);
  await p.fill(V220.gir, metin);
  await p.click(V220.gonder);
  const k = await S.bekle(() => S.istekBul(suz)[once], { aciklama: telefon.ad + ': mesaj sunucuya yazılmadı' });
  dogrula(k.durum === 200, telefon.ad + ': mesaj yazma reddedildi: ' + JSON.stringify(k.yanit));
  await p
    .locator(V220.akis + ' .bal.ben', { hasText: metin })
    .first()
    .waitFor();
  return k;
}
/** v220: verilen metnin ilgili sohbette görünmesini bekler. */
export async function v220MesajBekle(telefon, metin, { kime = '', zamanAsimi = 20000 } = {}) {
  await v220SohbetAc(telefon, kime);
  const bal = telefon.page.locator(V220.akis + ' .bal', { hasText: metin }).first();
  await bal.waitFor({ timeout: zamanAsimi });
  return bal;
}
