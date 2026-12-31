// ===== İntikal raporu =====
/* Takibi yolda durdurulmuş, canlı yayını da olmayan intikalin bilinen son anı; sürüyorsa, bittiyse ya da başlamadıysa 0. v258'de
   durdurulan intikalin süresi işlemeye devam ediyor, 5 saat sonra "Tahmini varış 13.49" yazıyordu */
function durduT() {
  if (watchId != null || (konvoyCanli() && !takipDurdu()) || !gecilen.size || nbBitti()) return 0;
  const p = TR.l[TR.l.length - 1];
  return Math.max(nbSonOlay(EV), lastFixT || 0, (p && p[2]) || 0);
}
function raporVeri() {
  const n = N(),
    G = yon === 'G',
    st = hareketK();
  // hareket saati kayıttandır; notta elle yazılan "olay tarihi" yalnız kayıt yoksa (v259: rapor, yazılan tarihe göre süre ve hız veriyordu)
  const t0 = (st && st.ts) || dtgCoz(G ? n.tG : n.tD);
  const vr = varisAni();
  /* intikalin sonu: varış; varışı yazılmadan bitende son olay, durdurulanda ve izlenen konvoydan konum gelmeyince son konum (v259: konum
     kesikken ortalama hız dakika dakika düşüyordu), sürende şimdi (açık kalan mola oraya dek sayılır) */
  const son_ = arsivMi() ? sonOlay() : durduT() || (yayinKesik() ? CS.taban.t : 0),
    bitis = vr || son_ || Date.now();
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
    const bas = k === 0 && !!t0 && (!!st || gecilen.size > 0 || prog > yakinM()),
      an = bas ? t0 : noktaAni(k),
      saat = an ? saatTarih(an, once == null ? an : once) : '';
    if (an && cok) once = an;
    // varış "geçilen" sayılmaz, olayı vardır: raporda "—" görünüyordu (v259)
    return { kod: kod(k), ad: ad(k), saat, gec: gecilen.has(k) || bas || (k === last() && !!vr) };
  });
  return { G, t0, vr, bitis, ml, izKm, top: CUM[CUM.length - 1], noktalar, kal: kalanYol(CUM[CUM.length - 1]), ara };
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
// Belge sayfasının başlığı: lacivert zemin, eş yükselti çizgileri, altında altın çizgi (rapor ve ek sayfaları)
function raporBaslik(g, W, h, bas, alt, F) {
  const z = g.createLinearGradient(0, 0, W, h);
  z.addColorStop(0, '#0e1d38');
  z.addColorStop(1, '#234675');
  g.fillStyle = z;
  g.fillRect(0, 0, W, h);
  tvKontur(g, 0, 0, W, h, '#f3dda0', 0.16);
  g.fillStyle = '#dcb964';
  g.fillRect(0, h, W, 5);
  g.fillStyle = '#fdf6e0';
  g.font = '800 44px ' + F;
  g.fillText(bas, 60, h / 2 - 6);
  tvYaz(g, alt, 60, h / 2 + 40, { b: 25, k: 600, r: '#e0cf9f', w: W - 120, en: 18 });
}
// Raporun özet sayfaları (kâğıdı: 201). alt: haritanın altlığı (201 belgeAltlik); dönen dizinin F'si o haritanın çerçevesidir
function raporCiz(alt) {
  const v = raporVeri(),
    oz = intikalOzet(v),
    bit = oz.bit,
    durdu = durduT(),
    yol = ROUTE.src === 'yol', // yolu bilinmeyen güzergahın (noktalar arası düz çizgi) uzunluğu yazılmaz
    kal = yol || uzakKalanVar() || KC.d != null ? Math.round(v.kal / 1000) + ' km' : '–',
    cok = v.t0 && gunFarki(bit, v.t0), // geceyi yolda geçiren intikalde bütün saatler tarihiyle
    tarihli = t => saatTarih(t, cok ? 0 : Date.now()),
    b = belgeKur(
      'İNTİKAL RAPORU',
      [(CFG && CFG.u) || '', v.G ? 'Gidiş' : 'Dönüş', v.t0 ? gunAraligi(v.t0, bit) : gunUzun(Date.now())].filter(Boolean).join(' · '),
      PTS.length ? intikalUclar(ORD.map(i => PTS[i])).join(' → ') : ''
    ),
    { M } = BLG,
    { GEN, SON } = b;
  b.kutular([
    ['Gidilen yol', oz.gid > 1000 ? Math.round(oz.gid / 1000) + ' km' : '–'],
    ['Geçen süre', v.t0 ? sureYaz(oz.sure) : '–'],
    ['Kalkış', v.t0 ? tarihli(v.t0) : '–'],
    v.vr || arsivMi() ? ['Varış', v.vr ? tarihli(v.vr) : '–'] : ['Kalan yol', kal]
  ]);
  b.bilgi([
    [
      'Durum',
      v.vr || arsivMi()
        ? ''
        : !v.t0
          ? 'Hareket edilmedi'
          : durdu
            ? (CS.izle && !CS.uzakSon ? 'Konum gelmiyor' : 'Takip durduruldu') + ' (son konum ' + tarihli(durdu) + ')'
            : 'Devam ediyor (rapor saati ' + hm(Date.now()) + ')'
    ],
    ['Yolda geçen süre', oz.surus ? sureYaz(oz.surus) : ''],
    ['Mola', oz.mlN ? oz.mlN + ' mola · toplam ' + sureYaz(oz.mt) : 'Yok'],
    ['Konaklama', oz.knN ? (oz.knN > 1 ? oz.knN + ' konaklama · toplam ' : oz.KL[0].yer + ' · ') + sureYaz(oz.kt) : ''],
    ...syRapor(), // planlanandan başka yoldan gidildiyse iki yolun uzunluğu ve farkı (393)
    ['Ortalama hız', oz.oh ? oz.oh + ' km/sa (molalar sayılmadan)' : '']
  ]);
  if (!yol && PTS.length > 1) b.yolYok('Yol hesaplanamadı: noktaların uzaklığı yazılmadı.');
  const n = v.noktalar.length;
  b.tablo(
    [
      ['Nokta', 112],
      ['Yer', 540],
      ['Toplam km', 220, 1],
      ['Geçiş', 248, 1]
    ],
    v.noktalar.map((p, k) => ({
      H: [
        [p.kod, { k: 800, r: p.gec ? '#1f7a4c' : BLG.soluk }],
        [p.ad, { k: 700 }],
        [yol ? ondalik(Math.round(WPD[k] / 100) / 10) : ''],
        [p.gec ? p.saat || '✓' : '—', { k: 800, r: p.gec ? '#1f7a4c' : BLG.soluk }]
      ]
    })),
    n > 24 ? 34 : n > 10 ? 40 : 46
  );
  if (v.ml.length) {
    b.yer(156);
    b.bolum(!oz.knN ? 'Molalar' : oz.mlN ? 'Molalar ve konaklama' : 'Konaklama');
    b.tablo(
      [
        ['Sıra', 112],
        ['Yer', 540],
        ['Saat', 300, 1],
        ['Süre', 168, 1]
      ],
      v.ml.map((m, i) => ({
        H: [
          [i + 1 + '.'],
          [m.yer + (m.kon && oz.mlN ? ' (konaklama)' : ''), { k: 700 }],
          [saatTarih(m.bas, v.t0 || m.bas) + ' – ' + (m.bit ? saatTarih(m.bit, m.bas) : 'devam ediyor')],
          [m.bit ? sureYaz(saatFark(m.bas, m.bit)) : '', { k: 800 }]
        ]
      })),
      40
    );
  }
  if (R.length) {
    b.yer(330);
    b.harita(M, b.Y, GEN, SON - b.Y, alt, 0, arsivMi());
  }
  return b.bitir('Rapor saati ' + hm(Date.now()));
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
    g.fillStyle = '#121c2e';
    sat.slice(i, i + kap).forEach((l, j) => {
      const kalin =
        /^(Komutanım,|OLAY;|OLAY YERİ;|OLAY ÖZETİ;|Konvoy Beyanı;|Hava Durumu;|Konvoy Komutanı;|Araç Komutanı;|\d+'\S+ Araç Komutanı;|Arz ederim\.)/.test(
          l
        );
      g.font = (kalin ? '800 ' : '500 ') + '25px ' + F;
      g.fillText(l, 70, ust + j * satH);
    });
    g.fillStyle = '#7d8899';
    g.font = '500 20px ' + F;
    g.fillText('HİSAR – Yapay Zekâ Destekli İntikal Takip Sistemi', 60, H - 50);
    sayfalar.push(cv);
  }
  return sayfalar;
}
// Rapor penceresinin durumu: sayfa görselleri, ekrandaki adresleri, paylaşılacak dosyalar; cizelge: yola çıkılmadı, çizelge hazırlanıyor (202);
// imza: ekrandaki çizelgenin dayandığı güzergah ve not (202 cizelgeImza)
const RAPOR = { no: 0, sayfa: [], url: [], dosyalar: null, bagli: false, cizelge: false, imza: '', z: 0 },
  raporAdi = () => (RAPOR.cizelge ? 'İntikal çizelgesi' : 'İntikal raporu');
