/* ===== Haritadaki işaretler: trafik ışıkları, sabit radarlar, karakollar ve yolda bildirilenler (v253) =====
   Kullanıcının isteği: ışık, radar ve polis haritada Google Maps ve Yandex'teki gibi kendiliğinden görünsün. Önceden yalnız planlanan yolun
   120 m içindekiler çizilirdi ve sunucudan istenirdi: güvenli modda, internetsizken ve başka yoldan gidince hiçbiri görünmüyordu.
   Bütün Türkiye'nin listesi artık uygulamanın kendi dosyasındadır (harita-tr/isaret-2612.json.gz, ≈50 KB; OpenStreetMap'ten): bir kez iner,
   internetsiz de durur, konum hiçbir yere gitmez. Harita nereye bakıyorsa oradakiler çizilir. Yolda bildirilenler (270; polis kontrolü,
   radar, kaza, yol çalışması…) konvoyun mesajlarından okunur ve süresi dolunca kalkar. Radara ve bildirilenlere yaklaşırken uyarılır:
   güzergahta güzergah boyunca, başka yolda önümüzdeki yol (026) boyunca ölçülür. */
const ISR = {
  v: null, // 0,1°'lik bölge → [ışıklar [e, b, …], radarlar [e, b, sınır, …], karakollar [e, b, ad, …]]; e, b: bölgenin köşesinden 0,00001°
  radarT: [], // bütün radarlar ve karakollar düz liste: {ll, m} ve {ll, ad}
  karT: [],
  imza: '', // güzergahtakiler bu güzergah için ayrıldı
  isik: [], // güzergahtakiler: {ll, d: güzergahtaki yeri (m)}
  radar: [],
  bild: [], // yolda bildirilenler: {id, ll, t, no, kim, d?}
  ly: L.layerGroup().addTo(map),
  m: new Map(),
  uyari: new Map(), // işaret → son uyarının saati
  t: 0,
  zt: 0,
  dene: 0
};
/* "Yolda bildir" türleri haritada: BD_TUR sırası → [kaç saat görünür, simge, ton, ad, uzaktan yaklaşana söylenecek söz] */
const ISR_BILD = {
  9: [1.5, 'araba', 'uyari', 'Yoğun trafik', 'ileride trafik yoğun'],
  10: [3, 'siren', 'tehlike', 'Kaza', 'ileride kaza bildirildi'],
  11: [24, 'insaat', 'uyari', 'Yol çalışması', 'ileride yol çalışması bildirildi'],
  12: [12, 'yasak', 'tehlike', 'Yol kapalı', 'ileride yolun kapalı olduğu bildirildi'],
  13: [2, 'kalkan', 'bilgi', 'Polis kontrolü', 'ileride polis kontrolü bildirildi'],
  14: [2, 'sis', 'uyari', 'Görüş kötü', 'ileride görüşün kötü olduğu bildirildi'],
  15: [6, 'kar', 'uyari', 'Buzlu yol', 'ileride yolun buzlu olduğu bildirildi'],
  16: [1, 'pati', 'uyari', 'Yolda hayvan', 'ileride yolda hayvan bildirildi'],
  18: [2, 'radar-kamera', 'tehlike', 'Radar', 'radar ileride']
};
// Bir konumun 0,1° bölge anahtarı
const karoK = (a, o) => Math.floor(a * 10) + '_' + Math.floor(o * 10);
// Güzergâhın geçtiği bölgelerin anahtarları (sırasıyla, tekrarsız)
function karoListe() {
  const G = ROUTE.G,
    K = [],
    gor = new Set();
  const ek = (a, o) => {
    const k = karoK(a, o);
    if (!gor.has(k)) {
      gor.add(k);
      K.push(k);
    }
  };
  for (let i = 0; i < G.length; i++) {
    ek(G[i][0], G[i][1]);
    if (i + 1 < G.length) {
      const da = G[i + 1][0] - G[i][0],
        dob = G[i + 1][1] - G[i][1],
        n = Math.ceil(Math.max(Math.abs(da), Math.abs(dob)) / 0.003);
      for (let j = 1; j < n; j++) ek(G[i][0] + (da * j) / n, G[i][1] + (dob * j) / n);
    }
  }
  return K;
}
// Listeyi açar (açılıştan 5 sn sonra); inemezse 1, 2, 4… en çok 10 dakika sonra yeniden dener
async function isrYukle() {
  try {
    const { k } = JSON.parse(new TextDecoder().decode(await yaGz('isaret-2612.json.gz')));
    for (const z in k) {
      const [a, o] = isrKose(z),
        [, r = [], p = []] = k[z];
      for (let i = 0; i < r.length; i += 3) ISR.radarT.push({ ll: [a + r[i] / 1e5, o + r[i + 1] / 1e5], m: r[i + 2] });
      for (let i = 0; i < p.length; i += 3) ISR.karT.push({ ll: [a + p[i] / 1e5, o + p[i + 1] / 1e5], ad: p[i + 2] });
    }
    ISR.v = k;
    try {
      localStorage.removeItem('it_karo1'); // eski sürümün sunucudan alınan bölgeleri
    } catch (_) {}
    isrBildOku();
    isrCiz();
    yolBilgiYaz();
  } catch (_) {
    setTimeout(isrYukle, Math.min(600000, 60000 * 2 ** ISR.dene++));
  }
}
const isrKose = z => z.split('_').map(x => x / 10);
// Bölgedeki ışıklar: [[enlem, boylam], …]
function isrIsiklar(z) {
  const h = ISR.v[z],
    L_ = [];
  if (h) {
    const [a, o] = isrKose(z);
    for (let i = 0; i < h[0].length; i += 2) L_.push([a + h[0][i] / 1e5, o + h[0][i + 1] / 1e5]);
  }
  return L_;
}
/* Radar gidilen yakanın mı? a → b: yolun o parçası, gidiş yönünde; off: yola uzaklığı. Listedeki 722 radarın %95'i yolunun 10 m içindedir;
   bölünmüş yolda karşı yakanın yolu ise solda, 10-27 m ötededir (telefondaki yol ağıyla ölçüldü). v258'e dek iki yanda 60 m içindeki her radar
   söyleniyordu: karşı yakadaki de, yan yoldaki de */
