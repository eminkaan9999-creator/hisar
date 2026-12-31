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
  cevreYoluEkle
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
/** Telefon, sorulduktan ms sonra konum iznini reddeder */
function konumReddi(t, ms) {
  const red = no => t.G.setTimeout(() => no && no({ code: 1, message: 'User denied Geolocation' }), ms);
  t.G.navigator.geolocation.watchPosition = (iyi, no) => (red(no), 9000);
  t.G.navigator.geolocation.getCurrentPosition = (iyi, no) => void red(no);
  t.konum.son = null;
}

/** Yola çıkmamış dünya: yürüten çıkışta, komutanın telefonu açık */
async function kur({ noktalar = UCLAR, n = secilmisNot(noktalar.slice(1, -1)), komutan = 1 } = {}) {
  const d = new Dunya({ noktalar, n, osrm: agOsrm(null, 1) }),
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
/** Düzenleyicideki "Durak ekle" ve "Kaydet" */
async function durakEkle(d, t, ll, ad) {
  const p = t.e(
    `(async () => { const P = dzKopya(), ll = ${JSON.stringify(ll)}; P.splice(dzYer(P, ll), 0, dzYeniNokta(ll, ${JSON.stringify(ad)})); dzKodla(P);
      DZ.taslak = P; DZ.kirli = true; return dzGuncelKaydet(P); })()`
  );
  await d.ilerlet(4000);
  dogrula((await p) !== false, t.ad + ': durak kaydedilmedi');
}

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
    const SORU = /^Batı 1\d\d kilometre, 1 saat .+\. Varış saat \d\d\.\d\d\. Yol tarifi başlasın mı\?$/;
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
      if (ne === 'geç') {
        const saat = t => t.e('((EV.find(e => e.k === 1 && e.t !== "mx") || {}).ts || 0)');
        dogrula(saat(Z) && Math.abs(saat(Z) - saat(A)) < 60000, 'arada geçilen nokta: ' + new Date(saat(A)) + ', ' + new Date(saat(Z)));
      }
      hatasiz(A, Z);
    }
    return 'devir ilk konumla olur: izin verilmezse yürüten sürdürür, konum geç gelirse aradaki geçişler de alınır';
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
