// ===== Kimse geride kalmasın (v271): konvoydan kopan araç kendiliğinden haber verilir; araçların arası aynı an için ölçülür =====
/* Araçların konumu bu telefona 12–40 saniye geç gelir: 90 km/sa giden konvoyda hemen arkadaki araç "0,9 km geride" yazıyordu. Uzaklık, iki
   aracın aynı andaki yerleri arasındadır; bunun için ana aracın ve konvoya katılan bu telefonun güzergahtaki yeri saatiyle tutulur.
   ana, ben: [an, güzergahtaki metre, hız (m/sn)]; yol: metrelerin ait olduğu güzergah ve yürüten telefon; saat: yazan başına ölçülen saat
   farkları; b: araç başına son ölçüm { t: satırın anı, an: ölçüldüğü an, m: ana aracın kaç metre gerisinde, ms: uzatılmamış
   kayda göre son m, a: konvoyla arası, d: güzergahtaki yeri, n: uzakta görülme sayısı (ikide haber verilir), bt: ana araca son kez 2 km'den
   yakın olduğu an, yk: ne zamandır konvoya yakın, yt: yetiştiği an, dd: haberi verildiği yer, yan: ne zamandır yan yolda, ya: yerinin anı }
   dev: takibin el değiştirdiği an; hb: araç başına son yirmi dakikadaki haberlerin anları; ay: aynı plakalı öbür telefondan ayrı görülen
   telefonun ilk görüldüğü satır ve an (gkAyir); don: çizginin aynı yere döndüğü bölümler (gkAra); uy: telefonu kilitliyken duran ana aracın
   yerinin anı ve ne zamandır aynı okunduğu (gkAnaUykuda); geri: ana aracın ilerlemesinden geride kalan gerçek yeri (gkGeriden); ters:
   konvoy çizgide geri gidiyor; uc: araç başına gittiği yöndeki en uç yeri (d), döndüğü yer (u) ve yönü (gkYon); b.y: aracın yönü
   (gkIsaret); b.bd: ana araç dururken yanında durduğu an; b.z: konvoydaki yeri { m: ana araca, g: önündekine
   uzaklığı, o: önündeki, y: önündekilerin yerleri }, b.q: ana araca uzaklığının son durulduğu yer, b.qa: durulmaya başladığı an ve yer
   (gkAralar) */
const GK = {
  ana: [],
  ben: [],
  yol: null,
  saat: {},
  b: {},
  hb: {},
  ay: {},
  don: {},
  uy: null,
  sus: 0,
  susT: 0,
  geri: {},
  ters: false,
  uc: {},
  yur: null,
  onc: [].concat(store.get('it_onc') || [])
};
const GK_YAKIN = 1000, // önündekine bu kadar yaklaşmış araç konvoyla birliktedir
  GK_UZAK = 2000, // birlikteyken önündekiyle arası bu kadar açılan araç geride kalmıştır
  GK_GELDI = 700, // bu kadar yaklaşınca yetişmiştir
  GK_DONER = 1700, // hep biraz geriden gelen araç bu kadar yakında üç dakika kalınca yetişmiştir
  GK_YAN = 400, // güzergahtan bu kadar uzakta giden araç yan yoldadır
  GK_ES = 45000, // kaydın dışında kalan an en çok bu kadar uzatılır (ms)
  GK_ESKI = 5 * 60000; // bundan eski konum aracın şimdiki yerini göstermez (ms)
// İntikali yürüten telefonun hesap kodu
const gkYuruten = () => (watchId != null ? (kimBilgi() || {}).c : CS.uzakSc) || '';
/* Kayıtlarda intikali yürüten araç: adı yürüten telefona göredir. Arızalanan ana aracın takibi öbür araca geçince kayıt yenisinin
   sayılıyor, yolda kalan araca "yetişti" deniyordu */
const GK_ANA = {
    c: 'ana',
    get _gk() {
      return 'ana' + gkYuruten();
    }
  },
  GK_ILK = { c: '*' }; // bu telefon kalkışı gördü: kimin konvoyla birlikte çıktığı bilinir
// Araç konvoyla birlikte görüldü: bundan sonra geride kalırsa haber verilir (gkVar 'y')
function gkGoruldu(o) {
  KD.uy[gkAnah(o, 'y')] = Date.now();
  store.set('it_kdUy', KD.uy);
}
/* Takibi başka araca geçen yürütenin aracı. Telefonu susmuşsa konvoya araç olarak katılamaz (480 aracDevir) ve satırı olmadığı için hiçbir
   listede görünmez: arızalanan ana aracın sürücüsü telefonunu kilitleyince takip üç dakikada öbür araca geçiyor, kalan araçtan kimsenin
   haberi olmuyordu. Takibi alan telefon onu son bilinen yeriyle listesine yazar ve ana satırla yollar (oy); izleyenler oradan okur. On
   dakika sonra "Konum yok" yazar ve haber verilir (630), kendi satırı gelince kalkar. Takibi kendisi bitiren, yola hiç çıkmamış olan (takip
   karargahtan başlatılmış) ve takibi alanla aynı araçta olabilecek olan yazılmaz.
   GK.yur: okunan son ana satırdaki yürüten (090 uzakIsle, 392 cikisBaskaYurutuyor); GK.onc (it_onc): kalanlar, araç satırı biçiminde */
function gkDevraldi() {
  const e = GK.yur;
  GK.yur = null;
  if (!e || e.c === gkYuruten()) return;
  GK.onc = GK.onc.filter(o => o.c !== e.c);
  if (e.k && gkAnaBilinir() && nbPk(e.plaka) !== nbPk(aracim().plaka) && hareketK() && !gkVaris() && !baskaIntikal(e)) {
    GK.onc.push(e);
    gkGoruldu(e);
  }
  store.set('it_onc', GK.onc);
}
/* Yürütenin aracı ana satırından (o), araç satırı biçiminde; yoldaki konvoyun değilse null. t: satırın bu telefonun saatiyle anı. dur0: ne
   zamandır durduğu; hızı 0 ama konumu eskiyse durduğu bilinmez (gkDuruyor) */
function gkYurSatiri(o, t) {
  const a = o.av || {},
    e = GK.yur || {},
    E = Array.isArray(o.e) ? o.e : [];
  if (o.son || !o.sc || !Array.isArray(o.ll) || !(o.p > yakinM()) || E.some(x => x && x.t === 'var')) return null;
  if (!E.some(x => x && x.k === 0 && x.t === 'gec')) return null;
  const durur = !(o.sp > 1.5) && o.kt > 0 && o.t - o.kt < 30000,
    dur0 = !durur ? t : e.c === o.sc && e.dur0 < e.t && hav(e.ll, o.ll) < 200 ? e.dur0 : t - 6000;
  return {
    ...{ c: o.sc, iid: o.iid, ia: o.ia, k: a.k, ll: o.ll, sp: +o.sp || 0, tur: 'konvoy', t, kt: t, dur0 },
    ...{ plaka: nbS(a.p).slice(0, 24), tip: nbS(a.t).slice(0, 60), ad: nbS(o.sad).slice(0, 60) }
  };
}
/* Ana satır geldi (090 uzakIsle, yaşı ölçüldükten sonra). oy'daki araçları bu telefon daha yeni biliyorsa kendi bildiği kalır: çekimsiz
   kalmış bir telefon takibi alınca giden ana araç için "12 dakikadır konum gelmiyor" yazıyordu. Bilinen kaydın anı her okumada değişmez
   (haberi yinelenmesin, 630) */
function gkAnaSatir(o) {
  const once = GK.onc,
    bilinen = [GK.yur].concat(once).filter(Boolean);
  GK.yur = gkYurSatiri(o, CS.yayinAlT);
  GK.onc = (Array.isArray(o.oy) ? o.oy : [])
    .filter(x => x && x.c && nbPk(x.plaka) && Array.isArray(x.ll) && x.t > 0)
    .slice(0, 4)
    .map(x => {
      const t = CS.satAlT - Math.max(0, o.t - x.t); // yürütenin saatinden bu telefonunkine
      return (
        bilinen.find(y => y.c === x.c && y.t > t - 60000) || {
          ...{ c: x.c, sn: x.t, ia: x.ia, ll: x.ll, sp: +x.sp || 0, tur: 'konvoy', t, kt: t, dur0: t - Math.max(0, x.t - x.dur0 || 0) },
          ...{ plaka: nbS(x.plaka).slice(0, 24), tip: nbS(x.tip).slice(0, 60), ad: nbS(x.ad).slice(0, 60) }
        }
      );
    });
  for (const x of GK.onc) if (!once.some(y => y.c === x.c)) gkGoruldu(x);
}
/* Araç satırlarına (480 araclarOku) eklenecek önceki yürütenler; G: sunucudaki bütün satırlar. Kendi satırı ya da aynı plakadan başka
   telefon görünen, takibi geri alan ve yeni hareketten önce kalan bırakılır */
