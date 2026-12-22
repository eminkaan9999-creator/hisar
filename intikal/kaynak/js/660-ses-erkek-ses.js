// ===== Ses penceresi (menüde tek satır, v256): okuyan ses (erkek, kadın, telefonun sesi), konuşma hızı, sesli uyarılar =====
// Karta dokunmak sesi seçer ve bir örnek okur; ▶ yalnız dinletir, seçimi değiştirmez.
const SSEC = { kur: false, dinle: '', no: 0, z: 0 };
const SES_ORNEK = '300 metre sonra sağa dönün.';
const SES_AD = { erkek: 'Erkek sesi', kadin: 'Kadın sesi', telefon: 'Telefonun sesi' };

// Menü: Ses seçimi penceresini açar
function sesSecAc() {
  sesSecKur();
  sesSecCiz();
  pencereAc('ovSesSec');
  // kullanıcı bekliyor: eksik parçalar hemen iner; indiyse motor hazırlanır. Veri tasarrufunda ya da telefonun sesi seçiliyken ancak
  // bir ses dinlenince ya da seçilince iner
  SPK.acele = !sesTasarruf() && sesTuru() !== 'telefon';
  sesPaketBak().then(var_ => {
    sesSecCiz();
    if (var_) sesMotorIsit();
    if (!SPK.tam && SPK.acele && sesInsinMi(true)) sesIndir(true);
  });
}
// Pencerenin olaylarını bir kez bağlar
function sesSecKur() {
  if (SSEC.kur) return;
  SSEC.kur = true;
  const ov = $('ovSesSec');
  ov.addEventListener('click', e => {
    const b = e.target.closest('button'),
      k = b && b.closest('.ses-kart');
    if (k && b.dataset.is === 'sesTur') sesTurSec(k.dataset.tur);
    else if (k && b.dataset.is === 'sesDinle') sesDinle(k.dataset.tur);
    else if (b && b.dataset.hiz) sesHizSec(+b.dataset.hiz);
  });
  $('ssAcik').addEventListener('change', e => sesAcKapat(e.target.checked));
  // telefonun sesleri bazı tarayıcılarda geç yüklenir
  const ciz = () => sesSecCiz();
  ov.addEventListener('pencere:acildi', () => {
    try {
      speechSynthesis.addEventListener('voiceschanged', ciz);
    } catch (_) {}
  });
  ov.addEventListener('pencere:kapandi', () => {
    try {
      speechSynthesis.removeEventListener('voiceschanged', ciz);
    } catch (_) {}
    SPK.acele = false;
    SSEC.no++;
    if (SSEC.dinle) sesKes();
    SSEC.dinle = '';
  });
}
// Kartın altındaki kısa durum
function sesKartDurum(tur) {
  if (tur === 'telefon') {
    const v = telefonSesi('telefon');
    return 'speechSynthesis' in window ? (v ? v.name : 'Telefonda yüklü Türkçe ses') : 'Bu tarayıcıda yok';
  }
  if (!sesOlur()) return 'Bu telefonda çalışmıyor';
  if (SPK.hazir) return 'Hazır · internetsiz çalışır';
  if (!SPK.bakildi) return 'Doğal ses';
  if (SPK.neden === 'yer') return 'Telefonda yer yok';
  if (navigator.onLine === false) return 'İnternet bekleniyor';
  if (sesTuru() === 'telefon' && !SPK.surer) return 'Doğal ses';
  return sesTasarruf() ? 'Veri tasarrufu açık, bekliyor' : 'Hazırlanıyor %' + sesYuzde();
}
// Kartları, hızı ve anahtarı kayıtlı duruma göre yazar
function sesSecCiz() {
  const etkin = sesOlur() ? sesTuru() : 'telefon',
    hiz = sesHizi();
  document.querySelectorAll('#ssKartlar .ses-kart').forEach(k => {
    const tur = k.dataset.tur,
      sec = tur === etkin,
      caliyor = SSEC.dinle === tur,
      yok = tur !== 'telefon' && !sesOlur(),
      s = k.querySelector('[data-is="sesTur"]'),
      d = k.querySelector('[data-is="sesDinle"]');
    sinifYaz(k, 'secili', sec);
    sinifYaz(k, 'yok', yok);
    sinifYaz(k, 'caliyor', caliyor);
    s.setAttribute('aria-checked', sec ? 'true' : 'false');
    s.disabled = yok;
    d.disabled = yok;
    yaz(k.querySelector('[data-durum]'), sesKartDurum(tur));
    htmlYaz(d, ik(caliyor ? 'durdur' : 'oynat', 'dolgulu'));
    d.setAttribute('aria-pressed', caliyor ? 'true' : 'false');
  });
  // eski kayıttaki ara değerler (ör. 0,8) en yakın seçenekte görünür
  document.querySelectorAll('#ssHiz button').forEach(b => {
    const v = +b.dataset.hiz;
    b.setAttribute('aria-checked', (hiz < 0.95 ? v < 1 : hiz > 1.05 ? v > 1 : v === 1) ? 'true' : 'false');
  });
  sesDurumYaz();
  sesSecDurum();
}
// Menüdeki Ses satırında okuyan ses, sesli uyarılar kapalıysa "Kapalı" yazar
function sesSecDurum() {
  menuDurum('bSesSec', SES.acik ? { erkek: 'Erkek', kadin: 'Kadın', telefon: 'Telefon' }[sesOlur() ? sesTuru() : 'telefon'] : 'Kapalı');
}
// İndirme sürerken yüzdeyi yeniler (pencere açıksa, en çok 4 kez/sn)
function sesSecYenile() {
  if (SSEC.z || !SSEC.kur || !pencereAcikMi('ovSesSec')) return;
  SSEC.z = setTimeout(() => {
    SSEC.z = 0;
    sesSecCiz();
  }, 250);
}
// Okuyan sesi seçer, kaydeder ve örnek okur
function sesTurSec(tur) {
  if (tur !== sesTuru()) {
    store.set('it_sesTur', tur);
  }
  sesSecCiz();
  sesDinle(tur, true);
}
// Konuşma hızını seçer ve örnek okur
function sesHizSec(v) {
  if (v === 1) store.del('it_konusmaHiz');
  else store.set('it_konusmaHiz', v);
  sesSecCiz();
  sesDinle(sesOlur() ? sesTuru() : 'telefon', true);
}
// Örnek cümleyi o sesle okur; okurken yeniden dokunulursa susar (yeniden: susmaz, baştan okur)
async function sesDinle(tur, yeniden) {
  const ayni = SSEC.dinle === tur,
    no = ++SSEC.no;
  if (SSEC.dinle) {
    SSEC.dinle = '';
    sesKes();
    if (ayni && !yeniden) return sesSecCiz();
  }
  SSEC.dinle = tur;
  sesAc();
  if (tur !== 'telefon') sesKilidiAc(true); /* dokunuş sürerken: iPhone sesi yoksa açmaz */
  sesSecCiz();
  // ses daha inmediyse iner. Seçim yapıldıysa o arada telefonun sesi okur; yalnız dinlemek için ▶'e basıldıysa örnek inince (birkaç MB)
  // okunur, gecikirse vazgeçilir: başka ses bu ses diye dinletilmez
  if (tur !== 'telefon' && !(await sesPaketBak()) && !(await sozVar(SES_ORNEK, tur))) {
    SPK.acele = true;
    if (sesInsinMi(true)) sesIndir(true);
    if (!yeniden && no === SSEC.no) {
      toast(SES_AD[tur] + ' hazırlanıyor, inince okunacak');
      const son = Date.now() + 25000;
      while (no === SSEC.no && !(await sozVar(SES_ORNEK, tur))) {
        if (Date.now() > son) {
          SSEC.dinle = '';
          return sesSecCiz();
        }
        await new Promise(r => setTimeout(r, 400));
      }
    }
  }
  if (no !== SSEC.no) return;
  sesOku(
    SES_ORNEK,
    () => {
      if (no !== SSEC.no) return;
      SSEC.dinle = '';
      sesSecCiz();
    },
    { tur, sabir: 15000 }
  );
}
$('bSesSec').addEventListener('click', sesSecAc);
sesSecDurum();
SES.satir = sesSecDurum; // aç/kapa değişince de yazılır (160 sesDurumYaz)
// Menü: intikal güzergahı için sesli yön tarifi; ses kapalıysa önce açar (yoksa tarif sessiz kalır)
$('bYonT').addEventListener('click', () => {
  if (!SES.acik && R.length) {
    SES.acik = true;
    store.set('it_ses', 1);
    sesDurumYaz();
    sesAc();
    toast('Sesli uyarılar açıldı');
  }
  intikalYon();
});
