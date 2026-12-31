// ===== Seçilen yol (v267): yola çıkarken haritada seçilen yol, üstündeki kontrol noktaları ve bütün telefonlarda aynı kalması =====
/* "Yola çık"ta varış seçilince bir ile üç yol çıkar (510): otoyol ya da eski yol. Güzergahın noktaları ilçeler kadar seyrektir ve iki nokta
   arasını her telefon kendi hesaplar, en hızlı yolu çizer (050 bacakGetir); seçilen yol bu yüzden arada geçilecek yerlerle birlikte yazılır:
   - gy.S: seçilen yolun taslağı, plan yönünde: geçilecek yerler [enlem, boylam, yön, y?] ve seçilirken güzergahta duran noktalar [enlem,
     boylam] (ilk ve son: yolun uçları), yoldaki sırayla. y: 1 yalnız gidişte, 2 yalnız dönüşte geçilecek yer (tek yönlü bağlantı yoluna
     düşen yer dönüşü kilometrelerce dolaştırıyordu). Nesne değil yazıdır: notun birleştirmesi (340) iki taslağı karıştırmasın. Planda `yol`
     alanıdır (410): kaydedilen plan da o yoldan gider.
   - Bacakların yerleri taslaktan, güzergahın o anki noktalarına göre her telefonda aynı biçimde çıkar (scBicim → 393 syBicim, syAra): çıkış
     bulunulan yere alınınca, durak eklenince ya da çıkarılınca yol değişmez. v255-v266 taslağı bilmez, onlar için gy.Y de yazılır (scYaz).
   Araç bu intikalde başka yoldan giderse (syYon) ya da noktalar gidilen yola alındıysa (gy.P) biçimi gidilen yolunkidir (gy.Y, 393). Küçük
   sapma (yemek, çevre yolu) seçilen yolu bırakmak değildir: kayan noktalar sonraki intikalde yerlerine döner (scGeriKoy). Araç yolu gerçekten
   bıraktıysa (gy.B) sonraki intikaller de gidilen yoldandır. */
/* bos, seyrek: seçilen yolun öbür yollardan ayrı gittiği ve birlikte gittikleri yerde geçilecek yerlerin arası (m); uzak: nokta seçilen
   yoldan bu kadar uzaksa (m) iki yanındaki bacaklar serbesttir; bacak: bir bacağın en çok yeri (393 syAra) */
const SCY = { bos: 10000, seyrek: 25000, uzak: 10000, bacak: 20, anah: '', y: '' };
// Taslağı okur ve denetler (başka telefondan, plandan gelir); bozuksa null
function scOku(s) {
  if (typeof s !== 'string' || s.length > 15000) return null;
  try {
    const S = JSON.parse(s),
      son = S.length - 1;
    return Array.isArray(S) &&
      son > 0 &&
      son < 500 &&
      S.every((x, i) => Array.isArray(x) && gzSayi(x[0], 90) && gzSayi(x[1], 180) && (x.length < 3 || (i && i < son && gzSayi(x[2], 360))))
      ? S
      : null;
  } catch (_) {
    return null;
  }
}
// Bir bacağın yerleri SCY.bacak'tan çoksa eşit aralıkla azaltılır (393 syAra fazlasını almaz)
function scSeyrelt(A) {
  const k = A.length / SCY.bacak;
  return k > 1 ? A.filter((_, x) => Math.floor(x / k) !== Math.floor((x - 1) / k)) : A;
}
/* Taslaktaki yerleri P noktalarının ([[enlem, boylam], …], plan sırasıyla) arasına dağıtır → gy.Y yazısı ('' yer yok). Taslakta duran nokta
   kendi yerindedir; sonradan eklenen ya da taşınan, yolu en az uzatacak araya girer. Yerlerin ve noktaların sırası değişmez. Sonradan eklenen
   durak yolun kenarında değil yanındaysa çevresindeki yerler atlanır: kavşaktan sonraki yere uğrayacağım diye yol 20-50 km dolaşıyordu */
