#!/usr/bin/env node
// Söyleniş sınaması (tarayıcısız, <1 sn): sesli okunacak yazı doğru söze çevriliyor mu (kaynak/js/158-ses-soylenis.js konusmaMetni)
// ve söz, ses motoruna doğru birimlere bölünüyor mu (160 sozBol).
//
//   node sinama/soylenis.mjs            → bütün örnekler; tutmayan varsa çıkış kodu 1
//   node sinama/soylenis.mjs "06 DNM 245, 80 km/sa"   → verilen yazının okunuşunu gösterir
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const K = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'kaynak', 'js');
const oku = f => fs.readFileSync(path.join(K, f), 'utf8');
const bolucu = /\nfunction sozBol\([\s\S]*?\n\}\n/.exec(oku('160-ses-uyari.js'));
if (!bolucu) throw new Error('160 içinde sozBol bulunamadı');
const { konusmaMetni, sozBol, soyYolAdi } = new Function(
  oku('158-ses-soylenis.js') + bolucu[0] + '\nreturn { konusmaMetni, sozBol, soyYolAdi };'
)();

if (process.argv[2]) {
  const m = konusmaMetni(process.argv.slice(2).join(' '));
  console.log(m + '\n' + JSON.stringify(sozBol(m), null, 1));
  process.exit(0);
}

