// ===== Planlar penceresi düğmeleri =====
$('bPlan').onclick = plAc;
$('plGeriDz').onclick = () => {
  $('ovPlan').classList.remove('open');
  PL.ak = null;
  plTemizle();
  dzAc();
};
$('plKapat').onclick = () => {
  $('ovPlan').classList.remove('open');
  if (!PL.ekle) {
    PL.ak = null;
    plTemizle();
  }
};
$('plBitir').onclick = plHaritaBitir;
