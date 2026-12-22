# HİSAR TETİK – sürüm 48: sorun avı

- **Tarih:** 22 Aralık 2026
- **Dal:** `tetik-v48` (v47'nin üstünde)
- **Uygulama sürümü:** 48 (önceki 47)
- **Kapsam:** Kullanıcının isteği: "Yeni özellik yerine uygulamayı baştan sona deneyip takılan, yanlış çalışan yerleri
  düzelt." Yeni özellik yok. Android ve iPhone uygulamalarının yerel kodu değişmedi.

## 1. Nasıl arandı

- **Rastgele gezinti ("maymun"):** her adımda görünen bir ögeye dokunan, alanlara tuhaf değerler yazan, arada geri giden ve
  sayfayı yenileyen bir betik; her adımdan sonra değişmezler denetlendi (sayfa hatası, "undefined / NaN" yazısı, tek görünüm,
  kapatılamayan pencere, yana taşma, başka ögenin örttüğü düğme, tepkisiz düğme). 15 tur, yaklaşık 8.700 adım; dört başlangıç
  durumu (ilk açılış, kayıtlı veri, deneme kaynağı, bağlı sahte sensör) ve dört ekran boyu.
- **Senaryolar:** 18 alıştırmanın her biri baştan sona (önce, sürerken, özet); iPhone'da Safari / ana ekran uygulaması
  koşulları (Bluetooth yok); küçük telefonlar (360×640, 320×568) ve iPhone ana ekran uygulamasının kullanılabilir alanı
  (390×763); 150 oturumlu, 3 atıcılı geçmiş (açılış 170 ms, Analiz 42 ms); oturum sürerken sayfa yenileme; yedekleme ve
  geri yükleme; 30 harfli boşluksuz adlar.
- Betikler depoda değil (geçici çalışma araçları); bulunan her sorunun denetimi `test/kullanim_testi.js` içinde.

## 2. Bulunanlar ve düzeltmeler

| # | Sorun | Düzeltme |
|---|---|---|
| 1 | **Oturum sürerken "Dur" düğmesi ekranda değildi.** Alt çubuk içeriğin sonundaydı; 430×932 dışındaki her telefonda (iPhone ana ekran uygulamasında da) görmek için kaydırmak gerekiyordu. Uzun özetlerde "Yeni oturum" da öyle. | Alt çubuk ekranın altına yapışır (`position:sticky`). |
| 2 | **Küçük telefonda "Başla" düğmesi ekranın altında kalıyordu** (360×640'ta yarısı, 320×568'de tamamı). | Düğme, sığmadığında ekranın altına yapışan şeritte durur; 700 px'ten kısa ekranda 84 px. |
| 3 | Kısa ekranda atıştan sonra **skor görünmüyordu** (hedef bütün yeri kaplıyordu). | Hedef, skor satırı ve alt çubuk sığacak kadar küçülür (en az 200 px). Boyu `hedefSigdir()` yerinde ölçer: hedefin üstündeki alıştırma panelinin boyu yazı tipine göre değişir. |
| 4 | **Bildirim (toast) altındaki düğmeye basmayı engelliyordu** (3–9 sn). Gezintide en sık çıkan sorun; geniş ekranda pencerelerin "Tamam" düğmesinin tam üstüne geliyordu. | `pointer-events:none`: dokunuş alttaki ögeye gider. |
| 5 | **Bluetooth'u olmayan cihazda (iPhone'da Safari ve ana ekran uygulaması) "Başla" çıkmaza giriyordu:** pencere "Sensörü aç ve Bağlan'a dokun" diyordu; Bağlan orada çalışamaz. Sensörsüz deneme yolu yalnız Sensörler ekranının en altındaydı. | Pencere nedeni yazar (Bluefy yolu) ve iki seçenek sunar: **Deneme modu** (hemen başlar) ve **Telefonun sensörü**. Bluetooth olan cihazda da seçenekler Bağlan'ın altında durur. Durum satırı o cihazlarda "Bağlan'a dokun" demez. |
| 6 | Sensörler ekranında Bluetooth notu iki kez yazıyordu. | Kartın içindeki kopya kaldırıldı. |
| 7 | **Tarayıcıda geri tuşu uygulamadan çıkarıyordu** (Android'de Chrome ve ana ekran uygulaması; iPhone'da kenardan kaydırma hiçbir şey yapmıyordu). | Açık her katman (pencere, sayfa, oturum, sekme) için geçmişe bir kayıt eklenir; geri gidiş katmanı kapatır (`__hisarBack`, telefon uygulamasındakiyle aynı sıra). Oturum sürerken geri "Oturumu bitir" diye sorar. Ana ekranda açık bir şey yokken geri, olağan biçimde uygulamadan çıkar. |
| 8 | **Yedekten geri yüklemede gruplar ve ayarlar gelmiyordu** (yalnız oturumlar ve oturumu olan atıcılar). | Gruplar, grup üyesi atıcılar, elle eklenen silahlar da gelir. Uygulama yeni kurulmuşsa kişisel ayarlar da alınır (atıcı adları, el, silah, atış tipi, mesafe, sesler, alıştırma ayarları, eğitim programı). Cihaza bağlı olanlar (sensör eşleşmesi, kalibrasyon, montaj yönü, kamera / lazer ayarı) alınmaz. Var olanın üstüne yazılmaz; ikinci kez içe aktarmak çoğaltmaz. |
| 9 | Yana taşma: AKM kartındaki uzun kaynak adresi; 320 px'te Karşılaştır tablosu; 30 harfli boşluksuz atıcı / silah / grup adı altı ekranı yana kaydırıyordu. | Adresler ve adlar bölünür; tablo sütunları sabit. Atıcı adı her yoldan en çok 30 harf. |
| 10 | Tepkisiz düğmeler: atış yokken "İzi oynat" / "Bütün izleri oynat"; deneme modunda Sensörler › Yön testi. | Nedenini söyler. |
| 11 | Güvenlik uyarısı kutusu oturum ekranından çıkınca başka ekranın üstünde 3 sn kalıyordu. | Ekran değişince kapanır. |
| 12 | Sürerken yarıda kalan oturum (sayfa kapandı) geçmişte "0 sn" görünüyordu. Atışlar kaybolmuyor (her atışta kaydediliyor). | Süre son atışın zamanından alınır. |

