/*
 * Sayım çekirdeği (şınav, mekik, barfiks).
 *
 * Saf mantık: DOM yok, ağ yok, saat yok (zaman çağırandan gelir). Tarayıcıda window.SayimCekirdek,
 * Node'da module.exports (birim testleri: testler/cekirdek.cjs, sentetik poz dizileriyle).
 *
 * Girdi: MediaPipe Pose Landmarker'ın 33 noktası ({x, y} 0..1 görüntü oranı, visibility 0..1) ya da kişi yoksa null.
 *
 * Kameranın yeri: ölçüler bakış yönünden bağımsızdır. Gövde boyu, önden bakışta kısaldığı için omuz genişliğinden de bulunur; omuzun
 * inişi görüntüdeki yerinden değil BİLEĞE göre yüksekliğinden ölçülür (kamera oynasa, eller kaysa da değişmez); önden bakışta iki kol,
 * yandan bakışta yakın kol okunur.
 *
 * Durum makinesi (histerezisli; tekrar başlangıç konumuna DÖNÜŞTE değerlendirilir, böylece yarım tekrar ayrılır):
 *   Şınav: bekle --(gövde yatay, eller omzun altında, kollar düz: 0,25 sn; kolları kamerada 150°'nin altında görünen kişide 0,7–1,4 sn
 *          kıpırtısız; hiç durmadan inen kişide gördüğümüz en yüksek konum)--> ust --(omuz %18 alçaldı)--> iniyor
 *          --(üst konuma dönüş, ya da kollar yeniden düz ve kişi durmuş/yeniden inmiş)--> değerlendir: omuz, üst konumdaki
 *          yüksekliğinin en az %45'i kadar indiyse ve kollar büküldüyse SAYILIR; değilse "yarım" (sayılmaz) --> ust.
 *          Kişisel üst açı: gerçek insanların onda birinde kamera, kollar düzken dirseği 150°'nin altında görüyor; dönüşte aranan açı
 *          kişinin kendi üst açısının 12° altıdır (en çok 140°).
 *   Mekik: bekle --(sırtüstü, dizler bükülü, en az 0,25 sn)--> alt --(gövde yatıktan 22° kalktı)--> kalkiyor
 *          --(gövde 14°'nin altına indi ya da yer çizgisine değip durdu)--> değerlendir: kalkış >= 52° ve gövde dikleştiyse, ya da omuzun
 *          yatarkenki kalçaya uzaklığından bulunan açı >= 66° ise SAYILIR; değilse "yarım" --> alt. Dizlerine kapanan (dikeyi aşan) kişi
 *          geri yatmış sanılmaz. Yukarıda dinlenen kişinin tekrarı 20 sn'ye kadar geçerlidir; ayağa kalkarsa bırakılır.
 *   Barfiks: bekle --(kollar düz asılı, eller başın üstünde, en az 0,25 sn)--> alt --(ağız bara kol boyunun %15'i yaklaştı)--> cekiyor
 *          --(asılı konuma dönüş)--> değerlendir: ağız bar hizasına geldiyse SAYILIR, değilse "yarım" --> alt.
 *   Dönüş (şınavda yukarıda, barfikste aşağıda): kalan yol ve dirsek açısı aynı şeyi ölçer; kamera birini kötü gösterirse öbürü yeter (_dondu).
 *   Eksik dönüş: başlangıca dönmeden yeniden inilirse (mekikte yere yatmadan yeniden kalkılırsa) o tekrar "acilmadi" olur ve sayılmaz; iki
 *          yarım hareket tek tekrar gibi birleşmez. Dönüşe çok az kaldıysa (kolun son %13'ü, mekikte 22°) sayılır ve hakeme işaretlenir.
 *   Sınırda: eşiği az farkla geçen tekrar sayılır ama işaretlenir; hakem tekrarı izleyip karar verir. Karar ekranda yazan (yuvarlanmış)
 *          ölçüyle verilir. İzleme tekrar sırasında birkaç kez sıçradıysa tekrar yine işaretlenir; karelerin dörtte birinde sıçradıysa
 *          sayılmaz (model kişiyi kaybetmiştir).
 *   Bitmedi: süre dolduğunda asıl hareketi yapılmış ama başlangıç konumuna dönülmemiş son tekrar sayılmaz, hakeme bırakılır.
 *   Titreme: ölçüler üstel ortalamayla yumuşatılır; başlama ve dönüş eşikleri arasında boşluk vardır; 0,35 sn'den kısa "tekrar" sayılmaz.
 *   Kişi kaybı: 0,5 sn'ye kadar kısa kopmalar yok sayılır (durum korunur). Daha uzun kayıpta yarım kalan tekrar İPTAL edilir
 *          (sayılmaz) ve başlangıç konumu yeniden aranır (bekle).
 *   Duruş (yanlış pozitife karşı): şınavda gövde görüntüde yataya yakın (≤ 45°; tekrar boyunca ≤ 55°) olmalı, ayaklar ellerin çok altında
 *          olmamalı, omuz ellerin çok altına inmemeli; mekikte başlangıçta gövde yatık, dizler bükülü olmalı.
 *   Kusur: sayılan şınavda kalça uzun süre düşük/yüksekse, sayılan mekikte sırt yere değmediyse olayda "kusur" yazılır.
 *          SAYIYI DEĞİŞTİRMEZ; yalnız uyarıdır.
 *   Süre: 6 sn'den uzun süren şınav ve barfiks tekrarı sayılmaz (yavaş bekleme ya da başka bir hareket); başlangıç yeniden aranır.
 *
 * Karede başkaları varsa (mekikte ayakları tutan yardımcı, yanda duran hakem) kimin sayılacağını KisiSec seçer, modeli onda Takip tutar.
 *
 * Eşiklerin dayanağı (Aralık 2026): herkese açık alıştırma videolarındaki gerçek kişiler uygulamanın kendi modeliyle işlendi, tekrarlar
 * kare kare elle sayıldı. Videolar ve kişi ölçüleri bu klasörde
 * DEĞİLDİR. Her yön, yarım tekrarlar, hızlı tekrarlar ve kalabalık ayrıca üç
 * boyutlu sentetik modelle sınanır (testler/poz3b.cjs). Kamuflajlı kıyafetle, çok uzun setlerde ve kullanılacak kamerayla
 * ölçülmedi; sayfadaki "Elle sayılan / Karşılaştır" bunun içindir.
 */