function scDagit(P, s, donus) {
  const S = scOku(s),
    n = P.length - 1;
  if (!S || n < 1) return '';
  // p, S'nin hangi parçasının (S[i − 1]–S[i]) yanında: { i, off }; ilerideki parça başa yakın olandan belirgin yakınsa
  const bul = (S, p) => {
    let en = null,
      yol = 0;
    for (let i = 1; i < S.length; i++) {
      const o = syParca(p, S[i - 1], S[i]),
        u = hav(S[i - 1], S[i]),
        c = o.off + 0.2 * (yol + o.t * u);
      if (!en || c < en.c) en = { c, i, off: o.off };
      yol += u;
    }
    return en;
  };
  // çıkış yolun ilerisine, varış berisine alındıysa geride kalan yerlere dönülmez
  const bas = bul(S, P[0]).i,
    bit = S.length - bul(S.slice().reverse(), P[n]).i,
    V = [],
    sabit = new Map(); // taslaktaki nokta → ondan önceki yerlerin sayısı (aynı yere iki kez uğranıyorsa iki tane)
  for (let i = bas; i < bit; i++)
    if (S[i].length < 3) sabit.set(syNo(S[i]), (sabit.get(syNo(S[i])) || []).concat(V.length));
    else if (S[i][3] !== (donus ? 1 : 2)) V.push(S[i]);
  let en = 0;
  const m = V.length,
    yeri = P.map((p, i) => {
      const L_ = (i && i < n && sabit.get(syNo(p))) || [],
        j = L_.findIndex(x => x >= en);
      return j < 0 ? null : (en = L_.splice(0, j + 1)[j]);
    }),
    // T[i][j]: ilk i + 1 nokta ve j yer dizildi, sonuncusu nokta (0) ya da yer (1): [yol, öncekinin sonuncusu]
    T = P.map(() => Array.from({ length: m + 1 }, () => [null, null]));
  T[0][0][0] = [0, 0];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const ekle = (y, p, i0, j0) =>
        [0, 1].forEach(z => {
          const o = T[i0][j0][z];
          if (!o) return;
          const t = o[0] + hav(z ? V[j0 - 1] : P[i0], p);
          if (!T[i][j][y] || t < T[i][j][y][0]) T[i][j][y] = [t, z];
        });
      if (i && (i < n ? yeri[i] == null || yeri[i] === j : j === m)) ekle(0, P[i], i - 1, j);
      if (j && i < n) ekle(1, V[j - 1], i, j - 1);
    }
  const B = P.slice(1).map(() => []);
  for (let i = n, j = m, y = 0; i || j;) {
    const z = T[i][j][y][1];
    if (y) B[i].unshift(V[--j]);
    else i--;
    y = z;
  }
  const off = P.map(p => Math.min(...S.map((x, i) => (i ? syParca(p, S[i - 1], x).off : Infinity)))),
    // noktanın bu kadar yakınındaki yer atlanır. Yolun kenarındaki kasabada durulacaksa çok daha fazlası: otoyoldan oraya en yakın çıkıştan
    // girilir; araya düşen yer çıkışı geçirtip 19 km geri döndürüyordu
    pay = off.map((o, i) => (i && i < n && yeri[i] == null && o > 300 ? Math.max(8000, 3 * o) : 300)),
    Y = {};
  B.forEach((L_, i) => {
    if (Math.max(off[i], off[i + 1]) > SCY.uzak) return;
    const A = scSeyrelt(L_.filter(v => hav(v, P[i]) > pay[i] && hav(v, P[i + 1]) > pay[i + 1]));
    if (A.length) Y[syBacakNo(P[i], P[i + 1])] = A.map(v => v.slice(0, 3));
  });
  return Object.keys(Y).length ? JSON.stringify(Y) : '';
}
// Her bacağın geçilecek yerleri [[[enlem, boylam, yön], …], …] (P: noktalar); taslak yoksa boşturlar
function scYerleri(P, s, donus) {
  const Y = JSON.parse(scDagit(P, s, donus) || '{}');
  return P.slice(1).map((p, i) => Y[syBacakNo(P[i], p)] || []);
}
// Güzergahın yürürlükteki taslağı; yol seçilmediyse, bırakıldıysa ya da noktalar gidilen yola alındıysa ''
const scYol = () => (g => (g && !g.P && !g.B && typeof g.S === 'string' ? g.S : ''))(syKayit());
/* Yürürlükteki biçim, noktalarıyla birlikte taslak yazısı olarak (biçim yoksa ''): aracın gittiği yol, güzergah yolda elle değişince de (durak
   eklendi, gece planlandı) aynı kalır (140 → scYaz) */
