// ===== Yol tarifinde seçilen yol (v270): durak eklenince, çıkarılınca ve yoldan sapılınca da aynı yol =====
/* Yol servisi duraklı yola ve giderken sorulana tek yol verir: en hızlısını. Eski yolu seçen sürücü 12 km ilerideki benzinliği durak ekleyince
   gerisi otoyola dönüyor, durağı çıkarınca da otoyol seçili kalıyordu. Önerilenden başka yol seçilince o yolda geçilecek yerler arkada bulunur
   (394 scHazirla); sonraki hesaplar o yerlerden geçirilir, birer durak gibi söylenmezler. Araç seçilen yolun dışında YTT.ayri'den çok yol
   aldıysa sürücü bilerek başka yola geçmiştir: sıradaki durağa (yoksa varışa) en hızlı yol verilir, seçilen yola dönerse seçim yine geçerlidir.
   Yoldan içerideki durağa gidip dönmek ayrılmak değildir. Hızlı konvoyda yalnız duraklı yolda gerekir (en çabuk yol da listede kalır); kurulan
   intikal yolunu kendisi tutar (394). */

/* ayri: aracın seçilen yolun dışında en çok bu kadar gittiğinde (m) o yola dönülür · uc: başlangıç ya da varış yoldan bu kadar uzağa alındıysa seçim
   bitmiştir · pay: noktaların bu kadar yakınındaki (m) yerlerden geçilmez, kavşaktan geri dönülüyordu · ms: yerler en çok bu sürede bulunur ·
   ek: seçilen yoldan içerideki durağın iki yanında bırakılan yol (m); ilki dolaştırıyorsa sonraki denenir (ytTutHesap) */
const YTT = { ayri: 2000, uc: 3000, pay: 1500, ms: 10000, ek: [0, 10000, 25000] };
/* Ekrandaki yollardan r seçildi. Önerilen (ilk) yol tutulmaz; sozle: adıyla istendi ("otoyola girmeyelim"), ilk yol da olsa tutulur.
   YT.tut: { D: yolun çizgisi (syDizin), E: öbür yollar, V: geçilecek yerler (söz), m: aracın o yolda son görüldüğü yer, dis: yolun dışında
   aldığı yol, son, sonT: son konumu, dur, durR: son uğranan durak ve dönüşünde ayrılmış sayılmadığı yarıçap } */
function ytTut(r, sozle) {
  const i = YT.R.indexOf(r);
  if (i < 0 || (YT.tut && YT.tut.r === r)) return;
  // hızlı konvoyun duraklı listesindeki seçilmiş yol: ilk seçildiği hâli tutulur (bunda durağa giriş de vardır)
  if (r.tut) YT.tut = r.tut;
  else ytTutKoy(i || sozle ? r : null, YT.R);
}
// r yolunu tutar (null: tutmaz); R_: seçildiği yollar
function ytTutKoy(r, R_) {
  YT.tut = r && { r, D: r.D || syDizin(r.g), E: R_.filter(x => x !== r), V: null, m: 0, dis: 0, son: null, sonT: 0, dur: null, durR: 0 };
  clearTimeout(YT.tutZ);
  // yollara art arda dokunulurken yalnız sonuncununki bulunur; hızlı konvoyda durak eklenince (taslağı 310 hazırlar)
  if (r && !YT.kon) YT.tutZ = setTimeout(ytTutKur, 800);
}
// Seçilen yolda geçilecek yerler: [{ m: yoldaki metresi, q: [enlem, boylam, gidiş yönü] }]
function ytTutKur() {
  const t = YT.tut;
  if (!t || t.V) return t ? t.V : Promise.resolve([]);
  const { G, C } = t.D,
    top = C[C.length - 1],
    P = [
      { r: 0, ll: sy5(G[0]) },
      { r: top, ll: sy5(G[G.length - 1]) }
    ];
  return (t.V = scHazirla(
    t.D,
    P,
    t.E.map(x => (x.D = x.D || syDizin(x.g))),
    YTT.ms,
    () => YT.acik && YT.tut === t,
    1
  ).then(
    x => {
      let m = 0;
      return (scOku(x.S) || []).filter(q => q.length > 2).map(q => ({ m: (m = syYakin(G, C, q, m, top).s), q: q.slice(0, 3) }));
    },
    () => []
  ));
}
/* P noktalarından geçen hesap için istek: [[enlem, boylam, gidiş yönü | null, 1: yalnız geçilir, seçilen yoldaki metresi], …]; seçilen yol
   yoksa ya da bu hesapta gerekmiyorsa null. yon: aracın gidiş yönü · M: bacakların, berisindeki yerlerden geçilmeyecek metreleri (ytTutGeri) ·
   ek: YTT.ek'ten biri */
