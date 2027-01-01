// ===== Güzergahı silme ve eski güzergah (v266) =====
/* "Güzergahı sil" güzergahı, geçiş saatlerini, not maddelerini ve notun araç, personel bilgilerini bu telefondan ve konvoyun öbür
   telefonlarından kaldırır; ana ekranda "Hazır güzergah yok" yazar. Önceden güzergah ancak yenisi kurulunca kalkıyordu: biten ya da vazgeçilen
   intikal ana ekranda ve haritada günlerce duruyordu.
   Kurulum ve sunucudaki satır en az iki nokta ister (010 kurulumDenetle, 150 gzKayitGecerli; eski sürümler noktasız satırı bozuk sayar): noktalar
   CFG.p'de ve satırda durur, satıra "sil: 1" yazılır, PTS boş kalır. it_gzSil hangi güzergahın silindiğini tutar (gzSilAnah); yeni plan, hızlı
   konvoy ya da başka telefonda kurulan intikal güzergahın sürümünü değiştirir, işaret geçersiz olur. v265 ve öncesi "sil"i görmez.
   Yoldaki intikalin güzergahı silinmez: yürüten telefon satırda okuduğu "silindi"nin yerine kendi güzergahını yazar. Biten intikalin yürütüldüğü
   telefonda, raporu alınabilsin diye, varıştan üç saat sonra kalkar (150 gzMesgul).
   Konvoy yoldayken sonraki plan silinirse satır "o plan silindi" diye kalır (GZ.silinen), yoldakinin kaydı satıra ek (onc) ve yayınla (gz) gider:
   üstüne yazılırsa planı daha yüklü telefon onu geri gönderir. Sonra yoldaki intikal de silinirse satırın kimliği planınki kalır, silinen
   intikalinki n.sid'dedir. */
// Yüklü güzergahın anahtarı: sürüm, nokta sayısı, son noktanın adı
function gzSilAnah() {
  const P = (CFG && CFG.p) || [];
  return ((CFG && +CFG.pv) || 0) + ':' + P.length + ':' + ((P[P.length - 1] || [])[2] || '');
}
// Bu telefonda yüklü güzergah silinmiş mi (PTS boştur)
function gzSilik() {
  const a = store.get('it_gzSil');
  return !!a && !!CFG && a === gzSilAnah();
}
/* Güzergahı bu telefondan kaldırır; uygulama yeniden açılınca da aynı ekran gelir (730 basla). o: başka telefonda silinen satır (verilmezse bu
   telefonda siliniyor: yeni sürüm alır) */
function gzBosalt(o) {
  gcBak(1); // biten intikalin raporu Geçmiş intikaller'de kalır (205)
  const eski = plEsler(PTS);
  if (DZ.surukle) dzSurukleDegis(false);
  DZ.taslak = null;
  DZ.kirli = false;
  if (pencereAcikMi('ovDz')) pencereKapat('ovDz');
  if (CS.izle && !izlemeSurer()) izlemeBit(); // konvoya katılmış araç ve tek aracı izleyen telefon izlemeyi sürdürür (560)
  simKapat();
  const iid = o ? gzIid(o.n || {}) : gzIid(),
    ust = o || !GZ.silinen ? 0 : gzIid(GZ.silinen.n || {}), // bundan sonra kurulan intikal de silinmişti
    sid = o ? +(o.n || {}).sid || 0 : ust > iid ? iid || 1 : 0,
    kopya = plKopyaId(), // Planlar'daki kopyayı bu telefon koyduysa (370)
    // bilgi notu boş şablonla başlar; olay yeri birliğindir, kalır (420 plUygula)
    n = nbYeniYaz({ y: (CFG.n && CFG.n.y) || '' }, nbBosVeri(), null, CFG.p);
  if (iid || ust) n.iid = Math.max(iid, ust);
  if (sid) n.sid = sid;
  CFG.i = {};
  CFG.po = {};
  CFG.n = n;
  intikalSifirla(['G', 'D']);
  ['G', 'D'].forEach(y => store.set('it_tn2_' + y, 0));
  ['it_sonFix', 'it_basT', 'it_ycn', 'it_nbKirli', 'it_gzEl', 'it_yonT', 'it_gzBit'].forEach(k => store.del(k));
  store.set('it_takip', 0);
  NB.kirli = false;
  nbKutuSifirla();
  if (yon !== 'G') {
    yon = 'G';
    store.set('it_yon', 'G');
  }
  gzBekleYaz(0); // gönderilemeyen değişiklik silinen güzergahındı
  if (o) CFG.p = o.pts.map(p => p.slice(0, 7));
  CFG.pv = o ? o.pv : gzSurum();
  store.set('it_cfg', CFG);
  store.set('it_gzSil', gzSilAnah());
  GZ.silBek = GZ.silinen = null;
  PTS = [];
  ROUTE = rotaHizli();
  setupYon(true);
  gzBosYaz();
  CS.eskiGor = 0;
  arsivUygula();
  PANEL.kucult();
  if (!o) evHarita(0); // başka telefonda silindi: açık duran harita kapanmaz
  gunIsikGuncel();
  noktaDugme();
  hzcSifirla();
  // silinen güzergahın havası ve hava uyarısı kalkar; telefonun yerinin havası gelir (240, 570)
  if (havaYersiz()) {
    HAVA = null;
    havaYaz();
  } else havaGetir(true);
  durSeritYaz(0);
  try {
    nbTazele();
  } catch (_) {}
  if (!ANAE.harita || GM.rota) evSig();
  if (o && kopya) plKopyaSil(eski, kopya, true); // kopyanın satırını ancak koyan telefon (ya da kurucu) silebilir
  if (pencereAcikMi('ovPlan') && !PL.ak) plAc();
}
/* render güzergah yokken bir şey çizmez (390): önceki güzergahın yazıları, molası ve "konum yok"u (100 bantYaz) kalkar, durum satırı güzergah
   olmadığını yazar (açılışta 730 da çağırır) */
