// ===== İzleme kipi: ana satırın saati, izlemenin temiz başlaması ve kapanması =====

// Kanalın ana satırı: izlerken konvoyun yayını; takip sürerken başka telefonun devralıp almadığı
agIsi(() => (watchId != null ? 25000 : CS.izle ? 9000 : 0), sbKonumOku);
// Yeni izleme, öncekinin (ya da bu telefonun kendi takibinin) kalıntısıyla başlamaz: ilk yayın yeniden işlenir
function izlemeTemiz() {
  Object.assign(CS, { izleOk: 0, uzakSon: false, uzakKim: '', yerKim: '', gorKim: '' });
  CS.taban = CS.uzakKK = CS.gorAn = null;
  CS.gorVar = CS.gorTazeT = 0;
  CS.yayinT = CS.satAlT = CS.yerAlT = CS.yayinAlT = CS.yayinGelT = 0;
}
// Komutan (uzaktan izleme) kipini kapatır
function izlemeDurdur() {
  if (!(prog > 0)) izleIzYaz(0); // hiç ilerleme görülmedi (080)
  document.body.classList.remove('komutan');
  gizle($('kmt'), true);
  $('bMenu').before($('bIzle'));
  if (CS.es) {
    CS.es.close();
    CS.es = null;
  }
  CS.izle = false;
  CS.baskaYol = 0;
  store.set('it_izle', 0);
  store.del('it_izleOto');
  store.del('it_izleAc');
  izleDugmeYaz(false);
  if (watchId == null) $('gps').className = 'dot';
}
