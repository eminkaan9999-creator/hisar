// ===== Elle nokta ve hava durumu düğmeleri =====
$('bNokta').onclick = noktaBas;
$('hava').onclick = () => {
  const L = [null, 'Yağmurlu', 'Karlı', 'Yok'],
    e = yagisElle(),
    n = L[(L.indexOf(e) + 1) % L.length];
  store.set('it_yagis', n ? { v: n, t: Date.now() } : null);
  toast(n ? 'Yağış elle: ' + n + ' (3 saat geçerli)' : 'Yağış: otomatik');
  havaCiz();
  notYaz && $('ovNot').classList.contains('open') && notYaz();
};
