#!/usr/bin/env node
// Söylenen söz doğru anlaşılıyor mu (js/770–779). Tarayıcısızdır (sanal/), saat sınamanın elindedir. Yeni söylenen söz önce buraya yazılır.
//
//   vakit     başka zamanı anlatan söz şimdi iş yaptırmaz ("8'de yola çıkıyoruz", "dün yola çıktık"); az önceki saat şimdidir
//   cevap     uygulamanın sorusuna verilen cevap: evet, hayır, belli değil (yeniden sorulur) ya da cevap değil (başka bir iş)
//   haber     "komutana … bildir": konvoya olay bildirimi mi, mesaj mı; kime, hangi sözle, şimdi mi
//   ugra      durak ve mola yeri: "Opet'e uğrayalım", "yarım saat sonra mola verelim", "Shell'den vazgeç" (776)
//   yol       yolu sesle seçme: "otoyola girmeyelim", "Ilgaz'a eski yoldan gidelim" (778); yoldaki sorular, iki adımlı mesaj (779)
//   kisa      kısa sorular: "kaç km", "geldik mi", "beşe yetişir miyiz", "sıradaki ilçe"; "tamam", "sus" (779 asKisaSoru)
//   komutan   "tabur komutanına", "1'inci bölük komutanına", "Murat komutana": rehberden kim; birden çoksa adı sorulur
//
// Koş: node sinama/sozler.mjs [--bolum=vakit,cevap]   (≈3 sn)
// Eski kodla: KAYNAK=<başka sürümün kaynak/js klasörü> node sinama/sozler.mjs
import { Dunya, j } from './sanal/dunya.mjs';

// [telefonun saati, beklenen komut, sözler (/ ile ayrı)]
const VAKIT = [
  [
    '14:00',
    'sonraya',
    `8'de yola çıkıyoruz / sabah altıda yola çıkıyoruz / sekizde yola çıkıyoruz / 8'de iki araç yola çıkıyoruz /
    8'de hep birlikte yola çıkıyoruz / 8'de yedi araçla yola çıkıyoruz / sabah erkenden yola çıkıyoruz / akşam üstü yola çıkıyoruz /
    öğle vakti yola çıkıyoruz / sabah erken yola çıkıyoruz / yarın sabah erkenden Ilgaz'a yola çıkıyoruz / bir saat içinde yola çıkıyoruz /
    hafta sonu Ilgaz'a yola çıkıyoruz / cuma yola çıkıyoruz / cumaya yola çıkıyoruz / cuma günü yola çıkıyoruz / yola çıkıyoruz sabah 8'de /
    yola çıkıyoruz akşama / yola çıkıyoruz on dakikaya / yola devam ediyoruz yarım saat sonra / on dakikaya yola devam ediyoruz /
    8'de moladan çıkıyoruz / 8'de yola çıkalım / emir gelirse yola çıkıyoruz / yakıt almadan önce yola çıkarız / onda yola çıkıyoruz /
    birde yola çıkıyoruz / 1'de yola çıkıyoruz / saat 15.30 gibi yola çıkıyoruz / Ilgaz merkeze akşam yola çıkıyoruz /
    akşam Ilgaz merkeze doğru yola çıkıyoruz / görev yerine 8'de hareket ediyoruz / göreve çıkacağız yola çıkacağız /
    pazartesi saat yedide yola çıkıyoruz / yarın kahvaltıdan sonra yola çıkıyoruz / hava aydınlanınca yola çıkıyoruz /
    herkes geldiğinde yola çıkıyoruz / komutan gelirse yola çıkıyoruz / on dakikaya mola veriyoruz / 8'de mola veriyoruz / 8'de mola ver /
    yarım saate mola veriyoruz / saat sekizde mola verelim / yola çıkmak üzereyiz / yola çıkabiliriz / yola çıkacağız / 8'de dönüşü başlat`
  ],
  [
    '07:20',
    'molaBit yola',
    `saat yedide yola çıkıyoruz / sabah yedide yola çıkıyoruz / yedide yola çıkıyoruz / 7'de yola çıkıyoruz / 07.00'de yola çıkıyoruz /
    bu sabah yedide yola çıkıyoruz`
  ],
  [
    '07:20',
    'sonraya',
    `pazartesi saat yedide yola çıkıyoruz / yarın yedide yola çıkıyoruz / Ilgaz'a saat yedide yola çıkıyoruz / dokuzda yola çıkıyoruz /
    yedi buçukta yola çıkıyoruz`
  ],
  [
    '14:00',
    'molaBit yola',
    `yola çıkıyoruz / yola çıktık / hareket ediyoruz / şimdi yola çıkıyoruz / saat 3'te mola verdik, yola devam ediyoruz /
    8'de toplandık, yola çıkıyoruz / akşam yemeğini yedik, yola çıkıyoruz / akşam yemeği tamam yola çıkıyoruz /
    sabah kahvaltısını yaptık yola çıkıyoruz / mola vermeden yola devam ediyoruz / kahvaltı yapmadan yola çıkıyoruz /
    yağmur yağarken yola çıkıyoruz / vakit kaybetmeden yola çıkıyoruz / beklemeden yola çıkıyoruz / hep birlikte yola çıkıyoruz /
    iki araçla yola çıkıyoruz / yedi araçla yola çıkıyoruz / iki araç yola çıkıyoruz / 8 araçla yola çıkıyoruz / on araçla yola çıkıyoruz /
    hazırız yola çıkıyoruz / izninizle yola çıkıyoruz / izin verirseniz yola çıkıyoruz / yola çıktık, akşam oradayız /
    yola çıktık 8'de oradayız / yola çıkıyoruz 8'de oradayız / yola çıktık sabah 8'de / sabah yola çıktık / bu sabah yola çıktık /
    gece yola çıktık / sabah altıda yola çıktık / 8'de yola çıktık / az önce yola çıktık / yarım saat önce yola çıktık /
    iki saat önce yola çıktık / Ilgaz'dan yola çıktık / benzinlikten yola çıktık / önceki gün yola çıktık, şimdi devam ediyoruz /
    bir de yola çıkıyoruz / erken yola çıkıyoruz / geç kaldık yola çıkıyoruz / YKN 2'de yola devam ediyoruz / ikinci araçla yola çıkıyoruz`
  ],
  [
    '14:00',
    'sonraya gecti',
    `dün yola çıktık / dün akşam yola çıktık / dün Ilgaz'a yola çıktık / Ilgaz'a dün yola çıktık / geçen hafta yola çıktık /
    iki gün önce yola çıktık / evvelsi gün yola çıktık / geçen ay yola çıktık / geçen cuma Ilgaz'a hareket ettik`
  ],
  [
    '14:00',
    'yolaCik',
    `yola çık / hadi yola çıkalım / hazırsak yola çıkalım / müsaitseniz yola çıkalım / izin verirseniz yola çıkalım / göreve yola çıkıyoruz /
    tamam yola çıkalım`
  ],
  [
    '14:00',
    'molaVer',
    `mola ver / mola veriyoruz / yarım saat mola veriyoruz / öğle molası veriyoruz / akşam yemeği molası veriyoruz /
    Dereköy'de mola veriyoruz / bir de mola verelim / 2 saat mola veriyoruz / 8'de mola verdik / on beş dakika mola veriyoruz /
    YKN 1'de mola veriyoruz`
  ]
];
// varışı söylenen: konvoy oraya kurulur
const VARIS = {
  Ilgaz: `Ilgaz'a yola çıkıyoruz / Ilgaz'a konvoy kur / 8'de Ilgaz'a konvoy kur / yarın Ilgaz'a konvoy kur / Ilgaz'a yola çıkacağız /
    izin verirseniz Ilgaz'a yola çıkıyoruz / şimdi Ilgaz'a yola çıkıyoruz / Ilgaz'a doğru hareket ediyoruz / yarım saate Ilgaz'a konvoy kur /
    Ilgaz intikalini başlat / Ilgaz'a yola çıktık / hazırsak Ilgaz'a yola çıkalım`,
  Pazar: `Pazar'a yola çıkıyoruz / Pazar'a konvoy kur`,
  Perşembe: `Perşembe'ye yola çıkıyoruz / Perşembe'ye konvoy kur`,
  Cumayeri: `Cumayeri'ne yola çıkıyoruz`,
  Bursa: `Bursa'ya yola çıkıyoruz`,
  Manisa: `Manisa'ya yola çıkıyoruz`,
  Tunca: `Tunca'ya yola çıkıyoruz`,
  Akşehir: `Akşehir'e yola çıkıyoruz`,
  Akhisar: `Akhisar'a yola çıkıyoruz`,
  '19 Mayıs': `19 Mayıs'a yola çıkıyoruz`,
  'On Dokuz Mayıs': `On Dokuz Mayıs'a yola çıkıyoruz`,
  Varto: `Varto'ya yola çıkıyoruz`,
  Yenice: `Yenice'ye yola çıkıyoruz`,
  Kale: `Kale'ye yola çıkıyoruz`,
  Altıeylül: `Altıeylül'e yola çıkıyoruz`,
  Beylikova: `Beylikova'ya konvoy kur`
};

