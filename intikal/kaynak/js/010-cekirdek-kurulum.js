// ---- Kurulum ----
// Kurulum üç yoldan gelir:
//  1. adresteki #k=<kurulum kodu> (kurulumun kendisi, base64),
//  2. adresteki #a=<8 onaltılık kimlik>.<anahtar>[.izle-<kod> | .arac]: aynı kökendeki k/<kimlik>.txt'de şifreli kurulum,
//  3. "Kurulum" penceresine yapıştırılan bağlantı ya da kod (kullanıcının açık isteği: sorulmadan uygulanır).
// Telefonda başka bir kurulum varken bağlantıyla gelen FARKLI kurulum sorulmadan uygulanmaz (R3b-10): uygulama eski kurulumla
// açılır, açılış görseli kalkınca onay sorulur. İlk kurulum ve aynı kurulumun (aynı grup anahtarı) yenisi sessizce uygulanır.
// Reddedilen bağlantı bir daha sorulmaz (ana ekrana adresiyle eklenmiş iPhone uygulaması her açılışta aynı adresi getirir).
try {
  Object.keys(localStorage).forEach(k => {
    if (/^it_r[0-9]_/.test(k)) localStorage.removeItem(k);
  });
} catch (_) {}
// Silinmesi istenen telefon yarıda kapandıysa silme burada tamamlanır: hiçbir kayıt okunmadan (564)
if (store.get('it_temizle') === 1) {
  yerelTemizle();
  store.set('it_temizle', 2); // kalan: haritanın ayrıntısı, geçmiş, mesaj depoları (564 sonunda)
}
let CFG = store.get('it_cfg');
if (PAYSIZ && CFG && CFG.c) {
  window.KAPALI_C = CFG.c; // kapalı intikal (016), örnek sürüş (002): paylaşım bölümü saklı durur, uygulama paylaşımsız kurulum gibi çalışır
  delete CFG.c;
}
const telDuzelt = c => {
  if (c && c.n && typeof c.n === 'object')
    ['kk', 'ak', 'tel'].forEach(k => {
      if (typeof c.n[k] === 'string') c.n[k] = c.n[k].replace(/\+90\s*\(?(\d{3})\)?\s*/g, '0$1 ');
    });
  return c;
};
if (CFG && CFG.n) {
  const once = JSON.stringify(CFG.n);
  telDuzelt(CFG);
  if (JSON.stringify(CFG.n) !== once) store.set('it_cfg', CFG);
}

// Biçim denetimi: geçmeyen kurulum tümüyle reddedilir. Metinler sınırlı uzunlukta, konumlar geçerli aralıkta olmalı.
const kurMetin = (v, n) => typeof v === 'string' && v.length <= n;
const kurDeger = (v, n) => v == null || typeof v === 'number' || kurMetin(v, n);
const kurNesne = v => v == null || (typeof v === 'object' && !Array.isArray(v));
const kurSayi = (v, sinir) => v !== '' && v != null && Number.isFinite(+v) && Math.abs(+v) <= sinir;
// nokta: [gidiş kodu, dönüş kodu, ad, açıklama, enlem, boylam, mola]
const kurNokta = p =>
  Array.isArray(p) &&
  p.length >= 6 &&
  p.length <= 8 &&
  kurDeger(p[0], 40) &&
  kurDeger(p[1], 40) &&
  kurDeger(p[2], 160) &&
  kurDeger(p[3], 400) &&
  kurSayi(p[4], 90) &&
  kurSayi(p[5], 180);
