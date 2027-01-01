/* ===== Güvenli mod (v224, v272'den beri hep açık) =====
   Uygulama yalnız kendi sitesiyle (harita-tr dahil), kendi veri sunucusuyla (şifreli veri, js/015) ve doğal sesin dosyalarının indiği kendi
   depomuzla (162; bir kez, okunan söz gönderilmez) konuşur. Harita firmalarına, hava, adres ve yol servislerine istek gitmez: tarayıcının
   engelini (CSP) ve istek bekçisini sayfanın başındaki betik kurar (sablon.html). Hava ve yol durumu konum göndermeden Türkiye geneli tablodan
   gelir (235). Arama (514), yol tarifi (515) ve yer listesi (516) telefonda çalışır; harita kendi sitemizin Türkiye paketinden gelir (030
   vkStilU/trIstek, 460 otoIndirG, sw.js trGetir).
   GUV false yalnız sınamadadır (window.__GUV_KAPALI): dış servislerin taklidiyle çalışan eski yollar oradan denenir. O servislerin adresi
   uygulamada yazmaz (v276), sınama verir (window.__DIS; sinama/dis-adresler.mjs). sozlesme.mjs yeni bir yabancı adresi yayına bırakmaz.
   KAPALI: kapalı intikal, hiçbir istek çıkmaz (016). ORNEK: örnek sürüş (002). PAYSIZ: ikisinden biri; veri sunucusuna istek çıkmaz, kurulum
   paylaşımsız gibi davranır (010). Dosya indirmeyi ilgilendiren yerde KAPALI'ya, paylaşımı ilgilendiren yerde PAYSIZ'a bakılır */
const GUV = !!window.GUV,
  KAPALI = !!window.KAPALI,
  ORNEK = window.ORNEK || null,
  PAYSIZ = KAPALI || !!ORNEK;
/* güvenli modda Türkiye haritasının kökü: parçalar, yazı tipleri ve simgeler bu uygulamanın kendi sitesinden (harita-tr/) gelir.
   Stil dosyaları (harita/*_g.json) sahte bir kök kullanır; MapLibre istekleri 030 trIstek ile buraya çevrilir. */
const TR_TABAN = new URL('harita-tr/', location.href).href,
  TR_SAHTE = 'https://hisar.yerel/tr/';
// Yalnız sınamada çalışan eski yolun adresi; uygulamada olmayan bir yer döner: yanlışlıkla çağrılsa da hiçbir yere gitmez
const disAdres = ad => (!GUV && window.__DIS && window.__DIS[ad]) || 'https://hisar.yerel/yok/';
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
