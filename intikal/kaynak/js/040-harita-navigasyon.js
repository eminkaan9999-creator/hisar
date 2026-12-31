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
  const CR = L.Renderer.prototype,
    ru = CR._update,
    rt = CR._updateTransform,
    rz = CR._onZoom;
  CR._update = function () {
    ru.call(this);
    this._kose = null;
    try {
      const k = DON.kap;
      if (k && this._map === map) {
        const min = map.containerPointToLayerPoint([k.x0, k.y0]).round();
        this._bounds = new L.Bounds(min, min.add([k.x1 - k.x0, k.y1 - k.y0]).round());
        this._kose = min.add(map.getPixelOrigin()).subtract(map.project(this._center, this._zoom)); // tuvalin köşesi, haritanın ortasına göre
      }
    } catch (_) {}
  };
  // dönük haritanın büyük tuvali yakınlaşma geçişinde de yerinde kalır (yoksa güzergah çizgisi yolun yanına kayıyordu, v256)
  CR._updateTransform = function (c, z) {
    const k = this._kose;
    if (!k) return rt.call(this, c, z);
    const s = map.getZoomScale(z, this._zoom);
    L.DomUtil.setTransform(this._container, map.project(this._center, z).add(k.multiplyBy(s)).subtract(map._getNewPixelOrigin(c, z)), s);
  };
  /* parmakla ya da uçarak yakınlaşırken çizgiler resim gibi büyütülür: bir buçuk kattan çok değişince yeniden çizilir. Önceden "Yola çık"ta
     güzergah ekranı kaplayan bulanık bir leke oluyordu (v256) */
  CR._onZoom = function () {
    try {
      const m = this._map,
        s = m.getZoomScale(m.getZoom(), this._zoom);
      if (!m._animatingZoom && (s > 1.5 || s < 0.67)) {
        this._onZoomEnd();
        this._update();
      }
    } catch (_) {}
    rz.call(this);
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
  yolYon: null,
  sonFix: null,
  sonFixLL: null,
  sonKare: 0,
  aralik: 33,
  sonME: 0,
  kay: 0,
  zElleT: 0,
  zT: 0,
  zAday: null,
  zAdayT: 0,
  kademe: null, // haritanın durduğu yakınlık kademesi (navKademe)
  kademeYeni: 0,
  af: 0,
  capa: null,
  capaT: 0,
  gecis: 0,
  pusK: '',
  sakin: 0
};
const aciFark = (a, b) => ((b - a + 540) % 360) - 180;
/* Haritanın peşinden gittiği hareket: intikalin takibi ya da, takip yokken, başka bir yere yürüyen yol tarifi (v262, 510 YT.kim).
   { v: hız (m/sn), t: konumun anı, ll: konum, G, C: üzerinde gidilen çizgi (üzerinde değilse G yok), p: çizgideki yeri, yon: çizgide değilken
   gidiş yönü, im: işareti } */
const navKim = () =>
  watchId == null && YT.nav && YT.kim
    ? YT.kim
    : { v: speed || 0, t: lastFixT || 0, ll: lastFix, G: rotaYolunda() ? R : null, C: CUM, p: prog, im: bus };
/* İntikalin aracını harita mı taşıyor (döngü, aşağıda). Kendi yol tarifiyle giden komutanda harita onun peşindedir: izlediği konvoyun aracını
   yine 130 busGit yürütür (v269; araç, yola çıkıldığı andaki yerinde kalıyordu) */
const navBusta = () => NV.acik && NV.im === bus;
// Navigasyon görünümü açılmalı mı: araç izleniyor, uygulama önde; intikal takibi ve güzergâh var ya da yol tarifi yürüyor
function navKosul() {
  try {
    const B = document.body.classList;
    if (!follow || document.hidden || !B.contains('nav')) return false;
    if (watchId == null) return YT.nav && !!YT.kim;
    return !CS.izle && R.length > 1 && (prog > 0 || !!lastFix) && !B.contains('arsiv') && !B.contains('gpsMod');
  } catch (_) {
    return false;
  }
}
/* Harita görünmüyor mu (menü, pencere ya da şarj tasarruf ekranı üstünde): araç ve harita kaydırılmaz, kare çizilmez (v248; önceden altta
   saniyede 15–30 kare çizilmeye devam ediyordu). Örten kapanınca döngü 400 ms içinde kaldığı yerden sürer. */
