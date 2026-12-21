// ===== Gezinme: menü (kutular ve sayfalar) + ana ekranın dört iş düğmesi =====
// Menü (100-menu.html) sabit işaretlemedir: her satır gerçek düğmedir (#bX) ve işini sahibi alan bağlar.
// Bu dosyada: satır adları (MENU_AD), kutular ve sayfaları, menüde arama, satır görünürlüğü, menünün açılıp kapanması, hesap
// satırı, "Yola çık" ve "Konvoyu izle" işleri, ana ekranın dört iş düğmesi (#altNav) ve başlıktaki Menü düğmesi. Satırın durum
// etiketi menuDurum('bX', …), sayı rozeti rozetYaz('bX', n) ile yazılır (005). Satırı gizlemek için sahibi hidden kullanır.
/* Sade ana ekran (v242): ana ekranda yalnız dört büyük iş düğmesi (Yola çık/Durdur, Konvoyu izle, Bilgi notu, Mesajlar) ve
   başlıkta Menü vardır. Menü (v246) tek ekrana sığan büyük kutulardır (#menuKutu). Kutu ya bir işi doğrudan açar (Yolda bildir,
   Sesli asistan) ya da kısa bir sayfa açar (.menu-grup, data-sayfa = data-grup); sayfada tek satır varsa kutu o satırın işini
   yapar, satırı kalmayan sayfanın kutusu görünmez. Sayfadan "‹ Menü", telefonun geri tuşu ya da Esc kutulara döndürür. Arama
   başlıktaki büyüteçtedir: yazınca bütün sayfaların uyan satırları listelenir. */

// Menü satırlarının adları (tek kaynak: başka ekranlar satır adını buradan okur)
const MENU_AD = {
  bKonvoyIzle: 'Konvoyu izle',
  bGorev: 'İzinli intikal oluştur',
  bHizli: 'Hızlı konvoy',
  bDuzenle: 'Güzergahı düzenle',
  bPlan: 'Planlar ve araçlar',
  bRapor: 'İntikal raporu',
  bKart: 'İntikal kartı',
  bTk: 'İntikali tekrar oynat',
  bSonInt: 'Son intikal özeti',
  bKural: 'Emniyet kuralları',
  bKd: 'Konvoy durumu',
  bHm: 'Harekât Merkezi',
  bHz: 'Hız ihlalleri',
  bForm: 'Kontrol formları',
  bAracDavet: 'Araç ekle',
  bAracKatil: 'Bu telefon bir araçta',
  bYt: 'Yol tarifi',
  bFit: 'Tüm güzergahı göster',
  bFollow: 'Aracı takip et',
  bPoi: 'Güzergah üstü yerler',
  bOlc: 'Mesafe ölç',
  bIndir: 'Çevrimdışı harita',
  bGG: 'Gece görüşü',
  bRadarYenile: 'Radar ve ışıkları yenile',
  bSurukle: 'Durak sürükle',
  bSes: 'Sesli uyarılar',
  bYonT: 'Güzergahta sesli yön tarifi',
  bSesSec: 'Ses seçimi',
  bProfil: 'Profilim',
  bIzl: 'Hesaplar ve izleyenler',
  bCanli: 'Canlı konumumu paylaş',
  bKonumBildir: 'Konum bildirimi',
  bIzci: 'Arka plan takibi',
  bBildM: 'Bildirimler',
  bYon: 'Yönetim',
  bGuvMod: 'Güvenli mod',
  bAyar: 'Bilgi notu biçimi',
  bWSifirla: 'Gösterge yerlerini sıfırla',
  bGuncel: 'Uygulamayı güncelle',
  bYonDegis: 'Gidiş / Dönüş',
  bYolBildir: 'Yolda bildir',
  bAsistan: 'Sesli asistan',
  bYerAra: 'Yer ara',
  bKatman: 'Harita türü'
};
// Aramada adla birlikte bakılan eski adlar ve eş anlamlılar (eski sürümü bilen kullanıcı da bulsun)
const MENU_ARA = {
  bKonvoyIzle: 'uzaktan izle konvoy durumu araçlar liste nerede takip',
  bGorev: 'görev izin başvuru intikal oluştur hareket izni yeni intikal',
  bHizli: 'izinsiz konvoy hızlı başlat yeni konvoy yeni intikal yola çık',
  bDuzenle: 'güzergah ve planlar rota durak nokta değiştir yeni intikal',
  bPlan: 'plan dönüş sonraki araçlar',
  bRapor: 'pdf rapor çıktı',
  bKart: 'paylaşım görseli kart fotoğraf',
  bTk: 'tekrar oynat izle geçmiş',
  bSonInt: 'arşiv özet bitti son intikal',
  bKural: 'emniyet ve hız kuralları sınır yönerge',
  bKd: 'araçlar konvoy durumu liste',
  bHm: 'harekat merkezi komuta ekran',
  bHz: 'hız aşımı ihlal',
  bForm: 'emniyet formları form 110 ek-4 kontrol formu',
  bAracDavet: 'araç davet et davet linki bağlantı',
  bAracKatil: 'araca katıl araç rolü sürücü',
  bYt: 'navigasyon rota yol tarifi',
  bFit: 'sığdır bütün güzergah',
  bFollow: 'aracı takip et otobüsü izle ortala',
  bPoi: 'haritadaki yerler benzinlik mola tesis yer',
  bOlc: 'cetvel uzaklık mesafe',
  bIndir: 'indir çevrimdışı internetsiz harita',
  bGG: 'karanlık gece kipi',
  bRadarYenile: 'radar kamera trafik ışığı',
  bSurukle: 'durak taşı sürükle',
  bSes: 'ses uyarı sesli',
  bYonT: 'sesli yön tarifi yönlendirme',
  bSesSec: 'ses seçimi seslendirme yol tarifi sesi sesli okuma erkek kadın',
  bProfil: 'profil rütbe birlik görev',
  bIzl: 'hesap hesaplar izleyenler oturum çıkış',
  bCanli: 'canlı konum paylaş yaya araç',
  bKonumBildir: 'konum bildirimi kime bildirilsin komutan ilçe yer konumum nerede haber ver',
  bIzci: 'arka plan konumu izci takip',
  bBildM: 'bildirim uyarı',
  bYon: 'yönetici yetki onay',
  bGuvMod: 'güvenli mod normal mod gizlilik konum firma uydu hava adres arama yol tarifi harita kaynağı',
  bAyar: 'bilgi notu biçim şablon ayar ayarları kişiler kurulum',
  bWSifirla: 'gösterge yerleri sıfırla düzen',
  bGuncel: 'güncelleme sürüm yenile',
  bYonDegis: 'gidiş dönüş yön değiştir geri',
  bYolBildir: 'bildir olay kaza tehlike uyarı yol durumu',
  bAsistan: 'asistan sesli komut mikrofon konuş soru',
  bYerAra: 'ara arama yer bul adres köy mahalle kontrol noktası',
  bKatman: 'katman uydu gece yol haritası altlık harita türü'
};
const MENU_GELISMIS_ARA = 'gelişmiş deneme kipi simülasyon kaydırıcı ilerlemeyi sıfırla';
/* Role göre yer değiştiren yalnız "Bilgi notu biçimi"dir: kurucu, onay yetkilisi ya da subay/astsubay (700 subayMi) olmayanlarda
   (sürücü, personel, hesapsız) Ayarlar sayfasında Gelişmiş'e iner. Kurucunun Yönetim'deki "kim neyi görsün" ayarı (550, hidden)
   bundan bağımsız sürer. */
