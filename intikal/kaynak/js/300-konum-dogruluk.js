// ===== Konum doğruluğu: kendi GPS'inden en iyi fix, kaba konum uyarısı =====
function benimKonum(sure) {
  sure = sure || 10000;
  return new Promise(res => {
    let en = null,
      w = null,
      bitti = false;
    const son = () => {
      if (bitti) return;
      bitti = true;
      try {
        navigator.geolocation.clearWatch(w);
      } catch (_) {}
      if (!en && GM.ll && Date.now() - GM.t < 60000) en = { ll: GM.ll, dog: GM.dog || 0 };
      res(en);
    };
    try {
      w = navigator.geolocation.watchPosition(
        p => {
          const d = Math.round(p.coords.accuracy || 99999);
          if (!en || d < en.dog) en = { ll: [p.coords.latitude, p.coords.longitude], dog: d };
          if (d <= 25) son();
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 0, timeout: sure }
      );
    } catch (_) {
      son();
    }
    setTimeout(son, sure);
  });
}
function kabaKonumYardim() {
  let o = $('ovKaba');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovKaba';
    document.body.append(o);
  }
  o.innerHTML =
    '<div class="sheet menu"><div class="mbas"><h2>📍 Konum yaklaşık geliyor</h2><button class="mx" aria-label="Kapat" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div>' +
    '<p class="hzAc">Telefon şu an konumu <b>±' +
    ((GM.dog || 0) >= 1000 ? (GM.dog / 1000).toFixed(1) + ' km' : (GM.dog || 0) + ' m') +
    '</b> hatayla veriyor. Kesin Konum açıksa bunun en sık sebebi <b>GPS sinyalinin alınamaması</b>dır: bina içinde, araç içinde ya da kapalı alanda telefon konumu baz istasyonundan tahmin eder.</p><ol class="kbAd"><li><b>Açık alana çıkın</b> ya da cama yaklaşın; 1–2 dakika içinde düzelir</li><li><b>Wi‑Fi</b>\'ı açık tutun (bağlanmasanız da konumu iyileştirir)</li><li>Olmazsa <b>Uçak Modu</b>\'nu açıp kapatın</li></ol><p class="hzAc">Hâlâ düzelmiyorsa Kesin Konum ayarını kontrol edin:</p>' +
    "<ol class=\"kbAd\"><li><b>Ayarlar</b> uygulamasını açın</li><li><b>Gizlilik ve Güvenlik</b> → <b>Konum Servisleri</b></li><li>Listede <b>Safari Web Siteleri</b>'ne girin (ana ekrandaki HİSAR buradan konum alır)</li><li><b>Uygulamayı Kullanırken</b> seçili olsun ve <b>Kesin Konum</b>'u açın</li><li>HİSAR'ı kapatıp yeniden açın</li></ol>" +
    '<p class="hzAc">Kapalı alanda ya da bina içindeyseniz açık alana çıkınca konum birkaç saniyede düzelir.</p></div>';
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  o.classList.add('open');
}
function dogrulukGoster(ll, d) {
  try {
    if (d > 40) {
      if (!GM.c) {
        GM.c = L.circle(ll, {
          radius: d,
          color: '#3c9cf0',
          weight: 1,
          opacity: 0.5,
          fillColor: '#3c9cf0',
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
  let b = $('kabaBant');
  const kaba = d >= 800;
  if (kaba) {
    if (!GM.kabaT) GM.kabaT = Date.now();
  } else GM.kabaT = 0;
  // kısa süreli kaba konum (GPS kilitlenirken) uyarı göstermez; 40 sn sürerse ve kullanıcı kapatmadıysa gösterir
  if (kaba && Date.now() - GM.kabaT > 40000 && !sessionStorage.getItem('it_kabaKapat')) {
    if (!b) {
      b = document.createElement('div');
      b.id = 'kabaBant';
      document.body.append(b);
    }
    b.innerHTML =
      '<span>📡 GPS zayıf · konum ±' +
      (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m') +
      '</span><button id="kbNe">Neden?</button><button id="kbX" aria-label="Kapat">✕</button>';
    b.hidden = false;
    $('kbNe').onclick = kabaKonumYardim;
    $('kbX').onclick = () => {
      try {
        sessionStorage.setItem('it_kabaKapat', '1');
      } catch (_) {}
      b.hidden = true;
    };
  } else if (b) b.hidden = true;
}