function gzBosYaz() {
  HAT.son = 0;
  bantYaz(-1, false); // "Molada", "Konum yok" ve sıradaki nokta da kalkar (100)
  htmlYaz($('hatDur'), '');
  htmlYaz($('noktaList'), '');
  $('durum').textContent = 'Güzergah yok';
  $('alt').textContent = '';
}
// Öbür yönün kaydındaki son olay (gidiş bitti, "Dönüş" seçildi), yoksa 0
function gzOburOlay() {
  const s = store.get('it_s_' + (yon === 'G' ? 'D' : 'G'));
  return s && typeof s === 'object' ? nbSonOlay(s.e) : 0;
}
/* Başka telefondaki silme burada bekler mi: "Yola çık"a basılmış (390), haritadan durak seçiliyor ya da iğne sürükleniyor (140); yoldaki ya da
   konaklayan konvoy izleniyor; burada yürütülen intikalin raporu daha alınabilir (150 gzMesgul; dönüş seçildiyse gidişinki). Yalnız izlenmiş
   intikal, yürüten durdurduysa beklemez */
const gzSilBekler = () =>
  CIKIS.hazir === 2 ||
  !!DZ.sec ||
  DZ.surukle ||
  (gzIzlenir() && (!CS.uzakSon || !!konakUykusu())) ||
  (!CS.izleIz && (gzMesgul() || Date.now() - gzOburOlay() < 3 * 3600e3));
/* İzlenen konvoy yolda mı (konaklayan dahil). İzleme açıkken konvoy olmayabilir (araç olarak erken katılan, uygulamayı yeni açan telefon):
   o zaman eski güzergah yine kalkar, silinebilir (v266) */
const gzIzlenir = () => !!CS.izle && (konvoyCanli() || !!konakUykusu());
/* Satırda "silindi" yazıyor (150 gzUygula). Bu telefondaki güzergah silinenden sonra kurulduysa ya da elle değiştirildiyse o geçerlidir. İntikal
   bu telefonda yürüyor, izleniyor, az önce bittiyse ya da bir pencere açıksa beklenir (GZ.silBek) */
