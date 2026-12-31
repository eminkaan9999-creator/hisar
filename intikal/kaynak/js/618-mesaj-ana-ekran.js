// ===== Mesajlaşma · ana ekran: mesaj şeridi (#msjSerit), komutan kartı (#kmt), yeni mesaj şeridi (#msjOnizle)
// (#msjOnizle), yeni mesaj uyarısı, komutan mesajı kutusu (#msjKutu) =====

// ---- mesaj şeridi: okunmamış mesaj varsa ya da son 24 saatte mesaj geldiyse son üç konuşma ----
// Şeridi ve okunmamış rozetlerini günceller
function msjSerit() {
  const el = $('msjSerit');
  if (!el) return;
  const benC = kimBilgi().c,
    gor = new Set(msjGorulen() || []),
    L_ = (MS.L || []).filter(m => !m.bekliyor),
    n = L_.filter(m => msjOkunmamis(m, gor, benC)).length,
    son = L_[L_.length - 1];
  msjRozet(n);
  const goster = !!(CFG && CFG.c) && !!son && (n > 0 || Date.now() - son.t < 24 * 3600e3);
  gizle(el, !goster);
  if (!goster) return;
  const S = new Map();
  for (let i = L_.length - 1; i >= 0 && S.size < 3; i--) {
    const th = msjTh(L_[i], benC);
    if (th != null && !S.has(th)) S.set(th, L_[i]);
  }
  htmlYaz(
    $('msjSon'),
    [...S]
      .map(([th, m]) => {
        const ben = msjBenim(m, benC);
        return (
          '<button type="button" class="msj-serit-s' +
          (msjOkunmamis(m, gor, benC) ? ' msj-yeni' : '') +
          '" data-th="' +
          esc(th) +
          '"><span class="sayi">' +
          listeZamani(m.t) +
          '</span>' +
          (th ? ik('kilit', 'ik-16') : '') +
          '<b class="kes">' +
          esc(th ? kisiBilgi(th).ad : msjKimAd(m, benC)) +
          '</b><span class="kes esnek">' +
          esc((th && ben ? 'Siz: ' : '') + onizleMetni(m).slice(0, 100)) +
          '</span></button>'
        );
      })
      .join('')
  );
}
$('msjSerit').addEventListener('click', e => {
  if (e.target.closest('#msjYazHizli')) return;
  const s = e.target.closest('[data-th]');
  msjAc(s ? s.dataset.th : undefined);
});
$('msjYazHizli').addEventListener('click', () => komutanMesaj());

// ---- komutan kartı: konvoya mesaj düğmesi ve son mesaja gelen yanıtlar ----
// Komutan ekranındaki mesaj satırını yazar (son konvoy mesajınız ve sonrasında gelen yanıtlar)
function kmtCevapYaz() {
  const k = document.querySelector('#kmt .kmtMsj');
  if (!k) return;
  const goster = !!(CS.izle && CFG && CFG.c);
  gizle(k, !goster);
  if (!goster) return;
  const benC = kimBilgi().c,
    L_ = (MS.L || []).filter(m => !m.bekliyor && msjTh(m, benC) === '');
  let i = L_.length - 1;
  while (i >= 0 && !msjBenim(L_[i], benC)) i--;
  let t = '';
  if (i >= 0) {
    // yanıt: bu mesaja yazılmış olan (alıntılı); başka konuda yazılan mesaj "yanıt" sayılmaz
    const S = L_.slice(i + 1),
      Y = S.filter(m => m.yt && m.yt.id === L_[i].id),
      y = (Y.length ? Y : S).slice(-1)[0];
    t = y
      ? (Y.length ? 'Son mesajınıza ' + Y.length + ' yanıt · ' : 'Son mesajınızdan sonra ' + S.length + ' mesaj · ') +
        msjKimAd(y, benC) +
        ': ' +
        onizleMetni(y).slice(0, 80)
      : 'Son mesajınız ' + listeZamani(L_[i].t) + ' · yanıt bekleniyor';
  }
  yaz($('kmtCevap'), t);
}
// Komutanın konvoya mesaj yazması: konvoy konuşması açılır, yazma alanına odaklanılır
function komutanMesaj() {
  msjAc('');
  const g = $('msjGir');
  if (g && !g.closest('[hidden]')) g.focus();
}
$('bMesaj').addEventListener('click', () => komutanMesaj());
/* Bildirime dokunuldu (sw.js notificationclick): ilgili ekran açılır; yeni ileti tek konuşmadaysa doğrudan o konuşma. Kapalı
   uygulama "#bildirim=…" adresiyle açılır, adres hemen temizlenir (730). */
async function bildirimdenAc(konu) {
  if (!(CFG && CFG.c) || !hesapVar()) return;
  if (konu === 'hesap') return izlAc();
  if (konu === 'form') return formListeAc();
  if (konu !== 'mesaj') return;
  await msjAc();
  if (!pencereAcikMi('ovMsj') || MS.th != null) return;
  const Y = sohbetler().filter(s => s.okunmamis);
  if (Y.length === 1) konusmaAc(Y[0].th);
}

