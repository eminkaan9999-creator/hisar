/* ===== Güvenli mod (v224/v225): varsayılan açık =====
   Sayfanın başındaki betik (sablon.html) window.GUV'u it_guvMod'dan okur, <html>'e "guv" sınıfını koyar, tarayıcı engelini (CSP) ve
   istek bekçisini kurar. Açıkken uygulama yalnız kendi sitesiyle (harita-tr dahil), kendi sunucusuyla (şifreli veri) ve doğal sesin
   dosyalarının indiği depomuzla (raw.githubusercontent.com, 162; bir kez, okunan söz gönderilmez) konuşur: harita firmalarına,
   hava/adres/yol servislerine ve bildirim aracısına (ntfy) istek gitmez. Hava ve yol durumu konum göndermeden Türkiye geneli tablodan gelir
   (235). Arama (514), yol tarifi (515) ve yer listesi (516) telefonda çalışır; harita kendi sitemizin Türkiye paketinden gelir (030
   vkStilU/trIstek, 460 otoIndirG, sw.js trGetir). Menü → Ayarlar → Güvenli mod ile her telefonda ayrı açılıp kapatılır (560). */
const GUV = !!window.GUV;
/* güvenli modda Türkiye haritasının kökü: parçalar, yazı tipleri ve simgeler bu uygulamanın kendi sitesinden (harita-tr/) gelir.
   Stil dosyaları (harita/*_g.json) sahte bir kök kullanır; MapLibre istekleri 030 trIstek ile buraya çevrilir. */
const TR_TABAN = new URL('harita-tr/', location.href).href,
  TR_SAHTE = 'https://hisar.yerel/tr/';
/* Uygulamanın sitesi açık mı (v263). Site kapanınca (depo gizlenirse) GitHub bütün adreslere 404 verir: o yanıt "bu dosya yok" demek değildir;
   inmemiş harita parçası inmiş sayılmasın. Yarım dakikada en çok bir kez bakılır; hizmet işçisinde de aynısı var (sw.js) */
const SITE = { t: 0, acik: null };
function siteAcik() {
  if (!SITE.acik || Date.now() - SITE.t > 30000) {
    SITE.t = Date.now();
    SITE.acik = fetch('version.json?t=' + SITE.t, { cache: 'no-store' }).then(
      r => r.ok,
      () => false
    );
  }
  return SITE.acik;
}
// Yanıt "böyle bir dosya yok" mu diyor: başka sunucuda 404 yeter, kendi sitemizde site de açık olmalı
async function dosyaYok(u, r) {
  return (r.status === 404 || r.status === 204) && (!u.startsWith(TR_TABAN) || (await siteAcik()));
}
