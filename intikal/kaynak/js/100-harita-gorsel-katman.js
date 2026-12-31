// ---- Görsel katman: göstergeler, şerit saatleri, hava ikonları, geçiş efekti, gece görüşü ----
// Gösterge sayısını eski değerden yeni değere 0,7 sn'de yumuşakça sayarak yazar (arka plandaysa doğrudan)
function sayac(el, hedef, birim, ond) {
  if (!el) return;
  const eski = parseFloat(el.dataset.v);
  el.dataset.v = hedef;
  if (!isFinite(eski) || Math.abs(eski - hedef) < 0.05 || document.hidden) {
    el.textContent = ondalik(hedef, ond || 0) + birim;
    return;
  }
  const t0 = performance.now(),
    sure = 700;
  const ad = () => {
    const r = Math.min(1, (performance.now() - t0) / sure),
      e = 1 - Math.pow(1 - r, 3);
    el.textContent = ondalik(eski + (hedef - eski) * e, ond || 0) + birim;
    if (r < 1 && el.dataset.v == hedef) requestAnimationFrame(ad);
  };
  requestAnimationFrame(ad);
}
// Metreyi km gösterimine çevirir: 10 km'ye kadar bir ondalık
function kmSay(m) {
  return m < 10000 ? [Math.round(m / 100) / 10, 1] : [Math.round(m / 1000), 0];
}
// t0'dan bu yana verilen molaların toplam süresi (ms)
function molaSuresi(t0, now) {
  let m = 0;
  EV.forEach(e => {
    if (e.t === 'mx' && e.ts >= t0) {
      m += Math.max(0, (e.bit || now) - e.ts);
    }
  });
  return m;
}
/* Güzergahın olağan sürüş süresi: D[i] metreye T[i] saniyede gidilir. Her 10 km yolun kendi hızıyladır (yol tarifinden; 050 ROUTE.V), konvoy
   payı %10; 80 km/sa'ten hızlı sayılmaz, bilinmeyen yer 80 km/sa'tir. v259'da bütün yollar 80 km/sa sayılıyordu: il yollarından geçen
   güzergahta varış yarım saate yakın erken yazılıyordu */
const YH = { W: null, D: [0], T: [0] },
  EN_HIZ = 22.2,
  YOL_PAY = 1.1;
function yolSuresi(a, b) {
  if (YH.W !== WPD) {
    const V = (ROUTE && ROUTE.V) || [],
      n = last();
    YH.W = WPD;
    YH.D = [0];
    YH.T = [0];
    for (let k = 0; k < n; k++) {
      const u = WPD[k + 1] - WPD[k],
        v = V[yon === 'G' ? k : n - 1 - k] || [0],
        S = yon === 'G' ? v : v.slice().reverse();
      if (!(u > 0)) continue;
      for (const h of S) {
        const m = u / S.length,
          s = YH.T.length - 1;
        YH.D.push(YH.D[s] + m);
        YH.T.push(YH.T[s] + m / (h > 0 ? Math.min(EN_HIZ, h / YOL_PAY) : EN_HIZ));
      }
    }
  }
  const { D, T } = YH,
    s = D.length - 1,
    sure = x => {
      if (x >= D[s]) return T[s] + (x - D[s]) / EN_HIZ;
      let i = 1;
      while (D[i] < x) i++;
      return T[i - 1] + ((T[i] - T[i - 1]) * (x - D[i - 1])) / (D[i] - D[i - 1]);
    };
  return b > a ? sure(b) - sure(Math.max(0, a)) : 0;
}
// Yol tarifinin konvoyla süresi (sn), bacak bacak: plan önizlemesi (420) ana ekrandakiyle aynı süreyi yazar
const tarifSuresi = rt =>
  (rt.legs && rt.legs.length ? rt.legs : [rt]).reduce((t, l) => {
    const V = yolHizlari({ legs: [l], distance: l.distance, duration: l.duration }) || [0];
    return t + V.reduce((s, h) => s + l.distance / V.length / (h > 0 ? Math.min(EN_HIZ, h / YOL_PAY) : EN_HIZ), 0);
  }, 0);
/* Önümüzdeki d metrenin tahmini ortalama hızı (m/sn; d yoksa kalan yolun). Yakın kısım (son yarım saatte alınan yol kadar) o yarım saatin
   hızıyla, gerisi yolun kendi hızıyla (yolSuresi) ve konvoyun temposuyla gidilir. Tempo: şimdiye dek geçen süre, o yolun olağan süresinin kaç
   katı; ilk kilometrelerin şehir trafiği yüzlerce kilometrelik tahmini bozmasın diye 60 km'lik olağan yolla (araç o hıza hiç çıkmadıysa
   çıkabildiği hızla, izUstHiz) harmanlanır. v258'de sonuç 65 km/sa'in altına hiç inmiyordu: 40 km/sa giden konvoyun varışı bir saat erken
   yazılıyordu */
function ortHiz(d) {
  const now = Date.now(),
    ev0 = hareketK(),
    t0 = (ev0 && ev0.ts) || dtgZaman(yon === 'G' ? N().tG : N().tD),
    sur = t0 && prog > 0 ? (now - t0 - molaSuresi(t0, now)) / 1000 : 0,
    v = sur > 0 ? prog / sur : 0,
    Z = CS.hizIz || [],
    a = Z[0],
    b = Z[Z.length - 1],
    dt = b ? (b.t - a.t) / 1000 : 0,
    dp = b ? b.p - a.p : 0;
  if (!(d > 0)) d = R.length ? CUM[CUM.length - 1] - prog : 0;
  if (!(d > 0)) return EN_HIZ;
  const yakin = dt > 480 && dp > 0 && dp / dt < 33 ? Math.min(d, dp) : 0,
    kalan = yolSuresi(prog + yakin, prog + d),
    olagan = kalan ? (d - yakin) / kalan : EN_HIZ,
    tempo = v > 3 && v < 33 ? (sur + 60000 / Math.min(olagan, izUstHiz() * 1.1)) / (yolSuresi(0, prog) + 60000 / olagan) : 1;
  return d / ((yakin && (yakin * dt) / dp) + kalan * tempo);
}
/* Gerçek iz (geçilen yol). l: [enlem, boylam, zaman] noktaları (üç öğeden uzun nokta yazılmaz: eski sürüm ve Leaflet okuyamaz); ara: son
   yazılan noktadan beri geçilen köşeler, d ve t: son konumun güzergahtaki yeri ve zamanı, ust: izin seyreltileceği nokta sayısı */
const TR = { y: null, l: [], ara: [], d: null, t: 0, ust: 3000 };
/* Noktanın imi zamanın son basamağındadır (ms): 1 viraj köşesi (150 m'den yakın da olsa durur), 2 yola oturtulmuş, 3 ikisi, 0 ham */
const izIm = p => ((p[2] || 0) % 10 < 4 ? (p[2] || 0) % 10 : 0),
  izNokta = (ll, t, im) => [+(+ll[0]).toFixed(5), +(+ll[1]).toFixed(5), Math.floor((t || 0) / 10) * 10 + im];
