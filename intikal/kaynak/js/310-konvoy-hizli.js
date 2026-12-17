// ===== Hızlı konvoy: izin beklemeden kur, başlat, paylaş =====
const HZ = { var: null, ara: [], cikis: null, cikisAd: '' };
function hzCiz() {
  const v = $('hzVarSec');
  v.hidden = !HZ.var;
  if (HZ.var) {
    v.innerHTML = '<span>🏁</span><b>' + esc(HZ.var.ad) + '</b><button aria-label="Kaldır">✕</button>';
    v.querySelector('button').onclick = () => {
      HZ.var = null;
      hzCiz();
    };
  }
  $('hzAraList').innerHTML = HZ.ara
    .map(
      (a, i) =>
        '<div class="hzSec"><span>🚩</span><b>' +
        esc(a.ad) +
        '</b><small>Ara durak ' +
        (i + 1) +
        '</small><button data-i="' +
        i +
        '" aria-label="Kaldır">✕</button></div>'
    )
    .join('');
  $('hzAraList')
    .querySelectorAll('button')
    .forEach(
      b =>
        (b.onclick = () => {
          HZ.ara.splice(+b.dataset.i, 1);
          hzCiz();
        })
    );
}
function hzKonum() {
  return new Promise(res => {
    const ll = (typeof GM !== 'undefined' && GM.ll) || lastFix;
    if (ll) {
      res(ll);
      return;
    }
    try {
      navigator.geolocation.getCurrentPosition(
        p => res([p.coords.latitude, p.coords.longitude]),
        () => res(null),
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
      );
    } catch (_) {
      res(null);
    }
  });
}
// konumun yer adını düzgün bul: yakın kontrol noktası → mahalle/köy, ilçe, il → koordinat
async function yerAdiBul(ll) {
  const ko = ll[0].toFixed(5) + ', ' + ll[1].toFixed(5);
  try {
    let en = null,
      ed = 1e9;
    PTS.forEach(p => {
      const d = hav(ll, [+p[4], +p[5]]);
      if (d < ed) {
        ed = d;
        en = p;
      }
    });
    if (en && ed < 1500) return { kisa: String(en[2]), uzun: 'Kontrol noktası · ' + Math.round(ed) + ' m', ko };
  } catch (_) {}
  const tek = a => [...new Set(a.filter(Boolean))];
  try {
    const c = new AbortController();
    setTimeout(() => c.abort(), 5000);
    const j = await (
        await fetch(
          'https://nominatim.openstreetmap.org/reverse?format=json&zoom=17&addressdetails=1&accept-language=tr&lat=' +
            ll[0] +
            '&lon=' +
            ll[1],
          { signal: c.signal }
        )
      ).json(),
      a = j.address || {};
    const yer = a.military || a.amenity || (a.building && j.name) || '',
      mah = a.neighbourhood || a.quarter || a.suburb || a.village || a.hamlet || a.isolated_dwelling || '',
      ilce = a.town || a.city_district || a.county || a.municipality || '',
      il = a.province || a.state || a.city || '';
    const P = tek([yer || (j.name && j.name !== ilce && j.name !== il) ? yer || j.name : '', mah, ilce, il]);
    if (P.length) return { kisa: P[0], uzun: P.slice(1).join(', ') + (a.road ? ' · ' + a.road : ''), ko };
  } catch (_) {}
  try {
    const c = new AbortController();
    setTimeout(() => c.abort(), 5000);
    const j = await (await fetch('https://photon.komoot.io/reverse?lang=tr&lat=' + ll[0] + '&lon=' + ll[1], { signal: c.signal })).json(),
      f = ((j.features || [])[0] || {}).properties || {};
    const P = tek([f.name, f.district || f.locality, f.city || f.county, f.state]);
    if (P.length) return { kisa: P[0], uzun: P.slice(1).join(', ') + (f.street ? ' · ' + f.street : ''), ko };
  } catch (_) {}
  return { kisa: 'Konum ' + ko, uzun: 'yer adı bulunamadı', ko };
}
async function hzYerAd(ll) {
  const y = await yerAdiBul(ll);
  HZ.cikisY = y;
  return y.kisa;
}
function hzNrCiz(dur) {
  const y = HZ.cikisY;
  try {
    $('hzNereden').classList.toggle('kaba', HZ.dog >= 800);
  } catch (_) {}
  $('hzNrAd').textContent = y ? y.kisa : 'Bulunduğum yer';
  $('hzNrAlt').textContent = dur || (y ? [y.uzun, y.ko + (HZ.dog ? ' · ±' + HZ.dog + ' m' : '')].filter(Boolean).join('\n') : '');
}
async function hzKonumAl() {
  HZ.cikis = null;
  HZ.cikisAd = '';
  HZ.cikisY = null;
  HZ.dog = 0;
  hzNrCiz('GPS konumu alınıyor… (açık alanda daha hızlı)');
  const k = await benimKonum(12000);
  if (!k) {
    hzNrCiz('Konum alınamadı – telefonun konum iznini açın');
    return;
  }
  HZ.cikis = k.ll;
  HZ.dog = k.dog;
  hzNrCiz('Yer adı bulunuyor… (' + k.ll[0].toFixed(5) + ', ' + k.ll[1].toFixed(5) + ')');
  HZ.cikisAd = await hzYerAd(k.ll);
  hzNrCiz();
  if (k.dog >= 800) {
    $('hzUy').innerHTML =
      '⚠️ Konum ±' + (k.dog / 1000).toFixed(1) + ' km sapmalı. <a href="#" id="hzKabaL" style="color:#8fd6cc">Kesin Konum\'u açın</a>';
    $('hzKabaL').onclick = e => {
      e.preventDefault();
      GM.dog = k.dog;
      kabaKonumYardim();
    };
  } else $('hzUy').textContent = '';
}
async function hizliAc() {
  if (watchId != null) {
    if (
      !(await onay(
        'Süren intikali durdurup hızlı konvoy kurulsun mu?',
        'Süren intikalin takibi durdurulur; ilerleme bilgisi silinmez. Ardından yeni hızlı konvoyun varış yerini seçersiniz.'
      ))
    )
      return;
    if (watchId != null) await startStop();
    if (watchId != null) return;
  }
  if (!kimSor(false)) return;
  HZ.var = null;
  HZ.ara = [];
  hzCiz();
  $('hzUy').textContent = '';
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  $('ovHizli').classList.add('open');
  hzKonumAl();
}

