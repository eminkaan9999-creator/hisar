// ===== Güzergah eşitleme: konvoy ve komutanlar aynı güzergahı kullanır =====
// Sunucudaki satır (ek 'g') şifreli { pv, pts, n } taşır: pv güzergah sürümü, pts noktalar, n bilgi notu. Biçim v220 ile aynıdır.
// Sürüm (R3-07): yerel değişiklik max(şimdi, şimdiki + 1, görülen en büyük + 1) alır; telefon saati geride olsa da değişiklik
// eskisinin önüne geçer. Sunucudaki eski kayıt kendiliğinden ezilmez: yalnız bu telefonda yapılıp gönderilemeyen değişiklik
// (GZ.bekle, it_gzBekle) yeniden gönderilir. Gelen kayıt uygulanmadan önce doğrulanır (R3b-09); bozuk kayıt güzergaha dokunmaz.
// GZ.bekleyen: sonradan kurulan intikalin sürümü; bu telefonda süren, izlenen ya da az önce biten intikal varken yüklenmez (gzMesgul).
/* İki intikalin sırası kimliklerinden (n.iid: kurulduğu an) bellidir (v259): süren intikalde yapılan güzergah değişikliğinin sürümü, bu arada
   kurulan yarınki planınkini geçiyor, plan sunucudan ve bütün telefonlardan siliniyordu. Aynı güzergahı iki telefon değiştirdiyse son gelen
   öbürünü silmez, iki değişiklik birleşir (gzBirlestir).
   Satır, yoldaki intikal varken sonrakinin planı yazıldıysa yoldakinin kaydını da taşır (onc: { pv, pts, n }): başka telefonda yolda yapılan
   değişiklik yürütene oradan gider (gzOncGonder), yeni plan yüklü telefon izlediği konvoyun güzergahını oradan alır (gzYayinUyar). Eski sürümler
   bu alana bakmaz. */
const GZ_EK = typeof DENEME !== 'undefined' && DENEME ? 'dng' : 'g';
const GZ = {
  gorulen: 0,
  bekle: +store.get('it_gzBekle') || 0,
  oto: +store.get('it_gzOto') || 0,
  taban: store.get('it_gzTaban') || null, // elle yapılan ve gönderilemeyen değişikliğin dayandığı güzergah { pv, p }
  al: 0, // bekleyen intikal şimdi yüklensin ("Yola çık"a basıldı ya da konvoyu o güzergahla yürüyor)
  benim: [], // bu telefonda üretilen sürümler
  bekleyen: 0,
  bekIid: 0, // bekleyen intikalin kimliği ve kaydı { pv, pts, n } (it_gzYeni): çekim yokken de yüklenebilsin
  bekKayit: null,
  onc: null, // satırdaki onc
  silBek: null, // başka telefonda silinen güzergahın satırı: bu telefon boşalınca kalkacak (155)
  silinen: null, // satırda silinmiş yazan, buradakinden sonra kurulmuş intikal (155): satır onundur, buradakinin kaydı onc'a yazılır
  uyarilan: 0,
  bozukUyari: 0,
  okuyor: null,
  sonraki: null,
  okunduT: 0,
  yenidenT: 0
};

// Yerel değişikliğin sürümü: telefon saati (yanlışsa sunucununkine göre), şimdiki sürüm ve görülen en büyük sürümden büyük
function gzSurum() {
  const v = Math.max(Date.now() + saatFarki(), (+(CFG && CFG.pv) || 0) + 1, GZ.gorulen + 1);
  GZ.benim = GZ.benim.slice(-20).concat(v);
  return v;
}
// Gönderilemeyen yerel değişiklik işaretini yazar (0: yok)
function gzBekleYaz(pv) {
  GZ.bekle = pv || 0;
  if (GZ.bekle) store.set('it_gzBekle', GZ.bekle);
  else {
    store.del('it_gzBekle');
    gzOtoYaz(0);
    GZ.taban = null;
    store.del('it_gzTaban');
  }
}
/* Güzergah öbür telefonlarla paylaşılıyor mu. Kapalı intikalde de öyledir (016): o sırada kurulan, düzenlenen ya da silinen güzergah çekimsiz
   kalmış telefondaki gibi bekler, paylaşıma dönülünce gider */
const gzPaylasim = () => !!(CFG && (CFG.c || window.KAPALI_C));
// Değişiklikten hemen önce çağrılır (140 dzKaydet). Önceki değişiklik de gönderilemediyse taban onunkidir. oto: değişikliği kullanıcı değil
// telefon yaptı (YÇN'nin kendiliğinden taşınması, 392)
function gzTabanYaz(oto) {
  if (!gzPaylasim()) return;
  if (!(gzBekliyor() && GZ.taban)) GZ.taban = { pv: +CFG.pv || 0, p: PTS.map(p => p.slice(0, 7)), oto: oto ? 1 : 0 };
  else if (oto || !GZ.taban.oto) return;
  else GZ.taban.oto = 0;
  store.set('it_gzTaban', GZ.taban);
}
// İntikalin kimliği: planın ya da hızlı konvoyun kurulduğu an (420 plUygula); eski kurulumlarda yoktur (0)
const gzIid = n => +(n || (CFG && CFG.n) || {}).iid || 0;
/* Gönderilemeyen değişiklik kendiliğinden yapıldıysa (araç başka yoldan gidiyor, 393) dayandığı sürüm; elle yapıldıysa 0. Bu arada başka
   telefonda güzergah değiştirilmişse (sunucudaki kayıt dayandığı sürümden yeni) o geçerlidir: komutanın değişikliği ezilmez */