// Aracın bu intikalde bir 2 km boyunca tutturabildiği en yüksek ortalama hız (m/sn); iz 20 km'den kısaysa bilinmez (99)
function izUstHiz() {
  const L_ = TR.l,
    B = izUstHiz;
  if (B.l === L_ && B.n === L_.length) return B.v;
  const d = [0];
  let v = 0;
  for (let i = 1, j = 0; i < L_.length; i++) {
    d.push(d[i - 1] + hav(L_[i - 1], L_[i]));
    while (d[i] - d[j + 1] >= 2000) j++;
    if (d[i] - d[j] >= 2000) v = Math.max(v, ((d[i] - d[j]) * 1000) / Math.max(1, L_[i][2] - L_[j][2]));
  }
  B.l = L_;
  B.n = L_.length;
  return (B.v = d[d.length - 1] < 20000 ? 99 : Math.max(8, v));
}
// İz noktalarını zamana göre sıralar; birbirine çok yakın ya da kısa aralıklı noktaları ayıklar
function izDuzenle(L_) {
  const A = L_.filter(p => p && isFinite(p[0]) && isFinite(p[1])).sort((a, b) => (a[2] || 0) - (b[2] || 0)),
    O = [];
  for (const p of A) {
    const s_ = O[O.length - 1];
    if (s_ && (p[2] || 0) === (s_[2] || 0) && hav(s_, p) < 50) continue;
    if (s_ && !(izIm(p) & 1) && hav(s_, p) < 150 && (p[2] || 0) - (s_[2] || 0) < 5 * 60000) continue;
    O.push(p);
  }
  return O;
}
// Bu yönün kayıtlı izini (bir kez) belleğe alır
function izYukle() {
  if (TR.y === yon) return;
  TR.y = yon;
  TR.l = izDuzenle(store.get('it_iz_' + yon) || []);
  TR.ara = [];
  TR.d = null;
}
// Bu yönün izini siler (yeni intikal)
function izSifirla() {
  store.del('it_iz_' + yon);
  TR.l = [];
  TR.ara = [];
  TR.y = TR.d = null;
  RC.cizgi = '';
}
/* Uzun iz seyreltilir (son 300 nokta dışında): çizgi 6 m'den, saat 30 sn'den çok değişmeyecekse aradaki nokta atılır; virajlar ve duruşlar
   kalır. Önceden ikide biri atılıyordu: eski kısım virajlarda yoldan ayrılıyordu */
function izSinirla() {
  if (TR.l.length <= TR.ust) return;
  const n = TR.l.length - 300;
  TR.l = cizgiSade(TR.l.slice(0, n), 6, 30).concat(TR.l.slice(n));
  if (TR.l.length > 6000) TR.l = TR.l.filter((x, j) => j % 2 === 0 || j > TR.l.length - 500);
  TR.ust = Math.max(3000, TR.l.length + 500);
}
// Başka kaynaktan (arka plan kaydı) gelen iz noktalarını kendi izine katar ve saklar; canlı konumların kapladığı süreye nokta girmez
function izBirlestir(P) {
  izYukle();
  const T = TR.l.map(p => p[2] || 0),
    dolu = t => {
      let a = 0,
        b = T.length;
      while (a < b) {
        const m = (a + b) >> 1;
        if (T[m] <= t) a = m + 1;
        else b = m;
      }
      return a > 0 && a < T.length && T[a] - T[a - 1] < 60000;
    };
  TR.l = izDuzenle(TR.l.concat(P.filter(p => !dolu(p[2])).map(p => izNokta(p, p[2], 0))));
  izSinirla();
  store.set('it_iz_' + yon, TR.l);
  RC.cizgi = '';
  izOturtSonra();
}
// İzin t'den sonrasını atar (varıştan sonra araçla başka yere gidildi, 380 ve 393)
function izKes(t) {
  izYukle();
  if (!TR.l.some(p => p[2] > t)) return;
  TR.l = TR.l.filter(p => p[2] <= t);
  store.set('it_iz_' + yon, TR.l);
  RC.cizgi = '';
}
// q'nun a–b doğrusuna uzaklığı (m)
function izSapma(q, a, b) {
  const kx = 111320 * Math.cos((a[0] * Math.PI) / 180),
    bx = (b[1] - a[1]) * kx,
    by = (b[0] - a[0]) * 111320,
    qx = (q[1] - a[1]) * kx,
    qy = (q[0] - a[0]) * 111320,
    u = bx * bx + by * by,
    t = u ? Math.max(0, Math.min(1, (qx * bx + qy * by) / u)) : 0;
  return Math.hypot(qx - t * bx, qy - t * by);
}
/* Konumu ize ekler: 150 m'de bir; yoldaysa (yolda) aradaki köşeler çizgiden 3 m'den çok ayrılacaksa onlar da yazılır (virajda çizgi
   yoldan çıkmaz). Her 5 noktada bir saklanır */
function izEkle(ll, t, yolda) {
  if (!ll || !isFinite(ll[0])) return;
  izYukle();
  const p = izNokta(ll, t || lastFixT || Date.now(), yolda ? 2 : 0),
    s_ = TR.l[TR.l.length - 1],
    d = s_ ? hav(s_, p) : Infinity,
    yaz_ = q => {
      TR.l.push(q);
      if (TR.l.length % 5 === 0) store.set('it_iz_' + yon, TR.l);
    };
  if (yolda && s_ && d < 3000 && TR.ara.some(q => izSapma(q, s_, p) > 3)) {
    const q = TR.ara[TR.ara.length - 1];
    TR.ara = [];
    yaz_(izNokta(q, q[2], 3));
    izEkle(ll, t, yolda);
  } else if (d < 150) {
    if (yolda) TR.ara.push(p);
  } else {
    TR.ara = [];
    yaz_(p);
  }
  izSinirla();
}
/* Son konumu ize yazar: aracın haritada göründüğü yer (026) ve önceki konumla arasında geçilen yol köşeleri (güzergahın ya da altındaki
   yolun). İki dakikadan uzun konumsuz aranın (telefon kilitliydi) köşeleri yazılmaz: hepsi kilidin açıldığı anın saatini alıyor, sonradan
   gelen arka plan izinin ardına düşüp geçilen yolu ileri geri uzatıyordu (v260); çizgide arayı izDolu doldurur */
