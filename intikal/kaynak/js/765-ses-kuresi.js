// ===== Yüzen ses düğmesi (v248; görünüşü v256'da uygulamanın kendi renginde, dolu) =====
/* Harita ekranında duran yuvarlak sesli komut düğmesi (#fAsist). Dokun: bir kez dinler (dinlerken dokununca biter). Basılı tut: konuş,
   bırakınca gönderir. Sürükle: parmağı izler, bırakılınca yakın kenara oturur; yeri hatırlanır (it_kure: {sol, y}, y ekran boyunun
   oranı). Ana ekranda (562) haritanın sağ alt köşesinde durur, sürüklenmez. Durumu (dinliyor, düşünüyor, konuşuyor) 770 asDurumYaz sınıfla yazar;
   hareketler CSS'tedir, boşta hiçbir şey canlanmaz. */
function kureKur(b, dinleniyorMu, baslat, bitir) {
  // k1 dinlerken açılan halka, k2 düşünürken dönen yay, k3 ses çizgileri
  b.innerHTML = ik('mikrofon') + '<i class="k1"></i><i class="k2"></i><span class="k3"><i></i><i></i><i></i><i></i></span>';
  const yer = () => {
    const k = store.get('it_kure') || {},
      var_ = k.y >= 0.08 && k.y <= 0.85;
    sinifYaz(b, 'ilk', !var_);
    sinifYaz(b, 'sol', var_ && !!k.sol);
    if (var_) b.style.setProperty('--kure-y', (k.y * 100).toFixed(1) + '%');
  };
  yer();
  let d = null,
    bt = 0,
    uzun = false,
    kare = 0;
  const ciz = () => {
    kare = 0;
    if (!d) return;
    b.style.setProperty('--kx', d.dx + 'px');
    b.style.setProperty('--ky', d.dy + 'px');
  };
  b.addEventListener('pointerdown', e => {
    if (e.button > 0 || d) return;
    uzun = false;
    d = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, tasi: false };
    try {
      b.setPointerCapture(e.pointerId);
    } catch (_) {}
    clearTimeout(bt);
    if (!dinleniyorMu())
      bt = setTimeout(() => {
        if (!d || d.tasi) return;
        uzun = true;
        baslat(true);
      }, 380);
  });
  b.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id || uzun || document.body.classList.contains('ev')) return;
    d.dx = Math.round(e.clientX - d.x0);
    d.dy = Math.round(e.clientY - d.y0);
    if (!d.tasi) {
      if (Math.hypot(d.dx, d.dy) < 9) return;
      d.tasi = true;
      clearTimeout(bt);
      b.classList.add('tasi');
    }
    if (!kare) kare = requestAnimationFrame(ciz);
  });
  const birak = e => {
    if (!d || e.pointerId !== d.id) return;
    const s = d;
    d = null;
    clearTimeout(bt);
    if (kare) cancelAnimationFrame(kare);
    kare = 0;
    if (uzun) {
      bitir();
      return;
    }
    if (!s.tasi) return;
    b._yut = Date.now();
    // bırakıldığı yere en yakın kenar; ekranın üstündeki aramaya ve alttaki panele binmez
    const r = b.getBoundingClientRect(),
      K = $('mapw').getBoundingClientRect(),
      ust = (NAVP.ust || 100) + 8,
      alt = K.height - NAVP.alt - r.height - 8,
      y = Math.max(ust, Math.min(alt, r.top - K.top)),
      sol = r.left + r.width / 2 < K.left + K.width / 2;
    if (e.type === 'pointerup') store.set('it_kure', { sol: sol ? 1 : 0, y: +(y / K.height).toFixed(3) });
    // yeni yerine kayarak oturur: önce yeni yerine konur, eski yerinden geçişle gelir
    b.classList.remove('tasi');
    b.style.removeProperty('--kx');
    b.style.removeProperty('--ky');
    yer();
    const n = b.getBoundingClientRect();
    try {
      b.animate([{ transform: 'translate(' + (r.left - n.left) + 'px,' + (r.top - n.top) + 'px)' }, { transform: 'none' }], {
        duration: 320,
        easing: 'cubic-bezier(.32,.72,0,1)'
      });
    } catch (_) {}
  };
  b.addEventListener('pointerup', birak);
  b.addEventListener('pointercancel', birak);
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('click', e => {
    if (uzun || Date.now() - (b._yut || 0) < 400) {
      uzun = false;
      e.preventDefault();
      return;
    }
    baslat(false);
  });
}
