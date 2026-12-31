// ===== Gidilen yol (v254): güzergah, aracın gerçekten gittiği yola göre kendiliğinden şekillenir =====
/* Kullanıcı kuralı: çıkış saati ve YKN geçişleri kendiliğinden yazılır; araç planlanandan başka yola girince güzergah o yol olur, YKN'ler
   o yola gelir, kalan yol ve varış o yoldan hesaplanır, aradaki yol farkı rapora ve nota yazılır. Bunun için düğme, soru eklenmez.
   - Hareket (syKalkis): çıkıştan yakinM() kadar uzaklaşınca yazılır, hangi yoldan gidildiği önemli değildir. Saatler izden (TR.l; arka
     plan izi dahil) okunur: araç noktanın hizasından ne zaman geçtiyse o (sySaat). Telefon kilitliydiyse geçişler, arka plan izi okunana
     dek yazılmaz (syBosluk); daha da sonra gelen iz tahmini ve yanlış yazılmış saatleri düzeltir (sySaatler).
   - Sapma (syBak): araç çizgiden 400 m'den uzakta 2 km yol aldıysa buradan varışa giden yol istenir (syUyarla). Yeni çizgi = gidilen yol
     (çizgiyi izlediği yerde çizginin kendisi, ayrıldığı yerde iz) + yeni yol. Kalanı arabanın yol göstericisindeki gibidir: buradan varışa
     doğrudan yol; plandaki ilçe merkezlerinden geçirilmez (otoyoldan giden araca eski yolun ilçeleri onlarca km fazla yazdırıyordu).
     Yalnız iki durumda plan yoludur: araç ilk planın yoluna dönmüşse (syAsilYer) ya da en kısa yol dururken planın yolunu seçen araç
     (syPlanci: paralı yola girmeyen konvoy) çevre yoluna sapmışsa. Yola çıkarken yol seçildiyse (394) araç başka bir yola gerçekten
     çıkmadıkça kalanı seçilen yoldur. Ara noktalar ASIL yerlerine en yakın yere konur (syYerlestir);
     300 m içindeyse asıl yerine ve adına döner. Uçlar, nokta sayısı ve molalar değişmez.
   - Bilerek gidilen nokta (sySart: gece kalınacak yer, uzun çıkmaz sapağın ucu, başladığı yere dönen güzergahın durakları) yeni yolun da
     durağıdır; araç ondan 10 km uzaklaşınca bırakılır.
   - Kalan yol (100 kalanCanliGetir) güzergahın kalanıdır; tarif servisine yalnız süre ve güzergahın dışındayken yol sorulur, varışa
     (syKalanIste): arabanın gösterdiğiyle aynı çıkar. Önceden her YKN ara duraktı: eski yolun kent merkezlerine girip çıkan bir yol
     hesaplanıyor, onlarca km fazla yazıyordu.
   Kayıtlar: CFG.n.gy = { P: yeni yola alınan noktalar, Y: yolun biçimi (v255), S: yola çıkarken seçilen yol, B: 1 araç onu bıraktı (394),
   G|D: { m: planlanan yol, y: yeni güzergah (m), t: ayrılış anı, k: 1 nota ve rapora yazılır } } nottaki öbür bilgilerle bütün telefonlara
   gider. P: '{"<yeni yer>": [asıl enlem, boylam, ad, açıklama, yolun oradaki yönü (gidiş sırasıyla)]}'; tek yazıdır: notun birleştirmesi (340)
   eski ve yeni yerleri karıştırmasın. Y: '{"<bacağın uçları>": [[enlem, boylam, yön], …]}': öbür telefonlar noktaların arasını kendileri
   hesaplar; yol servisinin önerdiği yol aracın gittiği yol değilse (iki noktalı hızlı konvoy) arası bu yerlerden geçirilir (syBicimBak → 050
   bacakGetir). Gidilen yolun bacakları yalnız intikali yürüten telefondadır (it_gyB = { y: yön, K: bacak anahtarları, L: çizgileri, pl: plan
   yolunun çizgisi, m, t }): plan yolunun önbelleği (it_rb_) bozulmaz; yeni intikal (intikalSifirla) taze yolla başlar. */
const SYK = { kare: 0.005, esik: 400, cizgi: 250, yol: 2000, sure: 60000, hat: 150, uzun: 25000, onem: 10000, kanit: 5000 };
/* yuk: hesap sürüyor · t: son denetim · sonra: bundan önce uyarlanmaz · hata: art arda alınamayan yol · yan/uz: çıkışta görüldü/uzaklaştı ·
   D: güzergah çizgisinin dizini · PD: plan yolunun · B: it_gyB · via/viaR: kalan yolun ara durakları ve ait olduğu çizgi · son/tek: son
   uyarlama ve art arda sayısı · sart: bilerek seçilmiş noktalara en yakın olunan uzaklık · dis: { G, p, m } plan dışında gidilen yol ·
   iz: arka plan izinin son okunduğu an, izD: okumanın son denendiği an, izIs: okunuyor · Ps/Pn: yeni yola alınan noktaların kaydı ve
   açılmışı · AY: asıl noktaların yolu · DG: çıkıştan varışa en kısa yol · ek: plan yoluna döneceği varsayıldığında gidilmiş olan yol (m) ·
   bosT: konumsuz uzun aranın görüldüğü an (telefon kilitliydi), bek: geçişler izin okunmasını ve güzergahın uyarlanmasını bekliyor, don: iz
   geldi, araç başka yoldan gidip dönmüş mü diye bakılacak · hab: konvoya haberin denendiği an ve kimliği { t, n, id } · Ys/Yn: nottaki yol
   biçimi ve açılmışı, bic: biçimi yazılan çizgi, bicT: bundan önce yeniden denenmez, bicIs: hesaplanıyor · yaz: önceki intikalin yolu bu
   telefonda bırakıldı, öbürlerine daha yazılmadı (syBicimSil) · at: atlanan bölüm { t: başına gelindiği an, d: araç
   buraya gelince güzergahtan çıkar, K: içindeki duraklar, R: ait olduğu çizgi } (syAtla), atl: böyle bölüm çıkarıldı */
const SY = {
  yuk: 0,
  t: 0,
  sonra: 0,
  hata: 0,
  yan: 0,
  uz: 0,
  D: null,
  PD: null,
  B: undefined,
  via: [],
  viaR: null,
  son: 0,
  tek: 0,
  sart: {},
  dis: null,
  iz: 0,
  izD: 0,
  izIs: 0,
  bit: 0,
  toastT: 0,
  Ps: '',
  Pn: {},
  AY: null,
  DG: null,
  ek: 0,
  bosT: 0,
  bek: 0,
  don: 0,
  hab: null,
  Ys: '',
  Yn: {},
  bic: null,
  bicT: 0,
  bicIs: 0,
  yaz: 0,
  at: null,
  atl: 0
};

// ---- Çizgi hesapları (güzergahtan bağımsız: G nokta dizisi, C baştan uzaklıklar) ----
function syBoy(G) {
  const C = [0];
  for (let i = 1; i < G.length; i++) C.push(C[i - 1] + hav(G[i - 1], G[i]));
  return C;
}
// Uzaklığın düştüğü parça
function sySira(C, d) {
  let a = 0,
    b = Math.max(0, C.length - 2);
  while (a < b) {
    const m = (a + b + 1) >> 1;
    if (C[m] <= d) a = m;
    else b = m - 1;
  }
  return a;
}
// Baştan d metredeki yer
function syYer(G, C, d) {
  if (G.length < 2) return G[0].slice(0, 2);
  const i = sySira(C, d),
    u = C[i + 1] - C[i],
    t = u > 0 ? Math.max(0, Math.min(1, (d - C[i]) / u)) : 0;
  return [G[i][0] + (G[i + 1][0] - G[i][0]) * t, G[i][1] + (G[i + 1][1] - G[i][1]) * t];
}
// Çizginin a–b metreleri arası (uçlar dahil, en az iki nokta)
function syDilim(G, C, a, b) {
  const O = [syYer(G, C, a)];
  for (let i = sySira(C, a) + 1; i < G.length && C[i] < b; i++) if (C[i] > a) O.push([G[i][0], G[i][1]]);
  O.push(syYer(G, C, b));
  return O;
}
// Yerin a–b parçasına uzaklığı ve parçadaki oranı
function syParca(p, a, b) {
  const cos = Math.cos((p[0] * Math.PI) / 180),
    dx = (b[1] - a[1]) * cos,
    dy = b[0] - a[0],
    px = (p[1] - a[1]) * cos,
    py = p[0] - a[0],
    L2 = dx * dx + dy * dy,
    t = L2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / L2)) : 0;
  return { off: Math.hypot(px - t * dx, py - t * dy) * 111320, t };
}
const syAciFark = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
// Çizginin d metresindeki gidiş yönü
const syAci = (G, C, d) => rotaAcisi(syYer(G, C, Math.max(0, d - 40)), syYer(G, C, Math.min(C[C.length - 1], d + 40)));
/* Çizginin dizini: parçalar ≈500 m'lik karelere yazılır; bir yerin yakınındaki kollar yolun boyundan bağımsız sürede bulunur
   (900 km'lik yolun iki çizimini karşılaştırmak yoksa saniyeler sürer) */
const syKare = (a, b) => (Math.floor(a / SYK.kare) + 40000) * 100000 + Math.floor(b / SYK.kare) + 40000;
function syDizin(G) {
  const H = new Map();
  for (let i = 0; i < G.length - 1; i++) {
    const a = G[i],
      b = G[i + 1],
      n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / (SYK.kare / 2)));
    let son = 0;
    for (let j = 0; j <= n; j++) {
      const k = syKare(a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n);
      if (k === son) continue;
      son = k;
      const L_ = H.get(k);
      if (!L_) H.set(k, [i]);
      else if (L_[L_.length - 1] !== i) L_.push(i);
    }
  }
  return { G, C: syBoy(G), H };
}
// Güzergah çizgisinin dizini (çizgi değişince yenilenir)
function syRota() {
  if (!SY.D || SY.D.G !== R) SY.D = syDizin(R);
  return SY.D;
}
// Yere ust metreden yakın kollar: [{ off, d, y }] (y: yön); aynı kolun ardışık parçalarından en yakını
function syKollar(D, ll, ust) {
  const cos = Math.cos((ll[0] * Math.PI) / 180),
    ra = Math.ceil(ust / (SYK.kare * 111320)),
    ro = Math.ceil(ust / (SYK.kare * 111320 * cos)),
    S = new Set(),
    A = [],
    O = [];
  for (let a = -ra; a <= ra; a++)
    for (let b = -ro; b <= ro; b++) {
      const P = D.H.get(syKare(ll[0] + a * SYK.kare, ll[1] + b * SYK.kare));
      if (P) for (const i of P) S.add(i);
    }
  for (const i of S) {
    const s = syParca(ll, D.G[i], D.G[i + 1]);
    if (s.off <= ust) A.push({ off: s.off, d: D.C[i] + s.t * (D.C[i + 1] - D.C[i]) });
  }
  A.sort((x, y) => x.d - y.d);
  for (const x of A) {
    const s = O[O.length - 1];
    if (s && x.d - s.son < 600) {
      s.son = x.d;
      if (x.off < s.off) {
        s.off = x.off;
        s.d = x.d;
      }
    } else O.push({ off: x.off, d: x.d, son: x.d });
  }
  O.forEach(o => (o.y = syAci(D.G, D.C, o.d)));
  return O;
}
/* A çizgisinin D çizgisiyle (r0 metresinden sonrası) ortak bölümleri: en az `en` metre (varışta biten bölüm kısa da olabilir) aynı yolda ve
   aynı yönde giden yerler, sırayla: [{ a0, a1, r0, r1 }] */
