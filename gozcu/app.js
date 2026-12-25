/* Hisar Gözcü – arayüz ve akış. Çözümleme core.js'te, yapay sesler synth.js'te, kamera cam.js'te. */
{
'use strict';
const Core = self.GozcuCore, Synth = self.GozcuSynth, Cam = self.GozcuCam;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const tr = n => String(n).replace('.', ',');

// ---------- kalıcı durum ----------
const KEY = 'hisar-gozcu-v1';
const S = { air: [], ev: [], set: { yer: '', sens: 1, ses: true }, seq: 1 };
function load(d) {
  let o = d && Array.isArray(d.air) ? d : null;
  if (!o) try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { o = null; }
  if (o && Array.isArray(o.air)) { S.air = o.air; S.ev = o.ev || []; Object.assign(S.set, o.set || {}); S.seq = o.seq || 1; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { S.ev.forEach((x, i) => { if (i > 1) delete x.img; }); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e2) { /* depolama yoksa oturum boyunca bellekte kalır */ } }
}

// ---------- sabitler ----------
const TIP = { dron: 'Uçan Göz', fpv: 'Gözü Kara', iha: 'Sabit kanatlı İHA / pervaneli uçak', heli: 'Helikopter', jet: 'Jet' };
const DURUM = { bizim: 'Bizim', dogrula: 'Doğrula', yabanci: 'Yabancı' };
const AY = ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'], AYK = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
function clsAd(ev) { return ev.cls === 'dron' ? (ev.f0 >= 380 ? 'Gözü Kara ya da küçük Uçan Göz' : 'Uçan Göz') : ev.cls === 'heli' ? 'Helikopter' : ev.cls === 'motor' ? 'Pervaneli uçak ya da motor sesi' : 'Jet ya da uzak gürleme'; }
const SVG = {
  dron: '<svg viewBox="0 0 120 80" role="img" aria-label="Uçan Göz, üstten"><path d="M38 20 82 60M82 20 38 60" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><g fill="currentColor"><rect x="50" y="26" width="20" height="28" rx="7"/><rect x="55" y="17" width="10" height="11" rx="3"/></g><g fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="1.5"><circle cx="38" cy="20" r="15"/><circle cx="82" cy="20" r="15"/><circle cx="38" cy="60" r="15"/><circle cx="82" cy="60" r="15"/></g></svg>',
  fpv: '<svg viewBox="0 0 120 80" role="img" aria-label="Gözü Kara, üstten"><path d="M46 26 74 54M74 26 46 54" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><g fill="currentColor"><rect x="53" y="24" width="14" height="32" rx="3"/><rect x="54" y="13" width="12" height="11" rx="2"/><circle cx="60" cy="73" r="3.5"/></g><path d="M60 56v15" stroke="currentColor" stroke-width="2.5"/><g fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="1.5"><circle cx="46" cy="26" r="10"/><circle cx="74" cy="26" r="10"/><circle cx="46" cy="54" r="10"/><circle cx="74" cy="54" r="10"/></g></svg>',
  iha: '<svg viewBox="0 0 120 80" role="img" aria-label="Sabit kanatlı İHA, üstten"><g fill="currentColor"><path d="M6 33Q60 25 114 33v6Q60 33 6 39z"/><path d="M60 6q6 5 6 17v26q0 6-6 8-6-2-6-8V23q0-12 6-17z"/><path d="M40 66h40v5H40z"/></g><path d="M46 36v32M74 36v32" stroke="currentColor" stroke-width="3"/><ellipse cx="60" cy="59" rx="11" ry="2.6" fill="currentColor" fill-opacity=".35" stroke="currentColor"/></svg>',
  heli: '<svg viewBox="0 0 120 80" role="img" aria-label="Helikopter, yandan"><g fill="currentColor"><path d="M20 46q0-15 22-15h14q11 0 17 9l33 4v5l-35 3q-6 9-19 9H40q-20 0-20-15z"/><rect x="48" y="23" width="7" height="9"/></g><path d="M6 22h100" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M32 68h46M42 61v7M66 61v7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="106" cy="44" r="9" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="1.5"/></svg>',
  jet: '<svg viewBox="0 0 120 80" role="img" aria-label="Jet, üstten"><g fill="currentColor"><path d="M60 3q5 9 5 23v38l-5 9-5-9V26q0-14 5-23z"/><path d="M56 32 16 58v7l40-11zM64 32l40 26v7L64 54z"/><path d="M56 61 40 72v5l16-5zM64 61l16 11v5l-16-5z"/></g></svg>'
};
const TUR = [
  { k: 'dron', gor: 'Üstten', ses: ['multi', { f0: 190, seed: 11 }], ip: ['Arı vızıltısı gibi kesintisiz', 'Havada asılı kalır, yerinde döner, yavaş ilerler', 'Dört ya da daha çok pervane, altta kamera'] },
  { k: 'fpv', gor: 'Üstten', ses: ['multi', { f0: 560, seed: 23, agg: 0.25, slope: 0.7 }], ip: ['Tiz, gaza göre inip çıkan motor çığlığı', 'Çok hızlı ve alçaktan gelir, ani yön değiştirir', 'Küçük gövde, önde kamera, gövdeye bağlı yük'] },
  { k: 'iha', gor: 'Üstten', ses: ['prop', {}], ip: ['Motosiklet gibi düz, kalın motor sesi', 'Asılı kalamaz; düz gider ya da daire çizer', 'Uzun düz kanat, çoğunda pervane arkada'] },
  { k: 'heli', gor: 'Yandan', ses: ['heli', {}], ip: ['Düzenli "pat pat" pal vuruşu', 'Asılı kalabilir, yavaş dönebilir', 'Üstte büyük rotor, kuyrukta küçük rotor'] },
  { k: 'jet', gor: 'Üstten', ses: ['jet', {}], ip: ['Tonsuz gürleme, uzaktan uğultu', 'Çok hızlıdır; ses uçağın gerisinden gelir', 'Geriye çekik kanat, pervane yok'] }
];
const SIM = ['yabanci', 'bizim', 'benzer', 'fpv', 'heli', 'iha', 'jet', 'konusma'];

// ---------- çalışma durumu ----------
const R = { mode: 'off', ctx: null, det: null, cur: null, sim: null, simAir: [], rec: null, skipUntil: 0, beepT: 0, cam: null, wake: null, nodes: null, stream: null, smp: null };
const airList = () => R.mode === 'sim' ? S.air.concat(R.simAir) : S.air;
const flying = now => airList().filter(a => a.flyUntil > now);

// ---------- durum alanı ----------
let stKey = '';
const mmss = s => pad2(Math.floor(s / 60)) + ':' + pad2(Math.floor(s % 60));
function lamp() { const m = $('mode'), k = R.cur ? R.cur.status : ''; m.className = 'lamp' + (R.mode !== 'off' ? ' on' : '') + (k ? ' ' + k : ''); m.textContent = R.mode === 'off' ? 'Kapalı' : R.mode === 'sim' ? 'Benzetim' : 'Dinliyor'; }
function setStatus(kind, small, big, sub) {
  const k = kind + '|' + small + '|' + big + '|' + sub;
  if (k !== stKey) { stKey = k; $('st').className = 'st pad ' + kind; $('stSmall').textContent = small; $('stBig').textContent = big; $('stSub').textContent = sub; }
  lamp();
}
function roClear() { ['roF0', 'roConf', 'roDur', 'roTr'].forEach(i => { $(i).textContent = '—'; }); }
function idle(msg) { setStatus('off', msg || 'Dinleme kapalı', 'Beklemede', 'Cihazı açık alana, konuşma ve araç gürültüsünden uzağa yerleştirip nöbeti başlatın.'); roClear(); $('roLev').textContent = '—'; $('lvlBar').style.width = '0'; }
function showStatus(c) {
  if (c.status === 'bizim') setStatus('bizim', c.why === 'elle' ? 'Nöbetçi bildirdi' : 'Uçuş bildirimli', 'Bizim', c.who + ' · ' + c.label);
  else if (c.status === 'yabanci') setStatus('yabanci', 'Kayıtlı ve bildirimli değil', 'Yabancı', c.label);
  else if (c.why === 'bildirimsiz') setStatus('dogrula', 'Uçuş bildirimi yok', 'Doğrula', 'Sesi ' + c.who + ' kaydına benziyor. Gözle doğrulayın.');
  else setStatus('dogrula', 'Kesin değil', 'Doğrula', c.label + ' olabilir. Gözle doğrulayın.');
  $('roF0').textContent = c.cls === 'heli' ? tr(c.modF.toFixed(1)) + ' Hz pal' : c.f0 ? Math.round(c.f0) + ' Hz' : 'Tonsuz';
  $('roConf').textContent = '%' + Math.round(100 * c.conf);
  $('roDur').textContent = mmss(c.dur);
  $('roTr').textContent = c.trend > 0 ? 'Yaklaşıyor' : c.trend < 0 ? 'Uzaklaşıyor' : 'Sabit';
}

// ---------- spektrum ekranı ----------
const sc = $('scope'), sx = sc.getContext('2d');
let SW = 0, SH = 0;
const RAMP = (() => { const st = [[6, 9, 11], [13, 40, 56], [32, 108, 126], [150, 204, 186], [246, 243, 214]], out = []; for (let i = 0; i < 64; i++) { const x = i / 63 * 4, a = Math.min(3, Math.floor(x)), f = x - a; out.push('rgb(' + [0, 1, 2].map(q => Math.round(st[a][q] + (st[a + 1][q] - st[a][q]) * f)).join(',') + ')'); } return out; })();
function sizeScope() { const w = sc.clientWidth, h = sc.clientHeight, d = Math.min(2, self.devicePixelRatio || 1); if (!w || !h || (Math.round(w * d) === SW && Math.round(h * d) === SH)) return; SW = Math.round(w * d); SH = Math.round(h * d); sc.width = SW; sc.height = SH; sx.fillStyle = RAMP[0]; sx.fillRect(0, 0, SW, SH); }
const scopeRO = new ResizeObserver(sizeScope); scopeRO.observe(sc);
const FQL = Math.log(60), FQS = Math.log(8000) - FQL;
$('scWrap').insertAdjacentHTML('beforeend', [[5000, '5 k'], [2000, '2 k'], [1000, '1 k'], [500, '500'], [200, '200'], [100, '100']].map(t => '<i class="tick" style="top:' + (100 * (1 - (Math.log(t[0]) - FQL) / FQS)).toFixed(1) + '%"><span>' + t[1] + '</span></i>').join(''));
function drawScope(fr) {
  if (!SW) return;
  const step = Math.max(2, Math.round(SW / 320)), n = fr.disp.length, bh = SH / n;
  sx.drawImage(sc, -step, 0);
  for (let j = 0; j < n; j++) { sx.fillStyle = RAMP[fr.disp[j] >> 2]; sx.fillRect(SW - step, Math.floor(SH - (j + 1) * bh), step, Math.ceil(bh) + 1); }
  if (fr.tonal.valid && R.cur) {
    sx.fillStyle = R.cur.status === 'yabanci' ? '#e0474c' : R.cur.status === 'bizim' ? '#ffffff' : '#e6c548';
    for (let h = 1; h <= 16; h++) { const f = h * fr.tonal.f0; if (f > 7900) break; sx.fillRect(SW - step, Math.round(SH * (1 - (Math.log(f) - FQL) / FQS)) - 1, step, 2); }
  }
}

// ---------- ses: mikrofon, benzetim, alarm ----------
function audio() { const AC = self.AudioContext || self.webkitAudioContext; if (!AC) return null; try { R.ctx = R.ctx || new AC(); R.ctx.resume(); } catch (e) { R.ctx = null; } return R.ctx; }
async function wake() { try { if (navigator.wakeLock) R.wake = await navigator.wakeLock.request('screen'); } catch (e) { /* ekran kilidi engellenemedi */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && R.mode !== 'off') wake(); });