1, 2, 5, 7 ve 8 önceki sürümlerde de vardı.

## 3. Bakılıp sorun bulunmayanlar

- Oturum sürerken sayfa yenilenirse atışlar kaybolmuyor (her atışta kaydediliyor).
- Depolama dolunca (kota taklidiyle denendi) en eski oturumların izleri silinip skorlar korunuyor, yeni oturum kaydediliyor,
  kullanıcı uyarılıyor.
- Sayı alanları (mesafe, par, ritim, çap) virgül, boş, harf ve sınır dışı değerde varsayılana / sınıra dönüyor (kod okundu;
  gezintide bozuk yazı çıkmadı).
- Gün, hafta ve seri hesapları; 18 alıştırmanın özetleri; arayüzde kalmış İngilizce sözcük yok.

## 4. Testler

`bash tetik/test/hepsi.sh`: sensör yazılımı, Android sayfa güncellemesi ve 34 tarayıcı testi.

- Yeni: `kullanim_testi.js` (90 denetim): yukarıdaki 12 maddenin her biri. Sürüm 47'ye karşı çalıştırıldığında ilk bölümden
  başlayarak başarısız oluyor (Dur / Başla görünmüyor, bildirim dokunuşu kesiyor, pencerede sensörsüz seçenek yok).

## 5. Gerçek cihazda denenmeyenler

- iPhone'da kenardan kaydırarak geri gitme ve Android'de sistem geri tuşu (Chromium'da `history.back` ile denendi).
  Chrome, kullanıcı dokunmadan eklenen geçmiş kaydını geri tuşunda atlayabilir; kayıtlar bu yüzden dokunuşla eklenir.
- Alt çubuğun ve Başla şeridinin gerçek telefondaki görünümü (ekran görüntüleri Chromium'dan; iPhone boşlukları taklit).
- Komutan ekranı (sonuçların Hisar 360'a gitmesi) bu sürümün konusu değil: Hisar 360 tarafındaki kurulum bekliyor.
