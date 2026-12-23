#!/usr/bin/env node
// Hız doğrulama sınaması (kaynak/js/000 hizDogrula; tarayıcısız, ≈2 sn): duran telefonda uydurma hız çıkmaz, kalkan araçta gösterge geç açılmaz.
//   node sinama/hiz.mjs            → sınırlarla karşılaştırır; tutmayan varsa çıkış kodu 1
//   node sinama/hiz.mjs --ayrinti  → ölçülen sayıları basar (kural değişince eskisiyle yan yana okunur)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KAYNAK = fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'kaynak', 'js', '000-cekirdek-temel.js'),
    'utf8'
  ),
  AYRINTI = process.argv.includes('--ayrinti'),
  al = r => {
    const c = r.exec(KAYNAK);
    if (!c) throw new Error('kaynakta yok: ' + r);
    return c[0];
  },
  islev = ad => al(new RegExp('\\nfunction ' + ad + '\\([\\s\\S]*?\\n\\}\\n')),
  H = new Function(
    al(/\nconst hav = [\s\S]*?\n\};\n/) +
      al(/\nconst SAC_ADIM = \d+;/) +
      ['hizDurum', 'hizCapa', 'hizIlerleme', 'hizKalkis', 'hizDogrula'].map(islev).join('') +
      'return { hizDurum, hizDogrula };'
  )();

// Yinelenebilir rastgele sayılar: her koşuda aynı örnekler
let tohum = 1;
const rnd = () => ((tohum = (tohum * 16807) % 2147483647), tohum / 2147483647),
  gs = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()),
  ENLEM = 111195,
  BOYLAM = ENLEM * Math.cos((39 * Math.PI) / 180);
// x, y metredeki telefonun doğrulanmış hızı (m/sn)
const olc = (h, x, y, acc, v, sn) =>
  H.hizDogrula(h, {
    coords: { latitude: 39 + y / ENLEM, longitude: 34 + x / BOYLAM, accuracy: acc, speed: v, heading: null },
    timestamp: 1e12 + sn * 1000
  }).coords.speed;

let hata = 0,
  n = 0;
const bak = (ad, olan, enCok, birim) => {
  n++;
  if (AYRINTI) console.log((ad + ': ').padEnd(62) + olan.toFixed(1) + ' ' + birim + ' (en çok ' + enCok + ')');
  if (olan <= enCok) return;
  hata++;
  console.error('✗ ' + ad + ': ' + olan.toFixed(1) + ' ' + birim + ', en çok ' + enCok + ' olmalı');
};

/* ---------- duran telefon: saatte kaç saniye hız yazıyor ---------- */
// Her üretici, saniyede bir [x, y, doğruluk, bildirilen hız] verir
const kayan = (dog, x = 0, y = 0, vx = 0, vy = 0) => {
    vx = gs();
    return () => {
      // yavaşça gezinen konum; telefon da o kadar hız bildirir
      vx = vx * 0.97 + gs() * 0.25 - x * 0.0008;
      vy = vy * 0.97 + gs() * 0.25 - y * 0.0008;
      return [(x += vx), (y += vy), dog(), Math.hypot(vx, vy)];
    };
  },
  DURAN = [
    [
      'açık alan',
      () => {
        let x = 0,
          y = 0;
        return () => [(x = x * 0.95 + gs() * 0.8), (y = y * 0.95 + gs() * 0.8), 5, Math.abs(gs() * 0.15)];
      },
      0,
      0
    ],
    [
      'bina arası',
      () => {
        let x = 0,
          y = 0;
        return () => [(x = x * 0.98 + gs() * 2), (y = y * 0.98 + gs() * 2), 10 + rnd() * 10, Math.abs(gs() * 0.5)];
      },
      0,
      0
    ],
    ['kapalı alan, kayan konum', () => kayan(() => 15 + rnd() * 25), 3, 0],
    // telefon konumunu iyi sanıyor (±10 m) ama 30–40 m geziniyor: en zor durum
    ['kapalı alan, iyi sanılan konum', () => kayan(() => 10), 220, 20],
    [
      'Wi-Fi yerleri arasında sıçrama',
      () => {
        const P = [0, 1, 2].map(() => [gs() * 60, gs() * 60]);
        let i = 0,
          k = 0;
        return () => {
          if (--k < 0) {
            i = Math.floor(rnd() * 3);
            k = 30 + rnd() * 90;
          }
          return [P[i][0] + gs() * 3, P[i][1] + gs() * 3, 30 + rnd() * 35, null];
        };
      },
      0,
      0
    ],
    [
      'binadan çıkışta yerine kayan konum',
      () => {
        let x = 0,
          y = 0,
          k = 0,
          v = 0,
          a = 0,
          ara = 100;
        return () => {
          if (k-- > 0) return [(x += v * Math.cos(a)) + gs() * 0.5, (y += v * Math.sin(a)) + gs() * 0.5, 10 + rnd() * 8, v];
          if (--ara < 0) {
            // 30–80 m, 5–10 saniyede
            ara = 120 + rnd() * 180;
            k = Math.round(5 + rnd() * 5);
            v = (30 + rnd() * 50) / k;
            a = Math.hypot(x, y) > 60 ? Math.atan2(-y, -x) : rnd() * 6.28;
          }
          return [x + gs(), y + gs(), 8 + rnd() * 8, Math.abs(gs() * 0.2)];
        };
      },
      6,
      0
    ]
  ];