// sorulanlar ve düğmeleri (say: geri sayım, soru yok); cevaplar: evet, hayir, yine (yeniden sorulur), degil (cevap değil, başka bir söz)
const SORU = {
  sil: {
    soru: 'Güzergah silinsin mi?',
    sec: ['Güzergahı sil', 'Vazgeç']
  },
  bas: {
    soru: 'Önceki intikal tamamlanmış',
    sec: ['Yeniden başlat', 'Vazgeç']
  },
  cik: {
    soru: 'Yola çıkılsın mı?',
    sec: ['Yola çık', 'Vazgeç'],
    tip: 'yolaCik'
  },
  yt: {
    soru: 'Yol tarifi başlasın mı?',
    sec: ['Başla', 'Vazgeç'],
    tip: 'yolaCik'
  },
  dur: {
    soru: 'İntikali durdur',
    sec: ['Durdur', 'Vazgeç'],
    tip: 'intikalDur'
  },
  yz: {
    soru: 'Canlı konum · aç',
    sec: ['Evet, yap', 'Vazgeç'],
    tip: 'ozellik'
  },
  ycn: {
    soru: 'Buradan mı çıkıyorsunuz?',
    sec: ['Evet, YÇN burası', 'Hayır, plandaki yer']
  },
  iki: {
    soru: 'Önceki intikal yarım kalmış',
    sec: ['Yeni intikal', 'Öncekini sürdür']
  },
  canli: {
    soru: 'Canlı konum durdurulsun mu?',
    sec: ['Durdur', 'Vazgeç'],
    tip: 'soru'
  },
  ayril: {
    soru: 'Konvoydan ayrılınsın mı?',
    sec: ['Ayrıl', 'Vazgeç'],
    tip: 'soru'
  },
  al: {
    soru: 'Takibi başka telefon yürütüyor',
    sec: ['Bu telefona al', 'Vazgeç'],
    tip: 'soru'
  },
  mola: {
    soru: 'Araç hareket etti mi?',
    sec: ['Evet, hareket etti', 'Hayır, molada'],
    tip: 'soru'
  },
  bil: {
    soru: 'Örnek Dinlenme Tesisi, 10 kilometre ileride. Mola yeri olarak konvoya bildirilsin mi?',
    sec: ['Bildir', 'Vazgeç'],
    tip: 'ugra'
  },
  ekle: {
    soru: 'Çınar, yolunuzdan 57 kilometre uzakta. Durak eklensin mi?',
    sec: ['Durak ekle', 'Vazgeç'],
    tip: 'ugra'
  },
  mod: {
    soru: 'Normal moda geçilsin mi?',
    sec: ['Normal moda geç', 'Vazgeç'],
    tip: 'soru'
  }
};
const CEVAP = {
  sil: {
    evet: `evet / evet sil / sil / güzergahı sil / tamam / tamam sil gitsin / olur / evet lütfen / sil komutanım / evet silinsin / onaylıyorum /
      evet hepsini sil / tamamdır / evet güzergahı sil / aynen / tabii ki / sorun yok sil / evet silebilirsin / silelim / evet onu sil /
      doğru / evet evet / olur sil`,
    hayir: `hayır / silme / silinmesin / yok / vazgeç / iptal / dur / istemiyorum / sakın silme / evet demedim hayır / kalsın / dursun / birazdan / sonra /
      bekle / bir dakika / dur bekle / beş dakika sonra / daha sonra / sonra sileriz / henüz değil / şimdi değil / gerek yok / boşver /
      biraz bekle / yarın / silmeyelim / silmiyorum / tamam dur / yok kalsın`,
    yine: `tamam ama sonra / evet on dakika sonra / evet ama önce raporu ver / tamam birazdan / sil ama sonra / evet belki / peki biraz sonra /
      tamam yarın / evet varınca / evet raporu aldıktan sonra / peki mesajları aç`,
    degil: `güzergahı göster / hava nasıl / planı sil / silinsin mi / en yakın benzinlik / mesajları aç / ne olacak / kim siliyor / raporu göster`
  },
  bas: {
    evet: `başlat / yeniden başlat / evet başlat / başlatalım / evet yeniden başlat / başlasın / başla`,
    hayir: `başlatma / vazgeç / başlamasın`,
    yine: `başlat ama sonra / evet yarın sabah`,
    degil: `efendim / yeniden sor`
  },
  cik: {
    evet: `evet / çık / çıkalım / yola çık / yola çıkalım / evet çıkalım / hadi çıkalım / evet yola çıkıyoruz / tamam çık / hemen çık / evet hadi /
      olur başla / hadi başlayalım / evet gidelim / yola çıkıyoruz / evet hazırız / tamam komutanım / evet çıkmak istiyorum`,
    hayir: `çıkma / çıkmayalım / çıkılmasın / hayır / sonra çıkarız / birazdan çıkacağız / bekle / on dakika bekle / daha değil / hayır Ilgaz'a`,
    yine: `tamam ama on dakika sonra / peki bekle / evet saat sekizde / evet akşam / tamam yakıt alınca / evet ama otoyoldan /
      on dakika sonra yola çık / yakıt alınca çıkalım`,
    degil: `önce yakıt alalım / Ilgaz'a / ne kadar sürer / kaç kilometre / başka yoldan`
  },
  yt: {
    evet: `evet / başla / başlasın / başlat / evet başla / tamam başlayalım / tarifi başlat / yol tarifi başlasın`,
    hayir: `başlama / başlatma / istemiyorum / gerek yok`,
    yine: `tamam sonra`,
    degil: `en yakın hastane`
  },
  dur: {
    evet: `evet / durdur / evet durdur / bitir / tamam durdur / tamam bitir / intikali durdur / intikali bitir`,
    hayir: `durdurma / hayır / hayır durdurma / dur / bitirme / devam etmeyin durdurmayın`,
    yine: `evet varınca / tamam ama varınca`,
    degil: `ne kadar kaldı`
  },
  yz: {
    evet: `evet / yap / evet aç / tamam yap / evet canlı konumu aç / onaylıyorum`,
    hayir: `yapma / açma`,
    yine: `evet sonra`,
    degil: `mola ver`
  },
  ycn: {
    evet: `evet / burası / evet burası / evet buradan / ycn burası`,
    hayir: `hayır / hayır plandaki yer / burası değil`
  },
  iki: {
    evet: `yeni intikal / yeni / yenisini başlat / yeniyi başlat / yeni intikal başlat / baştan başla / yeni intikali aç / yeni olsun / evet yeni /
      hayır yeni`,
    hayir: `öncekini sürdür / önceki / eskisi devam etsin / eski / devam / devam et / intikali sürdür / öncekine devam / kaldığımız yerden devam /
      yarım kalanı sürdür / eskisini sürdür / hayır öncekini / sürdür`,
    yine: `evet / hayır / tamam / olur / yeniden sor / yeni değil / yeni intikal istemiyorum / önceki değil / öncekini sürdürme / hangisi /
      bilmiyorum / fark etmez / yeni mi / devam etme / yeniden başlat / sonra / bekle / yeni ama sonra / ikisi de değil /
      yeni intikal başlatma / öncekine devam etmeyelim / intikali yeniden başlat`,
    degil: `hava nasıl / en yakın benzinlik`
  },
  canli: {
    evet: `durdur / evet durdur / canlı konumu durdur / evet / bitir`,
    hayir: `durdurma / dur / hayır`,
    yine: `evet varınca`,
    degil: `mola ver`
  },
  ayril: {
    evet: `ayrıl / evet ayrıl / ayrılalım / konvoydan ayrıl / evet ayrılıyorum`,
    hayir: `ayrılma / ayrılmayalım / hayır`
  },
  al: {
    evet: `al / bu telefona al / evet bu telefona al / evet / evet al`,
    hayir: `alma / hayır / yok`,
    yine: `evet sonra`,
    degil: `altındağ nerede`
  },
  mola: {
    evet: `hareket etti / evet / evet hareket ettik`,
    hayir: `molada / hayır molada / hala molada / hayır / hareket etmedi`,
    degil: `hava nasıl`
  },
  bil: {
    evet: `evet / bildir / bildirilsin / evet bildir / tamam bildirelim / olur`,
    hayir: `hayır / bildirme / bildirilmesin / bildirmeyelim / bildirmeyin / gerek yok / vazgeç / boş ver`,
    degil: `en yakın benzinlik / hava nasıl`
  },
  ekle: {
    evet: `evet / ekle / eklensin / durak ekle / evet ekleyelim`,
    hayir: `hayır / ekleme / eklenmesin / eklemeyelim / durak ekleme / istemiyorum`,
    degil: `ne kadar kaldı`
  },
  mod: {
    evet: `geç / evet geç / normal moda geç / geçelim`,
    hayir: `geçme / hayır`,
    degil: `geçmiş intikaller`
  },
  say: {
    evet: `tamam / evet / gönder / olur`,
    hayir: `gönderme / dur / bekle / iptal / vazgeç / hayır / birazdan / sonra / bir dakika / yapma`,
    yine: `tamam ama sonra / evet on dakika sonra`,
    degil: `mesajları aç / on dakika sonra hatırlat / en yakın benzinlik / Ilgaz'a yola çık / hava nasıl / konvoy nerede`
  }
};

