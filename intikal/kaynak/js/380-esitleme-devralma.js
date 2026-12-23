// ===== Devralma ve elle işlemler: yedek kaynak, otomatik devralma, "geçildi / varıldı / mola bitti" düğmesi, yolda mola =====
/* İzlerken görülenler (v260). Yürütenin telefonu kilitliyken hareketi, geçişleri, molanın bittiğini ve varışı o yazamaz; komutanın telefonu
   bunları arka plandan gelen yerden (230) ve izden okuyup yalnız kendi ekranında ve notunda gösterir. Olay yazılmaz, yayınlanmaz: yürüten
   telefon açılınca onun yazdığı geçerlidir. v259'da o telefon açılana dek komutanda araç yolun yarısındayken not "henüz intikale
   başlanmamıştır" diyor, moladan kalkan konvoy "Molada", varan konvoy "0 m · ~10.08 varış" görünüyordu.
   CS.gorAn { sıra: { ts, yk } }: geçişler (0: hareket) · CS.gorMola { ts, bit }: biten mola · CS.gorKon: konaklama · CS.gorVar: varış anı */
/* Yürütenden yayın geldi (o; olayları EV'dedir; taze: içindeki konum da yeni). Görülenler bir intikalindir; güzergah değişince noktaların
   sırası değişebilir: saatler izden yeniden okunur. Yürüten bir olayı yazdıysa onunki geçerlidir. Telefonunu yeni açmışsa önce izini okur
   (393 syIzBekle): o zamana dek görülen geçişler durur, araç bitişten uzaktaysa görülen varış ancak bir buçuk dakika sonra kalkar */
function gorYayin(o, taze) {
  const kim = [o.sb, o.y, gzIid()].join('|');
  if (kim !== CS.gorKim) {
    CS.gorKim = kim;
    CS.gorMola = CS.gorAn = CS.gorKon = null;
    CS.gorAy = CS.gorVar = 0;
  }
  if (CS.gorPv !== CFG.pv) CS.gorAn = null;
  CS.gorPv = CFG.pv;
  CS.gorBakT = 0;
  gorKonYaz(o, taze);
  gorMolaYaz();
  const A = CS.gorAn || {},
    kal = CUM[CUM.length - 1] - prog;
  for (const k in A)
    if (EV.some(e => e.k === +k && e.t === 'gec')) delete A[k];
    else if (taze && prog > WPD[k] + yakinM()) gecilen.add(+k);
  if (!CS.gorVar || !taze || kal < 300 || (kal < yakinM() && !(speed > 1.5))) CS.gorTazeT = 0;
  else if (!CS.gorTazeT) CS.gorTazeT = Date.now();
  else if (Date.now() - CS.gorTazeT > 90000) CS.gorVar = 0;
}
// İzlerken izden okunan geçiş { ts, yk }; yoksa undefined
function gorGecis(k) {
  return watchId == null && CS.izle && !CS.baskaYol && CS.gorAn ? CS.gorAn[k] : undefined;
}
// Geride kalan noktalar geçilmiş görünür, saatleri izdendir; bulunamayan ya da tahmini saate dakikada bir yeniden bakılır
function izlenenGecis() {
  const Y = yakinM(),
    an = Date.now(),
    n = gecilen.size;
  for (let k = 0; k < last(); k++) if (prog > WPD[k] + Y) gecilen.add(k);
  if (n === gecilen.size && an - (CS.gorBakT || 0) < 60000) return;
  CS.gorBakT = an;
  const S = [...gecilen]
    .filter(k => k < last() && !(gorGecis(k) && !gorGecis(k).yk) && !EV.some(e => e.k === k && e.t === 'gec'))
    .sort((a, b) => a - b);
  let I = null;
  for (const k of S) {
    if (k && !hareketK()) return;
    const g = sySaat(k, (I = I || syIz()));
    if (!g) continue;
    (CS.gorAn = CS.gorAn || {})[k] = g;
    if (!k) I = null; // iz artık bu hareketten başlar
  }
}
/* Moladan kalkış: koşul yürüten telefondakiyle aynıdır (252 molaAyrildi, iki konum üst üste), saat izdendir. Konvoyun yeri (prog) daha
   ilerletilmeden çağrılır; konaklamada ileri gidilen yol mola yerinden ölçülür. İki konum izde de aranır: araç çoktan yoldayken açılan
   uygulama, ilk okumada hız daha bilinmediği için 5 dakika "Konaklama" yazıyordu */
