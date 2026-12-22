/* iPhone simülatör testi (sim_test.sh, 8. adım): Unit CamS3 iPhone'un kendi tarayıcı motorunda.
   Bu makinede çalışan sahte kameraya (sahte_cams3_calistir.js, 127.0.0.1:C3PORT) uygulamanın kendi yoluyla bağlanılır.
   1) Uygulama bir sahne çizer (duvar, pano, eğik duran Hisar Akıllı Hedef) ve sahte kameraya gönderir.
   2) Bilgi için: iPhone'un motoru kameranın akışını (multipart/x-mixed-replace) fetch'e okutuyor mu? ("cams3 akis: BILGI ...")
   3) Kamera ekranında "CamS3'e bağlan"a basılır: bağlandı mı, kareler geliyor mu, akıllı hedef bulundu mu?
   Sonuçlar günlüğe "cams3 baglanti|hedef: TAMAM|SORUN ..." satırlarıyla yazılır; betik bu satırları okur.
   Yalnız blok yorum kullanılır: betik yorumları atıp dosyayı tek satıra indirir ve uygulamaya argüman olarak verir. */
void function () {
  var h = window.__hisar, adres = '127.0.0.1:C3PORT', gonder = 'http://127.0.0.1:C3GONDER/taban';
  var yaz = function (adim, tamam, ek) { console.log('cams3 ' + adim + ': ' + (tamam ? 'TAMAM' : 'SORUN') + ' ' + ek); };
  var bekle = function (kosul, sure, sonra) {
    var t0 = Date.now(), z = setInterval(function () {
      var v = false;
      try { v = kosul(); } catch (e) {}
      if (v || Date.now() - t0 > sure) { clearInterval(z); sonra(!!v); }
    }, 250);
  };
  var sahne = function () {
    var W = 640, H = 480, c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.fillStyle = 'rgb(112,108,98)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgb(34,34,36)'; g.fillRect(W / 2 - 190, H / 2 - 225, 380, 450);
    var kose = [[-128, -186], [138, -180], [-136, 192], [131, 187]];
    var Hm = h.akhHom([[0, 0], [210, 0], [0, 297], [210, 297]], kose);
    var f = function (q) { var r = h.akhUyg(Hm, q); return [W / 2 + r[0], H / 2 + r[1]]; };
    h.akhCiz(g, f, Math.hypot(kose[2][0] - kose[0][0], kose[2][1] - kose[0][1]) / 297, { kagit: 'rgb(236,234,226)' });
    return c.toDataURL('image/jpeg', 0.82).split(',')[1];
  };
  var akisDene = function () {
    var ac = new AbortController(), birak = function (v) { try { ac.abort(); } catch (e) {} return v; };
    return Promise.race([
      fetch('http://' + adres + '/api/v1/stream', { cache: 'no-store', signal: ac.signal }).then(function (res) {
        var rd = res.body && res.body.getReader ? res.body.getReader() : null;
        if (!rd) return 'yanıt geldi, gövde okunamıyor';
        return rd.read().then(function (x) { return x.done ? 'veri gelmeden bitti' : 'okundu (' + x.value.length + ' bayt)'; }, function (e) { return 'okunamadı: ' + e.message; });
      }, function (e) { return 'istek sonuçsuz: ' + e.message; }),
      new Promise(function (r) { setTimeout(function () { r('3 sn içinde veri gelmedi'); }, 3000); })
    ]).then(birak);
  };
  var baglan = function () {
    h.S.lazer.on = true; h.S.lazer.tip = 'akilli'; h.S.lazer.kaynak = 'fisek'; h.S.lazer.c3 = { adres: adres };
    h.showView('kamera');
    setTimeout(function () {
      var b = document.getElementById('c3Baglan');
      if (b) b.click();
      bekle(function () { return h.c3Bagli(); }, 12000, function (bagli) {
        setTimeout(function () {
          var d = (document.getElementById('kmDurum') || {}).textContent || '';
          yaz('baglanti', bagli && h.c3Bagli() && /CamS3 640/.test(d) && h.C3.kareN > 5 && h.C3.bozuk === 0,
            'tek=' + h.C3.tek + ' kare=' + h.C3.kareN + ' bozuk=' + h.C3.bozuk + ' fps=' + (h.LZ.fps || 0).toFixed(1) + ' durum="' + d + '" hata="' + (h.LZ.hata || '') + '"');
          if (!h.lzHazir() && !h.LZ.adim) { var t = document.getElementById('kmTan'); if (t) t.click(); }
          bekle(function () { return h.lzHazir(); }, 12000, function (hazir) {
            yaz('hedef', hazir, 'rozet="' + ((document.querySelector('#v-kamera .k-rozet') || {}).textContent || '') + '" durum="' + ((document.getElementById('kmDurum') || {}).textContent || '') + '"');
          });
        }, 2500);
      });
    }, 700);
  };
  try {
    fetch(gonder, { method: 'POST', body: sahne() }).then(function (r) { return r.text(); }).then(function (y) {
      console.log('cams3 sahne: BILGI ' + y);
      return akisDene();
    }).then(function (a) {
      console.log('cams3 akis: BILGI ' + a);
      setTimeout(baglan, 400);
    }, function (e) { yaz('baglanti', false, 'sahte kameraya ulaşılamadı: ' + e.message); yaz('hedef', false, ''); });
  } catch (e) { yaz('baglanti', false, 'hata=' + e.message); yaz('hedef', false, ''); }
}();