function gkOnceki(G) {
  const h = hareketK();
  if (!h || !GK.onc.length || CS.devralBak) return []; // çekimsiz alınan takipte önceki yürütenin yayını daha okunmadı (392 devralGec)
  const P = [gkAnaBilinir() && anaArac().plaka, AR.w != null && (store.get('it_arac') || {}).plaka].map(nbPk),
    var_ = o => G.some(x => x.t > o.t - 2 * 60000 && (x.c === o.c || nbPk(x.plaka) === nbPk(o.plaka))),
    L_ = GK.onc.filter(o => o && o.t > h.ts && o.c !== gkYuruten() && !P.includes(nbPk(o.plaka)) && !var_(o));
  if (watchId != null && L_.length !== GK.onc.length) store.set('it_onc', (GK.onc = L_));
  return L_.filter(o => o.c !== (kimBilgi() || {}).c).map(o => ({ ...o }));
}
const gkOnceYayin = () =>
  GK.onc.length ? GK.onc.map(({ c, ad, plaka, tip, ll, sp, t, dur0, ia }) => ({ c, ad, plaka, tip, ll, sp, t, dur0, ia })) : undefined;
// Yedek kaynak (380) ekranda: konvoyun görünen yeri susan ana aracın değil, konvoydaki bir aracındır
const gkYedek = () => watchId == null && !!CS.yedekT && Date.now() - CS.yedekT < 3 * 60000;
/* Susan ana araç, konvoyun yeri öbür araçlardan gelirken, araç satırı biçiminde (630 kdKontrol): bant ve harita konvoyu göstermeyi
   sürdürdüğü için ana araçtan konum gelmediği hiçbir yerde yazmıyordu */
function gkAnaSusan() {
  const s = gkYedek() && CS.anaT,
    t = s && (s.al || s.t);
  return s && !gkVar(GK_ANA, 'g')
    ? { c: 'ana', plaka: gkAnaAd(), tur: 'konvoy', ll: pointAt(s.p), sp: 0, t, kt: t, _d: s.p, _off: 0 }
    : null;
}
/* Satır ana aracın mı: 1 takibi yürüten telefonun kendi araç satırı, 2 aynı araçtaki ikinci telefon, 0 başka araç. Ana aracın yanında duran
   başka araç sayılınca iki araçlık konvoyda ana aracın arızası hiç söylenmiyordu. İkinci telefon susunca da ana araçtadır (başka yerde
   görülmediyse, gkAyir): sürücünün telefonu kilitlenince giden ana araç için "10 dakikadır konum gelmiyor" deniyordu */
function gkAnanin(o) {
  if (takipDurdu() || o.tur === 'kisi') return 0;
  if (o.c === gkYuruten()) return 1;
  if (!nbPk(o.plaka) || nbPk(o.plaka) !== nbPk(anaArac().plaka)) return 0;
  const m = gkGeri(o);
  return (m == null ? gkAnaBilinir() && !gkVar(o, 'a') : Math.abs(m) < 500) ? 2 : 0;
}
// Ana aracın hangisi olduğu biliniyor mu (531); yürüten aracını seçmemişse notun ilk aracı sanılıyordur
const gkAnaBilinir = () => !!(watchId != null ? aracimBilinen(aracimAday()) : anaArac().k);
/* Ana aracın haberdeki adı: plakası. Bilinmiyorsa ve sanılan plakayla başka araç katılmışsa "Ana araç" yazar: yolda giden aracın sürücüsü
   kendi plakası için "durdu" haberi görüyordu */
function gkAnaAd() {
  const p = anaArac().plaka,
    baska = () => AR.L.some(o => o.tur !== 'kisi' && !o._ana && nbPk(o.plaka) === nbPk(p));
  return (p && (gkAnaBilinir() || !baska()) && p) || 'Ana araç';
}
/* Güzergahın p ve q metrelerindeki iki yerin arasındaki yol (metre; q gerideyse eksi). Çizginin çıkıp yine aynı yere döndüğü bölüm (yan
   yolun ucundaki nokta, kavşağın dibinden girip çıkılan köy) arada kalıyorsa sayılmaz: konvoy oraya girmeden geçince kavşağın iki
   yanındaki araçlar o bölüm kadar ayrı görünüyor, daha kavşağa gelmemiş araçlara "Konvoydan 17 kilometre geride kaldınız" deniyordu */
function gkAra(p, q) {
  if (q < p) return -gkAra(q, p);
  return gkDonusler().reduce((u, { a, b, h }) => {
    const p1 = Math.max(p, a),
      q1 = Math.min(q, b);
    return u - Math.max(0, q1 - p1 - (p1 - a) - (b - q1) - h);
  }, q - p);
}
/* Konvoy geri dönmüşse (yanlış sapak, kapalı yol, iptal) çizgide geriye giden araç öndedir: q, konvoyun gittiği yönde p'nin kaç metre
   ilerisinde */
const gkOnde = (p, q) => (GK.ters ? -gkAra(p, q) : gkAra(p, q));
/* Konvoy dönmüşse aracın yönü (1: çizginin, -1: konvoyun). Kendisi dönen araç konvoyla çevrilir; dönmeyen, ancak konvoy 5 km geri gidince:
   karşı yöndeki dinlenme yerine girmek için 800 metre geri gelen konvoyda, önde bekleyen öncü için herkese "durdu, konvoyun 7 km gerisinde"
   deniyordu. Geride kaldığı söylenmiş araç, konvoy ona dönerken de yanından geçip gidince de geridedir. d: aracın, m: ana aracın metresi */
function gkIsaret(o, d, m) {
  if (!GK.ters) return 1;
  if (gkVar(o, 'g')) return d > m ? -1 : 1;
  const a = GK.uc[GK_ANA.c],
    u = GK.uc[gkKim(o)];
  return (u && u.ters) || Math.abs(a.d - a.u) > 5000 ? -1 : 1;
}
// d. metredeki araç (o), m. metredeki ana aracın kaç metre ilerisinde (eksi: gerisinde)
const gkYeri = (o, d, m) => gkIsaret(o, d, m) * gkAra(m, d);
// d. metredeki araç (o), konvoya katılmış ve m. metrede olan bu telefonun aracının kaç metre ilerisinde
function gkBana(o, d, m) {
  const f = gkAra(m, d);
  if (!GK.ters) return f;
  const a = gkAnaMetre();
  return gkYeri(o, d, a) < gkYeri(gkBenSatir(), m, a) ? -Math.abs(f) : Math.abs(f);
}
/* Aracın (k) çizgide hangi yöne gittiği: en uç yerinden (u) 500 m geri gelince döner. true: geri gidiyor */
function gkYon(k, d) {
  const u = GK.uc[k] || (GK.uc[k] = { d, ters: false });
  u.an = Date.now();
  if (u.ters ? d < u.d : d > u.d) u.d = d;
  else if (Math.abs(d - u.d) > 500) Object.assign(u, { d, u: u.d, ters: !u.ters });
  return u.ters;
}
/* Konvoy geri mi gidiyor: ana araçla birlikte yeri bilinen araçların en az yarısı. Yalnız ana araç dönmüşse (kalan aracı almaya) öbürleri
   geride değil ileridedir */
function gkTersBak(m) {
  const an = Date.now(),
    T = Object.entries(GK.uc).filter(([k, u]) => k !== GK_ANA.c && an - u.an < 5 * 60000);
  GK.ters = gkYon(GK_ANA.c, m) && T.length > 0 && T.filter(x => x[1].ters).length * 2 >= T.length;
}
/* Çizginin aynı yere döndüğü bölümler { a, b: başı ve sonu (m), h: ikisinin arası, k: yolu ne kadar uzattığı }: noktadan sonraki 20 km'nin
   önceki 20 km'ye 50 metreden (aynı yönde sürüyorsa 400 metreden) yakın geçtiği yerlerden yolu en çok uzatanı. Dönemecin iki kolu ters
   yöndedir, sayılmaz. Önce 200 metrede bir kabaca bakılır: çizgi değişince uzun güzergahta da birkaç binde bir saniye sürer */
