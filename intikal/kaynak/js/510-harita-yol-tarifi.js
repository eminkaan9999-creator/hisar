// ===== Yol tarifi: başlangıç/durak/varış (#ytUst), özet ve seçenekler (#ytAlt), adım adım sesli yönlendirme (#ytNav) =====
// Yol servisten ya da telefondaki yol ağından (515) alınır; dönüşlerin oku, sözü ve sesi intikaldeki yönlendirmeninkidir (512). Planlarken
// (body.ytAcik) üst parça ekranın üst kenarına, alt parça alt kenarına yapışıktır; alttaki harita çubuğunu ve sekmeleri örter. Yönlendirmede
// (YT.nav, body.ytYolda) üstte sıradaki dönüşün bandı (#ytNav), güzergah satırının yerinde kalan süre, yol ve varış (#ytSur) durur; harita çubuğu
// ve sekmeler yerinde kalır. Ekrana yazım yaz/htmlYaz ile, yalnız değer değişince.

// kon: ekran hızlı konvoyun (310): yola çıkılacak yol seçilir · n: noktalar ({ad, ll} ya da {ben:1} = telefonun konumu) · R: bulunan yollar ·
// sec: seçili yol · ly: yollar · lp: noktalar
// durum: '' (sonuç) | eksik | hesap | konum | cevrimdisi | hata | yok · sira/ac: süren hesabın numarası ve iptali
// oto: yol bulununca yönlendirme kendiliğinden başlar · takip: açılırken haritanın aracı izleyip izlemediği
// yer: yoldaki yerimiz (m), bi: çizginin hangi parçasında, geri: art arda kaç konumdur geriye gidiyor, yolda: yolun üstünde miyiz
// durT: ne zamandır duruyor · durak: varıldığı söylenen son durak (an: ne zaman, yk: ona en çok ne kadar
// yaklaşıldı, durdu: orada duruldu, bekler: hâlâ orada, kalkti: oradan ne zaman kalkıldı) · yon: gidiş yönü · hesapta: yoldan çıkıldı, yenisi hesaplanıyor · ses: söylenenler
// sn: kalan süre · yazT: yoldaki yer telefona en son ne zaman yazıldı (511: uygulama kapansa da yönlendirme sürer) · tut: seçilen yol (513) · basT: yönlendirmenin
// başladığı an
const ytBos = () => [
  { ad: 'Konumunuz', ben: 1 },
  { ad: '', ll: null }
];
const YT = {
  kon: false,
  n: ytBos(),
  R: [],
  sec: 0,
  ly: L.layerGroup(),
  lp: L.layerGroup(),
  acik: false,
  durum: 'eksik',
  durumMetin: '',
  sira: 0,
  ac: null,
  oto: 0,
  takip: null,
  hepsi: false,
  renk: null,
  nav: false,
  w: null,
  son: null,
  izT: 0,
  sonT: null,
  ben: null,
  bi: 0,
  yer: 0,
  geri: 0,
  durT: 0,
  durak: null,
  yolda: false,
  yon: null,
  yonLL: null,
  sapma: 0,
  sonHesap: 0,
  hesapta: 0,
  ses: null,
  kim: null,
  sn: 0,
  yazT: 0,
  tut: null,
  tutZ: 0,
  basT: 0
};
// Yol numarası tek yazılışla ("D 795;D785" → "D795"): aynı yol özette iki kez yazılıyordu (v259). Otoyol tabeladaki gibi: "O-5"
function yolNo(ref) {
  return String(ref || '')
    .split(';')[0]
    .trim()
    .replace(/^([A-ZÇĞİÖŞÜ]+)[\s.-]*(?=\d)/, (_, h) => (h === 'O' ? 'O-' : h));
}
// Mesafe yazımı (başka alanlar da kullanır; biçim sözleşmedir): 380 m · 4.2 km · 37 km
function kmYaz(m) {
  return m < 995 ? Math.round(m / 10) * 10 + ' m' : ondalik(m / 1000, m < 9950 ? 1 : 0) + ' km';
}
// Süre yazımı: 45 dk · 2 sa 5 dk
function sureY(s) {
  const d = Math.max(1, Math.round(s / 60));
  return d < 60 ? d + ' dk' : Math.floor(d / 60) + ' sa' + (d % 60 ? ' ' + (d % 60) + ' dk' : '');
}
// Tasarım rengini okur (harita tuvale çizer: CSS değişkeni doğrudan kullanılamaz). Saklanmaz: gün batınca görünümle birlikte değişir
function ytRenk(ad, yedek) {
  try {
    return getComputedStyle(document.documentElement).getPropertyValue(ad).trim() || yedek;
  } catch (_) {
    return yedek;
  }
}

