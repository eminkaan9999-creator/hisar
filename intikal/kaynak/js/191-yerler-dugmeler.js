// ===== Arama, kategori, yol tarifi ve yerler pencerelerinin düğmeleri =====
setTimeout(() => {
  $('araKapat').onclick = () => $('ovAra').classList.remove('open');
  $('araYt').onclick = () => {
    $('ovAra').classList.remove('open');
    ytAc();
  };
}, 0);
setTimeout(() => {
  katCipler($('mKat'), 'menu');
  katCipler($('ytKat'), 'yt');
  menuAraKur();
}, 0);
$('katKapat').onclick = () => $('ovKat').classList.remove('open');
$('katSek')
  .querySelectorAll('button')
  .forEach(
    b =>
      (b.onclick = () => {
        KS.sek = b.dataset.s;
        katCiz();
      })
  );
$('bYt').onclick = () => ytAc();
$('ytKapat').onclick = ytKapat;
$('ytKapat2').onclick = ytKapat;
$('ytSw').onclick = () => {
  YT.n.reverse();
  ytUstCiz();
  ytHesapla();
};
$('bPoi').onclick = poiFiltreAc;
$('pfKapat').onclick = () => $('ovPoiF').classList.remove('open');
$('pfKaydet').onclick = poiFiltreKaydet;
$('pdKapat').onclick = () => $('ovPoi').classList.remove('open');
