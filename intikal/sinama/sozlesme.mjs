#!/usr/bin/env node
// Sözleşme denetimi: betiğin dayandığı öğe kimlikleri (id) sayfada duruyor mu?
//
//   node sinama/sozlesme.mjs            → kaynak/ klasörünü denetler (hata varsa çıkış kodu 1)
//   node sinama/sozlesme.mjs --kaydet   → şimdiki durumu taban olarak sinama/sozlesme-taban.json'a yazar
//   node sinama/sozlesme.mjs --dok      → kimlik/sınıf dökümünü sinama/cikti/sozlesme-dokum.json'a yazar
//   node sinama/sozlesme.mjs <klasör>   → başka bir intikal kopyasını denetler (taban yine buradaki dosyadır)
//
// Denetlenenler:
//  1. Tabandaki (v220) her sabit kimlik yeni gövdede de var mı, etiketi (ve input türü) aynı mı?
//     Bilerek kaldırılan/değiştirilenler sinama/istisna/<alan>.json içinde gerekçesiyle yazılır:
//     { "kaldirilan": { "kimlik": "gerekçe" }, "degisen": { "kimlik": "gerekçe" }, "betikDisi": ["kimlik"] }
//  2. Betikte $('x') / getElementById('x') / querySelector('#x') ile aranan her kimlik ya gövdede
//     ya da betiğin ürettiği bir şablonda (id="x") var mı?
//  3. Gövdede aynı kimlik iki kez geçiyor mu?
//  4. Gövdede ya da şablonlarda kullanılan ama hiçbir CSS kuralı olmayan sınıflar (uyarı; --dok ile tam liste).
//  5. Veri sunucusunun adresi yalnız js/015, sw.js ve sablon.html'de mi; kaynağa yeni bir yabancı adres girdi mi (v272: konum, mesaj ve
//     hesap kendi sunucumuzdan başka yere gitmez)?
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const arg = process.argv.slice(2);
const KAYDET = arg.includes('--kaydet'), DOK = arg.includes('--dok');
const KOK = path.resolve(arg.find(a => !a.startsWith('--')) || path.join(BURASI, '..'));
const K = path.join(KOK, 'kaynak');
const TABAN = path.join(BURASI, 'sozlesme-taban.json'), ISTISNA = path.join(BURASI, 'sozlesme-istisna.json');
const liste = (d, uz) => fs.readdirSync(path.join(K, d)).filter(f => f.endsWith(uz) && !f.startsWith('_')).sort();
const oku = (...p) => fs.readFileSync(path.join(K, ...p), 'utf8');

// ---- gövde: sabit kimlikler ve sınıflar ----
const sabit = new Map(); // id → {dosya, etiket, tur}
const cift = [];
const htmlSinif = new Map(); // sınıf → Set(dosya)
const ekle = (m, k, v) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
for (const f of liste('html', '.html')) {
  const t = oku('html', f).replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  for (const m of t.matchAll(/<([a-zA-Z][\w-]*)\b([^<>]*?)\/?>/g)) {
    const oz = m[2];
    const id = (oz.match(/(?:^|\s)id\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/) || []).slice(1).find(x => x != null);
    const tur = (oz.match(/(?:^|\s)type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/) || []).slice(1).find(x => x != null);
    const sn = (oz.match(/(?:^|\s)class\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/) || []).slice(1).find(x => x != null);
    if (sn) for (const c of sn.split(/\s+/).filter(Boolean)) ekle(htmlSinif, c, 'html/' + f);
    if (id == null) continue;
    if (sabit.has(id)) cift.push(id + ' (' + sabit.get(id).dosya + ' ve html/' + f + ')');
    else sabit.set(id, { dosya: 'html/' + f, etiket: m[1].toLowerCase(), ...(tur ? { tur: tur.toLowerCase() } : {}) });
  }
}

