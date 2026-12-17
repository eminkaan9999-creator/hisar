// ---- İlerleme ----
function updateFromProg() {
  for (let k = 0; k < last(); k++) {
    if (gecilen.has(k)) continue;
    if (prog > WPD[k] + YAKIN) {
      if (!gecGuvenli(k)) break;
      gecilen.add(k);
      const g = watchId != null ? gecisZamani(k, prog, lastFixT || Date.now()) : { ts: Date.now(), yk: 0 };
      logEv(k, 'gec', g.ts, g.yk);
    }
  }
  {
    const k = last();
    if (Math.abs(prog - WPD[k]) < YAKIN && !gecilen.has(k) && gecGuvenli(k)) {
      // bitiş noktasıyla aynı yerdeki (ör. aynı tesis) ara noktalar hiç "geçilemez": varışta onları da geçildi say
      for (let j = 1; j < k; j++)
        if (!gecilen.has(j) && WPD[j] >= prog - YAKIN) {
          gecilen.add(j);
          logEv(j, 'gec', lastFixT || Date.now());
        }
      if (!EV.some(e => e.k === k && e.t === 'var')) logEv(k, 'var');
    }
  }
  saveProg();
}
const RC = { cizgi: '', ikon: [] };

// navigasyon temasında haritanın görünen kısmı: üst bant ile alt panel arası
function navPad() {
  if (!document.body.classList.contains('nav')) return { ust: 0, alt: 0 };
  const cs = getComputedStyle(document.body);
  return { ust: Math.max(0, parseFloat(cs.getPropertyValue('--hh')) || 0), alt: Math.max(0, parseFloat(cs.getPropertyValue('--ph')) || 0) };
}
function navGorunur(ll) {
  try {
    const NP = navPad(),
      sz = map.getSize(),
      pt = map.latLngToContainerPoint(ll);
    const u = NP.ust + (sz.y - NP.ust - NP.alt) * 0.2,
      a = sz.y - NP.alt - (sz.y - NP.ust - NP.alt) * 0.2;
    return pt.x > sz.x * 0.2 && pt.x < sz.x * 0.8 && pt.y > u && pt.y < a;
  } catch (_) {
    return true;
  }
}
function navOrtala(ll, z) {
  try {
    const NP = navPad(),
      sz = map.getSize(),
      dy = sz.y / 2 - (NP.ust + (sz.y - NP.alt)) / 2;
    const zz = z == null ? map.getZoom() : z;
    const c = map.unproject(map.project(L.latLng(ll), zz).add([0, dy]), zz);
    if (z == null) map.panTo(c, { animate: true, duration: 0.8 });
    else map.setView(c, zz, { animate: true });
  } catch (_) {
    try {
      map.panTo(ll);
    } catch (__) {}
  }
}
function render(fit) {
  if (!R.length) return;
  const total = CUM[CUM.length - 1];
  prog = Math.max(0, Math.min(prog, total));
  const i = idxAt(prog),
    here = pointAt(prog);
  const ck = i + '|' + Math.round(prog / 200) + '|' + TR.l.length + '|' + KC.t;
  if (ck !== RC.cizgi || fit) {
    RC.cizgi = ck;
    const [pa, re] = cizgiler(i, here);
    {
      const tum = pa.concat(re);
      lyCase.setLatLngs(tum);
      lyGolge.setLatLngs(tum);
    }
    lyPas.setLatLngs(pa);
    lyAkis.setLatLngs(pa);
    lyPasG.setLatLngs(pa);
    lyRem.setLatLngs(re);
    lyRemC.setLatLngs(re);
    lyRemG.setLatLngs(re);
  }
  const pos = lastFix && !offRoute ? lastFix : here;
  if (prog > 0 || lastFix) {
    busGit(pos);
    if (!map.hasLayer(bus)) bus.addTo(map);
  }
  {
    const j = Math.min(R.length - 2, i + 3),
      sol = R[j + 1][1] < R[Math.max(0, i - 3)][1],
      by = CS.izle ? 'i' : '';
    if (by !== busYon) {
      busYon = by;
      bus.setIcon(L.divIcon({ className: '', html: busHtml(sol, CS.izle), iconSize: [0, 0] }));
    }
    {
      const a = pointAt(Math.max(0, prog - 200)),
        b2 = pointAt(Math.min(total, prog + 600)),
        dl = (b2[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180),
        dn = b2[0] - a[0];
      if (dl || dn) {
        const aci = (Math.atan2(dl, dn) * 180) / Math.PI;
        CS.aci = aci;
        let el = null;
        try {
          el = bus.getElement && bus.getElement();
        } catch (e) {}
        const v = el && el.querySelector && el.querySelector('.dn');
        if (v && !NV.acik) v.style.transform = 'rotate(' + aci.toFixed(0) + 'deg)';
      }
    }
    const yz = x => ((x / total) * 100).toFixed(2) + '%';
    $('hatDolu').style.width = yz(prog);
    $('hatBus').style.left = 'calc(22px + (100% - 44px) * ' + (prog / total).toFixed(4) + ')';
    $('hatBus').classList.toggle('sol', false);
    const hk = ORD.map((pi, k) => st(k)).join();
    if (hk !== RC.hat) {
      RC.hat = hk;
      $('hatDur').innerHTML = ORD.map((pi, k) => {
        const x = 'calc(22px + (100% - 44px) * ' + (WPD[k] / total).toFixed(4) + ')';
        return (
          '<i class="' +
          st(k) +
          '" style="left:' +
          x +
          '"></i>' +
          (k === 0 || k === last() || st(k) === 'bur' || k === nextIdx()
            ? '<b style="left:' +
              x +
              (k === 0 ? ';transform:none;margin-left:-6px' : k === last() ? ';transform:translateX(-100%);margin-left:6px' : '') +
              '">' +
              esc(ad(k)) +
              '</b>'
            : '')
        );
      }).join('');
    }
  }
  const nx = nextIdx();
  ORD.forEach((pi, k) => {
    const s = st(k);
    const imp = s === 'bur' || k === nx || k === 0 || k === last();
    const ik = s + imp + yon + (k === nx);
    if (RC.ikon[k] === ik) return;
    RC.ikon[k] = ik;
    pins[k].setIcon(
      L.divIcon({
        className: '',
        html:
          '<div class="mk ' +
          s +
          (imp ? ' imp' : '') +
          (k === nx && s === 'sir' ? ' nx' : '') +
          (k === last() ? ' bit' : '') +
          '"><i>' +
          (k === last() ? '🏁' : s === 'gec' ? '✓' : '') +
          '</i><span><em>' +
          esc(kod(k)) +
          (s === 'gec' ? ' ✓' : '') +
          '</em><b>' +
          esc(ad(k)) +
          '</b></span></div>',
        iconSize: [0, 0]
      })
    );
    pins[k].setZIndexOffset(s === 'bur' ? 900 : imp ? 600 : 400);
  });
  etiketAyikla();
  const NP = navPad();
  if (fit === 'hepsi') {
    const fo = { paddingTopLeft: [30, NP.ust + 20], paddingBottomRight: [document.body.classList.contains('nav') ? 74 : 30, NP.alt + 20] };
    if (RC.ilk) fo.animate = false;
    map.fitBounds(L.latLngBounds(R), fo);
  } else if (fit) {
    const n = nextIdx(),
      b = L.latLngBounds([here, here]);
    if (n >= 0) b.extend([+PTS[ORD[n]][4], +PTS[ORD[n]][5]]);
    if (lastFix) b.extend(lastFix);
    map.fitBounds(b, { paddingTopLeft: [60, NP.ust + 40], paddingBottomRight: [60, NP.alt + 40], maxZoom: 11 });
  } else if (NV.acik) {
  } else if (follow && (prog > 0 || lastFix) && Date.now() - elle > 8000 && !document.body.classList.contains('gpsMod') && !navGorunur(pos))
    navOrtala(pos);
  const c = curIdx(),
    n = nextIdx(),
    bitti = total - prog < YAKIN && prog > 0;
  let d;
  if (bitti) d = 'Bitiş noktasına ulaşıldı: ' + kod(last()) + ' ' + ad(last());
  else if (c >= 0) d = kod(c) + ' ' + ad(c) + ' – noktadayız';
  else {
    const lp = [...gecilen].sort((a, b) => b - a)[0];
    d = lp != null ? kod(lp) + ' ' + ad(lp) + ' geçildi' : 'Harekete hazır';
  }
  let a = '';
  if (n >= 0 && !bitti) a = 'Sıradaki: ' + kod(n) + ' ' + ad(n);
  if (yolMola()) a = 'Moladasınız · ' + yolMolaYer(yolMola());
  else if (offRoute) a = 'Güzergah dışındasınız';

  $('durum').textContent = d;
  $('alt').textContent = a;
  noktaDugme();
  bildirimDugme();
  gostergeYaz(n, bitti, total);
  if (typeof OSM !== 'undefined') {
    if (OSM.ham && OSM.y !== yon) osmKonumla();
    yolBilgiYaz();
  }
}
function dtgZaman(t) {
  const m = /^(\d\d)(\d\d)(\d\d)\s*C\s*(\S+)\s*(\d\d)/.exec((t || '').trim());
  if (!m) return null;
  const ay = AY.indexOf(m[4].toLocaleUpperCase('tr-TR'));
  if (ay < 0) return null;
  return new Date(2000 + +m[5], ay, +m[1], +m[2], +m[3]).getTime();
}
function oncekiKonum() {
  const o = store.get('it_son_' + yon);
  if (o && o.t && o.p != null && o.p <= prog + 5000 && Date.now() - o.t < 36 * 3600e3) return o;
  const n = N(),
    t0 = dtgZaman(yon === 'G' ? n.tG : n.tD);
  if (t0 && t0 < Date.now()) return { p: 0, t: t0 };
  return null;
}
function gecisZamani(k, simdiP, simdiT) {
  const o = CS.onceki || oncekiKonum();
  const hedef = WPD[k];
  if (!o || simdiP <= o.p || hedef < o.p) return { ts: simdiT, yk: 0 };
  const ts = Math.round(o.t + (simdiT - o.t) * Math.min(1, Math.max(0, (hedef - o.p) / (simdiP - o.p))));
  return { ts, yk: simdiT - o.t > 180000 ? 1 : 0 };
}
function onFix(p) {
  // telefon kaba konum veriyorsa (Kesin Konum kapalı / bina içi) sessizce takılı kalma: uyar
  try {
    const a_ = p.coords.accuracy || 0,
      l_ = [p.coords.latitude, p.coords.longitude];
    if (a_ >= 800) {
      CS.kabaT = Date.now();
      CS.kabaAcc = a_;
      if (typeof dogrulukGoster === 'function') dogrulukGoster(l_, a_);
      setTimeout(gpsDurum, 0);
    } else if (CS.kabaT) {
      CS.kabaT = 0;
      if (typeof dogrulukGoster === 'function') dogrulukGoster(l_, 0);
    }
  } catch (_) {}
  if (!fixIyiMi(FS_ANA, p)) return;
  try {
    if (!store.get('it_konumIzin')) store.set('it_konumIzin', 1);
  } catch (_) {}
  const ll = [p.coords.latitude, p.coords.longitude];
  CS.acc = p.coords.accuracy;
  if (p.coords.accuracy > 1500) return; // km'lik sapmalı konumla ilerleme/geçildi işaretlenmesin
  lastFix = ll;
  lastFixT = p.timestamp || Date.now();
  if (p.coords.speed != null && p.coords.speed >= 0) {
    speed = p.coords.speed;
    CS.refFix = { ll: ll.slice(), t: lastFixT };
  } else {
    const R0 = CS.refFix; // hız bilgisi yoksa: en az 3 sn önceki bir konuma göre hesapla (1 sn'lik konumlarda da çalışsın)
    if (!R0 || lastFixT - R0.t > 60000 || lastFixT < R0.t) CS.refFix = { ll: ll.slice(), t: lastFixT };
    else if (lastFixT - R0.t >= 3000) {
      const d_ = hav(R0.ll, ll),
        v = d_ / ((lastFixT - R0.t) / 1000);
      if (v < 55) speed = d_ > Math.max(12, 1.5 * (p.coords.accuracy || 20)) ? v : 0;
      CS.refFix = { ll: ll.slice(), t: lastFixT };
    }
  }
  CS.oncekiFix = { ll: ll.slice(), t: lastFixT };
  if (!CS.sonFixKayit || Date.now() - CS.sonFixKayit > 4000) {
    CS.sonFixKayit = Date.now();
    try {
      store.set('it_sonFix', { ll, t: lastFixT, sp: speed });
    } catch (_) {}
  }
  $('gps').className = 'dot live';
  try {
    sapmaKontrol(ll, p.coords.speed);
  } catch (_) {}
  const from = prog > 0 ? idxAt(Math.max(0, prog - 20000)) : 0,
    to = prog > 0 ? idxAt(prog + 300000) + 1 : null;
  let r = project(ll, from, to);
  if (r.off > 5000 && prog > 0) r = project(ll);
  const tol = ROUTE.src === 'düz' ? 40000 : ROUTE.src === 'kısmi' ? 20000 : 12000;
  const dt = CS.sonFixT ? Math.max(1, (lastFixT - CS.sonFixT) / 1000) : 3600;
  CS.sonFixT = lastFixT;
  const ileriMax = ILK ? 1e9 : Math.max(5000, dt * 45);
  const molada = !!yolMola();
  offRoute = !molada && r.off > tol;
  if (!molada && r.off < 40000 && r.d > prog - 2000 && r.d - prog <= ileriMax) {
    if (ILK) {
      ILK = false;
      const yeniP = Math.max(prog, r.d);
      let n = 0;
      for (let k = 0; k < last(); k++) {
        if (!gecilen.has(k) && yeniP > WPD[k] + YAKIN) {
          gecilen.add(k);
          const g = gecisZamani(k, yeniP, lastFixT || Date.now());
          const e = { k, t: 'gec', ts: g.ts };
          if (g.yk) e.yk = 1;
          EV.push(e);
          if (k > 0 && itEkle(e)) n++;
        }
      }
      prog = yeniP;
      saveProg();
      setTimeout(() => yayinla(true), 300);
      {
        const lp = [...gecilen].sort((x, y) => y - x)[0];
        bildirimGonder('İntikal takibi başladı.' + (lp != null ? ' Son geçilen nokta: ' + kod(lp) + '.' : ''), 3);
      }
      if (n) toast('Konumuna göre ' + n + ' nokta geçilmiş sayıldı; saatleri tahmini yazıldı');
    } else prog = Math.max(prog, r.d);
  }
  ILK = false;
  if (!molada && !offRoute) {
    const Z = (CS.hizIz = CS.hizIz || []);
    Z.push({ t: lastFixT || Date.now(), p: prog });
    while (Z.length > 2 && Z[Z.length - 1].t - Z[0].t > 30 * 60000) Z.shift();
  }
  if (molada) CS.hizIz = [];
  if (!molada) {
    izEkle(ll);
    izdenGecis();
  }
  setTimeout(gpsDurum, 0);
  try {
    sesKontrol();
  } catch (_) {}
  if (KC.d == null) setTimeout(kalanCanliGetir, 500);
  CS.canliFix = { acc: p.coords.accuracy || 999, hd: p.coords.heading, sp: p.coords.speed, off: r.off };
  try {
    akilliMola(ll, p);
  } catch (_) {}
  try {
    updateFromProg();
  } finally {
    CS.canliFix = null;
  }
  if (!offRoute) {
    CS.onceki = { p: prog, t: lastFixT || Date.now() };
    store.set('it_son_' + yon, CS.onceki);
  }
  render(false);
  yayinla(false);
}
function onErr(e) {
  $('gps').className = 'dot off';
  if (e.code === 3) {
    gpsDurum();
    return;
  }
  toast(e.code === 1 ? 'Konum izni yok: Ayarlar > Gizlilik > Konum Servisleri > Safari' : 'Konum alınamadı, tekrar deneniyor');
}
async function startStop() {
  if (CFG && CFG.c && !hesapVar() && watchId == null) {
    hesapAc();
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {}
  sesAc();
  if (watchId != null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
    store.set('it_takip', 0);
    $('bStart').querySelector('span').textContent = 'İntikali Başlat';
    $('bStart').classList.remove('stop');
    $('gps').className = 'dot';
    try {
      if (!(typeof CK !== 'undefined' && CK.w != null) && !(typeof AR !== 'undefined' && AR.w != null) && wake) {
        wake.release();
        wake = null;
      }
    } catch (e) {}
    return;
  }
  if (!navigator.geolocation) {
    toast('Bu cihazda konum yok');
    return;
  }
  if ($('simOn').checked) {
    $('simOn').checked = false;
    simToggle();
  }
  HZT = hizDurum(0, rotaYonF);
  watchId = konumIzle(onFix, onErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }, 0, rotaYonF, HZT);
  CS.basT = Date.now();
  store.set('it_basT', CS.basT);
  setTimeout(gpsDurum, 100);
  if (CS.es || CS.izle) izlemeDurdur();
  store.set('it_takip', 1);
  ILK = true;
  CS.onceki = null;
  $('bStart').querySelector('span').textContent = 'İntikali Durdur';
  $('bStart').classList.add('stop');
  try {
    wake = await navigator.wakeLock.request('screen');
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (watchId == null || !(CFG && CFG.c) || yolMola()) return;
  if (document.visibilityState === 'hidden') {
    sifrele({
      y: yon,
      p: Math.round(prog),
      g: [...gecilen],
      e: EV,
      it: IT,
      sil: SIL,
      kk: (() => {
        try {
          return Math.round(kalanYol(CUM[CUM.length - 1]));
        } catch (_) {
          return null;
        }
      })(),
      va: (() => {
        try {
          return Math.round(eta(last()));
        } catch (_) {
          return null;
        }
      })(),
      ll: lastFix,
      sp: 0,
      t: Date.now()
    })
      .then(body => {
        sbKonumGonder(body, true);
        return body;
      })
      .then(body => fetch('https://ntfy.sh/' + (CFG && CFG.c).t, { method: 'POST', body, keepalive: true }))
      .catch(() => {});
    const lp = [...gecilen].sort((x, y) => y - x)[0];
    bildirimKanali()
      .then(t =>
        fetch('https://ntfy.sh/' + t, {
          method: 'POST',
          keepalive: true,
          body:
            'Konvoy telefonunda uygulama arka plana alındı; konum güncellemesi duraklatıldı (saat ' +
            hm(Date.now()) +
            (lp != null ? ', son geçilen nokta ' + kod(lp) : '') +
            ').',
          headers: {
            'Title': '=?UTF-8?B?' + b64(new TextEncoder().encode('HİSAR İntikal Takip')) + '?=',
            'Tags': 'warning',
            'Priority': '3'
          }
        })
      )
      .catch(() => {});
    pushGonder(
      'Konvoy telefonunda uygulama arka plana alındı; konum güncellemesi duraklatıldı (saat ' +
        hm(Date.now()) +
        (lp != null ? ', son geçilen nokta ' + kod(lp) : '') +
        ').',
      true
    );
    CS.gizli = Date.now();
  } else if (CS.gizli && Date.now() - CS.gizli > 60000) {
    CS.gizli = 0;
    bildirimGonder('Konum güncellemesi yeniden başladı (saat ' + hm(Date.now()) + ').', 3);
  }
});
document.addEventListener('visibilitychange', async () => {
  const ekranAcik = watchId != null || (typeof CK !== 'undefined' && CK.w != null) || (typeof AR !== 'undefined' && AR.w != null);
  if (ekranAcik && document.visibilityState === 'visible') {
    try {
      if (!wake || wake.released) wake = await navigator.wakeLock.request('screen');
    } catch (e) {}
  }
});
async function manuel(k) {
  if (gecilen.has(k)) {
    if (!(await onay(nm(k), '"Geçildi" işareti kaldırılsın mı?'))) return;
    [...gecilen].forEach(x => {
      if (x >= k) gecilen.delete(x);
    });
    EV = EV.filter(e => e.k < k);
    IT = IT.filter(i => !i.key || parseInt(i.key) < k);
    prog = Math.min(prog, WPD[k]);
  } else {
    if (k === last()) {
      if (!(await onay(nm(k), 'Bitiş noktasına ulaşıldı olarak işaretlensin mi?'))) return;
      for (let x = 0; x < k; x++)
        if (!gecilen.has(x)) {
          gecilen.add(x);
          logEv(x, 'gec');
        }
      prog = WPD[k];
      logEv(k, 'var');
    } else {
      if (!(await onay(nm(k), 'Geçildi olarak işaretlensin mi? Saat şimdi olarak yazılır.'))) return;
      for (let x = 0; x <= k; x++)
        if (!gecilen.has(x)) {
          gecilen.add(x);
          logEv(x, 'gec');
        }
      prog = Math.max(prog, WPD[k] + YAKIN + 1);
    }
  }
  saveProg();
  render(false);
}
function simToggle() {
  const on = $('simOn').checked;
  $('sim').disabled = !on;
  if (on) {
    if (watchId != null) startStop();
    lastFix = null;
    lastFixT = null;
    offRoute = false;
    $('sim').value = Math.round(prog / 100);
    toast('Deneme modu açık');
  }
}
$('sim').addEventListener('input', e => {
  const v = +e.target.value * 100;
  if (v < prog) {
    gecilen = new Set([...gecilen].filter(k => WPD[k] + YAKIN < v));
    EV = EV.filter(x => (x.t === 'gec' ? gecilen.has(x.k) : WPD[x.k] - YAKIN <= v));
    IT = IT.filter(i => !i.key || EV.some(e => e.k + e.t === i.key));
  }
  prog = v;
  speed = null;
  updateFromProg();
  render(false);
});
$('simOn').addEventListener('change', simToggle);
