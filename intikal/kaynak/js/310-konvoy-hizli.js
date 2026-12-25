// ===== Hızlı konvoy: izin beklemeden kur, başlat, paylaş =====
// Kurulum durumu: varış, ara duraklar, çıkış (konum, adı, yer bilgisi, doğruluk m), ara durak arama kipi, haritadan seçim
// kipi (hm: 'var' | 'ara'), konum isteğinin sıra numarası, arama kutusu bağlandı mı
const HZ = {
  var: null,
  ara: [],
  cikis: null,
  cikisAd: '',
  cikisY: null,
  dog: 0,
  araMod: false,
  hm: null,
  kNo: 0,
  kYok: false,
  kuruldu: false,
  arama: null
};
// Güzergah listesini (ara duraklar, varış) ve arama alanını kipe göre çizer
function hzCiz() {
  htmlYaz(
    $('hzAraList'),
    HZ.ara
      .map(
        (a, i) =>
          '<div class="satir"><span class="satir-ik">' +
          ik('bayrak') +
          '</span><span class="satir-govde"><span class="satir-alt">Ara durak ' +
          (i + 1) +
          '</span><span class="satir-ad kes-2">' +
          esc(a.ad) +
          '</span></span><button type="button" class="dugme-ik" data-is="ara-sil" data-i="' +
          i +
          '" aria-label="Ara durağı kaldır: ' +
          esc(a.ad) +
          '">' +
          ik('kapat') +
          '</button></div>'
      )
      .join('')
  );
  const v = $('hzVarSec');
  htmlYaz(
    v,
    HZ.var
      ? '<span class="satir-ik vurgu">' +
          ik('damali-bayrak') +
          '</span><span class="satir-govde"><span class="satir-alt">Varış</span><span class="satir-ad kes-2">' +
          esc(HZ.var.ad) +
          '</span></span><button type="button" class="dugme-ik" data-is="var-sil" aria-label="Varışı kaldır: ' +
          esc(HZ.var.ad) +
          '">' +
          ik('kapat') +
          '</button>'
      : ''
  );
  gizle(v, !HZ.var);
  const ara = HZ.araMod;
  gizle($('hzAraAlan'), !!HZ.var && !ara);
  yaz($('hzNereyeAd'), ara ? 'Ara durak' : 'Nereye');
  $('hzNereye').placeholder = ara ? 'Ara durak: birlik, ilçe ya da adres' : 'Varış yeri: birlik, ilçe ya da adres';
  gizle($('hzHarVar'), !!HZ.var || ara);
  gizle($('hzHarAra'), !ara);
  gizle($('hzAraEkle'), !HZ.var || ara);
  gizle($('hzAraVazgec'), !ara);
}
// Pencerenin altındaki bildiri: ton ('' → temizlenir), metin, isteğe bağlı düğme (metin ve data-is)
function hizliUyari(ton, metin, dugme, is) {
  htmlYaz(
    $('hzUy'),
    ton
      ? '<div class="bildiri ' +
          ton +
          '" role="' +
          (ton === 'tehlike' ? 'alert' : 'status') +
          '">' +
          ik(ton === 'tehlike' ? 'hata' : ton === 'bilgi' ? 'bilgi' : 'uyari') +
          '<div>' +
          esc(metin) +
          (dugme
            ? '<button type="button" class="dugme sessiz kucuk kon-bildiri-dugme" data-is="' + is + '">' + esc(dugme) + '</button>'
            : '') +
          '</div></div>'
      : ''
  );
}
// "Oluştur ve başlat" düğmesini bekleme durumuna alır ya da bırakır
function hizliBekle(bekle) {
  const b = $('hzBasla');
  b.disabled = bekle;
  sinifYaz(b, 'yukleniyor', bekle);
  if (bekle) b.setAttribute('aria-busy', 'true');
  else b.removeAttribute('aria-busy');
}
// Çıkış konumu: haritanın şu anki konumu (en çok 1 dakikalık), yoksa telefondan taze konum (12 sn); alınamazsa null. Eski konum
// (önceki intikalin son yeri) çıkış sayılmaz (v247)
async function hzKonum() {
  const k = cikisAnlik(60000) || (await benimKonum(12000));
  return k ? k.ll : null;
}
// Konumun okunur yer adı: yakın kontrol noktası, yoksa mahalle/köy, ilçe, il (Nominatim, sonra Photon), yoksa telefonun içinden
// (484 yerAdiYerel); hiçbiri bulunamazsa koordinat
async function yerAdiBul(ll) {
  const ko = ll[0].toFixed(5) + ', ' + ll[1].toFixed(5);
  try {
    let en = null,
      ed = 1e9;
    PTS.forEach(p => {
      const d = hav(ll, [+p[4], +p[5]]);
      if (d < ed) {
        ed = d;
        en = p;
      }
    });
    if (en && ed < 1500) return { kisa: String(en[2]), uzun: 'Kontrol noktası · ' + Math.round(ed) + ' m', ko };
  } catch (_) {}
  // güvenli mod (001): adres servislerine istek gitmez; ad telefonun içinde bulunur
  const yerel = async () => {
    const ad = await yerAdiYerel(ll, 15),
      ilce = ilceAdi(ll);
    return ad
      ? { kisa: ad, uzun: ilce && ilce !== ad ? ilce + ' yakını' : 'Yakındaki yerleşim', ko }
      : { kisa: 'Konum ' + ko, uzun: 'yer adı bulunamadı', ko };
  };
  if (GUV) return yerel();
  const tek = a => [...new Set(a.filter(Boolean))];
  try {
    const c = new AbortController();
    setTimeout(() => c.abort(), 5000);
    const j = await (
        await fetch(
          'https://nominatim.openstreetmap.org/reverse?format=json&zoom=17&addressdetails=1&accept-language=tr&lat=' +
            ll[0] +
            '&lon=' +
            ll[1],
          { signal: c.signal }
        )
      ).json(),
      a = j.address || {};
    const yer = a.military || a.amenity || (a.building && j.name) || '',
      mah = a.neighbourhood || a.quarter || a.suburb || a.village || a.hamlet || a.isolated_dwelling || '',
      ilce = a.town || a.city_district || a.county || a.municipality || '',
      il = a.province || a.state || a.city || '';
    const P = tek([yer || (j.name && j.name !== ilce && j.name !== il) ? yer || j.name : '', mah, ilce, il]);
    if (P.length) return { kisa: P[0], uzun: P.slice(1).join(', ') + (a.road ? ' · ' + a.road : ''), ko };
  } catch (_) {}
  try {
    const c = new AbortController();
    setTimeout(() => c.abort(), 5000);
    const j = await (await fetch('https://photon.komoot.io/reverse?lang=tr&lat=' + ll[0] + '&lon=' + ll[1], { signal: c.signal })).json(),
      f = ((j.features || [])[0] || {}).properties || {};
    const P = tek([f.name, f.district || f.locality, f.city || f.county, f.state]);
    if (P.length) return { kisa: P[0], uzun: P.slice(1).join(', ') + (f.street ? ' · ' + f.street : ''), ko };
  } catch (_) {}
  return yerel();
}
// Çıkışın yer adını bulur ve saklar
async function hzYerAd(ll) {
  const y = await yerAdiBul(ll);
  HZ.cikisY = y;
  return y.kisa;
}
// Çıkış satırını yazar (yer adı; altında ayrıntı ve doğruluk, koordinat ipucunda); dur: geçici durum metni.
// Simge rengi: konum bekleniyor → yalın, alınamadı ya da kaba → uyarı, alındı → yeşil
function hzNrCiz(dur) {
  const y = HZ.cikisY,
    uyari = HZ.cikis ? HZ.dog >= 800 : !!HZ.kYok,
    i = $('hzNrIk');
  sinifYaz(i, 'olumlu', !!HZ.cikis && !uyari);
  sinifYaz(i, 'uyari', uyari);
  yaz($('hzNrAd'), y ? y.kisa : 'Bulunduğum yer');
  yaz($('hzNrAlt'), dur || (y ? [y.uzun, HZ.dog ? '±' + HZ.dog + ' m' : ''].filter(Boolean).join(' · ') : ''));
  $('hzNrAlt').title = !dur && y ? y.ko : '';
}
// Çıkış konumunu GPS'ten alır ve yer adını bulur (yeniden basılırsa önceki istek sonucu yok sayılır)
async function hzKonumAl() {
  const no = ++HZ.kNo;
  HZ.cikis = null;
  HZ.cikisAd = '';
  HZ.cikisY = null;
  HZ.dog = 0;
  HZ.kYok = false;
  hizliUyari('');
  hzNrCiz('GPS konumu alınıyor… (açık alanda daha hızlı)');
  const k = await benimKonum(12000);
  if (no !== HZ.kNo) return;
  if (!k) {
    HZ.kYok = true;
    hzNrCiz('Konum alınamadı – telefonun konum iznini açın');
    return;
  }
  HZ.cikis = k.ll;
  HZ.dog = k.dog;
  hzNrCiz('Yer adı bulunuyor… (' + k.ll[0].toFixed(5) + ', ' + k.ll[1].toFixed(5) + ')');
  const ad_ = await hzYerAd(k.ll);
  if (no !== HZ.kNo) return;
  HZ.cikisAd = ad_;
  hzNrCiz();
  if (k.dog >= 800) hizliUyari('uyari', 'Konum ±' + ondalik(k.dog / 1000) + ' km sapmalı.', 'Kesin konumu açın', 'kaba');
}
// Hızlı konvoy penceresini açar (süren intikal varsa önce durdurulması sorulur)
// v: varış yeri önceden belliyse {ad, ll} (aranan yerin kartından)
async function hizliAc(v) {
  if (watchId != null) {
    if (
      !(await onay(
        'Süren intikali durdurup hızlı konvoy kurulsun mu?',
        'Süren intikalin takibi durdurulur; ilerleme bilgisi silinmez. Ardından yeni hızlı konvoyun varış yerini seçersiniz.'
      ))
    )
      return;
    if (watchId != null) await startStop();
    if (watchId != null) return;
  }
  if (!kimSor(false)) return;
  hizliKur();
  HZ.var = v && Array.isArray(v.ll) ? { ll: v.ll.slice(0, 2), ad: String(v.ad || 'Nokta').slice(0, 40) } : null;
  HZ.ara = [];
  HZ.araMod = false;
  hzAramaTemizle();
  hzCiz();
  hizliUyari('');
  hizliBekle(false);
  pencereAc('ovHizli');
  hzKonumAl();
}
// Varış ve ara durak arama kutusunu bağlar (ilk açılışta bir kez); seçilen yer varış ya da ara durak olur
function hizliKur() {
  if (HZ.kuruldu) return;
  HZ.kuruldu = true;
  htmlYaz($('hzTip'), '<option value="">Seçilmedi</option>' + TIPLER.map(x => '<option>' + esc(x) + '</option>').join(''));
  HZ.arama = yerAra($('hzNereye'), $('hzNereyeK'), (ll, ad_) => {
    const x = { ll, ad: String(ad_ || 'Nokta').slice(0, 40) };
    if (HZ.araMod) {
      HZ.ara.push(x);
      HZ.araMod = false;
    } else HZ.var = x;
    hzAramaTemizle();
    hzCiz();
    hizliUyari('');
  });
}
// Arama kutusunu ve sonuçlarını temizler (ortak arama kutusunun kendi temizleyicisiyle; o yoksa elle)
function hzAramaTemizle() {
  if (HZ.arama && typeof HZ.arama.temizle === 'function') HZ.arama.temizle();
  else {
    $('hzNereye').value = '';
    $('hzNereyeK').textContent = '';
  }
}
// Hızlı konvoy penceresindeki dokunuşlar (tek dinleyici)
function hizliTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'nr-yenile') hzKonumAl();
  else if (is === 'harita-var') hzHaritaSec('var');
  else if (is === 'harita-ara') hzHaritaSec('ara');
  else if (is === 'ara-ekle') {
    HZ.araMod = true;
    hzCiz();
    $('hzNereye').focus();
  } else if (is === 'ara-vazgec') {
    HZ.araMod = false;
    hzAramaTemizle();
    hzCiz();
  } else if (is === 'var-sil') {
    HZ.var = null;
    hzCiz();
  } else if (is === 'ara-sil') {
    HZ.ara.splice(+b.dataset.i, 1);
    hzCiz();
  } else if (is === 'kaba') {
    GM.dog = HZ.dog;
    kabaKonumYardim();
  } else if (is === 'basla') hizliBasla();
}
/* Hızlı konvoy başlatılmamış bir planın yerine geçiyorsa plan Planlar'a saklanır. Biten, yarım kalan, önceki hızlı konvoydan kalan, Planlar'da
   zaten duran ya da oradan silinmiş güzergah saklanmaz (v266: her hızlı konvoy listeye bir "Önceki güzergah" ekliyordu) */