// ---- betik: aranan kimlikler, şablonda üretilen kimlikler, sınıflar ----
const aranan = new Map(); // id → Set(dosya)
const uretilen = new Map(); // id → Set(dosya)
const onekli = new Map(); // "onek*" → Set(dosya)   ($('x'+i) gibi)
const jsSinif = new Map(); // sınıf → Set(dosya)
const sorguSinif = new Map(); // seçicilerde geçen sınıflar ('.x')
const KIMLIK = /^[A-Za-z_][\w-]*$/;
const nesneKimlik = new Map(); // {id:'x'} biçiminde geçenler (yardımcı işlevlerle üretilmiş olabilir)
function metinTara(s, dosya) {
  for (const m of s.matchAll(/\bid\s*=\s*\\?["']?([A-Za-z_][\w-]*)/g)) ekle(uretilen, m[1], dosya);
  for (const m of s.matchAll(/\bclass\s*=\s*\\?(?:"([^"]*)"?|'([^']*)'?)/g)) for (const c of (m[1] ?? m[2] ?? '').split(/\s+/)) if (/^[A-Za-z_][\w-]*$/.test(c)) ekle(jsSinif, c, dosya);
}
function yuru(n, dosya, ust) {
  if (!n || typeof n.type !== 'string') return;
  if (n.type === 'Literal' && typeof n.value === 'string') metinTara(n.value, dosya);
  if (n.type === 'TemplateElement') metinTara(n.value.cooked ?? n.value.raw, dosya);
  if (n.type === 'CallExpression') {
    const c = n.callee, a = n.arguments[0];
    const ad = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && c.property.type === 'Identifier' ? c.property.name : '';
    const sabitMetin = x => x && x.type === 'Literal' && typeof x.value === 'string' ? x.value : x && x.type === 'TemplateLiteral' && !x.expressions.length ? x.quasis[0].value.cooked : null;
    if (ad === '$' && c.type === 'Identifier' || ad === 'getElementById') {
      const v = sabitMetin(a);
      if (v != null && KIMLIK.test(v)) ekle(aranan, v, dosya);
      else if (a && a.type === 'BinaryExpression' && a.left.type === 'Literal' && typeof a.left.value === 'string') ekle(onekli, a.left.value + '*', dosya);
      else if (a && a.type === 'TemplateLiteral' && a.quasis[0].value.cooked) ekle(onekli, a.quasis[0].value.cooked + '*', dosya);
    }
    if (/^(querySelector|querySelectorAll|closest|matches)$/.test(ad)) {
      const v = sabitMetin(a);
      if (v != null) { for (const m of v.matchAll(/#([A-Za-z_][\w-]*)/g)) ekle(aranan, m[1], dosya); for (const m of v.matchAll(/\.([A-Za-z_][\w-]*)/g)) ekle(sorguSinif, m[1], dosya); }
    }
    if (/^(add|remove|toggle|contains)$/.test(ad) && c.type === 'MemberExpression' && c.object.type === 'MemberExpression' && c.object.property.name === 'classList')
      for (const x of n.arguments) { const v = sabitMetin(x); if (v && KIMLIK.test(v)) ekle(jsSinif, v, dosya); }
  }
  // el.id = 'x' ile üretilen kimlikler
  if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && !n.left.computed && n.left.property.name === 'id' && n.right.type === 'Literal' && typeof n.right.value === 'string' && KIMLIK.test(n.right.value)) ekle(uretilen, n.right.value, dosya);
  if (n.type === 'Property' && !n.computed && (n.key.name === 'id' || n.key.value === 'id') && n.value.type === 'Literal' && typeof n.value.value === 'string' && KIMLIK.test(n.value.value)) ekle(nesneKimlik, n.value.value, dosya);
  if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && n.left.property.name === 'className') {
    const topla = x => { if (!x) return; if (x.type === 'Literal' && typeof x.value === 'string') for (const c of x.value.split(/\s+/)) if (KIMLIK.test(c)) ekle(jsSinif, c, dosya);
      if (x.type === 'BinaryExpression') { topla(x.left); topla(x.right); } if (x.type === 'ConditionalExpression') { topla(x.consequent); topla(x.alternate); }
      if (x.type === 'TemplateLiteral') { for (const q of x.quasis) for (const c of (q.value.cooked || '').split(/\s+/)) if (KIMLIK.test(c)) ekle(jsSinif, c, dosya); x.expressions.forEach(topla); }
      if (x.type === 'LogicalExpression') { topla(x.left); topla(x.right); } if (x.type === 'ParenthesizedExpression') topla(x.expression); };
    topla(n.right);
  }
  for (const k in n) { const v = n[k]; if (k === 'type' || !v || typeof v !== 'object') continue; if (Array.isArray(v)) v.forEach(x => yuru(x, dosya, n)); else if (typeof v.type === 'string') yuru(v, dosya, n); }
}
const jsHata = [];
for (const f of liste('js', '.js')) {
  let a; try { a = acorn.parse(oku('js', f), { ecmaVersion: 'latest', sourceType: 'script' }); } catch (e) { jsHata.push('js/' + f + ': ' + e.message); continue; }
  yuru(a, 'js/' + f);
}
// gövdedeki satır içi betikler ve onclick'ler de kimlik arayabilir
for (const f of liste('html', '.html')) {
  const t = oku('html', f);
  for (const m of t.matchAll(/getElementById\(\s*['"]([\w-]+)['"]\s*\)/g)) ekle(aranan, m[1], 'html/' + f);
  for (const b of t.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) { metinTara(b[1], 'html/' + f); for (const m of b[1].matchAll(/\.id\s*=\s*['"]([\w-]+)['"]/g)) ekle(uretilen, m[1], 'html/' + f); }
}

// ---- CSS: tanımlı sınıflar ve kimlikler ----
const cssSinif = new Set(), cssKimlik = new Map();
for (const f of liste('css', '.css')) {
  const t = oku('css', f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, 'url()').replace(/"[^"]*"|'[^']*'/g, '""');
  // seçici bölümleri: '{' öncesi metin (bildirim gövdeleri hariç)
  for (const m of t.matchAll(/([^{}]+)\{/g)) { const sec = m[1]; if (/^\s*@(font-face|keyframes|-webkit-keyframes)/.test(sec)) continue;
    for (const c of sec.matchAll(/\.([A-Za-z_][\w-]*)/g)) cssSinif.add(c[1]); for (const c of sec.matchAll(/#([A-Za-z_][\w-]*)/g)) ekle(cssKimlik, c[1], 'css/' + f); }
}

const dokum = { sabit: Object.fromEntries(sabit), aranan: Object.fromEntries([...aranan].map(([k, v]) => [k, [...v]])), uretilen: Object.fromEntries([...uretilen].map(([k, v]) => [k, [...v]])), onekli: Object.fromEntries([...onekli].map(([k, v]) => [k, [...v]])) };

if (KAYDET) {
  const taban = Object.fromEntries([...sabit].map(([id, o]) => [id, o.tur ? o.etiket + ':' + o.tur : o.etiket]));
  fs.writeFileSync(TABAN, JSON.stringify(taban, null, 0).replace(/","/g, '",\n"') + '\n');
  console.log('taban yazıldı: ' + Object.keys(taban).length + ' sabit kimlik → ' + path.relative(KOK, TABAN));
  process.exit(0);
}

// ---- denetim ----
const hataErken = [];
const hata = [], uyari = [];
jsHata.forEach(h => hata.push('betik ayrıştırılamadı: ' + h));

cift.forEach(c => hata.push('aynı kimlik iki kez: ' + c));
// istisnalar: sinama/sozlesme-istisna.json + sinama/istisna/*.json (alan başına bir dosya) birleştirilir
const kaldirilan = {}, degisen = {}, disarida = new Set();
const istisnaDosyalari = [ISTISNA, ...(fs.existsSync(path.join(BURASI, 'istisna')) ? fs.readdirSync(path.join(BURASI, 'istisna')).filter(f => f.endsWith('.json')).sort().map(f => path.join(BURASI, 'istisna', f)) : [])];
for (const f of istisnaDosyalari) {
  if (!fs.existsSync(f)) continue;
  let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { hataErken.push('istisna dosyası okunamadı: ' + path.relative(KOK, f) + ' (' + e.message + ')'); continue; }
  Object.assign(kaldirilan, j.kaldirilan || {}); Object.assign(degisen, j.degisen || {}); for (const x of j.betikDisi || []) disarida.add(x);
}
hataErken.forEach(h => hata.push(h));
if (fs.existsSync(TABAN)) {
  const taban = JSON.parse(fs.readFileSync(TABAN, 'utf8'));
  for (const [id, imza] of Object.entries(taban)) {
    const s = sabit.get(id);
    if (!s) { if (!(id in kaldirilan)) hata.push('tabandaki kimlik gövdede yok: #' + id + ' (' + imza + ')' + (uretilen.has(id) ? ' — betik şablonunda üretiliyor: ' + [...uretilen.get(id)][0] : '') + (aranan.has(id) ? ' — arayan: ' + [...aranan.get(id)].slice(0, 3).join(', ') : ' — betikte aranmıyor')); continue; }
    const yeni = s.tur ? s.etiket + ':' + s.tur : s.etiket;
    if (yeni !== imza && degisen[id] == null) hata.push('öğe türü değişti: #' + id + ' ' + imza + ' → ' + yeni + ' (' + s.dosya + ')');
  }
  for (const id of Object.keys(kaldirilan)) if (aranan.has(id) && !sabit.has(id) && !uretilen.has(id)) hata.push('kaldırıldı denmiş ama betik hâlâ arıyor: #' + id + ' ← ' + [...aranan.get(id)].join(', '));
} else uyari.push('taban dosyası yok (sinama/sozlesme-taban.json): --kaydet ile oluşturun');
for (const [id, d] of aranan) if (!sabit.has(id) && !uretilen.has(id) && !nesneKimlik.has(id) && !disarida.has(id)) hata.push('betik arıyor ama yok: #' + id + ' ← ' + [...d].slice(0, 4).join(', '));
// adresler (v272): veri sunucusuna istek yalnız js/015'ten çıkar; yabancı adres listesi büyümez
{
  // sinama: dış dünyanın taklidiyle çalışan "normal mod" (telefonda kapalıdır, sablon.html GUV) · kaynak: haritanın kaynak yazısındaki link
  const TANIDIK = {
    'hisar.yerel': 'telefondaki depo anahtarı', 'raw.githubusercontent.com': 'doğal ses dosyaları', 'www.openstreetmap.org': 'kaynak', 'overturemaps.org': 'kaynak',
    'openfreemap.org': 'kaynak', 'openmaptiles.org': 'kaynak', 'www.esri.com': 'kaynak', 'tiles.openfreemap.org': 'depo anahtarı (sw.js)', 'server.arcgisonline.com': 'sinama', 'tile.openstreetmap.org': 'sinama', 'basemaps.cartocdn.com': 'sinama', 'nominatim.openstreetmap.org': 'sinama',
    'photon.komoot.io': 'sinama', 'router.project-osrm.org': 'sinama', 'api.open-meteo.com': 'sinama', 'ntfy.sh': 'sinama', 'www.google.com': 'sinama', 'maps.google.com': 'sinama'
  };
  const SUNUCU = /functions\/v1|rest\/v1|https:\/\/[a-z0-9.-]*(?:supabase\.co|hisar2024\.com)/;
  const YER = ['js/015-cekirdek-sunucu.js', 'sablon.html', 'sw.js'];
  const sw = path.join(KOK, 'sw.js');
  const D = [...liste('js', '.js').map(f => ['js/' + f, oku('js', f)]), ...liste('html', '.html').map(f => ['html/' + f, oku('html', f)]), ['sablon.html', oku('sablon.html')]];
  if (fs.existsSync(sw)) D.push(['sw.js', fs.readFileSync(sw, 'utf8')]);
  for (const [f, t] of D) {
    if (!YER.includes(f) && SUNUCU.test(t)) hata.push('veri sunucusunun adresi ' + f + ' içinde: istek js/015 snIste ile yapılır');
    for (const m of t.matchAll(/\b(?:https?|wss?):\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/g))
      if (!TANIDIK[m[1]] && !/(?:^|\.)(?:supabase\.co|hisar2024\.com)$/.test(m[1]) && m[1] !== 'www.w3.org') hata.push('yeni yabancı adres: ' + m[1] + ' ← ' + f);
  }
}
// sınıflar: CSS'te kuralı olmayanlar
const KUTUPHANE = /^(leaflet-|maplibregl-|mapboxgl-)/;
const kuralsiz = [];
for (const [c, d] of new Map([...htmlSinif, ...[...jsSinif].map(([k, v]) => [k, new Set([...(htmlSinif.get(k) || []), ...v])])])) {
  if (cssSinif.has(c) || KUTUPHANE.test(c)) continue;
  kuralsiz.push({ sinif: c, yer: [...d].slice(0, 4), kanca: sorguSinif.has(c) });
}
const kancasiz = kuralsiz.filter(k => !k.kanca);
if (kuralsiz.length) uyari.push('CSS kuralı olmayan sınıf: ' + kuralsiz.length + ' (bunların ' + (kuralsiz.length - kancasiz.length) + ' tanesi yalnız betik kancası olabilir). Tam liste: --dok');

if (DOK) {
  const cd = path.join(BURASI, 'cikti'); fs.mkdirSync(cd, { recursive: true });
  fs.writeFileSync(path.join(cd, 'sozlesme-dokum.json'), JSON.stringify({ ...dokum, kuralsizSinif: kuralsiz, cssKimlik: Object.fromEntries([...cssKimlik].map(([k, v]) => [k, [...v]])) }, null, 1));
  console.log('döküm: ' + path.relative(KOK, path.join(cd, 'sozlesme-dokum.json')));
}
console.log('sabit kimlik: ' + sabit.size + ' · betiğin aradığı: ' + aranan.size + ' · şablonda üretilen: ' + uretilen.size + ' · önekli arama: ' + onekli.size + ' · CSS sınıfı: ' + cssSinif.size);
uyari.forEach(u => console.log('uyarı: ' + u));
if (hata.length) { console.error('\nSÖZLEŞME HATASI (' + hata.length + '):\n- ' + hata.join('\n- ')); process.exit(1); }
console.log('sözleşme tamam');
