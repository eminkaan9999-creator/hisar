#!/usr/bin/env node
// Betik denetimi: parçalar birleşince tanımsız ad, yanlış atama, erişilemeyen kod var mı?
// Ayrıca satır içi olay işleyicilerde (onclick="…") çağrılan adlar gerçekten erişilebilir mi?
//
//   node sinama/denet.mjs            → kaynak/js denetlenir (hata varsa çıkış kodu 1)
//   node sinama/denet.mjs --tum      → uyarıları da (kullanılmayan ad vb.) listeler
//   node sinama/denet.mjs <klasör>   → başka bir intikal kopyasını denetler
//
// Bilinen ve kabul edilen durumlar sinama/denet-istisna.json içinde tutulur:
//   { "tanimsiz": ["ad", …]   → başka yerde (ör. gövdedeki satır içi betikte) tanımlanan genel adlar }
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import globals from 'globals';
import * as acorn from 'acorn';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const arg = process.argv.slice(2);
const TUM = arg.includes('--tum');
const KOK = path.resolve(arg.find(a => !a.startsWith('--')) || path.join(BURASI, '..'));
const K = path.join(KOK, 'kaynak');
const ISTISNA = path.join(BURASI, 'denet-istisna.json');
const istisna = fs.existsSync(ISTISNA) ? JSON.parse(fs.readFileSync(ISTISNA, 'utf8')) : {};

// ---- parçaları derleyicinin yaptığı gibi tek blokta birleştir; satır → dosya eşlemesini tut ----
const dosyalar = fs.readdirSync(path.join(K, 'js')).filter(f => f.endsWith('.js') && !f.startsWith('_')).sort();
let kod = '{\n', satir = 2;
const esleme = []; // [başlangıç satırı, dosya]
for (const f of dosyalar) {
  const t = fs.readFileSync(path.join(K, 'js', f), 'utf8').trimEnd();
  esleme.push([satir, 'kaynak/js/' + f]);
  kod += t + '\n'; satir += t.split('\n').length;
}
kod += '}\n';
kod = kod.replace(/\b__SURUM__\b/, '0');
const yer = l => { let s = esleme[0]; for (const e of esleme) { if (e[0] <= l) s = e; else break; } return s[1] + ':' + (l - s[0] + 1); };

// window.X = … ile tanımlanan adlar da geneldir (ön tarama)
const pencereAd = [...kod.matchAll(/\b(?:window|self|globalThis)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)].map(m => m[1]);
// ---- ESLint ----
const denetci = genel => new ESLint({
  overrideConfigFile: true,
  overrideConfig: [{
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: genel },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'no-undef': 'error', 'no-const-assign': 'error', 'no-dupe-keys': 'error', 'no-dupe-args': 'error', 'no-unreachable': 'error',
      'no-import-assign': 'error', 'no-obj-calls': 'error', 'no-unsafe-negation': 'error', 'use-isnan': 'error', 'valid-typeof': 'error',
      'no-dupe-else-if': 'error', 'no-duplicate-case': 'error', 'no-self-assign': 'error', 'no-setter-return': 'error', 'getter-return': 'error',
      'no-compare-neg-zero': 'error', 'no-cond-assign': ['error', 'except-parens'], 'no-unsafe-finally': 'error', 'no-invalid-regexp': 'error',
      'no-loss-of-precision': 'error', 'no-sparse-arrays': 'error', 'no-unsafe-optional-chaining': 'error', 'no-constant-binary-expression': 'error',
      'no-redeclare': 'error', 'no-shadow-restricted-names': 'error', 'no-this-before-super': 'error', 'no-async-promise-executor': 'error',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', vars: 'local' }], 'no-useless-assignment': 'warn', 'no-empty': ['warn', { allowEmptyCatch: true }]
    }
  }]
});
const sayfaAd = { ...globals.browser, L: 'readonly', maplibregl: 'readonly', ...Object.fromEntries([...pencereAd, ...(istisna.tanimsiz || [])].map(a => [a, 'writable'])) };
const [sonuc] = await denetci(sayfaAd).lintText(kod, { filePath: 'birlesik.js' });
const hata = [], uyari = [];
const yazi = m => '  ' + m.message.replace(/\.$/, '') + ' [' + (m.ruleId || 'sözdizimi') + ']';
for (const m of sonuc.messages) (m.severity === 2 ? hata : uyari).push(yer(m.line) + yazi(m));

