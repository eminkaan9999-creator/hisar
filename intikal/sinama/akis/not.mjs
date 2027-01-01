#!/usr/bin/env node
// HİSAR İntikal – bilgi notu alanı sınaması (sahte sunucuyla; dış ağ gerekmez)
//
//   node sinama/akis/not.mjs           hepsi: biçim (v220 ile bayt bayt) + akış + arşiv/boş/madde saati/40 madde + iki telefon + ekran görüntüleri
//   node sinama/akis/not.mjs bicim     yalnız v220 karşılaştırması: giden metinler ve çizimler
//   node sinama/akis/not.mjs akis      yalnız uçtan uca akış: konum taklidiyle intikal → otomatik madde → bant → not → düzeltme → paylaşım …
//   node sinama/akis/not.mjs arsiv bos kirk   arşivlenmiş not, son intikal özeti · boş not, bozuk biçim, kurulum kodu · 40 maddelik not (hız)
//   node sinama/akis/not.mjs madde     madde: sahte mola, tahmini saat, mola saati düzeltme, silinen mola maddesi, gece yarısı, özel karakterli nokta kodu
//   node sinama/akis/not.mjs iki       iki telefon: notun boşluklarının sunucu üzerinden eşitlenmesi (çekim dışı, yarış)
//   node sinama/akis/not.mjs ekran     yalnız ekran görüntüleri (390×844 ve 360×640)
//   seçenekler: --v220=<içinde intikal/index.html olan v220 kökü> (ya da HISAR_V220)   --kok=<sınanan kök>
//               --ekran=<ekran görüntüsü klasörü> (varsayılan sinama/cikti/not/ekran)   --gor (tarayıcıyı görünür aç)
//
// Biçim sınaması: v220 kopyası ve sınanan sürüm AYNI yerel depo kaydı ve AYNI sabit saatle açılır; bilgi notu metni, paylaşılan
// metinler, biten intikal metni, anlık not, kurulum bağlantısı, son intikal özeti ve çizimler (durum görseli, rapor sayfaları,
// intikal kartı) karşılaştırılır. Bilerek değiştirilen yerler (beklenen fark olarak tam tanımlıdır, başka fark kabul edilmez):
//   · R2-17: varış yazıldıktan sonra hava bölümündeki "intikale devam edilmektedir." cümlesi "intikal tamamlanmıştır." olur;
//   · boş not (bölümsüz biçim) paylaşılmaz: v220 boş metin paylaşırdı, düğme artık kapalıdır;
//   · intikal kartının gösterge kutuları (KART_GOSTERGE bandı): değer ve birim çizildikleri yazı tipiyle ölçülüp ortalanır
//     (v220'de küçülen boy ölçüme yansımıyordu, "SÜRE" sola kayıyordu). Kartın geri kalanı piksel piksel aynı kalmalı.
// Sınama verisi uydurmadır: kişi, birlik, plaka ve yer adları gerçek değildir.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  uygulamaSun,
  kurulumUret,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  bekle,
  dogrula,
  KISILER,
  ORNEK_NOKTALAR,
  intikalBaslat,
  konumYurut,
  menuSec,
  pencereKapat,
  kurulumTanit,
  satirCoz
} from '../dunya.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const CIKTI = path.resolve(BURASI, '..', 'cikti', 'not');
const EKRAN = path.resolve(arg('ekran') || path.join(CIKTI, 'ekran'));
const yaz = (...a) => console.log(...a);
const DK = 60000;
const T0 = Date.parse('2026-03-12T16:00:00+03:00'); // sabit saat: 12 Mart 2026 16.00 (TSİ)

// ─────────────────────────────────────────── uydurma veriler ───────────────────────────────────────────

/** Yeni biçim bilgi notu bilgileri (personel sayıları, araç komutanları); kişiler ve plakalar uydurmadır. */
const BILGI = {
  oto: 2,
  konu: 'Sınama intikali',
  per: { sb: '2', asb: '3', uzm: '1', er: '12', top: '' },
  arac: [
    { plaka: '06 SNM 001', tip: 'arazi aracı', kom: 'Ütğm. Deneme BİR', tel: '0500 000 00 01' },
    { plaka: '06 SNM 002', tip: 'kamyon', kom: 'Çvş. Deneme İKİ', tel: '0500 000 00 02' }
  ],
  nv: 1
};
const kopya = o => JSON.parse(JSON.stringify(o));
const gec = (k, dk, ek = {}) => ({ k, t: 'gec', ts: T0 - dk * DK, ...ek });
const mola = (k, bas, bit) => ({ k, t: 'mx', ts: T0 - bas * DK, bit: T0 - bit * DK, ilce: 'Yeşiltepe', yer: 'Yeşiltepe Dinlenme Tesisi' });
const OLAY_ORTA = [gec(0, 150), gec(1, 118, { yk: 1 }), mola(2, 75, 40)];
const OLAY_BITTI = [gec(0, 240), gec(1, 205), mola(2, 170, 140), gec(2, 135), { k: 3, t: 'var', ts: T0 - 60 * DK }];
const R2_17 = s => (s == null ? s : s.replace('intikale devam edilmektedir.', 'intikal tamamlanmıştır.'));
const R2_17_ALANLAR = { not: R2_17, paylasNot: R2_17, oto: R2_17, paylasOto: R2_17 };
/**
 * v259'da bilerek değişenler, bütün senaryolarda: "İntikalin konusu" yazılmamış notun OLAY satırı boş kalmaz (rotanın adı yazar); biten molanın
 * sözünde "devam ettiğinde bilgi verilecektir" kalmaz, bitişinde yer "mevkiinde" diye yazılır; numarası saklanmamış ilk not "Not-3" değil numarasızdır.
 */
const V259 = s =>
  s == null
    ? s
    : s
        .replace(/OLAY([:;])\n\n/, 'OLAY$1\nÇınarlı – Güneşli İntikali\n')
        .replace('\n(Tamamlayıcı Not-3)', '')
        .replace(' İntikal devam ettiğinde bilgi verilecektir.', '')
        .replace(/ (\S+) (\d+ dakika süren mola)/, ' $1 mevkiinde $2');
/** Özet (v259): gidilen yol metreyle karşılaştırılır (v261: yol sıkıştırılmış çizgiyle istenir, yuvarlaması milimetre altı fark verir); konaklama
 * alanları eklendi; yürümeyen ve varmamış intikal şimdide değil son olayında biter (durdu: [kaç dk önce, ortalama hız]) */
const OZET259 = (s, durdu) => {
  const o = JSON.parse(s),
    bit = durdu ? T0 - durdu[0] * DK : o.bit;
  return JSON.stringify({
    bit,
    sure: o.sure - (o.bit - bit),
    mt: o.mt,
    mlN: o.mlN,
    kt: 0,
    knN: 0,
    KL: [],
    gid: Math.floor(o.gid),
    oh: durdu ? durdu[1] : o.oh,
    surus: o.surus
  });
};

/**
 * Biçim senaryoları. depo(K, TOP): K = kurulum nesnesi (it_cfg), TOP = güzergâhın uzunluğu (m).
 * fark: v220 çıktısından beklenen çıktıyı üreten işlevler (yalnız bilerek değiştirilen yerler); tuvalFark: içeriği bilerek değişen çizimler.
 */
// v244: durum görseli seçili harita türüyle (gerçek harita, bütün noktaların adları) yeniden tasarlandı; v267: rapor çizelgeyle aynı kâğıtta, birden çok
// sayfa olabilir (cizelge.mjs). v220 çizimiyle karşılaştırılmaz
const TUVAL_YENI = /^(gorsel|rapor)$/;
// v259: rapordaki not sayfalarının ve kartın renkleri ile başlığı yeni temada; içerikleri metin sınamalarındadır, burada yalnız boyutları karşılaştırılır
const TUVAL_RENK = /^(raporNot\d+|kart)$/;
const SENARYOLAR = [
  {
    ad: 'yeni',
    aciklama: 'yeni başlamış (yalnız hareket)',
    durdu: [12, 0],
    depo: K => ({ it_cfg: K, it_s_G: { p: 1700, g: [0], e: [gec(0, 12)] } })
  },
  {
    ad: 'orta',
    aciklama: 'ortasında (geçiş, tahmini saat, mola; yeni biçim bilgiler; Tamamlayıcı Not-1)',
    durdu: [40, 42],
    depo: K => ({ it_cfg: { ...K, n: kopya(BILGI) }, it_s_G: { p: 52000, g: [0, 1], e: kopya(OLAY_ORTA) }, it_tn2_G: 1 })
  },
  {
    ad: 'bitti',
    aciklama: 'bitmiş (varış yazıldı, henüz arşivlenmedi)',
    fark: R2_17_ALANLAR,
    tuvalFark: /^raporNot/,
    // ilerleme varıştan 2,5 km geride: açılışta "intikal tamamlandı" arşivi kurulmaz (izleme sürerken varış yazılmış gibi)
    depo: (K, TOP) => ({ it_cfg: K, it_s_G: { p: TOP - 2500, g: [0, 1, 2, 3], e: kopya(OLAY_BITTI) } })
  },
  {
    ad: 'donus',
    aciklama: 'dönüş yönü (Tamamlayıcı Not-2)',
    durdu: [70, 0],
    depo: K => ({
      it_cfg: { ...K, n: kopya(BILGI) },
      it_yon: 'D',
      it_s_D: { p: 40000, g: [0, 1], e: [gec(0, 100), gec(1, 70)] },
      it_tn2_D: 2
    })
  },
  {
    ad: 'elle',
    aciklama: 'elle düzeltilmiş, elle eklenmiş ve silinmiş madde',
    durdu: [80, 77],
    depo: K => ({
      it_cfg: { ...K, n: kopya(BILGI) },
      it_s_G: {
        p: 90000,
        g: [0, 1, 2],
        e: [gec(0, 150), gec(1, 118), gec(2, 80)],
        sil: ['1gec'],
        it: [
          {
            id: 'a2gec' + (T0 - 80 * DK),
            ts: T0 - 75 * DK,
            txt: 'YKN-2 (Yeşiltepe) saat 14.45’te geçilmiş, yakıt ikmali yapılmıştır.',
            key: '2gec',
            el: 1
          },
          { id: 'm' + (T0 - 30 * DK), ts: T0 - 30 * DK, txt: 'Saat 15.30’da konvoy hız denetimi yapılmıştır.' }
        ]
      }
    })
  },
  {
    ad: 'bos-sablon',
    aciklama: 'boş şablon (bölümsüz biçim: yalnız açılış ve kapanış)',
    durdu: [40, 42],
    hava: false,
    depo: K => ({
      it_cfg: { ...K, n: kopya(BILGI), sb: { ac: 'Komutanım,', kapanis: 'Arz ederim.', tG: '', tD: '', bl: [] } },
      it_s_G: { p: 52000, g: [0, 1], e: kopya(OLAY_ORTA) }
    })
  },
  {
    ad: 'bos-not',
    aciklama: 'tamamen boş biçim (not metni boş)',
    tuvalYok: /^raporNot/, // v268: boş notun sayfası rapora konmaz
    durdu: [12, 0],
    hava: false,
    fark: { paylasNot: v => (v === '' ? null : v) }, // v220 boş metni paylaşırdı; artık düğme kapalı, paylaşım olmaz
    depo: K => ({
      it_cfg: { ...K, n: kopya(BILGI), sb: { ac: '', kapanis: '', tG: '', tD: '', bl: [] } },
      it_s_G: { p: 1700, g: [0], e: [gec(0, 12)] }
    })
  },
  {
    ad: 'bos-bilgi',
    aciklama: 'bilgileri yazılmamış not (boş yerler)',
    durdu: [12, 0],
    depo: K => ({ it_cfg: { ...K, n: {} }, it_s_G: { p: 1700, g: [0], e: [gec(0, 12)] } })
  },
  {
    ad: 'arsiv',
    aciklama: 'arşivlenmiş (biten intikal ekranı)',
    fark: R2_17_ALANLAR,
    tuvalFark: /^raporNot/,
    depo: (K, TOP) => ({ it_cfg: K, it_s_G: { p: TOP, g: [0, 1, 2, 3], e: kopya(OLAY_BITTI) }, it_arsiv: 'G:0:4:Güneşli' })
  }
];
/** Anlık not girdileri: numaralı, boş satırlı ve boşluklu maddeler (biçimleyici hepsini aynı biçime getirmeli) */
const ANLIK = {
  olay: 'Nizamiye bölgesi boyama faaliyeti',
  yer: 'Deneme Kışlası nizamiye bölgesi',
  tarih: '121530 MAR C 26',
  ozet: '1. Faaliyet icra edilmiştir.\n2) Herhangi bir vukuat meydana gelmemiştir.\n\n   Malzeme depoya teslim edilmiştir.   '
};
/** Akış sınamasının kısa güzergâhı (uydurma): çıkıştan 0,5 km sonra 1. ara nokta, böylece iki geçiş bir dakikada yazılır */
const AKIS_NOKTALAR = [
  ['YÇN', 'YBN', 'Deneme Kışlası', '', 39.7, 34.45, 0],
  ['YKN-1', 'YKN-2', 'Deneme Köprüsü', '', 39.7, 34.456, 0],
  ['YKN-2', 'YKN-1', 'Deneme Tesisi', '', 39.7, 34.5, 1],
  ['YBN', 'YÇN', 'Deneme Garnizonu', '', 39.7, 34.54, 0]
];
/** Ekran görüntülerinde taşma denemesi için uzun (40 harften uzun, uydurma) adlar */
const UZUN = {
  birlik: 'Uzunadlıköy Deneme Mekanize Sınama Taburu Komutanlığı',
  nokta: 'Uzunadlıköy Deneme Organize Sanayi Kavşağı',
  varis: 'Büyükuzunadlı Deneme Garnizonu Eğitim Alanı'
};
/** Akıştaki bilgi notu: bir kısmı boş (Doldur bölümünden yazılacak) */
const AKIS_BILGI = {
  oto: 2,
  konu: '',
  per: { sb: '', asb: '', uzm: '', er: '', top: '' },
  arac: [
    { plaka: '06 SNM 101', tip: 'arazi aracı', kom: 'Ütğm. Deneme ÜÇ', tel: '' },
    { plaka: '', tip: '', kom: '', tel: '' }
  ],
  nv: 1
};