function gkDonusler() {
  if (GK.don.R === R) return GK.don.L;
  const D = syRota(),
    top = D.C[D.C.length - 1],
    yer = d => syYer(D.G, D.C, d),
    L = [];
  for (let i = 1; i < last(); i++) {
    const w = WPD[i],
      B = [];
    let en = { a: w, k: 500 };
    const bak = a => {
      for (const z of syKollar(D, yer(a), SYK.esik)) {
        const k = z.d - a - z.off;
        if (z.d > w && z.d < w + 20000 && k > en.k && (z.off < 50 || syAciFark(z.y, syAci(D.G, D.C, a)) < 60))
          en = { a, b: z.d, h: z.off, k };
      }
    };
    for (let b = w + 200; b < Math.min(top, w + 20000); b += 200) B.push([b, yer(b)]);
    for (let a = w; a > Math.max(0, w - 20000); a -= 200) {
      const p = yer(a);
      if (!B.some(([b, q]) => Math.abs(q[0] - p[0]) < 0.006 && Math.abs(q[1] - p[1]) < 0.01 && b - a > 1000 && hav(p, q) < 600)) continue;
      bak(a);
      bak(a - 100);
    }
    const a0 = en.a;
    for (let a = a0 - 90; en.b && a < a0 + 100; a += 10) if (a > 0 && a < w) bak(a);
    // iç içe bölümlerden uzunu sayılır (yan yolun iki ayrı köyündeki noktalar)
    while (L.length && en.b && L[L.length - 1].b > en.a && L[L.length - 1].k < en.k) L.pop();
    if (en.b && !(L.length && L[L.length - 1].b > en.a)) L.push(en);
  }
  GK.don = { R, L };
  return L;
}
/* İlerleme (p) geri gitmez: konvoy yanlış sapaktan topluca dönünce ana araç dönülen yerde sayılıyor, yan yana giden araçların hepsine
   "3,5 km geride kaldı" deniyordu. Konumu (ll) ilerlemenin 500 m'den çok gerisindeyse ana aracın çizgideki gerçek yeri, değilse null */
function gkGeriden(ll, p) {
  const g = GK.geri;
  if (g.ll !== ll || g.p !== p || g.R !== R) {
    const r = ll && !gkVaris() ? projeKonvoy(ll) : null;
    GK.geri = { ll, p, R, d: r && r.off < GK_YAN && r.d < p - 500 ? r.d : null };
  }
  return GK.geri.d;
}
/* Ana aracın çizgideki şimdiki yeri. Yürütende, yan yolun ucundaki noktaya girmeden geçilince ilerleme 1,5 km kavşakta bekler (390
   izdenGecisSurekli); araç o arada çizginin sapaktan sonraki kolundadır. Geri dönerken çizgiden ayrılan araç ayrıldığı yerdedir */
function gkYerim() {
  const s = GK.ana[GK.ana.length - 1];
  if (watchId == null) return GK.geri.d == null || GK.geri.R !== R || !s ? prog : gkYer(GK.ana, Date.now()) || s[1];
  const g = gkGeriden(lastFix, prog);
  if (g != null) return g;
  if (CS.yanYol) return s && s[1] < prog - 500 ? s[1] : prog;
  return CS.rotaD > prog + 1000 && gkAra(prog, CS.rotaD) < GK_UZAK + 1000 ? CS.rotaD : prog;
}
/* Yazanın saati bu telefonunkinden kaç ms ileride. Ölçülen fark (satırdaki saat − sunucuya yazıldığı an), saat farkı eksi ağ gecikmesidir:
   son on ölçümün en büyüğü gerçeğe en yakınıdır. Elle kurulmuş saati 40 sn şaşan telefonun aracı 1 km ötede görünmesin */
function gkSaat(kim, fark) {
  const I = GK.saat[kim] || (GK.saat[kim] = []);
  I.push(fark);
  if (I.length > 10) I.shift();
  return Math.max(...I);
}
// Kayda bir yer ekler; aracın gidemeyeceği kadar geriye düşen yer (dönüş, yeniden başlayan intikal) kaydı baştan başlatır
function gkYaz(I, t, m, sp) {
  const s = I[I.length - 1];
  if (!(t > 0) || !isFinite(m) || (s && t < s[0] + 1000)) return;
  if (s && s[1] - m > 300 + (45 * (t - s[0])) / 1000) I.length = 0;
  /* On saniyede bir yer yeter: kayıt en az yirmi dakikalıktır. Duruşun yalnız başı ve sonu tutulur: saatlerdir duran aracın ne zaman
     durduğu unutulmasın */
  const e = I[I.length - 2],
    durur = x => x[2] <= 1.5 && Math.abs(x[1] - m) < 50;
  if (e && (t - e[0] < 10000 || (!(sp > 1.5) && durur(s) && durur(e)))) I.pop();
  I.push([t, m, sp > 0 ? sp : 0]);
  if (I.length > 125) I.shift();
}
// Kaydın t anındaki metresi: iki ölçümün arası oranla, uçları son hızla en çok 45 sn; bilinmiyorsa null
function gkYer(I, t) {
  const s = I[I.length - 1],
    b = I[0];
  if (!s) return null;
  const y = I.length > 1 && s[1] < I[I.length - 2][1] - 20 ? -1 : 1; // geri giden araç
  if (t >= s[0]) return t - s[0] > GK_ES ? null : s[1] + (y * s[2] * (t - s[0])) / 1000;
  if (t < b[0]) return b[0] - t > GK_ES ? null : b[1] - (b[2] * (b[0] - t)) / 1000;
  let i = I.length - 1;
  while (I[i - 1][0] > t) i--;
  const [t0, m0] = I[i - 1],
    [t1, m1] = I[i],
    u = gkAra(m0, m1),
    f = (t - t0) / (t1 - t0);
  if (t1 - t0 > 150000 && Math.abs(u) > 1000) return null; // arada uzun süre konum gelmedi: o an nerede olduğu bilinmez
  return f < 0.5 ? m0 + u * f : m1 - u * (1 - f);
}
// Ana aracın vardığı an (ms), varmadıysa 0
const gkVaris = () => (varisVar() ? (EV.find(e => e.k === last() && e.t === 'var') || {}).ts || 1 : gorVaris());
// İntikal sürüyor mu: başı varınca biter (370), kuyruğu daha yoldadır; üç saat daha sayılır
const gkSurer = () => !arsivMi() || Date.now() - gkVaris() < 3 * 3600e3;
// Ana aracın t anındaki metresi; vardıktan sonra telefonu kapansa da varış yerindedir
function gkAnaYer(t) {
  const m = gkYer(GK.ana, t),
    v = m == null && gkVaris();
  return v && t >= v ? CUM[CUM.length - 1] : m;
}
// Ana aracın ve konvoydaki bu telefonun şimdiki yerini kayda alır (480 aracCiz her okunuşta çağırır)
function gkKayit() {
  if (!R.length) return;
  const top = CUM[CUM.length - 1],
    x = CS.taban,
    kim = gkYuruten();
  if (!GK.yol || GK.yol[0] !== yon || Math.abs(GK.yol[1] - top) > 300 || GK.yol[2] !== kim) {
    GK.ana.length = GK.ben.length = 0; // başka güzergahın metreleri ya da başka ana araç (takip başka telefona geçti, 380)
    GK.b = {};
    GK.uc = {};
    GK.ters = false;
    if (GK.yol && GK.yol[2] && GK.yol[2] !== kim) GK.dev = Date.now();
  }
  GK.yol = [yon, top, kim];
  if (watchId != null) {
    gkDevraldi();
    const m = gkYerim();
    gkYaz(GK.ana, lastFixT, m, benimHareket().sp);
    return gkTersBak(m);
  }
  /* Konvoy planlanandan başka yola girince (393) ana aracın çizgisi hemen, bu telefonunki 15–40 sn sonra uyarlanır: o arada giden ana
     aracın yeri bu çizginin metresiyle bilinmez, duran ana araç ise ayrıldığı yerdedir. Yan yana giden araçlara "geride kaldı", ardından
     "yetişti" deniyordu */
  if (CS.izle && x && !gkYedek() && !(x.off > GK_YAN && x.sp > 1.5)) {
    /* Yayındaki konum yayından ne kadar eski (090 yerAlT): uzun tüneldeki ana aracın yayını eski yeriyle gelmeyi sürdürür. Tünelin ağzında
       duruyor sayılınca geride kalan araca "yetişti" deniyordu. Duran telefon yeni konumu seyrek alır: o, yayın gelirken de oradadır */
    const eski = x.t === CS.yayinT && CS.yerAlT > 0 ? CS.satAlT - CS.yerAlT : 0,
      t = x.al ? x.t - gkSaat(x.en ? 'arka' : 'ana', x.t - x.al) : x.t,
      s = x.off > GK_YAN && GK.ana[GK.ana.length - 1],
      g = s ? null : gkGeriden(x.ll, x.p),
      sp = g == null ? x.sp : x.hiz;
    gkYaz(GK.ana, sp > 1.5 || eski > 30000 ? t - eski : t, s ? s[1] : g == null ? x.p : g, sp);
    if (gkAnaUykuda(x)) gkYaz(GK.ana, Date.now(), GK.ana[GK.ana.length - 1][1], 0);
    gkTersBak(GK.ana[GK.ana.length - 1][1]);
  }
  const b = benimYolum();
  if (b != null) gkYaz(GK.ben, AR.ft, b, AR.sp);
}
// Konvoya katılan bu telefonun aracı, sunucudaki satırların biçiminde
const gkBenSatir = () => ({
  c: 'ben',
  t: Date.now() - AR.ft > GK_ESKI ? AR.ft : Date.now(),
  kt: AR.ft,
  sp: AR.sp,
  dur0: AR.dur0,
  ll: AR.ll
});
// Bu telefon konvoyun aracı mı (bağımsız görevdeki araç konvoyla gitmez: geride kaldığı söylenmez)
const gkBenVar = () => watchId == null && AR.w != null && (store.get('it_arac') || {}).tur !== 'bagimsiz';
// Satırdaki yerin, bu telefonun saatiyle anı. Tüneldeki aracın satırı eski konumla gelmeyi sürdürür: konumun kendi anı (kt) sayılır, yoksa
// araç konvoydan kopuyor görünürdü. Duran araç ise satır yazılırken de oradadır (t)
const gkAn = o => (o._uy || o._ia ? gkSon(o) : ((!gkDuruyor(o) && o.kt) || o.t) + ((o._an || o.t) - o.t));
/* Son satırına göre duruyor: durduktan (dur0) sonra da aynı yerden konumu gelmiş. Yalnız hıza bakılmaz: tüneldekinin, konumu seyrek gelenin
   hızı da 0 yazılır (480). Durduğu kesin değilse yerinin anı konumun kendi anıdır. Arka plan takibi giderken yarım dakikada bir yazar: hızı
   0 gelen satırı bir dakikadır yenilenmeyen araç da duruyordur (yolda kalan aracın uzaklığı on dakika donup kalıyordu) */
