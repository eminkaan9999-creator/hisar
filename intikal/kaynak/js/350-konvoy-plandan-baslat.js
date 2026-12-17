// ===== Plandan intikal başlat (rotayı uygula + takibi başlat + paylaşım ekranı) =====
async function plBaslat(p) {
  if (watchId != null) {
    toast('Önce süren intikali durdurun');
    return;
  }
  if (!p || !p.n || p.n.length < 2) {
    toast('Planda en az 2 nokta olmalı');
    return;
  }
  if (!kimSor(false)) return;
  if (!confirm('"' + p.ad + '" rotasıyla intikal başlatılsın mı?\n\nGüzergah herkes için bu plan olur, takip bu telefondan başlar.'))
    return;
  const ad = String(p.ad || 'Konvoy').replace(/^⚡\s*/, '');
  store.set('it_hizli', { t: Date.now(), ad, pl: (p.a && p.a[0] && p.a[0].plaka) || '', var: p.n[p.n.length - 1].ad, cikis: p.n[0].ad });
  try {
    await plUygula(p, true);
  } catch (e) {
    toast('Başlatılamadı: ' + (e.message || e));
  }
}
// ===== Hızlı konvoy: haritadan nokta seç =====
HZ.hm = null;
function hzHaritaSec(tur) {
  HZ.hm = tur;
  $('ovHizli').classList.remove('open');
  let b = $('hzBant');
  if (!b) {
    b = document.createElement('div');
    b.id = 'hzBant';
    b.className = 'plBant';
    b.innerHTML = '<span id="hzBantT"></span><button id="hzBantX">Vazgeç</button>';
    document.body.append(b);
    $('hzBantX').onclick = () => {
      HZ.hm = null;
      b.hidden = true;
      $('ovHizli').classList.add('open');
    };
  }
  $('hzBantT').textContent = tur === 'ara' ? 'Haritaya dokunun: ara durak' : 'Haritaya dokunun: varış noktası';
  b.hidden = false;
  try {
    if (map.getZoom() < 8) map.setZoom(8);
  } catch (_) {}
}
map.on('click', async e => {
  if (!HZ.hm) return;
  const tur = HZ.hm;
  HZ.hm = null;
  $('hzBant').hidden = true;
  const ll = [e.latlng.lat, e.latlng.lng];
  toast('Yer adı bulunuyor…');
  let ad = 'Seçilen nokta';
  try {
    const y = await yerAdiBul(ll);
    ad = y.kisa.startsWith('Konum ') ? 'Seçilen nokta' : y.kisa;
  } catch (_) {}
  const x = { ll, ad: String(ad).slice(0, 40) };
  if (tur === 'ara') HZ.ara.push(x);
  else HZ.var = x;
  hzCiz();
  $('ovHizli').classList.add('open');
});

function onceYaz(t) {
  const dk = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (dk < 1) return 'az önce';
  if (dk < 60) return dk + ' dk önce';
  const sa = Math.round(dk / 60);
  if (sa < 24) return sa + ' sa önce';
  const g = Math.round(sa / 24);
  if (g < 7) return g + ' gün önce';
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}
window.__hazir = 1;
try {
  document.getElementById('bekci') && document.getElementById('bekci').remove();
} catch (_) {}
