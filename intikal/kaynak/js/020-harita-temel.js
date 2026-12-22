// ---- Harita ----
const map = L.map('map', {
  zoomControl: false,
  preferCanvas: true,
  zoomSnap: 0.5,
  inertia: true,
  tap: false,
  minZoom: 2,
  maxZoom: 19
}).setView([38.5, 36], 6);
/* harita alanının CSS kancaları (40-harita.css): Leaflet kabı, harita kutusu ve çizim harita tuvali */
map.getContainer().classList.add('hrt-harita');
try {
  $('mapw').classList.add('hrt-kap');
  $('gl').classList.add('hrt-gl');
} catch (_) {}
let elle = 0;
map.on('dragstart zoomstart', e => {
  if (e.originalEvent || e.type === 'dragstart') elle = Date.now();
});
map.on('dragstart', () => {
  follow = false;
  menuDurum('bFollow', false);
  gizle($('bOrtala'), false);
});
try {
  map.dragging.enable();
  map.touchZoom.enable();
} catch (e) {}
const KAYNAK = [
  {
    u: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    a: '© Esri',
    k: (z, x, y) => 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/' + z + '/' + y + '/' + x
  },
  {
    u: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    a: '© OpenStreetMap',
    k: (z, x, y) => 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png'
  }
];
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const ALTLIK = {
  uydu: [
    ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ESRI + 'Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
    ESRI + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
  ],
  gece: [
    ESRI + 'Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    ESRI + 'Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}'
  ]
};
/* v237: güvenli modda uydu görüntüsü kendi sunucumuz aracılığıyla (Supabase "uydu" işlevi parçayı Esri'den kendi adına getirir;
   Esri'ye telefonun adresi, kimliği ya da konumu gitmez, yalnız parça numarası gider) */
if (GUV) ALTLIK.uydu = ['i', 't', 'p'].map(k => 'https://tigavkeugtybmdtgzfhi.supabase.co/functions/v1/uydu?k=' + k + '&z={z}&x={x}&y={y}');
/* ===== Harita v3 (v220) =====
   · Yol haritası ve gece haritası ÇİZİMLE oluşur (vektör: MapLibre GL + OpenFreeMap): her yakınlıkta net, yazılar ekran çözünürlüğünde,
     karolar küçük olduğu için hızlı; anahtar ya da üyelik gerekmez. Leaflet haritasının altında durur ve her karede ona eşlenir;
     güzergah, işaretler ve dokunma Leaflet'te kalır.
   · WebGL yoksa, kütüphane inmezse ya da çevrimdışıyken karo eksikse kendiliğinden karo (görüntü) haritasına dönülür; bağlantı gelince geri alınır.
   · Uydu: v248'den beri görüntü de çizim haritanın içinde; yollar ve yazılar kendi haritamızdan (Türkçe). Çizim harita yoksa karo
     görüntüsü: önizleme (iki kademe yukarının karoları) + yüksek çözünürlüklü ekranda keskin görüntü (v219). */
const RETINA = (window.devicePixelRatio || 1) >= 1.5;
/* kaynak yazısı tek satıra sığsın diye kısa (dar ekranda haritanın üst satırını aşmaz) */
/* güvenli modda harita kendi sitemizden gelir (OpenStreetMap verisi, OpenMapTiles şeması): kaynak yazısında OpenFreeMap anılmaz */
const VK_ATF = GUV
  ? '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> katkıcıları · OpenMapTiles'
  : '<a href="https://openfreemap.org" target="_blank" rel="noopener">© OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
/* CARTO: çizim harita açılamadığında (ve internet varken) gösterilen NET karo haritası (yüksek çözünürlüklü). İstemci anahtarıdır: karo adresinde açık gider.
   CARTO karoları servis çalışanı önbelleğine alınmaz ve çevrimdışı indirilmez; çevrimdışı yedek Esri karolarıdır. */
const CARTO_ANAHTAR = 'cb1_5ro2_1_7e7aaa336f0ef6285a3c42c0';
const cartoU = st => 'https://basemaps.cartocdn.com/' + st + '/{z}/{x}/{y}' + (RETINA ? '@2x' : '') + '.png?key=' + CARTO_ANAHTAR;
/* zemin: karolar gelene dek haritanın arkasında görünen, o haritanın kendi renginde boş alan (tasarım rengi değil, harita verisidir) */
const STIL = {
  haritaC: {
    K: [cartoU('rastertiles/voyager')],
    koyu: false,
    zemin: '#f2efe9',
    atf: '© OpenStreetMap © CARTO',
    maxN: 18,
    yedek: 'haritaE'
  },
  geceC: { K: [cartoU('dark_all')], koyu: true, zemin: '#0e1012', atf: '© OpenStreetMap © CARTO', maxN: 18, yedek: 'geceE' },
  haritaE: { K: [KAYNAK[0].u], koyu: false, zemin: '#e9e6df', atf: '© Esri', maxN: 18, yedek: 'haritaO' },
  haritaO: { K: [KAYNAK[1].u], koyu: false, zemin: '#f2efe9', atf: '© OpenStreetMap', maxN: 19 },
  geceE: { K: ALTLIK.gece, koyu: true, zemin: '#1c1f22', atf: '© Esri', maxN: 16 },
  /* uydu (v248): görüntü + kendi yollarımız ve Türkçe yazılarımız (022 vkUyduStil) */
  uydu: { vk: 'uydu', K: ALTLIK.uydu, koyu: true, zemin: '#18211c', atf: '© Esri · ' + VK_ATF, yedek: 'uyduK' },
  /* çizim harita kullanılamayan telefonda uydu karoları: uzaktan Türkçe yazılar (022 yadKatman), yakından hazır yazı katmanı */
  uyduK: { K: ALTLIK.uydu, koyu: true, zemin: '#18211c', atf: '© Esri', maxN: 18, keskin: true, yazi: true },
  /* vektör stiller: K = çevrimdışı indirmede ve yedekte kullanılan karo kaynağı */
  harita: { vk: 'gunduz', K: [KAYNAK[0].u], koyu: false, zemin: '#f3f1ec', atf: VK_ATF, yedek: 'haritaE', net: 'haritaC' },
  gece: { vk: 'gece', K: ALTLIK.gece, koyu: true, zemin: '#1d232b', atf: VK_ATF, yedek: 'geceE', net: 'geceC' }
};
const HRT = { ad: '', anah: '', yedek: {}, hata: 0, tamam: 0, keskinYok: false, yukT: 0, yavas: 0, atf: '', netNo: 0, netYokT: 0 };
try {
  if (GUV || sessionStorage.getItem('it_keskinYok') || (navigator.connection && navigator.connection.saveData))
    HRT.keskinYok = true; /* güvenli mod: sunucu kotası için çift çekim yok */
} catch (_) {}
let altKat = [],
  ilkKat = null;
let ALTG = 'uydu';
/* Tasarım rengini (CSS değişkeni) okur: tuvale çizilen güzergah ve doğruluk halkası CSS sınıfı alamaz, rengi buradan alır */
const HRT_RENK = {};
// Tasarım değişkeninin değerini (bir kez okuyup saklayarak) verir; okunamazsa yedek renk
function hrtRenk(ad, yedek) {
  if (!HRT_RENK[ad]) {
    let v = '';
    try {
      v = getComputedStyle(document.documentElement).getPropertyValue(ad).trim();
    } catch (_) {}
    HRT_RENK[ad] = v || yedek;
  }
  return HRT_RENK[ad];
}
