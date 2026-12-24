/* HİSAR UÇAN GÖZ — çarpma, kırılan pervane, düşme, toparlanma ve paraşüt
   Ayar "hasar": 0 kapalı (çarpınca geri alınır), 1 hafif, 2 gerçek. Keşif dronunda yalnız 2 seçilirse geçerlidir.
   Hafif çarpmada araç seker, çarpan pervane çentilir. Sert çarpmada motorlar kesilir; araç katı cisim gibi düşer, yuvarlanır, durur.
   Sonra "Doğrult" (kaplumbağa), olduğu yerden kalkış ya da son güvenli noktaya dönüş. Uzun menzil ve taşıma araçlarında paraşüt vardır.
   Dışarıya: UG.hasar {ariza(i, verim), onar(), tersCevir(), parasutAc(), kip, ters, ucabilir()} */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, G = 9.81, V3 = THREE.Vector3;
  const AD = ['Ön sol', 'Ön sağ', 'Arka sağ', 'Arka sol'];
  const SIFIR = { thr: 0, yaw: 0, pitch: 0, roll: 0 };
  UG.ayarVarsayilan.hasar = 1;

  /* kip: '' uçuyor ya da düz duruyor · 'dusus' düşüyor, yuvarlanıyor · 'yerde' durdu · 'cevir' doğruluyor · 'parasut' süzülüyor · 'su' suda
     top: çarpmadan beri geçen süre · bekle: kendiliğinden geri alınmaya kalan süre (0: yok) */
  const S = { kip: '', t: 0, top: 0, bekle: 0, ucar: true, ters: false, cub: 0, birakti: false, hasarsiz: false, parazit: 0, soz: 0, ses: 0, onarT: 0, ar: 0, dus: 0 };
  const ariza = [false, false, false, false];                               // motoru duran ama pervanesi sağlam olanlar
  let g = null, d = null, w = null;
  const rnd = U.rng(20250607);
  const ayar = () => g.settings.hasar | 0;
  const gecerli = () => ayar() > (d.arac ? 0 : 1);
  const parasutlu = () => !!(d.arac && (d.arac.secim.g === 'u7' || d.arac.secim.g === 'a10'));

  /* ---------- pervanelerin durumu ---------- */
  // motorların en zayıfı da ağırlığın payını taşıyabiliyorsa ve en az üçü sağlamsa uçar
  const ucabilir = () => {
    const H = d.hasarDurum, en = Math.min(H[0], H[1], H[2], H[3]);
    let n = 0;
    for (const h of H) if (h >= 0.7) n++;
    if (n < 3 || en < 0.45) return false;
    if (!d.arac) return true;
    const f = d.arac.f, wm = UG.fizik.enCokW(f, d.tel.v);
    return d.tel.soc > 0.03 && en * f.kT * wm * wm > (f.m * G * 1.3) / 4;
  };
  // i. pervaneyi kır; söz: en çok saniyede bir
  const kir = (i, k) => {
    const H = d.hasarDurum, once = H[i], cember = d.arac && d.arac.govde === 'cember' ? 0.35 : 1;
    let y = once - k * cember * (ayar() === 2 ? 1 : 0.75);
    if (y < 0.12) y = 0;
    if (once - y < 0.02) return;
    H[i] = y; ariza[i] = false;
    if (S.soz <= 0) { S.soz = 1; g.hud.toast(AD[i] + ' pervane ' + (y > 0.75 ? 'çentildi' : y > 0 ? 'kırıldı' : 'koptu'), true, 1.6); }
    kirinti.sac(i, 1 + Math.round((once - y) * 5));
  };
  // Uçuş bilgisayarı çentikli pervanenin açığını karşısındaki motoru kısarak kapatır: araç düz kalır ama gücü düşer.
  // Gaz birden değişince yetişemez, kısa bir silkinme olur; pervane çok kısaysa hiç yetişemez.
  const DEN = { x: 0, z: 0, F: 0 };
  const dengele = (h) => {
    const f = d.arac && d.arac.f, H = d.hasarDurum;
    if (!f || d.landed || !hasarli()) { DEN.x = DEN.z = DEN.F = 0; return; }
    let x = 0, z = 0, F = 0;
    a.set(0, 1, 0).applyQuaternion(d.quat);
    const va = d.vel.dot(a);
    for (let i = 0; i < 4; i++) {
      const wi = d.fiz.w[i], y = wi > 20 ? f.kT * wi * wi * (1 - H[i]) * U.clamp(1 - (va * 6.283) / (wi * f.hatve), 0, 1.2) * U.smoothstep(0.12, 0.42, H[i]) : 0;
      x += (i < 2 ? y : -y) * f.b; z += (i === 1 || i === 2 ? y : -y) * f.a; F += y;
    }
    const k = U.damp(0.02, h);
    DEN.x += (x - DEN.x) * k; DEN.z += (z - DEN.z) * k; DEN.F += (F - DEN.F) * k;
    d.rates.x += (DEN.x / f.I[0]) * h; d.rates.z += (DEN.z / f.I[2]) * h;
    d.vel.addScaledVector(a, (-DEN.F / f.m) * h);
  };
  const sesCarp = (k) => {                                                  // k: 0..1
    const s = g.sound;
    if (S.ses > 0) return;
    S.ses = 0.09;
    if (k > 0.45) { if (s.kirilma) s.kirilma(k); else s.crash(); } else if (s.burst) s.burst(0.05 + 0.1 * k, 0.12 + 0.9 * k, 700 + 900 * rnd());
  };

  /* ---------- katı cisim ---------- */
  const C = { m: 1, I: new V3(1, 1, 1), w: new V3(), nok: [], yer: 0, uyku: 0, R: 0.15 };
  const mat = new THREE.Matrix4(), E = mat.elements, q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  const a = new V3(), b = new V3(), c = new V3(), t = new V3(), r = new V3(), n = new V3(), egimN = new V3(0, 1, 0), UP = new V3(0, 1, 0), yukari = new V3(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const TEM = [];
  for (let i = 0; i < 24; i++) TEM.push({ r: new V3(), n: new V3(), m: -1, ust: false });

  const cisimKur = () => {
    const f = d.arac && d.arac.f, u = d.model.userData;
    C.m = f ? f.m : 0.9;
    if (f) C.I.set(f.I[0], f.I[1], f.I[2]); else C.I.set(0.006, 0.01, 0.006);
    C.R = d.radius * 0.6; C.yer = C.uyku = 0;
    if (u.temas) C.nok = u.temas;
    else {                                                                  // keşif dronu
      C.nok = [];
      u.props.forEach((p, i) => { p.getWorldPosition(a); d.model.worldToLocal(a); const x = a.x, z = a.z; C.nok.push([x * 0.8, -d.rest, z * 0.8, i], [x * 1.25, a.y, z * 1.25, i]); });
      for (const x of [-0.035, 0.035]) for (const z of [-0.09, 0.09]) C.nok.push([x, 0.045, z, -1]);
    }
  };
  const donustur = () => { mat.makeRotationFromQuaternion(d.quat); yukari.set(E[4], E[5], E[6]); };
  const nokta = (p, o) => o.set(E[0] * p[0] + E[4] * p[1] + E[8] * p[2], E[1] * p[0] + E[5] * p[1] + E[9] * p[2], E[2] * p[0] + E[6] * p[1] + E[10] * p[2]);
  const acisal = (v, o) => {                                                // açısal dürtünün verdiği dönme (dünya ekseninde)
    const x = (E[0] * v.x + E[1] * v.y + E[2] * v.z) / C.I.x, y = (E[4] * v.x + E[5] * v.y + E[6] * v.z) / C.I.y, z = (E[8] * v.x + E[9] * v.y + E[10] * v.z) / C.I.z;
    return o.set(E[0] * x + E[4] * y + E[8] * z, E[1] * x + E[5] * y + E[9] * z, E[2] * x + E[6] * y + E[10] * z);
  };
  const direnc = (r, u) => { b.crossVectors(r, u); acisal(b, c); return 1 / C.m + c.cross(r).dot(u); };
  const uygula = (r, u, j) => { d.vel.addScaledVector(u, j / C.m); b.crossVectors(r, u).multiplyScalar(j); C.w.add(acisal(b, c)); };
  // r'deki temas: yüzeyin normali u, sekme e, sürtünme mu → yüzeye dik geliş hızı
  const durtu = (r, u, e, mu) => {
    a.crossVectors(C.w, r).add(d.vel);
    const vn = a.dot(u);
    if (vn >= 0) return 0;
    const j = (-(1 + (vn < -0.7 ? e : 0)) * vn) / direnc(r, u);
    uygula(r, u, j);
    a.crossVectors(C.w, r).add(d.vel);
    t.copy(a).addScaledVector(u, -a.dot(u));
    const vt = t.length();
    if (vt > 1e-4) { t.multiplyScalar(-1 / vt); uygula(r, t, Math.min(mu * j, vt / direnc(r, t))); }
    return -vn;
  };
  const dondur = (h) => {
    const l = C.w.length();
    if (l > 26) C.w.multiplyScalar(26 / l);
    if (l > 1e-5) { q0.setFromAxisAngle(a.copy(C.w).normalize(), Math.min(l, 26) * h); d.quat.premultiply(q0).normalize(); }
    donustur();
  };
  // noktanın altındaki yüzey: kendinden en çok `pay` yüksek üstler zemindir, daha yükseği duvardır
  const yuzey = (x, z, y, pay) => w.surfaceBelow(x, z, y - 0.7 + pay);
  const egim = (x, z, o) => {
    const e = 0.4, dx = w.heightAt(x + e, z) - w.heightAt(x - e, z), dz = w.heightAt(x, z + e) - w.heightAt(x, z - e);
    return o.set(-dx, 2 * e, -dz).normalize();
  };
  const direncHava = (h) => {                                               // gövdenin hava direnci (sınır hız ≈ 24 m/sn), rüzgâr birlikte
    const wr = g.env.wind, v = d.vel, wx = wr ? wr.x : 0, wy = wr ? wr.y || 0 : 0, wz = wr ? wr.z : 0;
    const k = 1 - 1 / (1 + (h * Math.hypot(v.x - wx, v.y - wy, v.z - wz) * G) / 576);
    v.x += (wx - v.x) * k; v.y += (wy - v.y) * k; v.z += (wz - v.z) * k;
  };

  // yere ya da duvara değen noktanın sonucu: ses, sarsıntı, kırık
  const darbe = (vn, m, ust, agac) => {
    if (vn < 0.9) return;
    sesCarp(U.clamp(vn / 11, 0.04, 1));
    g.shake = Math.max(g.shake, Math.min(0.85, vn / 12));
    if (vn > 2.4 && !agac) toz.sac(d.pos.x + r.x, d.pos.y + r.y, d.pos.z + r.z, U.clamp(vn / 10, 0.2, 1));
    if (m >= 0 && vn > 3 && !S.hasarsiz) kir(m, U.clamp((vn - 3) / 14, 0.03, 0.8) * (ust ? 1 : 0.3) * (0.6 + 0.8 * rnd()));
  };

  const dususAdim = (h) => {
    const p = d.pos, v = d.vel, k = h / 2;
    let degdi = false;
    for (let s = 0; s < 2; s++) {
      v.y -= G * k;
      direncHava(k);
      C.w.multiplyScalar(1 - 0.3 * k);
      p.addScaledVector(v, k);
      dondur(k);
      // zemin
      const pay = 0.06 + Math.abs(v.y) * k * 2, orta = yuzey(p.x, p.z, p.y, pay), yakin = p.y - orta < d.radius + 0.5;
      let N = 0, derin = 0;
      if (yakin) {
        egim(p.x, p.z, egimN);
        for (const q of C.nok) {
          nokta(q, r);
          const x = p.x + r.x, y = p.y + r.y, z = p.z + r.z, s2 = yuzey(x, z, y, pay), dr = s2 - y;
          if (dr < -0.0015 || N === TEM.length) continue;
          const T = TEM[N++];
          T.r.copy(r); T.m = q[3]; T.ust = q[1] > 0;
          T.n.copy(s2 - w.heightAt(x, z) > 0.002 ? UP : egimN);
          if (dr > derin) derin = dr;
        }
        p.y += derin;
        const mu = 0.55 + 0.9 * U.smoothstep(1.2, 2.6, C.yer);                // eğimde önce kayar, sonra otlara takılıp durur
        for (let it = 0; it < 5; it++) for (let i = 0; i < N; i++) { const T = TEM[i], vn = durtu(T.r, T.n, it ? 0 : 0.34, mu); if (!it) { r.copy(T.r); darbe(vn, T.m, T.ust); } }
        if (N) { degdi = true; C.w.multiplyScalar(1 - (3 + 6 * U.smoothstep(1.2, 2.6, C.yer)) * k); }
      }
      // duvar, ağaç
      const o = w.hit(p.x, p.y, p.z, C.R, g.hitOut);
      if (o && o.ny < 0.7) {
        n.set(o.nx, o.ny, o.nz);
        r.copy(n).multiplyScalar(-C.R);
        darbe(durtu(r, n, o.kind === 'agac' ? 0.12 : 0.3, 0.35), enYakin(n), true, o.kind === 'agac');
        p.addScaledVector(n, Math.min(o.depth, 0.03));
      }
    }
    if (degdi) C.yer += h;
    C.uyku = degdi && v.lengthSq() < 0.03 && C.w.lengthSq() < 0.7 ? C.uyku + h : 0;
    euler.setFromQuaternion(d.quat, 'YXZ'); d.pitch = euler.x; d.roll = euler.z;     // yön (yaw) sabit tutulur: takip kamerası savrulmaz
    const su = w.suY(p.x, p.z);
    if (su != null && p.y < su + 0.03) { suya(su); return; }
    if (C.uyku > 0.2 || C.yer > 4.5) dur();
  };
  // çarpan yüzeye en yakın motor
  const enYakin = (u) => { let j = 0, e = 1e9; for (const q of C.nok) if (q[3] >= 0) { const x = nokta(q, c).dot(u); if (x < e) { e = x; j = q[3]; } } return j; };

  /* ---------- çarpma ---------- */
  // çarpılan yüzeyin normali (n) ve aracın değen noktası (r)
  const yerBul = (tur) => {
    const o = g.hitOut, v = d.vel;
    donustur();
    n.set(-v.x, 0, -v.z);
    if (tur === 'yer') { if (d.pos.y - w.heightAt(d.pos.x, d.pos.z) < d.radius + 0.3) egim(d.pos.x, d.pos.z, n); else n.copy(UP); }
    else if (tur === 'duvar' || tur === 'agac') n.set(o.nx, o.ny, o.nz);
    if (n.lengthSq() < 1e-6) n.set(E[8], 0, E[10]);
    n.normalize();
    let e = 1e9;
    for (const q of C.nok) { const x = nokta(q, c).dot(n); if (x < e) { e = x; r.copy(c); } }
    if (tur !== 'kapi') return;
    for (const k of g.gates) {                                              // kapı çerçevesi: merkezden dışa düşen kenar tutar
      const x = d.pos.x - k.c.x, z = d.pos.z - k.c.z, y = d.pos.y - k.c.y, on = x * k.n.x + z * k.n.z, yan = x * k.r.x + z * k.r.z;
      if (Math.abs(on) > 0.6 || Math.abs(yan) > k.hw + 1.4 || Math.abs(y) > (k.hh || k.hw) + 1.4) continue;
      const s = Math.sign(v.x * k.n.x + v.z * k.n.z) || 1, R = d.radius;
      n.set(-k.n.x * s, 0, -k.n.z * s);
      const ey = Math.abs(yan) > k.hw - 0.5 ? U.clamp((k.hw + k.th / 2) * Math.sign(yan) - yan, -R, R) * 0.7 : 0, dy = ey ? 0 : U.clamp(((k.hh || k.hw) + k.th / 2) * Math.sign(y) - y, -R, R) * 0.4;
      r.set(k.r.x * ey, dy, k.r.z * ey).addScaledVector(n, -R * 0.5);
      break;
    }
  };
  // game.js çağırır; true: biz üstlendik
  const carpma = (tur, hiz) => {
    if (!gecerli() || S.kip) return S.kip ? true : undefined;
    const m = UG.MODES[d.mode], esik = tur === 'yer' ? m.crash : tur === 'arac' ? 2 : m.side;
    cisimKur();
    C.w.copy(d.rates).applyQuaternion(d.quat);
    yerBul(tur);
    const M = enYakin(n), sert = tur === 'su' || tur === 'arac' || yukari.y < 0.3 || hiz > esik * (ayar() === 2 ? 1.3 : 1.6);
    if (!sert) {
      // sürtünme: seker, sarsılır, çarpan taraftaki pervane çentilir
      if (tur === 'yer') cikar(); else if (tur === 'kapi') d.pos.copy(g.prev); else d.pos.addScaledVector(n, Math.max(0, g.hitOut.depth));
      const on = d.vel.dot(n);
      if (on < 0) d.vel.addScaledVector(n, -1.4 * on);
      durtu(r, n, 0, 0.2);
      if (d.arac) d.rates.copy(C.w).applyQuaternion(q0.copy(d.quat).conjugate()).multiplyScalar(0.6).clampLength(0, 7);
      g.shake = Math.max(g.shake, 0.45); S.parazit = Math.max(S.parazit, 0.22);
      S.ses = 0; sesCarp(0.4);
      kir(M, 0.06 + 0.12 * (hiz / esik - 1) * (0.7 + 0.6 * rnd()));
      return true;
    }
    g._rthEnd();
    g.crashes++;
    g.lastCrash = tur;
    S.top = 0; S.hasarsiz = false; S.soz = 1.2; S.ses = 0; S.parazit = 0.75;
    g.shake = 1;
    sesCarp(1);
    g.hud.toast({ su: 'Suya düştün', agac: 'Ağaca çarptın', kapi: 'Kapıya çarptın', duvar: 'Duvara çarptın', yer: 'Yere çarptın', arac: 'Araca çarptın' }[tur] || 'Çarpışma', true, 1.3);
    dusur();
    if (tur === 'su') { suya(w.suY(d.pos.x, d.pos.z)); return true; }
    const siddet = U.clamp((hiz - esik * 0.5) / (esik * 3.4), 0.05, 1);
    if (tur !== 'yer') for (let i = 0; i < 4; i++) { const q = C.nok.find((x) => x[3] === i && x[1] > 0) || C.nok[0], x = -nokta(q, c).normalize().dot(n); if (x > 0.15) kir(i, siddet * x * x * (0.7 + 0.6 * rnd())); }
    else kir(M, siddet * 0.4);
    if (tur === 'duvar' || tur === 'agac') d.pos.addScaledVector(n, Math.min(0.12, Math.max(0, g.hitOut.depth)));
    yerBul(tur);
    durtu(r, n, tur === 'agac' ? 0.15 : 0.32, 0.4);
    cikar();
    return true;
  };
  // gömülü başladıysa hemen yüzeye çıkar
  const cikar = () => {
    donustur();
    let en = 0;
    for (const q of C.nok) { nokta(q, c); const y = d.pos.y + c.y; en = Math.max(en, yuzey(d.pos.x + c.x, d.pos.z + c.z, y, 0.3) - y); }
    d.pos.y += en;
  };
  // motorlar kesilir, araç serbest cisim olur
  const dusur = () => {
    S.kip = 'dusus'; S.t = 0; S.bekle = 0; S.ters = false;
    if (!S.top) S.top = 1e-3;
    d.landed = false;
    if (!d.arac) { d.sabitKamera = 0; d.model.userData.setGimbal(0, 0, 0); }    // keşif dronunda da görüntü gövdeyle dönsün
  };
  const suya = (su) => { S.kip = 'su'; S.t = 0; S.su = su; d.vel.multiplyScalar(0.35); d.vel.y *= 0.3; S.parazit = 0.9; if (g.sound.burst) g.sound.burst(0.7, 0.7, 500); toz.sac(d.pos.x, su, d.pos.z, 1, true); };
  const suAdim = (h) => {                                                   // yüzeyde salınır, yavaşça batar
    const f = Math.max(0, 1 - 3.5 * h);
    d.vel.multiplyScalar(f); C.w.multiplyScalar(f);
    d.vel.y += (S.su - 0.02 - d.pos.y) * 40 * h;
    d.pos.addScaledVector(d.vel, h); dondur(h);
    if (S.t > 1.5) yedek();
  };

  /* ---------- durunca ---------- */
  const dur = () => {
    d.vel.set(0, 0, 0); C.w.set(0, 0, 0); donustur();
    S.kip = 'yerde'; S.t = 0; S.cub = 0; S.birakti = false;
    S.ucar = ucabilir(); S.ters = yukari.y < 0.5;
    S.bekle = ayar() === 1 || !gecerli() ? 2.5 : 0;
    if (!S.ucar) g.hud.toast(S.hasarsiz ? 'Paraşütle indin' : 'Araç uçamaz durumda', !S.hasarsiz, 1.6);
    else if (!S.ters) dogrult(null);
  };
  // yeni araçla son güvenli noktaya (kapılı görevde son kapıya)
  const yedek = () => { if (g.state !== 'fly') return; g._respawn(); g.hud.toast('Yeni araç hazır', false, 1.2); };
  // çubuklar itildi mi: önce bir kez bırakılmış olmalı (çarpma anında zaten itiliydi)
  const itildi = (inp, h) => {
    const e = Math.max(inp.thr, Math.abs(inp.pitch), Math.abs(inp.roll), Math.abs(inp.yaw));
    if (e < 0.3) { S.birakti = true; S.cub = 0; } else if (e > 0.55 && (S.birakti || S.t > 0.9)) S.cub += h;
    return S.cub > 0.12;
  };
  const yerdeAdim = (h, inp) => {
    if (!S.ucar) { if (S.t > 1.5) yedek(); return; }
    if (itildi(inp, h) || (g.bot && S.t > 0.4)) { dogrult(inp); return; }
    if (S.bekle > 0 && (S.bekle -= h) <= 0) yedek();
  };

  /* ---------- kaplumbağa: araç kendi motorlarıyla yana devrilip doğrulur ---------- */
  const D = { ek: new V3(), ac: 0, sure: 1, q: new THREE.Quaternion(), son: new THREE.Quaternion(), duz: new THREE.Quaternion(), piv: -1, x: 0, z: 0, tas: false };
  const dogrult = (inp) => {
    donustur();
    D.q.copy(d.quat); D.ac = Math.acos(U.clamp(yukari.y, -1, 1));
    D.ek.crossVectors(yukari, UP);
    if (yukari.y < -0.93 || D.ek.lengthSq() < 1e-6) {                       // tam ters: çubuğun gösterdiği yana, yoksa sağa devrilir
      const one = inp && Math.abs(inp.pitch) > Math.abs(inp.roll), s = one ? -Math.sign(inp.pitch) : inp && inp.roll < 0 ? 1 : -1;
      if (one) D.ek.set(E[0] * s, 0, E[2] * s); else D.ek.set(E[8] * -s, 0, E[10] * -s);
      if (D.ek.lengthSq() < 1e-6) D.ek.set(1, 0, 0);
      D.ac = Math.PI;
    }
    D.ek.normalize();
    // varılacak düz duruş: devrilme sonundaki yön korunur, yatış kalmaz
    q0.setFromAxisAngle(D.ek, D.ac).multiply(D.q);
    a.set(0, 0, -1).applyQuaternion(q0);
    D.yon = Math.atan2(-a.x, -a.z);
    D.son.setFromAxisAngle(UP, D.yon);
    D.duz.copy(D.son).multiply(q0.conjugate());
    D.sure = 0.22 + 0.75 * (D.ac / Math.PI); D.piv = -1; D.tas = S.ters;
    S.kip = 'cevir'; S.t = 0;
    // yükselen yandaki iki motor çalışır
    D.on = [0, 1, 2, 3].map((i) => { const q = C.nok.find((x) => x[3] === i); return !!q && S.ters && a.crossVectors(nokta(q, r), D.ek).y > 0; });
  };
  // düz dururken yükseklik: eğimde yukarıdaki ayak toprağa gömülmesin
  const duzY = (en) => { const y = yuzey(d.pos.x, d.pos.z, d.pos.y, 0.12) + d.rest; return U.clamp(en, y, y + 0.1); };
  const cevirAdim = (h) => {
    const p = d.pos, u = Math.min(1, S.t / D.sure), sal = D.ac > 1.6 ? 0.035 * Math.sin(u * 38) * Math.max(0, 1 - u * 3) : 0, e = D.ac > 1.6 ? U.smoothstep(0.16, 1, u) : U.smoothstep(0, 1, u);
    q0.setFromAxisAngle(D.ek, D.ac * U.clamp(e + sal, 0, 1)).multiply(D.q);
    d.quat.copy(q1.set(0, 0, 0, 1).slerp(D.duz, e)).multiply(q0).normalize();
    donustur();
    // en alttaki nokta yerde kalır, gövde onun üstünden döner
    let en = -1e9, j = 0;
    C.nok.forEach((q, i) => { nokta(q, r); const y = yuzey(p.x + r.x, p.z + r.z, p.y + r.y, 0.12) - r.y; if (y > en) { en = y; j = i; } });
    nokta(C.nok[j], r);
    if (j === D.piv) { p.x = D.x - r.x; p.z = D.z - r.z; } else { D.piv = j; D.x = p.x + r.x; D.z = p.z + r.z; }
    const o = w.hit(p.x, p.y, p.z, C.R, g.hitOut);
    if (o && o.ny < 0.7) { const k = Math.min(o.depth, 0.04); p.x += o.nx * k; p.z += o.nz * k; D.piv = -1; }
    p.y += (en - p.y) * U.damp(0.02, h);
    if (u > 0.8) p.y += (duzY(en) - p.y) * U.smoothstep(0.8, 1, u);
    if (D.tas) d.thrust += ((u < 0.75 ? 0.5 : 0.08) - d.thrust) * U.damp(0.05, h);
    d.yaw += U.wrapPi(D.yon - d.yaw) * U.damp(0.16, h);
    euler.setFromQuaternion(d.quat, 'YXZ'); d.pitch = euler.x; d.roll = euler.z;
    if (u >= 1) { p.y = duzY(en); kalkisaHazir(); }
  };
  // düz duruyor: denetim yeniden uçuş fiziğinde
  const kalkisaHazir = () => {
    d.yaw = D.yon; d.pitch = d.roll = 0; d.quat.copy(D.son);
    d.vel.set(0, 0, 0); d.rates.set(0, 0, 0); d.yawRate = 0;
    if (d.fiz) { const y = UG.fizik.durum(); y.w = d.fiz.w; y.pol = d.fiz.pol; d.fiz = y; }
    if (!d.arac) d.sabitKamera = null;
    d.landed = true;
    S.kip = ''; S.ters = false; S.onarT = 0;
    if (D.tas) S.bekle = 0;
    g.hud.toast('Kalkmak için gazı aç', false, 2);
  };

  /* ---------- paraşüt: kubbe ayrı bir kütledir, araç iplerin ucunda sallanır ---------- */
  const P = { p: new V3(), v: new V3(), n: new V3(0, 1, 0), k: 0, L: 1, R: 0.5, m: 0.2, ust: 0.05, ag: null, son: 0, t: 0, renk: -1 };
  const parasutAc = () => {
    if (!parasutlu() || S.kip || g.state !== 'fly' || d.landed) return false;
    if (g.env.agl < 4) { g.hud.toast('Paraşüt için çok alçak', true, 1.6); return false; }
    g._rthEnd();
    cisimKur(); donustur();
    C.w.copy(d.rates).applyQuaternion(d.quat);
    S.top = 0; S.hasarsiz = true;
    dusur();
    S.kip = 'parasut';
    P.R = Math.sqrt(C.m * 0.172); P.L = P.R * 2.1; P.m = C.m * 0.22; P.ust = d.model.userData.ust || 0.05; P.k = 0; P.son = 0; P.t = 0;
    P.v.copy(d.vel); nokta([0, P.ust, 0], r); P.p.copy(d.pos).add(r).addScaledVector(yukari, 0.05);
    kubbeKur();
    if (g.sound.burst) g.sound.burst(0.35, 0.5, 420);
    g.hud.toast('Paraşüt açıldı', false, 2);
    return true;
  };
  const parasutAdim = (h) => {
    const v = d.vel, p = d.pos, wr = g.env.wind, wx = wr ? wr.x : 0, wy = wr ? wr.y || 0 : 0, wz = wr ? wr.z : 0;
    P.t += h;
    P.k = Math.min(1, P.k + h / 0.6);
    v.y -= G * h; P.v.y -= G * h;
    direncHava(h * 0.35);
    // kubbenin sürüklenmesi (örtük çözüm: hızlıyken de kararlı); tam açıkken ≈ 4,6 m/sn'de ağırlığı dengeler
    const ac = 0.03 + 0.97 * P.k * P.k * P.k, u = Math.hypot(P.v.x - wx, P.v.y - wy, P.v.z - wz), f = 1 / (1 + (h * ac * ((C.m + P.m) * G * u)) / (19.4 * P.m));
    P.v.x = wx + (P.v.x - wx) * f; P.v.y = wy + (P.v.y - wy) * f; P.v.z = wz + (P.v.z - wz) * f;
    p.addScaledVector(v, h); P.p.addScaledVector(P.v, h);
    donustur(); a.set(E[4], E[5], E[6]).multiplyScalar(P.ust).add(p);
    n.subVectors(P.p, a);
    const L = P.L * (0.35 + 0.65 * Math.min(1, P.t / 0.35)), uz = n.length() || 1e-3;
    n.multiplyScalar(1 / uz); P.n.copy(n);
    if (uz > L) {                                                           // ipler gergin: ip boyunca hızlar eşitlenir
      const vr = (P.v.x - v.x) * n.x + (P.v.y - v.y) * n.y + (P.v.z - v.z) * n.z, M = C.m + P.m;
      if (vr > 0) { const j = (vr * C.m * P.m) / M; P.v.addScaledVector(n, -j / P.m); v.addScaledVector(n, j / C.m); }
      P.p.addScaledVector(n, (-(uz - L) * C.m) / M); p.addScaledVector(n, ((uz - L) * P.m) / M);
      // gövdenin üstü iplere döner, hafifçe burulur
      c.crossVectors(yukari, n);
      const ic = U.clamp(yukari.dot(n), -1, 1), s = c.length();
      if (s > 1e-4) C.w.addScaledVector(c, (Math.acos(ic) / s) * 42 * h); else if (ic < 0) C.w.x += 20 * h;
      C.w.y += (0.5 - C.w.y) * 0.8 * h;
    }
    C.w.multiplyScalar(1 / (1 + 5.5 * h));
    dondur(h);
    euler.setFromQuaternion(d.quat, 'YXZ'); d.pitch = euler.x; d.roll = euler.z;
    const o = w.hit(p.x, p.y, p.z, C.R, g.hitOut);
    if (o && o.ny < 0.7) { n.set(o.nx, o.ny, o.nz); const vn = v.dot(n); if (vn < 0) v.addScaledVector(n, -1.2 * vn); p.addScaledVector(n, Math.min(o.depth, 0.04)); }
    const su = w.suY(p.x, p.z);
    if (su != null && p.y < su + 0.03) { P.son = 1e-3; suya(su); return; }
    for (const q of C.nok) { nokta(q, r); if (p.y + r.y <= yuzey(p.x + r.x, p.z + r.z, p.y + r.y, 0.1) + 0.002) { S.kip = 'dusus'; C.yer = 0; P.son = 1e-3; return; } }
  };
  // kumaş: dilimler iplerin arasında şişer, eteği dalgalanır; inince söner ve yere serilir
  const DILIM = 12, HALKA = 6, kv = [], kn = [];                            // köşeler ve normalleri
  const kubbeKur = () => {
    const renk = d.arac.renk;
    if (!P.ag) {
      const ge = new THREE.BufferGeometry(), N = DILIM * HALKA * 8, ix = [];
      ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
      ge.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
      ge.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      for (let i = 0; i < N; i += 4) ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
      ge.setIndex(ix);
      P.ag = new THREE.Mesh(ge, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.82, metalness: 0, envMapIntensity: 0.8 }));
      P.ag.castShadow = P.ag.receiveShadow = true; P.ag.frustumCulled = false;
      const ip = new THREE.BufferGeometry();
      ip.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DILIM * 6), 3).setUsage(THREE.DynamicDrawUsage));
      P.ip = new THREE.LineSegments(ip, new THREE.LineBasicMaterial({ color: 0x23272b, transparent: true, opacity: 0.85 }));
      P.ip.frustumCulled = false;
      for (let i = 0; i < (DILIM * 2 + 1) * (HALKA + 1); i++) { kv.push(new V3()); kn.push(new V3()); }
    }
    if (P.renk !== renk) {
      P.renk = renk;
      const c1 = new THREE.Color(renk).convertSRGBToLinear(), c2 = new THREE.Color(0xf1f3f4).convertSRGBToLinear(), q = P.ag.geometry.attributes.color;
      for (let i = 0; i < q.count; i++) { const k = Math.floor(i / 8 / HALKA) % 2 ? c1 : c2; q.setXYZ(i, k.r, k.g, k.b); }
      q.needsUpdate = true;
    }
    P.ag.visible = P.ip.visible = true;
    g.scene.add(P.ag, P.ip);
  };
  const kubbeCiz = (dt) => {
    if (!P.ag || !P.ag.visible) return;
    const po = P.ag.geometry.attributes.position, no = P.ag.geometry.attributes.normal, ip = P.ip.geometry.attributes.position;
    if (P.son) {                                                            // indi: kubbe rüzgârla yana düşer
      P.son += dt;
      const wr = g.env.wind, y = w.heightAt(P.p.x, P.p.z) + 0.05, k = U.damp(0.5, dt);
      P.v.x += ((wr ? wr.x : 0.9) * 0.55 - P.v.x) * k; P.v.z += ((wr ? wr.z : 0.5) * 0.55 - P.v.z) * k; P.v.y += (-1.5 - P.v.y) * k;
      if (P.p.y > y + 0.02) P.p.addScaledVector(P.v, dt); else P.p.y = y;
      a.subVectors(P.p, d.pos); const uz = a.length();
      if (uz > P.L * 1.05) P.p.addScaledVector(a, (P.L * 1.05) / uz - 1);
    }
    const sn = P.son ? U.smoothstep(0, 1.6, P.son) : 0, ac = P.son ? 1 : 0.16 + 0.84 * U.smoothstep(0, 1, P.k), R = P.R * ac * (1 + sn * 0.12), H = P.R * (0.78 + (1 - ac) * 0.9) * (1 - sn * 0.9), T = P.t += P.son ? dt : 0;
    q0.setFromUnitVectors(UP, sn ? a.copy(P.n).lerp(UP, sn).normalize() : P.n);
    const M = DILIM * 2 + 1;                                                // her dilimin ortasında bir ek sütun: şişkinlik
    for (let i = 0; i < M; i++) {
      const A = (i / (DILIM * 2)) * Math.PI * 2, orta = i % 2;
      for (let j = 0; j <= HALKA; j++) {
        const s = j / HALKA, fi = s * 1.62, sis = 1 + orta * 0.085 * Math.sin(Math.min(1, s * 1.15) * Math.PI) - (1 - orta) * 0.02;
        const dal = (0.012 + 0.05 * s * s * s + sn * 0.09 + (1 - ac) * 0.12) * (Math.sin(T * 13 + A * 5 + s * 4) * 0.6 + Math.sin(T * 21 - A * 3) * 0.4);
        const rr = R * Math.sin(Math.min(fi, 1.5708)) * (fi > 1.5708 ? 0.985 : 1) * sis * (1 + dal), y = H * Math.cos(fi) + R * dal * 0.5 - (orta ? 0 : R * 0.03 * s);
        const V = kv[i * (HALKA + 1) + j].set(Math.cos(A) * rr, y, Math.sin(A) * rr).applyQuaternion(q0).add(P.p);
        kn[i * (HALKA + 1) + j].set((Math.cos(A) * Math.sin(fi)) / R, Math.cos(fi) / H + dal * 6, (Math.sin(A) * Math.sin(fi)) / R).applyQuaternion(q0).normalize();
        if (sn) { const yy = w.heightAt(V.x, V.z) + 0.015 + 0.03 * Math.abs(Math.sin(A * 3 + s * 5)) * P.R; if (V.y < yy) V.y = yy; }
      }
    }
    const K1 = HALKA + 1;
    let k = 0;
    for (let i = 0; i < DILIM * 2; i++) for (let j = 0; j < HALKA; j++) {     // dilimin iki yarısı; normaller dikişte kırık, ortada yumuşak
      const s0 = i * K1 + j, s1 = s0 + K1, yan = i % 2 ? 1 : -1;
      b.subVectors(kv[s1 + 1], kv[s0 + 1]).normalize();
      for (let q = 0; q < 4; q++) {
        const e = q === 0 ? s0 : q === 1 ? s0 + 1 : q === 2 ? s1 + 1 : s1, V = kv[e];
        t.copy(kn[e]).addScaledVector(b, (q > 1) === (yan > 0) ? 0.3 * yan : 0).normalize();
        po.setXYZ(k, V.x, V.y, V.z); no.setXYZ(k++, t.x, t.y, t.z);
      }
    }
    po.needsUpdate = no.needsUpdate = true;
    donustur(); a.set(E[4], E[5], E[6]).multiplyScalar(P.ust).add(d.pos);
    for (let i = 0; i < DILIM; i++) { const q = kv[i * 2 * K1 + HALKA]; ip.setXYZ(i * 2, q.x, q.y, q.z); ip.setXYZ(i * 2 + 1, a.x, a.y, a.z); }
    ip.needsUpdate = true;
    if (P.son && !S.kip && !d.landed) P.ag.visible = P.ip.visible = false;    // yeniden kalktı
  };

  /* ---------- uçuşan pervane parçaları ve toz ---------- */
  const kirinti = {
    N: 18, i: 0, p: [], v: [], q: [], w: [], can: [], ag: null,
    sac(m, n0) {
      if (!d.arac) return;
      if (!this.ag) {
        const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.004, -0.0045), new THREE.Vector2(0.02, -0.004), new THREE.Vector2(0.026, 0.001), new THREE.Vector2(0.017, 0.0045), new THREE.Vector2(0.006, 0.0035)]), ge = new THREE.ShapeGeometry(s);
        this.ag = new THREE.InstancedMesh(ge, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.4 }), this.N);
        this.ag.frustumCulled = false; this.ag.castShadow = true;
        for (let i = 0; i < this.N; i++) { this.p.push(new V3()); this.v.push(new V3()); this.q.push(new THREE.Quaternion()); this.w.push(new V3()); this.can.push(0); this.ag.setMatrixAt(i, mat.makeScale(0, 0, 0)); this.ag.setColorAt(i, new THREE.Color(1, 1, 1)); }
      }
      g.scene.add(this.ag);
      const q = C.nok.find((x) => x[3] === m && x[1] > 0) || [0, 0, 0], kc = new THREE.Color(m < 2 ? d.arac.renk : 0x3c4248).convertSRGBToLinear();
      donustur();
      for (let k = 0; k < n0; k++) {
        const i = (this.i = (this.i + 1) % this.N);
        this.p[i].copy(nokta(q, c)).add(d.pos); this.can[i] = 1;
        this.v[i].copy(d.vel).multiplyScalar(0.35).add(c.set(rnd() - 0.5, rnd() * 0.9, rnd() - 0.5).multiplyScalar(6));
        this.w[i].set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(50);
        this.ag.setColorAt(i, kc);
      }
      this.ag.instanceColor.needsUpdate = true;
    },
    kare(dt) {
      if (!this.ag || !this.ag.parent) return;
      let canli = false;
      for (let i = 0; i < this.N; i++) {
        if (!this.can[i]) continue;
        canli = true;
        const p = this.p[i], v = this.v[i], l = this.w[i].length();
        if (l > 0.01) {
          v.y -= G * dt; v.multiplyScalar(1 - Math.min(0.9, 1.6 * dt)); p.addScaledVector(v, dt);
          q0.setFromAxisAngle(a.copy(this.w[i]).multiplyScalar(1 / l), l * dt); this.q[i].premultiply(q0);
          const y = yuzey(p.x, p.z, p.y, 0.3) + 0.004;
          if (p.y < y) { p.y = y; v.y *= -0.3; v.x *= 0.5; v.z *= 0.5; this.w[i].multiplyScalar(0.4); if (v.lengthSq() < 0.05) { this.w[i].set(0, 0, 0); a.set(0, 0, 1).applyQuaternion(this.q[i]); this.q[i].premultiply(q0.setFromUnitVectors(a, UP)); } }
          this.ag.setMatrixAt(i, mat.compose(p, this.q[i], c.set(1, 1, 1)));
          this.ag.instanceMatrix.needsUpdate = true;
        }
      }
      if (!canli) this.ag.parent.remove(this.ag);
    },
    temizle() { if (this.ag) { this.can.fill(0); if (this.ag.parent) this.ag.parent.remove(this.ag); } },
  };
  const toz = {
    s: [], i: 0,
    sac(x, y, z, k, su) {
      if (!this.s.length) for (let i = 0; i < 9; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: UG.tex.map.glow, transparent: true, depthWrite: false, opacity: 0 })); m.visible = false; m.userData = { t: 9, k: 1, x: 0, z: 0 }; this.s.push(m); g.scene.add(m); }
      const A = rnd() * 6.3;
      for (let i = 0; i < 3; i++) {
        const m = this.s[(this.i = (this.i + 1) % 9)], e = m.userData;
        e.t = 0; e.k = k; e.x = Math.cos(A + i * 2.1) * (0.3 + 0.7 * k); e.z = Math.sin(A + i * 2.1) * (0.3 + 0.7 * k);
        m.material.color.setHex(su ? 0xdfeef2 : 0xa39a8a); m.position.set(x, y + 0.06, z); m.visible = true;
      }
    },
    kare(dt) {
      for (const m of this.s) {
        if (!m.visible) continue;
        const u = (m.userData.t += dt) / 0.9, k = m.userData.k;
        if (u >= 1) { m.visible = false; continue; }
        const yv = 1 - u;
        m.scale.setScalar((0.1 + 0.5 * Math.sqrt(u)) * (0.5 + k)); m.position.x += m.userData.x * yv * dt; m.position.z += m.userData.z * yv * dt; m.position.y += dt * 0.22;
        m.material.opacity = 0.3 * k * yv * Math.min(1, u * 14) * (w.atmo && w.atmo.night ? 0.3 : 1);
      }
    },
  };

  /* ---------- akış ---------- */
  const birak = () => {                                                     // her sıfırlamada: sağlam araç, temiz sahne
    if (S.kip && !d.arac) d.sabitKamera = null;
    S.kip = ''; S.top = S.bekle = S.ar = S.dus = S.onarT = S.parazit = 0; S.ters = false; S.hasarsiz = false;
    ariza.fill(false);
    if (P.ag) P.ag.visible = P.ip.visible = false;
    kirinti.temizle();
  };
  const adim = (h, inp) => {
    S.t += h; S.top += h;
    g.trailT = 0;                                                           // düşerken güvenli nokta kaydedilmez
    if (S.kip === 'dusus') dususAdim(h); else if (S.kip === 'yerde') yerdeAdim(h, inp); else if (S.kip === 'cevir') cevirAdim(h); else if (S.kip === 'parasut') parasutAdim(h); else suAdim(h);
    if (!S.kip) return;
    if (!isFinite(d.pos.x + d.pos.y + d.pos.z + d.vel.x + d.vel.y + d.vel.z + d.quat.w + C.w.x + C.w.y + C.w.z) || Math.hypot(d.pos.x, d.pos.z) > w.sinir + 40) { yedek(); return; }
    if (S.kip === 'dusus' || S.kip === 'yerde') { if (ayar() !== 2 && S.top > 5.7 && S.cub === 0 && !S.hasarsiz) { yedek(); return; } }
    if (!D.tas || S.kip !== 'cevir') d.thrust *= 1 - U.damp(0.1, h);
    d.rates.copy(C.w).applyQuaternion(q0.copy(d.quat).conjugate());
    if (d.fiz) {
      const wm = d.fiz.wMax || 1;
      for (let i = 0; i < 4; i++) d.fiz.w[i] += ((S.kip === 'cevir' && D.on[i] && S.t < D.sure * 0.75 ? wm * 0.5 : 0) - d.fiz.w[i]) * U.damp(0.09, h);
      const e = d.tel; e.gaz = 0; e.rpm = (Math.max(d.fiz.w[0], d.fiz.w[1], d.fiz.w[2], d.fiz.w[3]) * 60) / (Math.PI * 2); e.a += (0.6 - e.a) * U.damp(0.1, h); e.w = e.a * e.v;
      e.v += (UG.fizik.bosGerilim(d.arac.f.tur, e.soc) * e.s - e.v) * U.damp(0.6, h); e.vh = e.v / e.s;
    }
  };
  // uçarken: paraşüt gerekiyor mu, yerde bekleyen pilot, yeni pervane
  const gozle = (h, inp) => {
    S.soz -= h; S.ses -= h;
    if (g.state !== 'fly' || S.kip) return;
    if (!d.landed) {
      S.bekle = 0; S.onarT = 0;
      if (!parasutlu()) return;
      const H = d.hasarDurum, bozuk = Math.min(H[0], H[1], H[2], H[3]) <= 0.05 || d.tel.soc < 0.03, agl = g.env.agl, vy = -d.vel.y;
      const yatik = 1 - 2 * (d.quat.x * d.quat.x + d.quat.z * d.quat.z) < 0.174;
      S.ar = bozuk && agl >= 12 ? S.ar + h : 0;
      S.dus = vy >= 9 && yatik && agl >= 12 ? S.dus + h : 0;
      // akroda bilerek dalan pilotun elinden araç alınmaz: yere 1,6 sn kala açılır
      if (S.ar > 0.35 || (S.dus > 0.5 && (d.mode !== 'akro' || agl < vy * 1.6))) parasutAc();
      return;
    }
    if (S.bekle > 0) {
      if (Math.max(Math.abs(inp.thr), Math.abs(inp.pitch), Math.abs(inp.roll), Math.abs(inp.yaw)) > 0.3) S.bekle = 0;
      else if ((S.bekle -= h) <= 0) { S.bekle = 0; yedek(); }
      return;
    }
    // indikten sonra pervaneler yenilenir (gerçek ayarda yalnız pistte)
    if (!hasarli()) { S.onarT = 0; return; }
    S.onarT += h;
    if (S.onarT > 2.5 && (ayar() !== 2 || pistte())) { S.onarT = 0; onar(); g.hud.toast('Pervaneler yenilendi', false, 1.6); }
  };
  const hasarli = () => d.hasarDurum.some((x) => x < 0.985);
  const pistte = () => Object.values(w.pads || {}).some((p) => Math.hypot(p.x - d.pos.x, p.z - d.pos.z) < p.r + 0.5);
  const onar = () => { d.hasarDurum.fill(1); ariza.fill(false); };
  const tersCevir = () => { if (S.kip !== 'yerde' || !S.ucar) return false; dogrult(null); return true; };

  // üs betonu 4 cm yukarıda çizilir: küçük araçlar içine gömülmesin diye yüzeyi de oraya alınır (keşif dronunda eski yükseklik)
  const beton = () => {
    if (w.gercek || !w.pads || !w.pads.us || !UG.LAND) return;
    if (!w.beton) { const B = UG.LAND.us; w.addBox(B.x - 88, B.x + 88, -1e6 - 1, -1e6, B.z - 55, B.z + 55); w.beton = w.boxes[w.boxes.length - 1]; }
    w.beton.y1 = d.arac ? w.pads.us.y : -1e6; w.beton.y0 = w.beton.y1 - 0.02;
  };

  // takip kamerası düşen araca bakar; paraşütte geri çekilip kubbeyi de alır
  let kam = 0, uzak = 0;
  const kamera = (dt) => {
    const disari = g.view !== 'fpv' && g.introT <= 0;
    kam = disari ? kam + ((S.kip ? 1 : 0) - kam) * U.damp(0.2, dt) : 0;
    if (kam < 0.01) return;
    uzak += ((S.kip === 'parasut' ? 1 : 0) - uzak) * U.damp(0.5, dt);
    const k = g.camera, p = d.pos;
    q1.copy(k.quaternion);
    const y0 = k.position.y;
    a.copy(k.position).sub(p).multiplyScalar(1 + kam * (uzak * (0.5 + P.L * 0.9) - 0.25 * (1 - uzak))).add(p);
    if (a.y < y0) a.y = y0;                                                 // yaklaşırken alçalmaz: araç otların arasında kaybolmasın
    const y = w.heightAt(a.x, a.z) + 0.5;
    if (a.y < y) a.y = y;
    k.position.copy(a);
    k.up.set(0, 1, 0); k.lookAt(c.copy(p).lerp(P.p, uzak * 0.45));
    q0.copy(k.quaternion); k.quaternion.copy(q1).slerp(q0, kam);
    k.updateMatrixWorld();
  };

  /* ---------- ekran ---------- */
  UG.css(`
#hasarG { position: absolute; right: max(12px, var(--sr)); top: calc(max(8px, var(--st)) + 47px); width: 56px; height: 56px; padding: 4px; border-radius: 14px; background: rgba(5,9,11,.55); border: 1px solid rgba(233,245,243,.16); }
#hasarG svg { display: block; width: 100%; height: 100%; overflow: visible; }
#hasarK { position: absolute; left: 50%; top: 58%; transform: translateX(-50%); display: flex; gap: 10px; pointer-events: auto; }
#hasarK[hidden], #hasarG[hidden], #btnParasut[hidden] { display: none; }
#hasarK button { position: relative; overflow: hidden; min-width: 148px; min-height: 54px; padding: 0 22px; border-radius: 14px; border: 1px solid rgba(233,245,243,.28); background: rgba(5,9,11,.78); color: var(--ink); font-family: var(--display); font-weight: 700; font-size: 20px; letter-spacing: .02em; white-space: nowrap; text-shadow: none; }
#hasarK #hsTers { background: var(--turq); border-color: var(--turq); color: var(--night); }
#hasarK i { position: absolute; left: 0; bottom: 0; width: 100%; height: 4px; background: rgba(5,9,11,.55); transform-origin: left; }
#btnParasut.side { top: calc(50% - 52px); width: 44px; height: 44px; }
#app.kumanda:not(.is-menu) #btnParasut { top: calc(max(12px, var(--st)) + 54px); right: calc(var(--gr) * -0.5 - 50px + var(--sr) * 0.3); bottom: auto; }
@media (orientation: portrait) {
  #hasarG { top: calc(max(8px, var(--st)) + 112px); }
  #app.kumanda:not(.is-menu) #hasarG { top: max(10px, var(--st)); }
  #hasarK { top: 54%; } #hasarK button { min-width: 132px; padding: 0 14px; font-size: 18px; }
  #app.kumanda:not(.is-menu) #btnParasut { top: auto; right: calc(50% - 23px); bottom: -114px; }
}`);
  const ek = {};
  const ekranKur = () => {
    const hud = document.getElementById('hud'), yap = (html) => { const x = document.createElement('div'); x.innerHTML = html; const e = x.firstChild; hud.insertBefore(e, document.getElementById('count')); return e; };
    const M = [[13, 13], [39, 13], [39, 39], [13, 39]];
    ek.g = yap('<div id="hasarG" role="img" aria-label="Pervane durumu" hidden><svg viewBox="0 0 52 52" fill="none" stroke-linecap="round"><path d="M13 13l26 26M39 13L13 39" stroke="rgba(233,245,243,.4)" stroke-width="2.4"/><path d="M22 27l4-6 4 6" stroke="#e9f5f3" stroke-width="2.2" stroke-linejoin="round"/>' + M.map((m) => '<circle cx="' + m[0] + '" cy="' + m[1] + '" r="9" stroke="rgba(233,245,243,.16)" stroke-width="3.4"/><circle class="h" cx="' + m[0] + '" cy="' + m[1] + '" r="9" stroke-width="3.4" transform="rotate(-90 ' + m[0] + ' ' + m[1] + ')"/>').join('') + '</svg></div>');
    ek.h = [...ek.g.querySelectorAll('.h')];
    ek.k = yap('<div id="hasarK" hidden><button id="hsTers">Doğrult<i></i></button><button id="hsGeri">Yeniden başla</button></div>');
    ek.t = ek.k.firstChild; ek.y = ek.k.lastChild; ek.s = ek.t.querySelector('i');
    ek.p = yap('<button class="ib side r" id="btnParasut" aria-label="Paraşütü aç" hidden><svg viewBox="0 0 24 24"><path d="M3.500 11a8.500 7.500 0 0 1 17 0z"/><path d="M3.500 11L12 19.500 20.500 11M9 11l3 8.500L15 11"/><path d="M10.500 21h3"/></svg></button>');
    ek.t.addEventListener('click', tersCevir);
    ek.y.addEventListener('click', () => { if (g.state === 'fly') g._respawn(); });
    ek.p.addEventListener('click', parasutAc);
    window.addEventListener('keydown', (e) => {
      if (e.repeat || g.state !== 'fly') return;
      if (e.code === 'Space' && S.kip === 'yerde') { e.preventDefault(); if (!tersCevir()) g._respawn(); } else if (e.code === 'KeyJ') parasutAc();
    });
  };
  const gizle = (e, x) => { if (e.hidden !== x) e.hidden = x; };
  let kolBas = false;
  const ekranCiz = () => {
    const H = d.hasarDurum, uc = g.state === 'fly' || g.state === 'pause', hs = uc && hasarli();
    gizle(ek.g, !hs);
    if (hs) for (let i = 0; i < 4; i++) {
      const k = Math.round(H[i] * 50) / 50;
      if (ek.h[i]._k === k) continue;
      ek.h[i]._k = k;
      ek.h[i].style.stroke = k > 0.8 ? 'var(--ok)' : k > 0.45 ? 'var(--amber)' : 'var(--red)';
      ek.h[i].style.strokeDasharray = k > 0.02 ? (56.5 * k).toFixed(1) + ' 60' : '1 6.07';
    }
    const kutu = g.state === 'fly' && S.kip === 'yerde' && S.ucar && S.t > 0.25;
    gizle(ek.k, !kutu);
    if (kutu) {
      gizle(ek.y, ayar() !== 2);
      const u = S.bekle > 0 ? Math.min(S.bekle / 2.5, (5.7 - S.top) / 3.2) : 0;
      ek.s.style.transform = 'scaleX(' + U.clamp(u, 0, 1).toFixed(3) + ')';
      // oyun kolu: herhangi bir düğme çevirir
      let bas = false;
      try { for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.connected) for (let i = 0; i < Math.min(4, p.buttons.length); i++) if (p.buttons[i].pressed) bas = true; } catch (e) { /* tarayıcı izin vermedi */ }
      if (bas && !kolBas) tersCevir();
      kolBas = bas;
    }
    gizle(ek.p, !(g.state === 'fly' && !S.kip && parasutlu() && !d.landed && g.env.agl > 4));
  };
  // pervanelerin görünen hâli hasarDurum'a uyar (okul da doğrudan yazabilir)
  const son = { m: null, k: [0, 0, 0, 0] };
  const pervaneCiz = () => {
    const u = d.model.userData, H = d.hasarDurum;
    if (!u.hasar) return;
    if (son.m !== d.model) { son.m = d.model; son.k.fill(-1); }
    for (let i = 0; i < 4; i++) {
      const dur = S.kip ? !(S.kip === 'cevir' && D.on[i]) : H[i] <= 0.02, h = ariza[i] ? 1 : H[i], k = h + (dur ? 2 : 0);
      if (son.k[i] !== k) { son.k[i] = k; u.hasar(i, h, dur); }
    }
  };

  UG.hasar = {
    get kip() { return S.kip; },
    get ters() { return S.kip === 'yerde' && S.ters; },
    get motorDurdu() { return ariza.some(Boolean); },                          // çarpmadan değil, arızadan duran motor var mı
    ucabilir: () => ucabilir(),
    // dışarıdan arıza: i. motorun kalan verimi (0: motor durur, pervane yerindedir)
    ariza(i, verim) { d.hasarDurum[i] = U.clamp(verim, 0, 1); ariza[i] = true; },
    onar, tersCevir, parasutAc,
  };

  UG.ekle({
    ad: 'hasar',
    kur(game) {
      g = game; d = g.drone; w = g.world;
      // düşen araç kendi adımını atar: uçuş fiziği ve çarpışma denetimi o sırada beklemededir
      const adim0 = d.step, sifir0 = d.reset, carp0 = g._collide, tut0 = g._hold;
      d.step = (h, inp, env) => { if (S.kip) adim(h, inp); else { adim0.call(d, h, inp, env); dengele(h); } };
      d.reset = (...x) => { birak(); return sifir0.apply(d, x); };
      g._collide = (h, inp) => { if (!S.kip) carp0.call(g, h, inp); };
      g._hold = (h) => { if (S.kip) adim(h, SIFIR); else tut0.call(g, h); };
      ekranKur();
      UG.ui.ayarSec({ ad: 'Çarpışma hasarı', anahtar: 'hasar', sec: [[0, 'Kapalı'], [1, 'Hafif'], [2, 'Gerçek']] });
    },
    hazirla() { w = g.world; beton(); },
    menu() { birak(); ekranCiz(); },
    bitti() { gizle(ek.k, true); gizle(ek.p, true); },
    carpma,
    fizik(h, inp) { gozle(h, inp); },
    hud(dt) {
      if (S.parazit > 0) {                                                  // çarpma anında pilot görüntüsü bozulur
        S.parazit = Math.max(0, S.parazit - dt * 1.7);
        if (g.view === 'fpv') { const x = Math.max(g.fx.glitch, S.parazit * 0.8); g.fx.glitch = x; g.hud.static(g.post ? x * 0.55 : x); }
      }
      kamera(dt);
      ekranCiz();
    },
    kare(dt) {
      if (g.state === 'menu') return;
      pervaneCiz(); kubbeCiz(dt); kirinti.kare(dt); toz.kare(dt);
    },
  });
})();
