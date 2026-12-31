/* ===== Kendi verimizle yol (v237; v248'de ayrı işçide, v261'de bağlantı yolları, göbekler ve gerçek dönüşlerle) =====
   harita-tr/yol/ag-2612.bin.gz: Türkiye'nin araç yolları (OpenStreetMap, 14.12.2026), otoyoldan adlı sokağa kadar, kavşak düğümlü ağ. Yol
   telefonun içinde A* ile hesaplanır (tek yönler, dönüş yasakları, dönüşlerin süresi): internet gerekmez (dosya bir kez iner), başlangıç ve
   varış hiçbir yere gönderilmez. Güvenli modda yol tarifi (510), intikalin güzergahı ve dönüşleri (050 bacakGetir, 512) ve plan (420);
   normal modda yalnız internet yokken yol tarifi bunu kullanır. Sonuç yol servisinin (OSRM) biçimindedir, adımları da onun gibi kurulur.
   Hesap işçide yapılır (ekran takılmaz), 90 sn boş kalan işçi kapanır ve belleği geri verir. yaAgKur … yaYolHesap işçide de koşar: hav,
   yonDer ve birbirlerinden başka ad kullanmaz (YA_ISCI). */
/* ---------------- yol ağı ---------------- */
// Servis işçisi bu dosyayı bir kez indirip hep saklar: içeriği değişirse adı da değişmeli
const YA_DOSYA = 'yol/ag-2612.bin.gz';
/* Ağ dosyası: [başlık uzunluğu u32][başlık JSON][sütunlar]. Kenarlar yolları izleyen zincirler halinde sıralıdır: sonraki kenar öncekinin
   bittiği düğümden başlar, yeni düğümün numarası sıradakidir. Bellekte kenar iki yönlüdür: x = kenar × 2 (çizildiği yönde) ya da × 2 + 1
   (ters); x'in başladığı düğüm ke[x], bittiği ke[x ^ 1]. Dönüş: N düğüm, E kenar sayısı · dn: düğümlerin yeri (1e-5°) · kb: tür | önem |
   işaretler | yolun kimliği · kl: uzunluk · go, gs, gb: ara noktalar · der, adj: düğümden çıkan kenarlar · kim: kimlik → ad, numara, tabela */
function yaAgKur(b) {
  const hl = new DataView(b).getUint32(0, true),
    bas = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))),
    N = bas.dugum,
    E = bas.kenar,
    S = {};
  let o = 4 + hl;
  bas.sut.forEach(([ad, n]) => {
    S[ad] = { d: new Uint8Array(b, o, n), p: 0 };
    o += n;
  });
  // değişken boylu sayı
  const oku = s => {
    const d = s.d;
    let c = d[s.p++],
      v = c & 127;
    for (let k = 7; c > 127; k += 7) {
      c = d[s.p++];
      v |= (c & 127) << k;
    }
    return v;
  };
  const dn = new Int32Array(N * 2),
    ke = new Int32Array(E * 2),
    kb = new Uint32Array(E),
    kl = new Uint16Array(E),
    gs = new Uint16Array(E),
    gb = new Uint32Array((E >> 4) + 1),
    go = new Uint8Array(bas.geo),
    kim = new Int32Array(bas.kimlik * 3),
    son = new Int32Array(128), // son kullanılan 123 kimlik, yenisi önde: halka, önü so1'de
    ks = [0, 0, 0], // ad, numara, tabela sayısı
    yig = new Int32Array(N),
    der = new Int32Array(N + 1),
    tohum = [],
    U = S.u.d,
    V = S.v.d,
    tur_ = S.tur.d,
    onem = S.onem.d,
    // ara noktaları 2e-5°'nin katlarında olan (farkın yarısı yazılı) türler: il yolu ve altı, bağlantı ve göbek dışında
    kaba = bas.tur.map(([s, bag, gob]) => (s > 2 && !bag && !gob ? 1 : 0)),
    cos = new Float64Array(9000);
  for (let i = 0; i < 9000; i++) cos[i] = 1.11195 * Math.cos((i * Math.PI) / 18000);
  let dug = 0,
    e = 0,
    g = 0,
    pu = 0,
    pv = 0,
    ys = 0,
    kimN = 0,
    yol = 0,
    so1 = 0;
  while (e < E) {
    ys -= oku(S.zincir);
    if (!ys) {
      const [x, y] = [oku(S.bas), oku(S.bas)];
      dn[dug * 2] = (x >>> 1) ^ -(x & 1);
      dn[dug * 2 + 1] = (y >>> 1) ^ -(y & 1);
      tohum.push(dug);
      yig[ys++] = dug++;
    }
    let n = yig[ys - 1],
      la = dn[n * 2],
      lo = dn[n * 2 + 1],
      sa = 1, // önceki fark: yenisi onun yönüne göre yazılmıştır
      so = 0;
    for (;;) {
      const tur = tur_[e];
      let y = oku(S.yol);
      if (y) {
        let i = y - 2;
        if (y === 1) {
          y = kimN++;
          for (let j = 0; j < 3; j++) {
            const v = oku(j ? (j > 1 ? S.yyer : S.yref) : S.yad);
            kim[y * 3 + j] = !v ? 0 : v === 1 ? ++ks[j] : ks[j] + 2 - v;
          }
          i = 122;
        } else if (y === 125) {
          y = kimN - 1 - oku(S.yolg);
          i = 122;
        } else y = son[(so1 + i) & 127];
        // öndekiler birer geri kayar; sonuncunun yerine gelen, halkayı döndürür
        if (i > 121) so1 = (so1 - 1) & 127;
        else for (; i > 0; i--) son[(so1 + i) & 127] = son[(so1 + i - 1) & 127];
        son[so1] = yol = y;
      }
      const q = oku(S.son),
        uc = q % 3,
        kb2 = kaba[tur],
        g0 = g,
        ky = cos[(la / 1000) | 0];
      let boy = 0;
      if (!(e & 15)) gb[e >> 4] = g;
      const n0 = (ke[e * 2] = n);
      for (let i = ((q / 3) | 0) + (uc < 2 ? 1 : 0); i > 0; i--) {
        let c = U[pu++],
          u = c & 127,
          v;
        for (let k = 7; c > 127; k += 7) u |= ((c = U[pu++]) & 127) << k;
        c = V[pv++];
        v = c & 127;
        for (let k = 7; c > 127; k += 7) v |= ((c = V[pv++]) & 127) << k;
        // önceki farkın yönüne geri çevrilir (dallanma olmadan: iki kat hızlı); y: sütunlar yer değiştirmiş mi
        const m = so >> 31,
          k = sa >> 31,
          y = ((sa ^ k) - k - ((so ^ m) - m)) >> 31,
          p = (u >>> 1) ^ -(u & 1),
          r = (v >>> 1) ^ -(v & 1);
        u = (((p & ~y) | (r & y)) ^ k) - k;
        v = (((r & ~y) | (p & y)) ^ m) - m;
        const ara = i > 1 || uc > 1;
        if (kb2 && ara) {
          u = u * 2 - (la & 1);
          v = v * 2 - (lo & 1);
        }
        la += u;
        lo += v;
        boy += Math.sqrt(u * u * 1.2364 + v * v * ky * ky);
        if (u || v) {
          sa = u;
          so = v;
        }
        if (ara) {
          for (u = (u << 1) ^ (u >> 31); u > 127; u >>>= 7) go[g++] = u | 128;
          go[g++] = u;
          for (v = (v << 1) ^ (v >> 31); v > 127; v >>>= 7) go[g++] = v | 128;
          go[g++] = v;
        }
      }
      if (uc < 2) {
        n = dug++;
        dn[n * 2] = la;
        dn[n * 2 + 1] = lo;
        yig[ys++] = n;
      } else {
        n = dug - 1 - oku(S.geri);
        const u = dn[n * 2] - la,
          v = dn[n * 2 + 1] - lo;
        boy += Math.sqrt(u * u * 1.2364 + v * v * ky * ky);
      }
      ke[e * 2 + 1] = n;
      der[n0]++;
      der[n]++;
      kb[e] = tur | (((onem[e >> 2] >> ((e & 3) * 2)) & 3) << 7) | (yol << 13);
      kl[e] = boy < 8191 ? boy * 4 + 0.5 : 32768 + Math.min(32767, boy / 4);
      gs[e++] = g - g0;
      if (uc) break;
    }
  }
  /* komşuluk listesi: düğümden çıkan yönlü kenarlar (tek yönün tersi de içindedir: kavşağın kolları sayılır) */
  const adj = new Int32Array(E * 2);
  for (let i = 0; i < N; i++) der[i + 1] += der[i];
  for (let x = E * 2 - 1; x >= 0; x--) adj[--der[ke[x]]] = x;
  /* türler: sınıf (1 otoyol, 2 devlet yolu, 3 il yolu, 4–5 ilçe yolu, 6 köy yolu, 7 sokak, 8 yaşam sokağı, 9 tesis içi), bağlantı yolu,
     göbek, ücretli, tek yön (1 çizildiği yönde, -1 ters), hız (m/sn). Hızlar normal modun yol servisine yakındır: iki modda aynı yol çıksın */
  const tur = bas.tur.map(([s, bag, gob, uc, yon]) => ({
    s,
    bag,
    gob,
    uc,
    yon,
    h: Math.min(gob ? 30 : 200, [40, 100, 88, 65, 52, 40, 25, 20, 10, 12][s], bag ? [40, 60, 50, 45, 40, 35, 25][s] || 20 : 200) / 3.6
  }));
  /* dönüş yasakları. yasak: x'ten geçilemeyen yönlü kenarlar · ara: x'e o kenardan gelindiyse geçilemeyen [önceki, sonraki] (orta refüjdeki
     geçitten geri dönüş) */
  const yasak = new Map(),
    ara = new Map(),
    ekle = (M, k, v) => (M.has(k) ? M.get(k).push(v) : M.set(k, [v]));
  for (let x = 0; S.yasak.p < S.yasak.d.length;) {
    x += oku(S.yasak);
    const a = oku(S.yasak),
      f = v => x + ((v >>> 1) ^ -(v & 1)),
      y = f(oku(S.yasak));
    if (a) ekle(ara, f(a - 1), [x, y]);
    else ekle(yasak, x, y);
  }
  /* gizli: göbek kenarındaki, ağda olmayan (adsız sokak) çıkışların sayısı · cikis: bağlantı yolunun çıkış numarası */
  const gizli = new Map(),
    cikis = new Map(),
    sirali = (s, f) => {
      for (let x = 0; s && s.p < s.d.length;) f((x += oku(s)));
    };
  sirali(S.gizli, x => gizli.set(x >> 2, (x & 3) + 1));
  // ucunda adsız bir sokak düz süren yönlü kenarlar (yolun sonu değildir): kb'de iki bit
  sirali(S.duz, x => (kb[x >> 1] |= 512 << (x & 1)));
  sirali(S.cikis, x => cikis.set(x, bas.cikis[oku(S.cikis)]));
  /* viraj: kenarın içinde yolun döndüğü, adsız bir sokağın düz sürdüğü yerler [ara nokta sırası × 4 + yönler (1: ileri giden için, 2: geri
     giden için)] */
  const viraj = new Map();
  sirali(S.viraj, x => {
    const L = [];
    for (let n = oku(S.viraj); n > 0; n--) L.push(oku(S.viraj));
    viraj.set(x, L);
  });
  /* arama kutuları: dosyada art arda gelen 256 düğümün (kd) ve 256 kenarın başlarının (kk) sınırları, kenarların en uzunu (ku, m). En
     yakın yol aranırken uzaktaki kutuların içine bakılmaz (yaKenarYakin) */
  const kutu = (n, bas) => {
      const K = new Int32Array(((n + 255) >> 8) * 4);
      for (let j = 0, i = 0; i < n; j += 4) {
        let a = 1e9,
          b = 1e9,
          c = -1e9,
          d = -1e9;
        for (const s = Math.min(n, i + 256); i < s; i++) {
          const q = bas ? bas[i * 2] * 2 : i * 2,
            la = dn[q],
            lo = dn[q + 1];
          if (la < a) a = la;
          if (la > c) c = la;
          if (lo < b) b = lo;
          if (lo > d) d = lo;
        }
        K[j] = a;
        K[j + 1] = b;
        K[j + 2] = c;
        K[j + 3] = d;
      }
      return K;
    },
    kd = kutu(N),
    kk = kutu(E, ke),
    ku = new Int32Array((E + 255) >> 8);
  for (let i = 0; i < E; i++) {
    const v = kl[i],
      m = v < 32768 ? (v >> 2) + 1 : (v - 32768) * 4;
    if (m > ku[i >> 8]) ku[i >> 8] = m;
  }
  // birbirine bağlı olmayan parçalar (ada) dosyada ayrı ayrı durur: kenarın hangi parçada olduğu ilk düğümünden bilinir
  const parca = e => {
    let i = 0;
    while (i + 1 < tohum.length && tohum[i + 1] <= ke[e * 2]) i++;
    return i;
  };
  // metinler: satır satır; istenince çözülür
  const metin = (s, j) => {
    const d = s.d.slice(),
      k = new Uint32Array(ks[j] + 1);
    for (let i = 0, n = 0; i < d.length; i++) if (d[i] === 10) k[++n] = i + 1;
    return { d, k };
  };
  return {
    N,
    E,
    dn,
    ke,
    kb,
    kl,
    gs,
    gb,
    go,
    der,
    adj,
    kim,
    tur,
    kd,
    kk,
    ku,
    yasak,
    ara,
    gizli,
    cikis,
    viraj,
    parca,
    ad: [S.myad, S.myref, S.myyer].map(metin),
    td: new TextDecoder()
  };
}
// Kenarın uzunluğu (m)
function yaBoy(A, e) {
  const v = A.kl[e];
  return v < 32768 ? v / 4 : (v - 32768) * 4;
}
// x yönünde gidilebilir mi (tek yön)
function yaGecer(A, x) {
  const y = A.tur[A.kb[x >> 1] & 127].yon;
  return !y || y > 0 === !(x & 1);
}
// Yönlü kenarın noktaları gidiş sırasıyla: [enlem, boylam, enlem, boylam…] (1e-5°)
function yaNokta(A, x) {
  const { ke, dn, gs, gb, go } = A,
    e = x >> 1,
    u = ke[e * 2] * 2,
    v = ke[e * 2 + 1] * 2,
    p = [dn[u], dn[u + 1]];
  let g = gb[e >> 4],
    la = p[0],
    lo = p[1];
  for (let i = e & ~15; i < e; i++) g += gs[i];
  const son = g + gs[e],
    oku = () => {
      let c = go[g++],
        w = c & 127;
      for (let k = 7; c > 127; k += 7) w |= ((c = go[g++]) & 127) << k;
      return (w >>> 1) ^ -(w & 1);
    };
  while (g < son) {
    la += oku();
    lo += oku();
    p.push(la, lo);
  }
  p.push(dn[v], dn[v + 1]);
  if (x & 1)
    for (let i = 0, j = p.length - 2; i < j; i += 2, j -= 2) {
      const a = p[i],
        b = p[i + 1];
      p[i] = p[j];
      p[i + 1] = p[j + 1];
      p[j] = a;
      p[j + 1] = b;
    }
  return p;
}
/* Yönlü kenarın başındaki (uc: sonundaki) gidiş yönü (derece): ilk (son) m metresinin kirişi; tek bir köşe kavşağın yönünü bozmasın.
   ek: çok kısa kenarda çizgiyi uzatan komşu yönlü kenar (birkaç metrenin kendi yönü güvenilmez). Yol aranırken çok çağrılır: dizi kurulmaz,
   ters gidilen kenarın noktaları sondan başa okunur */