const MENU_KOMUTAN = ['bAyar'];
const menuKomutanMi = () => {
  const h = store.get('it_hesap') || {},
    p = h.profil || {};
  if (h.kurucu || h.yetkili) return true;
  try {
    return subayMi(h.ad || ((p.sinif || '') + (p.rutbe || '') + ' ' + (p.adi || '')).trim());
  } catch (_) {
    return false;
  }
};
// Komutan satırları rolüne göre yerine konur: komutanda asıl yerinde (yer tutucu yorum düğümünün ardı), öbürlerinde Gelişmiş'te
const menuYerlestir = () => {
  const ic = $('menuGelismisIc');
  if (!ic) return;
  const komutan = menuKomutanMi();
  MENU_KOMUTAN.forEach(id => {
    const s = $(id);
    if (!s) return;
    if (!s._yer) {
      s._yer = document.createComment(id);
      s.parentNode.insertBefore(s._yer, s);
    }
    if (komutan) {
      if (s.parentNode === ic) s._yer.parentNode.insertBefore(s, s._yer.nextSibling);
    } else if (s.parentNode !== ic) ic.appendChild(s);
  });
};
// Türkçe harf katlama: "gece gorusu" "Gece görüşü"nü bulur
const menuKatla = s =>
  String(s || '')
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c]);
// sayfa: açık sayfa (data-grup; '' = kutular)
const MENU = { odak: null, bekle: 0, sayfa: '' };
const menuSekme = () => $('anaMenu');

// adlar bir kez yazılır (satırın son çocuğu her zaman bir öğedir, metin düğümü değil)
for (const id in MENU_AD) {
  const a = $(id) && $(id).querySelector('.satir-ad');
  if (a) a.textContent = MENU_AD[id];
}

