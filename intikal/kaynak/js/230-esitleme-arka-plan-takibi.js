// ===== Arka plan takibi (Traccar Client uygulaması ile) =====
/* İki kimlik vardır (sunucu, izci: kimliğin sha256'sı okuma anahtarıdır):
   · kurulumun kimliği 'hisar-' + jeton[0..24]: intikali yürüten telefon içindir; kurulumdaki her telefon bunu bilir ve okur.
     Sunucu yalnız bu kimliği kanala bağlar (havada tehlike olunca bildirim, izciBagla).
   · kişinin kimliği 'hisar-' + jeton[0..24] + '-' + hesap kodu: canlı konum paylaşan kişi ve araç telefonu kendi kimliğiyle
     yazar. Okuma anahtarı (ia) kişinin konum satırında (v<kod>) ve intikal yayınında gider; komutanlar oradan okur.
   Sınama kurulumunda (DENEME) iki kimliğin de sonuna '-dn' eklenir. */
const IZCI_URL = SB + '/functions/v1/izci';
// Bu kurulumun arka plan izleyici kimliği ve okuma anahtarı
async function izciKimlik() {
  const k = await pushKimlik();
  if (!k) return null;
  const id = 'hisar-' + k.jeton.slice(0, 24) + (typeof DENEME !== 'undefined' && DENEME ? '-dn' : '');
  return { id, anahtar: hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))) };
}
// kisi: bu telefondaki hesabın kimliği; etkin: konum paylaşımı sürüyor mu (öneri için); kurT: "Kur"a basıldığı an; t: arka plandan gelen son
// konumun anı (takipte bu telefonun, izlerken konvoyun), yer: orası; ben: takipte bu telefonunki { t, ll }; okT: bu takipte ya da izlemede izin
// okunduğu an; is, isT: süren okuma ve başladığı an; b: çıkıştan öncesine bakılmış intikalin başlangıcı (izciOncesi); ortak: ortakB'de başlayan
// intikalde kurulumun kimliğindeki izin konvoyunkiyle son buluştuğu yer (izciBenim)
const IZ = { son: 0, t: 0, yer: null, okT: 0, is: null, isT: 0, b: 0, ortak: null, ortakB: 0, kisi: null, etkin: false, kurT: 0 };
// Bu telefondaki hesabın kendi arka plan kimliği ve okuma anahtarı (hesap yoksa null)
async function izciKisiKimlik() {
  const h = kimBilgi();
  if (!h || !h.hesap || !h.c) return null;
  const k = await pushKimlik();
  if (!k) return null;
  const id = 'hisar-' + k.jeton.slice(0, 24) + '-' + h.c + (typeof DENEME !== 'undefined' && DENEME ? '-dn' : '');
  if (!IZ.kisi || IZ.kisi.id !== id)
    IZ.kisi = { id, c: h.c, j: k.jeton, anahtar: hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))) };
  return IZ.kisi;
}
// Konum satırına (v<kod>) giden okuma anahtarı; hesap yoksa undefined (alan yazılmaz)
async function izciKisiAnahtar() {
  try {
    const z = await izciKisiKimlik();
    return z ? z.anahtar : undefined;
  } catch (_) {
    return undefined;
  }
}
// Yayın yükü (080 durumYuku, eşzamanlı) için: anahtar hesaplanmışsa döner, değilse hesaplatılır ve bu sefer alan yazılmaz
function izciKisiA() {
  try {
    const h = kimBilgi(),
      z = IZ.kisi;
    if (z && h && h.hesap && z.c === h.c && CFG && CFG.c && CS.pk && CS.pkK === CFG.c.k && CS.pk.jeton === z.j) return z.anahtar;
    izciKisiKimlik().catch(() => {});
  } catch (_) {}
  return undefined;
}
// Okuma anahtarının biçimi (sha256, 64 onaltılık): başka telefonun yazdığı alan denetlenmeden istek adresine girmez
const izAnahtarMi = a => typeof a === 'string' && /^[0-9a-f]{64}$/.test(a);
/* Anahtar başına son okuma ve son arka plan konumu: K[anahtar] = {okT, t, lat, lon, sp, acc, ayni, bos, hata, yuk}. Takip,
   izleyen telefon, komutan listesi, pencere ve öneri aynı kaydı kullanır. ayni: bu konumun, okumalar aksamadan, ilk okunduğu an (632
   gkUykuda). yuk: komutan listesinin süren okuma sayısı; H: listenin son okunan satırları (yeni arka plan konumu gelince liste bunlardan
   yeniden kurulur) */
const IA = { K: Object.create(null), yuk: 0, H: null };
// Bir anahtarın arka plan konumunu okur (son: bu andan sonraki iz noktaları da gelir); yanıt ya da okunamadıysa null
async function izciGetir(anahtar, son) {
  if (!izAnahtarMi(anahtar)) return null;
  const K = IA.K[anahtar] || (IA.K[anahtar] = { okT: 0, t: 0 }),
    once = K.okT;
  K.okT = Date.now();
  K.yuk = 1;
  const ac = new AbortController(),
    to = setTimeout(() => ac.abort(), 10000);
  try {
    const r = await fetch(IZCI_URL + '?oku=' + anahtar + '&son=' + Math.round(son || Date.now()), {
      cache: 'no-store',
      signal: ac.signal
    });
    if (!r.ok) throw new Error('izci ' + r.status);
    const j = await r.json();
    K.hata = 0;
    const t = j && j.lat != null ? new Date(j.t).getTime() : 0,
      lat = j ? +j.lat : NaN,
      lon = j ? +j.lon : NaN;
    if (t > 0 && isFinite(lat) && isFinite(lon)) {
      const surer = t === K.t && K.ayni && K.okT - once < 3 * 60000;
      if (t >= K.t)
        Object.assign(K, {
          t,
          lat,
          lon,
          sp: +j.hiz > 0 ? +j.hiz : 0,
          acc: +j.dogruluk > 0 ? +j.dogruluk : null,
          ayni: surer ? K.ayni : K.okT
        });
      K.bos = 0;
      if (IZ.kisi && anahtar === IZ.kisi.anahtar) izciGeldi(anahtar);
    } else if (!K.t) K.bos = 1;
    return j;
  } catch (_) {
    K.hata = 1;
    K.ayni = 0;
    return null;
  } finally {
    clearTimeout(to);
    K.yuk = 0;
  }
}
// Ek anahtar (takipte kişinin kendi, izlerken yayındaki) okunsun mu: hiç konumu olmayan anahtar en çok 3 dakikada bir okunur
function izciSira(a) {
  const K = IA.K[a];
  return !K || (!K.yuk && (!K.bos || Date.now() - K.okT > 3 * 60000));
}
// Sunucunun arka plan konumunda ölçtüğü havayı (daha yeniyse) hava kartına alır
function havaSunucu(hv) {
  try {
    if (!hv || !hv.om || typeof hv.om !== 'object' || !R.length) return;
    // sunucunun gönderdiği yalnız bilinen alanlarıyla alınır: sayılar sayıya çevrilir, ad bu telefonun yazısıdır (R3b-15)
    const sayi = v => (v != null && v !== '' && isFinite(+v) ? +v : undefined),
      t = sayi(hv.t),
      lat = sayi(hv.lat),
      lon = sayi(hv.lon),
      om = hv.om;
    if (t == null || lat == null || lon == null) return;
    if (HAVA && HAVA.t >= t) return;
    if (Date.now() - t > 20 * 60000) return;
    const l0 = {
      ad: HAVA && HAVA.l[0] && typeof HAVA.l[0].ad === 'string' ? HAVA.l[0].ad : 'Bulunulan yer',
      c: sayi(om.c),
      t: sayi(om.t),
      y: sayi(om.y) || 0,
      kar: sayi(om.kar) || 0,
      g: sayi(om.g),
      r: sayi(om.r) || 0
    };
    HAVA = { t, ll: [lat, lon], l: [l0].concat(HAVA ? HAVA.l.slice(1) : []) };
    if (hv.met && typeof hv.met === 'object') {
      const ml = Array.isArray(hv.met_ll) ? hv.met_ll.map(sayi) : [];
      MET.m = hv.met;
      MET.t = sayi(hv.met_t) || 0;
      MET.ll = ml.length === 2 && ml[0] != null && ml[1] != null ? ml : [lat, lon];
    }
    havaCiz();
    metarEkle([lat, lon]).catch(() => {});
  } catch (e) {}
}
// Arka plan izleyicisini bu kurulumun kanalına bağlar (sunucu, gelen konumu kanala yazar)
async function izciBagla() {
  if (IZ.bg || (typeof DENEME !== 'undefined' && DENEME)) return;
  IZ.bg = 1;
  try {
    const k = await pushKimlik();
    if (!k) {
      IZ.bg = 0;
      return;
    }
    const r = await fetch(IZCI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bagla: 1, kanal: k.kanal, jeton: k.jeton })
    });
    const o = await r.json();
    if (!o.bagli) IZ.bg = 0;
  } catch (e) {
    IZ.bg = 0;
  }
}
/* Kurulumun (ortak) kimliğiyle gelen iz bu telefonun mu? Dünkü yürütücünün telefonunda kurulmuş olabilir: o varış yerindeyken bugünkü intikalin
   bütün noktaları "geçildi" oluyor, varış yazılıyordu (v259). Kişisel kimliğe bir kez konum geldiyse hiç kullanılmaz; gelmediyse iz bir kez
   bizimle aynı anda (3 dk) 1 km içinde görülmüş olmalıdır (IZ.ortak: en son buluşulan yer; intikal başına). Görüldükten sonra aradaki sürede
   gidilebilecek yerde olması yeter, 3 dakika konum gelmese de sürer (v259'da konvoyun izi o zaman bir daha alınmıyordu). Bilinen en yeni
   yerlerimizden bakılır: iz orada başka yerdeyse ya da biz 2 km giderken sustuysa bizim değil, çıkışta yan yana duran telefonundur (v260) */