function izYaz() {
  if (!lastFix) return;
  const t = lastFixT || Date.now(),
    gecen = t - TR.t,
    ll = aracGor(),
    rota = rotaYolunda(),
    K =
      gecen < 0 || gecen > 120000
        ? []
        : !rota
          ? YO.o
            ? YO.ara
            : []
          : TR.d != null && prog > TR.d && prog - TR.d < 3000
            ? R.slice(idxAt(TR.d) + 1, idxAt(prog) + 1)
            : [];
  K.forEach((p, i) => izEkle(p, TR.t + (gecen * (i + 1)) / (K.length + 1), 1));
  izEkle(ll, t, rota || !!YO.o);
  TR.d = rota ? prog : null;
  TR.t = t;
  izOturtSonra();
}
/* İzin yakından bakılan kısmını yola oturtur: telefon kilitliyken kaydedilen ve izlenen konvoydan gelen noktalar ham GPS'tir ve seyrektir;
   aralarına yolun kendi köşeleri eklenir */
let izOtT = 0;
function izOturtSonra() {
  if (!izOtT)
    izOtT = setTimeout(() => {
      izOtT = 0;
      izOturt().catch(() => {});
    }, 1200);
}
async function izOturt() {
  if (document.hidden || haritaOrtulu() || map.getZoom() < 14) return;
  const B = map.getBounds().pad(0.15),
    ham = p => !(izIm(p) & 2) && B.contains([p[0], p[1]]),
    K = new Map(),
    y = TR.y;
  TR.l.forEach(p => ham(p) && K.set(yvKare(p).map(Math.floor).join('/'), p));
  if (!K.size || K.size > 6) return;
  await Promise.all([...K.values()].map(yolVerisiAl));
  if (TR.y !== y) return;
  const L_ = TR.l,
    O = [],
    kom = (i, j) => (L_[j] && hav(L_[i], L_[j]) < 2000 ? L_[j] : L_[i]),
    otur = (i, on) => {
      const a = kom(i, i - 1),
        b = kom(i, i + 1);
      return yolOturt(L_[i], { yon: hav(a, b) > 20 ? aracYon(a, b) : null, sp: 10, acc: 12, on });
    };
  let o = null; // bir önceki noktanın oturduğu yer
  L_.forEach((p, i) => {
    if (!ham(p)) {
      O.push(p);
      o = null;
      return;
    }
    const once = i ? o || otur(i - 1) : null;
    o = otur(i, once);
    if (o && once) {
      const m = hav(once.ll, o.ll),
        Y = m > 30 && m < 900 ? yolOnu(once, m * 1.5 + 80) : null,
        b = Y && yolOnuBul(Y, o.ll);
      if (b && b.off < 10) {
        const V = cizgiSade([once.ll, ...Y.P.slice(1, b.i + 1), o.ll], 3).slice(1, -1),
          t0 = L_[i - 1][2];
        V.forEach((v, j) => O.push(izNokta(v, t0 + ((p[2] - t0) * (j + 1)) / (V.length + 1), 3)));
      }
    }
    O.push(izNokta(o ? o.ll : p, p[2], izIm(p) | 2));
  });
  TR.l = O;
  store.set('it_iz_' + yon, TR.l);
  RC.cizgi = '';
  render(false);
}
map.on('moveend', izOturtSonra);
/* Çizilecek iz: uygulama kapalıyken kalan boşluğun iki ucu da güzergahın yolundaysa arası güzergahtan doldurulur (tarladan düz çizgi
   geçmez) */
function izDolu() {
  const O = [];
  TR.l.forEach((p, i) => {
    const a = TR.l[i - 1],
      m = a ? hav(a, p) : 0;
    if (m > 1000 && ROUTE.src !== 'düz') {
      const x = project(a),
        y = project(p);
      if (x.off < 200 && y.off < 200 && y.d > x.d && y.d - x.d < 3 * m) R.slice(idxAt(x.d) + 1, idxAt(y.d) + 1).forEach(q => O.push(q));
    }
    O.push(p);
  });
  return O;
}
/* Geçilen yol (gerçek iz) ve kalan yol çizgilerinin noktaları; bp: aracın haritadaki yeri (026 aracGor). Araç güzergahın yolunda değilse
   kalan yol, bulunduğu yoldan yol tarifidir; o yoksa güzergahın kalanı araca bağlanmadan çizilir (tarladan düz çizgi geçmez) */
function cizgiler(i, bp) {
  izYukle();
  const rota = rotaYolunda();
  let pa,
    re = rota ? [bp].concat(R.slice(i + 1)) : [pointAt(prog)].concat(R.slice(i + 1));
  if (TR.l.length >= 2) {
    const r0 = project(TR.l[0]);
    pa = (r0.off < 500 ? R.slice(0, idxAt(r0.d) + 1) : []).concat(izDolu(), TR.ara, [bp]);
  } else pa = R.slice(0, i + 1).concat([pointAt(prog)]);
  if (!rota && KC.geo && Date.now() - KC.t < 20 * 60000) {
    const b = kalanYerBul(bp);
    if (b.off < 3000) re = (b.off < 80 ? [bp] : []).concat(KC.geo.P.slice(b.i + 1));
  }
  return [pa, re];
}
// Geçilen yolun ucu: çizgilerin son çiziminden (RC.uc) aracın şimdiki yerine; birkaç nokta olduğu için her konumda yenilenir
function izUcu(bp, ara) {
  const u =
    TR.l.length < 2
      ? []
      : TR.l
          .slice(Math.max(0, (RC.uc || 0) - 1))
          .concat(
            TR.ara,
            ara || (rotaYolunda() && TR.d != null && prog > TR.d && prog - TR.d < 5000 ? R.slice(idxAt(TR.d) + 1, idxAt(prog) + 1) : []),
            [bp]
          );
  lyUcC.setLatLngs(u);
  lyUc.setLatLngs(u);
}
// Canlı kalan yol: bulunulan konumdan varış noktasına gerçek karayolu mesafesi (Google ile aynı mantık)
// Başarısızlıkta 1 dk'dan başlayıp 10 dk'ya kadar uzayan bekleme (R3-19: hata hâlinde 20 sn'de bir yeniden istenmez)
// geo: araç güzergahın yolunda değilken buradan varışa giden yol { P: noktalar, C: baştan uzaklıkları, M: dönüşleri (512), bag: istenen yerin
// yola uzaklığı }; yn, yt: yoldan çıktıktan sonra kaç kez, en son ne zaman istendi
const KC = { d: null, dur: null, p0: 0, t: 0, yuk: false, dene: 0, sonraT: 0, geo: null, yn: 0, yt: 0 };
// Yol tarifinin sıkıştırılmış çizgisi (Google "polyline", 5 ondalık) → [[enlem, boylam], …]
function cizgiCoz(s) {
  const P = [];
  let i = 0,
    a = 0,
    o = 0;
  const al = () => {
    let v = 0,
      k = 0,
      b;
    do {
      b = s.charCodeAt(i++) - 63;
      v |= (b & 31) << k;
      k += 5;
    } while (b >= 32);
    return v & 1 ? ~(v >> 1) : v >> 1;
  };
  while (i < s.length) P.push([(a += al()) / 1e5, (o += al()) / 1e5]);
  return P;
}
// Çizginin sıkıştırılmış yazısı (cizgiCoz'un tersi)
function cizgiYaz(P) {
  let a = 0,
    o = 0;
  const s = v => {
      let c = v < 0 ? ~(v * 2) : v * 2,
        t = '';
      for (; c >= 32; c >>= 5) t += String.fromCharCode((32 | (c & 31)) + 63);
      return t + String.fromCharCode(c + 63);
    },
    e5 = x => Math.round(x * 1e5);
  return P.map(p => {
    const t = s(e5(p[0]) - a) + s(e5(p[1]) - o);
    a = e5(p[0]);
    o = e5(p[1]);
    return t;
  }).join('');
}
// Yerin, kalan yolun çizgisindeki karşılığı (026 yolOnuBul); çizgi yoksa off: Infinity
const kalanYerBul = ll => (KC.geo ? yolOnuBul(KC.geo, ll) : { d: 0, off: Infinity, i: 0 });
/* Kalan süreyi yol tarifi sunucusundan alır (3 dk'da bir; hata olursa geri çekilerek); kalan yol güzergahın kendisindendir. Araç
   güzergahın da son tarifin de yolunda değilse çizgisi ve dönüşleriyle birlikte, hemen: kalan yol onun gittiği yoldandır, oradan çizilir ve
   tarif oradan sürer (v261; önceden 45 sn'de bir). Tarif varışa istenir, YKN'ler ara durak yazılmaz (v254, 393 syKalanIste): arabanın gösterdiği
   yolla aynı çıksın. Güvenli modda yol servisine konum gitmez (001): güzergahtayken kalan yol güzergah üzerinden hesaplanır, başka yoldayken
   yolu telefon kendisi bulur */
