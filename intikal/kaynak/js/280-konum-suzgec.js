// ===== GPS modu: intikal yokken ana ekranda anlık konum takibi (navigasyon gibi) =====
const GM = { w: null, m: null, ll: null, t: 0, sp: 0, yon: null, elle: 0, gez: false, adT: 0 };
/* Harita konumunuza kendiliğinden yalnız siz başka yere bakmıyorken döner (v248, Google Maps gibi). Haritayı kaydırınca, bir yer
   arayınca ya da bir aracı gösterince bakılan yerde kalır (GM.gez); "Konumuma git" düğmesi takibi yeniden açar. Araç giderken 25 sn
   dokunulmazsa takip kendiliğinden açılır. */
function haritaGez() {
  if (document.body.classList.contains('ev')) evHarita(2); // ana ekrandaysak harita tam ekran açılır (562)
  GM.elle = Date.now();
  gmGez(true);
  haritaDur();
  // izlerken de: harita araçtan ayrılır, "Araca dön" çıkar (yoksa izleTakip onu hemen araca geri götürürdü)
  if (follow && haritaKonvoyda()) {
    follow = false;
    takipYaz();
  }
}
function gmGez(v) {
  GM.gez = v;
  GM.rota = 0; // haritayı başka bir iş aldı: ana ekrandan açılan harita artık güzergahı sığdırmaz (562)
  konumDugmeYaz();
}
/* Uzaktan izlerken harita konvoyundur (v256): konvoyun yeri bir kez okunduysa telefonun kendi konumu haritayı oynatmaz. Önceden izleme
   açılıp harita konvoya giderken gelen ilk GPS konumu onu geri çekiyordu: komutan, konvoy yeniden yayın yapana dek (izlenen telefon
   kilitliyse hiç) konvoyu değil, kendi çevresini görüyordu. Biten intikalde güzergah haritadan kalkar (370), harita yine kendi yerimizdir. */
function haritaKonvoyda() {
  return !!CS.izle && watchId == null && !!CS.yayinT && !YT.nav && (prog > 0 || !!lastFix) && !document.body.classList.contains('arsiv');
}
// İzlerken takip açıksa araç hep görünür: harita başka bir işle oradan ayrıldıysa geri getirilir (040, 0,4 sn'de bir bakar)
function izleTakip() {
  if (!follow || !haritaKonvoyda() || Date.now() < (GM.izT || 0) || Date.now() - elle < 8000 || NV.dokun > 0) return;
  const B = document.body.classList;
  if (map._animatingZoom || TK.on || haritaOrtulu() || document.hidden || B.contains('ytAcik') || B.contains('haritaSec')) return;
  const y = aracGor();
  if (!y || navGorunur(y)) return;
  GM.izT = Date.now() + 1500;
  navOrtala(y);
}
// Konum düğmesi, harita konumu izlerken mavidir. Yolda, harita aracı izlerken görünmez; harita kaydırılınca dolu mavi çıkar (31)
function konumDugmeYaz() {
  const b = $('fOrtala'),
    yolda = watchId != null || haritaKonvoyda(),
    ad = yolda ? 'Araca dön' : 'Konumuma git';
  // yol tarifi yürürken de harita aracın peşindedir (040 navKim)
  sinifYaz(b, 'bagli', yolda || document.body.classList.contains('ytYolda') ? follow : !GM.gez && !!GM.ll && !evRota());
  if (b.getAttribute('aria-label') !== ad) b.setAttribute('aria-label', ad);
}
try {
  map.on('dragstart', haritaGez);
} catch (_) {}
// Konvoydan son 30 dakikada konum geldiyse (konaklarken gelmese de, 252) ve intikal bitmediyse uzaktan izleme canlıdır. Biten, varışı
// yazılandır: varışa 1,5 km kala bitmiş sayılıyor, komutanın ekranı konvoy yoldayken "İntikal tamamlandı"ya geçiyordu (v259)
function konvoyCanli() {
  try {
    if (!CS.izle) return false;
    if (varisVar()) return false;
    const t = Math.max(CS.satAlT || 0, (CS.taban && (CS.taban.al || CS.taban.t)) || 0);
    return !!t && (Date.now() - t < 30 * 60000 || !!konakUykusu());
  } catch (_) {
    return false;
  }
}
// GPS kipi (intikal yokken kendi konumunu izleme) açık olmalı mı. Kapalı intikalde kurulumun paylaşım bölümü saklıdır (016): yola çıkmadan
// kendi yeri haritada görünmüyor, "Konumum" düğmesi işlemiyordu (v274)
function gpsAktifOlmali() {
  return document.visibilityState === 'visible' && watchId == null && !konvoyCanli() && (KAPALI || !!(CFG && CFG.c));
}
// GPS kipini kapatır: izleme, işaret ve gövde sınıfı kaldırılır
function gpsDurdur() {
  if (GM.w != null) {
    try {
      konumBirak(GM.w);
    } catch (_) {}
    GM.w = null;
  }
  if (GM.m) {
    try {
      map.removeLayer(GM.m);
    } catch (_) {}
    GM.m = null;
  }
  GM.eski = 0;
  GM.geri = 0;
  clearTimeout(GM.hizT);
  if (!document.hidden) gmGez(false); // uygulamadan çıkılıp dönülünce harita bakılan yerde kalır
  document.body.classList.remove('gpsMod');
}
// ===== Konum süzgeci: iPhone arada baz istasyonundan kaba konum verince işaret zıplamasın =====
// Konum kabul edilsin mi: birden çok kabalaşan, imkânsız hızla sıçrayan ya da km'lik sapmalı konum en çok 6 kez üst üste yok sayılır.
// Geç gelen eski konum (zaman damgası geri) ve aynı konumun ikinci kez gelmesi reddedilir (R2-32); saat 1 dk'dan çok geri alındıysa süzgeç baştan kurulur.
/* son: bilinen son konum { ll, t }. Telefon uzun süre kilitliyken konum gelmez; açılınca gelen ilk kaba konum (Wi-Fi'den bulunan yer) bazen
   onlarca km yanlıştır. Bilinen yerden uzaktaysa kesin bir konum gelene dek, en çok 12 sn kullanılmaz (v260): çıkışta duran araca "hareket
   edildi" yazılıp bildirim gidiyor, yolda duran araçta sıradaki nokta geçilmiş sayılıyordu */