function gzSilGeldi(o) {
  const ben = gzIid(),
    id = gzIid(o.n || {}),
    // silinen buradaki intikal mi
    bu = id === ben || +(o.n || {}).sid === (ben || 1),
    // gönderilemeyen değişikliği kullanıcı değil telefon yaptı (YÇN taşındı, araç başka yoldan gitti): silineni geri getirmez
    oto = gzBekliyor() && ((GZ.oto && o.pv > GZ.oto) || (GZ.taban && GZ.taban.oto && o.pv > GZ.taban.pv));
  if (GZ.bekKayit && GZ.bekIid <= id) gzBekleyenYaz(); // silinen, bekleyen intikaldi
  if (gzSilik()) {
    if (o.pv > CFG.pv) {
      // satırı yenilenmiş (iki telefonda birden silindi, olay yeri değişti): ekrana dokunulmaz
      gzBekleYaz(0);
      CFG.p = o.pts.map(p => p.slice(0, 7));
      CFG.pv = o.pv;
      if (CFG.n) {
        if (id) CFG.n.iid = id;
        delete CFG.n.sid;
        if (o.n && o.n.sid) CFG.n.sid = o.n.sid;
      }
      store.set('it_cfg', CFG);
      store.set('it_gzSil', gzSilAnah());
    } else if (o.pv < CFG.pv) gzYenidenGonder();
    else if (gzBekliyor()) gzBekleYaz(0);
    return 1;
  }
  // silinen, buradakinden sonra kurulan plandı: yoldaki (satırda onc), izlenen ya da geçiş saatleri burada duran intikal silinmez
  const onc = GZ.onc && gzIid(GZ.onc.n || {}) === ben ? GZ.onc : null;
  if (!bu && id > ben && (watchId != null || gzIzlenir() || onc || gecilen.size || gzOburOlay())) {
    const s = { pv: o.pv, pts: o.pts, n: o.n || null, sil: 1 };
    GZ.silBek = null;
    GZ.silinen = s;
    if (gzBekliyor()) gzYenidenGonder();
    // izleyenler yoldakinin güzergahını satırdan da alabilsin
    else if (watchId != null && !(onc && onc.pv >= CFG.pv)) {
      const e = gzOncEkle(s, gzKendi());
      if (e.onc) gzGonder(e);
    }
    return 1;
  }
  if (watchId != null || id < ben || (bu && o.pv < CFG.pv && !oto)) {
    // yoldaki ya da sonradan kurulan intikal: güzergahı satıra yeniden yazılır
    GZ.silBek = null;
    if (o.pv >= CFG.pv) {
      nbPvAta(gzSurum());
      store.set('it_cfg', CFG);
    }
    store.set('it_gzEl', CFG.pv); // silmiş telefonlarda da geri gelir (150)
    if (gzBekliyor()) gzYenidenGonder();
    else gzYay();
    return 1;
  }
  if (gzSilBekler() || pencereUst()) {
    GZ.silBek = o;
    return 1;
  }
  const yeni = GZ.bekKayit; // çekim yokken burada yapılan sonraki plan: silinenin yerine o yüklenir
  gzBosalt(o);
  if (yeni) gzBekleyenYukle().then(() => gzYay());
  else toast('Güzergah başka telefonda silindi');
  return 1;
}
document.addEventListener('pencere:kapandi', () => {
  if (GZ.silBek) setTimeout(() => GZ.silBek && !pencereUst() && gzSilGeldi(GZ.silBek), 400);
});
/* "Güzergahı sil" düğmeleri (güzergah düzenleyici, haritadaki yaprak, biten intikalin kartı, Planlar) ve sesli komut. b: basılan düğme.
   true: silindi */
