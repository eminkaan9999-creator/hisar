// Yolda yönlendirme sınamasının (yonlendirme.mjs) uydurma yol ağı ve dönüşlü yol servisi.
//
// Ağ: yoldan 60 m içerideki kışla → Kocapınar Caddesi (batıya) → Dereköy Yolu (kuzeye) → göbek → D400 (batıya) → bağlantı yolu → O-5 otoyolu
// (iki ayrı yaka) → çıkış → Ilıca Yolu → varış. Yanlış sapılacak yollar da vardır. Yanıtlar OSRM biçimindedir: dönüşlerin türü, yönü, yeri ve açıları
// düğümlerden çıkarılır (gerçek servisin kuralları sadeleştirilmiş). Yer adları uydurmadır.
import { mesafe } from '../dunya.mjs';

const D = [], // düğümler [enlem, boylam]
  K = []; // K[i]: çıkan kenarlar [{ b, m, s, yol }]
const dugum = (e, b) => (D.push([+e.toFixed(6), +b.toFixed(6)]), K.push([]), D.length - 1);
const aci = (p, q) => ((Math.atan2((q[1] - p[1]) * Math.cos((p[0] * Math.PI) / 180), q[0] - p[0]) * 180) / Math.PI + 360) % 360;
const fark = (a, b) => ((b - a + 540) % 360) - 180; // a yönünden b yönüne işaretli dönüş (sağ +)
/** Yol: L'deki yerlerden (düğüm no ya da [enlem, boylam]) geçer, arası ≤ 300 m düğümlenir. yol: { ad, no, tur: otoyol|yol|bag|gobek, hiz: km/sa, tek,
 * yer: tabeladaki yer, cikis: çıkış no } */
function yolKur(L, yol) {
  let a = typeof L[0] === 'number' ? L[0] : dugum(...L[0]);
  const dz = [a];
  for (const x of L.slice(1)) {
    const p = D[a],
      q = typeof x === 'number' ? D[x] : x,
      n = Math.max(1, Math.ceil(mesafe(p, q) / 300));
    for (let i = 1; i <= n; i++) {
      const b = i === n && typeof x === 'number' ? x : dugum(p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n),
        m = mesafe(D[a], D[b]),
        s = m / (yol.hiz / 3.6);
      K[a].push({ b, m, s, yol });
      if (!yol.tek) K[b].push({ b: a, m, s, yol });
      a = b;
      dz.push(b);
    }
  }
  return dz;
}
/** Yolun boylama göre en yakın düğümü */
const yakin = (dz, boylam) => dz.reduce((m, i) => (Math.abs(D[i][1] - boylam) < Math.abs(D[m][1] - boylam) ? i : m), dz[0]);

export const KISLA = [39.7, 34.5],
  CADDE = 39.70054, // kışladan 60 m kuzeyde
  GOBEK = [39.71, 34.49],
  ANAYOL = 39.71,
  OTOYOL = 39.72;
const cadde = yolKur(
    [
      [CADDE, 34.51],
      [CADDE, 34.5],
      [CADDE, 34.49],
      [CADDE, 34.48]
    ],
    { ad: 'Kocapınar Caddesi', tur: 'yol', hiz: 50 }
  ),
  // göbek: dönüş yönü saatin tersine (sağdan akan trafik), yarıçap 28 m
  halka = [180, 135, 90, 45, 0, 315, 270, 225].map(y =>
    dugum(
      GOBEK[0] + (28 * Math.cos((y * Math.PI) / 180)) / 111320,
      GOBEK[1] + (28 * Math.sin((y * Math.PI) / 180)) / (111320 * Math.cos((GOBEK[0] * Math.PI) / 180))
    )
  );
