/* ===== Yer verisi: işletmeler, kurumlar, tesisler (v261) =====
   harita-tr/yer-2612/: Overture Maps ve OpenStreetMap yerlerinden, markalarıyla (≈1,5 milyon). Sunucusuz, iki modda da aynı; aranan söz
   ve konum hiçbir yere gönderilmez. Klasör adı verinin tarihidir: yeni veri yeni ad alır, telefondaki dosya hiç eskimez.
   · bas.gz: türler, markalar, söz dağarcığı, ilçeler, bölge tablosu   · ulke.gz: yol boyu önemli türler (akaryakıt, şarj, dinlenme,
     hastane, karakol…) ve ünlü yerler, hep bellekte   · b/N.gz: ilçe ilçe bölgeler (≈600 yer, 5 KB)   · k/N.gz: söz → bölge dizini
   · tur.gz: tür → bölge dizini
   Dosyalar harita parçalarıyla aynı depoda durur (460 hdIs, anahtarı uzantısız yol: yer-2612/b/12). Yer adı söz sıralarıyla yazılıdır,
   ancak gösterilirken çözülür: bütün ülke listesi ≈2 MB tutar. */
const YVR = { k: 'yer-2612/', bas: null, basP: null, ulke: null, ulkeP: null, B: new Map(), K: new Map(), EN: 64 };
const YVR_BOS = {};
const YVR_BIR = 20000; // konum birimi: derecenin 20 binde biri (≈5 m)

/* ---------------- okuma ---------------- */
// Uzun işi böler: ekran takılmasın diye 8 ms'de bir soluk aldırır. Dönüş: await edilecek söz ya da null
function yvNefes(z) {
  const t = performance.now();
  if (t - z.t < 8) return null;
  return new Promise(coz => setTimeout(coz, 0)).then(() => (z.t = performance.now()));
}
async function yvAc(b) {
  return new Uint8Array(
    typeof DecompressionStream === 'undefined'
      ? yaGzAc(b)
      : await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  );
}
/* Dosyayı telefondaki depodan, yoksa siteden okuyup açar. Hizmet işçisi olmadan da çalışır; açılamayan (yarım, bozuk) dosya depoya
   yazılmaz, depodaki bozuksa siteden yenilenir */
async function yvOku(ad) {
  const u = TR_TABAN + YVR.k + ad,
    a = hdAnah(u);
  try {
    const b = a && (await Promise.race([hdIs('readonly', d => d.get(a)), new Promise(coz => setTimeout(coz, 1500))]));
    if (b) return await yvAc(b);
  } catch (_) {}
  const r = await fetch(u);
  if (!r.ok) throw new Error('durum ' + r.status);
  const y = r.clone(),
    b = await yvAc(await r.arrayBuffer());
  karoKoy(u, y).catch(() => {});
  return b;
}
// Başlık dosyası: {t: türler [etiket, tür, eş anlamlılar, bölgelerde var mı], m: markalar, W: sözler, d: ilçeler [ad, plaka, enlem, boylam], b: bölgeler…}
function yvBas() {
  if (YVR.bas) return Promise.resolve(YVR.bas);
  if (!YVR.basP)
    YVR.basP = (async () => {
      const J = JSON.parse(new TextDecoder().decode(await yvOku('bas.gz')));
      J.W = J.w.split('\n');
      J.w = '';
      const n = (J.n = J.b.length / 6),
        h = atob(J.h);
      // bölgelerin dolu gözleri (0,05°): yalnız geniş bölgelerde yazılıdır, tek gözlük bölge kutusundan bellidir
      J.go = new Uint32Array(n + 1);
      for (let i = 0, p = 0; i < n; i++) {
        const [y0, x0, y1, x1] = yvKutu(J, i),
          s = (y1 - y0 + 1) * (x1 - x0 + 1);
        J.go[i] = p;
        J.go[i + 1] = p += s > 1 ? s : 0;
      }
      J.h = Uint8Array.from(h, c => c.charCodeAt(0));
      return (YVR.bas = J);
    })().catch(e => {
      YVR.basP = null;
      throw e;
    });
  return YVR.basP;
}
// i. bölgenin göz sınırları (0,05°'lik gözlerle): [alt, sol, üst, sağ]
function yvKutu(J, i) {
  const k = i * 6 + 2,
    y = J.b[k],
    x = J.b[k + 1];
  return [Math.floor(y / 50), Math.floor(x / 50), Math.floor((y + J.b[k + 2]) / 50), Math.floor((x + J.b[k + 3]) / 50)];
}
// i. bölgede yer bulunan gözlerden biri f'ye uyuyor mu. f(göz satırı, göz sütunu)
function yvGoz(J, i, f) {
  const [y0, x0, y1, x1] = yvKutu(J, i);
  if (y0 === y1 && x0 === x1) return f(y0, x0);
  let p = J.go[i];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++, p++) if ((J.h[p >> 3] >> (p & 7)) & 1 && f(y, x)) return true;
  return false;
}
/* Yer listesini açar (biçim: yer261/yer/kur3.py paket): baştaki sayılar, tür ve marka koşuları, enlem ve boylam farkları, ad kodları, dağarcık
   dışı sözler, ek bilgiler (yön, otoyol, telefon, saat). ulke: sonda önem ve ilçe dizileri vardır */
