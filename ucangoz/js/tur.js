/* HİSAR UÇAN GÖZ — tanıtım turu: kendi kendine ilerleyen, sesli ve altyazılı gösteri
   UG.tur {acik, sahne (kimlik), sure (sahnenin saniyesi), sahneler [kimlik], ac(), kapat(), git(kimlik), duraklat(evet)}
   Uçuşlar gerçek fizikle yapılır: sahnenin pilotu yalnız çubukları oynatır. Görevler geçicidir; ayara, rekora ve deftere bir şey yazılmaz.
   Sahne: {id, sn, var() (yoksa atlanır), soz [[sn, cümle]], parca [parça, …] ya da parçanın alanları doğrudan sahnede}
   Parça: {bas (sahnenin kaçıncı saniyesinde), gorev, kur(), pilot(h, u) → çubuklar, cekim [[sn, kamera]], kare(u, dt), birak(), cubuk (çubuklar görünsün)}
          u: parçanın başından beri geçen süre. gorev: game.start'a verilecek alanlar ya da onları döndüren işlev */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, M = UG.models, DEG = Math.PI / 180, $ = (id) => document.getElementById(id);
  const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _c = new V3();
  let game = null, E = null, S = null;                          // S: turdan önceki durum
  let L = [], no = -1, hedef = 0, t = 0, sozNo = 0, yarim = -1; // sahne, süresi, sıradaki söz, duraklatınca yarım kalan söz
  let P = null, pno = 0, pb = 0, ck = -1, ct = 0;               // parça, sırası, başladığı an; çekim, süresi
  let evre = '', et = 0, dur = false, yavas = 1, gorun = 0;     // evre: 'kapan' perde kapanıyor, 'ac' açılıyor, 'oyna'
  const C = { thr: 0, yaw: 0, pitch: 0, roll: 0 }, D = {};      // C: pilotun çubukları, D: parçanın ara değerleri
  const yum = (u) => { u = U.clamp(u, 0, 1); return u * u * (3 - 2 * u); }, ara = (a, b, u) => a + (b - a) * u;

  /* ---------------- pilot ---------------- */
  // istenen hız (dünya eksenlerinde, m/sn) ve burun yönü → çubuklar ('kolay' yardımı hız ister)
  function git(vx, vy, vz, yon) {
    const d = game.drone, sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), vf = -vx * sy - vz * cy, vr = vx * cy - vz * sy;
    C.pitch = U.clamp(vf / (vf > 0 ? 16.5 : 9), -1, 1); C.roll = U.clamp(vr / 11, -1, 1); C.thr = U.clamp(vy / (vy > 0 ? 7 : 5), -1, 1);
    C.yaw = U.clamp(-U.wrapPi(yon - d.yaw) * 1.9, -0.9, 0.9);
    return C;
  }
  const yonu = (x, z) => Math.atan2(-x, -z);
  // çizilen yolu izle: N [[x, z, yükseklik (dünya)], …], hiz m/sn
  function yol(N, hiz) {
    const e = new THREE.CatmullRomCurve3(N.map((p) => new V3(p[0], p[2], p[1])), false, 'centripetal');
    e.arcLengthDivisions = 500;
    const boy = e.getLength();
    let s = 0;
    return (h) => {
      const p = game.drone.pos;
      e.getPointAt(Math.min(1, s / boy), _a); e.getPointAt(Math.min(1, (s + 5) / boy), _b);
      _c.copy(_b).sub(_a);
      const v = hiz * U.clamp((boy - s) / 10, 0, 1);
      if (_c.lengthSq() > 0.01) _c.normalize(); else _c.set(0, 0, 0);
      if ((_a.x - p.x) * _c.x + (_a.y - p.y) * _c.y + (_a.z - p.z) * _c.z < 5) s = Math.min(boy, s + v * h);      // araç geride kaldıysa bekler
      _c.multiplyScalar(v);
      return git(_c.x + (_a.x - p.x) * 1.3, _c.y + (_a.y - p.y) * 1.3, _c.z + (_a.z - p.z) * 1.3, _c.x * _c.x + _c.z * _c.z > 1 ? yonu(_c.x, _c.z) : game.drone.yaw);
    };
  }
  // asfalt yolun a. metresinden b. metresine kadar olan yol; y: yoldan yükseklik ([baş, son])
  function yolda(a, b, y) {
    const w = game.world, q = w.yol, N = [];
    for (let m = a; m <= b; m += 15) { const p = q.pts[Math.min(q.pts.length - 1, Math.round(m / q.seg))]; N.push([p[0], p[1], w.heightAt(p[0], p[1]) + ara(y[0], y[1], (m - a) / (b - a))]); }
    return N;
  }
  const yolBasi = (a, y) => { const N = yolda(a, a + 15, [y, y]), p = N[0], q = N[1]; return { x: p[0], z: p[1], alt: y, hdg: Math.atan2(q[0] - p[0], p[1] - q[1]) / DEG }; };
  // (x, z) çevresinde r yarıçaplı halka; yon 1: saat yönü. bak: burun hep ortaya döner
  function halka(x, z, r, hiz, yon, y, bak_) {
    const p = game.drone.pos, dx = p.x - x, dz = p.z - z, m = Math.hypot(dx, dz) || 1, k = (r - m) * 0.9 / m, vx = (-dz / m) * yon * hiz + dx * k, vz = (dx / m) * yon * hiz + dz * k;
    return git(vx, U.clamp((y - p.y) * 0.9, -3, 5), vz, bak_ ? yonu(-dx, -dz) : yonu(vx, vz));
  }
  // takla: kısa yükseliş, tam çubukla dönüş, sonra araç kendini toplar. eksen 'roll' | 'pitch', tur: kaç dönüş
  function takla(h, eksen, yon, tur) {
    const d = game.drone, k = D.takla || (D.takla = { u: 0, a: 0 });
    k.u += h;
    C.yaw = C.pitch = C.roll = 0;
    if (k.u < 0.3) { C.thr = 1; return C; }
    d.mode = 'akro';
    k.a += Math.abs(eksen === 'roll' ? d.rates.z : d.rates.x) * h;
    if (k.a < tur * Math.PI * 2 - 0.5) C[eksen] = yon;
    else if (k.a > tur * Math.PI * 2 - 0.25 || k.u > 0.3 + tur * 1.6) { d.mode = 'kolay'; D.takla = null; D.tak = (D.tak || 0) + 1; }
    C.thr = _a.set(0, 1, 0).applyQuaternion(d.quat).y > 0.3 ? 0.35 : -0.75;                // baş aşağıyken gaz kesilir
    return C;
  }

  /* ---------------- kameralar: (kamera, çekimin saniyesi, dt, ilk kare mi); null: drone'un kendi kamerası ---------------- */
  const yerden = (p, pay) => { const w = game.world, su = w.suY(p.x, p.z), y = Math.max(w.heightAt(p.x, p.z), su == null ? -1e9 : su) + pay; if (p.y < y) p.y = y; };
  function bak(c, p, fov) {
    c.up.set(0, 1, 0); c.lookAt(p);
    if (c.aspect < 1) fov = U.clamp((2 * Math.atan((Math.tan((fov * DEG) / 2) * 0.9) / c.aspect)) / DEG, fov, 100);
    game.fov = c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  const izler = (ilk, dt, k) => { if (ilk || !D.bak) D.bak = (D.bak || new V3()).copy(game.drone.pos); return D.bak.lerp(game.drone.pos, U.damp(k, dt)); };
  // aracın çevresinde yavaşça dönen kamera; açılar (rad) çekim başındaki burun yönüne göre; ust: bakılan noktanın araçtan yüksekliği
  const cevre = (o) => (c, u, dt, ilk) => {
    const p = izler(ilk, dt, 0.05), k = yum(u / o.sn), r = ara(o.r[0], o.r[1], k), e = ara(o.e[0], o.e[1], k);
    if (ilk) D.yon = game.drone.yaw;
    const a = D.yon + ara(o.a[0], o.a[1], k);
    c.position.set(p.x + Math.sin(a) * Math.cos(e) * r, p.y + Math.sin(e) * r, p.z + Math.cos(a) * Math.cos(e) * r);
    yerden(c.position, 0.16); bak(c, _b.set(p.x, p.y + ara(o.ust[0], o.ust[1], k), p.z), o.fov);
  };
  // yerinde duran kameraman: aracı gözle izler; en: karede kalacak yarı genişlik (m), uzaklaştıkça yakınlaştırır
  const durgun = (o) => (c, u, dt, ilk) => {
    const p = izler(ilk, dt, 0.09);
    if (ilk) { D.kp = D.kp || new V3(); if (o.yer) o.yer(D.kp); else D.kp.set(o.x, -1e9, o.z); yerden(D.kp, o.h || 1.6); }
    c.position.copy(D.kp);
    bak(c, p, o.en ? U.clamp((2 * Math.atan(o.en / Math.max(1, c.position.distanceTo(p)))) / DEG, 11, o.fov) : o.fov);
  };
  // sıradaki kapının yanında duran kameraman
  const kapida = (yan, il, fov) => durgun({ en: 3.6, fov, h: 1, yer(p) { const o = game.seq[game.cur]; p.copy(o.c).addScaledVector(o.r, yan).addScaledVector(o.n, il); p.y -= 1.3; } });
  // arkadan (geri > 0) ya da önden (geri < 0) izleyen kamera; son [geri, yuk]: sn saniyede varacağı yer
  const izle = (o) => (c, u, dt, ilk) => {
    const d = game.drone, k = yum(u / (o.sn || 8)), geri = o.son ? ara(o.geri, o.son[0], k) : o.geri, yuk = o.son ? ara(o.yuk, o.son[1], k) : o.yuk;
    if (ilk) D.yn = d.yaw;
    D.yn += U.wrapPi(d.yaw - D.yn) * U.damp(0.35, dt);
    const s = Math.sin(D.yn), n = Math.cos(D.yn), yan = o.yan || 0, y = d.pos.y + yuk;
    D.ky = ilk ? y : D.ky + (y - D.ky) * U.damp(0.22, dt);
    c.position.set(d.pos.x + s * geri + n * yan, D.ky, d.pos.z + n * geri - s * yan); yerden(c.position, 0.3);
    bak(c, _b.set(d.pos.x - s * (o.ileri || 0), d.pos.y + (o.by || 0), d.pos.z - n * (o.ileri || 0)), o.fov);
  };
  // simge yapı (x, z) aracın arkasında kalsın diye öbür yandan bakan kamera
  const karsi = (o) => (c, u, dt, ilk) => {
    const p = izler(ilk, dt, 0.05), k = yum(u / (o.sn || 8)), r = ara(o.r[0], o.r[1], k), x = p.x - o.x, z = p.z - o.z, m = Math.hypot(x, z) || 1, yan = o.yan || 0;
    c.position.set(p.x + (x * r + z * yan) / m, p.y + ara(o.y[0], o.y[1], k), p.z + (z * r - x * yan) / m); yerden(c.position, 0.3);
    bak(c, p, o.fov);
  };

  /* ---------------- gerçek yer: uçulan dünya varsa o; yoksa cihazda tamamı duran son yer sahneler sürerken kurulur ---------------- */
  let gercek = null;
  const yer = () => (gercek && !gercek.bitti ? gercek : S && S.yer) || null;
  async function yerKur() {
    const A = UG.cografya, is = S, bak_ = () => { if (S !== is) throw new Error('tur kapandı'); };
    if (yer() || !A || !A.yerler || !UG.GercekDunya) return;
    const r = (await A.yerler().catch(() => [])).find((q) => q.oran >= 1);
    if (!r || S !== is) return;
    let w = null;
    try {
      const G = await A.yukle({ lat: r.lat, lon: r.lon, ad: r.ad, alt: r.alt, id: r.id, yari: r.yari, ilerleme: bak_ });
      w = new UG.GercekDunya(UG.renderer, UG.anaDunya.quality);
      await w.kur(G, bak_);
      bak_();
      is.yer = w;
      isikla();
    } catch (e) { yerBirak(w, r.id); }                                                   // kurulamadıysa sahnesi atlanır
  }
  function yerBirak(w, id) { if (w) w.birak(); if (UG.cografya.etkin === id) UG.cografya.etkin = null; }
  // arkada kurulan dünya ortak ışık ayarlarını değiştirir: uçulan sahneninkini yeniden kur
  function isikla() { const g = game, w = g.world; if (g.state === 'menu') return; w.setAtmosphere(g.mission.atmo); if (g.thermal) w.setThermal(true); }
  // çevredeki en yüksek nokta (çatı, ağaç, tepe)
  const tepe = (w, R) => { let y = -1e9; for (let i = 0; i < 48; i++) for (const r of R) y = Math.max(y, w.surfaceBelow(Math.sin(i * 0.131) * r, Math.cos(i * 0.131) * r, 1e5)); return y; };

  /* ---------------- sahneler ---------------- */
  const HISAR = { x: 40, z: -345 }, KAMP = { x: 188, z: 182 };
  const p2 = () => UG.MISSIONS.find((m) => m.id === 'p2').steps.map((s) => Object.assign({}, s));
  const SAHNE = [
    {
      id: 'kalkis', sn: 16, gorev: { start: { pad: 'us', hdg: 8 }, arac: 'kesif' },
      kur() { baslik('HİSAR UÇAN GÖZ', 0.5, 3.8); },
      pilot(h, u) {
        const p = game.drone.pos;
        if (u < 3) return git(0, 0, 0, game.drone.yaw);
        if (u < 6.6) return git(0, U.clamp((game.home.y + 1.7 - p.y) * 1.5, -1, 1.5), 0, game.drone.yaw);
        if (!D.yol) D.yol = yol([[p.x, p.z, p.y], [6, -20, p.y + 4], [22, -70, p.y + 16], [34, -150, p.y + 40], [40, -260, p.y + 62]], 11);
        return D.yol(h);
      },
      cekim: [[0, cevre({ a: [2.6, 1.8], r: [1.05, 1.35], e: [0.1, 0.26], ust: [0.2, 0.04], sn: 6.6, fov: 38 })], [6.6, izle({ geri: 2.6, yuk: 0.5, son: [5, 1.5], sn: 9, ileri: 6, fov: 52 })]],
      soz: [[4.2, 'Telefonda ve bilgisayarda açılan bir drone uçuş simülatörü.'], [10, 'İki çubukla uçurursun: biri yükseltir ve döndürür, öteki yol verir.']],
    },
    {
      id: 'kapi', sn: 16, gorev: () => ({ start: { x: 8, z: -118, alt: 6, hdg: 6 }, arac: 'yaris', steps: p2() }),
      kur() { game.bot = true; },
      cekim: [[0, izle({ geri: 2.2, yuk: 0.7, ileri: 5, fov: 56 })], [3.4, kapida(2.2, 9, 56)], [6.6, null]],
      soz: [[0.6, 'Parkurda kapılardan sırayla geçer, süreye karşı yarışırsın.'], [7, 'İstersen drone’un kendi kamerasından bakarsın.']],
    },
    {
      id: 'akro', sn: 17, gorev: { start: { x: -14, z: -318, alt: 30, hdg: 0 }, arac: 'akro', atmo: 'gunbatimi' },
      pilot(h, u) {
        const n = D.tak || 0;
        if (D.takla || (n === 0 && u > 2.6)) return takla(h, 'roll', 1, 1);
        if (n === 1 && u > 6.4) return takla(h, 'pitch', 1, 1);
        if (n === 2 && u > 11) return takla(h, 'roll', -1, 2);
        return halka(HISAR.x, HISAR.z, 54, 8, 1, game.world.heightAt(HISAR.x, HISAR.z) + 24);
      },
      kare() { yavas = D.takla && D.tak === 1 ? 0.4 : 1; },
      cekim: [[0, karsi({ x: HISAR.x, z: HISAR.z, r: [1.7, 1.4], y: [0.3, 0.1], fov: 46 })], [5.6, karsi({ x: HISAR.x, z: HISAR.z, r: [1.1, 1.3], y: [-0.3, -0.1], yan: 0.4, fov: 46 })], [9.8, karsi({ x: HISAR.x, z: HISAR.z, r: [1.5, 1.9], y: [0.5, 0.2], yan: -0.6, fov: 48 })]],
      soz: [[0.6, 'Akro aracıyla takla atılır.'], [7, 'İtki, ağırlık, hava direnci ve batarya her an yeniden hesaplanır.']],
    },
    {
      id: 'termal', sn: 16, gorev: { start: { x: 188, z: 250, alt: 38, hdg: 0 }, arac: 'kesif', atmo: 'gece', steps: [{ t: 'tag', x: KAMP.x, z: KAMP.z, kind: 'cadir', hdg: 0, hold: 1e9 }, { t: 'land', pad: 'us' }] },
      pilot() { return halka(KAMP.x, KAMP.z, 62, 4, 1, game.world.heightAt(KAMP.x, KAMP.z) + 34, true); },
      kare(u) {
        const g = game, p = g.drone.pos;
        g.gimT = g.gimA = U.clamp(-Math.atan2(p.y - g.world.heightAt(KAMP.x, KAMP.z) - 1, Math.hypot(p.x - KAMP.x, p.z - KAMP.z)) / DEG, -90, 0);
        if (u > 5.6 && !g.thermal) { g.setThermal(true); g.sound.tick(); }
        g.zoomT = u > 9.4 ? 2.4 : 1;
      },
      cekim: [[0, null]],
      soz: [[0.6, 'Gece aramada çıplak gözle az şey görünür.'], [5.8, 'Termal görüşü açınca sıcak olan her şey parlar.']],
    },
    {
      id: 'gece', sn: 14, gorev: () => ({ start: yolBasi(255, 9), arac: 'gezgin', atmo: 'gece' }),
      kur() { D.yol = yol(yolda(255, 450, [9, 13]), 11); },
      pilot(h) { return D.yol(h); },
      cekim: [[0, izle({ geri: 1.9, yuk: 0.5, ileri: 6, fov: 54 })], [6.2, karsi({ x: 374, z: -207, r: [1.5, 1.4], y: [0.5, 0.2], fov: 50 })]],
      soz: [[0.6, 'Gündüz, gün batımı ve gece uçuşu vardır.'], [6.6, 'Karanlıkta evlerin, arabaların ve aracın ışıkları yanar.']],
    },
    {
      id: 'hava', sn: 17, var: () => !!UG.havaUyarla,
      parca: [
        {
          gorev: () => ({ start: yolBasi(24, 2.6), arac: 'gezgin', hava: { tur: 'yagmurlu', saat: 'gunduz', ruzgar: 'gorev' } }),
          kur() { D.yol = yol(yolda(24, 114, [2.6, 4]), 8); },
          pilot(h) { return D.yol(h); },
          cekim: [[0, izle({ geri: 1.6, yuk: 0.3, yan: -0.45, ileri: 3, fov: 52 })]],
        },
        {
          bas: 8.4, gorev: { start: { x: 100, z: -262, alt: 16, hdg: 300 }, arac: 'gezgin', hava: { tur: 'karli', saat: 'gunduz', ruzgar: 'gorev' } },
          pilot() { return halka(HISAR.x, HISAR.z, 96, 9, -1, game.world.heightAt(HISAR.x, HISAR.z) + 16); },
          cekim: [[0, karsi({ x: HISAR.x, z: HISAR.z, r: [1.2, 1.6], y: [0.1, 0.4], fov: 46 })]],
        },
      ],
      soz: [[0.6, 'Havayı sen seçersin: yağmur, kar, sis, rüzgâr.'], [8.8, 'Rüzgâr aracı iter, yağmur yeri ıslatır, kar her yeri örter.']],
    },
    {
      id: 'yer', sn: 16, var: () => !!yer(),
      gorev() { const w = yer(), y = tepe(w, [70, 100]) + 14; return { yer: w.ad || true, start: { x: 0, z: 85, alt: Math.max(26, y - w.zemin(0, 85)), hdg: 270 }, arac: 'gezgin' }; },
      kur() { D.y = game.drone.pos.y; baslik(yer().ad, 0.6, 4.2); },
      pilot() { return halka(0, 0, 85, 10, 1, D.y); },
      kare() { game.gimT = game.gimA = -26; },
      cekim: [[0, karsi({ x: 0, z: 0, r: [2.2, 3.4], y: [0.8, 1.3], sn: 8, fov: 56 })], [8, null]],
      soz: [[1, 'Türkiye’nin istediğin yerini kurar, üstünde uçarsın.'], [7.8, 'Arazi, binalar ve yollar gerçek haritadan gelir.']],
    },
    {
      id: 'atolye', sn: 16, var: () => !!UG.atolye,
      kur() { game.toMenu(); UG.atolye.ac('topla'); boslukta($('atolye').querySelector('[data-s]')); },
      kare(u) { if (u > 7.6 && !D.tunel) { D.tunel = true; const b = document.querySelector('#atolye [data-s="tunel"]'); if (b) b.click(); } },
      birak() { UG.atolye.kapat(); boslukta(null); },
      soz: [[0.6, 'Atölyede parçaları seçer, kendi aracını toplarsın.'], [7.8, 'Rüzgâr tüneli, uçmak için gereken gücü gösterir.']],
    },
    {
      id: 'okul', sn: 15, var: () => !!UG.okul, cubuk: true,                                // okulun kendi dersi: öğretmen uçar ve anlatır
      kur() { UG.okul.ac('sekiz', 0); soyle('Uçuş okulunda önce öğretmen uçar, sonra sen.'); },
      kare() { if (!UG.okul.izle && evre === 'oyna') sonra(); },
      soz: [],
    },
    {
      id: 'karne', sn: 17, var: () => !!UG.karne,
      kur() {
        D.gir = 0.5;
        if (game.state === 'fly' && UG.iz.sure > 6) { UG.tekrar.ac(); UG.tekrar.kamera('ust', 0.62); UG.tekrar.git(0.4); D.gir = 6; }      // önceki sahnenin uçuşu yeniden izlenir
        else basla('karne', { start: { x: 120, z: -160, alt: 30, hdg: 300 }, arac: 'kesif', atmo: 'gunbatimi' });
        const cv = (D.belge = UG.karne.tanitim());
        cv.className = 'tu-belge'; E.kart.appendChild(cv);
      },
      pilot() { return halka(0, 0, 200, 6, -1, D.y || (D.y = game.drone.pos.y)); },
      cekim: [[0, izle({ geri: 3.2, yuk: 0.6, yan: 1.4, ileri: 4, fov: 50 })]],
      kare(u) {
        const cv = D.belge, H = game.H, v = yum((u - D.gir) / 0.9), k = yum((u - D.gir - 3.2) / 5), y0 = H * 0.06, y1 = Math.min(y0, H * 0.82 - cv.offsetHeight);
        E.kart.classList.toggle('on', u > D.gir);
        cv.style.transform = 'translate(-50%, ' + ara(H * 1.03, ara(y0, y1, k), v).toFixed(1) + 'px)';
      },
      birak() { UG.tekrar.kapat(); E.kart.classList.remove('on'); },
      soz: [[0.6, 'Uçuşunu her yandan yeniden izler, videosunu paylaşırsın.'], [7, 'Her uçuş deftere yazılır, puanların karnede toplanır.']],
    },
    {
      id: 'kapanis', sn: 14, gorev: { start: { x: 96, z: -210, alt: 24, hdg: 300 }, arac: 'kesif', atmo: 'gunbatimi' },
      kur() {
        const p = game.drone.pos, v = UG.ATMO.gunbatimi.vis, m = Math.hypot(v[0], v[2]), x = v[0] / m, z = v[2] / m;
        baslik('Sıra sende', 6, 99, 'Uçmaya başla');
        D.yol = yol([0, 12, 60, 140, 240].map((s, i) => [p.x + x * s, p.z + z * s, p.y + [0, 0.5, 4, 14, 30][i]]), 9);
      },
      pilot(h) { return D.yol(h); },
      cekim: [[0, izle({ geri: 2.4, yuk: 0.4, son: [22, 2.4], sn: 11, ileri: 4, fov: 48 })]],
      soz: [[0.6, 'Bir kez açtıktan sonra internetsiz de çalışır.']],
    },
  ];

  /* ---------------- altyazı ---------------- */
  function soyle(metin) {
    UG.anlat.soyle(metin);
    const a = $('altyazi'), r = document.createRange();
    a.style.width = '';
    r.selectNodeContents(a);
    const w = r.getBoundingClientRect().width, s = getComputedStyle(a);
    if (w > 0) a.style.width = Math.ceil(w + parseFloat(s.paddingLeft) + parseFloat(s.paddingRight)) + 1 + 'px';      // birkaç satıra bölünen yazının iki yanında boşluk kalmasın
  }

  /* ---------------- akış ---------------- */
  // büyük yazı: a. saniyede belirir, b. saniyede kaybolur; dugme varsa turu bitirir
  function baslik(metin, a, b, dugme) {
    S.bas = { a, b };
    E.bas.firstChild.textContent = metin; E.bas.firstChild.style.fontSize = 'clamp(34px, min(' + (185 / Math.max(9, metin.length)).toFixed(1) + 'vw, 28vh), 190px)';
    E.bas.lastChild.hidden = !dugme; E.bas.lastChild.textContent = dugme || '';
  }
  // altyazıyı, verilen ögenin bulunduğu panelin dışındaki boşluğa alır (yatayda panelin soluna, dikeyde üstüne)
  function boslukta(o) {
    const a = game.app.style, r = o && o.parentElement.getBoundingClientRect(), k = game.app.getBoundingClientRect(), yatay = r && r.left > k.width * 0.3;
    for (const v of ['--tl', '--tb', '--tw']) a.removeProperty(v);
    if (yatay) { a.setProperty('--tl', (r.left - k.left) / 2 + 'px'); a.setProperty('--tw', (r.left - k.left) * 0.94 + 'px'); } else if (r) a.setProperty('--tb', k.bottom - r.top + 12 + 'px');
  }
  // geçici uçuşu başlatır: geri sayım yok, gösterge yok, çarpma yok; oyuncunun seçtiği hava karışmaz
  function basla(id, q) {
    const g = game;
    g.start(Object.assign({ id: 'tur-' + id, cat: 'serbest', ad: 'Tanıtım', acik: '', atmo: 'gunduz', hava: { tur: 'gorev', saat: 'gorev', ruzgar: 'gorev' }, mod: 'kolay', free: true, gecici: true, tur: true, steps: [] }, q));
    g.introT = 0; g.safeT = 1e6;
    if (g.state === 'count') { g.state = 'fly'; g.countT = 0; g.running = true; }
    g.hud.count(''); g.hud.root.hidden = true;
  }
  function parcaBirak() { if (P && P.birak) P.birak(); P = null; }
  function parcaKur(k) {
    const g = game, s = L[no];
    parcaBirak();
    P = s.parca ? s.parca[k] : s; pno = k; pb = t; ck = -1; ct = 0; yavas = 1;
    for (const a in D) delete D[a];
    g.input.goster(null); g.bot = false; g.menuKamera = null;
    const q = typeof P.gorev === 'function' ? P.gorev() : P.gorev;
    if (q) basla(s.id + k, q);
    if (P.kur) P.kur();
    g.app.classList.toggle('tur-cubuk', !!s.cubuk);
  }
  function sahneKur(i) {
    parcaBirak();
    no = i; t = 0; sozNo = 0; yarim = -1; S.bas = null;
    UG.anlat.sus();
    E.kart.textContent = ''; E.bas.classList.remove('on');
    parcaKur(0);
    E.bolum.forEach((b, k) => { b.firstChild.style.width = k < i ? '100%' : '0'; });
  }
  const sira = () => (evre === 'kapan' && no !== hedef ? hedef : Math.max(0, no));
  // perde kapanır, sahne arkada kurulur, perde açılır; olmayan bölümün sahnesi atlanır
  function gec(i, geri) {
    if (!T.acik) return;
    while (L[i] && L[i].var && !L[i].var()) i += geri ? -1 : 1;
    if (i >= L.length) { kapat(); return; }
    hedef = Math.max(0, i); evre = 'kapan'; et = 0;
    if (dur) { dur = false; if (game.state === 'pause') game.resume(); }
    E.kok.classList.remove('durdu'); E.perde.classList.add('on');
    UG.anlat.sus();
  }
  const once = () => gec(t > 3 && evre !== 'kapan' ? no : sira() - 1, true), sonra = () => gec(sira() + 1);
  function duraklat(on) {
    if (dur === on || evre !== 'oyna') return;
    dur = on; E.kok.classList.toggle('durdu', on);
    if (on) { if (UG.okul && UG.okul.acik) game.pause(); yarim = UG.anlat.konusuyor ? sozNo - 1 : -1; UG.anlat.sus(); return; }
    if (game.state === 'pause') game.resume();
    if (yarim >= 0) soyle(L[no].soz[yarim][1]);
    yarim = -1;
  }
  const goster = () => { gorun = 3; E.kok.classList.add('gorun'); };
  // boşluk tuşu ve oyun kolunun ana düğmesi: son sahnede uçuşa geçer, öncekilerde durdurur ya da sürdürür
  function oynat() { if (E.bas.classList.contains('on') && !E.bas.lastChild.hidden) { kapat(); return; } goster(); duraklat(!dur); }

  // her karede: perde, sahnenin süresi, sözler
  function ilerle(dt) {
    if (gorun > 0 && !dur && (gorun -= dt) <= 0) E.kok.classList.remove('gorun');
    if (evre === 'kapan') { if ((et += dt) > 0.42) { evre = 'ac'; et = 0; sahneKur(hedef); } return; }
    if (evre === 'ara') { if ((et += dt) > 0.3) { evre = 'ac'; et = 0; parcaKur(pno + 1); } }
    else if (evre === 'ac') { if ((et += dt) > 0.12) { evre = 'oyna'; E.perde.classList.remove('on'); } }
    if (dur) { game.sound.motor(0, 0, false); return; }
    const s = L[no], z = s.soz, n = s.parca && s.parca[pno + 1];
    t += dt;
    if (P.kare) P.kare(t - pb, dt);
    if (S.bas) E.bas.classList.toggle('on', t > S.bas.a && t < S.bas.b);
    if (sozNo < z.length && t >= z[sozNo][0] && !(UG.anlat.konusuyor && t < z[sozNo][0] + 3)) soyle(z[sozNo++][1]);
    E.bolum[no].firstChild.style.width = Math.min(100, (t / s.sn) * 100).toFixed(1) + '%';
    if (n && evre === 'oyna' && t > n.bas) { evre = 'ara'; et = 0; E.perde.classList.add('on'); }
    if (t >= s.sn && evre === 'oyna' && (!UG.anlat.konusuyor || t > s.sn + 5)) gec(no + 1);
  }
  // uçuşta kamera: oyunun kamerasından hemen sonra çalışır
  function kamera(dt) {
    const g = game, K = P && P.cekim;
    if (!K || g.state === 'menu') return;
    if (dur) dt = 0;
    const u = t - pb, o = g.seq[g.cur];
    let i = 0;
    while (i < K.length - 1 && u >= K[i + 1][0]) i++;
    const ilk = i !== ck, k = K[i][1];
    if (ilk) { ck = i; ct = 0; g.fx.cut = true; g.view = k ? 'takip' : 'fpv'; g.app.classList.toggle('tur-pilot', !k); g.app.classList.toggle('tur-osd', !k && !!UG.osd && UG.osd.acik); if (!k) g.camSnap = true; M.ghost(g.drone.model, !k); }
    ct += dt;
    if (o && o.t === 'gate') o.obj.userData.beam.visible = false;                         // sıradaki kapının ışık direği çekime girmesin
    if (!k) return;
    g.fx.cam = 0.35;
    k(g.camera, ct, dt, ilk);
  }

  /* ---------------- açma, kapama ---------------- */
  function ac() {
    const g = game;
    if (T.acik || g.state !== 'menu') return;
    if (g.hangarOn) UG.ui.closeHangar();
    for (const p of UG.ui.pencereler) p.kapat();
    S = { m: g.mission, um: UG.ui.m, kumanda: g.app.classList.contains('kumanda'), depo: JSON.stringify(U.store.load()), bas: null, yer: null, tam: false };
    T.acik = true; no = -1; evre = 'kapan'; et = 0; hedef = 0; dur = false; t = 0;
    g.sound.unlock();
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* ses yoksa altyazı yeter */ }   // iPhone sesi ancak dokunuşta açar
    tamEkran();
    $('menu').hidden = true;
    g.app.classList.add('turda'); g.app.classList.remove('kumanda', 'is-menu');
    L = SAHNE.filter((s) => s.id === 'yer' || !s.var || s.var());
    E.ilerle.innerHTML = L.map(() => '<i><u></u></i>').join(''); E.bolum = Array.from(E.ilerle.children);
    E.kok.hidden = false; E.kok.classList.remove('durdu'); E.perde.classList.add('on');
    g.menuKamera = () => {};                                      // ilk perde kapanana kadar menünün kamerası durur
    goster();
    yerKur();
  }
  // menü, ayarlar ve uçuş yeri turdan önceki gibi kalır
  function kapat() {
    if (!T.acik) return;
    const g = game, s = S;
    parcaBirak();
    UG.anlat.sus();
    S = null; no = -1; evre = ''; dur = false; yavas = 1; g.bot = false; g.menuKamera = null; g.safeT = 0;
    E.kok.hidden = true; E.kart.textContent = ''; E.bas.classList.remove('on');
    g.input.goster(null);
    g.app.classList.remove('turda', 'tur-cubuk', 'tur-pilot', 'tur-osd');
    if ($('altyazi')) $('altyazi').style.width = '';
    g.app.classList.toggle('kumanda', s.kumanda);
    g.mission = s.m; UG.ui.m = s.um;
    UG.ui.toMenu();
    T.acik = false;
    depoGeri(s.depo);
    if (s.yer) yerBirak(s.yer, s.yer.G.id);
    if (s.tam && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  // öteki bölümlerin gösteri sırasında yazdıkları (bir kez gösterilen ipuçları gibi) sayılmaz
  function depoGeri(eski) {
    const o = U.store.load();
    if (JSON.stringify(o) === eski) return;
    const e = JSON.parse(eski);
    for (const k in o) if (k !== 'settings' && !(k in e)) delete o[k];
    for (const k in e) if (k !== 'settings') o[k] = e[k];
    U.store.save();
  }
  // büyük ekranda tarayıcının çubukları görünmesin; olmazsa olduğu gibi sürer
  function tamEkran() {
    const k = document.documentElement;
    if (!document.fullscreenEnabled || document.fullscreenElement || !k.requestFullscreen || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || /iPad|iPhone|Mac.*Safari(?!.*Chrom)/.test(navigator.userAgent)) return;
    k.requestFullscreen().then(() => { if (S) S.tam = true; else document.exitFullscreen(); }).catch(() => {});
  }
  const T = (UG.tur = { acik: false, get sahne() { return no < 0 ? '' : L[no].id; }, get sure() { return t; }, get sahneler() { return SAHNE.filter((s) => !s.var || s.var()).map((s) => s.id); }, ac, kapat, git: (id) => gec(L.findIndex((s) => s.id === id)), duraklat, oynat, once, sonra });

  function arayuz() {
    UG.css([
      '#app.turda #menu, #app.turda #hud, #app.turda #pause, #app.turda #result, #app.turda #tekrar { display: none; } #app.turda:not(.tur-cubuk) #pads { display: none; } #app.turda:not(.tur-pilot) #osd { visibility: hidden; }',
      '#app.turda #altyazi { z-index: 16; left: var(--tl, 50%); bottom: var(--tb, max(4.5vh, var(--sb))); max-width: min(var(--tw, 90%), 30em); padding: 0.4em 0.85em 0.46em; border-radius: 0.5em; font-size: clamp(19px, 1.1vw + 1.7vh + 4px, 46px); line-height: 1.28; text-wrap: balance; }',
      '#app.turda.tur-osd #altyazi { bottom: calc(max(4.5vh, var(--sb)) + max(44px, 7vh)); }',
      '#tur { position: absolute; inset: 0; z-index: 15; overflow: hidden; cursor: none; touch-action: none; } #tur.gorun, #tur.durdu { cursor: default; }',
      '.tu-perde { position: absolute; inset: 0; background: #020405; opacity: 0; transition: opacity 0.34s; pointer-events: none; } .tu-perde.on { opacity: 1; }',
      '.tu-ust { position: absolute; left: 0; right: 0; top: 0; padding: max(12px, var(--st)) max(14px, var(--sr)) 26px max(14px, var(--sl)); display: grid; gap: 10px; background: linear-gradient(180deg, rgba(5, 9, 11, 0.72), rgba(5, 9, 11, 0)); opacity: 0; visibility: hidden; transition: opacity 0.2s, visibility 0.2s; } .gorun .tu-ust, .durdu .tu-ust { opacity: 1; visibility: visible; }',
      '.tu-ilerle { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 5px; } .tu-ilerle i { height: 3px; border-radius: 2px; background: rgba(233, 245, 243, 0.26); overflow: hidden; } .tu-ilerle u { display: block; width: 0; height: 100%; background: var(--ink); }',
      '.tu-dug { display: flex; gap: 8px; } .tu-dug .ib { background: rgba(5, 9, 11, 0.62); } .tu-dug .ib:last-child { margin-left: auto; } .tu-dug .oyna { display: none; fill: currentColor; } .durdu .tu-dug .oyna { display: block; } .durdu .tu-dug .dur { display: none; }',
      '.tu-bas { position: absolute; left: 6%; right: 6%; top: 47%; transform: translateY(-50%); display: grid; justify-items: center; gap: 3vh; text-align: center; opacity: 0; visibility: hidden; transition: opacity 0.7s, visibility 0.7s; } .tu-bas.on { opacity: 1; visibility: visible; }',
      '.tu-bas > span { font-family: var(--display); font-weight: 800; line-height: 0.95; color: var(--ink); text-shadow: 0 2px 34px rgba(0, 0, 0, 0.55); overflow-wrap: anywhere; text-wrap: balance; } .tu-bas .primary { padding: 0 30px; }',
      '.tu-kart { position: absolute; inset: 0; pointer-events: none; background: rgba(5, 9, 11, 0); transition: background-color 0.6s; } .tu-kart.on { background-color: rgba(5, 9, 11, 0.5); }',
      '.tu-belge { position: absolute; left: 50%; top: 0; width: min(62vw, 118vh); height: auto; border-radius: 6px; box-shadow: 0 24px 80px rgba(0, 0, 0, 0.6); transform: translateY(200vh); }',
      '@media (orientation: portrait) { .tu-belge { width: 90vw; } #app.turda.tur-cubuk #pads { transform: translateY(-7vh); } } @media (orientation: landscape) { #app.turda.tur-cubuk { --tw: calc(100% - 2 * (clamp(84px, 15vw, 150px) + clamp(50px, 17vmin, 75px) + 22px)); } }',
    ].join('\n'));
    const k = document.createElement('div'), ik = (ad, y) => '<button class="ib" aria-label="' + ad + '"><svg viewBox="0 0 24 24">' + y + '</svg></button>';
    k.id = 'tur'; k.hidden = true; k.setAttribute('role', 'region'); k.setAttribute('aria-label', 'Tanıtım');
    k.innerHTML = '<div class="tu-kart"></div><div class="tu-perde"></div><div class="tu-bas"><span></span><button class="primary"></button></div><div class="tu-ust"><div class="tu-ilerle"></div><div class="tu-dug">' +
      ik('Önceki sahne', '<path d="M17 6l-8 6 8 6zM6 6v12"/>') + ik('Oynat ya da duraklat', '<path class="oyna" d="M8 5l11 7-11 7z"/><path class="dur" d="M9 5v14M15 5v14"/>') + ik('Sonraki sahne', '<path d="M7 6l8 6-8 6zM18 6v12"/>') + ik('Tanıtımdan çık', '<path d="M6 6l12 12M18 6L6 18"/>') + '</div></div>';
    $('app').appendChild(k);
    const q = (s) => k.querySelector(s), b = k.querySelectorAll('.tu-dug .ib');
    E = { kok: k, perde: q('.tu-perde'), bas: q('.tu-bas'), kart: q('.tu-kart'), ilerle: q('.tu-ilerle'), bolum: [] };
    [once, () => duraklat(!dur), sonra, kapat].forEach((f, i) => b[i].addEventListener('click', f));
    E.bas.lastChild.addEventListener('click', kapat);
    k.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') goster(); });
    k.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && gorun > 0 && !dur && !e.target.closest('button')) { gorun = 0; k.classList.remove('gorun'); } else goster(); });
    document.addEventListener('fullscreenchange', () => { if (S && S.tam && !document.fullscreenElement) { S.tam = false; kapat(); } });   // Esc önce tam ekranı kapatır
    window.addEventListener('keydown', (e) => {
      if (!T.acik) return;
      e.stopPropagation();
      if (e.repeat) return;
      if (e.code === 'Escape') kapat();
      else if (e.code === 'Space' || e.code === 'KeyP') { e.preventDefault(); oynat(); }
      else if (e.code === 'ArrowRight') sonra();
      else if (e.code === 'ArrowLeft') once();
    }, true);
  }

  // gösteride çubuklar ve oyunun akış hızı turundur: bu yüzden kancaların başında
  UG.ekler.unshift({
    ad: 'tur-uçuş',
    zaman(dt) { if (T.acik && (dur || yavas !== 1)) return dur ? 0 : dt * yavas; },
    girdi(h) { if (T.acik && P && P.pilot) return P.pilot(h, t - pb); },          // değer dönmezse öteki bölümlerin (okulun öğretmeni gibi) pilotu uçar
  });
  UG.ekle({
    ad: 'tur',
    kur(g) {
      game = g;
      arayuz();
      UG.ui.altDugme({ id: 'btnTur', ad: 'Tanıtım', simge: '<path d="M4 5h16v11H4zM9 20h6M12 16v4"/><path d="M10.5 8.3v4.4l3.7-2.2z" fill="currentColor"/>', tikla: ac });
    },
    saha(w) { if (w.gercek) gercek = w; },
    yerSec(m) { if (T.acik && m.tur && m.yer && yer()) game.sahaSec(yer()); },
    duraklat() { if (!T.acik) return; if (evre !== 'kapan') { evre = 'oyna'; E.perde.classList.remove('on'); } duraklat(true); goster(); },   // sayfa gizlendi
    hud(dt) { if (T.acik) kamera(dt); },
    kare(dt) { if (T.acik) ilerle(dt); },
  });
})();
