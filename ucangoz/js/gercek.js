/* HİSAR UÇAN GÖZ — gerçek yerin üç boyutlu kuruluşu: arazi, uydu görüntüsü, su, gökyüzü
   Binalar yapi.js, ağaç ve araçlar bitki.js içindedir. Oyun bu dünyayı UG.World gibi kullanır. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const PZ = 16, HUCRE = 32;                                  // arazi parçası = bir z16 karosu; parçanın kenarında 32 yükseklik hücresi

  class GercekDunya extends UG.World {
    constructor(renderer, kalite) {
      super(new THREE.Scene(), renderer, kalite);
      const ana = UG.anaDunya;
      this.gercek = true;
      this.pmrem.dispose(); this.pmrem = ana.pmrem; this.envs = ana.envs;               // gökyüzü yansımaları ortak
      this.koy = null; this.yol = null;
      this.yakin = 0.2;
      this.parcalar = [];
      this.ekler = [];                                                                  // yapi.js ve bitki.js parçaları
    }

    /* ---------- kuruluş ---------- */
    async kur(G, say) {
      say = say || (() => {});
      this.G = G; this.c = G.c; this.ad = G.ad;
      this.half = G.yari; this.sinir = G.yari - 40; this.uzak = G.yari * 3 + 2500;
      UG.WORLD.VEG.tCl.value = UG.tex.map.noise;
      this._lights();
      say(0.05, 'Arazi kuruluyor');
      this._yukseklikKur();
      this._sky();
      this._parcaKur();
      this.pads.us = { x: 0, y: this.heightAt(0, 0), z: 0, r: 3 };
      await U.nefes();
      say(0.25, 'Binalar kuruluyor');
      if (UG.yapiKur) this.yapi = this._ek(await UG.yapiKur(this, G, (o, m) => say(0.25 + o * 0.35, m)));
      say(0.6, 'Ağaçlar ve yollar kuruluyor');
      if (UG.bitkiKur) this.bitki = this._ek(await UG.bitkiKur(this, G, (o, m) => say(0.6 + o * 0.2, m)));
      say(0.8, 'Uydu görüntüsü yerleştiriliyor');
      await this._uyduKur((o, m) => say(0.8 + o * 0.2, m));
      this.setAtmosphere('gunduz');
      say(1, 'Hazır');
      return this;
    }
    _ek(e) { if (e) this.ekler.push(e); return e; }

    /* arazi ızgarası: karo köşelerine oturur; y = 0 kalkış noktasının yüksekliğidir */
    _yukseklikKur() {
      const G = this.G, c = this.c, K = c.karolar(PZ, G.yari);
      let ax = 1e9, ay = 1e9, bx = -1, by = -1;
      for (const [x, y] of K) { ax = Math.min(ax, x); ay = Math.min(ay, y); bx = Math.max(bx, x); by = Math.max(by, y); }
      const nx = (bx - ax + 1) * HUCRE + 1, nz = (by - ay + 1) * HUCRE + 1, adim = c.boy(PZ) / HUCRE;
      const x0 = c.karoX(PZ, ax), z0 = c.karoZ(PZ, ay), v = new Float32Array(nx * nz);
      this.taban = UG.cografya.oku(G.yuk, 0, 0);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = UG.cografya.oku(G.yuk, x0 + i * adim, z0 + j * adim) - this.taban;
      this.I = { nx, nz, adim, x0, z0, v, ax, ay, kx: bx - ax + 1, kz: by - ay + 1 };
    }
    heightAt(x, z) {
      const I = this.I;
      let fx = (x - I.x0) / I.adim, fz = (z - I.z0) / I.adim;
      if (fx < 0) fx = 0; else if (fx > I.nx - 1.0001) fx = I.nx - 1.0001;
      if (fz < 0) fz = 0; else if (fz > I.nz - 1.0001) fz = I.nz - 1.0001;
      const i = fx | 0, j = fz | 0, u = fx - i, w = fz - j, q = j * I.nx + i, v = I.v;
      const a = v[q], b = v[q + 1], c = v[q + I.nx], d = v[q + I.nx + 1];
      return u >= w ? a + (b - a) * u + (d - b) * w : a + (d - c) * u + (c - a) * w;     // ağdaki üçgenlerle aynı bölünme
    }
    suY() { return null; }
    zemin(x, z) { const s = this.suY(x, z), h = this.heightAt(x, z); return s != null && s > h ? s : h; }

    // arazi parçaları: her biri kendi görüntüsünü taşır
    _parcaKur() {
      const I = this.I, V = HUCRE + 1, idx = [];
      for (let j = 0; j < HUCRE; j++) for (let i = 0; i < HUCRE; i++) { const a = j * V + i, b = a + 1, c = a + V, d = c + 1; idx.push(a, c, d, a, d, b); }
      const dizin = new THREE.BufferAttribute(new Uint16Array(idx), 1), boy = this.c.boy(PZ);
      this.toprak = new THREE.Color(0x8a8463);
      for (let kz = 0; kz < I.kz; kz++) for (let kx = 0; kx < I.kx; kx++) {
        const x0 = I.x0 + kx * boy, z0 = I.z0 + kz * boy, P = new Float32Array(V * V * 3), T = new Float32Array(V * V * 2);
        for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
          const q = j * V + i;
          P[q * 3] = i * I.adim; P[q * 3 + 1] = I.v[(kz * HUCRE + j) * I.nx + kx * HUCRE + i]; P[q * 3 + 2] = j * I.adim;
          T[q * 2] = i / HUCRE; T[q * 2 + 1] = 1 - j / HUCRE;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(dizin);
        g.computeVertexNormals(); g.computeBoundingSphere();
        const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, envMapIntensity: 0.5 });
        m.color.copy(U.col(0x8f8a68));
        const mesh = new THREE.Mesh(g, m);
        mesh.position.set(x0, 0, z0); mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.receiveShadow = true;
        this.scene.add(mesh);
        // uydu: parçanın görüntüsü (çatılar da buradan renk alır); uv: ((x - x0) / boy, 1 - (z - z0) / boy)
        this.parcalar.push({ tx: I.ax + kx, ty: I.ay + kz, kx, kz, x0, z0, boy, cx: x0 + boy / 2, cz: z0 + boy / 2, mesh, uydu: { value: null }, uyduVar: { value: 0 }, renkler: null });
      }
    }
    parcaAt(x, z) {
      const I = this.I, b = this.c.boy(PZ), kx = Math.floor((x - I.x0) / b), kz = Math.floor((z - I.z0) / b);
      return kx < 0 || kz < 0 || kx >= I.kx || kz >= I.kz ? null : this.parcalar[kz * I.kx + kx];
    }
    // uydudaki renk (0..255 kırmızı, yeşil, mavi); görüntü yoksa null
    renk(x, z, out) {
      const p = this.parcaAt(x, z);
      if (!p || !p.renkler) return null;
      const n = 64, i = U.clamp(((x - p.x0) / p.boy) * n | 0, 0, n - 1), j = U.clamp(((z - p.z0) / p.boy) * n | 0, 0, n - 1), q = (j * n + i) * 4;
      out[0] = p.renkler[q]; out[1] = p.renkler[q + 1]; out[2] = p.renkler[q + 2];
      return out;
    }
    async _uyduKur(say) {
      const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
      cv.width = cv.height = 64;
      let n = 0;
      await Promise.all(this.parcalar.map(async (p) => {
        const im = await UG.cografya.uydu(PZ, p.tx, p.ty);
        n++;
        if (!im) return;
        g.drawImage(im, 0, 0, 64, 64);
        p.renkler = g.getImageData(0, 0, 64, 64).data;
        const t = new THREE.CanvasTexture(im);
        t.flipY = true; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
        const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(im, 0, 0); t.image = c; t.needsUpdate = true;
        p.uydu.value = t; p.uyduVar.value = 1;
        p.mesh.material.map = t; p.mesh.material.color.setHex(0xffffff); p.mesh.material.needsUpdate = true;
        say(n / this.parcalar.length, 'Uydu görüntüsü yerleştiriliyor');
      }));
    }

    /* ---------- oyunun sorduğu bilgiler: arazi, yapılar ve ağaçlar birlikte ---------- */
    surfaceBelow(x, z, y) {
      let s = this.heightAt(x, z);
      for (const e of this.ekler) if (e.yuzey) { const h = e.yuzey(x, z, y); if (h > s) s = h; }
      return s;
    }
    hit(px, py, pz, rad, out) {
      for (const e of this.ekler) if (e.carp) { const r = e.carp(px, py, pz, rad, out); if (r) return r; }
      return null;
    }
    losBlocked(ax, ay, az, bx, by, bz) {
      if (super.losBlocked(ax, ay, az, bx, by, bz)) return true;
      for (const e of this.ekler) if (e.gorus && e.gorus(ax, ay, az, bx, by, bz)) return true;
      return false;
    }
    // çevrede (r metre) en yüksek nokta: kapı ve uçuş yolu yükseklikleri buna göre seçilir
    enYuksek(x, z, r) {
      let h = Math.max(this.heightAt(x, z), this.heightAt(x + r, z), this.heightAt(x - r, z), this.heightAt(x, z + r), this.heightAt(x, z - r));
      for (const e of this.ekler) if (e.enYuksek) h = Math.max(h, e.enYuksek(x, z, r));
      return h;
    }
    mapCanvas() {
      if (this._map) return this._map;
      const S = 512, cv = document.createElement('canvas'), g = cv.getContext('2d'), k = S / (this.half * 2);
      cv.width = cv.height = S;
      g.fillStyle = '#5c6a4b'; g.fillRect(0, 0, S, S);
      const X = (x) => (x + this.half) * k, Y = (z) => (z + this.half) * k;
      for (const p of this.parcalar) if (p.uydu.value) g.drawImage(p.uydu.value.image, X(p.x0), Y(p.z0), p.boy * k + 0.5, p.boy * k + 0.5);
      g.strokeStyle = 'rgba(240,236,220,0.75)'; g.lineWidth = 1.2;
      for (const y of this.G.yollar) { if (y.sinif === 'path' || y.sinif === 'service') continue; g.beginPath(); for (let i = 0; i < y.p.length; i += 2) g.lineTo(X(y.p[i]), Y(y.p[i + 1])); g.stroke(); }
      this._map = cv;
      return cv;
    }

    setQuality(q) { super.setQuality(q); for (const e of this.ekler) if (e.kalite) e.kalite(this.quality); }
    _apply() { super._apply(); for (const e of this.ekler) if (e.hava) e.hava(this.atmo, this.thermal); }

    update(dt, camera) {
      const V = UG.WORLD.VEG;
      this.time += dt;
      this.sky.position.copy(camera.position);
      this.updateShadow(camera);
      this.skyU.cTime.value = this.time;
      V.uTime.value = this.time; V.cOff.value.set(this.time * 0.0034, this.time * 0.0021);
      if (this.traffic) this.updateTraffic(dt);
      for (const e of this.ekler) if (e.guncelle) e.guncelle(dt, camera);
    }
    // belleği boşalt (başka yere geçerken)
    birak() {
      for (const e of this.ekler) if (e.birak) e.birak();
      for (const p of this.parcalar) if (p.uydu.value) p.uydu.value.dispose();
      this.scene.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      this.scene.userData.bitti = true;
      this.parcalar = []; this.ekler = [];
    }
  }
  UG.GercekDunya = GercekDunya;

  /* yeri kur ve uçulacak dünya yap. o: {lat, lon, ad, yari, ilerleme(oran, metin)} */
  UG.gercekAc = async (o) => {
    const say = o.ilerleme || (() => {}), game = UG.game;
    const G = await UG.cografya.yukle(Object.assign({}, o, { ilerleme: (a, m) => say(a * 0.5, m) }));
    const w = new GercekDunya(UG.renderer, game.world.quality);
    await w.kur(G, (a, m) => say(0.5 + a * 0.5, m));
    const eski = game.world;
    game.sahaSec(w);
    if (eski.gercek) eski.birak();
    return w;
  };
  // eğitim sahasına dön (kurulan yer istenirse bellekte kalır)
  UG.anaSahayaDon = () => { if (UG.game.world !== UG.anaDunya) UG.game.sahaSec(UG.anaDunya); };
})();
