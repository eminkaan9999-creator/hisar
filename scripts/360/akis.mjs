// Uçtan uca: ekleme, silme, geri alma, düzenleme, yedek, okuyucu, internetsiz açılış, ağ isteği olmaması. Yalnız uydurma adlar.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { sun, ornekPdf, tarayici, KOK } from './sunucu.mjs';
const istek = []; const { s, port } = await sun(KOK, istek); const kok = `http://127.0.0.1:${port}/360/`;
const b = await tarayici();
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', acceptDownloads: true });
const p = await c.newPage(); const hata = []; p.on('pageerror', (e) => hata.push('sayfa: ' + e.message)); p.on('console', (m) => m.type() === 'error' && hata.push('konsol: ' + m.text()));
const dis = []; c.on('request', (r) => { if (!r.url().startsWith(kok) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) dis.push(r.url()); });
let n = 0; const tamam = (ad) => { n++; console.log('PASS', ad); };
const dg = (ad) => p.getByRole('button', { name: ad, exact: true }), bekle = (ms = 260) => p.waitForTimeout(ms);
await p.goto(kok); await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await bekle(400);
assert.equal(await p.evaluate(() => indexedDB.databases().then((l) => l.length)), 1); assert.match(await p.locator('h1').innerText(), /Personel ekleyin/); tamam('uygulama boş açılır');
// Eksik ve hatalı giriş
await dg('Personel ekle').click(); await dg('Kaydet').click(); assert.match(await p.locator('.uyari').innerText(), /Adı ve soyadı/);
await p.getByLabel('Ad', { exact: true }).fill('Deneme'); await p.getByLabel('Soyad').fill('<img src=x onerror=alert(1)>'); await p.getByLabel('Yaş').fill('5'); await dg('Kaydet').click(); assert.match(await p.locator('.uyari').innerText(), /17 ile 70/); tamam('eksik ad ve yanlış yaş kabul edilmez');
await p.getByLabel('Yaş').fill('24'); await dg('Kaydet, bir kişi daha ekle').click(); await bekle(); assert.equal(await p.getByLabel('Ad', { exact: true }).inputValue(), '');
await p.getByLabel('Ad', { exact: true }).fill('Örnek'); await p.getByLabel('Soyad').fill('İki'); await p.getByLabel('Yaş').fill('41'); await p.getByRole('button', { name: 'Kadın', exact: true }).click(); await dg('Kaydet').click(); await bekle();
assert.equal(await p.locator('h1').innerText(), 'Örnek İki'); assert.equal(await p.locator('main img[src=x]').count(), 0); tamam('iki kişi eklenir, ad metin olarak gösterilir');
// Sonuç ekleme
const ac = async (k) => { await p.locator(`[data-brans="${k}"]`).click(); await bekle(300); }, satir = (k) => p.locator(`[data-brans="${k}"]`).innerText();
await p.goto(kok + '#kisiler'); await bekle(); await p.getByText('Deneme').first().click(); await bekle();
await ac('pushups'); await dg('Kaydet').click(); assert.match(await p.locator('dialog .uyari').innerText(), /Önce sonucu/); await p.locator('.dev').pressSequentially('46'); assert.match(await p.locator('.canli').innerText(), /Geçti, 6 fazla/); await dg('Kaydet').click(); await bekle();
assert.match(await satir('pushups'), /46[\s\S]*Geçti, 6 fazla/); tamam('şınav 46: geçti, 6 fazla');
await ac('run_seconds'); await p.locator('.dev').pressSequentially('1510'); assert.equal(await p.locator('.dev').inputValue(), '15:10'); await dg('Kaydet').click(); await bekle(); assert.match(await satir('run_seconds'), /15:10[\s\S]*Kaldı, 0:20 geç/); tamam('koşu 15:10: kaldı, 0:20 geç');
await ac('pushups'); await p.locator('.dev').pressSequentially('30'); await dg('Kaydet').click(); await bekle(); assert.match(await satir('pushups'), /30[\s\S]*Kaldı, 10 eksik/);
// Silme ve geri alma
await ac('pushups'); await p.locator('.kayit .sil').first().click(); await bekle(); assert.equal(await p.locator('.kayit').count(), 1); await dg('Geri al').click(); await bekle(); assert.equal(await p.locator('.kayit').count(), 2); await p.locator('.kayit .sil').first().click(); await bekle(); await dg('Kapat').click(); await bekle(); assert.match(await satir('pushups'), /46/); tamam('sonuç silinir, geri alınır, yeniden silinir');
// Branştan giriş
await p.goto(kok + '#branslar/situps'); await bekle(); await p.locator('.satir.brans').first().click(); await bekle(300); await p.locator('.dev').pressSequentially('50'); await p.getByRole('button', { name: /^Kaydet, sıradaki/ }).click(); await bekle(500); assert.equal(await p.locator('dialog[open]').count(), 1); await p.locator('.dev').pressSequentially('26'); assert.equal(await p.getByRole('button', { name: /^Kaydet, sıradaki/ }).count(), 0); await dg('Kaydet').click(); await bekle(); assert.match(await p.locator('.alt').innerText(), /2 geçti/); tamam('branş ekranında kişiler art arda girilir');
// Yeniden açılış ve düzenleme
await p.reload(); await bekle(500); await p.goto(kok + '#kisiler'); await bekle(); assert.equal(await p.locator('.liste .satir').count(), 2); tamam('kapanıp açılınca kayıtlar durur');
await p.getByText('Örnek İki').click(); await bekle(); await dg('Düzenle').click(); await bekle(); await p.getByLabel('Yaş').fill('42'); await dg('Kaydet').click(); await bekle(); assert.match(await p.locator('.alt').first().innerText(), /42 yaş, kadın/); tamam('kişi düzenlenir');
// Yedek
await p.goto(kok + '#kisiler'); await bekle(); await p.getByLabel('Ayarlar').click(); await bekle(); const [ind] = await Promise.all([p.waitForEvent('download'), p.getByText('Yedek al', { exact: true }).click()]); const yedek = await ind.path(); const y = JSON.parse(readFileSync(yedek, 'utf8')); assert.equal(y.kisiler.length, 2); assert.equal(y.sonuclar.length, 4);
await p.getByText('Bütün kişileri ve sonuçları sil').click(); await bekle(); await dg('Hepsini sil').click(); await bekle(500); assert.match(await p.locator('h1').innerText(), /Personel ekleyin/);
await p.getByLabel('Ayarlar').click(); await bekle(); await p.locator('input[accept*=json]').setInputFiles({ name: 'bozuk.json', mimeType: 'application/json', buffer: Buffer.from('{"bicim":"hisar360-spor-1","kisiler":[{"id":"a"}],"sonuclar":[]}') }); await bekle(); assert.match(await p.locator('.bildirim').innerText(), /yedeği değil/);
await p.locator('input[accept*=json]').setInputFiles(yedek); await bekle(); await dg('Yükle').click(); await bekle(); await dg('Kapat').click(); await bekle(); assert.equal(await p.locator('.liste .satir').count(), 2); tamam('yedek alınır, hepsi silinir, yedekten döner; bozuk dosya reddedilir');
// Okuyucu
await p.goto(kok + '#okuyucu'); await bekle(); await p.locator('input[type=file]').setInputFiles({ name: 'resim.pdf', mimeType: 'application/pdf', buffer: Buffer.from('PDF değil') }); await p.waitForTimeout(1500); assert.match(await p.locator('.bildirim').innerText(), /PDF değil ya da bozuk/);
await p.locator('input[type=file]').setInputFiles({ name: 'ornek.pdf', mimeType: 'application/pdf', buffer: ornekPdf() }); await p.getByText('ornek', { exact: true }).waitFor(); assert.match(await p.locator('.belge').innerText(), /12 sayfa/);
await p.getByText('ornek', { exact: true }).click(); await p.waitForSelector('.oku canvas'); await p.waitForTimeout(500);
await p.getByLabel('Sayfaya git').click(); await bekle(); await p.locator('dialog .dev').fill('7'); await dg('Git').click(); await p.waitForTimeout(700); assert.match(await p.getByLabel('Sayfaya git').innerText(), /^7 \/ 12/); assert.equal(await p.locator('[data-no="7"] canvas').count(), 1); assert((await p.locator('.oku canvas').count()) <= 6, 'uzak sayfaların tuvali bırakılır');
await p.getByLabel('Yakınlaştır').click(); await p.waitForTimeout(600); assert.match(await p.getByLabel('Sayfaya git').innerText(), /^7 /); await p.getByLabel('Okuyucuya dön').click(); await bekle(500); assert.match(await p.locator('.belge').innerText(), /Kaldığınız sayfa 7/); tamam('PDF eklenir, açılır, sayfaya gidilir, kaldığı yer hatırlanır');
// Ağ kapısı: internet AÇIKKEN bile sayfa başka yere istek yapamaz (istekleri sayan ikinci sunucuyla)
assert.deepEqual(dis, []); tamam('kullanım boyunca başka adrese hiç istek gitmedi');
const gelen = []; const casus = await sun(KOK, gelen); casus.s.on('connection', () => gelen.push('bağlantı')); const hedef = `127.0.0.1:${casus.port}`;
const ag = await p.evaluate(async (h) => { const o = {}; const dene = async (ad, f) => { try { await f(); o[ad] = 'geçti'; } catch { o[ad] = 'engel'; } };
  await dene('fetch', () => fetch(`http://${h}/x`, { mode: 'no-cors' })); await dene('xhr', () => new Promise((t, r) => { const x = new XMLHttpRequest(); x.onerror = r; x.onload = t; x.open('GET', `http://${h}/x`); x.send(); }));
  await dene('ws', () => new Promise((t, r) => { const w = new WebSocket(`ws://${h}/x`); w.onerror = r; w.onopen = t; setTimeout(r, 1500); })); await dene('resim', () => new Promise((t, r) => { const g = new Image(); g.onerror = r; g.onload = t; g.src = `http://${h}/360/simge/64.png`; })); navigator.sendBeacon(`http://${h}/x`, 'a'); await new Promise((t) => setTimeout(t, 500)); return o; }, hedef);
