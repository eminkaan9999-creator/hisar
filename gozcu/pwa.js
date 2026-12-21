/* Hisar Gözcü – sitede: kurulum ipucu, çevrimdışı çalışma ve kendiliğinden güncelleme. */
(function () {
  'use strict';
  var SURUM = 1;   // version.json içindeki "v" bundan büyükse sayfa kendini yeniler
  var $ = function (id) { return document.getElementById(id); };

  // Yeni sürüm: nöbet kapalıyken ve bir kez denenir. Nöbet açıkken dinleme kesilmesin diye beklenir.
  function denetle() {
    if (navigator.onLine === false) return;
    var m = $('mode');
    if (m && m.textContent !== 'Kapalı') return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var yeni = j && Number(j.v);
        if (!(yeni > SURUM)) return;
        if ($('mode') && $('mode').textContent !== 'Kapalı') return;
        var denendi = null;
        try { denendi = sessionStorage.getItem('hisar-gozcu.surum'); sessionStorage.setItem('hisar-gozcu.surum', String(yeni)); } catch (e) { return; }
        if (denendi === String(yeni)) return;   // aynı sürüm için bir kez dene, döngüye girme
        location.replace(location.pathname + '?v=' + yeni);
      })
      .catch(function () {});
  }
  denetle();
  setInterval(denetle, 10 * 60000);
  addEventListener('online', denetle);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') denetle(); });

  // Bağlantıyı tarayıcıda açana uygulama olarak nasıl kurulacağını söyler; kurulu uygulamada görünmez.
  var kurulu = navigator.standalone === true || (!!window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  var kutu = $('ipucu');
  if (kutu && !kurulu) {
    var ua = navigator.userAgent || '';
    var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var yazi = ios ? 'Uygulama olarak kurmak için Safari\'de Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokunun.'
      : /Android/.test(ua) ? 'Uygulama olarak kurmak için tarayıcı menüsünden “Ana ekrana ekle”ye dokunun.' : '';
    if (yazi) { kutu.textContent = yazi; kutu.hidden = false; }
  }

  // Ana ekrana eklenince internet olmadan da açılsın
  try { if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
})();
