// ===== Çıkış noktası (YÇN) bulunulan yerdir (v247) =====
/* YÇN, intikale başlanan yerdir. Hazır güzergahın çıkışı başka yerde kalmışsa (önceki intikalin çıkışı, aramadan seçilen ilçe
   merkezi) güzergahın ilk noktası bulunulan yere taşınır ve bütün telefonlara gider:
   - "Yola çık"ta kendiliğinden (390 startStop → cikisHazirla): plandaki çıkışa 5 km'den yakında sorulmaz, daha uzakta bir kez
     sorulur; bulunulan yer varış noktasıysa dönüş yönü açılır. Araç güzergahta gidiyorsa ya da bu telefon plandaki çıkıştan
     ayrılalı yol almışsa (geç basılan "Yola çık") plandaki çıkış kalır, geçilen noktaların saati yazılır (390 ilkEslesme, 393).
   - Bilgi notunda (yola çıkmadan): fark varsa notun üstünde "YÇN burası olsun" çıkar.
   - "Güzergahı düzenle"de "YÇN bulunduğum yer olsun", yeni planda "Bulunduğum yerden başla".
   - Yola çıkmadan önce kendiliğinden (cikisOto, v249): YÇN bu telefonun yeriyse telefonla birlikte gelir.
   Başlarken konum yoksa ya da kabaysa plandaki çıkışla başlanır; iyi konum gelince yeniden bakılır (CS.cikisBak, onFix). Hareketi
   yazılmış, başka telefonun yürüttüğü ya da bu kullanıcının düzenleyemediği güzergahın çıkışına dokunulmaz. */
const CIKIS = { yakin: 50, sormadan: 5000, varis: 3000, kaba: 200, kesin: 20, is: 0, hazir: 0, bekler: 0 }; // m · is: taşınıyor · hazir: "Yola çık" sürüyor · bekler: konum bekleniyor (yazı: ana düğmede o yazar)
// Güzergahın çıkışı bu telefondan hâlâ değiştirilebilir mi
function cikisDegisir() {
  try {
    return (
      !ORNEK &&
      PTS.length > 1 &&
      WPD.length > 1 &&
      !gecilen.size &&
      !varisVar() &&
      !arsivMi() &&
      prog < yakinM() &&
      menuSatirAcik('bDuzenle')
    );
  } catch (_) {
    return false;
  }
}
// Telefonun şimdiki yeri ({ll, dog, sp: doğrulanmış hız, ham: telefonun bildirdiği hız}): takipten ya da haritanın GPS kipinden, en
// çok `yas` ms'lik; yoksa null
function cikisAnlik(yas) {
  try {
    if (watchId != null)
      return lastFix && Date.now() - lastFixT < yas ? { ll: lastFix.slice(), dog: Math.round(CS.acc || 0), sp: speed || 0 } : null;
    return GM.ll && !GM.eski && Date.now() - GM.t < yas ? { ll: GM.ll.slice(), dog: GM.dog || 0, sp: GM.sp || 0, ham: GM.ham || 0 } : null;
  } catch (_) {
    return null;
  }
}
// Bu telefon plandaki çıkıştan ayrılıp yol almış mı (yol kaydı 285: dönem orada başlamış, 3 km'den çok gidilmiş, arada durulmamış, yakındaki
// toplanma yerinde beklenmemiş 395)
const cikistanAyrildi = () => !onIzTopladi() && ykAyrildi(noktaYeri(0), 3000) > 0;
// YÇN ile konum arasında hoş görülen fark (m). Kaba konumla konan çıkış, daha kesin konum gelince tam yerine oturur (iğne mavi noktanın
// yanında kalmasın); kesin konumla ya da elle konan çıkış GPS oynadıkça yer değiştirmesin diye 50 m
function cikisPay(k) {
  const e = ycnKayit(),
    dog = k.dog || 0;
  return Math.max(e.k === 'ben' && !(e.dog <= CIKIS.kesin) && !(dog > e.dog * 0.6) ? 10 : CIKIS.yakin, dog);
}
/* Bulunulan yere göre çıkış kararı ({is, d: plandaki çıkışa uzaklık (m), dn: varışa uzaklık, geride: arkada kalan ara nokta sayısı}):
   'kal' plandaki çıkış doğru · 'tasi' YÇN buraya · 'sor' uzak, önce sorulur · 'donus' varış noktasındayız, dönüş yönü.
   Çıkıştan bu telefonla ayrılıp varışa yaklaşmış araç dönüyor değildir, düğmeye geç basılmıştır (v259: varışa 2 km kala basınca varış
   siliniyor, sormadan dönüş yönü açılıyordu) */
