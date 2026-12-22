// ===== Elle nokta: sıradaki hedef nokta, mola kayıtları, noktayı bulunduğumuz yola taşıma =====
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
// Çizginin verilen yere en yakın noktası ve uzaklığı
function gzrEnYakin(cizgi, ll) {
  let en = null,
    bd = Infinity;
  for (const q of cizgi) {
    const d = hav(q, ll);
    if (d < bd) {
      bd = d;
      en = q;
    }
  }
  return { ll: en, d: bd };
}
// Rota dışındayken sıradaki noktayı, bulunduğumuz yol üzerinde ona en yakın yere taşır (onayla; güzergah bütün telefonlara gider)
async function yolaTasi() {
  const h = noktaHedef(),
    b = $('bYolaTasi');
  if (!h || !lastFix || (b && b.disabled)) return;
  const pi = ORD[h.k],
    o = [+PTS[pi][4], +PTS[pi][5]];
  let en = null;
  if (b) {
    b.disabled = true;
    b.classList.add('yukleniyor');
  }
  try {
    // bulunduğumuz yerden varışa giden yol (güvenli modda telefonda hesaplanır: 515); alınamazsa son hesaplanan yol (KC.geo)
    try {
      const son = R[R.length - 1];
      const j = GUV
        ? await yaYol([lastFix, son])
        : await gzrGetir(
            'https://router.project-osrm.org/route/v1/driving/' +
              lastFix[1] +
              ',' +
              lastFix[0] +
              ';' +
              son[1] +
              ',' +
              son[0] +
              '?overview=full&geometries=geojson',
            10000
          );
      const g = j.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
      if (g.length) en = gzrEnYakin(g, o);
    } catch (_) {}
    if (!en && KC.geo && KC.geo.length) en = gzrEnYakin(KC.geo, o);
  } finally {
    if (b) {
      b.disabled = false;
      b.classList.remove('yukleniyor');
    }
  }
  if (!en || !en.ll) {
    toast('Yol bilgisi alınamadı, biraz sonra tekrar deneyin');
    return;
  }
  if (en.d < 200) {
    toast('Nokta zaten bulunduğunuz yolun üzerinde; taşımaya gerek yok');
    return;
  }
  if (
    !(await onay(
      kod(h.k) + ' ' + ad(h.k),
      'Nokta, bulunduğunuz yol üzerinde ' +
        ad(h.k) +
        ' noktasına en yakın yere (' +
        km(en.d) +
        ' öteye) taşınsın mı? Güzergah yeniden çizilir ve bütün telefonlara gönderilir.',
      { evet: 'Taşı' }
    ))
  )
    return;
  // onay beklerken güzergah değiştiyse (başka telefondan) eski noktaya göre taşınmaz
  if (ORD[h.k] !== pi || +PTS[pi][4] !== o[0] || +PTS[pi][5] !== o[1]) {
    toast('Güzergah bu arada değişti; noktayı yeniden seçin');
    return;
  }
  const P = dzKopya();
  P[pi][4] = +en.ll[0].toFixed(5);
  P[pi][5] = +en.ll[1].toFixed(5);
  P[pi]._yeniKonum = 1;
  await dzKaydet(P);
  offRoute = false;
  noktaDugme();
}
