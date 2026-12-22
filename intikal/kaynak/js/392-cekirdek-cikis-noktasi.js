// ===== Çıkış noktası (YÇN) bulunulan yerdir (v247) =====
/* YÇN, intikale başlanan yerdir. Hazır güzergahın çıkışı başka yerde kalmışsa (önceki intikalin çıkışı, aramadan seçilen ilçe
   merkezi) güzergahın ilk noktası bulunulan yere taşınır ve bütün telefonlara gider:
   - "Yola çık"ta kendiliğinden (390 startStop → cikisHazirla): plandaki çıkışa 5 km'den yakında sorulmaz, daha uzakta bir kez
     sorulur; bulunulan yer varış noktasıysa dönüş yönü açılır. Araç güzergahta gidiyorsa ya da bu telefon plandaki çıkıştan
     ayrılalı yol almışsa (geç basılan "Yola çık") plandaki çıkış kalır, geçilen noktaların saati yazılır (390 ilkEslesme).
   - Bilgi notunda (yola çıkmadan): fark varsa notun üstünde "YÇN burası olsun" çıkar.
   - "Güzergahı düzenle"de "YÇN bulunduğum yer olsun", yeni planda "Bulunduğum yerden başla".
   Başlarken konum yoksa ya da kabaysa plandaki çıkışla başlanır; iyi konum gelince yeniden bakılır (CS.cikisBak, onFix). Hareketi
   yazılmış, başka telefonun yürüttüğü ya da bu kullanıcının düzenleyemediği güzergahın çıkışına dokunulmaz. */
