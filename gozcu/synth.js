/* Hisar Gözcü – yapay ses üreteci.
   Benzetim, eğitim sesleri ve sınamalar için. Gerçek kayıt değildir; her tür hava aracının
   sesindeki ayırt edici yapıyı (pervane harmonikleri, pal vuruşu, gürleme) kabaca taklit eder. */
(function (root) {
'use strict';

function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function table(amps, r, size) {
  var t = new Float32Array(size + 1), h, i;
  for (h = 1; h <= amps.length; h++) {
    var a = amps[h - 1]; if (!a) continue;
    var ph = r() * 2 * Math.PI, w = 2 * Math.PI * h / size;
    for (i = 0; i <= size; i++) t[i] += a * Math.sin(w * i + ph);
  }
  return t;
}
function Bq(type, fc, q, fs) {
  var w = 2 * Math.PI * fc / fs, c = Math.cos(w), al = Math.sin(w) / (2 * q), b0, b1, a0 = 1 + al;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; } else { b0 = (1 + c) / 2; b1 = -(1 + c); }
  this.b0 = b0 / a0; this.b1 = b1 / a0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0; this.x1 = this.x2 = this.y1 = this.y2 = 0;
}
Bq.prototype.run = function (x) { var y = this.b0 * (x + this.x2) + this.b1 * this.x1 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; };

function Pink(r) { this.r = r; this.b0 = this.b1 = this.b2 = 0; }
Pink.prototype.next = function () {
  var w = this.r() * 2 - 1;
  this.b0 = 0.99765 * this.b0 + w * 0.0990460; this.b1 = 0.96300 * this.b1 + w * 0.2965164; this.b2 = 0.57000 * this.b2 + w * 1.0526913;
  return this.b0 + this.b1 + this.b2 + w * 0.1848;
};
function look(tb, p, size) { var x = p * size, i0 = x | 0; return tb[i0] + (tb[i0 + 1] - tb[i0]) * (x - i0); }

// ---- çok pervaneli dron (FPV dahil) ----
function Multi(fs, o, r) {
  this.fs = fs; this.r = r; this.f0 = o.f0; this.R = o.rot || 4; this.agg = o.agg || 0;
  var mr = rng(o.seed || 1), H = Math.min(40, Math.floor(0.45 * fs / (o.f0 * (1.3 + this.agg)))), amps = [], h;
  for (h = 1; h <= H; h++) amps.push(Math.pow(10, (mr() * 12 - 8) / 20) / Math.pow(h, o.slope || 0.85));
  this.tabs = []; this.ph = []; this.dt = []; this.w = []; this.wt = [];
  for (var i = 0; i < this.R; i++) { this.tabs.push(table(amps, mr, 4096)); this.ph.push(mr()); this.dt.push((mr() * 2 - 1) * (o.spread == null ? 0.018 : o.spread)); this.w.push(0); this.wt.push(0); }
  this.n = 0; this.thr = 1; this.thrT = 1; this.lpn = 0;
}
Multi.prototype.fill = function (buf) {
  var fs = this.fs, R = this.R, r = this.r, i, q;
  for (i = 0; i < buf.length; i++) {
    if ((this.n++ & 255) === 0) {
      for (q = 0; q < R; q++) { if (r() < 0.02) this.wt[q] = (r() * 2 - 1) * 0.012; this.w[q] += 0.05 * (this.wt[q] - this.w[q]); }
      if (this.agg) { if (r() < 0.012 + 0.03 * this.agg) this.thrT = 1 + (r() * 2 - 1) * this.agg; this.thr += 0.04 * (this.thrT - this.thr); }
    }
    var s = 0;
    for (q = 0; q < R; q++) {
      var p = this.ph[q] + this.f0 * (1 + this.dt[q] + this.w[q]) * this.thr / fs; p -= Math.floor(p); this.ph[q] = p;
      s += look(this.tabs[q], p, 4096);
    }
    var wn = r() * 2 - 1; this.lpn += 0.2 * (wn - this.lpn);
    buf[i] = s + (wn - this.lpn) * 0.25;
  }
};

// ---- helikopter: ana rotor pal vuruşu + kuyruk rotoru ----
function Heli(fs, o, r) {
  this.fs = fs; this.r = r; this.bpf = o.bpf || 17.2; this.tail = o.tail || 79.3;
  var a1 = [], a2 = [], h, mr = rng(o.seed || 3);
  for (h = 1; h <= 40; h++) a1.push(Math.exp(-h / 9));
  for (h = 1; h <= 14; h++) a2.push(1 / Math.pow(h, 1.1));
  this.t1 = table(a1, mr, 8192); this.t2 = table(a2, mr, 4096);
  this.p1 = 0; this.p2 = 0; this.hp = new Bq('hp', 220, 0.7, fs); this.lp = new Bq('lp', 1400, 0.7, fs); this.pink = new Pink(r);
}
Heli.prototype.fill = function (buf) {
  var fs = this.fs, r = this.r;
  for (var i = 0; i < buf.length; i++) {
    var p1 = this.p1 + this.bpf / fs; p1 -= Math.floor(p1); this.p1 = p1;
    var p2 = this.p2 + this.tail / fs; p2 -= Math.floor(p2); this.p2 = p2;
    var pulse = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * p1), 6);
    var slap = this.lp.run(this.hp.run(r() * 2 - 1)) * pulse;
    buf[i] = 0.5 * look(this.t1, p1, 8192) + 9 * slap + 0.22 * look(this.t2, p2, 4096) + 0.25 * this.pink.next();
  }
};

