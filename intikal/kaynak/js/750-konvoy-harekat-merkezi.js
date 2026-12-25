// ===== Harekât merkezi: komutan için tam ekran pano (sayılar, harita, araç listesi, olay akışı) ve yatay çevirince öneri =====
// Pencere #hxOv (tam). Güncelleme yalnız pencere açıkken 3 sn'de bir (pencere:acildi'da başlar, pencere:kapandi'da durur).
// Açıkken gövdede hxAcik sınıfı durur (sürüm/açılış denetimi okur).

const HM = {
  map: null,
  ly: null, // araçlar
  dl: null, // güzergah ve duraklar
  dk: '', // durakların çizildiği hâl
  mk: new Map(),
  iv: null,
  rota: null,
  wk: false,
  S: [],
  secili: '',
  elle: false,
  bt: 0,
  gl: null
};
/* Altlık (v248): kendi çizim haritamız. Leaflet'in altındaki çizim harita onunla birlikte kayar, pencere kapanınca
   kaldırılır (telefonun çizim belleği geri verilir). Çizim harita açılamazsa güzergâh ve araçlar düz zeminde kalır. */
async function hxAltlikKur() {
  if (HM.gl || !vkVarMi() || (!GUV && vkSorunlu())) return;
  try {
    await vkYukle();
    if (HM.gl || !pencereAcikMi('hxOv')) return;
    const kap = document.createElement('div');
    kap.className = 'hm-gl';
    $('hxMap').before(kap);
    const c = HM.map.getCenter();
    HM.gl = new maplibregl.Map({
      container: kap,
      center: [c.lng, c.lat],
      zoom: Math.max(0, HM.map.getZoom() - 1),
      interactive: false,
      attributionControl: false,
      fadeDuration: 150,
      trackResize: false,
      refreshExpiredTiles: false,
      validateStyle: false,
      transformRequest: trIstek,
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2)
    });
    HM.gl.on('error', e => HM.gl && e && e.tile && vkEksik(HM.gl, e.tile)); // eksik parça biraz sonra yeniden istenir (030)
    const g = HM.gl;
    vkBellek(g, () => {
      if (HM.gl !== g) return;
      hxAltlikKaldir();
      hxAltlikKur();
    });
    vkStilKur(HM.gl, document.documentElement.dataset.tema === 'acik' ? 'gunduz' : 'gece', false, vkDisMi([c.lat, c.lng]));
    hxAltlikEs();
  } catch (_) {
    hxAltlikKaldir();
  }
}
function hxAltlikEs() {
  if (!HM.gl) return;
  try {
    const c = HM.map.getCenter();
    HM.gl.jumpTo({ center: [c.lng, c.lat], zoom: Math.max(0, HM.map.getZoom() - 1) });
  } catch (_) {}
}
function hxAltlikKaldir() {
  try {
    if (HM.gl) HM.gl.remove();
  } catch (_) {}
  HM.gl = null;
  const k = document.querySelector('.hm-gl');
  if (k) k.remove();
}
const HM_TON = { yolda: 'olumlu', var: 'bilgi', mola: 'uyari', ariza: 'tehlike', kopuk: 'tehlike', dur: '' };
// Panodaki araç satırları (konvoy durumu alanının hesaplarıyla: ana araç + katılan araçlar)
function hxAraclar() {
  const S = [];
  try {
    const a = kdAna();
    if (a) S.push(kdAnaSatir(a));
  } catch (_) {}
  try {
    (AR.L || []).forEach(o => {
      try {
        S.push(kdSatir(o));
      } catch (_) {}
    });
  } catch (_) {}
  return S;
}
// Olay akışı: hareket, geçilen noktalar, varış, molalar ve nota elle yazılanlar (en yeni 18 olay). Nota kendiliğinden yazılan madde aynı
// olayı anlatır, ikinci kez yazılmaz
function hxOlaylar() {
  const O = [],
    var_ = new Set();
  try {
    EV.forEach(e => {
      if (!isFinite(e.k) || e.k < 0 || e.k >= WPD.length) return;
      var_.add(e.k + e.t);
      if (e.t === 'gec')
        O.push({
          ts: e.ts,
          ik: e.k ? 'onay' : 'yon',
          ton: 'olumlu',
          tx: kod(e.k) + ' ' + ad(e.k) + (e.k ? ' geçildi' : ' – hareket edildi'),
          c: 'g'
        });
      else if (e.t === 'var') O.push({ ts: e.ts, ik: 'damali-bayrak', ton: 'olumlu', tx: ad(e.k) + ' – varıldı', c: 'g' });
      else if (e.t === 'mx') {
        const t = e.kon ? 'Konaklama' : 'Mola';
        var_.add('mb' + e.ts).add('me' + e.ts);
        O.push({ ts: e.ts, ik: e.kon ? 'otel' : 'kahve', ton: 'uyari', tx: t + ' · ' + molaYerKisa(e), c: 'm' });
        if (e.bit)
          O.push({ ts: e.bit, ik: 'yon', ton: 'olumlu', tx: t + (molaCikista(e) ? ' bitti' : ' bitti, yola devam edildi'), c: 'm' });
      }
    });
  } catch (_) {}
  try {
    IT.slice(-40).forEach(it => {
      if (it && it.txt && it.ts && !var_.has(it.key) && !var_.has(it.id) && !O.some(o => Math.abs(o.ts - it.ts) < 60000 && o.c === 'm'))
        O.push({ ts: it.ts, ik: 'zil', ton: 'bilgi', tx: String(it.txt).replace(/\s+/g, ' ').slice(0, 110), c: 'b' });
    });
  } catch (_) {}
  O.sort((a, b) => b.ts - a.ts);
  return O.slice(0, 18);
}
// Harekât merkezini açar (pencere ilk açılışta kurulur)
function hxAc() {
  try {
    cekmeceKapat();
  } catch (_) {}
  const ov = formPencereKur({
    id: 'hxOv',
    tur: 'tam',
    baslik: 'Harekât Merkezi',
    dinle: {
      click: hxTik,
      'pencere:acildi': hxAcildi,
      'pencere:kapandi': hxKapat
    }
  });
  if (!$('hxMap')) {
    const h = ov.querySelector('.p-baslik');
    h._yz = undefined;
    h.innerHTML = 'Harekât Merkezi<small id="hxTarih"></small>';
    ov.querySelector('.p-kapat').insertAdjacentHTML('beforebegin', '<div class="p-ek"><b class="hm-saat sayi" id="hxSaat">--:--</b></div>');
    pencereKur('hxOv', {
      govde:
        '<div class="hm-izgara"><div class="gostergeler hm-sayilar">' +
        '<div class="gosterge kucuk"><span class="gosterge-ad" id="hxAa">Araç</span><span class="gosterge-sayi" id="hxA">–</span></div>' +
        '<div class="gosterge kucuk"><span class="gosterge-ad">Ort. hız</span><span class="gosterge-sayi"><span id="hxH">–</span><small>km/sa</small></span></div>' +
        '<div class="gosterge kucuk"><span class="gosterge-ad">Kalan</span><span class="gosterge-sayi"><span id="hxK">–</span><small>km</small></span></div>' +
        '<div class="gosterge kucuk"><span class="gosterge-ad">Varış</span><span class="gosterge-sayi" id="hxV">–</span></div>' +
        '</div><div class="harita-kap hm-harita"><div class="harita" id="hxMap" role="region" aria-label="Konvoy haritası"></div>' +
        '<div class="harita-dip"><div class="serit uyari" id="hxRotaYok" hidden>' +
        ik('rota') +
        'Güzergah yok</div><div class="serit" id="hxDurum" hidden></div></div><div class="harita-kose"><button type="button" class="kose-dugme" data-is="sigdir" aria-label="Haritayı sığdır">' +
        ik('sigdir') +
        '</button></div></div>' +
        '<section class="hm-araclar" aria-labelledby="hxListeB"><h3 class="bolum-bas" id="hxListeB">Araçlar</h3><div id="hxListe"></div></section>' +
        '<section class="hm-olaylar" aria-labelledby="hxAkisB"><h3 class="bolum-bas" id="hxAkisB">Olay akışı</h3><div id="hxAkis"></div></section></div>'
    });
  }
  pencereAc(ov);
}
// Açılınca: harita (ilk kez) kurulur, güzergah çizilir, 3 sn'lik güncelleme başlar, ekran açık tutulur, tam ekrana geçilir
function hxAcildi() {
  document.body.classList.add('hxAcik');
  if (!HM.map) {
    HM.map = L.map('hxMap', { zoomControl: false, attributionControl: false, bounceAtZoomLimits: false, zoomSnap: 0.5 });
    kenarTut(HM.map.getContainer());
    /* çizim harita kullanılamayan telefonda normal modda yazısız gri zemin (hazır yazı katmanı İngilizce) */
    if (!GUV && (!vkVarMi() || vkSorunlu()))
      L.tileLayer(
        ESRI +
          'Canvas/World_' +
          (document.documentElement.dataset.tema === 'acik' ? 'Light' : 'Dark') +
          '_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, maxNativeZoom: 16 }
      ).addTo(HM.map);
    HM.map.on('move zoomend', hxAltlikEs);
    HM.map.on('zoomanim', e => {
      if (HM.gl) HM.gl.easeTo({ center: [e.center.lng, e.center.lat], zoom: Math.max(0, e.zoom - 1), duration: 230 });
    });
    HM.map.on('resize', () => {
      if (HM.gl) HM.gl.resize();
      hxAltlikEs();
    });
    HM.dl = L.layerGroup().addTo(HM.map);
    HM.ly = L.layerGroup().addTo(HM.map);
    HM.map.on('zoomend', hxEtiketDuzen);
    HM.map.on('dragstart', () => (HM.elle = true));
  }
  HM.ly.clearLayers();
  HM.mk.clear();
  HM.dk = '';
  HM.secili = '';
  HM.elle = false;
  hxGuncelle();
  hxSigdir();
  hxEtiketDuzen();
  hxAltlikKur();
  // liste açılışta hemen okunur (düzenli okuma 15-45 sn'de birdir): uygulama açılır açılmaz girilince "araç yok" yazıyordu (v259)
  araclarOku().then(() => {
    if (!pencereAcikMi('hxOv')) return;
    hxGuncelle();
    if (!HM.elle && !HM.secili) hxSigdir();
  });
  addEventListener('resize', hxBoyut);
  [60, 450].forEach(t =>
    setTimeout(() => {
      if (!pencereAcikMi('hxOv')) return; // hemen kapatıldı: gizli haritayı sığdırmak yakınlığını bozar
      try {
        HM.map.invalidateSize();
        hxSigdir();
        hxEtiketDuzen();
      } catch (_) {}
    }, t)
  );
  // yazı tipi geç yüklenirse durak adlarının genişliği değişir: çakışma yeniden denetlenir
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(hxEtiketDuzen);
  clearInterval(HM.iv);
  HM.iv = setInterval(() => {
    if (!document.hidden) hxGuncelle();
  }, 3000);
  try {
    if (navigator.wakeLock && (!wake || wake.released))
      navigator.wakeLock
        .request('screen')
        .then(w => {
          wake = w;
          HM.wk = true;
        })
        .catch(() => {});
  } catch (_) {}
  try {
    const r = document.documentElement,
      tam = r.requestFullscreen || r.webkitRequestFullscreen;
    if (tam && !document.fullscreenElement) {
      const s = tam.call(r);
      if (s && s.catch) s.catch(() => {});
    }
  } catch (_) {}
}
/* Güzergahı ve durakları çizer: açılınca, bir nokta geçilince, sıradaki değişince ya da güzergah değişince. v258'de yalnız açılışta
   çiziliyordu: pencere açık dururken geçilen nokta haritada hâlâ sıradaki görünüyordu. Eski güzergah (155) burada da çizilmez */
