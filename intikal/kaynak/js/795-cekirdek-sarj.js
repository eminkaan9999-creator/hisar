// ===== Şarj tasarruf ekranı (v248) =====
/* Paylaşım sürerken (intikal, araç, canlı konum) telefon kilitlenmesin diye ekran hep açıktır; en çok şarjı ekran ve üstündeki harita
   harcar. Telefona bir süre dokunulmayınca harita kapanır, yerine siyah ekranda hız, sıradaki nokta, varış ve kalan yol gelir: OLED
   ekranda siyah nokta ışık yakmaz, harita çizilmez; konum gitmeye devam eder. Herhangi bir yere dokununca harita döner.
   Kendiliğinden açılır (kullanıcıya ayar ve tembih bırakmaz). Bir dakika içinde kapatılırsa kullanıcı haritaya bakıyordur: bekleme uzar
   (5 dk → 15 → 45). Pencere, menü, yol tarifi ya da ölçüm açıkken açılmaz; üstüne bir pencere gelirse (mesaj, uyarı) kendisi çekilir.
   Sıradaki dönüş (512) burada da büyük okla yazar; dönüşe yaklaşınca harita kendiliğinden gelir, dönüşten sonra ekran yine kararır (v261).
   Her satırın yeri sabittir (v264): dönüş, radar uyarısı ya da hız gelip gidince öbürleri oynamaz; hız varışın ve kalan yolun arasında durur. */
