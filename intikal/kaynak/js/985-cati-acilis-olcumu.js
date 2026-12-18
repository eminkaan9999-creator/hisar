/* Açılış ölçümü (v227): her açılışın süreleri telefonda saklanır (son 10). Açılış 5 sn'yi aşarsa bir kez nedeni söylenir:
   sayfa geç mi geldi (servis çalışanı / önbellek / ağ), yoksa sayfa geldikten sonra mı uzadı. Konum ya da kişisel bilgi içermez. */
setTimeout(() => {
  try {
    const n = performance.getEntriesByType('navigation')[0];
    if (!n) return;
    const yuv = x => Math.max(0, Math.round(x || 0)),
      k = {
        t: Date.now(),
        v: SURUM,
        sw: n.workerStart > 0 ? yuv(n.workerStart) : -1, // servis çalışanının uyanması
        sayfa: yuv(n.responseStart), // sayfanın ilk baytı
        indi: yuv(n.responseEnd), // sayfanın tamamı
        hazir: yuv(performance.now() - (Date.now() - (window.__hazirT || Date.now()))),
        tur: n.type || ''
      };
    const L = (store.get('it_acOlcum') || []).slice(-9);
    L.push(k);
    store.set('it_acOlcum', L);
    if (k.hazir > 5000 && !sessionStorage.getItem('it_acOlcumDedi')) {
      sessionStorage.setItem('it_acOlcumDedi', '1');
      const sn = x => (x / 1000).toFixed(1).replace('.', ',');
      toast(
        '⏱ Açılış ' + sn(k.hazir) + ' sn sürdü: sayfa ' + sn(k.indi) + ' sn’de geldi' + (k.sw >= 0 ? ' (servis çalışanı ' + sn(k.sw) + ' sn)' : '') + '. Bu ekranın görüntüsünü geliştiriciye iletin.'
      );
    }
  } catch (_) {}
}, 1500);
