// ===== Hesap: giriş, kayıt başvurusu, kurulumsuz başvuru, çıkış ve hesap penceresinin görünümleri =====

// Hesap alanının ortak durumu (bütün hesap dosyalarından önce tanımlanır)
let HS_MOD = 'giris'; // hesap penceresinde seçili sekme: giris | kayit
let HS_ISLEM = false; // giriş / başvuru isteği sürüyor
let HS_RED = ''; // bu oturumda reddedildiği öğrenilen başvurunun adı (ret görünümü)
let HS_RED_NE = 'red'; // red: başvuru reddedildi · kalkti: onay kaldırıldı · silindi: hesap silindi (telefondaki bilgiler de silinmiştir, 564)
const HS_RED_SOZ = {
  red: ['Başvuru reddedildi', 'Başvurunuz reddedildi', ' adına yapılan başvuru reddedildi.'],
  kalkti: ['Onay kaldırıldı', 'Hesabınızın onayı kaldırıldı', ' hesabının onayı kaldırıldı; bu telefondaki bilgiler silindi.'],
  silindi: ['Hesap silindi', 'Hesabınız silindi', ' hesabı silindi; bu telefondaki bilgiler de silindi.']
};
let HS_YOK = null; // sunucunun "hesap yok" yanıtının ilk görüldüğü an: { c, t }
let HS_SON = 0; // son durum denetiminin zamanı
let HS_BEK_T0 = 0; // onay beklemenin bu oturumda ilk görüldüğü an
let HS_DZ = null; // durum denetimi zamanlayıcısı
let HS_IZ = null; // izleyen kaydı zamanlayıcısı
let HS_BZ = null; // başvuru denetimi zamanlayıcısı
let HS_BEKLEYEN = 0; // yöneticinin karar bekleyen başvuru sayısı
let HS_LISTE = []; // son alınan hesap listesi
let KB = null; // kurulumsuz başvuru: { ad, dog, km, t0 } (şifre tutulmaz)
let KB_Z = null; // kurulumsuz başvuru denetimi zamanlayıcısı
const VARS_KANAL = '0fbc7731e253308b5dcd3bd8';

// Onaylı, kurallara uyan bir hesapla giriş yapılmış mı
const hesapVar = () => {
  const h = store.get('it_hesap');
  return !!(h && h.c && h.onay !== 'bekliyor' && h.onay !== 'red' && h.kural !== false);
};
// Bekleme sırasında hesap değişmediyse (çıkış ya da başka hesapla giriş olmadıysa) doğru döner
function hesapAyni(c) {
  const h = store.get('it_hesap');
  return !!(h && h.c && h.c === c);
}
// Hesap penceresi kapatılamaz mı: kurulum yoksa ya da paylaşımlı kurulumda kullanılabilir hesap yoksa
function hesapZorunlu() {
  return !hesapVar() && (!CFG || !!CFG.c);
}
// Hesabın giriş adını tahmin eder: profil varsa "Ad Soyad", yoksa kayıttaki tam ad
function hesapGirisAdi(h) {
  const p = h && h.profil;
  return p && p.adi && p.soyadi ? trBas(p.adi) + ' ' + trBas(p.soyadi) : (h && h.ad) || '';
}

// Hesap penceresini açar; hangi görünümün çizileceğine hesabın durumu karar verir
function hesapAc() {
  if (kapaliUyar('Hesap')) return;
  pencereKapat('ovMenu');
  if (!hesapVar())
    document.querySelectorAll('.ov.open').forEach(x => {
      if (x.id !== 'ovHesap' && x.id !== 'kur') pencereKapat(x);
    });
  const h = store.get('it_hesap'),
    ad = $('hsAd');
  if (h && h.c && hesapVar() && !store.get('it_oturum')) {
    hsModAyarla('giris');
    if (!ad.value || ad.value === h.ad) ad.value = hesapGirisAdi(h);
  }
  hsDurYaz('');
  hesapDurumGoster();
  hsCevrimdisiGoster();
  if (!pencereAcikMi('ovHesap')) hsBasaAl('ovHesap');
  pencereAc('ovHesap');
  if (ad.value && HS_MOD === 'giris' && !$('hsForm').hidden)
    setTimeout(() => {
      if (pencereAcikMi('ovHesap')) $('hsSifre').focus();
    }, 300);
}
// Penceredeki kaydırılan gövdeyi başa alır (sekme değişince ya da pencere yeniden açılınca)
function hsBasaAl(id) {
  const g = $(id) && $(id).querySelector('.p-govde');
  if (g) g.scrollTop = 0;
}
// Oturum düştü: ad yazılı giriş formu açılır ve nedeni gösterilir
function hesapYenidenGiris(ileti) {
  const h = store.get('it_hesap');
  if (!h || !h.c) return hesapAc();
  if (ileti && store.get('it_oturum')) {
    // oturum geçerli, yalnız bu işe yetkisi yok (540 hesapIstek 403): şifre sorulmaz, nedeni söylenir
    toast(ileti);
    hesapDurumKontrol(true);
    return;
  }
  CS.oturumSoruldu = 1;
  hsModAyarla('giris');
  $('hsAd').value = hesapGirisAdi(h);
  hesapAc();
  hsDurYaz(ileti || 'Oturumunuzun süresi doldu. Şifrenizi girip yeniden giriş yapın.', 'uyari');
}

