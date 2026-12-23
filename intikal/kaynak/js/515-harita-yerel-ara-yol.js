/* ===== Kendi verimizle yol (v237; v248'de ayrı işçide) =====
   harita-tr/yol/ag.bin.gz: Türkiye'nin araç yolları, otoyoldan köy yoluna kadar, kavşak düğümlü ağ. Yol telefonun içinde A* ile (tek yön
   kurallarıyla) hesaplanır: internet gerekmez (dosya bir kez iner), başlangıç ve varış hiçbir yere gönderilmez. Güvenli modda yol tarifi
   (510), intikalin güzergahı (050 bacakGetir) ve plan (420); normal modda yalnız internet yokken yol tarifi bunu kullanır. Sonuç OSRM
   biçimindedir. Ağ ≈60 MB bellek tutar, açılması 1–3 sn sürer: hesap işçide yapılır (ekran takılmaz), 90 sn boş kalan işçi kapanır ve
   belleği geri verir. yaAgKur … yaYolHesap işçide de koşar: hav, yonDer ve birbirlerinden başka ad kullanmaz. */
/* ---------------- yol ağı ---------------- */
// Ağ dosyası: [başlık uzunluğu u32][başlık JSON][hizalama][düğüm i32×2][kenar i32×5: iki uç, metre, sınıf|yön, ad][geo konumları i32][geo i32]
function yaAgKur(b) {
  const dv = new DataView(b),
    hl = dv.getUint32(0, true),
    bas = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl)));
  let o = 4 + hl;
  while (o % 4) o++;
  const N = bas.dugum,
    E = bas.kenar;
  const dn = new Int32Array(b, o, N * 2);
  o += N * 8;
  const ke = new Int32Array(b, o, E * 5);
  o += E * 20;
  const gofs = new Int32Array(b, o, E + 1);
  o += (E + 1) * 4;
  const go = new Int32Array(b, o, bas.geo);
  /* komşuluk listesi (CSR): her yönlü geçiş için kenar no ve yön (ileri +, geri −) */
  const der = new Int32Array(N + 1);
  for (let e = 0; e < E; e++) {
    const t = (ke[e * 5 + 3] >> 4) - 1; /* 0 çift yön, 1 ileri tek yön, -1 geri tek yön */
    if (t >= 0) der[ke[e * 5] + 1]++;
    if (t <= 0) der[ke[e * 5 + 1] + 1]++;
  }
  for (let i = 0; i < N; i++) der[i + 1] += der[i];
  const adj = new Int32Array(der[N]),
    dol = der.slice(0, N);
  for (let e = 0; e < E; e++) {
    const t = (ke[e * 5 + 3] >> 4) - 1;
    if (t >= 0) adj[dol[ke[e * 5]]++] = e + 1;
    if (t <= 0) adj[dol[ke[e * 5 + 1]]++] = -(e + 1);
  }
  /* m/sn: otoyol, devlet yolu (D-…), il yolu, ikinci derece, üçüncü derece, köy yolu. Normal modun yol servisine (OSRM otomobil) yakın:
     iki modda aynı yol çıksın (dosyadaki hızlarda köy yolu ilçe yolundan hızlıydı) */
  const hz = [40, 100, 88, 65, 52, 40, 25].map(x => x / 3.6);
  return { N, E, dn, ke, gofs, go, der, adj, adlar: bas.adlar || [], hz };
}
/* Noktaya en yakın yollar, en yakın önce: [{e: kenar, o: kenarın neresi (0–1), d: uzaklık m}]. Bölünmüş yolda karşı yön daha yakın
   olabilir: en yakından pay metre daha uzağa kadar bütün yollar adaydır. h: aracın gidiş yönü (derece; bilinmiyorsa null): yalnız o yöne
   giden yollar ve yönleri (y: 1 kenarın ileri yönü, -1 geri yönü) döner; araç karşı yakaya oturmaz, olduğu yerde geri dönmez */
