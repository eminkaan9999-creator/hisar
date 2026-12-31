// ===== Hızlı konvoy: varış ve yol seçilir, izin beklemeden kurulur, başlar, paylaşılır =====
/* Ekranı "Yol tarifi"ninkidir (510, YT.kon): üstte çıkış, duraklar ve varış; altta yollar (süre, uzunluk, varış saati, üstündeki yerler), en
   altta araç satırı, "Kaydet" ve "Yola çık". Süre konvoyun hızıyladır (100 tarifSuresi), en çabuk yol seçili gelir. Seçilen yolun taslağı (394)
   arkada kurulur ve plana yazılır: bütün telefonlar o yolu çizer. Yolun üstündeki ilçeler kendiliğinden kontrol noktasıdır. */
// bas: çıkış { ll, dog: doğruluk (m), t: ne zaman alındı, ad, adi: adın aranması } · istek: süren konum isteği
// hm: haritadan seçme kipi { sec, vazgec } (350) · sec: dokunularak seçilen yol · kaba: bu yollar kaba konumdan hesaplandı (uyarısı yazılı)
// no: konvoy kaç kez kuruldu, is: kurulan (0: kurulmuyor), gider: güzergah kaydedildi, sayfa yenileniyor (dönülmez)
// arka: yollar ekrandayken yenileri hesaplanıyor (510 ytHesapla), arkaT: en son ne zaman başladı · tz: taslağın, sz: saatlerin zamanlayıcısı
const HZ = { bas: null, istek: null, hm: null, sec: null, kaba: 0, no: 0, is: 0, gider: 0, arka: 0, arkaT: 0, tz: 0, sz: 0 };
/* Çıkışın yeri: haritanın son bir dakikadaki konumu, yoksa telefondan taze konum (12 sn); alınamazsa null. Eski konum (önceki intikalin son
   yeri) çıkış sayılmaz (v247). yeni: eldeki konuma bakılmaz */
function hzKonum(yeni) {
  const k = !yeni && cikisAnlik(60000);
  if (k) return Promise.resolve(hzBasYaz(k));
  if (!HZ.istek)
    HZ.istek = benimKonum(12000).then(y => {
      HZ.istek = null;
      return y && hzBasYaz(y);
    });
  return HZ.istek;
}
// Çıkışı yazar; adı arkada bulunur, 100 m'den az yer değiştirdiyse eldeki ad durur
function hzBasYaz(k) {
  const o = HZ.bas,
    b = (HZ.bas = { ll: k.ll.slice(0, 2), dog: Math.round(k.dog || 0), t: Date.now(), ad: '', adi: null });
  if (o && hav(o.ll, b.ll) < 100) Object.assign(b, { ad: o.ad, adi: o.adi });
  else {
    const is = yerAdiBul(b.ll)
      .catch(() => ({ kisa: 'Çıkış' }))
      .then(y => {
        if (HZ.bas && HZ.bas.adi === is) {
          HZ.bas.ad = y.kisa;
          if (YT.kon) ytUstCiz();
        }
        return y.kisa;
      });
    b.adi = is;
  }
  return b;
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
// Hızlı konvoy ekranını açar (süren intikal ya da yol tarifi varsa önce sorulur). v: varış yeri belliyse { ad, ll } (yer kartından)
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
  if (YT.nav && !(await onay('Süren yol tarifi bitirilsin mi?', 'Ardından hızlı konvoyun varış yerini seçersiniz.', { evet: 'Bitir' })))
    return;
  if (!kimSor()) return;
  const tip = $('hzTip');
  if (!tip.options.length)
    htmlYaz(tip, '<option value="">Seçilmedi</option>' + TIPLER.map(x => '<option>' + esc(x) + '</option>').join(''));
  hzAracYaz();
  // buraya dek beklenmediyse dokunuşun içindeyiz: varış belli değilse arama klavyesiyle açılır (iPhone)
  ytAc({ kon: 1, ad: v && v.ad, ll: v && Array.isArray(v.ll) ? v.ll : null });
  hzKonum();
}
// Ekran hızlı konvoya geçti ya da ondan çıktı (510 ytKip)
function hzKip(kon) {
  clearInterval(HZ.sz);
  clearTimeout(HZ.tz);
  HZ.is = HZ.gider = HZ.arka = HZ.arkaT = HZ.kaba = 0;
  HZ.sec = null;
  $('ytUst').inert = $('ytAlt').inert = false;
  if (!kon) return;
  HZ.bas = null;
  HZ.sz = setInterval(hzTazele, 5000);
}
/* Ekran açık durdukça varış saatleri ilerler. Konum sonradan geldiyse ya da telefon yolların hesaplandığı yerden uzaklaştıysa (hzUzakta) yollar
   kendiliğinden yeniden hesaplanır */
