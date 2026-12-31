/* ===== Yolda yönlendirme (v261) =====
   İntikali yürüten ve konvoya araç olarak katılmış telefonda sıradaki dönüş: üst bantta oku, uzaklığı ve yolun adı (100 bantYaz), yaklaşınca
   sesle, haritada dönüşün üstünde beyaz ok. Kullanıcı bir şey açmaz. "Yol tarifi" (510) başka bir yere gitmek içindir; oku, sözü ve sesi
   buradakinin aynısıdır (v262).
   Dönüşler yol tarifinin yanıtından gelir (servisten ya da telefondaki yol ağından, 515) ve bacağın çizgisinin yanında saklanır (050 it_rbM).
   Güzergahın çizgisi araç başka yola girince yeniden kurulur (393): bu yüzden dönüşler metreyle değil yerleri ve yönleriyle tutulur, eldeki
   çizgiye oturtulur; çizgi oradan o yöne gitmiyorsa o dönüş söylenmez. Araç çizgide değilse buradan varışa istenen yolun (100 KC)
   dönüşleri söylenir. */

/* ---- Yol tarifinin adımları ----
   Dönüş: [enlem, boylam, geliş yönü, gidiş yönü, tür, yön, çıkış no, yol, yer]. Tür: d dönüş, s yolun sonu, v devam, i yalnız yol adı
   değişti, k katılma, g bağlantı yoluna giriş, c çıkış, a ayrım, o göbek, b yola çıkış, e varış. */
