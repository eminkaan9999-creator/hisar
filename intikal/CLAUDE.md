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
3. **Yayın öncesi denetim (zorunlu):** `node sinama/yayin-oncesi.mjs` (≈2 dk: derleme, betik, sözleşme, site boyutu, beş
   uçtan uca örnek). Menüyü, gezinmeyi ya da birden çok alanı değiştiren sürümde `--tum` ile bütün akış sınamaları da
   (≈25 dk). **Geçmeyen sürüm `main`'e gönderilmez.** Göndermeden hemen önce `main`'i çekip üstüne birleştirin (başka
   oturumlar da gönderiyor olabilir) ve denetimi birleşmiş hâlde yeniden çalıştırın.
4. `main` dalına girince telefonlar kendiliğinden güncellenir (aşağıya bakın). Kullanıcıdan bir şey istenmez.

## Boyut ve trafik sınırı (GitHub Pages)

Yayınlanan site deponun bütün dosyalarıdır (yalnız `intikal/` değil). GitHub Pages'te site en çok 1 GB olabilir, aylık
trafik ≈100 GB'tır; aşılırsa GitHub siteyi sunmayabilir: yeni telefonlar uygulamayı açamaz, güncelleme gelmez. 2026-12-19'da
arazi verisi (`harita-tr/dem`, ≈69 MB) eklenince site ≈952 MB oldu, bunun ≈823 MB'ı `harita-tr/`: 950 MB çizgisinin
üstündedir. 2026-12-19 v238 ile çevrimdışı arama dizini (`harita-tr/ara/dizin.json.gz`, ≈3,4 MB), yol ağı (`harita-tr/yol/ag.bin.gz`, ≈18,7 MB; telefonda gzip açılır) ve yazı okuma (`lib/ocr`, ≈12,5 MB) eklendi: site ≈990 MB. **Yeni veri eklenmez;** ilk iş büyük veriyi küçültmek ya da başka yere taşımaktır. Harita, arazi ya da başka
büyük veri eklemeden önce ve sonra `node sinama/yayin-oncesi.mjs --boyut` çalıştırın. Denetim siteyi yayındaki `main` ile
(önce `git fetch`) karşılaştırır: 950 MB'yi aşan sitede siteyi büyüten sürüm geçmez; büyütmeyen sürüm (yalnız kod) geçer,
sonda uyarı yazılır. Güvenli modda her telefon kurulumdan sonra kendiliğinden Türkiye genelini 10. kademeye kadar (≈49 MB),
güzergâh koridorunu ve bulunduğu yeri ayrıntılı (13–14. kademe) indirir (v242; önceden bütün Türkiye 12. kademeye kadar, ≈240 MB:
iPhone'da ≈200 önbellek, ≈30 bin parça açılışı ≈10 sn yavaşlatıyordu; fazlası telefonlardan bir kez silinir, `haritaFazlaSil`).
Kendiliğinden inen paketi büyütmek aylık trafiği telefon sayısıyla çarpar ve iPhone açılışını yavaşlatır.

## Ana ekran ve menü düzeni (v246)

Ana ekranda yalnız durum satırı, harita (hız, varış, "konumum") ve dört büyük düğme vardır (`html/010-ana-ekran.html` `#altNav`,
`js/560` `anaYolYaz`/`anaYolTikla`); başlıkta "Menü" (`#anaMenu`). İlk düğme bu telefonda süren işi durdurur: intikal ("Durdur",
onaylı `startStop`), konvoydaki araç (`aracBirak`, kendisi sorar), canlı konum ("Durdur", onaylı `canliDurdur`); yalnız konvoy
izleniyorsa "İzlemeyi bırak". Hiçbiri yoksa "Yola çık": güzergah hazırsa intikali başlatır, değilse (biten intikalde de)
`yolaCik` seçeneklerini açar. Öbürleri "Konvoyu izle" (`konvoyuIzle`), "Bilgi notu", "Mesajlar". Kalkan düğmeler (Gidiş/Dönüş
`#yG/#yD`, `#fAsist`, `#fKatman`, `#fBildir`, `#gpsSerit`, `#bStart`, `#bIzle`, `#bMesaj`, `#msjSerit`, arşiv kartının seyrek
düğmeleri, yakınlaştırma) belgede durur, yalnız CSS ile gizlidir (`30-cati.css` "Sade ana ekran"): betikler onlara bağlıdır,
durum sınıfları (`#bStart.stop`, `#bIzle.on`) güncel kalır. Durum değişince sahipleri `anaYolYaz()` çağırır (390, 090, 370,
480, 330). Ana ekrana yeni düğme eklenmez.

Menü tek ekrana sığan on büyük kutudur (`html/100-menu.html` `#menuKutu`, `css/30-cati.css`, `js/560`); uzun liste kullanıcıya
"veri tabanı gibi" geldiği için v246'da kalktı, geri getirilmez. Yolda bildir ve Sesli asistan kutuları işi doğrudan açar; öbürleri
(Yeni intikal, Konvoy, Harita, Konumum, Kişiler, Formlar, Raporlar, Ayarlar) aynı yerde kısa bir sayfa açar (`.menu-grup`:
kutunun `data-sayfa`sı = sayfanın `data-grup`u; `menuSayfa`). Sayfada tek satır varsa kutu onun işini doğrudan yapar, satırı kalmayan
sayfanın kutusu görünmez. "‹ Menü", geri tuşu ve Esc kutulara döndürür; menü her açılışta kutularla başlar. Arama başlıktaki
büyüteçtedir. Sayfadaki sayı rozetleri kutuda toplanır; konum paylaşılırken Konumum kutusu "Paylaşılıyor" der.
Satır eklerken: uygun sayfaya konur, `.satir-alt`ta ne işe yaradığı bir satırla yazılır, `MENU_AD`/`MENU_ARA`ya eklenir. Yeni kutu
açılmadan önce 360×640 ekranda kutuların kaydırmadan sığdığına bakın (`cati.mjs` `gorunum` denetler). Satır kimlikleri eskisiyle
aynıdır; `#bKd` menüde görünmez (yerini Konvoyu izle aldı), kimliği durur. Role göre yer değiştiren yalnız Bilgi notu biçimidir
(`MENU_KOMUTAN`): komutan olmayanda Gelişmiş'te. Güzergah hazır değilken ana düğme role göre kısa seçimi açar (`yolaCik`,
`YOLA_CIK`): komutan hızlı konvoy, güzergah, araç ekle, bu telefon bir araçta, izinli intikal; öbürleri bu telefon bir araçta,
izinli intikal; tek seçenek kalırsa iş doğrudan açılır. "Konvoyu izle" Konvoy durumunu açar; uzaktan izlemeyi yalnız başka bir
telefon intikali şu an yürütüyorsa (ana satır son 30 dakikada başka cihazdan yazılmış) kendiliğinden başlatır.

