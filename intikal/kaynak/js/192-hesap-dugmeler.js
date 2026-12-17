// ===== Yönetim ve hesap durumu düğmeleri =====
setTimeout(() => {
  $('bYon').onclick = yonAc;
  $('yonKapat').onclick = () => $('ovYon').classList.remove('open');
  $('yonKaydet').onclick = yonKaydet;
  $('yonHesaplar').onclick = () => {
    $('ovYon').classList.remove('open');
    izlAc();
  };
}, 0);
setTimeout(() => {
  $('hsDurumB').onclick = () => hesapDurumKontrol(false);
  $('hsCikB').onclick = () => {
    store.set('it_hesap', null);
    store.set('it_oturum', null);
    store.set('it_ecdh', null);
    hesapDurumGoster();
    hesapAc();
  };
  hesapDurumGoster();
}, 0);