function yaYon(A, x, uc, m, ek) {
  const { ke, dn, gs, gb, go } = A;
  let z = uc ? x ^ 1 : x,
    X = 0,
    Y = 0,
    g = 0;
  const la = dn[ke[z] * 2],
    lo = dn[ke[z] * 2 + 1],
    ky = 1.11195 * Math.cos((la * Math.PI) / 18e6),
    ileri = () => {
      let c = go[g++],
        w = c & 127;
      for (let k = 7; c > 127; k += 7) w |= ((c = go[g++]) & 127) << k;
      return (w >>> 1) ^ -(w & 1);
    },
    geri = () => {
      let w = go[--g];
      while (go[g - 1] > 127) w = (w << 7) | (go[--g] & 127);
      return (w >>> 1) ^ -(w & 1);
    };
  ara: for (let i = 0; i < 2 && z >= 0; i++) {
    const e = z >> 1,
      v = ke[z ^ 1] * 2,
      ters = z & 1;
    g = gb[e >> 4];
    for (let j = e & ~15; j < e; j++) g += gs[j];
    const g0 = g,
      son = g + gs[e];
    let a = dn[ters ? v : ke[z] * 2],
      b = dn[(ters ? v : ke[z] * 2) + 1];
    if (ters)
      while (g < son) {
        a += ileri();
        b += ileri();
      }
    for (let ilk = ters, bitti = false; !bitti; ilk = 0) {
      if (ters) {
        if (!ilk) {
          b -= geri();
          a -= geri();
        }
        bitti = g === g0;
      } else if (g < son) {
        a += ileri();
        b += ileri();
      } else {
        a = dn[v];
        b = dn[v + 1];
        bitti = true;
      }
      const dx = (b - lo) * ky,
        dy = (a - la) * 1.11195,
        d = Math.sqrt(dx * dx + dy * dy);
      if (d >= m) {
        // m metreye ulaşılan yer
        const d0 = Math.sqrt(X * X + Y * Y),
          t = d > d0 ? (m - d0) / (d - d0) : 1;
        X += (dx - X) * t;
        Y += (dy - Y) * t;
        break ara;
      }
      X = dx;
      Y = dy;
    }
    z = ek >= 0 ? (uc ? ek ^ 1 : ek) : -1;
  }
  return ((Math.atan2(X, Y) * 180) / Math.PI + (uc ? 540 : 360)) % 360;
}
/* Noktaya en yakın yollar, en yakın önce: [{e: kenar, o: kenarın neresi (0–1), d: uzaklık m}]. Bölünmüş yolda karşı yön daha yakın
   olabilir: en yakından pay metre daha uzağa kadar bütün yollar adaydır. h: aracın gidiş yönü (derece; bilinmiyorsa null): yalnız o yöne
   giden yollar ve yönleri (y: 1 kenarın ileri yönü, -1 geri yönü) döner; araç karşı yakaya oturmaz, olduğu yerde geri dönmez. Bir yolun
   üstündeyse ondan 10 m'den fazla yandaki aday değildir (v262): sapağa giren araç, az önce ayrıldığı yolda sayılıp ona göre tarif veriliyordu */
