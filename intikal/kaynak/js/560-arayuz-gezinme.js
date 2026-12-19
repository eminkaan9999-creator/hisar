// ===== Gezinme: menü çekmecesi + alt sekme çubuğu =====
// Çekmece (100-menu.html) sabit işaretlemedir: her satır gerçek düğmedir (#bX) ve işini sahibi alan bağlar.
// Bu dosyada: satır adları (MENU_AD), menüde arama, satır/grup görünürlüğü, çekmecenin açılıp kapanması, hesap satırı,
// alt sekmelerin işleri ve etkin sekmenin işareti. Satırın durum etiketi menuDurum('bX', …), sayı rozeti rozetYaz('bX', n) ile
// yazılır (005). Satırı gizlemek için sahibi hidden kullanır; gizli satır yer kaplamaz, satırı kalmayan grup başlığıyla kaybolur.

// Menü satırlarının adları (tek kaynak: başka ekranlar satır adını buradan okur)
const MENU_AD = {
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
  bIzci: 'Arka plan takibi',
  bBildM: 'Bildirimler',
  bYon: 'Yönetim',
  bGuvMod: 'Güvenli mod',
  bAyar: 'Bilgi notu biçimi',
  bWSifirla: 'Gösterge yerlerini sıfırla',
  bGuncel: 'Uygulamayı güncelle'
};
// Aramada adla birlikte bakılan eski adlar ve eş anlamlılar (eski sürümü bilen kullanıcı da bulsun)
const MENU_ARA = {
  bGorev: 'görev başvuru intikal oluştur hareket izni',
  bHizli: 'izinsiz konvoy hızlı başlat',
  bDuzenle: 'güzergah ve planlar rota durak nokta değiştir',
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
  bFollow: 'otobüsü takip et izle ortala',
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
  bIzci: 'arka plan konumu izci takip',
  bBildM: 'bildirim uyarı',
  bYon: 'yönetici yetki onay',
  bGuvMod: 'güvenli mod normal mod gizlilik konum firma uydu hava adres arama yol tarifi harita kaynağı',
  bAyar: 'bilgi notu biçim şablon ayar ayarları kişiler kurulum',
  bWSifirla: 'gösterge yerleri sıfırla düzen',
  bGuncel: 'güncelleme sürüm yenile'
};
const MENU_GELISMIS_ARA = 'gelişmiş deneme kipi simülasyon kaydırıcı ilerlemeyi sıfırla';
/* Sade menü (v236): komutan işleri yalnız komutana üst düzeyde görünür. Kurucu, onay yetkilisi ya da subay/astsubay (700 subayMi)
   olmayanlarda (sürücü, personel, hesapsız) bu satırlar "Komutan işleri" bölümüne (#menuKomutan) toplanır: gizlenmez, aramada da
   bulunur. Kurucunun Yönetim'deki "kim neyi görsün" ayarı (550, hidden) bundan bağımsız sürer. */