function syOrtak(A, AC, D, r0, en) {
  const top = AC[AC.length - 1],
    rTop = D.C[D.C.length - 1],
    acik = [],
    B = [],
    kapat = o => {
      const u = o.a1 - o.a0;
      if (u >= en || (u > 200 && o.a1 > top - 300 && o.r1 > rTop - 600)) B.push(o);
    };
  for (let a = 0; ; a = Math.min(top, a + 250)) {
    const y = syAci(A, AC, a),
      K = syKollar(D, syYer(A, AC, a), SYK.hat).filter(k => k.d >= r0 - 200 && syAciFark(k.y, y) < 50);
    for (let j = acik.length - 1; j >= 0; j--) {
      const o = acik[j],
        da = a - o.a1;
      let k = null;
      for (const x of K) {
        const dr = x.d - o.r1;
        if (dr >= da * 0.6 - 150 && dr <= da * 1.5 + 150 && (!k || Math.abs(dr - da) < Math.abs(k.d - o.r1 - da))) k = x;
      }
      if (k) {
        o.a1 = a;
        o.r1 = Math.max(o.r1, k.d);
        k.al = 1;
      } else if (da > 800) {
        acik.splice(j, 1);
        kapat(o);
      }
    }
    for (const k of K) if (!k.al) acik.push({ a0: a, a1: a, r0: k.d, r1: k.d });
    if (a >= top) break;
  }
  acik.forEach(kapat);
  B.sort((x, y) => x.a0 - y.a0);
  // iki çizgide de ileri giden en uzun dizi
  let son = null;
  B.forEach((o, j) => {
    const u = o.a1 - o.a0;
    o.t = u;
    o.once = null;
    for (let i = 0; i < j; i++) {
      const x = B[i];
      if (x.a1 <= o.a0 + 300 && x.r1 <= o.r0 + 300 && x.t + u > o.t) {
        o.t = x.t + u;
        o.once = x;
      }
    }
    if (!son || o.t > son.t) son = o;
  });
  const Z = [];
  for (let o = son; o; o = o.once) Z.unshift({ a0: o.a0, a1: o.a1, r0: o.r0, r1: o.r1 });
  return Z;
}
// Ortak bölümlerin arası: iki yolun ayrı gittiği yerler [{ a0, a1, r0, r1 }] (r: güzergah metresi)
function syAyri(Z, top, r0, rTop) {
  const B = [];
  let a = 0,
    r = r0;
  for (const o of Z.concat({ a0: top, a1: top, r0: rTop, r1: rTop })) {
    if (o.r0 - r > 300 || o.a0 - a > 300) B.push({ a0: a, a1: o.a0, r0: r, r1: Math.max(r, o.r0) });
    a = o.a1;
    r = o.r1;
  }
  return B;
}

// ---- İz ve saatler ----
// İki konum arası araçla gidilemeyecek kadar uzak mı (250 km/sa üstü): biri yanlıştır
function syOlmaz(a, b) {
  const u = hav(a, b);
  return u > 800 && u > 0.07 * (b[2] - a[2]);
}
/* İzden yanlış konumları (telefon açılınca gelen eski yer, Wi-Fi'den bulunan yer, karıştırılan GPS) atar: birinden öbürüne araçla
   gidilebilen konumların en uzun dizisi kalır; eşitlikte yenisi */
function syAyikla(H) {
  const T = new Int32Array(H.length), // o konumda biten en uzun dizinin boyu
    O = new Int32Array(H.length); // o dizide kendinden önceki
  let ust = 0,
    son = -1;
  for (let i = 0; i < H.length; i++) {
    let en = 0;
    O[i] = -1;
    for (let j = i - 1; j >= 0 && j > i - 400 && en < ust; j--)
      if (T[j] > en && !syOlmaz(H[j], H[i])) {
        en = T[j];
        O[i] = j;
      }
    T[i] = en + 1;
    if (T[i] < ust) continue;
    ust = T[i];
    son = i;
  }
  const L_ = [];
  for (; son >= 0; son = O[son]) L_.push(H[son]);
  return L_.reverse();
}
// "Yola çık"a basılan an; izlerken yürütenin yayınındaki (bu telefonun kendi eski intikalininki değil)
const syBasT = () => (watchId == null && CS.izle ? CS.sbGor || 0 : +CS.basT || +store.get('it_basT') || 0);
/* "Yola çık"a (t0) giderken basıldıysa hareketin başladığı iz noktası { i, z }: geriye doğru ilk rastlanan, çıkışın yanındaki nokta (150 m
   çevresinde görüldüyse o: hareket saati oradan çıkılan andır) ya da çıkışın yakınındaki (yakinM) 5 dakikadan uzun duruş. z: o duruştan
   kalkılan an (çıkışta 0). Basıldığında duruyorduysa, araç başka yerden geldiyse ya da iz çıkışa uzanmıyorsa null */
function syGiderken(L_, t0) {
  const bas = noktaYeri(0),
    Y = Math.min(300, yakinM());
  let i = L_.findIndex(p => p[2] > t0),
    yakin = 0;
  if (i < 0) i = L_.length - 1;
  for (; i > 0; i--) {
    const a = L_[i - 1],
      b = L_[i],
      u = hav(a, b),
      s = (b[2] - a[2]) / 1000,
      d = hav(a, bas);
    if (d < Y) {
      let j = i - 1;
      while (j > 0 && hav(L_[j], bas) >= 150 && hav(L_[j - 1], bas) < Y) j--;
      return { i: hav(L_[j], bas) < 150 ? j : i - 1, z: 0 };
    }
    if (d > yakinM()) {
      if (yakin) return null;
      continue;
    }
    yakin = 1;
    if (s > 300 && u < 2 * s) return b[2] > t0 ? null : { i: i - 1, z: Math.round(b[2] - (u / syHiz(b, L_[i + 1])) * 1000) };
  }
  return null;
}
/* Çıkıştan "Yola çık"a (b) basılan yere dek gidilen yol izde eksik mi: arka plan izinden bir kez alınır (230 izciOncesi). Daha konum
   yoksa null */
function syOncesiGerek(b) {
  // takip yolda devralındı: hareket saatini önceki yürüten yazdı, bu telefon belki öncü araçtaydı
  if (EV.some(e => e.k === 0 && e.t === 'gec' && e.ts < b - 60000)) return false;
  izYukle();
  const p = TR.l.find(p => p[2] > b - 60000);
  return p ? hav(p, noktaYeri(0)) >= Math.min(300, yakinM()) && !syGiderken(TR.l, b) : null;
}
// Arka plan izinin (P) "Yola çık"a (b) basılana dek bu intikale ait kısmı: çıkıştan ayrılıştan beri; önceki yolculuğun izi girmez
function syOnceki(P, b) {
  const L_ = syAyikla(izDuzenle(P)),
    g = syGiderken(L_, b);
  return g ? L_.slice(g.i).filter(p => p[2] <= b) : [];
}
/* Bu intikalin izi [enlem, boylam, zaman]: YÇN'den son ayrılıştan şimdiye. Daha önceki yolculuğun izi ve yanlış konumlar girmez.
   .yakin: iz çıkıştan başlıyor */
function syIz() {
  izYukle();
  const bas = noktaYeri(0),
    Y = Math.min(300, yakinM()),
    k0 = hareketK(),
    H = TR.l.filter(p => p[2] > 0);
  let t0 = syBasT();
  if (lastFix && lastFixT && (!H.length || lastFixT > H[H.length - 1][2])) H.push([lastFix[0], lastFix[1], lastFixT]);
  const L_ = syAyikla(H);
  let i0 = -1,
    z = 0;
  if (k0 && !k0.yk) {
    for (let i = L_.length - 1; i >= 0 && i0 < 0; i--) if (L_[i][2] <= k0.ts + 60000 && hav(L_[i], bas) < Y) i0 = i;
  } else if (L_.length) {
    // hareket saati bilinmiyor. j: "Yola çık"a basıldığında bulunulan yer
    let j = 0;
    const ilerle = () => {
      while (j + 1 < L_.length && L_[j + 1][2] <= t0 + 60000) j++;
    };
    ilerle();
    // orada mola ya da konaklama verildiyse hareket, onun bittiği andan sonradır: akşam arabayla yemeğe gidip dönmek hareket değildir (v260)
    const yer = L_[j],
      orada = e => !e.ll || hav(e.ll, bas) < 300 || hav(e.ll, yer) < 300;
    t0 = Math.max(t0, ...EV.map(e => (e.bit && molaSahte(e, k0) && orada(e) ? e.bit - 60000 : 0)));
    ilerle();
    const u = L_[j][2] <= t0 + 60000 ? hav(L_[j], bas) : 0,
      g = u >= Y && t0 === syBasT() ? syGiderken(L_, t0) : null;
    if (g) {
      // araç çıkıştan ayrıldıktan sonra basıldı: hareket, basılan değil ayrılınan andır (v260)
      i0 = g.i;
      z = g.z;
    } else if (u < yakinM()) {
      // çıkışta basıldı: ondan sonraki ilk ayrılış (önceki yakıt turu sayılmaz)
      const Yb = Math.max(Y, Math.min(yakinM(), u + 100));
      for (; j < L_.length; j++) {
        const d = hav(L_[j], bas);
        if (d < Yb) i0 = j;
        else if (i0 >= 0 && d > yakinM()) break;
      }
      z = t0;
    } else for (; j >= 0 && i0 < 0 && L_[j][2] > t0 - 4 * 3600e3; j--) if (hav(L_[j], bas) < Y) i0 = j; // yolda basıldı: önceki son ayrılış
  }
  if (i0 >= 0) {
    const s = L_[i0 + 1],
      I = [[bas[0], bas[1], Math.max(L_[i0][2], Math.min(z, s ? s[2] : z))]].concat(L_.slice(i0 + 1));
    I.yakin = 1;
    return I;
  }
  const b0 = k0 ? k0.ts - 60000 : t0;
  return L_.filter(p => p[2] >= b0);
}
// q'dan r'ye aracın hızı (m/sn; 5–30), bilinmiyorsa 10
const syHiz = (q, r) => (q && r && r[2] > q[2] ? Math.max(5, Math.min(30, (hav(q, r) / (r[2] - q[2])) * 1000)) : 10);
/* Çıkıştan hareket saati: aracın YÇN'nin 150 m çevresinden çıktığı an { ts, yk }. İz çıkıştan başlamıyorsa ("Yola çık"a yolda basıldı) yol
   kaydındaki (285) hareket saati; o da yoksa null */
function syKalkisSaati(I) {
  I = I || syIz();
  if (!I.yakin) return syKayittanKalkis();
  const bas = I[0],
    Y = Math.min(150, yakinM() / 2);
  let i = 1;
  while (i < I.length && hav(I[i], bas) < Y) i++;
  if (i >= I.length) return null;
  const q = I[i],
    d = hav(q, bas),
    ts = Math.round(Math.max(I[i - 1][2], q[2] - (Math.max(0, d - Y) / syHiz(q, I[i + 1])) * 1000));
  // konumsuz geçen aradan sonra uzakta görüldüyse ayrıldığı an kestirimdir: kesin yazılınca iz gelse de düzelmiyordu (v260)
  return { ts, yk: d > 3000 || (d > 1000 && ts - I[i - 1][2] > 180000) ? 1 : 0 };
}
// Yol kaydı (285) bu çıkıştan başlıyor ve "Yola çık"a dek durulmamışsa onun hareket saati { ts, yk: 0 }; değilse null
function syKayittanKalkis() {
  if (watchId == null && CS.izle) return null; // kayıt bu telefonundur, izlenen konvoyun değil
  const t = ykAyrildi(noktaYeri(0), 1500, syBasT());
  return t ? { ts: t, yk: 0 } : null;
}
/* Noktadan geçiş saati { ts, yk }: aracın noktanın güzergahtaki yerine en yakın olduğu an, iki konum arasında oranlanır. Aynı yerden iki kez
   geçilen yolda güzergah metresine yakın geçiş alınır. Araç oradan geçmediyse ya da daha yaklaşıyorsa null.
   Noktanın yakınında durulduysa oranlanmaz: dururken iz yazılmaz (150 m'de bir yazılır), duruş parçanın başının yanındadır. İlerideki nokta
   kalktıktan sonra geçilmiştir; duruş yerindeki noktanın saati tahmindir (yk) */
function syGecisSaati(k, I) {
  I = I || syIz();
  if (I.length < 2 || !R.length) return null;
  const P = pointAt(WPD[k]),
    A = [];
  let m = 0,
    en = 12000;
  for (let i = 1; i < I.length; i++) {
    const s = syParca(P, I[i - 1], I[i]),
      u = hav(I[i - 1], I[i]);
    A.push({ off: s.off, t: s.t, i, m: m + u * s.t });
    m += u;
    en = Math.min(en, s.off);
  }
  let x = null,
    g = null; // g: art arda gelen yakın parçaların en yakını
  const bak = () => {
    if (g && (!x || Math.abs(g.m - WPD[k]) < Math.abs(x.m - WPD[k]))) x = g;
    g = null;
  };
  for (const c of A)
    if (c.off > en + 300) bak();
    else if (!g || c.off < g.off) g = c;
  bak();
  if (!x || x.off >= 12000 || (x.i === I.length - 1 && x.t > 0.98 && x.off > 100)) return null;
  // iz noktadan sonra başlıyor ("Yola çık"a yolda basıldı): nokta izin ilk konumunda geçilmiş değildir, saat hareketten tahmin edilir (390)
  if (!I.yakin && x.i === 1 && x.t < 0.02 && x.off > 100) return null;
  const a = I[x.i - 1],
    b = I[x.i],
    u = hav(a, b),
    uzun = b[2] - a[2] > 180000,
    ara = u * x.t;
  if (uzun && u <= 3000) {
    const sonra = ara > 150 && x.i < I.length - 1,
      v = syHiz(b, I[x.i + 1]),
      ts = sonra ? Math.max(a[2], b[2] - ((u - ara) / v) * 1000) : Math.min(b[2], a[2] + (ara / v) * 1000);
    return { ts: Math.round(ts), yk: sonra && x.off <= 3000 ? 0 : 1 };
  }
  return { ts: Math.round(a[2] + (b[2] - a[2]) * x.t), yk: uzun || x.off > 3000 ? 1 : 0 };
}
// Noktanın saati izden; önceki ve sonraki noktaların yazılı saatleriyle çelişiyorsa ya da iz yetmiyorsa null
function sySaat(k, I) {
  try {
    const g = k === 0 ? syKalkisSaati(I) : syGecisSaati(k, I);
    if (!g || g.ts > Date.now() + 60000) return null;
    for (const e of EV)
      if ((e.t === 'gec' || e.t === 'var') && !e.yk && ((e.k < k && e.k > 0 && e.ts > g.ts + 60000) || (e.k > k && e.ts < g.ts - 60000)))
        return null;
    return g;
  } catch (_) {
    return null;
  }
}
/* Varış saati { ts, yk } izden: aracın varışın ya da şimdi durduğu yerin (tesisin iğneden uzaktaki otoparkı) 300 m içine son girdiği an,
   3 dakikadan eskiyse; değilse null (şimdi varıldı). Telefon kilitliyken varılmışsa iz park edilince biter: son iz noktasından park yerine
   gidiş süresi eklenir; arada iz yoksa uygulamanın açıldığı andır ve tahminidir (yk), iz sonradan gelirse düzeltilir (sySaatler) */
