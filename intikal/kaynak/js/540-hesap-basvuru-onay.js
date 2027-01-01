// ===== Hesap durumu, başvuru onayı, hesaplar ve izleyenler penceresi =====

// "hesap" işlevine kurulum kimliğiyle istek gönderir; ağ hatasında null döner. Sunucu oturumu tanımazsa yereldeki oturum silinir
async function hesapIstek(govde) {
  const k = await pushKimlik();
  if (!k) return null;
  try {
    const r = await snIste('hesap', { govde: Object.assign({ kanal: k.kanal, jeton: k.jeton }, govde), ms: 40000 });
    const j = await r.json().catch(() => ({ hata: 'Sunucu yanıt vermedi; biraz sonra yeniden deneyin.' }));
    if (j && j.oturum === 0 && govde.oturum && store.get('it_oturum') === govde.oturum && hesapAyni(govde.c)) {
      // sunucu, onay yetkisi geri alınmış kişinin yönetici isteğini de böyle reddeder (403): oturumu geçerlidir, şifre sorulmaz
      if (r.status === 403) hesapDenetimPlanla(500);
      else store.set('it_oturum', null);
    }
    return j;
  } catch (_) {
    return null;
  }
}
// Sunucudaki hesap durumunu sorar ve yereldeki kaydı günceller; yanıt gelene dek hesap değiştiyse hiçbir şey yazmaz
async function hesapDurumKontrol(sessiz) {
  const h0 = store.get('it_hesap');
  if (!h0 || !h0.c) return;
  const b = sessiz ? null : $('hsDurumB');
  hsDugmeBekle(b, true);
  const j = await hesapIstek({ islem: 'durum', c: h0.c });
  hsDugmeBekle(b, false);
  const h = store.get('it_hesap');
  if (!h || h.c !== h0.c) return; // çıkış yarışı: bu arada çıkış yapıldı ya da başka hesapla girildi
  if (!j || j.hata) {
    if (SN.kendi && j && j.oturum === 0) snOturumDustu(); // oturumsuz hiçbir veri gelmez: şifre bir kez sorulur (015)
    if (!sessiz) toast((j && j.hata) || 'Durum alınamadı; bağlantıyı kontrol edin');
    return;
  }
  snDurum(j);
  HS_SON = Date.now();
  if (j.yok) return hesapYokGeldi(h, !!j.sil && SN.kendi);
  HS_YOK = null;
  const onceVar = hesapVar(),
    once = h.onay;
  h.onay = j.onay;
  h.kural = j.kural !== false;
  h.kurucu = !!j.kurucu;
  h.yetkili = !!j.yetkili;
  if (j.profil !== undefined) h.profil = j.profil;
  if (j.ad) h.ad = j.ad;
  if (j.birlik && Array.isArray(j.birlik.bolukler)) store.set('it_birlik', j.birlik);
  if (j.ayar && typeof j.ayar === 'object') store.set('it_ayar', j.ayar);
  if (j.onay === 'red') {
    await paylasimBitir(true); // "bitti" iletisi ve son yayın hesap silinmeden gitsin (180)
    // onayı kalkan hesabın telefonunda (kaybolan telefon) hiçbir bilgi kalmaz: güzergah, mesaj, not, geçmiş ve grubun anahtarı (564)
    if (hesapAyni(h0.c)) await telefonTemizle({ ad: adDuzelt(h.ad), ne: once === 'onayli' ? 'kalkti' : 'red' });
    return;
  }
  store.set('it_hesap', h);
  yetkiUygula();
  hesapMenuGuncelle();
  if (!hesapVar()) {
    if (j.onay === 'bekliyor' && !HS_BEK_T0) HS_BEK_T0 = Date.now();
    yaz(
      $('hsBekleSon'),
      'Son denetim ' + hm(HS_SON) + (j.onay === 'bekliyor' ? ' · henüz onaylanmadı. Durum kendiliğinden yenilenir.' : '')
    );
    if (!pencereAcikMi('ovHesap')) hesapAc();
    else hesapDurumGoster();
    if (!sessiz && j.onay === 'bekliyor') toast('Başvurunuz henüz onaylanmadı');
    return;
  }
  HS_BEK_T0 = 0;
  if (!onceVar) {
    pencereKapat('ovHesap');
    toast((once === 'bekliyor' ? 'Hesabınız onaylandı. ' : '') + 'Hoş geldiniz, ' + adDuzelt(h.ad));
    hesapAcildi();
  } else {
    if (pencereAcikMi('ovHesap')) hesapDurumGoster();
    if (!sessiz) toast('Hesabınız onaylı');
  }
}
/* Sunucu hesabı tanımadı: yalnız 30 sn arayla ikinci kez söylenirse ve konum gönderilmiyorsa yereldeki hesap silinir. silindi: kendi sunucumuz
   hesabın bir yetkilice silindiğini söylüyor; telefondaki bütün bilgiler hemen silinir */