// Satır ve grup görünürlüğü + arama süzgeci. Satırın kendi hidden'ı sahibinindir; menu-gizli bu dosyanın durum kuralıdır,
// menu-elendi aramaya uymayan satırdır.
// Geçiş uyumu: bazı dosyalar durumu hâlâ eski çekmecedeki gibi satıra "Ad: Durum" diye yazıyor (lastChild / ilk span = etiket).
// menuDurum'un yazmadığı bu metin çekmece açılırken etikete çevrilir: "Gece görüşü: Açık" → "Açık", "… %45" → "%45", başkası
// silinir. O dosyalar menuDurum'a geçince (bkz. rapor, İstekler) bu işlev ve çağrısı kaldırılır.
const menuEskiDurum = s => {
  const d = s.querySelector('[data-durum]'),
    t = d ? d.textContent : '';
  if (!d || t === d.dataset.durum || (!t && d.hidden)) return;
  const m = /:\s*([^:]+)$/.exec(t) || /(%\s*\d+)/.exec(t),
    v = m ? m[1].trim() : null;
  menuDurum(s, v === 'Açık' ? true : v === 'Kapalı' ? false : v);
};
// Satırların yerleşimi ve durum kuralları (menu-gizli): çekmece açılırken, kapılar da seçeneklerini sayarken uygular
const menuKurallar = () => {
  const B = document.body;
  menuYerlestir();
  sinifYaz($('bSonInt'), 'menu-gizli', !B.classList.contains('arsiv'));
  let izliyor = false;
  try {
    izliyor = watchId != null;
  } catch (_) {}
  sinifYaz($('bAracKatil'), 'menu-gizli', izliyor);
  /* güvenli modda dış servis isteyen satırlar menüde yok (001) */
  GUV_KAPALI.forEach(id => sinifYaz($(id), 'menu-gizli', GUV));
  /* kendiliğinden işleyenler sorunsuzken yer kaplamaz: bildirim yalnız açık değilken, profil yalnız eksikken görünür
     (hesap satırı zaten profile götürür) */
  let bildAcik = false;
  try {
    bildAcik = bildirimDurum() === 'acik';
  } catch (_) {}
  sinifYaz($('bBildM'), 'menu-gizli', bildAcik);
  const h = store.get('it_hesap');
  sinifYaz($('bProfil'), 'menu-gizli', !(h && h.c && hesapVar() && !h.profil));
  /* Gidiş / Dönüş: o anki yön etikette; güzergahsız kurulumda satır çıkmaz */
  let rota = false;
  try {
    rota = !!(ROUTE && ROUTE.G && ROUTE.G.length > 1);
  } catch (_) {}
  sinifYaz($('bYonDegis'), 'menu-gizli', !rota);
  menuDurum('bYonDegis', yon === 'D' ? 'Dönüş' : 'Gidiş');
  // konum paylaşılırken Konumum kutusu da söyler
  let canli = false;
  try {
    canli = CK.w != null;
  } catch (_) {}
  menuDurum($('menuKutu').querySelector('[data-sayfa="konum"]'), canli ? 'Paylaşılıyor' : null, 'olumlu');
};
// Satır bu telefonda var mı (yetki ve durum; aramadan bağımsız)
const menuSatirVar = s => !s.hidden && !s.classList.contains('menu-gizli');
const menuGrup = ad => [...$('ovMenu').querySelectorAll('.menu-grup')].find(g => g.dataset.grup === ad);
const menuDuzen = () => {
  const C = $('cekmece'),
    K = $('menuKutu'),
    ham = $('ckAra').value.trim(),
    kelime = ham ? menuKatla(ham).split(/\s+/) : [];
  menuKurallar();
  sinifYaz(C, 'ariyor', kelime.length > 0);
  // satır (ya da doğrudan iş kutusu) aranana uyuyor mu; uymayan elenir
  const uyar = s => {
    menuEskiDurum(s);
    if (s._ara == null) s._ara = menuKatla((MENU_AD[s.id] || s.textContent) + ' ' + (MENU_ARA[s.id] || ''));
    const u = kelime.every(k => s._ara.includes(k));
    sinifYaz(s, 'menu-elendi', !u);
    return u && menuSatirVar(s);
  };
  let bulunan = 0;
  C.querySelectorAll('.menu-grup').forEach(g => {
    const n = [...g.querySelectorAll('.satir')].filter(uyar).length;
    sinifYaz(g, 'menu-gizli', !n);
    bulunan += n;
  });
  // Gelişmiş: kendi satırları (güncelle, gösterge yerleri, radar; komutan olmayanda bilgi notu biçimi) ile deneme kipi ve ilerlemeyi sıfırlama
  const gel = $('menuGelismis'),
    gelSatir = [...gel.querySelectorAll('.satir')].some(s => menuSatirVar(s) && !s.classList.contains('menu-elendi')),
    gelUyar = kelime.every(k => menuKatla(MENU_GELISMIS_ARA).includes(k));
  sinifYaz(gel, 'menu-elendi', !(gelUyar || gelSatir));
  if (gelUyar) sinifYaz(gel.closest('.menu-grup'), 'menu-gizli', false);
  if (kelime.length && (gelUyar || gelSatir) && !gel.open) gel.open = true;
  // kutular
  let kutu = 0,
    is = 0;
  K.querySelectorAll('.menu-kutu').forEach(k => {
    if (!k.dataset.sayfa) {
      const u = uyar(k);
      if (u) is++;
      if (menuSatirVar(k)) kutu++;
      return;
    }
    const S = [...menuGrup(k.dataset.sayfa).querySelectorAll('.satir')].filter(menuSatirVar);
    // sayfada tek iş varsa kutu onu doğrudan açar
    k._tek = S.length === 1 ? S[0] : null;
    sinifYaz(k, 'menu-gizli', !S.length);
    if (S.length) kutu++;
    // sayfadaki sayı rozetleri (onay bekleyen hesap, görülmemiş hız ihlali) kutuda da görünür
    rozetYaz(
      k,
      S.reduce((t, s) => t + (parseInt((s.querySelector('.rozet') || {}).textContent, 10) || 0), 0)
    );
  });
  bulunan += is;
  // arama sürerken yalnız uyan iş kutuları (Yolda bildir, Sesli asistan) kalır; kutu sayısı tekse sonuncu (Ayarlar) satırı doldurur
  sinifYaz(K, 'bos', kelime.length > 0 && !is);
  sinifYaz(K, 'tek', kutu % 2 === 1);
  const bos = C.querySelector('.menu-bos'),
    sonucYok = kelime.length > 0 && !bulunan && !gelUyar;
  if (sonucYok) yaz(bos.querySelector('.menu-bos-yazi'), '“' + ham + '” menüde yok. Bir yer arıyorsanız haritada arayın.');
  gizle(bos, !sonucYok);
};
// Çekmece açıkken bir satırın hidden'ı değişirse (yetki, durum) gruplar yeniden düzenlenir
const menuGozcu = new MutationObserver(kayitlar => {
  if (
    MENU.bekle ||
    !kayitlar.some(k => k.target.classList && (k.target.classList.contains('satir') || k.target.classList.contains('menu-kutu')))
  )
    return;
  MENU.bekle = requestAnimationFrame(() => {
    MENU.bekle = 0;
    menuDuzen();
  });
});