function cikisKarar(k) {
  const n = last(),
    d = hav(k.ll, noktaYeri(0)),
    dn = hav(k.ll, noktaYeri(n));
  if (d <= cikisPay(k)) return { is: 'kal', d, geride: 0 };
  // hızlı konvoy, telefon yeni açıldığı için eski bir konumla kuruldu (310): araç basıldığından beri buraya gelmiş olamaz, basılan yer burasıdır
  const eski = CS.cikisEski > 0 && d > ((Date.now() - CS.cikisEski) / 1000) * 45 + 300,
    r = projeSurekli(k.ll, 0);
  if (!eski) {
    if (dn < CIKIS.varis && dn * 3 < d && !(dn > 500 && cikistanAyrildi())) return { is: 'donus', d, dn, geride: 0 };
    // çıkıştan bu telefonla ayrılınmış: hangi yolda olursa olsun çıkış doğrudur, güzergah gidilen yola uyarlanır (393)
    if (cikistanAyrildi()) return { is: 'kal', d, geride: 0 };
    if (r.off < 500 && r.d > 500 && (k.sp > 4 || k.ham > 6)) return { is: 'kal', d, geride: 0 };
  }
  // güzergahın üstündeyse arkada kalan ara noktalar güzergahtan çıkar (yol geri dönmesin)
  let geride = 0;
  if (r.off < 3000) while (geride + 1 < n && WPD[geride + 1] < r.d - 500) geride++;
  return { is: eski || d <= CIKIS.sormadan ? 'tasi' : 'sor', d, geride };
}
// ll, m'nin ([enlem, boylam, yarıçap]: bir adın ait olduğu yer) içinde mi; m yoksa bugünkü çıkışa göre (d) 1,5 km
const yerIcinde = (m, ll, d) => (m ? hav(m, ll) <= m[2] : d < 1500);
// Yeni çıkışın adı: adının ait olduğu yerin içinde taşınıyorsa eski ad kalır; değilse bulunulan yerleşim (en çok 4 sn beklenir), yoksa ilçe
async function cikisAdi(ll, d) {
  const eski = String(PTS[ORD[0]][2] || '').trim();
  if (yerIcinde(ycnKayit().m, ll, d) && eski && !NOKTA_GENEL.test(eski)) return eski;
  let a = '';
  try {
    const y = await Promise.race([yerAdiBul(ll), new Promise(r => setTimeout(r, 4000, null))]);
    if (y && !/^Konum /.test(y.kisa)) a = y.kisa;
  } catch (_) {}
  a = a || ilceAdi(ll) || 'Çıkış noktası';
  // iki uç aynı adı taşımasın (başlık "A – A İntikali" olmasın): köyün, mahallenin adı
  try {
    if (araKucuk(a) === araKucuk(ad(last()))) a = (await yerAdiYerel(ll, 15, true)) || a;
  } catch (_) {}
  return a.slice(0, 80);
}
// Çıkış noktasını verilen konuma (k: {ll, dog}) taşır, kaydeder, bütün telefonlara gönderir. P: düzenleyicinin taslağı (yoksa güncel güzergah);
// adP: önceden başlatılmış ad araması (yoksa burada aranır) · oto: yola çıkmadan kendiliğinden (adı değişmiyorsa bildirilmez) · sabit: harita
// bütün güzergaha uzaklaşmaz ("Yola çık"ta sürüş görünümü hemen ardından gelir)
async function cikisTasi(k, geride, P, adP, oto, sabit) {
  if (CIKIS.is) return false;
  CIKIS.is = 1;
  try {
    const ll = k.ll,
      d = hav(ll, noktaYeri(0)),
      e = ycnKayit(),
      m = e.m || [...noktaYeri(0), 1500],
      ayniYer = yerIcinde(m, ll, d), // adı ve açıklaması kalır
      don = !ayniYer && e.a && yerIcinde(e.a.m, ll, d) ? e.a : null, // adı elle yazılmış ilk yerine dönüldü: adı ve açıklaması da döner
      yeniAd = don ? don.ad : await (adP || cikisAdi(ll, d));
    P = P || dzKopya();
    const g = yon === 'G',
      i = g ? 0 : P.length - 1,
      p = P[i],
      kayit = {
        k: 'ben',
        dog: Math.round(k.dog || 0),
        m: ayniYer ? m : don ? don.m : [+ll[0], +ll[1], 1500],
        a: e.a || (ayniYer ? undefined : { ad: String(p[2] || ''), ac: String(p[3] || ''), m }),
        h: oto ? e.h : undefined // elle "YÇN burası" denince eski "Hayır" geçersiz
      };
    p[2] = yeniAd;
    if (don) p[3] = don.ac;
    else if (!ayniYer) p[3] = ''; // birlik/açıklama eski yerindi
    p[4] = +(+ll[0]).toFixed(5);
    p[5] = +(+ll[1]).toFixed(5);
    p._yeniKonum = 1;
    if (geride > 0) {
      P.splice(g ? 1 : P.length - 1 - geride, geride);
      dzKodla(P);
    }
    if (!(await dzKaydet(P, { sessiz: 1, sabit: sabit || (!!oto && d <= CIKIS.sormadan), oto }))) return false;
    store.set('it_ycn', Object.assign(kayit, { p: noktaYeri(0) }));
    CS.cikisEski = 0;
    if (!oto || !ayniYer) toast('YÇN bulunduğunuz yer yapıldı: ' + ad(0));
    if (pencereAcikMi('ovNot')) notAcHava();
    return true;
  } catch (_) {
    return false;
  } finally {
    CIKIS.is = 0;
  }
}
// Kararı uygular. elle: kullanıcı "YÇN burası olsun" dedi (uzaklık sorulmaz) · oto: yola çıkmadan önce kendiliğinden, ycoIs'in kararı
// (kanal okunamadıysa, kullanıcı başka işe geçtiyse dokunulmaz)
async function cikisUygula(k, elle, oto) {
  const c = oto || cikisKarar(k);
  if (c.is === 'kal' && !elle) return false;
  // ad araması kanalın okunmasıyla birlikte yürür: yavaş ağda başlangıç gecikmesin
  const adP = c.is === 'donus' ? null : cikisAdi(k.ll, c.d);
  const b = elle ? null : await cikisBaskaYurutuyor(oto);
  if (b || (oto && (b === undefined || watchId != null || ycoMesgul()))) return false;
  if (c.is === 'donus' && watchId != null) return false; // takip sürerken yön değişmez (402)
  // kendiliğinden sorulana az önce "Hayır" dendiyse "Yola çık"ta (bir kez) yeniden sorulmaz
  const e = ycnKayit();
  if (c.is !== 'tasi' && !elle && !oto && e.h && Date.now() - (e.ht || 0) < 600000 && hav(e.h, k.ll) < 500) {
    store.set('it_ycn', Object.assign({}, e, { ht: 0 }));
    CS.cikisBak = 0;
    return false;
  }
  const soru = elle
    ? ''
    : c.is === 'sor'
      ? 'Plandaki çıkış noktası (' +
        ad(0) +
        ') ' +
        kmYaz(c.d) +
        ' uzakta. "Evet" derseniz YÇN bulunduğunuz yer olur' +
        (c.geride ? '; arkada kalan ' + c.geride + ' nokta güzergahtan çıkar' : '') +
        '.'
      : c.is === 'donus' && (oto || c.dn > 1000)
        ? (c.dn > 500
            ? 'Varış noktasına (' + ad(last()) + ') ' + kmYaz(c.dn) + ' uzaktasınız'
            : 'Varış noktasındasınız (' + ad(last()) + ')') +
          '. "Evet" derseniz ' +
          (yon === 'G' ? 'dönüş' : 'gidiş') +
          ' yönü açılır ve YÇN bulunduğunuz yer olur.'
        : '';
  if (soru) {
    if (
      !(await onay('Buradan mı çıkıyorsunuz?', soru, {
        evet: 'Evet, YÇN burası',
        hayir: c.is === 'donus' ? 'Hayır' : 'Hayır, plandaki yer'
      }))
    ) {
      CS.cikisBak = 0; // yoldayken kesin konum gelince yeniden sorulmaz (cikisBekle)
      store.set('it_ycn', Object.assign({}, ycnKayit(), { k: 'sec', p: noktaYeri(0), h: k.ll, ht: oto ? Date.now() : 0 }));
      return false;
    }
    if (!cikisDegisir() || (oto && watchId != null)) return false;
    // soru açıkken başka yere gidildiyse "burası" şimdiki yerdir
    const y = cikisAnlik(30000);
    if (y && y.dog <= Math.max(60, k.dog) && hav(y.ll, k.ll) > 300) return cikisUygula(y, true);
  }
  if (c.is === 'donus') {
    yonSec(yon === 'G' ? 'D' : 'G');
    toast((yon === 'G' ? 'Gidiş' : 'Dönüş') + ' yönü açıldı: YÇN bulunduğunuz yer');
    return cikisDegisir() && hav(k.ll, noktaYeri(0)) > cikisPay(k) ? cikisTasi(k, 0, null, null, null, !elle) : true;
  }
  return cikisDegisir() && (!oto || watchId == null) ? cikisTasi(k, c.geride, null, adP, oto, !elle && !oto) : false;
}
// Bu intikali başka bir telefon mu yürütüyor (varmamış, durdurulmamış; son 30 dakikada, hareketi yazılmışsa son 3 saatte yayını var;
// konaklıyorsa planlanan kalkıştan 3 saat sonrasına dek): {o: yayını, s: sunucu satırı}, yoksa null; çekim yoksa ya da kanal 4 sn'de
// okunamadıysa undefined. oto: güzergahın bu hâliyle yola çıkılıp son 12 saatte bitirilmiş intikal de sayılır (notundaki YÇN
// kendiliğinden değişmesin)
async function cikisBaskaYurutuyor(oto) {
  try {
    if (!(CFG && CFG.c)) return null;
    if (navigator.onLine === false) return undefined;
    const s = await Promise.race([sbSatirOku(), new Promise(r => setTimeout(r, 4000))]);
    if (s === undefined) return undefined;
    const o = s ? await coz(s.veri) : null;
    if (!o || kendiYayinimMi(o)) return null;
    const yas = Date.now() + saatFarki() - (s.t || 0),
      gecti = Array.isArray(o.g) && o.g.length;
    if (oto && gecti && (s.t || 0) > (CFG.pv || 0) && yas < 12 * 3600e3) return { o, s };
    if (konvoyVarmis(o) || o.son) {
      GK.yur = null; // takibi kendisi bitirdi: bu telefon alınca aracı yolda kalmış sayılmaz (632)
      return null;
    }
    const suru = yas < (gecti ? 180 : 30) * 60000 || konvoyKonakta(o);
    if (suru) GK.yur = gkYurSatiri(o, Date.now() - yas); // bu telefon alırsa onun aracının son yeri budur
    return suru ? { o, s } : null;
  } catch (_) {
    return null;
  }
}
/* Yoldaki konvoy, başka telefonda "Yola çık"a basılınca sormadan yürütenin elinden alınmaz (v248; önceden takibi 12 sn içinde
   kapanıyordu). Alınırsa ilerlemesi, geçiş saatleri ve not maddeleri de bu telefona geçer. 'yok' | 'al' | 'vazgec' */
