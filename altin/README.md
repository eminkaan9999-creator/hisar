# Hisar Altın

Canlı altın fiyatları (gram, ziynet, ayar altınları, ons), gümüş, dolar ve euro kuru ile bir hesaplayıcı.
Yayın adresi: https://eminkaan9999-creator.github.io/hisar/altin/

Telefona uygulama olarak kurmak için: iPhone'da Safari → Paylaş → Ana Ekrana Ekle; Android'de tarayıcı menüsü →
Ana ekrana ekle. Sayfa, tarayıcıda açana bunu kendisi de söyler.

İlk adı "Mihenk Altın Takibi" idi ve `/hisar/mihenk/` adresindeydi; o klasörde artık yalnızca buraya yönlendiren
küçük bir sayfa var. Silinirse eski bağlantılar ve eski ana ekran simgeleri çalışmaz.

## Fiyatlar nereden gelir

Sayfa fiyatları doğrudan tarayıcıdan çeker, sunucu yoktur. Sıra:

1. Trunçgil Finans `v4/today.json` (birkaç dakikada bir güncellenir)
2. Trunçgil Finans `v3/today.json` (15 dakikada bir; ons fiyatı buradan gelir)
3. GenelPara (ilk ikisi yanıt vermezse ya da 30 dakikadan uzun süre takılı kalırsa; günlük istek sınırı var)

Trunçgil yanıtına `Cache-Control: max-age=315360000` koyuyor. Bu yüzden her istek `cache: 'no-store'` ve 20 saniyede
bir değişen bir damgayla yapılır; yoksa tarayıcı ilk yanıtı yıllarca saklar ve fiyatlar hiç yenilenmez.

Günlük değişim yüzdesi yalnızca gram altın, dolar, euro, ons ve gümüşte gösterilir: ziynet ve ayar altınlarında iki
kaynağın verdiği yüzdeler birbirini tutmuyor.

Uygulama açıkken dakikada bir, arka plandan dönünce ve internet geri gelince fiyatları yeniler.
Servis çalışanı (service worker) bilerek yok: eski kopya kalmasın diye.

## Yeni sürüm yayınlama

`index.html` içindeki `SURUM` ile `version.json` içindeki `v` birlikte bir artırılır. Açık duran uygulamalar
`version.json`'a bakar ve sayı büyümüşse kendini yeniler.

## Test

`dev/test_altin.py` kaynakları `dev/fixtures/` içindeki gerçek yanıt örnekleriyle taklit eder; ağa çıkmaz.

    python3 altin/dev/test_altin.py altin /tmp/altin-cikti

Simgeler ve bağlantı önizleme görseli (`og.jpg`) `dev/make_icons.py` ile üretilir.