function izciBenim(o, ek) {
  if (!o || (izAnahtarMi(ek) && izciGeldiMi(ek))) return false;
  izYukle();
  const P = (Array.isArray(o.iz) ? o.iz : []).concat(o.lat != null ? [[o.lat, o.lon, new Date(o.t).getTime()]] : []),
    B = TR.l.slice(-40);
  if (lastFix && lastFixT) B.push([lastFix[0], lastFix[1], lastFixT]);
  B.sort((x, y) => y[2] - x[2]);
  const yakin = b => !!b && !!B[0] && hav(b, B[0]) < 2000,
    bas = watchId != null ? syBasT() : CS.sbGor || 0;
  if (IZ.ortakB !== bas) {
    IZ.ortakB = bas;
    IZ.ortak = null;
  }
  let ref = B[0]; // buraya dek izin de konumu var (başta şimdiki yerimiz)
  for (const b of B) {
    const Y = P.filter(p => Math.abs(b[2] - p[2]) < 3 * 60000).map(p => [hav(b, p), Math.abs(b[2] - p[2]) / 1000]);
    if (!Y.length) continue;
    if (hav(b, ref) >= 2000 || !Y.some(([u, sn]) => u < 1000 + sn * 30)) {
      IZ.ortak = null;
      return false;
    }
    if (IZ.ortak || Y.some(([u]) => u < 1000)) {
      IZ.ortak = b;
      return true;
    }
    ref = b; // gidilebilecek yerde ama bizim olduğu belli değil: daha önceki yerlerimize bakılır
  }
  return yakin(IZ.ortak);
}
// Arka plan konumunun yaşı. Onun saati (t) doğrudur, bu telefonunki yanlış olabilir (170 saatFarki)
function izYas(t) {
  return Date.now() + saatFarki() - t;
}
/* Bu telefonun arka plandan bilinen son yeri { t, ll }. Kayıtta da durur (it_izci.k): iPhone, arkada kalan uygulamayı kapatıp her açılışta
   baştan yüklüyor; iki saniye bakılıp kilitlenince de bilinsin */
function izciBen(b) {
  if (b !== undefined) {
    IZ.ben = b;
    const o = izciKayit(),
      k = b && [b.t, +b.ll[0].toFixed(5), +b.ll[1].toFixed(5)];
    if (k ? !o.k || Math.abs(k[0] - o.k[0]) > 60000 : o.k) {
      o.k = k || undefined;
      store.set('it_izci', o);
    }
  } else if (IZ.ben === undefined) {
    const k = izciKayit().k;
    IZ.ben = Array.isArray(k) && k.every(Number.isFinite) ? { t: k[0], ll: [k[1], k[2]] } : null;
  }
  return IZ.ben;
}
/* Telefon kilitliyken de konumu gidiyor mu: bu telefonun arka plan konumu son çeyrek saatte geldi (giderken Traccar en çok 3 dakikada bir yazar,
   buradan 5 dakikada bir okunur). Uzun süre yerinde duran telefonda Traccar uyur: son konumu (en çok bir gün önce) telefonun şimdiki
   yerindeyse o da çalışıyor sayılır. Uygulama az önce açıldı, daha okunmadıysa bilinmez: son bir günde geldiyse çalışıyor sayılır. Gidiyorsa
   kilitlenince konvoya "konum duraklatıldı" denmez (390) */
function izciCalisiyor() {
  const b = izciBen(),
    yas = b ? izYas(b.t) : Infinity;
  return yas < 15 * 60000 || (yas < 24 * 3600e3 && (!IZ.okT || (!!lastFix && hav(b.ll, lastFix) < 500)));
}
/* "Yola çık"a araç çıkıştan ayrıldıktan sonra basıldıysa oraya dek gidilen yol yalnız arka plan izindedir: intikal başına bir kez, basılan
   andan 4 saat öncesine dek okunur ve bu intikale ait kısmı (393 syOnceki) ize katılır; hareket saati ondan yazılır (v260). it_izci.b:
   öncesine bakılmış intikalin başlangıcı */
