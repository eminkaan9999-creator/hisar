// ===== Plandan intikal başlat (rotayı uygula + takibi başlat + paylaşım ekranı) ve hızlı konvoyda haritadan nokta seçimi =====
// Planın rotasıyla intikali başlatır (sorulur): güzergah herkes için bu plan olur, sayfa yenilenir, takip bu telefondan başlar
async function plBaslat(p) {
  if (watchId != null) {
    toast('Önce süren intikali durdurun');
    return;
  }
  if (!p || !p.n || p.n.length < 2) {
    toast('Planda en az 2 nokta olmalı');
    return;
  }
  if (!kimSor(false) || !(await yeniKonvoySor())) return;
  if (
    !(await onay(
      '"' + String(p.ad || 'Konvoy').replace(/^⚡\s*/, '') + '" rotasıyla intikal başlatılsın mı?',
      'Güzergah herkes için bu plan olur; takip bu telefondan başlar.',
      // başlatma kırmızı değil: tasarımda .tehlike yalnız sil/durdur/bitir içindir
      { evet: 'Başlat' }
    ))
  )
    return;
  const ad = String(p.ad || 'Konvoy').replace(/^⚡\s*/, '');
  store.set('it_hizli', { t: Date.now(), ad, pl: (p.a && p.a[0] && p.a[0].plaka) || '', var: p.n[p.n.length - 1].ad, cikis: p.n[0].ad });
  try {
    await plUygula(p, true);
  } catch (e) {
    toast('Başlatılamadı: ' + (e.message || e));
  }
}
// Hızlı konvoyda varışı ya da ara durağı haritadan seçme kipine geçer: pencere kapanır, başlığın altında yönerge bandı
// çıkar; Vazgeç ya da Android geri tuşu pencereye döndürür
function hzHaritaSec(tur) {
  HZ.hm = tur;
  pencereKapat('ovHizli');
  yaz($('hzBantT'), tur === 'ara' ? 'Haritaya dokunun: ara durak' : 'Haritaya dokunun: varış noktası');
  sinifYaz($('hzBant'), 'acik', true);
  haritaSecYaz();
  geriEkle('hzHarita', hzHaritaVazgec);
  try {
    if (map.getZoom() < 8) map.setZoom(8);
  } catch (_) {}
}
// Haritadan seçim kipini bitirir: bant kapanır
function hzHaritaBitir() {
  HZ.hm = null;
  geriSil('hzHarita');
  sinifYaz($('hzBant'), 'acik', false);
  haritaSecYaz();
}
// Haritadan seçimden vazgeçer ve pencereye döner
function hzHaritaVazgec() {
  hzHaritaBitir();
  pencereAc('ovHizli');
}
map.on('click', async e => {
  if (!HZ.hm) return;
  const tur = HZ.hm;
  hzHaritaBitir();
  const ll = [e.latlng.lat, e.latlng.lng];
  toast('Yer adı bulunuyor…');
  let ad = 'Seçilen nokta';
  try {
    const y = await yerAdiBul(ll);
    ad = y.kisa.startsWith('Konum ') ? 'Seçilen nokta' : y.kisa;
    // çıkışla aynı ilçedeyse köyün, mahallenin adı
    if (HZ.cikisAd && araKucuk(ad) === araKucuk(HZ.cikisAd)) ad = (await yerAdiYerel(ll, 15, true)) || ad;
  } catch (_) {}
  const x = { ll, ad: String(ad).slice(0, 40) };
  if (tur === 'ara') {
    HZ.ara.push(x);
    HZ.araMod = false;
  } else HZ.var = x;
  hzCiz();
  pencereAc('ovHizli');
});
// "az önce", "12 dk önce", "3 sa önce", "2 gün önce", bir haftadan eskiyse tarih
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
