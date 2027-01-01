// ===== Sürüm, güncelleme ve açılış =====
const SURUM = __SURUM__;
$('surumYazi').textContent = 'Sürüm ' + SURUM;

// ---- Güncelleme ----
// Sözleşme: surumBak() sunucudaki sürüme bakar (en çok 30 sn'de bir), yeniSurumHazir(y) yeni sürümü indirir, yenile() uygulamayı
// yeniden açar. Yeni sayfa önce indirilir, doğrulanır (sürüm dizgisi, sayfanın tamamı) ve uygulamanın önbelleğine yazılır;
// ancak ondan sonra "hazır" sayılır (R4-08). Hazır sürüm: uygulama öne yeni geldiyse ve kullanıcı henüz dokunmadıysa hemen,
// arka planda en az 30 sn kalıp dönüldüyse ya da telefon 2 dakikadır elde değilse ve süren iş yoksa sessizce uygulanır; aksi hâlde
// "Yeni sürüm hazır" bandı çıkar. Kullanıcı bir işin ortasındaysa (açık pencere, yazı, menü) ya da araç hızla ilerliyorsa beklenir;
// yenilenince yitecek bir iş varsa (yarimIs) kendiliğinden geçilmez, yalnız bant çıkar.
// İndirme başarısızsa 15 sn → 5 dk artan aralıkla yeniden denenir.
const GUNCEL = {
  yeni: 0,
  hazir: 0,
  sonra: 0,
  suruyor: null,
  deneme: 0,
  denemeT: 0,
  sonBakis: 0,
  gizT: 0,
  gorT: Date.now(),
  dokunus: 0,
  isci: null
};
const guncelSayfa = () => new URL('index.html', location.href).href;
// Sunucudaki sürüm (bağlantı yoksa 0)
const surumSor = () =>
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .then(j => Number(j && j.v) || 0)
    .catch(() => 0);
