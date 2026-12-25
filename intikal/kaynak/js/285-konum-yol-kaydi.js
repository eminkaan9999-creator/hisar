// ===== Yol kaydı: kabul edilen her konumdan hareketin kısa özeti (güzergâhsız harekette de bilgi notu kendiliğinden yazılsın) =====
/* Kayıt (it_yolKaydi; intikal izinden (it_iz_<yön>) ayrı, en çok birkaç on KB):
   { v: 1,
     b: {t, ll, a, ad, r}       dönemin başladığı yer ve an (dönemin ilk konumu),
     h: {t} | null              hareketin başladığı an (başlangıç yerinden belirgin uzaklaşılan ilk konum),
     d: [{t, ll, ad, r, s}]     duraklamalar (15 dk+ aynı yerde; s: yeniden hareket anı, 0: sürüyor), en çok 20; dt: toplam sayısı,
     g: [{ad, t, ll}]           sırayla geçilen yerleşimler (tekrarsız), en çok 12,
     m                          hareketten beri gidilen yol (m, düz parçalarla; duruştaki konum oynaması sayılmaz),
     s: {t, ll, a, sp, ad, yol} son konum ve adı,
     c: {t, ll, m}              duruş adayı (bu konumdan beri aynı yerde), u: {n, t} uzaklaşma sayacı, z: yol ölçümünün son noktası,
     k: {d, z, bekle}           dönüş noktası (aşağıda) }
   r: ad bir yol adıdır (yakında yerleşim bulunamadı). Ad bulunamazsa metinde MGRS yazılır. Hiçbir yere istek gitmez.
   Dönüş noktası: konumsuz geçen bir aradan (uygulama kapalı, ekran kilitli) hemen önceki hâl (d; dönemin ilk konumunda null: dönem
   geriye, daha eski konumlara uzayabilsin) ve o andan beri gelen konumlar (z: [t, enlem, boylam, doğruluk, hız]; 10 sn'de bire
   seyreltilir). Arka plan izinden sonradan gelen eski konumlar z'ye zaman sırasıyla yerleştirilir ve kayıt d'den yeniden kurulur:
   boşluk gerçek konumlarla dolar (boşluktan duraklama çıkarılmaz), boşluk boyunca düz çizgiyle sayılmış yol ikinci kez eklenmez. */
const YK_ANAH = 'it_yolKaydi',
  YK_DONEM = 4 * 3600e3, // 4 saatten uzun duruş ya da konumsuzluktan sonra yeni dönem başlar
  YK_DURAK = 15 * 60000, // 15 dakika aynı yerde kalmak duraklama sayılır (intikaldeki kendiliğinden duraklama gibi)
  YK_BOSLUK = 2 * 60000, // bu kadar konumsuz aradan sonra dönüş noktası tutulur (aradaki konumlar arka plan izinden sonra gelebilir)
  YK_TAMPON = 300, // dönüş noktasından beri en çok bu kadar konum tutulur (10 sn'de bir, ≈50 dk); aşılınca dönüş noktası bırakılır
  YK_GERI = 12 * 3600e3, // dönemin ilk konumundan en çok bu kadar eski konum döneme eklenir
  YK_ILERI = 10 * 60000; // saat farkı payı: bundan ileri zamanlı konum alınmaz; kayıt bundan ileride kalmışsa (saat geri alındı) baştan başlar
