# HİSAR TETİK – T6 Analiz ve Raporlar

- **Tarih:** 11 Aralık 2026
- **Dal:** `tetik-v44-rapor` (`main` 511bd7d üstünde)
- **Uygulama sürümü:** 44 (önceki 43)
- **Kapsam:** T2 ve T4 raporlarında T6'ya bırakılan iki iş: grafiklerin içindeki yazıların telefonda küçük kalması ve paylaşılan raporda (PNG ve PDF) oturum değerlendirmesinin olmaması.
- **Sıra:** T3 (Unit CamS3 kamera) donanım gelmediği için bekliyor; T6 önce yapıldı.

## 1. Sorun

| Bulgu | Yer | Etkisi |
|---|---|---|
| Grafik yazıları SVG içinde 9,5–12 birim; grafik ekrana küçültülerek sığdırıldığı için 360 px telefonda 8,4–11 px görünüyordu | `trendSvg`, `ringSvg`, `groupSvg`, `renderGrafik`, `zamanHtml` | Gelişim grafiğindeki ölçek yazıları (8,4 px) okunmuyordu |
| Paylaşılan rapor yalnız skor, grafik, en sık hatalar ve atış tablosunu içeriyordu | `buildReport` | Ekranda görülen oturum geneli hata, oturum gözlemleri (yorulma, dağınık hata, nişan noktası, uzun nişan), tetik hatalarının zamanı ve ölçüm notları rapora girmiyordu; raporu alan kişi ne çalışılacağını göremiyordu |

## 2. Yapılanlar

1. **Grafik yazıları büyüdü.** 360 px genişlikte bütün grafik yazıları en az 12 px (390 px'te en az 12,5 px):
   - Analiz › Gelişim: 8,4 → 12,4 px; satır başlığı ve son değer büyüdü, satırlar arasına yer açıldı.
   - Analiz › Hata haritası ve Atış grubu: 10,1–11 → 12,5 px.
   - Oturum › Grafik (skor, tetik/nişan çubukları, tetik zamanlaması) ve İz: 10,7 → 12,7 px.
   - Büyüyünce sığmayan yerler düzeltildi: skor grafiğinde "ort." etiketi için sağda yer, çubuk grafikte "tetik ↑ / nişan ↓" ölçek yazısının üstüne binmiyor, zamanlama grafiğinde "−150" ile "0" ayrı yazılıyor, gelişim grafiğinde tarih yazıları grafiğin içinde.
2. **Paylaşılan rapora "Değerlendirme" kartı.** Ortalama skor kartının altında, ekrandaki oturum incelemesiyle aynı bulgular aynı sırayla:
   - Oturum geneli hata (neden, saat yönü, varsa tetik zamanlaması),
   - Oturum gözlemleri (dağınık hatalar, yorulma, grup nişan noktasından kayık, nişan uzun sürüyor),
   - Tetik hatalarının zamanı (bölümlü çubuk, sayılar ve ne yapılacağı; en az 4 sınıflanmış hatada),
   - **Sıradaki alıştırma**: oturum geneli hata ya da bu oturumun en sık hatası için önerilen alıştırma ve ilk düzeltme önerisi,
   - Ölçüm notları (veri boşluğu, düşük ölçüm hızı, yön testi, sıfır kayması, lazer görülmedi).
   Bulgu yoksa kart çizilmiyor; rapor eskisi gibi. Metin satırlara bölünüyor, kartın yüksekliği içeriğe göre hesaplanıyor.
3. **Ortak metin.** Gözlem kartlarının başlık ve metni (`gozlemMetin`) ve tetik zamanlaması sayımı (`zamanSay`) ayrı işlevlere alındı; ekran ve rapor aynı metni kullanıyor. Ekrandaki kartların görünüşü ve davranışı değişmedi.

## 3. Değişmeyenler

- Teşhis kuralları, eşikler, skor hesabı, veri biçimi ve kayıtlar.
- Rapor dosya adları, PDF üretimi ve paylaşma yolu (iPhone, Android, PC).

## 4. Testler

- Yeni `test/rapor_testi.js` (26 denetim, `hepsi.sh` ve CI'da):
  - 360 ve 390 px telefonda Analiz, Oturum › Grafik ve İz'deki her grafik yazısının ekrandaki boyutu en az 12 px; hiçbiri grafiğin dışına taşmıyor; aynı grafikteki yazılar üst üste binmiyor.
  - Rapor: oturum geneli hata ilk sırada ve ekrandaki `sistematik` ile aynı; yorulma gözlemi; tetik zamanlaması sayıları; sıradaki alıştırma; ölçüm notu kartın sonunda; bulgusuz oturumda kart yok ve rapor kısa; kart bölgesine yazı çizilmiş.
  - Ekrandaki yorulma kartı eskisi gibi (dokununca "Nasıl düzeltilir").
- Bütün takım (`hepsi.sh`) bu dalda çalıştırıldı: sensör yazılımı (bilgisayarda) ve PageStore geçti; 28 tarayıcı testinde 896 denetim geçti, 0 başarısız.

## 5. Henüz doğrulanamayanlar

- Gerçek iPhone'da ve Android'de rapor görselinin paylaşılması (masaüstü Chromium'da üretildi).
- Çok uzun bir not ya da çok sayıda bulgu olan gerçek oturumda raporun görünüşü.

## 6. Geri dönüş

Birleştirme commit'i `git revert -m 1` ile geri alınır; uygulama sürüm 43'e döner. Veri biçimi değişmediği için kayıtlar etkilenmez.

## 7. Sonraki adımlar

1. Kullanıcıdan gerçek tabancayla bir oturum ve dışa aktarılan JSON (T4'ten açık): eşiklerin gerçek veriyle kontrolü.
2. T3: Unit CamS3 (kamera gelince) ve B-20.
3. İsteğe bağlı: Analiz ekranındaki dönem özetinin de rapor olarak paylaşılması (birden çok oturum).