function gzOtoYaz(pv) {
  if (GZ.oto === (pv || 0)) return;
  GZ.oto = pv || 0;
  if (GZ.oto) store.set('it_gzOto', GZ.oto);
  else store.del('it_gzOto');
}
// Bu telefondaki güncel güzergah henüz sunucuya yazılamadı mı
function gzBekliyor() {
  return !!GZ.bekle && !!CFG && GZ.bekle === CFG.pv;
}
// Güzergahı ve notu (o verilirse o kaydı) sunucuya yazar; true: yazıldı
async function gzGonder(o) {
  try {
    const k = await pushKimlik();
    if (!k) return false;
    const veri = await sifrele(o || gzOncEkle(gzSatirim(), GZ.onc));
    // 15 sn'de kesilir: zayıf çekimde "Oluştur ve başlat" dakikalarca bekliyordu; kayıt "bekliyor" kalır, sonra yeniden gönderilir
    const r = await snIste('konum', { govde: { kanal: k.kanal, jeton: k.jeton, veri, ek: GZ_EK } });
    return !!(r && r.ok);
  } catch (e) {
    return false;
  }
}
// Bu telefonda yapılan değişikliği gönderir; gönderilemezse bekleyen olarak işaretlenir (bağlantı gelince yeniden denenir).
// true: gönderildi · false: gönderilemedi · null: paylaşım yok (paylaşımsız kurulumda gönderilecek yer yoktur, kapalı intikalde paylaşıma
// dönülmesi beklenir). oku: değişiklik kendiliğinden yapıldı, kaydedilmeden önce sunucudaki son hâli okunmadı (gzSonHal)
async function gzYay(oku) {
  const pv = CFG.pv;
  gzBekleYaz(gzPaylasim() ? pv : 0);
  if (!CFG.c) return null;
  GZ.yenidenT = Date.now();
  // önce sunucudaki son hâl okunur: başka telefonda da değişmişse iki değişiklik birleşir (gzCatisma, gzNotKat), öbürü ezilmez
  if (GZ.okuyor || (oku && Date.now() - GZ.okunduT > 5000)) {
    await (GZ.okuyor || Promise.race([gzOku(), new Promise(r => setTimeout(r, 5000))])).catch(() => {});
    if (CFG.pv !== pv || !gzBekliyor()) return true;
  }
  // sunucuda sonradan kurulan intikal bekliyor: süren intikalin değişikliği onun üstüne yazılmaz, satırına eklenir
  const ok = await (gzUstte() ? gzOncGonder() : gzGonder());
  if (ok !== false && GZ.bekle === pv) gzBekleYaz(0);
  return ok;
}
// Satıra (o) yoldaki intikalin kaydını ekler: daha önce kurulmuş, son üç günün intikaliyse ve satır sınırına (şifrelenince 60.000 harf) sığıyorsa
function gzOncEkle(o, onc) {
  if (!onc || gzIid(onc.n || {}) >= gzIid(o.n || {}) || Date.now() - onc.pv > 72 * 3600e3) return o;
  const b = Object.assign({}, o, { onc });
  return JSON.stringify(b).length < 36000 ? b : o;
}
// Satır, buradakinden sonra kurulan intikalin mi: yüklenmeyi bekliyor ya da silinmiş (155)
const gzUstte = () => GZ.bekKayit || GZ.silinen;
/* Süren intikalin güzergahını ve notunu, sonra kurulan intikalin satırına ekleyerek gönderir (plan bu arada değişmiş olabilir: önce okunur).
   true: gitti · false: gidemedi · null: satıra sığmıyor */
async function gzOncGonder() {
  if (!(await gzOku())) return false;
  if (!gzUstte()) return gzGonder();
  const o = gzOncEkle(gzUstte(), gzKendi());
  return o.onc ? gzGonder(o) : null;
}
// Bekleyen değişikliği yeniden gönderir (en çok 30 sn'de bir)
function gzYenidenGonder() {
  if (!gzBekliyor() || Date.now() - GZ.yenidenT < 30000) return;
  gzYay();
}

