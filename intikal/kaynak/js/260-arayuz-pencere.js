// ===== Çekmece: sola çekerek kapatma =====
// (Pencerelerin ortak davranışı 005-cekirdek-arayuz.js içindedir; çekmecenin açılıp kapanması 560-arayuz-gezinme.js içindedir.)
// Çekmece ya da perde üzerinde sola çekilen parmağı çekmece izler (yalnız transform: --menu-x). 80 px'ten fazla çekilince ya da
// hızlı fırlatılınca kapanır, azsa yerine döner. Dikey kaydırma (menü listesi) tarayıcıda kalır: çekmece touch-action: pan-y.
(() => {
  const C = $('cekmece');
  let iz = null,
    kare = 0;
  const ciz = () => {
    kare = 0;
    if (iz && iz.yatay) C.style.setProperty('--menu-x', iz.dx + 'px');
  };
  // Kısa bir çekişin ardından tarayıcının o hareketten üretebileceği tıklama yutulur (bir menü satırını açmasın). Yalnız
  // çekmece ya da perde üzerindeki ilk tıklama ve yalnız yeni bir dokunuş başlamadan önce: ardından gelen dokunuş engellenmez.
  const tiklamaYut = () => {
    const P = $('cekPerde');
    const bitir = () => {
      window.removeEventListener('click', yut, true);
      window.removeEventListener('pointerdown', bitir, true);
      clearTimeout(sure);
    };
    const yut = e => {
      if (C.contains(e.target) || P.contains(e.target)) {
        e.stopPropagation();
        e.preventDefault();
      }
      bitir();
    };
    window.addEventListener('click', yut, true);
    window.addEventListener('pointerdown', bitir, true);
    const sure = setTimeout(bitir, 400);
  };
  const bas = e => {
    if (iz || e.pointerType === 'mouse' || !C.classList.contains('acik')) return;
    // kaydırıcı (Gelişmiş → deneme konumu) yatay çekişi kendisi kullanır: sola çekilince çekmece kapanmasın
    if (e.target.closest && e.target.closest('input[type=range]')) return;
    iz = {
      id: e.pointerId,
      el: e.currentTarget,
      x0: e.clientX,
      y0: e.clientY,
      son: e.clientX,
      sonT: e.timeStamp,
      hiz: 0,
      dx: 0,
      yatay: false
    };
  };
  const hareket = e => {
    if (!iz || e.pointerId !== iz.id) return;
    const dx = e.clientX - iz.x0,
      dy = e.clientY - iz.y0;
    if (!iz.yatay) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      // dikey kaydırma ya da sağa çekme çekmecenin işi değil
      if (dx > 0 || Math.abs(dx) <= Math.abs(dy)) {
        iz = null;
        return;
      }
      iz.yatay = true;
      try {
        iz.el.setPointerCapture(e.pointerId);
      } catch (_) {}
      C.classList.add('sur');
    }
    const dt = e.timeStamp - iz.sonT;
    if (dt > 0) iz.hiz = (e.clientX - iz.son) / dt;
    iz.son = e.clientX;
    iz.sonT = e.timeStamp;
    iz.dx = Math.min(0, Math.round(dx));
    if (!kare) kare = requestAnimationFrame(ciz);
  };
  const birak = e => {
    if (!iz || e.pointerId !== iz.id) return;
    const s = iz;
    iz = null;
    if (kare) cancelAnimationFrame(kare);
    kare = 0;
    if (!s.yatay) return;
    tiklamaYut();
    // sınıf ve değişken aynı anda kalkar: çekmece bulunduğu yerden kapanır ya da yerine döner (geçiş .cekmece'nin kendisinde)
    C.classList.remove('sur');
    C.style.removeProperty('--menu-x');
    if (e.type === 'pointerup' && (s.dx < -80 || (s.dx < -24 && s.hiz < -0.5))) cekmeceKapat();
  };
  [C, $('cekPerde')].forEach(el => {
    el.addEventListener('pointerdown', bas);
    el.addEventListener('pointermove', hareket);
    el.addEventListener('pointerup', birak);
    el.addEventListener('pointercancel', birak);
  });
})();
