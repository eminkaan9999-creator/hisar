// ===== İzleme linki: bir intikali/aracı canlı izle, oluşturan ekibe mesaj at =====
function izlemeLinkiPaylas(c, plaka, varis) {
  const k = kisaKod();
  if (!k) {
    toast('İzleme linki için kurulumun kısa linkle yapılmış olması gerekir');
    return;
  }
  const url = location.origin + location.pathname + '#a=' + k + '.izle-' + String(c || '').replace(/[^A-Za-z0-9_-]/g, '');
  paylas(
    'HİSAR İntikal Takip – ' +
      (plaka ? plaka + ' ' : '') +
      'canlı izleme' +
      (varis ? ' (' + varis + ')' : '') +
      '.\nLinki açın; aracı haritada canlı izleyin, ekibe uygulamadan mesaj atın:\n' +
      url
  );
}
(() => {
  const m = KISA && /\.izle-([A-Za-z0-9_-]+)$/.exec(KISA);
  if (m) {
    store.set('it_hedef', { c: m[1], t: Date.now() });
    if (store.get('it_rol') === 'arac' && !store.get('it_aracAktif')) store.set('it_rol', '');
    store.set('it_izle', 1);
  }
})();
const HDF = { ilk: true };
function hedefKartCiz() {
  let h = store.get('it_hedef');
  if (h && Date.now() - h.t > 3 * 24 * 3600e3) {
    store.del('it_hedef');
    h = null;
  }
  let el = $('hedefKart');
  if (!h) {
    if (el) el.remove();
    document.body.classList.remove('hedefVar');
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'hedefKart';
    document.body.append(el);
  }
  document.body.classList.add('hedefVar');
  const o = ((typeof AR !== 'undefined' && AR.L) || []).find(x => x.c === h.c);
  if (o && HDF.ilk) {
    HDF.ilk = false;
    try {
      follow = false;
      map.setView(o.ll, Math.max(map.getZoom(), 13));
    } catch (_) {}
  }
  const yas = o ? (Date.now() - o.t) / 60000 : 0,
    dur = !o
      ? 'Araç konumu bekleniyor…'
      : (o._kopuk
          ? '⚠ ' + Math.round(yas) + ' dk konum yok'
          : (o.sp > 0.5 ? Math.round(o.sp * 3.6) + ' km/sa' : 'duruyor') + (yas >= 1 ? ' · ' + Math.round(yas) + ' dk önce' : ' · canlı')) +
        (o && o._rel ? ' · ' + o._rel : '');
  el.innerHTML =
    '<span class="hkIk">' +
    (o ? aracSVG(aracSinif(o.tip), 34) : '🚛') +
    '</span><span class="hkMt"><b>' +
    esc(o ? o.plaka || 'Araç' : 'İzlenen araç') +
    (o && o.varis ? ' → ' + esc(o.varis) : '') +
    '</b><small>' +
    esc(dur) +
    '</small></span>' +
    '<button id="hkMsj" aria-label="Ekibe mesaj">💬</button><button id="hkGit" aria-label="Haritada göster"' +
    (o ? '' : ' disabled') +
    '>📍</button><button id="hkX" aria-label="İzlemeyi bırak">✕</button>';
  $('hkMsj').onclick = () => {
    if (!kimSor(false)) return;
    msjAc(h.c);
  };
  $('hkGit').onclick = () => {
    if (o) {
      try {
        follow = false;
        map.setView(o.ll, Math.max(map.getZoom(), 14));
      } catch (_) {}
    }
  };
  $('hkX').onclick = () => {
    store.del('it_hedef');
    hedefKartCiz();
    toast('Araç izlemesi kapatıldı');
  };
  el.querySelector('.hkMt').onclick = () => {
    if (o) aracDetay(o);
  };
}
setInterval(() => {
  if (!document.hidden) hedefKartCiz();
}, 5000);
setTimeout(hedefKartCiz, 2500);