function syVarisSaati(I) {
  try {
    I = I || syIz();
    const son = R[R.length - 1],
      n = I.length - 1,
      P = I[n];
    if (n < 1 || hav(P, son) > Math.max(300, yakinM())) return null;
    let i = n;
    while (i > 0 && (hav(I[i - 1], son) <= 300 || hav(I[i - 1], P) <= 300)) i--;
    if (!i) return null;
    const a = I[i - 1],
      b = I[i],
      u = hav(a, b);
    let t = b[2];
    if (t - a[2] > 180000) {
      if (u > 3000) return { ts: t, yk: 1 };
      t = Math.round(a[2] + (u / syHiz(I[i - 2], a)) * 1000);
    }
    return P[2] - t > 180000 ? { ts: t, yk: 0 } : null;
  } catch (_) {
    return null;
  }
}
/* Bitişin çevresindeki yer (ll) bitiş mi: araç güzergahın bitişten uzak bir yerinin üstündeyse (bitişin yanından geçen otoyol; çıkışı birkaç km
   ileride) daha varmamıştır */
function syBitiste(ll) {
  const top = CUM[CUM.length - 1],
    r = projeSurekli(ll, top, 0, null, yakinM());
  return top - r.d < yakinM() || r.off > 60;
}
/* Bitişe varılıp sonra araçla başka yere gidilmiş mi (telefon ikisinde de kilitliydi; v260): izde, yolun yarısından sonra bitişin 300 m
   çevresinde 3 dakikadan (iğneden uzaktaki otoparkta: yakinM çevresinde 10 dakikadan) uzun kalınan ilk sefer { ts, yk: varış saati, cik: orada
   görülen son an }; yoksa null */
function syIzdeVaris() {
  try {
    const son = R[R.length - 1],
      yari = CUM[CUM.length - 1] / 2;
    izYukle();
    if (!TR.l.some(p => hav(p, son) < yakinM())) return null;
    const I = syIz();
    for (const [Y, sure] of [
      [300, 180000],
      [yakinM(), 600000]
    ])
      for (let i = 1, m = 0, b = 0; i < I.length; i++) {
        m += hav(I[i - 1], I[i]);
        if (hav(I[i], son) < Y && syBitiste(I[i])) b = b || (m > yari ? i : 0);
        else if (b && I[i][2] - I[b][2] > sure) {
          // orada kalınan süre, çıkılan ana dek: dururken iz yazılmaz
          const a = I[i - 1],
            g = syVarisSaati(I.slice(0, i).concat([[a[0], a[1], I[i][2]]]));
          return { ts: g ? g.ts : I[b][2], yk: g ? g.yk : 0, cik: a[2] };
        } else b = 0;
      }
  } catch (_) {}
  return null;
}
/* Telefon kilitliyken bitişe varılmış, sonra araçla başka yere gidilmiş (sürücü evine; uygulama orada açıldı): intikal bitişte, izdeki saatte
   bitmiştir (v260). Önceden varış hiç yazılmıyor, güzergah o başka yola uyarlanıyor, kalan yol ona göre sürüyordu. Gidilen öbür yol güzergaha,
   ize, rapora girmez; takip hemen kapanır. true: kapandı */
function syGecmisVaris() {
  const son = R[R.length - 1],
    k = last(),
    g = varisVar() || hav(lastFix, son) < Math.max(1500, yakinM()) ? null : syIzdeVaris();
  if (!g) return false;
  SY.bek = SY.don = 0;
  bitiseKoy(g.cik);
  for (let i = 0; i < k; i++)
    if (!gecilen.has(i)) {
      gecilen.add(i);
      const x = sySaat(i) || gecisZamani(i, prog, g.ts);
      logEv(i, 'gec', Math.min(x.ts, g.ts), x.yk);
    }
  varisYaz(g);
  takipBitir();
  return true;
}
// Varış anı { ts, yk }: izden; şimdi varıldıysa son konumun (varışın yakınında durulduysa duruşun başladığı) an
const syVaris = () => syVarisSaati() || { ts: CS.durT && CUM[CUM.length - 1] - prog >= 300 ? CS.durT : lastFixT || Date.now(), yk: 0 };
// Mola yerinden (ll) t0'dan sonra kalkılan an izden: 150 m çevresinden son çıkış; iz yetmiyorsa 0
function syKalkti(ll, t0) {
  try {
    izYukle();
    const L_ = TR.l.filter(p => p[2] >= t0);
    let i = L_.length - 1;
    while (i >= 0 && hav(L_[i], ll) > 150) i--;
    const q = L_[i + 1],
      d = q ? hav(q, ll) : Infinity;
    if (d > 3000) return 0;
    return Math.round(Math.max(i < 0 ? t0 : L_[i][2], q[2] - ((d - 150) / syHiz(q, L_[i + 2])) * 1000));
  } catch (_) {
    return 0;
  }
}
// Kesin yazılmış geçiş saati yanlış mı: iz, noktadan başka saatte (g) geçildiğini ve yazılan saatte 3 km'den uzakta olunduğunu gösteriyor.
// Bu telefonun bu yolculukta yazdığı saatlere bakılır; v254'ten önce elle yazılan saat (el yok) tam dakikadır, değişmez
function syYanlisSaat(e, g, I) {
  if (g.yk || Math.abs(g.ts - e.ts) < 120000 || e.ts < syBasT() || e.ts % 60000 === 0) return false;
  const i = I.findIndex(p => p[2] >= e.ts),
    a = I[i - 1],
    b = I[i];
  if (!a || !b || (b[2] - a[2] > 180000 && hav(a, b) > 3000)) return false;
  const t = (e.ts - a[2]) / Math.max(1, b[2] - a[2]);
  return hav([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], pointAt(WPD[e.k])) > 3000;
}
// Olayın saatini izden düzeltir; değiştiyse true
function sySaatDuzelt(e, I) {
  if (e.el || (e.k === 0 && !e.yk && !I.yakin)) return false;
  if (e.t === 'var' && e.k === last() && e.yk) {
    const v = syVarisSaati(I);
    if (!v || v.yk || v.ts >= e.ts) return false;
    e.ts = v.ts;
    delete e.yk;
    return true;
  }
  if (e.t !== 'gec' || e.k >= last()) return false;
  const g = sySaat(e.k, I);
  if (!g) return false;
  if (e.k > 0 && !e.yk) {
    if (!syYanlisSaat(e, g, I)) return false;
  } else if (g.yk ? !e.yk || Math.abs(g.ts - e.ts) < 1000 : !e.yk && (Math.abs(g.ts - e.ts) < 120000 || g.ts > e.ts)) return false;
  e.ts = g.ts;
  if (!g.yk) delete e.yk;
  // yol farkının kaydı bu intikalindir (syYon ayrılışı hareketle karşılaştırır)
  const f = e.k === 0 && (syKayit() || {})[yon];
  if (f && +f.t < e.ts) f.t = e.ts;
  return true;
}
/* Saatler izden düzeltilir (arka plan izi sonradan geldi, noktalar gidilen yola alındı): tahmini yazılmış saatler (yk), geç yazılmış hareket
   saati ve izin yalanladığı geçiş saatleri (v253'e dek geçiş, başka yoldan gidilirken de planlanan çizgideki ilerlemeden yazılıyordu:
   onlarca dakika şaşıyordu). Elle yazılan saat (el) değişmez; kesin yazılmış hareket saatini yalnız çıkıştan başlayan iz düzeltir */
function sySaatler() {
  if (watchId == null || !EV.length || !R.length) return;
  const I = syIz();
  let n = 0;
  // bir noktanın yanlış saati komşusunun düzelmesini engelleyebilir (sySaat): değişiklik bitene dek
  for (let t = 0; t < 4; t++) {
    const m = EV.filter(e => sySaatDuzelt(e, I)).length;
    n += m;
    if (!m) break;
  }
  if (!n) return;
  maddeTazele();
  saveProg();
  render(false);
  yayinla(true);
}
/* Uzun süre konum gelmedi (telefon kilitliydi ya da uygulama kapalıydı; t: yeni konumun saati): arka plan izi hemen okunur. Geçişler ve
   varış, iz okunup güzergah gidilen yola uyarlanana dek (syDonusBak; en çok 1 dk) yazılmaz: saatleri ve komutana giden bildirim baştan
   doğru olsun. Arka plan konumu çalışıyorsa 3 dakikalık arada da öyledir (v260: bildirimde 09.34, notta 09.33 yazıyordu) */
function syBosluk(t) {
  const o = CS.oncekiFix ? CS.oncekiFix.t : +(store.get('it_sonFix') || {}).t;
  if (!o || t - o < (izciCalisiyor() ? 180000 : 600000) || varisVar()) return;
  SY.bosT = Date.now();
  SY.bek = 1;
  syIzOku();
}
const syIzBekle = () => !!SY.bek && Date.now() - SY.bosT < (SY.yuk ? 60000 : 45000);
// Telefon az önce açıldı: gidilen yol varışın dibinde de işlenir
const syAcilis = () => !!SY.bosT && Date.now() - SY.bosT < 90000;
function syIzOku() {
  if (SY.izIs) return;
  SY.izIs = 1;
  izciOku().finally(() => (SY.izIs = 0));
}
/* Hareket: araç çıkışın yanındaydı, şimdi yakinM()'den uzakta (iki iyi konum). Önceden yalnız planlanan çizgide 1,5 km ilerleyince
   yazılıyordu: çizgi başka yöne gidiyorsa (araç otoyola çıkıyor) hareket saati geç yazılıyor, YKN geçişleri de onu bekliyordu */
function syKalkis() {
  try {
    if (!syIzBekle()) syKalkisBak();
  } catch (_) {}
}
// iz: arka plan izi yeni okundu (telefon kilitliydi): ikinci konum beklenmez
function syKalkisBak(iz) {
  if (watchId == null || !lastFix || !R.length || gecilen.size || yolMola() || varisVar()) return;
  const acc = CS.canliFix ? CS.canliFix.acc : CS.acc || 999,
    d = hav(lastFix, noktaYeri(0)),
    Y = yakinM();
  if (d < Math.min(500, Y)) {
    SY.yan = lastFixT;
    SY.uz = 0;
    return;
  }
  if (acc > 100 || d < Y + acc) return;
  if (!SY.uz) SY.uz = lastFixT;
  if ((!iz && lastFixT - SY.uz < 3000) || (!SY.yan && !syIz().yakin && !syKayittanKalkis())) return;
  const g = sySaat(0) || gecisZamani(0, prog, lastFixT);
  if (g.yk && syIzGerek()) return;
  gecilen.add(0);
  logEv(0, 'gec', g.ts, g.yk);
}
/* Hareket saati kestirilecek (telefon çıkışta kilitlenip yolda açıldı), oysa arka plan konumu çalışıyor: önce iz okunur, en çok 30 sn
   beklenir. Konvoya "saat 08.56’da hareket edildi" gidip notta 08.47 yazıyordu (v260) */
function syIzGerek() {
  const an = Date.now();
  if (SY.iz && !izciCalisiyor()) return false; // SY.iz yoksa uygulama yeni açıldı: çalışıp çalışmadığı ilk okumada belli olur
  SY.kalT = SY.kalT || an;
  if (SY.iz > SY.kalT - 5000 || an - SY.kalT > 30000) return false;
  if (!(an - SY.izD < 3000)) syIzOku(); // çekim yokken saniyede bir istenmez
  return true;
}

