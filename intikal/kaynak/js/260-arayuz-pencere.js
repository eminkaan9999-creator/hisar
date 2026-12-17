// ===== Çekmece: sola çekerek kapatma =====
// (Pencerelerin ortak davranışı 005-cekirdek-arayuz.js içindedir.)
(() => {
  let x0 = null,
    dx = 0;
  document.addEventListener(
    'touchstart',
    e => {
      const c = $('cekmece');
      if (!c || !c.classList.contains('acik') || !c.contains(e.target)) return;
      x0 = e.touches[0].clientX;
      dx = 0;
    },
    { passive: true }
  );
  document.addEventListener(
    'touchmove',
    e => {
      if (x0 == null) return;
      const c = $('cekmece');
      dx = Math.min(0, e.touches[0].clientX - x0);
      if (dx < -8) {
        c.classList.add('sur');
        c.style.transform = 'translateX(' + dx + 'px)';
      }
    },
    { passive: true }
  );
  document.addEventListener('touchend', () => {
    if (x0 == null) return;
    const c = $('cekmece');
    x0 = null;
    c.classList.remove('sur');
    c.style.transform = '';
    if (dx < -80) cekmeceKapat();
  });
})();