const YG_TUR = {
  turn: 'd',
  'end of road': 's',
  continue: 'v',
  'new name': 'i',
  notification: 'i',
  merge: 'k',
  'on ramp': 'g',
  ramp: 'g',
  'off ramp': 'c',
  fork: 'a',
  roundabout: 'o',
  rotary: 'o',
  'roundabout turn': 'o',
  depart: 'b',
  arrive: 'e'
};
// yön: u geri, kr/kl keskin, r/l, hr/hl hafif, s düz
const YG_YON = {
  uturn: 'u',
  'sharp right': 'kr',
  right: 'r',
  'slight right': 'hr',
  straight: 's',
  'slight left': 'hl',
  left: 'l',
  'sharp left': 'kl'
};
// İki yön arasındaki işaretli açı (sağ +) → yön
const ygYonu = f => {
  const m = Math.abs(f),
    y = f > 0 ? 'r' : 'l';
  return m < 20 ? 's' : m < 45 ? 'h' + y : m < 125 ? y : m < 160 ? 'k' + y : 'u';
};
// Adımın yolu: "D400 · Atatürk Caddesi". Açık verideki eksik yazılış tamamlanır: "Atatürk Cadde" → "Atatürk Caddesi" ("1. Cadde", "Orta Cadde",
// "Mavi Bulvar" olduğu gibi)
function ygYolAdi(st) {
  const r = yolNo(st.ref),
    n = String(st.name || '')
      .trim()
      .replace(/(\p{L}{2,}) (Cadde|Bulvar)$/u, (t, o, c) =>
        /^(Ana|Orta|Ulu|Yeni|Eski|Büyük|Küçük|Uzun|Yüksek|Mavi|Yeşil|Asmalı|Tavanlı)$/.test(o)
          ? t
          : o + (c === 'Cadde' ? ' Caddesi' : ' Bulvarı')
      );
  return (r && n && !n.includes(r) ? r + ' · ' + n : n || r).slice(0, 60);
}
// Tabeladaki yerler ("D715: Konya, Karaman(Batı); Adana") → "Konya, Karaman (Batı)"
const ygYerAdi = s =>
  String(s || '')
    .replace(/^[^:]*:\s*/, '')
    .replace(/([^\s(])\(/g, '$1 (')
    .split(/\s*[,;]\s*/)
    .filter(Boolean)
    .slice(0, 2)
    .join(', ')
    .slice(0, 50);
// Yol tarifi yanıtının (OSRM biçimi) dönüşleri, gidiş sırasıyla
function ygOku(rt) {
  const H = [],
    aci = x => (x == null || !isFinite(x) ? null : Math.round(x) % 360);
  ((rt && rt.legs) || []).forEach(l =>
    (l.steps || []).forEach(st => {
      const m = st.maneuver || {},
        q = m.location;
      if (!q) return;
      const yol = ygYolAdi(st),
        yer = ygYerAdi(st.destinations),
        so = H[H.length - 1];
      if (/^exit /.test(m.type || '')) {
        // göbekten çıkış: okun yönü ve girilen yolun adı buradan okunur
        if (so && so[4] === 'o') {
          so[3] = aci(m.bearing_after);
          if (yol) so[7] = yol;
          if (yer) so[8] = yer;
        }
        return;
      }
      const t = YG_TUR[m.type] || 'd';
      H.push([
        +(+q[1]).toFixed(5),
        +(+q[0]).toFixed(5),
        aci(m.bearing_before),
        t === 'o' ? null : aci(m.bearing_after),
        t,
        YG_YON[m.modifier] || '',
        t === 'o' ? +m.exit || 0 : t === 'c' ? String(st.exits || '').slice(0, 12) : '',
        yol,
        yer
      ]);
    })
  );
  return H;
}
// Yol tarifi yanıtının çizgisi: [[enlem, boylam]…]
function ygCizgi(rt) {
  const c = rt && rt.geometry;
  return !c ? null : typeof c === 'string' ? cizgiCoz(c) : (c.coordinates || []).map(q => [+(+q[1]).toFixed(5), +(+q[0]).toFixed(5)]);
}

/* ---- Sözü ve oku ---- */
const YG_DON = {
  u: 'U dönüşü yapın',
  kr: 'Keskin sağa dönün',
  r: 'Sağa dönün',
  hr: 'Hafif sağa dönün',
  s: 'Düz devam edin',
  hl: 'Hafif sola dönün',
  l: 'Sola dönün',
  kl: 'Keskin sola dönün'
};
// Türün yöne göre oku: yn-<ad> (005)
const YG_OK = { u: 'u', kr: 'ksag', r: 'sag', hr: 'hsag', s: 'duz', hl: 'hsol', l: 'sol', kl: 'ksol' };
// Dönüşün oku ve sözü: { ik, e }. y: yön, n: çıkış numarası
function ygTarif(t, y, n) {
  const sag = /r$/.test(y),
    sol = /l$/.test(y),
    yan = sag ? 'sag' : sol ? 'sol' : '',
    ok = 'yn-' + (YG_OK[y] || 'duz');
  if (t === 'b') return { ik: YG_OK[y] ? ok : 'navigasyon', e: y && y !== 's' ? 'Yola çıkınca ' + ygKucuk(YG_DON[y]) : 'Yola çıkın' };
  if (t === 'e') return { ik: 'damali-bayrak', e: 'Varış noktası' + (sag ? ' sağda' : sol ? ' solda' : '') };
  if (y === 'u') return { ik: ok, e: YG_DON.u };
  if (t === 'o')
    return { ik: 'yn-gobek-' + (yan || 'duz'), e: n ? 'Göbekte ' + n + '. çıkıştan çıkın' : 'Göbekte ' + ygKucuk(YG_DON[y] || YG_DON.s) };
  if (t === 'c')
    return {
      ik: 'yn-cikis-' + (yan || 'sag'),
      e: n ? n + ' numaralı çıkıştan çıkın' : (sol ? 'Soldaki' : 'Sağdaki') + ' çıkıştan çıkın'
    };
  if (t === 'g') return { ik: yan ? ok : 'yn-duz', e: (sag ? 'Sağdan' : sol ? 'Soldan' : 'Düz') + ' bağlantı yoluna girin' };
  if (t === 'a')
    return { ik: yan ? 'yn-ayrim-' + yan : 'yn-duz', e: 'Yol ayrımında ' + (sag ? 'sağda kalın' : sol ? 'solda kalın' : 'düz devam edin') };
  if (t === 'k') return { ik: 'yn-katil-' + (sag ? 'sag' : 'sol'), e: 'Ana yola katılın' };
  if (t === 's') return { ik: ok, e: 'Yolun sonunda ' + ygKucuk(YG_DON[y] || YG_DON.s) };
  if (t === 'v' && y && y !== 's') return { ik: ok, e: YG_DON[y].replace('dönün', 'devam edin') };
  return { ik: ok, e: YG_DON[y] || YG_DON.s };
}
// Cümle içinde küçük başlar; "K141 numaralı çıkıştan" kısaltmasıyla kalır ("ke yüz kırk bir" okunur)
const ygKucuk = s => (/^\p{Lu}\d/u.test(s) ? s : s[0].toLocaleLowerCase('tr') + s.slice(1));
// Dönüşten sonraki yol: "D400 · Konya yönü". Yolun adında zaten geçen yer yinelenmez ("Konya Kuzey Kavşağı · Konya (Kuzey)").
// soz: okunuşu. Tabela yazıyorsa numaralı yolun adı okunmaz, sürücü tabelaya bakar: "D330, Yeşilova ve Fethiye yönü"
function ygYolu(m, soz) {
  const S = s =>
      String(s || '')
        .toLocaleLowerCase('tr')
        .match(/[\p{L}\d]+/gu) || [],
    Y = S(m.yol),
    yer = m.yer && !S(m.yer).every(s => Y.includes(s)) && m.yer + ' yönü',
    L = soz ? soyYolAdi(m.yol).split(' · ') : [m.yol];
  if (soz && yer) return [L[0], soyYolAdi(yer).replace(', ', ' ve ')].filter(Boolean).join(', ');
  return L.concat(yer || [])
    .filter(Boolean)
    .join(soz ? ', ' : ' · ');
}

/* ---- Dönüşleri çizgiye oturtma ---- */
const YG_PAY = 18; // dönüş çizgiye en çok bu kadar uzak olabilir (m): çizgi 4 m'ye kadar sadeleştirilir
// Çizginin a–b metreleri arasındaki yönü
const ygAci = (G, C, a, b) => rotaAcisi(syYer(G, C, Math.max(0, a)), syYer(G, C, Math.min(C[C.length - 1], b)));
// Çizgi d metresinde dönüşün geldiği yönden gelip gittiği yöne mi gidiyor (göbekte gidiş yönü çıkışınkidir: girişte bakılmaz)
function ygUyar(G, C, d, h) {
  const yakin = (y, a, b, c, e) => y == null || Math.min(syAciFark(ygAci(G, C, a, b), y), syAciFark(ygAci(G, C, c, e), y)) < 55;
  return (
    (h[4] === 'b' || d < 12 || yakin(h[2], d - 12, d - 1, d - 35, d - 4)) &&
    (/[eo]/.test(h[4]) || d > C[C.length - 1] - 12 || yakin(h[3], d + 1, d + 12, d + 4, d + 35))
  );
}
/* H dönüşlerinin çizginin a–b metreleri arasındaki yerleri: [{ d: metre, h }], gidiş sırasıyla. h[9]: dönüşün bulunduğu son çizgideki metresi;
   yol kendi üstünden geçiyorsa doğru geçiş oradan bilinir */
function ygYerlestir(G, C, H, a = 0, b = Infinity) {
  const O = [];
  let bas = 0;
  while (bas + 2 < G.length && C[bas + 1] < a) bas++;
  const bul = (h, x, y) => {
    const kx = 111320 * Math.cos((h[0] * Math.PI) / 180);
    let en = null;
    for (let i = bas; i + 1 < G.length && C[i] <= y && !(en && C[i] > en.d + 150); i++) {
      if (C[i + 1] < x) continue;
      const ay = (G[i][0] - h[0]) * 111320,
        dy = (G[i + 1][0] - h[0]) * 111320 - ay;
      if (Math.min(ay, ay + dy) > YG_PAY || Math.max(ay, ay + dy) < -YG_PAY) continue;
      const ax = (G[i][1] - h[1]) * kx,
        dx = (G[i + 1][1] - h[1]) * kx - ax,
        u = dx * dx + dy * dy,
        t = u ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / u)) : 0,
        off = Math.hypot(ax + t * dx, ay + t * dy),
        d = C[i] + t * (C[i + 1] - C[i]);
      if (off <= YG_PAY && d > x - 1 && !(en && off >= en.off - 0.5) && ygUyar(G, C, d, h)) en = { d, off, i };
    }
    return en;
  };
  H.forEach(h => {
    const en = (h[9] != null && bul(h, Math.max(a, h[9] - 2000), Math.min(b, h[9] + 2000))) || bul(h, a, b);
    if (!en) return;
    bas = en.i;
    a = en.d; // sonraki dönüş bundan önce olamaz (halka çizen bağlantı yolu ayrıldığı yerin yanından yeniden geçer)
    O.push({ d: en.d, h });
  });
  return O;
}
// Dönüşün çizgiden okunan yönü: d metresine gelirken gidilen yöne göre b derecesi
const ygSap = (G, C, d, b) => ((b - ygAci(G, C, d - 35, d - 2) + 540) % 360) - 180;
/* Kontrol noktası kavşağın biraz ötesine düştüyse çizgi oraya gidip döner; tarif "U dönüşü yapın, ardından sola dönün" oluyordu. Sürücü kavşaktan
   doğrudan döner: ikisinin yerine kavşaktaki tek dönüş yazılır (düz geçiliyorsa hiçbiri). Durulacak noktaya (dur) gidilir */