const ORNEK = [
  // kontrol noktası kodları
  ['YKN-2', 'Yeke ne iki'],
  ['YKN', 'Yeke ne'],
  ['YÇN', 'Yeçe ne'],
  ['YBN', 'Yebe ne'],
  ['YKN-3’e 5 km', 'Yeke ne üçe beş kilometre'],
  ['Sıradaki nokta YKN-1 Akpınar.', 'Sıradaki nokta Yeke ne bir Akpınar.'],
  // hız, uzaklık, süre
  ['80 km/sa', 'seksen kilometre saat'],
  ['Hız 90km/sa', 'Hız doksan kilometre saat'],
  ['300 metre sonra sağa dönün', 'üç yüz metre sonra sağa dönün'],
  ['450 metre sonra Göbekte 2. çıkıştan çıkın', 'dört yüz elli metre sonra göbekte ikinci çıkıştan çıkın'],
  ['1.250 m', 'bin iki yüz elli metre'],
  ['4.2 km', 'dört virgül iki kilometre'],
  ['4,2 km', 'dört virgül iki kilometre'],
  ['2,0 km', 'iki kilometre'],
  ['2,5 km', 'iki buçuk kilometre'],
  ['0,5 km', 'yarım kilometre'],
  ['1,05 km', 'bir virgül sıfır beş kilometre'],
  ['2 sa 5 dk, 164 km', 'iki saat beş dakika, yüz altmış dört kilometre'],
  ['3-5 dk', 'üç ile beş dakika'],
  ['~10 dk', 'yaklaşık on dakika'],
  ['rüzgâr 12 m/s', 'rüzgâr on iki metre saniye'],
  // saat ve tarih
  ['23.45', 'yirmi üç kırk beş'],
  ['23:45', 'yirmi üç kırk beş'],
  ['varış saat 08.05', 'varış saat sıfır sekiz sıfır beş'],
  ['saat 16.05’te', 'saat on altı sıfır beşte'],
  ['saat 14.34’e kadar', 'saat on dört otuz dörde kadar'],
  ['09.00-17.00', 'sıfır dokuz sıfır sıfır ile on yedi sıfır sıfır'],
  ['21.12.2026', 'yirmi bir aralık iki bin yirmi altı'],
  ['121600 ARA C 26', 'on iki aralık iki bin yirmi altı, saat on altı sıfır sıfır'],
  // yüzde, sayı, sıra sayısı
  ['%5', 'yüzde beş'],
  ['%5-10', 'yüzde beş ile on'],
  ['pil %20’nin altında', 'pil yüzde yirminin altında'],
  ['-5°C', 'eksi beş derece'],
  ['1000', 'bin'],
  ['1000000', 'bir milyon'],
  ['2026', 'iki bin yirmi altı'],
  ["4'üncü Bölük", 'dördüncü Bölük'],
  ["1'inci Takım", 'birinci Takım'],
  ['2. çıkıştan çıkın', 'ikinci çıkıştan çıkın'],
  ['3. durağa ulaştınız', 'üçüncü durağa ulaştınız'],
  ['1254. Sok.', 'bin iki yüz elli dördüncü Sokak'],
  ['25/1. Sokak', 'yirmi beş bölü birinci Sokak'],
  ['100 metre sonra sağa dönün, 1254/3 Sokak', 'yüz metre sonra sağa dönün, bin iki yüz elli dört bölü üç Sokak'],
  // cümle sonundaki sayı sıra sayısı değildir, saat de
  ['Hız sınırı 90. Hızınız 104. Hızınızı düşürün.', 'Hız sınırı doksan. Hızınız yüz dört. Hızınızı düşürün.'],
  ['Varış 14.20. Konvoy duruyor', 'Varış on dört yirmi. Konvoy duruyor'],
  ['Kalkış 06.30. Araç hazır', 'Kalkış sıfır altı otuz. Araç hazır'],
  // yol adları (telefondaki yol ağının 119 bin adı okunup düzeltildi, v262)
  ['75. Yıl Caddesi', 'yetmiş beşinci Yıl Caddesi'],
  ['100. YIL BLV.', 'yüzüncü Yıl Bulvarı'],
  ['15 Temmuz Şehitler Köprüsü', 'on beş Temmuz Şehitler Köprüsü'],
  ['1. Ara Sokak', 'birinci Ara Sokak'],
  ['Adliye 1.Sk', 'Adliye birinci Sokak'],
  ['287 sk.', 'iki yüz seksen yedi Sokak'],
  ['C311. Sokak', 'ce üç yüz on birinci Sokak'],
  ['5.San. Caddesi', 'beşinci Sanayi Caddesi'],
  ['II. Beyazıt Köprüsü', 'ikinci Beyazıt Köprüsü'],
  ['V. Cadde', 'beşinci Cadde'],
  ['Bolu III Tüneli', 'Bolu üç Tüneli'],
  ['Prof. Dr. Ali Kaya Cd', 'Profesör Doktor Ali Kaya Caddesi'],
  ['Şht. Uzm. Çvş. Can Kaya Sokağı', 'Şehit Uzman Çavuş Can Kaya Sokağı'],
  ['Şht.J.Er Can Kaya Cad.', 'Şehit je Er Can Kaya Caddesi'],
  ['Şh. Üst. Çvş. Can Kaya Sk.', 'Şehit Üstçavuş Can Kaya Sokak'],
  ['M.T.A. Sokak', 'me te a Sokak'],
  ['Dudullu O. S. B. Kavşağı', 'Dudullu o se be Kavşağı'],
  ['İBB Köprüsü', 'i be be Köprüsü'],
  ['DSİ Sokak', 'de se i Sokak'],
  ['TOKİ Caddesi', 'Toki Caddesi'],
  ['KARS yönü', 'Kars yönü'],
  ['TNK.TĞM. CAN KAYA', 'Tank Teğmen Can Kaya'],
  ['G Blok', 'ge Blok'],
  ['Mng Kargo', 'me ne ge Kargo'],
  ['30 san. bekleyin', 'otuz saniye bekleyin'],
  // plaka, yol, telefon
  ['06 DNM 245', 'sıfır altı de ne me iki yüz kırk beş'],
  ['06 TNK 042 plakalı araç', 'sıfır altı te ne ke sıfır kırk iki plakalı araç'],
  ['123456 plakalı araç', 'yüz yirmi üç dört yüz elli altı plakalı araç'],
  ['Sağa dönün, D750 (Atatürk Bulvarı)', 'Sağa dönün, de yedi yüz elli, Atatürk Bulvarı'],
  ['O-21', 'o yirmi bir'],
  ['0500 123 45 67', 'sıfır beş yüz, yüz yirmi üç, kırk beş, altmış yedi'],
  // rütbeler
  ['Tnk.Yzb. Kemal AYDIN', 'Tank Yüzbaşı Kemal Aydın'],
  ['P.Ütğm.', 'Piyade Üsteğmen'],
  ['Hv.Svn.Alb.', 'Hava Savunma Albay'],
  ['Asteğm.', 'Asteğmen'],
  ['Tğm.', 'Teğmen'],
  ['Bnb.', 'Binbaşı'],
  ['Yb.', 'Yarbay'],
  ['Astsb.Kd.Üçvş. Ali ÖZ', 'Astsubay Kıdemli Üstçavuş Ali Öz'],
  ['Astsb.Bçvş.', 'Astsubay Başçavuş'],
  ['Uzm.Çvş. Can KAYA', 'Uzman Çavuş Can Kaya'],
  ['Onb.', 'Onbaşı'],
  ["2'nci Bl.K.lığı", 'ikinci Bölük Komutanlığı'],
  // kısaltma, büyük harf, simge
  ['GPS zayıf', 'ge pe se zayıf'],
  ['GPS’i açın', 'ge pe seyi açın'],
  ['AÜB', 'a ü be'],
  ['AKPINAR', 'Akpınar'],
  ['IŞIK', 'Işık'],
  [
    '⛔ DURDURMA UYARISI ALINDI – 06 DNM 245 · saat 14.05',
    'Durdurma Uyarısı Alındı, sıfır altı de ne me iki yüz kırk beş, saat on dört sıfır beş'
  ],
  ['Akpınar yakını (4 km) · konum 39.64445, 34.15490', 'Akpınar yakını, dört kilometre, konum koordinatı ekranda'],
  ['Satır bir\nSatır iki', 'Satır bir. Satır iki'],
  ['Hazır… devam', 'Hazır. devam'],
  ['bak https://ornek.org/a?b=1', 'bak bağlantı'],
  ['', ''],
  [null, ''],
  ['…', ''],
  // sayıdan sonraki nokta: cümlenin sonu mu, sıra sayısı mı (v264)
  ['Hız sınırı 90. Yol kaygan.', 'Hız sınırı doksan. Yol kaygan.'],
  ['Saat 8. Yola çıkıyoruz.', 'Saat sekiz. Yola çıkıyoruz.'],
  ['D-400. Konvoy durdu', 'de dört yüz. Konvoy durdu'],
  ['Hız 80. Araç durdu.', 'Hız seksen. Araç durdu.'],
  ['Hız 80. Sıradaki nokta Kocapınar.', 'Hız seksen. Sıradaki nokta Kocapınar.'],
  ['Hız sınırı 80. Tünel girişine dikkat', 'Hız sınırı seksen. Tünel girişine dikkat'],
  ['2. Araç arızalandı', 'ikinci Araç arızalandı'],
  ['Konvoydaki 2. Araç arızalandı', 'Konvoydaki ikinci Araç arızalandı'],
  ['3. araç geride kaldı', 'üçüncü araç geride kaldı'],
  ['1, 2. Bölük hazır', 'bir, ikinci Bölük hazır'],
  ['1. ve 2. Araç bekliyor', 'birinci ve ikinci Araç bekliyor'],
  ['Uygulama Okulu 1. 2. Kademe', 'Uygulama Okulu birinci, ikinci Kademe'],
  ['2. kontrol noktası', 'ikinci kontrol noktası'],
  ['1. Organize Sanayi Bölgesi', 'birinci Organize Sanayi Bölgesi'],
  // numaralı liste: baştaki sayı maddenin numarasıdır
  ['1. YÇN geçildi.\n2. Mola verildi.\n3. Konvoy hareket etti.', 'bir: Yeçe ne geçildi. iki: Mola verildi. üç: Konvoy hareket etti.'],
  // kısaltmaya benzeyen sözcükler
  ['Aracı bul.', 'Aracı bul.'],
  ['Aracı garaja sok. Kapıyı kapat.', 'Aracı garaja sok. Kapıyı kapat.'],
  ['gül sok. no 5', 'gül Sokak no beş'],
  ['Atatürk Bul. 12', 'Atatürk Bulvarı on iki'],
  ['2 st sonra', 'iki saat sonra'],
  ['45,5 MHz', 'kırk beş buçuk megahertz'],
  ['Hz. Ali Camii', 'Hazreti Ali Camii'],
  // büyük harfle yazılmış sözcükler
  ['KAMP ALANI', 'Kamp Alanı'],
  ['SEMT PAZARI', 'Semt Pazarı'],
  ['FORD CARGO', 'Ford Cargo'],
  ['TOGG', 'Togg'],
  ['MORG', 'Morg']
];
// yolun adı söz içinde (soyYolAdi)
const YOL = [
  ['2. Gül Sokak', 'ikinci Gül Sokak'],
  ['Toptancılar 12. Yeni Sokak', 'Toptancılar on ikinci Yeni Sokak'],
  ['Akpınar - Kocapınar Yolu', 'Akpınar Kocapınar Yolu'],
  ['D400 · Atatürk Caddesi', 'de dört yüz, Atatürk Caddesi']
];
// birimler: [söz, [motora verilen metinler]]
const BIRIM = [
  ['Dikkat, rota dışına çıkıldı', [', dikkat, rota dışına çıkıldı.']],
  ['Hız sınırı 90. Hızınızı düşürün!', [', hız sınırı doksan.', ', hızınızı düşürün!']],
  ['İyi yolculuklar.', [', iyi yolculuklar.']],
  // "Dikkat." ardındaki cümleyle tek birim
  [
    'Dikkat. Hız sınırı 90. Şimdiki hız 104. Yavaşlayın, bu ihlal kayda geçiyor.',
    [', dikkat, hız sınırı doksan.', ', şimdiki hız yüz dört.', ', yavaşlayın, bu ihlal kayda geçiyor.']
  ],
  ['Dikkat dikkat. İntikali durdurun.', [', dikkat dikkat, intikali durdurun.']],
  ['Dikkat.', [', dikkat.']],
  ['...', []],
  // kalıp sözler ek yerinden de bölünür: manevra ve hız sınırı hazır gelir
  ['300 metre sonra Sağa dönün', [', üç yüz metre sonra,', ', sağa dönün.']],
  ['450 metre sonra varış noktası', [', dört yüz elli metre sonra,', ', varış noktası.']],
  ['Göbekte 2. çıkıştan çıkın, Cumhuriyet Caddesi', [', göbekte ikinci çıkıştan çıkın, Cumhuriyet Caddesi.']],
  ['Dikkat, radar ileride, azami hız 90', [', dikkat, radar ileride.', ', azami hız doksan.']],
  ['İleride HGS geçişi var', [', ileride he ge se geçişi var.']],
  ['O-5 üzerinde 12 km devam edin', [', o beş üzerinde on iki kilometre devam edin.']],
  [
    '2 km sonra 12 numaralı çıkıştan çıkın. Tepeören yönü',
    [', iki kilometre sonra,', ', on iki numaralı çıkıştan çıkın.', ', tepeören yönü.']
  ],
  // yönlendirmenin sözleri (512): uzaklık, dönüş ve "ardından …" ayrı birimdir, hepsi hazır gelir; yol adı arada üretilir
  ['300 metre sonra sağa dönün, ardından sola dönün', [', üç yüz metre sonra,', ', sağa dönün.', ', ardından sola dönün.']],
  [
    '1,5 kilometre sonra soldan bağlantı yoluna girin. Çınarlı Bulvarı yönü, ardından göbekte 1. çıkıştan çıkın',
    [
      ', bir buçuk kilometre sonra,',
      ', soldan bağlantı yoluna girin.',
      ', çınarlı Bulvarı yönü.',
      ', ardından göbekte birinci çıkıştan çıkın.'
    ]
  ],
  ['D400 üzerinde 45 kilometre devam edin', [', de dört yüz üzerinde kırk beş kilometre devam edin.']],
  ['Varışa 5 kilometre kaldı', [', varışa beş kilometre kaldı.']],
  // kameralar (110): tür ve sınır ayrı
  [
    'Dikkat, ileride ortalama hız koridoru başlıyor, azami hız 90',
    [', dikkat, ileride ortalama hız koridoru başlıyor.', ', azami hız doksan.']
  ],
  ['Dikkat, ileride gezici radar noktası var, azami hız 82', [', dikkat, ileride gezici radar noktası var.', ', azami hız seksen iki.']],
  ['Dikkat, ileride kırmızı ışık kamerası var', [', dikkat, ileride kırmızı ışık kamerası var.']],
  ['Koridordaki ortalama hızınız 96, azami hız 90', [', koridordaki ortalama hızınız doksan altı.', ', azami hız doksan.']],
  ['Yavaşlayın, takip mesafesini artırın.', [', yavaşlayın, takip mesafesini artırın.']]
];