async function kalanCanliGetir() {
  if (KC.yuk || !lastFix || !R.length) return;
  const cizgi = !rotaYolunda() && kalanYerBul(lastFix).off > 60,
    an = Date.now(),
    bekle = watchId == null ? 45000 : [0, 12000, 20000, 30000, 45000][Math.min(4, KC.yn)];
  if (cizgi ? an - KC.yt < bekle || (GUV && watchId == null) : GUV || an - KC.t < 180000 || navigator.onLine === false) return;
  if (an < KC.sonraT) return;
  KC.yuk = true;
  if (cizgi) {
    KC.yt = an;
    KC.yn++;
  }
  const R0 = R,
    yer = lastFix.slice(0, 2);
  let y = null;
  try {
    // gidiş yönü de verilir: bölünmüş yolda karşı yakadan başlayıp ilk kavşaktan dönen (kilometrelerce uzun) tarif gelmesin. Seyrek konumda
    // doğrulanmış hız 0'dır (000 hizDogrula), yön izden okunur (v261)
    y = await syKalanIste(yer, syGidis(), cizgi);
    if (R !== R0 || hav(lastFix, yer) > 2000) {
      // beklerken güzergah değişti ya da ilk konum yanlış çıktı: tarif eskidir, yeniden istenir
      KC.yuk = false;
      KC.yt = 0;
      setTimeout(kalanCanliGetir, 3000);
      return;
    }
    if (y) {
      const kal = CUM[CUM.length - 1] - prog,
        rota = !cizgi && ROUTE.src === 'yol' && kal > 0 && y.d > 0;
      KC.d = rota ? kal : y.d;
      KC.dur = rota ? (y.s * kal) / y.d : y.s;
      if (cizgi) {
        const P = y.g ? cizgiSade(y.g, 4) : [],
          C = syBoy(P),
          bag = P.length ? hav(yer, P[0]) : 0;
        KC.geo =
          P.length > 1
            ? { P, C, bag, M: y.m && y.m.length ? ygListe(P, C, [{ H: y.m }], bag > 25 ? rotaAcisi(yer, P[0]) : null) : null }
            : null;
        RC.cizgi = '';
      }
      KC.p0 = prog;
      KC.t = Date.now();
      render(false);
      if (watchId != null) yayinla(true);
    }
  } catch (e) {}
  if (y) KC.dene = 0;
  else {
    KC.dene = Math.min(KC.dene + 1, 5);
    KC.sonraT = Date.now() + Math.min(10 * 60000, (cizgi ? 20000 : 60000) * 2 ** (KC.dene - 1));
  }
  KC.yuk = false;
}
// Her konumda (390): araç yoldan çıktıysa buradan varışa yol hemen istenir; güzergaha dönünce o yol bırakılır
function kalanBak() {
  if (KC.d == null) setTimeout(kalanCanliGetir, 500);
  if (!rotaYolunda()) return void (CS.kenar || kalanCanliGetir());
  if (!KC.geo) return;
  Object.assign(KC, { geo: null, d: null, dur: null, t: 0, yn: 0, yt: 0 });
  RC.cizgi = '';
}
setInterval(() => {
  if ((watchId != null || CS.izle) && !document.hidden) kalanCanliGetir();
}, 20000);
// Yayıncının bildirdiği kalan yol ve varış saati geçerli mi: yarım saatten eski yayınınki kullanılmaz; konaklayan konvoyun telefonu uyur,
// bildirdiği varış kalkışa dek geçerlidir (v259: izleyenin kendi varsayılan kalkış saatiyle değişiyordu). Planlanan geceye dek de (uzakGece)
function uzakKalanVar() {
  if (watchId != null || !CS.izle || !CS.uzakKK) return false;
  if (Date.now() - CS.uzakKK.al < 30 * 60000 || konakUykusu()) return true;
  const g = uzakGece();
  return g > 0 && prog < WPD[g] + yakinM();
}
// Yayıncının varışa eklediği planlı gecelerden, yayınladığı yerin ilerisindeki sonuncu (nokta sırası); yoksa 0
function uzakGece() {
  const u = CS.uzakKK,
    m = konaklama(),
    b = Math.max(u.al, m ? konakKalkis(m) : 0);
  return ORD.reduce((s, _, k) => (konakNoktasi(k) && WPD[k] > u.p && !konaklandi(k, b + yolSuresi(u.p, WPD[k]) * 1000) ? k : s), 0);
}
// Kalan yol daha bilinmiyor: güzergahın yolu hesaplanıyor (050), yayıncıdan ya da canlı tariften gelen de yok
const kalanBekler = () => rotaBekler() && !uzakKalanVar() && KC.d == null;
// Kalan yol (m): uzaktan izlerken yayıncının bildirdiği, yoksa canlı yol tarifi, o da yoksa güzergâh
function kalanYol(total) {
  if (uzakKalanVar()) return Math.max(0, CS.uzakKK.d - (prog - CS.uzakKK.p));
  if (KC.d != null && Date.now() - KC.t < 20 * 60000) return Math.max(0, KC.d - (prog - KC.p0));
  return Math.max(0, total - prog);
}
/* k noktasına tahmini varış zamanı. Sürüş süresi konaklamada planlanan kalkıştan sayılır, yoldaki konaklama noktalarının gecesi eklenir (252
   konakliVaris): önceden mola sürdükçe varış saati ileri kayıyor, geceyi yolda geçiren konvoya "bugün 23.40" yazılıyordu */
