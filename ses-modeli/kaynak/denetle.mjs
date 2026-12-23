#!/usr/bin/env node
// Yayındaki ses dosyaları uygulamanın beklediğiyle aynı mı: her dosya telefonun indireceği adresten alınır, boyu ve sha256'sı
// uygulamadaki listeyle, başka siteden okuma izni (CORS) denetlenir. SES_TABAN'a yeni işleme sha'sı yazıldıktan sonra, sürüm
// çıkmadan önce bir kez çalıştırılır (≈80 MB indirir).
//
//   node denetle.mjs <uygulama/kaynak/js>            adres 162-ses-depo.js'deki SES_TABAN'dan okunur
//   node denetle.mjs <uygulama/kaynak/js> <klasör>   ağ yerine yerel klasör (işlemeye koymadan önce)
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const [JS, YEREL] = process.argv.slice(2);
if (!JS) {
  console.error('kullanım: node denetle.mjs <uygulama/kaynak/js> [<ses-modeli klasörü>]');
  process.exit(2);
}
const oku = f => fs.readFileSync(path.join(JS, f), 'utf8'),
  TABAN = (/const SES_TABAN = '([^']+)'/.exec(oku('162-ses-depo.js')) || [])[1],
  PAKET = new Function('window', oku('161-ses-paket.js') + '\nreturn SES_PAKET;')({});
if (!YEREL && !/^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[0-9a-f]{40}\/ses-modeli\/$/.test(TABAN || '')) {
  console.error('SES_TABAN bir işlemenin 40 haneli sha adresi değil: ' + TABAN);
  process.exit(1);
}
let kotu = 0,
  top = 0;
for (const [ad, boy, oz] of PAKET.dosya) {
  let b = null,
    neden = '';
  try {
    if (YEREL) b = fs.readFileSync(path.join(YEREL, ad));
    else {
      const r = await fetch(TABAN + ad, { headers: { Origin: 'https://ornek.invalid' } });
      if (!r.ok) neden = 'sunucu ' + r.status;
      else if (r.headers.get('access-control-allow-origin') !== '*') neden = 'başka siteden okunamaz (CORS)';
      b = Buffer.from(await r.arrayBuffer());
    }
  } catch (e) {
    neden = e.message;
  }
  if (!neden && b.length !== boy) neden = 'boy ' + b.length + ' ≠ ' + boy;
  if (!neden && createHash('sha256').update(b).digest('hex') !== oz) neden = 'sha256 tutmuyor';
  if (neden) kotu++;
  top += b ? b.length : 0;
  if (neden) console.log('✗ ' + ad + ' · ' + neden);
}
console.log(
  (kotu ? kotu + ' dosya tutmadı' : '✓ ' + PAKET.dosya.length + ' dosya tamam') +
    ' · ' +
    (top / 1e6).toFixed(1) +
    ' MB · sürüm ' +
    PAKET.surum +
    ' · ' +
    (YEREL || TABAN)
);
process.exit(kotu ? 1 : 0);
