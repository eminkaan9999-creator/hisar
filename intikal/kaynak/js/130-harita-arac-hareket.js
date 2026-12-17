// ---- otobüs akıcı hareket + GPS bekçisi ----
const BA = { cur: null, hed: null, t0: 0, af: 0 };
function busGit(ll, ani) {
  if (!ll || !isFinite(ll[0])) return;
  if (NV.acik) {
    BA.cur = ll.slice();
    BA.hed = ll.slice();
    return;
  }
  if (!BA.cur) {
    BA.cur = ll.slice();
    bus.setLatLng(ll);
    return;
  }
  BA.from = BA.cur.slice();
  BA.hed = ll.slice();
  BA.t0 = performance.now();
  const sure = ani || 900;
  const d = hav(BA.from, BA.hed);
  if (d > 20000 || document.hidden) {
    BA.cur = ll.slice();
    bus.setLatLng(ll);
    return;
  }
  cancelAnimationFrame(BA.af);
  const ad = () => {
    const r = Math.min(1, (performance.now() - BA.t0) / sure),
      e = r < 0.5 ? 2 * r * r : 1 - Math.pow(-2 * r + 2, 2) / 2;
    BA.cur = [BA.from[0] + (BA.hed[0] - BA.from[0]) * e, BA.from[1] + (BA.hed[1] - BA.from[1]) * e];
    bus.setLatLng(BA.cur);
    if (r < 1) BA.af = requestAnimationFrame(ad);
  };
  BA.af = requestAnimationFrame(ad);
}
// iki GPS arasında otobüsü hızına göre yol üzerinde ilerlet (sadece görüntü)
setInterval(() => {
  if (watchId == null || !lastFixT || offRoute || yolMola() || !(speed > 2) || document.hidden) return;
  const dt = (Date.now() - lastFixT) / 1000;
  if (dt < 1 || dt > 12) return;
  const p = Math.min(prog + speed * dt, prog + 250);
  busGit(pointAt(p), 1000);
}, 1000);
function gpsYenidenBaslat() {
  if (watchId == null) return;
  try {
    navigator.geolocation.clearWatch(watchId);
  } catch (e) {}
  if (!HZT) HZT = hizDurum(0, rotaYonF);
  watchId = konumIzle(onFix, onErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }, 0, rotaYonF, HZT);
  try {
    navigator.geolocation.getCurrentPosition(
      p => onFix(hizTek(HZT, p)),
      () => {},
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  } catch (e) {}
}
setInterval(() => {
  if (watchId == null || document.hidden) return;
  if (!lastFixT || Date.now() - lastFixT > 40000) {
    gpsYenidenBaslat();
  }
  gpsDurum();
}, 10000);
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || watchId == null) return;
  gpsYenidenBaslat();
  try {
    if (!wake || wake.released) wake = await navigator.wakeLock.request('screen');
  } catch (e) {}
});
function gpsDurum() {
  const el = $('gpsDur');
  if (!el) return;
  if (watchId == null) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const yas = lastFixT ? Math.round((Date.now() - lastFixT) / 1000) : null,
    acc = CS.acc;
  const kaba = CS.kabaT && Date.now() - CS.kabaT < 90000;
  el.onclick = kaba && typeof kabaKonumYardim === 'function' ? () => kabaKonumYardim() : null;
  let t, c;
  if (kaba && (yas == null || yas > 20)) {
    t = 'Konum yaklaşık ±' + (CS.kabaAcc >= 1000 ? (CS.kabaAcc / 1000).toFixed(1) + ' km' : Math.round(CS.kabaAcc) + ' m') + ' · dokunun';
    c = 'k';
  } else if (yas == null) {
    t = 'GPS aranıyor…';
    c = 's';
  } else if (yas > 60) {
    t = 'GPS sinyali yok · ' + Math.round(yas / 60) + ' dk';
    c = 'k';
  } else {
    t = 'GPS ' + (acc != null ? '±' + Math.round(acc) + ' m' : 'iyi');
    c = acc != null && acc > 60 ? 's' : 'y';
  }
  el.textContent = t;
  el.className = 'gpsDur ' + c;
}
