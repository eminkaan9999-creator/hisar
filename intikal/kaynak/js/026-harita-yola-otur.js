/* ===== Konumu altındaki yola oturtma (v253) =====
   Kullanıcının isteği: haritadaki araç, geçilen yol ve gidiş yönü yoldan çıkmasın. GPS birkaç metre oynar, uydu görüntüsü de çizili yola
   tam oturmaz: araç bölünmüş yolun iki yakasının ortasında, tarlanın içinde görünüyordu. Konum, kendi haritamızın yol verisindeki (025) en
   uygun yola taşınır: yakın olan, gidiş yönüne uyan (tek yönlü yolda o yönün yakası) ve az önce üstünde gidilen yol yeğlenir; yakında yol
   yoksa (kışla içi, arazi) konum olduğu gibi kalır. Yalnız GÖRÜNTÜ içindir: yayınlanan satır, MGRS, yol özeti, hız ve saatler telefonun
   verdiği konumdan yazılır. Konum hiçbir yere gönderilmez. */

const yvYon = (dx, dy) => ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360; // karedeki doğrultu (y aşağı) → kuzeyden derece
// Karedeki yer (k: kare, x ve y 0–1) → [enlem, boylam]
const yvLL = (k, x, y) => [(Math.atan(Math.sinh(Math.PI * (1 - (k[1] + y) / 4096))) * 180) / Math.PI, ((k[0] + x) / 8192) * 360 - 180];

/* Konumun oturduğu yer: { ll, d: konuma uzaklık (m), yon: yolun gidiş yönü (derece; bilinmiyorsa null), h: hat, n: hattaki parça, ters: hattın
   çiziminin tersine mi gidiliyor, x, y, k, M: karedeki yeri }; uygun yol yoksa ya da kare bellekte değilse null.
   s: { yon: gidiş yönü, sp: hız (m/sn), acc: doğruluk (m), on: önceki sonuç, H: önceki yerin önündeki hatlar, esik: aranacak uzaklık (m) } */
function yolOturt(ll, s) {
  const [X, Y] = yvKare(ll),
    k = [Math.floor(X), Math.floor(Y)],
    q = YV.get(k.join('/'));
  if (!q || !q.K) return null;
  const x = X - k[0],
    y = Y - k[1],
    M = 4891.97 * Math.cos((ll[0] * Math.PI) / 180), // karenin kenarı (m)
    esik = s.esik || Math.min(45, 18 + 1.5 * (s.acc || 10)),
    r = esik / M,
    hizli = s.yon != null && s.sp > 4;
  let en = null;
  for (const h of q.K.yol) {
    const { P, k: b } = h;
    if (x < b[0] - r || y < b[1] - r || x > b[2] + r || y > b[3] + r) continue;
    // hızlı giderken servis yolu, ara sokak ve kavşak kolu daha az olasıdır; az önce üstünde gidilen yol yeğlenir
    const pay =
      (h.tip === 'service' && s.sp > 12 ? 12 : h.tip === 'minor' && s.sp > 20 ? 8 : h.kol && s.sp > 17 ? 3 : 0) -
      ((s.on && s.on.h === h) || (s.H && s.H.has(h)) ? 6 : 0);
    for (let n = 0; n + 3 < P.length; n += 2) {
      const dx = P[n + 2] - P[n],
        dy = P[n + 3] - P[n + 1],
        L2 = dx * dx + dy * dy;
      if (!L2) continue;
      const t = Math.max(0, Math.min(1, ((x - P[n]) * dx + (y - P[n + 1]) * dy) / L2)),
        px = P[n] + t * dx,
        py = P[n + 1] + t * dy,
        d = Math.hypot(x - px, y - py) * M;
      if (d > esik) continue;
      let ters = h.ty < 0,
        a = yvYon(ters ? -dx : dx, ters ? -dy : dy),
        f = s.yon == null ? 0 : Math.abs(aciFark(a, s.yon));
      if (!h.ty && f > 90) {
        ters = true;
        a = (a + 180) % 360;
        f = 180 - f;
      }
      // giderken yönü uymayan yol (üstten ya da alttan geçen yol, karşı yaka) alınmaz
      if (hizli && f > 55) continue;
      const puan = d + f * 0.15 + pay;
      if (!en || puan < en.puan) en = { puan, d, yon: h.ty || s.yon != null ? a : null, h, n, ters, x: px, y: py, k, M };
    }
  }
  if (en) en.ll = yvLL(k, en.x, en.y);
  return en;
}
/* Oturulan yerden gidiş yönünde yolun devamı: { P: noktalar, C: başlangıçtan uzaklıkları (m), H: geçilen hatlar }; en çok boy metre. Hat
   bitince ucuna değen ve en az dönen yolla, karenin kenarında komşu karedeki aynı yolla sürer; devamı yoksa orada biter */