function izlenenMola(ll, t, sp, acc) {
  const m = yolMola(),
    yer = m && (m.ll || lastFix);
  if (!yer) return (CS.gorAy = 0);
  const p0 = projeSurekli(yer, prog).d,
    ayrildi = (q, z, s, a) => molaAyrildi(m, hav(yer, q), a, s, q, z, p0),
    once = CS.gorAy;
  CS.gorAy = ayrildi(ll, t, sp, acc || 30) ? once || t : 0;
  let n = 0;
  const izde = TR.l.some((p, i) => {
    const o = TR.l[i - 1];
    if (!o || o[2] <= m.ts) return false;
    n = ayrildi(p, p[2], hav(o, p) / Math.max(1, (p[2] - o[2]) / 1000), 50) ? n + 1 : 0;
    return n > 1;
  });
  if (!izde && !(once && CS.gorAy && t > once)) return;
  CS.gorAy = 0;
  CS.gorMola = { ts: m.ts, bit: Math.max(m.ts + 60000, syKalkti(yer, m.ts) || t) };
  gorMolaYaz();
}
// Görülen kalkış, yayından gelen mola kaydına yazılır (yaz: 0 ise kaldırılır: yürütenin kendi kaydı gelince olay yine duyurulsun)
function gorMolaYaz(yaz = 1) {
  const g = CS.gorMola,
    e = g && EV.find(x => x.t === 'mx' && x.ts === g.ts);
  if (!e || watchId != null) return;
  if (!yaz) {
    if (e.bit === g.bit) delete e.bit;
  } else if (!e.bit) {
    e.bit = g.bit;
    g.e = e; // kalkışı bu telefon gördü (090: duyurulmaz)
  }
}
/* Konaklama: akşam yolda kilitlenen telefon onu da yazamaz. Araç planlanan gecenin yerinde 15 dakikadır (yürüten telefondaki koşul: 450
   akilliMola) ya da bir yerde geceyi geçirecek kadar (252 geceyiGecirdi) duruyorsa konaklıyordur: komutanda gece yarısından sonra "Konum yok"
   yazıyor, sabah varış bir gün sonraya atlıyordu. Kaydı EV'de olağan konaklama gibi durur (bant, varış, not); kalkış izlenenMola'dan görülür */
function izlenenKonak() {
  if (!uzakYerinde() || !IZ.okT || CS.baskaYol || CS.uzakSon || yolMola() || varisVar() || gorVaris()) return;
  const an = Date.now(),
    h = hareketK();
  if (!h || !lastFix || !R.length || hav(lastFix, R[R.length - 1]) < 3000) return;
  izYukle();
  let t = lastFixT;
  for (let i = TR.l.length - 1; i >= 0 && hav(TR.l[i], lastFix) < 500; i--) t = Math.min(t, TR.l[i][2]);
  for (const m of EV) if (m.t === 'mx' && m.bit > t) t = m.bit; // yürütenin orada bitirdiği mola ayrı durur
  if (t < h.ts || an - t < 15 * 60000 || an - t > 24 * 3600e3) return;
  const e = { k: 0, t: 'mx', ts: t, ll: lastFix.slice(), oto: 1, kon: 1, ilce: molaAdi(lastFix) },
    k = molaYeriYaz(e, projeArac(lastFix, prog).d);
  if (konakNoktasi(k) && !konaklandi(k, t)) {
    if (konakPlanSaat()) e.kalk = konakOneri(t);
  } else if (!geceyiGecirdi(t, an)) return;
  EV.push((CS.gorKon = e));
  render(false);
  kmtYaz();
}
setInterval(izlenenKonak, 60000);
/* Görülen konaklama, yeni yayının olaylarına yeniden konur; yürütenin o geceye ait kendi kaydı gelince ya da takip durdurulunca kalkar. Telefonunu
   yolda açan yürüten kaydını birazdan yazar: o zamana dek araç oradan ayrılmış görünür */
