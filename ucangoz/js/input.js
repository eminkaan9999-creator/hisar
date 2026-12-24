/* HİSAR UÇAN GÖZ — kumanda: dokunmatik çubuklar, klavye, oyun kolu */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;

  class Stick {
    constructor(zone) {
      this.zone = zone;
      this.base = zone.querySelector('.stick');
      this.knob = zone.querySelector('.knob');
      this.id = null;
      this.x = 0; this.y = 0;      // -1..1 (y: yukarı +)
      this.ox = 0; this.oy = 0;    // dokunuşun başladığı yer (bölge içi)
      this.R = 56;
      this.used = false;
      const down = (e) => {
        if (this.id !== null) return;
        this.id = e.pointerId;
        try { zone.setPointerCapture(e.pointerId); } catch (err) { /* yok say */ }
        const r = zone.getBoundingClientRect();
        this.R = U.clamp(Math.min(r.width, window.innerHeight) * 0.17, 42, 74);
        const m = this.R + 10;
        this.fix = false;
        if (this.cfg && this.cfg.rel) {             // kumanda görünümü: çubuk yerinde durur, parmak nereye basarsa bassın hareket oradan ölçülür
          const br = this.base.getBoundingClientRect();
          this.R = U.clamp(br.width * 0.42, 40, 64);
          this.ox = e.clientX - r.left;
          this.oy = e.clientY - r.top;
          this.fix = true;
        } else if (this.cfg && this.cfg.float === false) { // sabit çubuk: merkez yerinden oynamaz
          const br = this.base.getBoundingClientRect();
          this.ox = br.left + br.width / 2 - r.left;
          this.oy = br.top + br.height / 2 - r.top;
        } else {
          this.ox = U.clamp(e.clientX - r.left, m, Math.max(m, r.width - m));
          this.oy = U.clamp(e.clientY - r.top, m, Math.max(m, r.height - m));
        }
        if (!this.fix) { this.base.style.left = this.ox + 'px'; this.base.style.top = this.oy + 'px'; }
        this.base.classList.add('on');
        this.used = true;
        this.move(e);
        e.preventDefault();
      };
      const up = (e) => {
        if (e.pointerId !== this.id) return;
        this.id = null;
        this.x = this.y = 0;
        this.knob.style.transform = 'translate(-50%,-50%)';
        this.base.classList.remove('on');
        this.base.style.left = '';
        this.base.style.top = '';
      };
      zone.addEventListener('pointerdown', down);
      zone.addEventListener('pointermove', (e) => { if (e.pointerId === this.id) { this.move(e); e.preventDefault(); } });
      zone.addEventListener('pointerup', up);
      zone.addEventListener('pointercancel', up);
      zone.addEventListener('lostpointercapture', up);
      zone.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    move(e) {
      const r = this.zone.getBoundingClientRect();
      let dx = e.clientX - r.left - this.ox, dy = e.clientY - r.top - this.oy;
      const d = Math.hypot(dx, dy);
      if (d > this.R) { dx *= this.R / d; dy *= this.R / d; }
      this.x = dx / this.R;
      this.y = -dy / this.R;
      this.knob.style.transform = 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px))';
    }
    release() {
      if (this.id !== null) { try { this.zone.releasePointerCapture(this.id); } catch (e) { /* yok say */ } }
      this.id = null; this.x = this.y = 0;
      this.knob.style.transform = 'translate(-50%,-50%)';
      this.base.classList.remove('on');
      this.base.style.left = ''; this.base.style.top = '';
    }
  }

  const shape = (v, dead, expo) => {
    const a = Math.abs(v);
    if (a <= dead) return 0;
    const n = (a - dead) / (1 - dead);
    return Math.sign(v) * (n * (1 - expo) + n * n * n * expo);
  };

  class Input {
    constructor(zoneL, zoneR) {
      this.L = new Stick(zoneL);
      this.R = new Stick(zoneR);
      this.L.cfg = this.R.cfg = this;
      this.float = true;
      this.keys = {};
      this.k = { lx: 0, ly: 0, rx: 0, ry: 0 };
      this.out = { thr: 0, yaw: 0, pitch: 0, roll: 0 };
      this.mode1 = false;        // Mod 1: gaz sağda
      this.sens = 1;
      this.bot = null;           // otomatik pilot (deneme) girdisi
      this.onKey = null;
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        this.keys[e.code] = true;
        if (this.onKey) this.onKey(e);
      });
      window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
      window.addEventListener('blur', () => { this.keys = {}; this.release(); });
    }
    release() { this.L.release(); this.R.release(); }
    // çubukları ekranda verilen değerlere getir (gösterim ve tekrar izleme için; uçuşa etki etmez). null: bırak
    goster(o) {
      if (!o) { this.release(); return; }
      const t = this.mode1 ? [o.yaw, o.pitch, o.roll, o.thr] : [o.yaw, o.thr, o.roll, o.pitch];
      [this.L, this.R].forEach((s, i) => {
        if (s.id !== null) return;
        const r = U.clamp((s.base.clientWidth || 120) * 0.42, 40, 64);
        s.knob.style.transform = 'translate(calc(-50% + ' + (t[i * 2] * r).toFixed(1) + 'px), calc(-50% + ' + (-t[i * 2 + 1] * r).toFixed(1) + 'px))';
      });
    }
    touched() { return this.L.used || this.R.used; }
    held() { return this.L.id !== null || this.R.id !== null; }   // şu anda çubuklardan biri tutuluyor mu

    read(dt) {
      const o = this.out;
      if (this.bot) { o.thr = this.bot.thr; o.yaw = this.bot.yaw; o.pitch = this.bot.pitch; o.roll = this.bot.roll; return o; }
      // klavye (yumuşak geçişli)
      const K = this.keys, k = this.k, a = U.damp(0.09, dt);
      const tx = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), ty = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0);
      const ux = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0), uy = (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0);
      k.lx += (tx - k.lx) * a; k.ly += (ty - k.ly) * a; k.rx += (ux - k.rx) * a; k.ry += (uy - k.ry) * a;
      let lx = this.L.x + k.lx, ly = this.L.y + k.ly, rx = this.R.x + k.rx, ry = this.R.y + k.ry;
      // oyun kolu / gerçek kumanda
      if (!this.noPad) try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : null;
        if (pads) for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (p && p.connected && p.axes && p.axes.length >= 4) {
            lx += p.axes[0]; ly += -p.axes[1]; rx += p.axes[2]; ry += -p.axes[3];
            break;
          }
        }
      } catch (e) { this.noPad = true; /* izin yoksa bir daha deneme */ }
      lx = shape(U.clamp(lx, -1, 1), 0.09, 0.4); ly = shape(U.clamp(ly, -1, 1), 0.11, 0.25);
      rx = shape(U.clamp(rx, -1, 1), 0.07, 0.3); ry = shape(U.clamp(ry, -1, 1), 0.07, 0.3);
      const s = this.sens;
      if (this.mode1) { o.yaw = lx * s; o.pitch = ly; o.roll = rx; o.thr = ry; }
      else { o.yaw = lx * s; o.thr = ly; o.roll = rx; o.pitch = ry; }
      o.yaw = U.clamp(o.yaw, -1, 1);
      return o;
    }
  }

  UG.Input = Input;
})();