// ---- parçaların dışındaki betikler: işçi (sw.js) ve sayfanın başı ----
// Buradaki tanımsız ad yalnız o satıra gelindiğinde patlar: v272 yazılırken işçide kalan bir artık, önbelleği geç uyanan iPhone'da uygulamayı
// hiç açtırmıyordu
const sablon = fs.readFileSync(path.join(K, 'sablon.html'), 'utf8'),
  basAd = Object.fromEntries([...sablon.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)].map(m => [m[1], 'writable'])),
  ayri = [{ ad: 'sw.js', kod: fs.readFileSync(path.join(KOK, 'sw.js'), 'utf8'), ilk: 1, genel: globals.serviceworker }];
for (const m of sablon.matchAll(/<script>([^]*?)<\/script>/g))
  ayri.push({ ad: 'kaynak/sablon.html', kod: m[1], ilk: sablon.slice(0, m.index).split('\n').length, genel: { ...sayfaAd, ...basAd } });
for (const a of ayri)
  for (const m of (await denetci(a.genel).lintText(a.kod, { filePath: 'ayri.js' }))[0].messages)
    (m.severity === 2 ? hata : uyari).push(a.ad + ':' + (a.ilk + m.line - 1) + yazi(m));

// ---- eski iPhone ----
// Geriye bakışlı düzenli ifadeyi Safari 16.4'ten önce (iOS 15'te kalan iPhone 6s, 7, ilk SE) okuyamaz: betik tek parça olduğu için
// uygulama hiç açılmaz (v247'ye kadar öyleydi)
kod.split('\n').forEach((s, i) => {
  if (/\(\?<[!=]/.test(s)) hata.push(yer(i + 1) + "  geriye bakışlı düzenli ifade: iOS 16.4'ten eski iPhone'da uygulama açılmaz (önceki karakteri yakalayıp geri yazın)");
});

// ---- sayfayı yenileyen, başka adrese giden iş ----
// Kapanan pencerenin geri gidişi (005 geriEsitle) hemen ardından gelen yenilemeyi iptal eder: Navigation API olmayan iPhone'da "Normal moda geç"
// hiçbir şey yapmıyordu (v264)
kod.split('\n').forEach((s, i, S) => {
  if (/^\s*\/\//.test(s) || !/\blocation\.(?:reload|replace|assign)\(/.test(s)) return;
  if (/\/js\/002-/.test(yer(i + 1))) return; // sayfa kurulurken çalışır, daha katman yoktur
  if (!S.slice(Math.max(0, i - 5), i).some(x => /\bawait geriBitti\(\)/.test(x))) hata.push(yer(i + 1) + '  sayfa yenilenmeden önce "await geriBitti()" beklenmeli (005)');
});

// ---- kaydırılan alan esnemez ----
// iPhone'da liste ucunda, sayfa her yerinde lastik gibi esneyip geri dönüyordu ("ekrandaki her şey yüzüyor", v264; 00-temel.css)
let kokEsnemez = false;
for (const f of fs.readdirSync(path.join(K, 'css')).filter(f => f.endsWith('.css')).sort()) {
  const css = fs.readFileSync(path.join(K, 'css', f), 'utf8').replace(/\/\*[^]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  for (const m of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const [, sec, ic] = m, var_ = r => new RegExp('(?:^|;)\\s*' + r).test(ic), n = css.slice(0, m.index + sec.length).split('\n').length;
    if (/(?:^|,)\s*html\s*(?:,|$)/.test(sec) && var_('overscroll-behavior\\s*:\\s*none')) kokEsnemez = true;
    const y = var_('overflow(?:-y)?\\s*:\\s*(?:auto|scroll)'), x = var_('overflow-x\\s*:\\s*(?:auto|scroll)');
    if ((y || x) && !var_('overscroll-behavior' + (y ? '(?:-y)?' : '(?:-x)?') + '\\s*:\\s*none')) hata.push('kaynak/css/' + f + ':' + n + '  kaydırılan alan ucunda esner: overscroll-behavior' + (y ? '' : '-x') + ':none yazın (' + sec.trim().slice(0, 60) + ')');
  }
}
if (!kokEsnemez) hata.push('kaynak/css  html kuralında overscroll-behavior:none yok: iPhone\'da bütün ekran parmakla birlikte esner (Safari gövdedekini okumaz)');

// ---- satır içi işleyicilerde çağrılan adlar ----
// Blok içindeki function bildirimleri pencereye (window) çıkar; let/const çıkmaz. Satır içi onclick yalnız pencere adlarını görür.
const ast = acorn.parse(kod, { ecmaVersion: 2022, sourceType: 'script' });
const blok = ast.body[0].body;
const islev = new Set(blok.filter(d => d.type === 'FunctionDeclaration').map(d => d.id.name));
const yerel = new Set();
for (const d of blok) if (d.type === 'VariableDeclaration' && d.kind !== 'var') for (const v of d.declarations) (function ad(p) { if (!p) return; if (p.type === 'Identifier') yerel.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(x => ad(x.value || x.argument)); else if (p.type === 'ArrayPattern') p.elements.forEach(ad); else if (p.type === 'AssignmentPattern') ad(p.left); else if (p.type === 'RestElement') ad(p.argument); })(v.id);
const pencere = new Set();
(function yuru(n) { if (!n || typeof n.type !== 'string') return; if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && n.left.object.type === 'Identifier' && /^(window|self|globalThis)$/.test(n.left.object.name) && n.left.property.type === 'Identifier') pencere.add(n.left.property.name);
  for (const k in n) { const v = n[k]; if (!v || typeof v !== 'object') continue; if (Array.isArray(v)) v.forEach(yuru); else if (typeof v.type === 'string') yuru(v); } })(ast);
const tarayici = new Set([...Object.keys(globals.browser), 'this', 'event', 'L', 'maplibregl']);
const ANAHTAR = new Set('if else return var let const new this true false null undefined typeof void function event in of for while do switch case break continue try catch finally throw delete instanceof await async'.split(' '));
function isleyiciDenetle(govde, nerede) {
  let a; try { a = acorn.parse('(function(event){' + govde + '\n})', { ecmaVersion: 2022, sourceType: 'script' }); } catch (e) { return; } // şablon parçası olabilir: ayrıştırılamıyorsa geç
  const bildirilen = new Set(['event']);
  (function topla(n) { if (!n || typeof n.type !== 'string') return; if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier') bildirilen.add(n.id.name); if (n.type === 'CatchClause' && n.param && n.param.type === 'Identifier') bildirilen.add(n.param.name); if (/Function/.test(n.type)) n.params.forEach(p => p.type === 'Identifier' && bildirilen.add(p.name));
    for (const k in n) { const v = n[k]; if (!v || typeof v !== 'object') continue; if (Array.isArray(v)) v.forEach(topla); else if (typeof v.type === 'string') topla(v); } })(a);
  (function bak(n, ust, anahtar) { if (!n || typeof n.type !== 'string') return;
    if (n.type === 'Identifier' && !(ust && ust.type === 'MemberExpression' && anahtar === 'property' && !ust.computed) && !(ust && ust.type === 'Property' && anahtar === 'key' && !ust.computed)) {
      const ad = n.name; if (bildirilen.has(ad) || ANAHTAR.has(ad) || tarayici.has(ad) || islev.has(ad) || pencere.has(ad) || (istisna.tanimsiz || []).includes(ad)) return;
      hata.push(nerede + '  satır içi işleyici "' + ad + '" adını kullanıyor; ' + (yerel.has(ad) ? 'bu ad let/const ile tanımlı, satır içi işleyiciden görünmez (function bildirimi yapın ya da olayı betikten bağlayın)' : 'böyle bir ad yok'));
    }
    for (const k in n) { const v = n[k]; if (!v || typeof v !== 'object') continue; if (Array.isArray(v)) v.forEach(x => bak(x, n, k)); else if (typeof v.type === 'string') bak(v, n, k); } })(a.body[0].expression.body, null, '');
}
const OLAY = /\bon(?:click|change|input|submit|keydown|keyup|keypress|focus|blur|load|error|touchstart|touchend|pointerdown|pointerup|toggle|scroll)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
for (const f of fs.readdirSync(path.join(K, 'html')).filter(f => f.endsWith('.html')).sort()) {
  const t = fs.readFileSync(path.join(K, 'html', f), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
  for (const m of t.matchAll(OLAY)) isleyiciDenetle((m[1] ?? m[2]).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'), 'kaynak/html/' + f);
}
// betik şablonlarındaki işleyiciler: dizgi ve şablon metinlerinin sabit kısımları
(function yuru(n) { if (!n || typeof n.type !== 'string') return;
  const metin = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateElement' ? (n.value.cooked ?? '') : null;
  if (metin && metin.includes('on')) for (const m of metin.matchAll(OLAY)) isleyiciDenetle((m[1] ?? m[2]).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'), yer(kod.slice(0, n.start).split('\n').length));
  for (const k in n) { const v = n[k]; if (!v || typeof v !== 'object') continue; if (Array.isArray(v)) v.forEach(yuru); else if (typeof v.type === 'string') yuru(v); } })(ast);

console.log('betik parçası: ' + dosyalar.length + ' · satır: ' + (satir - 2) + ' · üst düzey işlev: ' + islev.size + ' · hata: ' + hata.length + ' · uyarı: ' + uyari.length);
if (TUM && uyari.length) console.log('\nUYARILAR:\n- ' + uyari.join('\n- '));
if (hata.length) { console.error('\nBETİK DENETİMİ HATASI (' + hata.length + '):\n- ' + hata.join('\n- ')); process.exit(1); }
console.log('betik denetimi tamam');
