/* Açılış ölçümü (v227): her açılışın süreleri telefonda saklanır (son 10) ve adsız olarak sunucuya yazılır (v240). Konum ya da kişisel
   bilgi içermez. v242: kullanıcıya "ekran görüntüsünü iletin" denmez (ölçüm zaten sunucuya gidiyor); servis çalışanı sayfanın nereden
   geldiğini (önbellek/ağ) ve önbelleğin kaç ms'de yanıt verdiğini de söyler. */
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
        let onb = -1,
          sw = null;
        try {
          onb = (await caches.keys()).length;
        } catch (_) {}
        try {
          const c = navigator.serviceWorker && navigator.serviceWorker.controller;
          if (c)
            sw = await Promise.race([
              new Promise(coz => {
                const k = new MessageChannel();
                k.port1.onmessage = m => coz(m.data || null);
                c.postMessage({ tur: 'acilisSor' }, [k.port2]);
              }),
              new Promise(coz => setTimeout(() => coz(null), 1000))
            ]);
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
          ag: (navigator.connection && navigator.connection.effectiveType) || '',
          kay: (sw && typeof sw.kay === 'string' && sw.kay.slice(0, 8)) || '',
          onbMs: sw && isFinite(sw.onb) ? Math.round(sw.onb) : -1,
          /* ekranın altında boş kalan (px): açılışta ve sonra (005); yaprağın iki parçasının arası ve kökün altı (ikisi de 0 olmalı: 31 .ana-ekran) */
          bos: EKRAN.ilk == null ? -1 : [EKRAN.ilk, EKRAN.son, ...yaprakAra()],
          yazi: EKRAN.yazi || undefined // önceki açılışta yazı yazdıktan sonra (005 EKRAN, KLV)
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
  } catch (_) {}
}, 1500);