function yaKenarYakin(A, ll, pay, h) {
  const { N, E, ke, dn, kl, kb, tur, kd, kk, ku } = A,
    la = ll[0] * 1e5,
    lo = ll[1] * 1e5,
    M = 1.11195,
    C = M * Math.cos((ll[0] * Math.PI) / 180),
    B = [],
    // kutunun en yakın yerine uzaklığın karesi
    uzak = (K, j) => {
      const y = Math.max(K[j] - la, la - K[j + 2], 0) * M,
        x = Math.max(K[j + 1] - lo, lo - K[j + 3], 0) * C;
      return x * x + y * y;
    };
  let en = Infinity;
  for (let i = 0; i < N; i++) {
    if (!(i & 255) && uzak(kd, i >> 6) >= en) {
      i += 255;
      continue;
    }
    const y = (dn[i * 2] - la) * M,
      x = (dn[i * 2 + 1] - lo) * C,
      d = x * x + y * y;
    if (d < en) en = d;
  }
  en = Math.sqrt(en);
  for (let e = 0; e < E; e++) {
    if (!(e & 255) && uzak(kk, e >> 6) > (en + pay + ku[e >> 8] * 1.01 + 5) ** 2) {
      e += 255;
      continue;
    }
    const u = ke[e * 2] * 2,
      v = kl[e],
      s = en + pay + (v < 32768 ? v / 4 : (v - 32768) * 4) * 1.01 + 5;
    let y0 = (dn[u] - la) * M;
    if (y0 > s || y0 < -s) continue;
    let x0 = (dn[u + 1] - lo) * C;
    if (x0 * x0 + y0 * y0 > s * s) continue; // yolun hiçbir yeri yeterince yakın olamaz
    const p = yaNokta(A, e * 2);
    let top = 0,
      eD = Infinity,
      eY = 0,
      eA = 0;
    for (let i = 2; i < p.length; i += 2) {
      const y1 = (p[i] - la) * M,
        x1 = (p[i + 1] - lo) * C,
        dx = x1 - x0,
        dy = y1 - y0,
        l2 = dx * dx + dy * dy,
        l = Math.sqrt(l2),
        t = l2 ? Math.max(0, Math.min(1, -(x0 * dx + y0 * dy) / l2)) : 0,
        px = x0 + t * dx,
        py = y0 + t * dy,
        d = px * px + py * py;
      if (d < eD) {
        eD = d;
        eY = top + t * l;
        eA = Math.atan2(dx, dy);
      }
      top += l;
      x0 = x1;
      y0 = y1;
    }
    const d = Math.sqrt(eD);
    if (d > en + pay) continue;
    let y = 0;
    if (h != null) {
      const f = Math.abs((((eA * 180) / Math.PI - h + 900) % 360) - 180),
        tek = tur[kb[e] & 127].yon;
      y = f < 60 && tek >= 0 ? 1 : f > 120 && tek <= 0 ? -1 : 0;
      if (!y) continue;
    }
    if (d < en) en = d;
    B.push({ e, o: top ? eY / top : 0, d, y });
  }
  if (en > 30000) return [];
  B.sort((a, b) => a.d - b.d);
  const yol = h != null && B.length ? B[0].d : 1e9;
  return B.filter(x => x.d <= (yol < 20 ? yol + 10 : en + pay)).slice(0, 40);
}
/* Dönüşün süresi (sn). f: açı (derece, sağ +): sağa 90° ≈3, sola 90° ≈9 (karşıdan geleni bekler), geri dönüş ≈12; ağır araçlar için yol
   servisininkinden biraz büyük. Yol, birkaç saniye için ara sokaklara sapıp çıkmaz */
function yaDonusSn(f) {
  return 12 / (1 + Math.exp(f < 0 ? (13.975 * f) / 180 + 6.05 : (-12.09 * f) / 180 + 6.99));
}
/* İki yer arası en kısa SÜRELİ yol (A*, yönlü kenarlar üzerinde: dönüşlerin süresi ve yasakları sayılır; sezgisel: kuş uçuşu / en yüksek
   hız). bas, son: yaKenarYakin adayları; ceza: { has(kenar), k: kaç kat } pahalı sayılacak kenarlar (seçenek yol aranırken). Dönüş: kat edilen parçalar [{e, a, b}]
   (kenarın a oranından b oranına) ya da null. İki uçtan da uzakta yalnız önemli kenarlara bakılır (dosyadaki önem: kenar, uçları 4, 12, 40
   km'den uzak en kısa yolların üstünde mi); hepsi: bu eleme olmadan. ust: bundan uzun süren (sn) yol aranmaz: yolu olmayan yer için bütün ağ
   gezilip saniyelerce beklenmesin */
function yaAStar(A, bas, son, ceza, hepsi, ust) {
  const { ke, kb, dn, der, adj, tur, yasak, ara } = A,
    sure = e => (yaBoy(A, e) / tur[kb[e] & 127].h) * (ceza && ceza.has(e) ? ceza.k || 1.6 : 1),
    yaya = d => d / 8, // yola kadar olan uzaklık arazi hızıyla sayılır
    enHiz = 100 / 3.6,
    ilk = new Map(),
    hedef = new Map(),
    // yönlü kenarın bittiği düğümden çıkış ve varışa kalan, adayın gidilebilen yönleri
    yonler = s => [s.e * 2, s.e * 2 + 1].filter(x => yaGecer(A, x) && !(s.y && s.y > 0 === !!(x & 1)));
  let en = ust || Infinity,
    enX = -1,
    enH = null,
    dogru = null;
  /* aynı yol üzerinde: doğrudan */
  bas.forEach(s =>
    son.forEach(t => {
      if (s.e !== t.e) return;
      const x = s.e * 2 + (t.o >= s.o ? 0 : 1);
      if (!yonler(s).includes(x) || !yonler(t).includes(x)) return;
      const c = Math.abs(t.o - s.o) * sure(s.e) + yaya(s.d + t.d);
      if (c < en) {
        en = c;
        dogru = [{ e: s.e, a: s.o, b: t.o }];
      }
    })
  );
  son.forEach(t =>
    yonler(t).forEach(x => {
      const c = (x & 1 ? 1 - t.o : t.o) * sure(t.e) + yaya(t.d),
        h = hedef.get(x);
      if (!h || c < h.c) hedef.set(x, { c, b: t.o });
    })
  );
  if (!hedef.size || !bas.length) return dogru;
  const hN = [...hedef.keys()].map(x => ke[x] * 2),
    hLa = dn[hN[0]],
    hLo = dn[hN[0] + 1],
    hC = 1.11195 * Math.cos((hLa / 1e5) * (Math.PI / 180)),
    uzak = (n, la, lo) => {
      const y = (dn[n * 2] - la) * 1.11195,
        x = (dn[n * 2 + 1] - lo) * hC;
      return Math.sqrt(x * x + y * y);
    },
    // hedef düğümleri birbirinden en çok bir yol boyu uzaktır: bu pay sezgiselden düşülür
    hP = Math.max(...hN.map(n => uzak(n / 2, hLa, hLo))),
    b0 = ke[bas[0].e * 2] * 2,
    bLa = dn[b0],
    bLo = dn[b0 + 1];
  /* gezilen yönlü kenarlar: açık adresli tablo (ağın hepsi kadar bellek ayrılmaz). ta: x + 1, tg: süre, tp: önceki x + 1, tk: bitti */
  let boy = 1 << 15,
    dolu = 0,
    ta = new Int32Array(boy),
    tg = new Float64Array(boy),
    tp = new Int32Array(boy),
    tk = new Uint8Array(boy);
  const bul = x => {
      let i = (Math.imul(x + 1, -1640531535) >>> 7) & (boy - 1);
      while (ta[i] && ta[i] !== x + 1) i = (i + 1) & (boy - 1);
      return i;
    },
    buyut = () => {
      const [a, g, p, k] = [ta, tg, tp, tk];
      boy *= 2;
      ta = new Int32Array(boy);
      tg = new Float64Array(boy);
      tp = new Int32Array(boy);
      tk = new Uint8Array(boy);
      for (let j = 0; j < a.length; j++)
        if (a[j]) {
          const i = bul(a[j] - 1);
          ta[i] = a[j];
          tg[i] = g[j];
          tp[i] = p[j];
          tk[i] = k[j];
        }
    };
  /* ikili yığın */
  const yx = [],
    yf = [];
  const it = (x, f) => {
    let i = yx.length;
    yx.push(x);
    yf.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (yf[p] <= f) break;
      yx[i] = yx[p];
      yf[i] = yf[p];
      i = p;
    }
    yx[i] = x;
    yf[i] = f;
  };
  const al = () => {
    const x = yx[0],
      sx = yx.pop(),
      sf = yf.pop(),
      u = yx.length;
    if (u) {
      let i = 0;
      for (;;) {
        let m = i * 2 + 1;
        if (m >= u) break;
        if (m + 1 < u && yf[m + 1] < yf[m]) m++;
        if (yf[m] >= sf) break;
        yx[i] = yx[m];
        yf[i] = yf[m];
        i = m;
      }
      yx[i] = sx;
      yf[i] = sf;
    }
    return x;
  };
  // x'e onceki'den g saniyede varıldı
  const koy = (x, g, onceki) => {
    let i = bul(x);
    if (!ta[i]) {
      if (dolu * 2 >= boy) {
        buyut();
        i = bul(x);
      }
      dolu++;
      ta[i] = x + 1;
    } else if (tk[i] || tg[i] <= g) return false;
    tg[i] = g;
    tp[i] = onceki;
    it(x, g + Math.max(0, uzak(ke[x ^ 1], hLa, hLo) * 0.97 - hP) / enHiz);
    return true;
  };
  bas.forEach(s => yonler(s).forEach(x => koy(x, (x & 1 ? s.o : 1 - s.o) * sure(s.e) + yaya(s.d), 0) && ilk.set(x, s.o)));
  while (yx.length) {
    const f = yf[0],
      x = al(),
      i = bul(x);
    if (tk[i]) continue;
    tk[i] = 1;
    if (f >= en) break;
    const g = tg[i],
      once = tp[i] - 1,
      n = ke[x ^ 1],
      d0 = der[n],
      d1 = der[n + 1];
    const m = hepsi ? 0 : Math.min(uzak(n, bLa, bLo), uzak(n, hLa, hLo) - hP),
      esik = m < 4000 ? 0 : m < 12000 ? 1 : m < 40000 ? 2 : 3,
      gob = tur[kb[x >> 1] & 127].gob,
      Y = yasak.get(x),
      Z = ara.get(x);
    let gel = -1;
    for (let k = d0; k < d1; k++) {
      const y = adj[k],
        e = y >> 1,
        t = tur[kb[e] & 127];
      if (((kb[e] >> 7) & 3) < esik || (t.yon && t.yon > 0 === !!(y & 1))) continue; // tek yön
      if ((Y && Y.includes(y)) || (Z && Z.some(z => z[1] === y && z[0] === once))) continue;
      let c = g;
      if (y === (x ^ 1)) {
        // aynı yoldan geri dönüş: çıkmazda ya da başka çare yoksa bir kavşakta; bölünmüş yolda, bağlantıda, göbekte olmaz
        if (t.s < 3 || t.bag || t.gob) continue;
        c += d1 - d0 > 1 ? 180 : 30;
      } else if (d1 - d0 > 2 && !(gob && t.gob)) {
        if (gel < 0) gel = yaYon(A, x, 1, 15);
        c += yaDonusSn(((yaYon(A, y, 0, 15) - gel + 540) % 360) - 180);
      }
      const h = hedef.get(y);
      if (h && c + h.c < en) {
        en = c + h.c;
        enX = x;
        enH = { e, a: y & 1, b: h.b };
        dogru = null;
      }
      koy(y, c + sure(e), x + 1);
    }
  }
  if (dogru) return dogru;
  if (enX < 0) return null;
  const K = [enH];
  for (let x = enX, p; x >= 0; x = p - 1) {
    p = tp[bul(x)];
    K.push({ e: x >> 1, a: p ? x & 1 : ilk.get(x), b: x & 1 ? 0 : 1 });
  }
  // iki nokta aynı kavşağa düştüyse yol sıfır uzunluktadır, yok değildir: komşu iki durak bütün yolu "hesaplanamadı" yapıyordu
  const Y = K.reverse().filter(p => p.a !== p.b);
  return Y.length ? Y : [K[0]];
}
/* ---------------- dönüşler ---------------- */
// İki açı arasındaki işaretli fark (sağ +, -180…180)
function yaAci(a, b) {
  return ((((b - a) % 360) + 540) % 360) - 180;
}
// Kenarın adı (j = 0), numarası (1), tabelasındaki yerler (2)
function yaMetin(A, x, j) {
  const i = A.kim[(A.kb[x >> 1] >>> 13) * 3 + j],
    m = A.ad[j];
  return i ? A.td.decode(m.d.subarray(m.k[i - 1], m.k[i] - 1)) : '';
}
// İki kenar aynı yol mu: 1 aynı ad ya da numara, -1 ikisinin de adı var ama başka, 0 bilinmez (birinin adı yok)
function yaAyni(A, x, y) {
  if (y < 0) return 0;
  const K = A.kim,
    i = (A.kb[x >> 1] >>> 13) * 3,
    j = (A.kb[y >> 1] >>> 13) * 3;
  if ((!K[i] && !K[i + 1]) || (!K[j] && !K[j + 1])) return 0;
  return (K[i] && K[i] === K[j]) || (K[i + 1] && K[i + 1] === K[j + 1]) ? 1 : -1;
}
// x'in sonunda ağda olmayan adsız bir sokak düz sürüyor
function yaDuz(A, x) {
  return (A.kb[x >> 1] >> (9 + (x & 1))) & 1;
}
/* X yolunun i. kenarından sonrakine geçilen kavşak. n: düğüm · gel, git: geliş ve gidiş yönü · a: dönüş açısı (sağ +) · K: öbür kollar
   [{ x: düğümden çıkan yönlü kenar (-1: ağda olmayan adsız sokak), a: geliş yönüne göre açısı, c: oraya gidilebilir, g: oradan gelinebilir,
   t: türü }] */
