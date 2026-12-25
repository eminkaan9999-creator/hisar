// sinama/akis/yol-notu.mjs — yol kaydı ve yol notu: güzergâhsız harekette bilgi notunun kendiliğinden yazılması, notun uygulama
// içinden komutanlara gitmesi, komutanın telefonunda izlenen kişinin notu.
//
//   node sinama/akis/yol-notu.mjs                 bütün bölümler (≈3-4 dk)
//   node sinama/akis/yol-notu.mjs birim kisi      yalnız verilen bölümler (liste: --liste)
//   --ekran=<klasör>   ekran görüntülerinin yeri (varsayılan sinama/cikti/yol-notu)
//
// Bölümler:
//   birim    yol kaydının kuralları, sayfadaki işlevlerle (yolKaydiEkle): duraklama, yürüyen kişi, aynı konum, 4 saatlik ara ve uzun
//            duruşta yeni dönem, sınırlar, sırası karışık gelen (arka plan izinden sonradan gelen) konumların birleştirilmesi,
//            not cümleleri; hesabı olmayan telefonda not uygulama içinden gitmez
//   kisi     canlı konum paylaşan kişi: kendi telefonunda "Başka olay" yol kaydından dolu açılır, oluşturulan not uygulama içinden
//            bir kez gider; komutanın telefonunda kişinin ayrıntısında gönderdiği son not ve kişi için hazırlanan not
//   intikal  güzergâhlı intikalde not intikal sekmesiyle açılır, "Başka olay"da yalnız olay yeri dolar; "Notu gönder" metni
//            uygulama içinden de bir kez gider
//
// Sahte saatle çalışır (cekirdek-yardimci.mjs): 17 dakikalık duruş saniyeler sürer. Yer adları uydurmadır (KISA_NOKTALAR).
// Çıkış kodu: 0 geçti, 1 başarısız, 3 beklenmeyen hata.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  tarayiciAc,
  hazirHesap,
  menuSec,
  MENU,
  KISILER,
  dogrula,
  bekle,
  kurulumUret,
  satirCoz,
  intikalBaslat,
  pencereKapat
} from '../dunya.mjs';
import { KISA_NOKTALAR, cizgi, yolNoktasi, saatliTelefon, ilerlet, sayfaSaati, surus, bekleyis } from './cekirdek-yardimci.mjs';
import { tasmaYok } from './konvoy-yardimci.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const EKRAN = path.resolve(arg('ekran') || path.join(BURASI, '..', 'cikti', 'yol-notu'));
const yaz = (...a) => console.log(...a);
const DK = 60000;
const BILINEN_HATA = /reading '_fadeAnimated'/; // başka alanın bilinen harita hatası (cekirdek.mjs'teki açıklama)
const SAAT = s => Date.parse('2026-03-12T' + s + '+03:00');
const C = cizgi(KISA_NOKTALAR);
const nokta = m => yolNoktasi(C, Math.min(m, C.top)).ll;
const r5 = x => Math.round(x * 1e5) / 1e5;
const mesafe = (a, b) => {
  const R = 6371000,
    r = Math.PI / 180,
    dLa = (b[0] - a[0]) * r,
    dLo = (b[1] - a[1]) * r;
  const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
// notun süre yazımı ("23 dakika", "1 saat 15 dakika"): notta yazılan iki saatin farkı (saniyeler atılır)
const sure = (t0, t1) => {
  const d = Math.max(1, Math.floor(t1 / 60000) - Math.floor(t0 / 60000));
  return d < 60 ? d + ' dakika' : Math.floor(d / 60) + ' saat' + (d % 60 ? ' ' + (d % 60) + ' dakika' : '');
};
// anlık notun biçimi (Komutanım Müsaadenizle; / OLAY: / OLAY YERİ: / OLAY TARİHİ: / OLAY ÖZETİ: / Arz ederim.)
const notBicim = (olay, yer, tarih, M) =>
  'Komutanım Müsaadenizle;\n\nOLAY:\n' +
  olay +
  '\n\nOLAY YERİ:\n' +
  yer +
  '\n\nOLAY TARİHİ:\n' +
  tarih +
  '\n\nOLAY ÖZETİ:\n\n' +
  M.map((m, i) => i + 1 + '. ' + m).join('\n\n') +
  '\n\nArz ederim.';
const tikla = (t, s) =>
  t.page.evaluate(x => {
    const e = document.querySelector(x);
    if (!e) throw new Error('öğe yok: ' + x);
    e.click();
  }, s);
const acikBekle = (t, id, acik = true) =>
  t.page.waitForFunction(
    ([i, a]) => !!document.getElementById(i) && document.getElementById(i).classList.contains('open') === a,
    [id, acik],
    { timeout: 30000 }
  );
const deger = (t, id) => t.page.evaluate(i => document.getElementById(i).value, id);
/** Bir eylemin yaptığı paylaşım (telefonların Paylaş penceresi taklit edilir); olmazsa null */
async function paylasimYakala(t, eylem, zamanAsimi = 6000) {
  const n = (await t.paylasilanlar()).length;
  await eylem();
  try {
    return await bekle(
      async () => {
        const L = await t.paylasilanlar();
        return L.length > n ? L[L.length - 1] : null;
      },
      { zamanAsimi, aralik: 100 }
    );
  } catch (_) {
    return null;
  }
}
/** Ekran görüntüsü (390 geniş) */
async function cek(t, ad) {
  await ilerlet(t, 600);
  await t.ekranGoruntusu(path.join(EKRAN, ad + '-390.png'));
}
/** Sunucudaki bilgi notu mesajları (çözülmüş; "Komutanım" ile başlayan metin), isteğe bağlı gönderene göre */
function notMesajlari(o, c) {
  return o.sunucu
    .satirlar(o.K.kimlik.kanal, 'c')
    .map(s => {
      try {
        return satirCoz(o.K, s.veri);
      } catch (_) {
        return null;
      }
    })
    .filter(m => m && typeof m.txt === 'string' && /^Komutanım/.test(m.txt) && (!c || (m.kim && m.kim.c === c)))
    .sort((a, b) => a.t - b.t);
}
// kişinin konvoya giden bütün metin mesajları (parçalı notun devam parçaları dahil)
const tumMesajlar = (o, c) =>
  o.sunucu
    .satirlar(o.K.kimlik.kanal, 'c')
    .map(s => {
      try {
        return satirCoz(o.K, s.veri);
      } catch (_) {
        return null;
      }
    })
    .filter(m => m && typeof m.txt === 'string' && m.kim && m.kim.c === c)
    .sort((a, b) => a.t - b.t);
const satirIcerik = (o, ek) => {
  const s = o.sunucu.satir(o.K.kimlik.kanal, ek);
  return s ? satirCoz(o.K, s.veri) : null;
};

// ─────────────────────────────────────────── sayfada yol kaydı ───────────────────────────────────────────

/** Konumları sırayla yol kaydına verir: [enlem, boylam, t, doğruluk, hız] */
const ver = (t, L) => t.page.evaluate(L => L.forEach(p => yolKaydiEkle([p[0], p[1]], p[2], p[3], p[4])), L);
/** Kaydın tamamı (dönüş noktası dahil): bekleyen birleştirme önce yapılır, kayıt saklanıp depodan okunur */
const kayitHam = t =>
  t.page.evaluate(() => {
    ykGuncel();
    ykKaydet(true);
    return JSON.parse(localStorage.getItem('it_yolKaydi'));
  });
/** Kaydı siler (sayfa yeniden yüklenir; bellekteki kayıt da gider) */
async function kayitSil(t) {
  await t.page.evaluate(() => {
    ykKaydet(true);
    localStorage.removeItem('it_yolKaydi');
  });
  await t.yenile();
  dogrula((await t.depoOku('it_yolKaydi')) === null, 'kayıt silinemedi');
}
/** Karşılaştırma özeti: başlangıç, hareket, duraklamalar, geçilen yerler, yol, son konum */
const ozetle = Y =>
  JSON.stringify({
    b: [Y.b.t, Y.b.ll, Y.b.ad],
    h: Y.h && Y.h.t,
    d: Y.d.map(e => [e.t, e.s, e.ll, e.ad]),
    g: Y.g.map(e => [e.ad, e.t]),
    m: Math.round(Y.m),
    s: [Y.s.t, Y.s.ll, Y.s.ad]
  });

/** Sürücü izi (hızlı: hız bildirilir): 5 dk çıkışta, 6 km (200 m / 15 sn), 6. km'de 22 dk duraklama, 6 km daha, 4 dk varışta */
function surucuIzi(T0, hizli = true) {
  const L = [];
  let t = T0;
  const ekle = (m, v, j = 0) => {
    const ll = nokta(m);
    L.push([+(ll[0] + j * 0.00004).toFixed(6), +ll[1].toFixed(6), t, 8, hizli ? v : null]);
    t += 15000;
  };
  for (let i = 0; i <= 20; i++) ekle(0, 0, i % 2); // 08:00:00–08:05:00
  for (let m = 200; m <= 6000; m += 200) ekle(m, 13.3); // 08:05:15–08:12:30
  while (t <= T0 + 35 * DK) ekle(6000, 0, (t / 15000) % 2); // 08:12:45–08:35:00
  for (let m = 6200; m <= 12000; m += 200) ekle(m, 13.3); // 08:35:15–08:42:45
  while (t <= T0 + 47 * DK) ekle(12000, 0, (t / 15000) % 2); // 08:43:00–08:47:00
  return L;
}

// ─────────────────────────────────────────── bölümler ───────────────────────────────────────────

const BOLUMLER = {
  birim: {
    aciklama:
      'yol kaydı kuralları (duraklama, yürüyen kişi, aynı konum, yeni dönem, sınırlar, sırası karışık konumlar), not cümleleri, hesapsız telefon',
    async kos(o) {
      const K0 = kurulumUret({ kanalli: false, noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' }).cfg;
      const t = await o.telefon('B-birim', {
        kurulum: null,
        kurulumYolu: 'yok',
        konum: null,
        saat: SAAT('20:00:00'),
        depo: { it_cfg: K0 }
      });

      // 1) sürücü: hareket, duraklama, geçilen yerler, yol
      const T0 = SAAT('08:00:00'),
        IZ = surucuIzi(T0);
      await ver(t, IZ);
      const A = await kayitHam(t);
      dogrula(A && A.b.t === T0 && A.b.ad === 'Kocapınar', 'başlangıç: ' + JSON.stringify(A && A.b));
      dogrula(A.h && A.h.t === T0 + 5 * DK + 15000, 'hareket anı (ilk 150 m+ uzak konum, 08.05.15): ' + JSON.stringify(A.h));
      dogrula(
        A.d.length === 1 && A.d[0].t === T0 + 12 * DK + 30000 && A.d[0].s === T0 + 35 * DK + 15000 && A.d[0].ad === '',
        'duraklama (08.12.30–08.35.15, adsız: MGRS yazılır): ' + JSON.stringify(A.d)
      );
      dogrula(
        JSON.stringify(A.g.map(e => e.ad)) === JSON.stringify(['Kocapınar', 'Dereköy', 'Ilıca', 'Tepeören']),
        'geçilen yerler: ' + JSON.stringify(A.g)
      );
      dogrula(Math.abs(A.m - C.top) < 30, 'yol ≈ ' + Math.round(C.top) + ' m: ' + Math.round(A.m));
      dogrula(A.s.t === T0 + 47 * DK && A.s.ad === 'Tepeören', 'son konum: ' + JSON.stringify(A.s));
      o.not(
        'sürücü: hareket 08.05.15, duraklama 08.12.30–08.35.15 (yalnız 15 dk+ duruş), geçilen yerler sırayla, yol ' +
          Math.round(A.m) +
          ' m (rota ' +
          Math.round(C.top) +
          ' m)'
      );

      // 2) yürüyen kişi (hız yok, doğruluk 20 m): yürürken duraklama sayılmaz; 16 dk duruş duraklamadır
      await kayitSil(t);
      const T1 = SAAT('10:00:00'),
        Y_ = [];
      let ty = T1;
      const yy = (m, j = 0) => {
        const ll = nokta(m);
        Y_.push([+(ll[0] + j * 0.00003).toFixed(6), +ll[1].toFixed(6), ty, 20, null]);
        ty += 15000;
      };
      for (let i = 0; i < 12; i++) yy(0, i % 2);
      for (let m = 18; m <= 1206; m += 18) yy(m);
      const varis = ty - 15000;
      for (let i = 0; i < 64; i++) yy(1206, i % 2);
      const kalkisI = Y_.length;
      for (let m = 1224; m <= 1512; m += 18) yy(m);
      await ver(t, Y_);
      const W = await kayitHam(t);
      const ilkUzak = Y_.find(p => mesafe([Y_[0][0], Y_[0][1]], [p[0], p[1]]) > 150);
      dogrula(W.h && W.h.t === ilkUzak[2], 'yürüyüşte hareket anı: ' + JSON.stringify(W.h) + ' beklenen ' + ilkUzak[2]);
      dogrula(W.d.length === 1, 'yürürken duraklama sayılmamalı, 16 dk duruş bir duraklama: ' + JSON.stringify(W.d));
      const d0 = W.d[0],
        bitis = Y_.slice(kalkisI).find(p => mesafe(d0.ll, [p[0], p[1]]) > 150);
      dogrula(d0.t <= varis && d0.t >= varis - 150000, 'yürüyüşte duraklama başlangıcı varıştan en çok 2,5 dk önce: ' + (varis - d0.t));
      dogrula(d0.s === bitis[2], 'yürüyüşte duraklama sonu (150 m+ uzaklaşılan ilk konum): ' + d0.s + ' / ' + bitis[2]);
      dogrula(Math.abs(W.m - 1512) < 60, 'yürüyüş yolu ≈ 1512 m: ' + Math.round(W.m));
      o.not('yürüyen kişi (hızsız, ±20 m): yürüyüşte duraklama yok, 16 dk duruş duraklama, yol ' + Math.round(W.m) + ' m');

      // 3) aynı konum iki kez (aynı an; 300 ms sonra aynı yer) bir kez sayılır
      await kayitSil(t);
      const p1 = [39.7, 34.5, SAAT('11:00:00'), 10, 0],
        p2 = [nokta(200)[0], nokta(200)[1], SAAT('11:00:15'), 10, 0];
      await ver(t, [p1, p1, [p1[0], p1[1], p1[2] + 300, 10, 0], [p1[0] + 0.00002, p1[1], p1[2] + 700, 10, 0], p2]);
      const D = await kayitHam(t);
      dogrula(D.k && D.k.z.length === 2 && D.s.t === p2[2], 'aynı konum bir kez: ' + JSON.stringify(D.k && D.k.z));
      o.not('aynı konum (aynı an, 1 sn içinde aynı yer) bir kez işlendi');

      // 4) uzun duruş (4 sa 40 dk) yeni dönem: başlangıç duraklama yeri, hareket anı duraklamanın sonu; 4 saatlik konumsuzluk da yeni dönem
      await kayitSil(t);
      const U = [];
      let tu = SAAT('00:00:00');
      const uu = (m, ara) => {
        const ll = nokta(m);
        U.push([+ll[0].toFixed(6), +ll[1].toFixed(6), tu, 8, 0]);
        tu += ara;
      };
      for (let i = 0; i < 9; i++) uu(0, 15000);
      for (let m = 200; m <= 1200; m += 200) uu(m, m === 1200 ? 10 * DK : 15000);
      while (tu <= SAAT('04:43:30')) uu(1200, tu + 10 * DK > SAAT('04:43:30') ? 15000 : 10 * DK);
      for (const m of [1400, 1600, 1800]) uu(m, 15000);
      await ver(t, U);
      const L4 = await kayitHam(t);
      dogrula(
        L4.b.t === SAAT('00:03:30') && L4.h && L4.h.t === SAAT('04:43:45') && L4.d.length === 0 && Math.abs(L4.m - 600) < 5,
        'uzun duruştan sonra yeni dönem: ' + JSON.stringify({ b: L4.b.t, h: L4.h, d: L4.d, m: L4.m })
      );
      await ver(t, [[...nokta(1800), SAAT('08:50:00'), 8, 0]]);
      const L5 = await kayitHam(t);
      dogrula(
        L5.b.t === SAAT('08:50:00') && !L5.h && !L5.d.length && L5.m === 0,
        '4 saatlik aradan sonra yeni dönem: ' + JSON.stringify(L5.b)
      );
      o.not('4 sa 40 dk duruştan sonra yeni dönem (başlangıç duraklama yeri, hareket duraklamanın sonu); 4 saatlik aradan sonra da');

      // 5) sınırlar: 30 duraklama → kayıtta 20, satır özetinde toplam 30; kayıt ve özet küçük
      await kayitSil(t);
      const SN = [];
      let ts = SAAT('09:00:00'),
        xs = 0;
      const ss = (m, ara) => {
        const ll = nokta(m);
        SN.push([+ll[0].toFixed(6), +ll[1].toFixed(6), ts, 8, 0]);
        ts += ara;
      };
      for (let i = 0; i < 3; i++) ss(0, 15000);
      for (let i = 0; i < 30; i++) {
        for (let k = 0; k < 3; k++) ss((xs += i % 2 ? -200 : 200), 15000);
        for (let k = 0; k < 16; k++) ss(xs, DK);
      }
      await ver(t, SN);
      const L6 = await kayitHam(t),
        oz = await t.page.evaluate(() => ykOzet()),
        boy = (await t.page.evaluate(() => localStorage.getItem('it_yolKaydi'))).length;
      dogrula(
        L6.d.length === 20 && oz && oz.dn === 30 && oz.d.length === 5,
        'sınır: ' + JSON.stringify({ d: L6.d.length, dn: oz && oz.dn })
      );
      dogrula(JSON.stringify(oz).length < 1024 && boy < 20000, 'boyut: özet ' + JSON.stringify(oz).length + ' bayt, kayıt ' + boy);
      o.not(
        '30 duraklama: kayıtta son 20, özette son 5 ve toplam 30; özet ' + JSON.stringify(oz).length + ' bayt, kayıt ' + boy + ' karakter'
      );

      // 6) sırası karışık konumlar: 08.20–08.40 arası (uygulama kapalı) arka plan izinden sonra gelir
      const IZ1 = IZ.filter(p => p[2] < SAAT('08:20:00')),
        IZ2 = IZ.filter(p => p[2] >= SAAT('08:20:00') && p[2] < SAAT('08:40:00')),
        IZ3 = IZ.filter(p => p[2] >= SAAT('08:40:00'));
      await kayitSil(t);
      await ver(t, IZ1.concat(IZ3));
      const once = await kayitHam(t);
      dogrula(once.d.length === 0, 'arka plan konumları gelmeden duraklama görünmez (boşlukta): ' + JSON.stringify(once.d));
      await ver(t, IZ2.slice().reverse());
      const B1 = await kayitHam(t);
      dogrula(ozetle(B1) === ozetle(A), 'sonradan gelen konumlarla kayıt sırayla gelmiş gibi olmalı:\n' + ozetle(B1) + '\n' + ozetle(A));
      const zBoy = B1.k && B1.k.z.length;
      await ver(t, IZ2);
      const B2 = await kayitHam(t);
      dogrula(ozetle(B2) === ozetle(A) && B2.k && B2.k.z.length === zBoy, 'aynı arka plan konumları ikinci kez sayılmamalı');
      o.not(
        'uygulama kapalıyken (08.20–08.40) kaydedilen konumlar sonradan gelince duraklama ve yol sırayla gelmiş gibi; ikinci kez gelince değişmedi'
      );

      // dönemin ilk konumundan eski konumlar: dönem geriye uzar (08.40'tan sonrası önce, öncesi tersten)
      await kayitSil(t);
      await ver(t, IZ3);
      await ver(t, IZ1.concat(IZ2).reverse());
      const B3 = await kayitHam(t);
      dogrula(ozetle(B3) === ozetle(A), 'dönem geriye uzamalı:\n' + ozetle(B3) + '\n' + ozetle(A));
      o.not('dönemin ilk konumundan eski konumlar gelince dönem geriye uzadı (başlangıç 08.00)');

      // boşlukta dönüp aynı yere gelen araç (hız bildirmeyen): boşluk duraklama sayılmaz, yol iki kez sayılmaz (dönüş noktası 300+ konumdan sonra)
      const tri = k => 200 * (k % 120 < 60 ? k % 120 : 120 - (k % 120));
      const DON = [];
      for (let k = 0; k <= 420; k++) {
        const ll = nokta(tri(k));
        DON.push([+ll[0].toFixed(6), +ll[1].toFixed(6), SAAT('13:00:00') + k * 15000, 8, null]);
      }
      await kayitSil(t);
      await ver(t, DON);
      const R = await kayitHam(t);
      await kayitSil(t);
      await ver(t, DON.slice(0, 321).concat(DON.slice(400)));
      const R1 = await kayitHam(t);
      dogrula(
        R1.d.length === 1 && R1.d[0].t === SAAT('14:20:00'),
        'boşluk (14.20–14.40) arka plan konumları gelmeden aynı yere dönüldüğü için duraklama sanılır: ' + JSON.stringify(R1.d)
      );
      await ver(t, DON.slice(321, 400));
      const R2 = await kayitHam(t);
      dogrula(
        R2.d.length === 0 && ozetle(R2) === ozetle(R),
        'boşluk dolunca duraklama kalkmalı, kayıt sırayla gelmiş gibi:\n' + ozetle(R2) + '\n' + ozetle(R)
      );
      dogrula(Math.abs(R2.m - R1.m - 16000) < 50, 'boşluktaki 16 km bir kez eklenmeli: ' + Math.round(R1.m) + ' → ' + Math.round(R2.m));
      o.not('boşlukta 16 km gidip aynı yere dönen araç: arka plan konumları gelince sahte duraklama kalktı, 16 km bir kez eklendi');

      // giriş denetimi: saniye cinsinden an, bozuk konum, kaba doğruluk, ileri zaman
      await kayitSil(t);
      const an = await sayfaSaati(t);
      await ver(t, [
        [39.7, 34.5, Math.round((an - 60000) / 1000), 10, null],
        [NaN, 34.5, an - 50000, 10, null],
        [0, 0, an - 45000, 10, null],
        [39.71, 34.5, an - 40000, 900, null],
        [39.72, 34.5, an + 11 * DK, 10, null]
      ]);
      const G = await kayitHam(t);
      dogrula(G.b.t === Math.round((an - 60000) / 1000) * 1000 && G.s.t === G.b.t, 'giriş denetimi: ' + JSON.stringify(G.s));
      o.not('saniye cinsinden an çevrildi; bozuk konum, ±900 m doğruluk ve 11 dk ileri zaman alınmadı');

      // 7) not cümleleri (satır özetinden; güzergâhtan uzak uydurma yerler)
      const N = await t.page.evaluate(() => {
        const T = Date.parse('2026-03-12T09:00:00+03:00'),
          dk = 60000,
          a = ykNotKutulari(
            ykAc({
              v: 1,
              b: [T, 39.8, 34.5, 'Sınama Yolu', 1],
              h: T + 5 * dk,
              d: [[T + 20 * dk, T + 95 * dk, 39.8, 34.47, 'Deneme Köyü', 0]],
              g: ['Deneme Köyü', 'Sınama Mezrası', 'Örnek Kasabası'],
              m: 850,
              s: [T + 110 * dk, 39.8, 34.44, 'Örnek Kasabası', 8.3, 'Sınama Yolu']
            }),
            ''
          ),
          b = ykNotKutulari(
            ykAc({
              v: 1,
              b: [T, 39.8, 34.5, 'Deneme Köyü', 0],
              h: T + dk,
              d: [
                [T + 10 * dk, T + 30 * dk, 39.8, 34.49, 'Sınama Mezrası', 0],
                [T + 40 * dk, T + 60 * dk, 39.8, 34.48, '', 0],
                [T + 70 * dk, T + 90 * dk, 39.8, 34.47, 'Sınama Yolu', 1],
                [T + 100 * dk, T + 120 * dk, 39.8, 34.46, 'Örnek Kasabası', 0],
                [T + 130 * dk, 0, 39.8, 34.45, 'Örnek Kasabası', 0]
              ],
              dn: 8,
              g: [],
              m: 25400,
              s: [T + 150 * dk, 39.8, 34.45, 'Örnek Kasabası', 0, '']
            }),
            'Uzm.Çvş. Deneme BİR'
          ),
          c = ykNotKutulari(
            ykSonKonum({ ll: [39.8, 34.5], t: T, sp: 0 }),
            kisiNotKim({ tur: 'konvoy', plaka: '06 SNM 101', kom: 'Ütğm. Deneme ÜÇ' })
          );
        const S = x => saatEk(T + x * dk),
          H = x => saatEk(T + x * dk).split('’')[0];
        return {
          a,
          b,
          c,
          S: [5, 20, 95, 110, 1, 10, 30, 40, 60, 70, 90, 100, 120, 130, 150, 0].map(x => [x, S(x), H(x)]),
          mg: [mgrsDen(39.8, 34.48, 4), mgrsDen(39.8, 34.45, 4), mgrsDen(39.8, 34.44, 4), mgrsDen(39.8, 34.5, 4)]
        };
      });
      const S = x => N.S.find(y => y[0] === x)[1],
        H = x => N.S.find(y => y[0] === x)[2];
      const beklenen = {
        a: {
          olay: 'Örnek Kasabası İntikali',
          yer: 'ÖRNEK KASABASI, SINAMA YOLU (MGRS: ' + N.mg[2] + ')',
          maddeler: [
            'Saat ' + S(5) + ' Sınama Yolu üzerinden hareket edilmiştir.',
            'Saat ' +
              S(20) +
              ' Deneme Köyü mevkiinde duraklama yapılmış, 1 saat 15 dakika sonra saat ' +
              S(95) +
              ' tekrar hareket edilmiştir.',
            'Güzergâh boyunca Sınama Mezrası yakınlarından geçilmiştir.',
            'Saat ' + H(110) + ' itibarıyla Örnek Kasabası mevkiinde bulunulmakta olup intikale devam edilmektedir.',
            'Toplam yaklaşık 850 metre yol kat edilmiştir.'
          ]
        },
        b: {
          olay: 'Deneme Köyü – Örnek Kasabası İntikali (Uzm.Çvş. Deneme BİR)',
          yer: 'ÖRNEK KASABASI (MGRS: ' + N.mg[1] + ')',
          maddeler: [
            'Saat ' + S(1) + ' Deneme Köyü mevkiinden hareket edilmiştir.',
            'Saat ' + H(10) + ' öncesinde 3 duraklama daha yapılmıştır.',
            'Saat ' + S(10) + ' Sınama Mezrası mevkiinde duraklama yapılmış, 20 dakika sonra saat ' + S(30) + ' tekrar hareket edilmiştir.',
            'Saat ' +
              S(40) +
              ' ' +
              N.mg[0] +
              ' koordinatlı noktada duraklama yapılmış, 20 dakika sonra saat ' +
              S(60) +
              ' tekrar hareket edilmiştir.',
            'Saat ' + S(70) + ' Sınama Yolu üzerinde duraklama yapılmış, 20 dakika sonra saat ' + S(90) + ' tekrar hareket edilmiştir.',
            'Saat ' +
              S(100) +
              ' Örnek Kasabası mevkiinde duraklama yapılmış, 20 dakika sonra saat ' +
              S(120) +
              ' tekrar hareket edilmiştir.',
            'Saat ' + S(130) + ' Örnek Kasabası mevkiinde duraklama yapılmıştır; duraklama devam etmektedir.',
            'Saat ' + H(150) + ' itibarıyla Örnek Kasabası mevkiinde bulunulmaktadır.',
            'Toplam yaklaşık 25 km yol kat edilmiştir.'
          ]
        },
        c: {
          olay: 'Konum Bildirimi (06 SNM 101 plakalı araç, Ütğm. Deneme ÜÇ)',
          yer: 'MGRS: ' + N.mg[3],
          maddeler: ['Saat ' + H(0) + ' itibarıyla ' + N.mg[3] + ' koordinatlı noktada bulunulmaktadır.']
        }
      };
      for (const k of ['a', 'b', 'c'])
        dogrula(
          JSON.stringify(N[k]) === JSON.stringify(beklenen[k]),
          'not cümleleri (' + k + '):\n' + JSON.stringify(N[k], null, 1) + '\nbeklenen:\n' + JSON.stringify(beklenen[k], null, 1)
        );
      o.not(
        'not cümleleri: yoldan hareket, süreli ve süren duraklama, önceki duraklama sayısı, MGRS, geçilen yerler, yol, araç için konum bildirimi'
      );

      // 7b) uzun not: mesaj 2000 harfle sınırlı; madde aralarından parçalanır, komutanın telefonu parçaları (karışık sırada da) birleştirir
      const UN = await t.page.evaluate(() => {
        const M = Array.from(
          { length: 60 },
          (_, i) =>
            i + 1 + '. Saat 10.' + String(i % 60).padStart(2, '0') + '’da Deneme Geçidi’nden geçilmiş, intikale sıralı devam edilmiştir.'
        );
        const not =
          'Komutanım Müsaadenizle;\n\nOLAY:\nUzun Deneme İntikali\n\nOLAY YERİ:\nDENEME\n\nOLAY TARİHİ:\n121600 MAR C 26\n\nOLAY ÖZETİ:\n\n' +
          M.join('\n\n') +
          '\n\nArz ederim.';
        const P = notParcalar(not),
          n = P.length,
          kim = { c: 'kisi1', ad: 'Deneme' },
          t0 = Date.now(),
          parca = P.map((x, i) => ({ id: 'p' + i, t: t0 + i, kim, txt: x })),
          // listede parçalar ters sırada; araya başkasının ve kişinin eski notunun parçası girer
          L = [{ id: 'e', t: t0 - 60000, kim, txt: '(2/' + n + ')\n\nESKİ PARÇA' }]
            .concat(parca.slice().reverse())
            .concat([{ id: 'b', t: t0 + 5, kim: { c: 'baska', ad: 'B' }, txt: '(2/' + n + ')\n\nBAŞKASI' }]);
        return {
          n,
          uzun: not.length,
          boylar: P.map(x => x.length),
          ilk: bilgiNotuMu(P[0]) && /\n\n\(1\/\d+, devamı sonraki mesajda\)$/.test(P[0]),
          sonraki: P.slice(1).every((x, i) => x.startsWith('(' + (i + 2) + '/' + n + ')\n\n') && !bilgiNotuMu(x)),
          birlesik: notBirlestir(L, parca[0]).txt === not,
          eksik: notBirlestir(
            L.filter(x => x.id !== 'p1'),
            parca[0]
          ).txt.endsWith('\n\n(Notun 1 parçası henüz gelmedi.)'),
          kisa: JSON.stringify(notParcalar('Komutanım,\n\nOLAY;\nKısa')) === JSON.stringify(['Komutanım,\n\nOLAY;\nKısa'])
        };
      });
      dogrula(
        UN.n >= 3 && UN.boylar.every(x => x <= 2000) && UN.ilk && UN.sonraki && UN.birlesik && UN.eksik && UN.kisa,
        'uzun not parçaları: ' + JSON.stringify(UN)
      );
      o.not('uzun not (' + UN.uzun + ' harf) ' + UN.n + ' parçaya bölündü (' + UN.boylar.join(', ') + ' harf); karışık sırada da birleşti');

      // 7c) komutanın telefonunda özete kişinin telefonu kilitliyken gelen iz eklenir (ykUzat): sürmekte olan duraklama biter, yol
      // eklenir, yeni duraklama bulunur; iz yoksa (yalnız son konum) duraklamanın bitiş anı "son görüldüğü saatten sonra" yazılır
      const UZ = await t.page.evaluate(() => {
        const DK = 60000,
          t0 = Math.floor((Date.now() - 3 * 3600e3) / DK) * DK,
          A = [39.7, 34.45],
          S = [39.72, 34.45],
          Q = [39.75, 34.45],
          Y = {
            b: { t: t0, ll: A, ad: '', r: 0 },
            h: t0 + 5 * DK,
            d: [{ t: t0 + 30 * DK, s: 0, ll: S, ad: '', r: 0 }],
            dn: 0,
            g: [],
            m: 2300,
            s: { t: t0 + 40 * DK, ll: S, ad: '', sp: 0, yol: '' }
          },
          P = [];
        for (let i = 1; i <= 30; i++) P.push([S[0] + 0.00005 * (i % 2), S[1], t0 + 40 * DK + i * 10000]);
        const kalkis = t0 + 46 * DK;
        for (let i = 0; i <= 30; i++) P.push([S[0] + ((Q[0] - S[0]) * i) / 30, S[1], kalkis + i * 10000]);
        const varis = kalkis + 300000;
        for (let i = 1; i <= 120; i++) P.push([Q[0], Q[1], varis + i * 10000]);
        const Z = ykUzat(Y, P, 0),
          Z2 = ykUzat(Y, [[Q[0], Q[1], t0 + 80 * DK]], 0),
          saat = x => saatEk(x).split('’')[0];
        return {
          d: Z.d.map(e => [e.t - t0, e.s ? e.s - t0 : 0, e.so ? e.so - t0 : 0]),
          dn: Z.dn,
          m: Math.round(Z.m),
          s: [Z.s.t - t0, Z.s.ll],
          sonP: P[P.length - 1][2] - t0,
          madde: ykNotKutulari(Z, 'Deneme').maddeler,
          d2: Z2.d.map(e => [e.s ? e.s - t0 : 0, e.so ? e.so - t0 : 0]),
          madde2: ykNotKutulari(Z2, 'Deneme').maddeler,
          saatSon: saat(Z.s.t),
          saatGor: saatEk(t0 + 40 * DK),
          ayni: Y.d.length === 1 && Y.d[0].s === 0 && Y.m === 2300 && Y.s.t === t0 + 40 * DK
        };
      });
      const DK_ = 60000;
      dogrula(
        UZ.ayni &&
          UZ.d.length === 2 &&
          UZ.d[0][1] === 46 * DK_ + 30000 &&
          !UZ.d[0][2] &&
          UZ.d[1][0] === 51 * DK_ &&
          !UZ.d[1][1] &&
          UZ.dn === 2 &&
          UZ.m > 5550 &&
          UZ.m < 5700 &&
          UZ.s[0] === UZ.sonP &&
          UZ.madde.some(x => /duraklama yapılmış, \d+ dakika sonra saat .+ tekrar hareket edilmiştir\./.test(x)) &&
          UZ.madde.some(x => /duraklama devam etmektedir\./.test(x)) &&
          UZ.madde.some(x => x.startsWith('Saat ' + UZ.saatSon + ' itibarıyla')),
        'kilitli telefonun izi özete eklenmedi: ' + JSON.stringify(UZ)
      );
      dogrula(
        UZ.d2.length === 1 &&
          UZ.d2[0][0] === 80 * DK_ &&
          UZ.d2[0][1] === 40 * DK_ &&
          UZ.madde2.some(x => x.includes('duraklama yapılmış, saat ' + UZ.saatGor + 'n sonra tekrar hareket edilmiştir.')),
        'izsiz son konumda duraklamanın bitişi: ' + JSON.stringify({ d2: UZ.d2, madde2: UZ.madde2, saatGor: UZ.saatGor })
      );
      o.not(
        'kilitli telefonun izi özete eklendi: duraklama bitti, ' +
          (UZ.m - 2300) +
          ' m yol ve yeni duraklama; izsizde "saatten sonra hareket"'
      );

      // 8) hesabı (ve kanalı) olmayan telefon: not uygulama içinden gitmez, hesap penceresi açılmaz, "Konvoya mesaj" düğmesi durur
      await tikla(t, '#bNot');
      await acikBekle(t, 'ovNot');
      await tikla(t, '#notSkOlay');
      await t.page.fill('#nyOlay', 'Nizamiye bölgesi boyama faaliyeti');
      await t.page.fill('#nyOzet', 'Faaliyet icra edilmiştir.');
      await tikla(t, '#nyOlustur');
      await ilerlet(t, 1500);
      const h = await t.page.evaluate(() => ({
        metin: document.getElementById('nyMetin').textContent,
        satir: (() => {
          const e = document.querySelector('#nyCikti [data-gitti]');
          return e && !e.hidden ? e.textContent : '';
        })(),
        konvoy: !document.getElementById('nyKonvoy').hidden,
        hesap: !!document.querySelector('#ovHesap.open'),
        gitti: localStorage.getItem('it_notGitti')
      }));
      dogrula(
        /^Komutanım Müsaadenizle;/.test(h.metin) && !h.satir && h.konvoy && !h.hesap && h.gitti === null,
        'hesapsız telefonda not uygulama içinden gitmemeli: ' + JSON.stringify(h)
      );
      o.not('hesapsız telefonda not oluşturuldu; uygulama içinden gönderilmedi, hesap penceresi açılmadı');
    }
  },

  kisi: {
    aciklama: 'canlı konum paylaşan kişinin "Başka olay" notu, uygulama içinden gönderilmesi; komutanın telefonunda kişinin notları',
    async kos(o) {
      const BAS = KISA_NOKTALAR[0],
        SON = nokta(C.top);
      const P = await o.telefon('P-kisi', { hesap: o.hesapS, konum: [BAS[4], BAS[5]], saat: SAAT('08:00:00') });
      await menuSec(P, MENU.canliKonum);
      await bekle(() => P.page.evaluate(() => !!document.getElementById('canliSerit')), { aciklama: 'canlı konum şeridi çıkmadı' });
      await bekleyis(P, [BAS[4], BAS[5]], { dk: 4, adimSn: 30 });
      const s1 = await surus(P, C, { dan: 0, a: 6000, hiz: 12, adimSn: 10 });
      const varis = s1.iz[s1.iz.length - 1].t;
      await bekleyis(P, nokta(6000), { dk: 17, adimSn: 30 });
      const s2 = await surus(P, C, { dan: 6000, a: C.top, hiz: 12, adimSn: 10 });
      await bekleyis(P, SON, { dk: 1, adimSn: 30 });
      const Y = await P.page.evaluate(() => JSON.parse(JSON.stringify(ykGuncel())));
      const hBek = s1.iz.find(x => x.m > 150).t,
        sBek = s2.iz.find(x => x.m - 6000 > 150).t;
      dogrula(Y && Y.b.ad === 'Kocapınar' && Y.s.ad === 'Tepeören', 'kayıt başı ve sonu: ' + JSON.stringify(Y && [Y.b, Y.s]));
      // yerinde duran telefon konumu 15 sn'de bir alır (000 KNM, v248): kalkış en çok o kadar (ve sınamanın bir adımı) geç görülür
      const PAY = 26000;
      dogrula(Y.h && Math.abs(Y.h.t - hBek) < PAY, 'hareket anı: ' + JSON.stringify(Y.h) + ' beklenen ' + hBek);
      dogrula(
        Y.d.length === 1 && Math.abs(Y.d[0].t - varis) <= 15000 && Math.abs(Y.d[0].s - sBek) < PAY,
        'duraklama: ' + JSON.stringify(Y.d) + ' varış ' + varis + ' kalkış ' + sBek
      );
      dogrula(Math.abs(Y.m - C.top) / C.top < 0.03, 'yol: ' + Math.round(Y.m));
      dogrula(
        ['Dereköy', 'Ilıca'].every(a => Y.g.some(e => e.ad === a)),
        'geçilen yerler: ' + JSON.stringify(Y.g)
      );

      // not: güzergâh var ama intikal yok, telefon hareket etti → "Başka olay" yol kaydından dolu açılır
      await tikla(P, '#bNot');
      await acikBekle(P, 'ovNot');
      const sekme = await P.page.evaluate(() => ({
        olay: !document.getElementById('notOlay').hidden,
        intikal: !document.getElementById('notIntikal').hidden
      }));
      dogrula(sekme.olay && !sekme.intikal, 'not "Başka olay" sekmesiyle açılmalı: ' + JSON.stringify(sekme));
      const V = await P.page.evaluate(
        ([Y]) => {
          const r5 = x => Math.round(x * 1e5) / 1e5,
            mg = ll => mgrsDen(r5(ll[0]), r5(ll[1]), 4);
          return {
            olay: document.getElementById('nyOlay').value,
            yer: document.getElementById('nyYer').value,
            tarih: document.getElementById('nyTarih').value,
            ozet: document.getElementById('nyOzet').value,
            S: [saatEk(Y.h.t), saatEk(Y.d[0].t), saatEk(Y.d[0].s), saatEk(Y.s.t).split('’')[0]],
            mgS: mg(Y.s.ll),
            mgD: mg(Y.d[0].ll)
          };
        },
        [Y]
      );
      const M = [
        'Saat ' + V.S[0] + ' Kocapınar mevkiinden hareket edilmiştir.',
        'Saat ' +
          V.S[1] +
          ' ' +
          V.mgD +
          ' koordinatlı noktada duraklama yapılmış, ' +
          sure(Y.d[0].t, Y.d[0].s) +
          ' sonra saat ' +
          V.S[2] +
          ' tekrar hareket edilmiştir.',
        'Güzergâh boyunca Dereköy ve Ilıca yakınlarından geçilmiştir.',
        'Saat ' + V.S[3] + ' itibarıyla Tepeören mevkiinde bulunulmaktadır.',
        'Toplam yaklaşık 12 km yol kat edilmiştir.'
      ];
      dogrula(V.olay === 'Kocapınar – Tepeören İntikali', 'olay: ' + V.olay);
      dogrula(V.yer === 'TEPEÖREN (MGRS: ' + V.mgS + ')', 'olay yeri: ' + V.yer);
      dogrula(/^12\d{4} MAR C 26$/.test(V.tarih), 'olay tarihi: ' + V.tarih);
      dogrula(V.ozet === M.join('\n'), 'olay özeti:\n' + V.ozet + '\nbeklenen:\n' + M.join('\n'));
      // notta yazılan saatlerle süre tutmalı ("08.12’de … 17 dakika sonra saat 08.29’da"; saniyeler yuvarlanıp 18 yazılmamalı)
      const ds = /Saat (\d\d)\.(\d\d)’\S+ .* duraklama yapılmış, (\d+) dakika sonra saat (\d\d)\.(\d\d)’/.exec(V.ozet);
      dogrula(
        ds && +ds[4] * 60 + +ds[5] - (+ds[1] * 60 + +ds[2]) === +ds[3],
        'duraklama süresi yazılan saatlerle tutmalı: ' + (ds && ds[0])
      );
      await cek(P, 'kisi-baska-olay');

      // "Notu oluştur": metin biçimi; uygulama içinden bir kez gider (aynı metin yeniden gitmez, değişen metin gider)
      await tikla(P, '#nyOlustur');
      const not1 = notBicim(V.olay, V.yer, V.tarih, M);
      await P.page.waitForFunction(m => document.getElementById('nyMetin').textContent === m, not1, { timeout: 10000 });
      const gittiYazi = () =>
        P.page.evaluate(() => {
          const e = document.querySelector('#nyCikti [data-gitti]');
          return { yazi: e && !e.hidden ? e.textContent : '', konvoy: !document.getElementById('nyKonvoy').hidden };
        });
      await bekle(async () => (await gittiYazi()).yazi === 'Konvoya mesaj olarak da gönderildi.', {
        aciklama: 'gönderildi yazısı çıkmadı',
        zamanAsimi: 20000
      });
      dogrula(!(await gittiYazi()).konvoy, '"Konvoya mesaj olarak gönder" düğmesi gizlenmeli (not zaten gitti)');
      await o.sunucu.bekle(() => notMesajlari(o, o.hesapS.c).length === 1, { aciklama: 'not mesaj olarak gitmedi' });
      dogrula(notMesajlari(o, o.hesapS.c)[0].txt === not1, 'giden mesaj notun kendisi olmalı');
      // komutanların telefonuna bildirim: mesajın içeriksiz bildirimi ("Yeni mesaj (Konvoy)", gönderen hariç); not metni bildirime gitmez
      await o.sunucu.bekle(
        () => o.sunucu.bildirimler.some(x => x.kaynak === 'bildir' && x.metin === 'Yeni mesaj (Konvoy)' && x.haric === o.hesapS.c),
        { aciklama: 'not için mesaj bildirimi gitmedi: ' + JSON.stringify(o.sunucu.bildirimler.slice(-3)).slice(0, 300) }
      );
      dogrula(!o.sunucu.bildirimler.some(x => /OLAY|Kocapınar/.test(String(x.metin))), 'bildirimde notun metni olmamalı');
      await P.page.evaluate(() => document.querySelector('#nyCikti [data-gitti]').scrollIntoView({ block: 'center' }));
      await cek(P, 'kisi-not-gitti');
      await tikla(P, '#nyOlustur');
      await bekle(async () => /gönderilmişti/.test((await gittiYazi()).yazi), { aciklama: 'aynı not yazısı çıkmadı' });
      await ilerlet(P, 3000);
      dogrula(notMesajlari(o, o.hesapS.c).length === 1, 'aynı not ikinci kez gitmemeli');
      const olay2 = 'Kocapınar – Tepeören Dönüş İntikali';
      await P.page.fill('#nyOlay', olay2);
      await tikla(P, '#nyOlustur');
      const not2 = notBicim(olay2, V.yer, V.tarih, M);
      await o.sunucu.bekle(() => notMesajlari(o, o.hesapS.c).length === 2, { aciklama: 'değişen not gitmedi' });
      dogrula(notMesajlari(o, o.hesapS.c)[1].txt === not2, 'değişen not: ' + notMesajlari(o, o.hesapS.c)[1].txt.slice(0, 120));
      const pay = await paylasimYakala(P, () => tikla(P, '#nyPaylas'));
      dogrula(pay && pay.metin === not2, '"Paylaş" notu paylaşmalı');
      o.not(
        'kişinin notu: "Başka olay" yol kaydından dolu; uygulama içinden bir kez gitti (içeriksiz "Yeni mesaj (Konvoy)" bildirimiyle), aynı not yeniden gitmedi, değişen not gitti'
      );

      // pencere yeniden açılınca elle yazılan olay kalır, kendiliğinden yazılan özet yenilenir; taslakta yalnız elle yazılan
      await pencereKapat(P, 'ovNot');
      await bekleyis(P, SON, { dk: 2, adimSn: 30 });
      await tikla(P, '#bNot');
      await acikBekle(P, 'ovNot');
      const Y2 = await P.page.evaluate(() => JSON.parse(JSON.stringify(ykGuncel())));
      const V2 = await P.page.evaluate(
        ([t]) => ({
          olay: document.getElementById('nyOlay').value,
          ozet: document.getElementById('nyOzet').value,
          h: saatEk(t).split('’')[0]
        }),
        [Y2.s.t]
      );
      const taslak = (await P.depoOku('it_notTaslak')) || {};
      dogrula(V2.olay === olay2, 'elle yazılan olay kalmalı: ' + V2.olay);
      dogrula(
        Y2.s.t > Y.s.t && V2.ozet.split('\n')[3] === 'Saat ' + V2.h + ' itibarıyla Tepeören mevkiinde bulunulmaktadır.',
        'özet yenilenmeli: ' + V2.ozet
      );
      dogrula(taslak.olay && taslak.olay.o === olay2 && !taslak.olay.z, 'taslak: ' + JSON.stringify(taslak.olay));
      await pencereKapat(P, 'ovNot');
      o.not('yeniden açılınca elle yazılan olay korundu, özet son konuma göre yenilendi; taslakta yalnız elle yazılan');

      // canlı konum satırında kısa yol özeti
      const v = satirIcerik(o, 'v' + o.hesapS.c);
      dogrula(v && v.yk && v.yk.v === 1, 'satırda yol özeti yok');
      dogrula(
        JSON.stringify(v.yk).length < 1024 &&
          v.yk.d.length === 1 &&
          v.yk.b[3] === 'Kocapınar' &&
          ['Dereköy', 'Ilıca'].every(a => v.yk.g.includes(a)),
        'yol özeti: ' + JSON.stringify(v.yk)
      );
      o.not('canlı konum satırındaki yol özeti ' + JSON.stringify(v.yk).length + ' bayt');
      yaz('\n--- kişinin telefonunda kendiliğinden yazılan not ---\n' + not1 + '\n---\n');

      // komutan: kişinin ayrıntısında gönderdiği son not ve kişi için hazırlanan not
      const W = await o.telefon('W-komutan', { hesap: o.hesapA, konum: [39.75, 34.45], saat: await sayfaSaati(P) });
      const isaret = W.page.locator('.leaflet-marker-pane .arac-isaret', { has: W.page.locator('.arac-plaka', { hasText: 'Murat' }) });
      await bekle(
        async () => {
          await ilerlet(W, 5000);
          return (await isaret.count()) > 0;
        },
        { aciklama: 'kişinin işareti çıkmadı', zamanAsimi: 60000 }
      );
      await bekle(
        async () => {
          await ilerlet(W, 6000);
          return W.page.evaluate(c => !!kisiSonNot(c), o.hesapS.c);
        },
        { aciklama: 'kişinin notu komutanın telefonuna gelmedi', zamanAsimi: 60000 }
      );
      await isaret
        .first()
        .click({ timeout: 8000 })
        .catch(() => isaret.first().evaluate(e => e.click()));
      await W.page.waitForSelector('#ovAracD.open');
      const n2 = notMesajlari(o, o.hesapS.c)[1];
      const ay = await W.page.evaluate(() => ({
        son: (document.querySelector('#ovAracD [data-is="sonNot"]') || {}).textContent || '',
        hazirla: (document.querySelector('#ovAracD .p-alt [data-is="not"]') || {}).textContent || ''
      }));
      // telefonların sahte saatleri birbirinden ayrı ilerler: beklenen, notun komutanın saatiyle zamanıdır (190 msjSaat)
      const n2Saat = await W.page.evaluate(c => saatEk(kisiSonNot(c).t).split('’')[0], o.hesapS.c);
      dogrula(ay.son.includes(olay2) && ay.son.includes('Gönderdiği bilgi notu · saat ' + n2Saat), 'ayrıntıda son not: ' + ay.son);
      dogrula(ay.hazirla.trim() === 'Bilgi notu hazırla', 'not hazırla düğmesi: ' + ay.hazirla);
      await tasmaYok(W, '#ovAracD .sheet', 'kişi ayrıntısı');
      await cek(W, 'komutan-kisi-ayrinti');
      await tikla(W, '#ovAracD [data-is="sonNot"]');
      await acikBekle(W, 'ovKisiNot');
      dogrula((await deger(W, 'knMetin')) === not2, 'gönderdiği not tam açılmalı');
      dogrula(/kendisinin uygulamadan gönderdiği not/.test(await W.page.textContent('#knAciklama')), 'gönderdiği notun açıklaması');
      const p2 = await paylasimYakala(W, () => tikla(W, '#knPaylas'));
      dogrula(p2 && p2.metin === not2, 'gönderdiği not paylaşılmalı');
      await pencereKapat(W, 'ovKisiNot');
      await tikla(W, '#ovAracD .p-alt [data-is="not"]');
      await acikBekle(W, 'ovKisiNot');
      const kn = await deger(W, 'knMetin'),
        kim = v.plaka,
        yk = satirIcerik(o, 'v' + o.hesapS.c).yk,
        ykSaat = await W.page.evaluate(t => saatEk(t).split('’')[0], yk.s[0]),
        ykMg = await W.page.evaluate(ll => mgrsDen(ll[0], ll[1], 4), [yk.s[1], yk.s[2]]);
      const Mw = M.slice();
      Mw[3] = 'Saat ' + ykSaat + ' itibarıyla Tepeören mevkiinde bulunulmaktadır.';
      const knTarih = (/OLAY TARİHİ:\n([^\n]+)/.exec(kn) || [])[1] || '';
      dogrula(/^12\d{4} MAR C 26$/.test(knTarih), 'komutanın notunda tarih: ' + knTarih);
      dogrula(
        kn === notBicim('Kocapınar – Tepeören İntikali (' + kim + ')', 'TEPEÖREN (MGRS: ' + ykMg + ')', knTarih, Mw),
        'komutanın hazırladığı not:\n' + kn
      );
      await cek(W, 'komutan-kisi-notu');
      const p3 = await paylasimYakala(W, () => tikla(W, '#knPaylas'));
      dogrula(p3 && p3.metin === kn, 'komutanın notu paylaşılmalı');
      dogrula((await W.depoOku('it_notTaslak')) === null, 'komutanın kendi "Başka olay" taslağı değişmemeli');
      await pencereKapat(W, 'ovKisiNot');
      o.not(
        'komutan: kişinin ayrıntısında gönderdiği son not (başlık ve saat) tam açıldı ve paylaşıldı; kişi için not hazırlandı (' + kim + ')'
      );
      yaz('\n--- komutanın telefonunda kişi için hazırlanan not ---\n' + kn + '\n---\n');

      // uzun not (mesaj 2000 harfle sınırlı): parçalar sırayla gider, komutanın telefonunda tek not olarak açılır
      await pencereKapat(W, 'ovAracD');
      await tikla(P, '#bNot');
      await acikBekle(P, 'ovNot');
      const uzun = Array.from(
        { length: 40 },
        (_, i) =>
          'Saat 09.' +
          String(10 + i).padStart(2, '0') +
          '’da Deneme Geçidi kontrol noktasından geçilmiş, araçlar sıralı olarak intikale devam etmiştir.'
      );
      await P.page.fill('#nyOzet', uzun.join('\n'));
      const once = tumMesajlar(o, o.hesapS.c).length;
      await tikla(P, '#nyOlustur');
      const not3 = await P.page.textContent('#nyMetin');
      dogrula(not3.length > 4000 && not3.includes(uzun[39]), 'uzun not oluşmadı: ' + not3.length);
      await bekle(async () => (await gittiYazi()).yazi === 'Konvoya mesaj olarak da gönderildi.', {
        aciklama: 'uzun not gönderildi yazısı çıkmadı',
        zamanAsimi: 20000
      });
      const par = tumMesajlar(o, o.hesapS.c).slice(once);
      dogrula(
        par.length >= 3 &&
          par.every(m => m.txt.length <= 2000) &&
          /\n\n\(1\/\d+, devamı sonraki mesajda\)$/.test(par[0].txt) &&
          par.slice(1).every((m, i) => m.txt.startsWith('(' + (i + 2) + '/' + par.length + ')\n\n')),
        'uzun notun parçaları: ' + par.map(m => m.txt.length + ' ' + JSON.stringify(m.txt.slice(0, 24))).join(' | ')
      );
      await bekle(
        async () => {
          await ilerlet(W, 6000);
          return W.page.evaluate(([c, t]) => (kisiSonNot(c) || {}).txt === t, [o.hesapS.c, not3]);
        },
        { aciklama: 'uzun not komutanın telefonunda birleşmedi', zamanAsimi: 60000 }
      );
      await isaret
        .first()
        .click({ timeout: 8000 })
        .catch(() => isaret.first().evaluate(e => e.click()));
      await W.page.waitForSelector('#ovAracD.open');
      await tikla(W, '#ovAracD [data-is="sonNot"]');
      await acikBekle(W, 'ovKisiNot');
      dogrula((await deger(W, 'knMetin')) === not3, 'uzun not tam açılmalı');
      await pencereKapat(W, 'ovKisiNot');
      o.not('uzun not (' + not3.length + ' harf) ' + par.length + ' mesaj olarak gitti; komutanın telefonunda tek not olarak açıldı');
    }
  },

  intikal: {
    aciklama:
      'intikalde not intikal sekmesiyle açılır, "Başka olay"da yalnız olay yeri dolar; "Notu gönder" uygulama içinden de bir kez gider',
    async kos(o) {
      const BAS = KISA_NOKTALAR[0];
      const I = await o.telefon('I-intikal', { hesap: o.hesapA, konum: [BAS[4], BAS[5]], saat: SAAT('08:00:00') });
      await intikalBaslat(I);
      await surus(I, C, { dan: 0, a: 1000, hiz: 12, adimSn: 10 });
      await tikla(I, '#bNot');
      await acikBekle(I, 'ovNot');
      const s = await I.page.evaluate(() => ({
        olay: !document.getElementById('notOlay').hidden,
        intikal: !document.getElementById('notIntikal').hidden
      }));
      dogrula(s.intikal && !s.olay, 'intikalde not intikal sekmesiyle açılmalı: ' + JSON.stringify(s));
      await tikla(I, '#notSkOlay');
      const k = await I.page.evaluate(() => {
        const d = id => document.getElementById(id).value;
        return { olay: d('nyOlay'), ozet: d('nyOzet'), yer: d('nyYer') };
      });
      dogrula(
        !k.olay && !k.ozet && /^KOCAPINAR \(MGRS: 36S [A-Z]{2} \d{4} \d{4}\)$/.test(k.yer),
        'intikalde "Başka olay": ' + JSON.stringify(k)
      );
      await tikla(I, '#notSkIntikal');
      await I.page.waitForFunction(() => !document.getElementById('nPaylas').disabled, null, { timeout: 15000 });
      const p1 = await paylasimYakala(I, () => tikla(I, '#nPaylas'));
      dogrula(p1 && /^Komutanım,/.test(p1.metin), 'intikal notu paylaşılmalı: ' + JSON.stringify(p1));
      await o.sunucu.bekle(() => notMesajlari(o, o.hesapA.c).length === 1, { aciklama: 'intikal notu uygulama içinden gitmedi' });
      dogrula(notMesajlari(o, o.hesapA.c)[0].txt === p1.metin.trim(), 'giden intikal notu paylaşılanla aynı olmalı');
      await I.page.waitForFunction(() => /Konvoya mesaj olarak da gönderildi\./.test(document.getElementById('nAdim').textContent), null, {
        timeout: 15000
      });
      await cek(I, 'intikal-not-gitti');
      const p2 = await paylasimYakala(I, () => tikla(I, '#nPaylas'));
      await ilerlet(I, 3000);
      if (p2 && p2.metin === p1.metin) {
        dogrula(notMesajlari(o, o.hesapA.c).length === 1, 'aynı intikal notu ikinci kez gitmemeli');
        dogrula(/gönderilmişti/.test(await I.page.textContent('#nAdim')), 'aynı not yazısı: ' + (await I.page.textContent('#nAdim')));
        o.not('intikal notu: "Notu gönder" uygulama içinden bir kez gitti; aynı metin yeniden gitmedi');
      } else {
        await o.sunucu.bekle(() => notMesajlari(o, o.hesapA.c).length === 2, { aciklama: 'değişen intikal notu gitmedi' });
        o.not('intikal notu: "Notu gönder" uygulama içinden gitti; metin değiştiği için ikinci kez de gitti');
      }
      // araçtaki (intikaldeki) telefona subaydan gelen bilgi notu "Komutan mesajı → Anlaşıldı" kutusunu açmaz (rapordur, emir değil);
      // aynı kişinin düz mesajı açar
      const ku = await I.page.evaluate(not => {
        const m = txt => ({ id: 'zz' + txt.length, t: Date.now(), kim: { c: 'zz9sinama', ad: 'Ütğm. Deneme ÜÇ' }, txt });
        return { emir: kutuUygun(m('Konvoy 10 dakika sonra mola verecek.')), not: kutuUygun(m(not)) };
      }, p1.metin);
      dogrula(ku.emir === true && ku.not === false, 'komutan mesajı kutusu (düz mesaj açar, bilgi notu açmaz): ' + JSON.stringify(ku));
      o.not('subaydan gelen bilgi notu araçtaki telefonda "Anlaşıldı" kutusunu açmıyor; düz komutan mesajı açıyor');
      await pencereKapat(I, 'ovNot');
    }
  }
};

async function main() {
  if (process.argv.includes('--liste')) {
    for (const [k, v] of Object.entries(BOLUMLER)) yaz(k.padEnd(10) + v.aciklama);
    return 0;
  }
  const istenen = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const adlar = istenen.length ? istenen : Object.keys(BOLUMLER);
  for (const a of adlar) if (!BOLUMLER[a]) throw new Error('bilinmeyen bölüm: ' + a);
  fs.mkdirSync(EKRAN, { recursive: true });
  const K = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
  const dunya = await dunyaKur({ kurulum: K });
  const tarayici = await tarayiciAc();
  const o = {
    sunucu: dunya.sunucu,
    K,
    hesapA: hazirHesap(dunya.sunucu, K, { profil: KISILER.kurucu, kurucu: true }),
    hesapS: hazirHesap(dunya.sunucu, K, { profil: KISILER.surucu }),
    telefonlar: [],
    hatalar: [],
    atlanan: [],
    not: m => yaz('   · ' + m),
    /** sahte saatli telefon; varsayılan: yerel kurulum, uzaktan izleme kapalı */
    async telefon(ad, sec = {}) {
      const t = await saatliTelefon(tarayici, dunya.sunucu, {
        url: dunya.url,
        ad,
        kurulum: sec.kurulum === undefined ? K : sec.kurulum,
        kurulumYolu: sec.kurulumYolu || 'yerel',
        ...sec,
        depo: { it_izle: 0, ...(sec.depo || {}) }
      });
      o.telefonlar.push(t);
      return t;
    }
  };
  let kod = 0;
  const bas0 = Date.now();
  try {
    for (const a of adlar) {
      yaz('▶ ' + a + ' – ' + BOLUMLER[a].aciklama);
      const bas = Date.now();
      try {
        await BOLUMLER[a].kos(o);
        yaz('  ✓ ' + a + ' (' + Math.round((Date.now() - bas) / 1000) + ' sn)');
      } catch (e) {
        kod = 1;
        yaz('  ✗ ' + a + ': ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e));
        for (const t of o.telefonlar) await t.ekranGoruntusu(path.join(EKRAN, 'HATA-' + a + '-' + t.ad + '.png')).catch(() => {});
      }
      for (const t of o.telefonlar) {
        const h = t.hatalar(),
          bilinen = h.filter(x => BILINEN_HATA.test(x)),
          kalan = h.filter(x => !BILINEN_HATA.test(x));
        if (bilinen.length) o.atlanan.push(t.ad + ' (bilinen harita hatası): ' + bilinen[0].split('\n')[0].slice(0, 160));
        if (kalan.length) o.hatalar.push(t.ad + ': ' + kalan.join(' | ').slice(0, 600));
        await t.kapat();
      }
      o.telefonlar = [];
    }
    const engel = dunya.sunucu.istekBul(k => k.engellendi);
    if (engel.length)
      o.hatalar.push(
        'taklit edilmeyen dış istek: ' +
          engel
            .map(k => k.ad + k.yol)
            .slice(0, 5)
            .join(', ')
      );
    if (dunya.sunucu.uyarilar.length) o.hatalar.push('sunucu uyarısı: ' + dunya.sunucu.uyarilar.slice(0, 5).join(' | '));
  } finally {
    await tarayici.close().catch(() => {});
    await dunya.kapat();
  }
  for (const a of o.atlanan) yaz('   (bilgi) ' + a);
  if (o.hatalar.length) {
    kod = 1;
    for (const h of o.hatalar) yaz('   HATA ' + h);
  }
  yaz(
    (kod ? '✗ yol notu sınaması BAŞARISIZ' : '✓ yol notu sınaması geçti') +
      ' · ' +
      Math.round((Date.now() - bas0) / 1000) +
      ' sn · ekranlar: ' +
      EKRAN
  );
  return kod;
}

main().then(
  k => process.exit(k),
  e => {
    console.error('BEKLENMEYEN HATA:', e);
    process.exit(3);
  }
);
