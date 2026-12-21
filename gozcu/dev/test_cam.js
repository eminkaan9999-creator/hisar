const { Motion } = require('../cam.js');
const W = 960, H = 540; let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
function frame(dot, shift, flock) {
  const g = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = Math.max(0, Math.min(255, 150 + 60 * (y + (shift || 0)) / H + ((x + (shift || 0)) % 97 < 3 ? 25 : 0) + (rnd() * 6 - 3)));
  if (dot) for (let y = 0; y < dot.s; y++) for (let x = 0; x < dot.s; x++) g[(Math.round(dot.y) + y) * W + Math.round(dot.x) + x] = dot.v;
  if (flock) for (const p of flock) g[Math.round(p.y) * W + Math.round(p.x)] = 60;
  return g;
}
let fail = 0; const ok = (c, m) => { console.log((c ? 'geçti  ' : 'HATA   ') + m); if (!c) fail++; };
function run(make, n) { const m = new Motion(W, H); let last, max = 0, moved = 0; const t0 = Date.now(); for (let i = 0; i < n; i++) { last = m.update(make(i), i / 6); max = Math.max(max, last.tracks.length); if (last.moved) moved++; } return { last, max, moved, ms: (Date.now() - t0) / n }; }
let r = run(i => frame(null), 40); ok(r.max === 0 && r.moved === 0, `boş gökyüzü: iz yok (kare başına ${r.ms.toFixed(1)} ms)`);
r = run(i => frame({ x: 100 + i * 9, y: 200 + 0.5 * i, s: 3, v: 70 }), 40); ok(r.last.tracks.length === 1 && r.max === 1, `3 piksellik koyu nokta düz ilerliyor: 1 iz (bulunan ${r.last.tracks.length})`);
r = run(i => frame({ x: 100 + i * 4, y: 300 - i * 2, s: 2, v: 250 }), 40); ok(r.last.tracks.length === 1, `2 piksellik parlak nokta (gece ışığı): 1 iz (bulunan ${r.last.tracks.length})`);
r = run(i => frame({ x: 400 + 3 * Math.sin(i * 2.1), y: 250 + 3 * Math.cos(i * 1.7), s: 4, v: 70 }), 40); ok(r.max === 0, `yerinde titreyen cisim (yaprak): iz yok (bulunan ${r.max})`);
r = run(i => frame(null, i * 4), 20); ok(r.moved > 10 && r.max === 0, `kamera oynuyor: ölçüm yapılmaz (${r.moved} karede)`);
r = run(i => frame({ x: 500, y: 250, s: 3, v: 70 }), 40); ok(r.max === 0, 'duran nokta: iz yok');
console.log(fail ? fail + ' HATA' : 'kamera: hepsi geçti'); process.exit(fail ? 1 : 0);