function yaKavsak(A, X, i) {
  const x = X[i],
    y = X[i + 1],
    n = A.ke[y],
    kisa = (k, z) => (yaBoy(A, X[k] >> 1) < 10 && z >= 0 && z < X.length ? X[z] : -1),
    gel = yaYon(A, x, 1, 25, kisa(i, i - 1)),
    git = yaYon(A, y, 0, 25, kisa(i + 1, i + 2)),
    Y = A.yasak.get(x),
    K = [];
  for (let k = A.der[n]; k < A.der[n + 1]; k++) {
    const z = A.adj[k];
    if (z === (x ^ 1) || z === y) continue;
    K.push({
      x: z,
      a: yaAci(gel, yaYon(A, z, 0, 25)),
      c: yaGecer(A, z) && !(Y && Y.includes(z)),
      g: yaGecer(A, z ^ 1),
      t: A.tur[A.kb[z >> 1] & 127]
    });
  }
  const a = yaAci(gel, git);
  // yol burada dönüyor, adsız bir sokak düz sürüyor
  if (Math.abs(a) >= 45 && yaDuz(A, x) && !K.some(z => z.c && Math.abs(z.a) < 40))
    K.push({ x: -1, a: 0, c: true, g: true, t: { s: 7, bag: 0, gob: 0, yon: 0 } });
  return { n, gel, git, a, K };
}
/* y ile z aynı düğümden dar açıyla ayrılan iki yönlü kenar: z, y'nin sağında mı (1) solunda mı (-1). Kollar 25, 50, 100 m ilerletilir;
   yanal uzaklığın 4 m'yi geçtiği ilk yer karar verir */
function yaYan(A, y, z) {
  let s = 1;
  for (const m of [25, 50, 100]) {
    const p = yaNokta(A, z),
      b = yaYon(A, y, 0, m),
      f = yaAci(b, yaYon(A, z, 0, m)),
      ky = 1.11195 * Math.cos((p[0] * Math.PI) / 18e6);
    let u = 0;
    for (let i = 2; i < p.length && u < m; i += 2) u = Math.min(m, Math.hypot((p[i + 1] - p[1]) * ky, (p[i] - p[0]) * 1.11195));
    s = f < 0 ? -1 : 1;
    if (Math.abs(u * Math.sin((f * Math.PI) / 180)) > 4) break;
  }
  return s;
}
// Art arda gelen yönlü kenarların, iki ucunu birleştiren doğrudan en çok ne kadar uzaklaştığı (m)
function yaSapma(A, L) {
  const p = [];
  L.forEach(x => p.push(...yaNokta(A, x)));
  const ky = Math.cos((p[0] * Math.PI) / 18e6),
    u = (p[p.length - 1] - p[1]) * ky,
    v = p[p.length - 2] - p[0],
    b = Math.hypot(u, v) || 1;
  let en = 0;
  for (let i = 0; i < p.length; i += 2) en = Math.max(en, Math.abs((p[i + 1] - p[1]) * ky * v - (p[i] - p[0]) * u) / b);
  return en * 1.11195;
}
/* x yolundan gelene, z kolunun (yaKavsak K) ne kadar "aynı yolun devamı" göründüğü (küçük: daha çok): düz giden, aynı adı taşıyan, sınıfı
   düşmeyen, bağlantı olmayan kol. Eşit önemde yol ayrılıyorsa başka ad az şey söyler: iki devlet yolunun ayrımında yol gösterilir */
function yaPuan(A, x, z) {
  const t = A.tur[A.kb[x >> 1] & 127],
    k = yaAyni(A, x, z.x);
  return (
    Math.abs(z.a) +
    (k > 0 ? 0 : k < 0 ? (z.t.bag || z.t.s > t.s ? 25 : z.t.s < 3 ? 5 : 15) : 8) +
    12 * Math.max(0, Math.min(4, z.t.s - t.s)) +
    (z.t.bag && !t.bag ? 30 : 0)
  );
}
/* x kenarından en düz devamla m metre boyunca geçilen [düğüm, oraya getiren yönlü kenar]lar; geri: akışın tersine. Bağlantı yollarına
   sapmaz (x bağlantı değilse) */
function yaIzle(A, x, m, geri) {
  const O = [],
    bag = A.tur[A.kb[x >> 1] & 127].bag;
  let d = 0;
  for (let k = 0; k < 40 && d < m; k++) {
    d += yaBoy(A, x >> 1);
    const n = A.ke[x ^ 1],
      gel = yaYon(A, x, 1, 25);
    O.push([n, x]);
    let en = 60,
      y = -1;
    for (let i = A.der[n]; i < A.der[n + 1]; i++) {
      const z = A.adj[i];
      if (z === (x ^ 1) || !yaGecer(A, geri ? z ^ 1 : z) || (!bag && A.tur[A.kb[z >> 1] & 127].bag)) continue;
      const p = Math.abs(yaAci(gel, yaYon(A, z, 0, 25))) + (yaAyni(A, x, z) < 0 ? 15 : 0);
      if (p < en) {
        en = p;
        y = z;
      }
    }
    if (y < 0) break;
    x = y;
  }
  return O;
}
// Açının OSRM adı
function yaYonAdi(a) {
  const m = Math.abs(a),
    y = a > 0 ? 'right' : 'left';
  return m < 20 ? 'straight' : m < 45 ? 'slight ' + y : m < 125 ? y : 'sharp ' + y;
}
/* Gidilen yolun dönüşleri, OSRM'nin adım türleriyle: [{ i: X[i] ile X[i + 1] arasındaki kavşak, j: dönüşün bittiği kavşak, t: tür, m: yön,
   ex: göbekte kaçıncı çıkış }]. X: yönlü kenarlar, U: boyları (m), V: i → kenarın içindeki dönemeç (yaYolNesne). Yol kendiliğinden
   sürüyorsa (viraj, ad değişimi, yandan gelen yol) bir şey yazılmaz; sürücünün bir kavşakta tek hamlede yaptığı dönüş (bölünmüş yolun iki
   yakası, adacığın çevresi, köşeyi kesen kısa bağlantı) tek dönüştür */
