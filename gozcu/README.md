# Hisar Gözcü

Hava aracı sesini mikrofonla dinleyen nöbet konsolu. Uçan Göz (çok pervaneli), Gözü Kara (küçük, hızlı pervaneli),
helikopter, pervaneli uçak ve jet sesini ayırmaya çalışır; kayıtlı ve uçuş bildirimi yapılmış olanı "bizim",
diğerini "yabancı" sayıp alarm verir. Olayları saatiyle kaydeder ve birlik formatında bilgi notu üretir.

Yayın adresi: https://eminkaan9999-creator.github.io/hisar/gozcu/

Telefona kurmak için: iPhone'da Safari → Paylaş → Ana Ekrana Ekle. Sayfa, tarayıcıda açana bunu kendisi söyler.
Kurulduktan sonra internet olmadan da açılır. Ses cihazın içinde işlenir, hiçbir yere gönderilmez; kayıtlar
yalnızca o telefonda (localStorage, `hisar-gozcu-v1`) durur.

## Dosyalar

- `core.js` ses çözümlemesi: spektrum, pervane harmonik tarağı, pal vuruşu (zarf kiplenimi), gürleme, olay izleme,
  ses kaydı (imza) ve "bizim / doğrula / yabancı" kararı. Tarayıcıda da Node'da da çalışır.
- `synth.js` yapay ses üreteci: benzetim, tanıma kartlarındaki örnek sesler ve sınamalar için.
- `cam.js` kamera hareket izleyici: sabit kamerada gökyüzünde düzgün ilerleyen küçük cisimleri bulur.
- `app.js` arayüz ve akış. `pwa.js` kurulum ipucu, çevrimdışı kabuk ve kendiliğinden güncelleme.

## Nasıl karar verir

1. Ses sürekli bir pervane harmonik dizisi (temel frekans ≥ 135 Hz) taşıyorsa Uçan Göz sınıfıdır; 380 Hz üstü
   "Gözü Kara ya da küçük Uçan Göz" diye yazılır. 9,5–40 Hz arası düzenli pal vuruşu helikopter, 135 Hz altı
   harmonik dizi "pervaneli uçak ya da motor sesi", tonsuz düzgün yükseliş "jet ya da uzak gürleme" sayılır.
2. Kayıtlı bir hava aracı uçuşta bildirilmişse ve türü (ses kaydı varsa sesi de) uyuyorsa **Bizim**.
3. Ses kayıtlı birine benziyor ama bildirim yoksa, ya da güven düşükse **Doğrula** (tek uyarı sesi).
4. Güven yüksek ve hiçbir kayıtla uyuşmuyorsa **Yabancı** (kesilene ya da susturulana kadar alarm).

## Bilinen sınırlar

- Eşikler yalnızca yapay seslerle ayarlandı. Gerçek Uçan Göz ve gerçek telefon mikrofonuyla ayar gerekir.
- Ses modeli ayırır, kimliği ayırmaz: aynı model yabancı bir hava aracı kayıtlı sesle eşleşir. Bu yüzden
  "bizim" demek için uçuş bildirimi şarttır.
- Tank, araç ve jeneratör motoru harmonik ses üretir; pervaneli uçakla, yüksek devirde Uçan Göz'le karışabilir.
  Sabit kaynaklar "Ortam sesi, öğren" ile ya da 90 saniye değişmezse kendiliğinden ortam sayılır
  (yüksek güvenli Uçan Göz olayı hiçbir zaman kendiliğinden ortam sayılmaz).
- Yakında yüksek sesle konuşma ya da telsiz, zayıf sesleri örter.
- Tarayıcı uygulaması arka planda dinleyemez: ekran açık ve uygulama önde olmalı.
- Kamera kuşu hava aracından ayırmaz, yalnızca hareketi gösterir.

## Yeni sürüm yayınlama

Dört yerde sayı birlikte bir artırılır: `pwa.js` içindeki `SURUM`, `version.json` içindeki `v`, `sw.js` içindeki
`CACHE` adı ve kabuk listesindeki `?v=`, `index.html` içindeki `?v=` ekleri. Açık duran uygulamalar `version.json`'a
bakar; sayı büyümüşse ve nöbet kapalıysa kendini yeniler (nöbet açıkken dinleme kesilmesin diye bekler).

## Test

    node gozcu/dev/test_core.js          # ses çekirdeği, 48000 Hz
    node gozcu/dev/test_core.js 44100    # aynısı 44100 Hz
    node gozcu/dev/test_cam.js           # kamera izleyici

Simgeler `dev/make_icons.py` ile üretilir.