function hzTazele() {
  if (document.hidden || HZ.is || HZ.hm || pencereUst()) return;
  const k = cikisAnlik(20000),
    b = HZ.bas;
  if (k && (YT.durum === 'konum' || (hzUzakta(k) && Date.now() - HZ.arkaT > 20000))) return void ytHesapla(2);
  if (k && HZ.kaba && b.dog >= 800 && k.dog < 800) {
    hzBasYaz(k);
    const e = document.querySelector('#ytOzet .yt-kaba');
    if (e) {
      sinifYaz(e, 'uyari', false);
      htmlYaz(e, hzKabaIc());
    }
  }
  document.querySelectorAll('#ytOzet .yt-sec small').forEach((e, i) => YT.R[i] && yaz(e.lastChild, hzVaris(YT.R[i])));
}
/* Ekrandaki yollar telefonun şimdiki yerinden (k) başlamıyor mu: kaba konumun yerine kesini geldi ya da telefon kilitliyken, araçtayken yol
   alındı. Yakınsa yalnız çıkış kayar, yol aynı kalır (hizliBasla) */
function hzUzakta(k) {
  const b = HZ.bas,
    ilk = YT.n[0].ll;
  if (YT.durum || !b || !ilk) return false;
  const d = hav(k.ll, ilk);
  return d > Math.max(1000, 2 * k.dog) || (b.dog >= 100 && k.dog < b.dog / 3 && d > 200);
}
const hzVaris = r => saatGun(Date.now() + r.s * 1000);
// Çıkış satırı: "Konumunuz · Dereköy"
const hzCikisYazi = () => (HZ.bas && HZ.bas.ad && !/^Konum /.test(HZ.bas.ad) ? 'Konumunuz · ' + HZ.bas.ad : 'Konumunuz');
// Başka bir şeye dokunuldu (yol, nokta değişti): kurulmakta olan konvoydan vazgeçilir
function hzBirak() {
  if (!HZ.is) return;
  HZ.is = 0;
  hzDip();
}
// Araç ve personel satırı: yazılanlar, bir şey yazılmadıysa isteğe bağlı olduğu
function hzAracYaz() {
  const a = hzArac();
  yaz($('ytAracAlt'), [a.tip, a.pl, a.per ? a.per + ' personel' : ''].filter(Boolean).join(' · ') || 'İsteğe bağlı');
}
const hzArac = () => ({
  tip: $('hzTip').value,
  pl: $('hzPl').value.trim().toUpperCase(),
  per: Math.max(0, parseInt($('hzPer').value) || 0)
});
// Plandaki araç satırı
const hzPlanArac = () => (a => [{ plaka: a.pl, tip: a.tip, kom: '', er: a.per || '' }])(hzArac());
/* Yolun ne kadarı otoyol: 2 yarıdan çoğu, 1 bir bölümü, 0 adına yazılmayacak kadar azı (400 km'nin 8'i çevre yolu), -1 yok (5 km'den az) */
const hzOtoPay = (oto, d) => (oto < 5000 ? -1 : oto < d * 0.1 ? 0 : oto < d * 0.5 ? 1 : 2);
/* Bulunan yolun (r: 510 ytYolNesne, rt: yol servisinin ya da telefondaki ağın yanıtı) konvoya göre süresi (s), otoyol metresi (oto), payı ve adına
   yazılan, en çok gidilen yolun numarası ya da adı (no) */
function hzYol(r, rt) {
  const U = {},
    oto = n => /^O-\d/.test(n);
  for (const s of r.st) {
    const n = yolNo(s.ref) || s.name;
    if (n) U[n] = (U[n] || 0) + (+s.distance || 0);
  }
  const en = Object.keys(U).sort((a, b) => U[b] - U[a]);
  r.s = tarifSuresi(rt);
  r.oto = en.reduce((t, n) => t + (oto(n) ? U[n] : 0), 0);
  r.pay = hzOtoPay(r.oto, r.d);
  r.no = en.find(n => oto(n) === r.pay > 0) || '';
  return r;
}
/* Yolları çabuktan yavaşa dizer, adlarını ("Otoyoldan (O-31)", "Kısmen otoyoldan (O-5)", "Otoyolsuz (D200)") ve üstlerindeki kontrol noktalarını
   (394 scNokta) yazar */