// ---- Yol isteği ----
// Telefondaki yol ağı daha önce indi mi (460 yolAgiIndir boştayken indirir; yol sorulduğu anda 12 MB indirilmez)
async function syAgVar() {
  try {
    return !!(await caches.match(new URL(TR_TABAN + YA_DOSYA, location.href).href, { ignoreSearch: true }));
  } catch (_) {
    return false;
  }
}
/* P noktalarından geçen karayolu: { g: çizgi, d: m, s: sn, v: hızları (050), m: dönüşleri (512) }; alınamazsa null. s: { hd: aracın gidiş yönü (bölünmüş yolda karşı yakaya
   oturan konum, yolu bir sonraki kavşağa gidip dönmüş gösterir: onlarca km fark), hv: ara noktaların, he: son noktanın gidiş yönü, kisa:
   çizgi istenmez, agsiz: servis yanıt vermezse telefondaki ağ kullanılmaz }. Güvenli modda istek gitmez, yol telefondaki ağdan
   hesaplanır (515) */
async function syYolIste(P, s) {
  s = s || {};
  const al = j => {
    const y = j && j.routes && j.routes[0];
    if (!y || !(y.distance >= 0)) return null;
    const g = ygCizgi(y);
    return s.kisa || (g && g.length > 1) ? { g, d: y.distance, s: y.duration, v: yolHizlari(y), m: s.kisa ? null : ygOku(y) } : null;
  };
  if (navigator.onLine !== false && (s.agsiz ? !GUV : await yolServisVar())) {
    const yaz_ = (h, g) => (h == null || !isFinite(h) ? '' : (Math.round(h) % 360) + ',' + g),
      hv = s.hv || [],
      yon_ = [yaz_(s.hd, 60)].concat(
        P.slice(1, -1).map((p, i) => yaz_(hv[i], 45)),
        [yaz_(s.he, 60)]
      ),
      u =
        'https://router.project-osrm.org/route/v1/driving/' +
        P.map(p => (+p[1]).toFixed(6) + ',' + (+p[0]).toFixed(6)).join(';') +
        '?overview=' +
        (s.kisa ? 'false' : 'full&geometries=polyline&steps=true');
    for (const y of yon_.some(Boolean) ? ['&bearings=' + yon_.join(';'), ''] : [''])
      try {
        const o = al(await gzrGetir(u + y, 15000));
        if (o) return o;
      } catch (e) {
        if (yolServisSustu(e)) break; // o yönde yol yoksa yönsüz denenir; bağlantı yoksa, servis susuyorsa denenmez
      }
  }
  if (!GUV && (s.agsiz || !(await syAgVar()))) return null;
  try {
    const Y = [s.hd].concat(
      P.slice(1, -1).map((p, i) => (s.hv || [])[i]),
      [s.he]
    );
    return al(await yaYol(P, { ham: 1, yon: Y.map(h => (h == null || !isFinite(h) ? null : +h)) }));
  } catch (_) {
    return null;
  }
}
// Aracın gidiş yönü (derece): giderken telefonun bildirdiği, dururken geldiği son 60 metreden uzun parçanınki; bilinmiyorsa null
function syGidis() {
  if (!lastFix) return null;
  if (speed > 4 && YO.yon != null) return YO.yon;
  const L_ = TR.l || [];
  for (let i = L_.length - 1; i >= 0 && i > L_.length - 8; i--) {
    const d = hav(L_[i], lastFix);
    if (d > 2000) break;
    if (d > 60) return rotaAcisi(L_[i], lastFix);
  }
  return null;
}

// ---- Kayıtlar ----
// Bu telefonda yürütülen intikalin gidilen yolu (it_gyB); yoksa null
function syB() {
  if (SY.B === undefined) {
    const b = store.get('it_gyB');
    SY.B = b && typeof b === 'object' && Array.isArray(b.K) && Array.isArray(b.L) ? b : null;
  }
  return SY.B;
}
// i. bacağın (a → b, güzergahın nokta sırasıyla) gidilen yoldaki çizgisi (050 rotaHizli, bacakGetir); yoksa null
function syBacak(a, b, i) {
  const B = syB();
  if (!B || B.y !== yon) return null;
  const k = bacakAnah(a, b),
    g = B.L[B.K[i] === k ? i : B.K.indexOf(k)];
  return Array.isArray(g) && g.length > 1 ? g : null;
}
// O bacağın yol hızları (050 yolHizlari); bilinmiyorsa null
function syBacakHizi(a, b, i) {
  const B = syBacak(a, b, i) && syB(),
    k = bacakAnah(a, b);
  return (B && B.V && B.V[B.K[i] === k ? i : B.K.indexOf(k)]) || null;
}
// Notta taşınan kayıt; yoksa null
function syKayit() {
  const g = CFG && CFG.n && CFG.n.gy;
  return g && typeof g === 'object' && !Array.isArray(g) ? g : null;
}
// Bu intikalin hareket saati; hareket yazılmadıysa 0
const syHareket = () => +(hareketK() || {}).ts || 0;
// Bu yönün kaydı { m, y, t, k }; planlanan yoldan ayrılınmadıysa ya da kayıt önceki intikalden kaldıysa (hareketten önce) null
function syYon() {
  const g = syKayit(),
    k = g && g[yon],
    h = syHareket();
  return k && typeof k === 'object' && +k.m > 0 && +k.y > 0 && h && +k.t >= h - 60000 ? k : null;
}
const syNo = ll => (+ll[0]).toFixed(4) + ',' + (+ll[1]).toFixed(4);
// Yeni yola alınmış noktalar: { "<yeni yer>": [asıl enlem, boylam, ad, açıklama, yön] }. s: başka telefondan gelen kayıt (yoksa bugünkü)
function syYerler(s) {
  s = String((s == null ? (syKayit() || {}).P : s) || '');
  if (s !== SY.Ps) {
    SY.Ps = s;
    SY.Pn = {};
    try {
      SY.Pn = JSON.parse(s) || {};
    } catch (_) {}
  }
  return SY.Pn;
}
// Yerdeki nokta yeni yola alınmışsa kaydı (başka telefondan gelen kayıt denetlenir); değilse null
function syTasinan(ll) {
  const a = syYerler()[syNo(ll)];
  return Array.isArray(a) && Math.abs(+a[0]) <= 90 && Math.abs(+a[1]) <= 180 && hav(ll, [+a[0], +a[1]]) < 150000 ? a : null;
}
// Noktanın planda ilk konduğu yer, adı ve açıklaması (yeni yola alınmamışsa kendisi). Yeni yerinde elle verilen ad kalır
function syAsil(p) {
  const ll = [+p[4], +p[5]],
    a = syTasinan(ll);
  if (!a) return { ll, ad: p[2], ac: p[3] };
  const yer = [+a[0], +a[1]],
    ad0 = String(a[2] || '').slice(0, 160);
  return p[2] === ad0 || p[2] === ilceAdi(ll, 25000)
    ? { ll: yer, ad: ad0, ac: String(a[3] || '').slice(0, 400) }
    : { ll: yer, ad: p[2], ac: p[3] };
}
// Yeni yola alınmış noktada yolun yönü (derece, plan yönünde); alınmamışsa null
function syYonu(ll) {
  const a = syTasinan(ll);
  return a && a[4] != null && isFinite(+a[4]) ? ((Math.round(+a[4]) % 360) + 360) % 360 : null;
}
// Yürürlükteki yol biçimi: yola çıkarken seçilen yolunki (394), yoksa nottaki (gy.Y); o da yoksa ''
const syBicim = () => {
  const s = scBicim();
  return s == null ? String((syKayit() || {}).Y || '') : s;
};
const syBacakNo = (a, b) => syNo(a) + ';' + syNo(b);
// a → b bacağının (güzergahın nokta sırasıyla) geçirileceği yerler [[enlem, boylam, yön]] (başka telefondan gelen kayıt denetlenir); yoksa []
function syAra(a, b) {
  const s = syBicim();
  if (s !== SY.Ys) {
    SY.Ys = s;
    SY.Yn = {};
    try {
      SY.Yn = JSON.parse(s) || {};
    } catch (_) {}
  }
  const V = SY.Yn[syBacakNo(a, b)];
  return Array.isArray(V)
    ? V.filter(v => Array.isArray(v) && v.length > 2 && v.every(x => typeof x === 'number' && isFinite(x)))
        .map(v => [v[0], v[1], ((Math.round(v[2]) % 360) + 360) % 360])
        .filter(v => Math.min(hav(v, a), hav(v, b)) < 1000000)
        .slice(0, 20)
    : [];
}
/* Başka telefondan gelen güzergahta (o: { pts, n }) değişen noktaların (F: sıra numaraları) hepsi gidilen yola mı alınmış: yeni yeri gelen
   kayıtta ya da eski yeri bugünkü kayıtta (nokta asıl yerine döndü). Uçlar değiştiyse değil */
function syUyarlandi(o, F) {
  const yer = p => syNo([p[4], p[5]]),
    g = o.n && o.n.gy;
  if (!g || typeof g !== 'object' || !F.length || F.some(i => i === 0 || i === o.pts.length - 1)) return false;
  const eski = syYerler(),
    yeni = syYerler(g.P || '');
  return F.every(i => yeni[yer(o.pts[i])] || eski[yer(PTS[i])]);
}
/* Güzergah yolda ilk kez değişmeden önce planlanan yolun uzunluğu ve çizgisi saklanır (araç başka yola girdi ya da güzergah elle
   değiştirildi). t: planlanan yoldan ayrılış anı */
function syPlanYaz(t) {
  const n = (CFG.n = CFG.n || {}),
    g = (n.gy = syKayit() || {}),
    h = syHareket(),
    B = syB(),
    bu = B && B.y === yon && +B.m > 0 && +B.t >= h - 60000 ? B : null,
    top = Math.round(CUM[CUM.length - 1] || 0);
  if (!syYon()) g[yon] = bu ? { m: bu.m, y: top, t: bu.t } : { m: top, y: top, t: Math.max(h, t || Date.now()) };
  if (bu) return;
  SY.B = { y: yon, K: [], L: [], pl: cizgiSade(R, 25).map(sy5), m: g[yon].m, t: g[yon].t };
  kayitYaz('it_gyB', SY.B);
}
const sy5 = p => [+(+p[0]).toFixed(5), +(+p[1]).toFixed(5)];
// Kayıt değişti: nottaki madde tazelenir, kayıt notla birlikte bütün telefonlara gider
function syNotYaz() {
  try {
    maddeTazele();
  } catch (_) {}
  nbDegisti();
}
// Kendiliğinden değişen güzergahı bildirir; yolda art arda değişirse en çok 10 dakikada bir
function syBildir(t) {
  if (Date.now() - SY.toastT < 600000) return;
  SY.toastT = Date.now();
  toast(t);
}
// Bellekteki durum bırakılır (yeni intikal)
function syDurumSil() {
  Object.assign(SY, {
    t: 0,
    sonra: 0,
    hata: 0,
    yan: 0,
    uz: 0,
    PD: null,
    son: 0,
    tek: 0,
    sart: {},
    dis: null,
    bit: 0,
    toastT: 0,
    ek: 0,
    bosT: 0,
    bek: 0,
    don: 0,
    hab: null,
    bic: null,
    bicT: 0,
    at: null,
    atl: 0
  });
}
// Gidilen yol da bırakılır. true: gidilen yol vardı
function syBirak() {
  syDurumSil();
  const v = !!syB();
  SY.B = null;
  store.del('it_gyB');
  return v;
}
/* Yeni intikal (050 intikalSifirla): bu yönün kaydı ve gidilen yolu silinir. Noktalar bulundukları yolda kalır, asıl yerleri (P) saklanır:
   sonraki intikalde eski yoldan gidilirse oraya dönerler. Çizgi taze yolla yenilenir */
function sySifirla(yonler) {
  const g = syKayit(),
    B = syB();
  if (g && yonler.some(y => g[y])) {
    yonler.forEach(y => delete g[y]);
    scYaz(1); // gidilen yolun biçimi gider, seçilen yol (394) kalır
    if (!Object.keys(g).length) delete CFG.n.gy;
    store.set('it_cfg', CFG);
    SY.yaz = 1; // öbür telefonlar da bıraksın: yeni intikal başlayınca gider (syBicimSil)
  }
  syDurumSil();
  if ((!B || yonler.includes(B.y)) && syBirak()) setTimeout(syTazeYol, 0);
  else setTimeout(syBicimGeldi, 0);
}
// Gidilen yolun (GPS izi) yerine noktalar arasının taze yolu; alınamazsa eldeki çizgi kalır
async function syTazeYol() {
  try {
    const imza = JSON.stringify(rotaNoktalari()) + syBicim(),
      R0 = R,
      r = await getRoute();
    if (r.src !== 'yol' || R !== R0 || JSON.stringify(rotaNoktalari()) + syBicim() !== imza || gecilen.has(0) || syB()) return;
    saveProg();
    ROUTE = r;
    RC.hat = '';
    RC.ikon = [];
    setupYon(true);
    render(false);
  } catch (_) {}
}