function gorKonYaz(o, taze) {
  const g = CS.gorKon,
    an = Date.now(),
    b = CS.gorMola && g && CS.gorMola.ts === g.ts ? CS.gorMola.bit : 0;
  if (!g) return;
  EV = EV.filter(e => e !== g); // yedek kaynaktan gelen yayına bu telefonun olayları eklenir (090)
  if (o.son || EV.some(e => e.t === 'mx' && (e.bit || an) > g.ts && e.ts < (b || an))) return (CS.gorKon = null);
  if (taze && !b && o.ll && hav(o.ll, g.ll) > 2000)
    CS.gorMola = { ts: g.ts, bit: Math.max(g.ts + 60000, syKalkti(g.ll, g.ts) || lastFixT) };
  EV.push(g);
}
// Varış: koşul yürüten telefondakiyle aynıdır (390 varisKosulu), saat izdendir
function izlenenVaris() {
  if (!gecilen.has(0) || CUM[CUM.length - 1] - prog >= yakinM()) return;
  const g = syVarisSaati();
  if (bitisteMi() || (g && !yolMola() && lastFixT - g.ts > 300000)) CS.gorVar = g ? g.ts : CS.gorVar || lastFixT;
}
/* Vardıktan sonra araçla başka yere gidildiyse (sürücü evine; telefonu hâlâ kilitli) o yol intikalin değildir: izlenmez, çizilmez, araç bitişte
   kalır. Bu telefon sonradan açıldıysa varış izdedir (393). ll: aracın şimdiki yeri. Dönüş: { ll: bitiş, t: oradaki son an }, yoksa null */
function gorAyrildi(ll) {
  const son = R[R.length - 1];
  if (!son || varisVar() || hav(ll, son) < Math.max(1500, yakinM())) return null;
  const g = gorVaris() ? { ts: CS.gorVar, cik: lastFixT } : syIzdeVaris();
  if (!g) return null;
  CS.gorVar = g.ts;
  izKes(g.cik);
  return { ll: son.slice(), t: g.cik };
}
/* Varışı yazılmış intikalin bittiği an: aracın varıştan sonra bitişte görüldüğü son an. Sonrası intikalin değildir (sürücü araçla evine,
   alışverişe gider): komutanda izlenmez, çizilmez; yürütenin izine ve son yayınına girmez (v260). Varış yazılmadıysa 0 */
function bitisAn() {
  const e = EV.find(x => x.t === 'var' && x.k === last()),
    son = R[R.length - 1];
  if (!e || !son) return 0;
  const Y = Math.max(1500, yakinM());
  let t = e.ts;
  izYukle();
  for (const p of TR.l) {
    if (p[2] < e.ts) continue;
    if (hav(p, son) > Y) return t;
    t = p[2];
  }
  return lastFixT > t && lastFix && hav(lastFix, son) <= Y ? lastFixT : t;
}
// İzlenen konvoyun görülen ama daha yazılmamış varışı (ms); yoksa 0
function gorVaris() {
  return watchId == null && CS.izle && !CS.baskaYol && CS.gorVar && !varisVar() ? CS.gorVar : 0;
}
// Görülen geçişlerin ve varışın maddeleri: not yazılırken eklenir (060 siraliIT); yürütenin maddesi gelince o geçerlidir
function gorMadde() {
  if (watchId != null || !CS.izle || CS.baskaYol) return [];
  const E = Object.entries(CS.gorAn || {}).map(([k, g]) => ({ k: +k, t: 'gec', ts: g.ts })),
    v = gorVaris(),
    g = CS.gorMola,
    m = g && EV.find(x => x.t === 'mx' && x.ts === g.ts),
    b = m && 'me' + m.ts,
    n = EV.includes(CS.gorKon) && CS.gorKon;
  if (v) E.push({ k: last(), t: 'var', ts: v });
  const L_ = E.filter(
    e => e.k > 0 && !SIL.includes(e.k + e.t) && !IT.some(i => i.key === e.k + e.t) && !EV.some(x => x.k === e.k && x.t === e.t)
  ).map(e => ({ id: 'a' + e.k + e.t + e.ts, ts: e.ts, txt: evCumle(e), key: e.k + e.t }));
  if (n) L_.push({ id: 'mb' + n.ts, ts: n.ts, key: '', txt: molaBasCumle(n) });
  if (b && m.bit && !m.notta && molaNotta(m, hareketK()) && !SIL.includes(b) && !IT.some(i => i.id === b))
    L_.push({ id: b, ts: m.bit, key: '', txt: molaBitCumle(m) });
  return L_;
}
/* Yedek kaynak (R2-30): izlenen yayın 3 dakikadır gelmiyorsa ya da yayıncının konumu donmuşsa (GPS'i kesik, 090 anaDonuk), konvoya araç
   olarak katılmış telefonların konumu görüntüyü sürdürür. Adaylar: güzergaha 3 km içinde, son 2 dakikada konum vermiş konvoy araçları (duranlar
   da); seçilen, adayların ortancasıdır (öncü araç ekranı öne sıçratmasın), gidiyor ve öndeyse alınır; son bilinen ilerlemenin en çok
   15 km + geçen süre × 35 m/sn ilerisi kabul edilir. İzleyicide olay ve saat yazılmaz; olaylar ana yayından beklenir. Hareketten önce, molada
   ve varıştan sonra bakılmaz. v258'de ana araç kırmızı ışıkta dururken bile yalnız giden araçlara bakılıyordu: 2,5 km öndeki tek araç konvoyu
   komutanın ekranında öne taşıyor, varışa gidince intikali "tamamlandı" yapıyordu. */