function scTaslak() {
  const P = rotaNoktalari();
  return syBicim() ? JSON.stringify(P.flatMap((p, i) => (i ? syAra(P[i - 1], p) : []).concat([p]))) : '';
}
/* Seçilen yolun bu yöndeki biçimi (gy.Y gibi yazı); yol seçilmediyse ya da araç bu intikalde başka yoldan gidiyorsa null. Taslak ve noktalar
   değişmedikçe saklanır */
function scBicim() {
  const s = scYol();
  if (!s || syYon()) return null;
  const P = rotaNoktalari(),
    k = yon + P.map(syNo).join(';') + s;
  if (k !== SCY.anah) {
    SCY.anah = k;
    SCY.y = scOku(s) ? scDagit(P, s, yon === 'D') : null;
  }
  return SCY.y;
}
/* gy.Y'yi yeniler: noktalar değişince (140; T: önceki noktalarla scTaslak) ve yeni intikalde (yeni: 393; gidilen yolun biçimi geçmiştir, seçilen
   yol yoksa silinir). Seçilen yolunki taslağı bilmeyen sürümler içindir; gidilen yolunki yeni noktaların arasına T'den bölünür. true: değişti */
function scYaz(yeni, T) {
  const g = syKayit(),
    P = rotaNoktalari();
  let y = scBicim();
  if (y == null && !yeni) {
    const E = scOku(T);
    if (
      E &&
      E.filter(x => x.length < 3)
        .map(syNo)
        .join() !== P.map(syNo).join()
    )
      y = scDagit(P, T);
  }
  if (!g || (y == null && !yeni) || (y || '') === (g.Y || '')) return false;
  if (y) g.Y = y;
  else delete g.Y;
  if (!Object.keys(g).length) delete CFG.n.gy;
  return true;
}
// Araç yoldayken güzergahın çizgisi değişti (393 syBicimBul): taslağın hâlâ D çizgisinin üstünde duran yerleri [{ r, ll, y }]
function scKalan(D, ters) {
  const S = scOku((syKayit() || {}).S) || [],
    top = D.C[D.C.length - 1];
  return S.filter(v => v.length > 2 && v[3] !== (yon === 'D' ? 1 : 2))
    .slice(0, 50)
    .map(v => {
      const y = (v[2] + ters) % 360,
        k = syKollar(D, v, 60).find(k => syAciFark(k.y, y) < 50);
      return k && k.d > 1000 && k.d < top - 1000 ? { r: k.d, ll: [v[0], v[1]], y } : null;
    })
    .filter(Boolean);
}
// Gidilen yolun (G) seçilen yoldan (D: dizini) en son ayrıldığı yer, D'deki metresiyle; o yoldan hiç gidilmediyse 0
function scAyrildi(G, D) {
  const C = syBoy(G);
  for (let s = C[C.length - 1]; s >= 0; s -= 250) {
    const y = syAci(G, C, s),
      K = syKollar(D, syYer(G, C, s), SYK.cizgi).filter(k => syAciFark(k.y, y) < 50);
    if (K.length) return K.reduce((a, b) => (Math.abs(b.d - s) < Math.abs(a.d - s) ? b : a)).d;
  }
  return 0;
}
/* Gidilen yol (S: çizgi, C: baştan uzaklıkları) seçilen yolu bırakmış mı: yarısından çoğuna uğramıyorsa evet. Seçilen yolun çizgisi bu telefonda
   yoksa eski karar kalır */
