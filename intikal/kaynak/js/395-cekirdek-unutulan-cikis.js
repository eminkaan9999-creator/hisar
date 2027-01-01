// ===== Unutulan "Yola çık" (v275) =====
/* Araç yola çıkmış ama "Yola çık"a basılmamışsa intikal başlamıyordu: konum ve haber gitmiyor, sonradan basılınca geçilen noktaların saati
   tahminle yazılıyordu. İki parçası vardır:
   - Ön iz (it_onIz: [[enlem, boylam, an, 1: telefon orada dururken kilitlendi]]): ana düğme "Yola çık" derken gidilen yol, yüklü güzergah
     için 150 m'de bir yazılır. Yalnız bu telefonda durur, hiçbir yere gönderilmez; 6 saatten eskisi atılır, yola çıkınca silinir. "Yola
     çık"a geç basılınca çıkıştan sonraki kısmı intikalin izine geçer (onIzKat; 390 startStop): hareketin ve geçilen noktaların saati
     gerçektir, araç başka yoldan geldiyse güzergah o yola göre şekillenir (393).
   - Soru (#ucBant): araç plandaki çıkıştan ayrılmış, varışa doğru gidiyorsa üstte "Yola çıktınız mı?" şeridi açılır, sesle de söylenir.
     İntikal kendiliğinden başlatılmaz: aynı yoldan keşfe ya da başka işe giden telefon komutanlara yanlış haber gönderir, konumunu
     istemeden paylaşırdı. "Evet, başlat" plandaki çıkışı yerinden oynatmaz; "Hayır" 6 saat boyunca bir daha sordurmaz (telefon çıkışa
     dönerse yeniden sorulabilir: sabahki keşiften sonra asıl çıkış). Molada "Durdur"a basıp yeniden başlatmayı unutana da sorulur.
     Konvoyu başka telefon yürütüyorsa sorulmaz; şerit açıkken o başlatırsa kalkar.
   - Toplanma yeri (v277): çıkışın 5 km yakınında 10 dakika duran konvoy orada toplanıyordur, hareket oradan kalkılan andır. Şerit kalkar,
     YÇN kuralı (392) yeniden işler. Önceden "Yola çık"a kalkarken basılsa da nota ve komutanlara garajdan ayrılış saati gidiyordu.
   Ölçüler: çıkış bu telefonla görüldüyse 1,5 km; uygulama yolda açıldıysa güzergah boyunca 2 km; planlanandan başka yoldan gidiliyorsa
   varışa yaklaşılan 5 km. Varışa son 1 km kala sorulmaz. */
/* iz: ön iz (daha okunmadıysa null) · izT: saklandığı an, izYeni: saklanmamış nokta var · g: güzergahın yolunda görüldüğü kesintisiz bölüm
   { d: başladığı metre, s: son metre, t: başladığı an, k: son görüldüğü an, R: ait olduğu çizgi } · dur: en son ne zaman duruyordu ·
   sonT: son konumun anı · bak: son bakılan an · is: bakılıyor · sor: başkası yürütüyor mu diye sorulan an, bos: ne zamandır yanıt yok ·
   baska: yürütüyor · ne: sorunun dayanağı (ucNe), neT: son geçerli olduğu an · acik: şeridin açıldığı an · soz: kaç kez söylendi, sozT:
   son söylendiği an · kalk: toplanma yerinden hareket saati (onIzKat) */
const UC = {
  iz: null,
  izT: 0,
  izYeni: 0,
  g: null,
  dur: 0,
  sonT: 0,
  bak: 0,
  is: 0,
  sor: 0,
  bos: 0,
  baska: 0,
  ne: null,
  neT: 0,
  acik: 0,
  soz: 0,
  sozT: 0,
  kalk: null
};
const UC_SURE = 6 * 3600e3;
// "Hayır" denen intikal varışıyla bilinir (it_ucHayir: [varışın yeri, an, o günkü çıkış]): çıkış yerinden oynayınca yeniden sorulmaz, başka yere
// gidişte ya da telefon o çıkışa döndükten sonra (ucKonum) sorulur
const ucVaris = () =>
  noktaYeri(last())
    .map(x => (+x).toFixed(3))
    .join();
