// ===== İzleme linki: bir intikali/aracı canlı izle, oluşturan ekibe mesaj at =====
// Bir aracın (ya da canlı konum paylaşan kişinin) izleme linkini paylaşır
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
const HDF = { ilk: true, o: null, h: null };
/* İzleme linkiyle açılan telefonda haritanın üstünde izlenen aracın kartı (#anaYuvaUst içinde .kart.hud): plaka, hız,
   son konum yaşı; ekibe mesaj, haritada göster, izlemeyi bırak */
function hedefKartCiz() {
  let h = store.get('it_hedef');
  if (h && Date.now() - h.t > 3 * 24 * 3600e3) {
    store.del('it_hedef');
    h = null;
  }
  let el = $('hedefKart');
  if (!h) {
    if (el) el.remove();
    sinifYaz(document.body, 'hedefVar', false);
    return;
  }
  if (!el) {
    el = document.createElement('section');
    el.id = 'hedefKart';
    el.className = 'kart hud izle-hedef';
    el.setAttribute('aria-label', 'İzlenen araç');
    el.addEventListener('click', hedefKartTikla);
    ($('anaYuvaUst') || document.body).append(el);
  }
  sinifYaz(document.body, 'hedefVar', true);
  const o = ((typeof AR !== 'undefined' && AR.L) || []).find(x => x.c === h.c);
  HDF.o = o || null;
  HDF.h = h;
  if (o && HDF.ilk) {
    HDF.ilk = false;
    try {
      follow = false;
      haritaGez(); // harita kendi konumumuza geri dönmesin
      map.setView(o.ll, Math.max(map.getZoom(), 13));
    } catch (_) {}
  }
  const yas = o ? (Date.now() - o.t) / 60000 : 0,
    dur = !o
      ? 'Araç konumu bekleniyor…'
      : (o._kopuk
          ? Math.round(yas) + ' dk konum yok'
          : (o.sp > 0.5 ? Math.round(o.sp * 3.6) + ' km/sa' : 'duruyor') +
            (o._ia ? ' · arka plan, saat ' + hm(o.t) : yas >= 1 ? ' · ' + Math.round(yas) + ' dk önce' : ' · canlı')) +
        (o && o._rel ? ' · ' + o._rel : '');
  sinifYaz(el, 'olumlu', !!o && !o._kopuk);
  sinifYaz(el, 'uyari', !!o && !!o._kopuk);
  htmlYaz(
    el,
    '<div class="kart-bas">' +
      '<button type="button" class="izle-hedef-ad" data-is="detay"' +
      (o ? '' : ' disabled') +
      '><span class="satir-ik">' +
      (o ? aracSVG(o.tur === 'kisi' ? 'kisi' : aracGorSinif(o.tip), 28) : ik('kamyon')) +
      '</span><span class="kart-ad kes">' +
      esc(o ? o.plaka || 'Araç' : 'İzlenen araç') +
      (o && o.varis ? ' → ' + esc(o.varis) : '') +
      '<small class="kes">' +
      esc(dur) +
      '</small></span></button>' +
      '<button type="button" class="dugme-ik" data-is="msj" aria-label="Ekibe mesaj">' +
      ik('mesaj') +
      '</button><button type="button" class="dugme-ik" data-is="git" aria-label="Haritada göster"' +
      (o ? '' : ' disabled') +
      '>' +
      ik('konum') +
      '</button><button type="button" class="dugme-ik" data-is="kapat" aria-label="İzlemeyi bırak">' +
      ik('kapat') +
      '</button></div>'
  );
}
// İzlenen araç kartındaki düğmeler (olay yetkilendirme)
function hedefKartTikla(e) {
  const b = e.target.closest('[data-is]');
  if (!b || b.disabled) return;
  const o = HDF.o,
    h = HDF.h;
  if (b.dataset.is === 'msj') {
    if (!kimSor(false) || !h) return;
    msjAc(h.c);
  } else if (b.dataset.is === 'git' && o) {
    try {
      follow = false;
      haritaGez();
      map.setView(o.ll, Math.max(map.getZoom(), 14));
    } catch (_) {}
  } else if (b.dataset.is === 'kapat') {
    store.del('it_hedef');
    hedefKartCiz();
    toast('Araç izlemesi kapatıldı');
  } else if (b.dataset.is === 'detay' && o) aracDetay(o);
}
setInterval(() => {
  if (!document.hidden) hedefKartCiz();
}, 5000);
setTimeout(hedefKartCiz, 2500);
