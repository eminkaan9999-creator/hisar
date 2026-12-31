// ===== Konvoyun mola yeri (v270) =====
/* Önümüzde nerede mola verileceği tek dokunuşla (yer kartı 470, "Mola ver" penceresi 252) ya da sesle (776) bütün konvoya bildirilir. Her telefonda
   haritada iğnesi, nokta listesinde satırı, sürüş bandında kalan yolu ve saati çıkar (100); yaklaşınca söylenir, orada iki dakika durunca mola
   kendiliğinden başlar (450). Kendiliğinden kalkar: orada mola verilip yola çıkılınca, geçilince, varınca, başka güzergah kurulunca, yol artık
   oraya gitmiyorsa ve 18 saat sonra. Bir anda tek mola yeri vardır: son bildirilen geçerlidir.
   Ayrı bir kaydı yoktur: konvoya giden bir mesajdır, "Yolda bildir" gibi mesaj listesinden okunur (110 isrBildOku); eski sürümler onu "Haritada
   göster" düğmeli mesaj olarak gösterir. Güzergaha nokta olarak eklenmez: YKN'ler yeniden numaralanır, düzenleme yetkisi ister, her telefonda
   "güzergah değişti" derdi.
   İleti: "☕ MOLA YERİ: <yer> – <bildiren> · saat SS.DD[ · dönüş yolunda] · konum <enlem>, <boylam>"; kaldırılınca "☕ MOLA YERİ KALDIRILDI: …" */
const MY_SURE = 18 * 3600e3,
  MY_YAN = 3000; // yoldan en çok bu kadar içeride (m)
// x: son bildirilen { id, ll, t, kal: kaldırıldı mı, ad, kim, yon } · im: d (yoldaki metresi), off, yan ve eski hangi güzergah için bulundu ·
// m: haritadaki iğnesi · soz: { id, k: söylenen son uyarı }
const MY = { x: null, im: '', d: 0, off: 0, yan: '', eski: false, m: null, soz: {} };

const myMi = t => /^☕ MOLA YERİ( KALDIRILDI)?: /.test(String(t || ''));
/* Mesaj listesinden son mola yerini okur (190 msjListeKur). Sıra yazıldığı saate göredir: bağlantı yokken yazılıp geç giden ileti, ondan sonra
   yazılanın yerine geçmez. "Kaldırıldı" yalnız adını verdiği yeri kaldırır */
function myOku() {
  let x = null;
  const kal = [];
  for (const m of MS.L || []) {
    if (!m || m.ozel || m.to || !myMi(m.txt)) continue;
    const t = m.yz || m.t,
      ll = konumMesajLL(m.txt),
      p = /^☕ MOLA YERİ( KALDIRILDI)?: (.+?)(?: – ([^–]*?))? · saat \d\d[.:]\d\d( · dönüş yolunda)?/.exec(m.txt);
    if (!p || !ll || !(Date.now() - t < MY_SURE)) continue;
    if (p[1]) kal.push({ id: m.id, ll, t });
    else if (!x || t >= x.t) x = { id: m.id, ll, t, kal: false, ad: p[2], kim: p[3] || '', yon: p[4] ? 'D' : 'G' };
  }
  const k = x && kal.find(y => y.t >= x.t && hav(y.ll, x.ll) < 200);
  if (k) Object.assign(x, { id: k.id, kal: true });
  if ((x && x.id) === (MY.x && MY.x.id)) return;
  MY.x = x;
  MY.im = '';
  if (RC.ilk !== 0) return; // açılıştaki ilk çizim zaten okur
  if (R.length > 1) render(false);
  else myCiz();
}
// Önceki intikalden mi: güzergah ondan sonra kuruldu ya da o günden beri bu yönde bir intikal bitti (205; süren intikalin durdurulup sürdürüleni değil)
function myEski(x) {
  const g = gzIid(),
    m = store.get('it_gecmis_' + yon),
    c = EV.find(e => e.k === 0 && e.t === 'gec');
  return (g < Date.now() && x.t < g - 60000) || (!!m && m.bit > x.t && !(c && Math.abs(c.ts - m.t0) < 600000));
}
/* Önümüzdeki mola yeri { id, ll, t, ad, kisa: banttaki adı, kim, d: güzergahtaki metresi, m: oraya kalan (güzergah boyunca), off: yoldan ne
   kadar içeride, yan: "sağda", varis(): oraya varılacak an }; yoksa null. Konvoydaki araçta kendi yerine göredir (470 yolMetre) */