function yvPaket(b, ulke) {
  let p = 0;
  const say = () => {
    let s = 0,
      k = 1,
      x;
    do {
      x = b[p++];
      s += (x & 127) * k;
      k *= 128;
    } while (x > 127);
    return s;
  };
  const n = say(),
    kn = say(),
    la0 = say(),
    lo0 = say(),
    xb = say(),
    yb = say(),
    ab = say(),
    lb = say(),
    eb = say(),
    K = {
      n,
      tur: new Uint16Array(n),
      mar: new Uint16Array(n),
      la: new Int32Array(n),
      lo: new Int32Array(n),
      adO: new Uint32Array(n),
      soO: new Uint16Array(n),
      ek: new Map()
    };
  for (let k = 0, i = 0, t = 0; k < kn; k++) {
    t += say();
    const m = say();
    for (let j = say(); j--; i++) {
      K.tur[i] = t;
      K.mar[i] = m;
    }
  }
  const fark = (D, v) => {
    for (let i = 0; i < n; i++) {
      const s = say();
      D[i] = v += s & 1 ? -(s + 1) / 2 : s / 2;
    }
  };
  const p0 = p;
  fark(K.la, la0);
  p = p0 + xb;
  fark(K.lo, lo0);
  p = p0 + xb + yb;
  K.ad = b.subarray(p, p + ab);
  for (let i = 0, q = 0, l = 0; i < n; i++) {
    K.adO[i] = q;
    K.soO[i] = l;
    for (let x; (x = K.ad[q++]);)
      if (x > 127) q++;
      else if (x === 1) l++;
  }
  p += ab;
  K.soz = lb ? new TextDecoder().decode(b.subarray(p, p + lb)).split('\n') : [];
  p += lb;
  for (let i = 0, son = p + eb; p < son;) {
    i += say();
    const f = b[p++],
      e = {};
    if (f & 1) e.yon = Math.round((b[p++] * 360) / 256);
    if (f & 18) e.oto = f & 2 ? 1 : null;
    if (f & 4) {
      e.tel =
        '+90' + String(b[p] * 4294967296 + ((b[p + 1] << 24) >>> 0) + (b[p + 2] << 16) + (b[p + 3] << 8) + b[p + 4]).padStart(10, '0');
      p += 5;
    }
    if (f & 8) e.saat = say();
    K.ek.set(i, e);
  }
  if (ulke) {
    K.onem = b.subarray(p, p + n);
    K.ilce = new Uint16Array(n);
    for (let i = 0; i < n; i++) K.ilce[i] = b[p + n + i] | (b[p + 2 * n + i] << 8);
  }
  return K;
}
// Ülke listesi: yol boyu önemli türler ve ünlü yerler
function yvUlke() {
  if (YVR.ulke) return Promise.resolve(YVR.ulke);
  if (!YVR.ulkeP)
    YVR.ulkeP = yvOku('ulke.gz').then(
      b => (YVR.ulke = yvPaket(b, true)),
      e => {
        YVR.ulkeP = null;
        throw e;
      }
    );
  return YVR.ulkeP;
}
// i. bölge (son kullanılan 64'ü bellekte)
function yvBolge(i) {
  let s = YVR.B.get(i);
  if (s) YVR.B.delete(i);
  else {
    s = yvOku('b/' + i + '.gz').then(b => Object.assign(yvPaket(b), { bol: i }));
    s.catch(() => YVR.B.delete(i));
  }
  YVR.B.set(i, s);
  if (YVR.B.size > YVR.EN) YVR.B.delete(YVR.B.keys().next().value);
  return s;
}
// Yerin yazılı adı (dağarcıktaki sözlerden kurulur)
function yvAd(K, i) {
  const W = YVR.bas.W;
  let p = K.adO[i],
    l = K.soO[i],
    s = '';
  for (let x; (x = K.ad[p++]);) {
    const w = x === 1 ? K.soz[l++] : x < 128 ? W[x - 2] : W[126 + (((x & 127) << 8) | K.ad[p++])];
    s += s ? ' ' + w : w;
  }
  return s;
}
/* i. yerin kaydı. ad: "Opet · Yılmaz Petrol" (marka adda geçiyorsa yalnız ad, işletme adı yoksa yalnız marka); et: türün Türkçesi; yon: yalnız
   bir gidiş yönünden girilebilen yol üstü yerde o yön (derece), yoksa null; oto: 1 yalnız otoyoldan girilir (hizmet alanı), 0 değil, null belli değil; tel, saat: varsa */