// ─────────────────────────────────────────── yardımcılar ───────────────────────────────────────────

const tikla = (t, secici) =>
  t.page.evaluate(s => {
    const e = document.querySelector(s);
    if (!e) throw new Error('öğe yok: ' + s);
    e.click();
  }, secici);
const acikBekle = (t, id, acik = true) =>
  t.page.waitForFunction(
    ([i, a]) => !!document.getElementById(i) && document.getElementById(i).classList.contains('open') === a,
    [id, acik],
    { timeout: 30000 }
  );
/** Bir eylemin yaptığı paylaşımı yakalar (telefonların Paylaş penceresi taklit edilir); paylaşım olmazsa null. */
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
/** Sayfa durulana dek bekler: güzergâh (sahte yol tarifi) ve hava inmiş, not metni iki ölçümde aynı. */
async function durult(t, { hava = true } = {}) {
  if (hava)
    await bekle(
      () =>
        t.page.evaluate(() => {
          try {
            return /°C/.test(notMetni());
          } catch (_) {
            return false;
          }
        }),
      { zamanAsimi: 20000, aralik: 300 }
    ).catch(() => {});
  let once = null;
  for (let i = 0; i < 30; i++) {
    const s = await t.page.evaluate(() => {
      try {
        return JSON.stringify([raporVeri().top, notMetni()]);
      } catch (e) {
        return 'HATA ' + e.message;
      }
    });
    if (s === once && !s.startsWith('HATA')) return;
    once = s;
    await t.page.waitForTimeout(800);
  }
  throw new Error(t.ad + ': sayfa durulmadı');
}
/** İki metnin ilk ayrıldığı yer (hata iletisi için). */
function farkYeri(a, b) {
  a = String(a);
  b = String(b);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const k = s => JSON.stringify(s.slice(Math.max(0, i - 40), i + 60));
  return 'konum ' + i + '\n      beklenen: ' + k(a) + '\n      bulunan : ' + k(b);
}
/** Sayfadaki çizimler: durum görseli, rapor sayfası, rapor not sayfaları (window.__tuval'de tutulur) → boyut + SHA-256 */
const TUVAL_OZET = async () => {
  const ozet = async cv => {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', d));
    return cv.width + '×' + cv.height + ' ' + [...h.slice(0, 10)].map(x => x.toString(16).padStart(2, '0')).join('');
  };
  const T = (window.__tuval = {});
  T.gorsel = gorselCiz();
  T.rapor = [].concat(raporCiz())[0]; // v266'ya dek tek tuval
  raporNotSayfalari().forEach((c, i) => (T['raporNot' + (i + 1)] = c));
  const r = {};
  for (const k of Object.keys(T)) r[k] = await ozet(T[k]);
  return r;
};
/** İntikal kartı: menüdeki düğmeyle açılır, ekrandaki PNG'den okunur (v220: #kartOv img, yeni: #kartImg). */
async function kartOzeti(t) {
  await tikla(t, '#bKart');
  await t.page.waitForFunction(
    () => {
      const im = document.querySelector('#kartOv img');
      return !!im && !im.hidden && im.complete && im.naturalWidth > 0;
    },
    null,
    { timeout: 30000 }
  );
  return t.page.evaluate(async () => {
    const im = document.querySelector('#kartOv img');
    const cv = document.createElement('canvas');
    cv.width = im.naturalWidth;
    cv.height = im.naturalHeight;
    cv.getContext('2d').drawImage(im, 0, 0);
    window.__tuval.kart = cv;
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', d));
    const o = document.getElementById('kartOv');
    if (typeof pencereKapat === 'function' && o.classList.contains('ov')) pencereKapat('kartOv');
    else o.classList.remove('open');
    return cv.width + '×' + cv.height + ' ' + [...h.slice(0, 10)].map(x => x.toString(16).padStart(2, '0')).join('');
  });
}
/** İki sayfadaki aynı adlı çizimi piksel piksel karşılaştırır (yalnız kenar yumuşatma farkı kabul edilir). */
// İntikal kartında gösterge kutularının bandı (kart tuvali 1080 px geniş; kutular y=1410'dan iki sıra, 176 px + 24 px ara)
const KART_GOSTERGE = [{ y0: 1400, y1: 1800 }];
// haric: karşılaştırmaya katılmayan yatay bantlar [{ y0, y1 }] (bilerek değişen bölge)
async function tuvalFarki(A, B, ad, haric = null) {
  const url = await A.page.evaluate(k => window.__tuval[k].toDataURL('image/png'), ad);
  const sonuc = await B.page.evaluate(
    async ([k, u, haric]) => {
      const im = new Image();
      im.src = u;
      await im.decode();
      const b = window.__tuval[k];
      if (!b || im.naturalWidth !== b.width || im.naturalHeight !== b.height)
        return { boyut: im.naturalWidth + '×' + im.naturalHeight + ' / ' + (b ? b.width + '×' + b.height : 'yok') };
      const c = document.createElement('canvas');
      c.width = b.width;
      c.height = b.height;
      const g = c.getContext('2d');
      g.drawImage(im, 0, 0);
      const x = g.getImageData(0, 0, c.width, c.height).data,
        y = b.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0,
        enb = 0;
      for (let i = 0; i < x.length; i += 4) {
        if (haric) {
          const satir = Math.floor(i / 4 / c.width);
          if (haric.some(h => satir >= h.y0 && satir < h.y1)) continue;
        }
        const d = Math.max(
          Math.abs(x[i] - y[i]),
          Math.abs(x[i + 1] - y[i + 1]),
          Math.abs(x[i + 2] - y[i + 2]),
          Math.abs(x[i + 3] - y[i + 3])
        );
        if (d > enb) enb = d;
        if (d > 48) n++;
      }
      return { piksel: x.length / 4, farkli: n, enBuyuk: enb, yeni: b.toDataURL('image/png') };
    },
    [ad, url, haric]
  );
  sonuc.eski = url;
  return sonuc;
}
const pngYaz = (dosya, dataUrl) => {
  fs.mkdirSync(path.dirname(dosya), { recursive: true });
  fs.writeFileSync(dosya, Buffer.from(dataUrl.split(',')[1], 'base64'));
};

/** Bir sayfanın giden metinleri: bilgi notu, paylaşılanlar, biten intikal metni, anlık not, kurulum bağlantısı, son intikal özeti. */
async function metinCiktilari(t) {
  const r = await t.page.evaluate(() => {
    notAc();
    const o = { not: notMetni(), ozet: JSON.stringify(intikalOzet()) };
    notOtoDoldur(true);
    o.oto = document.getElementById('nyOtoMetin').value;
    return o;
  });
  const p1 = await paylasimYakala(t, () => tikla(t, '#nPaylas'), 4000);
  r.paylasNot = p1 ? p1.metin : null;
  const p2 = await paylasimYakala(t, () => tikla(t, '#nyOtoPaylas'));
  r.paylasOto = p2 ? p2.metin : null;
  r.anlik = await t.page.evaluate(g => {
    const k = (id, v) => {
      const e = document.getElementById(id);
      e.value = v;
      e.dispatchEvent(new Event('input', { bubbles: true }));
    };
    k('nyOlay', g.olay);
    k('nyYer', g.yer);
    k('nyTarih', g.tarih);
    k('nyOzet', g.ozet);
    document.getElementById('nyOlustur').click();
    return document.getElementById('nyMetin').textContent;
  }, ANLIK);
  const p3 = await paylasimYakala(t, () => tikla(t, '#nyPaylas'));
  r.paylasAnlik = p3 ? p3.metin : null;
  r.anlikSaatsiz = await t.page.evaluate(() => {
    const e = document.getElementById('nyTarih');
    e.value = '';
    e.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('nyOlustur').click();
    return document.getElementById('nyMetin').textContent;
  });
  const p4 = await paylasimYakala(t, () => tikla(t, '#aKodPay'));
  r.kurulumLinki = p4 ? p4.metin.split(new URL(t.url).origin).join('<adres>') : null;
  return r;
}

// ─────────────────────────────────────────── 1) biçim: v220 ile karşılaştırma ───────────────────────────────────────────

function v220Koku() {
  const adaylar = [arg('v220'), process.env.HISAR_V220];
  for (let d = BURASI, i = 0; i < 8; i++, d = path.dirname(d)) adaylar.push(path.join(d, 'v220', 'hisar'));
  for (const a of adaylar) if (a && fs.existsSync(path.join(a, 'intikal', 'index.html'))) return path.resolve(a);
  return null;
}