const ucHayirMi = () => {
  const h = store.get('it_ucHayir');
  return Array.isArray(h) && h[0] === ucVaris() && Date.now() - h[1] < UC_SURE;
};
// Bu telefonda süren iş yok, yüklü güzergaha "Yola çık" denebilir. Davetle gelip aracını daha seçmemiş sürücü konvoyu yürüten değildir
const ucUygun = () => RC.ilk === 0 && !aracRol() && anaYolDurum() === 'basla' && WPD.length > 1 && !varisVar() && !$('simOn').checked;

// ---- Ön iz ----
function onIz() {
  if (!UC.iz) {
    const L_ = store.get('it_onIz');
    UC.iz = (Array.isArray(L_) ? L_ : []).filter(p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]) && p[2] > 0);
  }
  const es = Date.now() - UC_SURE;
  if (UC.iz.length && UC.iz[0][2] < es) UC.iz = UC.iz.filter(p => p[2] >= es);
  return UC.iz;
}
function onIzEkle(ll, t, dog, durdu) {
  const L_ = onIz(),
    s = L_[L_.length - 1];
  if (!(t > 0) || dog > 100 || (s && (t <= s[2] || (!durdu && hav(s, ll) < Math.max(150, dog))))) return;
  if (durdu && s && s[3] && hav(s, ll) < 150) s[2] = Math.round(t);
  else L_.push([+(+ll[0]).toFixed(5), +(+ll[1]).toFixed(5), Math.round(t)].concat(durdu ? 1 : []));
  UC.izYeni = 1;
  if (L_.length > 1500) UC.iz = cizgiSade(L_.slice(0, -300), 10, 60).concat(L_.slice(-300));
  if (Date.now() - UC.izT > 20000) onIzSakla();
}
function onIzSakla() {
  if (!UC.izYeni) return;
  UC.izYeni = 0;
  UC.izT = Date.now();
  store.set('it_onIz', UC.iz);
}
function onIzSil() {
  UC.iz = [];
  UC.izYeni = 0;
  store.del('it_onIz');
}
// Ekran kapanıyor: 20 saniyedir duran aracın yeri de yazılır. Toplanma yerinde kilitlenen telefon yolda açılınca hareketin oradan olduğu bilinir
function onIzKapan() {
  try {
    const an = Date.now();
    if (ucUygun() && GM.ll && !GM.eski && an - GM.t < 60000 && an - YCO.t > 20000) onIzEkle(GM.ll, GM.t, GM.dog || 0, 1);
  } catch (_) {}
  onIzSakla();
}
addEventListener('pagehide', onIzSakla);
document.addEventListener('visibilitychange', () => document.hidden && onIzKapan());
setTimeout(() => !onIz().length && onIzSil(), 6000); // süresi geçmiş kayıt telefonda kalmaz
/* Ön izin j. noktasında toplanılmış mı: çıkışın yanında değil ama 5 km yakınında, 10 dakikadan (1,5 km içinde, kapıda sıra beklerken 5;
   393 syGiderken) uzun durulmuş. Dururken iz yazılmaz: duruş iki noktanın arasındaki, son noktada son konuma (UC.sonT) dek geçen süredir.
   Telefon orada dururken kilitlenip en çok 15 km ötede açıldıysa aradan yolun süresi (saniyede 12 m) düşülür */