function eta(k) {
  if (k === last() && gorVaris()) return gorVaris(); // izlerken varıldı (380)
  const v = uzakVaris();
  if (v && k === last()) return v;
  const t = konakliVaris(k, etaKalan);
  if (!v) return t;
  const s = konakliVaris(last(), etaKalan),
    an = Date.now();
  // geceden sonraki noktalar da yürütenin hesabından: girilmemiş kalkış saatini her telefon kendi alışkanlığından tahmin eder (252 konakOneri)
  if (konaklama() || konakPlanlari().some(i => i < k)) return t + v - s;
  // aradaki noktalar da: iki telefonun tahmini az farklıyken son YKN'nin saati varıştan sonraya düşüyordu (v260)
  return !konakPlani() && v > an && s > an ? an + ((t - an) * (v - an)) / (s - an) : t;
}
/* İzlerken yürütenin yazdığı varış; geçersizse 0. Telefonu kilitliyse konvoyun yeri arka plandan gelir (230), yazdığı saat ise kilitlendiği andan
   kalır: arada geçen süre, alınan yolun olağan süresinden ne kadar uzunsa varış o kadar gecikir (v260: kilitli telefonla yarım saat durulsa da
   varış aynı yazıyordu). Mola sürdükçe de kayar: donmuştu, kalan süre araç dururken azalıyordu. Gece gecikme değildir: konaklamada (akşam yemeğe
   de gidilir) varış, girilen kalkış saati geçtikçe gecikir; önümüzde planlı gece varsa ertesi günün kalkışı bellidir, o yere dek değişmez */
function uzakVaris() {
  const b = CS.taban,
    u = CS.uzakKK;
  if (!uzakKalanVar() || !u.va) return 0;
  const g = uzakGece();
  if (g) return prog < WPD[g] + yakinM() ? u.va : 0;
  const kon = konaklama();
  if (kon) {
    if (kon === CS.gorKon && u.va < konakKalkis(kon)) return 0; // izden görülen gece (380), yürütenin hesabında yoktu
    return u.va + (kon.kalk ? Math.max(0, Date.now() - Math.max(u.al, kon.kalk)) : 0);
  }
  const durur = uzakDurur() || !!yolMola();
  if (!b || (!durur && !(b.en && b.al > u.al))) return u.va;
  const m = EV.find(e => e.t === 'mx' && e.kon && e.ts <= u.al && e.bit > u.al),
    bas = m ? Math.max(u.al, konakKalkis(m)) : u.al;
  return u.va + (durur ? Date.now() : b.al) - bas - yolSuresi(u.p, b.p) * 1000; // duran aracın Traccar'ı uyur: süre yine işler
}
// k noktasına kalan sürüş (ms), öğrenilen sapmayla düzeltilmiş (450); bekleme ve konaklama girmez
function etaKalan(k) {
  const h = etaHam(k);
  try {
    return etaDuzelt(h);
  } catch (_) {
    return h;
  }
}
// k noktasına kalan sürüşün ham tahmini (ms): canlı yol tarifinin süresi ya da ortalama hız
function etaHam(k) {
  const total = CUM[CUM.length - 1],
    kal = Math.max(1, total - prog),
    hedef = Math.max(0, WPD[k] - prog);
  if (KC.d != null && KC.dur && Date.now() - KC.t < 20 * 60000) {
    /* tarifin süresi otomobilindir: konvoy 80 km/sa'ten (araç bu intikalde daha hızlı gidebildiyse o hızdan) hızlı sayılmaz; yola çıkınca
       varış, plandakinden yarım saat erken yazılıyordu (v260) */
    const kalGercek = kalanYol(total),
      ust = izUstHiz() < 99 ? Math.max(EN_HIZ, izUstHiz()) : EN_HIZ,
      kalSure = Math.max(
        KC.dur * YOL_PAY * (kalGercek / Math.max(1, KC.d)),
        kalGercek / ust,
        ust === EN_HIZ && rotaYolunda() ? yolSuresi(prog, total) : 0
      );
    // aradaki noktaya kalan payı yolun kendi hızlarından: köy yolu otoyoldan uzun sürer
    return kalSure * (hedef ? yolSuresi(prog, WPD[k]) / Math.max(1, yolSuresi(prog, total)) || hedef / kal : 0) * 1000;
  }
  return hedef ? (hedef / ortHiz(hedef)) * 1000 : 0;
}
// Paneldeki göstergeler (sıradaki nokta, kalan yol, hız), varış saati, yaklaşma uyarısı ve şerit saatleri
let bantYol = null; // sıradaki noktaya kalan yol (m): gostergeYaz hesaplar, sürüş bandı gösterir
function gostergeYaz(n, bitti, total) {
  bantYol = null;
  const kb = $('kBacak'),
    genislik = w => {
      if (kb._w !== w) {
        kb._w = w;
        kb.style.width = w;
      }
    },
    ibre = t => {
      const e = $('kIbre');
      if (e && e._t !== t) {
        e._t = t;
        e.style.transform = t;
      }
    };
  if (n >= 0 && !bitti) {
    /* Kalan yol güzergah üzerinden okunur (v248; önceden kuş uçuşu × 1,15 idi: Konvoy durumu 42 km derken bant 31 km yazıyordu). Rota
       dışında ya da yol verisi yokken kuş uçuşu × 1,15; yol hiçbir zaman kuş uçuşundan kısa yazılmaz (nokta geride kaldıysa oraya
       uzaklık). İzleyen yayıncıyla aynı hesabı kullanır: son yayından beri kendiliğinden ilerletilen yol kuş uçuşundan düşülür */
    const pdn = noktaYeri(n),
      izler = watchId == null && CS.izle && CS.taban,
      kus = lastFix && (watchId != null || izler) ? Math.max(0, hav(lastFix, pdn) - (izler ? Math.max(0, prog - CS.taban.p) : 0)) : 0,
      yolda_ = Math.max(0, WPD[n] - prog);
    bantYol = Math.min(kus && (offRoute || ROUTE.src === 'düz') ? kus * 1.15 : Math.max(yolda_, kus), kalanYol(total));
    const [v, o] = kmSay(bantYol);
    sayac($('kSonraki'), v, ' km', o);
    const p0 = WPD[n - 1] || 0,
      bl = WPD[n] - p0;
    genislik((bl > 0 ? Math.min(100, Math.max(0, ((prog - p0) / bl) * 100)) : 0).toFixed(1) + '%');
  } else {
    $('kSonraki').textContent = bitti ? 'Varıldı' : '–';
    $('kSonraki').dataset.v = '';
    genislik('100%');
  }
  {
    const [v, o] = kmSay(kalanYol(total));
    sayac($('kKalan'), v, ' km', o);
    $('kHalka').setAttribute('stroke-dasharray', (total ? (prog / total) * 100 : 0).toFixed(1) + ' 100');
  }
  if (speed != null) {
    const kh = Math.round(speed * 3.6);
    sayac($('kHiz'), kh, ' km/sa', 0);
    const r = Math.min(1, kh / 120);
    $('kHizYay').setAttribute('stroke-dasharray', (r * 100).toFixed(1) + ' 100');
    ibre('rotate(' + (-90 + r * 180).toFixed(1) + 'deg)');
  } else {
    $('kHiz').textContent = '–';
    $('kHiz').dataset.v = '';
    $('kHizYay').setAttribute('stroke-dasharray', '0 100');
    ibre('rotate(-90deg)');
  }
  if (!bitti && prog > 0 && !offRoute && !yolMola() && !yayinKesik()) {
    $('alt').textContent +=
      ($('alt').textContent ? ' · ' : '') +
      'Varış ~' +
      saatGun(eta(last())) +
      (() => {
        try {
          const pm = watchId != null ? etaPay(last()) : 0;
          return pm ? ' (±' + pm + ' dk)' : '';
        } catch (_) {
          return '';
        }
      })();
  }
  // yaklaşma
  const b = $('bNokta'),
    yk = !yolMola() && n >= 0 && !bitti && watchId != null && WPD[n] - prog < 2000 && !syIzBekle();
  b.classList.toggle('yakin', yk);
  if (yk && CS.yakinK !== n) {
    CS.yakinK = n;
    try {
      titret([120, 80, 120]);
    } catch (e) {}
    toast(kod(n) + ' ' + ad(n) + ' noktasına 2 km kaldı');
  }
  bantYaz(n, bitti);
  hatYaz(total);
  noktaListYaz();
}
// İzlenen konvoyun yayını 5 dakikadır gelmiyor mu. Konaklayan, varan ve duran konvoyun telefonları uyur: kesik sayılmaz (252, 380, 230).
// Güzergahı bu telefona inmemiş konvoyda (090 uzakYer) da kalan yol ve saatler uydurulmaz; yeri tazeyse (yerTaze) "Konum yok" yazılmaz
function yayinKesik() {
  if (watchId != null || !CS.izle || !CS.taban) return false;
  return !!CS.baskaYol || takipDurdu() || (tabanYas() > 5 * 60000 && !konakUykusu() && !gorVaris() && !uzakDurur());
}
/* İzlenen intikali yürüten "Durdur"a bastı (080 yayinSon): konum gelmemesi arıza değildir, "Konum yok" yerine "Durduruldu" yazar; kalan yol ve
   varış saati beklenmeden kalkar (v260). Varışı yazılan ya da konaklayan konvoyda değil */
