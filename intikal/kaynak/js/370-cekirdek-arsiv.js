// ===== Biten intikal arşive alınır: ana ekran temizlenir, GPS modu sürer =====
// Arşiv işaretinin anahtarı (biçim v220 ile ortak: yön:güzergah sürümü:nokta sayısı:son nokta adı)
function arsivAnah() {
  try {
    return yon + ':' + ((CFG && CFG.pv) || 0) + ':' + PTS.length + ':' + (PTS[PTS.length - 1] || [])[2];
  } catch (_) {
    return '';
  }
}
// Bu yönün intikali arşivde mi (takip kapalıyken)
function arsivMi() {
  return !!store.get('it_arsiv') && store.get('it_arsiv') === arsivAnah() && watchId == null;
}
// Arşivdeki küçük kartın özetini açar/kapatır
function akGoster(a) {
  document.body.classList.toggle('akGoster', a);
  if (a) geriEkle('akGoster', () => akGoster(false));
  else geriSil('akGoster');
  window.__akAc = a ? 1 : 0;
  try {
    arsivUygula();
  } catch (_) {}
  setTimeout(() => dispatchEvent(new Event('resize')), 50);
}
// Süreyi kısa yazar: "45 dk", "3 sa 10 dk", "1 g 4 sa"
function sureKisa(ms) {
  const d = Math.round(ms / 60000);
  return d >= 1440
    ? Math.floor(d / 1440) + ' g ' + Math.floor((d % 1440) / 60) + ' sa'
    : d >= 60
      ? Math.floor(d / 60) + ' sa ' + (d % 60) + ' dk'
      : d + ' dk';
}
// Arşiv görünümünü uygular: biten intikalin kartı (başlık, özet sayıları, açıklama)
function arsivUygula() {
  const a = arsivMi();
  sinifYaz(document.body, 'arsiv', a);
  rotaKatmanUygula();
  if (!a) {
    if (document.body.classList.contains('akGoster')) return akGoster(false);
    anaYolYaz();
    return;
  }
  const yol = noktaAdi(PTS[ORD[0]]) + ' → ' + noktaAdi(PTS[ORD[last()]]); // dönüşte ters
  try {
    const z = intikalOzet(),
      el = $('akOz'),
      kk = $('arsivKart'),
      gun = Date.now() - z.bit > 12 * 3600e3,
      eski = gun && !window.__akAc;
    CS.arsivEski = gun;
    if (kk) {
      sinifYaz(kk, 'akKucuk', eski);
      yaz($('akBas'), eski ? 'Yeni intikale hazır' : 'İntikal tamamlandı');
      const b = $('akOzetAc');
      gizle(b, !eski);
      htmlYaz(
        b,
        '<span>Son intikal: ' + esc(yol) + (z.gid > 1000 ? ' · ' + Math.round(z.gid / 1000) + ' km' : '') + '</span>' + ik('ileri')
      );
      b.onclick = () => {
        window.__akAc = 1;
        arsivUygula();
      };
    }
    if (el && z.sure > 0) {
      const kutu = (sayi, ad) => '<div><b>' + esc(sayi) + '</b>' + esc(ad) + '</div>';
      htmlYaz(
        el,
        kutu(sureKisa(z.surus || z.sure), z.surus ? 'Sürüş süresi' : 'Toplam süre') +
          kutu(z.gid > 1000 ? Math.round(z.gid / 1000) + ' km' : '–', 'Gidilen yol') +
          kutu(z.oh ? z.oh + ' km/sa' : '–', 'Ortalama hız') +
          (z.mlN ? kutu(z.mlN + ' mola', z.mt > 60000 ? sureKisa(z.mt) : 'Mola') : '') +
          (z.knN ? kutu(sureKisa(z.kt), z.knN > 1 ? z.knN + ' konaklama' : 'Konaklama') : '')
      );
      gizle(el, false);
    } else gizle(el, true);
  } catch (_) {}
  try {
    // "Planlar'a kaydedildi" yalnız güzergah gerçekten kaydedilince (bitenRotaKaydet; hesapsız/çevrimdışı telefonda kaydedilmez)
    const kayitli = store.get('it_bitenPlan') === arsivAnah();
    yaz($('arsivAlt'), yol + (kayitli ? " · Planlar'a kaydedildi" : ''));
  } catch (_) {}
  anaYolYaz(); // biten intikalde ana düğme yeniden "Yola çık" seçeneklerini açar, yanında "İntikal tamamlandı" yazar (560)
}
/* v231: biten intikalin güzergahı (çizgi, durak iğneleri, araç işareti) haritadan kalkar; harita yalnız anlık konumu gösterir.
   Yeni intikal başlayınca, "Dönüş" ya da eski intikal açılınca ya da güzergah düzenlenirken yeniden çizilir. */
