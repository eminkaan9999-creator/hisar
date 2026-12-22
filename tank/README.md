# Hisar TEAT

Tank atış eğitim oyunu (TEAT: Tank Eğitim Atış Tertibatı). Eski adı Hisar Tank'tır; yayın adresi ve kayıt anahtarları değişmedi.
Eğitim atışları (E-1A, E-1B, E-2, E-3A, E-3B) ve muharebe atışları (M-2A, M-2B, M-3A, M-3B) tank komutanı, nişancı,
sürücü ya da tam mürettebat olarak, eğitim ya da sınav modunda oynanır. Puan safha safha 400 üzerinden hesaplanır.

Atışlar sırayla açılır: bir atış, önündeki görev 240 puanla geçilince oynanabilir. Dört rol her atışta oynanır; tankın
yerinden ateş ettiği atışlarda sürücü tankı ateş mevziine çıkarır, atış bitince bekleme mevziine indirir.
Komutan sorularında durum satırı, ateş komutunda kalkan hedefin resmi gösterilir; eğitim modunda hedefin adı da yazılır.
E atışlarında hedef sırası, hedef süreleri ve puanlar vardır; özel durumlu safhaların uygulama teknikleri oyunda yoktur.
Hedef levhaları atış genelgesindeki şekil ve ölçülerdedir (tank cephe, ZMA cephe, tank geniş cephe, kamyon cephe, helikopter, avcı) ve çöl kamuflajlıdır.
Ateş mevzii rampa, düz sahanlık ve ön siperden oluşur: tank sahanlıkta düz durur.
Komut kartları kilide bakılmadan dokuz atışın hepsi için açılır; A6 sayfalı PDF el kartı olarak tek tek ya da dokuzu birden indirilir.
Tank okulu: tank kitaplarındaki genel bilgilerden (sayısal değerler, sürücü mahalli, yürüyen aksam, bakım, silahların genel özellikleri) hazırlanmış bilgi sınavı ve bilgi kartları; sürücü mahalli alıştırması (motoru çalıştırma, tankı yürütme, park etme, stop etme); hedef tanıma. Kitap metni ve şekilleri aynen konmamıştır; silah kullanma ve atış tekniği usulleri yoktur.
Sürüşte hız kolu (P-N-L-H-R), devir saati ve hız göstergesi kitaptaki sınırlara göre gösterilir (alçak hız 16, yüksek hız 48, geri 11,3 km/saat).
Hedefler gerçek mesafede kalkar: M atışlarında her hedef, atış krokisindeki yatağında (S1-S27, SMA, H, AVCI, A) ve krokide yazan mesafededir; sağ-sol konumlar krokideki hava fotoğrafından kestirilmiştir. Tank arkası ve sürücü görünümünde hedef, tanktan o mesafede durur (arazi 2,8 km derinliğindedir); dürbün hedefi gerçek açısal boyutunda gösterir. Kuşbakışı görünüm ölçeksiz krokidir: yataklar adları ve mesafeleriyle yan yana gösterilir. E atışlarında genelgedeki TEAT krokisinin gerçek mesafe karşılığı kullanılır.
Mermi nişan alınan noktaya gider: isabet, hedefin çizilen siluetine göre sınanır; izli mermi ve vuruş o noktada çizilir. Vurulan hedef kaybolmaz, kalktığı gibi yatar. Hareketli hedefte önleme hazır değilse mermi hedefin gerisinde kalır.
Logo taburun armasıdır; uygulama içinde altına TEAT şeridi eklenir.
Görünüm Hisar 360 ile aynı dildedir: koyu petrol-lacivert zemin, altın marka rengi, turkuaz bilgi rengi, yuvarlak kartlar, Inter yazı tipi (SIL OFL, `OFL-Inter.txt`) ve "HİSAR TEAT" yazı markası.
Açılışta simülatör girişi vardır: sistem satırları (atış verileri, arazi, 3B görüntü, ses, kayıtlar) sırayla yanar, ardından operatör adı sorulur. Ad yalnız cihazda saklanır (sıralamadaki adla aynı kayıt); hesap ya da şifre yoktur. Ekrana dokunmak denetimi atlar.
Tank boyasında ton farkı, güneşte solma, kenar aşınması, akıntı izi, is ve toz; toprakta düzensiz serpili taş ve daha doğal renk vardır.
Menü kapağında oyunun 3B motoru tankı garaj zemininde döndürür; parmakla sürüklenince tank döner. 3B görüntü kapalıysa ya da cihaz desteklemiyorsa düz kapak kalır.
Oyun içi ekranlar menü kapağındaki garaj temasındadır: dürbün göstergeleri koyu levhada renkli yazıyla, dürbün çerçevesi kehribar ve mavi halkayla, takat tutamağı çelik gövde ve kehribar kenarla çizilir; sahnenin köşelerinde mavi köşe işaretleri vardır.
Motor sesi AVDS-1790 V12 dizelin devir aralığına (725-2400 devir) göre üretilir; palet sesi bakla frekansına bağlıdır. Komut kartında tank topu mühimmatı renk kodlarıyla gösterilir.
Yayın adresi: https://eminkaan9999-creator.github.io/hisar/tank/