// söz → komut|kime|metin ya da olay|durum istendi mi
const HABER = [
  ['hasta var, komutana haber ver', 'bildir||Sağlık desteği gerekli|'],
  ['komutana haber ver hasta var', 'bildir||Sağlık desteği gerekli|'],
  ["Mehmet'e kaza olduğunu söyle", 'bildir||Kaza var|'],
  ['komutana arabanın bozulduğunu söyle', 'bildir||Araç arızası|'],
  ['komutana lastiğin patladığını bildir', 'bildir||Araç arızası|'],
  ['herkese yolun kapandığını söyle', 'bildir||Yol kapalı|'],
  ['herkese kaza nedeniyle yol kapalı yaz', 'bildir||Yol kapalı|'],
  ['herkese radar var yaz', 'bildir||Radar var|'],
  ['kaza nedeniyle gecikeceğiz komutana yaz', 'kisiMesaj|komutana|Kaza nedeniyle gecikeceğiz|'],
  ['arıza giderildi komutana haber ver', 'kisiMesaj|komutana|Arıza giderildi|'],
  ['ambulans geldi komutana haber ver', 'kisiMesaj|komutana|Ambulans geldi|'],
  ['kaza yok komutana bildir', 'kisiMesaj|komutana|Kaza yok|'],
  ['komutana kazada yaralı yok yaz', 'kisiMesaj|komutana|Kazada yaralı yok|'],
  ['yakıt bitti komutana haber ver', 'kisiMesaj|komutana|Yakıt bitti|'],
  ['komutana yola çıktık haber ver', 'kisiMesaj|komutana|Yola çıktık|'],
  ["Ahmet'e söyle yola çıktık", 'kisiMesaj|Ahmet|yola çıktık|'],
  ['varınca komutana haber ver', 'sonraya haber|||'],
  ['yarın komutana haber ver', 'sonraya haber|||'],
  ["8'de komutana haber ver", 'sonraya haber|||'],
  ['on dakika sonra komutana haber ver', 'sonraya haber|||'],
  ['gecikirsek komutana haber ver', 'sonraya haber|||'],
  ['varınca herkese mesaj at', 'sonraya haber|||'],
  ['yarın konumumu gönder', 'sonraya haber|||'],
  ['komutana varınca arayacağımızı yaz', 'kisiMesaj|komutana|Varınca arayacağız|'],
  ["komutana yarın 8'de yola çıkıyoruz yaz", "kisiMesaj|komutana|Yarın 8'de yola çıkıyoruz|"],
  ["Ahmet'e yarın gelmesini söyle", 'kisiMesaj|Ahmet|Yarın gel|'],
  ["Sadık Kaya'ya haber ver", 'kisiMesaj|Sadık Kaya||1'],
  ["Nedim'e haber ver", 'kisiMesaj|Nedim||1'],
  ["Hamdi'ye geldik yaz", 'kisiMesaj|Hamdi|Geldik|'],
  ["Rüştü'ye geldiğimizi söyle", 'kisiMesaj|Rüştü|Geldik|'],
  ['karargâh ve destek bölüğü komutanına geldik yaz', 'kisiMesaj|karargâh ve destek bölüğü komutanına|Geldik|'],
  ["1'inci Bölük komutanına geldik yaz", "kisiMesaj|1'inci Bölük komutanına|Geldik|"],
  ['Murat Demir komutana geldik yaz', 'kisiMesaj|Murat Demir komutana|Geldik|'],
  ['komutana haber ver', 'kisiMesaj|komutana||1'],
  ['komutana haber verir misin', 'kisiMesaj|komutana||1'],
  ['komutana kaç kilometre kaldığını yaz', 'kisiMesaj|komutana||1'],
  ['komutanı bilgilendir', 'kisiMesaj|komutanı||1'],
  ['komutana haber veriyor musun', 'bilinmiyor|||'],
  ['komutana haber verdin mi', 'bilinmiyor|||'],
  ['komutana haber verdik', 'bilinmiyor|||'],
  ['komutana haber verildi mi', 'bilinmiyor|||'],
  ['komutana haber verme', 'olmaz|||'],
  ['herkese yazma', 'olmaz|||'],
  ['herkese durmalarını söyle', 'mesaj||Durun|'],
  ["Ahmet'e beklemesini söyle", 'kisiMesaj|Ahmet|Bekle|'],
  ['komutana 2. aracın geride kaldığını bildir', 'kisiMesaj|komutana|2. araç geride kaldı|'],
  ["Mehmet'in bizi aradığını komutana yaz", 'kisiMesaj|komutana|Mehmet bizi aradı|'],
  ['komutanın geldiğini herkese bildir', 'mesaj||Komutan geldi|'],
  ['komutana kadının geldiğini yaz', 'kisiMesaj|komutana|Kadının geldiğini|'],
  ["Cumayeri'ne vardığımızı komutana bildir", "kisiMesaj|komutana|Cumayeri'ne vardık|"],
  ["Ilgaz'ı geçtik komutana bildir", "kisiMesaj|komutana|Ilgaz'ı geçtik|"],
  ['kar yağıyor herkese dikkat edin yaz', 'mesaj||Kar yağıyor, dikkat edin|'],
  ['herkese neredesiniz yaz', 'mesaj||Neredesiniz|'],
  ['herkese yarım saat mola veriyoruz yaz', 'mesaj||Yarım saat mola veriyoruz|'],
  ['konvoya bilgi ver yola çıkıyoruz', 'mesaj||Yola çıkıyoruz|'],
  ['herkese şunu yaz geldik', 'mesaj||geldik|'],
  ['arkadaşlara haber ver toplanma yerine geçiyoruz diye', 'mesaj||Toplanma yerine geçiyoruz|'],
  ['arkadaşlara söyle toplanma yerine geçiyoruz', 'mesaj||toplanma yerine geçiyoruz|'],
  ['ekibe söyle mola veriyoruz', 'mesaj||mola veriyoruz|'],
  ['sürücülere yaz yavaşlasınlar', 'mesaj||yavaşlasınlar|'],
  ['personele toplanın yaz', 'mesaj||Toplanın|'],
  ['şoförlere yarım saat mola verdiğimizi bildir', 'mesaj||Yarım saat mola verdik|'],
  ["arkadaşım Murat'a yaz geldik", 'kisiMesaj|arkadaşım Murat|geldik|']
];

