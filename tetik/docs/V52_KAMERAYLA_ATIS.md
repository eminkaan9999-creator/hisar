# HİSAR TETİK – sürüm 52: Kamerayla atış (sensörsüz)

- **İstek:** "Lazer sensörü yok bizde, elle lazer atılacak, o bağımsız; kamera hedef işaretlemesini baya geliştir."
- **Önceki durum:** Kamera lazer noktasını yalnız sensörün bildirdiği tetik anında arıyordu. Sensör yoksa hiçbir isabet işaretlenmiyordu.
  Sıfırlama da sensör istiyordu.

## Ne değişti

1. **Kamerayla atış kartı** (Kamera ekranı, hedef tanıtılınca). "Atışa başla" sonrası lazerin her yanışı bir atış sayılır.
   - Nokta görünmüyorken yeniden göründüğü an atıştır. İsabet yeri, ilk en çok 3 karenin (150 ms içinde) ortancasıdır.
   - Tek karelik gürültü sayılmaz: iki tutarlı kare ya da tek ama güçlü ve dolgun nokta gerekir (`lzTutarli`).
   - Lazer yanık kaldıkça yeni atış sayılmaz. 350 ms görünmeyince sıradaki atış beklenir. 4 sn'den uzun yanarsa uyarı verilir.
   - Hedefin dışındaki ışık sayılmaz:
     - yuvarlak hedefte 1,6 yarıçap içinde olmalı,
     - şekilli hedefte boyun 0,8 katı içinde olmalı,
     - akıllı hedefte kağıdın üstünde olmalı.
   - Seri başlarken zaten yanan nokta atış sayılmaz.
2. **İşaretleme:**
   - Hedef çizimi (yuvarlak, şekil ya da akıllı hedef) üzerinde numaralı isabetler. Renkler: yeşil iyi, sarı orta, kırmızı zayıf ya da karavana.
   - Son atış halkalıdır. Mavi artı nişan noktası, mavi kesikli daire grup, mavi çarpı grup merkezidir.
   - Yuvarlak hedefte isabetler küçük alandaysa çizim gruba yaklaşır.
   - İsabete dokununca o atışın değeri ve nişan noktasına göre yeri yazılır.
   - Kamera önizlemesinde de isabet numaraları çizilir.
3. **Sayılar:**
   - atış sayısı,
   - yuvarlakta halka ortalaması ve toplamı,
   - şekilde isabet ve iç bölge sayısı,
   - akıllı hedefte doğru şekil (5) ve tam orta sayısı,
   - grup çapı (en uzak iki atış, cm),
   - grup merkezinin nişan noktasına göre yönü.
4. **Yorum:** en az 3 atışta, grup nişan noktasından belirgin kaymışsa tabancadaki bilinen düzeltme tablosundan olası neden yazılır.
   - Örnek: sol alt için "tetiği ani çekme ya da elin tamamını sıkma".
   - Sol el atıcıda tablo aynalanır.
   - Kayma yoksa ve grup dağınıksa "dağınık", sıkıysa "iyi" yazılır.
5. **Seri:**
   - Son atışı silme, seriyi bitirme.
   - Son 12 seri cihazda saklanır ("Önceki seriler").
   - "Paylaş (görsel)" ile WhatsApp için PNG gönderilir: başlık, hedef, sayılar, yorum.
6. **Sensörsüz sıfırlama:** sensör bağlı değilse 4 · Sıfırlama, lazerin 3 yanışını kamerayla alır (`LZ.sifir.kam`).
   - Hesap sensörlü sıfırlamayla aynıdır (`lzSifirNokta`).

Sensör bağlıyken alıştırmalardaki eski yol (tetik anında lazer) değişmedi. Kamerayla atış, oturum sürerken çalışmaz.

## Test

- `test/kamera_atis_testi.js` (29 denetim). Sahte kamerada sensör yok. Denetlenenler:
  - yer ve halka puanı,
  - uzun yanışın tek atış sayılması,
  - hedef dışındaki ışığın sayılmaması,
  - seçme, silme, bitirme ve saklama,
  - sensörsüz sıfırlama,
  - yön yorumu ve sol el aynası,
  - önizleme işareti,
  - paylaşım görseli,
  - 320 piksel ekran ve 14 piksel yazı kuralı.
- Gerçek kamera ve lazerle denenmedi: ışık, telefonun kare hızı ve lazerin parlaklığı sahada denenmeli.
