// ===== Ana ekran (v261) =====
/* Telefonda süren bir iş yokken (intikal, konvoydaki araç, izleme) ana ekran durur (body.ev; görünüşü css/32): selam, hava, hesap, arama,
   haritanın penceresi, güzergah ("Yola çık") ve sekiz iş. Pencere ana haritanın kendisidir: dokununca tam ekran açılır (body.evh), "geri" ana
   ekrana döner. Yola çıkınca, izlerken, yol tarifinde ve haritada yer gösterilirken ana ekran kendiliğinden çekilir, iş bitince döner.
   Yatayda ana ekran yoktur: harita solda, yaprak sağda durur (31). Durumu tek yer (evYaz) yazar; gövdedeki sınıflardan ve anaYolDurum'dan (560)
   çıkar: yeni bir ekran açan alan ayrıca bir şey çağırmaz. */
// harita: 0 ana ekran, 1 harita karttan açıldı, 2 haritada bir yer gösteriliyor (280 haritaGez)
const ANAE = { harita: 0, ozel: false };
const evYatay = matchMedia('(orientation: landscape) and (max-height: 540px)');
// haritanın bütün ekranı istediği durumlar: yol tarifi, tekrar oynatma, haritadan yer seçme, yer kartı
const EV_OZEL = ['ytAcik', 'tkAcik', 'haritaSec', 'yerAcik'];
function evYaz() {
  const B = document.body.classList,
    d = anaYolDurum(),
    bosta = d === 'basla' || d === 'sec' || d === 'canli';
  if (!bosta && ANAE.harita) {
    ANAE.harita = 0;
    geriSil('evHarita');
  }
  const ozel = EV_OZEL.some(k => B.contains(k));
  // gösterilen yerin kartı ya da yol tarifi kapandı: geldiğimiz ekrana dönülür
  if (ANAE.ozel && !ozel && ANAE.harita === 2) {
    ANAE.harita = 0;
    geriSil('evHarita');
  }
  ANAE.ozel = ozel;
  const acik = ANAE.harita || evYatay.matches || B.contains('akGoster'),
    ev = bosta && !ozel && !acik,
    evh = bosta && !ozel && !ev;
  if (ev === B.contains('ev') && evh === B.contains('evh')) return;
  const yola = !bosta && (d === 'durdur' || d === 'arac') && RC.ilk === 0;
  sinifYaz(document.body, 'ev', ev);
  sinifYaz(document.body, 'evh', evh);
  katDegisti(false); // ekran değişti: süren dokunuş yeni gelen düğmeye geçmez (005)
  if (ev) {
    if (CS.eskiGor) {
      CS.eskiGor = 0; // ana ekrana dönüldü: eski güzergahın çizgisi yine kalkar (155)
      rotaKatmanUygula();
      anaGuzYaz();
    }
    evSelamYaz();
    evIsYaz();
    gmGez(false);
    PANEL.kucult();
  }
  navOlc();
  if (ev && RC.ilk === 0) evSig();
  else if (yola) evYolaYaklas();
}
// Yola çıkıldı: haritada bütün güzergah duruyordu, aracın bulunduğu yola yaklaşır (sonrası sürüş görünümünündür, 040)
function evYolaYaklas() {
  try {
    const ll = benimHareket().ll || GM.ll;
    if (ll) navOrtala(ll, Math.max(map.getZoom(), 15));
  } catch (_) {}
}
// Karttaki pencereye bütün güzergahı; güzergah yoksa, bitmiş ya da eskiyse (haritada çizilmez, 370) telefonun yerini sığdırır
function evSig() {
  try {
    if (R.length > 1 && (!RC.rotaGizli || !GM.ll)) render('hepsi');
    else if (GM.ll) navOrtala(GM.ll, Math.min(15, Math.max(13, map.getZoom())));
  } catch (_) {}
}
/* Kartın üst kenarında açılan uyarının (konum zayıf 300, konum kapalı 302) boyu: güzergah onun altına sığar (390 render). Kart kısaysa yer
   ayrılmaz: güzergah okunmayacak kadar küçülürdü */