async function bicim(o) {
  const kok = v220Koku();
  if (!kok) {
    o.atlanan.push('bicim: v220 kopyası bulunamadı (--v220=<kök> ya da HISAR_V220 verin)');
    yaz('   ATLANDI: v220 kopyası bulunamadı (--v220=<kök> ya da HISAR_V220 verin)');
    return;
  }
  const U = await uygulamaSun({ kok });
  o.kapanacak.push(U.kapat);
  yaz('   v220: ' + kok);
  const K = kurulumUret({ kanalli: false, birlik: 'Sınama Taburu', noktalar: ORNEK_NOKTALAR }).cfg;
  // güzergâhın uzunluğu (biten intikalin ilerlemesi için): sahte yol tarifiyle hesaplanan, iki sürümde aynı
  const yokla = await o.sabitTelefon('yokla', o.dunya.url, { it_cfg: K });
  await durult(yokla);
  const TOP = Math.round(await yokla.page.evaluate(() => raporVeri().top));
  await o.kapat(yokla);
  yaz('   güzergâh ' + (TOP / 1000).toFixed(1) + ' km · sabit saat ' + new Date(T0).toISOString());

  const ozetSatir = [];
  for (const sn of SENARYOLAR) {
    const depo = sn.depo(kopya(K), TOP);
    const [A, B] = await Promise.all([o.sabitTelefon('v220-' + sn.ad, U.url, depo), o.sabitTelefon('yeni-' + sn.ad, o.dunya.url, depo)]);
    await Promise.all([durult(A, sn), durult(B, sn)]);
    // çizimler (not penceresi açılmadan: uydu karoları iki sayfada da yok)
    const [ta, tb] = await Promise.all([A.page.evaluate(TUVAL_OZET), B.page.evaluate(TUVAL_OZET)]);
    ta.kart = await kartOzeti(A);
    tb.kart = await kartOzeti(B);
    const tuvalSonuc = [];
    for (const k of Object.keys(ta).filter(k => sn.tuvalYok && sn.tuvalYok.test(k))) {
      dogrula(!(k in tb), sn.ad + ' · ' + k + ': boş sayfa çizilmemeli');
      delete ta[k];
    }
    // v268: az farkla sığmayan not tek sayfada kalır (200 raporNotSayfalari); satırların yitmediğine `kirk` bakar
    for (const k of Object.keys(ta)) if (/^raporNot/.test(k) && !(k in tb) && tb.raporNot1) delete ta[k];
    dogrula(
      Object.keys(ta).join() === Object.keys(tb).join(),
      sn.ad + ': çizim sayısı farklı: ' + Object.keys(ta) + ' / ' + Object.keys(tb)
    );
    for (const k of Object.keys(ta)) {
      if (ta[k] === tb[k]) {
        tuvalSonuc.push(k + ' aynı');
        continue;
      }
      const f = await tuvalFarki(A, B, k, k === 'kart' ? KART_GOSTERGE : null);
      const dosya = path.join(CIKTI, 'bicim', sn.ad + '-' + k);
      pngYaz(dosya + '-v220.png', f.eski);
      if (f.yeni) pngYaz(dosya + '-yeni.png', f.yeni);
      if (TUVAL_YENI.test(k)) {
        tuvalSonuc.push(k + ' yeniden tasarlandı, karşılaştırılmaz');
        continue;
      }
      dogrula(!f.boyut, sn.ad + ' · ' + k + ': boyut farklı ' + f.boyut);
      if (TUVAL_RENK.test(k)) {
        tuvalSonuc.push(k + ' yeni temada (v259), yalnız boyutu karşılaştırılır');
        continue;
      }
      if (sn.tuvalFark && sn.tuvalFark.test(k)) {
        tuvalSonuc.push(k + ' beklenen fark (' + f.farkli + ' piksel)');
        continue;
      }
      dogrula(
        f.farkli / f.piksel <= 0.0005,
        sn.ad + ' · ' + k + ': çizim farklı (' + f.farkli + '/' + f.piksel + ' piksel, en büyük ' + f.enBuyuk + ') → ' + dosya + '-*.png'
      );
      tuvalSonuc.push(k + ' yumuşatma farkı ' + f.farkli + ' piksel');
    }
    // giden metinler
    const [ma, mb] = await Promise.all([metinCiktilari(A), metinCiktilari(B)]);
    mb.ozet = mb.ozet && mb.ozet.replace(/("gid":\d+)\.\d+/, '$1');
    const metinSonuc = [];
    for (const k of Object.keys(ma)) {
      const v259 = k === 'ozet' ? s => OZET259(s, sn.durdu) : R2_17_ALANLAR[k] ? V259 : s => s;
      const beklenen = v259(sn.fark && sn.fark[k] ? sn.fark[k](ma[k]) : ma[k]);
      dogrula(beklenen === mb[k], sn.ad + ' · ' + k + ' farklı: ' + farkYeri(beklenen, mb[k]));
      metinSonuc.push(k + (beklenen !== ma[k] ? '(beklenen fark)' : ''));
    }
    dogrula(mb.paylasNot === null || mb.paylasNot === mb.not, sn.ad + ': paylaşılan not, ekrandaki notla aynı olmalı');
    fs.mkdirSync(path.join(CIKTI, 'bicim'), { recursive: true });
    fs.writeFileSync(
      path.join(CIKTI, 'bicim', sn.ad + '.json'),
      JSON.stringify({ senaryo: sn.aciklama, v220: ma, yeni: mb, cizim: { v220: ta, yeni: tb } }, null, 1)
    );
    const satir =
      '   ✓ ' +
      sn.ad.padEnd(10) +
      ' ' +
      sn.aciklama +
      '\n       metin: ' +
      metinSonuc.join(' · ') +
      ' (' +
      mb.not.length +
      ' harf)\n       çizim: ' +
      tuvalSonuc.join(' · ');
    yaz(satir);
    ozetSatir.push(satir);
    await Promise.all([o.kapat(A), o.kapat(B)]);
  }
  fs.writeFileSync(path.join(CIKTI, 'bicim', 'ozet.txt'), ozetSatir.join('\n') + '\n');
}

// ─────────────────────────────────────────── 2) akış: uçtan uca ───────────────────────────────────────────

