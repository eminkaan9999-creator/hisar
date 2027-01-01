// ===== Mesajlaşma · Mesajlar penceresi (#ovMsj) ve sohbet listesi (#msjListeV) =====
// Pencere açıkken: 5 sn'de bir okuma, konuşma açıksa 10 sn'de bir okundu bilgisi (v220 aralıkları); kapanınca durur.

// Gönderenin ekranda görünen adı (kendi mesajı "Siz")
function msjKimAd(m, benC) {
  if (msjBenim(m, benC)) return 'Siz';
  return adDuzelt(m.kim && m.kim.ad) || (m.rol === 'k' ? 'Komutan' : m.rol === 'a' ? 'Araç' : 'Konvoy');
}
// Önizlemelerde kısa ad: rütbe ve sınıf kısaltmaları atılır, ilk ad ile son soyadı kalır ("Uzm.Çvş. Ali Rıza KAYA" → "Ali KAYA")
function kisaAd(ad) {
  const L = String(ad || '')
    .split(/\s+/)
    .filter(w => w && !w.includes('.'));
  return L.length > 2 ? L[0] + ' ' + L[L.length - 1] : L.join(' ') || String(ad || '');
}
// Listede zaman: bugün saat, dün "Dün", daha eski gün.ay
function listeZamani(t) {
  const d = new Date(t),
    n = new Date();
  if (d.toDateString() === n.toDateString()) return hm(t);
  const dun = new Date(n);
  dun.setDate(n.getDate() - 1);
  if (d.toDateString() === dun.toDateString()) return 'Dün';
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' });
}
// Kendi mesajının durum simgesi: saat (bekliyor), uyarı (gönderilemedi), tek tik (iletildi), çift tik (ulaştı), mavi çift tik (okundu)
function tikHTML(d) {
  const ad = ['Gönderilemedi', 'Gönderiliyor', 'İletildi', 'Ulaştı', 'Okundu'][d + 1] || '';
  return (
    (d === -1
      ? ik('uyari', 'msj-tik msj-hata')
      : d === 0
        ? ik('saat', 'msj-tik')
        : d === 1
          ? ik('onay', 'msj-tik')
          : ik('okundu', d === 3 ? 'msj-tik on' : 'msj-tik')) +
    '<span class="gorunmez msj-tik">' +
    ad +
    '</span>'
  );
}
// Kişi ya da konuşma simgesi (avatar)
function msjAvatar(s, kucuk) {
  const k = kucuk ? ' kucuk' : '';
  if (s.grup) return '<span class="avatar vurgu' + k + '">' + ik('kullanicilar') + '</span>';
  if (s.arac) return '<span class="avatar bilgi' + k + '">' + ik('kamyon') + '</span>';
  return '<span class="avatar' + (s.sub ? ' komuta' : '') + k + '">' + esc(basHarf(s.ad)) + '</span>';
}
// Bu telefondaki yazılıp gönderilmemiş metinler: konuşma → metin
function taslaklar() {
  const t = store.get('it_taslak');
  return t && typeof t === 'object' && !Array.isArray(t) ? t : {};
}
// Konuşmanın taslağını yazar (boşsa siler)
function taslakYaz(th, v) {
  if (th == null) return;
  const t = taslaklar();
  v = String(v || '').slice(0, 2000);
  if (v.trim()) t[th] = v;
  else delete t[th];
  store.set('it_taslak', t);
}

