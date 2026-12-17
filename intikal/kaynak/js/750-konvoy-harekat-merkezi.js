// ===== Harekât Merkezi (tam ekran komuta paneli) ve İntikali tekrar oynat =====
const HM = { el: null, map: null, ly: null, mk: {}, iv: null, say: {}, rota: null, wk: false };
function hxSayac(id, val, fmt) {
  const el = $(id);
  if (!el) return;
  const eski = HM.say[id];
  HM.say[id] = val;
  if (val == null || !isFinite(val)) {
    el.textContent = '–';
    return;
  }
  if (eski == null || !isFinite(eski) || eski === val) {
    el.textContent = fmt(val);
    return;
  }
  const t0 = performance.now(),
    d = 700;
  const ad = () => {
    const r = Math.min(1, (performance.now() - t0) / d),
      e = 1 - Math.pow(1 - r, 3);
    el.textContent = fmt(eski + (val - eski) * e);
    if (r < 1) requestAnimationFrame(ad);
  };
  el.classList.remove('hxPop');
  void el.offsetWidth;
  el.classList.add('hxPop');
  requestAnimationFrame(ad);
}
function hxAraclar() {
  const S = [];
  try {
    const a = kdAna();
    if (a) S.push(kdAnaSatir(a));
  } catch (_) {}
  try {
    (AR.L || []).forEach(o => {
      try {
        S.push(kdSatir(o));
      } catch (_) {}
    });
  } catch (_) {}
  return S;
}
function hxOlaylar() {
  const O = [];
  try {
    EV.forEach(e => {
      if (!isFinite(e.k) || e.k < 0 || e.k >= WPD.length) return;
      if (e.t === 'gec') O.push({ ts: e.ts, ik: '✓', tx: kod(e.k) + ' ' + ad(e.k) + ' geçildi', c: 'g' });
      else if (e.t === 'var') O.push({ ts: e.ts, ik: '🏁', tx: ad(e.k) + ' – varıldı', c: 'g' });
      else if (e.t === 'mx') O.push({ ts: e.ts, ik: '☕', tx: 'Mola · ' + molaYerKisa(e), c: 'm' });
    });
  } catch (_) {}
  try {
    IT.slice(-40).forEach(it => {
      if (it && it.txt && it.ts && !O.some(o => Math.abs(o.ts - it.ts) < 60000 && o.c === 'm'))
        O.push({ ts: it.ts, ik: '📣', tx: String(it.txt).replace(/\s+/g, ' ').slice(0, 110), c: 'b' });
    });
  } catch (_) {}
  O.sort((a, b) => b.ts - a.ts);
  return O.slice(0, 18);
}
function hxAc() {
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  try {
    cekmeceKapat();
  } catch (_) {}
  let el = $('hxOv');
  if (!el) {
    el = document.createElement('div');
    el.id = 'hxOv';
    el.innerHTML =
      '<div class="hxUst"><div class="hxMarka"><b>HİSAR</b><span>HAREKÂT MERKEZİ</span></div>' +
      '<div class="hxSay"><div><b id="hxA">–</b><span>Araç</span></div><div><b id="hxH">–</b><span>Ort. hız</span></div><div><b id="hxK">–</b><span>Kalan km</span></div><div><b id="hxV">–</b><span>Tahmini varış</span></div></div>' +
      '<div class="hxSaat"><b id="hxSaat">--:--</b><span id="hxTarih"></span></div><button id="hxX" aria-label="Kapat">✕</button></div>' +
      '<div class="hxGovde"><div class="hxListe" id="hxListe"></div><div class="hxHarita"><div id="hxMap"></div><div class="hxCanli"><i></i>CANLI</div></div></div>' +
      '<div class="hxAlt"><span class="hxEt">OLAY AKIŞI</span><div class="hxSerit"><div id="hxAkis"></div></div></div>';
    document.body.append(el);
    HM.el = el;
    $('hxX').onclick = hxKapat;
  }
  el.classList.add('open');
  document.body.classList.add('hxAcik');
  if (!HM.map) {
    HM.map = L.map('hxMap', { zoomControl: false, attributionControl: false, zoomSnap: 0.5 });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      maxNativeZoom: 16
    }).addTo(HM.map);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      maxNativeZoom: 16
    }).addTo(HM.map);
    HM.ly = L.layerGroup().addTo(HM.map);
  }
  HM.rota = null;
  HM.ly.clearLayers();
  HM.mk = {};
  try {
    if (R.length > 1) {
      const rn = L.svg();
      L.polyline(R, { color: '#14b8a6', weight: 9, opacity: 0.18, renderer: rn }).addTo(HM.ly);
      HM.rota = L.polyline(R, { color: '#5eead4', weight: 3, opacity: 0.9, renderer: rn }).addTo(HM.ly);
      for (let k = 0; k < WPD.length; k++) {
        const p = pointAt(WPD[k]),
          g = gecilen.has(k);
        L.circleMarker(p, {
          radius: k === 0 || k === last() ? 7 : 5,
          color: g ? '#22c55e' : '#c9a55a',
          weight: 2,
          fillColor: '#0b1220',
          fillOpacity: 1
        })
          .bindTooltip(kod(k) + ' ' + ad(k), { direction: 'top', className: 'hxTip' })
          .addTo(HM.ly);
      }
    }
  } catch (_) {}
  [60, 450].forEach(t =>
    setTimeout(() => {
      try {
        HM.map.invalidateSize();
        if (HM.rota) HM.map.fitBounds(HM.rota.getBounds(), { padding: [40, 40] });
      } catch (_) {}
    }, t)
  );
  HM.say = {};
  hxGuncelle();
  clearInterval(HM.iv);
  HM.iv = setInterval(() => {
    if (!document.hidden) hxGuncelle();
  }, 3000);
  try {
    if (!wake || wake.released) {
      navigator.wakeLock
        .request('screen')
        .then(w => {
          wake = w;
          HM.wk = true;
        })
        .catch(() => {});
    }
  } catch (_) {}
  try {
    const r = document.documentElement;
    (r.requestFullscreen || r.webkitRequestFullscreen || (() => {})).call(r);
  } catch (_) {}
}
function hxKapat() {
  const el = $('hxOv');
  if (el) el.classList.remove('open');
  document.body.classList.remove('hxAcik');
  clearInterval(HM.iv);
  HM.iv = null;
  try {
    if (document.fullscreenElement) document.exitFullscreen();
  } catch (_) {}
  const lazim = watchId != null || (typeof CK !== 'undefined' && CK.w != null) || (typeof AR !== 'undefined' && AR.w != null);
  if (HM.wk && !lazim) {
    try {
      wake && wake.release();
    } catch (_) {}
    wake = null;
  }
  HM.wk = false;
}
function hxGuncelle() {
  if (!HM.el || !HM.el.classList.contains('open')) return;
  const S = hxAraclar();
  const n = new Date();
  $('hxSaat').textContent = n.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  $('hxTarih').textContent = n.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  hxSayac('hxA', S.length, v => String(Math.round(v)));
  let oh = null;
  try {
    oh = intikalOzet().oh || null;
  } catch (_) {}
  if (!oh) {
    const Y = S.filter(r => !r.kopuk && r.o.sp > 1.5);
    if (Y.length) oh = Y.reduce((a, r) => a + r.o.sp * 3.6, 0) / Y.length;
  }
  hxSayac('hxH', oh, v => String(Math.round(v)));
  let kal = null,
    va = null;
  try {
    if (R.length) {
      kal = Math.max(0, CUM[CUM.length - 1] - prog) / 1000;
      const e = eta(last());
      if (e && isFinite(e) && kal > 0.3) va = e;
    }
  } catch (_) {}
  hxSayac('hxK', kal, v => (v >= 100 ? String(Math.round(v)) : v.toFixed(1).replace('.', ',')));
  $('hxV').textContent = kal != null && kal <= 0.3 ? 'Varıldı' : va ? hm(va) : '–';
  // araç listesi
  $('hxListe').innerHTML = S.length
    ? S.map((r, i) => {
        const o = r.o,
          ik = o.ana ? '🚌' : o.tur === 'kisi' ? '🧍' : '🚛',
          hz = r.kopuk ? '–' : o.sp > 0.7 ? Math.round(o.sp * 3.6) : 0;
        return (
          '<div class="hxK ' +
          r.d[0] +
          '" data-i="' +
          i +
          '"><div class="hxKu"><span>' +
          ik +
          '</span><b>' +
          esc(o.plaka || 'Araç') +
          '</b><em>' +
          esc(r.d[1]) +
          '</em></div>' +
          '<div class="hxKo"><div class="hxHz">' +
          hz +
          '<small>km/sa</small></div><div class="hxKb">' +
          (r.sir ? '<small>' + esc(r.sir) + '</small>' : '') +
          '<small>' +
          (o.ben ? 'Şimdi' : kdOnce(o.t)) +
          '</small></div></div></div>'
        );
      }).join('')
    : '<div class="hxBos">Konum gönderen araç yok</div>';
  $('hxListe')
    .querySelectorAll('.hxK')
    .forEach(
      d =>
        (d.onclick = () => {
          const r = S[+d.dataset.i];
          if (r && r.o.ll) HM.map.flyTo(r.o.ll, Math.max(HM.map.getZoom(), 13), { duration: 0.8 });
        })
    );
  // harita işaretleri
  const gor = {};
  S.forEach(r => {
    const o = r.o;
    if (!o.ll) return;
    const id = o.ana ? 'ana' : o.c || o.plaka;
    gor[id] = 1;
    const h =
      '<div class="hxIs ' +
      r.d[0] +
      '"><i></i><span>' +
      esc(o.plaka || 'Araç') +
      (r.kopuk ? '' : ' · ' + (o.sp > 0.7 ? Math.round(o.sp * 3.6) : 0)) +
      '</span></div>';
    let m = HM.mk[id];
    if (!m) {
      m = HM.mk[id] = L.marker(o.ll, { icon: L.divIcon({ className: '', html: h, iconSize: null }), zIndexOffset: o.ana ? 1000 : 0 }).addTo(
        HM.ly
      );
      m._h = h;
    } else {
      m.setLatLng(o.ll);
      if (m._h !== h) {
        m.setIcon(L.divIcon({ className: '', html: h, iconSize: null }));
        m._h = h;
      }
    }
  });
  Object.keys(HM.mk).forEach(id => {
    if (!gor[id]) {
      HM.ly.removeLayer(HM.mk[id]);
      delete HM.mk[id];
    }
  });
  // olay akışı
  const O = hxOlaylar(),
    ak = $('hxAkis'),
    h = O.length
      ? O.map(o => '<span class="hxO ' + o.c + '"><i>' + o.ik + '</i>' + esc(o.tx) + ' <u>' + hm(o.ts) + '</u></span>').join('')
      : '<span class="hxO"><i>•</i>Henüz olay yok — intikal başladığında geçişler ve bildirimler burada akar</span>';
  if (ak._h !== h) {
    ak._h = h;
    ak.innerHTML = h + h;
    ak.style.animationDuration = Math.max(25, O.length * 7) + 's';
  }
}
// yatay çevirince öneri
(() => {
  let son = 0;
  const mq = matchMedia('(orientation: landscape) and (max-height: 600px)');
  const bak = () => {
    if (!mq.matches || document.body.classList.contains('hxAcik')) return;
    const aktif = watchId != null || CS.izle || (AR.L && AR.L.length);
    if (!aktif || Date.now() - son < 5 * 60000) return;
    son = Date.now();
    let p = $('hxOner');
    if (!p) {
      p = document.createElement('button');
      p.id = 'hxOner';
      p.innerHTML = '⛶ Harekât Merkezi';
      p.onclick = () => {
        p.classList.remove('on');
        hxAc();
      };
      document.body.append(p);
    }
    p.classList.add('on');
    setTimeout(() => p.classList.remove('on'), 7000);
  };
  try {
    mq.addEventListener('change', bak);
  } catch (_) {
    try {
      mq.addListener(bak);
    } catch (__) {}
  }
})();