async function hizliEskiSakla() {
  if (PTS.length < 2 || (CFG.n || {}).hz || gecilen.size || arsivMi()) return;
  const p = plBugunden();
  if (plSilinmis(p.n) || !(await plOku()) || PL.L.some(x => plAyni(x.n, p.n))) return;
  p.oto = 1;
  await plKaydet(p);
}
// Konvoyu kurar: yeni plan herkese yayılır ve sayfa yenilenir (takip yenilemeden sonra başlar, bkz. hizliSonra)
async function hizliBasla() {
  if ($('hzBasla').disabled) return;
  if (watchId != null) {
    hizliUyari('tehlike', 'Önce süren intikali durdurun.');
    return;
  }
  if (!HZ.var) {
    HZ.araMod = false;
    hzCiz();
    hizliUyari('uyari', 'Varış yerini seçin.');
    $('hzNereye').focus();
    return;
  }
  hizliBekle(true);
  try {
    if (!(await yeniKonvoySor())) return hizliBekle(false);
    if (!HZ.cikis) {
      hizliUyari('bilgi', 'Konum alınıyor…');
      HZ.cikis = await hzKonum();
      if (!HZ.cikis) {
        hizliUyari('tehlike', 'Konum alınamadı. Telefonun konum iznini açın.');
        hizliBekle(false);
        return;
      }
    }
    if (!HZ.cikisAd) HZ.cikisAd = await hzYerAd(HZ.cikis);
    hizliUyari('');
    // iki uç aynı ilçedeyse çıkışın adı köyüyle, mahallesiyle yazılır: başlık "A – A İntikali" olmasın
    if (araKucuk(HZ.cikisAd) === araKucuk(HZ.var.ad)) HZ.cikisAd = (await yerAdiYerel(HZ.cikis, 15, true)) || HZ.cikisAd;
    const ad_ = HZ.cikisAd + ' → ' + HZ.var.ad,
      pl = $('hzPl').value.trim().toUpperCase(),
      per = Math.max(0, parseInt($('hzPer').value) || 0);
    const pl_ = {
      ad: '⚡ ' + ad_,
      hz: 1,
      n: [{ ad: HZ.cikisAd, ll: HZ.cikis }].concat(HZ.ara, [HZ.var]),
      a: [{ plaka: pl, tip: $('hzTip').value, kom: '', er: per || '' }]
    };
    await Promise.race([hizliEskiSakla(), new Promise(r => setTimeout(r, 6000))]).catch(() => {});
    store.set('it_hizli', { t: Date.now(), ad: ad_, pl, var: HZ.var.ad, cikis: HZ.cikisAd });
    await plUygula(pl_, true);
  } catch (e) {
    hizliBekle(false);
    hizliUyari('tehlike', 'Oluşturulamadı: ' + (e.message || e));
  }
}
// Yenilemeden sonra (hızlı konvoy ya da plandan başlatma): takibi başlat; ilk konum gelince "başladı" iletisi gider, paylaşım penceresi açılır
function hizliSonra() {
  const h = store.get('it_hizli');
  if (!(h && !h.ok && Date.now() - h.t < 5 * 60000)) return;
  h.ok = 1;
  store.set('it_hizli', h);
  setTimeout(async () => {
    try {
      if (yon !== 'G') setYon('G');
    } catch (_) {}
    try {
      if (watchId == null) await startStop();
    } catch (_) {}
    hizliHaber(h);
  }, 2500);
}
/* "Başladı" iletisi takip gerçekten açılıp ilk konum gelince gider (v259: konum izni verilmese de "takip başladı" deniyordu). Adlar güzergahtan
   okunur: çıkış o sırada bulunulan yere alınmış olabilir (392) */
