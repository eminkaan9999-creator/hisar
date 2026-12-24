/* HİSAR UÇAN GÖZ — gerçek yerin arazi, bina, yol ve uydu verisi
   Yerel çerçeve: merkez kalkış noktasıdır; x doğu (+), z güney (+), metre. Kuzey = -z.
   Bina, yol, su ve orman çizgileri kendi sitemizdeki harita karolarından okunur (OpenStreetMap verisi). */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const RAD = Math.PI / 180, CEVRE = 40075016.685578488;
  const mx = (lon) => (lon + 180) / 360;
  const my = (lat) => { const s = Math.sin(lat * RAD); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };

  /* ---------- yerel çerçeve: kalkış noktası çevresinde ölçeklenmiş harita düzlemi ---------- */
  class Cerceve {
    constructor(lat, lon) {
      this.lat = lat; this.lon = lon;
      this.mx0 = mx(lon); this.my0 = my(lat);
      this.k = CEVRE * Math.cos(lat * RAD);
    }
    x(lon) { return (mx(lon) - this.mx0) * this.k; }
    z(lat) { return (my(lat) - this.my0) * this.k; }
    lonlat(x, z) {
      const u = x / this.k + this.mx0, v = z / this.k + this.my0;
      return [u * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) / RAD];
    }
    boy(z) { return this.k / Math.pow(2, z); }                                         // karonun kenarı (m)
    karoX(z, tx) { return (tx / Math.pow(2, z) - this.mx0) * this.k; }                 // karonun batı kenarı
    karoZ(z, ty) { return (ty / Math.pow(2, z) - this.my0) * this.k; }                 // karonun kuzey kenarı
    // merkezden her yöne `yari` metreyi kapsayan karolar: [[tx, ty], …], merkeze yakın olan önce
    karolar(z, yari) {
      const n = Math.pow(2, z), L = [];
      const x0 = Math.floor((this.mx0 - yari / this.k) * n), x1 = Math.floor((this.mx0 + yari / this.k) * n);
      const y0 = Math.floor((this.my0 - yari / this.k) * n), y1 = Math.floor((this.my0 + yari / this.k) * n);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) L.push([x, y]);
      const cx = this.mx0 * n - 0.5, cy = this.my0 * n - 0.5;
      return L.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    }
  }

  /* ---------- vektör karo okuyucu: istenen katmanlar → {ad: {ext, f: [{t, o, g: [Int32Array [x, y, …], …]}]}} ---------- */
  function karoOku(veri, istenen) {
    const b = veri instanceof Uint8Array ? veri : new Uint8Array(veri), td = new TextDecoder(), out = {};
    let p = 0;
    const vi = () => { let r = 0, s = 1, x; do { x = b[p++]; r += (x & 127) * s; s *= 128; } while (x & 128); return r; };
    const zz = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
    const atla = (w) => { if (w === 0) vi(); else if (w === 1) p += 8; else if (w === 2) { const l = vi(); p += l; } else if (w === 5) p += 4; else throw new Error('Harita parçası bozuk'); };
    const yazi = (l) => { const s = td.decode(b.subarray(p, p + l)); p += l; return s; };
    const deger = (e) => {
      let q = null;
      while (p < e) {
        const t = vi(), n = t >> 3;
        if (n === 1) { const l = vi(); q = yazi(l); }
        else if (n === 2) { q = new DataView(b.buffer, b.byteOffset + p, 4).getFloat32(0, true); p += 4; }
        else if (n === 3) { q = new DataView(b.buffer, b.byteOffset + p, 8).getFloat64(0, true); p += 8; }
        else if (n === 6) q = zz(vi());
        else if (n === 7) q = vi() !== 0;
        else if (n === 4 || n === 5) q = vi();
        else atla(t & 7);
      }
      return q;
    };
    const sekil = (e) => {
      const g = [];
      let x = 0, y = 0, c = null;
      const kapat = () => { if (c && c.length) g.push(Int32Array.from(c)); c = null; };
      while (p < e) {
        const h = vi(), id = h & 7, n = h >> 3;
        if (id === 7) continue;                                                         // kapanış: halkanın ilk noktası yinelenmez
        for (let i = 0; i < n; i++) {
          x += zz(vi()); y += zz(vi());
          if (id === 1) { kapat(); c = [x, y]; } else c.push(x, y);
        }
      }
      kapat();
      return g;
    };
    while (p < b.length) {
      const t = vi();
      if (t >> 3 !== 3) { atla(t & 7); continue; }
      const le = vi() + p, L = { ext: 4096, f: [] }, anahtar = [], degerler = [], oz = [];
      let ad = '';
      while (p < le) {
        const q = vi(), n = q >> 3;
        if (n === 1) { const l = vi(); ad = yazi(l); if (istenen && !istenen.has(ad)) { p = le; ad = ''; break; } }
        else if (n === 2) { const l = vi(); oz.push(p, p + l); p += l; }
        else if (n === 3) { const l = vi(); anahtar.push(yazi(l)); }
        else if (n === 4) { const l = vi(); degerler.push(deger(p + l)); }
        else if (n === 5) L.ext = vi();
        else atla(q & 7);
      }
      p = le;
      if (!ad) continue;
      for (let i = 0; i < oz.length; i += 2) {
        const f = { t: 0, o: {}, g: null };
        p = oz[i];
        while (p < oz[i + 1]) {
          const q = vi(), n = q >> 3;
          if (n === 2) { const e = vi() + p; while (p < e) { const k = vi(), v = vi(); f.o[anahtar[k]] = degerler[v]; } }
          else if (n === 3) f.t = vi();
          else if (n === 4) { const e = vi() + p; f.g = sekil(e); }
          else atla(q & 7);
        }
        if (f.g) L.f.push(f);
      }
      p = le;
      out[ad] = L;
    }
    return out;
  }

  /* ---------- düzlem geometri ---------- */
  const alan2 = (h) => {                                                                 // halkanın işaretli alanı (dış halka +, delik -)
    let a = 0;
    for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) a += h[j] * h[i + 1] - h[i] * h[j + 1];
    return a / 2;
  };
  // halkayı karonun kendi sınırına kırp (komşu karolarla üst üste binmesin)
  function halkaKirp(h, m0, m1) {
    let c = h;
    for (let k = 0; k < 4 && c.length; k++) {
      const e = k & 1, ust = k > 1, m = ust ? m1 : m0, o = [];
      const ic = (v) => (ust ? v <= m : v >= m);
      for (let i = 0, n = c.length, j = n - 2; i < n; j = i, i += 2) {
        const a = c[j + e], b = c[i + e], ia = ic(a), ib = ic(b);
        if (ia !== ib) { const t = (m - a) / (b - a), q = c[j + 1 - e] + (c[i + 1 - e] - c[j + 1 - e]) * t; if (e) o.push(q, m); else o.push(m, q); }
        if (ib) o.push(c[i], c[i + 1]);
      }
      c = o;
    }
    return c.length >= 6 ? c : null;
  }
  function cizgiKirp(h, m0, m1) {
    const out = [];
    let c = null;
    for (let i = 0; i + 3 < h.length; i += 2) {
      const ax = h[i], ay = h[i + 1], dx = h[i + 2] - ax, dy = h[i + 3] - ay;
      let t0 = 0, t1 = 1, ok = true;
      for (const [d, q] of [[-dx, ax - m0], [dx, m1 - ax], [-dy, ay - m0], [dy, m1 - ay]]) {
        if (d === 0) { if (q < 0) ok = false; } else { const r = q / d; if (d < 0) { if (r > t0) t0 = r; } else if (r < t1) t1 = r; }
      }
      if (!ok || t0 >= t1) { c = null; continue; }
      if (!c || t0 > 0) out.push((c = [ax + dx * t0, ay + dy * t0]));
      c.push(ax + dx * t1, ay + dy * t1);
      if (t1 < 1) c = null;
    }
    return out;
  }
  // dış halkaları delikleriyle eşle: [[dış, delik, …], …]
  const cokgenler = (g) => {
    const L = [];
    for (const h of g) { if (h.length < 6) continue; const a = alan2(h); if (a > 0) L.push([h]); else if (a < 0 && L.length) L[L.length - 1].push(h); }
    return L;
  };
  const icinde = (h, x, z) => {
    let c = false;
    for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) if (h[i + 1] > z !== h[j + 1] > z && x < ((h[j] - h[i]) * (z - h[i + 1])) / (h[j + 1] - h[i + 1]) + h[i]) c = !c;
    return c;
  };
  const karma = (x, z) => { const s = Math.sin(Math.round(x * 2) * 12.9898 + Math.round(z * 2) * 78.233) * 43758.5453; return s - Math.floor(s); };

  const A = (UG.cografya = {
    karoKok: '../intikal/harita-tr/',
    uyduAdres: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false',
    yukseklikAdres: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    kaynak: '© OpenStreetMap · OpenMapTiles',
    Cerceve, karoOku, icinde, karma,

    // dosya getir: ArrayBuffer; dosya yoksa null; bağlantı yoksa hata fırlatır
    async al(url) {
      const r = await fetch(url);
      if (r.status === 404 || r.status === 403) return null;
      if (!r.ok) throw new Error('Sunucu yanıtı ' + r.status);
      return r.arrayBuffer();
    },
    adres: (kalip, z, x, y) => kalip.replace('{z}', z).replace('{x}', x).replace('{y}', y),

    async resim(url) {
      const b = await A.al(url);
      if (!b) return null;
      return createImageBitmap(new Blob([b]));
    },
    // uydu görüntüsü parçası (256 piksel): ImageBitmap ya da null
    uydu(z, x, y) { return A.resim(A.adres(A.uyduAdres, z, x, y)).catch(() => null); },

    // görüntünün pikselleri (yükseklik karoları için)
    pikseller(im) {
      const c = A._cv || (A._cv = document.createElement('canvas'));
      c.width = im.width; c.height = im.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0);
      return g.getImageData(0, 0, im.width, im.height).data;
    },
    /* yükseklik ızgarası: {nx, nz, adim, x0, z0, v} — v[j * nx + i] noktası (x0 + i * adim, z0 + j * adim), deniz seviyesinden metre.
       Önce ayrıntılı kaynak (15 m aralık), olmazsa sitedeki kaba kaynak (120 m aralık). */
    async yukseklik(c, yari, z, kalip) {
      const boy = c.boy(z), n = 256, adim = boy / n, L = c.karolar(z, yari);
      let ax = 1e9, ay = 1e9, bx = -1, by = -1;
      for (const [x, y] of L) { ax = Math.min(ax, x); ay = Math.min(ay, y); bx = Math.max(bx, x); by = Math.max(by, y); }
      const nx = (bx - ax + 1) * n, nz = (by - ay + 1) * n, v = new Float32Array(nx * nz).fill(NaN);
      let var_ = 0;
      await Promise.all(L.map(async ([x, y]) => {
        const im = await A.resim(A.adres(kalip, z, x, y));
        if (!im) return;
        const d = A.pikseller(im), ox = (x - ax) * n, oz = (y - ay) * n;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (j * n + i) * 4; v[(oz + j) * nx + ox + i] = d[q] * 256 + d[q + 1] + d[q + 2] / 256 - 32768; }
        var_++;
      }));
      if (!var_) return null;
      let son = 0;
      for (let i = 0; i < v.length; i++) { if (v[i] !== v[i] || v[i] < -500) v[i] = son; else son = v[i]; }
      return { nx, nz, adim, x0: c.karoX(z, ax) + adim / 2, z0: c.karoZ(z, ay) + adim / 2, v };
    },
    // ızgaradan ara değer
    oku(G, x, z) {
      let fx = (x - G.x0) / G.adim, fz = (z - G.z0) / G.adim;
      fx = fx < 0 ? 0 : fx > G.nx - 1.001 ? G.nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > G.nz - 1.001 ? G.nz - 1.001 : fz;
      const i = fx | 0, j = fz | 0, u = fx - i, w = fz - j, q = j * G.nx + i, v = G.v;
      return (v[q] * (1 - u) + v[q + 1] * u) * (1 - w) + (v[q + G.nx] * (1 - u) + v[q + G.nx + 1] * u) * w;
    },

    /* bir yerin bütün verisi. o: {lat, lon, ad, yari (m, kare yarısı), ilerleme(oran 0..1, metin)}
       Dönen G: {ad, lat, lon, yari, c (çerçeve), kent (0 kır … 1 büyükşehir),
         yuk, yukUzak (yükseklik ızgaraları),
         yapilar: [{h (yükseklik m), hb (tabandan boşluk m), bilinen, hal: [dış, delik…], x, z, r, alan, tur ('' | 'cami'), ad, ks (0..1 sabit sayı)}],
         yollar: [{sinif, kopru, tunel, tekYon, p}], sular: [{tur, hal}], dereler: [{tur, p}], ortu: [{tur, alt, hal}], noktalar: [{tur, alt, ad, x, z, rakim}]}
       hal ve p: düz dizi [x, z, x, z, …], metre. */
    async yukle(o) {
      const c = new Cerceve(o.lat, o.lon), yari = o.yari || 1500, say = o.ilerleme || (() => {});
      const G = { ad: o.ad || '', lat: o.lat, lon: o.lon, yari, c, kent: 0, yuk: null, yukUzak: null, yapilar: [], yollar: [], sular: [], dereler: [], ortu: [], noktalar: [] };
      say(0.02, 'Arazi yüksekliği indiriliyor');
      const kendi = A.karoKok + 'dem/{z}/{x}/{y}.webp';
      const [yk, uz] = await Promise.all([A.yukseklik(c, yari + 80, 13, A.yukseklikAdres).catch(() => null), A.yukseklik(c, 16000, 10, kendi).catch(() => null)]);
      G.yukUzak = uz;
      G.yuk = yk || uz;
      if (!G.yuk) throw new Error('Arazi yüksekliği alınamadı');
      say(0.25, 'Yollar, sular ve ormanlar okunuyor');
      const k13 = c.karolar(13, yari), k14 = c.karolar(14, yari);
      let bitti = 0;
      const top = k13.length + k14.length, adimla = () => { bitti++; say(0.25 + 0.6 * (bitti / top), 'Binalar ve yollar okunuyor'); };
      const S13 = new Set(['landcover', 'landuse', 'transportation', 'water', 'waterway', 'place', 'mountain_peak']), S14 = new Set(['building', 'poi']);
      for (const [x, y] of k13) { const b = await A.al(A.karoKok + '13/' + x + '/' + y + '.pbf'); if (b) A._k13(G, karoOku(b, S13), x, y); adimla(); }
      for (const [x, y] of k14) { const b = await A.al(A.karoKok + '14/' + x + '/' + y + '.pbf'); if (b) A._k14(G, karoOku(b, S14), x, y); adimla(); await U.nefes(); }
      say(0.9, 'Bina yükseklikleri hesaplanıyor');
      A._kent(G);
      A._yapiTuru(G);
      say(1, 'Veri hazır');
      return G;
    },

    _k13(G, t, tx, ty) {
      const c = G.c, X0 = c.karoX(13, tx), Z0 = c.karoZ(13, ty), sinir = G.yari + 250;
      const m = (h, k) => { const o = new Float32Array(h.length); for (let i = 0; i < h.length; i += 2) { o[i] = X0 + h[i] * k; o[i + 1] = Z0 + h[i + 1] * k; } return o; };
      const uzak = (p) => { let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); d = Math.min(d, p[i + 1]); e = Math.max(e, p[i + 1]); } return a > sinir || b < -sinir || d > sinir || e < -sinir; };
      const cokgen = (ad, fn) => {
        const L = t[ad];
        if (!L) return;
        const k = c.boy(13) / L.ext;
        for (const f of L.f) if (f.t === 3) for (const hs of cokgenler(f.g)) {
          const d = halkaKirp(hs[0], 0, L.ext);
          if (!d) continue;
          const dis = m(d, k);
          if (uzak(dis)) continue;
          const hal = [dis];
          for (let i = 1; i < hs.length; i++) { const q = halkaKirp(hs[i], 0, L.ext); if (q) hal.push(m(q, k)); }
          fn(f.o, hal);
        }
      };
      const cizgi = (ad, fn) => {
        const L = t[ad];
        if (!L) return;
        const k = c.boy(13) / L.ext;
        for (const f of L.f) if (f.t === 2) for (const h of f.g) for (const q of cizgiKirp(h, 0, L.ext)) { const p = m(q, k); if (!uzak(p)) fn(f.o, p); }
      };
      cokgen('water', (o, hal) => { if (o.class !== 'swimming_pool') G.sular.push({ tur: o.class || 'lake', hal }); });
      cokgen('landcover', (o, hal) => G.ortu.push({ tur: o.class, alt: o.subclass || '', hal }));
      cokgen('landuse', (o, hal) => { if (o.class !== 'military') G.ortu.push({ tur: o.class, alt: '', hal }); });
      cizgi('waterway', (o, p) => { if (o.brunnel !== 'tunnel') G.dereler.push({ tur: o.class, p }); });
      cizgi('transportation', (o, p) => {
        if (/construction/.test(o.class || '')) return;
        G.yollar.push({ sinif: o.class, alt: o.subclass || '', kopru: o.brunnel === 'bridge', tunel: o.brunnel === 'tunnel', tekYon: o.oneway === 1, rampa: o.ramp === 1, p });
      });
      for (const [ad, tur] of [['place', 'yer'], ['mountain_peak', 'tepe']]) if (t[ad]) for (const f of t[ad].f) if (f.t === 1) for (const h of f.g) {
        const k = c.boy(13) / t[ad].ext, x = X0 + h[0] * k, z = Z0 + h[1] * k;
        if (h[0] < 0 || h[1] < 0 || h[0] >= t[ad].ext || h[1] >= t[ad].ext) { if (tur === 'tepe') continue; }
        if (tur === 'tepe' && f.o.class !== 'peak') continue;
        const adi = f.o['name:tr'] || f.o.name || '';
        if (G.noktalar.some((n) => n.ad === adi && Math.hypot(n.x - x, n.z - z) < 30)) continue;
        G.noktalar.push({ tur, alt: f.o.class, ad: adi, x, z, rakim: f.o.ele });
      }
    },

    _k14(G, t, tx, ty) {
      const c = G.c, X0 = c.karoX(14, tx), Z0 = c.karoZ(14, ty), sinir = G.yari + 30;
      if (t.building) {
        const E = t.building.ext, k = c.boy(14) / E, D = (E * 63) / 4096;               // D: karo kenar payı
        const m = (h) => { const o = new Float32Array(h.length); for (let i = 0; i < h.length; i += 2) { o[i] = X0 + h[i] * k; o[i + 1] = Z0 + h[i + 1] * k; } return o; };
        for (const f of t.building.f) {
          if (f.t !== 3) continue;
          const h = +f.o.render_height || 0, hb = +f.o.render_min_height || 0;
          for (const hs of cokgenler(f.g)) {
            let d = hs[0], ax = 1e9, bx = -1e9, ay = 1e9, by = -1e9;
            for (let i = 0; i < d.length; i += 2) { ax = Math.min(ax, d[i]); bx = Math.max(bx, d[i]); ay = Math.min(ay, d[i + 1]); by = Math.max(by, d[i + 1]); }
            let kirp = false;
            if (ax > -D && ay > -D && bx < E + D && by < E + D) {                        // tamamı bu karoda: ortası kimdeyse onun
              const mxx = (ax + bx) / 2, myy = (ay + by) / 2;
              if (mxx < 0 || myy < 0 || mxx >= E || myy >= E) continue;
            } else {                                                                   // kesik: komşuda tamsa bırak, değilse sınırdan kırp
              if ((ax <= -D && bx <= D) || (bx >= E + D && ax >= E - D) || (ay <= -D && by <= D) || (by >= E + D && ay >= E - D)) continue;
              kirp = true;
              d = halkaKirp(d, 0, E);
              if (!d) continue;
            }
            const dis = m(d), al = alan2(dis);
            if (al < 6) continue;
            let sx = 0, sz = 0, r = 0;
            const n = dis.length / 2;
            for (let i = 0; i < dis.length; i += 2) { sx += dis[i]; sz += dis[i + 1]; }
            sx /= n; sz /= n;
            if (Math.abs(sx) > sinir || Math.abs(sz) > sinir) continue;
            for (let i = 0; i < dis.length; i += 2) r = Math.max(r, Math.hypot(dis[i] - sx, dis[i + 1] - sz));
            const hal = [dis];
            for (let i = 1; i < hs.length; i++) { const q = kirp ? halkaKirp(hs[i], 0, E) : hs[i]; if (q) hal.push(m(q)); }
            G.yapilar.push({ h: h || 5, hb, bilinen: h > 0 && h !== 5, hal, x: sx, z: sz, r, alan: al, tur: '', ad: '', ks: karma(sx, sz) });
          }
        }
      }
      if (t.poi) {
        const E = t.poi.ext, k = c.boy(14) / E;
        for (const f of t.poi.f) {
          if (f.t !== 1 || f.o.class !== 'place_of_worship') continue;                  // yalnız ibadethaneler gerekir (kubbe ve minare için)
          const h = f.g[0];
          if (h[0] < 0 || h[1] < 0 || h[0] >= E || h[1] >= E) continue;
          G.noktalar.push({ tur: 'ibadet', alt: f.o.subclass || '', ad: f.o.name || '', x: X0 + h[0] * k, z: Z0 + h[1] * k });
        }
      }
    },

    // yerleşimin büyüklüğü: 1 büyükşehir merkezi, 0,55 ilçe, 0,2 köy, 0 kır
    _kent(G) {
      const D = { city: [1, 9000], town: [0.58, 4000], suburb: [0.7, 1600], quarter: [0.7, 1200], neighbourhood: [0.6, 900], village: [0.22, 1500], hamlet: [0.12, 800] };
      let k = 0;
      for (const n of G.noktalar) if (n.tur === 'yer' && D[n.alt]) { const [g, r] = D[n.alt], u = Math.hypot(n.x, n.z); k = Math.max(k, g * (1 - U.smoothstep(r * 0.5, r, u))); }
      G.kent = k;
    },
    /* yüksekliği bilinmeyen binalar (çoğu böyle) taban alanı, çevredeki yapı sıklığı ve yerleşimin büyüklüğünden tahmin edilir */
    _yapiTuru(G) {
      const H = 80, n = Math.ceil((G.yari * 2 + 400) / H), yer = new Float32Array(n * n), of = (n * H) / 2;
      const hu = (x, z) => U.clamp(Math.floor((z + of) / H), 0, n - 1) * n + U.clamp(Math.floor((x + of) / H), 0, n - 1);
      for (const b of G.yapilar) yer[hu(b.x, b.z)] += b.alan;
      const sik = (x, z) => {
        const i = U.clamp(Math.floor((x + of) / H), 1, n - 2), j = U.clamp(Math.floor((z + of) / H), 1, n - 2);
        let s = 0;
        for (let a = -1; a <= 1; a++) for (let q = -1; q <= 1; q++) s += yer[(j + a) * n + i + q];
        return s / (9 * H * H);
      };
      for (const b of G.yapilar) {
        b.sik = sik(b.x, b.z);
        if (b.bilinen) continue;
        const a = b.alan, t = Math.pow(G.kent, 1.2) * U.smoothstep(0.06, 0.28, b.sik), g = U.smoothstep(90, 330, a);
        let kat;
        if (a < 35) kat = 1;
        else if (a > 1500) kat = 2 + (b.ks < 0.35 ? 1 : 0);
        else kat = U.clamp(Math.round(1.35 + t * (2.1 + 4.3 * g) + (b.ks - 0.5) * 2 * (0.45 + 1.4 * t)), 1, 12);
        b.h = a > 1500 ? kat * 4.1 : a < 35 ? 2.7 : kat * 3 + 0.4;
      }
      for (const n of G.noktalar) {                                                     // cami: içinde ya da hemen yanında ibadethane işareti olan yapı
        if (n.tur !== 'ibadet' || n.alt !== 'muslim') continue;
        let e = null, eu = 18;
        for (const b of G.yapilar) {
          if (Math.abs(b.x - n.x) > b.r + 18 || Math.abs(b.z - n.z) > b.r + 18 || b.alan < 45) continue;
          const u = icinde(b.hal[0], n.x, n.z) ? 0 : Math.max(0.1, Math.hypot(b.x - n.x, b.z - n.z) - b.r);
          if (u < eu) { eu = u; e = b; }
        }
        if (e) { e.tur = 'cami'; e.ad = n.ad; if (!e.bilinen) e.h = U.clamp(4.5 + Math.sqrt(e.alan) * 0.16, 5, 14); }
      }
    },
  });
})();