const gkDuruyor = o => o.sp <= 1.5 && (o._ia ? Date.now() - gkDur0(o) > 60000 : (o.kt || o.t) - o.dur0 > 5000);
/* Telefonu kilitli araç durunca arka plan takibi de uyur: satırı yenilenmez, araç oradadır (_uy). Sunucudaki uzun duruşların üçte birinde
   telefon 75 saniye dolmadan susmuştu: "durdu" haberi hiç verilmiyor, 11. dakikada "konum gelmiyor" yazıyordu. Aynı konum bir buçuk
   dakikadır okunuyorsa öyledir (çekimsiz yerden çıkan aracın biriken konumları yarım dakikada gelir). Ana araç da orada durduysa sayılmaz:
   konvoyla birlikte kalkan aracın telefonu 1–2 km sonra uyanır (gkAyrildi), şarjı biten telefon hiç uyanmaz. Birlikte durdukları, yeni
   konum gelene dek unutulmaz: ana aracın kaydı yarım saatte kayar, yeni açılan telefonda boştur (biten mola olaylarda kalır). Konvoyla
   giden araç için "durdu, 56 kilometre arkanızda" deniyordu */
function gkUykuda(o) {
  const K = o._ia && IA.K[o.ia];
  if (!K || !K.ayni || K.t !== o.t || !gkDuruyor(o)) return false;
  const t0 = gkDur0(o);
  if (
    GK.ana.some(([t, m, sp]) => t > t0 - 60000 && sp <= 1.5 && Math.abs(gkAra(o._d, m)) < GK_UZAK) ||
    EV.some(e => gkYerinde(e, o) && t0 < e.bit)
  )
    K.bir = K.t;
  return K.bir !== K.t && K.okT - K.ayni >= 90000;
}
// İzlenen ana aracın telefonu kilitli, araç duruyor (230 uzakDurur) ve yeri bir buçuk dakikadır aynı okunuyor: hâlâ oradadır
function gkAnaUykuda(x) {
  const an = Date.now();
  if (!uzakDurur() || an - IZ.okT > 90000) GK.uy = null;
  else if (!GK.uy || GK.uy[0] !== x.t) GK.uy = [x.t, an];
  return !!GK.uy && an - GK.uy[1] >= 90000;
}
/* Ana araç konvoyla birlikte dururken telefonu sustu, araçların çoğu oradan 6 km'den çok uzaklaştı: orada durduğu artık varsayılmaz (230
   uzakDurur). Yeri öbür araçlardan alınır, takip onlardan birine geçer (380). Molada telefonu kapanan ana aracın konvoyu altı saat
   "Duruyor" görünüyordu */
const gkAnaSustu = () => !!GK.sus && GK.sus === ((CS.yedekT ? CS.anaT : CS.taban) || {}).t;
// Satırın geçerli olduğu son an
const gkSon = o => (o._uy ? Date.now() : o.t);
/* Giderken susan aracın şimdi nerede olduğu bilinmez: üç dakika sonra uzaklığı yazılmaz ve söylenmez; on dakika sonra "Konum yok" ile son
   yerinin uzaklığı yazar (480 aracSustu) */
const gkBilinmez = o => !o.ana && !gkDuruyor(o) && Date.now() - gkAn(o) > 3 * 60000 && !aracSustu(o);
// Telefonu uyuyan araçtan konvoy ayrılmış (g: ana araca göre yeri, eksi geride): listede yazan uzaklık sesle de söylenir
const gkKaldi = (o, g) => g < -GK_UZAK && !o._var && gkDuruyor(o) && gkGeri(o) == null;
// Aracın son ölçümü (GK.b)
const gkB = o => GK.b[gkKim(o)] || (GK.b[gkKim(o)] = { t: 0, m: null, a: null, n: 0, dd: o._d, yan: 0 });
/* Güzergahtan uzakta giden aracın yeri güzergahın metresiyle bilinmez: konvoy topluca yol değiştirmiş, çizgi daha uyarlanmamış olabilir
   (393). Üç dakikadır öyleyse araç gerçekten yan yoldadır, izdüşümünden ölçülür */
const gkYanda = o => o._off > GK_YAN && !gkDuruyor(o) && !(Date.now() - gkB(o).yan > 3 * 60000);
/* Güzergahın d. metresindeki aracın (o) aynı andaki ana araca, ben: konvoya katılmışsa bu telefona göre farkı: metre, eksi = geride. Konumu
   beş dakikadan eskiyse, yan yola yeni girdiyse ya da o anın kaydı yoksa null */
function gkAyni(d, o, ben) {
  const t = gkAn(o);
  if (d == null || Date.now() - t > GK_ESKI || gkYanda(o)) return null;
  const bana = ben && watchId == null && AR.w != null,
    m = bana ? gkYer(GK.ben, t) : gkAnaYer(t);
  return m == null ? null : bana ? gkBana(o, d, m) : gkYeri(o, d, m);
}
/* Ekrana yazılan fark. Null: aracın son yeri konvoyun şimdiki yerine göre yazılır (yeri değişmeyen duran araç, susan araç, gittiği hiç
   görülmeyen araç: yeni katılanın tek konumu gelmişken ana araç uzaklaştıkça arası donuyordu). Ana aracın o andaki yeri bilinmiyorsa
   (tünel) giden aracın arası son ölçülen kadardır */
function gkFark(d, o, ben) {
  if (gkDuruyor(o) || (o.sp <= 1.5 && KD.dur[o.c] && !KD.dur[o.c].yt)) return null;
  const f = gkAyni(d, o, ben),
    b = GK.b[gkKim(o)];
  return f == null && b && b.m != null && Date.now() - b.an < 3 * 60000 && !(ben && watchId == null && AR.w != null) ? -b.m : f;
}
/* Uzaklıkların ölçüldüğü yer: ana aracın şimdiki yeri. Ondan ses kesilince izleyen telefon onu bir süre son hızıyla ilerletir (prog):
   molaya girerken telefonu kilitlenen ana aracın yanında duranlar "5 km geride" görünüyordu. O zaman yeri, son ölçümde ona en yakın olan
   aracınkinden bilinir: o gidiyorsa araları korunur, durduysa ana aracın yanına gelip durmuştur */
