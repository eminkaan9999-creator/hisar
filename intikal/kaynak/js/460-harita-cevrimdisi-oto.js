// ===== Otomatik çevrimdışı harita: arka planda sessizce iner (güzergah + çevrem + Türkiye genel) =====
const OTO = { calisiyor: false, y: 0, n: 0, bitti: false };
function otoKarolar() {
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
  /* 1) güzergah koridoru (en önemlisi, önce iner) */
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
  const L_ = [...set];
  /* 2) Türkiye geneli, yollar seviyesi */ try {
    trKarolar(5, 10).forEach(([z, x, y]) => {
      const k = z + '/' + x + '/' + y;
      if (!set.has(k)) L_.push(k);
    });
  } catch (_) {}
  /* 3) bulunduğum yer: ayrıntılı (ayrı liste; yer değiştirdikçe yenilenir) */
  const cev = new Set();
  try {
    const ll = (typeof lastFix !== 'undefined' && lastFix) || null;
    if (ll && isFinite(ll[0]))
      for (let z = 11; z <= 15; z++) {
        const pay = z >= 14 ? 3 : 2,
          x = tx(ll[1], z),
          y = ty(ll[0], z);
        for (let dx = -pay; dx <= pay; dx++)
          for (let dy = -pay; dy <= pay; dy++) {
            const k = z + '/' + (x + dx) + '/' + (y + dy);
            if (!set.has(k)) cev.add(k);
          }
      }
  } catch (_) {}
  return { sabit: L_, cevre: [...cev] };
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
async function otoIndir() {
  if (OTO.calisiyor || IND.calisiyor || !navigator.onLine || document.hidden) return;
  if (!window.caches) return;
  if (!store.get('it_k2Ilk')) store.set('it_k2Ilk', Date.now());
  const katlar = trKatlar(),
    anah = 'k2|' + JSON.stringify([katlar, ((ROUTE && ROUTE.G) || []).length, yon]),
    son = store.get('it_otoIndir') || {};
  /* eski tek parça önbellek: yeni düzen dolunca ya da 3 gün geçince silinir */
  if ((son.anah === anah && son.bitti) || Date.now() - store.get('it_k2Ilk') > 3 * 864e5) eskiKaroSil();
  const KR = otoKarolar(),
    cevre = KR.cevre,
    sabit = KR.sabit;
  const ac = L_ => {
    const U = [];
    L_.forEach(k => {
      const [z, x, y] = k.split('/');
      katlar.forEach(u => {
        if (/openstreetmap|World_Street_Map/.test(u) && +z > 12) return;
        U.push(u.replace('{z}', z).replace('{x}', x).replace('{y}', y));
      });
    });
    return U;
  };
  /* bulunduğum yer her açılışta değil, 2 km'den fazla yer değiştirince yeniden iner */
  let cevreU = [];
  try {
    const m = (typeof lastFix !== 'undefined' && lastFix) || null,
      e = store.get('it_otoCevre');
    if (m && (!e || e.k !== katlar.length || hav(e.ll, m) > 2000)) {
      cevreU = ac(cevre);
      OTO.cevreLL = m.slice(0, 2);
    }
  } catch (_) {}
  const sabitTamam = son.anah === anah && son.bitti && Date.now() - son.t < 7 * 864e5;
  if (sabitTamam && !cevreU.length) {
    OTO.bitti = true;
    return;
  }
  OTO.calisiyor = true;
  try {
    navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {});
  } catch (_) {}
  const sabitU = sabitTamam ? [] : ac(sabit);
  let bas = (!sabitTamam && son.anah === anah && son.i) || 0;
  if (bas > sabitU.length) bas = 0;
  const urls = cevreU.concat(sabitU.slice(bas)),
    nc = cevreU.length;
  OTO.n = nc + sabitU.length;
  OTO.y = bas;
  OTO.bitti = false;
  let i = 0,
    hata = 0,
    ortMs = 300,
    sonKayit = 0;
  const kaydet = () => {
    if (sabitTamam) return;
    const si = Math.max(0, bas + i - nc - 16);
    store.set('it_otoIndir', { anah, i: si, t: Date.now() });
  };
  const isci = async (_, no) => {
    while (i < urls.length) {
      if (document.hidden || !navigator.onLine || IND.calisiyor) return;
      while (window.__kY && Date.now() - window.__kY < 8000) await new Promise(r => setTimeout(r, 400));
      /* ağ yavaşsa ya da intikal sürüyorsa aynı anda daha az parça: canlı konum ve mesajlar boğulmasın */
      const izin = Math.min(watchId != null ? 5 : 12, ortMs < 350 ? 12 : ortMs < 900 ? 8 : ortMs < 2500 ? 4 : 2);
      if (no >= izin) {
        await new Promise(r => setTimeout(r, 700));
        continue;
      }
      const u = urls[i++],
        t0 = performance.now();
      try {
        const r = await fetch(u, { mode: 'cors' });
        if (r.ok) {
          OTO.y++;
          await karoKoy(u, r);
        } else hata++;
      } catch (e) {
        hata++;
      }
      ortMs = ortMs * 0.9 + (performance.now() - t0) * 0.1;
      if (i - sonKayit >= 120) {
        sonKayit = i;
        kaydet();
        otoYaz();
      }
    }
  };
  await Promise.all(Array.from({ length: 12 }, isci));
  OTO.calisiyor = false;
  const bitti = i >= urls.length && hata < Math.max(8, urls.length * 0.1);
  if (bitti) {
    if (nc && OTO.cevreLL) store.set('it_otoCevre', { ll: OTO.cevreLL, k: katlar.length, t: Date.now() });
    OTO.bitti = true;
    store.set('it_otoIndir', { anah, bitti: true, i: sabitU.length, t: sabitTamam ? son.t : Date.now() });
    store.set('it_indir', Date.now());
    eskiKaroSil();
  } else kaydet();
  otoYaz();
}
function otoYaz() {
  const y = OTO.n ? Math.min(100, Math.round((OTO.y / OTO.n) * 100)) : 0,
    el = $('otoInd');
  if (el) el.textContent = OTO.bitti || y >= 100 ? '✅ Çevrimdışı harita hazır' : '⬇️ Harita otomatik iniyor %' + y;
}
setTimeout(otoIndir, 6000);
setInterval(otoIndir, 5 * 60000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(otoIndir, 4000);
});
addEventListener('online', () => setTimeout(otoIndir, 4000));
