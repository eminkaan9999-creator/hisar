// ===== Konvoya araç olarak katılma (tek link) =====
const AR = { w: null, son: 0, ly: L.layerGroup(), L: [], t: 0, yuk: false };
const AR_EK = () => MSJ_EK + 'v';
if (KISA && /\.arac$/.test(KISA)) store.set('it_rol', 'arac');
const aracRol = () => store.get('it_rol') === 'arac';
function kisaKod() {
  const h = store.get('it_kodham') || KISA || '';
  const m = /^([0-9a-f]{8}\.[A-Za-z0-9_-]{16,})/.exec(h);
  return m ? m[1] : null;
}
function aracDavet() {
  const k = kisaKod();
  if (!k) {
    toast('Davet linki için kurulumun kısa linkle yapılmış olması gerekir');
    return;
  }
  const url = location.origin + location.pathname + '#a=' + k + '.arac';
  paylas(
    'HİSAR İntikal Takip – konvoya araç olarak katılma linki.\nLinki açın, ana ekrana ekleyin, hesabınızla girip aracınızın plakasını seçin:\n' +
      url
  );
}
function konvoyAraclari() {
  const n = N(),
    L_ = [];
  [n.kk || '', n.ak || '']
    .join('\n\n')
    .split(/\n\s*\n/)
    .forEach(b => {
      b = b.trim();
      if (!b) return;
      const pl = ((/Plaka(?:sı)?:\s*(.+)/.exec(b) || [])[1] || '').trim();
      if (pl) L_.push({ plaka: pl, kom: b.split('\n')[0].trim(), tel: ((/Telefon:\s*(.+)/.exec(b) || [])[1] || '').trim() });
    });
  return L_;
}
function aracSecAc() {
  const ar = store.get('it_arac') || {},
    L_ = konvoyAraclari();
  $('arcListe').innerHTML =
    L_.map(
      (a, i) => '<button class="mbtn sec indS" data-i="' + i + '"><b>🚛 ' + esc(a.plaka) + '</b><span>' + esc(a.kom) + '</span></button>'
    ).join('') + '<p class="small" style="margin:10px 0 4px">Listede yoksa aracınızı yazın:</p>';
  $('arcPl').value = ar.plaka || '';
  $('arcKom').value = ar.kom || kimBilgi().ad || '';
  $('arcTel').value = ar.tel || '';
  $('arcTipAra').value = ar.tip || '';
  $('arcGorev').value = ar.gorev || 'Sürücü';
  $('arcTur').value = ar.tur || 'konvoy';
  $('arcVaris').value = ar.varis || '';
  $('arcListe')
    .querySelectorAll('[data-i]')
    .forEach(
      b =>
        (b.onclick = () => {
          const a = L_[+b.dataset.i];
          $('arcPl').value = a.plaka;
          $('arcKom').value = a.kom;
          $('arcTel').value = a.tel;
        })
    );
  $('ovMenu').classList.remove('open');
  $('ovArac').classList.add('open');
}
function aracKaydet() {
  const plaka = $('arcPl').value.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!plaka) {
    toast('Plaka yazın ya da listeden seçin');
    return;
  }
  store.set('it_arac', {
    plaka,
    tip: $('arcTipAra').value.trim() || 'Otobüs',
    kom: $('arcKom').value.trim(),
    tel: $('arcTel').value.trim(),
    gorev: $('arcGorev').value,
    tur: $('arcTur').value,
    varis: $('arcVaris').value.trim()
  });
  $('ovArac').classList.remove('open');
  aracBasla();
  setTimeout(() => {
    if (!gorevIzin() && !(store.get('it_gorev') || {}).durum) gorevAc();
  }, 900);
}
async function aracBasla() {
  if (!kimSor(false)) {
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  if (!store.get('it_arac')) {
    aracSecAc();
    return;
  }
  if (AR.w != null) return;
  try {
    AR.w = navigator.geolocation.watchPosition(
      p => {
        if (!fixIyiMi(FS_AR, p)) return;
        AR.ll = [p.coords.latitude, p.coords.longitude];
        AR.sp = p.coords.speed;
        AR.hd = p.coords.heading != null && !isNaN(p.coords.heading) && p.coords.speed > 0.7 ? Math.round(p.coords.heading) : null;
        AR.acc = p.coords.accuracy;
        AR.ft = Date.now();
        try {
          if ((store.get('it_arac') || {}).tur !== 'bagimsiz') sapmaKontrol(AR.ll, AR.sp);
        } catch (_) {}
        if (Date.now() - AR.son > 10000) aracGonder();
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
  } catch (_) {}
  try {
    wake = await navigator.wakeLock.request('screen');
  } catch (_) {}
  store.set('it_aracAktif', 1);
  if (!CS.izle) izlemeBaslat(true);
  aracKart();
  toast('Konvoya araç olarak katıldınız');
}
setInterval(() => {
  try {
    if (AR.w != null && AR.ll && Date.now() - AR.son > 25000 && !document.hidden) aracGonder();
  } catch (_) {}
}, 15000);
function aracBirak() {
  if (!confirm('Konvoydan ayrılınsın mı? (Konum gönderimi durur)')) return;
  try {
    navigator.geolocation.clearWatch(AR.w);
  } catch (_) {}
  AR.w = null;
  try {
    if (watchId == null && !(typeof CK !== 'undefined' && CK.w != null) && wake && !wake.released) {
      wake.release();
      wake = null;
    }
  } catch (_) {}
  store.set('it_aracAktif', 0);
  aracGonder(true);
  aracKart();
}
async function aracGonder(ayril) {
  if (!AR.ll && !ayril) return;
  AR.son = Date.now();
  if (AR.ll) {
    if (!AR.durLL || AR.sp > 1.5 || hav(AR.durLL, AR.ll) > 200) {
      AR.durLL = AR.ll;
      AR.dur0 = Date.now();
    }
  } /* duruş başlangıcı: izleyen mola süresini doğru görsün */
  const a = store.get('it_arac') || {},
    k = kimBilgi();
  await satirYaz('v' + k.c, {
    c: k.c,
    ad: k.ad || '',
    plaka: a.plaka,
    tip: a.tip || 'Otobüs',
    gorev: a.gorev || '',
    tur: a.tur || 'konvoy',
    varis: a.varis || '',
    pub: (AK.k && AK.k.pub) || (store.get('it_ecdh') || {}).pub || '',
    kom: a.kom || '',
    tel: a.tel || '',
    ll: AR.ll || null,
    sp: AR.sp,
    acc: AR.acc,
    hd: AR.hd == null ? null : AR.hd,
    t: Date.now(),
    dur0: AR.dur0 || 0,
    ayril: !!ayril
  });
}
function aracKart() {
  const el = $('arcKart');
  if (!el) return;
  const a = store.get('it_arac');
  const on = AR.w != null;
  if (!on && aracRol() && watchId != null) {
    store.set('it_rol', '');
    store.set('it_aracAktif', 0);
  }
  el.hidden = !aracRol() && !on;
  if (el.hidden) return;
  const gi = store.get('it_gorev'),
    iz = gorevIzin();
  const izS = iz
    ? '<div class="izOk">✅ Hareket izni var</div>'
    : gi && gi.durum === 'bekliyor'
      ? '<div class="izYok">⏳ Hareket izni bekleniyor – araç hareket etmeyecek</div>'
      : gi && gi.durum === 'duzeltme'
        ? '<div class="izYok">↩ Düzeltme istendi' +
          (gi.not ? ': ' + esc(gi.not) : '') +
          ' <button id="arcGorevB">Başvuruyu düzelt</button></div>'
        : '<div class="izYok">⛔ Hareket izni yok <button id="arcGorevB">İntikal / görev oluştur</button></div>';
  el.innerHTML =
    izS +
    (on
      ? '<b>🚛 ' +
        esc(a ? a.plaka : '') +
        '</b> olarak konvoydasınız · konum ' +
        (AR.ft && Date.now() - AR.ft < 60000 ? 'gönderiliyor' : 'aranıyor…') +
        ' <button id="arcLink">🔗 İzleme linki</button> <button id="arcAyril">Ayrıl</button>'
      : '<b>Bu telefon konvoya araç olarak katılacak.</b> <button id="arcKatil">Aracımı seç ve katıl</button> <button id="arcAna" class="arcAna">Hayır, bu telefon intikali yürütüyor</button>');
  const b1 = $('arcAyril');
  if (b1) b1.onclick = aracBirak;
  const bl = $('arcLink');
  if (bl)
    bl.onclick = () => {
      const a_ = store.get('it_arac') || {};
      izlemeLinkiPaylas(kimBilgi().c, a_.plaka, a_.varis);
    };
  const bg = $('arcGorevB');
  if (bg) bg.onclick = gorevAc;
  const b3 = $('arcAna');
  if (b3)
    b3.onclick = () => {
      store.set('it_rol', '');
      store.set('it_aracAktif', 0);
      aracKart();
      try {
        benimRolYenile && benimRolYenile();
      } catch (_) {}
      toast('Bu telefon ana araç (intikali yürüten) olarak ayarlandı');
    };
  const b2 = $('arcKatil');
  if (b2) b2.onclick = aracSecAc;
}
// konvoydaki diğer araçları oku ve haritada göster
async function araclarOku() {
  if (AR.yuk || !(CFG && CFG.c)) return;
  AR.yuk = true;
  try {
    const k = await pushKimlik();
    if (!k) return;
    const r = await fetch(SB + '/rest/v1/konum?select=veri,t&kanal=like.' + k.kanal + AR_EK() + '*', {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    const X = await r.json(),
      L_ = [],
      benC = kimBilgi().c;
    for (const x of X || []) {
      try {
        const o = await coz(x.veri);
        if (o && o.c && o.c !== benC && o.ll && !o.ayril && Date.now() - o.t < 6 * 3600e3) L_.push(o);
      } catch (_) {}
    }
    AR.L = L_;
    aracCiz();
  } catch (_) {
  } finally {
    AR.yuk = false;
  }
}
function aracYon(a, b) {
  const r = Math.PI / 180,
    y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r),
    x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
AR.M = {};
AR.sec = null;
function aracKay(o, M, hedef) {
  const bas = M.m.getLatLng(),
    b0 = [bas.lat, bas.lng];
  if (M.anim) cancelAnimationFrame(M.anim);
  if (hav(b0, hedef) < 2 || hav(b0, hedef) > 3000 || document.hidden) {
    M.m.setLatLng(hedef);
    M.anim = 0;
    return;
  }
  const t0 = performance.now(),
    sure = 1500;
  const ad = k => {
    const u = Math.min(1, (k - t0) / sure),
      e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    M.m.setLatLng([b0[0] + (hedef[0] - b0[0]) * e, b0[1] + (hedef[1] - b0[1]) * e]);
    if (u < 1) M.anim = requestAnimationFrame(ad);
    else {
      M.anim = 0;
      aracYayil();
    }
  };
  M.anim = requestAnimationFrame(ad);
}
function aracYonUygula(M) {
  const el = M.m.getElement && M.m.getElement();
  if (!el) return;
  const y = el.querySelector('.arcYon');
  if (!y) return;
  y.hidden = M.hd == null || !M.hareket;
  if (M.hd != null) y.style.transform = 'rotate(calc(' + Math.round(M.hd) + 'deg - var(--don,0deg)))';
  const k = el.querySelector('.arcI');
  if (k) k.classList.toggle('sec', AR.sec === M.c);
}
function aracYayil() {
  try {
    const G = Object.values(AR.M).filter(M => M.m.getElement && M.m.getElement());
    const P = G.map(M => map.latLngToLayerPoint(M.m.getLatLng()));
    const kul = new Set();
    G.forEach(M => {
      M.grup = null;
      const el = M.m.getElement().querySelector('.arcI');
      if (!el) return;
      el.style.marginLeft = '';
      el.style.display = '';
      const n = el.querySelector('.arcN');
      if (n) n.remove();
    });
    const sira = G.map((M, i) => i).sort((a, b) => ((G[b].o && G[b].o._d) || 0) - ((G[a].o && G[a].o._d) || 0));
    sira.forEach(i => {
      if (kul.has(i)) return;
      const gr = [i];
      kul.add(i);
      const yak = map.getZoom() >= 17;
      sira.forEach(j => {
        if (!kul.has(j) && Math.abs(P[i].x - P[j].x) < (yak ? 44 : 84) && Math.abs(P[i].y - P[j].y) < (yak ? 30 : 46)) {
          gr.push(j);
          kul.add(j);
        }
      });
      if (gr.length === 1) return;
      if (yak) {
        gr.forEach((g, k) => {
          const el = G[g].m.getElement().querySelector('.arcI');
          if (el) el.style.marginLeft = Math.round((k - (gr.length - 1) / 2) * 84) + 'px';
        });
        return;
      }
      let lid = gr.find(g => G[g].c === AR.sec);
      if (lid == null) lid = gr[0];
      const L0 = G[lid];
      L0.grup = gr.map(g => G[g].c);
      gr.forEach(g => {
        if (g === lid) return;
        const el = G[g].m.getElement().querySelector('.arcI');
        if (el) el.style.display = 'none';
      });
      const el = L0.m.getElement().querySelector('.arcI b');
      if (el) el.insertAdjacentHTML('afterend', '<em class="arcN">+' + (gr.length - 1) + '</em>');
    });
  } catch (_) {}
}
function aracTik(M, o) {
  if (M.grup && map.getZoom() < 17) {
    const B = L.latLngBounds(M.grup.map(k => AR.M[k] && AR.M[k].m.getLatLng()).filter(Boolean));
    map.fitBounds(B, { padding: [70, 70], maxZoom: 17 });
    return;
  }
  AR.sec = M.c;
  Object.values(AR.M).forEach(aracYonUygula);
  aracDetay(M.o || o);
}
map.on('zoomend', () => {
  if (AR.L.length) aracYayil();
});
function konvoyUzunluk() {
  const V = [];
  AR.L.forEach(o => {
    if (o.tur === 'kisi' || o.tur === 'bagimsiz' || o._kopuk || o._d == null) return;
    V.push({ ad: o.plaka || 'Araç', d: o._d });
  });
  if (watchId != null && typeof prog === 'number' && prog > 0) V.push({ ad: 'Siz', d: prog });
  if (V.length < 2) return null;
  V.sort((a, b) => a.d - b.d);
  const uz = V[V.length - 1].d - V[0].d;
  const kop = [];
  for (let i = 1; i < V.length; i++) {
    const f = V[i].d - V[i - 1].d;
    if (f > 5000) kop.push({ a: V[i].ad, b: V[i - 1].ad, f });
  }
  return { uz, n: V.length, bas: V[V.length - 1].ad, son: V[0].ad, kop };
}
function aracCiz() {
  try {
    if (!map.hasLayer(AR.ly)) AR.ly.addTo(map);
  } catch (_) {
    return;
  }
  const gor = new Set();
  AR.L.forEach(o => {
    const yas = (Date.now() - o.t) / 60000,
      eski = yas > 5;
    let rel = '',
      off = 1e12;
    o._d = null;
    try {
      const r_ = project(o.ll);
      off = r_.off;
      if (r_.off < 20000) {
        o._d = r_.d;
        const f = r_.d - prog;
        rel = Math.abs(f) < 150 ? 'yanında' : (Math.abs(f) / 1000).toFixed(1) + ' km ' + (f < 0 ? 'geride' : 'ileride');
      }
    } catch (_) {}
    o._rel = rel;
    try {
      kdDurTakip(o);
    } catch (_) {}
    o._dis = o.tur !== 'bagimsiz' && o.tur !== 'kisi' && sapEsik() && off > sapEsik();
    o._kopuk = yas > 10;
    const html =
      '<div class="arcI arcS' +
      (eski ? ' eski' : '') +
      (o._dis || o._kopuk ? ' alarm' : '') +
      '"><i class="arcYon" hidden></i>' +
      (o._dis ? '⚠️' : '') +
      '<span class="arcSv">' +
      aracSVG(aracSinif(o.tip), 40) +
      '</span><b>' +
      esc(o.plaka || 'Araç') +
      '</b>' +
      (typeof HIK !== 'undefined' && !eski && o.sp * 3.6 > HIK.lim + 3 ? '<em class="hzEtk">' + Math.round(o.sp * 3.6) + '</em>' : '') +
      '</div>';
    const key = o.c;
    gor.add(key);
    let M = AR.M[key];
    if (!M) {
      const m = L.marker(o.ll, { icon: L.divIcon({ className: '', html, iconSize: [0, 0] }), zIndexOffset: 900 });
      M = AR.M[key] = { m, html, c: key, son: o.ll, hd: null };
      m.on('click', () => aracTik(M, o));
      AR.ly.addLayer(m);
    } else {
      if (!AR.ly.hasLayer(M.m)) AR.ly.addLayer(M.m);
      if (M.html !== html) {
        M.html = html;
        M.m.setIcon(L.divIcon({ className: '', html, iconSize: [0, 0] }));
      }
      if (M.son && hav(M.son, o.ll) > 15) M.hd = aracYon(M.son, o.ll);
      aracKay(o, M, o.ll);
      M.son = o.ll;
    }
    if (typeof o.hd === 'number' && o.hd >= 0) M.hd = o.hd;
    M.hareket = o.sp > 0.7 && !eski;
    M.o = o;
    aracYonUygula(M);
  });
  Object.keys(AR.M).forEach(k => {
    if (!gor.has(k)) {
      const M = AR.M[k];
      if (M.anim) cancelAnimationFrame(M.anim);
      AR.ly.removeLayer(M.m);
      delete AR.M[k];
      if (AR.sec === k) AR.sec = null;
    }
  });
  aracYayil();
  const el = $('arcListeAna');
  if (el) {
    el.hidden = !AR.L.length;
    const ku = konvoyUzunluk();
    el.innerHTML =
      (AR.L.length
        ? '<button class="yb kdB" id="kdAcB">📋 Konvoy durumu · ' + (AR.L.length + (CS.izle || watchId != null ? 1 : 0)) + '</button>'
        : '') +
      (ku
        ? '<span class="yb kUz">📏 Konvoy uzunluğu ' +
          (ku.uz < 1000 ? Math.round(ku.uz / 10) * 10 + ' m' : (ku.uz / 1000).toFixed(1) + ' km') +
          ' · ' +
          ku.n +
          ' araç</span>' +
          ku.kop
            .map(
              k => '<span class="yb kKop">ℹ️ ' + esc(k.a) + ' ile ' + esc(k.b) + ' arası ' + (k.f / 1000).toFixed(1) + ' km açıldı</span>'
            )
            .join('')
        : '') +
      AR.L.map(
        o =>
          '<span class="yb' +
          (o._dis || o._kopuk ? ' r' : '') +
          '">' +
          (o.tur === 'kisi' ? '🧍 ' : '🚛 ') +
          esc(o.plaka || 'Araç') +
          (o._dis ? ' · ⚠️ ROTA DIŞI' : o._rel ? ' · ' + o._rel : '') +
          (o._kopuk
            ? ' · ⚠ ' + Math.round((Date.now() - o.t) / 60000) + ' dk konum yok'
            : Date.now() - o.t > 5 * 60000
              ? ' · ' + Math.round((Date.now() - o.t) / 60000) + ' dk önce'
              : '') +
          '</span>'
      ).join('');
  }
  const kb = $('kdAcB');
  if (kb) kb.onclick = kdAc;
  kdKontrol();
}
setInterval(() => {
  if (!document.hidden) araclarOku();
}, 10000);
setTimeout(araclarOku, 5000);
setInterval(() => {
  if (AR.w != null && Date.now() - AR.son > 10000) aracGonder();
  aracKart();
}, 10000);
setTimeout(() => {
  aracKart();
  if (watchId != null) return;
  if (aracRol() && store.get('it_aracAktif')) aracBasla();
  else if (aracRol() && store.get('it_hesap') && !store.get('it_arac')) aracSecAc();
}, 4000);
setTimeout(aracKart, 9000);
