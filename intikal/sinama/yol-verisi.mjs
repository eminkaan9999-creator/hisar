#!/usr/bin/env node
// Bulunulan yolun tipi ve adı haritanın kendi verisinden doğru okunuyor mu (uygulama: kaynak/js/025). Tarayıcı açmaz, <1 sn.
//   node sinama/yol-verisi.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { yolParcasi } from './dunya.mjs';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  KOD = fs.readFileSync(path.join(KOK, 'kaynak/js/025-harita-yol-verisi.js'), 'utf8');
let hata = 0,
  n = 0;
const esit = (ad, olan, beklenen) => {
  n++;
  if (JSON.stringify(olan) === JSON.stringify(beklenen)) return;
  hata++;
  console.error('✗ ' + ad + ': ' + JSON.stringify(olan) + ' ≠ ' + JSON.stringify(beklenen));
};
// uygulamanın işlevleri; parca(x, y): karenin verisi, null: sunucu yanıt vermiyor, undefined: karesi yok (404)
const kur = parca => {
  const istek = [];
  const f = async u => {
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
if (hata) process.exit(1);
console.log('yol verisi tamam · ' + n + ' denetim');
