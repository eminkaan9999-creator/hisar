// "Güzergah gidilen yola göre şekillenir" sınamasının (gidilen-yol.mjs) uydurma yol ağı ve sürüş yardımcıları.
//
// Ağ: birbirine paralel iki yol. Eski yol 39.70 enleminde doğudan batıya; otoyol ≈6 km kuzeyinde (39.755). İki uçta bağlantı yolu (doğudaki
// önce geriye, doğuya gider: planlanan çizgide hiç ilerlemeden otoyola çıkılır), arada iki kavşak vardır. Yol servisi (OSRM) yanıtı bu ağdan en KISA SÜRELİ yolla üretilir: eski yoldaki noktalar arasında eski yol,
// uçtan uca otoyol çıkar. Yer adları uydurmadır.
import { mesafe } from '../dunya.mjs';

const ESKI = 39.7,
  OTO = 39.755,
  ADIM = 0.005; // ≈430 m
/** Plan: eski yoldaki beş nokta (YKN-2 mola yeri), toplam ≈103 km */
export const ESKI_YOL = [
  ['YÇN', 'YBN', 'Kocapınar', '', ESKI, 34.5, 0],
  ['YKN-1', 'YKN-3', 'Dereköy', '', ESKI, 34.25, 0],
  ['YKN-2', 'YKN-2', 'Ilıca', '', ESKI, 33.95, 1],
  ['YKN-3', 'YKN-1', 'Karataş', '', ESKI, 33.6, 0],
  ['YBN', 'YÇN', 'Tepeören', '', ESKI, 33.3, 0]
];
export const ESKI_ENLEM = ESKI,
  OTO_ENLEM = OTO;

// ---- ağ ----
const D = [], // düğümler [enlem, boylam]
  K = []; // K[i]: [[komşu, süre (sn)], …]
const dugum = (e, b) => (D.push([+e.toFixed(5), +b.toFixed(5)]), K.push([]), D.length - 1);
const bagla = (a, b, hiz) => {
  const s = mesafe(D[a], D[b]) / hiz;
  K[a].push([b, s]);
  K[b].push([a, s]);
};
/** İki yer arasına hiz (m/sn) ile gidilen, sık düğümlü yol; düğüm sıralarını döndürür. a/b: var olan düğüm ya da [enlem, boylam] */
const yolKur = (a, b, hiz) => {
  const p = typeof a === 'number' ? D[a] : a,
    q = typeof b === 'number' ? D[b] : b,
    n = Math.max(1, Math.round(Math.max(Math.abs(p[1] - q[1]), Math.abs(p[0] - q[0])) / ADIM)),
    L = [typeof a === 'number' ? a : dugum(...p)];
  for (let i = 1; i <= n; i++) {
    const y = i === n && typeof b === 'number' ? b : dugum(p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n);
    bagla(L[L.length - 1], y, hiz);
    L.push(y);
  }
  return L;
};
const eski = yolKur([ESKI, 34.5], [ESKI, 33.3], 80 / 3.6),
  oto = yolKur([OTO, 34.53], [OTO, 33.36], 120 / 3.6),
  yakinDugum = (L, b) => L.reduce((m, i) => (Math.abs(D[i][1] - b) < Math.abs(D[m][1] - b) ? i : m), L[0]);
yolKur(eski[0], oto[0], 80 / 3.6);
yolKur(oto[oto.length - 1], eski[eski.length - 1], 80 / 3.6);
for (const b of [34.1, 33.7]) yolKur(yakinDugum(eski, b), yakinDugum(oto, b), 80 / 3.6);
/** Çıkmaz sapağın ucundaki yer (birlik, tesis): eski yoldan ≈8 km güneye giren, başka çıkışı olmayan yol */
export const SAPAK_UCU = [39.63, 33.95];
yolKur(yakinDugum(eski, SAPAK_UCU[1]), SAPAK_UCU, 60 / 3.6);