function isrBuYaka(ll, a, b, off) {
  const sol = (b[1] - a[1]) * (ll[0] - a[0]) - (b[0] - a[0]) * (ll[1] - a[1]) > 0;
  return off <= (sol ? 12 : 30);
}
/* Güzergahın üstündeki ışık, radar ve bildirilenleri güzergahtaki yerleriyle ayırır (güzergah, yönü ya da bildirilenler değişince). Aynı
   yoldan dönen güzergahta işaret gidişte de dönüşte de sayılır */
function isrGuzergah() {
  const imza = [yon, R.length, Math.round(CUM[CUM.length - 1] || 0), (ROUTE || {}).src, ISR.bild.map(b => b.id)].join('|');
  if (!ISR.v || ISR.imza === imza) return;
  ISR.imza = imza;
  ISR.isik = [];
  ISR.radar = [];
  ISR.bild.forEach(b => (b.d = null));
  if (R.length > 1 && ROUTE.src !== 'düz') {
    // çizginin geçtiği 0,002°'lik kareler → oradaki parçalar [ilk, son, ilk, son…]
    const Q = new Map(),
      B = new Set(),
      no = (a, o) => Math.floor(a * 500) * 1e5 + Math.floor(o * 500);
    for (let i = 0; i + 1 < R.length; i++) {
      const da = R[i + 1][0] - R[i][0],
        db = R[i + 1][1] - R[i][1],
        n = Math.max(1, Math.ceil(Math.max(Math.abs(da), Math.abs(db)) / 0.002));
      for (let j = 0; j <= n; j++) {
        const a = R[i][0] + (da * j) / n,
          o = R[i][1] + (db * j) / n,
          q = Q.get(no(a, o));
        if (!q) {
          Q.set(no(a, o), [i, i]);
          // bölge sınırından giden yolda, sınırın öbür yanında kalan işaret de bulunur (v259)
          for (const s of [-0.002, 0.002]) for (const t of [-0.002, 0.002]) B.add(karoK(a + s, o + t));
        } else if (CUM[i] - CUM[q[q.length - 1]] < 500) q[q.length - 1] = i;
        else q.push(i, i);
      }
    }
    // işaretin güzergahtaki yerleri: en çok esik metre uzağından her geçiş için bir yer; yaka: yalnız gidilen yakadaysa
    const yer = (ll, esik, yaka) => {
      const A = [],
        D = [];
      for (let a = -1; a < 2; a++)
        for (let o = -1; o < 2; o++) {
          const q = Q.get(no(ll[0] + a * 0.002, ll[1] + o * 0.002)) || [];
          for (let i = 0; i < q.length; i += 2) A.push([q[i], q[i + 1]]);
        }
      A.sort((x, y) => x[0] - y[0]);
      for (let i = 0; i < A.length; i++) {
        let [b, s] = A[i];
        while (i + 1 < A.length && CUM[A[i + 1][0]] - CUM[s] < 500) s = Math.max(s, A[++i][1]);
        const r = project(ll, b, s + 1),
          n = Math.min(idxAt(r.d), R.length - 2);
        if (r.off <= esik && (!yaka || isrBuYaka(ll, R[n], R[n + 1], r.off))) D.push(r.d);
      }
      return D;
    };
    for (const z of B) for (const ll of isrIsiklar(z)) for (const d of yer(ll, 45)) ISR.isik.push({ ll, d });
    for (const x of ISR.radarT) if (B.has(karoK(x.ll[0], x.ll[1]))) for (const d of yer(x.ll, 30, true)) ISR.radar.push({ ...x, d });
    for (const b of ISR.bild) if (B.has(karoK(b.ll[0], b.ll[1]))) b.d = yer(b.ll, 80).find(d => d > prog - 200) ?? null;
    // bir kavşağın ışıkları ve yan yana yazılmış radar tek sayılır
    const tekle = (L_, aralik) =>
      L_.sort((a, b) => a.d - b.d || (b.m || 0) - (a.m || 0)).filter((x, i) => !i || x.d - L_[i - 1].d > aralik);
    ISR.isik = tekle(ISR.isik, 60);
    ISR.radar = tekle(ISR.radar, 100);
  }
  isrCizSonra(0);
}

