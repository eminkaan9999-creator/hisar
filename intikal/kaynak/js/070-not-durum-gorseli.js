// ---- Anlık durum görseli ----
let gorselBlob = null;
function durumYazi() {
  const total = CUM[CUM.length - 1],
    c = curIdx();
  if (total - prog < YAKIN && prog > 0) return [kod(last()) + ' ' + ad(last()), 'Yürüyüş bitiş noktasına ulaşıldı'];
  if (c >= 0) return [kod(c) + ' ' + ad(c), c === 0 ? 'Yürüyüş çıkış noktasında' : 'Noktaya ulaşıldı'];
  const lp = [...gecilen].sort((a, b) => b - a)[0];
  if (lp == null) return ['Harekete hazır', ''];
  return [kod(lp) + ' ' + ad(lp), lp === 0 ? 'Hareket edildi' : 'Geçildi'];
}
let TILES = null,
  KARO = null;
const tileCache = {};
function gorselCiz() {
  const W = 1080,
    H = 2400,
    cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const F = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
    MONO = '"SF Mono",ui-monospace,Menlo,monospace';
  const CY = '#22d3ee',
    LN = 'rgba(34,211,238,.32)',
    GR = '#39e07a',
    RD = '#ff3b47';
  const kutu = (x, y, w, h, r) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c1a36');
  bg.addColorStop(1, '#0a1428');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // başlık
  g.fillStyle = '#0a1630';
  g.fillRect(0, 0, W, 170);
  g.fillStyle = LN;
  g.fillRect(0, 168, W, 2);
  // otobüs simgesi
  const otobus = (x, y, s, renk) => {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = renk;
    kutu(0, 0, 64, 30, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (let k = 0; k < 4; k++) g.fillRect(7 + k * 13, 6, 9, 9);
    g.fillStyle = '#1b2333';
    [14, 50].forEach(cx => {
      g.beginPath();
      g.arc(cx, 30, 5, 0, 7);
      g.fill();
    });
    g.restore();
  };
  otobus(48, 62, 1.5, '#f2c230');
  g.fillStyle = CY;
  g.shadowColor = CY;
  g.shadowBlur = 12;
  g.beginPath();
  g.arc(172, 78, 8, 0, 7);
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = '#fff';
  g.font = '800 40px ' + F;
  if (g.letterSpacing !== undefined) g.letterSpacing = '6px';
  g.fillText('HİSAR', 194, 82);
  if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
  g.fillStyle = '#7fd8ea';
  g.font = '700 25px ' + F;
  g.fillText('Yapay Zekâ Destekli İntikal Takip Sistemi', 194, 118);
  g.fillStyle = '#c9d3ea';
  g.font = '600 24px ' + F;
  g.fillText((CFG && CFG.u) || '', 194, 150);
  let now = new Date();
  const bitisT = (() => {
    try {
      const tp = CUM[CUM.length - 1];
      if (!(tp - prog < YAKIN && prog > 0)) return 0;
      return nbSonOlay(EV);
    } catch (_) {
      return 0;
    }
  })();
  if (bitisT) now = new Date(bitisT);
  g.textAlign = 'right';
  g.fillStyle = '#fff';
  g.font = '800 44px ' + MONO;
  g.fillText(hm(now), W - 48, 92);
  g.fillStyle = '#7fd8ea';
  g.font = '700 24px ' + F;
  g.fillText((yon === 'G' ? 'GİDİŞ' : 'DÖNÜŞ') + ' · ' + now.toLocaleDateString('tr-TR'), W - 48, 134);
  g.textAlign = 'left';
  // ilerleme şeridi
  const total = CUM[CUM.length - 1],
    sx0 = 70,
    sx1 = W - 70,
    sy = 262,
    oran = total ? prog / total : 0;
  g.fillStyle = RD;
  kutu(sx0, sy - 6, sx1 - sx0, 12, 6);
  g.fill();
  g.fillStyle = GR;
  g.shadowColor = GR;
  g.shadowBlur = 14;
  kutu(sx0, sy - 6, Math.max(12, (sx1 - sx0) * oran), 12, 6);
  g.fill();
  g.shadowBlur = 0;
  ORD.forEach((pi, k) => {
    const s = st(k),
      x = sx0 + (sx1 - sx0) * (total ? WPD[k] / total : 0);
    g.beginPath();
    g.arc(x, sy, s === 'bur' ? 15 : 12, 0, 7);
    g.fillStyle = s === 'gec' ? GR : s === 'bur' ? '#ffc94a' : '#fff';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = s === 'gec' ? '#fff' : '#8a93a6';
    g.stroke();
  });
  otobus(sx0 + (sx1 - sx0) * oran - 40, 192, 1.25, '#1d4fb8');
  g.fillStyle = '#c9d3ea';
  g.font = '700 26px ' + F;
  g.fillText(ad(0), sx0 - 22, sy + 56);
  g.textAlign = 'right';
  g.fillText(ad(last()), sx1 + 22, sy + 56);
  g.textAlign = 'left';
  // harita
  const mx = 0,
    my = 350,
    mw = W,
    mh = 820;
  const wp = (ll, Z) => {
    const n = 256 * 2 ** Z,
      la = (ll[0] * Math.PI) / 180;
    return [((ll[1] + 180) / 360) * n, ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * n];
  };
  const sinir = z => {
    let a0 = 1e9,
      a1 = -1e9,
      b0 = 1e9,
      b1 = -1e9;
    R.forEach(ll => {
      const [x, y] = wp(ll, z);
      a0 = Math.min(a0, x);
      a1 = Math.max(a1, x);
      b0 = Math.min(b0, y);
      b1 = Math.max(b1, y);
    });
    return [a0, a1, b0, b1];
  };
  let Z = 4;
  for (let z = 10; z >= 4; z--) {
    const [a0, a1, b0, b1] = sinir(z);
    if (a1 - a0 <= mw - 200 && b1 - b0 <= mh - 220) {
      Z = z;
      break;
    }
  }
  let [x0, x1, y0, y1] = sinir(Z);
  let S = Math.min(2, (mw - 200) / (x1 - x0 || 1), (mh - 220) / (y1 - y0 || 1));
  if (S > 1.4 && Z < 12) {
    Z++;
    S /= 2;
    [x0, x1, y0, y1] = sinir(Z);
  }
  const ox = mx + mw / 2 - ((x0 + x1) / 2) * S,
    oy = my + mh / 2 + 20 - ((y0 + y1) / 2) * S;
  const pr = ll => {
    const [x, y] = wp(ll, Z);
    return [ox + x * S, oy + y * S];
  };
  g.save();
  g.beginPath();
  g.rect(mx, my, mw, mh);
  g.clip();
  g.fillStyle = '#1b2a3a';
  g.fillRect(mx, my, mw, mh);
  if (TILES)
    for (const kat of TILES)
      for (const t of kat) if (t.img) g.drawImage(t.img, ox + t.x * 256 * S, oy + t.y * 256 * S, 256 * S + 1, 256 * S + 1);
  g.strokeStyle = 'rgba(34,211,238,.07)';
  g.lineWidth = 1;
  for (let x = mx; x < mx + mw; x += 60) {
    g.beginPath();
    g.moveTo(x, my);
    g.lineTo(x, my + mh);
    g.stroke();
  }
  for (let y = my; y < my + mh; y += 60) {
    g.beginPath();
    g.moveTo(mx, y);
    g.lineTo(mx + mw, y);
    g.stroke();
  }
  const vg = g.createRadialGradient(W / 2, my + mh / 2, mh * 0.35, W / 2, my + mh / 2, mh * 0.85);
  vg.addColorStop(0, 'rgba(5,12,28,0)');
  vg.addColorStop(1, 'rgba(5,12,28,.5)');
  g.fillStyle = vg;
  g.fillRect(mx, my, mw, mh);
  KARO = { Z, ox, oy, mx, my, mw, mh, T: 256 * S };
  const i = idxAt(prog),
    here = pointAt(prog),
    kalan = [here].concat(R.slice(i + 1)),
    gec = R.slice(0, i + 1).concat([here]);
  const yol = (pts, c, w, o, d) => {
    g.globalAlpha = o || 1;
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.setLineDash(d || []);
    g.beginPath();
    pts.forEach((p, j) => {
      const [x, y] = pr(p);
      j ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
  };
  yol(R, '#000', 26, 0.35);
  yol(R, '#0a1428', 17, 0.9);
  yol(kalan, RD, 26, 0.25);
  yol(kalan, RD, 6, 0.9);
  yol(kalan, RD, 9, 1, [1, 16]);
  yol(gec, GR, 30, 0.3);
  yol(gec, GR, 10, 1);
  let n = -1;
  for (let k = 1; k < ORD.length; k++)
    if (!gecilen.has(k)) {
      n = k;
      break;
    }
  const [ux, uy] = pr(lastFix && !offRoute ? lastFix : here),
    busR = [ux - 48, uy - 78, 96, 96];
  const etiket = (t1, t2, x, y, sag) => {
    g.font = '600 28px ' + F;
    const w1 = g.measureText(t1).width;
    g.font = '800 32px ' + F;
    const w2 = g.measureText(t2).width;
    const bw = w1 + w2 + 44,
      bh = 58;
    let bx = x - bw / 2;
    bx = Math.max(mx + 12, Math.min(bx, mx + mw - bw - 12));
    let by = y - bh - 30;
    if (by < my + 70) by = y + 30;
    by = Math.min(by, my + mh - bh - 12);
    const ust = (X, Y) => X < busR[0] + busR[2] && X + bw > busR[0] && Y < busR[1] + busR[3] && Y + bh > busR[1];
    if (ust(bx, by)) {
      by = y + 30;
      if (ust(bx, by)) {
        by = y - bh / 2;
        bx = busR[0] - bw - 10;
        if (bx < mx + 12) bx = busR[0] + busR[2] + 10;
      }
    }
    by = Math.max(my + 12, Math.min(by, my + mh - bh - 12));
    bx = Math.max(mx + 12, Math.min(bx, mx + mw - bw - 12));
    g.fillStyle = 'rgba(10,20,40,.88)';
    g.strokeStyle = LN;
    g.lineWidth = 2;
    kutu(bx, by, bw, bh, 16);
    g.fill();
    g.stroke();
    g.fillStyle = '#cfe3ff';
    g.font = '600 28px ' + F;
    g.fillText(t1, bx + 18, by + 39);
    g.fillStyle = '#fff';
    g.font = '800 32px ' + F;
    g.fillText(t2, bx + 26 + w1, by + 40);
  };
  ORD.forEach((pi, k) => {
    const s = st(k),
      [x, y] = pr(pointAt(WPD[k]));
    g.shadowColor = s === 'gec' ? GR : CY;
    g.shadowBlur = 14;
    g.beginPath();
    g.arc(x, y, s === 'bur' ? 18 : 14, 0, 7);
    g.fillStyle = s === 'gec' ? GR : s === 'bur' ? '#ffc94a' : '#fff';
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 6;
    g.strokeStyle = s === 'gec' ? '#fff' : 'rgba(10,20,40,.7)';
    g.stroke();
  });
  [
    [last(), true],
    [n >= 0 && n !== last() ? n : -1, false]
  ].forEach(([k, sag]) => {
    if (k < 0) return;
    const [x, y] = pr(pointAt(WPD[k]));
    const s = sag && x > W * 0.6 ? false : sag;
    etiket(kod(k), ad(k), x, y, x < W * 0.45 ? true : s && x < W * 0.6);
  });
  // otobüs
  g.fillStyle = 'rgba(29,111,216,.35)';
  g.beginPath();
  g.arc(ux, uy, 30, 0, 7);
  g.fill();
  otobus(ux - 40, uy - 70, 1.25, '#1d4fb8');
  g.restore();
  // HUD köşeleri
  g.strokeStyle = CY;
  g.lineWidth = 5;
  const kc = (x, y, dx, dy) => {
    g.beginPath();
    g.moveTo(x + dx * 44, y);
    g.lineTo(x, y);
    g.lineTo(x, y + dy * 44);
    g.stroke();
  };
  kc(mx + 24, my + 24, 1, 1);
  kc(mx + mw - 24, my + 24, -1, 1);
  kc(mx + 24, my + mh - 24, 1, -1);
  kc(mx + mw - 24, my + mh - 24, -1, -1);
  g.fillStyle = LN;
  g.fillRect(0, my + mh, W, 2);
  // durum
  let Y = my + mh + 80;
  const [d1, d2] = durumYazi();
  g.fillStyle = GR;
  g.shadowColor = GR;
  g.shadowBlur = 16;
  g.beginPath();
  g.arc(66, Y - 14, 15, 0, 7);
  g.fill();
  g.shadowBlur = 0;
  {
    const bs = d1 + (d2 ? ' ' + d2.toLocaleLowerCase('tr-TR') : '');
    let fs = 48;
    g.fillStyle = '#fff';
    g.font = '800 ' + fs + 'px ' + F;
    while (fs > 30 && g.measureText(bs).width > W - 104 - 44) {
      fs -= 2;
      g.font = '800 ' + fs + 'px ' + F;
    }
    g.fillText(bs, 104, Y);
  }
  g.fillStyle = '#8fa3c4';
  g.font = '600 32px ' + F;
  g.fillText(
    n >= 0 && total - prog >= YAKIN
      ? 'Sıradaki: ' + kod(n) + ' ' + ad(n) + ' · Saat ' + hm(now)
      : 'İntikal tamamlandı' + (bitisT ? ' · ' + now.toLocaleDateString('tr-TR') : '') + ' · Saat ' + hm(now),
    104,
    Y + 50
  );
  // göstergeler
  Y += 96;
  const bw = (W - 96 - 40) / 3,
    bh = 150;
  const hiz = speed != null ? Math.round(speed * 3.6) + ' km/sa' : '–';
  [
    [n >= 0 ? km(Math.max(0, WPD[n] - prog)) : '–', 'SIRADAKİ NOKTAYA'],
    [km(kalanYol(total)), 'KALAN YOL'],
    [hiz && hiz !== '–' ? hiz : '–', 'HIZ']
  ].forEach(([v, t], j) => {
    const x = 48 + j * (bw + 20);
    g.fillStyle = 'rgba(34,211,238,.07)';
    g.strokeStyle = LN;
    g.lineWidth = 2;
    kutu(x, Y, bw, bh, 22);
    g.fill();
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.shadowColor = 'rgba(34,211,238,.6)';
    g.shadowBlur = 14;
    let fs = 56;
    g.font = '800 ' + fs + 'px ' + MONO;
    while (g.measureText(v).width > bw - 24 && fs > 30) {
      fs -= 2;
      g.font = '800 ' + fs + 'px ' + MONO;
    }
    g.fillText(v, x + bw / 2, Y + 78);
    g.shadowBlur = 0;
    g.fillStyle = '#7fd8ea';
    g.font = '700 22px ' + F;
    if (g.letterSpacing !== undefined) g.letterSpacing = '2px';
    g.fillText(t, x + bw / 2, Y + 124);
    if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
    g.textAlign = 'left';
  });
  // hava durumu (yoksa kutu çizilmez)
  Y += bh + 24;
  const hv = ($('hava').dataset.metin || $('hava').innerText || '')
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);
  if (hv.length) {
    const hh = Math.max(1, hv.length) * 48 + 44;
    g.fillStyle = 'rgba(34,211,238,.07)';
    g.strokeStyle = LN;
    g.lineWidth = 2;
    kutu(48, Y, W - 96, hh, 22);
    g.fill();
    g.stroke();
    g.fillStyle = '#7fd8ea';
    g.font = '700 22px ' + F;
    g.fillText('HAVA DURUMU', 72, Y + 36);
    (hv.length ? hv : ['Hava durumu alınamadı']).forEach((s, j) => {
      g.fillStyle = j ? '#cfe3ff' : '#fff';
      g.font = (j ? '600 32px ' : '800 34px ') + F;
      let t = s;
      while (g.measureText(t).width > W - 150 && t.length > 4) t = t.slice(0, -2);
      if (t !== s) t += '…';
      g.fillText(t, 72, Y + 80 + j * 48);
    });
    Y += hh + 24;
  }
  // nokta listesi
  const rows = Math.ceil(ORD.length / 2),
    rh = 50,
    cw = (W - 96) / 2,
    lh = rows * rh + 24;
  g.fillStyle = 'rgba(255,255,255,.04)';
  g.strokeStyle = LN;
  kutu(48, Y, W - 96, lh, 22);
  g.fill();
  g.stroke();
  ORD.forEach((pi, k) => {
    const s = st(k),
      col = k < rows ? 0 : 1,
      row = k % rows,
      x = 64 + col * cw,
      y = Y + 12 + row * rh + rh / 2;
    g.beginPath();
    g.arc(x + 12, y, 10, 0, 7);
    g.fillStyle = s === 'gec' ? GR : s === 'bur' ? '#ffc94a' : 'transparent';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = s === 'sir' ? '#8a93a6' : s === 'gec' ? GR : '#ffc94a';
    g.stroke();
    g.fillStyle = s === 'sir' ? '#8fa3c4' : '#fff';
    g.font = '700 25px ' + F;
    g.fillText(kod(k) + ' ' + ad(k), x + 34, y + 9);
    const z = s === 'bur' ? 'şu an' : noktaSaati(k);
    if (z) {
      g.font = '700 24px ' + MONO;
      g.fillStyle = s === 'bur' ? '#ffc94a' : GR;
      g.textAlign = 'right';
      g.fillText(z, x + cw - 28, y + 9);
      g.textAlign = 'left';
    }
  });
  Y += lh + 30;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = Math.min(H, Y);
  out.getContext('2d').drawImage(cv, 0, 0);
  return out;
}
function karoYukle(src) {
  if (tileCache[src]) return tileCache[src];
  return (tileCache[src] = new Promise(res => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => {
      delete tileCache[src];
      res(null);
    };
    im.src = src;
    setTimeout(() => res(null), 7000);
  }));
}
// Görselin ekrandaki adresi (blob:) ve biten intikal bölümüne yansıtma
const GORSEL = { url: '' };
// Durum görselini biten intikal bölümüne de yansıtır
function gorselYansit() {
  try {
    const s_ = $('notImg').getAttribute('src') || '';
    gizle($('nyGorsel'), !s_ || $('notImg').hidden);
    if (s_ && $('nyOtoImg').getAttribute('src') !== s_) $('nyOtoImg').src = s_;
  } catch (_) {}
}
// Hazırlanan görsel dosyasını ekrandaki görsellere bağlar; önceki adres bir süre sonra bırakılır
function gorselGoster(b) {
  const eski = GORSEL.url;
  GORSEL.url = URL.createObjectURL(b);
  $('notImg').src = GORSEL.url;
  gizle($('notImg'), false);
  gorselYansit();
  if (eski) setTimeout(() => URL.revokeObjectURL(eski), 2000);
}
// Tuvali PNG dosyasına çevirir (eşzamansız; uydu karoları tuvali kirlettiyse hata verir)
function tuvalDosya(cv) {
  return new Promise((res, rej) => {
    try {
      cv.toBlob(res, 'image/png');
    } catch (e) {
      rej(e);
    }
  });
}
// Durum görselini hazırlar: önce haritasız çizer, uydu karoları inince yeniden çizer (çizim kodu v220 ile aynı)
async function gorselHazirla() {
  const no = (gorselHazirla.no = (gorselHazirla.no || 0) + 1);
  gorselBlob = null;
  TILES = null;
  if (!ORD || !ORD.length || !PTS || !PTS.length) {
    $('notImg').removeAttribute('src');
    gizle($('notImg'), true);
    gorselYansit();
    return;
  }
  let cv = gorselCiz();
  try {
    const b = await tuvalDosya(cv);
    if (b && no === gorselHazirla.no) {
      gorselBlob = b;
      gorselGoster(b);
    }
  } catch (_) {}
  const k = KARO,
    list = [];
  for (let tx = Math.floor((k.mx - k.ox) / k.T); tx <= Math.floor((k.mx + k.mw - k.ox) / k.T); tx++)
    for (let ty = Math.floor((k.my - k.oy) / k.T); ty <= Math.floor((k.my + k.mh - k.oy) / k.T); ty++) list.push({ x: tx, y: ty });
  const URL3 = ALTLIK.uydu.map(u => (z, x, y) => u.replace('{z}', z).replace('{y}', y).replace('{x}', x));
  const T = await Promise.all(
    URL3.map(async f => {
      const imgs = await Promise.all(list.map(t => karoYukle(f(k.Z, t.x, t.y))));
      return list.map((t, j) => ({ x: t.x, y: t.y, img: imgs[j] }));
    })
  );
  if (no !== gorselHazirla.no) return;
  TILES = T;
  cv = gorselCiz();
  let b2 = null;
  try {
    b2 = await tuvalDosya(cv);
  } catch (e) {
    TILES = null;
    cv = gorselCiz();
    try {
      b2 = await tuvalDosya(cv);
    } catch (_) {}
  }
  if (b2 && no === gorselHazirla.no) {
    gorselBlob = b2;
    gorselGoster(b2);
  }
}
// Paylaşılacak görsel dosyası (hazırsa)
function gorselDosya() {
  if (!gorselBlob) return null;
  return new File([gorselBlob], 'intikal-durum-' + hm(Date.now()).replace('.', '') + '.png', { type: 'image/png' });
}
// Yalnız görseli paylaşır; paylaşım yoksa görseli kaydetmenin yolunu söyler
async function sadeceGorsel() {
  let f = gorselDosya();
  /* harita parçaları henüz inmemişse (dosya hazır değilse) ekrandaki görsel gönderilir */
  if (!f) {
    try {
      const s_ = $('notImg').getAttribute('src') || '';
      if (s_) {
        const b_ = await (await fetch(s_)).blob();
        f = new File([b_], 'intikal-durum-' + hm(Date.now()).replace('.', '') + '.png', { type: 'image/png' });
      }
    } catch (_) {}
  }
  if (!f) {
    toast('Görsel henüz hazır değil, birazdan yeniden deneyin');
    return false;
  }
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try {
      await navigator.share({ files: [f] });
      return true;
    } catch (e) {
      if (!e || e.name === 'AbortError') return false;
    }
  }
  toast('Görsele basılı tutup "Fotoğraflara Kaydet"i seçin');
  return false;
}
// Hava durumunu tazeler, sonra notu ve görseli yeniden hazırlar (pencere açıldıktan sonra çalışır)
async function notAcHava() {
  try {
    await havaGetir(Date.now() - havaT > 3 * 60000);
  } catch (_) {}
  if (!pencereAcikMi('ovNot')) return;
  notYaz();
  gorselHazirla();
}
// Not penceresini günceller: not sırası, önizleme, boş yer kartı; biten intikalde düzeltilebilir metin.
// Güzergâh yokken (kurulum yapılmamış) not iskeleti gösterilmez ve gönderilmez; bölümsüz biçimde not boştur
function notYaz() {
  const tn = tnAl(),
    rotaYok = !PTS || PTS.length < 2;
  yaz($('tnYaz'), tn >= 1 ? 'Tamamlayıcı Not-' + tn : 'İlk not');
  $('tnEksi').disabled = tn < 1;
  let t = '';
  if (!rotaYok)
    try {
      t = notMetni();
    } catch (_) {}
  $('notTxt').value = t;
  $('nPaylas').disabled = !t;
  $('notGorselGonder').disabled = !t;
  if (!t) {
    htmlYaz(
      $('notOn'),
      '<div class="bos-durum">' +
        ik('belge') +
        (rotaYok
          ? '<b>Güzergâh yüklenmedi</b><span>Bilgi notu, kurulum yapılıp güzergâh yüklenince kendiliğinden hazırlanır.</span>'
          : '<b>Bilgi notu boş</b><span>Bilgi notu biçiminde bölüm yok. Menü → Bilgi notu biçimi’nden bölüm ekleyin.</span>') +
        '</div>'
    );
    try {
      nbOzet();
    } catch (_) {}
    return;
  }
  try {
    nbOnizle(t);
    nbOzet();
    if (NB.acik && !nbYaziyor()) nbForm();
  } catch (_) {
    htmlYaz($('notOn'), esc(t));
  }
  if (document.body.classList.contains('arsiv')) notOtoDoldur(false);
}
// Bilgi notu penceresini açar; hava, görsel ve madde listesi pencere açıldıktan sonra hazırlanır (açılış beklemez)
function notAc() {
  try {
    nbGoc();
    if (nbEskiKontrol()) nbKirli();
  } catch (_) {}
  try {
    gzOku();
  } catch (_) {}
  const yeni = $('bNot').classList.contains('yeni') || $('banner').classList.contains('acik');
  nAdimAyar(1);
  bantKapat();
  $('bNot').classList.remove('yeni');
  /* sekme: yeni intikal olayı → intikal notu; güzergâh yoksa ya da intikal yokken telefon hareket etmişse → "Başka olay" (yol kaydından
     dolu, 365). Kendiliğinden seçilen "Başka olay" koşulu kalkınca intikal notuna dönülür; elle seçilen sekme korunur ve yenilenir */
  const olayIlk = !yeni && notOlayIlk();
  if (yeni || (!olayIlk && NOT.oto)) notSekmeSec('intikal');
  else if (olayIlk || NOT.sekme === 'olay') notSekmeSec('olay');
  NOT.oto = olayIlk ? 1 : NOT.sekme === 'olay' ? NOT.oto : 0;
  notYaz();
  pencereAc('ovNot');
  mCiz();
  clearTimeout(notAc.z);
  notAc.z = setTimeout(notAcHava, 240);
}
// Metni paylaşır; paylaşım yoksa panoya kopyalar
async function paylas(t) {
  if (navigator.share) {
    try {
      await navigator.share({ text: t });
    } catch (e) {}
  } else kopyala(t);
}
// Metni panoya kopyalar
async function kopyala(t) {
  try {
    await navigator.clipboard.writeText(t);
    toast('Kopyalandı');
  } catch (e) {
    toast('Kopyalanamadı; metni basılı tutup kopyalayın');
  }
}
