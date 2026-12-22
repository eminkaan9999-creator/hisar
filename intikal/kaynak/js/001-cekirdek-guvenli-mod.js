/* ===== Güvenli mod (v224/v225): varsayılan açık =====
   Sayfanın başındaki betik (sablon.html) window.GUV'u it_guvMod'dan okur, <html>'e "guv" sınıfını koyar, tarayıcı engelini (CSP) ve
   istek bekçisini kurar. Açıkken uygulama yalnız kendi sitesiyle (harita-tr dahil), kendi sunucusuyla (şifreli veri) ve doğal sesin
   dosyalarının indiği depomuzla (raw.githubusercontent.com, 162; bir kez, okunan söz gönderilmez) konuşur: harita firmalarına, hava/adres/yol servislerine ve bildirim aracısına (ntfy) istek gitmez. Hava ve yol durumu konum göndermeden Türkiye geneli tablodan
   gelir (235). Uydu görüntüsü, adres araması, yol tarifi, yakındaki yerler ve radar yenileme kapalıdır; harita kendi sitemizin Türkiye paketinden gelir
   (030 vkStilU/trIstek, 460 otoIndirG, sw.js trGetir). Menü → Ayarlar → Güvenli mod ile her telefonda ayrı açılıp kapatılır (560). */
const GUV = !!window.GUV;
/* güvenli modda menüde görünmeyen satırlar (dış servis olmadan çalışmazlar); 470 yerKapiAcik ve 560 menü düzeni okur */
const GUV_KAPALI = ['bPoi', 'bRadarYenile']; /* v237: yol tarifi (bYt) güvenli modda telefonda hesaplanır (515) */
/* güvenli modda Türkiye haritasının kökü: parçalar, yazı tipleri ve simgeler bu uygulamanın kendi sitesinden (harita-tr/) gelir.
   Stil dosyaları (harita/*_g.json) sahte bir kök kullanır; MapLibre istekleri 030 trIstek ile buraya çevrilir. */
const TR_TABAN = new URL('harita-tr/', location.href).href,
  TR_SAHTE = 'https://hisar.yerel/tr/';
