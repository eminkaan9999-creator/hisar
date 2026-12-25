/* ===== Haritada Türkçe adlar (v248) =====
   Kendi haritamız yalnız Türkiye'yi kapsar; uydunun hazır yazı katmanı ise yakın bölgeyi İngilizce yazıyordu ("GEORGIA", "Nicosia").
   Komşu ve yakın ülkeler, denizler ve yurt dışındaki şehirler bu listeden, Türkçe adlarıyla yazılır. Kayıt: "Ad,enlem×100,boylam×100,tür"
   u: ülke (uzaktan) · y: ülkenin sınırımıza yakın yazısı (yakından) · d: deniz · 1–3: şehir (1 büyük) */
const YAD_HAM =
  'Yunanistan,3940,2190,u;Bulgaristan,4275,2510,u;Kuzey Makedonya,4155,2170,u;Arnavutluk,4110,2005,u;Sırbistan,4400,2090,u;Kosova,4260,2090,u;' +
  'Karadağ,4280,1930,u;Bosna-Hersek,4420,1780,u;Romanya,4590,2500,u;Moldova,4720,2850,u;Ukrayna,4860,3150,u;Rusya,4700,4300,u;Gürcistan,4215,4350,u;' +
  'Ermenistan,4035,4490,u;Azerbaycan,4045,4770,u;İran,3300,5300,u;Irak,3310,4360,u;Suriye,3500,3860,u;Lübnan,3395,3590,u;İsrail,3130,3490,u;' +
  'Filistin,3200,3530,u;Ürdün,3120,3660,u;Mısır,2750,3020,u;Libya,2750,1750,u;Suudi Arabistan,2500,4500,u;Kuveyt,2930,4760,u;İtalya,4280,1260,u;' +
  'KKTC,3530,3355,u;GKRY,3488,3285,u;Yunanistan,4125,2510,y;Bulgaristan,4235,2660,y;Gürcistan,4175,4290,y;Ermenistan,4045,4425,y;' +
  'Azerbaycan,4045,4680,y;İran,3790,4570,y;Irak,3670,4370,y;Suriye,3630,3930,y;KKTC,3530,3355,y;GKRY,3488,3285,y;Lübnan,3395,3590,y;' +
  'Karadeniz,4310,3450,d;Akdeniz,3490,3000,d;Ege Denizi,3870,2510,d;Marmara Denizi,4072,2815,d;Hazar Denizi,4180,5050,d;Azak Denizi,4610,3670,d;' +
  'Atina,3798,2373,1;Selanik,4064,2294,1;Gümülcine,4112,2541,2;İskeçe,4114,2489,2;Dedeağaç,4085,2587,2;Kavala,4094,2441,2;Dimetoka,4135,2650,3;' +
  'Midilli,3911,2655,2;Sakız,3837,2614,2;Sisam,3775,2698,2;İstanköy,3689,2729,2;Rodos,3644,2822,2;Limni,3988,2506,2;Semadirek,4047,2553,3;' +
  'Meis,3615,2959,3;Kandiye,3534,2513,2;Sofya,4270,2332,1;Filibe,4214,2475,2;Burgaz,4250,2747,2;Varna,4321,2791,2;Hasköy,4193,2556,3;' +
  'Kırcaali,4164,2537,2;Şumnu,4327,2693,3;Rusçuk,4385,2597,3;Bükreş,4443,2610,1;Köstence,4417,2863,2;Üsküp,4200,2143,1;Priştine,4266,2116,1;' +
  'Tiran,4133,1982,1;Belgrad,4479,2045,1;Saraybosna,4386,1841,1;Kişinev,4701,2886,1;Odesa,4648,3073,2;Kiev,5045,3052,1;Sivastopol,4461,3352,2;' +
  'Akmescit,4495,3410,2;Kerç,4536,3647,3;Soçi,4360,3973,2;Krasnodar,4504,3898,2;Grozni,4332,4569,2;Sohum,4300,4102,2;Batum,4164,4164,2;' +
  'Ahıska,4164,4299,3;Kutaisi,4227,4270,3;Tiflis,4172,4479,1;Erivan,4018,4451,1;Gümrü,4079,4385,2;Bakü,4041,4987,1;Gence,4068,4636,2;' +
  'Nahçıvan,3921,4541,2;Hankendi,3982,4675,3;Tahran,3569,5139,1;Tebriz,3808,4629,1;Urumiye,3755,4507,2;Hoy,3855,4495,3;Maku,3930,4452,3;' +
  'Erdebil,3825,4829,2;Kirmanşah,3431,4706,2;Senendec,3531,4699,3;Musul,3634,4313,1;Erbil,3619,4401,1;Duhok,3687,4299,2;Zaho,3714,4268,2;' +
  'Kerkük,3547,4439,1;Süleymaniye,3556,4544,2;Telafer,3638,4245,2;Sincar,3632,4187,3;Tikrit,3460,4368,3;Bağdat,3331,4437,1;Basra,3051,4778,2;' +
  'Amediye,3709,4349,3;Şam,3351,3629,1;Halep,3620,3716,1;İdlib,3593,3663,2;Hama,3513,3675,2;Humus,3473,3671,2;Lazkiye,3553,3579,2;' +
  'Tartus,3489,3589,3;Rakka,3595,3901,2;Deyrizor,3534,4014,2;Haseke,3650,4075,2;Kamışlı,3705,4122,2;Resulayn,3685,4007,3;Tel Abyad,3670,3895,3;' +
  'Ayn el-Arab,3689,3836,3;Münbiç,3653,3795,3;Cerablus,3682,3801,3;El Bab,3637,3752,3;Azez,3659,3705,3;Afrin,3651,3687,3;Tedmür,3456,3828,3;' +
  'Beyrut,3389,3550,1;Trablusşam,3444,3584,2;Kudüs,3178,3522,1;Tel Aviv,3208,3478,2;Hayfa,3280,3499,3;Gazze,3150,3447,2;Amman,3195,3593,1;' +
  'Kahire,3004,3124,1;İskenderiye,3120,2992,2;Lefkoşa,3518,3336,1;Girne,3534,3332,2;Gazimağusa,3512,3394,2;Güzelyurt,3520,3299,3;' +
  'Limasol,3468,3304,2;Larnaka,3492,3363,2;Baf,3477,3242,2;Riyad,2471,4668,1;Kuveyt,2938,4798,1';
