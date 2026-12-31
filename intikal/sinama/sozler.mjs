#!/usr/bin/env node
// Söylenen söz doğru anlaşılıyor mu (js/770, 772, 774). Tarayıcısızdır (sanal/), saat sınamanın elindedir. Yeni söylenen söz önce buraya yazılır.
//
//   vakit     başka zamanı anlatan söz şimdi iş yaptırmaz ("8'de yola çıkıyoruz", "dün yola çıktık"); az önceki saat şimdidir
//   cevap     uygulamanın sorusuna verilen cevap: evet, hayır, belli değil (yeniden sorulur) ya da cevap değil (başka bir iş)
//   haber     "komutana … bildir": konvoya olay bildirimi mi, mesaj mı; kime, hangi sözle, şimdi mi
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
    hayir: `hayır / silme / yok / vazgeç / iptal / dur / istemiyorum / sakın silme / evet demedim hayır / kalsın / dursun / birazdan / sonra /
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
    hayir: `çıkma / çıkmayalım / hayır / sonra çıkarız / birazdan çıkacağız / bekle / on dakika bekle / daha değil / hayır Ilgaz'a`,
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

// uydurma rehber: söz → bulunanlar (söyleyenin bölüğü yok; 1'inci Bölük'ten biri)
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