const kurulumDenetle = c => {
  if (!c || typeof c !== 'object' || Array.isArray(c)) throw 0;
  if (!Array.isArray(c.p) || c.p.length < 2 || c.p.length > 300 || !c.p.every(kurNokta)) throw 0;
  if (c.u != null && !kurMetin(c.u, 200)) throw 0;
  if (!kurNesne(c.c) || !kurNesne(c.n) || !kurNesne(c.sb) || !kurNesne(c.i)) throw 0;
  if (c.c && (!kurMetin(c.c.k, 200) || (c.c.t != null && !kurMetin(c.c.t, 200)))) throw 0;
  if (c.pv != null && !Number.isFinite(+c.pv)) throw 0;
  return c;
};
// Kurulum kodunu (#k= sonrası ya da yapıştırılan kod) çözer ve denetler; geçersizse hata fırlatır
function kurulumOku(kod) {
  return telDuzelt(kurulumDenetle(dec(kod)));
}
// Kurulumun kimliği: kanallı kurulumda grup anahtarı; kanalsızda birlik adı ve güzergahın iki ucu
const kurulumKimlik = c => {
  if (!c) return '';
  if (c.c && c.c.k) return 'k:' + c.c.k;
  const P = Array.isArray(c.p) ? c.p : [],
    a = P[0] || [],
    b = P[P.length - 1] || [];
  return 'u:' + (c.u || '') + '|' + [a[4], a[5], b[4], b[5]].map(Number).join(',');
};
// Kurulumu telefona yazar. iz: işlendi sayılan bağlantı; izle: ilk açılışta konvoy izlensin (kısa bağlantının varsayılanı)
const kurulumUygula = (c, iz, izle) => {
  if (CFG && kurulumKimlik(CFG) !== kurulumKimlik(c)) {
    store.set('it_cfgOnceki', CFG);
    store.del('it_gzYeni'); // önceki kurulumda bekleyen intikal (150)
  }
  CFG = c;
  store.set('it_cfg', CFG);
  ['it_gzSil', 'it_gzEl', 'it_yonT', 'it_gzBit'].forEach(k => store.del(k)); // kurulumla gelen güzergah silinmiş ya da eskimiş değildir (155)
  if (iz) store.set('it_kodham', iz);
  if (izle && store.get('it_izle') == null) store.set('it_izle', 1);
};
/* Bağlantı bu telefondaki birliğin kendi kurulumuysa (araca katıl, izle) ve güzergah kanaldan geliyorsa kurulum yeniden yazılmaz (v259):
   bağlantıdaki eski güzergah süren ya da biten intikalin geçişlerini, notunu ve planını siliyordu */
const kurulumGuncel = c => !!(CFG && CFG.c && CFG.pv) && kurulumKimlik(CFG) === kurulumKimlik(c);
// Reddedilen bağlantılar (son 5)
const kurRet = () => {
  const r = store.get('it_kodRet');
  return Array.isArray(r) ? r : [];
};
/* Bilgileri silinmiş telefonda kurulumun bağlantısı uygulamanın simgesinde durabilir (iPhone'da ana ekrana adresiyle eklenir): o bağlantı
   silinenleri kendiliğinden geri getirmez. Bağlantının kendisi değil yalnız özeti saklanır (564); isteyen giriş yapar ya da kodu yapıştırır */