// ---- pistonlu / pervaneli uçak ya da sabit kanatlı İHA ----
function Prop(fs, o, r) {
  this.fs = fs; this.r = r; this.f0 = o.f0 || 92;
  var mr = rng(o.seed || 4), amps = [], h, H = Math.min(34, Math.floor(0.45 * fs / (this.f0 * 1.05)));
  for (h = 1; h <= H; h++) amps.push((h % 2 ? 1 : 0.75) * Math.pow(10, (mr() * 6 - 3) / 20) / Math.pow(h, 0.9));
  this.tb = table(amps, mr, 4096); this.p = 0; this.q = 0; this.w = 0; this.wt = 0; this.n = 0; this.pink = new Pink(r);
}
Prop.prototype.fill = function (buf) {
  var fs = this.fs, r = this.r;
  for (var i = 0; i < buf.length; i++) {
    if ((this.n++ & 255) === 0) { if (r() < 0.02) this.wt = (r() * 2 - 1) * 0.004; this.w += 0.05 * (this.wt - this.w); }
    var p = this.p + this.f0 * (1 + this.w) / fs; p -= Math.floor(p); this.p = p;
    var q = this.q + this.f0 * 0.5 / fs; q -= Math.floor(q); this.q = q;
    buf[i] = look(this.tb, p, 4096) * (1 + 0.12 * Math.sin(2 * Math.PI * q)) + 0.3 * this.pink.next();
  }
};

// ---- jet: tonsuz gürleme ----
function Jet(fs, o, r) { this.r = r; this.lp = new Bq('lp', 650, 0.6, fs); this.hp = new Bq('hp', 70, 0.7, fs); this.s = 0; this.st = 0; this.n = 0; }
Jet.prototype.fill = function (buf) {
  var r = this.r;
  for (var i = 0; i < buf.length; i++) {
    if ((this.n++ & 1023) === 0) { if (r() < 0.1) this.st = (r() * 2 - 1) * 0.12; this.s += 0.05 * (this.st - this.s); }
    buf[i] = this.hp.run(this.lp.run(r() * 2 - 1)) * (1 + this.s);
  }
};

