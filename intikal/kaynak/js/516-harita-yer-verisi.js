/* ===== Yer verisi: işletmeler, kurumlar, tesisler (v261) =====
   harita-tr/yer-2612/: Overture Maps ve OpenStreetMap yerlerinden, markalarıyla (≈1,5 milyon). Sunucusuz, iki modda da aynı; aranan söz
   ve konum hiçbir yere gönderilmez. Klasör adı verinin tarihidir: yeni veri yeni ad alır, telefondaki dosya hiç eskimez.
   · bas.gz: türler, markalar, söz dağarcığı, ilçeler, bölge tablosu   · ulke.gz: yol boyu önemli türler (akaryakıt, şarj, dinlenme,
     hastane, karakol…) ve ünlü yerler, hep bellekte   · b/N.gz: ilçe ilçe bölgeler (≈600 yer, 5 KB)   · k/N.gz: söz → bölge dizini
   · tur.gz: tür → bölge dizini
   Dosyalar harita parçalarıyla aynı depoda durur (460 hdIs, anahtarı uzantısız yol: yer-2612/b/12). Yer adı söz sıralarıyla yazılıdır,
   ancak gösterilirken çözülür: bütün ülke listesi ≈2 MB tutar. */
const YVR = { k: 'yer-2612/', bas: null, basP: null, ulke: null, ulkeP: null, B: new Map(), K: new Map(), EN: 64, ag: 0 };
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
/* Dosyayı telefondaki depodan, yoksa siteden okuyup açar; depo 400 ms'de yanıt vermezse siteden de ister, önce gelen alınır. Bu dosyalara
   hizmet işçisi karışmaz (sw.js): depoya sayfa yazar (460 karoKoy), işçisiz tarayıcıda da aynı çalışır. Açılamayan (yarım, bozuk) dosya
   depoya yazılmaz, depodaki bozuksa siteden yenilenir */