function ygUcGeri(G, C, O, dur) {
  for (let i = O.length - 1; i >= 0; i--) {
    const u = O[i],
      j = u.ara ? O.findIndex((o, x) => x > i && !o.sus) : -1,
      z = O[j];
    if (!z || z.d - u.d > 250 || dur.some(m => Math.abs(m - u.d) < 60)) continue;
    const gobek = z.t === 'o',
      once = O.filter(o => o.d < u.d && !o.sus && Math.abs(o.d - (2 * u.d - z.d)) < (gobek ? 80 : 30)), // kavşaktan ilk geçişin tarifi
      k = gobek && once[0] ? once[0].d : 2 * u.d - z.d;
    if (k < 40 || hav(syYer(G, C, k), syYer(G, C, z.d)) > (gobek ? 80 : 25)) continue;
    const f = ygSap(G, C, k, gobek ? ygAci(G, C, z.d + 60, z.d + 90) : ygAci(G, C, z.d + 2, z.d + 35)),
      y = ygYonu(f),
      t = Math.abs(f) < 35 ? 'i' : gobek ? 'o' : 'd';
    O.splice(i, j - i + 1);
    once.forEach(o => O.splice(O.indexOf(o), 1));
    O.push({ ...z, d: k, t, y, ...ygTarif(t, y, 0), az: y === 's', sus: t === 'i', no: z.no + 'k' });
    O.sort((a, b) => a.d - b.d);
    i = Math.min(i, O.length);
  }
}
/* Çizgideki dönüşler [{ d, t, y, ik, e, yol, yer, az, sus, no }]. az: yalnız dibinde söylenir; sus: yalnız yolun adı (söylenmez, yazılmaz).
   HL: havuzlar [{ H: gidiş sırasıyla dönüşler, a, b: çizginin hangi metreleri arasında }]; aynı dönüş iki havuzda olabilir. bag: çizginin
   başına yoldan uzak bir yerden gelinecekse o yön (derece). dur: durulacak ara noktaların metreleri, kapi: yoldan içerideki duraktan (tesis)
   yola çıkılan yerler; orada gelinen yola dönülse de ne yana dönüleceği söylenir */
