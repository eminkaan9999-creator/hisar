// ===== Sağ hızlı düğmeler ve yolda bildir =====
(() => {
  const KAT = ['harita', 'uydu', 'gece', 'oto'],
    KAD = { uydu: 'Uydu', harita: 'Harita', gece: 'Gece', oto: 'Otomatik (gün ışığına göre)' };
  $('fKatman').onclick = () => {
    const on = document.querySelector('.altlik button.on') || document.querySelector('.altlik button[aria-pressed="true"]');
    const su = on ? on.dataset.a : 'uydu';
    const yeni = KAT[(KAT.indexOf(su) + 1) % KAT.length];
    const b = document.querySelector('.altlik button[data-a="' + yeni + '"]');
    if (b) b.click();
    toast('Harita: ' + KAD[yeni]);
  };
  $('fOrtala').onclick = () => {
    const b = $('bOrtala');
    if (b) b.click();
    else {
      try {
        follow = true;
        navOrtala(lastFix || pointAt(prog));
      } catch (_) {}
    }
  };
  const T_ = [
    ['🎯', 'Kontrol noktasına vardık'],
    ['🪖', 'Personel sayımı tamam'],
    ['🛡️', 'Emniyet tedbiri alındı'],
    ['🚛', 'Araç geride kaldı'],
    ['🔧', 'Araç arızası'],
    ['🚑', 'Sağlık desteği gerekli'],
    ['📡', 'Haberleşme zayıf'],
    ['⛽', 'Yakıt ikmali'],
    ['☕', 'Mola veriyoruz'],
    ['🚦', 'Trafik yoğun'],
    ['💥', 'Kaza var'],
    ['🚧', 'Yol çalışması'],
    ['⛔', 'Yol kapalı'],
    ['👮', 'Jandarma/polis kontrolü'],
    ['🌫️', 'Görüş kötü'],
    ['🧊', 'Yol buzlu'],
    ['🐑', 'Yolda hayvan'],
    ['✅', 'Sorun yok, devam']
  ];
  $('bdIzgara').innerHTML = T_.map((x, i) => '<button data-i="' + i + '"><span>' + x[0] + '</span>' + x[1] + '</button>').join('');
  $('bdKapat').onclick = () => $('ovBildir').classList.remove('open');
  $('fBildir').onclick = () => {
    if (!hesapVar()) {
      toast('Bildirim için hesabınızla giriş yapın');
      return;
    }
    $('ovBildir').classList.add('open');
  };
  $('bdIzgara')
    .querySelectorAll('button')
    .forEach(
      b =>
        (b.onclick = async () => {
          const x = T_[+b.dataset.i];
          $('ovBildir').classList.remove('open');
          let yer = '';
          try {
            const n = nextIdx();
            if (n >= 0) yer = ' · ' + kod(n) + ' ' + ad(n) + ' noktasına ' + Math.max(0, Math.round((WPD[n] - prog) / 1000)) + ' km kala';
          } catch (_) {}
          const bz =
            (watchId != null && lastFix) ||
            (typeof AR !== 'undefined' && AR.w != null && AR.ll) ||
            (typeof CK !== 'undefined' && CK.w != null && CK.ll) ||
            (typeof GM !== 'undefined' && GM.ll && Date.now() - GM.t < 120000 && GM.ll) ||
            null;
          const ll = bz ? ' · konum ' + bz[0].toFixed(4) + ', ' + bz[1].toFixed(4) : '';
          const pl = (() => {
            try {
              if (watchId != null || (typeof AR !== 'undefined' && AR.w != null)) return kendiPlaka() || '';
              return adDuzelt((kimBilgi() || {}).ad || '');
            } catch (_) {
              return '';
            }
          })(); /* bildireni doğru yaz: konvoy aracı, katılan araç ya da kişi */
          const met = x[0] + ' ' + x[1].toLocaleUpperCase('tr') + (pl ? ' – ' + pl : '') + ' · saat ' + hm(Date.now()) + yer + ll;
          const ok = await msjGonder(met, '');
          if (ok) toast('✅ Bildirildi: ' + x[1]);
          else bdKuyruk(met, x[1]);
        })
    );
})();
// bağlantı yokken yolda bildir kaybolmasın: sıraya al, bağlantı gelince gönder
function bdKuyruk(met, ad_) {
  const Q = store.get('it_bdQ') || [];
  Q.push({ met, t: Date.now() });
  store.set('it_bdQ', Q.slice(-20));
  toast('📡 Bağlantı yok – "' + ad_ + '" bildirimi bağlantı gelince gönderilecek');
}
async function bdKuyrukGonder() {
  const Q = store.get('it_bdQ') || [];
  if (!Q.length || bdKuyrukGonder.yuk) return;
  bdKuyrukGonder.yuk = 1;
  try {
    const kalan = [];
    for (const q of Q) {
      if (Date.now() - q.t > 6 * 3600e3) continue;
      const ok = await msjGonder(q.met + (Date.now() - q.t > 60000 ? ' (gecikmeli iletildi)' : ''), '');
      if (!ok) kalan.push(q);
    }
    store.set('it_bdQ', kalan);
    if (!kalan.length && Q.length) toast('✅ Bekleyen bildirimler gönderildi');
  } finally {
    bdKuyrukGonder.yuk = 0;
  }
}
setInterval(() => {
  if (!document.hidden && navigator.onLine !== false) bdKuyrukGonder();
}, 20000);
window.addEventListener('online', () => setTimeout(bdKuyrukGonder, 1500));