const CIKIS = { yakin: 50, sormadan: 5000, varis: 3000, kaba: 200, is: 0, hazir: 0, bekler: 0 }; // m · is: taşınıyor · hazir: "Yola çık" sürüyor · bekler: konum bekleniyor (yazı: ana düğmede o yazar)
// Güzergahın çıkışı bu telefondan hâlâ değiştirilebilir mi
function cikisDegisir() {
  try {
    return PTS.length > 1 && WPD.length > 1 && !gecilen.size && !varisVar() && !arsivMi() && prog < yakinM() && menuSatirAcik('bDuzenle');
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
// Bu telefon plandaki çıkıştan ayrılıp yol almış mı (yol kaydı 285: dönem orada başlamış, 3 km'den çok gidilmiş)
function cikistanAyrildi() {
  try {
    const k = ykGuncel();
    return !!(k && k.h && k.m > 3000 && hav(k.b.ll, noktaYeri(0)) < 1500);
  } catch (_) {
    return false;
  }
}
/* Bulunulan yere göre çıkış kararı ({is, d: plandaki çıkışa uzaklık (m), geride: arkada kalan ara nokta sayısı}):
   'kal' plandaki çıkış doğru · 'tasi' YÇN buraya · 'sor' uzak, önce sorulur · 'donus' varış noktasındayız, dönüş yönü */
function cikisKarar(k) {
  const n = last(),
    d = hav(k.ll, noktaYeri(0)),
    dn = hav(k.ll, noktaYeri(n));
  if (d <= Math.max(CIKIS.yakin, k.dog || 0)) return { is: 'kal', d, geride: 0 };
  if (dn < CIKIS.varis && dn * 3 < d) return { is: 'donus', d, geride: 0 };
  const r = projeSurekli(k.ll, 0);
  if (r.off < 500 && r.d > 500 && (k.sp > 4 || k.ham > 6 || cikistanAyrildi())) return { is: 'kal', d, geride: 0 };
  // güzergahın üstündeyse arkada kalan ara noktalar güzergahtan çıkar (yol geri dönmesin)
  let geride = 0;
  if (r.off < 3000) while (geride + 1 < n && WPD[geride + 1] < r.d - 500) geride++;
  return { is: d <= CIKIS.sormadan ? 'tasi' : 'sor', d, geride };
}
// Yeni çıkışın adı: 1,5 km içinde taşınıyorsa eski ad kalır; değilse bulunulan yerleşim (en çok 4 sn beklenir), yoksa ilçe
async function cikisAdi(ll, d) {
  const eski = String(PTS[ORD[0]][2] || '').trim();
  if (d < 1500 && eski && !NOKTA_GENEL.test(eski)) return eski;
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
// Çıkış noktasını verilen yere taşır, kaydeder, bütün telefonlara gönderir. P: düzenleyicinin taslağı (yoksa güncel güzergah);
// adP: önceden başlatılmış ad araması (yoksa burada aranır)
async function cikisTasi(ll, geride, P, adP) {
  if (CIKIS.is) return false;
  CIKIS.is = 1;
  try {
    const d = hav(ll, noktaYeri(0)),
      yeniAd = await (adP || cikisAdi(ll, d));
    P = P || dzKopya();
    const g = yon === 'G',
      i = g ? 0 : P.length - 1,
      p = P[i];
    p[2] = yeniAd;
    if (d >= 1500) p[3] = ''; // birlik/açıklama eski yerindi
    p[4] = +(+ll[0]).toFixed(5);
    p[5] = +(+ll[1]).toFixed(5);
    p._yeniKonum = 1;
    if (geride > 0) {
      P.splice(g ? 1 : P.length - 1 - geride, geride);
      dzKodla(P);
    }
    if (!(await dzKaydet(P, { sessiz: 1 }))) return false;
    toast('YÇN bulunduğunuz yer yapıldı: ' + ad(0));
    if (pencereAcikMi('ovNot')) notAcHava();
    return true;
  } catch (_) {
    return false;
  } finally {
    CIKIS.is = 0;
  }
}
// Kararı uygular. elle: kullanıcı "YÇN burası olsun" dedi (uzaklık sorulmaz)
async function cikisUygula(k, elle) {
  const c = cikisKarar(k);
  if (c.is === 'kal' && !elle) return false;
  // ad araması kanalın okunmasıyla birlikte yürür: yavaş ağda başlangıç gecikmesin
  const adP = c.is === 'donus' ? null : cikisAdi(k.ll, c.d);
  if (!elle && (await cikisBaskaYurutuyor())) return false;
  if (c.is === 'donus') {
    if (watchId != null) return false; // takip sürerken yön değişmez (402)
    yonSec(yon === 'G' ? 'D' : 'G');
    toast((yon === 'G' ? 'Gidiş' : 'Dönüş') + ' yönü açıldı: YÇN bulunduğunuz yer');
    return cikisDegisir() && hav(k.ll, noktaYeri(0)) > Math.max(CIKIS.yakin, k.dog || 0) ? cikisTasi(k.ll, 0) : true;
  }
  if (
    c.is === 'sor' &&
    !elle &&
    !(await onay(
      'Buradan mı çıkıyorsunuz?',
      'Plandaki çıkış noktası (' +
        ad(0) +
        ') ' +
        kmYaz(c.d) +
        ' uzakta. "Evet" derseniz YÇN bulunduğunuz yer olur' +
        (c.geride ? '; arkada kalan ' + c.geride + ' nokta güzergahtan çıkar' : '') +
        '.',
      { evet: 'Evet, YÇN burası', hayir: 'Hayır, plandaki yer' }
    ))
  )
    return false;
  return cikisDegisir() ? cikisTasi(k.ll, c.geride, null, adP) : false;
}
// Bu intikali başka bir telefon mu yürütüyor (varmamış, durdurulmamış; son 30 dakikada, hareketi yazılmışsa son 3 saatte yayını var):
// {o: yayını, s: sunucu satırı}, yoksa null; çekim yoksa ya da kanal 4 sn'de okunamadıysa undefined
async function cikisBaskaYurutuyor() {
  try {
    if (!(CFG && CFG.c)) return null;
    if (navigator.onLine === false) return undefined;
    const s = await Promise.race([sbSatirOku(), new Promise(r => setTimeout(r, 4000))]);
    if (s === undefined) return undefined;
    const o = s ? await coz(s.veri) : null;
    if (!o || kendiYayinimMi(o) || konvoyVarmis(o) || o.son) return null;
    return Date.now() + (CS.saatFark || 0) - (s.t || 0) < (Array.isArray(o.g) && o.g.length ? 180 : 30) * 60000 ? { o, s } : null;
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
  CS.devralBak = 0;
  const b = await cikisBaskaYurutuyor();
  if (b === undefined) CS.devralBak = 1; // kanal okunamadı: ilk yayından önce bakılır (devralGec)
  if (!b) return 'yok';
  if (!(await devralOnay(b))) return 'vazgec';
  await uzakIsle(b.s.veri, b.s.t);
  return 'al';
}
/* Takip, kanal okunamadan başladıysa (çekim yok) ilk yayından önce bakılır (080 yayinla). Konvoyu başka telefon yürütüyorsa sorulur;
   yanıtlanana dek yayın gitmez, onun takibi kapanmaz. "Vazgeç": bu telefon durur ve o konvoyu izler. true: yayın gidebilir */
async function devralGec() {
  if (CIKIS.devSoru) return false;
  CIKIS.devSoru = 1;
  try {
    const b = await cikisBaskaYurutuyor();
    if (b === undefined || watchId == null) return false;
    if (!b || (await devralOnay(b))) {
      CS.devralBak = 0;
      if (b && b.o.sb >= (CS.basT || 0)) store.set('it_basT', (CS.basT = b.o.sb + 1));
      return watchId != null;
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
// Yeni güzergah (hızlı konvoy, plan) yoldaki konvoyunkinin yerine geçecekse sorulur. true: devam
async function yeniKonvoySor() {
  const b = await cikisBaskaYurutuyor();
  return (
    !b ||
    onay(
      'Yolda bir konvoy var',
      (b.o.sad || 'Başka bir telefon') +
        ' şu an bir intikali yürütüyor. Yenisi başlarsa güzergah bütün telefonlarda değişir, onun takibi kapanır ve ilerlemesi silinir.',
      { evet: 'Yine de başlat', tehlike: true }
    )
  );
}
// "Yola çık"tan hemen önce: çıkış bulunulan yere alınır. Konum yoksa ya da çıkış ±60 m'den kaba bir konumla taşınacaksa en çok
// 5 sn daha iyisi beklenir; iyi konum gelmezse plandaki çıkışla başlanır, ilk iyi konumda bakılır
async function cikisHazirla() {
  CS.cikisBak = 0;
  if (!cikisDegisir() || konumKapaliMi()) return;
  let k = cikisAnlik(20000);
  if (k && cikisKarar(k).is === 'kal') return;
  CIKIS.bekler = 1; // ana düğme "Konum alınıyor…" der (560 anaYolYaz)
  anaYolYaz();
  try {
    if (!k || k.dog > 60) {
      const y = await benimKonum(5000);
      if (y && (!k || y.dog < k.dog)) k = { ll: y.ll, dog: y.dog, sp: k ? k.sp : 0, ham: y.ham || (k && k.ham) || 0 };
    }
    if (!k || k.dog > CIKIS.kaba) CS.cikisBak = 1;
    else await cikisUygula(k);
  } finally {
    CIKIS.bekler = 0;
    anaYolYaz();
  }
}
// Takip konumsuz başladıysa ilk iyi konumda çıkışa bakar. true: çıkış taşınıyor, bu konum ilerlemeye yazılmaz (390 onFix)
function cikisBekle(ll, dog, t, ham) {
  if (CIKIS.is) return true;
  if (!CS.cikisBak || dog > CIKIS.kaba || Math.abs(Date.now() - t) > 60000) return false;
  CS.cikisBak = 0;
  if (!cikisDegisir()) return false;
  const k = { ll: ll.slice(), dog, sp: speed || 0, ham },
    c = cikisKarar(k);
  if (c.is === 'kal' || c.is === 'donus') return false;
  cikisUygula(k);
  return c.is === 'tasi';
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
  gizle(el, !goster);
  if (goster)
    yaz(
      $('notYcnYazi'),
      c.is === 'donus'
        ? 'Varış noktasındasınız. Dönüş notu için YÇN burası olsun.'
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
    alt = b.querySelector('.satir-alt'),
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
    if (!(await cikisTasi(k.ll, kirli ? 0 : cikisKarar({ ll: k.ll, dog: 0, sp: 0 }).geride, kirli ? DZ.taslak : null)))
      toast('Güzergah kaydedilemedi, yeniden deneyin');
  } finally {
    b.disabled = false;
    b.removeAttribute('aria-busy');
    yaz(alt, eski);
  }
}
$('dzBasB').addEventListener('click', dzCikisBuraya);
