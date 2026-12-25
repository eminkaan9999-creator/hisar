# HİSAR TETİK – sürüm 46: Yalın görünüm, Sesli Komutlu Hedef, sensör + lazer değerlendirmesi, Unit CamS3

- **Tarih:** 22 Aralık 2026
- **Dal:** `tetik-v46` (v45'in üstünde)
- **Uygulama sürümü:** 46 (önceki 45)
- **Kapsam:** Kullanıcının dört isteği: sesli komutlu alıştırma, sensör + lazer raporu, Unit CamS3 kamera desteği ve görünüm.
  Görünüm için kullanıcının sözü: "tasarım çok yapay" (uygulamanın ekranları). Üç seçenekten "Yalın"ı seçti:
  iPhone'un kendi uygulamaları gibi.

## 1. Yalın görünüm

**İlke:** düz zemin, kenarlıksız yuvarlak gruplar, ince ayırıcılar, tek vurgu rengi. Parlama, degrade, taramalı başlık, gölge
ve büyük harfli başlık yok. Renk yalnız anlam taşır: mavi dokunulur; yeşil, sarı, kırmızı sonuçtur.

| | Karanlık (varsayılan) | Aydınlık |
|---|---|---|
| Zemin | `#000000` | `#f2f2f7` |
| Grup (kart) | `#1c1c1e` | `#ffffff` |
| Grubun içindeki dolgu | `#2c2c2e` | `#e9e9ee` |
| Ayırıcı | `#38383a` | `#d6d6db` |
| Yazı / ikincil yazı | `#ffffff` / `#a6a6ad` | `#000000` / `#636366` |
| Vurgu: yazı / dolgu | `#2997ff` / `#0071e3` | `#0066cc` / `#0071e3` |
| İyi / uyarı / kötü | `#30d158` / `#ffd60a` / `#ff6961` | `#1a7431` / `#8a5a00` / `#c9101c` |

Bütün yazı–zemin çiftleri 4,5:1 karşıtlığı geçer (`tema_testi.js` iki temada 32 ekranı ve 1100'den çok yazıyı denetler). Dolu mavi düğmede beyaz
yazı için dolgu `#0071e3` seçildi (`#0a84ff` üstünde beyaz 3,7:1 kalıyor).

- **Yazı:** tek aile (paket içindeki Türkçe Inter). Büyük başlık 34 px kalın; grup başlığı 17 px yarı kalın; satır 17 px;
  açıklama 14 px ikincil renk. En küçük yazı 14 px kuralı sürüyor (`arayuz_testi.js`).
- **Gri dolgular bulundukları yüzeye göre seçilir:** grubun içindeki düğme ve seçim yatağı bir ton açıktır. Bunun için
  `--btn` ve `--seg` değişkenleri grupların içinde yeniden tanımlanır (`.card,.k-kart,…{--btn:var(--btn2)}`).
- **Düğmeler:** gri dolgu + mavi yazı; ekranın ana eylemi dolu mavi; yıkıcı eylem gri dolgu + kırmızı yazı.
- **Bölümlü seçim** (`.seg`, `.mx-seg`, oturum sekmeleri, Analiz'deki dönem): gri yatak, seçili parça yüzen düğme.
- **Anahtar:** onay kutuları (`.toggle`) iPhone anahtarı görünümünde; öge yine `input[type=checkbox]`.
- **Ekranlar:** her ana ekranda büyük başlık (Kontrol Merkezi, Eğitim, Analiz, Cihaz Yönetimi, Kamera, Sensörler, Menü,
  Ayarlar). Eğitim, Gruplar ve Atış tipleri satırları gruplar içinde (`.grp`). Kontrol Merkezi'ndeki üç durum kutusu tek
  grupta üç satır. Kartsız ayar sayfalarında (`Sesli geri bildirim`, `Eğitim programı`, `Akıllı saat`, `Hisar 360 hesabı`)
  her başlık ve altındakiler `grupla()` ile bir gruba taşınır (ögeler yeniden üretilmez; kimlikler ve bağlı işlevler aynı).
- **Oturum:** başla düğmesi yeşil tonlu daire, "Dur" kırmızı, "Yeni oturum" mavi. Atış sonucu başlıkları (HARİKA ATIŞ,
  KARAVANA, İSABET: 10 …) olduğu gibi büyük harf; etiketler düz yazı.
- **İz:** halkalar nötr gri (kırmızı yalnız hatanın yönünü gösteren dilimde), zemin grubun rengi.
- **Paylaşılan rapor** (`buildReport`): kenarlıksız kartlar, düz yazı başlıklar, sayılar gövde yazı tipiyle (eşaralıklı
  değil), tabloda zebra yerine ince ayırıcı. Yerleşim (kart yerleri, yükseklikler) değişmedi.
- **Geniş ekran (≥ 900 px):** solda 7 satırlı kenar menüsü; seçili satır gri dolgulu.
- **Yardımcı sayfalar** `yukle.html` ve `aparat.html` aynı renklere ve yazı tipine geçti (Google Fonts bağımlılığı kalktı).
- **Telefon kabukları:** açılış zemini siyah (Android `BG`, `colors.xml`; iPhone `App.bg`, `LaunchBackground`).
- Eski "HİSAR uygulama kabuğu" (Cosmos) stil katmanı silindi; yerine `app.html`'de "Yalın görünüm" katmanı var.
  Renk değişkenlerinin adları aynı kaldığı için grafikler, iz ve rapor `TC()` üzerinden yeni renkleri kendiliğinden aldı.

## 2. Sesli Komutlu Hedef (`komut`)

Hisar Akıllı Hedef üzerinde çalışır. Uygulama bir şekli numarasıyla ("Beş!") ya da adıyla ("Yıldız!") söyler; atıcı o şekle
atar. Her komutta ölçülenler: doğru şekil mi, tam merkez mi, tepki süresi (komutun söylenmeye başladığı andan atışa).

- Ayarlar: tur sayısı (5/10/15/20), komut türü (numara / şekil adı / karışık), komut başına süre sınırı (3/5/8 sn).
- Sonuç sınıfları: doğru, yanlış şekil, karavana, kaçan (sürede atış yok), lazer görülmedi. Geçerli atıştan sonra sıradaki
  komut beklemeden gelir.
- Aynı şekil üst üste istenmez. Komut verilmeden yapılan atış sessizce geçilir.
- Önce Hisar Akıllı Hedef tanıtılmış olmalı; değilse alıştırma kurulum penceresi açar ve Kamera ekranına götürür.
- Atış kartı, oturum özeti, tablo sütunları ve paylaşılan rapor komut sonuçlarını gösterir.

## 3. Sensör + lazer birlikte değerlendirme (`lzBirlesik`)

Kameranın gördüğü isabet ile sensörün ölçtüğü tetik hareketi aynı kartta: isabetin nişan noktasından sapması (cm), bunun
tetik anındaki kaymadan gelen payı ve baskıdan önceki nişandan gelen payı. Sonuç dört sınıftan biri: isabet iyi / sapmanın
çoğu tetikten / çoğu nişandan / ikisinden. Lazerin gördüğü, nişan noktası bilinen en az 3 atış gerekir.

- Ekranda: oturum incelemesinde "Sensör + lazer" kartı. Raporda: "Lazer isabeti" kartı (hedef, isabetler, sayılar, üç çubuk,
  sonuç) ve atış tablosunda "İsabet" sütunu.
- Nişan noktası: halkalı hedefte merkez, silüette iç bölgenin ortası, akıllı hedefte vurulan şeklin ortası.

## 4. Unit CamS3

Hedefin 1–2 m önüne konan Wi-Fi kamera; 25 m'de telefon kamerasının seçemediği lazer noktasını yakından görür.

- Fabrika yazılımıyla çalışır (kameraya yazılım yüklemek gerekmez): açık ağ `UnitCamS3-WiFi`, adres `192.168.4.1`,
  `GET /api/v1/stream` (MJPEG). Kareler `fetch` ile okunur, uygulamadaki mevcut lazer / hedef işleme hattına verilir.
- Kopunca uygulama kendisi yeniden bağlanır; görüntü baş aşağıysa tek düğmeyle çevrilir; Hisar Akıllı Hedef her yönde
  bulunur (kağıdın dört duruşu denenir).
- Kamera saniyede ~12 kare verdiği için sensöre takılı lazerin yanma süresi kendiliğinden uzar (en az üç kare).
- **Bilgisayar ve Android'de Chrome / Edge 142+:** güvenli sayfadan yerel ağdaki kameraya erişim için tarayıcı bir kez
  "yerel ağdaki cihazlara erişim" izni sorar.
- **Android uygulaması:** kameranın ağında internet olmadığı için uygulama Wi-Fi ağına bağlanır (`wifiSec`); açık HTTP
  yalnız `192.168.4.1` için serbest (`res/xml/ag_guvenligi.xml`). Yeni APK gerekir (kod 4600).
- **iPhone uygulaması:** `Info.plist`'e yerel ağ izinleri eklendi. Yeni IPA gerekir (kod 4600).
- **iPhone / iPad tarayıcısı (ana ekrana eklenen uygulama dahil):** bağlanılamaz; Apple güvenli sayfanın yerel ağdaki HTTP
  cihazına erişmesine izin vermez. Kart bunu yazar, "bağlan" düğmesi gösterilmez, kamera listesinde CamS3 önerilmez.

## 5. Düzeltilen eski hatalar

- Zamanlı alıştırmalardaki tam ekran uyarı (ATEŞ, PAR …) sol üstte 104 px'lik daire olarak görünüyordu (`.flash.go`,
  başla düğmesinin `.go` stilini alıyordu). Artık tam ekran.
- Hisar Akıllı Hedef'te nişan noktası kağıdın ortası sayılıyor, yanlış "gez-arpacık hizası bozuk" teşhisi çıkıyordu.
  Artık vurulan şeklin ortası.
- `akilli_hedef_testi.js` ve `rapor_testi.js` başarısız olsa da başarılı çıkış kodu veriyordu; düzeltildi.

## 6. Testler

`bash tetik/test/hepsi.sh`: sensör yazılımı, Android sayfa güncellemesi ve 32 tarayıcı testi.

- Yeni: `komut_testi.js` (53 denetim), `birlesik_testi.js` (32), `cams3_testi.js` (58; sahte kamera `sahte_cams3.js`).
- Güncellenen: `tema_testi.js` (yeni renkler; iz tuvalinin zemini), `alistirma_testi.js` (18 alıştırma),
  `akilli_hedef_testi.js` (dört duruş).
- `cams3_testi.js` içindeki HTTPS bölümü gerçek Chromium'da yerel ağ izniyle çalışır (Chromium 142+ ve `openssl` varsa).
- `lazer_testi.js`: gürültü denetimi ara sıra başarısız oluyordu (v45'te de). Neden: gürültü birden açılınca eşiğin uyumu
  ~1 sn sürüyor, test 2,5 sn bekleyip son 2 sn'ye bakıyordu. Bekleme 3,5 sn yapıldı; uyumdan sonra yanlış nokta yok.
- `baglanti_testi.js`: oturum başlığındaki durum yazısı artık düz yazı ("Bağlanıyor").

## 7. Gerçek donanımda denenmeyenler

Bu sürümdeki her şey bilgisayarda sahte sensör, sahte kamera ve sahte CamS3 ile denendi. Şunlar gerçek cihazda denenmedi:

- Gerçek Unit CamS3 (protokol kameranın açık kaynak yazılımından okundu), gerçek mesafede Wi-Fi erişimi ve kare hızı.
- Android ve iPhone uygulamalarının yeni yerel kodu (derleme ve emülatör / simülatör testi CI'da; CamS3 yolu orada denenemez).
- Sesli komutların telefon hoparlöründen atış hattında duyulması, gerçek lazer ve kamerayla komutlu atış.
- Yalın görünümün iPhone'daki gerçek görüntüsü (ekran görüntüleri Chromium'dan, 390 × 844).