function haritaOrtulu() {
  try {
    return SRJ.acik || !!pencereUst() || $('cekmece').classList.contains('acik');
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
/* Hıza göre haritanın yakınlığı: kent içi, yol, hızlı yol. Çıkış ve iniş eşikleri ayrıdır, duran araçta kademe değişmez: ışıkta durup kalkarken,
   trafikte hız oynarken harita yakınlaşıp uzaklaşmasın (v264; önceden beş kademe, 3 km/sa pay vardı). kh: km/sa, k: şimdiki kademe (yoksa null) */
const NAV_YAKIN = [16.5, 15.5, 15],
  NAV_CIK = [65, 100],
  NAV_IN = [40, 80];
function navKademe(kh, k) {
  if (k == null) return kh < 50 ? 0 : kh < 90 ? 1 : 2;
  while (k < 2 && kh > NAV_CIK[k]) k++;
  while (k > 0 && kh > 5 && kh < NAV_IN[k - 1]) k--;
  return k;
}
function navYakinlik() {
  NV.kademeYeni = navKademe(navKim().v * 3.6, NV.kademe);
  return Math.max(NAV_YAKIN[NV.kademeYeni], ygYakinlik()); // dönüşe yaklaşırken kavşak (512)
}
/* gösterilen konum: güzergahın yolundayken güzergaha, başka yoldayken altındaki yola oturtulur (026) ve iki GPS arası hızla yol boyunca
   ilerletilir (kesintisiz kayma); yakında yol yoksa GPS yumuşatılır */
function navKonum(dt) {
  const k_ = navKim();
  if (k_.G) {
    let h = k_.p;
    const yas = (Date.now() - k_.t) / 1000;
    if (k_.v > 2 && yas >= 0 && yas < 12 && !yolMola()) h = Math.min(h + k_.v * yas, h + 250);
    h = Math.max(0, Math.min(h, k_.C[k_.C.length - 1]));
    /* dururken birkaç metrelik GPS oynaması haritayı kıpırdatmaz */
    if (NV.d == null || Math.abs(h - NV.d) > 400) NV.d = h;
    else if (k_.v > 1.5 || Math.abs(h - NV.d) >= 12) NV.d += (h - NV.d) * (1 - Math.exp(-dt / 0.45));
    NV.ll = syYer(k_.G, k_.C, NV.d);
    return NV.ll;
  }
  NV.d = null;
  const yt = k_.im !== bus,
    y = yt ? null : yolYeri(),
    ll = y ? y.ll : yt ? k_.ll : aracGor();
  NV.yolYon = y ? y.yon : yt ? k_.yon : null;
  if (!NV.ll || hav(NV.ll, ll) > 400) NV.ll = ll.slice();
  else if (k_.v > 1.5 || hav(NV.ll, ll) >= 10) {
    const k = 1 - Math.exp(-dt / 0.6);
    NV.ll = [NV.ll[0] + (ll[0] - NV.ll[0]) * k, NV.ll[1] + (ll[1] - NV.ll[1]) * k];
  }
  return NV.ll;
}
/* gidiş yönü: güzergah üzerindeyken güzergahın o noktadaki yönü (15 m geri – 60 m ileri), dışındayken altındaki yolun, o da yoksa son GPS
   konumlarının yönü */
function navYon() {
  try {
    const { G, C } = navKim();
    if (NV.d != null && G) {
      const a = syYer(G, C, Math.max(0, NV.d - 15)),
        b = syYer(G, C, Math.min(C[C.length - 1], NV.d + 60)),
        y = b[0] - a[0],
        x = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180);
      if (x || y) return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
    }
  } catch (_) {}
  return NV.yolYon != null ? NV.yolYon : NV.gpsYon;
}
// Dönüş merkezi P iken ekranın köşelerini de dolduracak çizim/karo alanı
function donKapsam(P) {
  const sz = map.getSize(),
    r =
      Math.ceil(
        Math.max(Math.hypot(P.x, P.y), Math.hypot(sz.x - P.x, P.y), Math.hypot(P.x, sz.y - P.y), Math.hypot(sz.x - P.x, sz.y - P.y))
      ) + 70;
  return { x0: Math.min(0, P.x - r), y0: Math.min(0, P.y - r), x1: Math.max(sz.x, P.x + r), y1: Math.max(sz.y, P.y + r) };
}
// Haritayı P noktası çevresinde döndürür (yazılar dik kalır); dönüş başlayınca ya da bitince katmanlar yenilenir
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
// Pusula düğmesini gösterir ve yönünü yazar (değişmediyse dokunmaz)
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
// Navigasyon görünümüne geçer (uzak görünümdeyse sokak yakınlığına uçar)
function navBasla() {
  NV.acik = true;
  NV.im = navKim().im;
  NV.sonLpk = null;
  NV.P = Object.assign({}, navCapa());
  NV.d = null;
  NV.ll = null;
  NV.zAday = NV.kademe = null;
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
      NV.kademe = NV.kademeYeni;
      map.flyTo(c, h, { duration: 1.2 });
    }
  } catch (_) {}
}
// Navigasyon görünümünden çıkar (araç işareti son gösterilen yerde kalır)
function navBitir() {
  NV.acik = false;
  document.body.classList.remove('navG');
  try {
    if (NV.ll && NV.im === bus) BA.cur = NV.ll.slice();
  } catch (_) {}
}
/* Navigasyon karesi: aracı ve haritayı yerine koyar. Hareket halinde saniyede ~30 kare (kayma akıcı kalır, işlemci ve GPU yarı yarıya
   rahatlar); hiçbir şey kıpırdamıyorsa birkaç kare sonra durur, yeni konum ya da dokunuşta navUyanmali() yeniden başlatır. */
