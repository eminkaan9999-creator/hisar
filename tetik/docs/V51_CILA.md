# HİSAR TETİK – sürüm 51: baştan sona elden geçirme

- **Tarih:** 23 Aralık 2026
- **Dal:** `tetik-v51` (v50'nin üstünde)
- **Uygulama sürümü:** 51 (önceki 50)
- **Kapsam:** Yeni özellik yok. Uygulama baştan sona tarandı; bulunan hatalar düzeltildi, göze batan ve kalabalık duran
  yerler sadeleştirildi. Yalnız web sayfası değişti (`tetik/src/app.html`); Android ve iPhone uygulamalarının yerel kodu ve
  sensör yazılımı aynı.

## 1. Nasıl tarandı

| Yöntem | Kapsam | Sonuç |
|---|---|---|
| Derleyici denetimi (TypeScript, `checkJs`) | Sayfadaki betiğin tamamı (≈6.400 satır) | 296 bulgu; hepsi tür gürültüsü. Tanımsız ad, yazım hatası, erişilemeyen kod yok. |
| Ekran görüntüsü taraması | 65 ekran ve pencere; koyu ve aydınlık tema; 390×844, 320×568, yatay 844×390 | 1. bulgu; sadeleştirme listesi (3. bölüm). 320 pikselde yana taşan ekran yok. |
| Rastgele dokunma ("maymun") | 14 tohum, 5.700 adım; boş, kayıtlı, deneme ve sensörlü durum; 320–1024 piksel | Sayfa hatası, bozuk yazı, kapanmayan pencere, taşma yok. 7., 11. ve 12. bulgular. |
| Bozuk kayıt denemesi | Kayıtlı ayarlar, oturumlar ve atışlar rastgele bozuldu (6 tohum, 515 deneme) | 2. bulgu. Düzeltmeden önce ilk 30 denemenin 3'ünde ekran çöktü ya da "NaN" yazdı; düzeltmeden sonraki 485 denemenin hepsinde uygulama açıldı ve bütün ekranlar çizildi. |
| Metin taraması | Yol tarifleri, hitap, noktalama, eksik Türkçe harf, teşhis ve ders metinleri | 3–6., 8–10. bulgular. |

## 2. Bulunan hatalar

| # | Bulgu | Düzeltme |
|---|---|---|
| 1 | **Analiz › Atış grubu grafiğinde atışlar görünmüyordu.** "Atışların yarısı" dairesinin dolgusu noktaların üstüne çiziliyordu; dolgu rengi sürüm 46'dan beri saydam olmadığı için dairenin içindeki bütün noktaları örtüyordu (iki temada da). | Dolgu noktaların altına, çerçeve üstüne çizilir. |
| 2 | **Kayıtlı veri bozulmuşsa uygulamanın bölümleri çöküyordu.** Ör. montaj ayarı `null` ise Sensörler, ayar sayfaları ve oturum; gruplar dizi değilse Gruplar ve Takım atışı; bozuk bir atışta ekranda "NaN". Oturum listesi dizi değilse uygulama hiç açılmıyordu. | Güvenli yükleme: `mergeGuvenli` (türü varsayılanla uyuşmayan değer alınmaz), `ayarTemizle` (atıcılar, gruplar, seçmeli ayarlar, sayı sınırları, montaj, lazer, takım kayıtları), `oturumTemiz` (bozuk oturum alınmaz, skoru olmayan atış atılır). Yedekten içe aktarma da aynı denetimden geçer. Sağlam veri değişmez. |
| 3 | 15 yazı, artık olmayan **"Sensör sekmesi"**ne yönlendiriyordu (bildirimler, ders, teşhis önerisi). | "Menü › Sensörler". |
| 4 | Beş yol tarifi gerçek menüyle uyuşmuyordu ("Gelişmiş › Görünüm", "Ayarlar › Gelişmiş › Atış algılama" …). | Gerçek adlar: "Ayarlar › Görünüm", "Ayarlar › Gelişmiş ayarlar › …". |
| 5 | Hitap karışıktı: uygulama "sen" derken en çok kullanılan alıştırmanın (Serbest Antrenman) talimatı, Kontrol Merkezi'nin boş hali ve Hisar 360 yazıları "siz" diyordu. | Her yerde "sen". |
| 6 | Tanıtım dersi, oturum ekranını eski haliyle ("Skor halkası, kırmızı dilimler") anlatıyordu. | Bugünkü hedef kâğıdı görünümü anlatılır. |
| 7 | Yedek indirilirken sayfaya 0,8 saniyeliğine görünür, boş bir bağlantı ekleniyordu. | Bağlantı görünmez eklenir. |
| 8 | Ayarı olmayan alıştırmanın ayar sayfasında işlevsiz bir "Varsayılana dön" düğmesi vardı. | Düğme yalnız ayarı olan alıştırmada çıkar. |
| 9 | Aynı uyarı iki türlü yazılıyordu ("Önce süren oturumu durdur / bitir"); tarih iki biçimde gösteriliyordu ("20 Kas 2026 - 19:47" ve "… · 19:47"). | Tek yazım, tek tarih biçimi. |
| 10 | Bir teşhis önerisinde dilbilgisi hatası ("kıpırdatmamayı çalış"). | "kıpırdatmamaya çalış". |
| 11 | Kamera kapalıyken Lazer ayarlarındaki ve Kamera ekranındaki yakınlaştırma düğmeleri hiçbir şey yapmıyor gibi görünüyordu (görüntü yokken yakınlaştırma görülmez). | Düğme nedenini söyler: "Önce kamerayı aç." |
| 12 | Seslendirmesi olmayan bir cihazda "Sesi dinle" ve "Dinle" düğmeleri sessiz kalıyordu. | "Bu cihazda seslendirme yok." bildirimi. |

## 3. Sadeleştirmeler

- **Kontrol Merkezi:** giriş yapılmamışken "Hisar 360 hesabıyla giriş yap" çağrısı en alta alındı; üstte cihazlar, hızlı başlat
  ve son oturum kaldı. Giriş yapılmışsa hesap satırı yerinde durur.
- **Başlamadan önceki ekran:** "Hedef:" ve "Talimatlar:" etiketleri kalktı (kalın amaç satırı, altında talimat). Bu hafta hiç
  atış yoksa boş "Bu hafta · Skor – · Atış 0" satırı gösterilmez.
- **Silahını seç:** listeler öbür listeler gibi yuvarlak grupların içinde.
- **Ayar sayfalarının başlıkları** satır adlarıyla aynı yazılır ("Sesli geri bildirim", "Eğitim programı" …).
- **Cihaz Yönetimi:** iki satıra taşan "Kalibrasyon ve yön" düğmesi "Kalibrasyon" oldu.
- **Eğitim:** "Takım atışı" satırının açıklaması tek satıra indi.

## 4. Bilerek dokunulmayanlar

- Alt çubuktaki beş sekme ve Menü'deki yedi satır (sürüm 46'nın gezinti tasarımı; geniş ekranda yan menü aynı listeyi kullanır).
- Ayarlar'da başlıkların seçimi göstermesi ("Sol El", silahın adı).
- Kamera ekranındaki CamS3 kurulum adımları.
- Yatay tutulan telefon: bütün ekranlar çalışıyor ve düğmeler görünüyor, ama oturum ekranında hedef küçük kalıyor ve skor için
  kaydırmak gerekiyor. Ayrı bir yatay düzen bu sürümde yapılmadı.