function hizliHaber(h, n = 0) {
  if (watchId == null || !lastFix) {
    if (n < 200) setTimeout(hizliHaber, 1000, h, n + 1);
    return;
  }
  setTimeout(async () => {
    const yol = intikalUclar(PTS).join(' → ');
    try {
      await msjGonder(((CFG.n || {}).hz ? '⚡ HIZLI KONVOY başladı: ' : '▶ İNTİKAL başladı: ') + yol + (h.pl ? ' · ' + h.pl : ''), '');
    } catch (_) {}
    htmlYaz(
      $('hzOkAlt'),
      '<h3 class="baslik-2 kes-2">' +
        esc(yol) +
        '</h3><p class="aciklama">Takip bu telefondan başladı. Linki paylaşın: açan herkes konvoyu canlı izler ve mesaj atar.</p>'
    );
    pencereAc('ovHizliOk');
  }, 1500);
}
hizliSonra();
// İzleme linkini paylaşır (açan konvoyu canlı izler ve mesaj atar)
function hizliIzlemePaylas() {
  const k = kisaKod();
  if (!k) {
    toast('İzleme linki yalnız kısa linkle kurulan telefonda üretilir; kurulumu kurucunun kısa linkiyle açın');
    return;
  }
  paylas(
    'HİSAR – ' +
      (intikalUclar(PTS).join(' → ') || 'Konvoy') + // çıkış, bulunulan yere alınmış olabilir (392)
      ' canlı izleme.\nLinki açın; konvoyu haritada canlı izleyin, uygulamadan mesaj atın:\n' +
      location.origin +
      location.pathname +
      '#a=' +
      k
  );
}
