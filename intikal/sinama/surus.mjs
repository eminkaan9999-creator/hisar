#!/usr/bin/env node
// Seçilen yol (js/393, js/394) ve biten intikallerin kaydı (js/205), sürüşün içinde: konvoy yolu baştan sona gider, komutan izler. Tarayıcısızdır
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