// Hesap satırı: giriş yoksa "Giriş yapılmadı"; varsa ad ve rol
const menuHesapYaz = () => {
  const h = store.get('it_hesap'),
    giris = !!(h && h.c),
    p = (giris && h.profil) || {};
  let ad = 'Giriş yapılmadı',
    alt = 'Hesabınıza giriş yapın';
  if (giris) {
    // uygulamanın her yerde kullandığı ad ("Tnk.Yzb. Kemal AYDIN"); yoksa profilden
    ad = h.ad || [p.rutbe, p.adi, p.soyadi].filter(Boolean).join(' ') || 'Hesabım';
    alt =
      h.kural === false
        ? 'Hesap adı uygun değil'
        : h.onay === 'bekliyor'
          ? 'Onay bekleniyor'
          : h.kurucu
            ? 'Kurucu'
            : h.yetkili
              ? 'Onay yetkilisi'
              : p.gorev || 'Profilim';
  }
  yaz($('ckHesAd'), ad);
  yaz($('ckHesRol'), alt);
  yaz(
    $('ckHesHarf'),
    giris
      ? String(p.adi || h.ad || '')
          .trim()
          .charAt(0)
          .toLocaleUpperCase('tr')
      : ''
  );
};
// Hesap satırına dokunma: onaylı hesapta profil, değilse hesap girişi/durumu
const menuHesapAc = () => {
  const h = store.get('it_hesap');
  if (h && h.c && h.onay !== 'bekliyor' && h.onay !== 'red' && h.kural !== false && typeof profilAc === 'function') profilAc(false);
  else if (typeof hesapAc === 'function') hesapAc();
};
const simOran = () => {
  const s = $('sim'),
    ara = +s.max - +s.min;
  s.style.setProperty('--oran', String(ara > 0 ? (+s.value - +s.min) / ara : 0));
};