async function izciOncesi(a) {
  const b = syBasT();
  if (!b || IZ.b === b || CS.cikisBak || CIKIS.is) return; // çıkışın yeri daha belli değil (392)
  const gerek = izciKayit().b !== b && syOncesiGerek(b);
  if (gerek == null) return; // daha konum yok
  if (gerek) {
    const P = await izciAra(a, b - 4 * 3600e3, b);
    if (!P || syBasT() !== b) return; // çekim yoksa sonraki okumada yeniden bakılır
    const Q = syOnceki(P, b);
    if (Q.length) izBirlestir(Q);
  }
  IZ.b = b;
  const o = izciKayit();
  if (o.b === b) return;
  o.b = b;
  store.set('it_izci', o);
}
// a anahtarının bas–bit arasındaki izi, sayfa sayfa (sunucu bir okumada en çok 800 nokta verir); çekim yoksa null
async function izciAra(a, bas, bit) {
  const P = [];
  for (let s = bas, n = 0; n < 12; n++) {
    const j = await izciGetir(a, s);
    if (!j || !Array.isArray(j.iz)) return null;
    P.push(...j.iz);
    const t = j.iz.length < 800 ? bit : j.iz.reduce((x, p) => Math.max(x, p[2]), s);
    if (t >= bit || t <= s) break;
    s = t;
  }
  return P;
}
/* Takip başka telefondan (yayını o) alınıyor (392): onun telefonu kilitliyken gidilen yol yalnız onun arka plan izindedir; ize katılır, hareket ve
   geçiş saatleri ondan yazılır (v260: üç saat önce geçilen noktalar devralma saatiyle yazılıyordu). En çok 5 sn beklenir */
async function izciDevral(o) {
  if (!izAnahtarMi(o.ia) || !(+o.sb > 0)) return;
  const y = yon,
    an = Date.now(),
    is = izciAra(o.ia, Math.max(+o.sb - 10 * 60000, an - 72 * 3600e3), an).then(P => {
      if (P && P.length && yon === y) izBirlestir(P.filter(p => p[2] <= Date.now() + 60000));
    });
  await Promise.race([is, new Promise(r => setTimeout(r, 5000))]);
}
// Arka plan konumunu okur. Süren okuma varsa onun sonucu beklenir; eskiyse (telefon kilitlenirken yarım kaldı) yenisi başlar
function izciOku() {
  const an = Date.now();
  if (IZ.is && an - IZ.isT < 10000) return IZ.is;
  IZ.isT = an;
  const is = izciOkuIc().finally(() => IZ.is === is && (IZ.is = null));
  return (IZ.is = is);
}
/* İz birleştirilir; takip telefonunun kendi konumu bayatsa konum takibe verilir, izleyen telefonda canlı yayın gelmiyorsa konvoyun yeri
   buradan güncellenir. Takip telefonunda hesabın kendi kimliği, izleyen telefonda yayındaki kişisel anahtar (ia) okunur; kurulumun kimliği
   yalnız o yokken (izciBenim) kullanılır, sunucunun ölçtüğü hava yine ondan gelir. */
async function izciOkuIc() {
  const bas = Date.now();
  let ok = 1; // iz okundu (ya da okunacak iz yok); 0: çekim yok
  try {
    // izleme yeni açıldı: konvoyun izinin kimden okunacağını ilk yayın bildirir (090 uzakYas). Önceki izlemeninki ya da ortak kimlikteki başka
    // telefonun yolu konvoyun geçilen yolu oluyordu
    if (watchId == null && !CS.izleOk) return;
    const z = await izciKimlik();
    if (!z) return;
    const ek = watchId != null ? await izciKisiAnahtar() : CS.izle ? CS.uzakIa : '',
      A = [z.anahtar];
    if (izAnahtarMi(ek) && ek !== z.anahtar && izciSira(ek)) A.push(ek);
    // izlerken konvoyun izi intikalin başından (en çok 72 saat: dün yola çıkan, geceyi yolda geçiren konvoyun izi 6 saat öncesinden alınıyordu):
    // yürütenin önceki yolculuğu "geçilen yol" diye çizilmez
    const son =
        watchId != null ? IZ.son || izciBas() : Math.max(IZ.son || bas - (CS.sbGor ? 72 : 6) * 3600e3, (CS.sbGor || 0) - 10 * 60000),
      J = await Promise.all(A.map(a => izciGetir(a, son)));
    ok = J.every(Boolean);
    if (J[0] && J[0].lat != null) izciBagla();
    // izleyen: yürütenin kişisel kimliğine hiç konum gelmediyse (Traccar'ı eski, ortak kimlikle kurulu) ortak iz konvoyunkiyle örtüşünce alınır
    const yayin = watchId != null || !!CS.yayinT, // izlenen kanal boşsa (hiç yayın yok) yalnız aracın yeri alınır, yolu alınmaz
      ortak = watchId != null ? izciBenim(J[0], ek) : (!izAnahtarMi(ek) || !!(IA.K[ek] && IA.K[ek].bos)) && (!yayin || izciBenim(J[0], ''));
    let j = null,
      ja = '',
      tj = 0;
    J.forEach((x, i) => {
      if (!x) return;
      if (x.hava) havaSunucu(x.hava);
      if (!i && !ortak) return;
      const tx = x.lat != null ? new Date(x.t).getTime() : 0;
      if (tx > tj) {
        tj = tx;
        j = x;
        ja = A[i];
      }
    });
    izciDurYaz();
    if (ok) IZ.okT = bas;
    if (!j) {
      if (watchId != null && ok) izciBen(null); // iz yok ya da başkasının
      return;
    }
    if (watchId != null) {
      izciBen({ t: tj, ll: [j.lat, j.lon] });
      await izciOncesi(ja);
    }
    /* sunucu bir okumada en çok 800 nokta verir (≈1,5 saatlik yol): telefon saatlerce kilitli kaldıysa kalan sayfalar da hemen okunur;
       geçiş saatleri ve gidilen yol izden yazılır (393) */
    for (let L_ = yayin ? j.iz : null, s = 0; Array.isArray(L_) && L_.length; s++) {
      // saati ileride (Traccar telefonunun saati yanlış) nokta alınmaz: IZ.son ileri kayıp sonraki noktaları dışarıda bırakmasın
      const yeni = L_.filter(p => p[2] > IZ.son && p[2] <= Date.now() + 60000);
      if (yeni.length) {
        // varıştan (380) ya da "Durdur"dan sonra gidilen yol intikalin değildir
        const bit = watchId == null && !CS.baskaYol ? bitisAn() || (CS.uzakSon ? CS.satAlT + saatFarki() : 0) : 0;
        izBirlestir(bit ? yeni.filter(p => p[2] <= bit) : yeni);
        IZ.son = yeni.reduce((t, p) => Math.max(t, p[2]), IZ.son);
      }
      if (!yeni.length || L_.length < 800 || s > 10) break;
      const y = await izciGetir(ja, IZ.son);
      L_ = y && y.iz;
    }
    if (j.lat == null || (watchId == null && CS.uzakSon)) return;
    const t = tj;
    IZ.t = t;
    IZ.yer = [j.lat, j.lon];
    const izHiz = hizSeyrek(IZH, [j.lat, j.lon], t, j.dogruluk, j.hiz); /* izleyicinin bildirdiği hız, ancak konum da yol aldıysa geçerli */
    const esik = watchId == null && (CS.uzakArka || (CS.taban && CS.taban.en)) ? 1000 : 30000; // yürütenin telefonu kilitli: yeri buradan gelir
    // izleyende son yer yayındansa onun saati yürütenin telefonundandır, yanlış olabilir: yayının sunucudaki anıyla karşılaştırılır (aşağıda)
    if (lastFixT && (watchId != null || (CS.taban && CS.taban.en)) && t - lastFixT <= esik) return;
    if (watchId != null) {
      /* takibe yalnız zamanı makul konum girer (R3-17): saati ileride ya da 10 dk'dan eski konum, takibin saatini bozar
         (kendi GPS'inin sonraki konumları "geçmişten" gelmiş ve imkânsız sıçrama sayılıp reddedilir); durum satırında görünür */
      if (t > Date.now() + 60000 || Date.now() - t > 10 * 60000) return;
      if (izHiz > 0 && HZT) HZT.gitT = t;
      // onFix şehir içi yedek geçişi (izdenGecisSurekli) de kendisi çağırır
      onFix({ coords: { latitude: j.lat, longitude: j.lon, speed: izHiz, accuracy: j.dogruluk || 30 }, timestamp: t });
    } else if (CS.izle && (!CS.yayinAlT || t - saatFarki() - CS.yerAlT > esik)) izciIzlenen([j.lat, j.lon], t, izHiz, j.dogruluk);
  } catch (e) {
  } finally {
    syIzGeldi(ok, bas); // saatler ve güzergah izden (393)
  }
}
/* Araç dururken Traccar da uyur: sunucudaki bir haftalık kayıtta konumların arası giderken en çok 3 dakika, dururken 8 saate dek uzuyor. Son
   yerinde duran ve arka plan konumu da orada kalan araç susmuş değil duruyordur; kalkınca konumu yeniden gelir (v260). Önceden yakıt ya da
   yemek için duran araç komutanda 5 dakika sonra kırmızı "Konum yok" oluyor, öbür araçlar için "konum gelmiyor" uyarısı çıkıyordu. En çok 6 saat;
   geceye düşüyorsa sabah yola çıkılacak saatin (252 konakOneri) yarım saat (pay) sonrasına dek */