function yaManevra(A, X, U, V) {
  const n = X.length - 1,
    tur = x => A.tur[A.kb[x >> 1] & 127],
    J = [],
    D = [0]; // kavşakların metresi
  for (let i = 0; i < n; i++) {
    J.push(V.get(i) || yaKavsak(A, X, i));
    D.push(D[i] + U[i + 1]);
  }
  // i. kavşağın girişinden j. kavşağın çıkışına toplam dönüş (tam tur sayılır: geri dönüş ±180)
  const donus = (i, j) => {
    let t = J[i].a;
    for (let k = i + 1; k <= j; k++) t += yaAci(J[k - 1].git, J[k].gel) + J[k].a;
    return t;
  };
  // k. kavşaktan geçen tek yönlü yollar: [{ x, h: gidiş yönü }]; y: güzergahın o kavşaktaki hangi kenarı da sayılsın
  const akis = (k, y) => {
    const j = J[k],
      O = j.K.filter(z => z.t.yon && !z.t.gob).map(z => ({ x: z.x, h: j.gel + z.a + (yaGecer(A, z.x) ? 0 : 180) }));
    if (tur(X[y]).yon) O.push({ x: X[y], h: y === k ? j.gel : j.git });
    return O;
  };
  // i. ve j. kavşaklar bölünmüş bir yolun iki yakası mı: aynı yolun karşılıklı giden iki şeridi, aradaki geçit onlara dik
  const orta = (i, j) => {
    const g = J[i].git;
    return akis(i, i).some(p =>
      akis(j, j + 1).some(
        q =>
          Math.abs(yaAci(p.h, q.h)) > 140 &&
          Math.abs(Math.abs(yaAci(p.h, g)) - 90) < 50 &&
          yaAyni(A, p.x, q.x) >= 0 &&
          Math.abs(tur(p.x).s - tur(q.x).s) < 2
      )
    );
  };
  // seçilmeyen B kolu az ileride yine bu yola bağlanıyor (gişe kulvarları, adacığın öbür yanı): sürücünün seçmesi gerekmez
  const kavusur = (i, B) => {
    if (B.x < 0) return false;
    const Y = new Set();
    for (let k = i + 1; k < n && D[k] - D[i] < 1200; k++) Y.add(X[k + 1]);
    return yaIzle(A, B.x, 1000).some(k => Y.has(k[1]));
  };
  /* i. kavşakta gelinen yol bitip başka bir yola bağlanıyor: o yolun öbür yönüne giden kol ({ k: hangi kavşakta }; bölünmüş yolda önce geçilen
     yakada) */
  const karsi = i => {
    const y = X[i + 1],
      t = tur(y);
    for (let k = i; k >= 0 && (k === i || (t.yon && D[i] - D[k] < 60)); k--) {
      const z = J[k].K.find(z => {
        const a = z.x < 0 ? -1 : yaAyni(A, y, z.x);
        return (
          z.c &&
          !z.t.gob &&
          Math.abs(yaAci(J[k].gel + z.a, J[i].git)) > 145 &&
          (a > 0 || (!a && z.t.s === t.s && !z.t.bag && !t.bag)) &&
          (k === i || z.t.yon)
        );
      });
      if (z) return { x: z.x, a: z.a, t: z.t, k };
    }
    return null;
  };
  /* olaylar: sürücünün seçim yaptığı ya da yolun döndüğü kavşaklar. B: seçilmeyen en güçlü kol; z: zayıf (tek başına söylenmez) */
  let O = [];
  for (let i = 0; i < n; i++) {
    const j = J[i],
      x = X[i],
      y = X[i + 1],
      tx = tur(x),
      ty = tur(y);
    if (ty.gob && (!tx.gob || !i)) {
      /* göbek: çıkışa kadar geçilen çıkışlar sayılır. Çıkış sağa ayrılan yoldur (soldaki adacığın içindedir); girişte göbeğe girmeden, çıkışta
         bizimkinin sağından ayrılan yol da, bize yasak olsa da, sürücünün gördüğü bir çıkıştır */
      const sag = q => q.K.filter(z => z.x >= 0 && yaGecer(A, z.x) && !z.t.gob && z.a > q.a && z.a < 160).length;
      let k = i + 1,
        s = sag(j) + (A.gizli.get(y >> 1) || 0);
      for (; k < n && tur(X[k + 1]).gob; k++) s += sag(J[k]) + (A.gizli.get(X[k + 1] >> 1) || 0);
      const c = k < n,
        a = c ? yaAci(j.gel, J[k].git) : j.a;
      // düz giden şerit göbeğin parçası olarak çizilmiş (adacık yolun ortasında ya da yanında): sürücü çevresinden dolaşmaz, düz geçer
      if (c && Math.max(Math.abs(j.a), Math.abs(J[k].a), Math.abs(a)) < 28 && yaSapma(A, X.slice(i + 1, k + 1)) < 2.5) {
        i = k;
        continue;
      }
      if (c) s += sag(J[k]);
      O.push({ i, j: c ? k : i, o: 1, ex: c ? s + 1 : 0, a });
      if (!c) break;
      i = k;
      continue;
    }
    // göbeğin ağzından, içine girmeden sağdaki yola çıkış
    if (!tx.gob && !ty.gob && j.a >= 28 && j.K.some(z => z.t.gob && z.c) && j.K.some(z => z.t.gob && z.g)) {
      O.push({ i, j: i, o: 1, ex: 1, a: j.a });
      continue;
    }
    if (y === (x ^ 1)) {
      O.push({ i, j: i, a: 180, u: 1 });
      continue;
    }
    let B = null;
    j.K.forEach(z => {
      if (!z.c || Math.abs(z.a) > 160) return;
      const p = yaPuan(A, x, z);
      if (!B || p < B.p) B = { x: z.x, a: z.a, p, t: z.t };
    });
    const m = Math.abs(j.a),
      ayni = yaAyni(A, x, y),
      p = yaPuan(A, x, { x: y, a: j.a, t: ty }),
      T = ayni <= 0 || ty.s !== tx.s ? karsi(i) : null;
    if (T) {
      // büyük yola ya da başka adlı yola çıkışta eğik birleşme de söylenir
      const a = donus(T.k, i),
        [en, cok] = ty.s < 4 && ty.s < tx.s && !tx.bag ? [20, 180] : ty.s < tx.s ? [20, 155] : ayni < 0 ? [25, 155] : [35, 135];
      if (Math.abs(a) >= en && Math.abs(T.a) < cok) {
        O.push({ i: T.k, j: i, a, B: T, b: i, c: T.k < i ? 1 : 0, T: 1 });
        continue;
      }
    }
    /* pay: seçilmeyen kol bu kadar daha kötüyse bile seçim söylenir. Aynı yolda, aynı sınıfta kalanın payı küçüktür (düz süren yoldan ayrılan
       bağlantı ya da küçük yol seçim değildir), dönenin payı büyür. Numaralı devlet yolu düz sürerken yana ayrılan adsız, tek yönlü kol
       (dönüş şeridi) sınıfı aynı da olsa bağlantı gibidir */
    const kal = ayni >= 0 && ty.s === tx.s && !ty.bag,
      b = B ? Math.abs(B.a) : 0,
      yanBag = B && (B.t.bag || (ayni > 0 && kal && ty.s < 3 && B.t.yon && m < 12 && b > m + 5 && !yaAyni(A, y, B.x))),
      alt = B && (yanBag || B.t.s > ty.s),
      pay = (!kal ? 30 : alt && m < 12 ? 5 : B && B.t.bag ? 15 : 20) + Math.max(0, m - 20),
      dar = B ? Math.abs(yaAci(j.a, B.a)) : 0,
      kot = B ? B.t.s - ty.s : 9,
      /* her zaman söylenen ayrımlar: iki bağlantı yolu; iki yana ayrılan yollar; birbirine yakın sınıfta, dar açıyla ayrılan ve bizimki kadar
         düz yol */
      iki =
        B &&
        (yanBag
          ? ty.bag && dar < 70 && (m >= 12 || b < 45)
          : (B.a > 0 !== j.a > 0 && kot < 3 && ((m >= (ty.s > 3 ? 25 : 35) && b <= 100) || (m >= 12 && b <= m + 12))) ||
            (dar < 35 && (kot < 1 ? b <= m + 15 : kot < 2 && (ty.s > 3 ? b <= m + 12 : b + 5 <= m)))),
      // gelinen yol yana ayrılıyor; düz süren daha küçük bir yol ya da (numaralı yolda) başka bir yol
      ayri = j.K.some(z => {
        const a = z.x < 0 ? -1 : yaAyni(A, x, z.x);
        return (
          z.c &&
          !z.t.bag &&
          !z.t.gob &&
          Math.abs(z.a) < 110 &&
          ((a >= 0 && ty.s > tx.s && z.t.s < ty.s) || (a > 0 && ayni < 0 && tx.s < 4 && A.kim[(A.kb[x >> 1] >>> 13) * 3 + 1]))
        );
      });
    if (B ? p + pay > B.p || m > 60 || iki || ayri : j.K.length && m >= 20)
      O.push({ i, j: i, a: j.a, B, z: !B && m < (ayni > 0 ? 80 : ty.bag ? 70 : 45), g: tx.gob });
  }
  /* yolumuz kavşağın içinde bir yana dönüyor, öbür yana giden yol birkaç metre önce ayrıldı, karşıya süren yok: yolun sonu gibi söylenir */
  O.forEach((o, q) => {
    if (!o.z || o.o || Math.abs(o.a) < 30) return;
    const s = tur(X[o.i + 1]).s;
    for (let k = o.i - 1; k > (q ? O[q - 1].j : -1) && D[o.i] - D[k] < 40; k--) {
      const t = donus(k, o.i),
        z = J[k].K.find(
          z => z.c && !z.t.gob && !z.t.bag && z.t.s < s + 3 && z.a > 0 !== t > 0 && Math.abs(z.a) > 45 && Math.abs(z.a) < 135
        );
      if (!z || Math.abs(t) < 45 || J[k].K.some(z => z.c && Math.abs(z.a) < 40)) continue;
      Object.assign(o, { i: k, a: t, B: { x: z.x, a: z.a, t: z.t }, b: k, c: 1, z: false });
      break;
    }
  });
  /* köşeyi kesen kısa bağlantı: A yolundan B yoluna, ikisi hemen ileride kesişiyorsa ya da karşı yakaya dönülüyorsa tek dönüş */
  for (let s = 1; s < n; s++) {
    const kisa = x => tur(x).bag && !tur(x).gob;
    if (!kisa(X[s]) || tur(X[s - 1]).bag || tur(X[s - 1]).gob) continue;
    let e = s;
    while (e < n && kisa(X[e + 1])) e++;
    if (e >= n || tur(X[e + 1]).gob) continue;
    const u = D[e] - D[s - 1],
      a = donus(s - 1, e);
    if (u > 250 || Math.abs(a) < 45 || Math.abs(a) > 200) continue;
    // karşı yaka: aynı yol ya da (adı yazılı değilse) o da tek yönlü şerit; adsız iki yönlü yol başka yoldur
    const es = yaAyni(A, X[s - 1], X[e + 1]),
      geri = Math.abs(a) > 150 && (es > 0 || (!es && !!tur(X[s - 1]).yon && !!tur(X[e + 1]).yon));
    if (u > 60 && !geri) {
      // uzun bağlantının üstünde ya da sonunda yeni bir seçim varsa ayrı ayrı söylenir
      if (J.slice(s, e + 1).some(q => q.K.some(z => z.c && Math.abs(z.a) < 120))) continue;
      const duz = J[s - 1].K.filter(z => z.c && !z.t.bag).sort((p, q) => Math.abs(p.a) - Math.abs(q.a))[0],
        f = J[e].a,
        ust = J[e].K.filter(z => z.g && !z.t.bag).sort((p, q) => Math.abs(yaAci(p.a + 180, f)) - Math.abs(yaAci(q.a + 180, f)))[0];
      if (!duz || !ust) continue;
      const m = Math.min(300, u * 1.5 + 60),
        Y = new Set(yaIzle(A, duz.x, m).map(q => q[0]));
      if (!Y.has(J[e].n) && !yaIzle(A, ust.x, m, 1).some(q => Y.has(q[0]))) continue;
    }
    O = O.filter(o => o.i < s - 1 || o.i > e);
    O.push({ i: s - 1, j: e, a, B: { a: 0 }, k: 1 });
    O.sort((p, q) => p.i - q.i);
    s = e;
  }
  // i. kavşaktan a yönüne dönün demek yanıltır mı: bizimki başka yöne giderken o yöne giden, az ileride bize çıkmayan bir yol daha var
  const yanilt = (i, a) => {
    const Y = [];
    for (let k = i + 1; k < n && D[k] - D[i] < 80; k++) Y.push(J[k].n);
    return J[i].K.some(
      z =>
        z.c &&
        Math.abs(yaAci(z.a, a)) < Math.min(40, Math.abs(yaAci(J[i].a, a)) - 10) &&
        !(z.x >= 0 && Y.includes(A.ke[z.x ^ 1]) && yaBoy(A, z.x >> 1) < 80)
    );
  };
  // bölünmüş yolun bir yakası (tek yönlü, bağlantı değil)
  const serit = x => tur(x).yon && !tur(x).bag;
  // göbekten çıkıştaki kısa adacık: gidilebilecek öbür kol göbeğe geri döner
  const donen = o =>
    o.i === o.j &&
    J[o.i].K.every(
      z =>
        !z.c || (z.x >= 0 && yaBoy(A, z.x >> 1) < 40 && A.adj.slice(A.der[A.ke[z.x ^ 1]], A.der[A.ke[z.x ^ 1] + 1]).some(k => tur(k).gob))
    );
  // göbeğe girmeden sağa giden bağlantının ayrıldığı yer: "Göbekte 3. çıkış" zaten göbeğe girmeyi söyler
  const kacis = o => o.B && o.B.x >= 0 && !o.c && o.B.t.bag && Math.abs(o.a) < 45 && yaYan(A, o.B.x, X[o.i + 1]) < 0;
  /* birbirine yakın iki olay tek kavşağın parçalarıysa birleşir */
  const G = [];
  O.forEach(o => {
    const q = G[G.length - 1],
      d = q ? D[o.i] - D[q.j] : 1e9;
    if (q && !q.o && !o.o) {
      const t = donus(q.i, o.j),
        x = X[q.i],
        y = X[o.j + 1],
        // aynı yana iki dönüşten biri zorunlu (seçeneksiz): tek dönüştür, yönünü seçim yapılan kavşak söyler
        yan = q.a > 0 === o.a > 0,
        ayni = d < 60 && (!q.B || !o.B) && yan,
        a = ayni && Math.abs(t) > 135 && (q.B || o.B) ? (q.B ? q.a : o.a) : t;
      if (
        ayni ||
        (d < (yan ? 30 : 20) && D[o.i] - D[q.i] < (yan ? 50 : 40) && !yanilt(q.i, a)) ||
        (d < 60 && J.some((_, k) => k >= o.i && k <= o.j && orta(q.j, k)) && !yanilt(q.i, a)) ||
        // karşı yakaya geçip az geri gelerek soldaki yola giriş
        (d < 40 && Math.abs(q.a) > 150 && Math.abs(t) < 130 && serit(x) && q.a > 0 !== o.a > 0) ||
        (d < 120 && Math.abs(a) > 150 && Math.abs(a) < 210 && yaAyni(A, x, y) > 0 && serit(x) && serit(y))
      ) {
        // sözün yeri: seçim ilk kavşakta yapıldıysa (çıkış, sola dönüş) aynı yana kıvrılan devamı onu ileri kaydırmaz
        const b = Math.abs(o.a) > Math.abs(q.a) && !(yan && q.B && (!o.B || Math.abs(q.a) >= 45)) ? o : q;
        G[G.length - 1] = {
          i: q.i,
          j: o.j,
          a,
          B: q.B || o.B,
          z: q.z && o.z && Math.abs(a) < 50,
          k: q.k || o.k,
          u: q.u || o.u,
          b: b.b == null ? b.i : b.b,
          c: 1
        };
        return;
      }
    }
    // göbeğin ağzındaki ayrım ve birleşmeler (yolun iki yakası) dönüş değildir
    if (
      q &&
      d < 60 &&
      ((q.o && (!o.B || (!o.T && Math.abs(o.B.a) > 120) || donen(o)) && !o.o) || (o.o && !q.o && (!q.B || d < 20 || kacis(q))))
    ) {
      if (o.o) G[G.length - 1] = o;
      return;
    }
    G.push(o);
  });
  const M = [];
  G.forEach(o => {
    const x = X[o.i],
      y = X[o.j + 1],
      a = o.a,
      m = Math.abs(a),
      tx = tur(x),
      ty = tur(y),
      yaz = (t, md, i) => M.push({ i: i == null ? o.i : i, j: o.j, t, m: md, c: o.c });
    if (o.z) return;
    if (o.o) {
      M.push({ i: o.i, j: o.j, t: 'roundabout', m: yaYonAdi(a), ex: o.ex });
      return;
    }
    // bölünmüş yolun öbür yakasına geçiş; iki yönlü yoldaki keskin viraj değil
    if (o.u || (m > 150 && m < 215 && serit(x) && serit(y) && x !== y && (yaAyni(A, x, y) > 0 || (!yaAyni(A, x, y) && tx.s === ty.s))))
      return yaz('continue', 'uturn');
    const i = o.k || o.b == null || (Math.abs(J[o.i].a) >= 30 && J[o.i].a > 0 === a > 0) ? o.i : o.b,
      yan = (o.B && !o.c && o.B.x >= 0 ? yaYan(A, o.B.x, X[o.i + 1]) : a) > 0 ? 'right' : 'left';
    if (o.k) return yaz('turn', yaYonAdi(a));
    if (m < 25 && o.c) return yaAyni(A, x, y) > 0 ? null : yaz('turn', 'straight', i);
    if (o.B && !o.c && !o.T && m < 60 && kavusur(o.i, o.B)) return;
    if (ty.bag && !tx.bag && !(m < 25 && yaAyni(A, x, y) > 0))
      return yaz(tx.s < 3 ? 'off ramp' : 'on ramp', m < 45 ? 'slight ' + yan : yaYonAdi(a), i);
    // yolun sonu: karşıya süren yol yok, iki yana ayrılan yol var
    const j = J[i],
      f = yaAci(J[o.i].gel, j.gel),
      K = j.K.map(z => yaAci(0, z.a + f));
    if (
      m >= 45 &&
      m < 135 &&
      !K.some(b => Math.abs(b) < 40) &&
      !yaDuz(A, X[i]) &&
      K.some(b => b > 0 !== a > 0 && Math.abs(b) > 45 && Math.abs(b) < 140)
    )
      return yaz('end of road', yaYonAdi(a), i);
    if (o.B && !o.c && !o.T && m < 50 && Math.abs(o.B.a) < 50 && (m < 30 || Math.abs(o.B.a) >= 15)) return yaz('fork', 'slight ' + yan, i);
    yaz(yaAyni(A, x, y) > 0 && m >= 45 ? 'continue' : 'turn', yaYonAdi(a), i);
  });
  /* bağlantı yolunun sonunda ana yola (il yolu ve üstü) katılma: ana yol aynı yönden geliyor, başka seçim yok */
  for (let i = 0; i < n; i++) {
    const y = tur(X[i + 1]);
    if (!tur(X[i]).bag || y.bag || y.gob || y.s > 3 || Math.abs(J[i].a) > 60 || M.some(o => o.i <= i && o.j >= i)) continue;
    if (M.some(o => o.i > i && D[o.i] - D[i] < 60)) continue; // hemen ardından gelen dönüş daha önemlidir
    const z = J[i].K.find(z => z.g && !z.c && !z.t.bag && Math.abs(yaAci(z.a + 180, J[i].a)) < 45);
    if (z) M.push({ i, j: i, t: 'merge', m: z.a < 0 ? 'slight left' : 'slight right' });
  }
  return { J, M: M.sort((p, q) => p.i - q.i) };
}
/* Parça dizilerini (bacak başına yaAStar sonucu) çizgiye ve yol servisinin adımlarına çevirir. ham: çizgi yoldan yola (noktaların kendisi
   uçlara eklenmez). Varış adımında bag: noktanın yola uzaklığı (m); yönlendirme o yere gelince varıldı sayar (510) */
