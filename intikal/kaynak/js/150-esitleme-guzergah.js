// ===== Güzergah eşitleme: konvoy ve komutanlar aynı güzergahı kullanır =====
// Sunucudaki satır (ek 'g') şifreli { pv, pts, n } taşır: pv güzergah sürümü, pts noktalar, n bilgi notu. Biçim v220 ile aynıdır.
// Sürüm (R3-07): yerel değişiklik max(şimdi, şimdiki + 1, görülen en büyük + 1) alır; telefon saati geride olsa da değişiklik
// eskisinin önüne geçer. Sunucudaki eski kayıt kendiliğinden ezilmez: yalnız bu telefonda yapılıp gönderilemeyen değişiklik
// (GZ.bekle, it_gzBekle) yeniden gönderilir. Gelen kayıt uygulanmadan önce doğrulanır (R3b-09); bozuk kayıt güzergaha dokunmaz.
// GZ.bekleyen: sonradan kurulan intikalin sürümü; bu telefonda süren, izlenen ya da az önce biten intikal varken yüklenmez (gzMesgul).
/* İki intikalin sırası kimliklerinden (n.iid: kurulduğu an) bellidir (v259): süren intikalde yapılan güzergah değişikliğinin sürümü, bu arada
   kurulan yarınki planınkini geçiyor, plan sunucudan ve bütün telefonlardan siliniyordu. Aynı güzergahı iki telefon değiştirdiyse son gelen
   öbürünü silmez, iki değişiklik birleşir (gzBirlestir). */
const GZ_EK = typeof DENEME !== 'undefined' && DENEME ? 'dng' : 'g';
const GZ = {
  gorulen: 0,
  bekle: +store.get('it_gzBekle') || 0,
  oto: +store.get('it_gzOto') || 0,
  taban: store.get('it_gzTaban') || null, // elle yapılan ve gönderilemeyen değişikliğin dayandığı güzergah { pv, p }
  al: 0, // bekleyen intikal şimdi yüklensin ("Yola çık"a basıldı ya da konvoyu o güzergahla yürüyor)
  benim: [], // bu telefonda üretilen sürümler
  bekleyen: 0,
  bekIid: 0, // bekleyen intikalin kimliği ve "nereden → nereye"si ("Yola çık" seçeneklerinde yazılır, 560)
  bekAd: '',
  uyarilan: 0,
  bozukUyari: 0,
  okuyor: null,
  sonraki: null,
  okunduT: 0,
  yenidenT: 0
};