// ---- konuşma benzeri (alarm vermemesi gereken ses) ----
var VOW = [[700, 1200], [400, 2000], [300, 2300], [500, 900], [350, 800]];
function Speech(fs, o, r) {
  this.fs = fs; this.r = r; this.tabs = [];
  var mr = rng(o.seed || 8);
  for (var v = 0; v < VOW.length; v++) {
    var amps = [];
    for (var h = 1; h <= 30; h++) { var f = h * 150, a = 1 + 6 / (1 + Math.pow((f - VOW[v][0]) / 90, 2)) + 4 / (1 + Math.pow((f - VOW[v][1]) / 120, 2)); amps.push(a / h); }
    this.tabs.push(table(amps, mr, 4096));
  }
  this.hp = new Bq('hp', 3000, 0.7, fs); this.p = 0; this.left = 0; this.kind = 'g'; this.len = 1; this.fa = 150; this.fb = 150; this.tb = this.tabs[0]; this.base = o.f0 || 150;
}
Speech.prototype.fill = function (buf) {
  var fs = this.fs, r = this.r;
  for (var i = 0; i < buf.length; i++) {
    if (this.left <= 0) {
      var u = r();
      if (this.kind !== 'v' || u < 0.25) { this.kind = 'v'; this.len = Math.round(fs * (0.09 + r() * 0.2)); this.fa = this.base * (0.8 + r() * 0.5); this.fb = this.fa * (0.85 + r() * 0.3); this.tb = this.tabs[Math.floor(r() * 5)]; }
      else if (u < 0.5) { this.kind = 'n'; this.len = Math.round(fs * (0.04 + r() * 0.05)); }
      else { this.kind = 'g'; this.len = Math.round(fs * (0.04 + r() * 0.2)); }
      this.left = this.len;
    }
    var k = 1 - this.left / this.len, out = 0;
    if (this.kind === 'v') {
      var f = this.fa + (this.fb - this.fa) * k, p = this.p + f / fs; p -= Math.floor(p); this.p = p;
      var env = Math.min(1, k * this.len / (0.015 * fs), (1 - k) * this.len / (0.03 * fs));
      out = look(this.tb, p, 4096) * env;
    } else if (this.kind === 'n') out = this.hp.run(r() * 2 - 1) * 2.5;
    this.left--; buf[i] = out;
  }
};

// ---- dizel motor / jeneratör (yerdeki kaynak) ----
function Engine(fs, o, r) {
  this.fs = fs; this.r = r; this.fc = o.fc || 12.5;
  var mr = rng(o.seed || 6), amps = [];
  for (var h = 1; h <= 64; h++) amps.push(h % 6 === 0 ? 1 / Math.pow(h / 6, 1.2) : 0.2 / (h / 6 + 1));
  this.tb = table(amps, mr, 8192); this.p = 0; this.pink = new Pink(r); this.lp = new Bq('lp', 300, 0.7, fs);
}
Engine.prototype.fill = function (buf) {
  for (var i = 0; i < buf.length; i++) { var p = this.p + this.fc / this.fs; p -= Math.floor(p); this.p = p; buf[i] = look(this.tb, p, 8192) + 0.6 * this.lp.run(this.pink.next()); }
};

// ---- rüzgâr ----
function Wind(fs, o, r) { this.r = r; this.a = 1 - Math.exp(-2 * Math.PI * 110 / fs); this.y1 = 0; this.y2 = 0; this.g = 0.6; this.gt = 0.6; this.n = 0; }
Wind.prototype.fill = function (buf) {
  var r = this.r;
  for (var i = 0; i < buf.length; i++) {
    if ((this.n++ & 1023) === 0) { if (r() < 0.15) this.gt = 0.2 + r() * 1.4; this.g += 0.08 * (this.gt - this.g); }
    this.y1 += this.a * ((r() * 2 - 1) - this.y1); this.y2 += this.a * (this.y1 - this.y2); buf[i] = this.y2 * this.g * 30;
  }
};

var KIND = { multi: Multi, heli: Heli, prop: Prop, jet: Jet, speech: Speech, engine: Engine, wind: Wind };
function make(kind, fs, o, r) {
  var s = new KIND[kind](fs, o || {}, r), b = new Float32Array(Math.round(fs * 0.5)), e = 0;
  s.fill(b);
  for (var i = 0; i < b.length; i++) e += b[i] * b[i];
  s.k = 1 / (Math.sqrt(e / b.length) || 1);   // etkin değeri 1'e getir
  return s;
}