function yaYolNesne(A, parcalar, P, ham) {
  const { dn, kb, kim } = A,
    geo = [],
    tur = x => A.tur[kb[x >> 1] & 127],
    adi = (x, j) => kim[(kb[x >> 1] >>> 13) * 3 + j];
  // kenarın [a, b] parçasının noktaları, gidiş yönünde
  const cizgi = ({ e, a, b }) => {
    const q = yaNokta(A, e * 2 + (a > b ? 1 : 0)),
      p = [];
    for (let i = 0; i < q.length; i += 2) p.push([q[i] / 1e5, q[i + 1] / 1e5]);
    const x = a > b ? 1 - a : a,
      y = a > b ? 1 - b : b;
    if (x <= 0 && y >= 1) return p;
    const L = [0];
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + hav(p[i - 1], p[i]));
    const t = L[L.length - 1],
      yer = m => {
        let i = 1;
        while (i < p.length - 1 && L[i] < m) i++;
        const o = L[i] > L[i - 1] ? (m - L[i - 1]) / (L[i] - L[i - 1]) : 0;
        return [0, 1].map(k => +(p[i - 1][k] + (p[i][k] - p[i - 1][k]) * o).toFixed(5));
      };
    return [yer(x * t), ...p.filter((_, i) => L[i] > x * t && L[i] < y * t), yer(y * t)];
  };
  // çizginin i. noktasındaki yönü: ileriye (s = 1) ya da geriye (-1) doğru en az 20 m'lik kiriş
  const yonu = (i, s, uc) => {
    let j = i + s;
    while (j !== uc && hav(geo[i], geo[j]) < 20) j += s;
    return Math.round(s > 0 ? yonDer(geo[i], geo[j]) : yonDer(geo[j], geo[i])) % 360;
  };
  /* kenarın içinde yolun döndüğü, adsız bir sokağın düz sürdüğü yer (A.viraj) de kavşak sayılır: parça oradan bölünür. V: bölünen parçanın
     sırası → kavşak (yaKavsak biçiminde). Başlangıç ya da varış dönüşün dibindeyse bölünmez: nokta çoğu kez o adsız sokağın içindedir, yola
     en yakın yer dönüşün kendisidir; sürücü yolun önceki kolundan gelmez */
  const donemec = (pr, V, ilk, son) => {
    const O = [],
      dipte = (nokta, yol, m) => m < (hav(nokta, yol) > 15 ? 15 : 3);
    pr.forEach((p, pi) => {
      const L = A.viraj.get(p.e),
        ters = p.a > p.b,
        [bas, ...R] = L ? cizgi(p) : [],
        bit = R.pop();
      if (L) {
        const q = yaNokta(A, p.e * 2 + (ters ? 1 : 0)),
          n = q.length / 2,
          ky = Math.cos((q[0] * Math.PI) / 18e6),
          D = [0],
          uz = (i, j) => Math.hypot((q[2 * i + 1] - q[2 * j + 1]) * ky, q[2 * i] - q[2 * j]) * 1.11195,
          // i. noktadan ileriye (s = 1) ya da geriye (-1) ≈20 m'lik kirişin yönü
          yon = (i, s) => {
            let j = i + s;
            while (j > 0 && j < n - 1 && uz(i, j) < 20) j += s;
            return (Math.atan2((q[2 * j + 1] - q[2 * i + 1]) * ky, q[2 * j] - q[2 * i]) * 180) / Math.PI + (s > 0 ? 360 : 540);
          };
        for (let i = 1; i < n; i++) D.push(D[i - 1] + uz(i, i - 1));
        L.map(u => [ters ? n - 2 - (u >> 2) : (u >> 2) + 1, u & 3])
          .sort((x, y) => x[0] - y[0])
          .forEach(([i, y]) => {
            const o = D[i] / D[n - 1],
              f = ters ? 1 - o : o;
            if (!(y & (ters ? 2 : 1)) || (ters ? f >= p.a || f <= p.b : f <= p.a || f >= p.b)) return;
            if (!O.length && dipte(ilk, bas, Math.abs(f - p.a) * D[n - 1])) return;
            if (pi === pr.length - 1 && dipte(son, bit, Math.abs(p.b - f) * D[n - 1])) return;
            const gel = yon(i, -1) % 360,
              git = yon(i, 1) % 360,
              a = yaAci(gel, git);
            if (Math.abs(a) > 100 && tur(p.e * 2).s < 4) return; // büyük yolun firketesindeki sokak seçenek değildir
            V.set(O.length, {
              n: -1,
              yer: [q[2 * i], q[2 * i + 1]],
              gel,
              git,
              a,
              K: [{ x: -1, a: 0, c: true, g: true, t: { s: 7, bag: 0, gob: 0, yon: 0 } }]
            });
            O.push({ e: p.e, a: p.a, b: f });
            p = { e: p.e, a: f, b: p.b };
          });
      }
      O.push(p);
    });
    return O;
  };
  const legs = parcalar.map((pr, pi) => {
    const ilk = P[pi],
      son = P[pi + 1],
      V = new Map();
    pr = donemec(pr, V, ilk, son);
    if (!ham) geo.push(ilk);
    const L0 = geo.length,
      X = pr.map(p => p.e * 2 + (p.a > p.b ? 1 : 0)),
      U = pr.map(p => yaBoy(A, p.e) * Math.abs(p.b - p.a));
    pr.forEach(p => geo.push(...cizgi(p)));
    const L1 = geo.length - 1;
    if (!ham) geo.push(son);
    const { J, M } = yaManevra(A, X, U, V);
    /* adımlar. k: adımın ilk parçası, y: dönüşten çıkılan parça (yolun adı oradan) */
    const H = [{ k: 0, y: 0, t: 'depart' }],
      S = [];
    M.forEach(o => {
      H.push({ k: o.i + 1, y: o.j + 1, t: o.t, m: o.m, ex: o.ex, c: o.c });
      if (o.ex) H.push({ k: o.j + 1, y: o.j + 1, t: 'exit roundabout', m: o.m });
    });
    H.forEach((h, hi) => {
      const uc = hi + 1 < H.length ? H[hi + 1].k : X.length;
      S.push(h);
      /* adım boyunca yolun adı değişirse sessiz bir "yeni ad" adımı; adsız ya da kısa parçalar önceki yolun devamıdır */
      let c = h,
        d = 0;
      for (let k = h.y; k < uc; k++) {
        if (adi(X[k], 0) || adi(X[k], 1)) {
          if (c.x == null && d < 150) c.x = X[k];
          else if (c.x == null || yaAyni(A, c.x, X[k]) < 0) {
            let u = 0;
            for (let i = k; i < uc && u < 200 && yaAyni(A, X[k], X[i]) >= 0; i++) u += U[i];
            if (u >= 200) S.push((c = { k, y: k, t: 'new name', m: yaYonAdi(J[k - 1].a), x: X[k] }));
          } else if (!adi(c.x, 1) && adi(X[k], 1)) c.x = X[k]; // aynı yol, numarası burada yazılı
        }
        d += U[k];
      }
    });
    const adimlar = S.map((s, si) => {
      const uc = si + 1 < S.length ? S[si + 1].k : X.length,
        o = { distance: 0, duration: 0, name: '', ref: '', maneuver: { type: s.t } },
        m = o.maneuver;
      for (let k = s.k; k < uc; k++) {
        o.distance += U[k];
        o.duration += U[k] / tur(X[k]).h;
      }
      if (s.x != null) {
        o.name = yaMetin(A, s.x, 0);
        o.ref = yaMetin(A, s.x, 1);
      }
      if (s.t === 'depart') {
        m.location = geo[L0];
        m.bearing_before = 0;
        m.bearing_after = yonu(L0, 1, L1);
      } else {
        const j = J[s.k - 1];
        m.modifier = s.m;
        m.location = (j.yer || [dn[j.n * 2], dn[j.n * 2 + 1]]).map(v => v / 1e5);
        m.bearing_before = Math.round(j.gel) % 360;
        m.bearing_after = Math.round(j.git) % 360;
        if (s.t === 'roundabout') m.exit = s.ex || 1;
        /* tabela: bağlantı yolunun üstünde yazan yerler; yazılı değilse bağlantının çıktığı yol */
        let y = 0,
          no = '';
        for (let k = s.c ? s.y : s.k, d = 0; k < uc && !y && d < 3000; k++) {
          y = adi(X[k], 2) && X[k] + 1;
          d += U[k];
        }
        if (/ramp|fork/.test(s.t)) {
          no = A.cikis.get(X[s.k] >> 1) || '';
          if (!y && tur(X[s.y]).bag)
            for (let k = s.y, d = 0; k < X.length && d < 5000; k++) {
              if (!tur(X[k]).bag && (adi(X[k], 0) || adi(X[k], 1))) {
                if (s.x == null || yaAyni(A, s.x, X[k]) <= 0) o.destinations = yaMetin(A, X[k], 1) || yaMetin(A, X[k], 0);
                break;
              }
              d += U[k];
            }
        }
        if (y && !/exit|new|contin/.test(s.t)) o.destinations = yaMetin(A, y - 1, 2);
        if (no) o.exits = no;
      }
      m.location = [m.location[1], m.location[0]];
      return o;
    });
    /* varış: nokta yolun hangi yanında */
    const g = geo[L1],
      uzak = hav(g, son),
      gel = L1 > L0 ? yonu(L1, -1, L0) : 0,
      f = yaAci(gel, yonDer(g, son)),
      m = { type: 'arrive', location: ham ? [g[1], g[0]] : [son[1], son[0]], bearing_before: gel, bearing_after: 0 };
    if (uzak > 8 && Math.abs(f) > 25 && Math.abs(f) < 155) m.modifier = f > 0 ? 'right' : 'left';
    adimlar.push({ distance: 0, duration: 0, name: '', ref: '', bag: ham ? 0 : Math.round(uzak), maneuver: m });
    return {
      distance: adimlar.reduce((t, s) => t + s.distance, 0),
      duration: adimlar.reduce((t, s) => t + s.duration, 0),
      steps: adimlar
    };
  });
  /* art arda aynı noktaları ayıkla */
  const G = [];
  geo.forEach(p => {
    const s = G[G.length - 1];
    if (!s || s[0] !== p[0] || s[1] !== p[1]) G.push(p);
  });
  return {
    distance: legs.reduce((t, l) => t + l.distance, 0),
    duration: legs.reduce((t, l) => t + l.duration, 0),
    geometry: { coordinates: G.map(p => [p[1], p[0]]) },
    legs
  };
}
/* Noktalar arası yol. sec.ham: yaYolNesne; sec.secenek: en çok iki seçenek yol daha (ilkinden en az dörtte biri başka yoldan giden, en çok %25
   uzun süren; biri otoyolsuz); sec.yon: noktaların gidiş yönleri (derece ya da null; o yönde yol yoksa yönsüz bakılır).
   Yakınındaki yol ağa bağlı değilse (kapalı tesis, ada) biraz daha uzaktaki yollar denenir */