let YK_AD = null; // yeniden kurarken ad önbelleği (ykAdAra)
let YK = ykYukle();
// Kayıt geçerli biçimde mi
function ykGecerli(k) {
  const llOk = x => Array.isArray(x) && x.length === 2 && isFinite(x[0]) && isFinite(x[1]);
  return !!(k && k.v === 1 && k.b && llOk(k.b.ll) && k.s && llOk(k.s.ll) && isFinite(k.s.t) && Array.isArray(k.d) && Array.isArray(k.g));
}
// Kaydı okur; bozuk ya da tanınmayan biçimdeyse yok sayılır (bozuk dönüş noktası yalnız kendisi atılır)
function ykYukle() {
  try {
    const k = store.get(YK_ANAH);
    if (!ykGecerli(k)) return null;
    if (k.k && !(Array.isArray(k.k.z) && (k.k.d === null || ykGecerli(k.k.d)))) delete k.k;
    if (k.k && k.k.bekle) setTimeout(ykGuncel, 0); // yeniden kurulması beklenirken kapanmış
    return k;
  } catch (_) {
    return null;
  }
}
// Kaydı saklar: olaylarda (hareket, duraklama, yeni yer) hemen, öbür konumlarda en çok 15 sn'de bir
function ykKaydet(hemen) {
  if (!YK) return;
  if (!hemen && Date.now() - (ykKaydet.t || 0) < 15000) {
    ykKaydet.bekle = 1;
    return;
  }
  ykKaydet.t = Date.now();
  ykKaydet.bekle = 0;
  try {
    store.set(YK_ANAH, YK);
  } catch (_) {}
}
// Uygulama arka plana geçerken ya da kapanırken bekleyen kayıt yazılır
addEventListener('pagehide', () => {
  if (ykKaydet.bekle) ykKaydet(true);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && ykKaydet.bekle) ykKaydet(true);
});
// Son 4 saatte konum gelmişse geçerli kayıt (bekleyen eski konumlar önce işlenir); yoksa null
function ykGuncel() {
  if (YK && YK.k && YK.k.bekle) ykYenidenKur();
  const fark = YK && YK.s ? Date.now() - YK.s.t : null;
  return fark != null && fark < YK_DONEM && fark > -YK_ILERI ? YK : null;
}
/* Bu telefon ll'den ayrılıp yola devam ediyorsa hareket anı, yoksa 0: dönem ll'nin yanında başlamış, m metreden çok gidilmiş ve ayrıldıktan
   sonra (t'den önce) 15 dakikalık duruş yok (başka yerde toplanıp oradan yola çıkan, ll'den çıkmış sayılmaz) */
function ykAyrildi(ll, m, t = Infinity) {
  try {
    const k = ykGuncel();
    return k && k.h && k.m > m && hav(k.b.ll, ll) < 1500 && !k.d.some(d => d.t >= k.h.t && d.t < t) ? k.h.t : 0;
  } catch (_) {
    return 0;
  }
}
// Ad araması; yeniden kurarken (YK_AD) aynı tür ve aynı kare (yerleşimde ≈250 m, yolda ≈50 m) için bir kez aranır
function ykAdAra(tur, ll, f) {
  const A = YK_AD;
  if (!A) return f();
  const kat = tur === 'r' ? 2000 : 400,
    a = tur + ':' + Math.round(ll[0] * kat) + ':' + Math.round(ll[1] * kat);
  if (!A.M.has(a)) A.M.set(a, f());
  return A.M.get(a);
}
/* Yeniden kurulan kayıtta önceden bulunmuş adlar korunur (harita o bölgeyi artık göstermiyor olabilir): adı bulunamayan (ya da yalnız
   yol adı bulunan) başlangıç ve duraklama yerine önceki kayıtta 100 m içindeki aynı yerin adı yazılır (yerleşim adı yol adından
   önce); önceki kayıtta olup yeniden kurulanda olmayan geçilen yer (dönem içindeyse) zamanına göre eklenir. Ad yalnız bulunduğu yerin
   100 m'sinde kullanılır: yeniden kurmalar arasında başka yere kaymaz. */
function ykAdKoru(Y, L) {
  const yerler = [];
  L.forEach(E => {
    if (E) [E.b].concat(E.d).forEach(e => e && e.ad && yerler.push(e));
  });
  [Y.b].concat(Y.d).forEach(e => {
    if (e.ad && !e.r) return;
    let en = null;
    for (const o of yerler) if (hav(o.ll, e.ll) < 100 && (!en || (en.r && !o.r))) en = o;
    if (en && (!e.ad || !en.r)) {
      e.ad = en.ad;
      e.r = en.r ? 1 : 0;
    }
  });
  const g = Y.g.slice();
  L.forEach(E => {
    if (E)
      E.g.forEach(e => {
        if (e.ad && e.t >= Y.b.t && e.t <= Y.s.t && !g.some(x => x.ad === e.ad)) g.push(e);
      });
  });
  if (g.length > Y.g.length) Y.g = g.sort((a, b) => a.t - b.t).slice(-12);
}
/* Yeniden kurarken haritanın yüklü yerleşimleri bir kez okunur (yerelYerAdi ile aynı süzgeç; o her aramada bütün parçaları tarar,
   yüzlerce konum için yavaş kalır) */
