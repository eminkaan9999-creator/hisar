// Paketle hazır gelen sözler: uygulamanın sık söylediği sabit cümleler (metinler uygulamadaki soyle(…) çağrılarıyla aynı olmalı).
// Uygulama sözü birimlere böler (js/160 sozBol); birim burada varsa motor açılmadan, gecikmesiz çalınır. "300 metre sonra sağa
// dönün" iki birimdir: uzaklıklar ve manevralar ayrı hazırlanır, her ikilisi söylenebilir.
const dizi = (a, b, adim) => Array.from({ length: Math.floor((b - a) / adim) + 1 }, (_, i) => a + i * adim);

export const MANEVRA = [
  'Sağa dönün',
  'Sola dönün',
  'Hafif sağa dönün',
  'Hafif sola dönün',
  'Keskin sağa dönün',
  'Keskin sola dönün',
  'Düz devam edin',
  'Sağa devam edin',
  'Sola devam edin',
  'Hafif sağa devam edin',
  'Hafif sola devam edin',
  'U dönüşü yapın',
  'Göbekte 1. çıkıştan çıkın',
  'Göbekte 2. çıkıştan çıkın',
  'Göbekte 3. çıkıştan çıkın',
  'Göbekte 4. çıkıştan çıkın',
  'Göbekte çıkın',
  'Bağlantı yoluna girin',
  'Çıkıştan çıkın',
  'Çatalda soldan devam edin',
  'Çatalda sağdan devam edin',
  'Çatalda düz devam edin',
  'Yolun sonunda sağa dönün',
  'Yolun sonunda sola dönün',
  'Sağa katılın',
  'Sola katılın'
];
export const HIZLAR = [20, 30, 40, 50, 60, 70, 80, 82, 85, 90, 94, 99, 100, 110, 120];
export const SOZLER = [
  ...dizi(250, 600, 10).map(m => m + ' metre sonra, varış noktası'),
  ...MANEVRA,
  'Sesli uyarılar açık',
  'Rotadan çıktınız, yeniden hesaplanıyor',
  'Varış noktasına ulaştınız',
  'Yol tarifi başladı.',
  'Yol tarifi bitti',
  // hız uyarısı: "Dikkat. Hız sınırı 90. Şimdiki hız 104. Yavaşlayın, bu ihlal kayda geçiyor." (js/490)
  ...HIZLAR.map(h => 'Dikkat. Hız sınırı ' + h + '.'),
  ...dizi(50, 125, 1).map(h => 'Şimdiki hız ' + h + '.'),
  'Yavaşlayın, bu ihlal kayda geçiyor.',
  // radar (js/110)
  ...HIZLAR.map(h => 'Dikkat, radar ileride, azami hız ' + h),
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