async function akis(o) {
  const { sunucu, kurulum } = o.dunya;
  const P = kurulum.cfg.p,
    bas = [P[0][4], P[0][5]],
    hedef = [P[2][4], P[2][5]];
  const hesap = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
  const A = await o.telefon('A', { kurulum, kurulumYolu: 'yerel', hesap, konum: bas });
  const not = () => A.page.evaluate(() => notMetni());
  const adim = s => yaz('   · ' + s);

  // a) bilgi notu biçimi: bölüm ekle → başlıktan kapat (taslak kalır) → yeniden aç → kaydet
  await menuSec(A, 'bAyar');
  await acikBekle(A, 'ovAyar');
  await A.page.click('#ayarF [data-ek="metin"]');
  const bi = await A.page.evaluate(() => document.querySelectorAll('#ayarF .not-sb').length - 1);
  await A.page.fill('#ayarF .not-sb[data-i="' + bi + '"] .not-sb-baslik', 'EK BİLGİ');
  await A.page.fill('#sb' + bi + 'g', 'Sınama ek bilgisi.');
  await pencereKapat(A, 'ovAyar');
  await menuSec(A, 'bAyar');
  await acikBekle(A, 'ovAyar');
  dogrula(await A.page.isVisible('#ayarTaslak'), 'kaydedilmemiş biçim taslağı geri gelmeli (bildirimiyle)');
  dogrula((await A.page.inputValue('#sb' + bi + 'g')) === 'Sınama ek bilgisi.', 'taslaktaki bölüm içeriği korunmalı');
  await A.page.click('#aKaydet');
  await acikBekle(A, 'ovAyar', false);
  const sb = (await A.depoOku('it_cfg')).sb;
  dogrula(
    sb && sb.bl.some(x => x.b === 'EK BİLGİ' && x.g === 'Sınama ek bilgisi.'),
    'biçim kaydedilmeli: ' + JSON.stringify(sb && sb.bl.map(x => x.b))
  );
  // Vazgeç: değişiklik bırakılır
  await menuSec(A, 'bAyar');
  await acikBekle(A, 'ovAyar');
  dogrula(!(await A.page.isVisible('#ayarTaslak')), 'kaydedilen biçimden sonra taslak bildirimi çıkmamalı');
  await A.page.fill('#sbKap', 'Bu kapanış kaydedilmeyecek');
  await A.page.click('#aKapat');
  await acikBekle(A, 'ovAyar', false);
  dogrula((await A.depoOku('it_cfg')).sb.kapanis === 'Arz ederim.', 'Vazgeç değişikliği kaydetmemeli');
  adim('biçim: bölüm eklendi, kaydedilmeden kapatılınca taslak geri geldi, kaydedildi; Vazgeç değişikliği bıraktı');

  // b) intikal: konum taklidiyle hareket ve 1. ara noktanın geçişi kendiliğinden yazılır, bant çıkar
  await intikalBaslat(A);
  const yol = await konumYurut(A, {
    dan: bas,
    a: hedef,
    hiz: 40,
    adim: 250,
    sure: 150000,
    kadar: async () => ((await A.depoOku('it_s_G')) || { e: [] }).e.some(e => e.k === 1 && e.t === 'gec')
  });
  dogrula(yol.kosul, '1. ara noktanın geçişi kendiliğinden yazılmadı (' + Math.round(yol.yol) + ' m yüründü)');
  await A.page.waitForFunction(
    () => document.getElementById('banner').classList.contains('acik') && /geçilmiştir/.test(document.getElementById('bnTxt').textContent),
    null,
    { timeout: 15000 }
  );
  const bant = await A.page.textContent('#bnTxt');
  dogrula(/^YKN-1 \(Deneme Köprüsü\) saat \d\d\.\d\d’(de|da|te|ta) geçilmiştir\.$/.test(bant), 'bant metni: ' + bant);
  adim('intikal: ' + Math.round(yol.yol) + ' m yüründü, geçiş kendiliğinden yazıldı; bant: "' + bant + '"');

  // c) banttan notu aç: otomatik madde ve kaydedilen biçim notta
  await A.page.click('#bnGonder');
  await acikBekle(A, 'ovNot');
  dogrula(!(await A.page.evaluate(() => document.getElementById('banner').classList.contains('acik'))), 'not açılınca bant kapanmalı');
  let m = await not();
  dogrula(m.includes('\n\nEK BİLGİ;\nSınama ek bilgisi.') && m.includes(bant), 'not, eklenen bölümü ve otomatik maddeyi içermeli:\n' + m);
  dogrula(
    /1\. \.{6} personel olarak, 06 SNM 101 plakalı arazi aracı ile YÇN \(Deneme Kışlası\) saat \d\d\.\d\d’(de|da|te|ta) intikale başlanmıştır\./.test(
      m
    ),
    '1. madde hareket saatiyle yazılmalı:\n' + m
  );
  adim('not: banttan açıldı, otomatik madde ve eklenen bölüm notta');

  // d) Doldur: boş yerler (personel, telefon) yazılır, not hemen güncellenir, kayıt kalır
  dogrula(await A.page.isVisible('#nbKart'), 'boş yer kartı görünmeli');
  const bosOnce = await A.page.textContent('#nbOz');
  await A.page.click('#nbBas');
  await A.page.waitForSelector('#nbIc:not([hidden])');
  await A.page.fill('#nbP_sb', '2');
  await A.page.fill('#nbP_er', '7');
  await A.page.fill('#nbTel0', '0500 000 00 03');
  await bekle(
    async () =>
      /\nSb\. 2\nAsb\. 0\nUzm\. Çvş\. 0\nSöz\. Er 7\nToplam: 9/.test(await not()) && (await not()).includes('Telefon: 0500 000 00 03'),
    { zamanAsimi: 5000, aciklama: 'Doldur bölümüne yazılanlar nota geçmedi' }
  );
  const n1 = (await A.depoOku('it_cfg')).n;
  dogrula(
    n1.per.sb === '2' && n1.per.er === '7' && n1.arac[0].tel === '0500 000 00 03',
    'yazılanlar kaydedilmeli: ' + JSON.stringify(n1.per)
  );
  adim('Doldur: "' + bosOnce + '" → personel ve telefon yazıldı, not güncellendi');
  await A.page.click('#nbBas');

  // e) maddeyi düzelt: otomatik madde elle düzeltilir (etiketi değişir)
  await A.page.click('#notDuz > summary');
  await A.page.waitForSelector('#mList .not-madde[data-is="duzenle"]');
  await A.page.click('#mList .not-madde[data-id^="a1gec"]');
  const kutu = '#mList textarea[data-is="metin"]';
  await A.page.waitForSelector(kutu);
  await A.page.fill(kutu, bant.replace('geçilmiştir.', 'geçilmiş, trafik yoğun.'));
  await A.page.click('#mList [data-is="tamam"]');
  await A.page.waitForSelector('#mList .not-madde[data-id^="a1gec"] .etiket');
  dogrula((await A.page.textContent('#mList .not-madde[data-id^="a1gec"] .etiket')) === 'elle düzeltildi', 'düzeltilen maddenin etiketi');
  await bekle(async () => (await not()).includes('geçilmiş, trafik yoğun.'), { zamanAsimi: 5000, aciklama: 'düzeltme nota geçmedi' });
  adim('madde düzeltildi (etiket: elle düzeltildi)');

  // f) madde ekle → Tamam demeden pencereyi kapat → yazılan kaybolmaz; boş eklenen madde atılır
  const sayi0 = await A.page.evaluate(() => document.querySelectorAll('#mList .not-madde').length);
  await A.page.click('#mEkle');
  await A.page.waitForSelector(kutu);
  dogrula(/^Saat \d\d\.\d\d’(de|da|te|ta) $/.test(await A.page.inputValue(kutu)), 'yeni madde saat ön ekiyle başlamalı');
  await A.page.keyboard.type('yakıt ikmali yapılmıştır.');
  await pencereKapat(A, 'ovNot');
  dogrula(
    ((await A.depoOku('it_s_G')).it || []).some(x => /^Saat \d\d\.\d\d’(de|da|te|ta) yakıt ikmali yapılmıştır\.$/.test(x.txt)),
    'kapatırken yazılan madde kaydedilmeli'
  );
  await tikla(A, '#bNot');
  await acikBekle(A, 'ovNot');
  dogrula((await not()).includes(' yakıt ikmali yapılmıştır.'), 'yeniden açılınca yazılan madde notta olmalı');
  if (!(await A.page.evaluate(() => document.getElementById('notDuz').open))) await A.page.click('#notDuz > summary');
  await A.page.click('#mEkle');
  await A.page.waitForSelector(kutu);
  await pencereKapat(A, 'ovNot');
  await tikla(A, '#bNot');
  await acikBekle(A, 'ovNot');
  if (!(await A.page.evaluate(() => document.getElementById('notDuz').open))) await A.page.click('#notDuz > summary');
  const sayi1 = await A.page.evaluate(() => document.querySelectorAll('#mList .not-madde').length);
  dogrula(sayi1 === sayi0 + 1, 'boş bırakılan madde atılmalı, yazılan kalmalı: ' + sayi0 + ' → ' + sayi1);
  adim('madde eklendi; Tamam demeden kapatılınca yazılan kaldı, boş eklenen atıldı');

  // g) Tamamlayıcı not sırası
  const tn0 = await A.page.textContent('#tnYaz');
  await A.page.click('#tnArti');
  dogrula(
    (await A.page.textContent('#tnYaz')) === 'Tamamlayıcı Not-1' && (await not()).includes('\n(Tamamlayıcı Not-1)'),
    'not sırası artmalı'
  );
  await A.page.click('#tnArti');
  await A.page.click('#tnEksi');
  dogrula((await A.depoOku('it_tn2_G')) === 1, 'not sırası kaydedilmeli');
  await A.page.click('#tnEksi');
  dogrula(
    (await A.page.textContent('#tnYaz')) === 'İlk not' &&
      (await A.page.isDisabled('#tnEksi')) &&
      !(await not()).includes('Tamamlayıcı Not'),
    'ilk notta sıra yazılmamalı, eksi kapalı olmalı'
  );
  await A.page.click('#tnArti');
  adim('not sırası: "' + tn0 + '" → Tamamlayıcı Not-1 (kaydedildi, notta)');

  // h) paylaşım adımları: 1 · yazı (paylaşılan metin = not), 2 · görsel
  await A.page.waitForFunction(
    () => {
      const i = document.getElementById('notImg');
      return !i.hidden && i.complete && i.naturalWidth > 0;
    },
    null,
    { timeout: 30000 }
  );
  const p1 = await paylasimYakala(A, () => A.page.click('#nPaylas'));
  dogrula(p1 && p1.metin === (await not()), 'paylaşılan yazı notla aynı olmalı');
  await A.page.waitForSelector('#notGorselGonder.ana');
  dogrula(/Şimdi aynı kişiye görseli gönderin/.test(await A.page.textContent('#nAdim')), '2. adım yazısı');
  const p2 = await paylasimYakala(A, () => A.page.click('#notGorselGonder'));
  dogrula(p2 && p2.metin === '', 'görsel (yalnız dosya) paylaşılmalı');
  await A.page.waitForSelector('#nPaylas.ana');
  adim('paylaşım: yazı (' + p1.metin.length + ' harf) ve görsel gönderildi, adım başa döndü');

  // i) eşitleme kutusu: başka telefondan gelen not yapıştırılır
  // öbür telefonun notu: bu telefondaki maddeler (düzeltilmiş YKN-1 dahil) + yeni bir madde; maddenin içinde boş satır da var
  const baska = (await not()).replace(
    '\n\nKonvoy Beyanı;',
    '\n\n' +
      (sayi1 + 2) +
      '. YKN-2 (Deneme Tesisi) saat 23.50’de geçilmiştir.\n\n' +
      (sayi1 + 3) +
      '. Gece molası planlanmıştır.\n\nAyrıntı ayrıca bildirilecektir.\n\n' +
      (sayi1 + 4) +
      '. Konvoy düzenlidir.\n\nKonvoy Beyanı;'
  );
  dogrula(baska.includes('YKN-2 (Deneme Tesisi)'), 'yapıştırılacak not hazırlanamadı (Konvoy Beyanı bölümü yok)');
  await A.page.fill('#esTxt', baska);
  await pencereKapat(A, 'ovNot');
  await tikla(A, '#bNot');
  await acikBekle(A, 'ovNot');
  if (!(await A.page.evaluate(() => document.getElementById('notDuz').open))) await A.page.click('#notDuz > summary');
  dogrula((await A.page.inputValue('#esTxt')) === baska, 'yapıştırılan not, pencere kapanınca kaybolmamalı');
  await A.page.click('#esBtn');
  await bekle(async () => /madde alındı/.test(await A.toast()), { zamanAsimi: 5000, aciklama: 'eşitleme bildirimi' });
  m = await not();
  dogrula(
    m.includes('. YKN-2 (Deneme Tesisi) saat 23.50’de geçilmiştir.') && m.includes('yakıt ikmali yapılmıştır.'),
    'eşitlenen not maddeleri almalı:\n' + m
  );
  dogrula(
    m.split('YKN-1 (Deneme Köprüsü)').length === 2,
    'düzeltilmiş YKN-1 maddesi tek kalmalı (otomatik hâli yeniden eklenmemeli):\n' + m
  );
  dogrula(
    m.includes('. Gece molası planlanmıştır. Ayrıntı ayrıca bildirilecektir.\n\n') && m.includes('. Konvoy düzenlidir.\n\nKonvoy Beyanı;'),
    'içinde boş satır olan madde tek madde olarak alınmalı:\n' + m
  );
  const s2 = await A.depoOku('it_s_G');
  dogrula(s2.e.some(e => e.k === 2 && e.t === 'gec') && s2.g.includes(2), 'eşitlenen nottaki geçiş işlenmeli');
  adim('eşitleme: yapıştırılan not alındı (' + (await A.toast()) + ')');

  // j) anlık not: taslak korunur, oluşturulur, paylaşılır, "Bulunduğum yer"
  await A.page.click('#notSkOlay');
  await A.page.waitForSelector('#notOlay:not([hidden])');
  dogrula(await A.page.isHidden('#notAlt'), 'anlık not sekmesinde intikal notunun düğmeleri gizli olmalı');
  await A.page.fill('#nyOlay', ANLIK.olay);
  await A.page.fill('#nyOzet', 'Faaliyet icra edilmiştir.');
  await pencereKapat(A, 'ovNot');
  await tikla(A, '#bNot');
  await acikBekle(A, 'ovNot');
  if (await A.page.isHidden('#notOlay')) await A.page.click('#notSkOlay');
  dogrula(
    (await A.page.inputValue('#nyOlay')) === ANLIK.olay && (await A.page.inputValue('#nyOzet')) === 'Faaliyet icra edilmiştir.',
    'anlık not taslağı korunmalı'
  );
  await A.page.click('#nyBurada');
  await bekle(async () => (await A.page.inputValue('#nyYer')) !== 'Sınama Taburu' && !(await A.page.isDisabled('#nyBurada')), {
    zamanAsimi: 20000,
    aciklama: '"Bulunduğum yer" yer adı yazmadı'
  });
  const yer = await A.page.inputValue('#nyYer');
  await A.page.click('#nyOlustur');
  await A.page.waitForSelector('#nyCikti:not([hidden])');
  const an = await A.page.textContent('#nyMetin');
  dogrula(
    an.startsWith('Komutanım Müsaadenizle;\n\nOLAY:\n' + ANLIK.olay + '\n\nOLAY YERİ:\n' + yer + '\n\nOLAY TARİHİ:\n') &&
      an.endsWith('\n\nOLAY ÖZETİ:\n\n1. Faaliyet icra edilmiştir.\n\nArz ederim.'),
    'anlık not biçimi:\n' + an
  );
  // elle yazılan sıra numarası bir kez yazılır; sayıyla başlayan söz ("2. Takım", "14.20 sularında") numara sayılmaz (v259)
  const numara = await A.page.evaluate(() => {
    const e = document.getElementById('nyOzet'),
      ilk = e.value,
      r = [
        '1. Araç lastiği patlamıştır.\n2. Lastik değiştirilmiştir.',
        '2. Takım aracı yolda kalmıştır.\n14.20 sularında çekilmiştir.',
        'Birlik çıkmıştır.\n1. Araç öndedir.\n2. Araç arkadadır.'
      ].map(m => {
        e.value = m;
        return anlikMetin().split('OLAY ÖZETİ:\n\n')[1].split('\n\nArz ederim.')[0].split('\n\n').join(' | ');
      });
    e.value = ilk;
    return r;
  });
  dogrula(
    numara[0] === '1. Araç lastiği patlamıştır. | 2. Lastik değiştirilmiştir.' &&
      numara[1] === '1. 2. Takım aracı yolda kalmıştır. | 2. 14.20 sularında çekilmiştir.' &&
      numara[2] === '1. Birlik çıkmıştır. | 2. 1. Araç öndedir. | 3. 2. Araç arkadadır.',
    'maddelerin numaraları:\n' + numara.join('\n')
  );
  const p3 = await paylasimYakala(A, () => A.page.click('#nyPaylas'));
  dogrula(p3 && p3.metin === an, 'paylaşılan anlık not');
  dogrula((await A.depoOku('it_nyYer')) === yer, 'olay yeri hatırlanmalı');
  await A.page.click('#notOlayYeni');
  await A.page.click('#onE');
  await A.page.waitForSelector('#nyCikti[hidden]', { state: 'attached' });
  dogrula((await A.page.inputValue('#nyOlay')) === '' && (await A.page.inputValue('#nyYer')) === yer, 'temizle: olay boşalır, yer kalır');
  await A.page.click('#notSkIntikal');
  adim('anlık not: taslak korundu, yer adı bulundu ("' + yer + '"), oluşturuldu ve paylaşıldı');

  // k) rapor: PDF kütüphanesi uygulamayla birlikte gelir (lib/jspdf-…) → rapor PDF olarak paylaşılır; yazdırma yolu
  await pencereKapat(A, 'ovNot');
  await menuSec(A, 'bRapor');
  await acikBekle(A, 'ovRapor');
  await A.page.waitForSelector('#raporPay:not([disabled])', { timeout: 40000 });
  const sayfa = await A.page.evaluate(() => document.querySelectorAll('#raporIc .rapor-sayfa img').length);
  dogrula(sayfa >= 2, 'rapor en az iki sayfa olmalı (özet + bilgi notu): ' + sayfa);
  const p4 = await paylasimYakala(A, () => A.page.click('#raporPay'));
  dogrula(p4 && p4.baslik === 'İntikal Raporu', 'rapor paylaşılmalı');
  dogrula(
    p4.dosyalar && p4.dosyalar.length === 1 && /application\/pdf/.test(p4.dosyalar[0]),
    'rapor tek PDF dosyası olarak paylaşılmalı: ' + JSON.stringify(p4.dosyalar)
  );
  await A.page.evaluate(() => {
    window.__baski = null;
    window.print = () =>
      (window.__baski = { mod: document.body.classList.contains('baskiModu'), sayfa: document.querySelectorAll('#raporBaski img').length });
  });
  await A.page.click('#raporYaz');
  await A.page.waitForFunction(() => window.__baski, null, { timeout: 15000 });
  const baski = await A.page.evaluate(() => window.__baski);
  dogrula(baski.mod && baski.sayfa === sayfa, 'yazdırma: baskı kipi ve sayfalar: ' + JSON.stringify(baski));
  await A.page.emulateMedia({ media: 'print' });
  const pdf = await A.page.pdf({ format: 'A4', printBackground: true });
  const pdfSayfa = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  await A.ekranGoruntusu(path.join(CIKTI, 'akis-rapor-baski.png'));
  await A.page.emulateMedia({ media: 'screen' });
  dogrula(pdfSayfa === sayfa, 'kâğıda her rapor sayfası bir sayfa çıkmalı: ' + pdfSayfa + ' / ' + sayfa);
  await A.page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  dogrula(
    await A.page.evaluate(() => !document.body.classList.contains('baskiModu') && !document.getElementById('raporBaski')),
    'yazdırmadan sonra baskı alanı kaldırılmalı'
  );
  await pencereKapat(A, 'ovRapor');
  adim('rapor: ' + sayfa + ' sayfa, PDF olarak paylaşıldı (' + p4.dosyalar[0] + '); yazdırma ' + pdfSayfa + ' kâğıt sayfası');

  // l) intikal kartı
  await menuSec(A, 'bKart');
  await acikBekle(A, 'kartOv');
  await A.page.waitForSelector('#kartPay:not([disabled])', { timeout: 30000 });
  const p5 = await paylasimYakala(A, () => A.page.click('#kartPay'));
  dogrula(p5 && p5.baslik === 'HİSAR İntikal', 'intikal kartı paylaşılmalı');
  await pencereKapat(A, 'kartOv');
  adim('intikal kartı hazırlandı ve paylaşıldı');

  // m) çıkışta verilen mola (R2-06, v260): araç yola çıkınca notta yer almaz; çıkmadan önce yalnız elle verilen yazar
  const r206 = await A.page.evaluate(() => {
    const st0 = { ts: 1000 },
      M = [
        { t: 'mx', oto: 1, ts: 500 },
        { t: 'mx', oto: 1, ts: 1500 },
        { t: 'mx', ts: 500 },
        { t: 'mx', ts: 1500 }
      ];
    return [M.map(e => molaNotta(e, st0)), M.slice(0, 3).map(e => molaNotta(e))];
  });
  dogrula(r206.join(' ; ') === 'false,true,false,true ; false,false,true', 'R2-06 ayrımı: ' + r206.join(' ; '));
  // n) tarih-saat grubu iki yazımla okunur (R2-29)
  const r229 = await A.page.evaluate(() => [dtgCoz('121600 ARA C 26'), dtgCoz('121600 C ARA 26'), dtgCoz('12.16')]);
  dogrula(
    r229[0] === r229[1] && r229[0] === Date.parse('2026-12-12T16:00:00+03:00') && r229[2] === null,
    'R2-29 tarih-saat grubu: ' + r229
  );
  adim('R2-06 sahte mola ayrımı ve R2-29 tarih-saat grubu doğrulandı');
}