function ygListe(G, C, HL, bag, dur = [], kapi = []) {
  if (!G || G.length < 2) return [];
  const top = C[C.length - 1],
    A = HL.flatMap(x => ygYerlestir(G, C, x.H, x.a, x.b)).sort((a, b) => a.d - b.d),
    O = [];
  let var_ = null,
    cikis = 0;
  A.forEach(({ d, h }) => {
    let [, , , son, t, y, n] = h,
      ara = false;
    const isaretli = b => ygSap(G, C, d, b);
    if (t === 'e') {
      if (d > top - 3000) var_ = { d, y };
      return;
    }
    if (t === 'b') {
      /* çıkış noktası yoldan uzaktaysa yola ne yöne çıkılacağı söylenir. Ara noktada iki bacağın yanıtında da dönüş yazmaz (her bacak ayrı
         istenir): nokta kavşaktaysa dönüş, yeni bacağın gittiği yönden okunur; aynı yolun virajı, az önce söylenen dönüşün devamı değilse */
      const ilk = d <= C[1] + 1 && !cikis,
        o = O[O.length - 1];
      y = son == null ? 's' : d > 20 ? ygYonu(isaretli(son)) : ilk && bag != null ? ygYonu(((son - bag + 540) % 360) - 180) : 's';
      const ayni = o && ((o.yol && o.yol === h[7]) || (!o.sus && d - o.d < 40));
      if (!ilk) t = kapi.some(m => Math.abs(m - d) < 5) && y !== 's' ? 'b' : y === 'u' || (/^k?[rl]$/.test(y) && !ayni) ? 'd' : 'i';
      else if (y === 's' && bag == null) t = 'i';
      ara = !ilk && y === 'u';
      cikis = 1;
    }
    if (t === 'o') y = ygYonu(isaretli(son != null ? son : ygAci(G, C, d + 60, d + 90)));
    if (t === 'v' && /^(s|hr|hl|)$/.test(y)) t = 'i';
    const once = O[O.length - 1];
    if (once && d - once.d < 25 && once.t === t && once.y === y) return;
    O.push({
      d,
      t,
      y,
      ...ygTarif(t, y, n),
      yol: h[7],
      yer: h[8],
      az: t === 'k' || y === 's',
      sus: t === 'i',
      ara,
      no: h[0] + ',' + h[1] + t + y
    });
  });
  ygUcGeri(G, C, O, dur);
  // varış: yol tesise kadar gitmiyorsa çizginin son parçası hangi yana sapıyor
  const yan = var_ && top - var_.d > 20 ? ygYonu(ygSap(G, C, var_.d, ygAci(G, C, var_.d + 2, top))) : '';
  O.push({ d: top, t: 'e', y: '', ...ygTarif('e', yan || (var_ && var_.y) || '', 0), yol: '', yer: '', az: false, sus: false, no: 'e' });
  return O;
}

/* ---- Güzergahın dönüşleri ----
   R: listenin kurulduğu çizgi, L: dönüşler, B: dönüşleri bilinen bölümleri, ek: buradan varışa istenen tarif (393 syViaBul), S: söylenenler,
   dis: araç çizgiden ayrıldı (dönüşü kaçırdı, yandaki yola girdi), g: sıradaki dönüş (ygGun), ok: haritadaki ok */
