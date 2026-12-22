// ===== Devralma ve elle işlemler: yedek kaynak, otomatik devralma, "geçildi / varıldı / mola bitti" düğmesi, yolda mola =====
/* Yedek kaynak (R2-30): izlenen yayın 3 dakikadır gelmiyorsa ya da konvoy duruyor görünüyorsa, konvoya araç olarak katılmış
   telefonların konumu görüntüyü sürdürür. Adaylar: güzergaha 3 km içinde, son 2 dakikada konum vermiş, hareket eden konvoy
   araçları; seçilen değer adayların ortancasıdır (öncü araç ekranı öne sıçratmasın) ve son bilinen ilerlemenin en çok
   15 km + geçen süre × 35 m/sn ilerisi kabul edilir. İzleyicide olay ve saat yazılmaz; olaylar ana yayından beklenir. */
function yedekKaynak() {
  if (watchId != null || !CS.izle || typeof AR === 'undefined' || !AR.L || !AR.L.length || !R.length) return;
  const an = Date.now(),
    durgun = !CS.yayinAlT || an - CS.yayinAlT > 3 * 60000 || !(CS.yayinSp > 1.5);
  if (!durgun) return;
  const b = CS.taban || {},
    sinir = 15000 + 35 * Math.max(0, (an - (b.al || an)) / 1000);
  const A = [];
  AR.L.forEach(o => {
    if (!o.ll || !o.t || an - o.t > 2 * 60000 || !(o.sp > 3) || o.tur === 'kisi' || o.tur === 'bagimsiz')
      return; /* yaya ve bağımsız araç konvoyun yerine geçmesin */
    const r = projeSurekli(o.ll, prog);
    if (r.off > 3000 || r.d <= prog + 200 || r.d - prog > sinir) return;
    A.push({ d: r.d, o });
  });
  if (!A.length) return;
  A.sort((x, y) => x.d - y.d);
  const en = A[(A.length - 1) >> 1];
  CS.yedekT = an;
  prog = en.d;
  lastFix = en.o.ll;
  lastFixT = en.o.t;
  speed = en.o.sp;
  CS.taban = { p: en.d, t: en.o.t, sp: en.o.sp, al: an };
  // görüntü: geride kalan noktalar geçilmiş gösterilir; olay yazılmaz
  const Y = yakinM();
  for (let k = 0; k < last(); k++) if (!gecilen.has(k) && prog > WPD[k] + Y) gecilen.add(k);
  RC.cizgi = '';
  render(false);
  kmtYaz();
  if (!CS.yedekUy) {
    CS.yedekUy = 1;
    toast('Konvoy konumu araç telefonundan alınıyor (' + (en.o.plaka || en.o.ad || 'araç') + ')');
  }
}
setInterval(() => {
  try {
    yedekKaynak();
  } catch (_) {}
}, 10000);
/* Otomatik devralma (R3-06): bu telefon konvoya araç olarak katılmış ve konumunu paylaşıyorsa, güzergahta 90 sn'dir 8 m/sn'den
   hızlı gidiyorsa, etkin intikalin (yayını görülmüş, hareket etmiş, varmamış) yayını 3 dakikadır gelmiyorsa ve bu telefon
   konvoyun son bilinen yerinin 1,5 km'den fazla ilerisindeyse takip bu telefona geçer. Araç olarak katılmamış izleyici
   telefon takibi hiçbir zaman kendiliğinden almaz; konum yalnız araç paylaşımından okunur (ayrıca konum izlenmez). */
