// ===== İntikal raporu =====
function raporVeri() {
  const n = N(),
    G = yon === 'G',
    st = EV.find(e => e.k === 0 && e.t === 'gec');
  const t0 = dtgCoz(G ? n.tG : n.tD) || (st && st.ts);
  const vr = EV.find(e => e.k === last() && e.t === 'var');
  const ml = EV.filter(e => e.t === 'mx').map(e => ({ yer: molaYerKisa(e), bas: e.ts, bit: e.bit }));
  IT.filter(it => !it.key && /molası verilmiştir/.test(it.txt) && !ml.some(m => Math.abs(m.bas - it.ts) < 120000)).forEach(it => {
    const s_ = IT.find(x => !x.key && /molas?ı? sona ermiştir/i.test(x.txt) && x.ts > it.ts);
    ml.push({
      yer: (/Saat \S+ (.+?) (yemek|ihtiyaç|İhtiyaç|mola)/.exec(it.txt) || /^(\S+ \([^)]+\))/.exec(it.txt) || [])[1] || 'Mola',
      bas: it.ts,
      bit: s_ ? s_.ts : null
    });
  });
  ml.sort((a, b) => a.bas - b.bas);
  izYukle();
  let izKm = 0;
  for (let i = 1; i < TR.l.length; i++) {
    const d = hav(TR.l[i - 1], TR.l[i]);
    if (d < 30000) izKm += d;
  }
  // GPS izinden duruşlar: 300 m içinde 8 dakikadan uzun kalınan yerler (mola tuşuna basılmasa da)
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
  const kayitsiz = dur.filter(x => !ml.some(m => m.bas < x.bit + 5 * 60000 && (m.bit || Date.now()) > x.bas - 5 * 60000));
  // hareket süresi: başlangıçtan bu yana geçen süre − (kayıtlı molalar ∪ GPS duruşları)
  const ara = ml
    .map(m => [m.bas, m.bit || Date.now()])
    .concat(dur.map(x => [x.bas, x.bit]))
    .sort((a, b) => a[0] - b[0]);
  let durT = 0,
    son = 0;
  for (const [a, b] of ara) {
    const a2 = Math.max(a, son);
    if (b > a2) durT += b - a2;
    son = Math.max(son, b);
  }
  const noktalar = ORD.map((pi, k) => {
    const bas = k === 0 && !!t0 && (!!st || gecilen.size > 0 || prog > 0);
    return { kod: kod(k), ad: ad(k), saat: bas ? hm(t0) : noktaSaati(k), gec: gecilen.has(k) || bas };
  });
  return { G, t0, vr: vr && vr.ts, ml, izKm, top: CUM[CUM.length - 1], noktalar, kal: kalanYol(CUM[CUM.length - 1]), kayitsiz, durT };
}
function sureYaz(ms) {
  const dk = Math.round(ms / 60000);
  return dk >= 60 ? Math.floor(dk / 60) + ' sa ' + (dk % 60) + ' dk' : dk + ' dk';
}
// rapor ve arşiv özeti aynı hesabı kullanır
function intikalOzet(v) {
  v = v || raporVeri();
  let sonO = 0;
  try {
    if (typeof arsivMi === 'function' && arsivMi())
      EV.forEach(e => {
        if (e.ts > sonO) sonO = e.ts;
      });
  } catch (_) {}
  const bit = v.vr || sonO || Date.now(),
    mt = v.ml.reduce((a, m) => a + ((m.bit || Date.now()) - m.bas), 0);
  let gk = 0;
  gecilen.forEach(k => {
    if (WPD[k] > gk) gk = WPD[k];
  });
  const gid = Math.max(prog > 1000 ? prog : v.izKm, gk);
  let oh = 0;
  /* çok günlü intikalde gece konaklamaları sürüşten sayılmaz: 3 saatten uzun olaysız aralar çıkarılır */
  let surus = 0;
  try {
    const ts = EV.filter(e => e.ts && (e.t === 'gec' || e.t === 'var'))
      .map(e => e.ts)
      .concat(v.t0 ? [v.t0] : [])
      .filter(t => t <= bit)
      .sort((a, b) => a - b);
    for (let i = 1; i < ts.length; i++) {
      const d = ts[i] - ts[i - 1];
      if (d < 3 * 3600e3) surus += d;
    }
  } catch (_) {}
  const cokGun = v.t0 && bit - v.t0 > 20 * 3600e3 && surus > 3600e3,
    net = cokGun ? Math.max(surus - mt, surus * 0.5) : bit - (v.t0 || bit) - Math.max(mt, v.durT);
  if (v.t0 && gid > 5000) {
    const x = Math.round(gid / 1000 / Math.max(0.1, net / 3600e3));
    if (x >= 5 && x <= 130) oh = x;
  }
  return { bit, sure: v.t0 ? bit - v.t0 : 0, mt, mlN: v.ml.length, gid, oh, surus: cokGun ? surus : 0 };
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
  g.fillStyle = '#0a111d';
  g.fillRect(0, 0, W, 170);
  g.fillStyle = '#fff';
  g.font = '800 46px ' + F;
  g.fillText('İNTİKAL RAPORU', 60, 80);
  g.fillStyle = '#9fc3d1';
  g.font = '600 26px ' + F;
  g.fillText([(CFG && CFG.u) || '', v.G ? 'Gidiş' : 'Dönüş', new Date().toLocaleDateString('tr-TR')].filter(Boolean).join(' · '), 60, 128);
  const hmG = t => {
    const d = new Date(t),
      b = new Date();
    return (
      hm(t) +
      (d.toDateString() === b.toDateString() ? '' : ' (' + d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' }) + ')')
    );
  };
  const sigdir = (t, w) => {
    if (g.measureText(t).width <= w) return t;
    while (t.length > 4 && g.measureText(t + '…').width > w) t = t.slice(0, -1);
    return t + '…';
  };
  g.fillStyle = '#12234b';
  g.font = '700 30px ' + F;
  let Y = 230;
  const sat = (a, b) => {
    g.fillStyle = '#4a5366';
    g.font = '600 26px ' + F;
    g.fillText(a, 60, Y);
    g.fillStyle = '#12234b';
    g.font = '700 28px ' + F;
    g.fillText(b, 420, Y);
    Y += 46;
  };
  const oz = intikalOzet(v),
    bit = oz.bit;
  sat('Kalkış', v.t0 ? hmG(v.t0) : '–');
  sat('Varış', v.vr ? hmG(v.vr) : 'Devam ediyor (rapor saati ' + hm(Date.now()) + ')');
  sat('Geçen süre', v.t0 ? sureYaz(bit - v.t0) : '–');
  const mt = oz.mt;
  sat('Mola', v.ml.length + ' mola · toplam ' + sureYaz(mt));
  if (v.kayitsiz.length)
    sat('Kayıtsız duruş', v.kayitsiz.length + ' duruş · toplam ' + sureYaz(v.kayitsiz.reduce((a, x) => a + x.bit - x.bas, 0)));
  const gid = oz.gid;
  sat('Gidilen yol', gid > 1000 ? Math.round(gid / 1000) + ' km' : '–');
  sat('Kalan yol', v.vr ? '–' : Math.round(v.kal / 1000) + ' km');
  if (oz.oh) sat('Ortalama hız (yolda)', oz.oh + ' km/sa');
  Y += 10;
  g.fillStyle = '#12234b';
  g.font = '800 30px ' + F;
  g.fillText('Kontrol noktaları', 60, Y);
  Y += 20;
  const rh = v.noktalar.length > 14 ? Math.max(30, Math.floor(620 / v.noktalar.length)) : 44,
    fs = rh < 40 ? 22 : 26;
  v.noktalar.forEach((p, i) => {
    const y = Y + 28 + i * rh;
    g.fillStyle = i % 2 ? '#f3f5f9' : '#fff';
    g.fillRect(60, y - rh + 14, W - 120, rh);
    g.fillStyle = p.gec ? '#1e8a42' : '#8a93a6';
    g.beginPath();
    g.arc(84, y - 8, rh < 40 ? 7 : 9, 0, 7);
    g.fill();
    g.fillStyle = '#12234b';
    g.font = '700 ' + fs + 'px ' + F;
    g.fillText(p.kod, 108, y);
    g.font = '600 ' + fs + 'px ' + F;
    g.fillText(sigdir(p.ad, W - 460), 260, y);
    g.textAlign = 'right';
    g.fillStyle = p.gec ? '#1e8a42' : '#8a93a6';
    g.fillText(p.gec ? p.saat || '✓' : '—', W - 80, y);
    g.textAlign = 'left';
  });
  Y += 28 + v.noktalar.length * rh + 20;
  if (v.ml.length) {
    g.fillStyle = '#12234b';
    g.font = '800 30px ' + F;
    g.fillText('Molalar', 60, Y);
    Y += 44;
    v.ml.forEach((m, i) => {
      g.font = '600 26px ' + F;
      g.fillStyle = '#4a5366';
      const zs = hm(m.bas) + ' – ' + (m.bit ? hm(m.bit) : 'devam ediyor') + (m.bit ? '  (' + sureYaz(m.bit - m.bas) + ')' : '');
      g.fillText(sigdir(i + 1 + '. ' + m.yer, W - 140 - g.measureText(': ' + zs).width) + ': ' + zs, 60, Y);
      Y += 40;
    });
    Y += 10;
  }
  if (v.kayitsiz.length) {
    g.fillStyle = '#8a5a00';
    g.font = '800 28px ' + F;
    g.fillText('Mola kaydı olmayan duruşlar (GPS)', 60, Y);
    Y += 40;
    v.kayitsiz.forEach(x => {
      g.font = '600 25px ' + F;
      g.fillStyle = '#4a5366';
      g.fillText(hm(x.bas) + ' – ' + hm(x.bit) + '  (' + sureYaz(x.bit - x.bas) + ')', 60, Y);
      Y += 38;
    });
    Y += 10;
  }
  // güzergah çizimi
  const mx = 60,
    my = Y,
    mw = W - 120,
    mh = H - Y - 90;
  if (mh > 200 && (R.length || TR.l.length)) {
    g.fillStyle = '#eef1f6';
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
    cz(R, '#c9ced8', 6);
    const i0 = idxAt(prog);
    cz(R.slice(0, i0 + 1), '#7fc99a', 6);
    if (TR.l.length > 1) cz(TR.l, '#1e8a42', 5);
    const etk = [];
    ORD.forEach((pi, k) => {
      const [x, y] = pr(pointAt(WPD[k]));
      g.fillStyle = gecilen.has(k) || (v.noktalar[k] && v.noktalar[k].gec) ? '#1e8a42' : '#fff';
      g.strokeStyle = '#12234b';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, 9, 0, 7);
      g.fill();
      g.stroke();
      if (etk.some(([a, b]) => Math.abs(a - x) < 110 && Math.abs(b - y) < 26)) return;
      etk.push([x, y]);
      g.fillStyle = '#12234b';
      g.font = '700 20px ' + F;
      const et = ad(k),
        ew = g.measureText(et).width,
        tas = x + 12 + ew > mx + mw - 6;
      g.fillText(et, tas ? mx + mw - 6 - ew : x + 12, tas ? y + 32 : y - 10);
    });
  }
  g.fillStyle = '#8a93a6';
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
    g.fillStyle = '#0a111d';
    g.fillRect(0, 0, W, 150);
    g.fillStyle = '#fff';
    g.font = '800 40px ' + F;
    g.fillText('BİLGİ NOTU (SON HÂLİ)', 60, 75);
    g.fillStyle = '#9fc3d1';
    g.font = '600 24px ' + F;
    g.fillText(
      'Rapor saati ' +
        hm(Date.now()) +
        ' · ' +
        new Date().toLocaleDateString('tr-TR') +
        (sat.length > kap ? ' · sayfa ' + (i / kap + 1) + '/' + Math.ceil(sat.length / kap) : ''),
      60,
      118
    );
    g.fillStyle = '#12234b';
    sat.slice(i, i + kap).forEach((l, j) => {
      const kalin =
        /^(Komutanım,|OLAY;|OLAY YERİ;|OLAY ÖZETİ;|Konvoy Beyanı;|Hava Durumu;|Konvoy Komutanı;|Araç Komutanı;|\d+'\S+ Araç Komutanı;|Arz ederim\.)/.test(
          l
        );
      g.font = (kalin ? '800 ' : '500 ') + '25px ' + F;
      g.fillText(l, 70, ust + j * satH);
    });
    g.fillStyle = '#8a93a6';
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
    if (!PTS || PTS.length < 2) throw new Error('güzergâh yok');
    S = [raporCiz()].concat(raporNotSayfalari());
  } catch (e) {
    htmlYaz(
      $('raporIc'),
      '<div class="bos-durum">' +
        ik('rapor') +
        '<b>Rapor hazırlanamadı</b><span>Rapor, güzergâh yüklenip intikal başladıktan sonra hazırlanır.</span></div>'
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