Telefona uygulama olarak kurmak için: iPhone'da Safari → Paylaş → Ana Ekrana Ekle; Android'de tarayıcı menüsü →
Ana ekrana ekle.

## Dosyalar

- `index.html`: oyunun tamamı (çizim motoru, oyun ve veriler tek dosyada). Kaynaklardan derlenir, elle düzenlenmez.
- `ses_m2a.mp3`, `ses_m2b.mp3`, `ses_m3a.mp3`, `ses_m3b.mp3`: M atışlarının komut sesleri. `ses_e.mp3`: E atışlarının
  ortak komut sesleri. `ses_fx.mp3`: atış sesleri.
- `version.json`: yayındaki sürüm numarası.
- `sw.js`: çevrimdışı çalışma (simülatör dosyalarını cihazda saklar).
- `surus/`: simülatör (sürüş, iç mahaller, dersler).
- Simgeler, `manifest.webmanifest` ve bağlantı önizleme görseli (`og.jpg`).

## Yeni sürüm yayınlama

`index.html` içindeki `HT_VER`, `version.json` içindeki `v`, `sw.js` içindeki `V` ve `surus/` dosyalarındaki `?v=` aynı sayıdır ve birlikte artar. Açık duran simülatör
ana ekrana her dönüşte `version.json`'a bakar; sayı büyümüşse yeni sürümü kendiliğinden açar (sürüş sırasında bölmez, "Güncelle" düğmesi çıkar).

## Notlar

- Servis çalışanı (`sw.js`) yalnız çevrimdışı açılış içindir: sayfa her açılışta önce ağdan istenir, ağ varken eski kopya açılmaz; sürüm numaralı dosyalar bir kez indirilir. Her sürümde `sw.js` içindeki `V` de artar ve eski saklananlar silinir.
- Sayfa arama motorlarına kapalıdır (`noindex`).
- Atış öncesi parola konuşması bu sürümde bilerek yoktur; yazıya ve sese geri eklenmez.
- Açılan atışlar oyuncunun kendi cihazındaki en iyi puanlara göre belirlenir; daha önce oynanmış atış açık kalır.
- Oyuncunun en iyi puanları ve sıralama yalnızca kendi cihazında saklanır (`tankatis.*` anahtarları). Bu anahtarların
  adı değişirse eski kayıtlar kaybolur.

## Yazı tipleri

Arayüzde Anton ve Roboto yazı tiplerinin Türkçe alt kümeleri sayfaya gömülüdür. İkisi de SIL Open Font License 1.1 ile dağıtılır; lisans metinleri `OFL-Anton.txt` ve `OFL-Roboto.txt` dosyalarındadır.