yolKur([...halka, halka[0]], { ad: '', tur: 'gobek', hiz: 30, tek: 1 });
yolKur([yakin(cadde, 34.49), [39.705, 34.49], halka[0]], { ad: 'Dereköy Yolu', tur: 'yol', hiz: 50 });
yolKur([halka[2], [ANAYOL, 34.55]], { ad: 'Sanayi Caddesi', tur: 'yol', hiz: 50 });
yolKur([halka[4], [39.73, 34.49]], { ad: 'Kuyubaşı Yolu', tur: 'yol', hiz: 50 });
// Ilıca Yolu, güneye; D400 onunla biter
const ilica = yolKur(
    [
      [39.735, 33.99],
      [OTOYOL + 0.003, 33.99],
      [OTOYOL - 0.003, 33.99],
      [ANAYOL, 33.99],
      [39.7, 33.99],
      [39.69, 33.99]
    ],
    {
      ad: 'Ilıca Yolu',
      tur: 'yol',
      hiz: 60
    }
  ),
  ilicaYer = e => ilica.reduce((m, i) => (Math.abs(D[i][0] - e) < Math.abs(D[m][0] - e) ? i : m), ilica[0]),
  anayol = yolKur([halka[6], [ANAYOL, 34.42], [ANAYOL, 34.3], ilicaYer(ANAYOL)], { ad: '', no: 'D 400', tur: 'yol', hiz: 80 }),
  // otoyol: batıya giden yaka kuzeyde, doğuya giden güneyde (35 m)
  bati = yolKur(
    [
      [OTOYOL + 0.00016, 34.45],
      [OTOYOL + 0.00016, 34.41],
      [OTOYOL + 0.00016, 34.0],
      [OTOYOL + 0.00016, 33.9]
    ],
    {
      ad: 'Karataş Otoyolu',
      no: 'O-5',
      tur: 'otoyol',
      hiz: 110,
      tek: 1
    }
  ),
  dogu = yolKur(
    [
      [OTOYOL - 0.00016, 33.9],
      [OTOYOL - 0.00016, 34.0],
      [OTOYOL - 0.00016, 34.41],
      [OTOYOL - 0.00016, 34.45]
    ],
    {
      ad: 'Karataş Otoyolu',
      no: 'O-5',
      tur: 'otoyol',
      hiz: 110,
      tek: 1
    }
  );
// D400'den otoyolun batı yakasına bağlantı: D400'ün sağından ayrılır, kuzeybatıya gider, otoyola sağdan katılır
yolKur([yakin(anayol, 34.42), [ANAYOL + 0.0006, 34.417], [OTOYOL - 0.0015, 34.4125], [OTOYOL - 0.00005, 34.407], yakin(bati, 34.4)], {
  ad: '',
  tur: 'bag',
  hiz: 50,
  tek: 1,
  yer: 'Tepeören, Karataş'
});
// otoyoldan Ilıca Yolu'na çıkış (batıya giden)
export const CIKIS_BOYLAM = 34.0;
const ilicaKuzey = ilicaYer(OTOYOL + 0.003),
  ilicaGuney = ilicaYer(OTOYOL - 0.003);
yolKur([yakin(bati, 34.0), [OTOYOL + 0.0008, 33.9965], [OTOYOL + 0.003, 33.9925], ilicaKuzey], {
  ad: '',
  tur: 'bag',
  hiz: 50,
  tek: 1,
  cikis: '12',
  yer: 'Tepeören'
});
// dönüş: Ilıca Yolu'ndan otoyolun doğu yakasına, oradan D400'e
yolKur([ilicaGuney, [OTOYOL - 0.003, 33.9925], [OTOYOL - 0.0008, 33.9965], yakin(dogu, 34.0)], {
  ad: '',
  tur: 'bag',
  hiz: 50,
  tek: 1,
  yer: 'Kocapınar'
});
yolKur([yakin(dogu, 34.4), [OTOYOL - 0.0015, 34.4055], [ANAYOL + 0.001, 34.4125], yakin(anayol, 34.415)], {
  ad: '',
  tur: 'bag',
  hiz: 50,
  tek: 1,
  cikis: '9',
  yer: 'Kocapınar'
});
// Ilıca Yolu'ndan varışa sapan sokak
export const VARIS = [39.7003, 33.98];
const sokak = yolKur([ilicaYer(39.7), [39.7, 33.98], [39.7, 33.94]], { ad: 'Tepeören Sokağı', tur: 'yol', hiz: 40 });
// çıkışı kaçırana sonraki çıkış: Karataş Yolu'ndan aynı sokağa
const karatas = yolKur([[OTOYOL + 0.004, 33.94], [39.71, 33.94], sokak[sokak.length - 1]], { ad: 'Karataş Yolu', tur: 'yol', hiz: 60 });
yolKur([yakin(bati, 33.955), [OTOYOL + 0.0008, 33.952], [OTOYOL + 0.004, 33.945], karatas[0]], {
  ad: '',
  tur: 'bag',
  hiz: 50,
  tek: 1,
  cikis: '13',
  yer: 'Karataş'
});