const OD = { hizT: 0 };
// Otomatik devralma denetimi (15 sn'de bir)
async function odKontrol() {
  try {
    if (watchId != null || !CS.izle || !(CFG && CFG.c) || !hesapVar() || typeof AR === 'undefined' || AR.w == null || !AR.ll || !R.length) {
      OD.hizT = 0;
      return;
    }
    const an = Date.now();
    if (!AR.ft || an - AR.ft > 60000) return;
    if (AR.sp > 8) OD.hizT = OD.hizT || an;
    else if (!(AR.sp >= 3)) OD.hizT = 0;
    if (!OD.hizT || an - OD.hizT < 90000) return;
    if (!CS.yayinAlT || !gecilen.has(0) || varisVar()) return;
    // yayının yaşı sunucu saatindendir: saati ileri olan telefon süren yayını eski sanıp takibi almasın, yeni yayın da 3 dk gelmemiş olmalı
    if (an - Math.max(CS.yayinAlT, CS.yayinGelT || 0) < 3 * 60000) return;
    const r = projeSurekli(AR.ll, prog);
    if (r.off > 3000 || r.d < prog + 1500) return;
    OD.hizT = 0;
    if (store.get('it_izle')) {
      try {
        store.set('it_izle', 0);
      } catch (_) {}
    }
    await startStop();
    if (watchId == null) return;
    toast('Konvoy takibi bu telefona geçti (araçla hareket ediyorsunuz)');
    soyle('Konvoy takibi bu telefona geçti.');
  } catch (_) {}
}
setInterval(odKontrol, 15000);
document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('#bYolaTasi')) {
    e.preventDefault();
    yolaTasi();
  }
});
// Nokta düğmesinin içi: üst satır (yanında tahmini saat; dar ekranda saat değil yazı kısalır), nokta adı ve eylem.
// Nokta adı <strong> içindedir (güzergâh sınaması "#bNokta strong" okur)
function noktaIc(ust, ad_, ikon, eylem, saat) {
  return (
    '<span class="tkp-nokta"><small class="tkp-nokta-ust"><span class="kes">' +
    esc(ust) +
    '</span>' +
    (saat ? '<span class="tkp-nokta-saat"> · ~' + esc(saat) + '</span>' : '') +
    '</small><strong class="tkp-nokta-ad kes">' +
    esc(ad_) +
    '</strong></span><span class="tkp-nokta-eylem">' +
    ik(ikon) +
    esc(eylem) +
    '</span>'
  );
}
// Paneldeki "geçildi / varıldı / mola bitti" düğmesini, "mola ver" düğmesini ve "noktayı yola taşı" düğmesini günceller
function noktaDugme() {
  const yb = $('bYolaTasi'),
    b = $('bNokta'),
    mv = $('bMolaVer'),
    ym = yolMola();
  let h = null;
  try {
    h = noktaHedef();
  } catch (_) {}
  if (yb) {
    gizle(yb, !(watchId != null && offRoute && h && h.k !== last() && !ym));
    if (h) yaz(yb.querySelector('span'), kod(h.k) + ' ' + ad(h.k) + ' noktasını bulunduğumuz yola taşı');
  }
  if (watchId == null) {
    gizle(b, true);
    gizle(mv, true);
    return;
  }
  if (ym) {
    gizle(mv, true);
    gizle(b, false);
    sinifYaz(b, 'tkp-mola', true);
    htmlYaz(b, noktaIc('Moladasınız', yolMolaYer(ym), 'kahve', 'Mola bitti'));
    return;
  }
  if (!h) {
    gizle(b, true);
    gizle(mv, true);
    return;
  }
  gizle(mv, false);
  gizle(b, false);
  sinifYaz(b, 'tkp-mola', false);
  const son = h.k === last();
  let saat = '';
  try {
    const e = eta(h.k);
    if (e && isFinite(e)) saat = hm(e);
  } catch (_) {}
  htmlYaz(b, noktaIc('Sıradaki kontrol noktası', kod(h.k) + ' ' + ad(h.k), son ? 'bayrak' : 'onay', son ? 'Varıldı' : 'Geçildi', saat));
}
// Nokta düğmesine basış: moladaysa mola biter; değilse sıradaki nokta geçildi (son noktada varıldı) olarak yazılır
async function noktaBas() {
  const ym = yolMola();
  if (ym) {
    const now = Date.now();
    if (!(await onay('Mola bitişi', 'Mola bitişi ve hareket saati ' + hm(now) + ' olarak yazılsın mı?', { evet: 'Saati yaz' }))) return;
    // onay beklenirken mola kendiliğinden bitmiş olabilir: ikinci "mola sona ermiştir" maddesi yazılmaz (R2-15)
    if (ym.bit) {
      noktaDugme();
      return;
    }
    ym.bit = now;
    IT.push({ id: 'me' + ym.ts, ts: now, key: '', txt: molaBitCumle(ym) });
    saveProg();
    setTimeout(() => yayinla(true), 300);
    bildirimGonder('Mola saat ' + saatEk(now) + ' tamamlandı, konvoy hareket etti.', 4);
    sinifYaz($('bNot'), 'yeni', true);
    toast('Mola sonu bilgi notuna eklendi');
    render(false);
    noktaDugme();
    return;
  }
  const h = noktaHedef();
  if (!h) return;
  const now = Date.now(),
    son = h.k === last();
  if (
    !(await onay(kod(h.k) + ' ' + ad(h.k), (son ? 'Varış' : 'Geçiş') + ' saati ' + hm(now) + ' olarak yazılsın mı?', { evet: 'Saati yaz' }))
  )
    return;
  // onay beklenirken nokta kendiliğinden geçilmiş olabilir
  if (gecilen.has(h.k)) {
    noktaDugme();
    return;
  }
  // geride kalan noktalar (başlangıç dahil) konum örneklerinden ya da tahminle bulunan saatle geçilmiş sayılır
  for (let x = 0; x < h.k; x++)
    if (!gecilen.has(x)) {
      gecilen.add(x);
      const g = noktaGecisSaati(x, now);
      logEv(x, 'gec', g.ts, g.yk);
    }
  // noktanın gerçek yeri öğrenilir: yalnız taze, güzergahta ve noktaya 3 km'den yakın konumla (R2-24)
  const pi = ORD[h.k];
  if (!son && lastFix && !offRoute && lastFixT && now - lastFixT < 120000 && hav(lastFix, [+PTS[pi][4], +PTS[pi][5]]) < 3000) {
    CFG.po = CFG.po || {};
    CFG.po[pi] = lastFix.slice();
    store.set('it_cfg', CFG);
    WPD[h.k] = Math.max(prog, WPD[h.k - 1] || 0);
    pins[h.k].setLatLng(pointAt(WPD[h.k]));
    RC.hat = '';
  }
  gecilen.add(h.k);
  if (son) {
    logEv(h.k, 'var', now);
    if (watchId != null) CS.varisT = Date.now();
  } else {
    logEv(h.k, 'gec', now);
    prog = Math.max(prog, WPD[h.k] + yakinM() + 1);
  }
  maddeTazele();
  saveProg();
  render(false);
  noktaDugme();
  yayinla(true);
}
// Yolda mola yeri cümlesi: "X mevkiinde" ya da "A – B arasında"
function yolMolaCumle(e) {
  const y = yolMolaYer(e);
  return e.yer ? y + ' mevkiinde' : y.replace(/arası$/, 'arasında');
}
// Yolda mola yeri: yakın nokta ya da iki nokta arası
function yolMolaYer(e) {
  if (e.yer) return e.yer;
  const k = e.k;
  return (k > 0 ? ad(k - 1) + ' – ' : '') + ad(k) + ' arası';
}
// "Mola ver": yolda mola başlatır (saat şimdi), izleyenlere bildirir, bilgi notuna madde ekler, mola tedbirlerini gösterir
async function yolMolaBaslat() {
  if (yolMola()) return;
  const now = Date.now();
  let n = -1;
  for (let k = 1; k < ORD.length; k++)
    if (!gecilen.has(k)) {
      n = k;
      break;
    }
  if (n < 0) return;
  if (!(await onay('Mola', 'Mola başlangıcı saat ' + hm(now) + ' olarak yazılsın mı?', { evet: 'Saati yaz' }))) return;
  if (yolMola()) return;
  setTimeout(() => {
    try {
      const k = kurallar();
      if (k && k.mola) kuralGoster('Molada alınacak tedbirler', k.mola);
    } catch (_) {}
  }, 800);
  const e = { k: n, t: 'mx', ts: now };
  if (lastFix) e.ll = lastFix.slice();
  CS.sonMola = e;
  {
    let yk = -1,
      yd = 1e12;
    ORD.forEach((pi, k) => {
      const d = Math.abs(WPD[k] - prog);
      if (d < yd) {
        yd = d;
        yk = k;
      }
    });
    if (yd < 3000 && yk >= 0) {
      e.yer = kod(yk) + ' (' + ad(yk) + (bir(yk) ? ' – ' + bir(yk) : '') + ')';
    }
  }
  EV.push(e);
  IT.push({ id: 'mb' + now, ts: now, key: '', txt: molaBasCumle(e) });
  saveProg();
  setTimeout(() => yayinla(true), 300);
  bildirimGonder('Konvoy saat ' + saatEk(now) + ' ' + yolMolaCumle(e) + ' mola vermiştir.', 4);
  ilceBul(e);
  sinifYaz($('bNot'), 'yeni', true);
  toast('Mola bilgi notuna eklendi');
  render(false);
  noktaDugme();
}
// Mola yerinin kısa adı (ilçe ya da iki nokta arası)
function molaYerKisa(e) {
  return e.ilce || ad(e.k - 1) + ' – ' + ad(e.k) + ' arası';
}
/* Mola başlangıç maddesi. Elle verilen mola "yemek ve ihtiyaç molası"dır; kendiliğinden algılanan 15 dakikalık duruşun nedeni
   bilinmediği için (kaza kuyruğu, yol kontrolü, arıza…) nötr "duraklama" yazılır (R2-26) */
