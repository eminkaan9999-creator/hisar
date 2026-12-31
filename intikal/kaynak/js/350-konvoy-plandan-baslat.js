// ===== Plandan intikal başlat (rotayı uygula + takibi başlat + paylaşım ekranı); yol tarifinde ve hızlı konvoyda haritadan yer seçme =====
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
      '"' + plAdKisa(p.ad) + '" rotasıyla intikal başlatılsın mı?',
      'Güzergah herkes için bu plan olur; takip bu telefondan başlar.',
      // başlatma kırmızı değil: tasarımda .tehlike yalnız sil/durdur/bitir içindir
      { evet: 'Başlat' }
    ))
  )
    return;
  store.set('it_hizli', {
    t: Date.now(),
    ad: plAdKisa(p.ad),
    pl: (p.a && p.a[0] && p.a[0].plaka) || '',
    var: p.n[p.n.length - 1].ad,
    cikis: p.n[0].ad
  });
  try {
    await plUygula(p, true);
  } catch (e) {
    toast('Başlatılamadı: ' + (e.message || e));
  }
}
/* Haritadan yer seçme (aramanın "Haritadan seç" satırı, 520): harita bütün ekrandır, üstte yönerge bandı durur. Dokunulan yer, adıyla
   sec({ ad, ll }) olarak verilir; "Vazgeç" ve telefonun geri tuşu aramaya döndürür (vazgec) */
function hzHaritaSec(baslik, sec, vazgec) {
  HZ.hm = { sec, vazgec };
  yaz($('hzBantT'), 'Haritaya dokunun: ' + baslik.toLocaleLowerCase('tr'));
  sinifYaz($('hzBant'), 'acik', true);
  haritaSecYaz();
  geriEkle('hzHarita', hzHaritaVazgec);
  try {
    if (map.getZoom() < 8) map.setZoom(8);
  } catch (_) {}
}
/* Haritada bir yer seçilirken (varış, durak, plan ve güzergah noktası, ölçme) simgeye, iğneye, araca ya da süre yazısına dokunuş da haritaya
   dokunuştur: seçilen yer onun yeridir (m: işareti, ad: yerin kendi adı). Yoksa üstüne kartı ya da "Geçildi mi?" sorusu açılıyor, seçim yarıda
   kalıyordu. true: dokunuş haritaya verildi */
function haritaSecimi(m, ad) {
  if (!(HZ.hm || DZ.sec || PL.ekle || OLC.on)) return false;
  map.fire('click', { latlng: m.getLatLng(), ad });
  return true;
}
// Haritadan seçim kipini bitirir: bant kapanır
function hzHaritaBitir() {
  HZ.hm = null;
  geriSil('hzHarita');
  sinifYaz($('hzBant'), 'acik', false);
  haritaSecYaz();
}
function hzHaritaVazgec() {
  const v = HZ.hm && HZ.hm.vazgec;
  hzHaritaBitir();
  if (v) v();
}
map.on('click', async e => {
  if (!HZ.hm) return;
  const { sec } = HZ.hm,
    ll = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
  hzHaritaBitir();
  let ad = e.ad;
  try {
    ad = ad || (await yerAdiYerel(ll, 15));
    // çıkışla aynı ilçedeyse köyün, mahallenin adı
    if (ad && HZ.bas && araKucuk(ad) === araKucuk(HZ.bas.ad)) ad = (await yerAdiYerel(ll, 15, true)) || ad;
  } catch (_) {}
  sec({ ll, ad: String(ad || 'Seçilen nokta').slice(0, 40) });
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
