// ===== Canlı konum paylaşımı (yaya ya da araç, Google canlı konum gibi) =====
const CK = { w: null, ll: null, sp: null, acc: null, son: 0, t: 0 };
function adKisa(ad) {
  ad = adDuzelt(ad || '');
  return ad || 'Personel';
}
async function canliGonder(ayril) {
  if (!CK.ll && !ayril) return;
  CK.son = Date.now();
  const k = kimBilgi();
  await satirYaz('v' + k.c, {
    c: k.c,
    ad: k.ad || '',
    plaka: adKisa(k.ad),
    tip: 'Personel',
    gorev: 'Canlı konum',
    tur: 'kisi',
    varis: '',
    pub: (AK.k && AK.k.pub) || (store.get('it_ecdh') || {}).pub || '',
    kom: k.ad || '',
    tel: '',
    ll: CK.ll || null,
    sp: CK.sp,
    acc: CK.acc,
    t: Date.now(),
    ayril: !!ayril
  });
}
async function canliBasla(sessiz) {
  if (!kimSor(false)) {
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  if (AR.w != null) {
    toast('Zaten araç olarak konumunuz paylaşılıyor');
    return;
  }
  if (CK.w != null) {
    canliSerit();
    return;
  }
  try {
    CK.w = navigator.geolocation.watchPosition(
      p => {
        if (!fixIyiMi(FS_CK, p)) return;
        CK.ll = [p.coords.latitude, p.coords.longitude];
        CK.sp = p.coords.speed > 0.7 ? p.coords.speed : 0;
        CK.acc = p.coords.accuracy;
        CK.t = Date.now();
        if (Date.now() - CK.son > 10000) canliGonder();
        canliSerit();
      },
      e => {
        if (e && e.code === 1) toast('Konum izni verilmedi');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
  } catch (_) {
    toast('Konum alınamadı');
    return;
  }
  try {
    wake = await navigator.wakeLock.request('screen');
  } catch (_) {}
  store.set('it_canli', 1);
  canliSerit();
  if (!sessiz) toast('📍 Canlı konumunuz paylaşılıyor');
}
function canliDurdur() {
  try {
    navigator.geolocation.clearWatch(CK.w);
  } catch (_) {}
  CK.w = null;
  try {
    if (watchId == null && AR.w == null && wake && !wake.released) {
      wake.release();
      wake = null;
    }
  } catch (_) {}
  store.del('it_canli');
  canliGonder(true);
  canliSerit();
  toast('Canlı konum paylaşımı durdu');
}
function canliSerit() {
  let el = $('canliSerit');
  const on = CK.w != null;
  const b = $('bCanli');
  if (b) {
    const sp = b.querySelector('span');
    if (sp) sp.textContent = on ? 'Canlı konum paylaşılıyor – durdur' : 'Canlı konumumu paylaş';
  }
  if (!on) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'canliSerit';
    document.body.append(el);
  }
  const yas = CK.t ? Math.round((Date.now() - CK.t) / 1000) : null;
  el.innerHTML =
    '<i></i><span><b>Canlı konum açık</b><small>' +
    (CK.ll
      ? (yas < 30 ? 'Konum güncel' : 'Konum ' + yas + ' sn önce') +
        (CK.acc ? ' · ±' + Math.round(CK.acc) + ' m' : '') +
        ' · uygulamayı açık tutun'
      : 'Konum alınıyor…') +
    '</small></span><button id="csLink">🔗</button><button id="csDur">Durdur</button>';
  $('csDur').onclick = canliDurdur;
  $('csLink').onclick = () => izlemeLinkiPaylas(kimBilgi().c, adKisa(kimBilgi().ad), '');
}
$('bCanli').onclick = () => {
  try {
    cekmeceKapat();
  } catch (_) {}
  if (CK.w != null) canliDurdur();
  else canliBasla();
};
setInterval(() => {
  if (CK.w != null) {
    if (Date.now() - CK.son > 10000) canliGonder();
    canliSerit();
  }
}, 10000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && CK.w != null) canliGonder();
});
setTimeout(() => {
  if (store.get('it_canli') && AR.w == null) canliBasla(true);
}, 3000);
