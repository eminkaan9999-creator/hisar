// ===== Gün ışığı: gün doğumu/batımı ve varışın karanlığa kalıp kalmayacağı (ana ekran, büyük panel) =====
// Günün doğum ve batım anları (güneşin ufkun -0,833° altına indiği/çıktığı an; 4 dakikalık adımlarla aranır)
function gunOlaylari(lat, lng, t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  const t0 = d.getTime(),
    H = -0.833;
  let dog = null,
    bat = null,
    pa = gunesAcisi(lat, lng, t0);
  for (let m = 4; m <= 1440; m += 4) {
    const tt = t0 + m * 60000,
      a = gunesAcisi(lat, lng, tt);
    if (pa < H && a >= H && dog == null) dog = tt - (240000 * (a - H)) / (a - pa);
    if (pa >= H && a < H && bat == null) bat = tt - (240000 * (a - H)) / (a - pa);
    pa = a;
  }
  return { dog, bat };
}
/* Takip sürerken varış karanlığa kalacak mı: şimdi gündüz, varış yerinde tahmini varış anında güneş ufkun altında. Gün ışığı
   satırı (bu dosya) ve asistanın "varış gün batımından sonra" önerisi (770) aynı koşulu kullanır.
   Döner: null ya da { bat: varıştan önceki gün batımı, varış yerinde }: konaklayan ya da gece yarısından sonra varan konvoyda o günün */
function varisKaranlik(ll, now) {
  try {
    const tot = CUM[CUM.length - 1] || 0;
    if (!ll || watchId == null || !(tot > 0 && tot - prog > YAKIN)) return null;
    const e = eta(last()),
      son = R[R.length - 1];
    if (!(e > now && gunesAcisi(ll[0], ll[1], now) >= -0.833 && gunesAcisi(son[0], son[1], e) < -0.833)) return null;
    const b = gunOlaylari(son[0], son[1], e).bat;
    return { bat: b && b <= e ? b : gunOlaylari(son[0], son[1], e - 864e5).bat };
  } catch (_) {
    return null;
  }
}
// Kalan sürenin metni ("45 dk", "2 sa 10 dk")
function gunKalan(ms) {
  const d = Math.max(0, Math.round(ms / 60000));
  return d < 60 ? d + ' dk' : Math.floor(d / 60) + ' sa' + (d % 60 ? ' ' + (d % 60) + ' dk' : '');
}
// #gunIsik satırını yazar (değişmediyse DOM'a dokunmaz); dakikada bir 240'taki zamanlayıcıdan çağrılır
function gunIsikGuncel() {
  const el = $('gunIsik');
  if (!el) return;
  let h = '';
  try {
    let ll = null;
    try {
      ll = lastFix || (R.length ? pointAt(prog) : null);
    } catch (_) {}
    if (ll && R.length) {
      const now = Date.now(),
        o = gunOlaylari(ll[0], ll[1], now);
      let simge, metin;
      if (o.dog && now < o.dog) {
        simge = 'gun-dogumu';
        metin = 'Gün doğumu <b>' + hm(o.dog) + '</b> · ' + gunKalan(o.dog - now);
      } else if (o.bat && now < o.bat) {
        simge = 'gun-batimi';
        metin = 'Gün batımı <b>' + hm(o.bat) + '</b> · ' + gunKalan(o.bat - now);
      } else {
        const y = gunOlaylari(ll[0], ll[1], now + 864e5);
        simge = y.dog ? 'gun-dogumu' : 'ay';
        metin = y.dog ? 'Gün doğumu <b>' + hm(y.dog) + '</b> · ' + gunKalan(y.dog - now) : 'Gece';
      }
      const karanlik = !!varisKaranlik(ll, now);
      h =
        '<div class="hava-gun' +
        (karanlik ? ' uyari' : '') +
        '">' +
        ik(simge) +
        '<span>' +
        metin +
        (karanlik ? ' · <b class="ton-yazi">Varış karanlıkta olacak</b>' : '') +
        '</span></div>';
    }
  } catch (_) {
    h = '';
  }
  htmlYaz(el, h);
  gizle(el, !h);
}
setTimeout(gunIsikGuncel, 2500);