function yedekKaynak() {
  if (watchId != null || !CS.izle || typeof AR === 'undefined' || !AR.L || !AR.L.length || !R.length) return;
  const an = Date.now();
  if (!gecilen.has(0) || varisVar() || yolMola()) return;
  if (CS.yayinAlT && an - CS.yayinAlT < 3 * 60000 && !CS.anaDonuk) return;
  if (izYas(IZ.t) < 3 * 60000 || uzakDurur()) return; // ana aracın yeri arka plan konumundan geliyor ya da araç duruyor (230)
  const b = CS.taban || {},
    sinir = 15000 + 35 * Math.max(0, (an - (b.al || an)) / 1000);
  const A = [];
  AR.L.forEach(o => {
    if (!o.ll || !o.t || an - o.t > 2 * 60000 || o.tur === 'kisi' || o.tur === 'bagimsiz')
      return; /* yaya ve bağımsız araç konvoyun yerine geçmesin */
    const r = projeSurekli(o.ll, prog);
    if (r.off < 3000) A.push({ d: r.d, o });
  });
  if (!A.length) return;
  A.sort((x, y) => x.d - y.d);
  const en = A[(A.length - 1) >> 1];
  if (!(en.o.sp > 3) || en.d <= prog + 200 || en.d - prog > sinir) return;
  CS.yedekT = an;
  prog = en.d;
  lastFix = en.o.ll;
  lastFixT = en.o.t;
  speed = en.o.sp;
  CS.taban = { p: en.d, t: en.o.t, sp: en.o.sp, al: an };
  izlenenGecis();
  RC.cizgi = '';
  render(false);
  kmtYaz();
  if (!CS.yedekUy) {
    CS.yedekUy = 1;
    toast('Konvoy konumu araç telefonundan alınıyor (' + (en.o.plaka || en.o.ad || 'araç') + ')');
  }
}
setInterval(() => {
  try {
    yedekKaynak();
  } catch (_) {}
}, 10000);
/* Otomatik devralma (R3-06): bu telefon konvoya araç olarak katılmış ve konumunu paylaşıyorsa, güzergahta 90 sn'dir 8 m/sn'den
   hızlı gidiyorsa, etkin intikalin (yayını görülmüş, hareket etmiş, varmamış) yayını 3 dakikadır gelmiyorsa ve bu telefon
   konvoyun son bilinen yerinin 1,5 km'den fazla ilerisindeyse takip bu telefona geçer. Araç olarak katılmamış izleyici
   telefon takibi hiçbir zaman kendiliğinden almaz; konum yalnız araç paylaşımından okunur (ayrıca konum izlenmez).
   Molada (v259): mola yerinde bekleyen başka bir araç görülüyorsa bu araç yakıta ya da keşfe gitmiştir, takip geçmez; görülmüyorsa bir kez
   sorulur. Konaklamada hiç geçmez. v258'de molada yakıta giden araç takibi alıyor, herkese "mola tamamlandı, konvoy hareket etti" gidiyordu */