const SRJ_BEKLE = [5 * 60000, 15 * 60000, 45 * 60000];
const SRJ = { acik: false, t: 0, bekle: SRJ_BEKLE[0], odak: null, don: 0, gor: 0 };
// Kilit açılınca kullanıcı ekrana bakıyordur: harita görünür, bekleme baştan başlar (kilitli geçen süre dokunulmadı sayılıyor, harita 2 sn'de
// kararıyordu)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  SRJ.gor = Date.now();
  sarjKapat();
});
const sarjUygun = () => {
  try {
    const B = document.body.classList;
    return (
      (watchId != null || AR.w != null || CK.w != null) &&
      !document.hidden &&
      !pencereUst() &&
      !$('cekmece').classList.contains('acik') &&
      !B.contains('ytAcik') &&
      !B.contains('arsiv') &&
      !OLC.on &&
      !DZ.surukle &&
      !DZ.sec &&
      !HZ.hm &&
      !ygYakin()
    );
  } catch (_) {
    return false;
  }
};
function sarjAc() {
  if (SRJ.acik) return;
  SRJ.acik = true;
  SRJ.t = Date.now();
  SRJ.odak = document.activeElement;
  sarjYaz();
  gizle($('sarjE'), false);
  sinifYaz(document.body, 'sarjda', true);
  geriEkle('sarj', () => sarjKapat(true));
  try {
    $('sarjAc').focus({ preventScroll: true });
  } catch (_) {}
}
// elle: kullanıcı dokundu. Yeni açılan ekran hemen kapatıldıysa harita isteniyordur: bir sonraki daha geç gelir
function sarjKapat(elle) {
  if (!SRJ.acik) return;
  if (elle && Date.now() - SRJ.t < 60000) SRJ.bekle = SRJ_BEKLE[Math.min(SRJ_BEKLE.length - 1, SRJ_BEKLE.indexOf(SRJ.bekle) + 1)];
  SRJ.acik = false;
  AG.dokT = Date.now();
  gizle($('sarjE'), true);
  sinifYaz(document.body, 'sarjda', false);
  geriSil('sarj');
  try {
    if (SRJ.odak && SRJ.odak.focus) SRJ.odak.focus({ preventScroll: true });
  } catch (_) {}
  try {
    navUyandir();
    render(false);
  } catch (_) {}
}
// Ekrandaki bilgiler: hız ve varış göstergelerinin (370 hudYaz) son değerleri, sıradaki nokta, konumun gidip gitmediği
function sarjYaz() {
  const an = Date.now(),
    takip = watchId != null;
  yaz($('sarjSaat'), hm(an));
  let hiz = '0',
    n = -1,
    yas = 0;
  try {
    const sp = AR.w != null ? AR.sp : CK.w != null ? CK.sp : 0;
    hiz = takip ? $('nhV').textContent : String(sp > 0.8 ? Math.round(sp * 3.6) : 0);
    yas = an - (takip ? lastFixT || an : (AR.w != null ? AR.ft : CK.t) || an);
    n = takip && !varisVar() ? onNokta() : -1;
  } catch (_) {}
  yaz($('sarjHiz'), hiz);
  let mola = null,
    uyku = false; // konaklayan telefona konum gelmemesi beklenir (252): uyarı değildir
  try {
    mola = takip && yolMola();
    uyku = !!mola && konakUykusu();
  } catch (_) {}
  const he = $('sarjHiz').parentNode,
    sinir = $('navHiz').classList; // sınıra yaklaşınca turuncu, aşınca kırmızı (440 hizRenk)
  gizle(he, !!mola || !/\d/.test(hiz)); // molada ve hız bilinmezken boş yere bir çizgi durmasın
  sinifYaz(he, 'yakin', sinir.contains('yakin'));
  sinifYaz(he, 'hizli', sinir.contains('hizli'));
  const g = mola ? null : YG.g;
  gizle($('sarjYon'), !g);
  if (g) {
    simgeYaz($('sarjYon').querySelector('use'), g.m.ik);
    yaz($('sarjDon'), ygMesafe(g.u));
    yaz($('sarjTarif'), g.m.e);
    yaz($('sarjYol'), ygYolu(g.m));
  }
  gizle($('sarjSira'), !!g || !(n >= 0 || mola));
  if (mola) {
    yaz($('sarjSira').firstElementChild, mola.kon ? 'Konaklama' : 'Moladasınız');
    yaz($('sarjSiraAd'), mola.kon && mola.kalk ? konakYazi(mola) : sureSoz(an - mola.ts));
    yaz($('sarjSiraAlt'), '');
  } else if (n >= 0) {
    const my = myOnce(n), // konvoyun mola yeri daha önce (455)
      e = my ? my.varis() : eta(n);
    yaz($('sarjSira').firstElementChild, my ? 'Mola yeri' : 'Sıradaki');
    yaz($('sarjSiraAd'), my ? my.kisa : (kod(n) + ' ' + ad(n)).trim());
    yaz($('sarjSiraAlt'), km(my ? myKalan(my) : asNoktayaKalan(n)) + (e && isFinite(e) ? ' · ~' + saatGun(e) : ''));
  }
  // yaklaşılan kamera, gişe ve yolda bildirilen; hız koridorunda ortalama hız (110)
  const o = takip && !mola && !ISR.k ? ISR.on : null;
  gizle($('sarjKam'), !o && !(takip && ISR.k));
  if (ISR.k) yaz($('sarjKam'), isrKorYazi());
  else if (o) yaz($('sarjKam'), isrYazi(o, o.m));
  sinifYaz($('sarjKam'), 'tehlike', isrKorAsti());
  for (const i of ['sarjVaris', 'sarjKalan']) gizle($(i).parentNode, !takip);
  if (takip) {
    // ertesi güne kalan varışta gün başlığa geçer ("Varış yarın", altında "00.40"): uzun yazı hızın üstüne biniyordu
    const [, gun, saat] = /^(.*?)\s*(\S*)$/.exec($('neVar').textContent.trim());
    yaz($('sarjVaris').previousElementSibling, 'Varış' + (gun && ' ' + gun));
    yaz($('sarjVaris'), saat);
    yaz($('sarjKalan'), $('neKm').textContent);
  }
  // sunucuya gerçekten gidiyor mu: son başarılı gönderim (takip 090, araç 480, canlı konum 330) 90 sn'den eskiyse gitmiyor
  let git = 0;
  try {
    git = takip ? CS.sbSon || 0 : AR.w != null ? AR.gitT || 0 : CK.gitT || 0;
  } catch (_) {}
  const pay = !!(CFG && CFG.c), // paylaşımsız kurulumda ve kapalı intikalde (016) konum bir yere gitmez: bağlantının önemi yoktur
    gitmez = pay && an - Math.max(git, SRJ.t - 30000) > 90000,
    kesik = !uyku && (yas > 60000 || gitmez || (pay && navigator.onLine === false));
  sinifYaz($('sarjNokta'), 'kesik', kesik);
  yaz(
    $('sarjNot'),
    uyku
      ? 'Ekran şarj için karartıldı.'
      : pay && navigator.onLine === false
        ? 'Bağlantı yok; konum bağlantı gelince gidecek'
        : yas > 60000
          ? 'GPS sinyali yok · ' + Math.round(yas / 60000) + ' dk'
          : gitmez
            ? 'Konum sunucuya gönderilemiyor; kendiliğinden yeniden deneniyor'
            : pay
              ? 'Konumunuz gönderiliyor. Telefonu kilitlemeyin.'
              : 'Ekran şarj için karartıldı. Telefonu kilitlemeyin.'
  );
  // aynı noktalar saatlerce yanmasın: yazılar bir saatte 8 piksellik bir çember çizer. Dakikada en çok 1 piksel: gözle görülmez (v264'e dek
  // dakikada bir 6 piksel sıçrıyordu)
  const a = ((an % 3600000) / 3600000) * 2 * Math.PI,
    yer = 'translate(' + Math.round(8 * Math.sin(a)) + 'px, ' + Math.round(8 * Math.cos(a)) + 'px)'; // tarayıcının geri verdiği yazılışla aynı
  if ($('sarjIc').style.transform !== yer) $('sarjIc').style.transform = yer;
}
setInterval(() => {
  if (document.hidden) return;
  if (SRJ.acik) {
    if (sarjUygun()) return sarjYaz();
    const don = ygYakin();
    sarjKapat();
    SRJ.don = don ? AG.dokT : 0; // dönüş geçilince, telefona dokunulmadıysa beklemeden yine kararır
  } else if (Date.now() - Math.max(AG.dokT, SRJ.gor) > (SRJ.don === AG.dokT ? 15000 : SRJ.bekle) && sarjUygun()) sarjAc();
}, 2000);
$('sarjE').addEventListener('click', () => sarjKapat(true));
document.addEventListener('pencere:acildi', () => sarjKapat());
document.addEventListener('keydown', e => e.key === 'Escape' && SRJ.acik && sarjKapat(true));
// Menü → Ayarlar → Şarj tasarruf ekranı: beklemeden açar
$('bSarj').onclick = () => {
  if (sarjUygun()) sarjAc();
  else toast('Şarj tasarruf ekranı intikal, araç ya da canlı konum paylaşımı sürerken açılır');
};
