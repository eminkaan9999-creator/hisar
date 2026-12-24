/* HİSAR UÇAN GÖZ — kapalı salon: raflar, yük kapları ve küçük kapılarla dar yerde uçuş. Küçük araçlar için.
   Oyun bu dünyayı UG.World gibi kullanır. x: salonun boyu (−36…36), z: eni (−20…20), taban y = 0. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, T = UG.tex, M = UG.models;
  const X = 36, Z = 20, Y = 8.6, TEPE = 11.2;                    // duvarlar, makas altı, çatı sırtı
  const TURQ = 0x19d3c5, SARI = 0xf2b632, KOYU = 0x2b3238;

  UG.ATMO.salon = {
    ad: 'Kapalı salon', sky: 'sky_sis', kapali: true, dir: [0.16, 1, 0.22], vis: [0.16, 1, 0.22], sun: 0xfff0dc, sunI: 1.6, hemiS: 0xdce8f2, hemiG: 0xc4c2b8, hemiI: 0.7,
    fog: 0x9aa5ab, dens: 0.0035, exp: 0.98, skyB: 0.9, haze: 1, shadow: true, glow: 0.7, night: false, moon: 0, glare: 0,
    waterDeep: 0x101010, waterShallow: 0x101010, spec: 0,
    look: { bloom: 0.2, thr: 2.2, sat: 1.05, con: 0.16, grain: 0.028, sh: [0.97, 1, 1.03], hi: [1.02, 1, 0.98] }, far: 0,
  };

  const tuval = (w, h, ciz) => { const c = document.createElement('canvas'); c.width = w; c.height = h; ciz(c.getContext('2d'), w, h); return c; };
  const doku = (cv, renkli) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (renkli) t.encoding = THREE.sRGBEncoding; return t; };

  class Salon extends UG.World {
    constructor(renderer, kalite) {
      super(new THREE.Scene(), renderer, kalite);
      const ana = UG.anaDunya;
      this.pmrem.dispose(); this.pmrem = ana.pmrem; this.envs = ana.envs;
      this.kapali = true; this.koy = null; this.yol = null;
      this.half = 38; this.sinir = 900; this.uzak = 260;
      this.onizleme = { orbit: true, x: 0, y: 1, z: 2, r: 15, yuk: 5.2 };                // menüdeki kamera duvarların içinde döner
      this.golge = [];                                                                   // tabanda karartılacak yerler
      this.pads.us = { x: -30, y: 0, z: 13, r: 1.5 };
      this.pads.kat = { x: 31, y: 3.2, z: -12, r: 1.5 };
      this._lights();
      this._sky();
      this._malzeme();
      this._kabuk(); this._raflar(); this._alan();
      this._taban();
      this.setAtmosphere('salon');
    }
    heightAt() { return 0; }
    suY() { return null; }
    zemin() { return 0; }
    setAtmosphere() { this.atmoName = 'salon'; this.atmo = UG.ATMO.salon; this._apply(); }   // salonda hava değişmez
    setTraffic() {}
    hitVehicle() { return false; }
    losBlocked(ax, ay, az, bx, by, bz) {
      const o = this._lo || (this._lo = {}), n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.5));
      for (let i = 1; i < n; i++) { const t = i / n; if (this.hit(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, 0.02, o)) return true; }
      return false;
    }

    _malzeme() {
      const sac = tuval(64, 8, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 128 + 110 * Math.max(-1, Math.min(1, Math.sin((x / w) * Math.PI * 4) * 1.8)); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(x, 0, 1, h); } });
      const karton = tuval(128, 128, (g) => {
        g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
        g.fillStyle = 'rgba(120,90,50,0.28)'; g.fillRect(56, 0, 16, 128);
        g.strokeStyle = 'rgba(60,40,20,0.55)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 125, 125);
        g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(84, 78, 32, 24); g.fillStyle = 'rgba(30,30,30,0.7)'; for (let i = 0; i < 4; i++) g.fillRect(88, 82 + i * 5, 24 - i * 4, 2);
      });
      const nm = doku(T.normalFrom(sac, 1.6));
      this.mSac = this._std({ vertexColors: true, roughness: 0.62, metalness: 0.15, normalMap: nm, envMapIntensity: 0.35 });
      this.mCelik = this._std({ vertexColors: true, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.5 });
      this.mDuz = this._std({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.3 });
      this.mKarton = this._std({ vertexColors: true, map: doku(karton, true), roughness: 0.9, envMapIntensity: 0.25 });
      this.mIsik = M.hdr(new THREE.MeshBasicMaterial({ color: U.col(0xfff6e6), toneMapped: false }), 2.6);
      this.mGun = M.hdr(new THREE.MeshBasicMaterial({ color: U.col(0xcfe0ec), toneMapped: false }), 1.35);
      this.mCizgi = this._std({ vertexColors: true, roughness: 0.6, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    }
    _ekle(b, m, golge) { const o = b.mesh(m, false); o.castShadow = golge !== false; o.receiveShadow = true; return this._static(o); }

    /* duvarlar, kolonlar, makaslar, çatı, ışıklar, kapılar */
    _kabuk() {
      const s = new U.Builder(0.9), c = new U.Builder(2), i = new U.Builder(2), gun = new U.Builder(2), y = new U.Builder(2);
      const duvar = (en, boy, x, ym, z, ry, renk) => { const g = new THREE.PlaneGeometry(en, boy); s.add(g, s.mat(x, ym, z, 0, ry), renk); g.dispose(); };
      for (const [ry, d, L] of [[0, -Z, X * 2], [Math.PI, Z, X * 2]]) {
        duvar(L, 1.1, 0, 0.55, d, ry, 0x6f777c); duvar(L, 0.22, 0, 1.21, d, ry, TURQ); duvar(L, 4.2, 0, 3.42, d, ry, 0xc9d0d2); duvar(L, 1.5, 0, 7.85, d, ry, 0xc9d0d2);
        for (let k = -4; k <= 4; k++) { const g = new THREE.PlaneGeometry(6.9, 1.5); gun.add(g, gun.mat(k * 8, 6.3, d + (ry ? -0.02 : 0.02), 0, ry), 0xffffff); g.dispose(); }
      }
      for (const [ry, d] of [[Math.PI / 2, -X], [-Math.PI / 2, X]]) { duvar(Z * 2, 1.1, d, 0.55, 0, ry, 0x6f777c); duvar(Z * 2, 0.22, d, 1.21, 0, ry, TURQ); duvar(Z * 2, TEPE - 1.32, d, (TEPE + 1.32) / 2, 0, ry, 0xc9d0d2); }
      // çatı: iki eğimli saç, aralarında ışıklık
      const egim = Math.atan2(TEPE - Y, Z), boy = Math.hypot(TEPE - Y, Z);
      for (const k of [-1, 1]) {
        const g = new THREE.PlaneGeometry(X * 2, boy); s.add(g, s.mat(0, (Y + TEPE) / 2, k * Z / 2, Math.PI / 2 + k * egim, 0), 0x9ea8ac); g.dispose();
        for (let a = -3; a <= 3; a++) { const h = new THREE.PlaneGeometry(1.5, 9); gun.add(h, gun.mat(a * 10 + 4, (Y + TEPE) / 2 - 0.05, k * Z / 2, Math.PI / 2 + k * egim, 0), 0xffffff); h.dispose(); }
      }
      // kolon ve makaslar
      for (let a = -4; a <= 4; a++) {
        const x = a * 8;
        for (const k of [-1, 1]) {
          const z = k * (Z - 0.25);
          c.box(0.34, Y, 0.04, x, Y / 2, z - k * 0.16, KOYU); c.box(0.34, Y, 0.04, x, Y / 2, z + k * 0.16, KOYU); c.box(0.03, Y, 0.3, x, Y / 2, z, KOYU);
          c.box(0.38, 0.9, 0.42, x, 0.45, z, SARI);
          this.addBox(x - 0.2, x + 0.2, 0, Y, z - 0.25, z + 0.25);
        }
        c.box(0.16, 0.16, Z * 2, x, Y, 0, 0x4a545a);
        for (const k of [-1, 1]) {
          c.box(0.16, 0.16, boy, x, (Y + TEPE) / 2 - 0.1, k * Z / 2, 0x4a545a, 0, 0, k * egim);
          for (let n = 0; n < 5; n++) {
            const z0 = k * (n * 4), z1 = k * (n * 4 + 4), h0 = TEPE - (TEPE - Y) * n / 5 - 0.15, h1 = TEPE - (TEPE - Y) * (n + 1) / 5 - 0.15;
            c.box(0.08, Math.max(0.05, h1 - Y), 0.08, x, (Y + h1) / 2, z1, 0x4a545a);
            const L = Math.hypot(4, h0 - Y); c.box(0.07, 0.07, L, x, (Y + h0) / 2, (z0 + z1) / 2, 0x4a545a, 0, 0, k * Math.atan2(h0 - Y, 4));
          }
        }
      }
      for (let k = -4; k <= 4; k++) if (k) c.box(X * 2, 0.1, 0.1, 0, TEPE - Math.abs(k) * 4 * (TEPE - Y) / Z - 0.12, k * 4, 0x4a545a);
      // asma lambalar
      for (let a = -3; a <= 3; a++) for (const z of [-7.5, 1.5, 12]) {
        const x = a * 9 + 1.5;
        c.box(0.02, 1.0, 0.02, x, Y - 0.2, z, 0x222222); c.box(1.6, 0.12, 0.34, x, Y - 0.74, z, 0x3a4348); i.box(1.5, 0.03, 0.27, x, Y - 0.81, z, 0xffffff);
      }
      // araç kapıları, yazı ve küçük işaretler
      const kapi = (x, ry, no) => {
        const d = x < 0 ? 1 : -1, K = (z) => z;
        for (const z of [7, -8]) {
          if (x > 0 && z < 0) continue;                                                  // doğuda asma kat var
          for (let n = 0; n < 11; n++) y.box(0.06, 0.36, 4.6, x + d * 0.08, 0.2 + n * 0.4, K(z), n % 2 ? 0xb8c0c3 : 0xaab3b7);
          y.box(0.16, 4.7, 0.2, x + d * 0.1, 2.35, z - 2.42, SARI); y.box(0.16, 4.7, 0.2, x + d * 0.1, 2.35, z + 2.42, SARI); y.box(0.2, 0.3, 5.04, x + d * 0.1, 4.7, z, SARI);
          const L = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshStandardMaterial({ map: U.textTexture(String(no++), { w: 128, h: 128, scale: 0.95, color: '#2b3238' }), transparent: true, roughness: 0.9 }));
          L.position.set(x + d * 0.14, 2.6, z); L.rotation.y = ry; this._static(L);
        }
      };
      kapi(-X, Math.PI / 2, 1); kapi(X, -Math.PI / 2, 3);
      const ad = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 2.6), new THREE.MeshStandardMaterial({ map: U.textTexture('HİSAR', { w: 512, h: 128, scale: 0.98, weight: 800, color: '#0f8f86' }), transparent: true, roughness: 0.9, envMapIntensity: 0.3 }));
      ad.position.set(-X + 0.06, 7.3, 0); ad.rotation.y = Math.PI / 2; this._static(ad);
      for (const [x, z, k] of [[-20, -Z, 1], [4, -Z, 1], [-12, Z, -1], [20, Z, -1]]) { y.box(0.3, 0.5, 0.18, x, 1.5, z + k * 0.12, 0xc93a2e); y.box(0.55, 0.55, 0.03, x, 2.5, z + k * 0.05, 0xc93a2e); y.box(0.3, 0.12, 0.05, x, 2.5, z + k * 0.05, 0xffffff); }
      const saca = s.mesh(this.mSac, false); saca.receiveShadow = true; this._static(saca);
      this._ekle(c, this.mCelik, false); this._ekle(y, this.mDuz, false);
      this._static(i.mesh(this.mIsik, false)); this._static(gun.mesh(this.mGun, false));
      this.addBox(-X - 1, X + 1, 0, TEPE, -Z - 1, -Z); this.addBox(-X - 1, X + 1, 0, TEPE, Z, Z + 1);
      this.addBox(-X - 1, -X, 0, TEPE, -Z, Z); this.addBox(X, X + 1, 0, TEPE, -Z, Z);
      this.addBox(-X - 1, X + 1, Y - 0.05, TEPE + 1, -Z - 1, Z + 1);
    }

    /* üç sıra palet rafı; boş gözlerin içinden geçilir */
    _raflar() {
      const c = new U.Builder(2), k = new U.Builder(1), p = new U.Builder(1), r = U.rng(26), KT = [0xb98d5a, 0xc79a66, 0xa87d4c, 0xd2ab7a, 0x8fa3ad];
      const BAY = 2.8, KAT = [0.02, 1.95, 3.85, 5.75], D = 0.55;
      const bos = { '0:3:0': 1, '0:3:1': 1, '0:9:1': 1, '1:5:0': 1, '1:5:1': 1, '1:12:0': 1, '1:12:1': 1, '1:12:2': 1, '2:2:1': 1, '2:8:0': 1, '2:8:1': 1, '2:14:0': 1, '2:14:1': 1 };
      [-16.4, -10.4, -4.4].forEach((z, n) => {
        const x0 = -22, N = 16;
        this.golge.push([x0 - 0.4, x0 + N * BAY + 0.4, z - 0.9, z + 0.9, 0.55]);
        for (let b = 0; b <= N; b++) {
          const x = x0 + b * BAY;
          for (const s of [-1, 1]) c.box(0.1, 6.3, 0.09, x, 3.15, z + s * D, 0x2f5d8a);
          for (let h = 0.5; h < 6; h += 0.95) c.box(0.04, 0.04, D * 2, x, h, z, 0x2f5d8a, 0, 0, (h * 10 | 0) % 2 ? 0.55 : -0.55);
          c.box(0.2, 0.5, 0.16, x, 0.25, z + D + 0.06, SARI);
          this.addBox(x - 0.06, x + 0.06, 0, 6.3, z - D - 0.05, z + D + 0.05);
          if (b === N) break;
          KAT.forEach((h, q) => {
            if (q) { for (const s of [-1, 1]) c.box(BAY - 0.1, 0.12, 0.05, x + BAY / 2, h - 0.06, z + s * D, 0xe07b2c); this.addBox(x, x + BAY, h - 0.12, h, z - D - 0.03, z + D + 0.03); }
            if (bos[n + ':' + b + ':' + q] || r() < 0.12) return;
            const adet = r() < 0.7 ? 2 : 1;                                             // göz başına bir ya da iki palet
            for (let a = 0; a < adet; a++) {
              const px = x + BAY * (adet === 2 ? 0.27 + a * 0.46 : 0.5), w = 1.12, bh = 0.7 + r() * 0.85;
              for (const s of [-0.42, 0, 0.42]) p.box(w, 0.09, 0.1, px, h + 0.05, z + s, 0x9c7a4c);
              p.box(w, 0.025, 1.0, px, h + 0.11, z, 0xb08c5a);
              const renk = KT[(r() * KT.length) | 0], e = 0.96 - r() * 0.08;
              if (r() < 0.55) k.box(e, bh, e, px, h + 0.13 + bh / 2, z, renk, (r() - 0.5) * 0.06, 0.03);
              else for (let u = 0; u < 4; u++) k.box(e / 2 - 0.02, bh / 2 + r() * 0.1, e - 0.03, px + (u % 2 ? 1 : -1) * e / 4, h + 0.13 + bh / 4 + (u > 1 ? bh / 2 : 0), z, renk, 0, 0.05);
              this.addBox(px - 0.56, px + 0.56, h, h + 0.15 + bh, z - 0.52, z + 0.52);
            }
          });
        }
      });
      this._ekle(c, this.mCelik); const ko = this._ekle(k, this.mKarton); ko.geometry.attributes.uv.needsUpdate = true; this._ekle(p, this.mDuz);
    }

    /* açık alan: yük kapları, asma kat, vinç, lastik ve dubalar */
    _alan() {
      const s = new U.Builder(0.55), c = new U.Builder(2), d = new U.Builder(2);
      // iki ucu açık yük kabı: içinden uçulur
      const kap = (x, z, ry, renk, y0) => {
        const L = 12, W = 2.44, H = 2.6, a = Math.cos(ry), b = Math.sin(ry), P = (u, v) => [x + u * a + v * b, z - u * b + v * a];
        const parca = (w, h, dd, u, y, v, col, bl) => { const q = P(u, v); (bl || s).box(w, h, dd, q[0], y0 + y, q[1], col, ry); };
        parca(L, 0.06, W, 0, H - 0.03, 0, renk); parca(L, 0.12, W, 0, 0.06, 0, 0x6b5a44, d);
        for (const k of [-1, 1]) { parca(L, H, 0.05, 0, H / 2, k * (W / 2 - 0.03), renk); for (const e of [-1, 1]) parca(0.14, H, 0.14, e * (L / 2 - 0.07), H / 2, k * (W / 2 - 0.07), renk, c); }
        for (const e of [-1, 1]) parca(0.12, 0.12, W, e * (L / 2 - 0.06), H - 0.06, 0, renk, c);
        const kutu = (u0, u1, v0, v1, h0, h1) => { const q = [P(u0, v0), P(u1, v1)]; this.addBox(Math.min(q[0][0], q[1][0]), Math.max(q[0][0], q[1][0]), y0 + h0, y0 + h1, Math.min(q[0][1], q[1][1]), Math.max(q[0][1], q[1][1])); };
        kutu(-L / 2, L / 2, -W / 2, W / 2, 0, 0.12); kutu(-L / 2, L / 2, -W / 2, W / 2, H - 0.06, H);
        kutu(-L / 2, L / 2, -W / 2, -W / 2 + 0.07, 0, H); kutu(-L / 2, L / 2, W / 2 - 0.07, W / 2, 0, H);
        if (!y0) this.golge.push([Math.min(P(-L / 2, -W / 2)[0], P(L / 2, W / 2)[0]) - 0.3, Math.max(P(-L / 2, -W / 2)[0], P(L / 2, W / 2)[0]) + 0.3, Math.min(P(-L / 2, -W / 2)[1], P(L / 2, W / 2)[1]) - 0.3, Math.max(P(-L / 2, -W / 2)[1], P(L / 2, W / 2)[1]) + 0.3, 0.5]);
      };
      kap(6, 16.6, 0, 0x2e6f8f, 0); kap(7.5, 16.6, 0, 0xb5532f, 2.6); kap(29.5, 8.5, Math.PI / 2, 0x4c7a4a, 0);
      // asma kat: üstüne inilir
      c.box(9, 0.24, 15, 31.5, 3.08, -12.4, 0x8d979b); this.addBox(27, X, 2.96, 3.2, -19.9, -4.9);
      for (const [x, z] of [[27.2, -5.1], [27.2, -12], [27.2, -19], [31.5, -5.1], [35.6, -5.1]]) { c.box(0.2, 3, 0.2, x, 1.5, z, KOYU); this.addBox(x - 0.12, x + 0.12, 0, 3, z - 0.12, z + 0.12); }
      for (let z = -19.4; z < -4.9; z += 1.6) c.box(0.05, 1.05, 0.05, 27.1, 3.72, z, SARI);
      for (let x = 27.1; x < 33; x += 1.6) c.box(0.05, 1.05, 0.05, x, 3.72, -5, SARI);
      for (const h of [3.75, 4.24]) { c.box(0.05, 0.05, 14.5, 27.1, h, -12.2, SARI); c.box(6.2, 0.05, 0.05, 30.1, h, -5, SARI); }
      this.addBox(27.05, 27.15, 3.2, 4.27, -19.5, -4.95); this.addBox(27.05, 33.2, 3.2, 4.27, -5.05, -4.95);
      this.golge.push([27, X, -19.9, -4.9, 0.5]);
      for (let n = 0; n < 13; n++) d.box(0.32, 0.05, 1.1, 33.7 - 0.0, 0.25 + n * 0.23, -1.05 - n * 0.3, 0x59636a, Math.PI / 2);
      // vinç kirişi ve kancası
      c.box(0.5, 0.62, Z * 2 - 1, -9, Y - 0.85, 0, SARI); c.box(1.1, 0.5, 1, -9, Y - 1.2, 9, KOYU); c.box(0.04, 2.6, 0.04, -9, Y - 2.6, 9, 0x20262a); c.box(0.34, 0.5, 0.26, -9, Y - 4.0, 9, SARI);
      this.addBox(-9.3, -8.7, Y - 1.2, Y, -Z, Z); this.addBox(-9.2, -8.8, Y - 4.3, Y - 1.2, 8.8, 9.2);
      // lastik yığınları ve dubalar
      const las = new THREE.TorusGeometry(0.42, 0.17, 8, 18);
      const lastik = (x, z, n) => { for (let i = 0; i < n; i++) d.add(las, d.mat(x + (i % 2) * 0.03, 0.17 + i * 0.32, z, Math.PI / 2), i % 3 === 2 ? 0xe4e7e6 : 0x1d1f20); this.addCyl(x, z, 0, 0.34 + (n - 1) * 0.32, 0.6); this.golge.push([x - 0.7, x + 0.7, z - 0.7, z + 0.7, 0.45]); };
      for (const [x, z, n] of [[-20, 7, 4], [-14.5, 11.5, 5], [-3.5, 6, 4], [2, 10.5, 5], [19, 13, 4], [23.5, 3.5, 5]]) lastik(x, z, n);
      las.dispose();
      for (const [x, z] of [[-31.9, 11.2], [-28.1, 11.2], [-31.9, 14.8], [-28.1, 14.8], [-24, 2.2], [24.2, -7.4], [-24, -7.4], [24.2, -13.4], [-24, -13.4]]) { d.cyl(0.03, 0.17, 0.52, 10, x, 0.29, z, 0xf26a21); d.cyl(0.085, 0.12, 0.1, 10, x, 0.32, z, 0xf4f4f0); d.box(0.42, 0.04, 0.42, x, 0.02, z, 0x22262a); }
      // köşede sandık ve varil
      for (const [x, z, h] of [[-33.6, -17.6, 1.1], [-32.2, -17.9, 0.9], [-33.4, -16.1, 1.3], [33.9, 17.8, 1.2]]) { d.box(1.2, h, 1.2, x, h / 2, z, 0x9b7a4d, 0.08, 0.04); this.addBox(x - 0.65, x + 0.65, 0, h, z - 0.65, z + 0.65); this.golge.push([x - 0.8, x + 0.8, z - 0.8, z + 0.8, 0.5]); }
      for (const [x, z, r] of [[-34.6, -11.6, 0x2e6f8f], [-34.6, -12.5, 0x2e6f8f], [-33.8, -12.1, 0xb5532f]]) { d.cyl(0.3, 0.3, 0.9, 16, x, 0.45, z, r); this.addCyl(x, z, 0, 0.9, 0.32); }
      const km = this._std({ vertexColors: true, roughness: 0.6, metalness: 0.2, normalMap: this.mSac.normalMap, envMapIntensity: 0.35, side: THREE.DoubleSide });
      this._ekle(s, km); this._ekle(c, this.mCelik); this._ekle(d, this.mDuz);
    }

    /* beton taban: duvar ve raf diplerinde koyulaşır, lamba altlarında aydınlanır; üstünde boyalı yol çizgileri */
    _taban() {
      const g = new THREE.PlaneGeometry(X * 2, Z * 2, 144, 80); g.rotateX(-Math.PI / 2);
      const P = g.attributes.position, uv = g.attributes.uv, R = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), z = P.getZ(i);
        let k = 0.72 + 0.28 * U.smoothstep(0, 3.5, Math.min(X - Math.abs(x), Z - Math.abs(z)));
        for (const q of this.golge) { const dx = Math.max(q[0] - x, 0, x - q[1]), dz = Math.max(q[2] - z, 0, z - q[3]), m = Math.hypot(dx, dz); if (m < 2.4) k *= q[4] + (1 - q[4]) * U.smoothstep(0, 2.4, m); }
        k *= 0.95 + 0.1 * U.fbm(x * 0.4, z * 0.4, 3, 5);
        R[i * 3] = k * 0.98; R[i * 3 + 1] = k; R[i * 3 + 2] = k * 1.01;
        uv.setXY(i, x / 5, z / 5);
      }
      g.setAttribute('color', new THREE.BufferAttribute(R, 3));
      const t = new THREE.Mesh(g, this._std({ map: T.map.concrete, color: U.col(0xa3a6a4), vertexColors: true, roughness: 0.46, envMapIntensity: 0.5 }));
      t.receiveShadow = true; this._static(t);
      const c = new U.Builder(2), cz = (x0, z0, x1, z1, w, r) => { const L = Math.hypot(x1 - x0, z1 - z0); c.box(L, 0.004, w, (x0 + x1) / 2, 0.004, (z0 + z1) / 2, r, -Math.atan2(z1 - z0, x1 - x0)); };
      for (const z of [-13.4, -7.4]) for (const s of [-1.7, 1.7]) cz(-23.5, z + s, 24, z + s, 0.1, SARI);
      cz(-34.5, 0.4, 26, 0.4, 0.12, SARI); cz(-34.5, 3.2, 26, 3.2, 0.12, SARI);
      cz(-32, 11, -28, 11, 0.12, 0xe9edec); cz(-32, 15, -28, 15, 0.12, 0xe9edec); cz(-32, 11, -32, 15, 0.12, 0xe9edec); cz(-28, 11, -28, 15, 0.12, 0xe9edec);
      this._ekle(c, this.mCizgi, false);
      const pist = (p, yy) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1.35, 40), new THREE.MeshStandardMaterial({ map: doku(tuval(256, 256, (q) => {
        q.fillStyle = '#1d2a2d'; q.fillRect(0, 0, 256, 256); q.strokeStyle = '#19d3c5'; q.lineWidth = 14; q.beginPath(); q.arc(128, 128, 108, 0, 6.3); q.stroke();
        q.fillStyle = '#e9f5f3'; q.fillRect(82, 74, 20, 108); q.fillRect(154, 74, 20, 108); q.fillRect(100, 118, 56, 20);
      }), true), roughness: 0.7, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, yy + 0.008, p.z); m.receiveShadow = true; this._static(m); };
      pist(this.pads.us, 0); pist(this.pads.kat, 3.2);
    }

    mapCanvas() {
      if (this._map) return this._map;
      const S = 512, k = S / (this.half * 2), A = (v) => (v + this.half) * k;
      this._map = tuval(S, S, (g) => {
        g.fillStyle = '#0b1315'; g.fillRect(0, 0, S, S); g.fillStyle = '#4b575b'; g.fillRect(A(-X), A(-Z), X * 2 * k, Z * 2 * k);
        for (const b of this.boxes) { if (b.y0 > 4 || b.x1 - b.x0 > 60) continue; g.fillStyle = b.y1 > 3 ? '#a9b7bb' : '#7f8f94'; g.fillRect(A(b.x0), A(b.z0), Math.max(1.5, (b.x1 - b.x0) * k), Math.max(1.5, (b.z1 - b.z0) * k)); }
        g.strokeStyle = '#19d3c5'; g.lineWidth = 4; g.strokeRect(A(-X), A(-Z), X * 2 * k, Z * 2 * k);
      });
      return this._map;
    }
    update(dt, camera) { this.time += dt; this.sky.position.copy(camera.position); this.updateShadow(camera); this.skyU.cTime.value = this.time; }
  }

  /* ---------- görevler ---------- */
  const g = (x, z, alt, o) => Object.assign({ t: 'gate', x, z, alt, w: 2.6, h: 2, th: 0.14 }, o || {});
  const hl = (x, z, alt, o) => Object.assign({ t: 'gate', x, z, alt, kind: 'halka', w: 2.2, th: 0.2 }, o || {});
  const ort = { atmo: 'salon', dunya: 'salon', bolum: 'Kapalı salon', hava: { tur: 'acik', ruzgar: { hiz: 0 } } };
  UG.MISSIONS.push(
    Object.assign({
      id: 'p8', cat: 'parkur', ad: 'Salon turu', acik: 'Kapalı salonda küçük kapılardan iki tur. Çemberli küçük araçla uçulur; dokunsan da kolay kırılmaz.', arac: 'cember', laps: 2,
      start: { x: -31, z: 9, alt: 1.6, hdg: 90 },
      steps: [g(-24, 9, 1.6), g(-17.3, 9.2, 1.9), hl(-6, 8.4, 2.4), g(6, 7.6, 2), g(18, 8.4, 1.6), g(24.4, 1.8, 2), g(12, 1.8, 1.7), hl(-2, 1.8, 2.2), g(-16, 1.8, 1.8), g(-28, 2.4, 2.2)],
    }, ort),
    Object.assign({
      id: 'p9', cat: 'parkur', ad: 'Raf arası', acik: 'Rafların arasından ve boş gözlerin içinden geç, yük kabının içinden çık, asma kata in.', arac: 'cember',
      start: { pad: 'us', hdg: 0 },
      steps: [g(-30, 2, 1.6, { hdg: 0 }), g(-26, -7.4, 1.7, { hdg: 90 }), g(-8, -7.4, 1.7, { hdg: 90 }), g(6.4, -7.4, 2.1, { hdg: 90 }), g(18, -7.4, 3.6, { hdg: 90 }), g(24.6, -10.4, 3.4, { hdg: 0 }), g(14, -13.4, 1.8, { hdg: 270 }), g(-8, -13.4, 2.6, { hdg: 270 }),
        g(-26.4, -10.4, 2, { hdg: 180 }), g(-28, 1.8, 2, { hdg: 150 }), g(-13, 6.6, 1.8, { hdg: 100 }), g(-2.4, 16.6, 1.4, { hdg: 90, w: 2, h: 1.8 }), g(14.6, 16.6, 1.4, { hdg: 90, w: 2, h: 1.8 }), g(22, 7, 3, { hdg: 20 }), g(24.6, -6, 4.8, { hdg: 20 }), { t: 'land', pad: 'kat', text: 'Asma kattaki piste in' }],
    }, ort),
    Object.assign({ id: 's7', cat: 'serbest', ad: 'Kapalı salon', acik: 'Hava bozuksa içeride uç: raflar, yük kapları, lastikler. Küçük araçlar için.', free: true, start: { pad: 'us', hdg: 90 }, steps: [] }, ort, { bolum: undefined }));
  UG.MEDALS.p8 = [60, 75, 100]; UG.MEDALS.p9 = [70, 88, 117];

  let salon = null;
  UG.ekle({
    ad: 'salon',
    yerSec(m) {
      const g = UG.game;
      if (m.dunya === 'salon') {
        if (!salon) salon = new Salon(UG.renderer, UG.anaDunya.quality);
        if (g.world !== salon) { g.sahaSec(salon); g.mapRange = 38; }
      } else if (salon && g.world === salon) { UG.anaSahayaDon(); g.mapRange = 160; }
    },
  });
  UG.Salon = Salon;
})();