function rotaKatmanUygula() {
  try {
    let gizli = document.body.classList.contains('arsiv');
    try {
      if (gizli && (pencereAcikMi('ovDz') || DZ.surukle || DZ.sec)) gizli = false;
    } catch (_) {}
    if (gizli === RC.rotaGizli) return;
    RC.rotaGizli = gizli;
    const kat = [lyGolge, lyCase, lyPasG, lyUcC, lyRem, lyPas, lyUc].concat(typeof pins !== 'undefined' ? pins : []);
    kat.forEach(l => {
      if (gizli) {
        if (map.hasLayer(l)) map.removeLayer(l);
      } else if (!map.hasLayer(l)) l.addTo(map);
    });
    if (gizli && map.hasLayer(bus)) map.removeLayer(bus);
    if (!gizli && !RC.kurulur)
      /* setupYon sonunda bir kez çizer */
      try {
        RC.cizgi = '';
        render(false);
      } catch (_) {}
  } catch (_) {}
}
setInterval(rotaKatmanUygula, 2000);
['pencere:acildi', 'pencere:kapandi'].forEach(o => document.addEventListener(o, rotaKatmanUygula));
// Arşiv işaretini kaldırır, ana ekranı intikal görünümüne döndürür
function arsivKaldir() {
  store.del('it_arsiv');
  arsivUygula();
  try {
    render(true);
  } catch (_) {}
}
/* Takip kapalıyken ilerlemesi bitişe varmış intikal arşive alınır. İzleyen telefonda yayıncının kendi ilerlemesine (CS.anaP) bakılır ve
   yayın sürerken varışın yazılması beklenir: öndeki aracın yeriyle ya da son 1,5 km'de konvoy yoldayken bitmiş sayılmaz (v259).
   Takip açıkken varış son durumdur: 390 takipBitisDenetle takibi kapatıp arşive alır; konum gelmese de burada denetlenir.
   Varış yazılmış ama ilerlemesi bitişin gerisinde kalan intikal (elle "Varıldı") arşive alınmaz, v220 gibi görünür. */
setInterval(() => {
  try {
    if (watchId != null) {
      takipBitisDenetle();
      return arsivUygula();
    }
    if (arsivMi() || !R.length) return arsivUygula();
    const izle = CS.izle && CS.anaP && CS.anaP.a === arsivAnah(),
      p = izle ? CS.anaP.p : prog,
      bitti = p > 0 && CUM[CUM.length - 1] - p < yakinM();
    if (bitti && ((izle && CS.uzakSon) || !konvoyCanli())) {
      store.set('it_arsiv', arsivAnah());
      store.del('it_son_' + yon);
      arsivUygula();
      toast('İntikal tamamlandı, ana ekran temizlendi');
    }
  } catch (_) {}
}, 15000);
setTimeout(arsivUygula, 1200);
$('akYeni').onclick = () => {
  try {
    gorevAc();
  } catch (_) {
    toast('İntikal oluştur açılamadı');
  }
};
$('akPlan').onclick = () => plAc();
$('akDonus').onclick = () => {
  arsivKaldir();
  setYon(yon === 'G' ? 'D' : 'G'); // biten dönüşte gidiş açılır
  toast((yon === 'G' ? 'Gidiş' : 'Dönüş') + ' rotası açıldı');
};
$('akRapor').onclick = () => {
  const b = $('bRapor');
  if (b) b.click();
};
$('akEski').onclick = () => {
  document.body.classList.remove('arsiv');
  rotaKatmanUygula();
  setTimeout(() => {
    try {
      render('hepsi');
    } catch (_) {}
  }, 100);
  toast('Son rota gösteriliyor; 1 dakika sonra ekran yine temizlenir');
  setTimeout(arsivUygula, 60000);
};
// ===== Biten intikalin rotası Planlar'a kendiliğinden kaydedilir: her intikal için bir kez, sessizce, yalnız güzergah (kişi ve araç bilgisi taşınmaz) =====
async function bitenRotaKaydet() {
  try {
    if (!arsivMi() || !hesapVar() || !PTS || PTS.length < 2 || navigator.onLine === false) return;
    const anah = arsivAnah();
    if (!anah || store.get('it_bitenPlan') === anah || bitenRotaKaydet.yuk) return;
    bitenRotaKaydet.yuk = 1;
    try {
      await plOku();
      const p = plBugunden();
      p.a = [];
      const bit = nbSonOlay(EV) || Date.now();
      p.ad = noktaAdi(PTS[0]) + ' → ' + noktaAdi(PTS[PTS.length - 1]) + ' (' + new Date(bit).toLocaleDateString('tr-TR') + ')';
      // aynı plan: bütün noktaları aynı yerde (v259: uçları ve sayısı aynı, durakları başka plan da sayılıyordu)
      const ayni = x => x.n && x.n.length === p.n.length && x.n.every((y, i) => hav(y.ll, p.n[i].ll) < 300);
      if ((PL.L || []).some(ayni) || (await plKaydet(p))) {
        store.set('it_bitenPlan', anah);
        arsivUygula();
      }
    } finally {
      bitenRotaKaydet.yuk = 0;
    }
  } catch (_) {}
}
setTimeout(bitenRotaKaydet, 20000);
setInterval(() => {
  if (!document.hidden) bitenRotaKaydet();
}, 5 * 60000);