/* [beklenen, sözler (/ ile ayrı)]. Beklenen: tür|iş|yer|yerin türü, ardından işaretler: sonra (30km, sa14.30, >yer ötesi, <yer berisi, yarı), oner, soru,
   sil, ora, baska, bilgi, via=…, yolu=…, yerine=… */
const UGRA = [
    ['ugra||Opet|', `Opet'e uğrayalım / Opet'te duralım / Opet'e girelim`],
    ['ugra||Shell|', `Shell'e uğrayalım / Shell'de bir duralım`],
    ['ugra||Tepe|Dinlenme', `Tepe Tesisleri'nde duralım / Tepe Tesislerine uğrayalım`],
    ['ugra|||Benzinlik', `ilk benzinlikte duralım / bir benzinliğe uğrayalım`],
    ['ugra|||Restoran', `yol üstünde bir lokantada duralım / temiz bir lokantada duralım`],
    [
      'ugra|||Dinlenme',
      `ilk tesiste duralım / tesislerde duralım / servis alanında duralım / tır parkında duralım / ilk park alanında duralım`
    ],
    // türün önündeki söz tesisin adı olabilir: yolda o adda yer yoksa türünün ilki sorulur
    ['ugra|||Restoran|belki=Güneş', `Güneş Restoran'da duralım`],
    ['ugra|||Dinlenme|belki=Yayla 42', `Yayla 42 Dinlenme Tesisi'nde duralım`],
    ['ugra||Çamlık Park|', `Çamlık Park'ta duralım`],
    ['ugra|||Hastane', `hastaneye uğrayalım`],
    ['ugra||||ora', `oraya uğrayalım`],
    ['ugra|mola|Opet|', `mola yeri Opet olsun / mola yerimiz Opet olsun / Opet'i mola yeri yap`],
    ['ugra|mola|Tepe|Dinlenme', `mola yeri Tepe Tesisleri olsun`],
    ['ugra|mola|Çınar|Restoran', `mola yeri Çınar Lokantası olsun`],
    ['ugra|mola|||bura', `mola yeri burası olsun / burayı mola yeri yap / burası mola yeri olsun`],
    ['ugra|mola|||soru bura', `mola yeri burası`],
    ['ugra|mola|||ora', `mola yeri orası olsun / orayı mola yeri yap`],
    ['ugra|mola|||sil', `mola yerini kaldır / mola yerini iptal et / mola yerinden vazgeç`],
    ['ugra|mola|||goster', `mola yerini göster / mola yerini haritada göster`],
    ['ugra|mola|||oner goster', `mola yeri göster`],
    ['ugra|mola|||git', `mola yerine yol tarifi / mola yerine gidelim / bizi mola yerine götür`],
    ['ugra|mola|Shell|', `Shell'i mola yeri olarak ekle / mola yeri olarak Shell'i işaretle`],
    ['molaVer||Shell|', `sonraki molayı Shell'de verelim`],
    ['ugra|mola|||oner', `mola yeri öner`],
    ['sonraya||||30km', `30 kilometre sonra mola verelim`],
    ['sonraya||||sa14.30', `yarım saat sonra mola verelim`],
    ['ugra|mola|||5km', `ileride mola verelim`],
    ['ugra|mola|||yarı', `yolun yarısında mola verelim`],
    ['sonraya||||>Keskin', `Keskin'i geçince mola verelim / Keskin'i geçtikten sonra mola verelim`],
    [
      'ugra|durak|Shell|',
      `Shell'i durak ekle / durak ekle Shell / ikinci durak Shell olsun / Shell ikinci durak olsun / ilk durağı Shell yap`
    ],
    ['ugra||Karaağaç Köyü|', `Karaağaç Köyü'ne uğrayalım / Karaağaç Köyü'nde duralım`],
    ['ugra|durak|||sil', `durağı sil / durağı kaldır / durağı atla`],
    ['ugra|durak-1|||sil', `son durağı sil / son durağı kaldır`],
    ['ugra|durak2|||sil', `ikinci durağı sil`],
    ['ugra|durak|||sil hep', `bütün durakları sil / durakların hepsini sil / iki durağı da sil`],
    ['ugra|durak|||sil eklenen', `eklediğim durağı sil / son eklediğim durağı sil`],
    [
      'ugra||Shell||yerine=Opet',
      `Opet yerine Shell'e uğrayalım / Opet yerine Shell olsun / Opet'ten vazgeç Shell'e uğrayalım / Opet'ten vazgeç Shell olsun /
      Opet'i boş ver Shell'de duralım / Opet durağını sil Shell'i ekle / Opet'i Shell'le değiştir / Opet'e değil Shell'e uğrayalım /
      Opet'e uğramayalım Shell'e uğrayalım`
    ],
    ['ugra||Shell||yerine=son', `onun yerine Shell olsun / bunun yerine Shell'e uğrayalım`],
    ['ugra|mola|Shell||yerine=Opet', `mola yeri Opet değil Shell olsun / mola yerini Opet yerine Shell yap`],
    ['ugra|mola|Shell||yeni', `mola yerini değiştir Shell olsun / mola yerini Shell olarak değiştir`],
    ['ugra||Opet||sil', `Opet'e uğramayalım / Opet'te mola vermeyelim / Opet'te durmayalım`],
    ['ugra|||Benzinlik|sil', `benzinliğe uğramayalım`],
    [
      'molaVer||Opet|',
      `Opet'te mola verelim / Opet'te mola ver / molayı Opet'te verelim / mola Opet'te olsun / molamızı Opet'te yapalım /
      herkes Opet'te mola versin / konvoy molayı Opet'te versin`
    ],
    ['molaVer|||Dinlenme', `molayı ilk tesiste verelim / servis alanında mola verelim / ilk tesiste mola verelim`],
    ['molaVer||Yeşil Tepe|Dinlenme', `Yeşil Tepe Dinlenme Tesisi'nde mola verelim`],
    ['sonraya||||sa14.30', `molayı yarım saat sonra verelim`],
    ['molaVer||Keskin|', `Keskin'de mola verelim`],
    ['molaVer||Çınar|Restoran', `Çınar Lokantası'nda mola verelim`],
    ['molaVer|||', `mola verelim / mola ver / burada mola verelim / yemek molası verelim / mola yerine geldik / mola yerindeyiz`],
    ['yer|||Dinlenme', `tesise ne kadar var / dinlenme tesisi / en yakın tesis nerede`],
    ['ugra||Opet||bilgi', `en yakın Opet nerede / Opet'e ne kadar var / yolda Opet nerede`],
    ['ugra||||ora bilgi', `oraya ne kadar var / oraya kaçta varırız`],
    ['molaSoru|||', `mola yeri nerede / mola yerine ne kadar kaldı / mola yeri neresi / bana mola yerini söyle`],
    ['ugra|||Benzinlik|>Keskin bilgi', `Keskin'den sonra benzinlik var mı`],
    ['ugra||Opet||30km bilgi', `30 kilometre sonra Opet var mı`],
    ['bildir|||', `ileride polis var / ileride kaza var`], // tür sorusu değil, bildirim
    ['sonraya|||', `yarın saat sekizde mola vereceğiz`],
    ['olmaz|mola||', `mola vermeyelim / mola vermekten vazgeçtik / mola vermeye gerek yok`],
    ['kisiMesaj||komutana|', `komutana mola yerini bildir / mola yerini komutana gönder`],
    ['yolTarifi||Ilgaz||via=Taşköprü', `Taşköprü üzerinden Ilgaz'a yol tarifi / Ilgaz'a Taşköprü üzerinden gidelim`],
    ['yolTarifi||Ilgaz|', `Ilgaz'a gidelim / Ilgaz'a yol tarifi`],
    ['yolTarifi||Taşköprü|', `Ilgaz yerine Taşköprü'ye gidelim / Ilgaz'a değil Taşköprü'ye gidelim / Ilgaz'dan vazgeç Taşköprü'ye gidelim`],
    ['yolTarifi||Taşköprü|', `varış yeri Taşköprü olsun / varışı Taşköprü yap / varış yerini Ilgaz yerine Taşköprü yap`],
    ['bilinmiyor|||', `Shell olsun / varış karanlıkta olacak / köye uğrayalım / molayı kısa yapalım`] // önerilen yer yokken "Shell olsun" istek sayılmaz
  ],
  // uygulama az önce bir yer önermişken ("… Durak eklensin mi?")
  ONERI = [
    [
      'ugra|mola|Shell||yeni',
      `Shell / Shell dedim / hayır Shell / Shell olsun / hayır, Shell olsun / o zaman Shell olsun / mola yeri Shell olsun`
    ],
    ['ugra|mola|Tepe|Dinlenme|yeni', `Tepe Tesisleri olsun / hayır Tepe Tesisleri olsun`],
    ['ugra|mola|Tepe|Dinlenme|soru yeni', `Tepe Tesisleri / hayır Tepe Tesisleri / yok, Tepe Tesisleri`],
    ['ugra|mola|Hasan Usta|Restoran|soru yeni', `Hasan Usta Lokantası`],
    ['ugra|mola|Çınar|Restoran|yeni', `Çınar Lokantası'nda verelim / yok, Çınar Lokantası'nda verelim`],
    ['ugra|mola|Opet||yeni', `Opet'te verelim / hayır Opet'te yapalım`],
    ['ugra|mola|||ora yeni', `orada verelim / olur orada verelim`],
    ['ugra|mola|Karaağaç||yeni', `Karaağaç olsun`],
    ['ugra|mola|Karaağaç köyü||yeni', `Karaağaç köyü olsun`],
    ['ugra|mola||Restoran|yeni', `lokanta olsun / temiz bir lokanta olsun / yemek lokantada olsun`],
    ['ugra|mola||Restoran|soru yeni', `lokanta`],
    ['ugra|mola|||ora yeni', `orası olsun / burası olsun / o olsun`],
    ['ugra||||baska', `başka bir yer olsun / öbürü olsun / sonraki olsun / daha ileride olsun`],
    ['ugra|durak|Shell||yeni', `ikinci durak Shell olsun`],
    ['molaVer||Opet||yeni', `mola Opet'te olsun`],
    // başka işin sözü öneri varken de aynıdır
    ['yolTarifi||Taşköprü|', `varış yeri Taşköprü olsun / varışımız Taşköprü olsun`],
    ['yolSec|otosuz||', `eski yol olsun`],
    ['katman|||', `uydu haritası olsun`],
    ['hiz|||', `hız düşük olsun`],
    ['yer|||Benzinlik', `arkadaki benzinlik`],
    ['yer|||Eczane', `Merkez Eczanesi`],
    ['yer|||Hastane', `Örnek Devlet Hastanesi`],
    [
      'bilinmiyor|||',
      `ara verelim / karar verelim / ne yapalım / öyle yapalım / sonra verelim / yolda verelim / burada otel / bir önceki tesis /
      konvoy aralığı 50 metre olsun / YÇN burası olsun / çıkış burası olsun / ses erkek olsun / plaka 06 ABC 123 olsun / konvoyun adı Yıldırım olsun /
      gece yeri Ilgaz olsun / dikkatli olsun / sessiz olsun / ucuz olsun / daha yakın olsun / hayırlısı olsun / geçmiş olsun / ikincisi olsun`
    ]
  ],
  YOL = [
    [
      'yolSec|oto||',
      `otoyoldan gidelim / otoyola girelim / otobandan gidelim / paralı yoldan gidelim / otoyoldan gider misin / otoyoldan çıkmayalım`
    ],
    [
      'yolSec|otosuz||',
      `otoyola girmeyelim / otoyola girme / otoyolu kullanma / otoyol kullanmadan gidelim / otoyoldan çıkalım / eski yoldan gidelim /
      ücretsiz yoldan gidelim / otoyoldan değil eski yoldan gidelim / otoyol yerine eski yoldan gidelim / otoyolu istemiyorum`
    ],
    ['yolSec|kisa||', `en kısa yoldan gidelim / kestirmeden gidelim / daha kısa bir yol bul`],
    ['yolSec|hizli||', `en hızlı yoldan git`],
    ['yolSec|baska||', `başka yoldan git / diğer yol / öbür yolu seç / yolu değiştir`],
    ['yolSec|no2||', `ikinci yolu seç / ikinci yol`],
    ['yolSec|no3||', `üçüncü yoldan gidelim / 3. yolu seç`],
    ['yolSec|ad:D750||', `D750'den gidelim / D-750 yolundan gidelim / D750 üzerinden gidelim`],
    ['yolSec|ad:O-4||', `O-4 üzerinden gidelim / O4'ten gidelim`],
    ['yolSec|ad:Sahil||', `sahil yolundan gidelim`],
    ['yolSec||||soru', `hangi yoldan gidelim / kaç yol var / yol seçenekleri neler / hangi yol daha kısa / yolları say`],
    ['yolSec|baska|||soru', `başka yol var mı`],
    ['yolSec|oto|||soru', `otoyoldan ne kadar sürer / otoyoldan kaç kilometre / otoyoldan gidelim mi`],
    ['yolTarifi||Ilgaz||yolu=oto', `Ilgaz'a otoyoldan gidelim / otoyoldan Ilgaz'a gidelim`],
    [
      'yolTarifi||Ilgaz||yolu=otosuz',
      `Ilgaz'a eski yoldan yol tarifi / otoyola girmeden Ilgaz'a yol tarifi / Ilgaz'a otoyola girmeden gidelim`
    ],
    ['yolTarifi||Ilgaz||yolu=kisa', `Ilgaz'a en kısa yoldan git / Ilgaz'a en kısa yol`],
    ['olmaz|koru||', `yolu değiştirme`],
    ['hava|||', `yollar nasıl`], // seçilecek yol yokken yolun hâli sorulur
    ['bildir|||', `yol kapalı / otoyolda kaza var / yol çalışması var`],
    ['bilinmiyor|||', `otoyola girdik / otoyoldan çıktık / otoyoldayız`],
    ['donusSoru|||', `hangi yoldan gidiyoruz`],
    ['onumde|||', `ileride ne var / önümde ne var / yolumuzda ne var / yolda ne var`],
    ['onumde||||isik', `ileride ışık var mı / ileride trafik ışığı var mı / ışığa ne kadar var`],
    [
      'cikisSoru|||',
      `kaçta çıktık / saat kaçta yola çıktık / kaç saattir yoldayız / ne kadar zamandır yoldayız / intikal ne zaman başladı`
    ],
    ['saat||||gun', `bugün günlerden ne / bugün ayın kaçı`],
    ['saat|||', `saat kaç`],
    ['kisiMesaj||komutana|', `komutana mesaj at / komutana mesaj / komutana yaz / komutana bir mesaj yaz`],
    ['kisiMesaj||Ahmet|', `Ahmet'e mesaj at / Ahmet'e mesaj`],
    [
      'mesaj|||',
      `konvoya mesaj at / konvoya yaz / herkese mesaj gönder / bütün konvoya mesaj at / arkadaşlara mesaj at / sürücülere mesaj`
    ],
    ['olmaz|mesaj||', `konvoya mesaj gönderme`],
    ['sonraya|||', `varınca komutana mesaj at`]
  ],
  // başka hiçbir kurala uymayan kısa sözler (779 asKisaSoru)
  KISA = [
    [
      'kalan|||',
      `kaç kilometre / kaç km / kaç km daha / ne kadar / ne kadar daha / daha çok var mı / çok mu kaldı / az mı kaldı / az kaldı mı /
      çok yolumuz var mı / varışa çok mu var / varmamıza çok var mı / varmamıza ne kadar var / yaklaştık mı / geldik mi / vardık mı /
      varmak üzere miyiz / daha gidecek miyiz / yol bitti mi / bitti mi yol / peki kaç kilometre daha gideceğiz`
    ],
    [
      'kalan||||yari',
      `yarısına geldik mi / yolun yarısını geçtik mi / yolu yarıladık mı / yarı yolda mıyız / yarısı bitti mi / yolun yüzde kaçı bitti / yolun neresindeyiz`
    ],
    [
      'varis|||',
      `kaç dakika / kaç saat / kaç dakika daha / kaç saatlik yol / kaç saatlik yolumuz var / ne zaman biter / ne zaman biter bu yol / kaça varırız /
      yetişir miyiz / akşama varır mıyız / sabaha varır mıyız / beşe yetişir miyiz / beşe kadar varır mıyız / beşte orada olur muyuz /
      saat beşten önce varır mıyız / saat beş buçuğa yetişir miyiz / 5'e yetişir miyiz / gece mi varırız / zamanında varır mıyız`
    ],
    ['gunes||||varis', `hava kararmadan varır mıyız / gün batmadan yetişir miyiz / karanlığa kalır mıyız`],
    ['gunes|||', `güneş kaçta batıyor / hava kaçta kararır`],
    ['konvoyNerede|||', `burası neresi / neresi burası / bu yolun adı ne / bu köyün adı ne / nereye geldik / en yakın köy`],
    ['hiz|||', `kaç yapıyorum / kaç yapıyoruz`],
    ['hizSinir|||', `sınır kaç / burada sınır kaç / kaçla gidebilirim`],
    ['molaSoru|||', `ne zamandır duruyoruz / kaç dakikadır duruyoruz`],
    ['geride|||', `herkes tamam mı / araçlar tamam mı / herkes yolda mı / konvoy toplu mu / herkes arkada mı`],
    ['aracNerede||arkadaki araç|', `arkadaki araçla aramız ne kadar / arkadaki araçla aramız kaç metre / aramız ne kadar`],
    ['aracNerede||en arkadaki araç|', `en arkadaki kim / en arkadaki araç hangisi`],
    ['aracNerede||en öndeki araç|', `en öndeki kim`],
    ['aracNerede||üçüncü araç|', `üçüncü araç nerede / üçüncü araç hangi noktada`],
    ['aracNerede||3 araç|', `3. araç nerede`],
    ['ilce|||', `sıradaki ilçe / sıradaki ilçe hangisi / ilerideki ilçe ne / sonraki ilçeye ne kadar var`],
    ['ilce||||il', `sıradaki şehir / sonraki il / sıradaki şehir neresi`],
    ['ilce||||yakin', `en yakın ilçe / en yakın ilçe neresi`],
    ['hava|||', `yollar buzlu mu / yol nasıl`],
    ['yolSoru|12||', `yol açık mı / yollar açık mı`],
    ['olmaz|ses||', `sesi biraz aç / sesi kıs`],
    ['kapan|||', `tamam / peki / anladım / tamam peki / sus / sessiz ol / dur / devam et / yeter bu kadar`],
    ['yer|||Benzinlik', `yakıt nerede alırız`],
    // bir iş isteyen ya da başka şey anlatan söz kısa soru sayılmaz
    [
      'bilinmiyor|||',
      `geldik / vardık / kaç / çok / yarısında dur / tamam mı / bizimkilere toplanma yerine geçtiğimizi anlat / biraz dinlenelim`
    ]
  ];