// ---- Gidilen yol ve buradan sonrası ----
// Yerin çizgiye uzaklığı (m)
function syUzak(G, p) {
  let en = Infinity;
  for (let i = 1; i < G.length; i++) en = Math.min(en, syParca(p, G[i - 1], G[i]).off);
  return en;
}
// Çizgiye nokta ekler; 3 metreden yakın ardışık nokta atlanır
function syEkle(G, Q) {
  for (const p of Q) {
    const s = G[G.length - 1];
    if (!s || hav(s, p) > 3) G.push([+p[0], +p[1]]);
  }
}
/* YÇN'den aracın yerine gidilen yol: { G: çizgi, r: güzergahtan son ayrılınan metre }. İz güzergahı izlediği yerde güzergahın kendisi,
   ayrıldığı yerde izin kendisidir (duruştaki konum oynaması yol sayılmaz). Konumsuz kalınan boşluk, iki ucu da güzergahtaysa güzergahtan,
   değilse yol tarifinden doldurulur */
async function syGidilen(I, D) {
  const P = I.yakin ? I : [D.G[0]].concat(I),
    dolgu = new Map(),
    bos = [];
  for (let i = 1; i < P.length; i++) {
    const u = hav(P[i - 1], P[i]);
    if (u <= 2000) continue;
    const K = syKollar(D, P[i], SYK.esik);
    let en = null;
    for (const x of syKollar(D, P[i - 1], SYK.esik))
      for (const y of K) {
        const m = y.d - x.d;
        if (m > 0 && m < u * 2.2 + 5000 && (!en || m < en.m)) en = { m, a: x.d, b: y.d };
      }
    if (en) dolgu.set(i, syDilim(D.G, D.C, en.a, en.b));
    else bos.push({ i, u });
  }
  bos.sort((x, y) => y.u - x.u);
  await Promise.all(
    bos.slice(0, 3).map(async b => {
      const yon_ = (i, j) => (P[i] && P[j] && hav(P[i], P[j]) > 60 && hav(P[i], P[j]) < 2000 ? rotaAcisi(P[i], P[j]) : null),
        y = await syYolIste([P[b.i - 1], P[b.i]], {
          hd: yon_(b.i - 2, b.i - 1),
          he: b.i === P.length - 1 ? syGidis() : yon_(b.i, b.i + 1)
        });
      if (y && y.d < b.u * 2.5 + 5000) dolgu.set(b.i, y.g);
    })
  );
  const A = [],
    G = [];
  P.forEach((p, i) => syEkle(A, (dolgu.get(i) || []).concat([p])));
  if (A.length < 2) return null;
  const AC = syBoy(A),
    top = AC[AC.length - 1];
  let a = 0,
    r = 0;
  const ara = (a1, r1, son) => {
    const iz = syDilim(A, AC, a, a1);
    r1 = Math.max(r, r1);
    syEkle(
      G,
      !son && r1 - r <= 500 && iz.every(p => syKollar(D, p, SYK.esik).some(k => k.d > r - 600 && k.d < r1 + 600))
        ? syDilim(D.G, D.C, r, r1)
        : cizgiSade(iz, 5)
    );
  };
  for (const z of syOrtak(A, AC, D, 0, 1200)) {
    ara(z.a0, z.r0);
    r = Math.max(r, z.r0);
    syEkle(G, syDilim(D.G, D.C, r, Math.max(r, z.r1)));
    a = z.a1;
    r = Math.max(r, z.r1);
  }
  ara(top, r, 1);
  return { G, r };
}
// d metresindeki yere aynı yoldan girilip çıkılıyorsa (çıkmaz sapak: birlik, tesis) sapağın boyu (m)
function sySapak(D, d) {
  const top = D.C[D.C.length - 1];
  let x = 0;
  while (x < 20000 && d - x - 500 > 0 && d + x + 500 < top) {
    const p = syYer(D.G, D.C, d + x + 200);
    let yakin = false;
    for (let j = -300; j <= 300 && !yakin; j += 50) yakin = hav(p, syYer(D.G, D.C, d - x - 200 + j)) < 80;
    if (!yakin) break;
    x += 200;
  }
  return x;
}
/* Aracın planlanan yoldaki hizası (m): güzergahın r metresinden sonraki en yakın yeri. Yanından geçilen nokta, araç oradan yarım saat önce
   başka yoldan geçtiyse (telefon kilitliydi) artık gidilecek yer değildir. Aynı yerden iki kez geçen güzergahta ilk kol alınır */
function syHiza(D, ll, r) {
  const top = D.C[D.C.length - 1],
    P = [];
  let en = Infinity;
  for (let d = Math.min(r, top); ; d = Math.min(top, d + 500)) {
    const u = hav(ll, syYer(D.G, D.C, d));
    P.push([d, u]);
    en = Math.min(en, u);
    if (d >= top) break;
  }
  let i = P.findIndex(p => p[1] <= en * 1.3 + 500);
  while (i + 1 < P.length && P[i + 1][1] <= P[i][1]) i++;
  return P[i][0];
}
// Araç bilerek seçilmiş noktaya en yakın olduğu yerden (G: gidilen yol) 10 km uzaklaştı mı: oraya gitmiyor, yol artık ondan geçirilmez
function syBirakildi(k, G) {
  const a = ORD[k] + ':' + syNo(PTS[ORD[k]].slice(4, 6)),
    u = hav(lastFix, pointAt(WPD[k])),
    s = SY.sart[a] || (SY.sart[a] = { en: u, x: 0 });
  s.en = Math.min(s.en, u, syUzak(G, pointAt(WPD[k])));
  if (u > s.en + 10000) s.x = 1;
  return s.x;
}
/* Yeni yolun (A) güzergahtan ayrı gittiği b bölümünde bilerek gidilen nokta var mı, daha yanından geçilmemişler arasında (h: aracın hizası,
   G: gidilen yol): gece kalınacak yer (252; v259'da otoyola sapınca konaklama işareti de otoyola taşınıyor, kalan yol ve varış o ilçeye
   uğramadan hesaplanıyordu), uzun bir çıkmaz sapağın ucu ya da yeni yolun çok uzağında kalan ve oraya gitmenin yolu belirgin uzattığı yer
   (başladığı yere dönen güzergahın durakları). Eski yolun ilçe merkezleri böyle değildir: plan yolu otoyoldan uzun olsa da otoyol onların
   10-15 km yanından geçer. Kendiliğinden yeni yola alınmış nokta da sayılmaz. Varsa yol ondan geçirilir { k, r, ll }; yoksa null */
function sySart(b, A, AC, V, D, h, G) {
  let ilk = 1; // bırakıldı mı diye yalnız sıradakine bakılır: tur güzergahında sonraki duraktan önce uzaklaşılır
  const r0 = Math.max(b.r0, h),
    top = D.C[D.C.length - 1],
    a = b.a1 - b.a0,
    uzar = b.r1 - r0 > 1.3 * a + 5000,
    uzak = Math.max(Math.min(15000, 0.15 * top), 0.3 * a),
    sapak = Math.max(1000, Math.min(4000, 0.1 * top));
  let Q = null,
    en = null;
  for (let k = 1; k < last(); k++) {
    if (WPD[k] <= r0 || WPD[k] >= b.r1 || st(k) === 'gec' || V.some(v => v.k === k)) continue;
    const gece = konakNoktasi(k) && !konaklandi(k, yolaDevam() + etaKalan(k));
    if (!gece && syTasinan(PTS[ORD[k]].slice(4, 6))) continue;
    const s = gece || sySapak(D, WPD[k]) >= sapak;
    if (!s && !uzar) continue;
    const ll = pointAt(WPD[k]),
      u = syUzak((Q = Q || syDilim(A, AC, b.a0, b.a1)), ll);
    if (u <= (s ? 1000 : uzak) || (ilk && syBirakildi(k, G))) continue;
    ilk = 0;
    if (!en || u > en.u) en = { k, u, r: WPD[k], ll };
  }
  return en;
}
/* Buradan (ll) varışa giden yol: { A: çizgi, d: m, s: sn, m: dönüşleri, AC, top, Z: güzergahın gid.r metresinden sonrasıyla ortak bölümleri };
   alınamazsa null. gid: gidilen yol (syGidilen). kalan: yalnız kalan yol soruluyor (kisa yeter: güzergahın kalanı da bu kadarsa bakılacak
   durak yok) */
async function syDogrudan(ll, hd, gid, D, kalan) {
  const rTop = D.C[D.C.length - 1],
    son = D.G[D.G.length - 1],
    r0 = gid.r;
  let V = [],
    hz = 0;
  for (let t = 0; ; t++) {
    const y = await syYolIste([ll].concat(V.map(v => v.ll)).concat([son]), { hd });
    if (!y || R !== D.G) return null;
    if (kalan && rTop - r0 - y.d < 3000) return { A: y.g, d: y.d, s: y.s, m: y.m };
    hz = hz || syHiza(D, ll, r0);
    const AC = syBoy(y.g),
      top = AC[AC.length - 1],
      Z = syOrtak(y.g, AC, D, r0, 1200),
      ek =
        t < 5
          ? syAyri(Z, top, r0, rTop)
              .map(b => sySart(b, y.g, AC, V, D, hz, gid.G))
              .filter(Boolean)
          : [];
    if (!ek.length) return { A: y.g, d: y.d, s: y.s, v: y.v, m: y.m, AC, top, Z };
    V = V.concat(ek).sort((a, b) => a.r - b.r);
  }
}

/* T izinin D çizgisinde, onunla aynı yönde giden payı (0–1); son noktası çizgide değilse 0 */
function syPay(D, T) {
  const C = syBoy(T),
    top = C[C.length - 1];
  let n = 0,
    v = 0;
  if (T.length < 2 || top < 100) return 0;
  for (let s = top; s >= 0; s -= 250) {
    const y = syAci(T, C, s),
      o = syKollar(D, syYer(T, C, s), SYK.cizgi).some(k => syAciFark(k.y, y) < 50);
    if (!n && !o) return 0;
    n++;
    if (o) v++;
  }
  return v / n;
}
/* Araç, noktaların asıl yerlerinden geçen yola (ilk plan) dönmüşse güzergahın kalanı o yoldur: { D: yolun dizini, d: oradaki metre };
   değilse null. T: çizgiden ayrıldıktan sonraki iz; çoğu o yolda olmalıdır (otoyol eski yolun yer yer dibinden geçer). Yol, telefonda saklı
   bacaklardan kurulur (eksik bacaktan sonrası) */
function syAsilYer(T) {
  const D = syAsilYol();
  if (!D || syPay(D, T) < 0.7) return null;
  const C = syBoy(T),
    y = syAci(T, C, C[C.length - 1]),
    K = syKollar(D, T[T.length - 1], SYK.cizgi).filter(k => syAciFark(k.y, y) < 50);
  return K.length ? { D, d: K.reduce((a, b) => (b.off < a.off ? b : a)).d } : null;
}
// Noktaların asıl yerlerinden (yol seçildiyse o yoldan, 394) geçen yolun dizini; bacakları telefonda yoksa null
function syAsilYol() {
  const A = PTS.map(p => syAsil(p).ll),
    sec = (syKayit() || {}).S || '',
    imza = A.map(syNo).join(';') + yon + sec;
  if (!SY.AY || SY.AY.imza !== imza) {
    let G = [];
    const n = A.length - 1,
      Y = scYerleri(A, sec, yon === 'D'); // yola çıkarken seçilen yol (394)
    for (let j = 0; j < n; j++) {
      const i = yon === 'G' ? n - 1 - j : j, // varıştan geriye: ilk eksik bacakta kalır
        k = bacakAnah(A[i], A[i + 1]) + Y[i].map(v => '~' + syNo(v)).join(''),
        g = (yon === 'D' && store.get(k + '<')) || store.get(k);
      if (!Array.isArray(g) || g.length < 2) break;
      G = yon === 'G' ? g.concat(G) : g.slice().reverse().concat(G);
    }
    SY.AY = { imza, D: G.length > 1 ? syDizin(G) : null };
  }
  return SY.AY.D;
}
// Çıkıştan varışa en kısa yol (dizin); bir kez istenir, alınamazsa null
const syUclar = () => syNo(noktaYeri(0)) + ';' + syNo(noktaYeri(last()));
async function syEnKisa() {
  const u = syUclar();
  if (!SY.DG || SY.DG.u !== u) {
    // yol seçildiyse (394) servis susunca da bilinmelidir: seçilen yol bırakıldı sanılmasın
    const y = await syYolIste([noktaYeri(0), noktaYeri(last())], { agsiz: (syKayit() || {}).S ? 0 : 1 });
    if (!y) return null;
    SY.DG = { u, g: y.g };
  }
  return (SY.DG.D = SY.DG.D || syDizin(SY.DG.g));
}
/* Araç en kısa yol dururken planın yolunu mu seçiyor: planın en kısa yoldan ayrı gittiği yerlerde, son 100 km'de en az 5 km planın yolundan
   gitmişse evet. Çevre yoluna sapınca plana dönecek sayılır; dönmediyse (SY.ek'ten sonra yeni kanıt yok) ya da en kısa yola çıktıysa hayır.
   Yola çıkarken yol seçildiyse (sc, 394) kanıt aranmaz, en kısa yola çıkmamış olması yeter: yemek molasında ilçenin içinde dolaşan aracın yolu
   ikinci bakışta en kısa yola kayıyordu. G: gidilen yol, T: çizgiden ayrıldıktan sonraki iz, D: güzergahın dizini */