/** Yere en yakın yol parçası: { a, b: uç düğümler, o: a'dan orana göre yer, ll } */
function oturt(ll) {
  const c = Math.cos((ll[0] * Math.PI) / 180);
  let en = null;
  for (let a = 0; a < D.length; a++)
    for (const [b] of K[a]) {
      if (b < a) continue;
      const dx = (D[b][1] - D[a][1]) * c,
        dy = D[b][0] - D[a][0],
        o = Math.max(0, Math.min(1, ((ll[1] - D[a][1]) * c * dx + (ll[0] - D[a][0]) * dy) / (dx * dx + dy * dy))),
        q = [D[a][0] + dy * o, D[a][1] + (D[b][1] - D[a][1]) * o],
        m = mesafe(ll, q);
      if (!en || m < en.m) en = { a, b, o, ll: q, m };
    }
  return en;
}
const sureAra = (a, b) => K[a].find(x => x[0] === b)[1];
const aci = (p, q) => ((Math.atan2((q[1] - p[1]) * Math.cos((p[0] * Math.PI) / 180), q[0] - p[0]) * 180) / Math.PI + 360) % 360;
/** İki yer arasındaki en kısa süreli yol: { g: [[enlem, boylam], …], d: m, s: sn }. hd: aracın gidiş yönü (derece): yol o yöne başlar,
 * bulunduğu yolda geri dönülmez */
export function agYolu(p, q, hd = null) {
  const A = oturt(p),
    B = oturt(q),
    ileri = hd == null ? 0 : Math.abs(((aci(D[A.a], D[A.b]) - hd + 540) % 360) - 180) < 90 ? 1 : -1; // 1: yalnız b ucuna, -1: yalnız a ucuna
  if (A.a === B.a && A.b === B.b && (!ileri || Math.sign(B.o - A.o || ileri) === ileri)) {
    const d = mesafe(A.ll, B.ll);
    return { g: [A.ll, B.ll], d, s: Math.abs(A.o - B.o) * sureAra(A.a, A.b) };
  }
  const T = new Array(D.length).fill(Infinity),
    once = new Array(D.length).fill(-1),
    acik = new Set(),
    s1 = sureAra(A.a, A.b),
    s2 = sureAra(B.a, B.b);
  if (ileri < 1) {
    T[A.a] = A.o * s1;
    acik.add(A.a);
  }
  if (ileri > -1) {
    T[A.b] = (1 - A.o) * s1;
    acik.add(A.b);
  }
  while (acik.size) {
    let i = -1;
    for (const x of acik) if (i < 0 || T[x] < T[i]) i = x;
    acik.delete(i);
    for (const [j, s] of K[i])
      if (!(ileri && ((i === A.a && j === A.b) || (i === A.b && j === A.a))) && T[i] + s < T[j] - 1e-9) {
        T[j] = T[i] + s;
        once[j] = i;
        acik.add(j);
      }
  }
  const ua = T[B.a] + B.o * s2,
    ub = T[B.b] + (1 - B.o) * s2;
  const L = [];
  for (let i = ua <= ub ? B.a : B.b; i >= 0; i = once[i]) L.unshift(D[i]);
  const g = [A.ll, ...L, B.ll].filter((x, i, H) => !i || mesafe(x, H[i - 1]) > 0.5);
  let d = 0;
  for (let i = 1; i < g.length; i++) d += mesafe(g[i - 1], g[i]);
  return { g, d, s: Math.min(ua, ub) };
}
/** Sahte yol servisi (dunya.sunucu.dis.ayar.osrm): /route/v1/<profil>/<boylam,enlem;…>; araYer: istekler buraya da yazılır */
export function agOsrm(istekler) {
  return url => {
    const N = decodeURIComponent(/\/route\/v1\/[a-z]+\/([^/?]+)/.exec(url.pathname)[1])
      .split(';')
      .map(x => x.split(',').map(Number))
      .map(([b, e]) => [e, b]);
    if (istekler) istekler.push(N);
    const yon = url.searchParams.get('bearings');
    if (yon != null && yon.split(';').length !== N.length) return { durum: 400, tur: 'application/json', govde: '{"code":"InvalidQuery"}' };
    const cizgi = [],
      legs = [],
      H = (yon || '').split(';').map(x => (x ? +x.split(',')[0] : null));
    let d = 0,
      s = 0;
    for (let i = 1; i < N.length; i++) {
      const y = agYolu(N[i - 1], N[i], H[i - 1]);
      cizgi.push(...(i > 1 ? y.g.slice(1) : y.g));
      legs.push({ distance: y.d, duration: y.s, steps: [], summary: '' });
      d += y.d;
      s += y.s;
    }
    return {
      durum: 200,
      tur: 'application/json',
      govde: JSON.stringify({
        code: 'Ok',
        routes: [
          {
            distance: d,
            duration: s,
            geometry: { type: 'LineString', coordinates: cizgi.map(p => [+p[1].toFixed(6), +p[0].toFixed(6)]) },
            legs
          }
        ],
        waypoints: N.map(p => ({ location: [p[1], p[0]], name: '' }))
      })
    };
  };
}
/** Geometriyi cekirdek-yardimci'nın sürüş çizgisine çevirir: { L, D, top } */
export function surusCizgisi(g) {
  const U = [0];
  for (let i = 1; i < g.length; i++) U.push(U[i - 1] + mesafe(g[i - 1], g[i]));
  return { L: g, D: U, top: U[U.length - 1] };
}
/** Çizginin ll'ye en yakın yerinin baştan uzaklığı (m) */
export function cizgideYer(c, ll) {
  const k = Math.cos((ll[0] * Math.PI) / 180);
  let en = { off: Infinity, m: 0 };
  for (let i = 1; i < c.L.length; i++) {
    const a = c.L[i - 1],
      b = c.L[i],
      dx = (b[1] - a[1]) * k,
      dy = b[0] - a[0],
      l2 = dx * dx + dy * dy,
      o = l2 ? Math.max(0, Math.min(1, ((ll[1] - a[1]) * k * dx + (ll[0] - a[0]) * dy) / l2)) : 0,
      off = mesafe(ll, [a[0] + dy * o, a[1] + (b[1] - a[1]) * o]);
    if (off < en.off) en = { off, m: c.D[i - 1] + (c.D[i] - c.D[i - 1]) * o };
  }
  return en;
}

