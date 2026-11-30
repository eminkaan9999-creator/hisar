# HİSAR TETİK – sensör yazılımı (M5StickC Plus2)

- `HisarSensor/HisarSensor.ino`: kart yazılımı (IMU 1 kHz, mikrofon, zil, Bluetooth, telefondan güncelleme, Grove lazeri).
- `HisarSensor/HisarProtocol.h`: paket biçimleri, komutlar, lazer mantığı. Donanımdan bağımsızdır; bilgisayarda da derlenir.
- `test/akis_testi.cpp`: bilgisayar testi (`g++ -std=c++17 -IHisarSensor test/akis_testi.cpp`).
- `paketle.py`: derlenen uygulamadan `tetik/firmware/` dosyalarını, `ota.json` ve `manifest.json`'u üretir.

## Derleme
GitHub Actions: `.github/workflows/tetik-sensor.yml` (`claude/tetik-sensor-*` dallarına gönderilince ya da elle).
Sürümler sabittir: arduino-cli 1.1.1 · esp32 çekirdeği 2.0.17 · M5Unified 0.2.2 · M5GFX 0.2.4 · NimBLE-Arduino 1.4.2 ·
kart `esp32:esp32:m5stick-c` (varsayılan seçenekler: 4 MB, varsayılan bölümleme).
Çıktılar ve günlük `tetik-sensor-ci` dalına yazılır.

Sürüm 7 bu iş akışıyla yeniden derlendi: önyükleyici ve bölüm tablosu yayımlananla bayt bayt aynı; uygulama 192 bayt
farklı, çünkü derleme klasörlerinin yolları görüntünün içine giriyor (yayımlanan `/root/Arduino/hardware/espressif/esp32`
altında derlenmişti). Bellek kullanımı aynı (70 016 bayt).

## Yeni sürüm çıkarma
1. `HisarSensor.ino` içinde `FW_VERSION`'ı artır, değişikliği yap, bilgisayar testini çalıştır.
2. Dalı gönder; iş akışı derlesin. `tetik-sensor-ci` dalından `HisarSensor.ino.bin`'i al.
3. `python3 tetik/sensor/paketle.py --app HisarSensor.ino.bin --fw N --not "…" --yaz`
   (önyükleyici, bölüm tablosu ve otadata önceki sürümden aynen alınır; değişen yalnız uygulamadır).
4. Dosyaları aynı dala ekleyip yeniden gönder: iş akışı kaynağı bir daha derler ve eklenen dosyayla karşılaştırır
   ("BAYT BAYT AYNI" yazmalı). Sonra PR ile ana dala.

Ana dalda `ota.json` değişince uygulama güncellemeyi telefondan önerir; `tetik-pc.yml` de Windows güncelleyicisini yeniler.

## Lazer (Grove girişi)
| Grove kablosu | Kart ucu | M5Stack Laser TX |
| --- | --- | --- |
| siyah | GND | GND |
| kırmızı | 5 V | 5 V |
| sarı | G32 | DIN (işaret) |
| beyaz | G33 | boş |

Yazılım 9'dan beri kartın ön düğmesi (büyük M5 düğmesi, A) lazer anahtarıdır: her basış lazeri açar ya da kapatır,
telefon gerekmez. Açıkken ekranda `LAZER ACIK`, uçların ölçümü ve ışık yoksa neye bakılacağı yazar; açılırken iki kısa
ince, kapanırken tek kalın bip verir. Düğmeyle açılan lazer uygulamadan bağımsızdır (`hisar::Laser::manual`): oturum
bitince ya da bağlantı kopunca sönmez; düğmeye yeniden basılınca, kart kapanırken ya da 10 dakika açık kalınca söner.
Durum paketinin lazer baytında 6. bit "düğmeyle açık" demektir. Ekranı aydınlatmak için güç düğmesine (C) kısa basılır.

Yazılım 8'den beri lazer işareti G32 ile birlikte G33'e de verilir ve çıkış açıkken iki uç geri okunur
(`hisar::LaserCheck`). Ekranda `UC32 TAMAM` / `UC32 ARIZA` yazar; sonuç durum paketinin 25. baytında uygulamaya gider.
Uçlar sağlam ama ışık yoksa arıza lazer ünitesinde ya da kablodadır (kartın 5 V çıkışı ölçülemez).
Bir uçta voltaj yoksa lazer karttan çıkarılıp yeniden denenir: yine yoksa kartın o ucu arızalıdır (G32 arızalı, G33
sağlamsa kablonun bir ucunda sarı ve beyaz tel yer değiştirilir); çıkarınca varsa lazer ünitesi ya da kablo hattı kısa
devre ediyordur.