// ---- yolda bildirilenler (270) ----
// Bildirimin bugünkü yaşı: "12 dk önce", "2 sa 5 dk önce" (haritadaki etikette kısa: "2 sa önce")
const isrYas = (t, kisa) => {
  const dk = Math.max(0, Math.round((Date.now() - t) / 60000));
  return dk < 1
    ? 'az önce'
    : (dk < 60 ? dk + ' dk' : Math.floor(dk / 60) + ' sa' + (!kisa && dk % 60 ? ' ' + (dk % 60) + ' dk' : '')) + ' önce';
};
/* Konvoyun genel mesajlarındaki "Yolda bildir" iletilerini (270 bdMetin: simge, TÜR, – bildiren, saat, konum) okur; süresi dolmamışları ve
   aynı yerde aynı türün yalnız en yenisini alır. Mesaj listesi yenilenince (190) ve dakikada bir çağrılır */
function isrBildOku() {
  const S = Date.now(),
    L_ = [];
  for (const m of MS.L || []) {
    if (!m || m.ozel || m.to || typeof m.txt !== 'string' || !(S - m.t < 25 * 3600e3)) continue;
    for (const no in ISR_BILD) {
      const [simge, ad_] = BD_TUR[no],
        ll = m.txt.startsWith(simge + ' ' + ad_.toLocaleUpperCase('tr')) ? konumMesajLL(m.txt) : null;
      if (!ll) continue;
      // bağlantı gelince geç giden iletide bildirildiği saat geçerlidir
      const s = /gecikmeli iletildi/.test(m.txt) && /saat (\d\d)[.:](\d\d)/.exec(m.txt);
      let t = m.t;
      if (s) {
        t = new Date(m.t).setHours(+s[1], +s[2], 0, 0);
        if (t > m.t + 60000) t -= 864e5;
      }
      if (S - t < ISR_BILD[no][0] * 3600e3)
        L_.push({
          id: m.id,
          ll,
          t,
          no,
          kim: (/ – (.+?) · saat /.exec(m.txt) || [])[1] || adDuzelt((m.kim || {}).ad || ''),
          ben: msjBenim(m, kimBilgi().c)
        });
      break;
    }
  }
  L_.sort((a, b) => b.t - a.t);
  const B = L_.filter((x, i) => !L_.slice(0, i).some(y => y.no === x.no && hav(x.ll, y.ll) < 400)).slice(0, 40),
    imza = B.map(b => b.id).join();
  if (imza === ISR.bildImza) return;
  ISR.bildImza = imza;
  ISR.bild = B;
  isrGuzergah();
  isrCizSonra(0);
}