function myYer() {
  const x = MY.x;
  if (!x || x.kal || x.yon !== yon || CS.baskaYol || !guzVar() || gzGecmis() || varisVar() || gorVaris() || Date.now() - x.t > MY_SURE)
    return null;
  // orada mola verilip kalkıldı
  if (EV.some(e => e.t === 'mx' && e.bit > x.t && e.ll && hav(e.ll, x.ll) < 1500)) return null;
  const y = guzYol(),
    im = [x.id, y.im, gzIid(), EV.length].join('|');
  if (im !== MY.im) {
    const r = yoldakiYer(y, x.ll),
      a = pointAt(Math.max(0, r.d - 60)),
      b = pointAt(r.d + 60);
    Object.assign(MY, r, { im, eski: myEski(x) });
    MY.yan = r.off < 15 ? '' : (b[1] - a[1]) * (x.ll[0] - a[0]) > (b[0] - a[0]) * (x.ll[1] - a[1]) ? 'solda' : 'sağda';
  }
  if (MY.eski || MY.off > MY_YAN || MY.d < y.a - 500) return null;
  const { d, off, yan } = MY;
  // adı olmayan tesisin yeri dar ekranda kesilmesin
  const kisa = x.ad.replace(/^Dinlenme tesisi · /, 'Tesis · ');
  return Object.assign({}, x, { kisa, d, off, yan, m: d - y.a, varis: () => y.varis(Math.max(d, y.a + 1)) });
}
// Mola yerine kalan yol (m): güzergah boyunca; kuş uçuşundan kısa yazılmaz (yer yolun içerisindedir), rota dışında kuş uçuşundan
function myKalan(y) {
  const ll = watchId != null ? lastFix : AR.w != null ? AR.ll : null,
    kus = ll ? hav(ll, y.ll) : 0;
  return watchId != null && offRoute ? kus * 1.15 : Math.max(0, y.m, kus);
}
// Sürüş bandında sıradaki noktanın (n) yerine mi yazılır: ondan önce ve daha geçilmediyse mola yeri, değilse null (100 bantYaz, 795)
function myOnce(n) {
  const y = n >= 0 && myYer();
  return y && y.m > -100 && y.d < WPD[n] - 300 ? y : null;
}
// Bu yer konvoyun mola yeri mi (kart 470, haritadaki simge)
const myBurada = (ll, pay) => {
  const y = myYer();
  return !!y && !!ll && hav(ll, y.ll) < pay;
};
// Haritadaki iğnesi: yer değişince ve kalkınca (100 bantYaz her çizimde çağırır)
function myCiz() {
  const y = ytEkranda() && watchId == null && !CS.izle ? null : myYer(),
    kk = y && y.id + y.ad;
  if (MY.m && MY.m._k !== kk) {
    MY.m.remove();
    MY.m = null;
    poiCiz();
  }
  if (!y || MY.m) return;
  MY.m = L.marker(y.ll, {
    icon: L.divIcon({
      className: '',
      iconSize: [0, 0],
      html: '<div class="isr isr-mola"><b>' + ik('kahve') + '</b><span>' + esc(y.kisa) + '</span></div>'
    }),
    zIndexOffset: 900,
    keyboard: false
  }).addTo(map);
  MY.m._k = kk;
  MY.m.on('click', e => haritaSecimi(e.target, y.ad) || myKart());
  poiCiz(); // aynı yerin kendi simgesi altında kalmasın (470)
}
// İğnenin ve adının haritada kapladığı yer (110 isrAdlar: öbür adlar üstüne binmez)
function myKutu(z) {
  if (!MY.m) return [];
  const p = map.project(MY.m.getLatLng(), z);
  return [[p.x - 62, p.y - 15, p.x + 62, p.y + 34]];
}
// Mola yerinin kartı: iğnesine ve listedeki satırına dokununca (yer listemizdeyse telefonu ve çalışma saatleriyle)
function myKart() {
  const y = myYer();
  if (y) poiDetay((POI.K.get(guzYol().im) || []).find(p => hav(p.ll, y.ll) < 60) || { ll: y.ll, ad: y.ad, tur: 'yer', alt: 'Mola yeri' });
}
// Kartta yazan: kimin ne zaman bildirdiği
function myNot() {
  const y = myYer();
  return 'Konvoyun mola yeri. ' + ((y.kim && y.kim + ' ') + 'saat ' + saatEk(y.t) + ' bildirdi.').replace(/^s/, 'S');
}