async function syPlanci(G, T, D, sc) {
  const K = await syEnKisa();
  if (!K || syPay(K, T) > 0.5) return false;
  if (sc) return true;
  const B = syB(),
    pl = B && B.y === yon && Array.isArray(B.pl) && B.pl.length > 1 ? B.pl : null,
    P = pl ? (SY.PD && SY.PD.G === pl ? SY.PD : (SY.PD = syDizin(pl))) : D,
    C = syBoy(G),
    top = C[C.length - 1];
  let m = 0;
  for (let s = top; s > SY.ek && s > top - 100000 && m < SYK.kanit; s -= 250) {
    const p = syYer(G, C, s);
    if (syKollar(P, p, SYK.cizgi).length && !syKollar(K, p, SYK.esik).length) m += 250;
  }
  return m >= SYK.kanit;
}

// ---- Ara noktaların yeni yoldaki yeri ----
// p'nin S çizgisinin a–b metreleri arasındaki en yakın yeri { s, ll, off }
function syYakin(S, C, p, a, b) {
  const bas = syYer(S, C, a);
  let en = { s: a, ll: bas, off: hav(p, bas) };
  for (let i = sySira(C, a); i < S.length - 1 && C[i] <= b; i++) {
    const q = syParca(p, S[i], S[i + 1]);
    if (q.off >= en.off) continue;
    const s = Math.max(a, Math.min(b, C[i] + q.t * (C[i + 1] - C[i]))),
      ll = syYer(S, C, s),
      off = hav(p, ll);
    if (off < en.off) en = { s, ll, off };
  }
  return en;
}
/* Noktaları yeni çizgiye dağıtır: her ara nokta ASIL yerine en yakın yere, sırası ve aralığı korunarak; geçilmiş nokta gidilen parçada
   (≤ sNow) kalır. Aynı yerden iki kez geçen yolda plandaki sırasına uyan geçiş seçilir. Dönen: k → { s, ll, off: asıl yere uzaklık } */
function syYerlestir(S, C, sNow) {
  const n = last(),
    top = C[C.length - 1],
    top0 = CUM[CUM.length - 1] || 1,
    M = Math.max(2, Math.ceil(top / Math.max(100, top / 3000))),
    adim = top / M,
    Y = Array.from({ length: M + 1 }, (_, j) => syYer(S, C, j * adim)),
    A = ORD.map(pi => syAsil(PTS[pi]).ll),
    ust = ORD.map((_, k) => (st(k) === 'gec' ? sNow : top)),
    ara = k => Math.ceil(Math.min(3000, (WPD[k] - WPD[k - 1]) / 2) / adim),
    dagit = aralikli => {
      let on = new Float64Array(M + 1).fill(Infinity);
      const T = [];
      on[0] = 0;
      for (let k = 1; k < n; k++) {
        const g = aralikli ? ara(k) : 0,
          F = new Float64Array(M + 1).fill(Infinity),
          t = new Int32Array(M + 1),
          hedef = (WPD[k] / top0) * top;
        let en = Infinity,
          ej = 0;
        for (let j = g; j <= Math.min(M, Math.floor(ust[k] / adim)); j++) {
          if (on[j - g] < en) {
            en = on[j - g];
            ej = j - g;
          }
          F[j] = en + hav(A[k], Y[j]) + 0.1 * Math.abs(j * adim - hedef);
          t[j] = ej;
        }
        T.push(t);
        on = F;
      }
      let b = -1;
      for (let j = 0; j <= M - (aralikli ? ara(n) : 0); j++) if (on[j] < Infinity && (b < 0 || on[j] < on[b])) b = j;
      if (b < 0) return null;
      const J = [];
      for (let k = n - 1; k >= 1; k--) {
        J[k] = b;
        b = T[k - 1][b];
      }
      return J;
    },
    J = n > 1 ? dagit(1) || dagit(0) : [],
    O = [{ s: 0, ll: Y[0], off: 0 }];
  // bulunan yerin 1,5 km çevresinde asıl yere en yakın nokta; önceki ve sonraki noktanın yarı yolunu geçmez
  for (let k = 1; k < n; k++) {
    const j = J[k] * adim,
      a = Math.min(ust[k], Math.max(O[k - 1].s, j - 1500, k > 1 ? (J[k - 1] * adim + j) / 2 : 0));
    O.push(syYakin(S, C, A[k], a, Math.max(a, Math.min(ust[k], j + 1500, ((k < n - 1 ? J[k + 1] * adim : top) + j) / 2))));
  }
  O.push({ s: top, ll: Y[M], off: 0 });
  return O;
}

// ---- Uyarlama ----
/* Yeni çizgiyi (S; C: baştan uzaklıklar; sNow: aracın çizgideki, arac: haritadaki yeri; tNow: o anın saati) uygular: ara noktalar
   yerleştirilir, bacaklar saklanır, güzergah değiştiyse bütün telefonlara gider, arkada kalan noktaların geçiş saati izden yazılır. tAyr:
   planlanan yoldan ayrılış anı; hz: araçtan sonraki yolun hızları (yol planınkiyse yok: bacakların eski hızı kalır); m: yeni tarifin dönüşleri */
function syUygula(S, C, sNow, arac, tNow, tAyr, hz, m) {
  const M = ygKalan(S, C, sNow, m, !!hz),
    n = last(),
    V0 = ROUTE.V || [],
    top = C[C.length - 1],
    Y = syYerlestir(S, C, sNow),
    P = dzKopya(),
    yer = {};
  let degisti = 0;
  for (let k = 1; k < n; k++) {
    const p = P[ORD[k]],
      a = syAsil(p),
      ben = [+p[4], +p[5]];
    let ll = ben,
      adi = p[2],
      ac = p[3];
    if (Y[k].off <= 300) {
      ll = a.ll;
      adi = a.ad;
      ac = a.ac;
    } else if (hav(Y[k].ll, ben) >= 300) {
      ll = sy5(Y[k].ll);
      // 10 km'den uzağa gelen nokta oradaki ilçenin adını alır (başka noktanın adı değilse)
      const i = Y[k].off > 10000 ? ilceAdi(ll, 25000) : '',
        yeni = i && !P.some(q => q !== p && String(q[2]).toLocaleLowerCase('tr') === i.toLocaleLowerCase('tr'));
      adi = yeni ? i : a.ad;
      ac = yeni ? '' : a.ac;
    }
    const oynadi = hav(ll, ben) > 1;
    if (oynadi || adi !== p[2] || ac !== p[3]) {
      p[2] = adi;
      p[3] = ac;
      p[4] = ll[0];
      p[5] = ll[1];
      if (oynadi) p._yeniKonum = 1;
      degisti = 1;
    }
    if (hav(ll, a.ll) > 1)
      yer[syNo(ll)] = [
        a.ll[0],
        a.ll[1],
        String(a.ad || ''),
        String(a.ac || ''),
        Math.round(syAci(S, C, Y[k].s) + (yon === 'G' ? 0 : 180)) % 360
      ];
  }
  syPlanYaz(tAyr);
  const g = CFG.n.gy,
    B = SY.B,
    y0 = g[yon].y,
    b0 = g.B;
  g[yon].y = Math.round(C[C.length - 1]);
  // seçilen yol bırakıldı mı: sonraki intikalin yolu ona göredir (394)
  if (g.S && scBirakti(S, C)) g.B = 1;
  else delete g.B;
  if (Object.keys(yer).length) {
    g.P = JSON.stringify(yer);
    if (g.P.length > 15000) {
      // çok noktalı güzergah: 20.000 harften uzun yazıyı öbür telefonlar almaz (150 gzNotGecerli), açıklamalar taşınmaz
      for (const k in yer) yer[k][3] = '';
      g.P = JSON.stringify(yer);
    }
  } else delete g.P;
  B.K = [];
  B.L = [];
  B.V = [];
  for (let i = 0; i < n; i++) {
    const a = yon === 'G' ? i : n - 1 - i,
      c = cizgiSade(syDilim(S, C, Y[a].s, Y[a + 1].s), 4).map(sy5),
      ilk = Y[a].s - sNow,
      v =
        (hz && Y[a + 1].s - sNow > 1000 && hizDilim(hz, top - sNow, Math.max(0, ilk), Y[a + 1].s - sNow, Math.max(0, -ilk))) ||
        V0[i] ||
        null;
    B.L.push(yon === 'G' ? c : c.reverse());
    B.V.push(v && yon !== 'G' && v !== V0[i] ? v.reverse() : v);
    B.K.push(bacakAnah([+P[i][4], +P[i][5]], [+P[i + 1][4], +P[i + 1][5]]));
  }
  B.M = M; // araçtan sonraki dönüşler (512); s: o yerin çizgideki metresi
  B.s = Math.round(sNow);
  kayitYaz('it_gyB', B);
  if (degisti) dzKaydet(P, { sessiz: 1, sabit: 1, prog: sNow });
  else {
    store.set('it_cfg', CFG);
    saveProg();
    ROUTE = rotaHizli();
    RC.hat = '';
    RC.ikon = [];
    setupYon(true);
    hzcSifirla();
    KC.t = 0;
    KC.d = null;
    if (Math.abs(g[yon].y - y0) >= 1000 || g.B !== b0) syNotYaz();
  }
  // takip yeni çizgide aracın bulunduğu yerden sürer
  const r = projeSurekli(arac, Math.min(sNow, CUM[CUM.length - 1]));
  prog = r.off < 500 ? r.d : Math.min(sNow, CUM[CUM.length - 1]);
  ILK = false;
  CS.sessizIlk = CS.ilkAday = CS.durT = 0;
  CS.onceki = { p: prog, t: tNow };
  CS.sonKabulT = tNow;
  CS.hizIz = [];
  offRoute = false;
  CS.yanYol = false;
  TR.d = null;
  for (const k in SAP) delete SAP[k];
  rotaYeriYaz(r, CS.acc);
  SY.bek = 0;
  updateFromProg();
  sySaatler();
  syOnem();
  render(false);
  yayinla(true);
  KC.sonraT = 0;
  setTimeout(kalanCanliGetir, 300);
  syBildir('Güzergah gittiğiniz yola göre güncellendi');
}
/* Aracın güzergahtaki yeri (m). Uygulama yeni açıldıysa ilerleme daha yazılmamıştır: konumdan bulunur */
function syBurada(ll) {
  const r = projeSurekli(ll, prog);
  return r.off < yakinM() ? Math.max(prog, r.d) : prog;
}
/* Başka telefonda az önce yapılan değişiklik (komutanın eklediği durak) ezilmesin: uyarlamadan önce güzergahın sunucudaki son hâline bakılır
   (en çok 4 sn). Yeni kayıt varsa uygulanır, uyarlama onun üstüne yeniden yapılır */
async function syGuncel() {
  if (!(CFG && CFG.c) || navigator.onLine === false || Date.now() - GZ.okunduT < 10000) return;
  await Promise.race([gzOku(), new Promise(r => setTimeout(r, 4000))]);
}
/* Güzergahı gidilen yola uyarlar. tAyr: planlanan yoldan ayrılış anı; donmus: araç şimdi güzergahta, başka yoldan gidip dönmüş (iz sonradan
   geldi): kalanı güzergahın aracın bulunduğu yerden sonrasıdır */