const YG = {
  R: null,
  L: [],
  B: [],
  ek: null,
  S: {},
  dis: 0,
  disN: 0,
  g: null,
  fixT: 0,
  no: '',
  gec: null,
  bas: 1,
  son: 0, // varış yazıldı, bitişin dibine gelinmedi (ygSonu)
  ok: null,
  okK: '',
  sozT: 0
};
/* Güzergahın bilinen dönüşleri: [{ H: gidiş sırasıyla dönüşler, a, b: güzergahın bu metreleri arasındakiler; oradaki bütün dönüşler }] */
function ygHavuz() {
  const P = rotaNoktalari(),
    A = PTS.map(p => syAsil(p).ll),
    D = bacakDonusler(),
    B = syB(),
    H = [];
  // gidilen yola uyarlanmış güzergahta (393) araçtan sonraki dönüşler çizgiyle birlikte saklanır
  if (B && B.y === yon && Array.isArray(B.M)) H.push({ H: B.M, a: Math.max(0, (+B.s || 0) - 500), b: Infinity });
  for (let k = 0; k < last(); k++) {
    const i = Math.min(ORD[k], ORD[k + 1]),
      // nokta asıl yerine döndüyse ilk planın bacağı da geçerlidir (393 syAsilYer)
      M = D[bacakYolAnah(P[i], P[i + 1])] || (B && D[bacakAnah(A[i], A[i + 1]) + (yon === 'D' ? '<' : '')]);
    if (M) H.push({ H: M, a: Math.max(0, WPD[k] - 500), b: WPD[k + 1] + 500, tam: !syBacak(P[i], P[i + 1], i) });
  }
  if (YG.ek && YG.ek.R === R) H.push(YG.ek);
  return H;
}
// Güzergahın çizgisindeki dönüşler
function ygRota() {
  if (YG.R === R) return YG.L;
  const H = ygHavuz();
  YG.R = R;
  YG.B = H.filter(x => x.tam !== false)
    .map(x => [x.a, x.b])
    .sort((x, y) => x[0] - y[0]);
  const dur = ORD.map((_, k) => (k && k < last() && mola(k) ? WPD[k] : null)).filter(m => m != null);
  return (YG.L = H.length ? ygListe(R, CUM, H, null, dur) : []);
}
// Güzergahın a–b metreleri arasındaki bütün dönüşler biliniyor mu: bilinmeyen bölümün ardındaki dönüş "sıradaki" diye söylenmez
function ygBilinir(a, b) {
  for (const [x, y] of YG.B) if (x <= a + 100 && y > a) a = y;
  return a > b - 100;
}
// Buradan varışa istenen yol tarifinin (y: 393 syYolIste) dönüşleri; tarif güzergahın kalanı kadarsa kalan yolun hepsi bilinir
function ygEkle(y) {
  ygRota(); // bilinen bölümler eldeki çizgininkiler olsun
  if (!y.m || !y.m.length || ygBilinir(prog, CUM[CUM.length - 1])) return;
  YG.ek = { R, H: y.m, a: Math.max(0, prog - 500), b: Infinity, tam: Math.abs(CUM[CUM.length - 1] - prog - y.d) < 500 + 0.03 * y.d };
  YG.R = null;
}
/* Gidilen yola uyarlanan güzergahın (393 syUygula) S çizgisinde aracın yerinden (s0) sonraki dönüşler, gidiş sırasıyla. m: yeni yol tarifininkiler;
   tek: kalan yol baştan sona o tariftir, değilse eldeki güzergahın dönüşleriyle birleşir */
function ygKalan(S, C, s0, m, tek) {
  const O = [];
  (m ? [m] : [])
    .concat(tek ? [] : ygHavuz().map(x => x.H))
    .flatMap(H => ygYerlestir(S, C, H, Math.max(0, s0 - 100)))
    .sort((a, b) => a.d - b.d)
    .forEach(({ d, h }) => {
      const o = O[O.length - 1];
      if (!o || d - o[9] > 25 || o[4] !== h[4] || o[5] !== h[5]) O.push(h.slice(0, 9).concat(Math.round(d)));
    });
  return O;
}
/* Araç çizgiden ayrıldı mı: dönüşü kaçırdı ya da yanındaki yola girdi. Güzergahtan sapma (390 yanYol, 120 m) bunun için geç kalıyordu.
   Kaba konum sayılmaz (tünel, kent içi). off: çizgiye uzaklık */
function ygSapma(off, acc) {
  if ((acc || 0) > 60) return;
  const es = Math.max(45, 1.5 * (acc || 20));
  if (off < es * 0.6) YG.dis = YG.disN = 0;
  else if (off > es && speed > 3 && ++YG.disN >= 3) YG.dis = 1;
}
/* Varış saati bitişe 300 m kala yazılır (390 bitisteMi); araç daha gidiyordur, aradaki dönüşler bitişin dibine dek tarif edilir. Az önce
   yazılan varıştan sonra bitişe kalan yol (m); varılmadıysa, bitişe gelindiyse, varış eskiyse 0 */
function ygSonu() {
  if (watchId == null || !CS.varisT) return 0;
  const e = EV.find(x => x.t === 'var' && x.k === last()),
    kal = CUM[CUM.length - 1] - prog;
  return e && Date.now() - e.ts < 10 * 60000 && kal > 25 && kal < 1600 ? kal : 0;
}
/* Tarif edilen aracın yeri { p: güzergahtaki metresi, v: hız (m/sn), t: konumun anı, ar }: intikali yürüten telefonda takibin, konvoya araç olarak
   katılmış telefonda (480) kendi aracının; önündeki konvoya değil kendi önündeki dönüşe bakar. Söylenecek yer yoksa null */