function feed(buf, skip) { if (!R.det) return; const out = R.det.push(buf, skip); for (let i = 0; i < out.length; i++) onResult(out[i]); }

async function startMic() {
  stopAll(true);
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !audio()) return micFail();
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* yalnız iOS */ }
  setStatus('off', 'Mikrofon', 'İzin bekleniyor', 'Mikrofon izni verin.');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }, video: false }); }
  catch (e) { return micFail(); }
  try {
    await R.ctx.resume();
    const src = R.ctx.createMediaStreamSource(stream), proc = R.ctx.createScriptProcessor(4096, 1, 1), z = R.ctx.createGain();
    z.gain.value = 0; src.connect(proc); proc.connect(z); z.connect(R.ctx.destination);
    R.det = new Core.Detector(R.ctx.sampleRate, { calibSec: 8, sens: S.set.sens });
    proc.onaudioprocess = e => { if (R.mode === 'mic') feed(e.inputBuffer.getChannelData(0), performance.now() < R.skipUntil); };
    R.stream = stream; R.nodes = [src, proc, z]; R.mode = 'mic'; wake(); renderNobet();
  } catch (e) { stream.getTracks().forEach(t => t.stop()); micFail(); }
}
function micFail() { R.mode = 'off'; setStatus('off', 'Mikrofon açılamadı', 'Dinlenemiyor', 'Mikrofon izni yok ya da bu ekranda kullanılamıyor. Benzetim kullanılabilir.'); renderNobet(); }