// ---------------------------------------------------------------- planlama ----------------------------------------------------------------
// Yol tarifini açar; hedef verilirse konumdan oraya hesaplar, verilmezse varış noktası seçimi açılır. hedef.n: noktaların hepsi hazır (516, 640) ·
// hedef.kon: hızlı konvoy (310) · hedef.yol, son: telefonda duran yol ve üstündeki yer, yönlendirme oradan sürer (511)
function ytAc(hedef) {
  /* v237: güvenli modda yol telefonda, kendi yol ağımızla hesaplanır (515); dışarıya konum gitmez */
  document.querySelectorAll('.ov.open').forEach(ov => {
    if (!ov.hasAttribute('data-kalici')) pencereKapat(ov);
  });
  try {
    cekmeceKapat();
  } catch (_) {}
  try {
    if (OLC.on) olcBitir();
  } catch (_) {}
  if (HZ.hm) hzHaritaBitir();
  const h = hedef || {},
    kon = !!h.kon;
  if (kon !== YT.kon || kon || h.ll || h.n) {
    if (YT.nav) ytNavDur();
    YT.n = h.n || ytBos();
    YT.tut = null;
    if (h.ll) {
      const b = h.bas && h.bas.ll; // başka bir yerden (asistan: "Çorum'dan Yozgat'a yol tarifi")
      if (b) YT.n[0] = { ad: yerAdKisa(h.bas.ad) || 'Başlangıç', ll: [+b[0], +b[1]] };
      YT.n[1] = { ad: yerAdKisa(h.ad) || 'Varış noktası', ll: [+h.ll[0], +h.ll[1]] };
    }
    YT.hepsi = false;
    ytKip(kon);
  }
  const ilk = !YT.acik;
  if (ilk) {
    YT.acik = true;
    YT.takip = follow;
    follow = false;
    document.body.classList.add('ytAcik');
    rotaKatmanUygula();
    gizle($('ytUst'), false);
    gizle($('ytAlt'), false);
    try {
      if (!map.hasLayer(YT.ly)) YT.ly.addTo(map);
      if (!map.hasLayer(YT.lp)) YT.lp.addTo(map);
    } catch (_) {}
    katCipler($('ytKat'));
    geriEkle('yolTarifi', ytKapat);
  }
  ytUstCiz();
  if (YT.nav) return;
  if (h.yol) {
    YT.R = [h.yol];
    YT.sec = 0;
    if (h.tut) ytTut(h.yol, 1);
    ytDurum('');
    return ytNavBasla(1, h.son);
  }
  ytHesapla();
  const eksik = YT.n.findIndex(x => !x.ben && !x.ll);
  if (ilk && eksik >= 0) ytNoktaSec(eksik);
}
// Ekranın iki işi: yol tarifi ve hızlı konvoy (310). Parçaların yeri aynıdır; hızlı konvoyda çıkış hep bulunulan yerdir, altta araç satırı,
// "Kaydet" ve "Yola çık" durur
function ytKip(kon) {
  YT.kon = kon;
  sinifYaz(document.body, 'ytKon', kon);
  yaz($('ytAltBaslik'), kon ? 'Hızlı konvoy' : 'Yol tarifi');
  ['ytKapat', 'ytKapat2'].forEach(i => $(i).setAttribute('aria-label', kon ? 'Hızlı konvoyu kapat' : 'Yol tarifini kapat'));
  gizle($('ytFoto'), kon);
  gizle($('ytDip'), !kon);
  hzKip(kon);
  rotaKatmanUygula(); // yeni yol seçilirken yüklü güzergah çizilmez (370)
}
// Yol tarifini kapatır: yönlendirme, süren hesap, katmanlar ve sayaçlar temizlenir; harita önceki izleme durumuna döner
function ytKapat() {
  if (!YT.acik) return;
  // konvoy kaydedildi, sayfa yenilenince yola çıkar (310 hizliBasla): geri tuşu, çıkılmamış gibi ana ekranı göstermez
  if (HZ.gider) return geriEkle('yolTarifi', ytKapat);
  YT.acik = false;
  if (HZ.hm) hzHaritaBitir();
  if (YT.kon) {
    YT.n = ytBos();
    ytKip(false);
  }
  ytNavDur();
  YT.sira++;
  try {
    if (YT.ac) YT.ac.abort();
  } catch (_) {}
  YT.ac = null;
  YT.oto = 0;
  YT.tut = null;
  document.body.classList.remove('ytAcik');
  rotaKatmanUygula();
  gizle($('ytUst'), true);
  gizle($('ytAlt'), true);
  YT.ly.clearLayers();
  YT.lp.clearLayers();
  YT.R = [];
  poiCiz(); // haritadaki yerler yeniden güzergahınkiler olur (470)
  geriSil('yolTarifi');
  if (ARA.secim && pencereAcikMi('ovAra')) pencereKapat('ovAra');
  if (YT.takip && watchId != null) {
    const b = $('bOrtala');
    if (b) b.click();
  } else if (YT.takip != null) follow = YT.takip;
  YT.takip = null;
  if (CS.izle && CS.yayinT) izleGit(); // yol tarifindeyken izlemeye alınan konvoya (090)
}
// Üst katmandaki noktalar (dörtten çok noktada ara duraklar tek satırda toplanır)
function ytUstCiz() {
  const N = YT.n,
    son = N.length - 1,
    kisa = N.length > 3 && !YT.hepsi;
  let h = '';
  N.forEach((x, i) => {
    if (kisa && i > 0 && i < son) {
      if (i === 1)
        h +=
          '<div class="yt-nokta" role="listitem"><span class="yt-nokta-ik">' +
          ik('uc-nokta') +
          '</span><button type="button" class="yt-alan" data-is="hepsi" aria-expanded="false"><span class="kes">' +
          (son - 1) +
          ' ara durak · göster</span></button></div>';
      return;
    }
    const rol = i === 0 ? 'Başlangıç' : i === son ? 'Varış' : i + '. durak';
    const ad_ = x.ben ? (YT.kon && !i ? hzCikisYazi() : 'Konumunuz') : x.ll ? x.ad || 'Seçilen nokta' : '';
    const bos = i === 0 ? 'Başlangıç seçin' : i === son ? 'Varış noktası seçin' : 'Durak seçin';
    h +=
      '<div class="yt-nokta" role="listitem"><span class="yt-nokta-ik ' +
      (i === 0 ? 'bas' : i === son ? 'son' : 'ara') +
      '">' +
      (i === 0 ? ik('konumum') : i === son ? ik('damali-bayrak') : '<b>' + i + '</b>') +
      '</span><button type="button" class="yt-alan' +
      (ad_ ? '' : ' bos') +
      '" data-is="sec" data-no="' +
      i +
      '" aria-label="' +
      rol +
      ': ' +
      esc(ad_ || 'seçilmedi') +
      '"><span class="kes">' +
      esc(ad_ || bos) +
      '</span></button>' +
      (i > 0 && i < son
        ? '<button type="button" class="dugme-ik" data-is="sil" data-no="' +
          i +
          '" aria-label="' +
          rol +
          ' kaldır">' +
          ik('kapat') +
          '</button>'
        : '') +
      '</div>';
  });
  htmlYaz($('ytNok'), h);
  $('ytEkle').disabled = N.length >= 10;
}
// Üst katmana dokunuş: nokta seç, ara durağı kaldır, toplanmış durakları aç
function ytUstTikla(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const i = +b.dataset.no;
  if (b.dataset.is === 'sec') {
    if (YT.kon && !i)
      ytHesapla(1); // hızlı konvoyun çıkışı bulunulan yerdir: konum yeniden alınır
    else ytNoktaSec(i);
  } else if (b.dataset.is === 'sil') {
    YT.n.splice(i, 1);
    YT.oto = 0;
    ytUstCiz();
    ytHesapla();
  } else if (b.dataset.is === 'hepsi') {
    YT.hepsi = true;
    ytUstCiz();
  }
}
// Bir noktayı Ara penceresinden seçtirir
function ytNoktaSec(i) {
  if (i < 0 || i >= YT.n.length) return;
  const son = YT.n.length - 1;
  hzBirak();
  ytArat(
    i === 0 ? 'Başlangıç noktası' : i === son ? 'Varış noktası' : i + '. durak',
    x => {
      if (!YT.acik) return;
      YT.n[i] = x.ben ? x : { ad: x.ad, ll: x.ll };
      YT.oto = 0;
      ytUstCiz();
      ytHesapla();
    },
    i > 0 && i < son
  );
}
// Aramada (520) "Konumunuz" ve "Haritadan seç" de vardır; hızlı konvoyda "Konumunuz" yalnız durak varken çıkar (gidip buraya dönülecek). yol: 1
// durak seçiliyor
function ytArat(baslik, sec, yol) {
  araSec(baslik, Object.assign(sec, { harita: 1, bensiz: YT.kon && YT.n.length < 3, yol }));
}
// "+": yeni durak (varıştan önce) seçtirir
function ytEkleSec() {
  if (YT.n.length >= 10) return;
  hzBirak();
  ytArat('Yeni durak', x => YT.acik && ytDurakEkle(x), 1);
}
/* Eklenen durağın YT.n'deki sırası (v270): yolda ondan sonra gelen ilk durağın önü. Hep varıştan hemen önceye konuyor, ilerideki duraktan geri
   dönülüyordu. Yol aynı yerden iki kez geçiyorsa ilk geçiş sayılır; giderken yalnız kalan yola bakılır. Yol daha hesaplanmadıysa yolu kuş uçuşu
   en az uzatan sıra. p: yolun üstündekilerin listesinden seçildiyse kaydı (470; d: metresi) */
function ytDurakSira(ll, p) {
  const N = YT.n,
    son = N.length - 1,
    s = YT.R[YT.sec];
  if (!ll) return son;
  if (!s) {
    const uz = (a, b) => (a && b ? hav(a, b) : 0),
      ek = i => uz(N[i - 1].ll, ll) + uz(ll, N[i].ll) - uz(N[i - 1].ll, N[i].ll);
    let en = son;
    for (let i = son - 1; i > 0; i--) if (ek(i) <= ek(en)) en = i;
    return en;
  }
  const D = ytListe(s),
    bas = YT.nav ? YT.yer : 0,
    yeri = (p, b = s.C[s.C.length - 1]) => syYakin(s.g, s.C, p, bas, b);
  let d = p && p.im && p.im === (yolum() || {}).im ? p.d : null;
  if (d == null) {
    const en = yeri(ll);
    for (let q = en; q.off < en.off + 150; q = yeri(ll, d - 2000)) {
      d = q.s;
      if (d - 2000 <= bas) break;
    }
  }
  const i = N.findIndex((x, i) => i && i < son && x.ll && (D.find(q => q.dur && q.ll === x.ll) || { d: yeri(x.ll).s }).d > d);
  return i > 0 ? i : son;
}
// Durak ekler ve yolu yeniden hesaplar (yönlendirme sürüyorsa yeni yolla devam eder); cik: YT.n'den yerine konduğu durak (776)
function ytDurakEkle(x, cik) {
  if (!x || (!x.ll && !x.ben)) return;
  if (YT.n.length >= 10 && !cik) {
    toast('En çok 8 ara durak eklenebilir');
    return;
  }
  const nav = YT.nav,
    d = x.ben ? { ad: 'Konumunuz', ben: 1 } : { ad: yerAdKisa(x.ad) || 'Durak', ll: [+x.ll[0], +x.ll[1]] };
  if (nav) ytGecilenAt();
  // hızlı konvoyun seçili yolu kendiliğinden seçilmiş olsa da durur: duraklı yolda servis yalnız kendi en çabuğunu verir (513)
  if (YT.kon && !YT.tut && YT.R.length > 1) ytTut(YT.R[YT.sec], 1);
  const N = YT.n.slice();
  YT.n.splice(ytDurakSira(d.ll, x.yer), 0, d);
  if (cik) YT.n = YT.n.filter(q => q !== cik);
  const soz = (cik ? 'Durak değişti: ' : 'Durak eklendi: ') + d.ad;
  toast(nav ? (cik ? 'Durak değişiyor: ' : 'Durak ekleniyor: ') + d.ad : soz);
  ytDurakHesap(nav, N, cik ? 'durak değişmedi' : 'durak eklenmedi', soz);
}
// Duraklar değişti. Giderken yeni yol bulunamazsa eski yol sürer ve duraklar onunkiler (N) kalır; olmadi: o zaman yazılan, soz: bulununca yazılan
function ytDurakHesap(nav, N, olmadi, soz) {
  ytUstCiz();
  ytHesapla().then(ok => {
    if (!nav) return;
    if (ok === false && YT.nav) {
      YT.n = N;
      ytUstCiz();
    }
    ytYeniYol(ok, olmadi);
    if (ok && soz) toast(soz);
  });
}
// Durakları (YT.n'deki sıraları) yoldan çıkarır; giderken yeni yolla sürer (asistan 776: "durağı atla")
function ytDurakCikar(L) {
  const nav = YT.nav,
    X = L.map(i => YT.n[i]);
  if (nav) ytGecilenAt();
  const N = YT.n;
  YT.n = N.filter((x, i) => !i || i === N.length - 1 || !X.includes(x));
  YT.oto = 0;
  ytDurakHesap(nav, N, 'durak kaldı');
}
/* Giderken yeniden hesaptan önce: başlangıç bulunulan yerdir, geçilen duraklar düşer. v258'de giderken eklenen durak yolu geçilmiş durağa geri
   götürüyordu. Geçilen durağın işareti silinir: hesap yapılamazsa eski yol sürer, sonraki hesapta bir daha sayılmaz */
