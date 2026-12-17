// ===== Ses seçimi penceresi: okuyan ses, ses tonu, okuma hızı, deneme · telefonun erkek sesi =====

// Tek seferlik göç (v156): eski otomatik ses seçimi temizlenir; işaret kalır ki geri dönüşte yinelenmesin
try {
  if (!localStorage.getItem('it_sesOto156')) {
    localStorage.removeItem('it_sesAdi');
    localStorage.removeItem('it_sesTon');
    localStorage.setItem('it_sesOto156', '1');
  }
} catch (_) {}

const SSEC = { kur: false, dene: false, no: 0 };
const SES_ORNEK = '300 metre sonra sağa dönün';

// Telefonda yüklü Türkçe sesler (kadın sesi "Yelda" listelenmez)
function sesListesi() {
  try {
    return speechSynthesis.getVoices().filter(x => /^tr/i.test(x.lang) && !/yelda/i.test(x.name));
  } catch (_) {
    return [];
  }
}
// Okumada kullanılacak telefon sesi: Ses seçiminde seçilen, yoksa adından erkek olduğu anlaşılan Türkçe ses
function erkekSes() {
  let V;
  try {
    V = speechSynthesis.getVoices().filter(x => /^tr/i.test(x.lang));
  } catch (_) {
    return null;
  }
  const sec = store.get('it_sesAdi');
  if (sec) {
    const v = V.find(x => x.name === sec);
    if (v) return v;
  }
  return (
    V.find(
      x => /cem|erkek|male|kerem|ahmet|mehmet|tolga|emre/i.test(x.name + ' ' + (x.voiceURI || '')) && !/female|kadın|yelda/i.test(x.name)
    ) || null
  );
}
// Menü: Ses seçimi penceresini açar (içerik ilk açılışta kurulur)
function sesSecAc() {
  sesSecKur();
  sesSecCiz();
  pencereAc('ovSesSec');
}
// Pencerenin olaylarını bir kez bağlar
function sesSecKur() {
  if (SSEC.kur) return;
  SSEC.kur = true;
  const ov = $('ovSesSec');
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-is="sesSec"]');
    if (b) sesSecKaydet(b.dataset.ad || '');
  });
  $('ssAcik').addEventListener('change', e => sesAcKapat(e.target.checked));
  for (const id of ['ssTon', 'ssHiz']) {
    $(id).addEventListener('input', sesAyarGirdi);
    $(id).addEventListener('change', () => sesDene(true));
  }
  $('ssDene').addEventListener('click', () => sesDene());
  $('ssSifirla').addEventListener('click', sesAyarSifirla);
  // Telefon sesleri bazı tarayıcılarda geç yüklenir: pencere açıkken gelen liste yeniden çizilir
  ov.addEventListener('pencere:acildi', () => {
    try {
      speechSynthesis.addEventListener('voiceschanged', sesSecCiz);
    } catch (_) {}
  });
  ov.addEventListener('pencere:kapandi', () => {
    try {
      speechSynthesis.removeEventListener('voiceschanged', sesSecCiz);
    } catch (_) {}
    if (SSEC.dene) sesKes();
  });
}
// Doğal sesin durumuna göre "Otomatik" satırının açıklaması
function sesOtoAciklama() {
  if (store.get('it_psKapali')) return 'Telefonun erkek sesi';
  if (!psOlur()) return 'Bu telefon uygulamanın erkek sesini saklayamıyor (iOS 26 ve üzeri gerekir); telefonun kendi sesi kullanılır';
  if (PS.hazir) return 'Uygulamanın erkek sesi hazır: telefonda kayıtlı, bütün konuşmalar bu sesle okunur';
  if (PS.yuk) return 'Erkek sesi hazırlanıyor…';
  if (PS.hata) return 'Erkek sesi şu an indirilemedi; telefonun sesi kullanılıyor';
  return 'Uygulamanın erkek sesi (önerilen) · ilk konuşmada bir kez iner (yaklaşık 60 MB), sonra telefonda kalır';
}
// Ses listesini ve ayarları çizer (liste yalnız değiştiyse yeniden yazılır)
function sesSecCiz() {
  const sec = store.get('it_sesAdi') || '',
    L = sesListesi(),
    destek = 'speechSynthesis' in window;
  const satir = (ad, baslik, alt) =>
    '<button type="button" class="satir' +
    (ad === sec ? ' secili' : '') +
    '" role="option" aria-selected="' +
    (ad === sec) +
    '" data-is="sesSec" data-ad="' +
    esc(ad) +
    '"><span class="satir-govde"><span class="satir-ad kes">' +
    esc(baslik) +
    '</span><span class="satir-alt">' +
    esc(alt) +
    '</span></span>' +
    (ad === sec ? ik('onay', 'ton-yazi vurgu') : '') +
    '</button>';
  let h = satir('', 'Otomatik', sesOtoAciklama());
  h += L.map(v => satir(v.name, v.name, v.localService ? 'Telefonda yüklü' : 'İnternet gerekir')).join('');
  if (sec && L.length && !L.some(v => v.name === sec)) h += satir(sec, sec, 'Bu telefonda bulunamadı; otomatik ses kullanılır');
  if (!destek)
    h +=
      '<div class="satir"><span class="satir-govde"><span class="satir-alt">Bu tarayıcı telefon seslerini desteklemiyor.</span></span></div>';
  else if (!L.length)
    h += '<div class="satir"><span class="satir-govde"><span class="satir-alt">Telefonda yüklü Türkçe ses bulunamadı.</span></span></div>';
  htmlYaz($('ssListe'), h);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  gizle($('ssIpucu'), !(ios && destek && !L.some(v => /cem/i.test(v.name))));
  sesDurumYaz();
  sesAyarCiz();
}
// Pencere açıksa yeniden çizer (doğal ses indirme durumu değişince)
function sesSecYenile() {
  if (SSEC.kur && pencereAcikMi('ovSesSec')) sesSecCiz();
}
// Ton ve hız kaydırıcılarını kayıtlı değerlerle eşitler
function sesAyarCiz() {
  const ton = sesTonu(),
    hiz = sesHizi();
  kaydiriciYaz($('ssTon'), ton == null ? 1 : ton);
  kaydiriciYaz($('ssHiz'), hiz);
  yaz(
    $('ssTonD'),
    ton == null
      ? 'Otomatik'
      : ton < 0.75
        ? 'Kalın'
        : ton < 0.95
          ? 'Biraz kalın'
          : ton <= 1.05
            ? 'Orta'
            : ton <= 1.25
              ? 'Biraz ince'
              : 'İnce'
  );
  yaz($('ssHizD'), hiz < 0.85 ? 'Yavaş' : hiz < 0.95 ? 'Biraz yavaş' : hiz <= 1.05 ? 'Normal' : hiz <= 1.15 ? 'Biraz hızlı' : 'Hızlı');
  gizle($('ssSifirla'), ton == null && store.get('it_konusmaHiz') == null);
}
// Kaydırıcının değerini ve dolgu oranını (--oran) yazar
function kaydiriciYaz(g, v) {
  if (+g.value !== v) g.value = v;
  g.style.setProperty('--oran', ((v - +g.min) / (+g.max - +g.min)).toFixed(3));
}
// Kaydırıcı oynatılırken değeri hemen kaydeder
function sesAyarGirdi(e) {
  const g = e.target,
    v = Math.round(+g.value * 100) / 100;
  if (g.id === 'ssTon') store.set('it_sesTon', v);
  else if (Math.abs(v - 1) < 0.001) store.del('it_konusmaHiz');
  else store.set('it_konusmaHiz', v);
  sesAyarCiz();
}
// Ses tonu ve hızını varsayılana döndürür
function sesAyarSifirla() {
  store.del('it_sesTon');
  store.del('it_konusmaHiz');
  sesAyarCiz();
  toast('Ses tonu ve okuma hızı varsayılana döndü');
  sesDene(true);
}
// Okuyan sesi kaydeder ('' = otomatik) ve örnek cümleyi okur
function sesSecKaydet(ad) {
  if (ad) store.set('it_sesAdi', ad);
  else store.del('it_sesAdi');
  sesSecCiz();
  sesDene(true);
}
// Örnek cümleyi seçili sesle okur; okurken düğme "Durdur" olur (yeniden: okuyorsa baştan başlatır)
function sesDene(yeniden) {
  if (SSEC.dene && !yeniden) {
    sesKes();
    return;
  }
  const no = ++SSEC.no;
  SSEC.dene = true;
  sesDeneYaz();
  if (!store.get('it_sesAdi') && !PS.hazir) setTimeout(psYukle, 1500);
  sesOku(SES_ORNEK, () => {
    if (no !== SSEC.no) return;
    SSEC.dene = false;
    sesDeneYaz();
  });
}
// "Sesi dene" düğmesinin yazısı ve simgesi
function sesDeneYaz() {
  const b = $('ssDene');
  htmlYaz(b, SSEC.dene ? ik('durdur') + '<span>Durdur</span>' : ik('oynat') + '<span>Sesi dene</span>');
  b.setAttribute('aria-pressed', SSEC.dene ? 'true' : 'false');
}
// Menü: Ses seçimi
$('bSesSec').addEventListener('click', sesSecAc);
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
