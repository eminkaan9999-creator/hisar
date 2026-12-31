// ===== Akıllı otomasyon (ağ gerekmez): güvenli geçiş, otomatik mola, öğrenen varış, bilgi notu rozeti, "şimdi" kartı =====
/* 1) Geçiş güven puanı: canlı GPS'te nokta ancak güvenilir konumla (ya da art arda iki ortalama konumla) geçildi sayılır */
function rotaYonu(d) {
  try {
    const a = pointAt(Math.max(0, d - 250)),
      b = pointAt(d + 250),
      y = ((b[0] - a[0]) * Math.PI) / 180,
      x = (((b[1] - a[1]) * Math.PI) / 180) * Math.cos((a[0] * Math.PI) / 180);
    return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
  } catch (_) {
    return null;
  }
}
// Noktanın geçişi için konum güven puanı yeterli mi (doğruluk, sapma, gidiş yönü; puan art arda konumlarla birikir)
function gecGuvenli(k) {
  const F = CS.canliFix;
  if (!F || watchId == null) return true;
  CS.gecSay = CS.gecSay || {};
  let puan = F.acc <= 60 ? 3 : F.acc <= 150 ? 2 : F.acc <= 400 ? 1 : 0;
  if (F.off != null && F.off > 1500) puan = Math.min(puan, 1);
  if (F.hd != null && !isNaN(F.hd) && F.sp != null && F.sp > 3) {
    const ry = rotaYonu(prog);
    if (ry != null) {
      let df = Math.abs(F.hd - ry) % 360;
      if (df > 180) df = 360 - df;
      if (df > 120) puan = 0;
      else if (df < 45) puan += 1;
    }
  }
  CS.gecSay[k] = (CS.gecSay[k] || 0) + puan;
  return CS.gecSay[k] >= 3;
}
/* 2) Otomatik mola: güzergaha yakın, 15 dk+ aynı yerde → mola başlar; hareketle kendiliğinden biter. Hareket yazılmadan
   (çıkış noktasında bekleyiş) ve varıştan sonra mola algılanmaz (R2-06, R2-05). Kendiliğinden algılanan duruş nötr
   "duraklama" diye yazılır (R2-26) */
// yol: mola yerinden uzaklaşırken geçilen konumlar (252 molaIzTut); sonL, sonT: molada gelen son konum; gir: "Mola ver"e basıldı, araç
// daha durmadı (girT: durmaya başladığı an); once: durulan yer (l, t) hareketten önceki bekleyiştir
const AM = { l: null, t: 0, once: false, hz: 0, cikT: 0, sonT: 0, sonL: null, yol: [], gir: 0, girT: 0 };
// Mola yerinden ayrılışın izini boşaltır (yeni mola, yeni yön, yeni intikal); t: son konumun saati
function molaIziSil(t) {
  AM.cikT = 0;
  AM.sonT = t || 0;
  AM.sonL = null;
  AM.yol = [];
  AM.gir = 0;
  AM.girT = 0;
}
/* Araç gidiyor mu: doğrulanmış hız ya da son iki konum arasında alınan yol (m/sn). Konumlar 20 sn'den seyrek gelince (şarj tasarrufu, zayıf
   sinyal) doğrulanmış hız hep 0'dır (000 hizDogrula): mola, araç kilometrelerce gitse de bitmiyordu (v259) */
function molaHizi(ll, t, sp, acc) {
  const d = AM.sonL ? hav(AM.sonL, ll) : 0,
    dt = (t - AM.sonT) / 1000;
  return d > Math.max(100, acc * 2) && dt >= 3 && dt < 600 ? Math.max(sp, Math.min(45, d / dt)) : sp;
}
/* "Mola ver"e araç daha durmadan basıldı mı (true: sürüyor, mola başlamadı sayılır). Mola yeri aracın durduğu yerdir: v258'de basılan yerden
   500 m uzaklaşınca mola saniyeler içinde kendiliğinden bitiyor, tesiste geçen yarım saat ayrıca "duraklama" yazılıyordu. Bir dakika
   durunca (kırmızı ışık değil) yeri yazılır; 10 dakikada ya da 5 km içinde (konaklamada üç katı) durmadıysa beklenmez. Basılır basılmaz
   telefon kilitlendiyse bekleyiş sabaha sarkmaz (v260: akşam yemeğe gidiş, hareket saati yazılıyordu) */
