// ===== ORTAK PENCERE DÜZENİ: üstte ✕, tutamaktan/üst kısımdan aşağı çekerek kapatma, boşluğa dokununca kapatma =====
const PS_KORUMA = new Set(['ovDur', 'ovOnay', 'kur', 'ovMsj']);
function psKapatBtn(sh) {
  const r = sh.getBoundingClientRect();
  const L = [...sh.querySelectorAll('button,[role=button]')].filter(
    b =>
      !b.classList.contains('psX') &&
      (/^(✕|×|x|X|Kapat)$/.test((b.textContent || '').trim()) || /^kapat$/i.test((b.getAttribute('aria-label') || '').trim()))
  );
  return (
    L.find(b => {
      const q = b.getBoundingClientRect();
      return q.width > 0 && q.top < r.top + 110;
    }) ||
    L.find(b => (b.textContent || '').trim() === 'Kapat' && b.offsetParent) ||
    null
  );
}
function psKapat(ov) {
  if (!ov || !ov.classList.contains('open')) return;
  if (ov.id === 'ovHesap' && $('hsKapat') && $('hsKapat').hidden) return;
  const sh = ov.querySelector('.sheet');
  const b = sh && psKapatBtn(sh);
  if (b) {
    b.click();
    if (!ov.classList.contains('open')) return;
  }
  ov.classList.remove('open');
  try {
    altNavIsaret('harita');
  } catch (_) {}
}
function psHazirla(ov) {
  if (!ov || ov.dataset.ps || PS_KORUMA.has(ov.id)) return;
  const sh = ov.querySelector(':scope>.sheet');
  if (!sh) return;
  ov.dataset.ps = '1';
  sh.classList.add('ps');
  try {
    new MutationObserver(() => psTara()).observe(ov, { attributes: true, attributeFilter: ['class'] });
  } catch (_) {}
  const bar = document.createElement('div');
  bar.className = 'psBar';
  bar.innerHTML = '<i></i>';
  sh.insertBefore(bar, sh.firstChild);
  // üst kısımda kapatma düğmesi yoksa ekle
  requestAnimationFrame(() => {
    if (!ov.classList.contains('open')) return;
    psXEkle(ov, sh, bar);
  });
  ov.addEventListener('click', e => {
    if (e.target === ov && !ov.dataset.perdeKapali) psKapat(ov);
  });
  // aşağı çekerek kapatma
  let y0 = null,
    dy = 0,
    bas = false;
  const ilk = e => {
    const t = e.touches[0],
      r = sh.getBoundingClientRect();
    if (sh.scrollTop > 2) return;
    const ust = t.clientY - r.top < 64 || bar.contains(e.target);
    if (!ust) return;
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    y0 = t.clientY;
    dy = 0;
    bas = true;
    sh.classList.add('sur');
  };
  const hareket = e => {
    if (!bas) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    if (dy > 4) {
      sh.style.transform = 'translateY(' + dy + 'px)';
      e.preventDefault();
    }
  };
  const bitir = () => {
    if (!bas) return;
    bas = false;
    sh.classList.remove('sur');
    sh.classList.add('don');
    if (dy > 110) {
      sh.style.transform = 'translateY(100%)';
      setTimeout(() => {
        sh.style.transform = '';
        sh.classList.remove('don');
        psKapat(ov);
      }, 200);
    } else {
      sh.style.transform = '';
      setTimeout(() => sh.classList.remove('don'), 230);
    }
  };
  sh.addEventListener('touchstart', ilk, { passive: true });
  sh.addEventListener('touchmove', hareket, { passive: false });
  sh.addEventListener('touchend', bitir);
  sh.addEventListener('touchcancel', bitir);
}
function psXEkle(ov, sh, bar) {
  if (sh.querySelector('.psX')) return;
  const b = psKapatBtn(sh),
    r = sh.getBoundingClientRect();
  if (b) {
    const q = b.getBoundingClientRect();
    if (q.top < r.top + 110) return;
  }
  const x = document.createElement('button');
  x.className = 'psX';
  x.type = 'button';
  x.setAttribute('aria-label', 'Pencereyi kapat');
  x.textContent = '✕';
  x.onclick = e => {
    e.stopPropagation();
    psKapat(ov);
  };
  bar.appendChild(x);
}
function psTara() {
  document.querySelectorAll('.ov').forEach(ov => {
    psHazirla(ov);
    if (ov.classList.contains('open') && ov.dataset.ps) {
      const sh = ov.querySelector(':scope>.sheet'),
        bar = sh && sh.querySelector('.psBar');
      if (sh && bar && !ov.dataset.psx) {
        ov.dataset.psx = '1';
        requestAnimationFrame(() => psXEkle(ov, sh, bar));
      }
    }
    if (!ov.classList.contains('open')) delete ov.dataset.psx;
  });
}
try {
  new MutationObserver(() => psTara()).observe(document.body, { childList: true });
} catch (_) {}
setTimeout(psTara, 500);
// çekmece: sola çekerek kapat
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
