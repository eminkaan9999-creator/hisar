// Sahte Unit CamS3 (Node tarafında çalışır): fabrika yazılımının (m5stack/UnitCamS3-UserDemo, firmware/src/apis/camera/api_cam.cpp)
// HTTP arayüzünü taklit eder.
//   GET /api/v1/stream   multipart/x-mixed-replace;boundary=123456789000000000000987654321 (ilk parçada sınır satırı yok,
//                        sonrakilerde "\r\n--SINIR\r\n"; her parçada Content-Type ve Content-Length), parçalı aktarım
//   GET /api/v1/capture  tek JPEG
//   GET /api/v1/status   kamera ayarları (JSON)
//   GET /api/v1/control?var=..&val=..   ayar değiştirme
// Hepsinde Access-Control-Allow-Origin: * (fabrika yazılımındaki gibi). Kareler testten verilir (tarayıcıda çizilmiş JPEG'ler):
// taban kare ve belli zaman aralıklarında gösterilecek "lazer noktalı" kareler. Gerçek kameradaki gibi aynı anda tek akış.
// akisYok = true: akış isteğine yanıt başlığı gider, gövde hiç veri vermeden kesilir. iPhone'un tarayıcı motorunun (WebKit)
// bu akışı fetch'e okutmamasının taklidi: uygulama kareleri tek tek (/api/v1/capture) almaya geçmeli. tekKare: verilen tek kare sayısı.
'use strict';
const http = require('http');
const SINIR = '123456789000000000000987654321';

function cams3({ port, fps = 12, host = '127.0.0.1', gecikme = 100 } = {}) {
  const C = { port, fps, gecikme, taban: null, noktalar: [], istek: [], kontrol: [], ayar: { framesize: 8, quality: 16, vflip: 1, hmirror: 1 }, akis: 0, kare: 0, tekKare: 0, kapali: false, uzunlukYok: false, akisYok: false, soketler: new Set(), akislar: new Set() };
  const cors = { 'Access-Control-Allow-Origin': '*' };
  // şimdiki kare: zamanı gelen nokta karesi varsa o, yoksa taban. Gerçek kameradaki gibi görüntü 'gecikme' ms geriden gelir
  // (çekim, JPEG sıkıştırma, Wi-Fi): t anında gönderilen kare t − gecikme anını gösterir.
  C.simdi = () => { const t = Date.now() - C.gecikme; for (const n of C.noktalar) if (t >= n.t0 && t < n.t1) return n.jpg; return C.taban; };
  // t0..t1 (Date.now() zamanı) arasında bu kare gösterilir
  C.nokta = (t0, t1, jpg) => { C.noktalar.push({ t0, t1, jpg }); if (C.noktalar.length > 200) C.noktalar.shift(); };
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'); C.istek.push(q.method + ' ' + u.pathname + u.search);
    if (C.kapali) { q.socket.destroy(); return; }
    if (u.pathname === '/api/v1/stream') {
      r.writeHead(200, Object.assign({ 'Content-Type': 'multipart/x-mixed-replace;boundary=' + SINIR, 'Connection': 'close' }, cors));
      if (C.akisYok) { r.flushHeaders(); setTimeout(() => q.socket.destroy(), 40); return; }
      C.akis++; let ilk = true; const a = { r };
      const yaz = () => { const j = C.simdi(); if (!j || r.destroyed) return;
        const bas = (ilk ? '' : '\r\n--' + SINIR + '\r\n') + 'Content-Type: image/jpeg\r\n' + (C.uzunlukYok ? '' : 'Content-Length: ' + j.length + '\r\n') + '\r\n';
        ilk = false; C.kare++;
        // gerçek cihazdaki gibi parça parça: başlık ile görüntünün başı bir yazmada, kalanı ayrı yazmalarda
        const k = Math.min(j.length, 1400 - bas.length); r.write(Buffer.concat([Buffer.from(bas, 'latin1'), j.subarray(0, k)]));
        for (let i = k; i < j.length; i += 5744) r.write(j.subarray(i, Math.min(j.length, i + 5744))); };
      a.t = setInterval(yaz, Math.max(5, Math.round(1000 / C.fps))); yaz(); C.akislar.add(a);
      const bitir = () => { clearInterval(a.t); C.akislar.delete(a); }; r.on('close', bitir); q.on('close', bitir);
      return;
    }
    if (u.pathname === '/api/v1/capture') { const j = C.simdi(); if (!j) { r.writeHead(501, cors); r.end(); return; } C.tekKare++; r.writeHead(200, Object.assign({ 'Content-Type': 'image/jpeg', 'Content-Length': j.length }, cors)); r.end(j); return; }
    if (u.pathname === '/api/v1/status') { r.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, cors)); r.end(JSON.stringify(C.ayar)); return; }
    if (u.pathname === '/api/v1/control') { const v = u.searchParams.get('var'), val = u.searchParams.get('val');
      if (!v || val == null) { r.writeHead(404, cors); r.end(); return; } C.ayar[v] = +val; C.kontrol.push([v, +val]); r.writeHead(200, cors); r.end(); return; }
    r.writeHead(404, cors); r.end();
  });
  srv.on('connection', s => { C.soketler.add(s); s.on('close', () => C.soketler.delete(s)); });
  // bağlantıyı kes (kamera kapandı, Wi-Fi koptu): açık soketler düşer; kapali = true ise yeni bağlantılar da reddedilir
  C.kes = kapali => { C.kapali = !!kapali; for (const a of C.akislar) clearInterval(a.t); C.akislar.clear(); for (const s of C.soketler) s.destroy(); };
  C.ac = () => { C.kapali = false; };
  C.kapat = () => new Promise(res => { C.kes(true); srv.close(() => res()); });
  return new Promise(res => srv.listen(port, host, () => { C.srv = srv; res(C); }));
}

