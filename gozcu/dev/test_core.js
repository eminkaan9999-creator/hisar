// Çekirdeği yapay seslerle sınar. Çalıştır: node gozcu/dev/test_core.js
const Core = require('../core.js'), Synth = require('../synth.js');
const fs = +(process.argv[2] || 48000);
let fail = 0;
function ok(c, msg) { if (!c) { fail++; console.log('   HATA: ' + msg); } }

function run(key, over, o) {
  o = o || {};
  const sc = new Synth.Scenario(key, fs, o.seed || 4242, over), det = new Core.Detector(fs, { calibSec: o.calib || 3, sens: o.sens });
  const evs = []; let cur = null, frames = [], nT = 0, nM = 0, n = 0;
  while (sc.t < sc.dur) {
    for (const r of det.push(sc.next(4096))) {
      n++; if (r.fr.tonal.valid) nT++; if (r.fr.mod.valid) nM++;
      frames.push(r.fr);
      if (r.st.ev && r.st.ev !== cur) { cur = r.st.ev; evs.push({ ev: cur, at: r.fr.t }); }
      if (r.st.closed) cur = null;
    }
  }
  return { evs, frames, det, tonal: nT / n, mod: nM / n };
}
function show(name, r) {
  const e = r.evs.map(x => `${x.ev.cls} güven ${x.ev.conf.toFixed(2)} ilk ${x.at.toFixed(1)} sn süre ${x.ev.dur.toFixed(1)} sn f0 ${x.ev.f0 ? x.ev.f0.toFixed(0) : '-'} vuruş ${x.ev.modF ? x.ev.modF.toFixed(1) : '-'}`).join(' | ') || 'olay yok';
  console.log(`${name.padEnd(34)} ton %${(100 * r.tonal).toFixed(0).padStart(3)} vuruş %${(100 * r.mod).toFixed(0).padStart(3)}  ->  ${e}`);
}

console.log(`örnekleme ${fs} Hz\n--- 1) tür tanıma ---`);
let r;
r = run('yabanci'); show('yabancı dron (208 Hz)', r); ok(r.evs.length === 1 && r.evs[0].ev.cls === 'dron' && r.evs[0].ev.conf >= 0.6, 'dron yüksek güvenle tanınmalı'); ok(r.evs[0] && Math.abs(r.evs[0].ev.f0 - 208) < 12, 'f0 yaklaşık 208 olmalı');
const yab = r;
r = run('bizim'); show('bizim dron (171 Hz)', r); ok(r.evs.length === 1 && r.evs[0].ev.cls === 'dron', 'dron tanınmalı'); const biz = r;
r = run('fpv'); show('FPV (540 Hz, gaz oynuyor)', r); ok(r.evs.length >= 1 && r.evs[0].ev.cls === 'dron', 'FPV dron olarak tanınmalı'); const fpv = r;
r = run('heli'); show('helikopter (17,2 Hz pal)', r); ok(r.evs.length === 1 && r.evs[0].ev.cls === 'heli', 'helikopter tanınmalı'); ok(r.evs[0] && Math.abs(r.evs[0].ev.modF - 17.2) < 1, 'pal vuruşu 17,2 Hz olmalı'); const heli = r;
r = run('iha'); show('pervaneli (92 Hz)', r); ok(r.evs.length === 1 && r.evs[0].ev.cls === 'motor', 'pervaneli motor sınıfına girmeli');
r = run('jet'); show('jet', r); ok(r.evs.length === 1 && r.evs[0].ev.cls === 'jet', 'jet tanınmalı');