function navKare() {
  NV.af = 0;
  if (NV.acik && haritaOrtulu()) return;
  const simdi = performance.now();
  if (simdi - (NV.sonKare || 0) < NV.aralik - 5) {
    navSonraki();
    return;
  }
  const dt = Math.max(0.001, Math.min(0.25, (simdi - (NV.sonKare || simdi)) / 1000));
  NV.sonKare = simdi;
  let surdur = false,
    oynadi = false,
    hizli = false;
  try {
    const kosul = navKosul(),
      kim = navKim(),
      im = kim.im;
    if (NV.acik && (!kosul || im !== NV.im)) navBitir();
    if (kosul && !NV.acik) navBasla();
    const mesgul = NV.dokun > 0 || map._animatingZoom || Date.now() < NV.gecis;
    /* GPS'ten gidiş yönü (güzergah dışındayken kullanılır) */
    if (kim.ll && kim.ll !== NV.sonFix) {
      NV.sonFix = kim.ll;
      if (!NV.sonFixLL) NV.sonFixLL = kim.ll.slice();
      else if (hav(NV.sonFixLL, kim.ll) > 15) {
        const a = NV.sonFixLL,
          b = kim.ll;
        NV.gpsYon = ((Math.atan2((b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180), b[0] - a[0]) * 180) / Math.PI + 360) % 360;
        NV.sonFixLL = kim.ll.slice();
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
        oynadi = true;
        hizli = true;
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
        if (Math.abs(adim) > 0.5) hizli = true;
        donUygula((DON.aci || 0) + adim, NV.acik && NV.P ? { x: Math.round(NV.P.x), y: Math.round(NV.P.y) } : DON.aci ? DON.p : navCapa());
        degisti = true;
        oynadi = true;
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
      if (!map.hasLayer(im)) im.addTo(map);
      const Lll = L.latLng(ll),
        lpk = map.latLngToLayerPoint(Lll);
      try {
        const ok_ = im._icon && im._icon.querySelector('.dn'),
          ya = NV.yon && DON.aci ? DON.aci : navYon();
        if (ok_ && ya != null) {
          const tr = 'rotate(' + ya.toFixed(1) + 'deg)';
          if (ok_.style.transform !== tr) ok_.style.transform = tr;
        }
      } catch (_) {}
      /* araç işareti kesirli konumla konur (yuvarlanırsa harita kayarken yarım piksel titrer) */
      try {
        const ic = im._icon,
          o = NV.sonLpk;
        if (!o || Math.abs(o.x - lpk.x) > 0.05 || Math.abs(o.y - lpk.y) > 0.05 || !ic) {
          NV.sonLpk = lpk;
          oynadi = true;
          if (ic) {
            im._latlng = Lll;
            L.DomUtil.setPosition(ic, lpk);
            im._zIndex = Math.round(lpk.y) + (im.options.zIndexOffset || 0);
            im._resetZIndex();
          } else im.setLatLng(Lll);
        }
      } catch (_) {
        im.setLatLng(Lll);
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
          oynadi = true;
        }
        /* yakınlık: yeni kademe 10 saniye sürerse, kavşağa yaklaşırken ve yola çıkışta hemen; elle yakınlaştırıldıysa 30 sn dokunulmaz */
        if (simdi > NV.zT && Date.now() - NV.zElleT > 30000) {
          const h = navYakinlik(),
            z = map.getZoom();
          if (Math.abs(h - z) >= 0.5) {
            if (NV.zAday !== h) {
              NV.zAday = h;
              NV.zAdayT = simdi;
            } else if (simdi - NV.zAdayT > (NV.kademe == null || h === ygYakinlik() ? 3000 : 10000)) {
              NV.zT = simdi + 8000;
              NV.zAday = null;
              NV.kademe = NV.kademeYeni;
              NV.gecis = Date.now() + 320;
              map.setZoomAround(L.latLng(ll), h, { animate: true });
            }
          } else {
            NV.zAday = null;
            if (NV.kademe == null) NV.kademe = NV.kademeYeni;
          }
        }
      }
    }
    if (degisti) vkEsle();
    /* yavaş kayışta (saniyede 15 pikselden az) saniyede 15 kare yeter: harita yine pikselin altında adımlarla kayar, çizim harita ve GPU
       yarı yarıya dinlenir. Dokunuş, yakınlaşma, belirgin dönme ve çapa kayması saniyede 30 kareyle çizilir. */
    let aralik = 33;
    if (NV.acik && ll && !mesgul && !hizli && Date.now() - NV.dokunT > 1500) {
      const mpp = (40075016.686 * Math.cos((ll[0] * Math.PI) / 180)) / 2 ** (map.getZoom() + 8);
      if (kim.v / mpp < 15) aralik = 66;
    }
    NV.aralik = aralik;
    /* kıpırdayan bir şey yoksa (araç duruyor, harita yerinde) döngü birkaç kare sonra uyur */
    if (NV.acik) {
      if (oynadi || mesgul || kim.v > 1.5 || NV.zAday != null) NV.sakin = 0;
      else NV.sakin++;
      if (NV.sakin > 3) surdur = false;
    }
    /* karo ve çizim katmanları saniyede bir (ya da 140 px kayınca, ya da döngü uyurken) güncellenir */
    if (NV.kay > 0 && !mesgul && (simdi - NV.sonME > 1200 || NV.kay > 140 || !surdur)) {
      NV.sonME = simdi;
      NV.kay = 0;
      map.fire('moveend');
    }
    navPusula();
  } catch (_) {}
  if (surdur) navSonraki();
}
/* bir sonraki kareyi ~33 ms (yavaş kayışta ~66 ms) sonraya kurar: araya boş kare girmez, ana iş parçacığı ve GPU dinlenir */
function navSonraki() {
  const bekle = NV.aralik - (performance.now() - NV.sonKare);
  if (bekle > 6) {
    NV.af = -1;
    setTimeout(() => {
      NV.af = requestAnimationFrame(navKare);
    }, bekle - 4);
  } else NV.af = requestAnimationFrame(navKare);
}
/* Uyuyan navigasyon döngüsü yeniden başlamalı mı: kip değişimi, yeni konum, hareket, dokunuş, çapa ya da yön farkı */
function navUyanmali() {
  if (haritaOrtulu()) return false;
  const k = navKosul(),
    kim = navKim();
  if (k !== NV.acik) return true;
  if (!NV.acik) return !!DON.aci && !(NV.dondur && !follow);
  if (kim.v > 1.5 || NV.dokun > 0 || Date.now() - NV.dokunT < 1500 || kim.ll !== NV.sonFix || kim.im !== NV.im) return true;
  const hc = navCapa();
  if (!NV.P || Math.abs(hc.x - NV.P.x) > 0.5 || Math.abs(hc.y - NV.P.y) > 0.5) return true;
  if (NV.yon) {
    const y = navYon();
    if (y != null && Math.abs(aciFark(DON.aci || 0, y)) > 0.05) return true;
  }
  if (NV.zAday != null) return true;
  if (performance.now() > NV.zT && Date.now() - NV.zElleT > 30000 && Math.abs(navYakinlik() - map.getZoom()) >= 0.5) return true;
  return NV.d != null && !!kim.G && (kim.im !== bus || !offRoute) && Math.abs(kim.p - NV.d) > 12;
}
/* Giderken çizim harita en çok 2 kat çözünürlükle çizilir (iPhone'da 3 yerine: GPU'nun boyadığı nokta yarıdan aza iner, kayan haritada
   fark görülmez); durunca tam çözünürlüğe döner. Geçişte 4 sn beklenir: dur-kalkta gidip gelmez. */
