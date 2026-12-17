// ---- alt panel: aşağı çek = küçült, yukarı çek = büyüt ----
(() => {
  const t = $('tutamak'),
    P = $('panel');
  let y0 = null;
  // üç kademe: küçük (k) / normal (n) / büyük (b)
  const kur = k => {
    try {
      P.scrollTop = 0;
    } catch (_) {}
    document.body.classList.toggle('kucuk', k === 'k');
    document.body.classList.toggle('buyuk', k === 'b');
    store.set('it_kucuk', k === 'k' ? 1 : 0);
    setTimeout(() => {
      try {
        map.invalidateSize();
      } catch (e) {}
    }, 260);
  };
  const su = () => (document.body.classList.contains('kucuk') ? 'k' : document.body.classList.contains('buyuk') ? 'b' : 'n');
  const ayarla = k => kur(k ? 'k' : 'n');
  if (store.get('it_kucuk') === 1) ayarla(true);
  t.onclick = () => kur(su() === 'k' ? 'n' : 'k');
  const bas = e => {
      y0 = (e.touches ? e.touches[0] : e).clientY;
    },
    bit = e => {
      if (y0 == null) return;
      const y = (e.changedTouches ? e.changedTouches[0] : e).clientY,
        d = y - y0;
      y0 = null;
      const s_ = su();
      if (d > 30) kur(s_ === 'b' ? 'n' : 'k');
      else if (d < -30) kur(s_ === 'k' ? 'n' : 'b');
    };
  [t, $('durum').parentElement].forEach(el => {
    el.addEventListener('touchstart', bas, { passive: true });
    el.addEventListener('touchend', bit);
  });
  // panelin üst kısmından (ilk 110 px) her yerden sürüklenebilir; içerik kaydırılmışken devreye girmez
  P.addEventListener(
    'touchstart',
    e => {
      if (y0 != null) return;
      const r = P.getBoundingClientRect(),
        y = e.touches[0].clientY;
      if (P.scrollTop <= 0 && y - r.top < 110) bas(e);
    },
    { passive: true }
  );
  P.addEventListener('touchend', e => {
    if (y0 != null) bit(e);
  });
})();
