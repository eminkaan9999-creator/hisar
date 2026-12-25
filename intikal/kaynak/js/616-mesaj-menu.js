// ===== Mesajlaşma · mesaj menüsü (#msjMenu: yanıtla, kopyala, sabitle, bilgi, yeniden dene, sil) ve mesaj bilgisi (#ovMsjBilgi) =====

// Balona uzun basınca (ya da sağ tıklayınca) mesajın menüsünü açar; seçenekler mesaja göre görünür
function msjMenu(m) {
  if (!m) return;
  const benC = kimBilgi().c,
    ben = msjBenim(m, benC),
    gercek = MSJ_ID.test(m.id || ''),
    p = MS.th != null ? pinOf(MS.th) : null,
    L_ = $('msjMenuL'),
    s = is => L_.querySelector('[data-is="' + is + '"]'),
    oz = onizleMetni(m);
  MS.menuM = m;
  yaz($('msjMenuAlt'), msjKimAd(m, benC) + ' · ' + sonGorulme(m.t));
  yaz($('msjMenuOn'), oz.length > 200 ? oz.slice(0, 200) + '…' : oz);
  gizle(s('yanitla'), !gercek || !!m.bekliyor || MS.th == null || !kimBilgi().hesap);
  gizle(s('kopyala'), !m.txt);
  gizle(s('sabitle'), !gercek || !!m.bekliyor || MS.th == null || !kimBilgi().hesap);
  yaz(s('sabitle').querySelector('[data-ad]'), p && p.pin === m.id ? 'Sabitlemeyi kaldır' : 'Sabitle');
  gizle(s('bilgi'), !(ben && gercek && !m.bekliyor));
  gizle(s('yeniden'), !(m.bekliyor && m.hata));
  yaz(s('sil').querySelector('[data-ad]'), m.bekliyor ? 'Gönderme, sil' : gercek && (ben || kurucuMu()) ? 'Herkesten sil' : 'Benden gizle');
  pencereAc('msjMenu');
}
$('msjMenuL').addEventListener('click', e => {
  const b = e.target.closest('[data-is]'),
    m = MS.menuM;
  if (!b || !m) return;
  pencereKapat('msjMenu');
  MS.menuM = null;
  const is = b.dataset.is;
  if (is === 'yanitla') yanitla(m);
  else if (is === 'kopyala') msjKopyala(m.txt);
  else if (is === 'sabitle' && MS.th != null) {
    const p = pinOf(MS.th);
    pinYaz(MS.th, p && p.pin === m.id ? '' : m.id);
  } else if (is === 'bilgi') msjBilgi(m);
  else if (is === 'yeniden') kuyrukYenidenDene(m.id);
  else if (is === 'sil') msjSil(m);
});
// Metni panoya kopyalar (pano izni yoksa gizli alan üzerinden)
async function msjKopyala(t) {
  t = String(t || '');
  if (!t) return;
  try {
    await navigator.clipboard.writeText(t);
    toast('Kopyalandı');
    return;
  } catch (_) {}
  const a = document.createElement('textarea');
  a.className = 'msj-gizli-alan';
  a.value = t;
  a.setAttribute('readonly', '');
  document.body.append(a);
  a.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (_) {}
  a.remove();
  toast(ok ? 'Kopyalandı' : 'Kopyalanamadı');
}

// ---- mesaj bilgisi: kim okudu, kime ulaştı ----
// Okundu bilgisi listesinin bir satırı
function mbSatir(c, x, durum) {
  const ad_ = adDuzelt(x && x.ad) || kisiBilgi(c).ad;
  return (
    '<div class="satir"><span class="avatar kucuk' +
    (subayMi(ad_) ? ' komuta' : '') +
    '">' +
    esc(basHarf(ad_)) +
    '</span><span class="satir-govde"><span class="satir-ad kes">' +
    esc(ad_) +
    '</span><span class="satir-alt kes">' +
    esc((durum ? durum + ' · ' : '') + (x && x.st ? 'son görülme ' + sonGorulme(x.st) : 'görülme bilgisi yok')) +
    '</span></span></div>'
  );
}
// Kendi mesajımın bilgisi: özel mesajda alıcının durumu, konvoy mesajında okuyanlar ve okumayanlar
async function msjBilgi(m) {
  if (!m) return;
  // mesaj ve gönderim zamanı hemen görünür; okuyanlar listesi okundu bilgisi gelince yazılır (son açılan mesaj geçerlidir)
  const n = (msjBilgi.n = (msjBilgi.n || 0) + 1),
    ust = d =>
      '<div class="sohbet msj-mb-on"><div class="balon giden"><p class="msj-metin">' +
      esc(onizleMetni(m)) +
      '</p><span class="balon-alt"><time>' +
      hm(m.t) +
      '</time>' +
      tikHTML(d) +
      '</span></div></div><p class="dipnot">Gönderildi: ' +
      esc(new Date(m.t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) +
      '</p>';
  pencereAc('ovMsjBilgi');
  htmlYaz($('mbIc'), ust(tikDurum(m)) + '<p class="dipnot">Okundu bilgisi alınıyor…</p>');
  await ogYenile();
  if (msjBilgi.n !== n || !pencereAcikMi('ovMsjBilgi')) return;
  const d = tikDurum(m);
  let h = ust(d);
  if (m.to && m.to.c) {
    h +=
      '<h3 class="bolum-bas">Alıcı</h3><div class="liste yalin">' +
      mbSatir(m.to.c, kendi(MS.og, m.to.c), d === 3 ? 'Okundu' : d === 2 ? 'Cihazına ulaştı, henüz okumadı' : 'Gönderildi') +
      '</div>';
  } else {
    const U = ogUyeler(),
      ok = U.filter(([c, x]) => (+x.og[''] || 0) >= (m.ot || m.t)),
      ok2 = U.filter(([c, x]) => (+x.og[''] || 0) < (m.ot || m.t));
    h +=
      '<h3 class="bolum-bas">Okuyanlar · ' +
      ok.length +
      '</h3>' +
      (ok.length
        ? '<div class="liste yalin">' + ok.map(([c, x]) => mbSatir(c, x, '')).join('') + '</div>'
        : '<p class="dipnot">Henüz okuyan yok.</p>') +
      '<h3 class="bolum-bas">Henüz okumayanlar · ' +
      ok2.length +
      '</h3>' +
      (ok2.length
        ? '<div class="liste yalin">' + ok2.map(([c, x]) => mbSatir(c, x, '')).join('') + '</div>'
        : '<p class="dipnot">Herkes okudu.</p>') +
      '<p class="dipnot">Yalnız okundu bilgisi gönderen güncel sürümdeki hesaplar sayılır.</p>';
  }
  htmlYaz($('mbIc'), h);
}
