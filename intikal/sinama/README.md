# HİSAR İntikal – sınama düzeneği (sahte sunucu + çok telefonlu akışlar)

Arka ucu (kendi sunucumuz, `depo.hisar2024.com/intikal/api/`) ve üçüncü taraf servisleri **bellek içinde** taklit eder; uygulama gerçek tarayıcıda
(Playwright/Chromium, 390×844 telefon) ağ olmadan, gerçek veriyle açılır. Gerçek sunucuya tek istek gitmez.

| Dosya | İçerik |
|---|---|
| `sahte-sunucu.mjs` | `SahteSunucu`: tablolar, sunucunun işleri, üçüncü taraf sahteleri (`sunucu.dis`), istek kaydı, `bagla(context)` |
| `dunya.mjs` | `dunyaKur`, `telefonAc`, `Telefon` ve arayüzü süren akış yardımcıları (aşağıdaki liste) |
| `ornek.sinama.mjs` | Beş uçtan uca örnek (a–e); kendi sınamanız için kalıp |
| `soylenis.mjs` | Sesli okunan yazının söylenişi (sayı, saat, plaka, kısaltma) ve birimlere bölünmesi; tarayıcısız, <1 sn |
| `sozler.mjs` | Sesli yardımcıya söylenenlerin anlaşılması: saat ve gün sözleri (söylendiği saatle), sorulara verilen cevaplar, haber cümleleri, durak ve mola yeri, yol seçimi, kısa sorular, "komutan" kim; 965 söz, tarayıcısız, ≈3 sn (`--bolum=vakit,cevap,haber,ugra,oneri,yol,kisa,komutan`) |
| `hiz.mjs` | Hız doğrulama: duran telefonda uydurma hız çıkmaz, kalkan araçta gösterge ilk 30-60 metrede açılır; tarayıcısız, ≈1 sn (`--ayrinti` ölçülen sayıları basar) |
| `yol-verisi.mjs` | Bulunulan yolun tipi ve adının haritanın kendi verisinden okunması (hız sınırı), konumun doğru yola oturması (yaka, kavşak kolu); tarayıcısız, <1 sn |
| `yol-agi.mjs` | Telefondaki yol ağı (515): uydurma kavşaklarda ve bilinen yollarda dönüş listeleri, rastgele yollar; tarayıcısız, ≈5 sn. `--liste [süzgeç]` listeleri basar |
| `yol-tarifi.mjs` | "Yol tarifi" yürürken (510, 512): uydurma ağda saniye saniye sürüş; tesis, durak, yanlış yol, dönüşte açılan telefon, saklanıp geri okunan yol (511); tarayıcısız, ≈2 sn (`--dok` söylenenleri basar) |
| `surus.mjs` | Seçilen yol sürüşün içinde (393, 394): çevre yolu, yolda eklenen durak, otoyola geçen konvoy, dönüş, ikinci intikal, geçmiş intikallerin kaydı, yolda sorulan "nereden döneceğim", sesle başlayan ve biten yol tarifi ve hızlı konvoy, kapanan uygulamada süren "Yol tarifi", durakla da kalan seçilen yol, konvoyun mola yeri, konvoydan kopan araç, sesle durak ve yol seçimi, vazgeçilen iş, takibin devri; yürüten, komutan ve katılan araç birlikte; tarayıcısız, ≈65 sn (`--bolum=cevre,durak`). Bu, `sozler.mjs`, `yol-tarifi.mjs` ve `yol-agi.mjs` `KAYNAK=<başka sürümün kaynak/js klasörü>` ile eski betiğe karşı da çalışır: yeni kuralın sınaması eskisinde geçmemelidir |
| `sanal/` | `surus.mjs`in düzeneği: `telefon.mjs` uygulamanın bütün betiğini ekransız çalıştırır (içeridekine `t.e('<js>')` ile bakılır), `dunya.mjs` sahte sunucu ve ortak saat. Saatlerce sürüş birkaç saniyede biter; görünüş burada sınanmaz |
| `cikti/` | Ekran görüntüleri (üretilir; depoya eklemeyin) |
| `yayin-oncesi.mjs` | Yayın öncesi denetim: derleme, betik, sözleşme, yukarıdaki tarayıcısız sınamalar, ses dosyalarının adresi, site boyutu (GitHub Pages 1 GB), örnekler; `--tum` bütün akışlar, `--boyut` yalnız boyut |