// Tarayıcıda çalışır (page.evaluate ile): 640×480 sahne (duvar, akıllı hedef eğik bakışla) ve istenen yerlerde lazer noktalı kopyaları.
// noktalar: [{ad, mm:[x,y]}]; döner: {taban, nokta:{ad: base64}, kose}. Hedef uygulamanın kendi çizimiyle (akhCiz) çizilir.
function sahneCiz(noktalar, secenek) {
  const h = window.__hisar, o = secenek || {}, W = o.W || 640, H = o.H || 480, cx = W / 2, cy = H / 2;
  const kose = o.kose || [[-128, -186], [138, -180], [-136, 192], [131, 187]];        // kağıdın köşeleri (merkeze göre piksel): hafif eğik bakış
  const Hm = h.akhHom([[0, 0], [210, 0], [0, 297], [210, 297]], kose), f = q => { const r = h.akhUyg(Hm, q); return [cx + r[0], cy + r[1]]; };
  const ciz = nokta => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = 'rgb(112,108,98)'; g.fillRect(0, 0, W, H);                                 // duvar
    g.fillStyle = 'rgb(92,86,78)'; for (let i = 0; i < 9; i++) g.fillRect((i * 131) % W, 30 + ((i * 97) % (H - 60)), 46, 12);   // lekeler
    g.fillStyle = 'rgb(34,34,36)'; g.fillRect(cx - 190, cy - 225, 380, 450);                 // koyu pano
    h.akhCiz(g, f, Math.hypot(kose[2][0] - kose[0][0], kose[2][1] - kose[0][1]) / 297, { kagit: 'rgb(236,234,226)' });
    if (nokta) { const [x, y] = f(nokta), r = g.createRadialGradient(x, y, 0, x, y, 5);
      r.addColorStop(0, 'rgba(255,235,230,1)'); r.addColorStop(0.35, 'rgba(255,60,40,1)'); r.addColorStop(0.75, 'rgba(230,30,20,0.6)'); r.addColorStop(1, 'rgba(230,30,20,0)');
      g.fillStyle = r; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    return c.toDataURL('image/jpeg', 0.82).split(',')[1]; };
  const nokta = {}; for (const n of noktalar || []) nokta[n.ad] = ciz(n.mm);
  return { taban: ciz(null), nokta, kose };
}

module.exports = { cams3, sahneCiz, SINIR };