// Menünün bir sayfasını açar ('' = kutular): başlıkta sayfanın adı ve "‹ Menü"; geri tuşu da kutulara döndürür
function menuSayfa(ad) {
  const C = $('cekmece'),
    g = ad ? menuGrup(ad) : null,
    onceki = MENU.sayfa;
  MENU.sayfa = g ? ad : '';
  C.querySelectorAll('.menu-grup').forEach(x => sinifYaz(x, 'acik', x === g));
  sinifYaz(C, 'sayfada', !!g);
  yaz($('mBaslik'), g ? g.getAttribute('aria-label') : 'Menü');
  gizle($('mGeri'), !g);
  gizle($('mAraB'), !!g);
  $('menuGelismis').open = false;
  $('ovMenu').scrollTop = 0;
  if (g) geriEkle('menuSayfa', () => menuSayfa(''));
  else geriSil('menuSayfa');
  // klavye ve ekran okuyucu: sayfada geri düğmesi, dönünce açan kutu odakta
  if (!C.classList.contains('acik') || ad === onceki) return;
  const o = g ? $('mGeri') : $('menuKutu').querySelector('[data-sayfa="' + onceki + '"]');
  try {
    if (o) o.focus({ preventScroll: true });
  } catch (_) {}
}
// Menüde arama kutusunu açar ya da kapatır (kapanınca yazı silinir, kutular geri gelir)
function menuAraAc(ac) {
  const a = $('ckAra');
  gizle(a.closest('.menu-ara'), !ac);
  $('mAraB').setAttribute('aria-expanded', String(!!ac));
  if (ac) {
    a.focus();
    return;
  }
  if (!a.value) return;
  a.value = '';
  menuDuzen();
}
function cekmeceAc() {
  const C = $('cekmece');
  if (!C || C.classList.contains('acik')) return;
  // açık pencereler (yanıt bekleyenler dışında) kapanır: menü her zaman en üstte görünür
  document.querySelectorAll('.ov.open').forEach(ov => {
    if (!ov.hasAttribute('data-kalici')) pencereKapat(ov);
  });
  // menü her açılışta kutularla ve aramasız başlar
  $('ckAra').value = '';
  menuAraAc(false);
  menuSayfa('');
  menuHesapYaz();
  menuDuzen();
  simOran();
  MENU.odak = document.activeElement;
  C.classList.add('acik');
  $('cekPerde').classList.add('acik');
  geriEkle('cekmece', cekmeceKapat);
  menuGozcu.observe($('ovMenu'), { attributes: true, attributeFilter: ['hidden'], subtree: true });
  sekmeIsaretle();
  try {
    C.focus({ preventScroll: true });
  } catch (_) {}
}
function cekmeceKapat() {
  const C = $('cekmece');
  if (!C || !C.classList.contains('acik')) return;
  C.classList.remove('acik', 'sur');
  C.style.removeProperty('--menu-x');
  $('cekPerde').classList.remove('acik');
  geriSil('menuSayfa');
  geriSil('cekmece');
  menuGozcu.disconnect();
  konvoyOtoErtelenen(); // menü açıkken ertelenen kendiliğinden izleme (aşağıda)
  if (MENU.bekle) cancelAnimationFrame(MENU.bekle);
  MENU.bekle = 0;
  // odak çekmecenin içindeyse (menü araması dâhil) açan düğmeye döner; telefonda klavye de kapanır
  if (C.contains(document.activeElement)) {
    const o = MENU.odak && MENU.odak.isConnected && !C.contains(MENU.odak) ? MENU.odak : menuSekme();
    try {
      if (o && o.focus) o.focus({ preventScroll: true });
      else document.activeElement.blur();
    } catch (_) {}
  }
  MENU.odak = null;
  sekmeIsaretle();
}
(() => {
  const C = $('cekmece');
  // kutu: sayfasını açar (tek işi varsa onu yapar). Satıra ya da iş kutusuna dokunulunca menü önce kapanır (yakalama evresi),
  // sonra sahibi kendi işini yapar
  C.addEventListener(
    'click',
    e => {
      const s = e.target.closest && e.target.closest('.menu-kutu,.satir');
      if (!s || !C.contains(s)) return;
      const sayfa = s.dataset.sayfa;
      if (sayfa && !s._tek) {
        menuSayfa(sayfa);
        return;
      }
      cekmeceKapat();
      if (sayfa) s._tek.click();
    },
    true
  );
  $('mGeri').addEventListener('click', () => menuSayfa(''));
  $('mAraB').addEventListener('click', () => menuAraAc($('mAraB').getAttribute('aria-expanded') !== 'true'));
  $('ckHes').addEventListener('click', menuHesapAc);
  $('cekPerde').addEventListener('click', () => cekmeceKapat());
  $('ckAra').addEventListener('input', menuDuzen);
  $('ckAra').addEventListener('keydown', e => {
    if (e.key === 'Enter') e.target.blur();
  });
  // aranan menüde yoksa: Ara penceresinde yer olarak aranır
  C.querySelector('.menu-yer-ara-dugme').addEventListener('click', () => {
    const q = $('ckAra').value.trim();
    cekmeceKapat();
    sekmeAra();
    const m = $('mAra');
    if (m && q) {
      m.value = q;
      m.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  // Esc: üstte pencere yoksa (onu 005 kapatır) aramayı, sayfayı, sonra menüyü kapatır
  document.addEventListener(
    'keydown',
    e => {
      if (e.key !== 'Escape' || !C.classList.contains('acik') || pencereUst()) return;
      if ($('mAraB').getAttribute('aria-expanded') === 'true') menuAraAc(false);
      else if (MENU.sayfa) menuSayfa('');
      else cekmeceKapat();
    },
    true
  );
  $('sim').addEventListener('input', simOran);
  // Bu satırların işini bağlayan başka yer yok (R5 C2.1, C2.2): pencereleri sahiplerinindir, çatı yalnız açar.
  // Sahibi kendi bağlamak isterse onclick atar (bu atamanın yerini alır).
  $('bKural').onclick = () => {
    if (typeof kurallarAc === 'function') kurallarAc();
  };
  $('bForm').onclick = () => {
    if (typeof formListeAc === 'function') formListeAc();
  };
  $('bKonvoyIzle').onclick = konvoyuIzle;
  /* ana ekrandan menüye taşınan işler (v242): işleri eskisi gibi sahiplerinin */
  $('bYonDegis').onclick = () => {
    const y = yon === 'G' ? 'D' : 'G';
    if (y !== yon && watchId != null) {
      toast('Takip sürerken yön değiştirilemez. Önce intikali durdurun.');
      return;
    }
    yonSec(y);
    if (yon === y) toast(y === 'D' ? 'Dönüş güzergahı açıldı' : 'Gidiş güzergahı açıldı');
  };
  $('bYolBildir').onclick = () => bildirAc();
  $('bAsistan').onclick = () => asistanBaslat();
  $('bYerAra').onclick = () => sekmeAra();
  $('bKatman').onclick = () => katmanAc();
  $('anaMenu').addEventListener('click', () => {
    if ($('cekmece').classList.contains('acik')) cekmeceKapat();
    else cekmeceAc();
  });
})();

// ---- "Yola çık" seçenekleri ve "Konvoyu izle" ----
// "Yola çık" işi kendisi yapmaz: seçilen menü satırına dokunur (satırın sahibi kendi işini yapar). Satır o kullanıcıya kapalıysa
// (hidden: Yönetim ayarı ya da yetki; menu-gizli: durum, ör. takip sürerken "Bu telefon bir araçta") seçenek çıkmaz.
const menuSatirAcik = id => {
  const s = $(id);
  return !!s && !s.hidden && !s.disabled && !s.classList.contains('menu-gizli');
};
// "Yola çık" seçenekleri (güzergah hazır değilken ana düğmeden), role göre sırayla: [satır, simge, bir satırlık açıklama]
const YOLA_CIK = {
  komutan: [
    ['bHizli', 'simsek', 'Şimdi yeni güzergahla başla'],
    ['bDuzenle', 'rota', 'Bugünkü güzergah ve kayıtlı planlar'],
    ['bAracDavet', 'baglanti', 'Davet linki gönder'],
    ['bAracKatil', 'kamyon', 'Konvoyda araç olarak görünün'],
    ['bGorev', 'pano-onay', 'Göreve çıkış başvurusu']
  ],
  personel: [
    ['bAracKatil', 'kamyon', 'Araca katıl; izin yoksa başvuru kendiliğinden açılır'],
    ['bGorev', 'pano-onay', 'Göreve çıkış başvurusu']
  ]
};
// Bu telefonda açık seçenekler (satırların son uygulanan yetki ve durum kurallarına göre; bkz. menuKurallar)
function yolaCikSecenek() {
  return YOLA_CIK[menuKomutanMi() ? 'komutan' : 'personel'].filter(([id]) => menuSatirAcik(id));
}
// "Yola çık": tek seçenek varsa doğrudan o iş açılır; birden çoksa kısa seçim penceresi
function yolaCik() {
  try {
    menuKurallar(); // çekmece açıkken durum değişmiş olabilir (ör. takip başladı)
  } catch (_) {}
  const S = yolaCikSecenek();
  if (!S.length) {
    toast('Şu an başlatılacak bir iş yok');
    return;
  }
  if (S.length === 1) {
    $(S[0][0]).click();
    return;
  }
  const ov = pencereKur('ovYolaCik', { tur: 'alt', baslik: 'Yola çık' });
  if (!ov._kapi) {
    ov._kapi = 1;
    const h = ov.querySelector('.p-baslik');
    h.id = 'ovYolaCikBaslik';
    ov.querySelector('.sheet').setAttribute('aria-labelledby', h.id);
    ov.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-satir]');
      if (!b) return;
      pencereKapat(ov);
      const s = $(b.dataset.satir);
      if (s) s.click();
    });
  }
  pencereKur('ovYolaCik', {
    govde:
      '<div class="liste">' +
      S.map(
        ([id, simge, aciklama]) =>
          '<button type="button" class="satir" data-satir="' +
          id +
          '"><span class="satir-ik">' +
          ik(simge) +
          '</span><span class="satir-govde"><span class="satir-ad">' +
          esc(MENU_AD[id]) +
          '</span><span class="satir-alt">' +
          esc(aciklama) +
          '</span></span>' +
          ik('ileri', 'satir-ok') +
          '</button>'
      ).join('') +
      '</div>'
  });
  pencereAc(ov);
}
/* "Konvoyu izle": Konvoy durumu hemen açılır. Uzaktan izleme (ana ekrandaki "Uzaktan izle" ile aynı yol) yalnız başka bir telefon
   intikali şu an yürütüyorsa kendiliğinden açılır: kanalın ana satırı son KONVOY_CANLI_MS içinde başka bir cihazdan yazılmış
   olmalı. Kimse yürütmüyorsa izleme açılmaz; sonradan intikali kendisi başlatacak telefonda "İntikali başlat" gizlenmez. Takip
   hiç durdurulmaz, hesap penceresi açılmaz; biten intikalin görünümünde (ana ekranda "Uzaktan izle" yokken) izleme açılmaz. */
