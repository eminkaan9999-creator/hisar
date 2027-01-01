/* ---- Vektör harita motoru ---- */
const VKS = 7; /* stil dosyalarının sürümü: gunduz.json / gece.json değişince artırılır */
const VK = {
  m: null,
  p: null,
  stil: '',
  istek: '',
  acik: false,
  hazir: false,
  tamam: 0,
  yok: false,
  dst: null,
  anim: 0,
  kurT: 0 /* haritanın bu açılışta son kurulduğu an */,
  dene: 0,
  ara: null /* çizim harita gecikirken altta gösterilen geçici karo katmanı */,
  araT: 0,
  dis: false /* dış çizim harita (OpenFreeMap) gösteriliyor: normal modda Türkiye'nin dışına bakılırken */,
  disT: 0,
  disB: 0
};
const DON = {
  aci: 0,
  p: { x: 0, y: 0 },
  kap: null
}; /* harita dönüklüğü (navigasyon görünümü): açı (derece, saat yönü pusula), dönme merkezi (ekran px) */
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
    if (window.maplibregl) return (kapaliHarita(), coz());
    const el = document.createElement('script');
    el.src = 'harita/maplibre-gl.js?v=573';
    el.async = true;
    el.onload = () => (window.maplibregl ? (kapaliHarita(), coz()) : red(new Error('ml')));
    el.onerror = () => red(new Error('ml'));
    document.head.appendChild(el);
    setTimeout(() => red(new Error('ml-sure')), 25000);
  });
  VK.p.catch(() => {
    VK.p = null;
  });
  return VK.p;
}
/* Çizim haritanın stili (v256): iki modda da kendi haritamız (harita/*_g.json; parçalar harita-tr/). Önceden normal mod haritayı bir dış
   kaynaktan (OpenFreeMap) alıyordu; o kaynak yavaşlayınca çizilmiş harita bırakılıp boş karo haritaya geçiliyor, ekran kapkara kalıyordu.
   dis: normal modda Türkiye'nin dışına (KKTC, yurt dışı) bakılırken yine dış kaynak (vkDisBak): kendi haritamız yalnız Türkiye'yi kapsar */
const vkStilU = (ad, dis) => {
  const d = ad === 'uydu' ? 'gece' : ad; // uydunun yolları ve yazıları gece stilinden türetilir (022)
  return dis ? 'harita/' + d + '.json?v=' + VKS : 'harita/' + d + '_g.json?v=7';
};
// Haritaya stil kurar: dosya yüklenir, 022 vkStilDuzelt onu tamamlar (uydu görüntüsü, yurt dışındaki Türkçe adlar)
const vkStilKur = (m, ad, fark, dis) => m.setStyle(vkStilU(ad, dis), { diff: !!fark, transformStyle: (_, s) => vkStilDuzelt(s, ad, dis) });
/* stildeki sahte kök (hisar.yerel) bu uygulamanın harita-tr/ klasörüne çevrilir (001 TR_TABAN) */
/* Pakette yalnız Latin yazı aralıkları vardır. Sınırın öbür yanından Arapça, Gürcüce tek harf taşıyan parçada o aralığın yazı dosyası
   bulunamayınca MapLibre parçanın tamamını (yollarıyla) sessizce boş sayıyordu: sınır illeri ve bazı il merkezleri 10–12. kademede
   bomboş kalıyordu. Olmayan aralık boş yazı dosyasıyla yanıtlanır: o harfler yazılmaz, parça çizilir (v247) */