const YAD = { L: null, G: null, Z: {} };
// Yurt dışı adları: [{ad, la, lo, t}]
function yadListe() {
  if (!YAD.L)
    YAD.L = YAD_HAM.split(';').map(k => {
      const p = k.split(',');
      return { ad: p[0], la: +p[1] / 100, lo: +p[2] / 100, t: p[3] };
    });
  return YAD.L;
}
// Çizim haritanın yurt dışı adları için kaynağı (GeoJSON)
function yadKaynak() {
  if (!YAD.G)
    YAD.G = {
      type: 'FeatureCollection',
      features: yadListe().map(y => ({
        type: 'Feature',
        properties: { ad: y.ad, t: y.t },
        geometry: { type: 'Point', coordinates: [y.lo, y.la] }
      }))
    };
  return YAD.G;
}
/* Kendi haritamıza (parçaları yalnız Türkiye) yurt dışı adlarını ekler. Türkiye'nin yazılarının altına girer:
   yer çakışırsa bizimki kalır. koyu: açık yazı, koyu kenar */
function yadEkle(s, koyu) {
  const yazi = koyu ? '#e6ecf3' : '#3d4248',
    kenar = koyu ? '#0d131b' : '#ffffff',
    kat = (id, t, z0, z1, font, boy, ek, renk) =>
      Object.assign(
        {
          id: 'yad_' + id,
          type: 'symbol',
          source: 'yad',
          minzoom: z0,
          maxzoom: z1,
          filter: ['==', ['get', 't'], t],
          layout: Object.assign(
            {
              'text-field': ['get', 'ad'],
              'text-font': ['Noto Sans ' + font],
              'text-size': ['interpolate', ['linear'], ['zoom'], ...boy],
              'text-max-width': 8,
              'text-padding': 3
            },
            ek || {}
          ),
          paint: { 'text-color': renk || yazi, 'text-halo-color': kenar, 'text-halo-width': 1.6, 'text-halo-blur': 0.4 }
        },
        {}
      ),
    K = [
      kat('3', '3', 6.8, 14, 'Regular', [7, 11, 11, 14]),
      kat('2', '2', 4.8, 14, 'Regular', [5, 11, 11, 15]),
      kat('deniz', 'd', 2, 9, 'Italic', [3, 11, 7, 16], { 'text-letter-spacing': 0.15 }, koyu ? '#a5cdf5' : '#3f6fae'),
      kat('1', '1', 3.2, 14, 'Regular', [4, 11, 11, 17]),
      kat('yakin', 'y', 5, 9, 'Bold', [5, 13, 8, 18], { 'text-letter-spacing': 0.08 }),
      kat('ulke', 'u', 1, 5, 'Bold', [2, 9, 5, 15], { 'text-letter-spacing': 0.08 })
    ],
    i = s.layers.findIndex(l => l.type === 'symbol' && l['source-layer'] === 'place');
  s.sources.yad = { type: 'geojson', data: yadKaynak() };
  s.layers.splice(i < 0 ? s.layers.length : i, 0, ...K);
  return s;
}
/* Uydu haritası (v248): görüntü Esri'den, yollar, sınırlar ve bütün yazılar kendi çizim haritamızdan. Yazılar Türkçe ve nettir, harita
   dönünce ters durmaz; her yer için üç yerine tek görüntü parçası iner. Gece stilinden (açık yazı, koyu kenar) türetilir.
   Katmanlar (v256), alttan üste:
   · haritamızın zemini, suları ve yolları, görüntünün ortalama toprak renginde: görüntüsü inmemiş yer siyah kare olup göze batmaz;
   · uzaktan görüntü (13. kademe, tek ekranda birkaç parça): çekim zayıfken yakın görüntü gelene dek bulanık da olsa yer görünür;
   · asıl görüntü;
   · yol çizgileri: uzaktan yol gösterir, yakınlaşınca incelip silinir. Yakından yolun kendisi görüntüdedir; üstüne çizilen kalın çizgi
     görüntüyle birkaç metre kayık durduğu için harita bozuk görünüyordu. */