async function syUyarla(tAyr, donmus) {
  const D = syRota(),
    y0 = yon,
    I = syIz(),
    T = I.filter(p => p[2] >= tAyr),
    // aracın şimdiki yeri izin sonudur: arka plan konumu telefonunkinden yeni olabilir
    ll = I[I.length - 1].slice(0, 2),
    tNow = I[I.length - 1][2],
    gecerli = () => R === D.G && yon === y0 && syUygun(),
    art = Date.now() - SY.son < 30 * 60000 ? SY.tek : 0;
  let tamam = 0;
  SY.yuk = 1;
  try {
    const guncel = syGuncel().catch(() => {}),
      gid = await syGidilen(I, D);
    if (!gid || !gecerli()) return;
    const as = donmus ? { D, d: Math.max(gid.r, syBurada(ll)) } : syAsilYer(T),
      h = as ? null : await syDogrudan(ll, syGidis(), gid, D),
      // yola çıkarken seçilen yol (394); önceki uyarlama güzergahı ondan ayırmış olabilir
      sc = h && (syKayit() || {}).S ? syAsilYol() : null,
      P = sc || D,
      r0 = sc ? scAyrildi(gid.G, sc) : 0,
      z = h && (sc ? syOrtak(h.A, h.AC, sc, r0, 1200) : h.Z)[0],
      // yeni yol planın yoluna kısa sürede dönüyor ve oradan sürüyor mu
      doner = !!z && z.a0 < SYK.uzun && (z.a1 - z.a0 >= SYK.kanit || z.a1 > h.top - 300),
      pl = (doner || !!sc) && (await syPlanci(gid.G, T, D, sc)),
      don = doner && pl,
      sec = sc && pl && !don ? await scDonus(ll, syGidis(), r0, sc) : null; // seçilen yola geri
    if (!gecerli()) return;
    if (as || h) {
      const S = gid.G.slice(),
        rTop = D.C[D.C.length - 1],
        sNow = syBoy(S).pop();
      if (as) syEkle(S, syDilim(as.D.G, as.D.C, as.d, as.D.C[as.D.C.length - 1]).concat([D.G[D.G.length - 1]]));
      else if (don) {
        SY.ek = sNow;
        syEkle(S, syDilim(h.A, h.AC, 0, z.a0));
        syEkle(S, syDilim(P.G, P.C, z.r0, P.C[P.C.length - 1]));
      } else if (sec) {
        SY.ek = sNow;
        syEkle(S, sec.g);
        syEkle(S, syDilim(P.G, P.C, sec.r, P.C[P.C.length - 1]));
      } else syEkle(S, h.A);
      const C = syBoy(S);
      await guncel;
      if (!gecerli()) return;
      if (C[C.length - 1] < 2.5 * rTop + 50000) {
        syUygula(S, C, sNow, ll, tNow, tAyr, as || don || sec ? null : h.v, (sec || h || {}).m);
        tamam = 1;
      }
    }
  } catch (_) {
  } finally {
    SY.yuk = 0;
    const an = Date.now();
    if (tamam) {
      SY.hata = 0;
      SY.tek = art + 1;
      SY.son = an;
      SY.sonra = an + Math.min(10, 2 * SY.tek) * 60000;
    } else if (gecerli()) {
      SY.hata++;
      SY.sonra = an + Math.min(10, 2 ** (SY.hata - 1)) * 60000;
    }
  }
}
// Güzergah şu an uyarlanabilir mi: intikal bu telefonda yürüyor, yol verisi var, konum iyi, haritaya dokunup durak eklenmiyor, varışa 2 km'den
// çok var (telefon yeni açıldıysa varışın dibinde de)
function syUygun() {
  return (
    watchId != null &&
    !!ROUTE &&
    ROUTE.src === 'yol' &&
    R.length > 1 &&
    !!lastFix &&
    Date.now() - lastFixT < 120000 &&
    (CS.acc || 0) <= 100 &&
    gecilen.has(0) &&
    !varisVar() &&
    !yolMola() &&
    !CIKIS.is &&
    !pencereAcikMi('ovDz') &&
    !DZ.sec &&
    !DZ.surukle &&
    (syAcilis() || hav(lastFix, R[R.length - 1]) > 2000)
  );
}
/* İzin sonu güvenilir mi: konumsuz geçen bir dakikadan sonra 300 m yol alınması beklenir. Telefon açılınca gelen ilk konum bazen onlarca km
   yanlıştır (eski yer, Wi-Fi'den bulunan yer): onunla güzergah değiştirilmez. Aradan önceki yerin 1 km yakınındaysa (park etmiş) doğrudur */
function syTutarli(I) {
  const s = I[I.length - 1];
  for (let i = I.length - 1; i > 0; i--) {
    if (hav(I[i], s) >= 300) return true;
    if (I[i][2] - I[i - 1][2] > 60000) return hav(I[i - 1], s) < 1000;
  }
  return false;
}
// "ROTA DIŞI" uyarısı (530) beklesin mi: güzergah birazdan gidilen yola uyarlanacak; yol tarifi alınamadıysa uyarı eskisi gibi gider
const syYapar = () => !SY.hata && syUygun();
// Araç güzergahtan ayrıldı mı (her konumda çağrılır, en çok 10 sn'de bir bakar)
function syBak() {
  try {
    if (SY.don) syDonusBak();
    else syBakis();
  } catch (_) {}
}
function syBakis() {
  const an = Date.now();
  if (watchId == null || SY.yuk || an - SY.t < 10000) return;
  SY.t = an;
  if (varisVar()) {
    if (!SY.bit) {
      SY.bit = 1;
      syOnem();
    }
    return;
  }
  SY.bit = 0;
  if (!syUygun()) return;
  syOnem();
  syBicimBak();
  const D = syRota();
  if (syKollar(D, lastFix, SYK.esik).length) {
    SY.hata = 0;
    const A = SY.at,
      I = A && syIz();
    if (A && A.R !== R) SY.at = null;
    else if (A && prog >= A.d && syTutarli(I) && A.K.every(k => syBirakildi(k, I))) {
      SY.at = null;
      SY.atl = 1;
      syUyarla(A.t, 1);
    }
    return;
  }
  if (an < SY.sonra) return;
  const I = syIz();
  let i = I.length - 1,
    m = 0,
    bos = 0;
  const son = I[i];
  for (; i > 0 && !syKollar(D, I[i], SYK.cizgi).length; i--) {
    m += hav(I[i - 1], I[i]);
    bos = Math.max(bos, I[i][2] - I[i - 1][2]);
  }
  if (m < SYK.yol || son[2] - I[i][2] < SYK.sure) return;
  if (m < SYK.onem) {
    // güzergaha geri geliyor (yakıt, tesis dönüşü): beklenir
    let j = I.length - 1;
    while (j > i && hav(I[j], son) < 300) j--;
    if (syUzak(D.G, son) < syUzak(D.G, I[j]) - 50) return;
  }
  // telefon kilitliydi: gidilen yol tahmin edilmez, önce arka plan izi okunur (syDonusBak buraya yeniden bakar)
  if (bos > 600000 && an - Math.max(SY.iz, SY.izD) > 300000) return syIzOku();
  if (syTutarli(I)) syUyarla(I[i][2]);
}
/* İlerleme p metresinden d'ye geçti (390), araç arada yalnız CS.araYol metre aldı: çizginin aradaki bölümü gidilmedi (yan yolun ucundaki
   noktaya girilmedi, dolanan yolun kestirmesinden geçildi). Hız tahmini bununla bozulmaz (100 ortHiz: varış 12 dakika erken yazılıyordu);
   araç 1,5 km sonra da o kolda sürüyorsa bölüm güzergahtan çıkar (syBakis): kalan yol, gidilen yol ve haritadaki çizgi doğru olur. İçinde
   planlı mola ya da konaklama varsa sapağı kaçıran sürücü geri dönebilir: araç oradan 10 km uzaklaşana dek çizgide kalır */
function syAtla(p, d) {
  if (!(d - p - CS.araYol >= SYK.yol)) return;
  CS.hizIz = [];
  SY.at = { t: CS.sonKabulT, d: d + Math.max(0, yakinM() - CS.araYol), K: syDuraklar(p, d), R };
}
// Güzergahın a–b metreleri arasındaki planlı mola ve konaklama yerleri
const syDuraklar = (a, b) => WPD.map((w, k) => k).filter(k => k && k < last() && WPD[k] > a && WPD[k] < b && mola(k));
/* Araç şimdi güzergahta ama izi (sonradan gelen arka plan izi) başka yoldan gidip döndüğünü ya da çizginin bir bölümüne girmediğini
   (syAtla) gösteriyor mu: { t: ayrıldığı an, atl: bölüm atlandı, K: o bölümdeki planlı duraklar }; değilse null. Aynı yere dönen kısa
   ayrılış (yakıt, tesis) ve tek tük sapmış konum (tünel) sayılmaz */
function syAyrilmis(I) {
  const D = syRota(),
    ust = syBurada(I[I.length - 1]) + 1000;
  let on = null, // güzergahta son görüldüğü yer ve an
    m = 0, // ondan sonra alınan yol
    dis = 0, // bunun güzergahın dışında geçen bölümü
    q = null,
    qd = false, // q güzergahın dışında
    dur = null;
  for (const p of I) {
    const u = q ? hav(q, p) : 0;
    if (q && u < 300) continue;
    const K = syKollar(D, p, SYK.esik).filter(k => k.d < ust);
    m += u;
    if (qd && !K.length) dis += u;
    q = p;
    qd = !K.length;
    if (qd) continue;
    const d = on ? K.reduce((a, b) => (Math.abs(b.d - on.d) < Math.abs(a.d - on.d) ? b : a)).d : K[0].d;
    if (on && dis >= SYK.yol && (d - on.d >= SYK.yol || m >= SYK.onem)) return { t: on.t };
    // iki görülüşün arası o kadar sürede gidilemez
    if (on && d - on.d - m >= SYK.yol && d - on.d > 0.045 * (p[2] - on.t)) {
      dur = { t: on.t, atl: 1, d, K: syDuraklar(on.d, d) };
      if (!dur.K.length) return dur;
    }
    on = { d, t: p[2] };
    m = dis = 0;
  }
  return dur;
}
/* İz geldi: araç güzergahın dışındaysa (syBakis) ya da şimdi güzergahta, varışın dibinde olduğu hâlde başka yoldan gelmişse uyarlanır. Telefon
   yeni açıldıysa ilk konum kaba ya da yanlış olabilir: kesinleşene dek sonraki konumda yeniden bakılır, geçişler de bekler */
function syDonusBak() {
  if (SY.yuk || !lastFix) return;
  const I = syIz(),
    kesin = (CS.acc || 0) <= 100 && syTutarli(I);
  if (!kesin && syIzBekle()) return;
  if (syGecmisVaris()) return; // park edilen yerde açılan telefonun yanlış ilk konumu "varıp gitti" sayılmaz
  SY.don = 0;
  SY.t = 0;
  if (SY.bek) syKalkisBak(1); // güzergah ancak hareket yazılınca uyarlanır (syUygun)
  syBakis();
  if (kesin && !SY.yuk && Date.now() >= SY.sonra && syUygun()) {
    const a = syKollar(syRota(), lastFix, SYK.esik).length || hav(lastFix, R[R.length - 1]) <= 2000 ? syAyrilmis(I) : null;
    if (a && a.K && a.K.length)
      SY.at = { t: a.t, d: a.d, K: a.K, R }; // syAtla gibi: planlı duraktan uzaklaşınca (syBakis)
    else if (a) {
      if (a.atl) SY.atl = 1;
      syUyarla(a.t, 1);
    }
  }
  if (!SY.bek || SY.yuk) return;
  SY.bek = 0;
  updateFromProg();
}
// Arka plan izi okundu (230 izciOku; ok: 0 ise çekim yoktu; bas: okumanın başladığı an): saatler izden düzeltilir, güzergaha yeniden bakılır
function syIzGeldi(ok, bas) {
  const an = (SY.izD = Date.now());
  if (ok) SY.iz = bas;
  if (watchId == null) return;
  if (SY.bek && bas < SY.bosT - 30000) return setTimeout(syIzOku, 0); // telefon kilitlenmeden başlamış okuma: aradaki izi bilmez
  if (!ok && SY.bek && an - SY.bosT < 15000) {
    setTimeout(syIzOku, 3000); // geçişler izi bekliyor: yeniden denenir
    return;
  }
  try {
    if (SY.bek && syTutarli(syIz())) syKalkisBak(1);
    sySaatler();
    if (ok) konakIzden(); // geceyi yolda geçirdi, mola yazılmadı: konaklama izden yazılır (252)
    SY.don = 1;
    syDonusBak();
  } catch (_) {}
}
// Bağlantı gelince alınamayan yol yeniden istenir
addEventListener('online', () => {
  if (SY.hata) SY.sonra = 0;
});

// ---- Plan ile gidilen yolun farkı: not, rapor, konvoya haber ----
/* Plan dışında gidilen yol 10 km'yi (uzunluk 5 km'den çok değiştiyse 5 km'yi) geçince fark nota ve rapora yazılır, konvoya bir kez haber
   verilir (h; çekim yoksa gidene dek yeniden denenir). Planın bir bölümüne girilmediyse (syAtla) 5 km'lik fark yeter. Tesise girip çıkmak,
   yanlış sapağa girip dönmek yazılmaz */