function hzYollar(Y, yanit) {
  const R_ = Y.map((r, i) => r && hzYol(r, yanit[i]))
      .filter(Boolean)
      .sort((a, b) => a.s - b.s),
    otoVar = R_.some(r => r.pay > 0),
    adlar = YT.n.map(x => x.ad).concat((HZ.bas && HZ.bas.ad) || []);
  HZ.kaba = !!HZ.bas && HZ.bas.dog >= 800;
  for (const r of R_) {
    const no = r.no && ' (' + r.no + ')';
    r.ad =
      r.pay > 0
        ? (r.pay > 1 ? 'Otoyoldan' : 'Kısmen otoyoldan') + no
        : otoVar && r.pay < 0
          ? 'Otoyolsuz' + no
          : r.no
            ? r.no + ' üzerinden'
            : 'Ara yollardan';
    r.D = syDizin(r.g);
    r.N = scNokta(
      r.D,
      ytDurakYeri(r).map(m => ({ r: m })),
      adlar
    );
  }
  // satırında aynı şey yazan yollardan hem geç hem uzun olanı seçenek değildir (duraklı yolda üçüncüsü öyle çıkıyordu); dokunularak seçilen kalır
  const sec = R_.length && R_[hzSecili(R_)];
  return R_.filter((r, i) => r === sec || !R_.slice(0, i).some(x => hzYolAdi(x) === hzYolAdi(r) && x.d <= r.d));
}
/* Yol yeniden hesaplandı (konum kesinleşti, yol alındı, durak eklendi, varış yakına alındı): dokunularak seçilmiş yolun önümüzde kalan bölümünün
   yarısından çoğu yenilerden birinin üstündeyse o seçili gelir, yoksa en çabuğu. Dönen: R_'deki sırası */
function hzSecili(R_, D = HZ.sec && HZ.sec.D) {
  if (!D) return 0;
  const { G, C } = D,
    top = C[C.length - 1],
    b = syYakin(G, C, R_[0].g[0], 0, top),
    bas = b.off < 1000 ? b.s : 0,
    yer = Array.from({ length: 40 }, (_, i) => syYer(G, C, bas + ((top - bas) * (i + 0.5)) / 40)),
    pay = R_.map(r => {
      const e = (r.D = r.D || syDizin(r.g));
      return yer.filter(p => syYakin(e.G, e.C, p, 0, e.C[e.C.length - 1]).off < 150).length;
    }),
    en = pay.indexOf(Math.max(...pay));
  return pay[en] > 20 ? en : 0;
}
// Seçilen yolun taslağı arkada kurulur: "Yola çık"a basınca beklenmez. Yollara art arda dokunanınki yalnız sonuncu için
function hzHazirla() {
  clearTimeout(HZ.tz);
  HZ.tz = setTimeout(() => YT.kon && !YT.durum && YT.R[YT.sec] && ytTaslak(YT.R[YT.sec]), 500);
}
/* Şimdi çıkılırsa yolda kar, buzlanma ya da sis bekleniyorsa (790 yolRiski) yolun satırında yazar: iki yoldan hangisinin açık olduğu seçerken
   görülür. Sonradan gelir; satırın boyu değişmez, düğme yerinde kalır */