const OD = { hizT: 0, mola: 0, soru: 0 };
// Otomatik devralma denetimi (15 sn'de bir)
async function odKontrol() {
  try {
    if (watchId != null || !CS.izle || !(CFG && CFG.c) || !hesapVar() || typeof AR === 'undefined' || AR.w == null || !AR.ll || !R.length) {
      OD.hizT = 0;
      return;
    }
    const an = Date.now();
    if (!AR.ft || an - AR.ft > 60000) return;
    if (AR.sp > 8) OD.hizT = OD.hizT || an;
    else if (!(AR.sp >= 3)) OD.hizT = 0;
    if (!OD.hizT || an - OD.hizT < 90000) return;
    if (!CS.yayinAlT || !gecilen.has(0) || varisVar() || gorVaris()) return;
    // yayının yaşı sunucu saatindendir: saati ileri olan telefon süren yayını eski sanıp takibi almasın, yeni yayın da 3 dk gelmemiş olmalı
    // IZ.t: telefonu kilitli, arka plan konumu geliyor; araç duruyorsa o da uyur (230 uzakDurur)
    if (an - Math.max(CS.yayinAlT, CS.yayinGelT || 0) < 3 * 60000 || izYas(IZ.t) < 3 * 60000 || uzakDurur()) return;
    const r = projeSurekli(AR.ll, prog),
      m = yolMola();
    if (r.off > 3000 || r.d < prog + 1500 || OD.soru) return;
    if (m) {
      const bekleyen = o =>
        o.ll && o.tur !== 'kisi' && (an - o.t < 10 * 60000 || izUyur(o)) && !(o.sp > 1.5) && hav(o.ll, m.ll || pointAt(prog)) < 1500;
      if (konakUykusu() || OD.mola === m.ts || AR.L.some(bekleyen)) return;
      OD.mola = m.ts;
      OD.soru = 1;
      const evet = await onay('Konvoy hareket etti mi?', 'Konvoy molada görünüyor. Hareket ettiyse takibi bu telefon sürdürür.', {
        evet: 'Evet, hareket etti',
        hayir: 'Hayır, molada'
      }).finally(() => (OD.soru = 0));
      if (!evet || watchId != null || AR.w == null || !CS.izle) return;
    }
    OD.hizT = 0;
    if (store.get('it_izle')) {
      try {
        store.set('it_izle', 0);
      } catch (_) {}
    }
    await startStop();
    if (watchId == null) return;
    toast('Konvoy takibi bu telefona geçti (araçla hareket ediyorsunuz)');
    soyle('Konvoy takibi bu telefona geçti.');
  } catch (_) {}
}
setInterval(odKontrol, 15000);
// Nokta düğmesinin içi: üst satır (yanında tahmini saat; dar ekranda saat değil yazı kısalır), nokta adı ve eylem. Noktaya yaklaşınca ve
// molada bütünü görünür; öbür zamanlarda düğme kısadır ("YKN-1 Geçildi", 97): adı ve saati üstteki bantta ve nokta listesinde yazar.
// Nokta adı <strong> içindedir (güzergâh sınaması "#bNokta strong" okur); ad_ dizi ise [kod, ad]
function noktaIc(ust, ad_, ikon, eylem, saat) {
  return (
    '<span class="tkp-nokta"><small class="tkp-nokta-ust"><span class="kes">' +
    esc(ust) +
    '</span>' +
    (saat ? '<span class="tkp-nokta-saat"> · ~' + esc(saat) + '</span>' : '') +
    '</small><strong class="tkp-nokta-ad kes">' +
    (Array.isArray(ad_) ? esc(ad_[0]) + '<span class="tkp-nokta-yer"> ' + esc(ad_[1]) + '</span>' : esc(ad_)) +
    '</strong></span><span class="tkp-nokta-eylem">' +
    ik(ikon) +
    esc(eylem) +
    '</span>'
  );
}
// Paneldeki "geçildi / varıldı / mola bitti" ve "mola ver" düğmelerini günceller
function noktaDugme() {
  const b = $('bNokta'),
    mv = $('bMolaVer'),
    ym = yolMola();
  let h = null;
  try {
    h = noktaHedef();
  } catch (_) {}
  if (watchId == null) {
    gizle(b, true);
    gizle(mv, true);
    return;
  }
  if (ym) {
    // ikinci düğme: molada "Konakla" (süren mola konaklama olur), konaklamada kalkış saati (252)
    gizle(mv, false);
    gizle(b, false);
    sinifYaz(b, 'tkp-mola', true);
    htmlYaz(mv, ik(ym.kon ? 'saat' : 'otel') + '<span>' + (ym.kon ? 'Kalkış saati' : 'Konakla') + '</span>');
    htmlYaz(
      b,
      noktaIc(
        ym.kon ? 'Konaklama · ' + konakYazi(ym) : 'Moladasınız',
        ym.ilce || yolMolaYer(ym),
        'oynat',
        !ym.kon ? 'Mola bitti' : molaCikista(ym) ? 'Konaklama bitti' : 'Yola devam'
      )
    );
    return;
  }
  if (!h) {
    gizle(b, true);
    gizle(mv, true);
    return;
  }
  gizle(mv, false);
  gizle(b, false);
  sinifYaz(b, 'tkp-mola', false);
  htmlYaz(mv, ik('kahve') + '<span>Mola ver</span>');
  const son = h.k === last();
  let saat = '';
  try {
    const e = eta(h.k);
    if (e && isFinite(e)) saat = hm(e);
  } catch (_) {}
  htmlYaz(b, noktaIc('Sıradaki kontrol noktası', [kod(h.k), ad(h.k)], son ? 'bayrak' : 'onay', son ? 'Varıldı' : 'Geçildi', saat));
}
// Nokta düğmesine basış: moladaysa mola biter; değilse sıradaki nokta geçildi (son noktada varıldı) olarak yazılır
async function noktaBas() {
  const ym = yolMola();
  if (ym) {
    // araç mola yerinden çoktan ayrıldıysa hareket saati o andır (252 molaCikis), düğmeye basılan an değil
    const now = Date.now(),
      ts = AM.cikT > ym.ts && AM.cikT < now ? molaCikis(ym) : now,
      ad_ = ym.kon ? 'Konaklama' : 'Mola';
    // çıkışta, hareketten önce: molanın bitmesi hareket değildir, hareket saati araç yola çıkınca yazılır (v260)
    const cik = molaCikista(ym);
    if (
      !(await onay(
        cik ? ad_ + ' bitsin mi?' : ad_ + ' bitişi',
        cik
          ? 'Hareket saati, araç yola çıkınca kendiliğinden yazılır.'
          : ad_ + ' bitişi ve hareket saati ' + saatGun(ts) + ' olarak yazılsın mı?',
        { evet: cik ? 'Bitir' : 'Saati yaz' }
      ))
    )
      return;
    // onay beklenirken mola kendiliğinden bitmiş olabilir: ikinci "mola sona ermiştir" maddesi yazılmaz (R2-15)
    if (ym.bit) {
      noktaDugme();
      return;
    }
    molaBitir(ym, ts, 1);
    sinifYaz($('bNot'), 'yeni', true);
    toast(cik ? ad_ + ' bitti' : ad_ + ' sonu bilgi notuna eklendi');
    render(false);
    noktaDugme();
    return;
  }
  const h = noktaHedef();
  if (!h) return;
  const now = Date.now(),
    son = h.k === last();
  if (
    !(await onay(kod(h.k) + ' ' + ad(h.k), (son ? 'Varış' : 'Geçiş') + ' saati ' + hm(now) + ' olarak yazılsın mı?', { evet: 'Saati yaz' }))
  )
    return;
  // onay beklenirken nokta kendiliğinden geçilmiş olabilir
  if (gecilen.has(h.k)) {
    noktaDugme();
    return;
  }
  // geride kalan noktalar (başlangıç dahil) konum örneklerinden ya da tahminle bulunan saatle geçilmiş sayılır
  for (let x = 0; x < h.k; x++)
    if (!gecilen.has(x)) {
      gecilen.add(x);
      const g = noktaGecisSaati(x, now);
      logEv(x, 'gec', g.ts, g.yk);
    }
  // noktanın gerçek yeri öğrenilir: yalnız taze, güzergahta ve noktaya 3 km'den yakın konumla (R2-24)
  const pi = ORD[h.k];
  if (!son && lastFix && !offRoute && lastFixT && now - lastFixT < 120000 && hav(lastFix, [+PTS[pi][4], +PTS[pi][5]]) < 3000) {
    CFG.po = CFG.po || {};
    CFG.po[pi] = lastFix.slice();
    store.set('it_cfg', CFG);
    WPD[h.k] = Math.max(prog, WPD[h.k - 1] || 0);
    pins[h.k].setLatLng(pointAt(WPD[h.k]));
    RC.hat = '';
  }
  gecilen.add(h.k);
  if (son) {
    logEv(h.k, 'var', now);
    if (watchId != null) CS.varisT = Date.now();
  } else {
    logEv(h.k, 'gec', now);
    EV.filter(e => e.k === h.k && e.t === 'gec').forEach(e => (e.el = 1)); // elle yazıldı: izden düzeltilmez (393)
    prog = Math.max(prog, WPD[h.k]); // 1,5 km ilerisi yazılıyordu: varışa az kala durulan noktada "Geçildi" intikali bitiriyordu (v259)
  }
  maddeTazele();
  saveProg();
  render(false);
  noktaDugme();
  yayinla(true);
}
// Yolda mola yeri cümlesi: "X mevkiinde" ya da "A – B arasında"
function yolMolaCumle(e) {
  const y = yolMolaYer(e);
  return e.yer ? y + ' mevkiinde' : y.replace(/arası$/, 'arasında');
}
// Yolda mola yeri: yakın nokta ya da iki nokta arası
function yolMolaYer(e) {
  if (e.yer) return e.yer;
  const k = e.k;
  return (k > 0 ? ad(k - 1) + ' – ' : '') + ad(k) + ' arası';
}
/* Mola başlatır (saat şimdi): kayıt, izleyenlere haber, bilgi notu maddesi, mola tedbirleri. Pencere (252 molaSor), "Durduk" (570) ve sesli
   komut çağırır; ayrıca onay sorulmaz. sec: konaklamada { kon: 1, kalk: planlanan kalkış } */
