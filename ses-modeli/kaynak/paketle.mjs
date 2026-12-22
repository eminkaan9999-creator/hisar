#!/usr/bin/env node
// ses-modeli/ klasörünü üretir: motor.mjs + sıkıştırılmış parçalar + liste.json; uygulamanın dosya listesini de yazar.
//
//   python -I onnx-ayir.py <model> <ara>                      (bir kez; pip install onnx)
//   node paketle.mjs <model> <ara> <ort> <çıkış> <uygulama/kaynak/js/161-ses-paket.js>            → motor ve model
//   node hazir-uret.mjs <çıkış> <ort> <uygulama/kaynak/js> <hazır>                                → hazır sözler (paketteki modelle)
//   node paketle.mjs <model> <ara> <ort> <çıkış> <uygulama/kaynak/js/161-ses-paket.js> <hazır>    → son paket
//
// <model>: özgün dosyalar (manifest.json ile sha256 denetlenir) · <ara>: onnx-ayir.py çıktısı
// <ort>: npm onnxruntime-web@1.23.2 paketinin dist/ klasörü · esbuild: uygulamanın node_modules'ünden ya da NODE_PATH'ten
// Parçalar: büyük dosya 6 MB'lık dilimlere ayrılır, her dilim ayrı gzip'tir (≈3,5 MB iner). Yarıda kalan indirme kaldığı parçadan
// sürer, her parça kendi sha256'sıyla denetlenir. Uzantı .bin: sunucu içeriği kendisi açmaya kalkmasın.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const [MODEL, ARA, ORT, CIKIS, UYGULAMA, HAZIR] = process.argv.slice(2).map(x => path.resolve(x));
if (!CIKIS) {
  console.error('kullanım: node paketle.mjs <model> <ara> <ort> <çıkış> [<161-ses-paket.js> [<hazır sözler>]]');
  process.exit(2);
}
const DILIM = 6 * 1024 * 1024;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const oku = (...p) => fs.readFileSync(path.join(...p));

// ---- özgün dosyalar manifestle aynı mı ----
const man = JSON.parse(oku(MODEL, 'manifest.json'));
for (const [ad, x] of Object.entries(man.files)) {
  const b = oku(MODEL, ad);
  if (b.length !== x.size || sha(b) !== x.sha256) throw new Error('manifestle uyuşmuyor: ' + ad);
}
console.log('özgün model dosyaları: ' + Object.keys(man.files).length + ' dosya, sha256 tamam');

// ---- sözcük bölücünün parçaları (SentencePiece ModelProto: alan 1 = parça iletisi, onun 1. alanı metin) ----
function parcalar(b) {
  const L = [];
  let i = 0;
  const sayi = () => {
    let v = 0,
      k = 0,
      x;
    do {
      x = b[i++];
      v += (x & 127) * 2 ** k;
      k += 7;
    } while (x & 128);
    return v;
  };
  while (i < b.length) {
    const e = sayi(),
      tur = e & 7;
    if (tur === 2) {
      const n = sayi(),
        son = i + n;
      if (e >> 3 === 1) {
        let metin = '';
        while (i < son) {
          const a = sayi();
          if ((a & 7) === 2) {
            const u = sayi();
            if (a >> 3 === 1) metin = b.subarray(i, i + u).toString('utf8');
            i += u;
          } else if ((a & 7) === 5) i += 4;
          else sayi();
        }
        L.push(metin);
      }
      i = son;
    } else if (tur === 5) i += 4;
    else if (tur === 1) i += 8;
    else sayi();
  }
  return L;
}
const durum = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, { tip: x.type, boy: x.shape }]));
const model = {
  isi: man.temperature,
  sesler: Object.fromEntries(Object.entries(man.voices).map(([k, x]) => [k, { boy: x.shape }])),
  durum: {
    ana: durum(man.states.flow_lm_main_int8),
    coz: durum(man.states.mimi_decoder_int8)
  },
  parcalar: parcalar(oku(MODEL, 'tokenizer.model'))
};
if (model.parcalar.length !== 4000) throw new Error('parça sayısı beklenmedik: ' + model.parcalar.length);

// ---- motor: tek dosyalık modül ----
const gerek = createRequire(UYGULAMA ? path.join(path.dirname(UYGULAMA), 'x.js') : import.meta.url);
const esbuild = gerek('esbuild');
/* Betik Blob'dan açılır: çalışma zamanı kendi adresinden (blob:…) göreli adres kuramaz, kurarsa düşer. Adres sabit bir yer tutucuyla
   değiştirilir ve "gömülü modülü kullan" kararı kesinleştirilir; o adrese hiçbir istek gitmez (WASM ikilisi bellekten verilir). */