Sürüm 25: doldurma süresi ve mühimmat sayacı (63 atım), atış sonrası toz, görüş koşulları (açık, puslu, tozlu, gün batımı; gündüz termal), telsiz disiplini, emniyet (flama durumu, kulenin ateş kes komutu, atış alanı sınırı).
Sürüm 26: telefon yatay tutulunca sahne solda, panel sağda; takat tutamağında merkeze yakın ince ayar, sapma göstergesi, avuç anahtarı (GÜÇ) lambası ve düğmelerde titreşim.
Sürüm 27: karne (oynanan atış, ortalama, son 20 atışın puan çizgisi, rol ve atış dökümü, en sık hatalar; yalnız cihazda) ve bilgisayarda oyun kolu desteği (sol çubuk nişan/sürüş, A ya da sağ tetik ateş, X lazer, Y önleme, RB görüş, LB görünüm, yön tuşları seçenek, Başlat atışı başlatır).
Sürüm 28: Seçenekler'de tuş ataması: ateş, lazer, önleme, görüş büyütme, görünüm, termal ve dört seçenek için klavye tuşu ve oyun kolu düğmesi değiştirilebilir; aynı tuş başka işlemdeyse yer değiştirir; yön tuşları ve WASD sabittir; Varsayılana dön düğmesi vardır.
Sürüm 29: oyun kolu ayarları: nişan ve sürüş çubuğu (sol ya da sağ), dikey eksen (normal ya da ters), çubuk hassasiyeti, menüde atışı başlatan düğmenin ataması ve bağlı kolun adı.
Sürüm 30: yeni rol doldurucu. Oyuncunun tankına verilen her atış komutunda komuttaki mühimmat (sabot ya da kule MTF şeridi) raftan seçilir ve «Hazır!» denir; raf sırası her seferinde değişir. Yanlış mühimmat 10, süre aşımı 20 puan düşürür; sonuç çizelgesinde doldurma satırı ve ortalama doldurma süresi görünür.
Sürüm 31: Tank okulunda sürücü parkuru. Kuşbakışı, tankın baktığı yöne dönen parkurda dokuz istasyon: kalkış, dar geçit, hendek, dik engel, yan eğim, su geçişi, hızlı yol (H), yavaşlama (L'ye geçiş), dur çizgisi. Hız kolu kuralları sürücü mahalliyle aynıdır; N'de gazla tank yerinde döner. Hatalar sonuçta listelenir, en iyi sonuç yıldızla saklanır.
Sürüm 32: ses onarımı. iPhone'da arama, kilit ekranı ya da uygulama değiştirme sonrasında ses ilk dokunuşta geri gelir; sessiz tuşu oyunun sesini kesmez (destekleyen iOS sürümlerinde); geç yüklenen komut sesi atlanmaz; motor ve palet sesi telefon hoparlöründe duyulacak şekilde güçlendirildi. Kapalı kalmış ses ayarı bu sürümde bir kez açılır.
Sürüm 33: `surus/` altında 3B sürüş simülasyonu. Sürücü, komutan ve dış görüş; akü, marş, el freni, hız kolu (P-N-L-H-R), gaz, fren ve yön kolu; on iki yaylı süspansiyon, zemini izleyen baklalı palet; sekiz istasyonlu parkur ve serbest sürüş; açık, gün batımı ve gece. Sis havanı paneli yalnız görsel sis perdesi kurar; sürüş bölümünde ateş yoktur. Tank modeline ayrıntı parçaları eklendi (`g3ek`), `surus/model.js` bu modelden üretilir.
Sürüm 34: sürüş bölümü eğitim simülatörü oldu (`surus/egitim.js`). Sekiz ders ve bir sınav, adım denetimi, dört arıza (yağ basıncı, hararet, palet, fren) ve tepki süresi, eğitmen paneli, 100 üzerinden değerlendirme raporu (hız çizgisi, izlenen yol, hata yerleri), personel karnesi (`tankatis.egitim`, yalnız cihazda), CSV ve yazdırma. Geri görüşü, uyarı lambaları, bilgisayar yerleşimi ve en yüksek görüntü ayarı eklendi. Puan ağırlıkları, süreler ve arızalardaki doğru işlemler eğitim amaçlı genel değerlerdir; birliğin talimatına göre düzenlenir.
Bilgisayarda sürücü görüşü üç boyutlu mahaldir (`surus/kokpit.js`): canlı kadranlar, uyarı lambaları, fareyle tıklanan şalterler, yön kolu ve hız kolu. Oyun kolu ayarsız çalışır; direksiyon seti için yön, gaz ve fren eksenleri Kol ayarı ekranında öğretilir (`tankatis.kol3b`). C tuşu fareyle sürüşü açar. Mahal yerleşimi temsilidir, gerçek panelin birebir kopyası değildir.
Sürüm 35: `surus/kokpit.js` sürücü bölmesini (22 parça) ve kule içini (33 parça) üç boyutlu kurar; yerleşim gerçek tankın iç fotoğraflarına bakılarak elle modellenmiştir, fotoğraf kullanılmaz. Sürüş üç periskop camından yapılır, Z ya da fare tekerleği periskoba yaklaştırır. Komuta tablosundaki şalterler, hız kolu levhası ve el freni kolu tıklanır; güç kaynağı ikaz lambası arızada kırmızı yanıp söner. `surus/mahal.js`: parça tanıma ve on soruluk sınav, sonuç `tankatis.tani` anahtarında ve karnede. Kule parçaları yalnız tanıma içindir; kullanım usulü yoktur.
Sürüm 36: uygulamanın adı Hisar Tank Simülatörü. `tank/` adresi doğrudan `surus/index.html` ana ekranını açar; eski atış uygulaması `tank/?atis=1` adresindedir ve ana ekrandaki Atış eğitimi düğmesiyle açılır. Kayıt anahtarları değişmedi. Telefonda da sürüş 3B sürücü bölmesindendir. Yeni sürüm varsa ana ekranda Güncelle düğmesi çıkar (`surus.js` içindeki sürüm sayısı da artırılır).

v37: Sürücü bölmesi baştan modellendi (`surus/kokpit.js`). Işık ve gölge önceden hesaplanıp `ic_surucu.bin` ve `ic_kule.bin` içinde saklanır; oyun sırasında gölgelendirici derlenmez, doku yüklenmez. Bölmede 360 derece bakılır; yön kolu ve hız kolu tutulup çekilir, marş basılı tutulur, akü, far, sis ve motor durdurma şalterleri ile el freni modelin üzerinden çalışır.

v38: Sürücü bölmesi M60A3 kullanma kitaplarındaki düzene getirildi. El freni kaldırıldı; park freni hız kolu P'de iken fren pedalıyla 750–900 psi basınçta kilitlenir, fren basınç manometresinden izlenir. Hız kolu kapılıdır (üstte N ve P, sağda L ve H, altta R) ve büyük kapı ekranında çekilir; kitaptaki geçiş kuralları uygulanır. Komuta tablosu ve gösterge tablosu gerçek yerleşimdedir (marş, yakıt kesme, yakıt pompaları, ana kontak, aydınlatma anahtarı, sisleme anahtarı ve ötekiler çalışır). Marş, ısıtma, kalkış ve stop usulleri derslere işlendi. Menüler plaka görünümünde yenilendi; menülerde klavye ve oyun koluyla gezilir, sürüş Esc ile duraklatılır. Kitaplardan metin ve şekil alınmamıştır; silah kullanma usulü yoktur.

v39: Kule içi üç bölmeye ayrıldı (nişancı, tank komutanı, doldurucu). Takat anahtarı ve basınç göstergesi, nişancı ve komutan takat tutamakları (kuleyi döndürür, topu yükseltir), yan el çarkı, yükseliş el pompası, stabilizasyon anahtarları, hesaplayıcı ve termal lamba denemeleri, lazer mesafe ölçücü, kule akım kutusu, kule tespit kilidi, tavan lambaları çalışır. Gündüz, termal, teleskop ve mesafe ölçücü görüşleri açılır. Ateşleme ve balistik yoktur.

v40: Kule içi sürücü bölmesi ayrıntısında baştan modellendi. Kule kabuğu dar burunlu ve arkası çıkıntılıdır; doldurucu kapağı açıktır, komutan kulesinin sekiz görüş bloğundan arazi görünür (yeni oturak: Tnk.K. kulesi). Top beşiği, kama, kovan koruyucu, cephane rafları, telsiz, hidrolik donanım ve bütün kumanda kutuları gerçek biçim ve yerlerindedir. Stabilizasyon emniyet anahtarları eklendi; mesafe ölçücünün ekranında ölçülen mesafe yazar; top yükselince üstündeki emniyet anahtarı birlikte hareket eder. Ateşleme ve balistik yoktur.

v41: Simülatör tek akışa toplandı: ana menüde görev yeri seçilir (sürücü, tank komutanı, nişancı, doldurucu), tanka binilir ve içeriden öteki görev yerlerine geçilir. Kuledeki mürettebat iç konuşmadan sürücüye emir verir (ileri, dur, geri, sola, sağa, hızlan, yavaşla); sürücü tankı kendi sürer. Sesler baştan yapıldı: V12 dizel, turbo, palet, şanzıman, kule hidroliği, yükseliş, el pompası, vantilatör, telsiz ve her kumanda türü için ayrı ses; bölme içinde yankı vardır, kayıt kullanılmaz. Vites geçişleri kitaptaki kurallara göre düzeltildi. Kuledeki bütün anahtar, düğme, seçici ve tamburalar dokunarak ya da sürükleyerek kullanılır, dokunulan parçanın adı görünür; telsizin frekans ve ses düğmeleri, doldurucu kapağı ve vantilatör çalışır. Telefonda cihazı çevirerek etrafa bakılır. Ateşleme, doldurma ve balistik yoktur.

v42: Sürücü bölmesi ve kule içi gerçek fotoğraflarla yan yana karşılaştırılarak yenilendi: beyaz parlak boya, göz hizasından ışık, daha dar ve doğal görüş açısı, kapitone çarpma yastığı, kanvas örtü, şablon yazılar, kablo ve boru demetleri. Sürücü bölmesi gerçek fotoğrafla aynı mercek izdüşümünde karşılaştırılıp sıkıştırıldı: periskoplar, göstergeler ve yön kolu sürücüye yaklaştı, yan periskoplar dışarıyı görür, pedallar büyüdü (baklava dişli fren, sekiz delikli gaz sacı), mühimmat tüpleri haki, sol duvarda hortumlar ve kayışlar, oturak haki bez; boyada zemine yakın toz, kir ve kenar aşınması vardır. Doldurucu yeri kamanın yanından geriye alındı: kulenin içi bütün olarak görünür. Kule içi gerçek kulenin çepeçevre fotoğrafıyla aynı izdüşümde karşılaştırıldı: kama geriye alındı ve beyaz kama gövdesi içinde siyah kama olarak yeniden yapıldı, beşik uzadı, kovan koruyucu alçaldı ve dolu saca çevrildi; tavandan sarkan iki kutu (komutan stabilizasyon emniyet anahtarı, sis havanı kontrol kutusu) sağ duvara taşındı; sol duvarda büyük fişek kutusu, başı dışarıda periskop kutusu, komuta kutusu ve mataralar gerçekteki sırayla dizildi; arkada petek dizili boş kovanlıklar ve dar, uzun kapitone yastık var; komutan oturağı yuvarlak minderli direk oldu, çember dişleri koyu, dikine raf boş. Kule tavanı 18 cm yükseltildi (komutan kulesi ve doldurucu kapağıyla birlikte); arka raf beş sıra ve derin kovanlıklı olarak öne alındı, kapitone yastık tavandan tabana uzanır; telsiz yükseltilmiş rafta, TTS güç konvertörü rafın altında; kule dönüş dişli grubu büyüdü ve nişancıyla komutanın arasına alındı; bütünleme silindiri ve balistik tahrik çubuğu kamanın üstünde, tavana yakın. Kulede tavana bağlı döküm gövdeler, tahrik kolları, kutuların altından geçen kablo demeti, çember boyunca hidrolik borular, el yangın söndürücüsü ve ilk yardım kutusu vardır. Sürücü tabanında kaçış kapağı, fren, gaz ve yön çubukları, mesnetler ve tahliye kolları bulunur; taban sacı daha koyudur. Dış tankta girintiler ve kutu dipleri köşe başına hesaplanan gölgeyle koyulaşır; namluda ısı kılıfı kelepçeleri, motor üstünde panjurlu kapaklar, kule yanlarında yedek palet baklaları vardır. Telefonda akıcılık: arazi parçalara bölündü, bölmeler daha az üçgenle çizilir; kare aralıkları düzensizleşirse çözünürlük ve kare hızı kendiliğinden ayarlanır. Telefonda kullanım: küçük kumandaya dokununca kutusu önce yakına gelir, ikinci dokunuşta çalışır; görev yeri düğmeleri tek sıradadır; her görev yerinde sıradaki işi söyleyen yardımcı ve kumandanın yerini halkayla işaretleyen Göster düğmesi vardır (derslerde de çalışır, sınavda yoktur). Motor sesi telefon hoparlöründe duyulacak biçimde orta frekanslarda güçlendirildi, dişli vınlaması eklendi. Uygulama bir kez açıldıktan sonra çevrimdışı çalışır (`sw.js`); yeni sürüm ana ekranda kendiliğinden yüklenir. Ateşleme, doldurma ve balistik yoktur.

v43: Dış tank modeli baştan kuruldu (`work/dis_yap.py` ile üretilir, düzeni eskisiyle aynıdır). Gövde: yuvarlak döküm burun ve eğimli ön zırh, palet üstü çamurluklar, eşya sandıkları, yivli hava temizleyiciler, panjurlu motor kapakları, arka ızgara kapakları, far koruyucuları, sürücü kapağı ve periskop başlıkları. Kule: uzun döküm gövde ve arka çıkıntı, top siperi ve kanvas körük, telemetre kulakları, sis havanları, tutamak boruları, yedek palet baklaları, arka sepet ve eşyalar, rüzgâr algılayıcı, antenler. Yürüyen aksam: lastik bandajlı çift yol tekerleri, taşıyıcı makaralar, istikamet tekeri, dişli cer tekeri. Girintiler ve kutu dipleri köşe başına hesaplanan ortam gölgesiyle koyulaşır.

v44: Tek görünüm. Atış eğitimi (`tank/index.html?atis=1`) simülatörle aynı renkleri, yazı tiplerini ve düğme biçimini kullanır (`<style id="tek">`); başlığında simülatördeki gibi "‹ Ana ekran" düğmesi vardır; ayrı açılış perdesi ve giriş formu gösterilmez (operatör adı menüdeki düğmeden değiştirilir). Oyunun içi değişmedi.