function ytGecilenAt() {
  const s = YT.R[YT.sec];
  let gec = 0;
  (s ? s.st : []).forEach((st, i) => {
    // durak, varış adımının kendi yeridir (K[i - 1]); yoldan uzaktaysa yolun ona en yakın yerine gelince uğranmış sayılır (515 bag)
    if (!st._durak || st._gec) return;
    const vardi = ytListe(s).some(x => x.dur === st._durak && x.soylendi);
    if (!vardi && s.K[i - 1] - Math.min(st.bag || 0, 400) > YT.yer + 30) return;
    st._gec = 1;
    gec++;
  });
  YT.n.splice(0, 1 + gec, { ad: 'Konumunuz', ben: 1 });
}
// Başlangıç ile varışı (duraklar dâhil bütün sırayı) ters çevirir
function ytDegistir() {
  if (YT.nav) return;
  YT.n.reverse();
  YT.oto = 0;
  ytUstCiz();
  ytHesapla();
}
/* Telefonun konumu: taze konumların en yenisi (biten yönlendirmenin son konumu, haritanınkinden iki dakika geride kalabiliyordu), yoksa tek
   seferlik konum isteği, o da olmazsa son bilinen konum (eski: 1) */
async function ytBenKonum() {
  const ben = watchId != null && lastFix, // izleyen telefonda lastFix konvoyun yeridir: yol tarifi komutanı konvoyun yanından başlatıyordu (v259)
    son = [YT.son && [YT.son.ll, YT.son.t], ben && [ben, lastFixT || 0], GM.ll && [GM.ll, GM.t]]
      .filter(x => x && Date.now() - x[1] < 120000)
      .sort((a, b) => b[1] - a[1])[0];
  if (son) return { ll: son[0].slice() };
  try {
    const p = await new Promise((ok, no) =>
      navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 })
    );
    return { ll: [p.coords.latitude, p.coords.longitude] };
  } catch (e) {
    if (e && e.code === 1) konumKapaliYaz(true); // izin kapalı: kartta "Konumu aç" (302)
  }
  let eski = ben;
  try {
    eski = eski || GM.ll;
  } catch (_) {}
  return eski ? { ll: eski.slice(), eski: 1 } : null;
}
// OSRM yolunu iç biçime çevirir (geometri [enlem, boylam]; süre kamyon payıyla ×1,12; ara durak varışları işaretli)
function ytYolNesne(rt) {
  try {
    const g = rt.geometry.coordinates.map(c => [+c[1], +c[0]]);
    if (g.length < 2) return null;
    const legs = rt.legs || [];
    legs.forEach((l, li) =>
      (l.steps || []).forEach(s => {
        if (li < legs.length - 1 && s.maneuver && s.maneuver.type === 'arrive') s._durak = li + 1;
      })
    );
    const st = legs.flatMap(l => l.steps || []);
    const via = [
      ...new Set(
        st
          .filter(s => s.distance > 8000)
          .map(s => yolNo(s.ref) || s.name)
          .filter(Boolean)
      )
    ]
      .slice(0, 2)
      .join(', ')
      .slice(0, 80);
    return { d: +rt.distance || 0, s: (+rt.duration || 0) * 1.12, g, st, via, H: ygOku(rt) };
  } catch (_) {
    return null;
  }
}
/* Yolu hesaplar; yeni hesap başlayınca eskisi iptal olur, geç gelen eski yanıt yazılmaz. Yol bulunduysa true, bulunamadıysa false, yerini yeni
   bir hesap aldıysa null döner. yeni: 1 hızlı konvoyda eldeki konuma bakılmaz · 2 kendiliğinden (konum geldi, telefon yer değiştirdi): basılmış
   "Yola çık" bırakılmaz, hızlı konvoyun ekrandaki yolları yenisi bulunana dek durur */
async function ytHesapla(yeni) {
  const no = ++YT.sira,
    arkada = yeni === 2 && YT.kon && !YT.durum && YT.R.length > 0;
  if (yeni !== 2) hzBirak();
  if (arkada) {
    HZ.arka = no;
    HZ.arkaT = Date.now();
  }
  try {
    return await ytHesap(no, yeni, arkada);
  } finally {
    if (HZ.arka === no) HZ.arka = 0;
  }
}
async function ytHesap(no, yeni, arkada) {
  try {
    if (YT.ac) YT.ac.abort();
  } catch (_) {}
  YT.ac = null;
  if (!YT.nav && !arkada) {
    YT.R = [];
    YT.ly.clearLayers();
    ytPinCiz();
  }
  const yerler = YT.n.map(x => x.ll),
    surer = m => arkada || ytDurum('hesap', m),
    olmadi = d => {
      if (arkada) YT.n.forEach((x, i) => (x.ll = yerler[i]));
      else ytDurum(d);
      return false;
    };
  if (YT.n.some(x => !x.ben && !x.ll)) return olmadi('eksik');
  /* giderken yalnız başlangıç tazelenir: "Konumunuz" yazan durak ve varış (gidip buraya dönülecek) yola çıkılan yerde kalır. v263'te yeniden
     hesaplayınca varış aracın yerine geliyor, yolun ortasında "Varış noktasına ulaştınız" deniyordu */
  const tazele = YT.n.filter((x, i) => x.ben && !(YT.nav && i && x.ll)),
    benVar = tazele.length > 0;
  surer(benVar ? 'Konumunuz alınıyor…' : '');
  for (const x of tazele) {
    const b = await (YT.kon ? hzKonum(yeni === 1) : ytBenKonum());
    if (no !== YT.sira) return null;
    if (!b) return olmadi('konum');
    if (b.eski) toast('Güncel konum alınamadı; son bilinen konum başlangıç alındı');
    x.ll = b.ll.slice();
  }
  if (benVar) {
    if (!YT.nav && !arkada) ytPinCiz();
    surer();
  }
  const P = YT.n.map(x => x.ll),
    // giderken yol, gidilen yöne giden yakadan başlar: yoksa bölünmüş yolda karşı yakadan başlayıp önce geri döndürüyor
    yon_ = YT.nav && YT.yon != null ? Math.round(YT.yon) % 360 : null;
  /* Güvenli modda, internet yokken ve servis yanıt vermeyince (v262) yol telefonda kendi yol ağımızla hesaplanır (515); telefonda da
     hesaplanabiliyorsa servis çok beklenmez. Hızlı konvoyda telefondaki ağ önce gelir (v267): seçilen yolun taslağı da onunla kurulur (394) */
  const servis = navigator.onLine !== false && !(YT.kon && (await syAgVar())) && (await yolServisVar()),
    duz = P.map((p, i) => [p[0], p[1], i ? null : yon_]);
  if (no !== YT.sira) return null;
  let sustu = !servis;
  /* q: [[enlem, boylam, gidiş yönü | null, 1: yalnız geçilir (513)], …]. sor servise sorar (aracın yönüne giden yol yoksa yönsüz), hesapla
     telefondaki ağdan bulur */
  const sor = async q => {
      const ac = (YT.ac = new AbortController()),
        zt = setTimeout(() => ac.abort(), yolAgiIndi() ? (YT.nav ? 5000 : 8000) : 15000);
      let j = null;
      try {
        for (const yonlu of q[0][2] == null ? [0] : [1, 0]) {
          const Y = q.map((p, i) => (p[2] == null || (!i && !yonlu) ? '' : p[2] + (p[3] ? ',45' : ',60'))),
            r = await fetch(
              disAdres('yol') +
                'route/v1/driving/' +
                q.map(p => (+p[1]).toFixed(5) + ',' + (+p[0]).toFixed(5)).join(';') +
                '?overview=full&geometries=geojson&steps=true' +
                (P.length === 2 && !YT.nav ? '&alternatives=3' : '') +
                (Y.some(Boolean) ? '&bearings=' + Y.join(';') : ''),
              { signal: ac.signal }
            );
          if (!r.ok && r.status !== 400) throw 0;
          j = await r.json();
          if (!yaGerek(j)) break;
        }
      } catch (_) {
        j = null;
        sustu = true;
        if (no === YT.sira) RY.sus = Date.now();
      }
      clearTimeout(zt);
      return j;
    },
    hesapla = (q, sec) => {
      surer('Yol telefonda hesaplanıyor…');
      return yaYol(
        q.map(p => [p[0], p[1]]),
        sec || { yon: q.map(p => p[2]) }
      );
    },
    yerel = async () => (!servis || (await syAgVar())) && no === YT.sira;
  // seçilen yol tutuluyorsa önce o yoldan; hızlı konvoyda en çabuğu da listede kalır
  let j = await ytTutHesap(P, yon_, async q => {
    const y = sustu ? null : await sor(q);
    return yaGerek(y) && (await yerel()) ? hesapla(q) : y;
  });
  const tutulan = YT.kon && j && j.routes[0];
  if (tutulan) j = null;
  if (yaGerek(j) && !sustu) j = await sor(duz);
  if (yaGerek(j) && (await yerel()))
    try {
      j = await hesapla(duz, YT.nav ? null : { secenek: 1 });
    } catch (_) {}
  // telefondaki ağ okunamadıysa (bellek yetmedi) hızlı konvoyun yolu servisten
  if (!j && !servis && YT.kon && no === YT.sira && navigator.onLine !== false && (await yolServisVar())) j = await sor(duz);
  if (no !== YT.sira) return null;
  YT.ac = null;
  if (!j && tutulan) j = { routes: [] };
  if (!j) return olmadi(navigator.onLine === false ? 'cevrimdisi' : 'hata');
  let yollar = Array.isArray(j.routes) ? j.routes : [],
    R_ = yollar.map(ytYolNesne);
  const t = tutulan && ytYolNesne(tutulan);
  if (t) {
    const ayni = R_.map(r => r && ytAyniYol(t, r));
    t.tut = YT.tut;
    yollar = [tutulan].concat(yollar.filter((_, i) => !ayni[i]));
    R_ = [t].concat(R_.filter((_, i) => !ayni[i]));
  }
  if (YT.kon) R_ = hzYollar(R_, yollar);
  R_ = R_.filter(Boolean);
  if (!R_.length) return olmadi('yok');
  YT.R = R_;
  YT.sec = YT.kon ? hzSecili(R_) : ytTutSira(R_);
  ytDurum('');
  // arkada hesaplanan yolda harita olduğu yerde kalır; telefon uzaklaştıysa yeni yol sığdırılır
  ytCiz(!YT.nav && !HZ.hm && !(arkada && hav(yerler[0], P[0]) < 5000));
  if (YT.kon) {
    hzHazirla();
    hzHava();
  }
  if (YT.oto && !YT.nav) {
    YT.oto = 0;
    ytNavBasla();
  }
  return true;
}
addEventListener('online', () => {
  if (YT.acik && !YT.nav && YT.durum === 'cevrimdisi') ytHesapla(2);
});
/* Yolların süresi haritada nerede yazar: [yer, sınıf]. Her yolunki, öbürlerinden ayrıldığı yerde, yolun üstünde ya da altındadır; iğneye, başka bir
   yazıya ve haritanın üstündeki parçalara binmez (v267: durağın iğnesi süreyi, üst parça en üstteki yolun süresini örtüyordu). Boş yer yoksa
   yazılmaz: süreler listede de vardır. F: ytSigdir */