function scBirakti(S, C) {
  const D = syAsilYol(),
    top = D && D.C[D.C.length - 1];
  return D ? syAyri(syOrtak(S, C, D, 0, 1200), C[C.length - 1], 0, top).reduce((t, b) => t + b.r1 - b.r0, 0) > top / 2 : !!syKayit().B;
}
// Noktalar yalnız küçük bir sapma yüzünden mi kaymış: seçilen yol duruyor
const scKaydi = () => (g => !!g && !!g.S && !!g.P && !g.B)(syKayit());
// Güzergahın noktaları (P: PTS biçiminde), kaydılarsa seçilen yoldaki yerlerinde
const scAsil = P =>
  scKaydi()
    ? P.map(p => {
        const a = syAsil(p);
        return [p[0], p[1], a.ad, a.ac, a.ll[0], a.ll[1], p[6]];
      })
    : P;
/* Yeni intikal başlıyor (393 syBicimSil): önceki intikalde küçük bir sapmanın kaydırdığı noktalar yerlerine döner, seçilen yol yeniden geçerlidir.
   Yoksa dönüş ve sonraki gidiş, kayan noktaların arasındaki en kısa yoldan çiziliyordu. true: güzergah yeniden kaydedildi */
function scGeriKoy() {
  if (!scKaydi()) return false;
  const P = scAsil(PTS).map((p, i) => Object.assign(p, { _id: i, _yeniKonum: hav([p[4], p[5]], [+PTS[i][4], +PTS[i][5]]) > 1 ? 1 : 0 })),
    g = syKayit();
  delete g.P;
  delete g.Y;
  dzKaydet(P, { oto: 1, sessiz: 1, sabit: 1 }).catch(() => {});
  return true;
}
/* Seçilen yol (en kısa yol olmasa da) küçük bir sapmadan sonra (kentin çevre yolu, yemek) bırakılmaz: buradan (ll) o yolun (D: dizini) biraz
   ilerisine giden yol { g: çizgi, r: varılan yerin D'deki metresi, m: dönüşleri }. Seçilen yoldan uzaklaşılıyorsa ya da oraya dönmek 5 km'den çok
   uzatıyorsa null: güzergah en kısa yola geçer (araç yan yola girince yeniden bakılır). r0: D'den ayrıldığı metre. Araç en kısa yola çıktıysa
   buraya gelinmez (393 syPlanci) */
async function scDonus(ll, hd, r0, D) {
  const K = await syEnKisa(),
    top = D.C[D.C.length - 1],
    b = syYakin(D.G, D.C, ll, r0, Math.min(top, r0 + 60000));
  if (!K) return null;
  // önünde seçilen yol en kısa yoldan ayrılmıyorsa doğrudan yol zaten odur
  let ayri = false;
  for (let s = b.s; s <= Math.min(top, b.s + 30000) && !ayri; s += 500) ayri = !syKollar(K, syYer(D.G, D.C, s), SYK.esik).length;
  if (!ayri) return null;
  // seçilen yolun x metre ilerisine giden yol; çok uzatıyorsa null
  const dene = async x => {
      const m = b.s + Math.max(x, 1.5 * b.off),
        r = m < top - 1500 ? syDuzYer(D, m - 700, m + 700) : 0,
        p = r && syYer(D.G, D.C, r);
      if (!r || (hd != null && syAciFark(hd, rotaAcisi(ll, p)) > 100)) return null;
      const y = await syYolIste([ll, p], { hd, he: syAci(D.G, D.C, r) }),
        uz = y ? y.d - (r - b.s) : Infinity;
      return uz < b.off + 5000 ? { g: y.g, m: y.m, r, uz } : null;
    },
    yakin = (await Promise.all([1500, 5000, 12000].map(dene))).reduce((en, y) => (y && (!en || y.uz < en.uz) ? y : en), null);
  if (yakin) return yakin;
  // yan yolun ilk kavşağı daha ileride
  for (const x of [25000, 40000, 60000]) {
    const y = await dene(x);
    if (y) return y;
  }
  return null;
}
// Dönüş güzergahının taslağı (410 plTers); bozuksa ''
function scTers(s) {
  const S = scOku(s);
  return S
    ? JSON.stringify(S.reverse().map(x => (x.length < 3 ? x : [x[0], x[1], (x[2] + 180) % 360].concat(x[3] ? [3 - x[3]] : []))))
    : '';
}

