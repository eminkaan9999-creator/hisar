/* HİSAR UÇAN GÖZ — saha yaşamı: uzak gölge örtüsü, harita görüntüsü, yolda giden araçlar */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, C = UG.WORLD, P = UG.World.prototype, M = UG.models;
  const HALF = C.HALF, ROAD = C.ROAD, TRACKS = C.TRACKS;
  const LANE = 1.65;
  const _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // dışbükey örtü (küçük nokta kümeleri için)
  const hull = (pts) => {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    lo.pop(); up.pop();
    return lo.concat(up);
  };

  /* ---------- uzak gölge örtüsü: güneşin yönüne göre ağaç ve yapı gölgeleri, kuşbakışı ---------- */
  P._farMask = function (name) {
    this.farTex = this.farTex || {};
    if (this.farTex[name]) return this.farTex[name];
    const a = UG.ATMO[name], S = 2048, k = S / (HALF * 2);
    const cv = canvas(S, S), g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#000'; g.strokeStyle = '#000';
    const d = a.dir, hl = Math.hypot(d[0], d[2]) || 1;
    const len = Math.min(hl / Math.max(d[1], 0.05), 5.2);             // bir metre yükseklik başına gölge uzunluğu
    const ux = -d[0] / hl, uz = -d[2] / hl, px = -uz, pz = ux;
    const X = (x) => (x + HALF) * k, Z = (z) => (z + HALF) * k, ang = Math.atan2(uz, ux);
    for (const t of this.trees) {
      const s = t.s;
      g.lineWidth = Math.max(1, 0.45 * s * k);
      if (t.kind === 0) {                                             // çam: taban dairesi + tepeye uzanan üçgen
        const H = s * 6.6, r = 1.3 * s, b = 0.9 * s * len, bx = t.x + ux * b, bz = t.z + uz * b;
        g.beginPath(); g.arc(X(bx), Z(bz), r * k, 0, 6.2832); g.fill();
        g.beginPath(); g.moveTo(X(bx + px * r), Z(bz + pz * r)); g.lineTo(X(t.x + ux * H * len), Z(t.z + uz * H * len)); g.lineTo(X(bx - px * r), Z(bz - pz * r)); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(X(t.x), Z(t.z)); g.lineTo(X(bx), Z(bz)); g.stroke();
      } else {                                                        // yapraklı: uzamış elips
        const cy = 3.9 * s * len, bx = t.x + ux * cy, bz = t.z + uz * cy;
        g.beginPath(); g.ellipse(X(bx), Z(bz), 2.0 * s * len * k, 1.85 * s * k, ang, 0, 6.2832); g.fill();
        g.beginPath(); g.moveTo(X(t.x), Z(t.z)); g.lineTo(X(bx), Z(bz)); g.stroke();
      }
    }
    const poly = (pts) => { const h = hull(pts); g.beginPath(); g.moveTo(h[0][0], h[0][1]); for (let i = 1; i < h.length; i++) g.lineTo(h[i][0], h[i][1]); g.closePath(); g.fill(); };
    for (const b of this.boxes) {
      const gy = Math.max(this.heightAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), 0), h1 = b.y1 - gy;
      if (h1 < 1) continue;
      const h0 = Math.max(0, b.y0 - gy), pts = [];
      for (const h of [h0, h1]) for (const c of [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]) pts.push([X(c[0] + ux * h * len), Z(c[1] + uz * h * len)]);
      poly(pts);
    }
    for (const c of this.cyls) {
      const gy = Math.max(this.heightAt(c.x, c.z), 0), h1 = c.y1 - gy;
      if (h1 < 1) continue;
      const h0 = Math.max(0, c.y0 - gy), pts = [];
      for (const h of [h0, h1]) { g.beginPath(); g.arc(X(c.x + ux * h * len), Z(c.z + uz * h * len), c.r * k, 0, 6.2832); g.fill(); for (const sg of [-1, 1]) pts.push([X(c.x + ux * h * len + px * c.r * sg), Z(c.z + uz * h * len + pz * c.r * sg)]); }
      poly(pts);
    }
    g.globalAlpha = 0.5;                                              // kenarları yumuşat
    g.drawImage(cv, 1, 0); g.drawImage(cv, 0, 1); g.drawImage(cv, -1, -1);
    g.globalAlpha = 1;
    const src = g.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S);
    for (let i = 0; i < out.length; i++) out[i] = src[i * 4];
    const tex = new THREE.DataTexture(out, S, S, THREE.LuminanceFormat);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
    tex.needsUpdate = true;
    this.farTex[name] = tex;
    return tex;
  };

  /* ---------- harita görüntüsü (kuzey yukarıda): yüzey türü, kabartma, su, yollar, yapılar ---------- */
  P.mapCanvas = function () {
    if (this._map) return this._map;
    const S = 512, cv = canvas(S, S), g = cv.getContext('2d'), img = g.createImageData(S, S), d = img.data;
    const sp = this.splat.image.data, k = S / (HALF * 2), e = 3.4;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = -HALF + (i + 0.5) / k, z = -HALF + (j + 0.5) / k, y = this.heightAt(x, z), q = (j * S + i) * 4;
      let r, gg, b;
      if (y < 0) { const t = U.clamp(-y / 6, 0, 1); r = 70 - 46 * t; gg = 132 - 70 * t; b = 142 - 56 * t; }
      else {
        const wr = sp[q] / 255, wd = sp[q + 1] / 255, wk = sp[q + 2] / 255, wg = Math.max(0, 1 - wr - wd - wk);
        r = 84 * wg + 116 * wr + 156 * wd + 132 * wk; gg = 110 * wg + 118 * wr + 134 * wd + 128 * wk; b = 60 * wg + 74 * wr + 100 * wd + 120 * wk;
        const sh = (0.86 + U.clamp((this.heightAt(x + e, z) - this.heightAt(x - e, z) + this.heightAt(x, z + e) - this.heightAt(x, z - e)) * 0.05, -0.3, 0.3)) * (0.78 + 0.44 * sp[q + 3] / 255);
        r *= sh; gg *= sh; b *= sh;
      }
      d[q] = r; d[q + 1] = gg; d[q + 2] = b; d[q + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const X = (x) => (x + HALF) * k, Z = (z) => (z + HALF) * k;
    g.fillStyle = 'rgba(34,62,34,0.6)';
    for (const t of this.trees) g.fillRect(X(t.x) - 1, Z(t.z) - 1, 2, 2);
    const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); g.stroke(); };
    for (const t of TRACKS) line(t.p, 1.5, 'rgba(196,172,128,0.9)');
    line(ROAD.pts, 3.2, 'rgba(226,222,208,0.9)'); line(ROAD.pts, 2, '#3b3d41');
    g.fillStyle = '#cfc8b6'; g.strokeStyle = 'rgba(30,30,28,0.7)'; g.lineWidth = 0.6;
    for (const b of this.boxes) {
      const w = (b.x1 - b.x0) * k, h = (b.z1 - b.z0) * k;
      if (b.y1 - b.y0 < 2.4 || w * h < 1.2) continue;
      g.fillRect(X(b.x0), Z(b.z0), Math.max(1.4, w), Math.max(1.4, h)); g.strokeRect(X(b.x0), Z(b.z0), Math.max(1.4, w), Math.max(1.4, h));
    }
    g.strokeStyle = '#19d3c5'; g.lineWidth = 1.2;
    for (const key in this.pads) { const p = this.pads[key]; g.beginPath(); g.arc(X(p.x), Z(p.z), Math.max(1.8, p.r * k), 0, 6.2832); g.stroke(); }
    this._map = cv;
    return cv;
  };

  /* ---------- yol üstünde konum: s (m, üs ucundan), lane (m, +s yönüne göre sağ +) ---------- */
  P.roadPose = function (s, lane, out) {
    const Y = this.yol, pts = Y.pts, n = pts.length;
    const f = U.clamp(s / Y.seg, 0, n - 1.001), i = f | 0, u = f - i;
    const a = pts[i], b = pts[i + 1], p0 = pts[Math.max(0, i - 1)], p3 = pts[Math.min(n - 1, i + 2)];
    let tx = (b[0] - p0[0]) * (1 - u) + (p3[0] - a[0]) * u, tz = (b[1] - p0[1]) * (1 - u) + (p3[1] - a[1]) * u;
    const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    out.x = a[0] + (b[0] - a[0]) * u - tz * lane; out.z = a[1] + (b[1] - a[1]) * u + tx * lane;
    out.tx = tx; out.tz = tz;
    return out;
  };
  // nesneyi yola oturt: (dx, dz) gidiş yönü; arazi eğimine yatar
  P.seat = function (obj, x, z, dx, dz) {
    const e = 2.2, y = this.heightAt(x, z) + 0.09;
    _n.set(this.heightAt(x - e, z) - this.heightAt(x + e, z), 2 * e, this.heightAt(x, z - e) - this.heightAt(x, z + e)).normalize();
    _e.set(0, Math.atan2(-dx, -dz), 0);
    obj.position.set(x, y, z);
    obj.quaternion.setFromUnitVectors(_up, _n).multiply(_q.setFromEuler(_e));
    return y;
  };

  /* ---------- yol trafiği: köy yolunda gidip gelen sivil araçlar ---------- */
  P._traffic = function () {
    const L = this.yol.len, rnd = U.rng(7007);
    const defs = [['oto', 0xd9d9d4, 0.3, 1, 12.5], ['pikap', 0x5d7890, 0.52, -1, 11], ['oto', 0x8e2f28, 0.72, 1, 13.5], ['kamyon', 0, 0.9, -1, 9]];
    const T = (this.traffic = { on: true, L, s0: 14, cars: [], rnd, pose: {} });
    for (const d of defs) {
      const obj = new THREE.Group(), mesh = M.vehicle(d[0], d[1] || undefined), z = M.vehicleSize[d[0]];
      mesh.castShadow = true; mesh.receiveShadow = true;
      obj.add(mesh);
      const lights = M.carLights(d[0]);
      lights.visible = false;
      obj.add(lights);
      this.nightOnly.push(lights);
      this.scene.add(obj);
      const c = { obj, kind: d[0], s: d[2] * L, dir: d[3], v: d[4] * 0.8, vmax: d[4], state: 'drive', t: 0, x: 0, y: 0, z: 0, dx: 0, dz: -1, len: z[0], wid: z[1], hgt: z[2] };
      T.cars.push(c);
      this._carPlace(c);
    }
    this.registerHot(M.hotMaterial());
  };
  P._carPlace = function (c) {
    const T = this.traffic, p = T.pose;
    if (c.state === 'turn') {                                         // yol sonunda U dönüşü
      const u = c.t, cs = Math.cos(Math.PI * u), sn = Math.sin(Math.PI * u);
      this.roadPose(T.s0 - 2.6 * sn, -LANE * cs, p);
      c.dx = -p.tx * cs - p.tz * sn; c.dz = -p.tz * cs + p.tx * sn;
    } else {
      this.roadPose(c.s, LANE * c.dir, p);
      c.dx = p.tx * c.dir; c.dz = p.tz * c.dir;
    }
    c.x = p.x; c.z = p.z;
    c.y = this.seat(c.obj, p.x, p.z, c.dx, c.dz);
  };
  P.setTraffic = function (on) {
    const T = this.traffic;
    if (!T) return;
    T.on = !!on;
    for (const c of T.cars) c.obj.visible = T.on && c.state !== 'gone';
  };
  P.updateTraffic = function (dt) {
    const T = this.traffic;
    if (!T || !T.on || dt <= 0) return;
    const V = this.koy;
    for (const c of T.cars) {
      if (c.state === 'gone') {                                       // haritanın dışında: bir süre sonra geri gelir
        c.t -= dt;
        if (c.t <= 0) { c.state = 'drive'; c.dir = -1; c.s = T.L - 3; c.v = c.vmax; c.obj.visible = true; this._carPlace(c); }
        continue;
      }
      if (c.state === 'wait') { c.t -= dt; if (c.t <= 0) { c.state = 'turn'; c.t = 0; } }
      else if (c.state === 'turn') { c.t += dt / 3.4; if (c.t >= 1) { c.state = 'drive'; c.dir = 1; c.s = T.s0; c.v = 1.5; } }
      else {
        let vt = c.vmax;
        if (V && Math.hypot(c.x - V.x, c.z - V.z) < V.r + 18) vt = Math.min(vt, 6.5);     // köy içinde yavaş
        for (const o of T.cars) {
          if (o === c || o.dir !== c.dir || o.state !== 'drive') continue;
          const gap = (o.s - c.s) * c.dir;
          if (gap > 0 && gap < 26) vt = Math.min(vt, gap < 12 ? 0 : o.v);
        }
        if (c.dir < 0) {
          const rem = c.s - T.s0;
          vt = Math.min(vt, Math.max(0.5, rem * 0.45));
          if (rem < 0.4) { c.state = 'wait'; c.t = 3 + T.rnd() * 8; c.v = 0; vt = 0; }
        }
        c.v += U.clamp(vt - c.v, -6 * dt, 2.4 * dt);
        c.s += c.v * c.dir * dt;
        if (c.dir > 0 && c.s > T.L - 2) { c.state = 'gone'; c.obj.visible = false; c.t = 5 + T.rnd() * 16; continue; }
      }
      this._carPlace(c);
    }
  };
  // drone bir araca çarpıyor mu?
  P.hitVehicle = function (px, py, pz, rad) {
    const T = this.traffic;
    if (!T || !T.on) return false;
    for (const c of T.cars) {
      if (c.state === 'gone') continue;
      const ex = px - c.x, ez = pz - c.z;
      if (ex * ex + ez * ez > 36 || py - c.y > c.hgt + rad || py < c.y - 0.5) continue;
      const along = ex * c.dx + ez * c.dz, side = -ex * c.dz + ez * c.dx;
      if (Math.abs(along) < c.len / 2 + rad && Math.abs(side) < c.wid / 2 + rad) return true;
    }
    return false;
  };
})();