function ytSureYeri(R, F) {
  const S = R.map(r => r.g.filter((_, k) => k % Math.ceil(r.g.length / 80) === 0).map(p => ({ p, q: map.project(p, F.z) }))),
    dolu = YT.n
      .filter(x => x.ll)
      .map(x => map.project(x.ll, F.z))
      .map(q => [q.x - 18, q.y - 18, q.x + 18, q.y + 18]),
    Y = R.map(() => [null, '']);
  R.map((_, i) => i)
    .sort((a, b) => (b === YT.sec) - (a === YT.sec)) // önce seçilen yolunki yerleşir
    .forEach(i => {
      const en = 12 + 4.1 * sureY(R[i].s).length, // yazının yarı genişliği (px)
        n = S[i].length - 1;
      let iyi = 0,
        kutu = null;
      S[i].forEach(({ p, q }, k) => {
        const uzak = Math.min(48, ...S.flatMap((H, j) => (j === i ? [] : H.map(o => q.distanceTo(o.q))))),
          puan = uzak + 20 - 40 * Math.abs(k / n - 0.5); // ortaya yakın olan
        for (const alta of [0, 1]) {
          const y = q.y + (alta ? 6 : -32),
            A = [q.x - en, y, q.x + en, y + 26];
          if (puan - alta * 4 <= iyi || A[0] < F.K[0] || A[1] < F.K[1] || A[2] > F.K[2] || A[3] > F.K[3]) continue;
          if (dolu.some(d => A[0] < d[2] && A[2] > d[0] && A[1] < d[3] && A[3] > d[1])) continue;
          iyi = puan - alta * 4;
          kutu = A;
          Y[i] = [p, alta ? 'alta' : ''];
        }
      });
      if (kutu) dolu.push(kutu);
    });
  return Y;
}
// Yolları, süre balonlarını ve noktaları çizer (giderken yalnız gidilen yolu); istenirse haritayı üst ve alt katmanın arasına sığdırır
function ytCiz(sigdir) {
  YT.ly.clearLayers();
  poiCiz(); // bu yolun üstündeki yerler (470)
  poiGetir();
  const R_ = YT.R,
    s = R_[YT.sec];
  // hızlı konvoyda seçilen yol, yola çıkınca çizilecek güzergahın rengindedir; yol tarifininki yüklü güzergaha karışmasın diye ayrıdır
  const mavi = YT.kon ? ytRenk('--yol', '#3a86ff') : ytRenk('--mavi', '#8abaf0'),
    zemin = YT.kon ? ytRenk('--yol-kenar', '#0d2c5e') : ytRenk('--zemin', '#070b13');
  R_.forEach((rt, i) => {
    if (i === YT.sec || YT.nav) return;
    // açık dolgu, koyu kenar: gündüz, gece ve uydu haritasında seçilir (koyu görünümde tek renk çizgi gündüz haritasında kayboluyordu)
    YT.ly.addLayer(L.polyline(rt.g, { color: ytRenk('--yol-obur-k', '#42516b'), weight: 8, opacity: 0.9, interactive: false }));
    YT.ly.addLayer(L.polyline(rt.g, { color: ytRenk('--yol-obur', '#9dadc8'), weight: 5, opacity: 1, interactive: false }));
    // parmak ince çizgiyi tutturamaz: görünmeyen geniş çizgi, yanına yapılan dokunuşu da alır
    const l = L.polyline(rt.g, { weight: 36, opacity: 0 });
    l.on('click', e => HZ.hm || ytSec(ytDokunulan([e.latlng.lat, e.latlng.lng])));
    YT.ly.addLayer(l);
  });
  if (s) {
    YT.ly.addLayer(L.polyline(s.g, { color: zemin, weight: 10, opacity: 0.9, interactive: false }));
    YT.ly.addLayer(L.polyline(s.g, { color: mavi, weight: 6, opacity: 1, interactive: false }));
    // hızlı konvoyda yolun üstüne kendiliğinden konan kontrol noktaları (394 scNokta)
    (s.N || []).forEach(x =>
      YT.ly.addLayer(L.circleMarker(x.ll, { radius: 5, color: zemin, weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false }))
    );
  }
  const yer = !s || YT.nav ? [] : ytSureYeri(R_, ytSigdir(sigdir));
  R_.forEach((rt, i) => {
    const [m, alta] = yer[i] || [];
    if (!m) return;
    const mk = L.marker(m, {
      icon: L.divIcon({
        className: '',
        iconSize: [0, 0],
        html: '<div class="yt-balon' + (i === YT.sec ? ' on' : '') + (alta && ' alta') + '">' + sureY(rt.s) + '</div>'
      }),
      zIndexOffset: i === YT.sec ? 1200 : 1100,
      keyboard: false
    });
    mk.on('click', () => haritaSecimi(mk) || ytSec(i));
    YT.ly.addLayer(mk);
  });
  ytPinCiz();
}
// Başlangıç, durak ve varış işaretleri
function ytPinCiz() {
  YT.lp.clearLayers();
  const son = YT.n.length - 1;
  YT.n.forEach((x, i) => {
    if (!x.ll) return;
    const tur = i === 0 ? 'bas' : i === son ? 'son' : 'ara';
    YT.lp.addLayer(
      L.marker(x.ll, {
        icon: L.divIcon({
          className: '',
          iconSize: [0, 0],
          html: '<div class="yt-pin ' + tur + '">' + (i === 0 ? '' : i === son ? ik('bayrak') : '<b>' + i + '</b>') + '</div>'
        }),
        zIndexOffset: 1300,
        interactive: false,
        keyboard: false
      })
    );
  });
}
// Alttaki parça haritanın altında değil yanında mı (sütunlu düzen: yatay telefonda sağda, büyük ekranda solda)
function ytYanda() {
  const m = $('mapw').getBoundingClientRect(),
    a = $('ytAlt').getBoundingClientRect();
  return a.top <= m.top + 1 || a.right <= m.left + 1;
}
/* Haritayı yollara sığdırır (sigdir yoksa olduğu yerde kalır): hepsi, üst parça ile alttaki (sütunlu düzende yandaki) parçanın arasında görünen
   haritanın ortasında durur, en üsttekinin süresine de yer kalır. Dönen: yakınlık (z) ve görünen haritanın o yakınlıktaki pikselleri (K: sol, üst,
   sağ, alt) */