// Yerel değişikliğin sürümü: telefon saati, şimdiki sürüm ve görülen en büyük sürümden büyük
function gzSurum() {
  const v = Math.max(Date.now(), (+(CFG && CFG.pv) || 0) + 1, GZ.gorulen + 1);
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
// Elle yapılan değişiklikten hemen önce çağrılır (140 dzKaydet). Önceki değişiklik de gönderilemediyse taban onunkidir
function gzTabanYaz() {
  if (!(CFG && CFG.c) || (gzBekliyor() && GZ.taban)) return;
  GZ.taban = { pv: +CFG.pv || 0, p: PTS.map(p => p.slice(0, 7)) };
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
    const veri = await sifrele(o || { pv: CFG.pv, pts: PTS, n: CFG.n || null });
    // 15 sn'de kesilir: zayıf çekimde "Oluştur ve başlat" dakikalarca bekliyordu; kayıt "bekliyor" kalır, sonra yeniden gönderilir
    const r = await msjIstek(SB + '/functions/v1/konum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, veri, ek: GZ_EK })
    });
    return !!(r && r.ok);
  } catch (e) {
    return false;
  }
}
// Bu telefonda yapılan değişikliği gönderir; gönderilemezse bekleyen olarak işaretlenir (bağlantı gelince yeniden denenir).
// true: gönderildi · false: gönderilemedi · null: paylaşımsız kurulum (gönderilecek yer yok)
async function gzYay() {
  const pv = CFG.pv;
  // sunucuda sonradan kurulan intikal bekliyor: süren intikalin değişikliği onun üstüne yazılmaz
  if (!(CFG && CFG.c) || GZ.bekleyen) {
    gzBekleYaz(0);
    return null;
  }
  gzBekleYaz(pv);
  GZ.yenidenT = Date.now();
  // süren okuma önce biter: başka telefonda da değişmişse iki değişiklik birleşir (gzCatisma), öbürü ezilmez
  if (GZ.okuyor) {
    await GZ.okuyor.catch(() => {});
    if (CFG.pv !== pv || GZ.bekleyen || !gzBekliyor()) return true;
  }
  const ok = await gzGonder();
  if (ok && GZ.bekle === pv) gzBekleYaz(0);
  return ok;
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
// Bekleyen intikali yazar ya da kaldırır (o: sunucudaki kayıt; verilmezse yok)
function gzBekleyenYaz(o) {
  const once = GZ.bekleyen;
  GZ.bekleyen = o ? o.pv : 0;
  GZ.bekIid = o ? gzIid(o.n || {}) : 0;
  GZ.bekAd = o ? intikalUclar(o.pts).join(' → ') : '';
  if (!!once !== !!GZ.bekleyen) anaYolYaz();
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
/* "Yola çık"a basıldı, sunucuda sonradan kurulan intikal bekliyor: o yüklenir (en çok 6 sn). Bu telefonda yarım kalan intikal varsa hangisinin
   süreceği sorulur */
async function gzBekleyenAl() {
  if (
    gecilen.size &&
    !varisVar() &&
    !(await onay(
      'Yeni intikal hazır',
      'Bu telefonda yarım kalan bir intikal var: ' + rotaAdi() + '. Yeni intikale geçerseniz onun geçiş saatleri ve notu silinir.',
      { evet: 'Yeni intikal', hayir: 'Yarım kalanı sürdür' }
    ))
  )
    return;
  GZ.al = 1;
  CIKIS.bekler = 'Hazırlanıyor…';
  anaYolYaz();
  try {
    await Promise.race([gzOku(), new Promise(r => setTimeout(r, 6000))]);
  } finally {
    GZ.al = 0;
    CIKIS.bekler = 0;
    anaYolYaz();
  }
}
/* Canlı yayın (o) bu telefonda yüklü intikalin mi (090 uzakIsle). Konvoy sonradan kurulan intikali yürütüyorsa onun güzergahı alınır; daha önce
   kurulanı yürütüyorsa (yarınki plan bu telefona inmiş) güzergahı yayınla gelir (080 durumYuku). O güzergah alınana dek yayının geçişleri
   buradaki noktalara yazılmaz */
async function gzYayinUyar(o) {
  const ben = gzIid(),
    // eski sürümün yayınında kimlik yoktur: bekleyen plan kurulduktan sonra başlayan takip onundur
    id = o.iid != null ? +o.iid || 0 : GZ.bekleyen && +o.sb > GZ.bekIid ? GZ.bekIid : ben;
  if (id === ben) return true;
  if (id > ben) {
    GZ.al = 1;
    try {
      await gzOku();
    } finally {
      GZ.al = 0;
    }
  } else if (gzKayitGecerli(o.gz) && gzIid(o.gz.n || {}) === id) {
    o.gz.pts = kodDuzelt(o.gz.pts.map(gzNoktaTemiz));
    await gzUygula(o.gz, true);
  }
  return gzIid() === id;
}
// Yolda, sunucudaki güzergah satırında sonradan kurulan intikal dururken yayına eklenen güzergah ve not (080)
function gzYayina() {
  return GZ.bekleyen && watchId != null ? { pv: +CFG.pv || 1, pts: PTS, n: CFG.n } : null;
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
  if (o.n && (o.n.nv || 0) > ((CFG.n && CFG.n.nv) || 0) && !nbYaziyor()) nAl(o.n);
  gzBekleYaz(0);
  GZ.taban = { pv: o.pv, p: o.pts.map(p => p.slice(0, 7)) };
  await dzKaydet(P, { sessiz: 1, sabit: 1, birles: 1 });
  toast('Güzergah başka telefonda da değişmişti; iki değişiklik birleştirildi');
  return true;
}
// Geçerli kaydı uygular: aynı sürümde yalnız not, yeni sürümde güzergah (+ not); 1 döner. yayin: yoldaki konvoyun kendi güzergahı
// (gzYayinUyar): bu telefondakinden önce kurulmuş olsa da yüklenir
async function gzUygula(o, yayin) {
  const nVar = !!o.n,
    benNv = (CFG.n && CFG.n.nv) || 0,
    benIid = gzIid(),
    oIid = nVar ? gzIid(o.n) : 0,
    // kimliği olmayan güzergah (kurulum dosyasındaki, eski sürümünki) kimliği olandan öncedir
    farkli = !!yayin || (!!oIid && oIid !== benIid);
  if (farkli && oIid < benIid && !yayin) {
    // sunucuda bir önceki intikalin güzergahı duruyor (yürüten telefon sonradan değiştirmiş): bu telefondaki yeni intikal yeniden gönderilir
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
    gzBekleyenYaz();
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
    } else gzYenidenGonder();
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
  const yeni = farkli || (!oIid && uclar) || (!benIid && uclar);
  // ikisinin de kimliği yoksa (kurulumdan gelen güzergah) uçları yoldaki konvoyun telefonu değiştirmiştir: izleyen hemen alır
  if (yeni && !yayin && gzMesgul() && (oIid || benIid || watchId != null || !CS.izle)) {
    gzBekleyenYaz(o);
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
  gzBekleyenYaz();
  if (gzBekliyor()) {
    const oto = GZ.oto;
    gzBekleYaz(0);
    if (!oto) toast('Güzergah başka telefonda değiştirildi; bu telefonda gönderilemeyen değişiklik uygulanmadı');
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
    nbPvAta(o.pv);
    nbGoc();
    try {
      sbNdenAl();
    } catch (_) {}
    store.set('it_cfg', CFG);
    nbTazele();
    return 1;
  }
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
  await dzKaydet(P, { uzak: o.pv, sabit: sessiz || yolda, yeni });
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
  if (yolda) syBildir('Araç başka yoldan gidiyor; güzergah o yola göre güncellendi');
  else if (!sessiz)
    toast(
      yayin
        ? 'Yoldaki konvoyun güzergahı yüklendi'
        : yeni
          ? 'Yeni intikal güzergahı yüklendi'
          : 'Güzergah başka telefonda değiştirildi; yeni hâli yüklendi'
    );
  return 1;
}
// Sunucudaki satırı okur ve uygular. 1: sunucuya ulaşıldı · 0: ulaşılamadı
async function gzOkuYap() {
  try {
    const k = await pushKimlik();
    if (!k) return 0;
    const r = await msjIstek(SB + '/rest/v1/konum?select=veri&kanal=eq.' + k.kanal + GZ_EK, {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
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
    return await gzUygula(o);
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
agIsi(() => (watchId != null || CS.izle || gzBekliyor() ? 30000 : GZ.bekleyen ? 120000 : 0), gzOku);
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