async function ytTutYol(P, yon, M, ek) {
  const t = YT.tut,
    n = P.length - 1;
  if (!t) return null;
  const { G, C } = t.D,
    top = C[C.length - 1],
    bas = syYakin(G, C, P[0], Math.max(0, t.m - YTT.uc), top);
  // başka yere gidiliyor ya da başka yerden çıkılıyor: o yol seçilmemişti
  if (hav(P[n], G[G.length - 1]) > YTT.uc || (!YT.nav && bas.off > YTT.uc)) {
    YT.tut = null;
    return null;
  }
  if (n < 2 && !YT.nav) return null; // yollar yeniden listelenir, seçilen içlerindedir (ytTutSira)
  const V = await ytTutKur(),
    // araç başka yola geçti
    serbest = YT.nav && (t.dis > YTT.ayri || (bas.off > YTT.ayri && !(t.dur && hav(P[0], t.dur) < t.durR))),
    pay = (o, i) => o.off + YTT.pay + (i && i < n && o.off > 250 ? ek : 0),
    Q = [[P[0][0], P[0][1], yon]];
  let a = bas;
  for (let i = 1; i <= n; i++) {
    const b = i < n ? syYakin(G, C, P[i], a.s, top) : { s: top, off: 0 },
      m0 = Math.max(a.s + pay(a, i - 1), (M[i - 1] || 0) + YTT.pay);
    if (i > 1 || !serbest) for (const v of V) if (v.m > m0 && v.m < b.s - pay(b, i)) Q.push([...v.q, 1, v.m]);
    Q.push([P[i][0], P[i][1], null]);
    a = b;
  }
  // servis bir istekte en çok 100 yer alır
  const k = (Q.length - n - 1) / Math.max(1, 90 - n);
  let s = 0;
  const S = k > 1 ? Q.filter(q => !q[3] || Math.floor(++s / k) !== Math.floor((s - 1) / k)) : Q;
  return S.length > n + 1 || ek ? S : null;
}
/* Seçilen yolun yerlerinden geçen yol: { routes: [yol] }; gerekmiyorsa ya da bulunamıyorsa null. iste(q): yol servisinin ya da ağın yanıtı (510).
   Seçilen yolda olmayan durağa en yakın kavşaktan sapılır: önündeki ve ardındaki yerler otoyolun iki çıkışı arasındaysa yol durağı geçip geri
   geliyor, 112 km'lik yol 161 km oluyordu. Yol beklenenden uzunsa durağın iki yanındaki yerler bırakılır, belirgin kısalırsa o yol alınır */
async function ytTutHesap(P, yon, iste) {
  let en = null;
  for (const ek of P.length > 2 ? YTT.ek : [0]) {
    const r = await ytTutDene(P, yon, iste, ek);
    if (!r) break;
    if (!en || (r.distance < en.distance - 3000 && r.duration < en.duration)) en = r;
    if (!YT.tut || en.distance < ytTutBoy(P)) break;
  }
  return en && { routes: [en] };
}
// Seçilen yolun, duraklarına uğranınca en çok beklenen uzunluğu (m): yoldan içerideki durağa gidilip dönülür
function ytTutBoy(P) {
  const { G, C } = YT.tut.D,
    top = C[C.length - 1];
  let a = syYakin(G, C, P[0], Math.max(0, YT.tut.m - YTT.uc), top),
    boy = top - a.s + 2 * a.off;
  for (let i = 1; i < P.length - 1; i++) {
    a = syYakin(G, C, P[i], a.s, top);
    boy += 3 * a.off;
  }
  return boy * 1.01 + 3000;
}
async function ytTutDene(P, yon, iste, ek) {
  const M = [];
  for (let k = 0; ; k++) {
    const Q = await ytTutYol(P, yon, M, ek),
      j = Q && (await iste(Q).catch(() => null)),
      r = j && (j.routes || [])[0];
    if (!r) return null;
    if (k > 2 || !ytTutGeri(r, Q, M)) return ytTutBirlestir(r, Q);
  }
}
/* Yoldan çıkmış araç ya da yoldan uzak durak seçilen yola ileride bir kavşakta katılır; ilk geçilecek yer o kavşağın gerisindeyse yol önce geri
   dönüyor, sonra aynı yerden yine ileri gidiyordu. Böyle bacakta katıldığı yerin metresi M'ye yazılır: berisindeki yerler bırakılır */