function ytSigdir(sigdir) {
  // sürüş görünümünde harita dönüktür (040), kendi kutusu ekrandan taşar: dönmeyen kabı ölçülür
  const m = $('mapw').getBoundingClientRect(),
    u = $('ytUst').getBoundingClientRect(),
    a = $('ytAlt').getBoundingClientRect(),
    yan = ytYanda();
  let ust = u.right > m.left + 1 ? Math.max(0, u.bottom - m.top) : 0,
    alt = yan ? 0 : Math.max(0, m.bottom - a.top),
    z = map.getZoom(),
    kose = map.getPixelBounds().min;
  const sag = yan && a.left > m.left ? Math.max(0, m.right - a.left) : 0,
    dar = m.height - ust - alt < 144; // küçük telefonda görünen şerit dardır
  if (m.height - ust - alt < 56) ust = alt = 0;
  if (sigdir)
    try {
      const B = L.latLngBounds(YT.R.flatMap(r => r.g)),
        P = L.point(40, ust + (dar ? 10 : 38)),
        Q = L.point(sag + 40, alt + (dar ? 10 : 24));
      YT.yan = yan;
      haritaDur();
      map.fitBounds(B, { paddingTopLeft: P, paddingBottomRight: Q, maxZoom: 16 });
      z = Math.min(16, map.getBoundsZoom(B, false, P.add(Q)));
      kose = map.project(B.getSouthWest(), z).add(map.project(B.getNorthEast(), z)).add(Q).subtract(P).subtract(map.getSize()).divideBy(2);
    } catch (_) {}
  return { z, K: [kose.x, kose.y + ust, kose.x + m.width - sag, kose.y + m.height - alt] };
}
// Telefon döndürülünce görünen harita başka yerdedir, yollar ekranın dışında kalıyordu: yeniden sığdırılır
map.on('resize', () => {
  const s = YT.R[YT.sec];
  if (!s || YT.nav || HZ.hm || !document.body.classList.contains('ytAcik')) return;
  if (ytYanda() !== YT.yan) ytCiz(true);
});
/* Haritada dokunulan yolun sırası: parmağa en yakın yol. Yolların aynı yerden geçtiği kısımda ve ikisinin ortasında seçim değişmez */
function ytDokunulan(ll) {
  const U = YT.R.map(({ g }) => g.reduce((en, q, j) => (j ? Math.min(en, syParca(ll, g[j - 1], q).off) : en), Infinity)),
    en = U.indexOf(Math.min(...U));
  return U[en] < U[YT.sec] * 0.6 ? en : YT.sec;
}
// Seçenek yollardan birini seçer
function ytSec(i) {
  if (!YT.R[i] || i === YT.sec) return;
  hzBirak();
  YT.sec = i;
  HZ.sec = YT.kon ? YT.R[i] : null;
  ytCiz(false);
  ytOzet();
  if (YT.kon) hzHazirla();
  else ytTut(YT.R[i]);
}
// Özet alanının durumunu değiştirir
function ytDurum(d, metin) {
  YT.durum = d;
  YT.durumMetin = metin || '';
  ytOzet();
}
// Alt katmanın özeti: duruma göre seçim çağrısı, hesaplanıyor, hata türleri ya da süre, seçenekler ve eylemler
function ytOzet() {
  const d = YT.durum,
    s = YT.R[YT.sec],
    N = YT.n;
  const yeniden = '<button type="button" class="dugme" data-is="yeniden">' + ik('yenile') + 'Yeniden dene</button>';
  let h = '',
    durum = '';
  if (d === 'eksik') {
    const i = N.findIndex(x => !x.ben && !x.ll),
      son = i === N.length - 1;
    h =
      '<div class="bos-durum">' +
      ik('damali-bayrak') +
      '<b>' +
      (i === 0 ? 'Nereden başlıyorsunuz?' : son ? 'Nereye gitmek istiyorsunuz?' : 'Durağı seçin') +
      (YT.kon
        ? '</b><span>Varış seçilince yollar süresi ve uzunluğuyla burada çıkar.</span></div>' // seçtiren düğme en alttadır (310 hzDip)
        : '</b><span>Kontrol noktası, il, ilçe, köy ya da adres arayıp seçin.</span><button type="button" class="dugme ana" data-is="noktaSec" data-no="' +
          i +
          '">' +
          ik('ara') +
          (i === 0 ? 'Başlangıç seç' : son ? 'Varış noktası seç' : 'Durak seç') +
          '</button></div>');
    durum = 'Nokta seçilmedi';
  } else if (d === 'hesap') {
    h = '<div class="bos-durum"><span class="donen"></span><span>' + (YT.durumMetin || 'Yol hesaplanıyor…') + '</span></div>';
    durum = 'Yol hesaplanıyor';
  } else if (d === 'konum') {
    const kapali = konumKapaliMi();
    h =
      '<div class="bildiri uyari">' +
      ik('konum') +
      '<div><b>' +
      (kapali ? 'Konum kapalı.</b> Açın' : 'Konumunuz alınamadı.</b> Açık alanda yeniden deneyin') +
      (YT.kon ? '; konvoy bulunduğunuz yerden çıkar' : ' ya da başlangıç noktasını arayıp seçin') +
      '.</div></div><div class="eylemler ub-3">' +
      (kapali
        ? '<button type="button" class="dugme' + (YT.kon ? '' : ' ana') + '" data-is="konumAc">' + ik('konum') + 'Konumu aç</button>'
        : yeniden) +
      (YT.kon ? '' : '<button type="button" class="dugme" data-is="noktaSec" data-no="0">Başlangıç seç</button>') +
      '</div>';
    durum = 'Konum alınamadı';
  } else if (KAPALI && (d === 'cevrimdisi' || d === 'hata')) {
    // kapalı intikalde yol yalnız telefondaki yol verisinden hesaplanır; inmemişse yeniden denemek işe yaramaz
    h =
      '<div class="bildiri uyari">' +
      ik('kilit') +
      '<div><b>Yol verisi bu telefona inmemiş.</b> Paylaşıma dönüp uygulamayı internette birkaç dakika açık tutun; sonra kapalı intikalde de yol çizilir.' +
      (YT.kon ? ' Böyle de yola çıkabilirsiniz.' : '') +
      '</div></div>';
    durum = 'Yol verisi yok';
  } else if (d === 'cevrimdisi') {
    h =
      '<div class="bildiri uyari">' +
      ik('wifi-yok') +
      '<div><b>Bağlantı yok.</b> ' +
      (YT.kon
        ? 'Yol şimdi hesaplanamıyor. Yola çıkabilirsiniz; bağlantı gelince yol çizilir.'
        : 'Yol tarifi için internet gerekir; bağlantı gelince yol kendiliğinden hesaplanır.') +
      '<div class="ub-3">' +
      yeniden +
      '</div></div></div>';
    durum = 'Bağlantı yok';
  } else if (d === 'hata') {
    h =
      '<div class="bildiri tehlike">' +
      ik('hata') +
      '<div><b>Yol hesaplanamadı.</b> Yol verisi inmedi; bağlantı iyiyken yeniden deneyin.' +
      (YT.kon ? ' Yola çıkabilirsiniz; yol sonra çizilir.' : '') +
      '<div class="ub-3">' +
      yeniden +
      '</div></div></div>';
    durum = 'Yol hesaplanamadı';
  } else if (d === 'yok') {
    h =
      '<div class="bildiri uyari">' +
      ik('uyari') +
      '<div><b>Yol bulunamadı.</b> Bu noktalar arasında araçla gidilebilecek bir yol yok; ' +
      (YT.kon ? 'varışı değiştirin. Böyle çıkarsanız güzergah düz çizgi olur.' : 'noktaları değiştirip yeniden deneyin.') +
      '</div></div>';
    durum = 'Yol bulunamadı';
  } else if (s && YT.kon) {
    h = hzYolListe();
    durum = YT.R.length + ' yol. Seçili: ' + s.ad + ', ' + sureY(s.s) + ', ' + kmYaz(s.d);
  } else if (s) {
    h =
      '<div class="yt-sure"><b>' +
      sureY(s.s) +
      '</b><span>' +
      kmYaz(s.d) +
      ' · varış ' +
      hm(Date.now() + s.s * 1000) +
      '</span></div>' +
      (s.via ? '<p class="dipnot kes">' + esc(s.via) + ' üzerinden</p>' : '');
    if (YT.R.length > 1)
      h +=
        '<div class="liste ub-3" role="group" aria-label="Yol seçenekleri">' +
        YT.R.map(
          (r, i) =>
            '<button type="button" class="satir sikisik' +
            (i === YT.sec ? ' secili' : '') +
            '" data-is="alt" data-no="' +
            i +
            '" aria-pressed="' +
            (i === YT.sec) +
            '"><span class="satir-govde"><span class="satir-ad">' +
            sureY(r.s) +
            '</span><span class="satir-alt kes">' +
            kmYaz(r.d) +
            (r.via ? ' · ' + esc(r.via) : '') +
            '</span></span>' +
            (i === YT.sec ? ik('onay', 'ton-yazi vurgu') : '') +
            '</button>'
        ).join('') +
        '</div>';
    h +=
      '<div class="eylemler ub-3"><button type="button" class="dugme olumlu" data-is="basla">' +
      ik('oynat') +
      'Başla</button><button type="button" class="dugme" data-is="kaydet" aria-label="Plana kaydet">' +
      ik('kaydet') +
      'Kaydet</button><button type="button" class="dugme" data-is="paylas">' +
      ik('paylas') +
      'Paylaş</button></div><details class="acilir ub-3" id="ytAdim"><summary>Adım adım tarif · ' +
      ytSatirlar(s).length +
      ' adım</summary><div class="acilir-ic" id="ytAdimIc"></div></details>';
    durum = sureY(s.s) + ', ' + kmYaz(s.d);
  }
  htmlYaz($('ytOzet'), h);
  yaz($('ytDurum'), durum);
  gizle($('ytDurakBol'), YT.kon || !(d === '' && s));
  if (YT.kon) hzDip();
}
// Adım adım tarifin satırları [{ ik, e, yol, uz: sonrakine dek yol }]: yönlendirmenin söyleyecekleri, başta çıkış
function ytSatirlar(s) {
  const L_ = ytListe(s).filter(m => !m.sus),
    top = s.C[s.C.length - 1],
    O = L_.map((m, i) => ({ ik: m.ik, e: m.e, yol: ygYolu(m), uz: (L_[i + 1] ? L_[i + 1].d : top) - m.d }));
  if (L_[0].t !== 'b') O.unshift({ ik: 'navigasyon', e: 'Yola çıkın', yol: s.H.length ? s.H[0][7] : '', uz: L_[0].d });
  return O;
}
// Adım listesi (açılınca bir kez çizilir)
function ytAdimCiz(e) {
  if (!e.target || e.target.id !== 'ytAdim' || !e.target.open) return;
  const s = YT.R[YT.sec],
    el = $('ytAdimIc');
  if (!s || !el || el.childElementCount) return;
  el.innerHTML =
    '<div class="liste yalin uzun">' +
    ytSatirlar(s)
      .map(
        m =>
          '<div class="satir sikisik"><span class="satir-ik">' +
          ik(m.ik) +
          '</span><span class="satir-govde"><span class="satir-ad">' +
          esc(m.e) +
          '</span>' +
          (m.yol ? '<span class="satir-alt kes">' + esc(m.yol) + '</span>' : '') +
          '</span>' +
          (m.uz > 5 ? '<span class="satir-deger">' + kmYaz(m.uz) + '</span>' : '') +
          '</div>'
      )
      .join('') +
    '</div>';
}
// Özet alanına dokunuş
function ytOzetTikla(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'yeniden') ytHesapla();
  else if (is === 'konumAc') konumIzinYardim();
  else if (is === 'noktaSec') ytNoktaSec(+b.dataset.no);
  else if (is === 'alt') ytSec(+b.dataset.no);
  else if (is === 'basla') ytNavBasla();
  else if (is === 'kaydet') ytPlanaKaydet();
  else if (is === 'paylas') ytPaylas();
  else if (is === 'kaba') kabaKonumYardim();
}
/* Seçilen yolun (r) plana yazılacak hâli: { P: noktalar [{ ad, ll, ben }], S: yolun taslağı (394; kurulamadıysa ''), L: taslağın bacakları }.
   Yol başına bir kez kurulur; noktalar değişince ya da ekran kapanınca bırakılır */
