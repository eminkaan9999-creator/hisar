/* HİSAR UÇAN GÖZ — gerçek yerin verisi: arazi, bina, yol, uydu görüntüsü, yer adları
   Parçaları getirir, cihazda saklar, okur. Yerel çerçeve: merkez kalkış noktasıdır; x doğu (+), z güney (+), metre. Kuzey = -z.
   Bina, yol, su ve orman çizgileri kendi sitemizdeki harita karolarından okunur (OpenStreetMap verisi). */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const RAD = Math.PI / 180, CEVRE = 40075016.685578488, GUN = 864e5;
  const mx = (lon) => (lon + 180) / 360;
  const my = (lat) => { const s = Math.sin(lat * RAD); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };

  const ILETI = {
    baglanti: 'Bağlantı yok. Daha önce kurduğun yerleri açabilirsin.',
    sunucu: 'Harita sunucusu yanıt vermedi. Biraz sonra tekrar dene.',
    kapsam: 'Bu bölümde yalnız Türkiye haritası var.',
    kara: 'Burada kalkılacak kara yok. Türkiye içinde, kıyıya yakın bir yer seç.',
    iptal: 'Kurulum durduruldu.',
  };
  const hata = (tur) => Object.assign(new Error(ILETI[tur]), { tur });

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

  /* ---------- vektör karo okuyucu: istenen katmanlar → {ad: {ext, f: [{t, o, g: [Int32Array [x, y, …], …]}]}} ----------
     Üreteçtir: sık sık ara verir (tek bir şeklin içinde binlerce bina olabilir). karoOku tek solukta, karoOkuNefes ekranı dondurmadan parça parça okur. */
  function* okuyucu(veri, istenen) {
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
    const sekil = function* (e) {
      const g = [];
      let x = 0, y = 0, c = null, ara = p + 6000;
      const kapat = () => { if (c && c.length) g.push(Int32Array.from(c)); c = null; };
      while (p < e) {
        const h = vi(), id = h & 7, n = h >> 3;
        if (p > ara) { ara = p + 6000; yield; }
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
      if (le > b.length) throw new Error('Harita parçası yarım');
      let ad = '';
      while (p < le) {
        const q = vi(), n = q >> 3;
        if (n === 1) { const l = vi(); ad = yazi(l); if (istenen && !istenen.has(ad)) { p = le; ad = ''; break; } }
        else if (n === 2) { const l = vi(); oz.push(p, p + l); p += l; if ((oz.length & 8191) === 8190) yield; }
        else if (n === 3) { const l = vi(); anahtar.push(yazi(l)); }
        else if (n === 4) { const l = vi(); degerler.push(deger(p + l)); }
        else if (n === 5) L.ext = vi();
        else atla(q & 7);
      }
      p = le;
      if (!ad) continue;
      for (let i = 0; i < oz.length; i += 2) {
        if (i % 128 === 126) yield;
        const f = { t: 0, o: {}, g: null };
        p = oz[i];
        while (p < oz[i + 1]) {
          const q = vi(), n = q >> 3;
          if (n === 2) { const e = vi() + p; while (p < e) { const k = vi(), v = vi(); f.o[anahtar[k]] = degerler[v]; } }
          else if (n === 3) f.t = vi();
          else if (n === 4) { const e = vi() + p; f.g = yield* sekil(e); }
          else atla(q & 7);
        }
        if (f.g) L.f.push(f);
      }
      p = le;
      out[ad] = L;
    }
    return out;
  }
  function karoOku(veri, istenen) { const g = okuyucu(veri, istenen); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  async function karoOkuNefes(veri, istenen) { const g = okuyucu(veri, istenen); for (;;) { const r = g.next(); if (r.done) return r.value; await U.nefes(); } }

  /* ---------- düzlem geometri ---------- */
  const alan2 = (h) => {                                                                 // halkanın işaretli alanı (dış halka +, delik -)
    let a = 0;
    for (let i = 0, n = h.length, j = n - 2; i < n; j = i, i += 2) a += h[j] * h[i + 1] - h[i] * h[j + 1];
    return a / 2;
  };
  const kutu = (p) => { let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < p.length; i += 2) { const x = p[i], z = p[i + 1]; if (x < a) a = x; if (x > b) b = x; if (z < d) d = z; if (z > e) e = z; } return [a, b, d, e]; };
  // halkayı karonun kendi sınırına kırp (komşu karolarla üst üste binmesin); tümü dışarıdaysa null
  function halkaKirp(h, m0, m1) {
    const s = kutu(h);
    if (s[0] >= m0 && s[1] <= m1 && s[2] >= m0 && s[3] <= m1) return h;
    if (s[1] < m0 || s[0] > m1 || s[3] < m0 || s[2] > m1) return null;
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
  // noktanın çizgiye (kapali: halkaya) uzaklığı
  const uzaklik = (p, x, z, kapali) => {
    let e = 1e9;
    for (let i = kapali ? 0 : 2, n = p.length, j = kapali ? n - 2 : 0; i < n; j = i, i += 2) {
      const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], t = U.clamp(((x - p[j]) * dx + (z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      e = Math.min(e, Math.hypot(p[j] + dx * t - x, p[j + 1] + dz * t - z));
    }
    return e;
  };
  const karma = (x, z) => { const s = Math.sin(Math.round(x * 2) * 12.9898 + Math.round(z * 2) * 78.233) * 43758.5453; return s - Math.floor(s); };

  /* ---------- cihazda saklama (IndexedDB "ucangoz-saha") ----------
     dosya: anahtar → {b: ArrayBuffer | null (sunucuda yok), t}; yer: {id, ad, lat, lon, yari, t, boy, say, top, acildi, bilgi, kalkis, d: [anahtarlar]}
     Açılamazsa (gizli gezinti) her şey saklamasız çalışır; hiçbir hata kullanıcıya yansımaz. */
  const KALICI = /^k:(yer-|ara\/)/;                                                      // hiçbir yere bağlı olmayan, silinmeyen dosyalar (yer dizini)
  const S = {
    sz: null, kapali: false, dolu: false, sira: null, bekleyen: new Map(), kirli: new Set(), kayitlar: null, kayitSz: null, zaman: 0, kayitT: 0, son: Promise.resolve(),
    ac() {
      if (S.kapali) return Promise.resolve(null);
      return S.sz || (S.sz = new Promise((bit) => {
        const yok = () => { S.kapali = true; bit(null); };
        let r;
        try { r = window.indexedDB.open('ucangoz-saha', 1); } catch (e) { yok(); return; }
        setTimeout(() => setTimeout(() => bit(null), 500), 3000);                         // yanıt gecikirse oyun beklemez; sonradan açılırsa yine kullanılır
        r.onupgradeneeded = () => { r.result.createObjectStore('dosya'); r.result.createObjectStore('yer', { keyPath: 'id' }); };
        r.onsuccess = () => { const d = r.result; d.onversionchange = () => d.close(); d.onclose = () => { S.sz = null; }; S.sz = Promise.resolve(d); bit(d); };
        r.onerror = r.onblocked = yok;
      }));
    },
    // tek işlem; bağlantı kopmuşsa (uygulama arkada beklediyse) yeniden açıp bir kez daha dener
    async is(depo, kip, fn) {
      for (let k = 0; ; k++) {
        const d = await S.ac();
        if (!d) return undefined;
        try {
          return await new Promise((ok, no) => {
            const t = d.transaction(depo, kip), q = fn(t);
            t.oncomplete = () => ok(q ? q.result : undefined);
            t.onabort = () => no(t.error || new Error('saklama'));
          });
        } catch (e) {
          if (k || (e && e.name === 'QuotaExceededError')) throw e;
          try { d.close(); } catch (h) { /* zaten kapalı */ }
          S.sz = null;
        }
      }
    },
    // aynı anda istenen okumalar tek işlemde toplanır
    oku(k) {
      const b = S.bekleyen.get(k);
      if (b) return Promise.resolve(b);
      if (S.kapali) return Promise.resolve(undefined);
      if (!S.sira) {
        S.sira = [];
        Promise.resolve().then(() => {
          const L = S.sira;
          S.sira = null;
          S.is('dosya', 'readonly', (t) => { const d = t.objectStore('dosya'); for (const o of L) { const q = d.get(o[0]); q.onsuccess = () => o[1](q.result); } }).catch(() => {}).then(() => { for (const o of L) o[1](undefined); });
        });
      }
      return new Promise((r) => S.sira.push([k, r]));
    },
    // → saklanacak mı
    yaz(k, b) {
      if (S.kapali || S.dolu) return false;
      S.bekleyen.set(k, { b, t: Date.now() });
      if (S.bekleyen.size >= 16) S.bosalt(); else S.saatle(250);
      return true;
    },
    saatle(ms) { if (!S.zaman) S.zaman = setTimeout(() => S.bosalt(), ms); },
    // bekleyenleri yaz (sırayla); yer kaydı iki saniyede bir ya da hepsi istenince
    bosalt(hepsi) { return (S.son = S.son.then(() => S._bosalt(hepsi)).catch(() => {})); },
    async _bosalt(hepsi) {
      clearTimeout(S.zaman); S.zaman = 0;
      const L = Array.from(S.bekleyen), kayit = S.kirli.size && (hepsi || Date.now() - S.kayitT > 2000);
      const K = kayit ? Array.from(S.kirli) : [];
      if (kayit) { S.kirli.clear(); S.kayitT = Date.now(); } else if (S.kirli.size) S.saatle(2000);
      for (let k = 0; (L.length || K.length) && k < 8; k++) {
        try {
          await S.is(['dosya', 'yer'], 'readwrite', (t) => {
            const d = t.objectStore('dosya'), y = t.objectStore('yer');
            for (const [a, v] of L) d.put(v, a);
            for (const id of K) { const r = S.kayitlar.get(id); if (r) y.put(Object.assign({}, r, { s: undefined, d: Array.from(r.s) })); }
          });
          break;
        } catch (e) {                                                                    // cihazda yer kalmadı: en eski yeri bırak; o da yoksa saklamayı durdur, uçuş sürer
          if (e && e.name === 'QuotaExceededError' && (await S.enEskiyiSil())) continue;
          S.dolu = true;
          for (const r of S.kayitlar.values()) for (const [a] of L) r.s.delete(a);
          break;
        }
      }
      for (const [a, v] of L) if (S.bekleyen.get(a) === v) S.bekleyen.delete(a);
    },
    // yer kayıtları bellekte durur: id → {…, s: Set(anahtarlar)}
    kayitAc() {
      return S.kayitSz || (S.kayitSz = S.is('yer', 'readonly', (t) => t.objectStore('yer').getAll()).catch(() => undefined).then((L) => {
        const M = S.kayitlar || (S.kayitlar = new Map());
        if (!L && !S.kapali) S.kayitSz = null;                                           // daha açılmadı: bir sonraki soruda yeniden bak
        for (const r of L || []) if (!M.has(r.id)) { r.s = new Set(r.d || []); delete r.d; M.set(r.id, r); }
        return M;
      }));
    },
    bagla(id, k, b) {
      const r = id && S.kayitlar && S.kayitlar.get(id);
      if (!r || r.s.has(k)) return;
      r.s.add(k);
      if (b) r.boy += b.byteLength;
      S.kirli.add(id); S.saatle(250);
    },
    async sil(id) {                                                                      // başka yerin de kullandığı dosyalar kalır
      const M = await S.kayitAc(), r = M.get(id);
      if (!r) return;
      M.delete(id); S.kirli.delete(id);
      const tut = new Set();
      for (const q of M.values()) for (const k of q.s) tut.add(k);
      const L = S.kayitSz ? Array.from(r.s).filter((k) => !tut.has(k)) : [];
      for (const k of L) S.bekleyen.delete(k);
      await S.is(['dosya', 'yer'], 'readwrite', (t) => { const d = t.objectStore('dosya'); t.objectStore('yer').delete(id); for (const k of L) d.delete(k); }).catch(() => {});
      S.dolu = false;
    },
    async enEskiyiSil() {
      let e = null;
      for (const r of (await S.kayitAc()).values()) if (r.id !== A.etkin && (!e || r.t < e.t)) e = r;
      if (e) await S.sil(e.id);
      return !!e;
    },
    // yarım kalmış eski kurulumlar ve hiçbir yere bağlı olmayan dosyalar (oturumda bir kez, boş anda)
    async supur() {
      const M = await S.kayitAc();
      if (!S.kayitSz) return;
      for (const r of Array.from(M.values())) if (!r.acildi && r.id !== A.etkin && Date.now() - r.t > 7 * GUN) await S.sil(r.id);
      const K = await S.is('dosya', 'readonly', (t) => t.objectStore('dosya').getAllKeys()).catch(() => null), tut = new Set();
      if (!K) return;
      for (const q of M.values()) for (const k of q.s) tut.add(k);
      const L = K.filter((k) => !tut.has(k) && !KALICI.test(k) && !S.bekleyen.has(k));
      if (L.length) await S.is('dosya', 'readwrite', (t) => { const d = t.objectStore('dosya'); for (const k of L) d.delete(k); }).catch(() => {});
    },
  };

  /* ---------- ağ: en çok 8 istek (uçarken arka planda 3), 15 sn sınır, iki yeniden deneme, aynı istek bir kez ---------- */
  const AG = { sira: [[], []], acik: [0, 0], hata: 0, kapaliT: 0, is: new Map() };
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  const agBekle = (ms) => new Promise((r) => { const son = () => { clearTimeout(t); window.removeEventListener('online', son); r(); }, t = setTimeout(son, ms); window.addEventListener('online', son); });
  // gelen gerçekten istenen tür mü (otel ağlarının giriş sayfası harita diye saklanmasın)
  const gecerli = (k, b) => {
    const d = new Uint8Array(b, 0, Math.min(2, b.byteLength));
    if (/\.pbf$/.test(k)) return !d.length || d[0] === 0x1a;
    if (k[0] === 'k') return d[0] !== 0x3c;
    return (d[0] === 0xff && d[1] === 0xd8) || (d[0] === 0x89 && d[1] === 0x50) || (d[0] === 0x52 && d[1] === 0x49);
  };
  async function getir(j) {
    for (let d = 0; ; d++) {
      if (j.jeton.every((t) => t && t.oldu)) throw hata('iptal');
      if (navigator.onLine === false || Date.now() < AG.kapaliT) throw hata('baglanti');
      const c = window.AbortController ? new AbortController() : null, t = c && setTimeout(() => c.abort(), 15000);
      let tur = 'baglanti';
      try {
        const r = await fetch(j.url, c ? { signal: c.signal } : undefined);
        if (r.status === 404 || r.status === 410 || (r.status === 403 && j.k[0] === 'e')) { AG.hata = 0; return null; }
        tur = 'sunucu';
        if (r.ok) { const b = await r.arrayBuffer(); if (gecerli(j.k, b)) { AG.hata = 0; return b; } }
      } catch (e) { tur = 'baglanti'; } finally { clearTimeout(t); }
      if (tur === 'baglanti' && ++AG.hata > 5) { AG.hata = 0; AG.kapaliT = Date.now() + 5000; }     // ağ yok: beş saniye boyunca hiç deneme
      if (d > 1) throw hata(tur);
      await bekle(d ? 1800 : 600);
    }
  }
  function kos() {
    const arka = UG.game && UG.game.state !== 'menu' ? 3 : 6;
    while (AG.acik[0] + AG.acik[1] < 8) {
      const a = AG.sira[0].length ? 0 : AG.sira[1].length && AG.acik[1] < arka ? 1 : -1;
      if (a < 0) return;
      const j = AG.sira[a].shift();
      AG.acik[a]++; j.acik = true;
      getir(j).then(j.ok, j.no).then(() => { AG.acik[a]--; AG.is.delete(j.k); kos(); });
    }
  }
  function agdan(k, url, arka, jeton) {
    let j = AG.is.get(k);
    if (j) {
      j.jeton.push(jeton);
      if (!arka && !j.acik) { const i = AG.sira[1].indexOf(j); if (i >= 0) { AG.sira[1].splice(i, 1); AG.sira[0].push(j); } }
    } else {
      j = { k, url, jeton: [jeton] };
      j.p = new Promise((ok, no) => { j.ok = ok; j.no = no; });
      AG.is.set(k, j);
      AG.sira[arka ? 1 : 0].push(j);
    }
    kos();
    return j.p;
  }
  // adres → kısa anahtar: u uydu, e ayrıntılı yükseklik, k kendi karolarımız
  const anahtar = (url) => {
    for (const [h, kok] of [['k:', A.karoKok], ['u:', A.uyduAdres.split('{')[0]], ['e:', A.yukseklikAdres.split('{')[0]]]) if (url.startsWith(kok)) return h + url.slice(kok.length).split('?')[0];
    return url;
  };

  /* ---------- görüntü çözme ---------- */
  // 8 bitlik PNG'yi doğrudan oku: bazı gizli gezintiler tuvalden okunan pikselleri bozar, yükseklikte bu 256 metrelik diken demektir
  async function pngOku(b) {
    const v = new DataView(b), L = [];
    let p = 8, n = 0, m = 0, k = 0;
    while (p + 8 < b.byteLength) {
      const l = v.getUint32(p), t = v.getUint32(p + 4);
      if (t === 0x49484452) { n = v.getUint32(p + 8); m = v.getUint32(p + 12); k = v.getUint8(p + 17) === 2 ? 3 : 4; if (v.getUint8(p + 16) !== 8 || (v.getUint8(p + 17) & 2) === 0 || v.getUint8(p + 20)) return null; }
      else if (t === 0x49444154) L.push(new Uint8Array(b, p + 8, l));
      p += l + 12;
    }
    const r = new Uint8Array(await new Response(new Blob(L).stream().pipeThrough(new window.DecompressionStream('deflate'))).arrayBuffer());
    const w = n * k, o = new Uint8Array(w * m), H = new Float32Array(n * m);
    if (r.length < (w + 1) * m) return null;
    for (let y = 0, q = 0; y < m; y++) {
      if (!(y & 31)) await U.nefes();
      const f = r[q++], s = y * w;
      for (let x = 0; x < w; x++, q++) {
        const a = x >= k ? o[s + x - k] : 0, u = y ? o[s - w + x] : 0;
        let d = 0;
        if (f === 1) d = a; else if (f === 2) d = u; else if (f === 3) d = (a + u) >> 1;
        else if (f === 4) { const c = x >= k && y ? o[s - w + x - k] : 0, pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c); d = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
        o[s + x] = r[q] + d;
      }
    }
    for (let i = 0; i < H.length; i++) H[i] = o[i * k] * 256 + o[i * k + 1] + o[i * k + 2] / 256 - 32768;
    return H;
  }
  async function resimCoz(b) {
    const B = new Blob([b]);
    if (window.createImageBitmap) return createImageBitmap(B);
    const im = new Image(), u = URL.createObjectURL(B);
    try { im.src = u; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
  }

  const K13 = new Set(['landcover', 'landuse', 'transportation', 'water', 'waterway', 'place', 'mountain_peak']), K14 = new Set(['building', 'poi']);
  const YAKIN = 480;                                                                     // en ayrıntılı uydu görüntüsünün (z19) kalkıştan uzaklığı (m)
  const KB = { 16: 22.4, 17: 21.2, 18: 18.6, 19: 16 };                                   // uydu parçasının ortalama boyu (ölçüldü)
  const bosG = (c, yari) => ({ c, yari, kent: 0, yuk: null, yukUzak: null, yapilar: [], yollar: [], sular: [], dereler: [], ortu: [], noktalar: [] });

  const A = (UG.cografya = {
    karoKok: '../intikal/harita-tr/',
    uyduAdres: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false',
    yukseklikAdres: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    kaynak: 'Uydu: Esri, Maxar · Harita: © OpenStreetMap, OpenMapTiles',
    sinir: [25.52, 35.72, 44.86, 43.07],                                                 // batı, güney, doğu, kuzey
    etkin: null,                                                                         // uçulan ya da kurulan yerin kimliği: gelen dosyalar ona bağlanır
    jeton: null,                                                                         // süren kurulumun durdurma işareti {oldu}
    Cerceve, karoOku, karoOkuNefes, icinde, karma, hata,

    icerde: (lat, lon) => lon >= A.sinir[0] && lon <= A.sinir[2] && lat >= A.sinir[1] && lat <= A.sinir[3],
    kimlik: (lat, lon) => lat.toFixed(4) + '_' + lon.toFixed(4),

    /* dosya getir: ArrayBuffer; sunucuda yoksa null; getirilemezse hata (tur: baglanti, sunucu, iptal). Önce cihaz, sonra ağ.
       o: {sakla: false (yalnız bak, saklama), yer (bağlanacağı yer; varsayılan etkin yer), arka (acelesi yok), iptal: {oldu}} */
    async al(url, o) {
      o = o || {};
      const k = anahtar(url), yer = o.yer === undefined ? A.etkin : o.yer, sakla = o.sakla !== false, s = await S.oku(k);
      if (s && (s.b || Date.now() - s.t < 30 * GUN)) { if (sakla) S.bagla(yer, k, s.b); return s.b; }
      let b;
      try { b = await agdan(k, url, o.arka, o.iptal || A.jeton); } catch (e) { if (s) return null; throw e; }       // eskimiş "yok" bilgisi bağlantısızken geçerlidir
      if (sakla && S.yaz(k, b)) S.bagla(yer, k, b);
      return b;
    },
    // çözülemeyen dosyayı at: bir dahaki sefere yeniden iner
    async bozuk(url) {
      const k = anahtar(url), r = S.kayitlar && S.kayitlar.get(A.etkin);
      S.bekleyen.delete(k);
      if (r) r.s.delete(k);
      await S.is('dosya', 'readwrite', (t) => t.objectStore('dosya').delete(k)).catch(() => {});
    },
    adres: (kalip, z, x, y) => kalip.replace('{z}', z).replace('{x}', x).replace('{y}', y),

    async resim(url, o) {
      const b = await A.al(url, o);
      if (!b) return null;
      try { return await resimCoz(b); } catch (e) { await A.bozuk(url); return null; }
    },
    // uydu görüntüsü parçası (256 piksel): ImageBitmap ya da null
    uydu(z, x, y, o) { return A.resim(A.adres(A.uyduAdres, z, x, y), o).catch(() => null); },

    // görüntünün pikselleri
    pikseller(im) {
      const c = A._cv || (A._cv = document.createElement('canvas'));
      c.width = im.width; c.height = im.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0);
      return g.getImageData(0, 0, im.width, im.height).data;
    },
    // bir yükseklik karosu: 256 × 256 metre değeri ya da null
    async _yukKaro(url, o) {
      const M = A._yk || new Map();
      if (M.has(url)) return M.get(url);
      const is = (async () => {
        const b = await A.al(url, o);
        if (!b) return null;
        let v = null;
        if (window.DecompressionStream && /\.png$/.test(url)) v = await pngOku(b).catch(() => null);
        if (!v) {
          let d;
          try { d = A.pikseller(await resimCoz(b)); } catch (e) { await A.bozuk(url); return null; }
          v = new Float32Array(65536);
          for (let i = 0; i < 65536; i++) v[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
          for (let i = 257; i < 65279; i++) { const o4 = (v[i - 1] + v[i + 1] + v[i - 256] + v[i + 256]) / 4; if (Math.abs(v[i] - o4) > 190 && Math.abs(v[i - 1] - v[i + 1]) < 120) v[i] = (v[i - 1] + v[i + 1]) / 2; }   // tek pikselde diken: okuma bozuk
        }
        return v;
      })();
      M.set(url, is);
      return is;
    },
    /* yükseklik ızgarası: {nx, nz, adim, x0, z0, v} — v[j * nx + i] noktası (x0 + i * adim, z0 + j * adim), deniz seviyesinden metre */
    async yukseklik(c, yari, z, kalip) {
      const n = 256, adim = c.boy(z) / n, L = c.karolar(z, yari);
      let ax = 1e9, ay = 1e9, bx = -1, by = -1;
      for (const [x, y] of L) { ax = Math.min(ax, x); ay = Math.min(ay, y); bx = Math.max(bx, x); by = Math.max(by, y); }
      const nx = (bx - ax + 1) * n, nz = (by - ay + 1) * n, v = new Float32Array(nx * nz).fill(NaN);
      let say = 0;
      await Promise.all(L.map(async ([x, y]) => {
        const d = await A._yukKaro(A.adres(kalip, z, x, y));
        if (!d) return;
        for (let j = 0; j < n; j++) v.set(d.subarray(j * n, j * n + n), ((y - ay) * n + j) * nx + (x - ax) * n);
        say++;
      }));
      if (!say) return null;
      for (let j = 0; j < nz; j++) {                                                      // boşlukları satırdaki en yakın değerle doldur
        const s = v.subarray(j * nx, j * nx + nx);
        let son = NaN;
        for (let i = 0; i < nx; i++) { if (!(s[i] > -499)) s[i] = son; else { if (son !== son) s.fill(s[i], 0, i); son = s[i]; } }
        if (son !== son) { if (j) s.set(v.subarray((j - 1) * nx, j * nx)); else s.fill(0); }
      }
      return { nx, nz, adim, x0: c.karoX(z, ax) + adim / 2, z0: c.karoZ(z, ay) + adim / 2, v };
    },
    // ızgaradan ara değer
    oku(G, x, z) {
      let fx = (x - G.x0) / G.adim, fz = (z - G.z0) / G.adim;
      fx = fx < 0 ? 0 : fx > G.nx - 1.001 ? G.nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > G.nz - 1.001 ? G.nz - 1.001 : fz;
      const i = fx | 0, j = fz | 0, u = fx - i, w = fz - j, q = j * G.nx + i, v = G.v;
      return (v[q] * (1 - u) + v[q + 1] * u) * (1 - w) + (v[q + G.nx] * (1 - u) + v[q + G.nx + 1] * u) * w;
    },
    // bir noktanın denizden yüksekliği (m); bilinmiyorsa null
    async rakim(lat, lon) {
      for (const [z, kalip] of [[13, A.yukseklikAdres], [10, A.karoKok + 'dem/{z}/{x}/{y}.webp']]) {
        const n = Math.pow(2, z), u = mx(lon) * n, v = my(lat) * n, x = Math.floor(u), y = Math.floor(v);
        const d = await A._yukKaro(A.adres(kalip, z, x, y), { sakla: false }).catch(() => null), h = d ? d[Math.floor((v - y) * 256) * 256 + Math.floor((u - x) * 256)] : -500;
        if (h > -499) return h;
      }
      return null;
    },

    /* bir yerin bütün verisi. o: {lat, lon, ad, alt (adres), id, yari (m, kare yarısı), ilerleme(oran 0..1, metin)}
       Dönen G: {id, ad, lat, lon (kalkış noktası), istenen {lat, lon}, kalkis {uzaklik (m), neden ('' | 'su' | 'bina' | 'egim')}, rakim, eksik (okunamayan karo), yari, c (çerçeve), kent (0 kır … 1 büyükşehir),
         yuk, yukUzak (yükseklik ızgaraları; yukUzak bulunamazsa null),
         yapilar: [{h (yükseklik m), hb (tabandan boşluk m), bilinen, hal: [dış, delik…], x, z, r, alan, tur ('' | 'cami'), ad, ks (0..1 sabit sayı), sik (çevrenin doluluğu 0..1)}],
         yollar: [{sinif, alt, kopru, tunel, tekYon, rampa, p}], sular: [{tur, hal}], dereler: [{tur, p}], ortu: [{tur, alt, hal}], noktalar: [{tur, alt, ad, x, z, rakim}]}
       hal ve p: düz dizi [x, z, x, z, …], metre. */
    async yukle(o) {
      if (!A.icerde(o.lat, o.lon)) throw hata('kapsam');
      const yari = o.yari || 1500, say = o.ilerleme || (() => {}), id = o.id || A.kimlik(o.lat, o.lon), onb = new Map(), M = await S.kayitAc();
      let r = M.get(id);
      if (!r) M.set(id, (r = { id, ad: '', lat: o.lat, lon: o.lon, yari, t: 0, boy: 0, say: 0, top: 0, acildi: false, bilgi: null, s: new Set() }));
      r.ad = o.ad || r.ad; r.alt = o.alt || r.alt || ''; r.t = Date.now();
      if (r.yari !== yari) { r.yari = yari; r.say = r.top = 0; }
      S.kirli.add(id);
      A.etkin = id; A._yk = new Map();
      try {
        say(0.02, 'Kalkış noktası seçiliyor');
        if (!r.acildi && !(await A.turkiyede(o.lat, o.lon))) throw hata('kapsam');
        const k = await A._kalkis(o.lat, o.lon, onb), c = new Cerceve(k.lat, k.lon);
        const G = Object.assign(bosG(c, yari), { id, ad: r.ad, lat: k.lat, lon: k.lon, istenen: { lat: o.lat, lon: o.lon }, kalkis: { uzaklik: k.uzaklik, neden: k.neden }, rakim: 0, eksik: 0 });
        say(0.12, 'Arazi yüksekliği indiriliyor');
        const L = [];
        for (const z of [13, 14]) for (const [x, y] of c.karolar(z, yari)) L.push([z, x, y]);
        const gelen = L.map(([z, x, y]) => (onb.has(z + '/' + x + '/' + y) ? null : A.al(A.karoKok + z + '/' + x + '/' + y + '.pbf').catch((e) => e)));     // hepsi birden iner, sırayla okunur
        const [yk, uz] = await Promise.all([A.yukseklik(c, yari + 80, 13, A.yukseklikAdres).catch(() => null), A.yukseklik(c, 16000, 10, A.karoKok + 'dem/{z}/{x}/{y}.webp').catch(() => null)]);
        if (o.iptal ? o.iptal.oldu : A.jeton && A.jeton.oldu) throw hata('iptal');
        if (uz) A._yumusat(uz);
        G.yukUzak = uz;
        G.yuk = yk || uz;
        if (!G.yuk) throw hata(navigator.onLine === false ? 'baglanti' : 'sunucu');
        G.rakim = A.oku(G.yuk, 0, 0);
        for (let i = 0; i < L.length; i++) {
          say(0.25 + (0.6 * i) / L.length, 'Binalar ve yollar okunuyor');
          const [z, x, y] = L[i], q = await gelen[i];
          if (q instanceof Error) throw q;
          const t = await A._karo(z, x, y, onb);
          if (t) await (z > 13 ? A._k14 : A._k13)(G, t, x, y); else if (t === undefined) G.eksik++;
          onb.delete(z + '/' + x + '/' + y);
        }
        say(0.86, 'Bina yükseklikleri hesaplanıyor');
        G.kent = A._kent(G, 0, 0);
        await A._yapiTuru(G);
        r.acildi = true; r.kalkis = [k.lat, k.lon];
        r.bilgi = { rakim: Math.round(G.rakim), bina: G.yapilar.length };
        S.kirli.add(id);
        await S.bosalt(true);
        say(1, 'Veri hazır');
        return G;
      } finally { A._yk = null; }
    },
    // çözülmüş harita karosu; sunucuda yoksa null. Bozuksa bir kez yeniden indirilir, yine olmazsa undefined
    async _karo(z, x, y, onb) {
      const k = z + '/' + x + '/' + y, url = A.karoKok + k + '.pbf';
      if (onb && onb.has(k)) return onb.get(k);
      for (let d = 0; d < 2; d++) {
        const b = await A.al(url);
        if (!b) return null;
        try { const t = await karoOkuNefes(b, z > 13 ? K14 : K13); if (onb) onb.set(k, t); return t; } catch (e) { await A.bozuk(url); }
      }
      return undefined;
    },

    /* nokta Türkiye'de mi: harita karosu var mı ve en yakın ülke sınırının Türkiye yanında mı. Bağlantı yoksa bilinemez, true döner.
       Nokta ile en yakın çizgi arasında başka sınır olmadığından çizginin hangi yanında kaldığına bakmak yeter. */
    async turkiyede(lat, lon) {
      if (!A.icerde(lat, lon)) return false;
      try {
        const u = mx(lon), v = my(lat), al = (z) => A.al(A.karoKok + z + '/' + Math.floor(u * 2 ** z) + '/' + Math.floor(v * 2 ** z) + '.pbf', { sakla: false }), [b, t] = await Promise.all([al(9), al(13)]);
        if (!b || !t) return false;
        const L = (await karoOkuNefes(b, new Set(['boundary']))).boundary;
        let e = 1e18, ic = true;
        if (L) {
          const x = ((u * 512) % 1) * L.ext, y = ((v * 512) % 1) * L.ext;
          for (const f of L.f) {
            const sol = f.o.adm0_l === 'TUR';
            if (f.t !== 2 || f.o.admin_level !== 2 || (!sol && f.o.adm0_r !== 'TUR')) continue;
            for (const h of f.g) for (let i = 2; i < h.length; i += 2) {
              const ax = h[i - 2], ay = h[i - 1], dx = h[i] - ax, dy = h[i + 1] - ay, k = U.clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), m = (x - ax - dx * k) ** 2 + (y - ay - dy * k) ** 2;
              if (m < e) { e = m; ic = (x - ax) * dy - (y - ay) * dx > 0 === sol; }
            }
          }
        }
        return ic;
      } catch (h) { return true; }
    },

    /* kalkış noktası: istenen yer suyun, binanın ya da dik yamacın üstündeyse en yakın uygun düzlük.
       → {lat, lon, uzaklik, neden}; çevrede kara yoksa hata ('kara'), harita yoksa hata ('kapsam') */
    async _kalkis(lat, lon, onb, ikinci) {
      const R = 460, c = new Cerceve(lat, lon), g = bosG(c, R), yukSz = A.yukseklik(c, R + 60, 13, A.yukseklikAdres).catch(() => null);
      let karo = 0;
      for (const z of [13, 14]) for (const [x, y] of c.karolar(z, R)) { const t = await A._karo(z, x, y, onb); if (t) { karo++; await (z > 13 ? A._k14 : A._k13)(g, t, x, y); } }
      if (!karo) throw hata('kapsam');
      const yk = await yukSz, H = 40, N = 27, of = (N * H) / 2, hu = Array.from({ length: N * N }, () => []), hc = (v) => U.clamp(Math.floor((v + of) / H), 0, N - 1);
      for (const b of g.yapilar) for (let j = hc(b.z - b.r - 9); j <= hc(b.z + b.r + 9); j++) for (let i = hc(b.x - b.r - 9); i <= hc(b.x + b.r + 9); i++) hu[j * N + i].push(b);
      const yerel = (L) => L.map((s) => ({ hal: s.hal.map((h) => halkaKirp(h, -R - 60, R + 60)) })).filter((s) => s.hal[0]).map((s) => ({ hal: s.hal.filter(Boolean), k: kutu(s.hal[0]) }));   // büyük göl ve ormanların yalnız buradaki parçası
      const sular = yerel(g.sular), orman = yerel(g.ortu.filter((q) => q.tur === 'wood'));
      for (const s of g.dereler.concat(g.yollar)) s.k = kutu(s.p);
      const yakin = (s, x, z, m) => x > s.k[0] - m && x < s.k[1] + m && z > s.k[2] - m && z < s.k[3] + m;
      const suda = (s, x, z) => yakin(s, x, z, 5) && ((icinde(s.hal[0], x, z) && !s.hal.slice(1).some((h) => icinde(h, x, z))) || uzaklik(s.hal[0], x, z, true) < 5);
      // noktanın kusuru (metre cinsinden ceza) ya da oraya neden inilemeyeceği
      const bak = (x, z, egimS, binaS) => {
        let ceza = 0;
        for (const s of sular) if (suda(s, x, z)) return 'su';
        for (const d of g.dereler) { const m = d.tur === 'river' ? 12 : 4; if (yakin(d, x, z, m) && uzaklik(d.p, x, z) < m) return 'su'; }
        for (const b of hu[hc(z) * N + hc(x)]) { const u = icinde(b.hal[0], x, z) ? 0 : uzaklik(b.hal[0], x, z, true); if (u < binaS) return 'bina'; if (u < 9) ceza += 8; }
        if (yk) {
          const e = Math.hypot(A.oku(yk, x + 8, z) - A.oku(yk, x - 8, z), A.oku(yk, x, z + 8) - A.oku(yk, x, z - 8)) / 16;
          if (e > egimS) return 'egim';
          ceza += e * 130;
        }
        for (const y of g.yollar) { if (y.tunel || !yakin(y, x, z, 14)) continue; const b = /motorway|trunk|primary|rail/.test(y.sinif); if (uzaklik(y.p, x, z) < (b ? 14 : 5)) ceza += b ? 60 : 20; }
        for (const q of orman) if (yakin(q, x, z, 0) && icinde(q.hal[0], x, z)) { ceza += 30; break; }
        return ceza;
      };
      let ilk = '', e = null, kara = false;
      for (const [egimS, binaS] of [[0.17, 5], [0.42, 3.6]]) {
        for (let r = 0; r < R - 20 && !(e && r >= e.c); r += 5 + r * 0.04) {
          const n = r ? Math.ceil((6.2832 * r) / (7 + r * 0.05)) : 1;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * 6.2832, x = Math.sin(a) * r, z = -Math.cos(a) * r, q = bak(x, z, egimS, binaS);
            if (typeof q === 'number') { if (!e || r + q < e.c) e = { x, z, c: r + q }; } else if (!r && !ilk) ilk = q;
            if (q !== 'su') kara = true;
            if (!(i & 7)) await U.nefes();
          }
        }
        if (e || !kara) break;
      }
      if (!kara) {                                                                       // su üstü: önce en yakın kıyıyı bul, sonra orada düzlük ara
        const ky = ikinci ? null : await A._kiyi(lat, lon);
        if (!ky) throw hata('kara');
        const k = await A._kalkis(ky[0], ky[1], null, true);
        return Object.assign(k, { uzaklik: Math.hypot(c.x(k.lon), c.z(k.lat)), neden: 'su' });
      }
      const u = e ? Math.hypot(e.x, e.z) : 0;
      if (u < 4) return { lat, lon, uzaklik: 0, neden: '' };
      const p = c.lonlat(e.x, e.z);
      return { lat: p[1], lon: p[0], uzaklik: u, neden: ilk };
    },
    async _kiyi(lat, lon) {
      const R = 1700, c = new Cerceve(lat, lon), g = bosG(c, R);
      for (const [x, y] of c.karolar(13, R)) { const t = await A._karo(13, x, y); if (t) await A._k13(g, t, x, y); }
      if (!g.ortu.length && !g.yollar.length) return null;                                // yalnız su: açık deniz ya da sınır ötesi
      for (let r = 380; r < R; r += 45) for (let i = 0, n = Math.ceil(r / 9); i < n; i++) {
        const a = (i / n) * 6.2832, x = Math.sin(a) * r, z = -Math.cos(a) * r;
        if (!g.sular.some((s) => icinde(s.hal[0], x, z) && !s.hal.slice(1).some((h) => icinde(h, x, z)))) { const p = c.lonlat(x * (1 + 40 / r), z * (1 + 40 / r)); return [p[1], p[0]]; }
      }
      return null;
    },
    // kaba yükseklik 4–8 m basamaklıdır: iki kez yumuşat
    _yumusat(G) {
      const { nx, nz } = G;
      for (let k = 0; k < 2; k++) {
        const v = G.v, o = new Float32Array(v);
        for (let j = 1; j < nz - 1; j++) for (let i = 1, q = j * nx + 1; i < nx - 1; i++, q++) o[q] = (v[q] * 4 + (v[q - 1] + v[q + 1] + v[q - nx] + v[q + nx]) * 2 + v[q - nx - 1] + v[q - nx + 1] + v[q + nx - 1] + v[q + nx + 1]) / 16;
        G.v = o;
      }
    },

    async _k13(G, t, tx, ty) {
      const c = G.c, X0 = c.karoX(13, tx), Z0 = c.karoZ(13, ty), sinir = G.yari + 250;
      let sira = 0;
      const m = (h, k) => { const o = new Float32Array(h.length); for (let i = 0; i < h.length; i += 2) { o[i] = X0 + h[i] * k; o[i + 1] = Z0 + h[i + 1] * k; } return o; };
      const uzak = (p, k) => { const s = kutu(p); return X0 + s[0] * k > sinir || X0 + s[1] * k < -sinir || Z0 + s[2] * k > sinir || Z0 + s[3] * k < -sinir; };
      const cokgen = async (ad, fn) => {
        const L = t[ad];
        if (!L) return;
        const k = c.boy(13) / L.ext;
        for (const f of L.f) {
          if (f.t === 3) for (const hs of cokgenler(f.g)) {
            if (!(++sira & 15)) await U.nefes();
            if (uzak(hs[0], k)) continue;
            const d = halkaKirp(hs[0], 0, L.ext);
            if (!d || uzak(d, k)) continue;
            const hal = [m(d, k)];
            for (let i = 1; i < hs.length; i++) { const q = halkaKirp(hs[i], 0, L.ext); if (q) hal.push(m(q, k)); }
            fn(f.o, hal);
          }
        }
      };
      const cizgi = async (ad, fn) => {
        const L = t[ad];
        if (!L) return;
        const k = c.boy(13) / L.ext;
        for (const f of L.f) if (f.t === 2) for (const h of f.g) {
          if (!(++sira & 63)) await U.nefes();
          if (!uzak(h, k)) for (const q of cizgiKirp(h, 0, L.ext)) if (!uzak(q, k)) fn(f.o, m(q, k));
        }
      };
      await cokgen('water', (o, hal) => { if (o.class !== 'swimming_pool') G.sular.push({ tur: o.class || 'lake', hal }); });
      await cokgen('landcover', (o, hal) => G.ortu.push({ tur: o.class, alt: o.subclass || '', hal }));
      await cokgen('landuse', (o, hal) => { if (o.class !== 'military') G.ortu.push({ tur: o.class, alt: '', hal }); });
      await cizgi('waterway', (o, p) => { if (o.brunnel !== 'tunnel') G.dereler.push({ tur: o.class, p }); });
      await cizgi('transportation', (o, p) => {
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

    async _k14(G, t, tx, ty) {
      const c = G.c, X0 = c.karoX(14, tx), Z0 = c.karoZ(14, ty), sinir = G.yari + 30;
      if (t.building) {
        const E = t.building.ext, k = c.boy(14) / E, D = (E * 63) / 4096;                 // D: karo kenar payı
        const m = (h) => { const o = new Float32Array(h.length); for (let i = 0; i < h.length; i += 2) { o[i] = X0 + h[i] * k; o[i + 1] = Z0 + h[i + 1] * k; } return o; };
        let sira = 0;
        for (const f of t.building.f) {
          if (f.t !== 3) continue;
          const h = +f.o.render_height || 0, hb = Math.min(+f.o.render_min_height || 0, Math.max(0, h - 1));
          for (const hs of cokgenler(f.g)) {
            if (!(++sira & 63)) await U.nefes();
            let d = hs[0];
            const [ax, bx, ay, by] = kutu(d);
            let kirp = false;
            if (ax > -D && ay > -D && bx < E + D && by < E + D) {                          // tamamı bu karoda: ortası kimdeyse onun
              const mxx = (ax + bx) / 2, myy = (ay + by) / 2;
              if (mxx < 0 || myy < 0 || mxx >= E || myy >= E) continue;
            } else {                                                                     // kesik: komşuda tamsa bırak, değilse sınırdan kırp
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
          if (f.t !== 1 || f.o.class !== 'place_of_worship') continue;                    // yalnız ibadethaneler gerekir (kubbe ve minare için)
          const h = f.g[0];
          if (h[0] < 0 || h[1] < 0 || h[0] >= E || h[1] >= E) continue;
          G.noktalar.push({ tur: 'ibadet', alt: f.o.subclass || '', ad: f.o.name || '', x: X0 + h[0] * k, z: Z0 + h[1] * k });
        }
      }
    },

    // yerleşimin büyüklüğü: 1 büyükşehir merkezi, 0,55 ilçe, 0,2 köy, 0 kır
    _kent(G, x, z) {
      const D = { city: [1, 9000], town: [0.58, 4000], suburb: [0.7, 1600], quarter: [0.7, 1200], neighbourhood: [0.6, 900], village: [0.22, 1500], hamlet: [0.12, 800] };
      let k = 0;
      for (const n of G.noktalar) if (n.tur === 'yer' && D[n.alt]) { const [g, r] = D[n.alt], u = Math.hypot(n.x - x, n.z - z); k = Math.max(k, g * (1 - U.smoothstep(r * 0.5, r, u))); }
      return k;
    },
    /* Yüksekliği bilinmeyen binalar (çoğu böyle) taban alanı, çevredeki yapı sıklığı ve yerleşimin büyüklüğünden tahmin edilir;
       yakında yüksekliği bilinen binalar varsa tahmin onlara yaklaşır. Aynı boyda, yan yana bloklar (site) aynı yükseklikte olur. */
    async _yapiTuru(G) {
      const H = 80, n = Math.ceil((G.yari * 2 + 400) / H), of = (n * H) / 2, dolu = new Float32Array(n * n), kat = new Float32Array(n * n), ag = new Float32Array(n * n), kent = new Float32Array(n * n).fill(-1);
      const hc = (v) => U.clamp(Math.floor((v + of) / H), 0, n - 1), hu = (x, z) => hc(z) * n + hc(x);
      const boy = (a) => 1.15 * (1 - Math.exp(-Math.max(0, a - 30) / 75));                // taban alanı küçüldükçe kat azalır
      const orta = Array.from({ length: n * n }, () => null);                            // site aranan boydaki binalar
      let sira = 0;
      for (const b of G.yapilar) {
        if (!(++sira & 1023)) await U.nefes();
        const q = hu(b.x, b.z);
        dolu[q] += b.alan;
        if (b.alan > 210 && b.alan < 1200) (orta[q] || (orta[q] = [])).push(b);
        if (b.bilinen && b.alan > 55 && b.alan < 1500) { kat[q] += U.clamp((b.h / 3.05 - 1) / boy(b.alan), 0, 7); ag[q]++; }
      }
      const cevre = (V, q, r) => { const i = U.clamp(q % n, r, n - 1 - r), j = U.clamp((q / n) | 0, r, n - 1 - r); let s = 0; for (let a = -r; a <= r; a++) for (let d = -r; d <= r; d++) s += V[(j + a) * n + i + d] * (r > 1 ? 1 / (1 + a * a + d * d) : 1); return s; };
      const yog = 0.88 + 0.34 * U.smoothstep(150, 1000, G.yapilar.length / Math.pow(G.yari / 500, 2));   // bölgenin tümündeki yapı sayısı (km² başına): büyük kentin mahallesi ile küçük ilçeninkini ayırır
      for (const b of G.yapilar) {
        if (!(++sira & 63)) await U.nefes();
        const q = hu(b.x, b.z), a = b.alan;
        b.sik = cevre(dolu, q, 1) / (9 * H * H);
        if (b.bilinen) continue;
        if (a < 35) { b.h = 2.7; continue; }
        if (a > 1500) { b.h = (2 + (b.ks < 0.35 ? 1 : 0)) * 4.1; continue; }
        if (kent[q] < 0) kent[q] = A._kent(G, b.x, b.z);
        const k = kent[q], y = U.smoothstep(0.04, 0.26, b.sik);
        let m = (k < 0.3 ? k * 3.4 : U.lerp(1, 3.9, U.smoothstep(0.3, 0.95, k))) * (0.45 + 0.55 * y) * yog, ks = b.ks;
        const w = cevre(ag, q, 2);
        m = (m * 2.5 + cevre(kat, q, 2)) / (2.5 + w);
        if (k > 0.3 && a > 210 && a < 1200) {
          let es = 0, x = b.x, z = b.z;
          const i0 = q % n, j0 = (q / n) | 0;
          for (let j = Math.max(0, j0 - 2); j <= Math.min(n - 1, j0 + 2); j++) for (let i = Math.max(0, i0 - 2); i <= Math.min(n - 1, i0 + 2); i++) {
            const L = orta[j * n + i];
            if (L) for (const e of L) if (e !== b && Math.abs(e.alan / a - 1) < 0.04 && Math.hypot(e.x - b.x, e.z - b.z) < 170) { es++; if (e.x + e.z < x + z) { x = e.x; z = e.z; } }
          }
          if (es > 2) { ks = karma(Math.round(a / 40), 7); m = Math.max(m, 4.2) * (b.sik < 0.13 && a > 330 ? 1.2 + 1.3 * ks : 1.12); }
        }
        b.h = U.clamp(Math.round(1 + m * boy(a) * (0.72 + 0.56 * ks) + (ks - 0.5) * 0.5), 1, 16) * 3 + 0.4;
      }
      for (const p of G.noktalar) {                                                      // cami: içinde ya da hemen yanında ibadethane işareti olan yapı
        if (p.tur !== 'ibadet' || p.alt !== 'muslim') continue;
        await U.nefes();
        let e = null, eu = 18;
        for (const b of G.yapilar) {
          if (Math.abs(b.x - p.x) > b.r + 18 || Math.abs(b.z - p.z) > b.r + 18 || b.alan < 45) continue;
          const u = icinde(b.hal[0], p.x, p.z) ? 0 : Math.max(0.1, Math.hypot(b.x - p.x, b.z - p.z) - b.r);
          if (u < eu) { eu = u; e = b; }
        }
        if (e) { e.tur = 'cami'; e.ad = p.ad; if (!e.bilinen) e.h = U.clamp(4.5 + Math.sqrt(e.alan) * 0.16, 5, 14); }
      }
    },

    /* ---------- uydu görüntüsünün tamamı ve cihazdaki yerler ---------- */
    // alanın uydu parçaları: genelden ayrıntıya, ortadan kenara; z19 yalnız kalkış çevresinde
    uyduListe(c, yari, Z) {
      const L = [];
      for (const z of Z || [16, 17, 18, 19]) {
        if (z === 17) for (const [x, y] of c.karolar(16, yari)) for (let k = 0; k < 4; k++) L.push([17, x * 2 + (k & 1), y * 2 + (k >> 1)]);
        else for (const [x, y] of c.karolar(z, z > 18 ? Math.min(YAKIN, yari) : yari)) L.push([z, x, y]);
      }
      return L;
    },
    // kurulumun yaklaşık indirme boyu (MB)
    tahmin: (lat, yari) => A.uyduListe(new Cerceve(lat, 35), yari).reduce((s, k) => s + KB[k[0]] / 1024, 0.9 + 1.2 * Math.pow(yari / 1500, 2)),
    /* uydu görüntüsünü cihaza indir ki bağlantısız uçuş da aynı güzellikte olsun. Aynı anda tek iş yürür (yenisi eskisini durdurur);
       bağlantı kopunca bekler, gelince kaldığı yerden sürer. o: {z: [16, 17, 18, 19], ilerleme(oran, {say, top, boy}), iptal: {oldu}} → {tam, say, top} */
    async indir(G, o) {
      o = o || {};
      if (A._is) A._is.oldu = true;
      const is = (A._is = { oldu: false }), M = await S.kayitAc(), r = M.get(G.id), L = A.uyduListe(G.c, G.yari, o.z);
      const dur = () => is.oldu || S.kapali || S.dolu || !M.has(G.id) || (o.iptal && o.iptal.oldu);
      let i = 0, say = 0;
      if (r) r.top = L.length;
      const isci = async () => {
        while (i < L.length && !dur()) {
          const [z, x, y] = L[i++], url = A.adres(A.uyduAdres, z, x, y), k = anahtar(url);
          for (let d = 0; !r.s.has(k) && !dur(); d++) {
            try { await A.al(url, { yer: G.id, arka: true, iptal: is }); } catch (e) { if (e.tur === 'iptal') return; if (d > 2 && e.tur === 'sunucu') break; await agBekle(8000 + 12000 * Math.min(d, 3)); }
          }
          if (!r.s.has(k)) continue;
          r.say = Math.max(++say, r.say < L.length ? r.say : 0);
          S.kirli.add(G.id);
          if (o.ilerleme) o.ilerleme(r.say / L.length, { say: r.say, top: L.length, boy: r.boy });
        }
      };
      if (!dur()) await Promise.all([isci(), isci(), isci(), isci(), isci(), isci()]);
      if (r && !is.oldu) { r.say = say; S.kirli.add(G.id); await S.bosalt(true); }
      if (A._is === is) A._is = null;
      return { tam: say === L.length, say, top: L.length };
    },
    // cihazdaki yerler, son kullanılan önce: [{id, ad, lat, lon, yari, t, mb, oran (uydu görüntüsünün cihazdaki payı 0..1), bilgi {rakim, bina}, alt (adres), kalkis [enlem, boylam]}]
    async yerler() {
      const M = await S.kayitAc();
      return Array.from(M.values()).filter((r) => r.acildi && !S.kapali).sort((a, b) => b.t - a.t).map((r) => ({ id: r.id, ad: r.ad, lat: r.lat, lon: r.lon, yari: r.yari, t: r.t, mb: r.boy / 1048576, oran: r.top ? r.say / r.top : 0, bilgi: r.bilgi, alt: r.alt || '', kalkis: r.kalkis }));
    },
    yerSil: (id) => { if (A._is && A.etkin === id) A._is.oldu = true; return S.sil(id); },
    // saklama çalışıyor mu (gizli gezintide ya da cihaz doluyken hayır)
    get saklar() { return !S.kapali && !S.dolu; },
    // tarayıcıdan verileri silmemesini iste (sessizce)
    kalici() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* yoksa olsun */ } },
    supur: () => S.supur(),

    /* ---------- yer bulma: ad, koordinat, MGRS. Hepsi cihazda; aranan kelime hiçbir yere gönderilmez ---------- */
    // → [{ad, tur, ilce, il, lat, lon}]; dizin indirilemezse hata (tur: baglanti)
    async ara(metin) {
      await dizinAc('ac', 'yer-2612/yerlesim.gz');
      const L = await dizinIste('ara', metin, 0);
      if (L.length || metin.trim().length < 3) return L;
      await dizinAc('ac2', 'ara/dizin.json.gz').catch(() => {});
      return dizinIste('ara', metin, 1);
    },
    // noktaya en yakın yerleşim: {ad, tur, ilce, il, m} ya da null
    async yakinYer(lat, lon) { await dizinAc('ac', 'yer-2612/yerlesim.gz'); return dizinIste('yakin', lat, lon); },

    /* metinden koordinat: ondalık (nokta ya da virgül), derece-dakika-saniye, harita bağlantısı, MGRS → {lat, lon}; değilse null.
       Kısaltılmış bağlantıda koordinat yoktur: {kisa: true} */
    koordinat(s) {
      s = String(s).trim();
      const ver = (a, b) => { a = +a; b = +b; if (!A.icerde(a, b) && A.icerde(b, a)) [a, b] = [b, a]; return Math.abs(a) <= 85 && Math.abs(b) <= 180 ? { lat: a, lon: b } : null; };
      let m = s.toUpperCase().match(/^(\d{1,2})\s*([C-HJ-NP-X])\s*([A-HJ-NP-Z])\s*([A-HJ-NP-V])\s*([\d\s]+)$/);
      if (m) return mgrsDen(+m[1], m[2], m[3], m[4], m[5].replace(/\s/g, ''));
      if (/https?:|^geo:|maps?\.|openstreetmap|yandex/i.test(s)) {
        try { s = decodeURIComponent(s); } catch (e) { /* olduğu gibi oku */ }
        const S1 = '(-?\\d+(?:\\.\\d+)?)';
        for (const k of ['!3d' + S1 + '!4d' + S1, 'mlat=' + S1 + '&mlon=' + S1, '@' + S1 + ',' + S1, '(?:[?&](?:q|query|ll|sll|center|daddr|destination|coordinate|loc|pt)=|geo:|loc:)' + S1 + '[,+ ]+' + S1, '#map=[\\d.]+/' + S1 + '/' + S1, '/' + S1 + ',\\+?' + S1]) if ((m = s.match(new RegExp(k, 'i')))) return /yandex/i.test(s) ? ver(m[2], m[1]) : ver(m[1], m[2]);
        return /goo\.gl|maps\.app/i.test(s) ? { kisa: true } : null;
      }
      m = s.match(/^(\d{1,3}),(\d+)\s*[,;\s]\s*(\d{1,3}),(\d+)$/);                       // 41,0082 28,9784
      if (m) return ver(m[1] + '.' + m[2], m[3] + '.' + m[4]);
      let q = s.toLocaleLowerCase('tr').replace(/kuzey|enlem|north|lat(itude)?/g, 'n').replace(/güney|south/g, 's').replace(/doğu|boylam|east|lon(gitude)?|lng/g, 'e').replace(/batı|west/g, 'w');
      if (!/\d\.\d/.test(q) && (q.match(/\d,\d/g) || []).length > 1) q = q.replace(/(\d),(\d)/g, '$1.$2');
      if (/[^\d\s.,;:°º˚'’′"”″\-+nsewkgdb()=]/.test(q)) return null;                      // başka harf var: yer adıdır
      const N = q.match(/\d+(?:\.\d+)?/g) || [], n = N.length / 2;
      if (n !== 1 && n !== 2 && n !== 3) return null;
      const aci = (d) => d.reduce((t, v, i) => (i && +v >= 60 ? NaN : t + v / Math.pow(60, i)), 0), a = aci(N.slice(0, n)), b = aci(N.slice(n));
      if (a !== a || b !== b) return null;
      const h = q.replace(/[^nsewkgdb]/g, ''), eksi = (i) => { const p = q.split(/\d+(?:\.\d+)?/)[i * n]; return /-\s*$/.test(p); };
      const A1 = eksi(0) ? -a : a, B1 = eksi(1) ? -b : b;
      if (/^[ewdb]/.test(h)) return Math.abs(B1) <= 85 ? { lat: /[sg]/.test(h) ? -B1 : B1, lon: /[wb]/.test(h) ? -A1 : A1 } : null;   // önce boylam yazılmış
      if (h) return Math.abs(A1) <= 85 ? { lat: /[sg]/.test(h) ? -A1 : A1, lon: /[wb]/.test(h) ? -B1 : B1 } : null;
      return ver(A1, B1);
    },
    // koordinatın MGRS yazılışı: 35T PF 66612 45678
    mgrs(lat, lon) {
      const [zon, E, N] = utm(lat, lon), bes = (v) => String(Math.floor(v % 1e5)).padStart(5, '0');
      return zon + BANT[Math.floor((lat + 80) / 8)] + ' ' + SUTUN[(zon - 1) % 3][Math.floor(E / 1e5) - 1] + SATIR[(Math.floor(N / 1e5) + (zon % 2 ? 0 : 5)) % 20] + ' ' + bes(E) + ' ' + bes(N);
    },
  });

  /* ---------- WGS84 ↔ UTM ↔ MGRS ---------- */
  const BANT = 'CDEFGHJKLMNPQRSTUVWX', SUTUN = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'], SATIR = 'ABCDEFGHJKLMNPQRSTUV';
  const a6 = 6378137, e2 = 0.0066943799901413165, ep2 = e2 / (1 - e2), k0 = 0.9996;
  const M0 = 1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256;
  function utm(lat, lon) {
    const zon = Math.floor((lon + 180) / 6) + 1, p = lat * RAD, l = (lon - (zon * 6 - 183)) * RAD;
    const N = a6 / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep2 * Math.cos(p) ** 2, B = Math.cos(p) * l;
    const M = a6 * (M0 * p - ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p) + ((15 * e2 * e2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));
    const E = k0 * N * (B + ((1 - T + C) * B ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * B ** 5) / 120) + 5e5;
    return [zon, E, k0 * (M + N * Math.tan(p) * ((B * B) / 2 + ((5 - T + 9 * C + 4 * C * C) * B ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * B ** 6) / 720)) + (lat < 0 ? 1e7 : 0)];
  }
  function utmTers(zon, E, N) {
    const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2)), mu = N / k0 / (a6 * M0);
    const p = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) + ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
    const s = 1 - e2 * Math.sin(p) ** 2, N1 = a6 / Math.sqrt(s), T = Math.tan(p) ** 2, C = ep2 * Math.cos(p) ** 2, D = (E - 5e5) / (N1 * k0);
    const lat = p - ((N1 * Math.tan(p) * s ** 1.5) / (a6 * (1 - e2))) * ((D * D) / 2 - ((5 + 3 * T + 10 * C - 4 * C * C - 9 * ep2) * D ** 4) / 24 + ((61 + 90 * T + 298 * C + 45 * T * T - 252 * ep2 - 3 * C * C) * D ** 6) / 720);
    return { lat: lat / RAD, lon: zon * 6 - 183 + (D - ((1 + 2 * T + C) * D ** 3) / 6 + ((5 - 2 * C + 28 * T - 3 * C * C + 8 * ep2 + 24 * T * T) * D ** 5) / 120) / Math.cos(p) / RAD };
  }
  function mgrsDen(zon, bant, sut, sat, r) {
    const i = SUTUN[(zon - 1) % 3].indexOf(sut), n = r.length / 2;
    if (zon < 1 || zon > 60 || i < 0 || r.length % 2 || n < 1 || n > 5) return null;
    const b = Math.pow(10, 5 - n), E = (i + 1) * 1e5 + (+r.slice(0, n) + 0.5) * b, N = ((SATIR.indexOf(sat) + (zon % 2 ? 20 : 15)) % 20) * 1e5 + (+r.slice(n) + 0.5) * b, alt = BANT.indexOf(bant) * 8 - 80;
    if (alt < 0) return null;                                                            // güney yarıküre burada gerekmez
    for (let k = 0; k < 5; k++) { const p = utmTers(zon, E, N + k * 2e6); if (p.lat > alt - 1 && p.lat < alt + 9) return p; }
    return null;
  }

  /* ---------- yer dizini: 95 bin yerleşim. İşçide açılır ve aranır (dışarıdan ad kullanmaz); işçi kurulamazsa sayfada çalışır ---------- */
  function dizinKur() {
    const TUR = ['y1', 'y2', 'y3', 'y4', 'y5', 'y6', 'y7', 'geçit', 'tepe', 'cami', 'otel', 'otogar', 'istasyon', 'üniversite', 'dinlenme'];
    const TAD = ['şehir', 'ilçe', 'köy', 'mahalle', 'mahalle', 'mezra', 'mevki', 'geçit', 'tepe', 'ibadet yeri', 'otel', 'otogar', 'istasyon', 'üniversite', 'dinlenme yeri'];
    const AGIR = [0, 6, 13, 15, 15, 21, 25, 26, 27, 20, 24, 22, 22, 23, 26];
    const YASAK = /askeri|komutan|tugay|tabur|jandarma|karakol|garnizon|nizamiye|muhimmat|cephane|kislasi|lojman|(^| )polis( |$)|cezaevi|hava us|ana us/;
    const CINS = /^(mahalle(si)?|mah|koyu?|mezra(si)?|yayla(si)?|ciftlik|merkez|site(si|ler)?|toki|kisla|baglar|bag|oba|kom|belde(si)?|ilcesi|ili)$/;      // tek başına yer adı sayılmaz
    const IL = ',Adana,Adıyaman,Afyonkarahisar,Ağrı,Amasya,Ankara,Antalya,Artvin,Aydın,Balıkesir,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkâri,Hatay,Isparta,Mersin,İstanbul,İzmir,Kars,Kastamonu,Kayseri,Kırklareli,Kırşehir,Kocaeli,Konya,Kütahya,Malatya,Manisa,Kahramanmaraş,Mardin,Muğla,Muş,Nevşehir,Niğde,Ordu,Rize,Sakarya,Samsun,Siirt,Sinop,Sivas,Tekirdağ,Tokat,Trabzon,Tunceli,Şanlıurfa,Uşak,Van,Yozgat,Zonguldak,Aksaray,Bayburt,Karaman,Kırıkkale,Batman,Şırnak,Bartın,Ardahan,Iğdır,Yalova,Karabük,Kilis,Osmaniye,Düzce'.split(',');
    const sade = (s) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9\n]+/g, ' ');
    const D = [null, null];

    // gzip açıcı (iOS 16.4 öncesinde DecompressionStream yoktur)
    const sisir = (d) => {
      const n = d.length, o = new Uint8Array((d[n - 4] | (d[n - 3] << 8) | (d[n - 2] << 16) | (d[n - 1] << 24)) >>> 0), f = d[3], UB = [], UE = [], GB = [], GE = [];
      for (let i = 0, v = 3; i < 28; i++) { UB[i] = v; UE[i] = i < 8 ? 0 : (i >> 2) - 1; v += 1 << UE[i]; }
      UB[28] = 258; UE[28] = 0;
      for (let i = 0, v = 1; i < 30; i++) { GB[i] = v; GE[i] = i < 4 ? 0 : (i >> 1) - 1; v += 1 << GE[i]; }
      let p = 10, q = 0, bit = 0, nb = 0;
      if (f & 4) p += 2 + d[p] + (d[p + 1] << 8);
      for (const m of [8, 16]) if (f & m) while (d[p++]);
      if (f & 2) p += 2;
      const al = (k) => { while (nb < k) { bit |= d[p++] << nb; nb += 8; } const v = bit & ((1 << k) - 1); bit >>>= k; nb -= k; return v; };
      const agac = (L) => {
        const say = new Uint16Array(16), bas = new Uint16Array(17), sira = new Uint16Array(L.length);
        for (const x of L) if (x) say[x]++;
        for (let i = 1; i < 16; i++) bas[i + 1] = bas[i] + say[i];
        for (let i = 0; i < L.length; i++) if (L[i]) sira[bas[L[i]]++] = i;
        return { say, sira };
      };
      const coz = (a) => {
        for (let kod = 0, ilk = 0, ix = 0, l = 1; l < 16; l++) { kod |= al(1); const c = a.say[l]; if (kod - c < ilk) return a.sira[ix + kod - ilk]; ix += c; ilk = (ilk + c) << 1; kod <<= 1; }
        throw new Error('gzip');
      };
      for (let son = 0; !son;) {
        son = al(1);
        const tur = al(2);
        if (!tur) { bit = nb = 0; const l = d[p] | (d[p + 1] << 8); p += 4; o.set(d.subarray(p, p + l), q); q += l; p += l; continue; }
        const L = [];
        let nl = 288;
        if (tur === 1) for (let i = 0; i < 318; i++) L.push(i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : i < 288 ? 8 : 5);
        else {
          nl = al(5) + 257;
          const nd = al(5) + 1, nc = al(4) + 4, C = new Array(19).fill(0);
          for (let i = 0; i < nc; i++) C[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = al(3);
          for (const a = agac(C); L.length < nl + nd;) { const s = coz(a); if (s < 16) L.push(s); else for (let v = s === 16 ? L[L.length - 1] : 0, k = s === 16 ? 3 + al(2) : s === 17 ? 3 + al(3) : 11 + al(7); k--;) L.push(v); }
        }
        const X = agac(L.slice(0, nl)), Y = agac(L.slice(nl));
        for (;;) {
          const s = coz(X);
          if (s < 256) { o[q++] = s; continue; }
          if (s === 256) break;
          const l = UB[s - 257] + al(UE[s - 257]), t = coz(Y), g = GB[t] + al(GE[t]);
          for (let k = 0; k < l; k++, q++) o[q] = o[q - g];
        }
      }
      return o;
    };
    const gzAc = async (b) => (b[0] !== 31 || b[1] !== 139 ? b : self.DecompressionStream ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new self.DecompressionStream('gzip'))).arrayBuffer()) : sisir(b));

    return {
      // yerleşimler: sayılar kalansız değişken boylu, enlem ve boylam bir öncekinden fark (1e-4 derece)
      async ac(buf) {
        const b = await gzAc(new Uint8Array(buf));
        let p = 0;
        const say = () => { let v = 0, k = 1, x; do { x = b[p++]; v += (x & 127) * k; k *= 128; } while (x > 127); return v; }, yazi = (i, j) => new TextDecoder().decode(b.subarray(i, j)).split('\n');
        const n = say(), boy = [say(), say(), say(), say(), say()], bas = p, adb = bas + boy[0] + boy[1] + boy[2];
        const [turler, ...ilceler] = yazi(adb + boy[3], adb + boy[3] + boy[4]), T = turler.split(' ').map((t) => TUR.indexOf(t)), tur = new Uint8Array(n), yk = new Uint16Array(n);
        for (let i = 0, y = -1; i < n;) { y += say(); const t = T[say()]; for (let c = say(); c--; i++) { yk[i] = y; tur[i] = t; } }
        const dizi = (bs) => { const o = new Int32Array(n); p = bs; for (let i = 0, v = 0; i < n; i++) { const f = say(); o[i] = v += f % 2 ? -(f + 1) / 2 : f / 2; } return o; };
        const la = dizi(bas + boy[0]), lo = dizi(bas + boy[0] + boy[1]), ad = yazi(adb, adb + boy[3]), sa = sade(ad.join('\n')).split('\n');
        const ilce = [''].concat(ilceler).map((s) => { const [a, plaka] = s.split('|'), il = IL[+plaka || 0]; return [a, il, ' ' + sade(a + ' ' + il)]; });
        D[0] = { n, la, lo, tur, yk, ad, sa, ilce, k: 1e-4 };
      },
      // geniş dizin: adı ilkinde bulunmayan yerler (ibadet yeri, otel, istasyon)
      async ac2(buf) {
        const K = JSON.parse(new TextDecoder().decode(await gzAc(new Uint8Array(buf)))).k.filter((k) => TUR.includes(k[1])), I = new Map(), ilce = [];
        const yk = K.map((k) => { const a = k[4] || ''; if (!I.has(a)) { I.set(a, ilce.length); ilce.push([a, '', ' ' + sade(a)]); } return I.get(a); });
        D[1] = { n: K.length, la: K.map((k) => k[2]), lo: K.map((k) => k[3]), tur: K.map((k) => TUR.indexOf(k[1])), yk, ad: K.map((k) => k[0]), sa: sade(K.map((k) => k[0].replace(/\n/g, ' ')).join('\n')).split('\n'), ilce, k: 1e-5 };
      },
      // sıralama: ad ne kadar tutuyor (tam, baştan, sözcük başı, içinde), sonra yerin büyüklüğü (şehir, ilçe, köy …)
      ara(metin, hangi) {
        const d = D[hangi], W = sade(metin).trim().split(' ').filter(Boolean), L = [], out = [];
        if (!d || !W.length || W.join('').length < 2) return out;
        for (let i = 0; i < d.n; i++) {
          const a = d.sa[i];
          let ad = '', tam = true;
          for (const w of W) if (a.includes(w)) ad += (ad ? ' ' : '') + w; else if (!d.ilce[d.yk[i]][2].includes(' ' + w)) { tam = false; break; }
          if (!tam || !ad || YASAK.test(a)) continue;
          const s = a.trim();
          L.push([(s === ad ? 0 : s.startsWith(ad) ? (d.tur[i] < 2 ? 5 : 10) : (' ' + s).includes(' ' + ad) ? 20 : 30) + AGIR[d.tur[i]], i]);
        }
        L.sort((p, q) => p[0] - q[0] || d.ad[p[1]].length - d.ad[q[1]].length || p[1] - q[1]);
        for (const [, i] of L) {
          const lat = d.la[i] * d.k, lon = d.lo[i] * d.k, [ilce, il] = d.ilce[d.yk[i]];
          if (out.some((o) => o.ad === d.ad[i] && Math.abs(o.lat - lat) < 0.02 && Math.abs(o.lon - lon) < 0.02)) continue;          // aynı yer iki türde yazılmış
          out.push({ ad: d.ad[i], tur: TAD[d.tur[i]], ilce, il, lat, lon });
          if (out.length > 29) break;
        }
        const O = W.filter((w) => !CINS.test(w));                                         // "Yeşilköy köyü", "Moda mahallesi" gibi yazılmışsa
        return out.length || O.length === W.length || !O.length ? out : this.ara(O.join(' '), hangi);
      },
      yakin(lat, lon) {
        const d = D[0], kx = Math.cos((lat * Math.PI) / 180);
        let e = -1, eu = 1e9;
        for (let i = 0; i < d.n; i++) {
          if (d.tur[i] > 5) continue;
          const u = Math.hypot((d.lo[i] * d.k - lon) * kx, d.la[i] * d.k - lat);
          if (u < eu && !CINS.test(d.sa[i].trim()) && !YASAK.test(d.sa[i])) { eu = u; e = i; }
        }
        const [ilce, il] = d.ilce[d.yk[e]];
        return { ad: d.ad[e], tur: TAD[d.tur[e]], ilce, il, m: eu * 111195 };
      },
    };
  }
  const DZ = { w: null, ic: null, n: 0, bek: new Map(), ac: {} };
  function dizinIste(is, ...a) {
    if (!DZ.w && !DZ.ic) {
      try {
        const u = URL.createObjectURL(new Blob(['const I=(' + dizinKur + ')();onmessage=async(e)=>{let r=null,h=0;try{r=await I[e.data.is](...e.data.a)}catch(x){h=1}postMessage({n:e.data.n,r,h})}'], { type: 'text/javascript' }));
        DZ.w = new Worker(u);
        DZ.w.onmessage = (e) => { const b = DZ.bek.get(e.data.n); DZ.bek.delete(e.data.n); if (b) (e.data.h ? b[1](hata('sunucu')) : b[0](e.data.r)); };
        DZ.w.onerror = () => { for (const b of DZ.bek.values()) b[1](hata('sunucu')); DZ.bek.clear(); };
      } catch (e) { DZ.w = null; DZ.ic = dizinKur(); }
    }
    if (DZ.ic) return Promise.resolve(DZ.ic[is](...a));
    return new Promise((ok, no) => { DZ.bek.set(++DZ.n, [ok, no]); DZ.w.postMessage({ n: DZ.n, is, a }); });
  }
  // dizini bir kez indir, aç; sonraki oturumlarda cihazdan gelir
  function dizinAc(is, yol) {
    return DZ.ac[is] || (DZ.ac[is] = A.al(A.karoKok + yol, { yer: null, iptal: { oldu: false } }).then((b) => { if (!b) throw hata('sunucu'); return dizinIste(is, b); }).catch((e) => { DZ.ac[is] = null; throw e; }));
  }
})();