/** Rapora yalnız mola kaydı olan duruşlar yazılır (v252): GPS izindeki 40 dakikalık kayıtsız duruş raporda görünmez, ortalama hız hesabında
 *  yolda geçen süreden düşülür. Yalnız intikalin içindeki duruş sayılır (v259) */
async function raporDurus(o) {
  const K = kurulumUret({ kanalli: false, noktalar: ORNEK_NOKTALAR }).cfg,
    t = await o.telefon('durus', {
      depo: { it_cfg: { ...K, n: kopya(BILGI) }, it_s_G: { p: 160000, g: [0, 1, 2, 3], e: kopya(OLAY_BITTI) } }
    });
  await durult(t);
  const dr = await t.page.evaluate(DK => {
    const duran = () => (v => araToplam(v.ara, v.t0, v.bitis))(raporVeri()),
      once = duran(),
      t0 = raporVeri().t0,
      // ize 150 m'de bir nokta yazılır: duruşun iki ucundaki noktaların arası 200 m, kırk dakika
      dur = (m, bas) => [0, 40].forEach(dk => izEkle(pointAt(m + dk * 5), bas + dk * DK));
    dur(1000, t0 - 60 * DK); // hareketten önce
    const oncesi = duran() - once;
    dur(120000, t0 + 110 * DK); // ikinci nokta ile varış arasında
    const yazi = [],
      P = CanvasRenderingContext2D.prototype,
      f = P.fillText;
    P.fillText = function (m, ...a) {
      yazi.push(String(m));
      return f.call(this, m, ...a);
    };
    try {
      raporCiz();
    } finally {
      P.fillText = f;
    }
    return { yazi, mola: raporVeri().ml.length, once, oncesi, fark: duran() - once, mt: sureYaz(intikalOzet().mt) };
  }, DK);
  dogrula(dr.once === 30 * DK && dr.oncesi === 0, 'yalnız intikalin içindeki duruş sayılmalı: ' + dr.once + ' ' + dr.oncesi);
  dogrula(Math.abs(dr.fark - 40 * DK) < DK, 'GPS duruşu ortalama hız hesabına girmeli: ' + dr.fark);
  dogrula(
    dr.yazi.includes('İNTİKAL RAPORU') && dr.mola === 1 && dr.yazi.includes('1 mola · toplam ' + dr.mt),
    'rapor molaları yazmalı: ' + JSON.stringify(dr.yazi.slice(0, 20))
  );
  dogrula(!dr.yazi.some(x => /duruş/i.test(x)), 'mola kaydı olmayan duruş rapora yazılmamalı: ' + dr.yazi.filter(x => /duruş/i.test(x)));
  await o.kapat(t);
  yaz('   · rapor: 1 mola yazıldı, mola kaydı olmayan 40 dakikalık duruş yazılmadı');
}

/** 40 maddelik not: açılış ve liste çizimi süresi, kaydırma */
async function kirkMadde(o) {
  const K = kurulumUret({ kanalli: false, noktalar: ORNEK_NOKTALAR }).cfg;
  const it = Array.from({ length: 40 }, (_, i) => ({
    id: 'm' + (T0 - (200 - i * 4) * DK),
    ts: T0 - (200 - i * 4) * DK,
    txt:
      'Saat ' +
      String(Math.floor((960 - 200 + i * 4) / 60)).padStart(2, '0') +
      '.' +
      String((960 - 200 + i * 4) % 60).padStart(2, '0') +
      '’te ' +
      (i + 1) +
      '. sınama maddesi yazılmıştır; konvoy düzenli olarak ilerlemektedir.'
  }));
  // süre ölçümü gerçek saatle (sabit saat performance.now'ı da durdurabilir)
  const t = await o.telefon('kirk', {
    depo: { it_cfg: { ...K, n: kopya(BILGI) }, it_s_G: { p: 52000, g: [0, 1], e: kopya(OLAY_ORTA), it } }
  });
  await durult(t);
  const sure = await t.page.evaluate(() => {
    const s = [];
    let a = performance.now();
    for (let i = 0; i < 10; i++) notMetni();
    s.push((performance.now() - a) / 10);
    a = performance.now();
    notAc();
    document.body.offsetHeight;
    s.push(performance.now() - a);
    const d = document.getElementById('notDuz');
    a = performance.now();
    d.open = true;
    mCiz();
    document.body.offsetHeight;
    s.push(performance.now() - a);
    return s.map(x => Math.round(x * 10) / 10);
  });
  const n = await t.page.evaluate(() => document.querySelectorAll('#mList .not-madde').length);
  dogrula(n === 43, '40 elle + 1 otomatik + 2 mola maddesi listelenmeli: ' + n);
  dogrula(
    sure.every(x => x < 300),
    '40 maddelik not yavaş: ' + sure.join(' / ') + ' ms'
  );
  const kay = await t.page.evaluate(() => {
    const g = document.querySelector('#ovNot .p-govde');
    g.scrollTop = g.scrollHeight;
    const e = document.getElementById('mEkle').getBoundingClientRect(),
      a = document.getElementById('notAlt').getBoundingClientRect();
    return { kayar: g.scrollHeight > g.clientHeight, ekleGorunur: e.bottom <= a.top && e.top >= 0 };
  });
  dogrula(kay.kayar && kay.ekleGorunur, '40 maddelik not kaydırılmalı, "Madde ekle" alt çubuğun üstünde görünmeli: ' + JSON.stringify(kay));
  // raporun not sayfaları (200): paragraf sayfa sonunda bölünmez, satır yitmez; iki araçlı not tek sayfada kalır
  const arac = k => k + ' Komutanı;\nAsb. Deneme ' + k.toUpperCase() + '\nTelefon: 0500 000 00 00\nAraç Plakası: 06 SNM 101',
    madde = k => k + '. YKN-' + k + ' (Sınama Noktası) saat 08.' + (10 + k) + '’de geçilmiştir.',
    ikili = [
      'Komutanım,',
      'OLAY;\nKocapınar – Tepeören İntikali',
      'OLAY ÖZETİ;\n1. 26 personel olarak, 06 SNM 101 plakalı Transit, 06 SNM 102 plakalı Kamyonet ile YÇN (Kocapınar) saat 08.00’de intikale başlanmıştır.',
      ...[2, 3, 4, 5, 6, 7].map(madde),
      'Konvoy Beyanı;\nSb. 1\nAsb. 3\nUzm. Çvş. 4\nSöz. Er 18\nToplam: 26',
      'Hava Durumu; Parçalı bulutlu, 12°C\nYağış: Yok\nGörüş Mesafesi: 10 km üzeri\nYol durumu: Normal',
      'Gerekli intikal emniyet tedbirleri alınmış olup intikal tamamlanmıştır.',
      arac('Konvoy'),
      arac('Araç'),
      'Arz ederim.'
    ].join('\n\n');
  const [uzunNot, uzunS, ikiliS] = await t.page.evaluate(ikili => {
    const P = CanvasRenderingContext2D.prototype,
      f = P.fillText,
      oku = not => {
        const S = [];
        let son = null;
        P.fillText = function (s, x, y, ...a) {
          if (x === 70) {
            if (son !== this.canvas) S.push([]);
            son = this.canvas;
            S[S.length - 1].push([s.trim(), y]);
          }
          return f.call(this, s, x, y, ...a);
        };
        raporNotSayfalari({ an: Date.now(), not });
        P.fillText = f;
        return S;
      };
    return [notMetni(), oku(notMetni()), oku(ikili)];
  }, ikili);
  for (const [ad, not, S] of [
    ['uzun', uzunNot, uzunS],
    ['iki araçlı', ikili, ikiliS]
  ]) {
    const yazilan = S.flat()
      .map(l => l[0])
      .join(' ');
    dogrula(
      yazilan === not.trim().split(/\s+/).join(' '),
      ad + ' notun sayfalarında yazı eksik ya da fazla: ' + farkYeri(not.trim().split(/\s+/).join(' '), yazilan)
    );
    dogrula(
      S.every(s => ('\n\n' + not).includes('\n\n' + s[0][0])),
      ad + ' notta paragraf sayfa sonunda bölündü: ' + JSON.stringify(S.map(s => s[0][0]))
    );
    dogrula(
      S.every(s => s.every(([, y], i) => y <= 1650 && (!i || y - s[i - 1][1] >= 32))),
      ad + ' notun satırları sayfanın altına taştı ya da üst üste bindi'
    );
  }
  dogrula(uzunS.length > 1 && ikiliS.length === 1, 'not sayfaları: uzun ' + uzunS.length + ' (> 1), iki araçlı ' + ikiliS.length + ' (1)');
  yaz(
    '   · 40 madde: not metni ' +
      sure[0] +
      ' ms (10 ölçüm ortalaması) · pencere açılışı ' +
      sure[1] +
      ' ms · madde listesi ' +
      sure[2] +
      ' ms; kayar, "Madde ekle" görünür; raporda ' +
      uzunS.length +
      ' sayfa, iki araçlı not tek sayfa'
  );
  await o.kapat(t);
}

/** Arşivlenmiş not: biten intikal ekranındaki düzeltilebilir metin; düzeltme kapatıp açınca ve yeniden yüklemede kalır */
async function arsivNot(o) {
  const K = kurulumUret({ kanalli: false, noktalar: ORNEK_NOKTALAR }).cfg;
  const t = await o.sabitTelefon('arsiv', o.dunya.url, {
    it_cfg: K,
    it_s_G: { p: 160000, g: [0, 1, 2, 3], e: kopya(OLAY_BITTI) },
    it_arsiv: 'G:0:4:Güneşli'
  });
  await t.page.waitForFunction(() => document.body.classList.contains('arsiv'), null, { timeout: 15000 });
  await durult(t);
  await t.page.evaluate(() => notAc());
  await acikBekle(t, 'ovNot');
  dogrula((await t.page.isVisible('#nyOtoMetin')) && (await t.page.isHidden('#notOn')), 'arşivde düzeltilebilir metin görünmeli');
  const ilk = await t.page.inputValue('#nyOtoMetin');
  dogrula(
    ilk.startsWith('Komutanım Müsaadenizle;\n\nOLAY:\n') && ilk.includes('intikal tamamlanmıştır.') && ilk.endsWith('Arz ederim.'),
    'biten intikal metni:\n' + ilk
  );
  await t.page.fill('#nyOtoMetin', ilk.replace('Arz ederim.', 'Bilgilerinize arz ederim.'));
  // anlık not taslağı da yeniden yüklemede kalmalı
  await t.page.click('#notSkOlay');
  await t.page.fill('#nyOlay', ANLIK.olay);
  await t.page.fill('#nyOzet', 'Taslak madde');
  await t.page.click('#notSkIntikal');
  await t.page.waitForTimeout(700);
  await pencereKapat(t, 'ovNot');
  // pencere kapanırken geri gezinmesi (geçmiş kaydı) sürüyor olabilir: yenileme ona çakışırsa bir kez daha denenir
  await t.page.waitForTimeout(500);
  await t.yenile().catch(async () => {
    await t.page.waitForTimeout(800);
    await t.yenile();
  });
  await t.page.waitForFunction(() => document.body.classList.contains('arsiv'), null, { timeout: 15000 });
  await t.page.evaluate(() => notAc());
  await acikBekle(t, 'ovNot');
  dogrula((await t.page.inputValue('#nyOtoMetin')).endsWith('Bilgilerinize arz ederim.'), 'düzeltilen metin yeniden yüklemede kalmalı');
  dogrula(
    (await t.page.inputValue('#nyOlay')) === ANLIK.olay && (await t.page.inputValue('#nyOzet')) === 'Taslak madde',
    'anlık not taslağı yeniden yüklemede kalmalı'
  );
  const p = await paylasimYakala(t, () => t.page.click('#nyOtoPaylas'));
  dogrula(p && p.metin.endsWith('Bilgilerinize arz ederim.'), 'düzeltilen metin paylaşılmalı');
  await t.page.click('#nyRota');
  await t.page.click('#onE');
  await bekle(async () => (await t.page.inputValue('#nyOtoMetin')) === ilk, {
    zamanAsimi: 5000,
    aciklama: 'rotaya göre yeniden oluşturulmadı'
  });
  yaz(
    '   · arşiv: biten intikal metni düzeltildi, yeniden yüklemede kaldı (anlık not taslağı da), paylaşıldı, rotaya göre yeniden oluşturuldu'
  );
  // son intikalin özeti (ana ekrandaki güzergah satırı): açılır, intikal kartı menüden açılır, özet kapatılır
  await pencereKapat(t, 'ovNot');
  await t.page.click('#anaGuz');
  await t.page.waitForFunction(() => document.body.classList.contains('akGoster'), null, { timeout: 15000 });
  // v242: özet kartında yalnız Dönüşü aç ve İntikal raporu kalır; intikal kartı menüde (Menü → İntikal → Biten intikaller → İntikal kartı)
  dogrula(!(await t.page.isVisible('#akKart')), 'sade özet kartında "kart" düğmesi görünmemeli');
  await menuSec(t, 'bKart');
  await acikBekle(t, 'kartOv');
  await t.page.waitForSelector('#kartOv img', { state: 'visible', timeout: 30000 });
  await pencereKapat(t, 'kartOv');
  await t.page.click('#akX');
  await t.page.waitForFunction(() => !document.body.classList.contains('akGoster'), null, { timeout: 15000 });
  yaz('   · son intikalin özeti: ana ekrandan açıldı, intikal kartı menüden açıldı, özet kapatıldı');
  await o.kapat(t);
}

