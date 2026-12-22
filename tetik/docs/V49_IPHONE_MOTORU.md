# HİSAR TETİK – sürüm 49: iPhone'un tarayıcı motorunda deneme

- **Tarih:** 22 Aralık 2026
- **Dal:** `tetik-v49` (v48'in üstünde)
- **Uygulama sürümü:** 49 (önceki 48)
- **Kapsam:** Sürüm 48'deki sorun avının devamı. O sürümün düzeltmeleri yalnız Chromium'da ölçülmüştü; kullanıcının telefonu
  iPhone. iPhone'daki bütün tarayıcılar, ana ekrana eklenen uygulama ve Hisar Tetik'in iPhone uygulaması WebKit motorunu
  kullanır. Bu sürümde uygulama o motorda baştan sona denendi; çıkan tek gerçek hata düzeltildi, denemeler kalıcı hale getirildi.
  Android ve iPhone uygulamalarının yerel kodu değişmedi.

## 1. Nasıl denendi

- **iPhone simülatörü (gerçek iOS, gerçek WebKit; `tetik-ios.yml`):** oturum ekranı açılıp ölçüldü ve görüntüsü alındı.
  iPhone 17, iOS 26.2, kullanılabilir alan 402×778. Serbest Antrenman ve Atış Zamanlayıcısı: Başla, Dur ve Yeni oturum
  düğmeleri kaydırmadan ekranda; hedef ve skor alt çubuğun üstünde (zamanlayıcıda hedef 331 px'e küçülüyor). Ölçüler
  Chromium'dakiyle birkaç piksel farkla aynı. Sensörsüz başlatma kâğıdındaki "Deneme modu" yolu da orada çalıştı.
- **Linux'ta WebKit (Playwright; `tetik-testler.yml`, `webkit` işi):** 34 tarayıcı testinin tamamı bir kez WebKit'te
  çalıştırıldı. 29'u değişiklik gerekmeden geçti (düzen 67, kullanım 90, bütün ekranların taşma denetimi dahil); biri
  gerçek hatayı gösterdi (1. bulgu), dördü ortamın sınırı (aşağıda).
- **Safari (simülatör, yayındaki web sürümü):** sensörsüz başlatma kâğıdı ve iPhone'a özel Bluetooth açıklaması gerçek
  Safari'de göründüğü gibi kaydedildi (bilgi için; Safari'de sayfaya betik verilemez).

## 2. Bulunanlar

| # | Bulgu | Sonuç |
|---|---|---|
| 1 | **Unit CamS3 iPhone'da hiçbir yoldan çalışmıyordu.** Tarayıcıda ve ana ekran uygulamasında Apple'ın kısıtı yüzünden bağlanılamadığı biliniyordu ve uygulama "iPhone uygulaması gerekir" diyordu. Ama iPhone uygulamasında da çalışamazdı: WebKit, kameranın akışını (`multipart/x-mixed-replace`) `fetch`'e okutmuyor. Yanıt başlığı geliyor, gövdeyi okurken "Load failed" dönüyor; `XMLHttpRequest` de aynı. Resim etiketiyle alınan akış da işe yaramıyor (parçaların kendi başlığında CORS izni olmadığı için tuvalden okunamıyor). Sürüm 46'da yalnız Chromium'da denenmişti. | **Düzeltildi.** Akış okunamayınca kareler tek tek istenir (`GET /api/v1/capture`, `c3Yokla`); iPhone uygulamasında akış hiç denenmez. Saniyede en çok 14 istek; her kare çözülüp çizildikten sonra sıradaki istenir. Kopma, yeniden bağlanma, hedef bulma, lazer süresi aynı kodla çalışır. |
| 2 | Kamera hiç yoksa WebKit `NotFoundError` yerine `OverconstrainedError` ("Invalid constraint") veriyor; uygulama bunu İngilizce haliyle yazıyordu. | "Telefonda kamera bulunamadı." |
| 3 | Akıllı Hedef testinde WebKit'te kamera açılmıyordu: sahte kamera `navigator.mediaDevices` nesnesine yazılıyordu, WebKit çöp toplamadan sonra nesneyi yeniden üretince gerçek kamera isteniyordu. Uygulamanın değil testin kusuru. | Sahte kamera `MediaDevices.prototype` üzerine kurulur. |
| 4 | Telefon kamerasında kare zamanı tarayıcının verdiği değerden alınıyor (`captureTime`, yoksa `expectedDisplayTime`); değer denetlenmiyordu. WebKit `captureTime`'ı çoğu zaman vermiyor, kendi testlerinde de güvenilmez sayılıyor. Değer başka bir saatle gelirse atışla eşleşmez, lazer hiç görülmez. Gerçek iPhone'da ölçülemedi; önlem olarak eklendi. | Değer şimdiki zamandan uzaksa (1 sn ileri, 5 sn geri) kullanılmaz; şimdiki zaman alınır. |
| 5 | Sürüm 48 yayınlanırken iPhone paketinin yayını bir kez durdu: simülatördeki güncelleme adımı sırasında GitHub Pages tek bir 503 yanıtı verdi. | Adım, sunucu geçici hata verirse 3 kez dener. |
| 6 | `tetik-ios.yml` hangi daldan çalışırsa çalışsın paketi yayınlıyordu (`tetik-ios` dalına itilen deneme de yayına giderdi). | Yalnız `main`'den yayınlanır; öbür dallarda derleme ve simülatör testi çalışır. |

Linux WebKit'inde çalışmayan testler uygulamanın değil ortamın sınırı: `lazer_testi`, `hedef_testi` ve `akilli_hedef_testi`
(sahte kameranın tuval görüntüsü orada düzensiz ve düşük kare hızıyla, renk dönüşümünden geçerek geliyor; kısa lazer
darbeleri kaçıyor; aynı testlerin geri kalan denetimleri geçiyor),
`komut_testi` (konuşma sentezi yok; iPhone yolu `iphone_komut_testi` ile deneniyor). `cams3_testi` akış yolunu dener,
WebKit'te çalışmaması beklenen şeydir; oradaki yol `cams3_tek_testi` ile deneniyor.

Kareleri tek tek alma yolu kameranın fabrika yazılımının kaynağına göre yazıldı (m5stack/UnitCamS3-UserDemo,
`firmware/src/apis/camera/api_cam.cpp`): `GET /api/v1/capture` tek JPEG verir, `Content-Length` ve
`Access-Control-Allow-Origin: *` başlıklarıyla; kamera 640×480, en yeni kareyi verir (`CAMERA_GRAB_LATEST`). Aynı kaynakta
görülen bir ayrıntı kurulum yazısına eklendi: kamera zamanlı fotoğraf gönderme kipindeyse (`server_poster.cpp`) Wi-Fi ağını
açılıştan 10 saniye sonra kapatır; fabrika ayarında ağ açık kalır.

## 3. Kalıcı hale gelen denetimler

- `ios/sim_test.sh` 7. adım, `ios/oturum_olc.js`: oturum ekranı her yayında iPhone simülatöründe ölçülür
  ("duzen basla|dur|sigma|yeni: TAMAM"). Sürüm 47'ye karşı çalıştırıldığında Dur düğmesini ekran dışında bulur.
- `ios/sim_test.sh` 8. adım, `ios/cams3_olc.js`, `ios/sahte_cams3_calistir.js`: simülatördeki uygulama, derleme makinesinde
  çalışan sahte CamS3'e bağlanır, kareleri çözer ve görüntüdeki Hisar Akıllı Hedef'i bulur. "cams3 akis: BILGI" satırı
  iPhone'un akışı okutup okutmadığını yazar.
- `tetik-testler.yml`, `webkit` işi: 35 tarayıcı testinin 30'u her değişiklikte WebKit'te de çalışır (üç parça, koşut).
  `TARAYICI=webkit node tetik/test/<test>.js` ile tek test de çalıştırılabilir.
- `test/cams3_tek_testi.js` (yeni, 39 denetim): kareleri tek tek alma yolu baştan sona. Chromium'da sahte kameranın akışı
  veri vermeden kesilir (`akisYok`); WebKit'te akış gerçekten motor yüzünden okunamaz. Son bölüm: iPhone uygulamasında akış
  hiç istenmez. `test/cams3_testi.js`'e: akışı okuyabilen tarayıcıda tek kare yoluna geçilmediği.

## 4. Doğrulanamayanlar

- **Gerçek CamS3 ile iPhone uygulaması.** Sahte kamera isteğe anında yanıt verir; gerçek kamerada tek kare isteği daha
  yavaştır ve kare hızı akıştakinden düşük olur (ölçülmedi). Sensöre takılı lazer bunu kendiliğinden karşılar (yanma süresi
  kare hızına göre uzar). Lazer eğitim fişeğinin darbesi sabit ve kısadır: kare hızı düşükse bazı atışlar görülmeyebilir.
- **Ana ekrana eklenen web uygulaması (kullanıcının kullandığı).** Simülatörde betikle açılamıyor; ölçüm aynı sayfanın iPhone
  uygulamasındaki ve Safari'deki halinden. Kenardan kaydırarak geri gitme hareketi de denenemedi.
- iPhone'da tarayıcıdan ve ana ekran uygulamasından CamS3'e bağlanmak hâlâ mümkün değil (Apple'ın kısıtı); uygulama bunu
  yazıyor ve iPhone uygulamasını gösteriyor.