function molaBasCumle(e) {
  return (
    'Saat ' +
    saatEk(e.ts) +
    ' ' +
    (e.ilce ? e.ilce + ' mevkiinde' : yolMolaCumle(e)) +
    (e.oto ? ' duraklama yapılmıştır.' : ' yemek ve ihtiyaç molası verilmiştir.') +
    ' İntikal devam ettiğinde bilgi verilecektir.'
  );
}
// Mola bitiş maddesi (süre ve yeniden hareket saati)
function molaBitCumle(e) {
  const dk = e.bit && e.ts ? Math.max(1, Math.round((e.bit - e.ts) / 60000)) : 0;
  return (
    molaYerKisa(e) +
    (dk ? ' ' + dk + ' dakika süren' : '') +
    (e.oto ? ' duraklama' : ' mola') +
    ' sona ermiştir. Saat ' +
    saatEk(e.bit) +
    ' intikale tekrar başlanmıştır.'
  );
}
// Mola yerinin ilçe adını bulur (10 sn zaman aşımı) ve elle düzeltilmemiş mola maddelerini günceller. Güvenli modda (001; adres
// servisine istek gitmez), bağlantı yokken ve servis yanıt vermeyince ilçe telefondaki listeden bulunur (484)
async function ilceBul(e) {
  if (!e.ll) return;
  const ac = new AbortController(),
    to = setTimeout(() => ac.abort(), 10000);
  try {
    let a = {};
    if (!GUV && navigator.onLine !== false)
      try {
        const r = await fetch(
          'https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&accept-language=tr&lat=' + e.ll[0] + '&lon=' + e.ll[1],
          { signal: ac.signal }
        );
        a = (await r.json()).address || {};
      } catch (_) {}
    const ad_ = a.town || a.city || a.county || a.municipality || a.village || ilceAdi(e.ll, 25000);
    if (!ad_) return;
    e.ilce = ad_.replace(/ (İlçesi|Merkez)$/, '');
    const it = IT.find(x => x.id === 'mb' + e.ts);
    if (it && !it.el) it.txt = molaBasCumle(e);
    const it2 = IT.find(x => x.id === 'me' + e.ts);
    if (it2 && !it2.el) it2.txt = molaBitCumle(e);
    saveProg();
    notYaz();
  } catch (_) {
  } finally {
    clearTimeout(to);
  }
}