function ytTaslak(r) {
  const no = YT.sira,
    diz = x => (x.D = x.D || syDizin(x.g));
  if (!r.T) {
    const D = diz(r),
      N = YT.n,
      K = [0].concat(ytDurakYeri(r), D.C[D.C.length - 1]),
      P = N.map((x, i) => ({ ad: x.ad, ben: x.ben, ll: sy5(x.ll), r: K[i] }))
        .concat((r.N || []).map(x => ({ ...x })))
        .sort((a, b) => a.r - b.r),
      yaz_ = t => ({ P: P.map(({ ad, ben, ll }) => ({ ad, ben, ll })), S: (t && t.S) || '', L: t && t.L });
    r.T = scHazirla(D, P, YT.R.filter(x => x !== r).map(diz), 8000, () => YT.acik && no === YT.sira).then(yaz_, () => yaz_());
  }
  return r.T;
}
// Durakların r yolundaki metreleri: bacakların boyuna göre, sonra durağa en yakın yer
function ytDurakYeri(r) {
  const D = (r.D = r.D || syDizin(r.g)),
    top = D.C[D.C.length - 1],
    O = [];
  let t = 0;
  for (const s of r.st) {
    if (s._durak) O.push(t);
    t += +s.distance || 0;
  }
  let son = 0;
  return O.map((m, i) => {
    const o = (m / (t || 1)) * top;
    return (son = syYakin(D.G, D.C, YT.n[i + 1].ll, Math.max(son, Math.min(top, o - 3000)), Math.max(son, Math.min(top, o + 3000))).s);
  });
}
/* Noktaları ve seçilen yolu plan olarak düzenleyiciye aktarır (kaydetmek kullanıcıya kalır): plan da o yoldan gider (v267; önceden yalnız
   noktalar geçiyor, plan en çabuk yola dönüyordu) */
async function ytPlanaKaydet() {
  const s = YT.R[YT.sec],
    no = YT.sira,
    b = YT.kon ? $('ytKay') : $('ytOzet').querySelector('[data-is="kaydet"]');
  if (!s || !b || b.classList.contains('yukleniyor')) return;
  sinifYaz(b, 'yukleniyor', true);
  const t = await ytTaslak(s);
  sinifYaz(b, 'yukleniyor', false);
  if (!YT.acik || no !== YT.sira || s !== YT.R[YT.sec]) return;
  const p = plYeni(),
    bas = (YT.kon && HZ.bas && HZ.bas.ad) || 'Başlangıç',
    adlar = t.P.map((x, i) => (x.ben ? bas : yerAdKisa(x.ad) || 'Nokta ' + (i + 1)));
  p.ad = (YT.kon ? [adlar[0], adlar[adlar.length - 1]] : adlar).join(' → ').slice(0, 80);
  p.n = t.P.map((x, i) => ({ ad: adlar[i], ll: x.ll.slice() }));
  if (t.S) p.yol = t.S;
  if (YT.kon) p.a = hzPlanArac();
  ytKapat();
  pencereAc('ovPlan');
  plDuzen(p);
  toast('Plan olarak düzenleyip kaydedebilirsiniz');
}
// Yol tarifini bağlantı olarak paylaşır (Google Haritalar adresi)
/* Yol tarifinin paylaşılan yazısı: harita firmasına bağlantı yoktur (v272), yer koordinatla yazar. Yazının tamamı aramaya yapıştırılınca
   yer bulunur (514 koordOku) */
function ytPaylas() {
  const son = YT.n[YT.n.length - 1],
    ara = YT.n.slice(1, -1).filter(x => x.ll),
    yer = ll => (+ll[0]).toFixed(5) + ', ' + (+ll[1]).toFixed(5);
  if (!son || !son.ll) return;
  paylas(
    (yerAdKisa(son.ad) || 'Varış') +
      ' – yol tarifi\nKonum: ' +
      yer(son.ll) +
      '\nMGRS: ' +
      ykMgrs(son.ll) +
      ara.map((x, i) => '\nDurak ' + (i + 1) + ': ' + (yerAdKisa(x.ad) || '') + ' (' + yer(x.ll) + ')').join('') +
      '\nBu yazıyı HİSAR’da aramaya yapıştırın.'
  );
}

// ---------------------------------------------------------------- sesli yönlendirme ----------------------------------------------------------------
/* Adımların çizgide bittiği yerler (m): sonraki manevranın yeri. Adım uzunluklarının toplamı değildir: çizginin yola bağlanan uçları (515)
   adımlarda yoktur; yoldan 583 m içeride başlayınca "370 metre sonra sağa dönün" 952 m kala söyleniyor, dönüş hiç söylenmiyordu (v259) */
function ytAdimYerleri(s) {
  const K = s.C,
    top = K[K.length - 1];
  let b = 0;
  return s.st.map((st, i) => {
    const l = ((s.st[i + 1] || {}).maneuver || {}).location;
    if (!l) return top;
    const m = [+l[1], +l[0]],
      uz = +st.distance || 0,
      en = K[b] + uz * 1.3 + 3000; // aynı yerden ikinci geçişe atlanmasın
    let d = 1e12,
      k = b;
    for (let j = b; j < K.length && K[j] <= en; j++) {
      const x = hav(s.g[j], m);
      if (x < d) {
        d = x;
        k = j;
        if (x < 3) break;
      }
    }
    if (d > 60) for (k = b; k < K.length - 1 && K[k] < K[b] + uz;) k++;
    b = k;
    return K[k];
  });
}
/* Yolun dönüşleri (512 ygListe: intikaldeki tarifin aynısı) ve durakları, gidiş sırasıyla. s.C: çizginin köşelerine dek yol (m), s.K: adımların
   bittiği yerler, s.T: oraya dek süreleri (sn), s.uz: istenen başlangıcın yola uzaklığı (otopark, tarla), s.N: noktalar { ll, uz: yola uzaklığı }. Durağın yeri (d) varış
   adımınınkidir; k: ondan sonra yola çıkılan yer (telefondaki yol durağa düz çizgiyle girip çıkar, 515 bag) */
function ytListe(s) {
  if (s.L) return s.L;
  s.C = [0];
  for (let i = 1; i < s.g.length; i++) s.C.push(s.C[i - 1] + hav(s.g[i - 1], s.g[i]));
  s.K = ytAdimYerleri(s);
  let sn = 0;
  s.T = s.st.map(st => (sn += +st.duration || 0));
  const bas = YT.n[0] && YT.n[0].ll,
    // noktanın yola uzaklığı: telefondaki yolda bag, servisinkinde istenen yerle yolda oturtulduğu yerin arası
    uz = (x, st) => {
      const l = ((st || {}).maneuver || {}).location;
      return Math.max((st || {}).bag || 0, l && x && x.ll ? hav(x.ll, [+l[1], +l[0]]) : 0);
    },
    dur = s.st
      .map((st, i) => {
        const n = st._durak,
          x = YT.n[n];
        return (
          n && {
            ...ygTarif('e', '', 0),
            e: n + '. durak',
            d: s.K[i - 1],
            k: s.K[i],
            t: 'e',
            y: '',
            dur: n,
            ll: (x && x.ll) || s.g[0],
            uz: uz(x, st),
            bag: st.bag || 0
          }
        );
      })
      .filter(Boolean);
  s.N = s.st
    .filter(st => (st.maneuver || {}).type === 'depart')
    .map((st, i) => [YT.n[i], st])
    .concat([[YT.n[YT.n.length - 1], s.st[s.st.length - 1]]])
    .filter(([x]) => x && x.ll)
    .map(([x, st]) => ({ ll: x.ll, uz: uz(x, st) }));
  s.uz = bas ? hav(bas, s.g[0]) : 0;
  s.L = ygListe(
    s.g,
    s.C,
    [{ H: s.H }],
    s.uz > 25 ? rotaAcisi(bas, s.g[0]) : null,
    dur.map(x => x.k),
    dur.filter(x => x.bag > 25).map(x => x.k)
  )
    .concat(dur.map(x => ({ ...x, no: 'durak' + x.dur })))
    .sort((a, b) => a.d - (a.dur ? 5 : 0) - b.d + (b.dur ? 5 : 0)); // durak kavşaktaysa önce durağa gelinir, sonra dönülür
  return s.L;
}
/* Yönlendirmeyi başlatır. sessiz: 1 yeniden hesaplanan ya da kaldığı yerden süren yönlendirme, "başladı" söylenmez; 2 sesle başlatıldı, süresi az
   önce okundu (774). S: yarım kalan yönlendirmenin yeri (511) */