function yolOnu(o, boy) {
  const P = [o.ll],
    C = [0],
    H = new Set();
  let { h, n, ters, x, y, yon, k, M } = o,
    top = 0;
  for (let tur = 0; tur < 24; tur++) {
    H.add(h);
    for (let i = ters ? n : n + 2; i >= 0 && i + 1 < h.P.length && top < boy; i += ters ? -2 : 2) {
      const dx = h.P[i] - x,
        dy = h.P[i + 1] - y,
        d = Math.hypot(dx, dy) * M;
      if (d < 0.5) continue;
      yon = yvYon(dx, dy);
      x = h.P[i];
      y = h.P[i + 1];
      top += d;
      P.push(yvLL(k, x, y));
      C.push(top);
    }
    if (top >= boy) break;
    const q = YV.get(k.join('/')),
      e = 2.5 / M;
    let en = null;
    for (const z of (q && q.K && q.K.yol) || []) {
      if (H.has(z) || x < z.k[0] - e || y < z.k[1] - e || x > z.k[2] + e || y > z.k[3] + e) continue;
      for (let i = 0; i + 1 < z.P.length; i += 2) {
        if (Math.abs(z.P[i] - x) > e || Math.abs(z.P[i + 1] - y) > e) continue;
        for (const t of z.ty > 0 ? [false] : z.ty < 0 ? [true] : [false, true]) {
          const j = t ? i - 2 : i + 2;
          if (j < 0 || j + 1 >= z.P.length) continue;
          const f = Math.abs(aciFark(yon, yvYon(z.P[j] - z.P[i], z.P[j + 1] - z.P[i + 1]))) + (z.tip === h.tip ? 0 : 8);
          if (f < 75 && (!en || f < en.f)) en = { f, h: z, n: t ? j : i, ters: t };
        }
      }
    }
    if (en) {
      ({ h, n, ters } = en);
      continue;
    }
    const s = yolOturt(P[P.length - 1], { yon, sp: 10, esik: 8 });
    if (!s || (s.k[0] === k[0] && s.k[1] === k[1])) break;
    ({ h, n, ters, x, y, k, M } = s);
  }
  return { P, C, H };
}
// Yolun P kısmı boyunca ll'nin yeri: { d: başlangıçtan uzaklık (m), off: yola uzaklık (m), i: önceki köşe }
function yolOnuBul({ P, C }, ll) {
  const kx = 111320 * Math.cos((ll[0] * Math.PI) / 180);
  let en = { d: 0, off: Infinity, i: 0 };
  for (let i = 0; i + 1 < P.length; i++) {
    const ax = (P[i][1] - ll[1]) * kx,
      ay = (P[i][0] - ll[0]) * 111320,
      dx = (P[i + 1][1] - P[i][1]) * kx,
      dy = (P[i + 1][0] - P[i][0]) * 111320,
      u = dx * dx + dy * dy,
      t = u ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / u)) : 0,
      off = Math.hypot(ax + t * dx, ay + t * dy);
    if (off < en.off) en = { d: C[i] + t * (C[i + 1] - C[i]), off, i };
  }
  return en;
}

/* Bu telefonun (izlerken izlenen konvoyun) son konumunun yola oturtulmuş hâli. ham: hesabın yapıldığı konum (dizinin kendisi), o: sonuç,
   on: yolun önümüzdeki kısmı, ara: önceki yerle arasında geçilen yol köşeleri, y0: yön ölçüsünün başladığı konum, yon: gidiş yönü,
   t: konumun zamanı, hizT: araç hızında görüldüğü son an, bekler: harita karesi beklenen konum */
const YO = { ham: null, o: null, on: null, ara: [], y0: null, yon: null, t: 0, hizT: 0, bekler: null };
/* Yeni konumu yola oturtur; aynı konum için yeniden hesaplanmaz. Dönen: yolOturt sonucu ya da null (konum olduğu gibi çizilir).
   s: { sp: hız, yon: telefonun bildirdiği yön (yoksa konumlardan), acc, t, arac: telefon araçta (yavaşken de yolda tutulur) } */