function ygBen() {
  if (watchId != null) {
    const m = yolMola();
    /* "Mola ver"e giderken basıldıysa durana dek tarif sürer (450 molaBeklenir): mola yerine de o yoldan gidiliyor. Takibin ilk konumu gelmeden
       haritanın bildiği yer yeter: bant "Yola çık"a basılınca tarifiyle gelir, sonradan yazısı değişmez (v264) */
    return (lastFix || (ILK && GM.ll)) && (!m || molaBeklenir(m, lastFixT)) && (!varisVar() || ygSonu())
      ? { p: prog, v: speed || 0, t: lastFixT }
      : null;
  }
  const b = AR.w != null && benimHareket();
  if (!b || !b.taze) return null;
  const x = projeKonvoy(b.ll);
  return x.off < (YG.g ? 90 : 60) && x.d < CUM[CUM.length - 1] - 100 && !ygTers(b, x.d) ? { p: x.d, v: b.sp, t: b.t, ar: 1 } : null;
}
/* Katılmış araç güzergahın yolunda ters yöne mi gidiyor (toplanma yerine geliyor, geri dönüyor): az önce geçtiği dönüş "sıradaki" sanılıyordu.
   Dururken son bilinen yön geçerlidir; keskin virajda satır gidip gelmesin diye yazan tarif ikinci ters konumda kalkar */
function ygTers(b, d) {
  if (b.t !== YG.tersT && b.sp > 3 && AR.hd != null) {
    const h = ygAci(R, CUM, Math.max(0, d - 15), d + 15);
    YG.tersT = b.t;
    YG.tersN = h != null && Math.abs(aciFark(AR.hd, h)) > 120 ? (YG.tersN || 0) + 1 : 0;
  }
  return YG.tersN > (YG.g ? 1 : 0);
}
/* Sıradaki dönüş: { u: kalan metre, m: dönüş, s: hemen ardından gelen dönüş, yol: üzerinde gidilen yol, once: son dönüşten beri gidilen metre, G,
   C, v, t }; tarif yoksa null (izlerken, molada, varışta, yol yeniden hesaplanırken) */
function ygSira() {
  const b = R.length > 1 && ygBen();
  if (!b) return null;
  let L_ = null,
    G = R,
    C = CUM,
    p = b.p,
    uzak = 0; // yola daha çıkılmadıysa yola uzaklık
  if (!b.ar && lastFix && !rotaYolunda() && KC.geo && KC.geo.M && Date.now() - KC.t < 20 * 60000) {
    const k = kalanYerBul(lastFix);
    if (k.off < 80 || (KC.geo.bag > 25 && k.d < 5 && k.off < KC.geo.bag + 300)) {
      L_ = KC.geo.M;
      G = KC.geo.P;
      C = KC.geo.C;
      p = k.d;
      if (k.d < 5 && k.off > 25) uzak = k.off;
    }
  }
  if (!L_) {
    if (!b.ar && (offRoute || CS.yanYol || YG.dis)) return null;
    L_ = ygRota();
  }
  const g = ygSec(L_, p, uzak);
  return !g || (G === R && !ygBilinir(p, g.m.d)) ? null : { ...g, G, C, v: b.v, t: b.t };
}
// L_ dönüşlerinden p metresinden sonra geleni; uzak: yola daha çıkılmadıysa yola uzaklık
function ygSec(L_, p, uzak) {
  let i = 0,
    yol = '',
    once = 0;
  for (; i < L_.length && (L_[i].sus || (L_[i].d <= p + 3 && !(uzak && L_[i].t === 'b'))); i++)
    if (L_[i].d <= p + 3) {
      yol = L_[i].yol;
      if (!L_[i].sus) once = L_[i].d;
    }
  const m = L_[i];
  if (!m) return null;
  let s = null;
  for (let j = i + 1; j < L_.length && !s; j++) if (!L_[j].sus) s = L_[j];
  return { u: Math.max(0, m.d - p) + uzak, m, s, yol, once: p - once };
}
// Dönüşe kalan yolun yazısı
const ygMesafe = u => (u < 25 ? 'Şimdi' : u < 95 ? Math.round(u / 10) * 10 + ' m' : u < 950 ? Math.round(u / 50) * 50 + ' m' : kmYaz(u));

/* ---- Ses ---- */
// "800 metre", "2 kilometre", "2 buçuk kilometre" (158 okur)
function ygMesafeSoz(u) {
  return u < 950
    ? (u < 95 ? Math.round(u / 10) * 10 : Math.round(u / 50) * 50) + ' metre'
    : (u < 9500 ? String(Math.round(u / 500) / 2).replace('.', ',') : Math.round(u / 1000)) + ' kilometre';
}
// Tarifin sözü; saati tutulur: öbür sözler (160 sesKontrol) ardından gelir
function ygSoyle(t) {
  YG.sozT = Date.now();
  soyle(t);
  SES.dedi = ''; // "tekrar söyle" denince o anki uzaklığıyla söylenir (774)
}
// Söylenenlerin boş kaydı (ygSes D): ilk dönüş hemen söylenir
const ygSesBas = () => ({ S: {}, no: '', gec: null, bas: 1 });
/* Dönüşü zamanında söyler: hızlı yolda 2 km ve 800 m, kent dışında 1 km ve 400 m, kentte 250 m kala; bir de dönüşün dibinde (≈6 sn önce).
   Her uyarı dönüş başına bir kez; araç hızlanınca uyarının yeri öne gelir, 20 sn önce söylenen o zaman yinelenmez. Uzun düz yolda dönüşten sonra
   "D400 üzerinde 45 kilometre devam edin" denir. D: söylenenlerin kaydı { S, no, gec, bas } (intikal YG, yol tarifi 510 YT.ses). */