// ---- çizim ----
// İşaretin resmi; ad ve yaş yalnız yakından görünür (css/40)
function isrResim(tur, x) {
  if (tur === 'isik') return '<svg><use href="#t-isik"/></svg>';
  if (tur === 'radar') return '<b>' + (x.m || ik('radar-kamera')) + '</b>' + (x.m ? '<i>' + ik('radar-kamera') + '</i>' : '');
  if (tur === 'polis')
    return '<svg><use href="#t-' + (/jandarma/i.test(x.ad) ? 'jandarma' : 'polis') + '"/></svg><span>' + esc(yerAdKisa(x.ad)) + '</span>';
  const [, simge, ton] = ISR_BILD[x.no];
  return '<b class="' + ton + '">' + ik(simge) + '</b><span></span>';
}
// Dokununca açılan kart (470)
function isrDetay(tur, x) {
  if (tur === 'polis') return poiDetay({ ll: x.ll, tur: 'police', ad: x.ad });
  const b = tur === 'bild' && ISR_BILD[x.no];
  poiDetay({
    ll: x.ll,
    tur: 'yer',
    yalin: 1,
    ad: b ? b[3] : 'Radar',
    alt: b ? (x.kim ? x.kim + ' bildirdi · ' : '') + isrYas(x.t) : 'Sabit hız kamerası' + (x.m ? ' · sınır ' + x.m + ' km/sa' : '')
  });
}
/* Haritanın baktığı yerdeki işaretler: bildirilenler ve radarlar uzaktan da, karakollar ve ışıklar yaklaşınca; güzergahtakiler daha erken.
   Üst üste binen işaretlerden önemlisi kalır (ölçü harita kaydıkça değişmez). Değişmeyen işarete dokunulmaz */
function isrCiz() {
  const a = poiAlan();
  if (!a) return;
  ISR.t = Date.now();
  const { z, b } = a,
    [g, d, k, u] = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()],
    icinde = ll => ll[0] > g && ll[0] < k && ll[1] > d && ll[1] < u,
    gor = new Set(),
    Y = new Map(),
    zt = Math.round(z);
  const koy = (tur, x, aralik) => {
    if (!icinde(x.ll) || gor.size > 220) return;
    const p = map.project(x.ll, zt),
      hx = Math.floor(p.x / 32),
      hy = Math.floor(p.y / 32);
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const q of Y.get(hx + i + '_' + (hy + j)) || []) if (Math.hypot(q.x - p.x, q.y - p.y) < aralik) return;
    const kare = hx + '_' + hy;
    Y.set(kare, (Y.get(kare) || []).concat(p));
    const kk = tur + (x.id || x.ll.map(n => n.toFixed(5)));
    gor.add(kk);
    let m = ISR.m.get(kk);
    if (!m) {
      const dokun = tur !== 'isik';
      m = L.marker(x.ll, {
        icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="isr isr-' + tur + '">' + isrResim(tur, x) + '</div>' }),
        interactive: dokun,
        keyboard: false,
        zIndexOffset: { isik: 100, polis: 200, radar: 300, bild: 350 }[tur]
      });
      if (dokun) m.on('click', () => isrDetay(tur, x));
      ISR.m.set(kk, m);
      ISR.ly.addLayer(m);
    }
    if (tur === 'bild' && m.getElement()) yaz(m.getElement().querySelector('span'), isrYas(x.t, 1));
  };
  sinifYaz(map.getContainer(), 'isr-uzak', z < 11);
  sinifYaz(map.getContainer(), 'isr-yakin', z >= 14.5);
  ISR.bild.forEach(x => koy('bild', x, 30));
  if (ISR.v) {
    const uzak = z < 11 ? 16 : 26;
    if (z >= 7) ISR.radar.forEach(x => koy('radar', x, uzak));
    if (z >= 9) ISR.radarT.forEach(x => koy('radar', x, uzak));
    if (z >= 11.5) ISR.karT.forEach(x => koy('polis', x, 28));
    if (z >= 12) ISR.isik.forEach(x => koy('isik', x, 22));
    if (z >= 13.5)
      for (let n = Math.floor(g * 10); n <= Math.floor(k * 10); n++)
        for (let o = Math.floor(d * 10); o <= Math.floor(u * 10); o++) isrIsiklar(n + '_' + o).forEach(ll => koy('isik', { ll }, 22));
  }
  for (const [kk, m] of ISR.m)
    if (!gor.has(kk)) {
      ISR.ly.removeLayer(m);
      ISR.m.delete(kk);
    }
}
// Art arda istekleri birleştirir (araç giderken harita sürekli kayar)
function isrCizSonra(ms) {
  if (ISR.zt) return;
  ISR.zt = setTimeout(() => {
    ISR.zt = 0;
    isrCiz();
  }, ms);
}
map.on('zoomend moveend', () => isrCizSonra(NV.acik ? 1500 : 200));
setTimeout(isrYukle, 5000);
setInterval(() => {
  if (document.hidden || !ISR.bild.length) return;
  isrBildOku(); // süresi dolanlar kalkar, yaşlar yenilenir
  isrCiz();
}, 60000);