const KONVOY_CANLI_MS = 30 * 60000;
const izlemeAcilabilir = () => watchId == null && !CS.izle && !CS.es && !!(CFG && CFG.c) && hesapVar() && !arsivMi();
async function konvoyuIzle() {
  kdAc();
  try {
    if (!izlemeAcilabilir()) return;
    const s = await sbSatirOku();
    const o = s ? await coz(s.veri) : null;
    if (!o || kendiYayinimMi(o)) return;
    if (Date.now() + (CS.saatFark || 0) - (s.t || 0) > KONVOY_CANLI_MS) return;
    // okuma sürerken takip başlamış ya da izleme açılmış olabilir
    if (izlemeAcilabilir()) izlemeBaslat(true);
  } catch (_) {}
}
/* Komutan telefonu yoldaki konvoyu kendiliğinden izler (v244). Kurucu, onay yetkilisi ya da subay/astsubay (menuKomutanMi)
   telefonu boştayken (kendi intikali, araç paylaşımı, canlı konumu, izlemesi ve biten intikal görünümü yokken) kanalın ana
   satırını okur: açılış bitince (730 basla), uygulama öne gelince ve açıkken 2 dakikada bir. Satır son KONVOY_OTO_MS içinde
   başka bir cihazdan yazılmışsa ve intikal varmamışsa izleme sessizce açılır ("Konvoyu izle"nin yolu, it_izleOto = intikalin
   başlangıç damgası). Yürüyen intikalin telefonu ekran açıkken en geç yarım dakikada bir yazar (080); süre, kısa süre arka
   plana alınan telefonu da kapsar. Kendiliğinden açılan izleme, intikal varıp 30 dakika sessiz kalınca, 6 saat hiç yayın
   gelmeyince ya da son yayın bu telefonunsa kendiliğinden kapanır; elle açılan izlemeye dokunulmaz. Kullanıcı izlemeyi kendisi bıraktıysa
   (402 bIzle: it_izleBirak = o intikalin damgası) aynı intikal için yeniden açılmaz; yeni intikal (yeni damga) yine açılır.
   Pencere ya da menü açıkken izleme açılmaz (açık bilgi notu ya da form altından değişmesin): kapanınca yeniden bakılır.
   Okuma başarısızsa hiçbir şey değişmez. */