function ytTutGeri(rt, Q, M) {
  const { G, C } = YT.tut ? YT.tut.D : {},
    B = rt.legs || [],
    g = ygCizgi(rt);
  if (!G || !g || B.length !== Q.length - 1) return false;
  const U = syBoy(g),
    oran = U[U.length - 1] / (B.reduce((t, l) => t + (+l.distance || 0), 0) || 1);
  let geri = false,
    i = 0,
    bit = 0,
    no = -1;
  B.forEach((l, x) => {
    bit += (+l.distance || 0) * oran;
    if (!Q[x][3]) no++;
    const bak = !Q[x][3] && Q[x + 1][3]; // noktadan ilk geçilecek yere
    let en = 0,
      son = -1000;
    for (; i < g.length && U[i] <= bit; i++) {
      if (!bak || U[i] - son < 300) continue;
      son = U[i];
      const o = syYakin(G, C, g[i], 0, C[C.length - 1]);
      if (o.off < 60) en = Math.max(en, o.s);
    }
    if (bak && en > Q[x + 1][4] + 1000) {
      M[no] = en;
      geri = true;
    }
  });
  return geri;
}
// Yalnız geçilen yerlerde bölünen bacaklar birleşir: orada "varış" ve "yola çıkış" adımı kalmaz
function ytTutBirlestir(rt, Q) {
  const B = rt.legs || [],
    ek = (a, b) => ({ ...a, distance: (+a.distance || 0) + (+b.distance || 0), duration: (+a.duration || 0) + (+b.duration || 0) }),
    O = [];
  if (B.length !== Q.length - 1) return rt;
  B.forEach((l, i) => {
    const A = (l.steps || []).slice();
    if (!Q[i][3]) return O.push({ ...l, steps: A });
    const o = O.pop(),
      S = o.steps.slice(0, -1),
      ilk = A.shift();
    if (S.length && ilk) S.push(ek(S.pop(), ilk));
    O.push({ ...ek(o, l), steps: S.concat(A) });
  });
  return { ...rt, legs: O };
}
// Yeniden listelenen yollardan (510 ytYolNesne) seçilen yolunkinin sırası; seçim yoksa ilki
const ytTutSira = R_ => (YT.tut && R_.length > 1 ? hzSecili(R_, YT.tut.D) : 0);
// Giden aracın seçilen yolda son görüldüğü yer (510 ytNavKonum)
function ytTutKonum(ll, acc) {
  const t = YT.tut;
  if (!t) return;
  const { G, C } = t.D,
    o = syYakin(G, C, ll, Math.max(0, t.m - YTT.uc), C[C.length - 1]),
    an = Date.now(),
    d = t.son ? hav(t.son, ll) : 0,
    // uygulama kapalıyken nereden gidildiği bilinmez: açılınca ilk konum, saklanan eski yerden kilometrelerce ötededir
    gitti = an - t.sonT < 60000 && d < 200 + (an - t.sonT) * 0.07 ? d : 0;
  t.son = ll;
  t.sonT = an;
  if (o.off < Math.max(50, Math.min(150, acc || 0))) {
    t.m = o.s;
    t.dis = 0;
    if (t.dur && hav(ll, t.dur) > t.durR) t.dur = null;
  } else if (!(t.dur && hav(ll, t.dur) < t.durR)) t.dis += gitti;
}
// Durağa uğrandı (510 ytDurakVardi, ytGecilenAt): yoldan içeride de olsa oradan seçilen yola dönülür
function ytTutDurak(ll) {
  const t = YT.tut;
  if (!t || !ll) return;
  const { G, C } = t.D;
  t.dur = ll;
  t.durR = Math.max(YTT.ayri, 1.5 * syYakin(G, C, ll, Math.max(0, t.m - YTT.uc), C[C.length - 1]).off);
  t.dis = 0;
}
/* Duraklı yolda yol servisi tek yol verir: istenen yol ("otoyola girmeyelim", 778) duraksız uçlar arasındaki yollarda aranır. Dönen: o yollar,
   alınamadıysa boş */
async function ytTutBul() {
  const n = YT.n,
    P = [n[0].ll, n[n.length - 1].ll];
  if (!P[0] || !P[1]) return [];
  const servis = navigator.onLine !== false && !(YT.kon && (await syAgVar())) && (await yolServisVar());
  let j = null;
  if (servis)
    j = await gzrGetir(
      'https://router.project-osrm.org/route/v1/driving/' +
        P.map(p => (+p[1]).toFixed(5) + ',' + (+p[0]).toFixed(5)).join(';') +
        '?overview=full&geometries=geojson&steps=true&alternatives=3',
      12000
    ).catch(e => (yolServisSustu(e), null));
  if (yaGerek(j) && (!servis || (await syAgVar()))) j = await yaYol(P, { secenek: 1 }).catch(() => null);
  return ((j && j.routes) || []).map(rt => (r => r && (YT.kon ? hzYol(r, rt) : r))(ytYolNesne(rt))).filter(Boolean);
}
// Bulunanlardan (ytTutBul) r tutulur, yol duraklardan o yolla yeniden hesaplanır; dönen: ytHesapla'nın sonucu
function ytTutGec(r, R_) {
  ytTutKoy(r, R_);
  if (YT.kon) HZ.sec = Object.assign(r, { D: YT.tut.D });
  return ytHesapla();
}
// Aynı yol mu: a'nın neredeyse tamamı b'nin üstünde
function ytAyniYol(a, b) {
  const A = (a.D = a.D || syDizin(a.g)),
    B = (b.D = b.D || syDizin(b.g)),
    top = A.C[A.C.length - 1];
  if (Math.abs(a.d - b.d) > 0.03 * b.d + 300) return false;
  return Array.from({ length: 40 }, (_, i) => syYer(A.G, A.C, (top * (i + 0.5)) / 40)).every(
    p => syYakin(B.G, B.C, p, 0, B.C[B.C.length - 1]).off < 150
  );
}
