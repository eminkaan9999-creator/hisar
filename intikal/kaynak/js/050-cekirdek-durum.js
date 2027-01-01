// ---- Durum ----
let PTS = [],
  yon = store.get('it_yon') || 'G',
  ROUTE = null,
  R = [],
  CUM = [],
  WPD = [],
  ORD = [];
let IT = [],
  SIL = [];
let prog = 0,
  gecilen = new Set(),
  EV = [],
  lastFix = null,
  lastFixT = null,
  watchId = null,
  follow = true,
  offRoute = false,
  speed = null,
  wake = null,
  actx = null;
const sk = () => 'it_s_' + yon;
// Nokta kodlarını düzeltir: ilk nokta YÇN, son nokta YBN, aradakiler YKN
function kodDuzelt(P) {
  if (!P || P.length < 3) return P;
  P[0][0] = 'YÇN';
  P[0][1] = 'YBN';
  P[P.length - 1][0] = 'YBN';
  P[P.length - 1][1] = 'YÇN';
  P.forEach((p, i) => {
    if (i > 0 && i < P.length - 1) {
      p[0] = String(p[0]).replace(/^Y(BN|ÇN)/, 'YKN');
      p[1] = String(p[1]).replace(/^Y(BN|ÇN)/, 'YKN');
    }
  });
  return P;
}
// Kurulumdaki hazır not maddelerini bu yönün başlangıç maddeleri yapar
function tohum() {
  const t = (CFG.i && CFG.i[yon]) || {};
  IT = (t.m || []).map((m, j) => ({ id: 't' + j, ts: m.ts, txt: m.txt }));
  SIL = (t.sil || []).slice();
}
// Okunamayan ilerleme kaydını silmeden yanına saklar ve bir kez bildirir (R2-34)
function kayitBozuk(k) {
  try {
    const ham = localStorage.getItem(k);
    if (ham != null) localStorage.setItem(k + '_bozuk', ham);
  } catch (_) {}
  if (!kayitBozuk.uy) {
    kayitBozuk.uy = 1;
    setTimeout(() => toast('İlerleme kaydı okunamadı; ilerleme sıfırdan başlatıldı.'), 1500);
  }
}
// Bu yönün ilerleme kaydını yükler; alanların türü denetlenir, bozuk kayıt sıfırdan başlatılır
function loadProg() {
  // açılışta: kayıtlar başka güzergahın ilerlemesiyse (araya güzergahı farklı yeni kurulum girdi) uygulanmaz (R2-07)
  if (RC.ilk === 1 && ['G', 'D'].some(y => !kayitRotasiUyar(store.get('it_s_' + y)))) rotaDegistiSifirla();
  let s = store.get(sk());
  if (!s) {
    const ham = (() => {
      try {
        return localStorage.getItem(sk());
      } catch (_) {
        return null;
      }
    })();
    if (ham != null && ham !== 'null') kayitBozuk(sk());
  } else if (typeof s !== 'object' || (s.g != null && !Array.isArray(s.g)) || (s.e != null && !Array.isArray(s.e))) {
    kayitBozuk(sk());
    s = null;
  }
  if (!s) {
    prog = 0;
    gecilen = new Set();
    EV = [];
    tohum();
    return;
  }
  prog = Number.isFinite(+s.p) ? +s.p : 0;
  gecilen = new Set((s.g || []).filter(k => Number.isInteger(k) && k >= 0));
  EV = (s.e || []).filter(e => e && typeof e === 'object' && Number.isInteger(e.k) && typeof e.t === 'string');
  if (Array.isArray(s.it)) {
    IT = s.it.filter(x => x && typeof x === 'object');
    SIL = Array.isArray(s.sil) ? s.sil : [];
  } else {
    tohum();
    EV.forEach(e => itEkle(e));
  }
  molaOnceSil(1); // önceki günden kalan, yola hiç çıkılmamış deneme (252)
}
/* store.set'in sonucunu bildiren eşi: dolu depoda önce önbellekler, sonra iz kaydı (it_iz_*) boşaltılır;
   ilerleme ve kurulum gibi kritik kayıtlar öncelikli yazılır. Yazılamazsa false döner (R2-19). */
function kayitYaz(k, v) {
  const t = JSON.stringify(v);
  kayitYaz.boy = t.length;
  try {
    localStorage.setItem(k, t);
    return true;
  } catch (_) {}
  try {
    store.onbellekBosalt(k);
    localStorage.setItem(k, t);
    return true;
  } catch (_) {}
  try {
    Object.keys(localStorage)
      .filter(x => x !== k && /^it_iz_/.test(x))
      .forEach(x => localStorage.removeItem(x));
    localStorage.setItem(k, t);
    return true;
  } catch (_) {}
  return false;
}
/* İlerleme kaydının hangi güzergaha ait olduğu (R2-07): kayda noktaların konumu (gz, ~10 m yuvarlanmış) yazılır. Güzergahı
   farklı yeni kurulum (Ayarlar'daki kurulum kodu, kurulum bağlantısı) uygulamayı yeniden açtırır; açılışta kayıt bugünkü
   güzergahla uyuşmuyorsa eski ilerleme yeni noktalara uygulanmaz. Uygulama içindeki güzergah değişikliği (düzenleme,
   noktayı yola taşıma, başka telefondan güncelleme) kayıtları kendi güzergahına taşır (rotaImzaTazele); onlar silinmez.
   gz'siz kayıt (v220'nin ya da eski sürümün yazdığı) denetlenmez. */
