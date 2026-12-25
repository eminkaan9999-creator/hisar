/*
 * Bir kişiyi kareden kareye izleyen model. Sayfada (sayfa.js) ve işçide (isci.js) aynı sınıf çalışır.
 *
 * Neden aynı kareye yeniden bakılır: poz modeli kişiyi bir önceki karede bulduğu yerde ve yönde arar. Hızlı harekette o yer eskimiştir, eklemler geriden gelir. Saniyede 15 karede,
 * dakikada 65 mekik çeken gerçek kişide dik gövde ortanca 32° eksik ölçüldü (aynı karelerde baştan aramaya göre). İkinci bakışta arama yeri günceldir: fark 8°, üçüncüde 4°. Duran
 * kişide ilk bakış yeter. Model kişiyi bir karede kaybederse ikinci bakışta baştan arar; tekrar yarıda kalmaz.
 *
 * Saf mantık: model dışarıdan verilir. Sayfada ve işçide self.SayimIzleyici, Node'da module.exports (testler: testler/izleyici.cjs).
 */
(function (kok, api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else kok.SayimIzleyici = api;
})(typeof self !== 'undefined' ? self : this, (function () {
  'use strict';
  const ESIK = Object.freeze({
    oynama: 0.07,  // iki bakış arasında eklemler bundan az oynadıysa (gövde boyu) ölçü oturmuştur
    gor: 0.5,      // bundan az görünen eklemin yeri zaten oynaktır, karşılaştırılmaz
    adim: 100,     // modelin saati her bakışta bu kadar ilerler (ms)
  });
  const EKLEM = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

  /** İki ölçü arasında eklemler ne kadar oynadı (gövde boyu)? En çok oynayan iki eklem (seçilemeyen el, ayak) sayılmaz. en: görüntünün en/boy oranı. */
  function oynama(a, b, en) {
    const uz = (p, q) => Math.hypot((p.x - q.x) * en, p.y - q.y), orta = (i, j) => ({ x: (b[i].x + b[j].x) / 2, y: (b[i].y + b[j].y) / 2 });
    const boy = Math.max(uz(orta(11, 12), orta(23, 24)), 1.5 * uz(b[11], b[12]), 1e-3); // karşıdan bakışta gövde kısa, omuzlar geniş görünür
    const l = EKLEM.filter((i) => Math.min(a[i].visibility ?? 1, b[i].visibility ?? 1) >= ESIK.gor).map((i) => uz(a[i], b[i])).sort((x, y) => y - x);
    return (l[Math.min(2, l.length - 1)] ?? 0) / boy;
  }

  class Izleyici {
    /** model: MediaPipe PoseLandmarker, 'VIDEO' kipinde, tek kişi. */
    constructor(model) { this.model = model; this.saat = 0; this.son = null; }
    /**
     * resim: kişinin bölmesi; bak: bu kareye en çok kaç kez bakılsın. Döner: kişinin noktaları ya da null.
     * Modelin saati kare hızı değil bakış sayısıdır: süzgeci hızlı ve yavaş cihazda aynı davranır, yeni video baştan başlayınca saat geri gitmez.
     */
    kare(resim, bak = 1) {
      const en = (resim.videoWidth || resim.width) / (resim.videoHeight || resim.height); let once = this.son, lm = null;
      for (let i = 0; i < bak; i++) {
        lm = this.model.detectForVideo(resim, this.saat += ESIK.adim)?.landmarks?.[0] || null;
        if (!lm) { if (!once) break; once = null; continue; } // kaybetti: ikinci bakışta kişiyi baştan arar
        if (!once || oynama(lm, once, en) < ESIK.oynama) break; // baştan bulundu ya da ölçü oturdu
        once = lm;
      }
      return (this.son = lm);
    }
    close() { this.model.close(); }
  }

  return { ESIK, oynama, Izleyici };
})());