assert.deepEqual(ag, { fetch: 'engel', xhr: 'engel', ws: 'engel', resim: 'engel' }); assert.deepEqual(gelen, []); casus.s.close(); tamam('internet açıkken de sayfa dışarı istek yapamaz (fetch, XHR, WebSocket, resim, beacon)');
// İnternetsiz
await p.waitForTimeout(400); const once = istek.length; await c.setOffline(true); s.closeAllConnections(); s.close(); await bekle();
await p.goto(kok); await bekle(600); assert.equal(await p.locator('.liste .satir').count(), 2); await p.getByText('Örnek İki').click(); await bekle(); await ac('throw_hits'); assert.equal(await p.locator('dialog .bolumlu button').count(), 3); await dg('Kapat').click(); await bekle();
await p.goto(kok + '#okuyucu'); await bekle(); await p.getByText('ornek', { exact: true }).click(); await p.waitForSelector('.oku canvas'); await p.waitForTimeout(400); assert.match(await p.getByLabel('Sayfaya git').innerText(), /^7 /); tamam('internet ve sunucu yokken uygulama ve PDF açılır'); assert.equal(istek.length, once);
const g = hata.filter((h) => !/Content Security Policy|Failed to load resource|Refused to connect|127\.0\.0\.1/.test(h)); assert.deepEqual(g, []); tamam('konsolda hata yok');
await b.close(); console.log(`${n} denetim geçti; sunucuya giden istekler: ${[...new Set(istek)].length} dosya`);