console.log('--- 2) alarm vermemesi gerekenler ---');
r = run('sessiz', { dur: 120 }); show('yalnız ortam, 2 dk', r); ok(r.evs.length === 0, 'ortamda olay olmamalı');
r = run('konusma', { dur: 90 }); show('konuşma, 90 sn', r); ok(r.evs.length === 0, 'konuşmada olay olmamalı');
r = run('konusma', { dur: 90, o: { f0: 230 } }, { seed: 9 }); show('ince sesli konuşma, 90 sn', r); ok(r.evs.length === 0, 'ince sesli konuşmada olay olmamalı');
r = run('ruzgar', { dur: 90 }); show('rüzgâr, 90 sn', r); ok(r.evs.length === 0, 'rüzgârda olay olmamalı');
r = run('motor', { dur: 60, t0: 0 }); show('jeneratör baştan beri çalışıyor', r); ok(r.evs.length === 0, 'baştan beri çalışan jeneratör ortam sayılmalı');
r = run('motor', { dur: 40, t0: 8 }); show('araç sonradan çalıştı', r); ok(r.evs.every(x => x.ev.cls !== 'dron' && x.ev.conf < 0.6), 'araç sesi kırmızı alarm olmamalı');
r = run('motor', { dur: 200, t0: 8 }); show('araç 3 dk çalışıyor', r); { const lastEv = r.evs[r.evs.length - 1]; ok(!lastEv || lastEv.at < 150, 'sabit araç sesi 2,5 dakikadan önce ortam sayılmalı'); ok(r.evs.every(x => x.ev.conf < 0.6), 'araç sesi kırmızı alarm olmamalı'); }

console.log('--- 3) jeneratör çalışırken dron ---');
{
  const a = new Synth.Scenario('motor', fs, 5, { dur: 40, t0: 0 }), b = new Synth.Scenario('yabanci', fs, 6, { dur: 40, t0: 12, tp: 24, amb: 0 }), det = new Core.Detector(fs, { calibSec: 6 });
  let got = null;
  while (a.t < 40) { const x = a.next(4096), y = b.next(4096); for (let i = 0; i < 4096; i++) x[i] += y[i]; for (const q of det.push(x)) if (q.st.ev && !got) got = { cls: q.st.ev.cls, at: q.fr.t }; }
  console.log('   ' + (got ? `${got.cls}, ${got.at.toFixed(1)}. saniyede` : 'olay yok')); ok(got && got.cls === 'dron', 'jeneratör varken dron tanınmalı');
}

console.log('--- 3b) zor durumlar ---');
r = run('fpv', { o: { f0: 540, seed: 23, agg: 0.3, slope: 0.7 } }); show('FPV, gaz sert oynuyor (±%30)', r);
r = run('yabanci', { o: { f0: 208, seed: 11, spread: 0.08 } }); show('ileri uçuş: rotorlar ±%8 farklı', r); ok(r.evs.length && r.evs[0].ev.cls === 'dron', 'rotor hızları farklıyken de dron tanınmalı');
r = run('yabanci', { o: { f0: 320, seed: 31 } }); show('küçük dron (320 Hz)', r); ok(r.evs.length === 1 && r.evs[0].ev.cls === 'dron', 'küçük dron tanınmalı');
r = run('heli', { o: { bpf: 10.8, tail: 55.1 } }); show('2 palli helikopter (10,8 Hz)', r); ok(r.evs.length && r.evs[0].ev.cls === 'heli', '2 palli helikopter tanınmalı');
{ // konuşma sürerken dron
  const a = new Synth.Scenario('konusma', fs, 5, { dur: 40, t0: 0 }), b = new Synth.Scenario('yabanci', fs, 6, { dur: 40, t0: 12, tp: 24, amb: 0 }), det = new Core.Detector(fs, { calibSec: 3 });
  let got = null;
  while (a.t < 40) { const x = a.next(4096), y = b.next(4096); for (let i = 0; i < 4096; i++) x[i] += y[i]; for (const q of det.push(x)) if (q.st.ev && !got) got = { cls: q.st.ev.cls, at: q.fr.t, conf: q.st.ev.conf }; }
  console.log('   yanında konuşulurken dron: ' + (got ? `${got.cls}, ${got.at.toFixed(1)}. saniyede (dron 12. saniyede başladı), güven ${got.conf.toFixed(2)}` : 'duyulmadı')); ok(got && got.cls === 'dron' && got.at > 12, 'konuşma sürerken dron tanınmalı');
}
console.log('--- 3c) alarm sesi çalarken (her 2,5 sn\'de 0,7 sn kör) olay kopmamalı ---');
for (const key of ['yabanci', 'heli']) {
  const sc = new Synth.Scenario(key, fs, 4242), det = new Core.Detector(fs, { calibSec: 3 }); let n = 0, first = null, cur = null, last = 0;
  while (sc.t < sc.dur) { const skip = first != null && ((sc.t - first) % 2.5) < 0.7; for (const q of det.push(sc.next(4096), skip)) { if (q.st.ev && q.st.ev !== cur) { cur = q.st.ev; n++; if (first == null) first = sc.t; } if (q.st.ev) last = q.fr.t; if (q.st.closed) cur = null; } }
  console.log(`   ${key}: ${n} olay, ${first.toFixed(1)}–${last.toFixed(1)} sn`); ok(n === 1 && last > 22, key + ': alarm sırasında olay tek parça kalmalı');
}
console.log('--- 4) duyarlık: sabit duran dron, ortam gürültüsüne göre düzey ---');
for (const db of [6, 0, -6, -10, -14, -18]) {
  const peak = 0.004 * Math.pow(10, db / 20);
  r = run('yabanci', { steady: true, peak, dur: 22 });
  console.log(`   dron ortamdan ${String(db).padStart(3)} dB: ` + (r.evs.length ? `${r.evs[0].ev.cls} güven ${r.evs[0].ev.conf.toFixed(2)} (${(r.evs[0].at - 4).toFixed(1)} sn gecikme)` : 'duyulmadı') + `, ton %${(100 * r.tonal).toFixed(0)}`);
  if (db >= -6) ok(r.evs.length && r.evs[0].ev.cls === 'dron', `ortamdan ${db} dB dron duyulmalı`);
}