const KONVOY_OTO_MS = 5 * 60000;
const konvoyOtoUygun = () => {
  try {
    if (RC.ilk !== 0 || !menuKomutanMi() || !izlemeAcilabilir()) return false;
    return AR.w == null && CK.w == null;
  } catch (_) {
    return false;
  }
};
const konvoyVarmis = o => !!o && Array.isArray(o.e) && o.e.some(e => e && e.t === 'var');
const konvoyOtoBekle = () => {
  const C = $('cekmece');
  if (!document.querySelector('.ov.open') && !(C && C.classList.contains('acik'))) return false;
  konvoyOtoIzle.ertele = 1;
  return true;
};
function konvoyOtoErtelenen() {
  if (!konvoyOtoIzle.ertele) return;
  konvoyOtoIzle.ertele = 0;
  setTimeout(konvoyOtoIzle, 800);
}
async function konvoyOtoIzle() {
  if (konvoyOtoIzle.surer || document.hidden || !(CFG && CFG.c)) return;
  const izliyor = () => !!(CS.izle || CS.es);
  if (izliyor() ? !store.get('it_izleOto') : !konvoyOtoUygun() || konvoyOtoBekle()) return;
  konvoyOtoIzle.surer = 1;
  try {
    const s = await sbSatirOku();
    const o = s ? await coz(s.veri) : null;
    if (!o) return;
    const yas = Date.now() + (CS.saatFark || 0) - (s.t || 0);
    if (izliyor()) {
      if (!store.get('it_izleOto')) return;
      if (kendiYayinimMi(o) || yas > 6 * 3600e3 || (konvoyVarmis(o) && yas > 30 * 60000)) izlemeDurdur();
      return;
    }
    if (kendiYayinimMi(o) || yas > KONVOY_OTO_MS || konvoyVarmis(o)) return;
    if (o.sb && o.sb === store.get('it_izleBirak')) return;
    // okuma sürerken takip başlamış, araç ya da canlı konum, pencere ya da menü açılmış olabilir
    if (!konvoyOtoUygun() || konvoyOtoBekle()) return;
    izlemeBaslat(true);
    if (!izliyor()) return;
    store.set('it_izleOto', o.sb || 1);
    toast('Yoldaki konvoy izleniyor');
  } catch (_) {
  } finally {
    konvoyOtoIzle.surer = 0;
  }
}
setInterval(konvoyOtoIzle, 120000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(konvoyOtoIzle, 1500);
});
document.addEventListener('pencere:kapandi', konvoyOtoErtelenen);