// Hesap penceresinde duruma uygun görünümü gösterir: form, onay bekleniyor, ad uygun değil, reddedildi, oturum açık
function hesapDurumGoster() {
  const ov = $('ovHesap');
  if (!ov) return;
  const h = store.get('it_hesap'),
    hesapli = !!(h && h.c);
  let gor = 'form';
  if (KB && !CFG) gor = 'kb';
  else if (hesapli && h.kural === false) gor = 'kural';
  else if (hesapli && h.onay === 'bekliyor') gor = 'bekliyor';
  else if (!hesapli && HS_RED) gor = 'red';
  else if (hesapli && hesapVar() && store.get('it_oturum')) gor = 'oturum';
  const zorunlu = hesapZorunlu(),
    form = gor === 'form',
    bekle = !form && gor !== 'oturum';
  ov.toggleAttribute('data-kalici', zorunlu);
  sinifYaz(ov, 'kapakli', form); // üstte konvoy resmi (css/70)
  gizle($('hsKapat'), zorunlu);
  gizle($('hsSekKap'), !form);
  gizle($('hsForm'), !form);
  gizle($('hsNot'), !form);
  gizle($('hsDur'), !form);
  gizle($('hsGiris'), !form || HS_MOD !== 'giris');
  gizle($('hsKayit'), !form || HS_MOD !== 'kayit');
  gizle($('hsKodVar'), !form || !!CFG);
  gizle($('hsBekle'), !bekle);
  gizle($('hsOturum'), gor !== 'oturum');
  gizle($('hsDurumB'), gor !== 'bekliyor' && gor !== 'kb');
  gizle($('hsCikB'), form);
  yaz($('hsCikB'), { kb: 'Başvurudan vazgeç', red: 'Giriş ekranına dön' }[gor] || 'Çıkış yap');
  sinifYaz($('hsCikB'), 'tehlike', gor === 'oturum');
  yaz(
    $('hsBaslik'),
    form
      ? HS_MOD === 'kayit'
        ? 'Hesap oluştur'
        : 'Hesap girişi'
      : {
          kb: 'Onay bekleniyor',
          bekliyor: 'Onay bekleniyor',
          kural: 'Hesap adı uygun değil',
          red: HS_RED_SOZ[HS_RED_NE][0],
          oturum: 'Hesabım'
        }[gor]
  );
  if (gor === 'oturum') return hsOturumCiz(h);
  if (!bekle) return;
  const ton = { kural: 'uyari', red: 'tehlike' }[gor] || 'bilgi',
    ikon = { kural: 'uyari', red: 'hata' }[gor] || 'saat',
    p = (hesapli && h.profil) || null,
    birim = p ? esc((p.bl || '') + (p.tk ? ' / ' + p.tk : '') + (p.gorev ? ' · ' + p.gorev : '')) : '';
  $('hsBekleIk').className = 'vitrin-ik ' + ton;
  htmlYaz($('hsBekleIk'), ik(ikon));
  yaz($('hsBekleBaslik'), { kural: 'Hesap adı uygun değil', red: HS_RED_SOZ[HS_RED_NE][1] }[gor] || 'Onay bekleniyor');
  htmlYaz(
    $('hsBekleMetin'),
    gor === 'kural'
      ? 'Hesap adınız kurallara uymuyor: <b>' +
          esc(h.ad) +
          '</b><br>Uygulamayı yalnız gerçek rütbe, ad ve SOYAD ile kullanabilirsiniz. Profilinizi tamamlayın ya da çıkış yapıp gerçek adınızla yeni hesap açın. Örnek: <b>Tnk.Yzb. Ahmet YILMAZ</b>'
      : gor === 'red'
        ? '<b>' +
          esc(HS_RED) +
          '</b>' +
          HS_RED_SOZ[HS_RED_NE][2] +
          ' Bir yanlışlık olduğunu düşünüyorsanız birliğinizin komutanıyla görüşün.'
        : gor === 'kb'
          ? '<b>Başvurunuz alındı:</b> ' +
            esc(KB.ad) +
            '<br>Birliğinizin komutanı onaylayınca kurulum kendiliğinden yüklenir ve uygulama açılır. Uygulamayı kapatırsanız sonra ad soyadınız ve şifrenizle giriş yapın.'
          : '<b>Başvurunuz alındı:</b> ' +
            esc(adDuzelt(h.ad)) +
            (birim ? '<br>' + birim : '') +
            '<br>Birliğinizin komutanı ya da kurucu onayladığında uygulama kendiliğinden açılır. Uygulamayı kapatıp sonra yeniden açabilirsiniz.'
  );
  if (gor !== 'kb' && gor !== 'bekliyor') yaz($('hsBekleSon'), '');
  gizle($('hsBekle').querySelector('[data-is=profilTamamla]'), gor !== 'kural');
}
// Oturum açıkken hesap penceresinde kim olduğunu gösterir
function hsOturumCiz(h) {
  const ad = adDuzelt(h.ad),
    p = h.profil || {};
  htmlYaz(
    $('hsOturumKim'),
    '<span class="avatar' +
      (subayMi(h.ad) ? ' komuta' : '') +
      '" aria-hidden="true">' +
      esc(basHarf(ad)) +
      '</span><span class="satir-govde"><span class="satir-ad kes">' +
      esc(ad) +
      '</span><span class="satir-alt kes">' +
      esc([h.kurucu ? 'Kurucu hesap' : h.yetkili ? 'Onay yetkilisi' : 'Onaylı hesap', p.bl, p.gorev].filter(Boolean).join(' · ')) +
      '</span></span>'
  );
}
// Giriş / hesap oluştur sekmesini seçer; kayıt sekmesinde profil alanları ilk kez burada kurulur
function hsModAyarla(m) {
  HS_MOD = m === 'kayit' ? 'kayit' : 'giris';
  const kayit = HS_MOD === 'kayit';
  $('hsSek')
    .querySelectorAll('[data-k]')
    .forEach(b => {
      const on = b.dataset.k === HS_MOD;
      sinifYaz(b, 'on', on);
      b.setAttribute('aria-selected', String(on));
    });
  gizle($('hsKayitAlan'), !kayit);
  gizle($('hsGirisAlan'), kayit);
  gizle($('hsSifre2Alan'), !kayit);
  gizle($('hsSifreNot'), !kayit);
  $('hsSifre').autocomplete = kayit ? 'new-password' : 'current-password';
  hsBasaAl('ovHesap');
  hsHataTemizle('hs');
  hsDurYaz('');
  if (kayit) {
    if (profilFormuHazirla('hs')) profilAlanKur('hs', null);
    birlikYukle().then(B => {
      if (HS_MOD === 'kayit') birlikSecKur('hs', B, profilOku('hs'));
    });
  }
  hesapDurumGoster();
}
// Hesap formunun durum satırına yazar; ton verilirse (tehlike | uyari | olumlu) renklenir
function hsDurYaz(metin, ton) {
  hsDurumYaz($('hsDur'), metin, ton);
}
// Bir durum satırına metin yazar (başka dosyalar da doğrudan yazabildiği için önbelleksiz)
function hsDurumYaz(el, metin, ton) {
  if (!el) return;
  el.textContent = metin || '';
  el.className = 'hsp-durum' + (ton ? ' ton-yazi ' + ton : '');
  if (ton && metin && el.getClientRects().length) el.scrollIntoView({ block: 'nearest' }); // uyarı görünür alanda kalsın
}
// Bir form alanının altına hata yazar (boşsa siler) ve alanı hatalı işaretler; odak verilirse alana gidilir
function hsAlanHata(id, ileti, odak) {
  const el = typeof id === 'string' ? $(id) : id;
  if (!el) return;
  if (ileti) el.setAttribute('aria-invalid', 'true');
  else el.removeAttribute('aria-invalid');
  sinifYaz(el.closest('.girdi-kap'), 'hata', !!ileti);
  const alan = el.closest('.alan'),
    h = alan && alan.querySelector('.alan-hata');
  if (h) {
    yaz(h, ileti || '');
    gizle(h, !ileti);
  }
  if (ileti && odak) el.focus();
}
// Bir formdaki bütün alan hatalarını siler (önek: hs | pf | yon)
function hsHataTemizle(on) {
  const k = { hs: 'hsForm', pf: 'pfForm', yon: 'yonBirlikB' }[on];
  if (k && $(k))
    $(k)
      .querySelectorAll('[aria-invalid]')
      .forEach(el => hsAlanHata(el, ''));
}
// Düğmeyi bekleme durumuna alır ya da çıkarır: kilitli, dönen simgeli, aria-busy
function hsDugmeBekle(b, bekle) {
  if (!b) return;
  b.disabled = !!bekle;
  sinifYaz(b, 'yukleniyor', !!bekle);
  if (bekle) b.setAttribute('aria-busy', 'true');
  else b.removeAttribute('aria-busy');
}
// Giriş / başvuru sürerken formun düğmelerini kilitler
function hsKilit(k) {
  hsDugmeBekle($('hsGiris'), k);
  hsDugmeBekle($('hsKayit'), k);
  $('hsSek')
    .querySelectorAll('[data-k]')
    .forEach(b => (b.disabled = !!k));
}
// Şifre alanlarını görünür ya da gizli yapar
function hsSifreGoster(goster) {
  $('hsSifre').type = $('hsSifre2').type = goster ? 'text' : 'password';
  const b = $('hsGoster');
  b.setAttribute('aria-pressed', String(!!goster));
  b.setAttribute('aria-label', goster ? 'Şifreyi gizle' : 'Şifreyi göster');
  htmlYaz(b, ik(goster ? 'goz-kapali' : 'goz'));
}
// Şifre alanlarını boşaltır ve yeniden gizler
function hsSifreTemizle() {
  $('hsSifre').value = '';
  $('hsSifre2').value = '';
  hsSifreGoster(false);
}
// Çevrimdışı uyarısını hesap penceresinde gösterir ya da gizler
function hsCevrimdisiGoster() {
  gizle($('hsCevrimdisi'), navigator.onLine !== false);
}
// Yeni şifre kuralı: en az 8 karakter, yalnız rakam olmasın, çok bilinen ya da tek karakterin tekrarı olmasın
function hsSifreZayif(s) {
  if (s.length < 8) return 'Şifre en az 8 karakter olmalı.';
  if (/^\d+$/.test(s)) return 'Şifre yalnız rakamlardan oluşmasın; harf de ekleyin.';
  if (/^(.)\1+$/.test(s) || HS_YAYGIN.includes(s.toLocaleLowerCase('tr')))
    return 'Bu şifre çok kolay tahmin edilir; başka bir şifre seçin.';
  return '';
}
const HS_YAYGIN = [
  'password',
  'parola123',
  'sifre123',
  'şifre123',
  'qwerty123',
  'qwertyui',
  'asdf1234',
  'abcd1234',
  'abc12345',
  '12345678a',
  'a12345678',
  'hisar123',
  'hisar1234',
  'intikal1',
  'asker123',
  'asker1234',
  'tank1234'
];