(function (kok, fabrika) {
  const api = fabrika();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else kok.SayimCekirdek = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ESIK = Object.freeze({
    gorunurluk: 0.5,       // seçilen taraftaki gerekli noktaların ortalama görünürlüğü
    yumusatma: 0.6,        // üstel ortalamada yeni değerin ağırlığı (saniyede 15 karede; başka hızlara zamana göre çevrilir)
    tarafFark: 0.15,       // öteki taraf bu kadar daha görünür olmadıkça izlenen taraf değişmez
    kurulum: 0.25,         // başlangıç konumunda kesintisiz kalma (sn)
    oturma: 1.25,          // o sürede gövde boyunun en çoğu / en azı; bundan çok oynuyorsa model kişiyi daha oturtamamıştır (bkz. _oturdu)
    enKisaTekrar: 0.35,    // bundan kısa "tekrar" titreme sayılır (sn)
    kayipTolerans: 0.5,    // bu süreye kadar kişi kaybı yok sayılır (sn)
    ipucuSuresi: 2.5,      // ipucunun ekranda kalma süresi (sn)
    enUzunTekrar: 6,       // bundan uzun süren tekrar sayılmaz (sn)
    durusTolerans: 1.0,    // başlangıç konumunda duruş bu süreden uzun bozulursa başlangıç bırakılır (sn)
    sicrama: 0.3,          // gövde bir karede (1/15 sn) kendi boyunun bu kadarı yer değiştirirse izleme sıçramıştır
    sicramaHiz: 4.5,       // aynı sınır, düşük kare hızında (gövde boyu / sn)
    donme: 60, donmeHiz: 600, // gövdenin yönü bir karede en çok bu kadar değişir (derece); daha uzun arada saniyede bu kadar (bkz. _yanilma)
    sicramaMekik: 2,       // mekikte omuz hızlı bir yay çizer, katlanan kişide model kalçayı kaydırır: sınır bu kadar katıdır
    sicramaSinir: 3,       // bir tekrarda bu kadar sıçrama: sayılır, hakem baksın
    sicramaIptal: 5,       // bu kadarında, tekrarın karelerinin en az dörtte biriyse, o tekrar sayılmaz
    sicramaOran: 0.25,
    dikSure: 0.3, // gövdenin dikleştiği en az bu kadar sürerse ayağa kalkmaktır
    kopya: Object.freeze({ sure: 0.5, toplam: 1.5, ara: 0.2, kayma: 0.4, yerles: 0.6, uzak: 0.5 }), // izleme şaşınca ikiye bölünen tekrar: ikinci parça ilkine bitişik ve kişinin tekrar süresinin yarısından kısa (ya da ikisi birden bir buçuk tekrardan kısa sürmüş); el bu kadar (gövde boyu) sıçramış. yerles sn aynı yerde duran el oraya konmuştur
    azFark: Object.freeze({ sinav: 0.05, mekik: 6, barfiks: 0.07, donus: 0.05, yatis: 6 }), // eşiği bu kadar az farkla kaçıran tekrar sayılmaz, hakeme "az farkla" diye ayrı gösterilir
    geri: Object.freeze({ tam: 0.06, aciPay: 25, duz: 0.13, duzAci: 145, sinir: 0.13, sinirPay: 15 }), // başlangıca dönüş (bkz. _dondu)
    omuzGovde: 1.4,        // gövde boyu / omuz genişliği (önden bakışta gövde kısalır; ölçü omuzdan alınır)
    omuzAsili: 2,          // aynı oran, bara asılı kişide (gövde uzar, omuzlar daralır); yalnız kameranın yönü için
    sinav: Object.freeze({ ust: 150, ustEn: 112, ustSure: 0.7, ustUzun: 1.4, ustOyna: 7, ustHizli: 140, bilekAlt: 0.62, bilekAltOnden: 0.5, ayakAlt: 0.5, ayakAltOnden: 1.3, kalcaDuz: 110, donusAci: 140, donusEn: 100, donusPay: 12, basla: 0.18, donus: 0.10, inisTam: 0.45, inisKesin: 0.5, elAcik: 1.6, katEn: 1.25, inisEnCok: 1.3, dirsekEn: 120, dirsekOran: 0.53, dirsekSapma: 0.16, dirsekYeri: 0.38, kolKisa: 0.8, kolKisaCapraz: 0.62, uyarla: 0.08, govdeEgim: 45, govdeEgimTekrar: 55, acilma: 0.25, yenidenInis: 0.15, onarBoy: 0.88, onarSure: 0.3, gorusBoy: 0.2, gorusYon: 0.3 }),
    mekik: Object.freeze({ alt: 100, yatik: 45, dizEn: 150, duzYatik: 20, duzAyak: 0.9, duzSure: 0.5, dizYukari: 0.3, ayakYerde: 0.6, ustten: 1.1, ayaktaKalca: 0.9, yerde: 12, basla: 22, donus: 14, donusSinir: 22, sayilir: 52, tepeEn: 55, kalkisTam: 66, kesin: 60, tepeKesin: 70, yanEn: 0.5, dikOran: 0.35, kapanma: 30, acilma: 25, yenidenKalkis: 12, enUzun: 20 }),
    barfiks: Object.freeze({ aski: 150, donusAci: 140, basla: 0.15, donus: 0.12, ustu: 0.02, kesin: -0.12, dirsekEn: 80, kolKisa: 0.6, genis: 2.4, genisEn: 100, asili: 0.3, acilma: 0.25, yeniden: 0.15, pay: 0.78, payYon: 0.6, payEn: 0.35 }),
    // birden çok kişi (bkz. KisiSec): aynı kişi sayılma uzaklığı; gövdeleri üst üste sayılma; yatık gövde; en az boy oranı; kaç kez ve kaç kez birlikte görülünce kesinleşir; görünmeyeni ve
    // kesinleşmiş kişiyi unutma, seçilen bu kadar görünmeyince karışmama, sayımda ondan vazgeçme, konumunu bırakandan ve hiç kıpırdamayandan vazgeçme süresi (sn); duruşu daha sürekli olana geçme farkı; gidiş gelişin
    // süresi (sn), sabit noktanın oynaması (gövde boyu) ve hareketin iki ucu
    kisi: Object.freeze({ yakin: 0.45, ayni: 0.8, yatik: 0.75, enKucuk: 0.3, kesin: 3, birlikte: 2, omur: 4, unutma: 12, yitik: 3, kilit: 10, birakma: 2, durgun: 4, guvenFark: 0.35, gidisGelis: 3, oynamaz: Object.freeze({ sinav: 0.35, mekik: 1, barfiks: 0.25 }), uclar: Object.freeze({ sinav: [0.65, 0.85], mekik: [0.4, 0.75], barfiks: [0.4, 0.85] }) }),
    takip: Object.freeze({ arama: 0.6, belirsiz: 0.25, supheli: 0.15, yenile: 2, emin: 1, unutma: 10, yuk: 4, video: 0.34, enDar: 0.25, oyna: 0.06 }), // aramaların arası, sn; bölgenin en az eni ve yok sayılan oynaması (bkz. Takip)
    // duruş taraması (bkz. Durus): bacak noktalarının en az görünürlüğü; yandan ya da çaprazdan bakış; üstteyken dizin açısı (dizüstü şınav: hafif bükülmede bacağın uzun, belirgin bükülmede yeterince
    // görünmesi ve kalçanın omuz–ayak doğrusunun altında kalması gerekir), kalçanın omuz–ayak doğrusundan sapması;
    // mekikte düz diz, ayağın kalkması, elin başa uzaklığı; barfikste gövdenin salınımı, asılıyken uyluk boyu ve çekerken kısalması
    durus: Object.freeze({ gor: 0.6, gorBacak: 0.8, yandan: 0.85, dizAz: 150, dizBelirgin: 100, dizHep: 30, dizKalca: 0.05, dizKalcaOnden: 0.12, bacakUzun: Object.freeze([0.65, 0.6]), bacakAz: 0.45, kalca: 0.1, kalcaOnden: 0.2, kalcaCok: 1, dizDuz: 150, ayak: 0.25, el: 0.8, salinim: 0.46, uylukAsili: 0.45, uyluk: 0.7,
      // başın gövde doğrultusundan sapması (derece; + göğüs yönüne): gerçek şınavlarda yandan 12–54 arası; bunun dışı hatadır. Ellerin aralığı / omuz eklemlerinin aralığı [dar, geniş]: gerçek şınavlarda 1,2–2,1, barfikste 1,3–2,4
      bas: Object.freeze([0, 62]), aralik: Object.freeze({ sinav: Object.freeze([0.9, 2.2]), barfiks: Object.freeze([0.9, 2.6]) }) }),
    // kameranın yeri (bkz. bakis, gorus; derece): yandan ve çaprazdan sayılan açı; kalça ile dizin, baştan ayrılan elin, sallanmanın görüldüğü en büyük açı; şınavda çok yukarıdan bakış; sayımın
    // şaştığı yerler: ayak ucunda yukarıdan [açı, ondan az ve çok açıda eğim], şınavda karşıdan ve çok yukarıdan [açı, eğim] (gerçek kayıtlarda dörtte biri), barfikste alttan [çaprazda, yanda]
    // başın görüldüğü en büyük, ellerin aralığının görüldüğü en küçük açı (yandan bakışta iki el üst üste düşer)
    bakis: Object.freeze({ yandan: 25, capraz: 60, bacak: 40, el: 28, salinim: 35, yuksek: 23, bas: 40, aralik: 28, ayakUcu: Object.freeze([45, 28, 16]), karsiYuksek: Object.freeze([60, 38]), alttan: Object.freeze([15, 22]) }),
    isik: Object.freeze({ dusuk: 45, cokDusuk: 25 }),
  });

  // MediaPipe Pose (BlazePose) nokta sıraları.
  const N = { omuzL: 11, omuzR: 12, dirsekL: 13, dirsekR: 14, bilekL: 15, bilekR: 16, kalcaL: 23, kalcaR: 24, dizL: 25, dizR: 26, ayakL: 27, ayakR: 28, burun: 0, agizL: 9, agizR: 10 };
  const GEREKLI = { sinav: ['omuz', 'dirsek', 'bilek', 'kalca'], mekik: ['omuz', 'kalca', 'diz'], barfiks: ['omuz', 'dirsek', 'bilek'] };
  const BIRIM = { sinav: 'şınav', mekik: 'mekik', barfiks: 'barfiks' };
  const IPUCU = {
    sinavBasla: 'Şınav duruşuna geçin: kollar düz, gövde düz.',
    mekikBasla: 'Sırtüstü uzanın, dizlerinizi bükün.',
    barfiksBasla: 'Bara asılın, kollarınızı düz tutun.',
    sinavYarim: 'Tam inmedi, sayılmadı',
    mekikYarim: 'Tam kalkmadı, sayılmadı',
    barfiksYarim: 'Çene barı geçmedi, sayılmadı',
    sinavAcilmadi: 'Kollar tam açılmadı, sayılmadı',
    mekikAcilmadi: 'Yere tam yatılmadı, sayılmadı',
    barfiksAcilmadi: 'Kollar tam açılmadı, sayılmadı',
    sinavDurus: 'Gövde yatay değil, sayılmadı',
    mekikDurus: 'Sırtüstü yatık değil, sayılmadı',
    barfiksDurus: 'Barda asılı değil',
    kameraYuksek: 'Kamera yüksekte, alçaltın ya da kişinin yanına alın',
    uzun: 'Tekrar çok uzun sürdü, sayılmadı',
    iptal: 'Kişi görünmedi, o tekrar sayılmadı',
    izlenemedi: 'Görüntü karıştı, o tekrar sayılmadı',
    kisiYok: 'Kişi görünmüyor. Bütün vücut görüntüye girsin.',
    kisiKismi: 'Vücut tam görünmüyor. Telefonu biraz uzaklaştırın.',
  };

  /** Duruş hataları: sayılan tekrara yazılır, sayıyı değiştirmez, hakem görür. ad: listede, ipucu: ekranda, soyle: sesli. */
  const KUSUR = Object.freeze(Object.fromEntries([
    ['kalca-dusuk', 'Kalça düşüktü', 'Kalça düşük, gövdeyi düz tutun', 'Kalçayı kaldır'],
    ['kalca-yuksek', 'Kalça yüksekti', 'Kalça yüksek, gövdeyi düz tutun', 'Kalçayı indir'],
    ['diz-yerde', 'Dizler yerdeydi', 'Dizler yerde, dizleri kaldırın', 'Dizleri kaldır'],
    ['bas-dusuk', 'Baş öne düşüktü', 'Baş öne düşüyor, sırtla aynı doğrultuda tutun', 'Başını kaldır'],
    ['bas-yuksek', 'Baş geriye kalkıktı', 'Baş çok kalkık, sırtla aynı doğrultuda tutun', 'Başını indir'],
    ['sirt-kalkik', 'Sırt yere değmedi', 'Sırt yere değmiyor, tam yatın', 'Sırtını yere değdir'],
    ['ayak-kalkik', 'Ayaklar yerden kalktı', 'Ayaklar yerden kalkıyor', 'Ayaklar yerde kalsın'],
    ['el-ayrildi', 'Eller başta değildi', 'Eller başın yanında kalsın', 'Eller başta kalsın'],
    ['diz-duz', 'Dizler düzdü', 'Dizler düz, dizleri bükün', 'Dizleri bük'],
    ['sallanma', 'Gövde sallandı', 'Gövde sallanıyor', 'Sallanma'],
    ['bacak-cekme', 'Bacaktan hız alındı', 'Bacaklardan hız almayın', 'Bacaktan hız alma'],
  ].map(([k, ad, ipucu, soyle]) => [k, Object.freeze({ ad, ipucu, soyle })])));

  /** Bütün sette aynı kalan hata: ellerin aralığı. Tekrar tekrar işaretlenmez; sonuçta bir kez yazılır, sette en çok iki kez söylenir (bkz. Sayac.kurulus). */
  const KURULUS = Object.freeze({
    'el-genis': Object.freeze({ ad: 'Eller çok açık', ipucu: 'Eller çok açık, omuz genişliğinde tutun', soyle: 'Elleri daralt' }),
    'el-dar': Object.freeze({ ad: 'Eller çok yakın', ipucu: 'Eller çok yakın, omuz genişliğinde tutun', soyle: 'Elleri aç' }),
  });

  /** Sayılmayan tekrarda söylenen kısa söz. */
  const SOYLE = Object.freeze({
    sinav: { yarim: 'Tam in', acilmadi: 'Kolları tam aç', durus: 'Gövdeyi düzelt', iptal: 'Kadrajda kal' },
    mekik: { yarim: 'Tam kalk', acilmadi: 'Tam yat', durus: 'Sırtüstü yat', iptal: 'Kadrajda kal' },
    barfiks: { yarim: 'Çeneni barı geçir', acilmadi: 'Kolları tam aç', iptal: 'Kadrajda kal' },
  });

  /** a→b doğrusunun yataydan sapması (derece, 0..90). */
  function egim(a, b, en = 1) {
    if (!a || !b) return NaN;
    return Math.atan2(Math.abs(a.y - b.y), Math.abs(a.x - b.x) * en) * 180 / Math.PI;
  }

  /** b köşesindeki açı (derece). en: görüntü en/boy oranı (normalize koordinatları piksele çevirir). */
  function aci(a, b, c, en = 1) {
    if (!a || !b || !c) return NaN;
    const v1x = (a.x - b.x) * en, v1y = a.y - b.y, v2x = (c.x - b.x) * en, v2y = c.y - b.y;
    const d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
    if (!d) return NaN;
    return Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d))) * 180 / Math.PI;
  }

  /** Kalçanın omuz–ayak bileği doğrusundan düşey sapması / doğru boyu. + : kalça düşük (sarkık), − : yüksek. enAz: doğru bundan kısa görünüyorsa (tam karşıdan bakış) ölçülmez. */
  function kalcaSapma(om, ka, ay, en = 1, enAz = 0) {
    if (!om || !ka || !ay || (ay.visibility ?? 1) < ESIK.gorunurluk) return NaN;
    const dx = (ay.x - om.x) * en, boy = Math.hypot(dx, ay.y - om.y);
    if (!boy || boy < enAz || Math.abs(dx) < boy * 0.5) return NaN;
    const k = (ka.x - om.x) * en / dx;
    return k <= 0 || k >= 1 ? NaN : (ka.y - (om.y + (ay.y - om.y) * k)) / boy;
  }

  /** Kameraya dönük (gerekli noktaları daha görünür) taraf; önceki taraf belirgin fark olmadıkça korunur. */
  function taraf(lm, adlar, onceki = null) {
    const g = (s) => adlar.reduce((t, a) => { const p = lm[N[a + s]]; return t + (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? (p.visibility ?? 1) : 0); }, 0) / adlar.length;
    const L = g('L'), R = g('R');
    if (onceki === 'L' && L >= ESIK.gorunurluk && R - L < ESIK.tarafFark) return { s: 'L', g: L };
    if (onceki === 'R' && R >= ESIK.gorunurluk && L - R < ESIK.tarafFark) return { s: 'R', g: R };
    return L >= R ? { s: 'L', g: L } : { s: 'R', g: R };
  }

  /** Görüntü parlaklığı: RGBA piksel dizisinin ortalama ışıklılığı (0..255) ve düzeyi. Yalnız cihazda hesaplanır. */
  function parlaklik(veri) {
    let t = 0, n = 0;
    for (let i = 0; i + 2 < veri.length; i += 4) { t += 0.2126 * veri[i] + 0.7152 * veri[i + 1] + 0.0722 * veri[i + 2]; n++; }
    const ort = n ? t / n : 0;
    return { ortalama: Math.round(ort), duzey: ort < ESIK.isik.cokDusuk ? 'cok-dusuk' : ort < ESIK.isik.dusuk ? 'dusuk' : 'iyi' };
  }

  const kirp = (v) => Math.max(0, Math.min(1, v));
  const yuvarla = (v, k = 2) => (Number.isFinite(v) ? Number(v.toFixed(k)) : null);

  const KOL = { L: [11, 13, 15], R: [12, 14, 16] };
  const gz = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? (p.visibility ?? 1) : 0);
  const derece = (sinus) => Math.asin(Math.max(-1, Math.min(1, sinus))) * 180 / Math.PI;

  /**
   * Gövde ölçüsü, kameranın baktığı yönden bağımsız. Önden ya da çaprazdan bakınca omuz–kalça uzaklığı kısalır; gövde boyu o zaman
   * omuz genişliğinden bulunur. dik: gövdenin görüntüdeki dikliği (ayakta 1, yatıkta 0'a yakın, baş kameraya dönükse eksi). yon: 0 yandan, 1 önden ya da arkadan.
   */
  function govdeOlcu(lm, en = 1) {
    const orta = (i, j) => { let a = gz(lm[i]), b = gz(lm[j]); if (a >= 0.5 && b < 0.3) b = 0; else if (b >= 0.5 && a < 0.3) a = 0; const t = a + b; // arkada kalan ve görünmeyen taraf ortalamayı bozmasın
      return t > 0 ? { x: ((a && lm[i].x * a) + (b && lm[j].x * b)) / t, y: ((a && lm[i].y * a) + (b && lm[j].y * b)) / t, v: Math.max(a, b) } : null; };
    const om = orta(11, 12), ka = orta(23, 24); if (!om || !ka) return null;
    const omuz = Math.min(gz(lm[11]), gz(lm[12])) >= 0.3 ? Math.hypot((lm[11].x - lm[12].x) * en, lm[11].y - lm[12].y) : 0, uzun = Math.hypot((om.x - ka.x) * en, om.y - ka.y);
    const boy = Math.max(uzun, omuz * ESIK.omuzGovde);
    return boy > 0 ? { om, ka, diz: orta(25, 26), ayak: orta(27, 28), boy, dik: Math.max(-1, Math.min(1, (ka.y - om.y) / boy)), yon: omuz * ESIK.omuzGovde / boy, omuz } : null;
  }

  /**
   * Duruş taraması: her tekrarda eklemlerin hareketi doğru yapıp yapmadığı. Sayımdan bağımsızdır, sayıyı değiştirmez. Ölçüler gövde boyuna oranlıdır; tek kareye değil
   * tekrarın ortancasına bakılır. Doğru parça her yönden doğru göründüğü için diz ve kalça ölçüsü çaprazdan da geçerlidir; tam karşıdan bakışta görünmeyen hata aranmaz.
   * Eşikler gerçek kişilerin kayıtlarından seçildi: doğru yapanlarda diz açısı 157–179°, kalça sapması ±0,06, ayak oynaması 0,14, el–baş uzaklığı 0,45, salınım 0,27.
   */
  class Durus {
    constructor(tur, en) { this.tur = tur; this.en = en; this.k = []; this.gorulmeyen = []; this.aralik = NaN; }
    kare(lm, G, il) {
      const en = this.en, o = { il, yon: G.yon, boy: G.boy, dik: G.dik, bakis: il < 0.35 ? bakis(lm, this.tur, en) : null }, var_ = (...l) => Math.min(...l.map((i) => gz(lm[i]))) >= ESIK.gorunurluk, uz = (a, b) => Math.hypot((a.x - b.x) * en, a.y - b.y);
      const bacak = [[23, 25, 27], [24, 26, 28]].filter((l) => l.every((i) => gz(lm[i]) >= ESIK.durus.gor) && lm[l[2]].x > 0.02 && lm[l[2]].x < 0.98 && lm[l[2]].y < 0.98), ob = (f) => bacak.reduce((t, l) => t + f(...l.map((i) => lm[i])), 0) / bacak.length;
      if (bacak.length) { o.diz = ob((a, b, c) => aci(a, b, c, en)); o.uy = ob((a, b) => uz(a, b)) / G.boy; o.bl = ob((_, b, c) => uz(b, c)) / G.boy; } // dizin açısı; uyluğun ve baldırın görünen boyu
      const el = [15, 16].filter((i) => var_(i)); if (this.tur !== 'mekik' && il < 0.35 && var_(11, 12, 15, 16)) o.aralik = uz(lm[15], lm[16]) / uz(lm[11], lm[12]);
      if (this.tur === 'sinav' && var_(0)) { const gx = (G.om.x - G.ka.x) * en, gy = G.om.y - G.ka.y, bx = (lm[0].x - G.om.x) * en, by = lm[0].y - G.om.y; o.bas = Math.atan2(gx * by - gy * bx, gx * bx + gy * by) * 180 / Math.PI * (gx < 0 ? -1 : 1); }
      if (this.tur === 'sinav') { o.kalca = kalcaSapma(G.om, G.ka, G.ayak && { x: G.ayak.x, y: G.ayak.y, visibility: G.ayak.v }, en, 0.6 * G.boy); } else if (this.tur === 'mekik') {
        if (G.ayak && G.ayak.v >= ESIK.gorunurluk) o.ayak = G.ayak.y - G.ka.y; if (el.length && gz(lm[0]) >= 0.3) o.el = Math.min(...el.map((i) => uz(lm[i], lm[0]))) / G.boy;
      } else { o.salin = [15, 16].map((i) => (var_(i) ? (G.ka.x - lm[i].x) * en : NaN)); if (G.diz && G.diz.v >= ESIK.durus.gorBacak) o.uyluk = G.diz.y - G.ka.y; }
      this.k.push(o); if (this.k.length > 600) this.k.shift();
    }
    /** Biten tekrarın hataları: [{ ad, olcu, deger }]; yeni tekrar için sıfırlanır. */
    tekrar() {
      const K = this.k, E = ESIK.durus, l = []; this.k = K.slice(-2); // bir sonraki tekrarın başlangıç konumu
      const ort = (f, a, b) => { const s = K.filter((o) => o.il >= a && o.il <= b).map(f).filter(Number.isFinite).sort((x, y) => x - y); return s.length > 1 ? s[s.length >> 1] : NaN; }, yon = ort((o) => o.yon, 0, 1), boy = ort((o) => o.boy, 0, 0.35), ekle = (ad, deger) => l.push({ ad, deger: yuvarla(deger, 2) });
      // gorulmeyen: bu tekrarda taranamayanlar, yani kameranın yerinden görülmeyenler ve eklemi görüntüde olmayanlar (sonuçta yazılır; "hata yok" ile "bakılamadı" karışmasın)
      const bk = bakisOrtanca(K.map((o) => o.bakis)), bas = bk && bk.aci <= ESIK.bakis.bas ? ort((o) => o.bas, 0, 1) : NaN; this.gorulmeyen = bk ? gorus(bk, this.tur).gorulmeyen : []; this.aralik = bk && bk.aci >= ESIK.bakis.aralik ? ort((o) => o.aralik, 0, 0.35) : NaN;
      if (this.tur === 'sinav') {
        // Dizler yerdeyken kalça omuz–ayak doğrusunun altında görünür (her yönden). Bacak kısa göründükçe (çaprazdan bakış, uzaktaki küçük kişi) dizin açısı güvenilmez olur: o zaman ancak belirgin bükülme sayılır.
        const yanda = yon <= E.yandan, ust = (f) => ort(f, 0, 0.35), diz = ust((o) => o.diz), hep = ort((o) => o.diz, 0, 1), uy = ust((o) => o.uy), bl = ust((o) => o.bl), kalca = ort((o) => o.kalca, 0, 1);
        const hafif = yanda && diz < E.dizAz && hep < E.dizAz + 5 && uy >= E.bacakUzun[0] && bl >= E.bacakUzun[1], belirgin = diz < E.dizBelirgin && hep < E.dizBelirgin + E.dizHep && (yanda ? Math.min(uy, bl) >= E.bacakAz && kalca >= 2 * E.dizKalca : true);
        if ((hafif || belirgin) && kalca >= (yanda ? E.dizKalca : E.dizKalcaOnden)) ekle('diz-yerde', diz);
        else if (diz >= E.dizAz && Math.abs(kalca) >= (yanda ? E.kalca : E.kalcaOnden) && Math.abs(kalca) <= E.kalcaCok) ekle(kalca > 0 ? 'kalca-dusuk' : 'kalca-yuksek', kalca); // dizler düz görünüyorsa; bacakları seçilmeyen kişide aranmaz
        if (!l.length && (bas > E.bas[1] || bas < E.bas[0])) ekle(bas > E.bas[1] ? 'bas-dusuk' : 'bas-yuksek', bas); // kalça bozuksa gövdenin doğrultusu da bozuktur, baş ona göre ölçülemez
      } else if (this.tur === 'mekik') {
        const diz = ort((o) => o.diz, 0, 1), ayak = (ort((o) => o.ayak, 0, 0.3) - ort((o) => o.ayak, 0.6, 1)) / boy, el = ort((o) => o.el, 0.4, 1);
        if (yon <= E.yandan && diz > E.dizDuz) ekle('diz-duz', diz); if (ayak >= E.ayak) ekle('ayak-kalkik', ayak); if (el >= E.el) ekle('el-ayrildi', el);
      } else {
        // Kalçanın ellere göre yatay gidiş gelişi. Bir el ara sıra seçilemezse orta nokta yana kayar, sallanma sanılır: ya hep iki elin ortası ya hep tek el ölçülür.
        const dizi = (f) => K.map((o) => f(...o.salin)).filter(Number.isFinite), s = [dizi((a, b) => (a + b) / 2), dizi((a) => a), dizi((_, b) => b)].find((q) => q.length > 5 && q.length >= 0.5 * K.length)?.sort((x, y) => x - y), sal = s ? (s[Math.floor(0.92 * (s.length - 1))] - s[Math.ceil(0.08 * (s.length - 1))]) / boy : 0, u0 = ort((o) => o.uyluk, 0, 0.3), u1 = ort((o) => o.uyluk, 0.5, 1);
        if (sal >= E.salinim) ekle('sallanma', sal); if (u0 / boy >= E.uylukAsili && u1 <= E.uyluk * u0) ekle('bacak-cekme', 1 - u1 / u0);
      }
      return l;
    }
  }

  class Sayac {
    /** tur: 'sinav' | 'mekik' | 'barfiks'; en: görüntü en/boy oranı (genişlik / yükseklik); siki: başlangıç konumu eksiksiz istenir (sayımdan önceki yoklama: mekikte dizler bükülü). */
    constructor(tur, { en = 16 / 9, siki = false } = {}) {
      if (!GEREKLI[tur]) throw new Error('Bilinmeyen hareket: ' + tur);
      this.tur = tur; this.en = en; this.siki = siki;
      this.sayi = 0; this.yarim = 0; this.iptal = 0; this.gecersiz = 0; this.acilmadi = 0; this.sinirda = 0; this.bitmedi = 0;
      this.kusurlar = Object.fromEntries(Object.keys(KUSUR).map((k) => [k, 0])); this._durus = new Durus(tur, en); this._aralik = []; this._gorulmeyen = {}; // taranamayan → kaç tekrarda
      this._w = ESIK.yumusatma;
      this.olaylar = [];
      this.kayipSure = 0;
      this._yon = null; this._yonBekle = null;
      this._sicrama = 0; this._sicramaBas = 0; this._kareNo = 0; this._kareBas = 0; this._onceki = null;
      this._son = null;            // son kare zamanı
      this._kayipBas = null;       // kesintisiz kaybın başladığı zaman
      this._ipucu = ''; this._ipucuT = -Infinity;
      this._sifirla();
    }

    _ipucuVer(m, t) { this._ipucu = m; this._ipucuT = t; }
    _olay(tur, t, ek = {}) { const o = { t: yuvarla(t, 2), tur, ...ek }; this.olaylar.push(o); return o; }
    /** Başlangıç konumu yeniden aranır. */
    _sifirla() {
      this.durum = 'bekle'; this._kurulumBas = null; this._aci = null; this._olcu = null; this._durusBas = null; this._taraf = null;
      this._kol = {}; this._el = null; this._elSicradi = null; this._ref = null; this._aday = null; this._refsizBas = null; this._durgun = null; this._inis = 0; this._kalkis = 0;
    }
    /** Başlangıç konumundayken duruş uzun süre bozulursa başlangıç bırakılır (ayağa kalkan kişi). */
    _durusIzle(uygun, t, ipucu) {
      if (uygun) { this._durusBas = null; return false; }
      if (this._durusBas == null) this._durusBas = t;
      if (t - this._durusBas > ESIK.durusTolerans) { this._sifirla(); this._ipucuVer(ipucu, t); return true; }
      return false;
    }
    /** Süresi aşan tekrar: sayılmaz, başlangıç yeniden aranır. */
    _uzunMu(t, sinir = ESIK.enUzunTekrar) {
      if (t - this._bas <= sinir) return null;
      this.gecersiz++; const o = this._olay('uzun', t, { sure: yuvarla(t - this._bas) }); this._ipucuVer(IPUCU.uzun, t); this._sifirla(); return o;
    }

    /**
     * Videonun ilk karesi. Kayıt tam harekete başlarken açılmış olabilir: ilk karedeki duruş bir saniyedir sürüyormuş gibi ölçülür, böylece ilk tekrar da sayılır. İlk karede
     * başlangıç duruşunda olmayan kişide bir şey değişmez.
     */
    ilkKare(lm, t) { for (let i = 15; i > 0; i--) this.kare(lm, t - i / 15); }
    /** Bir kare işler. lm: 33 nokta ya da null (kişi yok). t: saniye (artan). */
    kare(lm, t) {
      const dt = this._son == null ? 0 : Math.max(0, t - this._son);
      this._son = t;

      const adlar = GEREKLI[this.tur];
      const secim = Array.isArray(lm) && lm.length >= 29 ? taraf(lm, adlar, this._taraf) : null;
      const G = secim && secim.g >= ESIK.gorunurluk ? govdeOlcu(lm, this.en) : null;
      if (!G) return this._ozet(t, this._kayip(t, dt), secim ? 'kisi-kismi' : 'kisi-yok');
      if (this._yanilma(G, t)) return this._ozet(t, null, null);
      if (this._kayipBas != null) { this.kayipSure += t - this._kayipBas; this._kayipBas = null; }

      // İzleme karıştı mı? Gövde bir karede insanın yapamayacağı kadar yer ya da boy değiştirdiyse model başka bir şeye tutunmuştur.
      // (Önden bakışta kalça omuzların arkasında kalır, yeri tahmindir; bakılmaz.)
      const O = this._onceki; this._onceki = G; this._kareNo++;
      if (O && dt > 0 && dt <= 0.3) {
        const onden = Math.max(G.yon, O.yon) > 0.8, kat = this.tur === 'mekik' ? ESIK.sicramaMekik : 1, d = (a, b) => Math.hypot((a.x - b.x) * this.en, a.y - b.y) / O.boy;
        const yer = Math.max(d(G.om, O.om), onden ? 0 : d(G.ka, O.ka)), fark = (a, b) => Math.abs(a / b - 1), boy = onden && G.omuz && O.omuz ? Math.min(fark(G.omuz, O.omuz), fark(G.boy, O.boy)) : fark(G.boy, O.boy); // karşıdan bakışta omuz genişliği de tek başına oynar: ikisi birden değiştiyse sıçramadır
        if (yer > kat * Math.max(ESIK.sicrama, ESIK.sicramaHiz * dt) || boy > ESIK.sicrama + (kat > 1 ? 0.2 : 0.05)) this._sicrama++;
      }
      this._taraf = secim.s;
      const p = (a) => lm[N[a + secim.s]];
      // Kare hızından bağımsız yumuşatma: 15 kare/sn'de ağırlık ESIK.yumusatma; 30 kare/sn'de daha küçük, 8 kare/sn'de daha büyük.
      this._w = dt > 0 ? 1 - Math.pow(1 - ESIK.yumusatma, Math.min(dt, 0.5) * 15) : ESIK.yumusatma;
      this._durus.kare(lm, G, this._ilerleme());
      const olay = this.tur === 'sinav' ? this._sinav(lm, G, p, t, dt) : this.tur === 'mekik' ? this._mekik(lm, G, p, t) : this._barfiks(lm, G, p, t);
      if (olay && olay.tur !== 'titreme') this._durusYaz(olay, t);
      return this._ozet(t, olay, null);
    }
    /**
     * Tek karelik yanılma: gövdenin görüntüdeki yönü insanın o sürede dönemeyeceği kadar değiştiyse (doğrulmuş kişi bir kare yatık görünür) ölçü bir kare bekletilir. Sonraki kare de
     * aynı yönü gösterirse alınır, göstermezse atılmış olur. Karşıdan bakışta gövde kısa, yönü oynaktır: bakılmaz.
     */
    _yanilma(G, t) {
      const yon = Math.atan2(G.om.y - G.ka.y, (G.om.x - G.ka.x) * this.en) * 180 / Math.PI, S = this._yon, B = this._yonBekle, f = (a, b) => Math.abs(((a - b + 540) % 360) - 180); this._yonBekle = null;
      if (S && S.on <= 0.8 && f(yon, S.yon) > ESIK.donme + ESIK.donmeHiz * Math.max(0, t - S.t - 0.07) && !(B && f(yon, B.yon) <= ESIK.donme / 2)) { this._yonBekle = { yon }; return true; }
      this._yon = { yon, t, on: G.yon }; return false;
    }
    /** Tekrar bitti: eklemlerin duruşundaki hatalar olaya yazılır (kusur: ilki, kusurlar: hepsi, durus: ölçüleri). Sayı değişmez. */
    _durusYaz(o, t) {
      const l = this._durus.tekrar(); if (o.tur !== 'sayildi') return; if (Number.isFinite(this._durus.aralik)) this._aralik.push(this._durus.aralik);
      const K = this.kurulus(); if (K && K.hata && (this.sayi === 2 || this.sayi === 12)) { o.kurulus = K.hata; this._ipucuVer(KURULUS[K.hata].ipucu, t); }
      for (const x of this._durus.gorulmeyen) this._gorulmeyen[x] = (this._gorulmeyen[x] || 0) + 1; const yeni = l.filter((x) => x.ad !== o.kusur); if (!l.length) { if (o.kusur) o.kusurlar = [o.kusur]; return; }
      o.kusurlar = [...(o.kusur ? [o.kusur] : []), ...yeni.map((x) => x.ad)]; o.durus = l; for (const x of yeni) this.kusurlar[x.ad]++; if (!o.kusur) { o.kusur = yeni[0].ad; this._ipucuVer(KUSUR[o.kusur].ipucu, t); }
    }

    /** Kişi (ya da ölçü) görünmüyor: kısa kopma yok sayılır, uzununda yarım kalan tekrar iptal edilir. */
    _kayip(t, dt) {
      if (this._kayipBas == null) this._kayipBas = t - dt; // kayıp, son geçerli kareden sonra başladı
      if (t - this._kayipBas <= ESIK.kayipTolerans || this.durum === 'bekle') return null;
      const yarida = ['iniyor', 'kalkiyor', 'cekiyor'].includes(this.durum); this._sifirla(); if (!yarida) return null;
      this.iptal++; this._ipucuVer(IPUCU.iptal, t); return this._olay('iptal', t);
    }

    // ── Kollar (şınav ve barfiks) ──
    /**
     * İki kolun düzleştirilmiş ölçüleri. dus: bileğin, ust: dirseğin omuzdan düşey uzaklığı (aşağıdaysa +); kol: omuz–bilek, sapma: dirseğin
     * düz kolda olacağı yere uzaklığı, aci: dirsek açısı, w: ağırlık.
     * Yandan bakışta yalnız kameraya yakın kol iyi görünür, önden bakışta ikisi de; ağırlık görünürlükten gelir.
     */
    _kollar(lm, yakin) {
      const y = this._kol, w = this._w;
      for (const s of ['L', 'R']) {
        const [o, d, b] = KOL[s].map((i) => lm[i]), v = Math.min(gz(o), gz(d), gz(b)), ag = Math.max(kirp((v - 0.35) / 0.35), s === yakin && v > 0 ? 0.15 : 0), e = ag ? aci(o, d, b, this.en) : NaN, q = y[s];
        if (!Number.isFinite(e)) { if (q && (q.w *= 0.6) < 0.05) delete y[s]; continue; }
        const dus = b.y - o.y, kol = Math.hypot((o.x - b.x) * this.en, dus), ust = d.y - o.y, R = ESIK.sinav.dirsekOran, sapma = Math.hypot((d.x - o.x - (b.x - o.x) * R) * this.en, ust - dus * R);
        if (!q) y[s] = { w: ag, dus, ust, kol, sapma, aci: e, ham: dus }; else { q.ham = dus; q.sapma += (sapma - q.sapma) * w; q.w += (ag - q.w) * 0.35; q.dus += (dus - q.dus) * w; q.ust += (ust - q.ust) * w; q.kol += (kol - q.kol) * w; q.aci += (e - q.aci) * w; }
      }
    }
    /** Kolların ağırlıklı ortalaması; ref verilirse yalnız başlangıç ölçüsü bilinen kollar. */
    _ort(f, ref = null) {
      let t = 0, a = 0; for (const s of ['L', 'R']) { const q = this._kol[s]; if (!q || (ref && !ref[s])) continue; t += q.w; a += q.w * f(q, ref && ref[s]); }
      return t > 0 ? a / t : NaN;
    }
    _anlik(G) { const r = { boy: G.boy, yon: G.yon }; for (const s of ['L', 'R']) { const q = this._kol[s]; if (q && (q.w >= 0.3 || !this._kol[s === 'L' ? 'R' : 'L'])) r[s] = { dus: q.dus, kol: q.kol, aci: q.aci }; } return r; }
    /** Omuzun inişi: başlangıçtaki yüksekliğinin (bileğe göre) ne kadarı kadar alçaldı? Kamera oynasa da, hangi yönden baksa da değişmez. */
    _inisOl(ref) { return this._ort((q, r) => 1 - q.dus / r.dus, ref); }

    /**
     * Başlangıca dönüldü mü (şınavda yukarıda, barfikste aşağıda kollar açıldı mı)? kalan: omuzun başlangıç yüksekliğine kalan yolu, a: dirsek açısı.
     * İkisi aynı şeyi ölçer: dirsek 140°'ye açılınca omuz tam yüksekliğinin %6'sı kadar uzaktadır. Kamera birini kötü gösterirse öbürü yeter.
     */
    _dondu(kalan, a, donus, donusAci) { const E = ESIK.geri; return (kalan < donus && a >= donusAci) || (kalan <= E.tam && a >= donusAci - E.aciPay) || (kalan <= E.duz && a >= Math.max(donusAci, E.duzAci)); }
    /** Dönmeden yeniden başladı; kollar neredeyse açılmıştı: tekrar sayılır, hakeme işaretlenir. */
    _azKaldi(kalan, enAcik, donusAci) { return this._sakin() && kalan <= ESIK.geri.sinir && enAcik >= donusAci - ESIK.geri.sinirPay; }
    /** Bu tekrarda izleme sıçramadı mı? (Sıçradıysa kararsız ölçüden kişi lehine sonuç çıkarılmaz.) */
    _sakin() { return this._sicrama - this._sicramaBas < ESIK.sicramaSinir; }

    // ── Şınav ──
    /**
     * Bu iniş tam mı? Omuz, başlangıçtaki yüksekliğinin en az %45'i kadar inmiş, kollar da bükülmüş olmalı. Bükülme dirsek açısından ya da
     * dirseğin omuz–bilek çizgisinden ayrılmasından anlaşılır: düz kolda dirsek, nereden bakılırsa bakılsın bu çizginin üstünde ve yarısına
     * yakındır; yandan ve çaprazdan bakışta ayrıca omuz–bilek uzaklığı bu kadar kısalmaz. (Dirsekler kameraya doğru açılınca açı düz görünür; geriye oturup
     * kollarını uzatan kişide ise ölçütlerin hiçbiri tutmaz.)
     */
    /**
     * Omuzun inişi. Yandan ve yukarıdan bakan kamera yalnız yakın kolu görür; omuzdan öne (kameraya doğru) açılan el görüntüde olduğundan aşağıda çıkar, omuz yüksek, inişi oranca az görünür
     * (1,8 m'deki kamerada %60 yerine %47). Aynı kayma iki omuzun arasında da vardır: eller omuzdan 1,6 kat açık (gerçek kayıtların ortancası) sayılıp iniş o oranda büyütülür, hiç küçültülmez.
     */
    get _derin() { return this._max * this._kat; }
    _katOl(lm, r) {
      const E = ESIK.sinav, e = (lm[11].y - lm[12].y) / 2, w = Math.max(0.03, 1 / (this._egikN = (this._egikN || 0) + 1)); if (Math.min(gz(lm[11]), gz(lm[12])) >= 0.3) this._egik = (this._egik || 0) + (e - (this._egik || 0)) * w;
      let t = 0, k = 0; for (const s of ['L', 'R']) { const q = this._kol[s]; if (!q || !r[s]) continue; t += q.w; k += q.w * r[s].dus / Math.max(r[s].dus / 2, r[s].dus - (E.elAcik - 1) * (s === 'L' ? 1 : -1) * (this._egik || 0)); }
      return t > 0 ? Math.max(1, Math.min(E.katEn, k / t)) : 1;
    }
    _sinavTam() { return Math.round(this._derin * 100) >= Math.round(ESIK.sinav.inisTam * 100) && this._bukuldu(); } // ekranda yazan yüzdeyle aynı karar
    _bukuldu() { const E = ESIK.sinav; return this._min <= E.dirsekEn || this._sapma >= E.dirsekSapma || this._dirsekYeri <= E.dirsekYeri || this._kisa <= 1; }
    _inisBasla(ref, t, G) {
      this.durum = 'iniyor'; this._ref = ref; this._tekrarBasi(t); this._min = 180; this._max = this._maxY = 0; this._son3 = []; this._dip = null; this._dikL = [[G.dik, 0]]; this._tepe = null; this._durgun = null;
      this._sapma = 0; this._dirsekYeri = 1; this._kisa = 9;
    }

    _sinav(lm, G, p, t, dt) {
      const E = ESIK.sinav; this._kollar(lm, this._taraf);
      const a = this._aci = this._ort((q) => q.aci); if (!Number.isFinite(a)) return null;
      const bukum = Math.min(...['L', 'R'].map((s) => (this._kol[s]?.w >= 0.5 ? this._kol[s].aci : 180)), a); // bükülme, onu en iyi gösteren koldan okunur
      const dus = this._ort((q) => q.dus), bilekler = [lm[15], lm[16]].filter((b) => gz(b) >= 0.5), bilek = bilekler.length ? bilekler.reduce((x, b) => x + b.y, 0) / bilekler.length : p('bilek').y;
      const ayakPay = G.yon > 0.8 ? 1 : G.yon > 0.5 && bakis(lm, 'sinav', this.en)?.uc === 'ayak' ? (G.yon - 0.5) / 0.3 : 0; // ayak ucundan bakan kamerada ayaklar zaten aşağıda görünür
      const ayakta = G.ayak && G.ayak.v >= ESIK.gorunurluk && (G.ayak.y - bilek) / G.boy > E.ayakAlt + (E.ayakAltOnden - E.ayakAlt) * ayakPay; // ayaklar ellerin çok altında: ayakta duruyor
      const yatay = derece(G.dik) <= E.govdeEgim && !ayakta;

      if (this.durum === 'bekle') return this._sinavBekle(G, p, a, dus, yatay, t);
      const r = this._ref, inis = this._inisOl(r);
      if (!Number.isFinite(inis)) return this._refsiz(t); // başlangıçta görünen kol artık görünmüyor
      this._refsizBas = null; this._inis = inis; this._kat = this._katOl(lm, r);
      const ustA = this._ort((q, o) => o.aci, r), donusAci = Math.max(E.donusEn, Math.min(E.donusAci, ustA - E.donusPay)), duzAci = Math.max(donusAci, ustA - E.donusPay),
        boyuTam = dus / G.boy >= E.onarBoy * r.dusBoy || Math.abs(G.boy / r.boy - 1) > E.gorusBoy || Math.abs(G.yon - r.yon) > E.gorusYon, // kişinin görüntüdeki boyu ya da yönü değiştiyse eski ölçü geçersizdir
        kolDuz = a >= duzAci && boyuTam;
      if (!this._durgun || Math.abs(inis - this._durgun.v) > 0.04) this._durgun = { v: inis, t };
      const durgun = t - this._durgun.t >= E.onarSure;

      if (this.durum === 'ust') {
        if (this._durusIzle(yatay, t, IPUCU.sinavDurus)) return null;
        // Üstteyken başlangıç ölçüsü izlenir (kişi ya da kamera biraz kayabilir, eller yer değiştirebilir).
        if (inis < E.uyarla && a >= donusAci) this._refUyarla(G, dt); else if (kolDuz && durgun && inis <= E.basla) this._refAl(G, dus);
        this._elIzle(lm, G, t, dt); if (inis > E.basla && yatay) this._inisBasla(r, t, G); else return null;
      }
      // iniyor
      this._elIzle(lm, G, t, dt); this._min = Math.min(this._min, bukum);
      if (inis > this._maxY || !this._dip) { this._maxY = Math.max(this._maxY, inis); this._dip = this._anlik(G); }
      // En derin nokta düzleştirmeyle törpülenmesin (saniyede bir şınavda %10'a yakın): düzleştirilmemiş ölçünün son üç karedeki ortancası da bakılır.
      const u = this._son3; u.push(this._ort((q, o) => 1 - q.ham / o.dus, r)); if (u.length > 3) u.shift();
      this._max = Math.max(this._max, inis, u.length === 3 ? u.slice().sort((x, y) => x - y)[1] : 0);
      if (inis >= E.acilma) {
        this._dirsekYeri = Math.min(this._dirsekYeri, this._ort((q, o) => q.ust / Math.max(q.dus, o.dus * 0.15), r));
        if (G.yon < 0.99) this._kisa = Math.min(this._kisa, this._ort((q, o) => q.kol / o.kol, r) / (G.yon < 0.5 ? E.kolKisa : E.kolKisaCapraz)); // önden bakışta düz kol da kısalır, o yüzden bakılmaz
        this._sapma = Math.max(this._sapma, ...['L', 'R'].map((x) => (this._kol[x]?.w >= 0.5 && r[x] ? this._kol[x].sapma / r[x].kol : 0)));
      }
      this._dikL.push([G.dik, Math.min(dt || 0, 0.2)]);
      const uzun = this._uzunMu(t); if (uzun) return uzun;
      if (this._dondu(inis, a, E.donus, donusAci)) { const o = this._sinavBitir(t); this.durum = 'ust'; return o; }
      // Kollar düz ve kişi durdu ama omuz eski yerinde değil: kamera ya da eller kaymış. Burası yeni üst konumdur.
      if (this._max - inis >= E.acilma || inis < E.inisAz) {
        if (kolDuz && durgun && this._max - inis >= 0) { const o = this._yeniUst(this._anlik(G), dus / G.boy, t); this.durum = 'ust'; return o; }
      }
      // Eksik dönüş: omuz, kol boyunun en az %25'i kadar yükseldi, üste varmadan yeniden %15 indi.
      if (this._max - inis >= E.acilma) {
        const e = this._tepe, enAcik = Math.max(e ? e.enAcik : 0, a); // kolun bu çıkışta en açık olduğu an
        if (!e || inis < e.v) this._tepe = { v: inis, enAcik, duz: enAcik >= duzAci && boyuTam, ref: this._anlik(G), dusBoy: dus / G.boy }; else e.enAcik = enAcik;
      }
      if (this._tepe && inis - this._tepe.v >= E.yenidenInis) {
        const T = this._tepe;
        if (T.duz) { const o = this._yeniUst(T.ref, T.dusBoy, t); this._inisBasla(this._ref, t, G); return o; }
        if (this._azKaldi(T.v, T.enAcik, donusAci)) { const o = this._sinavBitir(t, true); this._inisBasla(r, t, G); return o; }
        const o = this._acilmadi(t, IPUCU.sinavAcilmadi, T.v, T.enAcik); this._inisBasla(r, this._bas, G); return o;
      }
      return null;
    }

    _sinavBekle(G, p, a, dus, yatay, t) {
      const E = ESIK.sinav, destek = dus / G.boy >= (G.yon > 0.8 ? E.bilekAltOnden : E.bilekAlt); // eller omzun altında (kollarını öne uzatıp çömelen kişi ayrılır)
      // Kolları düz görünmeyen kişide kalça da düz olmalı (çömelme ayrılsın); düz kolda bacak noktaları sapabildiği, önden bakışta kalça açısı anlamsız olduğu için aranmaz.
      const kalca = aci(p('omuz'), p('kalca'), p('diz'), this.en), duz = a >= E.ust || G.yon > 0.8 || !(gz(p('diz')) >= ESIK.gorunurluk && kalca < E.kalcaDuz);
      if (!(a >= E.ustEn && yatay && destek && duz)) {
        this._kurulumBas = null;
        if (!(yatay && this._aday && t - this._aday.t <= 3)) { this._aday = null; return null; }
      } else {
        if (this._oturdu(G, t)) this._enAz = this._enCok = a;
        this._enAz = Math.min(this._enAz, a); this._enCok = Math.max(this._enCok, a);
        if (a < E.ust && this._enCok - this._enAz > E.ustOyna) { this._kurulumBas = t; this._enAz = this._enCok = a; } // kollar hâlâ hareket ediyor
        if (t - this._kurulumBas >= (a >= E.ust ? ESIK.kurulum : a >= E.donusAci - 8 ? E.ustSure : E.ustUzun)) { this.durum = 'ust'; this._durusBas = null; this._inis = 0; this._refAl(G, dus); return null; }
        if (t > this._kurulumBas && (!this._aday || dus > this._aday.dus || t - this._aday.t > 3)) { this._aday = { dus, t, a, ref: this._anlik(G), dusBoy: dus / G.boy }; return null; }
        if (!this._aday) return null;
      }
      // Kişi üst konumda hiç durmadan indi: gördüğümüz en yüksek konum başlangıçtır.
      if (this._aday.a >= E.ustHizli && this._inisOl(this._aday.ref) > E.basla) { const r = this._aday.ref; r.dusBoy = this._aday.dusBoy; this._inisBasla(r, t, G); this._aday = null; }
      return null;
    }

    /**
     * Başlangıç konumunda geçen süre, kişi doğru ölçülmeye başlayınca başlar: model ilk karelerde kişiyi oturtamamışsa gövde boyu kareden kareye büyüyüp küçülür. O sırada alınan başlangıç
     * yüksekliği yanlış olur, sonraki bütün tekrarlar "kollar açılmadı" görünür. Döner: süre bu karede (yeniden) başladı mı.
     */
    _oturdu(G, t) {
      const ilk = this._kurulumBas == null || Math.max(G.boy, this._boyCok) > ESIK.oturma * Math.min(G.boy, this._boyAz);
      if (ilk) { this._kurulumBas = t; this._boyAz = this._boyCok = G.boy; } else { this._boyAz = Math.min(this._boyAz, G.boy); this._boyCok = Math.max(this._boyCok, G.boy); } return ilk;
    }
    _refsiz(t) {
      if (this._refsizBas == null) this._refsizBas = t; if (t - this._refsizBas <= ESIK.kayipTolerans) return null;
      const yarida = this.durum === 'iniyor'; this._sifirla(); if (!yarida) return null; this.iptal++; this._ipucuVer(IPUCU.iptal, t); return this._olay('iptal', t);
    }
    _refAl(G, dus) { this._ref = this._anlik(G); this._ref.dusBoy = dus / G.boy; }
    _refUyarla(G, dt) {
      const k = 1 - Math.pow(0.8, Math.min(dt || 1 / 15, 0.5) * 15), r = this._ref;
      for (const s of ['L', 'R']) { const q = this._kol[s]; if (!q || q.w < 0.3) continue; const o = r[s]; if (!o) { r[s] = { dus: q.dus, kol: q.kol, aci: q.aci }; continue; } o.dus += (q.dus - o.dus) * k; o.kol += (q.kol - o.kol) * k; o.aci = Math.max(o.aci, q.aci); }
      r.dusBoy += (this._ort((q) => q.dus) / G.boy - r.dusBoy) * k;
    }
    /** Yeni üst konum: bitmekte olan tekrar bu konuma göre değerlendirilir; hiç inilmediyse yalnız ölçü yenilenir. */
    _yeniUst(ref, dusBoy, t) { // ref: this._anlik() çıktısı
      let a = 0, n = 0; for (const s of ['L', 'R']) if (ref[s] && this._dip?.[s]) { const w = this._kol[s]?.w || 0.1; a += w * (1 - this._dip[s].dus / ref[s].dus); n += w; }
      const derin = n ? a / n : 0; ref.dusBoy = dusBoy; this._ref = ref; if (derin < ESIK.sinav.basla) return null;
      this._max = Math.max(derin, Math.min(this._max, derin + 0.1)); return this._sinavBitir(t);
    }
    /** Tekrar boyunca gövdenin en dik hâli; en az 0,3 sn sürmüş olmalı. Birkaç karelik yanılma (kalabalıkta model yandaki kişiye kayar) ayağa kalkmak sayılmaz. */
    _dikUst() { let t = 0; for (const [v, s] of this._dikL.slice().sort((a, b) => b[0] - a[0])) { t += s; if (t >= ESIK.dikSure) return v; } return Math.min(...this._dikL.map((x) => x[0])); }
    _sinavBitir(t, sinirda = false) {
      const E = ESIK.sinav, sure = t - this._bas;
      if (sure < ESIK.enKisaTekrar) return this._birlestir(t, this._sinavTam()) || this._olay('titreme', t, { sure: yuvarla(sure) });
      const ek = { minAci: Math.round(this._min), inis: yuvarla(this._derin), sure: yuvarla(sure), govde: Math.round(derece(Math.max(0, this._dikUst()))) }; if (!this._bukuldu()) ek.kolDuz = true;
      // Gövde dikleşti ya da omuz ellerin çok altına indi: şınav değil; yere iniyor ya da kalkıyor.
      if (ek.govde > E.govdeEgimTekrar || this._max > E.inisEnCok) { this.gecersiz++; this._ipucuVer(IPUCU.sinavDurus, t); return this._olay('durus', t, ek); }
      if (this._sinavTam()) {
        if (this._kopyaMi(t, sure)) return null;
        if (this._elUzak > ESIK.kopya.uzak * sure) ek.oynak = sinirda = true;
        return this._say(t, ek, sinirda || this._derin < E.inisKesin);
      }
      this.yarim++; this._ipucuVer(IPUCU.sinavYarim, t); if (!ek.kolDuz && ek.inis >= E.inisTam - ESIK.azFark.sinav) ek.az = true; return this._olay('yarim', t, ek);
    }

    /**
     * Model bir an şaşınca tek tekrar ikiye bölünebilir: "tam dönmedi" denen parçanın hemen ardından 0,35 sn'den kısa bir parça biter. İnsan bu kadar kısa sürede yeni bir tekrar
     * yapamaz; iki parça birleştirilip bir kez değerlendirilir. Birleşen tekrar tam ise hakeme işaretlenerek sayılır, değilse null (parçalar olduğu gibi kalır).
     */
    _birlestir(t, tam) {
      const K = this._kopan; this._kopan = null; if (!K || !(K.tam || tam) || t - K.t > ESIK.enKisaTekrar || this.olaylar[this.olaylar.length - 1] !== K.o || t - K.bas < ESIK.enKisaTekrar) return null;
      this.olaylar.pop(); this.acilmadi--; return this._say(t, { ...K.ek, sure: yuvarla(t - K.bas), oynak: true }, true);
    }
    /** Şınavda eller yerinden oynamaz. Tekrar sırasında bir elin görüntüde sıçraması, modelin yandaki kişinin eline kaydığını gösterir; görünen ellerin hepsi uzaktaysa eller yerden kalkmıştır. */
    _elIzle(lm, G, t, dt) {
      const K = ESIK.kopya, b = Math.max(G.boy, this._ref?.boy || 0), uz = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]) / b; let gorunen = 0, uzak = 0; this._el ||= [{}, {}];
      [15, 16].forEach((n, i) => {
        if (gz(lm[n]) < 0.5) return; const p = [lm[n].x * this.en, lm[n].y], e = this._el[i]; e.yer ||= p; gorunen++;
        if (uz(p, e.yer) <= K.kayma) { e.yer = [0, 1].map((k) => e.yer[k] + (p[k] - e.yer[k]) * 0.2); e.yeni = null; return; }
        uzak++; this._elSicradi = t; if (!e.yeni || uz(p, e.yeni) > K.kayma / 2) { e.yeni = p; e.t = t; } else if (t - e.t >= K.yerles) { e.yer = p; e.yeni = null; }
      });
      if (uzak && uzak === gorunen) this._elUzak += Math.min(dt, 0.2);
    }
    /** Az önce sayılan tekrarın kopan ikinci parçası mı? İnsan bir tekrarlık sürede, durmadan iki tekrar yapamaz; elin de o sırada sıçradığı görüldüyse parça yeni tekrar sayılmaz, ilki hakeme işaretlenir. */
    _kopyaMi(t, sure) {
      const E = ESIK.kopya, S = this.olaylar.filter((o) => o.tur === 'sayildi'), son = S[S.length - 1]; if (S.length < 2 || son !== this.olaylar[this.olaylar.length - 1] || t - sure - son.t > E.ara || !(this._elSicradi >= son.t - son.sure)) return false;
      const m = S.map((o) => o.sure).sort((a, b) => a - b)[S.length < 3 ? 0 : S.length >> 1]; if (sure >= E.sure * m && t - son.t + son.sure >= E.toplam * m) return false; son.oynak = true; if (!son.sinirda) { son.sinirda = true; this.sinirda++; } return true;
    }
    _tekrarBasi(t) { this._bas = t; this._elUzak = 0; this._sicramaBas = this._sicrama; this._kareBas = this._kareNo; }
    /** Sayılan tekrar. sinirda: ölçü eşiğe çok yakın, hakem baksın; kusur: duruş uyarısı. İkisi de sayıyı değiştirmez. */
    _say(t, ek, sinirda, kusur = null) {
      const sicrama = this._sicrama - this._sicramaBas;
      if (sicrama >= ESIK.sicramaIptal && sicrama >= ESIK.sicramaOran * (this._kareNo - this._kareBas)) { this.iptal++; this._ipucuVer(IPUCU.izlenemedi, t); return this._olay('iptal', t, { sure: ek.sure, sicrama }); }
      if (sicrama >= ESIK.sicramaSinir) { sinirda = true; ek.oynak = true; }
      this.sayi++; if (sinirda) { ek.sinirda = true; this.sinirda++; }
      if (kusur) { ek.kusur = kusur; this.kusurlar[kusur]++; this._ipucuVer(KUSUR[kusur].ipucu, t); }
      return this._olay('sayildi', t, ek);
    }
    /** Tam dönmeden yeniden başlayan tekrar: sayılmaz; yeni tekrar bu andan ölçülür. */
    _acilmadi(t, ipucu, kalan, acik) {
      this.acilmadi++; this._ipucuVer(ipucu, t);
      const S = this.tur, E = ESIK[S], A = ESIK.azFark, az = S === 'mekik' ? kalan <= E.donus + A.yatis : kalan <= E.donus + A.donus && acik >= E.donusAci - 10;
      const o = this._olay('acilmadi', t, { minAci: Math.round(this._min), sure: yuvarla(t - this._bas), kalan: yuvarla(kalan), ...(Number.isFinite(acik) ? { acik: Math.round(acik) } : {}), ...(az ? { az: true } : {}) });
      this._kopan = { o, t, bas: this._bas, tam: S === 'sinav' ? this._sinavTam() : S === 'mekik' ? this._mekikTam() : this._barfiksTam(), ek: { minAci: o.minAci, ...(S === 'sinav' ? { inis: yuvarla(this._derin) } : S === 'mekik' ? this._mekikOlcu() : { ust: yuvarla(this._enUst) }) } };
      this._tekrarBasi(t); this._tepe = null;
      return o;
    }

    // ── Mekik ──
    _mekik(lm, G, p, t) {
      const E = ESIK.mekik, w = Math.sqrt(this._w); // gövde açısı kararlı bir ölçüdür; hızlı tekrarda tepe basılmasın diye daha az yumuşatılır
      const ham = aci(p('omuz'), p('kalca'), p('diz'), this.en); if (Number.isFinite(ham)) this._aci = this._aci == null ? ham : this._aci * (1 - this._w) + ham * this._w;
      const a = this._aci ?? 180, yuk = derece(G.dik); // gövdenin yerden kalkışı (derece)
      const h = this._olcu = this._olcu == null ? yuk : this._olcu * (1 - w) + yuk * w;
      const ayakVar = !!G.ayak && G.ayak.v >= ESIK.gorunurluk, ayakAlt = ayakVar ? (G.ayak.y - G.ka.y) / G.boy : NaN; // + : ayaklar kalçanın altında
      if (this.durum === 'bekle') {
        // Gövde yatık; dizler bükülü (açıdan ya da dizin kalçadan yüksekte, ayağın yerde olmasından).
        const dizler = ['L', 'R'].map((k) => [N['kalca' + k], N['diz' + k], N['ayak' + k]].map((i) => lm[i])).filter((l) => Math.min(...l.map(gz)) >= ESIK.gorunurluk).map((l) => aci(...l, this.en)), diz = dizler.length ? Math.min(...dizler) : NaN, dizYukari = G.diz && G.diz.v >= ESIK.gorunurluk && (G.ka.y - G.diz.y) / G.boy >= E.dizYukari && ayakAlt <= E.ayakYerde;
        const uygun = Math.abs(yuk) <= E.yatik && !(diz > E.dizEn && !dizYukari) && (a >= E.alt || dizYukari);
        // Dizleri düz ama yerde yatan kişi de sayılır, tekrarına "dizler düzdü" yazılır; karar hakemindir. Ayakta öne eğilenin ayağı kalçasının çok altındadır, sayılmaz.
        const duz = !uygun && !this.siki && diz > E.dizEn && Math.abs(yuk) <= E.duzYatik && G.yon <= 0.8 && ayakVar && Math.abs(ayakAlt) <= E.duzAyak;
        if (uygun || duz) {
          if (this._kurulumBas == null) { this._kurulumBas = t; this._taban = h; }
          this._taban = Math.min(this._taban, h);
          if (t - this._kurulumBas >= (uygun ? ESIK.kurulum : E.duzSure)) { this.durum = 'alt'; this._durusBas = null; this._kalkis = 0; this._enAlt = this._zemin(G, h); this._yatis = null; this._yatisIzle(G); }
        } else {
          this._kurulumBas = null; // dizler bükülü, kişi kıpırdamıyor ama ayaklar kalçanın çok altında görünüyor: ayak ucundan ve yukarıdan çekiliyor
          const ustten = G.yon > 0.8 && G.diz && G.diz.v >= ESIK.gorunurluk && (G.ka.y - G.diz.y) / G.boy >= 0.1 && ayakAlt > E.ayakYerde && ayakAlt <= E.ustten && yuk < 75;
          if (!ustten) this._durgun = null; else if (!this._durgun || Math.abs(h - this._durgun.v) > 5) this._durgun = { v: h, t }; else if (t - this._durgun.t > 2) this._ipucuVer(IPUCU.kameraYuksek, t);
        }
        return null;
      }
      const oran = this.durum === 'kalkiyor' ? this._yatisOrani(G) : null; if (oran != null) { this._oran += (oran - this._oran) * w; this._enOran = Math.min(this._enOran, this._oran); }
      // Gövde dikeyi aşıp dizlere kapanınca düşey ölçü yeniden küçülür; o zaman açı yatay ölçüden okunur (öne kapanmak geri yatmak sanılmasın). Dizler bükülüyken
      // gövde yere kadar kapanamaz: düşey ölçü yatıklığı gösteriyorsa kişi geri yatmıştır (yatarken alınan yer ters bir ölçüden de gelmiş olabilir).
      const dusey = h - this._taban, asti = oran != null && dusey >= E.kapanma && (this._oran < 0 || (this._oran < E.dikOran && dusey >= 45)), kalkis = this._kalkis = Math.min(90, asti ? Math.max(dusey, 90 - derece(this._oran)) : dusey);
      if (this.durum === 'alt') {
        if (kalkis < E.donus) { this._yatisIzle(G); this._taban += (h - this._taban) * (h < this._taban ? 0.3 : 0.02); this._enAlt = Math.min(this._enAlt, this._zemin(G, h)); } // yatık konum yavaşça izlenir
        if (kalkis > E.basla) { this.durum = 'kalkiyor'; this._tekrarBasi(t); this._min = a; this._max = kalkis; this._tepeH = h; this._tepe = null; this._oran = 1; this._enOran = 1; }
        return null;
      }
      // kalkiyor
      this._min = Math.min(this._min, a); this._max = Math.max(this._max, kalkis); this._tepeH = Math.max(this._tepeH, h);
      if (ayakAlt > E.ayaktaKalca) { this.gecersiz++; const o = this._olay('durus', t, { kalkis: Math.round(this._max), sure: yuvarla(t - this._bas) }); this._sifirla(); this._ipucuVer(IPUCU.mekikDurus, t); return o; } // ayağa kalktı
      const uzun = this._uzunMu(t, ayakVar ? E.enUzun : ESIK.enUzunTekrar); if (uzun) return uzun;
      const yer = this._zemin(G, h), bitir = (az = false) => {
        const kalkik = az || this._enAlt > E.basla - 4 ? 'sirt-kalkik' : null; this._enAlt = yer;
        const o = this._mekikOlcu(); return this._bitir(t, this._mekikTam(o), o, IPUCU.mekikYarim, az || (this._max < E.kesin && Math.max(this._tepeH, this._govdeAcisi()) < E.tepeKesin), kalkik);
      };
      if (kalkis < E.donus) return bitir();
      // Kamera sonradan eğilmişse kendi yatık konumu yanıltır: yandan bakışta yer çizgisine göre de yatmışsa ve durmuşsa yere değmiştir.
      if (!this._durgun || Math.abs(h - this._durgun.v) > 3) this._durgun = { v: h, t };
      if (this._max - kalkis >= E.acilma && yer && yer <= E.yerde && t - this._durgun.t >= 0.4) { this._taban = h; return bitir(); }
      // Eksik dönüş: en az 25° geri yatıldı, yere tam yatmadan yeniden 12° kalkıldı.
      if (this._max - kalkis >= E.acilma && kalkis < (this._tepe ?? 999)) { this._tepe = kalkis; this._tepeYer = yer; }
      if (this._tepe != null && kalkis - this._tepe >= E.yenidenKalkis) {
        const yerde = this._tepeYer && this._tepeYer <= E.yerde; // yere değdi; değmesine az kaldıysa tekrar sayılır, "sırt yere değmedi" diye hakeme işaretlenir
        if (yerde || (this._tepe <= E.donusSinir && this._sakin())) { if (yerde) this._taban += this._tepe; const o = bitir(!yerde); this.durum = 'kalkiyor'; this._tekrarBasi(t); this._min = a; this._max = h - this._taban; this._tepeH = h; this._tepe = null; this._enOran = this._oran; return o; }
        const o = this._acilmadi(t, IPUCU.mekikAcilmadi, this._tepe); this._min = a; this._max = kalkis; this._tepeH = h; this._enOran = this._oran; return o;
      }
      return null;
    }
    /** Tam kalkış: gövde kendi yatık konumundan yeterince ayrılmış ve dikleşmiş olmalı. */
    _mekikTam(o = this._mekikOlcu()) { const E = ESIK.mekik; return o.kalkis >= E.kalkisTam || (o.kalkis >= E.sayilir && o.diklik >= E.tepeEn); }
    /** Ekranda yazan ölçüler (karar da bunlarla verilir). İkinci ölçü yalnız tam kalkışı gösteriyorsa kullanılır. */
    _mekikOlcu() { const g = Math.round(this._govdeAcisi()), k = g >= ESIK.mekik.kalkisTam ? g : 0; return { kalkis: Math.max(Math.round(this._max), k), diklik: Math.max(Math.round(this._tepeH), k) }; }
    /**
     * Gövde açısının ikinci ölçüsü. Kişi iyice katlanınca model kalçayı uyluğa doğru kaydırır, yukarıdan bakan kamera da kalkışı kısaltır; oysa mekikte
     * leğen yerinden oynamaz. Omuzun, YATARKEN görülen kalçaya yatay uzaklığı gövde açısının kosinüsüyle kısalır (dik gövdede sıfır); bu oran kameranın
     * yüksekliğinden de çaprazlığından da etkilenmez. Tam ayak ucundan bakışta kullanılmaz.
     */
    _yatisIzle(G) {
      const Y = this._yatis, k = 0.25, a = G.ayak && G.ayak.v >= ESIK.gorunurluk ? G.ayak : null;
      if (!Y) { this._yatis = { om: { x: G.om.x }, ka: { x: G.ka.x }, ayak: a && { x: a.x }, boy: G.boy }; return; }
      Y.om.x += (G.om.x - Y.om.x) * k; Y.ka.x += (G.ka.x - Y.ka.x) * k; Y.boy += (G.boy - Y.boy) * k; if (a) { if (Y.ayak) Y.ayak.x += (a.x - Y.ayak.x) * k; else Y.ayak = { x: a.x }; }
    }
    _yatisOrani(G) {
      const Y = this._yatis; if (!Y) return null; const boy = Y.om.x - Y.ka.x; if (Math.abs(boy) * this.en < Y.boy * ESIK.mekik.yanEn) return null;
      // Kamera oynadıysa ayak da kalça da aynı yöne kayar; yalnız biri kaydıysa kişinin kendi hareketidir (ayağını çekti, model kalçayı kaydırdı).
      const ay = Y.ayak && G.ayak && G.ayak.v >= ESIK.gorunurluk ? G.ayak.x - Y.ayak.x : 0, ka = G.ka.x - Y.ka.x, kayma = ay * ka > 0 ? Math.sign(ay) * Math.min(Math.abs(ay), Math.abs(ka)) : 0;
      return (G.om.x - Y.ka.x - kayma) / boy;
    }
    _govdeAcisi() { return this._enOran < 1 ? Math.min(90, 90 - derece(this._enOran)) : 0; }
    /** Gövdenin YERE göre açısı: yer çizgisi kalça–ayak doğrusundan bulunur (yalnız yandan bakışta; değilse 0). */
    _zemin(G, h) {
      if (!G.ayak || G.ayak.v < ESIK.gorunurluk || G.yon > 0.5) return 0; const dx = Math.abs(G.ayak.x - G.ka.x) * this.en;
      return dx >= G.boy * 0.5 ? h + Math.atan2(G.ka.y - G.ayak.y, dx) * 180 / Math.PI : 0;
    }

    /** Başa dönen tekrar (mekik, barfiks): titreme, tam ya da yarım. */
    _bitir(t, tam, ek, yarimIpucu, sinirda = false, kusur = null) {
      this.durum = 'alt';
      const sure = t - this._bas;
      if (sure < ESIK.enKisaTekrar) return this._birlestir(t, tam) || this._olay('titreme', t, { sure: yuvarla(sure) });
      Object.assign(ek, { minAci: Math.round(this._min), sure: yuvarla(sure) });
      if (tam) return this._say(t, ek, sinirda, kusur);
      if (this.tur === 'mekik' ? ek.kalkis >= ESIK.mekik.sayilir - ESIK.azFark.mekik : !ek.kolDuz && ek.ust <= ESIK.barfiks.ustu + ESIK.azFark.barfiks) ek.az = true;
      this.yarim++; this._ipucuVer(yarimIpucu, t); return this._olay('yarim', t, ek);
    }

    // ── Barfiks ──
    _barfiks(lm, G, p, t) {
      const E = ESIK.barfiks; this._kollar(lm, this._taraf);
      const a = this._aci = this._ort((q) => q.aci); if (!Number.isFinite(a)) return null;
      const g = (i) => gz(lm[i]) >= 0.3, agiz = g(9) && g(10) ? (lm[9].y + lm[10].y) / 2 : g(0) ? lm[0].y : null;
      if (agiz == null) return null;
      const dus = this._ort((q) => q.dus), kol = this._ort((q) => q.kol), asili = dus < 0; // eller omuzdan yukarıda
      const w = Math.sqrt(this._w), boy = this.durum === 'bekle' ? kol : this._kolBoy, bl = [lm[15], lm[16]].filter((b) => gz(b) >= 0.3);
      const bilek = (bl.length ? bl.reduce((x, b) => x + b.y, 0) / bl.length : p('bilek').y) + this._barPayi(lm, G, bl, boy), ham = boy > 0 ? (agiz - bilek) / boy : 0; // + : ağız bileklerin altında
      const m = this._olcu = this._olcu == null ? ham : this._olcu * (1 - w) + ham * w;
      if (this.durum !== 'cekiyor' && bl.length > 1 && G.yon >= ESIK.barfiks.payYon && G.omuz) this._tutus = Math.hypot((bl[0].x - bl[1].x) * this.en, bl[0].y - bl[1].y) / G.omuz;
      if (this.durum === 'bekle') {
        if (a >= E.aski && asili && m >= E.asili) {
          this._oturdu(G, t);
          if (t - this._kurulumBas >= ESIK.kurulum) { this.durum = 'alt'; this._kolBoy = kol; this._taban = m; this._kalkis = 0; this._durusBas = null; }
        } else this._kurulumBas = null;
        return null;
      }
      const cek = this._kalkis = this._taban - m;
      if (this._durusIzle(asili || agiz < p('omuz').y && dus < kol * 0.5, t, IPUCU.barfiksDurus)) return null; // bardan inildi
      if (this.durum === 'alt') {
        if (cek < E.donus && a >= E.donusAci) this._taban += cek * -0.1;
        if (cek > E.basla) { this.durum = 'cekiyor'; this._tekrarBasi(t); this._min = a; this._max = cek; this._enUst = m; this._tepe = null; this._kisa = 1; }
        return null;
      }
      this._min = Math.min(this._min, a); this._max = Math.max(this._max, cek); this._enUst = Math.min(this._enUst, m); this._kisa = Math.min(this._kisa, kol / this._kolBoy);
      const uzun = this._uzunMu(t); if (uzun) return uzun;
      const bitir = (sinirda) => this._bitir(t, this._barfiksTam(), { ust: yuvarla(this._enUst), ...(this._cekildi() ? {} : { kolDuz: true }) }, IPUCU.barfiksYarim, sinirda || this._enUst > E.kesin);
      if (this._max - cek >= E.acilma) { this._enAcik = this._tepe == null ? a : Math.max(this._enAcik, a); this._tepe = Math.min(this._tepe ?? cek, cek); }
      if (this._tepe != null && cek - this._tepe >= E.yeniden) {
        const az = this._azKaldi(this._tepe, this._enAcik, E.donusAci), o = az ? bitir(true) : this._acilmadi(t, IPUCU.barfiksAcilmadi, this._tepe, this._enAcik);
        if (az) { this.durum = 'cekiyor'; this._tekrarBasi(t); this._tepe = null; } this._min = a; this._max = cek; this._enUst = m; this._kisa = 1; return o;
      }
      return this._dondu(cek, a, E.donus, E.donusAci) ? bitir(false) : null;
    }
    /**
     * Yandan bakışta yalnız yakın bilek görünür. Alçaktaki kamera, kendisine yakın eli barın ortasından yukarıda gösterir; ağız ise barın ortasındadır. Aynı kayma omuzlarda da
     * görülür: yakın omuz uzaktakinden ne kadar yukarıdaysa bar o orana göre düzeltilir (eller omuzdan bir buçuk kat açıktır).
     */
    _barPayi(lm, G, bl, boy) {
      const E = ESIK.barfiks; if (bl.length !== 1 || G.yon > E.payYon || Math.min(gz(lm[11]), gz(lm[12])) < 0.3) return 0;
      const L = bl[0] === lm[15], [yakin, uzak] = L ? [lm[11], lm[12]] : [lm[12], lm[11]], en = E.payEn * boy; return Math.max(-en, Math.min(en, E.pay * (uzak.y - yakin.y)));
    }
    /** Ağız bar hizasına gelmiş, kollar da gerçekten bükülmüş olmalı (başını geriye atan ayrılsın). Çok geniş tutuşta dirsek, çene barı geçince de daha açık kalır. */
    _barfiksTam() { return yuvarla(this._enUst) <= ESIK.barfiks.ustu && this._cekildi(); }
    _cekildi() { const E = ESIK.barfiks; return this._min <= (this._tutus > E.genis ? E.genisEn : E.dirsekEn) || this._kisa <= E.kolKisa; }

    /**
     * Süre bitti. Asıl hareketi yapılmış ama başlangıç konumuna dönmemiş son tekrar sayılmaz, hakeme bırakılır ("bitmedi"):
     * şınavda inip yolun yarısından çoğunu çıkmış, mekikte doğrulmuş, barfikste çenesini geçirmiş kişi.
     */
    bitir(t = this._son) {
      const ek = this.durum === 'iniyor' && this._sinavTam() && this._inis <= this._max / 2 ? { inis: yuvarla(this._derin) } : this.durum === 'kalkiyor' && this._mekikTam() ? this._mekikOlcu() : this.durum === 'cekiyor' && this._barfiksTam() ? { ust: yuvarla(this._enUst) } : null;
      if (!ek || this.bitmedi) return null;
      this.bitmedi = 1; return this._olay('bitmedi', t, { ...ek, minAci: Math.round(this._min), sure: yuvarla(t - this._bas) });
    }

    /** Gösterge: 0 (başlangıç) .. 1 (tam tekrar konumu). */
    _ilerleme() {
      if (this._aci == null || this.durum === 'bekle') return 0;
      if (this.tur === 'sinav') return kirp((this._inis || 0) * (this._kat || 1) / ESIK.sinav.inisTam);
      return kirp((this._kalkis || 0) / (this.tur === 'mekik' ? ESIK.mekik.sayilir : this._taban - ESIK.barfiks.ustu));
    }

    _ozet(t, olay, uyari) {
      if (this._ipucu && t - this._ipucuT > ESIK.ipucuSuresi) this._ipucu = '';
      let ipucu = this._ipucu;
      if (!ipucu && uyari) ipucu = uyari === 'kisi-yok' ? IPUCU.kisiYok : IPUCU.kisiKismi;
      if (!ipucu && this.durum === 'bekle') ipucu = IPUCU[this.tur + 'Basla'];
      return { sayi: this.sayi, yarim: this.yarim, iptal: this.iptal, gecersiz: this.gecersiz, acilmadi: this.acilmadi, durum: this.durum, aci: this._aci == null ? null : Math.round(this._aci),
        ilerleme: yuvarla(this._ilerleme()), olay: olay ? olay.tur : null, kusur: (olay && olay.kusur) || null, kurulus: (olay && olay.kurulus) || null, sinirda: !!(olay && olay.sinirda), uyari, ipucu };
    }

    /** Ellerin aralığı (omuz genişliğinin katı): sayılan tekrarların ortancası. Kamera görmediyse null. hata: KURULUS adı ya da ''. */
    kurulus() {
      const l = this._aralik, E = ESIK.durus.aralik[this.tur]; if (!E || l.length < 2 || l.length * 2 < this.sayi) return null;
      const a = yuvarla(l.slice().sort((x, y) => x - y)[l.length >> 1], 1); return { aralik: a, hata: a > E[1] ? 'el-genis' : a < E[0] ? 'el-dar' : '' };
    }
    /** Oturum sonu özeti (yalnız ekranda gösterilir; hiçbir yere yazılmaz). */
    ozet() {
      return { tur: this.tur, birim: BIRIM[this.tur], sayi: this.sayi, yarim: this.yarim, iptal: this.iptal, gecersiz: this.gecersiz, acilmadi: this.acilmadi, sinirda: this.sinirda, bitmedi: this.bitmedi, kusurlar: { ...this.kusurlar }, kurulus: this.kurulus(), gorulmeyen: Object.keys(this._gorulmeyen).filter((k) => this._gorulmeyen[k] * 2 > this.sayi),
        kayipSure: yuvarla(this.kayipSure + (this._kayipBas != null && this._son != null ? this._son - this._kayipBas : 0), 1), olaylar: this.olaylar.slice() };
    }
  }

  // ── Karede birden çok kişi: sayılacak olanı seçme ve modeli onda tutma ──
  const EKLEM = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  /** İki pozun uzaklığı: eklemlerin ortanca kayması / kişinin görüntüdeki boyu. Aynı kişide ardışık karelerde 0,2'nin altında, iki ayrı kişide 0,6'nın
   *  üstündedir. Modelin sağı ve solu karıştırdığı kareler için iki eşleme de denenir. */
  function pozUzak(a, b, en) {
    const kutu = (l) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const i of EKLEM) { const q = l[i]; x0 = Math.min(x0, q.x * en); x1 = Math.max(x1, q.x * en); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return Math.hypot(x1 - x0, y1 - y0); };
    const olc = (es) => { const l = EKLEM.map((i) => { const q = b[es ? (i % 2 ? i + 1 : i - 1) : i]; return Math.hypot((a[i].x - q.x) * en, a[i].y - q.y); }).sort((x, y) => x - y); return (l[5] + l[6]) / 2; };
    return Math.min(olc(false), olc(true)) / (Math.max(kutu(a), kutu(b)) || 1);
  }
  /**
   * Karedeki herkesi ayrı izler ve sayılacak kişiyi seçer: hareketin başlangıç konumunu kuran (sırtüstü, şınav duruşunda, bara asılı) ya da hareketi yapan kişi.
   * İkisi de öyleyse modelin zaten izlediği yeğlenir. Kimse konumunu kurmadıkça seçim yalnız modelin izlediğidir, hiçbir şeye karışılmaz. Sayım başlayıp
   * seçilen kişi hareket ettikten sonra başkasına geçilmez. Model aynı kişiyi iki kez bulabilir: gövdeleri üst üste duran pozlar tek kişidir (ayrı
   * kişilerin gövdeleri en az bir gövde boyu uzaktır).
   */
  class KisiSec {
    constructor(tur, { en = 16 / 9 } = {}) { this.tur = tur; this.en = en; this.izler = []; this.secili = null; this.izlenen = null; this.no = 0; this.sayimT = null; this.kalabalikT = -Infinity; this.atlama = null; }
    static ayni(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) < ESIK.kisi.ayni * Math.max(a.boy, b.boy); }
    /** Kesinleşmiş başkaları (yalnız sayılacak kişi belliyken ve az önce görülmüşken): sayılacak kişiyle AYNI ANDA birkaç kez görülmüş olmalı (kişinin kendi eski yeri başkası
     *  sanılmasın) ve ya model ona takılmış ya da aramaların en az yarısında, yakın boyda bulunmuş olmalı (ara sıra kişi sanılan eşya hesaba katılmaz). Yalnız aramada ve sayılan
     *  kişinin yerinde görünen poz onun bozuk ölçüsüdür. */
    digerleri(t) {
      const S = this.secili, E = ESIK.kisi; if (!S || S.konum === -Infinity || t - S.t > E.yitik) return [];
      return this.izler.filter((z) => z !== S && (z.yan.get(S) || 0) >= E.birlikte && (z.izl >= E.kesin || (!this._yerinde(S, z) && z.ara >= E.kesin && z.ara >= (this.no - z.ilk + 1) / 2 && z.boyO >= E.enKucuk * S.boyO)));
    }
    kisi(lm) {
      const G = Array.isArray(lm) && lm.length >= 29 && taraf(lm, GEREKLI[this.tur]).g >= ESIK.gorunurluk ? govdeOlcu(lm, this.en) : null; if (!G) return null;
      const el = [lm[15], lm[16]].filter((q) => gz(q) >= 0.3), uygun = this.tur === 'barfiks' ? el.length > 0 && el.every((q) => q.y < G.om.y) : Math.abs(G.dik) < ESIK.kisi.yatik; // bara asılı / gövdesi yatık
      // Hareketin iki ucu: mekikte yatık ve dik gövde (kalça yerdeyken), şınavda ve barfikste kolların uzun ve kısa hâli. sabit: hareket boyunca yerinden oynamayan nokta (kalça, eller).
      const eller = el.length ? { x: el.reduce((a, q) => a + q.x, 0) / el.length, y: el.reduce((a, q) => a + q.y, 0) / el.length } : null, kol = eller ? Math.abs(eller.y - G.om.y) / G.boy : NaN, [alt, ust] = ESIK.kisi.uclar[this.tur], v = this.tur !== 'mekik' ? (uygun ? kol : NaN) : G.ayak && (G.ayak.y - G.ka.y) / G.boy <= ESIK.mekik.ayaktaKalca ? G.dik : NaN;
      return { lm, boy: G.boy, uygun, uc: v <= alt ? 'alt' : v >= ust ? 'ust' : '', sabit: this.tur === 'mekik' ? G.ka : eller, x: (G.om.x + G.ka.x) / 2 * this.en, y: (G.om.y + G.ka.y) / 2 };
    }
    _yeni(p, t) { const z = { ...p, t, ilk: this.no, ara: 0, izl: 0, yan: new Map(), konum: -Infinity, sayac: new Sayac(this.tur, { en: this.en }) }; this.izler.push(z); return z; }
    /** pozlar: aramada bulunan herkes; H: modelin o an izlediği kişi (arama onu kaçırmış olabilir). Döner: sayılacak kişinin noktaları ya da null. */
    sec(pozlar, t, H = null) {
      const E = ESIK.kisi, ayni = KisiSec.ayni, uzak = (a, b) => pozUzak(a.lm, b.lm, this.en), h = H && (!this.izler.length || this.izler.some((z) => pozUzak(z.lm, H, this.en) <= E.yakin)) ? this.kisi(H) : null; this.no++;
      const P = (pozlar || []).map((lm) => this.kisi(lm)).filter(Boolean).sort((a, b) => b.boy - a.boy).map((p) => ({ ...p, ara: 1, izl: 0 }));
      if (h) { const i = P.findIndex((p) => uzak(p, h) <= E.yakin), j = i >= 0 ? i : P.findIndex((p) => ayni(p, h)); if (i >= 0) P[i] = { ...h, ara: 1, izl: 1 }; else if (j >= 0) P[j].izl = 1; else P.push({ ...h, ara: 0, izl: 1 }); } // ikisi tutuyorsa modelin ölçüsü daha iyidir
      const kilitli = () => this.sayimT != null && this.secili && this.secili.hareketT != null && t - this.secili.t <= E.kilit;
      this.izler = this.izler.filter((z) => t - z.t <= (z.izl >= E.kesin || z.ara >= E.kesin ? E.unutma : E.omur) || (z === this.secili && kilitli())); if (!this.izler.includes(this.secili)) this.secili = null;
      const cift = [], bosta = new Set(this.izler), alindi = new Set(), al = (z, p) => { bosta.delete(z); alindi.add(p); const { ara, izl, ...k } = p; Object.assign(z, k, { t }); z.ara += ara; z.izl += izl; if (izl) this.izlenen = z; };
      for (const z of this.izler) for (const p of P) { const d = uzak(z, p); if (d <= E.yakin) cift.push({ z, p, d }); }
      cift.sort((x, y) => x.d - y.d); for (const { z, p } of cift) if (bosta.has(z) && !alindi.has(p) && ![...alindi].some((q) => ayni(p, q))) al(z, p);
      for (const p of P) {
        if (alindi.has(p) || [...alindi].some((q) => ayni(p, q))) continue;
        const S = this.secili || this.izlenen; if (bosta.has(S) && this._yerinde(S, p)) al(S, p); else al(this._yeni(p, t), p); // sayılan kişinin yerinde bulunan, başkasına benzemeyen kişi odur
      }
      const gorunen = this.izler.filter((z) => z.t === t), sik = gorunen.filter((z) => z.ara + z.izl >= 2); for (const z of gorunen) { this._isle(z, t); for (const q of gorunen) if (q !== z) z.yan.set(q, (z.yan.get(q) || 0) + 1); } for (const z of gorunen) this._birles(z); if (sik.length > 1) this.kalabalikT = t;
      if (!kilitli()) {
        const S = this.secili, enBoy = Math.max(0, ...sik.map((z) => z.boyO)), z = sik.filter((q) => q.konum === t && q.boyO >= E.enKucuk * enBoy).sort((a, b) => Math.round((b.guven - a.guven) * 3) || (b === this.izlenen) - (a === this.izlenen) || (b.hareketT === t) - (a.hareketT === t) || b.boyO - a.boyO)[0];
        if (!S || S.konum === -Infinity) this.secili = z || (this.izler.includes(this.izlenen) ? this.izlenen : S || gorunen[0] || null);
        else if (z && z !== S && (t - S.konum > E.birakma || z.guven - S.guven > E.guvenFark || (this.sayimT != null && t - this.sayimT > E.durgun && z.hareketT === t))) this.secili = z; // sayım başladı, seçilen kişi hiç kıpırdamadı, başkası hareketi yapıyor
      }
      return this.secili && this.secili.t === t ? this.secili.lm : null;
    }
    /** İki arama arasında her karede: modelin izlediği kişi (kim olduğu, en yakın izden anlaşılır). Birden değişen yere üç kare sürerse inanılır: tek karelik bozuk ölçü izi bozmasın. */
    izle(lm, t) {
      const p = this.kisi(lm); if (!p) return; let z = null, en = ESIK.kisi.yakin; for (const q of this.izler) { const d = pozUzak(q.lm, lm, this.en); if (d <= en) { en = d; z = q; } }
      if (!z) {
        const A = this.atlama; this.atlama = { lm, t, n: A && t - A.t < 0.5 && pozUzak(A.lm, lm, this.en) <= ESIK.kisi.yakin ? A.n + 1 : 1 }; if (this.izler.length && this.atlama.n < 3) return;
        z = this.izler.includes(this.izlenen) && this._yerinde(this.izlenen, p) ? this.izlenen : this._yeni(p, t);
      }
      this.atlama = null; const once = z.t === t; Object.assign(z, p, { t }); this.izlenen = z; if (!once || z.islendi == null) this._isle(z, t); this._birles(z); if (!this.secili || this.secili.konum === -Infinity) this.secili = z;
    }
    /** Aynı yerde duran ama hiç aynı anda görülmemiş iki iz tek kişidir (duruşu birden değişince iz kopmuştur): eskisi yenisine katılır. */
    _birles(z) {
      for (const q of this.izler.slice()) {
        if (q === z || q.t >= z.t || z.yan.has(q) || !(this._yerinde(q, z) || this._yerinde(z, q))) continue;
        z.ara += q.ara; z.izl += q.izl; z.ilk = Math.min(z.ilk, q.ilk); z.konum = Math.max(z.konum, q.konum); z.hareketT = Math.max(z.hareketT ?? -Infinity, q.hareketT ?? -Infinity); if (z.hareketT === -Infinity) z.hareketT = undefined;
        z.alan = z.alan.map((v, i) => (i % 2 ? Math.max : Math.min)(v, q.alan[i])); for (const [k, n] of q.yan) { z.yan.set(k, (z.yan.get(k) || 0) + n); k.yan.set(z, (k.yan.get(z) || 0) + n); }
        this.izler = this.izler.filter((k) => k !== q); if (this.secili === q) this.secili = z; if (this.izlenen === q) this.izlenen = z;
      }
    }
    _yerinde(z, p) { const [a, b, c, d] = z.alan || [1, 0, 1, 0], x = p.x / this.en; return x >= a && x <= b && p.y >= c && p.y <= d; }
    /** Başlangıç konumunu kurdu mu, ya da (konumunda hiç durmadan) hareketi mi yapıyor? */
    _isle(z, t) {
      if (z.islendi === t) return; // aynı karede hem izlendi hem arandı
      const x = EKLEM.map((i) => z.lm[i].x), y = EKLEM.map((i) => z.lm[i].y), k = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)], dt = z.islendi == null ? Infinity : t - z.islendi, c = Math.min(1, dt / 8), w = 1 - Math.exp(-dt / 2); z.islendi = t;
      z.alan = k.map((v, i) => (i % 2 ? Math.max : Math.min)(v, z.alan ? z.alan[i] + (v - z.alan[i]) * c : v)); // hareket boyunca kapladığı yer [sol, sağ, üst, alt]: hemen genişler, yavaş daralır
      z.boyO = z.boyO == null ? z.boy : z.boyO + (z.boy - z.boyO) * w;
      z.guven = this.tur === 'mekik' ? 1 : z.guven == null ? +z.uygun : z.guven + (z.uygun - z.guven) * w; // duruşu harekete ne kadar süredir uyuyor (zıplarken kolunu kaldıran, barda asılı duran değildir)
      z.sayac.kare(z.lm, t); if (z.uc) z[z.uc] = { t, x: z.sabit.x, y: z.sabit.y };
      const { alt, ust } = z, gidipGeliyor = alt && ust && t - Math.min(alt.t, ust.t) <= ESIK.kisi.gidisGelis && Math.hypot((alt.x - ust.x) * this.en, alt.y - ust.y) <= ESIK.kisi.oynamaz[this.tur] * z.boy;
      if (gidipGeliyor || (z.sayac.olaylar.length && z.sayac.olaylar.at(-1).t > t - 0.1 && z.sayac.sayi)) z.hareketT = t; if (z.sayac.durum !== 'bekle' || gidipGeliyor) z.konum = t;
    }
  }

  /**
   * Modeli sayılacak kişide tutar. Ölçüyü kişi başına bir model verir (tek kişi izlerken en iyi ölçüyü o verir) ama kimi izleyeceğini kendi seçer: karede
   * ayakları tutan yardımcı ya da hakem varsa ona takılabilir. Bu yüzden ara sıra karedeki herkes aranır (arama). Sayılacak kişi belliyse ve yanında başkaları
   * olduğu kesinleştiyse onların üstü örtülür (perde), görüntü sayılacak kişinin olduğu yere kırpılır (bolge) ve model onda kalır. Karede tek kişi varsa
   * modelin sonucuna hiç dokunulmaz.
   *   aranacak(t) → [bosBolge(pozlar): bir kez de orada ara] → arama(pozlar, t, süre) → [bos: modele bir kare boş görüntü ver, eski kişiyi bıraksın]
   *   → [perde: örtülecek kişiler, bolge: verilecek bölge ya da null] → kare(lm, t)
   */
  class Takip {
    constructor(tur, { en = 16 / 9, canli = true } = {}) {
      this.en = en; this.canli = canli; this.secici = new KisiSec(tur, { en }); this.sayimda = !canli; this.asil = null; this.digerleri = []; this.komsular = []; this.yanlar = []; this.perde = []; this.bolge = null; this.bos = false;
      this.sonArama = -Infinity; this._sure = 0; this._supheli = false; this._kayip = null; this._ham = null; this._bolgeT = -Infinity; this._uyumsuz = 0; this.yonu = 0; this._tersT = null; this._tersSay = 0;
    }
    /** Bu karede herkes aransın mı? Canlıda arama işlemciyi en çok dörtte bir meşgul eder; sayım sürerken ve karede tek kişi varken hiç aranmaz. */
    aranacak(t) {
      const E = ESIK.takip, S = this.secici.secili, emin = !!S && t - S.konum <= E.emin, kalabalik = this.yanlar.length > 0 || t - this.secici.kalabalikT <= E.unutma;
      const ara = this._supheli ? E.supheli : !emin && kalabalik ? E.belirsiz : !emin || !this.sayimda ? E.arama : kalabalik ? E.yenile : Infinity;
      return t - this.sonArama >= (this.canli ? Math.max(ara, this._sure * E.yuk) : ara * E.video);
    }
    /** Yerde yatan küçük kişi, yanında ayakta biri varken gözden kaçabilir: konumunu kurmuş kimse yoksa ve bulunanların duruşu harekete uymuyorsa, boş bıraktıkları en geniş dikey bölge (yoksa null). */
    bosBolge(pozlar, t) {
      const K = [...(pozlar || []), this._ham].map((lm) => lm && this.secici.kisi(lm)).filter(Boolean), S = this.secici.secili; if (!K.length || K.some((k) => k.uygun) || (S && t - S.konum <= 0.5)) return null;
      const dolu = K.map((k) => this._aralik(k, [0, ...EKLEM], 0.15)).sort((a, b) => a[0] - b[0]); let x = 0, en = [0, 0];
      for (const [a, b] of [...dolu, [1, 1]]) { if (a - x > en[1] - en[0]) en = [x, a]; x = Math.max(x, b); }
      return en[1] - en[0] >= ESIK.takip.enDar ? { x: en[0], y: 0, w: en[1] - en[0], h: 1 } : null;
    }
    /** Kişinin verilen noktalarının görüntüde kapladığı yatay aralık; pay: gövde boyu cinsinden. */
    _aralik(k, noktalar, pay) { const x = noktalar.map((i) => k.lm[i].x), d = pay * k.boy / this.en; return [Math.min(...x) - d, Math.max(...x) + d]; }
    /**
     * Sayılacak kişiye ayrılan dikey bölge: iki yanındaki kişilerin gövdesine kadar. Üst üste duranlar (ayak tutan yardımcı, arkada duran) bölgeyi kesmez,
     * yalnız örtülür. Model kişinin yerini bölgeye göre bilir, bölge değişince onu yeniden bulması gerekir: bu yüzden bölge kişi sığdıkça ve içine başkası
     * girmedikçe aynı kalır.
     */
    _bolgeSec(t) {
      const S = this.secici.secili, D = this.secici.digerleri(t), eski = this.bolge, oyna = ESIK.takip.oyna; let a = 0, b = 1, giren = false;
      if (D.length) {
        const pay = 0.5 * S.boyO / this.en; // başı ve kolları da sığsın
        for (const z of D) {
          const [g0, g1] = this._aralik(z, [0, 11, 12, 23, 24], 0.3), g = (g0 + g1) / 2, solda = g1 <= S.alan[0] - pay, sagda = g0 >= S.alan[1] + pay;
          if (solda) a = Math.max(a, g1); else if (sagda) b = Math.min(b, g0); if (eski && (solda || sagda) && g > eski.x + oyna && g < eski.x + eski.w - oyna) giren = true;
        }
        if (eski ? !giren && S.alan[0] >= eski.x - oyna && S.alan[1] <= eski.x + eski.w + oyna : t - this._bolgeT < 2) return;
      }
      const yeni = (a > 0 || b < 1) && b - a >= ESIK.takip.enDar ? { x: a, y: 0, w: b - a, h: 1 } : null; if (!eski && !yeni) return;
      this.bolge = yeni; this.bos = true; this._bolgeT = t;
    }
    arama(pozlar, t, sure = 0) {
      this.sonArama = t; this._sure = sure; this._supheli = false; if (this.sayimda) this.secici.sayimT ??= t;
      if (this.yonu && pozlar) pozlar = pozlar.filter((p) => !this._tersMi(p)); if (this.yanlar.length) pozlar = this._yanAyir(pozlar);
      const H = this._ham && !this._yanMi(this._ham) && !(this.yonu && this._tersMi(this._ham)) ? this._ham : null, lm = this.secici.sec(pozlar, t, H); if (lm) this.asil = { lm, t };
      this.digerleri = this.secici.digerleri(t).map((z) => z.lm).filter((d) => !this._komsuMu(d)); this._perdeKur(); this._bolgeSec(t);
      // Aramada bulunan yeri ile modelin izlediği yer iki kez üst üste tutmuyorsa model bozuk bir ölçüye takılmıştır: bıraktırılır, kişiyi yeniden bulur.
      if (!lm || !H || !this.perde.length || pozUzak(lm, H, this.en) <= ESIK.kisi.yakin) this._uyumsuz = 0; else if (++this._uyumsuz > 1) { this._uyumsuz = 0; this.bos = true; } else this._supheli = true;
    }
    get supheli() { return this._supheli; }
    _komsuMu(d) { return this.komsular.some((k) => pozUzak(k, d, this.en) <= ESIK.kisi.yakin); }
    /** Grupta: yandaki kişilerin son ölçüleri (bu bölmeye göre). Onları kendi modelleri izlediğinden aranmaları gerekmez; her karede örtülürler. */
    komsu(pozlar) { this.komsular = pozlar; this.digerleri = this.digerleri.filter((d) => !this._komsuMu(d)); this._perdeKur(); }
    _perdeKur() { this.perde = [...this.digerleri, ...this.komsular, ...this.yanlar.map((y) => y.lm)]; return this.perde; }
    /** lm, sayılacak kişiden çok yanında duran (sayılmayacak) kişiye mi benziyor? */
    _yanMi(lm, yanlar = this.yanlar) { const A = this.asil; return yanlar.some((y) => { const d = pozUzak(lm, y.lm, this.en); return d <= ESIK.kisi.yakin && (!A || d < pozUzak(lm, A.lm, this.en)); }); }
    /** Aramada bulunanlardan yanda duranlar ayrılır (yerleri tazelenir), kalanlar döner. Dört aramada görünmeyen gitmiştir, artık örtülmez. */
    _yanAyir(pozlar) {
      const kalan = [...(pozlar || [])];
      for (const y of this.yanlar) { let i = -1, en = Infinity; kalan.forEach((p, k) => { const d = pozUzak(p, y.lm, this.en); if (d < en && this._yanMi(p, [y])) { en = d; i = k; } }); if (i >= 0) { y.lm = kalan.splice(i, 1)[0]; y.yok = 0; } else y.yok++; }
      this.yanlar = this.yanlar.filter((y) => y.yok < 4); return kalan;
    }
    /**
     * Yerleşimde bulunan kişi: model ilk karede başkasına takılırsa anlaşılır. Önceki gruptan kalan model eski yerini bir kare boş görüntüyle bırakır.
     * yanlar: aynı yerde duran ama sayılmayacak kişiler (mekikte ayak tutan yardımcı, hakem): baştan örtülür, aramalarda yerleri tazelenir.
     * yonu: kişinin başı hangi yanda (yerleşimdeki bakışların çoğuna göre; -1 sol, 1 sağ, 0 bilinmiyor). Model ara sıra yatan kişiyi ters tutar (baş ile ayak yer değiştirir) ve öyle kalır.
     */
    basla(lm, t, yanlar = [], yonu = 0) { this.asil = lm ? { lm, t } : null; this.bos = true; this.yonu = yonu; this._tersT = null; this._tersSay = 0; this.yanlar = yanlar.map((y) => ({ lm: y, yok: 0 })); this._perdeKur(); }
    /** Bölmesi değişen kişi: yeni bölmeye göre yeniden kurulmuş izleyici. cevir: eski bölmedeki noktaları yenisine çevirir. */
    tasi(en, cevir) { const T = new Takip(this.secici.tur, { en, canli: this.canli }), A = this.asil; T.sayimda = this.sayimda; T.basla(A && cevir(A.lm), A ? A.t : 0, this.yanlar.map((y) => cevir(y.lm)), this.yonu); return T; }
    _tersMi(lm) { const G = govdeOlcu(lm, this.en); return !!G && (G.om.x - G.ka.x) * this.en / G.boy * this.yonu < -0.5; }
    /** lm: modelin bu karedeki sonucu ya da null. Döner: sayılacak kişinin noktaları; model başkasındaysa null. */
    kare(lm, t) {
      const Y = ESIK.kisi.yakin, A = this.asil, D = this._perdeKur(); this._ham = lm; this.bos = false; // yanında başkası duran kişide model ona kayabilir: örtü hep durur
      if (!lm) { this._kayip ??= t; if (D.length && t - this._kayip > 0.2) this._supheli = true; return null; }
      if (this.yonu && this._tersMi(lm)) { // kişiyi ters tutuyor: bıraktırılır; beş denemede düzelmezse yön bilgisi yanlıştır, vazgeçilir
        this._tersT ??= t; if (t - this._tersT > 0.25) { this.bos = this._supheli = true; this._tersT = null; if (++this._tersSay > 5) this.yonu = 0; } return null;
      }
      this._tersT = null;
      const uA = A ? pozUzak(lm, A.lm, this.en) : 0, atladi = uA > Y && t - A.t < ESIK.kisi.omur;
      if (D.length) {
        const uD = Math.min(...D.map((d) => pozUzak(lm, d, this.en))); if (uD < uA && uD <= Y) { this.bos = this._supheli = true; return null; } // model başkasını izliyor
        if (atladi && !this.bolge) { this._supheli = true; return null; }
      } else if (atladi) this._supheli = true; // birden başka yere atladı: karede başkası mı var?
      this._kayip = null; this.asil = { lm, t }; this.secici.izle(lm, t); return lm;
    }
  }

  // ── Çoklu kişi: görüntü eşit bölmelere ayrılır, her bölmede tek kişi aranır (sıra karışmaz, uzaktaki kişi büyütülür) ──
  /** duzen: 'yan' (sütunlar) | 'alt' (satırlar) | 'izgara' (iki sıra). Sıra ekranda soldan sağa, yukarıdan aşağıya; ayna görüntüde sütunlar ters. */
  function bolmeler(kisi, duzen, ayna = false) {
    const satir = duzen === 'alt' ? kisi : duzen === 'izgara' && kisi > 1 ? 2 : 1, sutun = Math.ceil(kisi / satir);
    return Array.from({ length: kisi }, (_, i) => {
      const r = Math.floor(i / sutun), c = i % sutun;
      return { x: (ayna ? sutun - 1 - c : c) / sutun, y: r / satir, w: 1 / sutun, h: 1 / satir };
    });
  }
  /** Bölme içindeki noktaları bütün görüntünün oranına çevirir. */
  const bolmedenCikar = (lm, b) => lm.map((p) => ({ ...p, x: b.x + p.x * b.w, y: b.y + p.y * b.h }));

  // ── Kadraj yardımı ──
  /**
   * Kişinin bölme içindeki yeri sayıma uygun mu? lm bölmeye göre (0..1), en: bölmenin en/boy oranı. null: uygun.
   * Şınav ve barfiks yandan, çaprazdan ve önden sayılır; mekikte tam ayak ucundan bakan kamera gövdeyi kısa gördüğü için uyarılır ('onden').
   */
  function kadraj(lm, tur, en = 1) {
    if (!lm) return 'yok';
    const l = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, ...(tur === 'barfiks' ? [] : [27, 28])].filter((i) => gz(lm[i]) >= 0.4).map((i) => lm[i]);
    if (l.length < 6) return 'eksik';
    const x = l.map((q) => q.x), y = l.map((q) => q.y), w = Math.max(...x) - Math.min(...x), h = Math.max(...y) - Math.min(...y);
    if (Math.min(...x) < 0.01 || Math.max(...x) > 0.99 || Math.min(...y) < 0.005 || Math.max(...y) > 0.995) return 'tasiyor';
    if (Math.max(w, h) < 0.3) return 'uzak';
    if (tur === 'mekik') { const G = govdeOlcu(lm, en); if (G && G.yon > 0.85) return 'onden'; }
    return null;
  }

  /** Eklemi seçilmediği için bu karede taranamayan hatalar. */
  function bakisEksik(lm, tur) {
    const E = ESIK.durus, en = (l) => Math.max(...l.map((q) => Math.min(...q.map((i) => gz(lm[i])))));
    if (tur === 'sinav') return en([[23, 25, 27], [24, 26, 28]]) < E.gor ? ['kalça', 'diz'] : [];
    if (tur === 'mekik') return [...(en([[27], [28]]) < ESIK.gorunurluk ? ['ayak', 'diz'] : []), ...(en([[15], [16]]) < ESIK.gorunurluk ? ['el'] : [])];
    return en([[25], [26]]) < E.gorBacak ? ['bacak'] : [];
  }
  /**
   * Kamera kişiye göre nerede? Tek kareden, yalnız eklemlerden. Yandan bakışta gövde uzun, omuzlar kısa görünür; karşıdan bakışta tersi: görünen omuz genişliğinin payı yönü verir. Hangi
   * uçta olduğu omuzların sırasından (kişinin solu görüntüde sağda mı) anlaşılır. k: gövde boyu / omuz genişliği; asılı kişide gövde uzar, omuzlar daralır.
   * Döner: { aci: 0 yandan … 90 karşıdan (derece), egim: bakışın yatayla açısı (şınavda ve mekikte yukarıdan, barfikste + alttan − yukarıdan), uc: 'bas' | 'ayak' (barfikste
   * 'yuz' | 'sirt') | '' (yandan), sag: kişinin başı (barfikste yüzü) görüntüde sağda mı, eksik: eklemi seçilmediği için taranamayan hatalar, kollar: iki el ve iki omuz seçiliyor mu } ya da null.
   */
  function bakis(lm, tur, en = 1, k = tur === 'barfiks' ? ESIK.omuzAsili : ESIK.omuzGovde) {
    if (!Array.isArray(lm) || lm.length < 29 || [11, 12, 23, 24].some((i) => gz(lm[i]) < 0.3)) return null;
    const asili = tur === 'barfiks', eksik = bakisEksik(lm, tur), sx = (lm[11].x - lm[12].x) * en * k, sy = (lm[11].y - lm[12].y) * k, gx = (lm[11].x + lm[12].x - lm[23].x - lm[24].x) / 2 * en, gy = (lm[11].y + lm[12].y - lm[23].y - lm[24].y) / 2;
    const S = asili ? Math.hypot(gx, gy) : Math.hypot(gx, sx); if (!S) return null;
    const kollar = [11, 12, 15, 16].every((i) => gz(lm[i]) >= ESIK.gorunurluk), aci2 = derece(Math.abs(sx) / S), r = aci2 * Math.PI / 180, on = (sx > 0) === (tur !== 'mekik'), sag = asili ? lm[0].x > (lm[11].x + lm[12].x) / 2 : gx > 0, uc = aci2 <= ESIK.bakis.yandan ? '' : on ? (asili ? 'yuz' : 'bas') : asili ? 'sirt' : 'ayak';
    // Barfikste kameraya yakın omuz yukarıda görünüyorsa kamera alttan bakar (yüzü sağa dönük kişinin sağ omzu yakındır); karşıdan bakışta omuzlardan anlaşılmaz.
    if (asili) return { aci: aci2, egim: aci2 < 60 ? derece((sag ? sy : -sy) / S / Math.cos(r)) : 0, uc, sag, eksik, kollar };
    // Boyuna düşey parça: mekikte yatan gövde. Şınavda gövde 17° eğik durduğundan yere basan el ile ayağın farkı (araları gövdenin 2,6 katı); ayaklar gövdenin arkasında kalmışsa gövde, eğikliği düşülerek.
    const y = (l) => { const g = l.filter((i) => gz(lm[i]) >= 0.5); return g.length ? g.reduce((q, i) => q + lm[i].y, 0) / g.length : NaN; }, yer = Math.abs(y([15, 16]) - y([27, 28])) / 2.6 / S;
    const boyuna = tur === 'mekik' ? Math.abs(gy) / S : Number.isFinite(yer) ? yer : on ? Math.sin(Math.max(0, Math.asin(Math.max(-1, Math.min(1, gy / S))) + 0.3)) : 0;
    return { aci: aci2, egim: derece(Math.abs(sy) / S * Math.cos(r) + boyuna * Math.sin(r)), uc, sag, eksik, kollar };
  }

  /** Birkaç karenin bakis() ölçüleri → tek ölçü (açı ve eğim ortanca, uç ve yön çoğunluk); ölçü yoksa null. */
  function bakisOrtanca(l) {
    l = l.filter(Boolean); if (!l.length) return null; const orta = (f) => l.map(f).sort((x, y) => x - y)[l.length >> 1], cok = (f) => { const m = new Map(); for (const x of l) m.set(f(x), (m.get(f(x)) || 0) + 1); return [...m].sort((x, y) => y[1] - x[1])[0][0]; };
    const eksik = [...new Set(l.flatMap((x) => x.eksik))].filter((a) => l.filter((x) => x.eksik.includes(a)).length * 2 > l.length);
    return { aci: orta((x) => x.aci), egim: orta((x) => x.egim), uc: cok((x) => x.uc), sag: cok((x) => x.sag), eksik, kollar: cok((x) => x.kollar) };
  }
  /**
   * Buradan neler görülür? b: bakis() çıktısı. Sınırlar, üç boyutlu örnek insana 13 yönden ve 5 yükseklikten bakılarak seçildi (testi: cekirdek.cjs, "kameranın yeri").
   * Döner: { ad: 'yandan' …, duzey: 'iyi' (sayar, bütün duruş hatalarını görür) | 'orta' (sayar, gorulmeyen: göremediği hatalar) | 'zayif' (sayım da şaşabilir), gorulmeyen, oneri, soyle }.
   */
  function gorus(b, tur) {
    const E = ESIK.bakis, asili = tur === 'barfiks', karsi = b.aci > E.capraz, ad = b.aci <= E.yandan ? 'yandan' : !karsi ? 'çaprazdan' : { bas: 'baş tarafından', ayak: 'ayak ucundan', yuz: 'önden', sirt: 'arkadan' }[b.uc];
    const yuksek = tur === 'sinav' && b.egim > E.yuksek, yerden = tur === 'sinav' ? (b.aci > E.bacak || yuksek ? ['kalça', 'diz'] : []) : tur === 'mekik' ? (b.aci > E.el ? ['el', 'diz'] : []) : b.aci > E.salinim ? ['sallanma', 'bacak'] : [], gorulmeyen = [...new Set([...yerden, ...(b.eksik || [])])];
    const zayif = asili ? b.egim > E.alttan[+(b.aci < E.yandan)] : b.uc === 'ayak' ? b.egim > E.ayakUcu[+(b.aci > E.ayakUcu[0]) + 1] : tur === 'sinav' && b.aci > E.karsiYuksek[0] && b.egim > E.karsiYuksek[1], duzey = zayif ? 'zayif' : gorulmeyen.length ? 'orta' : 'iyi';
    const alcalt = !asili && yuksek && b.aci <= E.bacak && !zayif, [oneri, soyle] = duzey === 'iyi' ? ['', ''] : zayif ? (asili ? ['Kamera alttan bakıyor, sayım şaşabilir. Yükseltin ya da barın karşısına alın.', 'Kamerayı yükselt'] : b.uc === 'bas' ? ['Kamera karşıdan ve yukarıdan bakıyor, göğsün inişi kısa görünür. Alçaltın ya da kişinin yanına alın.', 'Kamerayı alçalt'] : ['Buradan sayım şaşabilir. Kamerayı kişinin yanına alın.', 'Kamerayı yana al'])
      : alcalt ? ['Kalça ve dizleri görmesi için kamerayı alçaltın.', 'Kamerayı alçalt'] : !yerden.length ? [{ sinav: 'Bacaklar seçilmiyor.', mekik: b.eksik.includes('el') ? 'Eller seçilmiyor.' : 'Ayaklar seçilmiyor.', barfiks: 'Bacaklar seçilmiyor.' }[tur] + ' Bütün vücut görüntüye girsin.', 'Bütün vücut görünmüyor'] : [{ sinav: 'Kalça ve dizleri görmesi için kamerayı kişinin yanına alın.', mekik: 'Elleri ve dizleri görmesi için kamerayı kişinin yanına alın.', barfiks: 'Sallanmayı da görmesi için kamerayı yana alın.' }[tur], 'Kamerayı yana al'];
    // Kameranın yerini kötü yapmayan ek ölçüler: yandan bakan kamera ellerin aralığını, karşıdan bakan başın duruşunu göremez.
    const ekYok = [...(tur === 'sinav' && b.aci > E.bas ? ['baş'] : []), ...(tur !== 'mekik' && (b.aci < E.aralik || !b.kollar) ? ['aralık'] : [])]; return { ad, duzey, gorulmeyen, ekYok, oneri, soyle };
  }

  /** Kameranın yerinden taranan hatalar, sayımdan başka: [ad, ekrandaki adı]. */
  const TARANAN = Object.freeze({ sinav: [['kalça', 'Kalça'], ['diz', 'Diz'], ['baş', 'Baş'], ['aralık', 'El aralığı']], mekik: [['ayak', 'Ayak'], ['el', 'El'], ['diz', 'Diz']], barfiks: [['sallanma', 'Sallanma'], ['bacak', 'Bacak'], ['aralık', 'El aralığı']] });
  /** Sonuç kartında ve karnede: ellerin aralığı. k: Sayac.kurulus() çıktısı. */
  const kurulusMetni = (k) => (k ? `omuz genişliğinin ${String(k.aralik).replace('.', ',')} katı` : ''), kurulusSinir = (tur, hata) => `${hata === 'el-genis' ? 'en çok' : 'en az'} ${String(ESIK.durus.aralik[tur][+(hata === 'el-genis')]).replace('.', ',')} katı olmalı`;

  /** Kameranın yeri (hazırlık ekranlarında yazılır). n: aynı anda sayılan kişi. */
  function yerMetni(tur, n = 1) {
    if (tur === 'barfiks') return `${n > 1 ? 'Kamerayı barın' : 'Telefonu barın'} karşısına ya da arkasına, 1–\u20602 metre yükseğe koyun. Bar ve ${n > 1 ? 'herkesin kolları' : 'bütün kollar'} görünsün.`;
    if (tur === 'sinav') return n > 1 ? 'Kamerayı yana, 1–\u20602 metre yükseğe koyun. Herkes görünsün, kimse öbürünün önünü kapatmasın.' : 'Telefonu kişinin yanına, 2–\u20603 metre uzağa koyun. Bütün vücut görünsün.';
    return n > 1 ? 'Kamerayı yana ya da çapraza koyun, herkes görünsün. Ayak tutanlar sayılmaz.' : 'Telefonu kişinin yanına, 2–\u20603 metre uzağa koyun. Bütün vücut görünsün. Ayak tutan sayılmaz.';
  }

  /** Sonuç notu: kameranın yerinden taranamayan hatalar. kimler: ['3', '5'] (grupta) ya da boş. */
  const GORUS_ADI = { kalça: 'kalça', diz: 'diz', el: 'el', ayak: 'ayak', sallanma: 'sallanma', bacak: 'bacaktan hız alma' };
  const sirala = (l) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ve ${l[l.length - 1]}`;
  const gorusNotu = (l, kimler = []) => (l.length ? `Kameranın yerinden ${sirala(l.map((x) => GORUS_ADI[x]))} hataları ${kimler.length ? `şu numaralarda taranamadı: ${kimler.join(', ')}` : 'taranamadı'}.` : '');

  // ── Tekrarın nedeni ve ölçüsü (tekrar izleme ekranı) ──
  const yuzde = (v) => '%' + Math.round(v * 100);
  /** Olay → { neden, kisa, olcutler: [{ ad, olculen, gereken, tamam }] }. Ölçüler sayacın o tekrarda kullandığı değerlerdir. */
  function aciklama(o, tur) {
    const m = [], ekle = (ad, olculen, gereken, tamam) => m.push({ ad, olculen, gereken, tamam }), E = ESIK[tur];
    if (['yarim', 'sayildi', 'durus', 'bitmedi'].includes(o.tur)) {
      if (tur === 'sinav' && o.inis != null) {
        ekle('Göğsün inişi', yuzde(o.inis), 'en az ' + yuzde(E.inisTam), o.inis >= E.inisTam);
        ekle('Kolların bükülmesi', o.kolDuz ? 'düz kaldı' : o.minAci <= E.dirsekEn ? o.minAci + '°' : 'büküldü', `dirsek en çok ${E.dirsekEn}°`, !o.kolDuz);
        if (o.tur === 'durus') ekle('Gövdenin eğimi', o.govde + '°', `en çok ${E.govdeEgimTekrar}°`, o.govde <= E.govdeEgimTekrar);
      } else if (tur === 'mekik' && o.kalkis != null) {
        ekle('Gövdenin kalkışı', o.kalkis + '°', `en az ${E.sayilir}°`, o.kalkis >= E.sayilir);
        if (o.kalkis >= E.sayilir && o.kalkis < E.kalkisTam && o.diklik != null) ekle('Gövdenin dikliği', o.diklik + '°', `en az ${E.tepeEn}°`, o.diklik >= E.tepeEn);
      } else if (tur === 'barfiks' && o.ust != null) {
        ekle('Çenenin bara uzaklığı', o.ust <= E.kesin ? 'barın üstünde' : o.ust <= E.ustu ? 'bar hizasında' : yuzde(o.ust - E.ustu) + ' altında', 'barın üstünde', o.ust <= E.ustu);
        if (o.kolDuz) ekle('Kolların bükülmesi', 'düz kaldı', `dirsek en çok ${E.dirsekEn}°`, false);
      }
    } else if (o.tur === 'acilmadi') {
      if (tur === 'mekik') ekle('Yere yatış', `${Math.ceil(o.kalan)}° kalkık kaldı`, `en çok ${E.donus}°`, false);
      else if (o.kalan <= E.donus && o.acik) ekle(tur === 'sinav' ? 'Yukarıda dirseğin açılması' : 'Aşağıda dirseğin açılması', o.acik + '°', `en az ${E.donusAci}°`, false);
      else ekle(tur === 'sinav' ? 'Yukarıda kolların açılması' : 'Aşağıda kolların açılması', yuzde(o.kalan) + ' eksik', 'en çok ' + yuzde(E.donus), false);
    } else if (o.tur === 'uzun') ekle('Tekrarın süresi', String(o.sure).replace('.', ',') + ' sn', `en çok ${(tur === 'mekik' && o.sure > E.enUzun) ? E.enUzun : ESIK.enUzunTekrar} sn`, false);
    const olculdu = m.find((x) => !x.tamam), Y = ESIK.durus;
    for (const { ad, deger: v } of o.durus || []) {
      const [b, olculen, gereken] = { 'diz-yerde': ['Dizin açısı', Math.round(v) + '°', `en az ${Y.dizAz}°`], 'kalca-dusuk': ['Kalçanın sarkması', yuzde(v), 'en çok ' + yuzde(Y.kalca)], 'kalca-yuksek': ['Kalçanın kalkması', yuzde(-v), 'en çok ' + yuzde(Y.kalca)], 'diz-duz': ['Dizin açısı', Math.round(v) + '°', `en çok ${Y.dizDuz}°`],
        'bas-dusuk': ['Başın öne eğilmesi', Math.round(v) + '°', `en çok ${Y.bas[1]}°`], 'bas-yuksek': ['Başın geriye kalkması', Math.round(Y.bas[0] - v) + '°', 'yok'],
        'ayak-kalkik': ['Ayağın kalkması', yuzde(v), 'en çok ' + yuzde(Y.ayak)], 'el-ayrildi': ['Elin başa uzaklığı', yuzde(v), 'en çok ' + yuzde(Y.el)], sallanma: ['Gövdenin salınımı', yuzde(v), 'en çok ' + yuzde(Y.salinim)], 'bacak-cekme': ['Uyluğun yukarı çekilmesi', yuzde(v), 'en çok ' + yuzde(1 - Y.uyluk)] }[ad]; ekle(b, olculen, gereken, false);
    }
    const neden = o.az ? (o.tur === 'yarim' ? { sinav: 'Az farkla tam inmedi', mekik: 'Az farkla tam kalkmadı', barfiks: 'Çene barı az farkla geçmedi' } : { sinav: 'Kollar az farkla açılmadı', mekik: 'Az farkla tam yatmadı', barfiks: 'Kollar az farkla açılmadı' })[tur] : o.tur === 'yarim' ? (olculdu && /bükülme/.test(olculdu.ad) ? 'Kollar bükülmedi' : { sinav: 'Tam inmedi', mekik: 'Tam kalkmadı', barfiks: 'Çene barı geçmedi' }[tur])
      : o.tur === 'acilmadi' ? (tur === 'mekik' ? 'Yere tam yatmadı' : 'Kollar tam açılmadı')
        : o.tur === 'bitmedi' ? 'Süre bitince yarıda kaldı' : o.tur === 'durus' ? (tur === 'mekik' ? 'Ayağa kalktı' : 'Gövde yatay değildi') : o.tur === 'uzun' ? 'Tekrar çok uzun sürdü' : o.tur === 'iptal' ? (o.sicrama ? 'Görüntü karıştı' : 'Kişi görüntüden çıktı')
          : o.kusur ? `Sayıldı, ${(o.kusurlar || [o.kusur]).map((k) => KUSUR[k].ad.toLocaleLowerCase('tr')).join(', ')}` : o.oynak ? 'Sayıldı, görüntü karışıktı' : o.sinirda ? 'Sınırda sayıldı' : 'Sayıldı';
    const kisa = neden.replace(/^Sayıldı, /, '').replace('Sınırda sayıldı', 'Sınırda'); return { neden, kisa: kisa[0].toLocaleUpperCase('tr') + kisa.slice(1), olcutler: m };
  }

  /**
   * Kamera neye bakar: ekranda gösterilen ölçütler, eşiklerin kendisinden yazılır (yazı ile hesap ayrışmasın). say: tekrarın sayılması için gerekenler; uyar: tekrar
   * sayılır, hata hakeme gösterilir. Her satır [eklem, ölçüt].
   */
  function kurallar(tur) {
    const S = ESIK.sinav, M = ESIK.mekik, B = ESIK.barfiks, D = ESIK.durus, kat = (x) => String(x).replace('.', ',');
    return {
      sinav: { say: [['Omuz', `Üstteki yüksekliğinin en az ${yuzde(S.inisTam)} kadarı iner.`], ['Dirsek', `İnişte en çok ${S.dirsekEn}°’ye bükülür, çıkışta en az ${S.donusAci}°’ye açılır.`], ['Gövde', 'Yere yatıktır; ayakta ya da çömelerek yapılan hareket sayılmaz.']],
        uyar: [['Kalça', `Omuz–ayak doğrusundan boyun ${yuzde(D.kalca)} kadarından çok sarkarsa ya da kalkarsa.`], ['Diz', `Yere değerse (diz açısı ${D.dizAz}°’nin altındaysa).`], ['Baş', `Sırtın doğrultusundan ${D.bas[1]}°’den çok öne düşerse ya da geriye kalkarsa.`], ['El', `İki elin arası omuz genişliğinin ${kat(D.aralik.sinav[1])} katını aşarsa ya da ${kat(D.aralik.sinav[0])} katından az kalırsa. Yandan bakan kamera göremez, hafif çapraza alın.`]] },
      mekik: { say: [['Gövde', `Yerden en az ${M.kalkisTam}° kalkar; dikleşmişse ${M.sayilir}° de yeter.`], ['Sırt', `Yeniden yere yatar (en çok ${M.donus}° kalkık).`]],
        uyar: [['Sırt', 'Yere az kalmış ama değmemişse.'], ['Ayak', `Yerden, gövde boyunun ${yuzde(D.ayak)} kadarından çok kalkarsa.`], ['El', 'Baştan ayrılırsa.'], ['Diz', `Düzse (${D.dizDuz}°’den çok açıksa). Sayım, dizler bükülünce kendiliğinden başlar.`]] },
      barfiks: { say: [['Çene', 'Bar hizasını geçer.'], ['Dirsek', `Yukarıda en çok ${B.dirsekEn}°’ye bükülür, aşağıda en az ${B.donusAci}°’ye açılır.`]],
        uyar: [['Gövde', `Gövde boyunun ${yuzde(D.salinim)} kadarından çok sallanırsa.`], ['Bacak', 'Çekerken dizler karna doğru çekilip hız alınırsa.'], ['El', `İki elin arası omuz genişliğinin ${kat(D.aralik.barfiks[1])} katını aşarsa ya da ${kat(D.aralik.barfiks[0])} katından az kalırsa. Yandan bakan kamera göremez.`]] },
      kosu: { say: [['Bitiş', 'Karşıdan bakan kamerada ayak, yandan bakanda kalça çizgiyi geçer.'], ['Numara', 'Yelekteki numara art arda en az iki kez aynı okunur.'], ['Tur', 'Aynı numara 15 saniyeden kısa arayla yeniden geçerse tur sayılmaz.']],
        uyar: [['Tur süresi', 'Kişinin öteki turlarından çok kısaysa (kestirme) ya da çok uzunsa (kaçan geçiş).'], ['Numara', 'Okunamayan geçiş hakeme bırakılır; tek kişiye uyuyorsa numarası önerilir.']] },
    }[tur];
  }

  /** Bu hızla süre sonunda beklenen sayı (son 20 sn'nin temposu). Yeterli veri yoksa null. */
  function tahmin(olaylar, t, sure) {
    const s = (olaylar || []).filter((o) => o.tur === 'sayildi'), p = s.filter((o) => o.t > t - 20);
    if (t < 10 || p.length < 4 || !(sure > t)) return null;
    // Hız tekrarlar arası süreden bulunur; son tekrardan beri durulduysa o süre de katılır.
    const aralik = Math.max((p[p.length - 1].t - p[0].t) / (p.length - 1), (t - p[0].t) / p.length);
    return Math.round(s.length + (sure - t) / aralik);
  }

  // ── Elle sayımla karşılaştırma ──
  /** kayitlar: [{ kamera, elle }] → adet, birebir, ±1, ortalama mutlak fark, yön. */
  function dogruluk(kayitlar) {
    const f = (kayitlar || []).filter((k) => Number.isInteger(k.kamera) && Number.isInteger(k.elle) && k.elle >= 0).map((k) => k.kamera - k.elle);
    const say = (fn) => f.filter(fn).length;
    return { adet: f.length, birebir: say((x) => x === 0), birIcinde: say((x) => Math.abs(x) <= 1), fazla: say((x) => x > 0), eksik: say((x) => x < 0),
      ortFark: f.length ? yuvarla(f.reduce((a, x) => a + Math.abs(x), 0) / f.length) : null, enFazlaFark: f.length ? Math.max(...f.map(Math.abs)) : null };
  }
  /** Tekrar hızı: ortalama süre ve ilk/son yarının dakikadaki tekrarı. */
  function tempo(olaylar, sure) {
    const s = (olaylar || []).filter((o) => o.tur === 'sayildi');
    if (!s.length || !(sure > 0)) return null;
    const ilk = s.filter((o) => o.t <= sure / 2).length;
    return { ortSure: yuvarla(s.reduce((a, o) => a + o.sure, 0) / s.length, 1), dakikada: Math.round(s.length / sure * 60), ilkYari: ilk, sonYari: s.length - ilk };
  }

  return { KURULUS, kurulusMetni, kurulusSinir, bolmeler, bolmedenCikar, kadraj, bakis, bakisOrtanca, gorus, gorusNotu, sirala, TARANAN, govdeOlcu, yerMetni, aciklama, kurallar, tahmin, kalcaSapma, dogruluk, tempo, ESIK, N, BIRIM, IPUCU, KUSUR, SOYLE, aci, egim, taraf, parlaklik, Sayac, pozUzak, KisiSec, Takip };
});