// ---- bildirme ----
// Mola yerini kim bildirir: intikali yürüten, güzergahı düzenleyebilen ve komutanlar
const myYetki = () => hesapVar() && !!(CFG && CFG.c) && (watchId != null || menuKomutanMi() || !$('bDuzenle').hidden);
// Yer kartındaki düğme (470; p.d, p.off güzergaha göredir): 1 "Konvoya mola yeri bildir", 2 "Mola yerini kaldır", 0 görünmez
function myDurum(p) {
  if (p.yalin || ytEkranda() || CS.baskaYol || !guzVar() || gzGecmis() || varisVar() || gorVaris() || !myYetki()) return 0;
  return myBurada(p.ll, 150) ? 2 : p.off < MY_YAN && p.d > yolMetre() + 300 ? 1 : 0;
}
/* p { ll, ad } yerini konvoya bildirir; kal: kaldırıldığını. Mesaj sırasından gider (190): çekim yoksa bekler, bu telefonda hemen görünür.
   1: gitti · 2: bağlantı bekliyor · 0: olmadı (nedenini mesaj sırası yazar) */
async function myBildir(p, kal) {
  const ad_ = String(p.ad || 'Seçilen yer')
      .replace(/–/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80),
    kim = bdKim(),
    id = await haberGonder(
      '☕ MOLA YERİ' +
        (kal ? ' KALDIRILDI' : '') +
        ': ' +
        ad_ +
        (kim ? ' – ' + kim : '') +
        ' · saat ' +
        hm(Date.now()) +
        (yon === 'D' ? ' · dönüş yolunda' : '') +
        ' · konum ' +
        (+p.ll[0]).toFixed(5) +
        ', ' +
        (+p.ll[1]).toFixed(5)
    );
  if (!id) return 0;
  const gitti = id === true || (await kuyrukGitti(id, 8000));
  toast(
    (kal ? 'Mola yeri kaldırıldı' : 'Mola yeri: ' + ad_) + (gitti ? ' · konvoya bildirildi' : ' · bağlantı gelince konvoya bildirilecek')
  );
  return gitti ? 1 : 2;
}
// Yer kartındaki düğme
function myDugme() {
  const p = POI.ak,
    d = p && myDurum(p);
  pencereKapat('ovPoi');
  if (d) myBildir({ ll: p.ll, ad: poiAd(p) }, d === 2);
}
/* "Mola ver" penceresindeki sıradaki üç yer (252): önce dinlenme tesisleri (150 km içinde), üç tane yoksa istasyon ve lokantalar; bir kilometre
   içindekiler aynı yer sayılır. Yalnız telefona gelmiş listeden (470 POI.K): pencere açıldıktan sonra satır eklenmez */
