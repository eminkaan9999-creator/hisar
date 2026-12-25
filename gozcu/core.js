/* Hisar Gözcü – ses çözümleme çekirdeği.
   Tarayıcıda window.GozcuCore, Node'da module.exports olarak yüklenir.
   Girdi: ham mikrofon örnekleri. Çıktı: her ~85 ms'de bir çerçeve + izleme durumu. */
(function (root) {
'use strict';

// ---------- yardımcılar ----------
function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
function median(a) { return pct(a, 0.5); }
function pct(a, p) {
  if (!a.length) return 0;
  var b = Array.prototype.slice.call(a).sort(function (x, y) { return x - y; });
  var i = (b.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return b[lo] + (b[hi] - b[lo]) * (i - lo);
}

// ---------- FFT (radix-2) ----------
function FFT(n) {
  this.n = n;
  var bits = Math.round(Math.log(n) / Math.LN2), i, b;
  this.rev = new Uint32Array(n);
  for (i = 0; i < n; i++) { var r = 0; for (b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); this.rev[i] = r; }
  this.cos = new Float64Array(n / 2); this.sin = new Float64Array(n / 2);
  for (i = 0; i < n / 2; i++) { this.cos[i] = Math.cos(2 * Math.PI * i / n); this.sin[i] = Math.sin(2 * Math.PI * i / n); }
}
FFT.prototype.run = function (re, im) {
  var n = this.n, rev = this.rev, cs = this.cos, sn = this.sin, i, j, t;
  for (i = 0; i < n; i++) { j = rev[i]; if (j > i) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (var size = 2; size <= n; size <<= 1) {
    var half = size >> 1, step = n / size;
    for (i = 0; i < n; i += size) {
      for (j = 0; j < half; j++) {
        var c = cs[j * step], s = -sn[j * step], k = i + j, l = k + half;
        var tr = re[l] * c - im[l] * s, ti = re[l] * s + im[l] * c;
        re[l] = re[k] - tr; im[l] = im[k] - ti; re[k] += tr; im[k] += ti;
      }
    }
  }
};

// ---------- süzgeç ----------
function biquad(type, fc, q, fs) {
  var w = 2 * Math.PI * fc / fs, c = Math.cos(w), al = Math.sin(w) / (2 * q), b0, b1, b2, a0 = 1 + al;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: -2 * c / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
}

// ---------- tarak (harmonik dizi) arama ----------
function evalComb(pk, f0, df, total) {
  var H = Math.min(24, Math.floor(7400 / f0)), matched = 0, sumE = 0, miss = 0, last = 0, fsum = 0, ws = 0, hf = 0, expl = 0, j0 = 0, j;
  var prof = new Float32Array(12);
  for (var h = 1; h <= H; h++) {
    var tg = h * f0, tol = Math.max(1.6 * df, 0.022 * tg), best = -1, be = 0;
    while (j0 < pk.length && pk[j0].f < tg - tol) j0++;
    for (j = j0; j < pk.length && pk[j].f <= tg + tol; j++) { expl += Math.min(pk[j].e, 30); if (pk[j].e > be) { be = pk[j].e; best = j; } }
    if (best >= 0) {
      var e = Math.min(be, 30);
      matched++; sumE += e; miss = 0; last = h; fsum += e * pk[best].f / h; ws += e;
      if (pk[best].f >= 1000) hf += e;
      if (h <= 12) prof[h - 1] = e;
    } else if (++miss >= 3) break;
  }
  if (!matched) return null;
  var frac = matched / last;
  return { f0: fsum / ws, n: matched, frac: frac, meanE: sumE / matched, score: sumE * frac * frac, hf: hf / sumE, prof: prof, expl: total ? expl / total : 0 };
}

function combSearch(pk, df, minHarm) {
  var none = { valid: false, f0: 0, n: 0, meanE: 0, frac: 0, hf: 0, expl: 0, prof: null };
  if (pk.length < minHarm) return none;
  var top = pk.slice().sort(function (a, b) { return b.e - a.e; }).slice(0, 10), cands = [], i, m, total = 0;
  for (i = 0; i < pk.length; i++) total += Math.min(pk[i].e, 30);
  for (i = 0; i < top.length; i++) for (m = 1; m <= 6; m++) { var f = top[i].f / m; if (f >= 45 && f <= 1800) cands.push(f); }
  var tf = top.slice().sort(function (a, b) { return a.f - b.f; });
  for (i = 1; i < tf.length; i++) { var d = tf[i].f - tf[i - 1].f; if (d >= 45 && d <= 1800) cands.push(d); }
  var res = [], smax = 0;
  for (i = 0; i < cands.length; i++) { var r = evalComb(pk, cands[i], df, total); if (r) { res.push(r); if (r.score > smax) smax = r.score; } }
  var best = null;
  for (i = 0; i < res.length; i++) if (res[i].score >= 0.9 * smax && (!best || res[i].f0 > best.f0)) best = res[i];
  if (!best) return none;
  best.valid = best.n >= minHarm && best.frac >= 0.6 && best.meanE >= 11 && best.expl >= 0.2;
  return best;
}

// ---------- algılayıcı ----------
var THR = [10.5, 9.5, 8.5], MINH = [5, 4, 4];
var RANK = { jet: 1, motor: 2, heli: 3, dron: 4 };

function Detector(fs, o) {
  o = o || {};
  this.fs = fs;
  this.N = fs >= 30000 ? 8192 : 4096;
  this.hop = this.N >> 1;
  this.hopT = this.hop / fs;
  this.df = fs / this.N;
  this.nb = this.N >> 1;
  this.sens = o.sens == null ? 1 : o.sens;
  this.calibSec = o.calibSec || 8;
  this.fft = new FFT(this.N);
  this.win = new Float64Array(this.N);
  for (var i = 0; i < this.N; i++) this.win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / this.N);
  this.ring = new Float32Array(this.N); this.rp = 0; this.cnt = 0; this.filled = 0;
  this.re = new Float64Array(this.N); this.im = new Float64Array(this.N);
  this.ph = []; this.M = 4;
  this.pAvg = new Float64Array(this.nb);
  this.db = new Float32Array(this.nb);
  this.floor = new Float32Array(this.nb);
  this.exc = new Float32Array(this.nb);
  this.eBg = new Float32Array(this.nb);
  this.tmp = new Float32Array(32);
  this.t = 0;
  // zarf (pal vuruşu) yolu
  this.hp = biquad('hp', 150, 0.707, fs); this.lp = biquad('lp', 1200, 0.707, fs);
  this.envDec = Math.round(fs / 200); this.envRate = fs / this.envDec;
  this.envAcc = 0; this.envN = 0; this.envLen = 512;
  this.env = new Float32Array(this.envLen); this.envPos = 0; this.envCount = 0;
  this.efft = new FFT(this.envLen);
  this.ere = new Float64Array(this.envLen); this.eim = new Float64Array(this.envLen);
  this.modBg = new Float32Array(this.envLen / 2);
  this.base = null;
  this.hist = [];
  this.ev = null; this.evSeq = 0;
  this.forceLearn = 0; this.steadyAcc = 0;
  this.disp = new Uint8Array(96);
  this.pers = new Float32Array(440); this.persD = Math.exp(-this.hopT / 1.2); this.hit = new Uint8Array(440);
  this.v25 = new Float32Array(25);
  this.dispMed = null;
}

Detector.prototype.push = function (x, skip) {
  var out = [], hp = this.hp, lp = this.lp, N = this.N;
  for (var i = 0; i < x.length; i++) {
    var v = x[i];
    this.ring[this.rp] = v; this.rp = (this.rp + 1) % N;
    var y = hp.b0 * v + hp.b1 * hp.x1 + hp.b2 * hp.x2 - hp.a1 * hp.y1 - hp.a2 * hp.y2;
    hp.x2 = hp.x1; hp.x1 = v; hp.y2 = hp.y1; hp.y1 = y;
    var z = lp.b0 * y + lp.b1 * lp.x1 + lp.b2 * lp.x2 - lp.a1 * lp.y1 - lp.a2 * lp.y2;
    lp.x2 = lp.x1; lp.x1 = y; lp.y2 = lp.y1; lp.y1 = z;
    if (skip) { this.envAcc = 0; this.envN = 0; } else this.envAcc += z * z;
    if (!skip && ++this.envN >= this.envDec) {
      this.env[this.envPos] = Math.sqrt(this.envAcc / this.envN);
      this.envPos = (this.envPos + 1) % this.envLen; this.envCount++; this.envAcc = 0; this.envN = 0;
    }
    if (++this.cnt >= this.hop) {
      this.cnt = 0; this.t += this.hopT; this.filled += this.hop;
      if (this.filled >= N) { var fr = this.analyze(!!skip); out.push({ fr: fr, st: this.track(fr) }); }
    }
  }
  return out;
};

Detector.prototype.learnNow = function (sec) { this.forceLearn = this.t + (sec || 5); this.ev = null; this.hist.length = 0; };

Detector.prototype.analyze = function (skip) {
  var N = this.N, nb = this.nb, re = this.re, im = this.im, ring = this.ring, rp = this.rp, win = this.win, df = this.df, i, k, j;
  if (skip) return { t: this.t, skip: true, calib: this.t < this.calibSec || this.t < this.forceLearn, lev: this.lastLev || -90, lbb: 0, rise: 0, riseM: 0, tilt: 0, flut: 0, npk: 0, tonal: { valid: false }, mod: { valid: false }, disp: this.disp };
  var mean = 0;
  for (i = 0; i < N; i++) mean += ring[i];
  mean /= N;
  for (i = 0; i < N; i++) { re[i] = (ring[(rp + i) % N] - mean) * win[i]; im[i] = 0; }
  this.fft.run(re, im);
  var p = this.ph.length >= this.M ? this.ph.shift() : new Float64Array(nb), sc = 16 / (N * N);
  for (k = 0; k < nb; k++) p[k] = (re[k] * re[k] + im[k] * im[k]) * sc;
  this.ph.push(p);
  var pAvg = this.pAvg, db = this.db, m = this.ph.length;
  for (k = 0; k < nb; k++) { var s = 0; for (j = 0; j < m; j++) s += this.ph[j][k]; s /= m; pAvg[k] = s; db[k] = 10 * Math.log(s + 1e-18) / Math.LN10; }

  // geniş bant taban: 32'lik blokların %30'luk dilimi, aralar doğrusal
  var B = 32, nblk = Math.floor(nb / B), val = new Float32Array(nblk), tmp = this.tmp, fl = this.floor, exc = this.exc;
  for (var b = 0; b < nblk; b++) { tmp.set(db.subarray(b * B, b * B + B)); tmp.sort(); val[b] = tmp[9]; }
  for (k = 0; k < nb; k++) {
    var pos = (k - B / 2) / B, b0 = Math.floor(pos), frc = pos - b0;
    if (b0 < 0) { b0 = 0; frc = 0; } else if (b0 >= nblk - 1) { b0 = nblk - 2; frc = 1; }
    fl[k] = val[b0] * (1 - frc) + val[b0 + 1] * frc; exc[k] = db[k] - fl[k];
  }

  // öğrenme: ortamdaki sabit tonları (jeneratör, şebeke uğultusu) ve taban düzeyini izle
  var calib = this.t < this.calibSec, forced = this.t < this.forceLearn;
  var quiet = !this.ev && !this.busy;
  var learn = !skip && (calib || forced || quiet);
  if (learn) {
    var a = 1 - Math.exp(-this.hopT / ((calib || forced) ? 1.2 : 25)), eBg = this.eBg;
    for (k = 0; k < nb; k++) { var ex = exc[k] > 0 ? exc[k] : 0; eBg[k] += a * (ex - eBg[k]); }
  }

  // tepe noktaları
  var thr = THR[this.sens], kLo = Math.ceil(45 / df), kHi = Math.min(nb - 8, Math.floor(Math.min(7500, this.fs / 2 - 600) / df)), pk = [];
  for (k = kLo; k <= kHi; k++) {
    var e = exc[k];
    if (e < thr || db[k] <= db[k - 1] || db[k] < db[k + 1]) continue;
    var l1 = (db[k - 6] + db[k - 5] + db[k - 4]) / 3, l2 = (db[k + 4] + db[k + 5] + db[k + 6]) / 3;
    if (db[k] - Math.min(l1, l2) < 6 || db[k] - Math.max(l1, l2) < 1.5) continue;
    var bg = Math.max(this.eBg[k - 2], this.eBg[k - 1], this.eBg[k], this.eBg[k + 1], this.eBg[k + 2]);
    if (!calib && bg > 5 && e < bg + 7) continue;
    var y0 = db[k - 1], y1 = db[k], y2 = db[k + 1], dn = y0 - 2 * y1 + y2, dd = dn ? 0.5 * (y0 - y2) / dn : 0;
    pk.push({ f: (k + dd) * df, e: e });
  }
  if (pk.length > 48) { pk.sort(function (x, y) { return y.e - x.e; }); pk.length = 48; pk.sort(function (x, y) { return x.f - y.f; }); }
  // zarf dalgalanması: son 2,5 sn, 100 ms'lik dilimler, eğilimi çıkarılmış dB sapması (konuşmada büyük, motorda küçük)
  var flut = 0, b2, q;
  if (this.envCount >= 500) {
    var L0 = this.envLen, e0 = this.env, st = this.envPos - 500 + L0, v25 = this.v25, sx0 = 0, sy0 = 0, sxx0 = 0, sxy0 = 0;
    for (b2 = 0; b2 < 25; b2++) {
      var acc = 0;
      for (i = 0; i < 20; i++) { var ee = e0[(st + b2 * 20 + i) % L0]; acc += ee * ee; }
      var dv = 10 * Math.log(acc / 20 + 1e-20) / Math.LN10;
      v25[b2] = dv; sx0 += b2; sy0 += dv; sxx0 += b2 * b2; sxy0 += b2 * dv;
    }
    var sl = (25 * sxy0 - sx0 * sy0) / (25 * sxx0 - sx0 * sx0), ic = (sy0 - sl * sx0) / 25, rs2 = 0;
    for (b2 = 0; b2 < 25; b2++) { q = v25[b2] - ic - sl * b2; rs2 += q * q; }
    flut = Math.sqrt(rs2 / 25);
  }
  // kalıcılık: aynı frekansta (±%1,2) son ~1 sn boyunca duran tepeler. Konuşma harmonikleri burada tutunamaz.
  var pers = this.pers, hit = this.hit, LG = Math.log(1.012), c;
  if (!skip) {
    for (c = 0; c < pers.length; c++) { pers[c] *= this.persD; hit[c] = 0; }
    for (i = 0; i < pk.length; i++) {
      c = Math.round(Math.log(pk[i].f / 45) / LG); pk[i].c = c;
      for (j = c - 1; j <= c + 1; j++) if (j >= 0 && j < pers.length && !hit[j]) { hit[j] = 1; pers[j] += 1 - this.persD; }
    }
  }
  var pkB = pk.filter(function (x) { return x.c != null && pers[x.c] >= 0.5; });
  // B yolu: kalıcı çizgilerden tarak (yanında konuşulsa da çalışır). A yolu: anlık tarak + düzgün zarf (gazı oynayan FPV için).
  var tB = combSearch(pkB, df, MINH[this.sens]), tonal = tB;
  if (!tB.valid) { tonal = combSearch(pk, df, MINH[this.sens]); if (tonal.valid && flut >= 3) tonal.valid = false; tonal.path = 'A'; } else tonal.path = 'B';

  // düzeyler
  var lev = 0, l1s = 0, l2s = 0, lb = 0;
  var k80 = Math.ceil(80 / df), k8k = Math.min(nb - 1, Math.floor(8000 / df));
  for (k = k80; k <= k8k; k++) lev += pAvg[k];
  var ka = Math.ceil(250 / df), kb = Math.floor(900 / df), kc = Math.ceil(1500 / df), kd = Math.floor(3000 / df);
  var km1 = Math.ceil(700 / df), km2 = Math.floor(2500 / df), lms = 0;
  for (k = ka; k <= kd; k++) { var pw = Math.pow(10, fl[k] / 10); lb += pw; if (k <= kb) l1s += pw; else if (k >= kc) l2s += pw; if (k >= km1 && k <= km2) lms += pw; }
  lev = 10 * Math.log(lev + 1e-18) / Math.LN10;
  var lbb = 10 * Math.log(lb + 1e-18) / Math.LN10, tilt = 10 * Math.log((l1s + 1e-18) / (l2s + 1e-18)) / Math.LN10;
  var lmid = 10 * Math.log(lms + 1e-18) / Math.LN10;
  if (this.base == null) { this.base = lbb; this.baseM = lmid; }
  if (learn) {
    var tau = (calib || forced) ? 1.2 : (lbb < this.base ? 3 : 40);
    this.base += (1 - Math.exp(-this.hopT / tau)) * (lbb - this.base);
    this.baseM += (1 - Math.exp(-this.hopT / ((calib || forced) ? 1.2 : (lmid < this.baseM ? 3 : 40)))) * (lmid - this.baseM);
  }
  var rise = lbb - this.base, riseM = lmid - this.baseM;

  // zarf kiplenimi (DEMON): 150–1200 Hz bandının genliği 8–40 Hz'de düzenli vuruyor mu
  var mod = { valid: false, f: 0, depth: 0, prom: 0 };
  if (this.envCount >= this.envLen) {
    var L = this.envLen, er = this.ere, ei = this.eim, env = this.env, ep = this.envPos, mm = 0;
    for (i = 0; i < L; i++) mm += env[i];
    mm /= L;
    for (i = 0; i < L; i++) { er[i] = (env[(ep + i) % L] - mm) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / L)); ei[i] = 0; }
    this.efft.run(er, ei);
    var dfm = this.envRate / L, q0 = Math.ceil(4 / dfm), q1 = Math.ceil(9.5 / dfm), q2 = Math.floor(40 / dfm), q3 = Math.floor(48 / dfm), pw2 = [], mp = new Float32Array(q3 + 2);
    for (k = q0; k <= q3 + 1; k++) { mp[k] = er[k] * er[k] + ei[k] * ei[k]; if (k <= q3) pw2.push(mp[k]); }
    var med = median(pw2) + 1e-30, pmax = 0, kmax = 0;
    for (k = q1; k <= q2; k++) if (mp[k] > pmax) { pmax = mp[k]; kmax = k; }
    // en düşük güçlü çizgi temel vuruş sayılır (üst harmoniklere takılmamak için)
    for (k = q1; k < kmax; k++) if (mp[k] >= 0.5 * pmax && mp[k] >= mp[k - 1] && mp[k] >= mp[k + 1]) { kmax = k; break; }
    var pk2 = mp[kmax], yy0 = Math.sqrt(mp[kmax - 1]), yy1 = Math.sqrt(pk2), yy2 = Math.sqrt(mp[kmax + 1]), dn2 = yy0 - 2 * yy1 + yy2;
    mod.f = (kmax + (dn2 ? 0.5 * (yy0 - yy2) / dn2 : 0)) * dfm;
    mod.depth = mm > 0 ? 4 * Math.sqrt(pk2) / (L * mm) : 0;
    mod.prom = pk2 / med;
    var mbg = this.modBg;
    if (learn) { var am = 1 - Math.exp(-this.hopT / ((calib || forced) ? 1.2 : 25)); for (k = q0; k <= q3; k++) mbg[k] += am * (mp[k] - mbg[k]); }
    var bgm = Math.max(mbg[kmax - 1], mbg[kmax], mbg[kmax + 1]);
    mod.valid = mod.depth >= 0.08 && mod.prom >= 20 && pk2 > 6 * bgm && flut < 3;
  }

  // ekran için 96 bantlık logaritmik özet (60 Hz – 8 kHz)
  var dm = median(val.subarray(1, Math.min(nblk, Math.floor(6000 / df / B))));
  this.dispMed = this.dispMed == null ? dm : this.dispMed + 0.05 * (dm - this.dispMed);
  var disp = this.disp, lf = Math.log(60), span = Math.log(8000) - lf;
  for (j = 0; j < 96; j++) {
    var f1 = Math.exp(lf + span * j / 96), f2 = Math.exp(lf + span * (j + 1) / 96), k1 = Math.max(1, Math.floor(f1 / df)), k2 = Math.min(nb - 1, Math.max(k1, Math.floor(f2 / df))), mx = -200;
    for (k = k1; k <= k2; k++) if (db[k] - fl[k] > mx) mx = db[k] - fl[k] + (fl[k] - this.dispMed) * 0.5;
    disp[j] = Math.round(255 * clamp01((mx + 4) / 40));
  }

  this.busy = tonal.valid || mod.valid || rise >= 4; this.lastLev = lev;
  return { t: this.t, skip: skip, calib: calib || forced, lev: lev, lbb: lbb, rise: rise, riseM: riseM, tilt: tilt, tonal: tonal, mod: mod, flut: flut, npk: pk.length, disp: disp };
};

// ---------- izleme: çerçevelerden olay üret ----------
Detector.prototype.track = function (fr) {
  var H = this.hist, t = fr.t, hopT = this.hopT, i;
  if (fr.calib) H.length = 0; else if (!fr.skip) H.push(fr);
  while (H.length && H[0].t < t - 8) H.shift();
  function since(sec) { var a = []; for (var q = H.length - 1; q >= 0 && H[q].t > t - sec; q--) a.push(H[q]); return a.reverse(); }
  function covers(a, sec) { return a.length >= 0.5 * sec / hopT && a[0].t <= t - sec + 3 * hopT; }
  var cls = null, conf = 0, feat = {};
  if (!fr.calib) {
    var a = since(2.5);
    if (covers(a, 2.5)) {
      var dv = [], gaps = 0, prev = false;
      for (i = 0; i < a.length; i++) { var v = a[i].tonal.valid && a[i].tonal.f0 >= 135; if (v) dv.push(a[i].tonal); if (prev && !v) gaps++; prev = v; }
      var vf = dv.length / a.length;
      if (vf >= 0.7 && gaps <= 2) {
        cls = 'dron';
        var mn = median(dv.map(function (x) { return x.n; })), me = median(dv.map(function (x) { return x.meanE; }));
        conf = 0.35 + 0.25 * clamp01((mn - 4) / 4) + 0.2 * clamp01((me - 11) / 8) + 0.2 * clamp01((vf - 0.7) / 0.3);
        feat = tonalFeat(dv);
      }
    }
    var a4 = since(4);
    if (!cls && covers(a4, 4)) {
      var mv = a4.filter(function (x) { return x.mod.valid; }), lv = a4.filter(function (x) { return x.tonal.valid && x.tonal.f0 < 135; });
      if (mv.length / a4.length >= 0.7) {
        var mf = mv.map(function (x) { return x.mod.f; }), fm = median(mf);
        if (pct(mf, 0.75) - pct(mf, 0.25) <= 1.2) {
          // motor ateşleme frekansı vuruşun tam katıysa bu büyük olasılıkla pistonlu motordur
          var eng = false;
          if (lv.length / a4.length >= 0.5) { var rr = median(lv.map(function (x) { return x.tonal.f0; })) / fm, kk = Math.round(rr); eng = kk >= 2 && kk <= 12 && Math.abs(rr - kk) / kk < 0.015; }
          if (!eng) {
            cls = 'heli';
            var md = median(mv.map(function (x) { return x.mod.depth; })), mpr = 10 * Math.log(median(mv.map(function (x) { return x.mod.prom; }))) / Math.LN10;
            var rs = median(a4.map(function (x) { return x.rise; }));
            conf = 0.38 + 0.12 * clamp01((mpr - 13) / 10) + 0.08 * clamp01((md - 0.08) / 0.3);
            if (md >= 0.3 && mpr >= 18 && rs >= 8) conf = 0.7;
            feat = { modF: fm };
          }
        }
      }
      if (!cls && lv.length / a4.length >= 0.85) {
        cls = 'motor';
        var tl = lv.map(function (x) { return x.tonal; });
        conf = Math.min(0.55, 0.3 + 0.25 * clamp01((median(tl.map(function (x) { return x.n; })) - 4) / 4));
        feat = tonalFeat(tl);
      }
    }
    var a5 = since(5);
    if (!cls && covers(a5, 5)) {
      var up = 0, tv = 0, mo = 0, rough = 0, ris = [], til = [], flu = [];
      for (i = 0; i < a5.length; i++) {
        if (a5[i].rise >= 8 && a5[i].riseM >= 6) up++;
        if (a5[i].tonal.valid) tv++;
        if (a5[i].mod.valid) mo++;
        if (i) rough += Math.abs(a5[i].lbb - a5[i - 1].lbb);
        ris.push(a5[i].rise); til.push(a5[i].tilt); flu.push(a5[i].flut);
      }
      rough /= a5.length - 1;
      if (up / a5.length >= 0.9 && tv / a5.length < 0.3 && mo / a5.length < 0.3 && rough < 1.0 && median(til) >= 6 && pct(flu, 0.8) < 1.2) {
        cls = 'jet'; conf = Math.min(0.5, 0.3 + 0.2 * clamp01((median(ris) - 8) / 10)); feat = {};
      }
    }
  }

  var closed = null, ev = this.ev;
  if (cls) {
    if (!ev) ev = this.ev = { id: ++this.evSeq, t0: t, cls: cls, conf: conf, levMax: fr.lev, f0: 0, modF: 0, prof: null };
    ev.last = t;
    if (RANK[cls] > RANK[ev.cls]) { ev.cls = cls; ev.conf = conf; } else if (cls === ev.cls && conf > ev.conf) ev.conf = conf;
    if (cls === ev.cls) { if (feat.f0) { ev.f0 = feat.f0; ev.prof = feat.prof; ev.f0lo = feat.f0lo; ev.f0hi = feat.f0hi; } if (feat.modF) ev.modF = feat.modF; }
    if (fr.lev > ev.levMax) ev.levMax = fr.lev;
    if (fr.tonal.valid) { ev.nH = fr.tonal.n; ev.hf = fr.tonal.hf; }
  }
  if (ev) {
    ev.dur = t - ev.t0; ev.lev = fr.lev;
    var w = since(4), sx = 0, sy = 0, sxx = 0, sxy = 0, n = w.length;
    for (i = 0; i < n; i++) { var x = w[i].t - t; sx += x; sy += w[i].lev; sxx += x * x; sxy += x * w[i].lev; }
    var den = n * sxx - sx * sx;
    ev.slope = n > 8 && den ? (n * sxy - sx * sy) / den : 0;
    ev.trend = ev.slope > 0.8 ? 1 : ev.slope < -0.8 ? -1 : 0;
    // uzun süre hiç değişmeyen, emin olunamayan kaynak ortam sayılır (emin olunan dron için yapılmaz)
    if (ev.conf < 0.6) {
      if (Math.abs(ev.slope) < 0.3) this.steadyAcc += hopT;
      if (this.steadyAcc > 90) { closed = ev; closed.absorbed = true; this.steadyAcc = 0; this.learnNow(6); ev = null; }
    } else this.steadyAcc = 0;
    if (ev && !cls && t - ev.last > 4) { closed = ev; this.ev = null; ev = null; }
  }
  if (!ev && !this.ev && this.steadyAcc > 0) this.steadyAcc = Math.max(0, this.steadyAcc - 0.5 * hopT);
  return { t: t, calib: fr.calib, calibLeft: Math.max(0, this.calibSec - t), ev: ev, closed: closed };
};

function tonalFeat(tl) {
  var f0s = tl.map(function (x) { return x.f0; }), prof = new Float32Array(12), i, j, nrm = 0;
  for (i = 0; i < tl.length; i++) for (j = 0; j < 12; j++) prof[j] += tl[i].prof[j];
  for (j = 0; j < 12; j++) nrm += prof[j] * prof[j];
  nrm = Math.sqrt(nrm) || 1;
  for (j = 0; j < 12; j++) prof[j] /= nrm;
  return { f0: median(f0s), f0lo: pct(f0s, 0.1), f0hi: pct(f0s, 0.9), prof: prof };
}

// ---------- ses kaydı (imza) ----------
// frames: kayıt süresince toplanan çerçeveler. Yeterince net değilse null döner.
function sigFromFrames(frames) {
  var fr = frames.filter(function (x) { return !x.skip; });
  if (fr.length < 20) return null;
  var tv = fr.filter(function (x) { return x.tonal.valid; }), mv = fr.filter(function (x) { return x.mod.valid; });
  if (tv.length / fr.length >= 0.5) {
    var ft = tonalFeat(tv.map(function (x) { return x.tonal; }));
    return { cls: ft.f0 >= 135 ? 'dron' : 'motor', f0: +ft.f0.toFixed(1), f0lo: +ft.f0lo.toFixed(1), f0hi: +ft.f0hi.toFixed(1), prof: Array.prototype.map.call(ft.prof, function (x) { return +x.toFixed(3); }), q: +(tv.length / fr.length).toFixed(2) };
  }
  if (mv.length / fr.length >= 0.5) return { cls: 'heli', modF: +median(mv.map(function (x) { return x.mod.f; })).toFixed(2), q: +(mv.length / fr.length).toFixed(2) };
  return null;
}

// 0..1 benzerlik
function matchSig(sig, ev) {
  if (!sig || !ev) return 0;
  var comb = function (c) { return c === 'dron' || c === 'motor'; };
  if (comb(sig.cls) && comb(ev.cls) && ev.f0 && ev.prof) {
    var lo = sig.f0lo * 0.9, hi = sig.f0hi * 1.12, f = ev.f0, d = f < lo ? Math.log(lo / f) : f > hi ? Math.log(f / hi) : 0;
    var f0s = clamp01(1 - d / 0.1), ma = 0, mb = 0, j, sab = 0, saa = 0, sbb = 0;
    for (j = 0; j < 12; j++) { ma += sig.prof[j] / 12; mb += ev.prof[j] / 12; }
    for (j = 0; j < 12; j++) { var x = sig.prof[j] - ma, y = ev.prof[j] - mb; sab += x * y; saa += x * x; sbb += y * y; }
    return 0.6 * f0s + 0.4 * clamp01(saa && sbb ? sab / Math.sqrt(saa * sbb) : 0);
  }
  if (sig.cls === 'heli' && ev.cls === 'heli' && ev.modF) return clamp01(1 - Math.abs(ev.modF - sig.modF) / 3);
  return 0;
}

// ---------- bizim mi, yabancı mı ----------
var FAMILY = { dron: 'dron', fpv: 'dron', iha: 'motor', heli: 'heli', jet: 'jet' };
// list: [{name,type,sig,flyUntil}], now: ms. Döner: {status:'bizim'|'dogrula'|'yabanci', who, why, sim}
function decide(ev, list, now) {
  var i, a, s, best = null, bs = 0;
  for (i = 0; i < list.length; i++) {
    a = list[i];
    if (!(a.flyUntil > now)) continue;
    s = a.sig ? matchSig(a.sig, ev) : 0;
    var fam = FAMILY[a.type], same = fam === ev.cls || (fam === 'dron' && ev.cls === 'motor' && s >= 0.5) || (fam === 'motor' && ev.cls === 'dron' && s >= 0.5);
    if (a.sig && a.sig.cls !== 'jet' ? (same && s >= 0.5) : same) return { status: 'bizim', who: a.name, why: 'bildirimli', sim: s };
  }
  for (i = 0; i < list.length; i++) { a = list[i]; if (!a.sig) continue; s = matchSig(a.sig, ev); if (s > bs) { bs = s; best = a; } }
  if (best && bs >= 0.75) return { status: 'dogrula', who: best.name, why: 'bildirimsiz', sim: bs };
  return ev.conf >= 0.6 ? { status: 'yabanci', who: null, why: 'kayitsiz', sim: bs } : { status: 'dogrula', who: null, why: 'emin-degil', sim: bs };
}

var api = { FFT: FFT, Detector: Detector, sigFromFrames: sigFromFrames, matchSig: matchSig, decide: decide, FAMILY: FAMILY, median: median, pct: pct };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GozcuCore = api;
})(typeof self !== 'undefined' ? self : this);