function onIzDurus(j) {
  const L_ = onIz(),
    a = L_[j],
    s = L_[j + 1],
    d = hav(a, noktaYeri(0)),
    en = d < yakinM() ? 300 : 600,
    sn = ((s ? s[2] : UC.sonT) - a[2]) / 1000,
    u = s ? hav(a, s) : 0;
  return d >= ucYan() && d < CIKIS.sormadan && ((sn > en && u < Math.min(3000, 2 * sn)) || (!!a[3] && u < 15000 && sn - u / 12 > en));
}
const ucYan = () => Math.min(300, yakinM()); // çıkışın yanı (m)
/* Plandaki çıkıştan son ayrılış, ön izin kaçıncı noktasında: { i, top: toplanma yerinden ayrılınmış (i oradadır) }; telefon çıkışta
   görülmediyse null */
function onIzAyrilis() {
  const L_ = onIz(),
    bas = noktaYeri(0);
  let i = L_.length - 1,
    top = 0;
  while (i >= 0 && hav(L_[i], bas) >= ucYan()) i--;
  if (i < 0) return null;
  for (let j = i + 1; j < L_.length && hav(L_[j], bas) < CIKIS.sormadan; j++)
    if (onIzDurus(j)) {
      i = j;
      top = 1;
    }
  return { i, top };
}
// Ön izin o ayrılıştan beri olan kısmı; daha ayrılmadıysa null
function onIzCikistan() {
  const a = onIzAyrilis();
  return a && a.i < onIz().length - 1 ? onIz().slice(a.i) : null;
}
// Ön izin o kısmından (C) hareket saati { ts, yk }
function onIzKalkis(C) {
  const I = C.slice(),
    bas = noktaYeri(0);
  if (hav(I[0], bas) < ucYan()) I[0] = [bas[0], bas[1], I[0][2]];
  I.yakin = 1;
  return syKalkisSaati(I);
}
// Çıkıştan ayrılan araç sonra yakında toplanma yerinde durmuş (392 cikistanAyrildi)
const onIzTopladi = () => {
  const a = onIzAyrilis();
  return !!a && !!a.top;
};
// Şu an toplanma yerinde duruyor
const ucTopluyor = () => onIz().length > 0 && onIzDurus(onIz().length - 1);
/* Şerit açıkken "Yola çık"a basıldı (390 startStop): araç toplanma yerinde mi. Telefon kilitliydiyse son konum eskidir, yenisi beklenir */
async function ucToplandi() {
  if (Date.now() - GM.t > 20000) {
    const k = await benimKonum(5000);
    if (!k || k.dog > 100) return false;
    UC.sonT = Math.max(GM.t, Date.now());
    onIzEkle(k.ll, UC.sonT, k.dog);
  }
  return ucTopluyor();
}
// Duran (yarım kalan) intikalin son anı; ondan sonra gidilen yol ön izdedir
const ucSonAn = () => Math.max(0, ...EV.map(e => Math.max(+e.ts || 0, +e.bit || 0)), TR.l.length ? TR.l[TR.l.length - 1][2] : 0);
/* "Yola çık"a basıldı (390 startStop): basılmadan önce gidilen yol intikalin izine geçer. Çıkışta basıldıysa geçecek bir şey yoktur; başka
   telefondan devralınan intikalin izi onun aracınındır (devir). UC.kalk: YÇN toplanma yerine gelmediyse (giderken basıldı, bu hesap
   çıkışı değiştiremiyor) oradan hareket saati { ts, yk }, daha oradaysa {}; yoksa null (393 syKayittanKalkis) */
function onIzKat(devir) {
  UC.kalk = null;
  try {
    const g = UC.g,
      a = devir || gecilen.size ? null : onIzAyrilis(),
      C = a && onIzCikistan();
    if (a && a.top) UC.kalk = (C && onIzKalkis(C)) || {};
    izYukle();
    const L_ = devir
      ? []
      : gecilen.size
        ? onIz().filter(p => p[2] > ucSonAn())
        : C || (g && g.R === R && g.s - g.d > 1000 ? onIz().filter(p => p[2] >= g.t - 1000) : []);
    if (L_.length > 1) {
      const t = TR.l.length ? TR.l[TR.l.length - 1][2] : 0;
      L_.forEach(p => p[2] > t && izEkle(p, p[2]));
      store.set('it_iz_' + yon, TR.l);
    }
  } catch (_) {}
  onIzSil();
  ucKapat();
  store.del('it_ucHayir');
  UC.g = null;
}