async function gzSil(b) {
  if (watchId != null) {
    toast('Önce süren intikali durdurun');
    return false;
  }
  if (PTS.length < 2 || gzSil.surer || CIKIS.hazir) return false;
  const P = PTS.map(p => p.slice()),
    iid = gzIid(),
    varis = noktaYeri(last()),
    kayit = gecilen.size || arsivMi() || gzOburOlay(),
    kopya = plKopyaVar(P); // 410
  if (
    !(await onay(
      'Güzergah silinsin mi?',
      intikalUclar(ORD.map(i => PTS[i])).join(' → ') +
        '\n' +
        (CFG.c
          ? 'Bütün telefonlardan kalkar'
          : 'Haritadan ve ana ekrandan' + (gzPaylasim() ? ', paylaşıma dönünce öbür telefonlardan da' : '') + ' kalkar') +
        (!kayit
          ? '.'
          : gcKalir()
            ? '. Raporu ve bilgi notu Geçmiş intikaller’de kalır.'
            : '; geçiş saatleri, bilgi notu ve intikal raporu da silinir.') +
        (kopya ? " Planlar'daki kopyası da silinir." : '') +
        ' Geri alınamaz.',
      { evet: 'Güzergahı sil', tehlike: true }
    ))
  )
    return false;
  gzSil.surer = 1;
  if (b) {
    b.disabled = true;
    b.classList.add('yukleniyor');
  }
  try {
    // yolda biri var mı ve güzergahın sunucudaki son hâli (en çok 4 sn)
    const [y] = await Promise.all([cikisBaskaYurutuyor(), gzSonHal()]);
    if (watchId != null || CIKIS.hazir) return false;
    if (PTS.length < 2) {
      toast('Güzergah silindi'); // bu arada başka telefonda da silinmiş
      return true;
    }
    if (y ? (+y.o.iid || 0) === gzIid() || !y.o.iid : y === undefined && konvoyCanli() && !CS.baskaYol) {
      toast('Konvoy yolda: güzergah, intikal bitince silinebilir');
      return false;
    }
    /* bu arada başka telefonda kurulan intikal yüklendi: sorulan o değildi. Aynı intikalin değişen noktası ya da notu silmeye engel değildir
       (kimliği bilinmeyende varışı aynı olan aynı intikaldir) */
    if (iid ? gzIid() !== iid : hav(noktaYeri(last()), varis) > 5000) {
      toast('Bu arada başka telefonda kurulan güzergah yüklendi. Silmek için yeniden dokunun');
      return false;
    }
    if (kopya) plKopyaSil(plEsler(P), plKopyaId());
    // sonradan kurulan intikal bekliyor: yalnız buradaki (biten) intikal silinir, o yüklenir
    if (GZ.bekKayit) {
      gzBosalt();
      GZ.al = 1;
      try {
        await gzBekleyenYukle();
      } finally {
        GZ.al = 0;
      }
      return true;
    }
    gzBosalt();
    const ok = await gzYay();
    toast(
      'Güzergah silindi' +
        (ok === null ? '' : ok ? ' · öbür telefonlardan da kalkıyor' : ' · bağlantı gelince öbür telefonlardan da kalkacak')
    );
    return true;
  } finally {
    gzSil.surer = 0;
    if (b) {
      b.disabled = false;
      b.classList.remove('yukleniyor');
    }
  }
}
/* "Güzergahı sil" bu telefonda var mı: güzergah yüklü, yolda ya da izlemede değil, düzenleme yetkisi var. İzleme yeni açıldıysa ilk yayın
   okunana dek yolda konvoy olup olmadığı bilinmez (090 CS.izleOk): düğme o arada görünüp kaybolmaz */
const gzSilinir = () => PTS.length > 1 && watchId == null && !gzIzlenir() && (!CS.izle || !!CS.izleOk) && menuSatirAcik('bDuzenle');
/* Düğmeler: ana ekranda güzergahın yanındaki çöp kutusu, haritadaki yaprakta "Düzenle" ve "Güzergahı sil", düzenleyicide ve biten intikalin
   kartında "Güzergahı sil". Yetki, izleme ve takip değişince yazılır (560 anaYolYaz). Satırda sonradan kurulan intikal yazıyorsa ("Yeni
   intikal hazır") yanındaki çöp kutusu biten intikalin sanılmaz: gizlenir */
function gzSilDugme() {
  const s = gzSilinir(),
    baska = AR.w != null || CK.w != null;
  gizle($('dzSil'), !s);
  gizle($('akSil'), !s);
  gizle($('gzIs'), !s || baska);
  gizle($('gzAnaSil'), !s || baska || !!GZ.bekleyen);
}
['dzSil', 'akSil', 'gzSilB', 'gzAnaSil'].forEach(k => ($(k).onclick = () => gzSil($(k))));
$('gzDuzB').onclick = () => dzAc();

/* ---- Eski güzergah ----
   Altı saattir izi olmayan yarım kalmış intikal (390 yarimEski'nin süresi) ve bir haftadır başlatılmamış güzergah ana ekrandan ve haritadan
   kendiliğinden kalkar: "Yeni intikale hazır / Yarım kalan: A → B" yazar (biten intikalde de 12 saat sonra öyledir, 370). Kayıt durur: satırına
   dokununca yaprağı güzergahıyla açılır (CS.eskiGor), "Yola çık" seçeneklerinde de vardır. Konaklayan intikal planlanan kalkışından altı saat
   sonrasına dek eski değildir (sonOlay). Güzergahın kurulduğu an intikalin kimliğidir (n.iid); kurulum bağlantısından gelen güzergahta sürümü,
   o da saat değilse bilinmez: eskimez. Elle düzenlenince (it_gzEl: o sürüm, 140 dzKaydet) ve gidiş / dönüş seçilince (it_yonT, 402) süre
   baştan sayılır. Güzergahı başka telefon yürütüp bitirmiş, bu telefon izlememişse (hareketi burada yazılı değil) hafta beklenmez: son
   yayınından 12 saat sonra burada da eskidir (it_gzBit: { iid, t }). */
