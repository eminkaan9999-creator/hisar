// ===== Araç resimleri (v281): araçların gerçeğe yakın görünüşü, üstten ve çapraz =====
/* Resimler gorsel/arac-<ARES.V>/ klasöründedir; bu uygulama için üretildi (üç boyutlu model → resim: kaynak/arac-model). Yenilenen resim yeni
   klasöre konur, hizmet işçisinin listesi de (sw.js RESIM) onunla değişir.
   u-<ad>: üstten, burun yukarı, 40×72 (harita işareti, üstteki yol çizgisi, paylaşılan görsel). Gerekince iner ve simgenin (html/006 #u-<ad>)
   içine konur: <use href="#u-…"> kullanan her yer kendiliğinden resme geçer; inene dek, inmezse de çizim durur. Tuval SVG'nin içindeki resmi
   çizmez: 068 tvCiz resmin kendisini (ARES.u) alır.
   y-<ad>: çapraz, 3×2 (listeler, araç kartı): aracGorsel; inmezse yerine 620'deki siluet gelir */
const ARES = { V: 1, u: {}, y: {}, ad: new Map() };
const aracResimYol = (tur, ad) => 'gorsel/arac-' + ARES.V + '/' + tur + '-' + ad + '.webp';
// Üstten resmi ister: bir kez iner; inmediyse bir dakika sonra, yeniden sorulunca bir daha denenir
function aracResimAl(ad) {
  let k = ARES.u[ad];
  if (k && (k.r || Date.now() - k.t < 60000)) return k.soz;
  const r = new Image();
  k = ARES.u[ad] = { t: Date.now(), r: null };
  return (k.soz = new Promise(z => {
    r.onload = () => {
      k.r = r;
      const s = $('u-' + ad);
      if (s) s.innerHTML = '<image href="' + aracResimYol('u', ad) + '" width="40" height="72"/>';
      z();
    };
    r.onerror = () => z();
    r.src = aracResimYol('u', ad);
  }));
}
// Paylaşılan görsel çizilmeden önce: planın, konvoyun ve bu telefonun araçlarının resmi insin (en çok 1,5 sn beklenir)
function aracResimBekle() {
  const T = [anaArac(), ...konvoyAraclari(), ...(AR.L || [])].map(a => a && aracUst(a.tip)).filter(Boolean);
  return Promise.race([Promise.all([...new Set(T)].map(aracResimAl)), new Promise(z => setTimeout(z, 1500))]);
}
// Aracın çapraz görünüşü; resmi olmayan sınıfta (yaya, iş makinesi, bilinmeyen) ve az önce inmediyse siluet. w: genişlik (px)
function aracGorsel(sinif, tip, w) {
  const ad = aracResAd(sinif, tip);
  if (!ad || Date.now() - (ARES.y[ad] || 0) < 60000) return aracSVG(sinif, Math.round(w * 0.8));
  return (
    '<img class="arac-res" src="' +
    aracResimYol('y', ad) +
    '" width="' +
    w +
    '" height="' +
    Math.round((w * 2) / 3) +
    '" alt="" decoding="sync" data-ad="' +
    ad +
    '" data-s="' +
    sinif +
    '">'
  );
}
document.addEventListener(
  'error',
  e => {
    const r = e.target;
    if (!r || !r.classList || !r.classList.contains('arac-res')) return;
    ARES.y[r.dataset.ad] = Date.now();
    for (let u = r.parentNode; u; u = u.parentNode) if (u._hy) u._hy = ''; // htmlYaz "aynı içerik" deyip silueti orada bırakmasın
    r.outerHTML = aracSVG(r.dataset.s, Math.round(r.width * 0.8));
  },
  true
);
// Ana ekranda, yola çıkmadan: güzergahın solunda binilecek araç; dokununca "Hangi araçtasınız?" (531). Aracın tipi yazılmamışsa görünmez
function anaAracYaz(hazir) {
  const b = $('anaArac'),
    a = hazir ? anaArac() : null,
    s = a && a.tip ? aracGorSinif(a.tip) : '',
    var_ = !!s && !!aracResAd(s, a.tip);
  if (var_) {
    htmlYaz(b, aracGorsel(s, a.tip, 84));
    b.setAttribute('aria-label', 'Aracınız: ' + a.tip + '. Değiştirmek için dokunun');
  }
  gizle(b, !var_);
}
$('anaArac').onclick = () => aracimAc();
// Konum gönderen araç yokken konvoy ekranlarının resmi (630, 750): üç araç yan yana
const aracBos = () =>
  '<span class="bos-arac" aria-hidden="true">' +
  ['Kirpi', 'Kamyon', 'Otobüs'].map(t => aracGorsel(aracGorSinif(t), t, 96)).join('') +
  '</span>';
// Liste satırının başı: aracın resmi; resmi yoksa (yaya, tipi yazılmamış araç) dairede simgesi
function aracBas(tip, tur, simge, ton) {
  const s = tur === 'kisi' ? '' : aracGorSinif(tip);
  return s && aracResAd(s, tip)
    ? '<span class="arac-sil">' + aracGorsel(s, tip, 60) + '</span>'
    : '<span class="satir-ik' + (ton ? ' ' + ton : '') + '">' + ik(simge) + '</span>';
}
