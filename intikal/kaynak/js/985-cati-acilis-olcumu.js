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
    /* v240: süreler adsız olarak kendi sunucumuza da yazılır (konum, kimlik, kurulum bilgisi yok): yavaş açılan telefonların nerede
       beklediği ekran görüntüsü istemeden görülsün. 8 sn sonra, harita ilk parçası geldiyse onun süresiyle. */
    setTimeout(async () => {
      try {
        const bas = performance.timeOrigin || Date.now() - performance.now(),
          ua = navigator.userAgent || '',
          os = (/OS (\d+)[_.](\d+)/.exec(ua) || []).slice(1).join('.') || (/Android (\d+)/.exec(ua) || [])[1] || '';
        let onb = -1;
        try {
          onb = (await caches.keys()).length;
        } catch (_) {}
        const veri = {
          sw: k.sw,
          sayfa: k.sayfa,
          indi: k.indi,
          hazir: k.hazir,
          harita: window.__haritaT ? Math.round(window.__haritaT - bas) : -1,
          tur: k.tur,
          guv: GUV ? 1 : 0,
          os,
          cihaz: /iPhone|iPad/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : 'diger',
          ekran: window.matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'uygulama' : 'tarayici',
          onb,
          ag: (navigator.connection && navigator.connection.effectiveType) || ''
        };
        fetch(SB + '/rest/v1/acilis_olcum', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK, Prefer: 'return=minimal' },
          body: JSON.stringify({ v: SURUM, veri }),
          keepalive: true
        }).catch(() => {});
      } catch (_) {}
    }, 6500);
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