function izUyku(t, sp, pay = 30 * 60000) {
  const s = t + 6 * 3600e3,
    h = new Date(s).getHours();
  return !(sp > 1.5) && Date.now() < (h >= 20 || h < 9 ? Math.max(s, konakOneri(t) + pay) : s);
}
// Konvoydaki öbür araç (480 satırı) duruyor ve telefonu uyuyor mu
function izUyur(o) {
  const K = izAnahtarMi(o.ia) && IA.K[o.ia];
  return !!K && K.t > 0 && izUyku(o.t, o.sp) && hav([K.lat, K.lon], o.ll) < 300;
}
/* Yayını (o) kesilen konvoydan en son kaç ms önce haber alındığı: yürütenin telefonu kilitliyse arka plan konumunun yaşı; araç yolda duruyorsa
   ondan da gelmez, 0 sayılır. yas: yayının yaşı. Araç daha kalkmadıysa, yayın çok eskiyse (izciEnCok), bu telefondakinden başka bir intikalinse
   ya da anahtarı yoksa yayının yaşıdır. En çok 4 sn beklenir (v260) */
async function izciYas(o, yas) {
  if (yas < 5 * 60000 || yas > izciEnCok(o) || !izAnahtarMi(o.ia) || (+o.iid && gzIid() && +o.iid !== gzIid())) return yas;
  await Promise.race([izciGetir(o.ia, Date.now()), new Promise(r => setTimeout(r, 4000))]);
  const K = IA.K[o.ia];
  if (!K || !(K.t > 0)) return yas;
  const kalkti = (Array.isArray(o.g) && o.g.length > 0) || (Array.isArray(o.ll) && hav([K.lat, K.lon], o.ll) > 1500);
  return kalkti ? Math.min(yas, izUyku(K.t, K.sp, 3 * 3600e3) ? 0 : Math.max(0, izYas(K.t))) : yas;
}
/* Yayını (o) gelmeyen konvoy arka plan konumundan en çok ne kadar izlenir: 12 saat; konaklıyorsa planlanan kalkıştan sonra 12 saat, gecesi
   ileride planlıysa (252) 24: sürücü sabah da kilidi açmayabilir */
function izciEnCok(o) {
  const m = konvoyKonagi(o) || CS.gorKon;
  return m ? 12 * 3600e3 + Math.max(0, konakKalkis(m) - o.t) : (ORD.some((_, k) => konakNoktasi(k)) ? 24 : 12) * 3600e3;
}
// İzlenen konvoyun aracı duruyor mu: yeri arka plandan geldi ya da yürütenin telefonu kilitli, arka plan konumu da son yerinde kaldı (başka yerde
// kaldıysa ya da iz boşsa Traccar kapanmıştır: aracın durduğu bilinmez; iz daha okunmadıysa durduğu varsayılır). Konvoy oradan ayrılmışsa
// bilinmez (632 gkAnaSustu); molada durduğu sayılır, takip sorulur (380)
function uzakDurur() {
  return uzakYerinde() && izUyku(CS.taban.al || CS.taban.t, speed) && !(gkAnaSustu() && !yolMola());
}
// Aynısı, ne kadar önce durduğuna bakılmadan
function uzakYerinde() {
  const b = CS.taban;
  if (watchId != null || !CS.izle || !b || speed > 1.5) return false;
  return !!b.en || (!!CS.uzakArka && (IZ.yer ? !!lastFix && hav(IZ.yer, lastFix) < 300 : !IZ.okT));
}
/* İzlenen konvoyun yeri, yürütenin arka plan konumundan (telefonu kilitli). İlerleme iki konum arasında tahminle yürüdüğünden (090) yeni konum
   onu geri de alabilir; geride kalan noktalar geçilmiş, biten mola bitmiş görünür (380). Vardıktan sonra gidilen yol izlenmez (gorAyrildi) */
function izciIzlenen(ll, t, sp, acc) {
  // varışı yazılmış intikalin aracı başka yere gidiyor
  const bit = CS.baskaYol ? 0 : bitisAn();
  if (bit && hav(ll, R[R.length - 1]) > Math.max(1500, yakinM())) return izKes(bit);
  const g = CS.baskaYol ? null : gorAyrildi(ll),
    top = CUM[CUM.length - 1];
  let kabul = !CS.baskaYol,
    off = 0;
  if (g) {
    ll = g.ll;
    t = g.t;
    sp = 0;
  } else if (!CS.baskaYol) izlenenMola(ll, t, sp, acc);
  lastFix = ll;
  lastFixT = t;
  speed = sp;
  if (!CS.baskaYol) {
    const p = g ? top : CS.taban ? CS.taban.p : prog,
      r = projeArac(ll, p);
    off = r.off;
    CS.yanYol = off > 150;
    // p'nin gerisi alınmaz: gidip aynı yoldan dönen güzergahta ilerleme dönüş boyunca geri gidiyordu
    kabul = !!g || (r.off < 3000 ? r.d > p - 500 : r.off < 40000 && r.d > prog);
    prog = g ? r.d : kabul ? Math.max(p, r.d) : p;
    rotaYeriYaz(r, acc);
    if (r.off < 3000) {
      izlenenGecis();
      izlenenVaris();
    }
  }
  CS.taban = { p: prog, t, sp: kabul ? sp : 0, al: Math.min(Date.now(), t - saatFarki()), en: 60, off, ll, hiz: sp };
  izlenenKonak();
  RC.cizgi = '';
  render(false);
  izleGit();
  kmtYaz();
}
/* Okuma aralığı (R3-09): takip telefonunda kendi konumu tazeyken 5 dk, bayatsa 15 sn; izleyen telefonda canlı yayın geliyorsa
   5 dk, gelmiyorsa arka plan konumu son 10 dakikada geldiyse 15 sn, gelmediyse 60 sn. Konvoy konaklarken ve varınca 5 dk. Aralık her saniye yeniden
   sorulur (000 agIsi). v259'da sonraki okumanın anı önceden kuruluyordu: yürütenin telefonu kilitlenince (uzakArka: son yayınında bildirir)
   araç komutanın ekranında 5 dakikaya dek "0 km/sa" ile donup kalıyordu */
