/* ===== Navigasyon görünümü (v220) =====
   İntikal takibi açıkken ve harita aracı izlerken: araç ekranın alt bölümünde sabit durur, harita gidiş yönü yukarı gelecek biçimde döner,
   yakınlık hıza göre ayarlanır ve harita kesintisiz kayar. Pusula düğmesi: kuzey yukarı ↔ gidiş yönü yukarı.
   Dönme #map kutusunun CSS dönüşümüdür: işaretler ters yöne çevrilir (yazılar dik kalır); vektör harita kendi dönüşünü yapar (yazıları dik çizer).
   Dönük haritada dokunma, kaydırma ve yakınlaştırma doğru çalışsın diye Leaflet'in ekran→harita hesabı düzeltilir. */
(() => {
  const P_ = L.Marker.prototype,
    sp = P_._setPos;
  P_._setPos = function (pos) {
    sp.call(this, pos);
    try {
      const ic = this._icon;
      if (!ic || this._map !== map || this.options.donYok) return;
      if (!ic._donK) {
        ic._donK = 1;
        const st = ic.style;
        st.transformOrigin = -(parseFloat(st.marginLeft) || 0) + 'px ' + -(parseFloat(st.marginTop) || 0) + 'px';
      }
      const tr = ic.style.transform;
      if (tr && tr.indexOf('rotate(') < 0) ic.style.transform = tr + ' rotate(var(--don,0deg))';
    } catch (_) {}
  };
  const ts = L.Tooltip.prototype._setPosition;
  L.Tooltip.prototype._setPosition = function (pos) {
    ts.call(this, pos);
    try {
      if (this._map !== map) return;
      const c = this._container,
        p = L.DomUtil.getPosition(c);
      let ml = 0,
        mt = 0;
      if (DON.aci) {
        const cs = getComputedStyle(c);
        ml = parseFloat(cs.marginLeft) || 0;
        mt = parseFloat(cs.marginTop) || 0;
      }
      c.style.transformOrigin = pos.x - p.x - ml + 'px ' + (pos.y - p.y - mt) + 'px';
      const tr = c.style.transform;
      if (tr && tr.indexOf('rotate(') < 0) c.style.transform = tr + ' rotate(var(--don,0deg))';
    } catch (_) {}
  };
  const pu = L.Popup.prototype._updatePosition,
    pa = L.Popup.prototype._animateZoom;
  L.Popup.prototype._updatePosition = function () {
    pu.call(this);
    try {
      if (this._map !== map || !this._zoomAnimated) return;
      const c = this._container,
        o = L.point(this.options.offset);
      if (c._donM == null) c._donM = parseFloat(getComputedStyle(c).marginBottom) || 0;
      c.style.transformOrigin = 'calc(50% - ' + o.x + 'px) calc(100% + ' + (c._donM - o.y) + 'px)';
      const tr = c.style.transform;
      if (tr && tr.indexOf('rotate(') < 0) c.style.transform = tr + ' rotate(var(--don,0deg))';
    } catch (_) {}
  };
  L.Popup.prototype._animateZoom = function (e) {
    pa.call(this, e);
    try {
      if (this._map === map) {
        const c = this._container,
          tr = c.style.transform;
        if (tr && tr.indexOf('rotate(') < 0) c.style.transform = tr + ' rotate(var(--don,0deg))';
      }
    } catch (_) {}
  };
  /* dönükken ekranın köşeleri de dolsun: çizim tuvali ve karo katmanları dönme merkezinin çevresindeki kareyi kaplar */
  const ru = L.Renderer.prototype._update;
  L.Renderer.prototype._update = function () {
    ru.call(this);
    try {
      const k = DON.kap;
      if (k && this._map === map) {
        const min = map.containerPointToLayerPoint([k.x0, k.y0]).round();
        this._bounds = new L.Bounds(min, min.add([k.x1 - k.x0, k.y1 - k.y0]).round());
      }
    } catch (_) {}
  };
  const tb = L.GridLayer.prototype._getTiledPixelBounds;
  L.GridLayer.prototype._getTiledPixelBounds = function (c) {
    const b = tb.call(this, c);
    try {
      const k = DON.kap;
      if (k && this._map === map && !this.options.keskin) {
        const m = this._map,
          z = m._animatingZoom ? Math.max(m._animateToZoom, m.getZoom()) : m.getZoom(),
          q = m.getZoomScale(z, this._tileZoom),
          sz = m.getSize();
        b.min.x += k.x0 / q;
        b.min.y += k.y0 / q;
        b.max.x += (k.x1 - sz.x) / q;
        b.max.y += (k.y1 - sz.y) / q;
      }
    } catch (_) {}
    return b;
  };
  /* ekran noktası → harita kutusu noktası (dönüklük geri alınır) */
  const me = map.mouseEventToContainerPoint;
  map.mouseEventToContainerPoint = function (e) {
    if (!DON.aci) return me.call(this, e);
    const r = $('mapw').getBoundingClientRect(),
      v = donTersVek(e.clientX - r.left - DON.p.x, e.clientY - r.top - DON.p.y);
    return L.point(DON.p.x + v[0], DON.p.y + v[1]);
  };
  try {
    map.dragging._draggable.on('predrag', function (e) {
      if (!DON.aci) return;
      const o = e && e.originalEvent,
        f = o && (o.touches && o.touches.length === 1 ? o.touches[0] : o);
      if (!f || f.clientX == null || !this._startPoint) return;
      const v = donTersVek(f.clientX - this._startPoint.x, f.clientY - this._startPoint.y);
      this._newPos = this._startPos.add(L.point(v[0], v[1]));
    });
  } catch (_) {}
})();
const NV = {
  acik: false,
  yon: store.get('it_yonYukari') !== 0,
  dokun: 0,
  dokunT: 0,
  dondur: false,
  P: null,
  d: null,
  ll: null,
  gpsYon: null,
  sonFix: null,
  sonFixLL: null,
  sonKare: 0,
  sonME: 0,
  kay: 0,
  zElleT: 0,
  zT: 0,
  zAday: null,
  zAdayT: 0,
  af: 0,
  capa: null,
  capaT: 0,
  gecis: 0,
  pusK: ''
};
const aciFark = (a, b) => ((b - a + 540) % 360) - 180;
function navKosul() {
  try {
    return (
      watchId != null &&
      follow &&
      !CS.izle &&
      !document.hidden &&
      R.length > 1 &&
      (prog > 0 || !!lastFix) &&
      document.body.classList.contains('nav') &&
      !document.body.classList.contains('arsiv') &&
      !document.body.classList.contains('gpsMod')
    );
  } catch (_) {
    return false;
  }
}
/* aracın ekranda durduğu yer: görünen harita alanının (üst bant ile alt panel arası) alt bölümü; kuzey yukarıyken ortası */
function navCapa() {
  const an = performance.now();
  if (NV.capa && an - NV.capaT < 300) return NV.capa;
  NV.capaT = an;
  const NP = navPad(),
    sz = map.getSize(),
    h = Math.max(120, sz.y - NP.ust - NP.alt);
  return (NV.capa = { x: Math.round(sz.x / 2), y: Math.round(NP.ust + h * (NV.yon ? 0.6 : 0.5)) });
}
function navYakinlik() {
  const kh = (speed || 0) * 3.6,
    f = v => (v < 8 ? 17 : v < 30 ? 16.5 : v < 60 ? 16 : v < 90 ? 15.5 : 15),
    a = f(kh - 3),
    b = f(kh + 3);
  if (a === b || (NV.zHedef !== a && NV.zHedef !== b)) NV.zHedef = f(kh);
  return NV.zHedef;
}
/* gösterilen konum: güzergah üzerindeyken güzergaha oturtulur ve iki GPS arası hızla ilerletilir (kesintisiz kayma); dışındayken GPS yumuşatılır */
function navKonum(dt) {
  const an = Date.now();
  if (!offRoute && R.length > 1) {
    let h = prog;
    const yas = (an - (lastFixT || 0)) / 1000;
    if (speed > 2 && yas >= 0 && yas < 12 && !yolMola()) h = Math.min(prog + speed * yas, prog + 250);
    h = Math.max(0, Math.min(h, CUM[CUM.length - 1]));
    if (NV.d == null || Math.abs(h - NV.d) > 400) NV.d = h;
    else if (!(speed > 1.5) && Math.abs(h - NV.d) < 12) {
    } /* dururken birkaç metrelik GPS oynaması haritayı kıpırdatmaz */
    else NV.d += (h - NV.d) * (1 - Math.exp(-dt / 0.45));
    NV.ll = pointAt(NV.d);
    return NV.ll;
  }
  NV.d = null;
  const ll = lastFix || pointAt(prog);
  if (!NV.ll || hav(NV.ll, ll) > 400) NV.ll = ll.slice();
  else if (!(speed > 1.5) && hav(NV.ll, ll) < 10) {
  } else {
    const k = 1 - Math.exp(-dt / 0.6);
    NV.ll = [NV.ll[0] + (ll[0] - NV.ll[0]) * k, NV.ll[1] + (ll[1] - NV.ll[1]) * k];
  }
  return NV.ll;
}
/* gidiş yönü: güzergah üzerindeyken güzergahın o noktadaki yönü (15 m geri – 60 m ileri), dışındayken son GPS konumlarının yönü */
function navYon() {
  try {
    if (!offRoute && NV.d != null) {
      const top = CUM[CUM.length - 1],
        a = pointAt(Math.max(0, NV.d - 15)),
        b = pointAt(Math.min(top, NV.d + 60)),
        y = b[0] - a[0],
        x = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180);
      if (x || y) return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
    }
  } catch (_) {}
  return NV.gpsYon;
}
function donKapsam(P) {
  const sz = map.getSize(),
    r =
      Math.ceil(
        Math.max(Math.hypot(P.x, P.y), Math.hypot(sz.x - P.x, P.y), Math.hypot(P.x, sz.y - P.y), Math.hypot(sz.x - P.x, sz.y - P.y))
      ) + 70;
  return { x0: Math.min(0, P.x - r), y0: Math.min(0, P.y - r), x1: Math.max(sz.x, P.x + r), y1: Math.max(sz.y, P.y + r) };
}
function donUygula(aci, P) {
  const k = map.getContainer(),
    cc = map._controlContainer,
    once = DON.aci;
  aci = ((aci % 360) + 360) % 360;
  if (aci < 0.04 || aci > 359.96) aci = 0;
  DON.aci = aci;
  DON.p = { x: P.x, y: P.y };
  if (aci) {
    const o = P.x + 'px ' + P.y + 'px';
    k.style.transformOrigin = o;
    k.style.transform = 'rotate(' + (-aci).toFixed(3) + 'deg)';
    k.style.setProperty('--don', aci.toFixed(3) + 'deg');
    if (cc) {
      cc.style.transformOrigin = o;
      cc.style.transform = 'rotate(' + aci.toFixed(3) + 'deg)';
    }
    DON.kap = donKapsam(P);
    if (!once) {
      $('mapw').classList.add('don');
      try {
        map.fire('moveend');
      } catch (_) {}
    }
  } else if (once) {
    k.style.transform = '';
    k.style.removeProperty('--don');
    if (cc) cc.style.transform = '';
    DON.kap = null;
    $('mapw').classList.remove('don');
    try {
      map.fire('moveend');
    } catch (_) {}
  }
  navPusula();
}
function navPusula() {
  try {
    const b = $('fPusula');
    if (!b) return;
    const gor = NV.acik || !!DON.aci,
      a = gor ? (DON.aci || 0).toFixed(1) : '';
    const anah = (gor ? 1 : 0) + '|' + a + '|' + (NV.yon ? 1 : 0);
    if (anah === NV.pusK) return;
    NV.pusK = anah;
    b.hidden = !gor;
    b.classList.toggle('kuzey', !DON.aci);
    const sv = b.firstElementChild;
    if (sv) sv.style.transform = 'rotate(' + (-(DON.aci || 0)).toFixed(1) + 'deg)';
  } catch (_) {}
}
function navBasla() {
  NV.acik = true;
  NV.P = Object.assign({}, navCapa());
  NV.d = null;
  NV.ll = null;
  NV.zAday = null;
  NV.zT = 0;
  NV.dondur = false;
  NV.kay = 0;
  document.body.classList.add('navG');
  /* uzak görünümden başlanıyorsa sokak yakınlığına uçulur */
  try {
    const ll = navKonum(0),
      z = map.getZoom(),
      h = navYakinlik();
    if (z < 13.5) {
      const sz = map.getSize(),
        c = map.unproject(map.project(L.latLng(ll), h).add([sz.x / 2 - NV.P.x, sz.y / 2 - NV.P.y]), h);
      NV.gecis = Date.now() + 1500;
      NV.zT = performance.now() + 9000;
      map.flyTo(c, h, { duration: 1.2 });
    }
  } catch (_) {}
}
function navBitir() {
  NV.acik = false;
  document.body.classList.remove('navG');
  try {
    if (NV.ll) BA.cur = NV.ll.slice();
  } catch (_) {}
}
function navKare() {
  NV.af = 0;
  const simdi = performance.now(),
    dt = Math.max(0.001, Math.min(0.25, (simdi - (NV.sonKare || simdi)) / 1000));
  NV.sonKare = simdi;
  let surdur = false;
  try {
    const kosul = navKosul();
    if (kosul && !NV.acik) navBasla();
    else if (!kosul && NV.acik) navBitir();
    const mesgul = NV.dokun > 0 || map._animatingZoom || Date.now() < NV.gecis;
    /* GPS'ten gidiş yönü (güzergah dışındayken kullanılır) */
    if (lastFix && lastFix !== NV.sonFix) {
      NV.sonFix = lastFix;
      if (!NV.sonFixLL) NV.sonFixLL = lastFix.slice();
      else if (hav(NV.sonFixLL, lastFix) > 15) {
        const a = NV.sonFixLL,
          b = lastFix;
        NV.gpsYon = ((Math.atan2((b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180), b[0] - a[0]) * 180) / Math.PI + 360) % 360;
        NV.sonFixLL = lastFix.slice();
      }
    }
    let ll = null,
      degisti = false;
    if (NV.acik) {
      surdur = true;
      ll = navKonum(dt);
      const hc = navCapa();
      if (!NV.P) NV.P = Object.assign({}, hc);
      if (NV.P.x !== hc.x || NV.P.y !== hc.y) {
        const k = 1 - Math.exp(-dt / 0.12);
        NV.P.x += (hc.x - NV.P.x) * k;
        NV.P.y += (hc.y - NV.P.y) * k;
        if (Math.abs(hc.x - NV.P.x) < 0.5 && Math.abs(hc.y - NV.P.y) < 0.5) {
          NV.P.x = hc.x;
          NV.P.y = hc.y;
        }
      }
    }
    /* dönme: takipte ve pusula "gidiş yönü"ndeyse yöne; elle kaydırılmışsa olduğu gibi kalır; aksi halde kuzeye */
    let hedef = null;
    if (NV.acik && NV.yon) {
      const y = navYon();
      hedef = y == null ? DON.aci || 0 : y;
    } else if (NV.dondur && !follow) hedef = null;
    else hedef = 0;
    if (hedef != null && !mesgul) {
      const f = aciFark(DON.aci || 0, hedef);
      if (Math.abs(f) > 0.05) {
        const enk = 150 * dt,
          enaz = Math.min(Math.abs(f), 30 * dt);
        let adim = f * (1 - Math.exp(-dt / 0.3));
        adim = Math.sign(f) * Math.max(enaz, Math.min(enk, Math.abs(adim)));
        if (Math.abs(f) < 0.3) adim = f;
        donUygula((DON.aci || 0) + adim, NV.acik && NV.P ? { x: Math.round(NV.P.x), y: Math.round(NV.P.y) } : DON.aci ? DON.p : navCapa());
        degisti = true;
        surdur = true;
      } else if (DON.aci && hedef === 0) {
        donUygula(0, DON.p);
        degisti = true;
      }
    }
    if (NV.acik && ll) {
      const P = { x: Math.round(NV.P.x), y: Math.round(NV.P.y) };
      if (DON.aci && (DON.p.x !== P.x || DON.p.y !== P.y)) {
        donUygula(DON.aci, P);
        degisti = true;
      }
      if (!map.hasLayer(bus)) bus.addTo(map);
      const Lll = L.latLng(ll),
        lpk = map.latLngToLayerPoint(Lll);
      try {
        const ok_ = bus._icon && bus._icon.querySelector('.dn'),
          ya = NV.yon && DON.aci ? DON.aci : navYon();
        if (ok_ && ya != null) {
          const tr = 'rotate(' + ya.toFixed(1) + 'deg)';
          if (ok_.style.transform !== tr) ok_.style.transform = tr;
        }
      } catch (_) {}
      /* araç işareti kesirli konumla konur (yuvarlanırsa harita kayarken yarım piksel titrer) */
      try {
        const ic = bus._icon;
        if (ic) {
          bus._latlng = Lll;
          L.DomUtil.setPosition(ic, lpk);
          bus._zIndex = Math.round(lpk.y) + (bus.options.zIndexOffset || 0);
          bus._resetZIndex();
        } else bus.setLatLng(Lll);
      } catch (_) {
        bus.setLatLng(Lll);
      }
      if (!mesgul) {
        const pn = map._getMapPanePos(),
          esik = Math.max(0.25, 1 / (window.devicePixelRatio || 1)),
          kz = v => Math.round(v / esik) * esik;
        let dx = lpk.x + pn.x - P.x,
          dy = lpk.y + pn.y - P.y;
        const uz = Math.hypot(dx, dy);
        if (uz > 6 && uz < 900) {
          const k = Math.min(1, 1 - Math.exp(-dt / 0.16));
          dx *= k;
          dy *= k;
        }
        /* harita aygıt pikseli adımlarıyla kayar: akıcı, ama yazılar ve karolar bulanmaz */
        dx = kz(pn.x - dx) - pn.x;
        dy = kz(pn.y - dy) - pn.y;
        dx = -dx;
        dy = -dy;
        if (Math.abs(dx) >= esik * 0.99 || Math.abs(dy) >= esik * 0.99) {
          map._rawPanBy(L.point(dx, dy));
          NV.kay += Math.abs(dx) + Math.abs(dy);
          map.fire('move');
          degisti = false;
        }
        /* yakınlık: hıza göre; elle yakınlaştırıldıysa 30 sn dokunulmaz */
        if (simdi > NV.zT && Date.now() - NV.zElleT > 30000) {
          const h = navYakinlik(),
            z = map.getZoom();
          if (Math.abs(h - z) >= 0.5) {
            if (NV.zAday !== h) {
              NV.zAday = h;
              NV.zAdayT = simdi;
            } else if (simdi - NV.zAdayT > 4000) {
              NV.zT = simdi + 8000;
              NV.zAday = null;
              NV.gecis = Date.now() + 320;
              map.setZoomAround(L.latLng(ll), h, { animate: true });
            }
          } else NV.zAday = null;
        }
      }
    }
    if (degisti) vkEsle();
    /* karo ve çizim katmanları saniyede bir (ya da 140 px kayınca) güncellenir */
    if (NV.kay > 0 && !mesgul && (simdi - NV.sonME > 1200 || NV.kay > 140)) {
      NV.sonME = simdi;
      NV.kay = 0;
      map.fire('moveend');
    }
    navPusula();
  } catch (_) {}
  if (surdur) NV.af = requestAnimationFrame(navKare);
}
setInterval(() => {
  try {
    if (!NV.af && (navKosul() || NV.acik || (DON.aci && !(NV.dondur && !follow)))) NV.af = requestAnimationFrame(navKare);
    /* yanlışlıkla kaydırılan harita: araç hareket halindeyse ve 25 sn dokunulmadıysa takibe kendiliğinden döner */
    if (follow) NV.kapT = 0;
    else if (!NV.kapT) NV.kapT = Date.now();
    if (
      !follow &&
      NV.dondur &&
      watchId != null &&
      !CS.izle &&
      speed > 2.8 &&
      Date.now() - NV.kapT > 25000 &&
      Date.now() - NV.dokunT > 25000 &&
      !document.querySelector('.ov.open')
    ) {
      const b = $('bOrtala');
      if (b && !b.hidden) b.click();
    }
  } catch (_) {}
}, 400);
(() => {
  const w = $('mapw');
  const say = e => {
    NV.dokun = e.touches ? e.touches.length : 0;
    NV.dokunT = Date.now();
  };
  w.addEventListener('touchstart', say, { passive: true, capture: true });
  w.addEventListener('touchend', say, { passive: true, capture: true });
  w.addEventListener('touchcancel', say, { passive: true, capture: true });
  w.addEventListener(
    'mousedown',
    () => {
      NV.dokun = 1;
      NV.dokunT = Date.now();
    },
    true
  );
  w.addEventListener(
    'wheel',
    () => {
      NV.dokunT = Date.now();
    },
    { passive: true, capture: true }
  );
  addEventListener(
    'mouseup',
    () => {
      if (NV.dokun) {
        NV.dokun = 0;
        NV.dokunT = Date.now();
      }
    },
    true
  );
  map.on('dragstart', () => {
    NV.dondur = true;
  });
  map.on('zoomstart', () => {
    if (NV.dokun > 0 || Date.now() - NV.dokunT < 450) NV.zElleT = Date.now();
  });
  /* program eliyle yapılan görünüm değişikliği (tümünü göster, bir araca git…): takipte değilse harita önce kuzeye döner */
  map.on('movestart', () => {
    try {
      if (NV.dokun > 0 || Date.now() - NV.dokunT < 450) return;
      NV.dondur = false;
      if (DON.aci && !follow) {
        donUygula(0, DON.p);
        vkEsle();
      }
    } catch (_) {}
  });
  $('fPusula').onclick = () => {
    try {
      if (NV.acik) {
        NV.yon = !NV.yon;
        store.set('it_yonYukari', NV.yon ? 1 : 0);
        NV.capa = null;
        toast(NV.yon ? '🧭 Gidiş yönü yukarı' : '🧭 Kuzey yukarı');
      } else {
        NV.dondur = false;
        toast('🧭 Kuzey yukarı');
      }
      if (!NV.af) NV.af = requestAnimationFrame(navKare);
    } catch (_) {}
  };
})();
/* v219: güzergah Google Haritalar'daki gibi tek, kalın ve düz çizgi: beyaz kenarlı; kalan yol kırmızı, geçilen yol yeşil. Parıltı, noktalı çizgi ve akan çizgi kaldırıldı (haritaya eklenmez). */
const lyGolge = L.polyline([], { color: '#000', weight: 9, opacity: 0.16, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(
  map
);
const lyCase = L.polyline([], { color: '#fff', weight: 7.5, opacity: 0.95, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(
  map
);
const lyRemG = L.polyline([], { opacity: 0, interactive: false });
const lyRem = L.polyline([], { color: '#e5343f', weight: 4.5, opacity: 1, lineJoin: 'round', lineCap: 'round' }).addTo(map);
const lyRemC = L.polyline([], { opacity: 0, interactive: false });
const lyPasG = L.polyline([], { opacity: 0, interactive: false });
const lyPas = L.polyline([], { color: '#1fa055', weight: 4.5, opacity: 1, lineJoin: 'round', lineCap: 'round' }).addTo(map);
const lyAkis = L.polyline([], { opacity: 0, interactive: false });
const BUSV =
  '<svg class="bv" viewBox="0 0 40 92"><defs><linearGradient id="gv" x1="0" x2="1"><stop offset="0" stop-color="#c9d0db"/><stop offset=".18" stop-color="#f7f9fc"/><stop offset=".82" stop-color="#f7f9fc"/><stop offset="1" stop-color="#bfc7d3"/></linearGradient><linearGradient id="gc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2a3e"/><stop offset="1" stop-color="#3b5372"/></linearGradient></defs><ellipse cx="22" cy="49" rx="17" ry="43" fill="rgba(0,0,0,.35)"/><rect x="1" y="12" width="4" height="7" rx="1.5" fill="#1b2333"/><rect x="35" y="12" width="4" height="7" rx="1.5" fill="#1b2333"/><rect x="1" y="66" width="4" height="9" rx="1.5" fill="#1b2333"/><rect x="35" y="66" width="4" height="9" rx="1.5" fill="#1b2333"/><path d="M1 8 L-3 4 M39 8 L43 4" stroke="#1b2333" stroke-width="2.4" stroke-linecap="round"/><rect x="3" y="2" width="34" height="88" rx="9" fill="url(#gv)" stroke="#5b6678" stroke-width="1"/><path d="M5.5 6 Q20 0 34.5 6 L33 17 Q20 14 7 17 Z" fill="url(#gc)"/><path d="M9 7.5 Q20 4 31 7.5" stroke="rgba(255,255,255,.45)" stroke-width="1.2" fill="none"/><rect x="6" y="80" width="28" height="7" rx="2.5" fill="#24344c"/><rect x="11" y="24" width="18" height="14" rx="3" fill="#dfe4ec" stroke="#aab3c0" stroke-width=".8"/><rect x="13" y="26" width="14" height="10" rx="2" fill="none" stroke="#b7c0cc" stroke-width=".8"/><rect x="14" y="46" width="12" height="9" rx="2" fill="#cfd6e0" stroke="#aab3c0" stroke-width=".8"/><rect x="14" y="62" width="12" height="9" rx="2" fill="#cfd6e0" stroke="#aab3c0" stroke-width=".8"/><rect x="3.4" y="20" width="2.2" height="58" fill="#1f6fd1"/><rect x="34.4" y="20" width="2.2" height="58" fill="#1f6fd1"/><circle cx="8" cy="4.5" r="1.7" fill="#fff6c0"/><circle cx="32" cy="4.5" r="1.7" fill="#fff6c0"/><rect x="6" y="87.5" width="5" height="2" rx="1" fill="#ff3b30"/><rect x="29" y="87.5" width="5" height="2" rx="1" fill="#ff3b30"/></svg>';
const OKV =
  '<svg class="ok" viewBox="0 0 40 44"><defs><filter id="okg" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#000" flood-opacity=".55"/></filter></defs><g filter="url(#okg)"><path d="M20 2 L37 40 L20 31 L3 40 Z" fill="#fff"/><path d="M20 7 L20 28 L7 35 Z" fill="#ff5a2a"/><path d="M20 7 L33 35 L20 28 Z" fill="#c8321a"/></g></svg>';
const busHtml = (sol, izle) =>
  '<div class="bmk">' +
  (izle ? '<div class="halka"></div>' : '') +
  '<div class="isik"></div><div class="dn">' +
  BUSV +
  OKV +
  '</div></div>';
let busIcon = L.divIcon({ className: '', html: busHtml(false, false), iconSize: [0, 0] });
let busYon = '';
const bus = L.marker([0, 0], { icon: busIcon, zIndexOffset: 1000, donYok: true });
let pins = [],
  labels = [];