function hesapYokGeldi(h, silindi) {
  if (silindi) return paylasimBitir(true).then(() => hesapAyni(h.c) && telefonTemizle({ ad: adDuzelt(h.ad), ne: 'silindi' }));
  const t = Date.now();
  if (!HS_YOK || HS_YOK.c !== h.c) {
    HS_YOK = { c: h.c, t };
    return hesapDenetimPlanla(35000);
  }
  if (t - HS_YOK.t < 30000 || watchId != null) return;
  HS_YOK = null;
  gcHesapSil(h.c);
  hesapYerelSil();
  toast('Hesabınız sunucuda bulunamadı; yeniden giriş yapın ya da başvurun');
  hesapAc();
}
// Hesap durumunun sonraki denetimini planlar: onay beklerken sık (giderek seyrelir); onaylı hesapta 90 sn'de bir, öbür
// okumalarla birlikte (000 agIsi)
function hesapDenetimPlanla(ms) {
  clearTimeout(HS_DZ);
  HS_DZ = null;
  let sure = ms;
  if (sure == null) {
    const h = store.get('it_hesap'),
      g = HS_BEK_T0 ? Date.now() - HS_BEK_T0 : 0;
    if (!(h && h.onay === 'bekliyor')) return;
    sure = g < 3 * 60000 ? 20000 : g < 15 * 60000 ? 60000 : 3 * 60000;
  }
  const z = setTimeout(async () => {
    const h = store.get('it_hesap');
    if (h && h.c && CFG && CFG.c && !document.hidden) await hesapDurumKontrol(true);
    if (HS_DZ === z) hesapDenetimPlanla(); // bu arada başka bir planlama yapılmadıysa
  }, sure);
  HS_DZ = z;
}
// Uygulama yeniden görünür olunca bekleyen denetimleri hemen yapar (arka planda denetim yapılmaz)
function hesapGorunurOldu() {
  if (document.hidden) return;
  if (KB && !CFG) hsKurYokla(false);
  const h = store.get('it_hesap');
  if (h && h.c && CFG && CFG.c && Date.now() - HS_SON > 20000) hesapDenetimPlanla(400);
}

// Yöneticinin karar bekleyen başvurularını denetler; yeni başvuru gelince haber verir
async function kurucuBasvuruKontrol() {
  const h = store.get('it_hesap'),
    o = store.get('it_oturum');
  if (!h || !h.c || !(h.kurucu || h.yetkili) || !o || !(CFG && CFG.c)) return;
  const j = await hesapIstek({ islem: 'liste', c: h.c, oturum: o });
  if (!hesapAyni(h.c) || !j || !Array.isArray(j.L)) return;
  snSarTamamla(j.L); // onaylanmış ama kurulumu sarılmamış hesaplar (015)
  const n = j.L.filter(x => x && x.onay === 'bekliyor' && hsYonetir(x)).length,
    degisti = n !== HS_BEKLEYEN;
  HS_BEKLEYEN = n;
  hesapMenuGuncelle();
  if (pencereAcikMi('ovIzl')) {
    izlSekmeRozet();
    if (degisti) hesapListesi(); // açık listede de görünsün
  }
  if (n > (CS.sonBasvuru || 0)) {
    toast(n + ' hesap başvurusu onay bekliyor');
    try {
      soyle(n + ' hesap başvurusu onay bekliyor');
    } catch (_) {}
  }
  CS.sonBasvuru = n;
}
// Başvuru denetimi: ilki ms sonra, sonra dakikada bir (telefon elde değilken 2 dakikada bir) öbür okumalarla birlikte
function basvuruPlanla(ms) {
  clearTimeout(HS_BZ);
  HS_BZ = setTimeout(() => {
    if (!document.hidden) kurucuBasvuruKontrol();
  }, ms);
}
agIsi(agAra(60000, 120000), kurucuBasvuruKontrol);
agIsi(agAra(90000, 240000), () => {
  const h = store.get('it_hesap');
  if (!HS_DZ && h && h.c && h.onay !== 'bekliyor' && CFG && CFG.c) hesapDurumKontrol(true);
});

