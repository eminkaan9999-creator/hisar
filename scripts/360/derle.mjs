/* Kullanım: node scripts/360/derle.mjs. 360/ klasöründeki dosyalar değişince sw.js'in dosya listesini ve önbellek adını yerinde
 * günceller; telefonlardaki kurulu uygulama yeni sürümü bu addan anlar. Görünen sürüm numarası 360/app.js içindeki SURUM'dur. */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
const kok = process.argv[2] || new URL('../../360', import.meta.url).pathname;
const tara = (d) => readdirSync(d).sort().flatMap((a) => { const p = join(d, a); return statSync(p).isDirectory() ? tara(p) : [p]; });
const l = tara(kok).map((p) => relative(kok, p)).filter((p) => !['sw.js', 'index.html', 'pdf/LICENSE.txt', 'yazi/OFL.txt'].includes(p));
const sw = join(kok, 'sw.js'), eski = readFileSync(sw, 'utf8'), AD = /const ONBELLEK = '[^']*';/, LISTE = /const DOSYALAR = \[.*?\];/;
if (!AD.test(eski) || !LISTE.test(eski)) throw Error('sw.js biçimi değişmiş');
const h = createHash('sha256').update(eski.replace(AD, '').replace(LISTE, ''));
for (const d of ['index.html', ...l]) h.update(d + '\0').update(readFileSync(join(kok, d)));
const ozet = h.digest('hex').slice(0, 12);
writeFileSync(sw, eski.replace(AD, `const ONBELLEK = 'hisar360-spor-${ozet}';`).replace(LISTE, `const DOSYALAR = ${JSON.stringify(['./', ...l])};`));
console.log(`360: ${ozet}, ${l.length + 1} dosya`);
