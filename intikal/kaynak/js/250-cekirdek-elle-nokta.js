// ---- Elle: noktaya geldik / çıktık ----
function noktaHedef() {
  const v = EV.some(e => e.k === last() && e.t === 'var');
  for (let k = 1; k < WPD.length; k++) {
    if (gecilen.has(k)) continue;
    if (v && k === last()) return null;
    return { k };
  }
  return null;
}
function molaBas(k) {
  return EV.find(e => e.k === k && e.t === 'mb');
}
function yolMola() {
  return EV.find(e => e.t === 'mx' && !e.bit);
}

async function yolaTasi(oto) {
  const h = noktaHedef();
  if (!h || !lastFix) return;
  const pi = ORD[h.k],
    o = [+PTS[pi][4], +PTS[pi][5]];
  let ll = null;
  try {
    const b = R[R.length - 1];
    const r = await fetch(
      'https://router.project-osrm.org/route/v1/driving/' +
        lastFix[1] +
        ',' +
        lastFix[0] +
        ';' +
        b[1] +
        ',' +
        b[0] +
        '?overview=full&geometries=geojson'
    );
    const j = await r.json();
    const g = j.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
    let bd = 1e12;
    g.forEach(q => {
      const d = hav(q, o);
      if (d < bd) {
        bd = d;
        ll = q;
      }
    });
  } catch (_) {}
  if (oto && ll && hav(ll, lastFix) < 4000 && hav(ll, o) >= 1500) {
    const now = Date.now();
    for (let x = 1; x < h.k; x++)
      if (!gecilen.has(x)) {
        gecilen.add(x);
        logEv(x, 'gec', now);
      }
    gecilen.add(h.k);
    logEv(h.k, 'gec', now);
    prog = Math.max(prog, WPD[h.k] + YAKIN + 1);
    saveProg();
    setTimeout(() => yayinla(true), 300);
    render(false);
    noktaDugme();
    toast('✅ ' + kod(h.k) + ' ' + ad(h.k) + ' hizası geçildi, saat ' + hm(now) + ' olarak yazıldı');
    setTimeout(() => soyle(ad(h.k) + ' hizası geçildi.', 'gec' + h.k, 600), 1400);
    return;
  }
  if (!ll && KC.geo && KC.geo.length) {
    let bd = 1e12;
    KC.geo.forEach(q => {
      const d = hav(q, o);
      if (d < bd) {
        bd = d;
        ll = q;
      }
    });
  }
  if (!ll) {
    if (!oto) toast('Yol bilgisi alınamadı, biraz sonra tekrar deneyin');
    return;
  }
  const km = Math.round(hav(ll, o) / 1000);
  if (oto) {
    if (hav(ll, o) < 1500 || hav(ll, o) > 90000) return;
    toast('📍 ' + kod(h.k) + ' ' + ad(h.k) + ' bulunduğunuz yola taşındı (' + km + ' km)');
    soyle(ad(h.k) + ' kontrol noktası bulunduğunuz yola taşındı.');
  } else if (
    !(await onay(
      kod(h.k) + ' ' + ad(h.k),
      'Nokta, bulunduğunuz yol üzerinde ' +
        ad(h.k) +
        ' noktasına en yakın yere (' +
        km +
        ' km öteye) taşınsın mı? Güzergah yeniden çizilir ve tüm telefonlara gönderilir.'
    ))
  )
    return;
  const P = PTS.map((p, i) => {
    const q = p.slice();
    q._id = i;
    return q;
  });
  P[pi][4] = +ll[0].toFixed(5);
  P[pi][5] = +ll[1].toFixed(5);
  P[pi]._yeniKonum = 1;
  await dzKaydet(P);
  offRoute = false;
  noktaDugme();
}
