// ===== Unutulan "Yola çık" (v275) =====
/* Araç yola çıkmış ama "Yola çık"a basılmamışsa intikal başlamıyordu: konum ve haber gitmiyor, sonradan basılınca geçilen noktaların saati
   tahminle yazılıyordu. İki parçası vardır:
   - Ön iz (it_onIz: [[enlem, boylam, an]]): ana düğme "Yola çık" derken gidilen yol, yüklü güzergah için 150 m'de bir yazılır. Yalnız bu
     telefonda durur, hiçbir yere gönderilmez; 6 saatten eskisi atılır, yola çıkınca silinir. "Yola çık"a geç basılınca çıkıştan sonraki
     kısmı intikalin izine geçer (onIzKat; 390 startStop): hareketin ve geçilen noktaların saati gerçektir, araç başka yoldan geldiyse
     güzergah o yola göre şekillenir (393).
   - Soru (#ucBant): araç plandaki çıkıştan ayrılmış, varışa doğru gidiyorsa üstte "Yola çıktınız mı?" şeridi açılır, sesle de söylenir.
     İntikal kendiliğinden başlatılmaz: aynı yoldan keşfe ya da başka işe giden telefon komutanlara yanlış haber gönderir, konumunu
     istemeden paylaşırdı. "Evet, başlat" plandaki çıkışı yerinden oynatmaz; "Hayır" 6 saat boyunca bir daha sordurmaz. Molada "Durdur"a
     basıp yeniden başlatmayı unutana da sorulur. Konvoyu başka telefon yürütüyorsa sorulmaz; şerit açıkken o başlatırsa kalkar.
   Ölçüler: çıkış bu telefonla görüldüyse 1,5 km; uygulama yolda açıldıysa güzergah boyunca 2 km; planlanandan başka yoldan gidiliyorsa
   varışa yaklaşılan 5 km. Varışa son 1 km kala sorulmaz. */
/* iz: ön iz (daha okunmadıysa null) · izT: saklandığı an, izYeni: saklanmamış nokta var · g: güzergahın yolunda görüldüğü kesintisiz bölüm
   { d: başladığı metre, s: son metre, t: başladığı an, k: son görüldüğü an, R: ait olduğu çizgi } · dur: en son ne zaman duruyordu ·
   sonT: son konumun anı · bak: son bakılan an · is: bakılıyor · sor: başkası yürütüyor mu diye sorulan an, bos: ne zamandır yanıt yok ·
   baska: yürütüyor · ne: sorunun dayanağı (ucNe), neT: son geçerli olduğu an · acik: şeridin açıldığı an · soz: kaç kez söylendi, sozT:
   son söylendiği an */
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
  sozT: 0
};
const UC_SURE = 6 * 3600e3;
// "Hayır" denen intikal varışıyla bilinir (it_ucHayir: [varışın yeri, an]): çıkış yerinden oynayınca yeniden sorulmaz, başka yere gidişte sorulur
const ucVaris = () =>
  noktaYeri(last())
    .map(x => (+x).toFixed(3))
    .join();
