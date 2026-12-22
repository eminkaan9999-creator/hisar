// ===== Mesafe ölçme: haritaya dokunarak noktalar eklenir; toplam uzunluk üst şeritte (#olcBant) =====
// Şerit, yol tarifinin üst katmanı gibi başlığı ve güzergah şeridini örter; haritadaki düğmelere binmez.
// on: ölçüm açık · P: noktalar · ly: çizim · kart: sayfaya takılıp sökülen şerit (ilk ölçümde kurulur)
const OLC = { on: false, P: [], ly: L.layerGroup(), kart: null };
// Ölçü yazımı: 850 m · 2.35 km · 41.2 km
function olcMetin(m) {
  return m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km';
}
// Ölçüm şeridini bir kez kurar (Geri al, Temizle, Bitir)
function olcKart() {
  if (OLC.kart) return OLC.kart;
  const b = document.createElement('div');
  b.id = 'olcBant';
  b.className = 'olc-bant';
  b.setAttribute('role', 'region');
  b.setAttribute('aria-label', 'Mesafe ölçme');
  b.innerHTML =
    '<div class="olc-bant-ic"><div class="kart-bas"><span class="satir-ik uyari">' +
    ik('cetvel') +
    '</span><h3 class="kart-ad" id="olcT" aria-live="polite"></h3><button type="button" class="dugme-ik" id="olcGeri" aria-label="Son noktayı geri al">' +
    ik('sifirla') +
    '</button></div><div class="eylemler"><button type="button" class="dugme" id="olcTemizle">Temizle</button><button type="button" class="dugme ana" id="olcX">Bitir</button></div></div>';
  b.querySelector('#olcGeri').onclick = () => {
    OLC.P.pop();
    olcCiz();
  };
  b.querySelector('#olcTemizle').onclick = () => {
    OLC.P = [];
    olcCiz();
  };
  b.querySelector('#olcX').onclick = olcBitir;
  bantIzle(b); // haritadaki düğmeler şeridin altına iner (440)
  return (OLC.kart = b);
}
// Noktaları, çizgiyi, ara toplam etiketlerini ve kartı yeniler
function olcCiz() {
  OLC.ly.clearLayers();
  const renk = ytRenk('--kehribar', '#f2b33d'),
    kenar = ytRenk('--yazi', '#e9eef5'),
    n = OLC.P.length;
  if (n > 1) L.polyline(OLC.P, { color: renk, weight: 4, dashArray: '8 8', interactive: false }).addTo(OLC.ly);
  let top = 0;
  OLC.P.forEach((p, i) => {
    if (i) top += hav(OLC.P[i - 1], p);
    L.circleMarker(p, { radius: 6, color: kenar, weight: 2, fillColor: renk, fillOpacity: 1, interactive: false }).addTo(OLC.ly);
    if (i)
      L.marker(p, {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="olc-etiket">' + olcMetin(top) + '</div>' })
      }).addTo(OLC.ly);
  });
  const k = olcKart();
  htmlYaz(
    k.querySelector('#olcT'),
    (n < 2 ? 'Mesafe ölç' : olcMetin(top)) +
      '<small>' +
      (!n ? 'Haritada ilk noktaya dokunun' : n < 2 ? 'İkinci noktaya dokunun' : n + ' nokta · eklemek için dokunun') +
      '</small>'
  );
  k.querySelector('#olcGeri').disabled = !n;
  k.querySelector('#olcTemizle').disabled = !n;
  try {
    olcEk();
  } catch (_) {}
}
// Ölçmeyi başlatır: pencereler ve yol tarifi kapanır, şerit sayfaya takılır
function olcBasla() {
  document.querySelectorAll('.ov.open').forEach(ov => {
    if (!ov.hasAttribute('data-kalici')) pencereKapat(ov);
  });
  try {
    cekmeceKapat();
  } catch (_) {}
  if (YT.acik) ytKapat();
  OLC.on = true;
  OLC.P = [];
  if (!map.hasLayer(OLC.ly)) OLC.ly.addTo(map);
  document.body.append(olcKart());
  geriEkle('olc', olcBitir);
  haritaSecYaz();
  olcCiz();
}
// Ölçmeyi bitirir: çizim silinir, şerit sökülür
function olcBitir() {
  if (!OLC.on) return;
  OLC.on = false;
  OLC.P = [];
  OLC.ly.clearLayers();
  if (OLC.kart) OLC.kart.remove();
  haritaSecYaz();
  geriSil('olc');
}
map.on('click', e => {
  if (!OLC.on) return;
  OLC.P.push([e.latlng.lat, e.latlng.lng]);
  olcCiz();
});