// ---------------------------------------------------------------- seçerken ----------------------------------------------------------------
/* Seçilen yolda (D: 393 syDizin) kendiliğinden konan kontrol noktaları: yolun yanındaki ilçe merkezleri, aşağı yukarı eşit aralıkla (150
   km'de iki, 450 km'de yedi). K: kullanıcının durakları [{ r }], adlar: güzergahta zaten duran adlar. Nokta yolun üstüne konur, adı ilçenindir:
   [{ ad, ll, r, oto }] */
function scNokta(D, K, adlar) {
  const top = D.C[D.C.length - 1],
    adim = 500,
    cos = Math.cos((D.G[0][0] * Math.PI) / 180),
    kucuk = a => String(a).toLocaleLowerCase('tr'),
    var_ = new Set(adlar.map(kucuk)),
    yer = [],
    ADAY = [],
    O = [];
  for (let a = 0; a <= top; a += adim) yer.push(syYer(D.G, D.C, a));
  for (const x of ilceListe()) {
    if (var_.has(kucuk(x.ad))) continue;
    let en = Infinity,
      i0 = 0;
    for (let i = 0; i < yer.length; i++) {
      const dy = (yer[i][0] - x.la) * 111320,
        dx = (yer[i][1] - x.lo) * 111320 * cos,
        d = dy * dy + dx * dx;
      if (d < en) {
        en = d;
        i0 = i;
      }
    }
    en = Math.sqrt(en);
    if (en <= 10000) ADAY.push({ ad: x.ad, r: i0 * adim, d: en, il: x.il });
  }
  ADAY.sort((a, b) => a.r - b.r);
  const U = [0].concat(
      K.map(k => k.r),
      [top]
    ),
    kalan = 8 - K.length;
  for (let u = 0; u < U.length - 1; u++) {
    const r0 = U[u],
      boy = U[u + 1] - r0,
      n = Math.min(kalan, Math.round(boy / (45000 + top / 20)) - 1);
    if (n < 1) continue;
    const ara = boy / (n + 1),
      pay = Math.max(12000, boy * 0.06),
      Q = [{ r: 0 }].concat(
        ADAY.map(a => ({ ...a, r: a.r - r0 })).filter(a => a.r > pay && a.r < boy - pay && !O.some(o => o.ad === a.ad)),
        [{ r: boy }]
      ),
      son = Q.length - 1,
      T = Q.map(() => []);
    // aralıkları en eşit bölen dizi; her noktanın bir bedeli vardır, yola yakın ilçe ve il merkezi ucuzdur. T[b][k]: b'ye k nokta ile gelen
    T[0][0] = { c: 0 };
    for (let b = 1; b <= son; b++)
      for (let a = 0; a < b; a++) {
        const g = (Q[b].r - Q[a].r) / ara;
        if (b < son && g < 0.45) continue;
        T[a].forEach((t, k) => {
          const kk = b < son ? k + 1 : k,
            c = t.c + g * g + (b < son ? 0.75 + Q[b].d / 24000 - (Q[b].il ? 0.3 : 0) : 0);
          if (kk <= kalan && (!T[b][kk] || c < T[b][kk].c)) T[b][kk] = { c, a, k };
        });
      }
    let b = son,
      k = T[son].reduce((m, t, i) => (m < 0 || t.c < T[son][m].c ? i : m), -1);
    const L_ = [];
    while (b > 0 && T[b][k]) {
      if (b < son) L_.unshift(Q[b]);
      ({ a: b, k } = T[b][k]);
    }
    L_.forEach(x => {
      const r = syDuzYer(D, Math.max(0, r0 + x.r - 2000), Math.min(top, r0 + x.r + 2000));
      O.push({ ad: x.ad, r, ll: sy5(syYer(D.G, D.C, r)), oto: 1 });
    });
  }
  return O;
}
const scYer = (D, r) => ({ r, ll: sy5(syYer(D.G, D.C, r)), y: Math.round(syAci(D.G, D.C, r)) % 360 });
// D'nin B bölümlerine yaklaşık `ara` metrede bir, düz yerde, V'dekilerden uzakta geçilecek yer ekler: [{ r, ll, y: yön }] (sıralı)
function scYerler(D, B, V, ara) {
  const top = D.C[D.C.length - 1],
    L_ = V.slice();
  B.forEach(({ a0, a1 }) => {
    const k = Math.max(1, Math.round((a1 - a0) / ara)),
      u = (a1 - a0) / k,
      y = Math.min(1500, u / 2);
    for (let i = 0; i < k; i++) {
      const m = a0 + u * (i + 0.5),
        r = syDuzYer(D, Math.max(0, m - y), Math.min(top, m + y));
      if (L_.every(v => Math.abs(v.r - r) > ara / 4)) L_.push(scYer(D, r));
    }
  });
  return L_.sort((a, b) => a.r - b.r);
}
// D'nin E çizgisinden ayrı giden, en az `en` metrelik bölümleri [{ a0, a1: D'nin metresi, r0, r1: E'nin }]
const scAyri = (D, E, en) =>
  syAyri(syOrtak(D.G, D.C, E, 0, 1200), D.C[D.C.length - 1], 0, E.C[E.C.length - 1]).filter(b => Math.max(b.a1 - b.a0, b.r1 - b.r0) > en);