const UYDU_YOL = {
  // [renk, uzaktan opaklık, 14. kademede, 15,5'ten yakında, kalınlık çarpanı]
  motorway: ['#ffc94d', 0.95, 0.55, 0, 0.5],
  motorway_link: ['#ffc94d', 0.8, 0.4, 0, 0.45],
  trunk_primary: ['#ffe08a', 0.85, 0.5, 0, 0.5],
  secondary_tertiary: ['#ffffff', 0.62, 0.42, 0, 0.5],
  link: ['#ffffff', 0.55, 0.35, 0, 0.45],
  minor: ['#ffffff', 0.4, 0.3, 0.12, 0.4],
  street: ['#ffffff', 0.4, 0.3, 0.12, 0.4],
  service_track: ['#ffffff', 0.28, 0.22, 0.12, 0.4]
};
const UYDU_ZEMIN = {
  background: '#4a4539',
  water: '#23404a',
  landcover_wood: '#3b402d',
  landcover_grass: '#4c4f38',
  landuse_residential: '#5b564a',
  yol: '#726b59'
};
function vkUyduStil(s) {
  // kalınlık geçişindeki değerler çarpılır
  const ince = (w, k) =>
      typeof w === 'number'
        ? w * k
        : Array.isArray(w) && w[0] === 'interpolate'
          ? w.map((x, i) => (i > 3 && i % 2 === 0 && typeof x === 'number' ? x * k : x))
          : w,
    kopya = l => {
      const k = Object.assign(JSON.parse(JSON.stringify(l)), { id: 'alt_' + l.id });
      k.paint[l.type + '-color'] = UYDU_ZEMIN[l.id] || UYDU_ZEMIN.yol;
      return k;
    },
    ALT = [],
    K = [];
  s.layers.forEach(l => {
    const P = (l.paint = l.paint || {});
    if (l.type === 'symbol') {
      if (/^(poi|housenumber|road_one_way)/.test(l.id) && !/^poi_onemli/.test(l.id)) return;
      // yol numarası levhaları görüntüde daha da erken kalkar
      if (/^highway-shield/.test(l.id)) l.maxzoom = 13.5;
      if (l['source-layer'] === 'place') P['text-color'] = '#ffffff';
      if (P['text-color'] && !/^highway-shield/.test(l.id)) {
        P['text-halo-color'] = 'rgba(8,13,20,.92)';
        P['text-halo-width'] = 1.7;
      }
      K.push(l);
      return;
    }
    if (/^(background|water|landcover_(wood|grass)|landuse_residential)$/.test(l.id)) ALT.push(kopya(l));
    if (l.type !== 'line') return;
    if (l['source-layer'] === 'boundary') {
      P['line-color'] = l.id === 'boundary_3' ? 'rgba(255,255,255,.45)' : 'rgba(255,240,200,.85)';
      K.push(l);
      return;
    }
    const m =
      /^(?:road|bridge|tunnel)_(motorway_link|motorway|trunk_primary|secondary_tertiary|link|minor|street|service_track)(_casing)?$/.exec(
        l.id
      );
    if (!m) return;
    if (!m[2]) ALT.push(kopya(l));
    const y = UYDU_YOL[m[1]],
      o = m[2] ? 0.7 : 1;
    P['line-color'] = m[2] ? 'rgba(0,0,0,.45)' : y[0];
    P['line-opacity'] = ['interpolate', ['linear'], ['zoom'], 12, y[1] * o, 14, y[2] * o, 15.5, y[3] * o];
    if (P['line-width'] != null) P['line-width'] = ince(P['line-width'], y[4]);
    delete P['line-dasharray'];
    K.push(l);
  });
  const g = (tileSize, maxzoom) => ({ type: 'raster', tiles: [ALTLIK.uydu[0]], tileSize, maxzoom }),
    kat = (id, ek) => Object.assign({ id, type: 'raster', source: id, paint: { 'raster-fade-duration': 150 } }, ek || {}),
    G_ = [kat('uydu0', { minzoom: 12.5 }), kat('uydu')];
  s.sources = Object.assign({}, s.sources, { uydu0: g(256, 13), uydu: g(256, 18) });
  ['arazi', 'tuz', 'tuz_kiyi'].forEach(k => delete s.sources[k]);
  /* normal modda, yüksek çözünürlüklü ekranda yakından iki kat keskin görüntü (güvenli modda yok: sunucu kotası ve internet) */
  if (RETINA && !HRT.keskinYok) {
    s.sources.uydu2 = g(128, 18);
    G_.push(kat('uydu2', { minzoom: 12 }));
  }
  s.layers = ALT.concat(G_, K);
  return s;
}
/* Harita parçalarında o kademede şehri de yazılan iller (birikerek): il adı ayrıca yazılınca "Kırıkkale" yan yana iki kez görünüyordu.
   7. kademeden sonra bütün il merkezleri şehir olarak yazılır, il adı gerekmez */