function rotaImza(P = PTS) {
  return P.map(p => [Math.round(+p[4] * 1e4) / 1e4, Math.round(+p[5] * 1e4) / 1e4]);
}
// Kayıt bugünkü güzergaha mı ait: nokta sayısı aynı ve her nokta 300 m içinde (küçük düzeltme ilerlemeyi korur); kayıt yoksa uyar
function kayitRotasiUyar(s) {
  const gz = s && typeof s === 'object' ? s.gz : null,
    P = rotaImza();
  if (!Array.isArray(gz) || P.length < 2) return true;
  return gz.length === P.length && gz.every((q, i) => Array.isArray(q) && hav([+q[0], +q[1]], P[i]) < 300);
}
// Güzergahı değişen kurulumda önceki intikalin kayıtları: ham hâli yanına saklanır (it_s_<yön>_onceki), sonra temizlenir
function rotaDegistiSifirla() {
  ['G', 'D'].forEach(y => {
    try {
      const ham = localStorage.getItem('it_s_' + y);
      if (ham != null && ham !== 'null') localStorage.setItem('it_s_' + y + '_onceki', ham);
    } catch (_) {}
  });
  // takip önceki intikalindi: sürüyorsa (kurulum uygulama içinden yüklendi) durur, yeni güzergahta kendiliğinden sürdürülmez
  if (watchId != null) startStop();
  intikalSifirla(['G', 'D']);
  store.set('it_takip', 0);
  store.del('it_basT');
  setTimeout(() => toast('Güzergah değişti: önceki intikalin ilerlemesi yeni güzergaha aktarılmadı'), 1500);
}
// Uygulama içinde güzergah değişince (setupYon) iki yönün kaydı da yeni güzergaha ait sayılır
function rotaImzaTazele() {
  ['G', 'D'].forEach(y => {
    const s = store.get('it_s_' + y);
    if (s && typeof s === 'object' && Array.isArray(s.gz) && !kayitRotasiUyar(s)) {
      s.gz = rotaImza();
      kayitYaz('it_s_' + y, s);
    }
  });
}
// Bu yönün ilerlemesini kaydeder (biçim: {p,g,e,it,sil,kk,va}; v220 ile ortak; ek gz alanını v220 yok sayar)
function saveProg() {
  const ok = kayitYaz(sk(), {
    p: prog,
    g: [...gecilen],
    e: EV,
    it: IT,
    sil: SIL,
    gz: rotaImza(),
    kk: (() => {
      try {
        return Math.round(kalanYol(CUM[CUM.length - 1]));
      } catch (_) {
        return null;
      }
    })(),
    va: (() => {
      try {
        return Math.round(eta(last()));
      } catch (_) {
        return null;
      }
    })()
  });
  /* dolu depo bir kez, sonra en çok yarım saatte bir bildirilir (v264: depo bir boşalıp bir dolunca uyarı yineleniyordu). Aynı ya da
     daha kısa kayıt dolu depoya da yazılabildiği için (eskisinin yerine geçer) uyarı ancak yazılamayan boyda bir kayıt yazılabilince
     (yer açıldı) yeniden kurulur; yoksa her büyüyen kayıtta yinelenirdi */
  const boy = kayitYaz.boy;
  if (ok) {
    if (saveProg.dolu && boy >= saveProg.dolu) saveProg.dolu = 0;
  } else if (saveProg.dolu) saveProg.dolu = Math.min(saveProg.dolu, boy);
  else {
    saveProg.dolu = boy;
    // yol ve iz önbellekleri kayitYaz'da zaten boşaltıldı; indirilmiş haritalar bu depoda değil (yer açmaz)
    if (Date.now() - saveProg.doluT < 30 * 60000) return;
    saveProg.doluT = Date.now();
    toast('Telefon depolaması dolu: ilerleme bu telefona kaydedilemiyor. Uygulamayı kapatmayın; yer açılınca kendiliğinden kaydedilir.');
  }
}
const last = () => WPD.length - 1;
const kod = k => (yon === 'G' ? PTS[ORD[k]][0] : PTS[ORD[k]][1]);
/* Noktanın okunur adı (v246). Kullanıcının yazdığı ya da aradığı ad aynen kalır; yer adı bulunamayınca telefonun koyduğu genel ad
   ("Konum 39.65000, 34.30000", "Seçilen nokta", "Nokta 3", boş) yerine en yakın ilçe (484) yazılır: haritada, listelerde ve bilgi
   notunun başlığında koordinat görünmesin. Kayıttaki ad değişmez. */
const NOKTA_GENEL = /^(konum\s+-?\d.*|seçilen nokta|yeni nokta|nokta(\s+\d+)?|bulunduğum yer|-?\d+([.,]\d+)?\s*[,;]\s*-?\d+([.,]\d+)?)$/i;
function noktaAdi(p) {
  const a = String((p && p[2]) || '').trim();
  if (!p || (a && !NOKTA_GENEL.test(a))) return a;
  return ilceAdi([+p[4], +p[5]]) || a;
}
const ad = k => noktaAdi(PTS[ORD[k]]);
const bir = k => PTS[ORD[k]][3] || '';
// Molalı durak (6. öğe: 1 mola, 2 konaklama). Güzergahın ucuna sürüklenen ya da biten öbür yönden kalan gece (252) artık durak değildir
const mola = k => {
  const m = +(PTS[ORD[k]] || [])[6];
  return m === 2 ? konakNoktasi(k) : !!m;
};
/* Noktanın haritadaki yeri: kullanıcının seçtiği yerin kendisi (v247; önceden güzergah çizgisine oturtulmuş yeri: kışla içindeki
   YÇN yolun üstünde görünüyordu). "Geçildi" denince öğrenilen yer (CFG.po, 380) varsa çizgideki o yer. */
function noktaYeri(k) {
  const pi = ORD[k],
    p = PTS[pi],
    ll = [+p[4], +p[5]];
  return (CFG.po && CFG.po[pi]) || !isFinite(ll[0]) || !isFinite(ll[1]) ? pointAt(WPD[k]) : ll;
}
const nm = k => kod(k) + ' ' + ad(k) + (bir(k) ? ' (' + bir(k) + ')' : '');
/* Noktaya "varıldı / burada" denecek uzaklık: çok kısa güzergahta 1,5 km bütün güzergahı kaplamasın diye
   güzergahın dörtte biriyle sınırlanır (en az 150 m) (R2-27) */
function yakinM() {
  return Math.min(YAKIN, Math.max(150, (CUM[CUM.length - 1] || 0) / 4));
}

