// ---- Bilgi notu ----
const ONLAR = ['', 'da', 'de', 'da', 'ta', 'de'],
  BIRLER = ['', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'],
  SAATEK = [
    'da',
    'de',
    'de',
    'te',
    'te',
    'te',
    'da',
    'de',
    'de',
    'da',
    'da',
    'de',
    'de',
    'te',
    'te',
    'te',
    'da',
    'de',
    'de',
    'da',
    'de',
    'de',
    'de',
    'te'
  ];
function saatEk(ts) {
  const d = new Date(ts),
    h = d.getHours(),
    m = d.getMinutes();
  let e;
  if (m === 0) e = SAATEK[h];
  else if (m % 10) e = BIRLER[m % 10];
  else e = ONLAR[m / 10];
  return hm(ts) + '’' + e;
}
function nm2(k) {
  return kod(k) + ' (' + ad(k) + ')';
}
/* Olayın adı (izleyen telefon "bu olay yeni mi" diye bakar). Geçiş ve varış noktasıyla bellidir; aynı noktadan önce birkaç mola olabilir:
   mola başlangıcıyla ayırt edilir, bitişi ve konaklamaya dönmesi ayrı olaydır */
function olayAdi(e) {
  return e.k + e.t + (e.t === 'mx' ? ':' + e.ts + (e.bit ? 'b' : '') + (e.kon ? 'k' : '') : '');
}
function evCumle(e) {
  if (e.t === 'mx') return e.bit ? molaBitCumle(e) : molaBasCumle(e); // 380
  const z = 'saat ' + saatEk(e.ts);
  if (e.t === 'var') {
    if (e.k === last()) return nm2(e.k) + ' ' + z + ' giriş yapılmış olup intikal tamamlanmıştır.';
    const c = EV.find(x => x.k === e.k && x.t === 'gec');
    const on = mola(e.k) ? ' mola ve ikmal maksadıyla ' : ' ';
    return c ? nm2(e.k) + on + z + ' giriş, saat ' + saatEk(c.ts) + ' çıkış yapılmıştır.' : nm2(e.k) + on + z + ' giriş yapılmıştır.';
  }
  if (e.k === 0) return nm2(0) + ' ' + z + ' hareket edilmiştir.';
  return nm2(e.k) + ' ' + z + ' geçilmiştir.';
}
function itEkle(e) {
  const key = e.k + e.t;
  if (e.t === 'mb' || e.t === 'mx') return false;
  if (e.k === 0 && e.t === 'gec') return false;
  if (e.t === 'var' && e.k !== last()) return false;
  if (SIL.includes(key) || IT.some(i => i.key === key)) return false;
  IT.push({ id: 'a' + key + e.ts, ts: e.ts, txt: evCumle(e), key });
  return true;
}
function logEv(k, t, ts, yk) {
  if (EV.some(e => e.k === k && e.t === t)) return;
  const e = { k, t, ts: ts || Date.now() };
  if (yk) e.yk = 1;
  EV.push(e);
  const yeni = itEkle(e);
  if (k === 0) maddeTazele(); // hareketten önceki molanın maddeleri kalkar (molaSahte)
  saveProg();
  setTimeout(() => yayinla(true), 300);
  const z = saatEk(e.ts);
  if (k === 0 && t === 'gec') {
    CS.kalkHaber = 1;
    bildir(kod(0) + ' ' + ad(0) + ' – intikal başladı.');
    bildirimGonder('İntikal başladı. ' + kod(0) + ' saat ' + z + ' hareket edildi.');
    return;
  }
  if (yeni) bildir(evCumle(e));
  if (t === 'gec' && k > 0 && watchId != null && Date.now() - e.ts < 120000) gecisEfekt(k);
  if ((t === 'gec' || t === 'var') && k > 0) {
    try {
      etlGecis(k, e.ts);
    } catch (_) {}
    if (watchId != null && Date.now() - e.ts < 120000)
      setTimeout(() => {
        try {
          notHazirGoster(kod(k) + ' ' + ad(k) + (t === 'var' ? ' · varıldı' : ' geçildi'));
        } catch (_) {}
      }, 1800);
  }
  if (t === 'var' && k !== last()) return;
  if (t === 'var') {
    gecPushGonder(); // bekleyen geçişler varıştan önce gider (v260: telefon açılınca hepsi birden yazılıyor, önce "tamamlandı" geliyordu)
    bildirimGonder(kod(k) + ' (' + ad(k) + ') saat ' + z + ' giriş yapıldı. İntikal tamamlandı.', 5);
    return;
  }
  gecPushKuyruk(k, z);
}
// aynı anda geçilen birden çok nokta için tek bildirim gönder (tekrarlı bildirim olmasın)
const GPK = { l: [], t: 0 };
function gecPushKuyruk(k, z) {
  GPK.l.push({ k, z });
  clearTimeout(GPK.t);
  GPK.t = setTimeout(gecPushGonder, 1500);
}
function gecPushGonder() {
  clearTimeout(GPK.t);
  const l = GPK.l.splice(0);
  if (!l.length) return;
  const s = l[l.length - 1];
  bildirimGonder(
    l.length === 1
      ? kod(s.k) + ' (' + ad(s.k) + ') saat ' + s.z + ' geçildi.'
      : l.map(x => kod(x.k)).join(', ') + ' geçildi. Son nokta ' + ad(s.k) + ', saat ' + s.z + '.',
    4
  );
}
function N() {
  const n = (CFG && CFG.n) || {};
  return n;
}
/* ===== Bilgi notu: her intikalde aynı şablon. Rotadan bilinenler kendiliğinden yazılır; bilinmeyenler (personel sayısı, komutan adı, telefonu, araç plakası) boşluk olarak çıkar ve notun üstündeki "Doldur" bölümünden yazılır. Önceki intikalin bilgileri yeni nota taşınmaz. ===== */
const NB_AD = '....................',
  NB_BOS = '............',
  NB_KISA = '......',
  NB_STD = ['olay', 'ozet', 'by', 'kk', 'ak'];
function sirali(n) {
  const s = n % 10,
    o = n % 100;
  return (
    n +
    (s === 1
      ? "'inci"
      : s === 2
        ? "'nci"
        : s === 3 || s === 4
          ? "'üncü"
          : s === 5
            ? "'inci"
            : s === 6
              ? "'ncı"
              : s === 7
                ? "'nci"
                : s === 8
                  ? "'inci"
                  : s === 9
                    ? "'uncu"
                    : o === 10 || o === 30
                      ? "'uncu"
                      : o === 20 || o === 50
                        ? "'nci"
                        : o === 40 || o === 60 || o === 90
                          ? "'ıncı"
                          : o === 70 || o === 80
                            ? "'inci"
                            : "'üncü")
  );
}
/* yalnız yazılmış bilgiler (boşluksuz): araç seçimi, kendi plakam gibi yerler bunu okur */
function komBlok(a) {
  return [a.kom, a.tel ? 'Telefon: ' + a.tel : '', a.plaka ? 'Araç Plakası: ' + a.plaka : ''].filter(Boolean).join('\n');
}
const nbS = x => String(x == null ? '' : x).trim(),
  nbPk = x =>
    String(x || '')
      .replace(/\s+/g, '')
      .toLocaleUpperCase('tr');
const nbBosMu = a => !a || !(nbS(a.kom) || nbS(a.tel) || nbS(a.plaka));
const nbBosArac = () => ({ plaka: '', tip: '', kom: '', tel: '' });
function nbBosVeri() {
  return { konu: '', per: { sb: '', asb: '', uzm: '', er: '', top: '' }, arac: [nbBosArac(), nbBosArac()] };
}
function nbBitti() {
  try {
    if (last() < 1) return false;
    const tot = CUM[CUM.length - 1];
    return (
      gecilen.has(last()) ||
      EV.some(e => e.t === 'var' && e.k === last()) ||
      !!gorVaris() ||
      // varışı yazılmadan durdurulan; takip ya da canlı yayın sürüyorsa varış beklenir (son 1,5 km'de "tamamlandı" yazıyordu, v259)
      (watchId == null && !konvoyCanli() && prog > 0 && tot - prog < yakinM()) ||
      (typeof arsivMi === 'function' && arsivMi())
    );
  } catch (_) {
    return false;
  }
}
const nbSonOlay = E => (Array.isArray(E) ? E : []).reduce((m, e) => Math.max(m, +e.ts || 0, +e.bit || 0), 0);
/* notun okunacağı veri: bu yönde biten intikalin saklı kaydı varsa o (eski intikalin son hâli bozulmasın), yoksa güncel bilgiler */
function nbV() {
  const n = N(),
    k = n.kay;
  return k && k.kayit && k.yon === yon && nbBitti() && nbSonOlay(EV) <= (+k.son || 0) + 1000 ? k : n;
}
const nbOto = V => !!V && V.oto === 2;
function nbPer(V) {
  const p = (V && V.per) || {},
    o = {};
  ['sb', 'asb', 'uzm', 'er', 'top'].forEach(k => {
    o[k] = nbS(p[k]).replace(/\D/g, '').slice(0, 5);
  });
  o.kat = !!(o.sb || o.asb || o.uzm || o.er);
  o.toplam = o.kat ? (+o.sb || 0) + (+o.asb || 0) + (+o.uzm || 0) + (+o.er || 0) : o.top ? +o.top : null;
  return o;
}
function nbBeyan(V) {
  const p = nbPer(V);
  if (p.kat)
    return (
      'Sb. ' +
      (+p.sb || 0) +
      '\nAsb. ' +
      (+p.asb || 0) +
      '\nUzm. Çvş. ' +
      (+p.uzm || 0) +
      '\nSöz. Er ' +
      (+p.er || 0) +
      '\nToplam: ' +
      p.toplam
    );
  if (p.toplam != null) return 'Toplam: ' + p.toplam + ' personel';
  return 'Sb. ' + NB_KISA + '\nAsb. ' + NB_KISA + '\nUzm. Çvş. ' + NB_KISA + '\nSöz. Er ' + NB_KISA + '\nToplam: ' + NB_KISA;
}
/* Konvoya katılan araçlar: {plaka, tip, kom, tel, c: hesap, t0: ilk görüldüğü an}; canlı konumunu paylaşan kişi ve bağımsız görevdeki araç
   girmez. Hareketten sonra intikalle birlikte saklanır (it_kat_<yön>): telefonu 6 saattir susan ya da varınca "Ayrıl" diyen araç nottan,
   görselden ve karttan düşmesin (v259). Yeni intikalde silinir (050 intikalSifirla; izleyen telefon hareket saatinden anlar); yanlış plakayla
   katılıp 15 dakika içinde düzeltenin ilk satırı kalmaz */
function nbKatilan() {
  if (ORNEK) return []; // örnek araçlar (399) nota ve rapora yazılmaz
  const pv = (CFG && CFG.pv) || 0,
    an = 'it_kat_' + yon,
    s = store.get(an),
    yolda = gecilen.has(0),
    t0 = (hareketK() || {}).ts || 0,
    bu = s && s.i === gzIid() && Math.abs((s.t || 0) - t0) < 2 * 3600e3,
    L_ = yolda && bu && Array.isArray(s.l) ? s.l : [],
    eski = nbJ(L_);
  if (arsivMi() && L_.length) return L_;
  // bu telefon da araç olarak katıldıysa kendi aracı (480 kendi satırını listeye almaz); sıra bütün telefonlarda aynıdır
  const ben = AR.w != null && store.get('it_arac'),
    A = AR.L || [];
  (ben ? [...A, { ...ben, c: kimBilgi().c, t: Date.now() }].sort(aracSira) : A).forEach(o => {
    if (!o || o.tur === 'kisi' || o.tur === 'bagimsiz' || o.ayril || (!yolda && pv && o.t && o.t < pv - 60000)) return;
    const a = { plaka: nbS(o.plaka), tip: nbS(o.tip), kom: nbS(o.kom), tel: nbS(o.tel), c: o.c, t0: Date.now() },
      ayni = x => (a.plaka ? nbPk(x.plaka) === nbPk(a.plaka) : !x.plaka && x.kom === a.kom),
      duzelten = x => a.plaka && x.c && x.c === a.c && a.t0 - x.t0 < 15 * 60000;
    if (!a.plaka && !a.kom) return;
    let i = L_.findIndex(ayni);
    if (i < 0) i = L_.findIndex(duzelten);
    if (i < 0) L_.push(a);
    else L_[i] = Object.assign(a, { t0: L_[i].t0 });
  });
  if (yolda && nbJ(L_) !== eski) store.set(an, { i: gzIid(), t: t0, l: L_ });
  return L_;
}
/* komutan listesi: [0] Konvoy Komutanı, [1…] Araç Komutanları (en az bir tane). Yazılanlar + konvoya katılan araçlar; yazılmayan yer boş kalır */
function nbKomutanlar(V) {
  const A = Array.isArray(V && V.arac) ? V.arac : [],
    al = a => ({ plaka: nbS(a && a.plaka), tip: nbS(a && a.tip), kom: nbS(a && a.kom), tel: nbS(a && a.tel) });
  const L_ = [al(A[0])].concat(
    A.slice(1)
      .filter(a => !nbBosMu(a))
      .map(al)
  );
  if (V && !V.kayit)
    try {
      nbKatilan().forEach(o => {
        const p_ = nbPk(o.plaka),
          kom = nbS(o.kom);
        if (!p_ && !kom) return;
        if (p_ && nbPk(L_[0].plaka) === p_) return;
        const v = L_.find((a, i) => i > 0 && ((p_ && nbPk(a.plaka) === p_) || (!p_ && a.kom && a.kom === kom)));
        if (v) {
          if (!v.kom) v.kom = kom;
          if (!v.tel) v.tel = nbS(o.tel);
          if (!v.tip) v.tip = nbS(o.tip);
        } else L_.push({ plaka: nbS(o.plaka), tip: nbS(o.tip), kom, tel: nbS(o.tel), katilan: 1 });
      });
    } catch (_) {}
  if (L_.length < 2) L_.push(nbBosArac());
  return L_;
}
function nbKomYaz(a) {
  return (a.kom || NB_AD) + '\nTelefon: ' + (a.tel || NB_BOS) + '\nAraç Plakası: ' + (a.plaka || NB_BOS);
}
/* [[başlık, içerik], …]: ilki Konvoy Komutanı, sonrakiler araç sayısı kadar Araç Komutanı; eski (yazıyla tutulan) notta null döner */
function komutanBolumleri(kkBas, akBas, V) {
  V = V || nbV();
  if (!nbOto(V)) return null;
  const L_ = nbKomutanlar(V),
    o = [[nbS(kkBas) || 'Konvoy Komutanı', nbKomYaz(L_[0])]];
  const A = L_.slice(1);
  A.forEach((a, i) => o.push([(A.length > 1 ? sirali(i + 1) + ' ' : '') + (nbS(akBas) || 'Araç Komutanı'), nbKomYaz(a)]));
  return o;
}
function nbAracYazi(V, bos) {
  const gor = new Set(),
    P = [];
  nbKomutanlar(V).forEach(a => {
    const p_ = nbPk(a.plaka);
    if (!p_ || gor.has(p_)) return;
    gor.add(p_);
    P.push(a.plaka + ' plakalı ' + (a.tip || 'araç'));
  });
  return P.length ? P.join(', ') : bos ? NB_BOS + ' plakalı araç' : '';
}
function nbMadde1(V, st0) {
  const p = nbPer(V);
  let yc = 'YÇN';
  try {
    yc = nm2(0);
  } catch (_) {}
  return (
    (p.toplam != null ? p.toplam : NB_KISA) +
    ' personel olarak, ' +
    nbAracYazi(V, 1) +
    ' ile ' +
    yc +
    ' saat ' +
    (st0 ? saatEk(st0.ts) : '....’de') +
    ' intikale başlanmıştır.'
  );
}
/* Güzergahın uçları, yürüyüş sırasıyla (P: noktalar): [çıkış, varış]; başladığı yere dönen güzergahta araya en uzak durak girer. Adlar
   noktaAdi'ndan (050): başlıkta ve ana ekranda koordinat ya da "Seçilen nokta" çıkmaz. */
function intikalUclar(P) {
  const ayni = (x, y) => x.toLocaleLowerCase('tr') === y.toLocaleLowerCase('tr');
  P = (P || []).filter(Boolean);
  const a = P.length ? noktaAdi(P[0]) : '',
    b = P.length > 1 ? noktaAdi(P[P.length - 1]) : '';
  if (a && b && ayni(a, b)) {
    let en = null;
    P.slice(1, -1).forEach(p => {
      const n = noktaAdi(p),
        d = hav([+P[0][4], +P[0][5]], [+p[4], +p[5]]);
      if (n && !ayni(n, a) && (!en || d > en.d)) en = { d, n };
    });
    return en ? [a, en.n, b] : [a];
  }
  return [a, b].filter(Boolean);
}
// Bilgi notunun başlığı (OLAY): nereden nereye. "Çıkış – Varış İntikali", aynı yere dönen güzergahta "A – C – A İntikali"
function intikalAdi(P) {
  const U = intikalUclar(P);
  return (U.length ? U.join(' – ') + ' ' : '') + 'İntikali';
}
// Açık güzergahın adı, o anki yöne göre
function rotaAdi() {
  try {
    return intikalAdi(ORD.map(i => PTS[i]));
  } catch (_) {
    return '';
  }
}
// Notta ya da planda elle yazılan başlık. v245'e kadar hızlı konvoyun "Konvoy adı" da buraya yazılıyordu: o ad başlığın yerine geçmez
function nbKonu(V) {
  const k = nbS(V && V.konu),
    h = k && store.get('it_hizli');
  return h && nbS(h.ad) === k ? '' : k;
}
function nbOlay(V) {
  const k = nbKonu(V);
  if (k) return yon === 'G' ? k : k + ' (Dönüş)';
  return rotaAdi();
}
function nbOlayHer() {
  const V = nbV();
  return nbOto(V) ? nbOlay(V) : nbS(yon === 'G' ? V.oG : V.oD);
}
function nbBeyanHer() {
  const V = nbV();
  return nbOto(V) ? nbBeyan(V) : nbS(V.by);
}
/* yazıyla tutulan eski beyanı sayılara çevir */
function nbPerCoz(by) {
  by = String(by || '');
  const sy = r => {
      const m = r.exec(by);
      return m ? m[1] : '';
    },
    p = { sb: sy(/Sb\.\s*(\d+)/), asb: sy(/Asb\.\s*(\d+)/), uzm: sy(/Uzm\.\s*Çvş\.\s*(\d+)/), er: sy(/Er\s*(\d+)/), top: '' };
  if (!(p.sb || p.asb || p.uzm || p.er)) p.top = sy(/Toplam:\s*(\d+)/);
  return p;
}
/* yazıyla tutulan alanları veriden üret (boşluksuz): eski sürümdeki telefonlar ve araç seçimi bunları okur */
function nbTuret(n, P) {
  try {
    if (!n || n.oto !== 2) return;
    P = P && P.length > 1 ? P : PTS.length > 1 ? PTS : (CFG && CFG.p) || [];
    const a = noktaAdi(P[0]),
      b = noktaAdi(P[P.length - 1]);
    const A = Array.isArray(n.arac) ? n.arac : [],
      p = nbPer(n),
      k = nbKonu(n),
      gor = new Set(),
      pl = [];
    A.forEach(x => {
      const p_ = nbPk(x && x.plaka);
      if (!p_ || gor.has(p_)) return;
      gor.add(p_);
      pl.push(nbS(x.plaka) + ' plakalı ' + (nbS(x.tip) || 'araç'));
    });
    n.kk = A[0] ? komBlok({ kom: nbS(A[0].kom), tel: nbS(A[0].tel), plaka: nbS(A[0].plaka) }) : '';
    n.ak = A.slice(1)
      .filter(x => !nbBosMu(x))
      .map(x => komBlok({ kom: nbS(x.kom), tel: nbS(x.tel), plaka: nbS(x.plaka) }))
      .join('\n\n');
    n.k = '';
    n.tel = '';
    n.by = p.kat
      ? 'Sb. ' +
        (+p.sb || 0) +
        '\nAsb. ' +
        (+p.asb || 0) +
        '\nUzm. Çvş. ' +
        (+p.uzm || 0) +
        '\nSöz. Er ' +
        (+p.er || 0) +
        '\nToplam: ' +
        p.toplam
      : p.toplam != null
        ? 'Toplam: ' + p.toplam + ' personel'
        : '';
    n.oG = k || intikalAdi(P);
    n.oD = k ? k + ' (Dönüş)' : intikalAdi(P.slice().reverse());
    const bas =
      (p.toplam != null ? p.toplam + ' personel olarak' : '') + (pl.length ? (p.toplam != null ? ', ' : '') + pl.join(', ') + ' ile' : '');
    n.m1G = (bas ? bas + ' ' : '') + 'YÇN (' + a + ') saat {saat} intikale başlanmıştır.';
    n.m1D = (bas ? bas + ' ' : '') + 'YÇN (' + b + ') saat {saat} intikale başlanmıştır.';
  } catch (_) {}
}
/* yeni intikal: biçim ayarında önceki intikal için elle yazılmış bölüm içerikleri de kalmaz (başlıklar ve sıra korunur) */
function nbSbTemizle() {
  const sb = CFG && CFG.sb;
  if (!sb || !Array.isArray(sb.bl)) return;
  sb.tG = '';
  sb.tD = '';
  sb.bl.forEach(x => {
    if (NB_STD.includes(x.id) || x.tip === 'ozet' || x.tip === 'olay') {
      x.g = '';
      x.d = '';
      x.ayri = false;
      delete x.elle;
    }
  });
}
/* notun bilgilerini yeni düzende baştan yaz (n yerinde değişir): v = {konu, per, arac}; kay = biten yönün saklanan kaydı */
function nbYeniYaz(n, v, kay, P) {
  ['oG', 'oD', 'm1G', 'm1D', 'by', 'kk', 'ak', 'k', 'tel', 'tG', 'tD', 'konu', 'per', 'arac', 'kay', 'gy'].forEach(k => {
    delete n[k];
  });
  n.oto = 2;
  n.konu = nbS(v.konu);
  n.per = v.per || nbBosVeri().per;
  n.arac = Array.isArray(v.arac) ? v.arac : [];
  n.nv = Date.now();
  if (kay) n.kay = kay;
  nbTuret(n, P);
  try {
    nbSbTemizle();
  } catch (_) {}
  return n;
}
/* önceki sürümlerde kurulmuş notları yeni düzene çevir */
function nbGoc() {
  try {
    if (!CFG || PTS.length < 2) return;
    const n = (CFG.n = CFG.n || {});
    if (n.oto === 2) return;
    const a = nbS(PTS[0][2]),
      b = nbS(PTS[PTS.length - 1][2]);
    if (n.oto) {
      /* v214–215: araç listesi vardı, sayılar yazıyla tutuluyordu */
      n.per = nbPerCoz(n.by);
      n.konu = nbS(n.oG) === a + ' – ' + b + ' İntikali' ? '' : nbS(n.oG);
      n.arac = (Array.isArray(n.arac) ? n.arac : []).map(x => ({
        plaka: nbS(x && x.plaka),
        tip: nbS(x && x.tip),
        kom: nbS(x && x.kom),
        tel: nbS(x && x.tel)
      }));
      n.oto = 2;
      if (!n.nv) n.nv = CFG.pv || 1;
      delete n.tG;
      delete n.tD;
      nbTuret(n);
      try {
        sbNdenAl();
      } catch (_) {}
      store.set('it_cfg', CFG);
      return;
    }
    /* v214 öncesi hızlı konvoy: notta kurulumdaki eski sabit isimler kalmıştı → boş şablon */
    const hz = store.get('it_hizli');
    if (hz && hz.var && a === nbS(hz.cikis) && b === nbS(hz.var)) {
      const v = nbBosVeri();
      v.arac[0].plaka = nbS(hz.pl);
      v.per = nbPerCoz(/^Toplam:/.test(nbS(n.by)) ? n.by : '');
      nbYeniYaz(n, v);
      n.nv = CFG.pv || 1;
      store.set('it_cfg', CFG);
      return;
    }
    /* hiç yazılmamış not: baştan boş şablon */
    if (!['oG', 'oD', 'm1G', 'm1D', 'by', 'kk', 'ak', 'k'].some(k => nbS(n[k]))) {
      nbYeniYaz(n, nbBosVeri());
      n.nv = CFG.pv || 1;
      store.set('it_cfg', CFG);
    }
  } catch (_) {}
}
/* Günler sonra dönüş: bu yönde henüz hareket yok, diğer yöndeki hareket 12 saatten eski ve notun bilgileri o hareketten kalmaysa
   yeni not boş şablonla başlar. Biten yönün bilgileri kayıt olarak saklanır; o yönün notu ve raporu bozulmaz. */
function nbEskiKontrol() {
  try {
    const n = CFG && CFG.n;
    if (!n || watchId != null || PTS.length < 2) return false;
    if (EV.some(e => e.t === 'gec' || e.t === 'var' || e.t === 'mx' || e.t === 'mb')) return false;
    const dy = yon === 'G' ? 'D' : 'G',
      d = store.get('it_s_' + dy) || {},
      E = Array.isArray(d.e) ? d.e : [],
      son = nbSonOlay(E);
    if (!son || (n.nv || 0) > son) return false;
    /* diğer yöndeki hareket bitmişse 12 saat, yarıda kalmışsa 48 saat sonra "önceki intikal" sayılır (süren intikalde yanlışlıkla yön değiştirmek bilgileri silmesin) */
    const L = PTS.length - 1,
      bitti =
        (Array.isArray(d.g) && d.g.includes(L)) || E.some(e => e.t === 'var' && e.k === L) || (d.kk != null && +d.kk < YAKIN && +d.p > 0),
      yas = Date.now() - son;
    if (yas < (bitti ? 12 : 48) * 3600e3) return false;
    const kay = { kayit: 1, yon: dy, t: Date.now(), son, oto: n.oto === 2 ? 2 : 0 };
    ['y', 'konu', 'per', 'arac', 'oG', 'oD', 'm1G', 'm1D', 'by', 'kk', 'ak', 'k', 'tel', 'tG', 'tD'].forEach(k => {
      if (n[k] != null) kay[k] = n[k];
    });
    nbYeniYaz(n, nbBosVeri(), kay);
    n.nv = son + 1;
    store.set('it_cfg', CFG);
    nbKutuSifirla();
    return true;
  } catch (_) {
    return false;
  }
}
/* yön değişince / yeni intikalde: biten intikal ekranındaki düzeltme kutusunda önceki notun elle düzeltilmiş metni kalmasın */
function nbKutuSifirla() {
  try {
    const t = $('nyOtoMetin');
    if (t) {
      t.value = '';
      t.dataset.elle = '';
    }
  } catch (_) {}
}
/* güzergâh sürüm numarası ilk kez verilirken (ya da başka telefondan alınırken) "intikal tamamlandı" işareti de yeni numaraya taşınır */
function nbPvAta(pv) {
  const e = String(CFG.pv || 0),
    a = store.get('it_arsiv'),
    silik = gzSilik();
  CFG.pv = pv;
  if (silik) store.set('it_gzSil', gzSilAnah()); // silinmiş güzergah silinmiş kalır (155)
  if (typeof a === 'string' && a.indexOf(':' + e + ':') === 1) store.set('it_arsiv', a[0] + ':' + pv + a.slice(2 + e.length));
}
/* başka telefonda yeni bir intikal kuruldu: bu telefondaki önceki intikalin ilerlemesi ve maddeleri yeni nota karışmasın */
function nbIlerlemeSifirla() {
  try {
    CFG.i = {};
    ['G', 'D'].forEach(y => {
      store.set('it_s_' + y, null);
      store.set('it_iz_' + y, []);
      store.set('it_tn2_' + y, 0);
    });
    store.del('it_arsiv');
    syBirak();
    prog = 0;
    gecilen = new Set();
    EV = [];
    IT = [];
    SIL = [];
    lastFix = null;
    lastFixT = null;
    try {
      TR.l = [];
      TR.ara = [];
      TR.y = null;
    } catch (_) {}
  } catch (_) {}
}
// Tamamlayıcı not numarası (yön başına saklanır; 0: ilk not). v258'de uygulamayı yeni açan telefonda ilk not "Tamamlayıcı Not-3" oluyordu
function tnAl() {
  return +store.get('it_tn2_' + yon) || 0;
}
// Tamamlayıcı not numarasını değiştirir ve notu yeniden yazar
function tnAyar(v) {
  store.set('it_tn2_' + yon, Math.max(0, v));
  notYaz();
}
// Maddeler saat sırasıyla; izlerken, yürütenin daha yazamadığı geçişler ve varış da (380 gorMadde)
function siraliIT() {
  return IT.concat(gorMadde()).sort((a, b) => a.ts - b.ts);
}
/* Maddenin nottaki yazısı. Önceki maddeden (once: onun saati) başka bir gündeyse başına o gün yazılır: "23 Aralık 2026 günü YKN-3 …
   geçilmiştir."; geceyi yolda geçiren intikalde "saat 08.05" hangi günün belli değildi. Tarihi kullanıcı yazdıysa eklenmez */
function maddeGunlu(it, once) {
  const t = String(it.txt || ''),
    g = gunUzun(it.ts);
  if (!once || !gunFarki(it.ts, once) || t.includes(g)) return t;
  if (/^saat /i.test(t)) return g + ' günü s' + t.slice(1);
  return g + (/^m\d+$/.test(it.id) ? ': ' : ' günü ') + t; // m…: elle eklenen madde (cümlesi büyük harfle başlar)
}
// Nottaki bir maddenin başındaki günü ayırır (404: yapıştırılan not): { t: günsüz yazı, g: günün başı (ms) ya da 0 }
function maddeGunAyir(t) {
  const m = /^(\d{1,2}) (\p{L}+) (\d{4})( günü|:) /u.exec(t);
  if (!m) return { t, g: 0 };
  for (let a = 0; a < 12; a++) {
    const d = new Date(+m[3], a, +m[1]);
    if (gunUzun(d) === m[1] + ' ' + m[2] + ' ' + m[3]) return { t: t.slice(m[0].length).replace(/^saat /, 'Saat '), g: d.getTime() };
  }
  return { t, g: 0 };
}
// Olay özetinin 1. maddesi elle yazılmamışsa: hareket saati ya da hazırlık cümlesi
function ozetIlk(st0) {
  try {
    return st0
      ? ad(0) + ' çıkış noktasından saat ' + hm(st0.ts) + ' itibarıyla intikale başlanmıştır.'
      : 'İntikal hazırlıkları devam etmektedir; henüz intikale başlanmamıştır.';
  } catch (_) {
    return 'İntikal hazırlıkları devam etmektedir.';
  }
}
// Gidecek bilgi notunun metni (bilgi notu biçimindeki şablona göre)
function notMetni() {
  nbGoc();
  return notMetniSb();
}
/* Hareketten önceki mola ya da konaklama intikalin içinde değildir: rapora ve hareketten sonraki nota yazılmaz (R2-06, v260). Hareket (st0)
   yazıldıysa ondan önce başlayandır; daha yazılmadıysa çıkışın yanında verilen (uzakta verildiyse araç yola çıkmış, hareketi bulunmamıştır) */
function molaSahte(e, st0) {
  if (e.t !== 'mx') return false;
  if (st0) return e.ts < st0.ts;
  return !!e.oto || !e.ll || !R.length || hav(e.ll, noktaYeri(0)) < yakinM();
}
const molaCikista = e => molaSahte(e, hareketK());
/* Hareketin kaydı; izlerken yürüten daha yazamadıysa (telefonu "Yola çık"a basınca kilitlendi) izden okunan { k, t, ts, yk } (380). İkisi de
   yoksa undefined */
function hareketK() {
  const e = EV.find(x => x.k === 0 && x.t === 'gec'),
    g = !e && gorGecis(0);
  return e || (g ? { k: 0, t: 'gec', ts: g.ts, yk: g.yk } : undefined);
}
// Nota yazılır mı: çıkışta elle verilen, araç yola çıkana dek yazar ("… konaklanmaktadır; saat 08.00’de intikale başlanacaktır")
function molaNotta(e, st0) {
  return !molaSahte(e, st0) || (!st0 && !e.oto);
}
// Mola olaylarından "mola verildi / sona erdi" maddeleri; silinen mola maddesi yeniden eklenmez (R2-15), elle düzeltilmemişse metni olayla
// değişir (mola bitti, konaklama oldu, kalkış saati ya da yerin adı değişti)
function molaMaddeleri() {
  let d = 0;
  const st0 = hareketK();
  EV.forEach(e => {
    if (e.t !== 'mx' || e.notta || !molaNotta(e, st0)) return;
    const yaz_ = (t, ts, txt) => {
      const it = IT.find(x => x.id === t + e.ts);
      if (it) {
        if (it.el || (it.txt === txt && it.ts === ts)) return;
        it.txt = txt;
        it.ts = ts;
      } else if (
        SIL.includes(t + e.ts) ||
        IT.some(
          x =>
            !x.key &&
            x.id !== 'mb' + e.ts &&
            x.id !== 'me' + e.ts &&
            !(x.id || '').startsWith(t === 'mb' ? 'me' : 'mb') && // önceki molanın bitişi aynı dakikadaysa yenisinin başlangıcı değildir
            /mola|konakla/i.test(x.txt) &&
            x.txt.includes(hm(ts))
        )
      )
        return; // aynı molayı kullanıcı kendi yazmış
      else IT.push({ id: t + e.ts, ts, key: '', txt });
      d = 1;
    };
    yaz_('mb', e.ts, molaBasCumle(e));
    if (e.bit) yaz_('me', e.bit, molaBitCumle(e));
  });
  return d;
}
// Otomatik maddeleri güncel tutar (elle düzeltilmemişse saat ve metin olaydan yeniden yazılır)
function maddeTazele() {
  let d = molaMaddeleri();
  {
    const st0 = hareketK(),
      sahte = new Set();
    EV.forEach(e => {
      if (e.t === 'mx' && !molaNotta(e, st0)) sahte.add('mb' + e.ts).add('me' + e.ts);
    });
    const n0 = IT.length;
    IT = IT.filter(it => !(it.key && /var$/.test(it.key) && parseInt(it.key) !== last()) && !(sahte.has(it.id) && !it.el));
    if (IT.length !== n0) d = 1;
    EV.forEach(e => {
      if (e.t === 'gec' && itEkle(e)) d = 1;
    });
  }
  IT.forEach(it => {
    if (!it.key || it.el) return;
    const e = EV.find(x => x.k + x.t === it.key);
    if (!e) return;
    const t = evCumle(e);
    if (t !== it.txt || it.ts !== e.ts) {
      it.txt = t;
      it.ts = e.ts;
      d = 1;
    }
  });
  if (syMadde()) d = 1; // planlanandan başka yoldan gidildi (393)
  if (d) saveProg();
}
// Bir noktanın bilinen saati "SS.DD"; bilinmiyorsa ''
function noktaSaati(k) {
  const t = noktaAni(k);
  return t ? hm(t) : '';
}
// Bir noktanın bilinen saati (ms; 0: bilinmiyor): olay kaydı. Yapıştırılan notta (y…) ya da kaydı olmayan noktada maddenin yazısındaki
// "KOD ... saat SS.DD"; YÇN'nin kaydı yoksa nota yazılan olay tarihi. v258'de her maddenin yazısına bakılıyordu: "YKN-1 çıkışında saat
// 08.07’de yakıt ikmali" yazınca rapordaki geçiş saati 08.03'ten 08.07'ye kayıyordu
function noktaAni(k) {
  const kd = kod(k),
    e = EV.filter(x => x.k === k && x.t !== 'mx').sort((p, q) => p.ts - q.ts);
  for (const it of IT) {
    if (it.key || (e.length && !/^y/.test(it.id))) continue;
    const re = new RegExp(kd.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + '(?![0-9])[^.]*?saat (\\d\\d)\\.(\\d\\d)');
    const m = re.exec(it.txt);
    if (m) return new Date(it.ts).setHours(+m[1], +m[2], 0, 0);
  }
  if (e.length) return e[k === 0 ? 0 : e.length - 1].ts;
  if (k === last()) return gorVaris();
  const g = gorGecis(k); // izlerken izden okunan (380)
  return g ? g.ts : k ? 0 : +(dtgCoz(yon === 'G' ? N().tG : N().tD) || 0);
}
// Varışın anı (ms): yazılan kayıt, izlerken daha yazılmadıysa görülen; yoksa 0
function varisAni() {
  const e = EV.find(x => x.k === last() && x.t === 'var');
  return e ? e.ts : gorVaris();
}
const saatInput = ts => {
  const d = new Date(ts);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};

/* ===== Madde listesi ("Maddeleri düzelt"): satıra dokununca o madde düzenlenir; yazılan her harf maddeye hemen işlenir ===== */
const MD = { acik: null, eski: 1, zK: 0, zN: 0 };
// Metin kutusunu içeriğine göre uzatır (en çok 12 satır; satır sayısıyla, satır içi biçim kullanmadan)
function boyutla(t) {
  if (!t) return;
  t.rows = 2;
  const lh = parseFloat(getComputedStyle(t).lineHeight) || 24;
  t.rows = Math.min(12, Math.max(2, Math.ceil((t.scrollHeight - 24) / lh)));
}
// Maddenin kaynağı ve tonu: otomatik, tahmini saatli (R2-13), elle düzeltilmiş, elle eklenmiş, mola
function maddeTur(it) {
  if (it.id === 'gy') return [it.el ? 'elle düzeltildi' : 'otomatik', '']; // yol değişti (393)
  const mo = /^m[be](\d+)$/.exec(it.id);
  if (mo && !it.key) {
    const m = EV.find(e => e.t === 'mx' && e.ts === +mo[1]);
    return [(m && m.kon ? 'konaklama' : 'mola') + (it.el ? ' · elle düzeltildi' : ''), ''];
  }
  if (!it.key) return ['elle eklendi', ''];
  if (it.el) return ['elle düzeltildi', ''];
  const e = EV.find(x => x.k + x.t === it.key) || (/^\d+gec$/.test(it.key) && gorGecis(parseInt(it.key))) || {};
  return e.yk ? ['tahmini saat', 'uyari'] : ['otomatik', ''];
}
// Tek maddenin satırı: kapalıyken metin ve saat, açıkken saat kutusu, metin kutusu, Sil ve Tamam
function maddeSatir(it, i, cokGun) {
  const [tur, ton] = maddeTur(it),
    no = i + 2 + '.',
    gun = cokGun ? new Date(it.ts).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' · ' : '',
    et = '<span class="etiket' + (ton ? ' ' + ton : '') + '">' + tur + '</span>';
  if (MD.acik !== it.id)
    return (
      '<button type="button" class="satir not-madde" data-id="' +
      esc(it.id) +
      '" data-is="duzenle"><span class="not-madde-no sayi">' +
      no +
      '</span><span class="satir-govde"><span class="not-madde-metin">' +
      esc(it.txt) +
      '</span><span class="satir-alt sira sarmali">' +
      esc(gun + hm(it.ts)) +
      et +
      '</span></span>' +
      ik('kalem', 'satir-ok') +
      '</button>'
    );
  return (
    '<div class="satir not-madde acik" data-id="' +
    esc(it.id) +
    '"><div class="yigin esnek"><div class="sira"><span class="not-madde-no sayi">' +
    no +
    '</span><input type="time" class="girdi not-saat" data-is="saat" value="' +
    saatInput(it.ts) +
    '" aria-label="' +
    no +
    ' maddenin saati">' +
    (gun ? '<span class="dipnot">' + esc(gun.slice(0, -3)) + '</span>' : '') +
    et +
    '</div><textarea class="girdi not-madde-kutu" data-is="metin" rows="3" aria-label="' +
    no +
    ' maddenin metni">' +
    esc(it.txt) +
    '</textarea><div class="eylemler"><button type="button" class="dugme tehlike" data-is="sil">' +
    ik('cop') +
    'Sil</button><button type="button" class="dugme ana" data-is="tamam">' +
    ik('onay') +
    'Tamam</button></div></div></div>'
  );
}
// Madde listesini çizer; liste kapalıyken ya da madde yazılırken çizmez (yazılan kutu bozulmasın), maddeleri yine tazeler
function mCiz() {
  maddeTazele();
  notTahminYaz();
  // canlı izlenen intikalin maddelerini yürüten telefon yazar: burada yapılan ekleme ve düzeltme bir sonraki yayında siliniyordu (v259)
  gizle($('notDuz'), konvoyCanli());
  const L = $('mList'),
    d = $('notDuz');
  if (!L || !d || !d.open || !pencereAcikMi('ovNot')) {
    MD.eski = 1;
    return;
  }
  const a = document.activeElement;
  if (MD.acik && a && L.contains(a) && a.dataset.is === 'metin') {
    MD.eski = 1;
    return;
  }
  MD.eski = 0;
  const S = siraliIT();
  let cokGun = false;
  try {
    const st0 = hareketK(),
      T = S.map(x => x.ts).concat(st0 ? [st0.ts] : []),
      g = t => new Date(t).toDateString();
    cokGun = T.some(t => g(t) !== g(T[0]));
  } catch (_) {}
  sinifYaz(L, 'uzun', S.length > 30);
  htmlYaz(
    L,
    S.length
      ? S.map((it, i) => maddeSatir(it, i, cokGun)).join('')
      : '<div class="satir"><span class="satir-govde"><span class="satir-alt">Henüz madde yok. Geçilen noktalar kendiliğinden eklenir.</span></span></div>'
  );
  boyutla(L.querySelector('textarea[data-is="metin"]'));
}
// Maddeyi düzenleme kipine alır (aynı anda tek madde) ve metnin sonuna odaklanır
function maddeDuzenle(id) {
  kayitBekleyen();
  if (MD.acik && MD.acik !== id) bosMaddeTemizle();
  MD.acik = id;
  mCiz();
  const t = $('mList').querySelector('textarea[data-is="metin"]');
  if (t) {
    t.focus({ preventScroll: true });
    t.setSelectionRange(t.value.length, t.value.length);
    t.scrollIntoView({ block: 'nearest' });
  }
}
// Düzenlemeyi bitirir: bekleyen kaydı yazar, içeriği yazılmamış elle eklenmiş maddeyi atar
function maddeKapat() {
  kayitBekleyen();
  MD.acik = null;
  if (bosMaddeTemizle()) notYaz();
  mCiz();
}
// Yalnız saat ön ekinden ibaret kalmış (içeriği yazılmamış) elle eklenmiş maddeleri kaldırır
function bosMaddeTemizle() {
  const n0 = IT.length;
  IT = IT.filter(
    it =>
      it.key ||
      !/^m\d+$/.test(it.id) ||
      it.id === MD.acik ||
      !/^([Ss]aat (\d\d\.\d\d|\.\.\.\.)’?[a-zçğıöşü]*)?$/.test(String(it.txt || '').trim())
  );
  if (IT.length === n0) return false;
  saveProg();
  return true;
}
// Yazılan madde metni: kayıt ve not önizlemesi kısa aralıkla (her harfte değil) yapılır
function kayitBekleyen() {
  if (!MD.zK) return;
  clearTimeout(MD.zK);
  MD.zK = 0;
  saveProg();
}
// Elle yazılmış metindeki "saat SS.DD’de" kalıbını yeni saate çevirir; kalan yazı, "yaklaşık" ve ek korunur ("saat 12.30 sularında",
// "saat 12.30’dan itibaren")
function saatDegisMetin(t, ts) {
  return t.replace(/([Ss]aat )(yaklaşık )?(?:\d\d[.:]\d\d|\.\.\.\.)(['’][a-zçğıöşü]+)?/, (m, s, y, ek) => {
    const e = (ek || '').slice(1);
    return s + (y || '') + (/^[dt][ea]$/.test(e) ? saatEk(ts) : /^[dt][ea]n$/.test(e) ? saatEk(ts) + 'n' : hm(ts) + (ek || ''));
  });
}
// Maddenin saatini düzeltir: gece yarısını aşan düzeltmede eski saate en yakın gün alınır (R2-16);
// mola maddesinde mola olayı ve cümlesi de güncellenir, iki maddenin kimliği birlikte taşınır (R2-15)
function maddeSaatDegis(it, v) {
  if (!/^\d\d:\d\d$/.test(v || '')) return;
  const [h, m] = v.split(':').map(Number),
    d = new Date(it.ts);
  d.setHours(h, m, 0, 0);
  if (d.getTime() - it.ts > 12 * 3600e3) d.setDate(d.getDate() - 1);
  else if (it.ts - d.getTime() > 12 * 3600e3) d.setDate(d.getDate() + 1);
  const e = it.key && EV.find(x => x.k + x.t === it.key),
    mo = !it.key && /^m([be])(\d+)$/.exec(it.id),
    me = mo && EV.find(x => x.t === 'mx' && x.ts === +mo[2]);
  if (me) {
    // molanın başı bitişinden önce kalır; konaklamada gün ona göre bulunur (9 saatlik konaklamada "en yakın gün" yanlış çıkabiliyordu)
    const bas = mo[1] === 'b',
      ters = () => (bas ? me.bit && d.getTime() >= me.bit : d.getTime() <= me.ts);
    if (me.kon && ters()) d.setDate(d.getDate() + (bas ? -1 : 1));
    if (ters()) return toast(bas ? 'Mola, bittiği saatten önce başlar' : 'Mola, başladığı saatten sonra biter');
  }
  const ts = d.getTime();
  kayitBekleyen();
  it.ts = ts;
  if (e) {
    e.ts = ts;
    e.el = 1; // izden düzeltilmez (393)
    delete e.yk;
    it.txt = it.el ? saatDegisMetin(it.txt, ts) : evCumle(e); // elle düzeltilmiş yazının saati eski kalıyordu (v259)
  } else if (me) {
    const eski = me.ts;
    if (mo[1] === 'b') me.ts = ts;
    else me.bit = ts;
    if (me.ts !== eski) {
      const yeniAd = x => (x === 'mb' + eski ? 'mb' + me.ts : x === 'me' + eski ? 'me' + me.ts : x);
      IT.forEach(x => (x.id = yeniAd(x.id)));
      SIL = SIL.map(yeniAd);
      if (MD.acik) MD.acik = yeniAd(MD.acik);
    }
    IT.forEach(x => {
      if (x.id === 'mb' + me.ts) {
        x.ts = me.ts;
        if (!x.el) x.txt = molaBasCumle(me);
      } else if (x.id === 'me' + me.ts && me.bit) {
        x.ts = me.bit;
        if (!x.el) x.txt = molaBitCumle(me);
      }
    });
    if (it.el) it.txt = saatDegisMetin(it.txt, ts);
  } else if (!it.key) {
    it.txt = saatDegisMetin(it.txt, ts);
    if (it.id === 'gy') it.el = 1; // kendiliğinden yazılan saat bunun üstüne yazılmaz (393)
  }
  saveProg();
  mCiz();
  notYaz();
  gorselHazirla();
}
// Maddeyi onayla siler; silinen otomatik ya da mola maddesi yeniden eklenmez (R2-15)
async function maddeSil(id) {
  const it = IT.find(x => x.id === id);
  if (!it) return;
  kayitBekleyen();
  if (!(await onay('Madde silinsin mi?', it.txt, { evet: 'Sil', tehlike: true }))) return;
  IT = IT.filter(x => x !== it);
  if (/^(m[be]\d+|gy)$/.test(it.id)) {
    if (!SIL.includes(it.id)) SIL.push(it.id);
  } else if (it.key && !SIL.includes(it.key)) SIL.push(it.key);
  if (MD.acik === id) MD.acik = null;
  saveProg();
  mCiz();
  notYaz();
  toast('Madde silindi');
}
// Elle madde ekler ("Saat SS.DD’de " ile başlar) ve yazmaya hazır açar; içi boş bırakılırsa kapanırken atılır
function maddeEkle() {
  const now = Date.now(),
    it = { id: 'm' + now, ts: now, txt: 'Saat ' + saatEk(now) + ' ' };
  kayitBekleyen();
  MD.acik = null;
  bosMaddeTemizle();
  IT.push(it);
  saveProg();
  const d = $('notDuz');
  if (d && !d.open) d.open = true;
  MD.acik = it.id;
  mCiz();
  notYaz();
  const t = $('mList').querySelector('textarea[data-is="metin"]');
  if (t) {
    t.focus({ preventScroll: true });
    t.setSelectionRange(t.value.length, t.value.length);
    t.scrollIntoView({ block: 'center' });
  }
}
// Saati konumdan tahmin edilmiş otomatik maddeler için uyarı (R2-13: nota kesin saat gibi girmeden önce gözden geçirilsin)
function notTahminYaz() {
  const n = siraliIT().filter(it => maddeTur(it)[0] === 'tahmini saat').length;
  gizle($('notTahmin'), !n);
  if (n)
    yaz(
      $('notTahminYazi'),
      n +
        ' maddenin saati konumdan tahmin edildi.' +
        (konvoyCanli() ? '' : ' Doğru değilse “Maddeleri düzelt” bölümünden saatini düzeltin.')
    );
}
$('mList').addEventListener('click', e => {
  const b = e.target.closest('[data-is]'),
    r = b && b.closest('[data-id]');
  if (!b || !r) return;
  if (b.dataset.is === 'duzenle') maddeDuzenle(r.dataset.id);
  else if (b.dataset.is === 'tamam') maddeKapat();
  else if (b.dataset.is === 'sil') maddeSil(r.dataset.id);
});
$('mList').addEventListener('input', e => {
  const t = e.target,
    r = t.closest('[data-id]'),
    it = t.dataset.is === 'metin' && r && IT.find(x => x.id === r.dataset.id);
  if (!it) return;
  it.txt = t.value;
  it.el = 1;
  boyutla(t);
  clearTimeout(MD.zK);
  MD.zK = setTimeout(kayitBekleyen, 400);
  clearTimeout(MD.zN);
  MD.zN = setTimeout(notYaz, 250);
});
$('mList').addEventListener('change', e => {
  const z = e.target,
    r = z.closest('[data-id]'),
    it = z.dataset.is === 'saat' && r && IT.find(x => x.id === r.dataset.id);
  if (it) maddeSaatDegis(it, z.value);
});
$('notDuz').addEventListener('toggle', () => {
  if ($('notDuz').open) mCiz();
  else if (MD.acik) maddeKapat();
});
/* Uyarı sesleri (v248): ses motoru yalnız ses çalarken çalışır. Boşta çalışan motor telefonun ses donanımını açık tutar; intikal
   boyunca boşuna şarj harcıyordu. S: [[frekans, başlangıç (sn), süre (sn)]…], ses: 0–1, tur: dalga biçimi */
const SESM = { z: 0 };
async function sesCal(S, ses, tur) {
  if (!actx) return;
  try {
    clearTimeout(SESM.z);
    if (actx.state !== 'running') await Promise.race([actx.resume(), new Promise(r => setTimeout(r, 800))]);
    const t0 = actx.currentTime + 0.02;
    let son = 0;
    S.forEach(([f, b, s]) => {
      const o = actx.createOscillator(),
        g = actx.createGain();
      if (tur) o.type = tur;
      o.frequency.value = f;
      g.gain.value = ses;
      o.connect(g).connect(actx.destination);
      o.start(t0 + b);
      o.stop(t0 + b + s);
      son = Math.max(son, b + s);
    });
    sesUyut(son * 1000 + 700);
  } catch (_) {}
}
// Ses motorunu ms sonra durdurur (sıradaki ses onu yeniden çalıştırır)
function sesUyut(ms) {
  clearTimeout(SESM.z);
  SESM.z = setTimeout(() => {
    try {
      if (actx && actx.state === 'running') actx.suspend().catch(() => {});
    } catch (_) {}
  }, ms);
}
/* "Not hazır" bandını gösterir (olay cümlesiyle), not düğmesini işaretler, titreşir ve kısa ses çalar. Bant 2 dakika göründükten sonra
   kendiliğinden kapanır (v259): dokunulmayan telefonda sabaha dek haritanın üstünde duruyordu. Giderken 20 sn (v261): sıradaki dönüşün
   haritasını örtmesin; ağır ağır çıkarken açılan bant da araç hızlanınca kalkar (v262). "Bilgi notu"ndaki işaret kalır; telefon cebe
   girdiyse süre, ekran açılınca baştan sayılır */
const BANT = { z: 0 };
function bantSay() {
  clearInterval(BANT.z);
  if (document.hidden || !$('banner').classList.contains('acik')) return;
  const t = Date.now();
  BANT.z = setInterval(() => Date.now() - t > (benimHareket().sp > 4 ? 19e3 : 119e3) && bantKapat(), 5000);
}
document.addEventListener('visibilitychange', bantSay);
function bildir(t) {
  yaz($('bnTxt'), t);
  $('banner').classList.add('acik');
  bantSay();
  $('bNot').classList.add('yeni');
  titret([200, 100, 200]);
  sesCal([[880, 0, 0.35]], 0.15);
}
// "Not hazır" bandını kapatır
function bantKapat() {
  clearInterval(BANT.z);
  $('banner').classList.remove('acik');
}