function yvKayit(K, i) {
  const J = YVR.bas,
    T = J.t[K.tur[i]],
    marka = J.m[K.mar[i]],
    a = yvAd(K, i),
    e = K.ek.get(i) || YVR_BOS;
  return {
    ll: [Math.round(K.la[i] * 5) / 1e5, Math.round(K.lo[i] * 5) / 1e5],
    ad: !a ? marka || T[0] : marka && !a.includes(marka) && !araKucuk(a).includes(araKucuk(marka)) ? marka + ' · ' + a : a,
    marka,
    tur: T[1] === 'sokak' ? 'yer' : T[1],
    et: T[0],
    yon: e.yon == null ? null : e.yon,
    oto: e.oto === undefined ? 0 : e.oto,
    tel: e.tel || '',
    saat: e.saat == null ? '' : J.s8[e.saat]
  };
}
// Yerin ilçesi ve ili: "Karşıyaka, İzmir"
function yvIlce(K, i) {
  const J = YVR.bas,
    d = J.d[K.ilce ? K.ilce[i] : J.b[K.bol * 6]];
  if (!d) return '';
  const il = J.il[d[1]];
  return d[0] === il || d[0] === 'Merkez' ? il : d[0] + ', ' + il;
}
/* İstenen türler (yerler tablosundaki adlarıyla; boşsa sokaklar dışında hepsi): {s: tür sırası → 1, ulke: ülke listesinde aranır, bolge: bölgelerde aranır} */
function yvTurler(J, turler) {
  const T = turler && turler.length ? new Set(turler) : null,
    s = new Uint8Array(J.t.length);
  let bolge = false;
  J.t.forEach((t, i) => {
    if (T ? !T.has(t[1]) : t[1] === 'sokak') return;
    s[i] = 1;
    if (t[3]) bolge = true;
  });
  return { s, bolge };
}

/* ---------------- yol boyu ---------------- */
/* Yolun a–b arası için arama düzeni: parçalar pay genişliğindeki gözlere dağıtılır; bir yere yakın parçalar komşu 9 gözden bulunur.
   mx, my: metre başına derece; H: göz → parça sıraları; Y: komşularıyla birlikte dolu gözler */
