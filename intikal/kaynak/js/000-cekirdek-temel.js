const $ = id => document.getElementById(id);
const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch (e) {
      return null;
    }
  },
  // depolama dolarsa (iPhone ~5 MB) yol/radar önbelleklerini silip bir kez daha dene; hesap ve kurulum kayıtları kaybolmasın
  // yazabildiyse true döner (depo doluysa önce önbellek kayıtları boşaltılıp bir kez daha denenir)
  set(k, v) {
    const t = JSON.stringify(v);
    try {
      localStorage.setItem(k, t);
      return true;
    } catch (e) {
      try {
        store.onbellekBosalt(k);
        localStorage.setItem(k, t);
        return true;
      } catch (_) {}
    }
    return false;
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  },
  onbellekBosalt(haric) {
    try {
      Object.keys(localStorage)
        .filter(x => x !== haric && /^it_(rb_|rbM$|osm2_|r[0-9]_)/.test(x))
        .forEach(x => localStorage.removeItem(x));
    } catch (e) {}
  }
};
// Telefonu titreştirir. Sayfaya hiç dokunulmadıysa tarayıcı zaten izin vermez (konsola hata yazar): istenmez
function titret(d) {
  try {
    if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(d);
  } catch (_) {}
}
const YAKIN = 1500;
const hav = (a, b) => {
  const R = 6371000,
    r = Math.PI / 180,
    dLa = (b[0] - a[0]) * r,
    dLo = (b[1] - a[1]) * r,
    s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
/* ---- Hız doğrulama (v221) ----
   Telefonun bildirdiği hız, kapalı alanda ya da sinyal zayıfken dururken bile birkaç km/sa çıkabilir (GPS konumu yerinde dururken "kayar").
   Bu yüzden hız ancak konum da gerçekten yol aldıysa kabul edilir; almadıysa 0'dır:
   · Duran telefon: durduğu yerde gözlenen konum oynamasının çok ötesine (en az 25–45 m; az önce yoldaysa 15 m) uzaklaşmadıkça hız 0'dır.
   · Hareket halindeyken konum ilerlemiyorsa (telefon hız uyduruyorsa) hız yine 0'dır.
   · Telefon hız vermiyorsa hız konumdaki ilerlemeden hesaplanır (aynı koşullarla).
   · Telefonun bildirdiği hız da konumun aldığı yol da aynı şeyi söylüyorsa (hizKalkis) o kadar uzaklaşma beklenmez (v263).
   Sonuç: yerinde duran telefonda hız göstergesi 0 kalır; kalkışta hız ≈5 sn (≈30 m) sonra görünür. v262'ye dek gösterge kalkıştan sonra
   intikalde 80–130, haritada 130–240 m boyunca 0 yazıyordu. */
const SAC_ADIM = 10;
function hizDurum(siki, yonF) {
  return { L: [], git: false, cap: null, gitT: 0, durS: 0, adayS: 0, ilerYok: 0, siki: siki ? 1 : 0, yonF: yonF || null };
}
function hizCapa(ll, acc) {
  return { ll: ll.slice(), acc: Math.max(5, acc), n: 1, sac: 0 };
} /* durulan yer: konum ortalaması, ortalama belirsizlik, örnek sayısı, gözlenen en büyük oynama (m) */
// Telefon ms süredir aynı yerde, hız bildirmeden mi duruyor
function hizOturdu(L, ms) {
  const son = L[L.length - 1];
  for (let i = L.length - 1; i >= 0; i--) {
    if (L[i].v >= 0.4 || hav(L[i].ll, son.ll) > 4) return false;
    if (son.t - L[i].t >= ms) return true;
  }
  return false;
}
/* Yeni takip, telefonun süren takibinin (G) bildiğiyle başlar (v263): durduğu yer, gidiyorsa hızı baştan öğrenilmez. "Yola çık"a basar basmaz
   kalkan araçta gösterge geç açılıyor, giderken basılınca birkaç saniye 0 yazıyordu. G eskiyse ilk konumda kendiliğinden sıfırlanır (hizDogrula).
   Araca az önce yürüyerek gelindiyse durulan yer orasıdır (v264): yürünen yol "oynama" sayılıyor, gösterge 80-180 m geç açılıyordu */
function hizSurdur(G, siki, yonF) {
  const H = hizDurum(siki, yonF);
  if (!G || !G.L.length) return H;
  const oturdu = !G.git && hizOturdu(G.L, 4000),
    son = G.L[G.L.length - 1];
  return {
    ...G,
    L: G.L.map(r => (oturdu ? { ...r, sac: 0 } : r)),
    cap: oturdu ? hizCapa(son.ll, son.acc) : G.cap && { ...G.cap },
    siki: H.siki,
    yonF: H.yonF
  };
}
function hizIlerleme(L, i0, ll) {
  /* i0'dan şimdiye kadarki adımların kaçta kaçı net gidiş yönünde */
  const a = L[i0].ll,
    k = Math.cos((a[0] * Math.PI) / 180),
    nx = (ll[1] - a[1]) * k,
    ny = ll[0] - a[0];
  let n = 0,
    p = 0;
  for (let i = i0 + 1; i < L.length; i++) {
    const u = L[i - 1].ll,
      v = L[i].ll,
      dx = (v[1] - u[1]) * k,
      dy = v[0] - u[0];
    if (!dx && !dy) continue;
    n++;
    if (dx * nx + dy * ny > 0) p++;
  }
  return n < 2 ? 1 : p / n;
}
/* Kalkış hemen belli mi (v263): telefon en az 2 sn yerinde durmuş, sonra son 3 adımda (siki: 4) bildirdiği hız en az 15 km/sa, her adımda
   alınan yol o hızla tutarlı, konum net, gidiş tek yöne ve durulan yerde gözlenen oynamanın dışına. Hız bir anda sıçradıysa (araç öyle
   hızlanmaz) ya da öncesinde durduğu bilinmiyorsa sayılmaz: uygulama açılırken, kapalı alandan çıkarken konum birkaç saniyede yerine kayar. */
function hizKalkis(H) {
  const L = H.L,
    son = L[L.length - 1];
  let s = son,
    n = H.siki ? 4 : 3,
    yol = 0,
    bas = null,
    dur = 0;
  for (let i = L.length - 2; i >= 0; i--) {
    const r = L[i],
      dt = (s.t - r.t) / 1000,
      d = hav(r.ll, s.ll);
    if (dt < 0.5) continue;
    if (r.acc > 20 || (s.v - r.v) / dt > 4.5) return false;
    if (n) {
      const b = s.v * dt;
      if (!(s.v >= 4) || s.acc > 20 || dt > 6 || Math.abs(d - b) > 0.5 * b + 2) return false;
      yol += d;
      if (!--n) bas = r;
    }
    if (bas) {
      if (r.v >= 1) {
        if (dur) return false;
      } else if (!dur) dur = r.t;
      else if (d > 6) return false;
      else if (dur - r.t >= 2000) {
        const D = hav(bas.ll, son.ll);
        return D >= Math.max(15, bas.acc + son.acc) && D >= 0.8 * yol && hav(H.cap.ll, son.ll) >= 1.2 * bas.sac + 10;
      }
    }
    s = r;
  }
  return false;
}
function hizDogrula(H, p) {
  const c = p.coords,
    t = p.timestamp || Date.now(),
    ll = [c.latitude, c.longitude],
    acc = c.accuracy > 0 ? c.accuracy : 60,
    ham = c.speed != null && isFinite(c.speed) && c.speed >= 0 ? c.speed : null;
  const L = H.L,
    son = L[L.length - 1];
  const cik = v => ({
    coords: {
      latitude: c.latitude,
      longitude: c.longitude,
      accuracy: c.accuracy,
      altitude: c.altitude,
      altitudeAccuracy: c.altitudeAccuracy,
      heading: v > 0.5 ? c.heading : null,
      speed: v,
      hamHiz: ham
    },
    timestamp: p.timestamp
  });
  if (son && t < son.t && son.t - t <= 5000)
    return cik(
      H.git ? H.hiz || 0 : 0
    ); /* aynı ana ait, sırası bozuk konum (ör. başka bir kaynaktan): durum değişmez, son karar geçerlidir */
  if (son && (t < son.t || t - son.t > 25000)) {
    L.length = 0;
    H.git = false;
    H.cap = null;
    H.adayS = 0;
  } /* saat geri gitti ya da uzun boşluk: baştan */
  else if (son) {
    const dt = (t - son.t) / 1000,
      d = hav(son.ll, ll);
    if (dt > 0.2 && d > acc + son.acc + 20 && d / dt > (ham != null ? Math.max(25, ham * 3 + 10) : 70)) {
      L.length = 0;
      H.git = false;
      H.cap = null;
      H.adayS = 0;
    }
  } /* konum sıçraması (cihaz hız vermiyorsa 250 km/sa üstü): baştan */
  if (!(L.length && L[L.length - 1].t === t && L[L.length - 1].ll[0] === ll[0] && L[L.length - 1].ll[1] === ll[1]))
    L.push({ t, ll, acc, v: ham, sac: H.cap ? H.cap.sac : 0 });
  while (L.length > 40 || (L.length > 1 && t - L[0].t > 20000)) L.shift();
  if (!H.cap) H.cap = hizCapa(ll, acc);
  else if (!H.git && H.cap.acc >= 40 && acc <= 0.4 * H.cap.acc) {
    H.cap = hizCapa(ll, acc);
    H.adayS = 0;
  } /* konum belirginleşti (ilk kaba konumdan sonra GPS kilitlendi): durulan yer bu net konumdan yeniden başlar */
  const geri = ms => {
    for (let i = L.length - 2; i >= 0; i--) if (t - L[i].t >= ms) return i;
    return -1;
  };
  let hiz = 0;
  if (!H.git) {
    /* duruyor: kalkış kanıtı = (a) son 7–20 sn'de belirgin, tek yöne ilerleme  (b) durulan yerden, orada gözlenen oynamanın çok ötesine uzaklaşma  (c) uzaklığın hâlâ artması; üçü birden, art arda üç konumda */
    const C = H.cap,
      yolda = !!H.gitT && t - H.gitT < 90000 && acc <= 15,
      ogr = C.n >= 60;
    let kanit = false;
    const esikP = r =>
      ogr
        ? Math.max(8, Math.min((yolda ? 0.8 : 1) * (acc + r.acc), 2 * C.sac + 6))
        : Math.max(yolda ? 8 : 12, (yolda ? 0.8 : 1) * (acc + r.acc));
    /* 0: belirgin, tek yöne ilerleme var · 1: yer değiştirme yok · 2: cihaz "duruyorum" diyor · 3: bildirilen hız yer değiştirmeyle tutarsız · 4: yer değiştirme var ve tutarlı, yalnız adımlar gürültülü */
    const dene = i => {
      if (i < 0) return 9;
      const r = L[i],
        dt = (t - r.t) / 1000,
        D = hav(r.ll, ll),
        vn = D / dt,
        hz = ham != null ? ham : vn;
      if (D < esikP(r)) return 1;
      if (hz < 0.7) return 2;
      if (vn < 0.4 * Math.min(hz, 60)) return 3;
      return hizIlerleme(L, i, ll) >= 0.65 ? 0 : 4;
    };
    const k1 = dene(geri(7000) >= 0 ? geri(7000) : geri(2500)),
      k2 = L.length > 2 && t - L[0].t >= 12000 ? dene(0) : 9;
    const pencere = k1 === 0 || k2 === 0;
    const Dc = hav(C.ll, ll);
    if (pencere) {
      let R = yolda
        ? Math.max(18, 1.5 * (C.acc + acc), 2.5 * C.sac + 6)
        : ogr
          ? Math.max(C.n >= 180 ? 40 : 25, 1.8 * C.sac + 8, 1.5 * (C.acc + acc))
          : Math.max(45, 3 * (C.acc + acc), 3 * C.sac + 15);
      /* intikal yokken (beklenen bir yolculuk yok) eşik iki katıdır; intikal takibinde güzergah yönünde olmayan uzaklaşma da iki kat eşik ister */
      let siki = !!H.siki;
      if (!siki && H.yonF && !yolda) {
        try {
          const y = H.yonF();
          if (y != null) {
            const k = Math.cos((C.ll[0] * Math.PI) / 180),
              b = ((Math.atan2((ll[1] - C.ll[1]) * k, ll[0] - C.ll[0]) * 180) / Math.PI + 360) % 360;
            if (Math.abs(((b - y + 540) % 360) - 180) > 35) siki = true;
          }
        } catch (_) {}
      }
      if (siki) R *= 2;
      const i3 = geri(2500);
      kanit = Dc >= R && (i3 < 0 || Dc > hav(C.ll, L[i3].ll) + 1);
    }
    H.adayS = kanit ? H.adayS + 1 : 0;
    if (H.adayS >= (H.siki ? 4 : 3) || hizKalkis(H)) {
      H.git = true;
      H.durS = 0;
      H.ilerYok = 0;
      H.adayS = 0;
    } else if (!pencere) {
      /* yerinde oynama öğrenilir */
      if (acc > 2 * C.acc + 20)
        C.acc = Math.min(acc, C.acc + 1); /* alışılandan çok kaba konum: öğrenilmez (kalıcıysa belirsizlik yavaşça uyum sağlar) */
      else {
        const n = Math.min(C.n, 30);
        C.ll = [(C.ll[0] * n + ll[0]) / (n + 1), (C.ll[1] * n + ll[1]) / (n + 1)];
        C.acc = Math.max(5, (C.acc * n + acc) / (n + 1));
        C.n++;
        /* öğrenilen oynama bir konumda en çok SAC_ADIM m büyür: gerçekten giden ama konumu gürültülü araçta eşik araçla birlikte büyüyüp hızı hiç göstermemezlik etmesin */
        C.sac = Math.max(C.sac * 0.9995, Math.min(hav(C.ll, ll), C.sac + SAC_ADIM));
        // başka yere yürünüp oturuldu (mola): durulan yer artık orasıdır; yoksa aradaki yol oynama sayılıyor, kalkışta gösterge geç açılıyordu
        if (hav(C.ll, ll) > 15 && hizOturdu(L, 10000)) {
          H.cap = hizCapa(ll, acc);
          L.forEach(r => (r.sac = 0));
        }
      }
    }
  }
  if (H.git) {
    /* gidiyor: konum ilerlemeyi sürdürüyor mu? sürdürmüyorsa (telefon hız uyduruyor / araç durdu) hız 0 */
    const i4 = geri(3500) >= 0 ? geri(3500) : geri(1800),
      i8 = geri(7000) >= 0 ? geri(7000) : geri(3000);
    let hz = ham,
      iler = true;
    if (hz == null) {
      if (i8 >= 0) {
        const r = L[i8],
          dt = (t - r.t) / 1000,
          D = hav(r.ll, ll);
        hz = D / dt;
        iler = D >= Math.max(8, 0.8 * (acc + r.acc)) && hizIlerleme(L, i8, ll) >= 0.65;
      } else hz = 0;
    } else {
      if (i4 >= 0) {
        const r = L[i4],
          dt = (t - r.t) / 1000,
          D = hav(r.ll, ll);
        iler = D >= Math.max(4, 0.4 * Math.min(hz, 60) * dt, 0.5 * acc);
      }
      if (iler && hz < 3 && i8 >= 0) {
        const r = L[i8],
          dt = (t - r.t) / 1000,
          D = hav(r.ll, ll);
        iler = D >= Math.max(6, 0.5 * hz * dt, 0.8 * acc);
      }
    }
    if (hz < 0.5) {
      hiz = 0;
      if (++H.durS >= 2) {
        H.git = false;
        H.cap = hizCapa(ll, acc);
      }
    } else if (!iler) {
      hiz = 0;
      H.durS = 0;
      if (++H.ilerYok >= 3) {
        H.git = false;
        H.cap = hizCapa(ll, acc);
      }
    } else {
      hiz = Math.min(hz, 90);
      H.durS = 0;
      H.ilerYok = 0;
      H.gitT = t;
    }
  }
  H.hiz = hiz;
  return cik(hiz);
}
/* Tek seferlik konum (getCurrentPosition) da aynı doğrulamadan geçer; durum yoksa (ilk konum) hız 0'dır */
function hizTek(H, p) {
  try {
    return hizDogrula(H || hizDurum(1), p);
  } catch (_) {
    try {
      return {
        coords: Object.assign(
          {},
          {
            latitude: p.coords.latitude,
            longitude: p.coords.longitude,
            accuracy: p.coords.accuracy,
            altitude: p.coords.altitude,
            altitudeAccuracy: p.coords.altitudeAccuracy,
            heading: null,
            speed: 0
          }
        ),
        timestamp: p.timestamp
      };
    } catch (__) {
      return p;
    }
  }
}
/* Seyrek konum kaynağı (arka plan izleyici: 15 sn – birkaç dk aralıklı): bildirilen hız, ancak bir önceki konuma göre gerçekten yol alındıysa kabul edilir */
function hizSeyrek(S, ll, t, acc, ham) {
  acc = acc > 0 ? acc : 30;
  const o = S.o;
  if (o && t === o.t) return S.v || 0;
  if (o && t < o.t) return 0;
  S.o = { ll: ll.slice(), t, acc };
  let v = 0;
  if (ham > 0.7 && o && t - o.t <= 10 * 60000) {
    const dt = (t - o.t) / 1000,
      D = hav(o.ll, ll);
    if (D >= Math.max(40, 1.5 * (acc + o.acc)) && D / dt >= 0.4 * Math.min(ham, 60)) v = Math.min(ham, 90);
  }
  return (S.v = v);
}
/* ===== Ağ işleri birlikte (v248) =====
   Telefonun hücresel vericisi her istekten sonra ~10 sn uyanık kalır; ayrı ayrı zamanlanan yoklamalar (mesaj, araçlar, güzergah, ana
   satır…) onu hiç uyutmuyordu. Düzenli okumalar tek saatten yürür: birinin vakti gelince, süresinin dörtte üçünü doldurmuş ötekiler de o
   an yapılır; kendi yayınımız giderken de (080). Telefon 2 dakikadır elde değilse ve süren iş yoksa aralıklar uzar (agAra). */
const AG = { L: [], dokT: Date.now() };
// ara: ms ya da o anki aralığı veren işlev (0: şu an yapılmaz)
function agIsi(ara, f) {
  AG.L.push({ ara, f, t: Date.now() });
}
function agTik(birlikte) {
  if (document.hidden) return;
  const an = Date.now(),
    L = AG.L.map(i => [i, typeof i.ara === 'function' ? i.ara() : i.ara]).filter(x => x[1] > 0);
  AG.L.forEach(i => i.t > an && (i.t = 0)); // telefonun saati geri alındı: okumalar o kadar süre durmasın
  if (birlikte !== true && !L.some(([i, a]) => an - i.t >= a - 400)) return;
  L.forEach(([i, a]) => {
    if (an - i.t < a * 0.75) return;
    i.t = an;
    try {
      i.f();
    } catch (_) {}
  });
}
setInterval(() => agTik(), 1000);
// Bu telefonda süren iş var mı (intikal, izleme, araç, canlı konum, açık Harekât Merkezi)
function surenIs() {
  try {
    return watchId != null || !!CS.izle || AR.w != null || CK.w != null || document.body.classList.contains('hxAcik');
  } catch (_) {
    return true;
  }
}
const agAra = (sik, seyrek) => () => (Date.now() - AG.dokT > 120000 && !surenIs() ? seyrek : sik);
['pointerdown', 'keydown'].forEach(o =>
  document.addEventListener(
    o,
    () => {
      const an = Date.now(),
        ara = an - AG.dokT;
      AG.dokT = an;
      if (ara > 60000) agTik(true); // uzun aradan sonra ele alındı: bekleyen okumalar hemen
      if (KNM.dinlen && ara > 8000) knTek();
    },
    { capture: true, passive: true }
  )
);
/* ===== Konum: tek kaynak, dururken seyrek (v248) =====
   Konum donanımı, ekrandan sonra en çok şarj harcayan parçadır. İntikal, hız ihlali, GPS kipi, araç, canlı konum… hepsi tek bir telefon
   izlemesini (watchPosition) paylaşır. Telefon KN_DUR süredir yerinde duruyorsa izleme bırakılır ve KN_ARA'da bir kısa süre açılıp tek
   taze konum alınır; yer değişince, hız görülünce ya da yeni bir iş konum isteyince sürekli izleme hemen geri gelir. Yolculuk sürüyorsa
   duruşun ilk yarım saatinde aralık KN_YOL'dur (v264): kalkışta hız ve sıradaki dönüş 15 saniyeye dek gecikiyordu. Aralık, uygulamanın
   "konum kesildi" sınırlarının (30–40 sn) altındadır: duran araç da güncel görünür.
   Eski konum: iPhone, izleme açılınca önce son bildiği (dakikalar, saatler önceki) konumu verir. Dururken o konum sayılmaz, tazesi beklenir:
   yoksa kalkan araç haritada durduğu yerde kalır. Yaş, telefon saatinin sapmasına göre ölçülür (KNM.fark: görülen en küçük yaş).
   KNM.kurT: izlemenin son kurulduğu an (130 bekçisi, konumu daha gelmemiş izlemeyi erken yeniden kurmaz: GPS baştan başlar). */
const KNM = { L: new Map(), no: 0, w: null, capa: null, dinlen: false, zt: 0, bos: 0, fark: Infinity, kurT: 0, sap: 0, onceki: null },
  KN_DUR = 120000,
  KN_ARA = 15000,
  KN_YOL = 5000,
  KN_SEC = { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 };
// Telefonun izlemesini (yeniden) kurar: kuran işe ve ötekilere hemen taze konum gelir
function knKur() {
  clearTimeout(KNM.zt);
  KNM.dinlen = false;
  KNM.kurT = Date.now();
  KNM.fark = Infinity;
  if (KNM.w != null)
    try {
      navigator.geolocation.clearWatch(KNM.w);
    } catch (_) {}
  KNM.w = navigator.geolocation.watchPosition(knGeldi, knHata, KN_SEC);
}
function knBirak() {
  clearTimeout(KNM.zt);
  if (KNM.w != null)
    try {
      navigator.geolocation.clearWatch(KNM.w);
    } catch (_) {}
  KNM.w = null;
}
// Telefonun önbellekten verdiği eski konum mu
function knEski(p) {
  const yas = Date.now() - (p.timestamp || Date.now());
  KNM.fark = Math.min(KNM.fark, yas);
  return yas - KNM.fark > 8000;
}
/* 30 sn'den eski konum hiçbir işe verilmez (v259): iPhone, izleme açılınca önce saatler önceki yeri verebiliyor; "Konumumu gönder", canlı
   konum ve araca katılma onu "şimdi" diye gönderiyordu. Telefonun saati sapmışsa her konum eski görünür: art arda iki ayrı konumun yaşı
   aynıysa (3 sn) sapma sayılır (KNM.sap), sonrakiler olduğu gibi alınır */
function knBayat(p) {
  const yas = Date.now() - (p.timestamp || Date.now()),
    o = KNM.onceki;
  if (yas < 30000) {
    KNM.sap = 0;
    KNM.onceki = null;
    return false;
  }
  if (KNM.sap && Math.abs(yas - KNM.sap) < 10000) return false;
  KNM.onceki = { yas, t: p.timestamp };
  if (o && p.timestamp !== o.t && Math.abs(yas - o.yas) < 3000) {
    KNM.sap = yas;
    return false;
  }
  return true;
}
// Gelen konum: yerinde duruyor mu bakılır, sonra bütün işlere dağıtılır
function knGeldi(p) {
  if (knBayat(p)) return;
  try {
    const ll = [p.coords.latitude, p.coords.longitude],
      acc = p.coords.accuracy || 50,
      an = Date.now(),
      c = KNM.capa;
    KNM.bos = 0;
    // rakım (774); doğruluğu kötüyse alınmaz
    if (p.coords.altitude != null && isFinite(p.coords.altitude) && !(p.coords.altitudeAccuracy > 80))
      KNM.rk = { m: p.coords.altitude, t: an };
    if (knEski(p))
      KNM.capa = null; // eski konumla "yerinde duruyor" denmez
    else if (!c || p.coords.speed > 1.5 || hav(c.ll, ll) > Math.max(35, Math.min(acc, 120) * 1.3)) {
      KNM.capa = { ll, t: an };
      if (KNM.dinlen) knKur();
    } else if (!KNM.dinlen && KNM.w != null && an - c.t > KN_DUR) {
      KNM.dinlen = true;
      knBirak();
    }
    if (KNM.dinlen) knSonraki();
  } catch (_) {}
  [...KNM.L.values()].forEach(i => i.iyi(p));
}
function knHata(e) {
  if (KNM.dinlen) {
    /* dururken tek istek yanıtsız kaldı: iki kez üst üste olursa sürekli izlemeye dönülür */
    if (++KNM.bos >= 2 || (e && e.code === 1)) knKur();
    else knSonraki();
    if (!(e && e.code === 1)) return;
  }
  [...KNM.L.values()].forEach(i => i.kotu(e));
}
// Dururken: biraz sonra tek taze konum (ekrana dokununca beklemeden)
function knSonraki() {
  const yolda = [...KNM.L.values()].some(i => !i.siki) && KNM.capa && Date.now() - KNM.capa.t < 1800000;
  clearTimeout(KNM.zt);
  KNM.zt = setTimeout(knTek, yolda ? KN_YOL : KN_ARA);
}
function knTek() {
  if (!KNM.dinlen || !KNM.L.size) return;
  if (document.hidden) return knSonraki();
  clearTimeout(KNM.zt);
  knBirak();
  const bitir = (f, v) => {
    if (!KNM.dinlen) return; // bu arada sürekli izlemeye geçildi
    knBirak();
    f(v);
  };
  KNM.w = navigator.geolocation.watchPosition(
    p => !knEski(p) && bitir(knGeldi, p),
    e => bitir(knHata, e),
    KN_SEC
  );
  KNM.zt = setTimeout(() => bitir(knHata, { code: 3 }), 12000);
}
/* Konum izleme: her konum önce hız doğrulamadan geçer. siki: intikal yokken (beklenen yolculuk yok) eşikler iki kat; yonF: intikal takibinde
   güzergahın yönü; H0: verilirse o doğrulama durumu sürdürülür (GPS yeniden başlatılınca hız sıfırdan doğrulanmasın). Dönen numara
   konumBirak'a verilir. */
function konumIzle(tamam, hata, siki, yonF, H0) {
  const H = H0 || hizDurum(siki, yonF),
    no = ++KNM.no;
  KNM.L.set(no, {
    siki,
    iyi: p => {
      /* konum gelince ya da "izin yok" (kod 1) dönünce haritadaki "Konum kapalı" uyarısı güncellenir (302) */
      try {
        if (konumKapaliMi()) konumKapaliYaz(false);
      } catch (_) {}
      let q = p;
      try {
        q = hizDogrula(H, p);
      } catch (_) {}
      tamam(q);
    },
    kotu: e => {
      try {
        if (e && e.code === 1) konumKapaliYaz(true);
      } catch (_) {}
      if (hata) hata(e);
    }
  });
  KNM.capa = null;
  knKur();
  return no;
}
// Konum izlemeyi bırakır; başka iş kalmadıysa telefonun izlemesi de durur
function konumBirak(no) {
  if (no == null || !KNM.L.delete(no) || KNM.L.size) return;
  knBirak();
  KNM.dinlen = false;
  KNM.capa = null;
}
const rotaYonF = () => {
  try {
    return R.length > 1 ? rotaYonu(prog) : null;
  } catch (_) {
    return null;
  }
};
let HZT = null; /* intikal takibinin hız doğrulama durumu */
const IZH = {}; /* arka plan izleyicinin (seyrek kaynak) hız doğrulama durumu */

// Ekrandaki ondalıklı sayı virgülle yazılır: v258'e dek bant "1,2 km", yapraktaki aynı yol "1.2 km" yazıyordu
const ondalik = (x, n = 1) => x.toFixed(n).replace('.', ',');
const km = m => (m >= 9950 ? Math.round(m / 1000) : ondalik(m / 1000)) + ' km';
const hm = t => {
  const d = new Date(t);
  return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
};
/* Günüyle saat (v259): intikal geceyi yolda geçirebilir (252 konaklama). Bugünün saati yalnız "10.40"tır; başka günse gün de yazılır, yoksa
   yarınki varış bugünkü saat sanılıyordu. Ekranda "yarın 10.40" / "dün 22.15" (saatGun); sonra da okunacak belgelerde (not görseli, rapor)
   "23 Ara 10.40" (saatTarih): "yarın" orada yanıltır. an: karşılaştırılan an (yoksa şimdi) */
function gunFarki(t, an) {
  const g = x => {
    const d = new Date(x);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
  };
  return Math.round(g(t) - g(an == null ? Date.now() : an));
}
function gunAdi(t, an) {
  const f = gunFarki(t, an);
  return f === 0 ? '' : f === 1 ? 'yarın' : f === -1 ? 'dün' : new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}
function saatGun(t, an) {
  const g = gunAdi(t, an);
  return (g ? g + ' ' : '') + hm(t);
}
function saatTarih(t, an) {
  return (gunFarki(t, an) ? gunKisa(t) + ' ' : '') + hm(t);
}
// "23 Ara"
function gunKisa(t) {
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}
// "23 Aralık 2026" (bilgi notu)
function gunUzun(t) {
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}
// Belgenin tarihi: "22 Aralık 2026"; geceyi yolda geçiren intikalde iki günü de: "22-23 Aralık 2026", "31 Aralık 2026 - 1 Ocak 2027"
function gunAraligi(a, b) {
  if (!b || !gunFarki(b, a)) return gunUzun(a);
  const [x, y] = [a, b].map(t => new Date(t)),
    yil = x.getFullYear() === y.getFullYear();
  return yil && x.getMonth() === y.getMonth()
    ? x.getDate() + '-' + gunUzun(b)
    : (yil ? x.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) : gunUzun(a)) + ' - ' + gunUzun(b);
}
// "1 saat 35 dakika" (bilgi notu ve sesli yanıt)
function sureSoz(ms) {
  const d = Math.max(1, Math.round(ms / 60000)),
    s = Math.floor(d / 60),
    k = d % 60;
  return (s ? s + ' saat' : '') + (s && k ? ' ' : '') + (k ? k + ' dakika' : '');
}
// Söylenecek saat (asistan): "saat 10.40", "yarın saat 10.40", "24 Aralık saat 10.40"
function saatSoz(t) {
  const f = gunFarki(t);
  return (
    (!f ? '' : Math.abs(f) === 1 ? gunAdi(t) + ' ' : new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' ') +
    'saat ' +
    hm(t)
  );
}
// "1 saat 35 dakikadır", "9 saattir"
function sureDir(ms) {
  const s = sureSoz(ms);
  return s + (s.endsWith('saat') ? 'tir' : 'dır');
}
const AY = ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'];
const dtg = t => {
  const d = new Date(t),
    p = n => String(n).padStart(2, '0');
  return p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + ' C ' + AY[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Kısa bildirim: metnin uzunluğuna göre 2,6–7 sn görünür; yenisi eskisinin yerini alır. Hep üstteki parçanın hemen altında boydan boya şerittir.
function toast(t, ms) {
  const e = $('toast');
  if (!e) return;
  toastYer(e);
  e.textContent = t;
  e._b = Date.now();
  e.classList.add('acik');
  clearTimeout(e._t);
  e._t = setTimeout(
    () => {
      e.classList.remove('acik');
      e.textContent = '';
    },
    ms || Math.min(7000, Math.max(2600, String(t).length * 55))
  );
}
// Kısa bildirimin yeri: haritada ve ana ekranda üst parçanın (.altta, 31), haritadan yer seçerken ve ölçerken yönergenin (440), bütün ekranı kaplayan
// sayfada ve "Tümü"nde başlığın altıdır (başlığı, "Bitir"i ve ✕'i örtmez); alta yapışık küçük pencerede ekranın üst kenarı
function toastYer(e) {
  let p = null;
  try {
    p = pencereUst() || ($('cekmece').classList.contains('acik') ? $('cekmece') : null);
  } catch (_) {}
  const yonerge = !p && document.body.classList.contains('haritaSec') && document.querySelector('.bant.acik,.olc-bant');
  e.classList.toggle('altta', !p && !yonerge);
  if (!p && !yonerge) return;
  const b = yonerge || p.querySelector('.cekmece-bas,.p-bas'),
    k = (yonerge || p.querySelector('.sheet') || p).getBoundingClientRect(),
    dolu = yonerge || (b && k.top < 2);
  e.style.setProperty('--tu', (dolu ? Math.round(b.getBoundingClientRect().bottom) : 0) + 'px');
  e.style.setProperty('--ts', (dolu ? Math.round(k.left) : 0) + 'px');
}
// Pencere ya da "Tümü" açılıp kapanınca (005, 560) görünen kısa bildirim yeni üst parçanın altına geçer; açılırken okunmuşu kalkar
function toastTasi(acildi) {
  const e = $('toast');
  if (!e || !e.classList.contains('acik')) return;
  if (!acildi || !e.classList.contains('altta') || Date.now() - e._b < 1500) return toastYer(e);
  clearTimeout(e._t);
  e.classList.remove('acik');
  e.textContent = '';
}
// Açık bir komutla (ör. sesli komut) başlatılan iş için onay sorusunu atlar: await onaysiz(() => isiYap())
let onayAtla = 0;
async function onaysiz(fn) {
  onayAtla++;
  try {
    return await fn();
  } finally {
    onayAtla--;
  }
}
// Onay kutusu: onay('Soru', 'Açıklama', secenek) → Promise<boolean>. Üst üste gelen sorular sıraya girer ve tek tek sorulur;
// kutu yalnız "Evet" ya da "Vazgeç" ile kapanır (geri tuşu, perde ve Esc kapatmaz: data-kalici).
// secenek (isteğe bağlı): { evet: 'Sil', hayir: 'Vazgeç', tehlike: true } → geri alınamayan işlerde kırmızı, adı konmuş düğme
// sor: sesle başlatılan iş sürerken soruyu asistan sorar (774 asSoruluIs); null dönerse kutu açılır
const ONAY = { sira: [], acik: null, odak: null, sor: null };
function onay(t, p, secenek) {
  if (onayAtla > 0) return Promise.resolve(true);
  return (ONAY.sor && ONAY.sor(t, p || '', secenek || {})) || onayKutu(t, p, secenek);
}
function onayKutu(t, p, secenek) {
  return new Promise(res => {
    ONAY.sira.push({ t, p: p || '', s: secenek || {}, res });
    if (!ONAY.acik) onaySor();
  });
}
// Sıradaki soruyu kutuya yazar ve kutuyu açar (sıra boşsa kutuyu kapatır)
const onaySor = () => {
  const s = ONAY.sira.shift() || null,
    ov = $('ovOnay');
  ONAY.acik = s;
  if (!s) {
    pencereKapat(ov);
    try {
      // yazı alanına geri odaklanmaz: telefonda klavye kendiliğinden açılmasın
      const o = ONAY.odak;
      if (o && o.isConnected && !o.matches('input,textarea,select')) o.focus({ preventScroll: true });
    } catch (_) {}
    ONAY.odak = null;
    return;
  }
  if (!pencereAcikMi(ov)) ONAY.odak = document.activeElement;
  $('onT').textContent = s.t;
  $('onP').textContent = s.p;
  $('onP').parentNode.hidden = !s.p;
  const e = $('onE');
  e.textContent = s.s.evet || 'Evet';
  e.classList.toggle('tehlike', !!s.s.tehlike);
  e.classList.toggle('ana', !s.s.tehlike);
  $('onH').textContent = s.s.hayir || 'Vazgeç';
  pencereAc(ov);
  try {
    ov.querySelector('.sheet').focus({ preventScroll: true });
  } catch (_) {}
};
// Kutudaki düğmelere bir kez bağlanır: yanıtı bekleyene iletir, sıradaki soruya geçer
const onayYanit = sonuc => {
  const s = ONAY.acik;
  if (!s) return;
  onaySor();
  s.res(sonuc);
};
$('onE').addEventListener('click', () => onayYanit(true));
$('onH').addEventListener('click', () => onayYanit(false));
// Kutu yanıtsız kapatıldıysa (oturum düşünce açılan giriş penceresi bütün pencereleri kapatır: 180) "Vazgeç" sayılır; yoksa soruyu bekleyen
// iş ("Yola çık") askıda kalıyor, sonraki sorular da hiç görünmüyordu
$('ovOnay').addEventListener('pencere:kapandi', () => onayYanit(false));
const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const dec = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/\s+/g, '').replace(/^.*#k=/, '')))));