/** Planın noktaları: çıkış ve varış */
export const NOKTALAR = [
  ['YÇN', 'YBN', 'Kocapınar', '', ...KISLA, 0],
  ['YBN', 'YÇN', 'Tepeören', '', ...VARIS, 0]
];

// Yere en yakın kenar: { a, e (kenar), o: a'dan orana göre yer, ll }. hd: gidiş yönü (± 60° içinde kenar aranır)
function oturt(ll, hd) {
  const c = Math.cos((ll[0] * Math.PI) / 180);
  let en = null;
  for (let a = 0; a < D.length; a++)
    for (const e of K[a]) {
      const p = D[a],
        q = D[e.b];
      if (hd != null && Math.abs(fark(hd, aci(p, q))) > 60) continue;
      const dx = (q[1] - p[1]) * c,
        dy = q[0] - p[0],
        o = Math.max(0, Math.min(1, ((ll[1] - p[1]) * c * dx + (ll[0] - p[0]) * dy) / (dx * dx + dy * dy))),
        y = [p[0] + dy * o, p[1] + (q[1] - p[1]) * o],
        m = mesafe(ll, y);
      if (!en || m < en.m - 0.01) en = { a, e, o, ll: y, m };
    }
  return en;
}
// p'den q'ya en kısa süreli yolun kenarları: [{ a, e, p, q }] (uçlar yerin kendisi); hd: başlangıç yönü
function yolBul(p, q, hd) {
  const A = [oturt(p, hd)].filter(Boolean),
    B = oturt(q);
  if (!A.length) return null;
  // yön verilmediyse iki yönlü yolda her iki yöne de çıkılabilir
  const ters = x => K[x.e.b].find(e => e.b === x.a);
  const bas = A.flatMap(x => {
      const t = hd == null && ters(x);
      return t ? [x, { ...x, a: x.e.b, e: t, o: 1 - x.o }] : [x];
    }),
    son = [B].flatMap(x => {
      const t = ters(x);
      return t ? [x, { ...x, a: x.e.b, e: t, o: 1 - x.o }] : [x];
    });
  let en = null;
  for (const x of bas)
    for (const y of son)
      if (x.a === y.a && x.e === y.e && y.o >= x.o && (!en || (y.o - x.o) * x.e.s < en.s))
        en = { s: (y.o - x.o) * x.e.s, L: [{ p: x.ll, q: y.ll, e: x.e, a: x.a }] };
  const T = new Array(D.length).fill(Infinity),
    once = new Array(D.length).fill(null),
    acik = new Set();
  for (const x of bas) {
    const s = (1 - x.o) * x.e.s;
    if (s < T[x.e.b]) {
      T[x.e.b] = s;
      once[x.e.b] = { bas: x };
      acik.add(x.e.b);
    }
  }
  while (acik.size) {
    let i = -1;
    for (const x of acik) if (i < 0 || T[x] < T[i]) i = x;
    acik.delete(i);
    for (const e of K[i])
      if (T[i] + e.s < T[e.b] - 1e-9 && !((once[i].bas || once[i]).a === e.b && K[i].length > 1)) {
        T[e.b] = T[i] + e.s;
        once[e.b] = { a: i, e };
        acik.add(e.b);
      }
  }
  for (const y of son) {
    const s = T[y.a] + y.o * y.e.s;
    if (!(s < (en ? en.s : Infinity))) continue;
    const L = [{ p: D[y.a], q: y.ll, e: y.e, a: y.a }];
    let i = y.a;
    for (;;) {
      const o = once[i];
      if (o.bas) {
        L.unshift({ p: o.bas.ll, q: D[i], e: o.bas.e, a: o.bas.a });
        break;
      }
      L.unshift({ p: D[o.a], q: D[i], e: o.e, a: o.a });
      i = o.a;
    }
    en = { s, L };
  }
  return en && { ...en, L: en.L.filter((x, i, H) => H.length === 1 || mesafe(x.p, x.q) > 0.3) };
}
const YON = f => {
  const m = Math.abs(f),
    y = f > 0 ? 'right' : 'left';
  return m > 170 ? 'uturn' : m > 135 ? 'sharp ' + y : m > 50 ? y : m > 12 ? 'slight ' + y : 'straight';
};
// Yolun adımları (OSRM steps)
function adimlar(L, varis) {
  const O = [],
    yaz = (tur, x, once, yon, ek) => {
      const y = x.e.yol;
      O.push({
        distance: 0,
        duration: 0,
        name: y.tur === 'gobek' ? '' : y.ad || '',
        ref: y.no || undefined,
        destinations: y.yer,
        exits: tur === 'off ramp' ? y.cikis : undefined,
        mode: 'driving',
        maneuver: {
          type: tur,
          modifier: yon,
          location: [+x.p[1].toFixed(6), +x.p[0].toFixed(6)],
          bearing_before: once == null ? 0 : Math.round(once) % 360,
          bearing_after: Math.round(aci(x.p, x.q)) % 360,
          ...ek
        }
      });
    };
  yaz('depart', L[0], null, undefined);
  let gobek = null;
  L.forEach((x, i) => {
    const so = O[O.length - 1];
    if (i) {
      const o = L[i - 1],
        y0 = o.e.yol,
        y1 = x.e.yol,
        g = aci(o.p, o.q),
        f = fark(g, aci(x.p, x.q)),
        // kavşaktaki öbür çıkışlar (geldiği yol hariç)
        S = K[x.a].filter(e => e !== x.e && Math.abs(fark(g, aci(D[x.a], D[e.b]))) < 175),
        duz = S.some(e => Math.abs(fark(g, aci(D[x.a], D[e.b]))) < 40);
      if (y1.tur === 'gobek' && y0.tur !== 'gobek') {
        gobek = { i: O.length, n: 0 };
        yaz('roundabout', x, g, YON(f));
      } else if (y0.tur === 'gobek') {
        gobek = gobek || { i: 0, n: 0 }; // göbeğin içinden başlayan yol
        if (K[x.a].some(e => e.yol.tur !== 'gobek')) gobek.n++;
        if (y1.tur !== 'gobek') {
          O[gobek.i].maneuver.exit = gobek.n;
          yaz('exit roundabout', x, g, YON(f), { exit: gobek.n });
          gobek = null;
        }
      } else if (y1.tur === 'bag' && y0.tur === 'otoyol') yaz('off ramp', x, g, f < 0 ? 'slight left' : 'slight right');
      else if (y1.tur === 'bag' && y0.tur === 'yol') yaz('on ramp', x, g, YON(f));
      else if (y0.tur === 'bag' && y1.tur !== 'bag' && Math.abs(f) < 45) yaz('merge', x, g, f < 0 ? 'slight left' : 'slight right');
      else if (y0 !== y1 && Math.abs(f) > 45 && !duz && S.length) yaz('end of road', x, g, YON(f));
      else if (Math.abs(f) > 45 && S.length) yaz('turn', x, g, YON(f));
      else if (y0 !== y1 && (y0.ad !== y1.ad || y0.no !== y1.no)) yaz(Math.abs(f) > 45 ? 'turn' : 'new name', x, g, YON(f));
    }
    const st = O[O.length - 1] || so;
    st.distance += mesafe(x.p, x.q);
    st.duration += x.e.s * (mesafe(x.p, x.q) / x.e.m);
  });
  const s = L[L.length - 1],
    g = aci(s.p, s.q),
    f = mesafe(s.q, varis) > 5 ? fark(g, aci(s.q, varis)) : 0;
  O.push({
    distance: 0,
    duration: 0,
    name: s.e.yol.ad || '',
    mode: 'driving',
    maneuver: {
      type: 'arrive',
      modifier: Math.abs(f) > 20 ? (f > 0 ? 'right' : 'left') : undefined,
      location: [+s.q[1].toFixed(6), +s.q[0].toFixed(6)],
      bearing_before: Math.round(g) % 360,
      bearing_after: 0
    }
  });
  return O;
}
/** İki yer arasındaki yol: { g: [[enlem, boylam], …], d: m, s: sn, A: adımlar }; yoksa null */
export function yolu(p, q, hd = null) {
  const y = yolBul(p, q, hd);
  if (!y) return null;
  const g = [y.L[0].p, ...y.L.map(x => x.q)],
    A = adimlar(y.L, q);
  return { g, d: A.reduce((t, s) => t + s.distance, 0), s: A.reduce((t, s) => t + s.duration, 0), A };
}
// Google "polyline" (5 ondalık)
function kodla(g) {
  let s = '',
    a = 0,
    o = 0;
  const yaz = v => {
    v = v < 0 ? ~(v << 1) : v << 1;
    while (v >= 32) {
      s += String.fromCharCode((32 | (v & 31)) + 63);
      v >>= 5;
    }
    s += String.fromCharCode(v + 63);
  };
  for (const p of g) {
    const e = Math.round(p[0] * 1e5),
      b = Math.round(p[1] * 1e5);
    yaz(e - a);
    yaz(b - o);
    a = e;
    o = b;
  }
  return s;
}
/** Dönüşlü sahte yol servisi (dunya.sunucu.dis.ayar.osrm); istekler: { yol: [[enlem, boylam], …], q: sorgu } buraya yazılır */
export function yolServisi(istekler = []) {
  return url => {
    const N = decodeURIComponent(/\/route\/v1\/[a-z]+\/([^/?]+)/.exec(url.pathname)[1])
        .split(';')
        .map(x => x.split(',').map(Number))
        .map(([b, e]) => [e, b]),
      q = Object.fromEntries(url.searchParams),
      H = (q.bearings || '').split(';').map(x => (x ? +x.split(',')[0] : null));
    istekler.push({ yol: N, q });
    const Y = [];
    for (let i = 1; i < N.length; i++) Y.push(yolu(N[i - 1], N[i], H[i - 1]));
    if (Y.some(y => !y)) return { durum: 400, tur: 'application/json', govde: '{"code":"NoSegment"}' };
    const g = Y.flatMap((y, i) => (i ? y.g.slice(1) : y.g)),
      top = f => Y.reduce((t, y) => t + y[f], 0);
    return {
      durum: 200,
      tur: 'application/json',
      govde: JSON.stringify({
        code: 'Ok',
        routes: [
          {
            distance: top('d'),
            duration: top('s'),
            ...(q.overview === 'false'
              ? {}
              : {
                  geometry:
                    q.geometries === 'polyline'
                      ? kodla(g)
                      : { type: 'LineString', coordinates: g.map(p => [+p[1].toFixed(6), +p[0].toFixed(6)]) }
                }),
            legs: Y.map(y => ({ distance: y.d, duration: y.s, summary: '', steps: q.steps === 'true' ? y.A : [] }))
          }
        ],
        waypoints: N.map(p => ({ location: [p[1], p[0]], name: '' }))
      })
    };
  };
}
