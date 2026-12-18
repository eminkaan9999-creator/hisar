// ===== Ana ekran: elle nokta düğmesi ve hava kutusunun düğmeleri =====
$('bNokta').addEventListener('click', noktaBas);
// #hava içindeki düğmeler (kutu 240'ta, "Yolda" satırı 790'da yazılır)
$('hava').addEventListener('click', e => {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'havaAyrinti') havaAyrintiAc();
  else if (is === 'havaYenile') havaGetir(true);
  else if (is === 'hzc') hzcAc();
});
