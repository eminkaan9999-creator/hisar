// ===== Harita düğmeleri: çevrimdışı harita penceresi, ortala, tümünü göster, takip =====
// ---- Düğmeler ----
$('bIndir').onclick = indirAc;
$('indKapat').onclick = () => $('ovIndir').classList.remove('open');
$('indRota').onclick = () => {
  $('ovIndir').classList.remove('open');
  haritaIndir();
};
$('indTr').onclick = () => trIndir(false);
$('indTrDet').onclick = () => trIndir(true);
$('indDurdur').onclick = () => {
  IND.dur = true;
};
$('bOrtala').onclick = () => {
  NV.dondur = false;
  NV.zElleT = 0;
  NV.zT = 0;
  if (watchId != null && !CS.izle) {
    if (NV.acik) navBitir();
    follow = true;
    $('bOrtala').hidden = true;
    try {
      $('bFollow').lastChild.textContent = 'Otobüsü takip: Açık';
    } catch (_) {}
    elle = 0;
    NV.dokunT = 0;
    render(false);
    return;
  }
  follow = true;
  $('bOrtala').hidden = true;
  $('bFollow').lastChild.textContent = 'Otobüsü takip: Açık';
  elle = 0;
  try {
    const q = lastFix && !offRoute ? lastFix : pointAt(prog);
    navOrtala(q, Math.max(map.getZoom(), 11));
  } catch (e) {}
  render(false);
};
$('bFit').onclick = () => {
  follow = false;
  $('bOrtala').hidden = false;
  $('bFollow').lastChild.textContent = 'Otobüsü takip: Kapalı';
  render('hepsi');
};
$('bFollow').onclick = () => {
  follow = !follow;
  $('bOrtala').hidden = follow;
  $('bFollow').lastChild.textContent = 'Otobüsü takip: ' + (follow ? 'Açık' : 'Kapalı');
  render(false);
};