// ---- yeni mesaj önizlemesi: Mesajlar kapalıyken gelen mesaj, üst parçanın altında kısa süre görünen şerittir ----
// Şeridi gösterir (dokununca konuşma açılır; 8 sn sonra ya da bir pencere açılınca kapanır)
function msjOnizleGoster(m) {
  const o = $('msjOnizle');
  if (!o || PENCERE.yigin.length) return;
  const benC = kimBilgi().c,
    th = msjTh(m, benC),
    kom = !gonderenSuphe(m) && gonderenKomutan(m),
    ad_ = th ? kisiBilgi(th).ad : msjKimAd(m, benC),
    oz = onizleMetni(m);
  htmlYaz(
    o,
    '<button type="button" class="msj-onizle-ac" data-th="' +
      esc(th || '') +
      '" data-id="' +
      esc(m.id) +
      '"><span class="avatar kucuk' +
      (kom ? ' komuta' : '') +
      '">' +
      (th ? esc(basHarf(ad_)) : ik('mesaj')) +
      '</span><span class="satir-govde"><span class="satir-ad kes">' +
      (th ? ik('kilit', 'ik-16') + ' ' : '') +
      esc((kom ? 'Komutan · ' : '') + ad_) +
      '</span><span class="satir-alt kes-2">' +
      esc(oz.length > 140 ? oz.slice(0, 140) + '…' : oz) +
      '</span></span></button><button type="button" class="dugme-ik" data-is="kapat" aria-label="Önizlemeyi kapat">' +
      ik('kapat') +
      '</button>'
  );
  gizle(o, false);
  clearTimeout(MS.onizZ);
  MS.onizZ = setTimeout(() => gizle(o, true), 8000);
}
document.addEventListener('pencere:acildi', () => gizle($('msjOnizle'), true));
$('msjOnizle').addEventListener('click', e => {
  const o = $('msjOnizle');
  gizle(o, true);
  clearTimeout(MS.onizZ);
  if (e.target.closest('[data-is="kapat"]')) return;
  const b = e.target.closest('[data-th]');
  if (!b) return;
  // konum iletisi: önizlemeye dokununca yer haritada açılır (görüldü sayılır); öbürlerinde konuşma açılır
  const m = konumMesajiMi(onizleHam(b.dataset.id)) && MS.L.find(x => x.id === b.dataset.id);
  if (m) {
    msjGorEkle([m.id]);
    msjEkranGuncelle();
    konumMesajGoster(m);
  } else msjAc(b.dataset.th);
});
// Önizlemesi gösterilen mesajın düz metni (konum iletisi mi diye bakmak için)
function onizleHam(id) {
  const m = id && MS.L.find(x => x.id === id);
  return (m && m.txt) || '';
}

// ---- yeni mesaj uyarısı (Mesajlar kapalıyken; okuma, 190) ----
// Uzun mesajın tamamı sesli okunmaz; ilk kısmı okunur, devamı ekrandadır
function msjSesKisa(t) {
  t = String(t || '');
  if (t.length <= 220) return t;
  const c = t.slice(0, 220),
    i = Math.max(c.lastIndexOf('. '), c.lastIndexOf(' '));
  return c.slice(0, i > 120 ? i : 220) + '. Devamı ekranda.';
}
// Yeni mesaj: araçta komutan mesajıysa kutu, değilse önizleme; titreşim ve sesli okuma
function msjAcil(m) {
  CS.msjGoster = m.id;
  CS.msjKaynak = /^L/.test(m.id) ? 'eski' : 'yeni';
  if (kutuUygun(m)) kutuGoster(m);
  else msjOnizleGoster(m);
  try {
    titret([300, 100, 300]);
  } catch (_) {}
  if (m.kf && /HAREKET İZNİ VERİLDİ|GÖREV BAŞVURUSUNDA DÜZELTME/.test(m.txt || '')) return;
  if (myMi(m.txt)) return myGeldi(m); // konvoyun mola yeri (455): yeri ve uzaklığı okunur
  const ad_ = adDuzelt(m.kim && m.kim.ad),
    kom = !gonderenSuphe(m) && gonderenKomutan(m);
  soyle(
    (kom ? 'Komutan mesajı' : 'Mesaj') +
      (ad_ ? ', ' + ad_ : '') +
      '. ' +
      (m.txt
        ? msjSesKisa(konumMesajLL(m.txt) ? konumMesajKisa(m.txt).replace(/^📍 /, '') : m.txt)
        : m.ses
          ? 'Sesli mesaj gönderdi.'
          : m.foto
            ? 'Fotoğraf gönderdi.'
            : ''),
    'msj' + m.id,
    720
  );
}

