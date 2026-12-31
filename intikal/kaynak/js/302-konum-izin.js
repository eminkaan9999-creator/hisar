// ===== Konum kapalı: izin yokken haritada uyarı şeridi ve telefona göre "nasıl açılır" penceresi =====
/* v242'de ana ekrandaki konum şeridi (#gpsSerit) gizlendi; telefon konum vermiyorsa (bu uygulamanın konum izni ya da telefonun
   konumu kapalı) şerit yalnız bu durumda kırmızı görünür ("Konum kapalı · Açın"). Dokununca telefonun kendi ayar
   adlarıyla adımlar yazılır (iPhone / Android / bilgisayar); "Yeniden dene" konumu bir kez ister.
   Durum gövde sınıfıdır (body.konumKapali; erken çağrıda TDZ'ye düşmesin): konum isteği "izin yok" (hata kodu 1) dönünce ya da izin
   kaydı "reddedildi" deyince açılır (000 konumIzle, 280 gpsKontrol); konum gelince ya da izin kaydı değişince kalkar. İzin kaydının
   "verildi" demesi tek başına kaldırmaz: Android'de telefonun konumu kapalıyken site izni "verildi" görünür ama istek reddedilir. */
function konumKapaliMi() {
  return document.body.classList.contains('konumKapali');
}
function konumKapaliYaz(evet) {
  evet = !!evet;
  if (konumKapaliMi() === evet) return;
  sinifYaz(document.body, 'konumKapali', evet);
  try {
    yaz($('gpsYer'), evet ? 'Konum kapalı · Açın' : 'Konum alınıyor…');
  } catch (_) {}
  evSeritDegisti();
  try {
    aracKart(); // araç kartı ve güzergah satırı "konum gidiyor" demesin (480, 560)
  } catch (_) {}
  if (evet) return;
  if (pencereAcikMi('ovKonumIzin')) {
    pencereKapat('ovKonumIzin');
    toast('Konum açıldı');
  }
  try {
    // konumu bekleyen yol tarifi kendiliğinden hesaplanır (510)
    if (document.body.classList.contains('ytAcik') && YT.durum === 'konum') ytHesapla(2);
  } catch (_) {}
}
// Kullanıcının başlattığı bir iş (intikal, canlı konum, "konumum") izin yüzünden durunca: uyarı ve adımlar bir kez açılır
function konumIzinYok() {
  konumKapaliYaz(true);
  if (!pencereAcikMi('ovKonumIzin')) konumIzinYardim();
}
// Uygulamanın adresi (Safari'de açmak için kopyalanır)
function konumUygulamaAdresi() {
  return location.origin + location.pathname.replace(/index\.html$/, '');
}
// Telefona göre ayar adımları (telefonun kendi menü adlarıyla)
function konumIzinAdimlar() {
  const ua = navigator.userAgent || '',
    site = esc(location.hostname || 'bu site');
  const sistem =
    "<b>Ayarlar</b> &gt; <b>Gizlilik ve Güvenlik</b> &gt; <b>Konum Servisleri</b>: en üstteki düğme açık olsun; aynı listede <b>S</b> harfindeki <b>Safari Web Siteleri</b>'ne girip <b>Uygulamayı Kullanırken</b>'i seçin, <b>Kesin Konum</b>'u açın.";
  /* iPhone'da ana ekrana eklenen uygulama: iOS 26'dan beri bazı iPhone'lar bu uygulamalara konumu sormadan reddediyor (Safari'de
     çalışır; silip yeniden eklemek düzeltmiyor). Web uygulaması Ayarlar'ı açamaz. Bilinen çare "Konum ve Gizliliği Sıfırla"
     (veri silmez, izinleri yeniden sordurur); olmazsa HİSAR Safari'de kullanılır (depo ayrıdır: hesapla girilir). */
  if (KUR_IOS && BAGIMSIZ)
    return (
      '<ol class="adimlar">' +
      '<li>' +
      sistem +
      '</li>' +
      "<li>Yine olmazsa: <b>Ayarlar</b> &gt; <b>Genel</b> &gt; <b>Aktar veya iPhone'u Sıfırla</b> &gt; <b>Sıfırla</b> &gt; <b>Konum ve Gizliliği Sıfırla</b> (telefon şifrenizi ister). Hiçbir şey silinmez; uygulamalar konum ve benzeri izinleri yeniden sorar. Sonra HİSAR'ı açın, konum sorulunca <b>İzin Ver</b>'e dokunun.</li>" +
      "<li>O da olmazsa HİSAR'ı Safari'de kullanın: <b>Adresi kopyala</b>'ya dokunun, Safari'yi açıp adres çubuğuna yapıştırın; konum sorulunca <b>İzin Ver</b>" +
      (hesapVar()
        ? ', sonra <b>Giriş yap</b>: ad soyadınız ve şifrenizle hesabınız, kurulumunuz ve mesajlarınız gelir.'
        : ", sonra size gönderilen kurulum bağlantısını Safari'de açın.") +
      '<br><button type="button" class="dugme kucuk" data-is="adresKopyala">' +
      ik('kopyala') +
      'Adresi kopyala</button></li>' +
      '</ol>'
    );
  if (KUR_IOS)
    return (
      '<ol class="adimlar">' +
      "<li>Sayfayı yenileyin; konum sorulursa <b>İzin Ver</b>'e dokunun.</li>" +
      '<li>Sormazsa: ' +
      sistem +
      '</li>' +
      "<li>Yine sormazsa: <b>Ayarlar</b> &gt; <b>Uygulamalar</b> &gt; <b>Safari</b> (eski iPhone'larda <b>Ayarlar</b> &gt; <b>Safari</b>): aşağıdaki <b>Konum</b> ayarı <b>Sor</b> olsun. Sonra sayfayı yenileyin.</li>" +
      '</ol>'
    );
  if (/Android/i.test(ua)) {
    const tar = /SamsungBrowser/i.test(ua) ? 'Samsung İnternet' : 'Chrome';
    return (
      '<ol class="adimlar">' +
      '<li>Ekranın üstünden aşağı kaydırın, <b>Konum</b> düğmesini açın.</li>' +
      '<li><b>' +
      tar +
      "</b>'u açın, adres çubuğuna <b>" +
      site +
      "</b> yazıp sayfayı açın; adresin solundaki simgeye dokunun, <b>İzinler</b>'de <b>Konum</b>'u açın.</li>" +
      '<li><b>Ayarlar</b> &gt; <b>Uygulamalar</b> &gt; <b>' +
      tar +
      '</b> &gt; <b>İzinler</b> &gt; <b>Konum</b>: <b>Yalnızca uygulama kullanılırken izin ver</b> seçili, <b>Tam konumu kullan</b> açık olsun.</li>' +
      "<li>HİSAR'ı kapatıp yeniden açın.</li>" +
      '</ol>'
    );
  }
  return (
    '<ol class="adimlar">' +
    '<li>Adres çubuğunun solundaki simgeye (kilit ya da ayar) dokunun.</li>' +
    '<li><b>Konum</b> iznini <b>İzin ver</b> yapın.</li>' +
    '<li>Sayfayı yenileyin.</li>' +
    '</ol>'
  );
}
// "Konum kapalı" penceresi: neden, adımlar, uyarı; "Yeniden dene" konumu bir kez ister
function konumIzinYardim() {
  const ov = pencereKur('ovKonumIzin', {
    tur: 'alt',
    baslik: 'Konum kapalı',
    govde:
      '<div class="yigin">' +
      (KUR_IOS && BAGIMSIZ
        ? "<p class=\"aciklama\">HİSAR bu telefonda konumunuzu alamıyor. iPhone'un yeni sürümlerinde ana ekrana eklenen uygulamalara konum verilmeyebiliyor (Safari'de çalışır). Ana ekrandaki web uygulaması Ayarlar'ı kendisi açamaz; şöyle açılır:</p>"
        : '<p class="aciklama">HİSAR bu telefonda konumunuzu alamıyor: telefonun konumu ya da bu uygulamanın konum izni kapalı. Şöyle açılır:</p>') +
      konumIzinAdimlar() +
      '<p class="dipnot">' +
      (KUR_IOS
        ? 'Safari ayarlarındaki “Geçmişi ve Web Sitesi Verilerini Temizle”ye dokunmayın.'
        : 'Uygulamayı silmeyin, tarayıcıda “site verilerini sil” demeyin: kurulumunuz silinir.') +
      '</p>' +
      '</div>',
    alt:
      '<button type="button" class="dugme" data-kapat>Kapat</button><button type="button" class="dugme ana" data-is="konumDene">' +
      ik('konum') +
      'Yeniden dene</button>'
  });
  if (!ov._kzBagli) {
    ov._kzBagli = 1;
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-is="konumDene"]');
      if (b) konumYenidenDene(b);
      if (e.target.closest('[data-is="adresKopyala"]')) konumAdresKopyala();
    });
  }
  pencereAc(ov);
}
// iPhone'da Safari'de açmak için uygulamanın adresini panoya kopyalar; kopyalanamazsa adres yazılır
async function konumAdresKopyala() {
  const a = konumUygulamaAdresi();
  try {
    await navigator.clipboard.writeText(a);
    toast("Adres kopyalandı: Safari'yi açıp adres çubuğuna yapıştırın");
  } catch (_) {
    toast("Safari'de şu adresi açın: " + a);
  }
}
// Konumu bir kez ister: gelirse uyarı kalkar ve GPS kipi yeniden kurulur; izin yine yoksa adımlar ekranda kalır
function konumYenidenDene(b) {
  if (b) b.disabled = true;
  const bitir = () => {
    if (b) b.disabled = false;
  };
  try {
    navigator.geolocation.getCurrentPosition(
      () => {
        bitir();
        store.set('it_konumIzin', 1);
        konumKapaliYaz(false);
        try {
          gpsKontrol();
        } catch (_) {}
      },
      e => {
        bitir();
        if (e && e.code === 1) {
          konumKapaliYaz(true);
          toast('Konum hâlâ kapalı: yukarıdaki adımları izleyin');
        } else toast('Konum alınamadı: açık alana çıkıp yeniden deneyin');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  } catch (_) {
    bitir();
  }
}
// ===== İlk konum isteğinden önce kısa açıklama (v243) =====
/* Telefon konum iznini bir kez sorar. iPhone'da ana ekrandaki uygulamaya bir kez "İzin Verme" denirse ayarlardan açılmaz ("Konum ve
   Gizliliği Sıfırla" gerekir); soru uygulama açılır açılmaz, ne olduğu anlaşılmadan gelince yanlışlıkla "İzin Verme" deniyordu.
   Haritanın GPS kipi (280 gpsKontrol) konumu kendiliğinden ilk kez istemeden önce, izin bu telefonda hiç verilmemişse (it_konumIzin
   yok) ve izin kaydı "verildi"/"reddedildi" demiyorsa bir kez "Birazdan telefon soracak: İzin Ver'e dokunun" yazılır. Başka pencere
   ya da menü açıkken (giriş, kurulum…) beklenir. Pencere nasıl kapanırsa kapansın konum o an istenir; it_konumOn açıklamanın bir
   daha gösterilmemesi içindir. Kullanıcının başlattığı işler (Yola çık, canlı konum, "konumum") konumu kendileri ister: bekletilmez. */
function konumIzinHazir(durum) {
  if (durum === 'granted' || durum === 'denied') return true;
  if (iosKurulum() && !hesapVar()) return false; // iPhone'un tarayıcısında kurulum: izin ana ekrana eklenen uygulamada sorulur
  try {
    if (store.get('it_konumIzin') || store.get('it_konumOn')) return true;
    if (pencereAcikMi('ovKonumOn')) return false;
    const ck = $('cekmece');
    if (document.querySelector('.ov.open') || (ck && ck.classList.contains('acik'))) return false; // kapanınca sorulur
    konumOnAc();
    return false;
  } catch (_) {
    return true; // açıklama gösterilemezse konum beklemeden istenir
  }
}
function konumOnAc() {
  const tel = KUR_IOS || /Android|iPhone|iPad/i.test(navigator.userAgent || '');
  const ov = pencereKur('ovKonumOn', {
    tur: 'alt',
    baslik: 'Konum izni',
    govde:
      '<div class="yigin">' +
      '<p class="aciklama">HİSAR haritada yerinizi ve hızınızı göstermek, yolunuzu kaydetmek için konumunuzu kullanır.</p>' +
      (KUR_IOS
        ? '<p class="konum-on">Birazdan telefon soracak: <b>İzin Ver</b>’e dokunun.</p>' +
          (BAGIMSIZ
            ? '<p class="dipnot">“İzin Verme” derseniz iPhone bu uygulamaya bir daha sormuyor; geri açmak için Ayarlar’da “Konum ve Gizliliği Sıfırla” gerekir.</p>'
            : '<p class="dipnot">“İzin Verme” derseniz açmak için Safari ayarlarına girmek gerekir.</p>')
        : '<p class="konum-on">Birazdan ' +
          (tel ? 'telefon' : 'tarayıcı') +
          ' konum izni soracak: <b>izin verin</b>.</p>' +
          '<p class="dipnot">“Engelle” ya da “Hiçbir zaman” derseniz konum kapanır; açmak için ayarlara girmek gerekir.</p>') +
      '</div>',
    alt: '<button type="button" class="dugme ana" data-kapat>' + ik('konum') + 'Tamam</button>'
  });
  if (!ov._koBagli) {
    ov._koBagli = 1;
    ov.addEventListener('pencere:kapandi', e => {
      if (e.target === ov) konumOnKapandi();
    });
  }
  pencereAc(ov);
}
// Açıklama kapandı: telefon şimdi sorar. İzin gelirse GPS kipi kurulur; "İzin Verme" denirse adımlar hemen açılır (iPhone'da son çare dahil)
function konumOnKapandi() {
  try {
    store.set('it_konumOn', Date.now());
  } catch (_) {}
  try {
    navigator.geolocation.getCurrentPosition(
      () => {
        store.set('it_konumIzin', 1);
        konumKapaliYaz(false);
        gpsKontrol();
      },
      e => {
        if (e && e.code === 1) konumIzinYok();
        else gpsKontrol();
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  } catch (_) {
    gpsKontrol();
  }
}
// İzin kaydı değişince (kullanıcı ayardan açtı ya da kapattı) uyarı hemen güncellenir; uygulamaya dönünce GPS kipi yeniden kurulur
try {
  navigator.permissions.query({ name: 'geolocation' }).then(
    r => {
      if (r.state === 'denied') konumKapaliYaz(true);
      r.onchange = () => {
        konumKapaliYaz(r.state === 'denied');
        try {
          gpsKontrol();
        } catch (_) {}
      };
    },
    () => {}
  );
} catch (_) {}
