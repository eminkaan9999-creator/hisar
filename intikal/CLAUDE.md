# HİSAR İntikal – geliştirme kuralları

Yayın adresi: https://eminkaan9999-creator.github.io/hisar/intikal/ (GitHub Pages, `main` dalı, bu klasör).

## Kaynak nerede, yayın dosyası nerede

- `index.html` **derleme çıktısıdır, elle düzenlenmez.** Kaynak `kaynak/` klasöründedir.
- Değişiklikten sonra: `cd intikal && npm install` (bir kez) → `node derle.mjs`.
- `node derle.mjs --denetle` çıktının kaynakla aynı olduğunu doğrular; işleme (commit) öncesi çalıştırın.
- `node derle.mjs --sinama` sınama kancalı `_sinama.html` üretir (yayınlanmaz).

```
kaynak/
  sablon.html        sayfa iskeleti (baş bölümü + yönergeler)
  surum.json         sürüm numarası ve sürüm notu (tek kaynak)
  css/*.css          ad sırasıyla birleşir
  html/*.html        gövde parçaları, ad sırasıyla birleşir
  js/NNN-alan-konu.js  betik parçaları; ad sırasıyla TEK bir { … } bloğu içinde birleşir
  vendor/leaflet.css
```

Betik parçaları tek blokta birleştiği için: parçalar arası sıra önemlidir (`let/const` kullanılmadan önce
tanımlanmış olmalı), üst düzey `function` bildirimleri satır içi `onclick="…"` içinden çağrılabilir,
`let/const` çağrılamaz. Derleyici yalnız boşluk ve yorumları atar; ad kısaltmaz.

## Sürüm çıkarmak

1. `kaynak/surum.json` içinde `v` değerini bir artırın, `not` alanına kullanıcıya gösterilecek kısa Türkçe notu yazın.
2. `node derle.mjs` → `index.html`, `version.json` ve `sw.js` son satırı (`// sürüm: N`) birlikte güncellenir.
3. **Yayın öncesi denetim (zorunlu):** `node sinama/yayin-oncesi.mjs` (≈2 dk: derleme, betik, sözleşme, tarayıcısız sınamalar,
   site boyutu, beş uçtan uca örnek). Menüyü, gezinmeyi ya da birden çok alanı değiştiren sürümde `--tum` ile bütün akış sınamaları da
   (≈25 dk). **Geçmeyen sürüm `main`'e gönderilmez.** Göndermeden hemen önce `main`'i çekip üstüne birleştirin (başka
   oturumlar da gönderiyor olabilir) ve denetimi birleşmiş hâlde yeniden çalıştırın.
4. `main` dalına girince telefonlar kendiliğinden güncellenir (`js/730`): uygulama öne gelince ve dakikada bir bakar, yeni sayfayı indirip
   doğrular. Kullanıcı daha dokunmadıysa, uygulama 30 sn arkada kaldıysa ya da telefon 2 dakikadır elde değilse ve süren iş yoksa (v250)
   sormadan geçer; aksi hâlde "Yeni sürüm hazır" bandı çıkar. Süren intikal bölünmez. Kullanıcıdan bir şey istenmez. Sayfa yenilenince
   yitecek yeni bir iş (süren indirme gibi) eklenirse `js/730` `yarimIs`e yazılır: orada yalnız bant çıkar. Yeni taslak yalnız bellekte tutulmaz,
   yenilenince geri okunur (düzenleyici `dzSakla`, "Yol tarifi" `ytSakla`; v269).

## Boyut ve trafik sınırı (GitHub Pages)

Yayınlanan site deponun bütün dosyalarıdır (yalnız `intikal/` değil). GitHub Pages'te site en çok 1 GB olabilir, aylık
trafik ≈100 GB'tır; aşılırsa GitHub siteyi sunmayabilir: yeni telefonlar uygulamayı açamaz, güncelleme gelmez. 2026-12-19'da
arazi verisi (`harita-tr/dem`, ≈69 MB) eklenince site ≈952 MB oldu, bunun ≈823 MB'ı `harita-tr/`: 950 MB çizgisinin
üstündedir. 2026-12-19 v238 ile çevrimdışı arama dizini (`harita-tr/ara/dizin.json.gz`, ≈3,4 MB), yol ağı (`harita-tr/yol/ag.bin.gz`, ≈18,7 MB; telefonda gzip açılır) ve yazı okuma (`lib/ocr`, ≈12,5 MB) eklendi: site ≈990 MB. v253'te
yalnız ışık, radar ve karakol listesi (≈60 KB) eklendi. v261'de yer verisi (`harita-tr/yer-2612/`, 21,2 MB, 2.374 dosya) kondu; yeri, arazi parçaları
aynı içerikle yeniden sıkıştırılarak (63,8 → 45,7 MB) ve daha küçük bir yol ağıyla (`yol/ag-2612.bin.gz`, 17,9 → 11,9 MB) açıldı: site büyümedi.
2026-12-24'te kullanıcının isteğiyle `denge/` (10 MB) ve `celik-boru/` (17 MB) siteye eklendi: site 1.024 MB (0,95 GiB). Yayın boyut yüzünden durursa önce bu ikisi çıkarılır.
v281'de araç resimleri ve giriş kapağı (`gorsel/`, 345 KB) kondu; yeri yazı okumanın dil verisi sıkıştırılarak açıldı (`lib/ocr/tur.traineddata.gz`, 4,55 →
2,02 MB; okuyucu kendisi açar, sınama `yerler.mjs foto`): site küçüldü.
**Yeni veri ancak en az kendisi kadar yer açılırsa eklenir;** ilk iş büyük veriyi küçültmek ya da başka yere taşımaktır. Harita, arazi ya da başka büyük veri eklemeden önce ve sonra `node sinama/yayin-oncesi.mjs --boyut` çalıştırın. Denetim siteyi yayındaki `main` ile
(önce `git fetch`) karşılaştırır: 950 MB'yi aşan sitede siteyi büyüten sürüm geçmez; büyütmeyen sürüm (yalnız kod) geçer,
sonda uyarı yazılır. Güvenli modda her telefon kurulumdan sonra kendiliğinden Türkiye genelini 10. kademeye kadar (≈49 MB),
güzergâh koridorunu ve bulunduğu yeri ayrıntılı (13–14. kademe) indirir (v242; önceden bütün Türkiye 12. kademeye kadar, ≈240 MB:
iPhone'da ≈200 önbellek, ≈30 bin parça açılışı yavaşlatıyordu; v248-v250'de parçalar tek depoya alındı; fazlası telefonlardan bir kez silinir, `haritaFazlaSil`).
Yer verisinden (v261) her telefona, her aramada gereken dosyalar (≈1,6 MB), yolun iki yanındaki ve bulunulan yerdeki bölgeler (her biri ≈7 KB) iner.
Kendiliğinden inen paketi büyütmek aylık trafiği telefon sayısıyla çarpar ve iPhone açılışını yavaşlatır.

**Depo herkese açık (public) kalır.** Ücretsiz GitHub hesabında depo gizlenince site o anda kapanır: bütün adresler 404 verir, yeni telefon uygulamayı
açamaz, güncelleme gitmez, ses dosyaları (`raw.githubusercontent.com`) inmez. 2026-12-23'te oldu. Belirtisi: `main`'e gönderince "pages build and
deployment" işi hiç başlamaz. `gh api repos/eminkaan9999-creator/hisar --jq '[.visibility,.has_pages]'` → `["public",true]` olmalı. Bu ayarı yalnız
kullanıcı değiştirir; gizli kalması istenirse ücretli hesap gerekir ve ses dosyaları telefonların okuyabildiği başka bir yere taşınır.
Kapalı sitede kurulu telefonlar kendi kopyalarıyla açılır. Kendi sitemizin 404'ü, site de yanıt vermiyorsa "bu dosya yok" sayılmaz (v263, 001 `siteAcik`,
`dosyaYok`; eşi `sw.js`'te): yoksa inmemiş harita parçası inmiş, yeri boş harita sanılıyordu. Kendi sitemizden dosya indiren yeni kod da 404'ü
`dosyaYok` ile yorumlar. Sınama: `depo.mjs kapali`.

**Site 2026-12-24 09.35'te yeniden açıldı; depo yine herkese açık.** O an `main`'de duran 264 telefonlara gitti: ondan sonraki her değişiklik daha büyük bir
numarayla (265 ve üstü) çıkar, yoksa telefonlar almaz. `yayin-oncesi.mjs` bunu "sürüm numarası" satırında denetler. Aşağıda v264 diye anılan işlerin
`402ba250ae` ve sonrası (değişmeyen boydaki sürüş bandı, siyah ekran, lastik gibi esneme, klavye, ekranın kenarı, açılan pencerenin boyu, listelerin ve
ayrıntıların yeri, yakınlaşırken dokunuş) telefonlara 265 ile gitti: 264 kalan bir telefonda bunlar yoktur.

## Ana ekran, harita ekranı, arama ve "Tümü" (v248, ana ekran v261)

Tek belge, iki diziliş vardır: telefonda süren bir iş yokken **ana ekran** (`body.ev`); yolda, izlerken, haritada bir şey gösterilirken ya da harita
açılınca **harita ekranı** (Google Maps / Yandex gibi). Kullanıcı yandan açılan menüyü ve iç içe sayfaları ("ona gir, buna gir, geri çek") istemedi:
geri getirilmez, yeni ekran da böyle kurulmaz. v248-v260'ta ana ekran haritanın kendisi ve altındaki yapraktı; üç kez beğenilmedi (v259 aynı düzeni
yalnız yeniden boyamıştı). v261'de Hisar 360'ın ana ekranına yakın bir düzen kuruldu.

- **Sabit düzen: ekranda yalnız ses düğmesi yüzer** (v264; kullanıcının sözü: "bu menüler ya da ekrandaki her şey yüzmeyecek, hareketler sabit, hız daha
  kibar olsun, sadece ses yüzecek"; eski "animasyonlar olsun" isteğinin yerini aldı). Her yüzey ekranın kenarına yapışıktır ve boydan boya uzanır:
  yuvarlak köşesi, gölgesi, kenar boşluğu yoktur, komşusundan 1 px çizgiyle ayrılır. Açılan şey yerinde açılır, yerinde kapanır: kaymaz, büyüyerek
  gelmez, parmağı izlemez. Bir düğmenin yeri iş başlayınca ya da bitince değişmez; dokunuşun karşılığı yalnız renktir. Yeni kart, düğme, şerit,
  pencere de böyle kurulur.
  - **Bir anda açılan ekran parmağın altında açılır** (005 `DOKUN`): katman (`geriEkle`, `geriSil`) açılırken ya da kapanırken basılı olan parmak, yeni ekran
    görünmeden yapılan dokunuş, göründükten sonraki 0,3 sn'deki dokunuş (çift dokunuşun ikincisi; kapanışta yalnız aynı yere) sayılmaz. Ses düğmesini basılı
    tutunca açılan asistanda parmak kalkarken "Yapay zekâ ile sohbet" kapanıyordu; "Durdur"a iki kez dokunan sorusunu görmeden yanıtlayabilirdi. Süre
    yeni ekranın çizildiği andan, dokunuş parmağın değdiği andan ölçülür: yavaş telefonda geç işlenen ikinci dokunuş korumayı aşıyordu. Geri yığınına yazılan
    her katman bunu kendiliğinden alır; katman olmadan yerini başka işe bırakan ekran ya da düğme `katDegisti(false)` çağırır (560 ana düğme, 562 ana ekran).
    Tek tek pencerelere ayrı "hayalet dokunuş" koruması yazılmaz: ikisi üst üste gelince gerçek dokunuş yutulur (mesaj menüsünde oldu, 615).
    Sınama: `cati.mjs dokunus`, `ses.mjs`. Sınamada parmakla dokunuş `dokun(telefon, seçici)` iledir (dunya.mjs; insan gibi 0,35 sn bekler).
  - **Sayfayı yenileyen ya da başka adrese giden iş önce `await geriBitti()` bekler** (005): kapanan pencerenin geri gidişi hemen ardından gelen yenilemeyi
    iptal eder. Navigation API olmayan iPhone'da (iOS 26.2'den eski) "Normal moda geç"e basınca hiçbir şey olmuyordu (v264). `denet.mjs` yakalar; sınama:
    `cati.mjs geri`.
  - **Sonradan oynayan parça da olmaz**: ekran ilk karede bütün satırlarıyla gelir; konum ya da sunucu yanıtı beklenen yazının yeri baştan ayrılır. Sürüş
    bandının ve yol tarifinin üst satırı hep aynı boydadır (31 `.yb-yon`, 76 px): uzun tarif ikinci satıra inmez, küçülür (512 `ygYaz` `--n`); sürücüde dönüş
    bilinmezken de bant kısalmaz (`.surucu`). Önceden tarif değiştikçe bant 60 px'e kadar uzayıp kısalıyor, altındaki her şey oynuyordu. "Yola çık"ta tarif ilk
    konumu beklemez (512 `ygBen`), paylaşım bitince öneri şeridi ekranla birlikte kalkar (560 `anaYolYaz`). Sınama: `cati.mjs gostergeler`
    (`kareleriIzle`: çizilen her karede parçaların yeri), `yonlendirme.mjs ekran`.
  - **Açılan pencere açıldığı yerde kalır** (v264): alta yapışık pencerenin (`alt`, `orta`) boyu içeriği kadardır; listesi sonradan gelirse, içinde bir
    bölüm açılırsa ya da yazısı bir satır uzarsa başlığı, ✕'i ve parmağın altındaki düğme yukarı kaçar (akaryakıt listesi gelince 106 px, "Diğer
    bilgiler"de 336 px kaçıyordu). Listesi sonradan gelen, `.acilir` bölümü ya da uzun formu olan pencere `tam`dır; altta yalnız kısa ve boyu değişmeyen
    seçim durur. "Mola ver"de kalkış alanları ile ilerideki yerler aynı yerde durur (252 `molaCiz`, `.mola-alt`): Mola'da yerler, Konaklama'da kalkış
    görünür; yer yoksa kalkış molada da soluk durur. Asistanın (95) ve yol tarifi hazırlanırken alttaki parçanın
    (45 `.yt-alt`) boyu sabittir, içi kayar. Yatayda tam sayfanın başlığı ve alt çubuğu ekranın iki kenarına uzanır (20). Sınama: `cati.mjs boy`.
  - **Listedeki satır yerinden oynamaz** (v264): ekrana yazılmış satırların arasına ve üstüne satır girmez. Aramada geç gelen (internet ya da telefonun
    kendi verisi) alta eklenir (520 `araKat`; tam uyan yer yoksa benzerlerin altına "İnternette bulunanlar" başlığıyla): eskiden listenin başına
    giriyor, parmağın altındaki satır aşağı kaçıyordu. Sunucu, sıra istenmeyen okumada (`order` yoksa) satırları her seferinde başka sırada verir (yazılan
    satır tabloda yer değiştirir; sahte sunucu da böyledir): konvoy durumundaki araçlar birkaç saniyede bir yer değiştiriyordu. Böyle okunan liste
    telefonda sıraya konur (480 `aracSira`: plakaya göre). Hesap başvuruları geliş sırasındadır, yenisi sona eklenir (540: en yeni başa girince başka
    birinin "Onayla"sı parmağın altına geliyordu); hız ihlalleri toplu silinirken liste yenilenmez (490). Sonradan satır eklenen liste `listeYaz` ile
    yazılır (005): değişmeyen satırın düğümü yerinde kalır. iPhone, parmak basılıyken düğümü yenilenen satırın dokunuşunu saymaz. Sınama:
    `yerler.mjs ara`, `konvoy.mjs kd, toplu`, `hesap.mjs listeler`.
  - **Hiçbir şey lastik gibi esnemez** (v264): iPhone'da boş bir yer çekilince bütün ekran, sonuna gelinen liste esneyip geri geliyordu. Safari sayfanın
    `overscroll-behavior` kuralını `html`den okur, kural yalnız `body`deydi. Şimdi kökte ve kaydırılan her alandadır: `overflow: auto` yazılan kurala
    `overscroll-behavior: none`, yatay sıraya yalnız `overscroll-behavior-x: none` (öbürü listeyi parmakla kaydırtmaz); eksiğini `denet.mjs` yakalar. Yeni
    harita `bounceAtZoomLimits: false` ile kurulur. Çubuktaki, banttaki yazı da basılı tutunca seçilmez (31 `user-select`): telefonun seçim tutamaçları ve
    menüsü ekranın üstünde yüzüyordu; ayrıntılardaki ve pencerelerdeki yazı seçilir. Sınama: `cati.mjs iphone`.
  - **Ekranı kenarından çekmek kaydırmaz** (v264, 005 `kenarTut`): iPhone, ekranın kenarından başlayan kaydırmayı "geri" ya da "ileri" sayar; harita ya
    da sağ kenarda duran ses düğmesi çekilince bütün ekran parmakla birlikte kayıyor, açık harita kapanıyordu. Ana ekranın, haritanın ve sürüş
    ekranının parçaları (listesi 005'te) ile pencerelerdeki haritalar kenara değen parmağı telefona bırakmaz; ekrana yeni bir parça ya da yeni bir
    harita eklenince o da `kenarTut`a verilir. Kaydırılan alanı olan parçaya verilmez; pencerelerde kenardan geri dönüş durur (iPhone'un alışılmış
    hareketi). Sınama: `cati.mjs kenar`.
  - **Yazı yazarken sayfa yerinden oynamaz** (v264, 005 `KLV`): alttaki bir alana dokununca iPhone bütün sayfayı yukarı iter, başlık ve ✕ ekrandan
    çıkardı. Sayfa yerine alınır, itildiği kadarı alanın durduğu listeye geçer, pencere klavyenin üstünde biter. Klavyenin boyu kökte `--klavye` (px) ve
    `.klavyede` olarak durur, bütün pencereler ondan kısalır: yeni pencereye ayrı klavye ölçümü yazılmaz (`#app`ten ölçülür; iPhone uygulamasında
    `innerHeight` klavyeyle birlikte küçülebiliyor, fark 0 çıkıyordu). Android'de Chrome'un görünen alanını `scrollTo` değil `#app`in `scrollIntoView`i geri
    getirir. Sınama: `cati.mjs klavye, klavye-android`.
  - Sınama: `cati.mjs` `yuzen` (kenara değmeyen boyalı parça), `kayan` (kayan, büyüyen parça), `yerleri` ve `sabitDuzen` (parçaların yeri; boşta,
    yolda, izlerken aynı); bölümler `ana, panel, gostergeler, gorunum, iphone, menu, sekmeler, bildirim`. Kalan hareketler bilerek durur: basılan
    düğmenin rengi, bekleme halkası, alarmın yanıp sönmesi, açılış ekranı, ses düğmesi, mesajı yanıtlamak için çekmek, sıra değiştirmek için
    sürüklemek.
- **Ana ekran** (`css/32-ana-ekran.css`, `js/562`): lacivert başlıkta selam (rütbeyle), ad, hava, hesap ve arama; altında haritanın penceresi, "Çıkış →
  Varış", yol ve süre, tam boy "Yola çık"; en altta ince çizgili ızgarada sekiz renkli kutu: Konvoy, Bilgi notu, Mesajlar, kişinin işine göre dördü (562 `EV_IS`:
  Konaklama, Araca katıl, Akaryakıt, Yol tarifi, Rapor) ve Tümü. Kutu işi kendisi yapmaz, "Tümü"ndeki satırına dokunur: yetki ve durum kuralı tek
  yerdedir (560 `menuKurallar`).
  - Penceredeki harita ana haritanın kendisidir (`clip-path`; ikinci harita kurulmaz: bellek ve açılış süresi). Dokununca harita yerinde tam ekran
    açılır (`body.evh`, `evHarita(1)`); geri oku ve telefonun geri tuşu ana ekrana döner. Pencerede hep bütün güzergah durur, harita telefonun
    konumuna gitmez (`evRota`).
  - Durumu yalnız `evYaz` yazar; gövdedeki sınıflardan ve `anaYolDurum`dan (560) çıkar. Haritanın bütün ekranı istediği yeni bir durum `EV_OZEL`e
    eklenir. `haritaGez()` çağıran iş ana ekrandaysa haritayı kendiliğinden tam ekran açar; gösterilen yerin kartı kapanınca ana ekrana dönülür.
  - "Yola çık"a basılınca harita bekletmeden aracın yoluna yaklaşır (`evYolaYaklas`; konvoya katılan araçta da): pencerede bütün güzergah durduğu
    için araç kalkana dek uzaktan bakılıyordu.
  - Ayrıntılardaki kartlar burada tek satırdır ve bir anda yalnız biri görünür ("Traccar artık gerekmiyor", asistanın önerisi, izleme linki, araç seçimi).
    Yolu etkileyen hava uyarısı ana ekranda "Yola çık"ın üstünde yazar (`#durSerit`). Ses düğmesi ana ekranda sağ altta sabittir (54 px): kutuların,
    "Yola çık"ın üstüne sürüklenemez; haritada sürüklenir.
  - Uzun ad kesilip anlamını yitirmez (v261): çıkış ve varış ayrı satıra iner, altındaki yol ve süre hep görünür (560 `anaGuzYaz`, 005 `yazIki`);
    selamda sığmayan rütbe gizlenir, adın sonu kesilir, soyadı bütün kalır.
  - Yatay telefonda ana ekran yoktur: harita solda; sağ sütunda ayrıntılar, harita çubuğu, güzergah satırı ve dört iş durur (`--yan`).
  - Güzergah ve sekiz iş bölümünün sınıfı `ev` değil `evk`dir (32): telefonun ana ekranında ikisi birlikte, yüksek büyük ekranda `evk` yalnız durur.
  - Sınama: `cati.mjs ana, uzun`. Sınamalarda `anaEkran` ana ekrana döner, `haritaAc` haritayı, `panelAc` haritayı ve ayrıntıları açar.
- **Büyük ekran** (v277; `css/96-buyuk-ekran.css`, 005 `GENIS`): 900 px'ten geniş, 540 px'ten yüksek pencerede (dizüstü, televizyon, yatay tablet) telefondaki
  parçaların hepsi, aynı sırayla, solda sabit bir sütundadır (`--sutun`, 380–440 px); kalan yerin tamamı haritadır. Önceden telefon düzeni ekrana
  yayılıyor, izlerken haritaya 120 px kalıyordu. Kuralların tamamı tek dosyada, tek koşulun içindedir; telefonda hiçbiri işlemez.
  - Yatay telefonla birlikte adı **sütunlu düzen**dir (005 `SUTUN`): ayrıntılar hep açıktır (120), güzergah satırına dokunmak bütün güzergahı gösterir
    (562 `evTum`). Bir parça haritayı örtüyor mu, yanında mı duruyor: yöne ya da ene bakılmaz, yerinden ölçülür (370 `kutu`, 510 `ytYanda`).
  - Boştayken harita bütün güzergahtadır (562 `evRota`); intikal, izleme, yol tarifi, tekrar oynatma bitince yine ona döner. Selam, hava ve hesap sütunun
    başındadır; 900 px'ten yüksek pencerede telefonun ana ekranındaki büyük "Yola çık" ve sekiz iş de gelir (`body.evk`).
  - Pencereler ve "Tümü" sütunda açılır, harita kararmaz; haritaya tıklayınca kapanırlar. Rapor ve çizelge 900 px'tir; Harekât merkezi, fotoğraf, DUR
    emri ve giriş bütün ekrandır (giriş yapılmadan harita görünmez). Haritadan yer seçerken ve yol tarifi yürürken harita da bütün ekrandadır.
    Şeritler haritanın üst kenarındadır; bildirim açık pencerenin başlığının altında, onun eninde durur (000 `toastYer`, `--te`).
  - Ekran ölçüsü `ekranOlcusu` (005) ile sorulur, değişince yapılacak iş `olcuDegisince` ile bağlanır: yazdırırken sayfa kâğıdın ölçüsüne döner, o sırada
    ekrandaki son ölçü geçerlidir (zamanlayıcıyla çalışan düzen işi telefon düzenine geçiyordu; v279). Yana kayan satırı
    (`.cipler`, `.sekmeler`) farenin tekerleği de kaydırır; yana kayan yeni satır bu sınıfları alır.
  - Yeni ekran, şerit ya da pencere 1366×650 ve 1440×950 pencerede de denenir. Sınama: `cati.mjs genis`.