function yaKenarYakin(A, ll, pay, h) {
  const { E, ke, dn, gofs, go } = A,
    la = ll[0] * 1e5,
    lo = ll[1] * 1e5,
    M = 1.11195,
    C = M * Math.cos((ll[0] * Math.PI) / 180),
    B = [];
  let en = Infinity;
  for (let e = 0; e < E; e++) {
    const u = ke[e * 5] * 2,
      y = (dn[u] - la) * M,
      x = (dn[u + 1] - lo) * C,
      d = x * x + y * y;
    if (d < en) en = d;
  }
  en = Math.sqrt(en);
  for (let e = 0; e < E; e++) {
    const u = ke[e * 5] * 2,
      s = en + pay + ke[e * 5 + 2] * 1.01 + 5;
    let y0 = (dn[u] - la) * M,
      x0 = (dn[u + 1] - lo) * C;
    if (x0 * x0 + y0 * y0 > s * s) continue; // yolun hiçbir yeri yeterince yakın olamaz
    const v = ke[e * 5 + 1] * 2,
      a1 = gofs[e + 1];
    let top = 0,
      eD = Infinity,
      eY = 0,
      eA = 0;
    for (let i = gofs[e]; i <= a1; i += 2) {
      const y1 = ((i === a1 ? dn[v] : go[i]) - la) * M,
        x1 = ((i === a1 ? dn[v + 1] : go[i + 1]) - lo) * C,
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
        tek = (ke[e * 5 + 3] >> 4) - 1;
      y = f < 60 && tek >= 0 ? 1 : f > 120 && tek <= 0 ? -1 : 0;
      if (!y) continue;
    }
    if (d < en) en = d;
    B.push({ e, o: top ? eY / top : 0, d, y });
  }
  return en > 30000
    ? []
    : B.filter(x => x.d <= en + pay)
        .sort((a, b) => a.d - b.d)
        .slice(0, 40);
}
/* İki yer arası en kısa SÜRELİ yol (A*; sezgisel: kuş uçuşu / en yüksek hız). bas, son: yaKenarYakin adayları; ceza: pahalı sayılacak
   kenarlar (seçenek yol aranırken). Dönüş: kat edilen parçalar [{e, a, b}] (kenarın a oranından b oranına) ya da null */
