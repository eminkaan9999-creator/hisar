#!/usr/bin/env node
// Bulunulan yolun tipi ve adı haritanın kendi verisinden doğru okunuyor mu (uygulama: kaynak/js/025); konum doğru yola oturuyor mu (026).
// Tarayıcı açmaz, <1 sn.
//   node sinama/yol-verisi.mjs
// Haritanın kapsam listesi (024 TR_KAPSAM) harita-tr/liste.txt ile aynı mı, ülke sınırı (024 disYer) doğru mu, onlara da bakar.
//   node sinama/yol-verisi.mjs --kapsam     harita paketi yenilenince: listenin yeni yazısını basar (024'e yapıştırılır)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { yolParcasi } from './dunya.mjs';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  kaynak = f => fs.readFileSync(path.join(KOK, 'kaynak/js', f), 'utf8'),
  parca = (f, kalip) => kalip.exec(kaynak(f))[0],
  KOD =
    parca('001-cekirdek-guvenli-mod.js', /const SITE = [\s\S]*/) + // site açık mı (404 "yok" mu demek)
    kaynak('025-harita-yol-verisi.js') +
    parca('510-harita-yol-tarifi.js', /function yolNo\([\s\S]*?\n\}/); // yol numarası 510'da
let hata = 0,
  n = 0;
const esit = (ad, olan, beklenen) => {
  n++;
  if (JSON.stringify(olan) === JSON.stringify(beklenen)) return;
  hata++;
  console.error('✗ ' + ad + ': ' + JSON.stringify(olan) + ' ≠ ' + JSON.stringify(beklenen));
};
// uygulamanın işlevleri; parca(x, y): karenin verisi, null: sunucu yanıt vermiyor, undefined: karesi yok (404); site: site açık mı
const kur = (parca, site = true) => {
  const istek = [];
  const f = async u => {
    if (u.startsWith('version.json')) return { ok: site };
    const [, x, y] = /13\/(\d+)\/(\d+)\.pbf$/.exec(u),
      b = parca(+x, +y);
    istek.push(x + '/' + y);
    if (b === null) throw new TypeError('ağ yok');
    return { ok: !!b, status: b ? 200 : 404, arrayBuffer: async () => (b ? new Uint8Array(b).buffer : null) };
  };
  return { istek, ...new Function('fetch', 'TR_TABAN', KOD + '\nreturn { yolVerisiAl, yolBak };')(f, 'harita-tr/') };
};
const oku = async (Y, ll) => {
  await Y.yolVerisiAl(ll);
  return Y.yolBak(ll);
};

// doğudan batıya bir ana yol, 12 m kuzeyinde servis yolu, 200 m kuzeyinde cadde (batı yarısı yerleşim içinde)
const E = 39,
  B = 35.01,
  m = d => d / 111320,
  hat = kuzey => [
    [E + m(kuzey), B - 0.02],
    [E + m(kuzey), B + 0.02]
  ],
  Y = kur((x, y) =>
    yolParcasi(
      x,
      y,
      [
        { sinif: 'trunk', tek: 1, ad: 'Sahte Devlet Yolu', hat: hat(0) },
        { sinif: 'service', hat: hat(12) },
        { sinif: 'tertiary', ad: 'Okul Caddesi', hat: hat(200) },
        { sinif: 'trunk', hat: hat(-300) },
        { sinif: 'motorway', ad: 'Sahte Otoyol', hat: hat(-600) },
        { sinif: 'trunk', no: 'D 999;E 99', hat: hat(-450) },
        { sinif: 'rail', hat: hat(400) }
      ],
      [
        [
          [E + m(150), B - 0.02],
          [E + m(300), B - 0.02],
          [E + m(300), B],
          [E + m(150), B],
          [E + m(150), B - 0.02]
        ]
      ]
    )
  );
