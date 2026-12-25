#!/usr/bin/env node
// HİSAR İntikal derleyicisi: kaynak/ klasöründeki parçalardan tek dosyalık index.html üretir.
//
//   node derle.mjs             → index.html, version.json ve sw.js sürüm satırını yazar
//   node derle.mjs --denetle   → yazmaz; diskteki index.html kaynakla aynı mı diye bakar (farklıysa çıkış kodu 1)
//   node derle.mjs --sinama    → sınama kancalı kopyayı _sinama.html olarak yazar (yayınlanmaz)
//   node derle.mjs --ham       → küçültmeden derler (hata ayıklamak için; yayınlamayın)
//
// Şablon: kaynak/sablon.html. İçindeki yönergeler:
//   /*@ekle-ham yol*/        dosyayı olduğu gibi koyar (hazır küçültülmüş kütüphaneler)
//   /*@ekle-css css/*.css*/  CSS dosyalarını ad sırasıyla birleştirir, boşlukları atar
//   <!--@ekle-html html/*.html-->  gövde parçalarını ad sırasıyla birleştirir
//   /*@ekle-js js/*.js*/     betik parçalarını ad sırasıyla birleştirir, boşluk ve yorumları atar (adlar ve sözdizimi değişmez)
// Sürüm tek yerden gelir: kaynak/surum.json → betikteki __SURUM__, version.json ve sw.js'in son satırı.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = path.dirname(fileURLToPath(import.meta.url));
const K = path.join(KOK, 'kaynak');
const secenek = new Set(process.argv.slice(2));
const DENETLE = secenek.has('--denetle'), SINAMA = secenek.has('--sinama'), HAM = secenek.has('--ham');
const oku = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const dur = m => { console.error('DERLEME HATASI: ' + m); process.exit(1); };

let esbuild, acorn, terser;
try { esbuild = await import('esbuild'); acorn = await import('acorn'); terser = await import('terser'); }
catch (e) { dur('derleme araçları kurulu değil. Bu klasörde bir kez "npm install" çalıştırın. (' + e.message.split('\n')[0] + ')'); }

const surum = JSON.parse(oku(K, 'surum.json'));
if (!Number.isInteger(surum.v) || typeof surum.not !== 'string') dur('kaynak/surum.json biçimi: {"v": sayı, "not": "metin"}');

// ad sırasıyla dosya listesi ("css/*.css" gibi tek yıldızlı kalıp)
function dosyalar(kalip) {
  const klasor = path.join(K, path.dirname(kalip)), uz = path.extname(kalip);
  if (!fs.existsSync(klasor)) dur('klasör yok: kaynak/' + path.dirname(kalip));
  const liste = fs.readdirSync(klasor).filter(f => f.endsWith(uz) && !f.startsWith('_')).sort();
  if (!liste.length) dur('dosya yok: kaynak/' + kalip);
  return liste.map(f => path.join(klasor, f));
}
const kisa = f => path.relative(KOK, f);

async function cssDerle(kalip) {
  const parcalar = dosyalar(kalip).map(f => ({ f, t: fs.readFileSync(f, 'utf8') }));
  if (HAM) return parcalar.map(p => '/* ' + kisa(p.f) + ' */\n' + p.t.trimEnd()).join('\n');
  const cikti = [];
  for (const p of parcalar) {
    let r; try { r = await esbuild.transform(p.t, { loader: 'css', minifyWhitespace: true, charset: 'utf8', legalComments: 'none', logLevel: 'silent' }); }
    catch (e) { dur(kisa(p.f) + ': ' + (e.errors?.[0] ? e.errors[0].text + ' (satır ' + e.errors[0].location?.line + ')' : e.message)); }
    for (const u of r.warnings || []) console.warn('uyarı ' + kisa(p.f) + ':' + (u.location?.line ?? '?') + ' ' + u.text);
    cikti.push(r.code.trimEnd());
  }
  return cikti.join('\n');
}

// AST karşılaştırması: küçültülmüş betik, kaynakla düğüm düğüm aynı olmalı (konumlar ve yazım biçimi dışında)
function astOzet(kod, ad) {
  let a; try { a = acorn.parse(kod, { ecmaVersion: 'latest', sourceType: 'script' }); }
  catch (e) { dur(ad + ' ayrıştırılamadı: ' + e.message); }
  return JSON.stringify(a, (k, v) => (k === 'start' || k === 'end' || k === 'raw') ? undefined : Array.isArray(v) ? v.filter(x => !(x && x.type === 'EmptyStatement')) : typeof v === 'bigint' ? String(v) + 'n' : v instanceof RegExp ? String(v) : v);
}

