/* HİSAR UÇAN GÖZ — anlatım: Türkçe seslendirme (cihazın kendi sesi) ve altyazı. Dersler ve tanıtım turu kullanır.
   UG.anlat.soyle(metin, {ses: metin yerine okunacak yazı, sonra(): bitince})   önceki cümleyi keser
   UG.anlat.sus()        sesi ve altyazıyı kapatır
   UG.anlat.konusuyor    şu anda bir cümle okunuyor ya da altyazı süresi dolmadı
   Ses yoksa ya da ayarlardan kapalıysa altyazı, okuma süresi kadar ekranda kalır. */
(function () {
  'use strict';
  const UG = window.UG;
  UG.ayarVarsayilan.anlatim = 1;                              // 1: ses ve altyazı, 0: yalnız altyazı
  const S = window.speechSynthesis || null;
  let el = null, no = 0, bitis = 0, ses = null, dur = null;

  const kutu = () => {
    if (el) return el;
    UG.css([
      '#altyazi { position: absolute; left: 50%; bottom: calc(max(12px, var(--sb)) + 58px); transform: translateX(-50%); width: max-content; max-width: min(86%, 620px); z-index: 6; pointer-events: none;',
      '  padding: 7px 13px 8px; border-radius: 8px; background: rgba(5, 9, 11, 0.8); color: var(--ink); font-weight: 500; font-size: 15px; line-height: 1.35; text-align: center; opacity: 0; transition: opacity 0.2s; }',
      '#altyazi.on { opacity: 1; }',
      '@media (prefers-reduced-motion: reduce) { #altyazi { transition: none; } }',
    ].join('\n'));
    el = document.createElement('div');
    el.id = 'altyazi'; el.setAttribute('role', 'status');
    document.getElementById('app').appendChild(el);
    return el;
  };
  // cihazdaki en iyi Türkçe ses (sesler sonradan yüklenebilir: her seferinde bakılır)
  const sec = () => {
    if (ses || !S) return ses;
    const L = S.getVoices().filter((v) => /^tr/i.test(v.lang));
    ses = L.find((v) => v.localService) || L[0] || null;
    return ses;
  };
  if (S && 'onvoiceschanged' in S) S.onvoiceschanged = () => { ses = null; sec(); };

  const A = (UG.anlat = {
    get konusuyor() { return performance.now() < bitis; },
    soyle(metin, o) {
      o = o || {};
      A.sus();
      const n = ++no, k = kutu(), st = UG.settings || {}, okunan = o.ses || metin;
      const sure = 900 + okunan.length * 62;                   // rahat okuma süresi (ms)
      k.textContent = metin;
      k.classList.add('on');
      let bitti = false;
      const son = () => { if (bitti || n !== no) return; bitti = true; bitis = 0; clearTimeout(dur); k.classList.remove('on'); if (o.sonra) o.sonra(); };
      bitis = performance.now() + sure;
      const v = st.anlatim !== 0 && st.sound !== 0 ? sec() : null;
      if (!v) { dur = setTimeout(son, sure); return; }
      const u = new SpeechSynthesisUtterance(okunan);
      u.voice = v; u.lang = v.lang; u.rate = 1.03; u.volume = st.sound === 2 ? 1 : 0.75;
      u.onend = son; u.onerror = () => { if (!bitti && n === no) { clearTimeout(dur); dur = setTimeout(son, Math.max(0, bitis - performance.now())); } };
      bitis = performance.now() + sure * 2.2;
      dur = setTimeout(son, sure * 2.2);                       // bazı cihazlar bitişi bildirmez
      try { S.speak(u); } catch (e) { u.onerror(); }
    },
    sus() {
      no++; bitis = 0; clearTimeout(dur);
      if (S && (S.speaking || S.pending)) S.cancel();
      if (el) el.classList.remove('on');
    },
  });
  UG.ekle({
    ad: 'anlatim',
    kur() { UG.ui.ayarSec({ ad: 'Sesli anlatım', anahtar: 'anlatim', sec: [[1, 'Açık'], [0, 'Yalnız altyazı']] }); },
    menu() { A.sus(); },
    duraklat() { A.sus(); },
  });
})();
