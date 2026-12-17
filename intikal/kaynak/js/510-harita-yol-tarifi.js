// ===== Yol tarifi (Google Haritalar gibi) =====
const YT = {
  n: [
    { ad: 'Konumunuz', ben: 1 },
    { ad: '', ll: null }
  ],
  R: [],
  sec: 0,
  ly: L.layerGroup(),
  nav: false,
  w: null,
  sapma: 0,
  soylendi: {}
};
function ytMan(st) {
  const m = st.maneuver || {},
    md = m.modifier || '',
    t = m.type;
  const yon =
    {
      left: 'sola',
      'slight left': 'hafif sola',
      'sharp left': 'keskin sola',
      right: 'sağa',
      'slight right': 'hafif sağa',
      'sharp right': 'keskin sağa',
      straight: 'düz',
      uturn: 'U dönüşü'
    }[md] || '';
  const yol = st.ref ? st.ref.split(';')[0] + (st.name ? ' (' + st.name + ')' : '') : st.name || '';
  const ok =
    {
      left: '⬅️',
      'slight left': '↖️',
      'sharp left': '⬅️',
      right: '➡️',
      'slight right': '↗️',
      'sharp right': '➡️',
      straight: '⬆️',
      uturn: '↩️'
    }[md] || '⬆️';
  let e;
  if (t === 'depart') e = 'Yola çıkın' + (yol ? ', ' + yol + ' üzerinden' : '');
  else if (t === 'arrive') e = 'Varış noktasına ulaştınız';
  else if (t === 'roundabout' || t === 'rotary' || t === 'roundabout turn')
    e = 'Göbekte ' + (m.exit ? m.exit + '. çıkıştan' : '') + ' çıkın';
  else if (t === 'merge') e = (yon ? yon[0].toUpperCase() + yon.slice(1) + ' ' : '') + 'katılın';
  else if (t === 'on ramp') e = 'Bağlantı yoluna girin' + (yon && yon !== 'düz' ? ' (' + yon + ')' : '');
  else if (t === 'off ramp') e = 'Çıkıştan çıkın' + (yon && yon !== 'düz' ? ' (' + yon + ')' : '');
  else if (t === 'fork') e = 'Çatalda ' + (/left/.test(md) ? 'soldan' : /right/.test(md) ? 'sağdan' : 'düz') + ' devam edin';
  else if (t === 'end of road') e = 'Yolun sonunda ' + yon + ' dönün';
  else if (t === 'continue' || t === 'new name')
    e = md === 'straight' || !yon ? 'Düz devam edin' : yon[0].toUpperCase() + yon.slice(1) + ' devam edin';
  else if (md === 'uturn') e = 'U dönüşü yapın';
  else e = yon ? yon[0].toUpperCase() + yon.slice(1) + ' dönün' : 'Devam edin';
  return {
    ok: t === 'arrive' ? '🏁' : t === 'roundabout' || t === 'rotary' ? '🔄' : ok,
    e,
    yol: t === 'depart' || t === 'arrive' ? '' : yol
  };
}
const kmYaz = m => (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km');
const sureY = s => {
  const d = Math.round(s / 60);
  return d < 60 ? d + ' dk' : Math.floor(d / 60) + ' sa ' + (d % 60 ? (d % 60) + ' dk' : '');
};
function ytAc(hedef) {
  $('ovMenu').classList.remove('open');
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  if (hedef) {
    YT.n = [
      { ad: 'Konumunuz', ben: 1 },
      { ad: hedef.ad, ll: hedef.ll }
    ];
  }
  document.body.classList.add('ytAcik');
  $('ytUst').hidden = false;
  $('ytAlt').hidden = false;
  ytUstCiz();
  try {
    if (!map.hasLayer(YT.ly)) YT.ly.addTo(map);
  } catch (_) {}
  if (YT.n[YT.n.length - 1].ll) ytHesapla();
  else {
    $('ytOzet').innerHTML = '<p class="small" style="margin:6px 0">Nereye gitmek istiyorsunuz? Yukarıdan varış noktasını arayın.</p>';
    setTimeout(() => {
      const i = $('ytUst').querySelector('input[data-i="' + (YT.n.length - 1) + '"]');
      if (i) i.focus();
    }, 200);
  }
}
function ytKapat() {
  ytNavDur();
  document.body.classList.remove('ytAcik');
  $('ytUst').hidden = true;
  $('ytAlt').hidden = true;
  YT.ly.clearLayers();
  YT.R = [];
}
function ytUstCiz() {
  const el = $('ytNok');
  el.innerHTML = YT.n
    .map((x, i) => {
      const son = i === YT.n.length - 1,
        ilk = i === 0;
      return (
        '<div class="ytS"><span class="ytD ' +
        (ilk ? 'bas' : son ? 'son' : 'ara') +
        '"></span><div class="ytG"><input data-i="' +
        i +
        '" value="' +
        esc(x.ben ? '📍 Konumunuz' : x.ad || '') +
        '" placeholder="' +
        (ilk ? 'Başlangıç' : son ? 'Nereye?' : 'Durak') +
        '" autocomplete="off" enterkeyhint="search"><div class="ytSon" data-s="' +
        i +
        '"></div></div>' +
        (!ilk && !son ? '<button class="ytX" data-x="' + i + '">✕</button>' : '') +
        '</div>'
      );
    })
    .join('');
  el.querySelectorAll('input').forEach(inp => {
    const i = +inp.dataset.i;
    inp.onfocus = () => {
      if (YT.n[i].ben) {
        inp.value = '';
      }
      inp.select && inp.select();
    };
    inp.onblur = () =>
      setTimeout(() => {
        if (!inp.value.trim() && YT.n[i].ben) inp.value = '📍 Konumunuz';
      }, 250);
    yerAra(inp, el.querySelector('[data-s="' + i + '"]'), (ll, ad) => {
      YT.n[i] = { ad, ll };
      ytUstCiz();
      if (YT.n.every(x => x.ben || x.ll)) ytHesapla();
    });
    if (i === 0) {
      const kutu = el.querySelector('[data-s="0"]');
      inp.addEventListener('focus', () => {
        if (!inp.value)
          kutu.innerHTML = '<div class="yrKutu"><button class="yrS" id="ytBen"><b>📍 Konumunuz</b><span>GPS konumu</span></button></div>';
        const b = $('ytBen');
        if (b)
          b.onmousedown = b.onclick = () => {
            YT.n[0] = { ad: 'Konumunuz', ben: 1 };
            ytUstCiz();
            ytHesapla();
          };
      });
    }
  });
  el.querySelectorAll('[data-x]').forEach(
    b =>
      (b.onclick = () => {
        YT.n.splice(+b.dataset.x, 1);
        ytUstCiz();
        ytHesapla();
      })
  );
}
async function ytBenKonum() {
  if (lastFix && Date.now() - (lastFixT || 0) < 120000) return lastFix.slice();
  try {
    const p = await new Promise((ok, no) =>
      navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 })
    );
    return [p.coords.latitude, p.coords.longitude];
  } catch (_) {}
  if (lastFix) return lastFix.slice();
  try {
    const c = map.getCenter();
    return [c.lat, c.lng];
  } catch (_) {
    return null;
  }
}
async function ytHesapla() {
  const P = [];
  for (const x of YT.n) {
    if (x.ben) {
      const b = await ytBenKonum();
      if (!b) {
        toast('Konum alınamadı');
        return;
      }
      x.ll = b;
    }
    if (!x.ll) return;
    P.push(x.ll);
  }
  $('ytOzet').innerHTML = '<p class="small" style="margin:6px 0">Yol hesaplanıyor…</p>';
  try {
    const r = await fetch(
      'https://router.project-osrm.org/route/v1/driving/' +
        P.map(p => (+p[1]).toFixed(5) + ',' + (+p[0]).toFixed(5)).join(';') +
        '?overview=full&geometries=geojson&steps=true' +
        (P.length === 2 ? '&alternatives=3' : '')
    );
    const j = await r.json();
    if (!j.routes || !j.routes.length) {
      $('ytOzet').innerHTML = '<p class="small">Yol bulunamadı.</p>';
      return;
    }
    YT.R = j.routes.map(rt => ({
      d: rt.distance,
      s: rt.duration * 1.12,
      g: rt.geometry.coordinates.map(c => [c[1], c[0]]),
      st: rt.legs.flatMap(l => l.steps),
      via: [
        ...new Set(
          rt.legs
            .flatMap(l => l.steps)
            .filter(s => s.distance > 8000)
            .map(s => (s.ref || '').split(';')[0] || s.name)
            .filter(Boolean)
        )
      ]
        .slice(0, 2)
        .join(', ')
    }));
    YT.sec = 0;
    ytCiz(true);
    ytOzet();
    if (CS.ytOtoBasla) {
      CS.ytOtoBasla = 0;
      ytNavBasla();
    }
  } catch (e) {
    $('ytOzet').innerHTML =
      '<p class="small">Yol hesaplanamadı (bağlantı?). <button class="mbtn sec" onclick="ytHesapla()">Tekrar dene</button></p>';
  }
}
function ytCiz(sigdir) {
  YT.ly.clearLayers();
  const R_ = YT.R;
  R_.forEach((rt, i) => {
    if (i === YT.sec) return;
    const l = L.polyline(rt.g, { color: '#8fb1e8', weight: 7, opacity: 0.75 });
    l.on('click', () => {
      YT.sec = i;
      ytCiz();
      ytOzet();
    });
    YT.ly.addLayer(l);
  });
  const s = R_[YT.sec];
  if (!s) return;
  YT.ly.addLayer(L.polyline(s.g, { color: '#0b2a6b', weight: 11, opacity: 0.9 }));
  YT.ly.addLayer(L.polyline(s.g, { color: '#3b6fe0', weight: 7, opacity: 1 }));
  R_.forEach((rt, i) => {
    const m = rt.g[Math.floor(rt.g.length * (i === 0 ? 0.45 : 0.6))];
    if (!m) return;
    const mk = L.marker(m, {
      icon: L.divIcon({
        className: '',
        html: '<div class="ytBal' + (i === YT.sec ? ' on' : '') + '">' + sureY(rt.s) + '</div>',
        iconSize: [0, 0]
      }),
      zIndexOffset: i === YT.sec ? 1200 : 1100
    });
    mk.on('click', () => {
      YT.sec = i;
      ytCiz();
      ytOzet();
    });
    YT.ly.addLayer(mk);
  });
  YT.n.forEach((x, i) => {
    if (!x.ll) return;
    const son = i === YT.n.length - 1;
    YT.ly.addLayer(
      L.marker(x.ll, {
        icon: L.divIcon({
          className: '',
          html: '<div class="ytPin ' + (i === 0 ? 'bas' : son ? 'son' : 'ara') + '">' + (son ? '📍' : i === 0 ? '' : i) + '</div>',
          iconSize: [0, 0]
        }),
        zIndexOffset: 1300
      })
    );
  });
  if (sigdir)
    try {
      map.fitBounds(L.latLngBounds(s.g), { padding: [40, 40], paddingTopLeft: [20, 170], paddingBottomRight: [20, 300] });
    } catch (_) {}
}
function ytOzet() {
  const s = YT.R[YT.sec];
  if (!s) return;
  const varis = hm(Date.now() + s.s * 1000);
  $('ytOzet').innerHTML =
    '<div class="ytSure">' +
    sureY(s.s) +
    ' <small>(' +
    kmYaz(s.d) +
    ')</small></div><div class="small" style="margin:2px 0 8px">Varış: <b>' +
    varis +
    '</b>' +
    (s.via ? ' · ' + esc(s.via) + ' üzerinden' : '') +
    (YT.R.length > 1 ? ' · ' + YT.R.length + ' alternatif yol (haritada dokunun)' : '') +
    '</div>' +
    (YT.R.length > 1
      ? '<div class="ytAlt">' +
        YT.R.map(
          (r, i) =>
            '<button data-a="' +
            i +
            '" class="' +
            (i === YT.sec ? 'on' : '') +
            '"><b>' +
            sureY(r.s) +
            '</b><span>' +
            kmYaz(r.d) +
            (r.via ? ' · ' + esc(r.via) : '') +
            '</span></button>'
        ).join('') +
        '</div>'
      : '') +
    '<div class="ytBtn"><button id="ytBasla" class="ytB1">▶ Başla</button><button id="ytDurak">＋ Durak ekle</button><button id="ytKaydet">💾 Plana kaydet</button><button id="ytPay">↗ Paylaş</button></div>' +
    '<details class="ytAdim"><summary>Adım adım yol tarifi (' +
    s.st.length +
    ' adım)</summary>' +
    s.st
      .map(st => {
        const m = ytMan(st);
        return (
          '<div class="ytAd"><span>' +
          m.ok +
          '</span><div><b>' +
          esc(m.e) +
          '</b>' +
          (m.yol ? '<br><small>' + esc(m.yol) + '</small>' : '') +
          '</div><em>' +
          (st.distance > 0 ? kmYaz(st.distance) : '') +
          '</em></div>'
        );
      })
      .join('') +
    '</details>';
  $('ytOzet')
    .querySelectorAll('[data-a]')
    .forEach(
      b =>
        (b.onclick = () => {
          YT.sec = +b.dataset.a;
          ytCiz();
          ytOzet();
        })
    );
  $('ytBasla').onclick = ytNavBasla;
  $('ytDurak').onclick = () => {
    YT.n.splice(YT.n.length - 1, 0, { ad: '', ll: null });
    ytUstCiz();
    const i = $('ytUst').querySelector('input[data-i="' + (YT.n.length - 2) + '"]');
    if (i) i.focus();
  };
  $('ytKaydet').onclick = () => {
    const p = plYeni();
    p.ad = YT.n
      .map(x => (x.ben ? 'Başlangıç' : x.ad))
      .filter(Boolean)
      .join(' → ');
    p.n = YT.n.map(x => ({ ad: x.ben ? 'Başlangıç' : x.ad, ll: x.ll }));
    ytKapat();
    $('ovPlan').classList.add('open');
    plDuzen(p);
    toast('Plan olarak düzenleyip kaydedebilirsiniz');
  };
  $('ytPay').onclick = () => {
    const son = YT.n[YT.n.length - 1],
      ara = YT.n.slice(1, -1).filter(x => x.ll);
    paylas(
      (son.ad || 'Varış') +
        ' – yol tarifi:\nhttps://www.google.com/maps/dir/?api=1&destination=' +
        son.ll[0] +
        ',' +
        son.ll[1] +
        (ara.length ? '&waypoints=' + ara.map(x => x.ll[0] + ',' + x.ll[1]).join('%7C') : '') +
        '&travelmode=driving'
    );
  };
}
// ---- sesli yönlendirme ----
function ytNavBasla() {
  const s = YT.R[YT.sec];
  if (!s) return;
  YT.nav = true;
  YT.soylendi = {};
  YT.sapma = 0;
  let c = 0;
  YT.kum = [0];
  for (let i = 1; i < s.g.length; i++) {
    c += hav(s.g[i - 1], s.g[i]);
    YT.kum.push(c);
  }
  YT.adimKum = [];
  let a = 0;
  s.st.forEach(st => {
    a += st.distance;
    YT.adimKum.push(a);
  });
  $('ytAlt').classList.add('nav');
  $('ytNav').hidden = false;
  document.body.classList.add('ytNavAktif');
  try {
    if (!(wake && wake.released === false))
      navigator.wakeLock
        .request('screen')
        .then(w => (wake = w))
        .catch(() => {});
  } catch (_) {}
  if (watchId == null && YT.w == null) {
    try {
      YT.w = navigator.geolocation.watchPosition(
        p => ytNavGun([p.coords.latitude, p.coords.longitude], p.coords.speed),
        () => {},
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }
      );
    } catch (_) {}
  }
  soyle('Yol tarifi başladı. ' + sureY(s.s) + ', ' + kmYaz(s.d));
  ytNavGun(lastFix || YT.n[0].ll, speed);
}
function ytNavDur() {
  document.body.classList.remove('ytNavAktif');
  YT.nav = false;
  if (YT.w != null) {
    try {
      navigator.geolocation.clearWatch(YT.w);
    } catch (_) {}
    YT.w = null;
  }
  $('ytNav').hidden = true;
  $('ytAlt').classList.remove('nav');
  try {
    YT.ly.removeLayer(YT.ben);
  } catch (_) {}
}
function ytNavGun(ll, sp) {
  if (!YT.nav || !ll) return;
  const s = YT.R[YT.sec];
  if (!s) return;
  let bi = 0,
    bd = 1e12;
  const lim = s.g.length;
  for (let i = 0; i < lim; i++) {
    const d = hav(s.g[i], ll);
    if (d < bd) {
      bd = d;
      bi = i;
    }
  }
  const kum = YT.kum[bi],
    kalan = YT.kum[YT.kum.length - 1] - kum;
  try {
    if (YT.ben) YT.ly.removeLayer(YT.ben);
    YT.ben = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="ytBen"></div>', iconSize: [0, 0] }), zIndexOffset: 1500 });
    YT.ly.addLayer(YT.ben);
    map.setView(ll, Math.max(map.getZoom(), 15), { animate: true });
  } catch (_) {}
  if (bd > 120) {
    YT.sapma++;
    if (YT.sapma >= 3) {
      YT.sapma = 0;
      soyle('Rotadan çıktınız, yeniden hesaplanıyor');
      YT.n[0] = { ad: 'Konumunuz', ben: 1 };
      ytHesapla().then(() => {
        if (YT.R.length) ytNavBasla();
      });
      return;
    }
  } else YT.sapma = 0;
  let ai = YT.adimKum.findIndex(x => x > kum + 5);
  if (ai < 0) ai = s.st.length - 1;
  const st = s.st[Math.min(ai + 1, s.st.length - 1)],
    m = ytMan(st),
    mes = Math.max(0, YT.adimKum[ai] - kum);
  $('ytNav').innerHTML =
    '<div class="ytNO">' +
    m.ok +
    '</div><div class="ytNT"><b>' +
    kmYaz(mes) +
    '</b><span>' +
    esc(m.e) +
    '</span>' +
    (m.yol ? '<small>' + esc(m.yol) + '</small>' : '') +
    '</div><div class="ytNK">' +
    kmYaz(kalan) +
    '<br><small>Varış ' +
    hm(Date.now() + (kalan / Math.max(8, sp || s.d / s.s)) * 1000) +
    '</small><button id="ytBitir">Bitir</button></div>';
  $('ytBitir').onclick = () => {
    ytNavDur();
    soyle('Yol tarifi bitti');
  };
  const anah = ai + '';
  if (mes < 600 && mes > 250 && !YT.soylendi[anah + 'u']) {
    YT.soylendi[anah + 'u'] = 1;
    soyle(kmYaz(mes).replace('m', ' metre') + ' sonra ' + m.e);
  }
  if (mes <= 120 && !YT.soylendi[anah + 'y']) {
    YT.soylendi[anah + 'y'] = 1;
    soyle(m.e + (m.yol ? ', ' + m.yol : ''));
  }
  if (kalan < 40) {
    soyle('Varış noktasına ulaştınız');
    ytNavDur();
  }
}
setInterval(() => {
  if (YT.nav && watchId != null && lastFix) ytNavGun(lastFix, speed);
}, 3000);