// ---- yaklaşırken uyarı ve paneldeki yol bilgisi ----
// Araç güzergahın yolunda mı (değilse güzergahtaki uzaklıklar yazılmaz)
const isrYolda = () => R.length > 1 && !offRoute && !CS.yanYol;
/* Aracın uz metre önündeki radar ve bildirilenler, yakından uzağa: [{tur, x, m: kalan yol}]. ll, sp: konum ve hız (m/sn); güzergahta giderken
   güzergah boyunca, başka yolda oturulan yolun önü boyunca, yol verisi yoksa gidiş yönünde aranır */
function isrOnde(ll, sp, uz) {
  const A = [],
    al = (tur, x, m) => m > 0 && m < uz && A.push({ tur, x, m }),
    sirala = () => A.sort((a, b) => a.m - b.m);
  if (watchId != null && isrYolda()) {
    ISR.radar.forEach(x => al('radar', x, x.d - prog));
    ISR.bild.forEach(x => x.d != null && al('bild', x, x.d - prog));
    return sirala();
  }
  const yn = YO.o && YO.o.yon != null ? YO.o.yon : YO.yon;
  if (yn == null || !(sp > 3)) return A;
  const da = uz / 111320,
    db = da / Math.cos((ll[0] * Math.PI) / 180);
  let on = null;
  const bak = (tur, x) => {
    if (Math.abs(x.ll[0] - ll[0]) > da || Math.abs(x.ll[1] - ll[1]) > db) return;
    const h = hav(ll, x.ll),
      f = Math.abs(aciFark(yn, aracYon(ll, x.ll)));
    if (h > uz || f > 75) return;
    if (YO.o) {
      on = on || yolOnu(YO.o, uz);
      const r = yolOnuBul(on, x.ll);
      if (r.off < 35) return tur !== 'radar' || isrBuYaka(x.ll, on.P[r.i], on.P[r.i + 1], r.off) ? al(tur, x, r.d) : 0;
      if (on.C[on.C.length - 1] > uz * 0.9) return; // önümüzdeki yol biliniyor, işaret onun üstünde değil
    }
    if (f < 30 && h * Math.sin((f * Math.PI) / 180) < 60) al(tur, x, h);
  };
  ISR.radarT.forEach(x => bak('radar', x));
  ISR.bild.forEach(x => bak('bild', x));
  return sirala();
}
/* Yaklaşılan radarı ve bildirileni bir kez söyler (aynı yer 20 dk içinde yeniden söylenmez). Her konumda çağrılır (390 onFix, 280 gpsFix);
   ses: intikali yürüten ya da konvoyda araç olan telefonda; yalnız haritaya bakan telefonda yazı çıkar */