/**
 * İki telefon (R3-15), sunucudaki güzergâh satırı üzerinden:
 *  1) B çekim alanı dışındayken telefonu yazar, bu arada A personeli yazıp gönderir; B bağlanınca önce okuyup birleştirir.
 *     Sunucuya giden hiçbir yazım öncekinin bilgisini silmez.
 *  2) Yarış: D, C'nin yazdığını görmeden (eski okumayla) üzerine yazar; C de bu arada sunucudakini alır (kendi yazdığı
 *     telefonda kaybolur). C'nin yazdıktan sonraki doğrulama okuması yazdığını geri getirir.
 * Sonunda ikisinin yazdığı iki telefonda da ve sunucuda bulunur.
 */
async function ikiTelefon(o) {
  const tel = '0500 000 00 07';
  const sbVar = n => !!(n && n.per && n.per.sb === '5'),
    telVar = n => !!(n && n.arac && n.arac[0] && n.arac[0].tel === tel),
    tamam = n => sbVar(n) && telVar(n);
  const gorunur = t => t.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const birak = t => t.page.evaluate(() => document.activeElement && document.activeElement.blur());
  // ayrı kanallı kurulum (akış bölümünün yazdığı satır karışmasın); telefonlar güzergâhı henüz eşitlemedi
  const dunyaKur2 = async (a, b) => {
    const K = kurulumUret({ noktalar: AKIS_NOKTALAR, iletisim: kopya(AKIS_BILGI) });
    kurulumTanit(o.dunya.sunucu, K);
    o.dunya.sunucu.anaKanalAyarla(K.kimlik.kanal); // sunucu tek kanala hizmet eder ve yalnız onaylı hesabı dinler
    const ac = (ad, kisi) =>
      o.telefon(ad, { depo: { it_cfg: kopya(K.cfg) }, hesap: hazirHesap(o.dunya.sunucu, K, { profil: { ...kisi, adi: ad } }) });
    const T = [await ac(a, KISILER.surucu), await ac(b, KISILER.bolukKomutani)];
    const yazimlar = () =>
      o.dunya.sunucu
        .istekBul(k => k.kanal === K.kimlik.kanal && k.ek === 'g' && k.govde && k.govde.veri)
        .map(k => ({ tel: k.telefon, n: satirCoz(K, k.govde.veri).n }));
    const sunucudaki = () => {
      const s = o.dunya.sunucu.satir(K.kimlik.kanal, 'g');
      return s ? satirCoz(K, s.veri).n : null;
    };
    return { T, yazimlar, sunucudaki };
  };
  const doldurAc = async t => {
    await t.page.evaluate(() => notAc());
    await acikBekle(t, 'ovNot');
    await t.page.click('#nbBas');
    await t.page.waitForSelector('#nbIc:not([hidden])');
  };
  const ozet = n => (n ? 'sb=' + JSON.stringify(n.per && n.per.sb) + ' tel=' + JSON.stringify(n.arac && n.arac[0] && n.arac[0].tel) : '–');
  const birlesti = async (T, sunucudaki, yazimlar) => {
    try {
      await bekle(
        async () => {
          // kullanıcı uygulamaya dönmüş gibi (görünürlük olayı): telefon sunucudakini okur
          for (const t of T) await gorunur(t);
          for (const t of T) if (!tamam((await t.depoOku('it_cfg')).n)) return false;
          return tamam(sunucudaki());
        },
        { zamanAsimi: 40000, aralik: 2000, aciklama: 'iki telefonun yazdıkları birleşmedi' }
      );
    } catch (e) {
      const d = [];
      for (const t of T)
        d.push(t.ad + ': ' + ozet((await t.depoOku('it_cfg')).n) + ((await t.depoOku('it_nbKirli')) ? ' (gönderilecek var)' : ''));
      d.push(
        'sunucu: ' + ozet(sunucudaki()),
        'yazımlar: ' +
          yazimlar()
            .map(y => y.tel + '{' + ozet(y.n) + '}')
            .join(' → ')
      );
      throw new Error(e.message + '\n   ' + d.join('\n   '));
    }
  };
  const sonDenetim = async T => {
    for (const t of T) {
      const m = await t.page.evaluate(() => notMetni());
      dogrula(/\nSb\. 5\n/.test(m) && m.includes('Telefon: ' + tel), t.ad + ' notunda iki telefonun yazdığı yok:\n' + m);
      dogrula(!(await t.depoOku('it_nbKirli')), t.ad + ': gönderilmeyi bekleyen not bilgisi kaldı');
      await o.kapat(t);
    }
  };

  // 1) çekim dışındaki telefon
  {
    const { T, yazimlar, sunucudaki } = await dunyaKur2('esA', 'esB');
    const [A, B] = T;
    // B'nin sunucuyla konuşması kesik (sayfa düzeyindeki yönlendirme ortak sahte sunucudan önce gelir)
    const kesik = /\/intikal\/api\/konum/;
    const kes = r => r.abort('internetdisconnected');
    await B.page.route(kesik, kes);
    for (const t of T) await doldurAc(t);
    await B.page.fill('#nbTel0', tel);
    await birak(B);
    await B.page.waitForTimeout(2500); // B gönderemedi, bekleyen bilgi telefonda
    dogrula(!!(await B.depoOku('it_nbKirli')), 'çekim dışındaki telefonda gönderilecek bilgi işaretlenmedi');
    await A.page.fill('#nbP_sb', '5');
    await birak(A);
    await bekle(() => yazimlar().some(y => sbVar(y.n)), { zamanAsimi: 15000, aciklama: 'A yazdığını sunucuya göndermedi' });
    // B yeniden çekim alanında: bekleyen bilgiyi kendisi gönderir (önce okuyup birleştirmeli; burada ayrıca okutulmaz)
    await B.page.unroute(kesik, kes);
    await B.page.evaluate(() => window.dispatchEvent(new Event('online')));
    await bekle(() => yazimlar().some(y => y.tel === 'esB'), { zamanAsimi: 15000, aciklama: 'B bağlanınca göndermedi' });
    await birlesti(T, sunucudaki, yazimlar);
    const Y = yazimlar(),
      kayip = Y.slice(Y.findIndex(y => sbVar(y.n))).filter(y => !sbVar(y.n));
    dogrula(!kayip.length, 'A’nın yazdığını silen yazım: ' + kayip.map(y => y.tel).join(', '));
    dogrula(
      Y.filter(y => y.tel === 'esB').every(y => tamam(y.n)),
      'B, A’nın yazdığını almadan gönderdi'
    );
    await sonDenetim(T);
    yaz(
      '   · çekim dışı: B telefonu, A personeli yazdı; B bağlanınca birleştirip gönderdi (' + Y.length + ' yazım, hiçbiri öncekini silmedi)'
    );
  }

  // 2) yarış: eski okumayla üzerine yazma + arada sunucudakini alma. C'nin yazdığını kaybettiği an kısadır (doğrulama okuması geri
  // getirir): yüklü makinede yakalanamazsa yarış yeni telefonlarla baştan kurulur
  for (let deneme = 1; ; deneme++) {
    const dAd = 'esD' + deneme,
      { T, yazimlar, sunucudaki } = await dunyaKur2('esC' + deneme, dAd);
    const [C, D] = T;
    // D'nin okuması hep "satır yok" döner (C'nin yazdığından önce okumuş gibi); yazması sunucuya gider
    const okuma = /\/intikal\/api\/konum\?/;
    const eski = r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    await D.page.route(okuma, eski);
    for (const t of T) await doldurAc(t);
    await C.page.fill('#nbP_sb', '5');
    await birak(C);
    await D.page.waitForTimeout(400); // D, C'den sonra yazar
    await D.page.fill('#nbTel0', tel);
    await birak(D);
    await bekle(() => yazimlar().some(y => y.tel === dAd), { zamanAsimi: 15000, aciklama: 'D göndermedi' });
    try {
      dogrula(telVar(sunucudaki()) && !sbVar(sunucudaki()), 'D’nin eski okumayla yazdığı sunucuda değil (yarış kurulamadı)');
      // C uygulamaya döner: sunucudakini (D'ninkini) alır, kendi yazdığı bu telefonda da kaybolur
      await gorunur(C);
      await bekle(
        async () => {
          const n = (await C.depoOku('it_cfg')).n;
          return telVar(n) && !sbVar(n);
        },
        { zamanAsimi: 2000, aralik: 50, aciklama: 'C sunucudakini almadı (yarış kurulamadı)' }
      );
    } catch (e) {
      if (deneme === 3) throw e;
      yaz('   · yarış ' + deneme + '. denemede kurulamadı, yeniden kuruluyor');
      for (const t of T) await o.kapat(t);
      continue;
    }
    await D.page.unroute(okuma, eski);
    // C'nin doğrulama okuması yazdığını geri getirir; birleşik hâl sunucuya, oradan D'ye gider
    await birlesti(T, sunucudaki, yazimlar);
    await sonDenetim(T);
    yaz('   · yarış: D eski okumayla C’nin yazdığını ezdi, C sunucudakini aldı; C’nin doğrulama okuması yazdığını geri getirdi');
    break;
  }
}

/** Boş not: güzergâh yokken pencere açılır, boş durum görünür, gönderme düğmeleri kapalıdır */
async function bosNot(o) {
  const t = await o.sabitTelefon('bos', o.dunya.url, {});
  await t.page.evaluate(() => notAc());
  await acikBekle(t, 'ovNot');
  const d = await t.page.evaluate(() => ({
    bos: !!document.querySelector('#notOn .bos-durum'),
    p: document.getElementById('nPaylas').disabled,
    g: document.getElementById('notGorselGonder').disabled
  }));
  dogrula(d.bos && d.p && d.g, 'boş not: boş durum ve kapalı düğmeler: ' + JSON.stringify(d));
  const p = await paylasimYakala(t, () => tikla(t, '#nPaylas'), 1500);
  dogrula(p === null, 'boş not paylaşılmamalı');
  yaz('   · boş not: boş durum gösterildi, gönderme düğmeleri kapalı, paylaşım olmadı');
  await o.kapat(t);
  // bozuk biçim kaydı: biçim penceresi yine açılır (varsayılan bölümlerle), kurulum kodu alanına ulaşılır, kayıt kendiliğinden değişmez
  const K = kurulumUret({ kanalli: false, noktalar: ORNEK_NOKTALAR }).cfg;
  const bozuk = { ...K, n: kopya(BILGI), sb: { ac: 'Komutanım,', bl: [null, 5], kapanis: 'Arz ederim.' } };
  const b = await o.sabitTelefon('bozuk', o.dunya.url, { it_cfg: bozuk });
  const atti = await b.page.evaluate(() => {
    try {
      sbAc();
      return false;
    } catch (_) {
      return true;
    }
  });
  dogrula(atti, 'bozuk biçim kaydı düzenleyiciyi bozmadı (sınama durumu kurulamadı)');
  await menuSec(b, 'bAyar');
  await acikBekle(b, 'ovAyar');
  await b.page.click('#ayarKurulum > summary');
  const a = await b.page.evaluate(() => ({
    bolum: document.querySelectorAll('#ayarF input, #ayarF textarea').length,
    kod: !!document.getElementById('af_kod').offsetParent
  }));
  dogrula(a.bolum > 0 && a.kod, 'bozuk biçim kaydında biçim penceresi: ' + JSON.stringify(a));
  dogrula(JSON.stringify((await b.depoOku('it_cfg')).sb) === JSON.stringify(bozuk.sb), 'bozuk biçim kaydı kendiliğinden değişti');
  yaz('   · bozuk biçim kaydı: pencere varsayılan bölümlerle açıldı (' + a.bolum + ' alan), kurulum kodu alanına ulaşıldı');
  await pencereKapat(b, 'ovAyar');
  await o.kapat(b);

  // R3-18: biçim penceresinden yeni kurulum kodu. Geçersiz kod reddedilir (pencere açık kalır, kayıt değişmez); geçerli kod
  // kaydedilince uygulama yeniden açılır ve yeni kurulumu (birlik, güzergâh) kullanır
  const k = await o.sabitTelefon('kurulum', o.dunya.url, { it_cfg: { ...K, n: kopya(BILGI) } });
  const K2 = kurulumUret({ kanalli: false, birlik: 'İkinci Sınama Bölüğü', noktalar: AKIS_NOKTALAR });
  dogrula((await k.page.evaluate(() => nm2(1))) === 'YKN-1 (Akpınar)', 'kurulum sınaması başlangıç durumu');
  await menuSec(k, 'bAyar');
  await acikBekle(k, 'ovAyar');
  await k.page.click('#ayarKurulum > summary');
  await k.page.fill('#af_kod', 'gecersiz-kod');
  await k.page.click('#aKaydet');
  await k.page.waitForSelector('#af_kod[aria-invalid="true"]');
  dogrula(
    (await k.depoOku('it_cfg')).u === K.u && (await k.page.evaluate(() => pencereAcikMi('ovAyar'))),
    'geçersiz kurulum kodu reddedilmeli, pencere açık kalmalı'
  );
  await k.page.fill('#af_kod', K2.tamKod);
  await k.page.evaluate(() => (window.__eskiBelge = 1));
  await k.page.click('#aKaydet');
  await k.page.waitForFunction(() => !window.__eskiBelge && window.__hazir === 1 && !document.getElementById('acilis'), null, {
    timeout: 30000
  });
  const sonra = { ad: await k.page.evaluate(() => nm2(1)), u: (await k.depoOku('it_cfg')).u };
  dogrula(
    sonra.ad === 'YKN-1 (Deneme Köprüsü)' && sonra.u === 'İkinci Sınama Bölüğü',
    'yeni kurulum kullanılmalı: ' + JSON.stringify(sonra)
  );
  yaz('   · kurulum kodu: geçersiz kod reddedildi; geçerli kod kaydedilince uygulama yeniden açıldı, yeni kurulum kullanılıyor (R3-18)');
  await o.kapat(k);
}

