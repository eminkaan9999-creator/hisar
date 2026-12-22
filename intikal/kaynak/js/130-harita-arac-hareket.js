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
  let dogrudan = d > 20000 || document.hidden || haritaOrtulu();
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
  if (watchId == null || !lastFixT || yolMola() || !(speed > 2) || document.hidden || NV.acik || haritaOrtulu()) return;
  const dt = (Date.now() - lastFixT) / 1000;
  if (dt < 1 || dt > 12) return;
  if (rotaYolunda()) busGit(pointAt(Math.min(prog + speed * dt, prog + 250)), 1000);
  else {
    const y = YO.on && yolYeri(); // başka yolda: altındaki yol boyunca (026)
    if (y) busGit(y.ll, 1000);
  }
}, 1000);
// GPS izlemesini baştan kurar (uzun süre konum gelmediğinde ya da uygulama öne geldiğinde)
function gpsYenidenBaslat() {
  if (watchId == null) return;
  try {
    konumBirak(watchId);
  } catch (e) {}
  if (!HZT) HZT = hizDurum(0, rotaYonF);
  watchId = konumIzle(onFix, onErr, 0, rotaYonF, HZT);
}
setInterval(() => {
  if (watchId == null || document.hidden) return;
  // izleme yeni kurulduysa beklenir: her kuruşta GPS baştan başlar (kapalı yerde, yeni açılmış telefonda ilk konum 40 sn'yi bulabilir)
  if ((!lastFixT || Date.now() - lastFixT > 40000) && Date.now() - KNM.kurT > 40000) gpsYenidenBaslat();
  gpsDurum();
}, 10000);
// ekran kilidini 390 (ekranAcikTut) yeniden ister: burada da istenince kilitlerden biri sahipsiz kalıyor, iş bitince ekran kapanmıyordu
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && watchId != null) gpsYenidenBaslat();
});
// Paneldeki GPS durumu: aranıyor / sinyal yok / doğruluk; kaba konumda dokunulunca nedenini anlatan pencere açılır
function gpsDurum() {
  const el = $('gpsDur');
  if (!el) return;
  if (watchId == null) {
    gizle(el, true);
    durumSatirYaz();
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
  durumSatirYaz();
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
/* Yapraktaki durum satırı (v257) yalnız başka yerde yazmayan bir şey varken görünür: araç güzergahın dışında ya da konum aranıyor, zayıf,
   kesik. Geçilen ve sıradaki nokta sürüş bandında, güzergah ve kalan süre alttaki satırdadır (#durum ve #alt betikler için yazılır) */
function durumSatirYaz() {
  const g = $('gpsDur'),
    el = g && g.parentNode;
  if (!el) return;
  const dis = !!offRoute && (watchId != null || !!CS.izle) && !yolMola(),
    gps = !g.hidden && /\b[sk]\b/.test(g.className);
  sinifYaz(el, 'var', dis || gps);
  sinifYaz(el, 'dis', dis);
  sinifYaz(el, 'yalin', gps && !dis);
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
