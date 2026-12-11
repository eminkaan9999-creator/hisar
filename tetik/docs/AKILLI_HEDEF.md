# HİSAR TETİK – Hisar Akıllı Hedef

- **Tarih:** 11 Aralık 2026
- **Dal:** `tetik-v44-rapor` (v44'ün üstünde)
- **Uygulama sürümü:** 45 (önceki 44)
- **Kapsam:** Kullanıcının isteği: Mantis Laser Academy benzeri, kamerada kendiliğinden bulunan basılı hedef. Kullanıcının şikâyeti: elle tanıtma (görüntüye dokunarak) sorunlu.

## 1. Hedef

- A4 dikey (210 × 297 mm), uygulamanın kendi tasarımı: başlık "HİSAR AKILLI HEDEF", 3 × 4 düzende 12 numaralı şekil (Kare, Üçgen, Daire, Baklava, Beşgen, Altıgen, Yıldız, Sekizgen, Artı, Ters üçgen, Elips, Kalkan). Her şeklin ortasında numaralı 6 mm'lik tam merkez dairesi.
- Köşelerde 4 işaret: 24 mm siyah kare, ortasında 10 mm beyaz kare. İşaret merkezleri (20, 20), (190, 20), (20, 277), (190, 277) mm.
- Uygulamada **Kamera › Hedef › Hisar Akıllı Hedef › Hedefi indir (A4 PDF)** ve Lazer ayarlarında aynı düğme. Ayrıca depoda `tetik/hedef/Hisar Akilli Hedef A4.pdf`.
- Çizim tek işlevde (`akhCiz`): PDF, oturumdaki hedef görünümü ve testteki sahte kamera aynı çizimi kullanır.

## 2. Bulma (`akhBul`)

1. Kare (ya da son bulunan kağıdın çevresi) en çok 720 piksel genişlikte griye çevrilir. Bulunamazsa uzak hedef için 1440 pikselde bir daha aranır.
2. Her piksel çevresinin ortalamasından belirgin koyuysa "koyu" sayılır (yerel eşik: gölge ve yandan ışıkta da çalışır; koyu perde gibi düz koyu yüzeyler koyu sayılmaz).
3. Koyu bölgelerden işaret adayları: kareye yakın, dolu oranı 0,42–0,97, ortası açık ve dört yönde aynı bölgeyle çevrili.
4. En büyük 12 aday içinden 4'lü seçim: benzer büyüklük, dışbükey dörtgen, kağıt oranına uygun; her işaretin boyu, kağıttaki yerine göre beklenen boya uymalı.
5. Doğrulama: izdüşüm dönüşümüyle kağıtta beyaz olması gereken 16 yer açık, işaretlerin siyahı koyu ve 12 şeklin en az 10'unun kalın dış çizgisi koyu.
6. Sonuç: 4 işaretin görüntüdeki yeri. Kağıt ↔ görüntü izdüşüm dönüşümü (`akhHom`) bunlardan kurulur; kamera eğik baksa da isabetin kağıttaki yeri doğru çıkar.

**İzleme:** Hedef bulunduktan sonra işaretler kağıdın çevresinde tek ölçekte (400 piksel) yeniden aranır: oturum dışında 0,7 sn, oturumda 2,5 sn'de bir (lazer parlaması kaçmasın). 3 sn bulunamazsa 2 sn'de bir bütün karede aranır; durum "köşe işaretleri görülmüyor" olur.

## 3. Puanlama

- Lazer noktası (mevcut lazer algılama) dönüşümle kağıtta mm'ye çevrilir; hangi şeklin içinde olduğu (`akhVurus`): `q.lz.sekil` (1–12, 0 = karavana), merkeze 6 mm'den yakınsa `q.lz.tam`.
- Atış kartı: "ŞEKİL 7 · YILDIZ · TAM MERKEZ", "KARAVANA"; sesli: "7, tam merkez". Oturum özeti: "N şekle isabet (M'si tam merkez), K karavana; vurulan şekiller …". Hedef görünümünde kağıdın aynısı, vurulan şekiller sarı.
- Raya takılı lazerde sıfırlama: 5 numaralı şeklin ortasına nişan alınır. Lazer eğitim fişeğinde sıfırlama gerekmez.

## 4. Testler

`test/akilli_hedef_testi.js` (46 denetim, `hepsi.sh` ve CI'da), sahte sensör + sahte kamera (kağıt eğik görünüyor):

- 12 şeklin ortası doğru numara ve tam merkez; ortadan 9 mm: aynı şekil, tam değil; şekillerin arası ve işaretler karavana; şekiller birbirine değmiyor.
- Zor koşullar (her biri en çok 3 piksel hata): uzak (kağıt 300 ve 150 piksel), yakın (1000 piksel), 3 piksel bulanık, ±25 gürültü, yandan ışık ve gölge, 25° yandan, 5° dönük, karenin köşesinde. Hedefsiz ama içi boş siyah karelerle dolu görüntüde hedef "bulunmuyor"; halkalı hedefte 3 sn aranıp bulunmuyor.
- A4 PDF (595 × 842 pt), köşe işaretleri.
- Kamera ekranı: "Hedefi bul", dokunmadan 0,1–0,2 sn'de bulundu, işaret hatası < 2 piksel (1920 genişlikte); telefon kıpırdayınca yeniden bulundu; eğik bakışta ortadan 5 cm sağ ve 10 cm üst doğru.
- Lazer eğitim fişeğiyle oturum: şekil 7 tam merkez, şekil 3 (kenar), şekil 12, karavana, görülmedi; özet; hedef görünümü.

## 5. Henüz doğrulanamayanlar

- Gerçek telefon kamerasında, gerçek basılmış kağıtla ve gerçek lazer fişeğiyle deneme (masaüstü Chromium'da sahte kamerayla test edildi).
- Telefonda bulma ve izleme süresi (masaüstünde bütün karede ~30 ms, izlemede ~18 ms).

## 6. Sonraki adımlar

1. Kullanıcıdan gerçek denemenin ekran kaydı.
2. Sesli komutlu alıştırmalar ("Beş!", "Yıldız!"): doğru şekle isabet ve tepki süresi (kullanıcının seçtiği listede 2. madde).
3. Sensör + lazer birleşik raporu (3. madde).
