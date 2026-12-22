// ===== "Tümü" yaprağı: aşağı çekerek kapatma =====
// (Pencerelerin ortak davranışı 005-cekirdek-arayuz.js içindedir; yaprağın açılıp kapanması 560-arayuz-gezinme.js içindedir.)
// Tutamaktan, başlıktan ya da listenin en başındayken listeden aşağı çekilen yaprak parmağı izler (yalnız transform: --menu-y).
// 110 px'ten fazla çekilince ya da hızlı fırlatılınca kapanır, azsa yerine döner. Liste kayarken kaydırma tarayıcıdadır.
(() => {
  const C = $('cekmece'),
    G = $('ovMenu');
  let iz = null,
    kare = 0;
  const ciz = () => {
    kare = 0;
    if (iz && iz.cek) C.style.setProperty('--menu-y', iz.dy + 'px');
  };
  // Çekişin ardından tarayıcının üretebileceği tıklama yutulur (bir özelliği açmasın): yalnız yeni bir dokunuş başlamadan önceki ilk tıklama
  const tiklamaYut = () => {
    const bitir = () => {
      window.removeEventListener('click', yut, true);
      window.removeEventListener('pointerdown', bitir, true);
      clearTimeout(sure);
    };
    const yut = e => {
      if (C.contains(e.target)) {
        e.stopPropagation();
        e.preventDefault();
      }
      bitir();
    };
    window.addEventListener('click', yut, true);
    window.addEventListener('pointerdown', bitir, true);
    const sure = setTimeout(bitir, 400);
  };
  const birak = (dy, hiz, iptal) => {
    C.classList.remove('sur');
    C.style.removeProperty('--menu-y');
    if (!iptal && (dy > 110 || (dy > 24 && hiz > 0.5))) cekmeceKapat();
  };
  // tutamak ve başlık: parmak doğrudan yaprağı tutar
  const bas = e => {
    if (iz || !C.classList.contains('acik') || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('input,button')) return;
    iz = { id: e.pointerId, el: e.currentTarget, y0: e.clientY, son: e.clientY, sonT: e.timeStamp, hiz: 0, dy: 0, cek: false };
  };
  const hareket = e => {
    if (!iz || e.pointerId !== iz.id) return;
    const dy = e.clientY - iz.y0;
    if (!iz.cek) {
      if (Math.abs(dy) < 6) return;
      iz.cek = true;
      try {
        iz.el.setPointerCapture(e.pointerId);
      } catch (_) {}
      C.classList.add('sur');
    }
    const dt = e.timeStamp - iz.sonT;
    if (dt > 0) iz.hiz = (e.clientY - iz.son) / dt;
    iz.son = e.clientY;
    iz.sonT = e.timeStamp;
    iz.dy = Math.max(0, Math.round(dy));
    if (!kare) kare = requestAnimationFrame(ciz);
  };
  const bitir = e => {
    if (!iz || e.pointerId !== iz.id) return;
    const s = iz;
    iz = null;
    if (kare) cancelAnimationFrame(kare);
    kare = 0;
    if (!s.cek) return;
    tiklamaYut();
    birak(s.dy, s.hiz, e.type !== 'pointerup');
  };
  [$('menuTutac'), C.querySelector('.cekmece-bas')].forEach(el => {
    el.addEventListener('pointerdown', bas);
    el.addEventListener('pointermove', hareket);
    el.addEventListener('pointerup', bitir);
    el.addEventListener('pointercancel', bitir);
  });
  // liste en baştayken aşağı çekiş de yaprağı indirir (dokunma olayları: kaydırmayı tarayıcıdan geri almak gerekir)
  let d = null;
  G.addEventListener(
    'touchstart',
    e => {
      const t = e.touches[0];
      d =
        e.touches.length === 1 && G.scrollTop <= 0 && !e.target.closest('input[type=range]')
          ? { y0: t.clientY, x0: t.clientX, son: t.clientY, sonT: e.timeStamp, hiz: 0, dy: 0, cek: false }
          : null;
    },
    { passive: true }
  );
  G.addEventListener(
    'touchmove',
    e => {
      if (!d) return;
      const t = e.touches[0],
        dy = t.clientY - d.y0;
      if (!d.cek) {
        if (Math.abs(dy) < 6 && Math.abs(t.clientX - d.x0) < 6) return;
        if (dy <= 0 || Math.abs(t.clientX - d.x0) > dy || G.scrollTop > 0) {
          d = null;
          return;
        }
        d.cek = true;
        C.classList.add('sur');
      }
      if (e.cancelable) e.preventDefault();
      const dt = e.timeStamp - d.sonT;
      if (dt > 0) d.hiz = (t.clientY - d.son) / dt;
      d.son = t.clientY;
      d.sonT = e.timeStamp;
      d.dy = Math.max(0, Math.round(dy));
      C.style.setProperty('--menu-y', d.dy + 'px');
    },
    { passive: false }
  );
  const son = e => {
    const s = d;
    d = null;
    if (!s || !s.cek) return;
    tiklamaYut();
    birak(s.dy, s.hiz, e.type === 'touchcancel');
  };
  G.addEventListener('touchend', son);
  G.addEventListener('touchcancel', son);
})();