function ownSig(fs) {
  if (R.ownSig && R.ownFs === fs) return R.ownSig;
  const s = new Synth.Scenario('bizim', fs, 77, { steady: true, peak: 0.03, t0: 2.5, dur: 9 }), d = new Core.Detector(fs, { calibSec: 2 }), fr = [];
  while (s.t < s.dur) for (const r of d.push(s.next(4096))) if (r.fr.t > 4.5) fr.push(r.fr);
  R.ownSig = Core.sigFromFrames(fr); R.ownFs = fs; return R.ownSig;
}
function startSim(key) {
  stopAll(true); audio();
  const fs = R.ctx ? R.ctx.sampleRate : 48000, cfg = Synth.SCN[key];
  R.simAir = cfg.own ? [{ id: 'sim', name: 'Bizim Uçan Göz (benzetim)', type: 'dron', sig: ownSig(fs), flyUntil: cfg.own === 'fly' ? Infinity : 0 }] : [];
  R.det = new Core.Detector(fs, { calibSec: 3, sens: S.set.sens });
  R.sim = { sc: new Synth.Scenario(key, fs, 1000 + Math.floor(Math.random() * 9000)), fed: 0, p0: performance.now(), tPlay: 0, n0: S.ev.length };
  if (R.ctx && !R.simGain) { R.simGain = R.ctx.createGain(); R.simGain.gain.value = 3; R.simGain.connect(R.ctx.destination); }
  R.mode = 'sim'; R.simT = setInterval(simTick, 40); renderNobet();
}
function simTick() {
  const s = R.sim; if (!s || R.mode !== 'sim') return;
  const fs = s.sc.fs, need = (performance.now() - s.p0) / 1000 * fs + 4096;
  for (let g = 0; g < 40 && s.fed < need && s.sc.t < s.sc.dur; g++) {
    const b = s.sc.next(4096); s.fed += 4096;
    if (R.ctx && R.ctx.state === 'running' && S.set.ses) {
      const ab = R.ctx.createBuffer(1, 4096, fs), nd = R.ctx.createBufferSource();
      ab.getChannelData(0).set(b); nd.buffer = ab; nd.connect(R.simGain);
      if (s.tPlay < R.ctx.currentTime + 0.02) s.tPlay = R.ctx.currentTime + 0.06;
      nd.start(s.tPlay); s.tPlay += 4096 / fs;
    }
    feed(b, false);
    if (R.mode !== 'sim') return;
  }
  if (s.sc.t >= s.sc.dur) { const n0 = s.n0; stopAll(); idle(S.ev.length > n0 ? 'Benzetim bitti. Kayıt Olaylar bölümünde.' : 'Benzetim bitti. Alarm verilmedi.'); }
}

function stopAll(quiet) {
  if (R.cur) finishCur();
  clearInterval(R.simT); stopBeep(); camOff();
  if (R.nodes) { try { R.nodes[1].onaudioprocess = null; R.nodes.forEach(n => n.disconnect()); } catch (e) { /* zaten kopuk */ } R.nodes = null; }
  if (R.stream) { R.stream.getTracks().forEach(t => t.stop()); R.stream = null; }
  if (R.wake) { try { R.wake.release(); } catch (e) { /* bırakılmış */ } R.wake = null; }
  R.mode = 'off'; R.det = null; R.sim = null; R.simAir = []; R.rec = null;
  if (!quiet) { idle(); renderNobet(); }
}

function beep(kind) {
  if (!S.set.ses || !R.ctx || R.ctx.state !== 'running') return;
  const t = R.ctx.currentTime + 0.02, tones = kind === 'red' ? [[880, 0, 0.14], [660, 0.16, 0.14]] : [[660, 0, 0.12]];
  for (const [f, at, d] of tones) {
    const o = R.ctx.createOscillator(), e = R.ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    e.gain.setValueAtTime(0, t + at); e.gain.linearRampToValueAtTime(0.5, t + at + 0.01); e.gain.setValueAtTime(0.5, t + at + d - 0.02); e.gain.linearRampToValueAtTime(0, t + at + d);
    o.connect(e); e.connect(R.ctx.destination); o.start(t + at); o.stop(t + at + d + 0.02);
  }
  R.skipUntil = performance.now() + 700;   // kendi alarm sesimizi ölçüme katmamak için
}
function stopBeep() { clearInterval(R.beepT); R.beepT = 0; }
function alarm(c) {
  stopBeep();
  if (R.rec || c.muted) return;
  if (c.status === 'yabanci') { beep('red'); R.beepT = setInterval(() => { if (R.cur && R.cur.status === 'yabanci' && !R.cur.muted) beep('red'); else stopBeep(); }, 2500); }
  else if (c.status === 'dogrula') beep('yel');
}

