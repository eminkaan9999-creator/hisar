// ===== İntikal raporu =====
/* Takibi yolda durdurulmuş, canlı yayını da olmayan intikalin bilinen son anı; sürüyorsa, bittiyse ya da başlamadıysa 0. v258'de
   durdurulan intikalin süresi işlemeye devam ediyor, 5 saat sonra "Tahmini varış 13.49" yazıyordu */
function durduT() {
  if (watchId != null || konvoyCanli() || !gecilen.size || nbBitti()) return 0;
  const p = TR.l[TR.l.length - 1];
  return Math.max(nbSonOlay(EV), lastFixT || 0, (p && p[2]) || 0);
}
function raporVeri() {
  const n = N(),
    G = yon === 'G',
    st = EV.find(e => e.k === 0 && e.t === 'gec');
  // hareket saati kayıttandır; notta elle yazılan "olay tarihi" yalnız kayıt yoksa (v259: rapor, yazılan tarihe göre süre ve hız veriyordu)
  const t0 = (st && st.ts) || dtgCoz(G ? n.tG : n.tD);
  const vr = EV.find(e => e.k === last() && e.t === 'var');
  /* intikalin sonu: varış; varışı yazılmadan bitende son olay, durdurulanda ve izlenen konvoydan konum gelmeyince son konum (v259: konum
     kesikken ortalama hız dakika dakika düşüyordu), sürende şimdi (açık kalan mola oraya dek sayılır) */
  const son_ = arsivMi() ? sonOlay() : durduT() || (yayinKesik() ? CS.taban.t : 0),
    bitis = (vr && vr.ts) || son_ || Date.now();
  const ml = EV.filter(e => e.t === 'mx' && !molaSahte(e, st)).map(e => ({
    yer: molaYerKisa(e),
    bas: e.ts,
    bit: e.bit || (vr || arsivMi() ? bitis : null),
    kon: !!e.kon
  }));
  // elle yazılmış ya da yapıştırılan nottaki molalar; kaydı olan molanın maddesine bakılmaz (hareketten önceki, rapora girmez)
  IT.filter(
    it =>
      !it.key &&
      /molası verilmiştir/.test(it.txt) &&
      !EV.some(e => e.t === 'mx' && it.id === 'mb' + e.ts) &&
      !ml.some(m => Math.abs(m.bas - it.ts) < 120000)
  ).forEach(it => {
    const s_ = IT.find(x => !x.key && /molas?ı?( saat \S+)? sona ermiştir/i.test(x.txt) && x.ts > it.ts);
    ml.push({
      yer: (/Saat \S+ (.+?) (yemek|ihtiyaç|İhtiyaç|mola)/.exec(it.txt) || /^(\S+ \([^)]+\))/.exec(it.txt) || [])[1] || 'Mola',
      bas: it.ts,
      // bitiş maddesi yoksa süresi yazılıysa o ("10 dakikalık ihtiyaç molası verilmiştir")
      bit: s_ ? s_.ts : (m => (m ? it.ts + m[1] * 60000 : null))(/(\d+) ?(?:dakika|dk)/.exec(it.txt))
    });
  });
  ml.sort((a, b) => a.bas - b.bas);
  izYukle();
  let izKm = 0;
  for (let i = 1; i < TR.l.length; i++) izKm += tkYol(TR.l[i - 1], TR.l[i]); // 760
  // GPS izinden duruşlar: 300 m içinde 8 dakikadan uzun kalınan yerler. Yalnız ortalama hız hesabına girer; mola kaydı olmayan
  // duruş rapora yazılmaz (v252, kullanıcının isteği)
  const dur = [];
  {
    const L_ = TR.l.filter(p => p[2]);
    let i = 0;
    while (i < L_.length) {
      let j = i;
      while (j + 1 < L_.length && hav(L_[i], L_[j + 1]) < 300) j++;
      if (L_[j][2] - L_[i][2] >= 8 * 60000) dur.push({ bas: L_[i][2], bit: L_[j][2], ll: [L_[i][0], L_[i][1]] });
      i = j + 1;
    }
  }
  // yolda geçmeyen süreler: kayıtlı molalar, konaklamalar ve GPS duruşları (üst üste binebilir)
  const ara = ml.map(m => [m.bas, m.bit || bitis]).concat(dur.map(x => [x.bas, x.bit]));
  // geceyi yolda geçiren intikalde her günün ilk saatinde tarih yazar ("22 Ara 18.01", "18.41", "23 Ara 08.42")
  const cok = !!t0 && gunFarki(bitis, t0) !== 0;
  let once = cok ? 0 : t0;
  const noktalar = ORD.map((pi, k) => {
    const bas = k === 0 && !!t0 && (!!st || gecilen.size > 0 || prog > 0),
      an = bas ? t0 : noktaAni(k),
      saat = an ? saatTarih(an, once == null ? an : once) : '';
    if (an && cok) once = an;
    // varış "geçilen" sayılmaz, olayı vardır: raporda "—" görünüyordu (v259)
    return { kod: kod(k), ad: ad(k), saat, gec: gecilen.has(k) || bas || (k === last() && !!vr) };
  });
  return { G, t0, vr: vr && vr.ts, bitis, ml, izKm, top: CUM[CUM.length - 1], noktalar, kal: kalanYol(CUM[CUM.length - 1]), ara };
}
// Zaman aralıklarının [bas, bit] içinde kapladığı süre (ms); üst üste binen yer bir kez sayılır
function araToplam(A, bas, bit) {
  let t = 0,
    son = bas;
  A.slice()
    .sort((x, y) => x[0] - y[0])
    .forEach(([a, b]) => {
      a = Math.max(a, son);
      b = Math.min(b, bit);
      if (b > a) {
        t += b - a;
        son = b;
      }
    });
  return t;
}
// İki an arasındaki süre, yazılan saatlerin farkı kadar ("Kalkış 08.00 Varış 10.00 Geçen süre 1 sa 59 dk" olmasın)
function saatFark(a, b) {
  return (Math.floor(b / 60000) - Math.floor(a / 60000)) * 60000;
}
function sureYaz(ms) {
  const dk = Math.round(ms / 60000);
  return dk >= 60 ? Math.floor(dk / 60) + ' sa ' + (dk % 60) + ' dk' : dk + ' dk';
}
// rapor ve arşiv özeti aynı hesabı kullanır
function intikalOzet(v) {
  v = v || raporVeri();
  const bit = v.bitis,
    sure = v.t0 ? saatFark(v.t0, bit) : 0,
    top_ = L_ => L_.reduce((a, m) => a + Math.max(0, saatFark(Math.max(m.bas, v.t0 || 0), Math.min(m.bit || bit, bit))), 0),
    ML = v.ml.filter(m => !m.kon),
    KL = v.ml.filter(m => m.kon), // konaklamalar molalardan ayrı yazılır (252)
    mt = top_(ML),
    kt = top_(KL);
  let gk = 0;
  gecilen.forEach(k => {
    if (WPD[k] > gk) gk = WPD[k];
  });
  const gid = Math.max(prog > 1000 ? prog : v.izKm, gk);
  let oh = 0,
    ara = v.ara;
  /* 20 saatten uzun intikalde kaydı olmayan gece de sürüş sayılmaz: iki geçiş arasındaki 3 saatten uzun ara, içinde konaklama yazılı değilse
     çıkarılır (geriye bir saatten az sürüş kalıyorsa noktalar seyrektir, çıkarılmaz) */
  const uzun = sure > 20 * 3600e3;
  if (uzun) {
    const ts = EV.filter(e => e.t === 'gec' || e.t === 'var')
        .map(e => e.ts)
        .concat(v.t0)
        .filter(t => t && t <= bit)
        .sort((a, b) => a - b),
      B = ts
        .slice(1)
        .map((b, i) => [ts[i], b])
        .filter(([a, b]) => b - a - araToplam(ara, a, b) >= 3 * 3600e3 && !KL.some(m => m.bas < b && (m.bit || bit) > a)),
      A = ara.concat(B);
    if (sure - araToplam(A, v.t0, bit) > 3600e3) ara = A;
  }
  // yolda geçen süre
  const surus = v.t0 ? Math.max(0, sure - araToplam(ara, v.t0, bit)) : 0;
  if (v.t0 && gid > 5000) {
    const x = Math.round(gid / 1000 / Math.max(0.1, surus / 3600e3));
    if (x >= 5 && x <= 130) oh = x;
  }
  // surus: yalnız geceyi yolda geçiren intikalde (geçen süre orada bir şey söylemez)
  return { bit, sure, mt, mlN: ML.length, kt, knN: KL.length, KL, gid, oh, surus: uzun || KL.length ? surus : 0 };
}
// Belge sayfasının başlığı: koyu yeşil zemin, eş yükselti çizgileri, altında altın çizgi (rapor ve ek sayfaları)
function raporBaslik(g, W, h, bas, alt, F) {
  const z = g.createLinearGradient(0, 0, W, h);
  z.addColorStop(0, '#0f2418');
  z.addColorStop(1, '#1f4a35');
  g.fillStyle = z;
  g.fillRect(0, 0, W, h);
  tvKontur(g, 0, 0, W, h, '#f3dda0', 0.16);
  g.fillStyle = '#dcb964';
  g.fillRect(0, h, W, 5);
  g.fillStyle = '#fdf6e0';
  g.font = '800 44px ' + F;
  g.fillText(bas, 60, h / 2 - 6);
  g.fillStyle = '#e0cf9f';
  g.font = '600 25px ' + F;
  g.fillText(alt, 60, h / 2 + 40);
}
function raporCiz() {
  const v = raporVeri(),
    W = 1240,
    H = 1754,
    cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const F = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  const oz = intikalOzet(v),
    bit = oz.bit;
  raporBaslik(
    g,
    W,
    170,
    'İNTİKAL RAPORU',
    [(CFG && CFG.u) || '', v.G ? 'Gidiş' : 'Dönüş', v.t0 ? gunAraligi(v.t0, bit) : gunUzun(Date.now())].filter(Boolean).join(' · '),
    F
  );
  const sigdir = (t, w) => {
    if (g.measureText(t).width <= w) return t;
    while (t.length > 4 && g.measureText(t + '…').width > w) t = t.slice(0, -1);
    return t + '…';
  };
  let Y = 236;
  const sat = (a, b) => {
    g.fillStyle = '#5f6250';
    g.font = '600 26px ' + F;
    g.fillText(a, 60, Y);
    g.fillStyle = '#1b2013';
    g.font = '700 28px ' + F;
    g.fillText(b, 420, Y);
    Y += 46;
  };
  const cok = v.t0 && gunFarki(bit, v.t0), // geceyi yolda geçiren intikalde ikisi de tarihiyle
    tarihli = t => saatTarih(t, cok ? 0 : Date.now());
  sat('Kalkış', v.t0 ? tarihli(v.t0) : '–');
  const durdu = durduT();
  sat(
    'Varış',
    v.vr
      ? tarihli(v.vr)
      : !v.t0
        ? 'Hareket edilmedi'
        : durdu
          ? (CS.izle && !CS.uzakSon ? 'Konum gelmiyor' : 'Takip durduruldu') + ' (son konum ' + tarihli(durdu) + ')'
          : arsivMi()
            ? '–'
            : 'Devam ediyor (rapor saati ' + hm(Date.now()) + ')'
  );
  sat('Geçen süre', v.t0 ? sureYaz(oz.sure) : '–');
  if (oz.surus) sat('Yolda geçen süre', sureYaz(oz.surus));
  sat('Mola', oz.mlN ? oz.mlN + ' mola · toplam ' + sureYaz(oz.mt) : 'Yok');
  if (oz.knN) sat('Konaklama', sigdir(oz.knN > 1 ? oz.knN + ' konaklama · toplam ' : oz.KL[0].yer + ' · ', 420) + sureYaz(oz.kt));
  const gid = oz.gid;
  sat('Gidilen yol', gid > 1000 ? Math.round(gid / 1000) + ' km' : '–');
  sat('Kalan yol', v.vr ? '–' : Math.round(v.kal / 1000) + ' km');
  syRapor().forEach(r => sat(r[0], r[1])); // planlanandan başka yoldan gidildiyse iki yolun uzunluğu ve farkı (393)
  if (oz.oh) sat('Ortalama hız (yolda)', oz.oh + ' km/sa');
  Y += 10;
  g.fillStyle = '#24523a';
  g.font = '800 30px ' + F;
  g.fillText('Kontrol noktaları', 60, Y);
  Y += 20;
  // 14 noktadan uzun liste iki sütundur: molalar sayfanın altına taşmasın
  const kol = v.noktalar.length > 14 ? 2 : 1,
    ss = Math.ceil(v.noktalar.length / kol),
    kw = (W - 120) / kol,
    rh = ss > 14 ? Math.max(30, Math.floor(660 / ss)) : 44,
    fs = rh < 40 ? 22 : 26;
  v.noktalar.forEach((p, i) => {
    const y = Y + 28 + (i % ss) * rh,
      x0 = Math.floor(i / ss) * kw;
    g.fillStyle = (i % ss) % 2 ? '#f6f3ea' : '#fff';
    g.fillRect(60 + x0, y - rh + 14, kw, rh);
    g.fillStyle = p.gec ? '#1f7a4c' : '#8a8d7a';
    g.beginPath();
    g.arc(84 + x0, y - 8, rh < 40 ? 7 : 9, 0, 7);
    g.fill();
    g.fillStyle = '#1b2013';
    g.font = '700 ' + fs + 'px ' + F;
    g.fillText(p.kod, 108 + x0, y);
    g.font = '600 ' + fs + 'px ' + F;
    g.fillText(sigdir(p.ad, kw - (kol > 1 ? 330 : 340)), (kol > 1 ? 222 : 260) + x0, y);
    g.textAlign = 'right';
    g.fillStyle = p.gec ? '#1f7a4c' : '#8a8d7a';
    g.fillText(p.gec ? p.saat || '✓' : '—', 40 + x0 + kw, y);
    g.textAlign = 'left';
  });
  Y += 28 + ss * rh + 20;
  if (v.ml.length) {
    g.fillStyle = '#24523a';
    g.font = '800 30px ' + F;
    g.fillText(!oz.knN ? 'Molalar' : oz.mlN ? 'Molalar ve konaklama' : 'Konaklama', 60, Y);
    Y += 44;
    v.ml.forEach((m, i) => {
      g.font = '600 26px ' + F;
      g.fillStyle = '#3f4233';
      const zs =
        (m.kon && oz.mlN ? ' (konaklama): ' : ': ') +
        saatTarih(m.bas, v.t0 || m.bas) +
        ' – ' +
        (m.bit ? saatTarih(m.bit, m.bas) + '  (' + sureYaz(saatFark(m.bas, m.bit)) + ')' : 'devam ediyor');
      g.fillText(sigdir(i + 1 + '. ' + m.yer, W - 140 - g.measureText(zs).width) + zs, 60, Y);
      Y += 40;
    });
    Y += 10;
  }
  // güzergah çizimi
  const mx = 60,
    my = Y,
    mw = W - 120,
    mh = H - Y - 90;
  if (mh > 200 && (R.length || TR.l.length)) {
    g.fillStyle = '#f4f1e7';
    g.fillRect(mx, my, mw, mh);
    const all = R.concat(TR.l);
    let a0 = 1e9,
      a1 = -1e9,
      b0 = 1e9,
      b1 = -1e9;
    all.forEach(p => {
      a0 = Math.min(a0, p[1]);
      a1 = Math.max(a1, p[1]);
      b0 = Math.min(b0, p[0]);
      b1 = Math.max(b1, p[0]);
    });
    const cs = Math.cos((((b0 + b1) / 2) * Math.PI) / 180),
      S = Math.min((mw - 80) / ((a1 - a0) * cs || 1), (mh - 80) / (b1 - b0 || 1)),
      pr = p => [mx + mw / 2 + (p[1] - (a0 + a1) / 2) * cs * S, my + mh / 2 - (p[0] - (b0 + b1) / 2) * S];
    const cz = (L_, c, w) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.lineJoin = 'round';
      g.beginPath();
      L_.forEach((p, j) => {
        const [x, y] = pr(p);
        j ? g.lineTo(x, y) : g.moveTo(x, y);
      });
      g.stroke();
    };
    cz(R, '#cbc6b3', 6);
    const i0 = idxAt(prog);
    cz(R.slice(0, i0 + 1), '#8fcbab', 6);
    if (TR.l.length > 1) cz(TR.l, '#1f7a4c', 5);
    const etk = [];
    ORD.forEach((pi, k) => {
      const [x, y] = pr(noktaYeri(k));
      g.fillStyle = gecilen.has(k) || (v.noktalar[k] && v.noktalar[k].gec) ? '#1f7a4c' : '#fff';
      g.strokeStyle = '#1b2013';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, 9, 0, 7);
      g.fill();
      g.stroke();
      if (etk.some(([a, b]) => Math.abs(a - x) < 110 && Math.abs(b - y) < 26)) return;
      etk.push([x, y]);
      g.fillStyle = '#1b2013';
      g.font = '700 20px ' + F;
      const et = ad(k),
        ew = g.measureText(et).width,
        tas = x + 12 + ew > mx + mw - 6;
      const ex = tas ? mx + mw - 6 - ew : x + 12,
        ey = tas ? y + 32 : y - 10;
      g.lineWidth = 7;
      g.strokeStyle = '#f4f1e7'; // yazı çizginin üstüne gelirse okunsun
      g.strokeText(et, ex, ey);
      g.fillText(et, ex, ey);
    });
  }
  g.fillStyle = '#8a8d7a';
  g.font = '500 20px ' + F;
  g.fillText('HİSAR – Yapay Zekâ Destekli İntikal Takip Sistemi · Rapor saati ' + hm(Date.now()), 60, H - 40);
  return cv;
}
// PDF kütüphanesini yükler (yalnız rapor paylaşılırken; 10 sn içinde yüklenmezse görsellerle paylaşılır). Kütüphane uygulamanın
// kendi sunucusunda durur (jsPDF 2.5.1, MIT; npm paketindeki dosyanın aynısı): dış sunucuya bağımlı değil, bir kez inince çevrimdışı da açılır
function jsPdfYukle() {
  return new Promise((res, rej) => {
    if (window.jspdf) return res();
    const s_ = document.createElement('script');
    s_.src = 'lib/jspdf-2.5.1.umd.min.js';
    s_.onload = res;
    s_.onerror = rej;
    setTimeout(rej, 10000);
    document.head.appendChild(s_);
  });
}
// Raporun ek sayfaları: bilgi notunun son hâli (gönderilen biçimle aynı)
function raporNotSayfalari() {
  const W = 1240,
    H = 1754,
    F = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
  let metin;
  try {
    metin = notMetni();
  } catch (_) {
    return [];
  }
  const olc = document.createElement('canvas').getContext('2d');
  olc.font = '500 25px ' + F;
  const sat = [];
  metin.split('\n').forEach(p => {
    if (!p.trim()) {
      sat.push('');
      return;
    }
    let s_ = '';
    p.split(' ').forEach(w => {
      const d = s_ ? s_ + ' ' + w : w;
      if (olc.measureText(d).width > W - 140 && s_) {
        sat.push(s_);
        s_ = '    '.slice(0, /^\d+\.\s/.test(p) ? 4 : 0) + w;
      } else s_ = d;
    });
    sat.push(s_);
  });
  const sayfalar = [],
    satH = 36,
    ust = 210,
    alt = H - 110,
    kap = Math.floor((alt - ust) / satH);
  for (let i = 0; i < sat.length; i += kap) {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    raporBaslik(
      g,
      W,
      150,
      'BİLGİ NOTU (SON HÂLİ)',
      'Rapor saati ' +
        hm(Date.now()) +
        ' · ' +
        new Date().toLocaleDateString('tr-TR') +
        (sat.length > kap ? ' · sayfa ' + (i / kap + 1) + '/' + Math.ceil(sat.length / kap) : ''),
      F
    );
    g.fillStyle = '#1b2013';
    sat.slice(i, i + kap).forEach((l, j) => {
      const kalin =
        /^(Komutanım,|OLAY;|OLAY YERİ;|OLAY ÖZETİ;|Konvoy Beyanı;|Hava Durumu;|Konvoy Komutanı;|Araç Komutanı;|\d+'\S+ Araç Komutanı;|Arz ederim\.)/.test(
          l
        );
      g.font = (kalin ? '800 ' : '500 ') + '25px ' + F;
      g.fillText(l, 70, ust + j * satH);
    });
    g.fillStyle = '#8a8d7a';
    g.font = '500 20px ' + F;
    g.fillText('HİSAR – Yapay Zekâ Destekli İntikal Takip Sistemi', 60, H - 50);
    sayfalar.push(cv);
  }
  return sayfalar;
}
// Rapor penceresinin durumu: sayfa görselleri, ekrandaki adresleri, paylaşılacak dosyalar
const RAPOR = { no: 0, sayfa: [], url: [], dosyalar: null, bagli: false };
// Önceki raporun ekrandaki adreslerini ve yazdırma alanını bırakır
function raporBirak() {
  RAPOR.url.forEach(u => URL.revokeObjectURL(u));
  RAPOR.url = [];
  RAPOR.sayfa = [];
  RAPOR.dosyalar = null;
  const o = $('raporBaski');
  if (o) o.remove();
  document.body.classList.remove('baskiModu');
}
// Paylaşılacak dosyalar: PDF (kütüphane yüklenebildiyse), yoksa her sayfa ayrı PNG
async function raporDosyalar(S) {
  const tarih = new Date().toLocaleDateString('tr-TR').replace(/\./g, '-');
  try {
    await jsPdfYukle();
    const cv = S[0],
      pdf = new window.jspdf.jsPDF({ unit: 'px', format: [cv.width, cv.height], orientation: 'portrait' });
    pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, cv.width, cv.height);
    S.slice(1).forEach(c => {
      pdf.addPage([c.width, c.height], 'portrait');
      pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, c.width, c.height);
    });
    return [new File([pdf.output('blob')], 'Intikal Raporu ' + tarih + '.pdf', { type: 'application/pdf' })];
  } catch (e) {}
  return RAPOR.sayfa.map(
    (b, i) => new File([b], 'Intikal Raporu ' + tarih + (RAPOR.sayfa.length > 1 ? ' - ' + (i + 1) : '') + '.png', { type: 'image/png' })
  );
}
// Rapor sayfalarını çizer, önizlemeye koyar ve paylaşılacak dosyaları hazırlar (paylaşım dokunuşu beklemesin)
async function raporHazirla() {
  const no = ++RAPOR.no;
  raporBirak();
  $('raporYaz').disabled = true;
  $('raporPay').disabled = true;
  let S;
  try {
    if (!PTS || PTS.length < 2) throw new Error('güzergah yok');
    S = [raporCiz()].concat(raporNotSayfalari());
  } catch (e) {
    htmlYaz(
      $('raporIc'),
      '<div class="bos-durum">' +
        ik('rapor') +
        '<b>Rapor hazırlanamadı</b><span>Rapor, güzergah yüklenip intikal başladıktan sonra hazırlanır.</span></div>'
    );
    return;
  }
  const B = await Promise.all(S.map(cv => new Promise(r => cv.toBlob(r, 'image/png'))));
  if (no !== RAPOR.no) return;
  RAPOR.sayfa = B.filter(Boolean);
  RAPOR.url = RAPOR.sayfa.map(b => URL.createObjectURL(b));
  htmlYaz(
    $('raporIc'),
    RAPOR.url
      .map(
        (u, i) =>
          '<figure class="rapor-sayfa"><img src="' + u + '" alt="Rapor sayfası ' + (i + 1) + '" width="1240" height="1754"></figure>'
      )
      .join('') +
      '<p class="dipnot ortali">' +
      RAPOR.url.length +
      ' sayfa · Yazdır’dan PDF olarak da kaydedebilirsiniz.</p>'
  );
  $('raporYaz').disabled = false;
  const F = await raporDosyalar(S);
  if (no !== RAPOR.no) return;
  RAPOR.dosyalar = F;
  $('raporPay').disabled = false;
}
// Raporu paylaşır (PDF ya da sayfa görselleri); paylaşım yoksa dosyaları indirir
async function raporPaylas() {
  const F = RAPOR.dosyalar;
  if (!F || !F.length) {
    toast('Rapor hazırlanıyor, birazdan yeniden deneyin');
    return;
  }
  if (navigator.canShare && navigator.canShare({ files: F })) {
    try {
      await navigator.share({ files: F, title: 'İntikal Raporu' });
    } catch (e) {}
    return;
  }
  F.forEach(f => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
}
// Raporu yazdırır: her sayfa kâğıda tam sayfa çıkar (yazdırma penceresinden PDF olarak da kaydedilir; kütüphane gerekmez)
async function raporYazdir() {
  if (!RAPOR.url.length) return;
  let o = $('raporBaski');
  if (!o) {
    o = document.createElement('div');
    o.id = 'raporBaski';
    o.className = 'kagit rapor-baski';
    document.body.append(o);
  }
  o.innerHTML = RAPOR.url.map((u, i) => '<img src="' + u + '" alt="Rapor sayfası ' + (i + 1) + '">').join('');
  try {
    await Promise.all([...o.querySelectorAll('img')].map(im => im.decode()));
  } catch (_) {}
  document.body.classList.add('baskiModu');
  const bitir = () => {
    window.removeEventListener('afterprint', bitir);
    document.body.classList.remove('baskiModu');
    o.remove();
  };
  window.addEventListener('afterprint', bitir);
  window.print();
}
// İntikal raporu penceresi: sayfa önizlemesi, Yazdır ve Paylaş (sayfalar pencere açıldıktan sonra hazırlanır)
function raporAc() {
  menuKapat();
  const ov = pencereKur('ovRapor', {
    baslik: 'İntikal raporu',
    tur: 'tam',
    govde:
      '<div class="yigin ferah" id="raporIc"><div class="bos-durum"><span class="donen"></span><b>Rapor hazırlanıyor</b><span>Sayfalar birkaç saniye içinde görünür.</span></div></div>',
    alt:
      '<button type="button" class="dugme" id="raporYaz" disabled>' +
      ik('yazdir') +
      'Yazdır</button><button type="button" class="dugme ana" id="raporPay" disabled>' +
      ik('paylas') +
      'Paylaş</button>'
  });
  if (!RAPOR.bagli) {
    RAPOR.bagli = true;
    ov.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.id === 'raporYaz') raporYazdir();
      else if (b.id === 'raporPay') dugmeKilit(b, raporPaylas);
    });
    ov.addEventListener('pencere:kapandi', e => {
      if (e.target !== ov) return;
      RAPOR.no++;
      raporBirak();
    });
  }
  pencereAc(ov);
  setTimeout(raporHazirla, 60);
}
$('bRapor').onclick = raporAc;
