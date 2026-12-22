/* iPhone simülatör testi (sim_test.sh, 7. adım): oturum ekranı iPhone'un kendi tarayıcı motorunda ölçülür.
   Başla, Dur ve Yeni oturum düğmeleri kaydırmadan ekranda mı; hedef ve skor alt çubuğun üstüne sığıyor mu?
   Sonuçlar uygulama günlüğüne "duzen <adım>: TAMAM|SORUN ..." satırlarıyla yazılır; betik bu satırları okur.
   Akış: Başla ölçülür → 4 sn sonra Başla'ya basılır (sensör yoksa çıkan kâğıtta Deneme modu seçilir) →
   2 atış gelince Dur, hedef ve skor ölçülür → 5 sn sonra Dur'a basılır → Yeni oturum ölçülür.
   Beklemeler, betik her adımın ekran görüntüsünü alabilsin diyedir.
   Yalnız blok yorum kullanılır: betik yorumları atıp dosyayı tek satıra indirir ve uygulamaya argüman olarak verir. */
void function () {
  var G = function (id) { return document.getElementById(id); };
  var kutu = function (e) {
    if (!e || !e.getClientRects().length) return null;
    var r = e.getBoundingClientRect();
    return [Math.round(r.top), Math.round(r.bottom), Math.round(r.left), Math.round(r.right)];
  };
  /* öğenin ortasında en üstte kendisi mi var (başka bir şey örtmüyor mu) */
  var ustte = function (e) {
    var r = e.getBoundingClientRect(), t = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    return !!t && (t === e || e.contains(t));
  };
  /* çentik ve ana ekran çizgisi için ayrılan boşluk (env(safe-area-inset-*)) */
  var guvenli = function () {
    var p = document.createElement('div');
    p.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
    document.body.appendChild(p);
    var c = getComputedStyle(p), v = [Math.round(parseFloat(c.paddingTop) || 0), Math.round(parseFloat(c.paddingBottom) || 0)];
    p.remove();
    return v;
  };
  var yaz = function (adim, tamam, ek) { console.log('duzen ' + adim + ': ' + (tamam ? 'TAMAM' : 'SORUN') + ' ' + ek); };
  /* düğme: kaydırma alanının (main) görünen kısmında, ekranın içinde, örtülmemiş ve beklenen yazıyla */
  var dugme = function (id, yazi, kaydirmasiz) {
    var ana = G('main'), m = ana.getBoundingClientRect(), e = G(id), k = kutu(e), g = guvenli();
    var alt = Math.min(Math.round(m.bottom), innerHeight - g[1]);
    var metin = e ? e.textContent.replace(/\s+/g, ' ').trim() : '';
    var tamam = !!k && k[0] >= Math.round(m.top) - 1 && k[1] <= alt + 1 && k[2] >= 0 && k[3] <= innerWidth + 1 && ustte(e)
      && metin.indexOf(yazi) >= 0 && (!kaydirmasiz || ana.scrollTop === 0);
    return { tamam: tamam, ek: 'dugme=' + (k ? k.join(',') : 'yok') + ' yazi="' + metin + '" main=' + Math.round(m.top) + '-' + Math.round(m.bottom)
      + ' ekran=' + innerWidth + 'x' + innerHeight + ' guvenli=' + g.join('/') + ' kaydirma=' + Math.round(ana.scrollTop) };
  };
  /* koşul sağlanana ya da süre dolana kadar çeyrek saniyede bir bakar */
  var bekle = function (kosul, sure, sonra) {
    var t0 = Date.now(), z = setInterval(function () {
      var v = false;
      try { v = kosul(); } catch (e) {}
      if (v || Date.now() - t0 > sure) { clearInterval(z); sonra(!!v); }
    }, 250);
  };
  var atis = function () { var e = G('sessShots'); return e ? parseInt(e.textContent, 10) || 0 : 0; };
  var surer = function () { var c = G('sessBar'); return !!c && !c.hidden; };

  try {
    var b = dugme('btnStart', 'Başla', true);
    yaz('basla', b.tamam, b.ek);
  } catch (e) { yaz('basla', false, 'hata=' + e.message); }

  setTimeout(function () {
    var s = G('btnStart');
    if (s) s.click();
    bekle(function () { var d = G('ncDemo'); if (d) { d.click(); return true; } return surer(); }, 6000, function () {
      bekle(function () { return atis() >= 2; }, 45000, function (geldi) {
        setTimeout(function () {
          try {
            var d = dugme('btnStop', 'Dur', true);
            yaz('dur', geldi && d.tamam, 'atis=' + atis() + ' ' + d.ek);
            var c = kutu(document.querySelector('.s-bar')), h = kutu(G('ring')), sk = kutu(document.querySelector('#skorCauses .hd-skor b'));
            var p = G('drillPanel'), en = h ? h[3] - h[2] : 0;
            var alt = Math.min(Math.round(G('main').getBoundingClientRect().bottom), innerHeight - guvenli()[1]);
            /* alt çubuk ekranda, hedef ve skor çubuğun üstünde, hedef en küçük boyundan (200 px) büyük */
            var sigdi = !!c && !!h && !!sk && c[1] <= alt + 1 && h[1] <= c[0] + 1 && sk[1] <= c[0] + 1 && en >= 200;
            yaz('sigma', geldi && sigdi, 'hedef=' + (h ? h[0] + '-' + h[1] : 'yok') + ' hedefEn=' + en + ' skor=' + (sk ? sk[0] + '-' + sk[1] : 'yok')
              + ' cubuk=' + (c ? c[0] + '-' + c[1] : 'yok') + ' panel=' + (p && !p.hidden ? 'acik' : 'kapali'));
          } catch (e) { yaz('dur', false, 'hata=' + e.message); }
          setTimeout(function () {
            var st = G('btnStop');
            if (st) st.click();
            setTimeout(function () {
              try { var y = dugme('btnStop', 'Yeni oturum', false); yaz('yeni', y.tamam, y.ek); }
              catch (e) { yaz('yeni', false, 'hata=' + e.message); }
            }, 2000);
          }, 5000);
        }, 1800);
      });
    });
  }, 4000);
}();