// Hesaplar ve izleyenler penceresini açar: bu telefondaki hesap, (yöneticiye) hesap listesi ve izleyen hesaplar
async function izlAc() {
  pencereKapat('ovMenu');
  const h = store.get('it_hesap'),
    yon = !!(h && h.c && (h.kurucu || h.yetkili));
  izlBenCiz();
  gizle($('izlSekKap'), !yon);
  izlSekme(yon ? 'hesap' : 'izl');
  pencereAc('ovIzl');
  const [ham, liste] = await Promise.all([izlListeYukle(), yon ? hesapListesi() : null]);
  if (h && h.kurucu && liste && ham.length && !izleyenlerHam.hata && (await sahteIzleyenTemizle(liste, ham))) izlListeYukle();
}
// Hesaplar penceresinde sekme seçer (yalnız yöneticide iki sekme vardır)
function izlSekme(k) {
  $('izlSek')
    .querySelectorAll('[data-k]')
    .forEach(b => {
      sinifYaz(b, 'on', b.dataset.k === k);
      b.setAttribute('aria-selected', String(b.dataset.k === k));
    });
  const yon = !$('izlSekKap').hidden;
  gizle($('hsListeKap'), !yon || k !== 'hesap');
  gizle($('izlKap'), yon && k !== 'izl');
  hsBasaAl('ovIzl');
  izlSekmeRozet();
}
// "Hesaplar" sekmesine karar bekleyen başvuru sayısını yazar
function izlSekmeRozet() {
  rozetYaz($('izlSek').querySelector('[data-k=hesap]'), HS_BEKLEYEN);
}
// Pencerenin başındaki "bu telefondaki hesap" satırını çizer
function izlBenCiz() {
  const h = store.get('it_hesap'),
    var_ = !!(h && h.c),
    ad = var_ ? adDuzelt(h.ad) : '',
    p = (var_ && h.profil) || {};
  htmlYaz($('izlBenAv'), var_ ? esc(basHarf(ad)) : ik('kullanici'));
  sinifYaz($('izlBenAv'), 'komuta', var_ && subayMi(h.ad));
  yaz($('izlBenAd'), var_ ? ad : 'Giriş yapılmadı');
  yaz(
    $('izlBenAlt'),
    var_
      ? [h.kurucu ? 'Kurucu hesap' : h.yetkili ? 'Onay yetkilisi' : h.onay === 'bekliyor' ? 'Onay bekliyor' : 'Hesap', p.bl, p.gorev]
          .filter(Boolean)
          .join(' · ')
      : ''
  );
  yaz($('kimDegis'), var_ ? 'Çıkış yap' : 'Giriş yap');
}
// Bir bölümün yükleniyor / boş / hata görünümü (metinler çağıranda kaçırılmış olmalı)
function hsBosDurum(ikon, baslik, metin, dugme) {
  return (
    '<div class="bos-durum">' +
    (ikon === 'donen' ? '<span class="donen" aria-hidden="true"></span>' : ik(ikon)) +
    (baslik ? '<b>' + baslik + '</b>' : '') +
    (metin ? '<span>' + metin + '</span>' : '') +
    (dugme || '') +
    '</div>'
  );
}
// İzleyen hesapları okur, gerçek adlıları "şu an çevrimiçi / son 24 saat / daha önce" gruplarıyla çizer; ham listeyi döndürür
async function izlListeYukle() {
  const el = $('izlListe');
  gizle($('izlNot'), !(CFG && CFG.c));
  if (!(CFG && CFG.c)) {
    htmlYaz(
      el,
      hsBosDurum('kullanicilar', 'İzleyen listesi yok', 'Bu kurulum paylaşımsız; izleyen hesaplar yalnız paylaşımlı kurulumda görünür.')
    );
    return [];
  }
  if (!el.firstChild || el.querySelector('.bos-durum')) htmlYaz(el, hsBosDurum('donen', '', 'İzleyenler yükleniyor…'));
  const ham = await izleyenlerHam(),
    hata = izleyenlerHam.hata,
    L = ham.filter(o => gercekAd(o.ad));
  if (!pencereAcikMi('ovIzl')) return ham;
  if (hata && !L.length) {
    htmlYaz(
      el,
      hsBosDurum(
        'bulut-yok',
        'Liste alınamadı',
        'İnternet bağlantınızı kontrol edin.',
        '<button type="button" class="dugme" data-is="izlYenile">Yeniden dene</button>'
      )
    );
    return ham;
  }
  const simdi = Date.now(),
    cevrim = o => simdi - o.st < 3 * 60000,
    G = [
      ['Şu an çevrimiçi', L.filter(cevrim)],
      ['Son 24 saat', L.filter(o => !cevrim(o) && simdi - o.st < 864e5)],
      ['Daha önce', L.filter(o => simdi - o.st >= 864e5)]
    ];
  yaz($('izlBas'), 'İzleyen hesaplar' + (L.length ? ' · ' + L.length : ''));
  yaz($('izlOzet'), L.length ? L.length + ' izleyen · ' + G[0][1].length + ' çevrimiçi' : '');
  htmlYaz(
    el,
    L.length
      ? G.filter(g => g[1].length)
          .map(
            ([bas, K]) =>
              '<p class="dipnot">' +
              bas +
              ' (' +
              K.length +
              ')</p><div class="liste' +
              (K.length > 30 ? ' uzun' : '') +
              '">' +
              K.map(o => izlSatir(o, cevrim(o))).join('') +
              '</div>'
          )
          .join('')
      : hsBosDurum('kullanicilar', 'Henüz izleyen hesap yok', 'Uygulamayı kurulum linkiyle açan herkes burada görünür.')
  );
  return ham;
}
// Tek izleyen satırı: baş harfler, ad, komutan / personel, birlik ve cihaz, son görülme
function izlSatir(o, cevrim) {
  const ad = adDuzelt(o.ad) || 'Adsız',
    cz = /android/i.test(o.cz || '') ? 'Android' : /iphone|ios/i.test(o.cz || '') ? 'iPhone' : String(o.cz || 'Cihaz');
  return (
    '<div class="satir"><span class="avatar' +
    (subayMi(o.ad) ? ' komuta' : '') +
    '" aria-hidden="true">' +
    esc(basHarf(ad)) +
    '</span><span class="satir-govde"><span class="satir-ad kes-2">' +
    esc(ad) +
    '</span><span class="satir-alt kes-2">' +
    (cevrim ? '<i class="nokta olumlu"></i> çevrimiçi' : esc(onceYaz(o.st))) +
    esc(
      [o.bl, cz]
        .filter(Boolean)
        .map(x => ' · ' + x)
        .join('')
    ) +
    '</span></span></div>'
  );
}