// Güzergahın noktaları P [{ r, ll }] ve geçilecek yerler V [{ r, ll, y, w }] yoldaki sırayla taslak yazısı olur
const scYazi = (P, V) =>
  JSON.stringify(
    P.concat(V)
      .map((x, i) => [i && i < P.length - 1 ? x.r : i ? (i < P.length ? Infinity : x.r) : -1, i, x])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .map(([, i, x]) => (i < P.length ? sy5(x.ll) : [x.ll[0], x.ll[1], x.y].concat(x.w ? [x.w] : [])))
  );
/* D yolunda geçilecek yerleri V'den başlayarak bulur. Güzergahın noktaları (P) arasındaki her bacak, öbür telefonların isteyeceği gibi istenir
   (iste(Q): { g, … }, yol yoksa null); çizgi D'den ayrı gidiyorsa oraya yer konur, yolu dolaştıran yer (yan yola, tek yönlü yola oturan)
   bırakılır. donus: iki yakanın, tek yönlü sokakların farkı olağandır. { V, L: bacakların yolları, f: ayrı kalan yol (m) }; yol alınamıyorsa
   null */
async function scBul(D, P, V, iste, donus) {
  const uc = P.map(p => p.ll),
    alindi = new Map(),
    al = async Q => {
      const k = JSON.stringify(Q);
      if (!alindi.has(k)) alindi.set(k, await iste(Q));
      return alindi.get(k);
    },
    icinde = (v, b) => v.r > b.a0 - 1000 && v.r < b.a1 + 1000,
    kisa = []; // yerleri bir kez bırakılmış kısa bölümler
  let en = null;
  // dönüşte dolaşmadan geçilemeyen yer baştan bırakılır (geçilemeyen yere yol aramak saniyeler sürer)
  if (donus) {
    const W = [];
    for (const v of V) if (await scGecer(D, v, al)) W.push(v);
    V = W;
  }
  for (let t = 0; t < 6; t++) {
    const Y = JSON.parse(scDagit(uc, scYazi(P, V)) || '{}'),
      L_ = [],
      kotu = new Set();
    for (let i = 0; i + 1 < uc.length; i++) {
      const a = [...uc[i], null],
        b = [...uc[i + 1], null],
        A = Y[syBacakNo(uc[i], uc[i + 1])] || [],
        y = await al([a, ...A, b]);
      L_.push(y);
      if (y) continue;
      // bu bacakta yol yok: o yöne geçilemeyen yer bulunur
      if (!A.length || !(await al([a, b]))) return en;
      for (const v of A) if (!(await al([a, v, b]))) kotu.add(syNo(v));
      if (!kotu.size) A.forEach(v => kotu.add(syNo(v)));
    }
    if (kotu.size) {
      V = V.filter(v => !kotu.has(syNo(v.ll)));
      continue;
    }
    const B = scAyri(D, syDizin(L_.flatMap((x, i) => (i ? x.g.slice(1) : x.g))), donus ? 800 : 400),
      f = B.reduce((s, b) => s + Math.max(b.a1 - b.a0, b.r1 - b.r0), 0);
    if (!en || f < en.f) en = { V, L: L_, f };
    let birak = []; // yerleri bırakılan bölümler
    if (donus)
      for (const b of B) {
        if (b.r1 - b.r0 < b.a1 - b.a0 + 800) continue;
        const n = kotu.size;
        for (const v of V) if (v.r > b.a0 - 6000 && v.r < b.a1 + 6000 && !(await scGecer(D, v, al))) kotu.add(v);
        if (kotu.size > n) birak.push(b);
      }
    else {
      // yeri yan yola oturan kısa bölüm önce yersiz denenir, yine ayrı gidiyorsa sık yer konur
      birak = B.filter(b => b.a1 - b.a0 <= 3000 && V.some(v => icinde(v, b)) && !kisa.some(r => Math.abs(r - b.a0) < 1500));
      birak.forEach(b => kisa.push(b.a0));
    }
    const yeni = B.reduce(
      (O, b) => (birak.includes(b) || b.a1 - b.a0 < (donus ? 3000 : 300) ? O : scYerler(D, [b], O, b.a1 - b.a0 > 3000 ? 3000 : 700)),
      V.filter(v => (donus ? !kotu.has(v) : !birak.some(b => icinde(v, b))))
    );
    if (yeni.length === V.length && yeni.every((v, i) => v.r === V[i].r)) break;
    V = yeni;
  }
  return en;
}
// D yolundaki v yeri ({ r, ll, y }) dolaşmadan geçiliyor mu: 6 km gerisinden 6 km ilerisine
async function scGecer(D, v, iste) {
  const a = scYer(D, Math.max(0, v.r - 6000)),
    b = scYer(D, Math.min(D.C[D.C.length - 1], v.r + 6000)),
    y = await iste([
      [...a.ll, a.y],
      [...v.ll, v.y],
      [...b.ll, null]
    ]);
  return !!y && syBoy(y.g).pop() < b.r - a.r + 1000;
}
/* Kendiliğinden konan nokta tek yönlü bir bağlantı yoluna düştüyse dönüş ona varmak için kilometrelerce dolaşır (ölçülen: 10-13 km): yolun az
   ilerisine ya da gerisine konur. T: yolun dönüşü */