const REHBER = [
  ['Yb. Kemal Aydın', 'Tabur Komutanı', 'Tabur Karargâhı'],
  ['Yzb. Murat Demir', 'Bölük Komutanı', "1'inci Bölük"],
  ['Yzb. Selim Kaya', 'Bölük Komutanı', "2'nci Bölük"],
  ['Ütğm. Orhan Çelik', 'Takım Komutanı', "1'inci Bölük", "2'nci Takım"],
  ['Tğm. Emre Yıldız', 'Takım Komutanı', "2'nci Bölük", "1'inci Takım"],
  ['Bçvş. Ali Koç', 'Tank Komutanı', "1'inci Bölük", "1'inci Takım"],
  ['Bnb. Hakan Er', 'Tabur Komutan Yardımcısı', 'Tabur Karargâhı'],
  ['Yzb. Tolga Arı', 'Bölük Komutanı', 'Karargâh ve Destek Bölüğü'],
  ['Uzm.Çvş. Sadık Kaya', 'Sürücü', "1'inci Bölük"],
  ['Er Murat Şen', 'Nişancı', "1'inci Bölük"]
];
// söz → bulunan; "?": birden çok, adı sorulur
// uydurma rehber: söz → bulunanlar (söyleyenin bölüğü yok; 1'inci Bölük'ten biri)
const KOMUTAN = {
  '': {
    'komutana': 'Yb. Kemal Aydın, Yzb. Murat Demir, Yzb. Selim Kaya, Ütğm. Orhan Çelik, Tğm. Emre Yıldız, Yzb. Tolga Arı ?',
    'tabur komutanına': 'Yb. Kemal Aydın',
    'bölük komutanına': 'Yzb. Murat Demir, Yzb. Selim Kaya, Yzb. Tolga Arı ?',
    '1. bölük komutanına': 'Yzb. Murat Demir',
    'birinci bölük komutanına': 'Yzb. Murat Demir',
    "2'nci Bölük Komutanı": 'Yzb. Selim Kaya',
    'takım komutanına': 'Ütğm. Orhan Çelik, Tğm. Emre Yıldız ?',
    '2. bölük 1. takım komutanına': 'Tğm. Emre Yıldız',
    'tank komutanına': 'Bçvş. Ali Koç',
    'tabur komutan yardımcısına': 'Bnb. Hakan Er',
    'karargâh ve destek bölüğü komutanına': 'Yzb. Tolga Arı',
    'Murat komutana': 'Yzb. Murat Demir',
    'Murat Demir komutana': 'Yzb. Murat Demir',
    'bölük komutanı Selim': 'Yzb. Selim Kaya',
    'Sadık komutana': 'Uzm.Çvş. Sadık Kaya',
    'Sadık Kaya': 'Uzm.Çvş. Sadık Kaya',
    'Orhan Üsteğmen': 'Ütğm. Orhan Çelik',
    'alay komutanına': '',
    'konvoy komutanına': ''
  },
  // kendi bölüğününki
  "1'inci Bölük": {
    'bölük komutanına': 'Yzb. Murat Demir',
    'takım komutanına': 'Ütğm. Orhan Çelik',
    "2'nci Bölük Komutanı": 'Yzb. Selim Kaya'
  }
};