// ---- pencere ----
// Mesajlar penceresini açar: kime verilmezse sohbet listesi, '' konvoy konuşması, '<kod>' kişiyle özel konuşma
async function msjAc(kime) {
  if (kapaliUyar('Mesajlar')) return;
  document.querySelectorAll('.ov.open').forEach(ov => {
    if (ov.id !== 'ovMsj' && (ov.id === 'msjKutu' || !ov.hasAttribute('data-kalici'))) pencereKapat(ov);
  });
  gizle($('msjOnizle'), true);
  pencereAc('ovMsj');
  if (typeof kime === 'string' && (kime === '' || MSJ_C.test(kime))) konusmaAc(kime);
  else if (MS.th != null) konusmaKapat();
  else sohbetCiz();
  kisiYenile().then(() => {
    if (!pencereAcikMi('ovMsj')) return;
    if (MS.th == null) sohbetCiz();
    else konusmaBasYaz();
  });
  await msjOku();
}
// Mesajlar penceresi açılınca yoklama ve okundu tazelemesi başlar, kapanınca durur
$('ovMsj').addEventListener('pencere:acildi', e => {
  if (e.target !== $('ovMsj')) return;
  clearInterval(MS.acikZ);
  clearInterval(MS.ogZam);
  MS.acikZ = setInterval(() => {
    if (!document.hidden && pencereAcikMi('ovMsj')) msjOku();
  }, 5000);
  MS.ogZam = setInterval(() => {
    if (!document.hidden && MS.th != null && pencereAcikMi('ovMsj')) ogYenile();
  }, 10000);
  yaz($('msjTemizY'), kurucuMu() ? 'Herkesten bütün mesajları sil' : 'Bütün mesajları temizle');
});
$('ovMsj').addEventListener('pencere:kapandi', e => {
  if (e.target !== $('ovMsj')) return;
  clearInterval(MS.acikZ);
  clearInterval(MS.ogZam);
  if (MS.th != null) konusmaKapat(true);
  msjEkranGuncelle();
});

