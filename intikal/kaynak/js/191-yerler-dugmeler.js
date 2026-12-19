// ===== Yerler alanının düğme bağları: arama, kategori, yer ayrıntısı, süzgeç, yol tarifi, ölçme, hız sınırı, hızlı düğmeler =====
// Bağlanan işlevler 270, 470, 500, 510, 520 ve 640'tadır (işlev bildirimleri baştan tanımlıdır; burada yalnız bağlanır).

// harita üstü hızlı düğmeler (fOrtala ataması onclick olmalı ve 280'den önce yapılmalı: 280 onu sarar; fKatman 401'de: katman penceresi)
$('fOrtala').onclick = ortala;
$('fBildir').onclick = bildirAc;

// arama penceresi
$('mAra').addEventListener('input', araGirdi);
$('mAra').addEventListener('keydown', araTus);
// güvenli modda (001) adres araması kapalıdır: yalnız kontrol noktaları ve konvoy araçları aranır
if (GUV) $('mAra').placeholder = 'Yer, köy, mahalle ya da kontrol noktası';
$('araTemizle').onclick = araTemizle;
$('mAraSon').addEventListener('click', araTikla);
$('ovAra').addEventListener('pencere:acildi', araAcildi);
$('ovAra').addEventListener('pencere:kapandi', araKapandi);
$('araYt').onclick = () => ytAc();

// kategori penceresi
$('katSek').addEventListener('click', katSekme);
$('katListe').addEventListener('click', katTikla);
$('ovKat').addEventListener('pencere:kapandi', katKapandi);

// yer ayrıntısı
$('pdYol').addEventListener('click', poiYolTarifi);
$('pdDurak').onclick = poiDurak;
$('pdMola').onclick = poiMola;

// haritadaki yerler süzgeci
$('bPoi').onclick = poiFiltreAc;
$('pfUygula').onclick = poiFiltreKaydet;

// yol tarifi
$('bYt').onclick = () => ytAc();
$('ytKapat').onclick = ytKapat;
$('ytKapat2').onclick = ytKapat;
$('ytSw').onclick = ytDegistir;
$('ytEkle').onclick = ytEkleSec;
$('ytFoto').onclick = frBasla;
$('ytNok').addEventListener('click', ytUstTikla);
$('ytOzet').addEventListener('click', ytOzetTikla);
$('ytOzet').addEventListener('toggle', ytAdimCiz, true);
$('ytBitir').onclick = ytBitir;

// mesafe ölçme
$('bOlc').onclick = olcBasla;

// hız sınırı göstergesi (#hizTab çatının panelindedir; içini 640 çizer)
$('hizTab').addEventListener('click', e => {
  if (e.target.closest('[data-is="hizSinif"]')) hizSinifSec();
});

// yolda bildir
$('ovBildir').addEventListener('click', bdTikla);
$('bdGonder').onclick = () => {
  if (BD.sec >= 0 && !BD.gonderiyor) bdGonder(BD.sec, false);
};
