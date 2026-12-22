# HİSAR İntikal – ses modeli paketi

Uygulamanın kendi erkek ve kadın sesi. Telefon bu klasördeki dosyaları **bir kez** indirir; sonra sesi internetsiz, telefonun içinde
üretir. Kaynak ve lisans: `LISANS.txt` (Pocket TTS Türkçe, WiteTech / Kyutai, CC BY 4.0 · ONNX Runtime Web, MIT).

| Dosya | Ne |
|---|---|
| `motor.mjs` | ses motoru (modül işçisi; ONNX Runtime içinde) – üretilir, elle düzenlenmez |
| `parca/hazir-*.bin` | sık geçen uyarı ve yol tarifi sözlerinin hazır sesi (motor açılmadan çalınır) |
| `parca/*.bin` | model, ses gömüleri ve WASM; 6 MB'lık dilimler, her biri ayrı gzip |
| `liste.json` | dosya listesi: boy, sha256, açılmış hâlleri |
| `kaynak/` | motorun ve paketleyicinin kaynağı |

## Yayın

Klasör siteye (GitHub Pages, `main`'in son hâli) konmaz: site boyut sınırındadır. Deponun **geçmişinde** durur: bir işlemede eklenir,
hemen ardındaki işlemede kaldırılır. Eklendiği işlemenin 40 haneli sha'sı uygulamada `kaynak/js/162-ses-depo.js` → `SES_TABAN` içine
yazılır; telefonlar dosyaları oradan indirir:

    https://raw.githubusercontent.com/<sahip>/<depo>/<işleme-sha>/ses-modeli/

Klasörü geri almak (yeniden üretmek ya da bakmak için): `git archive <işleme-sha> ses-modeli | tar x -C <boş klasör>`

Uygulamadaki `kaynak/js/161-ses-paket.js` bu klasörle birlikte üretilir; ikisi **aynı üretimden** olmalıdır (her dosya sha256 ile
denetlenir, tutmayan kullanılmaz ve telefonun sesi okumayı sürdürür). Sha yazıldıktan sonra, sürüm çıkmadan önce:

    node kaynak/denetle.mjs <uygulama>/kaynak/js      # yayındaki her dosya listedekiyle aynı mı (≈80 MB indirir)

Geçmiş yeniden yazılmaz, eski işlemeler silinmez: eski sürümü açık telefonlar oradan indirmeyi sürdürür. Dosyaların bir bölümü
değişirse telefonlar yalnız değişenleri indirir.

## Yeniden üretmek

    # özgün model dosyaları <model>/ (manifest.json ile), ONNX Runtime: npm onnxruntime-web@1.23.2
    python -m venv v && v/bin/pip install onnx numpy
    v/bin/python -I kaynak/onnx-ayir.py <model> <ara>
    node kaynak/paketle.mjs <model> <ara> <ort>/dist . <uygulama>/kaynak/js/161-ses-paket.js
    node kaynak/hazir-uret.mjs . <ort>/dist <uygulama>/kaynak/js <hazır>
    node kaynak/paketle.mjs <model> <ara> <ort>/dist . <uygulama>/kaynak/js/161-ses-paket.js <hazır>

(esbuild uygulamanın `node_modules`'undan alınır.) Hazır söz eklemek: `kaynak/hazir-sozler.mjs`; metin, uygulamadaki `soyle(…)` ile aynı
yazılır. `kaynak/hazir-secim.json` cümle başına üretim tohumudur: her cümle birkaç kez üretilip konuşma tanımayla dinletildi, en
anlaşılırı seçildi. Söyleniş kuralları (sayı, kısaltma) burada değil uygulamadadır (`kaynak/js/158-ses-soylenis.js`); kural ya da ses
ayarı (`163` `SES_AYAR`) değişirse hazır sözler yeniden üretilir.