function fixIyiMi(st, p, son) {
  const ll = [p.coords.latitude, p.coords.longitude],
    t = p.timestamp || Date.now(),
    acc = p.coords.accuracy || 9999;
  if (st.ll && t < st.t) {
    if (st.t - t < 60000) return false;
    st.ll = null;
  } else if (st.ll && t === st.t && ll[0] === st.ll[0] && ll[1] === st.ll[1]) return false;
  if (!st.ll || t - st.t > 90000) {
    if (son && son.ll && t - son.t > 180000 && acc > 25 && hav(son.ll, ll) > 1000 + acc) {
      if (!(t - st.bekS < 150000)) st.bek = t; // telefon yeniden açıldı: bekleyiş baştan başlar
      st.bekS = t;
      if (t - st.bek < 12000) return false;
    }
    st.ll = ll;
    st.t = t;
    st.dog = acc;
    st.red = 0;
    return true;
  }
  const d = hav(st.ll, ll),
    dt = Math.max(0.5, (t - st.t) / 1000),
    onceki = st.dog || 50;
  let kotu = false;
  if (acc > 250 && acc > 3 * onceki) kotu = true; // birden çok daha kaba konum
  if (d / dt > 70 && d > acc + onceki) kotu = true; // imkânsız sıçrama (>250 km/sa)
  if (acc > 2000) kotu = true; // km'lik sapma
  if (kotu && st.red < 6) {
    st.red++;
    return false;
  }
  st.yeni = kotu ? 1 : 0; // en fazla 6 kez üst üste yok say
  st.ll = ll;
  st.t = t;
  st.dog = acc;
  st.red = 0;
  return true;
}
const FS_GM = {},
  FS_CK = {},
  FS_AR = {},
  FS_ANA = {};