const izOzet = t => [...String(t)].reduce((h, c) => ((h * 33) ^ c.charCodeAt(0)) >>> 0, 5381);
const linkSilindi = iz => (store.get('it_linkYok') || []).includes(izOzet(iz));
// KUR.bekleyen: onay bekleyen farklı kurulum { c, iz, izle } · KUR.adres: telefonda kurulum varken gelen, henüz bakılmamış kısa bağlantı
// KUR.hazir, KUR.ekle: pencere iPhone'un "ana ekrana ekleyin" anlatımını gösteriyor (linkle kurulmuş · kurulumsuz ilk açılış) · KUR.suruyor: yapıştırılan bağlantı indiriliyor
const KUR = { bekleyen: null, adres: null, hazir: false, ekle: false, suruyor: false };
let LINKLE = false;
if (location.hash.startsWith('#k=')) {
  const ham = location.hash.slice(3),
    iz = ham.slice(-80);
  if (!kurRet().includes(iz) && !linkSilindi(iz))
    try {
      const c = kurulumOku(ham);
      if (store.get('it_kodham') === iz || !CFG || kurulumKimlik(CFG) === kurulumKimlik(c)) {
        LINKLE = true;
        if (kurulumGuncel(c)) store.set('it_kodham', iz);
        else if (store.get('it_kodham') !== iz) {
          kurulumUygula(c, iz);
          setTimeout(() => toast('Kurulum yüklendi'), 300);
        }
      } else KUR.bekleyen = { c, iz, izle: false };
    } catch (e) {
      setTimeout(() => toast('Kurulum linki okunamadı'), 300);
    }
}
// #a= kalıbı: kimlik 8 onaltılık karakter (adresle başka dosya okutulamaz), anahtar ve sonekler yalnız güvenli karakterler
const KISA_KALIP = /^[0-9a-f]{8}\.[A-Za-z0-9_-]{16,}(\.[A-Za-z0-9_-]+)*$/;
// KISA: telefonun kabul ettiği kısa bağlantı (diğer dosyalar soneklerini buradan okur: .izle-<kod>, .arac).
// Telefonda kurulum varken gelen yeni bağlantı önce indirilip karşılaştırılır (KUR.adres); kabul edilince uygulama yeniden açılır.
const KISA = (() => {
  if (!location.hash.startsWith('#a=')) return null;
  const k = location.hash.slice(3);
  if (!KISA_KALIP.test(k)) {
    setTimeout(() => toast('Kurulum linki okunamadı'), 300);
    return null;
  }
  if (kurRet().includes(k) || linkSilindi(k)) return null;
  if (CFG && store.get('it_kodham') !== k) {
    KUR.adres = k;
    return null;
  }
  LINKLE = true;
  return k;
})();
// k/<kimlik>.txt'yi indirir (en çok 10 sn), çözer ve denetler
const kisaCoz = async kod => {
  const [id, kb] = kod.split('.');
  const ub = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), c => c.charCodeAt(0));
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const sure = ac ? setTimeout(() => ac.abort(), 10000) : 0;
  try {
    const r = await fetch('k/' + id + '.txt?t=' + Date.now(), { cache: 'no-store', signal: ac ? ac.signal : undefined });
    if (!r.ok) throw 0;
    const a = ub((await r.text()).trim());
    const key = await crypto.subtle.importKey('raw', ub(kb), 'AES-GCM', false, ['decrypt']);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, key, a.slice(12));
    return telDuzelt(kurulumDenetle(JSON.parse(new TextDecoder().decode(pt))));
  } finally {
    clearTimeout(sure);
  }
};
// Kısa bağlantıdaki kurulumu yükler. zorla: hesap girişinden ya da yapıştırmadan gelen kod (her durumda uygulanır).
// Adresten gelen bağlantı telefondakinden farklı bir kuruluma aitse uygulanmaz: KUR.bekleyen'e yazılır, açılıştan sonra sorulur.
async function kisaLinkYukle(zorla) {
  const kod = zorla || KISA || KUR.adres;
  if (!kod || (!zorla && store.get('it_kodham') === kod)) return false;
  if (!KISA_KALIP.test(kod)) {
    toast('Kurulum kodu okunamadı');
    return false;
  }
  let c;
  try {
    c = await kisaCoz(kod);
  } catch (e) {
    toast('Kurulum linki açılamadı; internet bağlantısını kontrol edin');
    return false;
  }
  if (!zorla && CFG && kurulumKimlik(CFG) !== kurulumKimlik(c)) {
    KUR.bekleyen = { c, iz: kod, izle: true };
    return false;
  }
  if (!zorla && kurulumGuncel(c)) {
    store.set('it_kodham', kod); // uygulama yeniden açılınca bağlantının soneki okunur (.arac, .izle)
    return true;
  }
  kurulumUygula(c, kod, true);
  toast('Kurulum yüklendi');
  return true;
}
// Bağlantıyla gelen farklı kurulumu sorar (açılış görseli kalktıktan sonra). Evet: kurulum değişir, uygulama yeniden açılır.
const kurulumSor = async () => {
  const b = KUR.bekleyen;
  if (!b) return;
  KUR.bekleyen = null;
  const ad = c => {
    const P = (c && Array.isArray(c.p) && c.p) || [],
      uc = [P[0], P[P.length - 1]].map(p => (p && p[2] != null ? String(p[2]) : '')).filter(Boolean);
    return (c && c.u ? String(c.u) : 'Adsız kurulum') + (uc.length ? ' (' + uc.join(' → ') + ')' : '');
  };
  const evet = await onay(
    'Kurulum değiştirilsin mi?',
    'Bu bağlantı telefondaki kurulumu değiştirecek.\n\nŞimdiki: ' +
      ad(CFG) +
      '\nBağlantıdaki: ' +
      ad(b.c) +
      '\n\nBağlantıyı güvendiğiniz birinden almadıysanız “Vazgeç”e dokunun.',
    { evet: 'Değiştir' }
  );
  if (!evet) {
    store.set('it_kodRet', [b.iz].concat(kurRet().filter(x => x !== b.iz)).slice(0, 5));
    toast('Kurulum değiştirilmedi');
    return;
  }
  kurulumUygula(b.c, b.iz, b.izle);
  toast('Kurulum değiştirildi; uygulama yeniden açılıyor');
  setTimeout(() => yenile(), 600);
};