async function scKaydir(T, P, iste) {
  const top = T.C[T.C.length - 1];
  for (const p of P)
    if (p.oto)
      for (const k of [0, 1500, -1500, 3000, -3000, 5000, -5000]) {
        const n = scYer(T, k ? syDuzYer(T, top - p.r + k - 700, top - p.r + k + 700) : top - p.r);
        if (!(await scGecer(T, { r: n.r, ll: k ? n.ll : p.ll, y: null }, iste))) continue;
        if (k) Object.assign(p, { r: top - n.r, ll: n.ll });
        break;
      }
}
/* Seçilen yolun taslağı: D yolu, P güzergahın noktaları [{ r, ll }] (uçlar dahil), E öbür yollar (syDizin), iste: yukarıda. Dönüş ayrıca
   denenir (iste2; yoksa dönüşün yerleri gidişinkilerdir). { S: taslak yazısı, L: gidişin bacakları (alınamadıysa null), f: ayrı kalan yol (m) } */
async function scKur(D, P, E, iste, iste2) {
  const top = D.C[D.C.length - 1],
    T = iste2 && syDizin(D.G.slice().reverse());
  if (T) await scKaydir(T, P, iste2);
  let V = E.reduce((O, e) => scYerler(D, scAyri(D, e, 800), O, Math.max(SCY.bos, top / 90)), P.slice(1, -1));
  V = scYerler(D, [{ a0: 0, a1: top }], V, Math.max(SCY.seyrek, top / 45)).filter(v => v.y != null);
  const g = await scBul(D, P, V, iste);
  if (!g) return { S: scYazi(P, V), L: null, f: top };
  V = g.V;
  const cevir = v => ({ r: top - v.r, ll: v.ll, y: (v.y + 180) % 360 }),
    d = T && (await scBul(T, P.map(cevir).reverse(), V.map(cevir).reverse(), iste2, 1));
  if (d) {
    const ayni = (a, b) => a.ll[0] === b.ll[0] && a.ll[1] === b.ll[1],
      W = d.V.map(cevir);
    V = V.map(v => (W.some(t => ayni(t, v)) ? v : { ...v, w: 1 }))
      .concat(W.filter(t => !V.some(v => ayni(t, v))).map(t => ({ ...t, w: 2 })))
      .sort((a, b) => a.r - b.r);
  }
  return { S: scYazi(P, V), L: g.L, f: g.f };
}