const ortYama = {
  name: 'ort-yama',
  setup(b) {
    b.onLoad({ filter: /ort\.wasm\.bundle\.min\.mjs$/ }, x => {
      const k = fs.readFileSync(x.path, 'utf8'),
        E = 'if(te)a=Yt(te);else';
      if (k.split(E).length !== 2) throw new Error('onnxruntime-web sürümü değişmiş: gömülü modül kararı bulunamadı (1.23.2 bekleniyor)');
      return { contents: k.replace(E, 'if(te)a=!0;else'), loader: 'js' };
    });
  }
};
const d = await esbuild.build({
  entryPoints: [path.join(BURASI, 'motor.mjs')],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2021',
  minify: true,
  charset: 'utf8',
  legalComments: 'inline',
  alias: { ort: path.join(ORT, 'ort.wasm.bundle.min.mjs') },
  plugins: [ortYama],
  define: {
    'import.meta.url': JSON.stringify('https://hisar.yerel/motor.mjs')
  },
  logLevel: 'warning'
});
const motor = Buffer.from(d.outputFiles[0].contents);

// ---- parçalar ----
fs.mkdirSync(path.join(CIKIS, 'parca'), { recursive: true });
for (const f of fs.readdirSync(path.join(CIKIS, 'parca'))) fs.unlinkSync(path.join(CIKIS, 'parca', f));
const dosya = [],
  ic = {},
  ozgun = {};
const koy = (ad, b) => {
  fs.writeFileSync(path.join(CIKIS, ad), b);
  dosya.push([ad, b.length, sha(b)]);
  return dosya.length - 1;
};
koy('motor.mjs', motor);
const ekle = (ad, b) => {
  ic[ad] = [b.length, []];
  ozgun[ad] = { boy: b.length, sha256: sha(b) };
  const n = Math.ceil(b.length / DILIM);
  for (let i = 0; i < n; i++) {
    const p = zlib.gzipSync(b.subarray(i * DILIM, (i + 1) * DILIM), {
      level: 9,
      memLevel: 9
    });
    ic[ad][1].push(koy('parca/' + ad.replace('.', '-') + (n > 1 ? '-' + String(i).padStart(2, '0') : '') + '.bin', p));
  }
};
ekle('model.json', Buffer.from(JSON.stringify(model)));
for (const s of Object.keys(man.voices)) ekle(s + '.f32', oku(MODEL, man.voices[s].file));
ekle('ort.wasm', oku(ORT, 'ort-wasm-simd-threaded.wasm'));
ekle('tablo.f16', oku(MODEL, 'text-embeddings.f16'));
for (const k of ['coz', 'akis', 'ana']) {
  ekle(k + '.onnx', oku(ARA, k + '.onnx'));
  ekle(k + '.agirlik', oku(ARA, k + '.agirlik'));
}
// hazır sözler (hazir-uret.mjs)
const hazir = {};
if (HAZIR)
  for (const tur of ['erkek', 'kadin'])
    hazir[tur] = koy('parca/hazir-' + tur + '.bin', zlib.gzipSync(oku(HAZIR, 'hazir-' + tur + '.bin'), { level: 9, memLevel: 9 }));
const boy = dosya.reduce((a, x) => a + x[1], 0),
  surum = sha(JSON.stringify([dosya, ic])).slice(0, 8);
const paket = { surum, boy, dosya, hazir, ic };
fs.writeFileSync(
  path.join(CIKIS, 'liste.json'),
  JSON.stringify(
    {
      aciklama: 'HİSAR İntikal ses modeli paketi; açıklama LISANS.txt',
      kaynakSurum: man.revision,
      ...paket,
      acik: ozgun
    },
    null,
    1
  ) + '\n'
);
if (UYGULAMA) {
  const L = dosya.map(x => "    ['" + x[0] + "', " + x[1] + ", '" + x[2] + "']").join(',\n'),
    I = Object.entries(ic)
      .map(([k, x]) => "    '" + k + "': [" + x[0] + ', [' + x[1].join(', ') + ']]')
      .join(',\n');
  fs.writeFileSync(
    UYGULAMA,
    `// ===== Uygulamanın sesi · inecek dosyalar (ÜRETİLİR: ses-modeli/kaynak/paketle.mjs; elle düzenlemeyin) =====
// Ses modeli: Pocket TTS Türkçe (WiteTech / Kyutai, CC-BY-4.0). dosya: [adres (SES_TABAN'a göre), boy, sha256]; ic: açılmış dosya → [boy, parçaları];
// hazir: sık geçen sözlerin ses dosyaları (dosya'daki sırası).
// Sınama kendi küçük paketini window.__sesPaket ile verir.
const SES_PAKET = window.__sesPaket || {
  surum: '${surum}',
  boy: ${boy},
  dosya: [
${L}
  ],
  hazir: { ${Object.entries(hazir)
    .map(([k, x]) => k + ': ' + x)
    .join(', ')} },
  ic: {
${I}
  }
};
`
  );
}
console.log(
  'paket ' +
    surum +
    ' · ' +
    dosya.length +
    ' dosya · inecek ' +
    (boy / 1e6).toFixed(1) +
    ' MB · en büyük ' +
    (Math.max(...dosya.map(x => x[1])) / 1e6).toFixed(1) +
    ' MB · motor.mjs ' +
    (motor.length / 1024).toFixed(0) +
    ' KB'
);
