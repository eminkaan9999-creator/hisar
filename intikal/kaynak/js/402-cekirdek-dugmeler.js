// ===== İntikal düğmeleri: başlat/durdur, mola, bildirim, uzaktan izleme, sıfırlama, gidiş/dönüş =====
$('bStart').onclick = () => startStop({ elle: 1 });
$('bMolaVer').onclick = molaSor; // Mola ya da Konaklama (252)
$('bKonak').onclick = konakAc; // "Konaklamalı mola": yolda aynı pencere, yola çıkmadan gecenin planı (252)
$('bBildirim').onclick = () => bildirimAc();
$('bBildM').onclick = () => bildirimAc();
/* elle bırakılan izleme o intikal için kendiliğinden yeniden açılmaz; elle açılan izleme kendiliğinden kapanmaz (560 konvoyOtoIzle) */
$('bIzle').onclick = () => {
  if (CS.izle || CS.es) {
    store.set('it_izleBirak', CS.sbGor || 0);
    izlemeDurdur();
    store.del('it_izleHep'); // kullanıcı izlemekten vazgeçti (560 izlemeBit)
  } else {
    store.del('it_izleOto');
    izlemeBaslat();
  }
};
// "İlerlemeyi sıfırla": bu yönün ilerlemesi, izi, son konum kaydı, öğrenilen sapmalar ve arşiv işareti silinir (R2-08, R2-20)
$('bReset').onclick = async () => {
  if (
    !(await onay(
      (yon === 'G' ? 'Gidiş' : 'Dönüş') + ' ilerlemesi sıfırlansın mı?',
      'Geçilen noktalar ve bilgi notu maddeleri silinir.' + (gcKalir() ? ' Raporu Geçmiş intikaller’de kalır.' : ''),
      {
        evet: 'Sıfırla',
        tehlike: true
      }
    ))
  )
    return;
  gcBak(1); // biten ya da durdurulan intikalin raporu saklanır (205)
  /* günler önceki intikalin ilerlemesi siliniyorsa aynı güzergâhta yeni bir intikal başlıyor demektir: notun bilgileri de boş şablona döner, eski maddeler geri gelmez */
  try {
    const son_ = nbSonOlay(EV),
      n_ = CFG.n;
    if (n_ && son_ && Date.now() - son_ > 12 * 3600e3 && (n_.nv || 0) <= son_) {
      CFG.i = {};
      nbYeniYaz(n_, nbBosVeri());
      store.set('it_tn2_' + yon, 0);
      store.set('it_cfg', CFG);
      nbKutuSifirla();
      nbKirli();
    }
  } catch (_) {}
  intikalSifirla([yon]);
  saveProg();
  if (map.hasLayer(bus)) map.removeLayer(bus);
  RC.hat = '';
  RC.ikon = [];
  arsivUygula();
  render(true);
  try {
    nbTazele();
  } catch (_) {}
};
/* Gidiş/dönüş değiştirir. Takip sürerken değiştirilemez (R2-10: takip öbür yönün kaydına sahte geçişler yazıyordu);
   değişince oturumdaki geçiş sayaçları ve hız örnekleri de sıfırlanır. Değiştiyse true döner. */
function setYon(y) {
  if (y === yon) return true;
  if (watchId != null) {
    toast('Takip sürerken yön değiştirilemez. Önce intikali durdurun.');
    return false;
  }
  gcBak(); // az önce biten intikal (205)
  yon = y;
  store.set('it_yon', y);
  store.set('it_yonT', Date.now()); // günler önceki intikalin dönüşü "eski güzergah" sayılmaz (155)
  lastFix = null;
  lastFixT = null;
  offRoute = false;
  CS.gecSay = {};
  CS.hizIz = [];
  CS.onceki = null;
  CS.sonKabulT = 0;
  CS.varisT = 0;
  CS.durT = 0;
  CS.elleGeri = {};
  AM.l = null;
  AM.t = 0;
  AM.hz = 0;
  molaIziSil();
  sesNoktaSil();
  try {
    KC.t = 0;
    KC.d = null;
  } catch (_) {}
  if (ROUTE) ROUTE = rotaHizli(); // dönüşün yolu ayrıdır (050 bacakYolAnah)
  setupYon();
  setTimeout(rotaArkadaTamamla, 0);
  try {
    nbKutuSifirla();
    if (nbEskiKontrol()) nbKirli();
    nbTazele();
  } catch (_) {}
  return true;
}
// Üstteki gidiş/dönüş düğmesi: arşiv görünümünden de çıkarır (etkin yöne dokunmak arşiv kartını kapatır)
function yonSec(y) {
  if (y !== yon && watchId != null) {
    toast('Takip sürerken yön değiştirilemez. Önce intikali durdurun.');
    return;
  }
  store.del('it_arsiv');
  const degisti = y !== yon;
  setYon(y);
  if (degisti) ycnYon(); // 392
  arsivUygula();
}
$('yG').onclick = () => yonSec('G');
$('yD').onclick = () => yonSec('D');