esit('okunmamış kare', Y.yolBak([E, B]), null);
esit('bölünmüş ana yol', await oku(Y, [E, B]), { i: 2, tip: 'trunk', ad: 'Sahte Devlet Yolu' });
esit('servis yolunun üstü, ana yol 12 m ötede: ana yol', (await oku(Y, [E + m(12), B])).i, 2);
esit('servis yolunun yanı, ana yol 45 m ötede: servis yolu', (await oku(Y, [E + m(45), B])).i, 0);
esit('cadde, yerleşim alanında', (await oku(Y, [E + m(203), B - 0.005])).i, 0);
esit('cadde, yerleşim dışında', await oku(Y, [E + m(203), B + 0.005]), { i: 1, tip: 'tertiary', ad: 'Okul Caddesi' });
esit('iki yönlü ana yol bölünmüş sayılmaz', (await oku(Y, [E - m(300), B])).i, 1);
esit('otoyol', (await oku(Y, [E - m(590), B])).i, 3);
esit('adı olmayan yol: numarası, tek yazılışla', (await oku(Y, [E - m(445), B])).ad, 'D999');
esit('yakında araç yolu yok (demir yolu sayılmaz)', await oku(Y, [E + m(400), B]), { i: -1, tip: '', ad: '' });
esit('aynı kare bir kez okunur', Y.istek.length, 1);
const Y2 = kur(() => null);
esit('okunamayan kare', await oku(Y2, [E, B]), null);
await Y2.yolVerisiAl([E, B]);
esit('okunamayan kare hemen yeniden istenmez', Y2.istek.length, 1);
esit(
  'deniz ya da ülke dışı (404)',
  await oku(
    kur(() => undefined),
    [E, B]
  ),
  { i: -1, tip: '', ad: '' }
);
esit(
  'site kapalıyken gelen 404 "burada yol yok" sayılmaz',
  await oku(
    kur(() => undefined, false),
    [E, B]
  ),
  null
);
esit(
  'bozuk parça uygulamayı durdurmaz',
  (await oku(
    kur(() => Buffer.from([0x1a, 0x05, 0x0a, 0x0e, 0x74])),
    [E, B]
  )) !== undefined,
  true
);
// gerçek parça (paket klasördeyse): herkesin bildiği bir otoyol köprüsü
const P = path.join(KOK, 'harita-tr/13');
if (fs.existsSync(P)) {
  const Z = kur((x, y) => {
    const d = path.join(P, String(x), y + '.pbf');
    return fs.existsSync(d) ? fs.readFileSync(d) : undefined;
  });
  esit('gerçek parça: Boğaziçi Köprüsü', (await oku(Z, [41.0455, 29.0345])).tip, 'motorway');
  esit('gerçek parça: Atatürk Bulvarı', (await oku(Z, [39.9208, 32.8541])).ad, 'Atatürk Bulvarı');
}
// ── konumu yola oturtma (026) ──
const oturtKur = yollar => {
  const F = async u => {
    const [, x, y] = /13\/(\d+)\/(\d+)\.pbf$/.exec(u);
    return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array(yolParcasi(+x, +y, yollar)).buffer };
  };
  return new Function(
    'fetch',
    'TR_TABAN',
    parca('000-cekirdek-temel.js', /const hav = [\s\S]*?\n\};/) +
      parca('040-harita-navigasyon.js', /const aciFark = .*\n/) +
      parca('480-konvoy-arac-katilma.js', /function aracYon\([\s\S]*?\n\}/) +
      KOD +
      kaynak('026-harita-yola-otur.js') +
      '\nreturn { yolVerisiAl, yolaOtur, yolOnu, yolOnuBul, cizgiSade, YO, hav };'
  )(F, 'harita-tr/');
};
/* Sürüş: L noktalarından (metre: [doğu, kuzey]) saniyede bir konum; dönen: her konumun oturduğu yerin [doğu, kuzey] metresi (oturmadıysa null) */
const E0 = 39.05,
  B0 = 35.02,
  MB = 111320 * Math.cos((E0 * Math.PI) / 180),
  yer = ([d, k]) => [E0 + k / 111320, B0 + d / MB],
  metre = ll => ll && [Math.round((ll[1] - B0) * MB), Math.round((ll[0] - E0) * 111320)];