/**
 * Madde saati, silme ve otomatik madde ayrımları (R2-06, R2-13, R2-15, R2-16, R2-36), madde düzenleyicisinden:
 *  · çıkış noktasında hareketten önce kendiliğinden başlamış "mola" nota ve listeye girmez (R2-06);
 *  · saati konumdan tahmin edilen madde uyarıyla gösterilir; saati elle düzeltilince tahmin işareti ve uyarı kalkar (R2-13);
 *  · mola maddesinin saati düzeltilince mola olayı, iki mola cümlesi (süre dahil) ve iki maddenin kimliği birlikte değişir;
 *  · silinen mola maddesi listeye ve nota geri gelmez (yeniden yüklemede de);
 *  · gece yarısını aşan saat düzeltmesi eski saate en yakın güne yazılır (00.10 → 23.55 bir önceki gün, tersi ertesi gün);
 *  · yapıştırılan nottaki geçiş, nokta kodunda düzenli ifade karakteri olsa da tanınır (R2-36).
 */
async function maddeSaat(o) {
  const K = kurulumUret({ kanalli: false, noktalar: ORNEK_NOKTALAR }).cfg;
  // çıkışta beklerken (hareketten 20 dk önce) kendiliğinden başlamış mola: notta yer almamalı
  const sahte = { k: 1, t: 'mx', oto: 1, ts: T0 - 170 * DK, bit: T0 - 152 * DK, ilce: 'Çınarlı', yer: 'Çınarlı' };
  const t = await o.sabitTelefon('madde', o.dunya.url, {
    it_cfg: { ...K, n: kopya(BILGI) },
    it_s_G: { p: 52000, g: [0, 1], e: [sahte, ...kopya(OLAY_ORTA)] }
  });
  const eski = T0 - 75 * DK,
    yeni = T0 - 70 * DK,
    satir = id => '#mList .not-madde[data-id="' + id + '"]',
    not = () => t.page.evaluate(() => notMetni());
  await t.page.evaluate(() => notAc());
  await acikBekle(t, 'ovNot');
  await t.page.click('#notDuz > summary');
  await t.page.waitForSelector(satir('mb' + eski));
  const n0 = await not();
  dogrula(n0.includes('Saat 14.45’te Yeşiltepe mevkiinde'), 'başlangıçta mola 14.45’te olmalı');
  dogrula(
    !n0.includes('Çınarlı mevkiinde') && !(await t.page.$(satir('mb' + sahte.ts))) && !(await t.page.$(satir('me' + sahte.ts))),
    'hareketten önce başlamış kendiliğinden mola notta ve listede olmamalı (R2-06):\n' + n0
  );

  // tahmini saat (R2-13): uyarı görünür; saat elle düzeltilince tahmin işareti ve uyarı kalkar
  dogrula(
    /^1 maddenin saati konumdan tahmin edildi/.test(await t.page.textContent('#notTahminYazi')) && (await t.page.isVisible('#notTahmin')),
    'tahmini saat uyarısı görünmeli'
  );
  await t.page.click('#mList .not-madde[data-id^="a1gec"]');
  await t.page.fill('#mList input[data-is="saat"]', '14:05');
  await t.page.click('#mList [data-is="tamam"]');
  await t.page.waitForSelector('#notTahmin', { state: 'hidden' });
  const g1 = (await t.depoOku('it_s_G')).e.find(e => e.k === 1 && e.t === 'gec');
  dogrula(g1.ts === T0 - 115 * DK && !g1.yk, 'düzeltilen geçiş saati kaydedilmeli, tahmin işareti kalkmalı: ' + JSON.stringify(g1));
  dogrula((await not()).includes(' saat 14.05’te geçilmiştir.'), 'düzeltilen geçiş saati notta olmalı');

  // mola başlangıcı 14.45 → 14.50 (saat kutusundan)
  await t.page.click(satir('mb' + eski));
  await t.page.fill('#mList input[data-is="saat"]', '14:50');
  await t.page.click('#mList [data-is="tamam"]');
  await t.page.waitForSelector(satir('mb' + yeni));
  const s = await t.depoOku('it_s_G');
  const mx = s.e.find(e => e.t === 'mx' && !e.oto);
  dogrula(mx.ts === yeni && mx.bit === T0 - 40 * DK, 'mola olayının başlangıcı düzeltilmeli: ' + JSON.stringify(mx));
  const kim = (s.it || []).map(x => x.id);
  dogrula(
    kim.includes('mb' + yeni) && kim.includes('me' + yeni) && !kim.some(x => x.endsWith(String(eski))),
    'iki mola maddesinin kimliği birlikte taşınmalı: ' + kim.join(' ')
  );
  const n1 = await not();
  dogrula(
    n1.includes('Saat 14.50’de Yeşiltepe mevkiinde yemek ve ihtiyaç molası verilmiştir.') &&
      n1.includes('Yeşiltepe mevkiinde 30 dakika süren mola sona ermiştir. Saat 15.20’de intikale tekrar başlanmıştır.') &&
      !n1.includes('14.45'),
    'not, mola saatini ve süresini yeni saatle yazmalı:\n' + n1
  );

  // mola bitiş maddesini sil → onay → listeye ve nota geri gelmez (yeniden yüklemede de)
  await t.page.click(satir('me' + yeni));
  await t.page.click('#mList [data-is="sil"]');
  await t.page.click('#onE');
  await t.page.waitForSelector(satir('me' + yeni), { state: 'detached' });
  dogrula(((await t.depoOku('it_s_G')).sil || []).includes('me' + yeni), 'silinen mola maddesi silinenlere yazılmalı');
  await pencereKapat(t, 'ovNot');
  await t.page.waitForTimeout(500);
  await t.yenile().catch(async () => {
    await t.page.waitForTimeout(800);
    await t.yenile();
  });
  await t.page.evaluate(() => notAc());
  await acikBekle(t, 'ovNot');
  if (!(await t.page.evaluate(() => document.getElementById('notDuz').open))) await t.page.click('#notDuz > summary');
  await t.page.waitForSelector(satir('mb' + yeni));
  const n2 = await not();
  dogrula(
    !(await t.page.$(satir('me' + yeni))) && !n2.includes('mola sona ermiştir') && n2.includes('Saat 14.50’de Yeşiltepe mevkiinde'),
    'silinen mola maddesi geri gelmemeli, düzeltilen saat kalmalı:\n' + n2
  );

  // gece yarısı: saat kutusundaki düzeltme eski saate en yakın güne yazılır
  const gece = await t.page.evaluate(() => {
    const dene = (ts, txt, v) => {
      const it = { id: 'm1', ts: Date.parse(ts), txt };
      maddeSaatDegis(it, v);
      return [new Date(it.ts).toISOString(), it.txt];
    };
    return [
      dene('2026-03-12T00:10:00+03:00', 'Saat 00.10’da deneme.', '23:55'),
      dene('2026-03-11T23:50:00+03:00', 'Saat 23.50’de deneme.', '00:05'),
      dene('2026-03-12T14:00:00+03:00', 'Saat 14.00’te deneme.', '14:30')
    ];
  });
  const bek = [
    [new Date('2026-03-11T23:55:00+03:00').toISOString(), 'Saat 23.55’te deneme.'],
    [new Date('2026-03-12T00:05:00+03:00').toISOString(), 'Saat 00.05’te deneme.'],
    [new Date('2026-03-12T14:30:00+03:00').toISOString(), 'Saat 14.30’da deneme.']
  ];
  dogrula(JSON.stringify(gece) === JSON.stringify(bek), 'gece yarısı düzeltmesi: ' + JSON.stringify(gece));
  yaz('   · madde: hareketten önceki kendiliğinden mola notta yok (R2-06); tahmini saat uyarısı, saat düzeltilince kalktı (R2-13)');
  yaz(
    '   · madde: mola başlangıcı 14.45 → 14.50 (olay, iki cümle, süre 30 dk, kimlikler birlikte); bitiş maddesi silindi, yeniden ' +
      'yüklemede geri gelmedi; gece yarısı 00.10 → 23.55 önceki gün, 23.50 → 00.05 ertesi gün'
  );
  await o.kapat(t);

  // R2-36: nokta kodunda düzenli ifade karakteri (parantez) olsa da yapıştırılan nottaki geçiş tanınır
  const ozel = ORNEK_NOKTALAR.map((n, i) => (i === 1 ? ['YKN(1)', ...n.slice(1)] : n));
  const u = await o.sabitTelefon('madde-kod', o.dunya.url, {
    it_cfg: { ...kurulumUret({ kanalli: false, noktalar: ozel }).cfg, n: kopya(BILGI) },
    it_s_G: { p: 1700, g: [0], e: [gec(0, 150)] }
  });
  const r = await u.page.evaluate(() => {
    const ad = nm2(1),
      m = notMetni(),
      yapis = m.replace('\n\nKonvoy Beyanı;', '\n\n2. ' + ad + ' saat 14.05’te geçilmiştir.\n\nKonvoy Beyanı;');
    return { ad, eklendi: yapis !== m, n: notMetnindenEsitle(yapis), not: notMetni() };
  });
  dogrula(r.ad === 'YKN(1) (Akpınar)' && r.eklendi, 'R2-36 sınama durumu kurulamadı: ' + JSON.stringify(r).slice(0, 300));
  // ayırt eden: geçiş olayı yazıldı (madde metni, kod tanınmasa da elle madde olarak nota girerdi)
  const ev = (await u.depoOku('it_s_G')).e;
  dogrula(
    r.n === 1 && ev.some(e => e.k === 1 && e.t === 'gec') && r.not.includes('. YKN(1) (Akpınar) saat 14.05’te geçilmiştir.'),
    'parantezli nokta kodlu geçiş yapıştırılan nottan alınmalı (R2-36): ' + JSON.stringify({ r, ev }).slice(0, 400)
  );
  yaz('   · madde: parantezli nokta kodu "YKN(1)" yapıştırılan nottan geçiş olarak alındı (R2-36)');
  await o.kapat(u);
}

// ─────────────────────────────────────────── 3) ekran görüntüleri ───────────────────────────────────────────