// ===== Navigasyon teması: haritanın görünen kısmını ölç, hız/varış göstergelerini güncelle =====
/* Harita kutusunun (#mapw, v248'den beri tam ekran) üstünü ve altını örten şeritler (px): üst kap ile panel ve alt düğmeler. Yatay
   düzende panel yanda durur, yatayda örtüşmeyen öğe sayılmaz.
   Ölçüm ayrıca CSS değişkenleri yazar (olcuYaz; yüzen her şey bunlara göre durur: 31-harita-ekrani.css, 45-yerler.css, 510):
   --hh üst kabın (#ustKap: boşta durum çubuğu, yolda sürüş bandı) alt kenarı, --ph panelin (gizliyse alt çubuğun; yol tarifinde onun alt katmanının) üst kenarından ekranın altına, --pp yalnız panelinki, --fb sağ üstteki düğme kutusunun alt kenarı (px, pencereye göre).
   Bunlar haritaya sığdırma payı DEĞİLDİR: harita kutusu tam ekran değilken başlığı da sayarlar (pay için navPad). */
const NAVP = { ust: 0, alt: 0, alan: '', t: 0 };
/* Ölçülen değişkenler gövdeye değil, yalnız onları kullanan öğelere yazılır (küçük bir stil sayfasının kurallarıyla: sonradan eklenen öğe
   de alır). Gövdeye yazılınca her değişiklikte sayfanın tamamının (≈900 öğe) stili yeniden hesaplanıyordu: açılışta dört kez, sonra panel
   her boy değiştirdiğinde (v248). Değişkeni kullanan yeni CSS kuralının öğesi buraya eklenir. */
const OLCU_KIM = {
  '--hh': '.ana-harita,.ev-golge,.ana-ust,.bant,.ana-uyari,.panel,.ses-kure,.toast',
  '--ph': '.ana-harita,.ana-alt,.leaflet-top.leaflet-left,.toast,.ses-kure',
  '--pp': '.yt-alt',
  '--fb': '.ses-kure',
  '--yt-alt-y': '.bant,.ana-uyari'
};
const OLCU = (() => {
  const s = document.createElement('style'),
    K = Object.keys(OLCU_KIM);
  s.textContent = K.map(k => OLCU_KIM[k] + '{}').join('');
  document.head.appendChild(s);
  return Object.fromEntries(K.map((k, i) => [k, s.sheet.cssRules[i].style]));
})();
const olcuYaz = (ad, v) => {
  if (OLCU[ad].getPropertyValue(ad) !== v) OLCU[ad].setProperty(ad, v);
};
let hudYaz = () => {},
  navOlc = () => {};