async function hzHava() {
  const R_ = YT.R;
  await Promise.all(R_.map(async r => (r.risk = await yolRiski(r.D, Date.now(), r.s).catch(() => ''))));
  if (YT.kon && YT.R === R_)
    document.querySelectorAll('#ytOzet .yt-sec .etiket').forEach((e, i) => {
      yaz(e, R_[i].risk);
      gizle(e, !R_[i].risk);
    });
}
// Kaba konum uyarısının içi. Uyarı ekrandayken konum kesinleşirse yazısı değişir, yeri ve boyu kalır: altındaki yollar oynamaz
function hzKabaIc() {
  const d = HZ.bas.dog,
    kaba = d >= 800;
  return (
    ik(kaba ? 'uyari' : 'onay') +
    '<div>' +
    (kaba ? 'Konum ±' + ondalik(d / 1000) + ' km sapmalı.' : 'Konum kesinleşti.') +
    '<button type="button" class="dugme sessiz kucuk' +
    (kaba ? '' : ' yt-bos') +
    '" data-is="kaba">Kesin konumu açın</button></div>'
  );
}
// "Otoyoldan (O-5) · Susurluk, Karacabey"
const hzYolAdi = r => [r.ad].concat(r.N.map(n => n.ad).join(', ') || []).join(' · ');
// Yolların listesi (510 ytOzet): süre ve uzunluk, varış saati, otoyoldan mı gittiği, üstündeki yerler ve hava riski
function hzYolListe() {
  return (
    (HZ.kaba ? '<div class="bildiri yt-kaba' + (HZ.bas.dog >= 800 ? ' uyari' : '') + '">' + hzKabaIc() + '</div>' : '') +
    '<div class="liste" role="group" aria-label="Yol seçenekleri">' +
    YT.R.map(
      (r, i) =>
        '<button type="button" class="satir yt-sec' +
        (i === YT.sec ? ' secili' : '') +
        '" data-is="alt" data-no="' +
        i +
        '" aria-pressed="' +
        (i === YT.sec) +
        '"><span class="satir-govde"><span class="yt-sec-ust"><b>' +
        sureY(r.s) +
        '</b><span>' +
        kmYaz(r.d) +
        '</span><small><i>varış </i><span>' +
        hzVaris(r) +
        '</span></small></span><span class="yt-sec-alt"><span class="satir-alt kes">' +
        esc(hzYolAdi(r)) +
        '</span><span class="etiket uyari"' +
        (r.risk ? '' : ' hidden') +
        '>' +
        esc(r.risk || '') +
        '</span></span></span>' +
        ik('onay') +
        '</button>'
    ).join('') +
    '</div>'
  );
}
// En alttaki düğmeler: varış seçilmediyse ana düğme onu seçtirir; konvoy kurulurken beklemededir
function hzDip() {
  const g = $('ytGit'),
    is = !!HZ.is;
  yaz(g.querySelector('span'), YT.n.some(x => !x.ben && !x.ll) ? 'Varış yerini seç' : 'Yola çık');
  sinifYaz(g, 'yukleniyor', is);
  g.setAttribute('aria-busy', String(is));
  $('ytKay').disabled = is || !!YT.durum || !YT.R.length;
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
/* "Yola çık": yeni plan (çıkış, duraklar, yolun üstündeki kontrol noktaları, varış, seçilen yolun taslağı) herkese yayılır ve sayfa yenilenir;
   takip yenilemeden sonra başlar (hizliSonra). Çıkış şimdiki yerdir: eldeki konum eskiyse (telefon kilitliydi) yenisi beklenir, yollar başka bir
   yerden hesaplandıysa yeniden hesaplanır. Yol daha hesaplanıyorsa beklenir, hesaplanamadıysa noktalarla çıkılır */
async function hizliBasla() {
  if (HZ.is) return;
  if (watchId != null) return toast('Önce süren intikali durdurun');
  const eksik = YT.n.findIndex(x => !x.ben && !x.ll);
  if (eksik >= 0) return ytNoktaSec(eksik);
  const is = (HZ.is = ++HZ.no),
    surer = () => HZ.is === is && YT.kon;
  hzDip();
  try {
    if (!(await yeniKonvoySor()) || !surer()) return;
    const yeni = !!HZ.bas && Date.now() - HZ.bas.t < 60000 ? HZ.bas : null,
      yer = cikisAnlik(60000) || yeni || (await hzKonum(1));
    if (!surer()) return;
    if (!yer && !HZ.bas) {
      toast('Konum alınamadı. Telefonun konum iznini açın.');
      ytDurum('konum');
      return;
    }
    if (yer && (YT.durum === 'konum' || hzUzakta(yer))) ytHesapla(2);
    for (let i = 0; (YT.durum === 'hesap' || HZ.arka) && surer() && i < 150; i++) await new Promise(r => setTimeout(r, 100));
    if (!surer()) return;
    // yeni yerden hesaplanamadıysa eldeki yollar geride başlar, noktaları geçilmiştir: yalnız seçilen duraklar ve varışla çıkılır
    const s = !YT.durum && !(HZ.bas && hzUzakta(HZ.bas)) && YT.R[YT.sec],
      t = s && (await ytTaslak(s)),
      // yol hesaplandıktan sonra yer değiştirdiyse çıkış şimdiki yerdir; oynamayan konumda hesaplanan bacak geçerli kalsın
      eski = HZ.bas,
      k = cikisAnlik(60000),
      b = eski && !(k && hav(k.ll, eski.ll) > Math.max(50, k.dog)) ? eski : hzBasYaz(k || yer);
    if (!surer()) return;
    const kisa = ad => String(ad || 'Nokta').slice(0, 40),
      varis = kisa(YT.n[YT.n.length - 1].ad);
    let cikis = b.ad || (await Promise.race([b.adi, new Promise(r => setTimeout(r, 4000))])) || (await yerAdiYerel(b.ll, 15)) || 'Çıkış';
    // iki uç aynı ilçedeyse çıkışın adı köyüyle, mahallesiyle yazılır: başlık "A – A İntikali" olmasın
    if (araKucuk(cikis) === araKucuk(varis)) cikis = (await yerAdiYerel(b.ll, 15, true)) || cikis;
    cikis = kisa(cikis);
    // başa dönülen güzergahta ("Konumunuz") son noktanın adı da çıkışınkidir
    const n = (t ? t.P : YT.n).map(x => ({ ad: x.ben ? cikis : kisa(x.ad), ll: (x.ll || b.ll).map(Number) })),
      a = hzPlanArac(),
      ad_ = cikis + ' → ' + n[n.length - 1].ad,
      oynadi = hav(b.ll, n[0].ll) > 50;
    n[0].ll = b.ll.slice();
    if (t && t.S)
      scBacakYaz(
        n.map(x => x.ll),
        t.S,
        t.L && t.L.map((y, i) => (i || !oynadi ? y : null)) // çıkışın yeri değiştiyse ilk bacak yeniden hesaplanır
      );
    await Promise.race([hizliEskiSakla(), new Promise(r => setTimeout(r, 6000))]).catch(() => {});
    if (!surer()) return;
    // yeni konum alınamadıysa (k yok) çıkış, yola çıktıktan sonra gelen ilk konumla yerine alınır (392 cikisKarar `eski`)
    store.set('it_hizli', {
      t: Date.now(),
      ad: ad_,
      pl: a[0].plaka,
      var: n[n.length - 1].ad,
      cikis,
      k: k || Date.now() - b.t < 60000 ? { ll: b.ll, dog: b.dog } : 0
    });
    // bundan sonra dönülmez: sayfa yenilenene dek ekrana dokunulmaz, geri tuşu kapatmaz (510 ytKapat)
    HZ.gider = is;
    $('ytUst').inert = $('ytAlt').inert = true;
    await plUygula({ ad: '⚡ ' + ad_, hz: 1, dog: b.dog, yol: (t && t.S) || undefined, n, a }, true);
    // sayfa birazdan yenilenir; yenilenmediyse ekran yeniden kullanılabilsin
    setTimeout(hzBitti, 10000, is);
  } catch (e) {
    toast('Oluşturulamadı: ' + (e.message || e));
    hzBitti(is);
  } finally {
    if (!HZ.gider) hzBitti(is);
  }
}
// Konvoyun kurulması bitti ya da yarıda kaldı: ekran yeniden dokunulur
function hzBitti(is) {
  if (HZ.is !== is) return;
  HZ.is = HZ.gider = 0;
  $('ytUst').inert = $('ytAlt').inert = false;
  hzDip();
}
/* Sayfa yenilendikten sonra (hızlı konvoy ya da plandan başlatma; 730 basla) takip hemen başlar: önceden 2,5 sn boyunca ana ekran "Yola çık"
   diye bekliyordu. İlk konum gelince "başladı" iletisi gider, paylaşım penceresi açılır */
async function hizliSonra() {
  const h = store.get('it_hizli');
  if (!(h && !h.ok && Date.now() - h.t < 5 * 60000)) return;
  h.ok = 1;
  store.set('it_hizli', h);
  ytUnut(); // yeni intikale çıkılıyor: sayfa yenilenmeden süren yol tarifi geri gelmez (511)
  try {
    if (yon !== 'G') setYon('G');
  } catch (_) {}
  try {
    // çıkış az önce bulunulan yere kondu: yeni konum beklenmez (392 cikisHazirla). k 0: çıkış eski bir konumla kondu
    if (watchId == null) await startStop({ k: Date.now() - h.t < 60000 ? h.k : null, eski: h.k === 0 ? h.t : 0 });
  } catch (_) {}
  hizliHaber(h);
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