## 5. Testler

- **Yeni:** `bozuk_veri_testi.js` (24 bilinen bozulma, 40 tohumlu rastgele bozulma, sağlam verinin değişmediği, bozuk yedek),
  `cila_testi.js` (metinler, başlıklar, alıştırma ayarları, Kontrol Merkezi sırası, başlamadan önceki ekran, silah listesi,
  indirme bağlantısı, sessiz kalan düğmeler).
- **Eklenen denetim:** `analiz_testi.js` (atış noktaları dairenin dolgusunun üstünde).
- **Güncellenen:** `takim_testi.js`, `saat_testi.js` (yeni yazılar); `alistirma_testi.js` (yük altında oynayan par süresi
  denetiminin üst sınırı 0,9 → 1,4 sn; par süresi 2 sn).
- Yeni iki test `hepsi.sh`'a ve `tetik-testler.yml`'deki WebKit işine eklendi.
- **Testler hatayı yakalıyor mu?** Düzeltmeler tek tek geri alınıp testler yeniden çalıştırıldı: güvenli yükleme geri
  alınınca `bozuk_veri_testi` 3, oturum onarımı geri alınınca 5 denetimde; atış grubunun çizim sırası geri alınınca
  `analiz_testi` 1 denetimde; cila değişikliklerinin sekizi (başlıklar, silah listesi, "Varsayılana dön", Hisar 360 kartının
  yeri, "Bu hafta" satırı, indirme bağlantısı, yakınlaştırma uyarısı, seslendirme uyarısı) geri alınınca `cila_testi`
  dokuz denetimde başarısız oldu.

## 6. Denenemeyenler

- Gerçek sensör, gerçek telefon ve gerçek atış: bütün denemeler sahte sensörle, tarayıcıda ve iPhone simülatöründe yapıldı.
- "Hatasız" bir kanıt değildir: tarama, bulunabilen hataları buldu; sahada çıkabilecek donanıma bağlı sorunlar görülemez.
