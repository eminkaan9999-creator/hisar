// ===== Konum doğruluğu: kendi GPS'inden en iyi fix, kaba konum uyarısı =====
// Kendi GPS'inden en iyi konumu toplar: yeter (25) m'den iyisi gelince ya da süre dolunca döner (yoksa son GPS kipi konumu).
// iPhone ilk yanıtta saatler önceki son konumu verebilir: eski konum hiç gelmez (000 knBayat; YÇN eski yerde kalıyordu, v247)
function benimKonum(sure, yeter) {
  sure = sure || 10000;
  yeter = yeter || 25;
  return new Promise(res => {
    let en = null,
      w = null,
      bitti = false;
    const son = () => {
      if (bitti) return;
      bitti = true;
      try {
        konumBirak(w);
      } catch (_) {}
      if (!en && GM.ll && Date.now() - GM.t < 60000) en = { ll: GM.ll, dog: GM.dog || 0 };
      res(en);
    };
    try {
      w = konumIzle(
        p => {
          const d = Math.round(p.coords.accuracy || 99999);
          if (!en || d < en.dog) en = { ll: [p.coords.latitude, p.coords.longitude], dog: d, ham: p.coords.hamHiz || 0 };
          if (d <= yeter) son();
        },
        e => {
          if (e && e.code === 1) son(); // izin yok: beklenmez
        }
      );
    } catch (_) {
      son();
    }
    setTimeout(son, sure);
  });
}
// Kaba konumun nedenini ve çözümünü anlatan pencere (GPS durumu ya da "Neden?" düğmesinden)
function kabaKonumYardim() {
  // intikalde haritanın kendi konum izlemesi durur (GM eskir): satırda "±1,5 km" yazarken pencere "±8 m" diyordu (v259)
  const d = Math.round((watchId != null && CS.kabaAcc) || GM.dog || 0),
    hata = d >= 1000 ? ondalik(d / 1000) + ' km' : d + ' m',
    /* ayar adımları telefonun kendi ayar adlarıyla: iPhone'da "Kesin Konum" (Safari), Android'de "Tam konum" (tarayıcının izni) */
    kesin = KUR_IOS ? 'Kesin Konum' : 'Tam konum',
    ayar = KUR_IOS
      ? "<ol class=\"adimlar\"><li><b>Ayarlar</b> uygulamasını açın.</li><li><b>Gizlilik ve Güvenlik</b> &gt; <b>Konum Servisleri</b>'ne girin.</li><li>Listede <b>Safari Web Siteleri</b>'ne girin (ana ekrandaki HİSAR konumu buradan alır).</li><li><b>Uygulamayı Kullanırken</b> seçili olsun ve <b>Kesin Konum</b>'u açın.</li><li>HİSAR'ı kapatıp yeniden açın.</li></ol>"
      : "<ol class=\"adimlar\"><li><b>Ayarlar</b> uygulamasını açın ve <b>Konum</b>'a girin.</li><li><b>Konum hizmetleri</b> içinde <b>Google Konum Doğruluğu</b> açık olsun.</li><li><b>Uygulama konum izinleri</b>'nde HİSAR'ı açan tarayıcıyı (çoğunlukla <b>Chrome</b>) seçin.</li><li><b>Yalnızca uygulama kullanılırken izin ver</b> seçili olsun ve <b>Tam konumu kullan</b>'ı açın.</li><li>HİSAR'ı kapatıp yeniden açın.</li></ol>";
  pencereKur('ovKaba', {
    tur: 'alt',
    baslik: 'Konum yaklaşık geliyor',
    govde:
      '<div class="yigin">' +
      '<p class="aciklama">Telefon şu an konumu <b>±' +
      esc(hata) +
      '</b> hatayla veriyor. ' +
      kesin +
      ' açıksa bunun en sık nedeni <b>GPS sinyalinin alınamamasıdır</b>: bina içinde, araç içinde ya da kapalı alanda telefon konumu baz istasyonundan tahmin eder.</p>' +
      '<h3 class="bolum-bas">Önce bunları deneyin</h3>' +
      '<ol class="adimlar"><li><b>Açık alana çıkın</b> ya da cama yaklaşın; 1–2 dakika içinde düzelir.</li><li><b>Wi-Fi</b>\'ı açık tutun (bağlanmasanız da konumu iyileştirir).</li><li>Olmazsa <b>Uçak Modu</b>\'nu açıp kapatın.</li></ol>' +
      '<h3 class="bolum-bas">Hâlâ düzelmiyorsa: ' +
      kesin +
      '</h3>' +
      ayar +
      '<p class="dipnot">Kapalı alanda ya da bina içindeyseniz açık alana çıkınca konum birkaç saniyede düzelir.</p>' +
      '</div>'
  });
  pencereAc('ovKaba');
}
// Doğruluk dairesi (40 m'den kabaysa) ve 40 sn'den uzun süren kaba konumda harita üstünde uyarı şeridi
function dogrulukGoster(ll, d) {
  try {
    if (d > 40) {
      if (!GM.c) {
        const renk = hrtRenk('--mavi', '#8abaf0');
        GM.c = L.circle(ll, {
          radius: d,
          color: renk,
          weight: 1,
          opacity: 0.5,
          fillColor: renk,
          fillOpacity: 0.08,
          interactive: false
        }).addTo(map);
      } else {
        GM.c.setLatLng(ll);
        GM.c.setRadius(d);
      }
    } else if (GM.c) {
      map.removeLayer(GM.c);
      GM.c = null;
    }
  } catch (_) {}
  const kaba = d >= 800;
  if (kaba) {
    if (!GM.kabaT) GM.kabaT = Date.now();
  } else GM.kabaT = 0;
  let b = $('kabaBant');
  // kısa süreli kaba konum (GPS kilitlenirken) uyarı göstermez; 40 sn sürerse ve kullanıcı kapatmadıysa gösterir
  if (kaba && Date.now() - GM.kabaT > 40000 && !sessionStorage.getItem('it_kabaKapat')) {
    if (!b) b = kabaBantKur();
    yaz(b.querySelector('.hrt-kaba-yazi'), 'GPS zayıf · konum ±' + (d >= 1000 ? ondalik(d / 1000) + ' km' : d + ' m'));
    kabaBantAc(true);
  } else kabaBantAc(false);
}
function kabaBantAc(ac) {
  const b = $('kabaBant');
  if (!b || b.hidden !== ac) return;
  gizle(b, !ac);
  evSeritDegisti();
}
// Kaba konum şeridini harita üstü yuvasına bir kez kurar
function kabaBantKur() {
  const b = document.createElement('div');
  b.id = 'kabaBant';
  b.className = 'serit uyari hrt-kaba';
  b.setAttribute('role', 'status');
  b.hidden = true;
  b.innerHTML =
    ik('sinyal-dusuk') +
    '<span class="hrt-kaba-yazi"></span><button type="button" class="dugme kucuk" id="kbNe">Neden?</button><button type="button" class="dugme-ik" id="kbX" aria-label="Uyarıyı kapat">' +
    ik('kapat') +
    '</button>';
  ($('anaYuvaUst') || document.body).append(b);
  $('kbNe').onclick = kabaKonumYardim;
  $('kbX').onclick = () => {
    try {
      sessionStorage.setItem('it_kabaKapat', '1');
    } catch (_) {}
    kabaBantAc(false);
  };
  return b;
}
