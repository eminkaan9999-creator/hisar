// ===== Harita düğmeleri: çevrimdışı harita penceresi, katman, ortala, tümünü göster, takip =====
// ---- Çevrimdışı harita penceresi (kapatma düğmesi pencere altyapısındadır: data-kapat) ----
$('bIndir').onclick = indirAc;
$('indRota').onclick = rotaIndir;
$('indTr').onclick = () => trIndir(false);
$('indTrDet').onclick = () => trIndir(true);
$('indDurdur').onclick = () => {
  IND.dur = true;
};
// ---- Harita türü: yüzen katman düğmesi dört seçenekli pencereyi açar (bkz. 030 katmanAc) ----
$('fKatman').onclick = katmanAc;
// Takip durumunu menüye ve "Araca dön" düğmesine yazar
function takipYaz() {
  menuDurum('bFollow', !!follow);
  gizle($('bOrtala'), !!follow);
}
// "Araca dön": takibi açar, navigasyon görünümüne (intikalde) ya da aracın konumuna döner
$('bOrtala').onclick = () => {
  NV.dondur = false;
  NV.zElleT = 0;
  NV.zT = 0;
  if (watchId != null && !CS.izle) {
    if (NV.acik) navBitir();
    follow = true;
    takipYaz();
    elle = 0;
    NV.dokunT = 0;
    render(false);
    navUyandir();
    return;
  }
  follow = true;
  takipYaz();
  elle = 0;
  try {
    const q = lastFix && !offRoute ? lastFix : pointAt(prog);
    navOrtala(q, Math.max(map.getZoom(), 11));
  } catch (e) {}
  render(false);
};
// "Tüm güzergahı göster": takibi bırakır, bütün güzergâhı sığdırır
$('bFit').onclick = () => {
  follow = false;
  takipYaz();
  render('hepsi');
};
// "Aracı takip et": takibi açar ya da kapatır
$('bFollow').onclick = () => {
  follow = !follow;
  takipYaz();
  render(false);
};
takipYaz();