function izciAralik() {
  const an = Date.now();
  if (watchId == null && !CS.izleOk) return 0; // ilk yayın bekleniyor (izciOkuIc)
  if (gorVaris() || (watchId == null && !CS.baskaYol && varisVar()) || (konakUykusu() && !CS.gorAy)) return 5 * 60000; // CS.gorAy: kalkış ikinci konumu bekliyor (380)
  // "Yola çık"tan öncesine daha bakılmadıysa (izciOncesi) konum tazeyken de sık okunur
  if (watchId != null) {
    if (!lastFixT || an - lastFixT > 30000 || (IZ.b !== syBasT() && izciCalisiyor())) return 15000;
    // araç, arka planda bilinen son yerinden ayrıldı: Traccar uyandı mı kapandı mı, kilitlenmeden bilinsin
    return izciBen() && izYas(izciBen().t) < 24 * 3600e3 && !izciCalisiyor() ? 60000 : 5 * 60000;
  }
  if (CS.uzakSon || (!CS.uzakArka && CS.yayinAlT && an - CS.yayinAlT < 45000)) return 5 * 60000;
  return IZ.t && izYas(IZ.t) < 10 * 60000 ? 15000 : 60000;
}
/* Takip sürerken arka plan izi nereden okunur: intikal başlangıcının yarım saat öncesinden (en çok 72 saat: konaklamalı intikal), izin
   eksiksiz olduğu bölüm atlanarak (uygulama yolda her açıldığında bütün iz yeniden inmesin) */
function izciBas() {
  const an = Date.now(),
    t0 = Math.max(an - 72 * 3600e3, (+CS.basT || +store.get('it_basT') || an) - 30 * 60000);
  izYukle();
  const L_ = TR.l.filter(p => p[2] >= t0);
  if (!L_.length || L_[0][2] - t0 > 40 * 60000) return t0;
  for (let i = 1; i < L_.length; i++) if (L_[i][2] - L_[i - 1][2] > 120000 && hav(L_[i - 1], L_[i]) > 500) return L_[i - 1][2];
  return L_[L_.length - 1][2];
}
agIsi(() => (watchId != null || CS.izle ? izciAralik() : 0), izciOku);
// Vakti beklenmeden okur: açılışta, uygulama öne gelince, "Yola çık"ta (390)
function izciSimdi(ms) {
  setTimeout(() => !document.hidden && (watchId != null || CS.izle) && izciOku(), ms);
}
izciSimdi(6000);
// ana satır: izlerken konvoyun yayını; takip sürerken başka telefonun devralıp almadığı
agIsi(() => (watchId != null ? 25000 : CS.izle ? 9000 : 0), sbKonumOku);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    izciGizlendi();
    return;
  }
  izciSimdi(800);
  if (watchId != null || CS.izle) setTimeout(() => havaGetir(Date.now() - havaT > 2 * 60000), 3000);
  izciKurBak();
  izciBoslukDoldur();
});
// Traccar'ı verilen kimlikle kendiliğinden ayarlayan bağlantı
const izciBaglanti = id =>
  'org.traccar.client://config?url=' +
  encodeURIComponent(IZCI_URL) +
  '&id=' +
  encodeURIComponent(id) +
  '&interval=20&distance=150&accuracy=high&buffer=true'; // 150 m'de bir: haritada yeterli, telefonun şarjını az yer (v248)
/* Pencerede gösterilen kimlik: hesabın kendi kimliği (hesap yoksa kurulumunki). İntikali yürüten telefonda kurulumun kimliğiyle
   kurulmuş Traccar konum gönderiyorsa (son 24 saatte; kişisel kimliğe hiç gelmemiş) o gösterilir: çalışan kurulum bozulmasın */
async function izciPencereKimlik() {
  const z = await izciKimlik();
  if (!z) return null;
  const k = await izciKisiKimlik();
  if (!k) return z;
  const E = IA.K[z.anahtar];
  if (watchId != null && !izciGeldiMi(k.anahtar) && E && E.t && Date.now() - E.t < 24 * 3600e3) return z;
  return k;
}
// "Kilitliyken konum" penceresini açar: indirme, tek dokunuşla ayarlama ve izlemeyi açma adımları; konum gelince yeşil yazar
async function izciAc() {
  const g = await izciPencereKimlik();
  if (!g) {
    toast('Bu kurulumda arka plan takibi yok; kurulum linkiyle kurulum yapın');
    return;
  }
  const kisisel = !!(IZ.kisi && g.anahtar === IZ.kisi.anahtar);
  // başka hesapta basılmış "indir" ve "ayarla" bu hesabın adımı değildir
  if (IZ.penId && IZ.penId !== g.id) IZ.kurT = IZ.magT = 0;
  IZ.penId = g.id;
  IZ.pen = g.anahtar;
  yaz($('izId'), g.id);
  yaz($('izUrl'), IZCI_URL);
  $('izOto').href = izciBaglanti(g.id);
  gizle($('izMagIos'), !KUR_IOS);
  gizle($('izMagAnd'), KUR_IOS);
  // sunucu tehlikeli hava bildirimini yalnız kurulumun kimliği için gönderir
  gizle($('izHava'), kisisel);
  izciDurYaz();
  pencereAc('ovIzci');
  izciGetir(g.anahtar, Date.now()).then(izciDurYaz);
  if (watchId != null || CS.izle) izciOku();
}
// Penceredeki durum satırı: gösterilen kimliğe gelen son arka plan konumu
function izciDurYaz() {
  const el = $('izciDur'),
    K = IZ.pen && IA.K[IZ.pen];
  if (!el) return;
  const dk = K && K.t ? Math.max(0, Math.round((Date.now() - K.t) / 60000)) : -1,
    iyi = dk >= 0 && dk < 24 * 60,
    geldi = izciGeldiMi(IZ.pen); // daha önce çalışmış: yanıt gelmeden "dört adımı yapın" denmez
  yaz(
    el,
    dk < 0
      ? geldi && !(K && K.bos)
        ? K && K.hata
          ? 'Bağlantı yok; son konum okunamadı.'
          : 'Son konum okunuyor…'
        : IZ.kurT
          ? 'Konum bekleniyor. Traccar açıkken biraz yürüyün ya da bir dakika bekleyin.'
          : 'Henüz konum gelmedi. Aşağıdaki dört adımı yapın.'
      : iyi
        ? 'Çalışıyor. Son konum ' + saatGun(K.t) + ' (' + kdOnce(K.t) + ')'
        : 'Konum gelmiyor; Traccar’da izleme açık mı bakın. Son konum ' + saatGun(K.t)
  );
  const kutu = $('izDurum');
  sinifYaz(kutu, 'olumlu', iyi);
  sinifYaz(kutu, 'bilgi', !iyi);
  // biten adımlar işaretlenir: konum geldiyse hepsi; değilse dokunulanlar
  const n = iyi || (geldi && dk < 0 && !(K && K.bos)) ? 4 : IZ.kurT ? 2 : IZ.magT ? 1 : 0;
  [...$('izAdim').children].forEach((li, i) => sinifYaz(li, 'tamam', i < n));
}
// Pencere açıkken konum gelip gelmediğine 8 sn'de bir bakılır
agIsi(
  () => (IZ.pen && pencereAcikMi('ovIzci') ? 8000 : 0),
  async () => {
    if (!(IA.K[IZ.pen] || {}).yuk) await izciGetir(IZ.pen, Date.now());
    izciDurYaz();
  }
);
['izMagIos', 'izMagAnd'].forEach(id =>
  $(id).addEventListener('click', () => {
    IZ.magT = Date.now();
    izciDurYaz();
  })
);
// "Traccar'ı otomatik ayarla" Traccar'ı açamazsa (yüklü değil) mağaza sayfası açılır
$('izOto').addEventListener('click', () => {
  IZ.kurT = Date.now();
  izciDurYaz();
  izciMagazaYedek();
});