function ykHaritaYerlesim(ll, km) {
  const A = YK_AD;
  if (!A.Y) {
    A.Y = [];
    try {
      const m = VK.m;
      if (m && VK.hazir)
        for (const f of m.querySourceFeatures('openmaptiles', { sourceLayer: 'place' })) {
          const p = f.properties || {},
            g = f.geometry;
          if (p.name && g && g.type === 'Point' && /^(city|town|village|suburb|quarter|neighbourhood|hamlet)$/.test(p.class || ''))
            if (!LATIN_DISI.test(p['name:tr'] || p.name))
              A.Y.push({ ll: [g.coordinates[1], g.coordinates[0]], ad: String(p['name:tr'] || p.name) });
        }
    } catch (_) {}
  }
  let en = null;
  for (const e of A.Y) {
    const d = hav(ll, e.ll);
    if (d < km * 1000 && (!en || d < en.d)) en = { d, ad: e.ad };
  }
  return en ? en.ad : null;
}
// Konumun yerleşim adı: 1,5 km içindeki güzergâh noktası, yoksa kendi haritamızdaki en yakın yerleşim (km içinde), yoksa (uydu
// açıkken çizim harita yüklü değildir) 5 km içindeki ilçe merkezi; yoksa ''
function ykYerlesim(ll, km) {
  return ykAdAra('y' + km, ll, () => {
    try {
      let en = null;
      (PTS || []).forEach(p => {
        const ad = noktaAdi(p),
          d = hav(ll, [+p[4], +p[5]]);
        if (ad && isFinite(d) && d < 1500 && (!en || d < en.d)) en = { d, ad };
      });
      if (en) return en.ad.slice(0, 40);
    } catch (_) {}
    return String((YK_AD ? ykHaritaYerlesim(ll, km) : yerelYerAdi(ll, km)) || ilceAdi(ll, Math.min(km, 5) * 1000)).slice(0, 40);
  });
}
// Üzerinde bulunulan yolun adı (40 m içinde); yoksa ''
function ykYolAdi(ll) {
  return ykAdAra('r', ll, () => String(gpsYolAdi(ll) || '').slice(0, 40));
}
// Olay yerinin adı: yerleşim, yoksa üzerinde bulunulan yol (r: 1); ikisi de yoksa boş
function ykAdBul(ll) {
  const ad = ykYerlesim(ll, 8);
  if (ad) return { ad, r: 0 };
  const yol = ykYolAdi(ll);
  return { ad: yol, r: yol ? 1 : 0 };
}
// Yeni dönem: kayıt bu konumdan baştan başlar
function ykYeniDonem(ll, t, acc) {
  const a = ykAdBul(ll);
  return {
    v: 1,
    b: { t, ll, a: Math.round(acc), ad: a.ad, r: a.r },
    h: null,
    d: [],
    g: [],
    m: 0,
    s: null,
    c: { t, ll, m: 0 },
    u: { n: 0, t: 0 },
    z: ll
  };
}
/* Bir yerden ayrılış: o yerden belirgin uzak (en az 150 m, kaba konumda doğruluğun iki katı) iki konum üst üste gelince ayrılış anı
   döner: o yerden uzaklaşılan ilk konumun zamanı (uzun aradan sonraki ilk konumda aradaki yol ÷ hızla geriye doğru tahmin; yürüyen
   kişide kendi hızı). Ayrılış yoksa 0. Sayaç kayıtta (u) tutulur. */
function ykAyrilis(Y, uz, yar, acc, t, ara, sp) {
  const u = Y.u || (Y.u = { n: 0, t: 0 });
  if (uz > yar) {
    if (!u.t) u.t = ara > 60000 ? Math.max(t - ara, t - ((uz - yar) / (sp > 0.5 ? sp : 8)) * 1000) : t;
  } else u.t = 0;
  if (uz > Math.max(yar, acc * 2)) u.n++;
  else u.n = 0;
  if (u.n < 2) return 0;
  const c = Math.round(u.t || t);
  Y.u = { n: 0, t: 0 };
  return c;
}
/* Sıradaki tek konumu kayda işler ve kaydı döndürür (saklamaz). n: [t, enlem, boylam, doğruluk, hız | null]. O.olay: hemen
   saklanacak bir değişiklik oldu (hareket, duraklama, yeni yer); O.adsiz: son konuma ad aranmaz (yeniden kurarken ara konumlar).
   Aynı konum (aynı an ya da 1 sn içinde aynı yer; iki izleyiciden gelir) ve sıradan eski konum değişiklik yapmaz. */
