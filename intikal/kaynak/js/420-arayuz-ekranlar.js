// ===== Planlar ve araçlar penceresi (#ovPlan): plan listesi, plan düzenleyici, haritadan nokta seçme, önizleme, uygulama =====
// Liste görünümü: #plSabit (güzergah / planlar geçişi) görünür, alt çubuk gizli. Düzenleyici: #plIc bir kez kurulur, sonra yalnız
// değişen parça (noktalar, araçlar, toplam) yeniden çizilir; yazılan alanlara dokunulmaz.

// Planlar penceresini açar: liste hemen çizilir, planlar arka planda okunur
function plAc() {
  PL.ak = null;
  PL.kirli = false;
  plGorunum(false);
  plListe();
  pencereAc('ovPlan');
  plYukle();
}
// Planları sunucudan okur; liste görünümündeyse yeniden çizer
async function plYukle() {
  PL.durum = 'yukleniyor';
  if (!PL.ak) plListe();
  const ok = await plOku();
  PL.durum = ok === false ? 'hata' : '';
  if (!PL.ak && pencereAcikMi('ovPlan')) plListe();
}
// Pencerenin görünümünü değiştirir: düzenleyici (true) ya da liste (false)
function plGorunum(duzen) {
  gizle($('plSabit'), duzen || PTS.length < 2); // güzergah silindiyse (155) geçilecek sayfa yok
  gizle($('plAlt'), !duzen);
  yaz($('plBaslik'), duzen ? (PL.L.some(x => x.id === PL.ak.id) ? 'Planı düzenle' : 'Yeni plan') : 'Planlar ve araçlar');
}
// Plan kartının alt satırı: nokta, araç, personel, kaydeden, tarih (olmayan yazılmaz)
function plOzet(p) {
  const t = plToplam(p);
  return [
    p.n.length + ' nokta',
    p.a.length ? p.a.length + ' araç' : '',
    t.top ? t.top + ' personel' : '',
    p.kim && p.kim.ad ? p.kim.ad : '',
    p.t ? new Date(p.t).toLocaleDateString('tr-TR') : ''
  ]
    .filter(Boolean)
    .join(' · ');
}
// Planlar'ın listesi ekrandaysa yeniden çizilir
const plListeTaze = () => !PL.ak && pencereAcikMi('ovPlan') && plListe();
// Kart başındaki sil düğmesi
const plSilIk = (is, ad) =>
  '<button type="button" class="dugme-ik tehlike" data-is="' + is + '" aria-label="' + esc(ad) + ': sil">' + ik('cop') + '</button>';
// Kayıtlı planın kartı
const plKartYaz = p =>
  '<article class="kart" data-id="' +
  esc(p.id) +
  '"><div class="kart-bas"><span class="satir-ik">' +
  ik(p.hz ? 'kivilcim' : 'harita') +
  '</span><h3 class="kart-ad">' +
  esc(p.ad) +
  '<small>' +
  esc(plOzet(p)) +
  '</small></h3>' +
  plSilIk('plSilK', p.ad) +
  '</div><div class="eylemler">' +
  '<button type="button" class="dugme kucuk" data-is="plAcB">Düzenle</button>' +
  '<button type="button" class="dugme kucuk" data-is="plUygulaB">Uygula</button>' +
  '<button type="button" class="dugme olumlu kucuk" data-is="plBaslatB">' +
  ik('oynat') +
  'Başlat</button></div></article>';
/* Liste görünümünü çizer: yeni plan, kaydedilmemiş taslak, aktif güzergah, kayıtlı planlar ve kendiliğinden kaydedilen eski güzergahlar
   (yükleniyor / hata / boş durumlarıyla) */
