/* ---- Vektör harita motoru ---- */
const VKS = 1; /* stil dosyalarının sürümü: gunduz.json / gece.json değişince artırılır */
const VK = {
  m: null,
  p: null,
  stil: '',
  istek: '',
  acik: false,
  hazir: false,
  hata: 0,
  tamam: 0,
  yok: false,
  dst: null,
  anim: 0,
  kayip: 0
};
const DON = {
  aci: 0,
  p: { x: 0, y: 0 },
  kap: null
}; /* harita dönüklüğü (navigasyon görünümü): açı (derece, saat yönü pusula), dönme merkezi (ekran px) */
function donVek(x, y) {
  if (!DON.aci) return [x, y];
  const a = (-DON.aci * Math.PI) / 180,
    c = Math.cos(a),
    n = Math.sin(a);
  return [x * c - y * n, x * n + y * c];
} /* kapsayıcı yön → ekran yön */
function donTersVek(x, y) {
  if (!DON.aci) return [x, y];
  const a = (DON.aci * Math.PI) / 180,
    c = Math.cos(a),
    n = Math.sin(a);
  return [x * c - y * n, x * n + y * c];
} /* ekran yön → kapsayıcı yön */
function vkVarMi() {
  if (VK.yok) return false;
  if (VK.dst != null) return VK.dst;
  let ok = false;
  try {
    const c = document.createElement('canvas'),
      g = c.getContext('webgl2') || c.getContext('webgl');
    ok = !!g;
    try {
      const e = g && g.getExtension('WEBGL_lose_context');
      if (e) e.loseContext();
    } catch (_) {}
  } catch (_) {}
  VK.dst = ok;
  return ok;
}
function vkYukle() {
  if (VK.p) return VK.p;
  VK.p = new Promise((coz, red) => {
    if (window.maplibregl) return coz();
    const el = document.createElement('script');
    el.src = 'harita/maplibre-gl.js?v=573';
    el.async = true;
    el.onload = () => (window.maplibregl ? coz() : red(new Error('ml')));
    el.onerror = () => red(new Error('ml'));
    document.head.appendChild(el);
    setTimeout(() => red(new Error('ml-sure')), 25000);
  });
  VK.p.catch(() => {
    VK.p = null;
  });
  return VK.p;
}
const vkStilU = ad => 'harita/' + ad + '.json?v=' + VKS;
function vkAc(ad) {
  VK.istek = ad;
  VK.acik = true;
  $('mapw').classList.add('vk');
  /* bekçi: 12 saniyede tek karo bile gelmediyse (kaynak yanıt vermiyor) karo haritasına dönülür */
  clearTimeout(VK.bek);
  VK.bek = setTimeout(() => {
    try {
      if (VK.acik && !VK.tamam && !(VK.m && VK.m.loaded())) {
        VK.bozuk = true;
        vkVazgec(false, true);
      }
    } catch (_) {}
  }, 12000);
  vkYukle()
    .then(() => {
      if (VK.istek !== ad || !VK.acik) return;
      if (VK.m && VK.bozuk) {
        try {
          VK.m.remove();
        } catch (_) {}
        VK.m = null;
        try {
          $('gl').innerHTML = '';
        } catch (_) {}
      }
      VK.bozuk = false;
      if (!VK.m) vkOlustur(ad);
      else {
        if (VK.stil !== ad) {
          VK.stil = ad;
          VK.hata = 0;
          VK.tamam = 0;
          VK.m.setStyle(vkStilU(ad), { diff: true });
          VK.adK = '';
          VK.adD = 0;
          VK.adT = setTimeout(vkAdlar, 80);
        }
        try {
          VK.m.resize();
        } catch (_) {}
      }
      vkEsle();
    })
    .catch(() => vkVazgec(false));
}
/* Kontrol noktalarının adları (Cizre, Nusaybin…) zaten işaretin yanında yazıyor: haritanın aynı addaki yerleşim yazısı gizlenir, üst üste iki ad çıkmaz */
const VK_YER = ['label_city', 'label_city_capital', 'label_town', 'label_village', 'label_other'];
function vkAdlar() {
  const m = VK.m;
  if (!m) return;
  clearTimeout(VK.adT);
  /* stil yüklenmesi sürüyorsa biraz sonra yeniden denenir (en çok 10 sn) */
  if (!m.isStyleLoaded()) {
    VK.adD = (VK.adD || 0) + 1;
    if (VK.adD < 40) VK.adT = setTimeout(vkAdlar, 250);
    return;
  }
  VK.adD = 0;
  try {
    const A = [];
    try {
      ORD.forEach((pi, k) => {
        const a = String(ad(k) || '').trim();
        if (a && !A.includes(a)) A.push(a);
      });
    } catch (_) {}
    const anah = VK.stil + '|' + A.join('|');
    if (anah === VK.adK) return;
    VK.adK = anah;
    if (!VK.suz) {
      VK.suz = {};
      VK_YER.forEach(id => {
        try {
          if (m.getLayer(id)) VK.suz[id] = m.getFilter(id) || true;
        } catch (_) {}
      });
    }
    VK_YER.forEach(id => {
      const f = VK.suz[id];
      if (!f) return;
      const yok = ['!', ['in', ['coalesce', ['get', 'name:tr'], ['get', 'name:latin'], ['get', 'name']], ['literal', A]]];
      try {
        m.setFilter(id, A.length ? (f === true ? yok : ['all', f, yok]) : f === true ? null : f);
      } catch (_) {}
    });
  } catch (_) {}
}
function vkKapat() {
  VK.istek = '';
  VK.acik = false;
  clearTimeout(VK.bek);
  try {
    $('mapw').classList.remove('vk');
  } catch (_) {}
}
/* vektör harita kullanılamıyor: karo haritasına dön (kalici: bu cihazda WebGL yok / bağlam açılmıyor) */
function vkVazgec(kalici, iz, baglanti) {
  try {
    if (kalici) VK.yok = true;
    clearTimeout(VK.bek);
    if (baglanti) HRT.netYokT = Date.now();
    /* bağlantı varken açılamadıysa (kaynak engelli/kapalı) 20 dakika boyunca her açılışta yeniden denenip bekletilmez */
    if (iz && navigator.onLine !== false)
      try {
        store.set('it_vkSorun', Date.now());
      } catch (_) {}
    const S = STIL[HRT.anah];
    if (S && S.vk && S.yedek) {
      HRT.yedek[HRT.ad] = S.yedek;
      stilKur(HRT.ad);
    }
  } catch (_) {}
}
/* karo haritasına dönme koşulu: çevrimdışıyken 2 karo hatası, hiç karo gelmeden 4 hata, ya da art arda 3 hata (çekim kesildi) */
function vkYedekBak() {
  try {
    const cd = navigator.onLine === false;
    if ((cd && VK.hata >= 2) || (VK.hata >= 4 && VK.tamam < 2) || VK.hataS >= 3) vkVazgec(false, VK.tamam < 2, cd || VK.tamam >= 2);
  } catch (_) {}
}
/* karolar 10 saniyedir bekliyorsa (çekim çok zayıf) karo haritasına dönülür: çevrimdışı indirilen harita hemen görünür */
setInterval(() => {
  try {
    const m = VK.m;
    if (!m || !VK.acik || document.hidden || !VK.hazir) {
      VK.bekT = 0;
      return;
    }
    if (!m.areTilesLoaded()) {
      if (!VK.bekT) VK.bekT = Date.now();
      else if (Date.now() - VK.bekT > 10000) {
        VK.bekT = 0;
        vkVazgec(false, false, true);
      }
    } else {
      VK.bekT = 0;
      if (VK.yokA && Date.now() - (VK.acT || 0) > 120000) VK.yokA = 0;
    }
  } catch (_) {}
}, 2000);
/* karo haritasına düşüldüyse vektör kaynağı aralıklı yoklanır (1, 2, 4 … en çok 10 dakikada bir); yanıt verince vektör haritaya dönülür */
function vkYokla(yeniden) {
  if (VK.yokT && !yeniden) return;
  clearTimeout(VK.yokT);
  const bek = (VK.yokA = yeniden ? Math.min(600000, (VK.yokA || 30000) * 2) : VK.yokA || 60000);
  VK.yokT = setTimeout(async () => {
    VK.yokT = 0;
    try {
      const S = STIL[HRT.ad];
      if (!S || !S.vk || VK.acik) return;
      if (navigator.onLine === false || document.hidden) {
        VK.yokA = Math.max(30000, VK.yokA / 2);
        vkYokla(true);
        return;
      }
      const ac = new AbortController(),
        t = setTimeout(() => ac.abort(), 5000);
      const r = await fetch('https://tiles.openfreemap.org/planet?yokla=' + Date.now(), { signal: ac.signal, cache: 'no-store' });
      clearTimeout(t);
      const j = r.ok ? await r.json() : null;
      if (j && Array.isArray(j.tiles) && j.tiles.length) {
        try {
          store.set('it_vkSorun', 0);
        } catch (_) {}
        HRT.yedek = {};
        stilKur(HRT.ad);
      } else vkYokla(true);
    } catch (_) {
      vkYokla(true);
    }
  }, bek);
}
function vkOlustur(ad) {
  let m = null;
  const c = map.getCenter();
  try {
    m = new maplibregl.Map({
      container: 'gl',
      style: vkStilU(ad),
      center: [c.lng, c.lat],
      zoom: Math.max(0, map.getZoom() - 1),
      bearing: DON.aci || 0,
      interactive: false,
      attributionControl: false,
      fadeDuration: 150,
      trackResize: false,
      refreshExpiredTiles: false,
      validateStyle: false,
      maxZoom: 22,
      pixelRatio: Math.min(window.devicePixelRatio || 1, 3)
    });
  } catch (e) {
    vkVazgec(true);
    return;
  }
  VK.m = m;
  VK.stil = ad;
  VK.hata = 0;
  VK.tamam = 0;
  VK.hazir = false;
  VK.suz = null;
  VK.adK = '';
  m.on('error', e => {
    try {
      const u = String((e && e.error && e.error.url) || '');
      if (e && e.tile) {
        VK.hata++;
        VK.hataS = (VK.hataS || 0) + 1;
        vkYedekBak();
        return;
      }
      if (/\/planet(\?|$)/.test(u) || /harita\/[a-z]+\.json/.test(u) || (e && e.sourceId && !VK.tamam)) {
        VK.bozuk = true;
        vkVazgec(false, true);
        return;
      } /* stil ya da karo adresi alınamadı: harita hiç çizilemez */
      if (/\/fonts\//.test(u)) {
        VK.hata++;
        vkYedekBak();
      }
    } catch (_) {}
  });
  m.on('data', e => {
    try {
      if (e.dataType === 'source' && e.tile) {
        VK.tamam++;
        VK.hataS = 0;
      }
    } catch (_) {}
  });
  m.on('dataloading', e => {
    try {
      if (e.dataType === 'source' && e.tile && !window.__kY) window.__kY = Date.now();
    } catch (_) {}
  });
  m.on('idle', () => {
    window.__kY = 0;
    VK.hazir = true;
  });
  m.once('load', () => {
    VK.hazir = true;
    vkEsle();
    VK.adK = '';
    vkAdlar();
  });
  m.on('webglcontextlost', () => {
    VK.kayip = Date.now();
    setTimeout(() => {
      try {
        if (VK.kayip && VK.m === m && Date.now() - VK.kayip > 3500) vkYeniden();
      } catch (_) {}
    }, 4000);
  });
  m.on('webglcontextrestored', () => {
    VK.kayip = 0;
    vkEsle();
  });
}
function vkYeniden() {
  try {
    if (VK.m) VK.m.remove();
  } catch (_) {}
  VK.m = null;
  VK.kayip = 0;
  try {
    $('gl').innerHTML = '';
  } catch (_) {}
  if (VK.acik) vkAc(VK.istek || VK.stil);
}
/* GL haritasını Leaflet görünümüne eşle: aynı karede çizilir (işaretlerle harita arasında kayma olmaz) */
function vkEsle() {
  const m = VK.m;
  if (!m || !VK.acik) return;
  try {
    if (VK.anim) {
      if (map._animatingZoom) return;
      VK.anim = 0;
      const el = m.getCanvas();
      el.style.transition = 'none';
      el.style.transform = '';
    } else if (map._animatingZoom) return;
    let c;
    if (DON.aci) {
      const sz = map.getSize(),
        P = DON.p,
        v = donTersVek(sz.x / 2 - P.x, sz.y / 2 - P.y);
      c = map.containerPointToLatLng([P.x + v[0], P.y + v[1]]);
    } else c = map.getCenter();
    m.jumpTo({ center: [c.lng, c.lat], zoom: map.getZoom() - 1, bearing: DON.aci || 0 });
    m.redraw();
  } catch (_) {}
}
/* Leaflet'in yakınlaştırma animasyonu (250 ms): GL tuvali aynı dönüşümle birlikte yürür, bitince yeni yakınlıkta çizilir */
function vkZoomAnim(e) {
  const m = VK.m;
  if (!m || !VK.acik) return;
  try {
    const s = map.getZoomScale(e.zoom),
      sz = map.getSize(),
      t = map.project(map.getCenter(), e.zoom).subtract(map.project(e.center, e.zoom));
    const bx = ((1 - s) * sz.x) / 2 + t.x,
      by = ((1 - s) * sz.y) / 2 + t.y;
    let Tx = bx,
      Ty = by;
    if (DON.aci) {
      const P = DON.p,
        r = donVek((s - 1) * P.x + bx, (s - 1) * P.y + by);
      Tx = (1 - s) * P.x + r[0];
      Ty = (1 - s) * P.y + r[1];
    }
    const el = m.getCanvas();
    VK.anim = 1;
    el.style.transition = 'transform .25s cubic-bezier(0,0,.25,1)';
    el.style.transform = 'translate3d(' + Tx.toFixed(2) + 'px,' + Ty.toFixed(2) + 'px,0) scale(' + s + ')';
  } catch (_) {}
}
map.on('zoomanim', vkZoomAnim);
map.on('move zoom viewreset zoomend', vkEsle);
map.on('resize', () => {
  try {
    if (VK.m && VK.acik) {
      VK.m.resize();
      vkEsle();
    }
  } catch (_) {}
});
/* uygulama öne gelince: WebGL bağlamı kaybolduysa harita yeniden kurulur */
document.addEventListener('visibilitychange', () => {
  try {
    if (document.hidden || !VK.m) return;
    let kayip = false;
    try {
      kayip = VK.m.painter.context.gl.isContextLost();
    } catch (_) {}
    if (kayip) vkYeniden();
    else if (VK.acik) {
      VK.m.resize();
      vkEsle();
    }
  } catch (_) {}
});
function vkSorunlu() {
  try {
    return Date.now() - (store.get('it_vkSorun') || 0) < 20 * 60000;
  } catch (_) {
    return false;
  }
}
function stilEtkin(ad) {
  let k = HRT.yedek[ad] || ad;
  if (STIL[k] && STIL[k].vk && (!vkVarMi() || vkSorunlu())) k = STIL[k].yedek;
  return STIL[k] ? k : 'uydu';
}
function stilKur(ad) {
  const anah = stilEtkin(ad),
    S = STIL[anah];
  altKat.forEach(l => {
    try {
      map.removeLayer(l);
    } catch (_) {}
  });
  altKat = [];
  HRT.ad = ad;
  HRT.anah = anah;
  HRT.hata = 0;
  HRT.tamam = 0;
  try {
    const ac = map.attributionControl;
    if (ac) {
      if (HRT.atf) ac.removeAttribution(HRT.atf);
      HRT.atf = S.vk ? S.atf : '';
      if (HRT.atf) ac.addAttribution(HRT.atf);
    }
  } catch (_) {}
  try {
    $('mapw').style.setProperty('--gz', S.zemin);
  } catch (_) {}
  if (S.vk) {
    const k = map.getContainer();
    k.classList.toggle('koyu', !!S.koyu);
    k.style.setProperty('--hz', 'transparent');
    ALTG = ad;
    clearTimeout(VK.yokT);
    VK.yokT = 0;
    VK.acT = Date.now();
    vkAc(S.vk);
    return;
  }
  vkKapat();
  try {
    if (STIL[ad] && STIL[ad].vk) {
      if (vkVarMi()) vkYokla();
      if (anah === STIL[ad].yedek) netDene(ad);
    } else {
      clearTimeout(VK.yokT);
      VK.yokT = 0;
    }
  } catch (_) {}
  const ort = { updateWhenIdle: false, updateWhenZooming: false, keepBuffer: 2, maxZoom: 19 };
  try {
    altKat.push(
      L.tileLayer(
        S.K[0],
        Object.assign({}, ort, { tileSize: 1024, zoomOffset: -2, minZoom: 2, keepBuffer: 1, zIndex: 1, className: 'krOn' })
      ).addTo(map)
    );
  } catch (_) {}
  S.K.forEach((u, i) => {
    const o = Object.assign({}, ort, { maxNativeZoom: S.maxN, zIndex: i ? 4 + i : 2, attribution: i ? '' : S.atf }),
      l = L.tileLayer(u, o);
    if (i === 0)
      l.on('loading', () => {
        window.__kY = Date.now();
      }).on('load', () => {
        window.__kY = 0;
      });
    l.on('tileerror', () => {
      HRT.hata++;
      stilYedek();
    }).on('tileload', () => {
      HRT.tamam++;
    });
    altKat.push(l.addTo(map));
    /* keskin görüntü asıl görüntünün üstüne biner: gelmezse (çekim yok, çevrimdışı) alttaki normal görüntü görünmeye devam eder */
    if (i === 0 && S.keskin && RETINA && !HRT.keskinYok) {
      const k = L.tileLayer(
        u,
        Object.assign({}, ort, { minZoom: 13, maxZoom: S.maxN - 1, tileSize: 128, zoomOffset: 1, zIndex: 3, keskin: 1 })
      );
      k.on('loading', () => {
        k._yukT = Date.now();
      }).on('load', () => {
        keskinOlc(Date.now() - (k._yukT || Date.now()));
      });
      altKat.push(k.addTo(map));
    }
  });
  const k = map.getContainer();
  k.classList.toggle('koyu', !!S.koyu);
  k.style.setProperty('--hz', S.zemin);
  ALTG = ad;
}
/* kaynak hiç açılmıyorsa (4 hata, 2'den az başarı) sıradaki kaynağa geçilir; internet geri gelince asıl kaynak yeniden denenir */
function stilYedek() {
  try {
    const S = STIL[HRT.anah];
    if (!S || !S.yedek || !STIL[S.yedek] || HRT.hata < 4 || HRT.tamam >= 2) return;
    if (STIL[HRT.ad] && STIL[HRT.ad].net === HRT.anah) HRT.netYokT = Date.now();
    HRT.yedek[HRT.ad] = S.yedek;
    stilKur(HRT.ad);
  } catch (_) {}
}
/* çizim harita yerine karo haritası gösteriliyorsa ve internet varsa: bulanık yedek yerine CARTO'nun net haritasına geçilir.
   Önce tek karoyla yoklanır (3,5 sn); CARTO sonradan açılmazsa 10 dakika yeniden denenmez. */