function ykAdim(Y, n, O) {
  const t = n[0],
    ll = [n[1], n[2]],
    acc = n[3],
    sp = n[4],
    once = Y && Y.s;
  if (once && (t <= once.t || (t - once.t < 1000 && hav(once.ll, ll) < Math.max(10, acc)))) return Y;
  const yeni = !once || t - once.t >= YK_DONEM;
  if (yeni) {
    Y = ykYeniDonem(ll, t, acc);
    O.olay = true;
  } else {
    const ara = t - once.t,
      yar = Math.max(150, Math.min(400, acc * 1.5)),
      D = Y.d[Y.d.length - 1],
      dur = D && !D.s ? D : null;
    if (!Y.h) {
      // hareketten önce: başlangıç yerinden iki kez üst üste belirgin uzaklaşılınca hareket başlamış sayılır
      const uz = hav(Y.b.ll, ll),
        c = ykAyrilis(Y, uz, yar, acc, t, ara, sp);
      if (c) {
        Y.h = { t: Math.max(Y.b.t, c) };
        Y.m = uz;
        Y.z = ll;
        Y.c = { t, ll, m: Y.m };
        O.olay = true;
      } else if (uz <= yar && Y.b.a >= 40 && acc <= Y.b.a * 0.4) {
        // ilk konum kabaydı: daha doğru konumla başlangıç yeri düzeltilir
        Y.b.ll = ll;
        Y.b.a = Math.round(acc);
      }
    } else if (dur) {
      // duraklamada: yerinden iki kez üst üste belirgin uzaklaşılınca duraklama biter
      const uz = hav(dur.ll, ll),
        c = ykAyrilis(Y, uz, yar, acc, t, ara, sp);
      if (c) {
        dur.s = Math.max(dur.t, c);
        O.olay = true;
        if (dur.s - dur.t >= YK_DONEM)
          // uzun duruştan (gece konaklaması gibi) sonra yeni dönem: başlangıç bu duraklama yeri, hareket anı duraklamanın bitişi
          Y = {
            v: 1,
            b: { t: dur.t, ll: dur.ll, a: Math.round(acc), ad: dur.ad, r: dur.r },
            h: { t: dur.s },
            d: [],
            g: [],
            m: uz,
            s: Y.s,
            c: { t, ll, m: uz },
            u: { n: 0, t: 0 },
            z: ll
          };
        else {
          Y.m += uz;
          Y.z = ll;
          Y.c = { t, ll, m: Y.m };
        }
      }
    } else {
      // hareket halinde: yol ölçümü (konum oynaması sayılmasın diye en az 25 m ya da doğruluğun iki katı) ve duruş adayı
      const dz = hav(Y.z, ll);
      if (dz > Math.max(25, acc * 2)) {
        Y.m += dz;
        Y.z = ll;
      }
      if (!Y.c || hav(Y.c.ll, ll) > yar || (sp != null && sp > 2.5)) Y.c = { t, ll, m: Y.m };
      else if (t - Y.c.t >= YK_DURAK) {
        // 15 dk aynı yerde: duraklama (başlangıcı varış anı, yeri şimdiki konum); duruşta eklenen konum oynaması geri alınır
        const a = ykAdBul(ll);
        Y.d.push({ t: Y.c.t, ll, ad: a.ad, r: a.r, s: 0 });
        Y.dt = (Y.dt || Y.d.length - 1) + 1; // dönemdeki bütün duraklamalar (d'de en çok 20'si kalır)
        if (Y.d.length > 20) Y.d.shift();
        Y.m = Y.c.m + hav(Y.c.ll, ll);
        Y.z = ll;
        Y.u = { n: 0, t: 0 };
        O.olay = true;
      }
      // geçilen yerleşimler (20 sn ve 250 m'de bir bakılır; aynı ad ikinci kez yazılmaz)
      if (!Y.gT || (t - Y.gT >= 20000 && hav(Y.gLL, ll) >= 250)) {
        Y.gT = t;
        Y.gLL = ll;
        const ad = ykYerlesim(ll, 3);
        if (ad && !Y.g.some(x => x.ad === ad)) {
          Y.g.push({ ad, t, ll });
          if (Y.g.length > 12) Y.g.shift();
          O.olay = true;
        }
      }
    }
    // başlangıç ve son duraklama adı bulunamadıysa (harita o bölgeyi henüz yüklememişti) yakındayken 30 sn'de bir yeniden aranır
    if (t - (Y.adT || 0) >= 30000) {
      Y.adT = t;
      for (const e of [Y.b, Y.d[Y.d.length - 1]])
        if (e && (!e.ad || e.r) && hav(e.ll, ll) < 3000) {
          const a = ykAdBul(e.ll);
          if (a.ad && (!e.ad || !a.r)) {
            e.ad = a.ad;
            e.r = a.r;
            O.olay = true;
          }
        }
    }
  }
  // son konum ve adı (ad 30 sn'de bir ya da 300 m'de bir aranır; bulunamazsa 1 km içindeki son ad kalır)
  const s0 = yeni ? null : once,
    s = { t, ll, a: Math.round(acc), sp: sp == null ? 0 : sp, ad: '', yol: '' };
  if (O.adsiz) {
    // yeniden kurarken ara konum: ad aranmaz (sonraki konumda aranır)
  } else if (s0 && s0.adLL && t - s0.adT < 30000 && hav(s0.adLL, ll) < 300) {
    s.ad = s0.ad;
    s.yol = s0.yol;
    s.adT = s0.adT;
    s.adLL = s0.adLL;
  } else {
    s.ad = ykYerlesim(ll, 8);
    s.yol = ykYolAdi(ll);
    s.adT = t;
    s.adLL = ll;
    if (!s.ad && s0 && s0.ad && s0.adLL && hav(s0.adLL, ll) < 1000) s.ad = s0.ad;
  }
  Y.s = s;
  return Y;
}
// Kaydın dönüş noktası olmadan kopyası
function ykKopya(Y) {
  return JSON.parse(
    JSON.stringify(Y, function (a, v) {
      return this === Y && a === 'k' ? undefined : v;
    })
  );
}
/* Konumu yol kaydına alır (sabit giriş noktası). Gelenler: bu telefonun konum izleyicileri (GPS kipi 280, canlı konum 330, intikal
   takibi 390, araç olarak katılma 480) ve arka plan izi (uygulama kapalıyken kaydedilmiş, dakikalarca eski olabilir).
   ll: [enlem, boylam]; t: konumun anı (ms; saniye verilirse çevrilir); acc: doğruluk (m) ya da null; sp: hız (m/sn) ya da null.
   Sıra karışık gelebilir: kayıttaki son konumdan eski konum, dönüş noktasından sonraysa zaman sırasına yerleştirilir ve kayıt yeniden
   kurulur (aynı anda gelen bir yığın için bir kez); dönüş noktasından önceyse ya da aynı konum zaten varsa yok sayılır. Hata fırlatmaz. */