function hxDurakCiz() {
  const var_ = R.length > 1 && !gzGecmis();
  let sira = -1;
  try {
    sira = onNokta();
  } catch (_) {}
  const dk = var_ ? [R.length, CUM[CUM.length - 1], sira, [...gecilen], WPD.map((_, k) => ad(k))].join() : '-';
  if (dk === HM.dk) return;
  HM.dk = dk;
  HM.rota = null;
  HM.dl.clearLayers();
  try {
    if (var_) {
      const rn = L.svg();
      L.polyline(R, { className: 'hm-rota-kenar', weight: 7, renderer: rn, interactive: false }).addTo(HM.dl);
      HM.rota = L.polyline(R, { className: 'hm-rota', weight: 4, renderer: rn, interactive: false }).addTo(HM.dl);
      const orta = HM.rota.getBounds().getCenter().lng;
      for (let k = 0; k < WPD.length; k++) {
        const g = gecilen.has(k),
          son = k === last(),
          etiketli = k === 0 || son || k === sira,
          p = noktaYeri(k);
        const h =
          '<div class="isaret' +
          (g ? ' gec' : son ? ' varis' : k === sira ? ' siradaki' : '') +
          (p[1] > orta ? ' sol' : '') +
          '"><i></i>' +
          (etiketli
            ? '<span class="isaret-ad" data-onem="' +
              (k === sira ? 0 : son ? 1 : 2) +
              '"><em>' +
              esc(kod(k)) +
              '</em>' +
              esc(ad(k)) +
              '</span>'
            : '') +
          '</div>';
        L.marker(p, { icon: L.divIcon({ className: '', iconSize: [0, 0], html: h }), keyboard: false })
          .bindTooltip(esc(kod(k) + ' ' + ad(k)), { direction: 'top', className: 'hm-ipucu', offset: [0, -8] })
          .addTo(HM.dl);
      }
    }
  } catch (_) {}
  gizle($('hxRotaYok'), !!HM.rota);
  hxEtiketDuzen();
}
// Haritanın köşesindeki durum: "Canlı" yalnız konum gelirken; kesilince son konumun saati, konaklamada kalkış saati; gösterecek bir şey yoksa
// görünmez. v258'de hep "Canlı" yazıyordu
function hxDurumYaz(S) {
  const m = !gzGecmis() && !varisVar() && !gorVaris() && yolMola(),
    kes = yayinKesik(),
    canli = S.some(r => !r.kopuk && r.d[0] !== 'var' && Date.now() - r.o.t < 5 * 60000);
  htmlYaz(
    $('hxDurum'),
    m && m.kon && !kes
      ? ik('otel') + '<span>' + esc(konakYazi(m)) + '</span>'
      : kes && !yerTaze()
        ? (takipDurdu() ? 'Durduruldu' : '<i class="nokta tehlike"></i>Konum yok') + ' · son ' + saatGun(CS.taban.t)
        : canli
          ? '<i class="nokta olumlu canli"></i>Canlı'
          : ''
  );
  gizle($('hxDurum'), !$('hxDurum').innerHTML);
}
// Haritadaki adlar üst üste binerse önemi düşük olan gizlenir: seçili araç, ana araç, öbür araçlar (v259: plakalar okunmuyordu), sıradaki
// durak, varış, çıkış. Aracın resminin örttüğü nokta adı da gizlenir. Yakınlaşınca görünür; hepsi listede yazar
function hxEtiketDuzen() {
  if (!HM.map) return;
  const kap = HM.map.getContainer(),
    dolu = [],
    biner = (r, d) => r.left < d.right && r.right > d.left && r.top < d.bottom && r.bottom > d.top,
    // dönük resmin kutusu resimden büyüktür: kenarından 4 px sayılmaz
    arac = [...kap.querySelectorAll('.hm-arac.kusb>i>svg, .hm-arac:not(.kusb)>i')].map(e => {
      const r = e.getBoundingClientRect();
      return { left: r.left + 4, right: r.right - 4, top: r.top + 4, bottom: r.bottom - 4 };
    }),
    onem = el => {
      if (el.dataset.onem) return 3 + +el.dataset.onem;
      const a = el.parentNode.classList;
      return a.contains('secili') ? 0 : a.contains('komuta') ? 1 : 2;
    };
  [...kap.querySelectorAll('.isaret-ad[data-onem], .hm-arac>.arac-plaka')]
    .sort((a, b) => onem(a) - onem(b))
    .forEach(el => {
      const r = el.getBoundingClientRect(),
        cak = dolu.some(d => biner(r, d)) || (!!el.dataset.onem && arac.some(a => biner(r, a)));
      sinifYaz(el, 'hm-gizli', cak);
      if (!cak) dolu.push(r);
    });
}
// Ekran dönünce harita yeni boyuta uyar: araç seçiliyse o araç, elle kaydırılmadıysa bütün güzergah gösterilir
function hxBoyut() {
  clearTimeout(HM.bt);
  HM.bt = setTimeout(() => {
    if (!HM.map || !pencereAcikMi('hxOv')) return;
    HM.map.invalidateSize();
    const r = HM.secili && HM.S.find(x => x.o.ll && hxKimlik(x.o) === HM.secili);
    if (r) HM.map.setView(r.o.ll, HM.map.getZoom());
    else if (!HM.elle) hxSigdir();
  }, 250);
}
// Araç listesindeki satırla haritadaki işaretin ortak anahtarı
function hxKimlik(o) {
  return o.ana ? 'ana' : o.c || o.plaka;
}
// Haritadaki araç etiketi için uzun plakayı kısaltır (tam hâli araç listesinde)
function hxKisa(t) {
  return t.length > 16 ? t.slice(0, 15).trimEnd() + '…' : t;
}
// Haritayı güzergaha (yoksa araçlara, o da yoksa Türkiye'ye) sığdırır
function hxSigdir() {
  if (!HM.map) return;
  if (HM.rota) return HM.map.fitBounds(HM.rota.getBounds(), { padding: [60, 44] }); // yandaki aracın plakası kesilmesin
  const P = HM.S.filter(r => r.o && r.o.ll).map(r => r.o.ll);
  if (P.length > 1) HM.map.fitBounds(P, { padding: [40, 40], maxZoom: 14 });
  else if (P.length) HM.map.setView(P[0], 13);
  else HM.map.setView([39, 35], 6);
}
// Kapanınca: güncelleme durur, tam ekrandan çıkılır, takip için gerekmiyorsa ekran kilidi bırakılır
function hxKapat() {
  document.body.classList.remove('hxAcik');
  hxAltlikKaldir();
  clearInterval(HM.iv);
  HM.iv = null;
  removeEventListener('resize', hxBoyut);
  clearTimeout(HM.bt);
  try {
    if (document.fullscreenElement) {
      const s = document.exitFullscreen();
      if (s && s.catch) s.catch(() => {});
    }
  } catch (_) {}
  const lazim = watchId != null || (typeof CK !== 'undefined' && CK.w != null) || (typeof AR !== 'undefined' && AR.w != null);
  if (HM.wk && !lazim) {
    try {
      wake && wake.release();
    } catch (_) {}
    wake = null;
  }
  HM.wk = false;
}
// Panodaki dokunmalar: araç satırı haritayı o araca götürür, sığdır düğmesi bütün güzergahı gösterir
function hxTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  if (b.dataset.is === 'sigdir') {
    HM.secili = '';
    HM.elle = false;
    hxSigdir();
    return hxGuncelle();
  }
  if (b.dataset.is === 'yenile') {
    AR.hata = false;
    AR.okundu = false;
    hxGuncelle();
    return araclarOku().then(hxGuncelle);
  }
  if (b.dataset.is !== 'git') return;
  const r = HM.S[+b.dataset.no];
  if (!r || !r.o.ll || !HM.map) return;
  HM.secili = hxKimlik(r.o);
  HM.map.flyTo(r.o.ll, Math.max(HM.map.getZoom(), 13), { duration: 0.8 });
  hxGuncelle();
}
// Saati, sayıları, araç listesini, harita işaretlerini ve olay akışını günceller (DOM'a yalnız değişen yazılır)
function hxGuncelle() {
  if (!pencereAcikMi('hxOv')) return;
  const S = hxAraclar(),
    n = new Date();
  HM.S = S;
  yaz($('hxSaat'), n.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  yaz($('hxTarih'), n.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }));
  hxDurakCiz();
  hxDurumYaz(S);
  const nA = aracSay(S.map(r => r.o)),
    okunmadi = !S.length && (AR.hata || !AR.okundu); // "araç yok" ancak liste okununca söylenir
  yaz($('hxA'), okunmadi ? '–' : String(nA || S.length));
  yaz($('hxAa'), nA || !S.length ? 'Araç' : 'Kişi');
  const gecmis = gzGecmis(); // geçmişte kalan intikalin (155) hızı, kalan yolu yazılmaz
  let oh = null;
  try {
    oh = (!gecmis && intikalOzet().oh) || null;
  } catch (_) {}
  if (!oh) {
    const Y = S.filter(r => !r.kopuk && r.o.sp > 1.5);
    if (Y.length) oh = Y.reduce((a, r) => a + r.o.sp * 3.6, 0) / Y.length;
  }
  yaz($('hxH'), oh != null && isFinite(oh) ? String(Math.round(oh)) : '–');
  gizle($('hxH').nextElementSibling, !(oh != null && isFinite(oh)));
  let kal = null,
    va = null;
  try {
    // konum kesikken kalan yol ve varış saati uydurulmaz: 25 dakika susan konvoya geçmiş bir varış saati yazılıyordu (v259)
    if (R.length && !gecmis && !yayinKesik()) {
      kal = varisVar() || gorVaris() ? 0 : Math.max(0, CUM[CUM.length - 1] - prog) / 1000;
      const e = eta(last());
      // yolda konvoy yokken "şimdi çıkılsa" saati varış diye yazılmaz (v259)
      if (e && isFinite(e) && kal > 0.3 && (watchId != null || konvoyCanli())) va = e;
    }
  } catch (_) {}
  yaz($('hxK'), kal == null || !isFinite(kal) ? '–' : kal >= 100 ? String(Math.round(kal)) : ondalik(kal));
  gizle($('hxK').nextElementSibling, kal == null || !isFinite(kal));
  yaz($('hxV'), kal != null && kal <= 0.3 ? 'Varıldı' : va ? saatGun(va) : '–');
  htmlYaz(
    $('hxListe'),
    S.length
      ? '<div class="liste' +
          (S.length > 30 ? ' uzun' : '') +
          '">' +
          S.map((r, i) => {
            const o = r.o,
              ton = HM_TON[r.d[0]] || '',
              hz = r.kopuk ? '–' : o.sp > 0.7 ? Math.round(o.sp * 3.6) : 0,
              id = hxKimlik(o);
            return (
              '<button type="button" class="satir' +
              (HM.secili && HM.secili === id ? ' secili' : '') +
              '" data-is="git" data-no="' +
              i +
              '"' +
              (o.ll ? '' : ' disabled') +
              '><span class="satir-ik' +
              (o.ana ? ' komuta' : ton ? ' ' + ton : '') +
              '">' +
              ik(o.ana ? anaAracIk() : aracTipIk(o.tip, o.tur)) +
              '</span><span class="satir-govde"><span class="satir-ad kes">' +
              esc(o.plaka || 'Araç') +
              '</span><span class="satir-alt">' +
              esc(
                [r.not, r.sir, o.ben && Date.now() - o.t < 60000 ? 'şimdi' : o._ia ? 'arka plan, saat ' + saatGun(o.t) : kdOnce(o.t)]
                  .filter(Boolean)
                  .join(' · ')
              ) +
              '</span></span><span class="satir-yan"><span class="sayi">' +
              hz +
              ' km/sa</span><span class="etiket' +
              (ton ? ' ' + ton : '') +
              '">' +
              esc(r.d[1]) +
              '</span></span></button>'
            );
          }).join('') +
          '</div>'
      : okunmadi
        ? kdBosHtml()
        : formBosHTML('kamyon', 'Konum gönderen araç yok', 'Araçlar konvoya katılıp konum gönderdikçe burada görünür.')
  );
  if (HM.map && HM.map._loaded) {
    const gor = new Set();
    S.forEach(r => {
      const o = r.o;
      if (!o.ll) return;
      const id = hxKimlik(o);
      gor.add(id);
      const u = o.ana ? aracUst(anaArac().tip) : o.tur === 'kisi' ? '' : aracUst(o.tip),
        yon = o.ana ? CS.aci : (AR.M[o.c] || {}).hd;
      const h =
        '<div class="arac-isaret hm-arac' +
        (o.ana ? ' komuta' : '') +
        (u ? ' ustten kusb' : '') +
        (r.kopuk ? ' eski' : r.d[0] === 'ariza' ? ' alarm' : '') +
        (HM.secili === id ? ' secili' : '') +
        (u ? '" style="--yon:' + Math.round(yon || 0) + 'deg' : '') +
        '"><i>' +
        (u ? aracUstSvg(u) : ik(o.ana ? anaAracIk() : aracTipIk(o.tip, o.tur))) +
        '</i><b class="arac-plaka">' +
        esc(hxKisa(o.plaka || 'Araç')) +
        (r.kopuk ? '' : ' · ' + (o.sp > 0.7 ? Math.round(o.sp * 3.6) : 0)) +
        '</b></div>';
      let m = HM.mk.get(id);
      const yo = (m && m._yo) || { hd: yon },
        yer = o.ana ? aracGor() : aracYolda(o, yo, hxGuncelle, HM.map); // giderken yolun üstünde (026)
      if (!m) {
        m = L.marker(yer, {
          icon: L.divIcon({ className: '', iconSize: [0, 0], html: h }),
          zIndexOffset: o.ana ? 1000 : 0,
          keyboard: false
        });
        m._h = h;
        m._yo = yo;
        HM.mk.set(id, m);
        m.addTo(HM.ly);
      } else {
        m.setLatLng(yer);
        if (m._h !== h) {
          m.setIcon(L.divIcon({ className: '', iconSize: [0, 0], html: h }));
          m._h = h;
        }
      }
    });
    for (const [id, m] of HM.mk)
      if (!gor.has(id)) {
        HM.ly.removeLayer(m);
        HM.mk.delete(id);
      }
    hxEtiketDuzen();
  }
  const O = hxOlaylar();
  htmlYaz(
    $('hxAkis'),
    O.length
      ? '<div class="liste">' +
          O.map(
            o =>
              '<div class="satir sikisik"><span class="satir-ik ' +
              o.ton +
              '">' +
              ik(o.ik) +
              '</span><span class="satir-govde"><span class="satir-ad">' +
              esc(o.tx) +
              '</span></span><span class="satir-deger sayi">' +
              saatTarih(o.ts) +
              '</span></div>'
          ).join('') +
          '</div>'
      : formBosHTML('gecmis', 'Henüz olay yok', 'İntikal başladığında geçişler ve bildirimler burada görünür.')
  );
}
// Telefon yatay çevrilince (intikal sürüyorsa, 5 dk'da bir) harekât merkezini önerir; öneri 7 sn sonra kaybolur
(() => {
  let son = 0,
    sure = 0;
  const mq = matchMedia('(orientation: landscape) and (max-height: 600px)');
  const bak = () => {
    if (!mq.matches || document.body.classList.contains('hxAcik')) return;
    const aktif = watchId != null || CS.izle || (AR.L && AR.L.length);
    if (!aktif || Date.now() - son < 5 * 60000) return;
    son = Date.now();
    let p = $('hxOner');
    if (!p) {
      p = document.createElement('button');
      p.type = 'button';
      p.id = 'hxOner';
      p.className = 'hm-oner';
      p.hidden = true;
      p.innerHTML = ik('ekran') + 'Harekât Merkezi';
      p.onclick = () => {
        gizle(p, true);
        hxAc();
      };
      document.body.append(p);
    }
    gizle(p, false);
    clearTimeout(sure);
    sure = setTimeout(() => gizle(p, true), 7000);
  };
  try {
    mq.addEventListener('change', bak);
  } catch (_) {
    try {
      mq.addListener(bak);
    } catch (__) {}
  }
})();
