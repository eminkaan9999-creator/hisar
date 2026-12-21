/* ===== v237: Kendi verimizle arama ve yol tarifi (güvenli modda; normal modda internet yokken yedek) =====
   Arama: harita-tr/ara/dizin.json.gz (OpenStreetMap'ten Türkiye'nin şehir, ilçe, köy, mahalle, mezra, mevkii adları ve önemli yerleri:
   akaryakıt, hastane, karakol, okul, cami, askerî alan, tepe, geçit…). Dosya herkes için aynıdır, bir kez iner ve telefonda saklanır;
   aranan kelime hiçbir yere gönderilmez.
   Yol tarifi: harita-tr/yol/ag.bin.gz (araç yolları: otoyoldan köy yoluna kadar; kavşak düğümlü ağ). Yol telefonun içinde A* ile
   hesaplanır (tek yön kurallarıyla), internet gerekmez, başlangıç ve varış hiçbir yere gönderilmez. Sonuç OSRM biçiminde üretilir;
   yol tarifi ekranı (510) ve sesli yönlendirme aynen çalışır. */
const YA = { dizin: null, dizinP: null, ag: null, agP: null };
// .gz dosyayı telefonda açar (sitede sıkıştırılmış durur: yer kotası; iOS 16.4+ DecompressionStream)
async function yaGz(u) {
  const r = await fetch(TR_TABAN + u);
  if (!r.ok) throw new Error('durum ' + r.status);
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const YA_TUR = { y1: 'Şehir', y2: 'İlçe / kasaba', y3: 'Köy', y4: 'Mahalle', y5: 'Mahalle', y6: 'Mezra', y7: 'Mevkii' };
// Arama dizinini bir kez yükler (sayfa ömrü boyunca bellekte; dosya servis çalışanı önbelleğinde)
function yaDizin() {
  if (YA.dizin) return Promise.resolve(YA.dizin);
  if (!YA.dizinP)
    YA.dizinP = yaGz('ara/dizin.json.gz')
      .then(b => JSON.parse(new TextDecoder().decode(b)))
      .then(j => {
        const K = j.k || [];
        /* yakınındaki yer adı yalnız Latin harfliyse yazılır (sınır ötesi yerleşimlerin yerel yazımı atlanır) */
        const lat = t => (/^[\p{Script=Latin}\s'.\-()0-9]+$/u.test(t) ? t : '');
        YA.dizin = K.map(r => ({
          ad: r[0],
          tur: r[1],
          la: r[2] / 1e5,
          lo: r[3] / 1e5,
          yk: lat(r[4] || ''),
          k: araKucuk(r[0]),
          t: araKucuk(r[1])
        }));
        return YA.dizin;
      })
      .catch(e => {
        YA.dizinP = null;
        throw e;
      });
  return YA.dizinP;
}
// Arar: tam eşleşme > baştan eşleşme > kelime başı > içinde; eşitlikte büyük yerleşim ve harita ortasına yakın olan önce
async function yaAra(q) {
  const D = await yaDizin(),
    k = araKucuk(q).trim();
  if (k.length < 2) return [];
  const c = haritaMerkez() || [39, 35],
    cos = Math.cos((c[0] * Math.PI) / 180),
    S = [];
  const turP = t => (t[0] === 'y' ? +t[1] : 6);
  /* tür adıyla arama ("akaryakıt", "hastane", "karakol"…): o türden harita ortasına en yakınlar */
  if (D.some(r => r.tur[0] !== 'y' && r.t === k)) {
    const T = D.filter(r => r.t === k)
      .map(r => ({ r, d: (r.la - c[0]) ** 2 + ((r.lo - c[1]) * cos) ** 2 }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 12);
    return T.map(({ r }) => ({
      ll: [r.la, r.lo],
      ad: yerAdKisa(r.ad),
      alt: yerAdKisa(
        r.tur[0].toLocaleUpperCase('tr') + r.tur.slice(1) + ' · ' + kmYaz(hav(c, [r.la, r.lo])) + (r.yk ? ' · ' + r.yk + ' yakını' : '')
      ),
      tur: 'yer'
    }));
  }
  for (const r of D) {
    const i = r.k.indexOf(k);
    if (i < 0) continue;
    const p = r.k === k ? 0 : i === 0 ? 1 : r.k[i - 1] === ' ' ? 2 : 3,
      d = (r.la - c[0]) ** 2 + ((r.lo - c[1]) * cos) ** 2;
    S.push({ r, s: p * 1e6 + turP(r.tur) * 1e4 + Math.min(9999, Math.sqrt(d) * 100) });
  }
  S.sort((a, b) => a.s - b.s);
  return S.slice(0, 12).map(({ r }) => {
    const tur = YA_TUR[r.tur] || r.tur[0].toLocaleUpperCase('tr') + r.tur.slice(1);
    return { ll: [r.la, r.lo], ad: yerAdKisa(r.ad), alt: yerAdKisa(tur + (r.yk ? ' · ' + r.yk + ' yakını' : '')), tur: 'yer' };
  });
}
// Dizinde bir noktaya en yakın yerleşim (şehir, ilçe, köy, mahalle, mezra) km içinde; yoksa ''
async function yaYakinYer(ll, km) {
  const D = await yaDizin(),
    en = km * 1000,
    cos = Math.cos((ll[0] * Math.PI) / 180);
  let ad = '',
    enD = en * en;
  for (const r of D) {
    if (r.tur[0] !== 'y' || r.tur === 'y7' || LATIN_DISI.test(r.ad)) continue;
    const dy = (r.la - ll[0]) * 111320;
    if (dy > en || dy < -en) continue;
    const dx = (r.lo - ll[1]) * 111320 * cos,
      d = dx * dx + dy * dy;
    if (d < enD) {
      enD = d;
      ad = r.ad;
    }
  }
  return yerAdKisa(ad);
}
// Dizinde bir noktaya en yakın, verilen türdeki yer ('hastane', 'akaryakıt', 'eczane'…): {ad, ll, uz (metre)}; yoksa null
async function yaYakinTur(ll, tur) {
  const D = await yaDizin(),
    cos = Math.cos((ll[0] * Math.PI) / 180);
  let en = null,
    enD = Infinity;
  for (const r of D) {
    if (r.tur !== tur || LATIN_DISI.test(r.ad)) continue; // sınırın öbür yanındaki (Arapça adlı) hastane, akaryakıt önerilmez
    const dy = (r.la - ll[0]) * 111320,
      dx = (r.lo - ll[1]) * 111320 * cos,
      d = dx * dx + dy * dy;
    if (d < enD) {
      enD = d;
      en = r;
    }
  }
  return en && { ad: yerAdKisa(en.ad), ll: [en.la, en.lo], uz: Math.sqrt(enD) };
}
/* ---------------- yol ağı ---------------- */
// Ağ dosyası: [başlık uzunluğu u32][başlık JSON][hizalama][düğüm i32×2][kenar i32×5][geo konumları i32][geo i32]
function yaAg() {
  if (YA.ag) return Promise.resolve(YA.ag);
  if (!YA.agP)
    YA.agP = yaGz('yol/ag.bin.gz')
      .then(b => {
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
        /* yakın düğüm araması için 0.05° ızgara */
        const iz = new Map();
        for (let i = 0; i < N; i++) {
          const k = Math.floor(dn[i * 2] / 5000) * 100000 + Math.floor(dn[i * 2 + 1] / 5000);
          let a = iz.get(k);
          if (!a) iz.set(k, (a = []));
          a.push(i);
        }
        const hiz = {};
        Object.keys(bas.hiz || {}).forEach(k => (hiz[k] = +bas.hiz[k]));
        YA.ag = { N, E, dn, ke, gofs, go, der, adj, iz, adlar: bas.adlar || [], hiz };
        return YA.ag;
      })
      .catch(e => {
        YA.agP = null;
        throw e;
      });
  return YA.agP;
}
// Bir noktaya en yakın yol düğümleri (yakından uzağa en çok 6 aday; 30 km'ye kadar genişler)
function yaYakin(A, ll) {
  const la = Math.round(ll[0] * 1e5),
    lo = Math.round(ll[1] * 1e5),
    gx = Math.floor(la / 5000),
    gy = Math.floor(lo / 5000);
  for (let r = 1; r <= 6; r++) {
    const S = [];
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const a = A.iz.get((gx + i) * 100000 + gy + j);
        if (a) a.forEach(n => S.push([n, hav(ll, [A.dn[n * 2] / 1e5, A.dn[n * 2 + 1] / 1e5])]));
      }
    if (S.length) {
      S.sort((a, b) => a[1] - b[1]);
      if (S[0][1] < r * 4500 || r === 6) return S.slice(0, 6);
    }
  }
  return [];
}
// İki nokta arası en kısa SÜRELİ yol (A*; sezgisel: kuş uçuşu / 110 km/sa). Dönüş: { kenarlar: [±e…], sure, d } ya da null
function yaAStar(A, bas, son) {
  const N = A.N,
    g = new Float64Array(N).fill(Infinity),
    geld = new Int32Array(N),
    kap = new Uint8Array(N);
  const hedef = new Map(son.map(([n, d]) => [n, d])),
    tl = son[0] ? [A.dn[son[0][0] * 2] / 1e5, A.dn[son[0][0] * 2 + 1] / 1e5] : null;
  const H = n => (tl ? hav([A.dn[n * 2] / 1e5, A.dn[n * 2 + 1] / 1e5], tl) / 30.5 : 0);
  /* ikili yığın */
  const yn = [],
    yf = [];
  const it = (n, f) => {
    let i = yn.length;
    yn.push(n);
    yf.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (yf[p] <= yf[i]) break;
      [yn[p], yn[i]] = [yn[i], yn[p]];
      [yf[p], yf[i]] = [yf[i], yf[p]];
      i = p;
    }
  };
  const al = () => {
    const n = yn[0],
      sn = yn.pop(),
      sf = yf.pop();
    if (yn.length) {
      yn[0] = sn;
      yf[0] = sf;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1,
          r = l + 1;
        let m = i;
        if (l < yn.length && yf[l] < yf[m]) m = l;
        if (r < yn.length && yf[r] < yf[m]) m = r;
        if (m === i) break;
        [yn[m], yn[i]] = [yn[i], yn[m]];
        [yf[m], yf[i]] = [yf[i], yf[m]];
        i = m;
      }
    }
    return n;
  };
  /* başlangıç adaylarına yürüme payı: yol ağına uzaklık / 8 m/sn (arazi aracı) */
  bas.forEach(([n, d]) => {
    const s = d / 8;
    if (s < g[n]) {
      g[n] = s;
      geld[n] = 0;
      it(n, s + H(n));
    }
  });
  let enN = -1,
    enS = Infinity,
    say = 0;
  while (yn.length) {
    const u = al();
    if (kap[u]) continue;
    kap[u] = 1;
    if (++say > 3e6) break;
    if (hedef.has(u)) {
      const s = g[u] + hedef.get(u) / 8;
      if (s < enS) {
        enS = s;
        enN = u;
      }
    }
    if (g[u] + H(u) * 0.98 >= enS) break;
    for (let k = A.der[u]; k < A.der[u + 1]; k++) {
      const se = A.adj[k],
        e = Math.abs(se) - 1,
        b = e * 5,
        v = se > 0 ? A.ke[b + 1] : A.ke[b];
      if (kap[v]) continue;
      const sinif = A.ke[b + 3] & 15,
        hz = (A.hiz[sinif] || 40) / 3.6,
        s = g[u] + A.ke[b + 2] / hz;
      if (s < g[v]) {
        g[v] = s;
        geld[v] = se;
        it(v, s + H(v));
      }
    }
  }
  if (enN < 0) return null;
  const K = [];
  let n = enN,
    guv = 0;
  while (geld[n] && guv++ < 1e6) {
    const se = geld[n];
    K.push(se);
    const b = (Math.abs(se) - 1) * 5;
    n = se > 0 ? A.ke[b] : A.ke[b + 1];
  }
  K.reverse();
  return { kenarlar: K, sure: enS };
}
// Kenar dizisini çizgiye ve OSRM benzeri adımlara çevirir
function yaYolNesne(A, parcalar, P) {
  const geo = [],
    adimlar = [];
  let topD = 0,
    topS = 0;
  const yon = (a, b) => yonDer(a, b);
  parcalar.forEach((pr, pi) => {
    const ilk = P[pi],
      son = P[pi + 1];
    const legSteps = [];
    let cur = null;
    const ekle = (ll, ad, d, s) => {
      /* adsız parça bir önceki yolun devamı sayılır (adımlar gereksiz bölünmez) */
      if (!ad && cur) ad = cur.ad;
      if (!cur || cur.ad !== ad) {
        if (cur) legSteps.push(cur);
        cur = { ad, d: 0, s: 0, ll0: ll, g: [] };
      }
      cur.d += d;
      cur.s += s;
    };
    const L0 = geo.length;
    geo.push(ilk);
    pr.kenarlar.forEach(se => {
      const e = Math.abs(se) - 1,
        b = e * 5,
        u = A.ke[b],
        v = A.ke[b + 1],
        a0 = A.gofs[e],
        a1 = A.gofs[e + 1];
      let pts = [[A.dn[u * 2] / 1e5, A.dn[u * 2 + 1] / 1e5]];
      for (let i = a0; i < a1; i += 2) pts.push([A.go[i] / 1e5, A.go[i + 1] / 1e5]);
      pts.push([A.dn[v * 2] / 1e5, A.dn[v * 2 + 1] / 1e5]);
      if (se < 0) pts = pts.reverse();
      const sinif = A.ke[b + 3] & 15,
        d = A.ke[b + 2],
        s = d / ((A.hiz[sinif] || 40) / 3.6);
      const yon0 = geo.length;
      pts.forEach(p => geo.push(p));
      ekle(pts[0], A.adlar[A.ke[b + 4]] || '', d, s);
      cur.g.push([yon0, geo.length - 1]);
      topD += d;
      topS += s;
    });
    geo.push(son);
    if (cur) legSteps.push(cur);
    /* OSRM adımları */
    const st = [];
    st.push({
      distance: legSteps.length ? 0 : hav(ilk, son),
      duration: 0,
      name: legSteps[0] ? legSteps[0].ad : '',
      maneuver: { type: 'depart', location: [ilk[1], ilk[0]] }
    });
    legSteps.forEach((x, i) => {
      if (i === 0) {
        st[0].distance = x.d;
        st[0].duration = x.s;
        return;
      }
      /* dönüş yönü: önceki adımın son yönü ile bu adımın ilk yönü */
      const onc = legSteps[i - 1],
        [, i1] = onc.g[onc.g.length - 1],
        [j0] = x.g[0];
      const a = geo[Math.max(L0, i1 - 1)],
        m = geo[i1],
        b2 = geo[Math.min(geo.length - 1, j0 + 1)];
      let fark = ((yon(m, b2) - yon(a, m) + 540) % 360) - 180;
      const md =
        Math.abs(fark) < 20
          ? 'straight'
          : fark < -120
            ? 'sharp left'
            : fark < -45
              ? 'left'
              : fark < 0
                ? 'slight left'
                : fark > 120
                  ? 'sharp right'
                  : fark > 45
                    ? 'right'
                    : 'slight right';
      const ad = x.ad,
        ref = /^[A-ZÇĞİÖŞÜ]{1,3}[- ]?\d/.test(ad) ? ad : '';
      st.push({
        distance: x.d,
        duration: x.s,
        name: ref ? '' : ad,
        ref,
        maneuver: { type: md === 'straight' ? 'new name' : 'turn', modifier: md, location: [m[1], m[0]] }
      });
    });
    st.push({ distance: 0, duration: 0, name: '', maneuver: { type: 'arrive', location: [son[1], son[0]] } });
    adimlar.push({ steps: st });
  });
  /* art arda aynı noktaları ayıkla */
  const g2 = [];
  geo.forEach(p => {
    const s = g2[g2.length - 1];
    if (!s || s[0] !== p[0] || s[1] !== p[1]) g2.push(p);
  });
  return { distance: topD, duration: topS / 1.12, geometry: { coordinates: g2.map(p => [p[1], p[0]]) }, legs: adimlar };
}
// Noktalar arası yol (OSRM yanıtı biçiminde: { routes: [...] }); bulunamazsa { routes: [] }
async function yaYol(P) {
  const A = await yaAg();
  await new Promise(r => setTimeout(r, 0));
  const parcalar = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const r = yaAStar(A, yaYakin(A, P[i]), yaYakin(A, P[i + 1]));
    if (!r) return { routes: [] };
    parcalar.push(r);
  }
  return { routes: [yaYolNesne(A, parcalar, P)] };
}
