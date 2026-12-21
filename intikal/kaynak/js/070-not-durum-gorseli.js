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
/* ---- Bilgi notu görseli (v244) ----
   Harita gerçek haritadır ve telefonda seçili harita türüyle çizilir: uydu (görüntü, yollar, yer adları) ya da çizim harita (yol
   haritası, gece). Görünüm bütün güzergâhı ve aracın yerini kapsar; bütün noktalar kod ve adıyla yazılır (sığmayan yalnız koduyla),
   varış noktasının yanında en yakın ilçe yazar. Harita inmezse düz zemin üstüne il ve ilçe merkezlerinin adları (484) çizilir:
   görsel yine okunur. Altında durum, bulunulan yer (ilçe, MGRS), sıradaki nokta, varış, göstergeler, hava ve nokta listesi. */
const GORSEL_P = 2.5; /* harita alanında bir ekran pikseli kaç görsel pikseli: yazılar telefon ekranındaki boyda okunur */
const GORSEL_MH = 1000; /* harita alanının yüksekliği (görsel 1080 px geniş) */
const GH = { anah: '', cv: null, F: null, tur: '', atf: '', is: null }; /* son inen harita altlığı (aynı görünüm yeniden indirilmez); is: süren indirme */
const tileCache = {};
// Web Mercator: [0, 1] aralığında dünya koordinatı
const gMerc = ll => {
  const la = (Math.max(-85, Math.min(85, +ll[0])) * Math.PI) / 180;
  return [(+ll[1] + 180) / 360, (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2];
};
// Aracın görseldeki yeri: güzergâhtaysa son konum, değilse güzergâhtaki ilerleme noktası
function gorselAracLL() {
  try {
    return lastFix && !offRoute ? lastFix : pointAt(prog);
  } catch (_) {
    return null;
  }
}
// Haritanın görünümü: bütün güzergâh ve araç, kenarlarda yazı payıyla. z: 256 piksellik karoya göre kesirli yakınlık
function gorselCerceve(mw, mh) {
  const P = GORSEL_P,
    L_ = R.slice(),
    a = gorselAracLL();
  if (a) L_.push(a);
  let x0 = 1,
    x1 = 0,
    y0 = 1,
    y1 = 0;
  L_.forEach(ll => {
    const [x, y] = gMerc(ll);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  });
  const dx = Math.max(x1 - x0, 1e-7),
    dy = Math.max(y1 - y0, 1e-7),
    z = Math.log2(Math.min((mw / P - 150) / (256 * dx), (mh / P - 110) / (256 * dy)));
  return { z: Math.max(3, Math.min(15, z)), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, P, mw, mh };
}
// Bir yerin harita alanındaki yeri (alanın sol üstünden, görsel pikseli)
function gorselYer(F, ll) {
  const [x, y] = gMerc(ll),
    s = 256 * 2 ** F.z * F.P;
  return [F.mw / 2 + (x - F.cx) * s, F.mh / 2 + (y - F.cy) * s];
}
// Görselin harita türü: haritada seçili olan ("Otomatik"te o an gösterilen gündüz ya da gece haritası)
function gorselTur() {
  let a = '';
  try {
    a = HRT.ad || store.get('it_altlik') || (GUV ? 'harita' : 'uydu');
    if (a === 'oto') a = gunGeceMi() ? 'gece' : gunduzStil();
  } catch (_) {}
  return a === 'harita' || a === 'gece' ? a : 'uydu';
}
// Yazıyı en çok w genişliğe sığdırır (sığmazsa sonu "…")
function gorselKisalt(g, t, w) {
  t = String(t || '');
  if (g.measureText(t).width <= w) return t;
  while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1);
  return t + '…';
}
// Bir yerin en yakın ilçe merkezi, haritadaki nokta yazısının sonuna: " · Ad" ya da " · Ad yakını"; noktanın adında geçiyorsa boş
function gorselIlce(ll, adi) {
  try {
    const y = ilceYakin(ll);
    if (!y || y.d > 60000 || String(adi || '').toLocaleLowerCase('tr').includes(y.ad.toLocaleLowerCase('tr'))) return '';
    return ' · ' + y.ad + (y.d > 15000 ? ' yakını' : '');
  } catch (_) {
    return '';
  }
}
// Bir yerin yazısı ("Kırıkkale" ya da "Kırıkkale yakını (12 km)"); bulunamazsa boş
function gorselYerYazi(ll) {
  try {
    const y = ilceYakin(ll);
    return y && y.d < 80000 ? konumYerYazi(y) : '';
  } catch (_) {
    return '';
  }
}
// Karo altlığı (uydu: görüntü, yollar, yer adları; ya da yol/gece haritasının karo yedeği): {cv, tam}. İlk katmandan hiç parça
// inmezse ya da tuval kirlenirse null; tam: ilk katmanın bütün parçaları indi (eksikse altlık saklanmaz, sonra yeniden denenir)
async function gorselKaroAltlik(F, U) {
  const Z = Math.max(0, Math.min(18, Math.round(F.z))),
    n = 2 ** Z,
    s = 256 * 2 ** (F.z - Z) * F.P,
    wx = F.cx * n,
    wy = F.cy * n,
    tx0 = Math.floor(wx - F.mw / 2 / s),
    tx1 = Math.floor(wx + F.mw / 2 / s),
    ty0 = Math.max(0, Math.floor(wy - F.mh / 2 / s)),
    ty1 = Math.min(n - 1, Math.floor(wy + F.mh / 2 / s));
  const cv = document.createElement('canvas');
  cv.width = F.mw;
  cv.height = F.mh;
  const g = cv.getContext('2d');
  g.fillStyle = '#18211c';
  g.fillRect(0, 0, F.mw, F.mh);
  let gorunt = 0,
    say = 0;
  for (let i = 0; i < U.length; i++) {
    const L_ = [];
    for (let tx = tx0; tx <= tx1; tx++)
      for (let ty = ty0; ty <= ty1; ty++)
        L_.push(
          karoYukle(
            U[i]
              .replace('{z}', Z)
              .replace('{x}', ((tx % n) + n) % n)
              .replace('{y}', ty)
          ).then(im => ({ im, tx, ty }))
        );
    if (!i) say = L_.length;
    for (const k of await Promise.all(L_)) {
      if (!k.im) continue;
      if (!i) gorunt++;
      g.drawImage(k.im, F.mw / 2 + (k.tx - wx) * s, F.mh / 2 + (k.ty - wy) * s, s + 0.6, s + 0.6);
    }
    if (!gorunt) return null;
  }
  try {
    g.getImageData(0, 0, 1, 1); /* izinsiz gelen parça tuvali kirletir: o zaman görsel dosyaya çevrilemez, kullanılmaz */
  } catch (_) {
    return null;
  }
  return { cv, tam: gorunt === say };
}
// Çizim harita altlığı (stil: 'gunduz' ya da 'gece'): ekranda görünmeyen ayrı bir çizim haritada çizilir, kopyalanır, kapatılır.
// {cv, tam}; tam: harita 12 sn içinde bütün parçalarıyla çizildi. Parçalar inmeyip yalnız zemin rengi kaldıysa null (boş harita
// yerine il ve ilçe adları çizilir). Ana harita gibi: güvenli modda hep, değilse çizim harita son 20 dakikada sorun çıkarmadıysa
async function gorselVkAltlik(F, stil) {
  if (!vkVarMi() || (!GUV && vkSorunlu())) return null;
  try {
    await vkYukle();
  } catch (_) {
    return null;
  }
  const kap = document.createElement('div');
  kap.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + F.mw / F.P + 'px;height:' + F.mh / F.P + 'px;pointer-events:none';
  document.body.appendChild(kap);
  let m = null;
  try {
    m = new maplibregl.Map({
      container: kap,
      style: vkStilU(stil),
      center: [F.cx * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * F.cy))) * 180) / Math.PI],
      zoom: F.z - 1 /* çizim haritanın parçası 512 piksel: aynı ölçek bir kademe aşağıda */,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      trackResize: false,
      refreshExpiredTiles: false,
      validateStyle: false,
      transformRequest: trIstek,
      pixelRatio: F.P,
      preserveDrawingBuffer: true,
      canvasContextAttributes: { preserveDrawingBuffer: true }
    });
    let bosta = false,
      hata = 0;
    m.on('error', e => {
      /* ayrıntı (z14) ve arazi gölgesi parçaları her yerde yoktur: eksikleri hata sayılmaz (ana haritadaki gibi) */
      if (!e || (e.sourceId !== 'ayrinti' && e.sourceId !== 'arazi')) hata++;
    });
    await new Promise(coz => {
      const t = setTimeout(coz, 12000);
      m.once('idle', () => {
        bosta = true;
        clearTimeout(t);
        coz();
      });
    });
    if (!m.isStyleLoaded()) return null;
    const cv = document.createElement('canvas');
    cv.width = F.mw;
    cv.height = F.mh;
    cv.getContext('2d').drawImage(m.getCanvas(), 0, 0, F.mw, F.mh);
    /* küçültülmüş kopyada renk çeşidi: parçasız (tek renk zemin) harita kullanılmaz */
    const k = document.createElement('canvas');
    k.width = 36;
    k.height = 33;
    const kg = k.getContext('2d');
    kg.drawImage(cv, 0, 0, 36, 33);
    const d = kg.getImageData(0, 0, 36, 33).data,
      renk = new Set();
    for (let i = 0; i < d.length; i += 4) renk.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
    if (renk.size < 4) return null;
    return { cv, tam: bosta && !hata && m.areTilesLoaded() };
  } catch (_) {
    return null;
  } finally {
    try {
      if (m) m.remove();
    } catch (_) {}
    kap.remove();
  }
}
// Harita alanını çizer: altlık (yoksa düz zemin ve il/ilçe adları), güzergâh, noktalar ve yazıları, araç, açıklama, kaynak
function gorselHaritaCiz(g, F, ox, oy, alt, yazi) {
  const pr = ll => gorselYer(F, ll),
    mw = F.mw,
    mh = F.mh;
  g.save();
  g.translate(ox, oy);
  g.beginPath();
  g.rect(0, 0, mw, mh);
  g.clip();
  if (alt && alt.cv) g.drawImage(alt.cv, 0, 0);
  else {
    g.fillStyle = '#e9e5dd';
    g.fillRect(0, 0, mw, mh);
  }
  // güzergâh: gölge, beyaz kenar, kalan kırmızı, geçilen yeşil (ana haritadaki gibi)
  const i = idxAt(prog),
    here = pointAt(prog),
    kalan = [here].concat(R.slice(i + 1)),
    gec = R.slice(0, i + 1).concat([here]);
  const cizgi = (pts, renk, w, op) => {
    g.globalAlpha = op || 1;
    g.strokeStyle = renk;
    g.lineWidth = w;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    pts.forEach((p, j) => {
      const [x, y] = pr(p);
      j ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.stroke();
    g.globalAlpha = 1;
  };
  cizgi(R, '#000', 24, 0.2);
  cizgi(R, '#fff', 18, 0.95);
  cizgi(kalan, '#d13b41', 10);
  if (prog > 0) cizgi(gec, '#2e9d5b', 10);
  // yazılar üst üste binmesin: yerleşen her kutu (araç, nokta, yazı) burada tutulur
  const kutu = [];
  const cak = r => kutu.some(k => r.x < k.x + k.w && r.x + r.w > k.x && r.y < k.y + k.h && r.y + r.h > k.y);
  // yazının yeri: noktanın sağı, solu, üstü, altı ve çaprazları; yakında yer yoksa biraz uzakta (noktaya ince çizgiyle bağlanır)
  const yerlestir = (x, y, w, h) => {
    for (const d of [1, 2.5]) {
      const A = [
        [x + 22 * d, y - h / 2],
        [x - 22 * d - w, y - h / 2],
        [x - w / 2, y - 24 * d - h],
        [x - w / 2, y + 24 * d],
        [x + 20 * d, y - h - 20 * d],
        [x - w - 20 * d, y - h - 20 * d],
        [x + 20 * d, y + 20 * d],
        [x - w - 20 * d, y + 20 * d]
      ];
      for (const [ax, ay] of A) {
        const r = { x: ax, y: ay, w, h, uzak: d > 1 };
        if (ax < 10 || ay < 10 || ax + w > mw - 10 || ay + h > mh - 56 || cak(r)) continue;
        kutu.push(r);
        return r;
      }
    }
    return null;
  };
  const arac = gorselAracLL() || here,
    [ux, uy] = pr(arac);
  kutu.push({ x: ux - 40, y: uy - 40, w: 80, h: 80 });
  const NK = ORD.map((pi, k) => {
    const [x, y] = pr(pointAt(WPD[k]));
    kutu.push({ x: x - 17, y: y - 17, w: 34, h: 34 });
    return { x, y, s: st(k) };
  });
  NK.forEach(p => {
    g.beginPath();
    g.arc(p.x, p.y, p.s === 'bur' ? 17 : 14, 0, 7);
    g.fillStyle = p.s === 'gec' ? '#2e9d5b' : p.s === 'bur' ? '#ffc94a' : '#fff';
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = p.s === 'gec' ? '#fff' : '#1c2430';
    g.stroke();
  });
  // nokta yazıları: önce varış, çıkış, sıradaki ve bulunulan; sonra öbürleri sırayla. Sığmayan yalnız koduyla, o da sığmazsa yazısız
  const F_ = yazi,
    sira = [last(), 0, nextIdx(), curIdx()].filter((k, j, a) => k >= 0 && a.indexOf(k) === j);
  for (let k = 0; k < ORD.length; k++) if (!sira.includes(k)) sira.push(k);
  g.textBaseline = 'middle';
  sira.forEach(k => {
    const p = NK[k],
      adi = String(ad(k) || '').trim();
    g.font = '800 30px ' + F_;
    /* kodu olmayan noktada kısa yazı adın başıdır */
    const t1 = String(kod(k) || '').trim() || gorselKisalt(g, adi, 170),
      w1 = g.measureText(t1).width;
    g.font = '600 30px ' + F_;
    const t2 = t1 === String(kod(k) || '').trim() ? gorselKisalt(g, ' ' + adi + (k === last() ? gorselIlce(pointAt(WPD[k]), adi) : ''), 560) : '';
    const w2 = t2 ? g.measureText(t2).width : 0;
    let r = yerlestir(p.x, p.y, w1 + w2 + 30, 52),
      kisa = !t2;
    if (!r && t2) {
      r = yerlestir(p.x, p.y, w1 + 26, 48);
      kisa = true;
    }
    if (!r) return;
    if (r.uzak) {
      /* uzaktaki yazı noktasına bağlanır: noktadan kutunun en yakın yerine */
      const bx = Math.max(r.x, Math.min(p.x, r.x + r.w)),
        by = Math.max(r.y, Math.min(p.y, r.y + r.h));
      g.lineCap = 'round';
      g.strokeStyle = '#101722';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(bx, by);
      g.stroke();
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.stroke();
    }
    g.fillStyle = '#101722';
    g.beginPath();
    g.roundRect(r.x, r.y, r.w, r.h, 12);
    g.fill();
    g.fillStyle = p.s === 'gec' ? '#8de3ad' : p.s === 'bur' ? '#ffd36b' : '#fff';
    g.font = '800 30px ' + F_;
    g.fillText(t1, r.x + 14, r.y + r.h / 2 + 1);
    if (!kisa) {
      g.fillStyle = '#fff';
      g.font = '600 30px ' + F_;
      g.fillText(t2, r.x + 14 + w1, r.y + r.h / 2 + 1);
    }
  });
  // harita inmediyse il ve ilçe merkezlerinin adları (yalnız görünen alandakiler; noktaların yazılarının üstüne binmez)
  if (!(alt && alt.cv))
    try {
      let n_ = 0;
      const L_ = ilceListe()
        .filter(x => x.il || F.z >= 7.5)
        .map(x => ({ x, p: pr([x.la, x.lo]) }))
        .filter(o => o.p[0] > 20 && o.p[0] < mw - 20 && o.p[1] > 20 && o.p[1] < mh - 70)
        .sort((a, b) => b.x.il - a.x.il);
      g.lineJoin = 'round';
      L_.forEach(({ x, p }) => {
        if (n_ >= 45) return;
        g.font = (x.il ? '800 32px ' : '600 26px ') + F_;
        const w = g.measureText(x.ad).width + 8,
          h = 40;
        /* yazı noktanın sağında; sığmazsa solunda, üstünde ya da altında */
        const r = [
          { x: p[0] + 12, y: p[1] - h / 2 },
          { x: p[0] - 12 - w, y: p[1] - h / 2 },
          { x: p[0] - w / 2, y: p[1] - 12 - h },
          { x: p[0] - w / 2, y: p[1] + 10 }
        ]
          .map(o => ({ ...o, w, h }))
          .find(o => o.x > 8 && o.y > 8 && o.x + o.w < mw - 8 && o.y + o.h < mh - 52 && !cak(o));
        if (!r) return;
        n_++;
        kutu.push(r);
        g.fillStyle = '#4a4f57';
        g.beginPath();
        g.arc(p[0], p[1], x.il ? 7 : 5, 0, 7);
        g.fill();
        g.lineWidth = 7;
        g.strokeStyle = 'rgba(255,255,255,.92)';
        g.strokeText(x.ad, r.x + 4, r.y + h / 2);
        g.fillStyle = x.il ? '#20242b' : '#3b4048';
        g.fillText(x.ad, r.x + 4, r.y + h / 2);
      });
    } catch (_) {}
  // araç: mavi nokta, beyaz halka
  g.fillStyle = 'rgba(47,116,208,.3)';
  g.beginPath();
  g.arc(ux, uy, 42, 0, 7);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(ux, uy, 23, 0, 7);
  g.fill();
  g.fillStyle = '#2f74d0';
  g.beginPath();
  g.arc(ux, uy, 16, 0, 7);
  g.fill();
  // alt şerit: işaretlerin anlamı ve haritanın kaynağı
  g.fillStyle = 'rgba(16,23,34,.82)';
  g.fillRect(0, mh - 48, mw, 48);
  g.font = '600 24px ' + F_;
  let x = 20;
  [
    ['#2f74d0', 'Bulunulan yer', 'n'],
    ['#2e9d5b', 'Geçilen yol', 'c'],
    ['#d13b41', 'Kalan yol', 'c']
  ].forEach(([renk, t, tur]) => {
    g.fillStyle = renk;
    if (tur === 'n') {
      g.beginPath();
      g.arc(x + 10, mh - 24, 10, 0, 7);
      g.fill();
    } else g.fillRect(x, mh - 28, 30, 8);
    g.fillStyle = '#e8edf3';
    g.fillText(t, x + 40, mh - 23);
    x += 40 + g.measureText(t).width + 28;
  });
  const kay = (alt && alt.atf) || '';
  if (kay) {
    g.textAlign = 'right';
    g.fillStyle = '#b9c4d3';
    g.font = '500 20px ' + F_;
    g.fillText(gorselKisalt(g, kay, mw - x - 30), mw - 16, mh - 23);
    g.textAlign = 'left';
  }
  g.textBaseline = 'alphabetic';
  g.restore();
}
// Görseli çizer. alt: inen harita altlığı ({cv, F, atf}); verilmezse harita yerine düz zemin ve il/ilçe adları
function gorselCiz(alt) {
  const W = 1080,
    H = 3200,
    cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const F = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
    MONO = '"SF Mono",ui-monospace,Menlo,monospace';
  const ZEMIN = '#101823',
    KUTU = '#18222f',
    CIZGI = '#2a3647',
    YAZI2 = '#c3cdda',
    YAZI3 = '#8e9db1',
    YESIL = '#2e9d5b';
  const kutu = (x, y, w, h, r) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  g.fillStyle = ZEMIN;
  g.fillRect(0, 0, W, H);
  // başlık: HİSAR, birlik; sağda saat, yön ve tarih
  g.fillStyle = '#0b121c';
  g.fillRect(0, 0, W, 150);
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
  g.font = '800 46px ' + MONO;
  g.fillText(hm(now), W - 48, 78);
  g.fillStyle = YAZI2;
  g.font = '700 24px ' + F;
  g.fillText((yon === 'G' ? 'GİDİŞ' : 'DÖNÜŞ') + ' · ' + now.toLocaleDateString('tr-TR'), W - 48, 120);
  const sagW = Math.max(g.measureText((yon === 'G' ? 'GİDİŞ' : 'DÖNÜŞ') + ' · ' + now.toLocaleDateString('tr-TR')).width, 150);
  g.textAlign = 'left';
  g.fillStyle = '#fff';
  g.font = '800 44px ' + F;
  if (g.letterSpacing !== undefined) g.letterSpacing = '5px';
  g.fillText('HİSAR', 48, 74);
  if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
  g.fillStyle = YAZI2;
  g.font = '600 26px ' + F;
  g.fillText(gorselKisalt(g, 'İntikal durumu' + (CFG && CFG.u ? ' · ' + CFG.u : ''), W - 48 - 48 - sagW - 40), 48, 120);
  // harita
  const MY = 150,
    Fr = alt && alt.F ? alt.F : gorselCerceve(W, GORSEL_MH);
  gorselHaritaCiz(g, Fr, 0, MY, alt, F);
  // durum
  const total = CUM[CUM.length - 1];
  let n = -1;
  for (let k = 1; k < ORD.length; k++)
    if (!gecilen.has(k)) {
      n = k;
      break;
    }
  let Y = MY + Fr.mh + 72;
  const [d1, d2] = durumYazi();
  g.fillStyle = YESIL;
  g.beginPath();
  g.arc(64, Y - 15, 14, 0, 7);
  g.fill();
  {
    const bs = d1 + (d2 ? ' ' + d2.toLocaleLowerCase('tr-TR') : '');
    let fs = 46;
    g.fillStyle = '#fff';
    g.font = '800 ' + fs + 'px ' + F;
    while (fs > 30 && g.measureText(bs).width > W - 100 - 48) {
      fs -= 2;
      g.font = '800 ' + fs + 'px ' + F;
    }
    g.fillText(gorselKisalt(g, bs, W - 100 - 48), 100, Y);
  }
  const satir = (t, renk, font) => {
    if (!t) return;
    Y += 48;
    g.fillStyle = renk;
    g.font = font;
    g.fillText(gorselKisalt(g, t, W - 100 - 48), 100, Y);
  };
  const aracLL = gorselAracLL();
  const yer = aracLL ? gorselYerYazi(aracLL) : '';
  satir(yer ? 'Bulunulan yer: ' + yer : '', '#e8edf3', '600 32px ' + F);
  let mg = '';
  try {
    if (aracLL) mg = mgrsDen(+aracLL[0], +aracLL[1], 5);
  } catch (_) {}
  satir(mg ? 'MGRS ' + mg : '', YAZI3, '600 28px ' + MONO);
  satir(
    n >= 0 && total - prog >= YAKIN
      ? 'Sıradaki: ' + kod(n) + ' ' + ad(n) + ' · Saat ' + hm(now)
      : 'İntikal tamamlandı' + (bitisT ? ' · ' + now.toLocaleDateString('tr-TR') : '') + ' · Saat ' + hm(now),
    YAZI2,
    '600 30px ' + F
  );
  {
    const vy = gorselYerYazi(pointAt(WPD[last()]));
    satir('Varış: ' + kod(last()) + ' ' + ad(last()) + (vy ? ' · ' + vy : ''), YAZI2, '600 30px ' + F);
  }
  // göstergeler
  Y += 44;
  const bw = (W - 96 - 40) / 3,
    bh = 150;
  const hiz = speed != null ? Math.round(speed * 3.6) + ' km/sa' : '–';
  [
    [n >= 0 ? km(Math.max(0, WPD[n] - prog)) : '–', 'SIRADAKİ NOKTAYA'],
    [km(kalanYol(total)), 'KALAN YOL'],
    [hiz && hiz !== '–' ? hiz : '–', 'HIZ']
  ].forEach(([v, t], j) => {
    const x = 48 + j * (bw + 20);
    g.fillStyle = KUTU;
    g.strokeStyle = CIZGI;
    g.lineWidth = 2;
    kutu(x, Y, bw, bh, 22);
    g.fill();
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    let fs = 54;
    g.font = '800 ' + fs + 'px ' + MONO;
    while (g.measureText(v).width > bw - 24 && fs > 30) {
      fs -= 2;
      g.font = '800 ' + fs + 'px ' + MONO;
    }
    g.fillText(v, x + bw / 2, Y + 78);
    g.fillStyle = YAZI3;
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
    const hh = hv.length * 48 + 44;
    g.fillStyle = KUTU;
    g.strokeStyle = CIZGI;
    g.lineWidth = 2;
    kutu(48, Y, W - 96, hh, 22);
    g.fill();
    g.stroke();
    g.fillStyle = YAZI3;
    g.font = '700 22px ' + F;
    g.fillText('HAVA DURUMU', 72, Y + 36);
    hv.forEach((s, j) => {
      g.fillStyle = j ? YAZI2 : '#fff';
      g.font = (j ? '600 32px ' : '800 34px ') + F;
      g.fillText(gorselKisalt(g, s, W - 150), 72, Y + 80 + j * 48);
    });
    Y += hh + 24;
  }
  // nokta listesi: durum işareti, kod ve ad, bilinen saat
  const rows = Math.ceil(ORD.length / 2),
    rh = 50,
    cw = (W - 96) / 2,
    lh = rows * rh + 24;
  g.fillStyle = KUTU;
  g.strokeStyle = CIZGI;
  g.lineWidth = 2;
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
    g.fillStyle = s === 'gec' ? YESIL : s === 'bur' ? '#ffc94a' : 'transparent';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = s === 'sir' ? '#8a93a6' : s === 'gec' ? YESIL : '#ffc94a';
    g.stroke();
    const z = s === 'bur' ? 'şu an' : noktaSaati(k);
    g.font = '700 24px ' + MONO;
    const zw = z ? g.measureText(z).width + 16 : 0;
    g.fillStyle = s === 'sir' ? YAZI3 : '#fff';
    g.font = '700 25px ' + F;
    g.fillText(gorselKisalt(g, kod(k) + ' ' + ad(k), cw - 34 - 28 - zw), x + 34, y + 9);
    if (z) {
      g.font = '700 24px ' + MONO;
      g.fillStyle = s === 'bur' ? '#ffc94a' : '#7fd69c';
      g.textAlign = 'right';
      g.fillText(z, x + cw - 28, y + 9);
      g.textAlign = 'left';
    }
  });
  Y += lh + 36;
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
// Seçili harita türünün altlığı: {cv, tam, atf}. İnmezse aynı türün karo yedeği (güvenli modda yok: dış firmadan gelir), o da
// olmazsa öbür tür (uydu ↔ yol haritası; güvenli modda yol haritası telefonda indirilmiş olabilir). Hiçbiri olmazsa null
async function gorselAltlikGetir(tur, F) {
  const VK_A = GUV ? '© OpenStreetMap katkıcıları · OpenMapTiles' : '© OpenFreeMap · © OpenMapTiles · © OpenStreetMap',
    uydu = async () => Object.assign((await gorselKaroAltlik(F, ALTLIK.uydu)) || {}, { atf: 'Uydu görüntüsü © Esri' }),
    cizim = vk => async () => Object.assign((await gorselVkAltlik(F, vk)) || {}, { atf: VK_A }),
    yedek = STIL[tur] && STIL[STIL[tur].yedek],
    karo = async () => Object.assign((await gorselKaroAltlik(F, yedek.K)) || {}, { atf: yedek.atf });
  const sira = tur === 'uydu' ? [uydu, cizim('gunduz')] : [cizim(STIL[tur].vk)].concat(!GUV && yedek ? [karo] : [], [uydu]);
  for (const f of sira)
    try {
      const a = await f();
      if (a && a.cv) return a;
    } catch (_) {}
  return null;
}
// Durum görselini hazırlar: hemen (aynı görünümün altlığı daha önce indiyse onunla, değilse haritasız) çizer; sonra seçili harita
// türünün altlığını indirip yeniden çizer. Harita inmezse görsel düz zemin, il ve ilçe adlarıyla kalır.
async function gorselHazirla() {
  const no = (gorselHazirla.no = (gorselHazirla.no || 0) + 1);
  gorselBlob = null;
  if (!ORD || !ORD.length || !PTS || !PTS.length) {
    $('notImg').removeAttribute('src');
    gizle($('notImg'), true);
    gorselYansit();
    return;
  }
  const tur = gorselTur(),
    F = gorselCerceve(1080, GORSEL_MH),
    anah = [tur, GUV ? 1 : 0, F.z.toFixed(3), F.cx.toFixed(6), F.cy.toFixed(6)].join('|');
  const bas = async alt => {
    let b = null;
    try {
      b = await tuvalDosya(gorselCiz(alt));
    } catch (_) {}
    if (!b && alt)
      try {
        b = await tuvalDosya(gorselCiz(null));
      } catch (_) {}
    if (b && no === gorselHazirla.no) {
      gorselBlob = b;
      gorselGoster(b);
    }
  };
  if (GH.anah === anah && GH.cv) return bas({ cv: GH.cv, F: GH.F, atf: GH.atf });
  await bas(null);
  /* aynı anda tek indirme: süren varsa önce o biter (üst üste açılan çizim haritalar telefonun çizim belleğini tüketmesin) */
  while (GH.is) {
    try {
      await GH.is;
    } catch (_) {}
    if (no !== gorselHazirla.no) return;
    if (GH.anah === anah && GH.cv) return bas({ cv: GH.cv, F: GH.F, atf: GH.atf });
  }
  if (no !== gorselHazirla.no) return;
  const is = (GH.is = gorselAltlikGetir(tur, F));
  let alt = null;
  try {
    alt = await is;
  } catch (_) {
  } finally {
    if (GH.is === is) GH.is = null;
  }
  if (!alt) return;
  if (alt.tam) Object.assign(GH, { anah, cv: alt.cv, F, tur, atf: alt.atf });
  if (no === gorselHazirla.no) await bas({ cv: alt.cv, F, atf: alt.atf });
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
          : '<b>Bilgi notu boş</b><span>Bilgi notu biçiminde bölüm yok. Menü → Ayarlar → Bilgi notu biçimi’nden bölüm ekleyin.</span>') +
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
