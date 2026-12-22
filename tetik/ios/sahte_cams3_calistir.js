// iPhone simülatör testi için sahte Unit CamS3 (sim_test.sh, 8. adım). Testlerdeki sahte kameranın (tetik/test/sahte_cams3.js)
// aynısı bu makinede 127.0.0.1:<kapı> üzerinde çalışır; simülatördeki uygulama ona bağlanır.
// Gösterilecek kareyi uygulamanın kendisi çizer ve <kapı+1>/taban adresine base64 JPEG olarak gönderir (düz metin: ön istek gerekmez).
// Kullanım: node sahte_cams3_calistir.js <kapı> <durum dosyası>
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { cams3 } = require(path.join(__dirname, '..', 'test', 'sahte_cams3.js'));
(async () => {
  const port = +process.argv[2] || 8765, durum = process.argv[3];
  const cam = await cams3({ port, fps: 12, host: '127.0.0.1' });
  http.createServer((q, r) => {
    const cors = { 'Access-Control-Allow-Origin': '*' };
    if (q.method !== 'POST' || q.url !== '/taban') { r.writeHead(404, cors); r.end(); return; }
    const p = []; q.on('data', d => p.push(d)); q.on('end', () => { const j = Buffer.from(Buffer.concat(p).toString('latin1'), 'base64');
      if (j.length > 100 && j[0] === 0xFF && j[1] === 0xD8) { cam.taban = j; r.writeHead(200, cors); r.end('tamam ' + j.length); console.log('taban kare alındı: ' + j.length + ' bayt'); }
      else { r.writeHead(400, cors); r.end('JPEG değil'); } });
  }).listen(port + 1, '127.0.0.1');
  const say = () => { const o = {}; for (const x of cam.istek) { const k = x.replace(/\?.*$/, ''); o[k] = (o[k] || 0) + 1; } return o; };
  if (durum) setInterval(() => { try { fs.writeFileSync(durum, JSON.stringify({ istek: say(), tekKare: cam.tekKare, akis: cam.akis, kare: cam.kare })); } catch (e) {} }, 500);
  console.log('sahte CamS3 hazır: 127.0.0.1:' + port + ' (kare gönderme: ' + (port + 1) + ')');
})();