const surusOtur = async (Y, L, sp, ek = {}) => {
  const S = [];
  let t = 1e12;
  for (const p of L) {
    const ll = yer(p);
    for (const a of [-1, 0, 1]) await Y.yolVerisiAl(yer([p[0] + a * 900, p[1]]));
    const o = Y.yolaOtur(ll, { sp, acc: 8, t: (t += 1000), ...ek });
    S.push(metre(o && o.ll));
  }
  return S;
};
const sira = (n, f) => Array.from({ length: n }, (_, i) => f(i));
{
  // bölünmüş yol (yakalar 24 m arayla: kuzeydeki batıya, güneydeki doğuya), üstünden geçen yol, sağa ayrılan kavşak kolu, yanda servis yolu
  const yollar = [
    { sinif: 'trunk', tek: 1, hat: [yer([2500, 24]), yer([-2500, 24])] },
    { sinif: 'trunk', tek: 1, hat: [yer([-2500, 0]), yer([400, 0]), yer([2500, 0])] },
    { sinif: 'secondary', hat: [yer([150, -800]), yer([150, 800])] },
    { sinif: 'trunk', tek: 1, kol: 1, hat: [yer([400, 0]), yer([500, -15]), yer([600, -60]), yer([650, -200])] },
    { sinif: 'service', hat: [yer([-2500, -14]), yer([300, -14])] }
  ];
  let Y = oturtKur(yollar),
    S = await surusOtur(
      Y,
      sira(40, i => [-600 + i * 22, 10 + (i % 2 ? 5 : -5)]),
      22
    );
  esit(
    'bölünmüş yolda doğuya: kendi yakası (GPS iki yakanın ortasında)',
    S.slice(2).every(p => p && Math.abs(p[1]) <= 1),
    true
  );
  Y = oturtKur(yollar);
  S = await surusOtur(
    Y,
    sira(40, i => [600 - i * 22, 12 + (i % 2 ? 5 : -5)]),
    22
  );
  esit(
    'batıya: öbür yaka',
    S.slice(2).every(p => p && Math.abs(p[1] - 24) <= 1),
    true
  );
  Y = oturtKur(yollar);
  S = await surusOtur(
    Y,
    sira(12, i => [-400 + i * 22, -11]),
    22
  );
  esit(
    'hızlı giderken yandaki servis yolu değil ana yol',
    S.slice(2).every(p => p && Math.abs(p[1]) <= 1),
    true
  );
  Y = oturtKur(yollar);
  S = await surusOtur(
    Y,
    sira(10, i => [60 + i * 22, 9]),
    22
  );
  esit(
    'üstünden geçen yola sıçramaz',
    S.slice(2).every(p => p && Math.abs(p[1]) <= 1),
    true
  );
  // kavşak kolu: kol yoldan ayrıldıkça araç kola geçer
  const kol = [[380, 0], [420, -3], [460, -9], [500, -15], [540, -33], [575, -49], [600, -60], [620, -116], [635, -158], [646, -190]]; // prettier-ignore
  Y = oturtKur(yollar);
  S = await surusOtur(Y, sira(8, i => [200 + i * 22, 2]).concat(kol), 14);
  esit('kavşak kolunu tanır', S.slice(-3), [[620, -116], [635, -158], [646, -190]]); // prettier-ignore
  // yakında yol yok; yürüyen; duran
  Y = oturtKur(yollar);
  S = await surusOtur(
    Y,
    sira(5, i => [-300 + i * 20, 120]),
    20
  );
  esit(
    'yakında yol yok: konum olduğu gibi',
    S.every(p => p === null),
    true
  );
  Y = oturtKur(yollar);
  S = await surusOtur(
    Y,
    sira(6, i => [-300 + i, 8]),
    1.2
  );
  esit(
    'yürüyen kişi yola çekilmez',
    S.every(p => p === null),
    true
  );
  Y = oturtKur(yollar);
  await surusOtur(
    Y,
    sira(6, i => [-300 + i * 22, 6]),
    22
  );
  const son = metre(Y.YO.o.ll);
  esit('duran araç GPS oynadıkça yer değiştirmez', await surusOtur(Y, [[-185, 9], [-196, -8], [-190, 12]], 0), [son, son, son]); // prettier-ignore
  // yolun önü: karenin kenarını geçer, köşeleri izler
  Y = oturtKur(yollar);
  await surusOtur(
    Y,
    sira(6, i => [-1500 + i * 22, 3]),
    22
  );
  for (let d = -1500; d < 1500; d += 500) await Y.yolVerisiAl(yer([d, 0]));
  const on = Y.yolOnu(Y.YO.o, 2500);
  esit('yolun önü 2,5 km izlenir (birden çok kare)', on.C.at(-1) >= 2490 && on.P.every(p => Math.abs(metre(p)[1]) <= 1), true);
  const r = Y.yolOnuBul(on, yer([-390, 9]));
  esit('önümüzdeki bir yerin kalan yolu', Math.abs(r.d - 1000) < 5 && Math.round(r.off) === 9, true);
  // çizgi seyreltme: düz yolda uçlar kalır, viraj ve duruş kalır
  const cz = sira(50, i => [...yer([i * 100, i < 25 ? 0 : (i - 24) * 100]), i * 5000]);
  esit('çizgi seyreltme', Y.cizgiSade(cz, 4).length, 3);
}
// ── haritanın kapsamı (024) ──
{
  const HARF = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_',
    iki = n => HARF[n >> 6] + HARF[n & 63],
    liste = fs
      .readFileSync(path.join(KOK, 'harita-tr/liste.txt'), 'utf8')
      .split('\n')
      .filter(k => k.startsWith('13/')),
    sat = Array.from({ length: 218 }, () => []);
  for (const k of liste) {
    const [, x, y] = k.trim().split('/').map(Number);
    sat[y - 3007].push(x - 4676);
  }
  const yazi = sat
    .map(X => {
      let r = '';
      X.sort((a, b) => a - b).forEach((x, i) => {
        if (X[i - 1] !== x - 1) r += iki(x);
        if (X[i + 1] !== x + 1) r += iki(x);
      });
      return r;
    })
    .join('.');
  if (process.argv.includes('--kapsam')) {
    console.log(yazi);
    process.exit(0);
  }
  const kod = fs.readFileSync(path.join(KOK, 'kaynak/js/024-harita-kapsam.js'), 'utf8'),
    { TR_KAPSAM, trVar, disYer } = new Function(kod + '\nreturn { TR_KAPSAM, trVar, disYer };')();
  esit('haritanın kapsam listesi paketle aynı (değilse: --kapsam)', TR_KAPSAM === yazi, true);
  const [x, y] = liste[0].split('/').slice(1).map(Number);
  esit('paketteki parça istenir', [trVar(13, x, y), trVar(14, 2 * x + 1, 2 * y), trVar(6, 37, 24)], [true, true, true]);
  esit('pakette olmayan parça istenmez', [trVar(13, 4600, 3100), trVar(14, 9200, 6200)], [false, false]);
  const dis = [[35.19, 33.36], [36.2, 37.16], [36.34, 43.13], [40.18, 44.51], [42.69, 23.32], [52.5, 13.4]],
    ic = [[39.93, 32.86], [41.01, 28.98], [37.25, 42.47], [36.72, 37.12], [41.68, 26.56], [41.4, 41.43], [36.08, 35.97], [38.4, 25.6]]; // prettier-ignore
  esit('sınırın dışı (KKTC, Suriye, Irak, Ermenistan, uzak ülkeler)', dis.map(l => disYer(l)), dis.map(() => true)); // prettier-ignore
  esit('sınırın içi, sınır illeri ve deniz', ic.map(l => disYer(l)), ic.map(() => false)); // prettier-ignore
}
if (hata) process.exit(1);
console.log('yol verisi tamam · ' + n + ' denetim');