async function yolMolaBaslat(sec) {
  if (yolMola() || !noktaHedef()) return;
  const now = Date.now(),
    kon = !!(sec && sec.kon);
  setTimeout(() => {
    try {
      const k = kurallar();
      if (k && k.mola) kuralGoster('Molada alınacak tedbirler', k.mola);
    } catch (_) {}
  }, 800);
  const e = { k: 0, t: 'mx', ts: now };
  if (lastFix) e.ll = lastFix.slice();
  e.ilce = e.ll && molaAdi(e.ll); // bildirimde ve notta aynı yer adı yazsın (bildirim nokta adını, not ilçeyi yazıyordu)
  if (kon) e.kon = 1;
  if (kon && sec.kalk) e.kalk = sec.kalk;
  molaYeriYaz(e, prog, noktaHedef().k);
  CS.sonMola = e;
  molaIziSil(lastFixT || now);
  // araç daha durmamış olabilir (450 molaGiris); bir dakikadır burada duruyorsa mola yeri burasıdır
  AM.gir = AM.l && lastFix && hav(AM.l, lastFix) < 150 && (lastFixT || now) - AM.t >= 60000 ? 0 : 1;
  AM.sonL = lastFix ? lastFix.slice() : null;
  EV.push(e);
  IT.push({ id: 'mb' + now, ts: now, key: '', txt: molaBasCumle(e) });
  saveProg();
  setTimeout(() => yayinla(true), 300);
  bildirimGonder(
    'Konvoy saat ' +
      saatEk(now) +
      ' ' +
      molaYerde(e) +
      (kon ? ' konaklamaya geçmiştir.' + (e.kalk ? ' Kalkış ' + gunluSaat(e.kalk, now) + '.' : '') : ' mola vermiştir.'),
    4
  );
  ilceBul(e);
  sinifYaz($('bNot'), 'yeni', true);
  toast((kon ? 'Konaklama' : 'Mola') + ' bilgi notuna eklendi');
  if (kon) ekranAcikTut();
  render(false);
  noktaDugme();
}
// Mola yerinin kısa adı: ilçe, yanındaki nokta ya da iki nokta arası
function molaYerKisa(e) {
  return e.ilce || yolMolaYer(e);
}
// "Gölbaşı mevkiinde" / "A – B arasında" (son: 'ki' → "mevkiindeki")
const molaYerde = (e, son) => (e.ilce ? e.ilce + ' mevkiinde' : yolMolaCumle(e)) + (son || '');
/* Mola başlangıç maddesi. Elle verilen mola "yemek ve ihtiyaç molası"dır; kendiliğinden algılanan 15 dakikalık duruşun nedeni
   bilinmediği için (kaza kuyruğu, yol kontrolü, arıza…) nötr "duraklama" yazılır (R2-26). Sonraki hareketin sözü yalnız mola sürerken
   yazar: intikal devam ettikten sonra "devam ettiğinde bilgi verilecektir" kalmaz (v259). Çıkışta, hareketten önce "intikale ara verilmiştir"
   denmez: üstündeki madde "henüz intikale başlanmamıştır" der (v260) */