function netDene(ad) {
  try {
    const S = STIL[ad];
    if (!CARTO_ANAHTAR || !S || !S.net || !STIL[S.net] || navigator.onLine === false || Date.now() - (HRT.netYokT || 0) < 600000) return;
    const n = ++HRT.netNo;
    const ac = new AbortController(),
      t = setTimeout(() => ac.abort(), 3500);
    fetch(STIL[S.net].K[0].replace('{z}', '5').replace('{x}', '19').replace('{y}', '12'), {
      signal: ac.signal,
      mode: 'cors',
      cache: 'no-store'
    })
      .then(r => {
        clearTimeout(t);
        if (r.ok && n === HRT.netNo && HRT.ad === ad && HRT.anah === S.yedek && !VK.acik) {
          HRT.yedek[ad] = S.net;
          stilKur(ad);
        }
      })
      .catch(() => {
        clearTimeout(t);
      });
  } catch (_) {}
}
addEventListener('online', () => {
  try {
    try {
      store.set('it_vkSorun', 0);
    } catch (_) {}
    VK.yokA = 0;
    HRT.netYokT = 0;
    if (Object.keys(HRT.yedek).length || (STIL[HRT.ad] && STIL[HRT.ad].vk && !VK.acik)) {
      HRT.yedek = {};
      stilKur(HRT.ad);
    }
  } catch (_) {}
});
/* keskin uydu bir ekranı iki kez üst üste 6 saniyeden uzun sürede dolduruyorsa bağlantı yavaştır: bu oturumda normal görüntüye dönülür */
function keskinOlc(ms) {
  try {
    if (ms > 6000) {
      if (++HRT.yavas >= 2 && !HRT.keskinYok) {
        HRT.keskinYok = true;
        try {
          sessionStorage.setItem('it_keskinYok', '1');
        } catch (_) {}
        if (HRT.ad) stilKur(HRT.ad);
      }
    } else if (ms < 3000) HRT.yavas = 0;
  } catch (_) {}
}
/* gündüz için seçili harita: kullanıcının elle seçtiği son gündüz haritası (uydu ya da yol haritası) */
function gunduzStil() {
  const g = store.get('it_gunduz');
  return g === 'harita' || g === 'uydu' ? g : 'uydu';
}
function altlikSec(a) {
  const oto = a === 'oto';
  if (oto) a = gunGeceMi() ? 'gece' : gunduzStil();
  if (!STIL[a]) a = 'uydu';
  stilKur(a);
  document.querySelectorAll('#altlik button[data-a]').forEach(b => b.classList.toggle('on', b.dataset.a === (oto ? 'oto' : a)));
  store.set('it_altlik', oto ? 'oto' : a);
}
function gunGeceMi() {
  try {
    let ll = null;
    try {
      ll = lastFix || (R.length ? pointAt(prog) : null);
    } catch (_) {}
    if (!ll) {
      const c = map.getCenter();
      ll = [c.lat, c.lng];
    }
    return gunesAcisi(ll[0], ll[1], Date.now()) < -3;
  } catch (_) {
    return false;
  }
}
setInterval(() => {
  try {
    if (store.get('it_altlik') === 'oto') {
      const h = gunGeceMi() ? 'gece' : gunduzStil();
      if (h !== ALTG) {
        altlikSec('oto');
        toast(h === 'gece' ? '🌙 Gün battı · gece haritası' : '🌄 Gün doğdu · gündüz haritası');
      }
    }
  } catch (_) {}
}, 60000);
document.querySelectorAll('#altlik button[data-a]').forEach(
  b =>
    (b.onclick = () => {
      store.set('it_altlikElle', Date.now());
      if (b.dataset.a === 'harita' || b.dataset.a === 'uydu') store.set('it_gunduz', b.dataset.a);
      altlikSec(b.dataset.a);
    })
);
/* v221: harita yeniden uydu görüntüsüyle açılır ve kendiliğinden değişmez. v220 herkesin haritasını "oto"ya almıştı (gündüz çizim harita, gün batınca koyu gece haritası);
   daha eski sürümler de gece olunca "gece"yi kalıcı seçim gibi yazıyordu. İkisi de bir kez uyduya geri alınır; bundan sonra harita yalnız katman düğmesiyle değişir.
   Elle seçilen yol haritası (Harita) olduğu gibi kalır. */