// ---- senaryolar: ortam gürültüsü + yaklaşıp uzaklaşan (ya da sabit) bir kaynak ----
var OWN = { f0: 171, seed: 5 };
var SCN = {
  yabanci: { ad: 'Yabancı Uçan Göz yaklaşıyor', src: 'multi', o: { f0: 208, seed: 11 }, peak: 0.06, v: 20, dmin: 35 },
  bizim: { ad: 'Bizim Uçan Göz, uçuş bildirimli', src: 'multi', o: OWN, peak: 0.06, v: 20, dmin: 35, own: 'fly' },
  benzer: { ad: 'Bizimkiyle aynı model, bildirimsiz', src: 'multi', o: OWN, peak: 0.06, v: 20, dmin: 35, own: 'reg' },
  fpv: { ad: 'Gözü Kara', src: 'multi', o: { f0: 540, seed: 23, agg: 0.12, slope: 0.7 }, peak: 0.07, v: 30, dmin: 30 },
  heli: { ad: 'Helikopter', src: 'heli', o: {}, peak: 0.12, v: 45, dmin: 250 },
  iha: { ad: 'Pervaneli İHA / uçak', src: 'prop', o: {}, peak: 0.07, v: 35, dmin: 150 },
  jet: { ad: 'Jet', src: 'jet', o: {}, peak: 0.1, v: 200, dmin: 1500 },
  konusma: { ad: 'Yakında konuşma (alarm vermemeli)', src: 'speech', o: {}, peak: 0.05, steady: true },
  ruzgar: { ad: 'Rüzgâr', src: 'wind', o: {}, peak: 0.08, steady: true },
  motor: { ad: 'Araç / jeneratör', src: 'engine', o: {}, peak: 0.05, steady: true },
  sessiz: { ad: 'Yalnız ortam', src: null }
};

function Scenario(key, fs, seed, over) {
  var c = {}, k;
  for (k in SCN[key]) c[k] = SCN[key][k];
  for (k in (over || {})) c[k] = over[k];
  this.key = key; this.cfg = c; this.fs = fs; this.t = 0; this.dur = c.dur || 26;
  this.t0 = c.t0 == null ? 4 : c.t0; this.tp = c.tp == null ? 15 : c.tp;
  this.r = rng(seed || 12345);
  this.amb = new Pink(rng((seed || 1) + 99)); this.ambK = (c.amb == null ? 0.004 : c.amb) / 1.743;
  this.src = c.src ? make(c.src, fs, c.o, this.r) : null;
  this.tmp = new Float32Array(4096);
}
Scenario.prototype.gain = function (t) {
  var c = this.cfg;
  if (t < this.t0) return 0;
  if (c.steady) return c.peak * Math.min(1, (t - this.t0) / 0.5);
  var x = (t - this.tp) * c.v;
  return c.peak * c.dmin / Math.sqrt(c.dmin * c.dmin + x * x) * Math.min(1, (t - this.t0) / 1.5);
};
Scenario.prototype.next = function (n) {
  var out = new Float32Array(n), fs = this.fs, i;
  if (this.src) {
    if (this.tmp.length !== n) this.tmp = new Float32Array(n);
    this.src.fill(this.tmp);
    var k = this.src.k;
    for (i = 0; i < n; i++) out[i] = this.tmp[i] * k * this.gain(this.t + i / fs);
  }
  for (i = 0; i < n; i++) out[i] += this.amb.next() * this.ambK;
  this.t += n / fs;
  return out;
};

// eğitim için: tek bir türün birkaç saniyelik temiz örneği
function sample(kind, fs, sec, o) {
  var s = make(kind, fs, o, rng(77)), n = Math.round(fs * sec), b = new Float32Array(n), fade = Math.round(fs * 0.15), i;
  s.fill(b);
  for (i = 0; i < n; i++) b[i] *= s.k * 0.16 * Math.min(1, i / fade, (n - i) / fade);
  return b;
}

var api = { Scenario: Scenario, SCN: SCN, OWN: OWN, sample: sample, make: make, rng: rng };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GozcuSynth = api;
})(typeof self !== 'undefined' ? self : this);
