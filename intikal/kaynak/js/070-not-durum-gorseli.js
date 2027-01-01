// ---- Anlık durum görseli ----
let gorselBlob = null;
function durumYazi() {
  const c = curIdx();
  if (nbBitti()) return [kod(last()) + ' ' + ad(last()), 'Yürüyüş bitiş noktasına ulaşıldı'];
  if (c >= 0)
    return [kod(c) + ' ' + ad(c), c === 0 ? 'Yürüyüş çıkış noktasında' : noktaOnde(c) ? 'Noktasına yaklaşıldı' : 'Noktasına ulaşıldı'];
  const lp = [...gecilen].sort((a, b) => b - a)[0];
  if (lp == null) return ['Harekete hazır', ''];
  return [kod(lp) + ' ' + ad(lp), lp === 0 ? 'Hareket edildi' : 'Geçildi'];
}
// Nokta daha 300 metreden uzakta, önde mi: 1,5 km kala "ulaşıldı", "şimdi" yazıyordu (v259)
function noktaOnde(k) {
  return k > 0 && WPD[k] - prog > 300;
}
/* ---- Bilgi notu görseli (v244) ----
   Harita gerçek haritadır ve telefonda seçili harita türüyle çizilir: uydu (görüntü, yollar, yer adları) ya da çizim harita (yol
   haritası, gece). Görünüm bütün güzergâhı ve aracın yerini kapsar; bütün noktalar kod ve adıyla yazılır (sığmayan yalnız koduyla),
   varış noktasının yanında en yakın ilçe yazar. Harita inmezse düz zemin üstüne il ve ilçe merkezlerinin adları (484) çizilir:
   görsel yine okunur. v248: üstte intikalin adı ve Türkiye üzerinde yeri; haritada gerçek araç (gidiş yönüne dönük) ve konvoydaki öbür
   araçlar; altında durum, yol çubuğu, göstergeler, yolun yükseltisi, saatli nokta listesi, hava ve araçlar. Ortak çizim araçları: 068. */