const ucHayirMi = () => {
  const h = store.get('it_ucHayir');
  return Array.isArray(h) && h[0] === ucVaris() && Date.now() - h[1] < UC_SURE;
};
// Bu telefonda süren iş yok, yüklü güzergaha "Yola çık" denebilir
const ucUygun = () => RC.ilk === 0 && anaYolDurum() === 'basla' && WPD.length > 1 && !varisVar() && !$('simOn').checked;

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
function onIzEkle(ll, t, dog) {
  const L_ = onIz(),
    s = L_[L_.length - 1];
  if (!(t > 0) || dog > 100 || (s && (t <= s[2] || hav(s, ll) < Math.max(150, dog)))) return;
  L_.push([+(+ll[0]).toFixed(5), +(+ll[1]).toFixed(5), Math.round(t)]);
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
addEventListener('pagehide', onIzSakla);
document.addEventListener('visibilitychange', () => document.hidden && onIzSakla());
setTimeout(() => !onIz().length && onIzSil(), 6000); // süresi geçmiş kayıt telefonda kalmaz
/* Ön izin, plandaki çıkıştan son ayrılıştan beri olan kısmı; ilk noktası çıkışın yanındadır. Telefon çıkışta görülmediyse ya da oradan daha
   ayrılmadıysa null. Çıkıştan sonra 5 km içinde 45 dakika durulduysa konvoy orada toplanmıştır: çıkıştan hareket saati o değildir */
function onIzCikistan() {
  const L_ = onIz(),
    bas = noktaYeri(0),
    Y = Math.min(300, yakinM());
  let i = L_.length - 1;
  while (i >= 0 && hav(L_[i], bas) >= Y) i--;
  if (i < 0 || i === L_.length - 1) return null;
  for (let j = i + 1; j + 1 < L_.length && hav(L_[j], bas) < CIKIS.sormadan; j++)
    if (L_[j + 1][2] - L_[j][2] > 45 * 60000 && hav(L_[j], L_[j + 1]) < 3000) return null;
  return L_.slice(i);
}
// Duran (yarım kalan) intikalin son anı; ondan sonra gidilen yol ön izdedir
const ucSonAn = () => Math.max(0, ...EV.map(e => Math.max(+e.ts || 0, +e.bit || 0)), TR.l.length ? TR.l[TR.l.length - 1][2] : 0);
/* "Yola çık"a basıldı (390 startStop): basılmadan önce gidilen yol intikalin izine geçer. Çıkışta basıldıysa geçecek bir şey yoktur; başka
   telefondan devralınan intikalin izi onun aracınındır (devir) */
function onIzKat(devir) {
  try {
    const g = UC.g;
    izYukle();
    const L_ = devir
      ? []
      : gecilen.size
        ? onIz().filter(p => p[2] > ucSonAn())
        : onIzCikistan() || (g && g.R === R && g.s - g.d > 1000 ? onIz().filter(p => p[2] >= g.t - 1000) : []);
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
  if (UC.g && (UC.g.R !== R || sn - UC.g.k > 30000)) UC.g = null;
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
    I[0] = [bas[0], bas[1], I[0][2]];
    I.yakin = 1;
    const h = syKalkisSaati(I);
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
    if (an - YCO.t > 180000 || (UC.sonT && GM.t - UC.sonT > 180000)) UC.dur = an;
    UC.sonT = GM.t;
    onIzEkle(ll, GM.t, dog);
    if (an - UC.bak < 3000 || UC.is || document.hidden || dog > 100) return;
    UC.bak = an;
    UC.is = 1;
    ucBak(ll, dog)
      .catch(() => {})
      .finally(() => (UC.is = 0));
  } catch (_) {}
}
async function ucBak(ll, dog) {
  const an = Date.now(),
    ne = ucNe(ll, dog, GM.t);
  if (UC.acik) {
    // araç çıkışa döndü ya da başka yöne gitti: soru kalkar; kısa süre belirsiz kalan (yoldan çıkıp tesise giren) beklenir
    if (ne) UC.neT = an;
    else if (hav(ll, noktaYeri(0)) < 500 || an - UC.neT > 20 * 60000) return ucKapat();
  } else if (!ne || !(GM.sp > 4 || GM.ham > 6) || ycoMesgul() || ucHayirMi() || (CFG && CFG.c && !hesapVar())) return;
  // başka telefon yürütüyor mu (en çok dakikada bir); yanıt alınamıyorsa 5 dakika beklenir
  if (an - UC.sor >= 60000) {
    UC.sor = an;
    const b = KAPALI ? null : await cikisBaskaYurutuyor(true);
    UC.baska = b ? 1 : 0;
    UC.bos = b === undefined ? UC.bos || an : 0;
    if (b) return ucKapat();
  }
  if (UC.acik) return ne && ucSoz();
  if (UC.baska || (UC.bos && Date.now() - UC.bos < 5 * 60000) || !ucUygun() || ycoMesgul() || document.hidden) return;
  UC.ne = ne;
  UC.neT = an;
  UC.acik = Date.now();
  yaz($('ucAd'), ne.devam ? 'Yola devam mı?' : 'Yola çıktınız mı?');
  yaz(
    $('ucYazi'),
    ne.devam ? 'İntikal durdurulmuş.' : 'İntikal daha başlatılmadı.' + (ne.t ? ' Hareket saati ' + hm(ne.t) + ' yazılacak.' : '')
  );
  yaz($('ucEvet'), ne.devam ? 'Evet, sürdür' : 'Evet, başlat');
  katDegisti(true); // altındaki haritaya uzanan parmak düğmeye basmış olmaz (005)
  sinifYaz($('ucBant'), 'acik', true);
  ucSoz();
}
// Şerit açılınca, yanıtsız kalırsa 10 dakika sonra bir kez daha söylenir
function ucSoz() {
  const an = Date.now();
  if (UC.soz > 1 || (UC.soz && an - UC.sozT < 10 * 60000)) return;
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
  store.set('it_ucHayir', [ucVaris(), Date.now()]);
  ucKapat();
};
$('ucEvet').onclick = () => {
  startStop({ elle: 1 }); // şerit açıkken basılan "Yola çık" da aynıdır: çıkış plandaki yerinde kalır (390)
  ucKapat();
};