let kalan = 0;
const bak = (ad, sonuc, beklenen) => {
  if (JSON.stringify(sonuc) === JSON.stringify(beklenen)) return;
  kalan++;
  console.error('TUTMADI ' + JSON.stringify(ad) + '\n   beklenen: ' + JSON.stringify(beklenen) + '\n   çıkan   : ' + JSON.stringify(sonuc));
};
for (const [y, b] of ORNEK) {
  const s = konusmaMetni(y);
  bak(y, s, b);
  if (/[^\p{L}\s.,!?:]/u.test(s)) bak(y + ' (yalnız harf ve noktalama kalmalı)', s, '—');
  bak(y + ' (ikinci kez)', konusmaMetni(s), s); /* kendi çıktısını değiştirmez: iki kez geçen söz bozulmaz */
}
for (const [y, b] of YOL) bak(y + ' (yol adı)', konusmaMetni(soyYolAdi(y)), b);
for (const [y, b] of BIRIM)
  bak(
    y,
    sozBol(konusmaMetni(y)).map(x => x.m),
    b
  );
// saklı değilse ayrılıp okunan birimler: ilk parça hazır sözdür, hemen söylenir
const AYRI = [
  ['Dikkat. 06 DNM 245 yanıt vermedi.', [', dikkat.', ', sıfır altı de ne me iki yüz kırk beş yanıt vermedi.']],
  ['Yolun sonunda sola dönün, D750', [', yolun sonunda sola dönün.', ', de yedi yüz elli.']],
  ['Yavaşlayın, takip mesafesini artırın.', []]
];
for (const [y, b] of AYRI)
  bak(
    y + ' (ayrı)',
    (sozBol(konusmaMetni(y))[0].ayri || []).map(x => x.m),
    b
  );
// uzun söz: hiçbir birim motorun sınırını aşmaz, sözcük kaybolmaz
const uzun = konusmaMetni(Array(12).fill('Emniyetli bir yerde durun, dörtlüleri yakın ve komutana bildirin').join(' ')),
  U = sozBol(uzun);
bak('uzun söz bölünür', U.length > 4 && U.every(b => b.m.length <= 135), true);
bak(
  'uzun sözde sözcük kaybolmaz',
  U.map(b => b.m.slice(2))
    .join(' ')
    .replace(/[.,]/g, '')
    .toLocaleLowerCase('tr'),
  uzun.replace(/[.,]/g, '').toLocaleLowerCase('tr')
);
console.log(
  (kalan ? kalan + ' örnek tutmadı' : 'söyleniş tamam') + ' · ' + (ORNEK.length + YOL.length + BIRIM.length + AYRI.length + 2) + ' örnek'
);
process.exit(kalan ? 1 : 0);