**Komutan telefonu konvoyu kendiliğinden izler** (v244, `js/560` `konvoyOtoIzle`): kurucu, onay yetkilisi ya da subay/astsubay
(`menuKomutanMi`) telefonu boştayken (kendi intikali, araç, canlı konum, izleme, biten intikal görünümü, açık pencere ya da menü
yokken) ana satırı açılıştan 4 sn sonra (730 `basla`), öne gelince ve 2 dakikada bir okur; satır son 5 dakikada başka cihazdan
yazılmışsa ve intikal varmamışsa izleme sessizce açılır (`it_izleOto` = intikalin başlangıç damgası `sb`). Kendiliğinden açılan
izleme varıştan 30 dk sonra, 6 saat yayın gelmeyince ya da son yayın bu telefonunsa kapanır. Kullanıcı izlemeyi bırakırsa (402
`bIzle`) `it_izleBirak` = o intikalin damgası: aynı intikal için yeniden açılmaz, yeni intikal yine açılır. Sınamalarda komutan
telefonu, başka telefonun süren intikalinde açılışta izleme kipine geçer (`kapilar.mjs` `oto-izle`).

## Yol kaydı, arka plan konumu ve satır alanları (v239)

- `it_yolKaydi` (`js/285`): kabul edilen her konumdan (intikal, canlı konum, araç, haritanın GPS kipi) hareketin kısa özeti;
  güzergâhsız harekette de bilgi notu (`js/365`) bundan dolar. Tek giriş `yolKaydiEkle(ll, t, acc, sp)`: hata atmaz,
  yinelenen ve sonradan gelen eski konumları kabul eder.
- Canlı konum ve araç satırları (`'v'+c`) iki isteğe bağlı alan taşır: `yk` (yol özeti, en çok ≈1 KB) ve `ia` (kişinin arka
  plan konumu okuma anahtarı, sha256). Ana yayın (`durumYuku`) da `ia` taşır. Eski sürümler bu alanları okumaz.
