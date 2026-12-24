/* HİSAR UÇAN GÖZ — drone: uçuş fiziği ve uçuş yardımı */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const DEG = Math.PI / 180, G = 9.81;

  // Uçuş yardımı seviyeleri
  const MODES = (UG.MODES = {
    kolay: { ad: 'Kolay', tilt: 31 * DEG, tau: 0.14, yaw: 118 * DEG, up: 7, down: 5, vmax: 16.5, vside: 11, vback: 9, tmax: 2.5, crash: 6.5, side: 5.5, carve: 0.72 },
    spor: { ad: 'Spor', tilt: 50 * DEG, tau: 0.1, yaw: 178 * DEG, up: 9, down: 7.5, tmax: 3.3, crash: 5.5, side: 4.2, carve: 0.3 },
    // kendini düz tutar ama gaz pilotta: akroya geçmeden önceki adım
    denge: { ad: 'Denge', tilt: 55 * DEG, tau: 0.09, yaw: 200 * DEG, tmax: 3.6, crash: 5.2, side: 4, carve: 0.15, gazli: true },
    akro: { ad: 'Akro', rate: 330 * DEG, yaw: 235 * DEG, tau: 0.055, tmax: 3.7, crash: 5, side: 3.6 },
  });
  const K1 = 0.22, K2 = 0.011; // hava direnci

  const _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const _q = new THREE.Quaternion();
  const _up = new THREE.Vector3();
  const _f = new THREE.Vector3();

  class Drone {
    constructor(scene) {
      this.pos = new THREE.Vector3();
      this.vel = new THREE.Vector3();
      this.quat = new THREE.Quaternion();
      this.yaw = 0; this.pitch = 0; this.roll = 0;
      this.yawRate = 0;
      this.rates = new THREE.Vector3();
      this.thrust = 0;       // 0..1 (ses ve pervane için)
      this.landed = true;
      this.mode = 'kolay';
      this.radius = 0.3;
      this.rest = UG.models.REST;   // yerdeyken gövde merkezinin zeminden yüksekliği (m)
      this.agl = 0;
      this.sabitKamera = null; // gövdeye sabit kameranın yukarı açısı (derece); null: askılı kamera
      this.bakis = 0;          // sabit kameranın görüş açısı (derece); 0: varsayılan
      this.arac = null;        // seçili aracın özellikleri (fizik.js); null: keşif dronu, bu dosyadaki fizikle uçar
      this.fiz = null;         // o aracın değişken durumu (motor hızları, batarya…)
      this.hasarDurum = [1, 1, 1, 1];   // her motorun kalan verimi 0..1 (sıra: ön sol, ön sağ, arka sağ, arka sol)
      // ölçümler (pilot ekranı ve karne okur): v toplam gerilim, vh hücre gerilimi, a akım (A), mah harcanan, w güç (W), soc kalan 0..1, gaz 0..1, rpm motor devri
      this.tel = { v: 16.8, vh: 4.2, s: 4, a: 0, mah: 0, w: 0, soc: 1, gaz: 0, rpm: 0, kap: 5000 };
      this.model = UG.models.drone();
      this.spin = 0;
      scene.add(this.model);
    }

    // görünen modeli değiştir (M.drone ile aynı düzende bir grup)
    modelSec(m) {
      const p = this.model.parent;
      m.visible = this.model.visible;
      if (p) { p.remove(this.model); p.add(m); }
      this.model = m;
      this.sync(0);
    }

    reset(x, y, z, yaw, airborne) {
      this.pos.set(x, y, z);
      this.vel.set(0, 0, 0);
      this.yaw = yaw; this.pitch = 0; this.roll = 0; this.yawRate = 0;
      this.rates.set(0, 0, 0);
      _e.set(0, yaw, 0, 'YXZ');
      this.quat.setFromEuler(_e);
      this.landed = !airborne;
      this.thrust = airborne ? 0.4 : 0;
      this.hasarDurum[0] = this.hasarDurum[1] = this.hasarDurum[2] = this.hasarDurum[3] = 1;
      if (this.arac) {
        const f = this.arac.f, w = airborne ? Math.sqrt((f.m * G) / 4 / f.kT) : 0;
        this.fiz = UG.fizik.durum();
        for (let i = 0; i < 4; i++) this.fiz.w[i] = w;
      }
      this.sync();
    }

    // burun yönü (yatay), derece: 0 = kuzey, 90 = doğu
    heading() {
      _f.set(0, 0, -1).applyQuaternion(this.quat);
      let h = Math.atan2(_f.x, -_f.z) / DEG;
      if (h < 0) h += 360;
      return h;
    }
    speed() { return this.vel.length(); }

    /* inp: {thr, yaw, pitch, roll} her biri -1..1
       env: {agl, wind:Vector3|null, lock:boolean} */
    step(dt, inp, env) {
      if (this.arac) { UG.fizik.step(this, dt, inp, env); return; }
      const m = MODES[this.mode] || MODES.kolay;
      if (inp.gaz != null && (m.rate || m.gazli)) { const o = 1 / m.tmax; inp.thr = inp.gaz < o ? inp.gaz / o - 1 : (inp.gaz - o) / (1 - o); }   // gerçek kumandanın gaz çubuğu
      const agl = env.agl;
      this.agl = agl;

      if (this.landed) {
        this.vel.set(0, 0, 0);
        this.pitch += (0 - this.pitch) * U.damp(0.1, dt);
        this.roll += (0 - this.roll) * U.damp(0.1, dt);
        if (this.mode === 'akro') { _e.setFromQuaternion(this.quat, 'YXZ'); this.yaw = _e.y; }
        _e.set(this.pitch, this.yaw, this.roll, 'YXZ');
        this.quat.setFromEuler(_e);
        this.thrust += ((env.lock ? 0 : 0.08) - this.thrust) * U.damp(0.2, dt);
        if (!env.lock && inp.thr > 0.18) { this.landed = false; this.vel.y = 1.4; }
        return;
      }

      let T; // itki ivmesi (m/s²)
      if (this.mode === 'akro') {
        const tr = U.damp(m.tau, dt);
        this.rates.x += (-inp.pitch * m.rate - this.rates.x) * tr;
        this.rates.y += (-inp.yaw * m.yaw - this.rates.y) * tr;
        this.rates.z += (-inp.roll * m.rate - this.rates.z) * tr;
        _e.set(this.rates.x * dt, this.rates.y * dt, this.rates.z * dt, 'XYZ');
        _q.setFromEuler(_e);
        this.quat.multiply(_q).normalize();
        _e.setFromQuaternion(this.quat, 'YXZ');
        this.pitch = _e.x; this.yaw = _e.y; this.roll = _e.z;
        T = inp.thr >= 0 ? G * (1 + inp.thr * (m.tmax - 1)) : G * (1 + inp.thr);
        if (agl > 120) T = Math.min(T, G * 0.8);
        T = Math.max(T, 0.03 * G);
      } else {
        // yön
        this.yawRate += (-inp.yaw * m.yaw - this.yawRate) * U.damp(0.07, dt);
        this.yaw = U.wrapPi(this.yaw + this.yawRate * dt);
        // dönüş yardımı: hız, burnun döndüğü yöne doğru kıvrılır (drone yana savrulmaz)
        const ca = this.yawRate * dt * m.carve, cc = Math.cos(ca), cs = Math.sin(ca);
        const ovx = this.vel.x, ovz = this.vel.z;
        this.vel.x = ovx * cc + ovz * cs;
        this.vel.z = -ovx * cs + ovz * cc;
        const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
        let pc, rc;
        if (this.mode === 'kolay') {
          // çubuk hız ister; bırakınca drone kendi durur
          const vf = -this.vel.x * sy - this.vel.z * cy;
          const vr = this.vel.x * cy - this.vel.z * sy;
          const wantF = inp.pitch >= 0 ? inp.pitch * m.vmax : inp.pitch * m.vback;
          const wantR = inp.roll * m.vside;
          const aMax = G * Math.tan(m.tilt);
          const af = U.clamp((wantF - vf) * 2.3, -aMax, aMax);
          const ar = U.clamp((wantR - vr) * 2.3, -aMax, aMax);
          if (env.wind) {                                   // rüzgârda yerini korusun: hava direncine karşı baştan yatar
            const wv = env.wind, k = K1 + K2 * Math.hypot(this.vel.x - wv.x, this.vel.z - wv.z);
            pc = -Math.atan(U.clamp(af + k * (wv.x * sy + wv.z * cy), -aMax * 1.4, aMax * 1.4) / G);
            rc = -Math.atan(U.clamp(ar - k * (wv.x * cy - wv.z * sy), -aMax * 1.4, aMax * 1.4) / G);
          } else {
          pc = -Math.atan(af / G);
          rc = -Math.atan(ar / G);
          }
        } else {
          pc = -inp.pitch * m.tilt;
          rc = -inp.roll * m.tilt;
          if (env.wind && !m.gazli) {                       // spor: rüzgârın itişi kadar yatar, çubuk bunun üstüne biner
            const wv = env.wind, k = (K1 + K2 * Math.hypot(this.vel.x - wv.x, this.vel.z - wv.z)) / G;
            pc -= Math.atan(k * (wv.x * sy + wv.z * cy)); rc += Math.atan(k * (wv.x * cy - wv.z * sy));
          }
        }
        const ta = U.damp(m.tau, dt);
        this.pitch += (pc - this.pitch) * ta;
        this.roll += (rc - this.roll) * ta;
        _e.set(this.pitch, this.yaw, this.roll, 'YXZ');
        this.quat.setFromEuler(_e);
        if (m.gazli) {                                       // gaz pilotta: orta çubuk asılı kalacak kadar iter
          T = inp.thr >= 0 ? G * (1 + inp.thr * (m.tmax - 1)) : G * (1 + inp.thr);
          if (agl > 120) T = Math.min(T, G * 0.8);
          T = Math.max(T, 0.03 * G);
        } else {
        // irtifa: çubuk tırmanma hızı ister
        let vz = inp.thr >= 0 ? inp.thr * m.up : inp.thr * m.down;
        if (this.mode === 'kolay' && agl < 5 && vz < 0) vz = Math.max(vz, -Math.max(1.1, agl * 0.9)); // yumuşak iniş
        if (agl > 120) vz = Math.min(vz, -(agl - 120) * 0.6);
        const az = U.clamp((vz - this.vel.y) * 5, -8.5, 11);
        _up.set(0, 1, 0).applyQuaternion(this.quat);
        T = U.clamp((G + az) / Math.max(_up.y, 0.5), 0.12 * G, m.tmax * G);
        }
      }

      _up.set(0, 1, 0).applyQuaternion(this.quat);
      const wx = env.wind ? env.wind.x : 0, wz = env.wind ? env.wind.z : 0;
      const rx = this.vel.x - wx, ry = this.vel.y, rz = this.vel.z - wz;
      const sp = Math.sqrt(rx * rx + ry * ry + rz * rz);
      const k = K1 + K2 * sp;
      this.vel.x += (_up.x * T - k * rx) * dt;
      this.vel.y += (_up.y * T - G - k * ry) * dt;
      this.vel.z += (_up.z * T - k * rz) * dt;
      this.pos.x += this.vel.x * dt;
      this.pos.y += this.vel.y * dt;
      this.pos.z += this.vel.z * dt;
      const tn = U.clamp((T / G - 0.1) / (m.tmax - 0.1), 0, 1);
      this.thrust += (tn - this.thrust) * U.damp(0.06, dt);
      // keşif dronunun ölçümleri: 0,9 kg, dört hücreli batarya
      const e = this.tel, guc = 14 + 150 * Math.pow(T / G, 1.5) + 0.05 * sp * sp * sp * 0.4;
      e.w = guc; e.a = guc / e.v; e.mah += (e.a * dt) / 3.6;
      const sg = this.soguk || 0;                            // hava.js: soğuk hava 0..1
      e.soc = Math.max(0, 1 - e.mah / (e.kap * (1 - 0.35 * sg)));
      e.vh = 3.3 + 0.9 * Math.pow(e.soc, 0.75) - e.a * 0.006 * (1 + 1.5 * sg); e.v = e.vh * e.s;
      e.gaz = this.thrust; e.rpm = 3000 + this.thrust * 9000;
    }

    // görsel modeli fiziğe eşitle
    sync(dt) {
      this.model.position.copy(this.pos);
      this.model.quaternion.copy(this.quat);
      const props = this.model.userData.props;
      this.spin += (dt || 0) * (8 + this.thrust * 90);
      for (let i = 0; i < props.length; i++) props[i].rotation.y = this.spin * props[i].userData.dir;
      const fx = this.model.userData.spinFx;
      if (fx) fx(this.landed ? Math.min(this.thrust, 0.1) : Math.max(this.thrust, 0.32));
    }
  }

  UG.Drone = Drone;
})();