- **Harita ekranı** (`css/31`, v264): harita bütün ekranı kaplar; üstündeki parçaların yeri boşta, yolda ve izlerken aynıdır. Yukarıdan aşağı:
  - **Üst parça** (`#ustKap`): boşta geri oku ve arama satırı (`#araCubuk`; `#araAc` "Nereye gidiyorsunuz?", hesap `#araHesap`), yolda sürüş bandı.
    Telefonun saat ve pil satırının arkası da onun zeminidir: iPhone'da o yazı hep beyazdır, arkası koyu ya da renkli olmalıdır.
  - **Ayrıntılar** (`#panel`, `js/120`): yalnız iki hâli vardır. Kapalıyken (`body.panel-kucuk`) yalnız o an gereken satır durur ("Geçildi", "Mola
    bitti", yaklaşan radar), yoksa yer kaplamaz; açılınca harita çubuğunun üstünde açılır, çubuk ve altındakiler yerinden oynamaz. "Ayrıntı" düğmesi
    (`#tutamak`), güzergah satırı, kalan süre ve onları yukarı ya da aşağı çekmek açıp kapatır; son hâli `it_kucuk`tadır (0 açık). İçinde: yakındaki yer
    çipleri (`#anaCip`; yolda yolumdaki yerler `#yolYer`), güzergah noktaları (`js/100` `noktaListYaz`: geçilenin saati, sıradakilerin tahmini
    saati), hız sınırı, hava; satırlar kutusuzdur. Uyarı, öneri ve araç kartı da kutu değil, kenardan kenara şerittir (31 `--sol`, `--sag`; ana
    ekranda da). Yolda en üstte "Geçildi" ve "Mola ver" durur: hep yan yana, eş boyda; noktaya 2 km kalınca yalnız "Geçildi"nin rengi değişir.
  - **Ayrıntılarda gelip giden satır listeye konmaz** (v264): hava uyarısı (`#durSerit`), öneri (`#anaYuvaPanel`) ve yaklaşan radar ile ışıklar
    (`#yolBilgi`) listenin altında, çubuğun üstünde ayrı yerdedir (`.panel-dip`; kapalıyken düğmelerin üstünde). Listenin içindeyken her gelişte
    satırlar 50-75 px kayıyor, noktaya yaklaşınca "Mola ver" bir satır aşağı düşüyordu. Yeni gelip giden satır da oraya konur. Yol bilgisi tek
    sıradır, sığmayan çip yana kaydırılır; 700 px'ten kısa ekranda orada tek satır durur (önce yaklaşan radar, sonra hava, sonra öneri). Açık
    ayrıntıların boyu yolda ve izlerken hep aynıdır (31 `--boy`). Sınama: `isaret.mjs ayrinti`.
  - **Harita çubuğu** (`#hrtCubuk`, `--cubuk` 48 px): solda hız (`#navHiz`: 20 px sayı, altında birimi, yanında 28 px sınır levhası; sınıra 5 km/sa kala
    turuncu, 3 km/sa aşınca kırmızı, 440 `hizRenk`; sayı sayarak değişmez), boşta onun yerinde "Harita türü"; sağda `#navFab`: pusula, yer arama, "Yolda
    bildir", "Konumuma git"; en sağda "Ayrıntı". Biri görünmeyince yalnız onun yeri boşalır, öbürleri kaymaz. Hız yolda değilken araç 10 km/sa'yı
    geçince, yol tarifi yürürken hep görünür (280 `gpsHizYaz`, 31 `.yuruyor`). Büyük yuvarlak hız göstergesi geri getirilmez.
  - **Güzergah satırı** (`#altNav`, `js/560` `anaGuzYaz`): solda `#anaGuz` "Çıkış → Varış", altında yol ve süre; canlı konumda, konvoydaki araçta ve
    biten intikalde onların adı; yolda aynı yerde kalan süre, yol ve varış (`#navEta`). Sağında `#anaYol` "Yola çık": bu telefonda süren işi durdurur
    (intikal, konvoydaki araç, canlı konum), yalnız konvoy izleniyorsa "İzlemeyi bırak"; hiçbiri yoksa güzergah hazırsa başlatır, değilse `yolaCik`
    seçeneklerini açar. Altında **dört iş** (`.ana-dort`): Konvoy, Bilgi notu, Mesajlar, Tümü; her durumda yerindedir. Ana ekranda satırın sağında
    güzergahı silen çöp kutusu durur (`#gzAnaSil`, v266; kurallar "Güzergahı silme"de); eski güzergahta "Yeni intikale hazır / Yarım kalan: …" yazar.
  - Haritanın üstünde yalnız ses düğmesi ve solda altta haritanın kaynak yazısı durur; yazı harita gidiş yönüne dönükken de ekranda kalır (v262:
    40 `.leaflet-control-container` haritanın boyundadır; küçükken yazı ekranın dışına dönüyordu).
  - **Haritadan yer seçilirken ve ölçerken** (`body.haritaSec`, 440 `haritaSecYaz`: varış, durak, plan noktası, ölçme) harita iki yönde de bütün ekrandır;
    yönerge üstte tek satırlık şerittir: solda yazı, sağda düğmesi. Haritadaki bir simgeye (yer, araç, nokta, süre balonu) dokunulursa kendi kartı açılmaz,
    seçilen yer orası olur (v267): dokunuş işleyen her yeni katman önce 350 `haritaSecimi(m, ad)`ye sorar. Varışı ya da durağı haritadan seçen, benzinliğin
    üstüne dokununca benzinliğin kartıyla karşılaşıyordu.
  - **Yer kartı açıkken** (`body.yerAcik`, 470 `poiDetay`, `yerOdakla`) ayrıntılar ve ses düğmesi çekilir, gösterilen yer kartın üstünde kalan haritanın
    ortasına gelir. Haritada bir yer gösteren her iş (arama, kategori, konum iletisi) `yerOdakla` kullanır: ekranın ortasına konan yer kartın arkasında
    kalıyordu.
- **Yolda** (`body.takipte`, `.komutan`): üstte arama satırının yerini sürüş bandı alır (`js/100` `bantYaz`: sıradaki dönüş ve sıradaki nokta; altında
  ince yol çizgisi), güzergahın yerini kalan süre, yol ve varış; harita çubuğuna hız ve "Yolda bildir" gelir.
- **Renk durumu söyler**: `--ana-dolgu` (dolu düğme, yazısı `--ana-yazi`) eylem; bandın rengi durum (`--bant-yol`, izlerken
  `--bant-izle`, molada `--bant-mola`, konum kesik `--bant-kesik`); kırmızı durdurma ve tehlike. Tek istisna alttaki kutulardır: her kutunun rengi
  (`--kr`, 32) hep aynıdır, işi yazısını okumadan buldurur. Bir ekranda tek dolu düğme durur: bir şerit soru sorunca ("Yola çıktınız mı?") "Yola
  çık" sakinleşir (31).
- **Durum satırı** (`js/130` `durumSatirYaz`) yalnız başka yerde yazmayan bir şey varken görünür: güzergah dışı, konum zayıf. "GPS iyi",
  "noktadayız" gibi her şey yolunda yazıları konmaz.
- **"Tümü"** (`html/100-menu.html`, `#cekmece`): bütün özellikler tek tam sayfada, gruplu simge ızgarası; iç sayfa ve geri düğmesi yoktur. Yerinde
  açılır; ✕, Esc ve telefonun geri tuşu kapatır (aşağı çekince kapanan yaprak v264'te kalktı). v256'dan beri dört gruptur (Yola çıkış, Konvoy ve konum,
  Belgeler, Hesap ve ayarlar; kullanıcının isteği: "kalabalık olmasın"). Haritada, alttaki düğmelerde ya da "Harita türü" ve "Ses"
  pencerelerinde zaten duran özellik `.satir.menu-ek`tir: ızgarada görünmez, arayınca çıkar. Hesap satırı (`#ckHes`) yalnız yapılacak bir iş
  varken görünür (hesap zaten başlıktadır). Yeni özellik uygun gruba `.satir` olarak eklenir; ızgaraya ancak başka yerde yoksa konur.
  `.satir-alt`ta ne işe yaradığı yazılır (aramada görünür), `MENU_AD` (kısa ad, iki satırı geçmez) ve `MENU_ARA`ya (eş anlamlılar)
  yazılır. Role göre yer değiştiren yalnız Bilgi notu biçimidir (`MENU_KOMUTAN`). `#bKd` görünmez, kimliği durur.
- **Pencereler** iki türlüdür (v264; `data-tur`): `tam` bütün ekranı kaplayan, lacivert başlıklı sayfa; `alt` ve `orta` alt kenara yapışık, boydan boya
  pencere. Tutamağı, yuvarlak köşesi, kayarak açılması yoktur. **Sade kalırlar** (v256): bir ekranda bir iş, kısa ad, en çok bir satır açıklama. Çok seçenek açıklamalı kart listesi değil, simge
  ızgarası (`.liste.simge-izgara`, "Yolda bildir") ya da satırın sağında küçük seçim kutusudur (`select.girdi.dar`, "Yönetim"); seyrek
  doldurulanlar kapalı `.acilir` içindedir (araca katılırken görev, komutan, telefon; bilgi notu biçiminin bölümleri). Aynı ayar tek yerde
  durur: harita araçları (yer simgeleri, MGRS ızgarası, ölçme, çevrimdışı harita) "Harita türü"nde, sesli uyarı ve hız "Ses"te, gece
  karartması "Görünüm"de. Kısa bildirim (`toast`, 000 `toastYer`) kart değil, boydan boya şerittir: haritada ve ana ekranda üst
  parçanın hemen altında, tam sayfada onun başlığının altında (başlık ve ✕ görünür kalır), alttaki pencerede ekranın üst kenarında, haritada yer
  seçilirken ve ölçülürken yönergenin altında durur; pencere açılıp kapanınca yeni yerine geçer, okunmuşsa kalkar (`toastTasi`).
  Olmayan şey yazılmaz ("radar yok", "ışık yok" kutusu gibi); aynı bilgi bir ekranda bir kez yazılır: yolda sıradaki nokta üstteki bantta, kalan
  yol ve varış alttaki süre satırında, hız harita çubuğundadır, ayrıntılarda tekrarlanmaz.
- **Konum kesilince** (v256, `body.kesik`, `js/100` `bantYaz`): izlenen konvoydan 5 dakikadır konum gelmiyorsa bunu yalnız üstteki bant yazar
  ("Konum yok · Son konum 21.30 · 15 dk önce"). Komutan kartı, hız, kalan süre, varış ve "Yolda" havası gizlenir; yol çubuğunda ve bilgi notunun
  fotoğrafında "şimdi" yerine son konumun saati yazılır, sonraki saatler uydurulmaz. Uyarı şeridi (`.ana-uyari`: sessiz kalan öbür araçlar)
  bandın altından başlar, onu örtmez.
- **Arama** (`js/520`; yerler `js/514` `yaAra` ve `js/516`, aşağıda "Yer verisi ve arama"): yazılana uyan kategori, uygulama özelliği
  (`ozellikAra`) ve yerler tek listede. Kelimelerin hepsi adda, markada, türde, ilçede ya da ilde geçmeli ("opet kızılcahamam", "devlet
  hastanesi ankara"), yazım yanlışı hoş görülür, koordinat ve MGRS (dilimsiz de) yazılabilir (`koordOku`). İl adı `js/484` `ilceTam`dan
  gelir. Seçilen yer haritada iğneyle gösterilir (`js/470` `yerOdakla`), kartın ana düğmesi "Buraya yola çık"tır. Sonuç satırları ve
  kategori çipleri tek renktir (v259). İl ve ilçe birlikte yazılınca ("balıkesir edremit") ilçenin kendisi en üsttedir (514 `uyum`, `tamAd`);
  tür kodları 514 `YA_TUR`: `y1` şehir, `y2` ilçe, `y3` köy, `y4`/`y5` mahalle, `y6` mezra, `y7` mevki.
- **Harita bakılan yerde kalır** (`js/280` `haritaGez`): kullanıcı haritayı kaydırınca ya da bir yer/araç gösterilince harita kendi
  konumuna geri sıçramaz; "Konumuma git" (mavi: izliyor) takibi açar, araç giderken 25 sn dokunulmazsa kendiliğinden açılır. Düğme
  hep yerindedir, yolda harita kaydırılınca dolu mavi olur (280 `konumDugmeYaz`); "Yola çık" takibi her zaman açar (v256). Haritayı başka yere götüren
  kod önce `haritaGez()` çağırır.
- **Sürerken yakınlık** hıza göre üç kademedir (v264, 040 `navKademe`): kent içi, yol, hızlı yol. Çıkış ve iniş eşikleri ayrıdır (65 ve 100 km/sa'yı geçince
  uzaklaşır, 40 ve 80'in altına inince yaklaşır), yeni kademe 10 sn sürmeden geçilmez, duran araçta değişmez: önceden trafikte hız oynadıkça harita
  yakınlaşıp uzaklaşıyordu. Dönüşe yaklaşırken kavşak gösterilir (512 `ygYakinlik`; hızlı yolda 400 m, kentte 180 m kala). Sınama: `yonlendirme.mjs birim`.
- **Yüzen ses düğmesi** (`#fAsist`, `js/765`, durumu `js/770` `asDurumYaz`): dokununca dinler, basılı tutunca konuşma, sürükleyince
  yakın kenara oturur (`it_kure`). Lacivert zeminde altın halka ve altın simge, yuvarlak, 58 px'tir (v259; iki görünümde aynı): v253'te öbür
  harita düğmelerine benzetilince kullanıcı onu bulamadı ("yüzen widget ne oldu"). Dinlerken halka dışa açılır, düşünürken kenarında yay döner,
  konuşurken ses çizgileri oynar. Parıltılı küre geri getirilmez. İlk yeri sağ altta, alttaki
  parçaların hemen üstüdür (`.ilk`; ana ekranda sabit, sürüklenmez, v261); sürüklenen düğmenin yeri `--kp`, `--ka`, `--kyan`, `--kust` sayılarından çıkar
  (31), ayrıntılar açılınca üstüne çekilir. Kullanıcı yalnız onun yüzmesini istedi: gizlenmez, çubuğa konmaz.
- **Görünüm** (`js/125`, `css/01-acik-tema.css`): gündüz açık, gün batınca koyu; `it_tema` ile sabitlenir. Renk yalnız değişkenlerden
  gelir; ekrana sabit renk yazılmaz, yeni ekran iki görünümde de denenir. İlk çizimden önce `sablon.html` son görünümü uygular. Renkler: aşağıda
  "Görsel kimlik".
- **Ölçülen yerler** (`js/370`): `--hh` üstteki parçanın alt kenarı (`#ustKap`, yol tarifinde `#ytUst`, `#ytNav`), `--ph` alttaki parçaların üst kenarından
  ekranın altına (ayrıntılar, çubuk, `#altNav`; yol tarifinde `#ytAlt`, `#ytSur`, `#ytYol`; tekrar oynatmada `#tkPanel`; açık yer kartı `#poiKart`). Altta
  açılan yeni parça bu listeye yazılır. Gövdeye değil, yalnız kullanan öğelere yazılır (`OLCU_KIM`): değişkeni kullanan yeni öğe oraya eklenir.
  Haritaya yer sığdıran kod haritanın görünen kısmına göre sığdırır: `navSigdir` (sınırlar), `navOrtala` (tek yer), `navGorunur` (390); boyunu `NAVP`den alır.
  `map.setView`, `map.fitBounds` doğrudan çağrılmaz: Leaflet, harita yakınlaşırken (sürüşte kendiliğinden de olur) verilen görünümü yok sayar, gösterilen yer
  ekrana gelmiyordu (v264, 390 `haritaDur`; sınama `isaret.mjs yalniz`). Aynı sırada başlayan kaydırmayı da yok sayar: parmak değdiği anda süren
  yakınlaşma biter (020, bütün haritalarda kendiliğinden; sınama `harita.mjs`).
  Üstte açılan her şerit (uyarı, yeni sürüm, ölçme) boyunu `--bant-ust`a yazar (`js/440`; sonradan kurulan şerit `bantIzle(öğe)` ile eklenir). Birden
  çok şerit açıksa alt alta dururlar: önce açılan yerinde kalır, sonra açılan onun altına iner (`--uy`, v271; yeni şerit üst kenarını `--sr`den alır).
  Önceden ikisi aynı yere açılıyor, biri öbürünün düğmelerini örtüyordu. Alçak ekranda (iPhone SE) ikisi sığmaz: konvoy uyarısı kapanana dek bilgi
  notu önerisi bekler. Konvoy uyarısı siyah şarj ekranının (795) da üstündedir (css/98): sürücünün telefonu çoğu kez o ekrandadır. Üstteki
  parça ve şeritlerle alttakiler arasında ses düğmesine yer kalmadıysa (`body.kure-dar`) düğme gizlenir: şeridin altından ucu görünüyordu. Yatayda
  şeritler yalnız haritanın üstündedir; sağ sütunun genişliği `--yan`dır.
- **iPhone'da ekranın altı** (v253, v260; `css/00`, `css/31` `.ana-ekran`, `js/005` `EKRAN`): ana ekrana eklenen uygulamayı iOS her soğuk açılışta
  üst şerit kadar (59 px) kısa açar. Kök `100vh` yapılınca (v253) görünen alan (`innerHeight`) ve `position:fixed` öğeler tam boya çıkar, **sayfaya
  bağlı `position:absolute` öğelerin ölçü aldığı kutu kısa kalır**. v253-v259'da bu yüzden yaprağın iki parçası (`.panel` absolute, `#altNav`
  fixed) ayrı ekranlara göre diziliyordu: aradan 59 px harita görünüyor, hız göstergesi ve ses düğmesi yukarıda kalıp sürüş bandına biniyordu.
  "Düzeldi" denmişti, çünkü yalnız `innerHeight` ölçülmüştü; kullanıcının ekran görüntüsünde bozuktu.
  - Ana ekranın kökü `.ana-ekran` artık `position:fixed`dir: içindeki her şey ona göre dizilir. Sayfa düzeyinde (kökün dışında) `position:absolute`
    öğe konmaz; ekranın alt kenarı `innerHeight`tan değil `#app`ten okunur (370).
  - Benzetimi: `body{position:relative;height:calc(100% - 59px)!important}` + `--ga-ust:59px; --ga-alt:34px`. Sınama: `cati.mjs iphone`. Ana ekrana
    dokunan her değişiklik bununla da denenir; olağan tarayıcı boyu bu durumu göstermez.
  - Yazı yazdıktan sonra da kısa kalabilir (v264, 005 `toparla`): iOS klavye kapanınca alanı geri vermeyebiliyor, alttaki her şey 59 px yukarıda, altı boş
    kalıyordu; uzun yazınca kökü kendimiz kısaltıyorduk (`kisa-ekran`). Klavye açıkken karar verilmez; klavye kapanınca, telefon döndürülünce, uygulama öne
    gelince ekran kısaysa kök bir an kısaltılıp uzatılır, iOS yeniden ölçer. Yalnız benzetimle denendi (`cati.mjs klavye`), gerçek iPhone'daki sonucu ölçüm yazar.
    Doğrusu `[59 ya da 0, 0, 0, 0]`. `yazi` alanı bir önceki yazıştandır (`it_yaziEkran`): `[klavye kapanınca eksik kalan, 2 sn sonra, sayfanın itildiği, yerine
    alındıktan sonra kalan, [uygulamanın altı, görünen alan, innerHeight]]` px; ikinci ve dördüncü sayı 0 olmalıdır.
- `.gezinme` zemini %99,4 opaktır (`--panel-ort`): tam opak olunca Chromium, örttüğü kadarını çizim haritanın üst kenarından siliyordu.

Gizli eski düğmeler (Gidiş/Dönüş `#yG/#yD`, `#gpsSerit`, `#bStart`, `#bIzle`, `#bMesaj`, `#msjSerit`, arşiv kartının seyrek düğmeleri)
belgede durur (`30-cati.css`): betikler onlara bağlıdır, durum sınıfları (`#bStart.stop`, `#bIzle.on`) güncel kalır. Durum değişince
sahipleri `anaYolYaz()` çağırır (390, 090, 370, 480, 330). `yolaCik` seçenekleri (`YOLA_CIK`): komutan hızlı konvoy, güzergah, araç
ekle, araca katıl, izinli intikal; öbürleri araca katıl, izinli intikal; tek seçenek kalırsa iş doğrudan açılır. Eski güzergah da bir seçenektir
(v266 `eski`; yarım kalan intikalse ilk satır). "Konvoy" Konvoy
durumunu açar; uzaktan izlemeyi yalnız başka bir telefon intikali şu an yürütüyorsa (ana satır son 30 dakikada başka cihazdan
yazılmış) kendiliğinden başlatır; izleme açılınca harita ilk yayında konvoya gelir.

## Görsel kimlik (v259, renkleri v261)

Kullanıcının isteği: "premium bir görsele, temaya çevir". Kimlik Hisar 360 ailesinindir: lacivert, altın, porselen beyazı (v259'daki koyu yeşil ve
fildişi v261'de yeni ana ekranla değişti; uygulamanın simgesi aynı kaldı). Koyu görünümde (`css/00`) yüzeyler siyaha yakın lacivert, vurgu altındır;
açık görünümde (`css/01`) yüzeyler beyaz ve açık gri mavi, vurgu lacivert, altın yalnız ayrıntıdadır (hesap, ses düğmesi).

- Yüzeyler düzdür (v264): derinlik gölgeyle, ışıkla değil ton farkı ve 1 px çizgiyle verilir. Üst parçaların ve tam sayfaların zemini `--ust-zemin`; simge
  kutusu ve ikincil düğme `--kutu`/`--kutu-golge`, arama kutusu ve girdi `--kuyu`/`--kuyu-golge`; dolu düğme `--ana-dolgu`, `--ana-yazi`; tehlike
  `--tehlike-dolgu`. Köşe yuvarlaması (`--kose-0…2`) yalnız düğme, girdi ve listelerdedir, ekranın kenarına değen yüzeyde yoktur. Eski `--isik`,
  `--cizgi-isik`, `--ana-golge`, `--golge-yaprak`, `--cam` kalktı.
- Haritada güzergah her yerde aynı renktedir: kalan yol `--yol`, kenarı `--yol-kenar`, geçilen `--yol-gec` (haritada daha ince: 040 `lyPasG`; ana harita, bilgi notu görseli, intikal
  kartı, rapor, Harekât Merkezi `.hm-rota`). Altın çizgi denendi: haritanın sarı otoyollarına karışıyor. Tabela renkleri (`--t-…`) değişmez. Yol
  seçerken seçilen yol da `--yol`dur; öbürü açık dolgulu, koyu kenarlıdır (`--yol-obur`, `--yol-obur-k`; iki görünümde aynı): gündüz, gece ve uydu
  haritasında seçilir. Haritaya çizilen işaretin ve çizginin rengi görünüme (açık, koyu) değil haritaya göre seçilir: harita ikisinde de aynı olabilir.
- Eş yükselti çizgileri (`--kontur`) sürüş bandının, açılış ekranının ve belgelerin (bilgi notu görseli, kart, rapor) ortak dokusudur; tuvalde aynı
  desen `js/068` `tvKontur` ile çizilir.
- iPhone açılış resimleri (`acilis/*.jpg`) ve `manifest.webmanifest` aynı renktedir; kimlik rengi değişirse onlar da yenilenir.
- Giriş ve başvuru ekranının başında alacakaranlıkta yolda giden konvoy durur (v281, `gorsel/kapak-1.webp`, `css/70` `.kapakli`; araçlar
  `kaynak/arac-model/sahne.py`). Ekran alçaksa ya da klavye açıksa çizilmez: form her telefonda tam görünür. Yenisi yeni numarayla konur, `sw.js` `KAPAK` da değişir.
- Harekât Merkezi haritasında plakalar ve nokta adları üst üste binmez (`js/750` `hxEtiketDuzen`; öncelik: seçili araç, ana araç, öbür araçlar,
  sıradaki nokta, varış, çıkış; binen ad ve aracın resminin örttüğü nokta adı gizlenir, yakınlaşınca görünür, hepsi listede yazar). Araçlar daha
  okunmadıysa "araç yok" denmez.
- Sayılar Türkçe yazılır: ondalık virgülle (`js/000` `ondalik`, `km`; `js/510` `kmYaz`), saatler 24 saatlik; koordinatta nokta kalır.

**Türkçe harita** (`js/022`): harita uygulamanın kendi haritasıdır (`harita-tr/`). Yalnız Türkiye'yi kapsar; komşu ülke, deniz ve yurt dışı şehir
adları `YAD_HAM` listesinden Türkçe yazılır, sokaklar sınırın dışında çizilmez (yurt dışı için kullanılan dış harita v276'da kalktı). Uydu görüntüsünün üstündeki yollar ve adlar da kendi haritamızdandır (`vkUyduStil`, gece
stilinden: yakından yol çizgileri söner, gerçek yol görüntüde görünür); Esri'nin İngilizce yazı katmanı istenmez. Çizim harita
açılamayan telefonda uydu karosu (`uyduK`) ve tuvale yazılan adlar (`yadKatman`) kullanılır. Harekât Merkezi haritasının altlığı da kendi
haritamızdır (`js/750` `hxAltlikKur`).

**Harita kaybolmaz** (v256; kullanıcı: "Harita neden bozuk"). Beş gerçek neden vardı, hiçbiri geri getirilmez:

- *Yakınlaşırken kararma*: v226'da çizim tuvalinin `transform-origin: 0 0` kuralı düşmüştü; her yakınlık değişiminde (sürerken hıza göre
  kendiliğinden olan da) harita yana kayıyor, ekranın çoğu 0,3-0,5 sn kararıyordu. Şimdi yakınlaşma Leaflet'in eğrisiyle kare kare çizilir
  (`vkZoomAnim`, 030); çizgiler ve işaretler aynı eğriyle yürür (`js/040` `L.Renderer` yaması: güzergah yoldan kaymaz, dev bir leke olmaz).
- *Zayıf internette siyah harita*: yol parçaları 10 sn'de gelmeyince çizim harita bırakılıp boş karo haritasına geçiliyordu. Yavaş ya da eksik
  parça çizim haritayı düşürmez; yalnız WebGL açılamazsa düşer (`vkVazgec`). Gelmeyen parça bağlantı gelince yeniden istenir (`vkEksikIste`).
- *Telefon çizim belleğini geri alınca boş harita*: uygulama arkadayken ya da bellek azalınca telefon WebGL bağlamını kapatıp geri
  verebiliyor. Kitaplık (MapLibre 5.7.3) ondan sonra yalnız zemini çiziyor: uygulama kapatılana dek harita boş kalıyor, çizgi ve işaretler
  duruyordu. Her çizim harita `vkBellek(m, kur)` (030) ile izlenir ve yeniden kurulur; yeni bir çizim harita eklenirse ona da bağlanır.
- *İzlerken araçsız harita*: izleme açılıp harita konvoya giderken komutanın telefonuna gelen ilk GPS konumu onu geri çekiyordu: konvoy yeniden
  yayın yapana dek (≈30 sn; izlenen telefon kilitliyse hiç) harita komutanın kendi çevresinde duruyor, araç ekranda olmuyordu. Konvoyun yeri bir
  kez okunduysa harita konvoyundur (`haritaKonvoyda`, 280); takip açıkken araç ekrandan çıkarsa geri getirilir (`izleTakip`). Haritayı başka
  yere götüren kod bu yüzden de önce `haritaGez()` çağırır: izlemede takibi o bırakır.
- *Yabancı "fotoğraf yok" karosu*: World_Imagery, o yakınlıkta görüntüsü olmayan yerde 200 ile İngilizce yazılı gri resim verir. İstek
  `?blankTile=false` ile gider, `sw.js` `gorYok` (z ≥ 15 ve 3000 bayttan küçük) onu 404 sayar ve saklamaz: üst kademenin görüntüsü büyütülür.

Pakette olmayan parça ağdan istenmez: 13. kademenin listesi `js/024`tedir (`trVar`). `harita-tr/13` değişirse
`node sinama/yol-verisi.mjs --kapsam` listeyi yeniden yazar; denetim uyuşmazlığı yakalar. "Yola çık" haritayı bütün güzergaha açıp geri
uçurmaz (`cikisTasi` `sabit`). Kendi sunucumuzun getirdiği uydu görüntüsü de depoya yazılır (`uyduAdres`, sw.js). Kendi haritamız kendiliğinden iner
(`js/460` `otoIndirG`); v255'e dek inen yabancı sokak parçaları bir kez silinir (`haritaYabanciSil`, `it_yabSil256`). Sınama: `cizim.mjs` (gerçek çizim; öbür akışlarda çizim harita kapalıdır: `dunya.mjs` `it_vkSorun`).

**Komutan telefonu konvoyu kendiliğinden izler** (v244, `js/560` `konvoyOtoIzle`): kurucu, onay yetkilisi ya da subay/astsubay
(`menuKomutanMi`) telefonu boştayken (kendi intikali, araç, canlı konum, izleme, biten intikal görünümü, açık pencere ya da menü
yokken) ana satırı açılıştan 4 sn sonra (730 `basla`), öne gelince ve 2 dakikada bir okur; satır son 30 dakikada (`KONVOY_CANLI_MS`; yürüten
"Durdur"a bastıysa 5, `KONVOY_OTO_MS`; konaklayan konvoyda kalkıştan 3 saat sonraya dek, `konvoyKonakta`) başka cihazdan yazılmışsa ve intikal
varmamışsa izleme sessizce açılır (`it_izleOto` = intikalin başlangıç damgası `sb`). Yürütenin telefonu yarım saatten uzun kilitliyse izleme
kendiliğinden açılmaz. Kendiliğinden açılan izleme varıştan 30 dk sonra, 6 saat yayın gelmeyince (konaklamada yine `konvoyKonakta`) ya da son yayın bu
telefonunsa kapanır; hareket etmeden durdurulan deneme
"yoldaki konvoy" sayılmaz, izlenmez (v260, `konvoyVazgecti`). Kullanıcı izlemeyi bırakırsa (402
`bIzle`) `it_izleBirak` = o intikalin damgası: aynı intikal için yeniden açılmaz, yeni intikal yine açılır. Bırakılan konvoyun ilerlemesi ekranda
kalmaz (v261, 080 `izleEski`, `it_izleIz`: telefondaki ilerleme izlenen konvoyundur): ana satır bütün yolu yazar, haritada araç çizilmez; kaydı bilgi
notu için durur. Sınamalarda komutan telefonu, başka telefonun süren intikalinde açılışta izleme kipine geçer (`kapilar.mjs` `oto-izle`).

**İzlenecek konvoy kalmayınca izleme her telefonda biter** (v266, 560 `izlemeBit`): elle ("Konvoy", "Uzaktan izle"), araç olarak katılınca ya da izleme
kurulumuyla açılan da, açıldıktan en az yarım saat sonra, yukarıdaki kurallarla; uygulama açılırken yüklü intikal bitmiş ya da eskiyse ekran çizilmeden
(`izlemeSurdur`); konvoydan ayrılınca ve güzergah silinince hemen. Önceden günlerce açık kalıyordu: eski güzergah haritada duruyor, ana ekran gelmiyor,
güzergah silinemiyordu. Telefon izlemekten vazgeçmiş sayılmaz (`it_izleHep`): sonraki konvoy yola çıkınca subay olmayanınki de kendiliğinden izler,
"İzlemeyi bırak" bunu da kapatır. Konvoydaki araçta ve tek aracı izleyen telefonda (`it_hedef`) izleme kendiliğinden bitmez (`izlemeSurer`). İzlemenin
açık olması yolda konvoy olduğunu göstermez: bunu soran kod `gzIzlenir()` (155) kullanır; izleme yeni açılmışken ilk yayın okunana dek (`CS.izleOk`)
yolda olup olmadığı bilinmez, silme düğmesi o ana dek çıkmaz. Biten intikalin kartı izleme açılınca değil, yeni yayın gelince
kalkar (090 `CS.arsivBak`): yoksa eski güzergah haritada görünüp kayboluyordu. Sınama: `guzergah.mjs izlekal`.

## Yol kaydı, satır alanları ve kilitlenen telefon (v239)

- `it_yolKaydi` (`js/285`): kabul edilen her konumdan (intikal, canlı konum, araç, haritanın GPS kipi) hareketin kısa özeti;
  güzergâhsız harekette de bilgi notu (`js/365`) bundan dolar. Tek giriş `yolKaydiEkle(ll, t, acc, sp)`: hata atmaz,
  yinelenen ve sonradan gelen eski konumları kabul eder.
- Canlı konum ve araç satırları (`'v'+c`) isteğe bağlı `yk` alanını taşır (yol özeti, en çok ≈1 KB); eski sürümler okumaz. v271'e dek yazılan `ia` ve
  `ar` (Traccar konumunun anahtarı ve işareti) artık yazılmaz; sahadaki eski sürümlerin satırında gelirse `ar`ı yalnız 090 `devredilsinMi` okur.
- **Konum yalnız uygulama ekrandayken gider.** v271'e dek kilitli telefonun konumu Traccar Client'tan gelirdi (sunucudaki `izci`); kullanıcının
  kararıyla kalktı. İstemci `izci`ye istek göndermez: her akış ve sürüş biterken kendiliğinden denetlenir (`sinama/dunya.mjs`). Traccar'dan konumu
  gelmiş telefonda (`it_izci`de `g` ya da `k`) yolda değilken "Traccar artık gerekmiyor" kartı çıkar (232); "Tamam" `it_izci` ile `it_izGiz`i siler,
  öbür telefonlarda açılışta kendiliğinden silinir.
- **Telefon kilitlenince** (390 `arkaPlanBildir`, `ekranKapandi`):
  - Son durum tam yükle, hız 0 yazılır; sırada bekleyen yayın gitmez (Android'de kilitli sayfa bir süre yaşar, üstüne eski hızı yazıyordu). Araç
    gidiyorduysa satırda `gd: 1` vardır (080 `hizAlani`: konumu 30 saniyeden, ekranda değilken 5 saniyeden eski olan ana, araç ve canlı konum
    satırında). `gd` duruş değildir (630 `kdGider`): "Duruyor" değil "Yolda", hız "–" yazar. Hızı okuyan yeni kod önce `gd`ye bakar; eski sürümler
    alanı görmez.
  - Sürücünün kendi telefonunda her kilitlemede "Konumunuz gitmiyor" bildirimi çıkar, hareketten önce de (molada ve varıştan sonra çıkmaz; 10
    dakikada bir sesli; uygulama açılınca kalkar; bildirim izni gerekir). Yalnız intikali yürüten telefonda.
  - Gruba "konum gelmiyor" haberi hareketten sonra, 10 dakikada en çok bir gider; anı `it_gizliHaber`dedir: iPhone arkadaki uygulamayı kapatıyor, telefona
    her bakıp kilitleyişte haber yineleniyordu.
  - "Konum güncellemesi yeniden başladı" ancak o haber gittiyse, üstünden bir dakika geçtiyse ve uygulama 20 saniye açık kaldıysa gider: birkaç saniye
    bakıp kilitleyenin konumu başlamış sayılmaz.
  - Konum gelmeden ya da kanala bakılmadan (iki saniyelik bakış, yeniden yükleme) hiç yayın gitmez: eski yerle giden yayın aracı komutanda geri
    sıçratıyordu. Açılışta kayıttan yüklenen konum da yayında yeni gibi gitmez (540 `fixGeri`: `ll` boş, `kt` 0; izleyen aracı bildiği yerde tutar).
- **Kilitliyken olanlar** telefonun kilitten önceki son ve sonraki ilk konumundan tamamlanır (393; "Gidilen yol"): geçişlerin saati aradaki yola oranlanır,
  tahminidir (`yk`); ara, hareketten ve molanın bitişinden başlar (390 `araBasi`). Kilitliyken varıldıysa varış, uygulamanın açıldığı andır, o da
  tahminidir. Arada hangi yoldan gidildiği, nerede durulduğu bilinmez, uydurulmaz. İlk konum yanlışsa ilerleme ondan sonraki ikisiyle düzelir (`SY.kab`).
- **İzleyen telefon** beş dakikadır konum gelmeyen konvoyda "Konum yok" ve son konumun saatini yazar (100 `yayinKesik`), molada "Molada" kalır. Yayını
  ansızın kesilen araç son hızıyla en çok beş dakika yürütülür (090), `gd`li satırda son yerinde durur.
  - Uygulamasını sonradan açan komutan da konvoyu izler: yola çıkmış, bitmemiş intikalin son konumu üç saate dek eski olabilir (560 `konvoySiniri`);
    çıkmamışsa 30 dakika.
  - Kilit açılınca hız doğrulanana dek (10-20 saniye) satır `gd` taşır (080 `hizSinanir`): "Duruyor" yazmaz.
  - Konvoyun yeri konvoydaki öbür araçlardan ilerlerse (380 `yedekKaynak`) geçişler ve varış izden okunur, yalnız gösterilir (`izlenenGecis`, `izlenenVaris`;
    bilgi notuna da girer: `gorMadde`). Olayı ve bildirimi yürüten telefon yazar; açılınca onun yazdığı geçerlidir.
  - "Durdur"a basıldıysa (yayında `son: 1`) komutanda "Konum yok" değil "Durduruldu" yazar, kalan yol ve varış hemen kalkar (100 `takipDurdu`).
  - Varıştan ya da "Durdur"dan sonra araçla gidilen yer intikalin değildir: komutanda araç bitişte kalır, ize girmez (380 `bitisAn`).
    Bitişin yanından geçen yol bitiş sayılmaz (393 `syBitiste`).
  - Yeni izleme temiz başlar (231 `izlemeTemiz`): önceki konvoyun izi, saatleri, kimliği kalmaz; konvoyun yeri ilk yayın okununca bilinir (`CS.izleOk`).
    Takip ya da izleme kapanırken okunmakta olan yayın işlenmez (090 `uzakIsle`): yürüten varışı yazıyor, kendi eski yayını onu siliyordu.
  - Yürütenin yazdığı varış saati, mola sürdükçe bu telefonda kaydırılır (100 `uzakVaris`), aradaki noktaların saati de ona uyar (`eta`); planlanan
    gece gecikme sayılmaz (`uzakGece`), süren konaklamada varış ancak girilen kalkış saati geçince gecikir.
- **Takip başka telefona geçince** önceki yürüten uyanır uyanmaz, yayın yapmadan bırakır: devralanın yayını eski de olsa (onun telefonu da kilitli) intikal
  onundur (090 `acilisOku`, `kanalEski`). Açık duran telefon yalnız son 10 dakikanın yayınına, konaklamada her yayına uyar (`devredilsinMi`). Çekimsiz
  başlayıp sonradan devralan telefonda önceki yürütenin geçişleri, molaları ve maddeleri bu telefondakiyle birleşir (392 `devralKat`).
- Yan yoldaki noktaya girip aynı yoldan dönen güzergahta ilerleme kavşağa dek durmaz (050 `projeArac`: aracın yolunun çizgideki ikinci kolu).
- Sınama: `arka-plan.mjs` `kart, kisi, kilit, varis, duran, molada, ozel, yan, olu, temiz, kisa, tahmin, dur, uzun, saat, oncu, gecbas, yakin` (`kilitliYol`
  düzeneğiyle), `cekirdek.mjs arkaplan, hizyok`, `gidilen-yol.mjs kilit, kilitli-donus, kilitli-varis, mola`, `konaklama.mjs gecikme, kilitgece, izden`.
- Bilgi notu uygulama içinden konvoya mesaj olarak da gider (aynı metin bir kez); 2000 harften uzun not parçalara bölünür,
  komutanın telefonu birleştirir ve kişinin ayrıntısında "son bilgi notu" olarak gösterir.

## Konum bildirimi ve "Konum kapalı" uyarısı (v242)

- **Konum bildirimi** (`js/486`, ilçe listesi `js/484`): bu telefon konum paylaşırken (intikal, konvoyda araç, canlı konum) seçilen
  kişiye özel (uçtan uca şifreli) mesajla yer gider: paylaşım başlayınca, yeni ilçede (en yakın ilçe merkezi değişip yenisi en az
  2 km daha yakınsa ve son bildirimden 3 dk geçtiyse) ve bitince. İleti biçimi `📍 <başlık>: <yer> · saat SS.DD · MGRS … · konum
  <enlem>, <boylam>`; Mesajlar koordinattan "Haritada göster" kurar. Telefon bildirimi (`bildir`) yalnız `📍 <ad> konumunu
  gönderdi` der: yer, MGRS ve koordinat bildirime ve sunucuya açık yazılmaz. Yer adı telefondaki ilçe listesinden bulunur, konum
  adres servisine gitmez. Kişi paylaşım ilk başladığında bir kez sorulur (rehberin seçim kipi `rehberAc('konum')`, komutanlar
  başta); seçim `it_kbKime` `{hc, c, ad}` (`c: ''` = kimseye), son bildirilen yer `it_kbSon`, süren paylaşım `it_kbPay`.
  Kapalı intikalde (`js/016`) hiç çalışmaz (v277, `kbBak`): önceden "Konum kime bildirilsin?" kapalıyken de soruluyor, o intikalde uygulama kapanıp
  açıldıysa kapalıyken durulan son yer, paylaşıma dönülünce seçili kişiye gidiyordu (sınaması: `akis/guvenli.mjs` `kapali`).
  Sınamalarda varsayılan "kimseye"dir (`dunya.mjs`); soruyu sınamak için `depo: { it_kbKime: null }`.
- **Konum kapalı** (`js/302`): konum isteği "izin yok" (kod 1) dönünce ya da izin kaydı "reddedildi" deyince gövdeye
  `konumKapali` sınıfı konur; ana ekranda gizli `#gpsSerit` yalnız bu durumda kırmızı görünür, dokununca telefona göre (iPhone /
  Android / bilgisayar) adımlar açılır (`konumIzinYardim`). Konum gelince ya da izin kaydı değişince kendiliğinden kalkar.
  iPhone'da ana ekrana eklenen uygulama (`BAGIMSIZ`) Ayarlar'da kendi adıyla görünmez ve Ayarlar'ı açamaz; iOS 26'dan beri bazı
  iPhone'lar bu uygulamalara konumu sormadan reddediyor (Safari'de çalışır, silip yeniden eklemek düzeltmiyor). Pencere orada
  telefonun konumunu, "Konum ve Gizliliği Sıfırla"yı (veri silmez) ve "Adresi kopyala" ile Safari'de kullanmayı (hesapla giriş)
  yazar; Safari sekmesinde sayfayı yenileme ve Safari ayarlarını (v243). Konum isteyen yeni kod `konumIzle`'yi (000) kullanmalı; doğrudan
  `getCurrentPosition` kullanan yer, kod 1'de `konumIzinYok()` çağırmalıdır (kendi kartında "Konumu aç" düğmesi olan yol tarifi yalnız
  `konumKapaliYaz(true)`: kartın üstüne pencere açılmaz; konum gelince yol kendiliğinden hesaplanır, v259).
- **İlk konum isteğinden önce açıklama** (v243, `js/302` `konumIzinHazir`): haritanın GPS kipi (280 `gpsKontrol`) konumu
  kendiliğinden ilk kez istemeden önce, bu telefonda konum hiç alınmamışsa (`it_konumIzin` yok) ve izin kaydı "verildi"/"reddedildi"
  demiyorsa bir kez "Birazdan telefon soracak: İzin Ver'e dokunun" penceresi (`#ovKonumOn`) çıkar; başka pencere ya da menü açıkken
  beklenir, pencere nasıl kapanırsa kapansın konum o an istenir (`it_konumOn`: bir daha gösterilmez). Kullanıcının başlattığı işler
  (Yola çık, canlı konum…) bekletilmez. Sınamada bu durum `konumIzni: 'sor'` ile kurulur; varsayılan telefonlarda çıkmaz.

## Bilgi notu görseli (v244, yeni tasarım v248)

Tasarım (v248): 1080 px geniş, telefon ekranına tam sığacak boyda (≈1080×2340: WhatsApp'ta tam ekranda büyütmeden okunur; yeni bölüm
eklerken boyu artırmayın). Sıra: başlık (birlik, Türkiye üzerinde güzergâh, `rotaAdi`, yön, tarih), harita (araç üstten görünüşüyle ve
gidiş yönüne dönük, konvoydaki öbür araçlar plakasıyla), durum kartı ve yol çubuğu, dört gösterge, yolun yükseltisi (`gorselYukselti`:
`harita-tr/dem` 8. kademe, `js/505` `rakimAl`), saatli nokta listesi, hava ve araçlar. Veri `gorselVeri`'de toplanır, çizim ayrı
işlevlerdedir. Ortak çizim araçları `js/068` (`tvCiz`: belgedeki SVG simgesini tuvale çizer; dış resim yok). Dosya JPEG'dir (≈0,5 MB;
PNG'de 1,8 MB'tı).

`js/070` `gorselHazirla`: paylaşılan görsel haritada seçili türle çizilir (`gorselTur`: Uydu, Harita, Gece; "oto" saate göre).
Uydu: Esri görüntüsü ve yolları (güvenli modda `uydu` aracısı); yer adları karodan değil telefondaki listeden Türkçe yazılır (v247:
Esri'nin yazılı katmanı İngilizceydi). Harita/Gece: vektör harita ekran dışı bir MapLibre ile (güvenli modda yerel `harita-tr/`);
olmazsa uydu; hiçbiri gelmezse altlıksız çizilir ve il/ilçe adları telefondaki listeden yazılır. Görsele haritanın kaynağı yazılmaz
(kullanıcının isteği, v247); kaynak yazısı uygulamadaki haritanın köşesinde durur ve oradan kaldırılmaz (haritaların kullanım koşulu). Önce altlıksız çizim gösterilir, altlık gelince yenilenir; tam gelen altlık aynı çerçeve için saklanır (`GH`), WebGL
bağlamı tükenmesin diye indirmeler sırayla. Bütün nokta adları yazılır (çakışan ad ikinci halkaya, çizgiyle), varışa ilçesi eklenir.
Sınama: `not.mjs` görseli yeniden tasarlandığı için eski örnekle karşılaştırmaz (`TUVAL_YENI`).

**Hız ihlallerini silme** (v256, `js/490` `hzTopluSil`): Hız ihlalleri penceresinde "Toplu sil" (hepsi ya da işaretlenenler) ve ihlalin
ayrıntısında "Sil" yalnız sunucunun silme izni verdiği hesapta görünür (`hzSilebilir`). Kaydı telefon değil sunucu siler ve yetkiye kendisi
bakar; şu an yalnız kurucu hesaba izin verir. Pencere açılınca uygulama `konum` işlevine `{hizYetki: 1}` sorar (`hzSilSor`): yanıt `{hizSil: 1}` olursa öbür
komutanlarda da kendiliğinden açılır. Her kayıt kendi satırıyla silinir (`ek: 'h…'`): **`hepsi: 1` bütün mesajları siler, burada kullanılmaz.**

## İntikal çizelgesi ve intikal raporu (v267)

İkisi tek düğmededir ("Rapor" kutusu, "Tümü"nde `#bRapor`) ve aynı kâğıda çizilir (`js/201` `belgeKur`: A4, lacivert başlık, dört kutu, tablolar, altta
gerçek harita; sığmayan bölüm sonraki sayfaya geçer). Hangisinin açılacağını durum belirler (`js/202` `cizelgeMi`): hareket yazılmadıysa çizelge,
yazıldıysa rapor (`js/200`). Adı da ona göre değişir (`raporAdYaz`); düğme, seçim eklenmez. Paylaşılan ve yazdırılan dosya gerçek A4 PDF'tir.

- **Çizelge** (yola çıkmadan; önceden "Hareket edilmedi" yazan boş kâğıttı): noktalar MGRS'leriyle, ara ve toplam uzaklık, sürüş süresi, planlanan mola ve
  gece, araçlar, yolda hastane, akaryakıt ve dinlenme tesisleri, harita. Yazdırılıp araçlara verilir.
  - Kâğıda eski güzergah basılmaz (`cizelgeTaze`, en çok 5 sn): pencere açılınca önce güzergahın sunucudaki son hâli okunur, çıkış bulunulan yere gelir,
    komutanın telefonunda yoldaki konvoya bakılır (konvoy yoldaysa çizelge değil raporu açılır). Çizelge mi rapor mu olduğuna yalnız bu anda karar verilir.
    Açıkken güzergah, yolu, not ya da araçlar değişirse yenisi yerine konur (`cizelgeTazele`; ölçüsü `cizelgeImza`: içine her okumada değişen bir alan
    konursa sayfa durmadan yenilenir).
  - "Yola çık"a basılıp araç kalkmadıysa yine çizelgedir. Gidişte geçirilen gece dönüş çizelgesine geçmez (050 `mola`). Konvoy komutanı notun ilk
    aracındadır: o satır boşsa başka aracın komutanı yazılmaz. Konvoya katılan araç kendi telefonunda da listededir (060 `nbKatilan`).
  - Kalkış saati uydurulmaz: bilinmiyorsa (`cizelgeCikis`: çıkıştaki konaklamanın kalkışı ya da notta elle yazılan olay tarihi) saat sütunu boş
    kutudur, elle yazılır. Mola süresi bilinmez: saatlere eklenmez, bu sayfanın altında yazar.
  - Yolu daha hesaplanmamış güzergahta kuş uçuşu uzaklık yazılmaz; yol en çok 12 saniye beklenir, gelmezse sütun boş kalır.
  - Bir sayfaya sığmayan uzun güzergahta tablo ve listeler ilk sayfada kalır, harita ikinci sayfayı doldurur.
- **Rapor**: yalnız mola kaydı olan duruşlar yazılır (v252, kullanıcının isteği): GPS izindeki kayıtsız duruşlar yazılmaz, yalnız ortalama hız
  hesabında yolda geçen süreden düşülür. `raporCiz` sayfaların dizisini döndürür. Yolu hesaplanamayan intikalde kuş uçuşu uzaklık burada da yazılmaz.
- Belgedeki harita hep gündüz haritasıdır; kaynağı yazmaz (v247). İlk çizim haritasızdır, harita gelince yenisi yerine konur (büyütülmüş sayfada da);
  telefonun çizim belleği dolarsa haritasız sayfa kalır, yine paylaşılır. İşi biten tuval bırakılır (201 `tuvalBirak`: bir sayfa ≈20 MB).
- Sınama: `cizelge.mjs` (tuvale yazılanı okur; `kagit, saat, degisen, kalkmadan, yolda, komutan, arac, donus, yolsuz, uzun, gercek`), `not.mjs akis`,
  `konaklama.mjs gecikme`.

## Geçmiş intikaller (v268)

Biten ya da yolda bırakılan her intikal raporu, haritası ve bilgi notuyla telefonda kendiliğinden saklanır (`js/205`); "Tümü" → "Geçmiş intikaller"de
(`#bSonInt`, `ovGecmis`) durur. Düğme, ayar, soru yoktur; kayıt yokken satırı da yoktur. Önceden rapor yalnız son intikalindi: yeni güzergah kurulunca,
güzergah silinince ya da dönüşe çıkılınca öncekininki bir daha alınamıyordu.

- **İlerlemeyi silen her iş hemen önce `gcBak(1)` çağırır**: güzergahı silme (155), yeni intikal (390), sıfırlama ve yön (402), plan (420), başka telefondan
  gelen güzergah (150), izlenen konvoyun yeni intikali (090). Yeni bir iş eklenirse o da çağırır, yoksa o intikalin kaydı yiter. Bunun dışında biten ya
  da durdurulan intikal 20 saniyede bir bakılıp ve uygulama arkaya geçerken yazılır. İki kilometreden kısa yol yazılmaz.
- **Kayıt raporun verisidir** (200 `raporKaydi`: sade veri), yanında seyreltilmiş haritası (`H`, 070 `gorselYol`) ve notu durur, ≈10 KB; rapor açılınca o
  günkü kâğıtla yeniden çizilir (`raporSayfa(K)`). Rapora eklenen yeni satırın değeri `raporKaydi`ye yazılır: `raporSayfa` ekrandaki intikale (`PTS`,
  `EV`, `CFG`) bakmaz, eski kayıtta bulunmayan alanı yok sayar.
- Aynı intikalin düzelen saati, doldurulan notu, sürdürülen yolu aynı kayda işlenir (`gcAyniMi`). Silinen kayıt yeniden yazılmaz; sonu bilinen intikal
  izleme kapanıp açılınca "varışı görülmedi"ye dönmez.
- **Sonun saati uydurulmaz**: varış ya da durdurulduğu an; haberi kesilmişken ilerlemesi silinen intikalde aracın, ilerlemenin vardığı yerde son
  görüldüğü an (200 `sonYeriAni`). Silindiği an yazılıyordu: 24 dakikalık yol 2 saat 24 dakika görünüyordu. İzlenen konvoyun haberi kesildiyse "Yarım
  kaldı" denmez, 6 saat sonra "Varışı görülmedi" yazılır.
- Kayıt girilmiş hesabındır: aynı telefonda başka hesap görmez; reddedilen hesabınki telefondan silinir (540 `gcHesapSil`). Sunucuya gitmez. Depo:
  IndexedDB `hisar-gecmis` (`kayit`: bütünü, `liste`: satırda yazanlar), hesap başına 400 intikal; depoya yazılana dek `it_gcBek`te de durur (plan
  uygulanınca sayfa bir saniyede yenileniyor), depo açılamayan telefonda son beşi oradan gösterilir.
- "Hepsinin dökümü" (`gcDokum`): bütün intikaller ay ay tek belgede, toplamlarıyla. Sesle: "geçmiş intikaller", "önceki intikalin raporunu aç" (770).
- Rapordaki not sayfaları (`raporNotSayfalari`): az farkla sığmayan notun satır araları daralır, iki araçlı not tek sayfada kalır; uzun notta paragraf sayfa
  sonunda bölünmez.
- Sınama: `surus.mjs --bolum=gecmis,silmeden,gorulmeyen` (ne zaman, hangi saatle yazıldığı; tarayıcısız), `gecmis.mjs` (`kayit, yeni, sil, hesap, depo,
  dokum, dar`: gerçek depo, pencere ve kâğıtlar), `not.mjs kirk` (not sayfaları). Kâğıtta yazanı okuyan ortak araçlar: `akis/belge-yardimci.mjs`.

## Yer adları ve bilgi notunun başlığı (v246)

Notun başlığı (OLAY) nereden nereye olduğudur: `js/060` `intikalAdi`/`rotaAdi` → "Çıkış – Varış İntikali" (aynı yere dönen
güzergahta en uzak durak araya yazılır). Yalnız planda "İntikalin konusu" ya da notta "Olay" elle yazıldıysa o geçerlidir; hızlı
konvoyda ad sorulmaz. Güzergah üstündeki telefonda "Başka olay" da bu başlıkla açılır (`js/365` `rotaOlayi`).

Güvenli mod herkeste açıktır ve **uydu açıkken çizim harita yüklü değildir** (`VK.m` boş): `yerelYerAdi` o zaman hiç ad vermez. Yer
adı isteyen kod bu yüzden `js/484` `yerAdiYerel` (ilçe merkezinin 4 km içinde ilçe, yoksa yüklü harita, yoksa arama dizini `js/514`
`yaYakinYer`, yoksa en yakın ilçe) ya da eşzamanlı `ilceAdi` kullanır. Yer arayan her kutu ve sesli asistan (`asYerBul`; "en yakın hastane":
`asYakinYerel`) iki modda da önce telefondaki yer verisine bakar (`yaAra`); "adres araması kapalı" denmez. Noktanın adı ekranda `noktaAdi`/`ad(k)` ile yazılır (`js/050`): telefonun koyduğu
genel ad ("Konum 39.6…", "Seçilen nokta", "Nokta 3") yerine en yakın ilçe görünür. Sınama: `guvenli.mjs` 11.

## Yer verisi ve arama (v261)

Kullanıcının sözü: "aradığım konumlar uygulamada çıkmıyor, Google Maps'te çıkıyor", "bu konumların hepsinin marka olarak isimleri de yazması lazım".
Önceden 213 bin yerlik OpenStreetMap listesi vardı, akaryakıt sunucudan isteniyordu.

- **Veri** `harita-tr/yer-2612/`: 1,6 milyon yer, 249 bin sokak (Overture Maps + OpenStreetMap, ikizleri birleştirilmiş). Marka ayrı alandır. Yapısı
  `js/516`nın başında yazılıdır: ilçe ilçe bölgeler `b/N.gz`, söz dizini `k/N.gz`, tür dizini `tur.gz`, yol boyu önemli türler `ulke.gz`, yerleşim adları
  `yerlesim.gz` (514), hepsinin başlığı `bas.gz`. Dosyalar birbirine sıra numarasıyla bağlıdır: **biri tek başına değişmez, yeni veri yeni klasör adı
  alır** (`YVR.k`), eskisi siteden silinir; telefondaki eski dosyaları `yerEskiSil` (460) siler.
- **Askerî yer (kışla, birlik, komutanlık) ve kişi adı bilerek yoktur**, yenilenirken de konmaz; orduevi, misafirhane, askerlik şubesi, askerî hastane,
  jandarma ve polis karakolu vardır. İstasyonların %86'sının markası ya da işletme adı bilinir; bilinmeyen, yolun ya da yerleşimin adıyla yazılır
  ("Akaryakıt · Dereköy yolu"), uydurma marka konmaz. `yon`: yalnız o yöne gidenin girebildiği tesis; `oto`: otoyol tesisi (1), belli değil (null).
  Kaynak yazısı haritanın köşesindedir (020 `VK_ATF`; kullanım koşulu, kaldırılmaz).
- **İşlevler** (516): `yvYol` güzergah boyunca, `yvYakin` en yakınlar, `yvAra` söz arama, `yvDosyalar` bir alanın dosyaları. İki modda da aynı, sunucuya istek
  gitmez, aranan söz ve konum hiçbir yere gönderilmez. Kayıt: `{ll, ad, marka, tur, et, yon, oto, tel, saat}`.
- **Okuma**: önce telefondaki depo (`hisar-harita`), yoksa site; depoya sayfa yazar, hizmet işçisi karışmaz (`sw.js` bu klasörü atlar). Kendiliğinden
  yolun iki yanındaki 3 km ve bulunulan yerin çevresindeki 15 km iner (460 `otoYer`): bağlantı yokken arama oralarda ve ülke listesinde yapılır.
  Söz dizini (4,2 MB) kendiliğinden inmez, aranan sözün parçası iner. Bir arama en çok sekiz bölge indirir (söz dizininin parçaları sayılmaz).
- **Arama** (`yaAra` → `yvAra`): sözlerin sırası önemli değil. Son söz yarım olabilir; ek, kısaltma (`po`, `eah`, `cd`), bitişik yazılış, Türkçe harfsiz
  yazılış ve yazım yanlışı tanınır. Yakındaki önce gelir (`yaMerkez`: telefonun yeri, harita başka yeri gösteriyorsa oranın ortası), adı tam tutan ünlü yer
  uzakta da olsa üsttedir. Yazılan ilçede o markanın şubesi yoksa ilçeye en yakın şubeler gelir, adı benzeyen başka yerler değil. Marka sözü ilçe adı
  sanılmaz ("şok" Söke değildir). Yalnız tür yazılınca ("orduevi", "market") sırayı uzaklık ve önem belirler, o adı taşıyan köy, mahalle sona kalır. Kurum
  kısaltması (`YV_KURUM`: odtü, gata, aşti, dsi …) açık adıyla da aranır; "caddesi"nden önceki söz yer adı sayılmaz; aynı adlı ilçelerden yakındaki
  öndedir. Bir sözü hiçbir yerde yoksa en benzeyenler yazılır (`zayif`; başlık "Tam uyan yer yok, en yakın benzerleri").
- Normal modda Photon ve Nominatim sonuçları telefondakilerin altına eklenir (520 `araUzak`); ilk satırları bekletmez.
- Sınama: `yerler.mjs arama-genis` (kırktan çok arama, uydurma liste; yeni yazılış önce oraya eklenir). Sahte liste `telefonAc` `yer` seçeneği
  (`sinama/yer-dosyasi.mjs`; varsayılan boş, `'gercek'` uygulamanın verisi).

## Yolumdaki yerler (v261)

Kullanıcının sözü: "güzergah dışı benzinlik beni ilgilendirmiyor, sadece yolumdakiler beni ilgilendirir".

- **Yolum** (`js/470` `yolum`): yol tarifi açıksa o yol, değilse intikalin (gidilen yola uyarlanmış) güzergahı; noktalar arası düz çizgi (`ROUTE.src ===
  'düz'`) yol değildir. Yol biliniyorsa haritadaki yer simgeleri, kategori pencereleri, ayrıntılardaki satırlar ve sesli yardımcı yalnız yolun üstündekileri
  verir: türe göre en çok `YOL_YAN` metre (akaryakıt ve lokanta 250 m, dinlenme tesisi 400 m, karakol 1 km, hastane 3 km). Karşı yakadaki (`yon`) ve
  geçilmiş olan çıkmaz; otoyolda yan yoldaki istasyon yazılmaz, yalnız otoyoldan girilen tesisler sayılır (`oto`, `yolOtoMu`).
  Haritanın kendi akaryakıt, hastane, eczane ve karakol yazıları da o zaman çizilmez (yol dışındakiler oradan görünüyordu); giderken lokanta, dükkân,
  durak yazıları da kalkar (030 `vkAdlar`; 13. ve 14. kademenin katmanları ayrıdır: `poi…`, `poi…_ay`). Cami, okul gibi yön bulduranlar durur.
- **Görünüş**: ayrıntılarda "Yolumda" (`#yolYer`: sıradaki akaryakıt, mola yeri, lokanta, hastane; markası, varış saati, kalan yol). Kategori penceresi
  "Yolunuzda · 29 yer"; hiç yoksa "Yolunuzda yok" ve "Yakındakilere bak". Güzergah yokken "Yakınınızda". Pencere yol hesaplanmadan açıldıysa yol gelince
  kendiliğinden yolunkine döner (`katTazele`). Telefonda olmayan bölge varsa liste "yalnız telefonda kayıtlı yerler" der (`.eksik`): eksik liste tam
  sanılmaz.
- **Arama kutusu** (520 `araYolumda`): yolda tür ya da marka yazılınca ("benzinlik", "en yakın hastane", "çorbacı", "opet") yalnız yolumuzdakiler çıkar,
  "Yolunuzda" başlığıyla ve gidiş sırasıyla; yolda yoksa "Yolunuzda yok, yakındakiler". Kategorisi olmayan tür de böyledir (516 `yvTurSozu`: "oto yıkama");
  bir türü söyleyen söz kategorinin tamamını getirmez ("jandarma" yazana polis çıkmaz, `ARA_DAR`). Başlığın yanındaki "Yakındakiler" çevredekilere geçirir
  (yola çıkmadan bulunduğu yerde arayan için; başka söz yazılınca yine yolumuzdakiler). Yer adı aranınca olağan aramadır.
- **Sesli yardımcı**: "en yakın hastane" yolda yolumuzdakini sesle söyler (yol tarifi açılmaz: süren intikalin tarifi bozulmasın), boşta yol tarifini açar.
  "Hastane" yalnız gerçek hastanedir (`hospital`), sağlık ocağı değil. Yolda uzaklık yol boyudur, yanına yoldan ne kadar içeride olduğu eklenir.
- **Yol tarifi ekrandayken de böyledir** (v270): liste, arama ve yerin kartı ekrandaki yolun uzaklığını ve varış saatini yazar (`yolYerSoz`, `yoldakiYer`),
  kartın dolu düğmesi "Durak ekle"dir. Önceden durak ararken yolun ters ucundaki yerler çıkıyor, uzaklık yüklü güzergaha göre yazıyordu. Yönlendirme
  sürerken de aranır ve eklenir (`#fAra` yerindedir). Yeni durak söylendiği sıraya değil yoldaki sırasına girer (510 `ytDurakSira`; en çok 8 durak).
- Sınama: `yerler.mjs kategori, suzgec, yolumda, yoltarifi`.

## Telefonda yol hesabı (v248)

`js/515` `yaYol(P, {ham, secenek, yon, ust})`: yolu `YA_DOSYA` ağından (`harita-tr/yol/ag-2612.bin.gz`) telefonun içinde hesaplar (yanıt OSRM biçiminde). Güvenli
modda yol tarifi (510), intikalin güzergahı (`js/050` `bacakGetir`, açılıştan 4 sn sonra; önceden noktalar arası düz çizgiydi: kalan yol,
varış ve rota dışı ölçümü yanlıştı), plan (420) ve gidilen yol (393) bunu kullanır; normal modda bağlantı yokken ya da dış servis yanıt vermeyince
(v262; önceden güzergah düz çizgi kalıyor, tarif hiç çıkmıyordu). Bir kez susan servis 5 dakika yeniden beklenmez (050 `yolServisVar`, `RY.sus`). Ağ
telefona inmemişse yol sorulduğu anda indirilmez.
`yon: [yön|null, …]` (v254): noktanın gidiş yönü; yol o yöne giden yakadan başlar, bulunulan yolda geri dönülmez.
`secenek` (v267): en çok iki yol daha; en hızlı yol otoyoldansa biri hep otoyolsuzdur (bir buçuk katından uzun sürmüyorsa). Seçeneğin ilk ve son 8 km'si
kaçınmadan yeniden bulunur (v270 `uclar`): ortak çıkış caddesinden kaçmak için ara sokağa giriyordu. `ust`: bundan uzun süren
(sn) yol aranmaz; yolu olmayan yer için bütün ağ gezilip saniyeler sürüyordu.
Ağ açıkken ≈60 MB bellek tutar: hesap işçide yapılır, 90 sn boş kalan işçi kapanır; sayfada `yaAgKur` çağrılmaz. İşçide koşan işlevler
(`yaAgKur` … `yaYolHesap`) kendilerinden başka yalnız `hav` ve `yonDer`'i kullanır; yenisi `YA_ISCI` listesine de yazılır. Yol sınıfı hızları
(`h`) normal modun servisine yakındır: iki modda aynı yol çıksın.

Ağ (v261; OpenStreetMap 14.12.2026): otoyoldan adlı sokağa kadar yollar, bağlantı yolları, göbekler, tek yönler, dönüş yasakları, ad, yol
numarası, tabela ve çıkış numarası. Kapalı yollar (`access=no/private`) yoktur. Hizmet işçisi dosyayı hep saklar: **içeriği değişen dosyanın adı
da değişir** (`YA_DOSYA`), eskisi telefondan bir kez silinir (`js/460` `yolAgiEskiSil`). Ağ iki modda da haritadan sonra kendiliğinden iner (`yolAgiIndir`; normal modda v262).
`yaManevra` dönüşleri OSRM'nin adım türleriyle üretir, `js/512` okur: yol kendiliğinden sürüyorsa (viraj, ad değişimi) bir şey denmez; bölünmüş
yolun iki yakasını, adacığı ya da kısa bağlantıyı tek hamlede geçen dönüş tek dönüştür. Kuralı ya da dosyayı değiştirince `node sinama/yol-agi.mjs`
(uydurma kavşaklar, bilinen yolların tam dönüş listeleri, rastgele yollar; yayın öncesi denetimin içindedir); listeler bilerek değiştiyse `--liste`
ile basılıp sürücü gözüyle okunur, sonra sınamaya yazılır.

## Çıkış noktası (YÇN) bulunulan yerdir (v247, v249)

Kullanıcı kuralı: YÇN, intikale başlanan yerdir. `js/392`: hazır güzergahın çıkışı başka yerdeyse "Yola çık"ta (390 `startStop` →
`cikisHazirla`) güzergahın ilk noktası bulunulan yere taşınır ve bütün telefonlara gider. 5 km'den yakında sorulmaz, uzakta bir kez
sorulur; bulunulan yer varış noktasıysa dönüş yönü açılır; araç güzergahta gidiyorsa (geç basıldı) çıkış değişmez; başka telefonun
yürüttüğü ya da kullanıcının düzenleyemediği güzergaha dokunulmaz. Konum yoksa ilk iyi konumda bakılır (`CS.cikisBak`, `onFix`).
"Yola çık" önce güzergahın sunucudaki son hâlini alır (v248, 150 `gzTaze`; en çok 3 sn); hareket yazılmadan başka telefondan güzergah
gelirse çıkışa yeniden bakılır: yoksa uygulama açılır açılmaz basılınca YÇN başka telefonun bıraktığı yerde kalıyordu.
Yola çıkmadan da kendiliğinden (v249, `cikisOto`): telefon yerinde duruyorken YÇN oraya gelir (haritada ≈6 sn'de, not açılınca hemen);
bunun için düğme, uyarı eklenmez. `it_ycn` çıkışın bu telefonda nasıl konduğunu tutar: 'ben' telefonla gelir (5 km'ye dek sorulmadan),
'sec' (bilerek seçilen yer, "Hayır") ve 'uzak' (başka telefonun son 12 saatte koyduğu) çıkışa dokunulmaz; kayıt yoksa yalnız kurucunun
telefonunda bakılır. Varış noktasındaysa dönüş yönü bir kez sorularak açılır. Çıkışı değiştiren her yol `dzKaydet` ya da `plUygula`dan
geçer, kaydı onlar yazar (`ycnKoy`). Güzergahın sunucudaki son hâli okunamadıysa, yolda ya da bu güzergahla son 12 saatte bitirilmiş bir
intikal varsa taşınmaz; harita yerinden oynamaz (`dzKaydet` `sabit`). Ad, ait olduğu yerin içinde kaldıkça değişmez (`yerIcinde`).
Kaba konumla (> ±20 m) konan çıkış, daha kesin konum gelince tam yerine oturur (`cikisPay`, kayıtta `dog`): iğne mavi noktanın yanında
kalmaz; kesin konumla ya da elle konan iğne GPS oynadıkça yer değiştirmesin diye 50 m'ye dek durur. "Yola çık"tan sonra bu düzeltme
araç kalkana dek sürer (`cikisBekle`).
Elle: notta "YÇN burası olsun" (`#notYcn`), "Güzergahı düzenle"de "YÇN bulunduğum yer olsun" (`#dzBasB`), planda "Bulunduğum yerden
başla". Dünden yarım kalan intikal sessizce sürdürülmez, sorulur (`yarimEski`).
Nokta haritada, notta ve raporda kendi koordinatında çizilir (050 `noktaYeri`; yola oturtulmuş yeri değil) ve güzergah çizgisi
çıkışın kendisinden başlar (`rotaBirlestir`). Konum isteyen yer telefonun eski (önbellek) konumunu kabul etmemelidir: iPhone ilk
yanıtta saatler önceki konumu verebilir (300 `benimKonum` 30 sn'den eskiyi almaz). Sınama: `cikis.mjs`.

## "Yola çık"a basmak unutulursa (v275)

Araç yola çıkmış ama düğmeye basılmamışsa konum ve haber gitmiyor, sonradan basılınca geçilen noktaların saati tahmin oluyordu. `js/395` (`UC`):
- **Ön iz** (`it_onIz`, [[enlem, boylam, an, 1: telefon orada dururken kilitlendi]]): ana düğme "Yola çık" derken, yüklü güzergah için gidilen yol
  150 m'de bir yazılır. Yalnız telefonda durur, 6 saatten eskisi atılır, yola çıkınca silinir. "Yola çık"a geç basılınca çıkıştan sonraki kısmı
  intikalin izine geçer (`onIzKat`, 390 `startStop`): hareketin ve geçilen noktaların saati gerçektir, araç başka yoldan geldiyse güzergah o yola
  uyar (393).
- **Soru** (`#ucBant`, üstteki şerit): çıkıştan 1,5 km sonra (telefon çıkışta görülmediyse güzergah boyunca 2 km, planlanandan başka yoldan gidiliyorsa
  varışa yaklaşılan 5 km) "Yola çıktınız mı?" diye sorulur, sesle de söylenir; yanıtsız kalırsa 10 dakika sonra bir kez daha. Molada "Durdur"a basıp
  yeniden başlatmayı unutana "Yola devam mı?" sorulur. **İntikal kendiliğinden başlatılmaz**: aynı yoldan başka işe giden telefon komutanlara yanlış haber
  gönderir, konumunu istemeden paylaşırdı. Konvoyu başka telefon yürütüyorsa sorulmaz (en çok dakikada bir bakılır; yanıt gelmiyorsa 5 dakika beklenir,
  kapalı intikalde bakılmadan sorulur). Varışa son 1 km kala sorulmaz ("Yol tarifi" varışta bitince soruluyordu). "Hayır", aynı varış için 6 saat
  boyunca sordurmaz (`it_ucHayir`: [varış, an, o günkü çıkış]); telefon o çıkışın 300 m yakınına dönerse kayıt silinir: sabahki keşifte "Hayır"
  diyene asıl çıkışta yeniden sorulur. "Yol tarifi" yönlendirmesi sürerken de sorulur, şerit onun bandının altındadır (392 `ycoMesgul(tarif)`);
  sesli soru yaklaşan dönüşün sözünün önüne geçmez (`ucSoz`).
  Aracını daha seçmemiş davetli sürücüye ve giderken bilerek "Durdur"a basana sorulmaz (`UC.dur`: araç durdurulduktan sonra en az 3 dakika durmuş olmalı).
- Şerit açıkken ana düğme ve sesle "yola çık" da "Evet" demektir (390 `gec`): plandaki çıkış yerinden oynamaz. Şerit yokken YÇN kuralı yukarıdaki gibidir.
- **Toplanma yeri** (v277): çıkışın 5 km yakınında 10 dakikadan (1,5 km içinde 5) uzun duran konvoy orada toplanıyordur (`onIzDurus`), **hareket oradan
  kalkılan andır**. Şerit kalkar, "Yola çık"a orada basılırsa YÇN de orası olur. Giderken basılırsa ya da bu hesap çıkışı değiştiremiyorsa çıkış
  yerinde kalır, saat yine oradandır (`UC.kalk`, 393 `syKayittanKalkis`). Telefon orada kilitlenip yolda açıldıysa o yer ön izde işaretlidir
  (`onIzKapan`) ve kalkış oradan hesaplanır ("~"). 5 km'den ötedeki duruş moladır, hareket saatini değiştirmez. v276'da nota, rapora ve haberlere garajdan
  ayrılış saati yazılıyordu.
- Hareketin haberi bir kez gider (`CS.kalkHaber`): dünkü intikalin son konumu duran telefonda ardından bir de "İntikal takibi başladı" gidiyordu.
- Sınama: `arka-plan.mjs` `unuttu, unuthayir, unutoteki, unutyol, unutkapali, unutdegil, unutmola, unutac, unutdonus, unuttarif, unutdavetli, topla,
  toplakilit`.

## Aracın yeri ve konvoy yayını (v248)

- **Görüntü ile kayıt ayrıdır.** Kayıt, yayın, MGRS, yol özeti, hız ve saatler aracın bildirdiği yerdendir (`js/050` `aracYeri`).
  Ekranda araç, konum noktası, gidiş yönü ve geçilen yol yoldan çıkmaz (v253, kullanıcının isteği; `js/026`): `aracGor()` güzergahın
  yolundaysa çizgideki yeri, 120 m'den uzaksa (`CS.yanYol`, 390) altındaki yola oturtulmuş yeri verir; öbür araçlar için `aracYolda`.
  Çizen kod `aracGor()`, kaydeden kod `aracYeri()` kullanır. Yol, haritanın kendi verisinden okunur (025): yakınlık, gidiş yönü (bölünmüş
  yolda doğru yaka) ve az önce gidilen yol birlikte puanlanır; yakında yol yoksa (kışla, arazi) konum olduğu gibi kalır; duran araç
  yerinde durur, yürüyen kişi yola çekilmez. Karesi inmemiş yol konum başına bir kez beklenir (`YO.bekler`): beklenen iş hazır verilip
  yeniden sorulursa yol olmayan yerde uygulama donar. `offRoute` ayrıdır: uyarı ve ilerleme içindir, eşiği kilometrelerdir.
- **Geçilen yol** (`js/100` `TR`, `it_iz_<yön>`): nokta `[enlem, boylam, zaman]`, üç öğelidir (dördüncüsü Leaflet'i bozar). Zamanın son
  basamağı işarettir (`izIm`: 1 viraj köşesi, 2 yola oturtulmuş, 3 ikisi, 0 ham); zamanı okuyan için fark 10 ms'nin altındadır. Virajların
  köşeleri yolun kendisinden eklenir; yol verisi daha yokken yazılan ve izlenen konvoydan gelen noktalar sonradan oturtulur (`izOturt`).
- **Kalan yol** (`js/100` `kalanCanliGetir`, v254): araç güzergahtaysa güzergahın kalanıdır (servisten yalnız süre alınır); güzergahın
  dışındaysa buradan varışa giden yoldur (393 `syKalanIste`). Geçilmemiş YKN'ler ara durak yazılmaz: eski yolun ilçe merkezlerine girip
  çıkan bir yol hesaplanıyor, arabanın gösterdiğinden onlarca km fazla çıkıyordu. İstek gidiş yönünü de bildirir (`bearings`); yoksa konum
  bölünmüş yolun karşı yakasına oturur ve yol bir sonraki kavşağa gidip döner. Servis tanımazsa bir kez yönsüz ister.
- Konvoydaki aracın güzergahtaki yeri `projeKonvoy` ile bulunur (aynı yoldan dönen güzergahta konvoyun ilerlemesine yakın olan yer).
- Yayının yaşı sunucu zamanındandır (`js/090` `alT`); GPS'i kesilen araç ve canlı konum, son konumun saatini ve hız 0 yazar (480, 330).
- Takip durdurulunca `son: 1` yayını mutlaka gider (`js/080` `yayinSon`): gitmezse başka telefonda "başka telefon yürütüyor" sorulur.
  Kanal okunamadan başlayan takip, ilk yayından önce bakar ve sorar (`js/392` `devralGec`); `sbSatirOku` okuyamayınca `undefined` döner.
- **Takip, devralan telefon ilk konumunu alınca devrolur** (v269, 392 `devralSor`; `CS.alindi`, `CS.konumVar`): o ana dek yürüten sürer, devralan hiç
  yayın yapmaz (080 `yayinla`, 390 `arkaPlanBildir`). Önceden soruya "evet" denir denmez yürütenin takibi kapanıyordu: komutanın telefonunda konum kapalıysa
  ya da izin verilmediyse konvoyu kimse yürütmüyordu. Konum geç gelirse o arada yürütenin yazdığı geçişler alınır (`devralTazele`). Sınama: `surus.mjs
  --bolum=devral`.
- Komutan telefonu biten intikalin görünümündeyken de yeni intikali (dönüşü) kendiliğinden izler; varmış intikal için izleme açılmaz.
  Biten intikalde "Yola çık"ın ilk seçeneği dönüştür.
- Hızlı konvoy güzergahının notunda `hz: 1` vardır: araçları "izinsiz hareket" sayılmaz (670).
- Yolun tipi (hız sınırı) ve adı `js/025` ile haritanın kendi verisinden okunur (`harita-tr/13`; `yolVerisiAl` → `yolBak`): haritanın
  ekranda çizili olmasına bağlı değildir (uydu, şarj ekranı, arka plan) ve konum adres servisine gitmez. Yakında yol yoksa son yol en
  çok 300 m ve 90 sn geçerlidir; anayolun yanındaki servis yolunda anayol esas alınır: yanlış ihlal komutana gider. Sınama:
  `sinama/yol-verisi.mjs`; akışta yol belirlemek için `dunya.mjs` `yolParcasi`.

## Hızlı konvoy ve seçilen yol (v267)

Kullanıcı uygulamanın Google Maps'e benzemesini istedi. Önceden hızlı konvoy en hızlı yolu kendisi seçiyordu: eski yoldan gidecek konvoyun güzergahı
otoyoldan çiziliyor, ancak yolda düzeliyordu. Şimdi varış seçilince bir ile üç yol süresi ve uzunluğuyla çıkar; seçilen yol bütün telefonlarda o kalır.

- **Ekran** (`js/310`, `HZ`) "Yol tarifi"ninkidir (510 `YT.kon`, `body.ytKon`): hızlı konvoy için ayrı arama, harita ya da güzergah penceresi yazılmaz.
  Üstte çıkış (bu telefonun yeri), duraklar, varış; altta yollar (`hzYolListe`: konvoyun hızıyla süre, uzunluk, varış saati, "Otoyoldan (O-31)",
  "Kısmen otoyoldan (O-5)" ya da "Otoyolsuz (D200)", üstündeki ilçeler; ad otoyolun payına göredir, `hzOtoPay`, v270: 194 ve 48 km'si otoyol
  olan iki yolun adı aynıydı, 400 km'nin 8 km'si çevre yolu diye "Otoyoldan" yazıyordu); en altta "Araç ve personel" (isteğe bağlı, `#ovHizli`),
  "Kaydet" (plan) ve "Yola çık". Yollar konvoyun süresine göre dizilir, en çabuğu seçili gelir; yol yeniden hesaplanınca dokunularak seçilmiş yol seçili kalır (`hzSecili`). Haritadaki öbür yola da
  dokunulur: parmak ince çizgiyi tutturamadığı için 18 px yanı da sayılır (510 `ytDokunulan`). Bu ekran açıkken yüklü güzergah haritada çizilmez (370
  `rotaKatmanUygula`, `RC.rotaKon`). Harita bütün yollara sığdırılır (510 `ytSigdir`; ölçü `#mapw`tendir: sürüş görünümünde dönük olan `#map`in kutusu ekrandan taşar, yer kartından açılan
  yol tarifinin yolu ekranın dışında kalıyordu, v270); süreleri haritada iğneye, birbirine ve haritanın üstündeki parçalara
  binmeyen yerde yazar (`ytSureYeri`; öyle yer yoksa yazılmaz). Satırında aynı şey yazan iki yoldan hem geç hem uzun olanı seçenek değildir (`hzYollar`).
  Varış belli değilse arama kendiliğinden açılır. Yolun yanındaki ilçeler kendiliğinden kontrol noktasıdır (394
  `scNokta`: 150 km'de iki, 450 km'de yedi).
  Şimdi çıkılırsa yoldan geçilecek saatte kar, buzlanma ya da sis bekleniyorsa o yolun satırında yazar (`hzHava`, 790 `yolRiski`: ülkenin hava
  tablosundan, istek konum taşımaz); sonradan gelir, satırın boyu değişmez. Yolda "Yolda" satırı da kontrol noktalarının arasına bakar (790 `hzcHesap`:
  yolun her 20 km'si; aradaki geçidin karı ilçesinin adıyla yazar, "Karacabey civarı"). Sınama: `guzergah.mjs hava`.
- **"Yola çık"** (`hizliBasla`) güzergahı `plUygula` ile kurar, sayfa yenilenir, `hizliSonra` takibi hemen başlatır (`it_hizli`). Süren intikal ya da yol
  tarifi varsa ekran açılmadan sorulur. Basıldıktan sonra geri dönülmez (`HZ.gider`): geri tuşu konvoyu yarıda bırakıyordu.
  - Çıkış basıldığı andaki yerdir. Yollar ekrandayken telefon kilitlenip araç yol aldıysa yollar kendiliğinden buradan yeniden hesaplanır (`hzTazele`;
    liste yenisi gelene dek durur, "Konum kesinleşti." yazısı da satırları oynatmaz), geride başlayan yolla çıkılmaz. Konum o an yoksa eski yerle çıkılır
    (`it_hizli.k` 0) ve çıkışa ilk konum karar verir (392 `CS.cikisEski`): araç aradaki sürede oraya gidebilirdiyse çıkış oraya gelir.
  - Yol satırı her ekranda 60 px'tir, hiçbir yazısı kesilmez, üst üste binmez: dar yerde (yatay, küçük telefon) parçaların yerini 45'teki `@container`
    kuralları değiştirir. Satıra yazı eklenirse en uzunlarıyla denenir (`secilen-yol.mjs dar`: "10 sa 45 dk", "yarın 01.37", "Kar riski"). Telefon
    döndürülünce yol yeniden görünen yere sığdırılır.
- **Taslak** (`js/394`, kuralları dosyanın başında): seçilen yol `CFG.n.gy.S`de yazı olarak durur (plan yönünde geçilecek yerler ve kontrol noktaları;
  planda `yol`). Bacakların ara yerleri taslaktan, güzergahın o anki noktalarına göre her telefonda aynı biçimde çıkar (`scBicim`): çıkış bulunulan yere
  alınınca, durak eklenince, silinince ya da taşınınca seçilen yol değişmez; yolda giderken de, komutanın telefonundan da (140: yürürlükteki biçim
  noktalar değişmeden önce okunur, `scTaslak`). Taslağı bilmeyen v255-v266 için aynı yerler `gy.Y`ye de yazılır (`scYaz`; noktaları değiştiren her
  kayıtta). Çizgi satıra yazılmaz.
  - Taslak yol seçilirken arkada kurulur (`scKur`): bacaklar öbür telefonların isteyeceği gibi istenir, çizgi seçilen yoldan ayrı gidiyorsa oraya yer
    konur. Dönüş ayrıca denenir (tek yönlü bağlantı yoluna düşen yer dönüşü 10-13 km dolaştırıyordu): yalnız gidişte ya da yalnız dönüşte geçilen yer
    olabilir.
  - Seçilen yolun kenarında değil yanındaki durağa en yakın çıkıştan girilir: çevresindeki yerler (yol boyunca 8 km, uzak durakta uzaklığının üç katı)
    atlanır (`scDagit` `pay`). Kavşaktan sonraki yere uğrayacağım diye yol 20-50 km dolaşıyordu. Aynı durağa iki kez uğranabilir.
  - Nokta gidilen yola alındıysa (`gy.P`) ya da araç bu intikalde başka yoldan gidiyorsa (`syYon`) biçim gidilen yolunkidir (`gy.Y`).
- **Yolda** (393): seçilen yol küçük sapmada (yemek, çevre yolu) bırakılmaz: kalan yol oraya döner (`scDonus`), dönmek 5 km'den çok uzatıyorsa ya da araç
  en hızlı yola gerçekten çıktıysa güzergah o yol olur; eski yola dönen araçta seçilen yol geri gelir (`syAsilYer`). Yol bilerek seçildiği için planın
  yolunda kalmak için ayrıca kanıt aranmaz (`syPlanci`), yeniden hesaplanan her seferde de böyledir.
- **Sonraki intikal**: küçük sapma noktaları kaydırdıysa "Yola çık"ta ve sıfırlamada yerlerine döner, seçilen yol yeniden geçerlidir (`scGeriKoy`; yön
  değişince değil: biten intikalin raporu gidilen noktaları ister). Kaydedilen plan ve dönüş de asıl noktalarladır (`scAsil`); planın kopyası iki hâliyle
  aranır (410 `plEsler`), yoksa güzergah silinince kopyası kalıyordu. Gidilen yol seçilenin yarısından çoğuna uğramadıysa seçilen yol bırakılmıştır
  (`gy.B`: 1, `scBirakti`): sonraki intikaller noktaların arasındaki en hızlı yoldan gider.
- Dönüş planı (`plTers`) taslağı ters çevirir (`scTers`). Plandan başlatılan intikal de o yoldan gider.
- Sınama: `node sinama/surus.mjs` (tarayıcısız, ≈1 dk: konvoy yolu baştan sona gider, komutan ve katılan araç birlikte; 393 ya da 394 değişince ilk bu
  koşulur, kaldığı yer çizilen yolun boyu ve enlemiyle yazar), `secilen-yol.mjs` (`sec, hava, donus, nokta, plan, eski, sapma, kal, konum, uyku, haritadan,
  geri, dar, yolsuz, gercek`; `gercek` telefondaki gerçek yol ağıyla), `konvoy.mjs hizli`.

## Gidilen yol (v254)

Kullanıcı kuralı: çıkış saati ve YKN geçişleri kendiliğinden yazılır; araç planlanandan başka yoldan giderse güzergah o yol olur, YKN'ler o
yola gelir, kalan yol arabanınkiyle aynı çıkar, iki yolun farkı rapora ve nota yazılır. Bunun için düğme, soru, ayar eklenmez ("Noktayı
yola taşı" düğmesi kalktı). Kod `js/393`, ayrıntısı dosyanın başında.

- **Saatler izden okunur** (`syIz`: `TR.l`): hareket = çıkışın 150 m çevresinden çıkılan an ("Yola çık"a çıkışta
  basıldıysa ondan sonraki ilk ayrılış: önceki yakıt turu sayılmaz), geçiş = noktanın hizasından geçilen an, varış = varışın ya da park edilen
  yerin 300 m içine girilen an. Hareket için planlanan yolda olmak gerekmez. Ara 3 dakikadan uzunsa ya da araç o yolu o sürede gidemezse saat
  tahminidir (`yk`, 390 `arasiKesin`); ize 5 dakikada bir ve takip kapanmadan önce yeniden bakılır (`sySaatler`). Dururken
  iz yazılmaz: uzun süren kısa parça oranlanmaz, duruş parçanın başındadır (`syGecisSaati`). Kesin yazılmış geçiş saati de, iz o an noktadan
  3 km'den uzakta olunduğunu gösteriyorsa düzeltilir (v255, `syYanlisSaat`): v253'e dek geçişler, başka yoldan gidilirken de planlanan
  çizgideki ilerlemeden yazılıyordu (590 km'lik benzetimde 39 dk yanlış). **Elle yazılan saat değişmez** (olayda `el: 1`; "Geçildi" düğmesi de
  yazar; v254'ten önce elle yazılan saat tam dakikadır).
- **"Yola çık"a geç basıldıysa** (v260; araç çıkıştan ayrılmıştı) hareket, basılan değil çıkıştan ayrılınan andır: iz uzanıyorsa ondan (`syGiderken`), yoksa
  telefonun yol kaydından okunur (285 `ykAyrildi`, 393 `syKayittanKalkis`: uygulama açıkken takip başlamadan da tutulur). Telefon o sırada kilitliydiyse
  saat kestirilir. Başka telefonun yazdığı hareket saati değişmez: takibi öncü araç aldıysa onun kendi kaydı daha erken ayrılmıştır. Sınama:
  `arka-plan.mjs gecbas, oncu`.
- **Konumsuz geçen iki dakikadan uzun aranın** yol köşeleri ize yazılmaz (100 `izYaz`): hepsi kilidin açıldığı anın saatini alıyordu; çizgide arayı
  `izDolu` doldurur.
- **Telefon açılınca** (10 dakikadan uzun kilitliydi; `syBosluk`): gidilen yola hemen bakılır, arası yol ağından tamamlanır, güzergah o yola uyarlanır;
  geçişler ve varış ondan sonra yazılır (`syIzBekle`, `syDonusBak`; en çok 1 dk). İlk konum kaba ya da yanlış olabilir: karar, kesin bir konum gelene
  dek ertelenir. Kilitliyken otoyola girilip dönüldüyse ya da uygulama ancak park edilince açıldıysa hangi yoldan gidildiği bilinmez: noktalar
  yerinde kalır, yol farkı yazılmaz.
- **Yanlış konum**: telefon açılınca gelen ilk konum bazen onlarca km ötededir (eski yer, Wi-Fi'den bulunan yer). İzden atılır (`syAyikla`:
  birinden öbürüne araçla gidilebilen konumların en uzun dizisi kalır); güzergah da konumsuz geçen bir dakikadan sonra 300 m yol alınmadan
  değiştirilmez (`syTutarli`). Yoksa çizgi o yere gidip dönüyor, kalan yol onlarca km şaşıyordu. Bu ilk konum kaba (25 m'den kötü) ve bilinen
  yerden uzaksa, kesin bir konum gelene dek en çok 12 sn hiç kullanılmaz (v260, 280 `fixIyiMi` `son`): çıkışta duran araca "hareket edildi" yazılıp
  bildirim gidiyor, yolda duran araçta sıradaki nokta geçilmiş sayılıyordu. "Vardı, sonra başka yere gitti" kararı da (`syGecmisVaris`) ancak
  konum güvenilir olunca verilir. Sınama: `gidilen-yol.mjs yanlis-ilk, kilitli-varis`.
- **Mola** uygulama molada kapanıp açılsa da araç kalkınca biter (450 `akilliMola`). v253'e dek bitmiyordu: ilerleme duruyor, sonraki geçişler
  ve varış yazılmıyordu.
- **Uyarlama** (`syBak` → `syUyarla` → `syUygula`): çizgiden 400 m'den uzakta 2 km ve 1 dk gidilince; güzergaha geri dönülüyorsa (yakıt,
  tesis) 10 km'ye dek beklenir. Yeni çizgi = gidilen yol + buradan varışa doğrudan yol. Kalan yol yalnız iki durumda planınkidir: araç
  noktaların asıl yerlerinden geçen yola dönmüşse (`syAsilYer`) ya da en kısa yol dururken planın yolunu seçen araç çevre yoluna saptıysa
  (`syPlanci`). "Plan yolu uzunsa bilerek seçilmiştir" kuralı denendi, yanlış çıktı: ilçe merkezleri otoyolun 10-15 km yanındadır, güzergah
  geri çevriliyordu. Yola çıkarken yol gerçekten seçildiyse (`gy.S`, v267) kural başkadır: yukarıda. Durak sayılan nokta yalnız uzun çıkmaz sapağın
  ucu, başladığı yere dönen güzergahın uzak durağı ya da planlanan gecenin yeridir (`sySart`; v260: otoyola sapınca gece kalınacak ilçe otoyolun üstüne taşınıyor, kalan yol ve varış o ilçeye girmeden hesaplanıyordu).
- **Başka telefonun değişikliği ezilmez**: uyarlamadan önce güzergahın sunucudaki son hâline bakılır (`syGuncel`); çekim yokken yapılan
  uyarlama `GZ.oto` ile işaretlenir (150; dayandığı sürüm), sunucuda ondan yeni kayıt varsa o alınır ve uyarlama onun üstüne yinelenir.
- **Noktalar**: sayısı, sırası, uçları ve molaları değişmez; her ara nokta ASIL yerine en yakın yere konur (`syYerlestir`), 300 m içindeyse
  asıl yerine ve adına döner, 10 km'den uzağa gelirse oradaki ilçenin adını alır. Asıl yerler kayıtta durur; sonraki intikalde eski yoldan
  gidilirse noktalar oraya döner.
- **Kayıtlar**: `CFG.n.gy = { P: '<tek yazı: yeni yer → asıl yer, ad, açıklama, yön>', G|D: { m, y, t, k, h } }` (planlanan ve yeni yol, m;
  ayrılış anı; `k` = nota ve rapora yazılır: 10 km plan dışı, ya da 5 km plan dışı ve 5 km fark; `h` = konvoya haber gitti: gidene dek aynı
  kimlikle yeniden denenir, varışa 5 km kala vazgeçilir); seçilen yolunkiler (`S`, `B`) yukarıda. `P` nesne değil yazıdır: notun birleştirmesi
  (340) eski ve yeni yerleri karıştırmasın; 20.000 harften uzun yazıyı öbür telefonlar almaz. Eski sürümler `gy`ye bakmaz, noktaları olağan
  güzergah değişikliği gibi alır. Yolun çizgisi sunucuya gitmez (satır sınırı 60.000 harf): izleyen telefon bacakları kendisi hesaplar
  (yeni noktada `bearings`, `syYonu`). Yürüten telefonda çizgi `it_gyB`dedir.
- **Yolun biçimi** (v255, `gy.Y`): noktalar seyrekse (iki noktalı hızlı konvoy) izleyen telefonun hesapladığı yol aracın gittiği yol olmayabilir;
  çizgi başka yoldan geçiyor, arkadaki araçlara boşuna "rota dışı" deniyordu. Yürüten telefon, öbür telefonların çizeceği yolu kendi
  çizgisiyle karşılaştırır (`syBicimBul`; güzergah her değiştiğinde bir kez, en çok 4 istek) ve ayrı giden bölümlere, bir de 50 km'den uzun
  aralara, geçirilecek yer yazar: `Y: '{"<bacağın uçları>": [[enlem, boylam, yön], …]}'`. Bacak o yerlerden istenir (050 `bacakGetir`; önbellek
  anahtarı `bacakYolAnah`). Yeni intikalde ve dönüşte silinir, seçilen yolunki (v267) o yön için yeniden yazılır (`syBicimSil`, 394 `scYaz`).
- **Rota dışı uyarısı** (530) uyarlama olabilecekken bekler; yol alınamazsa eskisi gibi gider. Konvoydaki öbür araçların uyarısı değişmedi.
- "Geride kaldı" kalktı: planlanan yolun metresi ile başka yoldaki aracın metresini karşılaştırıyordu, öndeki noktayı geride gösteriyordu.
- Sınama: `gidilen-yol.mjs` (uydurma yol ağı; `guvenli` bölümü telefondaki gerçek yol ağıyla, `konak` planlanan gece), `surus.mjs`. Gerçek yol servisine istek
  gitmez.
- Ekransız düzenek (v267, `sinama/sanal/`): uygulamanın bütün betiği `node:vm` içinde, sahte sunucu ve ortak saatle birden çok telefonda çalışır; bir saatlik
  sürüş bir iki saniye sürer. Güzergah, ilerleme, kayıt ve yayınla ilgili yeni bir hata önce burada gösterilir (`t.e('<js>')` içerideki her değeri okur);
  görünüş ve düğmeler `akis/` altındaki gerçek tarayıcıyladır. `KAYNAK=<eski kaynak/js>` ile yeni denemenin eski kodda kaldığı görülür.

## Yolda yönlendirme (v261, yol tarifi v262)

Kullanıcının isteği: "yola nereden çıkacağız, güzergahı nereden takip edeceğiz, yönlendirme yok, maps gibi". İntikali yürüten telefonda ve konvoya
araç olarak katılmış telefonlarda sıradaki dönüş kendiliğinden gösterilir ve söylenir; düğme, ayar yoktur. Katılan araçta öndeki konvoya değil kendi
yerine göredir (`ygBen`), yoldan ayrılınca kalkar; yalnız izleyen telefonda tarif yoktur. "Yol tarifi" (`js/510`) başka bir yere gitmek içindir, bu
güzergahın kendi tarifidir; ikisi aynı işlevlerle yazar ve söyler. Kod `js/512`, kuralları dosyanın başında.

- **Görünüş**: sürüş bandının üst satırı (`#ybYon`: ok, uzaklık, "Sağa dönün", yolun adı ve tabeladaki yer; hemen ardından gelen dönüş "Sonra ↰");
  altında sıradaki nokta tek satır. Haritada dönüşün üstünde beyaz ok (`ygOkCiz`), yaklaşınca harita kavşağı gösterecek kadar yaklaşır
  (`ygYakinlik`). Şarj ekranında da ok ve uzaklık yazar; dönüşe yarım dakika kala o ekran haritayı örtmez (`ygYakin`).
- **Dönüşler** yol tarifinin yanıtından okunur (`ygOku`: servisin ya da telefondaki yol ağının, 515, adımları) ve bacağın çizgisiyle birlikte `it_rbM`de
  durur (anahtar `bacakYolAnah`); gidilen yola uyarlanan güzergahınki `it_gyB`de `M`dir. Çizgi araç başka yola girince yeniden kurulduğu için
  metreyle değil yerleri ve yönleriyle tutulur, eldeki çizgiye oturtulur (`ygYerlestir`); çizgi oradan o yöne gitmiyorsa o dönüş söylenmez.
- **Bilinmeyen söylenmez**: dönüşleri bilinmeyen bölümün ardındaki dönüş "sıradaki" diye yazılmaz (`ygBilinir`); molada, varışta, izlerken, yol yeniden
  hesaplanırken satır kalkar ("Mola ver"e giderken basıldıysa araç durana dek sürer). Araç çizgiden 45 m'den fazla ayrılınca (`ygSapma`) buradan varışa
  istenen yolun (`KC`) dönüşlerine geçilir. Güzergahın yolunda ters yöne giden katılmış araca tarif verilmez (`ygTers`). Başka bir yere "Yol tarifi"
  yürürken intikalin oku, sözü ve yaklaşması yoktur.
- **Bitiş**: varış saati bitişe 300 m kala yazılır, tarif bitişin dibine dek sürer (`ygSonu`); "Varış noktasına ulaştınız" orada, bir kez söylenir.
- **Kontrol noktası dönüşü bozmaz**: nokta kavşaktaysa oradaki dönüş söylenir, kavşağın az ötesindeyse gidip dönme değil tek dönüş yazılır (`ygUcGeri`;
  orada durulacaksa, mola ya da gece, olduğu gibi kalır). Bölünmüş yolun karşı yakasına düşen nokta için servis kavşağa dek gidip dönen yol veriyordu:
  bacak kendi ucundan iki kez geçiyorsa gidiş yönüyle yeniden istenir (050 `yakaDuzelt`; sonucu `it_yaka`da). Telefondaki ağ iki yakaya da baktığı için
  güvenli modda gerekmez.
- **Ses** (`ygSes`): hızlı yolda 2 km ve 800 m, kent dışında 1 km ve 400 m, kentte 250 m kala, bir de dönüşün dibinde; dönüş başına birer kez. Uzun düz
  yolda "D400 üzerinde 45 kilometre devam edin". Yola nereden çıkılacağı araç daha yerindeyken söylenir; bir dakikadan sonra kalkarsa yolun başında bir
  kez daha. Dönüş yakınken ya da az önce tarif söylendiyse öbür uyarılar bekler (160 `sesKontrol`). Araç hızlanınca uyarının yeri öne gelir: yolun adı
  20 saniye içinde yinelenmez (v262). Tabela varsa numaralı yolun adı okunmaz ("D330, Yeşilova ve Fethiye yönü"); ekranda ikisi de yazar (`ygYolu`).
- **"Yol tarifi"** (v262; önceden kendi kaba tarifi vardı, harita dönmüyor, radar söylenmiyordu): dönüş listesi `ytListe`, sıradaki dönüş `ygSec`, satır
  `ygYaz`, söz `ygSes(g, D)` (`D`: söylenenlerin kaydı; intikalde `YG`, yol tarifinde `YT.ses`). `YT.nav` sürerken sıradaki dönüş (`YG.g`) onunkidir.
  İntikal sürerken yürüyen yol tarifinin bandının altında intikalin sıradaki noktası durur; hazırlanırken sürüş bandı çizilmez (31, v269: kesik görünüyordu).
  Sürüş kamerası da ortaktır: intikal yokken 040 `navKim` yol tarifinin aracını (`YT.kim`) izler. Güzergah satırının yerinde `#ytSur` durur (kalan
  süre, yol, varış ve "Bitir"; v264: harita çubuğu ve dört iş yerinde kalır), yaklaşan radar çubuğun üstünde `#ytYol`dadır. Yoldan çıkınca buradan, gidiş
  yönüyle yeniden hesaplanır; o sırada eski dönüş yazılmaz, söylenmez. Yoldan uzak varışa eklenen düz çizgi (515 `bag`) kalan yola katılmaz.
- **Durak, benzinlik, varış** (v264, 510 `ytNavGun`): bunlar yolun 50-150 m içindedir; v263'e dek oraya giren araca "Rotadan çıktınız" deniyor, yeni yol
  geçilmiş durağa geri götürüyordu (gerçek yol ağında 60 örneğin 50'sinde).
  - Başlangıca, durağa ve varışa 300 m kala yoldan çıkmış sayılmanın sınırı genişler (en az 120 m), başka yerde 45 m'dir; yola yeniden oturan araçta
    ileri geri oynayan konum yeni hesap başlatmaz (`donuyor`).
  - Durağa varılınca bir kez "1. durağa ulaştınız" denir; araç orada durdukça susulur, sıradaki dönüş yazılmaz (`YT.durak`, `bekler`). Kalkınca
    "Yola çıkınca sola dönün. D999, …" denir (512'de yoldan içerideki duraktan çıkışın türü `b`dir).
  - Yeniden hesaplanan yola gidilmiş durak konmaz (`ytGecilenAt`). Giderken yalnız başlangıç yenilenir. Yenisi başlatılan hesabın yanıtı kullanılmaz
    (`ytHesapla` `null` döner).
  - Ekran kilidi "Yol tarifi" sürdükçe tazelenir (`ytUyanik`): telefon yolda kararmaz.
- **"Yol tarifi" kaldığı yerden sürer** (v269, `js/511`): iPhone arkada duran uygulamayı kapatıyor, dönünce yol tarifi yitiyor, varış yeniden
  aranıyordu.
  - Yönlendirme başlayınca ya da yeni yola geçince yolun tamamı `it_yt`ye (`ytSakla`; 300 km ≈ 60 KB), giderken yalnız yer, kalan süre ve varılan duraklar
    `it_ytSon`a (`ytYerSakla`: yarım dakikada bir; durakta ve uygulama arkaya giderken hemen) yazılır. Bitirilince, varınca ve hızlı konvoyla
    yola çıkınca ikisi de silinir (`ytUnut`).
  - Açılışta (`ytSurdur`) aynı yol, yeniden hesaplanmadan, internetsiz sürer; söylenmiş sözler ve varılmış durak yinelenmez. Sürdürülmez: kalan sürenin
    bir buçuk katı ve yarım saat geçtiyse; kalan süre dolmuş ve telefon varışa 500 m'den yakınsa. Açık pencerenin, menünün, haritayı kullanan işin
    üstüne açılmaz, kapanması beklenir. Kayda yeni alan eklenirse eski kayıt okunmaya devam eder (`v: 1`).
  - Yeniden açılan iPhone uygulaması ilk dokunuşa dek ses veremez: `surerYaz` (164) "… sürüyor · ses için ekrana dokunun" yazar, ilk dokunuşta ses açılır ve
    sıradaki dönüş bir kez okunur. Süren intikal ve yol tarifi bunu ortak kullanır.
  - Telefonun yeni konumu gelene dek dönüş yazılmaz, söylenmez: saklanan yer (540 `fixGeri`) kapanmadan öncekidir, uygulama kapalıyken geçilen dönüş "sağa
    dönün" diye okunuyordu.
- **Seçilen yol durakla da kalır** (v270, `js/513`): eski yolu seçen sürücü 12 km ileriye durak ekleyince yolun gerisi otoyola dönüyor, durak çıkınca da
  otoyol seçili kalıyordu. Seçim (`YT.tut`) hızlı konvoydaki gibi yerlerle anlatılır (394 `scHazirla`): yeni hesap o yerlerden geçirilerek istenir
  (`ytTutYol`), arada geçilen yerler durak sayılmaz (`ytTutBirlestir`). Durak, sapma, tesise giriş ve kapanıp açılma seçimi bozmaz (`it_yt` `tu`).
  - Bilerek başka yola geçen araç zorlanmaz: yalnız ilk bacak serbest kalır, ilk kavşaktan seçilen yola dönülür; o da geçilirse yeni yoldan gidilir.
    Yol, geçilecek yer geride kaldı diye geri döndürülmez (`ytTutGeri`). Varış değişince seçim biter.
  - Durağa girmek bilerek başka yola geçmek sayılmaz (`ytTutDurak`): köydeki lokantadan başka sokakla çıkan araca otoyol öneriliyordu.
  - Durak seçilen yolun dışındaysa (otoyol seçili, durak eski yolda) yol, çıkışı geçip geri dönmesin diye durağın iki yanında sırayla 0, 10, 25 km
    serbest bırakılır (`YTT.ek`); beklenen boydan (`ytTutBoy`) uzun olmayan ilk yol alınır: 112 yerine 161 km çıkıyordu.
  - Hızlı konvoyda kendiliğinden seçili duran yol da durak eklenince kalır (`ytDurakEkle`): duraklı yolda servis yalnız kendi en çabuğunu verir. Duraklıyken
    sesle istenen yol listede yoksa aranır (`ytTutBul`).
  - Giderken eklenen durağın yolu bulunamazsa durak eklenmez, eski yol sürer (`ytDurakHesap`); "eklendi" ancak yol bulununca yazılır.
- **Yol tarifi ekrandayken yüklü güzergah çizilmez** (v270, 370 `rotaKatmanUygula`): iki mavi çizgi karışıyordu. Süren ya da izlenen intikalinki kalır.
- **Konvoydaki aracın sürücüsü** de bu ekranla gider: hız göstergesi kendi hızıdır (370 `hudYaz`; önceden öndeki konvoyunkiydi), kartı, ayrıntılar
  kapalıyken yalnız sorunu yazar (izin yok, konum gitmiyor: `.arcKart .katilan`, 480). Bilgi notunun haber bandı (`#banner`) giderken 20
  saniyede kalkar (060 `bantSay`), dururken 2 dakikada; dururken açılıp araç yola koyulduysa da 20 saniye sayılır (v262).
- **Konvoyu izlerken yola çıkan komutan** (v264): izleme sürerken "Yol tarifi" yürütüyorsa hız göstergesi, hız sınırı ve radar uyarısı konvoyun değil bu
  telefonundur (370 `hudYaz`, 110 `isrArac`); kamera kendi aracını izler, izlenen konvoyun aracı haritada yürümeye devam eder (v269, `navBusta`: 040, 130,
  390; önceden yol tarifi başlayınca donuyordu).
- iPhone kilitliyken uygulama çalışmaz: sesli tarif yalnız ekran açıkken vardır (şarj ekranı dahil).
- Sınama: `yonlendirme.mjs` (`gidis, donus, kacan, saklanan, mola, tarif, kalkis, tarifkacan, baska, izleyen, arac, sarj, ekran, guvenli, servissiz, yaka, birim`; `guvenli`
  telefondaki gerçek yol ağıyla, `servissiz` normal modda susan yol servisiyle, `tarif` ve `tarifkacan` "Yol tarifi" ekranıyla). Kurallar tarayıcısız da
  sınanır: `node sinama/yol-tarifi.mjs` (≈2 sn; uydurma yol ağında durak, benzinlik, varış, yanlış dönüş, geri dönüş, saklanıp geri okunan yol; `--dok`
  söylenenleri sırayla basar). Kapanan uygulama `yerler.mjs yoltarifi` ve `surus.mjs` `tarif`, seçilen yol `yoltut`, `yolkal` bölümlerindedir. 510, 512 ya da 513'te tarifin kullandığı
  yeni işlev oradaki `LISTE`ye de yazılır.

## Işık, kamera, karakol ve yolda bildirilenler (v253, türler v261)

`js/110`: haritada Google Maps / Yandex gibi kendiliğinden görünür; düğme, ayar ve yenileme satırı yoktur (kullanıcı koşul istemiyor).
Önceden yalnız planlanan yolun kenarındakiler sunucudan istenirdi: güvenli modda, internetsizken ve başka yoldan gidince hiçbiri yoktu.

- **Kameranın türü** (v261; kullanıcı: "radar mı HGS mi ne olduğunu detaylandır, sesleri de ona göre ekle"): `ISR_KAM` sırası listedeki numaradır:
  radar, hız koridorunun başı ve sonu, ortalama hız, kırmızı ışık, gezici radar, HGS geçişi, gişe. Haritadaki yazı, kart, panel çipi ve ses hep türün
  kendi adını söyler. Koridorda (`isrKoridor`) ortalama hız yazar, sınırı aşınca söylenir; koridorun sonu ayrıca söylenmez. Koridorda duran araçta süre işler. Sınır bu telefonun araç
  sınıfına göredir (`isrSinir`; dosyanın `s` listesi).
- **Yalnız yolumdakiler** (v261): intikal kendi yolunda yürürken yalnız o yolun kameraları, ışıkları ve gişeleri çizilir. Yol `isrYol`dan gelir: yürüyen yol
  tarifininki, yoksa intikalin güzergahı (v262); yazı panelde `#yolBilgi`, yol tarifinde `#ytYol`dur. Koridorun içindeki radarda koridorun sınırı daha
  düşükse o yazılır ve söylenir (`isrSinirOnde`).
- **Liste** `harita-tr/isaret-2612b.json.gz` (≈64 KB, bütün Türkiye): `{v, k: {'<⌊enlem·10⌋>_<⌊boylam·10⌋>': [ışık [e, b, …], kamera [e, b, tür, sınır,
  yön, ad, yol, …], karakol [e, b, ad, …]]}, a: adlar, s: sınıf sınırları, h: koridorlar [baş e, b, son e, b, boy]}`; e, b bölgenin köşesinden
  0,00001°. Sınır 0 = bilinmiyor, eksi = `s` sırası; yön: çektiği aracın gidiş yönü, −1 bilinmiyor, 360'ın katı eklenmişse o kadar metrelik dar pay
  (yanında aynı yöne giden başka yol var). Kaynak OpenStreetMap: 698 radar, 30 koridor, 9 ortalama hız, 8 kırmızı ışık, 4 gezici, 68 HGS, 363 gişe.
  Açık veride radarlar eksiktir; anlık polis kontrolünün açık kaynağı yoktur, konvoydakiler "Yolda bildir" ile yazar. Kullanım hakkı belirsiz radar
  listeleri konmaz. Hizmet işçisi dosyayı hep saklar ve adresteki `?…`ı atar: **liste yenilenirse dosyanın adı da değişir** ve eskisi silinir.
- **Sunucuya ışık ve kamera için istek gitmez**; konum hiçbir yere yazılmaz. (Sunucudaki `osm` işlevinin bu türleri eski sürümler içindir.)
- **Yolda bildirilenler** konvoy mesajlarından okunur (`isrBildOku`; `ISR_BILD`: tür → görünme süresi, simge, ton, ad, söz) ve süresi
  dolunca kalkar. Yeni tür `js/270` `BD_TUR`a eklenince buraya da yazılır.
- **Uyarı** (`isrUyar`): güzergahtayken güzergah boyunca, başka yolda önümüzdeki yol (026 `yolOnu`) boyunca; karşı yakadaki, yan yoldaki ve
  geçilen radar söylenmez, aynı radar bir kez söylenir. Uyarı hep bu telefonun kendi yerine göredir (v264, `isrArac`): intikali yürüten (390), konvoya
  katılan araç (480), yol tarifi (510) ve haritanın GPS'i (280) çağırır; katılan araçta ve konvoyu izleyip yola çıkan komutanda öndeki konvoyun yolu
  esas alınıyor, kendi önündeki radar söylenmiyordu. Söz yaklaşırken önceden üretilir (`sesHazirla`).
- **Hangi yakanın radarı** (v259, `isrBuYaka`): radar gidiş yönünün en çok 12 m solunda ya da 30 m sağındaysa bizimdir. 722 radarda ölçülen
  uzaklık: kendi yolu %50/75/90/95 = 1,5/4,3/7,1/9,3 m; bölünmüş yolun karşı yakası %10/25/50/75/90 = 10,4/13/16,4/21,5/26,9 m.
- Listenin 0,1°'lik bölgeleri yolun tam sınırından geçebilir: güzergahın her noktası için 0,002° çevresindeki bölgelere de bakılır (`isrGuzergah`).
- Sesli yardımcı "ileride radar var mı", "kaza var mı", "yol kapalı mı" sorusunu bu listeden yanıtlar (770 `AS_YOLDA`, `asYolCevap`); önceden hava
  durumunu okuyordu.
- Yakınlaştırmaya göre çizilir (radar 9, karakol 11,5, ışık 13,5; güzergahtakiler daha erken): harita ağırlaşmaz.
- Sınama: `isaret.mjs`; `telefonAc` `isaret` seçeneği (varsayılan boş liste; `{isik, radar, karakol}` sahte; `'gercek'` uygulamanın dosyası).

## Konvoyun mola yeri (v270)

Yürüten ya da komutan ilerideki bir yeri konvoyun mola yeri diye bildirir; bütün telefonlarda aynı anda haritada iğnesi, sürüş bandında uzaklığı ve varış
saati, nokta listesinde satırı çıkar, yaklaşınca okunur. Önceden "ileride Opet'te duracağız" ancak mesajla yazılıyor, herkes yeri kendi arıyordu. Kod `js/455`.

- **Taşıyan konvoy mesajıdır**, sunucuda ya da güzergah satırında yeri yoktur: `☕ MOLA YERİ: <ad> – <bildiren> · saat 14.05[ · dönüş yolunda] · konum
  39.12345, 33.12345`; kaldırılınca `☕ MOLA YERİ KALDIRILDI: …`. Bu biçim sözleşmedir: eski sürümler mesajı "Haritada göster" düğmesiyle gösterir. Bir
  tane geçerlidir: yazıldığı saate göre en yenisi (`m.yz || m.t`). Bildirim yalnız "Mola yeri" der, yer adı kilit ekranına yazılmaz (`sw.js`).
- **Nereden bildirilir**: "Mola ver" penceresinde "İleride mola verelim" (`myAdaylar`: sıradaki en çok üç tesis, istasyon, lokanta), haritadaki ya da
  listedeki yerin kartında "Konvoya mola yeri bildir" (`#pdMolaYer`), sesle (776). Ayar, yeni ekran yoktur. Yol üstünde olmayan yer (3 km, `MY_YAN`)
  mola yeri olmaz. Yetkisi olan: intikali yürüten, komutan, güzergahı değiştirebilen (`myYetki`). İki saat molasız gidilince çıkan öneri (770
  `onerHesap`) önde tesis varsa bu pencereden seçtirir; mola yeri bildirilmişse çıkmaz.
- Yeri belli mesajın (mola yeri, konum, yolda bildirim) koordinatı önizlemede, araçtaki komutan mesajı kutusunda ve sesli okumada yazmaz, okunmaz (486
  `konumMesajKisa`); yalnız konuşmada durur. Konuşmada (615) ve kutuda (618 `#msjYerB`) "Haritada göster" çıkar; kutudaki "Anlaşıldı" yanıtı göndermez.
- **Ne zaman kalkar** (`myYer`): elle, konvoy orayı geçince, orada mola bitince, varınca, dönüşe geçince, başka güzergah kurulunca, 18 saat sonra. Orada durunca `akilliMola`
  15 değil 2 dakikada mola sayar (450). Mola kaydı yine molanın kendisinden yazılır: bildirilen yer rapora girmez.
  Kaldırma yalnız kendi yerini kaldırır: çekimsiz yazılıp geç ulaşan "kaldırıldı", sonradan bildirilen yeni yeri kaldırmaz.
- Araç katılan telefonda uzaklık o aracın kendi yerindendir (`myOnce`). Dar bantta markalı uzun adın kısası yazar (`kisa`).
- Sınama: `yerler.mjs molayeri` (dokunarak, iki telefon), `surus.mjs --bolum=molayeri,molakalkar,ugra,ugrahayir` (tarayıcısız).

## Kimse geride kalmasın (v271)

Konvoydan kopan araç kendiliğinden haber verilir: yürütene sesle ve şeritte ("000 333 durdu, 4,2 km arkanızda"), izleyen komutana şeritte, uygulaması
kapalı olana telefon bildirimiyle (yürüten gönderir, `bildirimGonder`; yer yazmaz), kopan aracın kendi telefonuna sesle ve şeritte ("Konvoydan 2,1 km
geride kaldınız"); yetişince o da söylenir. Önceden uzaklık yalnız listede yazıyordu, bakan olmazsa geride kalan fark edilmiyordu. Kod `js/632`; şerit
ve liste 630'undur (`#kdUy`, "Geride kaldı" etiketi). Ayarı yoktur.

- **Konvoy bir zincirdir** (`gkAralar`): ana araçtan geriye, önündekiyle arası 2 km'yi geçmeyen araçlar. Yirmi araçlık konvoyun kuyruğu 5 km geride olsa
  da geride kalmış değildir. Haber, konvoyla birlikteyken (arası 1 km'nin altına inmiş ya da kalkarken çıkışta) arası 2 km açılan ve kapanmayan araç için
  verilir: giden arka arkaya iki okumada uzaksa, duran 75 saniye dolunca (kırmızı ışık değil). Yolda duranın arası, durduğundan beri ana aracın aldığı
  yoldan kısa sayılmaz (`gkDurali`): önünden geçenler haberi geciktirmesin. Moladan ve çıkıştan sırayla kalkılır: orada yalnız öndekine bakılır.
- **Her aracın konvoyda bir yeri vardır** (`gkAralar`, `b.z`, `b.q`): telefonu olan araçlar 1–2 km aralıkla gidiyorsa ortadaki arızalanınca arkasındakiler
  ana araca 2 km'den uzak kalır, "3 araç geride kaldı" deniyordu. Yer, ana araca uzaklık bir dakika oynamayınca oturur; konvoydan kopukken ya da önünde
  kopmuş araç varken büyümez (saatte 10 km yavaş giden araçla ardındakiler 6 km geride kalıyor, söylenmiyordu). Araç, eskiden de önünde olup daha giden
  en yakın araçtan ölçülür; eksilenlerin payının iki katı (yol açılınca aralıklar büyür) ve kendi aralığının 1 km'yi geçeni çıkarılır. Yerinden gerileyen
  araç kimsenin önündeki sayılmaz: onu geçenlerin yeri bozulmasın. Giden bir araca 1 km'den çok yaklaşıp kalınca (mola, yerleşim) yeri artık orasıdır.
  Önünde giden araç da açılmışsa: kendisi de gerilediyse grup ayrılmıştır (yavaş aracın ardında sıkıştılar), hepsi söylenir; yerindeyse onu geçiyordur.
  Konvoydan yavaş giden araç yetişmiş sayılmaz (`gkYavas`). Bu kural değişince `geride…` bölümlerinden başka, araç aralığı 0,8–1,8 km olan konvoyda ortadaki
  arızalanıp, yavaşlayıp, susup, rotadan çıkıp ardından konvoy hızlanır, sıklaşır, mola verir, 3 km geri gidip yeniden döner, takip el
  değiştirirken de denenir.
- **Haber bir kezdir**, birden çok araç tek cümlededir ("2 araç çıkışta kaldı, en gerideki 2,4 km arkanızda"); geride kaldıktan sonra yolda duran bir kez
  daha söylenir. Bilinmeyen bir titremede bile bir araç yirmi dakikada üçten çok haber olmaz (`gkCok`). Baştan ayrı giden, rota dışına çıkan (530) ve
  susan (630) araç geride kalmış sayılmaz.
- **Haberler Harekât Merkezi'nin olay akışında da durur (v279):** `kdUyar` ve `gkYetisti` her haberi `KD.ol`a yazar (630 `kdOlay`; `it_kdOl`, son 30), akış
  bu intikalin hareketinden sonrakileri gösterir. Şeritteki söz kişiye göreyse ("… arkanızda") dördüncü değişkenle herkese söylenen biçimi verilir.
- **Öbür araçların varış saati ana konvoyla aynı hesaptandır (630 `kdSure`, v279):** yolun kendi hızlarından, ana konvoyun sıradaki noktasına yazılan süreyle
  aynı oranda. O anki hızdan hesaplanınca 3 km arkadaki araç öndekinden yirmi dakika önce varacak yazılıyordu. Sıradaki nokta da aynı kuraldandır.
- **Kayıtlar** `it_kdUy`de, adı `<plaka, yoksa hesap kodu>:<harf>`: `y` konvoyla birlikte görüldü, `g` geride kaldığı, `d` sonradan durduğu, `k` konum
  gelmediği (630; aynı suskunlukta bir kez: takip el değiştirince ana aracın satırı da değişir) söylendi, `v`
  vardı, `a` plakasındaki araçta değil. Yürütenin aracı `ana<yürütenin kodu>:g`, `*:y` bu telefon kalkışı gördü. Hareketten önceki kayıt geçersizdir.
- **Araçların arası aynı an için ölçülür** (`gkAyni`): satır 12–40 sn geç gelir, 90 km/sa'de 1 km eder; hemen arkadaki araç "0,9 km geride" yazıyordu. Ana
  aracın yeri saatiyle tutulur (`GK.ana`), aracın yeri kendi anındaki yerle karşılaştırılır. Konumun anı satırda `kt`dir (480; yazmayan eski sürüm de
  okunur): tünelde satır eski konumla gelmeyi sürdürür. Saati şaşan telefonun farkı ölçülür (`gkSaat`). Karar son satırın anına göre verilir, aracın hâlâ
  orada durduğu varsayılmaz.
- **Yürütenin kendi aracı da kalabilir** (`gkAnaBak`): molada değilken duruyor, birlikte çıktıklarının çoğu 2 km'den çok uzaklaşmış.
- **Yan yol**: ucunda nokta olan çıkmaz yol, köye girip aynı kavşağa dönen yol çizgide iki kez sayılır. Uzaklık `q - p` ile değil `gkAra(p, q)` ile
  ölçülür: çizginin çıkıp aynı yere döndüğü bölüm (`gkDonusler`) arada kalıyorsa sayılmaz; oraya girmeden geçen konvoyda herkese "17 km geride" deniyordu.
  Ana aracın yeri `prog` değil `gkYerim()`dir (ilerleme kavşakta bekler, geri gitmez).
- **Konvoy geri dönerse** (yanlış sapak, kapalı yol; `gkTersBak`: ana araç ve araçların yarısı 500 m geri gelmiş) çizgide geriye giden öndedir. Yön her
  araç için ayrıdır (`gkIsaret`): dönen araç konvoyla çevrilir, dönmeyen (önde bekleyen öncü) ancak konvoy 5 km geri gidince; geride kaldığı söylenmiş
  araç, konvoy ona dönerken de yanından geçip gidince de geridedir. İki metreyi çıkarma: ana araca göre yer `gkYeri`, konvoydaki bu telefona göre `gkBana`.
  Dönmeyen aracın kendi telefonunda konvoy arkadadır (`gkDonmedi`): "Konvoy geri döndü, 11 km arkanızda" ("geride kaldınız" denince sürücü hızlanıp
  daha çok uzaklaşırdı).
- **Takip el değiştirince** (380, 392) eski yürüten konvoya araç olarak kendisi katılır (480 `aracDevir`; aynı araçtaki ikinci telefon devraldıysa ve yola
  hiç çıkmadıysa katılmaz). Telefonu susmuşsa takibi alan onu son yeriyle taşır (`GK.onc`, `it_onc`; ana satırda `oy`): listede kalır, on dakika sonra
  "konum gelmiyor" haberi çıkar. Takibi kendi bitiren taşınmaz. Devralma ana aracın kendi son yerine göredir (`CS.anaT`): yedek kaynak ekrandayken
  konvoyun yeri konvoydaki bir araçla ilerliyor, iki araç katılmışken çoğu kez kimse devralmıyordu.
- **Haberde doğru plaka yazar**: konvoya araç olarak katılmış telefon, yürütürken de o araçtadır (531 `aracimKatilan`). Araç seçilmemişse notun ilk aracı
  sanılır; ana satırda `av.k` kesin olup olmadığını söyler, değilse ve o plakayla başka araç katılmışsa "Ana araç" yazar (`gkAnaAd`).
- **Aynı plakalı iki telefon** bir araçtır; araları 1 km'den çok ve bu 45 saniye sürüyorsa ayrı araçtadırlar (`gkAyir`: çıkışta unutulan, yanlış plaka
  seçilen telefon). Hangisinin konumu yeniyse araç orada sayılıyor, herkese yarım dakikada bir "geride kaldı", "yetişti" gidiyordu.
- **Konvoy topluca başka yola girince** çizgi telefonlarda 15–40 sn arayla uyarlanır (393): güzergahtan 400 metreden uzakta giden araç o sırada ölçülmez
  (`gkYanda`), üç dakikadır öyleyse gerçekten yan yoldadır.
- **Molada kilitlenen telefon** susmuş sayılmaz (632 `gkUyur`: konvoyun mola yerinde kilitlendi); konvoy oradan ayrılalı on dakika olduysa ve araçtan
  ses yoksa "konvoy kalktığından beri konum gelmiyor" yazar (`gkAyrildi`, 480 `aracSustu`). Geride kaldığı söylenmiş aracın telefonu sonradan kilitlenirse
  yeni haber çıkmaz, "Geride kaldı" kalır.
- **Başka yerde susan araç** on dakika sonra "Konum yok" olur, "konum gelmiyor" haberi bir kez çıkar; yolda kalıp telefonunu kilitleyen de öyle: orada
  durduğu bilinmez. Giderken kilitlenen (`gd`) durmuş sayılmaz (`gkDuruyor`), uzaklığı üç dakika sonra yazılmaz (`gkBilinmez`).
- **Ana aracın telefonu susarsa** takip, önünde giden araca geçer (380 `odKontrol`; molada önce sorulur, orada bekleyen araç görülüyorsa geçmez). Takip el
  değiştirince iki dakika yeni haber verilmez (`GK.dev`): eski yürüten daha listeye girmemiştir.
- **Konvoyun başı varınca** intikal biter (370 `arsivMi`), kuyruğu daha yoldadır: üç saat daha bakılır (`gkSurer`), varan araç "vardı" diye söylenir.
- Konvoya katılan telefon, konvoyla arası 700 metreden çoksa konvoyun nerede olduğunu yazar ("Konvoy 3,4 km ileride", 480 `aracYazi`).
- Sınama: `surus.mjs`in `geride…` bölümleri (tarayıcısız; başındaki listede), ekranda `konvoy.mjs arac,kd`. Bu dosyada bir kuralı değiştiren hepsini
  koşar: kurallar birbirine bağlıdır. Yeni kural uzun konvoyda (yirmi araç), geri dönen konvoyda ve kilitli telefonlarla da denenir (`konvoyKur`: `git`
  sürer, `kilitle` ekranı kapatır, `uyut` ansızın susturur, `esit` kimin ne duyduğuna bakar) ve eski kodda kaldığı görülür (`KAYNAK=`).
- **Yan yolun öbür yüzü** (390, 393): çıkmaz yolun ucundaki nokta, araç oraya gerçekten varınca geçilir (`izdenGecisSurekli` `ayrildi`; sapaktan 1,4 km önce
  "geçildi" sayılıyor, dönüşü söylenmiyordu). Girilmeden geçilen yan yol güzergahtan kendiliğinden çıkar (`syAtla`, `SY.at`; telefon kilitliyken
  `syAyrilmis`), ucunda planlı mola ya da konaklama varsa araç 10 km uzaklaşınca; atlanan yol nota ve rapora "kısa" diye yazılır. Kestirmeden yola dönen
  ya da kilidi yan yolun ötesinde açılan telefonun ilerlemesi beklemeden düzelir (`ileriKol`). Kavşağa 300 m'den yakında beklenir: ilk konumu yüz
  metre ileri kayan telefonda, girilecek yan yolun ucundaki nokta geçilmiş sayılıyordu.

## Konaklamalı mola (v259, planlama v260)

Kullanıcının isteği. Kod `js/252` (kuralları dosyanın başında); pencere `#ovMola` ("Mola ver" → Mola ya da Konaklama, kalkış günü ve saati).

- **Gece önceden planlanır** (v260; kullanıcı ikinci kez istedi: yalnız yolda, "Mola ver"in içindeyken görünmüyordu). "Tümü" → "Konaklamalı mola"
  (`#bKonak`, `konakAc`; aramada "gece", "otel", "konakla"): yolda mola penceresini Konaklama seçili açar, öbür zamanlarda planı (`#ovKonak`,
  `konakPlanAc`): önümüzdeki noktalardan biri ya da aranan yer ve kalkış saati. Yazan tek yer `konakPlanYaz`dır (pencere ve asistan):
  nokta `p[6] = 2` olur, saat `CFG.n.ks` ('SS.DD'), aranıp eklenen yer `CFG.n.ky` ('enlem,boylam'; birden çoksa ';' ile: plan kalkınca ya da
  başka yere geçince güzergahtan çıkar). İki gece planlandıysa yalnız sıradaki ya da adı söylenen gece değişir, öbürü durur. Güzergahla bütün
  telefonlara gider; iki telefon ayrı gece seçtiyse son seçilen geçerlidir (`CFG.n.kz`: işaretin konduğu an, `konakKayitTazele`; sessiz değişiklik
  gönderilmeden önce sunucudaki son hâl okunur, 150 `gzYay(1)`). Geçirilen gece işaretiyle birebir eşleşir: gidişin gecesi dönüşe, yeni intikale
  kalmaz (`konakPlanSil`, `konakBitti`). Eski sürümler `ks`, `ky`, `kz`ye bakmaz. Ana satırda "149 km · 2 sa 43 dk · 1 gece", nokta listesinde "Konaklama · kalkış 06.30"
  yazar. Biten intikalin güzergahına işlenmez, düzenleme yetkisi olmayan telefonda satır görünmez.
- Planlanan yerde durunca (15 dk) ya da mola verilince plandaki saatle başlar. O saate bir saatten az kaldıysa ertesi gün sayılır
  (`konakOneri`): geç varan konvoyun kalkışı ertesi güne atılmaz.
- Asistan: "Ilgaz'da konaklayacağız, sabah altıda çıkacağız", "gece Ilgaz'da kalacağız", "Ilgaz'a varınca konaklayacağız", "YKN-2'de
  konaklayacağız" araç orada değilse geceyi planlar (780 `asKonakPlan`: güzergahın noktası geri sayımla yazılır, başka yer pencerede seçili gelir);
  "konaklamayı kaldır", "Ilgaz'da kalmayacağız" planı kaldırır (önceden konaklama başlatıyordu), "gece nerede kalacağız" planı söyler.
  Yer söylenmediyse araç duruyorsa burasıdır, gidiyorsa ilerisidir: giderken "konaklayacağız" konaklamayı başlatmaz (`asKonakBurada`). Cümlede iki
  saat varsa kalkış, çıkış sözünün yanındakidir; "iki gece buradayız" günü sorar. Yeni söz önce `ses.mjs` listesine yazılır.
- **Yola çıkmadan verilen mola ve konaklama** (v260): intikalin içinde sayılmaz. Araç kalkana dek notta "… konaklanmaktadır; … intikale
  başlanacaktır" yazar, hareket yazılınca maddesi kalkar, rapora girmez (060 `molaSahte`, `molaCikista`, `molaNotta`); "tekrar başlanmıştır",
  "yola devam" denmez, varış saatleri o kalkıştan sayılır (252 `cikisKalkis`). Önceki denemeden kalan mola yeni denemede silinir (`molaOnceSil`).
  "Mola ver"e basılır basılmaz kilitlenen telefonda bekleyiş sabaha sarkmaz (450 `molaBeklenir`); çıkıştaki bekleyiş hareketten sonraki molaya
  eklenmez (`AM.once`).
- Kayıt olağan mola kaydıdır: `EV` `{k, t: 'mx', ts, ll, yer, ilce, oto, bit}`; üstüne `kon: 1` ve kullanıcının girdiği `kalk` (planlanan kalkış, ms)
  gelir. Eski sürümler uzun bir mola olarak okur. Güzergah noktasında 7. alan (`p[6]`): 1 mola, 2 gece kalınacak yer ("Güzergahı düzenle" ve planda
  "Konaklama" satırı); ilk ve son noktada geçersizdir (050 `mola`).
- Başlar: düğme, süren molada "Konakla", asistan ("burada konaklayacağız, sabah altıda çıkacağız"), işaretli noktada mola verilince pencere Konaklama
  seçili açılır. Hiçbirine basılmasa da 4 saati geçen ve en az 2 saati 22.00–06.00 arasına düşen duruş konaklamadır (`geceyiGecirdi`): uygulama
  açıksa `konakOto` (aracın hâlâ orada olduğu taze ve yakın bir konumdan bilinmelidir; yoksa akşam verilen yarım saatlik mola, uygulama gece yolda
  açılınca konaklama oluyordu), telefon kilitliydiyse izden `konakIzden` (o geceye denk gelen kısa duruş kaydı geceye uzar; telefon sabah kaldığı
  yerden 5 km'den uzakta açıldıysa nerede kalındığı bilinmez, yazılmaz). Kendiliğinden yazılanda konvoya bildirim gitmez. Kalkış saati yolda gelen ilk
  konumdan geri sayılır; hız, üst üste gelen iki konumdan değil telefonun o anki hızından alınır (393 `syHiz`, v276: 10 dakika erken yazılabiliyordu).
- **Kalkış saati uydurulmaz**: girilmediyse (sesle "burada konaklayacağız" denince de) ekranda ve notta yazmaz, yalnız varış tahmini varsayılan
  saatten hesaplanır (`konakOneri`): son kullanılan sabah saati (`it_konSaat`, yalnız 04.00–12.59 saklanır; ilk seferinde 08.00), gece yarısından
  sonra varılıp o saate 3 saat kalmamışsa aynı sabah 08.00, geceyi yürüyüp sabah duran konvoyda akşam 20.00. Varış saatleri kalkıştan sayılır
  (`yolaDevam`), bekleyiş kalan sürüşe girmez (`kalanSurus`).
- Planlanan gece, işaretli noktanın 30 km çevresinde konaklanınca ya da konvoy oraya varmadan başka bir yerde yatıp kalkıştan sonraki 6 saatte
  oraya varacaksa geçirilmiş sayılır (`konaklandi`): varışa bir gece daha eklenmez.
- Biter: araç gerçekten yola çıkınca (`molaAyrildi`; akşam yemeğe, yakıta gidip dönmek bitirmez). Bitişe az kala konaklandıysa bitişe varılması
  yeter. Hareket saati düğmeye basılan yerden değil, izdeki son uzun duruştan ayrılıştır (`molaCikis`): otele varınca aracı otoparka çekmek
  konaklamayı bitiriyor, bütün gece sürüş sayılıyordu.
- Konaklayan telefon uyur: kalkıştan yarım saat sonrasına dek konum gelmemesi beklenir (`konakUykusu`): "Konum yok", "sinyal yok", "rota dışı"
  denmez, ekran açık tutulmaz, şarj ekranında uyarı ve hız yazmaz (795); güzergahtan birkaç km içerideki otel de olağandır (`aracKonakta`, 30 km). 24 saatlik sürüş toplamı sıfırlanmaz.
- Yazılış: ekranda göreli gün ("Kalkış yarın 08.00"), belgede tarih; notta yeni günün ilk maddesi tarihle başlar. Kart ve rapor, gece yarısını geçen
  intikalde iki günü de yazar (000 `gunAraligi`). Raporda konaklama kendi satırındadır, molaya eklenmez.
- **Mola yerinin adı** 1,5 km içindeki güzergah noktasınınkidir, yoksa ilçe (`molaAdi`).
- İzleyen telefon varış tahminini yürütenin yazdığından alır (100 `uzakKalanVar`), kendi varsayılan saatinden hesaplamaz.
- Tekrar oynatmada konumsuz geçen ara, o yolun gidileceği süreden uzun sürmez (760).
- Sınama: `konaklama.mjs` (`soz, pencere, planli, plan, plansoz, ikigece, sozyol, ikitel, donusgece, gece, gecikme, kilitgece, izden, seyrek,
  otopark, bitis, aksam, oneri, uzat, izleyen, cikista, dunku`). Günleri sabittir (22–24 Aralık 2026); sahte sunucunun saati telefonunkini izler (`saatEsle`).

## Mantık kuralları (v259)

Kullanıcının isteği: "bütün mantık hatalarını güncelle". Altı alan tek tek tarandı, her hata eski sürümde gösterilip yenisinde sınandı. Bozulmaması
gereken kurallar:

**Varış ve bitiş** (390)
- Varış, bitişe 300 m kala ya da bitiş çevresinde 5 dakika durunca yazılır (`varisKosulu`; 1 dakikayken kırmızı ışıkta "varış" yazılıyordu). Bitişe
  varmadan yazılan varışta `uz` vardır: araç sonra bitişe sürerse saat düzeltilir (`varisDuzelt`), çeyrek saat içinde "Yola çık" denirse geri alınır
  (`varisGeriAl`). Varışı yazan her yol `varisYaz`dan geçer: açık mola önce kapanır.
- Biten intikalin görünümü (arşiv) yalnız varış **yazılınca** açılır; son 1,5 km'de ya da öndeki aracın yeriyle bitmiş sayılmaz (370).
- Yarım kalan intikal: 6 saattir izi yoksa ya da telefon yeniden çıkıştaysa sürdürmeden önce sorulur (`yarimEski`).
- Açılışta süren takip, ilk yayından önce kanala bakar (`acilisOku`): intikali başkası devraldıysa bu telefon onun üstüne yazmaz. Kilitli ya da
  çekimsiz kalıp kanalı 3 dakikadır okuyamamış telefon da uyanınca, sıradaki yayından önce aynısını yapar (`kanalEski`, v264; sınama `arka-plan.mjs
  uzun`): önce yayınlayıp devralanın satırını eziyor, o telefon da kilitliyse intikal ikisinde birden yürüyordu.
- Rapor ve kart: konum kesikken ya da durdurulmuşken intikalin sonu şimdi değil son konumdur (`durduT`, `raporVeri`).

**Mola** (380, 450, 252)
- "Mola ver"e araç giderken basılırsa mola, araç durunca başlar (`AM.gir`). Çıkıştan önce verilen mola da araç kalkınca biter.
- Ayrılış hızdan değil uzaklaşmadan anlaşılır (`molaAyrildi`): konumlar 20 sn'den seyrekse doğrulanmış hız hep 0'dır (000 `hizDogrula`).

**Tahminler** (100, 393)
- **Yolun kendi hızı** (v260): süre, yol tarifinin hızlarından çıkar (`yolSuresi`; `ROUTE.V`: bacak başına 10 km'lik parçaların hızı, m/sn; konvoy
  payı %10, en çok 80 km/sa). Önceden her yol 80 km/sa sayılıyordu: il yollarından geçen 190 km'nin varışı 26 dk erken yazılıyordu. Plan ve ana ekran
  aynı süreyi yazar. Hızlar `it_rbV`de (`{"<bacakYolAnah>": [m/sn, …]}`), gidilen yolunki `it_gyB`de `V`dir; eski kayıtlı yolun hızı arkada bir
  kez hesaplanır (`hizTamamla`), o zamana dek 80 sayılır. Sınama: `guzergah.mjs sure`.
- `ortHiz(d)`: yakın kısım son yarım saatin hızıyla, gerisi yolun kendi hızıyla ve konvoyun temposuyla (şimdiye dek geçen süre, o yolun olağan
  süresinin kaç katı); yavaş giden konvoyun varışı erken yazılmaz.
- Yolu daha hesaplanan güzergahın uzunluğu, süresi, varış saati yazılmaz, yayında da gitmez (v267, 050 `rotaBekler`, 100 `kalanBekler`; "Yol
  hesaplanıyor…"): düz çizgiyle 117 km yazıyor, birkaç saniye sonra 150 km oluyordu. Yol 12 saniyede gelmezse eldeki yazılır (`rotaDenendi`).
- 1,5 km kala "ulaşıldı", "şimdi" yazılmaz (070 `noktaOnde`); varışı yazılmamış intikalde son geçiş "varış" diye yazılmaz.

**Güzergah eşitleme** (150, 140)
- İki intikalin sırası sürümden değil kimliğinden (`n.iid`: kurulduğu an) bellidir. Sonradan kurulan plan, süren, izlenen ya da az önce biten intikalin
  yerine geçmez (`gzMesgul`): bekler, "Yola çık"ın ilk seçeneği olur, basılınca yüklenir (`gzBekleyenAl`). Kaydı telefonda durur (`it_gzYeni`
  `{pv, pts, n}`): çekim yokken de yüklenir, uygulama kapanınca unutulmaz.
- Güzergah satırı tektir; yoldaki intikal varken sonrakinin planı yazılırsa satır yoldakinin kaydını da taşır (`onc: {pv, pts, n}`, `gzOncEkle`):
  yoldaki güzergahta ya da notta yapılan değişiklik `gzOncGonder` ile oraya yazılır, planı ezmez. Ana yayında yürüten telefonun güzergah sürümü de
  vardır (`gpv`). Daha önce kurulmuş intikal ancak konvoyu şu an onunla yürüyorsa yüklenir (`gzYayinSurer`). Eski sürümler `onc`ye, `gpv`ye bakmaz.
- İzlenen konvoy bu telefondakinden başka bir güzergahla yürüyorsa (`CS.baskaYol`) yalnız aracın yeri, hızı ve son konumun saati gösterilir
  (`uzakYer`): geçilen nokta, kalan yol ve varış başka intikalin çizgisinden hesaplanmaz.
- Aynı güzergahı iki telefon değiştirdiyse son gelen öbürünü silmez, iki değişiklik birleşir (`gzBirlestir`; dayanak `it_gzTaban`). Notun alanları
  da (v260, `gzNotKat`): güzergah değişikliği bekleyen telefon, göndermeden önce o sırada başkasının doldurduğu alanları alır; bilgi notunu
  dolduran telefonunkiler siliniyordu. Sınama: `guzergah.mjs notkat`.
- Geçiş kayıtları noktayla birlikte taşınır (`gzEsle`): ad değişince saat başka noktaya yazılmaz.

**Güzergahı silme** (155, v266; kullanıcının sözü: "Eski güzergahlar silinmiyor"; sınama `guzergah.mjs sil silsoru eski eskidiger
izlekal plansil plankopya silyol silplan silbos`)
- "Güzergahı sil" (`gzSil`): ana ekrandaki çöp kutusu, haritadaki yaprak, düzenleyici, biten intikalin kartı, Planlar'daki etkin güzergah, sesli
  komut. Yalnız güzergahı düzenleyebilene görünür (`gzSilinir`, `gzSilDugme`); her yerde bir kez sorulur, geçiş kaydı varsa onun da silineceği, raporu
  Geçmiş intikaller'de duracaksa bu da yazar (205 `gcKalir`).
- Satır ve kurulum en az iki nokta ister: noktalar satırda ve `CFG.p`de durur, satıra `sil: 1` yazılır, `PTS` boşalır; bu telefonda `it_gzSil`
  hangi güzergahın silindiğini tutar (sürüm, nokta sayısı, son noktanın adı). Silindikten sonraki ekran, uygulama yeniden açılınca gelenin
  aynısıdır (`gzBosYaz`; `silbos` sınar). `PTS`nin boş olabileceği unutulmaz: `last()`, `R`, `WPD` kullanan yeni kod önce `PTS.length > 1`e bakar.
  Güzergahtan bağımsız kural (gece karartması, kendi hızı) `R` boşken de çalışır.
  Güzergah yokken "Yola çık" seçenekleri açar.
- Yoldaki intikalinki silinmez: yürüten telefon satırdaki "silindi"nin yerine kendi güzergahını yazar. Biten intikali yürütmüş telefonda üç,
  yarım kalanda altı saat sonra kalkar (raporu alınabilsin; "Dönüş" seçildiyse de); izleyende konvoy durunca hemen. "Yola çık"a basılmışken,
  haritadan durak seçilirken ve bir pencere açıkken gelen silme bekler (`gzSilBekler`, `GZ.silBek`).
- Konvoy yoldayken sonraki plan silinirse satırda o plan "silindi" diye durur (`GZ.silinen`), yoldakinin kaydı ona eklenir (`onc`): satıra yoldaki
  yazılsaydı planı daha yüklü telefon onu geri gönderirdi. Ardından yoldaki de silinirse satırın kimliği planınkidir, silinen intikalinki
  `n.sid`dedir.
- Silineni ancak bilerek yapılan değişiklik geri getirir: başka telefonda elle kaydedilen güzergah (satırda `el`: elle son değiştirildiği sürüm) ya da
  yeni intikal. Telefonun kendiliğinden yaptığı (YÇN'nin taşınması, 392; gidilen yol) geri getirmez: `gzTabanYaz(oto)`, `gzUcFarki`. Yeni
  kendiliğinden değişiklik `oto` ile kaydedilir. v265 ve öncesi `el` yazmaz, "sil"i de görmez: açılınca YÇN'yi taşıyıp güzergahı satıra yeniden
  yazar; konvoy yolda değilse v266 onu yine silinmiş olarak yazar (`gzUygula`, `bos`).
- **Eski güzergah** (`gzEskiMi`): 6 saattir izi olmayan yarım kalan, bir haftadır başlatılmayan ve biten (12 saat) güzergah ana ekrandan ve haritadan
  kendiliğinden kalkar ("Yarım kalan: …", "Başlanmayan: …", "Son: …"); silinmez, satırına dokununca haritada açılır (`CS.eskiGor`). Konaklayan
  intikal kalkışından 6 saat sonraya dek eskimez; elle düzenlenince (`it_gzEl`) ve gidiş, dönüş seçilince (`it_yonT`) süre baştan sayılır.
  Kalkmışken (`gzGizli`) arama, yoldaki yerler, hava ve konaklama ona bakmaz; Harekât Merkezi onu çizmez, konvoy durumu bugünkü araçların yerini
  ona göre yazmaz (`gzGecmis`). İntikali izlememiş telefon da bitmiş olduğunu canlı satırdan öğrenir (`gzBittiBak`, `it_gzBit`): orada bir hafta
  değil, son yayından 12 saat sonra kalkar.
- **Planlar** (410, 420): her kartta çöp kutusu; kendiliğinden kaydedilenler (`oto: 1`: biten intikalin kopyası, hızlı konvoyun yerini aldığı
  güzergah) "Eski güzergahlar" başlığında durur, "Hepsini sil" ile gider, bir ay sonra kendiliğinden silinir (`PL_OTO_GUN`). Elle kaydedilen
  ya da sonradan elle değiştirilen plan kendiliğinden silinmez, güzergahla birlikte de gitmez (`plKopyaSil`). Silinen plan listeden hemen, satırı
  bağlantı gelince kalkar (`it_plSil`, 90 gün); aynı güzergah kendiliğinden yeniden kaydedilmez (`plSilinmis`). Sunucu satırı yalnız kaydedene
  ve kurucuya sildirir: başkasınınki yalnız bu telefonun listesinden kalkar.

**Araçlar ve izleme** (080, 090, 480, 630)
- Yayında `t` gönderme, `kt` konumun alındığı andır; yaş `kt`den ölçülür. GPS'i 5 dakikadır susan araçta "Duruyor" değil "Konum yok" yazar.
- **Telefon saatleri yanlış olabilir**: sunucu saatiyle fark (170 `saatFarki`) ölçülür; araç satırı gönderenin saatini `yt` ile taşır, `aracSaat` bu telefonun
  saatine çevirir. Mesajda da öyle (`msjSaat`; `yz` = bağlantı yokken yazıldığı an, balonda "… yazıldı").
- Konvoya katılan araç uygulama kapansa da sürer, varınca, konvoydan ayrılınca ya da uzun süre konum gitmeyince kendiliğinden biter
  (480 `aracSurdur`, `aracVarisBak`, `aracAyril`); konvoya geri dönerse sormadan yeniden katılır (`aracDonusBak`). Süre katılma anından ya da son
  konumdan sayılır (yenisi): önceki intikalden kalan `it_aracSon` az önce katılanı düşürüyordu.
- İntikalin kimliği gelecekteyse (saati ileri telefonda kuruldu) "bu intikalden önceki satır" süzgecinde kullanılmaz (480 `aracListe`).
- Notta ve görselde plakalar o an görünenler değil, bu intikale katılanlardır (060 `nbKatilan`, `it_kat_<yön>`).
- Bu telefonun hızı ve yeri `benimHareket()` ile sorulur (531): izleyen telefonda `speed` ve `lastFix` ana konvoyundur. Yakındaki yerlerin ve haritada
  seçilen noktanın uzaklığı da bu telefondan ölçülür (470 `yerKonumum`, 505 `noktaAc`).
- Harekât Merkezi'nde varış saati yalnız yolda konvoy varken yazılır (750); yokken "şimdi çıkılsa" saati varış sanılıyordu.

**Bilgi notu** (060, 340, 360, 390, 404)
- İzlenen intikalin maddelerini yürüten telefon yazar; izleyende madde eklenmez, düzeltilmez.
- Elle düzeltilmiş maddenin saati değişirse yazıdaki saat de değişir. Elle yazılan olay tarihi ve düzeltilmiş metin yeni intikale taşınmaz.
- Satır başındaki sayı ancak satırlar 1'den başlayıp artıyorsa sıra numarasıdır ("2. Takım", "14.20" silinmez; "1. Araç …" iki kez numaralanmaz).
- İlk not numarasızdır (`tnAl` 0): uygulamayı yeni açan telefonda ilk not "Tamamlayıcı Not-3" oluyordu.

**Mesaj, form, görev** (175, 190, 650, 670)
- Uygulamanın kendi gönderdiği her haber (form, izin, başvuru, konum bildirimi) çekim yokken sıraya girer ve yazıldığı saatle gider (`haberGonder`,
  `formIletisi`: 1 gitti, 2 bekliyor, 0 olmadı); gitmeden "gönderildi" denmez.
- Yarım form kişiye ve güne bağlıdır: dünkü işaret, imza ve fotoğraf (`fotoN`: taslağın kaç fotoğrafı var) bugüne, önceki sürücününki yenisine geçmez;
  form boş açılıp kapatılınca başkasının yarım formu silinmez. Kayıtta formun o günkü maddeleri durur (`bl`).
- Konvoydaki aracın bilgisi, yarınki görev için yapılan başvuruyla değişmez; bugünkü izin `it_gorevOnceki`de kalır. Hızlı konvoyda (`n.hz`) hareket
  izni beklenmez, kışladan bağımsız görevde beklenir (`izinGerekmez`).
- Mesajların neresine dek okunduğu kanal ve hesap başına tutulur (`it_msjSayfa`): gece gelen emir sabah bildirilir. Bu yer ancak okunan satırlar
  telefonun deposuna yazıldıktan sonra ilerler (190 `msjOkuIc`, 175 `depoSatirYaz`): okuma yarıda kesilirse aradaki mesajlar yeniden okunur.

**Hesap ve paylaşım** (180, 330, 486)
- Paylaşım hesabındır: çıkışta, hesap silinince ya da başka biri girince intikal, araç ve canlı konum biter (`paylasimBitir`); öncekinin taslağı,
  okundu bilgisi, yürüyen yol tarifi ve kaydedilmemiş güzergah düzenlemesi yeni hesaba geçmez (`hesapYerelSil`: hesaba ait yeni kayıt oraya da
  yazılır). 12 saattir konum gitmeyen paylaşım açılışta kendiliğinden sürdürülmez.
- "Başladı" haberi takip gerçekten açılıp ilk konum gelince gider (310 `hizliHaber`).

**Hız ve sürüş süresi** (490, 640)
- Süren ihlal telefonda da durur (`it_hzAcik`), uygulama kapanırsa son ölçümünde kapanır; aynı araçta iki telefon varsa kaydı biri tutar.
- Verilen mola sürüş sayılmaz, dünkü süre bugüne eklenmez, kilitliyken gidilen yol sayılır (`surusSay`).

**Hava** (240, 570, 790): havanın yeri ve saati yazılandır; eski havanın uyarısı kalmaz, durdurulan intikalin sonraki noktaları için uyarı verilmez.

**Yol tarifi** (510, 515): varınca kendiliğinden kapanır, sözleri de kesilir (`sesNoktaSil`); iki yer arası ("Çorum'dan Yozgat'a") `ytAc({…, bas: {ad, ll}})`.
Yol ancak yol alınıp sonuna gelinince biter: başlanan yere dönen yolda, durağa girilip yol yeniden hesaplanırken "ulaştınız" denmez. Yol, telefonun
bilinen konumlarının en yenisinden başlar (`ytBenKonum`). Dönüşleri, sesi, kamerası: yukarıda "Yolda yönlendirme".

**Sesli yardımcı** (770, 780)
- Soru ("mola bitti mi"), olumsuz söz ("molayı bitirme", "kaza yok") ve sonraya bırakılan iş ("Ilgaz'ı geçtikten sonra…", "saat sekizde mola
  vereceğiz") hiçbir iş yaptırmaz (`asSoruMu`, `asOlumsuzMu`, `asSonraMi`). Yeni komut eklenince `ses.mjs` "sözlerin anlaşılması" listesine örnek yazılır.
  Saat, gün, "evet/hayır", haber ve komutan sözleri `sinama/sozler.mjs`tedir (tarayıcısız, 3 sn, 965 söz; `--bolum=vakit,cevap,haber,ugra,oneri,yol,kisa,komutan`): anlaşılmayan söz önce oraya yazılır.
- Olumsuz parça cümlenin kalanını susturmaz: önce o çıkarılır, kalana bakılır ("kaza oldu, yaralı yok" kazayı bildirir; "ambulansa gerek yok" bildirmez).
- Sorulan yer varış değilse o yerin uzaklığı söylenir; mola ya da konaklama için söylenen yer uzaktaysa iş şimdi başlamaz (`asIsYeri`, `asUzakYer`).
  `asBenLL` bu telefonun, `asKonvoyLL` konvoyun yeridir; konum yoksa `asKonumYok`.
- "… geçtik" yalnız sıradaki noktayı yazar: başka bir yerin adı ya da başka bir noktanın sırası söylendiyse yazılmaz, sıradaki nokta söylenir (`gecildi`).
- **Her özellik adıyla açılır** (v269, 772): "planları aç", "raporu yazdır", "hız ihlallerini göster", "gece görüşünü kapat", "canlı konum açık mı". Önceden
  "mesajları aç" konvoya "aç" diye mesaj gönderiyor, "gece görüşünü aç" hava durumunu söylüyordu.
  - Adlar "Tümü"nün satırlarından (`MENU_AD`) ve arama sözlerinden (`MENU_ARA`) gelir: yeni satır kendiliğinden sesle de açılır, `ses.mjs` onu da dener.
    Halkın başka türlü söylediği ad `OZS_AD`ye, tek başına hiçbir şeyi seçmeyen söz ("harita", "araç") `OZS_GENEL`e yazılır. Ekler `ozsAyni`dedir.
  - Hâl değiştiren satır (`OZS_DEGISEN`) yalnız fiille yapılır; adı tek başına ya da "nerede" ile söylenince "Tümü"nde gösterilir. Açılmayan özelliğin nedeni
    söylenir (`ozsYok`). "Açıldı" ancak gerçekten açılınca denir (`ozsDokun`; pencere açmayan kip `OZS_KIP`e yazılır).
  - Paylaşma ekranını ve bildirim iznini tarayıcı yalnız dokununca açar: sesle istenince düğmesi gösterilir (`OZS_DOKUNUS`).
  - "Yola çık" beş saniyelik geri sayımla başlatır, "intikali durdur" sorulmadan durdurmaz (`asYolaCik`, `asIntikalDur`); izlenen konvoy ve canlı konum yola
    çıkarken kendiliğinden kapanır.
  - Onaylanmadan hiçbir şey değişmez: "İptal", soruya "hayır" ya da konum izninin olmaması izlenen konvoyu, canlı konumu, yönü ve biten intikalin görünümünü
    olduğu gibi bırakır (önceden "dönüşü başlat" iptal edilince güzergah ters kalıyordu). "İntikal başladı" ancak ilk konum gelince denir (`asIlkKonum`,
    en çok 3 sn; gelmediyse "konumunuz bekleniyor"). Yarım kalanı sürdürünce "kaldığı yerden sürüyor" denir. Varınca "dönüşü başlat" dönüşe çıkar.
  - Ekranda hazırlanan iş söylenendir: "Yol tarifi" açıkken "yola çık" onu, hızlı konvoy ekranı açıkken "yola çık" da "intikali başlat" da o konvoyu başlatır
    (yüklü eski güzergahın intikali başlıyordu). Yol tarifi yürürken "bitir", "yolculuğu bitir" onu bitirir, süren intikal kalır.
  - "Ilgaz'a yola çık", "Ilgaz'a konvoy kur", "Ilgaz intikalini başlat" hızlı konvoy ekranını o varışla açar (`OZS_VARIS`; yüklü güzergahın varışıysa
    intikal başlar). "Göreve", "kışlaya" yer adı değildir, hazır güzergahtır (`OZS_VARIS_DEGIL`).
  - İleride yapılacak ve geçmişte kalan iş şimdi yapılmaz (770 `asIleriMi`; saat ve gün sözleri `AS_VAKIT…`): "akşam yola çıkıyoruz", "8'de yola çıkıyoruz",
    "on dakikaya çıkıyoruz", "yakıt alınca hareket ediyoruz", "yola çıkacağız", "dün yola çıktık" intikali başlatmaz. Söylenen saat şimdiyse ya da en çok
    bir buçuk saat önceyse şimdi sayılır ("saat sekizde yola çıktık").
  - Sıra (770 `asistanAnla`): adıyla ve fiiliyle istenen özellik (`asOzellik` `gevsek` 0), yolda sorulanlar (774), eski komutlar, en sonda yarım söylenen ad
    (`gevsek` 1). "konvoy nerede", "hava nasıl", "mola ver" eskisi gibidir. Yeni ad eklenince `ses.mjs`teki iki listeye (açılması ve açılmaması gereken
    sözler) bakılır.
- **Yolda sorulanlar** (v269, 774): "nereden döneceğim" (`asDonusSoz`: sıradaki dönüş, 512'nin sözleriyle; dönüş bilinmiyorsa uydurulmaz), "tekrar söyle"
  (`SES.dedi`: son okunan söz; yol tarifi okunduysa o anki tarif), "yol ne kadar uzadı", "koordinatımı söyle", "rakım kaç".
  - Yol tarifi açıkken "ne kadar kaldı", "ne zaman varırım", "sıradaki durak", "hızım kaç" ona göre cevaplanır, intikale göre değil (`asYtSoz`, `asYtYer`; kalan
    süre 510 `ytKalanSn`, ekrandakiyle aynı). Yola çıkmadan sorulunca hazır güzergahın uzunluğu ve süresi söylenir (`asHazirSoz`).
  - Sesle istenen yol tarifi (ve "en yakın hastane") hesaplanınca uzunluğu, süresi, varış saati okunur, "Yol tarifi başlasın mı?" diye sorulur (`asYtSor`): o
    ekranda ses düğmesi yoktur, sürücü "Başla"ya dokunmak zorunda kalıyordu. Yazılınca sorulmaz.
- **Durak ve mola yeri sesle** (v270, 776 `asUgraSozu`, `asUgra`): "Opet'e uğrayalım", "nerede mola verelim", "yarım saat sonra yemek yiyelim", "Ilgaz'ı geçince
  mola verelim", "mola yeri Tepe Tesisleri olsun", "başka yer öner", "acıktık", "Opet durağını sil", "mola yerini kaldır", "oraya kaçta varırız". Yer yalnız
  önümüzdeki yolda aranır (`auBul`: marka, tür, tesisin kendi adı, güzergahın noktası, ilçe).
  - Yol tarifi ekrandaysa yer onun durağıdır, intikal sürüyorsa konvoyun mola yeridir; hiçbiri yoksa en yakını söylenir. Yeri açıkça söylenen iş geri
    sayımla, uygulamanın seçtiği yer "Bildirilsin mi?" sorusuyla yapılır. "Mola veriyoruz", "burada duralım" eskisi gibi molayı başlatır; araç
    giderken ve ilerideki bir yer söylenince ("sonraki köyde mola verelim") mola başlamaz, yer önerilir.
  - Bulunamayan adın yerine benzer tür konursa bu söylenir (`belki`, `baskasi`): "Güneş Restoran bulunamadı; en yakını …". Yalnız tür söylenerek
    ("lokantaya uğramayalım") o türden olmayan durak ya da mola yeri kaldırılmaz.
  - Sorulan yere başka ad vererek de cevap verilir: "hayır, Tepe Tesisleri", "yok, Çınar Lokantası'nda verelim". "Evet, orada mola verelim" onaydır.
  - "… olsun" yalnız uygulama bir yer önerdikten sonraki beş dakikada yer adıdır (`auOlsun`, `AU.son`); öneri yokken de anlaşılan söz kendi işidir ("varış yeri
    Ilgaz olsun", "eski yol olsun"). Yeni "olsun" sözü `sozler.mjs`in `ONERI` listesine de yazılır. "Burası" aracın durduğu yer, "orası" az önce söylenendir.
  - Yolun üstündeki yerin uzaklığı sorulunca kuş uçuşu değil yoldan uzaklığı ve varış saati söylenir (`auYolda`: "Ilgaz'a ne kadar var").
- **Yol sesle seçilir** (v270, 778 `ysSozu`): "otoyola girmeyelim", "en kısa yoldan", "ikinci yolu seç", "hangi yoldan gidelim", "Ilgaz'a eski yoldan
  gidelim". Giderken yol seçilmez: hangi yola girilirse tarif kendiliğinden ona göre değişir, bu söylenir.
- **"İleride ne var", "kaçta çıktık", "bugün günlerden ne"** (v270, 779): önümüzdeki ışık, kamera, bildirilen olay ve tesis uzaklık sırasıyla (aynı yerdeki
  tesis ile istasyon birlikte: "22 kilometrede dinlenme tesisi ve Shell"). "Konvoya mesaj at"
  deyip susana "Ne yazayım?" denir, sonraki söz mesajın kendisidir (`AS.metin`; pencere kapanınca ya da yarım dakikada düşer).
- **Kısa gündelik sorular** (v270, 779 `asKisaSoru`): "çok mu kaldı", "hızım ne", "yarısını geçtik mi", "sıradaki ilçe hangisi", "arkadaki araç nerede",
  "tamam", "sus". Hiçbir kural sözü anlamadıysa en son bakılır (`asistanAnla`nın son satırı): önceki kuralların sözünü almaz. Yeni kısa söz
  `sozler.mjs`in `KISA` listesine yazılır; anlaşılmaması gereken sözler de oradadır ("biraz dinlenelim").
- **"Üçüncü araç nerede"** (v279, 770 `asKonvoySirasi`): konvoyun önden arkaya sırasıdır, soranın ve yürütenin aracı da sayılır; sesi kesilen araç son
  bilinen yerinde durur. "Konvoy durumu" listesi ise plaka sırasındadır, satırlar yer değiştirmesin diye.
- **Birinin yerine öteki** (v270, 776 `auYerine`): "Opet yerine Shell'e uğrayalım", "Opet'ten vazgeç, Shell olsun", "Ilgaz'a değil Taşköprü'ye gidelim":
  istenen ikincisidir, ilki yol tarifinin durağıysa onun yerine konur (yenisi bulunamazsa eskisi kalır). "Varış yeri Taşköprü olsun" yeni yol tarifidir.
  Soru ya da geri sayım ekrandayken söylenen yeni istek de "hayır" ya da "evet" sayılmaz (780 `asIsle`; "Shell olsun"daki "olsun" evet sanılıyordu).
- **Örnek sözler o anki duruma göredir** (v269, 770 `AS_IPUCU`: yolda, yol tarifinde, izlerken, boşta). İlk üçü zararsız soru olmalıdır: dokununca hemen
  söylenmiş sayılır.
- **Mikrofona basış yitmez** (v269, 770 `asDinleBirak`): bırakılan dinleme kapanırken basılan düğme, o kapanınca yeniden dinletir (`_sonra`). Dinlemeyi bırakan
  yeni kod `AS.r.abort()`ı kendisi çağırmaz, `asDinleBirak()` kullanır.
- **Sesle haber** (v269, 774 `asHaberSozu`): "komutana yola çıktığımızı bildir", "herkese geldik yaz", "konvoya ne zaman varacağımızı yaz", "konumumu gönder".
  Kime olduğu başta da sonda da söylenir ("vardığımızı komutana bildir"). Dolaylı söz doğrudan yazılır (`asDogrudan`: "çıktığımızı" → "çıktık"), durum
  sorulduysa kalan yol ve varış saati gider (`asDurumMetni`). İleti üç, konum beş saniyelik geri sayımla gönderilir; çekim yoksa bekleyen mesajlara girer,
  yazıldığı saatle gider (`asIletiGonder`): "gönderildi" ancak gidince denir.
  - Olay, kime söylenirse söylensin konvoy bildirimidir (770 `asOlaySozu`: "hasta var, komutana haber ver", "komutana kaza olduğunu bildir"): konumla ve
    saatle gider, bir kişiye yazılmış mesaj olup kalmaz. Zamanı sonraya bırakılan haber ("varınca komutana haber ver") şimdi gönderilmez, bu söylenir.
  - "Komutan" önce konum bildirimi için seçilen kişidir (486), yoksa görevi komutan olanlar (770 `asKomutanlar`: önce kendi bölüğü); birden çoksa adı
    sorulur. Söylenen adda birden çok kişi varsa rütbesi büyük olana gider, geri sayımda adı okunur.
- **Uygulamanın sorusu asistanda sorulur** (v269, 774 `asSoruluIs`): sesle başlatılan iş onay isterse (000 `onay`) soru ekranın ortasında sessizce
  beklemez; asistan okur, cevap sesle ya da dokunarak verilir (`ONAY.sor`). Önceden "yola çık" deyip yola bakan sürücü hiçbir şey duymuyordu. İki işten birini
  seçtiren soruda "evet" cevap sayılmaz, soru yinelenir; asistan kapanırsa soru ekrana döner. "Evet"in yanında tanınmayan ya da koşul koyan söz varsa ("tamam
  ama sonra") iş yapılmaz, soru yinelenir (`asEvetHayir`, `AS_EVET_YANI`); "hayır, planları aç" vazgeçer ve söyleneni yapar (780
  `asHayirSonra`). `onay()` çağırabilecek bir işi sesle başlatan yeni kod işi
  `asSoruluIs` ile çalıştırır.

Yeni kayıtlar: `it_konSaat`, `it_gzTaban`, `it_gzYeni`, `it_kat_<yön>`, `it_aracSon`, `it_aracBas`, `it_aracDonus`, `it_canliBit`, `it_canliSon`, `it_gorevOnceki`,
`it_hzAcik`, `it_msjSayfa`, `it_plTaslaklar` (birden çok yarım plan; en yenisi eskisi gibi `it_plTaslak`ta); v260: `it_rbV`, `it_izci`de `k` ve `b`;
v261: `it_rbM`, `it_yaka`, `it_izleIz`, `it_trYer`, `it_yolAg`, `it_yolSil261`; v266: `it_gzSil`, `it_gzEl`, `it_gzBit`, `it_yonT`, `it_plSil`,
`it_bitenPlanId`, `it_izleHep`, `it_izleAc`; v267: yeni anahtar yok, `it_hizli`de `k` (çıkışın yeri ve konumun sapması; 0:
eski yerle çıkıldı); v268 (205): `it_gcBek`, `it_gecmis_<yön>`, `it_gcVar`; v269: `it_yt`, `it_ytSon` (511), `it_dzTaslak` (140: güzergah düzenlerken
kaydedilmeyen değişiklikler; kaydedilince ya da vazgeçilince silinir); v270: yeni anahtar yok, `it_yt`de `tu` (yolu sürücü seçti) ve `bas` (başlama saati);
v271: `it_onc` (takibi başka araca geçmiş, telefonu susmuş yürütenler, 632), `it_kdUy`de `<plaka ya da kod>:y|g|d|k|v|a`, `it_arac` ve `it_aracDonus`ta
`ana` (takibi bırakıp katılmış yürüten), `it_aracim`de `an` (seçildiği an); araç satırında `kt` (konumun anı), ana satırda `oy` ve `av.k`;
v272: `it_sunucu` (1: kendi sunucumuz), `it_uyduIz`, `it_bildAn`, `it_pushAn` (015), `it_kapali`, `it_kapaliArac` (016), `it_temizle`, `it_linkYok`, `it_cagri`
(linkle gelen istek, giriş bitene dek), `it_ekranSoz`, `it_gizliHaber` ("konum gelmiyor" grup haberinin son anı); oturum deposunda `it_red`; v275: `it_onIz`,
`it_ucHayir` (395); v278: yalnız oturum deposunda `it_ornek`, `it_ornekDepo`, `it_ornekBitti`, `it_ornekYok` (002); v279: `it_kdOl` (araç
haberleri: [an, yazı, simge, ton], 630). Artık yazılmayan: `it_yzKapali`, `it_acOlcum`, `it_guvMod`, `it_izci`, `it_izGiz`.

Sınama: iki intikal ve bekleyen plan `guzergah.mjs iki`, yarıda kesilen mesaj okuması `mesaj.mjs kesinti`, yarım form `gorev.mjs taslak`, yol tarifinin
sonu `yerler.mjs yoltarifi`, yolda sorulan dönüş, sesle yürütülen yol tarifi ve vazgeçilen iş
`surus.mjs --bolum=soru,sesle,vazgec`, sesle durak, mola yeri, yol seçimi `--bolum=ugra,ugradurak,ugrahayir,yolsec,onumde`, konvoydaki araç `aracim.mjs` (`katilan, ileri`).

Sınamalarda: sahte saatli telefonda zaman atlatılırken sahte sunucunun saati de ilerletilir (`konaklama.mjs` `saatEsle`); araç satırında hesap kodu
(`c`) zorunludur. Kilitli telefonlu yolculukta sunucunun ve bütün telefonların saatini tek saat yürütür (`arka-plan.mjs` `kilitliYol`).

## Araç simgeleri (v245)

Simge ve siluet aracın tipinden `js/620` `aracGorSinif` ile seçilir (`aracTipIk` → `aracIk`, `aracSVG`): Transit/panelvan,
kamyonet, pikap, arazi aracı, binek, ambulans, tank… ayrı; otobüs yalnız otobüs, midibüs, minibüs; tipi yazılmamış ya da
bilinmeyen araç genel araç (kamyon) alır. `aracSinif` (bilinmeyen = otobüs) yalnız hız sınırı sınıfı içindir (640
`benimSinif`), simgede kullanılmaz. Ana konvoyun simgesi (harita, konvoy durumu, Harekât Merkezi, üst hat `#hatBus`, not görseli) intikali
yürüten telefonun içinde bulunduğu araçtır (`js/531` `anaArac`, aşağıda); bilinmiyorsa konvoy simgesi. Plan ve bilgi notu araç tipini kendiliğinden doldurmaz ("Seçilmedi"; metinde "plakalı araç");
hızlı konvoyda araç tipi, plaka ve personel isteğe bağlıdır (`#ytAracSec` → `#ovHizli`).
Yeni simge `html/005-ikonlar.html`'e elle eklenir (üretici betik depoda yok).

**Hangi araçtayım (v252, `js/531`):** v251'e dek hep notun ilk aracı çiziliyordu, öbür araçtaki kullanıcı kendini yanlış araçta görüyordu.
Sıra: bu telefonda seçilen araç (`it_aracim`) → öbür araçların hepsinde telefon varsa kalan araç → komutanı hesabın sahibi olan araç → ilk
araç. Birden çok aday varken yola çıkınca (süren intikalde uygulama açılınca) bir kez "Hangi araçtasınız?" sorulur (`it_aracimSor`: yanıtsız
kapatılan listenin imzası); haritada aracın resmine ya da Konvoy durumunda kendi satırındaki kaleme dokununca değişir. Araç ana satırla gider
(`av: {p: plaka, t: tip}`), izleyenler onu çizer; eski sürümün satırında yoktur (ilk araç). Kayıtlardaki plaka da (`kendiPlaka`) bu araçtır.
Sınamalarda sorulmaz (`dunya.mjs`); sınamak için `depo: { it_aracimSor: null }`. Sınama: `aracim.mjs`.

**Üstten görünüş (v248):** haritadaki işaret, üst hattaki araç, Harekât Merkezi ve bilgi notu görseli aracı üstten, gidiş yönüne dönük
çizer (`html/006-arac-ust.html` `#u-…`, 40×72, burun yukarı; sınıf → çizim: `js/620` `ARAC_UST`/`aracUst`). Çizimi olmayan ya da
bilinmeyen tip çizgi simgeyle kalır. Elle yazılan tip adı `TIP_IPUCU` ile tanınır (yalnız simge; hız sınıfını değiştirmez). Aynı
dosyada renkli hava simgeleri de vardır (`#h-…`, `js/240` `havaIk`).

**Araç resimleri (v281, `js/622`, `gorsel/arac-1/`):** kullanıcının isteği görselliğin artması, hazır ve serbest lisanslı görsel varsa konmasıydı.
Lisansı uyan hazır modeller birkaç araçtı ve tanınan yabancı araçlardı; 17 araç aynı görünüşte bu uygulama için modellendi
(`kaynak/arac-model/`; biçimleme yardımcıları `mk.py` açık kaynaktan, lisansı içinde). Her aracın iki resmi vardır, hepsi uygulamanın kendi dosyasıdır:

- `u-<ad>.webp` üstten, 40×72 (üç kat): `html/006`'daki çizim yerinde durur, resim inince simgenin içine konur; `<use href="#u-…">` kullanan her yer
  kendiliğinden resme geçer. Yalnız ekranda gereken iner. Tuval SVG'nin içindeki resmi çizmediğinden `068` `tvCiz` resmin kendisini alır; not görseli ve
  kart çizilmeden önce `aracResimBekle` beklenir (en çok 1,5 sn).
- `y-<ad>.webp` çapraz, 3×2: listeler ve araç kartı (`aracGorsel`, `aracBas`). İnmezse yerine 620'deki siluet gelir, bir dakika sonra yeniden denenir.
  Resmi olmayan sınıfta (yaya, iş makinesi, bilinmeyen tip) siluet kalır. Konum gönderen araç yokken konvoy ekranlarında üç araç durur (`aracBos`).
- Ana ekranda, yola çıkmadan, güzergahın solunda binilecek araç durur (`#anaArac`, `anaAracYaz`); dokununca "Hangi araçtasınız?" açılır. Yalnız tipi
  bilinen ve resmi olan araçta; uzun adlarda küçülür, 350 pikselden dar ekranda ve yolda görünmez.
- Hizmet işçisi 34 resmi kurulumdan sonra arkada, yalnız eksikse indirir (`sw.js` `RESIM`); `gorsel/` altındaki listede olmayan dosyayı siler.
- Resim değişince yeni numaralı klasöre konur (`arac-2`), `ARES.V` ile `sw.js` `RESIM` birlikte değişir; eskisi depodan silinir. Yeni araç: `modeller.py` ya
  da `askeri.py` (model), `paketle.py` `BOY`, `620` (sınıf → ad), `html/006` (inene dek görünen çizim), `sw.js` `RESIM`. Nasıl üretildiği `uret.py`'nin başındadır.
- Sınama: `aracim.mjs resim` (inen, inmeyen, yeniden denenen), `depo.mjs kurulum` (hepsi bağlantı yokken de gelir).

## Şarj ve hız (v248)

- **Ağ saati** (`js/000` `agIsi`, `agTik`, `agAra`): düzenli okumalar (mesaj, araçlar, güzergâh, ana satır, hız sınırı, görev) tek
  saatten birlikte yürür, böylece telefonun vericisi uyuyabilir. Yeni düzenli istek `setInterval` ile değil `agIsi` ile kurulur.
  Aralıklar: mesaj ve araçlar 15 sn (telefon 2 dk elde değilse ve süren iş yoksa 45 sn; kendi konumunu gönderen telefonda araçlar 22 sn),
  ana satır izlerken 9 sn; yayın giderken 12 sn, dururken 25 sn.
- **Tek konum kaynağı** (`js/000` `konumIzle`/`konumBirak`, `KNM`): bütün işler tek `watchPosition`'ı paylaşır; 2 dakika yerinde duran
  telefonda izleme bırakılıp 15 sn'de bir (süren iş varken duruşun ilk yarım saatinde 5 sn'de bir, `KN_YOL`, v264: kalkışta hız ve sıradaki dönüş
  gecikmesin) konum istenir, hareket görülünce geri gelir. `watchPosition`/`clearWatch` doğrudan çağrılmaz.
- **Hız** her konumda doğrulanır (`js/000` `hizDogrula`): duran telefonda konum gezinse, telefon hız uydursa da gösterge 0'dır. Kalkışta ≈25-35 m
  sonra açılır (`hizKalkis`, v263; önceden 80-240 m boyunca 0 yazıyordu); "Yola çık" haritanın bildiği duruşla başlar (`hizSurdur`). Telefon
  yer değiştirip oturduysa (araca yürüyen, molada gezip dönen sürücü) durduğu yer yeniden öğrenilir (`hizOturdu`, v264: gösterge kalkıştan sonra yüzlerce
  metre 0 yazıyordu). Kuralı değiştirince `node sinama/hiz.mjs` (duran telefon, açılışta kayan konum, kalkış, baştan sona yolculuklar; 48 ölçüm):
  kalkışı erken gösteren kural duranı bozmamalı.
- **Örtülü harita çizilmez** (`js/040` `haritaOrtulu`): pencere, menü ya da şarj ekranı haritayı kapatınca kare döngüsü durur. Giderken
  çizim harita en çok 2 kat çözünürlükle çizilir (`vkCozunurluk`).
- **Şarj tasarruf ekranı** (`js/795`, `html/015`, `css/98`): paylaşım sürerken 5 dakika dokunulmayan telefonda harita kapanır, siyah
  ekranda hız, sıradaki nokta, varış ve kalan kalır; dokununca harita döner. Konum gönderimi sürer. Bir dakika içinde kapatılırsa bir
  sonraki 15, sonra 45 dakikada gelir. Kilit açılınca harita görünür, bekleme baştan başlar (v261: kilitli geçen süre "dokunulmadı" sayılıyor, harita
  2 saniyede kararıyordu). Elle: Tümü → Şarj tasarrufu. Satırların yeri burada da sabittir (v264; sürücünün yolda en çok gördüğü ekrandır): dönüş, radar,
  hız gelip gidince, yazı iki satır olunca öbürleri oynamaz. Hız varışla kalan yolun arasında 30 px'tir (önceden 148 px'e varıyordu), sınırda turuncu,
  üstünde kırmızı; "Haritaya dön" alt kenardadır. Aynı noktalar yanmasın diye yazılar bir saatte 8 piksellik bir çember çizer: gözle görülmez, dakikada
  bir sıçramaz. Sınama: `yonlendirme.mjs sarj`.
- **Süs animasyonu yoktur** (v264): kayma, büyüme, sayarak değişen sayı konmaz; yalnız alarm sürekli yanıp söner.
- **Harita parçaları tek depoda** (v248 kendi haritamız, v250 hepsi; `sw.js` ve `js/460` aynı düzeni kullanır, biri değişirse öbürü de):
  IndexedDB `hisar-harita` → `karo`, değer ham bayt. Anahtar: kendi haritamız `z/x/y`, `dem/z/x/y`, yer verisi `yer-2612/b/12` (yalnız sayfa okur, yazar); görüntü parçası (uydu)
  `<bölge>|<parça>` (`hisar-k2-14-612-388|World_Imagery/14/3106/4901`; bölge = eski düzendeki önbelleğin
  adı). `_kul` bölgelerin son kullanım günü (budama: `kBuda`; `KARO_UST` uygulamanın elle indirttiği en büyük haritadan küçük
  olamaz), `_goc` = 2 eski önbellekler taşındı. Önceden her bölge ayrı
  önbellekti; iPhone, önbelleklerin hepsini okumadan hiçbirine yanıt vermiyor: 49 önbellekle 4 ms olan ilk yanıt 280 önbellekle 7-9 sn
  (2026-12-22'de gerçek telefonlarda ölçüldü). Eskiler boştayken taşınıp silinir (`haritaGoc`; bitince `it_depoTam`). **Yeni özellikte
  `caches.open` ile yeni ad üretilmez.** Sınama: `depo.mjs`.
- **Hiçbir dosya tek kaynağı beklemez** (v250, `sw.js` `yaris`): telefondaki kopya 400 ms'de yanıt vermezse ağ da başlar, önce gelen
  verilir (ağ, gövdesi de tam inince); önbellek bir kez geç kaldıysa sonraki dosyalar hiç beklemez (`onbUykuda`). Çizim kitaplığı sayfa
  okunurken iner (`sablon.html` preload). Yeni sürüm yokken açılışta yalnız `version.json` istenir, sayfa yeniden inmez: sayfaya verilen
  yanıtın gövdesi bir daha okunamaz, sürüm önbellekten yeniden okunur.
- **İşçinin güncellemesi hiçbir şeyi beklemez** (v251, `sw.js` `install`/`activate`): çalışan işçi varken kurulum hemen biter, sayfa ve dosyalar
  arkada yenilenir (`statikAl`); kuruluma, etkinleşmeye ya da açılışta açık tutulan olaya önbellek/ağ bekleyen iş konmaz: tarayıcı bunlar
  bitmeden sayfayı açmayabiliyor, süren olayı olan eski işçi yerini yenisine bırakmıyor. Ölçülen (Chromium 158, önbelleği 12 sn yanıt vermeyen
  telefon benzetimi): kurulumu uzun süren v250 işçisi sonraki her açılışta baştan kuruldu, sayfa 13,8 sn bekledi; v251'de 0,5 sn. Yalnız ilk
  kurulum her şeyi bekler. Açılış süresi ölçen sınamada işçiye `evaluate` yapılmaz: işçi o zaman da her açılışta baştan kuruluyor. Sınama:
  `depo.mjs` `kurulum`.
- **Sayfa, hizmet işçisi değişirken yenilenmez** (v272). Chrome, eski işçiyi durdurduğu ≈20 ms'de gelen sayfa isteğiyle onu yeniden başlatır, yeni işçi
  beklemede kalır; uygulamanın bir sonraki açılışı o işçiye geçerken takılır, boş ekran kalır (kapatıp açınca gelir). Bu yüzden `yenile()` önce işçinin
  değişmesini bekler (730 `isciGec`, en çok 4 sn), sayfa 10 sn sonra hâlâ duruyorsa yeniden ister; beklemede kalan işçi `gec` iletisiyle uygulama açıkken
  geçirilir (`isciBak`). Sayfayı kendisi yenileyen yeni kod `yenile()` çağırır. Sınama: `depo.mjs` `gecis`.
- **Depo hatası** isteğin kendisinden okunur (`t.onerror = e => red(e.target.error)`): iPhone "yer kalmadı"yı orada bildirir, işlemin kendi
  hatası o an boştur. Yer yokken telefondaki kopya, yenisi yazılmadan silinmez.
- **Açılış**: `basla` (`js/730`) boyunca harita bir kez, `ilkDuzen`de çizilir (`RC.ilk === 1`). Açılışta ölçüm (genişlik, yer) okuyan ve
  gövdeye değişken/sınıf yazan işler art arda dizilmez: her okuma sayfayı yeniden dizdirir. Kapalı "Tümü" sayfası uyur
  (`.cekmece.uyku`, `js/560`). Telefon çizim haritayı bir kez çizdiyse WebGL denemesi yapılmaz (`it_cizim`).

## Sesli okuma: uygulamanın kendi sesi (v248)

Uyarıları, yol tarifini ve asistanı üç sesten biri okur (`it_sesTur`: `kadin` varsayılan, ölçümde en anlaşılır · `erkek` · `telefon`;
eskiden telefon sesi seçmiş kullanıcıda `it_sesAdi` ile `telefon`). Pencere: Menü → Ses seçimi (`html/350` `#ovSesSec`, `js/660`): üç kart, hız, aç/kapa;
gelişmiş ayar eklenmez.

- **Tek giriş**: `soyle(metin, anahtar, dk)` (uyarı), `sesOku(metin, bit)` (hemen; asistan), `sesKes()`, `sesHazirla(metin)` (birazdan
  söylenecek söz önceden üretilir). Sıra ve yedek mantığı `js/160`. **Uyarı sessiz kalmaz**: ses dosyaları inmemişse, motor 4,5 sn'de
  yetişmezse ya da ses bağlamı açılamazsa aynı sözü telefonun sesi okur.
- **Söyleniş** `js/158` `konusmaMetni`: sayı, saat, plaka, rütbe, kısaltma söze çevrilir; iki ses de aynı metni okur, motorda metin
  düzeltmesi yoktur. Yeni kısaltma buraya eklenir, `sinama/soylenis.mjs`'e örneği yazılır. Kurallar ülkenin bütün yol ve yer adlarında (185 bin) tarandı
  (v262): unvanlar ("Şht. Uzm. Çvş."), noktasız kısaltmalar, Roma rakamı, sıra sayısı ("25/1. Sokak"), söylenemeyen kısaltmanın harf harf okunması. Yol ve yer adı
  söz içine `soyYolAdi` ile konur: adda sayıdan sonraki nokta hep sıra sayısıdır. Cümlede "2. Araç" sıra sayısı mı, "Hız 80. Yol
  kaygan" gibi cümle sonu mu, çevresinden anlaşılır (`soySiraMi`, `SIRA`, `SIRAYA`; v264): "Hız sekseninci yol" deniyordu. Numaralı listede
  ("1. … 2. …", bilgi notu) baştaki sayı maddenin numarasıdır, sıra sayısı okunmaz.
- **Birimler** `js/160` `sozBol`: söz cümlelere, kalıp söz ek yerinden bölünür ("300 metre sonra | sağa dönün | ardından sola dönün").
  Sık geçen birimler (uzaklık, manevra, kamera ve hız uyarısı, sabit uyarılar) paketle **hazır ses** olarak iner: motor açılmadan, gecikmesiz
  çalınır; her biri birkaç kez üretilip konuşma tanımayla dinletildi, en anlaşılırı seçildi. Yönlendirme ve kamera sözleri v263'te eklendi (gerçek
  yollarda söylenen sözlerin %42'si hazırdı, şimdi %75'i; kalanı yol adları). Sabit bir uyarı metni değişir ya da eklenirse
  `ses-modeli/kaynak/hazir-sozler.mjs`'e de yazılır; yazılmazsa bozulmaz, motor üretir (ilk seferinde birkaç saniye geç). Okunacak cümle kısa kalmasın, "hız…" ile başlamasın: model tek başına "Hızınız 104",
  "Yavaşlayın" gibi sözleri anlaşılmaz okuyor ("Şimdiki hız 104", "Yavaşlayın, bu ihlal kayda geçiyor" net).
- **Model**: Pocket TTS Türkçe (WiteTech / Kyutai, CC-BY-4.0; sentetik `male_1`, `female_2`), ONNX Runtime Web 1.23.2, tek iş parçacığı.
  Dosyalar siteye konmaz: `ses-modeli/` klasörü deponun ayrı bir işlemesindedir, telefon `SES_TABAN`'dan (`js/162`, işleme sha'sı
  sabit) bir kez indirir. Liste `js/161-ses-paket.js` **üretilir**. Dosyalar değişince: yeni işleme → sha `SES_TABAN`'a →
  `node ses-modeli/kaynak/denetle.mjs intikal/kaynak/js`; eski işleme silinmez (eski sürümler oradan indirir). Yalnız hazır söz
  ekleniyorsa `hazir-ek.mjs`: sözler ayrı dosyaya yazılır (`SES_PAKET.hazir` bir sesin dosyalarının dizisidir), paketin sürümü değişmez,
  telefon yalnız onu (≈3 MB) indirir. Üretimi: `ses-modeli/OKUBENI.md`.
- **Depo**: IndexedDB `hisar-ses` → `dosya` (parçalar, anahtar sha256), `soz` (hazır sözler + son 200 söz, en çok 15 MB; gelen mesajın
  sesi saklanmaz). CacheStorage kullanılmaz.
- **Motor** (`js/163`) Blob ile modül işçisidir, ≈175 MB bellek tutar: 3 dk boş kalınca ve arka planda kapanır. Yüklenirken uygulama
  iki kez kapanırsa (`it_sesKur`) bir hafta telefonun sesi kullanılır (`it_sesAra`). `SES_AYAR` (tohum, gürültü, süzgeç) değişirse
  hazır sözler de yeniden üretilir.
- **Çalıcı** (`js/164`): parçalar akarken çalınır; ses bağlamı yalnız konuşurken çalışır. iPhone: bağlam ilk dokunuşta açılır, konuşurken
  `audioSession` "playback" olur (sessiz tuşunda da duyulur), biter bitmez "auto".
- Sınama: `node sinama/soylenis.mjs` (<1 sn) · `node sinama/akis/ses.mjs` (sahte küçük motorla gerçek indirme, denetim, saklama, çalma).

## Bozulmaması gereken sözleşmeler (sahadaki eski sürümler bunlara bağlı)

- Derlenmiş `index.html` içinde `const SURUM=<sayı>;` dizgisi birebir bulunur (eski sürüm yeni sayfayı bununla tanır).
- `version.json` biçimi: `{"v": 221, "not": "…"}`.
- Servis çalışanı önbellek adı `hisar-app-v1`; sayfa `…/intikal/index.html` anahtarıyla saklanır. `sw.js` içeriği
  bayt olarak değişmedikçe telefonlar yeni servis çalışanını kurmaz; son satırdaki sürüm bunun içindir.
- `localStorage` anahtarları (`it_*`) ve içerik biçimleri: yeni sürüm eskisinin kaydını okuyabilmelidir.
- Sunucunun (`depo.hisar2024.com/intikal/api/`: `hazir`, `hesap`, `kur`, `konum`, `bildir`, `havatr`, `uydu`) istek ve yanıt biçimleri: sahada aynı
  anda eski ve yeni sürüm çalışır. `havatr` Türkiye geneli hava tablosudur, istek konum taşımaz; `uydu` görüntü parçasını (k=i|t|p, z, x, y) getirir,
  görüntüyü sağlayana yalnız parça numarası gider.
- Güzergah satırındaki `sil: 1` ve plan satırındaki `oto` v266'da geldi: eski sürümler görmez, güzergahı güncellenene dek gösterir; satır onlar
  için geçerli kalsın diye noktalar yazılmaya devam eder.
- Seçilen yol (`gy.S`, planda `yol`) v267'de geldi: eski sürümler bakmaz, aynı yolu `gy.Y`den çizer; v254 ve öncesi en hızlı yolu çizer.
- Adres biçimleri: `#k=…` (kurulum), `#a=…` (izleme), `?v=…`; v272: `#arac` (davet), `#izle`, `#izle-<hesap kodu>` (izleme).
- Kurulum kodu ve gerçek birlik/güzergah bilgisi bu depoya konmaz.

## Bilgi güvenliği, kapalı intikal ve kendi sunucu (v272)

- **Kural: konum, mesaj, hesap ve güzergah kendi sunucumuzdan başka yere gitmez.** Yabancı servise (harita, hava, adres arama, yapay zekâ, bildirim
  aracısı, ölçüm) istek yazılmaz. `sablon.html`in başındaki bekçi (tarayıcının CSP engeli ve `fetch` sarmalı) izinli adresten başkasını durdurur, sayar
  (`window.BEKCI`: `giden`, `engel`). Sunucu adresi yalnız `js/015`, `sw.js` ve `sablon.html`de durur (`sozlesme.mjs` bakar); yeni istek
  `snIste(ad, { govde })` ile yapılır, doğrudan `fetch` yazılmaz.
- **Yabancı servisin adresi kodda da yazmaz** (v276): kodu inceleyen yalnız kendi sunucumuzu görür. Sınamadaki eski yollar ("normal mod",
  `window.__GUV_KAPALI`) adresi `sinama/dis-adresler.mjs`ten alır (`js/001` `disAdres`; uygulamada hiçbir yere gitmeyen bir ad döner). `sozlesme.mjs` yalnız
  haritanın kaynak bağlantılarına (OpenStreetMap, OpenMapTiles, Overture, Esri) izin verir, listeye yeni ad eklenmez. Gönderilen metinlere de harita
  firmasının bağlantısı konmaz: hız ihlali notunun konum izi ve rota dışı uyarısı koordinat yazar (490 `hzIzYazi`, 530).
- **Kendi sunucu** (`js/015`): `depo.hisar2024.com/intikal/api/`. Programı ve sınaması kapalı `hisar-uygulamalar` deposundadır (`depo-kilidi/ana`), buraya
  kopyalanmaz. v280'den beri tek veri sunucusudur. İstek kimliği `X-Hisar: <hesap kodu>.<oturum>` başlığıdır; onaysız hesap hiçbir satır okuyamaz.
  Kimlik yoksa istek hiç gönderilmez; sunucu oturumu tanımazsa telefon kendini bir kez tanıtır (`snTanit`) ve isteği yineler, hesap tanınmıyorsa giriş
  penceresi açılır (`snOturumDustu`).
  - **Eski sunucu 1 Ocak 2027'de telefonlara kapandı** (kullanıcının isteği: "artık sadece kendi sunucuma gitsin"): hiçbir şey almaz, oraya istek
    yazılmaz, adı kaynakta geçmez (`sozlesme.mjs` hata verir; sınamalarda oraya giden tek istek senaryoyu düşürür). `it_sunucu` ≠ 1 olan telefon eski
    sürümden gelmiştir: eski sunucunun bildirim aboneliği silinir, yenisi kurulur; konum, mesaj ve geçmiş telefonda kalır. Hesabını eski sunucudan
    bizimki ister (program oradan yalnız hesap sorar, oraya konum yazmaz); hesapların hepsi geçince bu da kendiliğinden biter.
  - Grup anahtarı (`CFG.c.k`) sunucuya gitmez: kurulum, hesabın açık anahtarıyla sarılı durur (`snSar`, `snKurulumAc`), yalnız hesabın şifresi açar.
    Başkasının hesabına, açık anahtarını konvoyun şifreli kayıtlarında kendisi duyurduysa sarılır (`snPubTamam`); sunucunun sözü yetmez.
  - Sunucu yalnız birliğin ana kurulumuna bakar. Telefonda başka kurulum kalmışsa sunucu 403 "Yetkisiz" der; uygulama kurulumu yenilemeyi sorar,
    kişi onaylayınca telefon temizlenir, birliğin kurulumu hesapla gelir (180 `yabanciKurulum`).
  - Bildirim metni telefonda şifrelenir (`snBildSifrele`), alan telefonda hizmet işçisi açar (`sw.js` `bildirimCoz`).
- **Kapalı intikal** (`js/016`, `it_kapali`; menüde `bKapali`): telefon hiçbir yere bağlanmaz. Engel sayfanın başında kurulur, bu yüzden açıp kapatınca
  uygulama yeniden açılır; süren intikal kaldığı yerden sürer. O süre `CFG.c` saklıdır (`KAPALI_C`), uygulama paylaşımsız kurulum gibi davranır: yeni özellik
  ayrıca bir şey yapmaz, bağlantı isteyen iş `kapaliUyar('…')` ile nedenini söyler. Kendi dosyaları telefondan okunur (`kapaliGetir`); harita çizimi
  `kapali://` ile sayfadan ister. Mikrofon açılmaz (sözü telefonun firması yazıya çevirir): `konusmaTanima()` kullanılır, `webkitSpeechRecognition` değil.
  Tarayıcı açılışta yalnız `sw.js`in yeni olup olmadığına bakabilir; bu istek veri taşımaz.
  - Kapalıyken `CFG && CFG.c` yanlıştır: "paylaşım var mı" demektir, "kurulum var mı" değil. Bağlantı istemeyen iş ona bakmaz ya da `KAPALI ||` der (v273'e
    dek kapalı intikalde yola çıkmadan konum okunmuyordu: haritada kendi yeri yoktu, 280 `gpsAktifOlmali`).
  - Hizmet işçisinin "kapalı" kaydı her açılışta sayfadakine eşitlenir (`kapaliIsci`): biri açık, biri kapalı kalırsa telefon sessizce susar.
  - Kapalıyken değişen güzergah bekler (150 `gzPaylasim`), paylaşıma dönünce öbür telefonlara gider. Konvoydan, paylaşımdan söz eden cümle kapalıyken
    çıkmaz: durdurma sorusu `durdurSozu()`ndadır.
  - Uydu parçası da oradan gelir; bir telefon aynı anda en çok altı tane ister (`sw.js` `uyduSirada`), paylaşılan barındırma daha çoğunu kaldırmaz.
  - **Geri dönüş:** sahibi "Önceki sürüme dön" derse sitedeki sürüm telefondakinden eskidir; telefon da ona döner (730 `surumGeriMi`; yalnız kendi
    sunucumuzda). Bu yüzden eski sürüm yeninin kayıtlarıyla açılabilmelidir: depo (IndexedDB) sürümü yükseltilmez, kayıt biçimi değişirse eskisi de okur.
- **"Bilgi güvenliği" ekranı** (`js/564`, `bGuvenlik`): bu açılışta bağlanılan yerler sayısıyla, neyin nerede durduğu, kapalı intikal, telefondaki bilgilerin
  silinmesi. **Ekrandaki her cümle komutana söylenecek sözdür: doğru olmayan ya da yalnız bir kurulumda doğru olan cümle yazılmaz.** Bir verinin yolu
  değişirse bu ekran da aynı işlemede değişir.
- **Telefondaki bilgilerin silinmesi** (`js/564` `telefonBirak`, `telefonSil`): hesaptan çıkılınca, hesap kaldırılınca ya da onayı kalkınca kurulum, güzergah,
  mesaj, geçmiş ve bildirim aboneliği silinir; harita ve uygulama dosyaları kalır. Kurulum sunucudan geri gelemeyecekse (`kurulumDonerMi`) ikinci kez sorulur.
  Yeni `it_*` kaydı, `hisar-*` deposu ya da önbellek ekleyen, silinip silinmeyeceğini `yerelTemizle` ve `telefonDepoTemizle`de belirtir; ikincisi her
  adımın sonucuna bakar: biri tamamlanmadıysa `it_temizle` durur, sonraki açılış yeniden dener.
- **Davet ve izleme linki** (`js/290`, `js/010`): linkte anahtar yoktur (`#arac`, `#izle`, `#izle-<hesap kodu>`); açan kendi onaylı hesabıyla girer
  (`hesaplaGirer`). Paylaşılan yazıya plaka, güzergah ve varış yazılmaz. Eski linkler (`#k=`, `#a=`) açılmayı sürdürür. iPhone'da davet açılınca önce ana ekrana ekletilir (bildirim ve kalıcı kayıt yalnız orada vardır). Davetle gelenin
  araç penceresi, o an başka pencere açıksa (komutan mesajının kutusu) o kapanınca açılır (480 `aracDavetSor`, v275; sınama `hesap.mjs davet`).
- **Paylaşılan yol tarifi** (510 `ytPaylas`): harita firmasının linki değil, koordinat ve MGRS yazılır; aramaya yapıştırılınca yer bulunur (514 `koordOku`).
- **Ekran açık kalır** (`js/391`): konum ancak uygulama ekrandayken gider, bu yüzden takip, araç, canlı konum, yol tarifi ya da harekât merkezi sürerken
  ekran kapanmaz. Kilidin tek sahibi 391'dir: ekranı açık isteyen yeni iş kendi kilidini almaz, `ekaGerek`e eklenir, başlayınca ve bitince
  `ekranAcikTut()` çağırır. iPhone kilidi ancak dokunuştan sonraki birkaç saniyede verir: yolda yeniden açılan uygulama onu ilk dokunuşta alır, o ana dek
  ne yapılacağı yazar. Kilidin olmadığı ya da verilmediği telefonda sessiz kısa bir video oynar (`EKA_KOR`, `EKA.red`). Ekran 5 dakika dokunulmayınca
  kendini karartır (795). Sürücüye ilk üç yolculukta "Telefonu kilitlemeyin" denir (`ekranSozu`, `it_ekranSoz`); kimseye ayrıca tembih gerekmez.
- Yapay zekâ sohbeti (`asistan` işlevi), açılış ölçümü (`acilis_olcum`) ve arka plan izleyicisi (Traccar) kaldırıldı; geri eklenmez.
- Sınama: `guvenli.mjs` (`acik, kapali, isci, yer, uydu, sinir`), `cati.mjs --bolum=ekran-acik`, `hesap.mjs davet sunucu baskabirlik`, `gecmis.mjs --bolum=hesap`. Sahte
  sunucu (`sahte-sunucu.mjs`) kendi sunucunun kurallarıyla yanıt verir: oturumsuz isteğe 401, onaysız hesaba 403, tanımadığı sorguya 400.

## Örnek sürüş (v278)

"Tümü"ndeki **Örnek sürüş** (`bOrnek`; `js/002`, `398`) gösterim ve eğitim içindir: masa başında, araç yola çıkmadan uygulama yoldaymış gibi çalışır.
Kaydırıcılı "Deneme kipi"nin yerini aldı.

- **Uygulama aynı uygulamadır, yalnız altındakiler örnektir** (`002`, betiğin en başı): kayıtlar (`localStorage`) bellekteki kopya, `hisar-mesaj`,
  `hisar-gecmis`, `hisar-bildirim` depoları `…-ornek`, saat ileri alınabilen bir saat, konum örnek araçtır. Ekranlar, hesaplar ve sesler için ayrı kod
  yazılmaz; yeni özellik örnekte kendiliğinden çalışır. Açılışta gerçek kayıtlar okunduktan sonra hiçbirine yazılmaz; "Bitir" sayfayı yeniden açar, uygulama
  bıraktığı gibidir.
- **Hiçbir şey dışarı gitmez:** veri sunucusunun adresi örnekte boştur, istek `snIste`de durur (`PAYSIZ` = kapalı intikal ya da örnek sürüş; `CFG.c` kapalı
  intikaldeki gibi saklıdır). Paylaşım isteyen yeni iş `KAPALI` değil `PAYSIZ` sorar, kullanıcıya `kapaliUyar('…')` der. Bekçi yine de bir istek
  görürse keser. Ses ve harita dosyaları uygulamanın kendi sitesinden gelir.
- **Gerçek kayda dokunan iş** (bilgileri silme, hesaptan çıkma, kapalı intikal, güncelleme) başında `if (ornekteyse()) return;` der.
- Süren intikalde açılmaz. Kayıtları ayıramayan tarayıcıda (`localStorage` değiştirilemiyorsa) örnek hiç kurulmaz, neden söylenir: gerçek kayıtlarla örnek
  gösterilmez. Güzergahı olmayan telefonda hazır bir yol (Bursa → Balıkesir) açılır.
- **Aracı 398 yürütür:** güzergahın ya da süren yol tarifinin yolunda, yolun varış hesabındaki hızıyla (100 `yolSuresi`; en çok sınırın biraz altı), virajda ve
  duracağı yere gelirken yavaşlar; konumu saniyede bir uygulamaya verir. Yalnız sınıra bakarak gidince ekrandaki varış saati gösterim boyunca yarım saat
  oynuyordu (v279). Çizginin üstünde yürüdüğü için güzergah ona göre uyarlanmaz (393 `syUygun`).
- **"İlerlet"** saati ve aracı birlikte ileri alır (sıradaki noktaya 1 km kala durur; molada on beş dakika, konaklamada kalkışa dek); yerler yoldaki aralıkla
  verildiği için geçiş saatleri, gidilen yol ve mola aynı hesapla bulunur. O sırada ses okunmaz. Duracağı yer metre olarak saklanmaz, noktanın sırası olarak
  saklanır: çizginin boyu yolda değişebilir. Bir karede, çizimin sürdüğü kadar yol gidilir (en az 50, en çok 300 ms) ve güzergah çizgileri karede bir
  çizilir (`ORN.ara`, 390 `render`): sabit 50 ms iken zayıf telefonda bir basış bir dakikayı geçiyordu (v279).
- **Konvoyun öbür araçları da örnektir (v279, `js/399`):** ana aracın geçtiği yoldan dört araç gelir ("Örnek 2 … Örnek 5"). Uygulama onları sunucudan gelen
  satırlar gibi okur (480 `araclarOku` → `orkSatirlar`); "Konvoy durumu", Harekât Merkezi, harita, sesli yanıtlar ve geride kalma haberi olağan hesaptır.
  Sonuncusu yolda bir kez durur, "İlerlet" haberinden hemen önce olağan hıza döner, sonra araç yetişir. Hızları sınırı aşmaz. Nota ve rapora girmezler
  (060 `nbKatilan`); mesaj, durum sorma, davet ve izleme linki örnekte yoktur. Konvoy ekranı ya da sorusu eklenirse 564 `ornekYok` listesine yazılır.
  Harekât Merkezi açıkken örneğin şeridi onun başlığının altına taşınır, oradan da ilerletilir.
- **Örnek olduğu hep yazar:** üstteki şerit örnek boyunca durur, bilgi notu, rapor, çizelge ve görsel "ÖRNEK" diye başlar (590, 201, 220, 070): kimse
  örneği gerçek intikal sanmasın. Yeni bir belge ya da paylaşılan yazı eklenirse o da yazar.
- Açık unutulan örnek kendiliğinden kapanır: arkada ya da (yola çıkılmamışken) dokunulmadan 10 dakika.
- Saat örnekte ileri gidebilir: gerçek süre ölçen kod `performance.now()` kullanır, `Date.now()` uygulamanın saatidir.
- Sınama: `ornek.mjs` (`yol, araclar, kayit, guvence, mola, konvoy, kapali, unutulan, bos`).

## Sunucu kuralları

Sunucunun programı ve sınaması bu depoda değil, kapalı `hisar-uygulamalar` deposundadır; canlıya ancak sahibi hisar2024.com/yayin sayfasındaki düğmeye
basınca konur. Sahada eski sürümler de çalıştığı için program uygulamadan önce değişir ve eski sürümün isteğini de anlar.

- **Bildirim aboneliği:** `bildir` işine `{kanal, jeton, abone: 1, endpoint, p256dh, auth}` gönderilir (`bildirimAbone`); sunucu aboneliği oturumun
  hesabına bağlar, hesabın son dört telefonunu tutar. Abone olmayan telefon bildirim almaz.
- **Bildirime dokunma (v248):** sunucu yalnız başlık ve metin iletir; `sw.js` `bildirimKonu` konuyu onlardan çıkarır (mesaj, hesap, form),
  açık sayfaya `{bildirim: konu}` gönderir ya da kapalı uygulamayı `#bildirim=…` ile açar, ekranı `js/618` `bildirimdenAc` açar. Bildirim
  başlığını ya da metnini değiştirirken `bildirimKonu`'yu da değiştirin (sınama: `mesaj.mjs` `bildirim`).
- **Rütbesiz giriş:** hesap rütbeyle açılmışsa ("Tnk.Tğm.Ad Soyad") ve `giris`te yazılan ad bulunamazsa sunucu, adı yazılan ad
  soyadla (önünde boşluk ya da nokta) biten tek hesap varsa `{yeniden: ad_k}` döner (aranan en az 5 harf); istemci aynı şifreyle o
  adla bir kez yeniden dener (anahtarlar kayıttaki addan türer, `hesapTuret`). `hesap` ve `kur` ikisi de böyle yapar, kurulumsuz telefonda da
  çalışır. `hesap` ve `kur` subay rütbesi olarak `Asteğm.`'i de tanır.
- **Geçici hata:** `hesap` ve `kur` o an yanıt veremezse 503 `{hata, gecici: 1}` döner. İstemci bunu
  oturumun kapanması ya da hesabın silinmesi saymamalı; oturum yalnız `oturum: 0` gelince silinir.
- **Kurulum kodu:** `hesap` işlevinin `durum` yanıtındaki `ayar` kurulum kodunu içermez; kod yalnız `kur` işlevinin
  `giris` işleminde onaylı hesaba verilir.
- **`kur` sınırları (429):** başvuru aynı bağlantıdan saatte 30, toplam saatte 120 ("yeni başvuru" bildirimi en çok
  2 dakikada bir); hatalı giriş aynı bağlantıdan 10 dakikada 20, bir hesaba günde 30. Onay bekleme yoklaması yalnız
  "reddedil" geçen iletide durur; başka iletilerde bu sözü kullanmayın.

## Sınama

`sinama/` klasöründe sahte sunucu ve tarayıcı sınamaları bulunur (ayrıntı: `sinama/README.md`).
`node sinama/yayin-oncesi.mjs` denetimlerin hepsini sırayla çalıştırır (yukarıda "Sürüm çıkarmak").
Gerçek sunucuya sınama isteği gönderilmez.

## Geri dönüş

Yayındaki sürüm bozulursa: son sağlam işlemedeki (commit) `kaynak/` içeriğini geri getirin, `surum.json`'da `v`'yi
yayındakinden BÜYÜK bir sayıya çekin (telefonlar yalnız daha büyük sürüme geçer), derleyip `main`'e gönderin. v250'den öncesine
dönerken `sw.js` ve `js/460` bugünkü hâliyle kalır: harita parçalarının hepsi IndexedDB deposundadır (`hisar-harita`), eski hizmet
işçisi orayı okumaz ve çevrimdışı harita boş kalır.

## Yayından sonra denetim

`main`'e gönderdikten sonra GitHub'ın "pages build and deployment" işinin gönderilen işlemeyi kurduğunu doğrulayın:
`gh api "repos/eminkaan9999-creator/hisar/actions/runs?per_page=20" --jq '[.workflow_runs[] | select(.name=="pages build and deployment")][0].head_sha'`
gönderilen işlemeyle aynı olmalı (depodaki öbür uygulamaların işleri de listededir; ada göre süzün). İş birkaç dakikada hiç başlamadıysa önce deponun
herkese açık olduğuna bakın ("Boyut ve trafik sınırı").

GitHub ara sıra işi bir önceki işlemenin adıyla açar (v226 ve v255 gönderildiğinde oldu). İş `main`'in yeni içeriğini alsa bile (derleme
günlüğünde alınan sha doğrudur) dağıtım eski işlemenin kimliğiyle (`pages_build_version`) yazılır; o kimlikle bir dağıtım zaten vardır, sayfa
eski sürümde kalabilir ve `main`'e yeni bir işleme gelene dek güncellenmez. İş "başarılı" görünse de yetmez: `main`'e gerçek bir işleme daha
gönderin (boş işleme değil) ve işin yeni sha ile kurulduğunu görün.