/* ---- Kurulum önerisi: konum paylaşımı (canlı konum, araç ya da intikal takibi) başlayınca, hesabın kimliğine hiç arka plan
   konumu gelmemişse panelin üstünde (#anaYuvaPanel; haritayı örtmez) kart çıkar; taşıt yoldayken çıkmaz, yola çıkınca kalkar.
   "Kur" adım adım pencereyi (izciAc) açar, "Sonra" 3 gün sonra yeniden sorar. Kimliğe ilk konum gelince öneri bir daha çıkmaz,
   menüde "Açık" yazar. Kalıcı kayıt it_izci: {g: {anahtar: ilk konumun görüldüğü an}, s: "Sonra" denince yeniden sorulacağı
   an, y: yol kaydına en son verilen arka plan noktasının anı} ---- */
function izciKayit() {
  const o = store.get('it_izci');
  return o && typeof o === 'object' ? o : {};
}
function izciGeldiMi(a) {
  const g = izciKayit().g;
  return !!(a && g && typeof g === 'object' && g[a]);
}
// Hesabın kimliğine arka plan konumu geldi (izciGetir): kaydedilir, öneri kalkar, menü durumu "Açık" olur
function izciGeldi(a) {
  if (izciGeldiMi(a)) return;
  const o = izciKayit(),
    g = (o.g = o.g && typeof o.g === 'object' ? o.g : {});
  g[a] = Date.now();
  Object.keys(g)
    .sort((x, y) => g[y] - g[x])
    .slice(5)
    .forEach(x => delete g[x]);
  store.set('it_izci', o);
  const oneriVardi = !!$('izTeklif');
  izciTeklifKapat();
  izciMenu();
  if (oneriVardi || IZ.kurT) toast('Kilitliyken konum açıldı: ekran kapalıyken de konumunuz gidiyor');
}
// "Tümü"ndeki "Kilitliyken konum" özelliğinin durumu
function izciMenu() {
  const z = IZ.kisi;
  menuDurum('bIzci', z && izciGeldiMi(z.anahtar) ? true : null);
}
// Bu telefon konum paylaşıyor mu (intikal takibi, canlı konum ya da araç)
function izciEtkin() {
  try {
    return watchId != null || CK.w != null || AR.w != null;
  } catch (_) {
    return false;
  }
}
// Telefon taşıtla yol alıyor mu (paylaşılan konumun hızı yaklaşık 16 km/sa üstü)
function izciYolda() {
  try {
    return (watchId != null && speed > 4.5) || (CK.w != null && CK.sp > 4.5) || (AR.w != null && AR.sp > 4.5);
  } catch (_) {
    return false;
  }
}
/* Paylaşım başlayınca öneri denetlenir; paylaşım bitince öneri kalkar. Taşıt yoldayken öneri görünmez (sürücünün dikkatini
   dağıtmasın, paneldeki yol bilgisinin yerini almasın); telefon bir dakika durunca (mola, trafik) bir kez yeniden denetlenir:
   yoldayken açılan uygulamada da öneri ilk duruşta çıkar. IZ.durT: duruşun başladığı an (0: yolda; -1: bu duruşta bakıldı) */
setInterval(() => {
  const e = izciEtkin();
  if (!e) {
    if (IZ.etkin) izciTeklifKapat();
    IZ.etkin = false;
    IZ.durT = 0;
    return;
  }
  if (izciYolda()) {
    izciTeklifKapat();
    IZ.durT = 0;
  } else if (!IZ.etkin) {
    IZ.durT = -1;
    izciTeklifBak();
  } else if (!IZ.durT) IZ.durT = Date.now();
  else if (IZ.durT > 0 && Date.now() - IZ.durT >= 60000) {
    IZ.durT = -1;
    izciTeklifBak();
  }
  IZ.etkin = true;
}, 3000);
// Öneri gerekli mi: hesap var, kimliğe hiç konum gelmemiş (sunucuya bir kez sorulur), "Sonra" süresi dolmuş
async function izciTeklifBak() {
  if (IZ.bakiyor) return;
  IZ.bakiyor = 1;
  try {
    const z = await izciKisiKimlik();
    if (!z || izciGeldiMi(z.anahtar) || Date.now() < (+izciKayit().s || 0)) return;
    await izciGetir(z.anahtar, Date.now());
    const K = IA.K[z.anahtar];
    // konum geldiyse izciGetir kaydetti; okunamadıysa öneri yok (sonraki paylaşımda yeniden sorulur)
    if (izciGeldiMi(z.anahtar) || !K || K.hata) return;
    // intikali yürüten telefonda kurulumun kimliğiyle kurulmuş Traccar konum gönderiyorsa (son 24 saatte) öneri yok
    if (watchId != null) {
      const e = await izciKimlik();
      if (e && !(IA.K[e.anahtar] && IA.K[e.anahtar].t)) await izciGetir(e.anahtar, Date.now());
      const E = e && IA.K[e.anahtar];
      if (E && E.t && Date.now() - E.t < 24 * 3600e3) return;
    }
    if (izciEtkin() && !izciYolda()) izciTeklifGoster();
  } catch (_) {
  } finally {
    IZ.bakiyor = 0;
  }
}
// Öneri kartı (bir kez kurulur); "Kur"dan sonra alt satır Traccar'da yapılacak tek işi söyler
function izciTeklifGoster() {
  const z = IZ.kisi;
  if (!z) return;
  let el = $('izTeklif');
  if (!el) {
    el = document.createElement('div');
    el.id = 'izTeklif';
    el.className = 'bildiri bilgi izle-teklif';
    el.setAttribute('role', 'status');
    el.innerHTML =
      ik('konum') +
      '<div><b>Telefon kilitliyken de konumunuz gitsin</b><span class="izle-teklif-alt"></span></div>' +
      '<button type="button" class="dugme kucuk ana" data-is="kur">Kur</button>' +
      '<button type="button" class="dugme-ik" data-is="sonra">' +
      ik('kapat', 'ik-20') +
      '<span class="gorunmez">Sonra</span></button>';
    el.addEventListener('click', izciTeklifTik);
    ($('anaYuvaPanel') || $('anaYuvaUst') || document.body).append(el);
  }
  yaz(el.querySelector('.izle-teklif-alt'), IZ.kurT ? "Traccar'da izlemeyi açın" : 'Bir kez kurulur, iki dakika sürer');
}
function izciTeklifKapat() {
  const el = $('izTeklif');
  if (el) el.remove();
}
// Öneri kartındaki dokunuşlar
function izciTeklifTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  if (b.dataset.is === 'sonra') {
    const o = izciKayit();
    o.s = Date.now() + 3 * 24 * 3600e3;
    store.set('it_izci', o);
    izciTeklifKapat();
    return;
  }
  izciAc();
}
// Traccar'ı açan bağlantıdan 2 sn sonra sayfa hâlâ öndeyse Traccar yüklü değildir: telefonun mağazasında Traccar açılır
function izciMagazaYedek() {
  let gitti = false;
  const git = () => (gitti = true),
    O = [
      [window, 'blur'],
      [window, 'pagehide'],
      [document, 'visibilitychange']
    ];
  O.forEach(([h, ad]) => h.addEventListener(ad, git));
  setTimeout(() => {
    O.forEach(([h, ad]) => h.removeEventListener(ad, git));
    if (gitti || document.hidden) return;
    const a = $(KUR_IOS ? 'izMagIos' : 'izMagAnd'),
      url = a && a.href;
    if (!url) return;
    const w = window.open(url, '_blank');
    if (!w) location.href = url;
    else
      try {
        w.opener = null;
      } catch (_) {}
  }, 2000);
}
// "Kur"dan sonra (yarım saat içinde) uygulamaya dönünce ve uygulama açıkken yarım dakikada bir: konum geldi mi
function izciKurBak() {
  const z = IZ.kisi;
  if (!z || !IZ.kurT || Date.now() - IZ.kurT > 30 * 60000 || document.hidden || izciGeldiMi(z.anahtar)) return;
  const K = IA.K[z.anahtar];
  if (!K || !K.yuk) izciGetir(z.anahtar, Date.now());
}
setInterval(izciKurBak, 30000);