const devralOnay = b =>
  onay(
    'Konvoyu başka telefon yürütüyor',
    (b.o.sad || 'Başka bir telefon') +
      ' bu intikali yürütüyor (son konum saat ' +
      hm(b.s.t || b.o.t) +
      '). Takibi bu telefona alırsanız onunki kapanır; ilerleme ve bilgi notu bu telefondan sürer.',
    { evet: 'Bu telefona al', tehlike: true }
  );
async function devralSor() {
  CS.devralBak = CS.alindi = 0;
  const b = await cikisBaskaYurutuyor();
  if (b === undefined) CS.devralBak = 1; // kanal okunamadı: ilk yayından önce bakılır (devralGec)
  if (!b) return 'yok';
  if (!(await (baskaIntikal(b.o) ? yeniKonvoyOnay(b) : devralOnay(b)))) return 'vazgec';
  CS.alindi = Date.now();
  if (baskaIntikal(b.o)) return 'yok';
  await uzakIsle(b.s.veri, b.s.t, 1);
  return 'al';
}
/* Onaylanan devir, bu telefon ilk konumunu alınca olur (CS.alindi: onaylandığı an; 080 yayinla bekler). Konum izni verilmezse yürütenin takibi
   sürer: o hemen kapanıyor, konvoyu iki telefon da yürütmüyordu. Konum geç geldiyse o arada önceki yürütenin yazdıkları da alınır */
