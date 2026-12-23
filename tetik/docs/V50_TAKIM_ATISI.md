# HİSAR TETİK – sürüm 50: takım atışı

- **Tarih:** 23 Aralık 2026
- **Dal:** `tetik-v50` (v49'un üstünde)
- **Uygulama sürümü:** 50 (önceki 49)
- **Kapsam:** Bir grup atıcının tek telefon ve tek sensörle sırayla attığı "takım atışı". Yalnız web sayfası değişti
  (`tetik/src/app.html`); Android ve iPhone uygulamalarının yerel kodu ve sensör yazılımı aynı.

## 1. Neden

Gruplar ve atıcılar uygulamada zaten vardı, ama birlikte atmak zahmetliydi: her atıcıdan önce Ayarlar'a girip atıcıyı
elle değiştirmek gerekiyordu; unutulursa oturum başkasının adına kaydediliyordu. Sıralama da yalnız geçmiş oturumların
ortalamasından çıkıyordu; "bugünkü atış"ın sonucu ve komutana gidecek bilgi notu elle hazırlanıyordu.

## 2. Nasıl çalışıyor

1. **Eğitim › Takım atışı** (ya da grup sayfasındaki "Takım atışı başlat"). Kurulumda grup (ya da "Tüm atıcılar"),
   alıştırma (Değerlendirme Testi: 10 atış; Serbest Antrenman: kişi başı 5/10/15/20), katılanlar ve sıra seçilir.
   "Karıştır" sırayı rastgele dizer. En az iki atıcı gerekir. Son seçim hatırlanır.
2. **Sıra listesi.** Kim attı, kim sırada, kim bekliyor; ana düğme "Sıradaki: <ad>". Bir ada dokununca o atıcının
   sırası açılır (sıra atlanabilir); atmış birine dokununca "Yeniden atsın" sorulur.
3. **Atıcının sırası.** Başlamadan önceki ekranda atıcının adı büyük yazılır ve (ses ayarı "Skoru söyle" ya da
   "Skor ve hata" ise) "Sıradaki atıcı: …" diye duyurulur. Uygulama o atıcıyı kendiliğinden seçer: oturum onun adına, onun eliyle (sağ/sol) kaydedilir. Atış sayısı
   dolunca oturum kendiliğinden biter. Alt çubuktaki düğme "Sıradaki: <ad>" olur; son atıcıdan sonra "Takım sonucu".
   Kuru tetik güvenlik uyarısı her sırada (silah el değiştirirken) yeniden çıkar; adı örtmesin diye aşağıda durur.
4. **Takım sonucu.** Takım ortalaması (bütün atışların ortalaması), atıcı ve atış sayısı, en sık görülen hata ve
   sıralama. Atmayanlar listenin sonunda "Atmadı" olarak durur. Kayıtlar Gruplar sayfasında "Takım atışları" altında
   saklanır (en çok 30 tur).
5. **Bilgi notu.** Sonuç sayfasındaki "Bilgi notu hazırla" birlik biçiminde düz metin üretir; kopyalanır ya da paylaşılır:

   ```
   Komutanım Müsaadenizle;

   OLAY: Tabanca ile kuru tetik takım atışı (Hisar Tetik)
   OLAY YERİ: <kullanıcının yazdığı yer>
   OLAY TARİHİ: 230922 ARA C 26
   OLAY ÖZETİ:
   1. Atışa “1. Tim” grubundan 3 personel katıldı. Serbest Antrenman alıştırmasında kişi başı 5 atış yapıldı (toplam 15 atış).
   2. Takım ortalaması 86,3 (100 üzerinden).
   3. Sıralama (ortalama skor):
      (1) …: 91,2
      (2) …: 87,3
      (3) …: 76,4
   4. En sık görülen hata: … (2 atış).

   Arz ederim.
   ```

   Tarih-saat grubu turun başladığı andır: gün, saat, dakika, ay kısaltması, saat dilimi harfi (Türkiye: C), yıl.

Tur sürerken uygulama kapanıp açılsa da kaldığı yerden devam eder (Merkez'de "Takım atışı sürüyor" kartı, Eğitim'de
"Sürüyor: …" satırı). "Kalanları beklemeden bitir" ve (kimse atmadıysa) "Takım atışından vazgeç" vardır.

## 3. Veri

| Alan | Açıklama |
|---|---|
| `S.takim` | Tur kayıtları, en yenisi başta: `{id,t,grup,ad,drill,atis,mode,silah,sira:[atıcı],adlar:{atıcı:ad},son:{atıcı:{sid,n,avg,en,hataK,t,demo}},bitti,bt,onceki}`. Aynı anda tek tur sürer. |
| `cur.tk` | `{id,pid}`: ekrandaki oturum bir turun sırasıysa dolu. Kalıcı değil. |
| oturumda `tk`, `tko` | Oturumun ait olduğu turun kimliği (geçmiş listesinde "Takım" etiketi) ve turdan önce seçili olan atıcı. |
| atıcıda `el` | Atıcının eli (`L`/`R`). Atıcı seçilince el de onunla gelir (`profSec`). |
| `S.tkYer` | Bilgi notundaki olay yeri. Kullanıcı bir kez yazar, telefonda kalır. |
| `S.tkDrill`, `S.tkAtis` | Kurulumda son seçilen alıştırma ve atış sayısı. |

## 4. Kararlar

- **Birlik adı ve yeri koda yazılmadı.** Depo herkese açık. Olay yerini kullanıcı yazar; yalnız telefonda saklanır ve
  yedek dosyasına da girmez (yedek dosyası elden ele dolaşabilir).
- **Seçili atıcı kendiliğinden döner.** Tur bitince, turdan vazgeçilince ya da tur sürerken takım dışı bir alıştırma
  açılınca seçili atıcı (ve eli) turdan önceki atıcıya döner. Uygulama tur yarıdayken yeniden açılırsa da öyle. Böylece
  araya giren bir oturum son atan kişinin adına kaydedilmez.
- **Atış sınırı yalnız tur içinde.** Serbest Antrenman'da kişi başı atış sınırı takım sırasına özgüdür; takım dışında
  alıştırmanın kendi ayarı geçerlidir.
- **Deneme kaynağı açıkça işaretlenir.** Deneme (sanal atıcı) oturumları zaten geçmişe yazılmaz. Özelliği sensörsüz
  deneyebilmek için takım sonucu yine oluşur, ama sonuç sayfası bunu söyler ve bilgi notunun son maddesi
  "DİKKAT: Bu sonuç uygulamanın deneme kaynağıyla (sanal atıcı) üretilmiştir; gerçek atış sonucu değildir." olur.
- **Hisar 360'a yalnız telefon sahibinin oturumu gider.** Oturum özeti, giriş yapan kişinin hesabına yazılır. Takım
  atışında başka bir atıcının oturumu bu yüzden kuyruğa alınmaz (oturumdaki `tko` alanı turdan önce seçili atıcıyı
  tutar); yoksa başkasının skoru hesap sahibinin kaydına karışırdı. Takım sonucunun Hisar 360'a gitmesi, orada
  atıcı–hesap eşlemesi yapılana kadar bu sürümün kapsamı dışında.
- **Süren oturum korunur.** Atış sürerken tur bitirilemez, sıra listesine ya da başka atıcıya geçilemez.
- **Yedek.** Bitmiş turlar yedekle taşınır; alanları tek tek denetlenir (`tkTemiz`). Yarıda kalan tur taşınmaz. Adlar
  her yerde düz yazı olarak basılır.
- **Düğmeler görünür kalır.** Kurulum, sıra listesi ve sonuç sayfasındaki ana düğme sayfanın altına yapışır; atıcı
  sayısı ne olursa olsun kaydırmadan görünür.

## 5. Testler

- **Yeni:** `tetik/test/takim_testi.js` (138 denetim, beş akış aynı anda; sahte sensör ve deneme kaynağı). Dokunuşlar
  gerçek düğmelere yapılır. Kapsam: kurulum; üç atıcılı tur ve sayfa yenileme; Değerlendirme Testi (10 atış); sıra
  atlama, yeniden atış, geri tuşu, takım dışı alıştırma, silinen atıcı, süren oturum koruması; sonuç ve sıralama;
  bilgi notunun biçimi ve tarih-saat grubu (İstanbul C, UTC Z, New York R/Q); olay yerinin hatırlanması; yedekle
  taşıma ve kötü niyetli kayıt; 320×568 ve 360×640'ta taşma ve düğmelerin görünürlüğü.
- **Testin duyarlılığı:** uygulamaya bilerek 18 ayrı hata konup test çalıştırıldı (atış sınırı, sıra hesabı, el,
  takım işareti, sıralama, açılışta atıcı, boş ekran, 10 atış, saat dilimi, yedek, HTML kaçışı, yapışkan düğme,
  deneme uyarısı, olay yerinin yedeğe girmesi, süren oturum koruması, takım dışına çıkış, Hisar 360 kuyruğu, uyarının
  adı örtmesi); hepsi yakalandı.
- **Güncellenen:** `menu_testi.js` ve `alistirma_testi.js` (Eğitim'deki bölüm listesine "Takım" eklendi),
  `ortak.js` (`openApp` saat dilimi seçeneği), `hepsi.sh` ve `tetik-testler.yml` (yeni test; WebKit işinde de çalışır).

## 6. Denenemeyenler

- Gerçek sensörle ve birden çok kişiyle sahada kullanım (sıra süresi, telefonun elden ele geçmesi).
- Sesli duyurunun gerçek telefondaki sesi; paylaşım penceresi (iPhone/Android'in kendi penceresi).
