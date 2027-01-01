#!/usr/bin/env node
// Seçilen yol (js/393, js/394), biten intikallerin kaydı (js/205) ve kapanan uygulamada süren yol tarifi (js/511), sürüşün içinde. Tarayıcısızdır
// (sanal/): bütün telefonlar bellekte, saat sınamanın elindedir. Yol ağı uydurmadır (akis/gidilen-yol-yardimci.mjs): eski yol 39.70 enleminde, otoyol 39.755'te; seçilen, eski yoldur.
//
//   cevre     kentin çevre yoluna sapan araç ilk bağlantıdan değil sonuncusundan dönüyor: kalan yol hep seçilen yoldur
//   durak     yolda durak ekleyen (yürüten, komutan) ve geceyi planlayan: seçilen yol iki telefonda da durur
//   sonra     küçük sapma bitti, sonra durak eklendi: yine seçilen yol; sapmanın içinde kontrol noktası olsa da
//   sonradan  yürüten otoyola geçti; komutan telefonunu yolda açtı: saniyeler içinde konvoyun gittiği yolu çizer
//   arac      konvoya yolda katılan araç konvoyun yolundan gider: "rota dışı" denmez
//   donus     küçük sapmanın kaydırdığı kontrol noktası: kaydedilen plan ve dönüş seçilen yoldandır, nokta yerine döner
//   ikinci    otoyoldan bitirilen intikalin güzergahıyla yeniden çıkılıyor: üç telefon da yürütenin gittiği yolu çizer
//   ayni      aynı durağa iki kez uğranan güzergah
//   yan       seçilen yolun yanındaki yerleşimde durulacaksa en yakın çıkıştan girilir, boşuna ileri gidilip dönülmez
//   kopya     noktası kaymış biten güzergah silinince kendiliğinden kaydedilen planı da silinir
//   gecmis    her intikal Geçmiş intikaller'e bir kez yazılır: yolda durdurulup sürdürülen aynı kayıttır; dönüş ve ertesi günkü sefer ayrıdır
//   silmeden  ilerlemeyi silen her iş (güzergahı silmek, plan, yeni intikal, sıfırlama, başka telefonun güzergahı) önce kaydı yazar
//   gorulmeyen konvoydan haber kesildi: komutanın telefonu yarım kaldı demez, 6 saat sonra "varışı görülmedi" yazar, varış öğrenilince düzeltir
//   tarif     "Yol tarifi" sürerken uygulama kapandı: açılınca seçilen yolda, kalınan yerden sürer; varılmışsa, çok geçmişse, bitirilmişse gelmez
//   soru      yolda sesle sorulanlar (js/774): "nereden döneceğim" sıradaki dönüşü kalan uzaklığıyla söyler; "yol ne kadar uzadı", "geç mi kalacağız"
//   sesle     ekrandaki yol tarifi ve hızlı konvoy sesle başlar, sorulur, biter; hazır güzergahın intikali yerlerine başlamaz
//   vazgec    sesle başlatılan iş iptal edilir ya da soruya "hayır" denirse her şey eskisi gibi kalır: yön, biten intikal, izlenen konvoy
//   devral    konvoyu devralan telefonun konumu gelmeden yürütenin takibi kapanmaz; konum izni verilmezse o sürdürür
//   molayeri  komutanın bildirdiği mola yeri (js/455) yürütende ve katılan araçta bantta, listede, seste; orada iki dakika durunca mola başlar
//   molakalkar mola yeri ne zaman kalkar: elle, geçilince, kalkınca, varınca, dönüşte; çekim yokken bildirilen sırada bekler
//   ugra      sesle mola yeri (js/776): "nerede mola verelim", "Opet'te mola verelim", "mola yerini kaldır"; yürütenden ve komutandan
//   ugradurak yol tarifi ekrandayken aynı sözler durak ekler, çıkarır; giderken yeni varış saatini söyler
//   yolsec    yolu sesle seçme (js/778): "otoyola girmeyelim", "en kısa yoldan", "Batı'ya eski yoldan gidelim"
//   yoltut    seçilen yol (js/513): durak eklenince, çıkarılınca, tesise girince, uygulama kapanınca aynı yol; başka yola geçen araç zorlanmaz
//   yolkal    seçilen yolun öbür hâlleri: hızlı konvoyda durak, yoldan içerideki durak, kapalıyken girilen tesis, duraklı yolda sözle seçim, susan servis
//   ugrahayir yapılmaması gerekenler: soruya "bildirme", türüyle vazgeçme, "mola yerini göster", giderken yeri bulunamayan mola
//   onumde    "ileride ne var", "kaçta çıktık"; iki adımlı mesaj: "konvoya mesaj at", "Ne yazayım?" (js/779)
//   geride    konvoydan kopan araç (js/632) yürütene, komutana ve kendi sürücüsüne bir kez söylenir, yetişince de; araları doğru yazar
//   geridecikis konvoy kalkınca çıkışta kalanlar tek haberde söylenir
//   gerideayri baştan ayrı giden, susan, saati şaşan telefonun aracı geride kaldı sayılmaz
//   gerideuyku molada telefonu kilitlenen, konvoy kalkınca ses vermeyen araç; çıkışta susan araç
//   geridemola sırayla kalkan konvoy, mola yerinde kilitlenen telefonlar, moladan önce arızalanan araç
//   geridevaris konvoyun başı vardıktan sonra yolda kalan araç, varan araçlar
//   geridedonus dönüşte, ertesi gün aynı planla ve aynı yoldan dönen güzergahta
//   gerideariza sonradan arızalanan, ayrı kalkan grup, yürütenin kendi aracı, bağımsız araç, bir araçta iki telefon
//   gerideyok tıkanan yol, tünel, hızlı giden araç, moladan önce kalkan grup: haber verilmeyenler
//   gerideyer araçları kilometre arayla giden konvoy: önündeki araç yolda kalan yerini korur; konvoy ikiye ayrılır
//   geridegecilen arızalanan aracın yanından uzun konvoy geçer; önde giden araç arızalanır
//   geridekomutan telefonu kilitli kalan ya da izlemeye geç başlayan komutan; özetteki ve sesli yanıttaki sayılar
//   geridetopluca bütün konvoy planlanandan başka yola girer; tek araç yan yola girer
//   geridecekim tüneldeki, çekimsiz kalan ana araç; konumu seyrek gelen araç
//   geridedevir arızalanan ana aracın takibini öbür araç alınca yolda kalan görünmeyi sürdürür
//   gerideplaka haberde ve listede doğru plaka; aynı plakayla katılmış iki telefon; karargahtan başlatılan takip
//   geridesusan arızalanan aracın telefonu kilitlenir; takibi yürütürken susan ana araç
//   gerideters konvoy topluca geri döner (kapalı yol, yanlış sapak); ana araç ya da öndeki araç yolda kalana döner
//   gerideoncu konvoy dinlenme yeri için az geri gelir: önde bekleyen öncü, yolda kalmış araç; sonra gerçekten döner
//   gerideal  konvoy yolda kalan aracı almaya topluca geri döner; geri dönen uzun konvoyda öndeki araç arızalanır
//   geridekilitli kilitli telefonlar: yolda kalan araç, hep birlikte duruş, kalkınca açılmayan telefon
//   gerideanamola ana aracın telefonu molada kapanır
//   kesilen   konumu giderken kesilen araç (kilit, tünel) "Duruyor" sayılmaz, hızı yazılmaz; eski sürümün satırları (ia, ar)
//   sessiz    yürütenin telefonu uzun süre kilitli: uygulamasını sonradan açan komutan da konvoyu izler; kilit açılınca "Duruyor" yazmaz; varınca "Konum yok" yazmaz
//   geridesapak ucunda kontrol noktası olan yan yola girilir; kavşağın dibinde açılan telefon
//   geridesapakgec aynı yan yola (mola yeri de olsa) girilmeden geçilir
//   geridekestirme yol servisinin bilmediği kestirmeden geçen konvoy
//   geridetelefon takibi alan telefon yeniden açılır; ana araçtaki ikinci telefon susar
//
// Koş: node sinama/surus.mjs [--bolum=cevre,durak]   (bölümler ayrı süreçlerde, yan yana; ≈35 sn)
// Eski kodla: KAYNAK=<başka sürümün kaynak/js klasörü> node sinama/surus.mjs
import { spawn } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { dogrula, satirCoz } from './dunya.mjs';
import { Dunya, KISILER, cizgi, yer, sur, enlemler, boyKm, j } from './sanal/dunya.mjs';
import {
  ESKI_YOL,
  ESKI_ENLEM,
  OTO_ENLEM,
  KOY_ENLEM,
  CEVRE_ENLEM,
  secilmisNot,
  agOsrm,
  agYolu,
  cevreYoluEkle,
  SAPAK_UCU
} from './akis/gidilen-yol-yardimci.mjs';

const DOGU = [ESKI_ENLEM, 34.5],
  BATI = [ESKI_ENLEM, 33.3],
  ESKI_KM = cizgi([DOGU, BATI]).top / 1000,
  UCLAR = [ESKI_YOL[0], ESKI_YOL[4]],
  ILICA = [...ESKI_YOL[2].slice(0, 6), 0]; // seçilen yolun üstünde kontrol noktası (33.95)
// gidilen yollar
const DUZ = cizgi([DOGU, BATI]),
  OTODAN = cizgi([DOGU, [ESKI_ENLEM, 34.1], [OTO_ENLEM, 34.1], [OTO_ENLEM, 33.36], BATI]),
  KOYDEN = cizgi([DOGU, [ESKI_ENLEM, 34.1], [KOY_ENLEM, 34.1], [KOY_ENLEM, 33.7], [ESKI_ENLEM, 33.7], BATI]);

/** Telefonun çizdiği yol verilen boylamlarda o enlemde mi, boyu (km) o kadar mı */
function cizilen(t, ne, enlem, km, B = [34.4, 34.2, 33.9, 33.6, 33.4], pay = 0.7) {
  const E = enlemler(t, B);
  dogrula(
    E.every((e, i) => e != null && Math.abs(e - (Array.isArray(enlem) ? enlem[i] : enlem)) < 0.001) && Math.abs(boyKm(t) - km) <= pay,
    ne + ' (' + t.ad + '): çizilen yol ' + boyKm(t) + ' km, beklenen ' + km.toFixed(1) + '; enlemler ' + E.join(' ')
  );
}
const kalanKm = t => t.e('(CUM[CUM.length - 1] - prog) / 1000');
const yazilar = t => j(t, 'window.__toast || []').filter(x => !/^Hız sınırı/.test(x));
const BASKA = /başka yoldan gidiyor/;
// Geçmiş intikallerdeki kayıtlar ("G yarım 30"; yolun tamamı "G bitti"); burada depo yoktur, kayıtlar it_gcBek'te durur (205)
const gecmis = t =>
  j(t, 'GC.bek').map(k => {
    const km = k.gid / 1000;
    if (k.bitti) dogrula(Math.abs(km - ESKI_KM) < 1, t.ad + ': biten intikalin yolu ' + km.toFixed(1) + ' km');
    return k.y + (k.bitti ? ' bitti' : (k.izl ? ' görülmedi ' : ' yarım ') + Math.round(km));
  });
const KOY = (boylam, ad) => ({ ad, ll: [ESKI_ENLEM, boylam] });
const CABUK = { hiz: 27, adim: 20 }; // yolun kendisi sınanmıyorsa: seyrek konum, daha kısa sınama
// Yolun m. metresinden n metre kuzeyde (batıya gidişte sağda) bir yer
const yaninda = (m, n) => [yer(DUZ, m).ll[0] + n / 111320, yer(DUZ, m).ll[1]];
const hatasiz = (...T) => T.forEach(t => dogrula(!t.S.hata.length, t.ad + ': ' + t.S.hata.slice(0, 2).join(' | ').slice(0, 500)));

/** Asistanın dedikleri (window.__de: okunan söz) toplanır. Düzenekte onay() hep "evet"tir; burada uygulamanın kendi sorusu çıkar */
function sesliKur(t) {
  t.e('window.__de = []; { const o = asKonus; asKonus = (m, sn, x) => { window.__de.push((x && x.soz) || m); return o(m, sn, x); }; }');
  t.e(
    'onay = (b, p, x) => (onayAtla > 0 ? Promise.resolve(true) : (ONAY.sor && ONAY.sor(b, p || "", x || {})) || onayKutu(b, p, x)); void 0'
  );
}
/** Sesle söyler; sn saniyede asistanın dediklerini verir */
async function soyle(d, t, soz, sn = 3) {
  t.e('window.__de = []; void asIsle(' + JSON.stringify(soz) + ', { sesli: true })');
  await d.ilerlet(sn * 1000);
  return j(t, 'window.__de');
}
/* Yer listesi (js/516) bu düzenekte yoktur: DUZ yolun yanında uydurma yerler [metre, kaç metre kuzeyinde, ad, marka, tür]; yoldan 28 km
   içeride Karaağaç */
const YERLER = [
  [12000, 80, 'Opet · Dereköy', 'Opet', 'fuel'],
  [24000, 60, 'Shell · Karataş', 'Shell', 'fuel'],
  [30000, -70, 'Örnek Dinlenme Tesisi', '', 'services'],
  [38000, 90, 'Çınar Lokantası', '', 'restaurant'],
  [45000, 60, 'Opet · Kuyubaşı', 'Opet', 'fuel'],
  [62000, 70, 'Tepe Tesisleri', '', 'services']
];
function yerKur(t) {
  const P = YERLER.map(([m, n, ad, marka, tur]) => ({ ll: yaninda(m, n), ad, marka, tur, yan: n > 0 ? 1 : -1 }));
  t.e(`window.__yer = ${JSON.stringify(P)};
    yvMarka = async q => (window.__yer.find(p => p.marka && asSade(p.marka) === asSade(q)) || {}).marka || '';
    yvYol = async (G, C, a, b, T, op) => window.__yer
      .map(p => Object.assign({}, p, yoldakiYer({ G, C, a }, p.ll)))
      .filter(p => (!T || !T.length || T.includes(p.tur)) && p.d >= a && p.d <= b && p.off < 400 && (!(op && op.marka) || p.marka === op.marka))
      .sort((x, y) => x.d - y.d);
    asYerBul = async h => ({ karaagac: { ad: 'Karaağaç', ll: [39.95, 34.1] }, bati: { ad: 'Batı', ll: ${JSON.stringify(BATI)} } })[asSade(h)] || null;
    void 0`);
}
// Asistanın ekranda bekleyen sorusunun düğmeleri; soru yoksa ''
const asSoru = t => t.e('AS.onay ? AS.onay.sec.join("|") : AS.bekle ? "sayım" : ""');
/** Sesle söyler, 25 m/sn giden aracın konumu her saniye gelir (m: o anki yeri; hiz 0: duruyor). Asistanın dedikleri "|" ile ayrı */
async function giderkenSoyle(d, t, soz, yol, sn = 5, hiz = 25) {
  t.e('window.__de = []; void asIsle(' + JSON.stringify(soz) + ', { sesli: true })');
  for (let i = 0; i < sn; i++) {
    yol.m += hiz;
    t.konumVer(yer(DUZ, yol.m).ll, { sp: hiz, yon: 270 });
    await d.ilerlet(1000);
  }
  return j(t, 'window.__de')
    .map(x => x.trim())
    .filter(x => !/(aranıyor…|hesaplanıyor\.)$/.test(x))
    .join('|');
}
/** Telefon, sorulduktan ms sonra konum iznini reddeder */
function konumReddi(t, ms) {
  const red = no => t.G.setTimeout(() => no && no({ code: 1, message: 'User denied Geolocation' }), ms);
  t.G.navigator.geolocation.watchPosition = (iyi, no) => (red(no), 9000);
  t.G.navigator.geolocation.getCurrentPosition = (iyi, no) => void red(no);
  t.konum.son = null;
}

/** Yola çıkmamış dünya: yürüten çıkışta, komutanın telefonu açık */
async function kur({ noktalar = UCLAR, n = secilmisNot(noktalar.slice(1, -1)), komutan = 1, osrm = agOsrm(null, 1) } = {}) {
  const d = new Dunya({ noktalar, n, osrm }),
    A = d.ac('yürüten', { konum: [noktalar[0][4], noktalar[0][5]] }),
    Z = komutan ? d.ac('komutan', { profil: KISILER.bolukKomutani }) : null;
  await d.ilerlet(8000);
  return { d, A, Z };
}
async function yolaCik(d, t) {
  const p = t.e('startStop({ elle: 1 })');
  for (let i = 0; i < 60 && t.e('watchId == null'); i++) await d.ilerlet(500);
  await p;
}
// Konvoyun mola yeri (455): bildirir, telefondaki hâlini "ad|km. si|kalan km|yanı" diye verir; bandın yazdığı
async function molaYeri(d, t, ll, ad, kaldir) {
  const g = t.e('myBildir(' + JSON.stringify({ ll, ad }) + ', ' + !!kaldir + ')');
  await d.ilerlet(9000);
  return g;
}
const molaYerim = t =>
  t.e('(() => { const y = myYer(), k = m => Math.round(m / 1000); return y ? [y.ad, k(y.d), k(y.m), y.yan].join("|") : "yok" })()');
const bantta = t => t.e('["ybKm", "ybAd", "ybAlt"].map(k => $(k).textContent).join(" / ")');

/** Düzenleyicideki "Durak ekle" ve "Kaydet" */
async function durakEkle(d, t, ll, ad) {
  const p = t.e(
    `(async () => { const P = dzKopya(), ll = ${JSON.stringify(ll)}; P.splice(dzYer(P, ll), 0, dzYeniNokta(ll, ${JSON.stringify(ad)})); dzKodla(P);
      DZ.taslak = P; DZ.kirli = true; return dzGuncelKaydet(P); })()`
  );
  await d.ilerlet(4000);
  dogrula((await p) !== false, t.ad + ': durak kaydedilmedi');
}

/* Yürüten (A), komutan (Z) ve konvoya katılan araçlar (B, C, D, uzun konvoyda E…). m: gittikleri yoldaki metreleri; git(sn, { araç: hız })
   hepsini birlikte yürütür (verilmeyen hız değişmez); yol: gidilen yol, yolu: kendi yolundan giden aracınki, dur: gelenin durduğu metre
   (mola yeri); konumsuz: konumu gelmeyenler, seyrek: 45 saniyede bir gelenler; uyut(harfler), uyandir(harfler): telefonu susan;
   kilitle(harfler), kilitAc(harfler): ekranı kapanan (kapanırken son satırını yazar, sonra susar), yeniden açılan; sapma: araçların yazılan
   uzaklığının gerçeğinden en büyük farkı; haber(t): kopan araçlar için söylenenler (yalnız ekrana yazılan parantezli) ve şeritte duranlar;
   esit(ne, B): beklenen haberler, yazılmayanda hiç olmamalı; satir(t, k): aracın Konvoy durumu'ndaki satırı */
const PLAKA = { B: '000 222', C: '000 333', D: '000 444' },
  KISI = { B: KISILER.surucu, C: KISILER.nisanci, D: KISILER.muhabere };
for (const h of 'EFGHIJKLM') {
  PLAKA[h] = '000 5' + (h.charCodeAt(0) - 59);
  KISI[h] = { ...KISILER.surucu, adi: 'Sürücü', soyadi: 'Harf' + h };
}
const KOPAN = /geride kal|çıkışta kal|mola yerinde kal|durdu,|yetişti| vardı[.)]?$|konum gelmiyor|Konvoy geri döndü/;
// Yürüten telefonunu kilitleyince gruba giden haber
const KILITLENDI = /^Konvoy telefonunda uygulama arka plana alındı, konum gelmiyor \([^)]+\)\. [^|]+$/;
// Aynı yolun ilk 25,7 km'si: varış, dönüş ve ertesi gün denemeleri yüz kilometre sürmesin
const KISA_SON = [ESKI_ENLEM, 34.2],
  KISA = {
    yol: cizgi([DOGU, KISA_SON]),
    noktalar: [UCLAR[0], ['YBN', 'YÇN', 'Tepeören', '', ...KISA_SON, 0]],
    n: { ...secilmisNot(), gy: { S: JSON.stringify([DOGU, [ESKI_ENLEM, 34.4, 270], [ESKI_ENLEM, 34.3, 270], KISA_SON]) } }
  };
async function konvoyKur({ yol = DUZ, ...sec } = {}) {
  const { d, A, Z } = await kur(sec),
    T = { A },
    v = {},
    H = {},
    S = {}, // bir önceki adımda şeritte duran
    o = { d, A, Z, T, yol, yolu: {}, dur: 0, m: { A: 0 }, sapma: 0, konumsuz: '', seyrek: '' },
    rel = (t, k) => t.e(`(AR.L.find(o => o.plaka === '${PLAKA[k]}') || {})._rel || ''`),
    metre = x => (x === 'yanında' ? 0 : parseFloat(x.replace(',', '.')) * (/geride$/.test(x) ? 1000 : -1000)),
    seritte = t => t.e('KD.uyA && $("kdUy").innerHTML.replace(/<button.*/, "").replace(/<[^>]*>/g, "")'),
    herkes = () => [...(o.Z ? [['Z', o.Z]] : []), ...Object.entries(T)],
    telefon = k => (k === 'Z' ? o.Z : T[k]);
  o.uyut = K => {
    for (const k of K) {
      d.T = d.T.filter(x => x !== telefon(k));
      o.konumsuz += k;
    }
  };
  o.uyandir = K => {
    for (const k of K) {
      if (!d.T.includes(telefon(k))) d.T.push(telefon(k));
      o.konumsuz = o.konumsuz.replace(k, '');
    }
  };
  const ekran = (k, acik) =>
    telefon(k).e(
      `document.hidden = ${!acik}; document.visibilityState = '${acik ? 'visible' : 'hidden'}'; document.dispatchEvent({ type: 'visibilitychange' })`
    );
  o.kilitle = async K => {
    for (const k of K) ekran(k, false);
    await d.ilerlet(1500);
    o.uyut(K);
  };
  o.kilitAc = K => {
    o.uyandir(K);
    for (const k of K) ekran(k, true);
  };
  o.satir = (t, k) =>
    j(t, `(x => [x.d[1], x.not, x.o._rel])(kdSatir(AR.L.find(o => o.plaka === '${PLAKA[k]}')))`).filter(Boolean).join(' · ');
  o.katil = async (k, m, sec) => {
    o.m[k] = m;
    T[k] = d.ac(k, {
      profil: KISI[k],
      konum: yer(o.yol, m).ll,
      depo: { it_arac: { plaka: PLAKA[k], tip: 'Transit', tur: 'konvoy' }, it_izle: 0 },
      sec
    });
    await d.ilerlet(6000);
    await T[k].e('aracBasla()');
  };
  o.git = async (sn, hiz = {}, adim = 5) => {
    Object.assign(v, hiz);
    for (let i = 0; i < sn; i += adim) {
      for (const k in T) {
        const Y = o.yolu[k] || o.yol,
          m = o.m[k];
        o.m[k] = Math.max(m, Math.min(o.dur || Y.top, m + (v[k] || 0) * adim));
        const y = yer(Y, o.m[k]);
        if (!o.konumsuz.includes(k) && !(o.seyrek.includes(k) && i % 45)) T[k].konumVer(y.ll, { sp: o.m[k] > m ? v[k] : 0, yon: y.yon });
      }
      await d.ilerlet(adim * 1000, 1);
      for (const [ad, t] of herkes()) {
        const x = seritte(t);
        if (x && x !== S[ad]) (H[ad] = H[ad] || []).push(x);
        S[ad] = x;
      }
      // hız değişince yazı bir okuma geriden gelir: uzaklıklar düz gidişte ölçülür
      if (i > 60)
        for (const t of [T.A, ...(o.Z ? [o.Z] : [])])
          for (const k in T) {
            const x = k !== 'A' && T[k].o.cevrim !== false && rel(t, k);
            if (x) o.sapma = Math.max(o.sapma, Math.abs(metre(x) - (o.m.A - o.m[k])));
          }
    }
  };
  o.haber = ad => {
    const t = telefon(ad),
      S_ = [...j(t, 'window.__soz || []'), ...yazilar(t).map(x => '(' + x + ')')].filter(x => KOPAN.test(x)),
      L_ = H[ad] || [];
    t.e('window.__soz = []; window.__toast = []');
    H[ad] = [];
    return S_.concat(L_.length ? ['şerit: ' + L_.join(' | ')] : []).join(' | ');
  };
  o.esit = (ne, B = {}) => {
    const itilen = d.sunucu.bildirimler
      .splice(0)
      .map(b => b.metin)
      .filter(x => KOPAN.test(x))
      .join(' | ');
    dogrula((B.bildirim || /^$/).test(itilen), ne + ' (telefon bildirimi): "' + itilen + '", beklenen ' + (B.bildirim || 'hiç'));
    for (const [ad] of herkes()) {
      const x = B[ad] || /^$/,
        y = o.haber(ad);
      dogrula(x.test(y), ne + ' (' + ad + '): "' + y + '", beklenen ' + x);
    }
  };
  await yolaCik(d, A);
  return o;
}
// Dört araçlık konvoy, sn saniyedir yolda
const DORT = ['A', 'B', 'C', 'D'],
  dordu = hz => Object.fromEntries(DORT.map(k => [k, hz]));
async function dortlu(sn) {
  const w = await konvoyKur();
  for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
  for (const k of DORT) await w.git(15, { [k]: 22 });
  await w.git(sn);
  return w;
}
/* Kontrol noktası çıkmaz bir yan yolun ucunda (kavşaktan 7,8 km içeride): güzergah oraya girip aynı yoldan döner. GIRIS: kavşak, ICERI: yan
   yolun boyu (m), GIREN: oraya giren konvoyun yolu */
const KAVSAK = [ESKI_ENLEM, 33.95],
  GIRIS = cizgi([DOGU, KAVSAK]).top,
  ICERI = cizgi([KAVSAK, SAPAK_UCU]).top,
  GIREN = cizgi([DOGU, KAVSAK, SAPAK_UCU, KAVSAK, BATI]);
async function kurSapak(K, tur = 0) {
  const w = await konvoyKur({
    noktalar: [UCLAR[0], ['YKN-1', 'YKN-1', 'Kuşçalı', '', ...SAPAK_UCU, tur], ESKI_YOL[3], UCLAR[1]],
    n: { ...secilmisNot(), gy: undefined }
  });
  for (const k of K) await w.katil(k, 0);
  for (const k of ['A', ...K]) await w.git(25, { [k]: 18 });
  return w;
}
const gider = async (w, m) => {
    while (w.m.A < m) await w.git(20);
  },
  boy = t => t.e('CUM[CUM.length - 1]') / 1000,
  gecti = t => t.e('gecilen.has(1)');
// Duran aracın haberleri: yürüten, komutan, aracın kendisi ve telefon bildirimi (uzaklıklar km deseni)
const durduHaberi = (k, uz, kendi = '2(,\\d)?', ne = 'durdu') => ({
  A: new RegExp(`^${PLAKA[k]} ${ne}, (${uz}) kilometre arkanızda \\| şerit: ${PLAKA[k]} ${ne}, (${uz}) km arkanızda\\.$`),
  Z: new RegExp(`^şerit: ${PLAKA[k]} ${ne}, konvoyun (${uz}) km gerisinde\\.$`),
  [k]: new RegExp(`^Konvoydan (${kendi}) kilometre geride kaldınız \\| şerit: Konvoydan (${kendi}) km geride kaldınız\\.$`),
  bildirim: new RegExp(`^${PLAKA[k]} ${ne}, konvoyun (${uz}) km gerisinde\\.$`)
});
// Yürütenin kendi telefonunda: geride kaldığı söylenir
const KENDI = /^Konvoydan (2|2,5|3|3,5) kilometre geride kaldınız \| şerit: Konvoydan [23],\d km geride kaldınız\.$/;
const yetistiHaberi = k => ({
  A: new RegExp(`^${PLAKA[k]} yetişti \\| \\(${PLAKA[k]} yetişti\\)$`),
  Z: new RegExp(`^\\(${PLAKA[k]} yetişti\\)$`),
  [k]: /^Konvoya yetiştiniz \| \(Konvoya yetiştiniz\)$/,
  bildirim: new RegExp(`^${PLAKA[k]} yetişti\\.$`)
});

// Araçları ara saniye arayla giden konvoy; geri: aracın ana araca uzaklığı
async function kurAralikli(K, ara, hz = 20) {
  const w = await konvoyKur();
  for (const k of K) await w.katil(k, 0);
  for (const k of ['A', ...K]) await w.git(ara[k] || ara.A, { [k]: hz });
  await w.git(200);
  return w;
}
const geri = (w, k) => w.m.A - w.m[k];