// ---------------------------------------------------------------- uygulamada ----------------------------------------------------------------
/* Seçilen yolun taslağını uygulamanın yol kaynağıyla kurar (scKur): telefondaki ağla, o yoksa yol servisiyle (o zaman dönüş ayrıca
   denenmez). En çok ms sürer; süre dolunca ya da gecerli() bozulunca eldekiyle yetinilir. tek: yalnız gidiş, dönüşü denenmez (513) */
async function scHazirla(D, P, E, ms, gecerli, tek) {
  const bitis = Date.now() + ms,
    ag = await syAgVar(),
    iste = async Q => {
      const kalan = bitis - Date.now();
      if (kalan <= 0 || !gecerli()) return null;
      try {
        const uz = Math.max(...Q.slice(1).map((q, i) => hav(Q[i], q))),
          y = await Promise.race([
            ag
              ? yaYol(Q, { ham: 1, ust: 900 + 0.12 * uz, yon: Q.map((q, i) => (i && i < Q.length - 1 ? q[2] : null)) }).then(
                  j => j.routes[0]
                )
              : bacakIste(Q),
            new Promise((_, no) => setTimeout(no, kalan))
          ]),
          g = ygCizgi(y);
        return g && g.length > 1 ? { g, H: yolHizlari(y), M: ygOku(y) } : null;
      } catch (_) {
        return null;
      }
    };
  return scKur(D, P, E, iste, ag && !tek && iste);
}
// Taslak kurulurken alınan bacaklar saklanır: güzergah açılır açılmaz seçilen yoldan çizilir (050 bacakEldeki). P: [[enlem, boylam], …]
function scBacakYaz(P, s, L_) {
  if (!L_) return;
  scYerleri(P, s).forEach((V, i) => {
    const y = L_[i];
    // çıkış bu arada bulunulan yere alındıysa ilk bacak ancak yakınsa onundur
    if (y && hav(y.g[0], P[i]) < 1500) bacakSakla(bacakAnah(P[i], P[i + 1]) + V.map(v => '~' + syNo(v)).join(''), y.g, y.H, y.M);
  });
}
// Noktalar ve aralarında geçilecek yerler tek istek için sırayla, en çok 90 (planın önizlemesi, 420): [[enlem, boylam, yön | null], …]
function scSira(P, s) {
  const Y = s ? scYerleri(P, s) : [],
    k = Y.reduce((t, V) => t + V.length, 0) / Math.max(1, 90 - P.length);
  let n = 0;
  return P.flatMap((p, i) =>
    (Y[i - 1] || []).filter(() => k <= 1 || Math.floor(++n / k) !== Math.floor((n - 1) / k)).concat([[p[0], p[1], null]])
  );
}
