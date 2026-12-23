// ===== Yol tarifi: başlangıç/durak/varış (#ytUst), özet ve seçenekler (#ytAlt), adım adım sesli yönlendirme (#ytNav) =====
// Yol OSRM'den alınır (internet gerekir). Planlamada (body.ytAcik) üst ve alt katman haritanın üstüne biner; alt katman en az
// bilgi paneli kadar yüksektir (çekirdeğin --ph değişkeni), panel gizlenmez. Yönlendirmede (YT.nav) ikisi gizlenir, üst
// katmanın yerinde sıradaki manevra şeridi (#ytNav) görünür. Ekrana yazım yaz/htmlYaz ile, yalnız değer değişince.

// n: noktalar ({ad, ll} ya da {ben:1} = telefonun konumu) · R: bulunan yollar · sec: seçili yol · ly: yollar · lp: noktalar
// durum: '' (sonuç) | eksik | hesap | konum | cevrimdisi | hata | yok · sira/ac: süren hesabın numarası ve iptali
// oto: yol bulununca yönlendirme kendiliğinden başlar · takip: açılırken haritanın aracı izleyip izlemediği
const YT = {
  n: [
    { ad: 'Konumunuz', ben: 1 },
    { ad: '', ll: null }
  ],
  R: [],
  sec: 0,
  ly: L.layerGroup(),
  lp: L.layerGroup(),
  acik: false,
  durum: 'eksik',
  durumMetin: '',
  sira: 0,
  ac: null,
  oto: 0,
  takip: null,
  hepsi: false,
  renk: null,
  nav: false,
  w: null,
  son: null,
  izT: 0,
  sonT: null,
  wake: null,
  ben: null,
  bi: 0,
  kum: [],
  adimKum: [],
  sapma: 0,
  sonHesap: 0,
  soylendi: {}
};
// OSRM yön adları
const YT_YON = {
  left: 'sola',
  'slight left': 'hafif sola',
  'sharp left': 'keskin sola',
  right: 'sağa',
  'slight right': 'hafif sağa',
  'sharp right': 'keskin sağa',
  straight: 'düz',
  uturn: 'U dönüşü'
};
// Yol numarası tek yazılışla ("D 795;D785" → "D795"): aynı yol özette iki kez yazılıyordu (v259). Otoyol tabeladaki gibi: "O-5"
function yolNo(ref) {
  return String(ref || '')
    .split(';')[0]
    .trim()
    .replace(/^([A-ZÇĞİÖŞÜ]+)[\s.-]*(?=\d)/, (_, h) => (h === 'O' ? 'O-' : h));
}
// Bir adımın Türkçe talimatı, simgesi ve yol adı (OSRM adımı; _durak: ara durağa varış)
function ytMan(st) {
  st = st || {};
  const m = st.maneuver || {},
    md = m.modifier || '',
    t = m.type || '',
    yon = YT_YON[md] || '';
  const Yon = yon ? yon[0].toLocaleUpperCase('tr') + yon.slice(1) : '';
  const ref = yolNo(st.ref),
    name = String(st.name || '');
  const yol = (ref ? ref + (name ? ' (' + name + ')' : '') : name).slice(0, 80);
  let e;
  if (t === 'depart') e = 'Yola çıkın' + (yol ? ', ' + yol + ' üzerinden' : '');
  else if (t === 'arrive') e = st._durak ? st._durak + '. durağa ulaştınız' : 'Varış noktasına ulaştınız';
  else if (t === 'roundabout' || t === 'rotary' || t === 'roundabout turn')
    e = 'Göbekte ' + (m.exit ? m.exit + '. çıkıştan ' : '') + 'çıkın';
  else if (t === 'merge') e = Yon ? Yon + ' katılın' : 'Katılın';
  else if (t === 'on ramp') e = 'Bağlantı yoluna girin' + (yon && yon !== 'düz' ? ' (' + yon + ')' : '');
  else if (t === 'off ramp') e = 'Çıkıştan çıkın' + (yon && yon !== 'düz' ? ' (' + yon + ')' : '');
  else if (t === 'fork') e = 'Çatalda ' + (/left/.test(md) ? 'soldan' : /right/.test(md) ? 'sağdan' : 'düz') + ' devam edin';
  else if (t === 'end of road') e = yon ? 'Yolun sonunda ' + yon + ' dönün' : 'Yolun sonunda dönün';
  else if (t === 'continue' || t === 'new name') e = md === 'straight' || !yon ? 'Düz devam edin' : Yon + ' devam edin';
  else if (md === 'uturn') e = 'U dönüşü yapın';
  else e = yon && md !== 'straight' ? Yon + ' dönün' : 'Düz devam edin';
  const ikon =
    t === 'arrive'
      ? 'damali-bayrak'
      : t === 'depart'
        ? 'navigasyon'
        : /roundabout|rotary/.test(t)
          ? 'yenile'
          : md === 'uturn'
            ? 'sifirla'
            : /left/.test(md)
              ? 'don-sol'
              : /right/.test(md)
                ? 'don-sag'
                : 'ok-yukari';
  return { ik: ikon, e, yol: t === 'depart' || t === 'arrive' ? '' : yol };
}
// Mesafe yazımı (başka alanlar da kullanır; biçim sözleşmedir): 380 m · 4.2 km · 37 km
function kmYaz(m) {
  return m < 995 ? Math.round(m / 10) * 10 + ' m' : ondalik(m / 1000, m < 9950 ? 1 : 0) + ' km';
}
// Süre yazımı: 45 dk · 2 sa 5 dk
function sureY(s) {
  const d = Math.max(1, Math.round(s / 60));
  return d < 60 ? d + ' dk' : Math.floor(d / 60) + ' sa' + (d % 60 ? ' ' + (d % 60) + ' dk' : '');
}
// Tasarım rengini okur (harita tuvale çizer: CSS değişkeni doğrudan kullanılamaz)
function ytRenk(ad, yedek) {
  if (!YT.renk) YT.renk = {};
  if (!YT.renk[ad])
    try {
      YT.renk[ad] = getComputedStyle(document.documentElement).getPropertyValue(ad).trim() || yedek;
    } catch (_) {
      YT.renk[ad] = yedek;
    }
  return YT.renk[ad];
}

