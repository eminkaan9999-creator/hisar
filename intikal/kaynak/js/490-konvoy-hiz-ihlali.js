// ===== Hız ihlali kaydı (kanıtlı, sunucuda saklanır, sürücü silemez) =====
// Araç telefonu (konvoya araç olarak katılan ya da intikali yürüten) azami hızı aşarsa:
// sürücüye sesli uyarı, 20 sn sürerse komutanlara bildirim, her ihlal ölçüm noktalarıyla sunucuya yazılır.
// Kanıt: telefonun GPS hızı + bağımsız kontrol (konumlar arası mesafe ÷ süre) + konum doğruluğu + uyarı saatleri.
const HIK = {
  w: null,
  B: [],
  ac: null,
  lim: +store.get('it_hzLim') || 80,
  limT: 0,
  ust0: 0,
  alt0: 0,
  uyT: 0,
  yazT: 0,
  kuyruk: store.get('it_hzKuyruk') || [],
  L: [],
  yuk: false,
  goruldu: store.get('it_hzGor') || 0
};
const HZ_AYAR = 'hayar000000';
const hzId = () =>
  Date.now().toString(36).padStart(8, '0').slice(-8) +
  Array.from(crypto.getRandomValues(new Uint8Array(2)), b => '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36]).join('');
const hzYetkili = () => {
  const h = store.get('it_hesap');
  return !!(h && (h.kurucu || h.yetkili));
};
function hzAktif() {
  return (typeof AR !== 'undefined' && AR.w != null) || watchId != null;
}
function hzSure(ms) {
  const s = Math.round(ms / 1000);
  return s < 60 ? s + ' sn' : Math.floor(s / 60) + ' dk' + (s % 60 ? ' ' + (s % 60) + ' sn' : '');
}
function hzSaat(t) {
  const d = new Date(t),
    p = n => String(n).padStart(2, '0');
  return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
async function hzLimitOku() {
  if (Date.now() - HIK.limT < 5 * 60000) return;
  HIK.limT = Date.now();
  try {
    const o = await satirOku(HZ_AYAR);
    if (o && o.lim >= 20 && o.lim <= 200) {
      HIK.lim = o.lim;
      store.set('it_hzLim', o.lim);
    }
  } catch (_) {}
}
function hzWatch() {
  const a = hzAktif();
  if (a && HIK.w == null) {
    hzLimitOku();
    try {
      HIK.w = navigator.geolocation.watchPosition(hzFix, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    } catch (_) {}
  } else if (!a && HIK.w != null) {
    try {
      navigator.geolocation.clearWatch(HIK.w);
    } catch (_) {}
    HIK.w = null;
    if (HIK.ac) hzBitir();
  }
}
function hzFix(p) {
  const t = p.timestamp || Date.now(),
    ll = [p.coords.latitude, p.coords.longitude],
    acc = Math.round(p.coords.accuracy || 999);
  const g = p.coords.speed != null && p.coords.speed >= 0 ? p.coords.speed * 3.6 : null;
  const on = HIK.B[HIK.B.length - 1];
  if (on && t - on.t < 900) return;
  let d = null;
  if (on && t - on.t <= 15000) d = (hav(on.ll, ll) / ((t - on.t) / 1000)) * 3.6;
  const x = { t, ll, acc, g, d };
  HIK.B.push(x);
  HIK.B = HIK.B.filter(y => t - y.t < 5 * 60000);
  if (acc > 40) return;
  const v = g != null ? g : d;
  if (v == null) return;
  hzDegerlendir(x, v);
}
// bir zaman aralığında konumlar arası mesafe ÷ süre (GPS hız sensöründen bağımsız)
function hzMesafe(t0, t1) {
  const P = HIK.B.filter(y => y.t >= t0 && y.t <= t1 && y.acc <= 40);
  let m = 0;
  for (let i = 1; i < P.length; i++) m += hav(P[i - 1].ll, P[i].ll);
  const sn = P.length > 1 ? (P[P.length - 1].t - P[0].t) / 1000 : 0;
  return { m, sn, v: sn > 0 ? (m / sn) * 3.6 : 0, n: P.length };
}
function hzDegerlendir(x, v) {
  const lim = HIK.lim,
    ust = v > lim + 3,
    now = x.t;
  if (ust) {
    HIK.alt0 = 0;
    if (!HIK.ust0) HIK.ust0 = now;
    if (now - HIK.ust0 >= 8000 && now - HIK.uyT > 60000) {
      HIK.uyT = now;
      try {
        soyle('Dikkat. Hız sınırı ' + lim + '. Hızınız ' + Math.round(v) + '. Hızınızı düşürün. Bu ihlal kayda geçiyor.');
      } catch (_) {}
      toast('⚠️ Hız sınırı ' + lim + ' km/s · hızınız ' + Math.round(v) + ' · kayda geçiyor');
      if (HIK.ac) HIK.ac.uy.push(now);
      else HIK.uyBek = now;
    }
    if (!HIK.ac && now - HIK.ust0 >= 20000) {
      const k = hzMesafe(HIK.ust0, now);
      if (k.n >= 5 && k.v > lim) {
        hzAc(HIK.ust0, now);
      }
    }
  } else {
    if (!HIK.alt0) HIK.alt0 = now;
    if (now - HIK.alt0 >= 20000) {
      HIK.ust0 = 0;
      HIK.uyBek = 0;
    }
  }
  if (HIK.ac) {
    const A = HIK.ac;
    const sP = A.P[A.P.length - 1];
    if (!sP || now - sP[2] >= 3000)
      A.P.push([
        +x.ll[0].toFixed(6),
        +x.ll[1].toFixed(6),
        now,
        Math.round(v),
        x.acc,
        x.g == null ? null : Math.round(x.g),
        x.d == null ? null : Math.round(x.d)
      ]);
    if (A.P.length > 180) A.P = A.P.filter((_, i) => i % 2 === 0 || i === A.P.length - 1);
    if (ust) {
      A.son = now;
      if (v > A.max) {
        A.max = Math.round(v);
        A.maxT = now;
        A.maxLL = x.ll;
      }
    }
    if (!ust && HIK.alt0 && now - HIK.alt0 >= 20000) hzBitir();
    else if (now - HIK.yazT > 30000) hzYaz();
  }
}
function hzAc(t0, now) {
  const a = store.get('it_arac') || {},
    k = kimBilgi();
  let yer = '';
  try {
    yer = durYerYaz();
  } catch (_) {}
  const P = HIK.B.filter(y => y.t >= t0 && y.acc <= 40).map(y => {
    const v = y.g != null ? y.g : y.d;
    return [
      +y.ll[0].toFixed(6),
      +y.ll[1].toFixed(6),
      y.t,
      Math.round(v || 0),
      y.acc,
      y.g == null ? null : Math.round(y.g),
      y.d == null ? null : Math.round(y.d)
    ];
  });
  const mx = P.reduce((b, p) => (p[3] > b[3] ? p : b), P[0]);
  HIK.ac = {
    id: hzId(),
    plaka: kendiPlaka(),
    tip: a.tip || '',
    kom: a.kom || '',
    tel: a.tel || '',
    ad: k.ad || '',
    c: k.c || '',
    cz: k.cz || '',
    lim: HIK.lim,
    bas: t0,
    son: now,
    max: mx ? mx[3] : 0,
    maxT: mx ? mx[2] : now,
    maxLL: mx ? [mx[0], mx[1]] : null,
    yer,
    uy: HIK.uyBek ? [HIK.uyBek] : [],
    P,
    surum: SURUM
  };
  HIK.uyBek = 0;
  hzYaz();
  pushHedef(
    '🚨 ' + HIK.ac.plaka + ' hız sınırını aşıyor: ' + Math.round(HIK.ac.max) + ' km/s (sınır ' + HIK.lim + ')' + (yer ? ' · ' + yer : ''),
    { yonetici: 1 },
    'HİSAR – Hız ihlali'
  );
}
function hzOzet(A) {
  const P = (A.P || []).filter(p => p[2] <= (A.son || Infinity));
  let m = 0;
  for (let i = 1; i < P.length; i++) m += hav([P[i - 1][0], P[i - 1][1]], [P[i][0], P[i][1]]);
  const sn = P.length > 1 ? (P[P.length - 1][2] - P[0][2]) / 1000 : 0,
    G = P.map(p => p[5]).filter(v => v != null),
    ac = P.map(p => p[4]).sort((a, b) => a - b);
  return {
    m,
    sn,
    ortM: sn > 0 ? Math.round((m / sn) * 3.6) : 0,
    ortG: G.length ? Math.round(G.reduce((a, b) => a + b, 0) / G.length) : null,
    acc: ac.length ? ac[Math.floor(ac.length / 2)] : null,
    n: P.length
  };
}
function hzBitir() {
  const A = HIK.ac;
  if (!A) return;
  HIK.ac = null;
  HIK.ust0 = 0;
  A.bit = A.son;
  A.bitti = 1;
  hzKuyrukKoy(A);
  hzKuyrukGonder();
  const o = hzOzet(A);
  pushHedef(
    '🚨 ' +
      A.plaka +
      ' hız ihlali sona erdi · ' +
      hzSure(A.bit - A.bas) +
      ' · en yüksek ' +
      A.max +
      ' km/s (sınır ' +
      A.lim +
      ') · ' +
      (o.m / 1000).toFixed(1) +
      ' km',
    { yonetici: 1 },
    'HİSAR – Hız ihlali kaydı'
  );
}
async function hzYaz() {
  const A = HIK.ac;
  HIK.yazT = Date.now();
  if (!A) return;
  hzKuyrukKoy(JSON.parse(JSON.stringify(A)));
  await hzKuyrukGonder();
}
function hzKuyrukKoy(rec) {
  HIK.kuyruk = HIK.kuyruk.filter(r => r.id !== rec.id);
  HIK.kuyruk.push(rec);
  if (HIK.kuyruk.length > 30) HIK.kuyruk = HIK.kuyruk.slice(-30);
  store.set('it_hzKuyruk', HIK.kuyruk);
}
// çekim yoksa kayıt telefonda bekler, çekim gelince kendiliğinden gönderilir
async function hzKuyrukGonder() {
  if (HIK.gonderiyor || !HIK.kuyruk.length) return;
  HIK.gonderiyor = true;
  try {
    for (const r of HIK.kuyruk.slice()) {
      const rec = Object.assign({}, r, { oz: hzOzet(r) });
      const ok = await satirYaz('h' + r.id, rec);
      if (ok) HIK.kuyruk = HIK.kuyruk.filter(x => x !== r);
      else break;
    }
    store.set('it_hzKuyruk', HIK.kuyruk);
  } finally {
    HIK.gonderiyor = false;
  }
}
setInterval(() => {
  try {
    hzWatch();
  } catch (_) {}
}, 5000);
setInterval(() => {
  try {
    hzLimitOku();
    hzKuyrukGonder();
  } catch (_) {}
}, 30000);
setTimeout(() => {
  try {
    hzWatch();
    hzKuyrukGonder();
  } catch (_) {}
}, 4000);
window.addEventListener('online', () => {
  try {
    hzKuyrukGonder();
  } catch (_) {}
});

// ----- komutan ekranı: hız ihlalleri listesi ve kanıt -----
async function hzOku() {
  if (HIK.yuk) return HIK.L;
  HIK.yuk = true;
  try {
    const k = await pushKimlik();
    if (!k) return HIK.L;
    const r = await fetch(SB + '/rest/v1/konum?select=veri,t&kanal=like.' + k.kanal + MSJ_EK + 'h*&order=t.desc&limit=100', {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    const X = await r.json(),
      L_ = [];
    for (const x of X || []) {
      try {
        const o = await coz(x.veri);
        if (o && o.id && o.P) L_.push(o);
        else if (o && o.lim && !o.id) {
          HIK.lim = o.lim;
          store.set('it_hzLim', o.lim);
        }
      } catch (_) {}
    }
    L_.sort((a, b) => b.bas - a.bas);
    HIK.L = L_;
    return L_;
  } catch (_) {
    return HIK.L;
  } finally {
    HIK.yuk = false;
  }
}
function hzKanit(A) {
  const o = A.oz || hzOzet(A),
    S = [];
  const fark = o.ortG && o.ortM ? Math.abs(o.ortG - o.ortM) / Math.max(o.ortM, 1) : null;
  S.push(
    'Telefonun GPS ölçümü: en yüksek ' +
      A.max +
      ' km/s (' +
      hzSaat(A.maxT) +
      ')' +
      (o.ortG ? ', ihlal boyunca ortalama ' + o.ortG + ' km/s' : '')
  );
  S.push(
    'Bağımsız kontrol (konumlar arası mesafe ÷ süre): ' +
      (o.m / 1000).toFixed(2).replace('.', ',') +
      ' km yolu ' +
      hzSure(o.sn * 1000) +
      ' içinde aldı → ortalama ' +
      o.ortM +
      ' km/s'
  );
  if (fark != null)
    S.push(
      fark <= 0.15
        ? 'İki ölçüm birbirini doğruluyor (fark %' +
            Math.round(fark * 100) +
            '). GPS arızası bu iki ölçümün birlikte tutmasını açıklayamaz.'
        : 'İki ölçüm arasında %' + Math.round(fark * 100) + ' fark var; kayıt dikkatle değerlendirilmeli.'
    );
  if (o.acc != null)
    S.push(
      'Konum doğruluğu ±' +
        o.acc +
        ' m (' +
        (o.acc <= 10 ? 'çok iyi' : o.acc <= 25 ? 'iyi' : 'orta') +
        ') · ' +
        o.n +
        " ölçüm noktası · 40 m'den kötü ölçümler hesaba katılmadı"
    );
  S.push(
    'Hız sınırı ' +
      A.lim +
      ' km/s · süre ' +
      hzSure((A.bit || A.son) - A.bas) +
      ' (' +
      hzSaat(A.bas) +
      ' – ' +
      hzSaat(A.bit || A.son) +
      ')' +
      (A.bitti ? '' : ' · DEVAM EDİYOR')
  );
  S.push(
    A.uy && A.uy.length
      ? 'Sürücü sesli uyarıldı: ' +
          A.uy.map(hzSaat).join(', ') +
          (A.uy.length > 1 ? ' (' + A.uy.length + ' kez)' : '') +
          '; uyarıya rağmen hız düşürülmedi.'
      : 'Sürücüye sesli uyarı verildi.'
  );
  return S;
}
function hzNot(A) {
  const S = hzKanit(A);
  return (
    'Komutanım Müsaadenizle;\n\nOLAY: Hız sınırı aşımı – ' +
    A.plaka +
    (A.tip ? ' (' + A.tip + ')' : '') +
    '\nOLAY YERİ: ' +
    (A.yer || (A.maxLL ? A.maxLL[0].toFixed(5) + ', ' + A.maxLL[1].toFixed(5) : '-')) +
    '\nOLAY TARİHİ: ' +
    dtgNot(A.bas) +
    '\nOLAY ÖZETİ:\n' +
    S.map((s, i) => i + 1 + '. ' + s).join('\n') +
    '\n' +
    (S.length + 1) +
    '. Araç komutanı: ' +
    (A.kom || '-') +
    (A.tel ? ' (' + A.tel + ')' : '') +
    ' · kaydı gönderen hesap: ' +
    (A.ad || '-') +
    '\n' +
    (S.length + 2) +
    '. Konum izi: https://www.google.com/maps/dir/' +
    hzIzLink(A) +
    '\n\nArz ederim.'
  );
}
function hzIzLink(A) {
  const P = A.P || [];
  if (!P.length) return '';
  const k = Math.max(1, Math.ceil(P.length / 8)),
    S = P.filter((_, i) => i % k === 0);
  if (S[S.length - 1] !== P[P.length - 1]) S.push(P[P.length - 1]);
  return S.map(p => p[0].toFixed(5) + ',' + p[1].toFixed(5)).join('/');
}
function hzRenk(v, lim) {
  return v <= lim + 3 ? '#2f9e5b' : v <= lim + 15 ? '#e2a63b' : '#e5484d';
}
async function hzAc_Ekran() {
  try {
    $('ovMenu').classList.remove('open');
    cekmeceKapat();
  } catch (_) {}
  let o = $('ovHz');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovHz';
    o.innerHTML =
      '<div class="sheet menu"><div class="mbas"><h2>🚨 Hız ihlalleri</h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div><div id="hzAyar"></div><div id="hzListe"><p class="small">Yükleniyor…</p></div></div>';
    document.body.append(o);
  }
  o.classList.add('open');
  const ay = $('hzAyar');
  ay.innerHTML = kurucuMu()
    ? '<div class="hzAyar"><span>Azami hız</span><input id="hzLimI" type="number" inputmode="numeric" min="20" max="200" value="' +
      HIK.lim +
      '"><span>km/s</span><button id="hzLimK">Kaydet</button></div><p class="small" style="margin:4px 0 10px">Tüm araçlara kendiliğinden uygulanır. Sınır 3 km/s\'den fazla, 20 saniyeden uzun aşılırsa kayda geçer.</p>'
    : '<p class="small" style="margin:0 0 10px">Azami hız: <b>' + HIK.lim + ' km/s</b></p>';
  const kb = $('hzLimK');
  if (kb)
    kb.onclick = async () => {
      const v = Math.round(+$('hzLimI').value);
      if (!(v >= 20 && v <= 200)) {
        toast('20 ile 200 arasında bir değer yazın');
        return;
      }
      const ok = await satirYaz(HZ_AYAR, { lim: v, t: Date.now(), ad: kimBilgi().ad || '' });
      if (ok) {
        HIK.lim = v;
        store.set('it_hzLim', v);
        HIK.limT = 0;
        toast('Azami hız ' + v + ' km/s olarak tüm araçlara gönderildi');
      } else toast('Kaydedilemedi, bağlantıyı kontrol edin');
    };
  await hzOku();
  hzListeCiz();
}
function hzListeCiz() {
  const el = $('hzListe');
  if (!el) return;
  const L_ = HIK.L;
  if (!L_.length) {
    el.innerHTML = '<p class="small">Kayıtlı hız ihlali yok.</p>';
    return;
  }
  el.innerHTML = L_.map(
    (A, i) =>
      '<button class="hzK' +
      (A.bitti ? '' : ' canli') +
      '" data-i="' +
      i +
      '"><span class="hzM" style="background:' +
      hzRenk(A.max, A.lim) +
      '">' +
      A.max +
      '<small>km/s</small></span><span class="hzB"><b>' +
      esc(A.plaka || 'Araç') +
      (A.bitti ? '' : ' · devam ediyor') +
      '</b><small>' +
      esc(dtgNot(A.bas)) +
      ' · ' +
      hzSure((A.bit || A.son) - A.bas) +
      ' · sınır ' +
      A.lim +
      '</small><small>' +
      esc(A.yer || '') +
      '</small></span></button>'
  ).join('');
  el.querySelectorAll('[data-i]').forEach(b => (b.onclick = () => hzDetay(L_[+b.dataset.i])));
  const mx = Math.max(0, ...L_.map(a => a.son || a.bas));
  if (mx > HIK.goruldu) {
    HIK.goruldu = mx;
    store.set('it_hzGor', mx);
  }
  hzRozet();
}
function hzDetay(A) {
  let o = $('ovHzD');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovHzD';
    document.body.append(o);
  }
  o.innerHTML =
    '<div class="sheet menu"><div class="mbas"><h2>🚨 ' +
    esc(A.plaka || 'Araç') +
    '</h2><button class="mx" id="hzDX">✕</button></div><div id="hzHarita" class="hzHarita"></div><div class="hzLej"><i style="background:#2f9e5b"></i>sınır altı <i style="background:#e2a63b"></i>+15\'e kadar <i style="background:#e5484d"></i>+15 üstü</div><h3 class="mgb">Kanıt özeti</h3><ol class="hzKanit">' +
    hzKanit(A)
      .map(s => '<li>' + esc(s) + '</li>')
      .join('') +
    '</ol>' +
    '<details class="hzOlc"><summary>Tüm ölçümler (' +
    (A.P || []).length +
    ')</summary><table><tr><th>Saat</th><th>GPS</th><th>Mesafe/süre</th><th>Doğruluk</th></tr>' +
    (A.P || [])
      .map(
        p =>
          '<tr><td>' +
          hzSaat(p[2]) +
          '</td><td>' +
          (p[5] == null ? '–' : p[5]) +
          '</td><td>' +
          (p[6] == null ? '–' : p[6]) +
          '</td><td>±' +
          p[4] +
          ' m</td></tr>'
      )
      .join('') +
    '</table></details>' +
    '<button class="mbtn pri" id="hzPay" style="width:100%;margin-top:12px">📤 Bilgi notu olarak paylaş</button>' +
    (kurucuMu()
      ? '<button class="mbtn" id="hzSil" style="width:100%;margin-top:8px;color:#e5484d">Kaydı sil (yalnız kurucu)</button>'
      : '') +
    '</div>';
  o.classList.add('open');
  $('hzDX').onclick = () => {
    o.classList.remove('open');
    try {
      HIK.mp && HIK.mp.remove();
    } catch (_) {}
    HIK.mp = null;
  };
  $('hzPay').onclick = () => paylas(hzNot(A));
  const sb = $('hzSil');
  if (sb)
    sb.onclick = async () => {
      if (!confirm('Bu hız ihlali kaydı kalıcı olarak silinsin mi?')) return;
      const j = await kurucuSil({ ek: MSJ_EK + 'h' + A.id });
      if (j) {
        HIK.L = HIK.L.filter(x => x.id !== A.id);
        o.classList.remove('open');
        hzListeCiz();
        toast('Kayıt silindi');
      }
    };
  setTimeout(() => {
    try {
      if (HIK.mp) HIK.mp.remove();
      const P = A.P || [];
      if (!P.length) return;
      const m = L.map('hzHarita', { zoomControl: false, attributionControl: false });
      HIK.mp = m;
      L.tileLayer(KAYNAK[0].u, { maxZoom: 19 }).addTo(m);
      for (let i = 1; i < P.length; i++)
        L.polyline(
          [
            [P[i - 1][0], P[i - 1][1]],
            [P[i][0], P[i][1]]
          ],
          { color: hzRenk(P[i][3], A.lim), weight: 6, opacity: 0.95 }
        ).addTo(m);
      const et = (p, t) =>
        L.marker([p[0], p[1]], { icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="hzEt">' + t + '</div>' }) }).addTo(
          m
        );
      et(P[0], 'Başlangıç ' + hzSaat(P[0][2]));
      et(P[P.length - 1], 'Bitiş ' + hzSaat(P[P.length - 1][2]));
      if (A.maxLL)
        L.marker(A.maxLL, {
          icon: L.divIcon({
            className: '',
            iconSize: [0, 0],
            html: '<div class="hzEt hzEtR">' + A.max + ' km/s · ' + hzSaat(A.maxT) + '</div>'
          })
        }).addTo(m);
      m.fitBounds(L.latLngBounds(P.map(p => [p[0], p[1]])), { padding: [30, 30], maxZoom: 16 });
      m.invalidateSize();
    } catch (_) {}
  }, 80);
}
function hzRozet() {
  const b = $('bHz');
  if (!b) return;
  b.hidden = !hzYetkili();
  const yeni = HIK.L.filter(a => (a.son || a.bas) > HIK.goruldu).length;
  let r = b.querySelector('.hzRoz');
  if (!yeni) {
    if (r) r.remove();
    return;
  }
  if (!r) {
    r = document.createElement('em');
    r.className = 'hzRoz';
    b.append(r);
  }
  r.textContent = yeni;
}
try {
  $('bHz').onclick = hzAc_Ekran;
} catch (_) {}
setTimeout(async () => {
  try {
    hzRozet();
    if (hzYetkili()) {
      await hzOku();
      hzRozet();
    }
  } catch (_) {}
}, 6000);
setInterval(async () => {
  try {
    if (!document.hidden && hzYetkili()) {
      await hzOku();
      hzRozet();
      const o = $('ovHz');
      if (o && o.classList.contains('open')) hzListeCiz();
    }
  } catch (_) {}
}, 60000);
