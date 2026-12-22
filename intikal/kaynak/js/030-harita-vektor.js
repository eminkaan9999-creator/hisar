/* ---- Vektör harita motoru ---- */
const VKS = 7; /* stil dosyalarının sürümü: gunduz.json / gece.json değişince artırılır */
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
  kayip: 0,
  ara: null /* çizim harita gecikirken altta gösterilen geçici karo katmanı */,
  araT: 0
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
// Bu telefon çizim haritayı çizebiliyor mu (WebGL). Daha önce çizdiyse (it_cizim) denenmez: deneme bağlamı açılışı yavaşlatır; artık
// çizemiyorsa haritayı açma hatası onu geri alır (vkVazgec)
function vkVarMi() {
  if (VK.yok) return false;
  if (VK.dst != null) return VK.dst;
  if (store.get('it_cizim') === 1) return (VK.dst = true);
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
// Çizim harita kitaplığını (MapLibre) yalnız gerektiğinde, bir kez yükler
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
/* güvenli modda stil dosyalarının kendi sitemizi gösteren kopyaları (harita/*_g.json; sürümleri sw.js'teki önbellek listesiyle aynı) */
const vkStilU = ad => {
  const d = ad === 'uydu' ? 'gece' : ad; // uydunun yolları ve yazıları gece stilinden türetilir (022)
  return GUV ? 'harita/' + d + '_g.json?v=7' : 'harita/' + d + '.json?v=' + VKS;
};
// Haritaya stil kurar: dosya yüklenir, 022 vkStilDuzelt onu tamamlar (uydu görüntüsü, yurt dışındaki Türkçe adlar)
const vkStilKur = (m, ad, fark) => m.setStyle(vkStilU(ad), { diff: !!fark, transformStyle: (_, s) => vkStilDuzelt(s, ad) });
/* güvenli mod: stildeki sahte kök (hisar.yerel) bu uygulamanın harita-tr/ klasörüne çevrilir (001 TR_TABAN) */
/* Pakette yalnız Latin yazı aralıkları vardır. Sınırın öbür yanından Arapça, Gürcüce tek harf taşıyan parçada o aralığın yazı dosyası
   bulunamayınca MapLibre parçanın tamamını (yollarıyla) sessizce boş sayıyordu: sınır illeri ve bazı il merkezleri 10–12. kademede
   bomboş kalıyordu. Olmayan aralık boş yazı dosyasıyla yanıtlanır: o harfler yazılmaz, parça çizilir (v247) */
const TR_YAZI = /\/(0-255|256-511|7680-7935|8192-8447)\.pbf/;
const trIstek = u => {
  u = String(u);
  return { url: u.startsWith(TR_SAHTE + 'fonts/') && !TR_YAZI.test(u) ? 'data:application/x-protobuf,' : u.split(TR_SAHTE).join(TR_TABAN) };
};
/* Latin dışı harfli ad (sınırın öbür yanındaki yerleşimin Arapça, Gürcüce, Yunanca… yerel adı): yer adı olarak kullanılmaz; notun
   başlığına ve YÇN adına Arapça yazı giriyordu (v247) */
const LATIN_DISI = /[\u0370-\u1cff\u2c00-\ua7ff\uab70-\ufefe]/;
/* Güvenli modda yer adı kendi haritamızdan: çizim haritanın yüklü parçalarındaki yerleşim adlarından (OpenMapTiles "place") en
   yakını (km içinde). Adres servisine hiçbir şey gitmez; harita o bölgeyi göstermiyorsa ya da yerleşim yoksa null. */
function yerelYerAdi(ll, km) {
  try {
    const m = VK.m;
    if (!m || !ll || !VK.hazir) return null;
    let en = null;
    for (const f of m.querySourceFeatures('openmaptiles', { sourceLayer: 'place' })) {
      const p = f.properties || {},
        g = f.geometry;
      if (!p.name || !g || g.type !== 'Point' || !/^(city|town|village|suburb|quarter|neighbourhood|hamlet)$/.test(p.class || '')) continue;
      const d = hav(ll, [g.coordinates[1], g.coordinates[0]]),
        ad = String(p['name:tr'] || p.name);
      if (d < (km || 8) * 1000 && (!en || d < en.d) && !LATIN_DISI.test(ad)) en = { d, ad: ad.slice(0, 80) };
    }
    return en ? en.ad : null;
  } catch (_) {
    return null;
  }
}
// Çizim haritayı istenen stille açar (kitaplık ve stil hazır değilse önce yükler; olmazsa karo haritaya döner)
function vkAc(ad) {
  VK.istek = ad;
  VK.acik = true;
  $('mapw').classList.add('vk');
  /* 3 saniyede ilk çizim karosu gelmediyse beklerken haritanın kendi karo görüntüsü altta gösterilir: harita boş kalmaz */
  vkAraKaldir();
  VK.araT = setTimeout(vkAraKur, 3000);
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
          vkStilKur(VK.m, ad, true);
          VK.adK = '';
          VK.adD = 0;
          VK.adT = setTimeout(vkAdlar, 80);
        }
        try {
          VK.m.resize();
        } catch (_) {}
      }
      VK.son = null;
      vkEsle();
    })
    .catch(() => vkVazgec(false));
}
/* Kontrol noktalarının adları zaten işaretin yanında yazıyor: haritanın aynı addaki yerleşim yazısı gizlenir, üst üste iki ad çıkmaz */
const VK_YER = ['label_city', 'label_city_capital', 'label_town', 'label_village', 'label_other'];
// Kontrol noktası adlarıyla aynı yerleşim yazılarını çizim haritada gizler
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
// Çizim harita gecikirken haritanın karo görüntüsünü geçici olarak gösterir (çizim harita ilk kez tam çizilince kaldırılır)
function vkAraKur() {
  try {
    /* güvenli modda (001) dış karo görüntüsü istenmez: çizim harita gelene dek zemin rengi görünür */
    if (GUV || !VK.acik || VK.tamam || VK.ara) return;
    const S = STIL[HRT.anah],
      Y = S && STIL[S.yedek];
    if (!S || !S.vk || !S.K) return;
    // yazısız katmanlar: hazır yazı katmanları yakın ülkeleri İngilizce yazar
    const K =
      HRT.anah === 'uydu'
        ? S.K.slice(0, 2)
        : [ESRI + 'Canvas/World_' + (S.koyu ? 'Dark' : 'Light') + '_Gray_Base/MapServer/tile/{z}/{y}/{x}'];
    const o = { updateWhenIdle: false, updateWhenZooming: false, keepBuffer: 1, maxZoom: 19, maxNativeZoom: (Y && Y.maxN) || 18 };
    VK.ara = L.layerGroup(
      K.map((u, i) => L.tileLayer(u, Object.assign({}, o, { zIndex: 2 + i, attribution: i ? '' : (Y && Y.atf) || '' })))
    ).addTo(map);
  } catch (_) {}
}
// Geçici karo katmanını kaldırır
function vkAraKaldir() {
  clearTimeout(VK.araT);
  VK.araT = 0;
  if (!VK.ara) return;
  try {
    map.removeLayer(VK.ara);
  } catch (_) {}
  VK.ara = null;
}
// Çizim haritayı kapatır (karo haritaya geçerken)
function vkKapat() {
  VK.istek = '';
  VK.acik = false;
  clearTimeout(VK.bek);
  vkAraKaldir();
  try {
    $('mapw').classList.remove('vk');
  } catch (_) {}
}
/* vektör harita kullanılamıyor: karo haritasına dön (kalici: bu cihazda WebGL yok / bağlam açılmıyor) */
function vkVazgec(kalici, iz, baglanti) {
  if (kalici) {
    VK.yok = true;
    store.del('it_cizim');
  }
  /* güvenli modda dış (karo) haritaya geçilmez: kendi haritası 20 sn sonra yeniden kurulur (bağlantı yoksa bağlantı gelince, aşağıdaki 'online') */
  if (GUV) {
    /* uydunun karo hâli de kendi sunucumuzdan gelir: çizim harita açılamazsa ona geçilir (telefon hiç çizemiyorsa her türde: stilEtkin) */
    if (kalici || (HRT.anah === 'uydu' && !baglanti)) {
      if (!kalici) HRT.yedek.uydu = 'uyduK';
      stilKur(HRT.ad);
      return;
    }
    try {
      clearTimeout(VK.bek);
      clearTimeout(VK.guvT);
      if (!kalici)
        VK.guvT = setTimeout(() => {
          try {
            if (VK.m && VK.m.loaded()) return; // bu arada düzeldi: çizilmiş harita silinip yeniden kurulmaz
            if (VK.acik && navigator.onLine !== false) vkYeniden();
          } catch (_) {}
        }, 20000);
    } catch (_) {}
    return;
  }
  try {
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
    /* uydu görüntüsü yavaş inebilir: yalnız kendi parçalarımıza bakılır */
    if (!(VK.stil === 'uydu' ? m.isSourceLoaded('openmaptiles') : m.areTilesLoaded())) {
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
  if (GUV || (VK.yokT && !yeniden)) return;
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
// Çizim harita nesnesini kurar ve Leaflet haritasıyla eşler
function vkOlustur(ad) {
  let m = null;
  const c = map.getCenter();
  try {
    m = new maplibregl.Map({
      container: 'gl',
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
      transformRequest: trIstek,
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
      /* ayrıntı katmanı (binalar, kapı numaraları, yerler; z14) yalnız yerleşim yerlerinde vardır: eksik parça hata sayılmaz */
      /* arazi gölgesi ya da uydu görüntüsü eksikse harita yine çizilir (yollar ve yazılar kendi haritamızdan) */
      if (e && ['ayrinti', 'arazi', 'uydu', 'uydu2'].includes(e.sourceId)) return;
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
      /* yalnız harita karoları sayılır (stilin içindeki hazır şekil kaynakları – ör. Tuz Gölü tuz düzlüğü – karo gelmiş sayılmaz) */
      if (e.dataType === 'source' && e.tile && e.sourceId === 'openmaptiles') {
        if (!VK.tamam && !window.__haritaT) window.__haritaT = Date.now();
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
    if (VK.tamam && store.get('it_cizim') !== 1) store.set('it_cizim', 1);
    VK.hazir = true;
    if (VK.ara && VK.tamam) vkAraKaldir();
  });
  m.once('load', () => {
    VK.hazir = true;
    VK.son = null;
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
    VK.son = null;
    vkEsle();
  });
  vkStilKur(m, ad);
}
// Çizim haritayı (bağlam kaybı ya da boyut değişiminden sonra) yeniden kurar
function vkYeniden() {
  try {
    if (VK.m) VK.m.remove();
  } catch (_) {}
  VK.m = null;
  VK.son = null;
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
    const z = map.getZoom() - 1,
      b = DON.aci || 0,
      s = VK.son;
    /* görünüm değişmediyse (ör. aynı karede ikinci "move") GL haritası yeniden çizilmez */
    if (s && s.m === m && s.z === z && s.b === b && Math.abs(s.lat - c.lat) < 1e-9 && Math.abs(s.lng - c.lng) < 1e-9) return;
    VK.son = { m, z, b, lat: c.lat, lng: c.lng };
    /* sürüşte (navigasyon görünümü) yazılar solarak gelmez: solma her kaydırmada yeniden başlayıp çizim haritayı durmadan
       yeniden çizdiriyordu; dururken ve elle gezinirken solma kalır */
    const sol = NV.acik ? 0 : 150;
    if (m._fadeDuration !== sol) m._fadeDuration = sol;
    m.jumpTo({ center: [c.lng, c.lat], zoom: z, bearing: b });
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
      VK.son = null;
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
      VK.son = null;
      vkEsle();
    }
  } catch (_) {}
});
// Çizim harita son 20 dakikada sorun çıkardı mı (çıkardıysa karo haritası kullanılır)
function vkSorunlu() {
  try {
    return Date.now() - (store.get('it_vkSorun') || 0) < 20 * 60000;
  } catch (_) {
    return false;
  }
}
// Seçilen harita türünün o an kullanılabilecek stili (çizim harita yoksa yedeği)
function stilEtkin(ad) {
  /* güvenli modda yalnız kendi çizim haritamız var (uydu ve karo yedekleri dış firmalardan gelir) */
  /* güvenli modda karo yedekleri dış firmalardan gelir: kullanılmaz; uydu ise kendi sunucumuz aracılığıyla gelir (020) */
  /* çizim yapılamayan telefonda (WebGL yok; iPhone'un Kilitleme Modu) her tür yerine uydu karoları: harita boş kalmaz */
  if (GUV && !vkVarMi()) return 'uyduK';
  if (GUV) return ad === 'uydu' ? HRT.yedek.uydu || 'uydu' : STIL[ad] && STIL[ad].vk ? ad : 'harita';
  let k = HRT.yedek[ad] || ad;
  if (STIL[k] && STIL[k].vk && (!vkVarMi() || vkSorunlu())) k = STIL[k].yedek;
  return STIL[k] ? k : 'uyduK';
}
// Harita türünü uygular: karo katmanları ya da çizim harita, zemin rengi ve kaynak yazısı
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
    k.style.setProperty('--hz', 'transparent');
    ALTG = ad;
    clearTimeout(VK.yokT);
    VK.yokT = 0;
    VK.acT = Date.now();
    vkAc(S.vk);
    katmanYaz();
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
    const o = Object.assign({}, ort, { maxNativeZoom: S.maxN, zIndex: i ? 4 + i : 2, attribution: i ? '' : S.atf });
    if (S.yazi && i === 2) o.minZoom = 11; // uzaktan hazır yazılar İngilizce: yerine 022 yadKatman
    const l = L.tileLayer(u, o);
    if (i === 0)
      l.on('loading', () => {
        window.__kY = Date.now();
      }).on('load', () => {
        window.__kY = 0;
      });
    l.on('tileerror', () => {
      HRT.hata++;
      // katman, Leaflet hatalı karoyu işlemeyi bitirdikten sonra değişir (aynı olayın içinde kaldırılırsa _map boş kalır)
      setTimeout(stilYedek, 0);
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
  if (S.yazi) altKat.push(yadKatman().addTo(map));
  map.getContainer().style.setProperty('--hz', S.zemin);
  ALTG = ad;
  katmanYaz();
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
  if (GUV) return;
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
    /* güvenli mod: bağlantı yokken kurulamayan kendi haritası bağlantı gelince yeniden kurulur */
    if (GUV) {
      if (HRT.yedek.uydu) {
        HRT.yedek = {}; // uydu bir kez karo yedeğine düştüyse bağlantı gelince kendi yazılarımızla yeniden kurulur
        stilKur(HRT.ad);
      } else if (VK.acik && (!VK.m || !VK.tamam)) vkYeniden();
      return;
    }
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
  if (GUV) return g === 'uydu' ? 'uydu' : 'harita';
  return g === 'harita' || g === 'uydu' ? g : 'uydu';
}
/* Altlığı kurar ve seçimi yazar. Yalnız açılışta (kayıtlı seçimle), altlikSecElle'den ve "Otomatik" seçiliyken gün doğumu/batımında çağrılır. */
function altlikSec(a) {
  const oto = a === 'oto';
  if (oto) a = gunGeceMi() ? 'gece' : gunduzStil();
  if (!STIL[a]) a = 'uydu';
  stilKur(a);
  store.set('it_altlik', oto ? 'oto' : a);
  katmanYaz();
}
/* Kullanıcı eylemiyle altlık seçimi (katman seçici, katman düğmeleri, sesli komut): "harita yalnız kullanıcı eylemiyle değişir"
   kuralı bu işlevden geçer. Uydu ya da yol haritası seçilince gündüz haritası olarak da saklanır ("Otomatik" gündüz onu açar). */
function altlikSecElle(a) {
  if (a !== 'oto' && !['uydu', 'harita', 'gece'].includes(a)) return null;
  store.set('it_altlikElle', Date.now());
  if (GUV) HRT.yedek = {}; // elle seçilince uydu yeniden kendi yazılarımızla denenir
  if (a === 'harita' || a === 'uydu') store.set('it_gunduz', a);
  altlikSec(a);
  return store.get('it_altlik');
}
/* güneş ufkun 3° altındaysa gece sayılır (güzergah, son konum ya da harita ortası) */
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
/* "Otomatik" yalnız kullanıcı açıkça seçtiyse çalışır: gün batınca gece haritası, doğunca son gündüz haritası */
setInterval(() => {
  try {
    if (store.get('it_altlik') === 'oto') {
      const h = gunGeceMi() ? 'gece' : gunduzStil();
      if (h !== ALTG) {
        altlikSec('oto');
        /* gece görüşü de (otomatikse) aynı anda değişir: tek bildirim (100 ggUygula sessiz) */
        let gg = false;
        try {
          gg = ggUygula(true) === true;
        } catch (_) {}
        toast(h === 'gece' ? 'Gün battı: gece haritası' + (gg ? ' ve gece görüşü' : '') + ' açıldı' : 'Gün doğdu: gündüz haritası açıldı');
      }
    }
  } catch (_) {}
}, 60000);
/* ---- Katman seçici: dört seçenek açık adlarıyla, seçili olan belli ---- */
const KATMAN = [
  { a: 'uydu', ad: 'Uydu', alt: 'Uydu görüntüsü', ik: 'uydu' },
  { a: 'harita', ad: 'Yol haritası', alt: 'Çizim harita: yollar ve yazılar net', ik: 'harita' },
  { a: 'gece', ad: 'Gece', alt: 'Koyu harita: karanlıkta göz almaz', ik: 'ay' },
  { a: 'oto', ad: 'Otomatik', alt: 'Gündüz son seçtiğiniz gündüz haritası, gece koyu harita', ik: 'gun-batimi' }
];
/* Seçim durumunu katman düğmelerine ve (açıksa) katman penceresine yazar */
function katmanYaz() {
  let sec = store.get('it_altlik') || (GUV ? 'harita' : 'uydu');
  document.querySelectorAll('#altlik button[data-a]').forEach(b => {
    sinifYaz(b, 'on', b.dataset.a === sec);
    b.setAttribute('aria-pressed', b.dataset.a === sec ? 'true' : 'false');
  });
  const ov = KATMAN_OV;
  if (!ov) return;
  ov.querySelectorAll('.satir[data-a]').forEach(b => {
    sinifYaz(b, 'secili', b.dataset.a === sec);
    b.setAttribute('aria-checked', b.dataset.a === sec ? 'true' : 'false');
  });
  /* çizim harita açılamadıysa (yedek karo haritası gösteriliyorsa) söylenir: harita boş değil, yalnız görünümü farklı */
  const not = ov.querySelector('.hrt-yedek'),
    S = STIL[HRT.ad];
  if (not) gizle(not, !(S && S.vk && HRT.anah !== HRT.ad));
}
/* katman seçici penceresi (ilk açılışta kurulur) */
let KATMAN_OV = null;
// Katman seçici penceresini kurar (ilk açılışta) ve açar
function katmanAc() {
  const ov = (KATMAN_OV = pencereKur('ovKatman', {
    tur: 'alt',
    sinif: 'hrt-katman',
    baslik: 'Harita türü',
    govde:
      '<div class="liste" role="radiogroup" aria-label="Harita türü">' +
      KATMAN.map(
        k =>
          '<button type="button" class="satir" role="radio" data-a="' +
          k.a +
          '"><span class="satir-ik">' +
          ik(k.ik) +
          '</span><span class="satir-govde"><span class="satir-ad">' +
          esc(k.ad) +
          '</span><span class="satir-alt">' +
          esc(k.alt) +
          '</span></span>' +
          ik('onay', 'hrt-secim') +
          '</button>'
      ).join('') +
      '</div><p class="dipnot hrt-yedek" hidden>Çizim harita şu an açılamıyor; yerine karo haritası gösteriliyor. Bağlantı düzelince kendiliğinden geri gelir.</p>'
  }));
  if (!ov._hrt) {
    ov._hrt = 1;
    ov.addEventListener('click', e => {
      const b = e.target.closest('.satir[data-a]');
      if (!b) return;
      const a = altlikSecElle(b.dataset.a);
      pencereKapat(ov);
      if (a === 'oto') toast('Otomatik: gündüz ' + (gunduzStil() === 'harita' ? 'yol haritası' : 'uydu') + ', gece koyu harita');
    });
  }
  katmanYaz();
  try {
    aracEkle(ov);
  } catch (_) {}
  pencereAc(ov);
}
document.querySelectorAll('#altlik button[data-a]').forEach(b => (b.onclick = () => altlikSecElle(b.dataset.a)));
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
altlikSec(
  store.get('it_altlik') || (GUV ? 'harita' : 'uydu')
); /* güvenli modda ilk açılış yol haritası; uydu seçilince sunucumuz aracılığıyla */
/* Üst üste binen kontrol noktası yazıları ayıklanır (Google Haritalar'daki gibi): önce bulunulan, sıradaki, çıkış ve varış noktası yerleşir;
   sığmayan yazı noktanın soluna, üstüne ya da altına alınır, hiçbirine sığmıyorsa gizlenir (noktası haritada kalır, yakınlaştırınca yazısı geri gelir).
   Önce bütün ölçüler okunur, sonra sınıflar yazılır (okuma-yazma karışmaz: tek düzen hesabı). Yazı boyu öğenin üstünde saklanır. */
let etT = 0;
const ET_SINIF = ['sol', 'isaret-ust', 'isaret-alt', 'isaret-gizli'];
// Nokta yazılarını çakışmayacak biçimde yerleştirir (tek okuma, tek yazma)
function etiketAyikla() {
  try {
    cancelAnimationFrame(etT);
  } catch (_) {}
  etT = requestAnimationFrame(() => {
    try {
      sinifYaz(map.getContainer(), 'hrt-uzak', map.getZoom() < 9);
      const K = [];
      /* okuma */
      (typeof pins !== 'undefined' ? pins : []).forEach((m, k) => {
        const el = m && m._icon && m._icon.firstElementChild;
        if (!el || !el.classList.contains('isaret')) return;
        const sp = el.querySelector('.isaret-ad'),
          n = el.firstElementChild;
        if (!sp || !n) return;
        if (!(el._etW > 0)) {
          el._etW = sp.offsetWidth;
          el._etH = sp.offsetHeight;
        }
        if (!el._etW) return; /* yazısı gösterilmeyen nokta (uzak görünüm) */
        const q = n.getBoundingClientRect();
        if (!q.width) return;
        const cl = el.classList;
        K.push({
          k,
          el,
          w: el._etW,
          h: el._etH,
          x: (q.left + q.right) / 2,
          y: (q.top + q.bottom) / 2,
          n: { l: q.left, r: q.right, t: q.top, b: q.bottom },
          on: cl.contains('bur')
            ? 0
            : cl.contains('nx') || cl.contains('siradaki')
              ? 1
              : k === 0 || k === pins.length - 1
                ? 2
                : cl.contains('imp')
                  ? 3
                  : 4
        });
      });
      if (K.length < 2 && !(K.length === 1 && K[0].el.className.match(/isaret-(ust|alt|gizli)|\bsol\b/))) return;
      /* engeller: harita üstündeki düğme ve göstergeler, konvoy aracı */
      const yer = [],
        engel = e => {
          if (!e || e.hidden) return;
          const r = e.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) yer.push({ l: r.left, r: r.right, t: r.top, b: r.bottom });
        };
      ['navFab', 'navHiz', 'gpsSerit', 'fPusula', 'bOrtala'].forEach(id => engel($(id)));
      document.querySelectorAll('.leaflet-marker-pane .hrt-arac>i').forEach(engel);
      const W = innerWidth;
      /* hesap */
      const carp = (a, ben) =>
          yer.some(b => a.l < b.r + 4 && a.r > b.l - 4 && a.t < b.b + 1 && a.b > b.t - 1) ||
          K.some(o => o !== ben && a.l < o.n.r + 1 && a.r > o.n.l - 1 && a.t < o.n.b + 1 && a.b > o.n.t - 1),
        ic = a => a.l >= 2 && a.r <= W - 2;
      K.sort((a, b) => a.on - b.on || a.k - b.k).forEach(o => {
        const sag = { l: o.x + 14, r: o.x + 14 + o.w, t: o.y - 11, b: o.y - 11 + o.h },
          sol = { l: o.x - 14 - o.w, r: o.x - 14, t: sag.t, b: sag.b },
          ust = { l: o.x - 10, r: o.x - 10 + o.w, t: o.y - 36, b: o.y - 36 + o.h },
          alt = { l: o.x - 10, r: o.x - 10 + o.w, t: o.y + 14, b: o.y + 14 + o.h },
          ustS = { l: o.x + 10 - o.w, r: o.x + 10, t: ust.t, b: ust.b },
          altS = { l: o.x + 10 - o.w, r: o.x + 10, t: alt.t, b: alt.b },
          secenek = [
            [sag, []],
            [sol, ['sol']],
            [ust, ['isaret-ust']],
            [alt, ['isaret-alt']],
            [ustS, ['isaret-ust', 'sol']],
            [altS, ['isaret-alt', 'sol']]
          ];
        o.yeni = null;
        for (const [r, s] of secenek)
          if (ic(r) && !carp(r, o)) {
            yer.push(r);
            o.yeni = s;
            break;
          }
        /* ekrandan taşan yazı (nokta kenardaysa) çakışmıyorsa sağda kalır */
        if (!o.yeni && !ic(sag) && !ic(sol) && !carp(sag, o)) {
          yer.push(sag);
          o.yeni = [];
        }
        if (!o.yeni) o.yeni = ['isaret-gizli'];
      });
      /* yazma: yalnız değişen sınıflar */
      K.forEach(o => ET_SINIF.forEach(c => sinifYaz(o.el, c, o.yeni.includes(c))));
    } catch (_) {}
  });
}
map.on('zoomend moveend resize', etiketAyikla);
L.control.zoom({ position: 'topright', zoomInTitle: 'Yakınlaştır', zoomOutTitle: 'Uzaklaştır' }).addTo(map);
try {
  map.attributionControl.setPrefix(false);
  map.attributionControl.setPosition('topleft');
} catch (_) {}
