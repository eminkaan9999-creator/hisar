const SURUM = __SURUM__;
$('surumYazi').textContent = 'Sürüm ' + SURUM;
// yeni sürüm: açılışı bekletmez; arka planda indirilir, uygulama arka plana geçince ya da dokununca yenilenir
/* yeni sürüm telefona tamamen inmişse, uygulama arka plandan dönünce sessizce uygulanır (önbellekten, anında) */
let gizT = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) {
    gizT = Date.now();
    return;
  }
  if (!YS || YS <= SURUM || !gizT || Date.now() - gizT < 30000 || !window.caches) return;
  /* kullanıcı bir ekranın ortasındaysa (açık pencere, yazı yazıyor, kayıt/arama sürüyor) dokunma: sonraki açılışta uygulanır */
  try {
    const ae = document.activeElement;
    if (
      document.querySelector('.ov.open') ||
      (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) ||
      document.body.classList.contains('hxAcik')
    )
      return;
    const r = await (await caches.open('hisar-app-v1')).match(new URL('index.html', location.href).href);
    if (!r) return;
    const t = await r.text();
    if (t.indexOf('const SURUM=' + YS + ';') < 0) return;
    store.set('it_otoGunc', SURUM);
    location.reload();
  } catch (_) {}
});
let YS = 0;
function yeniSurumHazir(y) {
  if (YS !== y && window.caches)
    fetch(new URL('index.html', location.href).href, { cache: 'no-cache' })
      .then(async r => {
        if (r.ok && (await r.clone().text()).indexOf('const SURUM=' + y + ';') >= 0)
          (await caches.open('hisar-app-v1')).put(new URL('index.html', location.href).href, r);
      })
      .catch(() => {});
  YS = y;
  if (document.hidden) return;
  let e = $('ysHazir');
  if (!e) {
    e = document.createElement('button');
    e.id = 'ysHazir';
    e.onclick = () => location.reload();
    document.body.append(e);
  }
  e.textContent = '✨ Yeni sürüm hazır · yenilemek için dokunun';
  setTimeout(() => {
    try {
      e.remove();
    } catch (_) {}
  }, 12000);
}
function yenile(v) {
  location.replace(location.pathname + '?v=' + (v || Date.now()) + (/^#[ka]=/.test(location.hash) ? location.hash : ''));
}
let sonBakis = 0;
function surumBak() {
  if (Date.now() - sonBakis < 30000) return;
  sonBakis = Date.now();
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .then(j => {
      const y = j && Number(j.v);
      if (!(y > SURUM)) return;
      let d = null;
      try {
        d = JSON.parse(sessionStorage.getItem('it_surum') || 'null');
      } catch (e) {}
      if (d && d.v === y && Date.now() - d.t < 90000) return;
      try {
        sessionStorage.setItem('it_surum', JSON.stringify({ v: y, t: Date.now() }));
      } catch (e) {}
      yeniSurumHazir(y);
    })
    .catch(() => {});
}
surumBak();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') surumBak();
});
setInterval(surumBak, 60000);
$('bGuncel').onclick = () => yenile();
async function basla() {
  setTimeout(() => {
    try {
      aracKart();
    } catch (_) {}
  }, 1500);
  PTS = kodDuzelt(CFG.p);
  $('hBirlik').textContent = CFG.u || '';
  $('durum').textContent = 'Güzergah hazırlanıyor…';
  RC.ilk = 1;
  haritaBoyut();
  ROUTE = rotaHizli();
  setupYon();
  havaGetir(true);
  rotaArkadaTamamla();
  if (ROUTE.src !== 'düz') setTimeout(() => osmGetir(false), 1500);
  bildirimDugme();
  setTimeout(async () => {
    try {
      nbGoc();
      try {
        await gzOku();
      } catch (_) {}
      if (nbEskiKontrol()) {
        nbKirli();
        nbTazele();
      } else if (NB.kirli) nbGonder();
    } catch (_) {}
  }, 3000);
  if (store.get('it_takip') === 1 && watchId == null) startStop();
  else if (store.get('it_izle') === 1 || (LINKLE && store.get('it_izle') == null)) izlemeBaslat(true);
  ilkDuzen();
  RC.ilk = 0;
}
/* Ana ekran ilk karede son hâliyle gelir: eskiden açılıştan 0,3–2,5 sn sonra sırayla beliren parçalar (arşiv görünümü, gece haritası,
   son konum, hız/varış göstergesi, kartlar, alt gezinme) burada hemen kurulur. Ağ gerektirenler arka planda kendi sırasıyla sürer. */
function ilkDuzen() {
  const d = f => {
    try {
      f();
    } catch (_) {}
  };
  d(gezinmeKur);
  d(() => {
    if (R.length && watchId == null && store.get('it_takip') !== 1 && !arsivMi()) {
      const tot = CUM[CUM.length - 1];
      if (prog > 0 && tot - prog < YAKIN) store.set('it_arsiv', arsivAnah());
    }
    arsivUygula();
  });
  d(ggUygula);
  d(sonFixGeriYukle);
  d(yetkiUygula);
  d(fabKur);
  d(aracKart);
  d(gunIsikGuncel);
  d(hedefKartCiz);
  d(bildirimDugme);
  /* panel son hâlini aldı: görünen harita alanı ölçülür, güzergah o alana sığdırılır (ya da harita son bilinen konuma gider) */
  d(haritaBoyut);
  d(navOlc);
  d(() => render('hepsi'));
  d(hudYaz);
  d(navOlc);
  d(gmGeriYukle);
  d(() => {
    gpsKontrol();
  });
  d(() => {
    if (!(LINKLE && !BAGIMSIZ && /iPhone|iPad/.test(navigator.userAgent))) hesapIlk();
  });
}
/* açılış ekranı: uygulama çizilir çizilmez kalkar. Harita karoları önbellekten gelir; ilk kare haritasıyla görünsün diye en çok 150 ms beklenir. */
function acilisBitir() {
  const kapat = window.__acKapat;
  if (typeof kapat !== 'function') return;
  let b = false;
  const bit = () => {
    if (b) return;
    b = true;
    try {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          try {
            kapat();
          } catch (_) {}
        })
      );
    } catch (_) {
      try {
        kapat();
      } catch (__) {}
    }
  };
  try {
    const l = (altKat && altKat[0]) || ilkKat;
    if (l && l.isLoading && l.isLoading()) {
      l.once('load', bit);
      setTimeout(bit, 150);
    } else bit();
  } catch (_) {
    bit();
  }
}
(async () => {
  try {
    await kisaLinkYukle();
    if (CFG) basla();
    else {
      hesapAc();
      const kk = $('hsKodVar');
      if (kk) kk.hidden = false;
    }
  } finally {
    acilisBitir();
  }
})();
