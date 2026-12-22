# HİSAR TETİK – sürüm 47: düzen rötuşları

- **Tarih:** 22 Aralık 2026
- **Dal:** `tetik-v47` (v46'nın üstünde)
- **Uygulama sürümü:** 47 (önceki 46)
- **Kapsam:** Yalın görünümün (sürüm 46) ardından kalan düzen kusurları. Yeni özellik yok; yalnız `src/app.html`
  içindeki stil ve bir satır betik değişti. Android ve iPhone uygulamalarının yerel kodu değişmedi.

## 1. iPhone'da ana ekrana eklenen uygulama

iPhone'da ana ekrana eklenen sayfa durum çubuğunun altına kadar uzanır (`black-translucent`) ve saat / pil yazısı
**her zaman beyazdır**. Ekranın altında da ana ekran çizgisi için bir pay vardır. Bu iki boşluğu sayfa
`env(safe-area-inset-top / -bottom)` ile öğrenir; Chromium'da ikisi de sıfır olduğu için bu ekranlar şimdiye kadar
hiç görülmemişti. Bu sürümde boşluklar taklit edilerek (47 / 34 px) bakıldı ve iki kusur bulundu:

- **Alt boşluk iki kez ekleniyordu** (sürüm 45 ve öncesinde de): sayfanın kökü payı bırakıyor (`build.py`), alt menü ve
  oturum çubuğu aynı payı bir daha ekliyordu. Alt menünün altında 34 px fazladan boş bant kalıyordu. Artık payı yalnız
  kök bırakır; `.nav` ve `.s-bar` eklemez. Ekrana sabitlenen ögeler (alt pencere, bildirim, açılış) payı kendileri
  hesaplamayı sürdürür, çünkü kökün dolgusu onları etkilemez.
- **Aydınlık temada saat ve pil görünmüyordu:** beyaz yazı açık gri zeminin üstünde kalıyordu. Artık üst şerit iki temada
  da siyah (`body::before`, sabit, bütün katmanların üstünde): açılış ekranı, alt pencere ve tam ekran uyarı (ATEŞ) da
  şeridi örtmez. iPhone uygulamasında (kabuk) bu alan zaten yerel kodda siyahtı; ikisi aynı oldu.

Tarayıcıda, Android'de ve iPhone uygulamasında bu boşluklar sıfırdır; oralarda görünen bir şey değişmedi.

## 2. Dokunma tepkisi

Düğmelere ve liste satırlarına basınca hiçbir tepki yoktu (dokunma vurgusu kapalı, basılı görünüm yalnız Başla
düğmesinde vardı). Artık her düğme basılıyken soluklaşır (`opacity .55`), bırakınca 0,18 sn'de döner. Kapalı düğme
değişmez; Başla düğmesi kendi görünümünü korur. iPhone tarayıcısı basılı görünümü (`:active`) sayfada dokunma
dinleyicisi yoksa göstermeyebildiği için boş bir `touchstart` dinleyicisi eklendi.

## 3. Küçük ekran, tablet, yatay telefon

- **Kenar boşluğu tek değişkenden** (`--kenar`: telefonda 16 px, 900 px ve üstünde 24 px). Geniş ekranda büyük başlık
  24 px, gruplar 16 px içeriden başlıyordu; şimdi hepsi aynı kenarda.
- **Büyük başlık her sekmede aynı yükseklikte.** Analiz'de "Filtreler" düğmesi satırı yükseltip başlığı 6–13 px aşağı
  itiyordu; sekme değişince başlık zıplıyordu.
- **320 px (en dar telefon):** Analiz özetinde başlığı iki satıra bölünen sütunun sayısı aşağıda kalıyordu; kart adı
  durum etiketi yüzünden bölünüyordu (etiket adın altına indi); "Gerçek atış" ve "son 10 sn" yazıları kutusuna
  sığmıyordu. Dar ekran kuralları stil katmanının sonunda durur; ortadayken sonraki kurallar onları eziyordu
  (GitHub'daki Chromium yazıyı ~%5 geniş çizdiği için orada görüldü).
- **Açılış ekranı kısa ekranda** (yatay tutulan telefon; sürüm 45'te de): "Bağlan" düğmesi 26 px'e eziliyor, durum
  yazısı kesiliyordu. Artık ögeler sıkışmaz; içerik sığmazsa sayfa kayar, sığarsa ortalanır.

## 4. Testler

`bash tetik/test/hepsi.sh`: sensör yazılımı, Android sayfa güncellemesi ve 33 tarayıcı testi.

- Yeni: `duzen_testi.js` (67 denetim): kenar hizası ve başlık yüksekliği (320, 390, 1024, 1366 px), en dar telefon,
  güvenli alan taklidiyle üst şerit ve alt boşluk (iki tema), dokunma tepkisi, açılış ekranı (yatay ve dikey).
  Güvenli alan, sayfa kaynağındaki `env(safe-area-inset-top/bottom,0px)` değerleri 47 / 34 px ile değiştirilerek taklit
  edilir. Aynı test sürüm 46'ya karşı çalıştırıldığında 31 denetimi başarısız oluyor (kusurları gerçekten yakalıyor).

## 5. Gerçek cihazda denenmeyenler

- Üst şerit ve alt boşluk gerçek iPhone'da görülmedi; boşlukların gerçek değerleri modele göre değişir (üst 44–62 px,
  alt 34 px; ana ekran düğmeli modellerde üst 20, alt 0). Düzeltme değerden bağımsızdır, ama ekran görüntüleri
  Chromium'dandır.
- Basılı görünümün iPhone'daki hissi (kaydırmaya başlarken kısa bir solma olabilir).