// ---------- her çerçevede ----------
function onResult(r) {
  const fr = r.fr, st = r.st;
  if (fr.skip) return;
  drawScope(fr);
  $('lvlBar').style.width = Math.max(0, Math.min(100, (fr.lev + 95) * 1.35)) + '%'; $('roLev').textContent = '\u2212' + Math.abs(Math.round(fr.lev)) + ' dB';
  if (R.rec) recFrame(fr);
  if (st.closed && R.cur) finishCur(st.closed.absorbed ? 'ortam' : null);
  if (st.calib) { setStatus('calib', 'Ortam öğreniliyor', Math.max(1, Math.ceil(st.calibLeft || 1)) + ' sn', 'Bu sırada yakında hava aracı çalışmamalı.'); roClear(); return; }
  if (st.ev) return track(st.ev);
  if (!R.cur) { setStatus('clear', R.mode === 'sim' ? 'Benzetim dinleniyor' : 'Dinliyor', 'Temiz', 'Hava aracı sesi yok.'); roClear(); }
}
const RANK = { bizim: 0, dogrula: 1, yabanci: 2 };
function track(ev) {
  const now = Date.now(), d = Core.decide(ev, airList(), now);
  if (!R.cur || R.cur.id !== ev.id) R.cur = { id: ev.id, t0: now - ev.dur * 1000, status: null, app: false, rec: false, ack: null, sim: R.mode === 'sim', muted: false, img: '' };
  const c = R.cur, prev = c.status;
  if (c.force) { c.status = 'bizim'; c.who = c.force; c.why = 'elle'; }
  else if (d.status === 'bizim' || prev == null || prev === 'bizim' || RANK[d.status] > RANK[prev]) { c.status = d.status; c.who = d.who || ''; c.why = d.why; }
  c.cls = ev.cls; c.conf = ev.conf; c.f0 = ev.f0 || 0; c.modF = ev.modF || 0; c.dur = ev.dur; c.trend = ev.trend; c.label = clsAd(ev);
  if (ev.trend > 0) c.app = true; else if (ev.trend < 0) c.rec = true;
  c.fly = flying(now).map(a => a.name).join(', ');
  if (c.status !== prev) { alarm(c); renderActs(); }
  showStatus(c);
}
function finishCur(ack) {
  const c = R.cur; if (!c) return;
  if (ack) c.ack = ack;
  stopBeep(); R.cur = null;
  if (c.status) {
    S.ev.unshift({ id: S.seq++, t0: c.t0, dur: Math.round(c.dur || 0), cls: c.cls, label: c.label, status: c.status, who: c.who, why: c.why, conf: +(c.conf || 0).toFixed(2), f0: Math.round(c.f0), modF: +c.modF.toFixed(1), app: c.app, rec: c.rec, ack: c.ack, sim: c.sim, cam: !!c.cam, img: c.img, fly: c.fly, yer: S.set.yer });
    if (S.ev.length > 200) S.ev.length = 200;
    S.ev.forEach((x, i) => { if (i >= 8) delete x.img; });
    save();
  }
  renderLast(); renderOlay(); renderActs(); lamp();
}

// ---------- kamera ----------
async function camOn() {
  $('camBox').hidden = false; $('camMsg').textContent = 'Kamera açılıyor…';
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }), v = $('camV');
    v.srcObject = st; await v.play();
    R.cam = { st: st, cv: document.createElement('canvas'), mo: null, n: 0 };
    R.cam.tm = setInterval(camTick, 170); renderActs();
  } catch (e) { $('camMsg').textContent = 'Kamera burada açılamadı.'; $('camV').parentNode.hidden = true; }
}
function camOff() {
  $('roCam').textContent = 'Kapalı';
  const c = R.cam; if (!c) { $('camBox').hidden = true; return; }
  clearInterval(c.tm); c.st.getTracks().forEach(t => t.stop()); $('camV').srcObject = null; R.cam = null; $('camBox').hidden = true;
}
function camTick() {
  const c = R.cam, v = $('camV'); if (!c || v.readyState < 2 || !v.videoWidth) return;
  if (!c.mo) { const port = v.videoHeight > v.videoWidth; c.w = port ? 540 : 960; c.h = port ? 960 : 540; c.cv.width = c.w; c.cv.height = c.h; c.cx = c.cv.getContext('2d', { willReadFrequently: true }); c.mo = new Cam.Motion(c.w, c.h); c.g = new Uint8Array(c.w * c.h); const o = $('camO'); o.width = c.w; o.height = c.h; $('camV').parentNode.hidden = false; }
  c.cx.drawImage(v, 0, 0, c.w, c.h);
  const d = c.cx.getImageData(0, 0, c.w, c.h).data, g = c.g;
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  const r = c.mo.update(g, performance.now() / 1000), ox = $('camO').getContext('2d');
  ox.clearRect(0, 0, c.w, c.h); ox.lineWidth = 3; ox.strokeStyle = R.cur && R.cur.status === 'yabanci' ? '#e0474c' : '#e6c548';
  for (const k of r.tracks) ox.strokeRect(k.x - 10, k.y - 10, k.w + 20, k.h + 20);
  c.n = r.tracks.length;
  $('camMsg').textContent = r.moved ? 'Kamera oynuyor ya da ışık değişti; cihazı sabitleyin.' : c.n ? 'Gökyüzünde ' + c.n + ' hareketli cisim.' : 'Hareket yok. Kamera kuşu hava aracından ayırmaz, yalnız hareketi gösterir.';
  $('roCam').textContent = r.moved ? 'Oynuyor' : c.n ? c.n + ' iz' : 'İz yok';
  if (R.cur && c.n) {
    R.cur.cam = true;
    if (!R.cur.img) { const s = document.createElement('canvas'), k = 360 / c.w; s.width = 360; s.height = Math.round(c.h * k); const q = s.getContext('2d'); q.drawImage(c.cv, 0, 0, s.width, s.height); q.strokeStyle = '#e0474c'; q.lineWidth = 2; for (const t of r.tracks) q.strokeRect((t.x - 10) * k, (t.y - 10) * k, (t.w + 20) * k, (t.h + 20) * k); try { R.cur.img = s.toDataURL('image/jpeg', 0.55); } catch (e) { /* görüntü alınamadı */ } }
  }
}

