/* HİSAR UÇAN GÖZ — dokular: fotoğraf dokularını yükler, eksik olanları kodla üretir */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const T = (UG.tex = { map: {}, img: {}, base: 'tex/' });

  const FILES = {
    grass: 'grass.jpg', ground: 'ground.jpg', dirt: 'dirt.jpg', rock: 'rock.jpg', gravel: 'gravel.jpg',
    concrete: 'concrete.jpg', waterN: 'water_n.jpg', bush: 'bush.webp',
    sky_gunduz: 'sky_gunduz.jpg', sky_gunbatimi: 'sky_gunbatimi.jpg', sky_gece: 'sky_gece.jpg', sky_sis: 'sky_sis.jpg',
  };
  const FALLBACK = {
    grass: '#3f6a22', ground: '#55602c', dirt: '#8a6a3c', rock: '#8e8a82', gravel: '#b3a78f', concrete: '#c9cbc8',
    waterN: '#8080ff', bush: '#4f6a34', sky_gunduz: '#6f9fd0', sky_gunbatimi: '#c9906a', sky_gece: '#0a0f1c', sky_sis: '#b8c0c6',
  };

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  T.canvas = canvas;

  function tex(src, opt) {
    opt = opt || {};
    const t = new THREE.Texture(src);
    t.wrapS = t.wrapT = opt.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.encoding = opt.linear ? THREE.LinearEncoding : THREE.sRGBEncoding;
    t.anisotropy = opt.aniso === false ? 1 : T.aniso || 4;
    if (opt.noMip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    t.needsUpdate = true;
    return t;
  }
  T.make = tex;

  // yükseklik (gri) tuvalinden normal haritası üret
  T.normalFrom = (cv, strength) => {
    const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData(0, 0, w, h).data;
    const out = canvas(w, h), g = out.getContext('2d'), id = g.createImageData(w, h), d = id.data;
    const L = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = ((L(x - 1, y) - L(x + 1, y)) / 255) * strength, ny = ((L(x, y + 1) - L(x, y - 1)) / 255) * strength;
      const l = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (y * w + x) * 4;
      d[i] = (nx * l * 0.5 + 0.5) * 255; d[i + 1] = (ny * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    return out;
  };

  T.load = (renderer, onProgress) => new Promise((resolve) => {
    T.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const names = Object.keys(FILES);
    let done = 0;
    const fin = (n, img) => {
      T.img[n] = img;
      done++;
      if (onProgress) onProgress(done / names.length);
      if (done === names.length) { build(); resolve(); }
    };
    names.forEach((n) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';   // başka adresten gelirse de dokuya çevrilebilsin; izin yoksa düz renge düşer
      img.onload = () => fin(n, img);
      img.onerror = () => fin(n, null);
      img.src = T.base + FILES[n];
    });
  });

  function flat(color, w, h) {
    const c = canvas(w || 8, h || 8), g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function build() {
    const M = T.map, I = T.img;
    for (const n in FILES) {
      const sky = n.indexOf('sky_') === 0;
      const src = I[n] || flat(FALLBACK[n], sky ? 16 : 8, 8);
      M[n] = tex(src, { linear: n === 'waterN', noMip: sky, aniso: !sky, clamp: false });
      if (sky) { M[n].wrapT = THREE.ClampToEdgeWrapping; M[n].magFilter = THREE.LinearFilter; }
    }
    const rnd = U.rng(424242);

    /* büyük ölçekli ton farkı için gürültü */
    {
      const c = canvas(256, 256), g = c.getContext('2d'), id = g.createImageData(256, 256), d = id.data;
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        // döşenebilir: dört köşeden karıştır
        const f = (px, py) => U.fbm(px * 0.045, py * 0.045, 4, 91);
        const u = x / 256, v = y / 256;
        const n = f(x, y) * (1 - u) * (1 - v) + f(x - 256, y) * u * (1 - v) + f(x, y - 256) * (1 - u) * v + f(x - 256, y - 256) * u * v;
        const k = U.clamp((n - 0.5) * 1.9 + 0.5, 0, 1) * 255, i = (y * 256 + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = k; d[i + 3] = 255;
      }
      g.putImageData(id, 0, 0);
      M.noise = tex(c, { linear: true });
    }

    /* taş duvar: kaya fotoğrafı üstüne kesme taş sıraları */
    {
      const S = 512, c = canvas(S, S), g = c.getContext('2d');
      const hc = canvas(S, S), hg = hc.getContext('2d');
      if (I.rock) g.drawImage(I.rock, 0, 0, S, S); else { g.fillStyle = '#9a958c'; g.fillRect(0, 0, S, S); }
      g.globalCompositeOperation = 'multiply'; g.fillStyle = '#e6d6b6'; g.fillRect(0, 0, S, S);
      g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(120,104,80,0.28)'; g.fillRect(0, 0, S, S);
      g.globalCompositeOperation = 'source-over';
      hg.fillStyle = '#8a8a8a'; hg.fillRect(0, 0, S, S);
      const rows = 8, rh = S / rows;
      for (let r = 0; r < rows; r++) {
        let x = -Math.floor(rnd() * 70) - (r % 2) * 38;
        const y = r * rh;
        while (x < S) {
          const w = 74 + Math.floor(rnd() * 64);
          for (const ox of [0, S]) {
            const X = x + ox;
            if (X > S || X + w < 0) continue;
            const tone = rnd();
            g.fillStyle = tone > 0.5 ? 'rgba(255,244,220,' + (0.03 + rnd() * 0.13) + ')' : 'rgba(40,30,18,' + (0.03 + rnd() * 0.16) + ')';
            g.fillRect(X + 2, y + 2, w - 4, rh - 4);
            g.strokeStyle = 'rgba(46,38,28,0.62)'; g.lineWidth = 3.2; g.strokeRect(X + 0.5, y + 0.5, w, rh);
            g.strokeStyle = 'rgba(255,246,226,0.20)'; g.lineWidth = 1.2;
            g.beginPath(); g.moveTo(X + 3, y + 3.5); g.lineTo(X + w - 3, y + 3.5); g.stroke();
            const hv = 150 + Math.floor(rnd() * 70);
            hg.fillStyle = 'rgb(' + hv + ',' + hv + ',' + hv + ')'; hg.fillRect(X + 3, y + 3, w - 6, rh - 6);
            hg.strokeStyle = '#303030'; hg.lineWidth = 4; hg.strokeRect(X + 0.5, y + 0.5, w, rh);
          }
          x += w;
        }
      }
      // taş yüzeyi pürüzü
      if (I.rock) { hg.globalAlpha = 0.35; hg.globalCompositeOperation = 'overlay'; hg.drawImage(I.rock, 0, 0, S, S); hg.globalAlpha = 1; hg.globalCompositeOperation = 'source-over'; }
      M.stone = tex(c);
      M.stoneN = tex(T.normalFrom(hc, 2.6), { linear: true });
    }

    /* oluklu sac (hangar, konteyner) */
    {
      const S = 256, c = canvas(S, S), g = c.getContext('2d'), hc = canvas(S, S), hg = hc.getContext('2d');
      for (let x = 0; x < S; x++) {
        const s = Math.sin((x / S) * Math.PI * 2 * 8);
        const v = Math.round(200 + s * 34);
        g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(x, 0, 1, S);
        const hv = Math.round(128 + s * 110);
        hg.fillStyle = 'rgb(' + hv + ',' + hv + ',' + hv + ')'; hg.fillRect(x, 0, 1, S);
      }
      for (let i = 0; i < 260; i++) { // akıntı lekeleri, pas
        const x = rnd() * S, y = rnd() * S, l = 10 + rnd() * 70;
        g.fillStyle = rnd() > 0.6 ? 'rgba(96,58,30,' + (0.05 + rnd() * 0.12) + ')' : 'rgba(20,22,22,' + (0.04 + rnd() * 0.1) + ')';
        g.fillRect(x, y, 1 + rnd() * 2.5, l);
      }
      M.sac = tex(c);
      M.sacN = tex(T.normalFrom(hc, 3.2), { linear: true });
    }

    /* karbon fiber dokuma (drone gövdesi) */
    {
      const S = 64, c = canvas(S, S), g = c.getContext('2d');
      g.fillStyle = '#17191b'; g.fillRect(0, 0, S, S);
      const q = 8;
      for (let y = 0; y < S / q; y++) for (let x = 0; x < S / q; x++) {
        const k = (x + y) % 4;
        const gr = g.createLinearGradient(x * q, y * q, x * q + (k < 2 ? q : 0), y * q + (k < 2 ? 0 : q));
        gr.addColorStop(0, k < 2 ? '#3b4044' : '#24282b'); gr.addColorStop(1, k < 2 ? '#1c1f21' : '#33383c');
        g.fillStyle = gr; g.fillRect(x * q, y * q, q, q);
      }
      M.carbon = tex(c);
    }

    /* çam: yandan görünüş, üstten dal ve kabuk tek dokuda */
    {
      const c = canvas(512, 512), g = c.getContext('2d');
      const greens = ['#16301c', '#1e3d24', '#25492a', '#2f5a30', '#3b6a37', '#4c7c40'];
      const needle = (x, y, ang, l) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l); g.stroke(); };
      const branch = (x, y, ang, len, droop, dense) => {
        const n = Math.max(5, Math.floor(len / 2.6));
        for (let i = 0; i <= n; i++) {
          const t = i / n, px = x + Math.cos(ang) * len * t, py = y + Math.sin(ang) * len * t + droop * len * t * t;
          const k = dense || 5;
          for (let j = 0; j < k; j++) {
            g.strokeStyle = greens[Math.floor(rnd() * rnd() * greens.length * 1.6) % greens.length];
            g.lineWidth = 1.2 + rnd() * 1.1;
            needle(px + (rnd() - 0.5) * 3, py + (rnd() - 0.5) * 3, ang + (rnd() - 0.5) * 2.6, (4 + rnd() * 8) * (1 - t * 0.35));
          }
        }
      };
      // yandan ağaç (sol yarı: 256 x 512)
      g.lineCap = 'round';
      const cx = 128, top = 10, bot = 468;
      g.fillStyle = '#17301d';
      g.beginPath(); g.moveTo(cx, top + 6);
      for (let y = top + 6; y <= bot; y += 14) { const hw = 4 + Math.pow((y - top) / (bot - top), 0.9) * 96 * (0.72 + rnd() * 0.34); g.lineTo(cx + hw, y + rnd() * 8); g.lineTo(cx + hw * 0.55, y + 10); }
      g.lineTo(cx, bot);
      for (let y = bot; y >= top + 6; y -= 14) { const hw = 4 + Math.pow((y - top) / (bot - top), 0.9) * 96 * (0.72 + rnd() * 0.34); g.lineTo(cx - hw * 0.55, y + 10); g.lineTo(cx - hw, y + rnd() * 8); }
      g.closePath(); g.fill();
      for (let y = bot; y >= top; y -= 6.5) {
        const k = Math.pow((y - top) / (bot - top), 0.9);
        const hw = (5 + k * 112) * (0.7 + rnd() * 0.4);
        const dr = 0.10 + rnd() * 0.2;
        branch(cx, y, 0.12 + rnd() * 0.2, hw, dr, 5);
        branch(cx, y, Math.PI - 0.12 - rnd() * 0.2, hw, dr, 5);
        if (rnd() > 0.4) branch(cx + (rnd() - 0.5) * 20, y + 4, rnd() > 0.5 ? 0.4 : Math.PI - 0.4, hw * 0.5, 0.2, 4);
      }
      g.fillStyle = '#4b3a28'; g.fillRect(cx - 7, bot - 6, 14, 512 - bot + 6);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(cx + 1, bot - 6, 6, 512 - bot + 6);
      // tek dal (sağ üst): kökü altta, ucu üstte; ağacın katlarını bu dal levhaları oluşturur
      const bx = 384, by0 = 246, by1 = 16;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i <= 26; i++) {
        const tt = i / 26, y = by0 + (by1 - by0) * tt;
        const len = Math.min(102, (16 + 92 * Math.sin(Math.PI * Math.pow(tt, 0.6))) * (1 - tt * 0.3) * (0.8 + rnd() * 0.35));
        for (const s of [-1, 1]) branch(bx, y, -Math.PI / 2 + s * (0.98 - tt * 0.4), len, 0, pass ? 4 : 6);
      }
      g.strokeStyle = '#3a2f20'; g.lineWidth = 4; g.beginPath(); g.moveTo(bx, by0 + 2); g.lineTo(bx, by1 + 40); g.stroke();
      g.globalCompositeOperation = 'source-atop';                 // dalın gövdeye yakın kısmı gölgede kalır
      const sg = g.createLinearGradient(0, 248, 0, 110);
      sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sg; g.fillRect(266, 0, 240, 252);
      g.globalCompositeOperation = 'source-over';
      // kabuk (sağ alt: 256 x 256)
      g.fillStyle = '#5a4630'; g.fillRect(280, 268, 232, 244);          // bölgeler arasında boşluk: uzaktan bakınca kenarlara taşmasın
      for (let i = 0; i < 520; i++) {
        const x = 282 + rnd() * 228, y = 268 + rnd() * 244;
        g.strokeStyle = rnd() > 0.5 ? 'rgba(30,22,14,' + (0.2 + rnd() * 0.4) + ')' : 'rgba(150,122,88,' + (0.1 + rnd() * 0.3) + ')';
        g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, Math.min(511, y + 8 + rnd() * 46)); g.stroke();
      }
      M.pine = tex(c, { clamp: true });
    }

    /* yapraklı ağaç tacı ve çalı: fotoğraftaki yaprakları yuvarlak, düzensiz kenarlı kümelere böl */
    {
      const mk = (S, blobs) => {
        const c = canvas(S, S), g = c.getContext('2d');
        if (I.bush) g.drawImage(I.bush, 0, I.bush.height * 0.14, I.bush.width, I.bush.height * 0.86, 0, 0, S, S);
        else { g.fillStyle = '#4f6a34'; g.fillRect(0, 0, S, S); }
        const m = canvas(S, S), q = m.getContext('2d');
        q.fillStyle = '#000';
        for (const b of blobs) { q.beginPath(); q.arc(b[0] * S, b[1] * S, b[2] * S, 0, 6.3); q.fill(); }
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(m, 0, 0);
        g.globalCompositeOperation = 'source-over';
        return c;
      };
      const cb = [[0.5, 0.5, 0.33]], sb = [[0.5, 0.78, 0.4]];
      for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283 + rnd() * 0.4, d = 0.24 + rnd() * 0.08; cb.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.11 + rnd() * 0.08]); }
      for (let i = 0; i < 9; i++) { const u = 0.1 + (i / 8) * 0.8; sb.push([u, 0.62 - Math.sin(u * 3.1416) * 0.34 + rnd() * 0.08, 0.1 + rnd() * 0.07]); sb.push([u, 0.9, 0.14]); }
      M.crown = tex(mk(512, cb), { clamp: true });
      M.shrub = tex(mk(512, sb), { clamp: true });
    }

    /* çimen öbeği: solda yandan, sağda üstten görünüş */
    {
      const S = 128, c = canvas(S * 2, S), g = c.getContext('2d');
      g.lineCap = 'round';
      const col = (k) => {
        const lig = Math.floor(rnd() * 44);
        return k ? 'rgb(' + (84 + lig) + ',' + (112 + lig) + ',' + (40 + Math.floor(lig * 0.5)) + ')' : 'rgb(' + (40 + Math.floor(rnd() * 14)) + ',' + (58 + Math.floor(rnd() * 16)) + ',24)';
      };
      for (let i = 0; i < 46; i++) {
        const x0 = 16 + rnd() * 96, lean = (rnd() - 0.5) * 56, hgt = 50 + rnd() * 70;
        const gr = g.createLinearGradient(0, S, 0, S - hgt);
        gr.addColorStop(0, col(0)); gr.addColorStop(1, col(1));
        g.strokeStyle = gr; g.lineWidth = 2 + rnd() * 2.6;
        g.beginPath(); g.moveTo(x0, S + 2); g.quadraticCurveTo(x0 + lean * 0.2, S - hgt * 0.6, Math.max(5, Math.min(S - 5, x0 + lean)), S - hgt); g.stroke();
      }
      const ox = S * 1.5, oy = S / 2;
      for (let i = 0; i < 64; i++) {
        const a = rnd() * 6.283, l = 22 + rnd() * 36, bend = (rnd() - 0.5) * 0.9;
        const ex = ox + Math.cos(a) * l, ey = oy + Math.sin(a) * l;
        const gr = g.createLinearGradient(ox, oy, ex, ey);
        gr.addColorStop(0, col(0)); gr.addColorStop(1, col(1));
        g.strokeStyle = gr; g.lineWidth = 2 + rnd() * 2.4;
        g.beginPath(); g.moveTo(ox + Math.cos(a) * 3, oy + Math.sin(a) * 3);
        g.quadraticCurveTo(ox + Math.cos(a + bend) * l * 0.55, oy + Math.sin(a + bend) * l * 0.55, ex, ey); g.stroke();
      }
      M.tuft = tex(c, { clamp: true });
    }

    /* sıcak ışık lekesi (gece lambaları, hale) */
    M.glow = tex((() => {
      const c = canvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return c;
    })(), { clamp: true });
  }
})();