async function jsDerle(kalip) {
  const parcalar = dosyalar(kalip).map(f => ({ f, t: fs.readFileSync(f, 'utf8') }));
  if (SINAMA) parcalar.push({ f: path.join(K, 'sinama-kancasi.js'), t: oku(K, 'sinama-kancasi.js') });
  // her parça tek başına geçerli olmalı: hata hangi dosyadaysa orada bildirilir
  for (const p of parcalar) {
    try { acorn.parse(p.t, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: false }); }
    catch (e) { dur(kisa(p.f) + ': ' + e.message); }
  }
  const kaynak = '{\n' + parcalar.map(p => '// ── ' + kisa(p.f) + '\n' + p.t.trimEnd()).join('\n') + '\n}';
  const sayi = (kaynak.match(/\b__SURUM__\b/g) || []).length;
  if (sayi !== 1) dur('betikte __SURUM__ tam bir kez geçmeli (şimdi ' + sayi + ')');
  const surumlu = kaynak.replace(/\b__SURUM__\b/, String(surum.v));
  if (HAM) return surumlu.slice(2, -2);
  // yalnız boşluk ve yorumlar atılır: ad kısaltma (mangle) ve kod dönüştürme (compress) KAPALI.
  // (Betik tek bir blok içinde; satır içi onclick'ler ve şablonlar işlev adlarına bağlı. esbuild blok içi işlevleri yeniden adlandırdığı için kullanılmıyor.)
  let r; try { r = await terser.minify(surumlu, { compress: false, mangle: false, ecma: 2022, format: { comments: false, ascii_only: false, semicolons: true, ecma: 2022, keep_numbers: true, keep_quoted_props: true, quote_style: 3 } }); }
  catch (e) { dur('betik: ' + e.message + (e.line ? ' (birleşik satır ' + e.line + ')' : '')); }
  const kod = r.code.trimEnd();
  if (astOzet(surumlu, 'kaynak betik') !== astOzet(kod, 'küçültülmüş betik')) dur('küçültülmüş betik kaynakla eşdeğer değil (küçültücü çıktısı beklenmedik biçimde değişti)');
  // eski sürümler yeni sayfayı bu dizgiyle tanır (yeniSurumHazir): birebir bulunmalı
  if (!kod.includes('const SURUM=' + surum.v + ';')) dur('çıktıda "const SURUM=' + surum.v + ';" dizgisi yok');
  if (!kod.startsWith('{') || !kod.endsWith('}')) dur('betik bloğu bozuldu');
  return kod.slice(1, -1);
}

function htmlDerle(kalip) {
  return dosyalar(kalip).map(f => fs.readFileSync(f, 'utf8').trimEnd()).join('\n');
}

async function derle() {
  let s = oku(K, 'sablon.html');
  const yonerge = /\/\*@ekle-(ham|css|js) (.+?)\*\/|<!--@ekle-(html) (.+?)-->/g;
  const isler = [...s.matchAll(yonerge)];
  if (isler.length < 4) dur('şablonda yönergeler eksik');
  const parcalar = []; let son = 0;
  for (const m of isler) {
    const tur = m[1] || m[3], hedef = (m[2] || m[4]).trim();
    parcalar.push(s.slice(son, m.index));
    if (tur === 'ham') parcalar.push(oku(K, hedef).trimEnd());
    else if (tur === 'css') parcalar.push(await cssDerle(hedef));
    else if (tur === 'js') parcalar.push(await jsDerle(hedef));
    else parcalar.push(htmlDerle(hedef));
    son = m.index + m[0].length;
  }
  parcalar.push(s.slice(son));
  let cikti = parcalar.join('');
  cikti = cikti.replace('<!DOCTYPE html>\n', '<!DOCTYPE html>\n<!-- HİSAR İntikal v' + surum.v + ' · derlenmiş çıktı, elle düzenlemeyin. Kaynak: kaynak/ · Derleme: node derle.mjs -->\n');
  if (/@ekle-/.test(cikti)) dur('işlenmemiş yönerge kaldı');
  return cikti;
}

const cikti = await derle();
const hedef = path.join(KOK, SINAMA ? '_sinama.html' : 'index.html');
const versiyon = JSON.stringify({ v: surum.v, not: surum.not }).replace('{"v":', '{"v": ').replace(',"not":', ', "not": ');
const swYol = path.join(KOK, 'sw.js');
const sw = fs.readFileSync(swYol, 'utf8');
if (!/\n\/\/ sürüm: \d+\s*$/.test(sw)) dur('sw.js son satırı "// sürüm: N" biçiminde olmalı');
const swYeni = sw.replace(/\n\/\/ sürüm: \d+\s*$/, '\n// sürüm: ' + surum.v + '\n');

if (DENETLE) {
  const fark = [];
  if (!fs.existsSync(hedef) || fs.readFileSync(hedef, 'utf8') !== cikti) fark.push('index.html');
  if (oku(KOK, 'version.json') !== versiyon) fark.push('version.json');
  if (sw !== swYeni) fark.push('sw.js sürüm satırı');
  if (fark.length) { console.error('GÜNCEL DEĞİL: ' + fark.join(', ') + ' kaynakla uyuşmuyor. "node derle.mjs" çalıştırın; index.html elle düzenlendiyse değişikliği kaynak/ altına taşıyın.'); process.exit(1); }
  console.log('güncel: index.html kaynakla aynı (v' + surum.v + ')');
} else {
  fs.writeFileSync(hedef, cikti);
  if (!SINAMA && !HAM) { fs.writeFileSync(path.join(KOK, 'version.json'), versiyon); if (sw !== swYeni) fs.writeFileSync(swYol, swYeni); }
  const kb = n => (n / 1024).toFixed(0) + ' KB';
  const { gzipSync } = await import('node:zlib');
  console.log('yazıldı: ' + path.basename(hedef) + ' · v' + surum.v + ' · ' + kb(Buffer.byteLength(cikti)) + ' (gzip ' + kb(gzipSync(cikti, { level: 6 }).length) + ')' + (HAM ? ' · KÜÇÜLTÜLMEMİŞ, yayınlamayın' : ''));
}