function molaBasCumle(e) {
  const cik = molaCikista(e);
  if (cik && e.kon && !e.bit)
    return (
      'Saat ' +
      saatEk(e.ts) +
      'n itibaren ' +
      molaYerde(e) +
      ' konaklanmaktadır' +
      (e.kalk ? '; ' + gunluSaat(e.kalk, e.ts) + ' intikale başlanacaktır.' : '.')
    );
  return (
    'Saat ' +
    saatEk(e.ts) +
    ' ' +
    molaYerde(e) +
    (e.kon
      ? cik
        ? ' konaklamaya geçilmiştir.'
        : ' konaklama maksadıyla intikale ara verilmiştir.'
      : e.oto
        ? ' duraklama yapılmıştır.'
        : ' yemek ve ihtiyaç molası verilmiştir.') +
    (e.bit
      ? ''
      : e.kon && e.kalk
        ? ' ' + ilkBuyuk(gunluSaat(e.kalk, e.ts)) + ' intikale devam edilecektir.'
        : ' İntikal ' + (cik ? 'başladığında' : 'devam ettiğinde') + ' bilgi verilecektir.')
  );
}
// Mola bitiş maddesi (süre ve yeniden hareket saati; çıkışta, hareketten önce yalnız bittiği saat)
function molaBitCumle(e) {
  const ne = e.kon
    ? molaYerde(e, 'ki') + ' konaklama'
    : molaYerde(e) + (e.bit && e.ts ? ' ' + sureSoz(saatFark(e.ts, e.bit)) + ' süren' : '') + (e.oto ? ' duraklama' : ' mola');
  return molaCikista(e)
    ? ne + ' saat ' + saatEk(e.bit) + ' sona ermiştir.'
    : ne + ' sona ermiştir. Saat ' + saatEk(e.bit) + ' intikale tekrar başlanmıştır.';
}
// "23 Aralık 2026 günü saat 08.00’de"; an ile aynı günse "saat 08.00’de"
function gunluSaat(t, an) {
  return (gunFarki(t, an) ? gunUzun(t) + ' günü ' : '') + 'saat ' + saatEk(t);
}
const ilkBuyuk = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
// Mola yerinin ilçe adını bulur (10 sn zaman aşımı) ve elle düzeltilmemiş mola maddelerini günceller. Güvenli modda (001; adres
// servisine istek gitmez), bağlantı yokken ve servis yanıt vermeyince ilçe telefondaki listeden bulunur (484)
async function ilceBul(e) {
  if (!e.ll || molaNoktaAdi(e.ll)) return; // güzergah noktasındaki molada yer, noktanın adıdır (252)
  const ac = new AbortController(),
    to = setTimeout(() => ac.abort(), 10000);
  try {
    let a = {};
    if (!GUV && navigator.onLine !== false)
      try {
        const r = await fetch(
          'https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&accept-language=tr&lat=' + e.ll[0] + '&lon=' + e.ll[1],
          { signal: ac.signal }
        );
        a = (await r.json()).address || {};
      } catch (_) {}
    const ad_ = a.town || a.city || a.county || a.municipality || a.village || ilceAdi(e.ll, 25000);
    if (!ad_) return;
    e.ilce = ad_.replace(/ (İlçesi|Merkez)$/, '');
    maddeTazele(); // maddelerdeki yer adı da değişir (060)
    saveProg();
    notYaz();
    noktaDugme();
  } catch (_) {
  } finally {
    clearTimeout(to);
  }
}