// ---- komutan mesajı kutusu: araçtaki telefona gelen komutan mesajı; "Tamam" komutana "Anlaşıldı" yanıtı gönderir ----
/* Kutu açılsın mı: araç kipinde, doğrulanmış komutandan, yarım saatten yeni (gece konaklanırken gelen sabah da: 170 msjTaze) ve Mesajlar kapalıyken. Konvoya giden bilgi notu
   ("Komutanım Müsaadenizle; … OLAY", 365) üst makama yazılmış rapordur, emir değil: "Anlaşıldı" kutusu açılmaz, önizlemede görünür */
function kutuUygun(m) {
  return (
    !!m &&
    !m.bekliyor &&
    !m.kf &&
    !bilgiNotuMu(m.txt) &&
    !myMi(m.txt) && // mola yeri haritada ve bantta durur, onay istemez
    !(m.yt && m.txt === 'Anlaşıldı') && // kutunun kendi yanıtı emir değildir: yeniden kutu açmaz
    !msjBenim(m, kimBilgi().c) &&
    !gonderenSuphe(m) &&
    gonderenKomutan(m) &&
    (watchId != null || !!aracRol()) &&
    msjTaze(m, 30 * 60000) &&
    !pencereAcikMi('ovMsj')
  );
}
// Komutan mesajı kutusunu gösterir
function kutuGoster(m) {
  const benC = kimBilgi().c,
    th = msjTh(m, benC);
  MS.kutuM = m;
  yaz($('msjSaat'), th ? 'Size özel komutan mesajı' : 'Komutan mesajı');
  yaz(
    $('msjKutuAlt'),
    (gunFarki(m.t, Date.now()) ? listeZamani(m.t) + ' saat ' : 'Saat ') + hm(m.t) + (th ? ' · yalnız size' : ' · konvoya')
  );
  yaz($('msjKim'), msjKimAd(m, benC));
  // yeri belli mesajda ("SAĞLIK DESTEĞİ GEREKLİ … · konum 39.70500, 34.46640") koordinat yazmaz, yeri haritada açan düğme çıkar
  const yer = !!konumMesajLL(m.txt);
  yaz(
    $('msjTxt'),
    yer ? konumMesajKisa(m.txt) : m.txt || (m.ses ? 'Sesli mesaj (' + sesSure(m.sn) + ')' : m.foto ? 'Fotoğraf gönderdi' : '')
  );
  yaz($('msjYanitB'), m.txt ? 'Yanıt yaz' : 'Mesajı aç');
  gizle($('msjYerB'), !yer);
  gizle($('msjOnizle'), true);
  pencereAc('msjKutu');
  try {
    titret([300, 100, 300, 100, 300]);
  } catch (_) {}
}
// Eski sürüm komutanına cevap ("a" satırı; eski sürümler komutan ekranında bunu gösterir)
async function mesajCevap(cvp, m) {
  const id = Number(String(m.id).slice(1));
  store.set('it_msjOk', id);
  if (!(await satirYaz('a', { id, cvp, t: Date.now() }))) toast('Cevap gönderilemedi, bağlantıyı kontrol edin');
}
$('msjTamam').addEventListener('click', async () => {
  const m = MS.kutuM;
  pencereKapat('msjKutu');
  MS.kutuM = null;
  if (!m) return;
  msjGorEkle([m.id]);
  msjEkranGuncelle();
  const th = msjTh(m, kimBilgi().c) || '';
  if (/^L/.test(m.id)) mesajCevap('Anlaşıldı', m);
  const yt = MSJ_ID.test(m.id) ? { id: m.id, ad: (m.kim && m.kim.ad) || '' } : null;
  if (yt && !th) yt.oz = onizleMetni(m).slice(0, 90);
  const id = await msjKuyruga({ tur: 'metin', txt: 'Anlaşıldı', kime: th, yt });
  if (id) toast((await kuyrukGitti(id, 8000)) ? 'Yanıt gönderildi: Anlaşıldı' : 'Bağlantı gelince gönderilecek: Anlaşıldı');
});
$('msjYanitB').addEventListener('click', () => {
  const m = MS.kutuM;
  pencereKapat('msjKutu');
  MS.kutuM = null;
  if (!m) return;
  msjAc(msjTh(m, kimBilgi().c) || '');
  if (m.txt && MSJ_ID.test(m.id)) yanitla(m);
});
$('msjYerB').addEventListener('click', () => {
  const m = MS.kutuM;
  pencereKapat('msjKutu');
  MS.kutuM = null;
  if (!m) return;
  msjGorEkle([m.id]);
  msjEkranGuncelle();
  konumMesajGoster(m);
});
$('msjSonra').addEventListener('click', () => {
  pencereKapat('msjKutu');
  MS.kutuM = null;
});
// Eski adla çağrılabilsin: eski komutan mesajı ve cevabı artık her okumada birlikte okunur (190)
function mesajKontrol() {
  return msjOku();
}