// Şifreden dışa aktarılamayan PBKDF2 anahtar malzemesi üretir; şifrenin kendisi bellekte tutulmaz
function hsSifreMalzeme(sifre) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(sifre), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
}
// Ad ve şifreden (ya da anahtar malzemesinden) sunucuya gidecek doğrulama özetini ve gizli anahtarı saran AES anahtarını türetir
async function hesapTuret(ad, km) {
  if (typeof km === 'string') km = await hsSifreMalzeme(km);
  const k = (await pushKimlik()) || { kanal: VARS_KANAL, jeton: null };
  const base = k.kanal + '|' + ad.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr');
  const tz = t => new TextEncoder().encode(t + base);
  const dog = hex(
    await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: tz('hisar-auth|'), iterations: 150000 }, km, 256)
  );
  const sar = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: tz('hisar-wrap|'), iterations: 150000 },
    km,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  return { k, dog, sar };
}
// Kurulum kodu olmadan çalışan "kur" işlevine istek gönderir; ağ hatasında hata fırlatır
async function hesapKurIstek(govde) {
  const r = await snIste('kur', { govde: Object.assign({ kanal: VARS_KANAL }, govde), ms: 40000 });
  return r.json().catch(() => ({ hata: 'Sunucu yanıt vermedi; biraz sonra yeniden deneyin.' }));
}
/* Girişle gelen kurulum hesabın anahtarıyla sarılıdır (015 snKurulumAc); eski hesabın sarılı kopyası daha yazılmamışsa kısa kodla gelir.
   anahtar: şifreden türeyen, gizli anahtarı açan AES anahtarı (hesapTuret .sar) */