// ---- Soru ----
/* Araç yola çıkmış mı: { t: hareket saati (bilinmiyorsa 0), devam: durdurulmuş intikal sürüyor, yeni: önceki yarım kalmış, çıkıştan yeniden
   ayrılınmış }; değilse null. sn: bu konumun anı */
function ucNe(ll, dog, sn) {
  const topluyor = ucTopluyor();
  if (UC.g && (UC.g.R !== R || sn - UC.g.k > 30000 || topluyor)) UC.g = null;
  if (topluyor) return null;
  const bas = noktaYeri(0),
    top = CUM[CUM.length - 1],
    r = projeSurekli(ll, UC.g ? UC.g.s : prog);
  if (r.off < Math.max(150, dog * 2)) {
    if (!UC.g || r.d < UC.g.d - 300) UC.g = { d: r.d, s: r.d, t: sn, k: sn, R };
    else Object.assign(UC.g, { s: r.d, k: sn });
  }
  const son = noktaYeri(last());
  // varışa gelmiş ("Yol tarifi"yle gidip onu orada bitirmiş olabilir): sorulacak yol kalmadı
  if (hav(ll, son) < 1000 || (r.off < 300 && top - r.d < 1000)) return null;
  const ileri = UC.g && UC.g.k === sn ? UC.g.s - UC.g.d : 0, // güzergah boyunca varışa doğru gidilen
    C = onIzCikistan(),
    eski = gecilen.size ? ucSonAn() : 0;
  if (C && C[0][2] >= eski - 60000) {
    const I = C.concat([[ll[0], ll[1], sn]]);
    let m = 0;
    for (let i = 1; i < I.length; i++) m += hav(I[i - 1], I[i]);
    const yolda = ileri >= 300 && r.d >= 1000,
      baska = m >= 5000 && hav(bas, son) - hav(ll, son) >= m * 0.6; // başka yoldan varışa gidiyor
    if (m < 1500 || hav(bas, ll) < 1000 || !(yolda || baska)) return null;
    const h = onIzKalkis(I);
    return { t: h && !h.yk ? h.ts : 0, yeni: eski ? 1 : 0 };
  }
  // durdurulmuş intikal: durdurulduktan sonra bir süre duran araç, kaldığı yerden ileri gidiyor
  if (eski) return UC.dur > eski && ileri >= 300 && r.d >= prog + 1500 ? { t: 0, devam: 1 } : null;
  return ileri >= 2000 && r.d >= 3000 ? { t: 0 } : null;
}
// Haritanın GPS kipinden her konumda (392 cikisYer)
function ucKonum(ll, dog) {
  try {
    if (!ucUygun()) return ucKapat();
    const an = Date.now();
    /* yerinde duruyor ya da son konumundan beri 3 dakika geçmiş. Molada "Durdur"dan sonra uygulama kapanıp açıldıysa son konum intikalinkidir;
       giderken bilerek durdurulan intikalde de odur: araç hiç durmadıysa "Yola devam mı?" sorulmaz */
    if (an - YCO.t > 180000 || GM.t - Math.max(UC.sonT, gecilen.size ? ucSonAn() : 0) > 180000) UC.dur = an;
    UC.sonT = GM.t;
    onIzEkle(ll, GM.t, dog);
    if (an - UC.bak < 3000 || UC.is || document.hidden || dog > 100) return;
    const h = store.get('it_ucHayir');
    if (h && h[2] && hav(ll, h[2]) < 300) store.del('it_ucHayir'); // çıkışa dönülmüş: bundan sonraki çıkış asıl çıkış olabilir
    UC.bak = an;
    UC.is = 1;
    ucBak(ll, dog)
      .catch(() => {})
      .finally(() => (UC.is = 0));
  } catch (_) {}
}
// "Yola çık" yerine "Yol tarifi"yle gidene de sorulur: yönlendirme sürerken şerit onun bandının altında durur
const ucMesgul = () => ycoMesgul(document.body.classList.contains('ytYolda'));
async function ucBak(ll, dog) {
  const an = Date.now(),
    ne = ucNe(ll, dog, GM.t);
  if (UC.acik) {
    // araç çıkışa döndü, toplanma yerinde duruyor ya da başka yöne gitti: soru kalkar; kısa süre belirsiz kalan (yoldan çıkıp tesise giren) beklenir
    if (ne) {
      UC.neT = an;
      ucYaz(ne);
    } else if (hav(ll, noktaYeri(0)) < 500 || ucTopluyor() || an - UC.neT > 20 * 60000) return ucKapat();
  } else if (!ne || !(GM.sp > 4 || GM.ham > 6) || ucMesgul() || ucHayirMi() || (CFG && CFG.c && !hesapVar())) return;
  // başka telefon yürütüyor mu (en çok dakikada bir); yanıt alınamıyorsa 5 dakika beklenir
  if (an - UC.sor >= 60000) {
    UC.sor = an;
    const b = KAPALI ? null : await cikisBaskaYurutuyor(true);
    UC.baska = b ? 1 : 0;
    UC.bos = b === undefined ? UC.bos || an : 0;
    if (b) return ucKapat();
  }
  if (UC.acik) return ne && ucSoz();
  if (UC.baska || (UC.bos && Date.now() - UC.bos < 5 * 60000) || !ucUygun() || ucMesgul() || document.hidden) return;
  UC.neT = an;
  UC.acik = Date.now();
  ucYaz(ne);
  katDegisti(true); // altındaki haritaya uzanan parmak düğmeye basmış olmaz (005)
  sinifYaz($('ucBant'), 'acik', true);
  ucSoz();
}
// Şeridin yazısı; açıkken de güncel kalır: toplanma yerinde kilitlenen telefon yolda açılınca yazılacak hareket saati değişir
function ucYaz(ne) {
  UC.ne = ne;
  yaz($('ucAd'), ne.devam ? 'Yola devam mı?' : 'Yola çıktınız mı?');
  yaz(
    $('ucYazi'),
    ne.devam ? 'İntikal durdurulmuş.' : 'İntikal daha başlatılmadı.' + (ne.t ? ' Hareket saati ' + hm(ne.t) + ' yazılacak.' : '')
  );
  yaz($('ucEvet'), ne.devam ? 'Evet, sürdür' : 'Evet, başlat');
}
/* Şerit açılınca, yanıtsız kalırsa 10 dakika sonra bir kez daha söylenir. "Yol tarifi" sürerken dönüşün sözü (512) önce gelir: bu, dönüşten ya da
   o sözden sonra söylenir */
function ucSoz() {
  const an = Date.now();
  if (UC.soz > 1 || (UC.soz && an - UC.sozT < 10 * 60000) || ygYakin() || an - YG.sozT < 6000) return;
  UC.soz++;
  UC.sozT = an;
  soyle(
    UC.ne && UC.ne.devam
      ? 'İntikal durdurulmuş durumda, yola devam ediyorsanız ekrandaki Evet düğmesine basın.'
      : 'İntikal daha başlatılmadı, yola çıktıysanız ekrandaki Evet düğmesine basın.',
    'uc',
    5
  );
}
function ucKapat() {
  if (!UC.acik) return;
  UC.acik = UC.soz = 0;
  katDegisti(false);
  sinifYaz($('ucBant'), 'acik', false);
}
$('ucHayir').onclick = () => {
  store.set('it_ucHayir', [ucVaris(), Date.now(), noktaYeri(0)]);
  ucKapat();
};
$('ucEvet').onclick = () => {
  startStop({ elle: 1 }); // şerit açıkken basılan "Yola çık" da aynıdır: çıkış plandaki yerinde kalır (390)
  ucKapat();
};