function gkAnaMetre() {
  const an = Date.now(),
    s = GK.ana[GK.ana.length - 1];
  if (!s || gkAnaYer(an) != null) return gkYerim();
  const Y = AR.L.map(o => [o, (GK.b[gkKim(o)] || {}).ms, an - gkAn(o)])
    .filter(([o, m, yas]) => Math.abs(m) < GK_UZAK && yas < 2 * 60000 && o._d != null)
    .sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0];
  if (!Y) return s[2] > 1.5 || gkAnaSustu() ? gkYerim() : s[1];
  const y = gkIsaret(Y[0], Y[0]._d, s[1]);
  if (gkDuruyor(Y[0])) return y < 0 ? Math.min(s[1], Y[0]._d) : Math.max(s[1], Y[0]._d);
  return Y[0]._d + y * (Y[1] + (Y[0].sp * Y[2]) / 1000);
}
// Güzergahın d. metresindeki aracın şimdiki yeri: ana araçla arası korunur (geç gelen konum ve aradaki çıkmaz yan yol konvoyu uzatmasın)
function gkSimdi(d, o) {
  const f = gkFark(d, o),
    m = gkAnaMetre();
  return m + (f == null ? gkAra(m, d) : gkIsaret(o, d, m) * f);
}
// Araç ana aracın kaç metre gerisinde (eksi: ilerisinde); bilinmiyorsa null
function gkGeri(o) {
  const f = o && gkAyni(o._d, o);
  return f == null ? null : -f;
}
// Konvoya katılan bu telefonun aracı, öbürlerinin satırı gibi; konvoyda değilse ya da güzergahtan uzaksa null
function gkBen() {
  if (watchId != null || AR.w == null || !AR.ll || !R.length) return null;
  const p = projeKonvoy(AR.ll);
  return p.off < GK_UZAK ? { ...gkBenSatir(), _d: p.d, _off: p.off } : null;
}
const gkBenGeri = () => gkGeri(gkBen());
/* Konvoy geri dönmüş, önünde giden bu telefonun aracı dönmemiş: konvoy arkasındadır. "Konvoydan 17 km geride kaldınız" denince yetişmek
   için hızlanıp daha çok uzaklaşırdı */
const gkDonmedi = () => GK.ters && !(GK.uc.ben || {}).ters && !!GK.b.ben && GK.b.ben.d > gkAnaMetre();
/* Bu telefonun aracının konvoyla arası (metre; eksi: ilerisinde): araç kartında ve sesli yanıtta. Konvoy yoldayken ve son bir buçuk
   dakikada ölçülmüşse, yoksa 0: varışta yan yana park etmiş aracın kartında yarım saat "Konvoy 1,7 km ileride" yazıyordu */
function gkBenAra() {
  if (watchId != null) return gkAnaAra();
  const b = GK.b.ben;
  if (!b || !b.a || !gkBenVar() || !gkBakilir() || gkVaris() || Date.now() - b.an > 90000) return 0;
  return gkDonmedi() ? -Math.abs(b.a) : b.a;
}
// Uzaklığın yazısı: yanında · 1,2 km geride · 1,2 km ileride (f: metre, eksi = geride)
function gkYazi(f) {
  return f == null ? '' : Math.abs(f) < 150 ? 'yanında' : ondalik(Math.abs(f) / 1000) + ' km ' + (f < 0 ? 'geride' : 'ileride');
}
// Aracın adı: plakası (aynı araçta iki telefon tek araçtır), yazılmamışsa ya da plakası başka araçtaysa (gkAyir) telefonun kodu
const gkKim = o => o._gk || (o._gk = (o.tur !== 'kisi' && o.c && !gkVar({ _gk: o.c }, 'a') && nbPk(o.plaka)) || o.c);
// Araç başına bir satır: konumu en yeni olan telefonunki
function gkTek(L_) {
  const E = new Map(),
    yeni = o => (o._uy ? o.t : gkAn(o));
  for (const o of L_) {
    const e = E.get(gkKim(o));
    if (!e || yeni(o) > yeni(e)) E.set(gkKim(o), o);
  }
  return [...E.values()];
}
/* Aynı plakayla katılmış iki telefon bir araçtır; aralarında 1 km'den çok varsa ayrı araçtadırlar: plaka yanlış seçilmiş, molada öbür araca
   geçilmiş ya da telefon çıkışta unutulmuştur. Hangisinin konumu yeniyse araç orada sayılıyor, yarım dakikada bir herkese "geride kaldı",
   "yetişti" gidiyordu. Plaka ana araca yakın olanda kalır (biri ana aracın kendisi de olabilir); öbürü bu intikalde kendi koduyla izlenir,
   geride kalışın kaydını o alır. Çıkıştan hiç ayrılmamış olan unutulmuş telefondur: konvoyla çıkmış sayılmaz. Bir kez şaşan konum araçları
   ayırmaz: ayrı görülen telefon kırk beş saniye sonraki satırında da ayrıysa ayrılır, o arada yeri sayılmaz (_sup) */
function gkAyir() {
  const E = takipDurdu() || !gkAnaBilinir() ? {} : { [nbPk(anaArac().plaka)]: 0 },
    an = Date.now();
  let yaz_ = 0;
  AR.L.map(o => [o, /^(kisi|bagimsiz)$/.test(o.tur) || o._ana || !nbPk(o.plaka) ? null : gkGeri(o)])
    .filter(x => x[1] != null)
    .sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))
    .forEach(([o, m]) => {
      const p = gkKim(o);
      if (!(p in E)) E[p] = m;
      if (!(Math.abs(m - E[p]) > GK_YAKIN)) return delete GK.ay[o.c];
      const s = GK.ay[o.c] || (GK.ay[o.c] = { t: o.t, an });
      o._sup = o.t === s.t || an - s.an < 45000;
      if (o._sup) return;
      const y = o._d > GK_YAKIN && gkVar(o, 'y');
      yaz_ = o._gk = o.c;
      KD.uy[gkAnah(o, 'a')] = an;
      for (const ne of ['y', 'g', 'd'])
        if (KD.uy[p + ':' + ne] && (ne !== 'y' || y)) {
          KD.uy[gkAnah(o, ne)] = KD.uy[p + ':' + ne];
          if (ne !== 'y') delete KD.uy[p + ':' + ne];
        }
    });
  if (yaz_) store.set('it_kdUy', KD.uy);
}
/* Aracın kaydı (630 KD.uy; it_kdUy'da saklanır, uygulama yeniden açılınca haber yinelenmez): y birlikte görüldü, g geride kaldığı söylendi,
   d ondan sonra durduğu söylendi, v vardı, a plakasındaki araçta değil (gkAyir). Bu intikalin hareketinden önceki kayıt geçersizdir: dönüş
   ve aynı güzergahla ertesi gün baştan başlar. Hareket saati sonradan birkaç dakika ileri alınabilir: birlikte görülenin kaydı on dakika
   önceden sayılır */
const gkAnah = (o, ne) => gkKim(o) + ':' + ne;
function gkVar(o, ne) {
  const h = gkSurer() && hareketK();
  return !!h && KD.uy[gkAnah(o, ne)] > h.ts - (ne === 'y' ? 10 * 60000 : 0);
}
/* İntikali yürütürken yolda kalan araç, takibi öbür araca geçince konvoyun araçlarından biri olur (480 aracDevir): kaydı sürer, haberi
   yinelenmez */
function gkDevir(o) {
  const e = 'ana' + (o.c === 'ben' ? (kimBilgi() || {}).c : o.c) + ':g',
    t = KD.uy[e];
  if (!t || e === gkAnah(GK_ANA, 'g')) return;
  delete KD.uy[e];
  for (const ne of ['y', 'g', 'd']) KD.uy[gkAnah(o, ne)] = t;
  store.set('it_kdUy', KD.uy);
}
// Aracın durduğu an, gidiyorsa 0. Kendi yazdığı (dur0) öncedir: 630'unki duruştan önceki son okumanın anıdır, süreyi 20 sn uzun gösterir
const gkDur0 = o => (o.sp > 1.5 ? 0 : o.dur0 || (KD.dur[o.c] || {}).t0 || 0);
// Son satırına göre `sure` ms'dir duruyor; kırmızı ışıkta bekleyen bu kadar durmaz
const gkDurdu = (o, sure = 75000) => !!gkDur0(o) && gkSon(o) - gkDur0(o) >= sure;
// Araç bu molanın yerinde mi (yeri yazılmamış mola sayılır)
const gkYerinde = (e, o) => e.t === 'mx' && (!e.ll || !o.ll || hav(e.ll, o.ll) < 1500);
/* Aracın telefonu uyuyor: arka plan konumu da durduğu yerde kaldı (230 izUyur) ya da konvoyun mola yerinde kilitlendi. Molada herkes
   telefonunu kilitler; on dakika sonra her biri için "konum gelmiyor" uyarısı çıkıyordu. Susan ana aracın satırı 'ana'dır (gkAnaSusan) */
const gkUyur = o =>
  o.c === 'ana' ? gkAnaSustu() : izUyur(o) || (!(o.sp > 1.5) && EV.some(e => gkYerinde(e, o) && o.t > e.ts - 10 * 60000 && !(o.t > e.bit)));
/* Konvoy uyuyan araçtan ayrılalı on dakika oldu: araç da kalkmış olsaydı bu sürede duyulurdu. Duyulmadıysa orada kalmış ya da telefonu
   susmuştur: "konum gelmiyor" yazar (480 aracSustu). Yeni açılan telefon ana aracın on dakika önceki yerini bilmez: biten molaya bakar */