// ---------------------------------------------------------------- planlama ----------------------------------------------------------------
// Yol tarifini açar; hedef verilirse konumdan oraya hesaplar, verilmezse varış noktası seçimi açılır
function ytAc(hedef) {
  /* v237: güvenli modda yol telefonda, kendi yol ağımızla hesaplanır (515); dışarıya konum gitmez */
  document.querySelectorAll('.ov.open').forEach(ov => {
    if (!ov.hasAttribute('data-kalici')) pencereKapat(ov);
  });
  try {
    cekmeceKapat();
  } catch (_) {}
  try {
    if (OLC.on) olcBitir();
  } catch (_) {}
  if (hedef && hedef.ll) {
    if (YT.nav) ytNavDur();
    const b = hedef.bas && hedef.bas.ll; // başka bir yerden (asistan: "Çorum'dan Yozgat'a yol tarifi")
    YT.n = [
      b ? { ad: yerAdKisa(hedef.bas.ad) || 'Başlangıç', ll: [+b[0], +b[1]] } : { ad: 'Konumunuz', ben: 1 },
      { ad: yerAdKisa(hedef.ad) || 'Varış noktası', ll: [+hedef.ll[0], +hedef.ll[1]] }
    ];
    YT.hepsi = false;
  }
  const ilk = !YT.acik;
  if (ilk) {
    YT.acik = true;
    YT.takip = follow;
    follow = false;
    document.body.classList.add('ytAcik');
    gizle($('ytUst'), false);
    gizle($('ytAlt'), false);
    try {
      if (!map.hasLayer(YT.ly)) YT.ly.addTo(map);
      if (!map.hasLayer(YT.lp)) YT.lp.addTo(map);
    } catch (_) {}
    katCipler($('ytKat'), 'yt');
    geriEkle('yolTarifi', ytKapat);
  }
  ytUstCiz();
  if (YT.nav) return;
  ytHesapla();
  const eksik = YT.n.findIndex(x => !x.ben && !x.ll);
  if (ilk && eksik >= 0) ytNoktaSec(eksik);
}
// Yol tarifini kapatır: yönlendirme, süren hesap, katmanlar ve sayaçlar temizlenir; harita önceki izleme durumuna döner
function ytKapat() {
  if (!YT.acik) return;
  YT.acik = false;
  ytNavDur();
  YT.sira++;
  try {
    if (YT.ac) YT.ac.abort();
  } catch (_) {}
  YT.ac = null;
  YT.oto = 0;
  document.body.classList.remove('ytAcik');
  gizle($('ytUst'), true);
  gizle($('ytAlt'), true);
  YT.ly.clearLayers();
  YT.lp.clearLayers();
  YT.R = [];
  poiCiz(); // haritadaki yerler yeniden güzergahınkiler olur (470)
  geriSil('yolTarifi');
  if (ARA.secim && pencereAcikMi('ovAra')) pencereKapat('ovAra');
  if (YT.takip && watchId != null) {
    const b = $('bOrtala');
    if (b) b.click();
  } else if (YT.takip != null) follow = YT.takip;
  YT.takip = null;
}
// Yol tarifi şeritlerinin (noktalar #ytUst, yönlendirme #ytNav) haritaya taşan boyu: 3+ noktada ya da uzun talimatta
// başlık ve güzergah şeridinden uzun olurlar. Harita üstü katmanlar onun altından başlasın diye #mapw'ye --yt-ust olarak
// yazılır (30-cati.css); şeritler gizliyken 0
function ytUstOlc() {
  const m = $('mapw');
  if (!m) return;
  const ust = m.getBoundingClientRect().top;
  let t = 0;
  ['ytUst', 'ytNav'].forEach(id => {
    const u = $(id);
    if (u && !u.hidden) t = Math.max(t, Math.round(u.getBoundingClientRect().bottom - ust));
  });
  const v = t + 'px';
  if (m.style.getPropertyValue('--yt-ust') !== v) {
    m.style.setProperty('--yt-ust', v);
    // "Notu aç" bandı (20-pencere.css) şeridin altında dursun: şeridin pencereye göre alt kenarı
    olcuYaz('--yt-alt-y', (t ? Math.round(ust + t) : 0) + 'px');
  }
}
try {
  const ro = new ResizeObserver(ytUstOlc);
  ro.observe($('ytUst'));
  ro.observe($('ytNav'));
} catch (_) {}
// Üst katmandaki noktalar (dörtten çok noktada ara duraklar tek satırda toplanır)
function ytUstCiz() {
  const N = YT.n,
    son = N.length - 1,
    kisa = N.length > 3 && !YT.hepsi;
  let h = '';
  N.forEach((x, i) => {
    if (kisa && i > 0 && i < son) {
      if (i === 1)
        h +=
          '<div class="yt-nokta" role="listitem"><span class="yt-nokta-ik">' +
          ik('uc-nokta') +
          '</span><button type="button" class="yt-alan" data-is="hepsi" aria-expanded="false"><span class="kes">' +
          (son - 1) +
          ' ara durak · göster</span></button></div>';
      return;
    }
    const rol = i === 0 ? 'Başlangıç' : i === son ? 'Varış' : i + '. durak';
    const ad_ = x.ben ? 'Konumunuz' : x.ll ? x.ad || 'Seçilen nokta' : '';
    const bos = i === 0 ? 'Başlangıç seçin' : i === son ? 'Varış noktası seçin' : 'Durak seçin';
    h +=
      '<div class="yt-nokta" role="listitem"><span class="yt-nokta-ik ' +
      (i === 0 ? 'bas' : i === son ? 'son' : 'ara') +
      '">' +
      (i === 0 ? ik('konumum') : i === son ? ik('damali-bayrak') : '<b>' + i + '</b>') +
      '</span><button type="button" class="yt-alan' +
      (ad_ ? '' : ' bos') +
      '" data-is="sec" data-no="' +
      i +
      '" aria-label="' +
      rol +
      ': ' +
      esc(ad_ || 'seçilmedi') +
      '"><span class="kes">' +
      esc(ad_ || bos) +
      '</span></button>' +
      (i > 0 && i < son
        ? '<button type="button" class="dugme-ik" data-is="sil" data-no="' +
          i +
          '" aria-label="' +
          rol +
          ' kaldır">' +
          ik('kapat') +
          '</button>'
        : '') +
      '</div>';
  });
  htmlYaz($('ytNok'), h);
  $('ytEkle').disabled = N.length >= 10;
}
// Üst katmana dokunuş: nokta seç, ara durağı kaldır, toplanmış durakları aç
function ytUstTikla(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const i = +b.dataset.no;
  if (b.dataset.is === 'sec') ytNoktaSec(i);
  else if (b.dataset.is === 'sil') {
    YT.n.splice(i, 1);
    YT.oto = 0;
    ytUstCiz();
    ytHesapla();
  } else if (b.dataset.is === 'hepsi') {
    YT.hepsi = true;
    ytUstCiz();
  }
}
// Bir noktayı Ara penceresinden seçtirir
function ytNoktaSec(i) {
  if (i < 0 || i >= YT.n.length) return;
  const son = YT.n.length - 1;
  araSec(i === 0 ? 'Başlangıç noktası' : i === son ? 'Varış noktası' : i + '. durak', x => {
    if (!YT.acik) return;
    YT.n[i] = x;
    YT.oto = 0;
    ytUstCiz();
    ytHesapla();
  });
}
// "+": yeni durak (varıştan önce) seçtirir
function ytEkleSec() {
  if (YT.n.length >= 10) return;
  araSec('Durak ekle', x => {
    if (YT.acik) ytDurakEkle(x);
  });
}
// Varıştan önce durak ekler ve yolu yeniden hesaplar (yönlendirme sürüyorsa yeni yolla devam eder)
function ytDurakEkle(x) {
  if (!x || (!x.ll && !x.ben)) return;
  if (YT.n.length >= 10) {
    toast('En çok 8 ara durak eklenebilir');
    return;
  }
  const nav = YT.nav;
  if (nav) ytGecilenAt();
  YT.n.splice(YT.n.length - 1, 0, x.ben ? { ad: 'Konumunuz', ben: 1 } : { ad: yerAdKisa(x.ad) || 'Durak', ll: [+x.ll[0], +x.ll[1]] });
  ytUstCiz();
  ytHesapla().then(ok => {
    if (ok && nav && YT.nav) ytNavBasla(true);
  });
  toast('Durak eklendi: ' + (x.ben ? 'Konumunuz' : yerAdKisa(x.ad) || 'Durak'));
}
/* Giderken yeniden hesaptan önce: başlangıç bulunulan yerdir, geçilen duraklar düşer. v258'de giderken eklenen durak yolu geçilmiş durağa geri
   götürüyordu. Geçilen durağın işareti silinir: hesap yapılamazsa eski yol sürer, sonraki hesapta bir daha sayılmaz */