// Önceki raporun ekrandaki adreslerini ve yazdırma alanını bırakır
function raporBirak() {
  RAPOR.url.forEach(u => URL.revokeObjectURL(u));
  RAPOR.url = [];
  RAPOR.sayfa = [];
  RAPOR.dosyalar = null;
  RAPOR.imza = '';
  clearTimeout(RAPOR.z);
  RAPOR.z = 0;
  const o = $('raporBaski');
  if (o) o.remove();
  document.body.classList.remove('baskiModu');
}
// Paylaşılacak dosyalar: PDF (A4; kütüphane yüklenebildiyse), yoksa her sayfa ayrı PNG
async function raporDosyalar(S) {
  const ad_ = (RAPOR.cizelge ? 'Intikal Cizelgesi ' : 'Intikal Raporu ') + new Date().toLocaleDateString('tr-TR').replace(/\./g, '-');
  try {
    await jsPdfYukle();
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    S.forEach((c, i) => {
      if (i) pdf.addPage('a4', 'portrait');
      pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    });
    return [new File([pdf.output('blob')], ad_ + '.pdf', { type: 'application/pdf' })];
  } catch (e) {}
  return RAPOR.sayfa.map((b, i) => new File([b], ad_ + (RAPOR.sayfa.length > 1 ? ' - ' + (i + 1) : '') + '.png', { type: 'image/png' }));
}
// Sayfaları önizlemeye koyar; dokunulan sayfa tam ekranda açılır (600 fotoBak)
async function raporGoster(S, no) {
  const B = (await Promise.all(S.map(cv => new Promise(r => cv.toBlob(r, 'image/png'))))).filter(Boolean),
    U = no === RAPOR.no ? B.map(b => URL.createObjectURL(b)) : [];
  // haritası gelen sayfa eskisinin yerine çözülmüş olarak konur: önizleme bir an boş kalmasın
  await Promise.all(
    U.map(u => {
      const im = new Image();
      im.src = u;
      return im.decode().catch(() => 0);
    })
  );
  if (no !== RAPOR.no) return U.forEach(u => URL.revokeObjectURL(u));
  const eski = RAPOR.url,
    ad_ = RAPOR.cizelge ? 'Çizelge' : 'Rapor';
  RAPOR.sayfa = B;
  RAPOR.url = U;
  // büyütülmüş sayfa açıksa (600) yenisi onun yerine gelir: eski adresi birazdan kapanır
  const bu = FB.src ? eski.indexOf(FB.src) : -1;
  if (bu >= 0 && U.length) $('fbImg').src = FB.src = U[Math.min(bu, U.length - 1)];
  htmlYaz(
    $('raporIc'),
    U.map(
      (u, i) =>
        '<figure class="rapor-sayfa"><img data-foto="" data-baslik="' +
        ad_ +
        '" src="' +
        u +
        '" alt="' +
        ad_ +
        ' sayfası ' +
        (i + 1) +
        '" width="1240" height="1754"></figure>'
    ).join('') +
      '<p class="dipnot ortali">' +
      (U.length > 1 ? U.length + ' sayfa · ' : '') +
      'Sayfayı büyütmek için dokunun.</p>'
  );
  eski.forEach(u => URL.revokeObjectURL(u));
}
// Güzergahın hesaplanan yolu en çok 12 saniye beklenir; surer(): belge hâlâ hazırlanıyor
async function raporYolBekle(surer) {
  for (let i = 0; i < 60 && rotaBekler() && surer(); i++) await new Promise(r => setTimeout(r, 200));
}
/* Sayfaları çizer, önizlemeye koyar ve paylaşılacak dosyaları hazırlar (paylaşım dokunuşu beklemesin). Sayfa haritasıyla ancak birkaç saniye
   sonra hazır olur: önce haritasız çizimi görünür, harita gelince yerine konur; düğmeler ondan sonra açılır.
   ilk: pencere yeni açıldı (öbürü: açık çizelgenin güzergahı değişti, 202 cizelgeTazele; yenisi gelene dek eskisi ekranda kalır) */