// İki nokta arasında düz çizgi bacak (yol verisi alınamayınca)
function duzBacak(a, b) {
  const o = [],
    n = Math.max(2, Math.round(hav(a, b) / 2000));
  for (let k = 0; k < n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  return o;
}
// Güzergah geometrisi: her bacak ayrı önbellekte; ağ yavaşsa açılış beklemez (düz çizgiyle açılır, yol arka planda gelir)
function rotaNoktalari() {
  return PTS.map(p => [+p[4], +p[5]]);
}
// Bir bacağın yol önbelleği anahtarı
function bacakAnah(a, b) {
  return 'it_rb_' + a[0].toFixed(4) + ',' + a[1].toFixed(4) + ';' + b[0].toFixed(4) + ',' + b[1].toFixed(4);
}
/* Aracın gittiği yola göre ara yerlerden geçen bacağın (393 syAra) önbelleği ayrıdır. Dönüşün yolu da ('<', v261): bölünmüş yolun öbür
   yakası, tek yönlü sokaklar, kavşağın öbür kolu; önceden dönüşte gidişin çizgisi tersten okunuyordu */
const bacakYolAnah = (a, b) =>
  bacakAnah(a, b) +
  syAra(a, b)
    .map(v => '~' + syNo(v))
    .join('') +
  (yon === 'D' ? '<' : '');
// ---- Yolun kendi hızı (v260): varış tahmini bundan çıkar (100 yolSuresi) ----
/* Yol tarifinin hızları (m/sn): 10 km'lik parçaların ortalaması, baştan sona; adım süresi yoksa bütün yol tek parçadır. Süre yoksa null */
function yolHizlari(rt) {
  let A = ((rt && rt.legs) || []).flatMap(l => l.steps || []).filter(s => s.distance > 0 && s.duration > 0);
  if (!A.length && rt && rt.distance > 0 && rt.duration > 0) A = [rt];
  const top = A.reduce((t, s) => t + s.distance, 0);
  if (!top) return null;
  const n = Math.max(1, Math.min(60, Math.round(top / 10000))),
    V = [];
  // x metrede geçen süre (sn)
  const sure = x => {
    let t = 0;
    for (const s of A) {
      if (x <= s.distance) return t + (s.duration * x) / s.distance;
      x -= s.distance;
      t += s.duration;
    }
    return t;
  };
  for (let i = 0; i < n; i++) V.push(+(top / n / (sure((top * (i + 1)) / n) - sure((top * i) / n))).toFixed(1));
  return V;
}
/* Eşit parçalı V hızlarıyla gidilen top metrelik yolun a–b arasının hızları. once: bacağın a'dan önceki, gidilmiş yolu (m): hızı kalanın
   ortalamasıdır; yazılmazsa önümüzdeki hızlar bütün bacağa yayılıyor, varış onlarca dakika şaşıyordu (100 yolSuresi) */
function hizDilim(V, top, a, b, once = 0) {
  const u = top / V.length,
    uz = i => Math.min(b, u * (i + 1)) - Math.max(a, u * i),
    A = V.map((h, i) => ({ distance: uz(i), duration: uz(i) / h })).filter(s => s.distance > 0);
  if (once > 0)
    A.unshift({ distance: once, duration: (once * A.reduce((t, s) => t + s.duration, 0)) / A.reduce((t, s) => t + s.distance, 0) });
  return yolHizlari({ legs: [{ steps: A }] });
}
/* Bacakların hızları (it_rbV: { "<bacakYolAnah>": [m/sn, …] }) ve dönüşleri (it_rbM: gidiş sırasıyla, 512 ygOku) önbellekteki yolların yanında
   durur; yolu silinen bacağınki de silinir */
function bacakEkYaz(k, V, M) {
  const L_ = new Set(store.get('it_rbListe') || []);
  [
    ['it_rbV', V],
    ['it_rbM', M]
  ].forEach(([anah, x]) => {
    const H = store.get(anah) || {};
    if (x) H[k] = x;
    Object.keys(H).forEach(a => L_.has(a) || delete H[a]);
    store.set(anah, H);
  });
  RY.M = null;
}
// Bacakların dönüşleri; kaydı olmayan bacağınki bilinmez ([]: dönüş yok)
const bacakDonusler = () => (RY.M = RY.M || store.get('it_rbM') || {});
/* Bacağın eldeki yolu { g, ok, eks }; yoksa null. eks: bir yanı eksik (dönüşleri bilinmiyor ya da dönüş yönünde gidişin çizgisi duruyor):
   tamı gelene dek bu kullanılır */
function bacakEldeki(a, b, i) {
  const s = syBacak(a, b, i), // süren intikalde gidilen yol (393)
    k = bacakYolAnah(a, b),
    var_ = g => Array.isArray(g) && g.length > 1;
  if (s) return { g: s, ok: 1, eks: 0 };
  let g = store.get(k);
  if (var_(g)) return { g, ok: 1, eks: bacakDonusler()[k] ? 0 : 1 };
  if (yon !== 'D') return null;
  g = store.get(k.slice(0, -1));
  if (!var_(g) && k.includes('~')) {
    // seçilen yolda dönüşün yerleri gidişinkinden ayrı olabilir (394)
    const kok = bacakAnah(a, b) + '~',
      x = (store.get('it_rbListe') || []).find(x => x.startsWith(kok) && !x.endsWith('<'));
    g = x && store.get(x);
  }
  return var_(g) ? { g, ok: 1, eks: 1 } : null;
}
/* Yolu tam olan güzergahta eksik kalanlar (v261'den önce saklanan bacağın hızı ve dönüşleri, dönüş yönünün kendi yolu) arka planda tamamlanır.
   Güvenli modda yol ağı daha inmediyse yalnız yola çıkılınca indirilir. Alınamayan bacak 5 dakika sonra yeniden denenir */
async function bacakTamamla() {
  const r = ROUTE,
    y0 = yon,
    P = rotaNoktalari(),
    gecerli = () => ROUTE === r && yon === y0;
  if (RY.yuk || !r || !r.eks) return;
  RY.yuk = 1;
  let n = 0,
    degisti = false; // beklerken güzergah ya da yön değişti
  try {
    if (GUV && watchId == null && !(await syAgVar())) return;
    for (let i = 0; i < P.length - 1 && gecerli(); i++) {
      const k = bacakYolAnah(P[i], P[i + 1]),
        e = bacakEldeki(P[i], P[i + 1], i);
      if (!e || !e.eks || Date.now() - (RY.den.get(k) || 0) < 290000) continue;
      RY.den.set(k, Date.now());
      if (!(await bacakGetir(P[i], P[i + 1], i)).eks) n++;
    }
    if (n) await yakaDuzelt(P, gecerli);
    degisti = !gecerli();
    if (n && !degisti) rotaDegis(rotaHizli());
  } catch (_) {
  } finally {
    RY.yuk = 0;
    if (degisti) rotaArkadaTamamla();
    else rotaYenidenKur();
  }
}
/* Q yerlerinden (gidiş sırasıyla [enlem, boylam, gidiş yönü | null]) geçen karayolu (OSRM'nin yol nesnesi); alınamazsa hata. Güvenli modda (001,
   window.GUV) yol servisine istek gitmez: yol telefonda, kendi yol ağımızdan hesaplanır (515, v248). Normal modda servis yanıt vermeyince de
   öyle (v262): düz çizgi kalıyor, tarif de çıkmıyordu */
async function bacakIste(Q) {
  const servis = await yolServisVar(),
    ac = new AbortController(),
    to = setTimeout(() => ac.abort(), yolAgiIndi() ? 8000 : 12000);
  try {
    const u =
      disAdres('yol') + 'route/v1/driving/' + Q.map(p => p[1] + ',' + p[0]).join(';') + '?overview=full&geometries=polyline&steps=true';
    let j = null;
    if (servis)
      try {
        let r = null;
        if (Q.some(p => p[2] != null))
          r = await fetch(u + '&bearings=' + Q.map(p => (p[2] == null ? '' : p[2] + ',45')).join(';'), { signal: ac.signal });
        if (!r || r.status === 400) r = await fetch(u, { signal: ac.signal });
        if (!r.ok && r.status !== 400) throw 0;
        j = await r.json();
      } catch (_) {
        RY.sus = Date.now();
      }
    if (yaGerek(j) && (!servis || (await syAgVar())))
      j = await yaYol(Q, { ham: 1, yon: Q.map((p, x) => (x && x < Q.length - 1 ? p[2] : null)) });
    return j.routes[0];
  } finally {
    clearTimeout(to);
  }
}
// Bacağın yolunu (g: güzergahın nokta sırasıyla), hızlarını ve dönüşlerini saklar. k: bacakYolAnah
function bacakSakla(k, g, H, M) {
  try {
    store.set(k, g);
    // önbellek sınırı: etkin güzergahın bacakları hiç silinmez (31+ bacaklı güzergah da tam önbelleğe alınır)
    const P = rotaNoktalari(),
      aktif = new Set(P.slice(0, -1).flatMap((x, i) => [bacakAnah(x, P[i + 1]), bacakYolAnah(x, P[i + 1])])),
      // aynı bacağın, aynı yönün önceki biçimleri (ara yerleri değişen yol) tutulmaz
      donus = x => x.endsWith('<'),
      eski = k.includes('~') ? k.slice(0, k.indexOf('~') + 1) : null,
      Ls = (store.get('it_rbListe') || []).filter(
        x => x !== k && !(eski && x.startsWith(eski) && donus(x) === donus(k) && (store.del(x), true))
      );
    Ls.push(k);
    const sinir = Math.max(30, aktif.size + 10);
    for (let i = 0; Ls.length > sinir && i < Ls.length;)
      if (aktif.has(Ls[i])) i++;
      else store.del(Ls.splice(i, 1)[0]);
    store.set('it_rbListe', Ls);
    bacakEkYaz(k, H, M);
  } catch (_) {}
}
// Bacağın karayolu geometrisini önbellekten ya da bacakIste'den alır; alınamazsa eldeki, o da yoksa düz çizgi döner. Yol gidiş sırasıyla
// istenir, güzergahın nokta sırasıyla saklanır; dönüşleri aynı yanıttan gelir (512)
async function bacakGetir(a, b, i, yeniden) {
  const e0 = bacakEldeki(a, b, i);
  if (e0 && !e0.eks && !yeniden) return e0;
  const k = bacakYolAnah(a, b),
    ters = yon === 'D',
    V = syAra(a, b), // seçilen ya da gidilen yolun ara yerleri (393, 394): başka telefondaki çizgi de o yoldan geçer
    // bölünmüş yolda öbür yakaya oturan noktaya bacak ilk kavşaktan dönüp gelir: bilinen gidiş yönü de verilir
    S = [[a[0], a[1], noktaYonu(a, i)], ...V, [b[0], b[1], noktaYonu(b, i + 1)]],
    Q = (ters ? S.reverse() : S).map(p => [p[0], p[1], p[2] == null ? null : (p[2] + (ters ? 180 : 0)) % 360]);
  try {
    const y = await bacakIste(Q),
      g = ygCizgi(y),
      kus = Q.slice(1).reduce((o, p) => [o[0] + hav(o[1], p), p], [0, Q[0]])[0],
      H = yolHizlari(y);
    if (g.length < 2 || hav(g[0], Q[0]) > 5000 || hav(g[g.length - 1], Q[Q.length - 1]) > 5000 || y.distance > kus * 2.2 + 20000) throw 0;
    if (ters) {
      g.reverse();
      if (H) H.reverse();
    }
    bacakSakla(k, g, H, ygOku(y));
    return { g, ok: 1, eks: 0, yeni: 1 };
  } catch (e) {
    return e0 || bacakYedek(a, b);
  }
}
/* ---- Karşı yakaya düşen kontrol noktası (v261) ----
   Bölünmüş yolda haritadan seçilen nokta çoğu zaman karşı yakaya yakındır. Yol servisi oraya ilerideki kavşaktan dönüp gelir, sonraki bacakta
   geriye gidip yeniden döner: güzergah kilometrelerce uzuyor, tarif olmayan U dönüşlerini söylüyordu. Böyle bacak noktanın yanından iki kez
   geçer; geçtiği yön it_yaka'ya yazılır (yakaAnah: 1–360) ve iki bacak o yönle yeniden istenir. Yol kısalmazsa eskisi kalır (0: bir daha
   denenmez). Telefondaki yol ağı (515) iki yakaya da bakar: güvenli modda gerekmez. Durulacak nokta olduğu yakada kalır */
// Yön, noktaya hangi noktadan gelinip hangisine gidildiğine bağlıdır: ters kurulan yeni güzergahta aynı noktanın öbür yakası doğrudur
const yakaAnah = i =>
  rotaNoktalari()
    .slice(i - 1, i + 2)
    .map(p => p[0].toFixed(4) + ',' + p[1].toFixed(4))
    .join(';');
// i. noktanın gidiş yönü (derece, plan yönünde): gidilen yola alındıysa (393) ya da karşı yakaya düştüyse bilinir; değilse null
function noktaYonu(ll, i) {
  const s = syYonu(ll);
  return s != null || !(i > 0 && i < PTS.length - 1) ? s : (store.get('it_yaka') || {})[yakaAnah(i)] || null;
}
// Çizgi, ucunun (son: sonunun, değilse başının) yanından bir kez daha geçiyorsa oradaki yönü (1–360), geçmiyorsa 0
function yakaGecis(g, son) {
  const n = g.length - 1,
    k = son ? g[n] : g[0],
    kx = 111320 * Math.cos((k[0] * Math.PI) / 180);
  let uz = 0; // uçtan en çok ne kadar uzaklaşıldı
  for (let j = 0; j < n; j++) {
    const i = son ? n - 1 - j : j,
      ax = (g[i][1] - k[1]) * kx,
      ay = (g[i][0] - k[0]) * 111320,
      dx = (g[i + 1][1] - k[1]) * kx - ax,
      dy = (g[i + 1][0] - k[0]) * 111320 - ay,
      t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    if (uz > 60 && Math.hypot(ax + t * dx, ay + t * dy) < 45) return Math.round(rotaAcisi(g[i], g[i + 1])) || 360;
    uz = Math.max(uz, son ? Math.hypot(ax, ay) : Math.hypot(ax + dx, ay + dy));
  }
  return 0;
}
// Karşı yakaya düşen noktaların bacaklarını kendi yakasından yeniden ister; düzelen nokta sayısı döner
async function yakaDuzelt(P, gecerli) {
  if (window.GUV) return 0;
  const boy = E => E.reduce((t, e) => t + e.g.reduce((s, p, i) => (i ? s + hav(e.g[i - 1], p) : 0), 0), 0),
    yaz_ = (k, v) => {
      const Y = store.get('it_yaka') || {};
      delete Y[k];
      if (v != null) Y[k] = v;
      Object.keys(Y)
        .slice(0, -60)
        .forEach(x => delete Y[x]);
      store.set('it_yaka', Y);
    };
  let n = 0;
  for (let i = 1; i < P.length - 1 && gecerli(); i++) {
    const U = [
        [P[i - 1], P[i], i - 1],
        [P[i], P[i + 1], i]
      ],
      k = yakaAnah(i);
    if ((store.get('it_yaka') || {})[k] != null || +PTS[i][6] || syYonu(P[i]) != null || U.some(u => syBacak(...u))) continue;
    const E = U.map(u => bacakEldeki(...u)),
      y = E.every(e => e && !e.eks) && (yakaGecis(E[0].g, 1) || yakaGecis(E[1].g));
    if (!y) continue;
    const V = store.get('it_rbV') || {},
      M = bacakDonusler(),
      eski = U.map((u, x) => {
        const a = bacakYolAnah(u[0], u[1]);
        return [a, E[x].g, V[a], M[a]];
      });
    yaz_(k, y);
    const S = [await bacakGetir(...U[0], 1), await bacakGetir(...U[1], 1)],
      alindi = S.every(s => s.yeni);
    if (alindi && boy(S) < boy(E) - 150) {
      n++;
      continue;
    }
    eski.forEach(([a, g, v, m]) => {
      store.set(a, g);
      bacakEkYaz(a, v, m);
    });
    yaz_(k, alindi ? 0 : null);
  }
  return n;
}
// Yolu alınamayan bacak: ara yerleri varsa eldeki olağan yolu, yoksa düz çizgi; yeniden istenir
function bacakYedek(a, b) {
  const c = syAra(a, b).length && store.get(bacakAnah(a, b));
  return { g: c && c.length > 1 ? c : duzBacak(a, b).concat([b]), ok: 0 };
}
/* Bacakları tek geometride birleştirir. J[i]: i. noktanın geometrideki indeksi (nokta yerleri buradan okunur;
   aynı yolu iki kez kullanan güzergahta nokta yanlış bacağa yapışmaz: R2-25). V[i]: bacağın yol hızları (bilinmiyorsa null). Yol servisi uçları en yakın yola oturtur (yolu
   haritada olmayan kışlada yüzlerce metre): çizgi yine çıkış noktasının kendisinden başlar, varış noktasında biter (v247). */
function rotaBirlestir(P, S) {
  const G = [],
    J = [0];
  let duz = 0;
  S.forEach((s, i) => {
    if (!s.ok) duz++;
    G.push(...(i ? s.g.slice(1) : s.g));
    J.push(G.length - 1);
  });
  const n = P.length - 1;
  if (n > 0 && G.length) {
    if (hav(G[0], P[0]) > 15) {
      G.unshift(P[0].slice());
      for (let i = 1; i <= n; i++) J[i]++;
    }
    if (hav(G[G.length - 1], P[n]) > 15) {
      G.push(P[n].slice());
      J[n] = G.length - 1;
    }
  }
  const H = store.get('it_rbV') || {},
    V = S.map((s, i) => (s.ok && (syBacakHizi(P[i], P[i + 1], i) || H[bacakYolAnah(P[i], P[i + 1])])) || null);
  return { G, J, V, src: duz ? (duz === S.length ? 'düz' : 'kısmi') : 'yol', Y: syBicim(), eks: S.filter(s => s.eks).length };
}
// Yol verisinin yeniden denenmesi: 1 dakikadan başlayıp 10 dakikaya uzayan aralıkla, yalnız sayfa görünürken (R2-23). den: eksiği
// tamamlanmak istenen bacak → deneme anı, M: bacakların dönüşleri (it_rbM)
const RY = { t: 0, ara: 60000, yuk: 0, den: new Map(), M: null, sus: 0 };
/* Yol dış servise sorulur mu: güvenli modda hayır. Normal modda bir kez yanıt vermediyse (RY.sus) ve yol telefonda da hesaplanabiliyorsa (yol ağı
   inmiş) 5 dakika sorulmaz: yoksa her bacakta, her yeni hesapta baştan bekleniyor */
async function yolServisVar() {
  return !GUV && !(Date.now() - RY.sus < 300000 && (await syAgVar()));
}
// İstek hatası (140 gzrGetir) servisin sustuğunu mu gösterir; 400 "o yönde yol yok" yanıtıdır
function yolServisSustu(e) {
  if (/yanıt 400/.test(String(e))) return false;
  RY.sus = Date.now();
  return true;
}
/* Güzergahın yolu daha hesaplanıyor: noktalar düz çizgiyle bağlı, uzunluğu ve süresi yazılmaz (v267: ekranda önce 117 km yazıyor, birkaç saniye
   sonra 150 km oluyordu). Hesap bitti ama yol alınamadıysa ya da 12 saniyedir gelmediyse (ROUTE.dene) eldeki yazılır */
const rotaBekler = () => !!ROUTE && PTS.length > 1 && ROUTE.src !== 'yol' && !ROUTE.dene;
function rotaDenendi(r) {
  if (ROUTE !== r || !rotaBekler()) return;
  r.dene = 1;
  render(false);
  anaYolYaz();
}
// Güzergahın yolu tam mı: bütün bacaklar yoldan geliyor ve aracın gittiği yolun son biçimine göre (393)
const rotaTam = () => ROUTE.src === 'yol' && ROUTE.Y === syBicim();
/* Güzergahın yeni hesaplanan yolu (r) eldekinin yerine konur, ilerleme yeni çizgiye taşınır (R2-23). Çizgi aynıysa yalnız hızları ve dönüşleri
   yenilenir */
function rotaDegis(r) {
  const G = ROUTE.G;
  if (r.src === ROUTE.src && r.G.length === G.length && r.G.every((p, i) => p[0] === G[i][0] && p[1] === G[i][1])) {
    Object.assign(ROUTE, { V: r.V, Y: r.Y, eks: r.eks });
    YH.W = null;
    YG.R = null;
    return render(false);
  }
  const eskiLL = R.length ? pointAt(prog) : null,
    eskiTop = CUM[CUM.length - 1] || 0,
    tutarli = prog >= gecilenAlt() - 1;
  // güzergahın bütünü görünüyorsa yeni çizgiyle yine bütünü sığdırılır; değilse harita bakılan yerde kalır
  let butun = false;
  try {
    const b = L.latLngBounds(R);
    butun = !NV.acik && map.getBounds().contains(b) && map.getBoundsZoom(b) - map.getZoom() < 1.6;
  } catch (_) {}
  ROUTE = r;
  RC.hat = '';
  RC.ikon = [];
  RC.cizgi = '';
  setupYon(true);
  if (eskiLL) progTasi(eskiLL, eskiTop ? CUM[CUM.length - 1] / eskiTop : 1, tutarli);
  try {
    render(butun ? 'hepsi' : false);
  } catch (_) {}
  if (pencereAcikMi('ovNot')) {
    notYaz(); // açık bilgi notunun yolu ve görseli de yenilensin
    gorselHazirla();
  }
  hzcGetir(false); // aradaki yolun havası (790)
}
// Eksik yol verisini arka planda tamamlar
function rotaArkadaTamamla() {
  if (!ROUTE || RY.yuk) return;
  if (rotaTam()) return void bacakTamamla();
  const imzaAl = () => JSON.stringify(rotaNoktalari()) + syBicim() + yon,
    imza = imzaAl();
  RY.yuk = 1;
  getRoute()
    .then(r => {
      // yol verisi geldiyse geometri aynı nokta sayısında olsa da (kısa düz yol) kaynak 'yol' olur: varış ve rota dışı koşulları
      // yol verisine göre çalışsın (yalnız uzunluğa bakılınca düz yolda kaynak hep 'düz' kalıyordu)
      if (
        r.src !== 'düz' &&
        imzaAl() === imza &&
        (ROUTE.src === 'yol' ? r.src === 'yol' : r.src !== ROUTE.src || r.G.length !== ROUTE.G.length)
      )
        rotaDegis(r);
      RY.ara = r.src === 'yol' ? 60000 : Math.min(600000, RY.ara * 2);
    })
    .catch(() => {})
    .finally(() => {
      RY.yuk = 0;
      // hesap sürerken güzergah değiştiyse (YÇN bulunulan yere taşındı) yenisi beklemeden hesaplanır
      if (imzaAl() !== imza) return void setTimeout(rotaArkadaTamamla, 200);
      rotaDenendi(ROUTE);
      rotaYenidenKur();
    });
}
// Yol verisi eksikse bir sonraki denemeyi kurar (tek zamanlayıcı); yolda bacakların dönüşleri de eksik kalmasın
function rotaYenidenKur() {
  clearTimeout(RY.t);
  if (!ROUTE || (rotaTam() && !(ROUTE.eks && watchId != null))) return;
  RY.t = setTimeout(() => (document.hidden ? rotaYenidenKur() : rotaArkadaTamamla()), rotaTam() ? 300000 : RY.ara);
}
addEventListener('online', () => {
  RY.ara = 60000;
  RY.sus = 0;
  setTimeout(rotaArkadaTamamla, 3000);
});
// hızlı: önbellekte olan bacaklar yol, olmayanlar düz – ağ beklenmez
function rotaHizli() {
  const P = rotaNoktalari(),
    r = rotaBirlestir(
      P,
      P.slice(0, -1).map((a, i) => bacakEldeki(a, P[i + 1], i) || bacakYedek(a, P[i + 1]))
    );
  if (r.src !== 'yol') setTimeout(rotaDenendi, 12000, r);
  return r;
}
// Bütün bacakları (önbellek ya da OSRM) sırayla alıp güzergahı kurar
async function getRoute() {
  const P = rotaNoktalari(),
    imza = JSON.stringify(P) + yon,
    S = [];
  for (let i = 0; i < P.length - 1; i++) S.push(await bacakGetir(P[i], P[i + 1], i));
  const n = await yakaDuzelt(P, () => JSON.stringify(rotaNoktalari()) + yon === imza);
  return rotaBirlestir(P, n ? S.map((s, i) => bacakEldeki(P[i], P[i + 1], i) || s) : S);
}
// Konumu güzergahın [from, to) parçasına izdüşürür: en yakın parça ({off: sapma m, d: güzergah metresi})
function project(ll, from, to) {
  const cos = Math.cos((ll[0] * Math.PI) / 180),
    K = 111320;
  let best = { off: 1e12, d: 0 };
  const i0 = Math.max(0, from | 0),
    i1 = Math.min(R.length - 1, to == null ? R.length - 1 : to);
  for (let i = i0; i < i1; i++) {
    const a = R[i],
      b = R[i + 1];
    const ax = a[1] * cos * K,
      ay = a[0] * K,
      bx = b[1] * cos * K,
      by = b[0] * K,
      px = ll[1] * cos * K,
      py = ll[0] * K;
    const dx = bx - ax,
      dy = by - ay,
      L2 = dx * dx + dy * dy;
    let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const off = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    if (off < best.off) best = { off, d: CUM[i] + t * (CUM[i + 1] - CUM[i]) };
  }
  return best;
}
/* Süreklilikli izdüşüm (R2-01): güzergah kendine yaklaşıyorsa (kapalı ya da aynı yoldan dönen güzergah) en yakın
   uzaklığın 50 m içindeki kollardan ref'e (mevcut ilerleme) en yakın kol seçilir; o koldaki en yakın nokta döner.
   Böylece çıkışta duran araç bitiş parçasına, gidişteki araç dönüş bacağına oturmaz. */
function projeSurekli(ll, ref, from, to, geri = 2000) {
  const cos = Math.cos((ll[0] * Math.PI) / 180),
    K = 111320,
    px = ll[1] * cos * K,
    py = ll[0] * K;
  const i0 = Math.max(0, from | 0),
    i1 = Math.min(R.length - 1, to == null ? R.length - 1 : to);
  let best = { off: 1e12, d: 0 };
  const A = [];
  for (let i = i0; i < i1; i++) {
    const a = R[i],
      b = R[i + 1],
      ax = a[1] * cos * K,
      ay = a[0] * K,
      dx = b[1] * cos * K - ax,
      dy = b[0] * K - ay,
      L2 = dx * dx + dy * dy;
    let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const off = Math.hypot(px - (ax + t * dx), py - (ay + t * dy)),
      d = CUM[i] + t * (CUM[i + 1] - CUM[i]);
    if (off < 5000) A.push(off, d);
    if (off < best.off) best = { off, d };
  }
  if (best.off > 4950) return best;
  let sec = null;
  for (let j = 0; j < A.length; j += 2)
    if (A[j] <= best.off + 50 && A[j + 1] >= ref - geri && (!sec || Math.abs(A[j + 1] - ref) < Math.abs(sec.d - ref)))
      sec = { off: A[j], d: A[j + 1] };
  if (!sec) return best;
  // seçilen kolda (±1 km) en küçük sapmalı nokta: parça uçlarına kırpılan adaylar ilerlemeyi geride bırakmasın
  for (let j = 0; j < A.length; j += 2) if (Math.abs(A[j + 1] - sec.d) < 1000 && A[j] < sec.off) sec = { off: A[j], d: A[j + 1] };
  return sec;
}
/* Aracın, ilerlemesine (p) göre yeri. Yan yoldaki noktaya girip aynı yoldan dönen güzergahta iki kol üst üstedir; projeSurekli p'ye yakın olanı,
   dönüşün başında da gidiş kolunu seçer: konumu seyrek gelen araç komutanın ekranında kavşağa dek yerinde sayıyordu (v260). Dönülecek yere
   (yakinM kadar) varılmış ve 150 m'den çok geri gelinmişse araç dönüş kolundadır */
function projeArac(ll, p) {
  const r = projeSurekli(ll, p);
  if (r.d > p - 150) return r;
  const x = projeSurekli(ll, 2 * p - r.d, 0, null, p - r.d);
  return x.d > p && x.off < r.off + 60 && (x.d + r.d) / 2 < p + yakinM() ? x : r;
}
// Konvoydaki bir aracın güzergahtaki yeri: aynı yoldan dönen güzergahta iki yer de yakındır, konvoyun ilerlemesine (prog) yakın olan
// seçilir (v248; önceden dönüşte hemen arkadaki araç "17,8 km geride" görünüyordu)
const projeKonvoy = ll => projeSurekli(ll, prog, 0, null, Infinity);
// Aracın haritadaki yeri: bildirdiği konum; yoksa (izlerken iki yayın arası) güzergahtaki ilerlemesi. Rota dışındaki araç da gerçek
// yerinde görünür (v248; önceden son bilinen güzergah noktasında bekletiliyordu)
const aracYeri = () => lastFix || pointAt(prog);
// Güzergah metresinden geometri indeksini bulur (ikili arama)
function idxAt(d) {
  let lo = 0,
    hi = CUM.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (CUM[m] <= d) lo = m;
    else hi = m - 1;
  }
  return lo;
}
// Güzergah metresindeki noktayı döndürür
function pointAt(d) {
  const i = idxAt(d);
  if (i >= R.length - 1) return R[R.length - 1];
  const t = (d - CUM[i]) / (CUM[i + 1] - CUM[i] || 1);
  return [R[i][0] + (R[i + 1][0] - R[i][0]) * t, R[i][1] + (R[i + 1][1] - R[i][1]) * t];
}
// Geçilmiş ara noktaların en ileridekinin güzergah metresi (bitiş sayılmaz: elle "Varıldı" ilerlemeyi bitişe taşımaz)
function gecilenAlt() {
  return Math.max(0, ...[...gecilen].filter(k => k > 0 && k < WPD.length - 1).map(k => WPD[k]));
}
/* Geometri değişince (yol verisi geldi, güzergah düzenlendi) ilerlemeyi yeni geometriye taşır (R2-03, R2-23):
   taze konum varsa ona, yoksa eski ilerleme noktasına izdüşürülür; geçilmemiş nokta kendiliğinden aşılmaz.
   Değişiklikten önce ilerleme geçilmiş noktaların önündeyse (tutarli) sonra da gerisine düşmez.
   eskiLL: değişiklikten ÖNCEKİ pointAt(prog) · oran: yeni/eski uzunluk · tutarli: ÖNCEKİ prog >= gecilenAlt() */