function ygSes(g, D) {
  if (!SES.acik) return;
  const { u, m, s, v } = g,
    S = (D.S[m.no] = D.S[m.no] || {}),
    hizli = v > 19,
    U = hizli ? [2000, 800] : v > 12 ? [1000, 400] : [0, 250],
    dip = Math.max(45, Math.min(220, v * 6.5)),
    yolu = ygYolu(m, 1),
    ardi = s && s.t !== 'e' && s.d - m.d < (hizli ? 500 : 200) ? ', ardından ' + ygKucuk(s.e) : '',
    // S.ad: yolun adı en son ne zaman söylendi
    gecen = Date.now() - (S.ad || 0),
    soz = (once, ad_) => (once ? once + ' sonra ' + ygKucuk(m.e) : m.e) + (ad_ && yolu ? '. ' + yolu : '');
  // aynı dönüş listede kaldıkça sözler yinelenmez; yeni dönüşte uzun düz yol
  if (D.no !== m.no) {
    delete D.S[D.no];
    D.no = m.no;
    D.gec = D.bas || u > 5000 ? { t: Date.now(), bas: D.bas } : null;
    D.bas = 0;
    // ilk uyarının sözü (yolun adıyla) şimdiden üretilir (160): zamanı gelince üretilseydi geç kalırdı
    if (m.t !== 'e' && !m.az && u > (U[0] || U[1]) + 100) sesHazirla(soz(ygMesafeSoz(U[0] || U[1]), 1)).catch(() => {});
  }
  if (D.gec && (D.gec.bas || g.once > 150 || Date.now() - D.gec.t > 15000)) {
    const bas = D.gec.bas;
    D.gec = null;
    if (u > 5000) return ygSoyle((g.yol ? soyYolAdi(g.yol.split(' · ')[0]) + ' üzerinde ' : '') + ygMesafeSoz(u) + ' devam edin');
    if (bas && m.t === 'b' && !m.az) {
      // yola nereden çıkılacağı araç daha yerindeyken söylenir; bir dakikadan sonra kalkarsa yolun başında bir kez daha
      S.a = S.b = 1;
      S.T = S.ad = Date.now();
      return ygSoyle(soz('', 1) + ardi);
    }
    if (bas && u > U[1] * 1.1 && !m.az) {
      S.a = 1;
      S.ad = Date.now();
      return ygSoyle(soz(ygMesafeSoz(u), 1));
    }
  }
  // varışı ygGun (yol tarifinde ytNavGun) söyler; burada yalnız hangi yanda olduğu, durakta kaçıncı durak olduğu
  if (m.t === 'e') {
    if (u <= 450 && !S.c && m.e !== 'Varış noktası') ygSoyle(soz(ygMesafeSoz(Math.max(50, u)), 0));
    if (u <= 450) S.c = 1;
    return;
  }
  if (u <= dip) {
    if (S.c || (S.T && (v < 1.5 || Date.now() - S.T < 60000))) return;
    S.a = S.b = S.c = 1;
    return ygSoyle(soz('', gecen > 90000) + ardi);
  }
  if (m.az || m.t === 'b') return;
  if (u <= U[1] && u > dip + 60 && !S.b) {
    if (gecen < 20000) return;
    S.a = S.b = 1;
    S.ad = Date.now();
    ygSoyle(soz(ygMesafeSoz(u), 1) + ardi);
    // dönüşün dibinde söylenecek söz önceden üretilir (160)
    sesHazirla(soz('', 0) + ardi).catch(() => {});
  } else if (U[0] && u <= U[0] && u > U[0] * 0.6 && !S.a) {
    S.a = 1;
    S.ad = Date.now();
    ygSoyle(soz(ygMesafeSoz(u), 1));
  }
}

/* ---- Haritadaki ok ----
   Dönüşün üstünde, çizginin kendisi boyunca kısa kalın beyaz ok; 1,5 km kala görünür */
