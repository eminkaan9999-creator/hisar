#!/usr/bin/env node
// Hazır sözleri üretir: hazir-sozler.mjs'deki cümleler, telefondaki motorun aynısıyla (aynı model, aynı üreteç) seslendirilir.
//
//   node hazir-uret.mjs <ses-modeli klasörü (paketle.mjs çıktısı)> <ort dist> <uygulama/kaynak/js> <çıkış klasörü>
//
// Çıktı: hazir-erkek.bin, hazir-kadin.bin (biçim: js/162 sesHazirAc) → paketle.mjs'e son değişken olarak verilir.
// Metinler uygulamanın kendi söyleniş ve bölme kurallarından geçer (js/158 konusmaMetni, js/160 sozBol): birim metni uygulamanın
// arayacağı metinle birebir aynı olmalıdır. hazir-secim.json: cümle başına tohum; konuşma tanımayla dinletilip en anlaşılırı seçildi.
// Listede olmayan cümle sesin varsayılan tohumuyla üretilir. Değer [tohum, "yazı"] ise motora o yazı verilir (ör. "ardından, göbekte üçüncü
// çıkıştan çıkın": küçük bir es sözü anlaşılır kılar); paketteki anahtar yine cümlenin kendisidir.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SOZLER } from './hazir-sozler.mjs';
import { suzgec, uretecKur } from './uretec.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));

// Uygulamanın söz birimleri ve ses ayarları (kaynaktan okunur, burada yinelenmez)
export function uygulamaKurallari(jsKlasoru) {
  const oku = f => fs.readFileSync(path.join(jsKlasoru, f), 'utf8'),
    bol = /\nfunction sozBol\([\s\S]*?\n\}\n/.exec(oku('160-ses-uyari.js')),
    ayar = /\nconst SES_AYAR = [\s\S]*?\n\};\n/.exec(oku('163-ses-motor.js')),
    bas = /\nfunction sesBasi\([\s\S]*?\n\}\n/.exec(oku('164-ses-calici.js'));
  if (!bol || !ayar || !bas) throw new Error('uygulamada sozBol, SES_AYAR ya da sesBasi bulunamadı');
  return new Function(oku('158-ses-soylenis.js') + bol[0] + ayar[0] + bas[0] + '\nreturn { konusmaMetni, sozBol, SES_AYAR, sesBasi };')();
}
export const birimler = ({ konusmaMetni, sozBol }) => [...new Set(SOZLER.flatMap(s => sozBol(konusmaMetni(s)).map(b => b.m)))];

// Paketteki dosyaları okuyan üreteç (Node'da, tarayıcıdaki WASM'ın aynısı)
export async function dugumUretec(paket, ortDist) {
  const L = JSON.parse(fs.readFileSync(path.join(paket, 'liste.json'), 'utf8')),
    oku = async ad => {
      const [boy, parcalar] = L.ic[ad],
        b = Buffer.concat(parcalar.map(i => zlib.gunzipSync(fs.readFileSync(path.join(paket, L.dosya[i][0])))));
      if (b.length !== boy) throw new Error('bozuk: ' + ad);
      return new Uint8Array(b);
    },
    ort = await import(pathToFileURL(path.join(ortDist, 'ort.wasm.min.mjs')).href);
  ort.env.logLevel = 'error';
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = (await oku('ort.wasm')).slice().buffer;
  return uretecKur({ ort, oku });
}
// Bir birimin tamamı (süzgeçten geçmiş, 24 kHz)
export async function birimUret(U, metin, A, tohum) {
  const P = [],
    suz = suzgec(A.ayar.suz),
    tam = await U.uret(metin, A.ses, { ...A.ayar, tohum: tohum || A.ayar.tohum }, x => P.push(suz(x)));
  const y = new Float32Array(P.reduce((a, x) => a + x.length, 0));
  let n = 0;
  for (const x of P) {
    y.set(x, n);
    n += x.length;
  }
  return { y, tam };
}
const muKodla = f =>
  Uint8Array.from(f, v => (v < 0 ? 0x80 : 0) | Math.round((127 * Math.log1p(255 * Math.min(1, Math.abs(v)))) / Math.log(256)));
// Baştaki ve sondaki sessizlik atılır (uygulama da aynı yerden kısaltır: js/164 sesBasi, sesHatti)
export function kirp(y, sesBasi) {
  let n = y.length;
  while (n && Math.abs(y[n - 1]) < 0.006) n--;
  return y.slice(Math.max(0, sesBasi(y)), Math.min(y.length, n + 1200));
}

// Bir sesin sözlerini üretir → hazır söz dosyası (sıkıştırılmamış): [başlık boyu, 4 bayt][başlık: [[metin, örnek sayısı], …]][µ-yasası ses]
export async function sozDosyasi(U, sozler, A, secim, sesBasi) {
  const P = [];
  for (const m of sozler) {
    const [tohum, yazi] = [].concat((secim[A.ses] || {})[m] || 0);
    P.push([m, muKodla(kirp((await birimUret(U, yazi || m, A, tohum)).y, sesBasi))]);
  }
  const bas = Buffer.from(JSON.stringify(P.map(([m, v]) => [m, v.length]))),
    boy = Buffer.alloc(4);
  boy.writeUInt32LE(bas.length);
  return { b: Buffer.concat([boy, bas, ...P.map(x => x[1])]), sn: P.reduce((a, x) => a + x[1].length, 0) / 24000 };
}
// Cümle başına üretim tohumu (hazir-secim.json)
export const secimOku = () => {
  const f = path.join(BURASI, 'hazir-secim.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [PAKET, ORT, JS, CIKIS] = process.argv.slice(2).map(x => path.resolve(x));
  if (!CIKIS) {
    console.error('kullanım: node hazir-uret.mjs <ses-modeli> <ort dist> <kaynak/js> <çıkış>');
    process.exit(2);
  }
  const kural = uygulamaKurallari(JS),
    B = birimler(kural),
    U = await dugumUretec(PAKET, ORT);
  fs.mkdirSync(CIKIS, { recursive: true });
  for (const [tur, A] of Object.entries(kural.SES_AYAR)) {
    const { b, sn } = await sozDosyasi(U, B, A, secimOku(), kural.sesBasi);
    fs.writeFileSync(path.join(CIKIS, 'hazir-' + tur + '.bin'), b);
    console.log(tur + ': ' + B.length + ' söz · ' + sn.toFixed(0) + ' sn · ' + (b.length / 1e6).toFixed(1) + ' MB');
  }
}