const TR_YAZI = /\/(0-255|256-511|7680-7935|8192-8447)\.pbf/;
const trIstek = u => {
  u = String(u);
  const m = u.startsWith(TR_SAHTE) && /\/tr\/(\d+)\/(\d+)\/(\d+)\.pbf/.exec(u),
    yok = m ? !trVar(+m[1], +m[2], +m[3]) : u.startsWith(TR_SAHTE + 'fonts/') && !TR_YAZI.test(u);
  if (yok) return { url: 'data:application/x-protobuf,' };
  const a = uyduGuncel(u.split(TR_SAHTE).join(TR_TABAN));
  return { url: KAPALI && !/^(data|blob):/.test(a) ? kapaliAdres(new URL(a, location.href).href) : a };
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
  /* çizim kitaplığı 3 saniyede inmediyse (ilk açılış, zayıf çekim) beklerken haritanın karo görüntüsü altta gösterilir: harita boş kalmaz */
  vkAraKaldir();
  VK.araT = setTimeout(vkAraKur, 3000);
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
          VK.tamam = 0;
          vkStilKur(VK.m, ad, true, VK.dis);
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
/* Haritanın kendi yazılarından kalkanlar. Kontrol noktalarının adları zaten işaretin yanında yazıyor: haritanın aynı addaki yerleşim yazısı
   gizlenir, üst üste iki ad çıkmaz. Önümüzde yolumuz varken haritanın akaryakıt, hastane, eczane, karakol yazıları da gizlenir: yolumuzdakileri
   uygulama markasıyla çizer (470, 110), yol dışındakiler istenmiyor (v261; yakından bakınca yan yoldaki istasyonlar yazıyordu). Giderken lokanta,
   dükkân, durak yazıları da kalkar; cami, okul gibi yön bulduranlar durur */
const VK_YOL = ['!', ['in', ['get', 'class'], ['literal', ['fuel', 'hospital', 'police', 'pharmacy']]]];
const VK_YER = ['label_city', 'label_city_capital', 'label_town', 'label_village', 'label_other'].flatMap(id => [id, id + '_ay']); // _ay: 14. kademe
// Bu yazıları çizim haritada gizler (nokta adları, güzergah ya da yolda olma durumu değişince yeniden)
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
    const yol = (VK.yol = poiYol()),
      anah = [VK.stil, yol, ...A].join('|');
    if (anah === VK.adK) return;
    VK.adK = anah;
    if (!VK.suz) VK.suz = {};
    const suz = (id, yok) => {
      try {
        if (!m.getLayer(id)) return;
        const f = (VK.suz[id] = VK.suz[id] || m.getFilter(id) || true);
        m.setFilter(id, yok ? (f === true ? yok : ['all', f, yok]) : f === true ? null : f);
      } catch (_) {}
    };
    const ad_ = A.length && ['!', ['in', ['coalesce', ['get', 'name:tr'], ['get', 'name:latin'], ['get', 'name']], ['literal', A]]];
    VK_YER.forEach(id => suz(id, ad_));
    ['', '_ay'].forEach(e => {
      suz('poi_onemli' + e, yol && VK_YOL);
      if (m.getLayer('poi' + e)) m.setLayoutProperty('poi' + e, 'visibility', yol > 1 ? 'none' : 'visible');
    });
  } catch (_) {}
}
// Çizim kitaplığı gecikirken haritanın karo görüntüsünü geçici olarak gösterir (harita ilk kez tam çizilince kaldırılır)
function vkAraKur() {
  try {
    /* güvenli modda (001) dış karo görüntüsü istenmez. Harita kurulduysa da istenmez: aynı görüntüyü iki kez indirip zayıf hattı tıkardı */
    if (GUV || !VK.acik || VK.m || VK.ara) return;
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
  vkAraKaldir();
  try {
    $('mapw').classList.remove('vk');
  } catch (_) {}
}
/* Çizim harita açılamadı: telefon çizemiyor (kalici), kitaplık ya da stil inmedi. Yalnız o zaman karo haritaya geçilir; çizilmiş harita parça
   gecikti ya da gelmedi diye bırakılmaz (v256). Güvenli modda dış karo yoktur: uydunun karoları kendi sunucumuzdan gelir, yol haritası
   kurulana dek zemin görünür. Dosyalar arkada yeniden istenir (vkYokla) */
function vkVazgec(kalici) {
  try {
    if (kalici) {
      VK.yok = true;
      store.del('it_cizim');
    }
    const S = STIL[HRT.anah];
    if (!S || !S.vk) return;
    if (GUV && !kalici && HRT.anah !== 'uydu') return vkYokla();
    HRT.yedek[HRT.ad] = GUV ? 'uyduK' : S.yedek;
    stilKur(HRT.ad);
  } catch (_) {}
}
/* Gelmeyen parçalar (v256): kitaplık, hata alan parçayı görünümde kaldığı sürece bir daha istemiyor; zayıf çekimde haritada delik
   kalıyordu. 3 saniye sonra, sonra aralığı uzayarak (en çok dakikada bir) yeniden istenir; hepsi: beklemeden hepsi (bağlantı döndü).
   Yeniden istenen parça sayısını verir */
function vkEksikIste(m, hepsi) {
  const t = Date.now();
  let n = 0;
  if (!m || !m.style || (!hepsi && navigator.onLine === false)) return n;
  for (const c of Object.values(m.style.sourceCaches || {}))
    for (const k in c._tiles) {
      const p = c._tiles[k];
      if (p.state !== 'errored' || !p._hn || (!hepsi && t < p._ht)) continue;
      p.state = 'loading';
      delete p.actor; // yeni istek sayılsın (çizim işçisine baştan verilir)
      c._loadTile(p, k, 'loading');
      n++;
    }
  return n;
}
// Parça hata aldı: sonraki istek zamanı yazılır, yerine geçecek üst kademe hemen istenir
function vkEksik(m, p) {
  p._hn = (p._hn || 0) + 1;
  p._ht = Date.now() + Math.min(60000, 3000 * 2 ** (p._hn - 1));
  clearTimeout(m._guT);
  m._guT = setTimeout(() => {
    try {
      m._update();
    } catch (_) {}
  }, 150);
}
/* 2 saniyede bir: eksik parçalar yeniden istenir. İki kat keskin görüntü 12 saniyede dolmuyorsa çekim zayıftır: 5 dakika istenmez, hat asıl
   görüntüye kalır */
setInterval(() => {
  try {
    const m = VK.m;
    if (!m || !VK.acik || document.hidden) {
      VK.bekT = 0;
      return;
    }
    vkEksikIste(m);
    vkEksikIste(HM.gl);
    if (!m.getLayer('uydu2')) return;
    const kapali = m.getLayoutProperty('uydu2', 'visibility') === 'none';
    if (kapali) {
      if (Date.now() > VK.keskT) m.setLayoutProperty('uydu2', 'visibility', 'visible');
      VK.bekT = 0;
    } else if (map.getZoom() < 13 || m.isSourceLoaded('uydu2')) VK.bekT = 0;
    else if (!VK.bekT) VK.bekT = Date.now();
    else if (Date.now() - VK.bekT > 12000) {
      VK.bekT = 0;
      VK.keskT = Date.now() + 300000;
      m.setLayoutProperty('uydu2', 'visibility', 'none');
    }
  } catch (_) {}
}, 2000);
// Bu yer için dış çizim harita mı gerekli: normal modda, haritamızın kapsamadığı yabancı kara (024 disYer; açıkken sınıra dek sürer)
const vkDisMi = (ll, acik) => !GUV && navigator.onLine !== false && Date.now() > VK.disT && disYer(ll, acik ? 0 : 3);
/* Normal modda sınırın dışına yakından bakılıyorsa dış çizim haritaya geçilir, dönünce kendi haritamıza. Dış kaynak yanıt vermezse yine kendi
   haritamız (ülke ve şehir adları, uydu görüntüsü, güzergah) gösterilir ve 5 dakika denenmez */
function vkDisBak() {
  try {
    if (GUV || !VK.acik || !VK.m || VK.istek !== VK.stil) return;
    const c = map.getCenter();
    vkDis(map.getZoom() >= 8 && vkDisMi([c.lat, c.lng], VK.dis));
  } catch (_) {}
}
// Dış harita açıkken adı haritanın köşesine yazılır (kullanım koşulu)
function vkDisYaz(dis) {
  if (dis !== VK.dis) map.attributionControl[dis ? 'addAttribution' : 'removeAttribution'](VK_ATF_DIS);
  VK.dis = dis;
}
function vkDis(dis) {
  if (dis === VK.dis) return;
  vkDisYaz(dis);
  VK.hataS = 0;
  VK.suz = null;
  VK.adK = '';
  VK.adD = 0;
  vkStilKur(VK.m, VK.stil, true, dis);
  VK.adT = setTimeout(vkAdlar, 80);
}
function vkDisBirak() {
  VK.disT = Date.now() + 300000;
  vkDis(false);
}
map.on('moveend', () => {
  if (GUV || VK.disB) return; // araç giderken harita durmadan kayar: saniyede bir bakılır
  VK.disB = setTimeout(() => {
    VK.disB = 0;
    vkDisBak();
  }, 900);
});
/* Karo haritasına düşüldüyse (ya da güvenli modda harita kurulamadıysa) çizim haritanın dosyaları arkada yeniden istenir: 20 sn, 40 sn … en çok
   10 dakikada bir; inince çizim harita kurulur */
function vkYokla(yeniden) {
  if (VK.yokT && !yeniden) return;
  clearTimeout(VK.yokT);
  VK.yokA = yeniden ? Math.min(600000, (VK.yokA || 20000) * 2) : VK.yokA || 20000;
  VK.yokT = setTimeout(async () => {
    VK.yokT = 0;
    try {
      const S = STIL[HRT.ad];
      if (!S || !S.vk || (VK.acik && VK.m && !VK.bozuk)) return;
      if (navigator.onLine === false || document.hidden || vkSorunlu()) {
        VK.yokA /= 2;
        return vkYokla(true);
      }
      await vkYukle();
      if (!(await fetch(vkStilU(S.vk))).ok) throw 0;
      HRT.yedek = {};
      VK.yokA = 0;
      stilKur(HRT.ad);
    } catch (_) {
      vkYokla(true);
    }
  }, VK.yokA);
}
/* Telefon, haritanın çizim belleğini geri alabilir (uygulama arkadayken, bellek azalınca): harita boşalır, yalnız çizgi ve işaretler kalır.
   Bellek geri verilince kitaplık kendini toparlayamıyor (inmiş parçalar eski belleğe bağlı kalıyor): v255'e dek uygulama kapatılana kadar harita
   boş duruyordu. Artık her durumda yeniden kurulur (kur): bellek geri gelince hemen, gelmezse 1,5 sn sonra, uygulama arkadaysa öne gelince */
function vkBellek(m, kur) {
  const t0 = Date.now();
  let gitti = false,
    s = 0;
  const yap = () => {
      if (!gitti || document.hidden || m._removed) return;
      gitti = false;
      kur();
    },
    bak = ms => {
      gitti = true;
      clearTimeout(s);
      s = setTimeout(yap, Date.now() - t0 < 10000 ? ms + 4000 : ms); // yeni kurulan harita hemen gittiyse bellek dardır: biraz beklenir
    },
    one = () => {
      try {
        if (m.painter.context.gl.isContextLost()) gitti = true;
      } catch (_) {}
      yap();
    };
  m.on('webglcontextlost', () => bak(1500));
  m.on('webglcontextrestored', () => bak(0));
  document.addEventListener('visibilitychange', one);
  m.on('remove', () => {
    clearTimeout(s);
    document.removeEventListener('visibilitychange', one);
  });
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
    /* az önce çizebilen telefonda bellek daha geri verilmemiş olabilir: üç kez daha denenir */
    $('gl').innerHTML = ''; // yarım kalan kurulumun tuvali yenisini aşağı itiyordu
    if (VK.kurT && ++VK.dene < 4) setTimeout(() => !VK.m && VK.acik && VK.istek === ad && vkAc(ad), VK.dene * 1500);
    else vkVazgec(true);
    return;
  }
  VK.kurT = Date.now();
  VK.dene = 0;
  VK.m = m;
  VK.stil = ad;
  VK.tamam = 0;
  VK.hazir = false;
  vkDisYaz(false);
  VK.suz = null;
  VK.adK = '';
  m.on('error', e => {
    try {
      const u = String((e && e.error && e.error.url) || '');
      if (e && e.tile) {
        vkEksik(m, e.tile);
        if (VK.dis && e.sourceId === 'openmaptiles' && ++VK.hataS >= 3) vkDisBirak();
      } else if (VK.dis && /\/planet(\?|$)/.test(u)) vkDisBirak();
      else if (/harita\/\w+\.json/.test(u)) {
        VK.bozuk = true; // stil inmedi: harita hiç çizilemez
        vkVazgec();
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
    vkDisBak();
  });
  vkBellek(m, () => VK.m === m && vkYeniden());
  vkStilKur(m, ad);
}
// Çizim haritayı (çizim belleği gidince) yeniden kurar
function vkYeniden() {
  try {
    if (VK.m) VK.m.remove();
  } catch (_) {}
  VK.m = null;
  VK.son = null;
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
    if (map._animatingZoom) return; // geçişi vkZoomAnim çizer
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
// Leaflet'in yakınlaşma geçişinin eğrisi: cubic-bezier(0,0,.25,1)
function vkEgri(t) {
  let a = 0,
    b = 1;
  for (let i = 0; i < 14; i++) {
    const u = (a + b) / 2;
    if (u * u * (0.75 + 0.25 * u) < t) a = u;
    else b = u;
  }
  return a * a * (3 - 2 * a);
}
/* Yakınlaşma geçişi (250 ms): Leaflet çizgileri ve işaretleri CSS ile ölçekler; çizim harita aynı yolu kare kare kendisi çizer (v256).
   Önceden tuvalin resmi ölçekleniyordu; v226'da düşen bir stil satırı yüzünden harita her yakınlaşma ve uzaklaşmada yana kayıyor, sürüşte hıza göre
   yakınlık her değiştiğinde ekran kararıyordu */
function vkZoomAnim(e) {
  const m = VK.m;
  if (!m || !VK.acik) return;
  try {
    const z0 = map.getZoom(),
      s = map.getZoomScale(e.zoom),
      sz = map.getSize(),
      w0 = map.project(map.getCenter(), z0),
      dw = map.project(e.center, z0).subtract(w0),
      b = DON.aci || 0,
      P = DON.p,
      v = b ? donTersVek(sz.x / 2 - P.x, sz.y / 2 - P.y) : null,
      D = v ? L.point(P.x + v[0] - sz.x / 2, P.y + v[1] - sz.y / 2) : L.point(0, 0), // dönük haritada ekranın ortasına düşen yer
      t0 = performance.now(),
      no = (VK.anim = (VK.anim || 0) + 1),
      kare = () => {
        try {
          if (VK.anim !== no || VK.m !== m || !map._animatingZoom) return;
          const t = Math.min(1, (performance.now() - t0) / 250),
            p = vkEgri(t),
            S = 1 + (s - 1) * p,
            c = map.unproject(w0.add(dw.multiplyBy((p * s) / S)).add(D.divideBy(S)), z0);
          m.jumpTo({ center: [c.lng, c.lat], zoom: z0 - 1 + Math.log2(S), bearing: b });
          m.redraw();
          if (t < 1) requestAnimationFrame(kare);
        } catch (_) {}
      };
    VK.son = null;
    requestAnimationFrame(kare);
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
// uygulama öne gelince harita ekrana yeniden oturur (çizim belleği gittiyse vkBellek yeniden kurar). Güzergah ve iz ayrı bir tuvaldedir;
// telefon onun belleğini de geri almış olabilir: bir kez yeniden çizilir
document.addEventListener('visibilitychange', () => {
  try {
    if (document.hidden) return;
    if (!map._animatingZoom) map.eachLayer(l => l instanceof L.Canvas && l._update());
    if (!VK.m || !VK.acik) return;
    VK.m.resize();
    VK.son = null;
    vkEsle();
  } catch (_) {}
});
/* Çizim harita bir süre kapalı mı (it_vkSorun: o ana dek; sınamalarda çizmeyen telefon böyle kurulur). v255 ve öncesi, dış kaynak yanıt
   vermeyince o anı yazıyordu: geçmiş zaman sayılmaz */
function vkSorunlu() {
  try {
    return (store.get('it_vkSorun') || 0) > Date.now();
  } catch (_) {
    return false;
  }
}
// Seçilen harita türünün o an kullanılabilecek stili (çizim harita yoksa yedeği)
function stilEtkin(ad) {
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
    sinifYaz($('mapw'), 'koyu', !!S.koyu); // haritanın kaynak yazısının rengi (40)
  } catch (_) {}
  if (S.vk) {
    const k = map.getContainer();
    k.style.setProperty('--hz', 'transparent');
    ALTG = ad;
    clearTimeout(VK.yokT);
    VK.yokT = 0;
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
        k._giz = HRT.giz;
      }).on('load', () => {
        // araya ekran kilidi girdiyse ölçülmez; katman, Leaflet karoyu işlemeyi bitirdikten sonra değişir (yukarıdaki gibi)
        if (k._yukT && k._giz === HRT.giz && !document.hidden) setTimeout(keskinOlc, 0, Date.now() - k._yukT);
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
    VK.yokA = 0;
    VK.disT = 0;
    HRT.netYokT = 0;
    // çizilmiş harita durur, yalnız eksikleri istenir
    if (VK.acik && VK.m && !VK.bozuk) return vkEksikIste(VK.m, true);
    if (Object.keys(HRT.yedek).length || (STIL[HRT.ad] && STIL[HRT.ad].vk)) {
      HRT.yedek = {};
      stilKur(HRT.ad);
    }
  } catch (_) {}
});
/* keskin uydu bir ekranı iki kez üst üste 6 saniyeden uzun sürede dolduruyorsa bağlantı yavaştır: bu oturumda normal görüntüye dönülür.
   Telefonun kilitli kaldığı süre sayılmaz (v259): iki kez kilitlenen telefonda uydu görüntüsü, internet hızlıyken de bulanık kalıyordu */
document.addEventListener('visibilitychange', () => HRT.giz++);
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
  HRT.yedek = {}; // elle seçilince çizim harita yeniden denenir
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
  { a: 'uydu', ad: 'Uydu' },
  { a: 'harita', ad: 'Yol haritası' },
  { a: 'gece', ad: 'Gece' },
  { a: 'oto', ad: 'Otomatik' }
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
// Katman seçici penceresini kurar (ilk açılışta) ve açar: yan yana dört küçük resim (html/006 m-…), altında harita araçları (505 aracEkle)
function katmanAc() {
  const ov = (KATMAN_OV = pencereKur('ovKatman', {
    tur: 'alt',
    sinif: 'hrt-katman',
    baslik: 'Harita türü',
    govde:
      '<div class="hrt-turler" role="radiogroup" aria-label="Harita türü">' +
      KATMAN.map(
        k =>
          '<button type="button" class="satir hrt-tur" role="radio" data-a="' +
          k.a +
          '"><svg class="hrt-resim" aria-hidden="true"><use href="#m-' +
          k.a +
          '"/></svg><span class="satir-ad">' +
          esc(k.ad) +
          '</span></button>'
      ).join('') +
      '</div><p class="dipnot hrt-yedek" hidden>Çizim harita şu an açılamıyor; bağlantı düzelince kendiliğinden geri gelir.</p>'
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
      /* engeller: haritanın üstünde duran ses düğmesi ve konum şeridi, konvoy aracı */
      const yer = [],
        engel = e => {
          if (!e || e.hidden) return;
          const r = e.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) yer.push({ l: r.left, r: r.right, t: r.top, b: r.bottom });
        };
      ['gpsSerit', 'fAsist'].forEach(id => engel($(id)));
      document.querySelectorAll('.leaflet-marker-pane .hrt-arac>i').forEach(engel);
      // ana ekranda harita yalnız penceresinde görünür (562): adlar onun içinde kalır, açma simgesinin altına girmez
      const kart = document.body.classList.contains('ev') ? $('evAc').getBoundingClientRect() : null;
      if (kart) engel($('evAc').firstElementChild);
      /* hesap */
      const carp = (a, ben) =>
          yer.some(b => a.l < b.r + 4 && a.r > b.l - 4 && a.t < b.b + 1 && a.b > b.t - 1) ||
          K.some(o => o !== ben && a.l < o.n.r + 1 && a.r > o.n.l - 1 && a.t < o.n.b + 1 && a.b > o.n.t - 1),
        ic = kart
          ? a => a.l >= kart.left + 4 && a.r <= kart.right - 4 && a.t >= kart.top + 2 && a.b <= kart.bottom - 2
          : a => a.l >= 2 && a.r <= innerWidth - 2;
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
/* Haritanın kaynak yazısı köşede tek bir "i"dir, dokununca açılır (v272; OpenStreetMap'in küçük ekran kuralı buna izin verir). Yazının kendisi
   Leaflet'in kutusunda durur (40): dış haritaya geçince adı da oraya eklenir (vkDisYaz) */
try {
  map.attributionControl.setPrefix(false);
  map.attributionControl.setPosition('topleft');
  const atf = map.attributionControl.getContainer();
  atf.setAttribute('role', 'button');
  atf.setAttribute('aria-label', 'Harita kaynakları');
  atf.tabIndex = 0;
  atf.addEventListener('click', e => {
    e.preventDefault();
    kaynakAc();
  });
  atf.addEventListener('keydown', e => e.key === 'Enter' && kaynakAc());
} catch (_) {}
// "Harita kaynakları": verinin nereden hazırlandığı (kullanım koşulu) ve haritanın dışarıya istek göndermediği
const HRT_KAYNAK = [
  ['OpenStreetMap', 'Yollar, yerleşim yerleri, sınırlar · © OpenStreetMap katkıcıları', 'https://www.openstreetmap.org/copyright'],
  ['OpenMapTiles', 'Haritanın düzeni', 'https://openmaptiles.org/'],
  ['Overture Maps', 'İşletme ve tesis adları', 'https://overturemaps.org'],
  ['Esri', 'Uydu görüntüsü · Maxar, Earthstar Geographics', 'https://www.esri.com']
];
function kaynakAc() {
  const ov = pencereKur('ovKaynak', { tur: 'alt', baslik: 'Harita kaynakları' }),
    L_ = HRT_KAYNAK.concat(VK.dis ? [['OpenFreeMap', 'Yurt dışının haritası', 'https://openfreemap.org']] : []);
  htmlYaz(
    ov.querySelector('.p-govde'),
    '<div class="yigin"><p class="aciklama">Harita, yollar ve yer adları açık veriden hazırlanıp uygulamanın içine kondu. Haritaya bakarken bu kurumlara istek gitmez.</p><div class="liste">' +
      L_.map(
        x =>
          (KAPALI
            ? '<div class="satir sikisik">'
            : '<a class="satir sikisik" target="_blank" rel="noopener noreferrer" href="' + x[2] + '">') +
          '<span class="satir-govde"><span class="satir-ad">' +
          x[0] +
          '</span><span class="satir-alt">' +
          x[1] +
          '</span></span>' +
          (KAPALI ? '</div>' : ik('dis-baglanti', 'satir-ok') + '</a>')
      ).join('') +
      '</div></div>'
  );
  pencereAc(ov);
}
