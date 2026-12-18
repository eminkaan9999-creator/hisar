// ===== Konvoy alanının düğmeleri: menü öğeleri, araç penceresi, araç kartı, konvoy özeti, hızlı konvoy, rota dışı eşiği =====
// (dinleyiciler burada bir kez bağlanır; işleyiciler kendi dosyalarındadır)
try {
  $('sapSec').value = String(sapEsik());
  $('sapSec').addEventListener('change', e => {
    const v = +e.target.value;
    store.set('it_sapEsik', v);
    // güzergah düz çizgiyle kurulduysa (yol verisi yok) sapma ölçülemez; uyarı yol verisi gelince başlar (530)
    toast(
      v
        ? 'Rota dışı uyarısı: ' + kmYaz(v) + ' sapınca' + (ROUTE && !sapmaYolVar() ? ' · yol verisi gelince başlar' : '')
        : 'Rota dışı uyarısı kapalı'
    );
  });
} catch (_) {}
// menü öğeleri (çekmece kendini kapatır)
$('bAracDavet').addEventListener('click', aracDavet);
$('bAracKatil').addEventListener('click', aracSecAc);
$('bHizli').addEventListener('click', hizliAc);
$('akHizli').addEventListener('click', hizliAc);
$('bKd').addEventListener('click', kdAc);
$('bHz').addEventListener('click', hzEkranAc);
$('bTk').addEventListener('click', tkAc);
$('bHm').addEventListener('click', hxAc);
// "Bu telefon bir araçta" penceresi
$('arcKaydet').addEventListener('click', aracKaydet);
$('ovArac').addEventListener('click', aracPencereTik);
$('arcTur').addEventListener('change', aracTurCiz);
$('arcPl').addEventListener('input', () => {
  aracHata('');
  aracSeciliYaz();
});
$('arcPl').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    $('arcTipAra').focus();
  }
});
if (typeof formKlavyeIzle === 'function') formKlavyeIzle($('ovArac'));
// ana ekrandaki araç kartı ve konvoy özeti
$('arcKart').addEventListener('click', aracKartTik);
$('arcListeAna').addEventListener('click', e => {
  if (e.target.closest('[data-is="kd"]')) kdAc();
});
// hızlı konvoy
$('ovHizli').addEventListener('click', hizliTik);
$('hzPaylasIzle').addEventListener('click', hizliIzlemePaylas);
$('hzPaylasArac').addEventListener('click', aracDavet);
$('hzBantX').addEventListener('click', hzHaritaVazgec);