// y sürümünün sayfasını indirir, doğrular ve önbelleğe yazar; doğrulanamazsa hata verir (hiçbir şeye dokunmaz)
const sayfaIndir = y => {
  if (GUNCEL.hazir >= y) return Promise.resolve(true);
  if (GUNCEL.suruyor) return GUNCEL.suruyor;
  GUNCEL.suruyor = fetch(guncelSayfa() + '?s=' + y, { cache: 'no-store' })
    .then(r => {
      if (!r.ok) throw 0;
      return r.text();
    })
    .then(async t => {
      if (t.indexOf('const SURUM=' + y + ';') < 0 || t.lastIndexOf('</html>') < t.length - 200) throw 0;
      if (window.caches)
        await (
          await caches.open('hisar-app-v1')
        ).put(guncelSayfa(), new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
      GUNCEL.hazir = Math.max(GUNCEL.hazir, y);
      GUNCEL.deneme = 0;
      try {
        if (navigator.serviceWorker)
          GUNCEL.isci = navigator.serviceWorker.getRegistration().then(
            g => g && g.update(),
            () => {}
          );
      } catch (_) {}
      return true;
    })
    .finally(() => {
      GUNCEL.suruyor = null;
    });
  return GUNCEL.suruyor;
};
// kullanıcı bir işin ortasında mı (sayfa yenilenirse yaptığı iş bölünür)
const guncelMesgul = () => {
  const ae = document.activeElement,
    B = document.body;
  if (document.querySelector('.ov.open') || $('cekmece').classList.contains('acik')) return true;
  if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return true;
  if (['hxAcik', 'ytAcik', 'tkAcik', 'haritaSec'].some(s => B.classList.contains(s))) return true;
  try {
    return (watchId != null && (speed || 0) > 4) || (GM.sp > 4 && Date.now() - GM.t < 60000);
  } catch (_) {
    return false;
  }
};
// kapalı pencerenin arkasında kalan iş: süren elle harita indirmesi. Kaydedilmemiş güzergah ve plan yenilenince de durur (140 dzSakla, 420)
const yarimIs = () => IND.calisiyor;
const ysBant = () => $('ysHazir');
// Hazır sürümü uygular ya da bandı gösterir
const surumUygula = () => {
  if (!(GUNCEL.hazir > SURUM) || document.hidden) return;
  if (guncelMesgul()) return;
  const an = Date.now(),
    ertelendi = GUNCEL.sonra >= GUNCEL.hazir,
    /* v250: banda bakılmayan telefonda eski sürüm saatlerce açık kalıyordu (surumBak dakikada bir buraya gelir) */
    bosta = !ertelendi && !surenIs() && an - Math.max(AG.dokT, GUNCEL.gorT) > 120000;
  if (!yarimIs() && (bosta || (an - GUNCEL.gorT < 20000 && GUNCEL.dokunus < GUNCEL.gorT))) {
    yenile();
    return;
  }
  if (!ertelendi) sinifYaz(ysBant(), 'acik', true);
};
function yeniSurumHazir(y) {
  if (!(y > SURUM)) return;
  GUNCEL.yeni = Math.max(GUNCEL.yeni, y);
  clearTimeout(GUNCEL.denemeT);
  sayfaIndir(GUNCEL.yeni).then(surumUygula, () => {
    GUNCEL.denemeT = setTimeout(() => yeniSurumHazir(GUNCEL.yeni), Math.min(300000, 15000 * 2 ** GUNCEL.deneme++));
  });
}
function surumBak() {
  if (ORNEK || document.hidden || Date.now() - GUNCEL.sonBakis < 30000) return; // örnek sürüş (398) güncellemeyle bölünmez
  GUNCEL.sonBakis = Date.now();
  surumSor().then(y => {
    if (y > SURUM) yeniSurumHazir(y);
    else if (surumGeriMi(y)) surumGeri(y);
  });
}
/* Sahibi kendi sunucusunda "Önceki sürüme dön" derse sitedeki sürüm telefondakinden eskidir, telefon da ona döner (v272: yeni sürümü almış
   telefon önceden onda kalıyordu). Yalnız kendi sunucumuzda: GitHub'ın dağıtım ağı yayından sonra bir süre eski dosyayı verebiliyor */
const surumGeriMi = y => y > 0 && y < SURUM && location.host === new URL(SN_KOK).host;
function surumGeri(y) {
  if (document.hidden || guncelMesgul() || yarimIs() || Date.now() - AG.dokT < 5000) return;
  sayfaIndir(y).then(
    () => yenile(0, y),
    () => {}
  );
}
/* Yeni hizmet işçisi eskisinin yerini alsın (en çok ms kadar beklenir). Sayfa, eski işçinin durdurulduğu 20 milisaniyede yenilenirse Chrome yenisini
   beklemede bırakıyor; uygulamanın bir sonraki açılışı o işçiye geçerken donuyor, telefon kapatıp açana dek boş ekranda kalıyordu (v272: uygulamasız,
   yirmi satırlık örnekte de aynı). "gec" iletisi bekleyen işçiyi geçirir; işçi başına bir kez işe yarar */
async function isciGec(ms) {
  const son = Date.now() + ms;
  let s = null,
    t = 0;
  try {
    const g = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
    while (g && (g.installing || g.waiting) && Date.now() < son) {
      if (g.waiting !== s) {
        s = g.waiting;
        t = Date.now() + 120; // çoğu kendiliğinden geçer
      } else if (s && t && Date.now() > t) {
        t = 0;
        s.postMessage({ tur: 'gec' });
      }
      await new Promise(r => setTimeout(r, 50));
    }
  } catch (_) {}
}
/* Önceki açılışta ya da yenilenirken beklemede kalan işçi ile tarayıcının sonradan bulduğu (açılıştan 4 sn sonra da oluyor) uygulama açıkken
   geçer; bir sonraki açılış onu beklemez */
async function isciBak() {
  isciGec(4000);
  try {
    const g = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
    if (g) g.addEventListener('updatefound', () => isciGec(10000));
  } catch (_) {}
}
// Uygulamayı yeniden açar (?v= ile; adresteki kurulum bağlantısı korunur). Daha yeni sürüm biliniyor ama henüz inmediyse önce
// o indirilip önbelleğe yazılır (en çok 6 sn): eski servis çalışanı altında da yeni sürüm ilk açılışta gelir (R4-07).
async function yenile(v, geri) {
  if (GUNCEL.yeni > SURUM && GUNCEL.hazir < GUNCEL.yeni)
    try {
      await Promise.race([sayfaIndir(GUNCEL.yeni), new Promise(r => setTimeout(r, 6000))]);
    } catch (_) {}
  if (GUNCEL.isci) await Promise.race([GUNCEL.isci.then(() => isciGec(2500)).catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
  await geriBitti();
  /* s=: önbelleğe yazılmış sürüm; servis çalışanı (v241+) bunu görünce ağı beklemeden önbellekteki yeni sayfayı açar */
  const s = geri || Math.max(GUNCEL.hazir || 0, SURUM);
  const ac = () =>
    location.replace(location.pathname + '?v=' + (v || Date.now()) + '&s=' + s + (/^#[ka]=/.test(location.hash) ? location.hash : ''));
  ac();
  setTimeout(ac, 10000); // bu sayfa hâlâ duruyorsa açılış takılmıştır: ikinci istek hemen açılır
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    GUNCEL.gizT = Date.now();
    return;
  }
  GUNCEL.gorT = Date.now();
  if (GUNCEL.hazir > SURUM && GUNCEL.gizT && GUNCEL.gorT - GUNCEL.gizT >= 30000 && !guncelMesgul() && !yarimIs()) {
    yenile();
    return;
  }
  surumBak();
});
addEventListener('pointerdown', () => (GUNCEL.dokunus = Date.now()), { capture: true, passive: true });
setInterval(surumBak, 60000);
$('ysHazir').addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-ys]');
  if (!b) return;
  if (b.dataset.ys === 'guncelle') {
    b.disabled = true;
    yenile();
    return;
  }
  GUNCEL.sonra = GUNCEL.hazir;
  sinifYaz(ysBant(), 'acik', false);
});
// Menü → Uygulamayı güncelle: yeni sürüm varsa indirip açar; yoksa güncel olduğunu söyler
$('bGuncel').addEventListener('click', async () => {
  if (ornekteyse()) return;
  toast('Güncelleme denetleniyor…');
  const y = await surumSor();
  if (!y) {
    toast('Sunucuya ulaşılamadı; güncelleme denetlenemedi');
    return;
  }
  if (surumGeriMi(y)) {
    toast('Önceki sürüme (' + y + ') dönülüyor…');
    await sayfaIndir(y).catch(() => {});
    yenile(0, y);
    return;
  }
  if (!(y > SURUM)) {
    toast('Uygulama güncel · Sürüm ' + SURUM);
    return;
  }
  GUNCEL.yeni = Math.max(GUNCEL.yeni, y);
  toast('Yeni sürüm (' + y + ') indiriliyor…');
  yenile();
});