function vkCozunurluk() {
  const m = VK.m,
    tam = Math.min(window.devicePixelRatio || 1, 3);
  if (!m || !m.setPixelRatio || tam <= 2) return;
  const r = NV.acik && navKim().v > 3 ? 2 : tam;
  if (m._hisarPr == null) m._hisarPr = tam;
  if (m._hisarPr === r) {
    NV.prT = 0;
    return;
  }
  if (!NV.prT) NV.prT = Date.now();
  else if (Date.now() - NV.prT > 4000) {
    NV.prT = 0;
    m._hisarPr = r;
    m.setPixelRatio(r);
  }
}
/* döngüyü hemen uyandırır (dokunuş, pusula, takibe dönüş) */
function navUyandir() {
  NV.sakin = 0;
  NV.aralik = 33;
  if (!NV.af) NV.af = requestAnimationFrame(navKare);
}
setInterval(() => {
  try {
    vkCozunurluk();
    konumDugmeYaz();
    izleTakip(); // izlenen araç hep görünür (280)
    if (watchId == null && !YT.nav && !NV.acik && !DON.aci) return; // yolda değilken yapacak iş yok
    if (!NV.af && navUyanmali()) navUyandir();
    /* yanlışlıkla kaydırılan harita: araç hareket halindeyse ve 25 sn dokunulmadıysa takibe kendiliğinden döner
       (bir pencere ya da yol tarifinin seçenekleri açıkken dönmez: kullanıcı haritada seçenek inceliyordur) */
    if (follow) NV.kapT = 0;
    else if (!NV.kapT) NV.kapT = Date.now();
    if (
      !follow &&
      NV.dondur &&
      (watchId != null ? !CS.izle : YT.nav) &&
      navKim().v > 2.8 &&
      Date.now() - NV.kapT > 25000 &&
      Date.now() - NV.dokunT > 25000 &&
      !document.querySelector('.ov.open') &&
      (YT.nav || !YT.acik)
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
    if (NV.acik || DON.aci) navUyandir();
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
        toast(NV.yon ? 'Gidiş yönü yukarı' : 'Kuzey yukarı');
      } else {
        NV.dondur = false;
        toast('Kuzey yukarı');
      }
      navUyandir();
    } catch (_) {}
  };
})();
/* v219: güzergah Google Haritalar'daki gibi tek, kalın ve düz çizgi: koyu kenarlı; kalan yol mavi, geçilen yol yeşil (v259; renkler tasarım
   değişkenlerinden: --yol, --yol-kenar, --yol-gec; çizgiler tuvale çizildiği için CSS sınıfı alamaz) */