const GORSEL_P = 2.5; /* harita alanında bir ekran pikseli kaç görsel pikseli: yazılar telefon ekranındaki boyda okunur */
const GORSEL_MH = 820; /* harita alanının yüksekliği (görsel 1080 px geniş) */
const GH = {
  anah: '',
  cv: null,
  F: null,
  adsiz: false,
  tur: '',
  is: null
}; /* son inen harita altlığı (aynı görünüm yeniden indirilmez); is: süren indirme */
const tileCache = {};
// Web Mercator: [0, 1] aralığında dünya koordinatı
const gMerc = ll => {
  const la = (Math.max(-85, Math.min(85, +ll[0])) * Math.PI) / 180;
  return [(+ll[1] + 180) / 360, (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2];
};
// Aracın görseldeki yeri
function gorselAracLL() {
  try {
    return aracYeri();
  } catch (_) {
    return null;
  }
}
/* Haritaya çizilen yol, noktalar ve araç: şu an ekranda olan intikalinki. Geçmiş intikalinki kaydından gelir (205 gcHarita), biçimi aynıdır.
   gec: geçilen yol (araç kalkmadıysa boş) · kalan · N: noktalar · on: sıradaki ve bulunulan nokta · arac, yon, tip */
function gorselYol() {
  const i = idxAt(prog),
    here = pointAt(prog);
  return {
    gec: prog > 0 ? R.slice(0, i + 1).concat([here]) : [],
    kalan: [here].concat(R.slice(i + 1)),
    N: ORD.map((_, k) => ({ ll: noktaYeri(k), kod: kod(k), ad: ad(k), s: st(k) })),
    on: [nextIdx(), curIdx()],
    arac: gorselAracLL() || here,
    yon: gorselYon(),
    tip: anaArac().tip
  };
}
// Haritanın görünümü: bütün güzergâh ve araç, kenarlarda yazı payıyla. z: 256 piksellik karoya göre kesirli yakınlık.
// plan: çizelgenin haritası (202), araç girmez. v: çizilecek kayıt (gorselYol biçiminde); yoksa ekrandaki intikal
function gorselCerceve(mw, mh, P = GORSEL_P, plan, v) {
  const L_ = v
      ? v.gec.concat(
          v.kalan,
          v.N.map(n => n.ll)
        )
      : R.concat(ORD.map((_, k) => noktaYeri(k))),
    a = !plan && (v ? v.arac : gorselAracLL());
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
  return { z: Math.max(3, Math.min(15, z)), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, P, mw, mh, plan, v };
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
// Bir yerin en yakın ilçe merkezi, haritadaki nokta yazısının sonuna: " · Ad" ya da " · Ad yakını"; noktanın adında geçiyorsa boş
function gorselIlce(ll, adi) {
  try {
    const y = ilceYakin(ll);
    if (
      !y ||
      y.d > 60000 ||
      String(adi || '')
        .toLocaleLowerCase('tr')
        .includes(y.ad.toLocaleLowerCase('tr'))
    )
      return '';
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
  g.fillStyle = '#4a4539';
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
// yerine il ve ilçe adları çizilir)
async function gorselVkAltlik(F, stil) {
  if (!vkVarMi() || (!GUV && vkSorunlu())) return null;
  const orta = [(Math.atan(Math.sinh(Math.PI * (1 - 2 * F.cy))) * 180) / Math.PI, F.cx * 360 - 180];
  try {
    await vkYukle();
  } catch (_) {
    return null;
  }
  const kap = document.createElement('div');
  kap.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + F.mw / F.P + 'px;height:' + F.mh / F.P + 'px;pointer-events:none';
  document.body.appendChild(kap);
  let m = null,
    kare = 0;
  try {
    m = new maplibregl.Map({
      container: kap,
      center: [orta[1], orta[0]],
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
      hata = 0,
      goruntu = 0,
      tur = 0;
    m.on('error', e => {
      /* ayrıntı (z14) ve arazi gölgesi parçaları her yerde yoktur: eksikleri hata sayılmaz (ana haritadaki gibi) */
      if (e && (e.sourceId === 'ayrinti' || e.sourceId === 'arazi')) return;
      hata++;
      if (e && e.tile) vkEksik(m, e.tile);
      m.triggerRepaint();
    });
    m.on('data', e => {
      if (e.dataType === 'source' && e.tile && e.sourceId === 'uydu') goruntu++;
    });
    let stilGeldi = false;
    m.on('style.load', () => (stilGeldi = true));
    vkStilKur(m, stil);
    await new Promise(coz => {
      const t = setTimeout(coz, 12000);
      const bitti = () => {
        // gelmeyen parçalar iki kez daha istenir (zayıf çekim)
        if (hata && tur++ < 2) {
          hata = 0;
          if (vkEksikIste(m, true)) return m.once('idle', bitti);
        }
        bosta = true;
        clearTimeout(t);
        coz();
      };
      m.once('idle', bitti);
      // son gelen yanıt hataysa (arazi gölgesi telefonda yok) harita kendisi kare çizmez, "idle" hiç gelmezdi: rapor haritasız kalıyordu
      kare = setInterval(() => m.loaded() && m.triggerRepaint(), 250);
    });
    // süre dolduğunda birkaç parçası eksik harita da kullanılır (boşsa aşağıdaki renk denetimi eler)
    if (!stilGeldi || (stil === 'uydu' && !goruntu)) return null;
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
    clearInterval(kare);
    try {
      if (m) m.remove();
    } catch (_) {}
    kap.remove();
  }
}
// Harita alanını çizer: altlık (yoksa düz zemin ve il/ilçe adları), güzergâh, noktalar ve yazıları, konvoydaki araçlar, bu araç
function gorselHaritaCiz(g, F, ox, oy, alt) {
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
    g.fillStyle = '#e6eaf0';
    g.fillRect(0, 0, mw, mh);
  }
  // güzergâh: gölge, koyu kenar, kalan mavi, geçilen yeşil (ana haritadaki gibi, css --yol…); kalan yolda gidiş yönü okları
  const V = F.v || gorselYol(),
    { gec, kalan } = V,
    varis = V.N.length - 1;
  const cizgi = (pts, renk, w) => {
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
  };
  g.shadowColor = 'rgba(0,0,0,.55)';
  g.shadowBlur = 16;
  g.shadowOffsetY = 4;
  cizgi(gec.concat(kalan), '#0d2c5e', 19);
  g.shadowColor = 'transparent';
  g.shadowBlur = g.shadowOffsetY = 0;
  cizgi(kalan, '#3a86ff', 12);
  if (gec.length) cizgi(gec, '#46b580', 12);
  gorselOklar(g, kalan.map(pr));
  // yazılar üst üste binmesin: yerleşen her kutu (araç, nokta, yazı) burada tutulur
  const kutu = [];
  const cak = r => kutu.some(k => r.x < k.x + k.w && r.x + r.w > k.x && r.y < k.y + k.h && r.y + r.h > k.y);
  // yazının yeri: noktanın sağı, solu, üstü, altı ve çaprazları; yakında yer yoksa biraz uzakta (noktaya ince çizgiyle bağlanır)
  const yerlestir = (x, y, w, h) => {
    for (const d of [1, 2.5]) {
      const A = [
        [x + 24 * d, y - h / 2],
        [x - 24 * d - w, y - h / 2],
        [x - w / 2, y - 26 * d - h],
        [x - w / 2, y + 26 * d],
        [x + 20 * d, y - h - 20 * d],
        [x - w - 20 * d, y - h - 20 * d],
        [x + 20 * d, y + 20 * d],
        [x - w - 20 * d, y + 20 * d]
      ];
      for (const [ax, ay] of A) {
        const r = { x: ax, y: ay, w, h, uzak: d > 1 };
        if (ax < 10 || ay < 10 || ax + w > mw - 10 || ay + h > mh - 44 || cak(r)) continue;
        kutu.push(r);
        return r;
      }
    }
    return null;
  };
  const [ux, uy] = pr(V.arac);
  if (!F.plan) kutu.push({ x: ux - 50, y: uy - 50, w: 100, h: 100 });
  const NK = V.N.map(n => {
    const [x, y] = pr(n.ll);
    kutu.push({ x: x - 17, y: y - 17, w: 34, h: 34 });
    return { x, y, s: F.plan ? 'sir' : n.s };
  });
  NK.forEach((p, k) => {
    const son = k === varis;
    g.beginPath();
    g.arc(p.x, p.y, p.s === 'bur' || son ? 18 : 14, 0, 7);
    g.fillStyle = p.s === 'gec' ? '#46b580' : p.s === 'bur' ? '#ffc94a' : son ? '#d9363e' : '#fff';
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = p.s === 'gec' || son ? '#fff' : '#0f1626';
    g.stroke();
  });
  // nokta yazıları: önce varış, çıkış, sıradaki ve bulunulan; sonra öbürleri sırayla. Sığmayan yalnız koduyla, o da sığmazsa yazısız
  const sira = [varis, 0, ...V.on].filter((k, j, a) => k >= 0 && a.indexOf(k) === j);
  for (let k = 0; k <= varis; k++) if (!sira.includes(k)) sira.push(k);
  g.textBaseline = 'middle';
  const F1 = '800 27px ' + TV.F,
    F2 = '700 29px ' + TV.F;
  sira.forEach(k => {
    const p = NK[k],
      adi = String(V.N[k].ad || '').trim(),
      kd = String(V.N[k].kod || '').trim();
    g.font = F1;
    const w1 = kd ? g.measureText(kd).width + 24 : 0;
    g.font = F2;
    const t2 = tvKisalt(g, adi + (k === varis ? gorselIlce(V.N[k].ll, adi) : ''), kd ? 520 : 560),
      w2 = t2 ? g.measureText(t2).width : 0;
    let r = w2 ? yerlestir(p.x, p.y, w1 + w2 + 32, 54) : null,
      kisa = !r;
    if (!r && w1) r = yerlestir(p.x, p.y, w1 + 12, 48);
    if (!r) return;
    if (r.uzak) {
      /* uzaktaki yazı noktasına bağlanır: noktadan kutunun en yakın yerine */
      const bx = Math.max(r.x, Math.min(p.x, r.x + r.w)),
        by = Math.max(r.y, Math.min(p.y, r.y + r.h));
      g.lineCap = 'round';
      [
        ['#0f1626', 7],
        ['#fff', 3]
      ].forEach(([c, w]) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(bx, by);
        g.stroke();
      });
    }
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = 12;
    g.shadowOffsetY = 3;
    tvKutu(g, r.x, r.y, r.w, r.h, 14, '#0f1626');
    g.shadowColor = 'transparent';
    g.shadowBlur = g.shadowOffsetY = 0;
    tvKutu(g, r.x, r.y, r.w, r.h, 14, null, 'rgba(255,255,255,.24)');
    let x = r.x + (w1 ? 6 : 14);
    if (w1) {
      tvKutu(g, x, r.y + 6, w1, r.h - 12, 9, p.s === 'gec' ? '#1f8f50' : p.s === 'bur' ? '#ffc94a' : k === varis ? '#c5303a' : '#3a4a66');
      g.font = F1;
      g.fillStyle = p.s === 'bur' ? '#1c1705' : '#fff';
      g.fillText(kd, x + 12, r.y + r.h / 2 + 1);
      x += w1 + 11;
    }
    if (!kisa) {
      g.font = F2;
      g.fillStyle = '#fff';
      g.fillText(t2, x, r.y + r.h / 2 + 1);
    }
  });
  // konvoydaki öbür araçlar (son 15 dakikada konumu gelenler): üstten görünüş, yer varsa plakası
  (F.plan || F.bitti || F.v ? [] : gorselAraclar()).forEach(o => {
    const [x, y] = pr(o.ll);
    if (x < 30 || x > mw - 30 || y < 30 || y > mh - 60 || Math.hypot(x - ux, y - uy) < 60) return;
    gorselAracIsaret(g, x, y, 27, o.u, o.yon, o.ik, '#1f6fd6');
    kutu.push({ x: x - 30, y: y - 30, w: 60, h: 60 });
    if (!o.plaka) return;
    g.font = '800 24px ' + TV.F;
    const t = tvKisalt(g, o.plaka, 210),
      r = yerlestir(x, y, g.measureText(t).width + 26, 42);
    if (!r) return;
    tvKutu(g, r.x, r.y, r.w, r.h, 9, '#fff', '#1f6fd6');
    g.fillStyle = '#111a2b';
    g.fillText(t, r.x + 13, r.y + r.h / 2 + 1);
  });
  // harita inmediyse ya da yazısızsa (uydu karoları) yer adları telefondaki listelerden: ülkeler, il ve ilçe merkezleri, yurt dışındaki
  // şehirler (yalnız görünen alandakiler; noktaların yazılarının üstüne binmez)
  const adsiz = !!(alt && alt.cv && alt.adsiz);
  if (!(alt && alt.cv) || adsiz)
    try {
      let n_ = 0;
      const YD = yadListe()
        .filter(y => (y.t === 'u' ? F.z <= 6.5 : y.t === 'y' ? F.z > 6.5 : y.t === '2' ? F.z >= 6 : y.t === '3' ? F.z >= 7.5 : true))
        .map(y => ({ ad: y.ad, la: y.la, lo: y.lo, il: y.t !== '2' && y.t !== '3', ulke: y.t === 'u' || y.t === 'y', deniz: y.t === 'd' }));
      if (F.z <= 7) YD.push({ ad: 'Türkiye', la: 39.05, lo: 35.3, il: true, ulke: true });
      const L_ = YD.concat(ilceListe().filter(x => x.il || F.z >= 7.5))
        .map(x => ({ x, p: pr([x.la, x.lo]) }))
        .filter(o => o.p[0] > 20 && o.p[0] < mw - 20 && o.p[1] > 20 && o.p[1] < mh - 60)
        .sort((a, b) => (b.x.ulke ? 2 : 0) + (b.x.il ? 1 : 0) - (a.x.ulke ? 2 : 0) - (a.x.il ? 1 : 0));
      g.lineJoin = 'round';
      L_.forEach(({ x, p }) => {
        if (n_ >= 45) return;
        g.font = (x.ulke ? '800 38px ' : x.deniz ? 'italic 600 30px ' : x.il ? '800 32px ' : '600 26px ') + TV.F;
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
          .find(o => o.x > 8 && o.y > 8 && o.x + o.w < mw - 8 && o.y + o.h < mh - 44 && !cak(o));
        if (!r) return;
        n_++;
        kutu.push(r);
        if (!x.ulke && !x.deniz) {
          g.fillStyle = adsiz ? '#fff' : '#4a4f57';
          g.beginPath();
          g.arc(p[0], p[1], x.il ? 7 : 5, 0, 7);
          g.fill();
        }
        g.lineWidth = 7;
        g.strokeStyle = adsiz ? 'rgba(10,14,8,.88)' : 'rgba(255,255,255,.92)';
        g.strokeText(x.ad, r.x + 4, r.y + h / 2);
        g.fillStyle = adsiz ? (x.deniz ? '#b5d8fb' : '#fff') : x.deniz ? '#3f6fae' : x.il ? '#20242b' : '#3b4048';
        g.fillText(x.ad, r.x + 4, r.y + h / 2);
      });
    } catch (_) {}
  // bu araç: üstten görünüş, gidiş yönüne dönük; biten intikalde varış noktasında
  if (!F.plan) gorselAracIsaret(g, ux, uy, 44, aracUst(V.tip), V.yon, aracTipIk(V.tip), '#1f6fd6', true);
  // Görselde harita kaynağı yazılmaz (kullanıcının isteği, v248): görsel birlik içinde gönderilir. Kaynak, uygulamadaki haritanın
  // köşesinde yazılıdır (haritaların kullanım koşulu); oradan kaldırılmaz.
  g.textBaseline = 'alphabetic';
  g.restore();
}
// Kalan yolun üstündeki gidiş yönü okları (P: görsel noktaları)
function gorselOklar(g, P) {
  let yol = 70;
  g.save();
  g.strokeStyle = 'rgba(255,255,255,.95)';
  g.lineWidth = 4;
  g.lineCap = g.lineJoin = 'round';
  for (let i = 1; i < P.length; i++) {
    const [x0, y0] = P[i - 1],
      dx = P[i][0] - x0,
      dy = P[i][1] - y0,
      d = Math.hypot(dx, dy);
    if (!d) continue;
    while (yol <= d) {
      g.save();
      g.translate(x0 + (dx * yol) / d, y0 + (dy * yol) / d);
      g.rotate(Math.atan2(dy, dx));
      g.beginPath();
      g.moveTo(-3, -4);
      g.lineTo(2, 0);
      g.lineTo(-3, 4);
      g.stroke();
      g.restore();
      yol += 78;
    }
    yol -= d;
  }
  g.restore();
}
// Aracın yönü (derece): yolda giderken pusula/konum yönü, yoksa güzergâhın o yerdeki yönü
function gorselYon() {
  const r = R.length > 1 ? rotaYonu(Math.min(prog, CUM[CUM.length - 1] - 300)) : null;
  return r == null ? 0 : r;
}
// Haritadaki araç işareti: beyaz daire içinde üstten görünüş (bilinmeyen tipte simgesi); r: dairenin yarıçapı
function gorselAracIsaret(g, x, y, r, ust, yon, simge, renk, hale) {
  g.save();
  if (hale) {
    g.fillStyle = 'rgba(47,128,237,.26)';
    g.beginPath();
    g.arc(x, y, r * 1.55, 0, 7);
    g.fill();
  }
  g.shadowColor = 'rgba(0,0,0,.5)';
  g.shadowBlur = 14;
  g.shadowOffsetY = 4;
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = Math.max(4, r * 0.13);
  g.strokeStyle = renk;
  g.stroke();
  if (!(ust && tvCiz(g, 'u-' + ust, x, y, r * 1.62, { don: yon || 0 })))
    tvCiz(g, 'i-' + (simge || 'konvoy'), x, y, r * 1.15, { renk: '#111a2b', kal: 2.2 });
  g.restore();
}
// Konvoydaki öbür araçlar (480): konumu son 15 dakikada gelenler {ll, yon, u, ik, plaka}
function gorselAraclar() {
  try {
    return (AR.L || [])
      .filter(o => o && o.ll && o.tur !== 'kisi' && o.tur !== 'bagimsiz' && Date.now() - o.t < 15 * 60000)
      .slice(0, 12)
      .map(o => {
        const M = AR.M[o.c];
        return {
          ll: o.ll,
          u: aracUst(o.tip),
          ik: aracTipIk(o.tip, o.tur),
          yon: M && M.hd != null ? M.hd : o._d != null ? rotaYonu(o._d) : gorselYon(),
          plaka: String(o.plaka || '').trim()
        };
      });
  } catch (_) {
    return [];
  }
}
/* Yol boyunca yükselti (v248): kendi sitemizdeki yükselti verisinden (harita-tr/dem, 8. kademe; istek konum taşımaz, inmişse çevrimdışı
   da çalışır). {h: [m…], en, enk} ya da null; aynı güzergâh yeniden hesaplanmaz */
const GY = { anah: '', v: null };
async function gorselYukselti() {
  try {
    const top = CUM[CUM.length - 1],
      anah = [yon, R.length, Math.round(top), R[0], R[R.length - 1]].join('|');
    if (GY.anah === anah) return GY.v;
    GY.anah = '';
    GY.v = null; // önceki güzergahın yükseltisi bu görselde kalmasın
    if (!(top > 3000)) return null;
    const n = 150,
      H = [];
    for (let i = 0; i <= n; i++) H.push(await rakimAl(pointAt((top * i) / n), 8));
    if (H.filter(h => h == null).length > n * 0.1) return null;
    for (let i = 0; i <= n; i++) if (H[i] == null) H[i] = i ? H[i - 1] : H.find(h => h != null);
    /* veri arazinindir, yol yarma ve köprüyle daha düzdür: yumuşatılır */
    const h = H.map((_, i) => {
      const D = H.slice(Math.max(0, i - 2), i + 3);
      return D.reduce((a, b) => a + b, 0) / D.length;
    });
    GY.anah = anah;
    return (GY.v = { h, en: Math.max(...h), enk: Math.min(...h) });
  } catch (_) {
    return null;
  }
}
// Görselin bilgileri: durum, yer, göstergeler, noktalar, hava, araçlar (çizimden ayrı; eksik olan boş kalır)
function gorselVeri() {
  const top = CUM[CUM.length - 1],
    bitti = nbBitti(),
    dene = (f, y) => {
      try {
        const v = f();
        return v == null ? y : v;
      } catch (_) {
        return y;
      }
    },
    vr = varisAni(),
    bitT = bitti ? vr || dene(() => nbSonOlay(EV), 0) : 0,
    an = new Date(bitT || Date.now()),
    molada = bitti ? null : dene(() => yolMola(), null),
    yola = prog > 0 || gecilen.size > 0,
    // izlenen konvoydan konum gelmiyor ya da takip durduruldu: "şimdi" yerine son konumun saati yazılır; hız ve varış saati uydurulmaz
    sonT = bitti ? 0 : yayinKesik() ? CS.taban.t : durduT(),
    sonK = sonT ? saatTarih(sonT) : '';
  let n = -1;
  for (let k = 1; k < ORD.length; k++)
    if (!gecilen.has(k)) {
      n = k;
      break;
    }
  const [d1, d2] = durumYazi(),
    ll = gorselAracLL(),
    V = {
      top,
      bitti,
      an,
      yola,
      n: bitti ? -1 : n,
      prog: bitti ? top : prog,
      baslik: rotaAdi() || 'İntikal durumu',
      ton: bitti ? 'bitti' : molada ? 'mola' : yola ? 'yol' : 'hazir',
      kon: !!(molada && molada.kon),
      durum: bitti
        ? 'İntikal tamamlandı'
        : molada
          ? molada.kon
            ? 'Konaklama'
            : 'Molada'
          : d2 === 'Hareket edildi'
            ? 'Yola çıkıldı'
            : d1 + (d2 ? ' ' + d2.toLocaleLowerCase('tr-TR') : ''),
      // gün, kalıcı belgede tarihle yazar ("23 Ara 08.00"); ekrandaki "yarın" ertesi gün okununca yanıltır
      durumEk: molada
        ? molada.kon && molada.kalk
          ? 'Kalkış ' + saatTarih(molada.kalk)
          : (molada.kon ? 'Başlangıç ' : 'Mola başlangıcı ') + saatTarih(molada.ts)
        : bitti && vr
          ? 'Saat ' + hm(bitT)
          : sonK && 'Son konum ' + sonK,
      yer: ll ? gorselYerYazi(ll) : '',
      mgrs: ll ? dene(() => mgrsDen(+ll[0], +ll[1], 5), '') : ''
    };
  const kalk = cikisKalkis(); // çıkışta konaklanıyor (252)
  if (!yola) {
    if (!molada) V.durum = 'Harekete hazır';
    V.yer = gorselYerYazi(pointAt(0)) || V.yer;
  }
  const hiz = speed != null && !sonK ? Math.round(speed * 3.6) : null,
    kal = kalanYol(top);
  if (bitti) {
    const o = dene(() => intikalOzet(), {});
    V.G = [
      ['bayrak', 'Varış', vr ? hm(vr) : '–'], // varışı yazılmadıysa son geçişin saati "varış" diye yazılmaz (v259)
      o.surus ? ['sure', 'Yolda geçen süre', sureYaz(o.surus)] : ['sure', 'Toplam süre', o.sure > 60000 ? sureYaz(o.sure) : '–'],
      ['rota', 'Yol', km(top)],
      ['hiz', 'Ortalama hız', o.oh ? o.oh + ' km/sa' : '–']
    ];
  } else {
    const va = yola && !sonK ? dene(() => eta(last()), 0) : 0,
      plan = kalk || dene(() => dtgZaman(yon === 'G' ? N().tG : N().tD), 0);
    V.G = yola
      ? [
          ['bayrak', 'Tahmini varış', va ? saatTarih(va) : '–'],
          ['sure', 'Kalan süre', va ? sureYaz(Math.max(0, kalanSurus())) : '–'],
          ['rota', 'Kalan yol', km(kal)],
          ['hiz', 'Hız', hiz != null ? hiz + ' km/sa' : '–']
        ]
      : [
          plan
            ? ['saat', 'Planlı hareket', saatTarih(plan)]
            : ['saat', 'Şimdi çıkılsa', saatTarih(Date.now() + (top / ortHiz(top)) * 1000) + ' varış'],
          ['sure', 'Yol süresi', '~' + sureYaz((top / ortHiz(top)) * 1000)],
          ['rota', 'Yol', km(top)],
          ['konum', 'Nokta', String(ORD.length)]
        ];
  }
  // noktaların havası: hava kutusunun sorduğu ilerideki noktalar (240 havaYerleri: ilk kayıt bulunulan yer)
  const HV = {};
  dene(() => {
    if (HAVA && HAVA.l && Date.now() - HAVA.t < 2 * 3600e3)
      HAVA.l.slice(1).forEach(h => {
        const k = ORD.findIndex((_, j) => kod(j) + ' ' + ad(j) === h.ad);
        if (k >= 0 && h.t != null) HV[k] = { s: havaSimge(h, havaGeceMi(pointAt(WPD[k]), Date.now())), t: Math.round(h.t) };
      });
  });
  V.N = ORD.map((_, k) => {
    const s = bitti ? 'gec' : st(k),
      z = noktaAni(k);
    return {
      k,
      s,
      kod: String(kod(k) || ''),
      ad: ad(k),
      d: WPD[k],
      mola: konakNoktasi(k) ? 2 : mola(k),
      saat:
        s === 'bur' && !noktaOnde(k)
          ? sonK || (!k && kalk ? saatTarih(kalk) : 'şimdi')
          : s === 'gec'
            ? z
              ? saatTarih(z, +an)
              : ''
            : yola && !sonK
              ? '~' + saatTarih(eta(k), +an)
              : '',
      hava: s === 'gec' ? null : HV[k] || null
    };
  });
  V.hava = dene(() => {
    if (!HAVA || !HAVA.l || !HAVA.l[0] || Math.abs((bitT || Date.now()) - HAVA.t) > HAVA_NOT_ESKI) return null; // biten intikalde varıştaki hava
    const h = HAVA.l[0];
    return {
      s: havaSimge(h, havaGeceMi(HAVA.ll, Date.now()), true),
      t: havaDerece(h.t),
      ad: h.desc || WMO[h.c] || '–',
      gorus: gorusYaz(h.g),
      yol: yolDurumu(h),
      yagis: yagisYaz(h, true),
      saat: hm(HAVA.t)
    };
  }, null);
  // konvoyun araçları: bilgi notundaki araçlar; orada yoksa bu telefonun aracı ve konvoya katılan araçlar
  V.A = dene(() => {
    const D = (Array.isArray(N().arac) ? N().arac : [])
      .filter(a => a && (nbS(a.tip) || nbS(a.plaka)))
      .map(a => ({ tip: nbS(a.tip), plaka: nbS(a.plaka) }));
    nbKatilan().forEach(o => {
      const p = nbS(o.plaka).replace(/\s/g, '').toUpperCase();
      if (!p || D.some(x => x.plaka.replace(/\s/g, '').toUpperCase() === p)) return;
      D.push({ tip: nbS(o.tip), plaka: nbS(o.plaka) });
    });
    return D;
  }, []);
  return V;
}
const GR = {
  zemin: '#0a101d',
  kart: '#131c2e',
  kenar: '#2a3852',
  yazi: '#f8fafd',
  yazi2: '#ccd5e3',
  yazi3: '#98a5ba',
  altin: '#e0bd6e',
  bitti: '#46b580',
  yol: '#46b580',
  mola: '#ffb04d',
  hazir: '#6aa8ff'
};
// Görseli çizer. alt: inen harita altlığı ({cv, F, adsiz}); verilmezse harita yerine düz zemin ve il/ilçe adları. yk: yükselti (gorselYukselti).
// Boy, telefon ekranına (1080 × ≈2340) tam sığacak kadar tutulur: büyütmeden okunur
function gorselCiz(alt, yk) {
  const W = 1080,
    M = 32,
    IW = W - 2 * M,
    V = gorselVeri(),
    cv = document.createElement('canvas');
  cv.width = W;
  cv.height = 3400;
  const g = cv.getContext('2d');
  g.fillStyle = GR.zemin;
  g.fillRect(0, 0, W, cv.height);
  let Y = gorselBaslik(g, V, W, M);
  const Fr = alt && alt.F ? alt.F : gorselCerceve(W, GORSEL_MH);
  gorselHaritaCiz(g, Fr, 0, Y, alt);
  Y += Fr.mh;
  // haritanın altında ince renkli şerit: durum rengi
  g.fillStyle = GR[V.ton];
  g.fillRect(0, Y, W, 8);
  Y += 24;
  Y = gorselDurum(g, V, M, Y, IW) + 16;
  Y = gorselGosterge(g, V, M, Y, IW) + 16;
  if (yk) Y = gorselYukseltiCiz(g, V, yk, M, Y, IW) + 16;
  Y = gorselNoktalar(g, V, M, Y, IW) + 16;
  Y = gorselHavaArac(g, V, M, Y, IW) + 30;
  g.fillStyle = GR.altin;
  g.fillRect(M, Y - 7, 48, 5);
  tvYaz(g, 'HİSAR İNTİKAL', M + 64, Y + 4, { b: 21, k: 800, r: GR.altin, a: 3 });
  tvYaz(g, V.an.toLocaleDateString('tr-TR') + ' · ' + hm(V.an), W - M, Y + 4, { b: 21, k: 600, r: GR.yazi3, h: 'right' });
  Y += 26;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = Math.min(cv.height, Math.round(Y));
  out.getContext('2d').drawImage(cv, 0, 0);
  return out;
}
// Başlık: birlik, Türkiye üzerinde güzergâh, intikalin adı, yön ve tarih. Yüksekliği döndürür
function gorselBaslik(g, V, W, M) {
  // başlık bir satıra 46 piksele kadar küçülerek sığar; sığmazsa " – " yerinden iki satıra bölünür
  let S = [V.baslik],
    b = 62;
  const olc = () => ((g.font = '800 ' + b + 'px ' + TV.F), g.measureText(V.baslik).width > W - 2 * M);
  while (olc() && b > 46) b -= 2;
  if (olc()) {
    const i = V.baslik.lastIndexOf(' – ');
    if (i > 0) S = [V.baslik.slice(0, i + 2), V.baslik.slice(i + 3)];
  }
  const H = 212 + S.length * 64,
    z = g.createLinearGradient(0, 0, 0, H);
  z.addColorStop(0, '#0e1d38');
  z.addColorStop(1, '#234675');
  g.fillStyle = z;
  g.fillRect(0, 0, W, H);
  tvKontur(g, 0, 0, W, H, '#f3dda0', 0.13);
  tvTurkiye(g, W - M - 350, 12, 350, V.top ? R : null);
  tvYaz(g, ORNEK ? 'ÖRNEK SÜRÜŞ' : 'HİSAR', M, 66, { b: 42, k: 800, r: GR.altin, a: 7 }); // 398
  tvYaz(g, (CFG && CFG.u) || 'İntikal durumu', M, 106, { b: 27, k: 700, r: GR.yazi2, w: 580, en: 22 });
  S.forEach((t, i) => tvYaz(g, t, M, 194 + i * 64, { b, k: 800, w: W - 2 * M, en: 34 }));
  const yn = yon === 'G' ? '→ GİDİŞ' : '← DÖNÜŞ';
  g.font = '800 22px ' + TV.F;
  const yw = g.measureText(yn).width + 32,
    dy = H - 24;
  tvKutu(g, M, dy - 29, yw, 40, 20, 'rgba(224,189,110,.14)', 'rgba(224,189,110,.6)');
  tvYaz(g, yn, M + 16, dy - 1, { b: 22, k: 800, r: GR.altin });
  tvYaz(
    g,
    V.an.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }) + ' · saat ' + hm(V.an),
    M + yw + 18,
    dy,
    {
      b: 28,
      k: 600,
      r: GR.yazi2,
      w: W - 2 * M - yw - 18
    }
  );
  return H;
}
// Durum kartı: ne olduğu, nerede olduğu (en yakın ilçe, MGRS); altında çıkıştan varışa yol ve yolun üstünde araç
function gorselDurum(g, V, x, y, w) {
  const h = 288,
    renk = GR[V.ton],
    cx = x + 66,
    cy = y + 66;
  tvKutu(g, x, y, w, h, 26, GR.kart, GR.kenar);
  g.save();
  g.beginPath();
  tvKose(g, x, y, w, h, 26);
  g.clip();
  const z = g.createLinearGradient(x, 0, x + 460, 0);
  z.addColorStop(0, renk + '3c');
  z.addColorStop(1, renk + '00');
  g.fillStyle = z;
  g.fillRect(x, y, w, 132);
  g.restore();
  g.fillStyle = renk;
  g.beginPath();
  g.arc(cx, cy, 40, 0, 7);
  g.fill();
  tvCiz(g, 'i-' + (V.kon ? 'otel' : { bitti: 'damali-bayrak', mola: 'kahve', yol: 'navigasyon', hazir: 'onay' }[V.ton]), cx, cy, 44, {
    renk: '#0a101d',
    kal: 2.4
  });
  const tx = x + 128,
    tw = w - 128 - 28;
  let ew = 0;
  if (V.durumEk) ew = tvYaz(g, V.durumEk, x + w - 28, y + 60, { b: 27, k: 700, r: renk, h: 'right' }) + 20;
  tvYaz(g, V.durum, tx, y + 62, { b: 44, k: 800, w: tw - ew, en: 30 });
  tvYaz(g, [V.yer, V.mgrs ? 'MGRS ' + V.mgrs : ''].filter(Boolean).join(' · '), tx, y + 104, { b: 28, k: 600, r: GR.yazi2, w: tw, en: 21 });
  // yol: asfalt, geçilen kısım yeşil, kesikli şerit çizgisi, noktalar
  const yx = x + 42,
    yw = w - 84,
    yy = y + 184,
    yh = 38,
    o = Math.max(0, Math.min(1, V.prog / Math.max(1, V.top))),
    px = yx + yw * o;
  tvKutu(g, yx - 14, yy, yw + 28, yh, yh / 2, '#343e2e');
  if (o > 0) {
    g.save();
    g.beginPath();
    tvKose(g, yx - 14, yy, yw + 28, yh, yh / 2);
    g.clip();
    const z2 = g.createLinearGradient(yx, 0, px, 0);
    z2.addColorStop(0, '#1f6a48');
    z2.addColorStop(1, '#46b580');
    g.fillStyle = z2;
    g.fillRect(yx - 14, yy, px - yx + (o < 1 ? 14 : 28), yh);
    g.restore();
  }
  g.save();
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 3;
  g.setLineDash([18, 16]);
  g.beginPath();
  g.moveTo(yx + 6, yy + yh / 2);
  g.lineTo(yx + yw - 6, yy + yh / 2);
  g.stroke();
  g.restore();
  V.N.forEach(p => {
    const nx = yx + (yw * p.d) / Math.max(1, V.top),
      uc = p.k === 0 || p.k === V.N.length - 1;
    g.beginPath();
    g.arc(nx, yy + yh / 2, uc ? 14 : 9, 0, 7);
    g.fillStyle = p.s === 'gec' ? '#eafff2' : p.s === 'bur' ? '#ffc94a' : '#fff';
    g.fill();
    g.lineWidth = uc ? 6 : 4;
    g.strokeStyle = p.s === 'gec' ? '#1f6a48' : p.k === V.N.length - 1 ? '#d9363e' : '#0a101d';
    g.stroke();
  });
  // araç yolun üstünde, gidiş yönüne (sağa) dönük
  {
    const t = anaArac().tip,
      u = aracUst(t),
      ax = Math.max(yx + 24, Math.min(yx + yw - 24, px));
    g.save();
    g.shadowColor = 'rgba(0,0,0,.6)';
    g.shadowBlur = 14;
    if (!(u && tvCiz(g, 'u-' + u, ax, yy + yh / 2, 104, { don: 90 }))) {
      g.fillStyle = '#1f6fd6';
      g.beginPath();
      g.arc(ax, yy + yh / 2, 32, 0, 7);
      g.fill();
      g.shadowColor = 'transparent';
      tvCiz(g, 'i-' + (t ? aracTipIk(t) : 'konvoy'), ax, yy + yh / 2, 40, { kal: 2.2 });
    }
    g.restore();
    if (V.yola && !V.bitti)
      tvYaz(g, '%' + Math.round(o * 100), Math.max(yx + 40, Math.min(yx + yw - 40, ax)), yy - 14, { b: 30, k: 800, h: 'center' });
  }
  const son = V.N[V.N.length - 1],
    orta = V.bitti ? 'Yol tamamlandı' : V.yola ? km(V.prog) + ' geçildi, ' + km(kalanYol(V.top)) + ' kaldı' : '';
  const ow = orta ? tvYaz(g, orta, x + w / 2, y + h - 20, { b: 25, k: 600, r: GR.yazi3, h: 'center' }) : 0,
    uw = (w - ow) / 2 - 48;
  tvYaz(g, V.N[0].ad, x + 28, y + h - 20, { b: 28, k: 700, w: uw, en: 21 });
  tvYaz(g, son.ad, x + w - 28, y + h - 20, { b: 28, k: 700, w: uw, en: 21, h: 'right' });
  return y + h;
}
// Dört gösterge kutusu
function gorselGosterge(g, V, x, y, w) {
  const ara = 16,
    bw = (w - ara * 3) / 4,
    h = 134;
  V.G.forEach(([ik_, t, v], i) => {
    const bx = x + i * (bw + ara);
    tvKutu(g, bx, y, bw, h, 22, GR.kart, GR.kenar);
    tvCiz(g, 'i-' + ik_, bx + 34, y + 36, 30, { renk: GR.altin, kal: 2.2 });
    tvYaz(g, t, bx + 58, y + 45, { b: 24, k: 700, r: GR.yazi3, w: bw - 68, en: 18 });
    tvYaz(g, v, bx + bw / 2, y + 106, { b: 46, k: 800, w: bw - 24, en: 28, h: 'center' });
  });
  return y + h;
}
// Yolun yükseltisi: geçilen kısım yeşil, kalan mavi; aracın yeri ve en yüksek yer yazılı
function gorselYukseltiCiz(g, V, yk, x, y, w) {
  const h = 204,
    ax = x + 28,
    aw = w - 56,
    ay = y + 66,
    ah = 98,
    pay = Math.max(60, (yk.en - yk.enk) * 0.18),
    alt_ = yk.enk - pay,
    ust = yk.en + pay * 0.4,
    n = yk.h.length - 1,
    px = i => ax + (aw * i) / n,
    py = m => ay + ah - (ah * (m - alt_)) / (ust - alt_),
    o = Math.max(0, Math.min(1, V.prog / Math.max(1, V.top))),
    ox = ax + aw * o,
    om = yk.h[Math.round(o * n)],
    iE = yk.h.indexOf(yk.en),
    bin = m => Math.round(m / 10) * 10 + '',
    yaz_ = m => bin(m).replace(/\B(?=(\d{3})+$)/g, '.') + ' m';
  tvKutu(g, x, y, w, h, 26, GR.kart, GR.kenar);
  tvYaz(g, 'Yolun yükseltisi', x + 28, y + 42, { b: 28, k: 700, r: GR.yazi2 });
  tvYaz(g, 'En yüksek ' + yaz_(yk.en) + ' · en alçak ' + yaz_(yk.enk), x + w - 28, y + 42, {
    b: 25,
    k: 600,
    r: GR.yazi3,
    h: 'right',
    w: w - 320
  });
  const yol = () => {
    g.beginPath();
    yk.h.forEach((m, i) => (i ? g.lineTo(px(i), py(m)) : g.moveTo(px(0), py(m))));
  };
  [
    [ax, ox, '70,181,128', '#6fd6a3'],
    [ox, ax + aw, '224,189,110', '#ecd291']
  ].forEach(([a, b, r, c]) => {
    if (b - a < 1) return;
    g.save();
    g.beginPath();
    g.rect(a, ay - 20, b - a, ah + 40);
    g.clip();
    const z = g.createLinearGradient(0, ay, 0, ay + ah);
    z.addColorStop(0, 'rgba(' + r + ',.55)');
    z.addColorStop(1, 'rgba(' + r + ',.06)');
    yol();
    g.lineTo(ax + aw, ay + ah);
    g.lineTo(ax, ay + ah);
    g.closePath();
    g.fillStyle = z;
    g.fill();
    yol();
    g.strokeStyle = c;
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.stroke();
    g.restore();
  });
  // noktaların yeri: ince çizgi ve altta kod (sığanlar)
  let son = -99;
  V.N.forEach(p => {
    const nx = ax + (aw * p.d) / Math.max(1, V.top);
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(nx, ay - 6);
    g.lineTo(nx, ay + ah);
    g.stroke();
    if (nx - son < 92 || (p.k !== V.N.length - 1 && ax + aw - nx < 92)) return;
    son = nx;
    tvYaz(g, p.kod, p.k === 0 ? nx : p.k === V.N.length - 1 ? nx : nx, ay + ah + 29, {
      b: 21,
      k: 700,
      r: GR.yazi3,
      h: p.k === 0 ? 'left' : p.k === V.N.length - 1 ? 'right' : 'center'
    });
  });
  const isaret = (ix, m, renk, t) => {
    const iy = py(m);
    g.fillStyle = renk;
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(ix, iy, 10, 0, 7);
    g.fill();
    g.stroke();
    if (!t) return;
    g.font = '800 24px ' + TV.F;
    const tw = g.measureText(t).width + 24,
      tx = Math.max(ax, Math.min(ax + aw - tw, ix - tw / 2)),
      ty = iy - 52 < y + 50 ? iy + 16 : iy - 52;
    tvKutu(g, tx, ty, tw, 36, 10, 'rgba(12,17,11,.88)');
    tvYaz(g, t, tx + 12, ty + 27, { b: 24, k: 800 });
  };
  if (!V.yola || V.bitti || Math.abs(px(iE) - ox) > 130) isaret(px(iE), yk.en, '#e0bd6e', V.yola && !V.bitti ? '' : yaz_(yk.en));
  if (V.yola && !V.bitti) isaret(ox, om, '#1f6fd6', 'Şimdi ' + yaz_(om));
  return y + h;
}
// Nokta listesi: saat (geçilen ya da tahmini), işaret ve çizgi, kod, ad; tek sütunda ilerideki noktanın havası. 4'ten çok nokta iki sütuna bölünür
function gorselNoktalar(g, V, x, y, w) {
  const iki = V.N.length > 4,
    sat = iki ? Math.ceil(V.N.length / 2) : V.N.length,
    rh = 54,
    h = sat * rh + 28,
    cw = iki ? w / 2 : w;
  tvKutu(g, x, y, w, h, 26, GR.kart, GR.kenar);
  g.font = '700 28px ' + TV.F;
  const zw = Math.max(74, ...V.N.map(p => (p.saat ? g.measureText(p.saat).width : 0))) + 4;
  V.N.forEach((p, i) => {
    const s = iki ? Math.floor(i / sat) : 0,
      r = iki ? i % sat : i,
      bx = x + s * cw + 24,
      cy = y + 14 + r * rh + rh / 2,
      nx = bx + zw + 28,
      renk = p.s === 'gec' ? '#46b580' : p.s === 'bur' ? '#ffc94a' : '#6a745f';
    // noktaları birleştiren çizgi
    if (r < sat - 1 && i < V.N.length - 1) {
      g.strokeStyle = V.N[i + 1].s === 'gec' ? '#46b580' : '#3f4938';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(nx, cy);
      g.lineTo(nx, cy + rh);
      g.stroke();
    }
    g.beginPath();
    g.arc(nx, cy, 14, 0, 7);
    g.fillStyle = p.s === 'sir' ? GR.kart : renk;
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = renk;
    g.stroke();
    if (p.s === 'gec') tvCiz(g, 'i-onay', nx, cy, 20, { renk: '#fff', kal: 4 });
    if (p.saat)
      tvYaz(g, p.saat, bx + zw, cy + 10, {
        b: 28,
        k: 700,
        r: p.s === 'gec' ? '#8fe6b4' : p.s === 'bur' ? '#ffc94a' : GR.yazi2,
        h: 'right'
      });
    // kod ve ad; sığmayan ad iki satıra bölünür. Yanında yer kalırsa ilerideki noktanın havası
    const sag = x + (s + 1) * cw - (iki ? 18 : 28),
      kx = nx + 30,
      kw = tvYaz(g, p.kod, kx, cy + 10, { b: 27, k: 800, r: p.s === 'sir' ? GR.altin : p.s === 'bur' ? '#ffc94a' : '#8fe6b4' }),
      ax = kx + (p.kod ? kw + 14 : 0),
      yer = sag - ax - (p.mola ? 40 : 0),
      o = { b: 29, k: p.s === 'sir' ? 600 : 700, r: p.s === 'sir' ? GR.yazi2 : '#fff', w: yer, en: 24 };
    g.font = o.k + ' 24px ' + TV.F;
    let aw = 0;
    const iB = p.ad.lastIndexOf(' ', Math.ceil(p.ad.length * 0.62));
    if (g.measureText(p.ad).width > yer && iB > 0) {
      Object.assign(o, { b: 22, en: 18 });
      aw = Math.max(tvYaz(g, p.ad.slice(0, iB), ax, cy - 3, o), tvYaz(g, p.ad.slice(iB + 1), ax, cy + 21, o));
    } else aw = tvYaz(g, p.ad, ax, cy + 10, o);
    if (p.mola) tvCiz(g, p.mola === 2 ? 'i-ay' : 'i-kahve', ax + aw + 26, cy, 28, { renk: GR.mola, kal: 2.2 });
    if (p.hava && sag - ax - aw - (p.mola ? 44 : 0) > 118) {
      tvYaz(g, p.hava.t + '°', sag, cy + 10, { b: 26, k: 700, r: GR.yazi2, h: 'right' });
      tvHava(g, p.hava.s, sag - 76, cy - 1, 44);
    }
  });
  return y + h;
}
// Altta yan yana: hava durumu ve konvoyun araçları (biri yoksa öbürü bütün satırı kaplar; ikisi de yoksa çizilmez)
function gorselHavaArac(g, V, x, y, w) {
  const h = 198,
    iki = V.hava && V.A.length,
    bw = iki ? (w - 16) / 2 : w;
  if (!V.hava && !V.A.length) return y - 16;
  if (V.hava) {
    const H = V.hava,
      uy = H.yol !== 'Normal';
    tvKutu(g, x, y, bw, h, 26, GR.kart, GR.kenar);
    tvHava(g, H.s, x + 82, y + 72, 112);
    tvYaz(g, H.t, x + 158, y + 68, { b: 52, k: 800 });
    tvYaz(g, H.ad, x + 158, y + 106, { b: 27, k: 700, r: GR.yazi2, w: bw - 176, en: 20 });
    tvYaz(g, 'Görüş ' + H.gorus + (/yok/i.test(H.yagis) ? '' : ' · ' + H.yagis), x + 26, y + 148, {
      b: 25,
      k: 600,
      r: GR.yazi2,
      w: bw - 52,
      en: 20
    });
    tvYaz(g, 'Yol: ' + H.yol, x + 26, y + 180, { b: 25, k: 700, r: uy ? GR.mola : '#7fe0a8', w: bw - 52, en: 20 });
  }
  if (V.A.length) {
    const ax = iki ? x + bw + 16 : x,
      n = Math.min(V.A.length, iki ? 4 : 8),
      yy = y + 52;
    tvKutu(g, ax, y, bw, h, 26, GR.kart, GR.kenar);
    // konvoy yolda: araçlar arka arkaya, sağa doğru
    g.save();
    g.beginPath();
    tvKose(g, ax + 1, y + 1, bw - 2, h - 2, 25);
    g.clip();
    g.fillStyle = '#343e2e';
    g.fillRect(ax, yy - 36, bw, 72);
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 3;
    g.setLineDash([20, 18]);
    g.beginPath();
    g.moveTo(ax, yy);
    g.lineTo(ax + bw, yy);
    g.stroke();
    g.restore();
    const ara = Math.min(116, (bw - 40) / n);
    for (let i = 0; i < n; i++) {
      const a = V.A[i],
        u = aracUst(a.tip),
        cx = ax + bw / 2 + ((n - 1) / 2 - i) * ara;
      if (!(u && tvCiz(g, 'u-' + u, cx, yy, 98, { don: 90 })))
        tvCiz(g, 'i-' + (a.tip ? aracTipIk(a.tip) : 'kamyon'), cx, yy, 52, { kal: 2 });
    }
    // iki araca kadar tipi ve plakası; daha çoksa tiplerin dökümü ("2 Transit, 1 Otobüs…")
    const T_ = new Map();
    V.A.forEach(a => T_.set(a.tip || 'Araç', (T_.get(a.tip || 'Araç') || 0) + 1));
    const S =
      V.A.length < 3
        ? V.A.map(a => [a.tip, a.plaka].filter(Boolean).join(' '))
        : [...T_]
            .map(([t, k]) => k + ' ' + t)
            .reduce((L_, t) => {
              const e = L_[L_.length - 1];
              if (e && (L_.length > 1 || (e + ', ' + t).length < bw / 14)) L_[L_.length - 1] = e + ', ' + t;
              else L_.push(t);
              return L_;
            }, []);
    tvYaz(g, V.A.length + ' araç', ax + 26, y + 122, { b: 28, k: 800 });
    S.slice(0, 2).forEach((t, i) => tvYaz(g, t, ax + 26, y + 152 + i * 30, { b: 25, k: 600, r: GR.yazi2, w: bw - 52, en: 19 }));
  }
  return y + h;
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
    if (KAPALI)
      uyduParca(src).then(b => {
        if (b) im.src = URL.createObjectURL(new Blob([b]));
        else im.onerror();
      });
    else im.src = src;
    setTimeout(() => {
      if (!im.complete) delete tileCache[src]; // geç gelen parça sonraki görselde kullanılsın
      res(null);
    }, 7000);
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
// Tuvali JPEG dosyasına çevirir (v248; PNG'nin yaklaşık dörtte biri: gönderirken daha az internet ve şarj). Uydu karoları tuvali kirlettiyse hata verir
function tuvalDosya(cv) {
  return new Promise((res, rej) => {
    try {
      cv.toBlob(res, 'image/jpeg', 0.9);
    } catch (e) {
      rej(e);
    }
  });
}
// Seçili harita türünün altlığı: {cv, tam, adsiz}. İnmezse öbür tür (uydu ↔ yol haritası; güvenli modda yol haritası
// telefonda indirilmiş olabilir; yabancı firmanın yazılı karo haritası kullanılmaz: adları İngilizce). Hiçbiri olmazsa null
async function gorselAltlikGetir(tur, F) {
  const uyduVk = () => gorselVkAltlik(F, 'uydu'),
    /* çizim harita yoksa: görüntü ve yollar karo olarak iner, yer adları telefondaki listeden Türkçe yazılır (adsiz) */
    uydu = async () => Object.assign((await gorselKaroAltlik(F, ALTLIK.uydu.slice(0, 2))) || {}, { adsiz: true }),
    cizim = vk => () => gorselVkAltlik(F, vk);
  const sira = tur === 'uydu' ? [uyduVk, uydu, cizim('gunduz')] : [cizim(STIL[tur].vk), uydu];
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
    yukselti = gorselYukselti(),
    anah = [tur, GUV ? 1 : 0, F.z.toFixed(3), F.cx.toFixed(6), F.cy.toFixed(6)].join('|');
  const bas = async alt => {
    let b = null;
    try {
      b = await tuvalDosya(gorselCiz(alt, GY.v));
    } catch (_) {}
    if (!b && alt)
      try {
        b = await tuvalDosya(gorselCiz(null, GY.v));
      } catch (_) {}
    if (b && no === gorselHazirla.no) {
      gorselBlob = b;
      gorselGoster(b);
    }
  };
  await aracResimBekle();
  if (no !== gorselHazirla.no) return;
  if (GH.anah === anah && GH.cv) {
    await Promise.race([yukselti, new Promise(r => setTimeout(r, 5000))]);
    return bas({ cv: GH.cv, F: GH.F, adsiz: GH.adsiz });
  }
  await bas(null);
  /* aynı anda tek indirme: süren varsa önce o biter (üst üste açılan çizim haritalar telefonun çizim belleğini tüketmesin) */
  while (GH.is) {
    try {
      await GH.is;
    } catch (_) {}
    if (no !== gorselHazirla.no) return;
    if (GH.anah === anah && GH.cv) return bas({ cv: GH.cv, F: GH.F, adsiz: GH.adsiz });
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
  await Promise.race([yukselti, new Promise(r => setTimeout(r, 5000))]);
  if (!alt) {
    if (GY.v && no === gorselHazirla.no) await bas(null);
    return;
  }
  if (alt.tam) Object.assign(GH, { anah, cv: alt.cv, F, tur, adsiz: !!alt.adsiz });
  if (no === gorselHazirla.no) await bas({ cv: alt.cv, F, adsiz: alt.adsiz });
}
// Paylaşılacak görsel dosyası (hazırsa)
function gorselDosya() {
  if (!gorselBlob) return null;
  return new File([gorselBlob], 'intikal-durum-' + hm(Date.now()).replace('.', '') + '.jpg', { type: gorselBlob.type || 'image/jpeg' });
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
        f = new File([b_], 'intikal-durum-' + hm(Date.now()).replace('.', '') + '.jpg', { type: b_.type || 'image/jpeg' });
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
    // zayıf çekimde hava beklenirken görsel gecikmesin
    await Promise.race([havaGetir(Date.now() - havaT > 3 * 60000), new Promise(r => setTimeout(r, 4000))]);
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
  cikisNotYaz(); // YÇN bulunulan yerde değilse öneri (392)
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
          ? '<b>Güzergah yüklenmedi</b><span>Bilgi notu, kurulum yapılıp güzergah yüklenince kendiliğinden hazırlanır.</span>'
          : '<b>Bilgi notu boş</b><span>Bilgi notu biçiminde bölüm yok. Tümü → Bilgi notu biçimi’nden bölüm ekleyin.</span>') +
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
  cikisNotYaz(); // YÇN bulunulan yer değilse taşınır (392)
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
