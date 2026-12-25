import http from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path';
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
export function sun(kok, istekler = []) { return new Promise((t) => { const s = http.createServer((q, c) => { let y = decodeURIComponent(q.url.split('?')[0]); istekler.push(y); if (!y.startsWith('/360/')) { c.writeHead(404); c.end(); return; } y = y.slice(5) || 'index.html'; const p = join(kok, y); if (!existsSync(p)) { c.writeHead(404); c.end(); return; } c.writeHead(200, { 'Content-Type': T[extname(p)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); c.end(readFileSync(p)); }); s.listen(0, '127.0.0.1', () => t({ s, port: s.address().port })); }); }

/** Sınama için 12 sayfalık küçük PDF ve uydurma adlı yedek. */
export function ornekPdf(sayfa = 12) {
  const n = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'], cocuk = [];
  for (let i = 1; i <= sayfa; i++) { const m = `BT /F1 28 Tf 70 740 Td (Deneme sayfasi ${i}) Tj ET`; cocuk.push(`${n.length + 1} 0 R`); n.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${n.length + 2} 0 R >>`, `<< /Length ${m.length} >>\nstream\n${m}\nendstream`); }
  n[1] = `<< /Type /Pages /Kids [${cocuk.join(' ')}] /Count ${sayfa} >>`;
  let c = '%PDF-1.4\n'; const yer = n.map((o, i) => { const y = c.length; c += `${i + 1} 0 obj\n${o}\nendobj\n`; return y; }), x = c.length;
  return Buffer.from(`${c}xref\n0 ${n.length + 1}\n0000000000 65535 f \n${yer.map((y) => `${String(y).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${n.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
}
export const ornekYedek = () => Buffer.from(JSON.stringify({ bicim: 'hisar360-spor-1', kisiler: Array.from({ length: 9 }, (_, i) => ({ id: 'k' + i, ad: 'Deneme', soyad: String.fromCharCode(65 + i) + 'örnek', yas: 20 + i * 3, cins: i % 4 === 3 ? 'K' : 'E', an: i })), sonuclar: Array.from({ length: 9 }, (_, i) => ({ id: 's' + i, kisi: 'k' + i, brans: 'pushups', deger: 25 + i * 3, tarih: '2026-12-01', yas: 20 + i * 3, cins: i % 4 === 3 ? 'K' : 'E', an: i })) }));
/** Playwright ve tarayıcı yolu ortamdan: PLAYWRIGHT_KLASORU (node_modules), CHROME. */
export async function tarayici() { const { createRequire } = await import('node:module'); const { chromium } = createRequire(process.env.PLAYWRIGHT_KLASORU || '/opt/npm-tools/node_modules/')('playwright'); return chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update', '--no-first-run'] }); }
export const KOK = new URL('../../360', import.meta.url).pathname;
