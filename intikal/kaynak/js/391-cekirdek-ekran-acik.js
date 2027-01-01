// ===== Ekranı açık tutma (v272) =====
/* Konum yalnız ekran açıkken gider: takip, konvoydaki araç, canlı konum, yol tarifi ve harekât merkezi sürerken telefon kendiliğinden
   kilitlenmemelidir. Sistemin kilidi (Wake Lock) istenir; düşürülürse (pil tasarrufu, görüşme) yeniden istenir. Kilidin olmadığı ya da işe
   yaramadığı iPhone'da (iOS 16.4'ten eski; ana ekrandan açılan uygulamada 18.4'ten eski: WebKit 254545) ve kilidi vermeyen telefonda sesi boş,
   küçük bir video oynar: video oynarken telefon ekranı kapatmaz. Yolu da video dosyası da NoSleep.js'indir (MIT, © Rich Tibbett). */
const EKA = { v: null, red: 0, yuk: 0, soz: 0 };
const EKA_KOR = (() => {
  const m = /(?:iPhone|iPad|iPod).* OS (\d+)_(\d+)/.exec(navigator.userAgent);
  return KUR_IOS && (!navigator.wakeLock || (BAGIMSIZ && !!m && +m[1] * 100 + +m[2] < 1804));
})();
const EKA_VIDEO =
  'data:video/mp4;base64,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';
// Konaklamada ekran açık tutulmaz: telefon geceyi şarj harcamadan geçirir (252)
const ekaPaylasim = () => (watchId != null && !konaklama()) || CK.w != null || AR.w != null,
  // yol tarifi (510), harekât merkezi (750) ve "Yola çık"a basıldı, takip birazdan başlayacak (390)
  ekaGerek = () => ekaPaylasim() || !!YT.nav || !!HM.iv || !!CIKIS.hazir;

/* Gerektiği sürece kilidi ister, gerekmeyince bırakır. Kilidin tek sahibi burasıdır: iki yerden istenince biri sahipsiz kalıyordu (R2-21). iPhone
   kilidi, bu sayfa daha önce almadıysa ancak dokunuştan sonraki birkaç saniyede verir: yolda yeniden açılan uygulama onu ilk dokunuşta alır (aşağıda) */
async function ekranAcikTut() {
  ekranVideosu();
  try {
    if (!ekaGerek()) {
      if (wake) {
        const w = wake;
        wake = null;
        await w.release();
      }
      return;
    }
    if (document.visibilityState !== 'visible' || (wake && !wake.released) || EKA.yuk || !navigator.wakeLock) return;
    EKA.yuk = 1;
    const w = await navigator.wakeLock.request('screen');
    EKA.red = 0;
    if (!ekaGerek()) return void w.release(); // beklerken iş bitti
    wake = w;
    ekranVideosu(); // kilit alındı: yerine oynayan video durur
    // telefon kilidi kendisi düşürdü (sayfa öndeyken): az sonra yeniden istenir
    w.addEventListener('release', () => setTimeout(ekranBak, 1000));
  } catch (_) {
    EKA.red = 1;
    ekranVideosu();
  } finally {
    EKA.yuk = 0;
  }
}
/* Küçük video: gerekince oynar, iş bitince durur. basla: "Yola çık"a basıldı (takip birazdan başlayacak): iPhone videoyu ancak dokunuş sırasında
   başlatır, bir kez başlayanı sonra kendimiz sürdürebiliriz. Mikrofon dinlerken durur */
function ekranVideosu(basla) {
  const ac = (EKA_KOR || !!EKA.red) && !document.hidden && !AS.dinle && (basla === true || ekaGerek());
  let v = EKA.v;
  if (!ac) {
    if (v && !v.paused) {
      v.pause();
      sesOturumu(false);
    }
    return;
  }
  if (!v) {
    v = EKA.v = document.createElement('video');
    v.setAttribute('playsinline', '');
    v.src = EKA_VIDEO;
    // "loop" verilmez: iPhone yinelenen videoda ekranı kapatır. Sona varmadan başa alınır
    v.addEventListener('timeupdate', () => {
      if (v.currentTime > 0.5) v.currentTime = Math.random() * 0.4;
    });
  }
  if (!v.paused) return;
  if (!SES.suren) sesOturumu(false); // çalan müzik kesilmesin (164)
  const s = v.play();
  if (s && s.catch) s.catch(() => {});
}
// Yarım dakikaya kalmadan yoklanır: düşen kilit yeniden istenir, durmuş video sürdürülür; ikisi de dokunulmadan başlayamadıysa bir kez söylenir
function ekranBak() {
  if (document.hidden) return;
  if (!ekaGerek() === !!(wake && !wake.released)) ekranAcikTut();
  ekranVideosu();
  if (!(EKA_KOR || EKA.red) || !ekaGerek()) EKA.soz = 0;
  else if (EKA.v && EKA.v.paused && !AS.dinle && !EKA.soz) {
    EKA.soz = 1;
    toast('Ekran açık kalsın diye ekrana bir kez dokunun', 9000);
  }
}
setInterval(ekranBak, 15000);
/* Yola çıkana, konvoya katılana ve canlı konum açana ne yapacağı yazar: konum yalnız ekran açıkken gider. Telefonda ilk üç seferde; sonra da
   kilitleyenin kendi telefonuna bildirim gelir (390 ekranKapandi) */
function ekranSozu() {
  const n = +store.get('it_ekranSoz') || 0;
  if (n < 3)
    setTimeout(() => {
      if (document.hidden || !(watchId != null || AR.w != null || CK.w != null) || (+store.get('it_ekranSoz') || 0) > n) return;
      store.set('it_ekranSoz', n + 1);
      toast('Telefonu kilitlemeyin: ekran kendiliğinden kararır, ' + (CFG && CFG.c ? 'konum gitmeye devam eder.' : 'takip sürer.'), 7000);
    }, 6000);
}
// Kilit de video da dokunuşla alınır (iPhone)
document.addEventListener(
  'click',
  () => {
    ekranVideosu();
    setTimeout(ekranBak, 0); // düğmenin işi bitince: başlayan takip
    setTimeout(ekranBak, 900);
  },
  { capture: true, passive: true }
);