console.log('--- 5) kayıtlı ses ve karar ---');
{
  // "kayıt": bizim dronun yakın geçişindeki çerçevelerden imza
  const sig = Core.sigFromFrames(biz.frames.filter(f => f.t > 11 && f.t < 19));
  console.log('   imza:', JSON.stringify(sig));
  ok(sig && sig.cls === 'dron', 'bizim dronun imzası çıkmalı');
  const evB = biz.evs[0].ev, evY = yab.evs[0].ev, evF = fpv.evs[0].ev, evH = heli.evs[0].ev, now = 1000;
  const sB = Core.matchSig(sig, evB), sY = Core.matchSig(sig, evY), sF = Core.matchSig(sig, evF);
  console.log(`   benzerlik: bizim ${sB.toFixed(2)}, yabancı 208 Hz ${sY.toFixed(2)}, FPV ${sF.toFixed(2)}`);
  ok(sB >= 0.75, 'kendi imzasıyla eşleşmeli'); ok(sY < 0.75 && sF < 0.75, 'başka dronla eşleşmemeli');
  const fly = [{ name: 'Uçangöz-1', type: 'dron', sig, flyUntil: now + 1 }], reg = [{ name: 'Uçangöz-1', type: 'dron', sig, flyUntil: 0 }], noSig = [{ name: 'Uçangöz-2', type: 'dron', sig: null, flyUntil: now + 1 }];
  const d = (ev, l) => { const x = Core.decide(ev, l, now); return x.status + (x.who ? ':' + x.who : '') + '/' + x.why; };
  const rows = [['bizim dron, bildirimli', d(evB, fly), 'bizim'], ['bizim dron, bildirimsiz', d(evB, reg), 'dogrula'], ['yabancı dron, bizimki uçuşta', d(evY, fly), 'yabanci'], ['yabancı dron, kayıt yok', d(evY, []), 'yabanci'],
    ['yabancı dron, imzasız bizimki uçuşta', d(evY, noSig), 'bizim'], ['helikopter, dron uçuşta', d(evH, fly), null], ['FPV, bizimki uçuşta', d(evF, fly), 'yabanci']];
  for (const [n, v, want] of rows) { console.log(`   ${n.padEnd(38)} -> ${v}`); if (want) ok(v.startsWith(want), `${n}: ${want} beklenirdi`); }
  ok(!d(evH, fly).startsWith('bizim'), 'helikopter dron bildirimiyle bizim sayılmamalı');
}
console.log(fail ? `\n${fail} HATA` : '\nhepsi geçti');
process.exit(fail ? 1 : 0);
