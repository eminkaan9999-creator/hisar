/* ===== İntikal kartı (paylaşım görseli) ===== */
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect)
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
function kartResim(src) {
  return new Promise(r => {
    const i = new Image();
    i.onload = () => r(i);
    i.onerror = () => r(null);
    i.src = src;
  });
}
async function intikalKartiCiz() {
  const W = 1080,
    H = 1920,
    cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const F = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Inter",sans-serif';
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0f2418');
  bg.addColorStop(0.45, '#183a29');
  bg.addColorStop(1, '#080c07');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  /* topoğrafik çizgiler */
  for (let k = 0; k < 5; k++) tvKontur(g, 0, k * 459, W, 459, '#f3dda0', 0.1, k % 2);
  const rg = g.createRadialGradient(W / 2, 880, 40, W / 2, 880, 620);
  rg.addColorStop(0, 'rgba(220,185,100,.16)');
  rg.addColorStop(1, 'rgba(220,185,100,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, W, H);
  /* başlık */
  const [l1, l2] = await Promise.all([kartResim('a-tugay.webp'), kartResim('a-hisar.webp')]);
  const ls = 150,
    ly = 96;
  if (l1) g.drawImage(l1, W / 2 - ls - 34, ly, ls, ls);
  if (l2) g.drawImage(l2, W / 2 + 34, ly, ls, ls);
  g.strokeStyle = 'rgba(224,189,110,.75)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(W / 2, ly + 12);
  g.lineTo(W / 2, ly + ls - 12);
  g.stroke();
  g.textAlign = 'center';
  const tg = g.createLinearGradient(0, 330, 0, 410);
  tg.addColorStop(0, '#fdf6e0');
  tg.addColorStop(1, '#dcb964');
  g.fillStyle = tg;
  g.font = '800 92px ' + F;
  g.fillText('HİSAR İNTİKAL', W / 2, 400);
  g.fillStyle = '#cfcdb9';
  g.font = '700 27px ' + F;
  g.fillText('Y A P A Y   Z E K Â   D E S T E K L İ   İ N T İ K A L   T A K İ P', W / 2, 452);
  let bitti = false;
  try {
    bitti = arsivMi() || EV.some(e => e.k === last() && e.t === 'var');
  } catch (_) {}
  const pill = bitti
    ? '✓  İNTİKAL TAMAMLANDI'
    : !gecilen.size
      ? '●  HAREKETE HAZIR'
      : durduT()
        ? CS.izle && !CS.uzakSon
          ? '■  KONUM GELMİYOR'
          : '■  TAKİP DURDURULDU'
        : konakUykusu()
          ? '●  KONAKLAMADA'
          : '●  İNTİKAL DEVAM EDİYOR';
  g.font = '800 30px ' + F;
  const pw = g.measureText(pill).width + 64;
  g.fillStyle = bitti ? 'rgba(70,181,128,.18)' : 'rgba(224,189,110,.14)';
  g.strokeStyle = bitti ? 'rgba(111,214,163,.7)' : 'rgba(224,189,110,.7)';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(W / 2 - pw / 2, 490, pw, 60, 30);
  g.fill();
  g.stroke();
  g.fillStyle = bitti ? '#b9f2d3' : '#ecd291';
  g.fillText(pill, W / 2, 531);
  /* rota */
  const bx = 110,
    by = 610,
    bw = 860,
    bh = 600;
  if (R.length > 1) {
    const st = Math.max(1, Math.floor(R.length / 700)),
      P = R.filter((_, i) => i % st === 0).concat([R[R.length - 1]]);
    let a = 90,
      b = -90,
      c = 180,
      d = -180;
    P.forEach(p => {
      a = Math.min(a, p[0]);
      b = Math.max(b, p[0]);
      c = Math.min(c, p[1]);
      d = Math.max(d, p[1]);
    });
    const kx = Math.cos((((a + b) / 2) * Math.PI) / 180),
      sw = Math.max(1e-6, (d - c) * kx),
      sh = Math.max(1e-6, b - a),
      sc = Math.min(bw / sw, bh / sh),
      ox = bx + (bw - sw * sc) / 2,
      oy = by + (bh - sh * sc) / 2;
    const xy = p => [ox + (p[1] - c) * kx * sc, oy + (b - p[0]) * sc];
    const yol = pts => {
      g.beginPath();
      pts.forEach((p, i) => {
        const q = xy(p);
        i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
      });
    };
    g.lineJoin = 'round';
    g.lineCap = 'round';
    yol(P);
    g.strokeStyle = 'rgba(255,255,255,.12)';
    g.lineWidth = 12;
    g.stroke();
    const tot = CUM[CUM.length - 1] || 1,
      pr = bitti ? tot : Math.min(tot, prog || 0);
    const Pg = P.filter((p, i) => {
      const j = Math.min(R.length - 1, i * st);
      return (CUM[j] || 0) <= pr;
    });
    if (Pg.length > 1) {
      const q0 = xy(Pg[0]),
        q1 = xy(Pg[Pg.length - 1]),
        gr = g.createLinearGradient(q0[0], q0[1], q1[0], q1[1]);
      gr.addColorStop(0, '#46b580');
      gr.addColorStop(1, '#ecd291');
      g.save();
      g.shadowColor = 'rgba(224,189,110,.7)';
      g.shadowBlur = 34;
      yol(Pg);
      g.strokeStyle = gr;
      g.lineWidth = 11;
      g.stroke();
      g.restore();
      yol(Pg);
      g.strokeStyle = 'rgba(255,255,255,.55)';
      g.lineWidth = 3;
      g.stroke();
    }
    for (let k = 1; k < last(); k++) {
      try {
        const q = xy(noktaYeri(k)),
          ok = gecilen.has(k) || bitti;
        g.beginPath();
        g.arc(q[0], q[1], 9, 0, 7);
        g.fillStyle = ok ? '#dcb964' : '#10190f';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = ok ? '#fdf6e0' : 'rgba(255,255,255,.45)';
        g.stroke();
      } catch (_) {}
    }
    const uc = (p, renk, r) => {
      const q = xy(p);
      g.save();
      g.shadowColor = renk;
      g.shadowBlur = 30;
      g.beginPath();
      g.arc(q[0], q[1], r, 0, 7);
      g.fillStyle = renk;
      g.fill();
      g.restore();
      g.beginPath();
      g.arc(q[0], q[1], r + 7, 0, 7);
      g.strokeStyle = renk;
      g.globalAlpha = 0.5;
      g.lineWidth = 3;
      g.stroke();
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(q[0], q[1], r * 0.45, 0, 7);
      g.fillStyle = '#fff';
      g.fill();
      return q;
    };
    const q0 = uc(R[0], '#6fd6a3', 15),
      q1 = uc(R[R.length - 1], '#e0bd6e', 17);
    g.font = '700 26px ' + F;
    g.fillStyle = '#ddd9c6';
    const et = (q, t, alt) => {
      g.textAlign = q[0] < W / 2 ? 'left' : 'right';
      g.fillText(t, q[0] + (q[0] < W / 2 ? -14 : 14), q[1] + (alt ? 52 : -30));
    };
    try {
      et(q0, ad(0), q0[1] < q1[1]);
      et(q1, ad(last()), q1[1] <= q0[1]);
    } catch (_) {}
    g.textAlign = 'center';
  }
  /* rota başlığı */
  let bas;
  try {
    bas = ad(0) + '  →  ' + ad(last());
  } catch (_) {
    bas = 'İntikal';
  }
  let fs = 54;
  g.font = '800 ' + fs + 'px ' + F;
  while (g.measureText(bas).width > W - 140 && fs > 30) {
    fs -= 2;
    g.font = '800 ' + fs + 'px ' + F;
  }
  g.fillStyle = '#ffffff';
  g.fillText(bas, W / 2, 1300);
  let z = {};
  try {
    z = intikalOzet();
  } catch (_) {}
  const t0 = z.sure > 0 ? z.bit - z.sure : Date.now();
  g.fillStyle = '#b3b6a2';
  g.font = '600 28px ' + F;
  g.fillText(gunAraligi(t0, z.sure > 0 ? z.bit : 0) + '  ·  ' + (yon === 'G' ? 'Gidiş' : 'Dönüş'), W / 2, 1350);
  /* istatistikler */
  const tot = CUM[CUM.length - 1] || 0,
    km = z.gid > 1000 ? Math.round(z.gid / 1000) : Math.round(tot / 1000);
  const sY = ms => {
    const d = Math.round(ms / 60000);
    return d >= 1440
      ? Math.floor(d / 1440) + ' g ' + Math.floor((d % 1440) / 60) + ' sa'
      : d >= 60
        ? Math.floor(d / 60) + ' sa ' + (d % 60) + ' dk'
        : d + ' dk';
  };
  let arac = 1;
  try {
    // notla ve görselle aynı araçlar: katılıp sonradan ayrılan da sayılır (060 nbKatilan)
    arac = Math.max(
      1,
      konvoyAraclari().length,
      nbKomutanlar(nbV()).filter((a, i) => (i ? !nbBosMu(a) : a.plaka || a.kom || nbKatilan().length)).length
    );
  } catch (_) {}
  const K = [
    [km.toLocaleString('tr-TR'), 'km', 'TOPLAM YOL'],
    z.surus ? [sY(z.surus), '', 'SÜRÜŞ SÜRESİ'] : [z.sure > 0 ? sY(z.sure) : '–', '', 'SÜRE'],
    [z.oh ? String(z.oh) : '–', z.oh ? 'km/sa' : '', 'ORT. HIZ'],
    [String(bitti ? WPD.length : gecilen.size), '/ ' + WPD.length, 'KONTROL NOKTASI'],
    [String(arac), '', 'ARAÇ'],
    z.knN && z.mlN
      ? [z.mlN + ' + ' + z.knN, '', 'MOLA + KONAKLAMA']
      : z.knN
        ? [String(z.knN), '', 'KONAKLAMA']
        : [String(z.mlN || 0), '', 'MOLA']
  ];
  const cw = 300,
    ch = 176,
    gx = (W - 3 * cw - 2 * 24) / 2;
  K.forEach((k, i) => {
    const x = gx + (i % 3) * (cw + 24),
      y = 1410 + Math.floor(i / 3) * (ch + 24);
    g.fillStyle = 'rgba(255,255,255,.045)';
    g.strokeStyle = 'rgba(224,189,110,.2)';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(x, y, cw, ch, 24);
    g.fill();
    g.stroke();
    g.fillStyle = '#dcb964';
    g.fillRect(x + cw / 2 - 22, y + 18, 44, 4);
    let f2 = 60;
    // değer + birim genişliği, çizimdeki yazı tipleriyle ölçülür (önceden küçülen boy ölçüme yansımıyordu: "SÜRE" sola kayıyordu)
    const vw = () => {
      g.font = '800 ' + f2 + 'px ' + F;
      let w = g.measureText(k[0]).width;
      if (k[1]) {
        g.font = '700 ' + Math.round(f2 * 0.45) + 'px ' + F;
        w += 12 + g.measureText(k[1]).width;
      }
      return w;
    };
    let tw = vw();
    while (tw > cw - 30 && f2 > 34) {
      f2 -= 4;
      tw = vw();
    }
    g.font = '800 ' + f2 + 'px ' + F;
    const vx = x + cw / 2 - tw / 2;
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.fillText(k[0], vx, y + 102);
    if (k[1]) {
      const w0 = g.measureText(k[0]).width;
      g.font = '700 ' + Math.round(f2 * 0.45) + 'px ' + F;
      g.fillStyle = '#b9b9a6';
      g.fillText(k[1], vx + w0 + 12, y + 102);
    }
    g.textAlign = 'center';
    g.fillStyle = '#a1a591';
    g.font = '700 22px ' + F;
    g.fillText(k[2], x + cw / 2, y + 146);
  });
  /* imza */
  g.strokeStyle = 'rgba(255,255,255,.08)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(140, 1810);
  g.lineTo(W - 140, 1810);
  g.stroke();
  g.fillStyle = '#e0bd6e';
  g.font = '800 30px ' + F;
  g.fillText('HİSAR İntikal', W / 2, 1858);
  g.fillStyle = '#8a8e7b';
  g.font = '600 22px ' + F;
  g.fillText(String((CFG && CFG.u) || 'Emniyetli intikal · Tam kontrol').slice(0, 70), W / 2, 1894);
  return cv;
}
// İntikal kartı penceresinin durumu: ekrandaki adres ve paylaşılacak dosya
const KART = { url: '', dosya: null, no: 0, bagli: false };
// Kartı indirir (paylaşım yoksa)
function kartIndir() {
  if (!KART.dosya) return;
  const a = document.createElement('a');
  a.href = KART.url;
  a.download = KART.dosya.name;
  a.click();
}
// Kartı paylaşır; paylaşım yoksa indirir
async function kartPaylas() {
  const f = KART.dosya;
  if (!f) return;
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try {
      await navigator.share({ files: [f], title: 'HİSAR İntikal' });
    } catch (_) {}
  } else kartIndir();
}
// İntikal kartı penceresi: kart pencere açıldıktan sonra çizilir; Paylaş ve İndir
async function intikalKartiAc() {
  menuKapat();
  if (!R.length) {
    toast('Önce bir güzergah yükleyin');
    return;
  }
  const no = ++KART.no;
  const ov = pencereKur('kartOv', {
    baslik: 'İntikal kartı',
    tur: 'tam',
    govde:
      '<div class="bos-durum" id="kartBek"><span class="donen"></span><b>Kart hazırlanıyor</b></div><img class="kart-gorsel" id="kartImg" alt="İntikal kartı" width="1080" height="1920" hidden>',
    alt:
      '<button type="button" class="dugme" id="kartInd" disabled>' +
      ik('indir') +
      'İndir</button><button type="button" class="dugme ana" id="kartPay" disabled>' +
      ik('paylas') +
      'Paylaş</button>'
  });
  if (!KART.bagli) {
    KART.bagli = true;
    ov.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.id === 'kartInd') kartIndir();
      else if (b.id === 'kartPay') dugmeKilit(b, kartPaylas);
    });
    ov.addEventListener('pencere:kapandi', e => {
      if (e.target !== ov) return;
      KART.no++;
      if (KART.url) URL.revokeObjectURL(KART.url);
      KART.url = '';
      KART.dosya = null;
    });
  }
  pencereAc(ov);
  let cv;
  try {
    cv = await intikalKartiCiz();
  } catch (e) {
    htmlYaz($('kartBek'), ik('hata') + '<b>Kart hazırlanamadı</b><span>Biraz sonra yeniden deneyin.</span>');
    return;
  }
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  if (no !== KART.no || !blob) return;
  if (KART.url) URL.revokeObjectURL(KART.url);
  KART.url = URL.createObjectURL(blob);
  KART.dosya = new File([blob], 'HISAR-Intikal-Karti-' + new Date().toLocaleDateString('tr-TR').replace(/\./g, '-') + '.png', {
    type: 'image/png'
  });
  $('kartImg').src = KART.url;
  gizle($('kartImg'), false);
  gizle($('kartBek'), true);
  $('kartInd').disabled = false;
  $('kartPay').disabled = false;
  try {
    titret(30);
  } catch (_) {}
}
$('bKart').onclick = intikalKartiAc;
$('bWSifirla').onclick = () => {
  menuKapat();
  wSifirla();
};
$('bSonInt').onclick = () => {
  menuKapat();
  document.querySelectorAll('.ov.open').forEach(x => pencereKapat(x));
  akGoster(true);
};
$('akX').onclick = () => akGoster(false);
$('akKart').onclick = intikalKartiAc;