async function yvOku(ad) {
  const u = TR_TABAN + YVR.k + ad,
    depo = hdIs('readonly', d => d.get(hdAnah(u))).then(b => (b ? yvAc(b) : Promise.reject(new Error('depoda yok'))));
  try {
    return await Promise.race([depo, new Promise((_, red) => setTimeout(red, 400))]);
  } catch (_) {}
  YVR.ag++;
  const ag = async () => {
    const r = await otoGetir(u);
    if (!r.ok) throw new Error('durum ' + r.status);
    const y = r.clone(),
      b = await yvAc(await r.arrayBuffer());
    karoKoy(u, y);
    return b;
  };
  return Promise.any([ag(), depo]);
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
/* Yer listesini açar (aynısını sınamalar için sinama/yer-dosyasi.mjs yazar): baştaki sayılar, tür ve marka koşuları, enlem ve boylam farkları, ad kodları, dağarcık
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
// Arama kutusu açılınca: aramada hep gereken dosyalar okunur, tablolar kurulur
async function yvHazirla() {
  try {
    await Promise.all([yvBas(), yvUlke(), yvTurYer(), yaDizin()]);
    yvAraTablo(YVR.bas);
  } catch (_) {}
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
  return d[0] === il || d[0] === 'Merkez' ? il : [d[0], il].filter(Boolean).join(', ');
}
// Yerler tablosunda (470) yeri olmayan türlerin simgeleri; yazılmayanlar iğneyle çıkar
const YV_SIMGE = Object.fromEntries(
  (
    'bina:okul,ilkokul,ortaokul,lise,anaokulu,ozelokul,universite,fakulte,yurt,valilik,kaymakamlik,belediye,muhtar,kamu,adliye,noter,nufus,' +
    'vergi,sgk,tapu,ptt,konsolos,kutuphane,kultur,muftuluk,halkegitim,muze,saray,sirket,ismerkezi,fabrika,osb,sanayi,sanayialan,fuar ' +
    'hastane:acil,112,hbirim,dis,hekim,lab,fiziktedavi otobus:otogar,otobusfirma,durak,metro,tren kalkan:askerlik,zabita,cezaevi ' +
    'market:giyim,ayakkabi,kasap,manav,gida,pazar,elektronik,mobilya,beyazesya,yapimarket,hirdavat,magaza,carsi,kuruyemis,tekel ' +
    'tamir:yikama,parca,motor,muayene,servis otopark:otopark tabela:kavsak,gise,sinirkapi,kopru,tunel siren:itfaiye ' +
    'rota:sokak,cad,bulvar,yolu,cadde lokanta:bar,yemekfirma cami:cemevi,turbe kahve:tesis,sosyaltesis,mesire'
  )
    .split(' ')
    .flatMap(x =>
      x
        .split(':')[1]
        .split(',')
        .map(k => [k, x.split(':')[0]])
    )
);
function yvSimge(K, i) {
  const J = YVR.bas,
    t = J.t[K.tur[i]][1];
  return t !== 'yer' && t !== 'sokak' ? (POI_TUR[t] || POI_TUR.yer)[0] : YV_SIMGE[(J.kod || [])[K.tur[i]]] || 'konum';
}
/* İstenen türler (yerler tablosundaki adlarıyla; boşsa sokaklar dışında hepsi): {s: tür sırası → 1, bolge: bölge dosyalarında da aranır}.
   et: verildiyse yalnız bu etiketler ("Jandarma"; tablodaki tek ad, police, polisi de kapsar) */
function yvTurler(J, turler, et) {
  const T = turler && turler.length ? new Set(turler) : null,
    s = new Uint8Array(J.t.length);
  let bolge = false;
  J.t.forEach((t, i) => {
    if ((T ? !T.has(t[1]) : t[1] === 'sokak') || (et && !et.has(t[0]))) return;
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
   tablosundaki tür adları (boşsa hepsi), op.pay: yolun iki yanında en çok uzaklık (300 m), op.hepsi: karşı yakadakiler de, op.et: yalnız bu
   etiketler (yvTurler), op.marka: yalnız bu marka.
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
    T = yvTurler(J, turler, op.et),
    mar = op.marka ? J.m.indexOf(op.marka) : -1,
    A = yvKoridor(G, C, a, b, op.pay || 300);
  let bek = yvNefes(z);
  if (bek) await bek;
  const tara = async K => {
    for (let i = 0; i < K.n; i++) {
      if (!T.s[K.tur[i]] || (mar >= 0 && K.mar[i] !== mar)) continue;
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
    const L = [],
      B = turler && turler.length ? await yvTurBolge(T.s) : null;
    for (let i = 0; i < J.n; i++) if ((!B || B[i]) && yvGoz(J, i, (y, x) => A.B.has(y * 65536 + x))) L.push(i);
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
/* ll'ye en yakın n kayıt, yakından uzağa: [[metre, K, i]…]. s: istenen türler (tür sırası → 1), en: en çok uzaklık (metre), sart(K, i): yalnız
   uyanlar. Bölgeler yakından uzağa okunur, kalanı daha yakın olamayacaksa durur. Okunamayan bölge sayısı sonucun eksik alanındadır (sekizi
   geçince durur: internet yoktur). Aramada: bolge(i): yalnız bu bölgeler, X: aramanın durumu (yvAra) */
async function yvEnYakin(ll, s, n, en, sart, bolge, X) {
  const [J, U] = await Promise.all([yvBas(), yvUlke()]),
    cos = Math.cos((ll[0] * Math.PI) / 180),
    S = [];
  let sinir = en;
  S.eksik = 0;
  const tara = K => {
    for (let i = 0; i < K.n; i++) {
      if (!s[K.tur[i]]) continue;
      const uz = Math.hypot(K.la[i] / YVR_BIR - ll[0], (K.lo[i] / YVR_BIR - ll[1]) * cos) * 111320;
      if (uz <= sinir && (!sart || sart(K, i))) S.push([uz, K, i]);
    }
    S.sort((p, q) => p[0] - q[0]);
    if (S.length > n) S.length = n;
    if (S.length === n) sinir = Math.min(en, S[n - 1][0]);
  };
  tara(U);
  if (J.t.some((t, i) => s[i] && t[3])) {
    const L = [],
      B = await yvTurBolge(s),
      ag = YVR.ag;
    for (let i = 0; i < J.n; i++) {
      if ((B && !B[i]) || (bolge && !bolge(i))) continue;
      const uz = yvBolgeUz(J, i, ll, cos);
      if (uz <= en) L.push([uz, i]);
    }
    L.sort((p, q) => p[0] - q[0]);
    // aramada en çok sekiz bölge siteden indirilir (hiç sonuç yoksa on altı); yakındakiler zaten öndedir
    for (let i = 0; i < L.length && L[i][0] <= sinir && S.eksik < 8 && !(X && (X.dur() || YVR.ag - ag > (S.length ? 7 : 15))); i += 4)
      for (const K of await Promise.all(
        L.slice(i, i + 4)
          .filter(x => x[0] <= sinir)
          .map(x => (X ? yvBolgeAra(X, x[1]) : yvBolge(x[1]).catch(() => null)))
      ))
        if (K) tara(K);
        else S.eksik++;
  }
  return S;
}
/* Noktaya en yakın n yer: yvYol'daki gibi, d/off/yan yerine uz (metre). op.en: en çok uzaklık (metre, 100 km), op.sart(kayıt sırası için
   K, i): yalnız uyanlar */
async function yvYakin(ll, turler, n, op) {
  op = op || {};
  const J = await yvBas(),
    S = await yvEnYakin(ll, yvTurler(J, turler).s, n, op.en || 1e5, op.sart),
    R_ = S.map(([uz, K, i]) => Object.assign(yvKayit(K, i), { uz: Math.round(uz) }));
  R_.eksik = S.eksik;
  return R_;
}
// Verilen kutuları ([güney, batı, kuzey, doğu]) kapsayan dosyalar (harita-tr/ altındaki adlarıyla): çevrimdışı saklamak için (460)
async function yvDosyalar(kutular) {
  const J = await yvBas(),
    B = new Set(),
    L = ['bas.gz', 'ulke.gz', 'tur.gz', 'yerlesim.gz'];
  for (const k of kutular)
    for (let y = Math.floor(k[0] * 20); y <= Math.floor(k[2] * 20); y++)
      for (let x = Math.floor(k[1] * 20); x <= Math.floor(k[3] * 20); x++) B.add(y * 65536 + x);
  if (B.size) for (let i = 0; i < J.n; i++) if (yvGoz(J, i, (y, x) => B.has(y * 65536 + x))) L.push('b/' + i + '.gz');
  return L.map(x => YVR.k + x);
}

/* ---------------- arama ----------------
   Google Maps gibi: yazılan sözlerin her biri yerin adında, markasında, türünde, ilçesinde ya da ilinde (ya da yakınındaki mahallenin,
   köyün adında) geçmeli; sıra önemli değildir. Önce söz dizininden hangi bölgelerde bulunabilecekleri çıkarılır, en umutlu birkaç bölge
   okunup puanlanır: uyum + adın ne kadarının yazıldığı + yerin önemi − uzaklık. Hiç uymayan söz yazım yanlışı sayılır */
// Kısaltma ve halk ağzı → adlardaki yazılışı
const YV_KIS = Object.fromEntries(
  (
    'hst:hastanesi hstn:hastanesi hast:hastanesi dev:devlet mh:mahallesi mah:mahallesi cd:caddesi cad:caddesi sk:sokak sok:sokak ' +
    'blv:bulvari bulv:bulvari ecz:eczanesi unv:universitesi univ:universitesi uni:universitesi fak:fakultesi md:mudurlugu mud:mudurlugu ' +
    'bld:belediyesi bel:belediyesi bsk:baskanligi mrk:merkezi tes:tesisleri din:dinlenme org:organize san:sanayi rest:restoran jan:jandarma ' +
    'jnd:jandarma pol:polis krk:karakolu apt:apartmani ist:istanbul ank:ankara izm:izmir urfa:sanliurfa antep:gaziantep ' +
    'maras:kahramanmaras afyon:afyonkarahisar icel:mersin total:totalenergies carrefour:carrefoursa finansbank:qnb cafe:kafe kafe:cafe ' +
    'restaurant:restoran restorant:restoran restoran:restaurant hotel:otel otel:hotel stat:stadyumu stad:stadyumu stadi:stadyumu ' +
    'dr:doktor doktor:dr sht:sehit seh:sehit prof:profesor hastahane:hastane hastahanesi:hastanesi eczahane:eczane eczahanesi:eczanesi havalimani:havaalani havaalani:havalimani ' +
    'terminal:otogar terminali:otogari garaj:otogar otogari:terminali sanayii:sanayi ptt:postane postane:ptt merkez:merkezi avm:alisveris ' +
    'centre:center center:centre burger:hamburger cami:mescit ortaokul:ortaokulu ilkokul:ilkokulu izsu:izsu gar:istasyonu'
  )
    .split(' ')
    .map(x => x.split(':'))
);
// Karıştırılan yol türleri (sade harfle): "Atatürk Caddesi" yazılır, adı Atatürk Bulvarı'dır
const YV_YOLU = {
  cad: 'bulvari',
  cd: 'bulvari',
  cadde: 'bulvari',
  caddesi: 'bulvari',
  blv: 'caddesi',
  bulv: 'caddesi',
  bulvar: 'caddesi',
  bulvari: 'caddesi'
};
// Birden çok sözün kısaltması, aramadan önce açılır
const YV_ACIK = [
  [/(^| )eah(?= |$)/g, '$1egitim arastirma hastanesi'],
  [/(^| )po(?= |$)/g, '$1petrol ofisi'],
  [/(^| )tp(?= |$)/g, '$1turkiye petrolleri'],
  [/(^| )a ?101(?= |$)/g, '$1a101'],
  [/(^| )7 ?kita(?= |$)/g, '$17 kita'],
  [/(^| )yol tarifi(?= |$)/g, '$1'],
  [/(^| )en yakin(?:daki|imdaki)?(?= |$)/g, '$1']
];
// Kurumların kısaltması (sade harfle) → verideki adı: ikisi de aranır
const YV_KURUM = {
  odtu: 'orta dogu teknik universitesi',
  itu: 'istanbul teknik universitesi',
  ytu: 'yildiz teknik universitesi',
  ktu: 'karadeniz teknik universitesi',
  deu: 'dokuz eylul universitesi',
  gata: 'gulhane egitim arastirma hastanesi',
  asti: 'ankara sehirlerarasi otobus terminali',
  thy: 'turk hava yollari',
  dsi: 'devlet su isleri',
  akm: 'ataturk kultur merkezi'
};
const YV_ATIL = new Set(
  'en yakin yakindaki yakinimdaki yakininda yakini nerede nerde bul ara goster git icin ve ile bir il ili ilce ilcesi civari civarinda cevresi cevresinde yaninda karsisi konum konumu adres adresi turkiye turkey bana tum butun hangi nasil gidilir giderim olan the'.split(
    ' '
  )
);
// Sözün sonundaki Türkçe ekler (sade harfle): hastane ~ hastanesi, manisa ~ manisadaki
const YV_EK =
  /^(?:y?[aeiu]|s[iu]|n?[iu]n|y[iu]|n[aeiu]|n?[dt][ae]n?|n?[dt][ae]ki(?:l[ae]r)?|s?[iu]n[ae]|s?[iu]n?[iu]n|s?[iu]nd[ae](?:n|ki)?|l[ae]r(?:[iu](?:n[iu]?n?|nd[ae]n?|n[ae])?)?|y?l[ae])$/;
const YV_YUM = { k: 'g', p: 'b', t: 'd' };
// Kesmeden sonraki ek: Manisa'daki, Ankara'ya, Akhisar'ın
const YV_KESME = /['’‘`´ʼ](?:y?[aeiu]|n[aeiu]n?|[iu]n|y[iu]|s[iu]|n?[dt][ae]n?|n?[dt][ae]ki(?:l[ae]r)?|y?l[ae])(?![a-z0-9])/g;

// Yazıdaki sözler: sade harf, kesme birleştirir (McDonald's → mcdonalds), A.Ş. → as (söz dizini de böyle kurulmuştur)
function yvSoz(t) {
  return (
    araKucuk(t)
      .replace(/ß/g, 'ss')
      .replace(/['’‘`´ʼ]/g, '')
      .replace(/(^|[^a-z0-9])((?:[a-z]\.){2,}[a-z]?)(?![a-z0-9])/g, (_, a, b) => a + b.replace(/\./g, ''))
      .match(/[a-z0-9]+/g) || []
  );
}
/* Aranan söz x ile addaki söz w ne kadar aynı (0–1): aynıysa 1, yalnız eki farklıysa ≈0,93, w yazılmakta olan sözle başlıyorsa (son)
   yazılan payına göre 0,7–0,9 */
function yvUy(x, w, son) {
  if (x === w) return 1;
  const n = x.length,
    m = w.length;
  if (m > n) {
    if (w.startsWith(x)) {
      if (n > 2 && x > '9' && YV_EK.test(w.slice(n))) return 0.94;
      return son ? 0.68 + (0.24 * n) / m : 0;
    }
    if (n > 3 && YV_YUM[x[n - 1]] && w.startsWith(x.slice(0, -1) + YV_YUM[x[n - 1]]) && YV_EK.test(w.slice(n))) return 0.92;
  } else if (m > 2 && x > '9') {
    if (x.startsWith(w) && YV_EK.test(x.slice(m))) return 0.9;
    if (m > 3 && YV_YUM[w[m - 1]] && x.startsWith(w.slice(0, -1) + YV_YUM[w[m - 1]]) && YV_EK.test(x.slice(m))) return 0.9;
  }
  return 0;
}
// Sözün seçeneklerinden en iyi uyan: [seçenek, ağırlık]
function yvUyum(s, w) {
  let en = 0;
  for (const [x, a, son] of s.sec) {
    if (x.charCodeAt(0) !== w.charCodeAt(0)) continue;
    const q = yvUy(x, w, son) * a;
    if (q > en) en = q;
  }
  return en;
}
/* Yazılanı arama sözlerine ayırır: [{w, son: hâlâ yazılıyor olabilir, sec: [[seçenek, ağırlık, son]]}]. bitti: son söz de tamdır.
   Marka nasıl yazılırsa yazılsın aynı sözler olur: "vakıf bank" → vakifbank, "petrolofisi" → petrol ofisi */
function yvSorgu(q, bitti, J) {
  const mb = yvAraTablo(J).mb,
    mar = w => (mb.has(w) ? J.A.m[mb.get(w)] : null);
  let t = ' ' + yvSoz(araKucuk(q).replace(YV_KESME, ' ')).join(' ') + ' ';
  for (const [r, y] of YV_ACIK) t = t.replace(r, y);
  // kapı, kat, daire numarası ve posta kodu aranmaz (sokak adı aranır)
  if (/ (?:sk|sok|sokak|sokagi|cd|cad|cadde|caddesi|blv|bulvar|bulvari|mah|mh|mahallesi) /.test(t))
    t = t.replace(/ (?:no|kat|daire|blok|d|k) \d+[a-z]?(?= )/g, '').replace(/ [0-8]\d{4}(?= )/g, '');
  const L = t.trim().split(/\s+/).filter(Boolean),
    // markanın sözü atılmaz: "türkiye petrolleri"
    A = L.filter((w, i) => !YV_ATIL.has(w) || (L[i + 1] && mb.has(w + L[i + 1]))),
    acik = !bitti && !/\s$/.test(q) && L[L.length - 1] === A[A.length - 1];
  let W = [];
  for (let i = 0, H = A.length ? A : L; i < H.length; i++) {
    const b = i + 1 < H.length && mar(H[i] + H[i + 1]),
      t = mar(H[i]);
    if (b && b.length === 1) W.push(H[i] + H[++i]);
    else W.push(...(t && t.length > 1 ? t : [H[i]]));
  }
  // "yunusemre merkez": ilçenin kendisi
  if (W.length > 1 && W[W.length - 1] === 'merkez' && J.A.yer.has(W[W.length - 2])) W.pop();
  W = W.slice(0, 8);
  // "şok" markadır, "1234 sok" sokaktır
  const sok = /ş[oO][kK]/i.test(q);
  return W.map((w, i) => {
    const son = acik && i === W.length - 1,
      sec = [[w, 1, son]];
    if (YV_KIS[w] && !(w === 'sok' && (sok || !i))) sec.push([YV_KIS[w], 0.97, false]);
    // addaki bitişik yazılış: "kuş cenneti" → kuscenneti
    if (i && (W[i - 1] + w).length > 5) sec.push([W[i - 1] + w, 0.96, son, W[i - 1]]);
    if (i < W.length - 1)
      for (const a of [w, YV_KIS[w]])
        for (const k of [W[i + 1], YV_KIS[W[i + 1]]])
          if (a && k && (a + k).length > 5) sec.push([a + k, 0.96, acik && i === W.length - 2, a, 1]);
    return { w, son, sec };
  });
}

/* Söz dizininin n. parçası (alfabetik, ≈4000 söz): {S: sözler, O: her sözün bölge listesinin yeri, b: ham baytlar}. Son 10'u bellekte */
function yvParca(n) {
  let s = YVR.K.get(n);
  if (s) YVR.K.delete(n);
  else {
    s = yvOku('k/' + n + '.gz').then(b => {
      const bit = (YVR.bas.n + 7) >> 3,
        S = [],
        kod = new TextDecoder();
      let p = 0;
      const say = () => {
        let v = 0,
          k = 1,
          x;
        do {
          x = b[p++];
          v += (x & 127) * k;
          k *= 128;
        } while (x > 127);
        return v;
      };
      const m = say(),
        boy = say(),
        O = new Uint32Array(m);
      for (let i = 0, on = ''; i < m; i++) {
        const k = b[p++],
          l = b[p++];
        S.push((on = on.slice(0, k) + kod.decode(b.subarray(p, p + l))));
        p += l;
      }
      if (S.length !== m || !boy) throw new Error('dizin');
      for (let i = 0; i < m; i++) {
        O[i] = p;
        let c = say();
        if (!c) p += bit;
        else while (c--) while (b[p++] > 127);
      }
      return { S, O, b };
    });
    s.catch(() => YVR.K.delete(n));
  }
  YVR.K.set(n, s);
  if (YVR.K.size > 10) YVR.K.delete(YVR.K.keys().next().value);
  return s;
}
// Bölge listesini okur (p'den): sayı ve farklar; sayı 0 ise bit dizisi. Her bölgenin kanıtı E'de en az q olur
function yvListe(b, p, E, q) {
  let c = 0,
    k = 0,
    x;
  do {
    x = b[p++];
    c += (x & 127) << k;
    k += 7;
  } while (x > 127);
  if (!c) {
    for (let i = 0; i < E.length; i++) if ((b[p + (i >> 3)] >> (i & 7)) & 1 && E[i] < q) E[i] = q;
    return p + ((E.length + 7) >> 3);
  }
  for (let i = 0; c--;) {
    let v = 0;
    k = 0;
    do {
      x = b[p++];
      v += (x & 127) << k;
      k += 7;
    } while (x > 127);
    i += v;
    if (E[i] < q) E[i] = q;
  }
  return p;
}
// Tür → bölgeler: her türün listesinin tur.gz içindeki yeri
function yvTurYer() {
  if (!YVR.turP)
    YVR.turP = Promise.all([yvOku('tur.gz'), yvBas()]).then(
      ([b]) => {
        const O = new Map();
        let p = 0;
        const say = () => {
          let v = 0,
            k = 0,
            x;
          do {
            x = b[p++];
            v += (x & 127) << k;
            k += 7;
          } while (x > 127);
          return v;
        };
        for (let n = say(), t = 0; n--;) {
          t += say();
          O.set(t, p);
          let c = say();
          if (!c) p += (YVR.bas.n + 7) >> 3;
          else while (c--) while (b[p++] > 127);
        }
        return { b, O };
      },
      e => {
        YVR.turP = null;
        throw e;
      }
    );
  return YVR.turP;
}
/* İstenen türlerden (tür sırası → 1) en az birinin bulunduğu bölgeler (sıra → 1): öbürleri hiç indirilmez. Dizin okunamazsa ya da istenen
   tür dizinde yoksa null (bütün bölgelere bakılır) */
async function yvTurBolge(s) {
  try {
    const J = YVR.bas,
      T = await yvTurYer(),
      B = new Uint8Array(J.n);
    if (J.t.some((t, i) => s[i] && t[3] && !T.O.has(i))) return null;
    for (const [t, p] of T.O) if (s[t]) yvListe(T.b, p, B, 1);
    return B;
  } catch (_) {
    return null;
  }
}
/* Başlıktan aramada kullanılan tablolar (ilk aramada bir kez): S: ilk harfe göre dağarcık sözleri, t: türlerin sözleri [söz, ağırlık],
   m: markaların sözleri, mb: bitişik yazılmış marka → sıra, d: ilçelerin sözleri, il: illerin sözleri, yer: ikisi birden, onem: türün sıralamadaki payı */
function yvAraTablo(J) {
  if (J.A) return J.A;
  const A = { S: new Map(), t: [], m: J.m.map(yvSoz), mb: new Map(), d: J.d.map(x => yvSoz(x[0])), il: J.il.map(yvSoz) },
    kod = J.kod || [],
    ekle = (w, i) => {
      const L = A.S.get(w.charCodeAt(0));
      if (L) L.push(w, i);
      else A.S.set(w.charCodeAt(0), [w, i]);
    };
  araKucuk(J.W.join('\n'))
    .split('\n')
    .forEach((w, i) => (/^[a-z0-9]+$/.test(w) ? ekle(w, i) : yvSoz(w).forEach(x => ekle(x, i))));
  J.t.forEach((t, i) => {
    const M = new Map();
    yvSoz(t[2] || '').forEach(w => M.set(w, 0.72));
    yvSoz(t[0]).forEach(w => M.set(w, 0.86));
    if (/^(osb|avm|ptt|sgk|wc|112)$/.test(kod[i])) M.set(kod[i], 0.86);
    A.t.push([...M]);
  });
  A.m.forEach((L, i) => L.length && A.mb.set(L.join(''), i));
  A.yer = new Set([].concat(...A.d, ...A.il));
  A.onem = J.t.map((_, i) => YV_ONEM[kod[i]] || 0);
  return (J.A = A);
}
/* Bir sözün bellekteki karşılıkları (0–100): sq dağarcık sözleri, tq türler, mq markalar, iq ilçeler (kendi adı ya da ilinin adı; ilk tablosu
   hangi ilin uyduğu) */
function yvSozEsle(J, s) {
  const A = yvAraTablo(J),
    y = q => Math.round(q * 100);
  s.sq = new Uint8Array(J.W.length);
  for (const c of new Set(s.sec.map(x => x[0].charCodeAt(0)))) {
    const L = A.S.get(c) || [];
    for (let i = 0; i < L.length; i += 2) {
      const q = yvUyum(s, L[i]);
      if (q && y(q) > s.sq[L[i + 1]]) s.sq[L[i + 1]] = y(q);
    }
  }
  s.tq = Uint8Array.from(A.t, L => Math.max(0, ...L.map(([w, a]) => y(yvUyum(s, w) * a))));
  s.mq = Uint8Array.from(A.m, L => Math.max(0, ...L.map(w => y(yvUyum(s, w)))));
  const b = A.mb.get(s.w);
  if (b) s.mq[b] = 100;
  /* il ve ilçe adında önek ancak üç harften sonra ve söz hâlâ yazılıyorsa sayılır; yazılanın sonuna harf eklenerek ilçe adı bulunmaz
     ("şok" Söke değildir) */
  const uy = w => Math.max(0, ...s.sec.map(([x, a, son]) => (w.length > x.length && (!son || b != null) ? 0 : y(yvUy(x, w, son) * a)))),
    yer = L => (s.son && s.w.length < 3 ? (L.length === 1 && L[0] === s.w ? 100 : 0) : Math.max(0, ...L.map(uy)));
  s.ilq = Uint8Array.from(A.il, yer);
  s.icq = Uint8Array.from(A.d, L => (L[0] === 'merkez' ? 0 : yer(L)));
  s.iq = Uint8Array.from(J.d, (d, i) => Math.max(Math.round(s.icq[i] * 0.84), Math.round(s.ilq[d[1]] * 0.76)));
}

// Uzaklık payı (puan): yakında az, uzakta yavaş artar (2 km 4,5 · 20 km 16 · 200 km 30 · 1000 km 40)
const yvUzPay = m => 4.5 * Math.log2(1 + m / 2000);
const yvUzak = (a, b, cos) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * cos) * 111320;

/* Arama: q sözlerinin hepsi adda, markada, türde ya da yerde (il, ilçe, mahalle, köy) geçen yerler; en uyan önce.
   op.ll: bakılan yer (yakınlar önce), op.n: en çok sonuç (12), op.bitti: yazma bitti (son söz de tam), op.dur(): arama artık gereksiz mi
   (yazı değişti), op.cevre(X): mahalle ve köy noktaları (514 dizininden): [{bit: hangi sözler, ll, q}…], op.ek(X): yerleşimler (514
   yaYerlesim; X.turu: yalnız tür yazılmış)
   Dönüş: yvKayit kayıtları + {alt: "Akaryakıt · Kızılcahamam, Ankara", ik: simge, uz: metre, p: puan}; eksik: okunamayan dosya sayısı,
   zayif: sözlerin hepsini karşılayan yer yok, bir söz eksiğiyle bulunanlar */
async function yvAra(q, op) {
  op = op || {};
  // "odtü": hem Orta Doğu Teknik Üniversitesi hem adında ODTÜ yazanlar
  const acik = op.acik ? '' : yvKurum(q);
  if (acik) {
    const o = Object.assign({ ag: YVR.ag }, op, { acik: 1 }),
      A = await yvAra(acik, o);
    for (const k of A) if (yvSoz(k.ad).join(' ') === acik) k.p += 8; // kurumun kendisi, kütüphanesinden önce
    return yvKat(A, await yvAra(q, o), op.n || 12);
  }
  const [J, U] = await Promise.all([yvBas(), yvUlke()]),
    X = {
      J,
      U,
      S: yvSorgu(q, op.bitti, J),
      c: op.ll || [39, 35],
      n: op.n || 12,
      z: { t: performance.now() },
      B: new Map(),
      eksik: 0,
      ag: op.ag == null ? YVR.ag : op.ag, // siteden indirilen dosya sayısı buradan sayılır
      dur: op.dur || (() => false),
      sure: new Promise(coz => setTimeout(coz, 7000, null)) // zayıf internette yedi saniyede gelenlerle yetinilir
    };
  X.cos = Math.cos((X.c[0] * Math.PI) / 180);
  if (X.S.map(s => s.w).join('').length < 2) return [];
  let bek;
  for (const s of X.S) {
    yvSozEsle(J, s);
    if ((bek = yvNefes(X.z))) await bek;
  }
  X.hep = (1 << X.S.length) - 1;
  // yazılan marka: "ziraat bankası" → bankanın şubeleri, müzesi değil
  X.S.forEach((s, a) =>
    [1, 2, 3].forEach(
      n =>
        (X.mar =
          J.A.mb.get(
            X.S.slice(a, a + n)
              .map(s => s.w)
              .join('')
          ) || X.mar)
    )
  );
  // sözün ağırlığı: tür ve yer sözleri adın kendisinden hafiftir
  X.W = X.S.map(s => (s.tq.some(q => q > 70) ? 0.7 : s.iq.some(q => q > 70) ? 0.85 : 1));
  yvYerler(X);
  X.yb = X.Y.reduce((a, y) => (y.q > 88 ? a | y.bit : a), 0);
  if (op.cevre) X.Y = X.Y.concat((await op.cevre(X)).filter(y => !(y.bit & X.yad)));
  X.yn = X.Y.reduce((a, y) => (y.q > 74 ? a | y.bit : a), 0);
  let R_ = await yvTurAra(X);
  X.turu = !!R_;
  // "Akdeniz Üniversitesi" gibi, yer ve tür sözlerinden kurulu ad da olabilir; adında geçip türü başka olan sonra gelir
  if (R_ && X.S.length > 1)
    R_ = R_.concat(
      (await yvBul(X, 4)).map(r =>
        X.S.some(s => s.tq[r.K.tur[r.i]] >= 50) || J.t[r.K.tur[r.i]][1] === 'sokak' ? r : Object.assign(r, { p: r.p - 12 })
      )
    );
  // tek söz türe yalnız eki atılınca uyuyorsa ad da olabilir: "cepa" (cep telefonu) → Cepa AVM
  else if (R_ && !J.A.t.some(L => L.some(t => X.S[0].sec.some(x => t[0].startsWith(x[0]))))) {
    X.oz = true;
    R_ = R_.concat((await yvBul(X, 4)).filter(r => yvSoz(yvAd(r.K, r.i)).some(w => w.startsWith(X.S[0].w))));
  }
  if (!R_) {
    R_ = await yvBul(X, op.en || 12);
    // hiç bulunamayan söz: bitişik yazılmış iki söz ya da yazım yanlışı sayılır; o da olmazsa bir söz eksiğiyle aranır
    if (!R_.length && !op.ayri) {
      const y = yvAyir(X);
      if (y) return yvAra(y, Object.assign({}, op, { ayri: 1, ag: X.ag }));
    }
    // yazılan mahallede yoksa yakınındakiler ("bim yeni mahalle")
    if (!R_.length && X.Y.some(y => y.en)) {
      for (const y of X.Y) if (y.en) y.en *= 3;
      X.S.forEach((s, j) => yvYerKanit(X, s, j));
      R_ = await yvBul(X, 8);
    }
    // aranan caddenin kendisi bulunamadıysa bulvar olarak da aranır (ya da tersi)
    if (!R_.some(r => J.t[r.K.tur[r.i]][1] === 'sokak') && yvYolTuru(X)) R_ = R_.concat(await yvBul(X, 8));
    if (!R_.length && (await yvYanlis(X))) R_ = await yvBul(X, op.en || 8);
    if (!R_.length && X.S.length > 1) {
      R_ = await yvBul(X, 6, true);
      X.zayif = true;
    }
  }
  if (op.ek && !X.dur()) {
    const E = await op.ek(X);
    if (E.length) X.zayif = false;
    R_ = R_.concat(E);
  }
  const L = yvSec(X, R_);
  L.eksik = X.eksik;
  L.zayif = !!X.zayif;
  // iyi uyan yoksa, adlarda geçen bir söz de addaki iki sözün bitişik yazılışı olabilir: "sultanahmet camii" → Sultan Ahmet Camii
  const y = !op.ayri && !X.turu && (L.zayif || !L.length || L[0].p < 110) && !X.dur() && yvAyir(X, true);
  if (!y) return L;
  const B = await yvAra(y, Object.assign({}, op, { ayri: 1, ag: X.ag })),
    W = X.S.map(s => s.w).filter(w => !y.split(' ').includes(w)),
    C = B.zayif ? [] : B.filter(k => W.every(w => yvSoz(k.ad).join('').includes(w)));
  C.eksik = B.eksik;
  return C.length ? yvKat(L, C, X.n) : L;
}
// Yazılan yalnız bir markanın adıysa o marka ("opet", "petrolofisi", "po" → "Petrol Ofisi"); değilse ya da il, ilçe adıysa ''
async function yvMarka(q) {
  const J = await yvBas(),
    w = yvSorgu(q, true, J)
      .map(s => s.w)
      .join(''),
    i = J.A.mb.get(w) || J.A.mb.get(YV_KIS[w]); // "total" → TotalEnergies
  return !i || J.A.yer.has(w) ? '' : J.m[i];
}
// Yazılandaki kurum kısaltmaları açılmış sorgu; kısaltma yoksa ''
function yvKurum(q) {
  const L = yvSoz(q);
  return L.some(w => YV_KURUM[w]) ? L.map(w => YV_KURUM[w] || w).join(' ') : '';
}
// İki aramanın sonuçları tek sırada: sözlerin hepsi tutan aramanınkiler (ikisi de öyleyse birlikte), aynı yer bir kez
function yvKat(A, B, n) {
  const K = A.length && B.length && !A.zayif !== !B.zayif ? (A.zayif ? B : A) : A.concat(B).sort((a, b) => b.p - a.p),
    L = [];
  for (const k of K) if (L.length < n && !L.some(x => x.ad === k.ad && hav(x.ll, k.ll) < 250)) L.push(k);
  L.eksik = A.eksik + B.eksik;
  L.zayif = !L.length || !!((A.zayif || !A.length) && (B.zayif || !B.length));
  return L;
}
// Aramada i. bölge; okunamadıysa ya da süre dolduysa null
const yvBolgeAra = (X, i) => Promise.race([yvBolge(i).catch(() => null), X.sure]);
/* Telefonda duran bölgeler (yolun ve bulunulan yerin çevresi kendiliğinden iner: 460 otoYer). Söz dizini telefonda yokken ve internet yokken
   söz bunların hepsinde geçebilir sayılır: yakından uzağa taranırlar */
async function yvEldeki() {
  const on = YVR.k + 'b/';
  try {
    return (await hdIs('readonly', d => d.getAllKeys(IDBKeyRange.bound(on, on + '\uffff')))).map(k => +k.slice(on.length));
  } catch (_) {
    return [];
  }
}
/* Yazılan il ve ilçeler: X.Y = [{bit: hangi sözler, ll: merkezi, q: 0–100, il: plaka | ic: ilçe sırası, uz: bakılan yere uzaklık payı}] */
function yvYerler(X) {
  const { J, S, c, cos } = X,
    A = J.A,
    Y = [];
  // caddenin, sokağın adı yer sayılmaz: "atatürk caddesi manisa" Atatürk Mahallesi'ndeki herhangi bir cadde değildir
  X.yad = 0;
  S.forEach((s, j) => {
    const k = S[j + 1];
    if (!k || k.w === 'cadde' || !k.tq.some((q, t) => q >= 70 && J.t[t][1] === 'sokak')) return;
    X.yad |= 1 << j;
    s.iq.fill(0);
  });
  S.forEach((s, j) => {
    if (X.yad & (1 << j)) return;
    s.ilq.forEach((q, p) => {
      if (q < 68) return;
      const m = ilceListe().find(x => x.il && x.pk === p);
      if (m) Y.push({ bit: 1 << j, ll: [m.la, m.lo], q, il: p });
    });
    s.icq.forEach((q, i) => q >= 68 && Y.push({ bit: 1 << j, ll: [J.d[i][2] / 1000, J.d[i][3] / 1000], q, ic: i }));
    // ayrı yazılmış ilçe adı: "yeni mahalle", "mustafa kemal paşa"
    for (let k = j + 1, w = s.w; k < Math.min(S.length, j + 3); k++) {
      w += S[k].w;
      A.d.forEach((L, i) => {
        if (L.join('') !== w) return;
        Y.push({ bit: ((1 << (k + 1)) - 1) ^ ((1 << j) - 1), ll: [J.d[i][2] / 1000, J.d[i][3] / 1000], q: 100, ic: i });
      });
    }
  });
  for (const y of Y) y.uz = yvUzPay(yvUzak(c, y.ll, cos));
  // aynı adlı ilçelerden (Gölbaşı, Edremit) yakındaki istenmiştir
  Y.sort((a, b) => b.q - a.q || a.uz - b.uz);
  Y.filter((y, i) => y.ic != null && Y.some((x, k) => k < i && x.ic != null && x.bit === y.bit && x.q === y.q)).forEach(y => (y.uz += 30));
  // yazılmakta olan söz çok ile uyabilir: en uyanlar kalır
  X.Y = Y.sort((a, b) => b.q - a.q || a.uz - b.uz)
    .slice(0, 24)
    .concat((X.Y || []).filter(y => y.en));
}
// Yerin (ilçesi d, konumu ll) yazılan yerlere göre durumu: {bit: karşılanan sözler, q: söz başına güven, uz: uzaklık payı}
function yvYerde(X, d, ll) {
  const { J, Y, c, cos } = X,
    r = { bit: 0, uz: yvUzPay(yvUzak(c, ll, cos)) };
  for (const y of Y) {
    let u = 0;
    if (!(y.ic != null ? y.ic !== d : y.il != null ? J.d[d][1] !== y.il : (u = yvUzak(y.ll, ll, cos)) > y.en)) r.bit |= y.bit;
    else if (!X.yan || y.q <= 74) continue;
    // adı yazılan il, ilçe uzakta da olsa istenen yerdir; aynı adlı mahallelerden yakındaki
    const p = 2 + (y.en ? 0.75 : 0.35) * y.uz + 0.8 * yvUzPay(u || yvUzak(y.ll, ll, cos));
    if (p < r.uz) r.uz = p;
  }
  return r;
}
// i. bölge yazılan yerin (yvYerler, cevre) içinde ya da yanında mı
const yvBolgede = (J, i, y, cos) =>
  y.ic != null ? y.ic === J.b[i * 6] : y.il != null ? J.d[J.b[i * 6]][1] === y.il : yvBolgeUz(J, i, y.ll, cos) < y.en;
/* Sözlerin bildirdiği türler (T: S'deki tür sözlerinin sıraları): {en: en iyi uyum (0–100), s: tür sırası → 1}. Türün adı ne kadar yazıldıysa o
   kadar uyar: "hastane" Hastane'dir, Diş hastanesi değil */
function yvTurUyan(J, S, T) {
  const Q = J.A.t.map((L, i) => {
      if (J.t[i][1] === 'sokak' || T.some(j => S[j].tq[i] < 50)) return 0;
      const ad = L.filter(x => x[1] > 0.8),
        k = ad.length ? ad.filter(x => T.some(j => yvUyum(S[j], x[0]))).length / ad.length : 0;
      return Math.min(...T.map(j => S[j].tq[i])) * (k ? 0.6 + 0.4 * k : 1);
    }),
    en = Math.max(...Q);
  return { en, s: Uint8Array.from(Q, q => (q > en - 16 ? 1 : 0)) };
}
/* Yazılan yalnız bir türün adıysa ("çorbacı", "jandarma", "oto yıkama") o tür: {turler: yerler tablosundaki adları, et: etiketleri}; yer adı ya da
   başka söz de varsa null */
async function yvTurSozu(q) {
  const J = await yvBas(),
    S = yvSorgu(q, true, J);
  if (!S.length || S.some(s => J.A.yer.has(s.w))) return null;
  S.forEach(s => yvSozEsle(J, s));
  const { en, s } = yvTurUyan(
      J,
      S,
      S.map((_, j) => j)
    ),
    L = en > 66 ? J.t.filter((_, i) => s[i]) : [];
  return L.length ? { turler: [...new Set(L.map(t => t[1]))], et: new Set(L.map(t => t[0])) } : null;
}
/* Yalnız tür (ve yer) yazılmışsa ("benzinlik", "eczane manisa") o yere en yakınları bulur; değilse null. "Cadde" burada tür sayılmaz:
   caddenin adı aranır */
async function yvTurAra(X) {
  const { J, S, Y, c, cos } = X,
    yer = Y.reduce((a, y) => (y.q > 82 ? a | y.bit : a), 0),
    T = S.map((s, j) => j).filter(
      j => S[j].tq.some((q, t) => q >= 50 && J.t[t][1] !== 'sokak') && !(yer & (1 << j) && S.length > 1 && S[j].tq.every(q => q < 80))
    );
  if (!T.length || S.some((s, j) => !T.includes(j) && !(yer & (1 << j)))) return null;
  const { en, s } = yvTurUyan(J, S, T);
  if (en < 50) return null;
  const tb = T.reduce((a, j) => a | (1 << j), 0),
    yy = Y.filter(y => y.q > 82 && !(y.bit & tb)),
    // birden çok yer yazılmışsa ("migros edremit balıkesir") hepsini karşılayan
    G = yy.length ? yy.slice(0, 4) : [null],
    R_ = [];
  X.tek = en;
  for (const y of G) {
    const ll = !y || yvUzak(c, y.ll, cos) < 3000 ? c : y.ll,
      hd = X.hep & ~tb,
      // yazılan yerlerin hepsinin içinde ya da yanında olan bölgeler: "iskender kebap bursa" hem Bursa hem İskenderun olamaz
      icinde = i => yvBolgede(J, i, y, cos) && (Y.reduce((m, k) => (yvBolgede(J, i, k, cos) ? m | k.bit : m), 0) & hd) === hd,
      sart = (K, i) => !y || (yvYerde(X, K.ilce ? K.ilce[i] : J.b[K.bol * 6], [K.la[i] / YVR_BIR, K.lo[i] / YVR_BIR]).bit & hd) === hd;
    for (const [, K, i] of await yvEnYakin(ll, s, X.n + 4, y ? 6e4 : 1.5e5, sart, y && icinde, X)) R_.push(yvPuan(X, K, i));
  }
  X.tek = 0;
  return R_.length ? R_ : null;
}
// Söz j'nin yer adı olarak (il, ilçe, yakındaki mahalle ya da köy) uyduğu bölgeler: s.EY
function yvYerKanit(X, s, j) {
  const { J, Y, cos } = X,
    EY = (s.EY = new Uint8Array(J.n));
  for (let i = 0; i < J.n; i++) EY[i] = s.iq[J.b[i * 6]];
  for (const y of Y)
    if (y.en && y.bit & (1 << j)) for (let i = 0; i < J.n; i++) if (EY[i] < 74 && yvBolgeUz(J, i, y.ll, cos) < y.en) EY[i] = 74;
}
/* Söz j'nin bölgelerdeki kanıtı (0–100, en iyi uyum): s.E adlarda ve markalarda, s.ET türlerde, s.EY il, ilçe ya da mahalle olarak; s.EC:
   sonraki sözle yan yana geçtiği bölgeler (yalnız ikisi de sık geçen sözlerde: "cumhuriyet bulvarı"). Söz dizininin gereken parçaları okunur */
async function yvKanit(X, s, j) {
  const J = X.J,
    E = (s.E = new Uint8Array(J.n)),
    ET = (s.ET = new Uint8Array(J.n)),
    EC = new Uint8Array(J.n);
  s.EC = null;
  yvYerKanit(X, s, j);
  const T = await yvTurYer().catch(() => null);
  if (T && !X.oz) s.tq.forEach((q, t) => q >= 50 && T.O.has(t) && yvListe(T.b, T.O.get(t), ET, q));
  if (!J.k.length) return;
  const yeri = w => {
      let a = 0,
        b = J.k.length - 1;
      while (a < b) {
        const o = (a + b + 1) >> 1;
        if (J.k[o] <= w) a = o;
        else b = o - 1;
      }
      return a;
    },
    I = new Map(), // dizin parçası → bakılacak sözler: [söz, ağırlık, son | null (yalnız kendisi)]
    bak = (i, w, a, son, cift) => I.set(i, (I.get(i) || []).concat([[w, a, son, cift]]));
  for (const [x, a, son, ilk, cift] of s.sec) {
    const i = yeri(x);
    // bitişik yazılış için ayrıca parça indirilmez (okunacak parçalardaysa bakılır)
    if (ilk && i !== yeri(ilk) && !I.has(i)) continue;
    bak(i, x, a, son, cift);
    // söz birkaç parçaya yayılıyorsa ("kar…") en çok ikisi okunur
    if (x.length > 2 && J.k[i + 1] && J.k[i + 1].startsWith(x)) bak(i + 1, x, a, son, cift);
    // ekli yazılmış sözün kökü ("manisadaki" → manisa, "sokağı" → sokak)
    if (x > '9' && !X.oz)
      for (let k = x.length - 1; k > 2; k--)
        if (YV_EK.test(x.slice(k))) {
          const kok = x.slice(0, k);
          bak(yeri(kok), kok, a * 0.9, null);
          for (const y in YV_YUM) if (YV_YUM[y] === x[k - 1]) bak(yeri(kok), kok.slice(0, -1) + y, a * 0.9, null);
        }
  }
  await Promise.all(
    [...I].map(async ([i, L]) => {
      const P = await Promise.race([yvParca(i).catch(() => null), X.sure]);
      if (!P) {
        X.eksik++;
        X.el = X.el || yvEldeki();
        for (const k of await X.el) E[k] = 100;
        return;
      }
      for (const [x, a, son, cift] of L) {
        let l = 0,
          r = P.S.length;
        while (l < r) {
          const o = (l + r) >> 1;
          if (P.S[o] < x) l = o + 1;
          else r = o;
        }
        for (; l < P.S.length && P.S[l].startsWith(x); l++) {
          // iki harflik söz çok parçaya yayılır: dizinde yalnız kendisi aranır
          const q = P.S[l] === x ? a : son === null || x.length < 3 ? 0 : yvUy(x, P.S[l], son) * a;
          if (q) {
            yvListe(P.b, P.O[l], E, Math.round(q * 100));
            if (cift) yvListe(P.b, P.O[l], (s.EC = EC), 1);
          } else if (son === null || x.length < 3) break;
        }
      }
    })
  );
}
/* Bütün sözleri karşılayan yerler: ülke listesi bellekte taranır; bölgelerden kanıtı en güçlü ve en yakın olanlar okunur (en çok "en"
   tane, 4'erli; kalanların en iyi olasılığı bulunanları geçemeyecekse durur). eksik: bir söz karşılanmasa da olur */
async function yvBul(X, en, eksik) {
  const { J, U, S, W, c, cos, z } = X,
    top = W.reduce((a, b) => a + b, 0);
  /* bir söz eksik aranırken yazılan marka mutlaka tutmalıdır ("bim yeni mahalle": BİM olmayan bir yer değil, en yakın BİM); yazılan ilçede
     yoksa o ilçeye en yakın olanlar da öndedir, adında ilçenin adı geçenler değil */
  X.yan = eksik;
  X.zor = 0;
  if (eksik) {
    S.forEach((s, j) => {
      if (J.A.mb.has(s.w)) X.zor |= 1 << j;
      if (S[j + 1] && J.A.mb.has(s.w + S[j + 1].w)) X.zor |= 3 << j;
    });
    // caddenin adı da: "atatürk caddesi manisa" Manisa'nın bütün caddeleri değildir
    if (!X.zor && S.some(s => s.tq.some((q, t) => q >= 50 && J.t[t][1] === 'sokak')))
      S.forEach((s, j) => {
        if (!s.tq.some(q => q >= 50) && !s.iq.some(q => q > 82)) X.zor |= 1 << j;
      });
  }
  const R_ = yvTara(X, U, eksik);
  let bek = yvNefes(z);
  if (bek) await bek;
  const ag = YVR.ag;
  await Promise.all(S.map((s, j) => (s.E ? null : yvKanit(X, s, j))));
  X.ag += YVR.ag - ag; // söz dizininin parçaları sınıra sayılmaz: üç sözlü aramada bölgelere yer kalmıyordu
  z.t = performance.now();
  const A = [],
    B = [],
    // yerin tek türü olur: tür olarak ancak aynı türü anlatan sözler birlikte sayılır ("erkek lisesi": erkek kuaförü değil)
    turler = [0];
  S.forEach((s, j) => {
    let g = 0;
    S.forEach((k, m) => {
      if (s.tq.some((q, t) => q >= 50 && k.tq[t] >= 50)) g |= 1 << m;
    });
    if (g && !turler.includes(g)) turler.push(g);
  });
  for (let i = 0; i < J.n; i++) {
    let p = -1,
      kel = 0,
      yer = 0;
    for (let j = 0; j < S.length; j++)
      if (S[j].EY[i] < 60) kel++;
      else yer |= 1 << j;
    if (!kel) continue;
    for (const g of turler) {
      let u = 0,
        yok = 0,
        m = 0;
      for (let j = 0; j < S.length; j++) {
        const s = S[j],
          b = s.EY[i],
          a = b < 60 ? (eksik && X.yn & (1 << j) ? 0 : Math.max(s.E[i], g & (1 << j) ? s.ET[i] : 0)) || b : b;
        if (a) m |= 1 << j;
        else yok += W[j];
        u += W[j] * a;
      }
      if (u > p && !(!eksik ? yok : X.zor ? (m & X.zor) !== X.zor : yok > top * 0.5 || yok > 1)) p = u;
    }
    if (p < 0) continue;
    // iki sözün yan yana geçtiği bölgeler biliniyorsa öbürleri geriye kalır
    for (let j = 0; j < S.length - 1; j++)
      if (S[j].EC && !S[j].EC[i] && S[j].EY[i] < 60 && S[j + 1].EY[i] < 60) p -= 16 * (W[j] + W[j + 1]);
    let uz = yvUzPay(yvBolgeUz(J, i, c, cos));
    for (const y of X.Y)
      if (yvBolgede(J, i, y, cos) || (X.yan && y.q > 74))
        uz = Math.min(uz, 2 + (y.en ? 0.75 : 0.35) * y.uz + 0.8 * yvUzPay(yvBolgeUz(J, i, y.ll, cos)));
    (yer & X.yn ? A : B).push([p / top + 22 - uz, i]);
  }
  /* A: yazılan ilçedeki, ildeki bölgeler; B: o söz yalnız bir yerin adında geçen bölgeler. İkisinden dönüşümlü okunur: "garanti alanya"
     Alanya'daki şubeleri, "akdeniz üniversitesi" Mersin'in Akdeniz ilçesinde olmayan üniversiteyi de bulsun */
  for (const H of [A, B]) H.sort((p, q) => q[0] - p[0]);
  if (X.el) en = 60; // telefondakiler çabuk okunur
  // önceki turlarda okunmuş bölgeler eldedir: önce onlar taranır
  const oku = async K => {
    if (!K) X.eksik++;
    else R_.push(...yvTara(X, K, eksik));
    if ((bek = yvNefes(z))) await bek;
  };
  for (const H of [A, B]) for (const x of H) if (X.B.has(x[1])) await oku(X.B.get(x[1]));
  const L = [],
    sec = H => H.filter(x => !X.B.has(x[1])),
    A_ = sec(A),
    B_ = sec(B);
  for (let a = 0, b = 0; L.length < en && (a < A_.length || b < B_.length);) {
    for (let k = 0; k < 2 && a < A_.length; k++) L.push(A_[a++]);
    for (let k = 0; k < 2 && b < B_.length; k++) L.push(B_[b++]);
  }
  for (let i = 0, k = X.el ? 8 : 4; i < L.length && i < en && !X.dur(); i += k, k = X.el ? 8 : 2) {
    const umut = Math.max(...L.slice(i).map(x => x[0]));
    // iyi sonuç bulunduysa durur; siteden indirilen dosya sekizi (hiç sonuç yoksa yirmi dördü) bulduysa eldekiyle yetinir. Bir söz eksik
    // aranırken eldeki bölgeler o sözün geçtiği yerlerdir: en umutlu dördü yine okunur
    const yeter = R_.filter(r => r.p > umut - 8).length >= (i < 8 ? 6 : 1) || YVR.ag - X.ag >= (R_.length ? 8 : 24);
    if (yeter && (i || !eksik)) break;
    for (const K of await Promise.all(L.slice(i, Math.min(en, i + k)).map(x => yvBolgeAra(X, x[1])))) {
      if (K) X.B.set(K.bol, K);
      await oku(K);
    }
  }
  return R_;
}
// Listenin (ülke ya da bölge) sözlere uyan kayıtları, puanlarıyla
function yvTara(X, K, eksik) {
  const { J, S, hep, W } = X,
    R_ = [],
    top = W.reduce((a, b) => a + b, 0),
    bit = (n, f) => {
      const B = new Uint8Array(n);
      S.forEach((s, j) => {
        const Q = f(s);
        for (let i = 0; i < n; i++) if (Q[i] >= 50) B[i] |= 1 << j;
      });
      return B;
    };
  if (!X.bw || X.bk !== S.map(s => s.sec.length).join()) {
    X.bk = S.map(s => s.sec.length).join();
    X.bw = bit(J.W.length, s => s.sq);
    X.bt = bit(J.t.length, s => s.tq);
    X.bm = bit(J.m.length, s => s.mq);
    X.bi = bit(J.d.length, s => s.iq);
  }
  if (!K.sz)
    K.sz = araKucuk(K.soz.join('\n'))
      .split('\n')
      .map(w => (/^[a-z0-9]*$/.test(w) ? w : yvSoz(w).join(' ')));
  const bl = new Uint8Array(K.sz.length);
  K.sz.forEach((w, i) => {
    for (let j = 0; j < S.length; j++)
      if (w.includes(' ') ? w.split(' ').some(x => yvUyum(S[j], x) >= 0.5) : yvUyum(S[j], w) >= 0.5) bl[i] |= 1 << j;
  });
  const nk = X.Y.filter(y => y.en),
    nb = nk.reduce((a, y) => a | y.bit, 0),
    agir = new Float32Array(hep + 1);
  for (let m = 0; m <= hep; m++) for (let j = 0; j < S.length; j++) if (m & (1 << j)) agir[m] += W[j];
  const zor = eksik ? X.zor : 0,
    esik = (!eksik ? top : zor ? 0 : Math.max(top * 0.5, top - 1)) - 1e-6,
    { bw, bt, bm, bi } = X,
    ic = K.ilce ? 0 : bi[J.b[K.bol * 6]];
  for (let i = 0; i < K.n; i++) {
    let m = bt[K.tur[i]] | bm[K.mar[i]],
      p = K.adO[i],
      l = K.soO[i];
    for (let x; (x = K.ad[p++]);) m |= x === 1 ? bl[l++] : x < 128 ? bw[x - 2] : bw[126 + (((x & 127) << 8) | K.ad[p++])];
    if (!m || (m & zor) !== zor) continue;
    const y = m | (K.ilce ? bi[K.ilce[i]] : ic);
    if (agir[y] < esik && (!nb || agir[y | nb] < esik)) continue;
    const r = yvPuan(X, K, i);
    if (r.a >= esik) R_.push(r);
  }
  return R_;
}
const YV_HAFIF = new Set('ve the mah mahallesi mahalle cd cad caddesi sk sok no subesi sube san tic ltd sti as ozel t c tc'.split(' '));
// Türün sıralamadaki payı: aynı adı taşıyan hastane, bölümünden ve derneğinden önce
const YV_ONEM = {
  hbirim: -14,
  kavsak: -12,
  durak: -8,
  atm: -6,
  taksi: -6,
  metro: -5,
  otobusfirma: -5,
  gise: -4,
  otogar: 6,
  havaalani: 6,
  hastane: 3,
  sokak: -7,
  cad: -5,
  bulvar: -4,
  yolu: -7,
  dernek: -9,
  seyahat: -8,
  sirket: -6,
  finans: -4,
  y: -5,
  emlak: -4,
  insaat: -4,
  parti: -5,
  organizasyon: -5,
  medya: -4,
  lise: 4,
  okul: 3,
  ilkokul: 2,
  ortaokul: 2,
  fakulte: 4,
  saglikocagi: 3,
  noter: 3,
  ptt: 3,
  banka: 2,
  nufus: 4,
  vergi: 4,
  sgk: 4,
  tapu: 3,
  kamu: 3,
  meydan: 4
};
// Adında türü de yazan büyük yerler: tür sözü yazılmasa da ad tam sayılır ("kentpark" → Kentpark AVM). Dükkan türlerinde sayılmaz: "alaçatı"
// diye arayan Alaçatı Cafe'yi aramıyordur
const YV_TURLU = new Set('avm otel hastane universite havaalani otogar kamu'.split(' '));
// w, türün (sırası t) kendi sözlerinden mi: "Kentpark AVM"deki AVM, "DSİ Genel Müdürlüğü"ndeki Müdürlüğü
function yvTurSoz(J, t, w) {
  const kod = (J.kod || [])[t];
  return (
    YV_TURLU.has(kod) && (J.A.t[t].some(x => yvUy(x[0], w) > 0.9) || (kod === 'kamu' && /^(genel|bolge|mudurlugu|baskanligi)$/.test(w)))
  );
}
/* Kaydın puanı: {K, i, p: puan, a: karşılanan sözlerin ağırlığı, tam: bir sözü olduğu gibi geçiyor}. Uyum (100) + adın yazılan payı (22) + sözlerin sırası (6) + önem (en çok 30)
   − uzaklık */
function yvPuan(X, K, i) {
  const { J, S, W } = X,
    d = K.ilce ? K.ilce[i] : J.b[K.bol * 6],
    ll = [K.la[i] / YVR_BIR, K.lo[i] / YVR_BIR],
    yer = yvYerde(X, d, ll),
    yazi = yvAd(K, i),
    A = yvSoz(yazi),
    M = J.A.m[K.mar[i]],
    mvar = M.length && !M.every(w => A.includes(w)),
    ad = mvar ? M.concat(A) : A;
  let u = 0,
    top = 0,
    a = 0,
    kp = 0,
    kt = 0,
    enk = -1,
    sira = 0,
    tam = false;
  const Q = ad.map(() => 0),
    // önem, aranan markanın olmayan yere sayılmaz; yalnız tür yazıldıysa adın payı yoktur, uzaklık belirler
    baska = X.mar && K.mar[i] !== X.mar,
    // adı bilinmeyen yer yolun adıyla yazılır ("WC · Mithatpaşa Caddesi"): türü yazılmadıysa o caddenin kendisinden sonra gelir
    adsiz = yazi.startsWith(J.t[K.tur[i]][0] + ' · ') && !S.some(s => s.tq[K.tur[i]] >= 50),
    onem = K.onem && !baska ? K.onem[i] * (X.tek ? 0.06 : 0.12) : 0,
    // tanınmış yer (şube, durak ve istasyon değil)
    unlu = onem > 7 && !X.tek && !K.mar[i] && J.A.onem[K.tur[i]] >= 0 && (J.kod || [])[K.tur[i]] !== 'tren',
    [adp, sirap] = X.tek ? [0, 0] : [22, 6];
  S.forEach((s, j) => {
    let q = 0,
      yq = -1;
    ad.forEach((w, k) => {
      const x = yvUyum(s, w);
      if (x > Q[k]) Q[k] = x;
      if (x >= 0.96 || (s.son && w.startsWith(s.w))) tam = true;
      if (x > q) {
        q = x;
        yq = k;
      }
    });
    if (yq >= 0 && q >= 0.5) {
      if (yq === enk + 1) sira++;
      enk = yq;
    }
    // "restoran bornova": adında Bornova geçen ama başka ilçede olan sonra gelir
    if (X.yb & (1 << j) && s.iq[d] < 60 && !(yer.bit & (1 << j))) q *= 0.8;
    q = Math.max(q, s.mq[K.mar[i]] / 100, s.tq[K.tur[i]] / 100, s.iq[d] / 100, yer.bit & (1 << j) ? 0.76 : 0);
    // yalnız tür yazıldıysa adında da o söz geçen öne geçmez: "otogar", "akaryakıt"
    if (X.tek && s.tq[K.tur[i]] >= 50) q = Math.min(1, s.tq[K.tur[i]] / X.tek);
    top += W[j];
    if (q < 0.5) return;
    a += W[j];
    u += W[j] * q;
  });
  ad.forEach((w, k) => {
    // marka yazıldıysa işletme adının, yazılmayan tür sözünün ("Kentpark AVM") eksik kalması az düşürür
    const h = YV_HAFIF.has(w) ? 0.2 : Q[k] < 0.5 && !baska && yvTurSoz(J, K.tur[i], w) ? 0.35 : mvar && k >= M.length ? 0.35 : 1;
    kt += h;
    kp += h * Q[k];
  });
  // adı bütünüyle yazılmış tanınmış yer, adında o söz geçen yakındaki dükkandan önce gelir: "kapadokya"
  const butun = unlu && kp > kt * 0.9 ? 6 : 0;
  return {
    K,
    i,
    ll,
    a,
    tam: tam || S.some(s => s.mq[K.mar[i]] > 95),
    p:
      (100 * u) / top +
      (kt ? (adp * kp) / kt : adp / 2) +
      (sirap * sira) / S.length +
      onem +
      J.A.onem[K.tur[i]] -
      yer.uz +
      butun -
      (adsiz ? 12 : 0)
  };
}
// Sonuç listesi: puan sırasıyla, aynı yer bir kez
function yvSec(X, R_) {
  const L = [],
    { J, n, c, cos } = X;
  R_.sort((p, q) => q.p - p.p);
  // önemi büyük diye 150 km ötedeki, aynı adı taşıyan yakındaki yerin önüne geçmez ("kentpark": Eskişehir'deki durak değil, yakındaki AVM)
  const B = R_.slice(0, 60).filter(r => !r.k),
    oz = r =>
      r.oz == null
        ? (r.oz = yvSoz(yvAd(r.K, r.i))
            .filter(w => !YV_HAFIF.has(w) && !yvTurSoz(J, r.K.tur[r.i], w))
            .join(' '))
        : r.oz;
  for (const r of B)
    if (r.K.onem && yvUzak(c, r.ll, cos) > 1.5e5) {
      const y = B.find(x => x !== r && yvUzak(c, x.ll, cos) < 5e4 && oz(x) && oz(x) === oz(r));
      if (y && y.p < r.p) r.p = y.p - 0.1;
    }
  R_.sort((p, q) => q.p - p.p);
  for (const r of R_) {
    if (L.length >= n) break;
    const k = r.k || yvKayit(r.K, r.i),
      s = yvSoz(k.ad).join(' '),
      yol = !r.k && J.t[r.K.tur[r.i]][1] === 'sokak',
      il = r.k ? '' : yvIlce(r.K, r.i),
      uz = yvUzak(c, k.ll, cos);
    if (L.some(x => x.s === s && (yvUzak(x.ll, k.ll, cos) < (yol ? 1500 : 250) || (yol && x.il === il)))) continue;
    // hiçbir sözü olduğu gibi geçmeyen çok uzaktaki yer, yakında sonuç varken yazılmaz ("tır parkı": Tire Park AVM)
    if (uz > 1.5e5 && !r.k && !r.tam && L.some(x => x.uz < uz / 3)) continue;
    // yakında üçü bulunan şubenin çok uzaktakisi yazılmaz
    if (uz > 1e5 && L.filter(x => x.s === s && x.uz < uz / 3).length > 2) continue;
    if (r.k) L.push(Object.assign(k, { p: Math.round(r.p * 10) / 10, s, il }));
    else
      L.push(
        Object.assign(k, {
          alt: k.et + (il ? ' · ' + il : ''),
          ik: yvSimge(r.K, r.i),
          uz: Math.round(uz),
          p: Math.round(r.p * 10) / 10,
          s,
          il
        })
      );
  }
  for (const x of L) {
    delete x.s;
    delete x.il;
  }
  return L;
}
// Sözün adlarda, türlerde, yerlerde bir karşılığı var mı
const yvVar = s => s.E.some(Boolean) || s.ET.some(Boolean) || s.EY.some(Boolean) || s.mq.some(Boolean) || s.sq.some(Boolean);
/* Karşılığı olmayan bitişik söz bilinen iki sözden kuruluysa ayrılmış sorgu ("kizkulesi" → "kiz kulesi"); değilse ''. bilinen: adlarda geçen uzun
   söz de ayrılır (tür, marka, il ve ilçe değilse) */
function yvAyir(X, bilinen) {
  const { J, S } = X,
    var_ = w => {
      const L = J.A.S.get(w.charCodeAt(0)) || [];
      for (let i = 0; i < L.length; i += 2) if (L[i] === w) return true;
      return false;
    };
  let oldu = false;
  const W = S.map(s => {
    const x = s.w;
    if (x.length < 6 || (yvVar(s) && !(bilinen && x.length > 7 && ![s.tq, s.mq, s.iq].some(A => A.some(q => q > 70))))) return x;
    for (let k = x.length - 3; k > 2; k--)
      if (var_(x.slice(0, k)) && var_(x.slice(k))) {
        oldu = true;
        return x.slice(0, k) + ' ' + x.slice(k);
      }
    return x;
  });
  return oldu ? W.join(' ') : '';
}
// Yol türü sözüne ("caddesi") karıştırılan öbür tür ("bulvarı") seçenek olur. Dönüş: eklendi mi
function yvYolTuru(X) {
  let eklendi = false;
  for (const s of X.S)
    if (YV_YOLU[s.w]) {
      s.sec.push([YV_YOLU[s.w], 0.8, false]);
      s.E = null;
      yvSozEsle(X.J, s);
      eklendi = true;
    }
  return eklendi;
}
/* Yazım yanlışı: hiçbir yerde geçmeyen sözlere, hepsi geçiyorsa sık sözlerden olmayanlara en çok 1–2 harf farklı sözler seçenek olur.
   Dönüş: eklendi mi */
async function yvYanlis(X) {
  const { J, S } = X,
    A = J.A;
  let eklendi = false;
  const yok = S.filter(s => !yvVar(s)),
    az = S.filter(s => ![s.sq, s.mq, s.icq, s.ilq, s.tq].some(Q => Q.some(q => q > 85))),
    B = yok.length ? yok : az;
  for (const s of B) {
    const x = s.w;
    if (x.length < 4 || /^\d/.test(x)) continue;
    const en = x.length < 7 ? 1 : 2,
      M = new Map(),
      dene = w => {
        if (w.length < 3 || M.has(w) || w.length < x.length - en || (!s.son && w.length > x.length + en)) return;
        const f = yvFark(x, w, en, s.son);
        if (f <= en) M.set(w, f);
      };
    for (const [h, L] of A.S) if (h === x.charCodeAt(0) || yok.length) for (let i = 0; i < L.length; i += 2) dene(L[i]);
    for (const L of A.d) L.forEach(dene);
    for (const L of A.il) L.forEach(dene);
    for (const L of A.m) L.forEach(dene);
    for (const L of A.t) L.forEach(y => dene(y[0]));
    if (M.size < 3 && J.k.length)
      try {
        let k = 0;
        while (k < J.k.length - 1 && J.k[k + 1] <= x) k++;
        for (const w of (await yvParca(k)).S) if (w.charCodeAt(0) === x.charCodeAt(0)) dene(w);
      } catch (_) {}
    const L = [...M]
      .filter(y => y[1] > 0)
      .sort((a, b) => a[1] - b[1] || Math.abs(a[0].length - x.length) - Math.abs(b[0].length - x.length))
      .slice(0, 6);
    if (!L.length) continue;
    for (const [w, f] of L) s.sec.push([w, 0.86 - 0.1 * f, s.son]);
    s.E = null;
    yvSozEsle(J, s);
    eklendi = true;
  }
  if (eklendi) yvYerler(X);
  return eklendi;
}
/* İki söz arasındaki harf farkı (yer değiştirmiş iki harf bir sayılır); en'i aşınca durur. bas: w'nin sözle başlaması yeter */
function yvFark(x, w, en, bas) {
  const n = x.length,
    m = Math.min(w.length, n + en);
  let o2 = null,
    o = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const s = [i];
    let k = i;
    for (let j = 1; j <= m; j++) {
      s[j] = Math.min(o[j] + 1, s[j - 1] + 1, o[j - 1] + (x[i - 1] === w[j - 1] ? 0 : 1));
      if (o2 && j > 1 && x[i - 1] === w[j - 2] && x[i - 2] === w[j - 1]) s[j] = Math.min(s[j], o2[j - 2] + 1);
      if (s[j] < k) k = s[j];
    }
    if (k > en) return en + 1;
    o2 = o;
    o = s;
  }
  return bas ? Math.min(...o) : m < w.length ? en + 1 : o[m];
}