const IL_SEHIR = [
  [4, 5, 'Adana,Ankara,Konya,Bursa,Samsun,İzmir'],
  [5, 6, 'Antalya,Şanlıurfa,Gaziantep,Eskişehir,Kayseri,Trabzon'],
  [
    6,
    7,
    'Manisa,Tekirdağ,Afyonkarahisar,Karaman,Çanakkale,Denizli,Zonguldak,Bolu,Balıkesir,Kocaeli,Edirne,Uşak,Adıyaman,Amasya,Malatya,' +
      'Erzincan,Kilis,Sivas,Ordu,Kırıkkale,Ağrı,Diyarbakır,Van,Muş,Mardin,Batman,Kars,Erzurum'
  ]
];
function ilAdiTek(s) {
  const i = s.layers.findIndex(l => l.id === 'label_il');
  if (i < 0) return;
  const l = s.layers[i],
    A = [];
  s.layers.splice(
    i,
    1,
    ...IL_SEHIR.map(([z0, z1, ad]) => {
      A.push(...ad.split(','));
      return Object.assign({}, l, {
        id: 'label_il' + z0,
        minzoom: z0,
        maxzoom: z1,
        filter: ['all', l.filter, ['!', ['in', ['coalesce', ['get', 'name:tr'], ['get', 'name']], ['literal', A.slice()]]]]
      });
    })
  );
}
// Yüklenen stil dosyasını kullanılacak hâline getirir (vkStilKur). dis: dış kaynağın stili (yurt dışı; 030 vkDisBak)
function vkStilDuzelt(s, ad, dis) {
  /* dış kaynakta Türkçe ya da Latin harfli adı olmayan yer (Arapça, Gürcüce) yazılmaz; stildeki birkaç katman Türkçe ad yoksa doğrudan
     yerel yazıya düşüyordu. Kendi haritamızda o harflerin yazı dosyası zaten yoktur (030 trIstek) */
  s = JSON.parse(
    JSON.stringify(s)
      .split('["get","name:tr"],["get","name"]')
      .join('["get","name:tr"],["get","name:latin"],["get","name"]')
      .split('["get","name:latin"],["get","name"]]')
      .join(dis ? '["get","name:latin"]]' : '["get","name:latin"],["get","name"]]')
  );
  ilAdiTek(s);
  // yol numarası levhaları yakından (z14 ve üstü) güzergah çizgisinin altında yarım kalıyordu: yalnız uzaktan
  s.layers = s.layers.filter(l => !/^highway-shield.*_ay$/.test(l.id));
  if (ad === 'uydu') s = vkUyduStil(s);
  return dis ? s : yadEkle(s, ad !== 'gunduz');
}
/* Çizim harita kullanılamayan telefonda uydunun Türkçe yazıları (tuval karoları). z: yakınlık. Yerleşen yazılar bütün harita için bir
   kez hesaplanır (üst üste binmez, karo kenarında kesilmez): önce ülkeler ve büyük şehirler, sonra iller, denizler, ilçeler */