function ytNavBasla(sessiz, S) {
  const s = YT.R[YT.sec];
  if (!s || !YT.acik) return;
  YT.ses = ygSesBas();
  YT.sapma = YT.bi = YT.yer = YT.geri = YT.durT = YT.hesapta = 0;
  YT.durak = null;
  if (!YT.nav) {
    YT.nav = true;
    YT.basT = S ? S.bas || 0 : Date.now();
    YT.yon = YT.yonLL = null;
    ytCiz();
    gizle($('ytUst'), true);
    gizle($('ytAlt'), true);
    gizle($('ytNav'), false);
    gizle($('ytSur'), false);
    document.body.classList.add('ytYolda');
    follow = true;
    NV.dondur = false;
    NV.zElleT = 0;
    takipYaz();
    ekranAcikTut();
    if (watchId == null) ytIzle();
    ytYokla();
    geriEkle('ytNav', () => ytNavDur());
  }
  YT.sn = s.s;
  if (S) {
    ['yer', 'bi', 'yon', 'sn'].forEach(x => (YT[x] = S[x]));
    ytListe(s).forEach(x => x.dur && S.b.includes(x.dur) && (x.soylendi = 1));
  }
  if (sessiz !== 1) soyle('Yol tarifi başladı.' + (sessiz ? '' : ' ' + sureY(s.s) + ', ' + kmYaz(s.d)));
  const k = ytKonum();
  if (S && !k) {
    // konum gelene dek kapandığı yer çizilir, dönüş söylenmez: araç o arada ilerlemiştir
    YT.hesapta = 1;
    ytNavGun(S.ll, null, 0);
    YT.hesapta = 0;
    YG.g = null;
    ygYaz($('ytNavYon'), { u: 0, m: { ik: 'konum', e: 'Konumunuz alınıyor…' }, v: 0 });
    ytSurYaz(s, YT.yer);
  } else ytNavGun(k ? k.ll : YT.n[0].ll, k ? k.sp : null, k ? k.acc : 0);
  if (YT.nav) ytSakla();
  navOlc(); // ses düğmesi ilk karede yerinde olsun (370)
}
// Yönlendirmeyi durdurur; yol tarifi açıksa planlama görünümüne döner
function ytNavDur() {
  if (!YT.nav) return;
  ytUnut();
  YT.nav = YT.yolda = false;
  YT.kim = YG.g = null;
  NV.dondur = false;
  ygOkSil();
  clearTimeout(YT.izT);
  if (YT.w != null) {
    try {
      konumBirak(YT.w);
    } catch (_) {}
    YT.w = null;
  }
  YT.son = null;
  ekranAcikTut(); // ekranı yol tarifi açık tutuyordu (391)
  if (YT.ben) {
    try {
      map.removeLayer(YT.ben);
    } catch (_) {}
    YT.ben = null;
  }
  gizle($('ytNav'), true);
  gizle($('ytSur'), true);
  document.body.classList.remove('ytYolda');
  geriSil('ytNav');
  yolBilgiYaz(); // kameralar yine intikalin güzergahındakiler (110)
  if (YT.acik) {
    follow = false;
    gizle($('ytUst'), false);
    gizle($('ytAlt'), false);
    ytOzet();
    ytCiz(true);
  }
}
// "Bitir"
function ytBitir() {
  ytNavDur();
  soyle('Yol tarifi bitti');
}
// Yönlendirmenin konum kaynağı: intikal takibi, kendi izleme, ya da haritanın konum izlemesi (taze olanı)
function ytKonum() {
  if (watchId != null && lastFix && !fixGeri()) return { ll: lastFix, sp: speed, acc: CS.acc };
  if (YT.son && Date.now() - YT.son.t < 20000) return YT.son;
  try {
    if (GM.ll && Date.now() - GM.t < 20000) return { ll: GM.ll, sp: GM.sp, acc: GM.dog };
  } catch (_) {}
  return null;
}
// İntikal takibi yokken yönlendirmenin kendi konum izlemesi
function ytIzle() {
  if (YT.w != null) return;
  try {
    YT.w = konumIzle(
      p => {
        YT.son = { ll: [p.coords.latitude, p.coords.longitude], sp: p.coords.speed, acc: p.coords.accuracy, t: Date.now() };
        ytNavGun(YT.son.ll, YT.son.sp, YT.son.acc);
        // konvoyu izleyen telefonda haritanın konum izlemesi (280) kapalıdır: kamera uyarısını o yapamaz (110)
        if (YT.nav && GM.w == null) isrUyar(YT.son.ll, YT.son.sp || 0, true);
      },
      () => {},
      0,
      null,
      hizSurdur(GM.H, 0)
    );
  } catch (_) {}
}
// İntikal takibi sürerken onun konumunu 2 sn'de bir okur (takip başlarsa kendi izleme bırakılır)
function ytYokla() {
  clearTimeout(YT.izT);
  if (!YT.nav) return;
  YT.izT = setTimeout(ytYokla, 2000);
  if (watchId != null) {
    if (YT.w != null) {
      try {
        konumBirak(YT.w);
      } catch (_) {}
      YT.w = null;
    }
    const t = lastFixT || lastFix;
    if (lastFix && t !== YT.sonT && !fixGeri()) {
      YT.sonT = t;
      ytNavGun(lastFix, speed, CS.acc);
    }
  } else if (YT.w == null) ytIzle();
}
// Yönlendirmede telefonun yeri (takip yokken; takipte harita aracı zaten çizer)
function ytBenCiz(ll) {
  if (watchId != null) {
    if (YT.ben) {
      try {
        map.removeLayer(YT.ben);
      } catch (_) {}
      YT.ben = null;
    }
    return;
  }
  if (!YT.ben)
    YT.ben = L.marker(ll, {
      icon: L.divIcon({
        className: '',
        iconSize: [0, 0],
        html: '<div class="yt-ben"><svg class="dn" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20.5 21 12 16.8 3.5 21z"/></svg></div>'
      }),
      zIndexOffset: 1500,
      donYok: true,
      interactive: false,
      keyboard: false
    }).addTo(map);
  else if (!NV.acik) {
    // harita izlerken yerini ve yönünü her karede 040 yazar
    YT.ben.setLatLng(ll);
    const o = YT.yon != null && YT.ben._icon && YT.ben._icon.querySelector('.dn');
    if (o) o.style.transform = 'rotate(' + YT.yon.toFixed(0) + 'deg)';
  }
}
// Yeni konumla sıradaki dönüşü, kalan yolu ve varış saatini yazar; zamanı gelince söyler (512); yoldan çıkılırsa yeniden hesaplar
function ytNavGun(ll, sp, acc) {
  if (!YT.nav || !ll) return;
  const s = YT.R[YT.sec];
  if (!s) return;
  ytTutKonum(ll, acc);
  /* Yer, çizginin en yakın köşesi değil en yakın parçasıdır (v259): telefondaki yol ağında düz yolun köşeleri kilometrelerce aralıklıdır, köşeye
     bakılınca yolun üstündeyken 13 kez "Rotadan çıktınız" deniyor, dönüş 400 m erken söyleniyordu. Aynı yoldan dönen çizgide ileri giden yer
     yeğlenir (geriye atlama puanı artırır). Üç konumdur geriye gidiliyorsa dönülüyordur: telefon durağa giderken kilitlenmiş, dönerken
     açılmıştır; çizginin dönüş kolu aranır. Yavaş giden araç sıradaki durağı kolay kolay atlayamaz (ceza): tesisin içinde duraktan sonraki
     yola daha yakın düşünce "1. durağa ulaştınız" denmiyor, sonraki dönüş söyleniyordu */
  const L_ = ytListe(s),
    g = s.g,
    C = s.C,
    v = Math.max(0, sp || 0),
    kx = Math.cos((ll[0] * Math.PI) / 180),
    donuyor = YT.geri > 2,
    durak = L_.find(x => x.dur && !x.soylendi && x.d > YT.yer - x.uz - 60),
    ceza = durak && durak.d > YT.yer && v < 8 ? Math.min(150, durak.uz + 40) : 0;
  let bi = YT.bi,
    bd = 1e12,
    bp = 1e12,
    kum = YT.yer;
  const tara = (a, b) => {
    for (let i = Math.max(1, a); i < b; i++) {
      const p = g[i - 1],
        q = g[i],
        dx = (q[1] - p[1]) * kx,
        dy = q[0] - p[0],
        u = dx * dx + dy * dy,
        t = u ? Math.max(0, Math.min(1, ((ll[1] - p[1]) * kx * dx + (ll[0] - p[0]) * dy) / u)) : 0,
        d = hav([p[0] + dy * t, p[1] + (q[1] - p[1]) * t], ll),
        k = C[i - 1] + t * (C[i] - C[i - 1]),
        puan =
          d +
          (donuyor && k < YT.yer + 200 ? 130 : Math.min(100, k < YT.yer ? (YT.yer - k) * 0.5 : (k - YT.yer) * 0.02)) +
          (ceza && k > durak.d + 3 ? ceza : 0);
      if (puan < bp) {
        bp = puan;
        bd = d;
        bi = i;
        kum = k;
      }
    }
  };
  tara(YT.bi - 30, Math.min(g.length, YT.bi + 300));
  if (bd > 150 || donuyor) tara(1, g.length);
  YT.geri = v > 3 && kum < YT.yer - 5 ? YT.geri + 1 : 0;
  YT.durT = sp != null && sp < 1.5 ? YT.durT || Date.now() : 0;
  YT.bi = bi;
  YT.yer = kum;
  // tesise başka kapıdan girildi: çizgide oraya varılmadan durağın yanında yavaşlandı
  if (durak && v < 3 && hav(ll, durak.ll) < 60 && Math.abs(kum - durak.d) < durak.uz + 400) ytDurakta(durak);
  if (!YT.yonLL) YT.yonLL = ll;
  else if (hav(YT.yonLL, ll) > 25) {
    YT.yon = rotaAcisi(YT.yonLL, ll);
    YT.yonLL = ll;
  }
  ytYerSakla();
  /* uzak: yola daha çıkılmadı (otoparktan geliniyor), yola uzaklık. Yoldan çıkış (es) 512 ygSapma ile aynı ölçüdür, dururken 120 m. Başlangıcın,
     durağın, varışın çevresinde (tesis içi, otopark) 45 m içeri girmek yoldan çıkmak değildir: v263 orada "Rotadan çıktınız" diyordu */
  const uzak = kum < 5 && bd > 25 && bd < s.uz + 60 ? bd : 0,
    dar = Math.max(45, 1.5 * (acc || 20)),
    es = s.N.reduce((e, x) => (hav(x.ll, ll) < 300 + x.uz ? Math.max(e, 120, x.uz + 60) : e), dar),
    yolda = (YT.yolda = !uzak && !YT.hesapta && bd < dar);
  yolBilgiYaz(); // yoldaki kamera, gişe ve bildirilenler (110)
  ytBenCiz(yolda ? syYer(g, C, kum) : ll);
  // harita bunun peşinden gider (040 navKim)
  const t = YT.son && YT.son.ll === ll ? YT.son.t : Date.now();
  YT.kim = watchId == null ? { v, t, ll, G: yolda ? g : null, C, p: kum, yon: YT.yon, im: YT.ben } : null;
  navUyandir();
  if (YT.hesapta) return;
  if (!uzak && (bd > Math.max(120, es) || (bd > es && v > 3 && (acc || 0) <= 60))) {
    if (++YT.sapma >= 3 && Date.now() - YT.sonHesap > 20000) return ytYenidenHesapla();
  } else if (bd < es * 0.6) YT.sapma = 0;
  // telefondaki ağ, yoldan uzak varışa dek düz bir çizgi ekler (515 bag): o kısım yol sayılmaz
  let o = ygSec(L_, kum, uzak) || { u: 0, m: L_[L_.length - 1], s: null, yol: '', once: 0 };
  /* Durağa varan araç orada beklerken sıradaki dönüş yazılmaz, söylenmez; kalkınca söylenir ("1. durağa ulaştınız"ın hemen ardından "Sola dönün"
     deniyor, tesisten çıkarken susuluyordu). Durmadan geçen araca (hızı düşmedi ya da uzaklaşıyor) tarif sürer */
  const dr = YT.durak;
  let bekler = false;
  if (dr) {
    const du = hav(ll, dr.ll),
      an = Date.now();
    dr.yk = Math.min(dr.yk || 1e9, du);
    const yaninda = du < dr.uz + 60 && du < dr.yk + 40;
    if (yaninda && v < 1) dr.durdu = 1;
    bekler = yaninda && (v < (dr.durdu ? 1.5 : 8) || (!dr.durdu && an - dr.an < 4000));
    if (dr.durdu && dr.bekler && !bekler && an - (dr.kalkti || 0) > 60000) {
      dr.kalkti = an;
      YT.ses = ygSesBas();
    }
    dr.bekler = bekler;
  }
  if (o.m.soylendi && !bekler) {
    const [z, s_] = L_.slice(L_.indexOf(o.m) + 1).filter(x => !x.sus);
    if (z) o = { ...o, m: z, s: s_ || null, u: z.d - kum };
  }
  const kalan = ytKalan(s, kum),
    m = o.m,
    son = m.t === 'e' && !m.dur,
    // yolu olmayan yerdeki durak ve varış: yolun ona en yakın yerine gelince varılmış sayılır (515 bag)
    varildi = m.t === 'e' && o.u <= Math.max(40, Math.min((son ? (s.st[s.st.length - 1] || {}).bag : m.bag) || 0, 400) + 25),
    /* başka yoldan gelindiyse; bölünmüş yolun karşı yakasından geçerken varılmış sayılmaz. Durak daha öndeyken yol varışın yanından geçiyor
       olabilir: ışıkta beklerken değil, orada bir dakika durunca varılmıştır */
    yakin =
      hav(ll, g[g.length - 1]) < 60 &&
      (L_.some(x => x.dur && x.d > kum + 40)
        ? kum > 500 && YT.durT && Date.now() - YT.durT > 60000
        : kalan < 400 || (kum > 500 && YT.durT));
  if ((son && varildi) || yakin) {
    soyle('Varış noktasına ulaştınız');
    toast('Varış noktasına ulaştınız');
    ytKapat(); // planlama görünümü "5 dk / 2.9 km · Başla" ile geri geliyordu
    return;
  }
  const g_ = (YG.g = { ...o, G: g, C, v, t: Date.now() });
  if (varildi && !m.soylendi) ytDurakta(m);
  ygYaz($('ytNavYon'), g_, varildi || bekler ? YT.durak.dur + '. durağa ulaştınız' : '');
  ytSurYaz(s, kum);
  try {
    ygOkCiz(g_);
    if (!varildi && !bekler) ygSes(g_, YT.ses);
  } catch (_) {}
}
// Yolun kum metresinden varışa kalan yol: telefondaki ağın yoldan uzak varışa eklediği düz çizgi (515 bag) sayılmaz
const ytKalan = (s, kum) => Math.max(0, s.C[s.C.length - 1] - ((s.st[s.st.length - 1] || {}).bag || 0) - kum);
/* Kalan süreyi, yolu ve varış saatini yazar. Varış saati yolun kalan süresinden: o anki hızdan hesaplanınca üç dakikada 13.42 ile 17.17 arasında
   oynuyordu (v259) */
