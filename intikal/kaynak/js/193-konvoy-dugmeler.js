// ===== Rota dışı eşiği ve araç penceresi düğmeleri =====
setTimeout(() => {
  try {
    $('sapSec').value = String(sapEsik());
  } catch (_) {}
}, 0);
$('sapSec').onchange = e => {
  store.set('it_sapEsik', +e.target.value);
  toast(+e.target.value ? 'Rota dışı uyarısı: ' + kmYaz(+e.target.value) + ' sapınca' : 'Rota dışı uyarısı kapalı');
};
$('bAracDavet').onclick = () => {
  $('ovMenu').classList.remove('open');
  aracDavet();
};
$('bAracKatil').onclick = () => {
  store.set('it_rol', 'arac');
  aracSecAc();
};
$('arcKapat').onclick = () => $('ovArac').classList.remove('open');
$('arcKaydet').onclick = aracKaydet;