function progTasi(eskiLL, oran, tutarli = true) {
  if (!R.length) return;
  const taze = lastFix && lastFixT && Date.now() - lastFixT < 120000;
  const alt = tutarli ? gecilenAlt() : 0;
  const r = projeSurekli(taze ? lastFix : eskiLL, Math.max(alt, prog * (oran || 1)));
  /* sonraki nokta geçilmişse öncekiler de geçilmiş sayılır (st): sınır, geçilmiş sayılmayan ilk noktadır. Kayıtta atlanmış
     nokta (v220 kaydı) ilerlemeyi geçilmiş noktanın gerisine çekmesin */
  const ilk = WPD.findIndex((d, k) => k > 0 && st(k) !== 'gec');
  const ust = ilk > 0 ? WPD[ilk] + yakinM() - 1 : CUM[CUM.length - 1];
  const yeni = Math.min(Math.max(r.off < 5000 ? r.d : Math.max(alt, prog * (oran || 1)), alt), ust);
  // aynı yolun sıklaştırılmış çizimi gibi önemsiz değişimde ilerleme olduğu gibi kalır (kayıt ve not metni değişmez)
  if (Math.abs(yeni - prog) < 30) return;
  prog = yeni;
  saveProg();
  if (watchId != null) ilerlemeYenidenKur();
}
/* İlerleme elle değişince (geri alma, sıfırlama, geometri değişimi) takibi bildirimsiz yeniden eşleştirir (R2-02):
   sonraki konum, sıçrama sınırına takılmadan güncel konuma oturur. */