function yolaOtur(ll, s) {
  if (YO.ham === ll) return YO.o;
  const sp = s.sp || 0,
    t = s.t || Date.now(),
    once = YO.o,
    on = YO.on;
  YO.ara = [];
  if (!YO.y0 || hav(YO.y0, ll) > 3000 || Math.abs(t - YO.t) > 120000) {
    // ilk konum ya da uzun ara: eski yön ve yol geçersiz
    YO.y0 = ll;
    YO.yon = YO.o = YO.on = null;
  } else if (hav(YO.y0, ll) > 15) {
    YO.yon = aracYon(YO.y0, ll);
    YO.y0 = ll;
  }
  if (s.yon != null && s.yon >= 0 && sp > 2) YO.yon = +s.yon;
  if (sp > 3.5) YO.hizT = t;
  YO.ham = ll;
  YO.t = t;
  // duran araç son yerinde kalır: konum oynadıkça yer değiştirmez (ışıkta bekleyiş)
  if (YO.o && sp < 1.5 && hav(YO.o.ham, ll) < 30) {
    YO.on = null;
    return YO.o;
  }
  yolVerisiAl(ll);
  // birazdan girilecek kare önceden iner: kare değişirken araç yoldan ayrılıp dönmesin
  if (sp > 3 && YO.yon != null) {
    const m = Math.min(1500, sp * 30) / 111320,
      a = (YO.yon * Math.PI) / 180;
    yolVerisiAl([ll[0] + m * Math.cos(a), ll[1] + (m * Math.sin(a)) / Math.cos((ll[0] * Math.PI) / 180)]);
  }
  let o = null;
  // yürüyen kişi yola çekilmez: yalnız araç hızında görülen (90 sn içinde) ya da intikali yürüten telefon
  if (sp > 3.5 || (s.arac && sp > 1.5) || (YO.o && t - YO.hizT < 90000))
    try {
      o = yolOturt(ll, {
        yon: YO.yon,
        sp,
        acc: s.acc,
        on: YO.o,
        H: YO.on && YO.on.H,
        esik: sp > 3.5 ? 0 : Math.min(30, 12 + (s.acc || 10))
      });
    } catch (_) {}
  if (o) {
    o.ham = ll;
    if (once && on && YO.o) {
      const b = yolOnuBul(on, o.ll);
      if (b.off < 8) YO.ara = on.P.slice(1, b.i + 1);
    }
  }
  YO.on = o && sp > 1.5 && o.yon != null ? yolOnu(o, Math.min(400, sp * 12 + 60)) : null;
  return (YO.o = o);
}
// Yolun önümüzdeki kısmında d metre ilerisi (kısım bitince son noktası)
function yolOnuYer(d) {
  const { P, C } = YO.on;
  let i = 0;
  while (i + 1 < C.length && C[i + 1] < d) i++;
  if (i + 1 >= P.length) return P[P.length - 1];
  const t = Math.max(0, (d - C[i]) / (C[i + 1] - C[i] || 1));
  return [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t];
}
// Son konumdan beri yolda ilerlenmiş sayılan uzaklık (m): iki GPS (izlerken iki yayın) arasında araç yol boyunca kayar
function yolIlerlemis() {
  const yas = (Date.now() - (watchId == null && CS.izle && CS.taban ? CS.taban.al || CS.taban.t : lastFixT || 0)) / 1000;
  return speed > 2 && yas > 0 && yas < 15 && !yolMola() ? Math.min(speed * yas, 330) : 0;
}
/* Son konum yola oturduysa aracın yol üstünde şu anki yeri: { ll, yon: yolun oradaki yönü, ara: son konumdan beri geçilen köşeler };
   oturmadıysa null */
function yolYeri() {
  if (!lastFix || YO.ham !== lastFix || !YO.o) return null;
  if (!YO.on || YO.on.P.length < 2) return { ll: YO.o.ll, yon: YO.o.yon, ara: [] };
  const { P, C } = YO.on,
    top = C[C.length - 1],
    d = Math.min(yolIlerlemis(), top),
    a = yolOnuYer(Math.max(0, Math.min(d, top - 20) - 5)),
    b = yolOnuYer(Math.min(top, d + 30));
  return { ll: yolOnuYer(d), yon: hav(a, b) > 3 ? aracYon(a, b) : YO.o.yon, ara: P.filter((p, i) => i && C[i] < d) };
}
/* Araç çizili güzergahın yolunda mı: öyleyse çizgiye oturtulur ve onun boyunca kayar; değilse (başka yol, geri dönüş, tesiste park,
   yol verisi olmayan düz güzergah) altındaki yola oturtulur */