async function hesapKurulumAl(j, anahtar) {
  if (!j.sar) return kisaLinkYukle(j.kod);
  try {
    kurulumUygula(await snKurulumAc(j, anahtar), null, true);
    return true;
  } catch (_) {
    return false;
  }
}
// Sunucudan gelen kurulum yüklendi: kurulum penceresi kapanır, uygulama başlar
function hesapKurulumBasla() {
  pencereKapat('kur');
  try {
    basla();
  } catch (_) {}
}

// Giriş ya da kayıt başvurusu: alanları denetler, gönderir ve sonucu uygular (km: elde tutulan anahtar malzemesi)
async function hesapIslem(islem, yenidenAd, km) {
  if (HS_ISLEM) return;
  const kayit = islem === 'kayit',
    sifre = $('hsSifre').value;
  let ad = $('hsAd').value.trim().replace(/\s+/g, ' '),
    profil = null,
    girisAd = '';
  hsHataTemizle('hs');
  hsDurYaz('');
  if (kayit) {
    profilFormuHazirla('hs');
    profil = profilOku('hs');
    const H = profilHatalar(profil);
    if (H.length) return H.forEach(([a, m], i) => hsAlanHata('hs' + a, m, i === 0));
    girisAd = trBas(profil.adi) + ' ' + trBas(profil.soyadi);
    ad = gorAd(profil);
  } else {
    if (yenidenAd) ad = yenidenAd;
    if (!ad) return hsAlanHata('hsAd', 'Adınızı ve soyadınızı yazın.', true);
  }
  if (!km) {
    if (!sifre) return hsAlanHata('hsSifre', 'Şifrenizi yazın.', true);
    if (kayit) {
      const z = hsSifreZayif(sifre);
      if (z) return hsAlanHata('hsSifre', z, true);
      if (sifre !== $('hsSifre2').value) return hsAlanHata('hsSifre2', 'Şifreler aynı değil; tekrar yazın.', true);
    }
  }
  if (navigator.onLine === false) return hsDurYaz('Gönderilemedi: internet bağlantısı yok.', 'tehlike');
  HS_ISLEM = true;
  hsKilit(true);
  hsDurYaz(kayit ? 'Başvurunuz gönderiliyor…' : 'Giriş yapılıyor…');
  let sonra = null;
  try {
    sonra = await hesapGonder(islem, ad, girisAd, profil, yenidenAd, km || (await hsSifreMalzeme(sifre)));
  } catch (e) {
    hsDurYaz('Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.', 'tehlike');
  } finally {
    HS_ISLEM = false;
    hsKilit(false);
  }
  if (typeof sonra === 'function') sonra();
}
// Giriş / başvurunun ağ kısmı; ardından yapılacak bir iş (yeniden deneme) varsa onu döndürür
async function hesapGonder(islem, ad, girisAd, profil, yenidenAd, km) {
  const kayit = islem === 'kayit';
  // ad rütbesiyle yazıldı ("Uzm.Çvş. Murat DEMİR", uygulamanın gösterdiği gibi) ama hesap rütbesiz adla açılmış: rütbesi atılıp yeniden denenir
  const rutbesiz = j => {
    const y = ad.replace(/^(?:[A-Za-zÇĞİÖŞÜçğıöşü]+\.\s*)+/, '').trim();
    return !kayit && !yenidenAd && y && y !== ad && /hesap bulunamadı/i.test((j && j.hata) || '') ? y : '';
  };
  const { k, dog, sar } = await hesapTuret(girisAd || ad, km);
  const govde = { islem, kanal: k.kanal, jeton: k.jeton, ad, dogrula: dog };
  if (profil) {
    govde.profil = profil;
    govde.giris = girisAd;
  }
  let yeniAn = null;
  if (kayit) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
    const priv = await crypto.subtle.exportKey('jwk', kp.privateKey),
      pb = await crypto.subtle.exportKey('jwk', kp.publicKey);
    const pub = { kty: 'EC', crv: 'P-256', x: pb.x, y: pb.y },
      iv = crypto.getRandomValues(new Uint8Array(12)),
      ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sar, new TextEncoder().encode(JSON.stringify(priv)));
    const a = new Uint8Array(12 + ct.byteLength);
    a.set(iv);
    a.set(new Uint8Array(ct), 12);
    govde.pub = pub;
    govde.gizli = b64(a);
    yeniAn = { priv, pub };
  }
  if (!CFG) {
    // kurulum kodu yok: başvuru / giriş "kur" işleviyle yapılır, onaylanınca kurulum sunucudan gelir
    const j2 = await hesapKurIstek({
      islem,
      ad,
      dogrula: dog,
      profil: govde.profil,
      giris: govde.giris,
      pub: govde.pub,
      gizli: govde.gizli
    });
    // hesap rütbeyle açılmış ("Tnk.Tğm.Ad Soyad"), yalnız "Ad Soyad" yazıldı: sunucu kayıttaki adı verir, aynı şifreyle onunla
    // yeniden denenir (anahtar kayıttaki addan türer; "hesap" işlevindeki gibi, v243)
    if (j2.yeniden && islem === 'giris' && j2.yeniden !== yenidenAd) return () => hesapIslem('giris', String(j2.yeniden), km);
    if (rutbesiz(j2)) return () => hesapIslem('giris', rutbesiz(j2), km);
    if (j2.bekliyor) {
      KB = { ad: girisAd || ad, dog, km, t0: Date.now() };
      hsSifreTemizle();
      hsDurYaz('');
      hesapDurumGoster();
      hsKurPlanla();
      return;
    }
    if (!j2.kod && !j2.sar) return hsGirisHatasi(j2.hata || 'İşlem yapılamadı.');
    hsDurYaz('Kurulum yükleniyor…');
    if (!(await hesapKurulumAl(j2, sar))) return hsDurYaz('Kurulum yüklenemedi. İnternetinizi kontrol edip yeniden deneyin.', 'tehlike');
    hesapKurulumBasla();
    KB = null;
    return () => {
      hsModAyarla('giris');
      $('hsAd').value = girisAd || ad;
      hesapIslem('giris', null, km);
    };
  }
  const r = await snIste('hesap', { govde, ms: 40000 }),
    j = (await r.json().catch(() => 0)) || {};
  if (r.status === 403 && j.hata === 'Yetkisiz') return yabanciKurulum;
  if (j && j.yeniden && islem === 'giris' && j.yeniden !== yenidenAd) return () => hesapIslem('giris', j.yeniden, km);
  if (rutbesiz(j)) return () => hesapIslem('giris', rutbesiz(j), km);
  if (!r.ok || !j || !j.c)
    return hsGirisHatasi((j && j.hata) || (r.status >= 500 ? 'Sunucu yanıt vermedi; biraz sonra yeniden deneyin.' : 'İşlem yapılamadı.'));
  if (islem === 'giris' && j.gizli && j.pub) {
    try {
      const a = ub64(j.gizli);
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, sar, a.slice(12));
      yeniAn = { priv: JSON.parse(new TextDecoder().decode(pt)), pub: j.pub };
    } catch (_) {
      return hsGirisHatasi('Hesabın şifreli anahtarı açılamadı; yeniden deneyin.');
    }
  }
  // oturumu düşmüş telefonda başka biri giriyor: öncekinin okundu bilgisi, taslağı, paylaşımı yeni hesaba geçmez (v259)
  const h0 = store.get('it_hesap');
  if (h0 && h0.c && h0.c !== j.c) {
    await paylasimBitir(true, 'Önceki hesabın paylaşımı kapatılıyor…');
    hesapYerelSil();
  }
  if (yeniAn) store.set('it_ecdh', yeniAn);
  AK.k = null;
  for (const x in OZ) delete OZ[x];
  const hesap = {
    ad: j.ad || ad,
    c: j.c,
    kurucu: !!j.kurucu,
    yetkili: !!j.yetkili,
    onay: j.onay || 'onayli',
    kural: j.kural !== false,
    profil: j.profil || profil || null
  };
  store.set('it_hesap', hesap);
  if (j.oturum) store.set('it_oturum', j.oturum);
  HS_RED = '';
  HS_YOK = null;
  KB = null;
  hsSifreTemizle();
  hsDurYaz('');
  yetkiUygula();
  hesapMenuGuncelle();
  hesapDenetimPlanla(300);
  if (!hesapVar()) return hesapDurumGoster();
  pencereKapat('ovHesap');
  toast((kayit ? 'Hesap oluşturuldu. ' : '') + 'Hoş geldiniz, ' + adDuzelt(hesap.ad));
  hesapAcildi();
}
/* Sunucu yalnız birliğin kurulumuna bakar; telefonda başka bir kurulum (eski bir link) kalmış, hesap onunla tanınmaz. Silinince giriş
   ekranı kurulumsuz açılır, birliğin kurulumu hesapla gelir */