const BOLUM = {
  async cevre() {
    cevreYoluEkle();
    const { d, A, Z } = await kur(),
      C = cizgi([DOGU, [ESKI_ENLEM, 34.42], [CEVRE_ENLEM, 34.42], [CEVRE_ENLEM, 34.22], [ESKI_ENLEM, 34.22], BATI]),
      ortaBaglanti = 17600; // buraya dek oradan dönüleceği sanılır
    await yolaCik(d, A);
    await sur(d, A, C, {
      hiz: 20,
      her: m => {
        if (m < 11000) return; // önce sapma anlaşılır
        const E = enlemler(A, [33.95, 33.6, 33.4]);
        dogrula(
          E.every(e => Math.abs(e - ESKI_ENLEM) < 0.001),
          (m / 1000).toFixed(0) + '. km: önündeki yol seçilen yol olmalı: ' + E + ' (' + boyKm(A) + ' km)'
        );
        if (m > ortaBaglanti && m < 21000) return; // bağlantı geçildi, yenisi hesaplanıyor
        const fark = kalanKm(A) - (C.top - m) / 1000;
        dogrula(Math.abs(fark) < 0.6, (m / 1000).toFixed(0) + '. km: kalan yol gerçektekinden ' + fark.toFixed(1) + ' km ayrı');
      }
    });
    await d.ilerlet(30000);
    cizilen(Z, 'izleyen de aynı yolu çizer', [ESKI_ENLEM, ESKI_ENLEM, ESKI_ENLEM], C.top / 1000, [33.95, 33.6, 33.4]);
    const n = yazilar(A).filter(x => /^Güzergah gittiğiniz yola/.test(x)).length;
    dogrula(n === 1, 'aynı sapma ' + n + ' kez haber verildi');
    hatasiz(A, Z);
    return 'çevre yolunun son bağlantısından dönülürken de kalan yol seçilen yoldur';
  },

  async durak() {
    for (const kim of ['yürüten', 'komutan', 'gece']) {
      const { d, A, Z } = await kur();
      await yolaCik(d, A);
      await sur(d, A, DUZ, { a: 20000 });
      if (kim === 'gece') {
        const p = A.e("konakPlanYaz({ yer: { ad: 'Karataş Köyü', ll: [39.7, 33.85] } }, '06.30')");
        await d.ilerlet(4000);
        await p;
      } else await durakEkle(d, kim === 'komutan' ? Z : A, [ESKI_ENLEM, 33.85], 'Karataş Köyü');
      await sur(d, A, DUZ, { dan: 20220, a: 30000 });
      await d.ilerlet(20000);
      for (const t of [A, Z]) {
        dogrula(t.e('PTS.length') === 3, kim + ': ' + t.ad + ' telefonunda ' + t.e('PTS.length') + ' nokta var');
        cizilen(t, 'yolda eklenen durak (' + kim + ')', ESKI_ENLEM, ESKI_KM);
        dogrula(!yazilar(t).some(x => BASKA.test(x)), kim + ': ' + t.ad + ': ' + yazilar(t).join(' | '));
      }
      hatasiz(A, Z);
    }
    return 'yolda eklenen durak ve planlanan gece seçilen yolu bozmaz';
  },

  async sonra() {
    cevreYoluEkle();
    const C = cizgi([DOGU, [ESKI_ENLEM, 34.42], [CEVRE_ENLEM, 34.42], [CEVRE_ENLEM, 34.32], [ESKI_ENLEM, 34.32], BATI]),
      ara = ['YKN-1', 'YKN-1', 'Dereköy', '', ESKI_ENLEM, 34.37, 0]; // sapmanın geçtiği yerde
    for (const noktalar of [UCLAR, [UCLAR[0], ara, UCLAR[1]]])
      for (const kim of ['yürüten', 'komutan']) {
        const { d, A, Z } = await kur({ noktalar }),
          ne = kim + (noktalar.length > 2 ? ', kaymış nokta' : '');
        await yolaCik(d, A);
        await sur(d, A, C, { a: 26000, hiz: 24 });
        await durakEkle(d, kim === 'komutan' ? Z : A, [ESKI_ENLEM, 33.85], 'Karataş Köyü');
        await sur(d, A, C, { dan: 26240, a: 34000, hiz: 24 });
        await d.ilerlet(10000);
        for (const t of [A, Z])
          cizilen(
            t,
            'sapmadan sonra durak (' + ne + ')',
            [CEVRE_ENLEM, ESKI_ENLEM, ESKI_ENLEM, ESKI_ENLEM],
            C.top / 1000,
            [34.37, 34.2, 33.6, 33.4]
          );
        hatasiz(A, Z);
      }
    return 'küçük sapmadan sonra eklenen durakta da seçilen yol durur';
  },

  async sonradan() {
    const { d, A } = await kur({ komutan: 0 });
    await yolaCik(d, A);
    await sur(d, A, OTODAN, { a: 60000, hiz: 27 });
    const Z = d.ac('komutan', { profil: KISILER.bolukKomutani });
    await sur(d, A, OTODAN, { dan: 60270, a: 60810, hiz: 27 });
    dogrula(Z.e('!!CS.izle'), 'açılan komutan telefonu konvoyu izlemeli');
    cizilen(Z, 'yolda açılan telefon 20 saniyede', [ESKI_ENLEM, OTO_ENLEM, OTO_ENLEM], boyKm(A), [34.3, 33.9, 33.6]);
    dogrula(Math.abs(kalanKm(Z) - kalanKm(A)) < 1.5, 'kalan yol: ' + kalanKm(Z).toFixed(1) + ' ve ' + kalanKm(A).toFixed(1) + ' km');
    hatasiz(A, Z);
    return 'yolda açılan komutan telefonu gidilen yolu hemen çizer';
  },

  async arac() {
    const { d, A } = await kur({ komutan: 0 });
    await yolaCik(d, A);
    await sur(d, A, OTODAN, { a: 60000, hiz: 27 });
    const Z = d.ac('ikinci araç', {
      profil: KISILER.bolukKomutani,
      konum: yer(OTODAN, 59000).ll,
      depo: { it_arac: { plaka: '06 DEF 456', tip: 'Transit', tur: 'konvoy' }, it_izle: 0 }
    });
    await d.ilerlet(6000);
    await Z.e('aracBasla()');
    await sur(d, A, OTODAN, {
      dan: 60270,
      a: 80000,
      hiz: 27,
      her: m => {
        const z = yer(OTODAN, m - 1000);
        Z.konumVer(z.ll, { sp: 27, yon: z.yon });
      }
    });
    cizilen(Z, 'katılan araç', [ESKI_ENLEM, OTO_ENLEM, OTO_ENLEM], boyKm(A), [34.3, 33.9, 33.6]);
    dogrula(!yazilar(Z).some(x => /[Rr]ota dışı/.test(x)), 'konvoyun yolundaki araca rota dışı dendi: ' + yazilar(Z).join(' | '));
    hatasiz(A, Z);
    return 'konvoya yolda katılan araca "rota dışı" denmez';
  },

  async donus() {
    const { d, A, Z } = await kur({ noktalar: [UCLAR[0], ILICA, UCLAR[1]] }),
      yerleri = t => j(t, 'PTS.map(p => [p[2], p[4], p[5]].join(" "))').join(', '),
      ilk = yerleri(A);
    await yolaCik(d, A);
    await sur(d, A, KOYDEN, { hiz: 24 });
    await d.ilerlet(60000);
    dogrula(A.e('varisVar()') && yerleri(A) !== ilk, 'sapma kontrol noktasını yeni yola almalı: ' + yerleri(A));
    dogrula(yazilar(Z).filter(x => BASKA.test(x)).length === 1, 'komutana bir kez haber verilir: ' + yazilar(Z).join(' | '));
    await A.e('watchId != null ? startStop() : 0');
    await d.ilerlet(20000);
    // Planlar'a giden: seçilen yol ve noktaların asıl yerleri
    const plan = j(A, 'plBugunden()');
    dogrula(plan.yol && JSON.parse(plan.yol).length > 9, 'planda seçilen yol durmalı: ' + plan.yol);
    dogrula(Math.abs(plan.n[1].ll[0] - ESKI_ENLEM) < 0.001, 'planda nokta asıl yerinde olmalı: ' + plan.n[1].ll);
    for (const t of [A, Z]) t.e('window.__toast = []');
    A.e("yonSec('D')");
    await d.ilerlet(20000);
    await yolaCik(d, A);
    await sur(d, A, cizgi([BATI, DOGU]), { a: 12000, hiz: 24 });
    await d.ilerlet(30000);
    const G = d.ac('sonradan açılan', { profil: KISILER.muhabere, depo: { it_izle: 0 } });
    await d.ilerlet(20000);
    for (const t of [A, Z, G]) {
      cizilen(t, 'dönüş', ESKI_ENLEM, ESKI_KM);
      dogrula(yerleri(t) === ilk, t.ad + ': noktalar yerine dönmeli: ' + yerleri(t));
      dogrula(!yazilar(t).some(x => BASKA.test(x) || /gittiğiniz yola/.test(x)), 'dönüşte (' + t.ad + '): ' + yazilar(t).join(' | '));
    }
    hatasiz(A, Z, G);
    return 'küçük sapmadan sonra kaydedilen plan da dönüş de seçilen yoldandır; noktalar yerine döner';
  },

  async geride() {
    const oneri = t =>
      j(t, 'onerHesap().map(x => x.ad + " / " + x.alt)')
        .filter(x => /geride/.test(x))
        .join(' | ');
    const w = await konvoyKur(),
      { T } = w,
      an = w.d.saat.t;
    // satırına göre duruyor mu: sn önce yazılan konum (kt), duruşun başlangıcı (dur0)
    for (const [ne, kt, dur0, duruyor, ek] of [
      ['yeni duran', 2, 20, true],
      ['uzun süredir duran, konumu eskiyen', 45, 300, true],
      ['konumu seyrek gelen, giden', 25, 24, false],
      ['tünele giren', 45, 0, false],
      ['tünelde bir dakikayı geçen', 90, 0, false, { t: an - 90000 }],
      ['eski sürümle duran', null, 60, true],
      ['eski sürümle tünele giren', null, 0, false],
      ['giden', 2, 0, false, { sp: 20 }],
      ['konumu giderken kesilen', 2, 60, false, { gd: 1 }]
    ]) {
      const o = { sp: 0, t: an, yt: an, dur0: an - dur0 * 1000, ...(kt == null ? {} : { kt: an - kt * 1000 }), ...ek };
      dogrula(
        !!T.A.e('gkDuruyor(' + JSON.stringify(o) + ')') === duruyor,
        ne + ' araç ' + (duruyor ? 'duruyor' : 'gidiyor') + ' sayılmalı'
      );
    }
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    // aralıklar 0,9 km: kuyruktaki D ana araçtan 2,7 km geridedir ama konvoydadır
    for (const k of ['A', 'B', 'C']) await w.git(40, { [k]: 22 });
    await w.git(300, { D: 22 });
    dogrula(w.sapma < 200, 'birlikte giden araçların uzaklığı ' + Math.round(w.sapma) + ' m yanlış yazıyor');
    await w.git(60, { C: 0, D: 0 }); // kırmızı ışık: B ile C'nin arası 2,2 km olur, sonra yavaş yavaş kapanır
    await w.git(100, { C: 27, D: 27 });
    w.sapma = 0;
    w.konumsuz = 'C'; // tünel: satırı eski konumla gelir; arkasındaki D konvoydan kopmuş, C uzaklaşıyor görünmez
    await w.git(100, { C: 22, D: 22 });
    dogrula(w.sapma < 250, 'tüneldeki aracın uzaklığı ' + Math.round(w.sapma) + ' m yanlış yazıyor');
    w.konumsuz = 'A';
    await w.git(100);
    w.konumsuz = '';
    await w.git(160, { C: 27, D: 27 });
    await w.git(60, { C: 22, D: 22 });
    w.esit('ışıkta ve tünelde kalan araç');
    /* öbür araçların sıradaki noktası ve varışı ana konvoyla aynı hesaptandır (v279): o anki hızdan hesaplanınca arkadaki hızlı araç öndekinden önce
       varacak, dönüşte yavaşlayan bir saat geç kalacak yazılıyordu; noktaya 1,5 km kala da sonraki nokta yazılıyordu */
    const ana = T.A.e('kdAnaSatir(kdAna()).sir'),
      satir = (m, sp) =>
        T.A.e("kdSatir({ c: 'x', plaka: 'x', tur: 'konvoy', sp: " + sp + ', t: Date.now(), kt: Date.now(), ll: pointAt(' + m + ') }).sir'),
      saati = x => (([, s, d]) => s * 60 + +d)(/~\D*(\d\d)\.(\d\d)$/.exec(x) || []),
      gec = x => ((saati(x) - saati(ana) + 2160) % 1440) - 720, // ana araçtan kaç dakika sonra
      hizli = satir('prog - 3000', 33),
      yavas = satir('prog - 600', 4),
      yaklasan = satir('WPD[onNokta()] - 800', 15);
    dogrula(gec(hizli) >= 1 && gec(hizli) <= 5, '3 km arkadaki hızlı araç ana araçtan sonra varır: ' + [ana, hizli]);
    dogrula(gec(yavas) >= 0 && gec(yavas) <= 2, 'arkada yavaşlayan araç ana araçla varır: ' + [ana, yavas]);
    dogrula(ana.split(' · ')[0] === yaklasan.split(' · ')[0], 'noktaya 800 m kala sıradaki nokta odur: ' + [ana, yaklasan]);
    w.sapma = 0;
    // duran telefon yarım dakikada bir yazar, satırları 22 saniyede bir okunur: haber, arası 2 km olduktan en geç 80 sn sonra gelir
    await w.git(180, { C: 0 });
    w.esit('C durdu', {
      A: /^000 333 durdu, (4|4,5|5|5,5) kilometre arkanızda \| şerit: 000 333 durdu, (3,[89]|4,\d|5,[0-5]) km arkanızda\.$/,
      Z: /^şerit: 000 333 durdu, konvoyun (3,[89]|4,\d|5,[0-5]) km gerisinde\.$/,
      C: /^Konvoydan (2|2,5|3) kilometre geride kaldınız \| şerit: Konvoydan 2,\d km geride kaldınız\.$/,
      bildirim: /^000 333 durdu, konvoyun (3,[89]|4,\d|5,[0-5]) km gerisinde\.$/
    });
    w.seyrek = 'C'; // duran telefon yeni konumu seyrek alır
    await w.git(300);
    w.seyrek = '';
    w.esit('haber yinelenmez');
    dogrula(w.sapma < 700, 'duran aracın uzaklığı ' + Math.round(w.sapma) + ' m yanlış yazıyor');
    for (const t of [T.A, w.Z])
      dogrula(/^000 333 \/ 1\d km geride · duruyor · haritada göster$/.test(oneri(t)), t.ad + ' önerisi: ' + oneri(t));
    for (const t of [T.A, w.Z]) {
      const s = j(t, "(x => [x.d, x.not, x.o._rel])(kdSatir(AR.L.find(o => o.plaka === '000 333')))").join(' · ');
      dogrula(/^geride,Geride kaldı · \d dakikadır duruyor · 1\d,\d km geride$/.test(s), t.ad + ' listesindeki satır: ' + s);
    }
    dogrula(/^Konvoy (9,\d|1\d) km ileride$/.test(T.C.e('aracYazi(true)')), 'kopan araçta: ' + T.C.e('aracYazi(true)'));
    for (const [ad, soz, beklenen] of [
      ['A', 'kim geride kaldı', /^000 333, 1\d kilometre geride\.$/],
      ['A', 'arkadaki araç nerede', /^000 222, \d\d0 metre arkanızda, hızı saatte 79 kilometre\.$/],
      ['Z', 'kim geride kaldı', /^000 333, 1\d kilometre geride\.$/],
      ['C', 'kim geride kaldı', /^Siz konvoyun 1\d kilometre gerisindesiniz\.$/],
      ['C', 'konvoy nerede', /^Konvoy şu an .* Sizden 1\d kilometre ileride\. Sıradaki nokta/],
      ['C', 'öndeki araç nerede', /^000 444, (9,\d|1\d) kilometre önünüzde/],
      ['B', 'öndeki araç nerede', /^06 ABC 123, \d\d0 metre önünüzde/],
      // önden arkaya: A, B, D, geride kalan C
      ['A', 'üçüncü araç nerede', /^Önden 3\. araç 000 444, .*metre arkanızda, hızı saatte 79 kilometre\.$/],
      ['A', '1. araç nerede', /^Önden 1\. araç sizin aracınız\.$/],
      ['A', 'beşinci araç nerede', /^Konvoyda 4 araç var\.$/],
      ['Z', 'birinci araç nerede', /^Önden 1\. araç 06 ABC 123 konvoyun başında, (hızı saatte 79 kilometre|son konumu .* önce geldi)\.$/],
      ['Z', '4. araç nerede', /^Önden 4\. araç 000 333, 1\d kilometre geride, .* duruyor\.$/],
      ['C', 'dördüncü araç nerede', /^Önden 4\. araç sizin aracınız\.$/]
    ]) {
      const t = ad === 'Z' ? w.Z : T[ad];
      if (!t._sesli) sesliKur(t);
      t._sesli = 1;
      const y = (await soyle(w.d, t, soz, 5)).join(' | ');
      dogrula(beklenen.test(y), t.ad + ', "' + soz + '": ' + y);
    }
    T.A = await w.d.yenile(T.A);
    w.Z = await w.d.yenile(w.Z);
    await w.git(120);
    w.esit('uygulama yeniden açılınca');
    await w.git(660, { A: 12, B: 12, D: 12, C: 34 });
    w.esit('C yetişti', {
      A: /^000 333 yetişti \| \(000 333 yetişti\)$/,
      Z: /^\(000 333 yetişti\)$/,
      C: /^Konvoya yetiştiniz \| \(Konvoya yetiştiniz\)$/,
      bildirim: /^000 333 yetişti\.$/
    });
    // ikisi de Harekât Merkezi'nin olay akışındadır, uygulama arada yeniden açılsa da (v279)
    for (const t of [T.A, w.Z]) {
      const o = j(t, 'hxOlaylar().map(x => x.tx)')
        .filter(x => /000 333/.test(x))
        .join(' | ');
      dogrula(/^000 333 yetişti \| 000 333 durdu, konvoyun (3,[89]|4,\d|5,[0-5]) km gerisinde$/.test(o), t.ad + ' olay akışı: ' + o);
    }
    await w.git(60, { A: 0, B: 0, C: 0, D: 0 });
    await T.A.e('yolMolaBaslat()');
    await w.git(300);
    w.esit('molada');
    T.A.e('molaBitir(yolMola(), Date.now(), 1)');
    await w.git(240, { A: 22, B: 22, D: 22 });
    // kuyruktaki D ana araçtan 3 km geride, C onun hemen arkasındadır: C'nin haberi D'yle arası 2 km olunca verilir
    w.esit('moladan kalkış', {
      A: /^000 333 mola yerinde kaldı, (4,5|5|5,5) kilometre arkanızda \| şerit: 000 333 mola yerinde kaldı, (4,[5-9]|5,\d) km arkanızda\.$/,
      Z: /^şerit: 000 333 mola yerinde kaldı, konvoyun (4,[5-9]|5,\d) km gerisinde\.$/,
      C: /^Konvoydan (2|2,5|3) kilometre geride kaldınız \| şerit: Konvoydan (2,\d|3,0) km geride kaldınız\.$/,
      bildirim: /^000 333 mola yerinde kaldı, konvoyun (4,[5-9]|5,\d) km gerisinde\.$/
    });
    hatasiz(w.Z, ...Object.values(T));
    return 'duran araç bir kez haber verilir, yetişince söylenir; ışıkta ve tünelde kalan söylenmez; birlikte gidenlerin arası doğru yazar';
  },

  async geridecikis() {
    const w = await konvoyKur();
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    await w.git(240, { A: 22, D: 22 });
    w.esit('çıkışta kalanlar', {
      A: /^2 araç çıkışta kaldı, en gerideki (2|2,5|3) kilometre arkanızda \| şerit: 2 araç çıkışta kaldı, en gerideki (2,\d|3,0) km arkanızda\.$/,
      Z: /^şerit: 2 araç çıkışta kaldı, en gerideki konvoyun (2,\d|3,0) km gerisinde\.$/,
      B: /^Konvoydan (2|2,5|3) kilometre geride kaldınız \| şerit: Konvoydan (2,\d|3,0) km geride kaldınız\.$/,
      C: /^Konvoydan (2|2,5|3) kilometre geride kaldınız \| şerit: Konvoydan (2,\d|3,0) km geride kaldınız\.$/,
      bildirim: /^2 araç çıkışta kaldı, en gerideki konvoyun (2,\d|3,0) km gerisinde\.$/
    });
    // B önde, C 330 m arkasında yetişirler: C önce B'ye değil konvoya yetişir
    await w.git(15, { B: 22 });
    await w.git(300, { A: 12, D: 12, B: 30, C: 30 });
    const yetisti = /^(000 222 yetişti \| 000 333 yetişti|2 araç yetişti) \| \(/;
    w.esit('ikisi de yetişti', {
      A: yetisti,
      Z: /^(\(000 222 yetişti\) \| \(000 333 yetişti\)|\(2 araç yetişti\))$/,
      B: /^Konvoya yetiştiniz \|/,
      C: /^Konvoya yetiştiniz \|/,
      bildirim: /^(000 222 yetişti\. \| 000 333 yetişti\.|2 araç yetişti\.)$/
    });
    hatasiz(w.Z, ...Object.values(w.T));
    return 'konvoy kalkınca çıkışta kalan araçlar tek haberde söylenir; konvoya yaklaşınca, önden gelenden başlayarak yetişti denir';
  },

  async gerideyok() {
    // duran, öne geçen, sırayla kalkan araçlar: kimse geride kalmamıştır, haber çıkmaz
    let w = await konvoyKur();
    const { T } = w,
      BIRLIKTE = { A: 22, B: 22, C: 22, D: 22 };
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    for (const k of ['A', 'B']) await w.git(40, { [k]: 22 });
    await w.git(300, { C: 22, D: 22 });
    await w.git(70, { C: 0, D: 0 });
    await w.git(240, { C: 27, D: 27 });
    w.esit('ışıkta arası 2,4 km açılan ve kapatan');
    // B ile C öne geçer; ana araç yol çalışmasında iki dakika bekler: konvoyun gerisinde kalmış sayılmaz
    await w.git(560, { B: 30, C: 32, D: 24 });
    await w.git(130, { A: 0, D: 0, B: 22, C: 22 });
    await w.git(60, BIRLIKTE);
    w.esit('öncü gidenler varken bekleyen ana araç');
    // öncüler mola yerine önce varmıştır, en son kalkarlar: araçlar sırayla kalkınca yalnız öndekine bakılır
    w.dur = w.m.B + 3000;
    while (w.m.D < w.dur) await w.git(20, BIRLIKTE);
    await T.A.e('yolMolaBaslat()');
    await w.git(240);
    w.dur = 0;
    T.A.e('molaBitir(yolMola(), Date.now(), 1)');
    await w.git(90, { A: 22, B: 0, C: 0, D: 0 });
    for (const k of ['D', 'C', 'B']) await w.git(60, { [k]: 22 });
    await w.git(200);
    w.esit('moladan sırayla kalkan konvoy');
    // sonraki molada ana araç kalır, öbürleri önden gider
    w.dur = w.m.A + 2000;
    while (w.m.B < w.dur) await w.git(20);
    await T.A.e('yolMolaBaslat()');
    await w.git(180);
    w.dur = 0;
    await w.git(240, { ...BIRLIKTE, A: 0 });
    w.esit('molası süren ana araç');
    hatasiz(w.Z, ...Object.values(T));

    // tıkanan yolda herkes durmuşken takibi 2,4 km öndeki B alır: arkada, ana araçtan önce duran C'nin arası açılmış sayılmaz
    w = await konvoyKur();
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    for (const k of ['B', 'D']) await w.git(55, { [k]: 22 });
    await w.git(25, { A: 22 });
    await w.git(300, { C: 22 });
    await w.git(50, { C: 0 });
    await w.git(60, { A: 0, B: 0, D: 0 });
    void w.T.B.e('startStop({ elle: 1 })');
    await w.git(360);
    dogrula(w.T.B.e('watchId != null') && w.T.A.e('watchId == null && AR.w != null'), 'takibi B almalı, A konvoya katılmalı');
    await w.git(120, BIRLIKTE);
    w.esit('tıkanan yolda takip öne geçti');
    hatasiz(w.Z, ...Object.values(w.T));
    return 'ışıkta kalıp arayı kapatan, öncüler varken bekleyen, moladan sonra kalkan, molası süren, tıkanan yolda duran araç geride kalmış sayılmaz';
  },

  async gerideyer() {
    // araçları 1,3 km arayla giden konvoyda B yolda kalır: arkasındaki C ana araçtan 2,6 km geridedir ama yerini koruyordur (konumu seyrek gelse de)
    let w = await kurAralikli('BC', { A: 65 });
    w.seyrek = 'C';
    await w.git(200);
    await w.git(240, { B: 0 });
    w.esit('aralıklı konvoyda B arızalandı', durduHaberi('B', '[34](,\\d)?', '[2-4](,\\d)?'));
    for (const t of [w.T.A, w.Z]) {
      dogrula(/^Yolda · 2,[67] km geride$/.test(w.satir(t, 'C')), t.ad + ' listesinde C: ' + w.satir(t, 'C'));
      sesliKur(t);
      const soz = (await soyle(w.d, t, 'Kim geride kaldı')).join(' ');
      dogrula(/^000 222, \d kilometre geride\.$/.test(soz), t.ad + ' sesli yanıt: ' + soz);
    }
    w.haber('A');
    w.seyrek = '';
    // C ana araca sokulup yanında gider, sonra yavaşlar: ondan 2 km kopunca söylenir, B arızalanmadan önceki yerine göre değil
    while (geri(w, 'C') > 300) await w.git(10, { C: 29 });
    await w.git(120, { C: 20 });
    w.esit('C öne sokuldu');
    while (geri(w, 'C') < 2700) await w.git(10, { C: 12 });
    w.esit('C yavaşladı', durduHaberi('C', '2(,\\d)?', '2(,\\d)?', 'geride kaldı'));
    hatasiz(w.Z, ...Object.values(w.T));

    // C, B'den sonra yerinde kalmayıp yavaşlar: yerinden 2 km gerileyince söylenir
    w = await kurAralikli('BC', { A: 65 });
    await w.git(200, { B: 0 });
    for (const k of ['A', 'B', 'C', 'Z']) w.haber(k);
    w.d.sunucu.bildirimler.splice(0);
    while (geri(w, 'C') < 4500) await w.git(10, { C: 12 });
    w.esit('C yerinden açılıyor');
    await w.git(80);
    w.esit('C yerinden açıldı', durduHaberi('C', '[45](,\\d)?', '[45](,\\d)?', 'geride kaldı'));
    // eski yerine dönmesi yetmez, konvoya girince yetişmiştir
    while (geri(w, 'C') > 1500) await w.git(10, { C: 29 });
    w.esit('C yaklaşıyor');
    for (const t of [w.T.A, w.Z]) dogrula(/^Geride kaldı · /.test(w.satir(t, 'C')), t.ad + ' listesinde yaklaşan C: ' + w.satir(t, 'C'));
    while (geri(w, 'C') > 300) await w.git(10);
    await w.git(60, { C: 20 });
    w.esit('C yetişti', yetistiHaberi('C'));
    hatasiz(w.Z, ...Object.values(w.T));

    /* C yolda kaldıktan sonra yol açılır, araçlar sırayla 58'den 94 km/sa'e çıkar: arkadaki D ile öndeki B'nin arası 3,4 km olur, konvoyda
       geride kalan yoktur. Sayfası yenilenen telefonlar da, takibi alan B de yanılmaz */
    w = await kurAralikli('BCDE', { A: 65 }, 16);
    await w.git(300, { C: 0 });
    w.esit('C arızalandı', durduHaberi('C', '[3-5](,\\d)?', '[2-5](,\\d)?'));
    for (const k of 'ABCDE') await w.git(65, { [k]: k === 'C' ? 0 : 26 });
    await w.git(120);
    w.esit('yol açıldı, aralıklar büyüdü');
    for (const t of [w.T.A, w.Z]) dogrula(/^Yolda · 5,\d km geride$/.test(w.satir(t, 'D')), t.ad + ' listesinde D: ' + w.satir(t, 'D'));
    w.T.A = await w.d.yenile(w.T.A);
    w.Z = await w.d.yenile(w.Z);
    await w.git(240);
    w.esit('sayfalar yenilendi');
    void w.T.B.e('startStop({ elle: 1 })');
    await w.git(400);
    w.esit('takibi B aldı', {
      B: /^000 333 durdu, 2[5-9] kilometre arkanızda \| şerit: 000 333 durdu, 2[5-9](,\d)? km arkanızda\.$/
    });
    hatasiz(w.Z, ...Object.values(w.T));

    // önündeki araç konvoydaysa arası ondan ölçülür: B öne sokulduktan sonra C eski yerinden 2 km gerilemeden söylenir
    w = await kurAralikli('BC', { A: 65 });
    while (geri(w, 'B') > 800) await w.git(10, { B: 29 });
    await w.git(120, { B: 20 });
    w.esit('B öne sokuldu');
    while (geri(w, 'C') < 4000) await w.git(10, { C: 12 });
    w.esit('C geriledi', durduHaberi('C', '[34](,\\d)?', '[23](,\\d)?', 'geride kaldı'));
    hatasiz(w.Z, ...Object.values(w.T));

    // C yavaşlar, arkasındaki D yerini korur: C konvoyun içinde geriler, D'nin de 2 km gerisine düşünce söylenir; D geride sayılmaz
    w = await kurAralikli('BCD', { A: 65 });
    while (geri(w, 'C') < 3700) await w.git(10, { C: 12 });
    w.esit('C konvoyun içinde geriliyor');
    for (const t of [w.T.A, w.Z])
      dogrula(/^Yolda · (3,[89]|4,0) km geride$/.test(w.satir(t, 'D')), t.ad + ' listesinde D: ' + w.satir(t, 'D'));
    while (geri(w, 'C') < 6600) await w.git(10);
    w.esit('C konvoyun gerisine düştü', durduHaberi('C', '6(,\\d)?', '2(,\\d)?', 'geride kaldı'));
    hatasiz(w.Z, ...Object.values(w.T));

    // C ile hemen arkasındaki D yavaş aracın ardında kalır: grup ayrılmıştır, ikisi tek haberdir
    w = await kurAralikli('BCD', { A: 45, D: 15 });
    await w.git(200, { C: 12, D: 12 });
    const iki = ne => new RegExp('^' + ne.replaceAll('U', '[34](,\\d)?') + '$');
    w.esit('konvoy ikiye ayrıldı', {
      A: iki('2 araç geride kaldı, en gerideki U kilometre arkanızda \\| şerit: 2 araç geride kaldı, en gerideki U km arkanızda\\.'),
      Z: iki('şerit: 2 araç geride kaldı, en gerideki konvoyun U km gerisinde\\.'),
      C: durduHaberi('C', '').C,
      D: durduHaberi('D', '', '[23](,\\d)?').D,
      bildirim: iki('2 araç geride kaldı, en gerideki konvoyun U km gerisinde\\.')
    });
    hatasiz(w.Z, ...Object.values(w.T));
    return 'aralıklı konvoyda önündeki araç yolda kalan yerini korur, geride sayılmaz (yol açılıp hızlanınca, sayfa yenilenince, takip el değiştirince de); kendisi yavaşlarsa söylenir; yavaş aracın ardında kalan grup tek haberdir';
  },
  async gerideyavas() {
    // 1,3 km aralıklı konvoyun ortasında C yavaşlar, D ile E onu geçip yerlerini korur: yalnız C söylenir, konvoyun sonundan 2 km geride kalınca
    let w = await kurAralikli('BCDE', { A: 65 });
    while (geri(w, 'C') < 6400) await w.git(10, { C: 10 });
    w.esit('C konvoyun içinde yavaşladı');
    for (const t of [w.T.A, w.Z])
      for (const [k, km] of [
        ['D', '3,[89]|4,0'],
        ['E', '5,[1-3]']
      ])
        dogrula(new RegExp('^Yolda · (' + km + ') km geride$').test(w.satir(t, k)), t.ad + ' listesinde ' + k + ': ' + w.satir(t, k));
    while (geri(w, 'C') < 8000) await w.git(10);
    w.esit('C konvoyun sonunda kaldı', durduHaberi('C', '[78](,\\d)?', '2(,\\d)?', 'geride kaldı'));
    // E de yavaşlar: önündeki D'ye göre ölçülür, geriye düşen C'ye göre değil
    while (geri(w, 'E') < 7000) await w.git(10, { E: 10 });
    w.esit('E de yavaşladı', durduHaberi('E', '[67](,\\d)?', '[23](,\\d)?', 'geride kaldı'));
    hatasiz(w.Z, ...Object.values(w.T));

    // C'nin ardında D ile E sıkışır (yol tek şerit): önce C, sonra yerlerinden gerileyen öbürleri söylenir
    w = await kurAralikli('BCDE', { A: 65 });
    const sikis = async sn => {
      for (let i = 0; i < sn; i += 10) await w.git(10, { C: 10, D: w.m.C - w.m.D < 150 ? 10 : 20, E: w.m.D - w.m.E < 150 ? 10 : 20 });
    };
    while (geri(w, 'C') < 5400) await sikis(10);
    const ilk = w.haber('A');
    dogrula(
      /^000 333 geride kaldı, [45](,\d)? kilometre arkanızda \| şerit: 000 333 geride kaldı, [45](,\d)? km arkanızda\.$/.test(ilk),
      'C yavaşladı: ' + ilk
    );
    await sikis(240);
    const iki = ne => new RegExp(ne.replaceAll('U', '[5-7](,\\d)?') + '$');
    w.esit('sıkışanlar da geride kaldı', {
      A: iki('^2 araç geride kaldı, en gerideki U kilometre arkanızda \\| şerit: 2 araç geride kaldı, en gerideki U km arkanızda\\.'),
      Z: iki(
        '^şerit: 000 333 geride kaldı, konvoyun [45](,\\d)? km gerisinde\\. \\| 2 araç geride kaldı, en gerideki konvoyun U km gerisinde\\.'
      ),
      ...Object.fromEntries(['C', 'D', 'E'].map(k => [k, durduHaberi(k, '', '[3-5](,\\d)?')[k]])),
      bildirim: iki(
        '^000 333 geride kaldı, konvoyun [45](,\\d)? km gerisinde\\..*2 araç geride kaldı, en gerideki konvoyun U km gerisinde\\.'
      )
    });
    hatasiz(w.Z, ...Object.values(w.T));

    // sıradan, sık konvoyda yüklü C 72 yerine 61 km/sa ile gider, D ile E ardındadır: aralarındaki sıra oynasa da, yavaş yavaş kopsalar da söylenir
    w = await kurAralikli('BCDE', { A: 15 });
    for (let i = 0; i < 1500 && !w.d.sunucu.bildirimler.some(x => /geride/.test(x.metin)); i += 10)
      await w.git(10, { C: 17, D: w.m.C - w.m.D < 90 ? 17 : 20, E: w.m.D - w.m.E < 90 ? 17 : 20 });
    await w.git(200, { C: 17, D: 17, E: 17 });
    const uc = ne => new RegExp('^' + ne.replaceAll('U', '(2,[5-9]|3(,\\d)?)') + '$');
    w.esit('ardındakilerle yavaş yavaş kopan araç', {
      A: uc('3 araç geride kaldı, en gerideki U kilometre arkanızda \\| şerit: 3 araç geride kaldı, en gerideki U km arkanızda\\.'),
      Z: uc('şerit: 3 araç geride kaldı, en gerideki konvoyun U km gerisinde\\.'),
      ...Object.fromEntries(['C', 'D', 'E'].map(k => [k, durduHaberi(k, '', '[23](,\\d)?')[k]])),
      bildirim: uc('3 araç geride kaldı, en gerideki konvoyun U km gerisinde\\.')
    });
    hatasiz(w.Z, ...Object.values(w.T));

    // C'nin telefonu susar, sonra yol açılır (72'den 100 km/sa'e): son konumunda kalan C, arkasındakileri geride göstermez
    w = await kurAralikli('BCDE', { A: 50 });
    w.T.C.o.cevrim = false;
    await w.git(120);
    for (const k of 'ABCDE') await w.git(50, { [k]: 28 });
    await w.git(150);
    w.esit('C susarken yol açıldı');
    hatasiz(w.Z, w.T.A, w.T.B, w.T.D, w.T.E);

    // C arızalıyken arkasındaki D kırmızı ışıkta 50 saniye durur: konvoydan kopmuş değildir; bir daha kalkmazsa söylenir
    w = await kurAralikli('BCD', { A: 65 });
    await w.git(300, { C: 0 });
    w.esit('aralıklı konvoyda C arızalandı', durduHaberi('C', '[45](,\\d)?', '[2-4](,\\d)?'));
    await w.git(50, { D: 0 });
    await w.git(200, { D: 20 });
    w.esit('D ışıkta durdu, yoluna devam etti');
    await w.git(200, { D: 0 });
    w.esit('D de arızalandı', durduHaberi('D', '[6-8](,\\d)?', '[2-7](,\\d)?'));
    hatasiz(w.Z, ...Object.values(w.T));
    return 'konvoyun ortasında yavaşlayan araç onu geçenleri geride göstermez; ardında sıkışanlar, yavaş yavaş kopan grup da söylenir; susan araç arkasındakilerin yerini bozmaz, ışıkta duran kopmuş sayılmaz';
  },
  async gerideikidonus() {
    /* Aralıklı konvoyda C yolda kalmıştır. Konvoy bir kavşağı kaçırınca 3 km geri gidip yeniden ileri döner: araçlar o arada ana aracın
       iki yanına, dibine düşer; dönünce yerleri eskisi gibidir */
    const w = await kurAralikli('BCDE', { A: 65 }),
      doner = w.m.A + 5000;
    w.yol = cizgi([DOGU, yer(DUZ, doner).ll, yer(DUZ, doner - 3000).ll, BATI]);
    await w.git(240, { C: 0 });
    w.esit('C arızalandı', durduHaberi('C', '[45](,\\d)?', '[2-5](,\\d)?'));
    while (w.m.A < doner + 11000) await w.git(10);
    w.esit('konvoy 3 km geri gidip yeniden ileri döndü');
    for (const t of [w.T.A, w.Z])
      dogrula(/^Yolda · (3,[89]|4,0) km geride$/.test(w.satir(t, 'D')), t.ad + ' listesinde D: ' + w.satir(t, 'D'));
    // konvoy molada toplanırken D ile E yolda kalır: önlerindeki araç ana aracın yanına geldi, yerlerini koruyor sayılmazlar
    await w.git(60, { A: 0, D: 0, E: 0 });
    await w.git(200, { B: 0 });
    w.esit('molada toplanan konvoyun gerisinde yolda kalanlar', {
      A: /^2 araç durdu, en gerideki 5 kilometre arkanızda \| şerit: 2 araç durdu, en gerideki 5,\d km arkanızda\.$/,
      Z: /^şerit: (2 araç durdu, en gerideki|000 444 durdu, konvoyun (3,\d|4,0) km gerisinde\. \| 000 510 durdu,) konvoyun 5,\d km gerisinde\.$/,
      ...Object.fromEntries(['D', 'E'].map(k => [k, durduHaberi(k, '', '[3-5](,\\d)?')[k]])),
      bildirim: /^2 araç durdu, en gerideki konvoyun 5,\d km gerisinde\.$/
    });
    hatasiz(w.Z, ...Object.values(w.T));
    return 'ortasından araç eksilen aralıklı konvoy 3 km geri gidip dönünce kimse geride kalmış sayılmaz; konvoy molada toplanırken yolda kalan söylenir';
  },
  async geridegecilen() {
    // konvoyun ikinci aracı arızalanır, arkasındakiler önünden geçer: haber, konvoyun sonu değil başı uzaklaşınca verilir
    const w = await konvoyKur(),
      { T } = w;
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    for (const k of ['A', 'B']) await w.git(40, { [k]: 22 });
    await w.git(70, { C: 22 });
    await w.git(300, { D: 22 });
    await w.git(170, { B: 0 });
    w.esit('ikinci araç arızalandı', durduHaberi('B', '[34](,\\d)?', '[2-4](,\\d)?'));
    // yeni konum almayan duran telefon da oradadır: konvoyun uzunluğu doğru yazar
    w.konumsuz = 'B';
    await w.git(200);
    const uz = T.B.e('konvoyUzunluk().uz') - (w.m.A - w.m.B);
    dogrula(Math.abs(uz) < 300, 'duran telefonda konvoyun uzunluğu ' + Math.round(uz) + ' m yanlış');
    w.konumsuz = '';
    // sonra telefonu kapanır: konumu gelmese de geride kalmıştır
    T.B.o.cevrim = false;
    await w.git(720);
    for (const t of [T.A, w.Z])
      dogrula(/^Geride kaldı · Konum gelmiyor · 2\d,\d km geride$/.test(w.satir(t, 'B')), t.ad + ' listesinde B: ' + w.satir(t, 'B'));
    hatasiz(w.Z, ...Object.values(T));
    return 'önünden konvoy geçen arızalı araç beklenmeden haber verilir; telefonu sonradan kapansa da "Geride kaldı" yazar';
  },

  async gerideayri() {
    const w = await konvoyKur(),
      { T } = w;
    await w.katil('B', 0, { kayma: 45000 }); // saati 45 sn ileri
    // B'de eski sürüm var: satırına konumun alındığı anı yazmaz
    for (const t of [T.A, w.Z])
      t.e("{ const a = aracSaat; aracSaat = (o, st) => { if (o.plaka === '000 222') delete o.kt; return a(o, st); }; }");
    await w.git(600, { A: 22, B: 22 });
    await w.katil('C', w.m.A - 500, { kayma: -45000 }); // saati 45 sn geri
    await w.katil('D', w.m.A - 10000); // ayrı giden grup
    w.sapma = 0;
    await w.git(400, { C: 22, D: 22 });
    dogrula(w.sapma < 200, 'saati şaşan telefonun aracı ' + Math.round(w.sapma) + ' m yanlış yazıyor');
    w.esit('ayrı giden grup');
    T.C.o.cevrim = false;
    await w.git(500);
    w.esit('susan araç');
    await w.git(200);
    w.esit('on dakika susan araç', {
      A: /^şerit: 000 333 – 1\d dakikadır konum gelmiyor\.$/,
      Z: /^şerit: 000 333 – 1\d dakikadır konum gelmiyor\.$/
    });
    T.C.o.cevrim = true;
    T.C.e('window.dispatchEvent(new Event("online"))');
    await w.git(120);
    w.esit('yeniden bağlanan araç');
    // B'nin hesabı çıkışta kalan ikinci telefonda da açıktır: satırını bir o yazar, bir yoldaki telefon
    for (const t of [T.A, w.Z])
      t.e(
        "{ const a = aracSaat; let n = 0; aracSaat = (o, st) => { if (o.plaka === '000 222' && n++ % 2) Object.assign(o, { ll: " +
          JSON.stringify(DOGU) +
          ', sp: 0, dur0: o.t - 300000 }); return a(o, st); }; }'
      );
    await w.git(600);
    w.esit('iki yerden yazılan satır');
    hatasiz(w.Z, ...Object.values(T));
    return 'baştan ayrı giden, susan, yeniden bağlanan, saati şaşan ve iki yerden yazılan telefonun aracı için geride kaldı denmez';
  },

  async gerideuyku() {
    let w = await konvoyKur();
    const { T } = w;
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(300, { A: 22, B: 22, C: 22 });
    await w.git(60, { A: 0, B: 0, C: 0 });
    await T.A.e('yolMolaBaslat()');
    T.C.o.cevrim = false;
    await w.git(1200);
    T.A.e('molaBitir(yolMola(), Date.now(), 1)');
    await w.git(600, { A: 22, B: 22 });
    w.esit('molada ve kalkınca uyuyan telefon');
    // daha haber verilmez ama sorulunca söylenir: son yeri konvoyun gerisindedir
    sesliKur(w.Z);
    const soz = (await soyle(w.d, w.Z, 'Kim geride kaldı')).join(' ');
    dogrula(/^000 333, 1\d kilometre geride\.$/.test(soz), 'sesli yanıt: ' + soz);
    await w.git(240);
    w.esit('konvoy ayrılalı on dakika oldu', {
      A: /^şerit: 000 333 – konvoy kalktığından beri konum gelmiyor\.$/,
      Z: /^şerit: 000 333 – konvoy kalktığından beri konum gelmiyor\.$/
    });
    hatasiz(w.Z, T.A, T.B);

    // çıkışta susup kalan (mola kaydı yoktur): on dakika ses gelmeyince yazar, konvoy uzaklaştıkça yinelenmez
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(60);
    w.T.C.o.cevrim = false;
    await w.git(480);
    w.esit('çıkışta susan telefon, sekiz dakika');
    await w.git(240, { A: 22, B: 22 });
    const sus = /^şerit: 000 333 – 10 dakikadır konum gelmiyor\.$/;
    w.esit('çıkışta susan telefon, on iki dakika', { A: sus, Z: sus });
    await w.git(1200);
    w.esit('konvoy uzaklaştı, araç susmayı sürdürüyor');
    hatasiz(w.Z, w.T.A, w.T.B);
    return 'molada telefonu uyuyan araç susmuş sayılmaz, konvoy ayrılalı on dakika olduysa haber verilir; çıkışta susan bir kez söylenir';
  },

  async geridevaris() {
    const w = await konvoyKur(KISA),
      { T } = w,
      K = ['A', 'B', 'C', 'D', 'E'];
    for (const k of K.slice(1)) await w.katil(k, 0);
    for (const k of K) await w.git(40, { [k]: 22 }); // aralar 0,9 km
    await w.git(200);
    await w.git(180, { E: 0 });
    w.esit('E durdu', durduHaberi('E', '[4-6](,\\d)?', '[23](,\\d)?'));
    while (w.m.A < KISA.yol.top) await w.git(20);
    // ana araç vardı; D bitişe 2,5 km kala arızalandı, E daha yolda
    await w.git(240, { D: 0, E: 22 });
    const uz = '2,\\d';
    w.esit('ana araç vardıktan sonra', {
      A: new RegExp(`^şerit: ${PLAKA.D} durdu, konvoyun ${uz} km gerisinde\\.$`),
      Z: new RegExp(`^şerit: ${PLAKA.D} durdu, konvoyun ${uz} km gerisinde\\.$`)
    });
    for (const t of [T.A, w.Z])
      dogrula(/^Geride kaldı · \d dakikadır duruyor · 2,\d km geride$/.test(w.satir(t, 'D')), t.ad + ' listesinde D: ' + w.satir(t, 'D'));
    // varışta park etmiş aracın kartında konvoyun uzaklığı yazmaz
    for (const k of ['B', 'C'])
      dogrula(T[k].e('aracYazi(true)') === PLAKA[k] + ' · konum gidiyor', k + ' kartı: ' + T[k].e('aracYazi(true)'));
    await w.git(240, { D: 22 });
    w.esit('D vardı', { A: /^\(000 444 (yetişti|vardı)\)$/, Z: /^\(000 444 (yetişti|vardı)\)$/ });
    while (w.m.E < KISA.yol.top) await w.git(20);
    await w.git(60);
    w.esit('E vardı', { A: /^\(000 510 (yetişti|vardı)\)$/, Z: /^\(000 510 (yetişti|vardı)\)$/ });
    // görevi biten araç başka yere gider: geride kalmış değildir
    w.yolu.B = cizgi([KISA_SON, DOGU]);
    w.m.B = 0;
    await w.git(300, { B: 22 });
    await w.git(200, { B: 0 });
    w.esit('varan araç ayrıldı');
    hatasiz(w.Z, ...Object.values(T));
    return 'konvoyun başı vardıktan sonra yolda kalan araç haber verilir, varınca söylenir; varan aracın sonraki yolu sayılmaz';
  },

  async geridedonus() {
    // varıştan beş dakika sonra dönüşe geçilir: varışın kaydı dönüşte geçerli değildir
    let w = await konvoyKur(KISA);
    const birlikte = async (sn, hiz) => w.git(sn, { A: hiz, B: hiz, C: hiz });
    for (const k of ['B', 'C']) await w.katil(k, 0);
    while (w.m.A < KISA.yol.top) await birlikte(60, 22);
    await w.git(240);
    w.esit('gidiş');
    w.T.A.e("yonSec('D')");
    await w.d.ilerlet(5000);
    await yolaCik(w.d, w.T.A);
    w.yol = cizgi([KISA_SON, DOGU]);
    w.m = { A: 0, B: 0, C: 0 };
    await birlikte(60, 0);
    await birlikte(240, 22);
    w.esit('dönüşte birlikte');
    await w.git(180, { C: 0 });
    w.esit('dönüşte duran', durduHaberi('C', '[23](,\\d)?', '[23](,\\d)?'));
    hatasiz(w.Z, ...Object.values(w.T));

    // aynı planla ertesi gün: dün yolda kalan araç bugün konvoyladır
    w = await konvoyKur({ ...KISA, n: { ...KISA.n, iid: Date.UTC(2026, 11, 22, 5, 0, 0) } });
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await birlikte(240, 22);
    await w.git(180, { C: 0 });
    w.esit('ilk gün', durduHaberi('C', '[23](,\\d)?', '[23](,\\d)?'));
    while (w.m.A < KISA.yol.top) await w.git(60, {}, 10);
    await w.git(120);
    for (const k of ['B', 'C']) w.T[k].e('AR.w != null ? aracAyril(true) : 0');
    await w.d.ilerlet(60000);
    w.uyut('ABCZ');
    w.d.saat.t += 20 * 3600e3;
    w.uyandir('ABCZ');
    w.m = { A: 0, B: 0, C: 0 };
    await birlikte(60, 0);
    await yolaCik(w.d, w.T.A);
    for (const k of ['B', 'C']) await w.T[k].e('aracBasla()');
    await birlikte(60, 0);
    await birlikte(240, 22);
    w.esit('ertesi gün birlikte');
    for (const t of [w.T.A, w.Z]) dogrula(w.satir(t, 'C') === 'Yolda · yanında', t.ad + ' listesinde C: ' + w.satir(t, 'C'));
    await w.git(180, { C: 0 });
    w.esit('ertesi gün duran', durduHaberi('C', '[23](,\\d)?', '[23](,\\d)?'));
    hatasiz(w.Z, ...Object.values(w.T));

    // aynı yoldan dönen güzergah: yolda kalan aracın yanından dönüşte geçilir, güzergahta ileride görünür; yetişmiş değildir
    w = await konvoyKur({
      yol: cizgi([DOGU, KISA_SON, [ESKI_ENLEM, 34.49]]),
      noktalar: [UCLAR[0], ['YKN-1', 'YKN-1', 'Dereköy', '', ...KISA_SON, 0], ['YBN', 'YÇN', 'Tepeören', '', ESKI_ENLEM, 34.49, 0]],
      n: {
        ...secilmisNot(),
        gy: { S: JSON.stringify([DOGU, [ESKI_ENLEM, 34.35, 270], KISA_SON, [ESKI_ENLEM, 34.35, 90], [ESKI_ENLEM, 34.49]]) }
      }
    });
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await birlikte(500, 22);
    await w.git(180, { C: 0 });
    w.esit('gidişte duran', durduHaberi('C', '[23](,\\d)?', '[23](,\\d)?'));
    while (w.m.A < 2 * KISA.yol.top - w.m.C - 300) await w.git(30, {}, 10);
    w.esit('dönüp yanına gelince');
    hatasiz(w.Z, ...Object.values(w.T));
    return 'dönüşte ve ertesi gün baştan başlar; aynı yoldan dönen güzergahta yanından geçilen araca yetişti denmez';
  },

  async geridemola() {
    // yol çalışmasında duran altı araç sırayla kalkar: sondaki konvoyun başından iki dakika sonra
    let w = await konvoyKur();
    const K = ['A', 'B', 'C', 'D', 'E', 'F'],
      hepsi = hiz => Object.fromEntries(K.map(k => [k, hiz]));
    for (const k of K.slice(1)) await w.katil(k, 0);
    for (const k of K) await w.git(5, { [k]: 22 });
    await w.git(240);
    await w.git(240, hepsi(0));
    for (const k of K) await w.git(25, { [k]: 22 });
    await w.git(240);
    w.esit('sırayla kalkan konvoy');
    hatasiz(w.Z, ...Object.values(w.T));

    // mola yerinde yürüten telefonunu hemen kilitler: arkadan gelip yanında duranlar geride görünmez
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    for (const k of ['A', 'B', 'C']) await w.git(40, { [k]: 22 });
    await w.git(300);
    w.dur = w.m.A + 100;
    await w.git(10);
    w.uyut('A');
    await w.git(180);
    for (const k of ['B', 'C']) {
      dogrula(/^(Duruyor|Mola)( · \d dk)? · yanında$/.test(w.satir(w.Z, k)), 'molada komutanın listesinde ' + k + ': ' + w.satir(w.Z, k));
      dogrula(!/Konvoy/.test(w.T[k].e('aracYazi(true)')), 'molada ' + k + ' kartı: ' + w.T[k].e('aracYazi(true)'));
    }
    // araçların telefonları da kilitlenir: molada susmuş sayılmazlar
    w.uyandir('A');
    await w.T.A.e('yolMolaBaslat()');
    w.uyut('BC');
    await w.git(1500, {}, 15);
    w.esit('molada kilitlenen telefonlar');

    // kalkınca B gider, C'nin telefonundan ses yoktur
    w.dur = 0;
    w.uyandir('B');
    w.T.A.e('molaBitir(yolMola(), Date.now(), 1)');
    await w.git(500, { A: 22, B: 22, C: 0 });
    w.esit('kalkalı sekiz dakika');
    await w.git(240);
    const sus = /^şerit: 000 333 – konvoy kalktığından beri konum gelmiyor\.$/;
    w.esit('kalkalı on iki dakika', { A: sus, Z: sus });
    hatasiz(w.Z, w.T.A, w.T.B);

    // C mola yerine varmadan arızalandı; telefonu o sırada kilitli komutan molanın yerini söylemez
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(240, { A: 22, B: 22, C: 22 });
    w.uyut('Z');
    await w.git(270, { C: 0 });
    await w.git(60, { A: 0, B: 0 });
    await w.T.A.e('yolMolaBaslat()');
    await w.git(900, {}, 10);
    w.T.A.e('molaBitir(yolMola(), Date.now(), 1)');
    await w.git(120, { A: 22, B: 22 });
    w.uyandir('Z');
    await w.git(90);
    const h = w.haber('Z');
    dogrula(/^şerit: 000 333 durdu, konvoyun (8,\d|9,\d|1\d) km gerisinde\.$/.test(h), 'moladan önce arızalanan araç (komutan): ' + h);
    hatasiz(w.Z, ...Object.values(w.T));
    return 'sırayla kalkan konvoyda kimse geride sayılmaz; kilitli telefon susmuş değildir, konvoy kalkınca ses vermeyen yazılır; molanın yeri karışmaz';
  },

  async gerideariza() {
    // ikinci grup altı dakika sonra kalkar, konvoyun 8 km gerisinden gelir; sonra içlerinden biri arızalanır
    let w = await konvoyKur();
    for (const k of ['B', 'C', 'D', 'E', 'F']) await w.katil(k, 0);
    await w.git(360, { A: 22, B: 22, C: 22 });
    const uc = u => new RegExp(`^3 araç çıkışta kaldı, en gerideki (2|2,5|3) kilometre arkanızda \\| şerit: 3 araç çıkışta kaldı, ${u}`);
    w.esit('ikinci grup daha kalkmadı', {
      A: uc('en gerideki (2,\\d|3,0) km arkanızda\\.$'),
      Z: /^şerit: 3 araç çıkışta kaldı, en gerideki konvoyun (2,\d|3,0) km gerisinde\.$/,
      D: /^Konvoydan .* geride kaldınız \| /,
      E: /^Konvoydan .* geride kaldınız \| /,
      F: /^Konvoydan .* geride kaldınız \| /,
      bildirim: /^3 araç çıkışta kaldı, en gerideki konvoyun (2,\d|3,0) km gerisinde\.$/
    });
    await w.git(600, { D: 22, E: 22, F: 22 });
    w.esit('ikinci grup yolda');
    await w.git(420, { F: 0 });
    const f = durduHaberi('F', '1\\d(,\\d)?');
    w.esit('arkadan gelen grupta arıza', { A: f.A, Z: f.Z, bildirim: f.bildirim });
    hatasiz(w.Z, ...Object.values(w.T));

    // C hep 0,8 km geriden gelir: geri kalıp yerine dönünce yetişmiştir, sonra arızalanırsa yine söylenir
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(40, { A: 20, B: 20 });
    await w.git(200, { C: 20 });
    await w.git(200, { C: 12 });
    w.esit('C yavaşladı', durduHaberi('C', '2(,\\d)?', '2(,\\d)?', 'geride kaldı'));
    while (w.m.A - w.m.C > 820) await w.git(10, { C: 27 });
    await w.git(300, { C: 20 });
    w.esit('C yerine döndü', yetistiHaberi('C'));
    await w.git(240, { C: 0 });
    w.esit('C arızalandı', durduHaberi('C', '[2-4](,\\d)?', '[2-4](,\\d)?'));
    hatasiz(w.Z, ...Object.values(w.T));

    // yürütenin aracı arızalanır, konvoy sürer; bağımsız görevdeki C çıkışta durur; B'de iki telefon vardır, tek araçtır
    const once = PLAKA.D;
    PLAKA.D = PLAKA.B;
    w = await konvoyKur();
    for (const k of ['B', 'C', 'D', 'E']) await w.katil(k, 0);
    w.T.C.e("store.set('it_arac', { ...store.get('it_arac'), tur: 'bagimsiz', varis: 'Karataş' })");
    await w.git(60);
    await w.git(300, { A: 22, B: 22, D: 22, E: 22 });
    w.esit('bağımsız görevdeki araç');
    dogrula(w.T.A.e('aracSay([kdAna()].concat(AR.L))') === 4, 'araç sayısı: ' + w.T.A.e('aracSay([kdAna()].concat(AR.L))'));
    await w.git(180, { A: 0 });
    w.esit('yürütenin aracı durdu', {
      A: /^Konvoydan (2|2,5|3|3,5) kilometre geride kaldınız \| şerit: Konvoydan [23],\d km geride kaldınız\.$/,
      Z: /^şerit: 06 ABC 123 durdu, konvoyun [23],\d km gerisinde\.$/,
      bildirim: /^06 ABC 123 durdu, konvoyun [23],\d km gerisinde\.$/
    });
    dogrula(/^06 ABC 123 [34],\d km geride$/.test(w.T.E.e('aracYazi(true)')), 'öndeki aracın kartı: ' + w.T.E.e('aracYazi(true)'));
    dogrula(w.Z.e('kdAnaSatir(kdAna()).d[1]') === 'Geride kaldı', 'listede yürüten: ' + w.Z.e('kdAnaSatir(kdAna()).d[1]'));
    while (w.m.A < w.m.B - 300) await w.git(10, { A: 34, B: 10, D: 10, E: 10 });
    await w.git(60, { A: 10 });
    w.esit('yürüten yetişti', {
      A: /^Konvoya yetiştiniz \| \(Konvoya yetiştiniz\)$/,
      Z: /^\(06 ABC 123 yetişti\)$/,
      bildirim: /^06 ABC 123 yetişti\.$/
    });
    await w.git(240, { A: 22, E: 22, B: 0, D: 0 });
    const b = durduHaberi('B', '[2-4](,\\d)?', '[2-4](,\\d)?');
    w.esit('iki telefonlu araç durdu', { ...b, D: b.B });
    PLAKA.D = once;
    hatasiz(w.Z, ...Object.values(w.T));
    return 'sonradan arızalanan yeniden haber verilir; ayrı kalkan grup tek haberdir; yürütenin aracı da sayılır; bağımsız araç sayılmaz, iki telefon tek araçtır';
  },

  async geridekomutan() {
    let w = await konvoyKur();
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    await w.git(240, { A: 22, B: 22, C: 22, D: 22 });
    // komutanın telefonu kilitliyken C susar, D arızalanır: açınca ikisi de sırayla okunur
    w.uyut('Z');
    w.T.C.o.cevrim = false;
    await w.git(840, { D: 0 }, 10);
    w.uyandir('Z');
    await w.git(180);
    const h = w.haber('Z');
    dogrula(
      /^şerit: (000 333 – 1\d dakikadır konum gelmiyor\. \| 000 444 durdu, konvoyun 1\d km gerisinde\.|000 444 durdu, konvoyun 1\d km gerisinde\. \| 000 333 – 1\d dakikadır konum gelmiyor\.)$/.test(
        h
      ),
      'telefonunu açan komutan: ' + h
    );
    const sayi = t =>
      (t.e('kdCiz()'), t.e('$("kdOzet").innerHTML'))
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    for (const t of [w.T.A, w.Z]) dogrula(/^4 Araç 2 Yolda 0 Mola 2 Sorunlu/.test(sayi(t)), t.ad + ' özeti: ' + sayi(t));
    sesliKur(w.Z);
    const y = (await soyle(w.d, w.Z, 'konvoy durumu', 5)).join(' | ');
    dogrula(/^Konvoyda 4 araç var\. 1 araçtan on dakikadır konum gelmiyor\./.test(y), 'sesli özet: ' + y);
    hatasiz(w.Z, w.T.A, w.T.B, w.T.D);

    // izlemeye geç başlayan komutan: haber geçmiştir, liste ve öneri yolda kalanı gösterir
    w = await konvoyKur({ komutan: 0 });
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    await w.git(240, { A: 22, B: 22, C: 22 });
    await w.git(40);
    await w.git(200, { D: 22 }); // D 6 km geriden gelir
    await w.git(600, { C: 0 });
    w.Z = w.d.ac('komutan', { profil: KISILER.bolukKomutani });
    await w.git(240);
    dogrula(
      /^Geride kaldı · 1\d dakikadır duruyor · 1\d,\d km geride$/.test(w.satir(w.Z, 'C')),
      'sonradan izleyenin listesinde C: ' + w.satir(w.Z, 'C')
    );
    const O = j(w.Z, 'onerHesap().map(x => x.ad + " / " + x.alt)').filter(x => /geride/.test(x));
    dogrula(
      /^000 333 \/ 1\d km geride · duruyor · haritada göster\|000 444 \/ 6,\d km geride · haritada göster$/.test(O.join('|')),
      'sonradan izleyenin önerisi: ' + O
    );
    hatasiz(w.Z, ...Object.values(w.T));
    return 'telefonu kilitliyken olanları açınca sırayla okur; sonradan izleyen de yolda kalanı görür; sayılar araç başınadır';
  },

  async geridetopluca() {
    cevreYoluEkle();
    // bütün konvoy planlanandan başka yola girer: yürütenin çizgisi hemen, öbürlerininki 15–40 sn sonra uyarlanır; kimse geride kalmaz
    const CEVRE = cizgi([DOGU, [ESKI_ENLEM, 34.42], [CEVRE_ENLEM, 34.42], [CEVRE_ENLEM, 34.22], [ESKI_ENLEM, 34.22], BATI]);
    for (const [ad, yol, son] of [
      ['çevre yolu', CEVRE, 30000],
      ['otoyol', OTODAN, 46000]
    ]) {
      const w = await konvoyKur();
      for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
      w.yol = yol;
      await w.git(10, { A: 24 });
      await w.git(25, { B: 24 });
      await w.git(25, { C: 24 });
      while (w.m.A < son) await w.git(60, { D: 24 });
      w.esit(ad);
      hatasiz(w.Z, ...Object.values(w.T));
    }
    // tek araç yan yola girip orada kalır: konvoydan kopmuştur
    const w = await konvoyKur();
    await w.katil('B', 0);
    await w.git(300, { A: 22, B: 22 });
    w.yolu.B = cizgi([yer(DUZ, w.m.B).ll, [ESKI_ENLEM + 0.01, yer(DUZ, w.m.B + 1000).ll[1]], [ESKI_ENLEM + 0.01, 33.6]]);
    w.m.B = 0;
    await w.git(600, { B: 14 });
    w.esit('yan yola giren', durduHaberi('B', '[2-5](,\\d)?', '[2-5](,\\d)?', 'geride kaldı'));
    hatasiz(w.Z, ...Object.values(w.T));
    return 'konvoy topluca başka yola girince geride kaldı denmez; yan yolda tek başına giden araç üç dakika sonra ölçülür';
  },

  async geridecekim() {
    // C 2,6 km geriden aynı hızla gelir; ana araç iki dakika tünelde kalınca yetişmiş olmaz
    let w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(200, { A: 25, B: 25, C: 25 });
    await w.git(260, { C: 15 });
    await w.git(120, { C: 25 });
    w.esit('C geride kaldı', durduHaberi('C', '2(,\\d)?', '2(,\\d)?', 'geride kaldı'));
    w.konumsuz = 'A';
    await w.git(110);
    w.konumsuz = '';
    await w.git(120);
    w.esit('ana araç tünelden geçti');
    // dört dakikalık tünelde yedek kaynak (380) C'nin yerini ana aracınki gibi gösterir: C yine yetişmiş sayılmaz
    w.konumsuz = 'A';
    await w.git(240);
    w.konumsuz = '';
    await w.git(120);
    w.esit('ana araç uzun tünelden geçti');
    // ana aracın çekimi giderken kesilir: arkadakiler komutanın listesinde öne geçmiş görünmez
    w.T.A.o.cevrim = false;
    for (let i = 10; i <= 240; i += 10) {
      await w.git(10);
      const [b, c] = ['B', 'C'].map(k => w.Z.e(`AR.L.find(o => o.plaka === '${PLAKA[k]}')._rel`));
      dogrula(
        /^(yanında|0,[1-5] km (geride|ileride))$/.test(b) && /^(2,[1-9]|3,[0-2]) km geride$/.test(c),
        'yürüten ' + i + ' sn çekimsiz: B ' + b + ', C ' + c
      );
    }
    w.T.A.o.cevrim = true;
    w.T.A.e('window.dispatchEvent(new Event("online"))');
    await w.git(60);
    w.esit('yürütenin çekimi geldi');
    // C'nin konumu seyrek gelirken arası açılır: hızı 0 yazılsa da gidiyordur
    await w.git(240, { A: 12, B: 12, C: 27 });
    w.esit('C yetişti', yetistiHaberi('C'));
    w.seyrek = 'C';
    await w.git(900, { A: 22, B: 22, C: 14 });
    w.seyrek = '';
    const s = durduHaberi('C', '[3-7](,\\d)?', '[3-7](,\\d)?', 'geride kaldı');
    w.esit('konumu seyrek gelen araç geride kaldı', s);
    hatasiz(w.Z, ...Object.values(w.T));

    // yürütenin telefonu 12 dakika konum alamaz: bant konvoyu öbür araçlardan gösterir (380), ana araçtan konum gelmediği yine yazar
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(300, { A: 22, B: 22, C: 22 });
    w.konumsuz = 'A';
    await w.git(760);
    w.esit('konum alamayan yürüten', { Z: /^şerit: 06 ABC 123 – 1\d dakikadır konum gelmiyor\.$/ });
    hatasiz(w.Z, ...Object.values(w.T));

    // uzun duruştan sonra yürütenin telefonu çekmez, takibi yanındaki B alır: konvoy topludur; okuması kesilen telefon kimseye susmuş demez
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(240, { A: 22, B: 22, C: 22 });
    await w.git(900, { A: 0, B: 0, C: 0 }, 10);
    w.T.A.o.cevrim = false;
    await w.git(840, { A: 22, B: 22, C: 22 }, 10);
    const alan = ['B', 'C'].find(k => w.T[k].e('watchId != null')),
      sessiz = /^şerit: 06 ABC 123 – 10 dakikadır konum gelmiyor\.$/;
    dogrula(alan, 'takibi öbür araçlardan biri devralmalı');
    w.esit('yürüten çekimsiz sürdü', { [alan]: sessiz, Z: sessiz });
    hatasiz(w.Z, ...Object.values(w.T));
    return 'ana araç tüneldeyken yetişti denmez, çekimi kesilince uzaklıklar doğru kalır; konumu seyrek gelen de ölçülür; takip el değiştirince toplu konvoyda haber çıkmaz';
  },

  async geridedevir() {
    const w = await konvoyKur(),
      { T } = w,
      izin = /izniniz yok/;
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(300, { A: 22, B: 22, C: 22 });
    await w.git(200, { A: 0 });
    w.esit('ana araç durdu', {
      A: /^Konvoydan (2|2,5|3) kilometre geride kaldınız \| şerit: Konvoydan [23],\d km geride kaldınız\.$/,
      Z: /^şerit: 06 ABC 123 durdu, konvoyun [23],\d km gerisinde\.$/,
      bildirim: /^06 ABC 123 durdu, konvoyun [23],\d km gerisinde\.$/
    });
    void T.B.e('startStop({ elle: 1 })');
    await w.git(420);
    w.esit('takip öbür araca geçti');
    dogrula(T.B.e('watchId != null') && T.A.e('watchId == null && AR.w != null'), 'B yürütmeli, A konvoyun aracı olmalı');
    const satir = t => j(t, "(x => [x.d[1], x.not, x.o._rel])(kdSatir(AR.L.find(o => o.plaka === '06 ABC 123')))").join(' · ');
    for (const t of [T.B, w.Z])
      dogrula(/^Geride kaldı · (9|1\d) dakikadır duruyor · 1\d,\d km geride$/.test(satir(t)), t.ad + ': ' + satir(t));
    dogrula(/^Konvoy 1\d km ileride$/.test(T.A.e('aracYazi(true)')), 'yolda kalan araçta: ' + T.A.e('aracYazi(true)'));
    // intikalin yürüteniydi: onarılıp yola çıkınca "hareket izniniz yok" denmez
    T.A.e('CFG.n.hz = 0'); // izinli intikalde de
    dogrula(T.A.e('izinGerekmez()') && !T.C.e('CFG.n.hz = 0, izinGerekmez()'), 'izin yalnız önceki yürütenden istenmemeli');
    T.C.e('CFG.n.hz = 1');
    while (w.m.A < w.m.B - 300) await w.git(10, { A: 34, B: 8, C: 8 });
    dogrula(!j(T.A, 'window.__soz || []').some(x => izin.test(x)), 'önceki yürütene: ' + j(T.A, 'window.__soz || []').join(' | '));
    await w.git(60, { A: 8 });
    w.esit('ana araç yetişti', {
      A: /^Konvoya yetiştiniz \| \(Konvoya yetiştiniz\)$/,
      B: /^06 ABC 123 yetişti \| \(06 ABC 123 yetişti\)$/,
      Z: /^\(06 ABC 123 yetişti\)$/,
      bildirim: /^06 ABC 123 yetişti\.$/
    });
    // konvoydan ayrılınca telefon yine kendi ekranına döner
    dogrula(T.A.e('aracRol()'), 'A araç rolünde olmalı');
    await T.A.e('aracAyril()');
    dogrula(!T.A.e('aracRol()') && T.A.e('AR.w == null'), 'ayrılınca rol kalkmalı');
    hatasiz(w.Z, ...Object.values(T));

    // yolda kaldığı çoktan bildirilmiş araç takibi alana bir kez söylenir, herkese ikinci kez bildirilmez (v272)
    const y = await konvoyKur();
    for (const k of ['B', 'C']) await y.katil(k, 0);
    await y.git(300, { A: 22, B: 22, C: 22 });
    await y.git(240, { C: 0 });
    y.esit('C arızalandı', durduHaberi('C', '[2-4](,\\d)?', '[2-4](,\\d)?'));
    await y.git(300);
    void y.T.B.e('startStop({ elle: 1 })');
    await y.git(300);
    y.esit('takip el değiştirince', { B: durduHaberi('C', '1\\d(,\\d)?').A });
    hatasiz(y.Z, ...Object.values(y.T));

    // yürütenin telefonu susmuşken arızalanan aracı kimse bildirmemiştir: takip kendiliğinden B'ye geçince herkese bir kez bildirilir
    const s = await konvoyKur();
    for (const k of ['B', 'C']) await s.katil(k, 0);
    await s.git(300, { A: 22, B: 22, C: 22 });
    s.uyut('A');
    await s.git(60);
    await s.git(900, { C: 0 });
    dogrula(s.T.B.e('watchId != null'), 'susan A yerine takibi B almalı');
    const sus = s.d.sunucu.bildirimler.map(b => b.metin).filter(x => /durdu/.test(x));
    dogrula(
      sus.length === 1 && /^000 333 durdu, konvoyun \d+(,\d)? km gerisinde\.$/.test(sus[0]),
      'susan yürütenden sonra: ' + JSON.stringify(sus)
    );
    return 'arızalanan ana aracın takibini öbür araç alınca yetişti denmez; yolda kalan araç görünmeyi sürdürür, yetişince haber verilir; çoktan bildirilmiş arıza herkese ikinci kez gitmez';
  },

  async gerideplaka() {
    const { B, C, D } = PLAKA,
      arac = K => ({ n: { ...secilmisNot(), arac: K.map(plaka => ({ plaka, tip: 'Transit', kom: '' })) } }),
      durdu = (p, uz = '[23],\\d') => ({
        Z: new RegExp(`^şerit: ${p} durdu, konvoyun ${uz} km gerisinde\\.$`),
        bildirim: new RegExp(`^${p} durdu, konvoyun ${uz} km gerisinde\\.$`)
      }),
      satirlar = t => j(t, "kdSatirlar().map(r => [r.o.plaka || r.o.ad, r.d[1], r.not, r.o._rel].filter(Boolean).join(' · '))"),
      BIRLIKTE = { A: 22, B: 22, C: 22, D: 22 };

    // takibi elle alan B arızalanır: haberde notun ilk aracı değil B yazar, listede B bir kez görünür
    let w = await konvoyKur(arac(['06 ABC 123', B, C, D, '000 777']));
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    await w.git(200, BIRLIKTE);
    void w.T.B.e('startStop({ elle: 1 })');
    await w.git(120);
    w.esit("takip B'ye geçti");
    await w.git(200, { B: 0 });
    w.esit('takibi alan araç arızalandı', { ...durdu(B), B: KENDI });
    const L_ = satirlar(w.Z).filter(x => x.startsWith(B));
    dogrula(L_.length === 1 && /^000 222 · Geride kaldı · \d dakikadır duruyor/.test(L_[0]), 'listede takibi alan araç: ' + L_.join(' | '));
    void w.T.D.e('startStop({ elle: 1 })');
    await w.git(300);
    w.esit("takip D'ye geçti");
    dogrula(/^Geride kaldı · \d+ dakikadır duruyor · 1\d,\d km geride$/.test(w.satir(w.Z, 'B')), 'listede B: ' + w.satir(w.Z, 'B'));
    hatasiz(w.Z, ...Object.values(w.T));

    // iki araçlık konvoy; ana araçta ikinci telefon da vardır: yanında duran başka araç sayılmaz, arızası söylenir
    PLAKA.C = '06 ABC 123';
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(200, BIRLIKTE);
    await w.git(200, { A: 0, C: 0 });
    w.esit('iki telefonlu ana araç arızalandı', { ...durdu('06 ABC 123'), A: KENDI });
    hatasiz(w.Z, ...Object.values(w.T));
    PLAKA.C = C;

    // D aynı plakayla katılmıştır: çıkışta unutulmuşsa haber olmaz; yolda duruyorsa bir kez haber olur
    PLAKA.D = B;
    w = await konvoyKur();
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    await w.git(600, { ...BIRLIKTE, D: 0 });
    w.esit('ikinci telefon çıkışta unutuldu', { D: KENDI });
    w = await konvoyKur();
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    await w.git(200, BIRLIKTE);
    await w.git(900, { D: 0 });
    w.esit('aynı plakalı iki araçtan biri durdu', durduHaberi('D', '[23](,\\d)?', '[23](,\\d)?'));
    dogrula(w.T.B.e('aracYazi(true)') === B + ' · konum gidiyor', 'B kartı: ' + w.T.B.e('aracYazi(true)'));
    hatasiz(w.Z, ...Object.values(w.T));
    // iki telefon aynı araçtadır, birinin konumu yarım dakika 1,6 km şaşar: araç ikiye bölünmez, arızası tek araç olarak haber olur
    w = await konvoyKur();
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    await w.git(400, BIRLIKTE);
    w.m.D -= 1600;
    await w.git(30); // iki okumada da yanlış yerdedir
    w.m.D = w.m.B;
    await w.git(200);
    w.esit('bir telefonun konumu şaştı');
    await w.git(200, { B: 0, D: 0 });
    w.esit('iki telefonlu araç arızalandı', { ...durduHaberi('B', '[23](,\\d)?', '[23](,\\d)?'), D: KENDI });
    hatasiz(w.Z, ...Object.values(w.T));
    PLAKA.D = D;

    // yürütenin aracı seçilmemiş, notun ilk aracında ise B var: haber B'nin plakasıyla çıkmaz; takibi C alınca yolda kalan plakasız katılır
    PLAKA.B = '06 ABC 123';
    w = await konvoyKur(arac(['06 ABC 123', B, C, D]));
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(300, BIRLIKTE);
    await w.git(200, { A: 0 });
    w.esit('aracı bilinmeyen yürüten durdu', { ...durdu('Ana araç'), A: KENDI });
    void w.T.C.e('startStop({ elle: 1 })');
    await w.git(420);
    w.esit("takip C'ye geçti");
    dogrula(
      satirlar(w.Z).some(x => /Geride kaldı · \d+ dakikadır duruyor · 1\d,\d km geride$/.test(x) && !/^06 ABC/.test(x)),
      'listede yolda kalan: ' + satirlar(w.Z).join(' | ')
    );
    hatasiz(w.Z, ...Object.values(w.T));
    // o araç çıkışta kalırsa o da haber olur
    w = await konvoyKur(arac(['06 ABC 123', B, C, D]));
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(240, { A: 22, B: 0, C: 22 });
    w.esit('notun ilk aracı çıkışta kaldı', durduHaberi('B', '[23](,\\d)?', '[23](,\\d)?', 'çıkışta kaldı'));
    hatasiz(w.Z, ...Object.values(w.T));
    PLAKA.B = B;

    // A molada takibi bitirir, B izleyenler bunu okumadan başlatır: A'nın aracı yolda kalmış sayılmaz
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(400, { A: 22, B: 22, C: 22 });
    await w.git(600, { A: 0, B: 0, C: 0 });
    while (!(w.T.B.e('Date.now() - CS.satirT') < 3000)) await w.git(2, {}, 1); // B az önce okudu: "Durdur"u daha duymaz
    void w.T.A.e('startStop({ elle: 1 })');
    await w.git(5);
    void w.T.B.e('startStop({ elle: 1 })');
    await w.git(20);
    dogrula(w.T.A.e('watchId == null') && w.T.B.e('watchId != null'), 'takip B telefonunda olmalı');
    await w.git(780, { A: 22, B: 22, C: 22 });
    w.esit('takip elden bırakıldı');
    dogrula(!satirlar(w.Z).some(x => /^06 ABC/.test(x)), 'listede takibi bırakan: ' + satirlar(w.Z).join(' | '));
    hatasiz(w.Z, ...Object.values(w.T));

    // takip karargahtaki telefondan başlatılır, konvoy gidince B devralır: karargahtaki telefon konvoyun aracı değildir
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(180, { B: 22, C: 22 });
    void w.T.B.e('startStop({ elle: 1 })');
    await w.git(600);
    w.esit('takip karargahtan başlatıldı');
    dogrula(w.T.B.e('watchId != null') && w.T.A.e('watchId == null && AR.w == null'), 'B yürütmeli, A araç olmamalı');
    dogrula(!satirlar(w.Z).some(x => /^06 ABC/.test(x)), 'listede karargahtaki telefon: ' + satirlar(w.Z).join(' | '));

    // bilinmeyen bir titremede bile bir araç yirmi dakikada en çok üç kez haber olur (konvoydaki araca elle "geride" dedirtilir)
    for (let i = 0; i < 12; i++) {
      w.T.B.e("gkSoyle([{ o: AR.L.find(o => o.plaka === '000 333'), m: 2500, a: 2500 }])");
      await w.git(40);
    }
    const say = rx => w.d.sunucu.bildirimler.filter(b => rx.test(b.metin)).length,
      titreme = [say(/^000 333 geride kaldı/), say(/^000 333 yetişti/)].join(', ');
    dogrula(titreme === '3, 3', 'titreyen aracın "geride kaldı" ve "yetişti" bildirimleri: ' + titreme);
    hatasiz(w.Z, ...Object.values(w.T));
    return 'takibi alan araç kendi plakasıyla haber olur; aynı plakalı iki telefon ayrı yerdeyse haber yinelenmez; karargahtaki telefon araç sayılmaz';
  },

  async geridesusan() {
    // C arızalanır, sürücüsü iki dakika sonra telefonunu kilitler: durduğu söylenmiştir, konum gelmediği de on dakika sonra bir kez söylenir
    let w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(360, { A: 22, B: 22, C: 22 });
    await w.git(120, { C: 0 });
    await w.kilitle('C');
    const listede = (ne, re) => {
      for (const t of [w.T.A, w.Z]) dogrula(re.test(w.satir(t, 'C')), ne + ', ' + t.ad + ' listesinde C: ' + w.satir(t, 'C'));
    };
    await w.git(420);
    w.esit('arızalanan aracın telefonu kilitlendi', durduHaberi('C', '[23](,\\d)?', '[23](,\\d)?'));
    listede('yedi dakika sonra', /^Geride kaldı · [12] dakikadır duruyor · 1[0-2],\d km geride$/); // son konumuna dek
    await w.git(480);
    const susC = /^şerit: 000 333 – 10 dakikadır konum gelmiyor\.$/;
    w.esit('arızalanan araçtan on dakikadır ses yok', { A: susC, Z: susC });
    listede('on beş dakika sonra', /^Geride kaldı · Konum gelmiyor · 2\d,\d km geride$/);
    sesliKur(w.Z);
    const soz = (await soyle(w.d, w.Z, 'Kim geride kaldı')).join(' ');
    dogrula(/^000 333, 2\d kilometre geride, sinyal vermiyor\.$/.test(soz), 'sesli yanıt: ' + soz);
    hatasiz(w.Z, w.T.A, w.T.B);

    // ana araç durur, sürücüsü otuz saniye sonra telefonunu kilitler: takip öbür araca geçer, kalan araç listeden düşmez
    w = await konvoyKur();
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    // satırın sunucuya varması her seferinde başka sürer: haber yinelenmez
    w.Z.e('{ const u = uzakYas; let n = 0; uzakYas = (o, st) => { const r = u(o, st); CS.satAlT += n = (n + 137) % 700; return r; }; }');
    await w.git(360, { A: 22, B: 22, C: 22, D: 22 });
    await w.git(30, { A: 0 });
    w.uyut('A');
    await w.git(420);
    w.esit('ana araçtan üç dakikadır ses yok');
    const alan = ['B', 'C', 'D'].find(k => w.T[k].e('watchId != null')),
      ana = t => j(t, "(x => [x.d[1], x.not, x.o._rel])(kdSatir(AR.L.find(o => o.plaka === '06 ABC 123')))").filter(Boolean).join(' · ');
    dogrula(alan, 'takibi öbür araçlardan biri devralmalı');
    for (const t of [w.Z, w.T[alan]]) dogrula(/^Duruyor · (9|1\d),\d km geride$/.test(ana(t)), t.ad + ' listesinde ana araç: ' + ana(t));
    // çekimsiz alınan takipte, kanal okunana dek (devralBak) önceki yürütenin yeri eskidir: yazılmaz
    const onceki = bak => w.T[alan].e(`(CS.devralBak = ${bak}, gkOnceki([]).length)`);
    dogrula(onceki(1) === 0 && onceki(0) === 1, 'takibi alanın listesine eklenen önceki yürüten');
    await w.git(300);
    const sessiz = /^şerit: 06 ABC 123 – 10 dakikadır konum gelmiyor\.$/;
    w.esit('ana araçtan on dakikadır ses yok', { [alan]: sessiz, Z: sessiz });
    // izlemeye şimdi başlayan komutan da görür
    const G = w.d.ac('geç açılan', { profil: { ...KISILER.bolukKomutani, adi: 'Geç', soyadi: 'Açılan' } });
    await w.git(60);
    dogrula(/^Konum yok · 1\d,\d km geride$/.test(ana(G)), 'geç açılan telefonda ana araç: ' + ana(G));
    w.d.kapat(G);
    // telefonunu açınca konvoya katılır, geride kaldığı söylenir
    w.uyandir('A');
    await w.git(180);
    dogrula(w.T.A.e('watchId == null && AR.w != null'), 'ana araç konvoyun aracı olmalı');
    const uz = '[12]\\d(,\\d)?',
      h = durduHaberi(alan, uz);
    w.esit('ana aracın telefonu açıldı', {
      A: new RegExp(`^Konvoydan (${uz}) kilometre geride kaldınız \\| şerit: Konvoydan (${uz}) km geride kaldınız\\.$`),
      [alan]: new RegExp(h.A.source.replaceAll(PLAKA[alan], '06 ABC 123')),
      Z: new RegExp(h.Z.source.replaceAll(PLAKA[alan], '06 ABC 123')),
      bildirim: new RegExp(h.bildirim.source.replaceAll(PLAKA[alan], '06 ABC 123'))
    });
    dogrula(/^Geride kaldı · \d+ dakikadır duruyor · [12]\d,\d km geride$/.test(ana(w.Z)), 'listede ana araç: ' + ana(w.Z));
    hatasiz(w.Z, ...Object.values(w.T));

    // arızası söylenen ana aracın telefonu dört dakika sonra kilitlenir: takip el değiştirse de ne kadar durduğu (son konumuna dek) yazar
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(300, { A: 22, B: 22, C: 22 });
    await w.git(240, { A: 0 });
    w.uyut('A');
    await w.git(300);
    dogrula(
      ['B', 'C'].some(k => w.T[k].e('watchId != null')),
      'takibi öbür araçlardan biri devralmalı'
    );
    dogrula(/^Geride kaldı · [34] dakikadır duruyor · 1\d,\d km geride$/.test(ana(w.Z)), 'arızalı ana araç: ' + ana(w.Z));
    hatasiz(w.Z, w.T.B, w.T.C);

    /* Yavaş giden konvoyda (25 km/sa) ana aracın telefonu kapanır, 12 dakika kimse takibi almaz (380: 29 km/sa); hızlanınca biri alır:
       konum gelmediği bir kez söylenir */
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(480, { A: 7, B: 7, C: 7 });
    w.uyut('A');
    await w.git(780);
    const susan = /^şerit: 06 ABC 123 – 1[01] dakikadır konum gelmiyor\.$/;
    w.esit('ana aracın telefonu kapandı', { Z: susan });
    await w.git(420, { A: 22, B: 22, C: 22 });
    dogrula(
      ['B', 'C'].some(k => w.T[k].e('watchId != null')),
      'hızlanınca takibi biri almalı'
    );
    for (const k of ['A', 'B', 'C']) w.haber(k);
    w.esit('takip el değiştirdi');
    hatasiz(w.Z, w.T.B, w.T.C);

    // giderken telefonu iki kez susan araç: her suskunluğu bir kez söylenir
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    await w.git(300, { A: 15, B: 15, C: 15 });
    for (const kez of ['ilk', 'ikinci']) {
      const sus = /^şerit: 000 333 – 1[01] dakikadır konum gelmiyor\.$/;
      w.uyut('C');
      await w.git(780);
      w.esit(kez + ' suskunluk', { A: sus, Z: sus });
      w.uyandir('C');
      await w.git(120);
      w.esit(kez + ' suskunluk bitti');
    }
    hatasiz(w.Z, w.T.A, w.T.B);
    return 'yolda kalan aracın telefonu kilitlenince kaydı durur; takibi yürütürken susan ana araç listeden düşmez, on dakika sonra haber verilir';
  },

  async gerideters() {
    // konvoy topluca geri döner (kapalı yol): uzaklıklar gidiş yönüne göredir, kimse geride kalmaz; dönüşte arızalanan yine söylenir
    const HEPSI = ['A', 'B', 'C', 'D'],
      hepsi = hz => Object.fromEntries(HEPSI.map(k => [k, hz]));
    let w = await konvoyKur({ yol: cizgi([DOGU, yer(DUZ, 14000).ll, DOGU]) });
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    for (const k of HEPSI) await w.git(15, { [k]: 20 });
    while (w.m.A < 16500) await w.git(20);
    w.sapma = 0;
    await w.git(240);
    w.esit('topluca geri dönen konvoy');
    dogrula(w.sapma < 250, 'dönüşte uzaklıklar ' + Math.round(w.sapma) + ' m yanlış');
    await w.git(200, { C: 0 });
    w.esit('dönüşte arızalanan', durduHaberi('C', '[23](,\\d)?', '[23](,\\d)?'));
    for (const t of [w.T.A, w.Z])
      dogrula(/^Geride kaldı · [34] dakikadır duruyor · 4,\d km geride$/.test(w.satir(t, 'C')), t.ad + ' listesinde C: ' + w.satir(t, 'C'));
    hatasiz(w.Z, ...Object.values(w.T));

    // yanlış sapağa girer, 5 km sonra topluca döner, kavşaktan yoluna gider: çizgi o arada sapağa uyarlanmıştır
    const KAVSAK = [ESKI_ENLEM, 33.95],
      YANLIS = cizgi([DOGU, KAVSAK, [ESKI_ENLEM - 5000 / 111195, 33.95], KAVSAK, BATI]);
    w = await konvoyKur({ yol: YANLIS });
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    for (const k of HEPSI) await w.git(15, { [k]: 18 });
    while (w.m.A < YANLIS.D[3] + 4000) await w.git(20);
    w.sapma = 0;
    await w.git(240);
    w.esit('yanlış sapaktan dönen konvoy');
    dogrula(w.sapma < 250, 'sapaktan dönünce uzaklıklar ' + Math.round(w.sapma) + ' m yanlış');
    hatasiz(w.Z, ...Object.values(w.T));

    // yalnız ana araç, arızalanan C'yi almaya döner: B ile D ileridedir; C, birlikte kalkınca yetişmiştir
    w = await konvoyKur();
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    for (const k of HEPSI) await w.git(10, { [k]: 22 });
    await w.git(420);
    await w.git(230, { C: 0 });
    w.esit('C arızalandı', durduHaberi('C', '[34](,\\d)?', '[234](,\\d)?'));
    await w.git(60, { A: 0, B: 0, D: 0 });
    const ara = w.m.A - w.m.C;
    w.yolu.A = cizgi([yer(DUZ, w.m.A).ll, yer(DUZ, w.m.C + 20).ll, BATI]);
    w.m.A = 0;
    await w.git(Math.round((ara - 20) / 20), { A: 20 });
    await w.git(240, { A: 0 });
    w.esit('ana araç arızalı aracın yanına döndü');
    for (const t of [w.T.A, w.Z]) {
      dogrula(/ · (yanında|0,\d km (geride|ileride))$/.test(w.satir(t, 'C')), t.ad + ' listesinde C: ' + w.satir(t, 'C'));
      for (const k of ['B', 'D']) dogrula(/ · [45],\d km ileride$/.test(w.satir(t, k)), t.ad + ' listesinde ' + k + ': ' + w.satir(t, k));
    }
    await w.git(60, { A: 22, C: 22 });
    w.esit('birlikte kalktılar', yetistiHaberi('C'));
    hatasiz(w.Z, ...Object.values(w.T));

    // ana araç arızalanır, öndeki B yardıma döner: ana araç yetişmiş sayılmaz
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    for (const k of ['A', 'B', 'C']) await w.git(10, { [k]: 22 });
    await w.git(420);
    await w.git(200, { A: 0 });
    const anaDurdu = {
      A: KENDI,
      Z: /^şerit: 06 ABC 123 durdu, konvoyun [23],\d km gerisinde\.$/,
      bildirim: /^06 ABC 123 durdu, konvoyun [23],\d km gerisinde\.$/
    };
    w.esit('ana araç arızalandı', anaDurdu);
    const don = w.m.B - w.m.A;
    w.yolu.B = cizgi([yer(DUZ, w.m.B).ll, yer(DUZ, w.m.A + 20).ll, BATI]);
    w.m.B = 0;
    await w.git(Math.round((don - 20) / 17), { B: 17, C: 0 });
    await w.git(300, { B: 0 });
    w.esit('öndeki araç yardıma döndü');
    dogrula(w.Z.e('kdAnaSatir(kdAna()).d[1]') === 'Geride kaldı', 'listede ana araç: ' + w.Z.e('kdAnaSatir(kdAna()).d[1]'));
    hatasiz(w.Z, ...Object.values(w.T));
    return 'konvoy topluca geri dönünce kimse geride kalmış sayılmaz, uzaklıklar gidiş yönüne göredir; dönüşte arızalanan haber verilir';
  },
  async gerideoncu() {
    /* B 6 km önde gider, C yolda kalır. Konvoy ilk kavşaktan dönüp 1,2 km geri gelir, karşı yöndeki dinlenme yerinde durur: önde bekleyen B
       geride sayılmaz, C geride kalmayı sürdürür, onarılıp gelince "yetişti" denir. Sonra konvoy gerçekten geri döner: B haber verilir */
    const w = await konvoyKur(),
      { T } = w,
      GERI = cizgi([DOGU, yer(DUZ, 14000).ll, DOGU]);
    for (const k of ['B', 'C', 'D', 'E']) await w.katil(k, 0);
    for (const k of ['A', 'D', 'E']) w.yolu[k] = GERI;
    for (const k of ['B', 'A', 'C', 'D', 'E']) await w.git(10, { [k]: 18 });
    await w.git(60);
    while (w.m.B - w.m.A < 6000) await w.git(10, { B: 32 });
    await w.git(30, { B: 18 });
    w.esit('öncü 6 km önde');
    await w.git(210, { C: 0 });
    w.esit('C arızalandı', durduHaberi('C', '[234](,\\d)?', '[234](,\\d)?'));
    while (w.m.A < 15200) await w.git(5, w.m.A > 13900 ? { B: 0 } : {});
    await w.git(300, { A: 0, B: 0, D: 0, E: 0 });
    w.esit('konvoy karşı yöndeki dinlenme yerinde');
    for (const t of [T.A, w.Z]) {
      dogrula(/ · [78],\d km ileride$/.test(w.satir(t, 'B')), t.ad + ' listesinde önde bekleyen: ' + w.satir(t, 'B'));
      dogrula(/^Geride kaldı · 1\d dakikadır duruyor · 3,\d km geride$/.test(w.satir(t, 'C')), t.ad + ' listesinde C: ' + w.satir(t, 'C'));
      sesliKur(t);
      const soz = (await soyle(w.d, t, 'Kim geride kaldı')).join(' ');
      dogrula(/^000 333, 3 kilometre geride\.$/.test(soz), t.ad + ' sesli yanıt: ' + soz);
    }
    w.haber('A');
    for (const [k, rx] of [
      ['B', /Konvoy 6,\d km geride/],
      ['C', /Konvoy 3,\d km ileride/]
    ])
      dogrula(rx.test(T[k].e('aracYazi(true)')), k + ' kartında: ' + T[k].e('aracYazi(true)'));
    await w.git(Math.round((12700 - w.m.C) / 20), { C: 20 });
    await w.git(40, { C: 0 });
    w.esit('onarılan C konvoya geldi', yetistiHaberi('C'));
    w.yolu.C = cizgi([yer(DUZ, w.m.C).ll, DOGU]);
    w.m.C = 0;
    await w.git(200, { A: 18, C: 18, D: 18, E: 18 });
    w.esit('konvoy geri dönüyor');
    await w.git(120);
    w.esit('konvoy 5 km geri gitti, öncü hâlâ bekliyor', {
      ...durduHaberi('B', '1[12]'),
      B: /^Konvoy geri döndü, 1[12] kilometre arkanızda \| şerit: Konvoy geri döndü, 1[12] km arkanızda\.$/
    });
    dogrula(/^Konvoy 1[1-4] km geride$/.test(T.B.e('aracYazi(true)')), 'öncünün kartında: ' + T.B.e('aracYazi(true)'));
    sesliKur(T.B);
    const soz = (await soyle(w.d, T.B, 'Kim geride kaldı')).join(' ');
    dogrula(/^Konvoy geri döndü, 1[1-4] kilometre arkanızda\.$/.test(soz), 'öncünün sesli yanıtı: ' + soz);
    hatasiz(w.Z, ...Object.values(T));
    return 'konvoy az geri gelip durunca önde bekleyen öncü geride sayılmaz, geride kalan araç geride kalmayı sürdürür; konvoy gerçekten dönünce öncü söylenir';
  },

  async gerideal() {
    /* C yolda kalır, konvoy 9 km daha gider, sonra onu almaya topluca döner: yaklaşırken de C geridedir, "yetişti" birlikte kalkınca denir */
    let w = await konvoyKur();
    const GIDEN = ['A', 'B', 'D'],
      hepsi = hz => Object.fromEntries(GIDEN.map(k => [k, hz])),
      C = 8000,
      DONUS = 17000;
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    for (const k of GIDEN) w.yolu[k] = cizgi([DOGU, yer(DUZ, DONUS).ll, yer(DUZ, C + 60).ll, BATI]);
    for (const k of ['A', 'B', 'C', 'D']) await w.git(15, { [k]: 20 });
    while (w.m.C < C) await w.git(5);
    await w.git(200, { C: 0 });
    w.esit('C arızalandı', durduHaberi('C', '[234](,\\d)?', '[234](,\\d)?'));
    // konvoy 6 km geri gelmiştir, C 3 km ileridedir: çizgide konvoyun önünde görünür, yine de geridedir
    while (w.m.A < DONUS + 6000) await w.git(10);
    w.esit('C için geri dönen konvoy');
    for (const t of [w.T.A, w.Z])
      dogrula(
        /^Geride kaldı · 1\d dakikadır duruyor · [23],\d km geride$/.test(w.satir(t, 'C')),
        t.ad + ' listesinde C: ' + w.satir(t, 'C')
      );
    while (w.m.A < 2 * DONUS - C - 100) await w.git(5);
    await w.git(200, hepsi(0));
    w.esit("C'nin yanında durdular");
    for (const k of GIDEN) w.m[k] = 2 * (2 * DONUS - C - 60) - w.m[k];
    await w.git(60, { ...hepsi(20), C: 20 });
    w.esit('birlikte kalktılar', yetistiHaberi('C'));
    await w.git(400);
    w.esit('yola devam');
    hatasiz(w.Z, ...Object.values(w.T));

    /* araçları 1 km arayla giden konvoy kapalı yoldan döner, öndeki B arızalanır: arkadakiler daha yanından geçerken söylenir. Onlar biraz
       açılınca geride kalmış sayılmaz */
    w = await konvoyKur({ yol: cizgi([DOGU, yer(DUZ, 14000).ll, DOGU]) });
    for (const k of ['B', 'C', 'D', 'E']) await w.katil(k, 0);
    for (const k of ['A', 'B', 'C', 'D', 'E']) await w.git(48, { [k]: 20 }, 4);
    while (w.m.A < 20500) await w.git(20);
    w.esit('geri dönen uzun konvoy');
    await w.git(190, { B: 0 });
    w.esit('dönüşte öndeki araç arızalandı', durduHaberi('B', '[34](,\\d)?', '[234](,\\d)?'));
    await w.git(200, { C: 19, D: 19, E: 19 });
    w.esit('arkadakiler biraz açıldı');
    hatasiz(w.Z, ...Object.values(w.T));
    return 'konvoy yolda kalan aracı almaya dönerken araç geride kalmayı sürdürür, birlikte kalkınca yetişir; dönüşte arızalanan öndeki araç hemen söylenir';
  },
  async geridekilitli() {
    // yolda telefonunu kilitleyen C arızalanır: durduğu bilinmez, eski uzaklığı da yazılmaz
    let w = await dortlu(240);
    await w.kilitle('C');
    await w.git(200);
    await w.git(200, { C: 0 });
    w.esit('telefonu kilitli araç arızalandı');
    for (const t of [w.T.A, w.Z]) dogrula(w.satir(t, 'C') === 'Yolda', t.ad + ' listesinde susan C: ' + w.satir(t, 'C'));
    dogrula(w.T.A.e('konvoyUzunluk().uz') < 2000, 'konvoyun uzunluğu: ' + w.T.A.e('konvoyUzunluk().uz'));
    sesliKur(w.Z);
    const soz = (await soyle(w.d, w.Z, 'Kim geride kaldı')).join(' ');
    dogrula(/^Geride kalan araç görünmüyor; 000 333, [67] dakikadır konum vermiyor\.$/.test(soz), 'sesli yanıt: ' + soz);
    await w.git(300);
    const sus = /^şerit: 000 333 – 10 dakikadır konum gelmiyor\.$/;
    w.esit('kilitli telefondan on dakikadır ses yok', { A: sus, Z: sus });
    for (const t of [w.T.A, w.Z])
      dogrula(/^Konum yok · 1\d,\d km geride$/.test(w.satir(t, 'C')), t.ad + ' listesinde susan C: ' + w.satir(t, 'C'));
    // sürücü uygulamayı açar: durduğu bir buçuk dakikada anlaşılır, söylenir
    w.kilitAc('C');
    await w.git(150);
    w.esit('kilitli telefon açıldı', durduHaberi('C', '1\\d(,\\d)?', '1\\d(,\\d)?'));
    hatasiz(w.Z, ...Object.values(w.T));

    /* Hep birlikte dururlar, telefonlar kilitlidir ("Mola ver"e basılmamıştır): on dakika sonra tek haber. Kalkınca D'ninki açılmaz: D için ne
       "durdu" denir ne haber yinelenir */
    w = await dortlu(300);
    await w.git(150, dordu(0));
    await w.kilitle('BCD');
    await w.git(900);
    const uc = /^şerit: 3 araçtan konum gelmiyor\.$/;
    w.esit('birlikte duran konvoyda kilitli telefonlar', { A: uc, Z: uc });
    w.kilitAc('BC');
    for (const k of DORT) await w.git(15, { [k]: 22 });
    await w.git(60);
    w.esit('birlikte kalktılar');
    w.Z = await w.d.yenile(w.Z);
    await w.git(660);
    w.esit('komutan uygulamayı yeniden açtı');
    await w.git(2100); // ana aracın kaydı yarım saatte kayar
    w.esit('kırk beş dakika sonra');
    dogrula(/^Konum yok · \d\d,\d km geride$/.test(w.satir(w.Z, 'D')), 'komutanın listesinde açılmayan D: ' + w.satir(w.Z, 'D'));
    hatasiz(w.Z, w.T.A, w.T.B, w.T.C);

    return 'yolda telefonu kilitliyken duran araç "durdu" sayılmaz, on dakika susunca ve telefonu açılınca söylenir; birlikte duruşta tek haber';
  },
  async gerideanamola() {
    // ana aracın telefonu molada kapanır: takip giden araçlardan birine geçer, ana araç için "durdu" denmez, "konum gelmiyor" bir kez denir
    const ana = t =>
      j(t, "(x => [x.d[1], x.not, x.o._rel])(kdSatir(AR.L.find(o => o.plaka === '06 ABC 123')))").filter(Boolean).join(' · ');
    for (const [hal, sure] of [
      ['yolda kilitlenmişti', 2400],
      ['durunca kilitlendi', 2400],
      ['mola verildi', 840] // "Mola ver"e basılmıştır: mola kaydı açık kalır
    ]) {
      const w = await dortlu(420);
      if (/^yolda/.test(hal)) await w.kilitle('A');
      await w.git(60, dordu(0));
      if (/^mola/.test(hal)) await w.T.A.e('yolMolaBaslat()');
      if (!/^yolda/.test(hal)) await w.kilitle('A');
      await w.git(sure);
      // duran konvoyda susan yalnız yürütendir: konum gelmediği üstteki bantta yazar, şerit çıkmaz
      w.esit(hal + ', konvoy duruyor', /^mola/.test(hal) ? {} : { bildirim: KILITLENDI });
      const bas = () => w.Z.e('kdAnaSatir(kdAna()).d[1]');
      dogrula(bas() === (/^mola/.test(hal) ? 'Mola' : 'Konum yok'), hal + ': dururken komutanın listesinde konvoyun başı: ' + bas());
      for (const k of DORT) await w.git(15, { [k]: 22 });
      await w.git(180);
      const alan = ['B', 'C', 'D'].find(k => w.T[k].e('watchId != null'));
      dogrula(alan, hal + ': takibi giden araçlardan biri almalı');
      dogrula(bas() === 'Yolda', hal + ': komutanın listesinde konvoyun başı: ' + bas());
      await w.git(900);
      const sessiz = /^şerit: 06 ABC 123 – (4\d dakikadır|konvoy kalktığından beri) konum gelmiyor\.$/;
      w.esit(hal + ', ana araçtan konum gelmiyor', { [alan]: sessiz, Z: sessiz });
      dogrula(/^Konum yok · 2\d,\d km geride$/.test(ana(w.Z)), hal + ': listede ana araç: ' + ana(w.Z));
      hatasiz(w.Z, w.T.B, w.T.C, w.T.D);
    }
    return 'ana aracın telefonu molada kapanınca takip giden araçlardan birine geçer; konum gelmediği bir kez söylenir';
  },
  async kesilen() {
    // ana araç bir dakikayı aşan tünelde: durmuş sayılmaz, hızı yazılmaz; çıkınca ikisi de geri gelir
    let w = await dortlu(300);
    const bas = () => j(w.Z, '(x => [x.d[1], $("nhV").textContent])(kdAnaSatir(kdAna()))').join(' · '),
      esit = (ne, beklenen) => dogrula(bas() === beklenen, ne + ', komutanda: "' + bas() + '", beklenen "' + beklenen + '"');
    esit('giderken', 'Yolda · 79');
    w.konumsuz = 'A';
    await w.git(60);
    for (let i = 0; i < 4; i++) {
      esit('ana araç tünelde', 'Yolda · –');
      await w.git(10);
    }
    w.konumsuz = '';
    await w.git(60);
    esit('tünelden çıkınca', 'Yolda · 79');

    // konvoydaki araç tünelde: iki listede de yoldadır, uzaklığı kayıttan bilinir
    w.konumsuz = 'C';
    await w.git(60);
    for (let i = 0; i < 4; i++) {
      await w.git(15);
      for (const t of [w.T.A, w.Z])
        dogrula(/^Yolda · 0,\d km geride$/.test(w.satir(t, 'C')), t.ad + ' listesinde tüneldeki C: ' + w.satir(t, 'C'));
    }
    w.konumsuz = '';
    await w.git(60);
    w.esit('tünelden geçen konvoy');

    // yürüten telefonunu giderken kilitler: konvoyun durduğu değil, son konumun ne zaman geldiği söylenir
    sesliKur(w.Z);
    await w.kilitle('A');
    await w.git(120);
    esit('yürütenin telefonu kilitliyken', 'Yolda · –');
    dogrula(
      /^Son konum: saat \d\d\.\d\d \(2 dk önce\)$/.test(w.Z.e('$("kmtSon").textContent')),
      'bant: ' + w.Z.e('$("kmtSon").textContent')
    );
    const soz = (await soyle(w.d, w.Z, 'Konvoyun hızı kaç')).join(' ');
    dogrula(/^Konvoyun şimdiki hızı bilinmiyor; son konum 2 dakika önce geldi\.$/.test(soz), 'sesli yanıt: ' + soz);
    w.kilitAc('A');
    await w.git(60);
    esit('kilit açılınca', 'Yolda · 79');
    dogrula(w.T.A.e('watchId != null'), 'takip kısa süre kilitli kalan telefonda kalmalı');
    w.esit('iki dakika kilitli kalan yürüten', { bildirim: KILITLENDI });
    hatasiz(w.Z, ...Object.values(w.T));

    /* v271'e dek telefonlar satırlarına arka plan izleyicisinin alanlarını da yazardı (ia, ar): yerleri satırlarından okunur, takip yine öbür araca
       geçer, telefonunu açan eski yürüten bırakır */
    w = await dortlu(0);
    for (const t of Object.values(w.T))
      t.e("{ const s0 = sifrele; sifrele = (o, ...a) => s0(o && o.ll ? { ...o, ia: 'a'.repeat(64), ar: 1 } : o, ...a); }");
    await w.git(300);
    esit('eski sürümün yürüteni', 'Yolda · 79');
    dogrula(w.Z.e('AR.L.length') === 3 && w.sapma < 200, 'eski sürümün araçları: ' + w.Z.e('AR.L.length') + ', fark ' + w.sapma);
    await w.kilitle('A');
    await w.git(420);
    dogrula(
      ['B', 'C', 'D'].some(k => w.T[k].e('watchId != null')),
      'yedi dakika kilitli kalan yürütenin takibini biri almalı'
    );
    w.kilitAc('A');
    await w.git(60);
    dogrula(w.T.A.e('watchId == null && AR.w != null'), 'telefonunu açan eski yürüten takibi bırakıp konvoyda araç kalmalı');
    w.esit('eski sürümün satırları', { bildirim: KILITLENDI });
    hatasiz(w.Z, ...Object.values(w.T));
    return 'giderken konumu kesilen araç "Duruyor" yazmaz, hızı uydurulmaz; eski sürümün satırları okunur';
  },
  async sessiz() {
    const NK = { noktalar: [...ESKI_YOL], n: { ...secilmisNot(ESKI_YOL.slice(1, -1)) } },
      ana = t => j(t, '(x => [x.d[1], x.sir || ""])(kdAnaSatir(kdAna()))'),
      bant = t => t.e('$("kSonraki").textContent').replace(/\s+/g, ' ').trim();
    /* Yürütenin telefonu 45 dakikadır kilitli (konum gelmiyor). Uygulamasını şimdi açan komutan konvoyu izler, son konumun saatini görür; ana ekranda
       hazır güzergah ve "Yola çık" kalıyordu (v272) */
    let w = await konvoyKur(NK);
    await w.git(900, { A: 22 });
    await w.kilitle('A');
    await w.git(45 * 60, {}, 10);
    const X = (w.T.X = w.d.ac('X', { ...w.Z.o.sec, profil: KISILER.bolukKomutani, konum: null, depo: {} }));
    w.m.X = 0;
    w.konumsuz += 'X';
    await w.git(40);
    dogrula(X.e('!!CS.izle && yayinKesik()'), 'sonradan açan komutan konvoyu izlemeli, yayının kesildiği belli olmalı');
    dogrula(
      /^Son konum: saat \d\d\.\d\d \((45|46) dk önce\)$/.test(X.e('$("kmtSon").textContent')),
      'son konum: ' + X.e('$("kmtSon").textContent')
    );
    dogrula(!/Yola çık/.test(X.e('$("anaYol").textContent')), 'ana düğme: ' + X.e('$("anaYol").textContent'));

    // telefonunu açınca hızı doğrulanana dek (10-20 sn) komutanda "Duruyor" yazmaz
    w.kilitAc('A');
    const G = new Set();
    for (let i = 0; i < 60; i++) {
      await w.git(1, {}, 1);
      G.add(ana(w.Z)[0]);
    }
    dogrula(!G.has('Duruyor') && ana(w.Z)[0] === 'Yolda', 'kilit açılınca komutanda yazanlar: ' + [...G].join(', '));
    await w.git(120);
    dogrula(!X.e('yayinKesik()') && ana(X)[0] === 'Yolda', 'konum gelince iki komutanda da yolda yazmalı');
    hatasiz(w.T.A, w.Z, X);

    // kilitliyken 18 km geri dönüldü: üst bantta ve "Konvoy durumu"nda sıradaki noktaya aynı uzaklık yazar (30 ve 14 km yazıyordu)
    w = await konvoyKur(NK);
    await w.git(1500, { A: 22 });
    await w.kilitle('A');
    w.yolu.A = cizgi([yer(DUZ, 33000).ll, yer(DUZ, 15000).ll, yer(DUZ, 90000).ll]);
    w.m.A = 0;
    await w.git(700, { A: 22 }, 10);
    w.kilitAc('A');
    await w.git(30, {}, 1);
    for (const t of [w.T.A, w.Z]) {
      const s = ana(t)[1].replace(/\s+/g, ' ');
      dogrula(bant(t) && s.includes('· ' + bant(t) + ' ·'), t.ad + ': bantta "' + bant(t) + '", Konvoy durumunda "' + s + '"');
    }
    hatasiz(w.T.A, w.Z);

    // varıştan sonra telefon susar: harekât merkezinde kırmızı "Konum yok" yazmaz
    w = await konvoyKur(NK);
    w.m.A = 97000;
    w.T.A.konumVer(yer(w.yol, 97000).ll, { sp: 22 });
    await w.git(900, { A: 22 });
    for (let i = 0; i < 40 && ana(w.Z)[0] !== 'Varıldı'; i++) await w.git(30);
    dogrula(ana(w.Z)[0] === 'Varıldı', 'varış: ' + ana(w.Z)[0]);
    await w.git(15 * 60, {}, 10);
    w.Z.e('hxDurumYaz(kdSatirlar())');
    dogrula(
      w.Z.e('yayinKesik()') && !/Konum yok/.test(w.Z.e('$("hxDurum").innerHTML')),
      'varıştan sonra harekât merkezi: ' + w.Z.e('$("hxDurum").innerHTML')
    );
    hatasiz(w.T.A, w.Z);
    return 'telefonu kilitli giden konvoyu sonradan açan komutan da izler; kilit açılınca, dönünce ve varınca ekranlar birbirini tutar';
  },
  async geridesapak() {
    // konvoy girer: sapak söylenir, nokta varılınca geçilmiş sayılır; içeride ve dönüşte kimse geride kalmaz
    let w = await kurSapak('BCD');
    w.yol = GIREN;
    await gider(w, GIRIS - 1200);
    dogrula(!gecti(w.T.A) && !gecti(w.Z), 'kontrol noktası sapağa gelmeden geçilmiş sayıldı');
    w.esit('sapağa yaklaşırken');
    await gider(w, GIRIS - 30);
    const donun = j(w.T.A, 'window.__soz || []').filter(x => /\bsola\b/.test(x));
    dogrula(donun.length, 'sapağa dönüş söylenmedi: ' + j(w.T.A, 'window.__soz || []').slice(-6).join(' | '));
    await gider(w, GIRIS + ICERI - 900);
    dogrula(!gecti(w.T.A), 'nokta 900 m kala geçilmiş sayıldı');
    await gider(w, GIRIS + ICERI);
    const vardi = w.d.saat.t;
    await gider(w, GIRIS + ICERI + 2500);
    const gec = w.T.A.e("(EV.find(e => e.k === 1 && e.t === 'gec') || {}).ts || 0");
    dogrula(gecti(w.T.A) && Math.abs(gec - vardi) < 60000, 'noktanın geçiş saati ' + Math.round((gec - vardi) / 1000) + ' sn yanlış');
    await gider(w, GIRIS + 2 * ICERI + 2500);
    w.esit('yan yola girip dönen konvoy');
    w.sapma = 0;
    await w.git(240);
    dogrula(w.sapma < 200, 'yan yoldan çıkınca uzaklıklar ' + Math.round(w.sapma) + ' m yanlış');
    dogrula(Math.abs(boy(w.T.A) - GIREN.top / 1000) < 1, 'girilen yan yol çizgiden çıkmış: ' + boy(w.T.A) + ' km');
    hatasiz(w.Z, ...Object.values(w.T));

    // telefonu bir buçuk dakika kilitli kalan sürücü onu kavşağın dibinde açar, ilk konumu 150 m ileri kaymıştır: gireceği yan yol geçilmiş sayılmaz
    w = await kurSapak('B');
    w.yol = GIREN;
    await gider(w, GIRIS - 1700);
    w.uyut('A');
    while (w.m.A < GIRIS - 110) await w.git(5);
    w.uyandir('A');
    w.konumsuz = 'A';
    w.T.A.konumVer(yer(DUZ, w.m.A + 150).ll, { sp: 18 });
    await w.git(5);
    w.konumsuz = '';
    await w.git(60);
    dogrula(
      Math.abs(w.T.A.e('prog') - w.m.A) < 200 && !gecti(w.T.A),
      'kavşakta açılan telefonda ilerleme ' + Math.round(w.T.A.e('prog') - w.m.A) + ' m yanlış'
    );
    hatasiz(w.Z, w.T.A, w.T.B);
    return 'yan yolun ucundaki nokta varılınca geçilir, dönüş söylenir; kavşağın dibinde açılan telefon yan yolu geçilmiş saymaz';
  },
  async geridesapakgec() {
    // uzun konvoy girmeden geçer: kimse geride kalmış sayılmaz; yan yol bütün telefonlarda çizgiden kalkar, farkı nota yazılır
    let w = await kurSapak('BCDEF');
    await gider(w, GIRIS - 2500);
    w.sapma = 0;
    await w.git(420);
    dogrula(w.sapma < 250, 'sapağı geçerken uzaklıklar ' + Math.round(w.sapma) + ' m yanlış');
    await gider(w, GIRIS + 6000);
    w.esit('yan yola girmeden geçen konvoy');
    for (const t of [w.T.A, w.Z, w.T.F])
      dogrula(Math.abs(boy(t) - ESKI_KM) < 1, t.ad + ': yan yol çizgiden kalkmalı, yol ' + boy(t) + ' km (doğrusu ' + ESKI_KM + ')');
    w.sapma = 0;
    await w.git(240);
    dogrula(w.sapma < 200, 'yan yol atlanınca uzaklıklar ' + Math.round(w.sapma) + ' m yanlış');
    dogrula(/16 km kısa/.test(w.T.A.e('notMetni()')), 'notta fark yazmalı: ' + w.T.A.e('notMetni()'));
    // yerinde sayan yoktur: arkadaki araç arızalanınca yine söylenir
    await w.git(260, { F: 0 });
    w.esit('yan yoldan sonra arızalanan', durduHaberi('F', '[45](,\\d)?', '[2-5](,\\d)?'));
    hatasiz(w.Z, ...Object.values(w.T));

    /* mola yeri yan yolun ucunda planlanmışsa, araç 10 km uzaklaşana dek vazgeçilmiş sayılmaz; yürütenin telefonu sapağı geçerken kilitliyse
       de böyledir (üç dakikayı aşsa takip öbür araca geçerdi) */
    w = await kurSapak('BC', 1);
    await gider(w, GIRIS - 1500);
    await w.kilitle('A');
    await gider(w, GIRIS + 1200);
    dogrula(boy(w.Z) > ESKI_KM + 14, 'sapak kilitliyken geçilince planlı mola yeri çizgiden kalktı');
    w.kilitAc('A');
    for (let i = 0; i < 8; i++) {
      await w.git(10);
      for (const t of [w.T.A, w.Z])
        dogrula(/^Yolda( · (yanında|0,\d km geride)|$)/.test(w.satir(t, 'B')), t.ad + ': telefon açılınca B ' + w.satir(t, 'B'));
    }
    await gider(w, GIRIS + 6000);
    dogrula(w.T.A.e('watchId != null'), 'takip kısa süre kilitli kalan telefonda kalmalı');
    for (const t of [w.T.A, w.Z]) dogrula(boy(t) > ESKI_KM + 14, t.ad + ': planlı mola yeri 6 km sonra çizgiden kalktı');
    await gider(w, GIRIS + 20000);
    for (const t of [w.T.A, w.Z]) dogrula(Math.abs(boy(t) - ESKI_KM) < 1, t.ad + ': gidilmeyen mola yeri çizgide kaldı, ' + boy(t) + ' km');
    w.esit('mola yerine uğramadan geçen konvoy', { bildirim: KILITLENDI });
    hatasiz(w.Z, ...Object.values(w.T));
    return 'yan yola girmeden geçen konvoyda kimse geride kalmış sayılmaz, yan yol çizgiden kalkar; planlı mola yeri 10 km sonra';
  },
  async geridekestirme() {
    /* Eski dağ yolu dolanır, yeni açılan kestirmeyi yol servisi bilmez: konvoy doğru gider, öbür telefonların çizgisi eski yolda kalır */
    const ag = agOsrm(null, 1),
      [ORTA, EN, BOY] = [34.27, 0.03, 0.06],
      DOLAMA = cizgi([
        [ESKI_ENLEM, ORTA + EN],
        [ESKI_ENLEM + BOY, ORTA],
        [ESKI_ENLEM, ORTA - EN]
      ]).top;
    const w = await konvoyKur({
      osrm: url => {
        const y = ag(url),
          Y = JSON.parse(y.govde);
        for (const r of Y.routes || []) {
          const C = [];
          for (const q of r.geometry.coordinates) {
            const p = C[C.length - 1];
            for (const k of p ? [ORTA + EN, ORTA, ORTA - EN] : [])
              if (p[0] > k && q[0] < k && Math.abs(q[1] - ESKI_ENLEM) < 1e-4) C.push([k, ESKI_ENLEM]);
            C.push(q);
          }
          r.geometry.coordinates = C.map(([b, e]) => [
            b,
            Math.abs(e - ESKI_ENLEM) < 1e-4 ? e + BOY * Math.max(0, 1 - Math.abs(b - ORTA) / EN) : e
          ]);
        }
        return { ...y, govde: JSON.stringify(Y) };
      }
    });
    const uz = boyKm(w.T.A) - ESKI_KM;
    dogrula(
      Math.abs(
        uz -
          (DOLAMA -
            cizgi([
              [ESKI_ENLEM, ORTA + EN],
              [ESKI_ENLEM, ORTA - EN]
            ]).top) /
            1000
      ) < 0.3,
      'dolanan yol ' + uz + ' km'
    );
    for (const k of ['B', 'C', 'D']) await w.katil(k, 0);
    await w.git(15, { A: 22 });
    for (const k of ['B', 'C']) await w.git(25, { [k]: 22 });
    await w.git(10, { D: 22 });
    const cikis = cizgi([DOGU, [ESKI_ENLEM, ORTA - EN]]).top, // kestirme burada eski yola bağlanır
      metre = x => (x === 'yanında' ? 0 : parseFloat(x.replace(',', '.')) * (/geride$/.test(x) ? 1000 : -1000));
    /* Öndeki araç eski yola bağlanmış, arkadaki daha kestirmedeyken (≈1 dk) komutanın telefonunda ikisinin çizgisi ayrıdır: fark, gidilen yola
       hangi anda bakıldığına (393 agIsi) göre 0,7–1 km arasında oynar. Sürüşün geri kalanında 300 m dolayındadır */
    const en = { yolda: [0, ''], baglanirken: [0, ''] };
    while (w.m.A < cikis + 12000) {
      await w.git(20);
      if (w.m.A < 16000) continue;
      for (const k of ['B', 'C', 'D']) {
        const x = w.Z.e(`(AR.L.find(o => o.plaka === '${PLAKA[k]}') || {})._rel || ''`),
          f = x ? Math.abs(metre(x) - (w.m.A - w.m[k])) : 0,
          ne = w.m.A > cikis && w.m[k] < cikis + 300 ? 'baglanirken' : 'yolda';
        if (f > en[ne][0])
          en[ne] = [f, k + ' ' + x + ', doğrusu ' + Math.round(w.m.A - w.m[k]) + ' m (A ' + Math.round(w.m.A) + '. metrede)'];
      }
      // bağlandıktan iki kilometre sonra kalan yol doğrudur
      const fark = kalanKm(w.T.A) - (w.yol.top - w.m.A) / 1000;
      dogrula(w.m.A < cikis + 2500 || Math.abs(fark) < 0.6, Math.round(w.m.A) + '. metrede kalan yol ' + fark.toFixed(1) + ' km yanlış');
    }
    dogrula(en.yolda[0] < 500, 'komutanın listesinde ' + en.yolda[1]);
    dogrula(en.baglanirken[0] < 1100, 'kestirmenin sonunda komutanın listesinde ' + en.baglanirken[1]);
    w.esit('kestirmeden geçen konvoy');
    hatasiz(w.Z, ...Object.values(w.T));
    return 'yol servisinin bilmediği kestirmeden geçen konvoyda uzaklıklar doğrudur; bağlanınca kalan yol hemen düzelir';
  },

  async geridetelefon() {
    const ana = t =>
      j(t, "(x => [x.d[1], x.not, x.o._rel])(kdSatir(AR.L.find(o => o.plaka === '06 ABC 123')))").filter(Boolean).join(' · ');
    // ana araç arızalanır, telefonu kilitlenir; takibi alan telefonun uygulaması yeniden açılınca kalan araç listelerden düşmez
    let w = await konvoyKur();
    for (const k of ['B', 'C']) {
      await w.katil(k, 0);
      w.T[k].e("store.set('it_rol', 'arac')");
    }
    await w.git(360, { A: 22, B: 22, C: 22 });
    await w.git(200, { A: 0 });
    w.uyut('A');
    await w.git(300);
    const alan = ['B', 'C'].find(k => w.T[k].e('watchId != null'));
    dogrula(alan, 'takibi öbür araçlardan biri almalı');
    for (const k of ['Z', 'A', 'B', 'C']) w.haber(k);
    w.d.sunucu.bildirimler.splice(0);
    w.T[alan] = await w.d.yenile(w.T[alan]);
    await w.git(90);
    dogrula(w.T[alan].e('watchId != null'), 'yeniden açılan telefon yürütmeyi sürdürmeli');
    for (const t of [w.T[alan], w.Z])
      dogrula(/^Geride kaldı · \d dakikadır duruyor · 1\d,\d km geride$/.test(ana(t)), t.ad + ' listesinde ana araç: ' + ana(t));
    await w.git(700);
    // susan yalnız kalan araçtır, takibi alan araç için "konum gelmiyor" denmez
    const sessiz = /^şerit: 06 ABC 123 – 1\d dakikadır konum gelmiyor\.$/;
    w.esit('takibi alan telefon yeniden açıldı', { [alan]: sessiz, Z: sessiz });
    for (const t of [w.T[alan], w.Z]) dogrula(/^Geride kaldı · /.test(ana(t)), t.ad + ' listesinde on dakika sonra ana araç: ' + ana(t));
    hatasiz(w.Z, w.T.B, w.T.C);

    // ana araçtaki ikinci telefon yolda kilitlenir: ana araçtan konum geliyordur
    const once = PLAKA.C;
    PLAKA.C = '06 ABC 123';
    w = await konvoyKur();
    for (const k of ['B', 'C']) await w.katil(k, 0);
    w.T.A.e("store.set('it_aracim', { im: aracimImza(aracimAday()), i: 0, p: nbPk('06 ABC 123'), t: 'Transit', an: Date.now() })");
    await w.git(20, { A: 22, C: 22 });
    await w.git(300, { B: 22 });
    w.uyut('C');
    await w.git(900);
    w.esit('ana araçtaki ikinci telefon kilitlendi');
    for (const t of [w.T.A, w.Z]) dogrula(!/km/.test(ana(t)), t.ad + ' listesinde ikinci telefon: ' + ana(t));
    sesliKur(w.Z);
    const soz = (await soyle(w.d, w.Z, 'Kim geride kaldı')).join(' ');
    dogrula(soz === 'Geride kalan araç yok, konvoy toplu ilerliyor.', 'sesli yanıt: ' + soz);
    PLAKA.C = once;
    hatasiz(w.Z, w.T.A, w.T.B);
    return 'takibi alan telefon yeniden açılınca yolda kalan araç görünmeyi sürdürür; ana araçtaki ikinci telefonun susması haber olmaz';
  },

  async ikinci() {
    const { d, A, Z } = await kur();
    await yolaCik(d, A);
    await sur(d, A, OTODAN, { hiz: 27 });
    await d.ilerlet(60000);
    dogrula(A.e('varisVar()'), 'ilk intikal bitmeli');
    await A.e('watchId != null ? startStop() : 0');
    for (let i = 0; i < 9; i++) await d.ilerlet(20 * 60e3, 1);
    A.konumVer(DOGU);
    await d.ilerlet(60000);
    await yolaCik(d, A);
    await d.ilerlet(10000);
    await sur(d, A, DUZ, { a: 30000, hiz: 24 });
    const G = d.ac('yeni açılan', { profil: KISILER.bolukKomutani });
    await d.ilerlet(20000);
    for (const t of [A, Z, G]) cizilen(t, 'ikinci sefer', ESKI_ENLEM, ESKI_KM);
    hatasiz(A, Z, G);
    return 'aynı güzergahla ikinci seferde bütün telefonlar yürütenin yolunu çizer';
  },

  async ayni() {
    const p = (kod, ad, b) => [kod, kod, ad, '', ESKI_ENLEM, b, 0],
      git = [34.4, 34.25, 34.1, 33.95, 33.8, 33.65],
      gec = (b, yon) => (b === 34.1 ? [ESKI_ENLEM, b] : [ESKI_ENLEM, b, yon]),
      n = secilmisNot();
    n.gy.S = JSON.stringify([
      DOGU,
      ...git.map(b => gec(b, 270)),
      [ESKI_ENLEM, 33.5],
      ...git.reverse().map(b => gec(b, 90)),
      [ESKI_ENLEM, 34.49]
    ]);
    const noktalar = [
        p('YÇN', 'Kocapınar', 34.5),
        p('YKN-1', 'Dereköy', 34.1),
        p('YKN-2', 'Karataş', 33.5),
        p('YKN-3', 'Dereköy', 34.1),
        p('YBN', 'Tepeören', 34.49)
      ],
      { d, A } = await kur({ noktalar, n, komutan: 0 });
    await d.ilerlet(8000);
    const beklenen = cizgi([DOGU, [ESKI_ENLEM, 33.5], [ESKI_ENLEM, 34.49]]).top / 1000;
    dogrula(Math.abs(boyKm(A) - beklenen) < 1, 'iki kez uğranan durak: çizilen ' + boyKm(A) + ' km, beklenen ' + beklenen.toFixed(1));
    hatasiz(A);
    return 'aynı durağa iki kez uğranan güzergahta yol dolanmaz';
  },

  async yan() {
    // seçilen yol otoyol; durak, 34.1 çıkışından girilen köy yolunda, otoyolun 2,8 km yanında
    const G = agYolu(DOGU, BATI).g,
      C = cizgi(G),
      n = secilmisNot(),
      S = [];
    for (let m = 10000; m < C.top - 5000; m += 10000) S.push((y => [+y.ll[0].toFixed(5), +y.ll[1].toFixed(5), y.yon])(yer(C, m)));
    n.gy.S = JSON.stringify([DOGU, ...S, BATI]);
    const { d, A } = await kur({ n, komutan: 0 });
    dogrula(Math.abs(boyKm(A) - C.top / 1000) < 1, 'seçilen yol otoyol olmalı: ' + boyKm(A));
    const durak = [KOY_ENLEM, 34.02],
      cikis = [KOY_ENLEM, 34.1],
      gerekli = (2 * cizgi([[OTO_ENLEM, 34.1], cikis, durak]).top) / 1000;
    await durakEkle(d, A, durak, 'Çınarlı');
    await d.ilerlet(8000);
    const fazla = boyKm(A) - C.top / 1000;
    dogrula(
      fazla > 5 && fazla < gerekli + 2,
      'durak yolu ' + fazla.toFixed(1) + ' km uzattı; oraya girip çıkmak ' + gerekli.toFixed(1) + ' km'
    );
    hatasiz(A);
    return 'yolun yanındaki yerleşime en yakın çıkıştan girilir';
  },

  async kopya() {
    const { d, A } = await kur({ noktalar: [UCLAR[0], ILICA, UCLAR[1]], komutan: 0 }),
      planlar = () => d.sunucu.satirlar(d.kurulum.kimlik.kanal, 'p').map(r => satirCoz(d.kurulum, r.veri));
    await yolaCik(d, A);
    await sur(d, A, KOYDEN, { hiz: 24 });
    await d.ilerlet(60000);
    await A.e('watchId != null ? startStop() : 0');
    await d.ilerlet(20000);
    const p = A.e('bitenRotaKaydet()');
    await d.ilerlet(5000);
    await p;
    const [plan] = planlar();
    dogrula(
      plan && plan.oto && plan.yol,
      "biten güzergah Planlar'a seçilen yoluyla konmalı: " + JSON.stringify(plan || null).slice(0, 200)
    );
    const s = A.e('gzSil()');
    await d.ilerlet(8000);
    dogrula((await s) !== false, 'güzergah silinmedi: ' + yazilar(A).join(' | '));
    dogrula(!planlar().length, 'güzergahla birlikte planı da silinmeli');
    hatasiz(A);
    return "güzergah silinince noktası kaymış kopyası da Planlar'dan silinir";
  },

  async gecmis() {
    const { d, A, Z } = await kur({ noktalar: [UCLAR[0], ILICA, UCLAR[1]] });
    await yolaCik(d, A);
    const V = d.ac('konvoydaki araç', {
      profil: KISILER.surucu,
      konum: DOGU,
      depo: { it_arac: { plaka: '06 DEF 456', tip: 'Transit', tur: 'konvoy' }, it_izle: 0 }
    });
    await d.ilerlet(6000);
    await V.e('aracBasla()');
    const T = [A, Z, V],
      git = (dan, a) =>
        sur(d, A, DUZ, {
          dan,
          a,
          ...CABUK,
          her: m => {
            const y = yer(DUZ, m - 800);
            V.konumVer(y.ll, { sp: CABUK.hiz, yon: y.yon });
          }
        });
    await git(0, 30000);
    T.forEach(t => dogrula(!gecmis(t).length, t.ad + ': yoldayken kayıt yazılmaz: ' + gecmis(t)));
    await yolaCik(d, A); // aynı düğme durdurur
    await d.ilerlet(40000);
    T.forEach(t => dogrula(gecmis(t).join() === 'G yarım 30', t.ad + ': durdurulan intikal: ' + gecmis(t)));
    await d.ilerlet(20 * 60000);
    await yolaCik(d, A);
    await git(30000, 60000);
    T.forEach(t => {
      dogrula(gecmis(t).join() === 'G yarım 30', t.ad + ': sürdürülen intikal ikinci kez yazılmaz: ' + gecmis(t));
      dogrula(t.e('GC.L = GC.bek.map(gcSatir), gcGorunen().length') === 0, t.ad + ': yoldaki intikal listede "yarım kaldı" diye durmaz');
    });
    await git(60540, DUZ.top);
    for (let i = 0; i < 40; i++) {
      T.slice(0, 1).forEach(t => t.konumVer(BATI, { sp: 0 }));
      V.konumVer(BATI, { sp: 0 });
      await d.ilerlet(10000);
    }
    T.forEach(t => dogrula(gecmis(t).join() === 'G bitti', t.ad + ': biten intikal: ' + gecmis(t)));
    // dönüş
    await A.e("setYon('D')");
    await d.ilerlet(3000);
    await yolaCik(d, A);
    await sur(d, A, cizgi([BATI, DOGU]), CABUK);
    await d.ilerlet(6 * 60000);
    [A, Z].forEach(t => dogrula(gecmis(t).join() === 'G bitti,D bitti', t.ad + ': dönüş ayrı kayıttır: ' + gecmis(t)));
    // ertesi gün aynı güzergahla yeniden
    for (let i = 0; i < 48; i++) {
      d.saat.t += 20 * 60000; // telefonlar cepte
      await d.ilerlet(1000);
    }
    A.e("setYon('G')");
    await d.ilerlet(60000);
    await yolaCik(d, A);
    await sur(d, A, DUZ, CABUK);
    await d.ilerlet(6 * 60000);
    [A, Z].forEach(t => {
      const L = j(t, 'GC.bek.map(k => k.t0)');
      dogrula(
        gecmis(t).join() === 'G bitti,D bitti,G bitti' && L[2] - L[0] > 14 * 3600e3,
        t.ad + ': ertesi günkü sefer yeni kayıttır: ' + gecmis(t) + ' / ' + L
      );
    });
    hatasiz(...T);
    return 'gidiş, dönüş ve ertesi günkü sefer üç telefonda da birer kez saklanır';
  },

  async silmeden() {
    const plan = { ad: 'Yeni', n: [KOY(34.3, 'Yeşiltepe'), KOY(33.8, 'Güneşli')], a: [] },
      IS = {
        'güzergahı silmek': t => t.e('gzSil()'),
        'plan uygulamak': t => t.e('plUygula(' + JSON.stringify(plan) + ', true)'),
        'yeni intikal': t => t.e('intikalYeniden()'),
        sıfırlama: t => t.e("$('bReset').onclick()"),
        'başka telefonun güzergahı': async (t, d) => {
          const K = d.ac('öbür telefon', { depo: { it_izle: 0 } });
          await d.ilerlet(8000);
          const p = K.e('plUygula(' + JSON.stringify(plan) + ', true)');
          await d.ilerlet(9000);
          await p;
          return t.e('gzBekleyenAl()');
        }
      };
    for (const [ad, is] of Object.entries(IS)) {
      const { d, A } = await kur({ komutan: 0 });
      A.e('{ const g = gcBak; gcBak = s => s && g(s); }'); // 20 saniyelik bakış kapalı: yalnız silen işin kendi yazdığı
      await yolaCik(d, A);
      await sur(d, A, DUZ, CABUK);
      await d.ilerlet(6 * 60000);
      dogrula(A.e('varisVar()') && !gecmis(A).length, ad + ': deneme başlamadan kayıt var: ' + gecmis(A));
      const p = is(A, d);
      for (let i = 0; i < 20; i++) await d.ilerlet(1000);
      await p;
      dogrula(gecmis(A).join() === 'G bitti', ad + ' önce kaydı yazmalı: ' + gecmis(A));
      dogrula(!A.e("((store.get('it_s_G') || {}).g || []).length"), ad + ': ilerleme silinmeliydi');
      hatasiz(A);
    }
    return Object.keys(IS).length + ' işin her birinde biten intikalin raporu silinmeden önce saklandı';
  },

  async gorulmeyen() {
    const { d, A, Z } = await kur(),
      uyku = async (sa, D = d) => {
        for (let i = 0; i < sa * 4; i++) {
          D.saat.t += 15 * 60000;
          await D.ilerlet(1000);
        }
      };
    await yolaCik(d, A);
    await sur(d, A, DUZ, { a: 40000, ...CABUK });
    d.kapat(A); // telefonun şarjı bitti
    await uyku(1);
    dogrula(!gecmis(Z).length, 'bir saattir haber yok: konvoy yolda olabilir: ' + gecmis(Z));
    await uyku(5.5);
    dogrula(gecmis(Z).join() === 'G görülmedi 40', 'altı saat sonra: ' + gecmis(Z));
    // yürüten telefon varışta açıldı
    const B = await d.yenile(A);
    B.konumVer(BATI, { sp: 0 });
    for (let i = 0; i < 30; i++) {
      B.konumVer(BATI, { sp: 0 });
      await d.ilerlet(20000);
    }
    dogrula(gecmis(B).join() === 'G bitti', 'yürüten telefon açılınca: ' + gecmis(B));
    Z.e('izlemeBaslat(true)');
    await d.ilerlet(60000);
    dogrula(gecmis(Z).join() === 'G bitti', 'varış öğrenilince aynı kayıt düzelir: ' + gecmis(Z));
    hatasiz(B, Z);
    // aynı güzergahla yeni intikal başlarsa öncekinin kaydı komutanda da kalır: haber kesildiyse "görülmedi", durdurulduysa "yarım"
    for (const [son, beklenen] of [
      ['haber kesildi', 'G görülmedi 40'],
      ['durduruldu', 'G yarım 40']
    ]) {
      const { d, A, Z } = await kur();
      await yolaCik(d, A);
      await sur(d, A, DUZ, { a: 40000, ...CABUK });
      if (son === 'durduruldu') {
        await yolaCik(d, A);
        await d.ilerlet(30000);
      } else d.kapat(A);
      await uyku(son === 'durduruldu' ? 9 : 2, d);
      const B = await d.yenile(A);
      B.konumVer(DOGU, { sp: 0 });
      await d.ilerlet(8000);
      if (son === 'durduruldu') {
        B.e('intikalYeniden()');
        await yolaCik(d, B);
      } else await B.e("$('bReset').onclick()"); // iki saat önceki takip kendiliğinden sürdü; araç yine çıkışta, yürüten sıfırladı
      await sur(d, B, DUZ, { a: 9000, ...CABUK });
      dogrula(gecmis(Z).join() === beklenen, son + ', sonra yeni intikal: komutanda ' + gecmis(Z));
      // süresi aracın son görüldüğü âna dektir, yeni intikalin çıkışına dek değil
      for (const t of [Z, B]) {
        const dk = t.e('(GC.bek[0].bit - GC.bek[0].t0) / 60000');
        dogrula(dk > 21 && dk < 28, son + ' (' + t.ad + '): 40 km 24 dakikada gidildi, kayıtta ' + Math.round(dk) + ' dk');
      }
      dogrula(Math.abs(Z.e('prog') - 9000) < 1500, son + ': komutan yeni intikali görmeli: ' + Z.e('prog'));
      hatasiz(B, Z);
    }
    return 'haber kesilen konvoyun kaydı "varışı görülmedi", varış öğrenilince düzelir; yeni intikal öncekinin kaydını bozmaz';
  },

  async soru() {
    const { d, A, Z } = await kur({ n: null }),
      sor = (t, ne) => t.e(ne || 'asDonusSoz()'),
      KOSE = [
        [ESKI_ENLEM, 34.1],
        [OTO_ENLEM, 34.1],
        [OTO_ENLEM, 33.36]
      ].map((ll, i) => ({
        m: cizgi([DOGU, [ESKI_ENLEM, 34.1], [OTO_ENLEM, 34.1], [OTO_ENLEM, 33.36], BATI].slice(0, i + 2)).top,
        yon: i ? 'sola' : 'sağa',
        ll
      }));
    for (const t of [A, Z]) dogrula(/^Süren bir intikal ya da yol tarifi yok\.$/.test(sor(t)), 'yola çıkmadan: ' + sor(t));
    await yolaCik(d, A);
    const soz = [];
    await sur(d, A, OTODAN, {
      hiz: 25,
      adim: 5,
      her: m => {
        for (const k of KOSE)
          for (const [uz, rx] of [
            [3000, '^(2,5|3|3,5) kilometre sonra ' + k.yon + ' dönün'],
            [900, '^(8|9)[05]0 metre sonra ' + k.yon + ' dönün|^1 kilometre sonra ' + k.yon],
            [200, '^([6-9]|1[05]|20)0 metre sonra ' + k.yon + ' dönün']
          ])
            if (k.m - m <= uz && !soz.some(x => x[0] === k && x[1] === uz)) soz.push([k, uz, sor(A), new RegExp(rx).test(sor(A))]);
        if (m > 60000 && m < 60200) soz.push([0, m, sor(A), /^O-99 üzerinde \d+ kilometre devam edin\. Sonra sola dönün\.$/.test(sor(A))]);
      }
    });
    dogrula(
      soz.length > 9 && soz.every(x => x[3]),
      'dönüş sorusu: ' + JSON.stringify(soz.filter(x => !x[3]).map(x => [x[0].m, x[1], x[2]]))
    );
    await d.ilerlet(20000);
    dogrula(/^Tepeören noktasına varıldı, saat \d\d\.\d\d\.$/.test(sor(A)), 'varınca: ' + sor(A));
    dogrula(/^Dönüşler, yoldaki aracın telefonunda söylenir\.$/.test(sor(Z)), 'izleyende: ' + sor(Z));
    const fark = 'Gidilen yol, hazırlanan yoldan 3,1 kilometre kısa. Toplam 112 kilometre.';
    for (const t of [A, Z]) dogrula(sor(t, 'asYolFarki()') === fark, t.ad + ' yol farkı: ' + sor(t, 'asYolFarki()'));
    hatasiz(A, Z);
    return '"nereden döneceğim" sıradaki dönüşü kalan uzaklığıyla söyler; yol farkı yürütende ve izleyende aynı';
  },

  async sesle() {
    const d = new Dunya({ noktalar: UCLAR, n: secilmisNot([]), osrm: agOsrm(null, 1) }),
      t = d.ac('sürücü', { konum: DOGU });
    await d.ilerlet(8000);
    // yer araması bu düzenekte yoktur; asistanın dedikleri yazılır
    t.e('asYerBul = async h => (' + JSON.stringify({ B: { ad: 'Batı', ll: BATI }, O: { ad: 'Orta', ll: [ESKI_ENLEM, 33.9] } }) + ')[h[0]]');
    t.e('window.__de = []; { const o = asKonus; asKonus = (m, ...a) => { window.__de.push(m); return o(m, ...a); }; }');
    const hal = () =>
      t
        .e(
          '(YT.nav ? "tarif" : YT.acik ? (YT.kon ? "konvoy ekranı" : "tarif ekranı") : "") + (watchId != null ? " intikal" : "") + (AS.onay ? " soru" : "") + (AS.sayac ? " sayaç" : "")'
        )
        .trim();
    // sesle söyler; asistanın son dediği ne'ye uymalı, sonra ekrandaki iş h olmalı
    const sor = async (soz, ne, h, sn = 3) => {
      t.e('window.__de = []; void asIsle(' + JSON.stringify(soz) + ', { sesli: true })');
      await d.ilerlet(sn * 1000);
      const de = j(t, 'window.__de.concat(window.__soz || [])'),
        son = j(t, 'window.__de').pop() || '';
      dogrula(ne ? ne.test(son) : !son, '"' + soz + '": ' + JSON.stringify(de.slice(-4)));
      dogrula(hal() === h, '"' + soz + '" sonrası: ' + hal() + ', beklenen ' + h);
    };
    const konum = m => t.konumVer(yer(DUZ, m).ll, { sp: 0 });
    // yola çıkmadan: hazır güzergahın yolu ve süresi; ileride yapılacak iş intikali başlatmaz
    await sor('ne kadar sürer', /^İntikal başlamadı\. Kocapınar – Tepeören 103 kilometre, yaklaşık .+ sürer\.$/, '');
    for (const x of [
      'akşam yola çıkıyoruz',
      'yola çıkacağız',
      "yarın Batı'ya hareket ediyoruz",
      '8’de yola çıkıyoruz',
      "saat sekizde Batı'ya yola çıkıyoruz",
      '8’de intikali başlat',
      'yarın dönüşü başlat',
      "8'de Tepeören'e konvoy kur"
    ])
      await sor(x, /^Hareket edince “yola çık” deyin\.$/, '');
    await sor('dün yola çıktık', /^İntikali başlatmak için “yola çık” deyin\.$/, '');
    // sesle istenen yol tarifi: süresi okunur, başlasın mı diye sorulur
    const SORU = /^Batı, otoyoldan 1\d\d kilometre, 1 saat .+\. Varış saat \d\d\.\d\d\. Yol tarifi başlasın mı\?$/;
    await sor("Batı'ya yol tarifi", SORU, 'tarif ekranı soru', 10);
    // koşullu "evet" evet değildir: soru yinelenir
    for (const x of ['tamam ama sonra', 'evet on dakika sonra']) await sor(x, SORU, 'tarif ekranı soru');
    await sor('hayır', /^Tamam, yapmıyorum\.$/, 'tarif ekranı');
    await sor('ne zaman varırım', /^Batı 1\d\d kilometre, yaklaşık .+ sürer\. Şimdi çıkılırsa varış saat \d\d\.\d\d\.$/, 'tarif ekranı');
    await sor('yola çık', null, 'tarif', 5);
    dogrula(j(t, 'window.__soz').includes('Yol tarifi başladı.'), 'başladığı söylenmeli: ' + j(t, 'window.__soz'));
    await sur(d, t, DUZ, { a: 12000, hiz: 25, adim: 5 });
    const KALAN = /^Batı varış noktasına (9\d|1\d\d) kilometre yol kaldı\. Tahmini varış saat \d\d\.\d\d, yaklaşık .+ sonra\.$/;
    for (const x of ['ne zaman varırım', 'ne kadar kaldı', 'kaç dakika kaldı', 'sıradaki nokta', "Batı'ya ne kadar kaldı"])
      await sor(x, KALAN, 'tarif');
    await sor('nereden döneceğim', /^D999 üzerinde \d+ kilometre devam edin\. Sonra sağa dönün\.$/, 'tarif');
    await sor('yola çık', /^Yol tarifi zaten sürüyor\. İntikal için “intikali başlat” deyin\.$/, 'tarif');
    for (const x of ['yönlendirmeyi kapatma', 'navigasyonu iptal etme']) await sor(x, /^Tamam, yapmıyorum\.$/, 'tarif');
    await sor('varınca yol tarifini bitir', /^Yol tarifi varınca kendiliğinden biter\./, 'tarif');
    await sor('bitir', /^Yol tarifi kapatıldı\.$/, '');
    // sesle sorulan en yakın yer: adı ve yolu söylenir, başlasın mı diye sorulur; intikal yokken "yolculuğu bitir" yol tarifini bitirir
    t.e(
      'katBul = async () => ({ yol: null, L: [' +
        JSON.stringify({ ad: 'Orta Devlet Hastanesi', ll: [ESKI_ENLEM, 33.9], uz: 34000 }) +
        '] })'
    );
    konum(12000);
    await sor('en yakın hastane', /^Orta Devlet Hastanesi 39 kilometre, .+\. Yol tarifi başlasın mı\?$/, 'tarif ekranı soru', 12);
    dogrula(
      j(t, 'window.__de').some(x => /^En yakın hastane: Orta Devlet Hastanesi, kuş uçuşu 34 kilometre uzakta\.$/.test(x)),
      'en yakın yer: ' + j(t, 'window.__de')
    );
    await sor('evet', null, 'tarif', 5);
    await sor('yolculuğu bitir', /^Yol tarifi kapatıldı\.$/, '');
    // varışı söylenen hızlı konvoy; o ekrandayken "intikali başlat" ekrandaki konvoyu kurar
    konum(12000);
    await sor(
      "Orta'ya yola çıkıyoruz",
      /^Orta 39 kilometre, .+ dakika\. Varış saat \d\d\.\d\d\. Yola çıkılsın mı\?$/,
      'konvoy ekranı soru',
      10
    );
    await sor('hayır', /^Tamam, yapmıyorum\.$/, 'konvoy ekranı');
    // varışı düzelten söz ekrandaki konvoyu başlatmaz: söylenen yer yüklü güzergahın varışıdır, o intikal başlar
    for (const x of ["Tepeören'e yola çık", "hayır, Tepeören'e yola çık"]) {
      konum(12000);
      await sor("Orta'ya yola çıkıyoruz", /Yola çıkılsın mı\?$/, 'konvoy ekranı soru', 10);
      await sor(x, /^Kocapınar – Tepeören intikali başlatılacak\. Vazgeçmek için/, 'konvoy ekranı');
      t.e('asBekleIptal()');
      await d.ilerlet(8000);
      dogrula(hal() === 'konvoy ekranı', x + ', iptal: ' + hal());
    }
    konum(12000);
    await sor('intikali başlat', /^Konvoy kuruluyor\.$/, 'konvoy ekranı', 10);
    dogrula((t.oku('it_hizli') || {}).var === 'Orta', 'konvoy ekrandaki varışa kurulmalı: ' + JSON.stringify(t.oku('it_hizli')));
    hatasiz(t);
    // yoldaki intikalde: ileride adı geçen yere "hareket ediyoruz" yeni konvoy değildir; molada söylenirse mola biter
    const { d: e, A } = await kur({ noktalar: [UCLAR[0], ILICA, UCLAR[1]] });
    await yolaCik(e, A);
    await sur(e, A, DUZ, { a: 10000, hiz: 25, adim: 5 });
    A.e('window.__de = []; { const o = asKonus; asKonus = (m, ...a) => { window.__de.push(m); return o(m, ...a); }; }');
    const de = async soz => {
      A.e('window.__de = []; void asIsle(' + JSON.stringify(soz) + ', { sesli: true })');
      await e.ilerlet(4000);
      return j(A, 'window.__de').pop();
    };
    let c = await de(A.e('ad(1)') + '’a hareket ediyoruz');
    dogrula(c === 'İntikal zaten sürüyor.' && !A.e('YT.acik'), 'güzergahtaki yer yeni konvoy değildir: ' + c);
    // intikal sürerken başka yere yol tarifi: "yol tarifini başlat" yeni bir iş açmaz, "yol tarifini bitir" intikali bitirmez
    A.konumVer(yer(DUZ, 10000).ll, { sp: 0 });
    A.e('ytAc(' + JSON.stringify({ ad: 'Orta', ll: [ESKI_ENLEM, 33.9] }) + ')');
    await e.ilerlet(8000);
    A.e('ytNavBasla()');
    await e.ilerlet(2000);
    c = await de('yol tarifini başlat');
    dogrula(c === 'Yol tarifi zaten sürüyor.' && A.e('YT.nav && watchId != null'), 'ikisi birlikte sürerken: ' + c);
    c = await de('yolculuğu bitir');
    dogrula(c === 'Yol tarifi kapatıldı.' && A.e('!YT.nav && watchId != null'), 'intikal sürmeli: ' + c);
    A.konumVer(yer(DUZ, 10000).ll, { sp: 0 });
    await e.ilerlet(60000);
    await de('mola ver');
    await e.ilerlet(300000);
    dogrula(A.e('!!yolMola()'), 'mola sürmeli');
    c = await de('Batı’ya doğru hareket ediyoruz');
    dogrula(/^Mola sona erdi, saat/.test(c) && !A.e('yolMola()') && !A.e('YT.acik'), 'molada "hareket ediyoruz": ' + c);
    hatasiz(A);
    return 'yol tarifi ve hızlı konvoy sesle başlar, sorulur, biter; "akşam yola çıkıyoruz" hiçbir şeyi başlatmaz; molada "hareket ediyoruz" molayı bitirir';
  },

  async vazgec() {
    const { d, A, Z } = await kur({ n: null }),
      yol = t => t.e('[yon, ORD.map((_, i) => ad(i)).join("–"), arsivMi(), store.get("it_yon"), store.get("it_arsiv")].join(" ")'),
      izleme = () => Z.e('[!!CS.izle, anaYolDurum(), store.get("it_izleBirak"), store.get("it_izleHep")].join(" ")'),
      DONUS = /^Tepeören – Kocapınar intikali başlatılacak\. Vazgeçmek için İptal düğmesine dokunun\.$/,
      ayni = (ne, once, sonra) => dogrula(once === sonra, ne + ': önce ' + once + ', sonra ' + sonra);
    [A, Z].forEach(sesliKur);
    let once = yol(A),
      de = await soyle(d, A, 'dönüşü başlat');
    dogrula(DONUS.test(de.join()), 'geri sayım dönüşün uçlarını söylemeli: ' + de);
    A.e('asBekleIptal()');
    await d.ilerlet(8000);
    ayni('"dönüşü başlat" iptal edildi', once, yol(A));
    dogrula(A.e('watchId == null'), 'iptal edilen intikal başlamamalı');

    // konvoyu izleyen komutan "yola çık" dedi, çıkan soruya "hayır": izleme sürer
    await yolaCik(d, A);
    await sur(d, A, DUZ, { a: 20000, ...CABUK });
    once = izleme();
    dogrula(/^true birak /.test(once), 'komutan izliyor olmalı: ' + once);
    const cik = async () => {
      Z.konum.son = null;
      const de = await soyle(d, Z, 'yola çık', 10);
      dogrula(
        /^Konvoy izlemesi kapanacak, Kocapınar – Tepeören intikali başlatılacak\./.test(de[0]) &&
          /^Konvoyu başka telefon yürütüyor\./.test(de[1]),
        'izlerken "yola çık": ' + JSON.stringify(de)
      );
    };
    await cik();
    de = await soyle(d, Z, 'hayır');
    dogrula(de.join() === 'Tamam, yapmıyorum.', '"hayır": ' + de);
    ayni('soruya "hayır"', once, izleme());
    // "evet" dedi, telefonunda konum kapalı: "başladı" denmez, yürüten sürer, izleme geri gelir
    konumReddi(Z, 80);
    await cik();
    de = await soyle(d, Z, 'evet', 6);
    dogrula(/^İntikal başlamadı: telefonun konumu kapalı\./.test(de.join()), 'konum kapalıyken: ' + de);
    ayni('konum kapalı', once, izleme());
    await sur(d, A, DUZ, { dan: 20270, a: 35000, ...CABUK });
    await d.ilerlet(9000);
    dogrula(
      A.e('watchId != null') && Z.e('!!CS.izle') && Math.abs(Z.e('prog') - 35000) < 1500,
      'yürüten sürmeli, komutan görmeli: ' + A.e('watchId') + ', ' + Z.e('prog')
    );

    // varınca (takip daha açık) ve sonra (biten intikalin görünümünde) "dönüşü başlat"
    await sur(d, A, DUZ, { dan: 35270, ...CABUK });
    const bekle = async sn => {
      for (let i = 0; i < sn; i += 30) {
        A.konumVer(BATI, { sp: 0 });
        await d.ilerlet(30000);
      }
    };
    de = await soyle(d, A, 'yola çık');
    dogrula(/^Varış noktasına ulaşıldı\. Dönüş için “dönüşü başlat” deyin\.$/.test(de.join()), 'varınca "yola çık": ' + de);
    for (const sn of [30, 1800]) {
      await bekle(sn);
      once = yol(A) + A.e('watchId != null');
      de = await soyle(d, A, 'dönüşü başlat');
      dogrula(DONUS.test(de.join()), sn + ' sn sonra: ' + de);
      A.e('asBekleIptal()');
      await d.ilerlet(8000);
      ayni('varıştan ' + sn + ' sn sonra iptal', once, yol(A) + A.e('watchId != null'));
    }
    dogrula(A.e('arsivMi()'), 'yarım saat sonra biten intikalin görünümü açık olmalı');
    A.e('window.__de = []; void asIsle("dönüşü başlat", { sesli: true })');
    const D = cizgi([BATI, DOGU]);
    await d.ilerlet(4000);
    await sur(d, A, D, { a: 20000, ...CABUK });
    de = j(A, 'window.__de');
    dogrula(DONUS.test(de[0]) && /^İntikal başladı/.test(de[1]), 'dönüş başlamalı: ' + JSON.stringify(de));
    await d.ilerlet(9000);
    for (const t of [A, Z])
      dogrula(t.e('yon') === 'D' && Math.abs(t.e('prog') - 20000) < 1500, t.ad + ' dönüşte: ' + t.e('yon + " " + prog'));

    // yolda durdurulmuş intikal, telefon üç saat sonra yeniden çıkışta: "yola çık" sorar, cevaba göre sürer ya da yeniden başlar
    A.e('startStop()');
    await d.ilerlet(5000);
    for (const [cevap, olur] of [
      ['evet', /^Önceki intikal yarım kalmış\..* Yeni intikal ya da öncekini sürdür\?$/],
      ['öncekini sürdür', /^İntikal kaldığı yerden sürüyor\. İyi yolculuklar\.$/],
      ['yeni intikal', /^İntikal başladı\. İyi yolculuklar\.$/]
    ]) {
      if (!A.e('!!AS.onay')) {
        if (A.e('watchId != null')) A.e('startStop()');
        for (let i = 0; i < 18; i++) await d.ilerlet(600000);
        A.konumVer(BATI, { sp: 0 });
        await d.ilerlet(3000);
        A.konumVer(BATI, { sp: 0 });
        await soyle(d, A, 'yola çık');
      }
      const n = A.e('EV.length');
      A.e('window.__de = []; void asIsle(' + JSON.stringify(cevap) + ', { sesli: true })');
      for (let i = 0; i < 5; i++) {
        await d.ilerlet(1000);
        A.konumVer(BATI, { sp: 0 });
      }
      de = j(A, 'window.__de');
      dogrula(olur.test(de.join()), 'yarım kalan intikal, "' + cevap + '": ' + de);
      if (cevap !== 'evet')
        dogrula(
          A.e('watchId != null') && (cevap[0] === 'y' ? A.e('EV.length') === 0 : A.e('EV.length') === n && n > 0),
          cevap + ': kayıtlar'
        );
    }
    hatasiz(A, Z);
    return 'iptal ve "hayır" yönü, biten intikali, izlenen konvoyu bozmaz; konum kapalıysa intikal başladı denmez; varınca dönüş sesle başlar';
  },

  async devral() {
    // komutan izlemeyi bırakıp "Yola çık"a basıyor, takibi bu telefona alıyor. red: izin penceresinde 15 sn sonra "İzin Verme"; geç: konum 40 sn
    // sonra geliyor (o arada uygulama arkaya da gidiyor)
    for (const ne of ['red', 'geç']) {
      const { d, A, Z } = await kur({ noktalar: [UCLAR[0], ILICA, UCLAR[1]] }),
        N = cizgi([DOGU, ILICA.slice(4, 6)]).top;
      await yolaCik(d, A);
      await sur(d, A, DUZ, { a: N - 3500, ...CABUK });
      // komutanın telefonu konvoyun son yerini az önce okumuş olmalı: yayını o yerle gidiyordu
      await sur(d, A, DUZ, { dan: N - 3500, a: N - 1500, hiz: 25, adim: 10 });
      dogrula(Z.e('CS.izle && !!lastFix'), 'komutan izliyor olmalı');
      Z.e("$('bIzle').click()");
      if (ne === 'red') konumReddi(Z, 15000);
      else Z.konum.son = null;
      void Z.e('startStop({ elle: 1 })');
      await sur(d, A, DUZ, { dan: N - 1500, a: N - 1200, hiz: 25, adim: 5 });
      Z.e('arkaPlanBildir()');
      await sur(d, A, DUZ, { dan: N - 1200, a: N + 300, hiz: 25, adim: 5 }); // yürüten noktayı geçti
      dogrula(A.e('watchId != null'), ne + ': devralan konum almadan yürütenin takibi kapandı: ' + yazilar(A).slice(-2));
      if (ne === 'geç') Z.konumVer(yer(DUZ, N + 300).ll, { sp: 25 });
      for (let m = N + 400; m < N + 4000; m += 250) {
        A.konumVer(yer(DUZ, m).ll, { sp: 25 });
        if (ne === 'geç') Z.konumVer(yer(DUZ, m).ll, { sp: 25 });
        await d.ilerlet(10000);
      }
      const hal = t => t.e('(watchId != null) + " " + !!CS.izle');
      dogrula(
        hal(A) + ' ' + hal(Z) === (ne === 'red' ? 'true false false false' : 'false true true false'),
        ne + ': takip, izleme (yürüten, komutan): ' + hal(A) + ' ' + hal(Z)
      );
      dogrula(A.e('AR.w == null'), ne + ': takibi aynı araçtaki telefona bırakan ayrı araç olmamalı');
      if (ne === 'geç') {
        const saat = t => t.e('((EV.find(e => e.k === 1 && e.t !== "mx") || {}).ts || 0)');
        dogrula(saat(Z) && Math.abs(saat(Z) - saat(A)) < 60000, 'arada geçilen nokta: ' + new Date(saat(A)) + ', ' + new Date(saat(Z)));
      }
      hatasiz(A, Z);
    }
    return 'devir ilk konumla olur: izin verilmezse yürüten sürdürür, konum geç gelirse aradaki geçişler de alınır';
  },

  async molayeri() {
    const { d, A, Z } = await kur(),
      AD = 'Opet · Dereköy';
    await yolaCik(d, A);
    await sur(d, A, DUZ, { a: 8000, hiz: 20, adim: 5 });
    // konvoya katılan araç iki kilometre geriden gelir: uzaklıklar kendi yerine göredir
    const B = d.ac('katılan', {
        profil: KISILER.surucu,
        konum: yer(DUZ, 6000).ll,
        depo: { it_arac: { plaka: '000 777', tip: 'Transit', tur: 'konvoy' }, it_izle: 0 }
      }),
      her = m => {
        const y = yer(DUZ, Math.max(0, m - 2000));
        B.konumVer(y.ll, { sp: 20, yon: y.yon });
      },
      git = (dan, a, adim = 2) => sur(d, A, DUZ, { dan, a, hiz: 20, adim, her });
    await d.ilerlet(6000);
    await B.e('aracBasla()');
    await git(8000, 9000);
    // güzergahı düzenleme bölümü kapalı olan sürücü mola yeri de bildirmez; yürüten ve komutan bildirir
    const yetki = [A, Z, B].map(
      t => +t.e('(() => { const b = $("bDuzenle"), h = b.hidden; b.hidden = true; const y = myYetki(); b.hidden = h; return y; })()')
    );
    dogrula(Z.e('!!CS.izle') && String(yetki) === '1,1,0', 'mola yerini kim bildirir (yürüten, komutan, sürücü): ' + yetki);
    A.e('window.__bil = []; { const o = bildirimGonder; bildirimGonder = (m, k) => { window.__bil.push(m); return o(m, k); }; }');
    dogrula((await molaYeri(d, Z, yaninda(20000, 80), AD)) === 1, 'bildirim gitmeli: ' + yazilar(Z));
    dogrula(
      molaYerim(Z) === AD + '|20|11|sağda' && /^11 km \/ Opet · Dereköy \/ mola$/.test(bantta(Z)),
      'bildiren komutanda hemen görünmeli: ' + molaYerim(Z) + ' · ' + bantta(Z)
    );
    await git(9000, 10000);
    dogrula(
      molaYerim(A) === AD + '|20|10|sağda' && molaYerim(B) === AD + '|20|12|sağda',
      'yürüten ' + molaYerim(A) + ', katılan ' + molaYerim(B)
    );
    for (const [t, km] of [
      [A, 10],
      [B, 12]
    ]) {
      dogrula(bantta(t) === km + ' km / ' + AD + ' / mola', t.ad + ' bandı: ' + bantta(t));
      t.e('document.body.classList.remove("panel-kucuk"); noktaListYaz()');
      const L_ = t.e('$("noktaList").innerHTML.replace(/<[^>]*>/g, " ")').replace(/\s+/g, ' ');
      dogrula(/Kocapınar.*Mola Opet · Dereköy ~\d\d\.\d\d.*Tepeören/.test(L_), t.ad + ' listesi: ' + L_);
      const soz = j(t, 'window.__soz').filter(x => /mola yeri/i.test(x));
      dogrula(soz.length === 1 && /^Konvoyun mola yeri, Opet, Dereköy\. 1[0-3] km ileride$/.test(soz[0]), t.ad + ' haberi: ' + soz);
      t.e('window.__soz = []');
    }
    dogrula(
      !j(Z, 'window.__soz || []').some(x => /mola yeri/i.test(x)),
      'bildiren telefon kendi haberini okumaz: ' + j(Z, 'window.__soz || []')
    );
    // yaklaşırken üç söz, orada iki dakika durunca mola: "duraklama" değil, verilmiş moladır
    const YAKIN = ['5 kilometre sonra mola yeri, Opet, Dereköy', '1 kilometre sonra mola yeri', 'Mola yeri az ileride, sağda'],
      dedi = t => j(t, 'window.__soz').filter(x => /mola yeri/i.test(x));
    await git(10000, 20000);
    dogrula(String(dedi(A)) === String(YAKIN) && dedi(B).length === 1, 'yaklaşırken: ' + dedi(A) + ' · katılan: ' + dedi(B));
    for (let m = 18000; m <= 20000; m += 40) {
      A.konumVer(yaninda(20000, 80), { sp: 0 });
      B.konumVer(yer(DUZ, m).ll, { sp: 20, yon: 270 });
      await d.ilerlet(2000);
    }
    dogrula(String(dedi(B)) === String(YAKIN), 'katılan araç kendi yerine göre duyar: ' + dedi(B));
    const dur = async sn => {
      for (let i = 0; i < sn; i += 10) {
        A.konumVer(yaninda(20000, 80), { sp: 0 });
        B.konumVer(yaninda(20000, 60), { sp: 0 });
        await d.ilerlet(10000);
      }
    };
    await dur(60);
    const mola = t => j(t, 'EV.filter(e => e.t === "mx").map(e => [e.oto || 0, e.bit ? 1 : 0])');
    dogrula(JSON.stringify(mola(A)) === '[[0,0]]' && A.e('!!yolMola()'), 'iki dakika durunca mola başlamalı: ' + JSON.stringify(mola(A)));
    dogrula(
      j(A, 'window.__bil').some(x => /^Konvoy saat \d\d\.\d\d’\S+ .* mola vermiştir\.$/.test(x)),
      '"duraklama" değil "mola" bildirilmeli: ' + j(A, 'window.__bil')
    );
    dogrula(/^Molada \//.test(bantta(A)) && /^Molada \//.test(bantta(Z)), 'bant molada: ' + bantta(A) + ' · ' + bantta(Z));
    // kalkınca iş bitmiştir: iki telefonda da kalkar
    await git(20000, 24000, 5);
    for (const t of [A, Z, B])
      dogrula(molaYerim(t) === 'yok' && !/ mola$/.test(bantta(t)), t.ad + ': moladan sonra ' + molaYerim(t) + ' · ' + bantta(t));
    dogrula(JSON.stringify(mola(A)) === '[[0,1]]', 'mola kapanmalı: ' + JSON.stringify(mola(A)));
    // son moladan iki buçuk saat sonra mola önerilir; önde tesis varsa oradan seçilir, mola yeri bildirilmişse önerilmez
    A.e('{ const o = raporVeri; raporVeri = () => Object.assign({}, o(), { ml: [{ bit: Date.now() - 2.5 * 3600e3 }], t0: 0 }); }');
    const oneri = (ne, beklenen) => {
      const x = A.e('onerHesap().filter(x => /mola/.test(x.ad)).map(x => [x.ad, x.alt, x.m].join(" / ")).join(" | ")');
      dogrula(x === beklenen, ne + ' öneri: ' + x + ', beklenen ' + beklenen);
    };
    oneri(
      'yer listesi yokken',
      '2 saattir mola verilmedi / Mola önerilir · başlatmak için dokunun / 2 saattir mola verilmedi · mola önerilir'
    );
    A.e(
      'POI.K.set(guzYol().im, [{ tur: "services", ad: "Örnek Dinlenme Tesisi", ll: ' +
        JSON.stringify(yaninda(36000, 80)) +
        ', d: guzYol().a + 12000, off: 80 }])'
    );
    oneri(
      'önde tesis varken',
      '2 saattir mola verilmedi / Önünüzdeki tesislerden seçin / 2 saattir mola verilmedi · Örnek Dinlenme Tesisi 12 km ileride'
    );
    await molaYeri(d, A, yaninda(36000, 80), 'Örnek Dinlenme Tesisi');
    oneri('mola yeri bildirilince', '');
    hatasiz(A, Z, B);
    return 'bildirilen mola yeri bütün telefonlarda bantta, listede ve seste; katılan araç kendi yerine göre; iki dakika durunca mola; öneri';
  },

  async molakalkar() {
    // yola çıkmadan bildirilir; yürüten değiştirir; elle kaldırılır
    let { d, A, Z } = await kur();
    await molaYeri(d, Z, yaninda(30000, 50), 'Yeşiltepe Tesisi');
    await d.ilerlet(60000);
    dogrula(molaYerim(A) === 'Yeşiltepe Tesisi|30|30|sağda', 'yola çıkmadan bildirilen: ' + molaYerim(A));
    await yolaCik(d, A);
    await sur(d, A, DUZ, { a: 3000, ...CABUK });
    dogrula(molaYerim(A) === 'Yeşiltepe Tesisi|30|27|sağda', 'yola çıkınca durmalı: ' + molaYerim(A));
    await molaYeri(d, A, yaninda(40000, -60), 'Karataş Tesisi');
    await d.ilerlet(20000);
    for (const t of [A, Z])
      dogrula(/^Karataş Tesisi\|40\|3[67]\|solda$/.test(molaYerim(t)), t.ad + ': son bildirilen geçerlidir: ' + molaYerim(t));
    await molaYeri(d, Z, yaninda(40000, -60), 'Karataş Tesisi', 1);
    await sur(d, A, DUZ, { dan: 3000, a: 5000, ...CABUK });
    for (const t of [A, Z]) dogrula(molaYerim(t) === 'yok', t.ad + ': kaldırılınca ' + molaYerim(t));
    dogrula(j(A, 'window.__soz').includes('Mola yeri kaldırıldı'), 'kaldırıldığı söylenmeli: ' + j(A, 'window.__soz').slice(-3));

    // durmadan geçilen yer kalkar; uygulama kapanıp açılsa da sıradaki durur
    await molaYeri(d, A, yaninda(12000, 60), 'Dereköy Tesisi');
    await sur(d, A, DUZ, { dan: 5000, a: 12700, hiz: 25, adim: 5 });
    dogrula(molaYerim(A) === 'yok' && / varış$/.test(bantta(A)), 'geçilen yer: ' + molaYerim(A) + ' · ' + bantta(A));
    await molaYeri(d, A, yaninda(40000, 1200), 'Kuyubaşı');
    A = await d.yenile(A);
    await d.ilerlet(6000);
    await sur(d, A, DUZ, { dan: 12700, a: 14000, hiz: 25, adim: 5 });
    dogrula(molaYerim(A) === 'Kuyubaşı|40|26|sağda', 'yeniden açılan uygulamada: ' + molaYerim(A));

    // çekim yokken bildirilen, sırada bekler: bu telefonda hemen, öbürlerinde bağlantı gelince; o arada yazılan daha yeniyse o geçerlidir
    A.o.cevrim = false;
    const gitti = molaYeri(d, A, yaninda(50000, 40), 'Birinci');
    dogrula((await gitti) === 2 && molaYerim(A).startsWith('Birinci|50'), 'çekim yokken: ' + (await gitti) + ' ' + molaYerim(A));
    dogrula(/bağlantı gelince konvoya bildirilecek$/.test(yazilar(A).pop()), '"bildirildi" denmemeli: ' + yazilar(A).pop());
    for (let i = 0; i < 5; i++) {
      A.konumVer(yer(DUZ, 14000).ll, { sp: 0 });
      await d.ilerlet(40000);
    }
    await molaYeri(d, Z, yaninda(60000, 40), 'İkinci');
    A.o.cevrim = true;
    A.e('window.dispatchEvent(new Event("online"))');
    await sur(d, A, DUZ, { dan: 14000, a: 18000, hiz: 25, adim: 10 });
    for (const t of [A, Z]) dogrula(molaYerim(t).startsWith('İkinci|60'), t.ad + ': sonra yazılan geçerlidir: ' + molaYerim(t));
    const okunan = (t, rx) => j(t, 'window.__soz || []').filter(x => rx.test(x));
    dogrula(!okunan(Z, /Birinci/).length, 'geç gelen eski bildirim, konvoyun mola yeri diye okunmamalı: ' + okunan(Z, /Birinci/));

    // çekim yokken eskisini kaldırmak, o arada bildirilen yenisini kaldırmaz; geç gelen kaldırma mola yeri gibi okunmaz
    A.o.cevrim = false;
    await d.ilerlet(30000);
    await molaYeri(d, Z, yaninda(70000, 40), 'Üçüncü');
    for (let i = 0; i < 4; i++) {
      A.konumVer(yer(DUZ, 18000).ll, { sp: 0 });
      await d.ilerlet(40000);
    }
    Z.e('window.__soz = []; 0');
    await molaYeri(d, A, yaninda(60000, 40), 'İkinci', 1);
    for (let i = 0; i < 4; i++) {
      A.konumVer(yer(DUZ, 18000).ll, { sp: 0 });
      await d.ilerlet(40000);
    }
    A.o.cevrim = true;
    A.e('window.dispatchEvent(new Event("online"))');
    await sur(d, A, DUZ, { dan: 18000, a: 22000, hiz: 25, adim: 10 });
    for (const t of [A, Z])
      dogrula(molaYerim(t).startsWith('Üçüncü|70'), t.ad + ': geç gelen kaldırma yenisini kaldırmaz: ' + molaYerim(t));
    dogrula(!okunan(Z, /İkinci|kaldırıldı/).length, 'geç gelen kaldırma okunmamalı: ' + okunan(Z, /İkinci|kaldırıldı/));

    // varınca kalkar; dönüşte gidişinki görünmez, dönüşte bildirilen dönüşündür
    await sur(d, A, DUZ, { dan: 22000, ...CABUK });
    for (let i = 0; i < 4; i++) {
      A.konumVer(BATI, { sp: 0 });
      await d.ilerlet(10000);
    }
    for (const t of [A, Z]) dogrula(t.e('varisVar()') && molaYerim(t) === 'yok', t.ad + ': varınca ' + molaYerim(t));
    if (A.e('watchId != null')) A.e('startStop()');
    await d.ilerlet(20000);
    A.konumVer(BATI, { sp: 0 });
    A.e("yonSec('D')");
    await d.ilerlet(4000);
    A.konumVer(BATI, { sp: 0 });
    await yolaCik(d, A);
    const D = cizgi([BATI, DOGU]);
    await sur(d, A, D, { a: 3000, hiz: 25, adim: 10 });
    for (const t of [A, Z]) dogrula(t.e('yon') === 'D' && molaYerim(t) === 'yok', t.ad + ' dönüşte: ' + t.e('yon') + ' ' + molaYerim(t));
    await molaYeri(d, Z, yaninda(60000, 40), 'Taşköprü Tesisi');
    await d.ilerlet(20000);
    for (const t of [A, Z]) dogrula(/^Taşköprü Tesisi\|43\|40\|solda$/.test(molaYerim(t)), t.ad + ' dönüşünki: ' + molaYerim(t));
    hatasiz(A, Z);
    return 'elle, geçilince, varınca ve dönüşte kalkar; çekimsiz bildirilen bekler, sonra yazılan geçerlidir';
  },

  async ugra() {
    // yola çıkmadan ve kalkışta "mola yeri nerede": güzergahta işaretli durak söylenir
    for (const [noktalar, ne] of [
      [
        [UCLAR[0], [...ILICA.slice(0, 6), 1], UCLAR[1]],
        /^Sıradaki mola yeri YKN-2 Ilıca; 4\d kilometre kaldı, tahmini varış saat \d\d\.\d\d\.$/
      ],
      [UCLAR, /^Güzergahta mola yeri işaretli değil\.$/]
    ]) {
      const { d, A } = await kur({ noktalar, komutan: 0 });
      sesliKur(A);
      for (const yolda of [0, 1]) {
        if (yolda) await yolaCik(d, A);
        A.konumVer(DOGU, { sp: 0 });
        const de = (await soyle(d, A, 'mola yeri nerede', 4)).join('|');
        dogrula(ne.test(de), (yolda ? 'kalkışta' : 'yola çıkmadan') + ' "mola yeri nerede": ' + de);
      }
    }
    const { d, A, Z } = await kur(),
      yol = { m: 20000 };
    for (const t of [A, Z]) {
      yerKur(t);
      sesliKur(t);
    }
    await yolaCik(d, A);
    await sur(d, A, DUZ, { a: 20000, ...CABUK });
    // söz söylenir; dedikleri ne'ye uymalı, sonra ekrandaki soru s, iki telefondaki mola yeri y olmalı
    const sor = async (t, soz, ne, s = '', y = null, sn) => {
      const de =
        t === A ? await giderkenSoyle(d, A, soz, yol, sn) : (await soyle(d, t, soz, sn || 4)).filter(x => !/aranıyor…$/.test(x)).join('|');
      dogrula(ne.test(de), t.ad + ' "' + soz + '": ' + de);
      dogrula(asSoru(t) === s, t.ad + ' "' + soz + '" sonrası soru: ' + asSoru(t) + ', beklenen ' + s);
      if (y == null) return;
      for (let i = 0; i < 20 && t !== A; i++) await d.ilerlet(1000);
      await sur(d, A, DUZ, { dan: yol.m, a: (yol.m += 500), hiz: 25, adim: 1 });
      for (const x of [A, Z])
        dogrula(molaYerim(x).split('|')[0] === y, x.ad + ', "' + soz + '" sonrası mola yeri: ' + molaYerim(x) + ', beklenen ' + y);
    };
    const BILDIR = 'Bildir|Vazgeç';
    // yeri uygulama önerir; beğenilmezse sıradaki tesis
    await sor(
      A,
      'nerede mola verelim',
      /^Örnek Dinlenme Tesisi, 10 kilometre ileride, varış saat \d\d\.\d\d\. Mola yeri olarak konvoya bildirilsin mi\?$/,
      BILDIR
    );
    await sor(A, 'başka yer öner', /^Tepe Tesisleri, 42 kilometre ileride, .* bildirilsin mi\?$/, BILDIR);
    // sorunun üstüne başka yer söylenirse o yer: "olsun" soruya evet sayılmaz
    await sor(
      A,
      'Opet olsun',
      /^Mola yeri Opet, Kuyubaşı, 2\d kilometre ileride\. Konvoya bildirilecek\. Vazgeçmek için/,
      'sayım',
      null,
      2
    );
    await sor(A, 'Opet değil Shell olsun', /^Mola yeri Shell, Karataş, \d.* Konvoya bildirilecek\. Vazgeçmek için/, 'sayım', null, 2);
    await sor(A, 'vazgeç', /^İptal edildi\.$/, '', 'yok');
    // yeri söylenen mola: beş saniyelik geri sayım, iptal edilmezse bildirilir
    await sor(
      A,
      "Opet'te mola verelim",
      /^Mola yeri Opet, Kuyubaşı, 2[45] kilometre ileride\. Konvoya bildirilecek\. Vazgeçmek için/,
      'sayım',
      null,
      2
    );
    await sor(A, 'iptal', /^İptal edildi\.$/, '', 'yok');
    await sor(A, "Shell'e uğrayalım", /^Shell, Karataş, \d(,\d)? kilometre ileride, varış .*bildirilsin mi\?$/, BILDIR);
    await sor(A, 'evet', /^Mola yeri konvoya bildirildi\.$/, '', 'Shell · Karataş');
    for (const t of [A, Z])
      await sor(t, 'mola yeri nerede', /^Mola yeri Shell, Karataş, \d.* ileride, sağda; varış saat \d\d\.\d\d\. Henüz mola verilmedi\.$/);
    // bildirimin koordinatı okunmaz
    await sor(Z, 'son mesajı oku', /^Son mesajlar\. (?!.*(konum|\d{2}\.\d{5})).*MOLA YERİ: Shell · Karataş – /);
    // bildirilenin yerine başkası: sorulmaz, geri sayımla değişir
    await sor(
      A,
      "Shell yerine Opet'e uğrayalım",
      /^Mola yeri Opet, Kuyubaşı, .*bildirilecek\..*\|Mola yeri konvoya bildirildi\.$/,
      '',
      'Opet · Kuyubaşı',
      9
    );
    // komutanın telefonundan
    await sor(
      Z,
      'mola yeri Tepe Tesisleri olsun',
      /^Mola yeri Tepe Tesisleri, \d\d kilometre ileride\. Konvoya bildirilecek\..*\|Mola yeri konvoya bildirildi\.$/,
      '',
      'Tepe Tesisleri',
      9
    );
    // yol üstünde olmayan yer, varıştan sonraki saat, bilgi sorusu: mola yeri değişmez
    await sor(A, "Karaağaç'ta mola verelim", /^Karaağaç yolunuzdan 28 kilometre uzakta; mola yeri yolun üstünde olmalı\.$/);
    await sor(A, "8'de mola verelim", /^Ondan önce varılacak: varışa \d\d kilometre yol var\.$/);
    await sor(A, "Çınar Lokantası'na ne kadar var", /^Çınar Lokantası, 1\d kilometre ileride, varış saat \d\d\.\d\d\.$/);
    await sor(A, 'oraya kaçta varırız', /^Çınar Lokantası, 1\d kilometre ileride, varış/, '', 'Tepe Tesisleri');
    await sor(A, "Keskin'de mola verelim", /^Keskin bulunamadı\.$/);
    await sor(A, 'mola yerini kaldır', /^Mola yeri Tepe Tesisleri kaldırılacak\. .*\|Mola yeri kaldırıldı\.$/, '', 'yok', 9);
    // önerilen yer "orası olsun" ile de alınır; "burası" aracın bulunduğu yerdir
    await sor(A, 'nerede mola verelim', /^\S.* kilometre ileride, .* bildirilsin mi\?$/, BILDIR);
    const oneri = A.e('AU.son.ad');
    await sor(A, 'orası olsun', /^Mola yeri .* Konvoya bildirilecek\..*\|Mola yeri konvoya bildirildi\.$/, '', oneri, 9);
    await sor(Z, 'mola yerini kaldır', new RegExp('^Mola yeri .* kaldırılacak\\..*\\|Mola yeri kaldırıldı\\.$'), '', 'yok', 9);
    const burasi = yol.m;
    await sor(
      A,
      'mola yeri burası olsun',
      /^Mola yeri .*, hemen yanınızda\. Konvoya bildirilecek\..*\|Mola yeri konvoya bildirildi\.$/,
      '',
      null,
      9
    );
    // komutanın telefonu mesajları 15 saniyede bir okur
    for (let i = 0; i < 18; i++) {
      A.konumVer(yer(DUZ, yol.m).ll, { sp: 0 });
      await d.ilerlet(1000);
    }
    for (const t of [A, Z]) {
      const m = t.e('(x => (x && !x.kal ? yoldakiYer(guzYol(), x.ll).d : -1))(MY.x)');
      dogrula(Math.abs(m - burasi) < 400, t.ad + ' "mola yeri burası": ' + Math.round(m) + '. metre, araç ' + burasi + '. metredeydi');
    }
    hatasiz(A, Z);
    return 'önerir, sorar, geri sayar; yürüten ve komutan sesle bildirir, değiştirir, kaldırır; yol üstünde olmayan yer alınmaz';
  },

  async ugradurak() {
    const { d, A } = await kur({ komutan: 0 }),
      yol = { m: 20000 },
      dur = async n => {
        for (let i = 0; i < n; i++) {
          A.konumVer(yer(DUZ, yol.m).ll, { sp: 0 });
          await d.ilerlet(1000);
        }
      },
      noktalar = () => A.e('YT.n.slice(1, -1).map(x => x.ad).join(" > ")');
    yerKur(A);
    sesliKur(A);
    await dur(1);
    A.e('ytAc({ ad: "Taşköprü", ll: ' + JSON.stringify(yer(DUZ, 100000).ll) + ' })');
    await dur(8);
    A.e('ytSec(1)'); // eski yol
    await dur(4);
    let hiz = 0;
    const sor = async (soz, ne, s, n, sn = 7) => {
      const de = await giderkenSoyle(d, A, soz, yol, sn, hiz);
      dogrula(ne.test(de), '"' + soz + '": ' + de);
      dogrula(asSoru(A) === s, '"' + soz + '" sonrası soru: ' + asSoru(A) + ', beklenen ' + s);
      dogrula(noktalar() === n, '"' + soz + '" sonrası duraklar: ' + noktalar() + ', beklenen ' + n);
    };
    // hazırlanırken: durak eklenir, başlasın mı diye sorulur; yoldan uzak yer önce sorulur, varış saati söylenmez
    const EKLE = 'Durak ekle|Vazgeç',
      BASLA = 'Başla|Vazgeç';
    await sor(
      "Opet'e uğrayalım",
      /^Durak eklendi: Opet, Kuyubaşı\.\|Taşköprü 80 kilometre, .*Yol tarifi başlasın mı\?$/,
      BASLA,
      'Opet · Kuyubaşı'
    );
    await sor(
      "Karaağaç'a uğrayalım",
      /^Karaağaç, 13 kilometre ileride, yoldan 28 kilometre içeride\. Durak eklensin mi\?$/,
      EKLE,
      'Opet · Kuyubaşı'
    );
    await sor('evet', /^Durak eklendi: Karaağaç\.\|Taşköprü 9\d kilometre, /, BASLA, 'Karaağaç > Opet · Kuyubaşı');
    await sor("Karaağaç'tan vazgeç", /^Karaağaç durağı çıkarıldı\.$/, '', 'Opet · Kuyubaşı');
    // yolun ucunun çok ötesindeki yer "hemen yanınızda" değildir (yolun en yakın noktası bulunulan yer çıkıyordu)
    A.e('{ const o = asYerBul; asYerBul = async h => (/ku[sş][cç]al/i.test(h) ? { ad: "Kuşçalı", ll: [39.7, 41.2] } : o(h)); }');
    await sor("Kuşçalı'ya uğrayalım", /^Kuşçalı, yolunuzdan 5\d\d kilometre uzakta\. Durak eklensin mi\?$/, EKLE, 'Opet · Kuyubaşı');
    await sor('hayır', /^Tamam, yapmıyorum\.$/, '', 'Opet · Kuyubaşı');
    // giderken: "mola verelim" de duraktır (konvoy yok), yeni varış saati söylenir
    A.e('ytNavBasla(2)');
    hiz = 20;
    await giderkenSoyle(d, A, 'saat kaç', yol, 8, hiz);
    await sor(
      'nerede mola verelim',
      /^Örnek Dinlenme Tesisi, 9(,\d)? kilometre ileride, varış saat .*Durak eklensin mi\?$/,
      EKLE,
      'Opet · Kuyubaşı'
    );
    await sor(
      'evet',
      /^Durak eklendi: Örnek Dinlenme Tesisi\. Yeni varış saati \d\d\.\d\d\.$/,
      '',
      'Örnek Dinlenme Tesisi > Opet · Kuyubaşı'
    );
    await sor(
      'mola yeri nerede',
      /^Örnek Dinlenme Tesisi durağına [89](,\d)? kilometre yol kaldı\. /,
      '',
      'Örnek Dinlenme Tesisi > Opet · Kuyubaşı'
    );
    // durak başkasıyla değişir; yeni yer yolda yoksa eskisi kalır
    await sor(
      'Opet yerine Çınar Lokantası olsun',
      /^Durak değişti: Çınar Lokantası\. Yeni varış saati \d\d\.\d\d\.$/,
      '',
      'Örnek Dinlenme Tesisi > Çınar Lokantası'
    );
    await sor("Çınar Lokantası'ndan vazgeç Aytemiz'e uğrayalım", /^Aytemiz bulunamadı\.$/, '', 'Örnek Dinlenme Tesisi > Çınar Lokantası');
    await sor(
      "Çınar Lokantası'ndan vazgeç Opet'e uğrayalım",
      /^Durak değişti: Opet, Kuyubaşı\. Yeni varış saati \d\d\.\d\d\.$/,
      '',
      'Örnek Dinlenme Tesisi > Opet · Kuyubaşı'
    );
    // yalnız türü söylenince o türden durak çıkar; "mola yerini göster" durak eklemez
    const IKISI = 'Örnek Dinlenme Tesisi > Opet · Kuyubaşı';
    await sor('lokantaya uğramayalım', /^Tamam, uğranmayacak\.$/, '', IKISI);
    await sor('mola yerini göster', /./, '', IKISI);
    await sor('son durağı sil', /^Opet, Kuyubaşı durağı çıkarıldı\. Yeni varış saati /, '', 'Örnek Dinlenme Tesisi');
    await sor("Opet'e uğrayalım", /^Durak eklendi: Opet, Kuyubaşı\. Yeni varış saati /, '', IKISI);
    await sor('iki durağı da sil', /çıkarıldı\. Yeni varış saati /, '', '');
    await sor("Örnek Dinlenme Tesisi'ne uğrayalım", /^Durak eklendi: Örnek Dinlenme Tesisi\. /, '', 'Örnek Dinlenme Tesisi');
    await sor("Opet'e uğrayalım", /^Durak eklendi: Opet, Kuyubaşı\. /, '', IKISI);
    await sor('Opet durağını sil', /^Opet, Kuyubaşı durağı çıkarıldı\. Yeni varış saati /, '', 'Örnek Dinlenme Tesisi');
    await sor('durağı sil', /^Örnek Dinlenme Tesisi durağı çıkarıldı\. Yeni varış saati /, '', '');
    await sor('durağı sil', /^Yolda durak yok\.$/, '', '');
    dogrula(A.e('YT.nav && watchId == null'), 'yol tarifi sürmeli, intikal başlamamalı');
    hatasiz(A);
    return 'yol tarifinde aynı sözler durak ekler, çıkarır; giderken yeni varış saati söylenir';
  },

  async yolsec() {
    const { d, A } = await kur({ komutan: 0 }),
      yol = { m: 0 },
      sor = async (soz, ne, s, n, sn = 6) => {
        const de = await giderkenSoyle(d, A, soz, yol, sn, 0);
        dogrula(ne.test(de), '"' + soz + '": ' + de);
        dogrula(asSoru(A) === s, '"' + soz + '" sonrası soru: ' + asSoru(A) + ', beklenen ' + s);
        if (n) dogrula(A.e('YT.sec + 1') === n, '"' + soz + '" sonrası seçili yol: ' + A.e('YT.sec + 1') + ', beklenen ' + n);
      },
      BASLA = 'Başla|Vazgeç',
      ESKIDEN = /(^|\|)Batı, otoyolsuz 103 kilometre, .* Yol tarifi başlasın mı\?$/;
    yerKur(A);
    sesliKur(A);
    A.konumVer(DOGU, { sp: 0 });
    // yol yokken sorulmaz, yer istenir; yer ve yol birlikte de söylenir
    await sor('otoyola girmeyelim', /^(Önce gidilecek yeri söyleyin|Hangi yola girilirse güzergah)/, '');
    await sor("Batı'ya eski yoldan gidelim", ESKIDEN, BASLA, 2, 12);
    await sor('hayır', /^Tamam, yapmıyorum\.$/, '', 2);
    await sor(
      'hangi yoldan gidelim',
      /^Birinci yol otoyoldan, 115 kilometre, .*\. İkinci yol otoyolsuz, 103 kilometre, .*\. Seçili olan ikinci\.$/,
      '',
      2
    );
    await sor('otoyoldan gidelim', /^Batı, otoyoldan 115 kilometre, .* Yol tarifi başlasın mı\?$/, BASLA, 1);
    // soru ekrandayken başka yol söylemek "hayır" değildir
    await sor('en kısa yoldan gidelim', ESKIDEN, BASLA, 2);
    await sor('diğer yol', /^Batı, otoyoldan/, BASLA, 1);
    await sor('ikinci yolu seç', ESKIDEN, BASLA, 2);
    await sor('üçüncü yolu seç', /yol/, '', 2);
    await sor('otoyoldan ne kadar sürer', /^Otoyoldan, 115 kilometre, .*\. Varış saat \d\d\.\d\d\.$/, '', 2);
    await sor('otoyola girmeyelim', ESKIDEN, BASLA, 2);
    await sor('evet', /^$/, '', 0, 3);
    dogrula(
      A.e('YT.nav') && A.e('YT.R[YT.sec].g.every(p => Math.abs(p[0] - ' + ESKI_ENLEM + ') < 0.002)'),
      'yol tarifi eski yoldan başlamalı'
    );
    await sor('otoyoldan gidelim', /^Hangi yola girilirse tarif kendiliğinden ona göre değişir\.$/, '', 0, 3);
    hatasiz(A);
    return 'yollar sayılır, adıyla, sırasıyla, uzunluğuyla seçilir; yer ve yol birlikte söylenir';
  },

  async yoltut() {
    // en hızlı yol otoyoldur; sürücü eski yolu seçti. enlem: yolun verilen boylamlardaki yeri
    const { d, A } = await kur({ komutan: 0 }),
      B = [34.3, 34, 33.9, 33.6, 33.45];
    let t = A,
      m = 0;
    const enlem = () =>
        j(
          t,
          '(g => ' +
            JSON.stringify(B) +
            '.map(b => { for (let i = 1; i < g.length; i++) { const x = g[i - 1], y = g[i]; if ((x[1] - b) * (y[1] - b) <= 0 && x[1] !== y[1]) return +(x[0] + ((y[0] - x[0]) * (b - x[1])) / (y[1] - x[1])).toFixed(3); } return 0; }))(YT.R[YT.sec].g)'
        ),
      km = () => t.e('YT.R[YT.sec].d / 1000'),
      eskiMi = (ne, uz, pay = 1) =>
        dogrula(
          enlem().every(e => !e || Math.abs(e - ESKI_ENLEM) < 0.002) && Math.abs(km() - uz) < pay,
          ne + ': eski yol olmalı, ' + uz + ' km; çıkan ' + km().toFixed(1) + ' km ' + enlem()
        ),
      git = async (ll, sp, sn = 1) => {
        t.konumVer(ll, { sp });
        await d.ilerlet(sn * 1000);
      },
      dur = async n => {
        for (let i = 0; i < n; i++) await git(yer(DUZ, m).ll, 0);
      },
      duz = async b => {
        for (; m < b; m += 25) await git(yer(DUZ, m).ll, 25);
      };
    await dur(1);
    t.e('ytAc({ ad: "Batı", ll: ' + JSON.stringify(BATI) + ' })');
    await dur(8);
    t.e('ytSec(1)');
    await dur(4);
    eskiMi('seçilince', ESKI_KM);
    t.e('ytDurakEkle(' + JSON.stringify({ ad: 'Dereköy', ll: yaninda(12000, 40) }) + ')');
    await dur(8);
    eskiMi('otoyol kavşağından önce durak eklenince', ESKI_KM);
    dogrula(t.e('YT.R[YT.sec].st.filter(x => x._durak).length') === 1, 'arada geçilen yerler durak sayılmamalı');
    t.e('ytDurakCikar([1])');
    await dur(8);
    dogrula(t.e('YT.R.length') === 2, 'durak çıkınca iki yol da listelenmeli');
    eskiMi('durak çıkarılınca', ESKI_KM);

    // giderken durak; 300 m içerideki tesise girip çıkmak
    t.e('ytNavBasla()');
    await duz(5000);
    t.e('ytDurakEkle(' + JSON.stringify({ ad: 'Dereköy', ll: yaninda(12000, 40) }) + ')');
    await duz(5600);
    eskiMi('giderken durak eklenince', ESKI_KM - 5);
    await duz(15000);
    for (let k = 1; k <= 30; k++) await git(yaninda((m += 17), k * 10), 10);
    for (let k = 0; k < 30; k++) await git(yaninda(m, 300), 0, 3);
    dogrula(
      j(t, 'window.__soz').some(x => /Rotadan çıktınız/.test(x)),
      'tesise girince yol yeniden hesaplanmalı'
    );
    eskiMi('tesise girince', ESKI_KM - 15.5);
    // uygulama kapanıp açıldı, sonra yine saptı
    t = await d.yenile(t);
    for (let k = 29; k >= 0; k--) await git(yaninda((m += 17), k * 10), 10);
    await duz(20000);
    for (let k = 1; k <= 30; k++) await git(yaninda((m += 17), k * 10), 10);
    await git(yaninda(m, 300), 0, 25);
    dogrula(
      j(t, 'window.__soz').some(x => /Rotadan çıktınız/.test(x)),
      'açılan uygulamada tesise girince de'
    );
    eskiMi('kapanıp açılan uygulamada tesise girince', ESKI_KM - 20.5);
    for (let k = 29; k >= 0; k--) await git(yaninda((m += 17), k * 10), 10);

    // yanlışlıkla otoyola sapan: ilk çıkıştan eski yola döndürülür, geri getirilip aynı yerden geçirilmez
    const SAPAK = cizgi([DOGU, [ESKI_ENLEM, 34.1]]).top,
      O = cizgi([
        [ESKI_ENLEM, 34.1],
        [OTO_ENLEM, 34.1],
        [OTO_ENLEM, 33.36]
      ]);
    await duz(SAPAK);
    let k = 0;
    const oto = async b => {
      for (; k < b; k += 25) await git(yer(O, k).ll, 25);
    };
    await oto(3000);
    dogrula(enlem()[4] === ESKI_ENLEM && km() < 90, 'otoyola sapınca eski yola dönmeli: ' + km().toFixed(1) + ' km ' + enlem());
    // o çıkışı da geçti: başka yolu seçmiştir, otoyoldan sürer
    await oto(45000);
    dogrula(
      enlem()
        .slice(3)
        .every(e => e === OTO_ENLEM),
      'çıkışı geçince otoyoldan sürmeli: ' + km().toFixed(1) + ' km ' + enlem()
    );
    hatasiz(t);
    return 'seçilen yol durak eklenince, çıkarılınca, tesise girince ve uygulama kapanınca aynıdır; bilerek başka yola geçen araç zorlanmaz';
  },

  async yolkal() {
    // Batı'ya yol tarifi (ac: ytAc) ya da hızlı konvoy (hizliAc); sec: listeden seçilen yol. yol(): "103 eski" (otoyola hiç girmiyor)
    const yeni = async (ac, sec) => {
        const { d, A } = await kur({ komutan: 0 }),
          w = {
            d,
            t: A,
            m: 0,
            git: async (ll, sp, sn = 1) => {
              w.t.konumVer(ll, { sp });
              await d.ilerlet(sn * 1000);
            },
            dur: async n => {
              for (let i = 0; i < n; i++) await w.git(yer(DUZ, w.m).ll, 0);
            },
            duz: async b => {
              for (; w.m < b; w.m += 25) await w.git(yer(DUZ, w.m).ll, 25);
            },
            cizgide: async (P, hiz) => {
              const C = cizgi(P);
              for (let m = 0; m <= C.top; m += hiz) await w.git(yer(C, m).ll, hiz);
            },
            yol: () =>
              w.t.e(
                '(r => Math.round(r.d / 1000) + (Math.max(...r.g.map(p => p[0])) < ' +
                  (OTO_ENLEM - 0.01) +
                  ' ? " eski" : " otoyol"))(YT.R[YT.sec])'
              ),
            sec: () => w.t.e('YT.n.map(x => x.ad).join(" > ")')
          };
        yerKur(A);
        sesliKur(A);
        await w.dur(1);
        A.e('void ' + ac + '({ ad: "Batı", ll: ' + JSON.stringify(BATI) + ' }); 0');
        await w.dur(10);
        if (sec)
          A.e('ytSec(YT.R.findIndex(r => (Math.max(...r.g.map(p => p[0])) < ' + (OTO_ENLEM - 0.01) + ') === ' + (sec === 'eski') + '))');
        await w.dur(4);
        return w;
      },
      durak = async (w, ll) => {
        w.t.e('ytDurakEkle(' + JSON.stringify({ ad: 'Dereköy', ll }) + ')');
        await w.dur(8);
      },
      olsun = (w, ne, beklenen) => {
        dogrula(beklenen.test(w.yol()), ne + ': ' + w.yol() + ', beklenen ' + beklenen + ' · ' + w.sec());
        hatasiz(w.t);
      },
      DEREKOY = [ESKI_ENLEM, 34.3];
    // hızlı konvoy: ekranda seçili görünen yol durak eklenince de odur, kendiliğinden seçilmiş olsa da
    for (const [sec, beklenen] of [
      ['', /^103 eski$/],
      ['eski', /^103 eski$/],
      ['oto', /^112 otoyol$/] // durak eski yolda: ilk çıkışa dek o yoldan. Yol çıkışı geçip geri geliyor, 161 km oluyordu
    ]) {
      const w = await yeni('hizliAc', sec);
      olsun(w, 'hızlı konvoyda ' + (sec || 'kendiliğinden') + ' seçilen', sec === 'oto' ? /otoyol$/ : /^103 eski$/);
      await durak(w, DEREKOY);
      olsun(w, 'hızlı konvoyda ' + (sec || 'kendiliğinden') + ' seçilen yola durak eklenince', beklenen);
      dogrula(w.sec() === 'Konumunuz > Dereköy > Batı', 'durak listede: ' + w.sec());
    }
    // köy yolun ortasında: en çabuğunun yarısı otoyoldur, seçilen otoyol yanında durur; adları ayrıdır, sesle de öyle anlaşılır
    const o = await yeni('hizliAc', 'oto'),
      adlar = () => o.t.e('YT.R.map((r, i) => (i === YT.sec ? "*" : "") + r.ad + " " + Math.round(r.d / 1000)).join(" | ")'),
      ikisi = async (soz, ne, beklenen) => {
        const de = (await soyle(o.d, o.t, soz, 6)).join('|');
        dogrula(ne.test(de), 'iki otoyollu yolda "' + soz + '": ' + de);
        dogrula(adlar() === beklenen, 'iki otoyollu yolda "' + soz + '" sonrası: ' + adlar() + ', beklenen ' + beklenen);
      },
      OTODA = 'Kısmen otoyoldan (O-99) 112 | *Otoyoldan (O-99) 127';
    await durak(o, [ESKI_ENLEM, 33.85]);
    dogrula(adlar() === OTODA, 'köydeki duraktan sonra yollar: ' + adlar() + ', beklenen ' + OTODA);
    await ikisi('hangi yollar var', /^Birinci yol kısmen otoyoldan, 112 kilometre, .*\. İkinci yol otoyoldan, 127 kilometre, /, OTODA);
    await ikisi('birinci yolu seç', /^Batı, kısmen otoyoldan 112 kilometre, /, '*Kısmen otoyoldan (O-99) 112 | Otoyoldan (O-99) 127');
    await ikisi('otoyoldan gidelim', /^Batı, otoyoldan 127 kilometre, /, OTODA);
    hatasiz(o.t);
    // duraklı yolda söylenen yol, duraksız uçlar arasındaki yollarda aranır
    for (const ac of ['ytAc', 'hizliAc']) {
      const w = await yeni(ac, 'oto');
      await durak(w, DEREKOY);
      const de = (await soyle(w.d, w.t, 'otoyola girmeyelim', 9)).filter(x => !/aranıyor…$/.test(x)).join('|');
      dogrula(
        /^Batı(, otoyolsuz)? 103 kilometre, .* (başlasın|çıkılsın) mı\?$/.test(de),
        ac + ', duraklı yolda "otoyola girmeyelim": ' + de
      );
      olsun(w, ac + ', duraklı yolda sözle seçilince', /^103 eski$/);
    }
    // uygulama kapalıyken gidildi, yoldan 300 m içerideki tesiste açıldı
    let w = await yeni('ytAc', 'eski');
    w.t.e('ytNavBasla()');
    await w.duz(15000);
    w.t.e('ytYerSakla(1)');
    w.d.kapat(w.t);
    await w.d.ilerlet(400000);
    w.m = 25000;
    w.t = await w.d.yenile(w.t);
    for (let i = 0; i < 40; i++) await w.git(yaninda(w.m, 300), 0);
    olsun(w, 'kapalıyken girilen tesiste', /^7[78] eski$/);
    // durak yoldan 3 km içerideki köyde, köy yolu ileride yine eski yola çıkar; duraktan sonra başka sokağa girildi
    w = await yeni('ytAc', 'eski');
    const KOYDE = [KOY_ENLEM, 34];
    await durak(w, KOYDE);
    olsun(w, 'köydeki durak eklenince', /^10\d eski$/);
    w.t.e('ytNavBasla()');
    await w.cizgide([DOGU, [ESKI_ENLEM, 34.1], [KOY_ENLEM, 34.1], KOYDE], 25);
    for (let i = 0; i < 40; i++) await w.git(KOYDE, 0);
    const SOKAK = [KOY_ENLEM + 0.006, 34];
    await w.cizgide([KOYDE, SOKAK], 12);
    for (let i = 0; i < 25; i++) await w.git(SOKAK, 0);
    dogrula(
      j(w.t, 'window.__soz').some(x => /Rotadan çıktınız/.test(x)),
      'köyün sokağında yol yeniden hesaplanmalı'
    );
    olsun(w, 'köyün sokağında', /eski$/);
    // giderken yol servisi sustu, yol dosyası da yok: eski yol sürer, durak eklenmediği söylenir
    w = await yeni('ytAc', 'eski');
    w.t.e('ytNavBasla(2)');
    await w.duz(5000);
    const yol = { m: w.m },
      servis = w.d.osrm,
      sor = async (soz, ne, sn = 9) => {
        const de = await giderkenSoyle(w.d, w.t, soz, yol, sn, 20);
        dogrula(ne.test(de), 'servis susmuşken "' + soz + '": ' + de);
      };
    w.d.osrm = () => 'kes';
    await sor("Opet'e uğrayalım", /^Yol hesaplanamadı, durak eklenmedi\.$/, 25);
    dogrula(w.sec() === 'Konumunuz > Batı' && w.t.e('YT.nav && !YT.durum'), 'eski yol sürmeli: ' + w.sec() + ' ' + w.t.e('YT.durum'));
    dogrula(!yazilar(w.t).some(x => /Durak eklendi/.test(x)), 'ekranda "Durak eklendi" yazmamalı: ' + yazilar(w.t));
    olsun(w, 'servis susunca', /^103 eski$/);
    await sor('kaçta varırız', /^Batı varış noktasına 9\d kilometre yol kaldı\. Tahmini varış saat \d\d\.\d\d/);
    await sor('durağı sil', /^Yolda durak yok\.$/);
    w.d.osrm = servis;
    return 'hızlı konvoyda, köydeki durakta, kapalıyken girilen tesiste, duraklı yolda sözle seçilince ve yol servisi susunca da aynı yol';
  },

  async ugrahayir() {
    // planı yüklü, 28 km uzakta duran telefonda "en yakın benzinliğe git" konvoya mola yeri önermez
    const u = await kur({ komutan: 0 });
    yerKur(u.A);
    sesliKur(u.A);
    u.A.konumVer([39.95, 34.45], { sp: 0 });
    await u.d.ilerlet(1500);
    const uzak = (await soyle(u.d, u.A, 'en yakın benzinliğe git', 6)).join('|');
    dogrula(
      !/ileride|bildirilsin/.test(uzak) && !asSoru(u.A),
      'uzaktaki telefonda "en yakın benzinliğe git": ' + uzak + ' · ' + asSoru(u.A)
    );
    const { d, A, Z } = await kur(),
      yol = { m: 20000 };
    for (const t of [A, Z]) {
      yerKur(t);
      sesliKur(t);
      t.e(
        'window.__yer.push(' +
          JSON.stringify({ ll: yaninda(52000, 70), ad: 'Yayla Servis Alanı', marka: '', tur: 'services', yan: 1 }) +
          '); void 0'
      );
    }
    await yolaCik(d, A);
    await sur(d, A, DUZ, { a: 20000, ...CABUK });
    // söz söylenir; dedikleri, ekrandaki soru ve bildirilen mola yeri beklenen olmalı. Giderken mola hiçbir sözle başlamaz
    const BILDIR = 'Bildir|Vazgeç',
      sor = async (soz, ne, s = '', y = 'yok', sn = 5) => {
        const de = await giderkenSoyle(d, A, soz, yol, sn);
        dogrula(ne.test(de), '"' + soz + '": ' + de);
        dogrula(asSoru(A) === s, '"' + soz + '" sonrası soru: ' + asSoru(A) + ', beklenen ' + s);
        dogrula(molaYerim(A).split('|')[0] === y, '"' + soz + '" sonrası mola yeri: ' + molaYerim(A) + ', beklenen ' + y);
        dogrula(!A.e('!!yolMola()'), '"' + soz + '": giderken mola başladı');
      };
    await sor('mola yerini göster', /^Güzergahta mola yeri işaretli değil\./);
    for (const soz of ['bildirme', 'bildirilmesin', 'bildirmeyelim']) {
      await sor('nerede mola verelim', /bildirilsin mi\?$/, BILDIR);
      await sor(soz, /^Tamam, yapmıyorum\.$/);
    }
    // giderken söylenen yer aranır ya da önerilir; vazgeçme sözü molayı başlatmaz
    await sor(
      "Yayla Servis Alanı'nda mola verelim",
      /^Mola yeri Yayla Servis Alanı, 3\d kilometre ileride\. Konvoya bildirilecek/,
      'sayım',
      'yok',
      2
    );
    await sor('yanlış anladın', /^İptal edildi\.$/);
    await sor('tır parkında mola verelim', /Mola yeri|bildirilsin mi/, 'sayım', 'yok', 2);
    await sor('bildirme', /^İptal edildi\.$/);
    for (const soz of ['mola vermekten vazgeçtik', 'mola vermeye gerek yok']) await sor(soz, /^Tamam, /);
    for (const hiz of [25, 0]) {
      const de = await giderkenSoyle(d, A, hiz ? 'sonraki köyde mola verelim' : 'sıradaki köyde mola verelim', yol, 5, hiz);
      dogrula(
        /bildirilsin mi\?$/.test(de) && !A.e('!!yolMola()'),
        (hiz ? 'giderken' : 'dururken') + ' "sonraki köyde mola verelim": ' + de
      );
      await sor('hayır', /./, '', 'yok');
    }
    // "evet orada mola verelim" sorunun cevabıdır; başka türden vazgeçmek onu kaldırmaz, kendi türünden vazgeçmek kaldırır
    await sor('nerede yemek yiyelim', /^Çınar Lokantası, .*bildirilsin mi\?$/, BILDIR);
    await sor('evet orada mola verelim', /^Mola yeri konvoya bildirildi\.$/, '', 'Çınar Lokantası');
    await sor('benzinliğe uğramayalım', /^Tamam, uğranmayacak\.$/, '', 'Çınar Lokantası');
    await sor("Opet'te mola vermeyelim", /./, '', 'Çınar Lokantası');
    await sor('mola yerini göster', /Çınar Lokantası/, '', 'Çınar Lokantası');
    await sor("Çınar Lokantası'nda mola vermeyelim", /kaldırılacak.*\|Mola yeri kaldırıldı\.$/, '', 'yok', 9);
    // önerinin ardından yalnız adı söylenen yer
    await sor('nerede mola verelim', /bildirilsin mi\?$/, BILDIR);
    await sor('hayır Tepe Tesisleri', /^(Mola yeri )?Tepe Tesisleri, /, asSoru(A), 'yok', 2);
    await sor('iptal', /./);
    // mola sürerken sıradaki mola yeri bildirilir, sorulur
    for (let i = 0; i < 5; i++) {
      A.konumVer(yer(DUZ, yol.m).ll, { sp: 0 });
      await d.ilerlet(2000);
    }
    A.e('void yolMolaBaslat(); 0');
    await d.ilerlet(3000);
    dogrula(A.e('!!yolMola()'), 'mola başlamalı');
    const dur = async (soz, ne, sn) => {
      const de = await giderkenSoyle(d, A, soz, yol, sn, 0);
      dogrula(ne.test(de), 'molada "' + soz + '": ' + de);
    };
    await dur("sonraki molayı Tepe Tesisleri'nde verelim", /^Mola yeri Tepe Tesisleri, .*\|Mola yeri konvoya bildirildi\.$/, 9);
    await dur('mola yeri nerede', /Sonraki mola yeri Tepe Tesisleri/, 4);
    hatasiz(A, Z);
    return '"bildirme" hayırdır, başka tür kaldırılmaz, giderken mola başlamaz, molada sıradaki mola yeri konuşulur';
  },

  async onumde() {
    const { d, A, Z } = await kur(),
      yol = { m: 0 },
      gelen = () => j(Z, '(MS.L || []).map(x => x.txt || "")');
    yerKur(A);
    sesliKur(A);
    const sor = async (soz, ne, hiz = 25, sn = 5) => {
      const de = await giderkenSoyle(d, A, soz, yol, sn, hiz);
      dogrula(ne.test(de), '"' + soz + '": ' + de);
    };
    await sor('kaçta çıktık', /^İntikal henüz başlamadı\.$/, 0);
    await yolaCik(d, A);
    await sur(d, A, DUZ, { a: 20000, ...CABUK });
    yol.m = 20000;
    A.e(
      '{ const a = isrYol().a, y = m => ({ ll: ' +
        JSON.stringify(DOGU) +
        ', d: a + m }); ISR.isik = [y(900), y(9000)]; ISR.kam = [{ ...y(4500), tur: 0, s: 90 }]; ISR.bild = []; } void 0'
    );
    await sor(
      'ileride ne var',
      /^Önünüzde \d+ metrede trafik ışığı; 4 kilometrede Shell; 4,\d kilometrede radar; 10 kilometrede Örnek Dinlenme Tesisi var\.$/
    );
    // tesisin içindeki istasyon ayrı bir yer gibi okunmaz; konvoyun mola yeri iki kez geçmez
    const petrol = { ll: yaninda(30120, -60), ad: '', marka: 'Örnek Petrol', tur: 'fuel', yan: -1 };
    A.e('window.__yer = window.__yer.filter(p => !/Shell/.test(p.ad)).concat(' + JSON.stringify(petrol) + '); void 0');
    await sor('ileride ne var', /; (10|9,\d) kilometrede Örnek Dinlenme Tesisi ve Örnek Petrol var\.$/);
    await molaYeri(d, A, yaninda(30000, -60), 'Örnek Dinlenme Tesisi');
    yol.m = Math.max(yol.m, A.e('prog'));
    await sor('ileride ne var', /; (10|9,\d) kilometrede mola yeri Örnek Dinlenme Tesisi ve Örnek Petrol var\.$/);
    await molaYeri(d, A, yaninda(30000, -60), 'Örnek Dinlenme Tesisi', 1);
    await sor('ileride ışık var mı', /^\d+ metre ileride trafik ışığı var\.$/);
    await sor('kaç saattir yoldayız', /^Çıkış saat \d\d\.\d\d\. 1\d dakika geçti\.$/);
    // iki adımlı mesaj: metin sorulur, sonraki söz metindir; vazgeçilebilir
    await sor('konvoya mesaj at', /^Konvoya ne yazayım\?$/);
    await sor('on dakika sonra mola verelim', /^Konvoya gönderiyorum: On dakika sonra mola verelim\|Mesaj konvoya gönderildi\.$/, 25, 9);
    for (const soz of ['vazgeç', 'yok vazgeç', 'gönderme', 'neyse boş ver', 'bir şey yazma']) {
      await sor('konvoya mesaj at', /^Konvoya ne yazayım\?$/);
      await sor(soz, /^Tamam, göndermiyorum\.$/);
    }
    // soru cevapsız kaldı, pencere kapandı: sonraki söz mesaj değildir
    await sor('konvoya mesaj at', /^Konvoya ne yazayım\?$/);
    A.e('asKapat()');
    await sor('mola yeri nerede', /^(?!Konvoya gönderiyorum)/, 25, 3);
    await sor('konvoya hızımızı bildir', /^Konvoya gönderiyorum: Hızımız saatte 90 km\.\|Mesaj konvoya gönderildi\.$/, 25, 9);
    await sur(d, A, DUZ, { dan: yol.m, a: yol.m + 1000, hiz: 25, adim: 5 });
    const G = gelen().filter(x => /On dakika sonra|Hızımız/.test(x));
    dogrula(G.length === 2, 'komutana ulaşan mesajlar: ' + JSON.stringify(gelen()));
    hatasiz(A, Z);
    return 'yolda ileride ne olduğu, çıkış saati, tek başına söylenen "mesaj at"';
  },

  async tarif() {
    // yürütenin telefonunda eski yoldan (seçenek) yol tarifi; a metre gidilir. Dönen ac(sn, ll): uygulama kapanır, sn sonra ll'deyken açılır
    const tarif = async (a, { durak, cevrim = true, sec } = {}) => {
      const istek = [],
        d = new Dunya({ noktalar: UCLAR, n: secilmisNot([]), osrm: agOsrm(istek, 1) }),
        W = { d, istek, t: d.ac('sürücü', { konum: DOGU, sec }) };
      await d.ilerlet(8000);
      W.t.e('ytAc({ ad: "Batı", ll: ' + JSON.stringify(BATI) + ' })');
      await d.ilerlet(4000);
      if (durak) W.t.e('ytDurakEkle({ ad: "Durak", ll: ' + JSON.stringify(durak) + ' })');
      else W.t.e('ytSec(1)'); // en çabuk yol otoyoldur; sürücü eski yolu seçti
      await d.ilerlet(4000);
      W.t.e('ytNavBasla()');
      W.sur = (dan, a) => sur(d, W.t, DUZ, { dan, a, hiz: 25, adim: 5 });
      W.ac = async (sn, m) => {
        d.kapat(W.t);
        d.saat.t += sn * 1000;
        W.t.o.cevrim = cevrim;
        W.t.konum.son = null;
        W.t = await d.yenile(W.t);
        if (m != null) W.t.konumVer(yer(DUZ, m).ll, { sp: 0 });
        await d.ilerlet(2000);
        return W.t;
      };
      W.hal = () =>
        j(
          W.t,
          '({ nav: YT.nav, yer: Math.round(YT.yer / 100) / 10, dk: Math.round(YT.sn / 60), enlem: YT.nav ? YT.R[YT.sec].g[60][0] : 0 })'
        );
      W.soz = () => j(W.t, 'window.__soz || []');
      W.kayit = () => [W.t.oku('it_yt'), W.t.oku('it_ytSon')].filter(Boolean).length;
      if (a) await W.sur(0, a);
      return W;
    };

    // çekim ve konum yokken açıldı: aynı yol, aynı yer; konum gelene dek dönüş söylenmez, sonra araç nereye ilerlediyse oradan sürer
    let W = await tarif(30000, { cevrim: false });
    const n0 = W.istek.length,
      once = W.hal();
    dogrula(once.nav && once.enlem === ESKI_ENLEM, 'eski yoldan yönlendirme başlamalı: ' + JSON.stringify(once));
    await W.ac(300);
    const H = W.hal();
    dogrula(
      H.nav && H.enlem === ESKI_ENLEM && Math.abs(H.yer - 30) < 1 && Math.abs(H.dk - once.dk) < 2,
      'kapandığı yerde sürmeli: ' + JSON.stringify([once, H])
    );
    await W.d.ilerlet(20000);
    dogrula(!W.soz().length, 'konum gelmeden dönüş söylenmez: ' + W.soz());
    await W.sur(37500, 45000);
    dogrula(
      Math.abs(W.hal().yer - 45) < 0.2 && W.soz().length === 1 && /devam edin/.test(W.soz()[0]),
      'konum gelince: ' + JSON.stringify([W.hal(), W.soz()])
    );
    await W.sur(45000, DUZ.top);
    await W.d.ilerlet(5000);
    dogrula(
      !W.hal().nav && W.soz().filter(x => /Varış noktasına ulaştınız/.test(x)).length === 1 && !W.kayit(),
      'varınca biter, kaydı silinir: ' + W.soz()
    );
    dogrula(W.istek.length === n0, 'yol yeniden hesaplanmamalı: ' + (W.istek.length - n0) + ' istek');
    await W.ac(5, DUZ.top);
    dogrula(!W.hal().nav, 'varıştan sonra açılınca yol tarifi gelmemeli');
    hatasiz(W.t);

    // durakta kapandı: durağa vardığı yeniden söylenmez; duraktan önce kapanıp sonra açılan geri döndürmez
    const DURAK_M = cizgi([DOGU, KOY(33.95).ll]).top;
    W = await tarif(DURAK_M, { durak: KOY(33.95).ll });
    await W.d.ilerlet(3000);
    dogrula(W.soz().includes('1. durağa ulaştınız'), 'durağa varılmalı: ' + W.soz());
    await W.ac(600, DURAK_M);
    await W.sur(DURAK_M, DURAK_M + 9000);
    dogrula(W.hal().nav && !W.soz().some(x => /durak|durağa|Rotadan/.test(x)), 'uğranan durak yeniden söylenmemeli: ' + W.soz());
    W = await tarif(DURAK_M - 9000, { durak: KOY(33.95).ll });
    const n1 = W.istek.length;
    await W.ac(900, DURAK_M + 9000);
    await W.sur(DURAK_M + 9000, DURAK_M + 15000);
    dogrula(
      W.hal().nav && W.istek.length === n1 && !W.soz().some(x => /durak|durağa|Rotadan/.test(x)),
      'geçilen durağa döndürmemeli: ' + W.soz()
    );
    hatasiz(W.t);

    // ne zaman gelmez: [kapanana dek gidilen, sonra geçen sn, açıldığı yer, sürmeli mi]
    for (const [ne, a, sn, m, surer] of [
      ['ertesi gün', 30000, 20 * 3600, 30000, false],
      ['bu arada varmış, varışın yanında', DUZ.top - 20000, 40 * 60, DUZ.top, false],
      ['gecikmiş, hâlâ yolda', DUZ.top - 20000, 40 * 60, DUZ.top - 9000, true],
      ['varışa az kala birkaç saniye kapanmış', DUZ.top - 400, 5, DUZ.top - 300, true]
    ]) {
      W = await tarif(a);
      await W.ac(sn, m);
      await W.d.ilerlet(9000);
      dogrula(W.hal().nav === surer, ne + ': yol tarifi ' + (surer ? 'sürmeli' : 'gelmemeli'));
      dogrula(!!W.kayit() === surer, ne + ': kayıt ' + (surer ? 'durmalı' : 'silinmeli'));
      hatasiz(W.t);
    }
    // Planlar'dan yeni intikale çıkıldı (sayfa yenilenir, takip başlar): önceki yol tarifi üstüne gelmez
    W = await tarif(5000);
    W.t.e('store.set("it_hizli", { t: Date.now(), k: { ll: ' + JSON.stringify(yer(DUZ, 5000).ll) + ', dog: 0 } })');
    await W.ac(1, 5000);
    dogrula(W.t.e('watchId != null') && !W.hal().nav && !W.kayit(), 'yeni intikalde önceki yol tarifi: ' + JSON.stringify(W.hal()));
    hatasiz(W.t);
    // "Bitir" ve hesaptan çıkış kaydı siler
    for (const is of ['ytBitir()', 'hesapYerelSil()']) {
      W = await tarif(5000);
      W.t.e('dzAc(); dzEkleTaslak(' + JSON.stringify(KOY(33.9).ll) + ', "Orta"); pencereKapat("ovDz"); dzSakla()');
      dogrula(W.kayit() === 2 && W.t.oku('it_dzTaslak'), 'süren yol tarifinin ve yarım değişikliğin kaydı olmalı');
      W.t.e(is);
      dogrula(!W.kayit() && !W.hal().nav, is + ' yol tarifini bitirmeli, kaydını silmeli');
      // hesaptan çıkılınca yarım kalan güzergah değişikliği de sonraki hesaba kalmaz
      W.t.e('dzSakla()');
      dogrula(!!W.t.oku('it_dzTaslak') === (is === 'ytBitir()'), is + ': yarım değişiklik ' + JSON.stringify(W.t.oku('it_dzTaslak')));
    }
    // dönüşe 150 m kala kapandı, dönüş geçildikten sonra açıldı: eski dönüş ne söylenir ne sorulunca söylenir (intikal sürerken de)
    for (const intikal of [0, 1]) {
      const d = new Dunya({ noktalar: UCLAR, n: secilmisNot([]), osrm: agOsrm(null, 1) }),
        t = d.ac('sürücü', { konum: DOGU }),
        O = cizgi([DOGU, [ESKI_ENLEM, 34.1], [OTO_ENLEM, 34.1], [OTO_ENLEM, 33.36], BATI]),
        kose = cizgi([DOGU, [ESKI_ENLEM, 34.1]]).top;
      await d.ilerlet(8000);
      if (intikal) await yolaCik(d, t);
      t.e('ytAc({ ad: "Batı", ll: ' + JSON.stringify(BATI) + ' })');
      await d.ilerlet(4000);
      t.e('ytNavBasla()');
      await sur(d, t, O, { a: kose - 150, hiz: 25, adim: 5 });
      dogrula(/sağa dönün$/i.test(j(t, 'window.__soz').pop()), 'dönüş söylenmiş olmalı: ' + j(t, 'window.__soz').slice(-2));
      d.kapat(t);
      d.saat.t += 60000;
      t.konum.son = null;
      const y = await d.yenile(t);
      await d.ilerlet(3000);
      sesliKur(y);
      const de = await soyle(d, y, 'nereden döneceğim', 1);
      dogrula(de.join() === 'Konumunuz bekleniyor.' && !j(y, 'window.__soz || []').some(x => /dönün/.test(x)), 'konum gelmeden: ' + de);
      await sur(d, y, O, { dan: kose + 1200, a: kose + 2000, hiz: 25, adim: 5 });
      const S = j(y, 'window.__soz || []');
      dogrula(S.some(x => /sola dönün/.test(x)) && !S.some(x => /sağa dönün/i.test(x)), 'sıradaki dönüş söylenmeli, geçilen değil: ' + S);
      hatasiz(y);
    }
    // bozuk kayıt uygulamayı bozmaz
    W = await tarif(5000);
    W.t.e('store.set("it_yt", { v: 1, n: [{ ben: 1 }], y: {} })');
    await W.ac(5, 5000);
    dogrula(!W.hal().nav && !W.t.e('YT.acik') && !W.kayit(), 'bozuk kayıt atılmalı: ' + JSON.stringify(W.hal()));
    hatasiz(W.t);
    // açılışta bir pencere açıksa (giriş) kapatılmaz: yol tarifi o kapanınca gelir
    W = await tarif(5000);
    const K = [W.t.oku('it_yt'), W.t.oku('it_ytSon')];
    W.t.e('ytKapat(); PENCERE.yigin.push($("ovMsg"));');
    K.forEach((k, i) => W.t.e('store.set("' + ['it_yt', 'it_ytSon'][i] + '", ' + JSON.stringify(k) + ')'));
    W.t.e('ytSurdur()');
    await W.d.ilerlet(9000);
    dogrula(!W.hal().nav && W.kayit() === 2, 'açık pencerenin üstüne gelmemeli');
    W.t.e('PENCERE.yigin.pop()');
    await W.d.ilerlet(4000);
    dogrula(W.hal().nav, 'pencere kapanınca yol tarifi sürmeli');
    hatasiz(W.t);
    // intikal sürerken de: takip de yol tarifi de sürer. iPhone ilk dokunuşa dek ses vermez, bildirimde yazar
    W = await tarif(0, { sec: { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' } });
    W.t.e('startStop({ elle: 1 })');
    await W.d.ilerlet(3000);
    await W.sur(0, 12000);
    await W.ac(60, 13000);
    const soyledi = j(W.t, 'window.__toast || []').filter(x => /ses için ekrana dokunun$/.test(x));
    dogrula(
      JSON.stringify(soyledi) ===
        JSON.stringify(['Takip sürüyor · ses için ekrana dokunun', 'Yol tarifi sürüyor · ses için ekrana dokunun']),
      'iPhone: ' + JSON.stringify(j(W.t, 'window.__toast || []'))
    );
    // ilk dokunuşta ses açılır, duyulmayan ilk söz yeniden söylenir; sonraki dokunuşlarda bir daha söylenmez
    const devam = () => j(W.t, 'window.__soz || []').filter(x => /üzerinde .* devam edin$/.test(x)).length,
      ilk = devam();
    for (let i = 0; i < 3; i++) {
      W.t.e('document.dispatchEvent({ type: "touchend", target: document.body })');
      await W.sur(13000 + i * 300, 13300 + i * 300);
    }
    dogrula(ilk === 1 && devam() === 2, 'iPhone ilk dokunuşta yeniden söylemeli: ' + ilk + ' ' + JSON.stringify(j(W.t, 'window.__soz')));
    await W.sur(13900, 20000);
    dogrula(
      W.hal().nav && Math.abs(W.hal().yer - 20) < 0.3 && W.t.e('watchId != null'),
      'intikalle birlikte sürmeli: ' + JSON.stringify(W.hal())
    );
    hatasiz(W.t);
    return 'kapanan uygulamada yol tarifi seçilen yolda, kalınan yerden sürer; çekimsiz ve konumsuz da; varılmışsa, geçmişse, bitirilmişse gelmez';
  }
};

const arg = ad => (process.argv.find(x => x.startsWith('--' + ad + '=')) || '').slice(ad.length + 3);
const is = arg('is');
if (is) {
  // tek bölüm, bu süreçte
  const bas = Date.now();
  let hata = null;
  process.on('unhandledRejection', e => (hata = hata || e));
  try {
    const ozet = await BOLUM[is]();
    if (hata) throw hata;
    console.log('✓ ' + is + ': ' + ozet + ' (' + ((Date.now() - bas) / 1000).toFixed(1) + ' sn)');
    process.exit(0);
  } catch (e) {
    console.log('BAŞARISIZ ' + is + ': ' + (e && e.stack));
    process.exit(1);
  }
}
const secilen = arg('bolum').split(',').filter(Boolean),
  sira = Object.keys(BOLUM).filter(x => !secilen.length || secilen.includes(x)),
  bas = Date.now();
let kalan = 0;
if (!sira.length) {
  console.log('Bölüm yok: ' + secilen + '. Olanlar: ' + Object.keys(BOLUM).join(', '));
  process.exit(2);
}
const say = sira.length;
await Promise.all(
  Array.from({ length: Math.min(4, os.availableParallelism(), say) }, async () => {
    while (sira.length) {
      const ad = sira.shift();
      await new Promise(bit => {
        const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--is=' + ad], { stdio: ['ignore', 'pipe', 'inherit'] });
        let y = '';
        p.stdout.on('data', x => (y += x));
        p.on('close', kod => {
          process.stdout.write(y || 'BAŞARISIZ ' + ad + ': çıkış kodu ' + kod + '\n');
          if (kod) kalan++;
          bit();
        });
      });
    }
  })
);
console.log(
  (kalan ? '✗ ' + kalan + ' bölüm kaldı' : '✓ sürüş: ' + say + ' bölüm geçti') + ' (' + ((Date.now() - bas) / 1000).toFixed(0) + ' sn)'
);
process.exit(kalan ? 1 : 0);
