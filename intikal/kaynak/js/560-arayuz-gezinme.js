// ===== Gezinme: alttaki satırlar, ana işler, arama ve "Tümü" =====
/* Yerleri sabittir (v264, css/31): üstte geri ve arama, yolda onun yerinde sürüş bandı (100 bantYaz); altta güzergah satırı ("Çıkış → Varış",
   #anaGuz; yolda kalan süre) ve yanında ana düğme (Yola çık / Durdur), altında dört iş (Konvoy, Bilgi notu, Mesajlar, Tümü). "Tümü" bütün
   özellikleri tek tam sayfada, gruplu simge ızgarasıyla gösterir: iç içe sayfa yoktur, yerinde açılır, yerinde kapanır. Yandan açılan menü
   kaldırıldı, geri getirilmez.
   Tümü'ndeki her satır (100-menu.html) gerçek düğmedir (#bX) ve işini sahibi alan bağlar. Bu dosyada: satır adları (MENU_AD), özellik
   araması, satır görünürlüğü, sayfanın açılıp kapanması, hesap satırı, "Yola çık" ve "Konvoyu izle" işleri, alt düğmeler (#altNav),
   arama satırı. Satırın durum etiketi menuDurum('bX', …), sayı rozeti rozetYaz('bX', n) ile yazılır (005). Satırı gizlemek için
   sahibi hidden kullanır. Ana ekranda ya da başka bir pencerede zaten duran özellik (yer arama, konvoyu izleme, sesli komut, gece
   görüşü…) menu-ek sınıfını taşır (v256): ızgarada yer kaplamaz, yalnız aramada çıkar. */

