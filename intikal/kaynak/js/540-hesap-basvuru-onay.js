// ===== Gerçek adla başvuru ve kurucu onayı =====
async function hesapIstek(govde) {
  const k = await pushKimlik();
  if (!k) return null;
  try {
    const r = await fetch(SB + '/functions/v1/hesap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify(Object.assign({ kanal: k.kanal, jeton: k.jeton }, govde))
    });
    return await r.json();
  } catch (_) {
    return null;
  }
}
function hesapDurumGoster() {
  const h = store.get('it_hesap');
  const bek = $('hsBekle'),
    form = $('hsForm');
  if (!bek || !form) return;
  if (h && h.c && (h.onay === 'bekliyor' || h.kural === false)) {
    form.hidden = true;
    bek.hidden = false;
    $('hsBekleMetin').innerHTML =
      h.kural === false
        ? '<b>Hesap adınız kurallara uymuyor:</b><br>"' +
          esc(h.ad) +
          '"<br><br>Uygulamayı yalnız gerçek rütbe, ad ve SOYAD ile kullanabilirsiniz. Lütfen çıkış yapıp gerçek adınızla yeni hesap açın. Örnek: <b>Tnk.Yzb. Ahmet YILMAZ</b>'
        : '<b>Başvurunuz alındı:</b> ' +
          esc(h.ad) +
          (h.profil
            ? '<br><span style="opacity:.8">' +
              esc(h.profil.bl + (h.profil.tk ? ' / ' + h.profil.tk : '') + ' · ' + h.profil.gorev) +
              '</span>'
            : '') +
          '<br><br>Birliğinizin komutanı ya da kurucu onayladığında uygulama kendiliğinden açılacak. Bu ekranı kapatmayın ya da daha sonra tekrar açın.';
    $('hsDurumB').hidden = h.kural === false;
    $('hsBaslik').textContent = h.kural === false ? 'Hesap Adı Uygun Değil' : '⏳ Onay Bekleniyor';
    $('hsNot').hidden = true;
  } else {
    form.hidden = false;
    bek.hidden = true;
    $('hsNot').hidden = false;
    let m_ = 'giris';
    try {
      m_ = HS_MOD;
    } catch (_) {}
    $('hsBaslik').textContent = m_ === 'kayit' ? 'Hesap Oluştur' : 'Hesap Girişi';
  }
}
async function hesapDurumKontrol(sessiz) {
  const h = store.get('it_hesap');
  if (!h || !h.c) return;
  const j = await hesapIstek({ islem: 'durum', c: h.c });
  if (!j || j.hata) return;
  if (j.yok) {
    store.set('it_hesap', null);
    store.set('it_oturum', null);
    toast('Hesabınız silinmiş; yeniden başvurun');
    hesapAc();
    return;
  }
  const once = h.onay;
  h.onay = j.onay;
  h.kural = j.kural !== false;
  h.kurucu = !!j.kurucu;
  h.yetkili = !!j.yetkili;
  if (j.profil !== undefined) h.profil = j.profil;
  if (j.ad) h.ad = j.ad;
  store.set('it_hesap', h);
  if (j.birlik) store.set('it_birlik', j.birlik);
  if (j.ayar) store.set('it_ayar', j.ayar);
  yetkiUygula();
  if (j.onay === 'red') {
    store.set('it_hesap', null);
    store.set('it_oturum', null);
    hesapAc();
    $('hsDur').textContent = 'Başvurunuz kurucu tarafından reddedildi.';
    return;
  }
  if (!h.kural || j.onay === 'bekliyor') {
    hesapAc();
    hesapDurumGoster();
    return;
  }
  if (once === 'bekliyor' && j.onay === 'onayli') {
    $('ovHesap').classList.remove('open');
    toast('Hesabınız onaylandı. Hoş geldiniz, ' + h.ad);
    try {
      izleyenBildir();
      msjOku();
      if (store.get('it_izle') && !CS.izle && watchId == null) izlemeBaslat(true);
    } catch (_) {}
  } else if (!sessiz) toast('Durum: ' + (j.onay === 'onayli' ? 'onaylı' : j.onay));
}
// kurucu: hesaplar ve başvurular
async function hesapListesi() {
  const el = $('hsListe');
  if (!el) return;
  const h = store.get('it_hesap');
  if (!h || !(h.kurucu || h.yetkili)) {
    el.parentElement.hidden = true;
    return;
  }
  el.parentElement.hidden = false;
  el.innerHTML = '<p class="small">Yükleniyor…</p>';
  const j = await hesapIstek({ islem: 'liste', c: h.c, oturum: store.get('it_oturum') || '' });
  if (!j || !j.L) {
    el.innerHTML = '<p class="small">' + esc((j && j.hata) || 'Liste alınamadı') + '</p>';
    return;
  }
  const L_ = j.L.sort(
    (a, b) =>
      (a.onay === 'bekliyor' ? 0 : 1) - (b.onay === 'bekliyor' ? 0 : 1) ||
      String((a.profil || {}).bl || '~').localeCompare(String((b.profil || {}).bl || '~'), 'tr') ||
      (YON_GOREV[(b.profil || {}).gorev] || 0) - (YON_GOREV[(a.profil || {}).gorev] || 0)
  );
  const satir = x => {
    const bek = x.onay === 'bekliyor';
    const yon = x.yonet !== undefined ? x.yonet : !x.kurucu;
    const dug =
      x.kurucu || !yon
        ? ''
        : bek
          ? '<button data-k="onayli" class="ok">Onayla</button><button data-k="red">Reddet</button>'
          : (x.onay === 'red' ? '<button data-k="onayli" class="ok">Onayla</button>' : '<button data-k="red">Onayı kaldır</button>') +
            (x.onay === 'onayli'
              ? x.yetkili
                ? '<button data-k="yetkiAl">Onay yetkisini al</button>'
                : '<button data-k="yetkiVer" class="yt">Onay yetkisi ver</button>'
              : '') +
            (h.kurucu ? '<button data-k="sil" class="sl">Sil</button>' : '');
    return (
      '<div class="hsS' +
      (bek ? ' bek' : ' kapali') +
      '" data-c="' +
      esc(x.c) +
      '"><span class="izAv hsAv' +
      (bek ? ' b' : '') +
      '">' +
      esc(basHarf(adDuzelt(x.ad))) +
      '</span><div><b>' +
      esc(adDuzelt(x.ad)) +
      '</b>' +
      (x.kurucu ? ' <span class="hsE k">Kurucu</span>' : x.yetkili ? ' <span class="hsE y">Onay yetkilisi</span>' : '') +
      (x.onay === 'onayli' && !x.kurucu ? ' <span class="hsE o">✓ Onaylı</span>' : '') +
      (x.yetkili && !x.kurucu && x.profil && YON_GOREV[x.profil.gorev] ? ' <span class="hsE yn">★ Yönetici</span>' : '') +
      (x.profil
        ? '<span class="hsP">' + esc(x.profil.bl + (x.profil.tk ? ' / ' + x.profil.tk : '') + ' · ' + x.profil.gorev) + '</span>'
        : '<span class="hsP" style="color:#e2a63b">Profil eksik (rütbe/birlik/görev)</span>') +
      (x.kural ? '' : ' <span class="hsE r">⚠ Ad kurala uymuyor</span>') +
      '<small>' +
      (bek ? '⏳ Onay bekliyor · ' : '') +
      'başvuru ' +
      onceYaz(new Date(x.olusturma).getTime()) +
      ' · kod ' +
      esc(String(x.c).toUpperCase()) +
      '</small></div>' +
      (dug ? (bek ? '' : '<button class="hsYon">Yönet ▾</button>') + '<span class="hsB">' + dug + '</span>' : '') +
      '</div>'
    );
  };
  const B = L_.filter(x => x.onay === 'bekliyor'),
    O = L_.filter(x => x.onay !== 'bekliyor' && x.onay !== 'red'),
    Rd = L_.filter(x => x.onay === 'red');
  el.innerHTML =
    (B.length
      ? '<h4 class="hsGb b">⏳ Onay bekleyen başvurular (' + B.length + ')</h4>' + B.map(satir).join('')
      : '<p class="small">Onay bekleyen başvuru yok.</p>') +
    '<h4 class="hsGb">✓ Onaylı personel (' +
    O.length +
    ')</h4>' +
    O.map(satir).join('') +
    (Rd.length ? '<h4 class="hsGb r">✕ Reddedilenler (' + Rd.length + ')</h4>' + Rd.map(satir).join('') : '');
  el.querySelectorAll('.hsYon').forEach(
    b =>
      (b.onclick = () => {
        const r = b.closest('.hsS');
        r.classList.toggle('kapali');
        b.textContent = r.classList.contains('kapali') ? 'Yönet ▾' : 'Kapat ▴';
      })
  );
  el.querySelectorAll('.hsB button').forEach(
    b =>
      (b.onclick = async () => {
        const c = b.closest('.hsS').dataset.c,
          ad = (L_.find(x => x.c === c) || {}).ad,
          k = b.dataset.k;
        if (
          !confirm(
            ad +
              ' → ' +
              {
                onayli: 'onaylansın',
                red: 'reddedilsin',
                sil: 'silinsin',
                yetkiVer: 'başvuruları onaylama yetkisi verilsin',
                yetkiAl: 'onay yetkisi geri alınsın'
              }[k] +
              ' mi?'
          )
        )
          return;
        const r = await hesapIstek({ islem: 'karar', c: h.c, oturum: store.get('it_oturum') || '', hedef: c, karar: k });
        toast(r && r.tamam ? 'Yapıldı' : (r && r.hata) || 'Yapılamadı');
        hesapListesi();
      })
  );
  const bek = L_.filter(x => x.onay === 'bekliyor').length;
  $('hsListeBas').textContent = 'Hesaplar ve başvurular' + (bek ? ' · ' + bek + ' onay bekliyor' : '');
}
async function kurucuBasvuruKontrol() {
  const h = store.get('it_hesap');
  if (!h || !(h.kurucu || h.yetkili) || !store.get('it_oturum')) return;
  const j = await hesapIstek({ islem: 'liste', c: h.c, oturum: store.get('it_oturum') });
  const n = j && j.L ? j.L.filter(x => x.onay === 'bekliyor').length : 0;
  if (n && n !== CS.sonBasvuru) {
    CS.sonBasvuru = n;
    toast(n + ' yeni hesap başvurusu onay bekliyor (Menü → Hesap ve izleyenler)');
    soyle(n + ' yeni hesap başvurusu var');
  }
}

setTimeout(() => {
  if (CFG && CFG.c) hesapDurumKontrol(true);
}, 2500);
setInterval(() => {
  const h = store.get('it_hesap');
  if (h && h.c && !document.hidden && (h.onay === 'bekliyor' || Math.random() < 0.07)) hesapDurumKontrol(true);
}, 20000);
setTimeout(kurucuBasvuruKontrol, 6000);
setInterval(() => {
  if (!document.hidden) kurucuBasvuruKontrol();
}, 60000);
function sonFixGeriYukle() {
  try {
    const s_ = store.get('it_sonFix');
    if (s_ && s_.ll && !lastFix && Date.now() - s_.t < 5 * 60000) {
      lastFix = s_.ll;
      lastFixT = s_.t;
      if (s_.sp != null) speed = Date.now() - s_.t < 15000 ? s_.sp : 0;
      render(false);
    }
  } catch (_) {}
}
setTimeout(sonFixGeriYukle, 900);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible')
    setTimeout(() => {
      if (speed == null) sonFixGeriYukle();
    }, 300);
});
