// ---- Araç işaretinin akıcı hareketi + GPS bekçisi ----
const BA = { cur: null, hed: null, t0: 0, af: 0, zt: 0 };
// Araç işaretini yeni konuma ~0,9 sn'de kaydırır (saniyede ~30 kare); ekran dışındaysa, sıçrama büyükse ya da kayma bir pikselden azsa doğrudan koyar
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
  cancelAnimationFrame(BA.af);
  clearTimeout(BA.zt);
  BA.af = 0;
  let dogrudan = d > 20000 || document.hidden;
  if (!dogrudan)
    try {
      const a = map.latLngToContainerPoint(BA.from),
        b = map.latLngToContainerPoint(BA.hed),
        sz = map.getSize(),
        disari = p => p.x < -60 || p.y < -60 || p.x > sz.x + 60 || p.y > sz.y + 60;
      dogrudan = a.distanceTo(b) < 1 || (disari(a) && disari(b));
    } catch (_) {}
  if (dogrudan) {
    BA.cur = ll.slice();
    bus.setLatLng(ll);
    return;
  }
  const ad = () => {
    BA.af = 0;
    const r = Math.min(1, (performance.now() - BA.t0) / sure),
      e = r < 0.5 ? 2 * r * r : 1 - Math.pow(-2 * r + 2, 2) / 2;
    BA.cur = [BA.from[0] + (BA.hed[0] - BA.from[0]) * e, BA.from[1] + (BA.hed[1] - BA.from[1]) * e];
    bus.setLatLng(BA.cur);
    if (r < 1)
      BA.zt = setTimeout(() => {
        BA.af = requestAnimationFrame(ad);
      }, 24);
  };
  BA.af = requestAnimationFrame(ad);
}
// iki GPS arasında otobüsü hızına göre yol üzerinde ilerlet (sadece görüntü)
setInterval(() => {
  if (watchId == null || !lastFixT || offRoute || yolMola() || !(speed > 2) || document.hidden || NV.acik) return;
  const dt = (Date.now() - lastFixT) / 1000;
  if (dt < 1 || dt > 12) return;
  const p = Math.min(prog + speed * dt, prog + 250);
  busGit(pointAt(p), 1000);
}, 1000);
// GPS izlemesini baştan kurar (uzun süre konum gelmediğinde ya da uygulama öne geldiğinde)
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
// Paneldeki GPS durumu: aranıyor / sinyal yok / doğruluk; kaba konumda dokunulunca nedenini anlatan pencere açılır
function gpsDurum() {
  const el = $('gpsDur');
  if (!el) return;
  if (watchId == null) {
    gizle(el, true);
    return;
  }
  gizle(el, false);
  const yas = lastFixT ? Math.round((Date.now() - lastFixT) / 1000) : null,
    acc = CS.acc;
  const kaba = !!(CS.kabaT && Date.now() - CS.kabaT < 90000);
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
  if (el.textContent !== t) el.textContent = t;
  if (el.className !== 'gpsDur ' + c) el.className = 'gpsDur ' + c;
  /* kaba konumdayken dokunulabilir: düğme gibi duyurulur */
  if (kaba !== (el.getAttribute('role') === 'button')) {
    if (kaba) {
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
    } else {
      el.removeAttribute('role');
      el.removeAttribute('tabindex');
    }
  }
}
/* GPS durumuna tek dinleyici: kaba konumdaysa yardım penceresini açar */
(() => {
  const el = $('gpsDur');
  if (!el) return;
  const ac = e => {
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    if (el.getAttribute('role') === 'button') kabaKonumYardim();
  };
  el.addEventListener('click', ac);
  el.addEventListener('keydown', ac);
})();