/* Güvenli modun sınaması gerçek yolda koşar (yol telefondaki ağdan, harita-tr/yol): plan devlet yolunda, ilçe merkezlerinden geçer; araç
   yanındaki otoyoldan gider. İlçe merkezleri otoyola 3, 10, 4 ve 1 km uzaktadır */
export const GERCEK_YOL = [
  ['YÇN', 'YBN', 'Yer A', '', 38.4, 27.17, 0],
  ['YKN-1', 'YKN-4', 'Yer B', '', 38.155, 27.36, 0],
  ['YKN-2', 'YKN-3', 'Yer C', '', 37.951, 27.369, 0],
  ['YKN-3', 'YKN-2', 'Yer D', '', 37.885, 27.5, 0],
  ['YKN-4', 'YKN-1', 'Yer E', '', 37.872, 27.605, 0],
  ['YBN', 'YÇN', 'Yer F', '', 37.848, 27.84, 0]
];
// otoyolun boyu (m) ve ilk 52 km'sinin çizgisi (kodlu)
export const GERCEK_OTO = {
  boy: 101450,
  cizgi: coz(
    '__kiFosydDxDs@|A~O`Jf@\\aJrLPjMwR|CeBdBb@vBgDlWySrGyP|JuKxMaLjCcFpEsEzS{c@hTsO`KyDxKkHvNgNpAaEv@mPjAwDtGyIdDkA`A|@PjBu@fB{AVmBsCwOaw@qAeQcBu`@Ya]|@qFhBmDfEyCtPeEdd@iHlX}Bby@s@|oAcR~N]dIn@fN`Dx|@v]js@td@|NbDhPWrw@{ItUGzbC|X~RdAn`@eDpVcI~Q_LzmCkzB`Yw_@|iDm|HhIcM~MkNbNoHpq@iR|pA{V~k@}Px^ePvWeO|yB__BfTiMfkBw|@dTmO`Q}QlM_SfJqR~jAobDtRoa@jK{PpRwUrlCycCtReNhKoFnZcKfOaCzPkA'
  )
};
function coz(s) {
  const P = [];
  let i = 0,
    a = 0,
    b = 0;
  const al = () => {
    let v = 0,
      k = 0,
      x;
    do {
      x = s.charCodeAt(i++) - 63;
      v |= (x & 31) << k;
      k += 5;
    } while (x >= 32);
    return v & 1 ? ~(v >> 1) : v >> 1;
  };
  while (i < s.length) P.push([(a += al()) / 1e5, (b += al()) / 1e5]);
  return P;
}