async function devralTazele() {
  const t = CS.alindi;
  CS.alindi = 0;
  if (Date.now() - t < 30000) return;
  const b = await cikisBaskaYurutuyor();
  if (b && !baskaIntikal(b.o)) await devralKat(b.o);
}
// Yoldaki konvoyun intikali bu telefondakinden başka mı (kimlikleri bilinen iki ayrı intikal, 150)
const baskaIntikal = o => !!+o.iid && !!gzIid() && +o.iid !== gzIid();
/* Takip, kanal okunamadan başladıysa (çekim yok) ilk yayından önce bakılır (080 yayinla). Konvoyu başka telefon yürütüyorsa sorulur;
   yanıtlanana dek yayın gitmez, onun takibi kapanmaz. "Vazgeç": bu telefon durur ve o konvoyu izler. true: yayın gidebilir */
async function devralGec() {
  if (CIKIS.devSoru) return false;
  CIKIS.devSoru = 1;
  try {
    const b = await cikisBaskaYurutuyor();
    if (b === undefined || watchId == null) return false;
    if (!b || (await (baskaIntikal(b.o) ? yeniKonvoyOnay(b) : devralOnay(b)))) {
      if (b && b.o.sb >= (CS.basT || 0)) store.set('it_basT', (CS.basT = b.o.sb + 1));
      if (b && !baskaIntikal(b.o) && watchId != null) await devralKat(b.o);
      CS.devralBak = 0;
      if (b && !CS.konumVar) CS.alindi = Date.now();
      return watchId != null && !CS.alindi;
    }
    CS.devralBak = 0;
    if (watchId != null) {
      CS.devir = 1; // son konum yazılmaz: kanal öbür telefonundur
      await startStop();
      CS.devir = 0;
    }
    izlemeBaslat(true);
    return false;
  } finally {
    CIKIS.devSoru = 0;
  }
}
/* Geç devralınan takipte önceki yürütenin yayını (o) bu telefondakiyle birleşir: onun geçişleri, molaları ve not maddeleri alınır, bu telefonun
   o arada yazdıkları eklenir; ikisinin de yazdığında onunki kalır (v260: hareket ve geçiş saatleri, komutanın gördüğü not siliniyordu) */
