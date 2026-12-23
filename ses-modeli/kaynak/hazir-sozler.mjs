// Paketle hazır gelen sözler: uygulamanın sık söylediği sabit cümleler (metinler uygulamadaki soyle(…) çağrılarıyla aynı olmalı).
// Uygulama sözü birimlere böler (js/160 sozBol); birim burada varsa motor açılmadan, gecikmesiz çalınır. "300 metre sonra sağa
// dönün, ardından sola dönün" üç birimdir: uzaklıklar, dönüşler ve "ardından …" ayrı hazırlanır, her bileşimi söylenebilir.
const dizi = (a, b, adim) => Array.from({ length: Math.floor((b - a) / adim) + 1 }, (_, i) => a + i * adim),
  kucuk = s => s[0].toLocaleLowerCase('tr') + s.slice(1);

// Dönüşlerin sözleri (js/512 ygTarif)
export const MANEVRA = [
  'Sağa dönün',
  'Sola dönün',
  'Hafif sağa dönün',
  'Hafif sola dönün',
  'Keskin sağa dönün',
  'Keskin sola dönün',
  'Düz devam edin',
  'U dönüşü yapın',
  'Göbekte 1. çıkıştan çıkın',
  'Göbekte 2. çıkıştan çıkın',
  'Göbekte 3. çıkıştan çıkın',
  'Göbekte 4. çıkıştan çıkın',
  'Sağdaki çıkıştan çıkın',
  'Soldaki çıkıştan çıkın',
  'Sağdan bağlantı yoluna girin',
  'Soldan bağlantı yoluna girin',
  'Yol ayrımında sağda kalın',
  'Yol ayrımında solda kalın',
  'Yol ayrımında düz devam edin',
  'Ana yola katılın',
  'Yolun sonunda sağa dönün',
  'Yolun sonunda sola dönün'
];
// Seyrek olanlar: "ardından …" biçimi hazırlanmaz
export const SEYREK = [
  'Sağa devam edin',
  'Sola devam edin',
  'Hafif sağa devam edin',
  'Hafif sola devam edin',
  'Göbekte 5. çıkıştan çıkın',
  'Göbekte 6. çıkıştan çıkın',
  'Göbekte sağa dönün',
  'Göbekte sola dönün',
  'Göbekte düz devam edin',
  'Düz bağlantı yoluna girin',
  'Yolun sonunda hafif sağa dönün',
  'Yolun sonunda hafif sola dönün',
  'Yolun sonunda keskin sağa dönün',
  'Yolun sonunda keskin sola dönün',
  'Yola çıkın',
  'Yola çıkınca sağa dönün',
  'Yola çıkınca sola dönün',
  'Yola çıkınca hafif sağa dönün',
  'Yola çıkınca hafif sola dönün',
  'Yola çıkınca keskin sağa dönün',
  'Yola çıkınca keskin sola dönün',
  'Varış noktası sağda',
  'Varış noktası solda'
];
export const HIZLAR = [20, 30, 40, 50, 60, 70, 80, 82, 85, 90, 94, 99, 100, 110, 120];
// Kameraların sınırları (harita-tr/isaret-…): yukarıdakilere ek
export const KAMERA_HIZ = [55, 72, 95, 130, 140];
export const SOZLER = [
  // js/512 ygMesafeSoz: 100 m'ye dek onar, 1 km'ye dek ellişer metre, sonra yarımşar kilometre
  ...[...dizi(50, 90, 10), ...dizi(100, 950, 50)].map(m => m + ' metre sonra varış noktası'),
  ...['1', '1,5', '2', '2,5', '3', '3,5', '4', '4,5', '5'].map(k => k + ' kilometre sonra varış noktası'),
  ...MANEVRA,
  ...MANEVRA.map(m => 'Düz devam edin, ardından ' + kucuk(m)),
  ...SEYREK,
  'Sesli uyarılar açık',
  'Rotadan çıktınız, yeniden hesaplanıyor',
  'Varış noktasına ulaştınız',
  'Yol tarifi başladı.',
  'Yol tarifi bitti',
  ...[1, 2, 3].map(n => n + '. durağa ulaştınız'),
  ...[1, 4, 5].map(k => 'Varışa ' + k + ' kilometre kaldı'),
  // hız uyarısı: "Dikkat. Hız sınırı 90. Şimdiki hız 104. Yavaşlayın, bu ihlal kayda geçiyor." (js/490)
  ...HIZLAR.map(h => 'Dikkat. Hız sınırı ' + h + '.'),
  ...dizi(50, 125, 1).map(h => 'Şimdiki hız ' + h + '.'),
  'Yavaşlayın, bu ihlal kayda geçiyor.',
  // radar (js/110)
  ...[...HIZLAR, ...KAMERA_HIZ].map(h => 'Dikkat, radar ileride, azami hız ' + h),
  'Dikkat, ileride ortalama hız koridoru başlıyor, azami hız 90',
  'Dikkat, ileride ortalama hız kamerası var, azami hız 90',
  'Dikkat, ileride kırmızı ışık kamerası var',
  'Dikkat, ileride gezici radar noktası var, azami hız 90',
  'İleride HGS geçişi var',
  'İleride gişe var',
  'Hız koridoru bitti',
  // yolda bildirilenler (js/110 ISR_BILD)
  'Dikkat, ileride trafik yoğun',
  'Dikkat, ileride kaza bildirildi',
  'Dikkat, ileride yol çalışması bildirildi',
  'Dikkat, ileride yolun kapalı olduğu bildirildi',
  'Dikkat, ileride polis kontrolü bildirildi',
  'Dikkat, ileride görüşün kötü olduğu bildirildi',
  'Dikkat, ileride yolun buzlu olduğu bildirildi',
  'Dikkat, ileride yolda hayvan bildirildi',
  'Dikkat, rota dışına çıkıldı',
  'Güzergaha geri dönüldü',
  'Hareket izni verildi. İyi yolculuklar.',
  'Görev başvurusunda düzeltme istendi.',
  'Dikkat. Hareket izniniz yok. Aracı durdurun ve komutanınıza bildirin.',
  'Dikkat. Devamlı sürüş süresi dolmak üzere. Otuz dakika içinde mola verin.',
  'Dikkat. Sürücü devamlı sürüş süresini aştı. Mola verin.',
  'Dikkat. Sürücü yirmi dört saatlik toplam sürüş süresini aştı.',
  'Gece intikali. Mesafeyi koruyun, gereksiz telsiz görüşmesi yapmayın.',
  'Dikkat. Hava koşulları düzeldi. Komutan onayıyla intikale devam edilebilir.',
  'Dikkat dikkat. İntikali durdurun. Emniyetli bir yerde durun ve komutana bildirin.',
  'Yavaşlayın, takip mesafesini artırın.',
  'Dikkat. İleride elverişsiz hava var.',
  'Konvoy takibi bu telefona geçti.',
  'Konvoy takibi devredildi.',
  'Geçildi düğmesine basın.',
  // asistanın sabit cevapları
  'İptal edildi.',
  'Tamam, yapmıyorum.',
  'Bulunamadı.',
  'Yeni mesaj yok.',
  'Mesaj konvoya gönderildi.',
  'Aktif bir intikal yok.',
  'Zaten moladasınız.',
  'Bilgi notuna eklendi.',
  'İyi yolculuklar.',
  'Onaylıyor musunuz?',
  // ardındaki cümle hazır değilse tek başına söylenir (js/160 sozBirim)
  'Dikkat.',
  'Dikkat dikkat.'
];