function yvKoridor(G, C, a, b, pay) {
  const n = G.length;
  let i0 = 0,
    i1 = n - 1;
  while (i0 < n - 2 && C[i0 + 1] < a - pay - 200) i0++;
  while (i1 > i0 + 1 && C[i1 - 1] > b + pay + 200) i1--;
  const cos = Math.cos((((G[i0][0] + G[i1][0]) / 2) * Math.PI) / 180) || 1,
    my = 1 / 111320,
    s = Math.max(400, pay * 1.05),
    gy = s * my,
    gx = (s * my) / Math.max(0.5, cos - 0.06),
    H = new Map(),
    Y = new Set(),
    B = new Set(),
    P = new Float64Array((i1 - i0) * 4); // parçalar metreyle: başı (boylam, enlem) ve uzanışı; boylamlar kosinüssüz
  for (let i = i0; i < i1; i++) {
    const [la, lo] = G[i],
      dy = G[i + 1][0] - la,
      dx = G[i + 1][1] - lo,
      q = (i - i0) * 4,
      k = Math.max(1, Math.ceil(Math.max(Math.abs(dy) / gy, Math.abs(dx) / gx) * 2));
    P[q] = lo / my;
    P[q + 1] = la / my;
    P[q + 2] = dx / my;
    P[q + 3] = dy / my;
    let son = -1;
    for (let j = 0; j <= k; j++) {
      const y = Math.floor((la + (dy * j) / k) / gy),
        x = Math.floor((lo + (dx * j) / k) / gx),
        g = y * 65536 + x;
      if (g === son) continue;
      son = g;
      const L = H.get(g);
      if (L) {
        if (L[L.length - 1] !== i) L.push(i);
      } else {
        H.set(g, [i]);
        for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) Y.add(g + u * 65536 + v);
      }
    }
  }
  // bölge seçimi için 0,05°'lik gözler: her dolu gözün pay kadar çevresi
  const py = pay * my + gy,
    px = (pay * my) / Math.max(0.5, cos - 0.06) + gx;
  for (const g of H.keys()) {
    const y = Math.floor(g / 65536),
      x = g - y * 65536;
    for (let u = Math.floor((y * gy - py) * 20); u <= Math.floor(((y + 1) * gy + py) * 20); u++)
      for (let v = Math.floor((x * gx - px) * 20); v <= Math.floor(((x + 1) * gx + px) * 20); v++) B.add(u * 65536 + v);
  }
  return { G, C, a, b, pay, gy, gx, H, Y, B, P, i0 };
}
// Yolun d. metredeki yönü (derece; 25 m öncesinden 25 m sonrasına)
function yvHatYon(G, C, i, d) {
  const nk = m => {
    let j = i;
    while (j > 0 && C[j] > m) j--;
    while (j < G.length - 2 && C[j + 1] < m) j++;
    const t = Math.max(0, Math.min(1, (m - C[j]) / (C[j + 1] - C[j] || 1)));
    return [G[j][0] + (G[j + 1][0] - G[j][0]) * t, G[j][1] + (G[j + 1][1] - G[j][1]) * t];
  };
  const p = nk(d - 25),
    q = nk(d + 25);
  return ((Math.atan2((q[1] - p[1]) * Math.cos((p[0] * Math.PI) / 180), q[0] - p[0]) * 180) / Math.PI + 360) % 360;
}
const yvAci = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
/* Yerin yola izdüşümleri: yol oradan birden çok kez geçiyorsa (aynı yoldan dönüş) her geçiş için bir tane {d, off, yan}. yon verilirse
   (yer yalnız o yönden girilir) karşı yakadan geçiş sayılmaz */