async function devralKat(o) {
  try {
    if (o.y !== yon || !(await gzYayinUyar(o)) || watchId == null) return;
    const E = Array.isArray(o.e) ? o.e : [],
      M = Array.isArray(o.it) ? o.it : [];
    EV = E.concat(EV.filter(e => !E.some(x => x.t === e.t && (e.t === 'mx' ? x.ts === e.ts : x.k === e.k))));
    IT = M.concat(IT.filter(i => !M.some(x => x.id === i.id || (i.key && x.key === i.key))));
    SIL = [...new Set([...SIL, ...(o.sil || [])])];
    (o.g || []).forEach(k => gecilen.add(k));
    maddeTazele();
    saveProg();
    render(false);
  } catch (_) {}
}
// Yeni intikal (hızlı konvoy, plan) yoldaki konvoyunkinin yerine geçecekse sorulur. true: devam
const yeniKonvoyOnay = b =>
  onay(
    'Yolda bir konvoy var',
    (b.o.sad || 'Başka bir telefon') +
      ' şu an bir intikali yürütüyor. Yenisi başlarsa güzergah bütün telefonlarda değişir, onun takibi kapanır ve ilerlemesi silinir.',
    { evet: 'Yine de başlat', tehlike: true }
  );
async function yeniKonvoySor() {
  const b = await cikisBaskaYurutuyor();
  return !b || yeniKonvoyOnay(b);
}
// "Yola çık"tan hemen önce: çıkış bulunulan yere alınır. Konum yoksa ya da çıkış ±60 m'den kaba bir konumla taşınacaksa en çok
// 5 sn daha iyisi beklenir; iyi konum gelmezse plandaki çıkışla başlanır, ilk iyi konumda bakılır. k: çıkışın az önce konduğu konum
// { ll, dog } (310 hizliSonra): konum beklenmez · eski: çıkışı eski bir konumla kuran hızlı konvoyda düğmeye basıldığı an (cikisKarar)
async function cikisHazirla(k, eski) {
  CS.cikisBak = CS.cikisDog = 0;
  CS.cikisEski = eski || 0;
  if (!cikisDegisir() || konumKapaliMi()) return;
  k = k || cikisAnlik(20000);
  if (k && cikisKarar(k).is === 'kal') {
    if (k.dog > CIKIS.kesin) {
      CS.cikisBak = 1;
      CS.cikisDog = k.dog;
    }
    return;
  }
  CIKIS.bekler = 1; // ana düğme "Konum alınıyor…" der (560 anaYolYaz)
  anaYolYaz();
  try {
    if (!k || k.dog > 60) {
      const y = await benimKonum(5000);
      if (y && (!k || y.dog < k.dog)) k = { ll: y.ll, dog: y.dog, sp: k ? k.sp : 0, ham: y.ham || (k && k.ham) || 0 };
    }
    // bina içinde ilk konum yüzlerce metre sapabilir: kesin konum gelene dek (araç kalkmadan) yeniden bakılır (cikisBekle)
    if (!k || k.dog > CIKIS.kesin) CS.cikisBak = 1;
    CS.cikisDog = k && k.dog <= CIKIS.kaba ? k.dog : 0;
    if (k && k.dog <= CIKIS.kaba) await cikisUygula(k);
  } finally {
    CIKIS.bekler = 0;
    anaYolYaz();
  }
}
/* Takip konumsuz ya da kaba konumla başladıysa gelen daha iyi konumda çıkışa bakar; kesin konumla (±30 m) ya da araç kalkınca biter.
   true: çıkış taşınıyor, bu konum ilerlemeye yazılmaz (390 onFix) */