// ---- Gelen kaydın doğrulanması (R3b-09) ----
// Metin alanı: yazı (en çok n karakter), sayı ya da boş (kurulum denetimiyle aynı kural)
function gzDeger(v, n) {
  return v == null || typeof v === 'number' || (typeof v === 'string' && v.length <= n);
}
// Koordinat: sayı (ya da sayı yazısı), sınır içinde
function gzSayi(v, sinir) {
  return v !== '' && v != null && (typeof v === 'number' || typeof v === 'string') && Number.isFinite(+v) && Math.abs(+v) <= sinir;
}
// Güzergah noktası biçime uyuyor mu: [gidişKodu, dönüşKodu, ad, açıklama, enlem, boylam, mola]
function gzNoktaGecerli(p) {
  return (
    Array.isArray(p) &&
    p.length >= 6 &&
    p.length <= 8 &&
    gzDeger(p[0], 40) &&
    gzDeger(p[1], 40) &&
    gzDeger(p[2], 160) &&
    gzDeger(p[3], 400) &&
    gzSayi(p[4], 90) &&
    gzSayi(p[5], 180) &&
    (p[6] == null || typeof p[6] === 'number' || typeof p[6] === 'boolean')
  );
}
// Noktayı uygulamanın beklediği türlere çevirir (yazılar yazı, koordinatlar sayı)
function gzNoktaTemiz(p) {
  const y = v => (v == null ? '' : String(v));
  return [y(p[0]), y(p[1]), y(p[2]), y(p[3]), +p[4], +p[5], p[6] == null ? 0 : p[6]];
}
// Bilgi notu düz bir veri ağacı mı (derinlik, boyut ve anahtar sınırı; nesne kalıbını bozabilecek anahtarlar yok)
function gzNotGecerli(n) {
  if (n == null) return true;
  if (typeof n !== 'object' || Array.isArray(n)) return false;
  let sayac = 0;
  const yasak = new Set(['__proto__', 'constructor', 'prototype']);
  const bak = (x, d) => {
    if (++sayac > 5000 || d > 8) return false;
    if (x == null || typeof x === 'number' || typeof x === 'boolean') return true;
    if (typeof x === 'string') return x.length <= 20000;
    if (Array.isArray(x)) return x.length <= 500 && x.every(v => bak(v, d + 1));
    if (typeof x !== 'object') return false;
    return Object.keys(x).every(k => k.length <= 60 && !yasak.has(k) && bak(x[k], d + 1));
  };
  try {
    return bak(n, 0) && JSON.stringify(n).length <= 100000;
  } catch (_) {
    return false;
  }
}
// Sunucudan gelen satırın tamamı geçerli mi: sürüm makul, 2–300 geçerli nokta, not düz veri
function gzKayitGecerli(o) {
  return (
    !!o &&
    typeof o === 'object' &&
    !Array.isArray(o) &&
    typeof o.pv === 'number' &&
    Number.isFinite(o.pv) &&
    o.pv > 0 &&
    o.pv <= Math.min(Number.MAX_SAFE_INTEGER, Date.now() + 36 * 3600e3) &&
    Array.isArray(o.pts) &&
    o.pts.length >= 2 &&
    o.pts.length <= 300 &&
    o.pts.every(gzNoktaGecerli) &&
    gzNotGecerli(o.n)
  );
}

// ---- Okuma ve uygulama ----
// Uzaktaki notu alır: bekleyen yerel not değişikliğiyle birleştirme kararı bilgi notu alanınındır (nbUzakGeldi, R3-15)
function nAl(n) {
  CFG.n = n;
  setTimeout(syBicimGeldi, 0); // aracın gittiği yolun biçimi değiştiyse (393)
  NB.kirli = false;
  try {
    nbUzakGeldi();
  } catch (_) {}
  if (!NB.kirli) store.del('it_nbKirli');
}
/* Bu telefondaki güzergah gönderilmeyi bekliyor: sunucudaki notta (n) bu arada başka telefonda doldurulan yerler buradakiyle birleşir (v260).
   Çekim yokken güzergahı değiştiren telefon bağlanınca eski notunu da yazıyor, o bilgiler bütün telefonlardan siliniyordu. Gecenin yeri ve
   kalkış saati (252) güzergahla gider, notun sürümünü (nv) ilerletmez: sonra konan gece geçerlidir */
function gzNotKat(n) {
  const b = CFG.n,
    t = NB.taban;
  if (!n || !b || gzIid(n) !== gzIid()) return;
  const g = (+n.kz || 0) > (+b.kz || 0) ? n : b,
    gece = { ks: g.ks, kz: g.kz, ky: [...new Set([b.ky, n.ky].join(';').split(';'))].filter(Boolean).join(';') };
  if (!NB.zorla && (n.nv || 0) > ((t && t.nv) || 0)) {
    NB.taban = nbKopya(n);
    nbUygula(nbBirlestir(t, b, n));
    if (NB.kirli) store.set('it_nbKirli', { taban: NB.taban });
  }
  Object.keys(gece).forEach(k => (gece[k] ? (CFG.n[k] = gece[k]) : delete CFG.n[k]));
  store.set('it_cfg', CFG);
}
// Noktanın yerleri: bulunduğu yer ve gidilen yola alınmışsa (393) plandaki yeri
const gzYerler = p => [[+p[4], +p[5]], syAsil(p).ll];
/* Gelen noktaları eski noktalarla eşler (aynı ad önce, sonra en yakın; 300 m içinde, her eski nokta en çok bir kez): eşleşen nokta eski
   sırasını _id olarak taşır, geçiş kayıtları ona göre taşınır. E: eski noktaların yerleri (gzYerler); Q: eski liste (verilmezse bugünkü).
   Başladığı yere dönen güzergahta uç ucla eşleşir: çıkışın adı değişince çıkış saati varışa yazılıyordu (v259) */