// GPS işaretinin katmanı (araç ve noktaların üstünde); bir kez kurulur
function gpsKatman() {
  try {
    if (map.getPane && map.createPane) {
      if (!map.getPane('gpsPane')) {
        map.createPane('gpsPane');
        map.getPane('gpsPane').style.zIndex = 660;
      }
      return 'gpsPane';
    }
  } catch (_) {}
  return 'markerPane';
}
// GPS işareti bir kez kurulur; sonra yalnız yeri, yönü (--yon) ve sınıfları değişir (her konumda işaret yeniden çizilmez)
function gpsIsaret(ll, eski) {
  GM.m = L.marker(ll, {
    icon: L.divIcon({
      className: '',
      html: '<div class="hrt-gps' + (eski ? ' hrt-eski' : '') + '"><b></b><i></i></div>',
      iconSize: [0, 0]
    }),
    zIndexOffset: 1200,
    interactive: false,
    keyboard: false,
    pane: gpsKatman()
  }).addTo(map);
  return GM.m;
}
// İşaretin görünümünü günceller: yönlü (hareket halinde koni), eski (son bilinen konum)
function gpsGorunum(yonlu, yon) {
  const e = GM.m && GM.m.getElement() && GM.m.getElement().firstElementChild;
  if (!e) return;
  sinifYaz(e, 'hrt-yonlu', yonlu);
  sinifYaz(e, 'hrt-eski', false);
  // intikal duraklatılmışken telefon aracın yanındaysa mavi nokta aracın üstüne binmez
  let ustte = false;
  try {
    const a = map.hasLayer(bus) && bus.getLatLng();
    ustte = !!a && !!GM.ll && hav([a.lat, a.lng], GM.ll) < 120;
  } catch (_) {}
  sinifYaz(e, 'hrt-ustte', ustte);
  const y = Math.round(yon || 0) + 'deg';
  if (e._yon !== y) {
    e._yon = y;
    e.style.setProperty('--yon', y);
  }
}
// GPS kipinde hız göstergesine yazar (yalnız değişince); "–" konumun gelmediğini gösterir. Gösterge araç hızında görünür (31 .yuruyor): yürüyende
// ve yerinde duranda haritayı kaplamaz
function gpsHizYaz(v) {
  const hv = $('nhV'),
    bi = $('navHiz').querySelector('small');
  sinifYaz($('navHiz'), 'yuruyor', parseInt(v) >= 10);
  if (hv.textContent !== v) hv.textContent = v;
  if (bi.textContent !== 'km/sa') bi.textContent = 'km/sa';
  hizRenk(parseInt(v) || 0, 0);
}
// Konum bir süre gelmezse (giderken 10 sn, dururken 30 sn) son hız ekranda kalmaz: "–" yazılır, yeni konumla hız geri gelir.
// İntikalde hız göstergesini çekirdek yazar (370 hudYaz); ona dokunulmaz.
function gpsHizEski() {
  try {
    if (watchId != null || !document.body.classList.contains('gpsMod')) return;
    gpsHizYaz('–');
  } catch (_) {}
}
// GPS kipinde her yeni konum: süzgeç, hız ve yön, doğruluk dairesi, son konumun saklanması, işaret, hız göstergesi, yer adı
function gpsFix(p) {
  if (!fixIyiMi(FS_GM, p)) return;
  if (FS_GM.yeni) {
    GM.ll = null;
    GM.spS = 0;
  }
  const ll = [p.coords.latitude, p.coords.longitude],
    t = p.timestamp || Date.now();
  try {
    if (!store.get('it_konumIzin')) store.set('it_konumIzin', 1);
  } catch (_) {}
  const acc = p.coords.accuracy || 50;
  let sp = 0;
  if (p.coords.speed != null && p.coords.speed >= 0) sp = p.coords.speed;
  else if (GM.ll && t - GM.t >= 2000) {
    const d = hav(GM.ll, ll),
      dt = (t - GM.t) / 1000;
    if (d > Math.max(15, acc + (GM.dog || acc))) sp = Math.min(d / dt, 60);
  }
  GM.spS = GM.spS == null || sp === 0 ? sp : GM.spS * 0.55 + sp * 0.45;
  sp = GM.spS < 0.7 ? 0 : GM.spS;
  if (GM.ll && t - GM.t > 1500) {
    const d = hav(GM.ll, ll);
    if (d > Math.max(8, acc))
      GM.yon = (Math.atan2((ll[1] - GM.ll[1]) * Math.cos((ll[0] * Math.PI) / 180), ll[0] - GM.ll[0]) * 180) / Math.PI;
  }
  if (p.coords.heading != null && p.coords.heading >= 0 && sp > 1.5) GM.yon = p.coords.heading; // null >= 0 doğrudur: yön siliniyordu
  GM.ll = ll;
  GM.t = t;
  try {
    gpsMgrsYaz(ll);
  } catch (_) {}
  GM.sp = sp;
  GM.ham = p.coords.hamHiz || 0; // telefonun bildirdiği hız (doğrulanmadan; giderken açılan uygulamada ilk 10 sn GM.sp 0'dır, 392)
  GM.dog = Math.round(p.coords.accuracy || 0);
  yolKaydiEkle(ll, t, p.coords.accuracy, sp);
  // mavi nokta giderken altındaki yola oturur (026); kayıtlar ve gönderilenler telefonun bildirdiği konumdandır
  const yo = yolaOtur(ll, { sp, yon: p.coords.heading, acc: p.coords.accuracy, t }),
    yer = yo ? yo.ll : ll,
    yon_ = yo && yo.yon != null ? yo.yon : GM.yon;
  try {
    dogrulukGoster(yer, GM.dog);
  } catch (_) {}
  isrUyar(ll, sp, AR.w != null || YT.nav); // önündeki radar ve yolda bildirilenler (110)
  /* son konum saklanır: sonraki açılışta harita doğrudan buradan başlar */
  try {
    if (!GM.kayT || Date.now() - GM.kayT > 8000) {
      GM.kayT = Date.now();
      store.set('it_sonGM', {
        ll: [+ll[0].toFixed(6), +ll[1].toFixed(6)],
        t: Date.now(),
        z: map.getZoom(),
        ad: GM.eski ? '' : $('gpsYer').textContent
      });
    }
  } catch (_) {}
  if (GM.eski) {
    GM.eski = 0;
    if (GM.m) {
      try {
        map.removeLayer(GM.m);
      } catch (_) {}
      GM.m = null;
      GM.geri = 1;
    }
  }
  const yonlu = GM.yon != null && sp > 1.5;
  if (GM.gez && sp > 2.8 && Date.now() - GM.elle > 25000 && !pencereUst() && !TK.on) gmGez(false);
  /* başka yere bakılırken, pencere ya da yol tarifi açıkken harita kendiliğinden ortalanmaz */
  const serbest = !GM.gez && !evRota() && !haritaKonvoyda() && !pencereUst() && !document.body.classList.contains('ytAcik');
  if (!GM.m) {
    gpsIsaret(yer, false);
    gpsGorunum(yonlu, yon_);
    /* açılışta son bilinen konum gösteriliyorduysa harita zaten yerinde: yalnız ekran dışına çıktıysa kaydırılır */
    if (GM.geri) {
      GM.geri = 0;
      try {
        if (serbest && !navGorunur(yer)) navOrtala(yer);
      } catch (_) {}
    } else if (serbest)
      try {
        navOrtala(yer, Math.max(map.getZoom(), 14));
      } catch (_) {}
  } else {
    GM.m.setLatLng(yer);
    gpsGorunum(yonlu, yon_);
  }
  sinifYaz(document.body, 'gpsMod', true);
  try {
    gpsHizYaz(String(Math.round(sp * 3.6)));
  } catch (_) {}
  clearTimeout(GM.hizT);
  GM.hizT = setTimeout(gpsHizEski, sp > 0 ? 10000 : 30000);
  if (serbest && !navGorunur(yer)) navOrtala(yer);
  konumDugmeYaz();
  if (Date.now() - GM.adT > 60000) {
    GM.adT = Date.now();
    gpsYerYaz(ll).catch(() => {});
    if (!HAVA && !R.length) havaGetir(false); // güzergah yokken hava, telefonun yeri belli olunca alınır (240)
  }
  cikisYer(ll, GM.dog); // YÇN bulunulan yer (392)
}
// Haritanın görünen kısmı değişince (telefon çevrildi, panel büyüdü: 370) mavi nokta örtülü kaldıysa sonraki konum beklenmeden ortalanır
function gpsGorunurTut() {
  const B = document.body.classList;
  if (evRota()) return evSig(); // ana ekrandaki kart: bütün güzergah pencerede kalır (562)
  if (!GM.m || GM.eski || GM.gez || !GM.ll || haritaKonvoyda() || !B.contains('gpsMod') || B.contains('ytAcik') || pencereUst()) return;
  if (!navGorunur(GM.ll)) navOrtala(GM.ll);
}
/* Bulunulan yerin yazısı, dakikada bir: "yol · yerleşim" (asistan ve sonraki açılış kullanır; şerit yalnız konum kapalıyken görünür).
   Kendi haritamızdan bulunur; önceden normal modda konum dakikada bir adres servisine gidiyordu (v248) */