function plListe() {
  const h = ['<div class="eylemler"><button type="button" class="dugme ana" data-is="plYeniB">' + ik('arti') + 'Yeni plan</button></div>'];
  PL.taslaklar.forEach((p, i) =>
    h.push(
      '<div class="bildiri uyari ub-4">' +
        ik('kalem') +
        '<div><b>Kaydedilmemiş plan:</b> ' +
        esc(p.ad || 'Yeni plan') +
        '<div class="eylemler ub-2"><button type="button" class="dugme kucuk" data-is="plTaslakAt" data-i="' +
        i +
        '">Bırak</button><button type="button" class="dugme ana kucuk" data-is="plTaslakAc" data-i="' +
        i +
        '">Devam et</button></div></div></div>'
    )
  );
  const uclar = PTS && PTS.length > 1 ? intikalUclar(yon === 'G' ? PTS : PTS.slice().reverse()) : null; // gidilen yönde
  if (uclar)
    h.push(
      '<article class="kart olumlu ub-4"><div class="kart-bas"><span class="satir-ik olumlu">' +
        ik('rota') +
        '</span><h3 class="kart-ad">' +
        esc(uclar.join(' → ')) +
        '<small>Aktif güzergah · ' +
        PTS.length +
        ' nokta · ' +
        (yon === 'G' ? 'Gidiş' : 'Dönüş') +
        '</small></h3>' +
        (gzSilinir() ? plSilIk('plAkSil', 'Aktif güzergah') : '') +
        '</div><div class="izgara-2">' +
        '<button type="button" class="dugme kucuk" data-is="plAkGor">' +
        ik('harita') +
        'Haritada gör</button><button type="button" class="dugme kucuk" data-is="plAkDz">' +
        ik('kalem') +
        'Düzenle</button><button type="button" class="dugme kucuk" data-is="plAkTers">' +
        ik('degistir') +
        'Dönüş planı</button><button type="button" class="dugme kucuk" data-is="plAkKay">' +
        ik('kaydet') +
        'Plana kaydet</button></div></article>'
    );
  const bit = PL.L.filter(plOtoMu),
    kay = PL.L.filter(p => !plOtoMu(p));
  if (kay.length || !bit.length || PL.durum === 'hata')
    h.push('<div class="bolum-bas"><h3>Kayıtlı planlar</h3><span class="dipnot">' + (kay.length || '') + '</span></div>');
  if (PL.durum === 'hata' && PAYSIZ)
    h.push(
      '<div class="bildiri">' +
        ik('kilit') +
        '<div>' +
        (ORNEK ? 'Örnek sürüşte' : 'Kapalı intikalde') +
        ' kayıtlı planlar görünmez.</div></div>'
    );
  else if (PL.durum === 'hata')
    h.push(
      '<div class="bildiri uyari">' +
        ik('wifi-yok') +
        '<div>Planlar alınamadı. Bağlantıyı kontrol edin.</div><button type="button" class="dugme sessiz kucuk" data-is="plYukle">Yeniden dene</button></div>'
    );
  if (kay.length) h.push('<div class="yigin dar' + (PL.durum === 'hata' ? ' ub-3' : '') + '">' + kay.map(plKartYaz).join('') + '</div>');
  if (bit.length)
    h.push(
      '<div class="bolum-bas"><h3>Eski güzergahlar</h3><button type="button" class="dugme sessiz tehlike kucuk" data-is="plEskiSil">Hepsini sil</button></div><div class="yigin dar">' +
        bit.map(plKartYaz).join('') +
        '</div>'
    );
  if (!PL.L.length && PL.durum === 'yukleniyor')
    h.push('<div class="bos-durum"><span class="donen" aria-hidden="true"></span>Planlar yükleniyor…</div>');
  else if (!PL.L.length && PL.durum !== 'hata')
    h.push(
      '<div class="bos-durum">' +
        ik('klasor') +
        '<b>Kayıtlı plan yok</b>Biten intikallerin güzergahı buraya kendiliğinden gelir, bir ay sonra silinir.</div>'
    );
  htmlYaz($('plIc'), h.join(''));
}
// Düzenleyiciyi açar (pencere kapalıysa açılır). Noktası bozuk olanlar alınmaz.
function plDuzen(p) {
  const n0 = (p.n || []).length;
  p.n = (p.n || []).filter(x => x && Array.isArray(x.ll) && gzSayi(x.ll[0], 90) && gzSayi(x.ll[1], 180));
  p.a = Array.isArray(p.a) ? p.a : [];
  if (p.n.length < n0) toast('Konumu bilinmeyen ' + (n0 - p.n.length) + ' nokta plana alınmadı');
  PL.ak = p;
  PL.kirli = !!p._taslak;
  delete p._taslak;
  // öbür telefonların arada yaptığı değişiklik buna göre ayırt edilir (410 plKaydet)
  const kayitli = PL.L.find(x => x.id === p.id);
  PL.taban = p._tb || (kayitli ? plKopya(kayitli) : null);
  delete p._tb;
  plGorunum(true);
  plCiz();
  pencereAc('ovPlan');
  plOnizle();
}
// Düzenleyiciyi kurar (pencere başına bir kez; sonra parçalar ayrı ayrı güncellenir)
function plCiz() {
  const p = PL.ak,
    el = $('plIc');
  el._hy = null;
  el.innerHTML =
    '<div class="form"><label class="alan"><span class="alan-ad">Plan adı</span><input class="girdi" id="plAd" maxlength="160" autocomplete="off" enterkeyhint="done" value="' +
    esc(p.ad || '') +
    '"></label><label class="alan"><span class="alan-ad">İntikalin konusu <small>(isteğe bağlı)</small></span><input class="girdi" id="plOlay" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="' +
    esc(p.n.length > 1 ? intikalAdi(p.n.map(x => ['', '', x.ad, '', x.ll[0], x.ll[1]])) : 'ör. Atış faaliyeti kapsamında intikal') +
    '" value="' +
    esc(p.olay || '') +
    '"><span class="alan-not">Bilgi notunda OLAY olarak yazılır; boş bırakılırsa güzergahtan otomatik yazılır.</span></label></div>' +
    '<div class="bolum-bas"><h3>Güzergah</h3><span class="dipnot" id="plKm"></span></div>' +
    '<div class="girdi-kap gzr-ara">' +
    ik('ara') +
    '<input class="girdi" id="plAra" placeholder="Durak ekle: il, ilçe, köy, tesis…" aria-label="Plana eklenecek durağı ara" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search">' +
    '<button type="button" class="dugme kucuk" id="plAraB">Ara</button></div>' +
    '<div id="plSonuc" class="gzr-sonuc" aria-live="polite"></div>' +
    '<button type="button" class="dugme tam ub-3" data-is="plBurada">' +
    ik('konumum') +
    'Bulunduğum yerden başla (YÇN)</button>' +
    '<button type="button" class="dugme tam ub-3" id="plHarita">' +
    ik('hedef') +
    'Haritaya dokunarak ekle</button>' +
    '<div id="plNok" class="ub-3"></div>' +
    '<div class="liste ub-3"><label class="satir"><span class="satir-govde"><span class="satir-ad">Konaklama</span><span class="satir-alt">Gece kalınacak yer</span></span><select class="girdi dar" id="plKonak"></select></label></div>' +
    '<div class="bolum-bas"><h3>Araçlar</h3><span class="dipnot" id="plArSay"></span></div>' +
    '<p class="dipnot">Bilgi notundaki <b>Konvoy Komutanı</b> ve <b>Araç Komutanı</b> bölümleri bu listeden yazılır: ilk araç konvoy komutanı, sonraki her araç için bir araç komutanı. Boş bıraktığınız yer notta boşluk olarak çıkar; notun üstündeki <b>Doldur</b> ile sonradan da yazabilirsiniz.</p>' +
    '<div id="plAr" class="yigin ub-3"></div>' +
    '<button type="button" class="dugme tam ub-3" id="plAracEkle">' +
    ik('arti') +
    'Araç ekle</button>' +
    '<div class="kart ub-4" id="plTop"></div>' +
    '<div class="eylemler ub-6" id="plEylem" hidden></div>';
  PL.ara = yerAra($('plAra'), $('plSonuc'), (ll, ad) => plNoktaEkle(ll, ad));
  gzrSiralama($('plNok'), (i, j) => {
    const L_ = PL.ak && PL.ak.n;
    if (!L_) return;
    L_.splice(j, 0, L_.splice(i, 1)[0]);
    PL.kirli = true;
    plNokCiz();
    plOnizle();
  });
  plNokCiz();
  plArCiz();
  plEylemCiz();
  try {
    el.closest('.p-govde').scrollTop = 0;
  } catch (_) {}
}
// Kayıtlı planın alt düğmeleri (dönüş planı, planı sil); plan ilk kez kaydedilince de görünür
function plEylemCiz() {
  const el = $('plEylem');
  if (!el || !PL.ak) return;
  const kayitli = PL.L.some(x => x.id === PL.ak.id);
  htmlYaz(
    el,
    kayitli
      ? '<button type="button" class="dugme" data-is="plTersB">' +
          ik('degistir') +
          'Dönüş planı</button><button type="button" class="dugme sessiz tehlike" data-is="plSilB">' +
          ik('cop') +
          'Planı sil</button>'
      : ''
  );
  gizle(el, !kayitli);
}
// Plan noktasının kodu (sıraya göre)
function plKod(i, N_) {
  return i === 0 ? 'YÇN' : i === N_ - 1 ? 'YBN' : 'YKN-' + i;
}
// Nokta listesini çizer (hepsi sürüklenir ve silinir)
function plNokCiz() {
  const L_ = PL.ak.n;
  $('plNok').innerHTML = L_.length
    ? gzrSatirlar(
        L_.map((x, i) => ({ kod: plKod(i, L_.length), ad: x.ad, sil: true })),
        'pl'
      )
    : '<p class="dipnot">Henüz nokta yok. Başlangıçtan bitişe sırayla ekleyin.</p>';
  gzrKonakYaz(
    $('plKonak'),
    L_.map((x, i) => ({ kod: plKod(i, L_.length), ad: x.ad, kon: x.m === 2 }))
  );
}
// Araç kartlarını ve toplamı çizer
function plArCiz() {
  const p = PL.ak,
    say = (a, k) => esc(a[k] === 0 ? '0' : a[k] || '');
  $('plAr').innerHTML = p.a
    .map((a, i) => {
      const kk = i === 0,
        ad = kk ? 'Konvoy komutanı aracı' : 'Araç ' + (i + 1),
        g = (f, etiket, ek) =>
          '<label class="alan"><span class="alan-ad">' +
          etiket +
          '</span><input class="girdi" data-f="' +
          f +
          '" data-i="' +
          i +
          '" ' +
          ek +
          '></label>';
      return (
        '<article class="kart plan-arac" data-i="' +
        i +
        '"><div class="kart-bas"><h3 class="kart-ad">' +
        ad +
        '<small class="plan-arac-say">' +
        plAracSay(a) +
        '</small></h3><button type="button" class="dugme-ik tehlike" data-is="plAracSil" data-i="' +
        i +
        '" aria-label="' +
        ad +
        ': çıkar">' +
        ik('cop') +
        '</button></div><div class="form"><div class="izgara-2">' +
        g(
          'plaka',
          'Plaka',
          'maxlength="40" autocomplete="off" autocapitalize="characters" enterkeyhint="next" placeholder="06 ABC 123" value="' +
            esc(a.plaka || '') +
            '"'
        ) +
        '<label class="alan"><span class="alan-ad">Araç tipi</span><select class="girdi" data-f="tip" data-i="' +
        i +
        '">' +
        // tip seçilmemişse "Seçilmedi" (otobüs sayılmaz); listede olmayan eski değer korunur (bilgi notundaki gibi, 340)
        '<option value="">Seçilmedi</option>' +
        TIPLER.map(x => '<option' + (x === a.tip ? ' selected' : '') + '>' + esc(x) + '</option>').join('') +
        (a.tip && !TIPLER.includes(a.tip) ? '<option selected>' + esc(a.tip) + '</option>' : '') +
        '</select></label></div>' +
        g(
          'kom',
          kk ? 'Konvoy komutanı' : 'Araç komutanı',
          'maxlength="160" autocomplete="off" enterkeyhint="next" placeholder="Rütbe, ad SOYAD" value="' + esc(a.kom || '') + '"'
        ) +
        g(
          'tel',
          'Telefon',
          'type="tel" inputmode="tel" maxlength="40" autocomplete="off" enterkeyhint="next" value="' + esc(a.tel || '') + '"'
        ) +
        '<div class="plan-sayilar">' +
        [
          ['sb', 'Sb.'],
          ['asb', 'Asb.'],
          ['uzm', 'Uzm. Çvş.'],
          ['er', 'Söz. Er']
        ]
          .map(([f, e]) => g(f, e, 'inputmode="numeric" maxlength="4" autocomplete="off" enterkeyhint="next" value="' + say(a, f) + '"'))
          .join('') +
        '</div></div>' +
        (a._not ? '<p class="dipnot ub-2 plan-arac-not">' + esc(a._not) + '</p>' : '') +
        '</article>'
      );
    })
    .join('');
  yaz($('plArSay'), p.a.length ? p.a.length + ' araç' : '');
  plTopCiz();
}
// Aracın personel yazısı
function plAracSay(a) {
  const s = plSay(a);
  return 'Bu araçta ' + (s.sb + s.asb + s.uzm + s.er) + ' personel';
}
// Konvoy beyanı (toplam) kartını yazar
function plTopCiz() {
  const t = plToplam(PL.ak);
  htmlYaz(
    $('plTop'),
    '<h3 class="kart-ad">Konvoy beyanı<small>Toplam ' +
      t.top +
      ' personel</small></h3><dl class="veri ub-3">' +
      [
        ['Sb.', t.sb],
        ['Asb.', t.asb],
        ['Uzm. Çvş.', t.uzm],
        ['Söz. Er', t.er]
      ]
        .map(([e, v]) => '<div><dt>' + e + '</dt><dd>' + v + '</dd></div>')
        .join('') +
      '</dl>'
  );
}
// Plana nokta ekler (sona); haritadan seçme kipinde liste pencere açılınca çizilir
function plNoktaEkle(ll, ad) {
  const p = PL.ak;
  if (!p) return;
  ad = String(ad || 'Yeni nokta').slice(0, 80);
  p.n.push({ ad, ll: [+(+ll[0]).toFixed(5), +(+ll[1]).toFixed(5)] });
  PL.kirli = true;
  if (!PL.ekle) {
    plNokCiz();
    toast(ad + ' eklendi (' + (p.n.length === 1 ? 'YÇN' : 'nokta ' + p.n.length) + ')');
  }
  plOnizle();
}
// Haritaya dokunarak nokta ekleme kipi: pencere kapanır, üst bant görünür; "Bitir" ya da geri tuşu pencereye döndürür
function plHaritaMod() {
  if (!PL.ak) return;
  PL.ekle = true;
  PL.bantMetin = 'Haritaya dokunun: dokunduğunuz yer plana sıradaki nokta olarak eklenir · ' + PL.ak.n.length + ' nokta';
  pencereKapat('ovPlan');
  geriEkle('plHarita', plHaritaBitir);
  gzrBantTazele();
  try {
    map.setView(map.getCenter(), Math.max(map.getZoom(), 7));
  } catch (_) {}
}
// Haritadan nokta ekleme kipini bitirir, düzenleyiciye döner
function plHaritaBitir() {
  if (!PL.ekle) return;
  PL.ekle = false;
  PL.bantMetin = '';
  geriSil('plHarita');
  gzrBantTazele();
  if (!PL.ak) return;
  pencereAc('ovPlan');
  plNokCiz();
  plOnizle();
}
// Haritaya dokunulan yeri plana ekler (ad: yakındaki yerleşim)
async function plHaritadanEkle(ll, adi) {
  const p = PL.ak;
  const ad =
    adi || ((await yerAdi(ll, 12, ['town', 'city', 'county', 'village'])) || 'Nokta ' + (p.n.length + 1)).replace(/ (İlçesi|Merkez)$/, '');
  if (PL.ak !== p) return;
  plNoktaEkle(ll, ad);
  PL.bantMetin = 'Eklendi: ' + ad + ' · ' + p.n.length + ' nokta';
  gzrBantTazele();
}
// Önizleme katmanını kaldırır
function plTemizle() {
  clearTimeout(PL.osrmZ);
  PL.osrm = null;
  try {
    if (PL.ly) map.removeLayer(PL.ly);
  } catch (_) {}
  PL.ly = null;
}
// Önizleme: noktalar hemen, yollara oturan güzergah (yol servisi) kısa bekletmeyle çizilir; süre ve uzunluk yazılır
function plOnizle() {
  const p = PL.ak;
  plTemizle();
  PL.km = '';
  yaz($('plKm'), '');
  if (!p || !p.n.length) return;
  try {
    PL.ly = L.layerGroup().addTo(map);
    const N_ = p.n.length;
    p.n.forEach((x, i) =>
      L.marker(x.ll, {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: '',
          iconSize: [0, 0],
          html:
            '<div class="isaret plan-isaret' +
            (i === N_ - 1 && N_ > 1 ? ' varis' : '') +
            '"><i></i><span class="isaret-ad"><em>' +
            plKod(i, N_) +
            '</em>' +
            esc(x.ad) +
            '</span></div>'
        })
      }).addTo(PL.ly)
    );
  } catch (_) {}
  if (p.n.length < 2) return;
  // yola çıkarken seçilen yol (394) kayıtlıysa önizleme de o yoldan geçer
  const Q = scSira(
      p.n.map(x => [+x.ll[0], +x.ll[1]]),
      p.yol
    ),
    ks = Q.map(q => q[1].toFixed(5) + ',' + q[0].toFixed(5)).join(';');
  PL.osrm = ks;
  PL.osrmZ = setTimeout(async () => {
    try {
      // güvenli modda yol servisine istek gitmez (001): yol telefonda hesaplanır (515); servis yanıt vermeyince de öyle (v262)
      let j = null;
      if (await yolServisVar())
        for (const y of Q.length > p.n.length ? ['&bearings=' + Q.map(q => (q[2] == null ? '' : q[2] + ',45')).join(';'), ''] : [''])
          try {
            j = await gzrGetir(disAdres('yol') + 'route/v1/driving/' + ks + '?overview=simplified&geometries=geojson' + y, 10000);
            break;
          } catch (e) {
            if (yolServisSustu(e)) break;
          }
      if (yaGerek(j) && (GUV || (await syAgVar()))) j = await yaYol(Q, { yon: Q.map(q => q[2]) });
      const rt = j && j.routes && j.routes[0];
      if (PL.osrm !== ks || !PL.ly || !rt || !rt.geometry || !Array.isArray(rt.geometry.coordinates)) return;
      const renk = getComputedStyle(document.documentElement).getPropertyValue('--altin').trim();
      L.polyline(
        rt.geometry.coordinates.map(c => [c[1], c[0]]),
        Object.assign({ weight: 4, opacity: 0.9, dashArray: '8 6', interactive: false }, renk ? { color: renk } : {})
      ).addTo(PL.ly);
      const km_ = Math.round(rt.distance / 1000),
        dk = Math.round(tarifSuresi(rt) / 60);
      PL.km = '~' + km_ + ' km · ~' + (dk >= 60 ? Math.floor(dk / 60) + ' sa ' : '') + (dk % 60) + ' dk';
      p.km = km_;
      yaz($('plKm'), PL.km);
      if (PL.ekle) gzrBantTazele();
    } catch (_) {}
  }, 400);
}
// Planı uygular: güzergah ve bilgi notu bu plana göre baştan kurulur, ilerleme sıfırlanır, bütün telefonlara gönderilir, uygulama
// yenilenir. sessiz: soru sorulmaz (hızlı konvoy ve plandan başlatma kendi sorusunu sorar).
async function plUygula(p, sessiz) {
  if (watchId != null) {
    toast('Önce süren intikali durdurun');
    return;
  }
  if (!p || !Array.isArray(p.n) || p.n.length < 2) {
    toast('Planda en az iki nokta olmalı');
    return;
  }
  // yoldaki konvoyun güzergahı, geçişleri ve notu değişmez: plan, o intikal bitince yüklenir (150 gzMesgul)
  let b = sessiz ? null : await cikisBaskaYurutuyor();
  if (b === undefined && konvoyCanli() && !CS.baskaYol) b = { o: { iid: gzIid() } }; // çekim yok, ama yoldaki konvoy bu telefonda izleniyordu
  const yolda = b && !gzSilik() && gzIid() === (+b.o.iid || 0) ? gzKendi() : null;
  if (!sessiz) {
    if (
      !(await onay(
        '"' + p.ad + '" uygulansın mı?',
        b
          ? (b.o.sad || 'Başka bir telefon') + ' şu an yolda. Onun intikali değişmez; bu plan, o intikal bitince telefonlara yüklenir.'
          : 'Güzergah ' +
              p.n.length +
              ' noktaya, araç ve personel bilgileri bu plana göre değişir; gidiş ve dönüş ilerlemesi sıfırlanır.' +
              (gecilen.size
                ? gcKalir()
                  ? ' Son intikalin raporu ve notu Geçmiş intikaller’de kalır.'
                  : ' Son intikalin geçiş saatleri silinir.'
                : ''),
        { evet: 'Uygula' }
      ))
    )
      return;
  }
  const P = plPts(p.n);
  dzKodla(P);
  const t = plToplam(p);
  /* bilgi notu bu intikal için baştan kurulur: yalnız plana yazılanlar gelir, yazılmayan yer boş kalır; önceki intikalden (olay yeri dışında) hiçbir bilgi taşınmaz */
  const n = { y: (CFG.n && CFG.n.y) || '' };
  {
    const A = (p.a || []).map(a => ({
        plaka: nbS(a.plaka).toLocaleUpperCase('tr'),
        tip: nbS(a.tip),
        kom: nbS(a.kom),
        tel: nbS(a.tel)
      })),
      say = (p.a || []).some(a => ['sb', 'asb', 'uzm', 'er'].some(k => nbS(a[k]) !== ''));
    nbYeniYaz(
      n,
      {
        konu: p.olay,
        arac: A,
        per: p.hz
          ? { sb: '', asb: '', uzm: '', er: '', top: t.top ? String(t.top) : '' }
          : say
            ? { sb: String(t.sb), asb: String(t.asb), uzm: String(t.uzm), er: String(t.er), top: '' }
            : nbBosVeri().per
      },
      null,
      P
    );
  }
  if (p.hz) n.hz = 1; // hızlı konvoy izin beklemeden kurulur: araçları "izinsiz hareket" sayılmaz (670)
  if (scOku(p.yol)) {
    // yola çıkarken seçilen yol (394)
    const Y = scDagit(
      P.map(x => [x[4], x[5]]),
      p.yol
    );
    n.gy = Y ? { S: p.yol, Y } : { S: p.yol };
  }
  /* bu telefon o konvoyu izliyor: izleme bölünmez, plan burada da bekler (v259: yarınki plan yüklenince izlenen konvoy ekrandan kalkıyor,
     yürütenin telefonu kilitliyse geri gelmiyordu) */
  if (yolda && CS.izle) {
    const pv = gzSurum();
    n.iid = n.nv = pv;
    gzBekleyenYaz({ pv, pts: P, n });
    GZ.uyarilan = pv;
    if (pencereAcikMi('ovPlan')) pencereKapat('ovPlan');
    // gidemediyse sonraki okumada kendiliğinden gönderilir (150 gzBekleyenKoru)
    const ok = await gzGonder(gzOncEkle(GZ.bekKayit, yolda));
    return toast('Plan hazır: ' + (ok ? '' : 'bağlantı gelince gönderilecek, ') + 'yoldaki intikal bitince telefonlara yüklenecek');
  }
  gcBak(1); // önceki intikalin raporu Geçmiş intikaller'de kalır (205)
  store.del('it_arsiv');
  setTimeout(() => {
    try {
      arsivUygula();
    } catch (_) {}
  }, 500);
  CFG.n = n;
  CFG.p = P;
  CFG.po = {};
  CFG.i = {};
  CFG.pv = gzSurum();
  n.iid = n.nv = CFG.pv;
  store.set('it_cfg', CFG);
  store.set('it_yon', 'G');
  // hızlı konvoyun çıkışı bulunulan yerdir (392)
  ycnKoy([P[0][4], P[0][5]], p.hz ? 'ben' : '', Date.now() - (p.t || Date.now()) > 12 * 3600e3, p.dog);
  NB.kirli = false;
  store.del('it_nbKirli');
  ['G', 'D'].forEach(y => {
    store.set('it_s_' + y, null);
    store.set('it_iz_' + y, []);
    store.set('it_tn2_' + y, 0);
  });
  syBirak();
  /* gönderilemezse bekleyen olarak işaretli kalır: yenilenen uygulama bağlantı gelince yeniden gönderir */
  gzBekleYaz(CFG.pv);
  if (sessiz) toast('Konvoy hazırlanıyor…');
  if (await gzGonder(gzOncEkle({ pv: CFG.pv, pts: P, n }, yolda))) gzBekleYaz(0);
  if (!sessiz) toast('Plan uygulandı, uygulama yenileniyor…');
  if (pencereAcikMi('ovPlan')) pencereKapat('ovPlan');
  setTimeout(() => yenile(), 900);
}