/* ---- Komutan ekranı (480 araclarOku): satırı 60 sn'den eski kişi ve araçların arka plan konumu ----
   Satırında okuma anahtarı (ia) olan kişi/araç için arka plan konumu okunur; satırdan yeniyse araç listesinde (AR.L: işaret,
   Konvoy durumu, Harekât Merkezi, ayrıntı, izleme linki kartı) satırın yerine o kullanılır ve "_ia" ile işaretlenir. */
const IZ_BAYAT = 60000;
// Satırın kullanılacak arka plan konumu: satır bayat, konum satırdan yeni ve saati ileride değil; yoksa null
function izArkaKonum(o) {
  if (!o || !izAnahtarMi(o.ia) || Date.now() - (+o.t || 0) <= IZ_BAYAT) return null;
  const K = IA.K[o.ia];
  return K && K.t > (+o.t || 0) && K.t <= Date.now() + 2 * 60000 ? K : null;
}
// Satırın arka plan konumuyla birleşmiş kopyası (yön yeniden hesaplanır, eski duruş başlangıcı alınmaz); konum yoksa satırın kendisi
function izArkaKat(o) {
  const K = izArkaKonum(o);
  return K ? Object.assign({}, o, { ll: [K.lat, K.lon], t: K.t, sp: K.sp || 0, acc: K.acc, hd: null, dur0: 0, _ia: 1 }) : o;
}
/* Listede kalan en eski konumun anı: 6 saat öncesi. Konvoy konaklarken (252) telefonlar uyur; araçlar planlanan kalkıştan 3 saat sonrasına dek
   listede durur ki sabah eksik araç fark edilsin */
function izArkaSinir() {
  const s = Date.now() - 6 * 3600e3,
    k = konakSon(3 * 3600e3);
  return k ? Math.min(s, k.ts - 3600e3) : s;
}
/* Araç listesi: satırlar arka plan konumlarıyla birleşir; süre sınırı ikisinin yenisinden ölçülür. Bu intikal kurulmadan (iid; planı yoksa
   hareketinden 2 saat) önce yazılmış satır önceki intikalindir: sabah gelen araçlar öğleden sonraki konvoyda "konum yok" diye
   görünüyordu (v259) */
function izArkaListe(H) {
  const s = izArkaSinir(),
    c = hareketK(),
    // saati ileri bir telefonda kurulmuş intikalin kimliği gelecektedir: araçların hepsi listeden düşmesin
    ilk = gzIid() && gzIid() < Date.now() ? gzIid() - 60000 : c ? c.ts - 2 * 3600e3 : 0;
  return (H || []).map(izArkaKat).filter(o => o.t > s && (o.t > ilk || o.tur === 'kisi' || o.tur === 'bagimsiz'));
}
// Okuma aralığı: konum satırdan yeni ve tazeyse 30 sn; eski ya da satırdan geride 2 dk; hiç konum yoksa 3 dk; hata 1 dk
function izArkaAralik(K, o) {
  if (K.hata) return 60000;
  if (K.bos) return 3 * 60000;
  return K.t > (+o.t || 0) && Date.now() - K.t < 10 * 60000 ? 30000 : 2 * 60000;
}
// Bayat satırların arka plan konumunu okur (sayfa görünürken; aynı anda en çok 3 okuma, en uzun süredir okunmayan önce)
function izArkaOku(H) {
  IA.H = H;
  if (document.hidden) return;
  const an = Date.now();
  const aday = (H || [])
    .filter(o => {
      if (!izAnahtarMi(o.ia) || an - (+o.t || 0) <= IZ_BAYAT) return false;
      const K = IA.K[o.ia];
      // ilk okuma bir günlük satıra dek; sonra satırın ya da arka planın konumu listede kalacak kadar yeni olmalı
      if (!K) return an - (+o.t || 0) < 24 * 3600e3;
      if (K.yuk || an - K.okT < izArkaAralik(K, o)) return false;
      return Math.max(+o.t || 0, K.t || 0) > izArkaSinir();
    })
    .sort((a, b) => ((IA.K[a.ia] || {}).okT || 0) - ((IA.K[b.ia] || {}).okT || 0));
  aday.slice(0, Math.max(0, 3 - IA.yuk)).forEach(o => izArkaGetir(o.ia));
}
async function izArkaGetir(a) {
  const t0 = (IA.K[a] && IA.K[a].t) || 0;
  IA.yuk++;
  try {
    await izciGetir(a, Date.now());
  } finally {
    IA.yuk--;
  }
  // yeni konum geldiyse liste hemen yeniden kurulur (araçlar okunuyorsa okuma bitince o kurar)
  const K = IA.K[a];
  if (K && K.t > t0 && IA.H && !AR.yuk) {
    AR.L = izArkaListe(IA.H);
    aracCiz();
  }
}
/* Hiç okunmamış anahtarların ilk okuması (480 araclarOku, liste kurulmadan önce; en çok 3 sn beklenir): uygulama açılınca
   satırı çoktan bayatlamış kişi önce eski konumuyla ve "konum gelmiyor" uyarısıyla görünmesin. İlk okuma anahtar başına
   bir kezdir; sonrakiler izArkaOku'nun aralığıyla */
async function izArkaIlk(H) {
  if (document.hidden) return;
  const an = Date.now(),
    A = [
      ...new Set(
        (H || [])
          .filter(o => izAnahtarMi(o.ia) && !IA.K[o.ia] && an - (+o.t || 0) > IZ_BAYAT && an - (+o.t || 0) < 24 * 3600e3)
          .map(o => o.ia)
      )
    ].slice(0, 8);
  if (!A.length) return;
  let zt = 0;
  await Promise.race([Promise.all(A.map(a => izciGetir(a, an))), new Promise(r => (zt = setTimeout(r, 3000)))]);
  clearTimeout(zt);
}
// Arka plan konumundan gelen kaydın kısa notu (Konvoy durumu, işaret): "Son konum (arka plan): saat 14.05 · 3 dk önce"
function izArkaYazi(o) {
  return o && o._ia ? 'Son konum (arka plan): saat ' + hm(o.t) + ' · ' + kdOnce(o.t) : '';
}

