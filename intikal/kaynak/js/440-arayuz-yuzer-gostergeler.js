// ===== Yüzer göstergeler: basılı tut → sürükle (konum hatırlanır) =====
(() => {
  const ID = ['navHiz', 'navEta', 'gpsSerit', 'navFab', 'hat'],
    K = 'it_wPos';
  let P = store.get(K) || {};
  const uygula = () =>
    ID.forEach(i => {
      const e = $(i);
      if (!e) return;
      const v = P[i];
      e.style.translate = v ? v[0] + 'px ' + v[1] + 'px' : '';
    });
  const sinirla = (e, i) => {
    const r = e.getBoundingClientRect(),
      v = P[i] || [0, 0];
    let dx = 0,
      dy = 0;
    const ust = Math.max(0, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0) + 4;
    if (r.left < 4) dx = 4 - r.left;
    if (r.right > innerWidth - 4) dx = innerWidth - 4 - r.right;
    if (r.top < ust) dy = ust - r.top;
    const an = $('altNav'),
      alt = an && getComputedStyle(an).display !== 'none' ? an.getBoundingClientRect().top - 6 : innerHeight - 4;
    if (r.bottom > alt) dy = alt - r.bottom;
    if (dx || dy) {
      P[i] = [v[0] + dx, v[1] + dy];
      e.style.translate = P[i][0] + 'px ' + P[i][1] + 'px';
    }
  };
  ID.forEach(i => {
    const e = $(i);
    if (!e) return;
    let t = null,
      sx = 0,
      sy = 0,
      b0 = null,
      aktif = false,
      yut = false,
      pid = null;
    e.addEventListener('pointerdown', ev => {
      if (ev.button > 0) return;
      sx = ev.clientX;
      sy = ev.clientY;
      b0 = (P[i] || [0, 0]).slice();
      pid = ev.pointerId;
      clearTimeout(t);
      t = setTimeout(() => {
        aktif = true;
        yut = true;
        e.classList.add('wSurukle');
        try {
          navigator.vibrate && navigator.vibrate(15);
        } catch (_) {}
        try {
          e.setPointerCapture(pid);
        } catch (_) {}
      }, 380);
    });
    e.addEventListener('pointermove', ev => {
      if (!aktif) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) clearTimeout(t);
        return;
      }
      ev.preventDefault();
      P[i] = [b0[0] + ev.clientX - sx, b0[1] + ev.clientY - sy];
      e.style.translate = P[i][0] + 'px ' + P[i][1] + 'px';
    });
    const bit = () => {
      clearTimeout(t);
      if (!aktif) return;
      aktif = false;
      e.classList.remove('wSurukle');
      sinirla(e, i);
      store.set(K, P);
      setTimeout(() => {
        yut = false;
      }, 350);
    };
    e.addEventListener('pointerup', bit);
    e.addEventListener('pointercancel', bit);
    e.addEventListener(
      'click',
      ev => {
        if (yut) {
          ev.stopPropagation();
          ev.preventDefault();
        }
      },
      true
    );
    e.addEventListener('contextmenu', ev => ev.preventDefault());
  });
  uygula();
  addEventListener('resize', () =>
    setTimeout(
      () =>
        ID.forEach(i => {
          const e = $(i);
          if (e && P[i]) sinirla(e, i);
        }),
      300
    )
  );
  window.wSifirla = () => {
    P = {};
    store.set(K, P);
    uygula();
    toast('Göstergeler varsayılan yerine alındı');
  };
})();
