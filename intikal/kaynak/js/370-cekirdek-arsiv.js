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
  anaYolYaz(); // biten intikalde ana düğme yeniden "Yola çık" seçeneklerini açar (560)
  if (!a) return;
  const yol = (PTS[0][2] || '') + ' → ' + (PTS[PTS.length - 1][2] || '');
  try {
    const z = intikalOzet(),
      el = $('akOz'),
      kk = $('arsivKart'),
      eski = Date.now() - z.bit > 12 * 3600e3 && !window.__akAc;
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
          (z.mlN ? kutu(z.mlN + ' mola', z.mt > 60000 ? sureKisa(z.mt) : 'Mola') : '')
      );
      gizle(el, false);
    } else gizle(el, true);
  } catch (_) {}
  try {
    // "Planlar'a kaydedildi" yalnız güzergah gerçekten kaydedilince (bitenRotaKaydet; hesapsız/çevrimdışı telefonda kaydedilmez)
    const kayitli = store.get('it_bitenPlan') === arsivAnah();
    yaz(
      $('arsivAlt'),
      yol + ' intikali tamamlandı' + (kayitli ? " ve Planlar'a kaydedildi" : '') + '. Harita anlık konumunuzu gösteriyor.'
    );
  } catch (_) {}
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
    const kat = [lyGolge, lyCase, lyRem, lyPas].concat(typeof pins !== 'undefined' ? pins : []);
    kat.forEach(l => {
      if (gizli) {
        if (map.hasLayer(l)) map.removeLayer(l);
      } else if (!map.hasLayer(l)) l.addTo(map);
    });
    if (gizli && map.hasLayer(bus)) map.removeLayer(bus);
    if (!gizli)
      try {
        RC.cizgi = '';
        render(false);
      } catch (_) {}
  } catch (_) {}
}
setInterval(rotaKatmanUygula, 700);
// Arşiv işaretini kaldırır, ana ekranı intikal görünümüne döndürür
function arsivKaldir() {
  store.del('it_arsiv');
  arsivUygula();
  try {
    render(true);
  } catch (_) {}
}
/* Takip kapalıyken ilerlemesi bitişe varmış intikal arşive alınır (izleyen telefonda da; v220 ile aynı koşul).
   Takip açıkken varış son durumdur: 390 takipBitisDenetle takibi kapatıp arşive alır; konum gelmese de burada denetlenir.
   Varış yazılmış ama ilerlemesi bitişin gerisinde kalan intikal (elle "Varıldı") arşive alınmaz, v220 gibi görünür. */