function rotaYolunda() {
  return (
    !offRoute &&
    !CS.yanYol &&
    !YG.dis &&
    !CS.kenar &&
    R.length > 1 &&
    (ROUTE || {}).src !== 'düz' &&
    (!lastFix || CS.rotaD == null || Math.abs(CS.rotaD - prog) < 400)
  );
}
// Son konumun güzergahtaki yerini yazar (r: projeSurekli sonucu): kenar = duruyor ve yoldan uzakta (tesis, park yeri)
function rotaYeriYaz(r, acc) {
  CS.rotaD = r.d;
  CS.kenar = speed > 3 ? 0 : CS.kenar || r.off > Math.max(60, 2 * Math.min(60, acc || 20)) ? 1 : 0;
  ygSapma(r.off, acc); // dönüş kaçtı mı (512)
}
/* Aracın haritada çizildiği yer: güzergahın yolundaysa çizgide, değilse yola oturtulmuş son konumu; yakında yol yoksa bildirdiği konum.
   Kayıtlarda ve gönderilenlerde aracYeri (050) kullanılır */
function aracGor() {
  if (!lastFix || rotaYolunda()) return pointAt(prog);
  const ll = lastFix;
  if (YO.ham !== ll) yolaOtur(ll, { sp: speed, t: lastFixT, acc: watchId != null ? CS.acc : 15, arac: 1 });
  if (!YO.o && YO.bekler !== ll && speed > 1.5 && !yvHazir(ll)) {
    // karesi daha inmemiş: inince bir kez daha bakılır (konum başına bir kez; yakında yol yoksa ya da kare inmiyorsa döngüye girmesin)
    YO.bekler = ll;
    Promise.resolve(yolVerisiAl(ll)).then(() => {
      if (lastFix !== ll || YO.ham !== ll || YO.o || !yvHazir(ll)) return;
      YO.ham = null;
      if (aracGor() !== ll) render(false);
    });
  }
  return YO.o ? YO.o.ll : ll;
}
/* Başka bir aracın haritadaki yeri (480, 750): yakından bakılırken ve giderken altındaki yola oturur; kişi, duran ve uzaktaki araç bildirdiği
   yerdedir. M: aracın işaret kaydı (M.yo: son oturtma), tekrar: harita karesi inince yeniden çizen iş, H: işaretin haritası */
function aracYolda(o, M, tekrar, H = map) {
  const ll = o.ll;
  if (M.yoH === ll) return M.yo ? M.yo.ll : ll;
  const once = M.yo;
  M.yo = null;
  M.yoH = ll;
  if (o.tur === 'kisi' || H.getZoom() < 13 || !H.getBounds().pad(0.3).contains(ll)) {
    M.yoH = null; // yaklaşılınca yeniden bakılır
    return ll;
  }
  // duran araç son oturduğu yerde kalır
  if (!(o.sp > 3.5)) {
    if (once && hav(once.ham, ll) < 30) M.yo = once;
    return M.yo ? M.yo.ll : ll;
  }
  const yon = typeof o.hd === 'number' && o.hd >= 0 ? o.hd : M.hd;
  M.yo = yolOturt(ll, { yon, sp: o.sp, acc: 15, on: once });
  if (M.yo) M.yo.ham = ll;
  else if (!yvHazir(ll))
    Promise.resolve(yolVerisiAl(ll)).then(() => {
      if (M.yoH !== ll || !yvHazir(ll)) return;
      M.yoH = null;
      tekrar();
    });
  return M.yo ? M.yo.ll : ll;
}

/* Çizgiyi seyreltir: tol metreden (sn verilirse saati de sn saniyeden) çok değişmeyecekse aradaki noktayı atar; P: [enlem, boylam, zaman?]
   Uçlar, virajlar ve duruşlar kalır */
function cizgiSade(P, tol, sn) {
  const n = P.length;
  if (n < 3) return P;
  const kx = 111320 * Math.cos((P[0][0] * Math.PI) / 180),
    X = P.map(p => p[1] * kx),
    Y = P.map(p => p[0] * 111320),
    tut = new Uint8Array(n),
    S = [[0, n - 1]];
  tut[0] = tut[n - 1] = 1;
  while (S.length) {
    const [a, b] = S.pop(),
      dx = X[b] - X[a],
      dy = Y[b] - Y[a],
      u = dx * dx + dy * dy;
    let en = 1,
      j = 0;
    for (let i = a + 1; i < b; i++) {
      const t = u ? Math.max(0, Math.min(1, ((X[i] - X[a]) * dx + (Y[i] - Y[a]) * dy) / u)) : 0;
      let s = Math.hypot(X[i] - X[a] - t * dx, Y[i] - Y[a] - t * dy) / tol;
      if (sn) s = Math.max(s, Math.abs(P[i][2] - P[a][2] - t * (P[b][2] - P[a][2])) / (sn * 1000));
      if (s > en) {
        en = s;
        j = i;
      }
    }
    if (j) {
      tut[j] = 1;
      S.push([a, j], [j, b]);
    }
  }
  return P.filter((p, i) => tut[i]);
}
