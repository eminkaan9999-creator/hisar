/* Hisar Gözcü – kamera hareket izleyici.
   Sabit duran kamerada, gökyüzünde düzgün ilerleyen küçük cisimleri bulur.
   Kuşu drondan ayırmaz; yalnızca "şurada hareket var" der. */
(function (root) {
'use strict';

function Motion(w, h) {
  this.w = w; this.h = h; this.bg = null; this.seq = 0; this.tracks = [];
  this.mask = new Uint8Array(w * h); this.stack = new Int32Array(w * h);
}

// g: w*h gri görüntü (0..255), t: saniye. Döner: {moved, tracks:[{id,x,y,w,h,age}]}
Motion.prototype.update = function (g, t) {
  var w = this.w, h = this.h, n = w * h, bg = this.bg, mask = this.mask, i;
  if (!bg) { bg = this.bg = new Float32Array(n); for (i = 0; i < n; i++) bg[i] = g[i]; return { moved: false, tracks: [] }; }
  var sum = 0, m = 0;
  for (i = 0; i < n; i += 7) { sum += Math.abs(g[i] - bg[i]); m++; }
  var thr = Math.max(12, 5 * sum / m + 6), cnt = 0;
  for (i = 0; i < n; i++) { var d = g[i] - bg[i]; if (d > thr || d < -thr) { mask[i] = 1; cnt++; } else mask[i] = 0; }
  var moved = cnt > 0.02 * n, a = moved ? 0.5 : 0.06;
  for (i = 0; i < n; i++) bg[i] += a * (g[i] - bg[i]);
  if (moved) { this.tracks.length = 0; return { moved: true, tracks: [] }; }   // kamera oynadı ya da ışık değişti

  // bağlı bileşenler (8 komşu)
  var blobs = [], st = this.stack;
  for (i = 0; i < n && blobs.length < 60; i++) {
    if (mask[i] !== 1) continue;
    var sp = 0, area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, sxm = 0, sym = 0;
    st[sp++] = i; mask[i] = 2;
    while (sp) {
      var p = st[--sp], px = p % w, py = (p - px) / w;
      area++; sxm += px; sym += py;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var qx = px + dx, qy = py + dy;
        if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
        var q = qy * w + qx;
        if (mask[q] === 1) { mask[q] = 2; st[sp++] = q; }
      }
    }
    if (area >= 2 && area <= 900) blobs.push({ x: sxm / area, y: sym / area, x0: x0, y0: y0, x1: x1, y1: y1, used: false });
  }
  if (blobs.length >= 60) { this.tracks.length = 0; return { moved: true, tracks: [] }; }       // sahne çok kıpırtılı

  // izleme: en yakın leke, tahmin edilen konuma göre
  var T = this.tracks, j, k;
  for (j = 0; j < T.length; j++) {
    var tr = T[j], dt = t - tr.t, ex = tr.x + tr.vx * dt, ey = tr.y + tr.vy * dt, best = -1, bd = 45 * 45;
    for (k = 0; k < blobs.length; k++) { if (blobs[k].used) continue; var ddx = blobs[k].x - ex, ddy = blobs[k].y - ey, dd = ddx * ddx + ddy * ddy; if (dd < bd) { bd = dd; best = k; } }
    if (best >= 0) {
      var b = blobs[best]; b.used = true;
      var step = Math.sqrt((b.x - tr.x) * (b.x - tr.x) + (b.y - tr.y) * (b.y - tr.y));
      if (dt > 0) { tr.vx = 0.6 * tr.vx + 0.4 * (b.x - tr.x) / dt; tr.vy = 0.6 * tr.vy + 0.4 * (b.y - tr.y) / dt; }
      tr.path += step; tr.x = b.x; tr.y = b.y; tr.t = t; tr.hits++; tr.miss = 0;
      tr.bx = b.x0; tr.by = b.y0; tr.bw = b.x1 - b.x0 + 1; tr.bh = b.y1 - b.y0 + 1;
    } else tr.miss++;
  }
  for (k = 0; k < blobs.length; k++) if (!blobs[k].used) {
    var nb = blobs[k];
    T.push({ id: ++this.seq, x: nb.x, y: nb.y, sx: nb.x, sy: nb.y, t: t, t0: t, vx: 0, vy: 0, hits: 1, miss: 0, path: 0, bx: nb.x0, by: nb.y0, bw: nb.x1 - nb.x0 + 1, bh: nb.y1 - nb.y0 + 1 });
  }
  var out = [];
  for (j = T.length - 1; j >= 0; j--) {
    var u = T[j];
    if (u.miss > 4) { T.splice(j, 1); continue; }
    var net = Math.sqrt((u.x - u.sx) * (u.x - u.sx) + (u.y - u.sy) * (u.y - u.sy));
    // onaylı iz: en az 5 kez görülmüş, en az 10 piksel yol almış ve düzgün ilerliyor (yaprak, titreme elenir)
    if (u.hits >= 5 && net >= 10 && net / (u.path + 1e-6) >= 0.6 && u.miss <= 2) out.push({ id: u.id, x: u.bx, y: u.by, w: u.bw, h: u.bh, age: t - u.t0 });
  }
  return { moved: false, tracks: out };
};

var api = { Motion: Motion };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GozcuCam = api;
})(typeof self !== 'undefined' ? self : this);