async function ekran(o) {
  const K = kurulumUret({ kanalli: false, noktalar: ORNEK_NOKTALAR }).cfg;
  for (const [w, h] of [
    [390, 844],
    [360, 640]
  ]) {
    const baglam = { viewport: { width: w, height: h } };
    const cek = async (t, ad) => t.ekranGoruntusu(path.join(EKRAN, ad + '-' + w + '.png'));
    const sec = { baglam };
    // orta: not penceresi, Doldur, maddeler, düzeltme, görsel, anlık not, bant, biçim, rapor, baskı, kart
    const t = await o.sabitTelefon(
      'ekran-' + w,
      o.dunya.url,
      {
        it_cfg: { ...K, n: { ...kopya(BILGI), arac: [kopya(BILGI.arac[0]), { plaka: '', tip: '', kom: '', tel: '' }] } },
        it_s_G: { p: 52000, g: [0, 1], e: kopya(OLAY_ORTA) },
        it_tn2_G: 1
      },
      sec
    );
    await durult(t);
    const kaydir = (s, blok = 'start') => t.page.evaluate(([x, b]) => document.querySelector(x).scrollIntoView({ block: b }), [s, blok]);
    await t.page.evaluate(() => bildir('YKN-1 (Akpınar) saat 13.42’de geçilmiştir.'));
    await t.page.waitForTimeout(300);
    await cek(t, 'bant-acik');
    await t.page.click('#bnGonder');
    await acikBekle(t, 'ovNot');
    await t.page.waitForTimeout(500);
    await cek(t, 'not-intikal');
    await t.page.click('#nbBas');
    await kaydir('#nbKart');
    await cek(t, 'not-doldur');
    await t.page.click('#nbBas');
    await t.page.click('#notDuz > summary');
    await kaydir('#notDuz');
    await cek(t, 'not-maddeler');
    await t.page.click('#mList .not-madde[data-id^="mb"]');
    await t.page.waitForSelector('#mList textarea[data-is="metin"]');
    await kaydir('#mList .not-madde.acik', 'center');
    await cek(t, 'not-duzelt');
    await t.page.click('#mList [data-is="tamam"]');
    await t.page.waitForFunction(
      () => {
        const i = document.getElementById('notImg');
        return !i.hidden && i.complete && i.naturalWidth > 0;
      },
      null,
      { timeout: 30000 }
    );
    await kaydir('#notImg');
    await cek(t, 'not-gorsel');
    await t.page.click('#notSkOlay');
    await t.page.waitForTimeout(200);
    await cek(t, 'not-olay');
    await t.page.fill('#nyOlay', ANLIK.olay);
    await t.page.fill('#nyOzet', ANLIK.ozet);
    await t.page.click('#nyOlustur');
    await t.page.waitForSelector('#nyCikti:not([hidden])');
    await kaydir('#nyCikti');
    await cek(t, 'not-olaycikti');
    await pencereKapat(t, 'ovNot');
    await menuSec(t, 'bAyar');
    await acikBekle(t, 'ovAyar');
    await cek(t, 'ayar-bicim');
    await t.page.click('#ayarKurulum > summary');
    await kaydir('#ayarKurulum');
    await cek(t, 'ayar-kurulum');
    await pencereKapat(t, 'ovAyar');
    await menuSec(t, 'bRapor');
    await acikBekle(t, 'ovRapor');
    await t.page.waitForSelector('#raporYaz:not([disabled])', { timeout: 40000 });
    await t.page.waitForTimeout(300);
    await cek(t, 'rapor-onizleme');
    await t.page.evaluate(() => (window.print = () => {}));
    await t.page.click('#raporYaz');
    await t.page.waitForFunction(() => document.body.classList.contains('baskiModu'));
    await t.page.emulateMedia({ media: 'print' });
    await cek(t, 'rapor-baski');
    await t.page.emulateMedia({ media: 'screen' });
    await t.page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await pencereKapat(t, 'ovRapor');
    await menuSec(t, 'bKart');
    await acikBekle(t, 'kartOv');
    await t.page.waitForSelector('#kartPay:not([disabled])', { timeout: 30000 });
    await cek(t, 'kart-hazir');
    await o.kapat(t);
    // arşiv, boş not, 40 madde
    const a = await o.sabitTelefon(
      'ekran-arsiv-' + w,
      o.dunya.url,
      { it_cfg: K, it_s_G: { p: 160000, g: [0, 1, 2, 3], e: kopya(OLAY_BITTI) }, it_arsiv: 'G:0:4:Güneşli' },
      sec
    );
    await a.page.waitForFunction(() => document.body.classList.contains('arsiv'), null, { timeout: 15000 });
    await durult(a);
    await a.page.evaluate(() => notAc());
    await acikBekle(a, 'ovNot');
    await a.page.waitForTimeout(500);
    await a.ekranGoruntusu(path.join(EKRAN, 'not-arsiv-' + w + '.png'));
    await o.kapat(a);
    const b = await o.sabitTelefon('ekran-bos-' + w, o.dunya.url, {}, sec);
    await b.page.evaluate(() => notAc());
    await acikBekle(b, 'ovNot');
    await b.page.waitForTimeout(300);
    await b.ekranGoruntusu(path.join(EKRAN, 'not-bos-' + w + '.png'));
    await o.kapat(b);
    const it = Array.from({ length: 40 }, (_, i) => ({
      id: 'm' + (T0 - (200 - i * 4) * DK),
      ts: T0 - (200 - i * 4) * DK,
      txt: i + 1 + '. sınama maddesi: konvoy düzenli olarak ilerlemektedir.'
    }));
    const k = await o.sabitTelefon(
      'ekran-kirk-' + w,
      o.dunya.url,
      { it_cfg: { ...K, n: kopya(BILGI) }, it_s_G: { p: 52000, g: [0, 1], e: kopya(OLAY_ORTA), it } },
      sec
    );
    await durult(k);
    await k.page.evaluate(() => notAc());
    await acikBekle(k, 'ovNot');
    await k.page.click('#notDuz > summary');
    await k.page.waitForFunction(() => document.querySelectorAll('#mList .not-madde').length > 40);
    await k.page.evaluate(() => document.querySelectorAll('#mList .not-madde')[20].scrollIntoView({ block: 'center' }));
    await k.ekranGoruntusu(path.join(EKRAN, 'not-40madde-' + w + '.png'));
    await o.kapat(k);
    // uzun adlar (40+ harf): birlik, kontrol noktası ve varış adı
    const KU = kopya(K);
    KU.u = UZUN.birlik;
    KU.p[1][2] = UZUN.nokta;
    KU.p[3][2] = UZUN.varis;
    const u = await o.sabitTelefon(
      'ekran-uzun-' + w,
      o.dunya.url,
      { it_cfg: { ...KU, n: kopya(BILGI) }, it_s_G: { p: 52000, g: [0, 1], e: kopya(OLAY_ORTA) } },
      sec
    );
    await durult(u);
    await u.page.evaluate(m => bildir(m), 'YKN-1 (' + UZUN.nokta + ') saat 13.42’de geçilmiştir.');
    await u.page.waitForTimeout(300);
    await u.ekranGoruntusu(path.join(EKRAN, 'bant-uzun-' + w + '.png'));
    await u.page.click('#bnGonder');
    await acikBekle(u, 'ovNot');
    await u.page.click('#notDuz > summary');
    await u.page.waitForSelector('#mList .not-madde');
    await u.page.evaluate(() => document.getElementById('nbKart').scrollIntoView({ block: 'start' }));
    await u.ekranGoruntusu(path.join(EKRAN, 'not-uzun-' + w + '.png'));
    await pencereKapat(u, 'ovNot');
    await menuSec(u, 'bRapor');
    await acikBekle(u, 'ovRapor');
    await u.page.waitForSelector('#raporYaz:not([disabled])', { timeout: 40000 });
    await u.page.waitForTimeout(300);
    await u.ekranGoruntusu(path.join(EKRAN, 'rapor-uzun-' + w + '.png'));
    await pencereKapat(u, 'ovRapor');
    await menuSec(u, 'bKart');
    await acikBekle(u, 'kartOv');
    await u.page.waitForSelector('#kartPay:not([disabled])', { timeout: 30000 });
    await u.ekranGoruntusu(path.join(EKRAN, 'kart-uzun-' + w + '.png'));
    await o.kapat(u);
    yaz('   · ' + w + '×' + h + ': ekran görüntüleri yazıldı');
  }
  yaz('   ekran görüntüleri: ' + EKRAN);
}

// ─────────────────────────────────────────── çalıştırıcı ───────────────────────────────────────────

const BOLUMLER = {
  bicim: { aciklama: 'v220 ile bayt bayt karşılaştırma (metinler ve çizimler)', kos: bicim },
  akis: { aciklama: 'uçtan uca akış: biçim → intikal → bant → not → düzeltme → paylaşım → eşitleme → anlık not → rapor → kart', kos: akis },
  durus: { aciklama: 'raporda duruşlar: yalnız mola kaydı olan yazılır, kayıtsız duruş ortalama hıza girer', kos: raporDurus },
  arsiv: { aciklama: 'arşivlenmiş not: düzeltilebilir metin, taslaklar yeniden yüklemede kalır; son intikal özeti', kos: arsivNot },
  bos: { aciklama: 'boş not, bozuk biçim kaydı, kurulum kodu değiştirme', kos: bosNot },
  madde: {
    aciklama: 'madde: sahte mola, tahmini saat, mola saati, silinen mola maddesi, gece yarısı, özel kod (R2-06/13/15/16/36)',
    kos: maddeSaat
  },
  kirk: { aciklama: '40 maddelik not: hız ve kaydırma', kos: kirkMadde },
  iki: { aciklama: 'iki telefon: notun boşlukları aynı anda iki telefonda dolduruluyor (R3-15)', kos: ikiTelefon },
  ekran: { aciklama: 'ekran görüntüleri (390×844, 360×640)', kos: ekran }
};

async function main() {
  const secilen = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const adlar = secilen.length ? secilen : Object.keys(BOLUMLER);
  for (const a of adlar) if (!BOLUMLER[a]) throw new Error('bilinmeyen bölüm: ' + a + ' (' + Object.keys(BOLUMLER).join(' | ') + ')');
  // önceki başarısız koşunun hata görüntüleri yanıltmasın
  if (fs.existsSync(CIKTI)) for (const f of fs.readdirSync(CIKTI)) if (f.startsWith('HATA-')) fs.rmSync(path.join(CIKTI, f));
  const kurulum = kurulumUret({ noktalar: AKIS_NOKTALAR, iletisim: kopya(AKIS_BILGI) });
  const dunya = await dunyaKur({ kurulum, uygulama: { kok: arg('kok') || undefined } });
  const tarayici = await tarayiciAc({ headless: !process.argv.includes('--gor') });
  const o = {
    dunya,
    tarayici,
    telefonlar: [],
    kapanacak: [],
    atlanan: [],
    hatalar: [],
    async telefon(ad, sec = {}) {
      const t = await telefonAc(tarayici, dunya.sunucu, { url: dunya.url, ad, ...sec });
      o.telefonlar.push(t);
      return t;
    },
    /** Sabit saatli telefon: yerel depo tohumuyla açılır, Date bütün sayfada T0'da durur (zamanlayıcılar işler). */
    async sabitTelefon(ad, url, depo, sec = {}) {
      const t = await telefonAc(tarayici, dunya.sunucu, {
        url,
        ad,
        depo,
        ac: false,
        konum: [ORNEK_NOKTALAR[0][4], ORNEK_NOKTALAR[0][5]],
        ...sec
      });
      o.telefonlar.push(t);
      await t.page.clock.setFixedTime(T0);
      await t.git();
      return t;
    },
    /** Telefonu kapatır; sınanan sürümün sayfa hataları toplanır (v220 hataları yalnız bildirilir). */
    async kapat(t) {
      const h = t.hatalar();
      if (h.length) (t.ad.startsWith('v220') ? o.atlanan : o.hatalar).push(t.ad + ': ' + h.join(' | ').slice(0, 600));
      o.telefonlar = o.telefonlar.filter(x => x !== t);
      await t.kapat();
    }
  };
  let hata = null;
  try {
    for (const a of adlar) {
      yaz('▶ ' + a + ' – ' + BOLUMLER[a].aciklama);
      const bas = Date.now();
      await BOLUMLER[a].kos(o);
      yaz('  ' + a + ' tamam (' + Math.round((Date.now() - bas) / 1000) + ' sn)');
    }
    for (const t of [...o.telefonlar]) await o.kapat(t);
    dogrula(o.hatalar.length === 0, 'sayfa hataları:\n   ' + o.hatalar.join('\n   '));
    dogrula(dunya.sunucu.uyarilar.length === 0, 'sahte sunucu uyarıları: ' + dunya.sunucu.uyarilar.join(' | '));
    const engellenen = dunya.sunucu.istekBul(k => k.engellendi && !String(k.telefon).startsWith('v220'));
    dogrula(engellenen.length === 0, 'taklit edilmeyen dış istek: ' + engellenen.map(k => k.ad + k.yol.slice(0, 60)).join(' | '));
  } catch (e) {
    hata = e;
    for (const t of o.telefonlar) {
      try {
        await t.ekranGoruntusu(path.join(CIKTI, 'HATA-' + t.ad + '.png'));
      } catch (_) {}
    }
  } finally {
    for (const t of o.telefonlar) await t.kapat();
    await tarayici.close();
    for (const k of o.kapanacak) await k();
    await dunya.kapat();
  }
  if (o.atlanan.length) yaz('  not: ' + o.atlanan.join('\n        '));
  if (hata) {
    yaz('✗ BAŞARISIZ: ' + (hata.stack || hata));
    return 1;
  }
  yaz('✓ bilgi notu sınaması geçti');
  return 0;
}

main().then(
  kod => process.exit(kod),
  e => {
    console.error(e);
    process.exit(3);
  }
);