// Menü satırlarının adları (tek kaynak: başka ekranlar satır adını buradan okur)
const MENU_AD = {
  bKonvoyIzle: 'Konvoyu izle',
  bGorev: 'İzinli intikal',
  bHizli: 'Hızlı konvoy',
  bDuzenle: 'Güzergahı düzenle',
  bPlan: 'Planlar ve araçlar',
  bKonak: 'Konaklamalı mola',
  bRapor: 'İntikal raporu',
  bKart: 'İntikal kartı',
  bTk: 'Tekrar oynat',
  bSonInt: 'Geçmiş intikaller',
  bKural: 'Emniyet kuralları',
  bKd: 'Konvoy durumu',
  bHm: 'Harekât Merkezi',
  bHz: 'Hız ihlalleri',
  bForm: 'Kontrol formları',
  bAracDavet: 'Araç ekle',
  bAracKatil: 'Araca katıl',
  bYt: 'Yol tarifi',
  bFit: 'Bütün güzergah',
  bFollow: 'Aracı takip et',
  bPoi: 'Yoldaki yerler',
  bOlc: 'Mesafe ölç',
  bIndir: 'Çevrimdışı harita',
  bGG: 'Gece görüşü',
  bSurukle: 'Durak sürükle',
  bSes: 'Sesli uyarılar',
  bYonT: 'Sesli yön tarifi',
  bSesSec: 'Ses',
  bProfil: 'Profilim',
  bIzl: 'Hesaplar',
  bCanli: 'Canlı konum',
  bKonumBildir: 'Konum bildirimi',
  bIzci: 'Kilitliyken konum',
  bBildM: 'Bildirimler',
  bYon: 'Yönetim',
  bSarj: 'Şarj tasarrufu',
  bGorunum: 'Görünüm',
  bGuvMod: 'Güvenli mod',
  bAyar: 'Bilgi notu biçimi',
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
  bGorev: 'görev izin başvuru izinli intikal oluştur hareket izni yeni intikal',
  bHizli: 'izinsiz konvoy hızlı başlat yeni konvoy yeni intikal yola çık',
  bDuzenle: 'güzergah ve planlar rota durak nokta değiştir yeni intikal sil kaldır temizle eski',
  bPlan: 'plan dönüş sonraki araçlar sil kaldır temizle eski güzergah',
  bKonak: 'mola ver konaklama konakla gece kal gecele yat uyu otel misafirhane öğretmenevi pansiyon kalkış saati',
  bRapor: 'pdf rapor raporu çıktı yazdır çizelge çizelgesi intikal çizelgesi yol kağıdı',
  bKart: 'paylaşım görseli kart fotoğraf',
  bTk: 'intikali tekrar oynat izle geçmiş',
  bSonInt: 'arşiv son intikal eski önceki rapor kayıt döküm liste özet bitti',
  bKural: 'emniyet ve hız kuralları sınır yönerge',
  bKd: 'araçlar konvoy durumu liste',
  bHm: 'harekat merkezi komuta ekran',
  bHz: 'hız aşımı ihlal',
  bForm: 'emniyet formları form 110 ek-4 kontrol formu',
  bAracDavet: 'araç davet et davet linki bağlantı',
  bAracKatil: 'bu telefon bir araçta araç rolü sürücü konvoya katıl',
  bYt: 'navigasyon rota yol tarifi',
  bFit: 'sığdır tüm güzergahı göster',
  bFollow: 'aracı takip et otobüsü izle ortala',
  bPoi: 'haritadaki yer simgeleri süzgeç göster gizle',
  bOlc: 'cetvel uzaklık mesafe',
  bIndir: 'indir çevrimdışı internetsiz harita',
  bGG: 'karanlık gece kipi',
  bSurukle: 'durak taşı sürükle',
  bSes: 'ses uyarı sesli',
  bYonT: 'sesli yön tarifi yönlendirme',
  bSesSec: 'ses seçimi seslendirme yol tarifi sesi sesli okuma erkek kadın',
  bProfil: 'profil rütbe birlik görev',
  bIzl: 'hesap hesaplar ve izleyenler oturum çıkış kişiler',
  bCanli: 'canlı konum paylaş yaya araç',
  bKonumBildir: 'konum bildirimi kime bildirilsin komutan ilçe yer konumum nerede haber ver',
  bIzci: 'arka plan takibi konumu izci takip traccar kilit ekran kapalı',
  bBildM: 'bildirim uyarı',
  bYon: 'yönetici yetki onay',
  bSarj: 'şarj pil batarya tasarruf ekranı karartma siyah ekran',
  bGorunum: 'görünüm tema açık koyu gündüz gece renk beyaz siyah',
  bGuvMod: 'güvenli mod normal mod gizlilik konum firma uydu hava adres arama yol tarifi harita kaynağı',
  bAyar: 'bilgi notu biçim şablon ayar ayarları kişiler kurulum',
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
const MENU = { odak: null, bekle: 0 };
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
  menuYerlestir();
  sinifYaz($('bSonInt'), 'menu-gizli', !gcVar()); // kaydı olmayan telefonda satır çıkmaz (205)
  let izliyor = false;
  try {
    izliyor = watchId != null;
  } catch (_) {}
  sinifYaz($('bAracKatil'), 'menu-gizli', izliyor);
  /* Konaklamalı mola (252): intikali yürüten telefonda mola penceresi, öbürlerinde gecenin planı (güzergahı düzenleyebilen) */
  sinifYaz($('bKonak'), 'menu-gizli', !izliyor && $('bDuzenle').hidden);
  try {
    menuDurum('bKonak', konakDurum());
  } catch (_) {}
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
  sinifYaz($('bFit'), 'menu-gizli', !rota);
  /* hesap satırı yalnız yapılacak iş varken (giriş yok, onay bekliyor, ad uygun değil) durur: hesap arama çubuğundaki harftedir */
  sinifYaz($('ckHes'), 'menu-gizli', !!(h && h.c && h.onay !== 'bekliyor' && h.onay !== 'red' && h.kural !== false));
  menuDurum('bYonDegis', yon === 'D' ? 'Dönüş' : 'Gidiş');
  raporAdYaz(); // yola çıkmadan önce çizelge, sonra rapor (202)
};
// Satır bu telefonda var mı (yetki ve durum; aramadan bağımsız)
const menuSatirVar = s => !s.hidden && !s.classList.contains('menu-gizli');
const menuDuzen = () => {
  const C = $('cekmece'),
    ham = $('ckAra').value.trim(),
    kelime = ham ? menuKatla(ham).split(/\s+/) : [];
  menuKurallar();
  sinifYaz(C, 'ariyor', kelime.length > 0);
  let bulunan = 0;
  C.querySelectorAll('.menu-grup').forEach(g => {
    const n = [...g.querySelectorAll('.satir')].filter(s => {
      menuEskiDurum(s);
      const u = menuUyar(s, kelime);
      sinifYaz(s, 'menu-elendi', !u);
      return u && menuSatirVar(s) && (kelime.length || !s.classList.contains('menu-ek'));
    }).length;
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
  const bos = C.querySelector('.menu-bos'),
    sonucYok = kelime.length > 0 && !bulunan && !gelUyar;
  if (sonucYok) yaz(bos.querySelector('.menu-bos-yazi'), '“' + ham + '” diye bir özellik yok. Bir yer arıyorsanız haritada arayın.');
  gizle(bos, !sonucYok);
};
// Satır aranan kelimelerin hepsine uyuyor mu (adı ve eş anlamlıları)
function menuUyar(s, kelime) {
  if (s._ara == null) s._ara = menuKatla((MENU_AD[s.id] || s.textContent) + ' ' + (MENU_ARA[s.id] || ''));
  return kelime.every(k => s._ara.includes(k));
}
// Üstteki yer aramasında yazılana uyan özellikler (520 araCiz): [{id, ad, alt, simge}], en çok dört. Yazılan her söz, özelliğin adında ya
// da eş anlamlılarında bir kelimenin başı olmalı; en az üç harf
const OZELLIK_EK = [
  {
    id: 'bNot',
    ad: 'Bilgi notu',
    alt: 'Notu ve görseli hazırla, gönder',
    simge: 'belge',
    ara: 'bilgi notu rapor durum görsel whatsapp gönder'
  },
  { id: 'anMesaj', ad: 'Mesajlar', alt: 'Konvoya ya da bir kişiye yaz', simge: 'mesaj', ara: 'mesajlar mesaj yaz sohbet konuş gönder' }
];
function ozellikAra(q) {
  const kelime = menuKatla(String(q || '').trim())
    .split(/\s+/)
    .filter(Boolean);
  if (kelime.join('').length < 3) return [];
  try {
    menuKurallar();
  } catch (_) {}
  const uyar = t => kelime.every(k => (' ' + t).includes(' ' + k)),
    ad = o => menuKatla(o.ad).startsWith(kelime.join(' '));
  return OZELLIK_EK.filter(o => uyar(menuKatla(o.ara)))
    .concat(
      [...$('ovMenu').querySelectorAll('.menu-grup .satir')]
        .filter(s => s.id && menuSatirVar(s) && menuUyar(s, kelime) && uyar(s._ara))
        .map(s => ({
          id: s.id,
          ad: MENU_AD[s.id] || '',
          alt: (s.querySelector('.satir-alt') || {}).textContent || '',
          simge: (s.querySelector('use').getAttribute('href') || '').slice(3)
        }))
    )
    .sort((a, b) => ad(b) - ad(a))
    .slice(0, 4);
}
// Çekmece açıkken bir satırın hidden'ı değişirse (yetki, durum) gruplar yeniden düzenlenir
const menuGozcu = new MutationObserver(kayitlar => {
  if (MENU.bekle || !kayitlar.some(k => k.target.classList && k.target.classList.contains('satir'))) return;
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
  const harf = giris
    ? String(p.adi || h.ad || '')
        .trim()
        .charAt(0)
        .toLocaleUpperCase('tr')
    : '';
  yaz($('ckHesHarf'), harf);
  yaz($('araHarf'), harf);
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

function cekmeceAc() {
  const C = $('cekmece');
  if (!C || C.classList.contains('acik')) return;
  // açık pencereler (yanıt bekleyenler dışında) kapanır: menü her zaman en üstte görünür
  document.querySelectorAll('.ov.open').forEach(ov => {
    if (!ov.hasAttribute('data-kalici')) pencereKapat(ov);
  });
  // her açılışta baştan ve aramasız başlar
  $('ckAra').value = '';
  $('menuGelismis').open = false;
  menuHesapYaz();
  menuDuzen();
  simOran();
  MENU.odak = document.activeElement;
  C.classList.remove('uyku');
  C.classList.add('acik');
  $('ovMenu').scrollTop = 0;
  toastTasi(true);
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
  C.classList.remove('acik');
  C.classList.add('uyku'); // kapalıyken öğeleri dizilmez (20)
  $('cekPerde').classList.remove('acik');
  toastTasi(false);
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
  // özelliğe dokunulunca "Tümü" önce kapanır (yakalama evresi), sonra sahibi kendi işini yapar
  C.addEventListener(
    'click',
    e => {
      const s = e.target.closest && e.target.closest('.satir');
      if (s && C.contains(s)) cekmeceKapat();
    },
    true
  );
  $('mKapat').addEventListener('click', () => cekmeceKapat());
  $('ckHes').addEventListener('click', menuHesapAc);
  $('cekPerde').addEventListener('click', () => cekmeceKapat());
  $('ckAra').addEventListener('input', menuDuzen);
  $('ckAra').addEventListener('keydown', e => {
    if (e.key === 'Enter') e.target.blur();
  });
  // aranan özellik yoksa: Ara penceresinde yer olarak aranır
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
  // Esc: üstte pencere yoksa (onu 005 kapatır) önce aramayı temizler, sonra yaprağı kapatır
  document.addEventListener(
    'keydown',
    e => {
      if (e.key !== 'Escape' || !C.classList.contains('acik') || pencereUst()) return;
      if ($('ckAra').value) {
        $('ckAra').value = '';
        menuDuzen();
      } else cekmeceKapat();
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
  /* arama satırı: yazı yer (ve özellik) araması, harf hesap; sesli komut yüzen düğmededir (765) */
  $('araAc').onclick = $('fAra').onclick = () => sekmeAra();
  $('araMik').onclick = () => asistanBaslat();
  $('araHesap').onclick = () => menuHesapAc();
  $('havaCip').onclick = () => havaAyrintiAc();
  $('anaGuz').onclick = () => anaGuzTikla();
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
  if (varisGeriAl()) return startStop({ elle: 1 }); // az önce bitişe varmadan durduruldu: aynı intikal sürer (390)
  const S = yolaCikSecenek();
  // biten intikalin ardından en olası iş geri dönmektir (v248; önceden yön yalnız "Tümü"nden değişiyordu)
  if (arsivMi() && PTS.length > 1)
    S.unshift([
      'donus',
      'rota',
      noktaAdi(PTS[ORD[last()]]) + ' → ' + noktaAdi(PTS[ORD[0]]),
      yon === 'G' ? 'Dönüşü başlat' : 'Gidişi başlat'
    ]);
  // sonradan kurulan intikal bekliyor (150): biten intikalin yerine o yüklenip başlar
  if (GZ.bekleyen) S.unshift(['bekleyen', 'rota', gzBekAd(), 'Yeni intikali başlat']);
  // eski güzergah (155): yarım kalan intikal başta, öbürleri sonda
  if (CS.eskiRota && PTS.length > 1)
    S[gzYarimMi() ? 'unshift' : 'push']([
      'eski',
      'rota',
      intikalUclar(ORD.map(i => PTS[i])).join(' → '),
      gzYarimMi() ? 'Yarım kalan intikal' : gzGidildi() ? 'Son intikalin güzergahı' : 'Hazır güzergah'
    ]);
  if (!S.length) {
    toast('Şu an başlatılacak bir iş yok');
    return;
  }
  if (S.length === 1 && !['donus', 'bekleyen', 'eski'].includes(S[0][0])) {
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
      if (b.dataset.satir === 'donus') {
        yonSec(yon === 'G' ? 'D' : 'G');
        startStop({ elle: 1, bu: 1 });
        return;
      }
      if (['bekleyen', 'eski'].includes(b.dataset.satir)) return startStop({ elle: 1 });
      const s = $(b.dataset.satir);
      if (s) s.click();
    });
  }
  pencereKur('ovYolaCik', {
    govde:
      '<div class="liste">' +
      S.map(
        ([id, simge, aciklama, adi]) =>
          '<button type="button" class="satir" data-satir="' +
          id +
          '"><span class="satir-ik">' +
          ik(simge) +
          '</span><span class="satir-govde"><span class="satir-ad">' +
          esc(adi || MENU_AD[id]) +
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
   olmalı (o telefon kilitliyse arka plan konumu da yeter, 230 izciYas). Kimse yürütmüyorsa izleme açılmaz; sonradan intikali kendisi başlatacak telefonda "İntikali başlat" gizlenmez. Takip
   hiç durdurulmaz, hesap penceresi açılmaz. Biten intikalin görünümü engel değildir (v248: dönüş yolu izlenemiyordu), ama varmış
   intikal için izleme açılmaz: biten intikalin kartı yerinde kalır. */
const KONVOY_CANLI_MS = 30 * 60000;
const izlemeAcilabilir = () => watchId == null && !CS.izle && !CS.es && !!(CFG && CFG.c) && hesapVar();
async function konvoyuIzle() {
  kdAc();
  try {
    if (!izlemeAcilabilir()) return;
    const s = await sbSatirOku();
    const o = s ? await coz(s.veri) : null;
    if (!o || kendiYayinimMi(o) || konvoyVarmis(o)) return;
    if ((await izciYas(o, Date.now() + saatFarki() - (s.t || 0))) > KONVOY_CANLI_MS) return;
    // okuma sürerken takip başlamış ya da izleme açılmış olabilir
    if (izlemeAcilabilir()) izlemeBaslat(true);
  } catch (_) {}
}
/* Komutan telefonu yoldaki konvoyu kendiliğinden izler (v244). Kurucu, onay yetkilisi ya da subay/astsubay (menuKomutanMi)
   telefonu boştayken (kendi intikali, araç paylaşımı, canlı konumu ve izlemesi yokken) kanalın ana satırını okur: açılış bitince (730 basla), uygulama öne gelince ve açıkken 2 dakikada bir. Satır son KONVOY_OTO_MS içinde
   başka bir cihazdan yazılmışsa ve intikal varmamışsa izleme sessizce açılır ("Konvoyu izle"nin yolu, it_izleOto = intikalin
   başlangıç damgası). Yürüyen intikalin telefonu ekran açıkken en geç yarım dakikada bir yazar (080); süre, kısa süre arka
   plana alınan telefonu da kapsar. Daha uzun süredir kilitliyse arka plan konumuna bakılır (230 izciYas; v260: sürücü telefonu kilitleyip yola
   devam ettiyse sonradan açılan komutan telefonu konvoyu hiç göstermiyordu). Kendiliğinden açılan izleme, intikal varıp 30 dakika sessiz kalınca, 6 saat hiç yayın
   gelmeyince (arka plan konumu gelen kilitli telefonda 12 saat, konaklamada daha uzun: 230 izciEnCok) ya da son yayın bu telefonunsa kendiliğinden kapanır; elle ya da konvoya katılınca açılan da öyle (v266, açıldıktan
   en az yarım saat sonra; izlemeBit). Kullanıcı izlemeyi kendisi bıraktıysa
   (402 bIzle: it_izleBirak = o intikalin damgası) aynı intikal için yeniden açılmaz; yeni intikal (yeni damga) yine açılır.
   Pencere ya da menü açıkken izleme açılmaz (açık bilgi notu ya da form altından değişmesin): kapanınca yeniden bakılır.
   Okuma başarısızsa hiçbir şey değişmez. */
const KONVOY_OTO_MS = 5 * 60000;
/* İzlenecek konvoy kalmadı (v266): izleme biter, ana ekran gelir. Telefon izlemekten vazgeçmiş sayılmaz (it_izleHep): sonraki konvoy yola çıkınca
   kendiliğinden yine izler, komutanınki gibi. Önceden elle ya da araç olarak katılınca açılan izleme günlerce açık kalıyordu: eski güzergah
   haritada duruyor, ana ekran gelmiyor, güzergah silinemiyordu (155) */
function izlemeBit() {
  izlemeDurdur();
  store.set('it_izleHep', 1);
}
const izlemekIster = () => menuKomutanMi() || !!store.get('it_izleHep');
// Konvoya katılmış araçta ve izleme linkiyle tek aracı izleyen telefonda (290) izleme kendiliğinden bitmez
const izlemeSurer = () => AR.w != null || !!store.get('it_aracAktif') || !!store.get('it_hedef');
/* Açık bırakılmış izleme (açılışta 730, girişte 180). Yüklü intikal bitmiş ya da eskiyse önce yolda konvoy var mı bakılır: yoksa açılışta o
   intikalin haritası değil ana ekran gelir */
function izlemeSurdur() {
  if (!LINKLE && !store.get('it_izleAc')) {
    // v265'te açılmış: ne zamandır açık olduğu bilinmez, ilerlemenin izlenen konvoyun olduğu yazılmamıştır (080)
    store.set('it_izleAc', 1);
    if (prog > 0 && !store.get('it_aracAktif')) izleIzYaz(1);
  }
  const bitti = arsivMi() || varisVar() || (R.length > 1 && prog > 0 && CUM[CUM.length - 1] - prog < yakinM());
  if (!(CFG && CFG.c) || !hesapVar() || izlemeSurer() || !(bitti || gzEskiMi())) return izlemeBaslat(true);
  izlemeBit();
  boyamaSonra(konvoyOtoIzle);
}
const konvoyOtoUygun = () => {
  try {
    if (RC.ilk !== 0 || !izlemekIster() || !izlemeAcilabilir()) return false;
    return AR.w == null && CK.w == null;
  } catch (_) {
    return false;
  }
};
const konvoyVarmis = o => !!o && Array.isArray(o.e) && o.e.some(e => e && e.t === 'var');
// Konaklayan konvoyun telefonları uyur, yayın gelmez: planlanan kalkıştan 3 saat sonrasına dek intikal sürüyor sayılır (252)
const konvoyKonagi = o => (!!o && Array.isArray(o.e) && o.e.find(e => e && e.t === 'mx' && e.kon && !e.bit)) || null;
const konvoyKonakta = o => {
  const m = konvoyKonagi(o);
  return !!m && Date.now() < konakKalkis(m) + 3 * 3600e3;
};
// Araç kalkmadan durdurulmuş intikal (deneme): yoldaki konvoy değildir, izlenmez (v260)
const konvoyVazgecti = o => !!o.son && !(Array.isArray(o.e) && o.e.some(e => e && e.k === 0 && e.t === 'gec'));
const konvoyOtoBekle = () => {
  const C = $('cekmece');
  if (konvoyOtoIzle.simdi || (!document.querySelector('.ov.open') && !(C && C.classList.contains('acik')))) return false;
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
  const izliyor = () => !!(CS.izle || CS.es),
    // kendiliğinden açılmayan izleme açılışından yarım saat sonra bitebilir
    biter = () => izliyor() && !izlemeSurer() && (!!store.get('it_izleOto') || Date.now() - (store.get('it_izleAc') || 0) > 30 * 60000);
  if (izliyor() ? !biter() : !konvoyOtoUygun() || konvoyOtoBekle()) return;
  konvoyOtoIzle.surer = 1;
  try {
    const s = await sbSatirOku();
    if (s === null && biter() && !konvoyCanli()) return izlemeBit(); // kanalda hiç yayın yok
    const o = s ? await coz(s.veri) : null;
    if (!o || typeof o.p !== 'number') return; // okunamadı ya da ana yayın değil (090 uzakIsle ile aynı)
    if (!izliyor()) gzBittiYaz(o, s.t || 0); // izlenmeden biten intikalin güzergahı (155)
    let yas = Date.now() + saatFarki() - (s.t || 0);
    if (izliyor()) {
      if (!biter()) return;
      // yürütenin telefonu kilitliyse yayının değil arka plan konumunun yaşı: açarken bakılanla aynı ölçü (230 izciYas)
      const sustu = yas > 6 * 3600e3 && !konvoyKonakta(o) && (await izciYas(o, yas)) > 6 * 3600e3;
      if (biter() && (kendiYayinimMi(o) || sustu || (konvoyVarmis(o) && yas > 30 * 60000) || konvoyVazgecti(o))) izlemeBit();
      return;
    }
    const biten = kendiYayinimMi(o) || konvoyVarmis(o) || !!o.son || (!!o.sb && o.sb === store.get('it_izleBirak'));
    if (!biten && yas > KONVOY_OTO_MS && (await izciYas(o, yas)) < KONVOY_CANLI_MS) yas = 0;
    if (kendiYayinimMi(o) || (yas > KONVOY_OTO_MS && !konvoyKonakta(o)) || konvoyVarmis(o) || konvoyVazgecti(o)) {
      // telefonun saati daha ölçülmediyse (170 saatFarki) yaş yanlış olabilir: birazdan bir kez daha bakılır
      if (!CS.saatFarkT && !konvoyOtoIzle.tekrar && yas > KONVOY_OTO_MS) konvoyOtoIzle.tekrar = setTimeout(konvoyOtoIzle, 6000);
      return;
    }
    if (o.sb && o.sb === store.get('it_izleBirak')) return;
    if (o.son && gzSilik()) return; // durdurulup güzergahı silinen intikal (155): izlenecek bir şey kalmadı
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
// Çizelge açılırken (202 cizelgeTaze) hemen bakılır: yoldaki konvoyun komutanına çizelge değil raporu açılsın. Süren bakış beklenir
async function konvoyOtoSimdi() {
  for (let i = 0; i < 20 && konvoyOtoIzle.surer; i++) await new Promise(r => setTimeout(r, 200));
  konvoyOtoIzle.simdi = 1;
  try {
    await konvoyOtoIzle();
  } finally {
    konvoyOtoIzle.simdi = 0;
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
  /* odak dokunuşun içinde verilir: iPhone klavyeyi yalnız o zaman açar (beklemeyle verilince açmıyordu) */
  try {
    $('mAra').focus({ preventScroll: true });
  } catch (_) {}
};
// Harita sekmesi: açık bir şey varsa kapatır; yoksa aracı (konum yoksa bütün güzergahı) gösterir
const sekmeHarita = acikti => {
  if (acikti) return;
  try {
    if (lastFix) navOrtala(lastFix, Math.max(map.getZoom(), 11));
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
function anaYolDurum(bos) {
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
  if (canli && !bos) return 'canli';
  if (document.body.classList.contains('komutan') && !bos) return 'birak';
  return rota && !arsiv && !CS.eskiRota ? 'basla' : 'sec';
}
function anaYolYaz() {
  const b = $('anaYol');
  if (!b) return;
  let degisti = false;
  try {
    if (gzEskiYaz()) rotaKatmanUygula(); // 155
    gzSilDugme();
  } catch (_) {}
  try {
    const d = anaYolDurum(),
      dur = d === 'durdur' || d === 'arac' || d === 'canli';
    degisti = b.dataset.durum !== d;
    let bekler = 0; // "Yola çık"a basıldı: güzergahın son hâli (yazı) ya da YÇN için konum bekleniyor (150, 392; açılışta CIKIS henüz yok)
    try {
      bekler = CIKIS.bekler;
    } catch (_) {}
    yaz(
      b.querySelector('span'),
      bekler ? (typeof bekler === 'string' ? bekler : 'Konum alınıyor…') : dur ? 'Durdur' : d === 'birak' ? 'İzlemeyi bırak' : 'Yola çık'
    );
    sinifYaz(b, 'stop', dur);
    sinifYaz(b, 'birak', d === 'birak');
    b.dataset.durum = d;
    sinifYaz(document.body, 'takipte', d === 'durdur');
    if (AR.L.length) aracOzetCiz(); // paneldeki araç sayısına bu telefon da girer: yola çıkınca ve durunca hemen değişir (480)
    if (watchId == null && !CS.izle && $('hvYol')) gizle($('hvYol'), true); // "Yolda" havası da biter (790)
  } catch (_) {}
  anaGuzYaz();
  try {
    if (degisti && !izciEtkin()) izciTeklifKapat(); // paylaşım bitti: öneri şeridi üç saniye sonra değil, ekranla birlikte kalkar (230)
    evYaz(); // ana ekran mı, harita mı (562)
    if (degisti) {
      hudYaz(); // hız ve kalan süre bantla birlikte gelir ve gider: bir saniye sonra yer değiştirmesinler (370)
      katDegisti(false); // düğmenin işi değişti: "Durdur"a uzanan parmak "İzlemeyi bırak"a basmış olmaz (005)
      ygGun(); // bandın dönüş satırı ilk konumu beklemez (512)
    }
  } catch (_) {}
}
/* Ana düğmenin yanındaki satır (v257): yola çıkmadan nereden nereye gidileceği, yolu ve süresi; güzergah yoksa ne yapılacağı; canlı konumda ve
   konvoydaki araçta paylaşımın durumu; biten intikalde intikalin bittiği. Yolda yerini kalan süre alır (31). Uzun adlar küçülüp iki satıra
   iner (.uzun). İşlev bildirimi: sahipler (390 render, 370 arsivUygula, 392) açılışta 560'tan önce çağırabilir */
function anaGuzYaz() {
  const b = $('anaGuz');
  if (!b) return;
  let ust = 'Hazır güzergah yok',
    alt = 'Varış yerini arayın';
  try {
    const d = $('anaYol').dataset.durum,
      yol = PTS && ORD.length > 1 ? intikalUclar(ORD.map(i => PTS[i])).join(' → ') : '';
    if (d === 'canli') {
      ust = 'Canlı konum açık';
      alt = canliYazi();
    } else if (d === 'arac') {
      ust = 'Konvoydasınız';
      alt = aracYazi(true);
    } else if (arsivMi()) {
      const b = gzBekAd();
      ust = b || (CS.arsivEski ? 'Yeni intikale hazır' : 'İntikal tamamlandı');
      alt = b ? 'Yeni intikal hazır' : (CS.arsivEski ? 'Son: ' : '') + yol;
    } else if (gzGizli()) {
      ust = 'Yeni intikale hazır';
      alt = (gzYarimMi() ? 'Yarım kalan: ' : gzGidildi() ? 'Son: ' : 'Başlanmayan: ') + yol;
    } else if (yol) {
      ust = yol;
      if (!R.length) alt = 'Güzergah hazırlanıyor…';
      else {
        const top = CUM[CUM.length - 1],
          kal = kalanYol(top),
          gece = konakPlanlari().length,
          uzak = cikisUzak();
        const m = yolMola(),
          bekler = rotaBekler() && 'Yol hesaplanıyor…'; // 050
        if (CS.izle) alt = bekler || km(top);
        else if (izleEski())
          alt = bekler || km(top) + ' · ' + sureY(yolSuresi(0, top)); // bırakılan konvoyun ilerlemesi (080)
        else if (varisVar()) alt = 'Varıldı';
        // durdurulmuş: "Yola çık" sürdürür. Çıkışta verilip durdurulan mola sürmez (252 molaOnceSil), konaklamanın kalkışı beklenir
        else if (m && (!molaCikista(m) || konakUykusu())) alt = m.kon ? 'Konaklama · ' + konakYazi(m) : 'Molada · ' + saatGun(m.ts);
        else if (uzak) alt = 'Çıkış ' + uzak;
        else
          alt =
            bekler || (kal < top - 500 ? 'Kalan ' : '') + km(kal) + ' · ' + sureY(kal / ortHiz(kal)) + (gece ? ' · ' + gece + ' gece' : '');
      }
    }
  } catch (_) {}
  // uzun adlarda çıkış ve varış ayrı satırdadır: ikisi de görünür, sığmayanın sonu kesilir (31, 32)
  const ok = ust.indexOf(' → ');
  yazIki($('agAd'), ok > 0 ? ust.slice(0, ok) : ust, ok > 0 ? ust.slice(ok) : '');
  yaz($('agAlt'), alt);
  sinifYaz(b, 'uzun', ust.length > 19);
  try {
    raporAdYaz(); // güzergah, yönü ya da durumu değişti: belgenin adı ("Çizelge" ya da "Rapor") ve açık çizelge (202)
    cizelgeTazele();
  } catch (_) {}
}
// Satıra dokunmak: biten intikalde kartını, güzergah yokken aramayı, öbür durumlarda yaprağı (ayrıntılar, noktalar) açar ya da kapatır; eski
// güzergah (155) haritada o zaman çizilir
function anaGuzTikla() {
  if (arsivMi()) akGoster(!document.body.classList.contains('akGoster'));
  else if (CS.eskiRota && ['birak', 'sec'].includes(anaYolDurum())) {
    const cizili = CS.eskiGor;
    CS.eskiGor = 1;
    rotaKatmanUygula();
    anaGuzYaz();
    if (ANAE.harita && !cizili) evSig();
    else evHarita(1);
    PANEL.degis();
  } else if (anaYolDurum() === 'sec') sekmeAra();
  else {
    evHarita(1); // ana ekrandan: harita açılır, yaprağında noktalar ve ayrıntılar (562)
    PANEL.degis();
  }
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
  else if (d === 'basla') startStop({ elle: 1 });
  else yolaCik();
  anaYolYaz();
}
// Açılışta bir kez (730 · ilkDuzen): sekme işaretini ve ana düğmeyi kurar. Birden çok çağrılabilir.
function gezinmeKur() {
  sekmeIsaretle();
  anaYolYaz();
  menuHesapYaz();
  katCipler($('anaCip'), '');
}
/* ===== Güvenli mod satırı (001): durum, açıklama ve geçiş. Mod sayfanın başındaki betikte okunduğu için geçişte uygulama yeniden açılır ===== */
menuDurum('bGuvMod', GUV);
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
  await geriBitti(); // onay kutusunun geri gidişi yenilemeyi iptal ediyordu (Navigation API olmayan iPhone'da geçiş olmuyordu, v264)
  location.reload();
};