function syOnem() {
  const B = syB();
  if (watchId == null || !ROUTE || ROUTE.src !== 'yol' || !CUM.length) return;
  if (!syYon() && B && B.y === yon && +B.m > 0 && +B.t >= syHareket() - 60000) syPlanYaz();
  const g = syYon(),
    top = CUM[CUM.length - 1];
  if (!g) return;
  let d = 0;
  if (Math.abs(g.y - top) >= 1000) {
    g.y = Math.round(top); // güzergah elle ya da başka telefondan değişti
    d = 1;
  }
  if (!g.k && B && B.y === yon && Array.isArray(B.pl) && B.pl.length > 1) {
    if (!SY.PD || SY.PD.G !== B.pl) SY.PD = syDizin(B.pl);
    if (!SY.dis || SY.dis.G !== R || SY.dis.p > prog + 1000) SY.dis = { G: R, p: 0, m: 0 };
    const x = SY.dis;
    for (; x.p + 500 <= prog; x.p += 500) if (!syKollar(SY.PD, pointAt(x.p + 250), SYK.esik).length) x.m += 500;
    if (x.m >= SYK.onem || ((x.m >= SYK.onem / 2 || SY.atl) && Math.abs(g.y - g.m) >= SYK.onem / 2)) {
      g.k = 1;
      d = 1;
    }
  }
  if (g.k && !g.h) syHaber(g);
  if (d) syNotYaz();
}
// "14 km kısa" / "6.2 km uzun"; 1 km'den azsa ''
function syFark(g) {
  const f = g.y - g.m;
  return Math.abs(f) < 1000 ? '' : km(Math.abs(f)) + (f < 0 ? ' kısa' : ' uzun');
}
// Konvoya haber: varışa 5 km'den çok varken; gitmezse 1, 2, 4… (en çok 10) dakika sonra aynı kimlikle yeniden (iki kez yazılmaz)
function syHaber(g) {
  const an = Date.now(),
    H = SY.hab || { t: 0, n: 0, id: yeniId() };
  if (!hesapVar() || navigator.onLine === false || varisVar() || CUM[CUM.length - 1] - prog < 5000) return;
  if (H.n && an - H.t < Math.min(10, 2 ** (H.n - 1)) * 60000) return;
  SY.hab = { t: an, n: H.n + 1, id: H.id };
  const f = syFark(g),
    v = eta(last());
  msjGonder(
    '🛣️ GÜZERGAH DEĞİŞTİ: ' +
      kendiPlaka() +
      ' saat ' +
      hm(g.t) +
      ' itibarıyla planlanandan başka yoldan gidiyor; kontrol noktaları yeni yola alındı. Planlanan yol ' +
      km(g.m) +
      ', yeni güzergah ' +
      km(g.y) +
      (f ? ' (' + f + ')' : '') +
      '. Kalan yol ' +
      km(kalanYol(CUM[CUM.length - 1])) +
      (v && isFinite(v) ? ', tahminî varış ' + saatTarih(v) : '') +
      '.',
    '',
    H.id,
    true
  ).then(ok => {
    const k = ok && syYon();
    if (!k) return;
    k.h = 1;
    store.set('it_cfg', CFG);
    syNotYaz();
    toast('Yeni güzergah konvoya bildirildi');
  });
}
// Notun "farklı yoldan gidildi" maddesi (id: gy). Yalnız intikali yürüten telefon yazar; elle düzeltilen ya da silinen maddeye dokunmaz
function syMadde() {
  if (watchId == null) return false;
  const g = syYon(),
    it = IT.find(x => x.id === 'gy');
  if (!g || !g.k || SIL.includes('gy') || (it && it.el)) return false;
  const f = syFark(g),
    txt =
      (g.t - syHareket() < 600000
        ? 'İntikale planlanan güzergah dışındaki yoldan başlanmıştır'
        : 'Saat ' + saatEk(g.t) + ' planlanan güzergahtan ayrılınmış, farklı yoldan intikale devam edilmiştir') +
      '. Planlanan yol ' +
      km(g.m) +
      ', yeni güzergah ' +
      km(g.y) +
      (f ? ' (' + f + ')' : '') +
      '.';
  if (it && it.txt === txt && it.ts === g.t) return false;
  if (it) Object.assign(it, { txt, ts: g.t });
  else IT.push({ id: 'gy', ts: g.t, key: '', txt });
  return true;
}
// Raporun satırları: [başlık, yazı]; planlanan yoldan ayrılınmadıysa boş
function syRapor() {
  const g = syYon();
  if (!g || !g.k) return [];
  const f = syFark(g);
  return [
    ['Planlanan yol', km(g.m)],
    ['Yeni güzergah', km(g.y) + (f ? ' · ' + f : '')]
  ];
}

// ---- Yolun biçimi: öbür telefonlar da aynı yolu çizsin ----
/* Öbür telefonların çizeceği yolu (noktaların arası yol servisinden) güzergahla karşılaştırır; ayrı giden bölümlerin ortasına ara yer koyup
   yeniden sorar (en çok 4 istek), en yakın sonucu alır. Uzun aralara baştan yer konur: iki kipin (normal, güvenli) yol hesabı ayrı yol
   seçebilir. Dönen: gy.Y yazısı ('' ara yer gerekmiyor); yol alınamadıysa null */
async function syBicimBul() {
  const D = syRota(),
    n = last(),
    rTop = D.C[D.C.length - 1],
    ters = yon === 'G' ? 0 : 180,
    yer = k => [+PTS[ORD[k]][4], +PTS[ORD[k]][5]],
    ara = r => ({ r, ll: syYer(D.G, D.C, r), y: syAci(D.G, D.C, r) }),
    N = [];
  for (let k = 1; k < n; k++) {
    const a = syTasinan(yer(k));
    N.push({ r: WPD[k], ll: yer(k), y: a && a[4] != null && isFinite(+a[4]) ? +a[4] + ters : null });
  }
  let V = [],
    en = null;
  N.map(a => a.r)
    .concat(rTop)
    .reduce((a, b) => {
      const k = Math.floor((b - a) / 50000);
      for (let i = 1; i <= k; i++) {
        const m = a + ((b - a) * i) / (k + 1);
        V.push(ara(syDuzYer(D, m - 5000, m + 5000)));
      }
      return b;
    }, 0);
  V = V.concat(scKalan(D, ters)).sort((a, b) => a.r - b.r); // yola çıkarken seçilen yolun yerleri (394)
  const enCok = V.length + 40;
  for (let t = 0; t < 4; t++) {
    const A = N.concat(V).sort((a, b) => a.r - b.r),
      y = await syYolIste([yer(0)].concat(A.map(a => a.ll)).concat([yer(n)]), { hv: A.map(a => a.y), agsiz: 1 });
    if (!y || R !== D.G) return null;
    const AC = syBoy(y.g),
      F = syAyri(syOrtak(y.g, AC, D, 0, 1200), AC[AC.length - 1], 0, rTop).map(b => ({ b, u: Math.max(b.r1 - b.r0, b.a1 - b.a0) })),
      f = F.reduce((s, x) => s + x.u, 0),
      B_ = F.filter(x => x.u >= SYK.yol);
    if (!en || f < en.f) en = { f, V };
    // başka yoldan giden bölümün ortasına yer konur; yolun dolaşmasına yol açan yer (yan yola oturmuş) bırakılır
    const kal = V.filter(v => !B_.some(({ b }) => b.r1 - b.r0 <= 500 && v.r > b.r0 - 1000 && v.r < b.r1 + 1000)),
      ek = B_.filter(({ b }) => b.r1 - b.r0 > 500)
        .map(({ b }) => syDuzYer(D, b.r0, b.r1))
        .filter(r => N.concat(kal).every(v => Math.abs(v.r - r) > 3000))
        .map(ara);
    if ((!ek.length && kal.length === V.length) || kal.length + ek.length > enCok) break;
    V = kal.concat(ek);
  }
  const Y = {};
  en.V.sort((a, b) => a.r - b.r).forEach(v => {
    let k = 0;
    while (k < n - 1 && WPD[k + 1] <= v.r) k++;
    const [a, b] = yon === 'G' ? [yer(k), yer(k + 1)] : [yer(k + 1), yer(k)],
      no = syBacakNo(a, b),
      L_ = (Y[no] = Y[no] || []);
    L_[yon === 'G' ? 'push' : 'unshift']([...sy5(v.ll), Math.round(v.y + ters) % 360]);
  });
  for (const no in Y) Y[no] = scSeyrelt(Y[no]);
  return Object.keys(Y).length ? JSON.stringify(Y) : '';
}
// İntikali yürüten telefon: çizgi gidilen yola uyarlandıkça biçimi bir kez bulunur, değiştiyse nota yazılır
function syBicimBak() {
  const B = syB(),
    R0 = R;
  if (SY.bicIs || SY.bic === R || Date.now() < SY.bicT || !B || B.y !== yon || !B.K.length || !syYon()) return;
  if (!(CFG && CFG.c) || navigator.onLine === false) return;
  SY.bicIs = 1;
  SY.bicT = Date.now() + 120000; // alınamazsa 2 dakika sonra yeniden
  syBicimBul()
    .then(Y => {
      const g = syKayit();
      if (Y == null || R !== R0 || !g) return;
      SY.bic = R0;
      SY.bicT = 0;
      if (syBicim() === Y) return;
      if (Y) g.Y = Y;
      else delete g.Y;
      ROUTE.Y = Y; // bu telefonun çizgisi zaten gidilen yoldur
      syNotYaz();
    })
    .catch(() => {})
    .finally(() => (SY.bicIs = 0));
}
// Nottaki biçim değişti: bacaklar yeniden istenir, gelene dek eldeki çizgi durur (050 rotaArkadaTamamla)
function syBicimGeldi() {
  if (!ROUTE || !R.length || ROUTE.Y === syBicim()) return;
  RY.ara = 60000;
  rotaArkadaTamamla();
  if (watchId == null && syBicim() && syYon()) syBildir('Araç başka yoldan gidiyor; güzergah o yola göre güncellendi');
}
/* Yeni intikal: önceki gidişin biçimi bırakılır; küçük bir sapmanın kaydırdığı noktalar yerine döner, seçilen yolun biçimi (394) bu yön için
   yeniden yazılır */
function syBicimSil() {
  const yaz_ = SY.yaz;
  SY.yaz = 0;
  if (scGeriKoy() || (!scYaz(1) && !yaz_)) return;
  nbDegisti();
  syBicimGeldi();
}

// ---- Kalan yol (100 kalanCanliGetir) ----
// Güzergahın a–b metreleri arasının ortalarındaki en düz yer: ara durak kavşağa düşerse tarif yan yollara girip döner
function syDuzYer(D, a, b) {
  let en = null;
  for (let i = 0; i <= 12; i++) {
    const r = a + (b - a) * (1 / 3 + i / 36),
      f = syAciFark(syAci(D.G, D.C, r - 250), syAci(D.G, D.C, r + 250)) + Math.abs(i - 6);
    if (!en || f < en.f) en = { f, r };
  }
  return en.r;
}
/* Buradan varışa yol tarifi ve uğraması gereken yerler (SY.via). Doğrudan yol güzergahın kalanı kadarsa ara durak konmaz; güzergah bilerek
   başka yoldan gidiyorsa (25 km'den uzun ayrı bölüm ya da 5 km'den çok uzatan sapak) o bölümün ortası ara durak olur: süre o yolun
   süresidir. Çizgi değiştikçe bir kez bulunur. Dönen: syYolIste sonucu ya da null */
async function syViaBul(ll, hd) {
  const D = syRota(),
    p0 = prog,
    rTop = D.C[D.C.length - 1],
    kal = rTop - p0;
  let V = [];
  for (let t = 0; ; t++) {
    const y = await syYolIste([ll].concat(V.map(v => v.ll)).concat([D.G[D.G.length - 1]]), { hd, hv: V.map(v => v.y), agsiz: 1 });
    if (!y || R !== D.G) return null;
    if (!t) ygEkle(y);
    if (!t && p0 < 1500 && !SY.DG) SY.DG = { u: syUclar(), g: y.g };
    let ek = [];
    if (t < 3 && Math.abs(kal - y.d) > 0.03 * kal + 2000) {
      const AC = syBoy(y.g),
        top = AC[AC.length - 1];
      ek = syAyri(syOrtak(y.g, AC, D, p0, 1200), top, p0, rTop)
        .filter(b => (b.r1 - b.r0 >= SYK.uzun || b.r1 - b.r0 - (b.a1 - b.a0) > 5000) && !V.some(v => v.r > b.r0 - 500 && v.r < b.r1 + 500))
        .map(b => {
          const r = syDuzYer(D, b.r0, b.r1);
          return { r, ll: syYer(D.G, D.C, r), y: syAci(D.G, D.C, r) };
        });
    }
    if (!ek.length) {
      SY.via = V;
      SY.viaR = D.G;
      return y;
    }
    V = V.concat(ek).sort((a, b) => a.r - b.r);
  }
}
/* Kalan yolun tarifi. cizgi: araç güzergahın yolunda değil; yolun çizgisi de istenir. Ayrıldığı yolun ara durakları yazılmaz (arabanın yol
   göstericisi de buradan varışa gösterir), yalnız bilerek gidilen noktalar durak olur */
async function syKalanIste(ll, hd, cizgi) {
  if (cizgi || ROUTE.src !== 'yol') {
    const h = await syDogrudan(ll, hd, { G: [ll], r: prog }, syRota(), 1);
    return h && { g: h.A, d: h.d, s: h.s, m: h.m };
  }
  if (SY.viaR !== R) return syViaBul(ll, hd);
  const V = SY.via.filter(v => v.r > prog + 500);
  return syYolIste([ll].concat(V.map(v => v.ll)).concat([R[R.length - 1]]), { hd, hv: V.map(v => v.y), kisa: 1, agsiz: 1 });
}
