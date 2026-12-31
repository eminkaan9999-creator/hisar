// ===== Konaklamalı mola (v259): geceyi yolda geçiren konvoy =====
/* Konaklama, olağan mola kaydıdır (EV 'mx'; 250, 380, 450); üstüne iki alan gelir: `kon: 1` ve kullanıcının girdiği planlanan kalkış `kalk`
   (ms). Eski sürümler onu uzun bir mola olarak okur.
   - Planlanır (v260): "Tümü" → "Konaklamalı mola" (konakPlanAc) ya da "Güzergahı düzenle": gece kalınacak nokta güzergahta işaretlidir
     (p[6] = 2), girilen kalkış saati (CFG.n.ks) güzergahla gider. Pencerenin güzergaha eklediği yer (CFG.n.ky) plan kalkınca çıkar.
   - Başlar: "Mola ver" → Konaklama (molaSor), süren molada "Konakla", asistan ("burada konaklayacağız"), işaretli noktada durulunca.
     Hiçbirine basılmasa da gece saatlerinde 4 saati geçen duruş konaklamadır (konakOto); telefon kilitliydiyse izden yazılır (konakIzden).
   - Varış saatleri kalkıştan sayılır (yolaDevam); bekleme, kalan sürüş süresine girmez.
   - Biter: araç gerçekten yola çıkınca (molaAyrildi). Akşam yemeğe ya da yakıta gidip dönmek konaklamayı bitirmez; araç yazılan yerin biraz
     ilerisine park etmişse kalkış, orada durmayı bıraktığı andır (molaCikis).
   - Sürerken konum gelmemesi beklenen şeydir (telefonlar uyur): izleyende "Konum yok" denmez (100 yayinKesik), ekran açık tutulmaz (390). */
const GECE_MS = 4 * 3600e3; // bu kadar süren ve 2 saati 22.00–06.00 arasına düşen duruş konaklamadır

// Süren konaklama; yoksa null
function konaklama() {
  const m = yolMola();
  return m && m.kon ? m : null;
}
// [a, b] aralığının gece (22.00–06.00) payı (ms)
function geceSuresi(a, b) {
  let t = 0;
  const d = new Date(a);
  d.setHours(22, 0, 0, 0);
  d.setDate(d.getDate() - 1);
  for (let i = 0; i < 40 && d.getTime() < b; i++, d.setDate(d.getDate() + 1)) {
    const s = new Date(d);
    s.setDate(s.getDate() + 1);
    s.setHours(6, 0, 0, 0);
    t += Math.max(0, Math.min(b, s.getTime()) - Math.max(a, d.getTime()));
  }
  return t;
}
const geceyiGecirdi = (a, b) => b - a >= GECE_MS && geceSuresi(a, b) >= 2 * 3600e3;
// Planda girilen kalkış saati ([saat, dakika]); saat girilmediyse ya da güzergahta gece kalınacak yer yoksa null
function konakPlanSaat() {
  const m = /^([01]\d|2[0-3])\.([0-5]\d)$/.exec((CFG && CFG.n && CFG.n.ks) || '');
  return m && ORD.some((_, k) => konakNoktasi(k)) ? [+m[1], +m[2]] : null;
}
// Güzergahta gece kalınacak, daha geçilmemiş ve gecesi geçirilmemiş noktalar (sıraları); konakPlani: ilki, yoksa 0. Varış saatine eklenen
// geceler de bunlardır (konakliVaris): ekranda görünmeyen, kaldırılamayan bir gece sayılmaz
const konakPlanlari = () =>
  ORD.map((_, k) => k).filter(k => konakNoktasi(k) && !gecilen.has(k) && !konaklandi(k, yolaDevam() + etaKalan(k)));
const konakPlani = () => konakPlanlari()[0] || 0;
// Bu konum, planlanan gecenin yeri mi (5 km çevresi): orada mola penceresi Konaklama seçili açılır, planda girilen saat geçerlidir
const konakYerinde = ll => !!ll && ORD.some((_, k) => konakNoktasi(k) && !konaklandi(k) && hav(ll, noktaYeri(k)) < 5000);
/* t'de başlayan konaklamanın girilmemiş kalkışı: planda saat girildiyse varıştan en az bir saat sonraki ilk o saat (geç varan konvoyun kalkışı
   ertesi güne atılmaz). Yoksa ertesi sabah, en son kullanılan sabah saatinde (ilk seferinde 08.00). Gece yarısından sonra varılmış ve o saate
   3 saat kalmamışsa aynı sabah 08.00. Geceyi yürüyüp sabah duran konvoyda akşam 20.00 */
