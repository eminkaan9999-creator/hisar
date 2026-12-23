#!/usr/bin/env node
// Pakete sonradan hazır söz ekler. Model, motor ve önceki hazır sözler olduğu gibi kalır: telefonlar yalnız yeni dosyayı indirir.
//
//   node hazir-ek.mjs <ses-modeli klasörü> <ort dist> <uygulama/kaynak/js>
//
// hazir-sozler.mjs'deki sözlerden paketin hazır dosyalarında bulunmayanlar üretilir (tohumlar hazir-secim.json'dan), her ses için
// parca/hazir-<ses>-<no>.bin yazılır, liste.json'a ve uygulamanın 161-ses-paket.js'ine eklenir. Paketin sürümü bilerek değişmez:
// telefondaki sözlerin anahtarı ona bağlıdır (js/162 sozAnahtar); değişirse her telefon hazır sözlerin hepsini yeniden indirir.
// Model, motor ya da ses ayarı değiştiyse bu değil, paketle.mjs kullanılır.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { birimler, dugumUretec, secimOku, sozDosyasi, uygulamaKurallari } from './hazir-uret.mjs';
import { listeYaz } from './liste-yaz.mjs';

const [PAKET, ORT, JS] = process.argv.slice(2).map(x => path.resolve(x));
if (!JS) {
  console.error('kullanım: node hazir-ek.mjs <ses-modeli> <ort dist> <uygulama/kaynak/js>');
  process.exit(2);
}
const L = JSON.parse(fs.readFileSync(path.join(PAKET, 'liste.json'), 'utf8')),
  kural = uygulamaKurallari(JS),
  B = birimler(kural),
  U = await dugumUretec(PAKET, ORT);
for (const [tur, A] of Object.entries(kural.SES_AYAR)) {
  const eski = [].concat(L.hazir[tur]),
    var_ = new Set(
      eski.flatMap(i => {
        const b = zlib.gunzipSync(fs.readFileSync(path.join(PAKET, L.dosya[i][0])));
        return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))).map(x => x[0]);
      })
    ),
    yeni = B.filter(m => !var_.has(m));
  if (!yeni.length) {
    console.log(tur + ': eklenecek söz yok');
    continue;
  }
  const { b, sn } = await sozDosyasi(U, yeni, A, secimOku(), kural.sesBasi),
    z = zlib.gzipSync(b, { level: 9, memLevel: 9 }),
    ad = 'parca/hazir-' + tur + '-' + (eski.length + 1) + '.bin';
  fs.writeFileSync(path.join(PAKET, ad), z);
  L.dosya.push([ad, z.length, crypto.createHash('sha256').update(z).digest('hex')]);
  L.hazir[tur] = [...eski, L.dosya.length - 1];
  L.boy += z.length;
  console.log(tur + ': ' + yeni.length + ' yeni söz · ' + sn.toFixed(0) + ' sn · inecek ' + (z.length / 1e6).toFixed(1) + ' MB');
}
listeYaz(PAKET, path.join(JS, '161-ses-paket.js'), L);
console.log('paket ' + L.surum + ' · ' + L.dosya.length + ' dosya · ' + (L.boy / 1e6).toFixed(1) + ' MB');
