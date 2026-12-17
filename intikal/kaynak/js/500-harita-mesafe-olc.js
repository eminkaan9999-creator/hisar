// ===== Mesafe ölçme (haritaya dokunarak) =====
const OLC = { on: false, P: [], ly: L.layerGroup() };
function olcMetin(m) {
  return m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km';
}
function olcCiz() {
  OLC.ly.clearLayers();
  let top = 0;
  OLC.P.forEach((p, i) => {
    if (i) top += hav(OLC.P[i - 1], p);
    L.circleMarker(p, { radius: 6, color: '#fff', weight: 2, fillColor: '#ffb300', fillOpacity: 1, interactive: false }).addTo(OLC.ly);
    if (i)
      L.marker(p, {
        interactive: false,
        icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="olcE">' + olcMetin(top) + '</div>' })
      }).addTo(OLC.ly);
  });
  if (OLC.P.length > 1) L.polyline(OLC.P, { color: '#ffb300', weight: 4, dashArray: '8 8', interactive: false }).addTo(OLC.ly);
  const t = $('olcT');
  if (t)
    t.innerHTML =
      OLC.P.length < 2
        ? '📏 Haritada ' + (OLC.P.length ? 'ikinci' : 'ilk') + ' noktaya dokunun'
        : '📏 Toplam <b>' + olcMetin(top) + '</b> · ' + OLC.P.length + ' nokta';
  const g = $('olcGeri');
  if (g) g.disabled = !OLC.P.length;
}
function olcBasla() {
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  try {
    cekmeceKapat();
  } catch (_) {}
  OLC.on = true;
  OLC.P = [];
  if (!map.hasLayer(OLC.ly)) OLC.ly.addTo(map);
  let b = $('olcBant');
  if (!b) {
    b = document.createElement('div');
    b.id = 'olcBant';
    b.className = 'plBant';
    b.innerHTML = '<span id="olcT"></span><button id="olcGeri">Geri al</button><button id="olcX">Bitir</button>';
    document.body.append(b);
    $('olcGeri').onclick = () => {
      OLC.P.pop();
      olcCiz();
    };
    $('olcX').onclick = olcBitir;
  }
  b.hidden = false;
  olcCiz();
}
function olcBitir() {
  OLC.on = false;
  OLC.P = [];
  OLC.ly.clearLayers();
  const b = $('olcBant');
  if (b) b.hidden = true;
}
map.on('click', e => {
  if (!OLC.on) return;
  OLC.P.push([e.latlng.lat, e.latlng.lng]);
  olcCiz();
});
$('bOlc').onclick = olcBasla;
