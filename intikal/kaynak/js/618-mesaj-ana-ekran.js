// ===== Mesajlaşma · ana ekran: mesaj şeridi (#msjSerit), komutan kartı (#kmt), yüzen mesaj düğmesi (#msjFab) ve önizleme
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

// ---- yüzen mesaj düğmesi: alt sekme çubuğu görünmezken Mesajlar'a ulaşmak için; sürüklenir, yeri hatırlanır ----
// Düğme kurulum varken, açık pencere yokken ve alt sekme çubuğu (#altNav) görünmezken çıkar. Yol tarifinde (body.ytAcik) çubuk
// gizlidir ama düğme de gizli kalır: yol tarifi yaprağının üstüne biniyordu (orkestratör isteği). Bugünkü düzende çubuğu yalnız
// yol tarifi gizlediği için düğme hiçbir kipte görünmez; çubuğu gizleyen başka bir kip olursa kendiliğinden çıkar (RAPOR.md).
function msjFabGorunur() {
  if (!(CFG && CFG.c) || PENCERE.yigin.length || document.body.classList.contains('ytAcik')) return false;
  const s = $('altNav');
  return !s || !s.getClientRects().length;
}
function msjFabGuncelle() {
  const f = $('msjFab');
  if (!f) return;
  const once = f.hidden;
  gizle(f, !msjFabGorunur());
  if (once && !f.hidden) fabYer();
  msjOnizleYer();
}
// Kaydedilmiş yer yokken: haritanın üstündeki öbür yüzen öğelerle (düğme, şerit, gösterge, harita denetimleri, bilgi paneli, yol tarifi
// panelleri) çakışmayan, ekran yüksekliğinin %40'ına en yakın yer; önce sağ kenar, sonra sol kenar. Yer yoksa null.
function fabBosYer(f) {
  const h = $('mapw') || document.querySelector('.harita-kap'),
    r0 = f.getBoundingClientRect(),
    b = r0.width,
    ara = 2;
  if (!h || !b) return null;
  const hr = h.getBoundingClientRect(),
    engel = [...document.querySelectorAll('.yuzen, .serit, .hud, .hud-hiz, .bilgi-panel, .leaflet-control, #ytUst, #ytAlt')]
      .filter(e => {
        if (e === f || e.hidden || !e.getClientRects().length || e.closest('[hidden], [aria-hidden="true"], .ov, #msjOnizle, #msjSerit'))
          return false;
        const s = getComputedStyle(e);
        return e.id === 'fOrtala' || (s.visibility !== 'hidden' && +s.opacity > 0); // konum düğmesi görünmezken de yeri doludur (280)
      })
      .map(e => e.getBoundingClientRect()),
    ust = Math.max(hr.top, 0) + ara,
    alt = Math.min(hr.bottom, innerHeight) - b - ara,
    hedef = innerHeight * 0.4,
    // adaylar: hedef yükseklik, haritanın iki ucu ve her engelin hemen altı/üstü (dar aralıklar da bulunur)
    ys = [hedef, ust, alt, ...engel.flatMap(r => [r.bottom + ara, r.top - ara - b])]
      .filter(y => y >= ust && y <= alt)
      .sort((a, c) => Math.abs(a - hedef) - Math.abs(c - hedef));
  // sağ aday CSS'teki varsayılan sağ kenar boşluğunu (güvenli alan dâhil) kullanır; sol aday onun aynası
  for (const x of [r0.left, innerWidth - r0.right])
    for (const y of ys)
      if (!engel.some(r => x < r.right + ara && x + b > r.left - ara && y < r.bottom + ara && y + b > r.top - ara)) return { x, y };
  return null;
}
// Kaydedilen yeri ekrana sığdırarak uygular; kayıt yoksa (ve düğme görünürse) çakışmayan varsayılan yeri bulur
function fabYer() {
  const f = $('msjFab'),
    p = store.get('it_fab');
  if (!p || !isFinite(p.x) || !isFinite(p.y)) {
    f.classList.remove('msj-fab-yer');
    const v = !f.hidden && fabBosYer(f);
    if (v) {
      f.style.setProperty('--fab-x', v.x + 'px');
      f.style.setProperty('--fab-y', v.y + 'px');
      f.classList.add('msj-fab-yer');
    }
    return;
  }
  f.style.setProperty('--fab-x', Math.max(6, Math.min(+p.x, innerWidth - 62)) + 'px');
  f.style.setProperty('--fab-y', Math.max(6, Math.min(+p.y, innerHeight - 62)) + 'px');
  f.classList.add('msj-fab-yer');
}
// Yüzen düğmeyi kurar: sürükleme, kenara yaslanma, yerin saklanması, dokununca Mesajlar (bir kez kurulur)
function fabKur() {
  const f = $('msjFab');
  if (!f || f.dataset.kuruldu) return;
  f.dataset.kuruldu = '1';
  fabYer();
  addEventListener('resize', () => {
    fabYer();
    msjOnizleYer();
  });
  let d = null;
  f.addEventListener('pointerdown', e => {
    const r = f.getBoundingClientRect();
    d = { x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, oyn: false };
    try {
      f.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  f.addEventListener('pointermove', e => {
    if (!d) return;
    if (!d.oyn && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8) return;
    if (!d.oyn) {
      d.oyn = true;
      f.classList.add('msj-surukle');
      gizle($('msjOnizle'), true);
    }
    f.style.setProperty('--fab-x', Math.max(6, Math.min(e.clientX - d.dx, innerWidth - 62)) + 'px');
    f.style.setProperty('--fab-y', Math.max(6, Math.min(e.clientY - d.dy, innerHeight - 62)) + 'px');
    f.classList.add('msj-fab-yer');
  });
  f.addEventListener('pointerup', () => {
    if (!d) return;
    const oyn = d.oyn;
    d = null;
    f.classList.remove('msj-surukle');
    if (!oyn) {
      gizle($('msjOnizle'), true);
      msjAc();
      return;
    }
    // bırakılınca yakın kenara yaslanır; yer saklanır
    const r = f.getBoundingClientRect(),
      x = r.left + r.width / 2 < innerWidth / 2 ? 8 : innerWidth - r.width - 8;
    store.set('it_fab', { x: Math.round(x), y: Math.round(r.top) });
    fabYer();
    try {
      titret(8);
    } catch (_) {}
  });
  f.addEventListener('pointercancel', () => {
    d = null;
    f.classList.remove('msj-surukle');
    fabYer();
  });
  f.addEventListener('contextmenu', e => e.preventDefault());
  // görünürlük: yol tarifi açılıp kapanınca ve pencere açılıp kapanınca
  try {
    new MutationObserver(msjFabGuncelle).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  } catch (_) {}
  document.addEventListener('pencere:acildi', msjFabGuncelle);
  document.addEventListener('pencere:kapandi', msjFabGuncelle);
  msjFabGuncelle();
}

// ---- yeni mesaj önizlemesi: Mesajlar kapalıyken gelen mesaj kısa süre görünür ----
// Önizleme kartını gösterir (dokununca konuşma açılır; 8 sn sonra kendiliğinden kapanır)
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
  msjOnizleYer();
  clearTimeout(MS.onizZ);
  MS.onizZ = setTimeout(() => gizle(o, true), 8000);
}
// Önizleme yüzen düğme görünürken onun yanında, değilse alt sekme çubuğunun üstünde durur
function msjOnizleYer() {
  const o = $('msjOnizle'),
    f = $('msjFab');
  if (!o || o.hidden) return;
  if (PENCERE.yigin.length) {
    gizle(o, true);
    return;
  }
  const yan = f && !f.hidden,
    r = yan && f.getBoundingClientRect(),
    sag = yan && r.left + r.width / 2 > innerWidth / 2;
  sinifYaz(o, 'msj-fab-yaninda', yan);
  sinifYaz(o, 'msj-fab-sag', yan && sag);
  sinifYaz(o, 'msj-fab-sol', yan && !sag);
  if (yan) {
    // kart düğmenin hizasında, düğmeyi örtmeden onun yanında durur
    o.style.setProperty('--fab-y', Math.max(8, r.top) + 'px');
    o.style.setProperty('--oniz-ara', (sag ? innerWidth - r.left : r.right) + 8 + 'px');
  }
}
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
  yaz($('msjTxt'), m.txt || (m.ses ? 'Sesli mesaj (' + sesSure(m.sn) + ')' : m.foto ? 'Fotoğraf gönderdi' : ''));
  yaz($('msjYanitB'), m.txt ? 'Yanıt yaz' : 'Mesajı aç');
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
$('msjSonra').addEventListener('click', () => {
  pencereKapat('msjKutu');
  MS.kutuM = null;
});
// Eski adla çağrılabilsin: eski komutan mesajı ve cevabı artık her okumada birlikte okunur (190)
function mesajKontrol() {
  return msjOku();
}
fabKur();