function gkAyrildi(o) {
  if (o.c === 'ana') return gkAnaSustu() && Date.now() - GK.susT > 5 * 60000; // takip çoğu kez o arada öbür araca geçer
  if (o._d == null || !(o._off < GK_UZAK)) return false;
  const t = Date.now() - 10 * 60000,
    m = gkAnaYer(t);
  return (
    gkYeri(o, o._d, m == null ? gkAnaMetre() : m) < -GK_UZAK && (m != null || EV.some(e => gkYerinde(e, o) && e.bit < t && o.t <= e.bit))
  );
}
// Araç konvoydan yavaş gidiyor: onu geçip giden araçların yanındadır, yetişmiş değildir
const gkYavas = o => o.sp > 1.5 && o.sp < (GK.ana[GK.ana.length - 1] || [0, 0, 0])[2] - 4;
/* "Geride kaldı" yazılan araç (liste, kart, özet): geride kaldığı söylenmiş ve daha yetişmemiş. Haberi vermemiş telefonda (konvoya katılan,
   izlemeye sonradan başlayan) konvoyun 2 km gerisinde duran da; konvoyla çıkmadığı görülmüş araç değil. Konvoy onu almaya geri dönmüşse
   yanındadır */
const gkGeride = o =>
  o._ana
    ? gkVar(GK_ANA, 'g')
    : !o._var &&
      ((gkVar(o, 'g') && (!(o._a < GK_GELDI) || gkYavas(o))) || (o._a > GK_UZAK && gkDurdu(o) && (gkVar(o, 'y') || !gkVar(GK_ILK, 'y'))));
// Geride kalışın adı: çıkışta kaldı, mola yerinde kaldı (konvoy oradan kalkmadan önce durmuş), durdu; gidiyorsa geride kaldı
function gkNeden(o) {
  if (!gkDurdu(o)) return 'geride kaldı';
  if (o._d < 500) return 'çıkışta kaldı';
  return EV.some(e => gkYerinde(e, o) && Date.now() - e.bit < 30 * 60000 && gkDur0(o) < e.bit) ? 'mola yerinde kaldı' : 'durdu';
}
/* Güzergahtaki araçlar ve ana aracın kaç metre gerisinde oldukları: [[araç, metre ya da null]]; konvoya katılan bu telefon da ('ben').
   Duran araç da son satırının anına göredir: o satır yarım dakikalık olabilir, moladan kalkan araç daha orada sanılırdı */
function gkAraclar() {
  const L_ = gkTek(
      AR.L.filter(o => !/^(kisi|bagimsiz)$/.test(o.tur) && o._off < GK_UZAK && !o._dis && !o._var && !o._ana && !o._sup && !gkVar(o, 'v'))
    ),
    ben = gkBenVar() && gkBen();
  if (ben) L_.push(ben);
  return L_.map(o => {
    gkDevir(o);
    const b = gkB(o),
      s = GK.ana[GK.ana.length - 1];
    b.yan = o._off > GK_YAN ? b.yan || Date.now() : 0;
    if (!b.yan && Date.now() - gkAn(o) < GK_ESKI) gkYon(gkKim(o), o._d);
    const y = gkVar(o, 'g') ? b.y : gkIsaret(o);
    if (b.y && b.y !== y) Object.assign(b, { a: null, m: b.m == null ? null : -b.m, ms: b.ms == null ? b.ms : -b.ms, n: 0, yk: 0 });
    b.y = y;
    if (s && s[2] <= 1.5 && gkDuruyor(o) && Math.abs(gkAra(o._d, s[1])) < GK_UZAK) b.bd = Date.now();
    return [o, gkGeri(o)];
  });
}
/* Konvoy yoldayken duran aracın önünden öbür araçlar geçer; onlara göre ölçülseydi haberi, konvoyun sonu da 2 km uzaklaşınca verilirdi.
   Onun arası, durduğundan beri ana aracın aldığı yoldan kısa değildir. Moladan ve çıkıştan araçlar sırayla kalkar: orada yalnız öndekine
   bakılır; o durunca ana araç da duruyorduysa (yol çalışması, gişe) yine öyledir. m: araç ana aracın kaç metre gerisinde */
function gkDurali(o, m) {
  if (!gkDurdu(o) || gkNeden(o) !== 'durdu') return 0;
  const t = gkDur0(o) + ((o._an || o.t) - o.t),
    p = gkAnaYer(t),
    q = gkAnaYer(t + 60000),
    son = gkAnaYer(gkAn(o));
  return p == null || (q != null && gkOnde(p, q) < 300) ? 0 : gkOnde(p, son == null ? o._d + gkIsaret(o, o._d, gkAnaMetre()) * m : son);
}
/* Araçların konvoyla arası { ad: metre, eksi = ilerisinde }. Konvoy ana araçtan geriye (ve ileriye) doğru, önündekiyle arası 2 km'yi
   geçmeyen araçlardır: yirmi araçlık konvoyun kuyruğu ana araçtan 5 km geride olsa da geride kalmış değildir. Konvoydaki aracın
   önündekiyle, kopan aracın konvoyun sonuyla arası yazılır; geride kaldığı söylenen araç 700 metreye yaklaşınca yeniden konvoydadır. Konumu
   gelmeyen araç son bilinen yerinde sayılır: arada o var diye arkasındaki kopmuş görünmesin. Konvoy geride kalana dönerken ikisi de
   "geride" olan kuyruk ile o araç, ana aracın ayrı yanlarındadır.
   Önündeki araç yolda kalan ya da konvoydan ayrılan araç yerini koruyordur: telefonu olan araçların birer kilometre aralıkla gittiği
   konvoyda ikincisi arızalanınca "3 araç geride kaldı" deniyordu. Her aracın yeri ve önündekiler bilinir (b.z); arası, eskiden de önünde
   olup daha giden en yakın araçtan (r) ölçülür, aradan eksilenlerin payı ve kendi aralığının 1 km'yi geçeni (z.p) çıkarılır. Eksilenlerin
   payı iki katı sayılır, çünkü yol açılıp konvoy hızlanınca bütün aralıklar açılır. Böylece aralıklı konvoyda da yerinden 2 km gerileyen
   araç söylenir. Yer, araç bir dakika 200 metreden az oynayınca bellidir (b.q): bir kavşağı kaçırıp 3 km geri giden, sonra yeniden ileri
   dönen konvoyda araçlar ana aracın dibine düşüp ayrılır, yerleri eskisidir. Yerinden 500 metre gerileyen (kaydi) kimsenin önündeki
   sayılmaz: konvoyun içinde geriye düşen araç, geçtiklerinin yerini bozmasın. Giden araca bir kilometreden çok yaklaşıp orada kalanın
   yeri artık orasıdır: molada toplanan konvoyda geride kalan araç kilometrelerce geç söyleniyordu. Düzeni bilinmeyenin (sayfa yenilendi,
   takip el değiştirdi) ilk görülen aralığı, 4 km'den kısaysa, yeridir.
   Yüklü araç konvoydan saatte 10 km yavaş gider, ardındakiler onu geçemez: aralık dakikada 200 metreden az açılır. Yer onlarla birlikte
   kayınca, bir de ardı ardına gidenlerin sırası ölçüm oynamasıyla değişince üç araç 6 km geride kalıyor, kimseye söylenmiyordu. Önünde
   konvoydan kopmuş araç olanın yeri bu yüzden büyümez.
   Önünde yavaşlamış araç varken kendisi de geriliyorsa grup ayrılmıştır (ardında sıkışan geçemez): gerçek ara yazılır. Gerilemiyorsa onu
   geçmektedir; o zaman öndeki araç, yerinden 2 km gerileyene dek konvoyun içindedir. Işıkta duran araç da yerini korur, uzun duranı
   gkDurali söyler */