// ---- Açılış ----
// İlk boyamadan sonra: bir kare çizildikten sonra çalışır (ağ isteği başlatan, ekranı beklemeyen işler)
const boyamaSonra = f =>
  requestAnimationFrame(() =>
    setTimeout(() => {
      try {
        f();
      } catch (_) {}
    }, 0)
  );
async function basla() {
  setTimeout(() => {
    try {
      aracKart();
    } catch (_) {}
  }, 1500);
  PTS = gzSilik() ? [] : kodDuzelt(CFG.p); // silinmiş güzergah (155)
  dzGeriOku(); // düzenleyicide kaydedilmemiş değişiklikler (140)
  $('hBirlik').textContent = CFG.u || '';
  $('durum').textContent = 'Güzergah hazırlanıyor…';
  RC.ilk = 1;
  haritaBoyut();
  ROUTE = rotaHizli();
  setupYon();
  if (PTS.length < 2) gzBosYaz();
  boyamaSonra(() => havaGetir(true));
  // güvenli modda yol telefonda hesaplanır (yol ağı ilk kezse ≈13 MB iner): açılışın kendi işleri bitsin; yolu bilinmeyen güzergah çok beklemez
  if (GUV) setTimeout(rotaArkadaTamamla, rotaBekler() ? 1200 : 4000);
  else boyamaSonra(rotaArkadaTamamla);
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
  try {
    if (store.get('it_takip') === 1 && watchId == null) {
      startStop();
      if (watchId != null) surerYaz('Takip'); // 164
    } else if (store.get('it_izle') === 1 || (LINKLE && store.get('it_izle') == null)) izlemeSurdur(); // 560
  } finally {
    ilkDuzen();
    RC.ilk = 0;
  }
  hizliSonra(); // az önce kurulan konvoy hemen yola çıkar (310)
  ytSurdur(); // süren yol tarifi kaldığı yerden (511)
  setTimeout(konvoyOtoIzle, 4000); // komutan telefonu yoldaki konvoyu kendiliğinden izler (560)
}
/* Ana ekran ilk karede son hâliyle gelir: arşiv görünümü, gece haritası, son konum, hız/varış göstergesi, kartlar ve alt gezinme
   burada hemen kurulur. Ağ gerektirenler arka planda kendi sırasıyla sürer. */