function yaAStar(A, bas, son, ceza) {
  const { N, ke, dn, der, adj, hz } = A,
    g = new Float64Array(N).fill(Infinity),
    geld = new Int32Array(N),
    kap = new Uint8Array(N),
    yon = e => (ke[e * 5 + 3] >> 4) - 1,
    sure = e => (ke[e * 5 + 2] / (hz[ke[e * 5 + 3] & 15] || 11)) * (ceza && ceza.has(e) ? 1.6 : 1),
    yaya = d => d / 8, // yola kadar olan uzaklık arazi hızıyla sayılır
    enHiz = Math.max(...hz),
    ilk = new Map(),
    hedef = new Map();
  let en = Infinity,
    enN = -1,
    dogru = null;
  /* aynı yol üzerinde: doğrudan */
  bas.forEach(s =>
    son.forEach(t => {
      if (s.e !== t.e || (s.y || t.y || yon(s.e)) === (t.o >= s.o ? -1 : 1)) return;
      const c = Math.abs(t.o - s.o) * sure(s.e) + yaya(s.d + t.d);
      if (c < en) {
        en = c;
        dogru = [{ e: s.e, a: s.o, b: t.o }];
      }
    })
  );
  const hedefKoy = (n, c, p) => {
    const h = hedef.get(n);
    if (!h || c < h.c) hedef.set(n, { c, p });
  };
  son.forEach(t => {
    const w = sure(t.e),
      y = t.y || yon(t.e);
    if (y >= 0) hedefKoy(ke[t.e * 5], t.o * w + yaya(t.d), { e: t.e, a: 0, b: t.o });
    if (y <= 0) hedefKoy(ke[t.e * 5 + 1], (1 - t.o) * w + yaya(t.d), { e: t.e, a: 1, b: t.o });
  });
  const hN = [...hedef.keys()][0],
    hLa = dn[hN * 2],
    hLo = dn[hN * 2 + 1],
    hC = 1.11195 * Math.cos((hLa / 1e5) * (Math.PI / 180)),
    // hedef düğümleri birbirinden en çok bir yol boyu uzaktır: bu pay sezgiselden düşülür
    hP = Math.max(...[...hedef.keys()].map(n => Math.hypot((dn[n * 2] - hLa) * 1.11195, (dn[n * 2 + 1] - hLo) * hC))),
    H = n => (Math.max(0, Math.hypot((dn[n * 2] - hLa) * 1.11195, (dn[n * 2 + 1] - hLo) * hC) * 0.97 - hP) / enHiz) * 1;
  /* ikili yığın */
  const yn = [],
    yf = [];
  const it = (n, f) => {
    let i = yn.length;
    yn.push(n);
    yf.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (yf[p] <= f) break;
      yn[i] = yn[p];
      yf[i] = yf[p];
      i = p;
    }
    yn[i] = n;
    yf[i] = f;
  };
  const al = () => {
    const n = yn[0],
      sn = yn.pop(),
      sf = yf.pop(),
      u = yn.length;
    if (u) {
      let i = 0;
      for (;;) {
        let m = i * 2 + 1;
        if (m >= u) break;
        if (m + 1 < u && yf[m + 1] < yf[m]) m++;
        if (yf[m] >= sf) break;
        yn[i] = yn[m];
        yf[i] = yf[m];
        i = m;
      }
      yn[i] = sn;
      yf[i] = sf;
    }
    return n;
  };
  const basKoy = (n, c, p) => {
    if (c >= g[n]) return;
    g[n] = c;
    ilk.set(n, p);
    it(n, c + H(n));
  };
  bas.forEach(s => {
    const w = sure(s.e),
      y = s.y || yon(s.e);
    if (y >= 0) basKoy(ke[s.e * 5 + 1], (1 - s.o) * w + yaya(s.d), { e: s.e, a: s.o, b: 1 });
    if (y <= 0) basKoy(ke[s.e * 5], s.o * w + yaya(s.d), { e: s.e, a: s.o, b: 0 });
  });
  while (yn.length) {
    const u = al();
    if (kap[u]) continue;
    kap[u] = 1;
    if (g[u] + H(u) >= en) break;
    const h = hedef.get(u);
    if (h && g[u] + h.c < en) {
      en = g[u] + h.c;
      enN = u;
      dogru = null;
    }
    for (let k = der[u]; k < der[u + 1]; k++) {
      const se = adj[k],
        e = Math.abs(se) - 1,
        v = se > 0 ? ke[e * 5 + 1] : ke[e * 5];
      if (kap[v]) continue;
      const s = g[u] + sure(e);
      if (s < g[v]) {
        g[v] = s;
        geld[v] = se;
        it(v, s + H(v));
      }
    }
  }
  if (dogru) return dogru;
  if (enN < 0) return null;
  const K = [hedef.get(enN).p];
  let n = enN;
  while (geld[n]) {
    const se = geld[n],
      e = Math.abs(se) - 1;
    K.push(se > 0 ? { e, a: 0, b: 1 } : { e, a: 1, b: 0 });
    n = se > 0 ? ke[e * 5] : ke[e * 5 + 1];
  }
  K.push(ilk.get(n));
  return K.reverse().filter(p => p.a !== p.b);
}
// Parça dizilerini çizgiye ve OSRM benzeri adımlara çevirir. ham: çizgi yoldan yola (noktaların kendisi uçlara eklenmez)
function yaYolNesne(A, parcalar, P, ham) {
  const { ke, dn, gofs, go, adlar, hz } = A,
    geo = [],
    adimlar = [];
  let topD = 0,
    topS = 0;
  // kenarın [a, b] parçasının noktaları, gidiş yönünde
  const cizgi = ({ e, a, b }) => {
    const u = ke[e * 5] * 2,
      v = ke[e * 5 + 1] * 2,
      p = [[dn[u] / 1e5, dn[u + 1] / 1e5]];
    for (let i = gofs[e]; i < gofs[e + 1]; i += 2) p.push([go[i] / 1e5, go[i + 1] / 1e5]);
    p.push([dn[v] / 1e5, dn[v + 1] / 1e5]);
    const x = Math.min(a, b),
      y = Math.max(a, b);
    let r = p;
    if (x > 0 || y < 1) {
      const L = [0];
      for (let i = 1; i < p.length; i++) L.push(L[i - 1] + hav(p[i - 1], p[i]));
      const t = L[L.length - 1],
        yer = m => {
          let i = 1;
          while (i < p.length - 1 && L[i] < m) i++;
          const o = L[i] > L[i - 1] ? (m - L[i - 1]) / (L[i] - L[i - 1]) : 0;
          return [0, 1].map(k => +(p[i - 1][k] + (p[i][k] - p[i - 1][k]) * o).toFixed(5));
        };
      r = [yer(x * t), ...p.filter((_, i) => L[i] > x * t && L[i] < y * t), yer(y * t)];
    }
    return a > b ? r.reverse() : r;
  };
  parcalar.forEach((pr, pi) => {
    const ilk = P[pi],
      son = P[pi + 1],
      L0 = geo.length,
      bolum = [];
    let cur = null;
    if (!ham) geo.push(ilk);
    pr.forEach(x => {
      const b = x.e * 5,
        d = ke[b + 2] * Math.abs(x.b - x.a),
        s = d / (hz[ke[b + 3] & 15] || 11),
        // adsız parça bir önceki yolun devamı sayılır (adımlar gereksiz bölünmez)
        ad = adlar[ke[b + 4]] || (cur ? cur.ad : ''),
        i0 = geo.length;
      geo.push(...cizgi(x));
      if (!cur || cur.ad !== ad) bolum.push((cur = { ad, d: 0, s: 0, i0, i1: 0 }));
      cur.d += d;
      cur.s += s;
      cur.i1 = geo.length - 1;
      topD += d;
      topS += s;
    });
    if (!ham) geo.push(son);
    /* OSRM adımları */
    const st = [
      {
        distance: bolum[0] ? bolum[0].d : hav(ilk, son),
        duration: bolum[0] ? bolum[0].s : 0,
        name: bolum[0] ? bolum[0].ad : '',
        maneuver: { type: 'depart', location: [ilk[1], ilk[0]] }
      }
    ];
    bolum.forEach((x, i) => {
      if (!i) return;
      /* dönüş yönü: önceki bölümün son yönü ile bu bölümün ilk yönü */
      const i1 = bolum[i - 1].i1,
        m = geo[i1],
        fark = ((yonDer(m, geo[Math.min(geo.length - 1, x.i0 + 1)]) - yonDer(geo[Math.max(L0, i1 - 1)], m) + 540) % 360) - 180,
        md =
          Math.abs(fark) < 20
            ? 'straight'
            : (Math.abs(fark) > 120 ? 'sharp ' : Math.abs(fark) > 45 ? '' : 'slight ') + (fark < 0 ? 'left' : 'right'),
        ref = /^[A-ZÇĞİÖŞÜ]{1,3}[- ]?\d/.test(x.ad) ? x.ad : '';
      st.push({
        distance: x.d,
        duration: x.s,
        name: ref ? '' : x.ad,
        ref,
        maneuver: { type: md === 'straight' ? 'new name' : 'turn', modifier: md, location: [m[1], m[0]] }
      });
    });
    // bag: noktanın yola uzaklığı (m); yönlendirme o yere gelince varıldı sayar (510)
    const bag = !ham && geo.length > L0 + 2 ? Math.round(hav(geo[geo.length - 2], son)) : 0;
    st.push({ distance: 0, duration: 0, name: '', bag, maneuver: { type: 'arrive', location: [son[1], son[0]] } });
    adimlar.push({ steps: st });
  });
  /* art arda aynı noktaları ayıkla */
  const G = [];
  geo.forEach(p => {
    const s = G[G.length - 1];
    if (!s || s[0] !== p[0] || s[1] !== p[1]) G.push(p);
  });
  return { distance: topD, duration: topS, geometry: { coordinates: G.map(p => [p[1], p[0]]) }, legs: adimlar };
}
/* Noktalar arası yol. sec.ham: yaYolNesne; sec.secenek: iki nokta arasında en çok iki seçenek yol daha (ilkinden en az dörtte biri başka
   yoldan giden, en çok %40 uzun süren); sec.yon: noktaların gidiş yönleri (derece ya da null; o yönde yol yoksa yönsüz bakılır).
   Yakınındaki yol ağa bağlı değilse (kapalı tesis, ada) biraz daha uzaktaki yollar denenir */