function gzEsle(pts, E, Q = PTS) {
  const A = [],
    uc = (i, n) => (i === 0 ? 0 : i === n - 1 ? 2 : 1);
  pts.forEach((p, i) => {
    const Y = gzYerler(p);
    Q.forEach((x, j) => {
      const d = Math.min(...E[j].map(a => Math.min(...Y.map(b => hav(a, b)))));
      if (d < 300) A.push({ i, j, s: (String(x[2]) === String(p[2]) ? 0 : 1e6) + (uc(i, pts.length) === uc(j, Q.length) ? 0 : 5e5) + d });
    });
  });
  A.sort((a, b) => a.s - b.s);
  const P = pts.map(p => p.slice()),
    kullanilan = new Set();
  A.forEach(a => {
    if (P[a.i]._id != null || kullanilan.has(a.j)) return;
    P[a.i]._id = a.j;
    kullanilan.add(a.j);
  });
  return P;
}
/* Üç yollu birleştirme (v259). B: iki tarafın da başladığı liste; M: bu telefonda değiştirilen liste; T: başka telefonda değiştirilen liste.
   M ile T'nin noktaları B'deki sıralarını _id olarak taşır (yeni durakta yok). Dönüş: T'nin üstüne bu telefondaki eklemeler, çıkarmalar ve
   düzeltmeler (nokta T'deki sırasını _id olarak taşır); durakların sırası elle değiştirildiyse birleştirilemez: null */
function gzBirlestir(B, M, T) {
  const kim = M.filter(p => p._id != null).map(p => p._id),
    ayni = (p, q) => [2, 3, 6].every(j => String(p[j] || '') === String(q[j] || '')) && hav([+p[4], +p[5]], [+q[4], +q[5]]) < 5,
    L_ = [];
  if (kim.some((x, i) => i && x < kim[i - 1])) return null;
  T.forEach((p, i) => {
    if (p._id != null && !kim.includes(p._id)) return; // burada çıkarılmış
    const m = p._id == null ? null : M.find(x => x._id === p._id),
      q = m && !ayni(m, B[p._id]) ? m.slice(0, 7) : p.slice();
    if (m && m._yeniKonum) q._yeniKonum = 1;
    q._b = p._id;
    q._id = i;
    L_.push(q);
  });
  let yer = 0; // son görülen ortak ya da az önce eklenen durağın ardı
  M.forEach(m => {
    if (m._id != null) {
      const j = L_.findIndex(x => x._b === m._id);
      if (j >= 0) yer = j + 1;
      return;
    }
    // aynı durak öbür telefonda da eklenmişse (bu telefonun ulaşıp yanıtı kaybolan gönderimi de olabilir) ikinci kez eklenmez
    if (T.some(p => p._id == null && String(p[2]) === String(m[2]) && hav([+p[4], +p[5]], [+m[4], +m[5]]) < 300)) return;
    yer = Math.min(yer, L_.length - 1); // yeni durak varışın ardına düşmez
    L_.splice(yer++, 0, m.slice(0, 7));
  });
  return L_.length > 1 ? dzKodla(L_) : null;
}
// Bekleyen intikali yazar ya da kaldırır (o: kaydı; verilmezse yok). Kayıt telefonda da durur (it_gzYeni)
function gzBekleyenYaz(o) {
  const once = GZ.bekKayit,
    b = o ? { pv: o.pv, pts: o.pts, n: o.n || null } : null;
  GZ.bekKayit = b;
  GZ.bekleyen = b ? b.pv : 0;
  GZ.bekIid = b ? gzIid(b.n || {}) : 0;
  if (JSON.stringify(once) !== JSON.stringify(b)) {
    if (b) store.set('it_gzYeni', b);
    else store.del('it_gzYeni');
  }
  if (!!once !== !!b) anaYolYaz();
}
// Bekleyen intikalin "nereden → nereye"si ("Yola çık" seçeneklerinde ve biten intikalin satırında yazılır, 560)
const gzBekAd = () => (GZ.bekKayit ? intikalUclar(GZ.bekKayit.pts).join(' → ') : '');
// Uygulama kapanıp açıldıysa bekleyen intikal unutulmaz
{
  const b = store.get('it_gzYeni');
  if (b && CFG && CFG.c && gzKayitGecerli(b) && gzIid(b.n || {}) > gzIid())
    Object.assign(GZ, { bekKayit: b, bekleyen: b.pv, bekIid: gzIid(b.n || {}) });
  else if (b && !window.KAPALI_C) store.del('it_gzYeni'); // kapalı intikalde durur, paylaşıma dönülünce yeniden bakılır
}
/* Satırda bu telefondaki intikalin kendi kaydı (o) ya da daha eski bir plan duruyor. Bekleyen plan ondan yeniyse sunucuya konur (planı daha
   görmemiş bir telefon üstüne yazmıştır ya da plan çekim yokken yapılmıştır), intikalin kaydı onc'ta durur */
function gzBekleyenKoru(o) {
  if (!GZ.bekKayit || GZ.bekIid <= gzIid(o.n || {})) return gzBekleyenYaz();
  gzGonder(gzOncEkle(GZ.bekKayit, { pv: o.pv, pts: o.pts, n: o.n || null }));
}
/* Sunucuda sonradan kurulan intikal varken bu telefon onu yüklemez: intikali yürütüyor (R2-04), yoldaki konvoyu izliyor ya da az önce biten
   (yarım kalan) intikalin geçiş saatleri, notu ve raporu daha burada (v259: varıştan saniyeler sonra siliniyordu, izleyen telefonda yoldaki
   konvoyun geçişleri yarınki planın noktalarına yazılıyordu). "Yola çık"a basılınca, konvoyu yeni güzergahla yürüyünce ya da varıştan 3 saat
   sonra yüklenir */