async function yabanciKurulum() {
  hsDurYaz('Bu telefondaki kurulum birliğinizin değil.', 'tehlike');
  if (
    await onay(
      'Kurulum yenilensin mi?',
      'Bu telefondaki kurulum, güzergahı ve notlarıyla silinir. Hesabınızla girince birliğinizinki gelir.',
      {
        evet: 'Yenile',
        tehlike: true
      }
    )
  )
    telefonTemizle({ ne: 'kurulum' });
}
// Sunucunun giriş / başvuru hatasını gösterir; ilgili alanı işaretler
function hsGirisHatasi(ileti) {
  hsDurYaz(ileti, 'tehlike');
  const s = $('hsSifre');
  if (/şifre/i.test(ileti) && s.value) {
    s.setAttribute('aria-invalid', 'true');
    sinifYaz(s.closest('.girdi-kap'), 'hata', true);
    s.focus();
    s.select();
  } else if (/hesap bulunamadı|ad soyad/i.test(ileti) && HS_MOD === 'giris') $('hsAd').setAttribute('aria-invalid', 'true');
}
// Hesap kullanılabilir olunca (giriş ya da onay) mesaj, izleyen kaydı ve takip işlerini başlatır
function hesapAcildi() {
  try {
    MS.L = [];
    msjSerit();
    // mesajlar, hesabın sunucudaki okundu bilgisi alındıktan sonra okunur: okunmuş emir yeniden "yeni" görünmesin (190 msjOkuIc)
    MS.girisP = Promise.race([izleyenBildir(), new Promise(r => setTimeout(r, 6000))]).catch(() => {});
    msjOku();
    if (pencereAcikMi('ovMsj')) kisiYenile();
    kbMenuYaz(); // konum bildiriminin kişisi hesabındır (486)
    bildirimSaglik(true); // bildirimler hemen yeni hesaba
  } catch (_) {}
  try {
    if (store.get('it_izle') && !CS.izle && watchId == null) izlemeSurdur(); // 560
    aracSurdur();
  } catch (_) {}
  izleyenPlanla(60000);
  basvuruPlanla(4000);
  setTimeout(profilEksikKontrol, 800);
  setTimeout(aracDavetSor, 1500); // 480
}

