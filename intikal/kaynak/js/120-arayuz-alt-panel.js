// ---- Alt panel: üç boy (küçük · olağan · büyük) ----
// Gövde sınıfı: panel-kucuk / (yok) / panel-buyuk. Tutamaktan, arama satırından, durum satırından ve alttaki güzergah satırından
// (yolda kalan süre) yukarı/aşağı çekilir: sürüklerken panel yalnız transform ile parmağı izler (--panel-y), bırakınca yeni boyuna
// kayarak oturur (≤220 ms). Tutamağa, güzergah satırına (560) ve kalan süreye dokunmak ya da Enter/Boşluk küçük ↔ olağan arasında
// geçer. Küçük boy hatırlanır (it_kucuk). Yatay telefonda panel yan sütundur: boy sınıfları konmaz, içeriğin hepsi görünür.
const PANEL = { kucult: () => {}, degis: () => {} }; // kucult: yola çıkınca harita öne gelsin (390 startStop); degis: 560 anaGuzTikla
(() => {
  const P = $('panel'),
    T = $('tutamak'),
    D = P.querySelector('.panel-durum'),
    B = document.body,
    yatay = matchMedia('(orientation: landscape) and (max-height: 540px)');
  let suan = 'o';
  const boy = () => suan;
  const yaz = k => {
    suan = k;
    B.classList.toggle('panel-kucuk', k === 'k' && !yatay.matches);
    B.classList.toggle('panel-buyuk', k === 'b' && !yatay.matches);
    T.setAttribute('aria-expanded', String(k !== 'k'));
    T.setAttribute('aria-label', k === 'k' ? 'Paneli aç' : 'Paneli küçült');
  };
  let gecT = 0,
    sonSurukle = 0;
  const gecBitir = () => {
    P.classList.remove('panel-sur', 'panel-gec');
    P.style.removeProperty('--panel-y');
  };
  // Yeni boya geçer. Panelin ekrandaki yeri (sürükleme payıyla) ölçülür, düzen değişir, panel eski yerinden yenisine kayar.
  const kur = k => {
    const eski = boy(),
      ust0 = P.getBoundingClientRect().top;
    clearTimeout(gecT);
    gecBitir();
    if (k !== eski) {
      yaz(k);
      store.set('it_kucuk', k === 'k' ? 1 : 0);
      if (k === 'k') {
        const ic = P.querySelector('.panel-icerik');
        if (ic) ic.scrollTop = 0;
      } else
        try {
          noktaListYaz(); // kapalı yaprakta yazılmaz (100, 470)
          yolYerYaz();
        } catch (_) {}
    }
    const fark = Math.round(ust0 - P.getBoundingClientRect().top);
    if (Math.abs(fark) > 1 && !yatay.matches) {
      P.style.setProperty('--panel-y', fark + 'px');
      P.classList.add('panel-sur');
      P.getBoundingClientRect(); // başlangıç yeri uygulansın
      P.classList.add('panel-gec');
      P.style.setProperty('--panel-y', '0px');
      gecT = setTimeout(gecBitir, 360);
    }
    if (k !== eski)
      setTimeout(() => {
        try {
          haritaBoyut();
        } catch (_) {}
      }, 340);
  };
  const degis = () => kur(boy() === 'k' ? 'o' : 'k');
  PANEL.degis = degis;
  PANEL.kucult = () => boy() !== 'k' && kur('k');
  // ---- sürükleme ----
  let iz = null,
    kare = 0;
  const ciz = () => {
    kare = 0;
    if (iz && iz.surukle) P.style.setProperty('--panel-y', iz.dy + 'px');
  };
  const bas = e => {
    if (iz || yatay.matches || (e.pointerType === 'mouse' && e.button !== 0)) return;
    iz = { id: e.pointerId, el: e.currentTarget, y0: e.clientY, son: e.clientY, sonT: e.timeStamp, hiz: 0, dy: 0, surukle: false };
  };
  const hareket = e => {
    if (!iz || e.pointerId !== iz.id) return;
    const dy = e.clientY - iz.y0;
    if (!iz.surukle) {
      if (Math.abs(dy) < 6) return;
      iz.surukle = true;
      try {
        iz.el.setPointerCapture(e.pointerId);
      } catch (_) {}
      clearTimeout(gecT);
      P.classList.remove('panel-gec');
      P.classList.add('panel-sur');
    }
    const dt = e.timeStamp - iz.sonT;
    if (dt > 0) iz.hiz = (e.clientY - iz.son) / dt;
    iz.son = e.clientY;
    iz.sonT = e.timeStamp;
    // gidilecek boy yoksa (küçükken aşağı, büyükken yukarı) panel dirençle, üçte bir oranında izler
    const k = boy(),
      dirend = (dy > 0 && k === 'k') || (dy < 0 && k === 'b');
    iz.dy = Math.round(Math.max(-220, Math.min(220, dirend ? dy / 3 : dy)));
    if (!kare) kare = requestAnimationFrame(ciz);
  };
  const birak = e => {
    if (!iz || e.pointerId !== iz.id) return;
    const s = iz;
    iz = null;
    if (kare) cancelAnimationFrame(kare);
    kare = 0;
    if (!s.surukle) return;
    sonSurukle = Date.now();
    const dy = e.clientY - s.y0,
      k = boy();
    let yon = 0;
    if (e.type === 'pointerup') {
      if (dy > 40 || (dy > 12 && s.hiz > 0.5)) yon = 1;
      else if (dy < -40 || (dy < -12 && s.hiz < -0.5)) yon = -1;
    }
    kur(yon > 0 ? (k === 'b' ? 'o' : 'k') : yon < 0 ? (k === 'k' ? 'o' : 'b') : k);
  };
  [T, D, $('araCubuk'), $('anaGuz'), $('navEta')].forEach(el => {
    el.addEventListener('pointerdown', bas);
    el.addEventListener('pointermove', hareket);
    el.addEventListener('pointerup', birak);
    el.addEventListener('pointercancel', birak);
    // sürükleme biterken gelen dokunuş düğmenin işini (arama, hesap) başlatmasın
    el.addEventListener(
      'click',
      e => {
        if (Date.now() - sonSurukle > 400) return;
        e.stopPropagation();
        e.preventDefault();
      },
      true
    );
  });
  // ---- dokunma ve klavye ----
  T.addEventListener('click', degis);
  $('navEta').addEventListener('click', degis);
  T.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      degis();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const k = boy();
      kur(e.key === 'ArrowUp' ? (k === 'k' ? 'o' : 'b') : k === 'b' ? 'o' : 'k');
    }
  });
  D.addEventListener('click', e => {
    if (boy() === 'k' && !e.target.closest('button,a,.gpsDur')) kur('o');
  });
  yaz(store.get('it_kucuk') === 0 ? 'o' : 'k'); // açılışta harita görünsün: panel küçük (kullanıcı büyüttüyse öyle kalır)
  try {
    yatay.addEventListener('change', () => yaz(suan));
  } catch (_) {}
})();