function ilerlemeYenidenKur() {
  ILK = true;
  CS.sessizIlk = 1;
  CS.onceki = null;
  CS.sonKabulT = 0;
  CS.hizIz = [];
}
/* Bir intikalin bütün oturum durumunu temizler (R2-20): ilerleme, iz, son konum, öğrenilen varış sapması,
   arşiv işareti ve bellekteki sayaçlar. yonler: ['G'], ['D'] ya da ikisi */
function intikalSifirla(yonler) {
  yonler.forEach(y => ['it_s_', 'it_iz_', 'it_son_', 'it_etl_', 'it_kat_'].forEach(a => store.del(a + y)));
  store.del('it_arsiv');
  izleIzYaz(0);
  sySifirla(yonler);
  if (yonler.includes(yon)) {
    prog = 0;
    gecilen = new Set();
    EV = [];
    tohum();
    lastFix = null;
    lastFixT = null;
    offRoute = false;
    try {
      TR.l = [];
      TR.ara = [];
      TR.y = null;
    } catch (_) {}
    ETL.y = null;
  }
  CS.gecSay = {};
  CS.hizIz = [];
  CS.onceki = null;
  CS.sonKabulT = 0;
  CS.varisT = 0;
  CS.durT = 0;
  CS.elleGeri = {};
  AM.l = null;
  AM.t = 0;
  AM.hz = 0;
  molaIziSil();
  try {
    KC.t = 0;
    KC.d = null;
  } catch (_) {}
  if (watchId != null) ilerlemeYenidenKur();
}