function yolKaydiEkle(ll, t, acc, sp) {
  try {
    if (!ll || !isFinite(ll[0]) || !isFinite(ll[1]) || Math.abs(ll[0]) > 90 || Math.abs(ll[1]) > 180 || (!+ll[0] && !+ll[1])) return;
    t = +t;
    if (!isFinite(t) || t <= 0) t = Date.now();
    else if (t < 1e11) t *= 1000; // saniye cinsinden verilmiş
    t = Math.round(t);
    acc = acc != null && isFinite(acc) && +acc > 0 ? +acc : 50;
    if (acc > 800) return; // baz istasyonundan gelen kaba konum kayda girmez
    sp = sp != null && isFinite(sp) && +sp >= 0 ? Math.round(sp * 10) / 10 : null;
    const an = Date.now();
    if (t - an > YK_ILERI) return; // saati ileride konum
    if (YK && YK.s.t - an > YK_ILERI) YK = null; // kayıt ileri bir saatle yazılmış (saat geri alındı): baştan başlanır
    const n = [t, +(+ll[0]).toFixed(6), +(+ll[1]).toFixed(6), Math.round(acc), sp];
    if (YK && t <= YK.s.t) {
      ykEskiKonum(n); // bir yığın eski konum tek yeniden kurmayla işlenir
      return;
    }
    if (YK && YK.k && YK.k.bekle) ykYenidenKur();
    const s = YK && YK.s;
    if (s && t - s.t < 1000 && hav(s.ll, [n[1], n[2]]) < Math.max(10, acc)) return; // aynı konum iki izleyiciden
    /* ilk konumda ya da konumsuz bir aradan sonra dönüş noktası tutulur (aradaki konumlar sonra gelebilir); yeni dönemde eski dönemin
       tamponu bırakılır, dönüş noktası eski dönemin son hâli olur */
    let k = YK && YK.k;
    if (s && t - s.t >= YK_DONEM) k = null;
    if (!k && (!s || t - s.t >= YK_BOSLUK)) k = { d: s ? ykKopya(YK) : null, z: [] };
    const O = {};
    YK = ykAdim(YK, n, O);
    if (k) {
      // tampon 10 sn'de bire seyreltilir (son konum her zaman kalır)
      const z = k.z,
        L = z.length;
      if (L >= 2 && t - z[L - 2][0] < 10000) z[L - 1] = n;
      else z.push(n);
      if (z.length > YK_TAMPON) delete YK.k;
      else YK.k = k;
    }
    ykKaydet(O.olay);
  } catch (_) {}
}
// Kayıttaki son konumdan eski konum: dönüş noktasından sonraysa zaman sırasına yerleştirilir, kayıt az sonra yeniden kurulur
function ykEskiKonum(n) {
  const k = YK.k,
    t = n[0];
  if (!k || !k.z.length || t === YK.s.t) return;
  if (k.d ? t <= k.d.s.t : t < k.z[0][0] - YK_GERI) return;
  const z = k.z;
  let a = 0,
    b = z.length;
  while (a < b) {
    const o = (a + b) >> 1;
    if (z[o][0] <= t) a = o + 1;
    else b = o;
  }
  // 10 sn içinde başka konum varsa eklenmez (aynı konum ya da seyreltme)
  if ((a > 0 && t - z[a - 1][0] < 10000) || (a < z.length && z[a][0] - t < 10000)) return;
  z.splice(a, 0, n);
  k.bekle = 1;
  clearTimeout(ykYenidenKur.z);
  ykYenidenKur.z = setTimeout(ykYenidenKur, 0);
}
// Kaydı dönüş noktasından, araya yerleşen eski konumlarla birlikte sırasıyla yeniden kurar (kurulamazsa kayıt olduğu gibi kalır)
function ykYenidenKur() {
  clearTimeout(ykYenidenKur.z);
  const eski = YK,
    k = eski && eski.k;
  if (!k || !k.bekle) return;
  delete k.bekle;
  let Y = k.d ? JSON.parse(JSON.stringify(k.d)) : null;
  YK_AD = { M: new Map() };
  try {
    const O = {};
    k.z.forEach((n, i) => {
      // son konum değişmediyse adı yeniden aranmaz, kayıttakinden alınır
      O.adsiz = i < k.z.length - 1 || n[0] === eski.s.t;
      Y = ykAdim(Y, n, O);
    });
  } catch (_) {
    Y = null;
  } finally {
    YK_AD = null;
  }
  if (ykGecerli(Y)) {
    ykAdKoru(Y, [eski, k.d]);
    if (Y.s.t === eski.s.t)
      ['ad', 'yol', 'adT', 'adLL'].forEach(a => {
        if (eski.s[a] !== undefined) Y.s[a] = eski.s[a];
      });
    if (k.z.length <= YK_TAMPON) Y.k = k;
    YK = Y;
  } else delete eski.k;
  ykKaydet(true);
}
/* Sunucu satırına eklenen kısa özet (canlı konum ve araç satırı, isteğe bağlı "yk" alanı; eski sürümler okumaz). Koordinatlar 5 hane,
   adlar en çok 40 harf, son 5 duraklama ve son 6 geçilen yer: çoğunlukla 300-600 bayt.
   { v: 1, b: [t, enlem, boylam, ad, yolMu], h: hareket anı | 0, d: [[başlangıç, bitiş | 0, enlem, boylam, ad, yolMu]], dn: toplam duraklama
     (5'ten çoksa), g: [ad], m: yol (m), s: [t, enlem, boylam, ad, hız, yol adı] } */
function ykOzet() {
  const K = ykGuncel();
  if (!K) return null;
  const r5 = x => Math.round(x * 1e5) / 1e5,
    a = x => String(x || '').slice(0, 40),
    o = {
      v: 1,
      b: [K.b.t, r5(K.b.ll[0]), r5(K.b.ll[1]), a(K.b.ad), K.b.r ? 1 : 0],
      h: K.h ? K.h.t : 0,
      d: K.d.slice(-5).map(e => [e.t, e.s || 0, r5(e.ll[0]), r5(e.ll[1]), a(e.ad), e.r ? 1 : 0]),
      g: K.g.slice(-6).map(e => a(e.ad)),
      m: Math.round(K.m || 0),
      s: [K.s.t, r5(K.s.ll[0]), r5(K.s.ll[1]), a(K.s.ad), K.s.sp || 0, a(K.s.yol)]
    };
  const top = Math.max(K.dt || 0, K.d.length);
  if (top > 5) o.dn = top;
  return o;
}
// Satıra eklenecek özet; kayıt yoksa ya da bir hata olursa alan hiç yazılmaz (satır her durumda gider)
function ykOzetGuvenli() {
  try {
    return ykOzet() || undefined;
  } catch (_) {
    return undefined;
  }
}
