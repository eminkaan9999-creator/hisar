// ===== İntikal düğmeleri: başlat/durdur, mola, bildirim, uzaktan izleme, sıfırlama, gidiş/dönüş =====
$('bStart').onclick = startStop;
$('bMolaVer').onclick = yolMolaBaslat;
$('bBildirim').onclick = () => bildirimAc();
$('bBildM').onclick = () => bildirimAc();
$('bIzle').onclick = () => {
  CS.izle || CS.es ? izlemeDurdur() : izlemeBaslat();
};
$('bReset').onclick = async () => {
  if (!(await onay((yon === 'G' ? 'Gidiş' : 'Dönüş') + ' ilerlemesi sıfırlansın mı?', 'Geçilen noktalar ve bilgi notu maddeleri silinir.')))
    return;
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
  prog = 0;
  gecilen = new Set();
  EV = [];
  TR.l = [];
  store.del('it_iz_' + yon);
  tohum();
  lastFix = null;
  lastFixT = null;
  saveProg();
  if (map.hasLayer(bus)) map.removeLayer(bus);
  render(true);
  try {
    nbTazele();
  } catch (_) {}
};
function setYon(y) {
  if (y === yon) return;
  yon = y;
  store.set('it_yon', y);
  lastFix = null;
  lastFixT = null;
  offRoute = false;
  setupYon();
  try {
    nbKutuSifirla();
    if (nbEskiKontrol()) nbKirli();
    nbTazele();
  } catch (_) {}
}
$('yG').onclick = () => {
  store.del('it_arsiv');
  setYon('G');
  arsivUygula();
};
$('yD').onclick = () => {
  store.del('it_arsiv');
  setYon('D');
  arsivUygula();
};