// Yön değişince geometriyi, nokta metrelerini, işaretleri ve ilerlemeyi yeniden kurar
// sabit: çizimi ve haritanın görünüşünü çağıran yapar
function setupYon(sabit) {
  R = yon === 'G' ? ROUTE.G : ROUTE.G.slice().reverse();
  CUM = [0];
  for (let i = 1; i < R.length; i++) CUM.push(CUM[i - 1] + hav(R[i - 1], R[i]));
  ORD = yon === 'G' ? [...PTS.keys()] : [...PTS.keys()].reverse();
  const po = CFG.po || {},
    J = ROUTE.J && ROUTE.J.length === PTS.length ? ROUTE.J : null,
    n = ROUTE.G.length - 1,
    ri = pi => (yon === 'G' ? J[pi] : n - J[pi]);
  let lp = 0;
  WPD = ORD.map((pi, k) => {
    let d;
    if (!J) d = project(po[pi] || [+PTS[pi][4], +PTS[pi][5]]).d;
    else if (po[pi]) {
      // öğrenilmiş konum: yalnız komşu iki bacağın aralığına izdüşürülür
      const a = k > 0 ? ri(ORD[k - 1]) : 0,
        b = k < ORD.length - 1 ? ri(ORD[k + 1]) : R.length - 1;
      d = project(po[pi], Math.min(a, b), Math.max(a, b)).d;
    } else d = CUM[ri(pi)];
    d = Math.max(d, lp);
    lp = d;
    return d;
  });
  WPD[0] = 0;
  WPD[last()] = CUM[CUM.length - 1];
  if (RC.ilk !== 1) rotaImzaTazele();
  loadProg();
  pins.forEach(m => map.removeLayer(m));
  pins = ORD.map((pi, k) => {
    const m = L.marker(noktaYeri(k), { icon: L.divIcon({ className: '', html: '', iconSize: [0, 0] }), zIndexOffset: 400 }).addTo(map);
    m.on('click', () => (DZ.sec ? toast(ad(k) + ' zaten güzergahta') : haritaSecimi(m, ad(k)) || manuel(k)));
    return m;
  });
  try {
    dzPinBagla();
  } catch (e) {}
  /* yeni iğneler haritaya eklendi: biten intikalde gizleme yeniden uygulanır (370) */
  RC.rotaGizli = undefined;
  RC.kurulur = 1;
  try {
    rotaKatmanUygula();
  } catch (e) {}
  RC.kurulur = 0;
  try {
    VK.adK = '';
    vkAdlar();
  } catch (e) {}
  $('yG').classList.toggle('on', yon === 'G');
  $('yD').classList.toggle('on', yon === 'D');
  $('sim').max = Math.round(CUM[CUM.length - 1] / 100);
  const bacak = WPD.slice(1)
    .map((d, i) => kod(i) + '→' + kod(i + 1) + ' ' + km(d - WPD[i]))
    .join(' · ');
  $('rInfo').textContent =
    'Güzergah: ' +
    km(CUM[CUM.length - 1]) +
    ' — ' +
    bacak +
    (ROUTE.src === 'düz'
      ? ' (yol verisi alınamadı, noktalar düz çizgiyle birleştirildi)'
      : ROUTE.src === 'kısmi'
        ? ' (bazı bölümler düz çizgiyle)'
        : ' (karayolu güzergahı)');
  if (map.hasLayer(bus)) map.removeLayer(bus);
  RC.cizgi = '';
  RC.ikon = [];
  RC.hat = '';
  if (!R.length) [lyCase, lyGolge, lyPasG, lyUcC, lyRem, lyPas, lyUc].forEach(l => l.setLatLngs(R)); // doluysa render zaten çizer
  if (RC.ilk !== 1 && !sabit) render('hepsi'); // açılışta ilkDuzen (730) panel son hâlini alınca bir kez çizer
  try {
    poiYolGeldi();
  } catch (_) {}
}
/* Noktanın durumu: 'gec' geçildi, 'bur' konvoy burada, 'sir' ileride. Sonraki bir nokta geçilmişse öncekiler de
   geçilmiş sayılır (elle "geçildi" denince başlangıç noktası "sıradaki" görünmesin) */