function gkAralar(L_) {
  const A = {},
    an = Date.now(),
    n = GK.ters ? gkAnaMetre() : 0,
    s = GK.ana[GK.ana.length - 1],
    bitti = gkVaris() || (s && s[2] <= 1.5), // ana araç vardı ya da duruyor: öndekiler onun yanında toplanır, duran aracın yeri kalmaz
    M = L_.map(([o, m]) => [o, m != null || o.c === 'ben' ? m : (GK.b[gkKim(o)] || {}).m]).filter(x => x[1] != null);
  for (const y of [false, true]) {
    const onde = [['ana', 0]], // konvoyda giden araçlar ve uzaklıkları, sıradaki aracın önündekiler
      yerli = [['ana', 0]]; // bunlardan yerinde olanlar ve yerleri
    let k = 0,
      acilan = []; // önündekiyle arası açılan, giden araçlar [adı, uzaklığı, yerinden 2 km'den az mı geriledi]
    M.filter(([o, m]) => gkIsaret(o, o._d, n) * m < 0 === y)
      .sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))
      .reduce((S, x) => {
        // ardı ardına gidenlerin sırası ölçüm oynamasıyla değişmesin: 300 metreden yakınken eski sıraları sürer
        let i = S.length;
        while (i && Math.abs(x[1]) - Math.abs(S[i - 1][1]) < 300 && gkB(x[0]).sr < gkB(S[i - 1][0]).sr) i--;
        S.splice(i, 0, x);
        return S;
      }, [])
      .forEach(([o, m], sr) => {
        const b = gkB(o),
          z = b.z,
          ad = gkKim(o),
          u = Math.abs(m),
          gider = !gkDuruyor(o) && an - gkAn(o) < 2 * 60000, // konumu seyrek gelenin hızı 0 yazılır; susanın yeri boşalmıştır
          ardi = m > 0 && !gkVar(o, 'g');
        if (!b.qa || Math.abs(m - b.qa[1]) > 200) b.qa = [an, m];
        const oturdu = m > 0 && an - b.qa[0] > 60000;
        // yavaşça kopan aracın ve ardında sıkışanların yeri onlarla birlikte kaymasın: konvoydan kopukken yalnız yaklaşınca değişir
        if (m > 0 && (!b.q || (oturdu && (u < b.q || !(b.ac || acilan.length))))) b.q = u;
        b.sr = sr;
        b.ac = false;
        const yer = Math.min(u, b.q || 1e9),
          kaydi = u - yer > 500,
          r = ardi && z && !(bitti && gkDuruyor(o)) && onde.filter(x => x[0] in z.y).pop(),
          ayri = kaydi && acilan.length && r && r[0] !== z.o,
          pay = r && !ayri ? 2 * (z.m - z.g - z.y[r[0]]) + z.p : 0,
          ara = pay > 0 ? Math.max(0, u - r[1] - pay) : 1e9,
          f = ara > GK_UZAK ? u - k : Math.min(u - k, ara),
          [son, sy] = yerli[yerli.length - 1],
          g = yer - sy;
        if (
          gider &&
          ardi &&
          !kaydi &&
          (!z ? g < (gkVar(o, 'y') ? 2 : 1) * GK_UZAK : oturdu && g <= (son === z.o ? GK_UZAK : r && r[0] === z.o ? z.g : GK_YAKIN))
        ) {
          const p = Math.max(0, g - GK_YAKIN); // kendi aralığının payı: yavaşça açılan aralık değil, üç dakika süren
          b.z = { m: yer, g, p: !z || an - b.qa[0] > 180000 ? p : Math.min(z.p, p), o: son, y: Object.fromEntries(yerli) };
        }
        A[ad] = m < 0 ? -f : Math.max(f, Math.min(m, gkDurali(o, m)));
        if (!(f <= (gkVar(o, 'g') ? GK_GELDI : GK_UZAK))) {
          if (gider && m > 0) {
            acilan.push([ad, u, u - b.q < GK_UZAK]);
            b.ac = true;
          }
          return;
        }
        k = u;
        if (!gider) return;
        onde.push([ad, u]);
        if (!kaydi) yerli.push([ad, yer]);
        for (const [x, v, az] of m > 0 ? acilan : []) if (az) A[x] = Math.min(A[x], u - v);
        acilan = acilan.filter(x => u - x[1] > GK_UZAK);
      });
  }
  return A;
}
// Ana araç ne zamandır duruyor (ms); gidiyorsa ya da yeri bir dakikadır bilinmiyorsa 0
function gkAnaDurus() {
  const I = GK.ana,
    s = I[I.length - 1];
  if (!s || s[2] > 1.5 || Date.now() - s[0] > 60000) return 0;
  let i = I.length - 1;
  while (i > 0 && I[i - 1][2] <= 1.5 && Math.abs(s[1] - I[i - 1][1]) < 50) i--;
  return s[0] - I[i][0];
}
/* Ana araç konvoyun kaç metre gerisinde: birlikte çıktığı araçların çoğu 1 km'den çok önündeyse en yakınlarının uzaklığı, değilse 0; yeri
   bilinen araç yoksa null. bt verilirse yalnız o andan sonra ana aracın yanından ayrılanlar sayılır: öncü giden araçlar konvoyun başı
   değildir */
function gkAnaGeri(L_, bt) {
  const M = L_.filter(([o, m]) => m != null && gkVar(o, 'y')),
    on = M.filter(([o, m]) => m < -GK_YAKIN && (!bt || (GK.b[gkKim(o)] || {}).bt > bt)).map(x => -x[1]);
  return !M.length ? null : on.length * 2 > M.length ? Math.min(...on) : 0;
}
// Yolda kalan ana aracın konvoyla arası (metre); geride kaldığı söylenmemişse 0
const gkAnaAra = () => (gkVar(GK_ANA, 'g') && gkAnaGeri(gkAraclar())) || 0;
// Konvoy yolda (kuyruğu varana dek) ve yeri biliniyor mu
const gkBakilir = () =>
  gkSurer() &&
  !gzGecmis() &&
  R.length > 0 &&
  !!hareketK() &&
  !konakUykusu() &&
  (watchId != null || varisVar() || (!!CS.izle && !yayinKesik()));
/* Araçlara bakar: konvoyla birlikteyken arası 2 km açılan ve bu ara kapanmayan araç bir kez haber verilir (giden, arka arkaya iki okumada
   uzaksa; duran, 75 saniye dolunca), yaklaşınca "yetişti" denir. Birlikte: arası 1 km'nin altına inmiş, iki dakikadır 1,7 km'yi
   geçmemiş ya da konvoy kalkarken çıkışta olan.
   Geride kaldığı söylenen araç sonradan yolda üç dakika durursa (arıza) bir kez daha söylenir. Konvoyun başı varınca kuyruk daha yoldadır:
   duran araç yine haber verilir. Baştan ayrı giden araç geride sayılmaz; susan araç 630'un işidir. Yürüten sesle ve şeritte, izleyen
   komutan şeritte, uygulaması kapalı olan bildirimde görür; konvoya katılan telefon yalnız kendi geride kalışını duyar */