function takipDurdu() {
  return watchId == null && !!CS.izle && !!CS.uzakSon && !varisVar() && !gorVaris() && !konakUykusu();
}
// İzlenen konvoyun son konumunun yaşı, bu telefonun saatiyle (yürütenin saati yanlış olabilir)
const tabanYas = () => Date.now() - (CS.taban.al || CS.taban.t);
const yerTaze = () => !!CS.baskaYol && !!CS.taban && (tabanYas() < 5 * 60000 || uzakDurur());
/* Sürüş bandı (v248; yolda ve izlerken üstte): sıradaki noktaya kalan yol, adı ve tahmini saati; molada ve varışta durumu yazar.
   n: sıradaki nokta (-1: yok). "Geride kaldı" kalktı (v254): iki ayrı yolun uzunluğunu karşılaştırıyor, öndeki noktayı geride
   gösteriyordu; başka yola girilince güzergah o yola uyarlanır, geçilen noktanın saati kendiliğinden yazılır (393) */
function bantYaz(n, bitti) {
  const eski = gzGecmis(); // geçmişte kalan güzergahın (155) sıradaki noktası, molası, varışı yazılmaz
  if (eski) {
    n = -1;
    bitti = false;
  }
  const kopuk = !bitti && yayinKesik() && (!eski || yerTaze()),
    m0 = !bitti && !eski && yolMola(),
    m = m0 && !(m0.kon && kopuk) ? m0 : null; // kalkış saati geçti, konum da gelmiyor: "Konaklama" değil "Konum yok" yazar
  let buyuk = '–',
    ad_ = '',
    saat = '',
    alt = n === last() ? 'varış' : 'geçiş',
    simge = 'bayrak',
    kesik = false;
  if (bitti) {
    const son = ygSonu(); // varış yazıldı, araç bitişe daha gidiyor (512)
    buyuk = son ? Math.max(50, Math.round(son / 50) * 50) + ' m' : 'Varıldı';
    ad_ = kod(last()) + ' ' + ad(last());
    simge = 'damali-bayrak';
  } else if (m) {
    buyuk = m.kon ? 'Konaklama' : 'Molada';
    ad_ = (m.kon ? konakYazi(m) : 'Başlangıç ' + saatGun(m.ts)) + (m.ilce ? ' · ' + m.ilce : ''); // panelde yinelenmez (97)
    simge = m.kon ? 'otel' : 'kahve';
  } else if (kopuk) {
    // kalan yol ve varış saati uydurulmaz, son konumun saati yazılır
    kesik = true;
    buyuk = yerTaze() ? 'Yolda' : takipDurdu() ? 'Durduruldu' : 'Konum yok';
    ad_ = 'Son konum ' + saatGun(CS.taban.t) + ' · ' + onceYaz(CS.taban.t);
    simge = yerTaze() ? 'konvoy' : takipDurdu() ? 'durdur' : 'uyari';
  } else if (n >= 0) {
    const my = myOnce(n), // konvoyun mola yeri sıradaki noktadan önceyse o yazar (455)
      bekler = kalanBekler(),
      yol_ = my ? myKalan(my) : bantYol;
    if (yol_ != null && !bekler) buyuk = yol_ < 950 ? Math.max(0, Math.round(yol_ / 50) * 50) + ' m' : km(yol_);
    ad_ = my ? my.kisa : kod(n) + ' ' + ad(n);
    const e = !bekler && (my ? my.varis() : eta(n));
    if (my) {
      alt = 'mola';
      simge = 'kahve';
    }
    if (e && isFinite(e)) {
      CS.bantN = my ? null : n; // saati saniyede bir noktanınkiyle yenilenir (370)
      saat = '~' + hm(e);
      const g = gunAdi(e);
      if (g) alt = g + ' ' + alt; // "yarın varış"
    }
  } else if (!R.length || eski) {
    // güzergah silinmiş ya da eskimiş (155), konvoya araç katıldı ya da izleme açıldı
    buyuk = 'Güzergah yok';
    ad_ = 'Kurulunca burada görünür';
    simge = 'rota';
  }
  if (offRoute && !m && !bitti) simge = 'uyari';
  ygGun(); // sıradaki dönüş (512)
  myCiz(); // mola yerinin iğnesi (455)
  sinifYaz($('hat'), 'bos', !R.length || eski); // güzergah yokken yol çizgisi de yoktur, yeri durur (31)
  sinifYaz(document.body, 'molada', !!m);
  sinifYaz(document.body, 'yer-taze', kesik && yerTaze());
  if (kesik !== document.body.classList.contains('kesik')) {
    sinifYaz(document.body, 'kesik', kesik); // panel aynısını yinelemez (30)
    if (HAT.son) hatYaz(HAT.son);
  }
  yaz($('ybKm'), buyuk);
  yaz($('ybAd'), ad_.trim());
  yaz($('ybSaat'), saat);
  if (!saat) CS.bantN = null;
  yaz($('ybAlt'), alt); // saat yoksa görünmez (31)
  simgeYaz($('yolBant').querySelector('.yol-bant-ik use'), simge);
}
// Şerit genişliği gözlemciden okunur: her çizimde düzen hesaplatılmaz (zorunlu yerleşim yok). Şerit gizliyken w 0'dır; görününce
// gözlemci bildirir ve saatler o an yazılır
const HAT = { w: 0, son: 0 };
try {
  new ResizeObserver(e => {
    const w = Math.round(e[0].contentRect.width);
    if (w && w !== HAT.w) {
      HAT.w = w;
      RC.saat = '';
      RC.hava = '';
      if (HAT.son) hatYaz(HAT.son);
    }
  }).observe($('hat'));
} catch (_) {}
// Güzergâh şeridinin saatleri: geçilenlerin geçiş saati, bulunulan nokta ve sonrakilerin tahmini varışı; konum --x oranıyla (CSS).
// İzlenen konvoydan konum gelmiyorsa "şimdi" yerine son konumun saati yazılır, sonraki saatler uydurulmaz
function hatYaz(total) {
  HAT.son = total;
  if (!HAT.w && !window.ResizeObserver) HAT.w = $('hat').clientWidth;
  const W = HAT.w - 44;
  if (W <= 0 || !total) return;
  const px = k => 22 + (W * WPD[k]) / total,
    yolda = watchId != null || !!CS.izle,
    kalk = cikisKalkis(),
    kesik = yayinKesik();
  const S = [];
  let sag = -99; // son yazılan saatin sağ kenarı
  ORD.forEach((pi, k) => {
    const s = st(k);
    let t = '',
      c = '';
    if (gecilen.has(k) || (k === last() && gorVaris())) {
      t = noktaSaati(k);
      c = 'g';
    } else if (s === 'bur' && (noktadaMi(k) || !yolda)) {
      t = kesik ? hm(CS.taban.t) : !k && kalk ? hm(kalk) : 'şimdi';
      c = 'v';
    } else if (!kesik && (prog > 0 || watchId != null || CS.izle)) t = '~' + (k === last() ? saatGun : hm)(eta(k)); // yer dar: gün yalnız varışta
    if (!t) return;
    /* uçtaki saatler şeridin kenarına yaslanır (31): kırpılmaz. Öncekine değen saat biraz sağa kayar; yine sığmazsa yazılmaz, ama
       bulunulan noktanınki ("şimdi") ve varışınki öncekinin yerini alır */
    const en = t.length * 6.7;
    let sol = !k ? 12 : k === last() ? HAT.w - 12 - en : px(k) - en / 2;
    const kay = sag + 5 - sol;
    if (kay > 0) {
      if (k === last() || (kay > 18 && c === 'v')) S.pop();
      else if (kay > 18) return;
      else sol += kay;
    }
    sag = sol + en;
    S.push([(sol + en / 2 - 22) / W, (c + (k ? (k === last() ? ' son' : '') : ' ilk')).trim(), t]);
  });
  const anah = S.map(a => a[0].toFixed(4) + a[1] + a[2]).join('|');
  if (anah !== RC.saat) {
    RC.saat = anah;
    $('hatSaat').replaceChildren(
      ...S.map(([o, c, t]) => {
        const e = document.createElement('span');
        e.className = 'hrt-saat' + (c ? ' ' + c : '');
        e.style.setProperty('--x', o.toFixed(4));
        e.textContent = t;
        return e;
      })
    );
  }
  /* şeritte hava: kutu gizliyken (tasarımda kapalı) hesaplanmaz */
  const hh = $('hatHava');
  if (HAVAN && hh && !hh.hidden) {
    const H = [];
    let sn = -99;
    ORD.forEach((pi, k) => {
      const w = HAVAN.l[pi];
      if (!w) return;
      const x = px(k);
      if (x - sn < 34) return;
      sn = x;
      H.push([(x - 22) / W, havaSimge(w), Math.round(w.t) + '°']); /* simge adı: 240 havaSimge (kod w.c) */
    });
    const ah = H.map(a => a[0].toFixed(4) + a[1] + a[2]).join('|');
    if (ah !== RC.hava) {
      RC.hava = ah;
      hh.replaceChildren(
        ...H.map(([o, s, t]) => {
          const e = document.createElement('span');
          e.className = 'hrt-saat';
          e.style.setProperty('--x', o.toFixed(4));
          e.innerHTML = (s ? ik(s) : '') + esc(t);
          return e;
        })
      );
    }
  }
}
/* Güzergahın noktaları, alt alta (v257; yaprak açılınca): geçilenin saati, sıradaki ve sonrakilerin tahmini saati, yola çıkmadan çıkıştan
   uzaklığı. Kapalı yaprakta yazılmaz; açılınca 120 çağırır */