function yadYerlesim(z) {
  if (YAD.Z[z]) return YAD.Z[z];
  const D = 256 * 2 ** z,
    g = document.createElement('canvas').getContext('2d'),
    L_ = [],
    sira = [];
  yadListe().forEach(y => {
    if ((y.t === 'u' && z > 6) || (y.t === 'y' && z <= 6) || (y.t === '2' && z < 6) || (y.t === '3' && z < 8)) return;
    sira.push([y.t === 'u' || y.t === 'y' ? 0 : y.t === '1' ? 1 : y.t === 'd' ? 3 : y.t === '2' ? 4 : 6, y.ad, y.la, y.lo, y.t]);
  });
  if (z <= 7) sira.push([0, 'Türkiye', 39.05, 35.3, 'u']);
  try {
    ilceListe().forEach(i => {
      if (i.il ? z >= 5 : z >= 8) sira.push([i.il ? 2 : 5, i.ad, i.la, i.lo, i.il ? 'il' : 'ilce']);
    });
  } catch (_) {}
  sira.sort((a, b) => a[0] - b[0]);
  sira.forEach(([, ad, la, lo, t]) => {
    const [mx, my] = gMerc([la, lo]),
      ulke = t === 'u' || t === 'y',
      b = ulke ? Math.min(20, 11 + z) : t === 'd' ? 14 : t === 'il' || t === '1' ? 14 : 12.5,
      f = (ulke ? '800 ' : t === 'd' ? 'italic 600 ' : t === 'il' || t === '1' ? '700 ' : '600 ') + b + 'px ' + TV.F;
    g.font = f;
    const w = g.measureText(ad).width,
      o = { ad, x: mx * D, y: my * D, w, h: b + 4, f, t };
    if (L_.some(k => Math.abs(k.x - o.x) < (k.w + o.w) / 2 + 6 && Math.abs(k.y - o.y) < (k.h + o.h) / 2 + 2)) return;
    L_.push(o);
  });
  return (YAD.Z[z] = L_);
}
// Bir yazı: beyaz, koyu kenarlı (deniz mavi)
function yadYaz(g, o, x, y) {
  g.font = o.f;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 3.4;
  g.strokeStyle = 'rgba(8,13,20,.9)';
  g.strokeText(o.ad, x, y);
  g.fillStyle = o.t === 'd' ? '#b5d8fb' : '#fff';
  g.fillText(o.ad, x, y);
}
function yadKatman() {
  const K = L.GridLayer.extend({
    createTile(c, bitti) {
      const s = this.getTileSize(),
        r = Math.min(window.devicePixelRatio || 1, 3),
        cv = L.DomUtil.create('canvas', 'leaflet-tile'),
        g = cv.getContext('2d');
      cv.width = s.x * r;
      cv.height = s.y * r;
      g.scale(r, r);
      // hemen değil: ilk karolar sayfa betiği daha bitmeden istenir (ölçek ve ilçe listesi sonraki parçalardadır)
      setTimeout(() => {
        try {
          yadYerlesim(c.z).forEach(o => {
            const x = o.x - c.x * s.x,
              y = o.y - c.y * s.y;
            if (x + o.w / 2 + 4 > 0 && x - o.w / 2 - 4 < s.x && y + o.h > 0 && y - o.h < s.y) yadYaz(g, o, x, y);
          });
        } catch (_) {}
        bitti(null, cv);
      }, 0);
      return cv;
    }
  });
  return new K({ minZoom: 3, maxZoom: 10, zIndex: 7, updateWhenIdle: false, updateWhenZooming: false, keepBuffer: 2 });
}