// Harita kabının boyutu değişince Leaflet'e bildirir
function haritaBoyut() {
  try {
    map.invalidateSize({ pan: false, animate: false });
  } catch (_) {}
}
try {
  let hbT = 0;
  new ResizeObserver(() => {
    clearTimeout(hbT);
    hbT = setTimeout(haritaBoyut, 80);
  }).observe($('map'));
} catch (_) {}
(() => {
  if (store.get('it_klasik') === 1) return;
  document.body.classList.add('nav');
  haritaBoyut();
  const ol = () => {
    try {
      /* görünür öğenin dikey sınırları. Panel boy değiştirirken eski yerinden kayarak (transform) gelir: ölçülen, kaymanın
         varacağı yer (öğenin kendi kaydırması düşülür), yoksa araç eski yere göre kalırdı */
      const sinir = el => {
        if (!el || !el.getClientRects().length) return null;
        const r = el.getBoundingClientRect();
        if (!r.height || !r.width) return null;
        let ty = 0;
        try {
          const tf = getComputedStyle(el).transform;
          if (tf && tf !== 'none') ty = new DOMMatrixReadOnly(tf).m42;
        } catch (_) {}
        return { top: r.top - ty, bottom: r.bottom - ty, left: r.left, right: r.right };
      };
      const hs = sinir($('ustKap')),
        ps = sinir($('panel')),
        as = sinir($('altNav')),
        ys = sinir($('ytAlt')), // yol tarifinin alt katmanı panelin üstüne çıkabilir
        yn = sinir($('ytNav')), // yönlendirme şeridi üst kaptan uzundur
        yr = sinir($('ytSur')), // yönlendirmede panelin yerinde duran alt şerit
        fb = sinir($('navFab')),
        m = ($('mapw') || $('map')).getBoundingClientRect(),
        bant = parseFloat($('mapw').style.getPropertyValue('--bant-ust')) || 0,
        yuva = $('anaYuvaUst').offsetHeight,
        /* ekranın alt kenarı kökten okunur, innerHeight'tan değil: iPhone'da ikisi bir süre ayrı olabilir (31 .ana-ekran). Bütün okumalar yazmadan
           önce: araya giren her okuma yerleşimi yeniden hesaplatır */
        ih = $('app').getBoundingClientRect().bottom || innerHeight;
      // --hh / --ph (yukarıdaki açıklama): harita kutusundan bağımsız, pencereye göre
      const pp = Math.max(0, Math.round(ps ? ih - ps.top : as ? ih - as.top : 0));
      olcuYaz('--hh', Math.round(hs ? hs.bottom : 0) + 'px');
      olcuYaz('--pp', pp + 'px');
      olcuYaz('--ph', Math.max(pp, ys ? Math.round(ih - ys.top) : 0, yr ? Math.round(ih - yr.top) : 0) + 'px');
      if (fb) olcuYaz('--fb', Math.round(fb.bottom) + 'px');
      if (!m.height) return;
      // yalnız harita kutusuyla yatayda örtüşen öğe haritayı örter
      const kutu = r => (r && r.left < m.right - 1 && r.right > m.left + 1 ? r : null);
      const h = kutu(hs),
        p = kutu(ps),
        an = kutu(as),
        n = kutu(yn),
        r = kutu(yr),
        tepe = Math.max(h ? h.bottom - m.top : 0, n ? n.bottom - m.top : 0);
      let ust = tepe,
        alt = Math.max(p ? m.bottom - p.top : 0, an ? m.bottom - an.top : 0, r ? m.bottom - r.top : 0);
      ust = Math.round(Math.min(Math.max(0, ust), m.height / 2));
      alt = Math.round(Math.min(Math.max(0, alt), Math.max(0, m.height - ust - 120))); // haritada en az 120 px kalmış sayılır
      const alan = [ust, alt, m.width, m.height].join();
      if (alan !== NAVP.alan) {
        NAVP.alan = alan;
        clearTimeout(NAVP.t);
        // görünen alan değişti: mavi nokta örtülü kalmasın, yüzen mesaj düğmesi yeni yerleşime uysun (haritaBoyut 80 ms'de işlenir)
        NAVP.t = setTimeout(() => {
          gpsGorunurTut();
          if (!$('msjFab').hidden) fabYer();
        }, 200);
      }
      NAVP.ust = ust;
      NAVP.alt = alt;
      // panel açılınca haritada yer azaldıysa yüzen düğmelerin yalnız gerekli olanları kalır (31: body.harita-dar)
      const bos = m.height - tepe - (p || an || r ? alt : 0),
        // üstteki bant ve kartlardan sonra hız göstergesine, düğme kutusuna ve altındaki ses düğmesine kalan yer
        kalan = m.height - alt - Math.max(tepe, bant) - (yuva ? yuva + 8 : 0);
      sinifYaz(document.body, 'harita-dar', bos < 262);
      sinifYaz(document.body, 'hiz-dar', kalan < 116); // hız göstergesine de yer yok: hız yaprakta yazar (30)
      sinifYaz(document.body, 'harita-kisa', kalan < (fb ? fb.bottom - fb.top : 0) + 100); // ses düğmesi kutunun soluna geçer
      sinifYaz(document.body, 'kure-dar', kalan < 82); // haber kartıyla yaprak arasında ona da yer yok: kartın altından ucu görünüyordu (31)
    } catch (_) {}
  };
  navOlc = ol;
  try {
    const ro = new ResizeObserver(ol);
    /* kenarlık kutusu: iPhone'un alt/üst güvenli payı açılıştan sonra gelirse içerik boyu değişmez, dolgu değişir */
    ['mapw', 'panel', 'ustKap', 'altNav', 'ytAlt', 'ytNav', 'ytSur', 'anaYuvaUst', 'navFab'].forEach(
      id => $(id) && ro.observe($(id), { box: 'border-box' })
    );
  } catch (_) {}
  addEventListener('resize', ol);
  setTimeout(ol, 300);
  // gösterge yazımı: değer değişmedikçe DOM'a dokunulmaz (bu öğelere başka alanlar da yazdığı için asıl metin karşılaştırılır)
  const yazi = (el, t) => {
    if (el && el.textContent !== t) el.textContent = t;
  };
  hudYaz = () => {
    try {
      /* izlenen konvoydan 5 dakikadır konum gelmiyor: bunu yalnız üstteki bant yazar ("Konum yok · Son konum …", dakikası ilerler); hız,
         kalan süre ve varış uydurulmaz, yerleri de kapanır */
      const kesik = yayinKesik() && !varisVar(),
        akt = watchId != null || (!kesik && CS.izle && typeof konvoyCanli === 'function' && konvoyCanli());
      sinifYaz(document.body, 'hareket', !!(akt && R.length));
      if (kesik && R.length && !(prog > 0 && CUM[CUM.length - 1] - prog < YAKIN)) bantYaz(-1, false);
      // konvoydaki araçta gösterge kendi hızıdır (v261): sürücü öndeki konvoyun hızını kendi hızı sanıyordu
      const ar = watchId == null && AR.w != null ? benimHareket() : null,
        hz = ar ? ar.sp : speed || 0,
        v = Math.max(0, Math.round(hz * 3.6));
      // bir buçuk dakikadır duruyor (ışıkta beklemek değil): küçük panelde "Mola ver" çıkar
      CS.durB = watchId != null && v < 3 ? CS.durB || Date.now() : 0;
      sinifYaz(document.body, 'duruyor', !!CS.durB && Date.now() - CS.durB > 90000);
      if (!akt) return;
      /* takipte konum kesilince son hız ekranda kalmaz: giderken 10 sn, dururken 30 sn konum gelmezse "–" (GPS kipindeki
         kural, 280 gpsHizEski); yeni konumla hız geri gelir */
      const hzT = ar ? ar.t : watchId != null ? lastFixT : Date.now(),
        eski = !hzT || Date.now() - hzT > (hz > 0 ? 10000 : 30000);
      yazi($('nhV'), eski ? '–' : String(isFinite(v) ? (v < 3 ? 0 : v) : 0));
      yazi($('navHiz').querySelector('small'), ar || watchId != null ? 'km/sa' : 'konvoy');
      hizHalka(eski ? 0 : v, hzSinir());
      const tot = CUM[CUM.length - 1],
        kal = kalanYol(tot);
      yazi($('neKm'), km(kal));
      const e = eta(last());
      if (e && isFinite(e)) {
        yazi($('neVar'), saatGun(e)); // "yarın 10.40"
        if (CS.bantN != null) yaz($('ybSaat'), '~' + hm(eta(CS.bantN))); // banttaki saat bununla birlikte ilerler
        /* belirsizlik payı v220'deki gibi birimsiz ("VARIŞ ±15"): " dk" ile 360 px'lik ekranda gösterge adı kesiliyordu */
        try {
          const pm = watchId != null ? etaPay(last()) : 0;
          yazi($('nePay'), pm ? '±' + pm : '');
        } catch (_) {}
        const dk = Math.max(0, Math.round(kalanSurus() / 60000)); // sürüş süresi: gece ve bekleyiş girmez (252)
        yazi($('neSure'), dk >= 60 ? Math.floor(dk / 60) + ' sa ' + (dk % 60) + ' dk' : dk + ' dk');
      }
    } catch (_) {}
  };
  // göstergeler yalnız ekran görünürken saniyede bir yazılır; öne gelince hemen
  setInterval(() => {
    if (!document.hidden) hudYaz();
  }, 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      ol();
      hudYaz();
    }
  });
})();
