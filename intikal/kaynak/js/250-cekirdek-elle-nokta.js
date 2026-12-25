// ===== Elle nokta: sıradaki hedef nokta, mola kayıtları =====
// Sıradaki hedef nokta ({k}); varış yazıldıysa ya da bütün noktalar geçildiyse null
function noktaHedef() {
  const v = EV.some(e => e.k === last() && e.t === 'var');
  for (let k = 1; k < WPD.length; k++) {
    if (gecilen.has(k)) continue;
    if (v && k === last()) return null;
    return { k };
  }
  return null;
}
// Noktadaki mola başlangıcı kaydı
function molaBas(k) {
  return EV.find(e => e.k === k && e.t === 'mb');
}
// Yolda verilen, henüz bitmemiş mola
function yolMola() {
  return EV.find(e => e.t === 'mx' && !e.bit);
}