// Kurulumsuz başvurunun denetim aralığı: ilk 2 dk 15 sn, 10 dakikaya dek 1 dk, sonra 5 dk
function hsKurAralik() {
  const g = KB ? Date.now() - KB.t0 : 0;
  return g < 2 * 60000 ? 15000 : g < 10 * 60000 ? 60000 : 5 * 60000;
}
// Kurulumsuz başvurunun sonraki denetimini planlar
function hsKurPlanla() {
  clearTimeout(KB_Z);
  if (KB && !CFG) KB_Z = setTimeout(() => hsKurYokla(false), hsKurAralik());
}
// Kurulumsuz başvurunun onaylanıp onaylanmadığını sorar; onaylandıysa kurulumu yükleyip girişi tamamlar
async function hsKurYokla(elle) {
  clearTimeout(KB_Z);
  const kb = KB;
  if (!kb || CFG) return;
  if (document.hidden && !elle) return; // görünür olunca yeniden denenir
  const b = $('hsDurumB');
  if (elle) hsDugmeBekle(b, true);
  let j = null;
  try {
    j = await hesapKurIstek({ islem: 'giris', ad: kb.ad, dogrula: kb.dog });
  } catch (_) {}
  if (elle) hsDugmeBekle(b, false);
  if (KB !== kb) return; // bu arada vazgeçildi
  const saat = hm(Date.now());
  if (!j) yaz($('hsBekleSon'), 'Bağlantı kurulamadı (' + saat + '); kendiliğinden yeniden denenecek.');
  else if (j.kod || j.sar) {
    yaz($('hsBekleSon'), 'Başvurunuz onaylandı; kurulum yükleniyor…');
    if (await hesapKurulumAl(j, j.sar && (await hesapTuret(kb.ad, kb.km)).sar)) {
      KB = null;
      hesapKurulumBasla();
      hsModAyarla('giris');
      $('hsAd').value = kb.ad;
      return hesapIslem('giris', null, kb.km);
    }
    yaz($('hsBekleSon'), 'Kurulum yüklenemedi (' + saat + '); kendiliğinden yeniden denenecek.');
  } else if (j.bekliyor) {
    const s = j.sarYok ? 'onaylandı, kurulum bir komutanın telefonundan gelecek' : 'henüz onaylanmadı';
    yaz($('hsBekleSon'), 'Son denetim ' + saat + ' · ' + s + '. Durum kendiliğinden yenilenir.');
    if (elle) toast('Başvurunuz ' + s);
  } else if (/reddedil/i.test(j.hata || '')) {
    KB = null;
    HS_RED = kb.ad;
    HS_RED_NE = 'red';
    return hesapDurumGoster();
  } else yaz($('hsBekleSon'), (j.hata || 'Durum alınamadı') + ' (' + saat + ')');
  hsKurPlanla();
}

