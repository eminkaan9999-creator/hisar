# HİSAR İntikal – geliştirme kuralları

Yayın adresi: https://eminkaan9999-creator.github.io/hisar/intikal/ (GitHub Pages, `main` dalı, bu klasör).

## Kaynak nerede, yayın dosyası nerede

- `index.html` **derleme çıktısıdır, elle düzenlenmez.** Kaynak `kaynak/` klasöründedir.
- Değişiklikten sonra: `cd intikal && npm install` (bir kez) → `node derle.mjs`.
- `node derle.mjs --denetle` çıktının kaynakla aynı olduğunu doğrular; işleme (commit) öncesi çalıştırın.
- `node derle.mjs --sinama` sınama kancalı `_sinama.html` üretir (yayınlanmaz).

```
kaynak/
  sablon.html        sayfa iskeleti (baş bölümü + yönergeler)
  surum.json         sürüm numarası ve sürüm notu (tek kaynak)
  css/*.css          ad sırasıyla birleşir
  html/*.html        gövde parçaları, ad sırasıyla birleşir
  js/NNN-alan-konu.js  betik parçaları; ad sırasıyla TEK bir { … } bloğu içinde birleşir
  vendor/leaflet.css
```

Betik parçaları tek blokta birleştiği için: parçalar arası sıra önemlidir (`let/const` kullanılmadan önce
tanımlanmış olmalı), üst düzey `function` bildirimleri satır içi `onclick="…"` içinden çağrılabilir,
`let/const` çağrılamaz. Derleyici yalnız boşluk ve yorumları atar; ad kısaltmaz.

## Sürüm çıkarmak

1. `kaynak/surum.json` içinde `v` değerini bir artırın, `not` alanına kullanıcıya gösterilecek kısa Türkçe notu yazın.
2. `node derle.mjs` → `index.html`, `version.json` ve `sw.js` son satırı (`// sürüm: N`) birlikte güncellenir.
3. `main` dalına girince telefonlar kendiliğinden güncellenir (aşağıya bakın). Kullanıcıdan bir şey istenmez.

## Bozulmaması gereken sözleşmeler (sahadaki eski sürümler bunlara bağlı)

- Derlenmiş `index.html` içinde `const SURUM=<sayı>;` dizgisi birebir bulunur (eski sürüm yeni sayfayı bununla tanır).
- `version.json` biçimi: `{"v": 221, "not": "…"}`.
- Servis çalışanı önbellek adı `hisar-app-v1`; sayfa `…/intikal/index.html` anahtarıyla saklanır. `sw.js` içeriği
  bayt olarak değişmedikçe telefonlar yeni servis çalışanını kurmaz; son satırdaki sürüm bunun içindir.
- `localStorage` anahtarları (`it_*`) ve içerik biçimleri: yeni sürüm eskisinin kaydını okuyabilmelidir.
- Sunucu (Supabase edge işlevleri: konum, hava, havatr, kur, asistan, izci, hesap, osm, bildir; havatr = güvenli mod için Türkiye geneli
  hava tablosu, GET, istek konum taşımaz, tablo `hava_tablo` 90 dk'da bir yenilenir; kaynağı depoda değil, Supabase'de) istek/yanıt biçimleri:
  sahada aynı anda eski ve yeni sürüm çalışır.
- Adres biçimleri: `#k=…` (kurulum), `#a=…` (izleme), `?v=…`.
- Kurulum kodu ve gerçek birlik/güzergah bilgisi bu depoya konmaz.

## Sunucu kuralları (Supabase)

Sunucu işlevlerinin kaynağı bu depoda değil, Supabase'tedir. Değiştirmeden önce yayındaki kaynağı okuyun ve
`verify_jwt: false` ile yeniden yükleyin; kaynaktaki anahtarları bu depoya kopyalamayın.

- **Bildirim aboneliği:** Uygulama `push_abone` tablosuna yalnız `kanal, endpoint, p256dh, auth` ekleyebilir (409 =
  zaten kayıtlı, başarı sayılır); tabloyu okuyamaz, değiştiremez, silemez. Bildirim yalnız `bildir` işlevine
  `{kanal, jeton, abone: 1, endpoint, c}` ile eşlenmiş (`dogrulandi`) aboneliklere gider. Bu eşleme (`aboneBagla`)
  kaldırılırsa telefonlar bildirim almaz.
- **Geçici hata:** `hesap` ve `kur`, veritabanı anlık yanıt vermezse 503 `{hata, gecici: 1}` döner. İstemci bunu
  oturumun kapanması ya da hesabın silinmesi saymamalı; oturum yalnız `oturum: 0` gelince silinir.
- **Kurulum kodu:** `hesap` işlevinin `durum` yanıtındaki `ayar` kurulum kodunu içermez; kod yalnız `kur` işlevinin
  `giris` işleminde onaylı hesaba verilir.
- **`kur` sınırları (429):** başvuru aynı bağlantıdan saatte 30, toplam saatte 120 ("yeni başvuru" bildirimi en çok
  2 dakikada bir); hatalı giriş aynı bağlantıdan 10 dakikada 20, bir hesaba günde 30. Onay bekleme yoklaması yalnız
  "reddedil" geçen iletide durur; başka iletilerde bu sözü kullanmayın.

## Sınama

`sinama/` klasöründe sahte sunucu ve tarayıcı sınamaları bulunur (ayrıntı: `sinama/README.md`).
Gerçek sunucuya sınama isteği gönderilmez.

## Geri dönüş

Yayındaki sürüm bozulursa: son sağlam işlemedeki (commit) `kaynak/` içeriğini geri getirin, `surum.json`'da `v`'yi
yayındakinden BÜYÜK bir sayıya çekin (telefonlar yalnız daha büyük sürüme geçer), derleyip `main`'e gönderin.

## Yayından sonra denetim

`main`'e gönderdikten sonra GitHub'ın "pages build and deployment" işinin gönderilen işlemeyi kurduğunu doğrulayın:
`gh api "repos/eminkaan9999-creator/hisar/actions/runs?per_page=1" --jq '.workflow_runs[0].head_sha'` gönderilen
işlemeyle aynı olmalı. GitHub ara sıra bir önceki işlemeyi yeniden kurar (v226 gönderildiğinde v225'i kurdu); o zaman
sayfa eski sürümde kalır ve `main`'e yeni bir işleme gelene dek güncellenmez.