function gzMesgul() {
  if (watchId != null) return true;
  if (GZ.al) return false;
  if (CS.izle && (konvoyCanli() || konakUykusu())) return true;
  if (!gecilen.size) return false;
  return varisVar() ? Date.now() - sonOlay() < 3 * 3600e3 : !yarimEski();
}
/* "Yola çık"a basıldı, sunucuda sonradan kurulan intikal bekliyor: o yüklenir (son hâli en çok 6 sn beklenir; çekim yoksa telefondaki kaydı).
   Bu telefonda yarım kalan intikal varsa hangisinin süreceği sorulur. 'yeni' · 'eski' (yarım kalan sürsün) · '' (yüklenemedi) */
async function gzBekleyenAl() {
  if (
    gecilen.size &&
    !varisVar() &&
    !(await onay(
      'Yeni intikal hazır',
      'Bu telefonda yarım kalan bir intikal var: ' +
        rotaAdi() +
        '. Yeni intikale geçerseniz ' +
        (gcKalir() ? 'onun raporu ve notu Geçmiş intikaller’de kalır.' : 'onun geçiş saatleri ve notu silinir.'),
      { evet: 'Yeni intikal', hayir: 'Yarım kalanı sürdür' }
    ))
  )
    return 'eski';
  GZ.al = 1;
  CIKIS.bekler = 'Hazırlanıyor…';
  anaYolYaz();
  try {
    await Promise.race([gzOku(), new Promise(r => setTimeout(r, 6000))]);
    await gzBekleyenYukle();
  } finally {
    GZ.al = 0;
    CIKIS.bekler = 0;
    anaYolYaz();
  }
  return GZ.bekleyen ? '' : 'yeni';
}
// Satır okunamadı: bekleyen intikal telefondaki kaydından yüklenir
async function gzBekleyenYukle() {
  const b = GZ.bekKayit;
  if (b && watchId == null) await gzUygula({ pv: b.pv, pts: b.pts.map(gzNoktaTemiz), n: nbKopya(b.n) });
}
// İki güzergah aynı mı, en çok bir ucu mu başka
function gzUcFarki(A, B) {
  const F = A.map((p, i) => i).filter(
    i => !B[i] || String(A[i][2]) !== String(B[i][2]) || hav([+A[i][4], +A[i][5]], [+B[i][4], +B[i][5]]) > 30
  );
  return A.length === B.length && (!F.length || (F.length === 1 && [0, A.length - 1].includes(F[0])));
}
/* Yüklü intikalin satırdaki biçimiyle kaydı; silindiyse "sil: 1" ile (155). el: elle son değiştirildiği sürüm; silmeden sonraysa güzergahı
   silmiş telefonlarda da geri getirir */
function gzSatirim() {
  const s = gzSilik(),
    el = +store.get('it_gzEl') || 0;
  return Object.assign({ pv: CFG.pv, pts: s ? CFG.p : PTS, n: CFG.n || null }, s ? { sil: 1 } : el ? { el } : null);
}
const gzKendi = () => ({ pv: +CFG.pv || 1, pts: PTS.map(p => p.slice(0, 7)), n: CFG.n ? nbKopya(CFG.n) : null });
// Doğrulanmış, noktaları temizlenmiş kayıt; geçersizse null
const gzTemizKayit = o => (gzKayitGecerli(o) ? { pv: o.pv, pts: kodDuzelt(o.pts.map(gzNoktaTemiz)), n: o.n || null } : null);
// Süren intikalin başka yerden gelen kaydı (yayında gz, satırda onc) bu telefondakinden yeni mi: güzergahı ya da notu
const gzKayitYeni = g => g.pv > (+CFG.pv || 0) || (g.pv === CFG.pv && ((g.n && g.n.nv) || 0) > ((CFG.n && CFG.n.nv) || 0));
/* Canlı yayın (o) bu telefonda yüklü intikalin mi (090 uzakIsle). Konvoy sonradan kurulan intikali yürütüyorsa onun güzergahı alınır; daha önce
   kurulanı yürütüyorsa (yarınki plan bu telefona inmiş) güzergahı yayınla (gz, 080 durumYuku) ya da planın satırında (onc) gelir. O güzergah
   alınana dek yayının geçişleri buradaki noktalara yazılmaz (false: 090 uzakYer). Biten, durdurulan ya da 6 saattir susan intikalin yayını
   buradaki planın yerine geçmez; planda ya da notunda gönderilmemiş değişiklik varken de geçmez */