function yaYolHesap(A, P, sec) {
  const aday = (i, pay) => {
    const h = sec && sec.yon ? sec.yon[i] : null,
      B = h == null ? [] : yaKenarYakin(A, P[i], pay, h).filter(x => x.d < 300);
    return B.length ? B : yaKenarYakin(A, P[i], pay);
  };
  // önce yalnız önemli kenarlarla; onlarla bulunamazsa hepsiyle
  const bul = (u, ceza) => {
    // ada ile kara arasında yol yoktur: bütün ağ boşuna gezilmesin
    const [b, s] = u.map(B => B.filter(x => u.every(C => C.some(y => A.parca(x.e) === A.parca(y.e)))));
    return b.length && s.length ? yaAStar(A, b, s, ceza, 0, sec && sec.ust) || yaAStar(A, b, s, ceza, 1, sec && sec.ust) : null;
  };
  const parcalar = [],
    U = [];
  for (let i = 0; i + 1 < P.length; i++) {
    let r = null;
    for (const pay of [80, 800, 4000]) {
      U[i] = [aday(i, pay), aday(i + 1, pay)];
      if (!U[i][0].length || !U[i][1].length) return { routes: [] };
      if ((r = bul(U[i]))) break;
    }
    if (!r) return { routes: [] };
    parcalar.push(r);
  }
  const Y = [yaYolNesne(A, parcalar, P, sec && sec.ham)];
  if (sec && sec.secenek) {
    const ceza = new Set(parcalar.flat().map(p => p.e)),
      oto = { has: e => A.tur[A.kb[e] & 127].s === 1, k: 4 },
      // yolun C'deki kenarlardan giden bölümü (m)
      ustunde = (R, C) => R.flat().reduce((t, p) => t + (C.has(p.e) ? yaBoy(A, p.e) * Math.abs(p.b - p.a) : 0), 0),
      ara = C => {
        const R = U.map(u => bul(u, C));
        return R.every(Boolean) ? R : null;
      },
      /* seçenek yol, ilk yolla ortak olan çıkış ve giriş caddesinden de kaçıp ara sokaklara giriyordu (v270): ilk ve son 8 km'si (en çok onda
         biri) kaçınmadan yeniden bulunur */
      uclar = (L, u) => {
        const boy = M => M.map(p => yaBoy(A, p.e) * Math.abs(p.b - p.a)),
          X = Math.min(8000, boy(L).reduce((t, m) => t + m, 0) / 10),
          sira = M => {
            let t = 0;
            return boy(M).findIndex(m => (t += m) >= X);
          },
          yer = (p, o) => [{ e: p.e, o, d: 0, y: p.b > p.a ? 1 : -1 }],
          i = sira(L),
          B = i < 0 ? null : bul([u[0], yer(L[i], L[i].b)]),
          M = B ? B.concat(L.slice(i + 1)) : L,
          j = M.length - 1 - sira(M.slice().reverse()),
          S = j < M.length ? bul([yer(M[j], M[j].a), u[1]]) : null;
        return S ? M.slice(0, j).concat(S) : M;
      },
      otoN = [ustunde(parcalar, oto)];
    for (let k = 0; k < 2; k++) {
      let R = ara(ceza);
      if (!R) break;
      for (const r of [R.map((L, i) => uclar(L, U[i])), R]) {
        const y = yaYolNesne(A, (R = r), P);
        if (ustunde(R, ceza) < y.distance * 0.75 && y.duration < Y[0].duration * 1.25) {
          Y.push(y);
          otoN.push(ustunde(R, oto));
          break;
        }
      }
      R.flat().forEach(p => ceza.add(p.e));
    }
    /* eski yol: otoyoldan giden en hızlı yolun yanında otoyolsuzu da hep vardır (Balıkesir'den Bursa'ya D200); bir buçuk katından uzun sürmüyorsa.
       Üçüncü seçeneğin yerini alır */
    if (otoN[0] > 15000 && Math.min(...otoN) > 5000) {
      const R = ara(oto),
        y = R && yaYolNesne(A, R, P);
      if (y && ustunde(R, oto) < Math.min(otoN[0] / 5, Math.min(...otoN) / 2) && y.duration < Y[0].duration * 1.5) Y.splice(2, 1, y);
    }
  }
  return { routes: Y };
}

