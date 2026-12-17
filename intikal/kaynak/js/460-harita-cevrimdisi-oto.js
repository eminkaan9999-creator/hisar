/* ===== Otomatik çevrimdışı harita (v223): kurulumdan itibaren arka planda, kimse bir şeye basmadan iner =====
   Sıra: güzergâh koridoru → bulunduğum yer → TÜM TÜRKİYE yollar (yakınlık 5–10) → TÜM TÜRKİYE detaylı (11); önce o an kullanılan harita türü, sonra ötekiler (yol, gece, uydu).
   Her iş (harita türü × kademe) ayrı kaydedilir: yarıda kalan kaldığı yerden sürer, biten yeniden inmez; gece/gündüz ya da harita türü değişince baştan başlamaz.
   Sunucu hata verirse ısrar edilmez: ara verilir (5 dk'dan başlayıp uzar), sonra kaldığı yerden sürer. */
const OTO = { calisiyor: false, y: 0, n: 0, bitti: false, is: '', ms: 300, bekT: 0, bekK: 0, cevreLL: null };
const OTO_T3 = ['harita', 'gece', 'uydu'],
  OTO_AD = { harita: 'yol haritası', gece: 'gece haritası', uydu: 'uydu' };
const otoK = a => (a === 'uydu' ? ALTLIK.uydu : a === 'gece' ? ALTLIK.gece : [KAYNAK[0].u]);
try {
  if (!localStorage.getItem('it_indKatGoc')) {
    localStorage.removeItem('it_indKat');
    localStorage.setItem('it_indKatGoc', '1');
  }
} catch (_) {} /* eski sürümde yalnız o an açık olan tür iniyordu: seçim bir kez sıfırlanır, artık hepsi iner */
/* inecek harita türleri: Çevrimdışı Harita ekranında tür seçildiyse yalnız onlar; seçilmediyse hepsi (önce o an kullanılan) */
function otoSira() {
  const v = store.get('it_indKat');
  if (Array.isArray(v)) {
    const k = v.filter(a => OTO_T3.includes(a));
    if (k.length) return k;
  }
  let g = 'harita';
  try {
    g = gunduzStil();
  } catch (_) {}
  return [...new Set([ALTG, g, 'gece', 'harita', 'uydu'])].filter(a => OTO_T3.includes(a));
}
function otoRota() {
  const tx = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z),
    ty = (lat, z) => {
      const r = (lat * Math.PI) / 180;
      return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
    };
  const set = new Set(),
    ekle = (lat, lng, z, pay) => {
      const x = tx(lng, z),
        y = ty(lat, z);
      for (let dx = -pay; dx <= pay; dx++) for (let dy = -pay; dy <= pay; dy++) set.add(z + '/' + (x + dx) + '/' + (y + dy));
    };
  try {
    const R_ = (ROUTE && (ROUTE[yon] || ROUTE.G)) || [];
    for (let z = 8; z <= 13; z++) {
      let son = null;
      const pay = z >= 13 ? 0 : 1;
      R_.forEach(ll => {
        if (son) {
          const d = hav(son, ll),
            n = Math.ceil(d / (z >= 13 ? 1500 : 2500));
          for (let j = 1; j <= n; j++) ekle(son[0] + ((ll[0] - son[0]) * j) / n, son[1] + ((ll[1] - son[1]) * j) / n, z, pay);
        } else ekle(ll[0], ll[1], z, pay);
        son = ll;
      });
    }
  } catch (_) {}
  return [...set];
}
/* bulunduğum yer: ayrıntılı (yer değiştirdikçe yenilenir) */
function otoCevre() {
  const tx = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z),
    ty = (lat, z) => {
      const r = (lat * Math.PI) / 180;
      return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
    };
  const cev = new Set();
  try {
    const ll = (typeof lastFix !== 'undefined' && lastFix) || (typeof GM !== 'undefined' && GM.ll) || null;
    if (ll && isFinite(ll[0]))
      for (let z = 11; z <= 15; z++) {
        const pay = z >= 14 ? 3 : 2,
          x = tx(ll[1], z),
          y = ty(ll[0], z);
        for (let dx = -pay; dx <= pay; dx++) for (let dy = -pay; dy <= pay; dy++) cev.add(z + '/' + (x + dx) + '/' + (y + dy));
      }
  } catch (_) {}
  return [...cev];
}
function otoAnahtar(tur) {
  if (tur === 'r') return otoRota();
  const L_ = [];
  try {
    (tur === 't10' ? trKarolar(5, 10) : trKarolar(11, 11)).forEach(([z, x, y]) => L_.push(z + '/' + x + '/' + y));
  } catch (_) {}
  return L_;
}
function otoAc(L_, K) {
  const U = [];
  L_.forEach(k => {
    const [z, x, y] = k.split('/');
    K.forEach(u => {
      if (/openstreetmap|World_Street_Map/.test(u) && +z > 12) return;
      U.push(u.replace('{z}', z).replace('{x}', x).replace('{y}', y));
    });
  });
  return U;
}
/* iş listesi (öncelik sırasıyla): kullanılan türün güzergâhı, Türkiye yolları, Türkiye detayı; sonra öteki türlerin güzergâhı ve yolları; en son öteki türlerin detayı */
function otoIsler() {
  const sira = otoSira(),
    rs = ((ROUTE && ROUTE.G) || []).length + '|' + yon,
    I = [];
  const ek = (tur, a, ad) =>
    I.push({ id: tur + '|' + a + '|' + otoK(a).length + (tur === 'r' ? '|' + rs : ''), tur, a, ad: ad + ' · ' + OTO_AD[a] });
  sira.forEach((a, i) => {
    ek('r', a, 'güzergâh');
    ek('t10', a, 'tüm Türkiye');
    if (i === 0) ek('t11', a, 'tüm Türkiye (detaylı)');
  });
  sira.slice(1).forEach(a => ek('t11', a, 'tüm Türkiye (detaylı)'));
  return I;
}
/* Harita parçaları küçük önbelleklere bölünür: açılışta yalnız ekrandaki bölgenin önbelleği açılır (tek dev önbellek açılışı yavaşlatıyordu) */
function karoParca(u) {
  let z,
    x,
    y,
    m = /\/tile\/(\d+)\/(\d+)\/(\d+)/.exec(u);
  if (m) {
    z = +m[1];
    y = +m[2];
    x = +m[3];
  } else {
    m = /\/(\d+)\/(\d+)\/(\d+)(?:@2x)?\.png/.exec(u);
    if (!m) return 'hisar-k2-x';
    z = +m[1];
    x = +m[2];
    y = +m[3];
  }
  return z <= 7 ? 'hisar-k2-' + z : 'hisar-k2-' + z + '-' + (x >> 3) + '-' + (y >> 3);
}
async function karoKoy(u, r) {
  try {
    if (window.caches && !(navigator.serviceWorker && navigator.serviceWorker.controller)) {
      const c = await caches.open(karoParca(u));
      await c.put(u, r.clone());
    }
  } catch (_) {}
}
async function eskiKaroSil() {
  try {
    if (!window.caches || !(await caches.has('hisar-karo-v1'))) return;
    await caches.delete('hisar-karo-v1');
    try {
      navigator.serviceWorker.controller && navigator.serviceWorker.controller.postMessage('eskiKaroSilindi');
    } catch (_) {}
  } catch (_) {}
}
/* bir adres listesini indirir (en çok 12 koşut; ağ yavaşsa ya da intikal sürüyorsa daha az). Dönen: {i: kalınan yer, dur: yarıda kesildi, cok: sunucu hata veriyor, tamam} */
async function otoHavuz(urls, bas, kayit) {
  let i = bas,
    hata = 0,
    n0 = 0,
    sonK = bas,
    dur = false,
    cok = false;
  const isci = async (_, no) => {
    while (i < urls.length && !dur && !cok) {
      if (document.hidden || !navigator.onLine || IND.calisiyor) {
        dur = true;
        return;
      }
      if (window.__kY && Date.now() - window.__kY < 8000) {
        await new Promise(r => setTimeout(r, 400));
        continue;
      } /* ekrandaki harita yüklenirken beklenir */
      const izin = Math.min(watchId != null ? 5 : 12, OTO.ms < 350 ? 12 : OTO.ms < 900 ? 8 : OTO.ms < 2500 ? 4 : 2);
      if (no >= izin) {
        await new Promise(r => setTimeout(r, 700));
        continue;
      }
      if (i >= urls.length) return;
      const u = urls[i++],
        t0 = performance.now();
      try {
        const r = await fetch(u, { mode: 'cors' });
        if (r.ok) await karoKoy(u, r);
        else hata++;
      } catch (e) {
        hata++;
      }
      n0++;
      OTO.y++;
      OTO.ms = OTO.ms * 0.9 + (performance.now() - t0) * 0.1;
      if (hata >= 40 && hata > n0 * 0.5) cok = true;
      if (i - sonK >= 120) {
        sonK = i;
        try {
          kayit(Math.max(bas, i - 16));
        } catch (_) {}
        otoYaz();
      }
    }
  };
  await Promise.all(Array.from({ length: 12 }, isci));
  return { i, hata, dur, cok, tamam: !dur && !cok && i >= urls.length && hata <= Math.max(8, (urls.length - bas) * 0.1) };
}
async function otoIndir() {
  if (OTO.calisiyor || IND.calisiyor || !navigator.onLine || document.hidden) return;
  if (!window.caches || Date.now() < OTO.bekT) return;
  OTO.calisiyor = true;
  try {
    if (!store.get('it_k2Ilk')) store.set('it_k2Ilk', Date.now());
    const I = otoIsler(),
      a0 = I[0].a,
      son = store.get('it_otoIndir') || {};
    let T_ = store.get('it_otoIs') || {};
    /* eski sürümün kaydı: o harita türünün güzergâhı ile Türkiye yolları inmiş sayılır (yeniden denetlenmez) */
    if (son.anah) {
      if (son.bitti)
        OTO_T3.forEach(a => {
          if (son.anah === 'k2|' + JSON.stringify([otoK(a), ((ROUTE && ROUTE.G) || []).length, yon]))
            I.forEach(j => {
              if (j.a === a && j.tur !== 't11' && !T_[j.id]) T_[j.id] = { t: son.t || Date.now(), n: 0 };
            });
        });
      store.set('it_otoIs', T_);
      store.set('it_otoIndir', {});
    }
    /* telefon depolamayı boşalttıysa (önbellek yok) kayıtlar da sıfırlanır: her şey yeniden iner */
    try {
      if (
        Object.keys(T_).length &&
        !(await caches.has('hisar-k2-5')) &&
        !(await caches.has('hisar-k2-6')) &&
        !(await caches.has('hisar-karo-v1'))
      ) {
        T_ = {};
        store.set('it_otoIs', T_);
      }
    } catch (_) {}
    const taze = j => {
        const r = T_[j.id];
        return !!r && Date.now() - r.t < 30 * 864e5;
      },
      kalan = I.filter(j => !taze(j));
    /* eski tek parça önbellek: yeni düzende temel işler bitince ya da 3 gün geçince silinir */
    if (I.filter(j => j.a === a0 && j.tur !== 't11').every(taze) || Date.now() - store.get('it_k2Ilk') > 3 * 864e5) eskiKaroSil();
    /* bulunduğum yer her açılışta değil, 2 km'den fazla yer değiştirince yeniden iner */
    let cevreU = [];
    try {
      const m = (typeof lastFix !== 'undefined' && lastFix) || (typeof GM !== 'undefined' && GM.ll) || null,
        e = store.get('it_otoCevre');
      if (m && isFinite(m[0]) && (!e || e.k !== a0 || hav(e.ll, m) > 2000)) {
        cevreU = otoAc(otoCevre(), otoK(a0));
        OTO.cevreLL = m.slice(0, 2);
      }
    } catch (_) {}
    if (!kalan.length && !cevreU.length) {
      OTO.bitti = true;
      OTO.is = '';
      return;
    }
    OTO.bitti = false;
    try {
      navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {});
    } catch (_) {}
    kalan.forEach(j => {
      j.U = otoAc(otoAnahtar(j.tur), otoK(j.a));
    });
    const bas = j => (son.id === j.id && son.i > 0 && son.i < j.U.length ? son.i : 0);
    OTO.n = cevreU.length + I.reduce((t, j) => t + (j.U ? j.U.length : (T_[j.id] || {}).n || 0), 0);
    OTO.y = I.reduce((t, j) => t + (j.U ? 0 : (T_[j.id] || {}).n || 0), 0) + (kalan[0] ? bas(kalan[0]) : 0);
    let dur = false;
    if (cevreU.length) {
      OTO.is = 'bulunduğunuz yer';
      otoYaz();
      const r = await otoHavuz(cevreU, 0, () => {});
      if (r.tamam && OTO.cevreLL) store.set('it_otoCevre', { ll: OTO.cevreLL, k: a0, t: Date.now() });
      dur = r.dur || r.cok;
      if (r.cok) otoAra();
    }
    for (const j of kalan) {
      if (dur) break;
      OTO.is = j.ad;
      otoYaz();
      const b0 = bas(j),
        r = await otoHavuz(j.U, b0, k => store.set('it_otoIndir', { id: j.id, i: k, t: Date.now() }));
      if (r.tamam) {
        T_ = store.get('it_otoIs') || {};
        T_[j.id] = { t: Date.now(), n: j.U.length };
        store.set('it_otoIs', T_);
        store.set('it_otoIndir', {});
        OTO.bekK = 0;
        if (j.tur !== 't11') store.set('it_indir', Date.now());
      } else {
        dur = true;
        if (r.dur && !r.cok) store.set('it_otoIndir', { id: j.id, i: Math.max(b0, r.i - 16), t: Date.now() });
        else {
          store.set('it_otoIndir', {});
          otoAra();
        }
      }
    } /* çok hata: bu iş sonra baştan denenir (inmiş olanlar önbellekten hızla geçilir) */
    if (!dur) {
      const T2 = store.get('it_otoIs') || {};
      OTO.bitti = otoIsler().every(j => !!T2[j.id]);
      if (OTO.bitti) {
        OTO.is = '';
        eskiKaroSil();
      }
    }
  } catch (_) {
  } finally {
    OTO.calisiyor = false;
    otoYaz();
  }
}
function otoAra() {
  OTO.bekK = Math.min(7, OTO.bekK + 1);
  OTO.bekT = Date.now() + 5 * 60000 * 2 ** (OTO.bekK - 1);
}
function otoYaz() {
  const el = $('otoInd');
  if (!el) return;
  const y = OTO.n ? Math.min(99, Math.floor((OTO.y / OTO.n) * 100)) : 0;
  el.textContent = OTO.bitti
    ? '✅ Çevrimdışı harita hazır: güzergâh ve tüm Türkiye (detaylı) bu telefonda'
    : OTO.calisiyor
      ? '⬇️ Harita kendiliğinden iniyor %' + y + (OTO.is ? ' · ' + OTO.is : '')
      : '⬇️ Harita kendiliğinden iner: güzergâh, bulunduğunuz yer ve tüm Türkiye (detaylı)';
}
setTimeout(otoIndir, 6000);
setInterval(otoIndir, 5 * 60000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(otoIndir, 4000);
});
addEventListener('online', () => setTimeout(otoIndir, 4000));