const BOLUM = {
  vakit(t, d) {
    const gun = Math.floor(d.saat.t / 864e5) * 864e5,
      ek = t.e('new Date(' + gun + ').getHours()'),
      Y = [],
      hepsi = [...VAKIT, ...Object.entries(VARIS).map(([ad, L]) => ['14:00', 'yolTarifi ' + ad, L])];
    for (const [saat, beklenen, L] of hepsi) {
      const [h, m] = saat.split(':').map(Number);
      d.saat.t = gun + ((h - ek + 24) % 24) * 3600e3 + m * 60e3;
      for (const s of sozler(L)) {
        const k = anla(t, s),
          c =
            k.tip === 'kalkis'
              ? 'sonraya'
              : k.tip +
                (k.tip === 'molaBit' && k.yola ? ' yola' : '') +
                (k.gecti ? ' gecti' : '') +
                (k.tip === 'yolTarifi' ? ' ' + k.hedef : '');
        Y.push([saat + ' ' + s, beklenen, c]);
      }
    }
    return Y;
  },
  cevap(t) {
    const Y = [];
    for (const [soru, B] of Object.entries(CEVAP))
      for (const [beklenen, L] of Object.entries(B))
        for (const s of sozler(L)) {
          const v = t.e(
            '(v => (v === true ? "evet" : v === false ? "hayir" : v === 0 ? "yine" : "degil"))(asEvetHayir(' +
              yazi(s) +
              ', ' +
              (yazi(SORU[soru]) || 'undefined') +
              '))'
          );
          Y.push([soru + ': ' + s, beklenen, v]);
        }
    return Y;
  },
  haber(t) {
    return HABER.map(([s, beklenen]) => {
      const k = anla(t, s);
      return [s, beklenen, [k.tip + (k.haber ? ' haber' : ''), k.hedef, k.etiket || k.metin, k.durum].map(x => x || '').join('|')];
    });
  },
  ugra: (t, d) => ozSina(t, d, UGRA),
  oneri: (t, d) =>
    ozSina(
      t,
      d,
      ONERI,
      'AU.son = { k: { tip: "ugra", ne: "mola", oner: 1 }, ne: "mola", d: 30000, ad: "Örnek Dinlenme Tesisi", t: Date.now() }'
    ),
  yol: (t, d) => ozSina(t, d, YOL),
  kisa: (t, d) => ozSina(t, d, KISA),
  komutan(t) {
    const kisi = Object.fromEntries(REHBER.map(([ad, gr, bl, tk], i) => ['k' + i, { c: 'k' + i, ad, gr, bl, tk }]));
    t.e('MS.kisi = ' + yazi(kisi) + '; void 0');
    const Y = [];
    for (const [bl, L] of Object.entries(KOMUTAN)) {
      t.e('rhbBenBl = () => ' + yazi(bl) + '; void 0');
      for (const [s, beklenen] of Object.entries(L)) {
        const [tek, hepsi] = j(
          t,
          '[asKisiBul(' + yazi(s) + '), asKomutanlar(' + yazi(s) + ')].map(x => (x && x.map ? x.map(k => k.ad) : x && x.ad) || "")'
        );
        // tek kişi bulunduysa o; birden çoksa adları sorulur
        Y.push([(bl || 'bölüksüz') + ': ' + s, beklenen, tek || (hepsi.length ? hepsi.join(', ') + ' ?' : '')]);
      }
    }
    return Y;
  }
};
// Komutun özü: UGRA ve YOL listelerinin beklediği yazı. Saat 14.00'tür
function oz(k) {
  const x = k.sonra,
    y = k.yolu && k.yolu.ne + (k.yolu.no || ''),
    ek = [
      x &&
        typeof x === 'object' &&
        (x.yari
          ? 'yarı'
          : x.m
            ? x.m / 1000 + 'km'
            : x.yer
              ? '><'[x.yon < 0 ? 1 : 0] + x.yer
              : 'sa' + new Date(x.t).toTimeString().slice(0, 5).replace(':', '.')),
      ...'oner soru sil hep eklenen goster git ora bura baska bilgi isik gun yari varis il yakin yeni'
        .split(' ')
        .filter(a => k[a] && !(a === 'yeni' && k.cik)),
      k.belki && 'belki=' + k.belki,
      k.via && 'via=' + k.via,
      y && 'yolu=' + y,
      k.cik && 'yerine=' + (k.cik.yer || k.cik.kat || 'son')
    ].filter(Boolean),
    ne = (k.ne || '') + (k.no || '') + (k.ad ? ':' + k.ad : '');
  return [k.tip, k.tip === 'molaVer' ? '' : ne, k.yer && k.yer !== true ? k.yer : k.hedef || '', k.kat || (k.ug && k.ug.kat) || '']
    .concat(ek.length ? ek.join(' ') : [])
    .join('|');
}
function ozSina(t, d, L, once) {
  d.saat.t = new Date(new Date(d.saat.t).toDateString() + ' 14:00').getTime();
  t.e('AS.sonYer = { ad: "Ilgaz", ll: [40.9, 33.6], t: Date.now() }; void 0'); // "oraya"
  t.e((once || 'AU.son = null') + '; void 0');
  return L.flatMap(([beklenen, S]) => sozler(S).map(s => [s, beklenen, oz(anla(t, s))]));
}
const yazi = x => JSON.stringify(x),
  sozler = s => s.split(/\s*\/\s*/),
  anla = (t, s) => j(t, 'asistanAnla(' + yazi(s) + ') || {}'),
  sec = ((process.argv.find(a => a.startsWith('--bolum=')) || '').split('=')[1] || Object.keys(BOLUM).join()).split(',');

const d = new Dunya({
  noktalar: [
    ['YÇN', '', 'Çınarlı', '', 39.7, 34.5],
    ['YKN-1', '', 'Dereköy', '', 39.7, 34.7],
    ['YBN', '', 'Akpınar', '', 39.7, 34.9]
  ]
});
const t = d.ac('A', {});
await d.ilerlet(3000);
let kotu = 0;
for (const ad of sec) {
  const Y = BOLUM[ad](t, d),
    K = Y.filter(([, b, c]) => b !== c);
  K.forEach(([s, b, c]) => console.log('  ' + s + ' · beklenen ' + (b || 'boş') + ', çıkan ' + (c || 'boş')));
  console.log((K.length ? 'BAŞARISIZ ' : '✓ ') + ad + ': ' + Y.length + ' söz' + (K.length ? ', ' + K.length + ' yanlış' : ''));
  kotu += K.length;
}
if (t.S.hata.length) console.log('uygulama hatası: ' + t.S.hata.slice(0, 3).join(' · '));
process.exit(kotu || t.S.hata.length ? 1 : 0);
