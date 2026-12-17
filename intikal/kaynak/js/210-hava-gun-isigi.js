/* ===== Ajan O: gün ışığı farkındalığı ===== */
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
function gunKalan(ms) {
  const d = Math.max(0, Math.round(ms / 60000));
  return d < 60 ? d + ' dk' : Math.floor(d / 60) + ' sa' + (d % 60 ? ' ' + (d % 60) + ' dk' : '');
}
function gunIsikGuncel() {
  const el = $('gunIsik');
  if (!el) return;
  try {
    let ll = null;
    try {
      ll = lastFix || (R.length ? pointAt(prog) : null);
    } catch (_) {}
    if (!ll || !R.length) {
      el.hidden = true;
      return;
    }
    const now = Date.now();
    let o = gunOlaylari(ll[0], ll[1], now),
      h = '';
    if (o.dog && now < o.dog) h = '🌄 Gün doğumu <b>' + hm(o.dog) + '</b> · ' + gunKalan(o.dog - now);
    else if (o.bat && now < o.bat) h = '🌇 Gün batımı <b>' + hm(o.bat) + '</b> · ' + gunKalan(o.bat - now);
    else {
      const y = gunOlaylari(ll[0], ll[1], now + 864e5);
      h = y.dog ? '🌄 Gün doğumu <b>' + hm(y.dog) + '</b> · ' + gunKalan(y.dog - now) : '🌙 Gece';
    }
    try {
      const tot = CUM[CUM.length - 1] || 0;
      if (watchId != null && tot > 0 && tot - prog > YAKIN) {
        const e = eta(last()),
          son = R[R.length - 1];
        if (e > now && gunesAcisi(ll[0], ll[1], now) >= -0.833 && gunesAcisi(son[0], son[1], e) < -0.833)
          h += ' <span class="giK">· Varış karanlıkta olacak</span>';
      }
    } catch (_) {}
    el.innerHTML = h;
    el.hidden = !h;
  } catch (_) {
    el.hidden = true;
  }
}
setInterval(() => {
  if (!document.hidden) gunIsikGuncel();
}, 60000);
setTimeout(gunIsikGuncel, 2500);