async function gpsYerYaz(ll) {
  await yolVerisiAl(ll);
  const yol = gpsYolAdi(ll),
    yer = yerelYerAdi(ll, 15) || gpsYakinYer(ll);
  yaz($('gpsYer'), (yol ? yol + ' · ' : '') + yer);
}
// Bulunulan yolun adı: ekrandaki haritanın yüklü parçalarındaki yol adlarından (OpenMapTiles "transportation_name") 40 m içindeki en
// yakını; harita çizilmiyorsa bellekteki yol verisinden (025); yoksa ''. Hiçbir yere istek gitmez.
function gpsYolAdi(ll) {
  let en = null;
  try {
    const m = VK.m,
      cos = Math.cos((ll[0] * Math.PI) / 180),
      K = 111320,
      px = ll[1] * cos * K,
      py = ll[0] * K;
    for (const f of m && VK.hazir ? m.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation_name' }) : []) {
      const p = f.properties || {},
        g = f.geometry,
        ad = p['name:tr'] || p.name || (p.ref ? String(p.ref) : '');
      if (!ad || !g) continue;
      const hatlar = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      for (const h of hatlar)
        for (let i = 0; i + 1 < h.length; i++) {
          const ax = h[i][0] * cos * K,
            ay = h[i][1] * K,
            dx = h[i + 1][0] * cos * K - ax,
            dy = h[i + 1][1] * K - ay;
          if (Math.abs(ax - px) > 3000 || Math.abs(ay - py) > 3000) continue;
          const L2 = dx * dx + dy * dy,
            t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0,
            d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
          if (d < 40 && (!en || d < en.d)) en = { d, ad: String(ad).slice(0, 60) };
        }
    }
  } catch (_) {}
  const y = en || yolBak(ll);
  return y ? y.ad : '';
}
// Yakında bilinen yerleşim yokken yer yazısı: 30 km içindeki en yakın güzergâh noktası ("Akpınar yakını · 4,2 km"), yoksa koordinat
function gpsYakinYer(ll) {
  let en = null;
  try {
    (PTS || []).forEach(p => {
      const d = hav(ll, [+p[4], +p[5]]);
      if (isFinite(d) && (!en || d < en.d)) en = { d, ad: noktaAdi(p) || String(p[0] || '') };
    });
  } catch (_) {}
  if (en && en.ad && en.d < 30000) return en.d < 300 ? en.ad : en.ad + ' yakını · ' + kmYaz(en.d);
  const ilce = ilceAdi(ll, 25000);
  return ilce ? ilce + ' yakını' : (+ll[0]).toFixed(5) + ', ' + (+ll[1]).toFixed(5);
}
// Açılışta (izin daha önce verildiyse) son bilinen konumu soluk işaretle gösterir ve haritayı oraya kurar; ilk GPS konumu gelince yerini alır
function gmGeriYukle() {
  try {
    if (
      GM.m ||
      GM.w != null ||
      CS.izle ||
      watchId != null ||
      store.get('it_takip') === 1 ||
      !gpsAktifOlmali() ||
      !store.get('it_konumIzin')
    )
      return;
    const s_ = store.get('it_sonGM');
    if (!s_ || !Array.isArray(s_.ll) || !isFinite(s_.ll[0]) || !isFinite(s_.ll[1]) || Date.now() - s_.t > 24 * 3600e3) return;
    gpsIsaret(s_.ll, true);
    GM.eski = 1;
    sinifYaz(document.body, 'gpsMod', true);
    gpsHizYaz('–'); /* canlı konum yok: hız bilinmiyor */
    if (s_.ad && !/alınıyor/.test(s_.ad)) yaz($('gpsYer'), s_.ad);
    if (evRota()) return; // ana ekrandaki kartta güzergah durur (562)
    const z = Math.max(11, Math.min(18, +s_.z || 14)),
      NP = navPad(),
      sz = map.getSize(),
      dy = sz.y / 2 - (NP.ust + (sz.y - NP.alt)) / 2;
    map.setView(map.unproject(map.project(L.latLng(s_.ll), z).add([0, dy]), z), z, { animate: false });
  } catch (_) {}
}
// GPS kipini koşula göre açar ya da kapatır (4 sn'de bir ve uygulama öne gelince).
// v229: izin kaydı beklenmez – telefon izni açıkça "reddedildi" demedikçe konum izlemesi kendiliğinden başlar (gerekirse telefon bir kez
// izin sorar). İzleme hata verirse ya da 40 sn'de tek konum gelmezse izleme baştan kurulur; konum gelene dek şeritte durum yazılır.
async function gpsKontrol() {
  try {
    if (!gpsAktifOlmali()) {
      gpsDurdur();
      return;
    }
    if (GM.w != null) {
      /* bekçi: izleme kurulu ama 40 sn'dir konum yok (telefon izlemeyi sessizce bırakmış olabilir): yeniden kurulur */
      if (Date.now() - Math.max(GM.wT || 0, GM.fixT || 0) > 40000) {
        try {
          konumBirak(GM.w);
        } catch (_) {}
        GM.w = null;
      } else return;
    }
    let durum = '';
    try {
      const r = await navigator.permissions.query({ name: 'geolocation' });
      durum = r.state;
      if (durum === 'granted') store.set('it_konumIzin', 1);
    } catch (_) {}
    if (durum === 'denied') {
      if (GM.eski) gpsDurdur();
      konumKapaliYaz(true); // haritada kırmızı "Konum kapalı" şeridi; dokununca adımlar (302)
      return;
    }
    if (GM.w != null) return;
    if (!konumIzinHazir(durum)) return; // ilk istekten önce bir kez "Birazdan telefon soracak: İzin Ver" açıklaması (302)
    if (!GM.ll && !GM.eski) gpsSeritDurum('Konum alınıyor…');
    GM.H = GM.H || hizDurum(1);
    GM.wT = Date.now();
    GM.w = konumIzle(
      p => {
        GM.fixT = Date.now();
        GM.hataK = 0;
        gpsFix(p);
      },
      e => {
        /* izin reddi: izleme bırakılır, şerit nedenini söyler; geçici hata (sinyal yok, süre doldu): bekçi yeniden kurar */
        if (e && e.code === 1) {
          try {
            konumBirak(GM.w);
          } catch (_) {}
          GM.w = null;
          konumKapaliYaz(true);
        } else if (!GM.ll) gpsSeritDurum('GPS sinyali aranıyor…');
      },
      1,
      null,
      GM.H
    );
  } catch (_) {}
}
// Henüz konum yokken şeritte durum yazısı (şerit görünür, harita işareti yok)
function gpsSeritDurum(m) {
  try {
    if ((GM.ll && !GM.eski) || konumKapaliMi()) return; // konum kapalıyken şeritte uyarı kalır (302)
    yaz($('gpsYer'), m);
    sinifYaz(document.body, 'gpsMod', true);
  } catch (_) {}
}
setInterval(gpsKontrol, 4000);
document.addEventListener('visibilitychange', gpsKontrol);
setTimeout(gpsKontrol, 1500);
// Harita çubuğundaki "Konumum": intikal yokken kendi konumuna götürür (izin yoksa ister); intikalde "Araca dön" ile aynı işi yapar
$('fOrtala').onclick = () => {
  if (watchId == null && !haritaKonvoyda()) {
    gmGez(false);
    if (YT.nav) return void $('bOrtala').click(); // yol tarifinde yönlendirme: harita yeniden aracı izler (510)
    if (GM.ll) {
      navOrtala(GM.ll, Math.max(map.getZoom(), 15));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      p => {
        store.set('it_konumIzin', 1);
        GM.H = GM.H || hizDurum(1);
        gpsFix(hizTek(GM.H, p));
        gpsKontrol();
      },
      e => (e && e.code === 1 ? konumIzinYok() : toast('Konum alınamadı: açık alana çıkıp yeniden deneyin')),
      { enableHighAccuracy: true, timeout: 15000 }
    );
    return;
  }
  $('bOrtala').click();
};
// Konum şeridine dokunmak: konum kapalıysa nasıl açılacağı yazılır (302); değilse kendi konumuna götürür
try {
  $('gpsSerit').addEventListener('click', () => (konumKapaliMi() ? konumIzinYardim() : $('fOrtala').click()));
} catch (_) {}