function ytGecilenAt() {
  const s = YT.R[YT.sec];
  let gec = 0;
  (s ? s.st : []).forEach((st, i) => {
    if (!st._durak || st._gec || YT.adimKum[i] > YT.yer + 30) return;
    st._gec = 1;
    gec++;
  });
  YT.n.splice(0, 1 + gec, { ad: 'Konumunuz', ben: 1 });
}
// Başlangıç ile varışı (duraklar dâhil bütün sırayı) ters çevirir
function ytDegistir() {
  if (YT.nav) return;
  YT.n.reverse();
  YT.oto = 0;
  ytUstCiz();
  ytHesapla();
}
/* Telefonun konumu: taze konumların en yenisi (biten yönlendirmenin son konumu, haritanınkinden iki dakika geride kalabiliyordu), yoksa tek
   seferlik konum isteği, o da olmazsa son bilinen konum (eski: 1) */
async function ytBenKonum() {
  const ben = watchId != null && lastFix, // izleyen telefonda lastFix konvoyun yeridir: yol tarifi komutanı konvoyun yanından başlatıyordu (v259)
    son = [YT.son && [YT.son.ll, YT.son.t], ben && [ben, lastFixT || 0], GM.ll && [GM.ll, GM.t]]
      .filter(x => x && Date.now() - x[1] < 120000)
      .sort((a, b) => b[1] - a[1])[0];
  if (son) return { ll: son[0].slice() };
  try {
    const p = await new Promise((ok, no) =>
      navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 })
    );
    return { ll: [p.coords.latitude, p.coords.longitude] };
  } catch (e) {
    if (e && e.code === 1) konumKapaliYaz(true); // izin kapalı: kartta "Konumu aç" (302)
  }
  let eski = ben;
  try {
    eski = eski || GM.ll;
  } catch (_) {}
  return eski ? { ll: eski.slice(), eski: 1 } : null;
}
// OSRM yolunu iç biçime çevirir (geometri [enlem, boylam]; süre kamyon payıyla ×1,12; ara durak varışları işaretli)
function ytYolNesne(rt) {
  try {
    const g = rt.geometry.coordinates.map(c => [+c[1], +c[0]]);
    if (g.length < 2) return null;
    const legs = rt.legs || [];
    legs.forEach((l, li) =>
      (l.steps || []).forEach(s => {
        if (li < legs.length - 1 && s.maneuver && s.maneuver.type === 'arrive') s._durak = li + 1;
      })
    );
    const st = legs.flatMap(l => l.steps || []);
    const via = [
      ...new Set(
        st
          .filter(s => s.distance > 8000)
          .map(s => yolNo(s.ref) || s.name)
          .filter(Boolean)
      )
    ]
      .slice(0, 2)
      .join(', ')
      .slice(0, 80);
    return { d: +rt.distance || 0, s: (+rt.duration || 0) * 1.12, g, st, via };
  } catch (_) {
    return null;
  }
}
// Yolu hesaplar; yeni hesap başlayınca eskisi iptal olur, geç gelen eski yanıt yazılmaz. Yol bulunduysa true döner.
async function ytHesapla() {
  const no = ++YT.sira;
  try {
    if (YT.ac) YT.ac.abort();
  } catch (_) {}
  YT.ac = null;
  if (!YT.nav) {
    YT.R = [];
    YT.ly.clearLayers();
    ytPinCiz();
  }
  if (YT.n.some(x => !x.ben && !x.ll)) {
    ytDurum('eksik');
    return false;
  }
  /* güvenli modda ve internet yokken yol telefonda kendi yol ağımızla hesaplanır (515) */
  const yerel = GUV || navigator.onLine === false;
  const benVar = YT.n.some(x => x.ben);
  ytDurum('hesap', benVar ? 'Konumunuz alınıyor…' : '');
  for (const x of YT.n)
    if (x.ben) {
      const b = await ytBenKonum();
      if (no !== YT.sira) return false;
      if (!b) {
        ytDurum('konum');
        return false;
      }
      if (b.eski) toast('Güncel konum alınamadı; son bilinen konum başlangıç alındı');
      x.ll = b.ll;
    }
  if (benVar) {
    if (!YT.nav) ytPinCiz();
    ytDurum('hesap');
  }
  const P = YT.n.map(x => x.ll);
  const ac = (YT.ac = new AbortController()),
    zt = setTimeout(() => ac.abort(), 15000);
  let j;
  try {
    if (yerel) {
      ytDurum('hesap', 'Yol telefonda hesaplanıyor…');
      j = await yaYol(P, { secenek: 1 });
    } else {
      const r = await fetch(
        'https://router.project-osrm.org/route/v1/driving/' +
          P.map(p => (+p[1]).toFixed(5) + ',' + (+p[0]).toFixed(5)).join(';') +
          '?overview=full&geometries=geojson&steps=true' +
          (P.length === 2 ? '&alternatives=3' : ''),
        { signal: ac.signal }
      );
      j = await r.json();
    }
  } catch (_) {
    j = null;
  } finally {
    clearTimeout(zt);
  }
  if (no !== YT.sira) return false;
  YT.ac = null;
  if (!j) {
    ytDurum(navigator.onLine === false ? 'cevrimdisi' : 'hata');
    return false;
  }
  const R_ = (Array.isArray(j.routes) ? j.routes : []).map(ytYolNesne).filter(Boolean);
  if (!R_.length) {
    ytDurum('yok');
    return false;
  }
  YT.R = R_;
  YT.sec = 0;
  ytDurum('');
  ytCiz(!YT.nav);
  if (YT.oto && !YT.nav) {
    YT.oto = 0;
    ytNavBasla();
  }
  return true;
}
// Yolları, süre balonlarını ve noktaları çizer; istenirse haritayı üst ve alt katmanın arasına sığdırır
function ytCiz(sigdir) {
  YT.ly.clearLayers();
  poiCiz(); // bu yolun üstündeki yerler (470)
  poiGetir();
  const R_ = YT.R,
    s = R_[YT.sec];
  const mavi = ytRenk('--mavi', '#8abaf0'),
    zemin = ytRenk('--zemin', '#070b13'),
    soluk = ytRenk('--yazi-3', '#9ca08d');
  R_.forEach((rt, i) => {
    if (i === YT.sec) return;
    const l = L.polyline(rt.g, { color: soluk, weight: 6, opacity: 0.8 });
    l.on('click', () => ytSec(i));
    YT.ly.addLayer(l);
  });
  if (s) {
    YT.ly.addLayer(L.polyline(s.g, { color: zemin, weight: 10, opacity: 0.9, interactive: false }));
    YT.ly.addLayer(L.polyline(s.g, { color: mavi, weight: 6, opacity: 1, interactive: false }));
  }
  R_.forEach((rt, i) => {
    const m = rt.g[Math.floor(rt.g.length * (i === 0 ? 0.45 : 0.6))];
    if (!m) return;
    const mk = L.marker(m, {
      icon: L.divIcon({
        className: '',
        iconSize: [0, 0],
        html: '<div class="yt-balon' + (i === YT.sec ? ' on' : '') + '">' + sureY(rt.s) + '</div>'
      }),
      zIndexOffset: i === YT.sec ? 1200 : 1100,
      keyboard: false
    });
    mk.on('click', () => ytSec(i));
    YT.ly.addLayer(mk);
  });
  ytPinCiz();
  if (s && sigdir) ytSigdir(s.g);
}
// Başlangıç, durak ve varış işaretleri
function ytPinCiz() {
  YT.lp.clearLayers();
  const son = YT.n.length - 1;
  YT.n.forEach((x, i) => {
    if (!x.ll) return;
    const tur = i === 0 ? 'bas' : i === son ? 'son' : 'ara';
    YT.lp.addLayer(
      L.marker(x.ll, {
        icon: L.divIcon({
          className: '',
          iconSize: [0, 0],
          html: '<div class="yt-pin ' + tur + '">' + (i === 0 ? '' : i === son ? ik('bayrak') : '<b>' + i + '</b>') + '</div>'
        }),
        zIndexOffset: 1300,
        interactive: false,
        keyboard: false
      })
    );
  });
}
// Haritayı yola sığdırır; üst ve alt katmanın kapladığı yer boşluk sayılır
function ytSigdir(g) {
  try {
    const mr = map.getContainer().getBoundingClientRect(),
      u = $('ytUst').getBoundingClientRect(),
      a = $('ytAlt').getBoundingClientRect();
    let ust = Math.max(0, u.bottom - mr.top) + 24,
      alt = Math.max(0, mr.bottom - a.top) + 24;
    if (mr.height - ust - alt < 96) ust = alt = 24;
    map.fitBounds(L.latLngBounds(g), { paddingTopLeft: [24, ust], paddingBottomRight: [70, alt], maxZoom: 16 });
  } catch (_) {}
}
// Seçenek yollardan birini seçer
function ytSec(i) {
  if (!YT.R[i] || i === YT.sec) return;
  YT.sec = i;
  ytCiz(false);
  ytOzet();
}
// Özet alanının durumunu değiştirir
function ytDurum(d, metin) {
  YT.durum = d;
  YT.durumMetin = metin || '';
  ytOzet();
}
// Alt katmanın özeti: duruma göre seçim çağrısı, hesaplanıyor, hata türleri ya da süre, seçenekler ve eylemler
function ytOzet() {
  const d = YT.durum,
    s = YT.R[YT.sec],
    N = YT.n;
  const yeniden = '<button type="button" class="dugme" data-is="yeniden">' + ik('yenile') + 'Yeniden dene</button>';
  let h = '',
    durum = '';
  if (d === 'eksik') {
    const i = N.findIndex(x => !x.ben && !x.ll),
      son = i === N.length - 1;
    h =
      '<div class="bos-durum">' +
      ik('damali-bayrak') +
      '<b>' +
      (i === 0 ? 'Nereden başlıyorsunuz?' : son ? 'Nereye gitmek istiyorsunuz?' : 'Durağı seçin') +
      '</b><span>Kontrol noktası, il, ilçe, köy ya da adres arayıp seçin.</span><button type="button" class="dugme ana" data-is="noktaSec" data-no="' +
      i +
      '">' +
      ik('ara') +
      (i === 0 ? 'Başlangıç seç' : son ? 'Varış noktası seç' : 'Durak seç') +
      '</button></div>';
    durum = 'Nokta seçilmedi';
  } else if (d === 'hesap') {
    h = '<div class="bos-durum"><span class="donen"></span><span>' + (YT.durumMetin || 'Yol hesaplanıyor…') + '</span></div>';
    durum = 'Yol hesaplanıyor';
  } else if (d === 'konum') {
    const kapali = konumKapaliMi();
    h =
      '<div class="bildiri uyari">' +
      ik('konum') +
      '<div><b>' +
      (kapali ? 'Konum kapalı.</b> Açın' : 'Konumunuz alınamadı.</b> Açık alanda yeniden deneyin') +
      ' ya da başlangıç noktasını arayıp seçin.</div></div>' +
      '<div class="eylemler ub-3">' +
      (kapali ? '<button type="button" class="dugme ana" data-is="konumAc">' + ik('konum') + 'Konumu aç</button>' : yeniden) +
      '<button type="button" class="dugme" data-is="noktaSec" data-no="0">Başlangıç seç</button></div>';
    durum = 'Konum alınamadı';
  } else if (d === 'cevrimdisi') {
    h =
      '<div class="bildiri uyari">' +
      ik('wifi-yok') +
      '<div><b>Bağlantı yok.</b> Yol tarifi için internet gerekir; bağlantı gelince yeniden deneyin.<div class="ub-3">' +
      yeniden +
      '</div></div></div>';
    durum = 'Bağlantı yok';
  } else if (d === 'hata') {
    h =
      '<div class="bildiri tehlike">' +
      ik('hata') +
      '<div><b>Yol hesaplanamadı.</b> Yol tarifi sunucusu yanıt vermedi.<div class="ub-3">' +
      yeniden +
      '</div></div></div>';
    durum = 'Yol hesaplanamadı';
  } else if (d === 'yok') {
    h =
      '<div class="bildiri uyari">' +
      ik('uyari') +
      '<div><b>Yol bulunamadı.</b> Bu noktalar arasında araçla gidilebilecek bir yol yok; noktaları değiştirip yeniden deneyin.</div></div>';
    durum = 'Yol bulunamadı';
  } else if (s) {
    h =
      '<div class="yt-sure"><b>' +
      sureY(s.s) +
      '</b><span>' +
      kmYaz(s.d) +
      ' · varış ' +
      hm(Date.now() + s.s * 1000) +
      '</span></div>' +
      (s.via ? '<p class="dipnot kes">' + esc(s.via) + ' üzerinden</p>' : '');
    if (YT.R.length > 1)
      h +=
        '<div class="liste ub-3" role="group" aria-label="Yol seçenekleri">' +
        YT.R.map(
          (r, i) =>
            '<button type="button" class="satir sikisik' +
            (i === YT.sec ? ' secili' : '') +
            '" data-is="alt" data-no="' +
            i +
            '" aria-pressed="' +
            (i === YT.sec) +
            '"><span class="satir-govde"><span class="satir-ad">' +
            sureY(r.s) +
            '</span><span class="satir-alt kes">' +
            kmYaz(r.d) +
            (r.via ? ' · ' + esc(r.via) : '') +
            '</span></span>' +
            (i === YT.sec ? ik('onay', 'ton-yazi vurgu') : '') +
            '</button>'
        ).join('') +
        '</div>';
    h +=
      '<div class="eylemler ub-3"><button type="button" class="dugme olumlu" data-is="basla">' +
      ik('oynat') +
      'Başla</button><button type="button" class="dugme" data-is="kaydet" aria-label="Plana kaydet">' +
      ik('kaydet') +
      'Kaydet</button><button type="button" class="dugme" data-is="paylas">' +
      ik('paylas') +
      'Paylaş</button></div><details class="acilir ub-3" id="ytAdim"><summary>Adım adım tarif · ' +
      s.st.length +
      ' adım</summary><div class="acilir-ic" id="ytAdimIc"></div></details>';
    durum = sureY(s.s) + ', ' + kmYaz(s.d);
  }
  htmlYaz($('ytOzet'), h);
  yaz($('ytDurum'), durum);
  gizle($('ytDurakBol'), !(d === '' && s));
}
// Adım listesi (açılınca bir kez çizilir)
function ytAdimCiz(e) {
  if (!e.target || e.target.id !== 'ytAdim' || !e.target.open) return;
  const s = YT.R[YT.sec],
    el = $('ytAdimIc');
  if (!s || !el || el.childElementCount) return;
  el.innerHTML =
    '<div class="liste yalin uzun">' +
    s.st
      .map(st => {
        const m = ytMan(st);
        return (
          '<div class="satir sikisik"><span class="satir-ik">' +
          ik(m.ik) +
          '</span><span class="satir-govde"><span class="satir-ad">' +
          esc(m.e) +
          '</span>' +
          (m.yol ? '<span class="satir-alt kes">' + esc(m.yol) + '</span>' : '') +
          '</span>' +
          (st.distance > 0 ? '<span class="satir-deger">' + kmYaz(st.distance) + '</span>' : '') +
          '</div>'
        );
      })
      .join('') +
    '</div>';
}
// Özet alanına dokunuş
function ytOzetTikla(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'yeniden') ytHesapla();
  else if (is === 'konumAc') konumIzinYardim();
  else if (is === 'noktaSec') ytNoktaSec(+b.dataset.no);
  else if (is === 'alt') ytSec(+b.dataset.no);
  else if (is === 'basla') ytNavBasla();
  else if (is === 'kaydet') ytPlanaKaydet();
  else if (is === 'paylas') ytPaylas();
}
// Noktaları plan olarak düzenleyiciye aktarır (kaydetmek kullanıcıya kalır)
function ytPlanaKaydet() {
  const p = plYeni(),
    adlar = YT.n.map((x, i) => (x.ben ? 'Başlangıç' : yerAdKisa(x.ad) || 'Nokta ' + (i + 1)));
  p.ad = adlar.join(' → ').slice(0, 80);
  p.n = YT.n.map((x, i) => ({ ad: adlar[i], ll: x.ll ? x.ll.slice() : null }));
  ytKapat();
  pencereAc('ovPlan');
  plDuzen(p);
  toast('Plan olarak düzenleyip kaydedebilirsiniz');
}
// Yol tarifini bağlantı olarak paylaşır (Google Haritalar adresi)
function ytPaylas() {
  const son = YT.n[YT.n.length - 1],
    ara = YT.n.slice(1, -1).filter(x => x.ll);
  if (!son || !son.ll) return;
  paylas(
    (yerAdKisa(son.ad) || 'Varış') +
      ' – yol tarifi:\nhttps://www.google.com/maps/dir/?api=1&destination=' +
      son.ll[0] +
      ',' +
      son.ll[1] +
      (ara.length ? '&waypoints=' + ara.map(x => x.ll[0] + ',' + x.ll[1]).join('%7C') : '') +
      '&travelmode=driving'
  );
}