function yvIzler(A, la, lo, yon) {
  const { G, C, gy, gx, H, Y, P, i0, pay } = A,
    g = Math.floor(la / gy) * 65536 + Math.floor(lo / gx);
  if (!Y.has(g)) return [];
  const M = 111320,
    cos = Math.cos((la * Math.PI) / 180),
    mc = M * cos,
    X = lo * M,
    Y_ = la * M,
    en2 = pay * pay,
    S = [];
  for (let u = -1; u < 2; u++)
    for (let v = -1; v < 2; v++) {
      const L = H.get(g + u * 65536 + v);
      if (!L) continue;
      for (let j = 0; j < L.length; j++) {
        const q = (L[j] - i0) * 4,
          ax = (P[q] - X) * cos,
          ay = P[q + 1] - Y_,
          dx = P[q + 2] * cos,
          dy = P[q + 3],
          k = dx * dx + dy * dy,
          t0 = k ? -(ax * dx + ay * dy) / k : 0,
          t = t0 < 0 ? 0 : t0 > 1 ? 1 : t0,
          ex = ax + dx * t,
          ey = ay + dy * t,
          o2 = ex * ex + ey * ey;
        if (o2 <= en2) S.push([L[j], Math.sqrt(o2), t]);
      }
    }
  if (!S.length) return S;
  S.sort((p, q) => p[0] - q[0]);
  const Z = [];
  let son = -1,
    z = null;
  for (const [i, off, t] of S) {
    if (i === son) continue;
    son = i;
    const d = C[i] + (C[i + 1] - C[i]) * t;
    // 2 km'den uzak ikinci yaklaşma ayrı geçiştir; daha yakını (viraj, kavşakta dönüş) aynı geçiş sayılır
    if (!z || C[i] - z.s > 2000) Z.push((z = { off: Infinity, L: [] }));
    z.s = C[i + 1];
    z.L.push([off, d, i]);
    z.off = Math.min(z.off, off);
  }
  const R_ = [];
  for (const { L, off } of Z) {
    let en = null,
      h = 0;
    for (const s of L) {
      if (en && s[0] >= en[0]) continue;
      if (yon == null) en = s;
      else if (s[0] <= off + 60) {
        const q = yvHatYon(G, C, s[2], s[1]);
        if (yvAci(q, yon) < 90) {
          en = s;
          h = q;
        }
      }
    }
    if (!en || en[1] < A.a || en[1] > A.b) continue;
    if (yon == null) h = yvHatYon(G, C, en[2], en[1]);
    // yolun o noktadaki yönüne göre yerin sağda mı solda mı kaldığı
    const i = en[2],
      t = (en[1] - C[i]) / (C[i + 1] - C[i] || 1),
      py = (la - (G[i][0] + (G[i + 1][0] - G[i][0]) * t)) * M,
      px = (lo - (G[i][1] + (G[i + 1][1] - G[i][1]) * t)) * mc,
      r = (h * Math.PI) / 180;
    R_.push({ d: Math.round(en[1]), off: Math.round(en[0]), yan: px * Math.cos(r) - py * Math.sin(r) >= 0 ? 1 : -1 });
  }
  return R_;
}
/* Yol boyundaki yerler. G: [[enlem, boylam]…], C: yolun her noktasındaki toplam metre, a–b: aranan aralık (metre), turler: yerler
   tablosundaki tür adları (boşsa hepsi), op.pay: yolun iki yanında en çok uzaklık (300 m), op.hepsi: karşı yakadakiler de.
   Dönüş, yol sırasıyla: [{ll, ad, marka, tur, et, d (yol boyunca metre), off (yola uzaklık), yan (1 sağda, -1 solda), yon, oto, tel, saat}].
   Yol aynı yerden iki kez geçiyorsa yer her uyan geçişte ayrı satırdır (op.tek: yalnız ilki). Telefonda olmayan ve inemeyen bölge atlanır;
   sayısı sonucun eksik alanındadır */
async function yvYol(G, C, a, b, turler, op) {
  op = op || {};
  const S = [];
  S.eksik = 0;
  if (!G || G.length < 2 || !(b >= a)) return S;
  const [J, U] = await Promise.all([yvBas(), yvUlke()]),
    z = { t: performance.now() },
    T = yvTurler(J, turler),
    A = yvKoridor(G, C, a, b, op.pay || 300);
  let bek = yvNefes(z);
  if (bek) await bek;
  const tara = async K => {
    for (let i = 0; i < K.n; i++) {
      if (!T.s[K.tur[i]]) continue;
      const la = K.la[i] / YVR_BIR,
        lo = K.lo[i] / YVR_BIR;
      if (!A.Y.has(Math.floor(la / A.gy) * 65536 + Math.floor(lo / A.gx))) continue;
      const e = K.ek.get(i),
        L = yvIzler(A, la, lo, e && e.yon != null && !op.hepsi ? e.yon : null);
      if (L.length) {
        const k = yvKayit(K, i);
        for (const x of op.tek ? L.slice(0, 1) : L) S.push(Object.assign({}, k, x));
      }
      if ((bek = yvNefes(z))) await bek;
    }
  };
  await tara(U);
  if (T.bolge) {
    const L = [];
    for (let i = 0; i < J.n; i++) if (yvGoz(J, i, (y, x) => A.B.has(y * 65536 + x))) L.push(i);
    // 8'erli iner, inen taranır: uzun yolda bile bütün bölgeler aynı anda bellekte durmaz
    for (let i = 0; i < L.length; i += 8)
      for (const s of L.slice(i, i + 8).map(k => yvBolge(k).catch(() => null))) {
        const K = await s;
        z.t = performance.now();
        if (K) await tara(K);
        else S.eksik++;
      }
  }
  return S.sort((p, q) => p.d - q.d || p.off - q.off);
}