function gzEskiMi() {
  if (watchId != null || gzIzlenir() || PTS.length < 2 || !R.length || arsivMi()) return false;
  const an = Date.now(),
    basT = Math.max(...['it_basT', 'it_gzEl', 'it_yonT'].map(k => +store.get(k) || 0));
  if (gecilen.size || prog > yakinM()) {
    const son = Math.max(basT, (store.get('it_sonFix') || {}).t || 0, lastFixT || 0, CS.yayinT || 0, sonOlay());
    return son > 0 && an - son > 6 * 3600e3;
  }
  if (gzBitT() > basT) return an - gzBitT() > 12 * 3600e3;
  const t = Math.max(gzIid(), +(CFG.n || {}).nv || 0, basT) || +CFG.pv || 0;
  return t > 1.6e12 && an - t > 7 * 864e5;
}
// Yüklü güzergahı başka telefon yürütüp bitirdiyse son yayınının anı, yoksa 0
function gzBitT() {
  const b = store.get('it_gzBit');
  return b && b.iid && b.iid === gzIid() ? +b.t || 0 : 0;
}
/* Canlı satır (o, t: sunucu zamanı) yüklü intikalinse bitip bitmediğini saklar (560 konvoyOtoIzle, gzBittiBak). Yolda durdurulan ve bir gündür
   susan da bitmiştir; çıkışın dibinde durdurulan deneme ve konaklayan bitmemiştir */
function gzBittiYaz(o, t) {
  const id = gzIid();
  if (!id || +o.iid !== id || kendiYayinimMi(o)) return;
  const gitti = (Array.isArray(o.g) && o.g.length > 1) || +o.p > 5000;
  if (konvoyVarmis(o) || (gitti && !konvoyKonakta(o) && (o.son || Date.now() + saatFarki() - t > 24 * 3600e3)))
    store.set('it_gzBit', { iid: id, t });
  else store.del('it_gzBit');
  if (gzEskiMi() !== !!CS.eskiRota) arsivUygula();
}
// Komutan olmayan telefon canlı satırı kendiliğinden okumaz: güzergah 12 saatten eskiyse açılışta ve dönüşte bir kez bakılır
async function gzBittiBak() {
  const an = Date.now();
  if (document.hidden || !(CFG && CFG.c) || watchId != null || CS.izle || gecilen.size || PTS.length < 2 || izlemekIster()) return;
  if (!gzIid() || an - gzIid() < 12 * 3600e3 || an - (gzBittiBak.t || 0) < 600000) return;
  gzBittiBak.t = an;
  try {
    const s = await sbSatirOku(),
      o = s && (await coz(s.veri));
    if (o) gzBittiYaz(o, s.t || 0);
  } catch (_) {}
}
setTimeout(gzBittiBak, 5000);
document.addEventListener('visibilitychange', () => !document.hidden && setTimeout(gzBittiBak, 2000));
// Eski güzergahın adının önüne yazılan: varışa ulaşmadan bırakıldıysa "Yarım kalan". Yalnız izlenmişse varıp varmadığı bilinmez
const gzYarimMi = () => !!gecilen.size && !varisVar() && !CS.izleIz;
const gzGidildi = () => !!gecilen.size || !!gzBitT();
// Eski güzergahın durumu (370 arsivUygula'dan önce); true: değişti
function gzEskiYaz() {
  let e = false;
  try {
    e = gzEskiMi();
  } catch (_) {}
  if (!e) CS.eskiGor = 0;
  if (e === !!CS.eskiRota) return false;
  CS.eskiRota = e;
  return true;
}
// Eski güzergah ekrandan kalkmış mı (satırına dokunulunca yeniden görünür): yakındaki yerler, hava ve konaklama ona göre aranmaz
const gzGizli = () => !!CS.eskiRota && !CS.eskiGor;
// Yüklü güzergah geçmişte mi kaldı: yukarıdaki eskiler ve biteli 12 saati geçen intikalinki (370). Harekât Merkezi çizmez, konvoy durumu
// bugünkü araçların yerini ona göre yazmaz
const gzGecmis = () => !!CS.eskiRota || (!!CS.arsivEski && !gzIzlenir() && arsivMi());
// Yüklü güzergah haritada çizili mi: biten ve eski güzergahın yeri de gösterilmez, harita telefonun yanında durur (562)
const rotaGorunur = () => R.length > 1 && !RC.rotaGizli;