function cikisBekle(ll, dog, t, ham) {
  if (CIKIS.is) return true;
  if (!CS.cikisBak || dog > CIKIS.kaba || Math.abs(Date.now() - t) > 60000) return false;
  const ilk = !CS.cikisDog; // çıkışa daha hiç bakılmadı: araç kalkmış olsa da bakılır (cikisKarar geç basılanı tanır)
  if (!ilk && (speed > 3 || ham > 4)) CS.cikisBak = 0;
  if (!ilk && (!CS.cikisBak || dog > CS.cikisDog * 0.6)) return false;
  if (dog <= CIKIS.kesin) CS.cikisBak = 0;
  CS.cikisDog = dog;
  if (!cikisDegisir()) return false;
  const k = { ll: ll.slice(), dog, sp: speed || 0, ham },
    c = cikisKarar(k);
  if (c.is === 'kal' || c.is === 'donus') return false;
  cikisUygula(k);
  return c.is === 'tasi';
}

// ---- Yola çıkmadan önce: YÇN kendiliğinden bulunulan yer (v249) ----
/* Kullanıcı kuralı: YÇN, bulunulan yerdir; bunun için "Yola çık"a ya da bir düğmeye basmak gerekmez (haritada ve notta YÇN önceki
   intikalin yerinde kalıyordu). Telefon yerinde duruyorken YÇN oraya gelir: haritada kendiliğinden (cikisYer), not açılınca hemen.
   it_ycn, çıkışın bu telefonda nasıl konduğunu tutar: { k, p: çıkışın yeri (bugünküyle uyuşmuyorsa kayıt sayılmaz), m: adının ait olduğu
   yer (yerIcinde), dog: çıkışı koyan konumun doğruluğu (m; 0 elle kondu, yoksa bilinmiyor: cikisPay), a: taşınmadan önceki adı,
   açıklaması ve m'si, h: "Hayır, plandaki yer" denen yer, ht: kendiliğinden sorulana denen "Hayır"ın saati }. k:
     'ben'   bulunulan yer: 5 km'den yakında sorulmadan, uzakta bir kez sorularak taşınır
     'sec'   başka bir yer bilerek seçildi ya da "Hayır" dendi: telefon oraya gelene dek dokunulmaz
     'uzak'  çıkışı başka telefon koydu: dokunulmaz, onu koyan telefon taşır; 12 saat geçince kayıt yok sayılır (o intikal geride kaldı)
     ''      kayıt yok (eski sürümde ya da kurulumla gelen güzergah): yalnız kurucunun telefonunda; 1,5 km'den uzakta sorulur
   Araçla gidildiyse 5 dakika durulmadan taşınmaz (ışıkta beklerken YÇN oraya gelmesin); en sık dakikada bir. */