for (const [ad, uret, olagan, siki] of DURAN)
  for (const s of [0, 1]) {
    let yanlis = 0,
      top = 0;
    for (let k = 1; k <= 24; k++) {
      tohum = k * 104729;
      const f = uret(),
        h = H.hizDurum(s, null);
      for (let sn = 0; sn < 900; sn++, top++) if (olc(h, ...f(), sn) > 1) yanlis++;
    }
    bak('duran telefon, ' + ad + (s ? ', intikal yok' : ''), (yanlis / top) * 3600, s ? siki : olagan, 'sn/saat');
  }

/* ---------- uygulama açılırken: ilk konumlar kaba, sonra 5–12 saniyede gerçek yerine kayar; telefon kaymayı hız diye bildirir ---------- */
for (const s of [0, 1]) {
  let yanlis = 0;
  const N = 600;
  for (let k = 1; k <= N; k++) {
    tohum = k * 7919;
    const h = H.hizDurum(s, null),
      a = rnd() * 6.28,
      uzak = 20 + rnd() * 100,
      kaba = 1 + Math.floor(rnd() * 4),
      sure = 5 + rnd() * 7,
      net = rnd() < 0.5;
    let var_ = 0;
    for (let sn = 0; sn < 40; sn++) {
      const u = Math.max(0, Math.min(1, (sn - kaba) / sure)),
        q = uzak * (1 - u * u * (3 - 2 * u)),
        v = sn > kaba && u < 1 ? (uzak / sure) * 6 * u * (1 - u) : Math.abs(gs() * 0.2),
        acc = sn < kaba ? 40 + rnd() * 40 : net ? 6 + rnd() * 6 : 30 - 22 * u + rnd() * 4;
      if (olc(h, q * Math.cos(a) + gs() * 0.6, q * Math.sin(a) + gs() * 0.6, acc, sn < kaba ? null : v, sn) > 1) var_ = 1;
    }
    yanlis += var_;
  }
  bak('açılışta yerine kayan konum, uydurma hız' + (s ? ', intikal yok' : ''), (100 * yanlis) / N, s ? 0.5 : 7, '%');
}

/* ---------- kalkan araç: gösterge kaç metrede açılıyor (ortanca) ---------- */
// ivme m/sn², V son hız m/sn, ara: kaç saniyede bir konum, dur: kalkmadan önce kaç saniye duruyor
for (const [ad, o, olagan, siki] of [
  ['otomobil', { ivme: 2, V: 14 }, 32, 45],
  ['kamyon', { ivme: 0.7, V: 14 }, 36, 40],
  ['ağır konvoy, 20 km/sa', { ivme: 0.4, V: 5.5 }, 55, 50],
  ['otomobil, 2 saniyede bir konum', { ivme: 2, V: 14, ara: 2 }, 70, 100],
  ['otomobil, hız bildirmeyen telefon', { ivme: 2, V: 14, hizsiz: 1 }, 110, 170],
  ['yolda açılan uygulama, 90 km/sa', { ivme: 99, V: 25, dur: 0 }, 170, 270]
])
  for (const s of [0, 1])
    for (const dur of o.dur === 0 ? [0] : [3, 90]) {
      const M = [];
      for (let k = 1; k <= 40; k++) {
        tohum = k * 7919;
        const h = H.hizDurum(s, null),
          ara = o.ara || 1;
        let x = 0,
          v = 0,
          gx = 0,
          gy = 0;
        for (let sn = 0; sn < dur + 200; sn += ara) {
          if (sn >= dur) {
            const once = sn ? v : o.V;
            v = Math.min(o.V, v + o.ivme * ara);
            if (sn) x += ((once + v) / 2) * ara;
          }
          gx = gx * 0.93 + gs() * 0.7;
          gy = gy * 0.93 + gs() * 0.7;
          if (olc(h, x + gx, gy, 5 + rnd() * 4, o.hizsiz ? null : Math.max(0, v + gs() * 0.2), sn) > 1 && sn >= dur) {
            M.push(x);
            break;
          }
        }
      }
      M.sort((a, b) => a - b);
      bak(
        'kalkış, ' + ad + (dur ? ', ' + dur + ' sn durduktan sonra' : '') + (s ? ', intikal yok' : ''),
        M.length < 40 ? Infinity : M[20],
        s ? siki : olagan,
        'm'
      );
    }

console.log((hata ? hata + ' ölçüm sınırın dışında' : 'hız doğrulama tamam') + ' · ' + n + ' ölçüm');
process.exit(hata ? 1 : 0);