/* ---------------- yakındakiler ---------------- */
// Bölgenin noktaya en az uzaklığı (metre; kutusuna göre)
function yvBolgeUz(J, i, ll, cos) {
  const k = i * 6 + 2,
    y = J.b[k] / 1000,
    x = J.b[k + 1] / 1000,
    dy = Math.max(0, y - ll[0], ll[0] - y - J.b[k + 2] / 1000),
    dx = Math.max(0, x - ll[1], ll[1] - x - J.b[k + 3] / 1000) * cos;
  return Math.hypot(dx, dy) * 111320;
}
/* Noktaya en yakın n yer: yvYol'daki gibi, d/off/yan yerine uz (metre). op.en: en çok uzaklık (metre, 100 km), op.sart(kayıt sırası için
   K, i): yalnız uyanlar */
async function yvYakin(ll, turler, n, op) {
  op = op || {};
  const [J, U] = await Promise.all([yvBas(), yvUlke()]),
    T = yvTurler(J, turler),
    en = op.en || 1e5,
    cos = Math.cos((ll[0] * Math.PI) / 180),
    S = [];
  let sinir = en;
  const tara = K => {
    for (let i = 0; i < K.n; i++) {
      if (!T.s[K.tur[i]]) continue;
      const uz = Math.hypot(K.la[i] / YVR_BIR - ll[0], (K.lo[i] / YVR_BIR - ll[1]) * cos) * 111320;
      if (uz <= sinir && (!op.sart || op.sart(K, i))) S.push([uz, K, i]);
    }
    S.sort((p, q) => p[0] - q[0]);
    if (S.length > n) S.length = n;
    if (S.length === n) sinir = Math.min(en, S[n - 1][0]);
  };
  tara(U);
  let eksik = 0;
  if (T.bolge) {
    const L = [];
    for (let i = 0; i < J.n; i++) {
      const uz = yvBolgeUz(J, i, ll, cos);
      if (uz <= en) L.push([uz, i]);
    }
    L.sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < L.length && L[i][0] <= sinir; i += 6)
      for (const K of await Promise.all(
        L.slice(i, i + 6)
          .filter(x => x[0] <= sinir)
          .map(x => yvBolge(x[1]).catch(() => null))
      ))
        if (K) tara(K);
        else eksik++;
  }
  const R_ = S.map(([uz, K, i]) => Object.assign(yvKayit(K, i), { uz: Math.round(uz) }));
  R_.eksik = eksik;
  return R_;
}
// Verilen kutuları ([güney, batı, kuzey, doğu]) kapsayan dosyalar (harita-tr/ altındaki adlarıyla): çevrimdışı saklamak için (460)
async function yvDosyalar(kutular) {
  const J = await yvBas(),
    B = new Set(),
    L = ['bas.gz', 'ulke.gz', 'tur.gz'];
  for (const k of kutular)
    for (let y = Math.floor(k[0] * 20); y <= Math.floor(k[2] * 20); y++)
      for (let x = Math.floor(k[1] * 20); x <= Math.floor(k[3] * 20); x++) B.add(y * 65536 + x);
  if (B.size) for (let i = 0; i < J.n; i++) if (yvGoz(J, i, (y, x) => B.has(y * 65536 + x))) L.push('b/' + i + '.gz');
  return L.map(x => YVR.k + x);
}