function ytSurYaz(s, kum) {
  YT.sn = ytKalanSn(s, kum);
  yaz($('ytNavSure'), sureY(YT.sn));
  yaz($('ytNavKm'), kmYaz(ytKalan(s, kum)));
  yaz($('ytNavVar'), hm(Date.now() + YT.sn * 1000));
}
// Yolun kum metresinden sonuna kalan süre (sn)
function ytKalanSn(s, kum) {
  ytListe(s);
  let ai = s.K.findIndex(x => x > kum + 5);
  if (ai < 0) ai = s.st.length - 1;
  const T = s.T,
    topSn = T[T.length - 1],
    bas = ai ? s.K[ai - 1] : 0,
    pay = Math.max(0, Math.min(1, (s.K[ai] - kum) / Math.max(1, s.K[ai] - bas)));
  return topSn ? ((topSn - T[ai] + (T[ai] - (ai ? T[ai - 1] : 0)) * pay) * s.s) / topSn : ytKalan(s, kum) / Math.max(8, s.d / s.s || 0);
}
// Durağa varıldı (bir kez söylenir)
function ytDurakta(m) {
  m.soylendi = 1;
  m.an = Date.now();
  YT.durak = m;
  ytTutDurak((YT.n[m.dur] || {}).ll);
  soyle(m.dur + '. durağa ulaştınız');
  ytYerSakla(1);
}
// Yoldan çıkıldı: bulunulan yerden, gidilen yöne yeniden hesaplar; hesap sürerken eski yolun dönüşleri yazılmaz, söylenmez
function ytYenidenHesapla() {
  YT.sapma = 0;
  YT.sonHesap = Date.now();
  YT.hesapta = 1;
  YG.g = null;
  ygOkSil();
  soyle('Rotadan çıktınız, yeniden hesaplanıyor');
  ygYaz($('ytNavYon'), { u: 0, m: { ik: 'yenile', e: 'Yol yeniden hesaplanıyor…' }, v: 0 });
  yaz($('ytNavMes'), '');
  ytGecilenAt();
  ytUstCiz();
  ytHesapla().then(ytYeniYol);
}
/* Giderken yapılan hesap bitti (ok: ytHesapla'nın sonucu): yeni yola geçilir, bulunamadıysa eski yol sürer. Yerini yeni bir hesap aldıysa
   (yeniden hesaplanırken durak eklendi) sonuç ondan beklenir: "hesaplanamadı" deniyordu */
function ytYeniYol(ok, olmadi) {
  if (!YT.nav || ok == null) return;
  if (ok) return ytNavBasla(1);
  YT.hesapta = 0;
  YT.durum = ''; // izlenen yolun süresi ve varış saati geçerlidir
  toast(olmadi ? 'Yol hesaplanamadı; ' + olmadi : 'Yol yeniden hesaplanamadı; eski yol izleniyor');
}
// Esc: pencere açık değilken planlama görünümünü kapatır (pencere açıksa önce o kapanır)
document.addEventListener(
  'keydown',
  e => {
    if (e.key === 'Escape' && YT.acik && !YT.nav && !pencereUst()) ytKapat();
  },
  true
);