// ---- sohbet listesi ----
// Bir sohbet satırı (konvoy, kişi ya da araç)
function sohbetSatirHTML(s, benC, tsl) {
  const son = s.son,
    ben = son && msjBenim(son, benC),
    taslak = s.th !== MS.th && tsl[s.th] && tsl[s.th].trim();
  let alt;
  if (taslak) alt = '<span class="msj-taslak">Taslak:</span> ' + esc(taslak.slice(0, 80));
  else if (son)
    alt =
      (ben ? tikHTML(tikDurum(son)) + ' ' : s.grup ? '<b>' + esc(kisaAd(msjKimAd(son, benC))) + ':</b> ' : '') +
      esc(onizleMetni(son).slice(0, 120));
  else alt = esc(s.alt);
  return (
    '<button type="button" class="satir' +
    (s.okunmamis ? ' msj-yeni' : '') +
    '" data-th="' +
    esc(s.th) +
    '">' +
    msjAvatar(s) +
    '<span class="satir-govde"><span class="satir-ad kes">' +
    (s.cev ? '<span class="nokta olumlu"></span><span class="gorunmez">Çevrimiçi: </span>' : '') +
    esc(s.ad) +
    '</span><span class="satir-alt kes">' +
    alt +
    '</span></span><span class="satir-yan"><span class="sayi">' +
    (son ? listeZamani(son.t) : '') +
    '</span>' +
    (s.okunmamis ? '<b class="rozet">' + (s.okunmamis > 99 ? '99+' : s.okunmamis) + '</b>' : '') +
    '</span></button>'
  );
}
// Arama sonucunda mesajın aranan sözcüğü çevreleyen parçası: eşleşme baştan uzaktaysa önündeki bir iki sözcükle başlar
// (dar ekranda iki satıra sığan kısımda eşleşme görünsün)
function araParca(t, qq) {
  const i = katla(t).indexOf(qq);
  let bas = i > 14 ? i - 12 : 0;
  if (bas) {
    const b = t.indexOf(' ', bas);
    if (b >= 0 && b < i) bas = b + 1;
  }
  const p = t.slice(bas, bas + 120);
  return (bas ? '…' : '') + p + (bas + 120 < t.length ? '…' : '');
}
// Boş durum kutusu
function msjBosHTML(ikon, bas, metin, dugme) {
  return '<div class="bos-durum">' + ik(ikon) + '<b>' + esc(bas) + '</b><span>' + esc(metin) + '</span>' + (dugme || '') + '</div>';
}
// Sohbet listesini çizer: süzgeç, arama (kişi + mesaj metni), boş durumlar
function sohbetCiz() {
  const el = $('msjSohbetler');
  if (!el) return;
  const kur = !!(CFG && CFG.c),
    kim = kimBilgi();
  gizle($('msjGiris'), !kur || !!kim.hesap);
  gizle($('msjSuz'), !kur);
  gizle($('msjAraK'), !kur);
  gizle($('msjTemiz'), !kur || !kim.hesap || !MS.L.length || MS.suz !== 'tum' || !!($('msjAra').value || '').trim());
  gizle($('msjYeniB'), !kur || !kim.hesap);
  document.querySelectorAll('#msjSuz [data-s]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === MS.suz)));
  if (!kur) {
    htmlYaz(
      el,
      msjBosHTML(
        'mesaj',
        'Mesajlaşma kapalı',
        'Mesajlar, aynı konvoy kurulumuna bağlı hesaplar arasında uçtan uca şifreli gider. Önce kuruluma katılıp hesabınızla giriş yapın.',
        '<button type="button" class="dugme ana" data-is="giris">Giriş yap</button>'
      )
    );
    return;
  }
  const q = ($('msjAra').value || '').trim(),
    qq = katla(q),
    benC = kim.c,
    tsl = taslaklar();
  let S = sohbetler().filter(s => !qq || katla(s.ad + ' ' + s.alt).includes(qq));
  if (MS.suz === 'konvoy') S = S.filter(s => s.grup);
  else if (MS.suz === 'bireysel') S = S.filter(s => !s.grup && (s.son || s.arac || s.cev));
  else if (MS.suz === 'okunmamis') S = S.filter(s => s.okunmamis);
  let h = S.length ? '<div class="liste">' + S.map(s => sohbetSatirHTML(s, benC, tsl)).join('') + '</div>' : '';
  if (qq) {
    const M_ = MS.L.filter(m => m.txt && katla(m.txt).includes(qq))
      .sort((a, b) => b.t - a.t)
      .slice(0, 40);
    if (M_.length)
      h +=
        '<h3 class="bolum-bas">Mesajlar · ' +
        M_.length +
        '</h3><div class="liste">' +
        M_.map(m => {
          const th = msjTh(m, benC) || '',
            ad_ = th ? kisiBilgi(th).ad : 'Konvoy – herkes',
            ben = msjBenim(m, benC);
          return (
            '<button type="button" class="satir" data-th="' +
            esc(th) +
            '" data-mid="' +
            esc(m.id) +
            '">' +
            msjAvatar(th ? { ad: ad_, sub: subayMi(ad_) } : { grup: 1 }, true) +
            '<span class="satir-govde"><span class="satir-ad kes">' +
            esc(ad_) +
            '</span><span class="satir-alt kes-2">' +
            (ben ? 'Siz: ' : !th ? esc(kisaAd(msjKimAd(m, benC))) + ': ' : '') +
            vurgula(araParca(m.txt, qq), qq) +
            '</span></span><span class="satir-yan"><span class="sayi">' +
            listeZamani(m.t) +
            '</span></span></button>'
          );
        }).join('') +
        '</div>';
    if (!h) h = msjBosHTML('ara', 'Sonuç yok', '"' + q + '" için kişi ya da mesaj bulunamadı.');
  } else if (MS.suz === 'okunmamis' && !S.length) h = msjBosHTML('okundu', 'Okunmamış mesaj yok', 'Bütün mesajları okudunuz.');
  else if (MS.suz === 'bireysel' && !S.length)
    h = kim.hesap
      ? msjBosHTML(
          'kullanici',
          'Kişiye özel sohbet yok',
          'Yeni sohbet düğmesiyle rehberden bir kişi seçin; yazdıklarınızı yalnız ikiniz görürsünüz.',
          '<button type="button" class="dugme" data-is="yeni">' + ik('kalem') + 'Yeni sohbet</button>'
        )
      : msjBosHTML(
          'kilit',
          'Kişiye özel sohbet yok',
          'Kişiye özel mesajlar uçtan uca şifrelidir; yazmak ve okumak için hesabınızla giriş yapın.'
        );
  else if (MS.suz === 'tum' && !MS.L.length && kim.hesap)
    h +=
      '<p class="dipnot msj-ipucu">Henüz mesaj yok. Herkese yazmak için “Konvoy – herkes”e, bir kişiye özel yazmak için yeni sohbet düğmesine dokunun.</p>';
  htmlYaz(el, h);
}
// Liste satırına dokunma: konuşmayı açar (mesaj arama sonucundaysa o mesaja gider)
$('msjSohbetler').addEventListener('click', e => {
  const t = e.target.closest ? e.target.closest('[data-th],[data-is]') : null;
  if (!t) return;
  if (t.dataset.is === 'giris') return hesapAc();
  if (t.dataset.is === 'yeni') return yeniSohbet();
  const q = ($('msjAra').value || '').trim(),
    mid = t.dataset.mid;
  konusmaAc(t.dataset.th);
  if (mid) thAraAc(q, mid);
});
// Süzgeç çipleri (Tümü / Konvoy / Kişiler / Okunmamış); dar ekranda kayan sırada seçilen çip görünür alana gelir
document.querySelectorAll('#msjSuz [data-s]').forEach(
  b =>
    (b.onclick = () => {
      MS.suz = b.dataset.s;
      sohbetCiz();
      try {
        b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } catch (_) {}
    })
);
$('msjAra').addEventListener('input', () => {
  clearTimeout(MS.araZ);
  MS.araZ = setTimeout(sohbetCiz, 150);
});
$('msjYeniB').onclick = () => yeniSohbet();
$('msjTemiz').addEventListener('click', () => msjTemizle());
$('msjGirisB').addEventListener('click', () => hesapAc());

// ---- kime seçimi (gizli): açık konuşmanın alıcısı; msjGonder(metin) kime verilmeden çağrılırsa buradan okunur ----
// Mesaj yazılabilen kişileri seçim listesine yazar
function kimeListesi() {
  const sel = $('msjKime');
  if (!sel) return;
  const v = sel.value;
  sel.innerHTML =
    '<option value="">Konvoy – herkes</option>' +
    Object.keys(MS.kisi)
      .map(c => '<option value="' + esc(c) + '">' + esc(kisiBilgi(c).ad) + '</option>')
      .join('');
  kimeSec(v);
}
// Seçim listesinde konuşmanın alıcısını seçer (listede yoksa ekler)
function kimeSec(c) {
  const sel = $('msjKime');
  if (!sel) return;
  c = c || '';
  if (c && !sel.querySelector('option[value="' + CSS.escape(c) + '"]')) {
    const o = document.createElement('option');
    o.value = c;
    o.textContent = kisiBilgi(c).ad;
    sel.append(o);
  }
  sel.value = c;
}

// ---- ekran güncelleme: veri değişince (okuma, gönderme, silme) görünen her yer tek yerden tazelenir ----
// Açık görünümü, ana ekran şeridini (rozetlerle) ve komutan kartını günceller
function msjEkranGuncelle() {
  const acik = pencereAcikMi('ovMsj');
  if (acik && MS.th != null && !document.hidden) msjGorTum();
  if (acik) {
    if (MS.th != null) konusmaCiz();
    else sohbetCiz();
  }
  msjSerit();
  kmtCevapYaz();
}
// Görünen her yerin okunmamış rozeti: alttaki Mesajlar, ana ekran şeridi
function msjRozet(n) {
  n = +n || 0;
  rozetYaz('anMesaj', n);
  const y = $('msjYeni');
  if (y) {
    rozetYaz(y.parentNode, n);
    gizle(y, !n);
  }
}
// Mesajlar ekranını yeniden çizer (açık görünüm: konuşma ya da sohbet listesi)
function msjCiz() {
  if (MS.th != null) konusmaCiz();
  else sohbetCiz();
}
// Açık konuşmanın mesajlarını görüldü sayar ve okundu bilgisini yazar (Mesajlar açık ve uygulama görünürken)
function msjGorTum() {
  if (MS.th == null) return;
  msjGorEkle(
    thMesajlari(MS.th)
      .filter(m => !m.bekliyor)
      .map(m => m.id)
  );
  ogIsaretle(MS.th);
}