function konakOneri(t) {
  const d = new Date(t),
    s = d.getHours(),
    p = konakPlanSaat(),
    v = /^(0[4-9]|1[0-2])\.(\d\d)$/.exec(store.get('it_konSaat') || '') || ['', 8, 0];
  if (p) {
    d.setHours(p[0], p[1], 0, 0);
    while (d.getTime() < t + 3600e3) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  if (s >= 5 && s < 13 && geceSuresi(yuruyusBasi(t), t) >= 2 * 3600e3) d.setHours(20, 0, 0, 0);
  else {
    d.setHours(+v[1], +v[2], 0, 0);
    if (s >= 5) d.setDate(d.getDate() + 1);
    else if (d.getTime() < t + 3 * 3600e3) d.setHours(8, 0, 0, 0);
  }
  return d.getTime();
}
// t'de biten yürüyüşün başladığı an: hareket ya da son konaklamanın bitişi; hareket edilmediyse şimdi
function yuruyusBasi(t) {
  const B = EV.map(e => (e.t === 'mx' && e.kon && e.bit) || 0)
    .concat((hareketK() || {}).ts || 0)
    .filter(x => x && x < t);
  return B.length ? Math.max(...B) : Math.min(t, Date.now());
}
// Kalkış saati sonraki konaklamada önerilir; akşam kalkışı (gece yürüyüşü) sonraki gecenin önerisi olmaz
function konakSaatSakla(kalk) {
  const s = new Date(kalk).getHours();
  if (s >= 4 && s < 13) store.set('it_konSaat', hm(kalk));
}
// Konaklamadan kalkış anı: girilen, yoksa varsayılan
function konakKalkis(m) {
  return +m.kalk || konakOneri(m.ts);
}
// Kalan yolun başlayacağı an: konaklamada planlanan kalkış, öbür zamanlarda şimdi. Varış saatleri buradan sayılır
function yolaDevam() {
  const m = konaklama();
  return m ? Math.max(Date.now(), konakKalkis(m)) : Date.now();
}
// Süren konaklama ya da en çok ms önce biteni (planlanan kalkışı geçmiş ama bitmemişte kalkıştan sayılır); yoksa null
function konakSon(ms) {
  const an = Date.now();
  let s = null;
  EV.forEach(e => {
    if (e.t === 'mx' && e.kon && an < (e.bit || konakKalkis(e)) + ms) s = e;
  });
  return s;
}
// Çıkışta konaklanıyorsa (hareketten önce) girilen kalkış saati; yoksa ya da geçtiyse 0. YÇN'nin saati o zaman "şimdi" değil odur (v260)
function cikisKalkis() {
  const m = konaklama();
  return m && m.kalk > Date.now() && molaCikista(m) ? m.kalk : 0;
}
// Konaklayan konvoyun telefonları uyur: planlanan kalkıştan yarım saat sonrasına dek konum gelmemesi beklenen şeydir
function konakUykusu() {
  const m = konaklama();
  return !!m && Date.now() < konakKalkis(m) + 30 * 60000;
}
/* Konaklayan konvoyun aracı mı (480 satırı): son konumu konaklama yerinin 30 km çevresinde. Gece boyunca konum gelmemesi "sinyal yok",
   otelin güzergahtan birkaç km içeride olması "rota dışında" sayılmaz */
function aracKonakta(o) {
  const m = konakUykusu() && konaklama();
  return !!m && o.tur !== 'kisi' && o.tur !== 'bagimsiz' && (!m.ll || !o.ll || hav(m.ll, o.ll) < 30000);
}
/* k noktasına varış anı. sure(i): i noktasına kalan sürüş (ms). Güzergahta işaretli konaklama noktasında (konakNoktasi) gece eklenir: oraya
   varılınca kalkış konakOneri'dir. Konaklanmış ya da geçilmiş noktanın gecesi yeniden sayılmaz */
function konakliVaris(k, sure) {
  let t = yolaDevam(),
    g = 0;
  for (let i = 1; i < k; i++) {
    if (!konakNoktasi(i) || gecilen.has(i)) continue;
    const s = sure(i);
    if (konaklandi(i, t + s - g)) continue;
    t = konakOneri(t + s - g);
    g = s;
  }
  return t + sure(k) - g;
}
// Varışa kalan sürüş (ms): konaklama ve kalkışı bekleyiş girmez
function kalanSurus() {
  return konaklama() || konakPlani() ? etaKalan(last()) : eta(last()) - Date.now();
}
/* i noktasında planlanan gece geçirildi mi (t: i'ye varış anı; yoksa şimdi): 30 km çevresinde konaklanmış ya da konvoy i'ye varmadan
   işaretsiz bir yerde yatmış ve i'ye kalkıştan sonraki 6 saat içinde varıyor. Önceden 6 km beride yatan konvoyun varışına bir gece daha
   ekleniyordu. Hareketten önce çıkışta geçirilen gece, yolda planlananın yerine geçmez. Her konaklama planlanan bir gecenin yerine geçer: gece
   kalınacak iki yer 30 km'den yakınsa birinde yatınca öbürü de geçirilmiş sayılıyordu */
function konaklandi(i, t) {
  const K = ORD.map((_, k) => k).filter(k => konakNoktasi(k)),
    olan = new Set();
  if (!K.length) return false;
  EV.filter(e => e.t === 'mx' && e.kon && !molaCikista(e))
    .sort((a, b) => a.ts - b.ts)
    .forEach(e => {
      const uz = k => (e.ll ? hav(e.ll, noktaYeri(k)) : Infinity),
        Y = K.filter(k => uz(k) < 30000);
      if (Y.length) return olan.add(Y.filter(k => !olan.has(k)).sort((a, b) => uz(a) - uz(b))[0]);
      const s = K.find(k => !olan.has(k) && !EV.some(g => g.k === k && g.t === 'gec' && g.ts < e.ts));
      if (s === i && (t || Date.now()) - (e.bit || konakKalkis(e)) <= 6 * 3600e3) olan.add(s);
    });
  return olan.has(i);
}
// Konaklamanın kısa yazısı (bant, düğme, konvoy durumu): "Kalkış yarın 08.00"; geciktiyse "Kalkış 08.00 · 35 dk geçti"
function konakYazi(m) {
  if (!m.kalk) return 'Başlangıç ' + saatGun(m.ts);
  const g = Date.now() - m.kalk;
  return 'Kalkış ' + saatGun(m.kalk) + (g > 15 * 60000 ? ' · ' + sureYaz(g) + ' geçti' : '');
}
// [a, b] aralığına düşen konaklama süresi (ms): araç izninin 36 saatine sayılmaz (670)
function konakPayi(a, b) {
  return EV.reduce((t, e) => (e.t === 'mx' && e.kon ? t + Math.max(0, Math.min(b, e.bit || Date.now()) - Math.max(a, e.ts)) : t), 0);
}
/* Güzergahta "burada konaklanacak" diye işaretlenmiş nokta mı. Biten intikalin gecesi dönüşe kalmaz (v260: aynı gece yeniden sayılıyor, varış
   ertesi güne yazılıyordu): öbür yönün varışından önce konmuş işaret geçersizdir (konakEski), dönüş başlayınca güzergahtan da kalkar */
const konakNoktasi = k => k > 0 && k < last() && +(PTS[ORD[k]] || [])[6] === 2 && !konakEski();
// Gece kalınacak yerlerin güzergaha son konduğu an (140 dzKaydet: CFG.n.kz); yoksa intikalin kurulduğu an
const konakKondu = () => Math.max(+(CFG.n && CFG.n.kz) || 0, gzIid());
// Bu yönde biten intikalin gecesi: yeni bir gece seçilince ya da aynı yönde yeniden çıkılınca geri gelmez
const konakBitti = () => EV.some(e => e.t === 'var' && e.k === last() && e.ts > konakKondu());
const KE = { a: '', v: false }; // öbür yönün kaydı her sorulduğunda okunmasın
function konakEski() {
  const a = [yon, CFG.pv, konakKondu()].join();
  if (KE.a !== a) {
    const s = store.get('it_s_' + (yon === 'G' ? 'D' : 'G'));
    KE.a = a;
    KE.v = !!s && Array.isArray(s.e) && s.e.some(e => e && e.t === 'var' && e.ts > konakKondu());
  }
  return KE.v;
}
/* Güzergah bu telefonda değişti (140 dzKaydet). kondu: gece kalınacak yer konuldu, ne zaman konduğu da yazılır. Gecesi kalkan yer pencerenin
   eklediklerinden (ky) sayılmaz; hiç gece kalmadıysa kalkış saati de silinir */
function konakKayitTazele(kondu) {
  const n = CFG.n || (kondu ? (CFG.n = {}) : null),
    G = PTS.filter(p => +p[6] === 2);
  if (!n) return;
  if (kondu) n.kz = Date.now();
  if (n.ky)
    n.ky = konakEkleri()
      .filter(y => G.some(p => konakEs(p, y)))
      .join(';');
  if (n.ks && !G.length) n.ks = '';
}
/* Yeni intikal başlarken (390) biten intikalin geceleri güzergahtan kalkar: işaretler, kalkış saati, pencerenin eklediği yerler. bitti: aynı
   yönde biten intikal yeniden başlıyor, o geceler onun varışından önce konmuş */
function konakPlanSil(bitti) {
  if (!PTS.some(p => +p[6] === 2) || !(konakEski() || (bitti && konakBitti()))) return;
  const P = dzKopya().filter((p, i) => !i || i === PTS.length - 1 || !(+PTS[i][6] === 2 && konakEkleri().some(y => konakEs(p, y))));
  P.forEach(p => +p[6] === 2 && (p[6] = 0));
  if (P.length !== PTS.length) dzKodla(P);
  dzKaydet(P, { n: { ks: '', ky: '' }, sessiz: 1, sabit: 1 }).catch(() => {});
}

// ---- Kayıt ----
/* Mola yerinin adı: 1,5 km içindeki güzergah noktasınınki, yoksa ilçe. v258'de hep ilçe yazılıyordu: "YKN-2 Ilıca"da durulurken not başka
   bir yerin adını veriyordu */
function molaNoktaAdi(ll) {
  let a = '',
    ed = 1500;
  WPD.forEach((_, k) => {
    const d = hav(ll, noktaYeri(k));
    if (d < ed) {
      ed = d;
      a = ad(k);
    }
  });
  return a;
}
const molaAdi = ll => molaNoktaAdi(ll) || ilceAdi(ll, 25000);
// Mola kaydına sırasını (sonraki nokta) ve 3 km içindeki güzergah noktasının adını yazar; d: mola yerinin güzergahtaki metresi
function molaYeriYaz(e, d, sonraki) {
  let yk = -1,
    yd = 3000;
  e.k = sonraki || last();
  if (!sonraki) for (let k = last(); k > 0; k--) if (WPD[k] > d) e.k = k;
  WPD.forEach((x, k) => {
    const u = Math.abs(x - d);
    if (u < yd) {
      yd = u;
      yk = k;
    }
  });
  if (yk < 0) return -1;
  e.yer = kod(yk) + ' (' + ad(yk) + (bir(yk) ? ' – ' + bir(yk) : '') + ')';
  return yk;
}
/* Süren molayı konaklamaya çevirir ya da kalkış saatini değiştirir. kalk: planlanan kalkış (0: bilinmiyor); haber: konvoya bildirilir */
function konakYaz(e, kalk, haber) {
  const yeni = !e.kon;
  e.kon = 1;
  if (kalk) e.kalk = kalk;
  maddeTazele(); // notun maddesi de değişir (380 molaBasCumle)
  saveProg();
  yayinla(true);
  if (haber)
    bildirimGonder(
      (yeni ? 'Konvoy ' + molaYerde(e) + ' konaklıyor.' : 'Konaklamadan kalkış saati değişti.') +
        (e.kalk ? ' Kalkış ' + gunluSaat(e.kalk) + '.' : ''),
      3
    );
  ekranAcikTut();
  render(false);
  noktaDugme();
}
// Süren molanın kaydını kapatır (ts: hareket saati): olay, izin uzaklaşırken geçen bölümü, not maddesi
function molaKapat(e, ts) {
  e.bit = Math.max(e.ts, Math.round(ts));
  if (geceyiGecirdi(e.ts, e.bit)) e.kon = 1; // konakOto, araç uzaklaştıktan sonra açılan uygulamada çevirmez
  AM.l = null;
  AM.hz = 0;
  AM.cikT = 0;
  AM.gir = 0;
  molaIzKat();
  maddeTazele(); // 060 molaMaddeleri
}
/* Varışı yazar. Açık mola varsa önce o kapanır: bitişe az kala verilen moladan sonra araç 500 m gitmeden varıyor, mola hiç bitmiyor,
   süresi günlerce uzuyordu (v259). v: { ts, yk } */
function varisYaz(v) {
  const m = yolMola();
  let ts = v.ts;
  if (m) {
    const cik = AM.cikT && molaCikis(m);
    if (cik > ts) ts = cik;
    molaKapat(m, cik || ts);
  }
  logEv(last(), 'var', ts, v.yk);
  // bitişe varmadan yazıldı (5 dk duruş ya da son 1,5 km'de "Durdur"): sonra bitişe gidilirse saati düzelir (390 varisDuzelt, varisGeriAl)
  const e = EV.find(x => x.t === 'var' && x.k === last());
  if (!e || watchId == null || ROUTE.src !== 'yol' || bitisteMi()) return;
  e.uz = 1;
  saveProg();
}
/* Süren molayı bitirir: kayıt, yayın, konvoya haber. ts: hareket saati; elle: düğmeyle ya da sesle. Çıkışta, hareketten önce biten molada
   "konvoy hareket etti" denmez; araç kalkınca kendiliğinden bittiyse haber de gitmez, "İntikal başladı" gider (060 logEv) */
function molaBitir(e, ts, elle) {
  const cik = molaCikista(e);
  molaKapat(e, ts);
  saveProg();
  setTimeout(() => yayinla(true), 300);
  if (!cik || elle)
    bildirimGonder(
      (e.kon ? 'Konaklama saat ' : e.oto ? 'Duraklama saat ' : 'Mola saat ') +
        saatEk(e.bit) +
        (e.kon || e.oto ? ' sona erdi' : ' tamamlandı') +
        (cik ? '.' : ', konvoy hareket etti.'),
      4
    );
  ekranAcikTut();
}
/* Hareketi hiç yazılmamış intikalin molaları silinir (v260): akşam evde denenip durdurulan mola ve konaklama ertesi günkü intikalin notuna ve
   raporuna giriyor, konvoy yola çıkmışken ilk kilometrelerde "Konaklama" yazıyordu. "Yola çık"ta (390) hepsi; bayat: takip kapalıyken
   (açılışta, dakikada bir) yalnız kalkışının üstünden bir, molanın üstünden üç saat geçmişse. Elle düzeltilmiş madde kalır. true: silindi */
function molaOnceSil(bayat) {
  if (!EV.length || gecilen.size || EV.some(e => e.t !== 'mx')) return false;
  const biter = e => (e.kon && !e.bit ? konakKalkis(e) + 3600e3 : (e.bit || e.ts) + 3 * 3600e3);
  if (bayat && (watchId != null || CS.izle || store.get('it_takip') === 1 || EV.some(e => Date.now() < biter(e)))) return false;
  IT = IT.filter(i => i.el || !EV.some(e => i.id === 'mb' + e.ts || i.id === 'me' + e.ts));
  EV = [];
  AM.l = null;
  molaIziSil();
  saveProg();
  return true;
}
/* Araç mola yerinden ayrıldı mı (iki konum üst üste sorulur). Molada 500 m yeter; ağır giden araçta (kuyruk, kar, yol çalışması) 1 km: hız
   15 km/sa'i bulmadıkça mola bitmiyor, ilerleme donuyordu (v259). Konaklamada yemeğe, yakıta gidip dönmek ayrılış değildir:
   güzergahta ileri gidilmesi ya da iyice uzaklaşılması beklenir; planlanan kalkışa çok varken sınır daha geniştir. Bitişe az kala konaklanmışsa
   gidilecek o kadar yol yoktur: bitişe varılması (sabah olduysa 1,5 km yaklaşılması) yeter, araç orada duruyor da olabilir. Hareket saati
   molaCikis'tedir, uzaklaşırken geçilen yol da ize eklenir (molaIzTut). p0: mola yerinin güzergahtaki metresi (izleyen telefonda ilerleme
   aracın yeriyle yürür, 380) */
function molaAyrildi(e, uz, acc, sp, ll, t, p0 = prog) {
  if (!e.kon) return uz > Math.max(500, acc * 2) && (sp > 4 || (acc <= 100 && uz > 1000));
  const erken = konakKalkis(e) - t > 90 * 60000,
    bitis = R[R.length - 1],
    kal = hav(ll, bitis),
    yak = hav(e.ll || AM.l || ll, bitis) - kal;
  if (uz > acc * 2 && yak > 300 && (kal < 300 || (kal < 1500 && yak > 500 && (!erken || geceyiGecirdi(e.ts, t))))) return true;
  if (!(sp > 4) || uz <= (erken ? 10000 : 2000)) return false;
  if (uz > (erken ? 25000 : 8000)) return true;
  const r = projeArac(ll, prog);
  return r.off < 1000 && r.d - p0 > (erken ? 8000 : 1500);
}
/* Biten molanın hareket saati. Mola yerinin 150 m çevresinden son çıkış (AM.cikT) yetmez: "Konaklama"ya otelin önünde basılıp araç 900 m
   ilerideki otoparka çekilince ya da takibi orada duran telefon devralınca konaklama akşamdan bitmiş, bütün gece sürüş sayılıyordu. Ayrılana
   dek izde görülen son uzun duruşun (konaklamada yarım saat, molada 3 dakika) bittiği andır; hâlâ orada duruluyorsa şimdi */
function molaCikis(e) {
  const an = Date.now(),
    P = TR.l
      .filter(p => p[2] > AM.cikT)
      .concat(AM.yol)
      .sort((a, b) => a[2] - b[2]);
  let cik = AM.cikT;
  for (let i = 0, j; i < P.length; i = j + 1) {
    if (molaAyrildi(e, hav(e.ll || AM.l || P[i], P[i]), 50, 5, P[i], P[i][2])) break;
    j = i;
    while (j + 1 < P.length && hav(P[i], P[j + 1]) < 300) j++;
    // kümenin en uzun süre kalınan noktası durulan yerdir; oradan son çıkış
    const sonra = n => (P[n + 1] ? P[n + 1][2] : an);
    let n = i;
    for (let m = i; m <= j; m++) if (sonra(m) - P[m][2] > sonra(n) - P[n][2]) n = m;
    for (let m = j; m > n; m--)
      if (hav(P[m], P[n]) < 150) {
        n = m;
        break;
      }
    const q = P[n + 1],
      ts = q ? Math.max(P[n][2], Math.round(q[2] - (hav(P[n], q) / syHiz(q, P[n + 2])) * 1000)) : an;
    if (ts - P[i][2] <= (e.kon ? 30 : 3) * 60000) continue;
    cik = ts;
    AM.yol = AM.yol.filter(p => p[2] <= P[i][2] || p[2] >= ts); // dururken oynayan konumlar yol değildir
  }
  return cik;
}
/* Mola yerinden uzaklaşırken geçilen yol: molada ize yazılmaz (100 izYaz), ama uzaklaşma ayrılış çıkarsa bu bölüm izde eksik kalmasın.
   Geri dönülürse atılır */
function molaIzTut(ll, t) {
  const L_ = AM.yol,
    s = L_[L_.length - 1];
  if (!s || (t > s[2] && hav(s, ll) > 100)) L_.push([ll[0], ll[1], t]);
}
function molaIzKat() {
  const L_ = AM.yol,
    son = L_[L_.length - 1],
    r = son && TR.d != null ? projeSurekli(son, prog) : null;
  AM.yol = [];
  // güzergahın üstünde, 3 km'den az gidildiyse aradaki yol zaten güzergahtan çizilir (100 izYaz); arada nokta varsa geçiş saati bu konumlardandır
  if (!son || (r && r.off < 120 && r.d > TR.d && r.d - TR.d < 2500 && !WPD.some(d => d > TR.d && d <= r.d))) return;
  L_.forEach(p => izEkle(p, p[2], 0));
  TR.d = null;
  RC.cizgi = '';
}
/* Geceyi aynı yerde geçirdiği hâlde yalnız "mola" yazılmış ya da kendiliğinden algılanmış duruş konaklamadır. Aracın hâlâ orada olduğu taze
   konumdan bilinmelidir: akşam verilen yarım saatlik mola, uygulama gece yarısı yolda açılınca konaklama oluyordu. Kalkış saati uydurulmaz:
   kullanıcı girmediyse ekranda ve notta yazmaz, varış tahmini varsayılan saatten hesaplanır */
function konakOto() {
  try {
    const m = yolMola(),
      an = Date.now(),
      yer = m && (m.ll || AM.l);
    if (!m || m.kon || watchId == null || varisVar() || !geceyiGecirdi(m.ts, an)) return;
    if (!yer || !lastFix || an - lastFixT > 15 * 60000 || hav(yer, lastFix) > 500) return;
    konakYaz(m, 0);
  } catch (_) {}
}
setInterval(() => {
  konakOto();
  if (molaOnceSil(1)) render(false);
}, 60000);
/* Mola hiç yazılmamış ama geceyi bir yerde geçirmiş (varınca telefon cebe konmuş, uygulama kapanmış): konaklama izden yazılır. Yoksa gece
   sürüş sayılıyor; ortalama hız, sürüş süresi ve sonraki saatler yanlış çıkıyordu. Uzun aradan sonra arka plan izi okununca bakılır (393
   syIzGeldi). İki konumun arası 5 km'den uzaksa nerede kalındığı bilinmez, bir şey yazılmaz. O geceye denk gelen kısa duruş kaydı (akşam
   yazılan mola) aynı yerdeyse geceye uzar; başka yerdeyse (lokanta) konaklama ondan dönünce başlar */
function konakIzden() {
  if (watchId == null || !R.length || !gecilen.has(0) || varisVar()) return;
  const I = syIz(),
    an = Date.now(),
    bitis = R[R.length - 1];
  if (I.length < 2 || I[I.length - 1][2] - I[0][2] < GECE_MS) return;
  let d = 0;
  // j. noktadan kalkış anı: sonraki konum 5 km'den uzaktaysa bilinmez
  const kalkti = j => {
    const q = I[j + 1],
      u = q ? hav(I[j], q) : 0;
    return !q ? an : u > 5000 ? I[j][2] : Math.max(I[j][2], Math.round(q[2] - ((u - 150) / syHiz(q, I[j + 2])) * 1000));
  };
  for (let i = 0, j; i < I.length - 1; i = j + 1) {
    j = i;
    while (j + 1 < I.length && hav(I[i], I[j + 1]) < 500) j++;
    if (!geceyiGecirdi(I[i][2], kalkti(j)) || hav(I[i], bitis) < 3000) continue;
    // akşam ya da sabah bir yere gidip aynı yere dönüldüyse (en çok 3 saat) konaklama bölünmez
    const yer = I[i];
    for (let n = i - 1, y = i; n >= 0 && I[y][2] - I[n][2] < 3 * 3600e3; n--) if (hav(yer, I[n]) < 500) i = y = n;
    for (let n = j + 1; n < I.length && I[n][2] - I[j][2] < 3 * 3600e3; n++) if (hav(yer, I[n]) < 500) j = n;
    const q = I[j + 1],
      cik = kalkti(j),
      B = EV.filter(x => x.t === 'mx' && x.ts < cik && (x.bit || an) > I[i][2]),
      uzun = B.find(x => x.kon || !x.bit || geceyiGecirdi(x.ts, x.bit));
    if (uzun) {
      if (!uzun.kon && geceyiGecirdi(uzun.ts, uzun.bit || an)) d = uzun.kon = 1;
      continue;
    }
    const don = Math.max(0, ...B.filter(x => !x.ll || hav(x.ll, yer) > 500).map(x => x.bit)),
      p = I.slice(i, j + 1).find(x => x[2] >= don && hav(x, yer) < 500);
    if (!p || !geceyiGecirdi(p[2], cik)) continue;
    let y = B.find(x => x.ts >= don && geceyiGecirdi(x.ts, cik));
    // geceye uzayan ya da onun içinde kalan (sabah yazılmış) kısa kayıtlar ve notun onlardan yazılmış maddeleri kalkar
    B.filter(x => x.ts >= don).forEach(x => {
      if (x !== y) EV.splice(EV.indexOf(x), 1);
      IT = IT.filter(m => m.el || (m.id !== 'me' + x.ts && (x === y || m.id !== 'mb' + x.ts)));
    });
    if (y) y.kon = 1;
    else {
      y = { k: 0, t: 'mx', ts: p[2], ll: [p[0], p[1]], oto: 1, kon: 1, ilce: molaAdi(p) };
      molaYeriYaz(y, projeSurekli(p, prog).d);
      EV.push(y);
      ilceBul(y);
    }
    if (q) y.bit = cik;
    else {
      delete y.bit;
      CS.sonMola = y;
      molaIziSil(an);
    }
    d = 1;
  }
  if (!d) return;
  maddeTazele();
  notHazirGoster();
  saveProg();
  yayinla(true);
  render(false);
  noktaDugme();
}

// ---- "Mola ver" penceresi: Mola ya da Konaklama (kalkış günü ve saatiyle) ----
/* kip: 'yeni' (mola başlar), 'cevir' (süren mola konaklama olur), 'kalkis' (konaklamanın kalkış saati) · kon: Konaklama seçili açılır · gece: kaç
   gece kalınacak (asistan: "iki gece buradayız"); kalkış günü ona göre gelir */
const MOLA = { kip: '', tur: 'mola' };
function molaSor(kon, gece) {
  if (watchId == null) return;
  const m = yolMola();
  MOLA.kip = !m ? 'yeni' : m.kon ? 'kalkis' : 'cevir';
  MOLA.tur = m || kon === 1 || konakYerinde(lastFix) ? 'kon' : 'mola';
  const ov = pencereKur('ovMola', {
    tur: 'alt',
    sinif: 'mola-pen',
    baslik: { yeni: 'Mola ver', cevir: 'Konaklama', kalkis: 'Kalkış saati' }[MOLA.kip]
  });
  if (!$('molaIc')) {
    const sec = (tur, simge, ad_, alt) =>
      '<button type="button" class="mola-sec" role="radio" data-tur="' +
      tur +
      '"><span class="satir-ik">' +
      ik(simge) +
      '</span><b>' +
      ad_ +
      '</b><small>' +
      alt +
      '</small></button>';
    ov.querySelector('.p-govde').innerHTML =
      '<div id="molaIc"><div class="mola-turler" id="molaTur" role="radiogroup" aria-label="Mola türü">' +
      sec('mola', 'kahve', 'Mola', 'Yemek ve ihtiyaç') +
      sec('kon', 'otel', 'Konaklama', 'Gece burada kalınacak') +
      '</div><div class="mola-alt"><div id="molaKon"><div class="mola-kalkis" id="molaKalkis"><div class="alan"><label class="alan-ad" for="molaGun">Kalkış günü</label>' +
      '<select class="girdi" id="molaGun"></select></div><div class="alan"><label class="alan-ad" for="molaSaat">Kalkış saati</label>' +
      '<input type="time" class="girdi" id="molaSaat"></div></div>' +
      '<button type="button" class="dugme sessiz tam ub-3" id="molaPlan"><span>Gece başka bir yerde kalınacak</span></button></div>' +
      '<div id="molaIleri" hidden><h3 class="bolum-bas">İleride mola verelim</h3><div class="liste yalin"></div></div></div></div>';
    pencereKur('ovMola', { alt: '<button type="button" class="dugme ana buyuk tam" id="molaBasla"></button>' });
    $('molaPlan').onclick = () => {
      pencereKapat('ovMola');
      konakPlanAc();
    };
    $('molaTur').addEventListener('click', e => {
      const b = e.target.closest('[data-tur]');
      if (!b) return;
      MOLA.tur = b.dataset.tur;
      molaCiz();
    });
    // yolumuzdaki sıradaki yerlerden biri konvoyun mola yeri olur (455)
    $('molaIleri').addEventListener('click', e => {
      const b = e.target.closest('[data-i]'),
        p = b && MOLA.ileri[b.dataset.i];
      if (!p) return;
      pencereKapat('ovMola');
      myBildir({ ll: p.ll, ad: poiAd(p) });
    });
    // soluk duran kalkış alanına dokunmak Konaklama'yı seçer (hangi olayın geleceği telefona göre değişir)
    for (const olay of ['focusin', 'click', 'change'])
      $('molaKalkis').addEventListener(olay, () => {
        if (MOLA.tur === 'kon') return;
        MOLA.tur = 'kon';
        molaCiz();
      });
    $('molaBasla').onclick = molaBasla;
  }
  const t = new Date(m ? (gece > 1 ? konakOneri(m.ts) : konakKalkis(m)) : konakOneri(Date.now())),
    gun = x => x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate(),
    G = [];
  if (gece > 1) {
    if (m && m.kalk) t.setHours(new Date(m.kalk).getHours(), new Date(m.kalk).getMinutes());
    t.setDate(t.getDate() + gece - 1);
  }
  for (let i = 0; i < 8; i++) {
    const x = new Date();
    x.setDate(x.getDate() + i);
    G.push(
      '<option value="' +
        gun(x) +
        '">' +
        (['Bugün', 'Yarın'][i] || x.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })) +
        '</option>'
    );
  }
  $('molaGun').innerHTML = G.join('');
  $('molaGun').value = gun(t);
  if (!$('molaGun').value) $('molaGun').selectedIndex = 0;
  $('molaSaat').value = saatInput(t.getTime());
  MOLA.ileri = MOLA.kip === 'yeni' ? myAdaylar() : [];
  gizle($('molaIleri'), !MOLA.ileri.length);
  htmlYaz($('molaIleri').lastElementChild, MOLA.ileri.map(mySatir).join(''));
  molaCiz();
  pencereAc(ov);
}
function molaCiz() {
  const kon = MOLA.tur === 'kon';
  gizle($('molaTur'), MOLA.kip !== 'yeni');
  $('molaTur')
    .querySelectorAll('[data-tur]')
    .forEach(b => b.setAttribute('aria-checked', String(b.dataset.tur === MOLA.tur)));
  // seçimin altı ortak yerdir, pencere boy değiştirmez: molada önümüzdeki yerler, konaklamada kalkış. Yer yoksa kalkış alanları molada da
  // yerindedir, yalnız soluktur; dokununca Konaklama seçilir
  const ileri = MOLA.ileri.length > 0;
  sinifYaz($('molaIc'), 'mola-soluk', !kon && !ileri);
  sinifYaz($('molaKon'), 'mola-gizli', !kon && ileri);
  sinifYaz($('molaIleri'), 'mola-gizli', kon);
  gizle($('molaPlan'), !konakPlanlanir());
  yaz($('molaPlan').firstChild, MOLA.kip === 'kalkis' ? 'Sonraki gecenin yeri' : 'Gece başka bir yerde kalınacak');
  yaz(
    $('molaBasla'),
    MOLA.kip === 'kalkis' ? 'Kaydet' : MOLA.kip === 'cevir' ? 'Konaklamayı başlat' : (kon ? 'Konaklamayı' : 'Molayı') + ' başlat'
  );
}
// Penceredeki kalkış (ms); geçmiş bir an seçildiyse ertesi gün
function molaKalkisOku() {
  const g = String($('molaGun').value || '').split('-'),
    s = String($('molaSaat').value || '08:00').split(':'),
    d = new Date(+g[0], +g[1] - 1, +g[2], +s[0], +s[1]);
  if (!isFinite(d.getTime())) return konakOneri(Date.now());
  while (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
  return d.getTime();
}
async function molaBasla() {
  const kon = MOLA.tur === 'kon',
    kalk = kon ? molaKalkisOku() : 0,
    m = yolMola();
  pencereKapat('ovMola');
  if (kalk) konakSaatSakla(kalk);
  if (!m) return yolMolaBaslat(kalk ? { kon: 1, kalk } : null);
  if (!kon) return;
  const yeni = !m.kon;
  if (!yeni && m.kalk === kalk) return;
  konakYaz(m, kalk, 1);
  toast(yeni ? 'Konaklama bilgi notuna yazıldı' : 'Kalkış saati değişti: ' + saatGun(kalk));
}

// ---- "Konaklamalı mola" ("Tümü", arama; v260) ----
/* Kullanıcı "konaklamalı mola da ekle" diye iki kez istedi: v259'da yalnız yolda, "Mola ver"in içindeydi, yola çıkmadan görünmüyordu.
   Yoldaki telefonda mola penceresini açar (Konaklama seçili). Öbür zamanlarda gecenin planıdır: önümüzdeki noktalardan biri ya da aranıp
   güzergaha eklenen bir yer ve kalkış saati. Biten intikalin güzergahına işlenmez (raporunda olmayan bir konaklama yazardı): orada ve
   güzergah yokken yola çıkış seçenekleri açılır (560 yolaCik) */
// k: seçili nokta (sırası), sec: kullanıcının dokunduğu nokta (güzergah değişirse yeni sırası ondan bulunur) · yer: aranan yer {ad, ll} · s: ilk saat
const KP = { k: 0, sec: null, yer: null, s: '' };
// Gece kalınabilecek noktalar: önümüzde kalan ara noktalar
const konakAday = () => ORD.map((_, k) => k).filter(k => k > 0 && k < last() && !gecilen.has(k) && WPD[k] > prog);
function konakAc() {
  if (watchId != null) molaSor(1);
  else konakPlanAc();
}
// "Tümü"ndeki kutunun durum yazısı: süren konaklamanın kalkışı, planlanan yerin adı
function konakDurum() {
  const m = konaklama(),
    k = konakPlani();
  return m ? (m.kalk ? saatGun(m.kalk) : 'Sürüyor') : k ? ad(k) : null;
}
// Bu telefonda güzergaha gece yazılabilir mi: güzergah var, bitmemiş, kullanıcı düzenleyebiliyor
const konakPlanlanir = () =>
  PTS.length > 1 && WPD.length > 1 && !varisVar() && !gorVaris() && !arsivMi() && !gzGizli() && !$('bDuzenle').hidden;
// x: asistanın söylenenden doldurduğu { yer: { ad, ll } | null, s: 'SS.DD' } (780 asKonakPlan)
function konakPlanAc(x) {
  const olur = konakPlanlanir(),
    s = konakPlanSaat(),
    ov = pencereKur('ovKonak', {
      tur: 'alt',
      baslik: 'Konaklamalı mola',
      govde: olur
        ? '<div class="bolum-bas"><h3>Gece nerede kalınacak?</h3></div><div class="liste" id="konListe" role="radiogroup" aria-label="Gece kalınacak yer"></div>' +
          '<div class="liste ub-3"><label class="satir"><span class="satir-govde"><span class="satir-ad">Kalkış saati</span></span>' +
          '<input type="time" class="girdi dar" id="konSaat"></label></div>'
        : '<p class="aciklama">Yola çıkınca “Mola ver”e basıp Konaklama’yı seçin. Kalkış saati ve gece kalınan yer bilgi notuna yazılır, varış saatleri kalkıştan hesaplanır.</p>',
      alt: olur
        ? '<button type="button" class="dugme" data-is="kaldir" id="konKaldir">Kaldır</button><button type="button" class="dugme ana" data-is="kaydet" id="konKaydet">Kaydet</button>'
        : '<button type="button" class="dugme ana buyuk tam" data-is="yola">Yola çık</button>'
    });
  if (!ov._kon) {
    ov._kon = 1;
    ov.addEventListener('click', konakPlanTik);
  }
  KP.k = konakPlani();
  KP.sec = KP.yer = null;
  if (olur) {
    KP.s = $('konSaat').value = ((x && x.s) || (s && CFG.n.ks) || store.get('it_konSaat') || '08.00').replace('.', ':');
    konakPlanCiz();
  }
  pencereAc(ov);
  if (olur && x && x.yer) konakPlanYer(x.yer);
  if (olur) gzSonHal(); // başka telefonda gece planlanmış olabilir (konakPlanYenile)
}
/* Pencere açıkken güzergah değişti (140 dzKaydet; başka telefonda durak eklendi ya da gece planlandı): dokunulan nokta yeni listede bulunur;
   daha dokunulmadıysa plandaki yer ve saat gelir */
function konakPlanYenile() {
  if (!pencereAcikMi('ovKonak') || !$('konListe')) return;
  KP.k = KP.sec ? konakBul(KP.sec) : konakPlani();
  if (konakPlanSaat() && $('konSaat').value === KP.s) KP.s = $('konSaat').value = CFG.n.ks.replace('.', ':');
  konakPlanCiz();
}
// p noktasının bugünkü sırası (300 m içinde, adı aynı olan önce); önümüzde yoksa 0
function konakBul(p) {
  const uz = k => Math.min(...gzYerler(PTS[ORD[k]]).flatMap(a => gzYerler(p).map(b => hav(a, b)))),
    A = konakAday()
      .map(k => [k, uz(k), PTS[ORD[k]][2] === p[2] ? 0 : 1])
      .filter(x => x[1] < 300)
      .sort((a, b) => a[2] - b[2] || a[1] - b[1]);
  return A.length ? A[0][0] : 0;
}
// Yer satırları: noktanın kodu, yolu ve süresi (yolda varış saati); aranan yer seçiliyse o da listededir
function konakPlanCiz() {
  const yolda = prog > 0 || watchId != null || !!CS.izle,
    satir = (is, simge, ad_, alt, secili, no) =>
      '<button type="button" class="satir' +
      (secili ? ' secili' : '') +
      '" data-is="' +
      is +
      '"' +
      (no ? ' data-no="' + no + '"' : '') +
      (secili == null ? '' : ' role="radio" aria-checked="' + !!secili + '"') +
      '><span class="satir-ik">' +
      ik(simge) +
      '</span><span class="satir-govde"><span class="satir-ad kes-2">' +
      esc(ad_) +
      '</span><span class="satir-alt kes-2">' +
      esc(alt) +
      '</span></span>' +
      (secili ? ik('onay', 'satir-ok') : secili == null ? ik('ileri', 'satir-ok') : '') +
      '</button>',
    A = konakAday(),
    B = konakPlanlari().slice(1); // güzergahta ikinci bir gece de işaretliyse satırında yazar
  htmlYaz(
    $('konListe'),
    A.map(k => {
      const d = WPD[k] - prog,
        sure = etaKalan(k);
      return satir(
        'nokta',
        'konum',
        ad(k),
        kod(k) +
          ' · ' +
          km(d) +
          ' · ' +
          (yolda ? 'varış ~' + saatGun(yolaDevam() + sure) : sureY(sure / 1000)) +
          (B.includes(k) ? ' · konaklama' : ''),
        !KP.yer && KP.k === k,
        k
      );
    }).join('') +
      (KP.yer ? satir('yer', 'konum', KP.yer.ad, 'Güzergaha eklenecek', true) : '') +
      satir('ara', 'ara', A.length ? 'Başka bir yer' : 'Yer seçin', 'Köy, ilçe, misafirhane, otel', null)
  );
  $('konKaydet').disabled = !KP.yer && !KP.k;
  gizle($('konKaldir'), !konakPlani());
}
function konakPlanTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'nokta') {
    KP.k = +b.dataset.no;
    KP.sec = PTS[ORD[KP.k]].slice(0, 7);
    KP.yer = null;
    konakPlanCiz();
  } else if (is === 'ara') araSec('Gece kalınacak yer', konakPlanYer);
  else if (is === 'kaydet') konakPlanKaydet();
  else if (is === 'kaldir') konakPlanKaydet(1);
  else if (is === 'yola') {
    pencereKapat('ovKonak');
    yolaCik();
  }
}
// Aramada seçilen yer (520 araSec): güzergahın bir noktasıysa o nokta seçilir
async function konakPlanYer(x) {
  const ll = x.ben ? yerKonumum() : x.ll;
  if (!ll) return toast('Konumunuz bilinmiyor');
  const ad_ = x.ben ? (await yerAdi(ll, 12, ['town', 'city', 'county', 'village'])) || 'Gece kalınacak yer' : x.ad,
    yakin = ORD.map((_, k) => k).find(k => hav(ll, noktaYeri(k)) < 1000);
  if (yakin === 0 || yakin === last()) return toast(ad_ + ' güzergahın ' + (yakin ? 'varış' : 'çıkış') + ' noktası; arada bir yer seçin');
  if (yakin && !konakAday().includes(yakin)) return toast(ad_ + ' geçildi; önünüzdeki bir yeri seçin');
  KP.k = yakin || 0;
  KP.sec = yakin ? PTS[ORD[yakin]].slice(0, 7) : null;
  KP.yer = yakin ? null : { ad: ad_, ll };
  if (pencereAcikMi('ovKonak')) konakPlanCiz();
}
// Seçilen yerde zaten bir gece planlıysa yalnız onun kalkışı değişir (ya da o kalkar); öbür gece durur
function konakPlanKaydet(kaldir) {
  const s = ($('konSaat').value || '08:00').replace(':', '.'),
    planli = !KP.yer && konakPlanlari().includes(KP.k) ? KP.k : undefined;
  pencereKapat('ovKonak');
  if (kaldir) return konakPlanYaz(null, '', planli);
  if (!planli || !CFG.n || CFG.n.ks !== s) return konakPlanYaz(KP.yer ? { yer: KP.yer } : { k: KP.k }, s, planli);
}
// Güzergaha bu pencerenin eklediği yerler (CFG.n.ky: 'enlem,boylam', birden çoksa ';' ile); konakEs: p noktası y yeri mi
const konakEkleri = () =>
  String((CFG.n && CFG.n.ky) || '')
    .split(';')
    .filter(Boolean);