// ---- Kurulum penceresi ----
const BAGIMSIZ = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const KUR_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// iPhone'da Safari'den kurulum bağlantısıyla açıldı: kurulum ana ekrandaki uygulamaya adresle taşınır (Safari'nin deposu geçmez)
const iosKurulum = () => LINKLE && !BAGIMSIZ && KUR_IOS;
/* CAGRI: uygulamadan paylaşılan adresin eki ('arac' | 'izle' | 'izle-<hesap kodu>', 290 davetAdresi). Bu adreste birliğin anahtarı yoktur:
   açan kendi hesabıyla girer, hesabı yoksa başvurur. iPhone'da ana ekrana eklenen simge adresi her açılışta getirir: ek yalnız ilkinde işlenir */
const CAGRI = (() => {
  const e = (/^#(arac|izle(?:-[A-Za-z0-9_-]+)?)$/.exec(location.hash) || [])[1] || '';
  if (!e || !BAGIMSIZ) return e;
  if (store.get('it_cagri')) return '';
  store.set('it_cagri', 1);
  return e;
})();
// "Önce ana ekrana ekleyin" notu yalnız iPhone'un tarayıcısında anlamlı
$('a2hs').hidden = BAGIMSIZ || !KUR_IOS;
const kurulumHazirGoster = () => {
  const ov = $('kur');
  ov.querySelector('.kur-form').hidden = true;
  ov.querySelector('.kur-hazir').hidden = false;
  $('kurBtn').textContent = 'Tamam';
  KUR.hazir = true;
  pencereAc(ov);
};
// iPhone'un tarayıcısında ilk açılış: önce ana ekrana eklenir, giriş oradan yapılır (Safari'deki giriş simgeye geçmez). Kapatan burada girer
const kurulumEkleGoster = () => {
  const ov = $('kur');
  if (hesapVar() || CFG || pencereAcikMi('kur')) return;
  ov.querySelector('.kur-form').hidden = true;
  ov.querySelector('.kur-ekle').hidden = false;
  $('kurBtn').textContent = 'Tarayıcıda devam et';
  sinifYaz($('kurBtn'), 'ana', false); // asıl iş ekranda değil, telefonun Paylaş düğmesindedir
  KUR.ekle = true;
  pencereAc(ov);
};
// Kurulum kodunu yapıştırma formu ("Kurulum kodum var", 192)
function kurFormAc() {
  const ov = $('kur');
  KUR.ekle = false;
  ov.querySelector('.kur-form').hidden = false;
  ov.querySelector('.kur-ekle').hidden = true;
  $('kurBtn').textContent = 'Kur';
  sinifYaz($('kurBtn'), 'ana', true);
  pencereAc(ov);
}
$('kurBtn').addEventListener('click', async () => {
  if (KUR.hazir || KUR.ekle) {
    pencereKapat('kur');
    return;
  }
  if (KUR.suruyor) return;
  const btn = $('kurBtn'),
    v = $('kurKod').value.trim();
  if (!v) {
    toast('Önce kurulum bağlantısını ya da kodunu yapıştırın');
    $('kurKod').focus();
    return;
  }
  const m =
    v.match(/#a=([0-9a-f]{8}\.[A-Za-z0-9_-]{16,}(?:\.[A-Za-z0-9_-]+)*)/) ||
    v.match(/^([0-9a-f]{8}\.[A-Za-z0-9_-]{16,}(?:\.[A-Za-z0-9_-]+)*)$/);
  if (m) {
    KUR.suruyor = true;
    btn.disabled = true;
    btn.textContent = 'Yükleniyor…';
    const ok = await kisaLinkYukle(m[1]);
    KUR.suruyor = false;
    btn.disabled = false;
    btn.textContent = 'Kur';
    if (!ok) return;
    pencereKapat('kur');
    // sonekli bağlantı (araç daveti .arac, izleme .izle-…): sonekler açılışta okunur, uygulama bağlantıyla yeniden açılır
    if (m[1].split('.').length > 2) {
      await geriBitti();
      location.replace(location.pathname + '?v=' + Date.now() + '#a=' + m[1]);
    } else basla();
    return;
  }
  const k = v.match(/#k=(.+)$/);
  let c;
  try {
    c = kurulumOku(k ? k[1] : v);
  } catch (e) {
    toast('Kod geçersiz, tamamını kopyaladığınızdan emin olun');
    return;
  }
  kurulumUygula(c);
  pencereKapat('kur');
  basla();
});