// ---- Bağlantılar (pencere başına tek dinleyici) ----
// Plan kartından planı bulur
const plKart = b => {
  const k = b.closest('[data-id]');
  return k && PL.L.find(x => x.id === k.dataset.id);
};
// Bir planı düzenlemek için kopyalar (kaydedilmeden yapılan değişiklik listedekini bozmasın)
const plKopya = p => JSON.parse(JSON.stringify(p));
// Kaydedilmemiş planı saklar (pencere kapansa da uygulama yenilense de "Kaydedilmemiş plan" olarak geri gelir)
function plTaslakSakla(p) {
  plTaslakYaz([Object.assign(plKopya(p), PL.taban ? { _tb: PL.taban } : {})].concat(PL.taslaklar.filter(x => x.id !== p.id)));
}
// Düzenleyici açıkken uygulama arka plana giderse telefon onu kapatabilir: yazılanlar durur
function plTaslakTut() {
  if (PL.ak && PL.kirli) plTaslakSakla(PL.ak);
}
window.addEventListener('pagehide', plTaslakTut);
document.addEventListener('visibilitychange', () => document.hidden && plTaslakTut());
// Düğme işleri (data-is)
const PL_IS = {
  plYeniB: () => plDuzen(plYeni()),
  // taslak kaydedilene ya da bırakılana dek durur
  plTaslakAc: b => {
    const p = PL.taslaklar[+b.dataset.i];
    if (p) plDuzen(Object.assign(plKopya(p), { _taslak: 1 }));
  },
  plTaslakAt: b => {
    plTaslakYaz(PL.taslaklar.filter((x, i) => i !== +b.dataset.i));
    plListe();
  },
  plYukle: () => plYukle(),
  plAkGor: () => {
    pencereKapat('ovPlan');
    try {
      $('bFit').click();
    } catch (_) {}
  },
  plAkDz: () => {
    pencereKapat('ovPlan');
    dzAc();
  },
  plAkSil: b => gzSil(b), // 155
  plAkTers: () => plDuzen(Object.assign(plTers(plBugunden()), { _taslak: 1 })),
  plAkKay: () => plDuzen(Object.assign(plBugunden(), { _taslak: 1 })),
  plAcB: b => {
    const p = plKart(b);
    if (p) plDuzen(plKopya(p));
  },
  plUygulaB: b => {
    const p = plKart(b);
    if (p) plUygula(p);
  },
  plBaslatB: b => {
    const p = plKart(b);
    if (p) plBaslat(p);
  },
  plSilK: b => {
    const p = plKart(b);
    if (p) plSil(p, plListeTaze);
  },
  plEskiSil: () => plEskiSil(plListeTaze),
  // plandaki ilk nokta (YÇN) bulunulan yer olur; aynı yerdeyse (300 m) var olan ilk nokta düzeltilir
  plBurada: async b => {
    const p = PL.ak;
    if (!p || b.disabled) return;
    b.disabled = true;
    b.classList.add('yukleniyor');
    try {
      const k = await benimKonum(12000);
      if (!k) {
        if (!konumKapaliMi()) toast('Konum alınamadı: açık alana çıkıp yeniden deneyin');
        return;
      }
      const y = await yerAdiBul(k.ll);
      if (PL.ak !== p) return;
      const ilk = { ad: /^Konum /.test(y.kisa) ? 'Çıkış noktası' : y.kisa.slice(0, 80), ll: k.ll.map(v => +(+v).toFixed(5)) };
      if (p.n[0] && hav(p.n[0].ll, ilk.ll) < 300) p.n[0].ll = ilk.ll;
      else p.n.unshift(ilk);
      PL.kirli = true;
      plNokCiz();
      plOnizle();
      toast('YÇN bulunduğunuz yer: ' + p.n[0].ad);
    } finally {
      b.disabled = false;
      b.classList.remove('yukleniyor');
    }
  },
  plSil: b => {
    const i = +b.dataset.i;
    if (!PL.ak || !PL.ak.n[i]) return;
    PL.ak.n.splice(i, 1);
    PL.kirli = true;
    plNokCiz();
    plOnizle();
  },
  plAracSil: async b => {
    const i = +b.dataset.i,
      a = PL.ak && PL.ak.a[i];
    if (!a) return;
    const dolu = ['plaka', 'kom', 'tel', 'sb', 'asb', 'uzm', 'er'].some(k => nbS(a[k]) !== '');
    if (
      dolu &&
      !(await onay(
        'Araç çıkarılsın mı?',
        (i === 0 ? 'Konvoy komutanı aracı' : 'Araç ' + (i + 1)) + ' ve yazılan bilgileri plandan çıkar.',
        {
          evet: 'Çıkar',
          tehlike: true
        }
      ))
    )
      return;
    PL.ak.a.splice(i, 1);
    PL.kirli = true;
    plArCiz();
  },
  plTersB: async () => {
    if (
      PL.kirli &&
      !(await onay('Kaydedilmemiş değişiklikler bırakılsın mı?', 'Dönüş planı açılınca bu planda kaydetmediğiniz değişiklikler kaybolur.', {
        evet: 'Değişiklikleri bırak',
        tehlike: true
      }))
    )
      return;
    plDuzen(Object.assign(plTers(PL.ak), { _taslak: 1 }));
  },
  plSilB: () => {
    const p = PL.L.find(x => x.id === PL.ak.id);
    if (p)
      plSil(p, () => {
        PL.ak = null;
        PL.kirli = false;
        plTemizle();
        plGorunum(false);
        plListe();
      });
  },
  plListe: () => {
    if (PL.ak && PL.kirli) plTaslakSakla(PL.ak);
    PL.ak = null;
    PL.kirli = false;
    plTemizle();
    plGorunum(false);
    plListe();
  },
  plKaydet: async b => {
    const p = PL.ak;
    if (!p || b.disabled) return;
    if (!kimSor(false)) {
      toast('Kaydetmek için hesabınızla giriş yapın');
      return;
    }
    if (p.n.length < 2) {
      toast('En az başlangıç ve bitiş noktası gerekli');
      return;
    }
    p.ad = String(p.ad || '').trim() || p.n[0].ad + ' → ' + p.n[p.n.length - 1].ad;
    p.n.forEach(x => (x.ad = String(x.ad || '').trim()));
    p.oto = 0; // elle kaydedildi: bir ay sonra kendiliğinden silinmez (410)
    if ($('plAd')) $('plAd').value = p.ad;
    if (PAYSIZ) {
      plTaslakSakla(p);
      toast(ORNEK ? 'Örnek sürüş açık: plan kaydedilmez' : 'Kapalı intikal açık: plan bu telefonda taslak olarak durur');
      return;
    }
    b.disabled = true;
    b.classList.add('yukleniyor');
    let ok;
    try {
      ok = await plKaydet(p, PL.taban);
    } catch (_) {
      ok = false;
    } finally {
      b.disabled = false;
      b.classList.remove('yukleniyor');
    }
    const bir = p._bir;
    delete p._bir;
    if (ok) {
      plTaslakYaz(PL.taslaklar.filter(x => x.id !== p.id));
      PL.kirli = false;
      if (PL.ak === p) {
        PL.taban = plKopya(p);
        plGorunum(true);
        if (bir) {
          plCiz();
          plOnizle();
        } else plEylemCiz();
      }
    }
    toast(
      !ok
        ? 'Kaydedilemedi, bağlantıyı kontrol edin'
        : bir
          ? 'Plan kaydedildi · başka telefondaki değişiklikle birleştirildi'
          : 'Plan kaydedildi · bütün hesaplar görebilir'
    );
  }
};
$('ovPlan').addEventListener('click', e => {
  const b = e.target.closest('[data-is]');
  if (b && PL_IS[b.dataset.is]) {
    PL_IS[b.dataset.is](b);
    return;
  }
  const d = e.target.closest('button'),
    id = d && d.id;
  if (id === 'plAraB' && PL.ara) PL.ara();
  else if (id === 'plHarita') plHaritaMod();
  else if (id === 'plGeriDz') {
    pencereKapat('ovPlan');
    dzAc();
  } else if (id === 'plAracEkle' && PL.ak) {
    PL.ak.a.push({ plaka: '', tip: '', kom: '', tel: '', sb: '', asb: '', uzm: '', er: '' });
    PL.kirli = true;
    plArCiz();
    const x = $('plAr').lastElementChild;
    if (x) {
      x.scrollIntoView({ block: 'center' });
      const g = x.querySelector('input');
      if (g) g.focus();
    }
  }
});
$('plIc').addEventListener('input', e => {
  const t = e.target,
    p = PL.ak;
  if (!p) return;
  if (t.id === 'plAd') p.ad = t.value;
  else if (t.id === 'plOlay') p.olay = t.value;
  else if (t.classList.contains('gzr-ad')) {
    const x = p.n[+t.dataset.i];
    if (x) x.ad = t.value;
  } else if (t.dataset.f && t.tagName === 'INPUT') {
    const a = p.a[+t.dataset.i],
      f = t.dataset.f;
    if (!a) return;
    if (['sb', 'asb', 'uzm', 'er'].includes(f)) {
      const v = t.value.replace(/\D/g, '').slice(0, 4);
      if (v !== t.value) t.value = v;
      a[f] = v;
      const k = t.closest('.plan-arac');
      yaz(k && k.querySelector('.plan-arac-say'), plAracSay(a));
      plTopCiz();
    } else a[f] = t.value;
    if (a._not) {
      delete a._not;
      const n_ = t.closest('.plan-arac') && t.closest('.plan-arac').querySelector('.plan-arac-not');
      if (n_) n_.remove();
    }
  } else return;
  PL.kirli = true;
});
$('plIc').addEventListener('change', e => {
  const t = e.target;
  if (t.tagName !== 'SELECT' || !PL.ak) return;
  if (t.id === 'plKonak') {
    // satırda yazan ilk gece seçilen yere geçer; planda ikinci bir gece varsa durur (140 gzrKonakSec)
    const ilk = PL.ak.n.findIndex((x, i) => i && x.m === 2);
    PL.ak.n.forEach((x, i) => {
      if (i && i === +t.value) x.m = 2;
      else if (x.m === 2 && (!+t.value || i === ilk)) delete x.m;
    });
    PL.kirli = true;
    return;
  }
  const a = PL.ak.a[+t.dataset.i];
  if (a) {
    a[t.dataset.f] = t.value;
    PL.kirli = true;
  }
});
$('plIc').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.classList.contains('gzr-ad')) e.target.blur();
});
$('ovPlan').addEventListener('pencere:kapandi', () => {
  if (PL.ekle) return;
  if (PL.ak && PL.kirli) plTaslakSakla(PL.ak);
  PL.ak = null;
  PL.kirli = false;
  plTemizle();
});
map.on('click', e => {
  if (PL.ekle && PL.ak) plHaritadanEkle([e.latlng.lat, e.latlng.lng], e.ad);
});