/* ---------------- işçi ---------------- */
// İşçinin kaynağına giren işlevler: 'ya…' işlevlerinden biri burada yoksa işçi çalışırken bulamaz
const YA_ISCI = [
  yonDer,
  yaGzAc,
  yaAgKur,
  yaBoy,
  yaGecer,
  yaNokta,
  yaYon,
  yaKenarYakin,
  yaDonusSn,
  yaAStar,
  yaAci,
  yaMetin,
  yaAyni,
  yaDuz,
  yaKavsak,
  yaYan,
  yaSapma,
  yaPuan,
  yaIzle,
  yaYonAdi,
  yaManevra,
  yaYolNesne,
  yaYolHesap
];
// w: işçi · hazir: ağ yüklendi sözü · is: süren istekler (no → [çöz, reddet]) · A: işçi açılamazsa sayfadaki ağ
const YI = { w: null, hazir: null, is: new Map(), no: 0, zt: 0, A: null };
// İşçiyi kapatır, belleği geri verir; süren istekler hatayla biter
function yaIsciBirak(hata) {
  clearTimeout(YI.zt);
  const S = [...YI.is.values()];
  YI.is.clear();
  try {
    if (YI.w) YI.w.terminate();
  } catch (_) {}
  YI.w = YI.hazir = YI.A = null;
  S.forEach(s => s[1](hata || new Error('kapandı')));
}
function yaIsciIste(v, aktar) {
  return new Promise((coz, at) => {
    const no = ++YI.no;
    YI.is.set(no, [coz, at]);
    YI.w.postMessage(Object.assign({ no }, v), aktar || []);
  });
}
// Yol ağını indirir (ya da telefondakini okur) ve işçide açar; işçi açılamayan telefonda sayfada
function yaIsciHazir() {
  if (!YI.hazir)
    YI.hazir = (async () => {
      const r = await fetch(TR_TABAN + YA_DOSYA);
      if (!r.ok) throw new Error('durum ' + r.status);
      const b = await r.arrayBuffer();
      try {
        const u = URL.createObjectURL(
          new Blob(
            [
              'const hav=' +
                hav +
                ';' +
                YA_ISCI.map(String).join(';') +
                ';let A=null;onmessage=async e=>{const d=e.data;try{if(d.ag){A=yaAgKur(typeof DecompressionStream==="undefined"?yaGzAc(d.ag):await new Response(new Blob([d.ag]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());postMessage({no:d.no,j:1})}else postMessage({no:d.no,j:yaYolHesap(A,d.P,d.sec)})}catch(h){postMessage({no:d.no,hata:String(h)})}}'
            ],
            { type: 'text/javascript' }
          )
        );
        YI.w = new Worker(u);
        YI.w.onmessage = e => {
          const s = YI.is.get(e.data.no);
          YI.is.delete(e.data.no);
          if (s) e.data.hata ? s[1](new Error(e.data.hata)) : s[0](e.data.j);
        };
        YI.w.onerror = () => yaIsciBirak(new Error('işçi'));
        await yaIsciIste({ ag: b }, [b]);
        URL.revokeObjectURL(u);
      } catch (_) {
        yaIsciBirak();
        const sf = Promise.resolve();
        YI.hazir = sf;
        YI.A = yaAgKur(await yaGz(YA_DOSYA));
      }
    })().catch(e => {
      yaIsciBirak(e);
      throw e;
    });
  return YI.hazir;
}
// Yol servisinin yanıtı (j) boş mu: yol telefondaki ağdan hesaplanmalı. Normal modda ağ önceden indiyse kullanılır (460 yolAgiIndir): servise
// ulaşılamadığı anda, zayıf çekimde 12 MB indirmek öbür işleri tıkardı
function yaGerek(j) {
  return !(j && Array.isArray(j.routes) && j.routes.length);
}
// Noktalar arası yol (OSRM yanıtı biçiminde: { routes: [...] }); bulunamazsa { routes: [] }; ağ indirilemezse hata verir
async function yaYol(P, sec) {
  clearTimeout(YI.zt);
  P = P.map(p => [+p[0], +p[1]]);
  try {
    await yaIsciHazir();
    if (YI.w) return await yaIsciIste({ P, sec });
    await new Promise(r => setTimeout(r, 0));
    return yaYolHesap(YI.A, P, sec);
  } finally {
    clearTimeout(YI.zt);
    if (!YI.is.size) YI.zt = setTimeout(yaIsciBirak, 90000);
  }
}