const molaBeklenir = (m, t) => !!AM.gir && t - m.ts < 600000 * (m.kon ? 3 : 1);
function molaGiris(m, ll, t, sp, acc) {
  if (!AM.gir) return false;
  const h = molaHizi(ll, t, sp, acc),
    uz = m.ll ? hav(m.ll, ll) : 0,
    // son konumdan beri yer değiştiyse arada durulmamıştır: durup kilitlenen telefon yolda açılınca mola oraya yazılıyor, sürüyordu (v260)
    gitti = !!AM.sonL && hav(AM.sonL, ll) > Math.max(150, acc * 2);
  AM.girT = h < 1.5 && !gitti ? AM.girT || t : 0;
  const durdu = AM.girT && t - AM.girT >= 60000,
    kat = m.kon ? 3 : 1;
  if (!durdu && molaBeklenir(m, t) && uz < 5000 * kat) {
    AM.sonT = t;
    AM.sonL = ll.slice();
    return true;
  }
  const cik = durdu ? 0 : syKalkti(m.ll || ll, m.ts);
  molaIziSil(AM.sonT);
  AM.cikT = cik;
  if (!m.ll || (durdu && uz > 50)) {
    m.ll = ll.slice();
    delete m.yer;
    molaYeriYaz(m, prog, (noktaHedef() || {}).k);
    m.ilce = molaAdi(ll);
    maddeTazele();
    ilceBul(m);
  }
  return false;
}
// Her konumda otomatik mola başlangıç/bitiş denetimi
function akilliMola(ll, p) {
  const ym = yolMola();
  /* molada kapanıp açılan uygulama: ilk eşleşme (ILK) mola bitince yapılır; önce onu bekleseydi mola hiç bitmez, ilerleme donardı (v254).
     Hareket daha yazılmadan verilen mola da araç kalkınca biter (v259: bitmiyor, bütün yol "Molada" geçiyordu) */
  if (!R.length || varisVar()) return;
  const now = p.timestamp || Date.now(),
    acc = p.coords.accuracy || 50,
    sp = speed == null ? 0 : speed,
    tot = CUM[CUM.length - 1];
  if (ym) {
    if (syIzBekle() || molaGiris(ym, ll, now, sp, acc)) return;
    const ref = ym.ll || AM.l;
    if (!ref) return;
    const uz = hav(ref, ll);
    if (uz < 500) konakOto(); // geceyi aynı yerde geçirdi: mola değil konaklama (252)
    /* bitiş saati: mola yerinden 150 m'den fazla uzaklaşılan an (R2-26; biraz ileride durulduysa 252 molaCikis). Uzun aradan sonraki ilk
       konumda (telefon kilitliydi, uygulama kapalıydı) izden okunur (393); iz yoksa aradaki yol ÷ hızla geriye doğru tahmin edilir */
    if (uz > Math.max(150, acc)) {
      if (!AM.cikT) {
        const son = AM.sonT || ym.ts;
        AM.cikT = now - son > 60000 ? syKalkti(ref, son) || Math.max(son, now - ((uz - 150) / Math.max(8, sp)) * 1000) : now;
      }
      molaIzTut(ll, now);
    } else {
      AM.cikT = 0;
      AM.yol = [];
    }
    const hiz = molaHizi(ll, now, sp, acc);
    AM.sonT = now;
    AM.sonL = ll.slice();
    if (molaAyrildi(ym, uz, acc, hiz, ll, now)) {
      AM.hz++;
      if (AM.hz >= 2) {
        molaBitir(ym, AM.cikT ? molaCikis(ym) : now);
        notHazirGoster();
        render(false);
        try {
          noktaDugme();
        } catch (_) {}
      }
    } else AM.hz = 0;
    return;
  }
  // hareketten önce mola algılanmaz, yalnız durulan yer bilinir ("Mola ver", 380 yolMolaBaslat); o bekleyiş hareketten sonraya sayılmaz
  const once = ILK || !gecilen.has(0);
  if (!once && (tot - prog < yakinM() || offRoute)) return;
  const yar = Math.max(150, Math.min(400, acc * 1.5));
  if (!AM.l || hav(AM.l, ll) > yar || sp > 2.5 || (AM.once && !once)) {
    AM.l = ll.slice();
    AM.t = now;
    AM.once = once;
    return;
  }
  const my = myBurada(AM.l, 400); // konvoyun bildirilen mola yeri (455): iki dakika durmak yeter
  if (once || now - AM.t < (my ? 2 : 15) * 60000 || syIzBekle())
    return; /* 15 dk+ aynı yerde duran araç mola vermiş sayılır (telefon kilitliydiyse önce iz) */
  // arka plan izi aracın bu arada başka yere gidip döndüğünü gösteriyorsa duruş, döndüğü andan sayılır
  const gez = TR.l.filter(q => q[2] > AM.t && hav(q, AM.l) > 500).pop();
  if (gez) {
    AM.t = gez[2];
    return;
  }
  if (!noktaHedef()) return;
  if (EV.some(e => e.t === 'mx' && e.bit && now - e.bit < 3 * 60000)) return;
  const e = { k: 0, t: 'mx', ts: AM.t, ll: AM.l.slice(), ilce: molaAdi(AM.l) };
  if (!my) e.oto = 1;
  const yk = molaYeriYaz(e, prog, noktaHedef().k);
  // güzergahta "burada konaklanacak" işaretli nokta (252)
  if (konakNoktasi(yk) && !konaklandi(yk, now)) {
    e.kon = 1;
    if (konakPlanSaat()) e.kalk = konakOneri(e.ts);
  }
  EV.push(e);
  CS.sonMola = e;
  molaIziSil(now);
  IT.push({ id: 'mb' + e.ts, ts: e.ts, key: '', txt: molaBasCumle(e) });
  saveProg();
  setTimeout(() => yayinla(true), 300);
  try {
    ilceBul(e);
  } catch (_) {}
  bildirimGonder(
    'Konvoy saat ' +
      saatEk(e.ts) +
      ' ' +
      molaYerde(e) +
      (e.kon ? ' konaklamaya geçmiştir.' : my ? ' mola vermiştir.' : ' duraklama yapmıştır.'),
    4
  );
  if (e.kon) ekranAcikTut();
  notHazirGoster();
  render(false);
  try {
    noktaDugme();
  } catch (_) {}
}
/* 3) Öğrenen tahmini varış: bu intikalde tahminlerin ne kadar şaştığını ölçer, düzeltir ve güven aralığı verir */
const ETL = { y: null, p: {}, h: [] };
// Bu yönün öğrenilmiş varış sapmalarını yükler
function etlYukle() {
  if (ETL.y === yon) return;
  ETL.y = yon;
  const o = store.get('it_etl_' + yon) || {};
  ETL.p = o.p || {};
  ETL.h = o.h || [];
}
// Öğrenilmiş varış sapmalarını kaydeder (son 10)
function etlKaydet() {
  store.set('it_etl_' + yon, { p: ETL.p, h: ETL.h.slice(-10) });
}
// Son tahminlerin ortanca sapması (-%20 … +%25); üç noktadan azı bir şey öğretmez
function etlSapma() {
  const H = ETL.h.slice(-6);
  if (H.length < 3) return 0;
  const S = H.slice().sort((a, b) => a - b),
    med =
      S.length % 2
        ? S[(S.length - 1) / 2]
        : (S[S.length / 2 - 1] + S[S.length / 2]) / 2; /* ortanca: tek bir uzun mola/aksilik tahmini bozmasın */
  return Math.max(-0.2, Math.min(0.25, med));
}
// Ham sürüş süresini (ms) öğrenilmiş sapmayla düzeltir
function etaDuzelt(ham) {
  etlYukle();
  return ham > 0 ? ham * (1 + etlSapma() * 0.7) : ham;
}
// Varış tahmininin güven aralığı (dakika, 5'in katı)
function etaPay(k) {
  etlYukle();
  const kal = etaKalan(k);
  if (!(kal > 0)) return 0;
  const H = ETL.h.slice(-6).map(x => Math.max(-0.4, Math.min(0.6, x)));
  let s = 0.1;
  if (H.length >= 2) {
    const m = H.reduce((a, x) => a + x, 0) / H.length;
    s = Math.sqrt(H.reduce((a, x) => a + (x - m) * (x - m), 0) / H.length) * 0.6 + 0.03;
  }
  return Math.min(45, Math.max(5, Math.round((kal * Math.min(0.2, s)) / 60000 / 5) * 5));
}
// Sıradaki nokta için 15 dk'dan uzak tahmini kaydeder (geçişte sapma ölçülsün)
function etlIzle() {
  // çıkışta ya da molada beklerken yazılan tahmin, bekleyişi yavaş gidiş diye öğretiyordu (v259)
  if (watchId == null || !R.length || !gecilen.has(0) || yolMola()) return;
  etlYukle();
  let n = -1;
  for (let k = 1; k < ORD.length; k++)
    if (!gecilen.has(k)) {
      n = k;
      break;
    }
  if (n < 0) return;
  if (!ETL.p[n]) {
    const s = etaHam(n);
    if (isFinite(s) && s > 15 * 60000) {
      ETL.p[n] = { at: Date.now(), eta: Date.now() + s };
      etlKaydet();
    }
  }
}
// Nokta geçilince tahminin sapmasını öğrenir
function etlGecis(k, ts) {
  etlYukle();
  const p = ETL.p[k];
  if (!p) return;
  delete ETL.p[k];
  const ufuk = p.eta - p.at;
  if (ufuk < 15 * 60000) {
    etlKaydet();
    return;
  }
  // arada verilen mola ve konaklama tahminin şaşması değildir (ekrandaki varış da onları saymaz)
  ETL.h.push(Math.max(-0.5, Math.min(1.5, (ts - molaSuresi(p.at, ts) - p.eta) / ufuk)));
  ETL.h = ETL.h.slice(-10);
  etlKaydet();
}
setInterval(() => {
  try {
    if (!document.hidden) etlIzle();
  } catch (_) {}
}, 30000);
/* 4) Bilgi notu işareti: geçiş/mola olunca maddeler kendiliğinden güncellenir; takip sürerken "Bilgi notu" sekmesine yeni
   işareti konur. Eski yüzen "Bilgi notu hazır" hapı kaldırıldı (aynı olay için bant da çıkıyordu). ust: eski çağıranlar için */
function notHazirGoster(ust) {
  try {
    maddeTazele();
    notOtoDoldur(false);
  } catch (_) {}
  if (watchId != null) sinifYaz($('bNot'), 'yeni', true);
}
/* 5) "Şimdi ne yapmalıyım?" — açılışta bağlama göre tek satırlık öneri */
/* açılışta üstte beliren "şimdi ne yapmalı" şeridi v217'de kaldırıldı: aynı bilgi panelde zaten yazıyor */