(() => {
  let araMod = false;
  yerAra($('hzNereye'), $('hzNereyeK'), (ll, ad) => {
    const x = { ll, ad: String(ad || 'Nokta').slice(0, 40) };
    if (araMod) {
      HZ.ara.push(x);
      araMod = false;
      $('hzNereye').placeholder = 'Varış yeri ara (birlik, ilçe, adres)…';
    } else HZ.var = x;
    $('hzNereye').value = '';
    hzCiz();
  });
  $('hzAraEkle').onclick = () => {
    araMod = true;
    $('hzNereye').placeholder = 'Ara durak ara…';
    $('hzNereye').focus();
  };
  $('bHizli').onclick = hizliAc;
  $('hzHarVar').onclick = () => hzHaritaSec('var');
  $('hzHarAra').onclick = () => hzHaritaSec('ara');
  $('hzNrYenile').onclick = hzKonumAl;
  $('akHizli').onclick = hizliAc;
  $('hzBasla').onclick = async () => {
    const u = $('hzUy');
    if (watchId != null) {
      u.textContent = 'Önce süren intikali durdurun';
      return;
    }
    if (!HZ.var) {
      u.textContent = 'Varış yerini seçin';
      $('hzNereye').focus();
      return;
    }
    if (!HZ.cikis) {
      u.textContent = 'Konum alınıyor…';
      HZ.cikis = await hzKonum();
      if (!HZ.cikis) {
        u.textContent = 'Konum alınamadı. Telefonun konum iznini açın.';
        return;
      }
    }
    if (!HZ.cikisAd) HZ.cikisAd = await hzYerAd(HZ.cikis);
    const ad = $('hzAd').value.trim() || HZ.cikisAd + ' → ' + HZ.var.ad,
      pl = $('hzPl').value.trim().toUpperCase(),
      per = Math.max(0, parseInt($('hzPer').value) || 0);
    const pl_ = {
      ad: '⚡ ' + ad,
      hz: 1,
      olay: $('hzAd').value.trim(),
      n: [{ ad: HZ.cikisAd, ll: HZ.cikis }].concat(HZ.ara, [HZ.var]),
      a: [{ plaka: pl, tip: '', kom: '', er: per || '' }]
    };
    // eski güzergahı Planlar'a sakla
    try {
      const eski = ORD.map(i => PTS[i])
        .filter(Boolean)
        .map(p => ({ ad: String(p[2] || ''), ll: [+p[4], +p[5]] }));
      if (eski.length >= 2) {
        const ep = plYeni();
        ep.ad = 'Önceki güzergah (' + new Date().toLocaleDateString('tr-TR') + ')';
        ep.n = eski;
        await plKaydet(ep);
      }
    } catch (_) {}
    store.set('it_hizli', { t: Date.now(), ad, pl, var: HZ.var.ad, cikis: HZ.cikisAd });
    $('hzBasla').disabled = true;
    $('hzBasla').textContent = 'Hazırlanıyor…';
    try {
      await plUygula(pl_, true);
    } catch (e) {
      $('hzBasla').disabled = false;
      $('hzBasla').textContent = '⚡ Oluştur ve başlat';
      u.textContent = 'Oluşturulamadı: ' + (e.message || e);
    }
  };
  // yenilemeden sonra: takibi başlat, paylaşım ekranını aç
  const h = store.get('it_hizli');
  if (h && !h.ok && Date.now() - h.t < 5 * 60000) {
    h.ok = 1;
    store.set('it_hizli', h);
    setTimeout(async () => {
      try {
        if (yon !== 'G') setYon('G');
      } catch (_) {}
      try {
        if (watchId == null) await startStop();
      } catch (_) {}
      try {
        await msjGonder('⚡ HIZLI KONVOY başladı: ' + h.cikis + ' → ' + h.var + (h.pl ? ' · ' + h.pl : ''), '');
      } catch (_) {}
      $('hzOkAlt').innerHTML =
        '<b>' + esc(h.ad) + '</b><br>Takip bu telefondan başladı. Linki paylaşın: açan herkes konvoyu canlı izler ve mesaj atar.';
      document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
      $('ovHizliOk').classList.add('open');
    }, 2500);
  }
  $('hzPaylasIzle').onclick = () => {
    const k = kisaKod(),
      h_ = store.get('it_hizli') || {};
    if (!k) {
      toast('Kurulum kısa linkle yapılmamış');
      return;
    }
    paylas(
      'HİSAR – ' +
        (h_.ad || 'Konvoy') +
        ' canlı izleme.\nLinki açın; konvoyu haritada canlı izleyin, uygulamadan mesaj atın:\n' +
        location.origin +
        location.pathname +
        '#a=' +
        k
    );
  };
  $('hzPaylasArac').onclick = () => aracDavet();
})();