// ---------- Nöbet ekranı ----------
function btn(act, text, cls, arg) { return '<button class="btn ' + (cls || '') + '" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + '>' + esc(text) + '</button>'; }
function renderActs() {
  const c = R.cur; let h = '';
  if (R.mode === 'off') h = btn('mic', 'Nöbeti başlat', 'pri wide') + btn('simMenu', 'Benzetim') + btn('settings', 'Ayarlar');
  else {
    if (c && c.status !== 'bizim') h += btn('mute', c.muted ? 'Susturuldu' : 'Sustur', c.muted ? 'sel' : 'pri') + btn('ackReal', 'Gördüm, gerçek', c.ack === 'gercek' ? 'sel' : '') + btn('ackFalse', 'Yanlış alarm', c.ack === 'yanlis' ? 'sel' : '') + btn('declare', 'Bizim, uçuş bildir') + btn('learn', 'Ortam sesi, öğren', 'wide');
    if (R.mode === 'mic') h += btn(R.cam ? 'camOff' : 'camOn', R.cam ? 'Kamerayı kapat' : 'Kamera desteği') + (c ? '' : btn('relearn', 'Ortamı yeniden öğren'));
    h += btn('stop', R.mode === 'sim' ? 'Benzetimi bitir' : 'Nöbeti bitir', 'wide');
  }
  $('acts').innerHTML = h;
}
function renderFly() {
  const now = Date.now(), f = flying(now);
  $('flyRow').innerHTML = '<h3 class="cap">Uçuşta bildirilenler</h3>' + (f.length ? '<div class="rowc">' + f.map(a => '<span class="tag bizim">' + esc(a.name) + (isFinite(a.flyUntil) ? ' · ' + Math.max(1, Math.ceil((a.flyUntil - now) / 60000)) + ' dk' : '') + '</span>').join('') + '</div>' : '<p class="sub">Uçuş bildirimi yok. Duyulan her hava aracı yabancı sayılır.</p>');
}
function evLine(e) { return e.label + ' · ' + e.dur + ' sn' + (e.status === 'bizim' ? ' · ' + e.who : ''); }
function saat(ms) { const d = new Date(ms); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function gun(ms) { const d = new Date(ms); return d.getDate() + ' ' + AYK[d.getMonth()]; }
function renderLast() {
  const e = S.ev[0];
  $('last').innerHTML = e ? '<h3 class="cap">Son olay</h3><div class="evt"><time>' + saat(e.t0) + '</time><span class="tag ' + e.status + '">' + DURUM[e.status] + '</span>' + (e.sim ? '<span class="tag">Benzetim</span>' : '') + '<span class="sub">' + esc(evLine(e)) + '</span></div>' : '';
}
function renderNobet() { renderActs(); renderFly(); renderLast(); $('how').hidden = R.mode !== 'off'; $('scopeBox').hidden = R.mode === 'off'; if (R.mode !== 'off') sizeScope(); if (R.mode === 'off' && !stKey) idle(); lamp(); }

// ---------- Bizimkiler ----------
function sigLine(a) { const s = a.sig; return s ? 'Var · ' + (s.cls === 'heli' ? 'pal vuruşu ' + tr(s.modF) + ' Hz' : 'temel frekans ' + Math.round(s.f0) + ' Hz') : 'Yok · yalnız türüne bakılır'; }
function renderBizim() {
  const now = Date.now();
  $('airList').innerHTML = S.air.length ? S.air.map(a => {
    const fl = a.flyUntil > now;
    return '<div class="item"><div class="evt"><h3>' + esc(a.name) + '</h3>' + (fl ? '<span class="tag bizim">Uçuşta · ' + Math.max(1, Math.ceil((a.flyUntil - now) / 60000)) + ' dk</span>' : '<span class="tag">Yerde</span>') + '</div><dl class="kv"><dt>Tür</dt><dd>' + TIP[a.type] + '</dd><dt>Seri no</dt><dd class="mono">' + (a.sn ? esc(a.sn) : '—') + '</dd><dt>Ses kaydı</dt><dd>' + sigLine(a) + '</dd></dl><div class="rowc">' +
      (fl ? btn('land', 'İndi', 'sm pri', a.id) : btn('fly', 'Uçuşa çıkar', 'sm pri', a.id)) + btn('recOpen', a.sig ? 'Sesi yeniden kaydet' : 'Sesini kaydet', 'sm', a.id) + btn('airDel', 'Sil', 'sm', a.id) + '</div></div>';
  }).join('') : '<p class="empty">Kayıtlı hava aracı yok. Birliğin Uçan Gözlerini ekleyin; uçuşa çıkarıldıklarında sesleri alarm vermez.</p>';
}

// ---------- Olaylar ----------
function renderOlay() {
  const ack = e => e.ack === 'gercek' ? 'Gözle gördü, gerçek' : e.ack === 'yanlis' ? 'Yanlış alarm dedi' : e.ack === 'ortam' ? 'Ortam sesi saydı' : 'İşaretlemedi';
  $('evList').innerHTML = S.ev.length ? S.ev.map(e => '<div class="item"><div class="evt"><time>' + saat(e.t0) + '</time><span class="sub mono">' + gun(e.t0) + '</span><span class="tag ' + e.status + '">' + DURUM[e.status] + '</span>' + (e.sim ? '<span class="tag">Benzetim</span>' : '') + '</div><dl class="kv"><dt>Sınıf</dt><dd>' + esc(e.label) + '</dd><dt>Süre</dt><dd class="mono">' + e.dur + ' sn</dd>' + (e.who ? '<dt>' + (e.status === 'bizim' ? 'Hava aracı' : 'Benzediği') + '</dt><dd>' + esc(e.who) + '</dd>' : '') + '<dt>Nöbetçi</dt><dd>' + ack(e) + '</dd>' + (e.cam ? '<dt>Kamera</dt><dd>Hareket gördü</dd>' : '') + '</dl>' + (e.img ? '<img class="evimg" alt="Olay anındaki kamera görüntüsü" src="' + esc(e.img) + '">' : '') + '<div class="rowc">' + btn('note', 'Bilgi notu', 'sm', e.id) + btn('evDel', 'Sil', 'sm', e.id) + '</div></div>').join('') : '<p class="empty">Kayıtlı olay yok. Nöbet sırasında duyulan her hava aracı sesi saatiyle buraya yazılır.</p>';
}
function dtg(ms) {
  const d = new Date(ms), off = Math.round(-d.getTimezoneOffset() / 60);
  const z = off === 0 ? 'Z' : off > 0 ? 'ABCDEFGHIKLM'[off - 1] : 'NOPQRSTUVWXY'[-off - 1];
  return pad2(d.getDate()) + pad2(d.getHours()) + pad2(d.getMinutes()) + ' ' + AY[d.getMonth()] + ' ' + (z || '') + ' ' + String(d.getFullYear()).slice(2);
}
function noteText(e) {
  const olay = e.status === 'bizim' ? 'Kayıtlı hava aracı uçuşunun ses ile izlenmesi' : e.why === 'bildirimsiz' ? 'Bildirimsiz hava aracı sesi tespiti' : e.status === 'yabanci' ? 'Yabancı hava aracı sesi tespiti' : 'Tanımlanamayan ses tespiti';
  const yon = e.app && e.rec ? ', yaklaşıp uzaklaşmıştır' : e.app ? ', yaklaşmıştır' : e.rec ? ', uzaklaşmıştır' : '';
  const m = [];
  m.push('Nöbet yerindeki Hisar Gözcü uygulaması ' + dtg(e.t0) + "'da " + (e.status === 'bizim' ? 'uçuş bildirimi yapılmış ' + e.who + ' sesini' : e.why === 'bildirimsiz' ? 'sesi kayıtlı ' + e.who + ' ile benzeşen, uçuş bildirimi olmayan bir ses' : e.status === 'yabanci' ? 'kayıtlı ve bildirimli hiçbir araca uymayan hava aracı sesi' : 'ne olduğu kesinleştirilemeyen bir ses') + ' algılamıştır.');
  m.push('Tür tahmini: ' + e.label + '. Ses ' + e.dur + ' saniye duyulmuş' + (yon || 'tur') + '.');
  m.push(e.fly ? 'O sırada uçuşta bildirilen kayıtlı hava aracı: ' + e.fly + '.' : 'O sırada uçuş bildirimi yapılmış kayıtlı hava aracı yoktur.');
  m.push('Nöbetçi doğrulaması: ' + (e.ack === 'gercek' ? 'hava aracı gözle görülmüştür.' : e.ack === 'yanlis' ? 'yanlış alarm olarak işaretlenmiştir.' : e.ack === 'ortam' ? 'ortam sesi olarak işaretlenmiştir.' : 'yapılmamıştır.') + (e.cam ? ' Kamera aynı anda gökyüzünde hareket kaydetmiştir.' : ''));
  return 'Komutanım Müsaadenizle;\n\nOLAY: ' + (e.sim ? '(BENZETİM) ' : '') + olay + '\nOLAY YERİ: ' + (e.yer || S.set.yer || '') + '\nOLAY TARİHİ: ' + dtg(e.t0) + '\nOLAY ÖZETİ:\n' + m.map((x, i) => (i + 1) + '. ' + x).join('\n') + '\n\nArz ederim.';
}

// ---------- Eğitim ----------
function renderEgitim() {
  $('cards').innerHTML = TUR.map(t => '<div class="card"><div class="sil">' + SVG[t.k] + '<span>' + t.gor + '</span></div><div><h3>' + TIP[t.k] + '</h3><dl class="kv"><dt>Ses</dt><dd>' + t.ip[0] + '</dd><dt>Hareket</dt><dd>' + t.ip[1] + '</dd><dt>Görünüş</dt><dd>' + t.ip[2] + '</dd></dl><div class="rowc">' + btn('smp', 'Örnek sesi çal', 'sm', t.k) + '</div></div></div>').join('');
}
function playSample(k) {
  if (R.mode === 'mic') return false;
  const ctx = audio(), t = TUR.find(x => x.k === k); if (!ctx || !t) return false;
  if (R.smp) { try { R.smp.stop(); } catch (e) { /* bitmiş */ } }
  const b = Synth.sample(t.ses[0], ctx.sampleRate, 4, t.ses[1]), ab = ctx.createBuffer(1, b.length, ctx.sampleRate), nd = ctx.createBufferSource();
  ab.getChannelData(0).set(b); nd.buffer = ab; nd.connect(ctx.destination); nd.start(); R.smp = nd; return true;
}
let Q = null;
function quizNext() {
  if (Q.i >= Q.n) { $('quiz').innerHTML = '<div class="quiz"><h3>Sınav bitti: ' + Q.ok + ' / ' + Q.n + '</h3><p class="sub" style="margin:0 0 12px">' + (Q.ok === Q.n ? 'Hepsi doğru.' : 'Yanlış yapılan türlerin kartı ve sesi yeniden incelenmeli.') + '</p><div class="rowc">' + btn('quizGo', 'Yeniden başlat', 'sm pri') + btn('quizEnd', 'Kapat', 'sm') + '</div></div>'; return; }
  const t = TUR[Math.floor(Math.random() * TUR.length)], ses = R.mode !== 'mic' && Math.random() < 0.5 && !!(self.AudioContext || self.webkitAudioContext);
  Q.cur = t.k; Q.done = false; Q.i++;
  $('quiz').innerHTML = '<div class="quiz"><h3>Soru ' + Q.i + ' / ' + Q.n + ': ' + (ses ? 'Bu ses hangisi?' : 'Bu görünüş hangisi?') + '</h3>' + (ses ? '<p style="margin-bottom:12px">' + btn('smp', 'Sesi yeniden çal', 'sm', t.k) + '</p>' : '<div class="qpic sil">' + SVG[t.k] + '</div>') + '<div class="opts">' + TUR.map(x => btn('quizAns', TIP[x.k], 'sm', x.k)).join('') + '</div><p id="qMsg" class="sub" aria-live="polite"></p></div>';
  if (ses) playSample(t.k);
}

// ---------- alttan pencere ----------
function sheet(html) { $('sheetIn').innerHTML = html; $('sheet').hidden = false; const f = $('sheetIn').querySelector('input,select,button'); if (f && f.tagName !== 'BUTTON') f.focus(); }
function closeSheet() { $('sheet').hidden = true; $('sheetIn').innerHTML = ''; if (R.rec) R.rec = null; }
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
function recSheet(id) {
  const a = S.air.find(x => x.id === id); if (!a) return;
  let h = '<h2>Sesini kaydet</h2><p><b>' + esc(a.name) + '</b></p>';
  if (R.mode === 'sim') h += '<p>Benzetim sırasında kayıt yapılmaz. Benzetimi bitirip nöbeti başlatın.</p><div class="acts">' + btn('close', 'Tamam', 'wide') + '</div>';
  else if (R.mode !== 'mic') h += '<p>Kayıt için mikrofon açık olmalı. Önce nöbeti başlatın; ortam öğrenilirken hava aracı çalışmamalı.</p><div class="acts">' + btn('micForRec', 'Nöbeti başlat', 'pri', id) + btn('close', 'Vazgeç') + '</div>';
  else h += '<p>Hava aracını 20–30 m uzakta çalıştırın. Önce havada asılı tutun, sonra yavaşça ileri geri uçurun. Yakında konuşma olmamalı. Kayıt 10 saniye sürer.</p><div class="bar"><i id="recBar"></i></div><p id="recMsg" class="sub" aria-live="polite">Hazır olunca başlatın.</p><div class="acts">' + btn('recGo', 'Kaydı başlat', 'pri', id) + btn('close', 'Kapat') + '</div>';
  sheet(h);
}
function recFrame(fr) {
  const r = R.rec; if (fr.calib) { if ($('recMsg')) $('recMsg').textContent = 'Ortam öğreniliyor, bekleyin…'; return; }
  r.frames.push(fr);
  const p = Math.min(1, (performance.now() - r.t0) / 10000);
  if ($('recBar')) $('recBar').style.width = (100 * p) + '%';
  if ($('recMsg')) $('recMsg').textContent = fr.tonal.valid || fr.mod.valid ? 'Net duyuluyor.' : 'Duyulmuyor. Yaklaştırın ya da gürültüden uzaklaşın.';
  if (p < 1) return;
  const sig = Core.sigFromFrames(r.frames), a = S.air.find(x => x.id === r.id); R.rec = null;
  if (sig && a) { a.sig = sig; save(); renderBizim(); sheet('<h2>Kaydedildi</h2><p>' + esc(a.name) + ': ' + (sig.cls === 'heli' ? 'pal vuruşu ' + tr(sig.modF) + ' Hz' : 'temel frekans ' + Math.round(sig.f0) + ' Hz') + '. Bundan sonra uçuş bildirimi varken bu sese uyan ses "bizim" sayılır.</p><div class="acts">' + btn('close', 'Tamam', 'pri wide') + '</div>'); }
  else sheet('<h2>Ses yeterince net değil</h2><p>Kaydın yarısından azında düzenli bir pervane ya da pal sesi duyuldu. Hava aracını yaklaştırıp sessiz bir anda yeniden deneyin.</p><div class="acts">' + btn('recOpen', 'Yeniden dene', 'pri', r.id) + btn('close', 'Kapat') + '</div>');
}

// ---------- tıklamalar ----------
const ACT = {
  mic: () => startMic(),
  stop: () => stopAll(),
  simMenu: () => sheet('<h2>Benzetim</h2><p>Mikrofon gerekmez. Seçilen yapay ses, gerçek dinlemedeki aynı çözümlemeden geçer; yaklaşık 25 saniye sürer.</p><div class="acts">' + SIM.map(k => btn('sim', Synth.SCN[k].ad, k === 'yabanci' ? 'pri wide' : 'wide', k)).join('') + btn('close', 'Vazgeç', 'wide') + '</div>'),
  sim: k => { closeSheet(); startSim(k); },
  close: () => closeSheet(),
  settings: () => sheet('<h2>Ayarlar</h2><label for="set-yer">Nöbet yeri (bilgi notuna yazılır)</label><input type="text" id="set-yer" maxlength="80" value="' + esc(S.set.yer) + '"><label for="set-sens">Hassasiyet</label><select id="set-sens"><option value="0">Düşük: daha az yanlış alarm</option><option value="1">Normal</option><option value="2">Yüksek: daha uzaktan duyar, yanlış alarm artar</option></select><div class="chk"><input type="checkbox" id="set-ses"' + (S.set.ses ? ' checked' : '') + '><label for="set-ses" style="margin:0">Alarm ve benzetim sesi açık</label></div><div class="acts">' + btn('setSave', 'Kaydet', 'pri wide') + '</div>') || ($('set-sens').value = String(S.set.sens)),
  setSave: () => { S.set.yer = $('set-yer').value.trim(); S.set.sens = +$('set-sens').value; S.set.ses = $('set-ses').checked; if (R.det) R.det.sens = S.set.sens; save(); closeSheet(); },
  mute: () => { if (R.cur) { R.cur.muted = true; stopBeep(); renderActs(); } },
  ackReal: () => { if (R.cur) { R.cur.ack = 'gercek'; R.cur.muted = true; stopBeep(); renderActs(); } },
  ackFalse: () => { if (R.cur) { R.cur.ack = 'yanlis'; R.cur.muted = true; stopBeep(); renderActs(); } },
  learn: () => { if (R.det) { R.det.learnNow(6); finishCur('ortam'); } },
  relearn: () => { if (R.det) R.det.learnNow(8); },
  declare: () => { const l = airList(); sheet('<h2>Hangisi uçuyor?</h2>' + (l.length ? '<p>Seçilen hava aracı 30 dakika uçuşta sayılır.</p><div class="acts">' + l.map(a => btn('flyNow', a.name, 'wide', a.id)).join('') + btn('close', 'Vazgeç', 'wide') + '</div>' : '<p>Kayıtlı hava aracı yok. Önce Kayıtlı bölümünden ekleyin.</p><div class="acts">' + btn('close', 'Tamam', 'wide') + '</div>')); },
  flyNow: id => { setFly(id, 30); const a = airList().find(x => x.id === id); if (R.cur && a) { R.cur.force = a.name; stopBeep(); } closeSheet(); },
  fly: id => sheet('<h2>Uçuş süresi</h2><p>Süre dolunca bildirim kendiliğinden biter.</p><div class="acts">' + [15, 30, 60].map(m => btn('flyFor', m + ' dakika', m === 30 ? 'pri' : '', id + ':' + m)).join('') + btn('close', 'Vazgeç') + '</div>'),
  flyFor: a => { const p = a.split(':'); setFly(p[0], +p[1]); closeSheet(); },
  land: id => setFly(id, 0),
  airAdd: () => sheet('<h2>Hava aracı ekle</h2><label for="air-ad">Ad</label><input type="text" id="air-ad" maxlength="40" autocomplete="off"><label for="air-tip">Tür</label><select id="air-tip">' + Object.keys(TIP).map(k => '<option value="' + k + '">' + TIP[k] + '</option>').join('') + '</select><label for="air-sn">Seri no (kimlik yayını için, boş kalabilir)</label><input type="text" id="air-sn" maxlength="40" autocomplete="off"><p id="airMsg" class="sub" aria-live="polite"></p><div class="acts">' + btn('airSave', 'Kaydet', 'pri') + btn('close', 'Vazgeç') + '</div>'),
  airSave: () => { const ad = $('air-ad').value.trim(); if (!ad) { $('airMsg').textContent = 'Ad yazın.'; return; } S.air.push({ id: 'a' + (S.seq++), name: ad, type: $('air-tip').value, sn: $('air-sn').value.trim(), sig: null, flyUntil: 0 }); save(); closeSheet(); renderBizim(); },
  airDel: id => sheet('<h2>Silinsin mi?</h2><p>' + esc((S.air.find(a => a.id === id) || {}).name || '') + ' ve ses kaydı silinir.</p><div class="acts">' + btn('airDelGo', 'Sil', 'pri', id) + btn('close', 'Vazgeç') + '</div>'),
  airDelGo: id => { S.air = S.air.filter(a => a.id !== id); save(); closeSheet(); renderBizim(); renderFly(); },
  recOpen: id => recSheet(id),
  micForRec: id => { closeSheet(); startMic().then(() => { if (R.mode === 'mic') recSheet(id); }); },
  recGo: id => { R.rec = { id: id, frames: [], t0: performance.now() }; stopBeep(); const b = $('sheetIn').querySelector('[data-act=recGo]'); if (b) b.disabled = true; },
  camOn: () => camOn(), camOff: () => { camOff(); renderActs(); },
  smp: k => { if (!playSample(k)) { const m = $('qMsg'); if (m) m.textContent = 'Nöbet açıkken örnek ses çalınmaz.'; else sheet('<h2>Ses çalınamadı</h2><p>Nöbet açıkken örnek ses çalınmaz; cihaz kendi sesini hava aracı sanmasın diye. Önce nöbeti bitirin.</p><div class="acts">' + btn('close', 'Tamam', 'wide') + '</div>'); } },
  quizGo: () => { Q = { i: 0, n: 8, ok: 0 }; $('quiz').hidden = false; quizNext(); $('quiz').scrollIntoView({ block: 'nearest' }); },
  quizEnd: () => { $('quiz').hidden = true; $('quiz').innerHTML = ''; if (R.smp) { try { R.smp.stop(); } catch (e) { /* bitmiş */ } } },
  quizAns: k => {
    if (Q.done) return; Q.done = true; const good = k === Q.cur; if (good) Q.ok++;
    $('quiz').querySelectorAll('[data-act=quizAns]').forEach(b => { if (b.dataset.arg === Q.cur) b.classList.add('ok'); else if (b.dataset.arg === k) b.classList.add('no'); });
    $('qMsg').textContent = good ? 'Doğru.' : 'Yanlış. Doğrusu: ' + TIP[Q.cur] + '.';
    $('qMsg').insertAdjacentHTML('afterend', '<div class="rowc" style="margin-top:10px">' + btn('quizNext', Q.i >= Q.n ? 'Sonucu gör' : 'Sonraki soru', 'sm pri') + '</div>');
  },
  quizNext: () => quizNext(),
  note: id => { const e = S.ev.find(x => String(x.id) === String(id)); if (e) sheet('<h2>Bilgi notu</h2><pre id="noteTxt">' + esc(noteText(e)) + '</pre><p id="noteMsg" class="sub" aria-live="polite">' + (e.yer || S.set.yer ? '' : 'Olay yeri boş: Nöbet ekranındaki Ayarlar\'dan nöbet yerini yazın.') + '</p><div class="acts">' + btn('noteCopy', 'Kopyala', 'pri') + btn('close', 'Kapat') + '</div>'); },
  noteCopy: () => { const t = $('noteTxt').textContent; (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { $('noteMsg').textContent = 'Kopyalandı.'; }, () => { const r = document.createRange(); r.selectNodeContents($('noteTxt')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); $('noteMsg').textContent = 'Metin seçildi; basılı tutup kopyalayın.'; }); },
  evDel: id => { S.ev = S.ev.filter(x => String(x.id) !== String(id)); save(); renderOlay(); renderLast(); },
  evClear: () => { if (S.ev.length) sheet('<h2>Tüm olaylar silinsin mi?</h2><p>' + S.ev.length + ' olay kaydı geri getirilemez.</p><div class="acts">' + btn('evClearGo', 'Hepsini sil', 'pri') + btn('close', 'Vazgeç') + '</div>'); },
  evClearGo: () => { S.ev = []; save(); closeSheet(); renderOlay(); renderLast(); }
};
function setFly(id, min) {
  const a = airList().find(x => x.id === id); if (!a) return;
  a.flyUntil = min ? Date.now() + min * 60000 : 0;
  if (!min && R.cur && R.cur.force === a.name) R.cur.force = '';   // uçuş bitirildiyse elle verilen "bizim" de kalkar
  if (a.id !== 'sim') save();
  renderBizim(); renderFly();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act],[data-tab]'); if (!b) return;
  if (b.dataset.tab) { location.hash = b.dataset.tab; route(); return; }
  const f = ACT[b.dataset.act]; if (f) f(b.dataset.arg);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });

// ---------- bölümler ----------
const VIEWS = ['nobet', 'bizimkiler', 'egitim', 'olaylar'];
function route() {
  const h = location.hash.slice(1), v = VIEWS.indexOf(h) >= 0 ? h : 'nobet';
  VIEWS.forEach(x => { $('v-' + x).classList.toggle('on', x === v); });
  document.querySelectorAll('#tabs button').forEach(b => { if (b.dataset.tab === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (v === 'bizimkiler') renderBizim(); else if (v === 'olaylar') renderOlay(); else if (v === 'nobet') sizeScope();
}
addEventListener('hashchange', route);
setInterval(() => { renderFly(); if ($('v-bizimkiler').classList.contains('on') && $('sheet').hidden) renderBizim(); }, 20000);
const clock = () => { $('clock').textContent = dtg(Date.now()); }; setInterval(clock, 5000);

// ---------- açılış ----------
const hot = self.claude && self.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => S);
function boot(d) { load(d); clock(); idle(); renderNobet(); renderBizim(); renderEgitim(); renderOlay(); route(); }
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