- Arka plan konumu (`js/230`, Traccar → `izci`): kişisel kimlik `'hisar-' + jeton.slice(0,24) + '-' + hesap kodu` (DENEME'de
  sonuna `-dn`). Kurulumun eski kimliği de okunur; sunucu hava bildirimi için yalnız onu bağlar. İzleyen telefon, 60 sn'den
  eski satırların konumunu `izci`'den okur. Uygulama, paylaşım başlayınca Traccar'ı tek dokunuşla kurmayı bir kez önerir.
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
  Sınamalarda varsayılan "kimseye"dir (`dunya.mjs`); soruyu sınamak için `depo: { it_kbKime: null }`.
- **Konum kapalı** (`js/302`): konum isteği "izin yok" (kod 1) dönünce ya da izin kaydı "reddedildi" deyince gövdeye
  `konumKapali` sınıfı konur; ana ekranda gizli `#gpsSerit` yalnız bu durumda kırmızı görünür, dokununca telefona göre (iPhone /
  Android / bilgisayar) adımlar açılır (`konumIzinYardim`). Konum gelince ya da izin kaydı değişince kendiliğinden kalkar.
  iPhone'da ana ekrana eklenen uygulama (`BAGIMSIZ`) Ayarlar'da kendi adıyla görünmez ve Ayarlar'ı açamaz; iOS 26'dan beri bazı
  iPhone'lar bu uygulamalara konumu sormadan reddediyor (Safari'de çalışır, silip yeniden eklemek düzeltmiyor). Pencere orada
  telefonun konumunu, "Konum ve Gizliliği Sıfırla"yı (veri silmez) ve "Adresi kopyala" ile Safari'de kullanmayı (hesapla giriş)
  yazar; Safari sekmesinde sayfayı yenileme ve Safari ayarlarını (v243). Konum isteyen yeni kod `konumIzle`'yi (000) kullanmalı; doğrudan
  `getCurrentPosition` kullanan yer, kod 1'de `konumIzinYok()` çağırmalıdır.
- **İlk konum isteğinden önce açıklama** (v243, `js/302` `konumIzinHazir`): haritanın GPS kipi (280 `gpsKontrol`) konumu
  kendiliğinden ilk kez istemeden önce, bu telefonda konum hiç alınmamışsa (`it_konumIzin` yok) ve izin kaydı "verildi"/"reddedildi"
  demiyorsa bir kez "Birazdan telefon soracak: İzin Ver'e dokunun" penceresi (`#ovKonumOn`) çıkar; başka pencere ya da menü açıkken
  beklenir, pencere nasıl kapanırsa kapansın konum o an istenir (`it_konumOn`: bir daha gösterilmez). Kullanıcının başlattığı işler
  (Yola çık, canlı konum…) bekletilmez. Sınamada bu durum `konumIzni: 'sor'` ile kurulur; varsayılan telefonlarda çıkmaz.

## Bilgi notu görseli (v244)