function isrUyar(ll, sp, ses) {
  ISR.on = null;
  if ((!ISR.v && !ISR.bild.length) || yolMola()) return;
  isrGuzergah();
  const A = isrOnde(ll, sp, 2000),
    S = Date.now(),
    kk = x => x.id || x.ll.join(),
    yakin = Math.max(500, Math.min(1000, sp * 25)),
    // kendi bildirdiği yer, bildirdikten hemen sonra ona söylenmez
    o = A.find(({ x, m }) => m < yakin && S - Math.max(ISR.uyari.get(kk(x)) || 0, x.ben ? x.t : 0) > 20 * 60000);
  ISR.on = A[0] || null;
  const soz = y => 'Dikkat, ' + (y.tur === 'radar' ? 'radar ileride' + (y.x.m ? ', azami hız ' + y.x.m : '') : ISR_BILD[y.x.no][4]);
  if (ses && A[0] && ISR.soz !== soz(A[0])) sesHazirla((ISR.soz = soz(A[0]))).catch(() => {}); // zamanı gelince gecikmesin
  if (!o || !(sp > 3)) return;
  // yanındaki aynı tür işaretler (yolun iki yakasındaki radar) ayrıca söylenmez
  A.forEach(y => y.tur === o.tur && hav(y.x.ll, o.x.ll) < 300 && ISR.uyari.set(kk(y.x), S));
  const m = Math.max(10, Math.round(o.m / 10) * 10) + ' m ileride';
  if (o.tur === 'radar') {
    toast('Radar ' + m + (o.x.m ? ' · hız sınırı ' + o.x.m : ''));
  } else {
    toast(ISR_BILD[o.x.no][3] + ' ' + m + ' · ' + isrYas(o.x.t) + ' bildirildi');
  }
  titret([200, 100, 200]);
  if (ses) {
    soyle(soz(o));
    sesCal([[1200, 0, 0.2]], 0.12);
  }
}
// Paneldeki yol bilgisi: bildirilen, sıradaki radar, 5 km içindeki ışıklar ve güzergâh üstündeki ilk yakıt / mola / yemek / hastane (dokununca ayrıntı)
function yolBilgiYaz() {
  const el = $('yolBilgi');
  if (!el) return;
  isrGuzergah();
  const mesafe = m => (m < 1000 ? Math.max(0, Math.round(m / 10) * 10) + ' m' : ondalik(m / 1000, m < 9950 ? 1 : 0) + ' km');
  /* çip yazısı: dar sütuna sığmazsa "…" ile kısalır; gizli ön ek ekran okuyucuya neyin yazıldığını söyler */
  const yazi = (gizli, gorunen) =>
    '<span class="hrt-yazi">' + (gizli ? '<span class="gorunmez">' + gizli + '</span>' : '') + gorunen + '</span>';
  const cip = (simge, gizli, gorunen, ton) =>
    '<span class="cip' + (ton ? ' ' + ton : '') + '">' + ik(simge) + yazi(gizli, gorunen) + '</span>';
  const bCip = (b, m) => cip(ISR_BILD[b.no][1], '', ISR_BILD[b.no][3] + ' ' + mesafe(m), ISR_BILD[b.no][2]);
  let t = '',
    yakin = false;
  if (isrYolda()) {
    const b = ISR.bild.filter(x => x.d != null && x.d > prog).sort((x, y) => x.d - y.d)[0];
    if (b) t += bCip(b, b.d - prog);
    yakin = !!b && b.d - prog < 2000;
    if (ISR.v) {
      const r = ISR.radar.find(x => x.d > prog - 30),
        n = ISR.isik.filter(x => x.d > prog - 20 && x.d < prog + 5000).length;
      yakin = yakin || (!!r && r.d - prog < 2000);
      // olmayan yazılmaz ("radar yok", "ışık yok" kutuları boşuna yer tutuyordu: v256)
      if (r) t += cip('radar-kamera', 'Radar ', mesafe(r.d - prog) + (r.m ? ' · sınır ' + r.m : ''), r.d - prog < 1000 ? 'tehlike' : '');
      if (n) t += cip('trafik-isigi', 'Trafik ışığı: ', n + ' ışık (5 km)');
    }
    try {
      [
        [['fuel'], 'yakit', 'Yakıt'],
        [['services', 'rest_area'], 'kahve', 'Mola yeri'],
        [['restaurant', 'fast_food', 'food_court'], 'lokanta', 'Yemek'],
        [['hospital'], 'hastane', 'Hastane']
      ].forEach(([tr, simge, tur]) => {
        const p = poiSiradaki(tr);
        if (p)
          t +=
            '<button type="button" class="cip" data-poi="' +
            POI.L.indexOf(p) +
            '" aria-label="' +
            esc(tur + ': ' + (p.ad || '') + ' ' + mesafe(p.d - prog)) +
            '">' +
            ik(simge) +
            yazi('', mesafe(p.d - prog) + (p.ad ? ' · ' + esc(p.ad.slice(0, 40)) : '')) +
            '</button>';
      });
    } catch (_) {}
  } else if (ISR.on) {
    // güzergahın dışında: yalnız önümüzdeki yolda görülen
    const { tur, x, m } = ISR.on;
    yakin = true;
    t = tur === 'radar' ? cip('radar-kamera', 'Radar ', mesafe(m) + (x.m ? ' · sınır ' + x.m : ''), m < 1000 ? 'tehlike' : '') : bCip(x, m);
  }
  if (t) t = '<div class="cipler hrt-yol">' + t + '</div>';
  sinifYaz(el, 'radarli', yakin && watchId != null); // küçük panelde yalnız yaklaşan radar ve bildirilen görünür
  if (t !== el.dataset.h) {
    el.dataset.h = t;
    el.innerHTML = t;
  }
}
/* yol bilgisindeki yer çiplerine tek dinleyici (her çizimde yeniden bağlanmaz) */
$('yolBilgi').addEventListener('click', e => {
  const b = e.target.closest('[data-poi]');
  if (!b) return;
  const p = POI.L[+b.dataset.poi];
  if (p) poiDetay(p);
});