/* ---- Yol kaydının boşluğu: konum alınırken (paylaşım ya da haritanın GPS kipi) uygulama arka plana geçince son kendi konumunun
   anı saklanır (it_izGiz: {t}); geri gelince (ya da uygulama yeniden açılınca) o andan sonraki arka plan izinin bütün noktaları
   yol kaydına zaman sırasıyla verilir: yolKaydiEkle([enlem, boylam], an, null, null) (iz noktasında doğruluk ve hız yok). Yol
   kaydı işlevi yoksa, hesabın kimliğine hiç arka plan konumu gelmemişse ya da boşluk 2 dakikadan kısaysa okunmaz. ---- */
function izciGizlendi() {
  try {
    const T = [];
    if (watchId != null) T.push(lastFixT);
    if (CK.w != null) T.push(CK.t);
    if (AR.w != null) T.push(AR.ft);
    if (GM.w != null) T.push(GM.t);
    const t = Math.max(0, ...T.map(x => +x || 0));
    if (!t) return; // konum alınmıyordu
    /* önceki boşluktan yol kaydına verilmiş son arka plan noktası (it_izci.y) daha yeniyse boşluk ondan başlar; önceki boşluk
       doldurulamadıysa (çekim yoktu) onun başı korunur */
    const yeni = Math.max(t, +izciKayit().y || 0),
      eski = store.get('it_izGiz');
    store.set('it_izGiz', { t: eski && eski.t > 0 && eski.t < yeni ? eski.t : yeni });
  } catch (_) {}
}
async function izciBoslukDoldur() {
  const g = store.get('it_izGiz');
  if (!g || !(g.t > 0) || IZ.dolduruyor || document.hidden) return;
  // yol kaydı işlevi (285, işlev bildirimi: pencerede de görünür) yoksa ya da boşluk kısaysa (yol kaydı onu sürekli sayar) okunmaz
  const ekle = window.yolKaydiEkle;
  if (typeof ekle !== 'function' || Date.now() - g.t < 2 * 60000) {
    store.del('it_izGiz');
    return;
  }
  IZ.dolduruyor = 1;
  let son = g.t;
  try {
    const z = await izciKisiKimlik();
    if (!z || !izciGeldiMi(z.anahtar)) {
      store.del('it_izGiz');
      return;
    }
    // sunucu bir okumada en çok 800 nokta verir: kalanı sonraki sayfadadır
    for (let s = 0; s < 5; s++) {
      const j = await izciGetir(z.anahtar, son);
      if (!j || !Array.isArray(j.iz)) {
        store.set('it_izGiz', { t: son }); // okunamadı: kalan boşluk sonra, verilen son noktadan yeniden denenir
        return;
      }
      const P = j.iz
        .filter(p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]) && p[2] > son && p[2] <= Date.now() + 60000)
        .sort((a, b) => a[2] - b[2]);
      for (const p of P) {
        try {
          ekle([+p[0], +p[1]], +p[2], null, null);
        } catch (_) {}
        son = +p[2];
      }
      if (j.iz.length < 800) break;
    }
    store.del('it_izGiz');
  } catch (_) {
  } finally {
    IZ.dolduruyor = 0;
    // yol kaydına verilen son noktanın anı saklanır: sonraki boşluk ondan başlar, aynı nokta iki kez verilmez
    if (son > g.t) {
      const o = izciKayit();
      o.y = son;
      store.set('it_izci', o);
    }
  }
}
// Açılışta: menü durumu; uygulama arka plandayken kapandıysa yol kaydının boşluğu
setTimeout(async () => {
  try {
    await izciKisiKimlik();
  } catch (_) {}
  izciMenu();
  izciBoslukDoldur();
}, 6000);
// Metni panoya kopyalar
async function kopya(t) {
  try {
    await navigator.clipboard.writeText(t);
    toast('Kopyalandı');
  } catch (e) {
    toast('Basılı tutup kopyalayın');
  }
}
$('bIzci').onclick = izciAc;
$('izIdK').onclick = () => kopya($('izId').textContent);
$('izUrlK').onclick = () => kopya($('izUrl').textContent);
/* Açılışta hesap denetimi: hesapsız telefonda hesap penceresi BİR KEZ açılır; oturumu düşmüş hesapta bir kez yeniden giriş
   istenir. Açık pencere ya da menü varken açılmaz (hesapAc öbür pencereleri kapatır): kapanınca yeniden bakılır. Kullanıcı hesap
   penceresini kapatırsa yeniden açılmaz; menüdeki hesap satırından açılır (mesaj alanı İstek 5) */
function hesapIlk() {
  clearTimeout(CS.hesapIlkT);
  if (!(CFG && CFG.c) || iosKurulum()) return;
  const h = store.get('it_hesap'),
    hesapsiz = !h || !h.c;
  if (hesapsiz ? CS.hesapSoruldu : store.get('it_oturum') || CS.oturumSoruldu) return;
  const ck = $('cekmece');
  if (document.querySelector('.ov.open') || (ck && ck.classList.contains('acik'))) {
    CS.hesapIlkT = setTimeout(hesapIlk, 4000);
    return;
  }
  if (hesapsiz) {
    CS.hesapSoruldu = 1;
    hesapAc();
  } else hesapYenidenGiris('Güvenlik güncellemesi: şifrenizi bir kez girip Giriş yap’a basın.');
}
setTimeout(hesapIlk, 1500);
document.addEventListener('pencere:kapandi', () => setTimeout(hesapIlk, 400));
// Yeni izleme, öncekinin (ya da bu telefonun kendi takibinin) kalıntısıyla başlamaz: ilk yayın yeniden işlenir, iz baştan okunur
function izlemeTemiz() {
  Object.assign(CS, { izleOk: 0, uzakIa: '', uzakArka: false, uzakSon: false, uzakKim: '', yerKim: '', gorKim: '', arkaSb: 0 });
  CS.taban = CS.uzakKK = CS.gorMola = CS.gorAn = CS.gorKon = null;
  CS.gorAy = CS.gorVar = CS.gorTazeT = 0;
  CS.yayinT = CS.satAlT = CS.yerAlT = CS.yayinAlT = CS.yayinGelT = 0;
  IZ.son = IZ.t = IZ.okT = 0;
  IZ.yer = null;
}
// Komutan (uzaktan izleme) kipini kapatır
function izlemeDurdur() {
  if (!(prog > 0)) izleIzYaz(0); // hiç ilerleme görülmedi (080)
  document.body.classList.remove('komutan');
  gizle($('kmt'), true);
  $('bMenu').before($('bIzle'));
  if (CS.es) {
    CS.es.close();
    CS.es = null;
  }
  CS.izle = false;
  CS.baskaYol = 0;
  store.set('it_izle', 0);
  store.del('it_izleOto');
  store.del('it_izleAc');
  izleDugmeYaz(false);
  if (watchId == null) $('gps').className = 'dot';
}
