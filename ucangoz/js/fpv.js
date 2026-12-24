/* HİSAR UÇAN GÖZ — yarış, akrobasi, gezinti, uzun menzil ve taşıma araçlarının modelleri
   UG.models.fpv(kayit) → M.drone ile aynı düzende grup. Her parça (gövde, motor, pervane, batarya, yük) kayıttaki ölçülerden kurulur;
   ölçüler metredir ve gerçektir. Gövde eksenleri: sağ +x, yukarı +y, ileri -z; en alt nokta y = -kayit.f.rest.
   Bütün gövde tek ağdır: pürüz, metallik ve karbon dokusu köşe başına taşınır (aMal).
   userData: M.drone'daki alanlar + hasar(i, durum, durdu) · temas: yere değebilecek noktalar [x, y, z, motor sırası | -1] · ust (en üst nokta) */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, M = UG.models, TAU = Math.PI * 2;
  const { canvas, ctex, TR, mul, FONT, lin, std, box, cyl, along, sph, loft } = M.yardim;

  /* ---------- malzeme ---------- */
  // [pürüz, metallik, karbon dokusu] 0..255
  const PLASTIK = [140, 5, 0], MAT = [205, 0, 0], KUMAS = [235, 0, 0], KARBON = [92, 10, 255], KESIK = [190, 0, 0], METAL = [78, 235, 0], KROM = [40, 250, 0], CAM = [12, 200, 0], KART = [105, 20, 0], ALTIN = [70, 240, 0], KABLO = [120, 0, 0];
  const C = { karbon: 0x34373b, kesik: 0x141517, siyah: 0x121315, koyu: 0x1d1f22, gri: 0x5b6066, acik: 0xc4c9ce, beyaz: 0xe9ecee, bakir: 0xb8622b, altin: 0xd9a441, kirmizi: 0xb3201c, sari: 0xe3b11e, kart: 0x10231c, kart2: 0x14181d, celik: 0x9aa0a6, cam: 0x05070a };

  const kis = (h, k) => new THREE.Color(h).multiplyScalar(k).getHex();       // rengi koyult (güneşte solmasın)
  // ışıyan parçalar için doygun renk: parlaklık çarpanı rengi beyaza kaçırmaz
  const isik = (h) => { const c = lin(h), e = Math.max(c.r, c.g, c.b) || 1; return c.setRGB(Math.pow(c.r / e, 1.7), Math.pow(c.g / e, 1.7), Math.pow(c.b / e, 1.7)); };

  // karbon kumaş: 2×2 dimi örgü, iki yöndeki şeritler ışığı farklı yansıtır
  let dokumaC = null, dokumaOrt = 1;
  const dokuma = () => {
    if (dokumaC) return dokumaC;
    const N = 8, h = 16, S = N * h, cv = canvas(S, S), g = cv.getContext('2d'), gri = (v) => 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + ((v * 1.04) | 0) + ')';
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const dik = ((i + j) & 3) < 2, x = i * h, y = j * h, a = dik ? 172 : 104;
      const r = dik ? g.createLinearGradient(x, 0, x + h, 0) : g.createLinearGradient(0, y, 0, y + h);
      r.addColorStop(0, gri(a * 0.5)); r.addColorStop(0.22, gri(a)); r.addColorStop(0.6, gri(a * 0.92)); r.addColorStop(1, gri(a * 0.46));
      g.fillStyle = r; g.fillRect(x, y, h, h);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      for (let q = 3; q < h; q += 4) if (dik) g.fillRect(x + q, y, 1, h); else g.fillRect(x, y + q, h, 1);
    }
    const d = g.getImageData(0, 0, S, S).data;
    let t = 0;
    for (let i = 0; i < d.length; i += 4) t += Math.pow(d[i] / 255, 2.2);
    dokumaOrt = (d.length / 4) / t;                                        // ortalaması 1 olsun: uzaktan bakınca renk değişmez
    dokumaC = UG.tex.make(cv);
    dokumaC.__shared = true;
    return dokumaC;
  };
  const malYama = function (sh) {
    sh.vertexShader = 'attribute vec3 aMal; varying vec3 vMal;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMal = aMal;');
    sh.fragmentShader = 'varying vec3 vMal;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '  vec3 kum = mapTexelToLinear(texture2D(map, vUv)).rgb * ' + dokumaOrt.toFixed(3) + ';\n  diffuseColor.rgb *= mix(vec3(1.0), kum, vMal.z);')
      .replace('#include <roughnessmap_fragment>', '  float roughnessFactor = clamp(vMal.x + (kum.r - 1.0) * -0.06 * vMal.z, 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', '  float metalnessFactor = vMal.y;');
  };
  // görüntü işleme açılıp kapanınca (ton eğrisi değişir) saklanan modellerin malzemesi yeniden derlenir
  const tazele = function (r, s, c, g, m) { if (m.userData.ton !== r.toneMapping) { if (m.userData.ton !== undefined) m.needsUpdate = true; m.userData.ton = r.toneMapping; } };

  class Kur extends U.Builder {
    constructor() { super(0.016); this.mal = []; this.m = PLASTIK; }
    add(g, P, renk, v, o) {
      const n = this.pos.length, m = this.m;
      super.add(g, P, renk, 0, o);
      for (let i = (this.pos.length - n) / 3; i > 0; i--) this.mal.push(m[0], m[1], m[2]);
      return this;
    }
    ham(p, n, P, renk) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      return this.add(g, P, renk);
    }
    build() { const g = super.build(); g.setAttribute('aMal', new THREE.BufferAttribute(new Uint8Array(this.mal), 3, true)); return g; }
  }

  /* ---------- biçim araçları ---------- */
  // döner cisim; profil [[r, y], …] alttan dışarı, yukarı, içeri sıralanır; komşu yüzler yakın açılıysa kenar yumuşar
  const torna = (b, P, pr, n, renk) => {
    const p = [], q = [], N = [];
    for (let i = 0; i < pr.length - 1; i++) { const x = pr[i + 1][0] - pr[i][0], y = pr[i + 1][1] - pr[i][1], l = Math.hypot(x, y) || 1; N.push([y / l, -x / l]); }
    const uc = (i, j) => {
      const a = N[i], c = N[j];
      if (!c || a[0] * c[0] + a[1] * c[1] < 0.72) return a;
      const l = Math.hypot(a[0] + c[0], a[1] + c[1]);
      return [(a[0] + c[0]) / l, (a[1] + c[1]) / l];
    };
    N.forEach((_, i) => {
      const [r0, y0] = pr[i], [r1, y1] = pr[i + 1], [a0, b0] = uc(i, i - 1), [a1, b1] = uc(i, i + 1);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * TAU, c = ((j + 1) / n) * TAU, ca = Math.cos(a), sa = Math.sin(a), cc = Math.cos(c), sc = Math.sin(c);
        if (r0 > 1e-7) { p.push(r0 * ca, y0, r0 * sa, r1 * ca, y1, r1 * sa, r0 * cc, y0, r0 * sc); q.push(a0 * ca, b0, a0 * sa, a1 * ca, b1, a1 * sa, a0 * cc, b0, a0 * sc); }
        if (r1 > 1e-7) { p.push(r0 * cc, y0, r0 * sc, r1 * ca, y1, r1 * sa, r1 * cc, y1, r1 * sc); q.push(a0 * cc, b0, a0 * sc, a1 * ca, b1, a1 * sa, a1 * cc, b1, a1 * sc); }
      }
    });
    b.ham(p, q, P, renk);
  };
  // mercek: z ekseninde öne bombeli
  const mercek = (b, P, r, bom, n) => { b.m = CAM; torna(b, mul(P, TR(0, 0, 0, -Math.PI / 2, 0, 0)), [[r, 0], [r * 0.86, bom * 0.5], [r * 0.52, bom * 0.87], [0, bom]], n, C.cam); };
  const daire = (x, z, r, n, a0) => { const o = []; for (let i = 0; i < n; i++) { const a = (a0 || 0) + (i / n) * TAU; o.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } return o; };
  // köşeleri yuvarlatılmış çokgen: noktalar [x, z, r]
  const yuvarla = (pts, n) => {
    const o = [], L = pts.length;
    for (let i = 0; i < L; i++) {
      const p = pts[i], a = pts[(i + L - 1) % L], c = pts[(i + 1) % L];
      let ax = a[0] - p[0], az = a[1] - p[1], cx = c[0] - p[0], cz = c[1] - p[1];
      const la = Math.hypot(ax, az), lc = Math.hypot(cx, cz);
      const r = Math.min(p[2] || 0, la * 0.49, lc * 0.49);
      if (r < 1e-5) { o.push([p[0], p[1]]); continue; }
      ax *= r / la; az *= r / la; cx *= r / lc; cz *= r / lc;
      for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; o.push([p[0] + ax * u * u + cx * t * t, p[1] + az * u * u + cz * t * t]); }
    }
    return o;
  };
  const aynala = (pts) => pts.concat(pts.slice().reverse().map((p) => [-p[0], p[1], p[2]]));    // sağ yarısı verilen simetrik çokgen
  const dik = (w, l, r, n, x, z) => yuvarla([[w / 2, -l / 2, r], [w / 2, l / 2, r], [-w / 2, l / 2, r], [-w / 2, -l / 2, r]], n || 3).map((p) => [p[0] + (x || 0), p[1] + (z || 0)]);
  /* düz levha: dis çokgeni ve delikleri xz düzleminde, y0'dan yukarı t kalınlıkta; o: {pah, kenar: kesit rengi, kmal: kesit malzemesi, alt: false ise alt yüz çizilmez, kabuk: yalnız yan yüz} */
  const levha = (b, P, dis, delik, y0, t, renk, o) => {
    o = o || {};
    const SU = THREE.ShapeUtils, V = (a, sol) => { const q = a.map((p) => new THREE.Vector2(p[0], p[1])); if (SU.isClockWise(q) === sol) q.reverse(); return q; };
    const K = [V(dis, true)].concat((delik || []).map((d) => V(d, false))), c = o.pah || 0;
    // köşelerin dışa bakan yönü (delikte içe): pah ve yumuşak kenar ışığı için
    const N = K.map((q) => q.map((p, i) => {
      const a = q[(i + q.length - 1) % q.length], d = q[(i + 1) % q.length], u = new THREE.Vector2(p.y - a.y, a.x - p.x).normalize(), w = new THREE.Vector2(d.y - p.y, p.x - d.x).normalize();
      return { u, w, m: u.clone().add(w).normalize(), yum: u.dot(w) > 0.8, k: Math.min(1.6, 1 / Math.max(0.5, Math.sqrt((1 + u.dot(w)) / 2))) };
    }));
    const ic = K.map((q, i) => (i ? q : q.map((p, j) => new THREE.Vector2(p.x - N[i][j].m.x * c * N[i][j].k, p.y - N[i][j].m.y * c * N[i][j].k))));   // pah yalnız dış kenarda
    const F = SU.triangulateShape(ic[0], ic.slice(1)), T = [].concat(...ic), p = [], n = [], y1 = y0 + t;
    if (!o.kabuk) for (const f of F) {
      for (const i of [f[0], f[2], f[1]]) { p.push(T[i].x, y1, T[i].y); n.push(0, 1, 0); }
      if (o.alt !== false) for (const i of f) { p.push(T[i].x, y0, T[i].y); n.push(0, -1, 0); }
    }
    b.ham(p, n, P, renk);
    p.length = n.length = 0;
    const dort = (A, Ay, B, By, na, nb, ty) => {                            // iki köşe çizgisi arasında yan yüz: A alt, B üst; ty: normalin y payı
      const [a0, a1] = A, [b0, b1] = B, h = Math.sqrt(1 - ty * ty);
      p.push(a0.x, Ay, a0.y, b0.x, By, b0.y, a1.x, Ay, a1.y, a1.x, Ay, a1.y, b0.x, By, b0.y, b1.x, By, b1.y);
      for (const q of [na, na, nb, nb, na, nb]) n.push(q.x * h, ty, q.y * h);
    };
    K.forEach((q, i) => q.forEach((v, j) => {
      const s = (j + 1) % q.length, na = N[i][j].yum ? N[i][j].m : N[i][j].w, nb = N[i][s].yum ? N[i][s].m : N[i][s].u, D = [v, q[s]], I = [ic[i][j], ic[i][s]];
      if (i || !c) dort(D, y0, D, y1, na, nb, 0);
      else {
        dort(D, y0 + c, D, y1 - c, na, nb, 0);
        dort(D, y1 - c, I, y1, na, nb, 0.707);
        if (o.alt !== false) dort(I, y0, D, y0 + c, na, nb, -0.707);
      }
    }));
    const m = b.m;
    b.m = o.kmal || (m === KARBON ? KESIK : m);
    b.ham(p, n, P, o.kenar == null ? (m === KARBON ? C.kesik : renk) : o.kenar);
    b.m = m;
  };
  const kablo = (b, pts, r, renk, seg, kenar) => {
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), seg || 6, r, kenar || 4, false), null, renk);
  };
  // yuvarlak köşeli kutu (yumuşak kenarlı): ekseni z
  const sis = (b, P, w, h, l, x, y, z, renk, n, r, N) => {
    const e = r || Math.min(w, h) * 0.12, q = n || 7;
    const g = loft([{ z: z - l / 2, w: w / 2 - e, h: h / 2 - e, y, n: q }, { z: z - l / 2 + e, w: w / 2, h: h / 2, y, n: q }, { z: z + l / 2 - e, w: w / 2, h: h / 2, y, n: q }, { z: z + l / 2, w: w / 2 - e, h: h / 2 - e, y, n: q }], N || 24);
    if (x) g.translate(x, 0, 0);
    b.add(g, P, renk);
  };

  /* ---------- pervane ---------- */
  // kırık pervanede kanatların kalan boyu (seviye 0: sağlam … 4: kökten kopuk)
  const KESIK_BOY = [[1], [0.9, 1], [0.7, 0.94, 1], [0.36, 0.6, 0.88], [0.15, 0.12, 0.17]];
  const seviyeOf = (d) => (d > 0.97 ? 0 : d > 0.8 ? 1 : d > 0.5 ? 2 : d > 0.05 ? 3 : 4);
  const perOnbellek = {};
  const perGeo = (pe, sev, renk) => {
    const key = [pe.cap, pe.hatve, pe.kanat, sev, renk].join('|');
    if (perOnbellek[key]) return perOnbellek[key];
    const b = new U.Builder(0.05), R = pe.cap * 0.0127, H = pe.hatve * 0.0254, n = pe.kanat, rg = 0.0036 + R * 0.044, boy = R - rg;
    const cm = R * 2 * [0, 0, 0.086, 0.092, 0.092, 0.108][Math.min(5, n)], ducted = n > 4 || pe.cap < 3.2;
    const kiris = (t) => cm * (t < 0.42 ? 0.6 + 0.4 * Math.sin((t / 0.42) * Math.PI * 0.5) : 1 - (ducted ? 0.16 : 0.46) * Math.pow((t - 0.42) / 0.58, 1.7)) * (t > 0.93 ? Math.sqrt(Math.max(0.05, 1 - Math.pow((t - 0.93) / 0.075, 2))) : 1);
    const kal = (t) => Math.max(0.0007, cm * 0.15 * (1 - 0.72 * t));
    // kesit: hücum kenarı, üst iki nokta, firar kenarı, alt iki nokta (x: kiriş boyunca, y: kalınlık)
    const KES = [[-0.5, 0.02], [-0.24, 0.62], [0.16, 0.52], [0.5, -0.06], [0.14, -0.2], [-0.26, -0.34]];
    for (let k = 0; k < n; k++) {
      const kes = KESIK_BOY[sev][Math.min(k, KESIK_BOY[sev].length - 1)], A = (k / n) * TAU, S = sev > 3 ? 2 : 8, P = [], I = [];
      for (let i = 0; i <= S; i++) {
        const t = kes * Math.pow(i / S, i === S || kes < 1 ? 1 : 0.92), r = rg * 0.8 + (boy + rg * 0.2) * t, c = kiris(t), be = Math.min(0.72, Math.atan(H / (TAU * r))), d = kal(t);
        const kay = cm * (0.2 * Math.sin(t * 2.7) - 0.5 * t * t * t), cb = Math.cos(be), sb = Math.sin(be);
        for (const [u, v] of KES) {
          const x = u * c + kay, y = v * d, uc = i === S && kes < 1 ? u * boy * 0.1 : 0;                                  // kırık uç eğik kopar
          P.push(r + uc, y * cb - x * sb, x * cb + y * sb);
        }
      }
      for (let i = 0; i < S; i++) for (let j = 0; j < 6; j++) { const a = i * 6 + j, c = i * 6 + ((j + 1) % 6), d = a + 6, e = c + 6; I.push(a, c, d, c, e, d); }
      const u = S * 6;
      I.push(u, u + 1, u + 5, u + 1, u + 4, u + 5, u + 1, u + 2, u + 4, u + 2, u + 3, u + 4);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
      b.add(g, TR(0, 0, 0, 0, A, 0), renk);
    }
    const h = 0.003 + R * 0.052;
    b.m = MAT;
    torna2(b, [[0, -h / 2], [rg * 0.96, -h / 2], [rg, -h * 0.3], [rg, h * 0.3], [rg * 0.9, h / 2], [0, h / 2]], 14, renk);
    // somun (küçük motorlarda iki vida)
    const kucuk = pe.cap < 4, rs = kucuk ? 0.0011 : 0.0024 + R * 0.028;
    if (kucuk) for (const s of [-1, 1]) torna2(b, [[rs, h / 2], [rs, h / 2 + 0.0012], [0, h / 2 + 0.0012]], 6, 0xb9bec4, s * rg * 0.5);
    else torna2(b, [[rs, h / 2], [rs, h / 2 + rs * 0.85], [rs * 0.8, h / 2 + rs * 1.15], [0, h / 2 + rs * 1.15]], 6, 0x23262a);
    const g = b.build();
    g.userData.shared = true;
    return (perOnbellek[key] = g);
  };
  function torna2(b, pr, n, renk, x) { const k = new Kur(); torna(k, null, pr, n, 0xffffff); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.nor, 3)); b.add(g, x ? TR(x, 0, 0) : null, renk); }

  // dönen pervanenin bulanık diski: kanat sayısı kadar hayalet, uçta ince halka
  const diskler = {};
  const diskDoku = (n) => {
    if (diskler[n]) return diskler[n];
    const S = 128, cv = canvas(S, S), g = cv.getContext('2d'), id = g.createImageData(S, S), d = id.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = ((x + 0.5) / S) * 2 - 1, dy = ((y + 0.5) / S) * 2 - 1, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), i = (y * S + x) * 4;
      const dol = U.smoothstep(0.08, 0.26, r) * (1 - U.smoothstep(0.95, 1, r)) * (0.62 - 0.2 * r), hay = Math.pow(0.5 + 0.5 * Math.cos(a * n - r * 0.9), 3);
      const uc = Math.exp(-Math.pow((r - 0.95) / 0.03, 2));
      const al = r < 1 ? Math.max(dol * (0.5 + 0.5 * hay), uc * 0.42) : 0, c = 200 + uc * 55;
      d[i] = d[i + 1] = d[i + 2] = c; d[i + 3] = U.clamp(al, 0, 1) * 255;
    }
    g.putImageData(id, 0, 0);
    return (diskler[n] = ctex(cv, true));
  };
  const diskGeo = {};
  const diskG = (renk) => {
    if (diskGeo[renk]) return diskGeo[renk];
    const g = new THREE.CircleGeometry(1, 40), c = lin(renk), a = new Float32Array(g.attributes.position.count * 3);
    g.rotateX(-Math.PI / 2);
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.userData.shared = true;
    return (diskGeo[renk] = g);
  };

  /* ---------- parçalar ---------- */
  // motorun ölçüsü adından okunur (2207: 22 mm çap, 7 mm sargı yüksekliği); ad uymazsa kütlesinden kestirilir
  const motorOlcu = (m) => {
    const e = /^(\d\d)(\d\d)(?:[.,](\d))?/.exec(m.ad || ''), g = Math.cbrt(m.kutle * 1000);
    const cap = e ? +e[1] : 6.8 * g, yuk = e ? +e[2] + (e[3] ? e[3] / 10 : 0) : (m.kutle * 1e5) / (cap * cap);
    const R = (cap * 1.04 + 4.8) / 2000, taban = 0.0022 + R * 0.12, can = yuk / 1000 + 0.0032 + R * 0.1;
    return { R, ic: cap / 2000, taban, can, boy: taban + 0.0013 + can };
  };
  const motor = (b, P, o, renk) => {
    const R = o.R, y1 = o.taban + 0.0013, y2 = o.boy, r2 = R * 0.9, n = R > 0.0125 ? 20 : 15;
    b.m = METAL;
    torna(b, P, [[R * 0.86, 0], [R * 0.94, o.taban * 0.4], [R * 0.8, o.taban], [o.ic * 0.9, o.taban]], n, 0x2b2e33);
    b.m = [110, 200, 0];
    torna(b, P, [[o.ic * 0.97, o.taban * 0.9], [o.ic * 0.97, y1 + o.can * 0.5]], n, C.bakir);
    torna(b, P, [[r2, y2 - 0.0022], [0, y2 - 0.0022]], n, 0x8a4a22);                        // pencerelerden görünen sargı
    b.m = [92, 225, 0];
    torna(b, P, [[r2, y1], [R, y1], [R, y1 + o.can * 0.6]], n, 0x33373c);
    b.m = METAL;
    torna(b, P, [[R * 1.012, y1 + o.can * 0.6], [R * 1.012, y2 - 0.0018], [R * 0.93, y2]], n, renk);
    // üst kapak: beş kollu, arası açık
    const del = [];
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, u = 0.42; del.push([[0.4, a - u * 0.5], [0.8, a - u], [0.8, a + u], [0.4, a + u * 0.5]].map(([r, t]) => [Math.cos(t) * r * R, Math.sin(t) * r * R])); }
    levha(b, P, daire(0, 0, R * 0.935, n), del, y2 - 0.0014, 0.0014, 0x6d747c, { alt: false });
    torna(b, P, [[R * 0.17, y2], [R * 0.17, y2 + 0.003], [0, y2 + 0.003]], 8, C.celik);
  };
  // kapasiteye göre lityum polimer paket ya da silindir hücreli lityum iyon paket; taban y'de. Döner: üst yükseklik, boy, en
  const bataryaOlcu = (ba) => {
    if (ba.tur === 'liion') {
      const n = Math.max(1, Math.round(ba.mah / 3000)), r = 0.0093;
      return { iyon: true, kat: n, r, w: r * 6 + 0.001, h: r * 4 + 0.001, l: 0.0655 * n + 0.002 };
    }
    const l = 0.077 * Math.pow(ba.mah / 1300, 0.426), w = 0.037 * Math.pow(ba.mah / 1300, 0.25);
    return { l, w, h: ba.kutle / 1950 / (l * w) };
  };
  const batarya = (b, o, y, z, renk) => {
    const { w, h, l } = o, yc = y + h / 2, arka = z + l / 2, on = z - l / 2;
    if (o.iyon) {
      b.m = [70, 10, 0];
      for (let i = -1; i <= 1; i++) for (const s of [0, 1]) {
        const x = i * o.r * 2, cy = y + o.r + s * o.r * 1.98;
        for (let k = 0; k < o.kat; k++) { b.m = [80, 20, 0]; torna(b, TR(x, cy, on + 0.0655 * (k + 1), -Math.PI / 2, 0, 0), k ? [[o.r * 0.6, 0], [o.r * 0.985, 0], [o.r * 0.985, 0.0642]] : [[o.r * 0.985, 0], [o.r * 0.985, 0.063], [o.r * 0.6, 0.0642]], o.kat > 1 ? 10 : 14, (i + s + k) & 1 ? 0x2f6f63 : 0x35786b); }
        b.m = METAL; cyl(b, null, o.r * 0.6, l - 0.001, 8, x, cy, z, C.acik, 'z');
      }
      b.m = [90, 0, 0];
      for (const e of [on + 0.012, arka - 0.012]) levhaZ(b, dik(w + 0.0016, h + 0.0016, 0.008, 3), [dik(w - 0.001, h - 0.001, 0.0075, 3)], e, 0.008, yc, C.siyah);
      box(b, null, w * 0.7, h * 0.55, 0.003, 0, yc, arka + 0.0015, C.kart);
    } else {
      b.m = [96, 0, 0];
      sis(b, null, w, h, l, 0, yc, z, 0x1c1e22, 9, 0.0032, 20);
      const serit = (u, en, r) => sis(b, null, w + 0.0005, h + 0.0005, en, 0, yc, on + u, r, 9, 0.0002, 16);
      serit(l * 0.14, l * 0.11, renk); serit(l * 0.225, 0.0018, C.beyaz); serit(l * 0.27, 0.0036, 0x50565d);
      b.m = MAT; sis(b, null, w * 0.93, h * 0.93, 0.004, 0, yc, arka + 0.0012, 0x2a2d31, 9, 0.0004, 16);
    }
    // ana uçlar ve sarı fiş, denge ucu
    b.m = KABLO;
    const kr = 0.0011 + l * 0.009, fy = y - 0.002, fz = arka + 0.017;
    kablo(b, [[0.006, yc + h * 0.12, arka], [0.007, yc + h * 0.1, arka + 0.012], [0.0055, fy + h * 0.25, fz + 0.004], [0.004, fy + 0.004, fz]], kr, C.kirmizi, 7, 5);
    kablo(b, [[-0.006, yc + h * 0.12, arka], [-0.007, yc + h * 0.1, arka + 0.012], [-0.0055, fy + h * 0.25, fz + 0.004], [-0.004, fy + 0.004, fz]], kr, C.siyah, 7, 5);
    b.m = PLASTIK;
    box(b, null, 0.0155, 0.0085, 0.0145, 0, fy - 0.0005, fz - 0.002, C.sari);
    kablo(b, [[w * 0.3, yc + h * 0.3, arka], [w * 0.42, yc + h * 0.28, arka + 0.008], [w * 0.53, yc, arka - l * 0.06], [w * 0.52, yc - h * 0.1, arka - l * 0.2]], 0.0013, C.acik, 6, 4);
    box(b, null, 0.004, 0.006, 0.013, w * 0.52, yc - h * 0.12, arka - l * 0.24, C.beyaz);
  };
  // xy düzleminde çizilmiş levha, z boyunca t kalınlıkta (kayış, kelepçe)
  const levhaZ = (b, dis, delik, z, t, y, renk, o) => levha(b, TR(0, y || 0, z - t / 2, Math.PI / 2, 0, 0).multiply(TR(0, 0, 0)), dis.map((p) => [p[0], -p[1]]), (delik || []).map((d) => d.map((p) => [p[0], -p[1]])), 0, t, renk, o);
  // batarya kayışı: üst plakayla bataryayı birlikte sarar
  const kayis = (b, w, y0, y1, z, en, renk) => {
    const h = y1 - y0, t = 0.0011;
    b.m = KUMAS;
    levhaZ(b, dik(w + 2 * t, h + 2 * t, 0.004, 2), [dik(w, h, 0.0032, 2)], z, en, (y0 + y1) / 2, 0x17191b);
    for (const s of [-1, 1]) levhaZ(b, dik(w + 2 * t + 0.0004, h + 2 * t + 0.0004, 0.004, 2), null, z + s * en * 0.36, 0.0012, (y0 + y1) / 2, renk, { kabuk: true });
    b.m = METAL;
    levhaZ(b, dik(0.0035, en * 0.7, 0.001, 1), null, z, en * 1.12, y0 + h * 0.45, C.acik);
  };
  // uçuş bilgisayarı ve motor sürücüsü: iki kat kart, yongalar, sönümleyici ayaklar, kondansatör
  const yigin = (b, y, z, s, h) => {
    const w = 0.036 * s, kat = [[y + 0.004 * s, C.kart2, 0.0016], [y + 0.0125 * s, C.kart, 0.0014]];
    b.m = PLASTIK;
    for (const x of [-1, 1]) for (const q of [-1, 1]) cyl(b, null, 0.0019 * s, h, 6, x * 0.0153 * s, y + h / 2, z + q * 0.0153 * s, 0x2a2d31);
    for (const [yk, renk, t] of kat) { b.m = KART; levha(b, TR(0, 0, z), dik(w, w, 0.004 * s, 2), null, yk, t, renk); }
    const kutu = (w2, h2, d, x, yy, zz, r) => box(b, null, w2 * s, h2 * s, d * s, x * s, yy, z + zz * s, r);
    b.m = [120, 20, 0];
    for (let i = 0; i < 4; i++) for (const x of [-1, 1]) kutu(0.0052, 0.0016, 0.0052, x * 0.0118, kat[0][0] + 0.0024, -0.0105 + i * 0.007, 0x17191c);
    kutu(0.0078, 0.0014, 0.0078, 0, kat[1][0] + 0.0021, 0.001, 0x101214);
    kutu(0.004, 0.0012, 0.003, 0.009, kat[1][0] + 0.002, 0.009, 0x24282c); kutu(0.003, 0.0012, 0.004, -0.01, kat[1][0] + 0.002, -0.008, 0x24282c);
    b.m = METAL; kutu(0.0086, 0.003, 0.0062, 0, kat[1][0] + 0.0028, -0.0155, C.acik);
    b.m = ALTIN;
    for (const x of [-1, 1]) for (let i = 0; i < 5; i++) kutu(0.0022, 0.0004, 0.0028, x * 0.0165, kat[0][0] + 0.0018, -0.0112 + i * 0.0056, C.altin);
    b.m = PLASTIK;
    cyl(b, null, 0.0048 * s, 0.016 * s, 12, 0, y + 0.006 * s, z + 0.026 * s, 0x1c2a4a, 'x');
    b.m = METAL; cyl(b, null, 0.0044 * s, 0.0163 * s, 12, 0, y + 0.006 * s, z + 0.026 * s, C.acik, 'x');
  };
  // görüntü vericisi ve ısı alıcısı
  const verici = (b, y, z, s) => {
    b.m = KART; box(b, null, 0.028 * s, 0.0016, 0.024 * s, 0, y, z, C.kart2);
    b.m = METAL; box(b, null, 0.025 * s, 0.0034 * s, 0.02 * s, 0, y + 0.0026 * s, z, 0x3a3f45);
    for (let i = 0; i < 6; i++) box(b, null, 0.025 * s, 0.0026 * s, 0.0011 * s, 0, y + 0.0055 * s, z + (-0.0085 + i * 0.0034) * s, 0x4a5058);
  };
  // mantar anten: yatağı renkli parça, eğik gövde, üstte yassı başlık
  const mantar = (b, x, y, z, boy, yat, yana, renk) => {
    b.m = MAT;
    box(b, null, 0.013, 0.011, 0.012, x, y, z - 0.002, renk, -yat * 0.6, 0, 0);
    b.m = METAL; along(b, null, 0.0034, 0.009, 8, x, y, z, yana, Math.cos(yat), Math.sin(yat), C.altin);
    b.m = PLASTIK;
    const d = along(b, null, 0.0021, boy, 7, x, y, z, yana, Math.cos(yat), Math.sin(yat), C.siyah);
    const q = new THREE.Matrix4().compose(new THREE.Vector3(x + d.x * boy, y + d.y * boy, z + d.z * boy), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), new THREE.Vector3(1, 1, 1));
    torna(b, q, [[0, -0.003], [0.0058, -0.003], [0.0082, 0.0005], [0.0082, 0.0052], [0.006, 0.0088], [0, 0.0098]], 14, C.koyu);
    torna(b, q, [[0.00835, 0.0014], [0.00835, 0.003]], 14, renk);
  };
  // alıcı anteni: iki ince çubuk (T biçimli)
  const alici = (b, x, y, z, boy, yon) => {
    b.m = PLASTIK;
    for (const s of [-1, 1]) along(b, null, 0.0011, boy, 5, x + s * 0.004, y, z, s * yon[0], yon[1], yon[2], s > 0 ? C.siyah : 0x24272b);
  };
  const uydu = (b, y, z, renk) => {                                        // konum alıcısı
    b.m = MAT; box(b, null, 0.024, 0.004, 0.024, 0, y, z, renk);
    b.m = PLASTIK; levha(b, TR(0, 0, z), dik(0.022, 0.022, 0.003, 2), null, y + 0.002, 0.0045, 0x24272b, { pah: 0.0006, alt: false });
    b.m = [150, 0, 0]; box(b, null, 0.0165, 0.0032, 0.0165, 0, y + 0.0077, z, 0xc9b48a);
    b.m = METAL; cyl(b, null, 0.0012, 0.0006, 8, 0, y + 0.0096, z, C.acik);
  };
  const ayaklik = (b, x, y0, y1, z, r, renk) => { b.m = [70, 215, 0]; cyl(b, null, r, y1 - y0, 8, x, (y0 + y1) / 2, z, renk); b.m = METAL; cyl(b, null, r * 0.75, y1 - y0 + 0.0072, 6, x, (y0 + y1) / 2, z, 0x3b3f44); };

  /* ---------- pilot kamerası: kendi ekseninde döner (setGimbal) ---------- */
  const kameraBas = (s) => {
    const b = new Kur();
    b.m = PLASTIK;
    sis(b, null, 0.019 * s, 0.019 * s, 0.017 * s, 0, 0, 0.001 * s, C.koyu, 6, 0.0012 * s, 16);
    b.m = METAL;
    for (const x of [-1, 1]) cyl(b, null, 0.0024 * s, 0.0215 * s, 8, x * 0.0002, 0, 0, C.celik, 'x');
    torna(b, TR(0, 0, -0.0075 * s, -Math.PI / 2, 0, 0), [[0.0072 * s, 0], [0.0072 * s, 0.006 * s], [0.0084 * s, 0.007 * s], [0.0084 * s, 0.0115 * s], [0.0066 * s, 0.0122 * s]], 16, 0x2a2d32);
    mercek(b, TR(0, 0, -0.0192 * s), 0.0068 * s, 0.0026 * s, 14);
    b.m = KROM; torna(b, TR(0, 0, -0.0075 * s, -Math.PI / 2, 0, 0), [[0.0086 * s, 0.0092 * s], [0.0086 * s, 0.0098 * s]], 16, C.celik);
    return b;
  };

  /* ---------- yük ---------- */
  // o: {y: oturduğu yükseklik, z, alt: gövde altındaki boşluk (m) ya da 0, ty: gövde altının yüksekliği, egim}
  const yuk = (b, y, o, renk) => {
    if (y.tur === 'kamera') {                                              // aksiyon kamerası: renkli yatak içinde, öne açılı
      const s = Math.cbrt(y.kutle / 0.154), w = 0.071 * s, h = 0.05 * s, l = 0.03 * s;
      const P = TR(0, o.y + h * 0.56 + 0.003, o.z, o.egim, 0, 0);
      b.m = MAT;
      levhaZP(b, P, dik(w + 0.007, h + 0.007, 0.008 * s, 3), [dik(w, h, 0.006 * s, 3)], 0.002 * s, l * 0.72, renk);
      box(b, null, w * 0.62, 0.008 * s + 0.004, l * 0.9, 0, o.y + 0.004 * s, o.z + 0.002, renk);
      b.m = PLASTIK; levhaZP(b, P, dik(w, h, 0.006 * s, 3), null, 0, l, 0x3a3e44, { pah: 0.0012 * s });
      b.m = MAT; levhaZP(b, P, dik(w * 0.93, h * 0.9, 0.005 * s, 2), null, -l / 2 - 0.0004, 0.0016, C.siyah);
      const Q = mul(P, TR(w * 0.24, h * 0.17, -l / 2, -Math.PI / 2, 0, 0));
      b.m = PLASTIK; torna(b, Q, [[0.0132 * s, 0], [0.0132 * s, 0.0052 * s], [0.0118 * s, 0.0064 * s], [0.0098 * s, 0.0058 * s]], 20, 0x202327);
      mercek(b, mul(P, TR(w * 0.24, h * 0.17, -l / 2 - 0.0048 * s)), 0.0102 * s, 0.0024 * s, 18);
      b.m = [60, 60, 0]; levhaZP(b, mul(P, TR(-w * 0.22, h * 0.02, 0)), dik(w * 0.36, h * 0.44, 0.002 * s, 2), null, -l / 2 - 0.0012, 0.0012, 0x15181b);
      return;
    }
    if (y.tur === 'sensor') {                                              // döner başlıklı ölçüm algılayıcısı
      const r = 0.031, asili = o.alt > 0.055, yy = asili ? o.ty - 0.03 : o.y + 0.026, P = TR(0, yy, o.z);
      b.m = METAL;
      torna(b, P, [[0, -0.021], [r * 0.94, -0.021], [r, -0.018], [r, -0.0125], [r * 0.93, -0.0115]], 28, 0x9ea4aa);
      b.m = CAM; torna(b, P, [[r * 0.93, -0.0115], [r * 0.93, 0.0095]], 28, 0x0b0d12);
      b.m = METAL;
      torna(b, P, [[r * 0.93, 0.0095], [r, 0.0105], [r, 0.0165], [r * 0.94, 0.0195], [0, 0.0195]], 28, 0x9ea4aa);
      torna(b, P, [[r * 1.003, 0.0122], [r * 1.006, 0.0122], [r * 1.006, 0.0146], [r * 1.003, 0.0146]], 28, renk);
      b.m = MAT; box(b, null, 0.034, asili ? 0.013 : 0.007, 0.03, 0, asili ? o.ty - 0.0045 : o.y + 0.002, o.z, renk);
      return;
    }
    // kargo kutusu: gövde altına, sığmıyorsa bataryanın üstüne kayışla bağlanır
    const alta = o.alt > 0.045, h = alta ? Math.min(0.072, o.alt - 0.008) : 0.05, w = alta ? 0.126 : 0.08, l = alta ? 0.168 : 0.11, yc = alta ? o.ty - 0.004 - h / 2 : o.ust + h / 2 + 0.002, z = alta ? o.kz || 0 : o.bz;
    b.m = [150, 0, 0];
    levha(b, TR(0, 0, z), dik(w, l, 0.012, 3), null, yc - h / 2, h * 0.7, 0xb98a4e, { pah: 0.003 });
    levha(b, TR(0, 0, z), dik(w + 0.005, l + 0.005, 0.013, 3), null, yc + h * 0.2, h * 0.3, 0xa97a40, { pah: 0.0025 });
    b.m = KUMAS;
    for (const s of [-1, 1]) levhaZ(b, dik(w + 0.0085, h + 0.003, 0.012, 3), [dik(w + 0.0055, h, 0.011, 3)], z + s * l * 0.27, 0.017, yc, 0x1b1d20);
    b.m = METAL;
    for (const s of [-1, 1]) for (const x of [-1, 1]) box(b, null, 0.004, 0.012, 0.021, x * (w / 2 + 0.0045), yc + h * 0.08, z + s * l * 0.27, C.celik);
  };
  const levhaZP = (b, P, dis, delik, z, t, renk, o) => levha(b, mul(P, TR(0, 0, z - t / 2, Math.PI / 2, 0, 0)), dis.map((p) => [p[0], -p[1]]), (delik || []).map((d) => d.map((p) => [p[0], -p[1]])), 0, t, renk, o);

  /* ---------- gövdeler ---------- */
  // ortak ölçüler; her gövde işlevi {yPer, yKam, zKam, kS, ust, zArka, yArka, bz} döndürür
  const kolCiz = (b, O, i, y, t, w0, w1, rp) => {
    const m = O.yer[i], L = Math.hypot(m.x, m.z), P = TR(0, 0, 0, 0, Math.atan2(-m.z, m.x), 0), d = [], n = 12, bo = L - rp * 0.9;
    const yan = [[0.006, w0], [L * 0.3, w0 * 0.98], [L * 0.52, w1], [bo - rp * 0.7, w1]];
    for (const q of yan) d.push([q[0], q[1] / 2]);
    const a0 = Math.PI - Math.asin(Math.min(0.95, (w1 * 0.62) / rp));
    for (let k = 0; k <= n; k++) { const a = a0 - (k / n) * 2 * a0; d.push([L + Math.cos(a) * rp, Math.sin(a) * rp]); }
    for (const q of yan.slice().reverse()) d.push([q[0], -q[1] / 2]);
    b.m = KARBON;
    const yar = w0 > 0.0105 ? [yuvarla([[L * 0.34, w1 * 0.16, 0.001], [L * 0.62, w1 * 0.13, 0.001], [L * 0.62, -w1 * 0.13, 0.001], [L * 0.34, -w1 * 0.16, 0.001]], 1)] : null;
    levha(b, P, d, yar, y, t, C.karbon, { pah: 0.0005 });
    return { P, L };
  };
  const motorKablo = (b, O, i, y, w) => {                                  // kol boyunca üç faz kablosu ve bantlar
    const m = O.yer[i], L = Math.hypot(m.x, m.z), ux = m.x / L, uz = m.z / L, R = O.mo.R;
    b.m = KABLO;
    for (let q = -1; q <= 1; q++) {
      const k = q * 0.0021, F = (l, yy, s) => [ux * l - uz * k * s, y + yy, uz * l + ux * k * s];
      kablo(b, [F(L - R * 0.7, 0.0022, 1.4), F(L - R * 1.5, 0.0014, 1), F(L * 0.45, 0.0012, 1), F(O.H[0] * 0.72, 0.003, 1.3), F(O.H[0] * 0.42, 0.0052, 2)], 0.00085 + O.k.kol * 0.0025, [0x1b1d20, 0x24272b, 0x17191b][q + 1], 5, 3);
    }
    b.m = KUMAS;
    box(b, TR(0, 0, 0, 0, Math.atan2(-m.z, m.x), 0), 0.0075, 0.0034, w * 1.06, L * 0.62, y + 0.0006, 0, 0x101113);
  };

  // düz kollu gövde: yarış, akrobasi ('x') ve uzun menzil ('uzun')
  const govdeX = (b, O) => {
    const { k, H, mo, renk } = O, uzun = k.govde === 'uzun', t = 0.0032 + k.kol * 0.0165, taban = -k.f.rest, s = U.clamp(H[2] / 0.15, 0.85, 1.25);
    const yk = taban + 0.005, yo = yk + t, hs = H[1] * 0.62, yu = yo + 0.002 + hs, w0 = 0.006 + k.kol * 0.058, w1 = w0 * 0.78, rp = mo.R * 0.92 + 0.0014;
    const L = H[2], W = H[0];
    for (let i = 0; i < 4; i++) {
      kolCiz(b, O, i, yk, t, w0, w1, rp);
      const m = O.yer[i];
      b.m = MAT;                                                           // motor altı yumuşak ayak
      torna(b, TR(m.x, taban, m.z), [[0, 0], [rp * 0.72, 0], [rp * 0.86, 0.0014], [rp * 0.94, 0.005 + t * 0.5], [rp * 1.04, 0.005 + t * 0.5]], 16, renk);
      motor(b, TR(m.x, yo, m.z), mo, O.mRenk);
      motorKablo(b, O, i, yo, w1);
    }
    b.m = KARBON;
    // alt ve orta plaka
    const alt = aynala([[W * 0.3, -L * 0.5, 0.004], [W * 0.42, -L * 0.36, 0.006], [W * 0.55, -L * 0.12, 0.008], [W * 0.55, L * 0.12, 0.008], [W * 0.42, L * 0.36, 0.006], [W * 0.34, L * 0.5, 0.004]]);
    levha(b, null, yuvarla(alt, 2), [dik(W * 0.34, L * 0.12, 0.003, 2, 0, -L * 0.31), dik(W * 0.34, L * 0.12, 0.003, 2, 0, L * 0.31)], yk - 0.002, 0.002, C.karbon, { pah: 0.0004 });
    levha(b, null, yuvarla(alt.map((p) => [p[0] * 0.98, p[1] * 0.98, p[2]]), 2), null, yo, 0.002, C.karbon, { pah: 0.0004, alt: false });
    // dikmeler ve üst plaka
    const dx = W * 0.36, dz = [-L * 0.4, -L * 0.15, L * 0.15, L * 0.42];
    for (const z of dz) for (const x of [-1, 1]) ayaklik(b, x * dx * (Math.abs(z) > L * 0.3 ? 0.86 : 1), yo + 0.002, yu, z, 0.0025 * s, renk);
    const uz = [-L * 0.45, L * 0.47], delik = [];
    for (const z of [-0.27, 0.3]) delik.push(dik(W * 0.36, L * 0.08, 0.0025, 2, 0, L * z));
    for (const x of [-1, 1]) for (const z of [-0.06, 0.12]) delik.push(dik(0.0032, L * 0.12, 0.0015, 1, x * W * 0.3, L * z));
    b.m = KARBON;
    levha(b, null, yuvarla(aynala([[W * 0.26, uz[0], 0.004], [W * 0.44, uz[0] + L * 0.1, 0.006], [W * 0.46, 0, 0.004], [W * 0.44, uz[1] - L * 0.1, 0.006], [W * 0.3, uz[1], 0.004]]), 2), delik, yu, 0.002, C.karbon, { pah: 0.0004 });
    // kamera yanaklıkları ve burun koruması
    const yc = yo + 0.002 + hs * 0.5, zk = -L * 0.5 + 0.006, ks = Math.min(1, hs / 0.0215);
    b.m = KARBON;
    for (const x of [-1, 1]) {
      const P = TR(x * 0.0116 * ks + (x > 0 ? 0 : -0.002), 0, 0, 0, 0, 0).multiply(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
      levha(b, P, yuvarla([[zk - 0.01, yc - hs * 0.32, 0.005], [zk - 0.01, yc + hs * 0.3, 0.005], [zk + 0.004, yu, 0.002], [zk + 0.02, yu, 0.002], [zk + 0.02, yo + 0.002, 0.002], [zk + 0.002, yo + 0.002, 0.002]], 2), null, 0, 0.002, C.karbon);
    }
    b.m = MAT;
    for (const x of [-1, 1]) sis(b, null, 0.0056, hs * 0.92, 0.012, x * (W * 0.3 + 0.001), yc, -L * 0.45, renk, 5, 0.0014, 10);
    yigin(b, yo + 0.002, 0.002, Math.min(1, W / 0.04), hs);
    verici(b, yo + 0.009, L * 0.31, Math.min(1, W / 0.04));
    // batarya, kayış, sırt
    const ba = O.ba, kam = k.yuk && k.yuk.tur !== 'kargo', kl = kam ? 0.034 * Math.cbrt(k.yuk.kutle / 0.154) + 0.004 : 0, bz = Math.max(-L * 0.45 + kl + ba.l / 2, kam ? 0 : L * 0.03), by = yu + 0.0035;
    b.m = KUMAS; box(b, null, Math.min(W * 0.8, ba.w), 0.0015, Math.min(L * 0.8, ba.l), 0, yu + 0.00275, Math.min(bz, L * 0.04), 0x222528);
    batarya(b, ba, by, bz, renk);
    const kz = ba.l > 0.1 ? [bz - ba.l * 0.22, bz + ba.l * 0.24] : [bz + ba.l * 0.04];
    for (const z of kz) kayis(b, ba.w, yu - 0.0022, by + ba.h, z, Math.min(0.02, ba.l * 0.26), renk);
    // antenler
    const za = L * 0.49, ya = yu - 0.004;
    if (uzun) {
      mantar(b, 0, ya - 0.006, za, 0.062 * s, 1.02, 0, renk);
      const yd = Math.max(yu + 0.03, by + ba.h * 0.72), zd = Math.max(za + 0.004, bz + ba.l / 2 + 0.03);
      b.m = MAT; along(b, null, 0.0032, Math.hypot(yd - yu, zd - za + 0.012), 8, 0, yu, za - 0.012, 0, yd - yu, zd - za + 0.012, renk);
      uydu(b, yd, zd, renk);
      alici(b, 0, yk + 0.001, -L * 0.45, 0.055 * s, [1, 0.05, -0.2]);
    } else {
      mantar(b, 0, ya, za, 0.046, 0.62, 0, renk);
      alici(b, 0, yo + 0.004, L * 0.44, 0.05, [0.8, 0.42, 0.5]);
    }
    return { yPer: yo + mo.boy, yKam: yc, zKam: zk, kS: ks, ust: by + ba.h, yu: yu + 0.002, bz, yArka: yo + 0.007, zArka: L * 0.5, ty: yk - 0.002, kayisZ: kz[kz.length - 1], yz: -L * 0.45 + kl * 0.5 + 0.002, alt: k.f.rest + yk - 0.002 };
  };

  // çemberli gövde: her pervane bir halkanın içinde, altta ve üstte koruma ağı
  const govdeCember = (b, O) => {
    const { k, H, mo, renk } = O, taban = -k.f.rest, R = k.f.D / 2 + 0.0016 + k.f.D * 0.006, e = 0.0026 + k.f.D * 0.03, W = H[0], L = H[2];
    const y0 = taban, hD = Math.max(mo.boy + 0.009, k.f.D * 0.27), y1 = y0 + hD, ym = y0 + 0.0032;
    const ag = (m, y, alt) => {                                            // ağ: üç halka ve kollar
      const P = TR(m.x, y, m.z), kal = 0.0011, q = 0.0007;
      b.m = PLASTIK;
      for (const r of alt ? [] : [0.3, 0.55, 0.79]) torna(b, P, [[R * r + q, 0], [R * r + q, kal], [R * r - q, kal]], 18, 0x202327);
      const n = alt ? 3 : 6;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (alt ? 0.26 : 0), r0 = alt ? -R : R * 0.3; box(b, mul(P, TR(0, 0, 0, 0, a, 0)), R - r0, kal, 0.0013, (R + r0) / 2, kal / 2, 0, 0x202327); }
    };
    for (let i = 0; i < 4; i++) {
      const m = O.yer[i], P = TR(m.x, 0, m.z);
      b.m = MAT;                                                           // halka: içi kavisli, dışı yumuşak
      torna(b, P, [[R, y0], [R + e, y0], [R + e, y0 + hD * 0.62]], 28, 0x24272b);
      torna(b, P, [[R + e, y0 + hD * 0.62], [R + e, y1 - 0.0032], [R + e * 0.68, y1], [R + e * 0.2, y1 - 0.0004], [R, y1 - 0.0045]], 28, renk);
      torna(b, P, [[R, y1 - 0.0045], [R, y0]], 28, 0x2b2e33);
      b.m = KARBON;
      for (let q = 0; q < 3; q++) box(b, mul(P, TR(0, 0, 0, 0, (q / 3) * TAU + 0.5 + i * 0.7, 0)), R, 0.0022, 0.0062, R / 2, ym - 0.0011, 0, C.karbon);
      b.m = MAT; torna(b, P, [[0, y0], [mo.R * 0.7, y0], [mo.R * 0.95, ym]], 14, renk);
      motor(b, TR(m.x, ym, m.z), mo, O.mRenk);
      ag(m, y1 - 0.0013, false); ag(m, y0, true);
    }
    // halkaların üstünde gövde
    const yo = y1 + 0.0012, hs = Math.max(0.0145, H[1] * 0.46), yu = yo + 0.0018 + hs;
    b.m = KARBON;
    const pl = yuvarla(aynala([[W * 0.3, -L * 0.48, 0.004], [W * 0.5, -L * 0.3, 0.006], [W * 0.5, L * 0.32, 0.006], [W * 0.34, L * 0.48, 0.004]]), 2);
    levha(b, null, pl, null, yo, 0.0018, C.karbon, { pah: 0.0004 });
    for (const s of [-1, 1]) for (const q of [-1, 1]) {                    // gövdeyi halkalara bağlayan kulaklar
      const m = O.yer[s < 0 ? (q < 0 ? 0 : 3) : q < 0 ? 1 : 2], ux = m.x - s * (R + e * 0.5) * 0.72, uz2 = m.z - q * (R + e * 0.5) * 0.69;
      box(b, null, Math.abs(ux) * 0.9 + 0.012, 0.0018, 0.009, ux * 0.62, yo + 0.0009, uz2 + q * 0.004, C.karbon);
    }
    for (const z of [-L * 0.36, L * 0.02, L * 0.4]) for (const x of [-1, 1]) ayaklik(b, x * W * 0.4, yo + 0.0018, yu, z, 0.0021, renk);
    b.m = KARBON;
    levha(b, null, pl.map((p) => [p[0] * 0.96, p[1] * 0.97]), [dik(W * 0.4, L * 0.1, 0.002, 2, 0, L * 0.34)], yu, 0.0018, C.karbon, { pah: 0.0004 });
    const kq = Math.min(1, W / 0.044);
    yigin(b, yo + 0.0018, 0.004, kq * 0.82, hs);
    const ks = Math.min(0.9, hs / 0.02), yc = yo + 0.0018 + hs * 0.52, zk = -L * 0.48 + 0.004;
    b.m = MAT;
    for (const x of [-1, 1]) sis(b, null, 0.003, hs, 0.02, x * 0.0118 * ks, yo + 0.0018 + hs / 2, zk + 0.003, renk, 6, 0.001, 12);
    const ba = O.ba, kam = k.yuk && k.yuk.tur !== 'kargo', kl = kam ? 0.034 * Math.cbrt(k.yuk.kutle / 0.154) + 0.003 : 0, bz = Math.max(-L * 0.46 + kl + ba.l / 2, L * 0.04), by = yu + 0.0028;
    b.m = KUMAS; box(b, null, Math.min(W * 0.8, ba.w), 0.001, L * 0.6, 0, yu + 0.0023, L * 0.05, 0x222528);
    batarya(b, ba, by, bz, renk);
    kayis(b, ba.w, yu - 0.002, by + ba.h, bz + ba.l * 0.05, Math.min(0.018, ba.l * 0.28), renk);
    mantar(b, 0, yu - 0.004, L * 0.47, 0.03, 0.6, 0, renk);
    return { yPer: ym + mo.boy, yKam: yc, zKam: zk, kS: ks, ust: by + ba.h, yu: yu + 0.0018, bz, yArka: yo + 0.006, zArka: L * 0.49, ty: yo, kayisZ: bz + ba.l * 0.05, yz: -L * 0.46 + kl * 0.5, alt: 0, halka: [(R + e) * 0.707, y1] };
  };

  // yük taşıyan gövde: boru kollar, iki plaka, kızaklı iniş takımı
  const govdeAgir = (b, O) => {
    const { k, H, mo, renk } = O, taban = -k.f.rest, W = H[0], L = H[2], y0 = -0.03, r = 0.0088, yb = y0 + 0.0025 + r + 0.0015, yu = y0 + 0.0025 + H[1] * 0.52;
    const pl = yuvarla(aynala([[W * 0.4, -L * 0.46, 0.008], [W * 0.62, -L * 0.24, 0.014], [W * 0.62, L * 0.24, 0.014], [W * 0.46, L * 0.46, 0.008]]), 3);
    b.m = KARBON;
    levha(b, null, pl, [dik(W * 0.5, L * 0.13, 0.005, 2, 0, -L * 0.33), dik(W * 0.5, L * 0.13, 0.005, 2, 0, L * 0.33)], y0, 0.0025, C.karbon, { pah: 0.0005 });
    levha(b, null, pl.map((p) => [p[0] * 0.98, p[1]]), [dik(W * 0.3, L * 0.09, 0.004, 2, 0, L * 0.4), dik(0.004, L * 0.2, 0.002, 1, W * 0.44, 0), dik(0.004, L * 0.2, 0.002, 1, -W * 0.44, 0)], yu, 0.0025, C.karbon, { pah: 0.0005 });
    for (let i = 0; i < 4; i++) {
      const m = O.yer[i], Q = Math.hypot(m.x, m.z), ux = m.x / Q, uz = m.z / Q, A = Math.atan2(-m.z, m.x), P = TR(0, 0, 0, 0, A, 0), ko = 0.028;
      b.m = KARBON; along(b, null, r, Q - ko + mo.R * 0.4, 14, ux * ko, yb, uz * ko, ux, 0, uz, C.karbon);
      b.m = [70, 215, 0];
      for (const u of [0.052, 0.085]) box(b, P, 0.011, r * 2 + 0.007, r * 2 + 0.007, u, yb, 0, u < 0.06 ? 0x2a2d31 : renk);
      // motor yatağı
      b.m = METAL; box(b, P, mo.R * 1.7, r * 1.5, r * 2 + 0.006, Q - mo.R * 0.1, yb, 0, 0x2a2d31);
      b.m = KARBON; levha(b, TR(m.x, 0, m.z), daire(0, 0, mo.R * 1.02, 22), null, yb + r + 0.0005, 0.003, C.karbon, { pah: 0.0005 });
      b.m = MAT; torna(b, TR(m.x, 0, m.z), [[0, yb - r - 0.004], [mo.R * 0.7, yb - r - 0.004], [mo.R * 0.92, yb - r + 0.001], [mo.R * 0.92, yb + r - 0.003]], 18, 0x26292e);
      torna(b, TR(m.x, 0, m.z), [[mo.R * 0.92, yb + r - 0.003], [mo.R * 0.92, yb + r + 0.0005]], 18, renk);
      motor(b, TR(m.x, yb + r + 0.0035, m.z), mo, O.mRenk);
    }
    for (const z of [-L * 0.4, L * 0.4]) for (const x of [-1, 1]) ayaklik(b, x * W * 0.4, y0 + 0.0025, yu, z, 0.0036, renk);
    for (const x of [-1, 1]) ayaklik(b, x * W * 0.56, y0 + 0.0025, yu, 0, 0.0036, renk);
    yigin(b, y0 + 0.0025, 0.0, 1.25, yu - y0 - 0.0025);
    verici(b, y0 + 0.012, L * 0.31, 1.15);
    // iniş takımı
    const gx = 0.13, gy = taban + 0.0085, gl = L * 1.05;
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) { const A = [x * W * 0.5, y0 - 0.002, z * L * 0.2], B = [x * gx, gy, z * L * 0.27], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; b.m = KARBON; along(b, null, 0.0052, Math.hypot(d[0], d[1], d[2]), 10, A[0], A[1], A[2], d[0], d[1], d[2], C.karbon); b.m = [70, 215, 0]; box(b, null, 0.02, 0.012, 0.02, A[0] - x * 0.002, y0 - 0.004, A[2], 0x2a2d31); box(b, null, 0.0165, 0.0155, 0.018, B[0], gy + 0.001, B[2], renk); }
      b.m = KARBON; cyl(b, null, 0.0052, gl, 10, x * gx, gy, 0, C.karbon, 'z');
      b.m = MAT; for (const z of [-1, 1]) cyl(b, null, 0.0085, 0.052, 12, x * gx, gy, z * (gl / 2 - 0.03), 0x1a1c1e, 'z');
    }
    // burun: kamera yuvası
    const zk = -L * 0.5 - 0.004, yc = (y0 + yu) / 2 + 0.001;
    b.m = MAT;
    for (const x of [-1, 1]) sis(b, null, 0.005, 0.034, 0.044, x * 0.0148, yc, zk + 0.014, renk, 5, 0.0016, 14);
    const ba = O.ba, by = yu + 0.0045, bz = L * 0.02;
    b.m = KUMAS; box(b, null, W * 0.72, 0.002, L * 0.6, 0, yu + 0.0035, 0, 0x222528);
    batarya(b, ba, by, bz, renk);
    const kz = [bz - ba.l * 0.25, bz + ba.l * 0.25];
    for (const z of kz) kayis(b, ba.w, yu - 0.003, by + ba.h, z, 0.024, renk);
    uydu(b, yu + 0.026, -L * 0.42, renk);
    b.m = KARBON; cyl(b, null, 0.003, 0.024, 8, 0, yu + 0.0135, -L * 0.42, C.karbon);
    mantar(b, W * 0.3, yu, L * 0.46, 0.075, 0.55, 0.32, renk); mantar(b, -W * 0.3, yu, L * 0.46, 0.075, 0.55, -0.32, renk);
    alici(b, 0, yu - 0.004, -L * 0.43, 0.085, [0.86, 0.5, -0.1]);
    return { yPer: yb + r + 0.0035 + mo.boy, yKam: yc, zKam: zk, kS: 1.15, ust: by + ba.h, yu: yu + 0.0025, bz, yArka: y0 + 0.01, zArka: L * 0.47, ty: y0, kayisZ: kz[1], yz: -L * 0.3, alt: k.f.rest + y0 - 0.004, ayak: [gx, gl / 2] };
  };
  const GOVDELER = { x: govdeX, uzun: govdeX, cember: govdeCember, agir: govdeAgir };

  /* ---------- model ---------- */
  let yaziC = null;
  const yazi = () => {
    if (yaziC) return yaziC;
    const cv = canvas(256, 64), q = cv.getContext('2d');
    q.fillStyle = 'rgba(236,241,243,0.95)'; q.font = '800 50px ' + FONT; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('HİSAR', 128, 35);
    return (yaziC = ctex(cv, true));
  };

  M.fpv = (k) => {
    const g = new THREE.Group(), body = new THREE.Group(), pe = k.pervane, f = k.f, canli = k.renk == null ? 0x19d3c5 : k.renk, renk = kis(canli, 0.84), go = UG.PARCALAR.govde[k.secim.g] || {};
    g.add(body);
    const O = { k, renk, H: go.hacim || [0.042, 0.045, 0.15], mo: motorOlcu(k.motor), ba: bataryaOlcu(k.batarya), yer: [-1, 1, 1, -1].map((s, i) => ({ x: s * f.a, z: (i < 2 ? -1 : 1) * f.b })) };
    O.mRenk = 0x9aa1a8;
    const b = new Kur(), ham = k.ham3b && UG.ikiz && UG.ikiz.ag ? UG.ikiz.ag(k.ham3b) : null;
    let S;
    if (ham) {                                                             // kullanıcının kendi modeli: yalnız motor ve pervane eklenir
      S = k.ham3b.yer;
      body.add(ham.mesh);
      if (S.motor) for (const m of O.yer) { b.m = MAT; motor(b, TR(m.x, S.yPer - O.mo.boy, m.z), O.mo, O.mRenk); }
    } else S = (GOVDELER[k.govde] || govdeX)(b, O);
    if (!ham) { b.m = MAT; box(b, null, Math.min(0.034, O.H[0] * 0.7), 0.0062, 0.0036, 0, S.yArka, S.zArka, 0x1d1f22); }
    if (k.yuk && !ham) yuk(b, k.yuk, { y: S.yu, z: S.yz, alt: S.alt, ty: S.ty, ust: S.ust, bz: S.bz, egim: Math.min(22, k.kamera * 0.8) * U.DEG }, renk);

    const mGo = std({ vertexColors: true, map: dokuma(), roughness: 1, metalness: 1, envMapIntensity: 1.1 });
    mGo.onBeforeCompile = malYama;
    const mats = [mGo], sprites = [];
    if (ham) mats.push(ham.mesh.material);
    let ust = S.ust;
    if (b.pos.length) {
      const mesh = b.mesh(mGo);
      mesh.onBeforeRender = tazele;
      body.add(mesh);
      if (!ham) { mesh.geometry.computeBoundingBox(); ust = k.yuk && k.yuk.tur === 'kamera' ? Math.min(mesh.geometry.boundingBox.max.y, S.yu + 0.075) : S.ust; }
    }
    const head = new THREE.Group();
    head.rotation.order = 'ZXY';
    body.add(head);
    if (!ham) {
      const kb = kameraBas(S.kS).mesh(mGo);
      head.position.set(0, S.yKam, S.zKam);
      head.rotation.x = k.kamera * U.DEG;
      head.add(kb);
      // kayışta yazı
      const mDec = std({ map: yazi(), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const w = Math.min(0.03, O.ba.w * 0.74), dec = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), mDec);
      dec.rotation.x = -Math.PI / 2; dec.position.set(0, S.ust + 0.0016, S.kayisZ); dec.onBeforeRender = tazele;
      if (!(k.yuk && k.yuk.tur === 'kargo' && S.alt < 0.045)) { body.add(dec); mats.push(mDec); }
      // kuyruk ışığı
      const lb = new U.Builder(0.05), led = M.hdr(new THREE.MeshBasicMaterial({ color: isik(canli), toneMapped: false }), 3.2), gen = Math.min(0.03, O.H[0] * 0.62);
      for (let i = 0; i < 4; i++) lb.box(gen * 0.17, 0.0032, 0.0014, gen * (-0.375 + i * 0.25), S.yArka, S.zArka + 0.0026, 0xffffff);
      const lm = lb.mesh(led, false);
      lm.geometry.deleteAttribute('color'); lm.onBeforeRender = tazele;
      body.add(lm); mats.push(led);
      const gm = M.hdr(new THREE.SpriteMaterial({ map: UG.tex.map.glow, color: isik(canli), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 1.6), sp = new THREE.Sprite(gm);
      sp.scale.setScalar(0.028 + k.kol * 0.09); sp.position.set(0, S.yArka, S.zArka + 0.007); sp.onBeforeRender = tazele;
      body.add(sp); sprites.push(sp);
    }

    // yere değebilecek noktalar: ayaklar, pervane uçları (esner, yarıçapın yarısı alınır), bataryanın ya da kameranın üstü, burun ve kuyruk
    const temas = [], hk = S.halka, py = S.yPer + 0.003;
    for (let i = 0; i < 4; i++) {
      const sx = i === 1 || i === 2 ? 1 : -1, sz = i < 2 ? -1 : 1, u = hk ? hk[0] : f.D * 0.19, ay = S.ayak || (hk ? [f.a + u, f.b + u] : [f.a, f.b]);
      temas.push([sx * ay[0], -f.rest, sz * ay[1], i], [sx * (f.a + u), hk ? hk[1] : py, sz * (f.b + u), i], [sx * O.ba.w * 0.46, S.ust, S.bz + sz * O.ba.l * 0.48, -1]);
    }
    if (ham) temas.push(...(S.nok || [])); else temas.push([0, S.yKam, S.zKam - 0.018, -1], [0, S.yArka, S.zArka + 0.004, -1]);
    if (k.yuk && k.yuk.tur === 'kamera' && !ham) for (const s of [-1, 1]) temas.push([s * 0.034, ust, S.yz, -1]);

    // pervaneler: öndekiler renkli, arkadakiler füme (yön uzaktan seçilsin)
    const props = [], bladeMat = std({ vertexColors: true, roughness: 0.32, metalness: 0, transparent: true, opacity: 1, side: THREE.DoubleSide, envMapIntensity: 1.1 }), duranMat = std({ vertexColors: true, roughness: 0.32, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1.1 });
    const discMat = new THREE.MeshBasicMaterial({ map: diskDoku(pe.kanat), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    mats.push(bladeMat, duranMat);
    const durum = [], R = f.D / 2, yP = S.yPer + 0.0016 + R * 0.026;
    O.yer.forEach((m, i) => {
      const p = new THREE.Group(), dir = i % 2 ? -1 : 1, c = i < 2 ? renk : 0x3c4248, blade = new THREE.Mesh(perGeo(pe, 0, c), bladeMat), disc = new THREE.Mesh(diskG(i < 2 ? renk : 0x596068), discMat);
      if (dir < 0) blade.scale.x = -1;
      blade.castShadow = true; blade.onBeforeRender = disc.onBeforeRender = tazele;
      disc.scale.setScalar(R * 1.005);
      p.add(blade, disc);
      p.position.set(m.x, yP, m.z);
      p.rotation.y = 0.4 + i * 1.1;
      p.userData.dir = dir;
      body.add(p); props.push(p);
      durum.push({ d: 1, sev: 0, dur: false, aci: 0, c, blade, disc });
    });
    let hiz = 0;
    g.userData = {
      props, discMat, bladeMat, mats, sprites, body, head, temas, ust,
      // hıza göre: kanatlar silikleşir, bulanık disk belirir; duran motorun pervanesi olduğu yerde kalır
      spinFx(t) {
        hiz = U.clamp(t * 3.2, 0, 1);
        bladeMat.opacity = 1 - 0.9 * hiz;
        discMat.opacity = 0.62 * hiz;
        for (let i = 0; i < 4; i++) if (durum[i].dur) props[i].rotation.y = durum[i].aci;
      },
      setGimbal(a, p, r) { head.rotation.set(a - (p || 0), 0, -(r || 0)); },
      // i. pervanenin hâli: 1 sağlam … 0 yok; durdu: pervane yerinde ama motoru dönmüyor
      hasar(i, d, durdu) {
        const s = durum[i], sev = durdu ? s.sev : seviyeOf(d);
        s.d = d;
        if (s.sev !== sev) { s.sev = sev; s.blade.geometry = perGeo(pe, sev, s.c); }
        if (!!durdu !== s.dur) { s.dur = !!durdu; s.aci = props[i].rotation.y; s.blade.material = s.dur ? duranMat : bladeMat; }
        s.disc.visible = !s.dur && sev < 4;
        s.disc.scale.setScalar(R * [1.005, 1, 0.97, 0.84, 0.2][sev]);
      },
    };
    return g;
  };
  M.fpv.motorOlcu = motorOlcu;
})();