function yaYolHesap(A, P, sec) {
  const aday = (i, pay) => {
    const h = sec && sec.yon ? sec.yon[i] : null,
      B = h == null ? [] : yaKenarYakin(A, P[i], pay, h).filter(x => x.d < 300);
    return B.length ? B : yaKenarYakin(A, P[i], pay);
  };
  const parcalar = [];
  let uc = null;
  for (let i = 0; i + 1 < P.length; i++) {
    let r = null;
    for (const pay of [80, 800, 4000]) {
      uc = [aday(i, pay), aday(i + 1, pay)];
      if (!uc[0].length || !uc[1].length) return { routes: [] };
      if ((r = yaAStar(A, uc[0], uc[1]))) break;
    }
    if (!r) return { routes: [] };
    parcalar.push(r);
  }
  const Y = [yaYolNesne(A, parcalar, P, sec && sec.ham)];
  if (sec && sec.secenek && P.length === 2) {
    const ceza = new Set(parcalar[0].map(p => p.e)),
      uz = p => A.ke[p.e * 5 + 2] * Math.abs(p.b - p.a);
    for (let k = 0; k < 2; k++) {
      const r = yaAStar(A, uc[0], uc[1], ceza);
      if (!r) break;
      const y = yaYolNesne(A, [r], P),
        ayni = r.reduce((t, p) => t + (ceza.has(p.e) ? uz(p) : 0), 0);
      if (ayni < y.distance * 0.75 && y.duration < Y[0].duration * 1.4) Y.push(y);
      r.forEach(p => ceza.add(p.e));
    }
  }
  return { routes: Y };
}

/* ---------------- işçi ---------------- */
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
      const r = await fetch(TR_TABAN + 'yol/ag.bin.gz');
      if (!r.ok) throw new Error('durum ' + r.status);
      const b = await r.arrayBuffer();
      try {
        const u = URL.createObjectURL(
          new Blob(
            [
              'const hav=' +
                hav +
                ';' +
                [yonDer, yaGzAc, yaAgKur, yaKenarYakin, yaAStar, yaYolNesne, yaYolHesap].map(String).join(';') +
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
        YI.A = yaAgKur(await yaGz('yol/ag.bin.gz'));
      }
    })().catch(e => {
      yaIsciBirak(e);
      throw e;
    });
  return YI.hazir;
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