function ilkDuzen() {
  temaUygula(); // açık / koyu görünüm (125)
  const d = f => {
    try {
      f();
    } catch (_) {}
  };
  d(gezinmeKur);
  d(() => {
    if (R.length && watchId == null && store.get('it_takip') !== 1 && !arsivMi()) {
      const tot = CUM[CUM.length - 1];
      if (prog > 0 && tot - prog < yakinM()) store.set('it_arsiv', arsivAnah());
    }
    arsivUygula();
  });
  d(ggUygula);
  d(sonFixGeriYukle);
  d(yetkiUygula);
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
    if (!iosKurulum()) hesapIlk();
  });
}
/* Açılış görseli: uygulama çizilir çizilmez kalkar. Harita karoları önbellekten gelir; ilk kare haritasıyla görünsün diye en çok 150 ms beklenir. */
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
  let yenileniyor = false;
  // kapalı uygulama bildirime dokunularak açıldı
  const bildirim = (/^#bildirim=([a-z]+)$/.exec(location.hash) || [])[1];
  if (bildirim) {
    history.replaceState(history.state, '', location.pathname + location.search);
    setTimeout(() => bildirimdenAc(bildirim), 600);
  }
  try {
    const yuklendi = await kisaLinkYukle();
    // telefondaki kurulumun yeni bağlantısı kabul edildi: soneki (.izle-/.arac) olan bağlantı yeniden açılışta işlenir
    if (yuklendi && KUR.adres) {
      if (KUR.adres.split('.').length > 2) {
        yenileniyor = true;
        yenile();
        return;
      }
      LINKLE = true;
    }
    if (CFG) basla();
    else {
      hesapAc();
      const kk = $('hsKodVar');
      if (kk) kk.hidden = false;
      if (KUR_IOS && !BAGIMSIZ) setTimeout(kurulumEkleGoster, 500);
    }
  } catch (e) {
    // hata konsolda görünsün, açılışın kalanı yine de sürsün
    setTimeout(() => {
      throw e;
    }, 0);
  } finally {
    if (!yenileniyor) acilisBitir();
  }
  // bağlantıyla gelen farklı kurulum sorulur; iPhone'un tarayıcısında kurulum bağlantısıyla açıldıysa ana ekrana ekleme anlatılır
  if (KUR.bekleyen) setTimeout(kurulumSor, 300);
  else if (CFG && iosKurulum()) setTimeout(kurulumHazirGoster, 400);
  setTimeout(surumBak, 2500);
  setTimeout(isciBak, 1500);
})();
