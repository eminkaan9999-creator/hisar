/* HİSAR UÇAN GÖZ — oyun: görev akışı, çarpışma, kamera, göstergeler */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, M = UG.models;
  const DEG = Math.PI / 180;
  const GIMBAL = [5, -25, -55, -90];
  const STEP = 1 / 120;
  const ZERO = { thr: 0, yaw: 0, pitch: 0, roll: 0 };
  const DIRS = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];

  /* ---------- eklenti düzeni: hava, pilot ekranı, uçuş okulu, kayıt gibi bölümler oyuna buradan bağlanır ----------
     UG.ekle({ ad, … }) — her eklenti yalnız gerek duyduğu işlevleri yazar:
     kur(game)             oyun ve menü hazır olunca, bir kez
     yerSec(m)             görev önizlenmeden ve başlamadan önce: uçulacak dünya burada değiştirilir (game.sahaSec)
     onizle(m)             menüde görev seçilince
     hazirla(m)            uçuş başlarken, drone yerine konmadan önce (araç, hava seçimi burada uygulanır)
     baslat(m)             uçuş başlayınca (her baştan başlamada)
     menu() duraklat() surdur() bitti(sonuc)
     sonuc(r, el)          sonuç penceresi açılırken; el boş bir kutudur, eklenti içine satır ekleyebilir
     saha(w)               uçulan dünya değişince;  boyut(w, h) ekran boyu değişince
     zaman(dt)             → sayı dönerse oyun o kadar ilerler (0: durur, 0,2: ağır çekim)
     girdi(h, inp)         → nesne dönerse çubukların yerine geçer {thr, yaw, pitch, roll}
     fizik(h, inp)         her fizik adımından sonra (120 Hz)
     carpma(tur, hiz)      → true dönerse çarpışmayı eklenti üstlenir (oyun drone'u geri almaz)
     hud(dt)               uçarken her karede, göstergelerden sonra;  kare(dt) menü dâhil her karede
     cizildi(dt)           görüntü tuvale çizildikten hemen sonra (kayıt için)
     Sırayla çağrılırlar; değer döndüren ilk eklentinin değeri geçerlidir. */
  const EKLER = (UG.ekler = []);
  UG.ekle = (e) => { EKLER.push(e); return e; };
  const cagir = (UG.cagir = (ad, a, b) => {
    for (let i = 0; i < EKLER.length; i++) {
      const f = EKLER[i][ad];
      if (!f) continue;
      const r = f.call(EKLER[i], a, b);
      if (r !== undefined) return r;
    }
  });

  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _up = new THREE.Vector3();
  const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion();

  function dispose(root) {
    root.traverse((o) => {
      if (o.geometry && !o.isSprite && !o.geometry.userData.shared) o.geometry.dispose(); // sprite geometrisi ortaktır
      const m = o.material;
      if (m && !m.userData.shared) { if (m.map && !m.map.__shared) m.map.dispose(); m.dispose(); }
    });
  }

  /* ---------------- göstergeler ---------------- */
  class Hud {
    constructor() {
      const $ = (id) => document.getElementById(id);
      this.root = $('hud'); this.pads = $('pads');
      this.objK = $('objK'); this.objV = $('objV'); this.objChip = $('objChip'); this.objText = $('objText');
      this.tNow = $('tNow'); this.tBest = $('tBest');
      this.bat = $('bat'); this.batV = $('batV');
      this.spdV = $('spdV'); this.gimV = $('gimV'); this.telem = $('telem');
      this.tape = $('tape'); this.compass = $('compass'); this.map = $('map'); this.home = $('btnHome');
      this.wing = $('wing'); this.lock = $('lockRing');
      this.mark = $('mark'); this.markI = this.mark.querySelector('i'); this.markB = this.mark.querySelector('b');
      this.countEl = $('count'); this.toastEl = $('toast'); this.warnEl = $('warn');
      this.staticEl = $('static'); this.sctx = this.staticEl.getContext('2d');
      this.simg = this.sctx.createImageData(96, 54);
      this.cache = {};
      this.toastT = 0;
      this.toastEl.addEventListener('pointerdown', () => { this.toastT = 0; this.toastEl.classList.remove('on'); });
      this.objT = 0;
      this.objText.addEventListener('pointerdown', () => { this.objT = 0; this.objText.classList.add('off'); });
      this.resize();
      // gizliyken ölçülemeyen gösterge (pilot ekranı açıkken şerit ve pusula) görününce kendi boyunu alır
      if (window.ResizeObserver) { const o = new ResizeObserver(() => this.resize()); for (const cv of [this.tape, this.compass, this.map]) o.observe(cv); }
    }
    set(el, key, val) { if (this.cache[key] !== val) { this.cache[key] = val; el.textContent = val; } }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const cv of [this.tape, this.compass, this.map]) {
        const r = cv.getBoundingClientRect();
        const w = Math.round(r.width), h = Math.round(r.height);
        if (w < 4 || h < 4 || (w === cv._w && h === cv._h && dpr === cv._d)) continue;   // gizli ya da boyu değişmedi
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
        cv._w = w; cv._h = h; cv._d = dpr;
      }
    }
    show(on) { this.root.hidden = !on; this.pads.hidden = !on; if (on) this.resize(); }
    toast(text, bad, ms) {
      this.toastEl.textContent = text;
      this.toastEl.classList.toggle('bad', !!bad);
      this.toastEl.classList.add('on');
      this.toastT = ms || 2.2;
    }
    tick(dt) {
      if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.toastEl.classList.remove('on'); }
      if (this.objT > 0) { this.objT -= dt; if (this.objT <= 0) this.objText.classList.add('off'); }
    }
    objective(t) {
      if (this.cache.objText === t) return;
      this.cache.objText = t;
      this.objText.textContent = t;
      this.objText.classList.remove('off');
      this.objT = t ? 6 : 0;
    }
    count(t) { this.set(this.countEl, 'count', t); }
    warn(t) { this.set(this.warnEl, 'warn', t); }
    static(a) {
      a = U.clamp(a, 0, 1);
      if (a < 0.02) { if (this.cache.st !== 0) { this.cache.st = 0; this.staticEl.style.opacity = 0; } return; }
      const d = this.simg.data;
      for (let i = 0; i < d.length; i += 4) { const v = (Math.random() * 255) | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      this.sctx.putImageData(this.simg, 0, 0);
      this.cache.st = a;
      this.staticEl.style.opacity = a.toFixed(2);
    }
    drawTape(agl, target) {
      const cv = this.tape, g = cv.getContext('2d'), w = cv._w, h = cv._h;
      if (!w) return;
      g.setTransform(cv._d, 0, 0, cv._d, 0, 0);
      g.clearRect(0, 0, w, h);
      const x0 = 16, bw = w - x0, top = 15, bh = h - top, mid = top + bh / 2, ppm = bh / 26;
      g.font = '600 11px "Barlow Semi Condensed", "Barlow", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(5,9,11,0.55)'; g.fillRect(x0, 0, bw, top);
      g.fillStyle = '#e9f5f3'; g.fillText('İRTİFA', x0 + 5, 8);
      g.fillStyle = 'rgba(5,9,11,0.42)';
      g.fillRect(x0, top, bw, bh);
      g.save();
      g.beginPath(); g.rect(x0, top, bw, bh); g.clip();
      const y0 = mid + agl * ppm; // yer çizgisi
      if (y0 < h) {
        g.fillStyle = 'rgba(255,181,71,0.22)'; g.fillRect(x0, y0, bw, h - y0);
        g.strokeStyle = '#ffb547'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(w, y0); g.stroke();
      }
      g.strokeStyle = 'rgba(233,245,243,0.85)'; g.fillStyle = 'rgba(233,245,243,0.92)';
      g.textAlign = 'right'; g.lineWidth = 1;
      const lo = Math.max(0, Math.floor(agl - 15)), hi = Math.ceil(agl + 15);
      for (let m = lo; m <= hi; m++) {
        const y = mid - (m - agl) * ppm;
        if (m % 5 === 0) {
          g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + 11, y); g.stroke();
          if (Math.abs(y - mid) > 21) g.fillText(String(m), w - 6, y);
        } else { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + 5, y); g.stroke(); }
      }
      g.restore();
      // hedef irtifa işareti
      if (target != null) {
        let y = mid - (target - agl) * ppm;
        const out = y < top + 7 || y > h - 7;
        y = U.clamp(y, top + 7, h - 7);
        g.fillStyle = '#19d3c5';
        g.beginPath();
        if (out) { const s = y < mid ? -1 : 1; g.moveTo(8, y + s * 6); g.lineTo(2, y - s * 4); g.lineTo(14, y - s * 4); }
        else { g.moveTo(15, y); g.lineTo(3, y - 7); g.lineTo(3, y + 7); }
        g.closePath(); g.fill();
      }
      // değer kutusu
      g.fillStyle = '#05090b'; g.strokeStyle = '#19d3c5'; g.lineWidth = 2;
      g.beginPath(); g.rect(x0 - 4, mid - 16, bw + 3, 32); g.fill(); g.stroke();
      g.fillStyle = '#e9f5f3'; g.textAlign = 'center';
      g.font = '800 25px "Big Shoulders Display", "Barlow Condensed", "Arial Narrow", sans-serif';
      const val = agl < 9.95 ? Math.max(0, agl).toFixed(1) : String(Math.round(agl));
      g.fillText(val, x0 + bw / 2 - 4, mid + 1.5);
      g.font = '600 10px "Barlow Semi Condensed", sans-serif'; g.fillStyle = '#8ea8aa';
      g.fillText('m', w - 7, mid + 6);
    }
    // canlı harita: drone ortada, burnu yukarı bakar; ev ve hedefler işaretli
    drawMap(G) {
      const cv = this.map, w = cv._w;
      if (!w) return;
      const c = cv.getContext('2d'), R = w / 2, d = G.drone, W = G.world, img = W.mapCanvas();
      const range = G.mapRange, k = (R - 1) / range, mpp = (W.half * 2) / img.width;
      const cs = Math.cos(d.yaw), sn = Math.sin(d.yaw), dx = d.pos.x, dz = d.pos.z;
      c.setTransform(cv._d, 0, 0, cv._d, 0, 0);
      c.clearRect(0, 0, w, w);
      c.save();
      c.beginPath(); c.arc(R, R, R - 1, 0, 6.2832); c.clip();
      c.fillStyle = '#0b1315'; c.fillRect(0, 0, w, w);
      c.translate(R, R); c.rotate(d.yaw); c.scale(k * mpp, k * mpp);
      c.imageSmoothingEnabled = true;
      c.drawImage(img, -(dx + W.half) / mpp, -(dz + W.half) / mpp);
      c.restore();
      c.save();
      c.beginPath(); c.arc(R, R, R - 1, 0, 6.2832); c.clip();
      if (G.thermal || W.atmo.night) { c.fillStyle = 'rgba(4,10,14,0.38)'; c.fillRect(0, 0, w, w); }
      // dünya noktasını haritaya taşı; dışarıda kalırsa kenara yapıştır
      const P = (x, z, o) => {
        const ex = x - dx, ez = z - dz;
        let rx = (ex * cs - ez * sn) * k, ry = (ex * sn + ez * cs) * k;
        const l = Math.hypot(rx, ry), m = R - 7;
        o.out = l > m;
        if (o.out) { rx *= m / l; ry *= m / l; }
        o.x = R + rx; o.y = R + ry;
        return o;
      };
      const q = this._mp || (this._mp = {});
      // yoldaki araçlar
      const T = W.traffic;
      if (T && T.on) { c.fillStyle = 'rgba(233,245,243,0.85)'; for (const car of T.cars) { if (car.state === 'gone') continue; P(car.x, car.z, q); if (!q.out) c.fillRect(q.x - 1.5, q.y - 1.5, 3, 3); } }
      // hedefler
      const o = G.seq[G.cur];
      const mark = (x, z, main) => {
        P(x, z, q);
        const s = main ? 5 : 3.2;
        c.beginPath(); c.moveTo(q.x, q.y - s); c.lineTo(q.x + s, q.y); c.lineTo(q.x, q.y + s); c.lineTo(q.x - s, q.y); c.closePath();
        c.fillStyle = main ? '#19d3c5' : 'rgba(25,211,197,0.5)'; c.fill();
        if (main) { c.strokeStyle = '#05090b'; c.lineWidth = 1.2; c.stroke(); }
      };
      if (o) {
        if (o.t === 'tag') { for (let i = G.cur; i < G.seq.length && G.seq[i].t === 'tag'; i++) if (!G.seq[i].done) mark(G.seq[i].c.x, G.seq[i].c.z, true); }
        else { const nx = G.seq[G.cur + 1]; if (nx && nx.t !== 'tag') mark(nx.c.x, nx.c.z, false); mark(o.c.x, o.c.z, true); }
      }
      // ev
      P(G.home.x, G.home.z, q);
      c.fillStyle = '#ffffff'; c.strokeStyle = '#05090b'; c.lineWidth = 1.2;
      c.beginPath(); c.arc(q.x, q.y, 5.2, 0, 6.2832); c.fill(); c.stroke();
      c.fillStyle = '#05090b'; c.font = '800 8px "Barlow Semi Condensed", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('E', q.x, q.y + 0.6);
      c.restore();
      // drone oku
      c.fillStyle = '#19d3c5'; c.strokeStyle = '#05090b'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(R, R - 8); c.lineTo(R + 5.6, R + 6); c.lineTo(R, R + 2.6); c.lineTo(R - 5.6, R + 6); c.closePath(); c.fill(); c.stroke();
      // çerçeve, kuzey işareti, ölçek
      c.strokeStyle = 'rgba(233,245,243,0.6)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(R, R, R - 1, 0, 6.2832); c.stroke();
      const nx = R + sn * (R - 8), ny = R - cs * (R - 8);
      c.fillStyle = '#05090b'; c.beginPath(); c.arc(nx, ny, 6.2, 0, 6.2832); c.fill();
      c.fillStyle = '#ffb547'; c.font = '800 9px "Barlow Semi Condensed", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('K', nx, ny + 0.6);
      c.font = '600 9px "Barlow Semi Condensed", Arial, sans-serif'; c.fillStyle = 'rgba(233,245,243,0.92)';
      c.strokeStyle = 'rgba(5,9,11,0.8)'; c.lineWidth = 2.4;
      const lbl = range + ' m';
      c.strokeText(lbl, R, w - 11); c.fillText(lbl, R, w - 11);
    }
    drawCompass(hdg, bearing) {
      const cv = this.compass, g = cv.getContext('2d'), w = cv._w, h = cv._h;
      if (!w) return;
      g.setTransform(cv._d, 0, 0, cv._d, 0, 0);
      g.clearRect(0, 0, w, h);
      const ppd = w / 110, mid = w / 2;
      g.fillStyle = 'rgba(5,9,11,0.42)'; g.fillRect(0, 6, w, h - 6);
      g.strokeStyle = 'rgba(233,245,243,0.8)'; g.fillStyle = '#e9f5f3'; g.lineWidth = 1;
      g.font = '600 12px "Barlow Semi Condensed", "Barlow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const start = Math.floor((hdg - 60) / 15) * 15;
      for (let a = start; a <= hdg + 60; a += 15) {
        const x = mid + (a - hdg) * ppd;
        if (x < 2 || x > w - 2) continue;
        const n = ((a % 360) + 360) % 360;
        if (n % 45 === 0) { g.fillStyle = n === 0 ? '#19d3c5' : '#e9f5f3'; g.fillText(DIRS[n / 45], x, h - 10); }
        else { g.beginPath(); g.moveTo(x, h - 14); g.lineTo(x, h - 7); g.stroke(); }
      }
      if (bearing != null) {
        let d = U.wrapPi((bearing - hdg) * DEG) / DEG;
        const x = U.clamp(mid + d * ppd, 6, w - 6);
        g.fillStyle = '#19d3c5'; g.beginPath(); g.moveTo(x, 7); g.lineTo(x - 5, 0); g.lineTo(x + 5, 0); g.closePath(); g.fill();
      }
      g.fillStyle = '#e9f5f3'; g.beginPath(); g.moveTo(mid, 12); g.lineTo(mid - 4, 6); g.lineTo(mid + 4, 6); g.closePath(); g.fill();
    }
  }

  /* ---------------- oyun ---------------- */
  class Game {
    constructor(o) {
      Object.assign(this, o); // renderer, scene, camera, world, drone, input, sound, app, settings
      this.hud = new Hud();
      this.state = 'menu';
      this.stage = new THREE.Group();
      this.scene.add(this.stage);
      this.shadow = M.shadow();
      this.scene.add(this.shadow);
      this.objs = []; this.gates = []; this.seq = [];
      this.cur = 0; this.time = 0; this.acc = 0;
      this.prev = new THREE.Vector3();
      this.camPos = new THREE.Vector3(); this.camSnap = true;
      this.env = { agl: 0, wind: null, lock: false };
      this.hitOut = { nx: 0, ny: 0, nz: 0, depth: 0, kind: '' };
      this.botOut = { thr: 0, yaw: 0, pitch: 0, roll: 0 };
      this.bot = false;
      this.view = 'fpv'; this.gim = 0; this.thermal = false;
      this.gimA = 5; this.gimT = 5; this.zoom = 1; this.zoomT = 1; this.home = new THREE.Vector3();
      this.cp = { x: 0, y: 0, z: 0, yaw: 0, air: true };
      this.trail = [];
      this.pvU = 0; this.pv = null;
      this.onFinish = null; this.onPause = null;
      this.fov = 0; this.shake = 0; this.safeT = 0;
      this.W = 1; this.H = 1;
      this.fx = { cam: 0.3, glitch: 0, cut: true, goruntu: 'hd', damla: 0, buz: 0 };   // kamera görünümüne giden değerler (damla, buz: mercekteki yağmur ve kırağı 0..1)
      this.baglanti = 0; this.sinirK = 0;
      this.mapRange = 160; this.mapN = 0;
      this.rth = null; this.movers = [];
    }

    resize(w, h) {
      this.W = w; this.H = h; this.mapN = 0;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.fov = 0;
      this._viewOffset();
      this.camera.updateProjectionMatrix();
      if (this.hangarOn) this._hangarFov();
      this.hud.resize();
      cagir('boyut', w, h);
    }
    // uçulan dünyayı değiştir: drone, görev nesneleri ve gölge yeni sahneye taşınır
    sahaSec(w) {
      if (this.world === w) return;
      const c = this.camera;
      this.world = w; UG.world = w;
      this.scene = w.scene;
      w.scene.add(this.stage, this.shadow, this.drone.model);
      this.stageOf = null;
      c.near = w.yakin || 0.08; c.far = w.uzak || 3200;
      c.updateProjectionMatrix();
      this.fx.cut = true; this.mapN = 0;
      if (this.onSaha) this.onSaha(w);
      cagir('saha', w);
    }
    _viewOffset() {
      const c = this.camera;
      if (this.state === 'menu' && !this.hangarOn) {
        if (this.W >= this.H) c.setViewOffset(this.W, this.H, -this.W * 0.2, 0, this.W, this.H);
        else c.setViewOffset(this.W, this.H, 0, -this.H * 0.24, this.W, this.H);
      } else c.clearViewOffset();
    }

    /* ---------- sahne kurulumu ---------- */
    buildStage(m) {
      const w = this.world;
      while (this.stage.children.length) { const c = this.stage.children[0]; this.stage.remove(c); dispose(c); }
      this.objs = []; this.gates = [];
      const st = m.start, steps = m.steps;
      let gi = 0;
      steps.forEach((s, i) => {
        const o = { t: s.t, step: s };
        if (s.t === 'gate') {
          const ground = w.zemin(s.x, s.z);
          o.c = new THREE.Vector3(s.x, ground + s.alt, s.z);
          const hdg = UG.gateHdg(m, i, w);
          const h = hdg * DEG;
          o.hdg = hdg;
          o.n = new THREE.Vector3(Math.sin(h), 0, -Math.cos(h));
          o.r = new THREE.Vector3(Math.cos(h), 0, Math.sin(h));
          o.kind = s.kind || 'kare';
          const gw = s.w || 7, gh = s.h || 5.5;
          o.hw = gw / 2; o.hh = o.kind === 'halka' ? gw / 2 : gh / 2;
          o.th = s.th || (s.ince ? 0.25 : o.kind === 'halka' ? 0.76 : 0.5);
          o.num = ++gi;
          o.obj = M.gate({ kind: o.kind, w: gw, h: gh, t: o.th }, s.alt, s.lbl || String(o.num));
          o.obj.position.copy(o.c);
          o.obj.rotation.y = -h;
          this.gates.push(o);
        } else if (s.t === 'hover') {
          const ground = w.zemin(s.x, s.z);
          o.c = new THREE.Vector3(s.x, ground + s.alt, s.z);
          o.r = s.r; o.hold = s.hold; o.acc = 0;
          o.obj = M.hoverZone(s.r, s.alt, Math.round(s.alt) + ' m');
          o.obj.position.copy(o.c);
        } else if (s.t === 'land') {
          const p = w.pads[s.pad];
          o.pad = p;
          o.c = new THREE.Vector3(p.x, p.y + 0.4, p.z);
          o.obj = M.padBeam(p.r);
          o.obj.position.set(p.x, p.y, p.z);
        } else if (s.t === 'tag' && s.move) {
          // hareketli hedef: yolda ilerleyen araç
          o.c = new THREE.Vector3(); o.vel = new THREE.Vector3();
          o.name = M.targetNames[s.kind] || 'Hedef';
          o.prog = 0; o.done = false; o.hold = s.hold || 5;
          o.move = { s0: s.move.f * w.yolBoyu + (s.move.back || 0), back: s.move.back || 0, v0: s.move.v || 7, s: 0, v: 0 };
          o.move.s = o.move.s0;
          o.obj = new THREE.Group();
          o.body = new THREE.Group();
          const v = M.vehicle(s.kind);
          v.castShadow = true; v.receiveShadow = true;
          o.lights = M.carLights(s.kind);
          o.body.add(v, o.lights);
          o.mark = M.tagMark();
          o.mark.visible = false;
          o.obj.add(o.body, o.mark);
        } else if (s.t === 'tag') {
          const ground = w.heightAt(s.x, s.z);
          o.c = new THREE.Vector3(s.x, ground + 1.6, s.z);
          o.name = M.targetNames[s.kind] || 'Hedef';
          o.prog = 0; o.done = false; o.hold = s.hold || 0;
          o.obj = new THREE.Group();
          const v = M.vehicle(s.kind);
          v.rotation.y = -s.hdg * DEG;
          const tilt = new THREE.Group(); // aracı yamaca yatır
          const e = 3, nx = w.heightAt(s.x - e, s.z) - w.heightAt(s.x + e, s.z), nz = w.heightAt(s.x, s.z - e) - w.heightAt(s.x, s.z + e);
          tilt.quaternion.setFromUnitVectors(_up.set(0, 1, 0), _a.set(nx, 2 * e, nz).normalize());
          tilt.add(v);
          o.obj.add(tilt);
          o.mark = M.tagMark();
          o.mark.position.y = 6.5;
          o.mark.visible = false;
          o.obj.add(o.mark);
          o.obj.position.set(s.x, ground, s.z);
        }
        this.stage.add(o.obj);
        this.objs.push(o);
      });
      w.registerHot(M.hotMaterial());
      this.movers = this.objs.filter((o) => o.move);
      this._moveTargets(0);
      // sıra: turlu parkurda kapılar tekrar eder
      this.seq = [];
      const laps = m.laps || 1;
      for (let l = 0; l < laps; l++) for (const o of this.objs) this.seq.push(o);
      this.stageOf = m.id;
      // menü önizleme yolu
      const pts = [];
      for (const o of this.objs) if (o.t === 'gate' || o.t === 'hover') pts.push(o.c.clone().setY(o.c.y + 1));
      if (pts.length >= 4) {
        const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
        curve.arcLengthDivisions = 400;
        this.pv = { curve, len: curve.getLength() };
      } else {
        let fx = 0, fz = 0, n = 0;
        for (const o of this.objs) { fx += o.c.x; fz += o.c.z; n++; }
        if (!n) { fx = st.pad ? w.pads[st.pad].x : st.x; fz = st.pad ? w.pads[st.pad].z : st.z; n = 1; }
        fx /= n; fz /= n;
        let rad = 90;
        for (const o of this.objs) rad = Math.max(rad, Math.hypot(o.c.x - fx, o.c.z - fz) * 0.9 + 60);
        this.pv = { orbit: true, x: fx, z: fz, r: Math.min(rad, 330), y: w.heightAt(fx, fz) };
      }
      if (w.kapali) { if (!m.steps.length) this.pv = Object.assign({}, w.onizleme); for (const o of this.gates) o.obj.userData.beam.scale.setScalar(0); }   // salon: kamera içeride kalır, ışık sütunu çatıyı delmesin
      this.pvU = 0;
    }

    // konvoy: yol boyunca üsse doğru ilerler, köyde yavaşlar, üs girişinde durur
    _moveTargets(dt) {
      if (!this.movers.length) return;
      const w = this.world, run = dt > 0 && this.running && this.state !== 'menu', V = w.koy, ps = this._pose || (this._pose = {});
      for (const o of this.movers) {
        const mv = o.move;
        if (run) {
          let vt = mv.v0;
          if (V && Math.hypot(o.c.x - V.x, o.c.z - V.z) < V.r + 18) vt = Math.min(vt, 5);
          vt = Math.min(vt, Math.max(0, (mv.s - 24 - mv.back) * 0.4));
          mv.v += U.clamp(vt - mv.v, -5 * dt, 2 * dt);
          mv.s -= mv.v * dt;
        }
        w.roadPose(mv.s, -1.65, ps);
        const y = w.seat(o.body, ps.x, ps.z, -ps.tx, -ps.tz);
        o.c.set(ps.x, y + 1.6, ps.z);
        o.vel.set(-ps.tx * mv.v, 0, -ps.tz * mv.v);
        o.mark.position.set(ps.x, y + 6.5, ps.z);
        o.lights.visible = w.atmo.night && !w.thermal;
      }
    }

    preview(m) {
      cagir('yerSec', m);
      this.mission = m;
      this.state = 'menu';
      this.fx.cut = true; this.fx.glitch = 0;
      this.world.setTraffic(!m.konvoy);
      this.buildStage(m);
      this.world.setThermal(false);
      this.app.classList.remove('termal');
      this.world.setAtmosphere(m.atmo);
      this.cur = 0;
      this._visuals();
      this.drone.model.visible = false;
      this.shadow.visible = false;
      this.camSnap = true;
      this._viewOffset();
      this.camera.fov = 62; this.fov = 62;
      this.camera.updateProjectionMatrix();
      cagir('onizle', m);
    }

    start(m) {
      cagir('yerSec', m);
      const w = this.world, d = this.drone, s = m.start;
      this.mission = m;
      cagir('hazirla', m);
      if (this.stageOf !== m.id) this.buildStage(m);
      this.introT = 3.4;   // açılış çekimi: kamera önce drone'u yakından gösterir
      for (const o of this.objs) { if (o.t === 'tag') { o.prog = 0; o.done = false; o.mark.visible = false; } if (o.t === 'hover') o.acc = 0; if (o.move) { o.move.s = o.move.s0; o.move.v = 0; } }
      this._rthEnd();
      w.setTraffic(!m.konvoy);
      w.setAtmosphere(m.atmo);
      this.setThermal(false);
      d.mode = this.modu();
      const yaw = -s.hdg * DEG;
      if (s.pad) {
        const p = w.pads[s.pad];
        d.reset(p.x, p.y + d.rest, p.z, yaw, false);
        this.cp = { x: p.x, y: p.y + d.rest, z: p.z, yaw, air: false };
        this.state = 'fly'; this.running = false; this.countT = 0;
      } else {
        const y = w.zemin(s.x, s.z) + s.alt;
        d.reset(s.x, y, s.z, yaw, true);
        this.cp = { x: s.x, y, z: s.z, yaw, air: true };
        this.state = 'count'; this.running = false; this.countT = 3.3; this.countN = 4;
      }
      this.cur = 0; this.time = 0; this.acc = 0; this.crashes = 0; this.goT = 0; this.doneT = 0;
      this.batLeft = m.battery || 0; this.batWarned = false; this.running = false;
      this._moveTargets(0);
      this.fx.cut = true; this.fx.glitch = 0;
      this.trail = []; this.trailT = 0; this.safeT = 0.5; this.shake = 0; this.signal = 0;
      this.view = this.settings.cam;
      this.gim = m.cat === 'gorev' ? 1 : 0;
      this.gimT = this.gimA = GIMBAL[this.gim]; this.zoom = this.zoomT = 1;
      this.home.copy(this.drone.pos);
      this.camSnap = true;
      this.result = null;
      const types = {};
      for (const o of this.objs) types[o.t] = 1;
      this.kind = m.free ? 'serbest' : types.tag ? 'hedef' : types.hover ? 'adim' : types.gate ? 'kapi' : 'inis';
      this.nGates = this.seq.filter((o) => o.t === 'gate').length;
      this.nTags = this.objs.filter((o) => o.t === 'tag').length;
      this.nLands = this.objs.filter((o) => o.t === 'land').length;
      const best = (U.store.load().best || {})[m.id];
      this.best = best ? best.t : null;
      this.app.classList.remove('is-menu');
      this._viewOffset();
      this.camera.updateProjectionMatrix();
      const h = this.hud;
      h.show(true);
      h.cache = {};
      h.objChip.hidden = !!m.free;
      h.bat.hidden = !m.battery;
      h.tBest.textContent = this.best != null ? 'En iyi ' + U.fmtTime(this.best) : '';
      h.count(''); h.warn(''); h.static(0);
      document.getElementById('btnTherm').hidden = !(m.cat === 'gorev' || m.free);
      document.getElementById('btnReset').hidden = false;
      h.home.hidden = !!w.kapali;
      h.gimV.textContent = GIMBAL[this.gim] + '°';
      h.pads.classList.remove('used');
      this.input.L.used = this.input.R.used = false;
      this.input.release();
      this._visuals();
      this._objText();
      this.hintT = s.pad ? 2.5 : 0; // kalkmazsa kısa bir hatırlatma göster
      cagir('baslat', m);
    }
    // uçuş yardımı: görev belirliyorsa onunki, yoksa ayardaki
    modu() { const k = this.mission && this.mission.mod; return UG.MODES[k] ? k : this.settings.mode; }

    restart() { if (this.mission) this.start(this.mission); }

    toMenu() {
      this._rthEnd();
      this.state = 'menu';
      this.hud.show(false);
      this.hud.static(0);
      this.app.classList.add('is-menu');
      this.setThermal(false);
      this.input.release();
      this.sound.motor(0, 0, false);
      cagir('menu');
      if (this.mission) this.preview(this.mission);
    }

    pause() {
      if (this.state === 'menu' || this.state === 'pause' || this.state === 'done') return false;
      this.pausedFrom = this.state;
      this.state = 'pause';
      this.input.release();
      this.sound.motor(0, 0, false);
      cagir('duraklat');
      return true;
    }
    resume() { if (this.state === 'pause') { this.state = this.pausedFrom || 'fly'; this.acc = 0; cagir('surdur'); } }

    setThermal(on) {
      this.thermal = !!on;
      this.world.setThermal(this.thermal);
      this.app.classList.toggle('termal', this.thermal);
      const b = document.getElementById('btnTherm');
      if (b) b.classList.toggle('on', this.thermal);
    }
    toggleView() {
      this.view = this.view === 'fpv' ? 'takip' : 'fpv';
      this.camSnap = true;
      this.hud.toast(this.view === 'fpv' ? 'Drone kamerası' : 'Takip kamerası', false, 1.2);
    }
    // kumandadaki tekerler: kamera açısı ve yakınlaştırma
    gimbalDrag(dy) {
      this.gimT = U.clamp(this.gimT - dy * 0.45, -90, 20);
      this.hud.gimV.textContent = Math.round(this.gimT) + '°';
      if (this.view !== 'fpv') { this.view = 'fpv'; this.camSnap = true; }
    }
    zoomDrag(dy) {
      this.zoomT = U.clamp(this.zoomT * Math.exp(-dy * 0.012), 1, 6);
      if (this.view !== 'fpv') { this.view = 'fpv'; this.camSnap = true; }
    }
    cycleMap() {
      if (this.world.kapali) return;
      this.mapRange = this.mapRange === 160 ? 400 : this.mapRange === 400 ? this.world.half : 160;
      this.mapN = 0;
    }
    // eve dönüş: yükselir, kalkış noktasına uçar, iner. Çubuğa dokununca durur.
    toggleHome() {
      const d = this.drone, h = this.hud;
      if (this.state !== 'fly' || this.bot) return;
      if (this.world.kapali) { h.toast('Kapalı salonda eve dönüş çalışmaz', false, 1.8); return; }
      if (this.rth) { this._rthEnd('Eve dönüş durduruldu'); return; }
      if (d.landed) { h.toast('Önce havalan', false, 1.6); return; }
      this.rth = { t: 0 };
      d.mode = 'kolay';                                                                 // sporda iniş sert, dengede ve akroda gaz pilotta: dönüş hep kolay kipte yapılır
      h.home.classList.add('on');
      h.toast('Eve dönülüyor. Durdurmak için çubuğa dokun.', false, 3.2);
      this.sound.tick();
    }
    _rthEnd(msg) {
      if (!this.rth) return;
      this.rth = null;
      this.drone.mode = this.modu();
      this.hud.home.classList.remove('on');
      if (msg) this.hud.toast(msg, false, 1.8);
    }
    _rth() {
      const d = this.drone, w = this.world, out = this.botOut, H = this.home;
      out.thr = out.yaw = out.pitch = out.roll = 0;
      const dx = H.x - d.pos.x, dz = H.z - d.pos.z, dist = Math.hypot(dx, dz);
      const base = w.surfaceBelow(H.x, H.z, 1e9), su = w.suY(H.x, H.z), water = su != null && base <= su;          // ev suyun üstündeyse inmez, üstünde bekler
      const here = w.surfaceBelow(d.pos.x, d.pos.z, 1e9), ahead = w.surfaceBelow(d.pos.x + d.vel.x * 2.5, d.pos.z + d.vel.z * 2.5, 1e9);
      let ty, descend = false;
      if (dist > 9) ty = Math.max(H.y + 24, here + 20, ahead + 20);
      else {
        ty = (su == null ? base : Math.max(base, su)) + 6;
        if (!water && dist < 1.3 && Math.hypot(d.vel.x, d.vel.z) < 1.6) descend = true;
      }
      const dy = ty - d.pos.y, err = U.wrapPi(Math.atan2(dx, -dz) + d.yaw);
      if (dist > 1.5) out.yaw = U.clamp(err * 2.4, -1, 1);
      const align = Math.max(0, Math.cos(err));
      let fwd = U.clamp(dist / 22, 0, 0.78) * (Math.abs(err) < 1.1 ? align * align : 0);
      if (dy > 5) fwd *= U.clamp(1 - (dy - 5) / 12, 0.12, 1);                              // önce güvenli irtifaya çık
      out.pitch = fwd;
      if (dist < 20) {
        const lat = dx * Math.cos(d.yaw) - dz * Math.sin(d.yaw), f = -dx * Math.sin(d.yaw) - dz * Math.cos(d.yaw);
        out.roll = U.clamp(lat * 0.12, -0.5, 0.5);
        out.pitch = U.clamp(f * 0.12, -0.5, 0.6);
      }
      out.thr = descend ? -1 : U.clamp(dy * 0.6, -1, 1);
      if (water && dist < 2 && Math.abs(dy) < 1.5) this._rthEnd('Eve varıldı');
      return out;
    }
    cycleGimbal() {
      this.gim = (this.gim + 1) % GIMBAL.length;
      this.gimT = GIMBAL[this.gim];
      this.hud.gimV.textContent = GIMBAL[this.gim] + '°';
      if (this.view !== 'fpv') { this.view = 'fpv'; this.camSnap = true; }
    }
    applySettings() {
      const s = this.settings;
      this.input.mode1 = s.stick === 1;
      this.input.sens = s.sens / 100;
      const cerceve = s.frame !== 0 && !this.input.tamEkran;               // elde gerçek kumanda varken çizili kumanda gösterilmez
      this.app.classList.toggle('kumanda', cerceve);                       // kumanda görünümü: çubuklar tutamaçlarda, yerinden oynamaz
      this.input.float = cerceve ? false : s.float !== 0;
      this.input.rel = cerceve;
      this.sound.setVolume(s.sound);
      if (this.state !== 'menu') { this.drone.mode = this.rth ? 'kolay' : this.modu(); }
      document.getElementById('zlL').textContent = s.stick === 1 ? 'İleri · Dönüş' : 'İrtifa · Dönüş';
      document.getElementById('zlR').textContent = s.stick === 1 ? 'İrtifa · Yana' : 'İleri · Yana';
    }

    /* ---------- görsel durumlar ---------- */
    _visuals() {
      const menu = this.state === 'menu';
      for (const g of this.gates) {
        let k = -1;
        for (let i = this.cur; i < this.seq.length; i++) if (this.seq[i] === g) { k = i - this.cur; break; }
        if (menu) k = 1;
        const u = g.obj.userData;
        g.state = k;
        if (k === 0) { M.tint(u.mat, M.COL.next); u.mat.opacity = 1; }
        else if (k === 1) { M.tint(u.mat, M.COL.soon); u.mat.opacity = 1; }
        else if (k > 1) { M.tint(u.mat, M.COL.later); u.mat.opacity = 0.9; }
        else { M.tint(u.mat, M.COL.passed); u.mat.opacity = 0.35; }
        u.mat.userData.hdr.value = k === 0 && !menu ? 3.4 : k === 1 ? 1.4 : 1.1;
        u.halo.opacity = 0;
        u.beam.visible = k === 0 && !menu;
        if (u.label) M.tint(u.label.material, k === 0 && !menu ? 0x8ff5ea : k < 0 ? 0x9fb5a8 : 0xffffff);
      }
      const curO = this.seq[this.cur];
      for (let i = 0; i < this.objs.length; i++) {
        const o = this.objs[i];
        if (o.t === 'hover') {
          const idx = this.seq.indexOf(o);
          o.obj.visible = menu || (idx >= this.cur && idx <= this.cur + 1);
          o.obj.userData.mat.opacity = o === curO ? 0.2 : 0.08;
        } else if (o.t === 'land') {
          o.obj.visible = !menu && o === curO;
        }
      }
    }
    _objText() {
      const o = this.seq[this.cur], h = this.hud;
      let t = '';
      if (o && (this.running || !this.drone.landed)) {
        if (o.step.text) t = o.step.text;
        else if (o.t === 'tag') t = o.move ? 'Konvoyu bul, her aracı nişangâhta tut' : 'Hedefleri ara, nişangâhı üstünde tut';
      }
      h.objective(t);
    }

    /* ---------- ana döngü ---------- */
    update(dt) {
      const st = this.state;
      if (st === 'menu') {                                                              // menuKamera: atölye, harita gibi sayfaların kendi kamerası
        this.fx.cam = 0.25;
        if (this.menuKamera) this.menuKamera(dt); else if (this.hangarOn) this._hangarCam(dt); else this._previewCam(dt);
        this.world.update(dt, this.camera);
        cagir('kare', dt);
        return;
      }
      if (st === 'pause') return;
      const zt = cagir('zaman', dt), gt = typeof zt === 'number' ? zt : dt;              // gt: oyunun ilerleyeceği süre (ağır çekimde dt'den azdır)
      this.acc += gt;
      let n = 0;
      while (this.acc >= STEP && n < 10) { this._physics(STEP); this.acc -= STEP; n++; }
      if (n === 10) this.acc = 0;
      const d = this.drone;
      d.sync(gt);
      this._moveTargets(gt);
      this._camera(dt);
      if (this.state === 'fly') this._objectives(gt);
      this._flow(dt);
      this._hud(dt);
      cagir('hud', dt);
      this.world.update(gt, this.camera);
      const active = this.state !== 'crash' && !(d.landed && this.env.lock);
      this.sound.motor(d.thrust, d.speed(), active, d);
      cagir('kare', dt);
    }

    _physics(h) {
      const d = this.drone, w = this.world, p = d.pos, st = this.state;
      const lock = st !== 'fly';
      let inp = lock ? ZERO : this.bot ? this._bot() : this.input.read(h);
      if (!lock && this.rth && !this.bot) {
        if (Math.abs(inp.thr) + Math.abs(inp.yaw) + Math.abs(inp.pitch) + Math.abs(inp.roll) > 0.3) this._rthEnd('Eve dönüş durduruldu');
        else inp = this._rth();
      } else if (!lock && !this.bot && this.zoom > 1.05 && this.view === 'fpv') inp.yaw /= 0.5 + 0.5 * this.zoom;   // yakınlaştırınca dönüş incelir
      const yeni = cagir('girdi', h, inp);
      if (yeni) inp = yeni;
      this.inp = inp;
      this.env.agl = p.y - w.surfaceBelow(p.x, p.z, p.y);
      this.env.lock = lock;
      this.prev.copy(p);
      if (st === 'crash') { if (this.running) this.time += h; return; }
      if (st === 'count' || st === 'done') this._hold(h);
      else d.step(h, inp, this.env);
      if (this.safeT > 0) this.safeT -= h;
      if (st === 'fly') {
        if (!this.running && !d.landed) {
          this.running = true; this.hintT = 0;
          this.hud.toastT = Math.min(this.hud.toastT, 0.01);
          this._objText();
          if (this.mission.termal) this.hud.toast('Karanlıkta termal görüşü aç: sağdaki düğme', false, 4);
        }
        if (!d.landed) this._collide(h, inp);
        if (this.running && this.state !== 'done') {
          this.time += h;
          if (this.mission.battery && !d.landed) this.batLeft -= h;
        }
      }
      cagir('fizik', h, inp);
    }
    // geri sayımda ve bitişte: olduğu yerde dengede dur
    _hold(h) {
      const d = this.drone;
      if (d.landed) return;
      const f = Math.max(0, 1 - 3.2 * h);
      d.vel.multiplyScalar(f);
      d.pos.addScaledVector(d.vel, h);
      d.pitch += (0 - d.pitch) * U.damp(0.18, h);
      d.roll += (0 - d.roll) * U.damp(0.18, h);
      _e.set(d.pitch, d.yaw, d.roll, 'YXZ');
      d.quat.setFromEuler(_e);
      d.rates.set(0, 0, 0); d.yawRate = 0;
      d.thrust += (0.38 - d.thrust) * U.damp(0.1, h);
    }

    _collide(h, inp) {
      const d = this.drone, w = this.world, p = d.pos, v = d.vel, m = UG.MODES[d.mode];
      const safe = this.safeT > 0;
      const su = w.suY(p.x, p.z);
      if (su != null && p.y < su + 0.2) { if (!safe) return this._crash('su', v.length()); p.y = su + 0.2; v.y = Math.max(v.y, 0); }
      const terr = w.heightAt(p.x, p.z);
      const s = w.surfaceBelow(p.x, p.z, p.y);
      if (p.y - s < d.rest) {
        let nx = 0, ny = 1, nz = 0;
        if (s === terr) {
          const e = 1.5;
          const dx = w.heightAt(p.x + e, p.z) - w.heightAt(p.x - e, p.z), dz = w.heightAt(p.x, p.z + e) - w.heightAt(p.x, p.z - e);
          const l = Math.sqrt(dx * dx + 4 * e * e + dz * dz);
          nx = -dx / l; ny = (2 * e) / l; nz = -dz / l;
        }
        const into = -(v.x * nx + v.y * ny + v.z * nz);
        _up.set(0, 1, 0).applyQuaternion(d.quat);
        if (!safe && (into > m.crash || _up.y < 0.3)) return this._crash('yer', into);
        p.y = s + d.rest;
        if (into > 0) { v.x += nx * into; v.y += ny * into; v.z += nz * into; }
        const vh = Math.hypot(v.x, v.z);
        if (inp.thr <= 0.05 && vh < 3.5 && ny > 0.86) { d.landed = true; v.set(0, 0, 0); this._landed(); return; }
        const f = Math.max(0, 1 - 4 * h);
        v.x *= f; v.z *= f;
      }
      const hit = w.hit(p.x, p.y, p.z, d.radius, this.hitOut);
      if (hit) {
        const into = -(v.x * hit.nx + v.y * hit.ny + v.z * hit.nz);
        if (!safe && hit.ny < 0.7 && into > m.side) return this._crash(hit.kind, into);
        p.x += hit.nx * hit.depth; p.y += hit.ny * hit.depth; p.z += hit.nz * hit.depth;
        if (into > 0) { const k = (hit.ny < 0.7 ? 1.35 : 1) * into; v.x += hit.nx * k; v.y += hit.ny * k; v.z += hit.nz * k; }
      }
      if (!safe) {
        if (w.hitVehicle && w.hitVehicle(p.x, p.y, p.z, d.radius)) return this._crash('arac', v.length());
        for (const o of this.movers) { const ex = p.x - o.c.x, ey = p.y - o.c.y, ez = p.z - o.c.z; if (ex * ex + ey * ey * 0.7 + ez * ez < 7.5) return this._crash('arac', v.length()); }
      }
      // kapılar
      const pv = this.prev, curO = this.seq[this.cur];
      const tol = d.mode === 'kolay' ? 0.3 : 0.08;
      for (let i = 0; i < this.gates.length; i++) {
        const g = this.gates[i], c = g.c, n = g.n;
        const d0 = (pv.x - c.x) * n.x + (pv.z - c.z) * n.z, d1 = (p.x - c.x) * n.x + (p.z - c.z) * n.z;
        if (d0 < 0 === d1 < 0) continue;
        const t = d0 / (d0 - d1);
        const qx = pv.x + (p.x - pv.x) * t, qy = pv.y + (p.y - pv.y) * t, qz = pv.z + (p.z - pv.z) * t;
        const lx = (qx - c.x) * g.r.x + (qz - c.z) * g.r.z, ly = qy - c.y;
        let inside, frame;
        const tl = Math.min(tol, g.th * 0.6);
        if (g.kind === 'halka') { const rr = Math.hypot(lx, ly); inside = rr < g.hw + tl; frame = rr < g.hw + g.th + 0.3; }
        else { inside = Math.abs(lx) < g.hw + tl && Math.abs(ly) < g.hh + tl; frame = Math.abs(lx) < g.hw + g.th + 0.3 && Math.abs(ly) < g.hh + g.th + 0.3; }
        if (inside) { if (d0 < 0 && g === curO) this._advance(); }
        else if (frame && !safe) {
          const vn = v.x * n.x + v.z * n.z;
          if (Math.abs(vn) > m.side) return this._crash('kapi', Math.abs(vn));
          p.copy(pv);
          v.x -= 1.5 * vn * n.x; v.z -= 1.5 * vn * n.z;
        }
      }
      // saha sınırı
      const r = Math.hypot(p.x, p.z);
      this.sinirK = U.clamp((r - w.sinir + 75) / 70, 0, 1);
      this.signal = Math.max(this.sinirK, this.baglanti || 0);                          // baglanti: görüntü bağlantısının zayıflığı (pilot ekranı yazar)
      if (r > w.sinir) { this.hud.toast('Sinyal koptu', true, 2); this._respawn(); }
    }

    _landed() {
      const o = this.seq[this.cur], d = this.drone;
      this._rthEnd('Eve inildi');
      if (o && o.t === 'land') {
        const pd = o.pad;
        if (Math.hypot(d.pos.x - pd.x, d.pos.z - pd.z) <= pd.r + 0.4 && Math.abs(d.pos.y - pd.y) < 1.2) { this.sound.land(); this._advance(true); return; }
        this.hud.toast('Burası pist değil. Işıklı piste in.', false, 2.4);
      }
    }

    _advance(landed) {
      const o = this.seq[this.cur], d = this.drone;
      this.cur++;
      const nx = this.seq[this.cur];
      if (o.t === 'gate') {
        if (nx) this.sound.gate();
        const lapLen = this.objs.length;
        if ((this.mission.laps || 1) > 1 && nx && this.cur % lapLen === 0) { this.sound.lap(); this.hud.toast(this.cur / lapLen + 1 + '. tur', false, 1.6); }
        let yaw = -o.hdg * DEG;
        if (nx) yaw = Math.atan2(-(nx.c.x - o.c.x), -(nx.c.z - o.c.z));
        const ileri = Math.min(4, o.hw * 1.3);                                         // dar yerde geri alma noktası kapıya yakın durur
        this.cp = { x: o.c.x + o.n.x * ileri, y: o.c.y, z: o.c.z + o.n.z * ileri, yaw, air: true };
      } else {
        if (o.t !== 'land') this.sound.tag();
        this.cp = { x: d.pos.x, y: d.pos.y, z: d.pos.z, yaw: d.yaw, air: !landed };
      }
      this.trail.length = 0;
      this._visuals();
      this._objText();
      if (!nx) this._finish(true);
    }

    _crash(kind, hiz) {
      if (this.state !== 'fly') return;
      if (cagir('carpma', kind, hiz || 0) === true) return;
      this._rthEnd();
      this.state = 'crash';
      this.crashT = 0.95;
      this.crashes++;
      this.lastCrash = kind;
      this.shake = 1;
      this.drone.vel.set(0, 0, 0);
      this.sound.crash();
      const msg = { su: 'Suya düştün', agac: 'Ağaca çarptın', kapi: 'Kapıya çarptın', duvar: 'Duvara çarptın', yer: 'Yere çarptın', arac: 'Araca çarptın' }[kind] || 'Çarpışma';
      this.hud.toast(msg, true, 1.3);
    }
    _respawn() {
      const c = this.trail.length && !this.gates.length ? this.trail[0] : this.cp;
      this.drone.reset(c.x, c.y, c.z, c.yaw, c.air);
      this.safeT = 1.1;
      this.state = 'fly';
      this.camSnap = true;
      this.trail.length = 0;
      this.signal = 0;
    }
    manualReset() {
      if (this.state !== 'fly') return;
      this._respawn();
      this.hud.toast(this.gates.length ? 'Son kapıya dönüldü' : 'Geri alındı', false, 1.3);
    }

    _finish(ok, why) {
      if (this.state === 'done') return;
      this._rthEnd();
      const m = this.mission, t = this.time;
      this.state = 'done';
      this.doneT = 1.1;
      const res = { ok, why: why || '', id: m.id, t, crashes: this.crashes, medal: null, record: false, prev: this.best, bat: m.battery ? Math.max(0, this.batLeft / m.battery) : null };
      if (ok) {
        const md = UG.MEDALS[m.id];
        res.medal = md ? (t <= md[0] ? 'altin' : t <= md[1] ? 'gumus' : t <= md[2] ? 'bronz' : 'tamam') : 'tamam';
        const st = U.store.load();
        st.best = st.best || {};
        const b = st.best[m.id];
        const rank = { altin: 3, gumus: 2, bronz: 1, tamam: 0 };
        if (!b || t < b.t) { res.record = !!b; st.best[m.id] = { t: Math.round(t * 100) / 100, medal: res.medal }; }
        else if (rank[res.medal] > rank[b.medal]) b.medal = res.medal;
        U.store.save();
        this.sound.finish();
        this.hud.count('BİTTİ');
      } else this.sound.fail();
      cagir('bitti', res);
      this.result = res;
    }

    /* ---------- kare başına görev denetimi ---------- */
    _objectives(dt) {
      const o = this.seq[this.cur], d = this.drone;
      let lock = 0;
      if (!o) { this.lockP = 0; return; }
      if (o.t === 'hover') {
        const dist = d.pos.distanceTo(o.c);
        if (dist < o.r && d.speed() < 3.2) o.acc += dt; else o.acc = Math.max(0, o.acc - dt * 0.7);
        lock = o.acc / o.hold;
        const inside = dist < o.r + 0.6;
        o.obj.userData.mat.opacity = inside ? 0 : 0.2;
        o.obj.userData.ringMat.opacity = inside ? 0.12 : 0.9;
        if (o.acc >= o.hold) { o.acc = 0; this._advance(); lock = 0; }
      } else if (o.t === 'tag') {
        // nişangâha en yakın, görünen hedef
        const cam = this.camera;
        _a.set(0, 0, -1).applyQuaternion(cam.quaternion);
        const zk = this.view === 'fpv' ? this.zoom : 1;                           // yakınlaştırınca daha uzaktan, daha dar açıyla tespit
        let best = null, bestCos = Math.cos((8.5 * DEG) / Math.max(1, zk * 0.75));
        let remaining = 0;
        for (let i = this.cur; i < this.seq.length && this.seq[i].t === 'tag'; i++) {
          const tg = this.seq[i];
          if (tg.done) continue;
          remaining++;
          _b.copy(tg.c).sub(cam.position);
          const dist = _b.length();
if (dist > 170 * (0.55 + 0.45 * zk)) { tg.prog = Math.max(0, tg.prog - dt * (tg.hold ? 0.06 : 1)); continue; }
          const cs = _b.dot(_a) / dist;
          if (cs > bestCos && !this.world.losBlocked(cam.position.x, cam.position.y, cam.position.z, tg.c.x, tg.c.y, tg.c.z)) { bestCos = cs; best = tg; }
        }
        for (let i = this.cur; i < this.seq.length && this.seq[i].t === 'tag'; i++) {
          const tg = this.seq[i];
          if (tg.done) continue;
          if (tg === best) {
            const before = tg.prog;
            tg.prog += dt / (tg.hold || 1.3);
            if (Math.floor(before * 5) !== Math.floor(tg.prog * 5)) this.sound.tick();
            lock = tg.prog;
            if (tg.prog >= 1) {
              tg.done = true; tg.mark.visible = true; remaining--;
              this.sound.tag();
              this.hud.toast('Tespit edildi: ' + tg.name, false, 2);
              lock = 0;
            }
          } else tg.prog = Math.max(0, tg.prog - dt * (tg.hold ? 0.06 : 0.8));
        }
        if (remaining === 0) {
          let j = this.cur;
          while (j < this.seq.length && this.seq[j].t === 'tag') j++;
          this.cur = j - 1;
          this._advance();
        }
      }
      this.lockP = U.clamp(lock, 0, 1);
    }

    _flow(dt) {
      const h = this.hud, d = this.drone;
      h.tick(dt);
      if (this.state === 'count') {
        this.countT -= dt;
        const n = Math.ceil(this.countT);
        if (n !== this.countN && n > 0 && n <= 3) { this.countN = n; h.count(String(n)); this.sound.count(); }
        if (this.countT <= 0) { this.state = 'fly'; this.running = true; this.goT = 0.8; h.count('BAŞLA'); this.sound.go(); }
      } else if (this.goT > 0) { this.goT -= dt; if (this.goT <= 0) h.count(''); }
      if (this.hintT > 0 && this.state === 'fly') {
        this.hintT -= dt;
        if (this.hintT <= 0 && d.landed && !this.running) h.toast(this.settings.stick === 1 ? 'Kalkış için sağ çubuğu yukarı it' : 'Kalkış için sol çubuğu yukarı it', false, 5);
      }
      if (this.state === 'crash') {
        this.crashT -= dt;
        if (this.crashT <= 0) this._respawn();
      }
      if (this.state === 'done') {
        this.doneT -= dt;
        if (this.doneT <= 0 && this.result) { const r = this.result; this.result = null; this.sound.motor(0, 0, false); h.count(''); if (this.onFinish) this.onFinish(r); }
      }
      if (this.state === 'fly') {
        // güvenli nokta izi (kapısız görevlerde geri dönüş için)
        this.trailT += dt;
        if (this.trailT > 1.5) {
          this.trailT = 0;
          if (!d.landed && this.env.agl > 3.5 && this.signal === 0) {
            this.trail.push({ x: d.pos.x, y: d.pos.y, z: d.pos.z, yaw: d.yaw, air: true });
            if (this.trail.length > 3) this.trail.shift();
          }
        }
        if (this.mission.battery) {
          const f = this.batLeft / this.mission.battery;
          if (f < 0.2 && !this.batWarned) { this.batWarned = true; this.sound.warn(); h.toast('Pil azaldı, üsse dön', true, 2.5); }
          if (this.batLeft <= 0) this._finish(false, 'Pil bitti');
        }
      }
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.6);
    }

    /* ---------- kamera ---------- */
    _camera(dt) {
      const d = this.drone, c = this.camera, fpv = this.view === 'fpv', sk = d.sabitKamera, akro = d.mode === 'akro' || sk != null;   // sk: gövdeye sabit kameranın açısı (derece)
      if (this.camSnap) this.fx.cut = true;
      this.fx.cam = this.introT > 0 ? 0.3 : fpv ? 1 : 0.45;
      this.gimA += U.clamp(this.gimT - this.gimA, -110 * dt, 110 * dt);          // kamera başlığı hedef açıya yumuşakça döner
      this.zoom += (this.zoomT - this.zoom) * U.damp(0.12, dt);
      d.model.userData.setGimbal((akro ? (sk == null ? 18 : sk) : this.gimA) * DEG, akro ? 0 : d.pitch, akro ? 0 : d.roll);
      if (this.introT > 0) {
        this.introT -= dt;
        if (this.input.held() || this.state === 'crash' || (!d.landed && this.state === 'fly')) this.introT = 0;
        if (this.introT > 0) {
          const u = 1 - this.introT / 3.4, a = d.yaw + Math.PI + 0.95 - u * 0.8, r = 0.98 + u * 0.36;
          c.position.set(d.pos.x + Math.sin(a) * r, d.pos.y + 0.24 + u * 0.16, d.pos.z + Math.cos(a) * r);
          c.up.set(0, 1, 0);
          c.lookAt(d.pos.x, d.pos.y - 0.012, d.pos.z);
          d.model.visible = true;
          M.ghost(d.model, false);
          const f = c.aspect < 1 ? 60 : 38;
          if (Math.abs(f - this.fov) > 0.08) { this.fov = f; c.fov = f; c.updateProjectionMatrix(); }
          c.updateMatrixWorld();
          this.shadow.visible = false;
          this.camSnap = true;
          return;
        }
      }
      d.model.visible = this.state !== 'crash';
      M.ghost(d.model, fpv);   // drone kamerasında gövde görünmez, gölgesi kalır
      const sy = Math.sin(d.yaw), cy = Math.cos(d.yaw);
      if (fpv) {
        if (akro) {
          _e.set((sk == null ? 18 : sk) * DEG, 0, 0, 'YXZ'); _q.setFromEuler(_e);
          c.quaternion.copy(d.quat).multiply(_q);
        } else {
          _e.set(this.gimA * DEG + d.pitch * 0.03, d.yaw, d.roll * 0.05, 'YXZ');   // askılı kamera: ufuk düz kalır
          c.quaternion.setFromEuler(_e);
        }
        if (sk == null) _a.set(0, -0.03, -0.135); else _a.set(0, 0.018, -d.radius * 0.42);
        _a.applyQuaternion(d.quat);
        c.position.copy(d.pos).add(_a);
        const s = this.world.heightAt(c.position.x, c.position.z);
        if (c.position.y < s + 0.12) c.position.y = s + 0.12;
      } else {
        _a.set(d.pos.x + sy * 1.95, d.pos.y + 0.62, d.pos.z + cy * 1.95);
        if (this.camSnap) this.camPos.copy(_a); else this.camPos.lerp(_a, U.damp(0.09, dt));
        const s = this.world.heightAt(this.camPos.x, this.camPos.z);
        if (this.camPos.y < s + 0.3) this.camPos.y = s + 0.3;
        c.position.copy(this.camPos);
        _b.set(d.pos.x - sy * 4, d.pos.y + 0.12, d.pos.z - cy * 4);
        c.up.set(0, 1, 0);
        c.lookAt(_b);
      }
      this.camSnap = false;
      if (this.shake > 0 && fpv) {
        const k = this.shake * this.shake * 0.05;
        _e.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k * 2, 'XYZ');
        _q.setFromEuler(_e);
        c.quaternion.multiply(_q);
      }
      // hızla genişleyen görüş açısı
      let f = (fpv ? (akro ? d.bakis || 78 : 68) : 50) + U.clamp(d.speed() / 22, 0, 1) * 7;
      if (fpv && !akro && this.zoom > 1.01) f = (2 * Math.atan(Math.tan((f * DEG) / 2) / this.zoom)) / DEG;   // yakınlaştırma
      if (c.aspect < 1) f = U.clamp((2 * Math.atan(Math.tan((f * DEG) / 2) * 0.9 / c.aspect)) / DEG, f, 104);
      if (Math.abs(f - this.fov) > 0.08) { this.fov = f; c.fov = f; c.updateProjectionMatrix(); }
      c.updateMatrixWorld();
      // yer gölgesi
      const sh = this.shadow;
      const agl = this.env.agl;
      sh.visible = !fpv && agl < 45 && this.state !== 'crash' && !this.world.sun.castShadow;
      if (sh.visible) {
        const sc = 0.42 + agl * 0.03;
        sh.position.set(d.pos.x, d.pos.y - agl + 0.06, d.pos.z);
        sh.scale.setScalar(sc);
        sh.material.opacity = U.clamp(1 - agl / 45, 0, 1) * 0.9;
      }
    }

    _previewCam(dt) {
      const c = this.camera, pv = this.pv, w = this.world;
      if (!pv) return;
      if (pv.orbit) {
        this.pvU += dt * 0.11;
        const a = this.pvU;
        c.position.set(pv.x + Math.cos(a) * pv.r, pv.y + (pv.yuk || 38 + pv.r * 0.16), pv.z + Math.sin(a) * pv.r);
        const g = w.gercek ? w.enYuksek(c.position.x, c.position.z, 14) : w.heightAt(c.position.x, c.position.z);
        if (!w.kapali && c.position.y < g + 14) { if (w.gercek) pv.yk = Math.max(pv.yk || 0, g + 14 - c.position.y); else c.position.y = g + 14; }
        if (w.gercek) { pv.yy = (pv.yy || 0) + ((pv.yk || 0) - (pv.yy || 0)) * U.damp(1.2, dt); c.position.y = Math.max(c.position.y + pv.yy, g + 3); pv.yk = Math.max(0, (pv.yk || 0) - dt * 4); }   // yüksek binaların üstünden yumuşakça aşar
        c.up.set(0, 1, 0);
        c.lookAt(pv.x, pv.y + (pv.yuk ? 1 : 6), pv.z);
      } else {
        const ic = w.kapali;
        this.pvU = (this.pvU + (dt * (ic ? 3.5 : 15)) / pv.len) % 1;
        pv.curve.getPointAt(this.pvU, _a);
        pv.curve.getPointAt((this.pvU + (ic ? 5 : 20) / pv.len) % 1, _b);
        const g = w.heightAt(_a.x, _a.z);
        if (_a.y < g + (ic ? 1 : 2.2)) _a.y = g + (ic ? 1 : 2.2);
        if (this.camSnap) this.camPos.copy(_b); else this.camPos.lerp(_b, U.damp(0.25, dt));
        this.camSnap = false;
        c.position.copy(_a);
        c.up.set(0, 1, 0);
        c.lookAt(this.camPos);
      }
      c.updateMatrixWorld();
    }

    /* ---------- hangar: drone, kumanda ve gözlüğü yakından göster ---------- */
    hangar(on, focus) {
      const w = this.world, c = this.camera;
      if (on && !this.hg) {
        const B = UG.LAND.us, g = new THREE.Group(), top = 0.7575;
        g.add(M.table());
        const dr = M.drone({ ground: true });
        dr.position.set(-0.24, top, -0.02); dr.rotation.y = 0.62; g.add(dr);
        const cg = new THREE.Group(), ct = M.controller();
        ct.rotation.x = -Math.PI / 2; cg.add(ct);
        cg.position.set(0.27, top + ct.userData.rest, 0.14); cg.rotation.y = -0.32; g.add(cg);
        g.position.set(B.x + 14, B.y + 0.04, B.z - 22);
        g.rotation.y = 0.9;
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.scene.add(g);
        g.updateMatrixWorld(true);
        const P = (x, y, z, r, el) => ({ p: g.localToWorld(new THREE.Vector3(x, y, z)), r, el });
        this.hg = {
          g, ct, dr,
          pts: { hepsi: P(-0.03, top + 0.0, 0.02, 1.34, 0.56), drone: P(-0.24, top + 0.035, -0.02, 0.78, 0.3), kumanda: P(0.27, top + 0.03, 0.14, 0.52, 0.9) },
          p: new THREE.Vector3(), a: 2.2, r: 1.3, el: 0.5, elT: 0.5, zoom: 1, drag: 0, t: 0,
        };
        this.hg.p.copy(this.hg.pts.hepsi.p);
      }
      this.hangarOn = !!on;
      if (this.hg) this.hg.g.visible = this.hangarOn;
      this.stage.visible = !this.hangarOn;
      this.fx.cut = true;
      if (on) {
        const h = this.hg;
        h.f = h.pts[focus] ? focus : 'hepsi';
        h.elT = h.pts[h.f].el; h.zoom = 1;
        w.setThermal(false); this.app.classList.remove('termal');
        w.setAtmosphere('gunduz');
        w.focusShadow(h.pts.hepsi.p, 0.82);
        this._hangarFov();
      } else w.focusShadow(null);
      this._viewOffset();
    }
    _hangarFov() {
      const c = this.camera;
      c.fov = c.aspect < 1 ? 50 : 32; this.fov = c.fov;
      c.updateProjectionMatrix();
    }
    hangarDrag(dx, dy) { const h = this.hg; if (!h) return; h.a += dx * 0.008; h.elT = U.clamp(h.elT + dy * 0.006, 0.06, 1.4); h.drag = 2.5; }
    hangarZoom(k) { const h = this.hg; if (h) h.zoom = U.clamp(h.zoom * k, 0.55, 1.9); }
    _hangarCam(dt) {
      const h = this.hg, f = h.pts[h.f], c = this.camera;
      h.t += dt;
      if (h.drag > 0) h.drag -= dt; else h.a += dt * 0.2;
      h.p.lerp(f.p, U.damp(0.22, dt));
      h.r += (f.r * h.zoom * (c.aspect < 1 ? 1.55 : 1) - h.r) * U.damp(0.22, dt);
      h.el += (h.elT - h.el) * U.damp(0.16, dt);
      const ce = Math.cos(h.el), se = Math.sin(h.el);
      c.position.set(h.p.x + Math.cos(h.a) * ce * h.r, h.p.y + se * h.r, h.p.z + Math.sin(h.a) * ce * h.r);
      c.up.set(0, 1, 0);
      c.lookAt(h.p);
      c.updateMatrixWorld();
      // kumanda çubukları kendi kendine hafifçe oynasın
      h.ct.userData.setSticks(Math.sin(h.t * 0.9) * 0.45, Math.sin(h.t * 0.6) * 0.4, Math.sin(h.t * 1.3 + 1) * 0.5, Math.sin(h.t * 0.8 + 2) * 0.5);
      h.dr.userData.setGimbal(-0.4 + Math.sin(h.t * 0.7) * 0.5);   // kamera başlığı yavaşça aşağı yukarı baksın
    }

    /* ---------- göstergeleri güncelle ---------- */
    _hud(dt) {
      const h = this.hud, d = this.drone, m = this.mission, o = this.seq[this.cur];
      h.set(h.tNow, 'time', U.fmtTime(this.time));
      h.set(h.spdV, 'spd', String(Math.round(d.speed() * 3.6)));
      h.set(h.telem, 'tl', (this.rth ? 'EVE DÖNÜŞ  ·  ' : '') + 'Ev ' + Math.round(Math.hypot(d.pos.x - this.home.x, d.pos.z - this.home.z)) + ' m' + (d.sabitKamera == null ? '  ·  Kamera ' + Math.round(this.gimA) + '°' : '') + (this.zoom > 1.05 ? '  ·  ' + this.zoom.toFixed(1) + '×' : ''));
      const agl = Math.max(0, this.env.agl - d.rest);
      let tgt = null;
      if (o && o.t !== 'tag') tgt = o.c.y - (d.pos.y - this.env.agl);
      h.drawTape(agl, tgt);
      // sıradaki hedefin yönü
      let bearing = null, mk = null;
      if (o) {
        if (o.t === 'tag') {
          let bd = 1e9, bt = null;
          for (let i = this.cur; i < this.seq.length && this.seq[i].t === 'tag'; i++) { const tg = this.seq[i]; if (tg.done) continue; const dd = Math.hypot(tg.c.x - d.pos.x, tg.c.z - d.pos.z); if (dd < bd) { bd = dd; bt = tg; } }
          if (bt) { bearing = Math.atan2(bt.c.x - d.pos.x, -(bt.c.z - d.pos.z)) / DEG; this.tagDist = bd; }
        } else { bearing = Math.atan2(o.c.x - d.pos.x, -(o.c.z - d.pos.z)) / DEG; mk = o.c; }
      }
      h.drawCompass(d.heading(), bearing);
      if (this.mapN-- <= 0) { this.mapN = 2; h.drawMap(this); }
      // sayaç
      if (!m.free) {
        if (this.kind === 'kapi') {
          if (o && o.t === 'land') { h.set(h.objK, 'ok', 'İNİŞ'); h.set(h.objV, 'ov', '1/1'); }
          else { h.set(h.objK, 'ok', 'KAPI'); let n = 0; for (let i = 0; i < this.cur; i++) if (this.seq[i].t === 'gate') n++; h.set(h.objV, 'ov', n + '/' + this.nGates); }
          if (h.cache.pulse !== this.cur) { h.cache.pulse = this.cur; if (this.cur > 0) { h.objChip.classList.remove('pulse'); void h.objChip.offsetWidth; h.objChip.classList.add('pulse'); } }
        } else if (this.kind === 'hedef') {
          if (o && o.t === 'tag') { let n = 0; for (const x of this.objs) if (x.t === 'tag' && x.done) n++; h.set(h.objK, 'ok', 'HEDEF'); h.set(h.objV, 'ov', n + '/' + this.nTags); }
          else { h.set(h.objK, 'ok', 'İNİŞ'); h.set(h.objV, 'ov', '1/1'); }
        } else if (this.kind === 'inis') { h.set(h.objK, 'ok', 'İNİŞ'); h.set(h.objV, 'ov', Math.min(this.cur + 1, this.nLands) + '/' + this.nLands); }
        else { h.set(h.objK, 'ok', 'ADIM'); h.set(h.objV, 'ov', Math.min(this.cur + 1, this.seq.length) + '/' + this.seq.length); }
      }
      // pil
      if (m.battery) {
        const f = U.clamp(this.batLeft / m.battery, 0, 1);
        const pct = Math.round(f * 100);
        if (h.cache.bat !== pct) { h.cache.bat = pct; h.batV.textContent = pct; h.bat.style.setProperty('--lvl', f.toFixed(3)); h.bat.classList.toggle('low', f < 0.2); }
      }
      // durum kanadı: drone'un yatışı ve eğimi
      const roll = -d.roll / DEG, pit = U.clamp(-d.pitch / DEG, -40, 40);
      const wk = Math.round(roll) + '|' + Math.round(pit);
      if (h.cache.wing !== wk) { h.cache.wing = wk; h.wing.style.transform = 'translateY(' + (pit * 0.7).toFixed(1) + 'px) rotate(' + roll.toFixed(1) + 'deg)'; }
      const lk = Math.round((this.lockP || 0) * 50);
      if (h.cache.lock !== lk) { h.cache.lock = lk; h.lock.style.strokeDashoffset = (251.3 * (1 - lk / 50)).toFixed(1); }
      // hedef işareti
      this._marker(mk);
      // uyarılar
      let wtxt = '';
      if (this.signal > 0) wtxt = 'Sinyal zayıf, geri dön';
      else if (this.env.agl > 118) wtxt = 'İrtifa sınırı 120 m';
      h.warn(wtxt);
      let st = this.signal * 0.75;
      if (this.state === 'crash') st = Math.max(st, 0.35 + this.crashT * 0.6);
      this.fx.glitch = st;
      h.static(this.post ? st * 0.55 : st);
      // sıradaki kapı nabız gibi parlasın
      if (o && o.t === 'gate') {
        const u = o.obj.userData, t = performance.now() / 1000;
        const gl = this.world.atmo.glow;
        const gd = o.c.distanceTo(d.pos);
        u.halo.opacity = Math.min(1, (0.26 + 0.14 * Math.sin(t * 5)) * gl) * U.clamp((gd - 14) / 50, 0, 1);   // yaklaşınca hale ve parlama söner: ekranı boyamasın
        u.mat.userData.hdr.value = 1.1 + 2.3 * U.clamp((gd - 6) / 30, 0, 1);
        u.beam.material.opacity = Math.min(0.85, 0.42 * gl + 0.12);
      }
      if (!h.pads.classList.contains('used') && this.input.touched() && this.time > 3) h.pads.classList.add('used');
    }

    _marker(target) {
      const h = this.hud, el = h.mark;
      if (!target || this.state === 'count') { if (!el.hidden) el.hidden = true; return; }
      const c = this.camera, W = this.W, H = this.H;
      _a.copy(target).applyMatrix4(c.matrixWorldInverse);
      const behind = _a.z > -0.1;
      const dist = target.distanceTo(this.drone.pos);
      _b.copy(target).project(c);
      if (UG.post && this.fx.mercek) UG.post.buk(_b);        // geniş açılı kamerada görüntü bükülür, işaret yerini bulsun
      let sx = (_b.x * 0.5 + 0.5) * W, sy = (-_b.y * 0.5 + 0.5) * H;
      const mx = 64, mt = 112, mb = 70;
      if (dist < 7 && !this.drone.landed) { if (!el.hidden) el.hidden = true; return; }
      const inside = !behind && sx > mx && sx < W - mx && sy > mt && sy < H - mb;
      if (inside) {
        if (dist < (this.seq[this.cur].t === 'gate' ? 70 : 14)) { if (!el.hidden) el.hidden = true; return; }
        if (el.hidden) el.hidden = false;
        if (!el.classList.contains('in')) el.classList.add('in');
        h.markI.style.transform = '';
        el.style.transform = 'translate(' + (sx - 20).toFixed(0) + 'px,' + (sy - 46).toFixed(0) + 'px)';
        el.style.width = '40px';
      } else {
        if (el.hidden) el.hidden = false;
        if (el.classList.contains('in')) el.classList.remove('in');
        let dx = _a.x, dy = _a.y;
        if (Math.abs(dx) + Math.abs(dy) < 1e-4) dy = -1;
        const ang = Math.atan2(dx, dy); // 0 = yukarı
        const cx = W / 2, cyy = H / 2;
        const rx = W / 2 - mx, ry = H / 2 - mb;
        const k = 1 / Math.max(Math.abs(Math.sin(ang)) / rx, Math.abs(Math.cos(ang)) / ry);
        sx = cx + Math.sin(ang) * k; sy = cyy - Math.cos(ang) * k;
        if (sy < mt) sy = mt; else if (this.isaretAlt) sy = Math.min(sy, H - this.isaretAlt);   // isaretAlt: pilot ekranı açıkken ok alttaki göstergelere karışmaz (osd.js)
        h.markI.style.transform = 'rotate(' + (ang / DEG).toFixed(0) + 'deg)';
        el.style.transform = 'translate(' + (sx - 20).toFixed(0) + 'px,' + (sy - 14).toFixed(0) + 'px)';
        el.style.width = '40px';
      }
      h.set(h.markB, 'md', Math.round(dist) + ' m');
    }

    /* ---------- otomatik pilot (yalnızca deneme için) ---------- */
    _bot() {
      const o = this.seq[this.cur], d = this.drone, out = this.botOut;
      out.thr = out.yaw = out.pitch = out.roll = 0;
      if (!o) return out;
      let tx, ty, tz, slow = 1, descend = false;
      if (o.t === 'gate') {
        const along = (d.pos.x - o.c.x) * o.n.x + (d.pos.z - o.c.z) * o.n.z;
        const lat = (d.pos.x - o.c.x) * o.r.x + (d.pos.z - o.c.z) * o.r.z;
        const off = Math.abs(d.pos.y - o.c.y) > o.hh * 0.75 || Math.abs(lat) > o.hw * 0.8;
        if (along > 0.6 || (along > -3 && off)) { tx = o.c.x - o.n.x * 15; tz = o.c.z - o.n.z * 15; }          // kaçırdı: geri dön
        else if (along > -3.5) { tx = o.c.x + o.n.x * 9; tz = o.c.z + o.n.z * 9; }
        else { const back = U.clamp(Math.abs(lat) * 1.6, 0, 16); tx = o.c.x - o.n.x * back; tz = o.c.z - o.n.z * back; }
        ty = o.c.y;
      } else if (o.t === 'hover') { tx = o.c.x; ty = o.c.y; tz = o.c.z; }
      else if (o.t === 'land') {
        tx = o.pad.x; tz = o.pad.z; ty = o.pad.y + (this.world.kapali ? 2 : 7);
        const hd = Math.hypot(tx - d.pos.x, tz - d.pos.z);
        if (hd < 1.3 && Math.hypot(d.vel.x, d.vel.z) < 1.6) descend = true;
        if (hd < 25) slow = 0.55;
      } else {
        let bd = 1e9, bt = null;
        for (let i = this.cur; i < this.seq.length && this.seq[i].t === 'tag'; i++) { const tg = this.seq[i]; if (tg.done) continue; const dd = Math.hypot(tg.c.x - d.pos.x, tg.c.z - d.pos.z); if (dd < bd) { bd = dd; bt = tg; } }
        if (!bt) return out;
        tx = bt.c.x; tz = bt.c.z; ty = bt.c.y + 38;
        if (bt.vel && bd >= 75) { tx += bt.vel.x * 3; tz += bt.vel.z * 3; }
        if (bd < 75) {
          slow = 0;
          const pitch = Math.atan2(bt.c.y - d.pos.y, bd) / DEG;
          let gi = 0, ge = 1e9;
          for (let i = 0; i < GIMBAL.length; i++) { const e = Math.abs(GIMBAL[i] - pitch); if (e < ge) { ge = e; gi = i; } }
          if (this.gim !== gi) { this.gim = gi; this.gimT = GIMBAL[gi]; }
          this.view = 'fpv';
          // tam hizalanmak için mesafeyi ayarla
          const want = (d.pos.y - bt.c.y) / Math.tan(-GIMBAL[gi] * DEG || 0.01);
if (GIMBAL[gi] < 0 && Math.abs(bd - want) > 3) { slow = U.clamp((bd - want) / 20, -0.5, 0.5); }
          if (bt.vel) slow = U.clamp(slow + (-bt.vel.x * Math.sin(d.yaw) - bt.vel.z * Math.cos(d.yaw)) / 16.5, -0.7, 0.9);   // hedefle birlikte ilerle
        }
      }
      { // araziye sürtünmeden git
        const w = this.world, ax = d.pos.x + d.vel.x * 2.5, az = d.pos.z + d.vel.z * 2.5;
        const hd = Math.hypot(tx - d.pos.x, tz - d.pos.z);
        const free = o.t === 'tag' || o.t === 'land';
        const pay = free ? 16 : 3;
        if (hd > (free ? 28 : 34)) ty = Math.max(ty, w.surfaceBelow(d.pos.x, d.pos.z, 1e9) + pay, w.surfaceBelow(ax, az, 1e9) + pay);
        if (d.landed && !descend) ty = Math.max(ty, d.pos.y + 3);
      }
      const dx = tx - d.pos.x, dz = tz - d.pos.z, dy = ty - d.pos.y;
      const dist = Math.hypot(dx, dz);
      const want = Math.atan2(dx, -dz);
      const err = U.wrapPi(want + d.yaw);
      if (dist > 0.6) out.yaw = U.clamp(err * 2.4, -1, 1);
      const align = Math.max(0, Math.cos(err));
      let fwd = U.clamp(dist / 12, 0, 1) * (Math.abs(err) < 1.1 ? align * align : 0);
      const ct = Math.abs(dy) / 5.5, rt = dist / 13;
      if (ct > rt && o.t !== 'tag') fwd *= U.clamp(rt / ct, 0.12, 1);
      out.pitch = o.t === 'tag' && dist < 75 ? slow : fwd * slow;
      if (dist < 20) {
        const lat = dx * Math.cos(d.yaw) - dz * Math.sin(d.yaw);
        const f = -dx * Math.sin(d.yaw) - dz * Math.cos(d.yaw);
        out.roll = U.clamp(lat * 0.12, -0.5, 0.5);
        if (o.t === 'hover' || o.t === 'land') out.pitch = U.clamp(f * 0.12, -0.5, 0.6);
      }
      out.thr = descend ? -1 : U.clamp(dy * 0.6, -1, 1);
      return out;
    }
  }

  UG.Game = Game;
  UG.GIMBAL = GIMBAL;
})();