const MENU_KOMUTAN = ['bHizli', 'bDuzenle', 'bPlan', 'bHm', 'bAracDavet', 'bAyar'];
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
// Komutan satırları rolüne göre yerine konur: komutanda asıl yerinde (yer tutucu yorum düğümünün ardı), öbürlerinde "Komutan işleri"nde
const menuYerlestir = () => {
  const ic = $('menuKomutanIc');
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
const MENU = { odak: null, bekle: 0, gozcu: null };
const menuSekme = () => document.querySelector('#altNav .anB[data-k=menu]');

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
const menuDuzen = () => {
  const C = $('cekmece'),
    B = document.body,
    ham = $('ckAra').value.trim(),
    kelime = ham ? menuKatla(ham).split(/\s+/) : [];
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
  // bir kaptaki satırlar aramaya göre elenir; görünen ve uyan satır sayısı döner
  const say = kap => {
    let n = 0;
    kap.querySelectorAll('.satir').forEach(s => {
      menuEskiDurum(s);
      if (s._ara == null) s._ara = menuKatla((MENU_AD[s.id] || s.textContent) + ' ' + (MENU_ARA[s.id] || ''));
      const uyar = kelime.every(k => s._ara.includes(k));
      sinifYaz(s, 'menu-elendi', !uyar);
      if (uyar && !s.hidden && !s.classList.contains('menu-gizli')) n++;
    });
    return n;
  };
  let bulunan = 0;
  C.querySelectorAll('.menu-grup').forEach(g => {
    const gorunen = say(g);
    sinifYaz(g, 'menu-gizli', !gorunen);
    bulunan += gorunen;
  });
  // iç içe bölümler (Biten intikaller, Ses ve Harita ayarları) ve Komutan işleri: satırı kalmayan görünmez; aranan içindeyse açılır
  C.querySelectorAll('.menu-alt, #menuKomutan').forEach(d => {
    const n = [...d.querySelectorAll('.satir')].filter(
      s => !s.hidden && !s.classList.contains('menu-gizli') && !s.classList.contains('menu-elendi')
    ).length;
    sinifYaz(d, 'menu-gizli', !n);
    if (kelime.length && n && !d.open) d.open = true;
  });
  // Gelişmiş: kendi satırları (güncelle, gösterge yerleri, radar) ile deneme kipi ve ilerlemeyi sıfırlama
  const gel = $('menuGelismis'),
    gelSatir = say(gel),
    gelUyar = kelime.every(k => menuKatla(MENU_GELISMIS_ARA).includes(k));
  bulunan += gelSatir;
  sinifYaz(gel, 'menu-elendi', !(gelUyar || gelSatir));
  if (kelime.length && (gelUyar || gelSatir) && !gel.open) gel.open = true;
  const bos = C.querySelector('.menu-bos'),
    sonucYok = kelime.length > 0 && !bulunan && !gelUyar;
  if (sonucYok) yaz(bos.querySelector('.menu-bos-yazi'), '“' + ham + '” menüde yok. Bir yer arıyorsanız haritada arayın.');
  gizle(bos, !sonucYok);
};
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

function cekmeceAc() {
  const C = $('cekmece');
  if (!C || C.classList.contains('acik')) return;
  // açık pencereler (yanıt bekleyenler dışında) kapanır: menü her zaman en üstte görünür
  document.querySelectorAll('.ov.open').forEach(ov => {
    if (!ov.hasAttribute('data-kalici')) pencereKapat(ov);
  });
  if ($('ckAra').value) $('ckAra').value = '';
  // iç içe bölümler her açılışta kapalı başlar: ilk bakışta kısa liste
  C.querySelectorAll('.menu-alt, #menuKomutan').forEach(d => (d.open = false));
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
  geriSil('cekmece');
  menuGozcu.disconnect();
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
  // satıra dokunulunca çekmece önce kapanır (yakalama evresi), sonra satırın sahibi kendi işini yapar
  C.addEventListener(
    'click',
    e => {
      const s = e.target.closest && e.target.closest('.satir');
      if (s && C.contains(s)) cekmeceKapat();
    },
    true
  );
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
  // Esc: üstte pencere yoksa çekmeceyi kapatır (pencereyi 005 kapatır)
  document.addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape' && C.classList.contains('acik') && !pencereUst()) cekmeceKapat();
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
})();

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
  if (k === 'harita') {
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
// Açılışta bir kez (730 · ilkDuzen): sekme işaretini kurar. Birden çok çağrılabilir.
function gezinmeKur() {
  sekmeIsaretle();
}
/* ===== Güvenli mod satırı (001): durum, açıklama ve geçiş. Mod sayfanın başındaki betikte okunduğu için geçişte uygulama yeniden açılır ===== */
menuDurum('bGuvMod', GUV);
GUV_KAPALI.forEach(id => sinifYaz($(id), 'menu-gizli', GUV));
yaz($('guvModAlt'), GUV ? 'Konum hiçbir firmaya gitmez; harita, arama ve yol tarifi kendi verimizle' : 'Harita, uydu, arama ve yol tarifi doğrudan firmalardan');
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