// Yönetici için hesaplar ve başvurular listesini çizer: başvurular kartta, diğer hesaplar satırda (dokununca karar penceresi)
async function hesapListesi() {
  const el = $('hsListe'),
    h = store.get('it_hesap');
  if (!el || !h || !h.c || !(h.kurucu || h.yetkili)) return null;
  if (!el.firstChild || el.querySelector('.bos-durum')) htmlYaz(el, hsBosDurum('donen', '', 'Hesaplar yükleniyor…'));
  const j = await hesapIstek({ islem: 'liste', c: h.c, oturum: store.get('it_oturum') || '' });
  if (!hesapAyni(h.c)) return null;
  if (!j || !Array.isArray(j.L)) {
    const oturum = !!(j && j.oturum === 0);
    htmlYaz(
      el,
      hsBosDurum(
        'bulut-yok',
        'Liste alınamadı',
        esc((j && j.hata) || 'İnternet bağlantınızı kontrol edin.'),
        '<button type="button" class="dugme" data-is="' +
          (oturum ? 'yenidenGiris' : 'listeYenile') +
          '">' +
          (oturum ? 'Yeniden giriş yap' : 'Yeniden dene') +
          '</button>'
      )
    );
    return null;
  }
  /* Başvurular geliş sırasındadır: pencere açıkken gelen yeni başvuru alta eklenir, parmağın altındaki kart yerinde kalır (v264; sunucu en
     yeniyi başa koyar, kartlar aşağı kayınca başka birinin "Onayla"sı parmağın altına geliyordu). Öbürleri birlik, görev, ad sırasında */
  const bekler = x => (x.onay === 'bekliyor' ? 0 : 1),
    L = j.L.filter(x => x && typeof x.c === 'string' && /^[0-9a-z]{6,10}$/.test(x.c)).sort(
      (a, b) =>
        bekler(a) - bekler(b) ||
        (bekler(a) ? 0 : (Date.parse(a.olusturma) || 0) - (Date.parse(b.olusturma) || 0)) ||
        String((a.profil || {}).bl || '~').localeCompare(String((b.profil || {}).bl || '~'), 'tr') ||
        (YON_GOREV[(b.profil || {}).gorev] || 0) - (YON_GOREV[(a.profil || {}).gorev] || 0) ||
        adDuzelt(a.ad).localeCompare(adDuzelt(b.ad), 'tr')
    );
  HS_LISTE = L;
  const B = L.filter(x => x.onay === 'bekliyor'),
    O = L.filter(x => x.onay !== 'bekliyor' && x.onay !== 'red'),
    R = L.filter(x => x.onay === 'red');
  HS_BEKLEYEN = B.filter(hsYonetir).length;
  CS.sonBasvuru = HS_BEKLEYEN;
  hesapMenuGuncelle();
  izlSekmeRozet();
  const liste = K => '<div class="liste' + (K.length > 30 ? ' uzun' : '') + '">' + K.map(hsSatir).join('') + '</div>';
  htmlYaz(
    el,
    B.map(hsBasvuruKart).join('') +
      '<div class="bolum-bas"><h3>Onaylı personel (' +
      O.length +
      ')</h3></div>' +
      liste(O) +
      (R.length ? '<div class="bolum-bas"><h3>Reddedilenler (' + R.length + ')</h3></div>' + liste(R) : '')
  );
  yaz($('hsListeBas'), B.length ? B.length + ' onay bekliyor' : 'Hesaplar');
  if (pencereAcikMi('ovHsKarar')) hsKararAc($('ovHsKarar').dataset.c, true);
  return L;
}
// Bu hesap üzerinde karar verilebilir mi (sunucunun "yonet" bilgisi; yoksa kurucu dışındaki herkes)
function hsYonetir(x) {
  return !x.kurucu && (x.yonet !== undefined ? !!x.yonet : true);
}
// Hesabın birim yazısı: "Bölük / Takım · Görev"
function hsBirim(x) {
  const p = x.profil || {};
  return (p.bl || '') + (p.tk ? ' / ' + p.tk : '') + (p.gorev ? ' · ' + p.gorev : '');
}
// Onay bekleyen başvuru kartı: ad, birim, başvuru zamanı ve hızlı Reddet / Onayla
function hsBasvuruKart(x) {
  const ad = adDuzelt(x.ad);
  return (
    '<div class="kart uyari hsp-basvuru" data-c="' +
    esc(x.c) +
    '"><div class="kart-bas"><span class="avatar uyari" aria-hidden="true">' +
    esc(basHarf(ad)) +
    '</span><div class="kart-ad">' +
    esc(ad) +
    '<small>' +
    (x.profil ? esc(hsBirim(x)) : 'Profil eksik (rütbe, birlik, görev)') +
    '</small></div></div>' +
    (x.kural ? '' : '<p class="dipnot ton-yazi uyari">Ad kurala uymuyor</p>') +
    '<p class="dipnot">Başvuru ' +
    esc(onceYaz(new Date(x.olusturma).getTime())) +
    ' · kod ' +
    esc(String(x.c).toUpperCase()) +
    '</p>' +
    (hsYonetir(x)
      ? '<div class="eylemler ub-3"><button type="button" class="dugme" data-k="red">Reddet</button><button type="button" class="dugme olumlu" data-k="onayli">Onayla</button></div>'
      : '<p class="dipnot ub-2">Bu başvuruyu üst yöneticiniz onaylar.</p>') +
    '</div>'
  );
}
// Onaylı ya da reddedilmiş hesap satırı; karar verilebiliyorsa dokunulur
function hsSatir(x) {
  const ad = adDuzelt(x.ad),
    yon = hsYonetir(x),
    et = x.kurucu
      ? '<span class="etiket komuta">Kurucu</span>'
      : x.yetkili
        ? '<span class="etiket bilgi">Yetkili</span>'
        : x.onay === 'red'
          ? '<span class="etiket tehlike">Ret</span>'
          : '';
  return (
    '<' +
    (yon ? 'button type="button"' : 'div') +
    ' class="satir" data-c="' +
    esc(x.c) +
    '"><span class="avatar' +
    ((x.subay !== undefined ? x.subay : subayMi(x.ad)) ? ' komuta' : '') +
    '" aria-hidden="true">' +
    esc(basHarf(ad)) +
    '</span><span class="satir-govde"><span class="satir-ad kes-2">' +
    esc(ad) +
    '</span><span class="satir-alt kes-2' + // görevi sondadır; tek satıra sığmayınca kesiliyordu
    (x.profil ? '' : ' ton-yazi uyari') +
    '">' +
    esc(x.profil ? hsBirim(x) : 'Profil eksik') +
    (x.kural ? '' : ' · ad kurala uymuyor') +
    '</span></span>' +
    et +
    (yon ? ik('ileri', 'satir-ok') + '</button>' : '</div>')
  );
}
// Bir hesabın ayrıntılarını ve verilebilecek kararları alttan açılan pencerede gösterir (yenile: açık pencereyi tazeler)
function hsKararAc(c, yenile) {
  const x = HS_LISTE.find(o => o.c === c),
    h = store.get('it_hesap');
  if (!x || !h) {
    if (yenile) pencereKapat('ovHsKarar');
    return;
  }
  const p = x.profil || {},
    sat = (ad, deger, ton) =>
      '<div class="satir sikisik"><span class="satir-govde"><span class="satir-alt">' +
      ad +
      '</span></span><span class="satir-deger' +
      (ton ? ' ton-yazi ' + ton : '') +
      '">' +
      esc(deger) +
      '</span></div>',
    durum = { bekliyor: ['Onay bekliyor', 'uyari'], onayli: ['Onaylı', 'olumlu'], red: ['Reddedildi', 'tehlike'] }[x.onay] || [
      String(x.onay || '—'),
      ''
    ];
  yaz($('hkBaslik'), adDuzelt(x.ad));
  htmlYaz(
    $('hkGovde'),
    (x.kural ? '' : '<div class="bildiri uyari">' + ik('uyari') + '<div>Ad kurala uymuyor; kişi profilini tamamlamalı.</div></div>') +
      '<div class="liste' +
      (x.kural ? '' : ' ub-3') +
      '">' +
      sat('Durum', durum[0], durum[1]) +
      sat('Bölük', p.bl || '—') +
      (p.tk ? sat('Takım', p.tk) : '') +
      sat('Görev', p.gorev || '—') +
      sat('Yetki', x.kurucu ? 'Kurucu' : x.yetkili ? 'Onay yetkilisi' : 'Yok') +
      sat('Başvuru', onceYaz(new Date(x.olusturma).getTime())) +
      (x.son_giris ? sat('Son giriş', onceYaz(new Date(x.son_giris).getTime())) : '') +
      sat('Kod', String(x.c).toUpperCase()) +
      '</div>'
  );
  const D = hsKararlar(x, h);
  htmlYaz($('hkAlt'), D.map(([k, m, s]) => '<button type="button" class="dugme ' + s + '" data-k="' + k + '">' + m + '</button>').join(''));
  gizle($('hkAlt'), !D.length);
  $('ovHsKarar').dataset.c = x.c;
  if (!yenile) if (!yenile) hsBasaAl('ovHsKarar');
  pencereAc('ovHsKarar');
}
// Hesabın durumuna ve yöneticinin yetkisine göre verilebilecek kararlar: [karar, düğme metni, düğme türü]
function hsKararlar(x, h) {
  if (!hsYonetir(x)) return [];
  if (x.onay === 'bekliyor')
    return [
      ['onayli', 'Onayla', 'olumlu'],
      ['red', 'Reddet', 'sessiz tehlike']
    ];
  const L = [];
  if (x.onay === 'red') L.push(['onayli', 'Onayla', 'olumlu']);
  if (x.onay === 'onayli') {
    if (x.yetkili) L.push(['yetkiAl', 'Onay yetkisini al', '']);
    else if (x.subay !== undefined ? x.subay : subayMi(x.ad)) L.push(['yetkiVer', 'Onay yetkisi ver', '']);
    L.push(['red', 'Onayı kaldır', 'sessiz tehlike']);
  }
  if (h.kurucu) L.push(['sil', 'Hesabı sil', 'sessiz tehlike']);
  return L;
}
// Kararı uygular: onaylama, yetki verme, reddetme ve silmede onay alır, sunucuya gönderir, listeyi yeniler
async function hsKararVer(c, k, dugme) {
  const x = HS_LISTE.find(o => o.c === c),
    h = store.get('it_hesap');
  if (!x || !h || !h.c || hsKararVer.surer) return;
  const ad = adDuzelt(x.ad),
    soru = {
      onayli: [
        'Başvuru onaylansın mı?',
        ad + ' uygulamayı kullanabilir: konvoyun mesajlarını, konumlarını ve intikal bilgilerini görür.',
        { evet: 'Onayla' }
      ],
      yetkiVer: ['Onay yetkisi verilsin mi?', ad + ' yeni başvuruları onaylayıp reddedebilir.', { evet: 'Yetki ver' }],
      red:
        x.onay === 'bekliyor'
          ? [
              'Başvuru reddedilsin mi?',
              ad + ' uygulamayı kullanamaz. Kararı sonra Reddedilenler listesinden değiştirebilirsiniz.',
              { evet: 'Reddet', tehlike: true }
            ]
          : [
              'Onay kaldırılsın mı?',
              ad + ' uygulamayı kullanamaz. Telefonundaki güzergah, mesaj ve notlar ilk bağlantısında silinir.',
              { evet: 'Onayı kaldır', tehlike: true }
            ],
      sil: ['Hesap silinsin mi?', ad + ' hesabı kalıcı olarak silinir. Bu işlem geri alınamaz.', { evet: 'Hesabı sil', tehlike: true }]
    }[k];
  if (soru && !(await onay(soru[0], soru[1], soru[2]))) return;
  if (!hesapAyni(h.c)) return;
  hsKararVer.surer = 1;
  hsDugmeBekle(dugme, true);
  let r;
  try {
    r = await hesapIstek(
      Object.assign(
        { islem: 'karar', c: h.c, oturum: store.get('it_oturum') || '', hedef: c, karar: k },
        k === 'onayli' ? await snSarOnay(x) : {}
      )
    );
  } finally {
    hsKararVer.surer = 0;
    hsDugmeBekle(dugme, false);
  }
  if (!hesapAyni(h.c)) return;
  if (r && r.tamam) {
    pencereKapat('ovHsKarar');
    const sonuc = {
      onayli: 'onaylandı',
      red: x.onay === 'bekliyor' ? 'başvuru reddedildi' : 'onay kaldırıldı',
      sil: 'hesap silindi',
      yetkiVer: 'onay yetkisi verildi',
      yetkiAl: 'onay yetkisi alındı'
    }[k];
    toast(ad + ' · ' + sonuc);
  } else if (r && r.oturum === 0) return hesapYenidenGiris(r.hata);
  else toast((r && r.hata) || 'Bağlantı kurulamadı; karar kaydedilmedi');
  hesapListesi();
}

setTimeout(sonFixGeriYukle, 900);
// Son bilinen konumu (5 dk'dan yeniyse) haritaya geri yükler; hız yalnız 15 sn'den yeni kayıttan alınır
function sonFixGeriYukle() {
  try {
    const s_ = store.get('it_sonFix');
    if (s_ && s_.ll && !lastFix && Date.now() - s_.t < 5 * 60000) {
      lastFix = s_.ll;
      lastFixT = CS.geriFix = s_.t;
      if (s_.sp != null) speed = Date.now() - s_.t < 15000 ? s_.sp : 0;
      render(false);
    }
  } catch (_) {}
}
/* Bilinen konum kayıttan geri yüklenen mi (uygulama yeni açıldı, daha konum gelmedi): yayında yeni konum gibi gitmez (080 durumYuku), yoksa
   araç komutanda telefonun kilitlendiği yere geri götürülüyordu (v260: kilidi açıp konum gelmeden mola vermek) */
function fixGeri() {
  return !!lastFixT && lastFixT === CS.geriFix;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible')
    setTimeout(() => {
      if (speed == null) sonFixGeriYukle();
    }, 300);
});