async function raporHazirla(ilk) {
  const no = ++RAPOR.no,
    surer = () => no === RAPOR.no;
  RAPOR.dosyalar = null;
  RAPOR.imza = '';
  $('raporYaz').disabled = true;
  $('raporPay').disabled = true;
  let S, ciz;
  try {
    // yola çıkmadan: güzergahın son hâli. Konvoy bu arada yola çıktıysa çizelge değil rapor açılır
    if (ilk && (RAPOR.cizelge || PTS.length < 2)) {
      await cizelgeTaze();
      if (!surer()) return;
      RAPOR.cizelge = cizelgeMi();
      pencereKur('ovRapor', { baslik: raporAdi() });
    }
    if (PTS.length < 2) throw new Error('güzergah yok');
    if (RAPOR.cizelge) {
      const v = await cizelgeSon(surer);
      if (!v) return;
      ciz = alt => cizelgeCiz(v, alt);
    } else {
      await raporYolBekle(surer);
      if (!surer()) return;
      const ek = raporNotSayfalari();
      ciz = alt => {
        const L = raporCiz(alt);
        return Object.assign(L.concat(ek), { F: L.F });
      };
    }
    S = ciz(null);
  } catch (e) {
    if (!surer()) return;
    raporBirak();
    htmlYaz(
      $('raporIc'),
      '<div class="bos-durum">' +
        ik('rapor') +
        (PTS.length < 2
          ? '<b>Güzergah yok</b><span>Güzergah kurulunca yola çıkmadan önce intikal çizelgesi, yolda ve varınca intikal raporu burada hazırlanır.</span></div>'
          : '<b>Sayfa hazırlanamadı</b><span>Kapatıp yeniden açın.</span></div>')
    );
    return;
  }
  await raporGoster(S, no);
  // rapor haritası inene dek değiştiyse (yeni satır haritayı küçülttü) altlık yeni boyuyla bir kez daha istenir
  for (let i = 0; i < 2 && surer(); i++) {
    const alt = await belgeAltlik(S.F);
    if (!alt || !surer()) break;
    let Y = null;
    try {
      Y = ciz(alt);
    } catch (_) {} // tuval açılamadı (bellek): haritasız sayfa kalır, düğmeler yine açılır
    tuvalBirak([alt.cv]);
    if (!Y) break;
    await raporGoster(Y, no);
    tuvalBirak(S.filter(c => !Y.includes(c)));
    S = Y;
    if (S.F === alt.F) break;
  }
  if (surer()) $('raporYaz').disabled = false;
  const F = surer() && (await raporDosyalar(S));
  tuvalBirak(S);
  if (!surer()) return;
  RAPOR.dosyalar = F;
  $('raporPay').disabled = false;
}
// Raporu paylaşır (PDF ya da sayfa görselleri); paylaşım yoksa dosyaları indirir
async function raporPaylas() {
  const F = RAPOR.dosyalar;
  if (!F || !F.length) {
    toast('Hazırlanıyor, birazdan yeniden deneyin');
    return;
  }
  if (navigator.canShare && navigator.canShare({ files: F })) {
    try {
      await navigator.share({ files: F, title: RAPOR.cizelge ? 'İntikal Çizelgesi' : 'İntikal Raporu' });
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
  o.innerHTML = RAPOR.url.map((u, i) => '<img src="' + u + '" alt="Sayfa ' + (i + 1) + '">').join('');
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
// İntikal raporu penceresi (yola çıkmadan önce intikal çizelgesi, 202): sayfa önizlemesi, Yazdır ve Paylaş; sayfalar pencere açılınca hazırlanır
function raporAc() {
  menuKapat();
  RAPOR.cizelge = cizelgeMi();
  const ov = pencereKur('ovRapor', {
    baslik: raporAdi(),
    tur: 'tam',
    govde:
      '<div class="yigin ferah" id="raporIc"><div class="bos-durum"><span class="donen"></span><b>Hazırlanıyor</b><span>Sayfa birkaç saniye içinde görünür.</span></div></div>',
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
  setTimeout(raporHazirla, 60, 1);
}
$('bRapor').onclick = raporAc;