Bağımlılık: Node 22 + `playwright` (1.63 ile denendi; yerel `node_modules` yoksa `NODE_PATH`'teki kurulum kullanılır).
Tarayıcı indirmeyin (`playwright install` yok): kurulu Chromium kullanılır.

## Koşma

```
node sinama/ornek.sinama.mjs            # beş örnek, ≈70 sn
node sinama/ornek.sinama.mjs b          # tek örnek: a|kurucu  b|mesaj  c|intikal  d|hizli  e|arac
node sinama/ornek.sinama.mjs --liste    # örnekleri listele        --gor: tarayıcıyı görünür aç
```

Çıkış kodu: 0 geçti · 1 doğrulama tutmadı · 2 bilinmeyen örnek · 3 beklenmeyen hata. Hata anında `cikti/<örnek>-HATA-<telefon>.png`,
son 15 istek ve sunucu özeti basılır. Son koşu (v220 kopyası, 2026-12-17): `SONUÇ: 5/5 örnek geçti · toplam 72.5 sn`.

| Örnek | Ne sınar |
|---|---|
| a `kurucu` | kısa linkle kurulum, arayüzden kurucu hesabı, çıkış, yanlış şifre (401), giriş, özel anahtarın geri yüklenmesi |
| b `mesaj` | B kurulumsuz başvurur (`kur`), A arayüzden onaylar; A herkese yazar, B görür; B özelden (uçtan uca şifreli) yanıtlar, A görür |
| c `intikal` | paylaşımsız kurulum: sunucuya hiçbir şey gitmez · paylaşımlı kurulum: konum yürütülür, sunucudaki konum ilerler |
| d `hizli` | hızlı konvoy kurulur, izleme linki paylaşılır; B linki açar, konvoyun konumunu/hızını/kalan yolunu görür |
| e `arac` | araç davet linki; B aracını kaydeder (`v<kod>` satırı); A'nın "Konvoy durumu" penceresinde araç listelenir |

## Kendi kopyanı gösterme ve kapı (port)

- Varsayılan: `dunya.mjs`'in bulunduğu klasörden yukarı doğru, içinde `intikal/index.html` olan ilk klasör (depo kökü) sunulur.
- Başka kopya: `--kok=/yol/kopya/hisar` (içinde `intikal/index.html` olan klasör; yoksa sınama durur, başka kopya denenmez) ya da `HISAR_KOK=...`; kodda `dunyaKur({ uygulama: { kok } })`.
- Zaten çalışan sunucu: `--url=http://127.0.0.1:8771/hisar/intikal/` ya da `HISAR_URL=...` (sunucu açılmaz, o adres kullanılır).
- Kapı: her `dunyaKur()` uygulamayı süreç içinde `127.0.0.1`'de **işletim sisteminin verdiği boş kapıda** sunar (`http://127.0.0.1:<kapı>/hisar/intikal/`);
  koşut çalışan ajanlar çakışmaz, kapı seçmeniz gerekmez. Sabit kapı gerekirse `dunyaKur({ uygulama: { port: 8790 } })`.
  `dunya.kapat()` sunucuyu kapatır; arkada süreç kalmaz.

## Kendi sınamanı yazma: `sinama/akis/<alan>.mjs`

En kısa çalışan örnek (koşuldu, 3 sn): dünya kur → telefon aç → kendi pencereni aç → ekran görüntüsü al → kayıt ve sunucu isteğini doğrula.

```js
// sinama/akis/konvoy-durumu.mjs — koş: node sinama/akis/konvoy-durumu.mjs
import { fileURLToPath } from 'node:url';
import { dunyaKur, tarayiciAc, telefonAc, hazirHesap, menuSec, MENU, KISILER, dogrula } from '../dunya.mjs';

const dunya = await dunyaKur(); // sahte sunucu + uygulama sunucusu (boş kapı) + sınama kurulumu
const { sunucu, kurulum, kanal } = dunya;
const tarayici = await tarayiciAc();
let kod = 0;
try {
  const hesap = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true }); // kayıt/onay akışını atla
  const A = await telefonAc(tarayici, sunucu, { url: dunya.url, ad: 'A', kurulum, hesap });
  const once = sunucu.istekSay({ telefon: 'A', tur: 'rest', ek: 'v*' });
  await menuSec(A, MENU.konvoyDurumu); // kendi pencereniz: menü düğmesinin kimliğiyle (#bKd)
  await A.page.waitForSelector('#ovKd.open');
  await A.ekranGoruntusu(fileURLToPath(new URL('./cikti/konvoy-durumu.png', import.meta.url)));
  // sunucu isteği: pencere araç satırlarını (v*) yeniden okudu mu · kayıt: telefon kendini izleyen olarak (w<kod>) yazdı mı
  await sunucu.bekle(() => sunucu.istekSay({ telefon: 'A', tur: 'rest', ek: 'v*' }) > once, { aciklama: 'pencere araç listesini istemedi' });
  await sunucu.bekle(() => sunucu.satir(kanal, 'w' + hesap.c), { aciklama: 'izleyen kaydı yazılmadı' });
  dogrula(A.hatalar().length === 0, 'sayfa hatası: ' + A.hatalar().join(' | '));
  dogrula(sunucu.istekBul(k => k.engellendi).length === 0, 'taklit edilmeyen dış istek var');
  console.log('GEÇTİ');
} catch (e) {
  console.error('BAŞARISIZ:', e);
  kod = 1;
} finally {
  await tarayici.close();
  await dunya.kapat();
}
process.exit(kod);
```

Kurallar:

- **Sabit bekleme yok.** `sunucu.bekle(koşul)` (her istekten sonra sınanır), `bekle(koşul)`, `page.waitForSelector/waitForFunction` kullanın.
  Uygulamanın kendi aralıkları: mesaj yoklaması 12 sn (pencere açıkken 5 sn), izleyen konumu 6 sn, konum yazımı en az 8 sn, araç 10 sn.
- **Veriyi uygulama üretsin**: şifreleme, kanal/jeton, hesap doğrulaması sayfada yapılır; siz yalnız sayfayı sürün. `satirCoz()` yalnız doğrulama içindir.
- **Hızlı yol**: ekranınız kayıt/onay akışını sınamıyorsa `hazirHesap()` ile oturumu açık başlatın (açılış ≈1 sn). İkinci kişi: `hazirHesap(..., { profil: KISILER.surucu })`.
- Kısa linkle açılan telefon "uzaktan izle" kipinde başlar; yayıncı telefon için `depo: { it_izle: 0 }` ya da `kurulumYolu: 'yerel'` verin (`intikalBaslat` izlemeden kendisi çıkar).
- Ad denetimi "test", "deneme", "admin" gibi sözcükleri reddeder: `KISILER`'deki gibi gerçekçi (uydurma) adlar kullanın.
- Sınama sonunda: `telefon.hatalar()` boş, `sunucu.uyarilar` boş, `sunucu.istekBul(k => k.engellendi)` boş olmalı (örnek koşturucu bunu kendisi denetler).
- Yerel `confirm()`/`alert()` pencereleri kendiliğinden kabul edilir ve `telefon.diyaloglar`'a yazılır (`telefonAc(..., { diyalog: 'ret' })` ile reddedilir).

## Hazır yardımcılar (`dunya.mjs`)

| İmza | Ne yapar |
|---|---|
| `dunyaKur({ sunucu?, kurulum?, uygulama?: { kok, port, url }, ...sunucuSecenekleri })` → `{ sunucu, kurulum, kanal, url, kapat }` | sahte sunucu + uygulama sunucusu + tanıtılmış kurulum |
| `kurulumUret({ birlik, noktalar, kanalli = true, iletisim })` → `{ cfg, kimlik: { jeton, kanal }, kisa: { id, anahtar, kod, dosya }, tamKod }` | sınama kurulumu (`it_cfg`), kanal/jeton, kısa link; `kanalli: false` → paylaşımsız |
| `kurulumTanit(sunucu, kurulum)` | kısa link dosyası, ana kanal ve `kur`'un vereceği kodu sunucuya tanıtır (`dunyaKur` çağırır) |
| `tarayiciAc(secenekler?)` → `Browser` | başsız Chromium |
| `telefonAc(browser, sunucu, { url, ad, kurulum, kurulumYolu: 'link'\|'yerel'\|'yok', linkEki, hesap, depo, konum, konumIzni, konumKipi, serviceWorkers, vektorHarita, diyalog, ac, baglam, bagimsiz, dis, isaret, yer })` → `Telefon` | mobil bağlam + sayfa; sahte sunucuya bağlar; konum benzetimi; hata toplar; uygulama hazır olana dek bekler; `isaret`: haritadaki ışık, radar, karakol listesi (varsayılan boş; `{ isik, radar, karakol }` sahte, `'gercek'` uygulamanın dosyası); `yer`: yer listesi (varsayılan boş; `yer-dosyasi.mjs` biçiminde sahte yerler `[{ ll, tur, marka, ad, yon, oto … }]`, dosya adı alan işlev ya da `'gercek'`) |
| `hazirHesap(sunucu, kurulum, { profil, kurucu, yetkili, sifreDogrulama })` → `{ c, ad, oturum, profil, depo }` | hesabı sunucuya doğrudan ekler; `telefonAc(..., { hesap })` ile oturum açık başlar |
| `menuSec(telefon, id, { yol = 'kimlik', zorla = false })` | menü öğesini düğme kimliğiyle (`#bKd` …) tetikler; görünmüyorsa doğrudan `click()`; `yol: 'cekmece'` → "Tümü" yaprağından |
| `pencereKapat(telefon, id?)` · `anaEkran(telefon)` | açık pencereyi kendi kapatma düğmesiyle kapatır · hepsini kapatıp ana ekrana (yolda, izlerken ve yatayda haritaya) döner |
| `haritaAc(telefon)` · `panelAc(telefon)` | ana ekrandaki haritayı tam ekran açar (harita düğmeleri, yaprak ve yer çipleri orada görünür) · haritayı ve alttaki yaprağı açar |
| `hesapOlustur(telefon, { profil, sifre })` → `{ durum: 'acildi'\|'bekliyor'\|'hata', ileti }` | "Hesap oluştur" formunu doldurur, gönderir (kurulum varsa `hesap`, yoksa `kur` işlevi) |
| `kurucuKur(telefon, { profil, sifre })` → hesap + `{ sifre, girisAdi }` | arayüzden hesap + `sunucu.kurucuAta` + açılmasını bekleme |
| `basvur(telefon, { profil, sifre })` → `{ girisAdi, ad, sifre }` | başvuru yapar, "onay bekleniyor" ekranını doğrular |
| `hesaplarAc(telefon)` | "Hesaplar ve izleyenler" penceresini açar, listenin yüklenmesini bekler |
| `hesapKarari(telefon, adParcasi, 'onayli'\|'red'\|'yetkiVer'\|'yetkiAl'\|'sil')` · `basvuruOnayla(telefon, adParcasi)` | yönetici telefonunda hesap kararı; istek kaydını döndürür |
| `onayBekle(telefon)` → `it_hesap` | "Durumu kontrol et"e basar, hesabın onaylanıp uygulamanın açılmasını bekler |
| `girisYap(telefon, { ad, sifre })` → `{ durum, ileti }` · `cikisYap(telefon)` | arayüzden giriş · çıkış |
| `kurulumKoduGir(telefon, kod)` | "Kurulum kodum var" → kodu girer |
| `mesajlarAc(telefon)` · `sohbetAc(telefon, kime = '')` | Mesajlar penceresi · sohbet (`''` = Konvoy – herkes; ad parçası = özel sohbet, gerekirse rehber aramasıyla) |
| `mesajGonder(telefon, metin, { kime })` → istek kaydı (`ek: 'c<kimlik>'`) | yazar, gönderir; sunucuya yazılmasını ve kendi akışında görünmesini bekler |
| `mesajBekle(telefon, metin, { kime, zamanAsimi = 20000 })` | metnin o telefonda, o sohbette görünmesini bekler |
| `intikalBaslat(telefon)` · `intikalDurdur(telefon)` · `izlemedenCik(telefon)` | "İntikali Başlat" / durdur / "uzaktan izle"den çık |
| `konumYurut(telefon, { dan, a, hiz = 22, adim = 1000, sure = 20000, kadar })` → `{ konum, yol, kosul }` | konumu gerçek zamanlı yürütür (m/sn); `kadar` koşulu doğru olunca durur |
| `hizliKonvoyKur(telefon, { varis, tip, plaka, personel, linkPaylas = true })` → `{ ad, izlemeLinki }` | Menü → Hızlı konvoy; varışı arar, başlatır, izleme linkini yakalar |
| `hizliKonvoyAc(telefon, { varis, … })` → yol satırları · `hizliYollar(telefon)` · `hizliArac(telefon, { tip, plaka, personel })` · `yerSec(telefon, ad)` | hızlı konvoyun ekranı "Yola çık"a basmadan · bulunan yollar · araç satırı · açık arama penceresinden yer seçme |
| `aracOlarakKatil(telefon, { plaka, tip, gorev, tur, varis, komutan, tel })` → istek kaydı (`ek: 'v<kod>'`) | araç formunu doldurur, kaydeder |
| `konvoyDurumuAc(telefon)` · `konvoydaAracBekle(telefon, metin, { zamanAsimi })` → satır metni | "Konvoy durumu" penceresi · listede aracı bekler |
| `izlemeDurumu(telefon)` → `{ izliyor, sonKonum, hiz, varisSaati, kalan, sure }` | harita üstü göstergeler |
| `bekle(kosul, { zamanAsimi = 15000, aralik = 100, aciklama })` · `dogrula(kosul, ileti)` | koşul yoklama · doğrulama (tutmazsa hata fırlatır) |
| `satirCoz(kurulum, veri)` · `mesafe([e,b], [e,b])` · `istekOzeti(kayit)` | şifreli satırı çözer (doğrulama için) · metre · tek satır özet |
| `SECICI` · `MENU` · `KISILER` · `ORNEK_NOKTALAR` · `gorunenAd(p)` · `girisAdi(p)` | seçiciler · menü düğmesi kimlikleri · örnek personel · örnek güzergah · ad biçimleri |

`depo` varsayılanları: `it_kbKime` ("kimseye") ve `it_kucuk: 0` (alttaki panel olağan boyda: içindekiler sınanır; uygulamada küçük başlar, onu sınamak için `null` verin).

`konumIzni`: `true` (varsayılan; izin verilmiş) · `false` (istekler "izin yok" hatası alır, izin kaydı "denied") · `'sor'` (izin hiç sorulmamış ilk açılış: izin kaydı "prompt", ilk konum isteği "İzin Ver" sayılır; istek sayısı `window.__sinamaKonum.istek`).
`bagimsiz: true`: ana ekrana eklenmiş uygulama gibi açılır (`navigator.standalone`); iPhone kullanıcı ajanıyla birlikte iPhone'un ana ekran kipini sınar.

`Telefon`: `page`, `context`, `ad`, `diyaloglar`, `konsolHatalari`, `sayfaHatalari` · `git(hash)`, `adresAc(adres)`, `yenile()`, `yenilenmeBekle(eylem)` ·
`konumAyarla(enlem, boylam, { dogruluk, hiz, yon })`, `konumHatasi(kod)` · `depoOku(anahtar)`, `hesap()`, `acikPencereler()`, `toast()` ·
`paylasilanlar()`, `paylasilanLink()` (başsız tarayıcıda "Paylaş" yakalanır) · `ekranGoruntusu(dosya)`, `istekler(suzgec)`, `hatalar()`, `kapat()`.

`SahteSunucu` (sınama yüzü): `istekler` (kayıt: `{ no, telefon, tur: 'islev'|'rest'|'dis'|'eski', ad, islem, kanal, ek, yontem, yol, durum, govde, yanit, engellendi?, kesildi? }`),
`istekBul(suzgec | işlev)`, `istekSay`, `sonIstek`, `bekle(kosul, { zamanAsimi, aciklama })` · `satir(kanal, ek = '')`, `satirlar(kanal, onek)`, `hesaplar(kanal)`,
`hesapBul(kanal, adVeyaKod)`, `tablo` · `hesapEkle`, `kurucuAta`, `onayAyarla`, `aboneEkle`, `ayar`/`ayarYaz` · `bildirimler`, `uyarilar`, `ozet()`, `sifirla()` ·
`ariza({ tur, ad, islem, kez, durum, govde, kes, gecikme })` (hata/kesinti enjekte eder) ·
`meydanlar`/`meydanKoy` (hava tablosundaki ölçümler) · `kanalSiki = true` (gerçeği gibi yalnız birliğin kurulumuna bakar).
Üçüncü taraflar `sunucu.dis`: `ayar.{karo,vektor,osrm,hava,yer,overpass,ntfy,kutuphane}` = `'sahte'|'kes'|işlev`, `hava`, `yerler`, `overpassOgeleri`, `ntfy` (konu → iletiler).

## Arayüz yeniden kurulurken: neye bağlı?

**Kalıcı (kimlikle bulunur; bu kimlikler korunursa yardımcılar değişmeden çalışır):**

- Açılış: `window.__hazir === 1` ve `#acilis` öğesinin kalkması.
- Menü düğmeleri (`MENU`): `#bKonvoyIzle #bGorev #bHizli #bDuzenle #bKd #bHm #bHz #bCanli #bRapor #bAyar #bProfil #bIzl #bBildM #bYon #bAracDavet #bAracKatil`.
  `menuSec` düğmeyi kimliğiyle bulur; görünürse tıklar, değilse `click()` ile tetikler (çekmece/menü nasıl görünürse görünsün). Düğmenin `hidden` olması "bu kullanıcıya kapalı" sayılır.
  Hepsi "Tümü" yaprağındadır (v248, `#cekmece`): gruplu simge ızgarası (`.menu-grup[data-grup] .satir`), iç içe sayfa yoktur; `#bKd` görünmez.
  "Yola çık" seçimi `#ovYolaCik [data-satir]`, "Konvoyu izle" → `#ovKd` (sınaması: `akis/kapilar.mjs`).
- Hesap: `#ovHesap #hsAd #hsSifre #hsSifre2 #hsGiris #hsKayit #hsDur #hsBekle #hsBekleMetin #hsDurumB #hsKodVar #hsRutbe #hsSinif #hsAdi #hsSoyadi #hsBl #hsTk #hsGorev` · `#kur #kurKod #kurBtn` · `#ovIzl #hsListe #kimDegis`.
- Mesaj: `#ovMsj #msjSohbetler #msjKonusV #msjAkis #msjGir #msjGonder #msjGeri #msjYeniB #ovYeniS #ysAra #ysL`.
- Ana ekran: `#bStart #bIzle #hBirlik #toast` · izleme: `#kmtSon #nhV #neVar #neKm #neSure`.
- Hızlı konvoy (v267, "Yol tarifi"nin ekranında): `body.ytKon #ytNok #ytEkle #ytOzet .yt-sec[data-no] #ytAracSec #ytKay #ytGit` · araç ve personel `#ovHizli #hzTip #hzPl #hzPer` · `#ovHizliOk #hzPaylasIzle` · araç: `#arcKatil #ovArac #arcPl #arcTipAra #arcGorev #arcTur #arcVaris #arcKom #arcTel #arcKaydet #arcAyril #ovGorev` · konvoy durumu: `#ovKd #kdIc`.
- Yerel depo anahtarları: `it_cfg it_hesap it_oturum it_ecdh it_takip it_izle it_rol it_hizli it_gorev it_sonFix it_vkSorun`.

**v220 görünümüne bağlı (sınıf adı, metin ya da düğüm sırasıyla bulunur; arayüz değişince uyarlanacak):**

| Yardımcı | Bağlı olduğu şey |
|---|---|
| hepsi (pencere bekleme), `Telefon.acikPencereler` | "pencere açık" = `.ov` öğesinde `open` sınıfı (`#ovKd.open` …) |
| `pencereKapat`, `anaEkran` | kapatma düğmesi: yeni pencere sözleşmesindeki `.p-kapat` / `[data-kapat]`, yoksa v220'nin `.psX`, `.mx`, `[aria-label=Kapat]` düğmeleri; görünür düğme yoksa uygulamanın `pencereKapat(id)` işlevi. "En üstteki pencere" = en büyük `--kat` (yoksa DOM sırasında son `.ov.open`). Çekmece: `#cekmece.acik`; kapatmak için sırayla `#ckKapat` → çekmece içindeki `[data-kapat]` → `window.cekmeceKapat()` → `#cekPerde` |
| `menuSec(..., { yol: 'cekmece' })`, `cekmeceAc`, `menuSayfaAc`, `menudeAra` | alttaki "Tümü" düğmesi `#anaMenu` (v248) → yaprak `#cekmece.acik` → özellik; `menuSayfaAc` grubu görünür yere kaydırır; Gelişmiş `#menuGelismis > summary`; arama `#ckAra` (hep görünür); yalnız aramada çıkan özellik (`.menu-ek`, v256) adı yazılarak bulunur. Varsayılan yol bunlara bağlı değildir; yalnız tetiklemeden önce (varsa) açık yaprağı yukarıdaki sırayla, açık pencereleri `open` sınıfını kaldırarak kapatır |
| `mesajlarAc` | ana ekranın "Mesajlar" düğmesi `#altNav .anB[data-k=msj]` |
| `hesapOlustur`, `girisYap` | sekmeler `#hsSek button[data-k=giris\|kayit]`; seçim kutularının değerleri görünen metinlerdir (`'Yzb.'`, `"1'inci Bölük"`, `'Sürücü'`); birlik listesi yüklendi işareti: `#hsBl` içinde birden çok `option`; sonuç: `#hsDur` metni "…" ile bitiyorsa sürüyor, pencere kapandıysa açıldı |
| `hesapKarari`, `basvuruOnayla` | satırlar `#hsListe .hsS` **ad metniyle** süzülür; düğmeler `.hsB button[data-k=<karar>]`, onaylı satırda önce `.hsYon`; "Yükleniyor" metni |
| `sohbetAc`, `mesajGonder`, `mesajBekle` | sohbet satırları `#msjSohbetler .hmS[data-th]`, rehber satırları `#ysL .hmS[data-c]` (ikisi de **ad metniyle**); balonlar `#msjAkis .bal`, kendi balonu `.bal.ben` (**mesaj metniyle**); `#msjKonusV[hidden]` |
| `sarjdanCik` | siyah şarj ekranı `#sarjE` (v248; paylaşım sürerken 5 dk dokunulmayınca, sahte saatle ileri sarınca da açılır): yardımcılar önce ona dokunur |
| `intikalBaslat`, `intikalDurdur`, `izlemedenCik` | alttaki panelin ana düğmesi `#anaYol` (v242: "Yola çık" / "Durdur" (onay kutusu `#onE`) / "İzlemeyi bırak", sınıfları `.stop` `.birak`); durum için gizli `#bStart.stop` ve `#bIzle.on` sınıfları |
| `hizliKonvoyKur`, `hizliKonvoyAc` | varış arama penceresinden seçilir (`#ovAra`, `#mAra`, `#mAraSon [data-is=sec]` **yer adıyla**); yollar bulununca `.yt-sec` satırları (bulunamadıysa `.bildiri`); uygulamanın sayfayı kendisinin yenilemesi |
| `aracOlarakKatil` | seçim değerleri `'Sürücü'`, `'konvoy'`; kayıttan sonra (hareket izni yoksa) `#ovGorev` penceresinin açılması |
| `konvoydaAracBekle` | satırlar `#kdIc .kdS` (**plaka/ad metniyle**) |
| `izlemeDurumu` | `body.komutan` sınıfı |
| `ornek.sinama.mjs` doğrulamaları | arayüz metinleri: "Şifre yanlış", "Kurucu" rozeti (`#ckHes`), "Son konum: saat …", "1 Araç" |

Seçicilerin çoğu `SECICI`'de toplanmıştır; arayüz değişince önce onu, sonra bu tablodaki yardımcıları uyarlayın. Sahte sunucu arayüzden bağımsızdır.

### Ortak dosyalar kimin, bir yardımcı bozulursa ne yapılır?

`sahte-sunucu.mjs`, `dunya.mjs`, `ornek.sinama.mjs` ve bu dosya **ortaktır**: bir ekran alanını yeniden kuran kişi/ajan bunları değiştirmez
(herkes aynı anda değiştirirse birleştirilemez). Kendi alanının sınamaları `sinama/akis/<alan>.mjs` (gerekirse `<alan>-<konu>.mjs`) dosyalarındadır.

Alanın yeni işaretlemesi yukarıdaki tabloda adı geçen ortak bir yardımcıyı bozuyorsa:

1. Yardımcıyı **aynı ad ve imzayla** `sinama/akis/<alan>-yardimci.mjs` içinde yeniden yazın; bulabildiğiniz her yerde kimliğe (`#…`) ve
   `data-*` niteliğine tutunun, sınıf adı ve görünen metne değil.
2. Kendi sınamanızda ortak olanı değil bunu içe aktarın (`import { mesajlarAc } from './mesaj-yardimci.mjs'`); geri kalan her şeyi `../dunya.mjs`'ten alın.
3. Teslim raporunda "İstekler" başlığı altında hangi yardımcıyı neden yeniden yazdığınızı belirtin. Birleştirme sırasında bu sürüm `dunya.mjs`'e taşınır.

Başka alanların ekranları sizin kopyanızda henüz eski işaretlemededir; onların yardımcıları kopyanızda çalışmaya devam eder.
Çıktı klasörleri (`cikti/`, `akis/cikti/`) depoya eklenmez.

## Taklit edilenler

| Uç | İşlemler (istek kaydındaki `islem`) | Notlar |
|---|---|---|
| `GET konum` (`tur: 'rest'`) | `oku` | oturum ister (401 `{oturum: 0}`), onaysız hesaba 403; `kanal=eq.…\|like.…*`, `select=veri,t,kanal`, `t=gt.\|lt.`, `order=t.desc\|asc` (yoksa ek sırası), `limit` en çok 1000; başka sorgu 400 ve `uyarilar`'a düşer |
| `POST konum` | `yaz`, `sil`, `kurucuSil`, `kurucuHepsiSil` | oturum ister; `v…`/`w…` satırını yalnız sahibi yazar; jeton denetimi (403 `yetkisiz`), ek kalıpları, boyut sınırı (413), yazanın silme anahtarı |
| `hesap` | `durum`, `birlik`, `profil`, `ayarKaydet`, `sarKaydet`, `liste`, `karar:onayli\|red\|sil\|yetkiVer\|yetkiAl`, `kayit`, `giris` | ad kuralları, onay ve yetki zinciri, oturumlar, yöneticiye bildirim |
| `kur` | `birlik`, `kayit`, `giris` | kurulum kodu olmadan başvuru; onaylıya hesabına sarılı kurulum (`sar`), sarılmamışsa kısa kurulum kodu döner |
| `bildir` | `abone`, `gonder` | gönderimler `sunucu.bildirimler`'de birikir (`hedef`, `haric`, `alicilar`); şifreli gelen metin `bildirimAnahtari` ile açılır |
| `havatr`, `uydu`, `hazir` | | hava tablosu (yakın meydan `sunucu.meydanlar`); uydu görüntüsü 404; `hazir` her zaman hazır |
| eski sunucu (`tur: 'eski'`) | | 1 Ocak 2027'de kapandı: her isteğe 503; uygulama tek istek gönderirse koşu düşer (`dunya.mjs`) |
| üçüncü taraf | karo (256×256 ızgara PNG; `'1x1'` seçilebilir), vektör karo (504), OSRM (düz çizgi), Open-Meteo (sabit hava), Nominatim/Photon (12 şehirlik sözlük), Overpass (boş), ntfy (saklar; `poll` verir) | ses modeli dosyaları (raw.githubusercontent.com) bilerek kesilir (`kesildi`); `dis.kutuphane` ile yanıt verilebilir; tanınmayan her sunucu engellenir (`engellendi`) |

Uygulama kökeninde yalnız iki şeye dokunulur: `k/<kimlik>.txt` kısa link dosyası sahte kurulumla yanıtlanır ve belgedeki ana kanal sabiti sınama kanalına çevrilir (bellekte; dosyalar değişmez).

## Protokol özeti (istemci ↔ sunucu)

- Kurulum `it_cfg = { u: birlik, p: [[gidiş kodu, dönüş kodu, ad, açıklama, enlem, boylam, mola], …], c: { k, t }, n: { kk, ak, tel } }`; `c.k` = base64 32 bayt grup anahtarı, `c.t` = ntfy konusu. `c` yoksa kurulum paylaşımsızdır: sunucuya hiçbir şey yazılmaz.
- `jeton = sha256hex(c.k + '|gonder')`, `kanal = sha256hex(jeton).slice(0, 24)`; sunucu `sha256(jeton)`'ın kanalla başladığını denetler.
- İçerik uçtan uca şifreli: AES-256-GCM (anahtar `c.k`), satır = `base64(iv[12] + şifreli + etiket)`, düz metin JSON. Sunucu içeriği göremez.
- Her istekte `X-Hisar: <hesap kodu>.<oturum>` başlığı vardır (`hesap` ve `kur` dışında zorunlu).
- Yazma: `POST konum { kanal, jeton, veri, ek, silh? }`. Okuma: `GET konum?select=veri,t&kanal=eq.<kanal><ek>` ya da `kanal=like.<kanal>c*&order=t.desc&limit=80`.
- `ek` son ekleri (tablo anahtarı `kanal + ek`):

| `ek` | Satır | İçerik (çözülmüş) |
|---|---|---|
| `''` | konvoyun konumu | `{ y, p, g, e, it, sil, kk, va, ll, sp, t, sc, sad, sb }` (`ll` konum, `sp` hız m/sn, `p` ilerleme m, `sc`/`sad` yayıncı) |
| `g` | güzergah | `{ pv, pts, n }` |
| `w<kod6>` | izleyen kaydı (uygulamayı açan her hesap yazar) | kişi bilgisi ve açık anahtar; rehber buradan dolar |
| `v<kod6>` | araç | `{ c, ad, plaka, tip, gorev, tur, varis, pub, kom, tel, ll, sp, acc, hd, t, dur0, ayril }` |
| `c<kimlik10>` | mesaj | `{ id, t, kim: { ad, c, cz, pub }, rol, txt }`; özelde `txt` yok: `to` + `oz: { iv, ct }` (ECDH P-256 + AES-GCM) |
| `p` `f` `k` `r` `h` + `<kimlik10>` | plan · form şablonu · dolu form · fotoğraf · hız ihlali | — |
| `m`, `a` | eski tek mesaj / cevap | — |
| `dn` öneki | deneme kanalı | aynı ekler `dn` ile başlar |

- Hesap: `doğrulama = PBKDF2-SHA256(şifre, 'hisar-auth|' + kanal + '|' + küçük harfli ad, 150000)`; sunucu bunu kendi tarafında bir kez daha (PBKDF2) özetleyip saklar. Kayıt → `onay: 'bekliyor'`; kurucu ya da zincirdeki yönetici `karar` verir; telefon `durum`'u yoklar.
  Kurulumu olmayan telefon `kur` işlevine başvurur (ana kanal); onaylanınca `kur/giris` hesabına sarılı kurulumu verir (sarılmamışsa kısa kurulum kodunu), telefon açar ve `hesap/giris` yapar.
  Kurucu işareti ve `kur`'un vereceği kod gerçekte veritabanında elle ayarlanır → sınamada `sunucu.kurucuAta()` / `kurulumTanit()`.
- Kısa link `#a=<8 onaltılık>.<base64url anahtar>`: uygulama `k/<kimlik>.txt` dosyasını indirip anahtarla çözer. Kodun sonuna `.arac` eklenirse araç daveti (`it_rol = 'arac'`), `.izle-<kod>` eklenirse belirli aracı izleme linki olur.
- Canlılık: yayıncı aynı şifreli gövdeyi `ntfy.sh/<c.t>`'ye de gönderir; izleyen ayrıca sunucuyu 6 sn'de bir yoklar.

## Bilinen sınırlar

- **Çıkış yarışı (v220'de uygulama hatası)**: çıkış anında süren bir `hesap/durum` (ya da `profil`) isteği yanıtlanınca eski hesap yerel depoya geri yazılıyor (`hesapDurumKontrol`: `await` sonrasında `store.set('it_hesap', h)`). `cikisYap` bunu yakalar ve yük altında ara sıra örnek (a)'yı düşürür; hesap alanı düzeltince kalkar.
- **Ana kanal yaması**: kurulumsuz başvuruda istemci doğrulamayı gömülü `VARS_KANAL` sabitiyle tuzlar; `bagla()` bunu yalnız **belge (HTML) yanıtında** değiştirir. Sabit ayrı bir `.js` dosyasına taşınır ya da adı değişirse yama tutmaz (`sunucu.uyarilar`'a düşer) ve örnek (b)'nin başvuru adımı çalışmaz; kurulumlu akışlar etkilenmez.
- **Kurucu ve kurulum kodu** arayüzden atanamaz (gerçekte de öyle): `kurucuKur`, `sunucu.kurucuAta`, `kurulumTanit` bunu sınama tarafında yapar.
- **"Hesapsız intikal"** v220'de yalnız paylaşımsız kurulumda mümkündür ve o durumda sunucuya hiçbir şey yazılmaz; paylaşımlı kurulumda "İntikali Başlat" hesap ister. Bu yüzden örnek (c) iki parçalıdır.
- **Konum**: sayfadaki `navigator.geolocation` denetlenebilir bir sahteyle değiştirilir (`konumKipi: 'sahte'`). Chromium'un kendi benzetimi her konum değişiminde dinleyicilere önce "konum alınamadı" hatası yolluyor ve yeni dinleyiciye konum vermiyor. Uygulama 70 m/sn üstü sıçramaları yok sayar: `konumYurut` gerçekçi hızla, gerçek zamanda yürütür (konum sınamaları 10–25 sn sürer).
- **Canlı itme yok**: ntfy `sse` akışı tek seferlik boş yanıttır; izleyen ekran 6 sn'lik yoklamayla güncellenir.
- **Web Push yok**: başsız tarayıcıda abonelik kurulamaz; `sunucu.bildirimler` her gönderim girişimini kaydeder. Alıcıları görmek için `sunucu.aboneEkle()` ya da `dunyaKur({ otoAbone: true })`.
- **Paylaş penceresi**: `navigator.share` yakalanır (`telefon.paylasilanLink()`); gerçek paylaşım penceresi açılmaz.
- **Hizmet işçisi kapalı** (`serviceWorkers: 'block'`): çevrimdışı önbellek/güncelleme akışları sınanmaz. Vektör harita kapalıdır (karo haritası; `vektorHarita: true` ile denenir).
- **Sadeleştirmeler**: bütün hesaplar baştan sunucudadır (gerçeğinde eski sunucuda kalmış hesabı program telefonun ilk isteğinde alır); uydu görüntüsü ve kota yoktur. Gerçek ses modeli yüklenmez: öbür sınamalarda telefonun sesi okur, `akis/ses.mjs` küçük bir sahte paket ve motorla bütün yolu dener.
- Kısa link dosyası istekleri (`k/<kimlik>.txt`) istek kaydına yazılmaz. Doğrudan `menuSec` yolu, çekmecenin kendi ek gizleme kurallarını (ör. intikal sürerken "Araca katıl") uygulamaz.
- Sahte sunucu gerçek kaynaklarla karşılaştırılarak yazılmış bağımsız bir uygulamadır; gerçek sunucu değişirse elle eşitlenmesi gerekir.