const YCO = { ll: null, t: 0, arac: 0, bak: 0, sonra: 0, is: 0, z: 0, yazi: '' };
// Aramadan adıyla seçilen yerleşim (140 yerEtiket, 514 yaSonuc): iğnesi merkezdedir, tam yer değildir
const YCN_YERLESIM = /^(Şehir|İl|İlçe|Belde|Kasaba|Köy|Mahalle|Mezra|Mevkii?|Yerleşim)( ·|$)/;
// Bugünkü çıkışın kaydı; yoksa {}
function ycnKayit() {
  const e = store.get('it_ycn');
  try {
    return e && typeof e.k === 'string' && e.p && hav(e.p, noktaYeri(0)) < 10 ? e : {};
  } catch (_) {
    return {};
  }
}
// Çıkış ll'ye kondu (140 dzKaydet, 420 plUygula). k verilmezse telefonun yerine göre: bulunulan yerdeyse (elle konan iğne yerinden
// oynamaz) ya da adıyla seçilen yerin içindeyse (yerleşim 5 km, başka yer 1,5 km) 'ben', değilse 'sec'. eski: yeni seçilmedi, eski
// plandan geldi. dog: çıkışı koyan konumun doğruluğu (m)
function ycnKoy(ll, k, eski, dog) {
  const p = ll.map(Number),
    g = cikisAnlik(120000),
    d = g ? hav(p, g.ll) : Infinity,
    son = store.get('it_sonAra'),
    ara = Array.isArray(son) && son.find(x => x && Array.isArray(x.ll) && hav(x.ll, p) < 10),
    r = ilceAdi(p, 80) || (ara && YCN_YERLESIM.test(ara.alt || '')) ? CIKIS.sormadan : 1500;
  if (!k) {
    if (((ara || r > 1500) && d <= r) || (eski && d <= CIKIS.sormadan)) k = 'ben';
    else if (eski) return store.del('it_ycn');
    else if (d <= Math.max(CIKIS.yakin, Math.min(g ? g.dog : 0, 800))) {
      k = 'ben';
      dog = 0;
    } else k = 'sec';
  }
  store.set('it_ycn', { k, p, m: [...p, r], dog });
}
// Kullanıcı yönü değiştirdi (402 yonSec): yeni çıkışın yakınındaysa oradan çıkıyordur, YÇN telefonla gelir (o çıkışın kaydı varsa kalır)
function ycnYon() {
  const g = cikisAnlik(120000);
  if (g && R.length && !ycnKayit().k && hav(g.ll, noktaYeri(0)) < CIKIS.varis) ycnKoy(noktaYeri(0), 'ben');
}
// Haritanın GPS kipinden her konumda (280): telefonun ne zamandır yerinde durduğunu izler, çıkışa bakar
function cikisYer(ll, dog) {
  const an = Date.now();
  if (!YCO.ll || hav(YCO.ll, ll) > Math.max(25, Math.min(dog, 100))) {
    YCO.ll = ll.slice();
    YCO.t = an;
  }
  if (GM.sp > 4 || GM.ham > 6) YCO.arac = an;
  const y = cikisUzak();
  if (y !== YCO.yazi) {
    YCO.yazi = y;
    if (RC.ilk !== 1) render(false); // "noktadayız" ↔ "12 km uzakta"
  }
  // dururken konum seyrek gelir (000): son konumdan 6 sn sonra bir kez daha bakılır
  clearTimeout(YCO.z);
  YCO.z = setTimeout(() => cikisOto().catch(() => {}), 6200);
  cikisOto().catch(() => {});
  ucKonum(ll, dog); // "Yola çık"a basmadan yola çıkmış mı (395)
}
// Yola çıkmadan önce çıkış noktası bulunulan yerde değilse uzaklığı ("12 km uzakta"); yanındaysa ya da konum yoksa ''
function cikisUzak() {
  if (watchId != null || CS.izle || !R.length) return '';
  const k = cikisAnlik(10 * 60000);
  if (!k) return '';
  const d = hav(k.ll, noktaYeri(0));
  return d > Math.max(1500, k.dog) ? kmYaz(d) + ' uzakta' : '';
}
// Kullanıcı başka bir işteyken (bilgi notu ve çizelge dışında bir pencere, menü, haritadan yer seçme, yol tarifi, tekrar oynatma) çıkış
// kendiliğinden taşınmaz. tarif: yol tarifi açık olsa da olur (395 sorusu, yönlendirme sürerken)
function ycoMesgul(tarif) {
  const u = pencereUst(),
    B = document.body.classList;
  if (u && u.id !== 'ovNot' && u.id !== 'ovRapor') return true;
  return (!u && $('cekmece').classList.contains('acik')) || (B.contains('ytAcik') && !tarif) || B.contains('haritaSec') || TK.on;
}
// k konumuna göre çıkışın kendiliğinden yapılacak işi (cikisKarar) ya da yoksa null
function ycoIs(k) {
  if (!k || k.sp > 1 || k.ham > 1.5 || !cikisDegisir()) return null;
  const e = ycnKayit(),
    kim = e.k === 'uzak' && Date.now() - ((CFG && CFG.pv) || 0) > 12 * 3600e3 ? '' : e.k;
  if (kim ? kim === 'uzak' : !(store.get('it_hesap') || {}).kurucu) return null;
  const c = cikisKarar(k);
  if (k.dog > Math.max(100, Math.min(1000, c.d / 10))) return null; // kaba konum: çıkış çok uzaktaysa yine de yeğdir, iyisi gelince düzelir
  if (c.is === 'kal') {
    // telefon çıkışın yanında: bundan sonra YÇN telefonla gelir (bilerek konan iğne 50 m içinde yerinde kalır)
    const y =
      kim !== 'ben' ? { k: 'ben', dog: kim ? 0 : undefined } : !(e.dog <= CIKIS.kesin) && !(k.dog > e.dog * 0.6) ? { dog: k.dog } : null;
    if (y && c.d <= Math.max(CIKIS.yakin, k.dog)) store.set('it_ycn', Object.assign({ p: noktaYeri(0) }, e, y));
    return null;
  }
  // varıştaysa dönüş yönü sorularak açılır; arkada kalan nokta sorulmadan güzergahtan çıkarılmaz; "Hayır" denen yerde yeniden sorulmaz
  if (kim === 'sec' || (e.h && hav(e.h, k.ll) < CIKIS.sormadan)) return null;
  if (c.is === 'tasi' && (c.geride || (!kim && c.d >= 1500))) c.is = 'sor';
  return c;
}
// not: bilgi notu ya da çizelge açıldı (yerinde durma süresi beklenmez)
async function cikisOto(not) {
  const an = Date.now();
  if (YCO.is || CIKIS.is || CIKIS.hazir || RC.ilk !== 0 || document.hidden) return;
  if (watchId != null || CS.izle || CS.es || AR.w != null || CK.w != null || an - YCO.arac < 300000) return;
  if (CS.eskiRota && !not) return; // ana ekrandan kalkmış eski güzergahın çıkışı sorulmaz, taşınmaz (155)
  if (UC.acik) return; // "Yola çıktınız mı?" soruluyor: yolda duran araç yeni çıkış değildir (395)
  if (!not && (an < YCO.sonra || an - YCO.t < 6000 || an - YCO.bak < 5000)) return;
  YCO.bak = an;
  if (ycoMesgul() || !ycoIs(cikisAnlik(20000))) return;
  YCO.is = 1;
  let kaba = 0; // kaba konumla konduysa düzeltmeye daha erken bakılır
  try {
    // başka telefonda değişen güzergahın üstüne eskisi yazılmasın: sunucudaki son hâli görülmeden taşınmaz
    if (CFG && CFG.c && an - GZ.okunduT > 60000 && !(await gzOku())) return;
    const k = cikisAnlik(30000),
      c = ycoIs(k);
    if (c) kaba = (await cikisUygula(k, false, c)) && k.dog > CIKIS.kesin;
  } finally {
    YCO.is = 0;
    YCO.sonra = Date.now() + (kaba ? 15000 : 60000);
  }
}