const konakEs = (p, y) => hav(syAsil(p).ll, y.split(',').map(Number)) < 30;
/* Planı güzergaha yazar. x: { k: önümüzdeki nokta } ya da { yer: { ad, ll } }: güzergaha eklenecek yer; x yoksa plan kalkar. s: kalkış
   'SS.DD' (boş: söylenmedi). k0: yeri değişen ya da kalkan gece (verilmezse sıradaki): düz noktaya döner, bu pencere eklemişse güzergahtan
   çıkar. Güzergahta birden çok gece işaretliyse öbürleri, geçirilmiş gecenin işareti de, durur. Yoldayken yeni yer, aracın önünde kalan
   bölüme eklenir. Önce güzergahın sunucudaki son hâli alınır: iki telefon ayrı yer seçince iki gece planlanıyordu; şimdi son seçilen geçerlidir.
   true: yazıldı */
async function konakPlanYaz(x, s, k0) {
  const pv = CFG.pv,
    id = gzIid(),
    N1 = x && !x.yer ? PTS[ORD[x.k]].slice(0, 7) : null,
    N0 = k0 ? PTS[ORD[k0]].slice(0, 7) : null;
  await gzSonHal();
  if (CFG.pv !== pv) {
    const k = N1 ? konakBul(N1) : 0;
    if (gzIid() !== id || !konakPlanlanir() || (N1 && !k)) {
      toast('Güzergah bu arada başka telefonda değişti; yeri yeniden seçin');
      return false;
    }
    if (N1) x = { k };
    if (N0) k0 = konakBul(N0);
  }
  k0 = k0 && konakPlanlari().includes(k0) ? k0 : N0 && !x ? 0 : konakPlani();
  if (!x && !k0) return true; // başka telefonda kaldırılmış
  const P = dzKopya(),
    geri = ORD.slice(0, Math.max(1, onNokta())).map(i => P[i]), // aracın arkasında kalan noktalar
    eski = k0 ? P[ORD[k0]] : null,
    q = x && (x.yer ? dzYeniNokta(x.yer.ll, x.yer.ad) : P[ORD[x.k]]);
  if (eski) {
    eski[6] = 0;
    if (eski !== q && konakEkleri().some(y => konakEs(eski, y))) P.splice(P.indexOf(eski), 1);
  }
  const Y = konakEkleri().filter(y => P.some(p => konakEs(p, y)));
  if (q) q[6] = 2;
  if (q && x.yer) {
    const i = P.indexOf(geri.filter(p => P.includes(p)).pop()); // en son geçilen
    P.splice(yon === 'G' ? dzYer(P, x.yer.ll, i + 1) : dzYer(P, x.yer.ll, 1, i), 0, q);
    Y.push(q[4] + ',' + q[5]);
  }
  if (P.length !== PTS.length || (x && x.yer)) dzKodla(P);
  if (q && s) konakSaatSakla(new Date().setHours(...s.split('.').map(Number), 0, 0));
  return dzKaydet(P, {
    n: { ks: (q ? s : konakPlanlari().length > 1 && CFG.n.ks) || '', ky: Y.join(';'), ...(q && { kz: Date.now() }) },
    yazi: q ? 'Konaklama: ' + (x.yer ? q[2] : ad(x.k)) + (s ? ', kalkış ' + s : '') : 'Konaklama kaldırıldı: ' + ad(k0)
  });
}