try {
  if (!store.get('it_vkGeri')) {
    store.set('it_vkGeri', 1);
    store.set('it_vkGoc', 1);
    const a = store.get('it_altlik');
    if (a === 'oto' || a === 'gece') store.set('it_altlik', 'uydu');
  }
} catch (_) {}
altlikSec(store.get('it_altlik') || 'uydu');
map.on('zoomend', () => map.getContainer().classList.toggle('uzak', map.getZoom() < 9));
/* Üst üste binen kontrol noktası yazıları ayıklanır (Google Haritalar'daki gibi): önce bulunulan, sıradaki, çıkış ve varış noktası yerleşir;
   sığmayan yazı noktanın soluna alınır, orada da sığmıyorsa gizlenir (noktası haritada kalır, yakınlaştırınca yazısı geri gelir). */
let etT = 0;
function etiketAyikla() {
  try {
    cancelAnimationFrame(etT);
  } catch (_) {}
  etT = requestAnimationFrame(() => {
    try {
      const K = [];
      (typeof pins !== 'undefined' ? pins : []).forEach((m, k) => {
        const el = m && m._icon && m._icon.querySelector('.mk');
        if (!el) return;
        el.classList.remove('gizE', 'solE', 'ustE', 'altE', 'ustS', 'altS');
        const sp = el.querySelector('span');
        if (!sp) return;
        K.push({
          k,
          el,
          sp,
          on: el.classList.contains('bur')
            ? 0
            : el.classList.contains('nx')
              ? 1
              : k === 0 || k === pins.length - 1
                ? 2
                : el.classList.contains('imp')
                  ? 3
                  : 4
        });
      });
      if (K.length < 2) return;
      K.forEach(o => {
        const r = o.sp.getBoundingClientRect(),
          i = o.el.getBoundingClientRect();
        o.x = i.left;
        o.y = i.top;
        o.w = r.width;
        o.h = r.height;
        o.dx = r.left - i.left;
        o.dy = r.top - i.top;
        const n = o.el.querySelector('i'),
          q = n ? n.getBoundingClientRect() : null;
        o.n = q && q.width ? { l: q.left, r: q.right, t: q.top, b: q.bottom } : { l: o.x - 7, r: o.x + 7, t: o.y - 7, b: o.y + 7 };
      });
      /* engeller: ekrandaki düğme ve göstergeler, araç simgesi, öbür noktaların işaretleri */
      const yer = [],
        engel = e => {
          if (!e) return;
          const r = e.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none')
            yer.push({ l: r.left, r: r.right, t: r.top, b: r.bottom });
        };
      ['navFab', 'navHiz', 'navEta', 'gpsSerit', 'hat', 'fAsist'].forEach(id => engel($(id)));
      document.querySelectorAll('.leaflet-marker-pane .bmk .bv,.leaflet-marker-pane .bmk .ok').forEach(engel);
      const W = innerWidth,
        carp = (a, ben) =>
          yer.some(b => a.l < b.r + 4 && a.r > b.l - 4 && a.t < b.b + 1 && a.b > b.t - 1) ||
          K.some(o => o !== ben && a.l < o.n.r + 1 && a.r > o.n.l - 1 && a.t < o.n.b + 1 && a.b > o.n.t - 1),
        ic = a => a.l >= 2 && a.r <= W - 2;
      K.sort((a, b) => a.on - b.on || a.k - b.k).forEach(o => {
        if (!o.w) return;
        const sag = { l: o.x + o.dx, r: o.x + o.dx + o.w, t: o.y + o.dy, b: o.y + o.dy + o.h },
          sol = { l: o.x - o.dx - o.w, r: o.x - o.dx, t: sag.t, b: sag.b },
          ust = { l: o.x - 10, r: o.x - 10 + o.w, t: o.y - 11 - o.h, b: o.y - 11 },
          alt = { l: o.x - 10, r: o.x - 10 + o.w, t: o.y + 10, b: o.y + 10 + o.h },
          ustS = { l: o.x + 10 - o.w, r: o.x + 10, t: ust.t, b: ust.b },
          altS = { l: o.x + 10 - o.w, r: o.x + 10, t: alt.t, b: alt.b };
        if (ic(sag) && !carp(sag, o)) {
          yer.push(sag);
          return;
        }
        if (ic(sol) && !carp(sol, o)) {
          o.el.classList.add('solE');
          yer.push(sol);
          return;
        }
        if (ic(ust) && !carp(ust, o)) {
          o.el.classList.add('ustE');
          yer.push(ust);
          return;
        }
        if (ic(alt) && !carp(alt, o)) {
          o.el.classList.add('altE');
          yer.push(alt);
          return;
        }
        if (ic(ustS) && !carp(ustS, o)) {
          o.el.classList.add('ustS');
          yer.push(ustS);
          return;
        }
        if (ic(altS) && !carp(altS, o)) {
          o.el.classList.add('altS');
          yer.push(altS);
          return;
        }
        if (!ic(sag) && !ic(sol) && !carp(sag, o)) {
          yer.push(sag);
          return;
        }
        o.el.classList.add('gizE');
      });
    } catch (_) {}
  });
}
map.on('zoomend moveend resize', etiketAyikla);
L.control.zoom({ position: 'topright' }).addTo(map);
try {
  map.attributionControl.setPrefix(false);
  map.attributionControl.setPosition('topleft');
} catch (_) {}