// ---- Bilgi notunun üstündeki öneri: yola çıkmadan hazırlanan notta YÇN bulunulan yerde değilse ----
function cikisNotYaz() {
  const el = $('notYcn');
  if (!el) return;
  let k = null,
    c = null;
  clearTimeout(cikisNotYaz.z);
  if (watchId == null && !CS.izle && cikisDegisir()) {
    k = cikisAnlik(120000);
    if (!k && pencereAcikMi('ovNot')) cikisNotYaz.z = setTimeout(cikisNotYaz, 3000); // konum daha gelmedi
  }
  if (k && k.dog <= CIKIS.kaba) c = cikisKarar(k);
  const goster = !!c && c.is !== 'kal' && c.d > 100;
  if (goster && pencereAcikMi('ovNot')) cikisOto(true).catch(() => {}); // YÇN kendiliğinden gelir; gelmezse öneri kalır
  gizle(el, !goster);
  if (goster)
    yaz(
      $('notYcnYazi'),
      c.is === 'donus'
        ? 'Varış noktası' + (c.dn > 500 ? 'nın yanındasınız' : 'ndasınız') + '. Dönüş notu için YÇN burası olsun.'
        : 'YÇN haritada ' + kmYaz(c.d) + ' uzakta (' + ad(0) + '). Buradan çıkıyorsanız düzeltin.'
    );
}
$('notYcnB').addEventListener('click', async () => {
  const b = $('notYcnB');
  if (b.disabled) return;
  b.disabled = true;
  try {
    let k = cikisAnlik(20000);
    if (!k || k.dog > CIKIS.kaba) {
      const y = await benimKonum(8000);
      k = y && { ll: y.ll, dog: y.dog, sp: 0 };
    }
    if (!k) toast('Konum alınamadı: açık alana çıkıp yeniden deneyin');
    else if (await cikisUygula(k, true)) notAcHava();
  } finally {
    b.disabled = false;
    cikisNotYaz();
  }
});
// Güzergah düzenleyicisindeki "YÇN bulunduğum yer olsun" (140): konumu alır, taslağın çıkışını buraya taşıyıp kaydeder
async function dzCikisBuraya() {
  const b = $('dzBasB'),
    alt = b.querySelector('span'),
    eski = alt.textContent;
  if (b.disabled) return;
  b.disabled = true;
  b.setAttribute('aria-busy', 'true');
  yaz(alt, 'Konum alınıyor…');
  try {
    const k = await benimKonum(12000);
    if (!k) {
      if (!konumKapaliMi()) toast('Konum alınamadı: açık alana çıkıp yeniden deneyin');
      return;
    }
    if (k.dog >= 800) {
      GM.dog = k.dog;
      kabaKonumYardim();
      return;
    }
    // taslakta durak eklenip çıkarıldıysa arkada kalan nokta hesaplanmaz (sıra güzergahınkiyle aynı değildir)
    const kirli = !!(DZ.kirli && DZ.taslak);
    if (!(await cikisTasi(k, kirli ? 0 : cikisKarar({ ll: k.ll, dog: 0, sp: 0 }).geride, kirli ? DZ.taslak : null)))
      toast('Güzergah kaydedilemedi, yeniden deneyin');
  } finally {
    b.disabled = false;
    b.removeAttribute('aria-busy');
    yaz(alt, eski);
  }
}
$('dzBasB').addEventListener('click', dzCikisBuraya);