/* Bu telefondaki konum paylaşımını bitirir: intikal, konvoydaki araç, canlı konum (v259). Paylaşım hesabındır: hesap silinince intikal adsız
   yayına devam ediyor, zorunlu giriş penceresi "Durdur"u örttüğü için durdurulamıyordu. Son satırlar ("ayrıldı", son yayın, "bitti" iletisi)
   hesabın adı ve koduyla yazılmaya başlar. bekle: onlar ve yazılmış mesajlar gidene dek beklenir (en çok 5 sn; çekim yoksa beklenmez) */
async function paylasimBitir(bekle, yazi) {
  let is = null;
  try {
    if (AR.w != null) {
      konumBirak(AR.w);
      AR.w = null;
      store.set('it_aracAktif', 0);
      is = aracGonder(true);
    }
    if (CK.w != null) canliDurdur();
    if (watchId != null) startStop();
    kbBak();
  } catch (_) {}
  const kalan = () => (MS.bekleyen || []).some(m => !m.hata);
  if (!bekle || navigator.onLine === false || !(is || KNB.p || kalan())) return;
  toast(yazi || 'Çıkış yapılıyor…');
  const son = Date.now() + 5000;
  await Promise.race([
    (async () => {
      await Promise.all([is, KNB.p]);
      while (kalan() && Date.now() < son) {
        await kuyrukIsle();
        if (kalan()) await new Promise(r => setTimeout(r, 500));
      }
    })().catch(() => {}),
    new Promise(r => setTimeout(r, 5000))
  ]);
  KNB.p = null;
}
/* Hesaptan çıkar: onay alır, süren paylaşımı bitirir, telefondaki bütün bilgileri siler (564); uygulama giriş ekranıyla açılır. v271'e dek yalnız
   hesap kayıtları siliniyordu: güzergah, mesajlar, notlar ve grubun anahtarı çıkış yapılmış telefonda duruyordu */
async function hesapCikis() {
  if (ornekteyse()) return;
  const h = store.get('it_hesap');
  if (!h || !h.c) return hesapAc();
  const suren =
    watchId != null
      ? 'Süren intikalin takibi durur. '
      : AR.w != null
        ? 'Konvoya konum gönderimi durur. '
        : CK.w != null
          ? 'Canlı konum paylaşımı durur. '
          : '';
  const evet = await onay(
    'Hesaptan çıkılsın mı?',
    suren +
      adDuzelt(h.ad) +
      ' hesabından çıkılacak. Güzergah, mesajlar, bilgi notları ve geçmiş intikaller bu telefondan silinir. Yeniden girmek için ad soyadınız ve şifreniz gerekir.',
    { evet: 'Çıkış yap', tehlike: true }
  );
  if (evet && hesapAyni(h.c)) await telefonBirak('Çıkış yapılıyor…');
}
// Yereldeki hesap, oturum ve anahtar kayıtlarını ve bellekteki sohbet anahtarlarını siler
function hesapYerelSil() {
  paylasimBitir(); // durdurma eşzamanlıdır: hesabın adı ve kodu silinmeden biter
  formBirak(true); // yarım form taslakları bu hesabındır (650)
  Object.assign(KNB, { soruldu: false, tur: null, bekleyen: '', kon: 0, sonLL: null, sonT: 0, p: null });
  if (YT.acik) ytKapat(); // yol tarifi ve kaydedilmemiş güzergah değişikliği sonraki hesaba geçmez (510, 140)
  if (DZ.kirli) dzTaslakAt();
  [
    'it_og',
    'it_taslak',
    'it_msjGiz',
    'it_gorev',
    'it_gorevOnceki',
    'it_kbPay',
    'it_aracDonus',
    'it_yt',
    'it_ytSon',
    'it_dzTaslak',
    'it_onc'
  ].forEach(k => store.del(k));
  GK.onc = []; // önceki yürütenlerin adı ve yeri (632)
  store.set('it_hesap', null);
  store.set('it_ecdh', null);
  store.set('it_oturum', null);
  AK.k = null;
  for (const x in OZ) delete OZ[x];
  HS_YOK = null;
  HS_BEKLEYEN = 0;
  HS_LISTE = [];
  CS.sonBasvuru = 0;
  try {
    MS.L = [];
    store.set('it_msjGor', null);
    /* telefondaki mesaj geçmişi de bu hesabındır: kalırsa sonra giren kişi kendisine yazılmış eski özel mesajları hiç göremiyordu
       (sunucudan yalnız o geçmişin bittiği yere dek okunuyor) */
    MS.eskiBitti = false;
    MS.adBakildi = 0;
    MS.sunucuL = [];
    store.del('it_msjSayfa');
    MS.temizP = pushKimlik()
      .then(k => k && depoTemizle(k.kanal + MSJ_EK))
      .catch(() => {});
    msjSerit();
  } catch (_) {}
  yetkiUygula();
  hesapMenuGuncelle();
  kbMenuYaz();
}
// Menüdeki hesap öğelerinin durumunu yazar: eksik profil uyarısı ve karar bekleyen başvuru sayısı
function hesapMenuGuncelle() {
  const h = store.get('it_hesap');
  menuDurum('bProfil', h && h.c && hesapVar() && !h.profil ? 'Eksik' : null, 'uyari');
  rozetYaz('bIzl', h && h.c && (h.kurucu || h.yetkili) ? HS_BEKLEYEN : 0);
  try {
    menuHesapYaz(); // üst çubuktaki hesap harfi (560): giriş ve çıkışta hemen değişsin
  } catch (_) {}
}
// Mesaj ekranında göndereni "Ad (cihaz · KOD)" biçiminde yazar
const kimYaz = k =>
  k && k.ad ? k.ad + ' (' + (k.cz || 'cihaz') + ' · ' + String(k.c || '').toUpperCase() + ')' : 'Adı bilinmiyor (eski sürüm)';

