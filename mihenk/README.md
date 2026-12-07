# Mihenk Altın Takibi

Canlı altın fiyatları (gram, ziynet, ayar altınları, ons), gümüş, dolar ve euro kuru ile bir hesaplayıcı.
Açmak için `index.html`; iPhone'da Paylaş → Ana Ekrana Ekle ile uygulama gibi açılır.

## Fiyatlar nereden gelir

Sayfa fiyatları doğrudan tarayıcıdan çeker, sunucu yoktur. Sıra:

1. Trunçgil Finans `v4/today.json` (yaklaşık 3 dakikada bir güncellenir)
2. Trunçgil Finans `v3/today.json` (15 dakikada bir; ons fiyatı buradan gelir)
3. GenelPara (ilk ikisi yanıt vermezse ya da 30 dakikadan uzun süre takılı kalırsa; günlük istek sınırı var)

Trunçgil yanıtına `Cache-Control: max-age=315360000` koyuyor. Bu yüzden her istek `cache: 'no-store'` ve zaman
damgasıyla yapılır; yoksa tarayıcı ilk yanıtı yıllarca saklar ve fiyatlar hiç yenilenmez.

Uygulama açıkken dakikada bir, arka plandan dönünce ve internet geri gelince fiyatları yeniler.
Servis çalışanı (service worker) bilerek yok: eski kopya kalmasın diye.

## Yeni sürüm yayınlama

`index.html` içindeki `SURUM` ile `version.json` içindeki `v` birlikte bir artırılır. Açık duran uygulamalar
`version.json`'a bakar ve sayı büyümüşse kendini yeniler.

## Test

`dev/test_mihenk.py` kaynakları `dev/fixtures/` içindeki gerçek yanıt örnekleriyle taklit eder; ağa çıkmaz.

    python3 mihenk/dev/test_mihenk.py mihenk /tmp/mihenk-cikti

Simgeler `dev/make_icons.py` ile üretilir.
