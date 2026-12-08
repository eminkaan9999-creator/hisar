# Hisar Tank

Tank atış oyunu. M-2A, M-2B, M-3A ve M-3B atış görevleri tank komutanı, nişancı, sürücü ya da tam mürettebat
olarak, eğitim ya da sınav modunda oynanır. Puan safha safha 400 üzerinden hesaplanır.
Yayın adresi: https://eminkaan9999-creator.github.io/hisar/tank/

Telefona uygulama olarak kurmak için: iPhone'da Safari → Paylaş → Ana Ekrana Ekle; Android'de tarayıcı menüsü →
Ana ekrana ekle.

## Dosyalar

- `index.html`: oyunun tamamı (çizim motoru, oyun ve veriler tek dosyada). Kaynaklardan derlenir, elle düzenlenmez.
- `ses_m2a.mp3`, `ses_m2b.mp3`, `ses_m3a.mp3`, `ses_m3b.mp3`: komut sesleri. `ses_fx.mp3`: atış sesleri.
- `version.json`: yayındaki sürüm numarası.
- Simgeler, `manifest.webmanifest` ve bağlantı önizleme görseli (`og.jpg`).

## Yeni sürüm yayınlama

`index.html` içindeki `HT_VER` ile `version.json` içindeki `v` aynı sayıdır ve birlikte artar. Açık duran oyun
menüye her dönüşte `version.json`'a bakar; sayı büyümüşse menüde "Güncelle" düğmesi çıkar.

## Notlar

- Servis çalışanı (service worker) bilerek yok: eski kopya kalmasın diye.
- Sayfa arama motorlarına kapalıdır (`noindex`).
- Atış öncesi parola konuşması bu sürümde bilerek yoktur; yazıya ve sese geri eklenmez.
- Oyuncunun en iyi puanları ve sıralama yalnızca kendi cihazında saklanır (`tankatis.*` anahtarları). Bu anahtarların
  adı değişirse eski kayıtlar kaybolur.