`js/070` `gorselHazirla`: paylaşılan görsel haritada seçili türle çizilir (`gorselTur`: Uydu, Harita, Gece; "oto" saate göre).
Uydu: Esri görüntüsü ve yolları (güvenli modda `uydu` aracısı); yer adları karodan değil telefondaki listeden Türkçe yazılır (v247:
Esri'nin yazılı katmanı İngilizceydi). Harita/Gece: vektör harita ekran dışı bir MapLibre ile (güvenli modda yerel `harita-tr/`);
olmazsa uydu; hiçbiri gelmezse altlıksız çizilir ve il/ilçe adları telefondaki listeden yazılır. Görsele haritanın kaynağı yazılmaz
(kullanıcının isteği, v247); kaynak yazısı uygulamadaki haritanın köşesinde durur ve oradan kaldırılmaz (haritaların kullanım koşulu). Önce altlıksız çizim gösterilir, altlık gelince yenilenir; tam gelen altlık aynı çerçeve için saklanır (`GH`), WebGL
bağlamı tükenmesin diye indirmeler sırayla. Bütün nokta adları yazılır (çakışan ad ikinci halkaya, çizgiyle), varışa ilçesi eklenir.
Sınama: `not.mjs` görseli yeniden tasarlandığı için eski örnekle karşılaştırmaz (`TUVAL_YENI`).

## Yer adları ve bilgi notunun başlığı (v246)

Notun başlığı (OLAY) nereden nereye olduğudur: `js/060` `intikalAdi`/`rotaAdi` → "Çıkış – Varış İntikali" (aynı yere dönen
güzergahta en uzak durak araya yazılır). Yalnız planda "İntikalin konusu" ya da notta "Olay" elle yazıldıysa o geçerlidir; hızlı
konvoyda ad sorulmaz. Güzergah üstündeki telefonda "Başka olay" da bu başlıkla açılır (`js/365` `rotaOlayi`).

Güvenli mod herkeste açıktır ve **uydu açıkken çizim harita yüklü değildir** (`VK.m` boş): `yerelYerAdi` o zaman hiç ad vermez. Yer
adı isteyen kod bu yüzden `js/484` `yerAdiYerel` (ilçe merkezinin 4 km içinde ilçe, yoksa yüklü harita, yoksa arama dizini `js/515`
`yaYakinYer`, yoksa en yakın ilçe) ya da eşzamanlı `ilceAdi` kullanır. Yer arayan her kutu ve sesli asistan (`asYerBul`; "en yakın hastane":
`asYakinYerel`) güvenli modda telefondaki dizini kullanır (`yaAra`, `yaYakinTur`); "adres araması kapalı" denmez. Noktanın adı ekranda `noktaAdi`/`ad(k)` ile yazılır (`js/050`): telefonun koyduğu
genel ad ("Konum 39.6…", "Seçilen nokta", "Nokta 3") yerine en yakın ilçe görünür. Sınama: `guvenli.mjs` 11.

## Çıkış noktası (YÇN) bulunulan yerdir (v247)

Kullanıcı kuralı: YÇN, intikale başlanan yerdir. `js/392`: hazır güzergahın çıkışı başka yerdeyse "Yola çık"ta (390 `startStop` →
`cikisHazirla`) güzergahın ilk noktası bulunulan yere taşınır ve bütün telefonlara gider. 5 km'den yakında sorulmaz, uzakta bir kez
sorulur; bulunulan yer varış noktasıysa dönüş yönü açılır; araç güzergahta gidiyorsa (geç basıldı) çıkış değişmez; başka telefonun
yürüttüğü ya da kullanıcının düzenleyemediği güzergaha dokunulmaz. Konum yoksa ilk iyi konumda bakılır (`CS.cikisBak`, `onFix`).
Elle: notta "YÇN burası olsun" (`#notYcn`), "Güzergahı düzenle"de "YÇN bulunduğum yer olsun" (`#dzBasB`), planda "Bulunduğum yerden
başla". Dünden yarım kalan intikal sessizce sürdürülmez, sorulur (`yarimEski`).
Nokta haritada, notta ve raporda kendi koordinatında çizilir (050 `noktaYeri`; yola oturtulmuş yeri değil) ve güzergah çizgisi
çıkışın kendisinden başlar (`rotaBirlestir`). Konum isteyen yer telefonun eski (önbellek) konumunu kabul etmemelidir: iPhone ilk
yanıtta saatler önceki konumu verebilir (300 `benimKonum` 30 sn'den eskiyi almaz). Sınama: `cikis.mjs`.

## Araç simgeleri (v245)

Simge ve siluet aracın tipinden `js/620` `aracGorSinif` ile seçilir (`aracTipIk` → `aracIk`, `aracSVG`): Transit/panelvan,
kamyonet, pikap, arazi aracı, binek, ambulans, tank… ayrı; otobüs yalnız otobüs, midibüs, minibüs; tipi yazılmamış ya da
bilinmeyen araç genel araç (kamyon) alır. `aracSinif` (bilinmeyen = otobüs) yalnız hız sınırı sınıfı içindir (640
`benimSinif`), simgede kullanılmaz. Ana konvoyun simgesi (konvoy durumu, Harekât Merkezi, üst hat `#hatBus`) `js/530`
`kendiTip`/`anaAracIk`: araç telefonunda kendi aracı, yoksa bilgi notundaki ilk aracın tipi, o boşsa araçların ortak tipi;
bilinmiyorsa konvoy simgesi. Plan ve bilgi notu araç tipini kendiliğinden doldurmaz ("Seçilmedi"; metinde "plakalı araç");
hızlı konvoyda araç tipi sorulur (`#hzTip`).
Yeni simge `html/005-ikonlar.html`'e elle eklenir (üretici betik depoda yok).

## Bozulmaması gereken sözleşmeler (sahadaki eski sürümler bunlara bağlı)

- Derlenmiş `index.html` içinde `const SURUM=<sayı>;` dizgisi birebir bulunur (eski sürüm yeni sayfayı bununla tanır).
- `version.json` biçimi: `{"v": 221, "not": "…"}`.
- Servis çalışanı önbellek adı `hisar-app-v1`; sayfa `…/intikal/index.html` anahtarıyla saklanır. `sw.js` içeriği
  bayt olarak değişmedikçe telefonlar yeni servis çalışanını kurmaz; son satırdaki sürüm bunun içindir.
- `localStorage` anahtarları (`it_*`) ve içerik biçimleri: yeni sürüm eskisinin kaydını okuyabilmelidir.
- Sunucu (Supabase edge işlevleri: uydu (v238; güvenli modda uydu karosu aracısı, GET k=i|t|p&z&x&y, Esri'ye yalnız karo numarası gider; kaynağı Supabase'de), konum, hava, havatr, kur, asistan, izci, hesap, osm, bildir; havatr = güvenli mod için Türkiye geneli
  hava tablosu, GET, istek konum taşımaz, tablo `hava_tablo` 90 dk'da bir yenilenir; kaynağı depoda değil, Supabase'de) istek/yanıt biçimleri:
  sahada aynı anda eski ve yeni sürüm çalışır.
- Adres biçimleri: `#k=…` (kurulum), `#a=…` (izleme), `?v=…`.
- Kurulum kodu ve gerçek birlik/güzergah bilgisi bu depoya konmaz.

## Sunucu kuralları (Supabase)

Sunucu işlevlerinin kaynağı bu depoda değil, Supabase'tedir. Değiştirmeden önce yayındaki kaynağı okuyun ve
`verify_jwt: false` ile yeniden yükleyin; kaynaktaki anahtarları bu depoya kopyalamayın.

- **Bildirim aboneliği:** Uygulama `push_abone` tablosuna yalnız `kanal, endpoint, p256dh, auth` ekleyebilir (409 =
  zaten kayıtlı, başarı sayılır); tabloyu okuyamaz, değiştiremez, silemez. Bildirim yalnız `bildir` işlevine
  `{kanal, jeton, abone: 1, endpoint, c}` ile eşlenmiş (`dogrulandi`) aboneliklere gider. Bu eşleme (`aboneBagla`)
  kaldırılırsa telefonlar bildirim almaz.
- **Rütbesiz giriş:** hesap rütbeyle açılmışsa ("Tnk.Tğm.Ad Soyad") ve `giris`te yazılan ad bulunamazsa sunucu, adı yazılan ad
  soyadla (önünde boşluk ya da nokta) biten tek hesap varsa `{yeniden: ad_k}` döner (aranan en az 5 harf); istemci aynı şifreyle o
  adla bir kez yeniden dener (anahtarlar kayıttaki addan türer, `hesapTuret`). `hesap` işlevi bunu yapar; istemci (v243) `kur`
  yanıtındaki `yeniden`i de işler; `kur` (2026-12-21'den beri) de aynı yanıtı (200, `{yeniden, hata}`) verir, kurulumsuz telefonda da
  çalışır. Eski istemciler `kur`un bu yanıtında yalnız `hata` metnini gösterir. `hesap` ve `kur` subay rütbesi olarak `Asteğm.`'i de
  tanır.
- **Geçici hata:** `hesap` ve `kur`, veritabanı anlık yanıt vermezse 503 `{hata, gecici: 1}` döner. İstemci bunu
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
yayındakinden BÜYÜK bir sayıya çekin (telefonlar yalnız daha büyük sürüme geçer), derleyip `main`'e gönderin.

## Yayından sonra denetim

`main`'e gönderdikten sonra GitHub'ın "pages build and deployment" işinin gönderilen işlemeyi kurduğunu doğrulayın:
`gh api "repos/eminkaan9999-creator/hisar/actions/runs?per_page=1" --jq '.workflow_runs[0].head_sha'` gönderilen
işlemeyle aynı olmalı. GitHub ara sıra bir önceki işlemeyi yeniden kurar (v226 gönderildiğinde v225'i kurdu); o zaman
sayfa eski sürümde kalır ve `main`'e yeni bir işleme gelene dek güncellenmez.
