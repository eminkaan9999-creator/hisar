// ===== Harita ekranının göstergeleri: üstte açılan şeridin boyu, haritadan yer seçme kipi, hızın rengi =====
// Üst parçanın altında açılan şerit (.bant.acik: bilgi notu, planlar, hızlı konvoy, yeni sürüm; konvoy uyarı yuvası .ana-uyari; ölçme şeridi, 500)
// haritanın üst kısmını örter: örtülen boy #mapw'ye --bant-ust olarak yazılır, haritanın üstündeki kartlar şeridin altından başlar.
// Şerit açılıp kapanınca boyu 0 ↔ h olur: gözlemci yalnız bu değişimlerde çalışır. İki şerit birlikte açıksa sonra açılan öncekinin altında
// durur (--uy, 31): aynı yere açılınca konvoy uyarısı bilgi notunun düğmelerini örtüyordu (v271).
let bantIzle = () => {}; // sonradan kurulan bandı da izletir
(() => {
  const mw = $('mapw'),
    B = [...document.querySelectorAll('.bant,.ana-uyari')],
    A = []; // açık şeritler, açılış sırasıyla
  if (!mw || !B.length || typeof ResizeObserver !== 'function') return;
  const olc = () => {
    let alt = 0,
      uy = 0;
    B.forEach(b => {
      const i = A.indexOf(b);
      if (i >= 0 && !b.offsetHeight) A.splice(i, 1);
      if (i < 0 && b.offsetHeight) b._ust ? A.unshift(b) : A.push(b);
    });
    A.forEach(b => {
      if (b._uy !== uy) b.style.setProperty('--uy', (b._uy = uy) + 'px');
      uy += b.offsetHeight;
      alt = Math.max(alt, b.offsetTop + b.offsetHeight);
    });
    if (ORNEK) $('toast').style.setProperty('--uy', $('ornBant').offsetHeight + 'px'); // örnek sürüşün şeridi hep durur, kısa bildirim altına iner
    const v = alt ? Math.max(0, Math.round(alt - mw.getBoundingClientRect().top)) + 'px' : '';
    if (mw.style.getPropertyValue('--bant-ust') === v) return;
    if (v) mw.style.setProperty('--bant-ust', v);
    else mw.style.removeProperty('--bant-ust');
    navOlc();
  };
  try {
    const ro = new ResizeObserver(olc);
    B.forEach(b => ro.observe(b));
    bantIzle = b => {
      b._ust = 1; // ölçme şeridi hep ekranın üst kenarındadır, öbürleri onun altına iner
      B.push(b);
      ro.observe(b);
    };
  } catch (_) {}
})();
// Haritadan yer seçilirken (varış, durak ekleme ve sürükleme, plan noktası, ölçme) harita bütün ekrandır: arama çubuğu, panel ve ana işler çekilir
// (31: body.haritaSec), yönerge üstte durur. Kipi açıp kapatanlar çağırır (350, 140, 500)
function haritaSecYaz() {
  sinifYaz(document.body, 'haritaSec', !!(HZ.hm || DZ.sec || DZ.surukle || PL.ekle || OLC.on));
  toastTasi(); // görünen kısa bildirim yönergenin altına iner
}
/* Hızın rengi: sınıra 5 km/sa kala turuncu, sınır 3 km/sa aşılınca kırmızı; yanındaki levha geçerli sınırdır (490 hzSinir). Sınır 0 ise (yalnız
   haritaya bakılıyor) levha ve renk yoktur */
function hizRenk(v, sinir) {
  const e = $('navHiz'),
    s = Math.round(+sinir) || 0;
  sinifYaz(e, 'hizli', s > 0 && v > s + 3);
  sinifYaz(e, 'yakin', s > 0 && v > s - 5 && v <= s + 3);
  yaz($('nhS'), s || '');
  gizle($('nhS'), !s);
}