const lyGolge = L.polyline([], { color: '#000', weight: 9, opacity: 0.16, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(
  map
);
const lyCase = L.polyline([], {
  color: hrtRenk('--yol-kenar', '#0d2c5e'),
  weight: 8,
  opacity: 0.95,
  lineJoin: 'round',
  lineCap: 'round',
  interactive: false
}).addTo(map);
/* Geçilen yolun ve ucunun kenarı; renkli çizgilerin altında durur, çizgide beyaz boğum olmaz. Kalan yoldan incedir: şehir içinde gidip
   gelinen sokaklarda kalın çizgiler birbirine giriyordu */
const lyPasG = L.polyline([], { ...lyCase.options, weight: 6, opacity: 0.55 }).addTo(map);
const lyUcC = L.polyline([], { ...lyPasG.options }).addTo(map);
const lyRem = L.polyline([], {
  color: hrtRenk('--yol', '#3a86ff'),
  weight: 5,
  opacity: 1,
  lineJoin: 'round',
  lineCap: 'round',
  interactive: false
}).addTo(map);
const lyPas = L.polyline([], {
  color: hrtRenk('--yol-gec', '#46b580'),
  weight: 4,
  opacity: 1,
  lineJoin: 'round',
  lineCap: 'round',
  interactive: false
}).addTo(map);
// geçilen yolun ucu: çizgilerin son çiziminden aracın şimdiki yerine kadar (390 render; birkaç nokta, her konumda yenilenir)
const lyUc = L.polyline([], { ...lyPas.options }).addTo(map);
/* Konvoy aracı: tasarım sisteminin araç işareti (büyük, dolu). .dn = dönen ok (çekirdeğin render'ı ve navigasyon döngüsü yönü buna yazar;
   daire ve gölgesi dönmez); uzaktan izlerken mavi. sol: eski imza için durur (araç artık yandan çizilmiyor). */
// u: aracın üstten görünüşü (620 aracUst; tip bilinmiyorsa '' → ok)
const busHtml = (sol, izle, u) =>
  '<div class="arac-isaret hrt-arac' +
  (izle ? ' hrt-izle' : '') +
  (u ? ' ustten' : '') +
  '"><i>' +
  (u ? '' : ik('yon', 'dn')) +
  '</i>' +
  (u ? aracUstSvg(u, 'dn') : '') +
  '</div>';
const busIcon = L.divIcon({ className: '', html: busHtml(false, false), iconSize: [0, 0] });
let busYon = '';
const bus = L.marker([0, 0], { icon: busIcon, zIndexOffset: 1000, donYok: true, keyboard: false });
let pins = [];