function ygOkSil() {
  if (YG.ok) YG.ok.forEach(k => map.removeLayer(k));
  YG.ok = null;
  YG.okK = '';
}
function ygOkCiz(g) {
  const z = map.getZoom();
  if (!g || g.u > 1500 || z < 14 || g.m.t === 'e') return void (YG.ok && ygOkSil());
  const anah = g.m.no + '|' + Math.round(z * 4) + '|' + (g.G === R);
  if (anah === YG.okK) return;
  ygOkSil();
  const top = g.C[g.C.length - 1],
    // ok yakınlığa göre aynı boyda görünsün: 1 piksel kaç metre
    px = (156543 * Math.cos((g.G[0][0] * Math.PI) / 180)) / 2 ** z,
    boy = Math.max(25, Math.min(110, 34 * px)),
    P = syDilim(g.G, g.C, Math.max(0, g.m.d - boy), Math.min(top, g.m.d + boy)),
    uc = map.project(P[P.length - 1], z),
    geri = map.project(syYer(g.G, g.C, Math.min(top, g.m.d + boy) - 6 * px), z),
    dx = uc.x - geri.x,
    dy = uc.y - geri.y,
    b = Math.hypot(dx, dy) || 1,
    ucgen = k =>
      [
        [uc.x + (dx / b) * 9 * k, uc.y + (dy / b) * 9 * k],
        [uc.x - (dy / b) * 9 * k - (dx / b) * 3, uc.y + (dx / b) * 9 * k - (dy / b) * 3],
        [uc.x + (dy / b) * 9 * k - (dx / b) * 3, uc.y - (dx / b) * 9 * k - (dy / b) * 3]
      ].map(q => map.unproject(L.point(q[0], q[1]), z)),
    koyu = hrtRenk('--yol-kenar', '#0d2c5e'),
    o = { lineJoin: 'round', lineCap: 'round', interactive: false };
  YG.ok = [
    L.polyline(P, { ...o, color: koyu, weight: 11, opacity: 0.95 }),
    L.polygon(ucgen(1.25), { ...o, color: koyu, weight: 3, fillColor: koyu, fillOpacity: 1 }),
    L.polyline(P, { ...o, color: '#fff', weight: 7, opacity: 1 }),
    L.polygon(ucgen(1), { ...o, stroke: false, fillColor: '#fff', fillOpacity: 1 })
  ];
  YG.ok.forEach(k => k.addTo(map));
  YG.okK = anah;
}
// Dönüşe yarım dakikadan az kaldı mı: şarj tasarruf ekranı haritayı örtmez (795)
const ygYakin = () => !!YG.g && YG.g.u < Math.max(300, Math.min(900, YG.g.v * 32));
// Dönüşe yaklaşınca harita kavşağı gösterecek kadar yaklaşır (040 navYakinlik)
function ygYakinlik() {
  const g = YG.g;
  return g && !g.m.sus && g.m.t !== 'k' && g.u < (g.v > 16 ? 400 : 180) ? NAV_YAKIN[0] : 0;
}

/* ---- Bant ---- */
// Simgeyi (005 #i-…) yalnız değiştiyse yazar
function simgeYaz(use, ad_) {
  if (use.getAttribute('href') !== '#i-' + ad_) use.setAttribute('href', '#i-' + ad_);
}
// Sıradaki dönüşü satırına yazar (kap: .yb-yon; üst bantta ve yol tarifinde, 510). e: tarifin yerine geçen söz
function ygYaz(kap, g, e) {
  const q = x => kap.querySelector(x),
    is = q('.yb-tarif > span'),
    yol = ygYolu(g.m),
    // hemen ardından gelen dönüş: "Sonra ↰"
    s = g.s && g.u < 3000 && g.s.d - g.m.d < (g.v > 19 ? 600 : 300) ? g.s : null;
  simgeYaz(q('.yb-ok use'), g.m.ik);
  yaz(q('.yb-tarif > b'), ygMesafe(g.u));
  yaz(is, e || g.m.e);
  if (is._n !== is._yz) is.style.setProperty('--n', (is._n = is._yz).length); // tek satıra sığacak yazı boyu (31)
  yaz(q('.yb-tarif > small'), yol);
  gizle(q('.yb-tarif > small'), !yol);
  gizle(q('.yb-sonra'), !s);
  if (s) simgeYaz(q('.yb-sonra use'), s.ik);
}
/* Üst bandın dönüş satırı; her çizimde (100 bantYaz), konvoydaki araçta her konumda (480). Sıradaki nokta altında tek satırdır */
function ygGun() {
  // başka bir yere yol tarifi yürürken sıradaki dönüş onunkidir (YG.g'yi 510 ytNavGun yazar): intikalinki yazılmaz, söylenmez
  const g = YT.nav ? null : (YG.g = ygSira());
  sinifYaz($('yolBant'), 'surucu', watchId != null || AR.w != null); // bantın boyu sürücüde hep aynı (31)
  sinifYaz($('yolBant'), 'yonlu', !!g);
  gizle($('ybYon'), !g);
  if (watchId == null && AR.w == null && !YG.bas) {
    // takip durdu: sonraki "Yola çık"ta ilk dönüş yeniden söylenir
    Object.assign(YG, ygSesBas());
    YG.dis = YG.disN = YG.son = 0;
  }
  // bitişin dibine gelindi
  if (ygSonu()) YG.son = 1;
  else if (YG.son && watchId != null) {
    YG.son = 0;
    if (CS.varisT && !YT.nav) ygSoyle('Varış noktasına ulaştınız');
  }
  try {
    ygOkCiz(YT.acik && !YT.nav ? null : YG.g);
  } catch (_) {}
  if (!g) return;
  ygYaz($('ybYon'), g);
  if (g.t !== YG.fixT && !ILK) {
    YG.fixT = g.t;
    try {
      ygSes(g, YG);
    } catch (_) {}
  }
}
