// --- yol tipi ve hız sınırı ---
const SIVIL_HIZ = {
  'Otomobil': [50, 90, 110, 120],
  'Minibüs/Otobüs': [50, 80, 90, 100],
  'Kamyonet': [50, 80, 85, 95],
  'Panelvan': [50, 85, 100, 110],
  'Kamyon': [50, 80, 85, 90]
};
const YOL_AD = ['Yerleşim yeri içi', 'Bölünmemiş yol', 'Bölünmüş yol', 'Otoyol'];
const KRL = {
  kural: null,
  yol: null,
  yolT: 0,
  yolLL: null,
  asT: 0,
  asSon: 0,
  asMsj: 0,
  surus: store.get('it_surus') || { dev: 0, top: [], son: 0, dur0: 0, uy: {} },
  geceUy: 0
};
function kurallar() {
  return KRL.kural || store.get('it_kuralOnb') || null;
}
function hizTablo() {
  const k = kurallar();
  return Object.assign({}, SIVIL_HIZ, (k && k.hiz && k.hiz.tablo) || {});
}
function benimSinif() {
  const s = store.get('it_hizSinif');
  if (s && hizTablo()[s]) return s;
  const T = hizTablo();
  if (watchId != null && T['Konvoy']) return 'Konvoy';
  const tip = (store.get('it_arac') || {}).tip || '',
    sn = aracSinif(tip);
  if (
    ['tank', 'zpt', 'ttza', 'topcu', 'kamyon', 'unimog', 'tanker', 'cekici', 'kurtarici', 'hafif', 'ambulans'].includes(sn) &&
    T['Münferit taktik tekerlekli araç']
  )
    return 'Münferit taktik tekerlekli araç';
  if (sn === 'kamyon' || sn === 'tanker' || sn === 'cekici') return 'Kamyon';
  if (sn === 'binek' || sn === 'hafif') return 'Otomobil';
  return 'Minibüs/Otobüs';
}
async function yolTipiGuncelle(ll) {
  if (!ll) return;
  if (KRL.yolLL && hav(KRL.yolLL, ll) < 400 && Date.now() - KRL.yolT < 5 * 60000) return;
  if (Date.now() - KRL.yolT < 45000) return;
  KRL.yolT = Date.now();
  KRL.yolLL = ll.slice();
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&extratags=1&addressdetails=1&accept-language=tr&lat=' +
        ll[0].toFixed(5) +
        '&lon=' +
        ll[1].toFixed(5)
    );
    const j = await r.json();
    const tip = j.category === 'highway' || j.class === 'highway' ? j.type : '';
    const e = j.extratags || {},
      a = j.address || {};
    let i = 1;
    if (/^motorway/.test(tip)) i = 3;
    else if (/^trunk/.test(tip) || (/^primary/.test(tip) && e.oneway === 'yes')) i = 2;
    else if (
      /residential|living_street|service|pedestrian/.test(tip) ||
      (/tertiary|secondary|unclassified/.test(tip) && (a.neighbourhood || a.quarter || a.suburb))
    )
      i = 0;
    let ms = parseInt(e.maxspeed);
    KRL.yol = { i, ad: j.name || a.road || '', tip, ms: isFinite(ms) ? ms : null, t: Date.now() };
    hizCiz();
  } catch (_) {}
}
function hizSiniri() {
  if (!KRL.yol) return null;
  const T = hizTablo(),
    s = benimSinif(),
    row = T[s];
  if (!row) return null;
  let v = row[KRL.yol.i];
  if (KRL.yol.ms && KRL.yol.ms < v) v = KRL.yol.ms;
  return { v, sinif: s, yol: YOL_AD[KRL.yol.i] };
}
function hizCiz() {
  let el = $('hizTab');
  const kap = $('hizTabK');
  const h = hizSiniri();
  if (!el) return;
  if (!h || (watchId == null && (typeof AR === 'undefined' || AR.w == null))) {
    el.hidden = true;
    return;
  }
  const sp = Math.round(((watchId != null ? speed : AR.sp) || 0) * 3.6),
    as = sp > h.v + 3;
  el.hidden = false;
  el.className = 'hizTab' + (as ? ' as' : '');
  el.innerHTML =
    '<span class="hzI">' +
    h.v +
    '</span><span><b>' +
    esc(h.yol) +
    '</b><small>' +
    esc(h.sinif) +
    (KRL.yol.ad ? ' · ' + esc(KRL.yol.ad) : '') +
    '</small></span>';
  el.onclick = hizSinifSec;
}
function hizSinifSec() {
  const T = hizTablo(),
    k = kurallar();
  const L_ = Object.keys(T);
  const s = benimSinif();
  let o = $('ovHizS');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovHizS';
    document.body.append(o);
  }
  o.innerHTML =
    '<div class="sheet menu"><div class="mbas"><h2>Hız sınırı</h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div><p class="small" style="margin-top:0">Yol tipi haritadan otomatik bulunur (tahmini). Araç sınıfını seçin:</p>' +
    '<div class="hzL">' +
    L_.map(
      x =>
        '<button data-s="' +
        esc(x) +
        '" class="' +
        (x === s ? 'on' : '') +
        '"><b>' +
        esc(x) +
        '</b><span>' +
        T[x].join(' / ') +
        '</span></button>'
    ).join('') +
    '</div><p class="small">' +
    esc(((k && k.hiz && k.hiz.sutun) || YOL_AD).join(' / ')) +
    ' (km/s).' +
    (k && k.hiz && k.hiz.not ? ' ' + esc(k.hiz.not) : '') +
    '</p>' +
    (k
      ? ''
      : '<p class="small" style="color:#e2a63b">Askeri konvoy hız sınırları için kurucunun kural dosyasını yüklemesi gerekir (Yönetim → Kontrol formları).</p>') +
    '</div>';
  o.querySelectorAll('[data-s]').forEach(
    b =>
      (b.onclick = () => {
        store.set('it_hizSinif', b.dataset.s);
        o.classList.remove('open');
        hizCiz();
        toast('Araç sınıfı: ' + b.dataset.s);
      })
  );
  o.classList.add('open');
}
function kuralTick() {
  try {
    const aktif = watchId != null || (typeof AR !== 'undefined' && AR.w != null);
    if (!aktif) return;
    const ll = watchId != null ? lastFix : AR.ll,
      spms = (watchId != null ? speed : AR.sp) || 0,
      sp = spms * 3.6;
    if (!ll) return;
    const pl = kendiPlaka();
    // sürüş süresi (devamlı ve 24 saatte toplam)
    const k = kurallar(),
      S = KRL.surus,
      now = Date.now();
    const dt = S.son ? Math.min(60, (now - S.son) / 1000) : 0;
    S.son = now;
    const molada = typeof yolMola === 'function' && yolMola();
    if (sp > 8 && !molada) {
      S.dev += dt;
      S.dur0 = 0;
      S.top.push([now, dt]);
    } else {
      if (!S.dur0) S.dur0 = now;
      if (now - S.dur0 > 15 * 60000 || (molada && now - S.dur0 > 10 * 60000)) {
        S.dev = 0;
        S.uy = {};
      }
    }
    S.top = S.top.filter(x => now - x[0] < 24 * 3600e3);
    if (S.top.length > 3000) S.top = S.top.slice(-3000);
    store.set('it_surus', S);
    if (k && k.surus) {
      const dev = S.dev / 60,
        top = S.top.reduce((a, x) => a + x[1], 0) / 60,
        D = k.surus.devamliDk || 270,
        T = k.surus.toplamDk || 540;
      if (dev > D - 30 && !S.uy.d1) {
        S.uy.d1 = 1;
        soyle('Dikkat. Devamlı sürüş süresi dolmak üzere. Otuz dakika içinde mola verin.');
        toast('⏱ Devamlı sürüş ' + Math.round(dev) + ' dk · sınır ' + D + ' dk. Mola planlayın.');
      }
      if (dev > D && !S.uy.d2) {
        S.uy.d2 = 1;
        soyle('Dikkat. Sürücü devamlı sürüş süresini aştı. Mola verin.');
        toast('⛔ Devamlı sürüş sınırı aşıldı (' + Math.round((dev / 60) * 10) / 10 + ' saat)');
        if (hesapVar()) {
          msjGonder(
            '⏱ SÜRÜŞ SÜRESİ – ' +
              pl +
              ' · sürücü ' +
              Math.round(dev) +
              ' dakikadır devamlı araç kullanıyor (sınır ' +
              D +
              ' dk). Mola gerekli.',
            ''
          );
          pushHedef('⏱ ' + pl + ': devamlı sürüş sınırı aşıldı', { yonetici: 1 }, 'HİSAR – Sürüş süresi');
        }
      }
      if (top > T && !S.uy.t) {
        S.uy.t = 1;
        soyle('Dikkat. Sürücü yirmi dört saatlik toplam sürüş süresini aştı.');
        if (hesapVar())
          msjGonder(
            '⏱ SÜRÜŞ SÜRESİ – ' +
              pl +
              ' · son 24 saatte toplam ' +
              Math.round((top / 60) * 10) / 10 +
              ' saat araç kullanıldı (sınır ' +
              T / 60 +
              ' saat).',
            ''
          );
      }
    }
    // gece intikali hatırlatması
    if (k && k.gece && sp > 8) {
      const s_ = new Date().getHours();
      if ((s_ >= 18 || s_ < 6) && now - KRL.geceUy > 6 * 3600e3) {
        KRL.geceUy = now;
        kuralGoster('🌙 Gece intikali', k.gece);
        soyle('Gece intikali. Mesafeyi koruyun, gereksiz telsiz görüşmesi yapmayın.');
      }
    }
  } catch (_) {}
}
function kuralGoster(baslik, L) {
  let o = $('ovKural');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovKural';
    document.body.append(o);
  }
  o.innerHTML =
    '<div class="sheet menu"><div class="mbas"><h2>' +
    esc(baslik) +
    '</h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div><ul class="krL">' +
    L.map(x => '<li>' + esc(x) + '</li>').join('') +
    '</ul><button class="mbtn pri" style="width:100%;background:#2f7d52" onclick="this.closest(\'.ov\').classList.remove(\'open\')">Anlaşıldı</button></div>';
  o.classList.add('open');
}
// birlik kural dosyası yüklenmemişse genel emniyet tedbirleri gösterilir (bilgi amaçlı; hız uyarısı vermez)
const KURAL_GENEL = {
  hiz: {
    ad: 'Hız sınırları (sivil araçlar, km/sa)',
    tablo: SIVIL_HIZ,
    not: 'Karayolları Trafik Yönetmeliği genel sınırlarıdır. Askeri konvoy sınırları için birlik kural dosyası yüklenmelidir.'
  },
  seyir: [
    'Hareketten önce araç bakımı ve yakıt kontrolü yapılır, eksikler komutana bildirilir.',
    'Konvoy içi takip mesafesi korunur, sollama yapılmaz.',
    'Emniyet kemeri tüm personel tarafından takılır.',
    'Sürücü yorgunluk hissettiğinde araç komutanına bildirir.'
  ],
  mola: [
    'Araçlar yol dışına, görünür ve emniyetli bir yere çekilir.',
    'Araç çevresi kontrol edilir; lastik, yağ ve su seviyeleri gözden geçirilir.',
    'Hareketten önce personel ve araç sayımı yapılır.'
  ],
  gece: [
    'Farlar ve konvoy işaretleri açık tutulur, takip mesafesi artırılır.',
    'Gereksiz telsiz görüşmesi yapılmaz.',
    'Sürücüler arasında dönüşümlü dinlenme sağlanır.'
  ]
};
function kurallarAc() {
  const kk = kurallar(),
    genel = !kk,
    k = kk || KURAL_GENEL;
  const T = (k.hiz && k.hiz.tablo) || {};
  let o = $('ovKural');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovKural';
    document.body.append(o);
  }
  o.innerHTML =
    '<div class="sheet menu"><div class="mbas"><h2>🛡 İntikal emniyet kuralları</h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div>' +
    '<h3 class="krB">' +
    esc(k.hiz ? k.hiz.ad : 'Hız sınırları') +
    '</h3><table class="krT"><tr><th></th>' +
    ((k.hiz && k.hiz.sutun) || YOL_AD).map(x => '<th>' + esc(x) + '</th>').join('') +
    '</tr>' +
    Object.keys(T)
      .map(x => '<tr><td>' + esc(x) + '</td>' + T[x].map(v => '<td>' + v + '</td>').join('') + '</tr>')
      .join('') +
    '</table><p class="small">' +
    esc((k.hiz && k.hiz.not) || '') +
    '</p>' +
    (genel
      ? '<p class="small" style="color:#e2a63b">Birlik kural dosyası yüklenmedi; genel tedbirler gösteriliyor (kurucu: Yönetim → Kontrol formları).</p>'
      : '') +
    (k.surus ? '<h3 class="krB">Sürüş süresi</h3><p class="small">' + esc(k.surus.metin) + '</p>' : '') +
    [
      ['Seyir', k.seyir],
      ['Molada', k.mola],
      ['Gece intikali', k.gece]
    ]
      .filter(x => x[1])
      .map(x => '<h3 class="krB">' + x[0] + '</h3><ul class="krL">' + x[1].map(y => '<li>' + esc(y) + '</li>').join('') + '</ul>')
      .join('') +
    '</div>';
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  o.classList.add('open');
}
// --- intikal için sesli yön tarifi (sağa dön, sola dön…) ---
async function intikalYon() {
  if (!R.length) {
    toast('Güzergah yok');
    return;
  }
  const L_ = [];
  for (let k = 1; k < WPD.length; k++) {
    if (gecilen.has(k) || WPD[k] <= prog) continue;
    const p = PTS[ORD[k]];
    if (p) L_.push({ ad: kod(k) + ' ' + ad(k), ll: [+p[4], +p[5]] });
  }
  if (!L_.length) {
    toast('Kalan kontrol noktası yok');
    return;
  }
  YT.n = [{ ad: 'Konumunuz', ben: 1 }].concat(L_.slice(0, 20));
  ytAc();
  CS.ytOtoBasla = 1;
}

// Yol tipine göre hız kuralı denetimi (v220'de ses dosyasında duruyordu; sahibine taşındı)
setInterval(kuralTick, 10000);