async function gzYayinUyar(o) {
  const ben = gzIid(),
    // eski sürümün yayınında kimlik yoktur: bekleyen plan kurulduktan sonra başlayan takip onundur
    id = o.iid != null ? +o.iid || 0 : GZ.bekleyen && +o.sb > GZ.bekIid ? GZ.bekIid : ben,
    g = [gzTemizKayit(o.gz), GZ.onc].filter(x => x && gzIid(x.n || {}) === id).sort((a, b) => b.pv - a.pv)[0];
  if (id === ben) {
    // yürüten telefon güzergahı değiştirmiş: okuma sırası beklenmez, geçişler yanlış noktalara yazılmasın
    if (g && gzKayitYeni(g)) await gzUygula(g, true);
    else if (+o.gpv > CFG.pv && !GZ.bekleyen && Date.now() - GZ.okunduT > 8000) await gzOku();
  } else if (id > ben) {
    GZ.al = 1;
    try {
      await gzOku();
      if (gzIid() !== id && GZ.bekIid === id) await gzBekleyenYukle();
    } finally {
      GZ.al = 0;
    }
  } else if (g && gzYayinSurer(o) && !gzBekliyor() && !NB.kirli) await gzUygula(g, true);
  return gzIid() === id && !gzSilik(); // silinen güzergah yolda: yürüten telefon satıra yeniden yazana dek yalnız yeri gösterilir (155)
}
// Yayının intikali sürüyor mu: varmamış, durdurulmamış; son yayını 6 saatten yeni ya da konvoy konaklıyor
function gzYayinSurer(o) {
  const yas = o._st ? Date.now() + saatFarki() - o._st : Date.now() - o.t;
  return !o.son && !konvoyVarmis(o) && (yas < 6 * 3600e3 || konvoyKonakta(o));
}
// Yolda, sunucudaki güzergah satırında sonradan kurulan (ya da kurulup silinen) intikal dururken yayına eklenen güzergah ve not (080)
function gzYayina() {
  return gzUstte() && watchId != null ? { pv: +CFG.pv || 1, pts: PTS, n: CFG.n } : null;
}
// Elle değişiklik kaydedilmeden önce güzergahın sunucudaki son hâli (en çok 3 sn; çekim yoksa beklenmez)
async function gzSonHal() {
  if (!(CFG && CFG.c) || navigator.onLine === false) return;
  await Promise.race([gzOku(), new Promise(r => setTimeout(r, 3000))]);
}
/* Bu telefondaki değişiklik gönderilemeden başka telefonda da güzergah değişmiş: ikisi birleştirilip gönderilir. Birleştirilemezse yeni olan
   geçerlidir (false) */
