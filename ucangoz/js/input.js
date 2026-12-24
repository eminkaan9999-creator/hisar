/* HİSAR UÇAN GÖZ — girdi: dokunmatik çubuklar, klavye, oyun kolu ve model uçak kumandası
   read(dt) → {thr, yaw, pitch, roll} −1..1, gaz 0..1 (yalnız ortalanmayan gaz çubuğunda ve gazlı kiplerde; yoksa null), gercek (gerçek kumandadan mı).
   Hangi eksenin ne yaptığını kumanda.js söyler (kolTak). Ekrana ya da klavyeye dokununca denetim oraya, kumanda oynayınca kumandaya geçer (kolda). */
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
  // kumanda ekseni → −1..1. k: {i eksen, a en az, o orta, u en çok ucundaki ham değer}; uçlar ters olabilir
  const eksen = (k, e) => {
    const t = (e[k.i] || 0) - k.o, p = k.u - k.o, n = k.a - k.o;
    return U.clamp(t * p > 0 ? t / p : n ? -t / n : 0, -1, 1);
  };
  const AKRO = { sakin: 380, orta: 580, hizli: 1e3 }, AKRO_EKRAN = { sakin: 260, orta: 430, hizli: 430 };      // çubuk sonuna kadar itilince dönüş (derece/sn)
  const YUM = { az: 0.45, orta: 1, cok: 1.6 };                                                                  // çubuk ortasının yumuşaklığı

  class Input {
    constructor(zoneL, zoneR) {
      this.L = new Stick(zoneL);
      this.R = new Stick(zoneR);
      this.L.cfg = this.R.cfg = this;
      this.float = true;
      this.keys = {};
      this.k = { lx: 0, ly: 0, rx: 0, ry: 0 };
      this.out = { thr: 0, yaw: 0, pitch: 0, roll: 0, gaz: null, gercek: false };
      this.mode1 = false;        // Mod 1: gaz sağda
      this.sens = 1;
      this.bot = null;           // otomatik pilot (deneme) girdisi
      this.onKey = null;
      this.kol = null;           // takılı kumandanın tanımı (kumanda.js): {sira, tur, ham, eks: {thr, yaw, pitch, roll}, …}
      this.kolda = false;        // denetim şu anda gerçek kumandada mı
      this.kolV = { thr: 0, yaw: 0, pitch: 0, roll: 0, gaz: 0 };
      this.kolSon = new Float32Array(16);
      this.kaynakDegisti = null; // (kolda) → denetim el değiştirince
      this.tamEkran = false;     // gerçek kumanda kullanıldı: çizili kumanda görünümü gerekmez
      this.kopuk = false;        // kumanda sinyali koptu: çubuklar araca ulaşmıyor (osd.js)
      this.gazBekle = '';        // ham gazda pilottan beklenen: ekranda yazılır
      this.kilit = this.yak = this.tek = false; this.yakYon = 0; this.rthGaz = -1; this.dogus = 0;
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
      this.L.zone.parentNode.classList.toggle('goster', !!o);
      if (!o) { this.release(); return; }
      const t = this.mode1 ? [o.yaw, o.pitch, o.roll, o.thr] : [o.yaw, o.thr, o.roll, o.pitch];
      [this.L, this.R].forEach((s, i) => {
        if (s.id !== null) return;
        const r = U.clamp((s.base.clientWidth || 120) * 0.42, 40, 64);
        s.knob.style.transform = 'translate(calc(-50% + ' + (t[i * 2] * r).toFixed(1) + 'px), calc(-50% + ' + (-t[i * 2 + 1] * r).toFixed(1) + 'px))';
      });
    }
    touched() { return this.L.used || this.R.used || this.kolda; }
    held() { return this.L.id !== null || this.R.id !== null; }   // şu anda çubuklardan biri tutuluyor mu

    /* ---------- gerçek kumanda ---------- */
    // tanım: {sira, tur: 'kol' | 'radyo', ham: gaz ortalanmıyor, eks, oto: çubuk düzeni ayardan}; null: çıkarıldı
    kolTak(tanim) {
      this.kol = tanim;
      if (!tanim) { this._kaynak(false); return; }
      const p = this._pad();
      if (p) for (let i = 0; i < 16; i++) this.kolSon[i] = p.axes[i] || 0;
      this._kolOku();
    }
    _pad() {
      try { const L = navigator.getGamepads(), p = L && L[this.kol.sira]; return p && p.connected ? p : null; } catch (e) { return null; }
    }
    _kaynak(kol) {
      if (this.kolda === kol) return;
      this.kolda = kol;
      this.gazBekle = '';
      if (kol) this.yeniUcus();
      if (this.kaynakDegisti) this.kaynakDegisti(kol);
    }
    _kolOku() {
      const p = this._pad(), K = this.kol, V = this.kolV, e = p && p.axes, s = this.kolSon;
      if (!p) return;
      let oynadi = false;
      for (let i = 0; i < e.length && i < 16; i++) if (Math.abs(e[i] - s[i]) > 0.16) { s[i] = e[i]; oynadi = true; }     // bırakılmış çubuğun titremesi sayılmaz
      if (!oynadi) for (let i = 0; i < p.buttons.length; i++) if (p.buttons[i].pressed) { oynadi = true; break; }
      if (oynadi) this._kaynak(true);
      const t = K.oto && this.mode1;                         // Mod 1: gaz ile ileri-geri çubukları yer değiştirir
      V.yaw = eksen(K.eks.yaw, e); V.roll = eksen(K.eks.roll, e);
      V.thr = eksen(t ? K.eks.pitch : K.eks.thr, e); V.pitch = eksen(t ? K.eks.thr : K.eks.pitch, e);
      if (K.ham) { const g = K.eks.thr; V.gaz = U.clamp(((e[g.i] || 0) - g.a) / (g.u - g.a || 1), 0, 1); }
    }
    // havadayken gaz çubuğu yerini bulana dek araç asılı bekler
    yakala() { this.yak = true; this.yakYon = 0; }
    yeniUcus() { this.kilit = true; this.rthGaz = -1; this.gazBekle = ''; this.yakala(); }
    // ortalanmayan gaz çubuğu: gazlı kiplerde ham gaz, ötekilerde orta nokta = irtifayı koru
    _hamGaz(o, g) {
      const G = UG.game, d = G.drone, m = UG.MODES[d.mode], gazli = !!(m.gazli || m.rate), orta = gazli ? (d.arac ? d.arac.olcu.asiliGaz : 1 / m.tmax) : 0.5, f = g - orta;
      this.gazBekle = '';
      if (G.safeT > this.dogus) this.yeniUcus();             // yeni uçuş ya da geri alma
      this.dogus = G.safeT;
      if (G.rth) {                                           // eve dönerken çubuk olduğu yerde durabilir; oynatınca dönüş durur
        if (this.rthGaz < 0) this.rthGaz = g;
        o.thr = Math.abs(g - this.rthGaz) > 0.12 ? 1 : 0;
        return;
      }
      if (this.rthGaz >= 0) this.yeniUcus();
      if (d.landed) {
        this.yak = false;
        if (this.kilit) {
          if (g > (gazli ? 0.1 : 0.55)) { this.gazBekle = 'ÖNCE GAZI İNDİR'; o.thr = 0; o.gaz = gazli ? 0 : null; return; }
          this.kilit = false;
        }
      } else if (this.yak) {
        this.kilit = false;
        if (!this.yakYon) this.yakYon = f < 0 ? -1 : 1;
        if (Math.abs(f) > 0.05 && f * this.yakYon > 0) { this.gazBekle = 'GAZI ORTAYA GETİR'; o.thr = 0; return; }
        this.yak = false;
      }
      o.thr = f < 0 ? f / orta : f / (1 - orta);
      if (gazli) o.gaz = g; else o.thr = shape(o.thr, 0.06, 0.15);
    }

    read(dt) {
      const o = this.out, s = this.sens, ay = UG.settings || {}, yum = YUM[ay.yumusak] || 1;
      o.gaz = null; o.gercek = false;
      if (this.bot) { o.thr = this.bot.thr; o.yaw = this.bot.yaw; o.pitch = this.bot.pitch; o.roll = this.bot.roll; return o; }
      if (this.kopuk) { o.thr = o.yaw = o.pitch = o.roll = 0; return o; }
      // klavye (yumuşak geçişli)
      const K = this.keys, k = this.k, a = U.damp(0.09, dt);
      const tx = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), ty = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0);
      const ux = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0), uy = (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0);
      k.lx += (tx - k.lx) * a; k.ly += (ty - k.ly) * a; k.rx += (ux - k.rx) * a; k.ry += (uy - k.ry) * a;
      if (this.kol) {
        this.tek = !this.tek;
        if (this.tek) this._kolOku();                        // fizik 120 Hz döner, kumanda 60 Hz okunur
        if (this.kolda && (this.held() || tx || ty || ux || uy)) this._kaynak(false);
      }
      // akroda dönüş hızı ayarı: aracın en çok dönüşüne göre çubuğun payı
      const d = UG.game && UG.game.drone, akro = !!d && d.mode === 'akro', hiz = AKRO[ay.akroHiz] ? ay.akroHiz : 'orta';
      let pay = 1;
      if (akro) pay = !d.arac ? (hiz === 'sakin' ? 0.7 : 1) : Math.min(1, this.kolda ? AKRO[hiz] / Math.min(1e3, d.arac.f.donus) : AKRO_EKRAN[hiz] / Math.min(430, d.arac.f.donus));
      if (this.kolda) {
        const V = this.kolV, R = this.kol.tur === 'radyo', e = akro ? U.clamp((R ? 0.58 : 0.68) * (0.4 + 0.6 * yum), 0, 0.92) : 0.3 * yum, dz = R ? 0.02 : 0.08;
        o.gercek = true;
        o.yaw = U.clamp(shape(V.yaw, R ? 0.025 : 0.09, akro ? e : 0.4 * yum) * s, -1, 1) * pay;
        o.roll = shape(V.roll, dz, e) * pay; o.pitch = shape(V.pitch, dz, e) * pay;
        if (this.kol.ham) this._hamGaz(o, V.gaz); else o.thr = shape(V.thr, 0.11, 0.25 * yum);
        return o;
      }
      const e = 0.3 * yum * (akro && hiz === 'hizli' ? 0.5 : 1);
      const lx = shape(U.clamp(this.L.x + k.lx, -1, 1), 0.09, 0.4 * yum), ly = shape(U.clamp(this.L.y + k.ly, -1, 1), 0.11, 0.25 * yum);
      const rx = shape(U.clamp(this.R.x + k.rx, -1, 1), 0.07, e), ry = shape(U.clamp(this.R.y + k.ry, -1, 1), 0.07, this.mode1 ? 0.3 * yum : e);
      if (this.mode1) { o.yaw = lx * s; o.pitch = ly * pay; o.roll = rx * pay; o.thr = ry; }
      else { o.yaw = lx * s; o.thr = ly; o.roll = rx * pay; o.pitch = ry * pay; }
      o.yaw = U.clamp(o.yaw, -1, 1) * pay;
      return o;
    }
  }

  UG.Input = Input;
})();