function noktaListYaz() {
  const el = $('noktaList');
  if (!el || document.body.classList.contains('panel-kucuk')) return;
  if (!R.length || ORD.length < 2 || gzGizli()) return htmlYaz(el, '');
  const kesik = yayinKesik(),
    yolda = !CS.baskaYol && (prog > 0 || watchId != null || !!CS.izle),
    kalk = cikisKalkis(), // çıkışta konaklanıyor (252)
    kon = !kalk && konaklama(),
    plan = konakPlanlari(),
    // gecenin kalkışı: daha gidilmediyse plandaki, konaklanıyorsa girilen; geçirilmiş gecenin saati yazılmaz
    geceSaat = k =>
      plan.includes(k)
        ? (konakPlanSaat() && CFG.n.ks) || ''
        : (kon && kon.kalk && kon.ll && hav(kon.ll, noktaYeri(k)) < 30000 && konaklandi(k) && saatGun(kon.kalk)) || '',
    sira = onNokta(),
    my = myYer(), // konvoyun mola yeri (455): yoldaki sırasına
    S = ORD.map((pi, k) => {
      const vardi = k === last() && !!gorVaris(), // izlerken görülen varış (380)
        bur = noktadaMi(k) && yolda && !vardi,
        gec = (gecilen.has(k) || vardi) && !bur;
      let t = '';
      const an = gec ? noktaAni(k) : 0;
      if (gec) t = an ? saatGun(an) : '';
      else if (kalanBekler() && !bur)
        t = ''; // yolu hesaplanıyor
      else if (bur) t = kesik ? saatGun(CS.taban.t) : !k && kalk ? saatGun(kalk) : 'şimdi';
      else if (!yolda) t = k ? km(WPD[k]) : '';
      else if (!kesik) t = '~' + saatGun(eta(k));
      return (
        '<div class="nk' +
        (gec ? ' g' : bur || (yolda && k === sira) ? ' s' : '') +
        '" role="listitem"><span class="kes"><small>' +
        esc(kod(k)) +
        '</small>' +
        esc(ad(k)) +
        '</span><b>' +
        esc(t) +
        '</b>' +
        (konakNoktasi(k) ? '<i>Konaklama' + (geceSaat(k) && ' · kalkış ' + esc(geceSaat(k))) + '</i>' : '') +
        '</div>'
      );
    });
  if (my)
    S.splice(
      WPD.findIndex((w, k) => w > my.d || k === last()),
      0,
      '<div class="nk m" role="listitem"><button type="button" class="kes"><small>Mola</small>' +
        esc(my.kisa) +
        '</button><b>' +
        (!yolda ? km(my.d) : kesik || kalanBekler() || my.m < 0 ? '' : '~' + saatGun(my.varis())) +
        '</b></div>'
    );
  htmlYaz(el, S.join(''));
}
let HAVAN = null;
// Güzergâh noktalarının anlık havası (şeritte gösterilir; şerit havası gizliyken istenmez)
async function havaNoktalar() {
  if (!PTS || !PTS.length) return;
  const hh = $('hatHava');
  if (!hh || hh.hidden) return;
  if (GUV) {
    /* güvenli mod: konum göndermeden Türkiye geneli tablodan (235) */
    const j = await havaTablo();
    if (!j) return;
    HAVAN = { y: yon, l: PTS.map(p => htrAnlik(j, [+p[4], +p[5]])) };
    RC.hava = '';
    render(false);
    return;
  }
  try {
    const u =
      'https://api.open-meteo.com/v1/forecast?latitude=' +
      PTS.map(p => (+p[4]).toFixed(3)).join(',') +
      '&longitude=' +
      PTS.map(p => (+p[5]).toFixed(3)).join(',') +
      '&current=temperature_2m,weather_code&timezone=auto';
    const j = await (await fetch(u)).json();
    const arr = Array.isArray(j) ? j : [j];
    HAVAN = { y: yon, l: arr.map(d => ({ c: (d.current || {}).weather_code, t: (d.current || {}).temperature_2m })) };
    RC.hava = '';
    render(false);
  } catch (e) {}
}
setTimeout(havaNoktalar, 2500);
setInterval(havaNoktalar, 30 * 60000);
const GSK = { l: [], t: 0 };
// Nokta geçilince ekranda kısa kart, titreşim, ses ve (birden çok geçiş birikirse tek) sesli duyuru
function gecisEfekt(k) {
  const a = $('gecAnim');
  yaz($('gecYazi'), kod(k) + ' ' + ad(k) + ' geçildi');
  /* canlandırma iki kare sonra yeniden başlatılır (zorunlu yerleşim okuması yok) */
  a.classList.remove('on');
  requestAnimationFrame(() => requestAnimationFrame(() => a.classList.add('on')));
  try {
    titret([60, 40, 60, 40, 160]);
  } catch (e) {}
  GSK.l.push(k);
  clearTimeout(GSK.t);
  GSK.t = setTimeout(() => {
    const l = GSK.l.splice(0);
    if (!l.length) return;
    const s = l[l.length - 1];
    soyle(l.length === 1 ? ad(s) + ' kontrol noktası geçildi' : l.length + ' kontrol noktası geçildi. Son nokta ' + ad(s), 'gec' + s, 600);
  }, 1200);
  sesCal(
    [660, 880, 1320].map((f, i) => [f, i * 0.12, 0.14]),
    0.12
  );
  clearTimeout(CS.gecT);
  CS.gecT = setTimeout(() => a.classList.remove('on'), 2500);
}
// Eski 3B görünümünün kalıntısı: açık kalmış kayıt bir kez kapatılır
try {
  if (store.get('it_3b')) store.set('it_3b', 0);
} catch (e) {}
// ---- Gece görüşü: haritayı değiştirmez, yalnız karartır (body.gg; bkz. 40-harita.css) ----
// Güneşin ufka göre yüksekliği (derece) — gece görüşünün "otomatik" kipi için
function gunesAcisi(lat, lng, t) {
  const d = new Date(t),
    gun = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5,
    saat = d.getUTCHours() + d.getUTCMinutes() / 60;
  const g = ((2 * Math.PI) / 365) * (gun - 1 + (saat - 12) / 24),
    dek = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g),
    ed = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)),
    ts = saat * 60 + ed + 4 * lng,
    ha = ((ts / 4 - 180) * Math.PI) / 180,
    la = (lat * Math.PI) / 180;
  return (Math.asin(Math.sin(la) * Math.sin(dek) + Math.cos(la) * Math.cos(dek) * Math.cos(ha)) * 180) / Math.PI;
}
// Gece görüşü kipini uygular: açık / kapalı / otomatik (güneş ufkun 3° altındaysa); menüde durumu yazar.
// sessiz: bildirim gösterilmez (gün batımında harita değişimiyle tek bildirim: 030). Gece görüşü bu çağrıda açıldıysa true döner
function ggUygula(sessiz) {
  const m = store.get('it_gg') || 'oto';
  menuDurum('bGG', m === 'oto' ? 'Otomatik' : m === 'acik' ? 'Açık' : 'Kapalı', m === 'acik' ? 'olumlu' : '');
  let gece = false;
  if (m === 'acik') gece = true;
  else if (m === 'oto') gece = gunGeceMi(); // güzergah yokken (155) de kararır (030)
  let acildi = false;
  if (gece !== document.body.classList.contains('gg')) {
    document.body.classList.toggle('gg', gece);
    acildi = gece;
    if (gece && CS.ggIlk && sessiz !== true) toast('Gece görüşü modu açıldı');
  }
  CS.ggIlk = true;
  return acildi;
}
$('bGG').onclick = () => {
  const m = store.get('it_gg') || 'oto',
    y = m === 'oto' ? 'acik' : m === 'acik' ? 'kapali' : 'oto';
  store.set('it_gg', y);
  ggUygula();
};
setInterval(ggUygula, 5 * 60000);
setTimeout(ggUygula, 1200);