// ---------------------------------------------------------------- sesli yönlendirme ----------------------------------------------------------------
/* Adımların çizgide bittiği yerler (m): sonraki manevranın yeri. Adım uzunluklarının toplamı değildir: çizginin yola bağlanan uçları (515)
   adımlarda yoktur; yoldan 583 m içeride başlayınca "370 metre sonra sağa dönün" 952 m kala söyleniyor, dönüş hiç söylenmiyordu (v259) */
function ytAdimYerleri(s) {
  const K = YT.kum,
    top = K[K.length - 1];
  let b = 0;
  return s.st.map((st, i) => {
    const l = ((s.st[i + 1] || {}).maneuver || {}).location;
    if (!l) return top;
    const m = [+l[1], +l[0]],
      uz = +st.distance || 0,
      en = K[b] + uz * 1.3 + 3000; // aynı yerden ikinci geçişe atlanmasın
    let d = 1e12,
      k = b;
    for (let j = b; j < K.length && K[j] <= en; j++) {
      const x = hav(s.g[j], m);
      if (x < d) {
        d = x;
        k = j;
        if (x < 3) break;
      }
    }
    if (d > 60) for (k = b; k < K.length - 1 && K[k] < K[b] + uz;) k++;
    b = k;
    return K[k];
  });
}
// Yönlendirmeyi başlatır (sessiz: yeniden hesaplamadan sonra "başladı" yeniden söylenmez)
function ytNavBasla(sessiz) {
  const s = YT.R[YT.sec];
  if (!s || !YT.acik) return;
  let c = 0;
  YT.kum = [0];
  for (let i = 1; i < s.g.length; i++) {
    c += hav(s.g[i - 1], s.g[i]);
    YT.kum.push(c);
  }
  let a = 0;
  YT.adimKum = ytAdimYerleri(s);
  YT.adimSn = s.st.map(st => (a += +st.duration || 0));
  YT.soylendi = {};
  YT.sapma = 0;
  YT.bi = 0;
  YT.yer = 0;
  if (!YT.nav) {
    YT.nav = true;
    gizle($('ytUst'), true);
    gizle($('ytAlt'), true);
    gizle($('ytNav'), false);
    document.body.classList.add('ytYolda');
    follow = true;
    gizle($('bOrtala'), true);
    ytUyanik();
    if (watchId == null) ytIzle();
    ytYokla();
    geriEkle('ytNav', () => ytNavDur());
  }
  if (!sessiz) soyle('Yol tarifi başladı. ' + sureY(s.s) + ', ' + kmYaz(s.d));
  const k = ytKonum();
  ytNavGun(k ? k.ll : YT.n[0].ll, k ? k.sp : null);
}
// Yönlendirmeyi durdurur; yol tarifi açıksa planlama görünümüne döner
function ytNavDur() {
  if (!YT.nav) return;
  YT.nav = false;
  clearTimeout(YT.izT);
  if (YT.w != null) {
    try {
      konumBirak(YT.w);
    } catch (_) {}
    YT.w = null;
  }
  YT.son = null;
  if (YT.wake) {
    try {
      YT.wake.release();
    } catch (_) {}
    YT.wake = null;
  }
  if (YT.ben) {
    try {
      map.removeLayer(YT.ben);
    } catch (_) {}
    YT.ben = null;
  }
  gizle($('ytNav'), true);
  document.body.classList.remove('ytYolda');
  geriSil('ytNav');
  if (YT.acik) {
    follow = false;
    gizle($('ytUst'), false);
    gizle($('ytAlt'), false);
    ytOzet();
    const s = YT.R[YT.sec];
    if (s) ytSigdir(s.g);
  }
}
// "Bitir"
function ytBitir() {
  ytNavDur();
  soyle('Yol tarifi bitti');
}
// Yönlendirmenin konum kaynağı: intikal takibi, kendi izleme, ya da haritanın konum izlemesi (taze olanı)
function ytKonum() {
  if (watchId != null && lastFix) return { ll: lastFix, sp: speed };
  if (YT.son && Date.now() - YT.son.t < 20000) return YT.son;
  try {
    if (GM.ll && Date.now() - GM.t < 20000) return { ll: GM.ll, sp: GM.sp };
  } catch (_) {}
  return null;
}
// İntikal takibi yokken yönlendirmenin kendi konum izlemesi
function ytIzle() {
  if (YT.w != null) return;
  try {
    YT.w = konumIzle(
      p => {
        YT.son = { ll: [p.coords.latitude, p.coords.longitude], sp: p.coords.speed, t: Date.now() };
        ytNavGun(YT.son.ll, YT.son.sp);
      },
      () => {}
    );
  } catch (_) {}
}
// İntikal takibi sürerken onun konumunu 2 sn'de bir okur (takip başlarsa kendi izleme bırakılır)
function ytYokla() {
  clearTimeout(YT.izT);
  if (!YT.nav) return;
  YT.izT = setTimeout(ytYokla, 2000);
  if (watchId != null) {
    if (YT.w != null) {
      try {
        konumBirak(YT.w);
      } catch (_) {}
      YT.w = null;
    }
    const t = lastFixT || lastFix;
    if (lastFix && t !== YT.sonT) {
      YT.sonT = t;
      ytNavGun(lastFix, speed);
    }
  } else if (YT.w == null) ytIzle();
}
// Ekran açık kalsın (takibin kilidi yoksa kendi kilidi; sayfa yeniden görünür olunca yenilenir)
async function ytUyanik() {
  if (!YT.nav || document.hidden) return;
  try {
    if ((wake && wake.released === false) || (YT.wake && YT.wake.released === false)) return;
    YT.wake = await navigator.wakeLock.request('screen');
  } catch (_) {}
}
// Yönlendirmede telefonun yeri (takip yokken; takipte harita aracı zaten çizer)
function ytBenCiz(ll) {
  if (watchId != null) {
    if (YT.ben) {
      try {
        map.removeLayer(YT.ben);
      } catch (_) {}
      YT.ben = null;
    }
    return;
  }
  if (YT.ben) YT.ben.setLatLng(ll);
  else
    YT.ben = L.marker(ll, {
      icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="yt-ben"></div>' }),
      zIndexOffset: 1500,
      interactive: false,
      keyboard: false
    }).addTo(map);
}
// Yeni konumla sıradaki manevrayı, kalan yolu ve varış saatini yazar; zamanı gelince söyler; yoldan çıkılırsa yeniden hesaplar
function ytNavGun(ll, sp) {
  if (!YT.nav || !ll) return;
  const s = YT.R[YT.sec];
  if (!s) return;
  /* Yer, çizginin en yakın köşesi değil en yakın parçasıdır (v259): telefondaki yol ağında düz yolun köşeleri kilometrelerce aralıklıdır, köşeye
     bakılınca yolun üstündeyken 13 kez "Rotadan çıktınız" deniyor, dönüş 400 m erken söyleniyordu. Aynı yoldan dönen çizgide ileri giden yer
     yeğlenir (geriye atlama puanı artırır) */
  const g = s.g,
    kx = Math.cos((ll[0] * Math.PI) / 180);
  let bi = YT.bi,
    bd = 1e12,
    bp = 1e12,
    kum = YT.yer;
  const tara = (a, b) => {
    for (let i = Math.max(1, a); i < b; i++) {
      const p = g[i - 1],
        q = g[i],
        dx = (q[1] - p[1]) * kx,
        dy = q[0] - p[0],
        u = dx * dx + dy * dy,
        t = u ? Math.max(0, Math.min(1, ((ll[1] - p[1]) * kx * dx + (ll[0] - p[0]) * dy) / u)) : 0,
        d = hav([p[0] + dy * t, p[1] + (q[1] - p[1]) * t], ll),
        k = YT.kum[i - 1] + t * (YT.kum[i] - YT.kum[i - 1]),
        puan = d + Math.min(100, k < YT.yer ? (YT.yer - k) * 0.5 : (k - YT.yer) * 0.02);
      if (puan < bp) {
        bp = puan;
        bd = d;
        bi = i;
        kum = k;
      }
    }
  };
  tara(YT.bi - 30, Math.min(g.length, YT.bi + 300));
  if (bd > 150) tara(1, g.length);
  YT.bi = bi;
  YT.yer = kum;
  const kalan = YT.kum[YT.kum.length - 1] - kum;
  ytBenCiz(ll);
  if (watchId == null && follow)
    try {
      map.setView(ll, Math.max(map.getZoom(), 15), { animate: true });
    } catch (_) {}
  if (bd > 120) {
    if (++YT.sapma >= 3 && Date.now() - YT.sonHesap > 20000) {
      YT.sapma = 0;
      YT.sonHesap = Date.now();
      soyle('Rotadan çıktınız, yeniden hesaplanıyor');
      yaz($('ytNavTal'), 'Yol yeniden hesaplanıyor…');
      ytGecilenAt();
      ytUstCiz();
      ytHesapla().then(ok => {
        if (ok && YT.nav) ytNavBasla(true);
        else if (YT.nav) toast('Yol yeniden hesaplanamadı; eski yol izleniyor');
      });
      return;
    }
  } else YT.sapma = 0;
  let ai = YT.adimKum.findIndex(x => x > kum + 5);
  if (ai < 0) ai = s.st.length - 1;
  const st = s.st[Math.min(ai + 1, s.st.length - 1)],
    m = ytMan(st),
    mes = Math.max(0, YT.adimKum[ai] - kum),
    varan = !!(st && st.maneuver && st.maneuver.type === 'arrive'),
    // yolu olmayan yerdeki durak ve varış: yolun ona en yakın yerine gelince varılmış sayılır (515 bag)
    varM = Math.max(40, Math.min((st && st.bag) || 0, 400) + 25),
    uc = !varan ? '' : st._durak ? st._durak + '. durak' : 'varış noktası',
    son = varan && !st._durak;
  htmlYaz($('ytNavIk'), ik(m.ik));
  yaz($('ytNavMes'), kmYaz(mes));
  yaz($('ytNavTal'), uc && mes > varM ? uc[0].toLocaleUpperCase('tr') + uc.slice(1) : m.e);
  yaz($('ytNavYol'), m.yol);
  gizle($('ytNavYol'), !m.yol);
  /* varış saati yolun kalan süresinden: o anki hızdan hesaplanınca üç dakikada 13.42 ile 17.17 arasında oynuyordu (v259) */
  const T = YT.adimSn,
    top = T[T.length - 1],
    bas = ai ? YT.adimKum[ai - 1] : 0,
    pay = Math.min(1, mes / Math.max(1, YT.adimKum[ai] - bas)),
    sn = top ? ((top - T[ai] + (T[ai] - (ai ? T[ai - 1] : 0)) * pay) * s.s) / top : kalan / Math.max(8, s.d / s.s || 0);
  yaz($('ytNavKalan'), kmYaz(kalan) + ' kaldı · varış ' + hm(Date.now() + sn * 1000));
  const anah = String(ai);
  // dönüş sözü (yol adıyla) yaklaşırken önceden üretilir: zamanı gelince hemen söylenir (160 sesHazirla)
  if (mes < 1500 && mes > 120 && !varan && !YT.soylendi[anah + 'h']) {
    YT.soylendi[anah + 'h'] = 1;
    sesHazirla(m.e + (m.yol ? ', ' + m.yol : '')).catch(() => {});
  }
  if (mes < 600 && mes > 250 && !YT.soylendi[anah + 'u']) {
    YT.soylendi[anah + 'u'] = 1;
    soyle(Math.round(mes / 10) * 10 + ' metre sonra ' + (uc || m.e));
  }
  if (mes <= (varan ? varM : 120) && !son && !YT.soylendi[anah + 'y']) {
    YT.soylendi[anah + 'y'] = 1;
    soyle(m.e + (m.yol ? ', ' + m.yol : ''));
  }
  const yakin = hav(ll, g[g.length - 1]) < 60; // başka yoldan gelindiyse; bölünmüş yolun karşı yakasından geçerken varılmış sayılmaz
  if ((son && mes < varM) || (yakin && (kalan < 400 || (sp != null && sp < 1.5 && kum > 500)))) {
    soyle('Varış noktasına ulaştınız');
    toast('Varış noktasına ulaştınız');
    ytKapat(); // planlama görünümü "5 dk / 2.9 km · Başla" ile geri geliyordu
  }
}
document.addEventListener('visibilitychange', ytUyanik);
// Esc: pencere açık değilken planlama görünümünü kapatır (pencere açıksa önce o kapanır)
document.addEventListener(
  'keydown',
  e => {
    if (e.key === 'Escape' && YT.acik && !YT.nav && !pencereUst()) ytKapat();
  },
  true
);