// Bu telefonun izleyen kaydını (w-satırı) yazar; okundu işaretleri sunucudaki kayıtla en yenisi alınarak birleştirilir.
// Yazım sürerken gelen çağrı yutulmaz: süren yazım bitince en güncel profille bir kez daha yazılır.
async function izleyenBildir() {
  const h = store.get('it_hesap');
  if (!(CFG && CFG.c) || !h || !h.c) return;
  if (izleyenBildir.surer) return void (izleyenBildir.tekrar = 1);
  izleyenBildir.surer = 1;
  izleyenBildir.tekrar = 0;
  try {
    const k = kimBilgi();
    let pub = null;
    try {
      pub = (await anahtarCifti()).pub;
    } catch (_) {}
    /* sunucudaki okundu bilgisi her yazmadan önce okunur ve birleştirilir: yeniden girişte ya da hesap ikinci telefonda açılınca boş harita onun
       üstüne yazılıyor, komutan "Okundu"yu yeniden "Ulaştı" görüyordu (v259). Okunamadıysa yazılmaz, bir dakika sonra yeniden denenir */
    const eski = await satirOkuT('w' + k.c);
    if (!eski || !hesapAyni(h.c)) return; // okunamadı ya da bu arada çıkış yapıldı
    if (eski.o && eski.o.t && eski.o.t === izleyenBildir.t && Math.abs(Date.now() - eski.o.t) < 5 * 60000) saatFarkYaz(eski.t, eski.o.t);
    const og0 = ogBenim(),
      og = hsOgBirlestir(og0, eski.o && eski.o.og);
    if (JSON.stringify(og) !== JSON.stringify(hsOgBirlestir(og0))) store.set('it_og', og);
    const pf = (store.get('it_hesap') || {}).profil || {},
      t = Date.now();
    const oldu = await satirYaz('w' + k.c, {
      ad: k.ad || '',
      c: k.c,
      cz: k.cz,
      rol: CS.izle ? 'k' : 'v',
      pub,
      t,
      bl: pf.bl || undefined,
      tk: pf.tk || undefined,
      gr: pf.gorev || undefined,
      og
    });
    if (oldu) izleyenBildir.t = t;
    if (oldu && !(Date.now() - CS.saatFarkT < 5 * 60000)) {
      // oturumun (ya da uzun aranın) ilk yazması: telefonun saati hemen ölçülür
      const y = await satirOkuT('w' + k.c);
      if (y && y.o && y.o.t === t) saatFarkYaz(y.t, t);
    }
  } finally {
    izleyenBildir.surer = 0;
    if (izleyenBildir.tekrar) izleyenBildir(); // bekleyen çağrı en güncel veriyle yazılır
  }
}
// İki okundu haritasını konuşma başına en büyük zamanla birleştirir (en yeni 30 konuşma kalır)
function hsOgBirlestir(a, b) {
  const o = new Map();
  for (const x of [a, b])
    if (x && typeof x === 'object')
      for (const k of Object.keys(x)) {
        const t = +x[k] || 0;
        if (/^[0-9a-z]{0,12}$/.test(k) && t > (o.get(k) || 0)) o.set(k, t);
      }
  const y = {};
  [...o]
    .sort((p, q) => q[1] - p[1])
    .slice(0, 30)
    .forEach(([k, t]) => (y[k] = t));
  return y;
}
// İzleyen kaydı: ilki ms sonra, sonra dakikada bir (telefon elde değilken 2 dakikada bir; "çevrimiçi" sınırı 3 dakika) öbür
// okumalarla birlikte yenilenir; uygulama arka plandayken yazılmaz
function izleyenPlanla(ms) {
  clearTimeout(HS_IZ);
  HS_IZ = setTimeout(() => {
    if (CFG && CFG.c && !document.hidden) izleyenBildir();
  }, ms);
}
agIsi(agAra(60000, 120000), () => CFG && CFG.c && izleyenBildir());
// Gerçek adlı izleyen hesaplar
async function izleyenler() {
  return (await izleyenlerHam()).filter(o => gercekAd(o.ad));
}
// Kuruluma bağlı bütün izleyen kayıtlarını (w-satırları) okur, en son görüleni başa alır; hata olursa boş liste ve izleyenlerHam.hata
async function izleyenlerHam() {
  izleyenlerHam.hata = false;
  try {
    const k = await pushKimlik();
    if (!k) return [];
    const r = await snIste('konum?select=veri,t&kanal=like.' + k.kanal + MSJ_EK + 'w*');
    const L_ = await r.json();
    if (!Array.isArray(L_)) throw 0;
    const out = [];
    for (const x of L_) {
      try {
        const o = await coz(x.veri);
        if (o && typeof o.c === 'string' && /^[0-9a-z]{6,10}$/.test(o.c)) out.push(Object.assign(o, { st: new Date(x.t).getTime() }));
      } catch (_) {}
    }
    return out.sort((a, b) => b.st - a.st);
  } catch (e) {
    izleyenlerHam.hata = true;
    return [];
  }
}