setInterval(() => {
  try {
    if (watchId != null) {
      takipBitisDenetle();
      return arsivUygula();
    }
    if (arsivMi() || !R.length) return arsivUygula();
    const tot = CUM[CUM.length - 1],
      bitti = prog > 0 && tot - prog < yakinM();
    if (bitti && !(typeof konvoyCanli === 'function' && konvoyCanli() && CS.yayinSp > 2)) {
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
  setYon('D');
  toast('Dönüş rotası açıldı');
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
      p.ad = (PTS[0][2] || '') + ' → ' + (PTS[PTS.length - 1][2] || '') + ' (' + new Date(bit).toLocaleDateString('tr-TR') + ')';
      const ayni = x =>
        x.ad === p.ad ||
        (x.n &&
          x.n.length === p.n.length &&
          x.n[x.n.length - 1] &&
          x.n[0] &&
          hav(x.n[x.n.length - 1].ll, p.n[p.n.length - 1].ll) < 200 &&
          hav(x.n[0].ll, p.n[0].ll) < 200);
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
/* Harita kutusunun (#mapw) üstünü ve altını örten şeritler (px). Ana ekran yığılı düzende: başlık → hat → harita → panel →
   alt gezinme; panel harita kutusunun alt kenarına biner. Yatay düzende panel yanda durur, yatayda örtüşmeyen öğe sayılmaz.
   Ölçüm ayrıca gövdeye iki değişken yazar (yol tarifi ve ölçme şeritleri bunlara göre durur: 45-yerler.css, 510):
   --hh şeridin (#hat) alt kenarı, --ph panelin (gizliyse alt çubuğun) üst kenarından ekranın altına (px, pencereye göre).
   Bunlar haritaya sığdırma payı DEĞİLDİR: harita kutusu tam ekran değilken başlığı da sayarlar (pay için navPad). */
const NAVP = { ust: 0, alt: 0 };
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
      const hs = sinir($('hat')),
        ps = sinir($('panel')),
        as = sinir($('altNav'));
      // --hh / --ph (yukarıdaki açıklama): harita kutusundan bağımsız, pencereye göre
      const st = document.body.style,
        yaz = (ad, v) => st.getPropertyValue(ad) !== v && st.setProperty(ad, v);
      yaz('--hh', Math.round(hs ? hs.bottom : 0) + 'px');
      yaz('--ph', Math.max(0, Math.round(ps ? innerHeight - ps.top : as ? innerHeight - as.top : 0)) + 'px');
      const m = ($('mapw') || $('map')).getBoundingClientRect();
      if (!m.height) return;
      // yalnız harita kutusuyla yatayda örtüşen öğe haritayı örter
      const kutu = r => (r && r.left < m.right - 1 && r.right > m.left + 1 ? r : null);
      const h = kutu(hs),
        p = kutu(ps),
        an = kutu(as);
      let ust = h ? h.bottom - m.top : 0,
        alt = Math.max(p ? m.bottom - p.top : 0, an ? m.bottom - an.top : 0);
      ust = Math.round(Math.min(Math.max(0, ust), m.height / 2));
      alt = Math.round(Math.min(Math.max(0, alt), m.height / 2));
      NAVP.ust = ust;
      NAVP.alt = alt;
    } catch (_) {}
  };
  navOlc = ol;
  try {
    const ro = new ResizeObserver(ol);
    ['mapw', 'panel', 'hat', 'altNav'].forEach(id => $(id) && ro.observe($(id)));
    ro.observe(document.querySelector('header'));
  } catch (_) {}
  addEventListener('resize', ol);
  setTimeout(ol, 300);
  // gösterge yazımı: değer değişmedikçe DOM'a dokunulmaz (bu öğelere başka alanlar da yazdığı için asıl metin karşılaştırılır)
  const yazi = (el, t) => {
    if (el && el.textContent !== t) el.textContent = t;
  };
  hudYaz = () => {
    try {
      const akt = watchId != null || (CS.izle && typeof konvoyCanli === 'function' && konvoyCanli());
      sinifYaz(document.body, 'hareket', !!(akt && R.length));
      if (!akt) return;
      const v = Math.max(0, Math.round((speed || 0) * 3.6));
      /* takipte konum kesilince son hız ekranda kalmaz: giderken 10 sn, dururken 30 sn konum gelmezse "–" (GPS kipindeki
         kural, 280 gpsHizEski); yeni konumla hız geri gelir */
      const eski = watchId != null && (!lastFixT || Date.now() - lastFixT > ((speed || 0) > 0 ? 10000 : 30000));
      yazi($('nhV'), eski ? '–' : String(isFinite(v) ? (v < 3 ? 0 : v) : 0));
      yazi($('navHiz').querySelector('small'), watchId != null ? 'KM/SA' : 'KONVOY');
      sinifYaz($('navHiz'), 'hizli', !eski && v > 90);
      const tot = CUM[CUM.length - 1],
        kal = kalanYol(tot);
      yazi($('neKm'), kal >= 10000 ? Math.round(kal / 1000) + ' km' : (kal / 1000).toFixed(1) + ' km');
      const e = eta(last());
      if (e && isFinite(e)) {
        const d = new Date(e);
        yazi($('neVar'), String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0'));
        /* belirsizlik payı v220'deki gibi birimsiz ("VARIŞ ±15"): " dk" ile 360 px'lik ekranda gösterge adı kesiliyordu */
        try {
          const pm = watchId != null ? etaPay(last()) : 0;
          yazi($('neVar').nextElementSibling, pm ? 'Varış ±' + pm : 'Varış');
        } catch (_) {}
        const dk = Math.max(0, Math.round((e - Date.now()) / 60000));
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