// ---- Alt sekme çubuğu ----
// Etkin sekme olaylardan hesaplanır: çekmece açıksa Menü; değilse en üstteki sekme penceresi (Ara, Bilgi notu, Mesajlar);
// hiçbiri yoksa Harita. Yoklama yok: pencere:acildi / pencere:kapandi (005) ve çekmecenin kendisi işareti günceller.
const SEKME_PENCERE = { ovAra: 'ara', ovNot: 'not', ovMsj: 'msj' };
function altNavIsaret(k) {
  const n = $('altNav');
  if (!n) return;
  n.querySelectorAll('.anB').forEach(b => {
    const on = b.dataset.k === k;
    sinifYaz(b, 'on', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}
const sekmeIsaretle = () => {
  const acik = $('cekmece').classList.contains('acik');
  let k = acik ? 'menu' : 'harita';
  if (!acik)
    for (let i = PENCERE.yigin.length - 1; i >= 0; i--) {
      const s = SEKME_PENCERE[PENCERE.yigin[i].id];
      if (s) {
        k = s;
        break;
      }
    }
  altNavIsaret(k);
  const m = menuSekme();
  if (m) m.setAttribute('aria-expanded', String(acik));
};
document.addEventListener('pencere:acildi', sekmeIsaretle);
document.addEventListener('pencere:kapandi', sekmeIsaretle);
// Ara sekmesi: arama kutusu (mAra, mKat, mAraSon) Ara penceresindedir (250-ara.html)
const sekmeAra = () => {
  document.querySelectorAll('.ov.open').forEach(ov => {
    if (ov.id !== 'ovAra' && !ov.hasAttribute('data-kalici')) pencereKapat(ov);
  });
  pencereAc('ovAra');
  try {
    $('mKat').scrollLeft = 0;
  } catch (_) {}
  setTimeout(() => {
    try {
      if (pencereAcikMi('ovAra')) $('mAra').focus();
    } catch (_) {}
  }, 250);
};
// Harita sekmesi: açık bir şey varsa kapatır; yoksa aracı (konum yoksa bütün güzergahı) gösterir
const sekmeHarita = acikti => {
  if (acikti) return;
  try {
    if (lastFix) map.setView(lastFix, Math.max(map.getZoom(), 11));
    else render('hepsi');
  } catch (_) {}
};
$('altNav').addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.anB');
  if (!b) return;
  const k = b.dataset.k;
  if (k === 'menu') {
    if ($('cekmece').classList.contains('acik')) cekmeceKapat();
    else cekmeceAc();
    return;
  }
  let acikti = $('cekmece').classList.contains('acik');
  cekmeceKapat();
  if (k === 'yol') anaYolTikla();
  else if (k === 'izle') konvoyuIzle();
  else if (k === 'harita') {
    document.querySelectorAll('.ov.open').forEach(ov => {
      if (ov.hasAttribute('data-kalici')) return;
      pencereKapat(ov);
      acikti = true;
    });
    sekmeHarita(acikti);
  } else if (k === 'ara') sekmeAra();
  else if (k === 'msj') {
    if (typeof msjAc === 'function') msjAc();
  }
  // not: Bilgi notu sekmesinin (#bNot) işini sahibi (not alanı) bağlar
});
/* Ana ekranın ilk düğmesi (v242). Bu telefonda bir şey sürüyorsa onu durdurur: intikal ("Durdur", onaylı), konvoydaki araç
   (aracBirak kendisi sorar), canlı konum ("Durdur", onaylı); yalnız konvoy izleniyorsa "İzlemeyi bırak". Hiçbiri yoksa "Yola çık":
   güzergah hazırsa intikali başlatır (eski "İntikali başlat" ile aynı iş), değilse "Yola çık" seçeneklerini açar (yolaCik).
   Durum değişince sahipleri çağırır: baslatDugmeYaz (390), izleDugmeYaz (090), arsivUygula (370), aracKart (480), canliSerit (330). */
// İşlev bildirimi (const değil): sahipler açılışta 560'tan önce çağırabilir
function anaYolDurum() {
  // her okuma ayrı korunur: açılışta henüz tanımlanmamış bir ad (AR 480'de, CK 330'da) öbürlerini bozmasın
  const oku = f => {
    try {
      return !!f();
    } catch (_) {
      return false;
    }
  };
  const takip = oku(() => watchId != null),
    arac = oku(() => AR.w != null),
    canli = oku(() => CK.w != null),
    rota = oku(() => ROUTE && ROUTE.G && ROUTE.G.length > 1),
    arsiv = oku(() => arsivMi());
  if (takip) return 'durdur';
  if (arac) return 'arac';
  if (canli) return 'canli';
  if (document.body.classList.contains('komutan')) return 'birak';
  return rota && !arsiv ? 'basla' : 'sec';
}
function anaYolYaz() {
  const b = $('anaYol');
  if (!b) return;
  try {
    const d = anaYolDurum(),
      dur = d === 'durdur' || d === 'arac' || d === 'canli';
    let bekler = false; // "Yola çık"a basıldı, YÇN için konum bekleniyor (392; açılışta CIKIS henüz tanımlı olmayabilir)
    try {
      bekler = !!CIKIS.bekler;
    } catch (_) {}
    yaz(b.querySelector('span'), bekler ? 'Konum alınıyor…' : dur ? 'Durdur' : d === 'birak' ? 'İzlemeyi bırak' : 'Yola çık');
    sinifYaz(b, 'stop', dur);
    sinifYaz(b, 'birak', d === 'birak');
    b.dataset.durum = d;
    sinifYaz(document.body, 'takipte', d === 'durdur');
  } catch (_) {}
}
async function anaYolTikla() {
  const d = anaYolDurum();
  if (d === 'durdur') {
    if (
      !(await onay('İntikal durdurulsun mu?', 'Konumunuz artık konvoya gönderilmez. Yeniden başlatmak için "Yola çık"a basın.', {
        evet: 'Durdur',
        tehlike: true
      }))
    )
      return;
    if (watchId != null) startStop();
  } else if (d === 'arac') await aracBirak();
  else if (d === 'canli') {
    if (!(await onay('Canlı konum durdurulsun mu?', 'Konumunuz artık paylaşılmaz.', { evet: 'Durdur', tehlike: true }))) return;
    if (CK.w != null) canliDurdur();
  } else if (d === 'birak') $('bIzle').click();
  else if (d === 'basla') startStop();
  else yolaCik();
  anaYolYaz();
}
// Açılışta bir kez (730 · ilkDuzen): sekme işaretini ve ana düğmeyi kurar. Birden çok çağrılabilir.
function gezinmeKur() {
  sekmeIsaretle();
  anaYolYaz();
}
/* ===== Güvenli mod satırı (001): durum, açıklama ve geçiş. Mod sayfanın başındaki betikte okunduğu için geçişte uygulama yeniden açılır ===== */
menuDurum('bGuvMod', GUV);
GUV_KAPALI.forEach(id => sinifYaz($(id), 'menu-gizli', GUV));
yaz(
  $('guvModAlt'),
  GUV
    ? 'Konum hiçbir firmaya gitmez; harita, arama ve yol tarifi kendi verimizle'
    : 'Harita, uydu, arama ve yol tarifi doğrudan firmalardan'
);
$('bGuvMod').onclick = async () => {
  const ok = GUV
    ? await onay(
        'Normal moda geçilsin mi?',
        'Normal modda harita ve uydu doğrudan firmalardan gelir; adres araması, yol tarifi ve yakındaki yerler internet servisleriyle yapılır, hava tam bulunduğunuz yere göre gelir. Bunun için bakılan bölge ve konum bilgisi bu servislere (yabancı firmalar) gider. Uygulama yeniden açılır.',
        { evet: 'Normal moda geç' }
      )
    : await onay(
        'Güvenli moda geçilsin mi?',
        'Güvenli modda harita uygulamanın kendi sitesinden gelir; konum hiçbir firmaya gitmez. Yer arama ve yol tarifi telefonun içinde yapılır, hava ve yol durumu Türkiye geneli tablodan, uydu görüntüsü kendi sunucumuz aracılığıyla gelir. Uygulama yeniden açılır.',
        { evet: 'Güvenli moda geç' }
      );
  if (!ok) return;
  try {
    localStorage.setItem('it_guvMod', GUV ? '0' : '1');
    /* Normal moddan dönülünce o arada inen yabancı harita önbellekleri yeniden bir kez silinir (460 otoIndirG) */
    if (!GUV) localStorage.removeItem('it_eskiSil224');
  } catch (_) {}
  location.reload();
};