function evSerit() {
  const boy = Math.max(...['kabaBant', 'gpsSerit'].map(i => ($(i) ? $(i).offsetHeight : 0))),
    NP = navPad();
  return boy && map.getSize().y - NP.ust - NP.alt - boy > 150 ? boy + 6 : 0;
}
function evSeritDegisti() {
  if (!RC.ilk && document.body.classList.contains('ev') && rotaGorunur()) render('hepsi');
}
// Kartta ya da karttan açılan haritada bütün güzergah duruyor: harita telefonun konumuna gitmez, yaprak açılınca güzergah yeniden sığar (280)
function evRota() {
  const B = document.body.classList;
  return rotaGorunur() && (B.contains('ev') || (!!GM.rota && B.contains('evh')));
}
/* Haritayı tam ekran açar ya da ana ekrana döner. Açılan harita güzergahın bütününü gösterir; kaydırınca olduğu yerde kalır, "Konumuma git"
   konumu izletir */
function evHarita(ac) {
  if (!!ac === !!ANAE.harita) return;
  ANAE.harita = +ac;
  if (ac) {
    GM.elle = Date.now();
    gmGez(true);
    GM.rota = ANAE.harita === 1;
    geriEkle('evHarita', () => evHarita(0), 1);
  } else geriSil('evHarita');
  evYaz();
  if (ANAE.harita === 1) evSig();
}
function evSelamYaz() {
  const s = new Date().getHours(),
    h = store.get('it_hesap'),
    p = (h && h.profil) || {},
    tam = (h && h.c && adDuzelt(h.ad)) || 'HİSAR İntikal',
    selam = s < 5 || s >= 22 ? 'İyi geceler' : s < 12 ? 'Günaydın' : s < 18 ? 'İyi günler' : 'İyi akşamlar',
    // rütbe selamın yanında, ad altında: uzun rütbe adı kestirmesin
    [, rutbe, ad] =
      h && h.c && p.rutbe && p.adi && p.soyadi
        ? [0, (p.sinif || '') + p.rutbe, trBas(p.adi) + ' ' + p.soyadi.toLocaleUpperCase('tr-TR')]
        : tam.match(/^(\S*[a-zçğıöşü]{2}\.) ?([^.]+)$/) || [0, '', tam],
    soy = ad.lastIndexOf(' ') + 1; // soyadının başı
  yazIki($('evSelam'), selam, rutbe && ', ' + rutbe); // dar ekranda sığmayan rütbe gizlenir, selam iki satır olmaz (32)
  yazIki($('evAd'), ad.slice(0, soy) || ad, soy > 0 && ad.slice(soy)); // sığmayan adın sonu kesilir, soyadı bütün kalır (32)
  sinifYaz($('evAd').parentNode, 'uzun', ad.length > 17);
}
/* Alttaki kutular: ilk üçü (Konvoy, Bilgi notu, Mesajlar) ve sonuncusu (Tümü) hep aynıdır; aradaki dördü kişinin işine göre sırayla, bu telefonda
   açık olanlardan dolar (komutan geceyi ve raporu, sürücü katılacağı aracı arar). Kutu işi kendisi yapmaz, "Tümü"ndeki satırına dokunur: yetki
   ve durum kuralı tek yerdedir (560 menuKurallar) */
const EV_ID = { konak: 'bKonak', katil: 'bAracKatil', yakit: '', yt: 'bYt', rapor: 'bRapor', kural: 'bKural', form: 'bForm' },
  EV_IS = {
    komutan: ['konak', 'yakit', 'yt', 'rapor', 'katil'],
    personel: ['katil', 'yakit', 'yt', 'konak', 'rapor'],
    kapali: ['konak', 'yakit', 'yt', 'kural'] // kapalı intikal (564): Rapor kutusu Mesajlar'ın yerinde
  };
function evIsYaz() {
  try {
    menuKurallar();
  } catch (_) {}
  const L = EV_IS[KAPALI ? 'kapali' : menuKomutanMi() ? 'komutan' : 'personel']
    .filter(k => !EV_ID[k] || menuSatirAcik(EV_ID[k]))
    .slice(0, 4);
  document.querySelectorAll('.ev-is').forEach(b => gizle(b, !L.includes(b.dataset.is)));
}
document.querySelectorAll('.ev-is').forEach(b => {
  b.onclick = () => {
    const id = EV_ID[b.dataset.is];
    if (id) $(id).click();
    else katAc(KAT.findIndex(x => x[0] === 'yakit'));
  };
});
$('evAc').onclick = () => evHarita(1);
$('evDon').onclick = () => (document.body.classList.contains('akGoster') ? akGoster(false) : evHarita(0));
new MutationObserver(evYaz).observe(document.body, { attributes: true, attributeFilter: ['class'] });
try {
  evYatay.addEventListener('change', evYaz);
} catch (_) {}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && document.body.classList.contains('ev')) evSelamYaz();
});