function gkBak() {
  const bak = gkBakilir();
  if (bak) gkAyir();
  const L_ = bak ? gkAraclar() : [],
    A = gkAralar(L_),
    arac = watchId == null && AR.w != null;
  for (const o of AR.L) o._a = A[gkKim(o)];
  if (!bak || (arac && gkVaris())) return;
  const an = Date.now(),
    kalkis = an - hareketK().ts < 10 * 60000,
    [kayitT, , hiz] = GK.ana[GK.ana.length - 1] || [0, 0, 0], // ana aracın son kaydı ve hızı
    gelen = [];
  let yaz_ = 0;
  if (kalkis && !gkVar(GK_ILK, 'y')) yaz_ = KD.uy[gkAnah(GK_ILK, 'y')] = an;
  for (const [o, m] of L_) {
    const b = gkB(o),
      a = A[gkKim(o)];
    if (m == null || gkSon(o) === b.t) continue;
    // hiçbir aracın gidemeyeceği kadar yer değiştirdi (aynı hesap iki telefonda katılmış): arasına yeni yerinden bakılır
    const ya = gkAn(o),
      sicradi = b.ya && Math.abs(gkAra(b.d, o._d)) > 1000 + 0.07 * Math.abs(ya - b.ya);
    b.ya = ya;
    if (sicradi) {
      Object.assign(b, { t: gkSon(o), an, m, a, d: o._d, yk: 0, n: 0, z: null, q: 0, qa: null });
      continue;
    }
    const kapaniyor = (b.a != null && a < b.a - 50) || o.sp > hiz + 2,
      gider = o.sp > 1.5 || Math.abs(gkAra(b.d, o._d)) > 100; // konumu seyrek gelen aracın hızı 0 yazılır (480)
    Object.assign(b, { t: gkSon(o), an, m, a, d: o._d, yk: Math.abs(a) < GK_DONER ? b.yk || an : 0 });
    if (o._uy || gkAn(o) <= kayitT) b.ms = m;
    if (Math.abs(m) < GK_UZAK) b.bt = an;
    // haberi verildiğinden beri yerinde duran araç yetişmiş değildir: ana araç onun yanına dönmüştür; birlikte kalkınca söylenir
    const kaldi = gkVar(o, 'g') && gkDur0(o) > 0 && gkDur0(o) < KD.uy[gkAnah(o, 'g')];
    if (gkVar(o, 'g') && !kaldi && !gkYavas(o) && (a < GK_GELDI || (b.yk && an - b.yk > 3 * 60000))) {
      gkSil(o);
      b.yt = an;
      // aynı yoldan dönen güzergahta ileride görünen araç yetişmiş değildir; katılan telefona yalnız kendisi söylenir
      if (a > -GK_UZAK && (!arac || o.c === 'ben')) gelen.push(o);
    }
    const yanda = Math.abs(a) < GK_YAKIN || (b.yk && an - b.yk > 2 * 60000) || (kalkis && o._d < GK_YAKIN);
    if (yanda && !(gkVar(o, 'a') && o._d < GK_YAKIN) && !(gkVar(o, 'y') && an - KD.uy[gkAnah(o, 'y')] < 6 * 3600e3))
      yaz_ = KD.uy[gkAnah(o, 'y')] = an;
    if (gider && Math.abs(gkAra(b.dd, o._d)) > 5000) delete KD.uy[gkAnah(o, 'd')]; // yoluna devam etti: yeniden durursa yine söylenir
    const soylendi = gkVar(o, 'g'),
      ariza = !gkVar(o, 'd') && gkDur0(o) > KD.uy[gkAnah(o, 'g')] && gkDurdu(o, 3 * 60000) && gkNeden(o) === 'durdu';
    if (!(a > GK_UZAK) || kapaniyor || !gkVar(o, 'y') || (soylendi && (arac || !ariza))) b.n = 0;
    else if (gkDurdu(o)) b.n = 2;
    // daha kısa duran sayılmaz (kırmızı ışık, tünelde kesilen konum); yeni yetişen, yokuşta yine biraz geride kalınca söylenmez
    else if (gider && (a > 1.5 * GK_UZAK || !(an - b.yt < 20 * 60000))) b.n++;
  }
  for (const o of gkTek(AR.L)) {
    if (!o._var) continue;
    if (gkVar(o, 'g')) {
      gkSil(o);
      if (!arac) gelen.push(o);
    }
    if (gkVaris() && !gkVar(o, 'v')) yaz_ = KD.uy[gkAnah(o, 'v')] = an; // vardıktan sonra gittiği yer konvoyun gerisi değildir
  }
  if (yaz_) store.set('it_kdUy', KD.uy);
  /* satırları ayrı okumalarda yenilenen araçlar tek haberde: biri söylenecekse bir kez uzakta görülen ve duranın yanında duran da katılır
     (çıkışta kalan üç araç iki haber oluyordu) */
  const hep = L_.filter(([o]) => !arac || o.c === 'ben').map(([o]) => ({ o, ...GK.b[gkKim(o)] })),
    geri = hep.filter(x => x.n),
    duran = geri.filter(x => gkDurdu(x.o)),
    yani = x => !x.n && gkDurdu(x.o) && gkVar(x.o, 'y') && !gkVar(x.o, 'g') && duran.some(y => Math.abs(y.m - x.m) < 500);
  /* Takip yeni el değiştirdiyse iki dakika beklenir: eski yürüten daha araç olarak katılmamıştır (480 aracDevir), zincirde onun yeri
     boştur; tıkanan yolda arkasında duran araca "4 km geride" deniyordu */
  if (geri.some(x => x.n > 1) && !(an - GK.dev < 2 * 60000)) gkSoyle(geri.concat(hep.filter(yani)), arac);
  if (gelen.length) gkYetisti(gelen, arac);
  gkAnaBak(L_, arac);
}
/* İntikali yürüten araç da yolda kalabilir: molada değilken duruyor, yanındaki araçların çoğu 2 km'den çok ilerlemiş. Kendi telefonunda
   sesle, izleyende şeritte söylenir; konvoydaki araçların kartında ve listesinde yazar */
function gkAnaBak(L_, arac) {
  const s = gkAnaDurus(),
    an = Date.now(),
    // _gk: plakası, yanındaki ikinci telefonun kaydıyla karışmasın
    o = { ...GK_ANA, plaka: gkAnaAd(), t: an, sp: 0, dur0: an - s, _d: gkYerim(), ll: lastFix };
  if (gkVar(o, 'g')) {
    // yanına yardıma dönen araç onu konvoya katmaz: yetişen ana aracın yeri bilinir ve gidiyordur
    const [t, , hiz] = GK.ana[GK.ana.length - 1] || [0, 0, 0];
    if (!gkVaris() && (an - t > 60000 || hiz <= 1.5 || gkAnaGeri(L_) !== 0)) return;
    gkSil(o);
    if (!arac) gkYetisti([o], watchId != null);
  } else if (s >= 75000 && !gkVaris() && !gkAnaSustu()) {
    const u = gkAnaGeri(L_, an - s - 60000);
    // birlikte duruldu ve ana aracın telefonu uyuyor: konvoyla kalkmış olsa da birkaç kilometre sonra bilinir (gkAnaSustu)
    if (GK.uy && L_.some(([o]) => (GK.b[gkKim(o)] || {}).bd > an - s)) {
      const K = IA.K[CS.uzakIa];
      if (K) K.bir = K.t; // takip el değiştirince de orada durduğu varsayılmaz (gkUykuda)
      if (u > 3 * GK_UZAK && GK.sus !== GK.uy[0]) Object.assign(GK, { sus: GK.uy[0], susT: an });
      return;
    }
    if (yolMola() || !(u > GK_UZAK)) return;
    if (!arac) return gkSoyle([{ o, m: u, a: u }], watchId != null);
    KD.uy[gkAnah(o, 'g')] = an;
    store.set('it_kdUy', KD.uy);
  }
}
/* Bir araç yirmi dakikada en çok üç kez haber olur: bilinmeyen bir titreme herkesin telefonuna yarım dakikada bir bildirim göndermesin.
   Söylenmeyen de sayılır, titreme sürdükçe susulur; kaydı ve listedeki yazısı doğru kalır */
function gkCok(o) {
  const an = Date.now(),
    H = (GK.hb[gkKim(o)] || []).filter(t => an - t < 20 * 60000);
  GK.hb[gkKim(o)] = H.concat(an);
  return H.length > 2;
}
/* Geride kalanı haber verir; birden çoksa sayısını ve en gerideki aracın uzaklığını (listedeki gibi ana araçtan). kendi: geride kalan bu
   telefonun aracı (konvoyla arası söylenir) */
function gkSoyle(L_, kendi) {
  const en = [...L_].sort((a, b) => b.m - a.m)[0],
    uz = kendi ? en.a : gkDuruyor(en.o) && en.o.c !== GK_ANA.c ? -gkYeri(en.o, en.o._d, gkAnaMetre()) : en.m,
    N_ = [...new Set(L_.map(x => gkNeden(x.o)))],
    kim =
      (L_.length > 1 ? L_.length + ' araç' : en.o.plaka || en.o.ad || 'Bir araç') +
      ' ' +
      (N_.length > 1 ? 'geride kaldı' : N_[0]) +
      (L_.length > 1 ? ', en gerideki' : ','),
    uzak = u => kim + ' konvoyun ' + u + ' gerisinde',
    donmedi = kendi && watchId == null && gkDonmedi(),
    soz = u =>
      donmedi
        ? 'Konvoy geri döndü, ' + u + ' arkanızda'
        : kendi
          ? 'Konvoydan ' + u + ' geride kaldınız'
          : watchId != null
            ? kim + ' ' + u + ' arkanızda'
            : uzak(u),
    anah = gkAnah(en.o, gkVar(en.o, 'g') ? 'd' : 'g');
  for (const { o } of L_) {
    KD.uy[gkAnah(o, 'g')] = Date.now();
    if (gkNeden(o) === 'durdu') KD.uy[gkAnah(o, 'd')] = Date.now();
    if (GK.b[gkKim(o)]) Object.assign(GK.b[gkKim(o)], { n: 0, dd: o._d });
  }
  if (L_.filter(x => gkCok(x.o)).length === L_.length) return store.set('it_kdUy', KD.uy);
  delete KD.uy[anah]; // şeridi açan yazar
  kdUyar(anah, '🚛', soz(kmYaz(uz)) + '.');
  if (kendi || watchId != null) soyle(soz(asKm(uz < 9750 ? Math.round(uz / 500) * 500 : uz)), 'gk' + en.o.c, 1);
  bildirimGonder(uzak(kmYaz(uz)) + '.'); // yürüten gönderir (080): uygulaması kapalı olan komutan da duyar
}
// Geride kalışın kaydı ve şeritteki haberi kalkar
function gkSil(o) {
  for (const ne of ['g', 'd']) {
    delete KD.uy[gkAnah(o, ne)];
    kdUySil(gkAnah(o, ne));
  }
  store.set('it_kdUy', KD.uy);
}
// Yetişeni haber verir (geride kaldığı söylenmişse)
function gkYetisti(L_, kendi) {
  L_ = L_.filter(o => (GK.hb[gkKim(o)] || []).length < 4);
  if (!L_.length) return;
  const ad = (L_.length > 1 ? L_.length + ' araç' : L_[0].plaka || L_[0].ad || 'Araç') + (L_.every(o => o._var) ? ' vardı' : ' yetişti'),
    t = kendi ? 'Konvoya yetiştiniz' : ad;
  toast(t);
  if (kendi || watchId != null) soyle(t, 'gkY' + L_[0].c, 1);
  bildirimGonder(ad + '.');
}