async function gzCatisma(o) {
  const B = GZ.taban.p,
    E = B.map(gzYerler),
    L_ = gzBirlestir(B, gzEsle(PTS, E, B), gzEsle(o.pts, E, B));
  if (!L_) return false;
  L_.forEach(p => delete p._id);
  const P = gzEsle(L_, PTS.map(gzYerler));
  P.forEach((p, i) => L_[i]._yeniKonum && (p._yeniKonum = 1));
  gzNotKat(o.n);
  gzBekleYaz(0);
  GZ.taban = { pv: o.pv, p: o.pts.map(p => p.slice(0, 7)) };
  await dzKaydet(P, { sessiz: 1, sabit: 1, birles: 1 });
  toast('Güzergah başka telefonda da değişmişti; iki değişiklik birleştirildi');
  return true;
}
// Geçerli kaydı uygular: aynı sürümde yalnız not, yeni sürümde güzergah (+ not); 1 döner. yayin: yoldaki konvoyun kendi güzergahı
// (gzYayinUyar, onc): bu telefondakinden önce kurulmuş olsa da yüklenir; satırda bekleyen plana dokunulmaz
async function gzUygula(o, yayin) {
  if (!yayin) GZ.silinen = null;
  if (o.sil && !yayin) return gzSilGeldi(o);
  if (!yayin) GZ.silBek = null;
  const nVar = !!o.n,
    benNv = (CFG.n && CFG.n.nv) || 0,
    benIid = gzIid(),
    oIid = nVar ? gzIid(o.n) : 0,
    // kimliği olmayan güzergah (kurulum dosyasındaki, eski sürümünki) kimliği olandan öncedir
    farkli = oIid !== benIid && (!!yayin || !!oIid),
    bos = gzSilik(); // bu telefondaki güzergah silindi: sonradan kurulan ya da değişen güzergah yüklenir, önceki yüklenmez (155)
  if (bos && !(o.pv > CFG.pv || (yayin ? farkli : oIid > benIid))) {
    gzYenidenGonder();
    return 1;
  }
  /* silinen güzergah satıra yeniden yazılmış ama elle değiştirilmemiş (el yok), yalnız bir ucu başka: YÇN'yi telefon taşımıştır (392; silmeyi
     bilmeyen eski sürüm ya da silme ona varmadan). Silindikten sonra onunla yola çıkılmadıysa silme geçerlidir */
  if (bos && !yayin && !farkli && !(o.el > CFG.pv) && gzUcFarki(o.pts, CFG.p)) {
    const y = await cikisBaskaYurutuyor(1);
    if (!gzSilik()) return 1; // bu arada yeni güzergah yüklendi
    if (!y || (+y.o.iid && +y.o.iid !== gzIid())) {
      CFG.p = o.pts.map(p => p.slice(0, 7));
      CFG.pv = gzSurum();
      store.set('it_gzSil', gzSilAnah());
      store.set('it_cfg', CFG);
      gzYay();
      return 1;
    }
  }
  if (farkli && oIid < benIid && !yayin && !bos) {
    // sunucuda bir önceki intikalin güzergahı duruyor (yürüten telefon sonradan değiştirmiş): bu telefondaki yeni intikal yeniden gönderilir
    GZ.onc = { pv: o.pv, pts: o.pts, n: o.n };
    if (o.pv > CFG.pv) {
      nbPvAta(gzSurum());
      store.set('it_cfg', CFG);
      gzYay();
    } else gzYenidenGonder();
    return 1;
  }
  const E = PTS.map(gzYerler),
    baskaninki = gzBekliyor() && o.pv !== CFG.pv && !GZ.benim.includes(o.pv),
    // bu telefonun gönderilemeyen kendiliğinden değişikliğinden sonra başka telefonda güzergah değiştirilmiş
    ustun = baskaninki && !!GZ.oto && o.pv > GZ.oto;
  if (baskaninki && !GZ.oto && GZ.taban && o.pv > GZ.taban.pv && oIid === benIid && (await gzCatisma(o))) return 1;
  if (CFG.pv && o.pv <= CFG.pv && !ustun && !farkli) {
    if (!yayin) gzBekleyenKoru(o);
    if (o.pv === CFG.pv) {
      if (gzBekliyor()) gzBekleYaz(0);
      /* güzergah aynı: notun doldurulan bilgileri başka telefonda yazılmış olabilir */
      if (nVar && (o.n.nv || 0) > benNv && !nbYaziyor()) {
        nAl(o.n);
        nbGoc();
        try {
          sbNdenAl();
        } catch (_) {}
        store.set('it_cfg', CFG);
        nbTazele();
      }
    } else {
      if (gzBekliyor()) {
        gzNotKat(o.n);
        konakKayitTazele();
      }
      gzYenidenGonder();
    }
    return 1;
  }
  /* başka intikal mi? (başka telefonda plan / hızlı konvoy kuruldu ya da güzergahın uçları değişti) */
  let uclar = false;
  try {
    const a = PTS[0],
      b = PTS[PTS.length - 1],
      c = o.pts[0],
      d = o.pts[o.pts.length - 1];
    uclar = hav([+a[4], +a[5]], [+c[4], +c[5]]) > 5000 || hav([+b[4], +b[5]], [+d[4], +d[5]]) > 5000;
  } catch (_) {}
  /* aynı kimlik aynı intikaldir: durdurulmuş intikalde komutan varışı uzağa taşıyınca geçiş saatleri ve not silinmez (v259) */
  const yeni = bos || farkli || (!oIid && uclar) || (!benIid && uclar);
  // ikisinin de kimliği yoksa (kurulumdan gelen güzergah) uçları yoldaki konvoyun telefonu değiştirmiştir: izleyen hemen alır
  if (yeni && !yayin && !bos && gzMesgul() && (oIid || benIid || watchId != null || !CS.izle)) {
    // burada daha yeni bir plan bekliyor (çekim yokken yapıldı, 420): sunucudakinin yerine o gönderilir
    if (GZ.bekIid > oIid) {
      gzBekleyenKoru(gzKendi());
      return 1;
    }
    gzBekleyenYaz(o);
    gzYenidenGonder();
    if (GZ.uyarilan !== (oIid || o.pv)) {
      GZ.uyarilan = oIid || o.pv;
      toast(
        watchId != null || CS.izle
          ? 'Yeni intikal hazır: yoldaki intikal bitince yüklenecek.'
          : 'Yeni intikal hazır: “Yola çık”a basınca yüklenecek. Biten intikalin notu ve raporu duruyor.'
      );
    }
    return 1;
  }
  if (yayin) {
    // buradaki yeni plan, yoldaki konvoyun intikali yüklenince bekler
    if (farkli && benIid > oIid && !bos) gzBekleyenYaz(gzKendi());
  } else if (yeni) gzBekleyenYaz();
  else gzBekleyenKoru(o);
  if (gzBekliyor()) {
    const oto = GZ.oto;
    gzBekleYaz(0);
    if (!oto && !yeni) toast('Güzergah başka telefonda değiştirildi; bu telefonda gönderilemeyen değişiklik uygulanmadı');
  }
  const adAyni = (p, i) => [0, 1, 2, 3, 6].every(j => String(p[j] == null ? '' : p[j]) === String(PTS[i][j] == null ? '' : PTS[i][j])),
    // değişen noktalar; tek değişen, aynı adla biraz ötelenen uçsa (YÇN'si telefonla gelen intikal: 392 cikisOto) bildirilmez
    fark =
      yeni || o.pts.length !== PTS.length
        ? null
        : o.pts.map((p, i) => i).filter(i => !adAyni(o.pts[i], i) || hav([+o.pts[i][4], +o.pts[i][5]], [+PTS[i][4], +PTS[i][5]]) >= 30),
    sessiz = !!fark && fark.length === 1 && [0, PTS.length - 1].includes(fark[0]) && adAyni(o.pts[fark[0]], fark[0]),
    // araç başka yoldan gidiyor, güzergah onun yoluna alınmış (393): noktalar kilometrelerce oynar, sıraları ve sayıları aynıdır
    yolda = !!fark && syUyarlandi(o, fark);
  if (fark && !fark.length) {
    /* noktalar aynı, yalnız sürüm ilerlemiş: haritayı baştan çizmeye gerek yok */
    if (nVar && (o.n.nv || 0) >= benNv && !nbYaziyor()) nAl(o.n);
    else if (nVar && CFG.n) ['ks', 'ky', 'kz'].forEach(k => (CFG.n[k] = o.n[k] || '')); // gecenin kalkış saati değişmiş olabilir (252)
    nbPvAta(o.pv);
    nbGoc();
    try {
      sbNdenAl();
    } catch (_) {}
    store.set('it_cfg', CFG);
    nbTazele();
    render(false);
    konakPlanYenile();
    return 1;
  }
  if (yeni) gcBak(1); // önceki intikalin raporu Geçmiş intikaller'de kalır (205)
  if (nVar) nAl(o.n);
  if (yeni) {
    nbIlerlemeSifirla();
    nbKutuSifirla();
    try {
      nbSbTemizle();
    } catch (_) {}
    if (yon !== 'G') {
      yon = 'G';
      store.set('it_yon', 'G');
    }
  }
  try {
    sbNdenAl();
  } catch (_) {}
  store.set('it_cfg', CFG);
  const P = yeni || yolda ? o.pts.map(p => p.slice()) : gzEsle(o.pts, E);
  if (yolda) P.forEach((p, i) => (p._id = i));
  await dzKaydet(P, { uzak: o.pv, el: +o.el || 0, sabit: sessiz || yolda, yeni });
  nbGoc();
  store.set('it_cfg', CFG);
  if (yeni)
    try {
      arsivUygula();
    } catch (_) {}
  nbTazele();
  // yola yeni çıkılmış, hareket yazılmamışken güzergah değişti: YÇN ilk iyi konumda yine bulunulan yere alınır (392 cikisBekle)
  if (watchId != null && !gecilen.size) {
    CS.cikisBak = 1;
    CS.cikisDog = 0;
  }
  if (yolda) {
    // noktalar yerlerine döndüyse (yeni intikal başladı: 394 scGeriKoy) söylenecek bir şey yoktur
    if ((syKayit() || {}).P) syBildir('Araç başka yoldan gidiyor; güzergah o yola göre güncellendi');
  } else if (!sessiz)
    toast(
      yayin && yeni
        ? 'Yoldaki konvoyun güzergahı yüklendi'
        : yeni
          ? bos && oIid === benIid
            ? 'Silinen güzergah yeniden açıldı'
            : 'Yeni intikal güzergahı yüklendi'
          : 'Güzergah başka telefonda değiştirildi; yeni hâli yüklendi'
    );
  return 1;
}
// Sunucudaki satırı okur ve uygular. 1: sunucuya ulaşıldı · 0: ulaşılamadı
async function gzOkuYap() {
  try {
    const k = await pushKimlik();
    if (!k) return 0;
    const r = await snIste('konum?select=veri&kanal=eq.' + k.kanal + GZ_EK);
    if (!r.ok) return 0;
    const L_ = await r.json();
    GZ.okunduT = Date.now();
    if (!Array.isArray(L_) || !L_[0]) {
      gzYenidenGonder();
      return 1;
    }
    let o = null;
    try {
      o = await coz(L_[0].veri);
    } catch (_) {}
    if (!gzKayitGecerli(o)) {
      if (!GZ.bozukUyari) {
        GZ.bozukUyari = 1;
        toast('Sunucudaki güzergah kaydı okunamadı; bu telefondaki güzergah korunuyor.');
      }
      gzYenidenGonder();
      return 1;
    }
    o.pts = kodDuzelt(o.pts.map(gzNoktaTemiz));
    GZ.gorulen = Math.max(GZ.gorulen, o.pv);
    GZ.onc = gzTemizKayit(o.onc);
    await gzUygula(o);
    // yoldaki intikal başka telefonda değiştirildi, satırda yarınki plan duruyor
    const g = GZ.onc;
    if (g) GZ.gorulen = Math.max(GZ.gorulen, g.pv);
    if (g && gzIid(g.n || {}) === gzIid() && gzKayitYeni(g)) await gzUygula(g, true);
    return 1;
  } catch (e) {
    return 0;
  }
}
// Okuma tek seferde bir kez yürür. Süren okuma bu çağrıdan önce başladıysa sunucudaki son değişikliği görmemiş olabilir:
// o bitince bir kez daha okunur (aynı anda gelen çağrılar bu ikinci okumayı paylaşır)
function gzOku() {
  if (!GZ.okuyor) {
    GZ.okuyor = gzOkuYap().finally(() => {
      GZ.okuyor = null;
    });
    return GZ.okuyor;
  }
  if (!GZ.sonraki)
    GZ.sonraki = GZ.okuyor.then(() => {
      GZ.sonraki = null;
      return gzOku();
    });
  return GZ.sonraki;
}
agIsi(() => (watchId != null || CS.izle || gzBekliyor() ? 30000 : GZ.bekleyen || GZ.silBek ? 120000 : 0), gzOku);
/* "Yola çık"tan önce (390) güzergahın son hâli alınır: uygulama yeni açıldıysa ya da telefon uzun süre açık durduysa başka telefonda
   kurulan intikal, taşınan çıkış daha inmemiş olabilir; eski güzergahla başlanınca YÇN yanlış yerde kalıyordu (v248). Zayıf çekimde
   en çok 3 sn beklenir */
async function gzTaze() {
  if (!(CFG && CFG.c) || navigator.onLine === false || Date.now() - GZ.okunduT < 60000) return;
  CIKIS.bekler = 'Hazırlanıyor…';
  anaYolYaz();
  try {
    await Promise.race([gzOku(), new Promise(r => setTimeout(r, 3000))]);
  } finally {
    CIKIS.bekler = 0;
    anaYolYaz();
  }
}
setTimeout(() => {
  if (Date.now() - GZ.okunduT > 10000) gzOku();
}, 4000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') gzOku();
});
// bağlantı geldi: gönderilemeyen değişiklik 30 sn beklemeden gönderilsin
window.addEventListener('online', () => {
  if (!gzBekliyor()) return;
  GZ.yenidenT = 0;
  gzOku();
});