function myAdaylar() {
  if (!guzVar() || varisVar() || !myYetki()) return [];
  const y = guzYol(),
    A = [],
    al = (T, cok) => {
      for (const p of POI.K.get(y.im) || [])
        if (A.length < 3 && T.includes(p.tur) && p.d > y.a + 1500 && p.d < y.a + cok && !A.some(a => Math.abs(a.d - p.d) < 1000)) A.push(p);
    };
  al(['services', 'rest_area'], 150000);
  al(['fuel', 'restaurant', 'food_court'], 1e9);
  return A.sort((a, b) => a.d - b.d);
}
function mySatir(p, i) {
  const y = guzYol(),
    t = POI_TUR[p.tur],
    ad_ = poiAd(p);
  return (
    '<button type="button" class="satir sikisik" data-i="' +
    i +
    '"><span class="satir-ik ' +
    t[2] +
    '">' +
    ik(t[0]) +
    '</span><span class="satir-govde"><span class="satir-ad kes-2">' +
    esc(ad_) +
    '</span><span class="satir-alt kes">' +
    (ad_.startsWith(t[1]) ? '' : t[1] + ' · ') +
    'varış\u00a0' +
    saatGun(y.varis(p.d)) +
    '</span></span><span class="satir-deger">' +
    kmYaz(p.d - y.a) +
    '</span></button>'
  );
}

// ---- ses ----
// Adın okunuşu: "Opet · Kocapınar" → "Opet, Kocapınar"
const myAdSoz = ad_ => String(ad_).replace(/ [·–-] /g, ', ');
// Başkasının bildirdiği mola yeri gelince okunur (618 msjAcil); geç gelen ve artık geçerli olmayan okunmaz
function myGeldi(m) {
  const x = MY.x && MY.x.id === m.id ? MY.x : null,
    y = x && myYer();
  if (!x) return;
  soyle(
    x.kal ? 'Mola yeri kaldırıldı' : 'Konvoyun mola yeri, ' + myAdSoz(x.ad) + (y && y.m > 1000 ? '. ' + km(y.m) + ' ileride' : ''),
    'msj' + m.id,
    720
  );
}
/* Yaklaşırken üç kez söylenir: 5 km ve 1 km kala, bir de az önce, yolun hangi yanında olduğuyla. Dönüşün sözü (512) önce gelir. Her konumda, telefonun
   yerini okuyan çağırır (110 isrUyar); ses: intikali yürüten ve konvoydaki araç */
function myUyar(sp, ses) {
  if (!ses || !(sp > 3) || isrTarif() || (yolMola() && AR.w == null)) return;
  const y = myYer();
  if (!y || y.m < 0) return;
  if (MY.soz.id !== y.id) MY.soz = { id: y.id, k: 4 };
  const m = myKalan(y),
    // m bu aralıktaysa söylenir; [en az, en çok, söz]
    S = [
      [0, Math.max(250, Math.min(450, sp * 14)), 'Mola yeri az ileride' + (y.yan ? ', ' + y.yan : '')],
      [700, 1250, '1 kilometre sonra mola yeri'],
      [3500, 5200, (m > 4500 ? 5 : 4) + ' kilometre sonra mola yeri, ' + myAdSoz(y.ad)]
    ],
    k = S.findIndex(([az, cok]) => m >= az && m < cok),
    hazir = S.findIndex(([, cok], i) => i < MY.soz.k && m >= cok && m < cok + 1500);
  if (hazir >= 0 && MY.soz.h !== hazir) sesHazirla(S[(MY.soz.h = hazir)][2]).catch(() => {}); // zamanı gelince gecikmesin
  if (k < 0 || k >= MY.soz.k || ygYakin() || Date.now() - YG.sozT < 6000) return;
  MY.soz.k = k;
  soyle(S[k][2]);
  if (!k) titret([200, 100, 200]);
}
$('pdMolaYer').onclick = myDugme;
$('noktaList').addEventListener('click', e => e.target.closest('.nk.m') && myKart());