function st(k) {
  if (gecilen.has(k)) return 'gec';
  for (const x of gecilen) if (x > k) return 'gec';
  if (Math.abs(prog - WPD[k]) < yakinM()) return 'bur';
  return 'sir';
}
// Sıradaki (geçilmemiş ve burada olunmayan ilk) nokta
function nextIdx() {
  for (let k = 0; k < WPD.length; k++) if (st(k) === 'sir') return k;
  return -1;
}
/* Önümüzdeki nokta (-1: yok): hizasından daha geçilmemiş ilk nokta. nextIdx noktanın 1,5 km çevresinde bir sonrakini verir (haritada nokta
   "buradayız" görünür); bant, şarj ekranı, listeler ve asistan bunu kullanır: v258'de bant noktaya 1,5 km kala bir sonrakini yazıyor, son
   1,5 km'de boş kalıyordu */
function onNokta() {
  if (varisVar() || gorVaris()) return -1;
  for (let k = 1; k < WPD.length; k++) if (st(k) !== 'gec' && (WPD[k] > prog || k === last())) return k;
  return -1;
}
// Araç k noktasında mı (şimdi): çevresinde ve ona 300 m'den çok kalmamış (070 noktaOnde)
const noktadaMi = k => st(k) === 'bur' && !noktaOnde(k);
// Bulunulan (burada) ilk nokta
function curIdx() {
  for (let k = 0; k < WPD.length; k++) if (st(k) === 'bur') return k;
  return -1;
}
